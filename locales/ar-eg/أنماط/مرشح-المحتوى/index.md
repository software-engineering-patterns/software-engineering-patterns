---
title: مرشح المحتوى
slug: مرشح-المحتوى
category: enterprise-integration
kind: pattern
summary: أزل من كل رسالة عناصر البيانات التي لا يحتاجها المستقبِل، وبسّط بنيتها، حتى لا يحصل المستقبِل إلا على ما ينبغي أن يراه.
aliases:
  - مرشح المحتوى
  - مرشح الحقول
  - إسقاط الرسالة
  - Content Filter
  - Field filter
  - Message projection
tags:
  - messaging
  - transformation
  - integration
  - privacy
related:
  - مُثري-المحتوى
  - مرشح-الرسائل
  - إيصال-الاستلام
  - مترجم-الرسائل
  - المستهلك-الانتقائي
  - نموذج-البيانات-القياسي
  - طبقة-مكافحة-الفساد
  - المُطبِّع
---
# مرشح المحتوى

## ملخص

يأخذ مرشح المحتوى رسالة ويمرر رسالة أصغر: يُسقط الحقول التي لا يحتاجها المستقبِل، وكثيرًا ما يسطّح البنى العميقة أو المتكررة إلى شكل بسيط. وتمر كل رسالة مع ذلك؛ إنما تحمل كلٌّ أقل. وهو عكس مُثري المحتوى، وينبغي ألا يُخلط بمرشح الرسائل، الذي يُسقط رسائل كاملة.

## أسماء أخرى

مرشح الحقول، وإسقاط الرسالة. وبمصطلحات قواعد البيانات العملية [إسقاط](https://en.wikipedia.org/wiki/Projection_(relational_algebra)): احتفظ ببعض الأعمدة، وتجاهل الباقي.

## الغرض

تبسيط التعامل مع رسالة كبيرة أو معقدة حين لا يهتم المستقبِل إلا ببضعة عناصر بيانات، ومنع البيانات التي يجب ألا يراها المستقبِل من الوصول إليه أبدًا.

## المشكلة

تنشر شركة صناديق اشتراك حدث `OrderCompleted` من نظام طلباتها. والحدث مبني للمستهلكين الداخليين وهذا ظاهر: اسم العميل، والبريد، والهاتف، وعنوانا الشحن والفوترة الكاملان، وآخر أربعة أرقام من البطاقة وشهر انتهائها، ورسائل الهدايا، وشجرة متداخلة من الأسطر بحزم داخل حزم، وأرقام الهوامش الداخلية، ودرجة الاحتيال.

يظهر مستهلكان جديدان. يريد مورّد تحليلات تسويقية قياس أي الحزم تُباع في أي المناطق. ويريد شريك محاسبة كربونية أوزان الأصناف ومناطق الوجهة لتقدير انبعاثات الشحن. ولا يحتاج أيٌّ منهما، ولا ينبغي أن يتلقى أيٌّ منهما، الأسماء، أو البريد، أو بيانات البطاقات، أو رسائل الهدايا، أو الهوامش. ويعاني كلاهما مع شجرة الحزم المتداخلة.

إرسال الحدث الكامل إليهما سيسرّب [البيانات الشخصية](https://en.wikipedia.org/wiki/Personal_data) والأسرار التجارية إلى أطراف خارجية، ويوسّع نطاق كل تدقيق خصوصية، ويجبر فريقين خارجيين على تحليل بنية ستظل تتغير كلما أضاف الفريق الداخلي حقولًا. وطلب نشر حدث مفصّل لكل مستهلك من نظام الطلبات يقرنه باحتياجات كل شريك. يجب أن يقطع شيء بينهما كل رسالة إلى ما ينبغي أن يحصل عليه كل مستقبِل.

## السياق والقوى المؤثرة

- **ينشر المنتجون رسائل غنية.** تحمل الأحداث الداخلية وتصديرات التطبيقات الجاهزة كل شيء، لأن مستهلكين كثيرين يحتاجون مجموعات جزئية مختلفة.
- **يحتاج المستقبِلون القليل.** يستخدم أغلب المستهلكين حفنة من الحقول، وكل حقل إضافي حقل قد يبدؤون الاعتماد عليه.
- **بعض البيانات يجب ألا تعبر حدًا.** تحد قوانين الخصوصية، والعقود، وسياسة الأمان ما يجوز لكل مستقبِل حمله. و[تقليل البيانات](https://en.wikipedia.org/wiki/Data_minimization) مبدأ قانوني في بعض الولايات القضائية، لا مجرد ذوق حسن.
- **البنية مهمة بقدر الحجم.** كثيرًا ما تصدّر التطبيقات الجاهزة تسلسلات هرمية عميقة متكررة منمذجة على جداولها الداخلية، ويريد المستقبِلون سجلًا مسطحًا.
- **تتطور مخططات المنتج.** إن رأى المستقبِل كل حقل، يصبح كل تغيير داخلي تغييرًا خارجيًا.
- **كل مرشح ربط إضافي للصيانة.** تتعفن الربطات حين لا يملكها أحد.

## الحل

ضع مرشح محتوى على المسار إلى كل مستقبِل يحتاج رؤية مقلصة. يقرأ المرشح كل رسالة ويبني رسالة جديدة لا تحتوي إلا الحقول المختارة، ربما معاد تسميتها، أو مخشّنة، أو مسطحة. ولا يبحث عن أي شيء جديد ولا يقرر هل ينبغي تسليم الرسالة؛ بل يقلّص فقط.

المشاركون:

- **الرسالة المصدر**: الرسالة الغنية الكاملة كما ينشرها المنتج.
- **مرشح المحتوى**: محوّل يختار الحقول، ويسطّحها، وفي بعض الحالات يقنّعها.
- **الرسالة المرشحة**: الرسالة المقلصة، بمخططها الخاص، يملكها الحد لا المنتج.
- **المستقبِل**: لا يرى إلا الرسالة المرشحة.

من السهل خلط هذا النمط بثلاثة جيران:

- يزيل [مرشح الرسائل](../مرشح-الرسائل/) رسائل كاملة من قناة بناءً على شرط. ويزيل مرشح المحتوى أجزاءً من كل رسالة. يجيب أحدهما عن «هل ينبغي أن تمر هذه الرسالة؟»، والآخر عن «ماذا ينبغي أن تحتوي هذه الرسالة؟».
- يتيح [المستهلك الانتقائي](../المستهلك-الانتقائي/) لمستقبِل اختيار أي الرسائل يأخذ من قناة. وكمرشح الرسائل، يعمل على رسائل كاملة.
- يضيف [مُثري المحتوى](../مُثري-المحتوى/) بيانات؛ ويزيلها مرشح المحتوى. وكثيرًا ما يعملان زوجًا، و[إيصال الاستلام](../إيصال-الاستلام/) ذلك الزوج بالضبط: رشّح عنصرًا كبيرًا للخارج وخزّنه، ثم أثرِه عائدًا حيث يُحتاج.

مرشح المحتوى [مترجم الرسائل](../مترجم-الرسائل/) خاص. وحين تعيد الرسالة المقلصة أيضًا تسمية المفاهيم بمفردات المستقبِل، تبدأ العمل جانبًا من [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/).

## البنية

```mermaid
flowchart LR
    Orders[Order system] -->|"OrderCompleted: customer, payment, addresses, nested lines, margins"| Topic[(orders.completed)]
    Topic --> F1[Analytics filter]
    Topic --> F2[Emissions filter]
    F1 -->|"orderRef, region, bundles, totals"| Vendor[Analytics vendor]
    F2 -->|"orderRef, destination region, weights"| Partner[Carbon partner]
```

ينشر نظام الطلبات حدثًا غنيًا واحدًا. ولكل مسار خارجي مرشحه الذي ينتج رسالة صغيرة مسطحة لمستقبِل واحد. ولا يرى المستقبِلون الحدث الأصلي أبدًا، وكل مرشح المكان الوحيد لمراجعة ما يعبر ذلك الحد.

## مثال

الحدث الكامل عميق ومليء بالبيانات الحساسة. والرسالة المرشحة لمورّد التحليلات مسطحة، وصغيرة، وآمنة للمشاركة.

```typescript
import { createHmac } from "node:crypto";

interface Address { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string }

interface OrderLine {
  sku: string;
  name: string;
  quantity: number;
  unitPriceCents: number;
  unitCostCents: number;      // internal margin data
  weightGrams: number;
  children?: OrderLine[];     // bundles contain lines, which may contain bundles
}

interface OrderCompleted {
  orderId: string;
  completedAt: string;
  customer: { id: string; fullName: string; email: string; phone?: string };
  shippingAddress: Address;
  billingAddress: Address;
  payment: { method: "card" | "wallet"; last4?: string; expiryMonth?: string };
  giftMessage?: string;
  fraudScore: number;
  lines: OrderLine[];
  totals: { subtotalCents: number; discountCents: number; shippingCents: number; taxCents: number };
}

// What the analytics vendor receives: flat and free of direct identifiers.
interface AnalyticsOrder {
  schema: "analytics.order.v1";
  orderRef: string;            // keyed hash, stable per order, not reversible by the vendor
  customerRef: string;         // keyed hash, lets the vendor count repeat customers
  completedOn: string;         // date only
  country: string;
  region: string;
  postalPrefix: string;        // coarsened location
  items: { sku: string; quantity: number; bundleSku?: string }[];
  revenueCents: number;
}
```

المرشح قائمة سماح صريحة. أي شيء غير مسمى هنا لا يغادر أبدًا، بما في ذلك الحقول التي سيضيفها فريق الطلبات العام القادم:

```typescript
export class AnalyticsContentFilter {
  constructor(private readonly pseudonymKey: Buffer) {}

  filter(order: OrderCompleted): AnalyticsOrder {
    const { country, region, postalCode } = order.shippingAddress;
    return {
      schema: "analytics.order.v1",
      orderRef: this.pseudonym("order", order.orderId),
      customerRef: this.pseudonym("customer", order.customer.id),
      completedOn: order.completedAt.slice(0, 10),
      country,
      region,
      postalPrefix: postalCode.replace(/\s+/g, "").slice(0, 3),
      items: flattenLines(order.lines),
      revenueCents: order.totals.subtotalCents - order.totals.discountCents,
    };
  }

  private pseudonym(kind: string, id: string): string {
    return createHmac("sha256", this.pseudonymKey).update(`${kind}:${id}`).digest("base64url").slice(0, 22);
  }
}

// Flatten the bundle tree into one list; keep only which top-level bundle an item came from.
function flattenLines(lines: OrderLine[], bundleSku?: string): AnalyticsOrder["items"] {
  return lines.flatMap((line) =>
    line.children?.length
      ? flattenLines(line.children, bundleSku ?? line.sku)
      : [{ sku: line.sku, quantity: line.quantity, ...(bundleSku ? { bundleSku } : {}) }],
  );
}
```

توصيله على المسار الصادر، إضافة إلى اختبار يحرس الحد. يسلسل الاختبار الخرج المرشح ويفحص أن لا قيمة حساسة من الدخل تنجو:

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const pseudonymKey: Buffer;
declare const sampleOrder: OrderCompleted;

const analyticsFilter = new AnalyticsContentFilter(pseudonymKey);

bus.consume<OrderCompleted>("orders.completed", async (order) => {
  await bus.publish("partners.analytics.orders", analyticsFilter.filter(order));
});

// Boundary test: nothing sensitive leaks, whatever the order contains.
const out = JSON.stringify(analyticsFilter.filter(sampleOrder));
const forbidden = [
  sampleOrder.orderId,
  sampleOrder.customer.id,
  sampleOrder.customer.fullName,
  sampleOrder.customer.email,
  sampleOrder.shippingAddress.line1,
  sampleOrder.payment.last4,
  sampleOrder.giftMessage,
].filter((v): v is string => Boolean(v));
for (const value of forbidden) {
  if (out.includes(value)) throw new Error(`content filter leaked a sensitive value: ${value}`);
}
```

لاحظ خيار التصميم: يبني المرشح كائنًا جديدًا حقلًا حقلًا بدلًا من حذف الحقول المعروفة الحساسية من نسخة. قائمة الحظر تُخفق مفتوحة؛ ففي اليوم الذي يضيف فيه أحد `customer.dateOfBirth`، يتسرب. وقائمة السماح تُخفق مغلقة.

## متى تستخدمه

- حين يحتاج مستقبِل مجموعة جزئية صغيرة من رسالة كبيرة، وتريد منعه من الاعتماد على الباقي.
- حين تعبر الرسائل حد ثقة، أو خصوصية، أو تنظيم، ويجب ألا تعبر بعض الحقول.
- حين يصدّر تطبيق جاهز بنى عميقة متكررة ويريد المستقبِل سجلًا مسطحًا.
- حين يجعل عرض النطاق، أو التخزين، أو التسعير لكل رسالة عند المستقبِل الحجم مهمًا.
- حين تريد أن يتطور المخطط الداخلي للمنتج دون كسر المستهلكين الخارجيين.

## متى لا تستخدمه

- حين تريد إيقاف بعض الرسائل كليًا، لا تقليمها. فذلك [مرشح الرسائل](../مرشح-الرسائل/) أو [المستهلك الانتقائي](../المستهلك-الانتقائي/).
- حين يحتاج المستقبِل بيانات تفتقدها الرسالة. فالترشيح لا يساعد؛ تحتاج [مُثري المحتوى](../مُثري-المحتوى/).
- حين يكون الجزء الكبير مرفقًا أو كتلة واحدة تحتاجها خطوة لاحقة. فاستخدم [إيصال الاستلام](../إيصال-الاستلام/) حتى يمكن استرجاع البيانات مجددًا.
- حين يكون المستهلك خدمة داخلية يملكها الفريق نفسه ويستخدم أغلب الحقول. فالمرشح يضيف ربطًا للصيانة بمكسب ضئيل.
- حين ما كان ينبغي أن تكون البيانات الحساسة في الحدث أصلًا. فأصلح عقد المنتج؛ فمرشح لاحق لا يزيل البيانات من الموضوع الذي نُشرت إليه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل المستقبِلون على رسائل صغيرة بسيطة أسهل في المعالجة | تحويل ومخطط إضافيان للصيانة لكل مستقبِل |
| تبقى البيانات الحساسة خارج الأنظمة التي ينبغي ألا تحملها | الترشيح فاقد؛ والبيانات المُسقطة هنا لا يمكن استعادتها لاحقًا |
| يستطيع المنتج تغيير الحقول الداخلية دون كسر المستقبِلين | تنجرف المرشحات إن لم يملكها أحد حين يتغير المخطط المصدر |
| يخفي التسطيح بنية التطبيقات الجاهزة | يحتاج الترميز المستعار والتخشين تصميمًا حذرًا لحماية الخصوصية فعلًا |
| يقلل عرض النطاق، والتخزين، والكلفة عند المستقبِل | لا تزال الرسالة الكاملة موجودة في المنبع ويجب حمايتها هناك |

التوتر المحوري بين التقليلية والاحتياجات المستقبلية. المرشح المحكم يُبقي المستقبِلين مفكوكي الاقتران ويُبقي البيانات الحساسة محتواة، لكن كل حقل تُسقطه حقل قد يريده مستقبِل لاحقًا، وطلبه يعني تغييرًا عند الحد. وذلك الاحتكاك عادةً ميزة: يجعل كل توسيع لما يعبر الحد قرارًا متعمدًا مراجَعًا. ابدأ بأصغر رسالة تلبي حاجة المستقبِل، وأضف الحقول عند الطلب.

## ملاحظات التنفيذ

- **استخدم قائمة سماح، لا قائمة حظر.** ابنِ الخرج من حقول مسماة. فتبقى الحقول الجديدة في المصدر داخلًا افتراضيًا.
- **أعطِ الرسالة المرشحة مخططها وإصدارها.** إنها عقد مع المستقبِل، منفصل عن مخطط المنتج.
- **رمّز ترميزًا مستعارًا بتجزئة ذات مفتاح.** يمكن عكس التجزئة العادية لبريد أو معرّف بالتخمين. استخدم مفتاحًا سريًا (HMAC) ودوّره وفق سياسة الاحتفاظ لديك. وتذكّر أن البيانات المرمزة ترميزًا مستعارًا كثيرًا ما تظل بيانات شخصية قانونًا.
- **خشّن بدلًا من الإسقاط حين يفيد.** تواريخ بدلًا من الطوابع الزمنية، وبادئات بريدية بدلًا من الرموز الكاملة، وفئات عمرية بدلًا من تواريخ الميلاد.
- **رشّح أقرب ما يمكن إلى المصدر.** البيانات التي لا تصل أبدًا إلى موضوع مشترك لا يمكن أن تتسرب منه. وحين يكون المنتج لك، قد يكون نشر حدث منفصل أدنى أفضل من الترشيح لاحقًا.
- **اختبر الحد.** اختبار تسرب كالذي أعلاه، يعمل ببيانات اختبار واقعية، تأمين رخيص.
- **استخدم أدوات تصريحية للحالات البسيطة.** تستطيع منصات كثيرة إسقاط الحقول أو إعادة تسميتها بالتهيئة؛ واحتفظ بالشيفرة للتسطيح والتقنيع.

## استخدامات معروفة

- Content Filter EIP في Apache Camel، يُنفذ عادةً بـXPath، أو JSONPath، أو معالِج يبني رسالة مقلصة.
- تحويلات الرسالة المفردة في Kafka Connect مثل ReplaceField، التي تضمّن الحقول، أو تستبعدها، أو تعيد تسميتها كلما تدفقت السجلات بين Kafka والأنظمة الخارجية.
- محوّلات الدخل في Amazon EventBridge، التي تختار حقولًا من حدث بمسارات JSON وتبني دخلًا أصغر لهدف.
- GraphQL، حيث يختار كل استعلام عميل بالضبط الحقول التي يريدها من مخطط أغنى.
- خطوط معالجة السجلات التي تنقّح الحقول الحساسة أو تُسقطها قبل شحن السجلات إلى خدمة سجلات خارجية.

## أنماط ذات صلة

- [مُثري المحتوى](../مُثري-المحتوى/): العملية العكسية، تضيف بيانات يحتاجها المستقبِل.
- [مرشح الرسائل](../مرشح-الرسائل/): يُسقط رسائل كاملة بشرط؛ ويقلّم مرشح المحتوى كل رسالة.
- [إيصال الاستلام](../إيصال-الاستلام/): يرشّح عنصرًا كبيرًا للخارج، ويخزّنه، ويُثريه عائدًا لاحقًا.
- [مترجم الرسائل](../مترجم-الرسائل/): نمط التحويل العام؛ ومرشح المحتوى مترجم مقلّص.
- [المستهلك الانتقائي](../المستهلك-الانتقائي/): يتيح لمستهلك اختيار أي الرسائل يتلقى، لا أي الحقول.
- [نموذج البيانات القياسي](../نموذج-البيانات-القياسي/): نموذج مشترك كثيرًا ما تُسقط منه المرشحات.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): حد يترجم نموذجًا آخر ويقلّصه إلى نموذجك.
- [المُطبِّع](../المُطبِّع/): يحوّل صيغًا كثيرة إلى واحدة؛ وكثيرًا ما تتبعه المرشحات.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لمرشح المحتوى. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Content Filter»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentFilter.html>
- توثيق Apache Camel، «Content Filter». <https://camel.apache.org/components/latest/eips/content-filter-eip.html>
- Amazon Web Services، «Amazon EventBridge input transformation»، دليل مستخدم Amazon EventBridge. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-transform-target-input.html>
- GraphQL Foundation، «Queries»، توثيق GraphQL. <https://graphql.org/learn/queries/>
- Microsoft، «Claim-Check pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- ويكيبيديا، «Data minimization». <https://en.wikipedia.org/wiki/Data_minimization>
- ويكيبيديا، «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
