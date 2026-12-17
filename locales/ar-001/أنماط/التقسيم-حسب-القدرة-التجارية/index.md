---
title: التقسيم حسب القدرة التجارية
slug: التقسيم-حسب-القدرة-التجارية
category: microservices
kind: pattern
summary: ارسم حدود الخدمات حول القدرات التجارية للمنظمة، حتى تملك كل خدمة شيئًا واحدًا مستقرًا يفعله العمل.
aliases:
  - التفكيك بحسب القدرة التجارية
  - التفكيك القائم على القدرات
  - المواءمة مع القدرات التجارية
  - Decompose by Business Capability
  - Capability-Based Decomposition
  - Business Capability Alignment
tags:
  - microservices
  - decomposition
  - architecture
  - business-architecture
related:
  - التقسيم-حسب-النطاق-الفرعي
  - خدمة-لكل-فريق
  - معمارية-الخدمات-المصغرة
  - قاعدة-بيانات-لكل-خدمة
  - قانون-كونواي
  - الكتلة-الأحادية-المعيارية
  - تطبيق-شجرة-التين-الخانقة
  - الكتلة-الأحادية-الموزعة
---
# التقسيم حسب القدرة التجارية

## ملخص

التفكيك بحسب القدرة التجارية يعني أن تجد الخدمات بسؤال «ماذا يفعل هذا العمل؟» بدلًا من «ماذا تفعل هذه الشيفرة؟». تنفذ كل خدمة قدرة تجارية واحدة، مثل إدارة الطلبات، أو المخزون، أو المدفوعات، وتملك بياناتها وسلوكها. ولأن القدرات تتغير أقل بكثير من العمليات، أو الهياكل التنظيمية، أو التقنية، تميل الحدود الناتجة إلى البقاء في مكانها.

## أسماء أخرى

التفكيك القائم على القدرات (capability-based decomposition)، والمواءمة مع القدرات التجارية (business capability alignment). ويصف Lewis وFowler الفكرة نفسها بأنها «منظمة حول القدرات التجارية» في وصفهما للخدمات المصغرة عام 2014.

## الغرض

إعطاء [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/) حدود خدمات مستقرة، ومتماسكة، ومقترنة بشكل فضفاض باشتقاقها من نموذج القدرات التجارية، حتى تقع معظم تغييرات العمل داخل خدمة واحدة يملكها فريق واحد.

## المشكلة

لدى بائع تجزئة إلكتروني متراصّ من 600,000 سطر ويريد تقسيمه إلى خدمات مصغرة. يأتي الاقتراح الأول من قاعدة الشيفرة: «خدمة قاعدة بيانات»، و«خدمة إشعارات»، و«خدمة تحقق»، و«خدمة واجهة مستخدم». كلٌّ منها طبقة تقنية. فشحن ميزة بسيطة مثل «دع العملاء يختارون فترة توصيل» يتطلب الآن تغييرات في خدمة الواجهة، وخدمة التحقق، وخدمة قاعدة البيانات، وربما خدمة الإشعارات، منسقة عبر أربعة فرق ومُصدرة معًا. صارت المعمارية موزعة، لكن كل تغيير لا يزال يلمس كل شيء. وهذا [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/).

يأتي الاقتراح الثاني من العملية الحالية: خدمة لكل خطوة في مسار الدفع. يبدو ذلك موجهًا بالعمل، لكن العمليات تتغير باستمرار. وحين يضيف البائع الاستلام من المتجر، لا تعود «خدمة خطوة التوصيل» منطقية، وتُعاد بعثرة المسؤوليات عبر خدمات لم تُصمم قط لتتشاركها.

تحتاج حدودًا تتبع شيئًا في العمل نادرًا ما يتغير، حتى تتعلق كل خدمة بشيء واحد، وتتغير لمجموعة أسباب واحدة، ويمكن أن يملكها فريق واحد.

## السياق والقوى المؤثرة

- **التماسك.** ما يتغير معًا ينبغي أن يعيش معًا، وهذا [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/) مطبقًا على الخدمات.
- **الاقتران الفضفاض.** ينبغي أن تستطيع كل خدمة التغير والنشر دون التنسيق مع غيرها.
- **الاستقرار.** نقل الحدود مكلف حين تصبح لها قواعد بياناتها، وواجهاتها البرمجية، وفرقها.
- **ملكية الفريق.** ينبغي أن تكون الخدمات صغيرة بما يكفي ليفهمها فريق واحد تمامًا، وتميل بنية الفرق إلى عكس بنية النظام ([قانون كونواي](../قانون-كونواي/)).
- **المواءمة مع العمل.** ينبغي أن يستطيع مديرو المنتجات والمهندسون الحديث عن الوحدات نفسها.
- **ملكية البيانات.** تحتاج كل خدمة جوابًا واضحًا عن «من مصدر الحقيقة لهذه البيانات؟».

## الحل

نمذج [القدرات التجارية](https://en.wikipedia.org/wiki/Capability_management_in_business) للمنظمة وأنشئ خدمة لكل قدرة. القدرة التجارية شيء يفعله العمل لتوليد القيمة: ماذا يفعل، لا كيف يفعله أو من يفعله. وتُسمى القدرات عادةً بأسماء أو عبارات اسمية: «إدارة فهرس المنتجات»، و«إدارة المخزون»، و«إدارة الطلبات»، و«معالجة المدفوعات»، و«توصيل الشحنات»، و«دعم العملاء».

تكوّن القدرات تسلسلًا هرميًا. تتفرع «إدارة الموردين» إلى «ضم الموردين»، و«طلبات الشراء»، و«فوترة الموردين». وتختار مستوى التسلسل الذي يعطي خدمات بحجم معقول، كثيرًا المستوى الثاني أو الثالث، وأنت حر في تقسيم قدرة لاحقًا إن كبرت أكثر من أن يحملها فريق واحد.

المشاركون:

- **خريطة القدرات**: نموذج هرمي لما يفعله العمل، يُبنى مع أصحاب المصلحة في العمل. إنها أداة من [معمارية الأعمال](https://en.wikipedia.org/wiki/Business_architecture)، مستقلة عن البرمجيات.
- **الخدمة**: تنفذ قدرة واحدة (أو قدرة فرعية واحدة). وتملك بيانات القدرة في مخزنها، وفق [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/)، وتكشف واجهة برمجية تشكّلها القدرة.
- **الفريق**: يملك خدمة أو أكثر متوائمة مع القدرات من الطرف إلى الطرف.
- **التعاونات**: عمليات العمل التي تمتد عبر القدرات، منفذة استدعاءات واجهات برمجية، أو أحداثًا، أو ملاحم بين الخدمات.

التحول الحاسم أن عملية عمل مثل «وضع طلب» تكف عن أن تكون خدمة. وتصبح تعاونًا بين خدمات الطلبات، والمخزون، والمدفوعات، والشحن، يؤدي كلٌّ منها جزءه.

## البنية

```mermaid
flowchart TB
    subgraph Map[Business capability map]
        C1[Product Catalog Management]
        C2[Inventory Management]
        C3[Order Management]
        C4[Payment Processing]
        C5[Shipment Delivery]
    end
    C1 --> S1[Catalog service]
    C2 --> S2[Inventory service]
    C3 --> S3[Order service]
    C4 --> S4[Payment service]
    C5 --> S5[Shipping service]
    S3 -- reserve stock --> S2
    S3 -- authorize payment --> S4
    S3 -- OrderPlaced event --> S5
```

تأتي خريطة القدرات أولًا وتوجد مستقلة عن البرمجيات. وتُربط كل قدرة، على المستوى المختار، بخدمة واحدة تملك بياناتها. وتظهر العمليات العابرة للقدرات مثل وضع الطلبات أسهمًا بين الخدمات: تنسّق خدمة الطلبات، بينما يتخذ المخزون، والمدفوعات، والشحن كلٌّ قراراته بشأن بياناته.

## مثال

التفكيك نشاط تصميمي، لكنك تستطيع ترميز نتيجته وإبقاءها صادقة. يصف TypeScript أدناه خريطة القدرات، ويعلن أي خدمة تنفذ أي قدرة، ويفحص قاعدتين في التكامل المستمر: لكل قدرة خدمة مالكة واحدة بالضبط، ولا تمد أي خدمة يدها إلى بيانات قدرة أخرى. ثم يُظهر عقود الخدمات التي تنتج عن التفكيك.

```typescript
type CapabilityId =
  | "catalog" | "inventory" | "orders" | "payments" | "shipping";

interface Capability {
  id: CapabilityId;
  name: string;
  owns: readonly string[]; // business entities this capability is the source of truth for
}

interface ServiceDeclaration {
  name: string;
  implements: readonly CapabilityId[];
  readsTablesOf: readonly CapabilityId[]; // detected by a schema-access scan
}

const capabilities: readonly Capability[] = [
  { id: "catalog", name: "Product Catalog Management", owns: ["Product", "Category"] },
  { id: "inventory", name: "Inventory Management", owns: ["StockLevel", "Reservation"] },
  { id: "orders", name: "Order Management", owns: ["Order", "OrderLine"] },
  { id: "payments", name: "Payment Processing", owns: ["Payment", "Refund"] },
  { id: "shipping", name: "Shipment Delivery", owns: ["Shipment", "Parcel"] },
];

export function checkDecomposition(
  caps: readonly Capability[],
  services: readonly ServiceDeclaration[],
): string[] {
  const problems: string[] = [];
  for (const cap of caps) {
    const owners = services.filter((s) => s.implements.includes(cap.id));
    if (owners.length !== 1) {
      problems.push(`${cap.name} is implemented by ${owners.length} services`);
    }
  }
  for (const service of services) {
    if (service.implements.length > 1) {
      problems.push(`${service.name} spans ${service.implements.join(", ")}; consider splitting`);
    }
    for (const foreign of service.readsTablesOf) {
      if (!service.implements.includes(foreign)) {
        problems.push(`${service.name} reads ${foreign} data directly; call its API instead`);
      }
    }
  }
  return problems;
}

// Contracts that follow from the decomposition: each speaks its own capability's language.
export interface InventoryApi {
  reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<
    { status: "reserved"; reservationId: string } | { status: "insufficient"; skus: string[] }
  >;
  release(reservationId: string): Promise<void>;
}

export interface PaymentApi {
  authorize(orderId: string, amountCents: number, currency: string): Promise<
    { status: "authorized"; paymentId: string } | { status: "declined"; reason: string }
  >;
}

export class PlaceOrderHandler {
  constructor(
    private readonly inventory: InventoryApi,
    private readonly payments: PaymentApi,
    private readonly orders: { save(order: { id: string; status: string }): Promise<void> },
  ) {}

  async handle(orderId: string, lines: { sku: string; quantity: number }[], totalCents: number) {
    const stock = await this.inventory.reserve(orderId, lines);
    if (stock.status === "insufficient") return { ok: false, reason: `out of stock: ${stock.skus}` };

    const payment = await this.payments.authorize(orderId, totalCents, "USD");
    if (payment.status === "declined") {
      await this.inventory.release(stock.reservationId); // compensate
      return { ok: false, reason: payment.reason };
    }
    await this.orders.save({ id: orderId, status: "placed" });
    return { ok: true };
  }
}

// In CI:
const problems = checkDecomposition(capabilities, [
  { name: "catalog-service", implements: ["catalog"], readsTablesOf: ["catalog"] },
  { name: "inventory-service", implements: ["inventory"], readsTablesOf: ["inventory"] },
  { name: "order-service", implements: ["orders"], readsTablesOf: ["orders", "inventory"] },
  { name: "payment-service", implements: ["payments"], readsTablesOf: ["payments"] },
  { name: "shipping-service", implements: ["shipping"], readsTablesOf: ["shipping"] },
]);
if (problems.length > 0) throw new Error(problems.join("\n"));
// Fails: "order-service reads inventory data directly; call its API instead"
```

تملك خدمة الطلبات الطلبات ولا شيء غيرها. ولفحص المخزون تستدعي قدرة المخزون عبر واجهتها البرمجية، ويمسك الفحص بالاختصار المتمثل في قراءة جداول المخزون مباشرة، وهكذا تتآكل حدود القدرات بهدوء. ومنطق وضع الطلب تعاون، بإجراء تعويضي حين يخفق الدفع. وفي العمليات الأطول ينمو ذلك التعاون إلى [الملحمة](../الملحمة/).

## متى تستخدمه

- حين تصمم معمارية خدمات مصغرة جديدة، أو تقسّم متراصًّا، وتحتاج قطعًا أوليًا قابلًا للدفاع عنه لحدود الخدمات.
- حين تملك المنظمة أصلًا خريطة قدرات تجارية، أو تستطيع إنتاجها سريعًا (شائع في المؤسسات ذات ممارسة معمارية أعمال).
- حين تريد خدمات وفرقًا متوائمة مع طريقة تفكير أصحاب المصلحة في العمل، حتى تنطبق محادثات المنتج على الخدمات.
- حين تتغير عمليات العمل كثيرًا، وتريد حدودًا تنجو من إعادات تصميم العمليات.
- حين تحتاج عدة فرق العمل بالتوازي بأقل تنسيق.

## متى لا تستخدمه

- حين يكون العمل حديثًا ولا يزال يكتشف ما يفعله. فالقدرات ليست مستقرة بعد؛ ابدأ بـ[الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) واستخرج الخدمات لاحقًا.
- حين يكون النظام صغيرًا بما يكفي لفريق واحد. فتقسيم خمس قدرات إلى خمس خدمات لستة مهندسين يشتري في الغالب عبئًا تشغيليًا.
- حين يكون الجزء الصعب من النطاق نموذجًا معقدًا يعبر أسماء القدرات، مثل قواعد تسعير مستخدمة في كل مكان. فـ[التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/)، بتركيزه على النماذج واللغة، يلائم أفضل.
- حين أنتج خريطة القدرات مستشار ولا يتعرف عليها أحد في العمل. فالخريطة التي لا تعكس الواقع تعطيك حدودًا اعتباطية بتسميات رسمية المظهر.
- حين تحتاج حدودًا لأسباب تقنية (تكامل عتادي، ومنطقة أمان معزولة). تلك مشروعة، لكنها ليست قدرات.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| الحدود مستقرة لأن القدرات تتغير ببطء | بناء خريطة قدرات جيدة يستغرق وقتًا ومشاركة من العمل |
| الخدمات متماسكة: تقع معظم التغييرات في خدمة واحدة | قد تخفي أسماء القدرات نماذج داخلية مختلفة جدًا؛ وقد تظل قدرة تحتاج تقسيمًا |
| تنطبق طبيعيًا على ملكية الفرق وعلى محادثات العمل | تمتد عمليات العمل عبر الخدمات، فتحتاج ملاحم، وأحداثًا، وتصميم واجهات برمجية دقيقًا |
| تشجع كل خدمة على امتلاك بياناتها | بعض البيانات (العميل، والمنتج) تشير إليها كل قدرة تقريبًا، ما يغري الفرق بمشاركتها |
| تنجو من إعادات التنظيم وإعادات تصميم العمليات أفضل من التقسيمات القائمة على العمليات | اختيار المستوى الصحيح من تسلسل القدرات حكم تقديري بلا معادلة |

التوتر المحوري بين الاستقرار والأمانة. القدرات مستقرة لأنها مجردة: ستوجد «إدارة الطلبات» ما دام العمل يبيع أشياء. والتجريد نفسه قد يخفي الجزء المثير. فقد تتشارك قدرتان نموذجًا معقدًا لدرجة أن تقسيمهما يجعل كل تغيير موزعًا، وقد تخفي قدرة واحدة نموذجين مختلفين جدًا. استخدم خريطة القدرات للقطع الأول، ثم اختبر كل حد مقابل تاريخ التغيير الحقيقي ونماذج النطاق، وعدّل.

## ملاحظات التنفيذ

- **ابنِ الخريطة مع العمل.** ورش القدرات مع مالكي المنتجات وأهل العمليات تتفوق على خريطة يرسمها المعماريون وحدهم.
- **سمِّ القدرات بالماذا، لا بالكيف.** «معالجة المدفوعات»، لا «تكامل Stripe». و«توصيل الشحنات»، لا «عمل المستودع الدفعي».
- **ابدأ خشنًا.** اختر المستوى الأعلى من التسلسل أولًا. فتقسيم خدمة لاحقًا أسهل من دمج خدمتين تباعدت بياناتهما.
- **أسند لكل كيان مالكًا واحدًا.** حين تدّعي قدرتان الكيان نفسه، تعنيان به عادةً أشياء مختلفة (منتج في الفهرس مقابل وحدة حفظ مخزون في المخزون). أعطِ كلًّا نموذجها ولا تشارك إلا المعرّفات.
- **نقّب في تاريخ تغييراتك.** الملفات والجداول التي تتغير معًا في الإيداعات نفسها تنتمي إلى الخدمة نفسها. استخدم بيانات التحكم بالإصدارات للتحقق من التقسيم المقترح.
- **استخرج تدريجيًا.** استخدم نهج [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/) لنقل قدرة واحدة في كل مرة خارج متراصّ.
- **راقب الحدود الثرثارة.** إن استدعت خدمتان بعضهما مع كل طلب تقريبًا، فالحد على الأرجح في المكان الخطأ.

## استخدامات معروفة

- يُستشهد على نطاق واسع بانتقال Amazon الموثق جيدًا من تطبيق تجزئة متراصّ إلى خدمات تملكها فرق صغيرة مثالًا مرجعيًا على الخدمات المتوائمة مع القدرات.
- يسرد مقال Lewis وFowler عام 2014 عن الخدمات المصغرة «منظمة حول القدرات التجارية» خاصيةً مُعرِّفة ويستخدمها لشرح بنية الفرق.
- يشتق تطبيق Chris Richardson المرجعي FTGO (Food to Go) في *Microservices Patterns* خدمات الطلبات، والمطبخ، والتوصيل، والمحاسبة من تحليل القدرات التجارية.
- تعامل أطر معمارية الأعمال مثل BIZBOK Guide من Business Architecture Guild وTOGAF من The Open Group خرائط القدرات أداة محورية، ما يجعلها مدخلًا متاحًا لتصميم الخدمات في مؤسسات كثيرة.

## أنماط ذات صلة

- [التقسيم حسب النطاق الفرعي](../التقسيم-حسب-النطاق-الفرعي/): بديل التصميم الموجه بالنطاق. يبدأ من نماذج النطاق ولغته بدلًا من خريطة قدرات؛ وكثيرًا ما ينتج الاثنان حدودًا متشابهة ويُستخدمان معًا على أفضل وجه.
- [خدمة لكل فريق](../خدمة-لكل-فريق/): يسند كل خدمة متوائمة مع قدرة إلى فريق واحد.
- [قاعدة بيانات لكل خدمة](../قاعدة-بيانات-لكل-خدمة/): يعطي كل قدرة بياناتها، وهذا ما يجعل الحد حقيقيًا.
- [قانون كونواي](../قانون-كونواي/): يشرح لماذا يجب أن تتفق بنية الفرق وحدود الخدمات.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): حدود القدرات نفسها، مفروضة وحدات داخل وحدة نشر واحدة.
- [تطبيق شجرة التين الخانقة](../تطبيق-شجرة-التين-الخانقة/): الطريقة المعتادة لاستخراج القدرات من نظام قائم.
- [الكتلة الأحادية الموزعة](../الكتلة-الأحادية-الموزعة/): النمط المضاد الذي تحصل عليه حين تتبع الحدود الطبقات التقنية بدلًا من ذلك.
- [الملحمة](../الملحمة/): تنفذ عمليات العمل التي تمتد عبر خدمات القدرات.

## المراجع وقراءات إضافية

- Chris Richardson، *Microservices Patterns*، Manning، 2018، الفصل 2، «Decomposition strategies». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson، «Pattern: Decompose by business capability»، microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- James Lewis وMartin Fowler، «Microservices»، martinfowler.com، 2014. <https://martinfowler.com/articles/microservices.html>
- Zhamak Dehghani، «How to break a Monolith into Microservices»، martinfowler.com، 2018. <https://martinfowler.com/articles/break-monolith-into-microservices.html>
- Sam Newman، *Building Microservices*، الطبعة الثانية، O'Reilly، 2021.
- Ulrich Homann، «A Business-Oriented Foundation for Service Orientation»، Microsoft، 2006.
- Microsoft، «Using domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- ويكيبيديا، «Capability management in business». <https://en.wikipedia.org/wiki/Capability_management_in_business>
- ويكيبيديا، «Business architecture». <https://en.wikipedia.org/wiki/Business_architecture>
