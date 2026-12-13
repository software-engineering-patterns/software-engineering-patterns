---
title: كائن نقل البيانات
slug: كائن-نقل-البيانات
category: enterprise-application
kind: pattern
summary: انقل البيانات بين العمليات في كائن واحد عادي قابل للتسلسل حتى يحصل المستدعي البعيد على كل ما يحتاجه في استدعاء واحد.
aliases:
  - كائن نقل البيانات
  - كائن النقل
  - Data Transfer Object
  - DTO
  - Transfer Object
tags:
  - poeaa
  - distribution
  - serialization
  - api-design
related:
  - الواجهة-البعيدة
  - طبقة-الخدمة
  - كائن-القيمة
  - المُخطِّط
  - مُخطِّط-البيانات
  - طبقة-مكافحة-الفساد
  - نموذج-النطاق
  - بوابة-واجهة-برمجة-التطبيقات
---
# كائن نقل البيانات

## ملخص

كائن نقل البيانات (DTO) كائن بسيط يحمل البيانات لاستدعاء بعيد واحد، بلا سلوك يتجاوز إدخالها في صيغة السلك وإخراجها منها. فبدلًا من سؤال خدمة بعيدة عن اسم عميل، ثم عنوانه، ثم آخر خمسة طلبات له في ثلاث رحلات ذهاب وإياب، تسأل مرة واحدة وتحصل على كائن واحد يحمل كل ذلك. وتنسخ قطعة شيفرة منفصلة، تُسمّى عادةً المجمِّع، البيانات بين كائنات النطاق وكائن نقل البيانات، فلا يحتاج أي جانب معرفة شكل الآخر.

## أسماء أخرى

DTO. ويسمّيه *Core J2EE Patterns* كائن النقل (Transfer Object)؛ واستخدمت طبعته الأولى اسم Value Object، ما سبب سنوات من الالتباس مع نمط [كائن القيمة](../كائن-القيمة/) غير المرتبط، فأعادت الطبعة الثانية تسميته.

## الغرض

تقليل عدد الاستدعاءات عبر حد عملية بتحزيم بيانات تفاعل واحد في كائن واحد قابل للتسلسل، وإبقاء شكل تلك البيانات مستقلًا عن النموذج الداخلي على أي جانب.

## المشكلة

تخيّل خدمة إدارة طلبات بـ[نموذج النطاق](../نموذج-النطاق/) غني: يحمل `Order` كائنات `OrderLine`، ويشير كل بند إلى `Product`، ويرجع الطلب إلى `Customer`، وللعميل `ShippingAddress`. وداخل العملية، التنقل في ذلك الرسم رخيص. تستدعي `order.customer.address.city` فتعود الإجابة في نانوثوانٍ.

والآن يحتاج تطبيق جوال شاشة طلب. فإن كشف الخادم تلك الكائنات عبر واجهة [استدعاء إجراء بعيد](https://en.wikipedia.org/wiki/Remote_procedure_call) دالة جلب في كل مرة، يُجري التطبيق استدعاءً للطلب، وواحدًا للعميل، وواحدًا للعنوان، وواحدًا لكل بند لأسماء المنتجات. وعلى هاتف بزمن استجابة 200 جزء من الثانية، يستغرق طلب من عشرة بنود عدة ثوانٍ للتصيير. هذه مشكلة الواجهة الثرثارة، وهي نتيجة مباشرة لإحدى [مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): زمن الاستجابة ليس صفرًا.

والاختصار المعاكس سيئ بالقدر نفسه. فإن سلسل الخادم كيان `Order` مباشرة، تسرّب الاستجابة حقولًا داخلية (سعر التكلفة، ودرجة الاحتيال، وSKU الداخلي للمورّد)، وتجر رسوم كائنات لم يطلبها العميل قط، وقد تخفق على الإشارات الدائرية، وتقرن كل عميل بمخطط قاعدة البيانات الحالي. أعد تسمية عمود فينكسر تطبيق الجوال.

## السياق والقوى المؤثرة

- **رحلات الذهاب والإياب غالية.** يكلّف الاستدعاء البعيد أجزاء من الثانية؛ ويكلّف المحلي نانوثوانٍ. والواجهات المقبولة داخل العملية تصبح غير قابلة للاستخدام عبر الشبكة.
- **كائنات النطاق دقيقة الحبيبات عمدًا.** يفضّل التصميم الكائني الجيد كائنات صغيرة بسلوك مركّز، وهذا بالضبط الشكل الخاطئ لاستدعاء شبكي.
- **يحتاج التسلسل بيانات عادية.** السلوك، والارتباطات المحمّلة كسولًا، ومقابض قاعدة البيانات، والدورات لا تسافر جيدًا.
- **يتطور العملاء والخوادم بسرعات مختلفة.** يجب أن يبقى العقد المنشور مستقرًا بينما يستمر النموذج الداخلي في التغير.
- **الكشف شأن أمني.** أي شيء تسلسله، يستطيع أحد قراءته. ويجب تضمين الحقول عمدًا، لا مصادفة.
- **الربط يكلّف جهدًا.** يحتاج كل كائن نقل بيانات شيفرة لملئه وشيفرة لقراءته، ويجب إبقاء تلك الشيفرة متوافقة مع الجانبين.

## الحل

عرّف صنفًا أو نوعًا مهمته الوحيدة حمل البيانات لتفاعل واحد عبر الحد. يحمل حقولًا، وربما كائنات نقل بيانات متداخلة أو مصفوفات منها، ولا شيء آخر: لا قواعد عمل، ولا إشارات إلى كائنات نطاق حية، ولا وصول إلى قاعدة البيانات. ويُصمم حول ما يحتاجه المستدعي لحالة استخدام، فيكون عادةً أخشن من أي كائن نطاق منفرد وكثيرًا ما يسطّح عدة منها.

المشاركون:

- **كائن نقل البيانات**: بنية عادية قابلة للتسلسل. وكثيرًا ما يكون غير قابل للتغيير بعد بنائه.
- **المجمِّع**: شيفرة تبني كائن نقل بيانات من كائنات النطاق، وللبيانات الواردة، تطبّق كائن نقل بيانات على النطاق. ويصف فاولر المجمِّع بأنه [المُخطِّط](../المُخطِّط/)، يُبقي نموذج النطاق وكائن نقل البيانات جاهلين ببعضهما.
- **[الواجهة البعيدة](../الواجهة-البعيدة/)**: الواجهة البعيدة خشنة الحبيبات التي تقبل كائنات نقل البيانات وتعيدها، ثم تفوّض إلى النطاق أو [طبقة الخدمة](../طبقة-الخدمة/).
- **المسلسِل**: الشيفرة (JSON، وProtocol Buffers، وXML) التي تحوّل كائن نقل البيانات إلى بايتات وعودة.

الحركة الأساسية الفصل. نموذج النطاق حر في أن يكون دقيق الحبيبات وغني السلوك؛ وكائن نقل البيانات حر في أن يكون مسطحًا ومستقرًا؛ والمجمِّع يمتص الفرق.

## البنية

```mermaid
flowchart LR
    Client -- "1 call: getOrder(id)" --> Facade[Remote Facade]
    Facade --> Assembler
    Assembler -- reads --> Order
    Order --> Customer
    Order --> OrderLine
    OrderLine --> Product
    Assembler -- builds --> DTO[OrderDetailsDto]
    Facade -- "serialized DTO" --> Client
```

يُجري العميل استدعاءً واحدًا. تحمّل الواجهة البعيدة الطلب، وتطلب من المجمِّع بناء `OrderDetailsDto`، وتعيده. والمجمِّع الشيفرة الوحيدة التي ترى كائنات النطاق وكائن نقل البيانات معًا. ويمكن إعادة هيكلة كل ما على يمين الواجهة بحرية ما دام المجمِّع ينتج كائن نقل البيانات نفسه.

## مثال

تكشف خدمة طلبات تفاصيل الطلبات لواجهة متجر وتقبل تغييرات العناوين. تبقى كائنات النطاق داخلية؛ وكائنات نقل البيانات العقد المنشور.

```typescript
// Domain model (internal; never serialized directly)
class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly costPriceCents: number, // confidential
  ) {}
}

class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPriceCents: number) {}
  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class Address {
  constructor(readonly street: string, readonly city: string, readonly postalCode: string, readonly country: string) {}
}

class Customer {
  constructor(readonly id: string, readonly name: string, public address: Address, readonly riskScore: number) {}
}

class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: OrderLine[],
    readonly placedAt: Date,
    private status: "placed" | "shipped" | "canceled" = "placed",
  ) {}
  get statusLabel() { return this.status; }
  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.totalCents, 0);
  }
  changeShippingAddress(address: Address): void {
    if (this.status !== "placed") throw new Error(`Order ${this.id} is already ${this.status}`);
    this.customer.address = address;
  }
}

// Data Transfer Objects (the published contract)
export interface OrderLineDto {
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
  readonly lineTotalCents: number;
}

export interface OrderDetailsDto {
  readonly orderId: string;
  readonly customerName: string;
  readonly shipTo: string;
  readonly status: string;
  readonly placedAt: string; // ISO 8601, not a Date, so it survives JSON
  readonly totalCents: number;
  readonly lines: readonly OrderLineDto[];
}

export interface ChangeAddressDto {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// Assembler: the only code that knows both shapes
export const orderAssembler = {
  toDetails(order: Order): OrderDetailsDto {
    const a = order.customer.address;
    return {
      orderId: order.id,
      customerName: order.customer.name,
      shipTo: `${a.street}, ${a.postalCode} ${a.city}, ${a.country}`,
      status: order.statusLabel,
      placedAt: order.placedAt.toISOString(),
      totalCents: order.totalCents,
      lines: order.lines.map((line) => ({
        sku: line.product.sku,
        productName: line.product.name,
        quantity: line.quantity,
        lineTotalCents: line.totalCents,
      })),
    };
  },

  parseChangeAddress(input: unknown): ChangeAddressDto {
    if (typeof input !== "object" || input === null) throw new TypeError("Expected an object");
    const record = input as Record<string, unknown>;
    const field = (name: keyof ChangeAddressDto): string => {
      const value = record[name];
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${name} is required`);
      return value.trim();
    };
    return { street: field("street"), city: field("city"), postalCode: field("postalCode"), country: field("country") };
  },

  toAddress(dto: ChangeAddressDto): Address {
    return new Address(dto.street, dto.city, dto.postalCode, dto.country.toUpperCase());
  },
};

// Remote facade: coarse-grained, speaks only DTOs
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderFacade {
  constructor(private readonly orders: OrderRepository) {}

  async getOrderDetails(orderId: string): Promise<OrderDetailsDto> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    return orderAssembler.toDetails(order);
  }

  async changeShippingAddress(orderId: string, body: unknown): Promise<OrderDetailsDto> {
    const dto = orderAssembler.parseChangeAddress(body);
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.changeShippingAddress(orderAssembler.toAddress(dto));
    await this.orders.save(order);
    return orderAssembler.toDetails(order);
  }
}
```

استخدامه من معالج HTTP غلاف رقيق. يعيد طلب واحد كل ما تحتاجه شاشة الطلب، وتعيد الكتابة العرض المحدث حتى لا يحتاج العميل استدعاءً ثانيًا:

```typescript
const facade = new OrderFacade(orderRepository);

async function handleGetOrder(orderId: string): Promise<Response> {
  const dto = await facade.getOrderDetails(orderId);
  return Response.json(dto);
}

async function handleChangeAddress(orderId: string, request: Request): Promise<Response> {
  try {
    const dto = await facade.changeShippingAddress(orderId, await request.json());
    return Response.json(dto);
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

declare const orderRepository: OrderRepository;
```

لاحظ ما يغيب عن الاستجابة: سعر تكلفة المنتج ودرجة مخاطر العميل لا يصلان أبدًا إلى مخرجات المجمِّع، فلا يمكن أن يتسربا. ويُحوَّل التاريخ إلى سلسلة صراحةً، فلا يعتمد العقد على كيف يصادف أن يعامل مسلسِل `Date`. وتُحلَّل البيانات الواردة إلى كائن نقل بيانات عند الحافة، قبل أن يراها أي كائن نطاق.

## متى تستخدمه

- حين يستدعي عميل شيفرتك عبر حد عملية أو شبكة وكان سيحتاج لولا ذلك استدعاءات دقيقة كثيرة.
- حين تنشر واجهة برمجية يجب أن يبقى عقدها مستقرًا بينما يتغير النموذج الداخلي.
- حين يحتوي النموذج الداخلي حقولًا يجب ألا تغادر العملية أبدًا (الأسرار، والمعرّفات الداخلية، والتكاليف، والدرجات).
- حين تحمل كائنات النطاق ارتباطات كسولة، أو دورات، أو سلوكًا لا يمكن أو لا ينبغي تسلسله.
- حين يحتاج عملاء مختلفون عروضًا مختلفة للبيانات نفسها (صف قائمة، وشاشة تفاصيل، وتصدير)، كلٌّ مشكّل لغرضه.
- حين تحتاج مكانًا صريحًا للتحقق من البيانات الواردة من الخارج وتطبيعها قبل أن تلمس النطاق.

## متى لا تستخدمه

- بين الطبقات داخل عملية واحدة، حيث الاستدعاءات رخيصة. تجادل ملاحظة فاولر «LocalDTO» بأن الربط إلى كائنات نقل بيانات محليًا يضيف كلفة بفائدة قليلة؛ مرّر كائنات النطاق أو نموذج قراءة بدلًا من ذلك.
- حين يكون «كائن نقل البيانات» نسخة حقلًا بحقل من صف قاعدة بيانات تكشفه أيضًا نموذجَ نطاق. فلديك نسختان من شكل واحد وطبقة ربط لا تفعل شيئًا.
- في أداة داخلية صغيرة يُنشر فيها العميل والخادم معًا ويملكهما فريق واحد، ويكون النوع المشترك أبسط.
- مكانًا لوضع منطق العمل. فحين تنمو لكائن نقل البيانات طرق تفرض القواعد، يصبح نموذج نطاق ثانيًا أضعف.
- حين تتيح واجهة مشكّلة كالاستعلام (مثلًا GraphQL) مسبقًا لكل عميل اختيار الحقول التي يحتاجها بالضبط، وتعمل المحلِّلات مجمِّعًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحوّل رحلات ذهاب وإياب كثيرة إلى واحدة، فيقطع زمن الاستجابة بشكل كبير | يضيف مجموعة موازية من الأنواع يجب صيانتها |
| يفصل العقد المنشور عن النموذج الداخلي | شيفرة المجمِّع متكررة وسهلة الخطأ بدقة |
| يتحكم بالضبط في أي الحقول تغادر العملية | قد تحمل كائنات نقل البيانات الخشنة بيانات لا يستخدمها بعض المستدعين أبدًا |
| يعطي مكانًا واحدًا للتحقق من البيانات الواردة وتطبيعها | إصدار كائن نقل بيانات واسع الاستخدام بطيء ويحتاج عناية |
| يتسلسل بنظافة: بلا سلوك، أو دورات، أو تحميل كسول | يغري الفرق بنموذج نطاق هزيل بشكل كائنات نقل البيانات |

التوتر المحوري الاقتران مقابل التكرار. كشف كائنات النطاق مباشرة يتجنب كتابة مجموعة ثانية من الأنواع وصيانتها، لكنه يلحم عملاءك بداخليتك. وتقطع كائنات نقل البيانات ذلك الاقتران وتشتري لك عقدًا مستقرًا، بثمن شيفرة ربط تنمو مع كل حقل. والإجابة الصحيحة تعتمد على من يملك العميل: فإن استهلك بياناتك فريق آخر، أو شركة أخرى، أو تطبيق جوال يحدّثه المستخدمون وفق جدولهم، فادفع ثمن كائن نقل البيانات. وإن كان العميل يُشحن في النشر نفسه مع الخادم، فقد لا يستحق التكرار كلفته.

## ملاحظات التنفيذ

- **صمّم كائنات نقل البيانات لكل حالة استخدام، لا لكل كيان.** `OrderSummaryDto` لقائمة و`OrderDetailsDto` لشاشة تفاصيل أفضل من `OrderDto` عملاق كل شيء فيه اختياري.
- **أبقِها عادية.** حقول، وكائنات نقل بيانات متداخلة، ومصفوفات، وأنواع بدائية. ومثّل التواريخ، والمال، والتعدادات صراحةً (سلاسل ISO، وسنتات صحيحة مع رمز عملة، وحرفيات سلاسل).
- **تحقق عند الدخول.** عامل كائن نقل البيانات الوارد مدخلات غير موثوقة. وتنتمي مكتبة مخططات أو محلِّل مكتوب يدويًا مثل `parseChangeAddress` إلى الحد.
- **فضّل الربط الصريح على الانعكاس.** توفّر المخطِّطات المولَّدة أو القائمة على الانعكاس الكتابة لكنها تخفي أي الحقول تعبر الحد. فإن استخدمت واحدًا، اختبر أن الحقول السرية غائبة.
- **أصدِر بتعمد.** أضف الحقول بحرية، ولا تعِد استخدام حقل لغرض آخر أبدًا، وعامل الإزالات تغييرات كاسرة. ويجعل القرّاء المتسامحون على جانب العميل التغييرات الإضافية آمنة.
- **اختبر المجمِّع.** يلتقط اختبار ذهاب وإياب (من النطاق إلى كائن نقل البيانات والعودة حيث ينطبق) ولقطة من الشكل المسلسل تغييرات العقد العرضية.
- **راقب الحد مع كائن القيمة.** لـ[كائن القيمة](../كائن-القيمة/) هوية بالقيمة وسلوك حقيقي (`Money.add`). وليس لكائن نقل البيانات أيٌّ منهما؛ إنه كيس بيانات للنقل.

## استخدامات معروفة

- روّج فهرس *Core J2EE Patterns* من Sun لكائن النقل لتجنب الاستدعاءات البعيدة دقيقة الحبيبات على حبوب كيانات Enterprise JavaBeans.
- تتضمن دروس ASP.NET Web API من Microsoft خطوة «Create Data Transfer Objects (DTOs)» تربط كيانات Entity Framework بكائنات نقل بيانات لتجنب الإفراط في الإرسال والإشارات الدائرية.
- أنواع رسائل Protocol Buffers في خدمات gRPC كائنات نقل بيانات مولَّدة من مخطط.
- توجد مكتبات ربط Java مثل MapStruct، وAutoMapper لـ.NET، أساسًا لتوليد مجمِّعات كائنات نقل البيانات.

## أنماط ذات صلة

- [الواجهة البعيدة](../الواجهة-البعيدة/): الواجهة خشنة الحبيبات التي ترسل كائنات نقل البيانات وتستقبلها؛ يُستخدم النمطان معًا تقريبًا دائمًا.
- [طبقة الخدمة](../طبقة-الخدمة/): كثيرًا ما تكون الطبقة التي تكشف الواجهة البعيدة عملياتها وتصبح نتائجها كائنات نقل بيانات.
- [المُخطِّط](../المُخطِّط/): النمط العام خلف المجمِّع الذي ينسخ البيانات بين كائنات النطاق وكائنات نقل البيانات.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يربط كائنات النطاق بصفوف قاعدة البيانات؛ ويؤدي المجمِّع المهمة نفسها لصيغة السلك.
- [كائن القيمة](../كائن-القيمة/): مفهوم نطاق صغير غير قابل للتغيير يُقارن بالقيمة؛ كثيرًا ما يُخلط بكائن نقل البيانات بسبب تسمية J2EE القديمة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): تترجم كائنات نقل بيانات نظام آخر إلى نموذجك حتى لا ينتشر شكلها في شيفرتك.
- [نموذج النطاق](../نموذج-النطاق/): النموذج دقيق الحبيبات الذي يحميه كائن نقل البيانات من المستدعين البعيدين.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): قد تجمّع كائنات نقل بيانات عدة خدمات في استجابة واحدة لعميل.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 15، «Distribution Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Data Transfer Object»، فهرس *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Martin Fowler، «LocalDTO»، martinfowler.com. <https://martinfowler.com/bliki/LocalDTO.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003. <https://www.informit.com/store/core-j2ee-patterns-best-practices-and-design-strategies-9780131422469>
- Oracle، «Core J2EE Patterns: Transfer Object». <https://www.oracle.com/java/technologies/transfer-object.html>
- Microsoft، «Create Data Transfer Objects (DTOs)»، توثيق ASP.NET Web API. <https://learn.microsoft.com/en-us/aspnet/web-api/overview/data/using-web-api-with-entity-framework/part-5>
- Microsoft، «Web API design best practices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- ويكيبيديا، «Data transfer object». <https://en.wikipedia.org/wiki/Data_transfer_object>
