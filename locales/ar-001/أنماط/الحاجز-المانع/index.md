---
title: الحاجز المانع
slug: الحاجز-المانع
category: resilience
kind: pattern
summary: قسّم الموارد إلى مجمعات معزولة حتى لا يستطيع إخفاق أو حمل زائد في جزء من النظام استهلاك الموارد التي يحتاجها كل جزء آخر.
aliases:
  - حاجز العزل
  - عزل الموارد
  - التقسيم إلى حجيرات
  - Bulkhead
  - Resource isolation
  - Compartmentalization
tags:
  - fault-tolerance
  - isolation
  - concurrency
  - distributed-systems
related:
  - قاطع-الدائرة
  - المهلة
  - التجزئة-المخلوطة
  - المعمارية-القائمة-على-الخلايا
  - التخلص-من-الحمل
  - مجمّع-الخيوط
  - الخنق
  - البديل-الاحتياطي
---
# الحاجز المانع

## ملخص

يقسّم حاجز العزل موردًا مشتركًا (خيوطًا، أو اتصالات، أو خانات تزامن، أو نسخ خدمات كاملة) إلى حجيرات منفصلة، تُحجز كلٌّ منها لاعتمادية واحدة، أو حمل عمل، أو مستأجر. فحين تغرق حجيرة، تواصل الأخرى العمل. والاسم مأخوذ من السفن، التي تُقسم هياكلها بجدران مانعة لتسرب الماء حتى لا يُغرق خرق واحد السفينة.

## أسماء أخرى

عزل الموارد (Resource isolation)، والتقسيم إلى حجيرات (compartmentalization). وعلى مستوى البنية التحتية، تُعرف أفكار ذات صلة بـ«الخلايا» و«التشظية المخلوطة».

## الغرض

احتواء نطاق انفجار اعتمادية مخفقة أو حمل عمل سيئ السلوك بإعطائه حصة ثابتة ومحدودة من الموارد، حتى يحتفظ باقي النظام بالسعة التي يحتاجها.

## المشكلة

تعالج خدمة الدفع لديك ثلاثة أنواع من الاستدعاءات الصادرة: تحصيل البطاقة عبر مزوّد مدفوعات، وحجز المخزون في خدمة المخزون، وجلب اقتراحات «قد يعجبك أيضًا» من خدمة توصيات. وتستخدم الثلاثة عميل HTTP مشتركًا واحدًا بمجمع من 100 اتصال، وتعمل الخدمة على حلقة أحداث واحدة بقدر محدود من الذاكرة.

ذات مساء تتباطأ خدمة التوصيات: الاستجابات التي تستغرق عادةً 40 ملّي ثانية تستغرق الآن 4 ثوانٍ. والتوصيات موجودة في كل صفحة دفع، فخلال ثوانٍ تُحتجز كل الاتصالات المئة تقريبًا باستدعاءات توصيات تنتظر إجاباتها ذات الثواني الأربع. وتصطف استدعاءات الدفع والمخزون خلفها على اتصال حر. ويتصاعد تأخير الدفع متجاوزًا مهلة واجهة المتجر، ولا يستطيع العملاء الدفع. لقد أسقطت ميزة تجميلية الإيرادات.

تساعد المهل، لكنها لا تحل هذا. فحتى بمهلة ثانية واحدة، عند 200 طلب توصيات في الثانية تحتاج استدعاءات التوصيات وحدها نحو 200 اتصال متزامن ([قانون Little](https://en.wikipedia.org/wiki/Little%27s_law): التزامن يساوي معدل الوصول مضروبًا في الزمن داخل النظام). فالمجمع المشترك النقطة الوحيدة التي تجوّع عبرها اعتمادية بطيئة واحدة كل الأخريات.

## السياق والقوى المؤثرة

- **الموارد محدودة ومشتركة افتراضيًا.** مجمعات الخيوط، ومجمعات الاتصالات، وواصفات الملفات، والذاكرة، والمعالج عادةً مجمع كبير واحد.
- **للاعتماديات أهمية غير متساوية.** فقدان التوصيات إزعاج؛ وفقدان المدفوعات حادثة.
- **ينتشر البطء عبر المجمعات المشتركة.** تحمل الاعتمادية البطيئة الموارد مدة أطول، فتأخذ حصة متنامية من أي مجمع مشترك.
- **يهدر التقسيم السعة.** تقبع الخانات المحجوزة خاملة بينما حجيرة مجاورة ممتلئة.
- **التحجيم صعب.** صغيرة جدًا فترفض الحجيرة حركة سليمة أثناء الذروات العادية؛ وكبيرة جدًا فلا تعود تعزل شيئًا.
- **المستأجرون غير متساوين أيضًا.** في نظام متعدد المستأجرين، يستطيع عميل مزعج واحد تجويع البقية.

## الحل

أعطِ كل اعتمادية، أو فئة حمل عمل، أو مستأجر مجمع موارد محدودًا خاصًا به، وارفض العمل الذي يتجاوز ذلك المجمع أو ضعه في طابور بدلًا من تركه يقترض من الآخرين.

توجد حواجز العزل على عدة مستويات:

- **حدود التزامن داخل العملية**: [إشارة](https://en.wikipedia.org/wiki/Semaphore_(programming)) لكل اعتمادية تحد كم استدعاءً يجوز أن يكون قيد التنفيذ في آن. رخيصة ومناسبة لأوقات تشغيل حلقة الأحداث مثل Node.js.
- **مجمعات خيوط أو اتصالات منفصلة**: تحصل كل اعتمادية على مجمعها، فلا يستطيع مجمع محجوب أخذ خيوط من آخر. شائعة على Java Virtual Machine (JVM).
- **نسخ خدمات أو عناقيد منفصلة**: وجّه الحركة الحرجة (الدفع) وغير الحرجة (التقارير) إلى نشرات مختلفة.
- **الخلايا والشظايا**: قسّم المكدسات الكاملة بالعميل، فلا يؤثر انقطاع أو طلب سام إلا على قسم واحد.

المشاركون:

- **الحجيرة**: مجمع موارد محدود بتزامن أقصى وطابور انتظار محدود اختياري.
- **فحص القبول**: يقرر إن كان الاستدعاء يحصل على خانة، أو ينتظر واحدة، أو يُرفض.
- **العملية المحمية**: الاستدعاء الذي يعمل داخل الحجيرة، مثاليًا بـ[المهلة](../المهلة/).
- **معالج الرفض**: ما يفعله المستدعي حين تكون الحجيرة ممتلئة، كثيرًا [البديل الاحتياطي](../البديل-الاحتياطي/).

## البنية

```mermaid
flowchart LR
    R[Incoming checkout requests] --> P[Payments bulkhead<br/>max 40, queue 20]
    R --> I[Inventory bulkhead<br/>max 30, queue 10]
    R --> S[Recommendations bulkhead<br/>max 10, queue 0]
    P --> PP[Payment provider]
    I --> IS[Inventory service]
    S --> RS[Recommendation service]
    S -. full .-> F[Fallback: no suggestions]
```

تقبع كل اعتمادية صادرة خلف حجيرتها. وحين تتباطأ خدمة التوصيات، تمتلئ خاناتها العشر وتُرفض استدعاءات التوصيات التالية فورًا وتُخدم ببديل. ولا تُمس حجيرتا الدفع والمخزون، فيواصل الدفع العمل بسرعة كاملة.

## مثال

حاجز العزل هذا إشارة عدّ بطابور انتظار محدود ومدة انتظار قصوى. ولا يدع أبدًا حجيرة واحدة تأخذ أكثر من حصتها، ويرفض فورًا حين يكون الطابور ممتلئًا.

```typescript
export class BulkheadRejectedError extends Error {
  constructor(public readonly compartment: string, public readonly reason: "queue-full" | "wait-timeout") {
    super(`Bulkhead "${compartment}" rejected the call: ${reason}`);
    this.name = "BulkheadRejectedError";
  }
}

export interface BulkheadOptions {
  name: string;
  maxConcurrent: number;
  maxQueued: number;
  maxWaitMs: number;
}

interface Waiter {
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class Bulkhead {
  private active = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: BulkheadOptions) {}

  get stats() {
    return { name: this.options.name, active: this.active, queued: this.queue.length };
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    await this.acquire();
    try {
      return await operation();
    } finally {
      this.release();
    }
  }

  private acquire(): Promise<void> {
    if (this.active < this.options.maxConcurrent) {
      this.active++;
      return Promise.resolve();
    }
    if (this.queue.length >= this.options.maxQueued) {
      return Promise.reject(new BulkheadRejectedError(this.options.name, "queue-full"));
    }
    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.queue.indexOf(waiter);
          if (index >= 0) this.queue.splice(index, 1);
          reject(new BulkheadRejectedError(this.options.name, "wait-timeout"));
        }, this.options.maxWaitMs),
      };
      this.queue.push(waiter);
    });
  }

  private release(): void {
    const next = this.queue.shift();
    if (next) {
      clearTimeout(next.timer);
      next.resolve(); // hand the slot straight to the next waiter; active stays the same
    } else {
      this.active--;
    }
  }
}
```

تعطي خدمة الدفع كل اعتمادية حجيرتها. تحصل المدفوعات على أكبر مساحة ويُسمح لها بالانتظار قليلًا؛ وتحصل التوصيات على حجيرة صغيرة بلا طابور، لأن اقتراحًا ناقصًا أفضل من صفحة بطيئة.

```typescript
interface CartLine { sku: string; quantity: number; priceCents: number }
interface Cart { id: string; customerId: string; lines: CartLine[] }

declare const paymentsClient: { charge(cartId: string, amountCents: number, signal: AbortSignal): Promise<string> };
declare const inventoryClient: { reserve(lines: CartLine[], signal: AbortSignal): Promise<void> };
declare const recommendationsClient: { forCart(cart: Cart, signal: AbortSignal): Promise<string[]> };

const bulkheads = {
  payments: new Bulkhead({ name: "payments", maxConcurrent: 40, maxQueued: 20, maxWaitMs: 250 }),
  inventory: new Bulkhead({ name: "inventory", maxConcurrent: 30, maxQueued: 10, maxWaitMs: 250 }),
  recommendations: new Bulkhead({ name: "recommendations", maxConcurrent: 10, maxQueued: 0, maxWaitMs: 0 }),
};

async function suggestionsFor(cart: Cart): Promise<string[]> {
  try {
    return await bulkheads.recommendations.execute(() =>
      recommendationsClient.forCart(cart, AbortSignal.timeout(300)),
    );
  } catch {
    return []; // non-critical: degrade silently
  }
}

export async function checkout(cart: Cart): Promise<{ chargeId: string; suggestions: string[] }> {
  const total = cart.lines.reduce((sum, line) => sum + line.quantity * line.priceCents, 0);

  const suggestionsPromise = suggestionsFor(cart);

  await bulkheads.inventory.execute(() => inventoryClient.reserve(cart.lines, AbortSignal.timeout(800)));
  const chargeId = await bulkheads.payments.execute(() =>
    paymentsClient.charge(cart.id, total, AbortSignal.timeout(2_000)),
  );

  return { chargeId, suggestions: await suggestionsPromise };
}
```

الآن حين تتباطأ التوصيات إلى 4 ثوانٍ، لا تنتظرها أبدًا إلا 10 عمليات دفع على الأكثر، كلٌّ منها 300 ملّي ثانية على الأكثر، وكل ما يتجاوز ذلك يحصل على قائمة فارغة فورًا. ولا تزال حجيرة المدفوعات تملك كل خاناتها الأربعين.

ينبغي أن يُسند حد كل حجيرة سعة حقيقية: فوكيل HTTP الصادر للمدفوعات، مثلًا، ينبغي أن يسمح بـ40 مقبسًا على الأقل إلى ذلك المضيف، وإلا يقبل حاجز العزل استدعاءات تنتظر بعد ذلك على طابور مشترك مخفي.

## متى تستخدمه

- حين تستدعي خدمة عدة اعتماديات مختلفة الأهمية عبر مجمعات مشتركة.
- حين تكون اعتمادية معروفة بالبطء أو عدم الموثوقية، وتريد حد الضرر الذي تستطيع إحداثه.
- في الأنظمة متعددة المستأجرين حيث ينبغي ألا يجوّع اندفاع مستأجر أو استعلامه المرضي الآخرين.
- عند مزج الحركة الحساسة للتأخير (طلبات المستخدمين) مع الحركة الثقيلة (التصديرات الجماعية، والتقارير) على البنية التحتية نفسها.
- في نماذج الإدخال والإخراج الحاجبة حيث الخيوط هي المورد النادر ويحمل الاستدعاء المعلّق خيطًا.

## متى لا تستخدمه

- لخدمة باعتمادية واحدة وحمل عمل واحد؛ فلا شيء يُعزل عن شيء آخر.
- حين تكون السعة الكلية ضيقة جدًا لدرجة أن التقسيم يترك كل حجيرة أصغر من اللازم للذروات العادية. أضف سعة أولًا.
- بديلًا عن المهل. فحاجز العزل بلا مهل يمتلئ في النهاية باستدعاءات معلّقة ويبقى ممتلئًا.
- حين يكون الهدف الحقيقي حد معدل طلبات عميل عبر الزمن. فذلك [تحديد المعدل](../تحديد-المعدل/)؛ ويحد حاجز العزل التزامن، لا المعدل.
- للعزل الدقيق الذي لا تستطيع رصده. فعشر حجيرات بلا مقاييس عشرة أماكن تُرفض فيها الحركة دون أن يعلم أحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحتوي الإخفاقات في حجيرة واحدة | تقبع السعة المحجوزة خاملة بينما الجيران مشبعون |
| يحمي المسارات الحرجة من غير الحرجة | تحتاج كل حجيرة تحجيمًا، ومراقبة، ومراجعة |
| يجعل استخدام الموارد لكل اعتمادية صريحًا وقابلًا للقياس | رفض أثناء الذروات العادية إن حُجّم بضيق شديد |
| ينجح على كل مقياس، من الإشارات إلى الخلايا | تكلف المجمعات أو العناقيد المنفصلة ذاكرة ومالًا |
| يتجمع طبيعيًا مع البدائل للتدهور الرشيق | يضيف طبقة أخرى من الاصطفاف قد تُخفي التأخير |

التوتر المحوري بين العزل والاستغلال. يستخدم المجمع المشترك الواحد كل مورد بكفاءة، حتى اللحظة التي تأكله فيها اعتمادية واحدة كله. وتضمن الحجيرات الصارمة لكل جزء حصة، مقابل سعة تقبع غير مستخدمة حين يكون مالكها هادئًا. وتستقر أغلب الأنظمة في المنتصف: حجيرات ضيقة للاعتماديات الخطرة أو غير الحرجة، وواسعة للمسارات الحرجة، وأحجام مشتقة من ذروة التزامن المقيسة (معدل الذروة مضروبًا في التأخير النموذجي) زائد هامش.

## ملاحظات التنفيذ

- **حجّم من قانون Little.** ذروة الطلبات في الثانية مضروبة في تأخير المئين الـ99، زائد هامش، تعطي حد تزامن ابتدائيًا. راجعه حين تتغير الحركة أو التأخير.
- **أبقِ الطوابير قصيرة أو فارغة.** يحوّل طابور الانتظار الطويل الرفض إلى تأخير. وللاستدعاءات غير الحرجة، ارفض فورًا.
- **الإشارات مقابل مجمعات الخيوط.** حواجز العزل بالإشارات رخيصة وتعمل في أوقات التشغيل أحادية الخيط، لكنها لا تستطيع مقاطعة استدعاء عالق في شيفرة حاجبة. وحواجز العزل بمجمعات الخيوط (كما في Hystrix و`ThreadPoolBulkhead` في Resilience4j) تستطيع التخلي عن خيط محجوب، مقابل تبديل السياق.
- **حاذِه مع المورد الحقيقي.** حاجز عزل داخل العملية بـ40 فوق وكيل HTTP بـ10 مقابس هو في الحقيقة حاجز عزل بـ10. هيّئ الاثنين.
- **اكشف المقاييس.** انشر أعداد النشطة، والمصطفة، والمرفوضة لكل حجيرة، ونبّه على الرفض المستمر.
- **اعزل على مستوى البنية التحتية أيضًا.** النشرات المنفصلة للأحمال الحرجة والدفعية، والخلايا لكل مستأجر، و[التجزئة المخلوطة](../التجزئة-المخلوطة/) تطبّق الفكرة نفسها على خوادم كاملة.
- **الحدود التكيفية.** تعدّل بعض الأنظمة حدود التزامن تلقائيًا من التأخير المرصود (مثلًا، باستخدام خوارزميات مستوحاة من التحكم في ازدحام TCP)، ما يقلل التحجيم اليدوي.

## استخدامات معروفة

- عزل Netflix Hystrix كل اعتمادية في مجمع خيوطها أو إشارتها، ويشرح توثيقه منطق حاجز العزل بالتفصيل.
- يوفر Resilience4j `SemaphoreBulkhead` و`ThreadPoolBulkhead`.
- يوفر Polly استراتيجية محدد تزامن لـ.NET.
- تعمل طلبات الموارد وحدودها في Kubernetes، ومجمعات العقد المنفصلة، حواجز عزل على مستوى البنية التحتية بين الأحمال.
- تنشر Amazon Web Services إرشادات حول المعماريات القائمة على الخلايا والتشظية المخلوطة تقنياتِ عزل لخدماتها.

## أنماط ذات صلة

- [قاطع الدائرة](../قاطع-الدائرة/): يوقف الاستدعاءات إلى اعتمادية مخفقة عبر الزمن؛ ويحد حاجز العزل الاستخدام المتزامن في أي لحظة.
- [المهلة](../المهلة/): تحد كم يحمل كل استدعاء خانة، فتتصرف الحجيرات.
- [التجزئة المخلوطة](../التجزئة-المخلوطة/): تعيّن المستأجرين لمجموعات فرعية متداخلة من العمال لتقليص نطاق الانفجار أكثر.
- [المعمارية القائمة على الخلايا](../المعمارية-القائمة-على-الخلايا/): حواجز عزل على مستوى مكدسات مستقلة كاملة.
- [مجمّع الخيوط](../مجمّع-الخيوط/): الآلية خلف حواجز العزل بمجمعات الخيوط.
- [التخلص من الحمل](../التخلص-من-الحمل/): يرفض العمل الزائد للخدمة كلها؛ ويرفض حاجز العزل لكل حجيرة.
- [الخنق](../الخنق/): يضبط الاستهلاك عبر الزمن بدلًا من تقسيمه.
- [البديل الاحتياطي](../البديل-الاحتياطي/): الاستجابة المعتادة حين تكون حجيرة ممتلئة.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft، «Bulkhead pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- Microsoft، «Noisy Neighbor antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Netflix، ويكي Hystrix، «How it Works». <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- توثيق Resilience4j، «Bulkhead». <https://resilience4j.readme.io/docs/bulkhead>
- Amazon Builders' Library، «Workload isolation using shuffle-sharding»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- ويكيبيديا، «Bulkhead (partition)». <https://en.wikipedia.org/wiki/Bulkhead_(partition)>
