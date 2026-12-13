---
title: الواجهة
slug: الواجهة
category: object-oriented-design
kind: pattern
summary: قدّم واجهة واحدة بسيطة موجهة بالمهام أمام نظام فرعي معقد، حتى لا يحتاج أغلب العملاء أبدًا إلى تعلم أصنافه الكثيرة.
aliases:
  - الواجهة المبسطة
  - الواجهة الأمامية
  - Facade
tags:
  - gof
  - structural
  - encapsulation
  - layering
related:
  - المحوّل
  - الوسيط
  - الواجهة-البعيدة
  - البوابة
  - بوابة-واجهة-برمجة-التطبيقات
  - طبقة-الخدمة
  - واجهة-الغلاف
  - قانون-ديميتر
---
# الواجهة

## ملخص

الواجهة المبسطة كائن يقدّم عمليات قليلة عالية المستوى («قدّم هذا الطلب»، «حوّل هذا الفيديو»، «أرسل هذه الفاتورة») وينفّذها بتنسيق عدة أصناف أدنى مستوى. يستدعي العملاء الواجهة المبسطة بدلًا من تعلّم أي الكائنات يُنشئون، وبأي ترتيب يستدعونها، وكيف ينظّفون حين يفشل شيء ما. ويبقى النظام الفرعي متاحًا بالكامل للعملاء القليلين الذين يحتاجون إلى تفاصيله؛ والواجهة المبسطة تختصر المسار الشائع فحسب.

## الغرض

توفير واجهة موحدة لمجموعة من الواجهات في نظام فرعي. تعرّف الواجهة المبسطة واجهة أعلى مستوى تجعل النظام الفرعي أسهل استخدامًا. وهي تقلل عدد الكائنات التي يجب أن يعرفها العملاء، فتقلل الترابط بين العملاء والتفاصيل الداخلية للنظام الفرعي، دون إخفاء النظام الفرعي عن العملاء الذين يحتاجونه.

## المشكلة

يتضمن تقديم طلب في متجرك خمس وحدات، يملك كلًّا منها فريق مختلف: المخزون (حجز البضاعة)، والتسعير (حساب الضريبة والخصومات)، والمدفوعات (تفويض بطاقة)، والتوصيل (إنشاء شحنة)، والإشعارات (إرسال بريد التأكيد). ولكل وحدة واجهة برمجة تطبيقات معقولة خاصة بها. والمشكلة في المستدعين.

يستدعي متحكم إتمام الشراء على الويب الخمس كلها بالترتيب الصحيح، مع التعويضات الصحيحة: إذا فشل تفويض الدفع، فحرّر حجز المخزون؛ وإذا فشل إنشاء الشحنة، فألغِ التفويض وحرّر المخزون. ثم احتاجت واجهة الهاتف المحمول إلى إتمام الشراء فنسخت المتحكم. ثم بنى فريق دعم العملاء شاشة «تقديم طلب نيابة عن العميل» فنسخه مرة أخرى. ثم نسخته مهمة تجديد الاشتراكات مرة رابعة، لكنها نسيت تحرير الحجوزات حين يفشل الدفع، فيتسرب المخزون خارج المجمّع القابل للبيع كل ليلة.

صار أربعة مستدعين يعرفون التسلسل الداخلي لخمسة أنظمة فرعية. وحين غيّر فريق المدفوعات واجهة التفويض، انكسرت أربعة أماكن. ولا يستطيع أحد أن يقول بثقة ما التسلسل المعتمد لتقديم الطلب، لأن هناك أربعة منه.

## السياق والقوى المؤثرة

- **الأنظمة الفرعية غنية لأسباب وجيهة.** يحتاج كل من المخزون والمدفوعات والتوصيل إلى عمليات دقيقة لحالات استخدامه.
- **يريد أغلب العملاء المهمة الشائعة.** يريد مستدعو الويب والهاتف والدعم والتجديد كلهم «قدّم طلبًا»، لا الخطوات الخمس التي خلفه.
- **التسلسل معرفة.** ترتيب الاستدعاءات والتعويضات عند الإخفاق قواعد أعمال ومكانها مكان واحد.
- **الترابط ينتشر.** كل عميل يستدعي أصناف النظام الفرعي مباشرة مكان آخر ينكسر حين تتغير تلك الأصناف.
- **بعض العملاء يحتاجون إلى التفاصيل.** تحتاج أداة المستودع فعلًا إلى واجهة الحجز الدقيقة في المخزون، فإخفاء النظام الفرعي تمامًا سيكون خطأً.
- **طبقة إضافية شيء إضافي يحتاج إلى صيانة.** والواجهة المبسطة التي لا تفعل سوى إعادة تسمية الطرق تضيف لاتوجيهًا بلا فائدة.

## الحل

أنشئ صنف واجهة مبسطة تقابل طرقه المهام التي يؤديها العملاء فعلًا. تعرف الواجهة المبسطة أي كائنات النظام الفرعي مسؤولة عن كل جزء من المهمة وتستدعيها بالترتيب الصحيح، متولية شيفرة الربط (تحويل البيانات، والتعويض، والتسلسل). ولا تعرف أصناف النظام الفرعي بوجود الواجهة المبسطة. يعتمد العملاء الذين يريدون المسار البسيط على الواجهة المبسطة؛ ويظل بوسع العملاء الذين يحتاجون إلى المزيد استخدام النظام الفرعي مباشرة.

المشاركون هم:

- **الواجهة المبسطة**: نقطة الدخول المبسطة، مثل `OrderPlacement` مع `placeOrder`. تفوّض إلى كائنات النظام الفرعي وتملك التسلسل بينها.
- **أصناف النظام الفرعي**: `InventoryService` و`PricingService` و`PaymentService` و`FulfillmentService` و`NotificationService`. تؤدي العمل الحقيقي ولا تحمل مرجعًا إلى الواجهة المبسطة.
- **العملاء**: متحكم الويب، وواجهة الهاتف المحمول، وأداة الدعم، ومهمة التجديد، يستدعي كلٌّ منها الآن طريقة واحدة.

الواجهة المبسطة أداة لـ[إخفاء المعلومات](../إخفاء-المعلومات/) على مستوى النظام الفرعي، وهي تساعد العملاء على اتباع [قانون ديميتر](../قانون-ديميتر/): تحدّث إلى متعاون واحد بدلًا من أن تمد يدك عبره إلى خمسة.

## البنية

```mermaid
classDiagram
    class WebCheckout
    class RenewalJob
    class OrderPlacement {
        +placeOrder(request) Promise~PlacedOrder~
    }
    class InventoryService {
        +reserve(lines) Promise~Reservation~
        +release(reservationId) Promise~void~
    }
    class PricingService {
        +price(lines, address) Promise~PriceBreakdown~
    }
    class PaymentService {
        +authorize(token, cents) Promise~Authorization~
        +void(authorizationId) Promise~void~
    }
    class FulfillmentService {
        +createShipment(order) Promise~Shipment~
    }
    class NotificationService {
        +orderConfirmed(order) Promise~void~
    }
    WebCheckout --> OrderPlacement
    RenewalJob --> OrderPlacement
    OrderPlacement --> InventoryService
    OrderPlacement --> PricingService
    OrderPlacement --> PaymentService
    OrderPlacement --> FulfillmentService
    OrderPlacement --> NotificationService
```

تشير كل الأسهم إلى الداخل من العملاء نحو الواجهة المبسطة، وإلى الخارج من الواجهة المبسطة نحو النظام الفرعي. ولا يشير أي سهم عائدًا إلى الواجهة المبسطة من صنف في النظام الفرعي، وهذا ما يفصل الواجهة المبسطة عن [الوسيط](../الوسيط/)، الذي يعرفه زملاؤه ويستدعونه.

## مثال

تبقى واجهات النظام الفرعي كما هي. وتنسّقها الواجهة المبسطة، بما في ذلك التعويضات التي ظلت المتحكمات المنسوخة تخطئ فيها.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Reservation { id: string; expiresAt: Date }
interface PriceBreakdown { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number }
interface Authorization { id: string; amountCents: number }
interface Shipment { id: string; carrier: string; estimatedDelivery: string }

interface InventoryService {
  reserve(lines: readonly OrderLine[]): Promise<Reservation>;
  commit(reservationId: string, orderId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
}
interface PricingService { price(lines: readonly OrderLine[], shipTo: Address, couponCode?: string): Promise<PriceBreakdown> }
interface PaymentService {
  authorize(paymentToken: string, amountCents: number, orderId: string): Promise<Authorization>;
  void(authorizationId: string): Promise<void>;
}
interface FulfillmentService { createShipment(orderId: string, lines: readonly OrderLine[], shipTo: Address): Promise<Shipment> }
interface NotificationService { orderConfirmed(email: string, orderId: string, total: PriceBreakdown, shipment: Shipment): Promise<void> }
interface Logger { error(msg: string, data: object): void }

export interface PlaceOrderRequest {
  customerEmail: string;
  lines: readonly OrderLine[];
  shipTo: Address;
  paymentToken: string;
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; totalCents: number; estimatedDelivery: string }
  | { ok: false; reason: "out-of-stock" | "payment-declined" | "fulfillment-unavailable" };

export class OrderPlacement {
  constructor(
    private readonly inventory: InventoryService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly fulfillment: FulfillmentService,
    private readonly notifications: NotificationService,
    private readonly log: Logger,
    private readonly newOrderId: () => string = () => `ord_${crypto.randomUUID()}`,
  ) {}

  async placeOrder(req: PlaceOrderRequest): Promise<PlaceOrderResult> {
    const orderId = this.newOrderId();

    let reservation: Reservation;
    try {
      reservation = await this.inventory.reserve(req.lines);
    } catch {
      return { ok: false, reason: "out-of-stock" };
    }

    let auth: Authorization | undefined;
    try {
      const price = await this.pricing.price(req.lines, req.shipTo, req.couponCode);
      try {
        auth = await this.payments.authorize(req.paymentToken, price.totalCents, orderId);
      } catch {
        await this.inventory.release(reservation.id);
        return { ok: false, reason: "payment-declined" };
      }

      let shipment: Shipment;
      try {
        shipment = await this.fulfillment.createShipment(orderId, req.lines, req.shipTo);
      } catch {
        await Promise.allSettled([this.payments.void(auth.id), this.inventory.release(reservation.id)]);
        return { ok: false, reason: "fulfillment-unavailable" };
      }

      await this.inventory.commit(reservation.id, orderId);
      // A failed email must not fail the order.
      this.notifications
        .orderConfirmed(req.customerEmail, orderId, price, shipment)
        .catch((err) => this.log.error("confirmation email failed", { orderId, err: String(err) }));

      return { ok: true, orderId, totalCents: price.totalCents, estimatedDelivery: shipment.estimatedDelivery };
    } catch (err) {
      // Unexpected failure: undo whatever was done so far, then surface the error.
      await Promise.allSettled([
        auth ? this.payments.void(auth.id) : Promise.resolve(),
        this.inventory.release(reservation.id),
      ]);
      throw err;
    }
  }
}
```

يتقلص كل عميل إلى استدعاء واحد. هذا متحكم الويب؛ ومهمة التجديد وأداة الدعم تبدوان مثله:

```typescript
declare const orderPlacement: OrderPlacement; // built once by the composition root

async function handleCheckout(body: PlaceOrderRequest): Promise<{ status: number; json: unknown }> {
  const result = await orderPlacement.placeOrder(body);
  if (result.ok) return { status: 201, json: result };
  const status = result.reason === "out-of-stock" ? 409 : result.reason === "payment-declined" ? 402 : 503;
  return { status, json: { error: result.reason } };
}
```

تواصل أداة المستودع، التي تحتاج إلى حجز المخزون وتحريره يدويًا، استخدام `InventoryService` مباشرة. فالواجهة المبسطة لم تسلبها ذلك. وتستخدم اختبارات التسلسل خمسة كائنات مزيّفة في الذاكرة وتتحقق، مثلًا، من أن الدفع المرفوض يحرّر الحجز ولا ينشئ شحنة أبدًا؛ وتبقى اختبارات كل نظام فرعي حيث كانت.

## متى تستخدمه

- حين يكرر عدة عملاء التسلسل نفسه متعدد الخطوات على نظام فرعي، ويتضمن التسلسل قواعد ترتيب أو تعويضات.
- حين تريد تقسيم النظام إلى طبقات: تتحدث كل طبقة إلى التالية عبر مجموعة صغيرة من نقاط الدخول بدلًا من كل صنف.
- حين تكون مكتبة أو مجموعة تطوير برمجيات (SDK) قوية لكنها مسهبة، ولا تحتاج أغلب شيفرتك منها إلا إلى سير عمل أو اثنين شائعين.
- حين تغلّف شيفرة قديمة حتى تعتمد الشيفرة الجديدة على سطح نظيف موجّه بالمهام بينما تُستبدل الأحشاء القديمة خلفه.
- حين تريد تقليل تبعيات وقت الترجمة أو البناء، حتى لا يعيد التغيير في أحشاء النظام الفرعي بناء شيء أو يكسره سوى الواجهة المبسطة.

## متى لا تستخدمه

- حين لا تفعل الواجهة المبسطة سوى تمرير كل طريقة واحدة بواحدة. فذلك [الرجل الوسيط](../الرجل-الوسيط/)، وهو يضيف طبقة دون تبسيط أي شيء.
- حين يحتاج العملاء إلى أغلب مرونة النظام الفرعي. فإجبارهم على المرور عبر واجهة مبسطة ضيقة يقود إلى واجهة تنمو بلا توقف وتعكس النظام الفرعي.
- حين تكون الواجهة موجودة أصلًا وتحتاج إلى أن تطابق واجهة متوقعة مختلفة. فذلك هو [المحوّل](../المحوّل/).
- حين يعيش النظام الفرعي عبر شبكة ويكون الهدف تقليل الرحلات ذهابًا وإيابًا. فأنت تريد [الواجهة البعيدة](../الواجهة-البعيدة/) أو [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/)، اللتين تجلبان هموم التسلسل وإدارة الإصدارات وزمن الانتظار التي لا تعرفها الواجهة المبسطة داخل العملية.
- حين تتحول «الواجهة المبسطة» إلى المكان الذي يعيش فيه كل منطق الأعمال. فالواجهة المبسطة تنسّق؛ أما قرارات المجال فمكانها النظام الفرعي أو نموذج المجال، وإلا فأنت تبني [كائن الإله](../كائن-الإله/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعتمد العملاء على واجهة صغيرة واحدة بدلًا من أصناف كثيرة | طبقة إضافية يجب صيانتها وإبقاؤها متزامنة مع تغييرات النظام الفرعي |
| يعيش التسلسل والتعويضات في مكان واحد | قد تنمو لتصبح كائنًا إلهيًا إذا أضيفت إليها كل حاجة جديدة |
| يمكن أن تتغير أحشاء النظام الفرعي دون كسر العملاء | قد تخفي الواجهة المبسطة الضيقة قدرات يحتاجها بعض العملاء، فتغريهم بتجاوزها بشكل غير متسق |
| يسهل اختبار سير العمل بكائنات مزيّفة لكل نظام فرعي | الواجهات المبسطة الرفيعة التي لا تفعل سوى إعادة تسمية الطرق تضيف لاتوجيهًا بلا قيمة |
| يبقى النظام الفرعي متاحًا للعملاء المتقدمين | تكون الملكية غير واضحة حين تمتد الواجهة المبسطة عبر أنظمة فرعية لعدة فرق |

التوتر المحوري بين البساطة لأغلب المستدعين والقوة لقلة منهم. تستحق الواجهة المبسطة مكانها حين تلتقط معرفة (التسلسل، والتعويض، والقيم الافتراضية) كان المستدعون سيكررونها لولاها. وتفقد قيمتها حين تمرر الاستدعاءات واحدًا بواحد أو تحاول كشف كل ما يستطيعه النظام الفرعي. صمّمها حول المهام، واجعلها رفيعة في المنطق سميكة في التنسيق، ودع العملاء المتقدمين يلتفون حولها عن قصد.

## ملاحظات التنفيذ

- **سمِّ الطرق بأسماء المهام.** `placeOrder` و`refundOrder` و`renewSubscription`؛ لا `callInventoryThenPayments`.
- **أعِد نتائج المجال، لا أنواع النظام الفرعي.** تعيد الواجهة المبسطة أعلاه `PlaceOrderResult` بدلًا من تسريب `Authorization` إلى العملاء، حتى تتغير أنواع النظام الفرعي دون أن تتموج إلى الخارج.
- **أبقِ الواجهة المبسطة عديمة الحالة.** احقن تبعيات النظام الفرعي عبر المُنشئ وأبقِ بيانات كل طلب في معاملات الطرق، حتى تخدم نسخة واحدة كل المستدعين.
- **عدة واجهات مبسطة أمر مقبول.** يمكن أن يكون للنظام الفرعي الكبير واجهة مبسطة لكل مجموعة عملاء (إتمام الشراء، والمكتب الخلفي، والتقارير) بدلًا من واجهة واحدة تفعل كل شيء.
- **اعرف الجيران.** تغلّف [واجهة الغلاف](../واجهة-الغلاف/) واجهات منخفضة المستوى غير كائنية التوجه مثل مقابس C في أصناف. وتغلّف [البوابة](../البوابة/) الوصول إلى نظام خارجي واحد. و[طبقة الخدمة](../طبقة-الخدمة/) حدّ عمليات على مستوى التطبيق كله، وكثيرًا ما تُبنى من واجهات مبسطة. وتترجم [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) بين نماذج المجال، وهو ما لا تحاوله الواجهة المبسطة.
- **التسلسل الموزع مختلف.** حين تصبح الأنظمة الفرعية خدمات منفصلة لكلٍّ منها قاعدة بياناتها، تصبح التعويضات في المثال «ساغا» بحالة دائمة وإعادة محاولة ومهل زمنية. ولا تكفي حينها واجهة مبسطة داخل العملية.

## استخدامات معروفة

- يمنح SLF4J (Simple Logging Facade for Java) التطبيقات واجهة تسجيل واحدة أمام Logback وLog4j وjava.util.logging.
- كانت دالة `$` في jQuery وطرقها واجهة مبسطة فوق واجهات DOM وXMLHttpRequest غير المتسقة في المتصفحات المبكرة.
- يغلّف `TransferManager` في AWS SDK for Java الرفع متعدد الأجزاء وإعادة المحاولة والأجزاء المتوازية خلف استدعاءات بسيطة للرفع والتنزيل.
- كثيرًا ما تكشف المترجمات نقطة دخول واحدة «ترجم» أمام الأنظمة الفرعية للماسح والمحلل ومولّد الشيفرة، وهذا هو المثال المحفّز في كتاب Design Patterns.
- تجلس أصداف أنظمة التشغيل وأدوات سطر الأوامر، مثل أوامر «porcelain» في `git`، أمام أوامر «plumbing» الأدنى مستوى.

## أنماط ذات صلة

- [المحوّل](../المحوّل/): يحوّل واجهة موجودة إلى واجهة يتوقعها العميل؛ أما الواجهة المبسطة فتعرّف واجهة جديدة أبسط.
- [الوسيط](../الوسيط/): يمركز التواصل بين زملاء يعرفون الوسيط؛ أما أصناف النظام الفرعي خلف الواجهة المبسطة فلا تعرف بوجودها.
- [الواجهة البعيدة](../الواجهة-البعيدة/): واجهة مبسطة خشنة الحبيبات مصممة لتقليل رحلات الشبكة إلى نموذج كائنات دقيق الحبيبات.
- [البوابة](../البوابة/): كائن يغلّف الوصول إلى نظام أو مورد خارجي؛ وكثيرًا ما يبدو واجهة مبسطة فوق واجهة أجنبية.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): نقطة دخول واحدة على مستوى الشبكة لخدمات كثيرة، القريب البنيوي للواجهة المبسطة.
- [طبقة الخدمة](../طبقة-الخدمة/): حدّ عمليات للتطبيق، يُطبَّق كثيرًا مجموعةً من الواجهات المبسطة.
- [واجهة الغلاف](../واجهة-الغلاف/): تغلّف الواجهات الإجرائية منخفضة المستوى في أصناف متماسكة.
- [قانون ديميتر](../قانون-ديميتر/): تتيح الواجهة المبسطة للعملاء التحدث إلى متعاون مباشر واحد بدلًا من التنقل داخل نظام فرعي.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للواجهة المبسطة في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول الفصل السابع المحوّل والواجهة المبسطة معًا، مع واجهة مبسطة لمسرح منزلي.
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. انظر «Remote Facade» و«Gateway» و«Service Layer». <https://martinfowler.com/books/eaa.html>
- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. يصف Wrapper Facade.
- توثيق مشروع SLF4J. <https://www.slf4j.org/>
- Refactoring.Guru، «Facade». <https://refactoring.guru/design-patterns/facade>
- ويكيبيديا، «Facade pattern». <https://en.wikipedia.org/wiki/Facade_pattern>
