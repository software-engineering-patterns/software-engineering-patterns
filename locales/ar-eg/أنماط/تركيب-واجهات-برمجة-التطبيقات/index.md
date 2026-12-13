---
title: تركيب واجهات برمجة التطبيقات
slug: تركيب-واجهات-برمجة-التطبيقات
category: microservices
kind: pattern
summary: أجب عن استعلام يمتد عبر عدة خدمات باستدعاء كل خدمة تملك جزءًا من البيانات وربط النتائج في الذاكرة.
aliases:
  - تركيب الواجهات البرمجية
  - مركّب الواجهات البرمجية
  - تركيب الاستعلامات
  - API Composition
  - API Composer
  - Query Composition
tags:
  - microservices
  - queries
  - distributed-systems
  - data-management
related:
  - بوابة-واجهة-برمجة-التطبيقات
  - التجميع-في-البوابة
  - واجهات-خلفية-للواجهات-الأمامية
  - فصل-مسؤولية-الأوامر-والاستعلامات
  - قاعدة-بيانات-لكل-خدمة
  - التوزيع-والتجميع
  - المهلة
  - قاطع-الدائرة
---
# تركيب واجهات برمجة التطبيقات

## ملخص

ينفذ تركيب الواجهات البرمجية استعلامًا يحتاج بيانات من عدة خدمات بجعل مكوّن واحد، مركّب الواجهات البرمجية، يستدعي كل خدمة تملك قطعة من الجواب ويخيط الردود معًا في الذاكرة. إنه أبسط طريقة للاستعلام عبر حدود الخدمات حين تحتفظ كل خدمة بقاعدة بياناتها، ويعمل جيدًا حتى تكبر الروابط أو يبدأ المركّب الانتظار على اعتماديات بطيئة كثيرة جدًا.

## أسماء أخرى

مركّب الواجهات البرمجية (API Composer)، وتركيب الاستعلامات (Query Composition). وحين يعيش المركّب داخل بوابة واجهات برمجية، يسمي Azure Architecture Center من Microsoft الفكرة نفسها تجميع البوابة (Gateway Aggregation).

## الغرض

السماح لعميل بطرح سؤال واحد («أرني الطلب 8841 بحالة دفعه وتوصيله») والحصول على جواب واحد، مع أن البيانات خلف ذلك الجواب تملكها عدة خدمات بقواعد بيانات منفصلة وخاصة.

## المشكلة

تشغّل متجرًا إلكترونيًا مبنيًا مجموعةَ خدمات مصغرة. تملك خدمة الطلبات الطلبات والبنود. وتملك خدمة المدفوعات الخصومات والاستردادات. وتملك خدمة الشحن الشحنات وأحداث التتبع. وتملك خدمة العملاء الأسماء، والعناوين، ومستويات الولاء. وتتبع كل خدمة [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/)، فلا تحمل قاعدة بيانات واحدة كل ذلك.

يحتاج فريق دعم العملاء شاشة «تفاصيل الطلب». يكتب الموظف رقم طلب ويتوقع رؤية اسم العميل، والبنود، وهل خُصمت البطاقة، وأين الطرد. في متراصّ هذا [ربط](https://en.wikipedia.org/wiki/Join_(SQL)) SQL واحد عبر أربعة جداول. وفي نظامك، تعيش تلك الجداول في أربع قواعد بيانات، ربما من أربعة أنواع مختلفة، ولا يُسمح لك بمد يدك إلى قاعدة بيانات خدمة أخرى.

تستطيع جعل تطبيق الدعم على الويب يستدعي الخدمات الأربع بنفسه. وذلك يدفع التنسيق إلى كل عميل، ويضاعف الرحلات عبر الشبكات البطيئة، ويسرّب حدود خدماتك الداخلية إلى واجهة المستخدم. وتستطيع نسخ كل البيانات إلى مكان واحد، لكن ذلك مشروع حقيقي بأسئلة اتساق حقيقية، وفريق الدعم يريد الشاشة في هذه الدورة.

## السياق والقوى المؤثرة

- **ملكية البيانات مقسمة عمدًا.** تغلّف كل خدمة بياناتها حتى تستطيع الفرق تغيير المخططات باستقلال. والاستعلام الذي يعبر الخدمات لا يستطيع ببساطة ربط الجداول.
- **يريد العملاء استدعاءً واحدًا.** يدفع عملاء الجوال والمتصفح ثمنًا باهظًا لكل رحلة وينبغي ألا يعرفوا كيف قُسّمت خدماتك.
- **معظم الاستعلامات العابرة للخدمات صغيرة.** جلب طلب واحد وسجلاته المرتبطة يلمس حفنة صفوف، وربطها في الذاكرة رخيص.
- **الإتاحة تتضاعف.** إن احتاج المركّب أربع خدمات للإجابة، فإتاحة الاستعلام تقارب حاصل ضرب إتاحاتها.
- **التأخير مقيد بأبطأ استدعاء.** تساعد الاستدعاءات المتوازية، لكن المركّب لا يزال ينتظر أبطأ اعتمادية مطلوبة.
- **الاتساق ليس معامَليًا.** تُقرأ الخدمات الأربع في لحظات مختلفة قليلًا، فقد تكون الرؤية المجمعة غير متسقة لحظيًا.
- **بعض البيانات أهم من غيرها.** الطلب بلا مستوى ولائه لا يزال مفيدًا؛ والطلب بلا بنوده ليس كذلك.

## الحل

أدخل مركّب واجهات برمجية: مكوّنًا يملك استعلامًا واحدًا عابرًا للخدمات. يستدعي الخدمات المزوّدة التي تحمل البيانات، بالتوازي في الأفضل حيث لا اعتماديات بين الاستدعاءات، ويجمع استجاباتها في الشكل الذي طلبه العميل.

المشاركون:

- **العميل**: يطرح سؤالًا واحدًا عبر نقطة نهاية واحدة.
- **مركّب الواجهات البرمجية**: يعرف أي المزوّدين يحمل أي أجزاء الجواب، ويستدعيهم، ويعالج الإخفاق الجزئي، ويؤدي الربط في الذاكرة. ويمكن أن يعيش في [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، أو في خدمة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/)، أو في خدمة استعلام مخصصة، أو في العميل نفسه.
- **الخدمات المزوّدة**: تكشف كلٌّ منها واجهة استعلام برمجية فوق البيانات التي تملكها. ولا تعرف شيئًا عن التركيب.

حيث تعتمد الاستدعاءات على بعضها (تحتاج معرّف عميل الطلب قبل أن تستطيع جلب العميل)، يرتبها المركّب؛ وكل ما عدا ذلك يعمل بالتزامن. ويقرر المركّب أيضًا، لكل مزوّد، إن كان الإخفاق قاتلًا أم يستطيع إرجاع جواب جزئي بعلامة واضحة على أن شيئًا مفقود.

## البنية

```mermaid
sequenceDiagram
    participant C as Support app
    participant A as Order details composer
    participant O as Order service
    participant P as Payment service
    participant S as Shipping service
    participant U as Customer service
    C->>A: GET /order-details/8841
    A->>O: GET /orders/8841
    O-->>A: order (customerId, items)
    par in parallel
        A->>P: GET /payments?orderId=8841
        A->>S: GET /shipments?orderId=8841
        A->>U: GET /customers/c-77
    end
    P-->>A: charges
    S-->>A: shipment
    U-->>A: customer
    A-->>C: combined order details
```

يجلب المركّب الطلب أولًا لأن البحث عن العميل يعتمد عليه. ثم يتفرع إلى المزوّدين الثلاثة الباقين دفعة واحدة، وينتظرهم جميعًا (كلٌّ بمهلته)، ويدمج الردود. ولا يحتاج بحثا الدفع والشحن إلا معرّف الطلب، فيستطيع مركّب أذكى بدءهما بجانب استدعاء الطلب؛ والمثال أدناه يفعل ذلك بالضبط.

## مثال

يبني المركّب أدناه رؤية شاشة الدعم. بيانات الطلب مطلوبة؛ وبيانات الدفع، والشحن، والعميل اختيارية، فتنتج إخفاقاتها استجابة جزئية بدلًا من خطأ. ويحصل كل استدعاء على مهلته، وتعمل الاستدعاءات التي لا تعتمد على بعضها بالتزامن.

```typescript
interface Order {
  id: string;
  customerId: string;
  placedAt: string;
  items: { sku: string; quantity: number; unitPriceCents: number }[];
}
interface Payment { orderId: string; status: "authorized" | "captured" | "refunded" | "failed"; amountCents: number }
interface Shipment { orderId: string; carrier: string; trackingNumber: string; status: string }
interface Customer { id: string; name: string; loyaltyTier: "standard" | "gold" }

export class ProviderError extends Error {
  constructor(public readonly provider: string, public readonly status: number | "timeout" | "network") {
    super(`${provider} failed: ${status}`);
    this.name = "ProviderError";
  }
}

async function getJson<T>(provider: string, url: string, timeoutMs: number): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ProviderError(provider, timedOut ? "timeout" : "network");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

export interface OrderDetails {
  orderId: string;
  placedAt: string;
  items: Order["items"];
  totalCents: number;
  customer: Customer | null;
  payment: Payment | null;
  shipment: Shipment | null;
  missing: string[]; // providers that did not answer; the UI shows a banner
}

export class OrderDetailsComposer {
  constructor(
    private readonly urls: { orders: string; payments: string; shipping: string; customers: string },
    private readonly timeoutMs = 800,
  ) {}

  async compose(orderId: string): Promise<OrderDetails | null> {
    const id = encodeURIComponent(orderId);
    // Payment and shipping only need the order ID, so start them right away.
    const paymentP = getJson<Payment>("payments", `${this.urls.payments}/payments?orderId=${id}`, this.timeoutMs);
    const shipmentP = getJson<Shipment>("shipping", `${this.urls.shipping}/shipments?orderId=${id}`, this.timeoutMs);
    // Avoid unhandled rejections if the required call fails first.
    paymentP.catch(() => undefined);
    shipmentP.catch(() => undefined);

    // Required: if this fails, the whole query fails.
    const order = await getJson<Order>("orders", `${this.urls.orders}/orders/${id}`, this.timeoutMs);
    if (order === null) return null;

    const customerP = getJson<Customer>(
      "customers",
      `${this.urls.customers}/customers/${encodeURIComponent(order.customerId)}`,
      this.timeoutMs,
    );

    const [payment, shipment, customer] = await Promise.allSettled([paymentP, shipmentP, customerP]);
    const missing: string[] = [];
    const valueOf = <T>(result: PromiseSettledResult<T | null>, name: string): T | null => {
      if (result.status === "fulfilled") return result.value;
      missing.push(name);
      return null;
    };

    return {
      orderId: order.id,
      placedAt: order.placedAt,
      items: order.items,
      totalCents: order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
      payment: valueOf(payment, "payments"),
      shipment: valueOf(shipment, "shipping"),
      customer: valueOf(customer, "customers"),
      missing,
    };
  }
}
```

استعلامات المجموعات هي حيث يصبح التركيب أصعب. فسرد طلبات عميل الأخيرة بحالة شحناتها ينبغي ألا يستدعي خدمة الشحن مرة لكل طلب. اطلب من المزوّد دفعة واربط بالمفتاح:

```typescript
export async function recentOrdersWithShipping(
  urls: { orders: string; shipping: string },
  customerId: string,
): Promise<(Order & { shipmentStatus: string | null })[]> {
  const orders =
    (await getJson<Order[]>("orders", `${urls.orders}/orders?customerId=${encodeURIComponent(customerId)}&limit=20`, 800)) ?? [];
  if (orders.length === 0) return [];

  const ids = orders.map((o) => encodeURIComponent(o.id)).join(",");
  let shipments: Shipment[] = [];
  try {
    shipments = (await getJson<Shipment[]>("shipping", `${urls.shipping}/shipments?orderIds=${ids}`, 800)) ?? [];
  } catch {
    // Optional data: show orders without shipping status rather than failing.
  }

  const byOrder = new Map(shipments.map((s) => [s.orderId, s.status]));
  return orders.map((o) => ({ ...o, shipmentStatus: byOrder.get(o.id) ?? null }));
}

// Usage in an HTTP handler
const composer = new OrderDetailsComposer({
  orders: "http://orders.internal",
  payments: "http://payments.internal",
  shipping: "http://shipping.internal",
  customers: "http://customers.internal",
});

export async function handleOrderDetails(orderId: string): Promise<{ status: number; body: unknown }> {
  try {
    const details = await composer.compose(orderId);
    return details ? { status: 200, body: details } : { status: 404, body: { error: "order not found" } };
  } catch (error) {
    if (error instanceof ProviderError) return { status: 503, body: { error: error.message } };
    throw error;
  }
}
```

ثلاثة خيارات في هذه الشيفرة تستحق النسخ. المزوّدون المطلوبون والاختياريون صريحون، فتتدهور الاستجابة بدلًا من أن تنهار. وتحوّل نقطة النهاية الدفعية (`?orderIds=...`) ما كان سيصبح مشكلة استعلام N+1 إلى استدعاءين. وتخبر قائمة `missing` العميل بصدق بما لم يحصل عليه، فيرى موظف الدعم «حالة الشحن غير متاحة» بدلًا من حقل فارغ بصمت.

## متى تستخدمه

- حين يحتاج عميل رؤية للقراءة فقط تجمع بيانات تملكها خدمتان إلى خمس، وكل قطعة بحث صغير بمفتاح.
- حين اعتمدت [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/) وتحتاج استعلامات عابرة للخدمات دون مشاركة قواعد البيانات.
- حين تحتاج الرؤية سريعًا والاستعلام ليس مهمًا بعد بما يكفي لتبرير نموذج قراءة مخصص.
- حين يجب أن تكون البيانات حالية: لا تستطيع تحمّل تأخر التكرار لرؤية تُصان منفصلة.
- حين يحتاج عملاء مختلفون تركيبات مختلفة، وتستطيع طبقة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) استضافة مركّب لكل عميل.

## متى لا تستخدمه

- حين يرشح الاستعلام أو يرتب على حقول تملكها خدمات مختلفة («كل عملاء المستوى الذهبي الذين تأخر طردهم»). فسيضطر المركّب لسحب مجموعات بيانات كبيرة من كل مزوّد والترشيح في الذاكرة. ابنِ نموذج قراءة بـ[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/) بدلًا من ذلك.
- حين يتضمن الربط آلاف الصفوف لكل طلب، أو يجب أن يكون الترقيم متسقًا عبر المزوّدين.
- حين يقع الاستعلام على مسار ساخن بميزانية تأخير ضيقة، وأحد المزوّدين بطيء بانتظام.
- حين تقل الإتاحة المجمعة لكل المزوّدين المطلوبين عما يجب أن تقدمه الشاشة.
- حين تجد نفسك تكتب قواعد عمل (التسعير، والأهلية) داخل المركّب. فذلك المنطق مكانه خدمة تملكه، لا ربط على جانب القراءة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| بسيط البناء والفهم: استدعاءات عادية وربط في الذاكرة | غير كفء لمجموعات البيانات الكبيرة، والترشيح، والترتيب عبر المزوّدين |
| يحترم ملكية الخدمات للبيانات؛ لا قاعدة بيانات مشتركة | تنخفض الإتاحة مع نمو عدد المزوّدين المطلوبين |
| يقرأ دائمًا البيانات الحالية من مصدر الحقيقة | التأخير على الأقل تأخير أبطأ مزوّد مطلوب |
| يخفي حدود الخدمات الداخلية عن العملاء | الرؤية المجمعة غير متسقة معامَليًا |
| يستطيع التدهور برشاقة حين يخفق المزوّدون الاختياريون | قد يصبح المركّب مكبًّا للمنطق والاقتران |

التوتر المحوري الطزاجة والبساطة مقابل الكفاءة والإتاحة. يقرأ التركيب بيانات حية من المالكين، ما يُبقي التصميم صادقًا ورخيص البدء. لكن كل مزوّد تضيفه استدعاء شبكة آخر قد يكون بطيئًا أو معطلًا، وكل ترشيح عبر المزوّدين مجموعة بيانات يجب أن تجرها عبر الشبكة. ابدأ بالتركيب لعمليات البحث بالمفاتيح والتفرعات الصغيرة؛ وانتقل إلى رؤية CQRS حين يحتاج الاستعلام ترشيحًا عابرًا للخدمات، أو حجمًا عاليًا، أو إتاحة لا يستطيع المزوّدون تقديمها مجتمعين.

## ملاحظات التنفيذ

- **وازِ بحسب مخطط الاعتماديات.** ارسم أي الاستدعاءات تحتاج بيانات من أيها. شغّل كل ما لا اعتمادية له دفعة واحدة. تجعل المكتبات التفاعلية أو اللاتزامنية هذا سهلًا، لكن `Promise.all` العادي يكفي كثيرًا.
- **أعطِ كل استدعاء [المهلة](../المهلة/) خاصة به**، وموعدًا نهائيًا كليًا للاستعلام. وغلّف المزوّدين المتقلبين بـ[قاطع الدائرة](../قاطع-الدائرة/) حتى لا يكلف مزوّد اختياري ميت شيئًا بدلًا من 800 ملي ثانية.
- **صنّف المزوّدين مطلوبين أو اختياريين** ووثّق ذلك. تحتاج الاستجابات الجزئية مخططًا يستطيع قول «غير معروف»، لا مجرد `null` تخطئه الواجهة بأنه «لا شيء».
- **اطلب من المزوّدين نقاط نهاية دفعية.** التفرع لكل صف أشيع علة أداء في المركّبات.
- **اقبل [الاتساق النهائي](https://en.wikipedia.org/wiki/Eventual_consistency) في الرؤية.** قد يُلتقط دفع بين قراءتك للطلب وقراءتك للدفع. اعرض الطوابع الزمنية حيث يهم ذلك.
- **خزّن مؤقتًا بحذر.** يساعد تخزين استجابات المزوّدين مؤقتًا في المركّب، لكن كل ذاكرة مؤقتة تضيف بيات فوق عدم الاتساق الموجود أصلًا.
- **تتبّع التفرع.** انشر معرّف ارتباط إلى كل مزوّد حتى يمكن تفكيك استعلام مركّب بطيء استدعاءً استدعاءً.
- **الموضع مهم.** في بوابة، يتشارك كل العملاء التركيب لكنه يقرن البوابة بكل استعلام. وفي BFF، يكون مفصّلًا لكل عميل. وفي خدمة استعلام مخصصة، يستطيع النمو إلى نطاقه باختباراته.

## استخدامات معروفة

- ركّبت طبقة الواجهات البرمجية في Netflix تاريخيًا استدعاءات لخدمات خلفية كثيرة لكل طلب جهاز، ويواصل عملها على اتحاد GraphQL ذلك النهج.
- خوادم GraphQL وبوابات الاتحاد، مثل Apollo Federation، مركّبات واجهات برمجية عامة الغرض: تستدعي المحلّلات خدمات مختلفة ويجمّع الخادم استجابة واحدة.
- ينفذ تطبيق المثال FTGO لدى Chris Richardson في *Microservices Patterns* الدالة `findOrder()` تركيبًا فوق خدمات الطلبات، والمطبخ، والتوصيل، والمحاسبة.

## أنماط ذات صلة

- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): موطن شائع للمركّبات؛ تعالج البوابة التوجيه وشواغل الحافة، والتركيب مهمة قد تتولاها.
- [التجميع في البوابة](../التجميع-في-البوابة/): اسم Microsoft للتركيب الموضوع تحديدًا في البوابة، مؤطرًا طريقةً لتقليل ثرثرة العملاء.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): بوابة لكل عميل تعيش فيها المركّبات الخاصة بالعميل.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): البديل حين يكون التركيب بطيئًا جدًا أو غير متاح جدًا؛ صُن رؤية محسوبة مسبقًا بدلًا من الربط وقت القراءة.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): تقسيم البيانات الذي يجعل التركيب ضروريًا.
- [التوزيع والتجميع](../التوزيع-والتجميع/): القريب في المراسلة. يبث Scatter-Gather الطلب نفسه إلى متلقين كثيرين ويجمّع ردودهم؛ ويرسل تركيب الواجهات البرمجية طلبات مختلفة إلى مالكين مختلفين ويربط النتائج.
- [المهلة](../المهلة/) و[قاطع الدائرة](../قاطع-الدائرة/): يمنعان مزوّدًا بطيئًا واحدًا من تعطيل كل استعلام مركّب.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns: With examples in Java*، Manning، 2018، الفصل 7، «Implementing queries in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: API Composition»، microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson، «Pattern: Command Query Responsibility Segregation (CQRS)»، microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Microsoft، «Gateway Aggregation pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft، «Use API gateways in microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Sam Newman، «Backends For Frontends»، samnewman.io. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman، *Building Microservices: Designing Fine-Grained Systems*، الطبعة الثانية، O'Reilly، 2021.
- Gregor Hohpe وBobby Woolf، «Scatter-Gather»، *Enterprise Integration Patterns*، Addison-Wesley، 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Apollo GraphQL، توثيق «Apollo Federation». <https://www.apollographql.com/docs/federation/>
