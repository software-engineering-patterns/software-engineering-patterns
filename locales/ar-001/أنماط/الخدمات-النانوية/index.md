---
title: الخدمات النانوية
slug: الخدمات-النانوية
category: anti-patterns
kind: anti-pattern
summary: خدمات مقسّمة بدقة إلى حد أن كلفة تشغيل كلٍّ منها، واستدعائها، وتنسيقها تفوق العمل المفيد الذي تؤديه.
aliases:
  - الخدمات النانوية
  - خدمة لكل دالة
  - Nanoservices
  - Nano-services
  - Function-per-service
tags:
  - microservices
  - distributed-systems
  - service-granularity
  - architecture
related:
  - معمارية-الخدمات-المصغرة
  - الكتلة-الأحادية-الموزعة
  - التقسيم-حسب-القدرة-التجارية
  - التقسيم-حسب-النطاق-الفرعي
  - الكتلة-الأحادية-المعيارية
  - السياق-المحدود
  - الإدخال-والإخراج-الثرثار
  - قاعدة-بيانات-لكل-خدمة
---
# الخدمات النانوية

## ملخص

الخدمات النانوية خدمات مقطوعة صغيرة جدًا إلى حد أن كلًّا منها لا يفعل شيئًا تقريبًا وحده. وعملية عمل واحدة، مثل تسعير سلة، تنتشر عبر دزينة من القفزات الشبكية، لكلٍّ منها خط أنابيب نشرها، ومراقبتها، ومناوبتها. وقد عرّفها Arnon Rotem-Gal-Oz، الذي سمّى النمط المضاد عام 2014، بدقة: «الخدمة النانوية خدمة يفوق عبؤها (الاتصالات، والصيانة، وما إلى ذلك) نفعها». فيدفع النظام كل كلف المعمارية الموزعة ولا يحصل إلا على القليل جدًا من الاستقلال الذي كان يُفترض أن يبررها.

## أسماء أخرى

Nano-services، أو خدمة لكل دالة (function-per-service)، أو ببساطة «الخدمات المصغرة وقد ذهبت بعيدًا جدًا». وتصف الفرق النتيجة أيضًا بحديقة حيوان الخدمات أو مخطط نجمة الموت، نسبةً إلى رسوم التبعيات الكثيفة التي نشرتها بعض المؤسسات الكبيرة عن مجموعات خدماتها.

## الأعراض

- **خدمات مسماة بأسماء دوال، لا قدرات.** `tax-rate-service`، و`currency-format-service`، و`validate-email-service`، و`calculate-discount-service`. وكلٌّ منها قد تكون دالة مصدَّرة واحدة، وفي بعض الحالات هي حرفيًا دالة واحدة، ملفوفة في خادم HTTP.
- **طلب واحد، قفزات كثيرة.** يعبر إجراء مستخدم واحد خمس، أو عشر، أو عشرين خدمة بالتسلسل. وتبدو عروض [التتبع الموزع](../التتبع-الموزع/) كالسلالم.
- **خدمات تتغير دائمًا معًا.** تحتاج قاعدة خصم جديدة إصدارات منسقة لخدمات الخصم، والتسعير، والسلة. ولا أحد ينشر واحدة منها وحدها.
- **البنية التحتية تقزّم المنطق.** ملف Dockerfile، ومخطط Helm، وخط أنابيب CI، ولوحات المعلومات، وقواعد التنبيه لخدمة أطول من كود عملها.
- **واجهات برمجية ثرثارة دقيقة.** يدور المستدعون على العناصر ويجرون استدعاءً بعيدًا لكل عنصر، النمط المضاد [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/) على مستوى المعمارية.
- **الملكية رقيقة أو مفقودة.** الخدمات أكثر من المهندسين، فكثير من الخدمات بلا مالك حقيقي، بل اسم في جدول بيانات فقط.
- **ميزانيات زمن الاستجابة تستهلكها السباكة.** التسلسل، ومصافحات TLS (أمن طبقة النقل)، والحاويات الجانبية لشبكة الخدمات، وإعادات المحاولة تأخذ وقتًا أكثر من الحساب.

## الأسباب

- **معاملة «المصغرة» هدفًا للحجم.** تدعو الكلمة إلى سباق نحو القاع. وتساوي الفرق بين الأصغر والأفضل وتقيس النجاح بعدد الخدمات أو أسطر الكود لكل خدمة، بدلًا من السؤال عما إذا كانت الخدمة تطابق قدرة عمل متماسكة.
- **التفكيك حسب الطبقة التقنية أو الفعل.** التقسيم على طول الدوال («تحقق»، و«احسب»، و«نسّق») بدلًا من [السياقات المحدودة](../السياق-المحدود/) ينتج خدمات تتشارك نموذجًا واحدًا ولا تستطيع التغير باستقلال.
- **نسخ شكل الشركات الكبيرة.** تتبنى مؤسسة بخمسين مهندسًا تخطيط خدمة لكل فريق من اثنين الذي نجح في شركة بالآلاف، دون الاستثمار في المنصة الذي جعله ميسور الكلفة. وهذا [برمجة عبادة الشحنات](../برمجة-عبادة-الشحنات/) على مستوى المعمارية.
- **منصات نشر رخيصة.** تجعل منصات الدوال كخدمة وقوالب Kubernetes الخدمة الجديدة عمل دقائق قليلة، فتبدو الكلفة الحدية لواحدة أخرى صفرًا. وتصل كلفة التشغيل لاحقًا.
- **سوء فهم إعادة الاستخدام.** «التحقق من البريد مستخدم في ثلاثة أماكن، فينبغي أن يكون خدمة». ومشاركة المنطق المشترك مكتبةً أرخص بكثير من مشاركته تبعيةً شبكية.
- **حدود تنظيمية مرسومة صغيرة جدًا.** باتباع [قانون Conway](https://en.wikipedia.org/wiki/Conway%27s_law)، تميل الفرق الصغيرة جدًا أو الملكية الفردية إلى إنتاج خدمات صغيرة جدًا.

## العواقب

- **كل استدعاء قد يفشل.** تخضع كل قفزة لـ[مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): الشبكة ليست موثوقة، وزمن الاستجابة ليس صفرًا، وعرض النطاق ليس لانهائيًا. وما كان استدعاء دالة يحتاج الآن مهل انتظار، وإعادات محاولة، و[قواطع دائرة](../قاطع-الدائرة/).
- **زمن استجابة وتوافر يتراكمان.** إن كان يجب أن تستجيب عشر خدمات كلها، وكلٌّ منها متاح بنسبة 99.9 بالمئة، فالسلسلة متاحة بنحو 99.0 بالمئة. ويتراكم زمن الاستجابة بالطريقة نفسها، ويتراكم زمن الاستجابة الطرفي بشكل أسوأ.
- **يصبح الاتساق مشكلة موزعة.** تنتشر البيانات التي تنتمي معًا عبر الخدمات، فالتحديثات التي كانت معاملة قاعدة بيانات واحدة تحتاج الآن [الملحمة](../الملحمة/) أو تقبل عدم الاتساق.
- **الكلفة التشغيلية تتناسب مع عدد الخدمات.** تحتاج كل خدمة بناءات، ونشرًا، وأسرارًا، ولوحات معلومات، وتنبيهات، وترقيات تبعيات، وتصحيحات أمنية. ويسمي Fowler هذا [علاوة الخدمات المصغرة](https://martinfowler.com/bliki/MicroservicePremium.html)؛ والخدمات النانوية تدفعها مرات كثيرة مقابل عائد قليل.
- **يصبح التغيير أصعب، لا أسهل.** لأن القطع ليست مستقلة، تلمس ميزة واحدة عدة مستودعات وتحتاج إصدارًا مصمّمًا بدقة، وهي السمة المحددة لـ[الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/).
- **التصحيح يمتد عبر الأسطول كله.** قد يتطلب إعادة إنتاج خطأ تشغيل خمس عشرة خدمة محليًا، فيختبر المطورون مقابل بيئات مشتركة ويعلمون بالأعطال متأخرين.

## مثال

يسعّر متجر إلكتروني سلة تسوق. وتعيش كل خطوة من الحساب في خدمتها، لأن كل خطوة «اهتمام منفصل».

```typescript
interface CartLine { sku: string; quantity: number }
interface PricedCart { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number; display: string }

async function call<T>(service: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://${service}.internal${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(500),
  });
  if (!res.ok) throw new Error(`${service} ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function priceCart(customerId: string, region: string, lines: CartLine[]): Promise<PricedCart> {
  // One remote call per line, just to read a price.
  const prices = await Promise.all(
    lines.map((l) => call<{ unitPriceCents: number }>("unit-price-service", "/price", { sku: l.sku })),
  );

  const { subtotalCents } = await call<{ subtotalCents: number }>("subtotal-service", "/sum", {
    lines: lines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: prices[i].unitPriceCents })),
  });
  const { tier } = await call<{ tier: "standard" | "gold" }>("loyalty-tier-service", "/tier", { customerId });
  const { discountCents } = await call<{ discountCents: number }>("discount-service", "/discount", { subtotalCents, tier });
  const { rate } = await call<{ rate: number }>("tax-rate-service", "/rate", { region });
  const { taxCents } = await call<{ taxCents: number }>("tax-amount-service", "/apply", { amountCents: subtotalCents - discountCents, rate });
  const totalCents = subtotalCents - discountCents + taxCents;
  const { display } = await call<{ display: string }>("currency-format-service", "/format", { cents: totalCents, currency: "USD" });

  return { subtotalCents, discountCents, taxCents, totalCents, display };
}
```

سلة بثمانية أسطر تجري أربعة عشر استدعاء شبكة، ستة منها بتسلسل صارم. وإن كانت أي من الخدمات السبع قيد النشر، أو بطيئة، أو سيئة الإعداد، يفشل الدفع. وإضافة قاعدة «اشترِ اثنين، واحصل على الثالث مجانًا» تعني تغيير خدمات المجموع الفرعي، والخصم، وربما سعر الوحدة بخطى متزامنة، لأن القاعدة تحتاج الكميات والأسعار معًا. و`tax-amount-service` عملية ضرب خلف موازن حمل: هدف توافرها، وتنبيهاتها، وترقيات تبعياتها كلها تكلف وقت هندسة حقيقيًا من أجل سطر حساب واحد.

## الحل بعد إعادة الهيكلة

ادمج الخدمات التي تتشارك نموذجًا وتتغير معًا في خدمة واحدة متوائمة مع قدرة عمل، هنا «التسعير»، وأبقِ الخطوات وحدات عادية داخلها. وارسم حدود الخدمات بـ[التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) أو [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/)، لا حسب الفعل. وتصبح المساعدات المشتركة مثل تنسيق العملة مكتبة.

```typescript
// pricing/rules.ts: pure functions, tested without any network.
export type Tier = "standard" | "gold";
export interface PricedLine { sku: string; quantity: number; unitPriceCents: number }

export const subtotal = (lines: PricedLine[]): number =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

export function discount(subtotalCents: number, tier: Tier): number {
  const loyalty = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const volume = subtotalCents > 10_000 ? 500 : 0;
  return loyalty + volume;
}

export const tax = (amountCents: number, rate: number): number => Math.round(amountCents * rate);

// pricing/service.ts: the one pricing service owns its data and its rules.
export interface PricingStore {
  unitPrices(skus: string[]): Promise<Map<string, number>>;
  taxRate(region: string): Promise<number>;
}
export interface CustomerDirectory { tier(customerId: string): Promise<Tier> }

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export class PricingService {
  constructor(private readonly store: PricingStore, private readonly customers: CustomerDirectory) {}

  async priceCart(customerId: string, region: string, lines: { sku: string; quantity: number }[]) {
    const [prices, rate, tier] = await Promise.all([
      this.store.unitPrices(lines.map((l) => l.sku)), // one batched query
      this.store.taxRate(region),
      this.customers.tier(customerId), // the only remote call: a different capability
    ]);
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new Error(`Unknown SKU ${l.sku}`);
      return { ...l, unitPriceCents };
    });
    const subtotalCents = subtotal(priced);
    const discountCents = discount(subtotalCents, tier);
    const taxCents = tax(subtotalCents - discountCents, rate);
    const totalCents = subtotalCents - discountCents + taxCents;
    return { subtotalCents, discountCents, taxCents, totalCents, display: usd.format(totalCents / 100) };
  }
}

// Usage
const pricing = new PricingService(
  {
    unitPrices: async (skus) => new Map(skus.map((s) => [s, 1_500])),
    taxRate: async () => 0.0725,
  },
  { tier: async () => "gold" },
);
pricing.priceCart("cust-42", "US-CA", [{ sku: "MUG-01", quantity: 4 }]).then((p) => console.log(p.display));
```

تصبح الاستدعاءات الأربعة عشر رحلة ذهاب وإياب واحدة إلى قاعدة البيانات واستدعاءً بعيدًا واحدًا لقدرة العملاء، التي تنتمي حقًا إلى فريق آخر. وقاعدة ترويج جديدة تغيير في دالة واحدة، مغطاة باختبارات وحدة سريعة، وتُشحن في نشر واحد. ويبقى التسعير خدمة قابلة للنشر المستقل، فتحتفظ بفوائد [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) حيث تهم: ملكية منفصلة، وتوسع منفصل، ومخزن بيانات منفصل حسب [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/).

للوصول إلى هناك من مجموعة خدمات نانوية قائمة:

1. **ارسم خريطة اقتران التغيير.** انظر في تاريخ التحكم في الإصدارات وملاحظات الإصدار بحثًا عن خدمات تُنشر عادةً معًا. تلك مرشحة للدمج.
2. **ارسم خريطة اقتران وقت التشغيل.** استخدم التتبعات لإيجاد خدمات يستدعيها المستدعي نفسه دائمًا بالتسلسل ولا يستدعيها أحد غيره أبدًا.
3. **ادمج خلف الواجهة البرمجية القائمة.** انقل كود الخدمات الصغيرة إلى الخدمة الهدف وحداتٍ، وأبقِ نقاط النهاية القديمة محوّلات رقيقة لفترة، وأعد توجيه المستدعين.
4. **تخلص من القشور.** حالما تنخفض حركة المرور إلى نقاط النهاية القديمة إلى الصفر، احذف خطوط أنابيبها، ولوحات معلوماتها، وتنبيهاتها. فالوفورات حقيقية فقط حين تذهب البنية التحتية أيضًا.
5. **حوّل المساعدات العامة إلى مكتبات.** التنسيق، والتحقق، والأدوات النقية المشابهة تُشحن حزمًا بإصدارات.

إن لم تكن متأكدًا من موضع الحدود، فـ[الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) بحدود وحدات مفروضة تتيح لك اكتشافها بثمن رخيص قبل أن تدفع ثمن القفزات الشبكية.

## متى تستخدمه

الخدمات الصغيرة جدًا خيار سليم ومتعمد أحيانًا:

- **غراء مستقل حقًا مدفوع بالأحداث.** دالة تغير حجم الصور المرفوعة أو تمرر حمولات خطافات الويب، بلا نموذج مشترك وبلا مستدعين متزامنين، قد تكون وحدة نشر صغيرة واحدة دون جر غيرها معها.
- **احتياجات وقت تشغيل مختلفة جذريًا.** قطعة صغيرة تحتاج GPU، أو ترخيصًا خاصًا، أو منطقة أمنية معزولة، أو ملف توسع مختلفًا قد تبرر عمليتها الخاصة حتى لو كان كودها قصيرًا.
- **عزل التبعيات الخطرة.** لف مكتبة أصلية كثيرة الانهيار أو إضافة غير موثوقة في خدمة صغيرة خاصة بها يحتوي إخفاقاتها.
- **منصة قوية تجعل العبء مهملًا.** إن كان لدى مؤسستك أصلًا أدوات توفير، وقابلية ملاحظة، وملكية ناضجة ومؤتمتة، فحجم التعادل للخدمة أصغر. لكنه ما زال ليس صفرًا.

## متى لا تستخدمه

- **حين تتشارك القطع نموذج مجال.** إن تبادلت خدمتان الكيانات نفسها وتغيرتا معًا، فهما خدمة واحدة مقسومة نصفين.
- **حين تكون الاستدعاءات متزامنة ومتتالية.** يتراكم زمن الاستجابة واحتمال الإخفاق مع كل قفزة على مسار الطلب.
- **حين تكون لديك خدمات أكثر من الناس الذين يملكونها.** الخدمات بلا مالك تتعفن، وتبقى تبعياتها دون تصحيح.
- **حين يكون المجال جديدًا أو ما زال يتحول.** الحدود المرسومة مبكرًا جدًا وصغيرة جدًا مكلفة النقل، كما يحاجّ Fowler في [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html).
- **حين تكون «إعادة الاستخدام» السبب الوحيد.** شارك مكتبة، لا نقطة نهاية شبكية.

## أنماط ذات صلة

- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): الأسلوب الذي تتجاوزه الخدمات النانوية؛ والخدمات المصغرة الجيدة تُحجَّم حول قدرات العمل.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): الوجهة الشائعة للخدمات النانوية، حيث يجب ما زال إصدار وحدات نشر كثيرة معًا. الخدمات النانوية عن خدمات أصغر من اللازم؛ والكتلة الأحادية الموزعة عن خدمات مقترنة أكثر من اللازم، وكثيرًا ما يتزامن الاثنان.
- [التقسيم حسب القدرة التجارية](../التقسيم-حسب-القدرة-التجارية/) و[التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): استراتيجيتا التفكيك اللتان تنتجان خدمات بأحجام معقولة.
- [السياق المحدود](../السياق-المحدود/): حد التصميم الموجه بالمجال الذي ينبغي أن تطابقه الخدمة أو تحتويه عادةً.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): بديل أقل كلفة يحتفظ بالحدود دون قفزات شبكية.
- [الإدخال والإخراج الثرثار](../الإدخال-والإخراج-الثرثار/): النمط المضاد للأداء الذي تنتجه الخدمات الدقيقة دائمًا تقريبًا.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): قاعدة جيدة تصبح مؤلمة حين تكون الخدمات أصغر من أن تملك بيانات ذات معنى.

## المراجع وقراءات إضافية

- Arnon Rotem-Gal-Oz، «Services, Microservices, Nanoservices: oh my!»، تدوينة، مارس 2014. أصل المصطلح وتعريفه. <https://arnon.me/2014/03/services-microservices-nanoservices/>
- Arnon Rotem-Gal-Oz، *SOA Patterns*، Manning، 2012. أنماط تصميم الخدمات وأنماطها المضادة من عصر المعمارية الموجهة بالخدمات.
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Martin Fowler، «MicroservicePremium»، martinfowler.com، 2015. <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler، «MonolithFirst»، martinfowler.com، 2015. <https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly Media، 2021. يناقش حجم الخدمة، والاقتران، ومتى لا تقسّم.
- Neal Ford وMark Richards وPramod Sadalage وZhamak Dehghani، *Software Architecture: The Hard Parts*، O'Reilly Media، 2021. يغطي عوامل التفكيك والتكامل في الدقة لاختيار حجم الخدمة.
- Chris Richardson، «Pattern: Decompose by business capability»، microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- Wikipedia، «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Wikipedia، «Microservices». <https://en.wikipedia.org/wiki/Microservices>
