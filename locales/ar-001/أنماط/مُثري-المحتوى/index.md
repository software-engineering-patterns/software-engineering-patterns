---
title: مُثري المحتوى
slug: مُثري-المحتوى
category: enterprise-integration
kind: pattern
summary: أضف بيانات يحتاجها المستقبِل ولا يملكها المرسل، بالبحث عنها، أو حسابها، أو أخذها من البيئة بينما الرسالة في الطريق.
aliases:
  - مُثري المحتوى
  - المُثري
  - مُثري البيانات
  - Content Enricher
  - Enricher
  - Data enricher
tags:
  - messaging
  - transformation
  - integration
  - data
related:
  - مرشح-المحتوى
  - إيصال-الاستلام
  - مترجم-الرسائل
  - نقل-الحالة-المحمولة-بالأحداث
  - المُطبِّع
  - التوزيع-والتجميع
  - غلاف-المظروف
  - التخزين-المؤقت-الجانبي
---
# مُثري المحتوى

## ملخص

يقع مُثري المحتوى على مسار رسالة ويملأ بيانات يتطلبها المستقبِل لكن المرسل لم يملكها أبدًا. يقرأ المفاتيح من الرسالة الواردة، ويجلب الحقول المفقودة أو يحسبها (من قاعدة بيانات، أو خدمة أخرى، أو حساب، أو بيئة التشغيل)، ويحوّل رسالة أكمل. فيبقى المرسل بسيطًا ويحصل المستقبِل على ما يحتاجه.

## أسماء أخرى

المُثري، ومُثري البيانات (صفحة النمط على موقع EIP مسماة DataEnricher).

## الغرض

تمكين مرسل من التواصل مع مستقبِل يحتاج معلومات أكثر مما يحمله المرسل، دون جعل أيٍّ منهما يعرف بيانات الآخر أو الأنظمة التي تملكها.

## المشكلة

ينشر تاجر أثاث عبر الإنترنت حدث `OrderPlaced` من واجهة متجره. والحدث رشيق، كما ينبغي للأحداث: معرّف طلب، ومعرّف عميل، وأسطر من SKU وكمية. ويحتاج نظام حجز الناقلين، وهو منتج جاهز يتحدث إلى ثلاث شركات شحن، شيئًا مختلفًا جدًا لحجز توصيل: اسم المستلم، وهاتفه، وعنوان التوصيل الكامل؛ والوزن الإجمالي وأكبر بُعد للطرود؛ وهل يحتاج أي صنف توصيلًا بشخصين؛ ومستوى الخدمة الذي يستحقه العميل.

لا شيء من ذلك في الحدث. تستطيع واجهة المتجر تضمينه، لكنها حينها يجب أن تحمّل ملفات العملاء وأبعاد المنتجات في كل دفع، وتكتسب تبعية لاحتياجات نظام ينبغي ألا تعرفه. وسيريد المستهلك التالي بيانات مختلفة مجددًا، وسينمو الحدث حتى يصبح نسخة من نصف قاعدة البيانات. ويستطيع نظام الناقلين البحث عن البيانات بنفسه، لكنه منتج جاهز بلا طريقة لاستدعاء خدمة العملاء.

تحتاج أحدًا في المنتصف يعرف أين تعيش البيانات المفقودة ويضيفها.

## السياق والقوى المؤثرة

- **يعرف المرسلون ما يملكونه.** تملك واجهة المتجر الطلب؛ وتنتمي ملفات العملاء وأبعاد المنتجات إلى أنظمة أخرى.
- **للمستقبِلين متطلبات ثابتة.** تتطلب التطبيقات الجاهزة والواجهات البرمجية للشركاء حقولًا محددة ولن تلاحق المراجع.
- **الرسائل الرشيقة تشيخ جيدًا.** الأحداث الصغيرة بمعرّفات أسهل تطويرًا من السمينة المبنية لمستهلك واحد.
- **للبحث كلفة.** كل إثراء استدعاء بعيد يضيف تأخيرًا وقد يُخفق.
- **تتغير البيانات.** قد يختلف العنوان وقت الإثراء عن العنوان وقت الطلب؛ ويجب أن تقرر أيهما الصحيح.
- **بعض البيانات المفقودة ليست بحثًا.** يمكن حساب الإجماليات؛ وتأتي الطوابع الزمنية وأسماء البيئات من بيئة التشغيل.

## الحل

ضع مُثريًا بين المرسل والمستقبِل. ولكل رسالة، يستخرج المُثري المفاتيح التي يحتاجها، ويحصل على البيانات الإضافية، ويدمجها في الرسالة، ويرسل الرسالة المُثراة. وبحسب مصدر البيانات، يميّز كتاب EIP ثلاثة مصادر:

- **الحساب**: اشتق البيانات مما هو في الرسالة مسبقًا، مثل وزن إجمالي أو رمز ولاية من رمز بريدي.
- **البيئة**: خذها من بيئة التشغيل، مثل طابع زمني أو اسم مركز البيانات.
- **نظام آخر**: ابحث عنها في قاعدة بيانات أو خدمة، وهي الحالة الأشيع والأكثر إثارة.

المشاركون:

- **الرسالة الواردة**: تحمل المفاتيح (معرّف العميل، وSKU) لكن لا البيانات.
- **المُثري**: يعرف أي الموارد يستشير وكيف يدمج إجاباتها.
- **الموارد**: أنظمة السجل التي تملك البيانات المفقودة.
- **الرسالة المُثراة**: البيانات الأصلية إضافة إلى الإضافات، بالشكل الذي يتوقعه المستقبِل.

مُثري المحتوى [مترجم الرسائل](../مترجم-الرسائل/) متخصص يحتاج بيانات خارجية. وعكسه [مرشح المحتوى](../مرشح-المحتوى/)، الذي يزيل بيانات لا يحتاجها مستقبِل؛ وكثيرًا ما يظهران معًا، يرشّح رسالة سمينة لمستقبِل ويُثري رشيقة لآخر. و[إيصال الاستلام](../إيصال-الاستلام/) اقتران خاص بكليهما: انزع حمولة كبيرة وخزّنها، ثم أثرِ الرسالة لاحقًا باسترجاعها. و[نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/) قرار التصميم المعاكس، حيث يضمّن المرسل البيانات مقدمًا فلا يحتاج أحد الإثراء.

## البنية

```mermaid
flowchart LR
    Store[Storefront] -->|"OrderPlaced: orderId, customerId, lines"| Enricher[Delivery enricher]
    Enricher -->|customerId| Customers[(Customer service)]
    Enricher -->|SKUs| Catalog[(Product catalog)]
    Enricher -->|"DeliveryRequest: recipient, address, weight, service level"| Carrier[Carrier booking system]
```

ترسل واجهة المتجر الحدث الرشيق. ويستدعي المُثري خدمة العملاء بمعرّف العميل وفهرس المنتجات بالـSKU، ويحسب الإجماليات، ويختم الطلب، ويرسل طلب توصيل كاملًا إلى نظام حجز الناقلين. ولا تعرف واجهة المتجر ولا نظام الناقلين أن الخدمات الأخرى موجودة.

## مثال

يبيّن المُثري أدناه المصادر الثلاثة كلها: بحثًا بعيدًا (العميل والمنتجات)، وحسابًا (الوزن، والأبعاد، وعلم الشخصين)، والبيئة (طابع زمني والمستودع الذي سيشحن). وتتغير بيانات المنتجات نادرًا، فتُخزّن مؤقتًا؛ وتُجلب بيانات العملاء حديثة.

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  placedAt: string;
  lines: { sku: string; quantity: number }[];
}

interface Customer {
  id: string;
  fullName: string;
  phone: string;
  tier: "standard" | "plus";
  deliveryAddress: { line1: string; line2?: string; city: string; region: string; postalCode: string; country: string };
}

interface Product { sku: string; weightKg: number; longestSideCm: number; twoPersonDelivery: boolean }

interface DeliveryRequest {
  orderId: string;
  recipient: { name: string; phone: string };
  address: Customer["deliveryAddress"];
  totalWeightKg: number;
  longestSideCm: number;
  twoPersonDelivery: boolean;
  serviceLevel: "standard" | "white-glove";
  shipFrom: string;
  enrichedAt: string;
}

interface CustomerDirectory { get(id: string, signal: AbortSignal): Promise<Customer | undefined> }
interface ProductCatalog { getMany(skus: string[], signal: AbortSignal): Promise<Product[]> }

class EnrichmentFailedError extends Error {
  constructor(public readonly orderId: string, public readonly missing: string[]) {
    super(`cannot enrich order ${orderId}: missing ${missing.join(", ")}`);
    this.name = "EnrichmentFailedError";
  }
}
```

ذاكرة التخزين المؤقت صغيرة عمدًا: خريطة بمدة بقاء أمام الفهرس. وفي الإنتاج قد تكون هذه [ذاكرة تخزين مؤقت](https://en.wikipedia.org/wiki/Cache_(computing)) مشتركة تتبع [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/).

```typescript
class CachedCatalog implements ProductCatalog {
  private readonly entries = new Map<string, { product: Product; expiresAt: number }>();

  constructor(private readonly inner: ProductCatalog, private readonly ttlMs: number) {}

  async getMany(skus: string[], signal: AbortSignal): Promise<Product[]> {
    const now = Date.now();
    const hits = skus.flatMap((sku) => {
      const entry = this.entries.get(sku);
      return entry && entry.expiresAt > now ? [entry.product] : [];
    });
    const misses = skus.filter((sku) => !hits.some((p) => p.sku === sku));
    const fetched = misses.length ? await this.inner.getMany(misses, signal) : [];
    for (const product of fetched) this.entries.set(product.sku, { product, expiresAt: now + this.ttlMs });
    return [...hits, ...fetched];
  }
}

class DeliveryEnricher {
  constructor(
    private readonly customers: CustomerDirectory,
    private readonly catalog: ProductCatalog,
    private readonly shipFrom: string,          // environment: which warehouse this instance serves
    private readonly now: () => Date = () => new Date(),
  ) {}

  async enrich(order: OrderPlaced): Promise<DeliveryRequest> {
    const signal = AbortSignal.timeout(2_000);
    const skus = [...new Set(order.lines.map((l) => l.sku))];

    // Lookups are independent, so run them in parallel.
    const [customer, products] = await Promise.all([
      this.customers.get(order.customerId, signal),
      this.catalog.getMany(skus, signal),
    ]);

    const bySku = new Map(products.map((p) => [p.sku, p]));
    const missing = [
      ...(customer ? [] : [`customer ${order.customerId}`]),
      ...skus.filter((sku) => !bySku.has(sku)).map((sku) => `product ${sku}`),
    ];
    if (!customer || missing.length > 0) throw new EnrichmentFailedError(order.orderId, missing);

    // Computation: totals from the order lines and product data.
    const items = order.lines.map((l) => ({ product: bySku.get(l.sku)!, quantity: l.quantity }));
    const totalWeightKg = items.reduce((sum, i) => sum + i.product.weightKg * i.quantity, 0);
    const longestSideCm = Math.max(...items.map((i) => i.product.longestSideCm));
    const twoPersonDelivery = items.some((i) => i.product.twoPersonDelivery);

    return {
      orderId: order.orderId,
      recipient: { name: customer.fullName, phone: customer.phone },
      address: customer.deliveryAddress,
      totalWeightKg: Math.round(totalWeightKg * 10) / 10,
      longestSideCm,
      twoPersonDelivery,
      serviceLevel: customer.tier === "plus" || twoPersonDelivery ? "white-glove" : "standard",
      shipFrom: this.shipFrom,
      enrichedAt: this.now().toISOString(), // environment: when the data was gathered
    };
  }
}
```

توصيله في تدفق رسائل: تذهب إخفاقات الإثراء التي لن تصلح نفسها (SKU مجهول) إلى قناة رسائل غير صالحة، بينما يُعاد رمي انتهاءات المهل حتى يعيد الوسيط التسليم لاحقًا.

```typescript
interface Bus {
  consume<T>(topic: string, handler: (message: T) => Promise<void>): void;
  publish(topic: string, message: unknown): Promise<void>;
}

declare const bus: Bus;
declare const customerDirectory: CustomerDirectory;
declare const productCatalog: ProductCatalog;

const enricher = new DeliveryEnricher(customerDirectory, new CachedCatalog(productCatalog, 10 * 60_000), "warehouse-reno");

bus.consume<OrderPlaced>("orders.placed", async (order) => {
  try {
    await bus.publish("carrier.delivery-requests", await enricher.enrich(order));
  } catch (error) {
    if (error instanceof EnrichmentFailedError) {
      await bus.publish("orders.enrichment-failed", { order, missing: error.missing });
      return;
    }
    throw error; // transient: let the broker redeliver
  }
});
```

## متى تستخدمه

- حين يتطلب مستقبِل، كثيرًا تطبيق جاهز أو واجهة برمجية لشريك، بيانات لا يملكها المرسل وينبغي ألا يضطر لجلبها.
- حين تريد أن تبقى الأحداث رشيقة ومركّزة على المالك، وتكييفها لكل مستهلك عند الحافة.
- حين يمكن حساب البيانات المفقودة أو أخذها من البيئة، مثل الإجماليات، أو الرموز، أو الطوابع الزمنية.
- حين تحتاج عدة مستقبِلين إضافات مختلفة إلى الرسالة نفسها؛ فأعطِ كلًّا مُثريه على مساره.
- حين خزّن [إيصال الاستلام](../إيصال-الاستلام/) جزءًا من رسالة سابقًا وتحتاجه خطوة لاحقة عائدًا.

## متى لا تستخدمه

- حين يستطيع المستقبِل البحث عن البيانات بنفسه، وهو خدمة تتحكم فيها. فدعه؛ فالمُثري يضيف قفزة فقط.
- حين يجب أن تعكس البيانات الحالة لحظة الحدث (السعر الذي رآه العميل، والعنوان الذي أكده). فضمّنها في الحدث، باستخدام [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/)، لأن بحثًا لاحقًا قد يعيد بيانات أحدث.
- حين يتطلب الإثراء عمليات بحث بطيئة كثيرة لرسائل عالية الحجم، والتأخير مهم. ففكّر في تكرار البيانات المرجعية قرب المُثري أو دفعها إلى المرسل.
- حين سيبدأ المُثري بتقرير نتائج عمل (الاعتماد، والتسعير). فذلك ينتمي إلى خدمة، لا إلى خطوة تكامل.
- حين تجد نفسك تُثري فقط لتنزع أغلبه مجددًا لاحقًا. فأصلح عقد المستقبِل بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يبقى المرسلون بسيطين ويملكون بياناتهم فقط | يضيف تأخيرًا واستدعاءات بعيدة لكل رسالة |
| يحصل المستقبِلون على رسائل كاملة بالشكل الذي يحتاجونه | يعتمد المُثري على كل مورد يستشيره، وقد يكسره أيٌّ منها |
| تبقى الأحداث رشيقة وقابلة لإعادة الاستخدام عبر المستهلكين | قد تكون البيانات المبحوث عنها أحدث من الحدث المرفقة به |
| مكان واحد يعرف أين تعيش البيانات المرجعية | تضيف ذواكر التخزين المؤقت شواغل قِدم وذاكرة |
| يمكن أن يختلف الإثراء لكل مسار مستقبِل | تحتاج الإخفاقات معالجة حذرة: أعد المحاولة، أو أوقف، أو حوّل جزئيًا |

التوتر المحوري بين الرسائل الرشيقة والدقة الزمنية. الإثراء عند الحافة يُبقي الأحداث صغيرة ويُبقي كل مرسل جاهلًا بالاحتياجات اللاحقة، وهذا مكسب كبير لقابلية التطور. لكن المُثري يبحث عن الأشياء لاحقًا عن وقت حدوث الحدث، فقد يرفق بيانات لم تكن صحيحة حين وقع الحدث. وللبيانات المرجعية نادرة التغير (أبعاد المنتجات، ورموز المناطق) ذلك الخطر صغير والإثراء القرار الصحيح. وللبيانات التي تعرّف حقيقة العمل (الأسعار، والعناوين المؤكدة)، ينبغي أن يضمّنها المرسل.

## ملاحظات التنفيذ

- **قرّر ما يحدث حين تكون البيانات مفقودة.** أخفق وأوقف الرسالة، أو حوّلها بعلم، أو أعد المحاولة لاحقًا. واتخذ الخيار لكل حقل؛ فرقم هاتف مفقود قد يُحتمل، وعنوان مفقود لا.
- **ميّز الإخفاقات العابرة من الدائمة.** تستحق انتهاءات المهل إعادة محاولة؛ ولن يظهر SKU مجهول وحده.
- **حدّ كل بحث بمهلة.** ينبغي ألا يحتجز مورد بطيء قناة الرسائل رهينة. انظر [المهلة](../المهلة/).
- **خزّن البيانات المرجعية مؤقتًا، لا المعاملاتية.** تُخزّن سمات المنتجات مؤقتًا جيدًا؛ والأرصدة ومستويات المخزون لا.
- **اجمع عمليات البحث.** اجلب كل الـSKU في استدعاء واحد بدلًا من واحد لكل سطر.
- **سجّل المصدر.** طابع زمني `enrichedAt`، وإصدارات البيانات المستخدمة، تجعل التحقيقات اللاحقة أسهل بكثير.
- **اختبر بمزيفات.** يأخذ المُثري موارده واجهاتٍ، فتستطيع الاختبارات تغطية العملاء المفقودين، والـSKU المجهولة، وانتهاءات المهل بلا شبكة.

## استخدامات معروفة

- يوفر Apache Camel معالِجي `enrich` و`pollEnrich` اللذين يستدعيان نقطة نهاية أخرى ويدمجان النتيجة باستراتيجية تجميع.
- يقدّم Spring Integration مُثريات ترويسات وحمولات.
- يتضمن Amazon EventBridge Pipes خطوة إثراء اختيارية تستدعي دالة Lambda، أو تدفق عمل Step Functions، أو وجهة API، أو API Gateway قبل التسليم.
- تضيف خطوط معالجة السجلات والقياس عن بعد (مرشحات Logstash مثل GeoIP، أو معالِجات OpenTelemetry Collector) حقول المضيف، والمنطقة، والموقع إلى السجلات في الطريق.
- خدمات [الترميز الجغرافي](https://en.wikipedia.org/wiki/Geocoding) خطوة إثراء شائعة، تضيف إحداثيات إلى سجلات العناوين قبل التوجيه أو التحليلات.

## أنماط ذات صلة

- [مرشح المحتوى](../مرشح-المحتوى/): العملية العكسية، تزيل بيانات لا يحتاجها مستقبِل.
- [إيصال الاستلام](../إيصال-الاستلام/): يخزّن البيانات خارج الرسالة ويُثريها عائدةً لاحقًا.
- [مترجم الرسائل](../مترجم-الرسائل/): نمط التحويل العام؛ والمُثري مترجم ببيانات خارجية.
- [نقل الحالة المحمولة بالأحداث](../نقل-الحالة-المحمولة-بالأحداث/): بديل وضع البيانات في الحدث عند المصدر.
- [المُطبِّع](../المُطبِّع/): يحوّل الصيغ، كثيرًا قبل الإثراء حتى يرى المُثري شكلًا واحدًا.
- [التوزيع والتجميع](../التوزيع-والتجميع/): يوزّع على عدة موارد ويدمج الإجابات، تقنية قد يستخدمها المُثري داخليًا.
- [غلاف المظروف](../غلاف-المظروف/): يضيف بيانات وصفية للبنية التحتية حول الحمولة بدلًا من بيانات عمل داخلها.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): الطريقة المعتادة لإبقاء عمليات بحث الإثراء سريعة.

## المراجع وقراءات إضافية

- Gregor Hohpe وBobby Woolf، *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*، Addison-Wesley، 2003. مدخل الفهرس الأصلي لمُثري المحتوى. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe وBobby Woolf، «Content Enricher»، enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DataEnricher.html>
- توثيق Apache Camel، «Content Enricher». <https://camel.apache.org/components/latest/eips/content-enricher.html>
- توثيق Apache Camel، «Enrich». <https://camel.apache.org/components/latest/eips/enrich-eip.html>
- مرجع Spring Integration، «Content Enricher». <https://docs.spring.io/spring-integration/reference/content-enrichment.html>
- Martin Fowler، «What do you mean by 'Event-Driven'?»، martinfowler.com، 2017. يقابل إشعار الحدث بنقل الحالة المحمولة بالأحداث. <https://martinfowler.com/articles/201701-event-driven.html>
- Microsoft، «Claim-Check pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/claim-check>
- ويكيبيديا، «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
