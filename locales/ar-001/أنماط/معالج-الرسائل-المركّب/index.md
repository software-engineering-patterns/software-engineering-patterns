---
title: معالج الرسائل المركّب
slug: معالج-الرسائل-المركّب
category: enterprise-integration
kind: pattern
summary: عالج رسالة مركبة بتقسيمها إلى أجزاء، وتوجيه كل جزء إلى المعالِج الذي يعالجه، وتجميع النتائج في رد واحد.
aliases:
  - معالج الرسائل المركّب
  - قسّم ووجّه واجمع
  - Composed Message Processor
  - Split-Route-Aggregate
tags:
  - messaging
  - routing
  - integration
  - composite
related:
  - المُقسِّم
  - المُجمِّع
  - الموجّه-القائم-على-المحتوى
  - التوزيع-والتجميع
  - قسيمة-التوجيه
  - مدير-العمليات
  - تركيب-واجهات-برمجة-التطبيقات
  - معرّف-الارتباط
---
# معالج الرسائل المركّب

## ملخص

يعالج معالج الرسائل المركّب رسالة مكونة من عدة عناصر، يحتاج كلٌّ منها نوعًا مختلفًا من المعالجة. فهو [المُقسِّم](../المُقسِّم/) يقسم الرسالة إلى أجزاء، ويرسل كل جزء إلى المعالِج المناسب عبر [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/)، ثم [المُجمِّع](../المُجمِّع/) يجمّع النتائج الفردية عائدةً في رسالة واحدة. ومن الخارج يتصرف كمرشح واحد: رسالة واحدة تدخل، ورسالة واحدة تخرج.

## أسماء أخرى

قسّم ووجّه واجمع (Split-Route-Aggregate)، أو قسّم وعالج واضمم. ويقدّمه Hohpe وWoolf نمطًا مركبًا مبنيًا من ثلاثة أبسط، وتوثّقه أطر تكامل كثيرة وصفةً بدلًا من مكوّن واحد.

## الغرض

معالجة كل عنصر في رسالة مركبة بالنظام المتخصص فيه، مع تقديم العملية كاملة لبقية التكامل خطوة واحدة بنتيجة مدمجة واحدة.

## المشكلة

يبيع تاجر تجزئة ثلاثة أنواع من السلع في الدفع نفسه: منتجات مادية مخزنة في مستودعات، ومنتجات رقمية مثل تراخيص البرمجيات والكتب الإلكترونية، وبطاقات هدايا. وقبل قبول طلب، يجب أن يؤكد أن كل سطر يمكن تنفيذه. ويفحص كل نوع سطر نظام مختلف: خدمة مخزون المستودع، وخادم التراخيص، ومُصدر بطاقات الهدايا. ولكلٍّ واجهته البرمجية، وتأخيره، وأنماط إخفاقه.

تريد خدمة الطلبات إجابة واحدة: «يمكن تنفيذ هذا الطلب» أو «لا يمكن تنفيذ هذه الأسطر». وينبغي ألا تعرف أن ثلاثة أنظمة موجودة، فضلًا عن استدعائها بالطريقة الصحيحة. والأنظمة الفردية بدورها ينبغي ألا تتلقى طلبات كاملة مليئة بأسطر لا تفهمها.

تستطيع جعل خدمة الطلبات تمر على الأسطر وتستدعي كل نظام. وينجح ذلك حتى يصل نوع منتج رابع (الاشتراكات)، أو حتى يبطؤ خادم التراخيص فتنتهي مهلة الدفع، أو حتى يريد فريق آخر التحقق نفسه في تدفق مختلف فينسخ الحلقة. ما تريده تغليف «افحص كل سطر مع من يملكه، ثم لخّص» خطوةً قابلة لإعادة الاستخدام.

## السياق والقوى المؤثرة

- **رسالة واحدة، وعدة متخصصين.** ينتمي كل عنصر في الرسالة إلى نظام معالجة مختلف.
- **يريد المستدعي نتيجة واحدة.** ينبغي أن يعالج المنطق اللاحق «الطلب المتحقق منه»، لا شتاتًا من الإجابات على مستوى الأسطر.
- **ينبغي ألا ترى المعالِجات بيانات غير ذات صلة.** إرسال الطلبات الكاملة إلى كل نظام يقرنها بصيغة الطلب ويسرّب البيانات.
- **يمكن معالجة الأجزاء بالتوازي.** الأسطر مستقلة، فينبغي أن يقترب التأخير الكلي من أبطأ فحص، لا المجموع.
- **ستخفق بعض الأجزاء أو لا تجيب أبدًا.** يجب أن تقول النتيجة المدمجة أي الأسطر مجهولة، ويجب أن تنتهي الخطوة قبل موعد نهائي.
- **ستظهر أنواع عناصر جديدة.** ينبغي أن تعني إضافة واحد إضافة مسار ومعالِج، لا إعادة كتابة التدفق.

## الحل

ركّب ثلاثة أنماط في وحدة واحدة:

1. **المقسّم**: اكسر الرسالة الواردة إلى أجزاء، واحد لكل عنصر، كلٌّ موسوم بـ[معرّف الارتباط](../معرّف-الارتباط/) الرسالة الأصلية، وموضعه، والعدد الإجمالي.
2. **الموجّه**: أرسل كل جزء إلى المعالِج الذي يعالج نوعه. وعادةً هذا [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/) مفهرس بحقل مثل نوع المنتج.
3. **المعالِجات**: يعالج كلٌّ أجزاءه ويرد على قناة نتائج مشتركة، محافظًا على بيانات الارتباط الوصفية.
4. **المجمّع**: اجمع النتائج بمعرّف الارتباط، وقرّر متى تكتمل المجموعة (أجابت كل الأجزاء، أو مرّ الموعد النهائي)، وادمجها في رسالة صادرة واحدة.

المشاركون الرسالة المركبة الداخلة، والمقسّم، والموجّه، والمعالِجات المتخصصة، وقناة النتائج، والمجمّع، والرسالة المركبة الخارجة.

السمة المميزة، والفرق عن [التوزيع والتجميع](../التوزيع-والتجميع/)، ما يتلقاه كل معالِج. في معالج الرسائل المركّب، يحصل كل معالِج على جزء مختلف من الرسالة، مختار بالمحتوى. وفي التوزيع والجمع، يتلقى عدة معالِجات الطلب نفسه ويتنافسون أو يساهمون بإجابات. وقابله أيضًا بـ[قسيمة التوجيه](../قسيمة-التوجيه/)، حيث تزور رسالة واحدة عدة معالِجات بالتسلسل، وبـ[مدير العمليات](../مدير-العمليات/)، الذي يقرر الخطوة التالية ديناميكيًا بناءً على النتائج الوسيطة.

## البنية

```mermaid
flowchart LR
    IN[(orders-to-validate)] --> S[[Splitter]]
    S --> R{Content-Based Router}
    R -->|physical| INV[Inventory service]
    R -->|digital| LIC[License server]
    R -->|gift card| GC[Gift card issuer]
    INV --> RES[(line-results)]
    LIC --> RES
    GC --> RES
    RES --> A[[Aggregator]]
    A --> OUT[(validated-orders)]
```

يصل طلب ويُقسم إلى أسطر. ويرسل الموجّه الأسطر المادية إلى المخزون، والرقمية إلى خادم التراخيص، وأسطر بطاقات الهدايا إلى المُصدر. ويرد كل معالِج على قناة نتائج مشتركة بمعرّف الطلب وموضع السطر. وينتظر المجمّع حتى يكون لكل سطر من الطلب نتيجة، أو يمر الموعد النهائي، وينشر طلبًا متحققًا منه واحدًا. وكل شيء بين `orders-to-validate` و`validated-orders` غير مرئي لخدمة الطلبات.

## مثال

في نظام قائم على وسيط، كل صندوق في المخطط مكوّن منفصل، وستبنيه من مثالي [المُقسِّم](../المُقسِّم/) و[المُجمِّع](../المُجمِّع/) في صفحتيهما. وتبدأ فرق كثيرة بنسخة داخل العملية بدلًا من ذلك، حيث تُعالج الأجزاء بالتزامن بالوعود و«القنوات» استدعاءات دوال. والبنية نفسها، والانتقال إلى الطوابير لاحقًا توصيل في الغالب. وهذه تلك النسخة صنفًا قابلًا لإعادة الاستخدام.

```typescript
export type PartProcessor<P, R> = (part: P, signal: AbortSignal) => Promise<R>;

export interface ComposedOptions<M, P, R, O> {
  split: (message: M) => P[];
  route: (part: P) => string;
  processors: Readonly<Record<string, PartProcessor<P, R>>>;
  onPartFailure: (part: P, error: unknown) => R; // turn a failure into a result, so one bad part cannot sink the rest
  aggregate: (message: M, results: R[]) => O;
  partTimeoutMs: number;
  maxConcurrency: number;
}

export class ComposedMessageProcessor<M, P, R, O> {
  constructor(private readonly options: ComposedOptions<M, P, R, O>) {}

  async process(message: M): Promise<O> {
    const parts = this.options.split(message);
    const results = new Array<R>(parts.length);
    let nextIndex = 0;

    const worker = async (): Promise<void> => {
      while (nextIndex < parts.length) {
        const index = nextIndex++;
        const part = parts[index];
        results[index] = await this.processPart(part);
      }
    };

    const workers = Array.from({ length: Math.min(this.options.maxConcurrency, parts.length) }, worker);
    await Promise.all(workers);
    return this.options.aggregate(message, results); // results keep the original part order
  }

  private async processPart(part: P): Promise<R> {
    const destination = this.options.route(part);
    const processor = this.options.processors[destination];
    if (!processor) return this.options.onPartFailure(part, new Error(`no processor for route "${destination}"`));
    try {
      return await processor(part, AbortSignal.timeout(this.options.partTimeoutMs));
    } catch (error) {
      return this.options.onPartFailure(part, error);
    }
  }
}
```

والآن التحقق من الطلبات مبنيًا عليه. يفهرس الموجّه بنوع المنتج، ويكيّف كل معالِج نظامًا خارجيًا واحدًا، ويقرر المجمّع هل الطلب ككل مقبول.

```typescript
type ProductKind = "physical" | "digital" | "gift-card";

interface OrderLine { lineId: string; sku: string; kind: ProductKind; quantity: number; amountCents?: number }
interface Order { orderId: string; customerId: string; country: string; lines: OrderLine[] }

interface LineCheck {
  lineId: string;
  status: "available" | "unavailable" | "unknown";
  detail?: string;
  etaDays?: number;
}

interface OrderValidation {
  orderId: string;
  decision: "accept" | "reject" | "review";
  lines: LineCheck[];
}

declare const inventory: { reserveCheck(sku: string, qty: number, country: string, signal: AbortSignal): Promise<{ inStock: boolean; etaDays: number }> };
declare const licenses: { canIssue(sku: string, qty: number, country: string, signal: AbortSignal): Promise<boolean> };
declare const giftCards: { validateDenomination(sku: string, amountCents: number, signal: AbortSignal): Promise<boolean> };

type LinePart = { order: Pick<Order, "orderId" | "country">; line: OrderLine };

const validateOrder = new ComposedMessageProcessor<Order, LinePart, LineCheck, OrderValidation>({
  split: (order) => order.lines.map((line) => ({ order: { orderId: order.orderId, country: order.country }, line })),
  route: ({ line }) => line.kind,
  processors: {
    physical: async ({ order, line }, signal) => {
      const result = await inventory.reserveCheck(line.sku, line.quantity, order.country, signal);
      return { lineId: line.lineId, status: result.inStock ? "available" : "unavailable", etaDays: result.etaDays };
    },
    digital: async ({ order, line }, signal) => ({
      lineId: line.lineId,
      status: (await licenses.canIssue(line.sku, line.quantity, order.country, signal)) ? "available" : "unavailable",
      detail: "license availability depends on country",
    }),
    "gift-card": async ({ line }, signal) => ({
      lineId: line.lineId,
      status: (await giftCards.validateDenomination(line.sku, line.amountCents ?? 0, signal)) ? "available" : "unavailable",
    }),
  },
  onPartFailure: ({ line }, error) => ({ lineId: line.lineId, status: "unknown", detail: String(error) }),
  aggregate: (order, lines) => ({
    orderId: order.orderId,
    lines,
    decision: lines.some((l) => l.status === "unavailable")
      ? "reject"
      : lines.some((l) => l.status === "unknown")
        ? "review"
        : "accept",
  }),
  partTimeoutMs: 1_500,
  maxConcurrency: 8,
});

export async function onOrderSubmitted(order: Order): Promise<OrderValidation> {
  const validation = await validateOrder.process(order);
  if (validation.decision === "review") console.warn("order needs manual review", validation);
  return validation;
}
```

لاحظ كيف لا ترى المعالِجات أبدًا الطلب كاملًا، بل السطر والحقلين اللذين تحتاجهما فقط. وتصبح النتائج المجهولة، من انتهاءات المهل أو نوع منتج غير مربوط، قرار «مراجعة» صريحًا بدلًا من انهيار أو قبول صامت.

## متى تستخدمه

- حين تحتوي رسالة عدة عناصر، ويجب أن تعالج أنظمة أو خدمات مختلفة عناصر مختلفة.
- حين ينبغي أن يرى باقي التدفق نتيجة مدمجة واحدة، كأن خطوة واحدة عالجت الرسالة.
- حين يمكن معالجة العناصر باستقلال، ومثاليًا بالتوازي.
- حين تتوقع ظهور أنواع عناصر جديدة وتريد إضافتها بتسجيل مسار ومعالِج.
- حين تريد إعادة استخدام منطق «افحص كل سطر مع مالكه» نفسه عبر عدة تدفقات.

## متى لا تستخدمه

- حين تذهب كل العناصر إلى المعالِج نفسه. فـ[المُقسِّم](../المُقسِّم/) مع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) ومجمّع يكفي؛ لا شيء للتوجيه.
- حين يجب أن يذهب الطلب نفسه إلى عدة معالِجات يجيب كلٌّ عنه، مثلًا للحصول على عروض أسعار متنافسة. فذلك [التوزيع والتجميع](../التوزيع-والتجميع/).
- حين تعتمد خطوات المعالجة على بعضها أو يجب أن تعمل بتسلسل. فاستخدم [قسيمة التوجيه](../قسيمة-التوجيه/) أو [مدير العمليات](../مدير-العمليات/).
- حين لا تحتاج الأجزاء المقسمة أبدًا إعادة دمج. فأسقط المجمّع واكتفِ بالتقسيم والتوجيه.
- حين تجمّع نموذج قراءة لاستجابة واجهة برمجية متزامنة واحدة من عدة خدمات. فـ[تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/) الاسم والملاءمة الأفضل، بلا حالة تجميع دائمة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يرى المستدعون خطوة واحدة بنتيجة واحدة | ثلاثة أجزاء متحركة (قسّم، ووجّه، واجمع) للبناء، والنشر، والمراقبة |
| يتلقى كل معالِج الأجزاء التي يفهمها فقط | التأخير الكلي محدود بأبطأ جزء، إضافة إلى عبء التجميع |
| تعمل الأجزاء بالتوازي، معزولة عن إخفاقات بعضها | يجب التعبير عن النتائج الجزئية ومعالجتها صراحة |
| أنواع العناصر الجديدة تعني مسارًا ومعالِجًا جديدين، لا أكثر | يضيف الارتباط، والمهل، وحالة المجمّع تعقيدًا تشغيليًا |
| قابل لإعادة الاستخدام عبر التدفقات التي تحتاج المعالجة المركبة نفسها | يمتد التصحيح عبر عدة مكونات ما لم يتبع التتبع معرّف الارتباط |

التوتر المحوري بين التغليف والوضوح. قيمة النمط أنه يخفي توزيعًا وتجميعًا خلف واجهة واحدة، فيرى المستدعي رسالة واحدة تدخل ورسالة واحدة تخرج. والإخفاء نفسه يجعل من السهل نسيان أن استدعاء «تحقق من الطلب» واحدًا يعتمد على ثلاثة أنظمة، قد يكون أيٌّ منها بطيئًا أو متعطلًا. اكشف الأجزاء في قابلية المراقبة لديك حتى وأنت تخفيها في واجهاتك: وسم كل جزء بمعرّف ارتباط الأب، وتتبّع عبر التقسيم، واجعل «جزئي» نتيجة صريحة يجب أن يعالجها المستدعي.

## ملاحظات التنفيذ

- **قرّر داخل العملية أم موزعًا.** النسخة داخل العملية أعلاه بسيطة وسريعة، لكن حالتها تعيش في الذاكرة طوال الاستدعاء. والنسخة القائمة على الوسيط تنجو من إعادات التشغيل وتوسّع المعالِجات باستقلال، بكلفة حالة مجمّع دائمة وسباكة ارتباط.
- **أبقِ ترتيب النتائج حتميًا.** خزّن كل نتيجة عند فهرس جزئها، أو رتّب برقم التسلسل في المجمّع، حتى لا يعتمد الخرج على أي معالِج انتهى أولًا.
- **حوّل الإخفاقات إلى نتائج.** ينبغي أن ينتج الجزء الذي يخفق أو تنتهي مهلته نتيجة «مجهول» محددة النوع، حتى يستطيع المجمّع الاكتمال مع ذلك ويستطيع المستدعي القرار. ورمي استثناء من جزء واحد ينبغي ألا يتجاهل الأخرى.
- **حدّ التزامن.** طلب بـ400 سطر يجب ألا يفتح 400 اتصال متزامن بخدمة المخزون. ويستخدم المثال مجموعة عمال صغيرة لهذا السبب.
- **وجّه الأنواع المجهولة إلى مكان مرئي.** العنصر بلا معالِج مطابق ينبغي أن ينتج نتيجة إخفاق صريحة أو يذهب إلى [قناة الرسائل غير الصالحة](../قناة-الرسائل-غير-الصالحة/)، ولا يختفي أبدًا.
- **اختبر الأجزاء الثلاثة منفصلة.** التقسيم، والتوجيه، والتجميع كلٌّ دالة نقية على بيانات عادية. اختبرها مباشرة، ثم اختبر التركيب بمعالِجات مزيفة تخفق، وتعلق، وتنجح.

## استخدامات معروفة

- يوثّق Apache Camel معالج الرسائل المركّب وينفذه بمعالِج `split` الخاص به إضافة إلى استراتيجية تجميع تبني الاستجابة المدمجة من الأجزاء المعالجة.
- تجمع تدفقات Spring Integration عادةً مقسّمًا، وموجّهًا، ومجمّعًا، معتمدة على ترويسات التسلسل التي يطبقها المقسّم للارتباط.
- تنفذ حالة Map في AWS Step Functions، مع حالة Choice داخل التكرار، شكل قسّم ووجّه واجمع نفسه تدفقَ عمل، بجمع نتائج كل التكرارات في مصفوفة.
- يستخدمه Hohpe وWoolf في مثال معالجة الطلبات لديهما، حيث يُتحقق من كل صنف طلب مقابل نظام المخزون المسؤول عن نوع ذلك الصنف.

## أنماط ذات صلة

- [المُقسِّم](../المُقسِّم/): المرحلة الأولى؛ يكسر الرسالة إلى أجزاء.
- [الموجّه القائم على المحتوى](../الموجّه-القائم-على-المحتوى/): المرحلة الوسطى؛ يرسل كل جزء إلى معالِجه.
- [المُجمِّع](../المُجمِّع/): المرحلة الأخيرة؛ يعيد تجميع النتائج في رسالة واحدة.
- [التوزيع والتجميع](../التوزيع-والتجميع/): يرسل الرسالة نفسها إلى عدة معالِجات بدلًا من أجزاء مختلفة إلى معالِجات مختلفة.
- [قسيمة التوجيه](../قسيمة-التوجيه/): تعالج رسالة واحدة عبر عدة خطوات بالتسلسل.
- [مدير العمليات](../مدير-العمليات/): ينسّق تدفقات متعددة الخطوات تعتمد خطوتها التالية على نتائج سابقة.
- [تركيب واجهات برمجة التطبيقات](../تركيب-واجهات-برمجة-التطبيقات/): القريب المتزامن على جانب الاستعلام المستخدم لبناء استجابة واجهة برمجية واحدة من عدة خدمات.
- [معرّف الارتباط](../معرّف-الارتباط/): يربط كل جزء ونتيجة عائدًا بالرسالة الأصلية.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. نمط «Composed Message Processor». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Composed Message Processor»، موقع Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DistributionAggregate.html>
- Gregor Hohpe وBobby Woolf، «Splitter»، موقع Enterprise Integration Patterns. مثال الطلبات الذي يبني عليه هذا النمط. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Sequencer.html>
- توثيق Apache Camel، «Composed Message Processor». <https://camel.apache.org/components/latest/eips/composed-message-processor.html>
- مرجع Spring Integration، «Splitter» و«Aggregator». <https://docs.spring.io/spring-integration/reference/splitter.html>
- توثيق AWS، «Map workflow state»، دليل مطوري AWS Step Functions. <https://docs.aws.amazon.com/step-functions/latest/dg/state-map.html>
- Chris Richardson، «Pattern: API Composition»، microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Claus Ibsen وJonathan Anstey، *Camel in Action*، الطبعة الثانية، Manning، 2018. <https://www.manning.com/books/camel-in-action-second-edition>
