---
title: الواجهة البعيدة
slug: الواجهة-البعيدة
category: enterprise-application
kind: pattern
summary: ضع واجهة خشنة الحبيبات أمام كائنات دقيقة الحبيبات حتى يستطيع العملاء البعيدون أداء عمل مفيد في استدعاءات قليلة بدلًا من كثيرة.
aliases:
  - الواجهة البعيدة
  - الواجهة خشنة الحبيبات
  - واجهة الجلسة
  - Remote Facade
  - Coarse-Grained Interface
  - Session Facade
tags:
  - distributed-systems
  - api-design
  - performance
  - poeaa
related:
  - كائن-نقل-البيانات
  - الواجهة
  - طبقة-الخدمة
  - بوابة-واجهة-برمجة-التطبيقات
  - واجهات-خلفية-للواجهات-الأمامية
  - التجميع-في-البوابة
  - نموذج-النطاق
  - المعمارية-الطبقية
---
# الواجهة البعيدة

## ملخص

الواجهة البعيدة واجهة رقيقة خشنة الحبيبات تجلس فوق نموذج كائنات دقيق الحبيبات ومصممة للاستدعاءات عبر حد عملية أو شبكة. تؤدي كل طريقة قطعة عمل ذات معنى في رحلة ذهاب وإياب واحدة، مستخدمة [كائن نقل البيانات](../كائن-نقل-البيانات/) لنقل حزم البيانات دخولًا وخروجًا. ولا تحمل الواجهة منطق نطاق: إنها تترجم بين الاستدعاءات البعيدة بالجملة والكائنات الصغيرة حسنة التحليل خلفها.

## أسماء أخرى

الواجهة خشنة الحبيبات. وواجهة الجلسة (Session Facade)، من فهرس Core J2EE Patterns، شكل Enterprise JavaBeans للفكرة نفسها.

## الغرض

تحسين الكفاءة عبر الشبكة باستبدال استدعاءات بعيدة كثيرة دقيقة الحبيبات باستدعاءات قليلة خشنة الحبيبات، مع إبقاء نموذج الكائنات دقيق الحبيبات سليمًا للشيفرة التي تعمل في العملية نفسها.

## المشكلة

يبني فريق مستودع [نموذج النطاق](../نموذج-النطاق/) جيدًا: لـ`Order` بنود `OrderLine`، ويشير كل بند إلى `Product` و`StockLocation`، وللطلب قيمة `ShippingAddress` بتحققها الخاص. ومحليًا، هذه شيفرة لطيفة: كائنات صغيرة، ومسؤوليات واضحة، وطرق صغيرة كثيرة.

ثم يحتاج تطبيق ماسح محمول وبوابة شريك إلى العمل مع الطلبات عبر الشبكة، ويكشف أحدهم كائنات النطاق مباشرة عبر إطار كائنات بعيدة. فتستدعي شاشة الطلب في البوابة الآن `getOrder`، ثم `getLines`، ثم لكل بند من 40 بندًا تستدعي `getProduct`، و`getName`، و`getLocation`، و`getQuantity`. هذا أكثر من 160 رحلة ذهاب وإياب لرسم شاشة واحدة. وعلى شبكة المكتب يستغرق ثانيتين؛ ومن موقع شريك عبر البلاد يستغرق عشرين. وتحديث عنوان أربعة استدعاءات (الشارع، والمدينة، والرمز البريدي، والبلد)، وإن أخفق الثالث، يُترك الطلب بنصف عنوان جديد.

لم يخطئ نموذج النطاق في شيء. المشكلة الحد. استدعاء طريقة في العملية نفسها يكلّف نانوثوانٍ؛ و[استدعاء الإجراء البعيد](https://en.wikipedia.org/wiki/Remote_procedure_call) يكلّف أجزاء من الثانية ويمكن أن يخفق باستقلال. والواجهات دقيقة الحبيبات، وهي تصميم جيد محليًا، مدمرة عن بُعد. ويلخص فاولر الدرس فيما يسمّيه القانون الأول لتصميم الكائنات الموزعة: لا توزّع كائناتك.

## السياق والقوى المؤثرة

- **رحلات الذهاب والإياب تهيمن.** يجعل [زمن الاستجابة](https://en.wikipedia.org/wiki/Latency_(engineering)) في الشبكة، والتسلسل، والفحوص الأمنية كل استدعاء بعيد أغلى بآلاف المرات من المحلي.
- **الكائنات دقيقة الحبيبات تصميم جيد.** الكائنات الصغيرة بطرق مركّزة أسهل فهمًا، واختبارًا، وتغييرًا. ولا تريد التخلي عن ذلك.
- **تخفق الاستدعاءات البعيدة جزئيًا.** قد يترك تسلسل من الاستدعاءات الصغيرة الحالة نصف محدثة؛ والاستدعاء الواحد أسهل جعلًا ذريًا.
- **يريد العملاء شاشات، لا كائنات.** يحتاج العميل البعيد عادةً كل شيء لمهمة واحدة دفعة واحدة.
- **الواجهات عبر الحد عقود.** كشف الكائنات الداخلية عن بُعد يجمّد شكلها ويسرّب تصميمك إلى المستدعين.
- **[مغالطات الحوسبة الموزعة](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) مغرية.** تشجعك أطر الكائنات البعيدة التي تجعل الاستدعاءات البعيدة تبدو محلية على نسيان زمن الاستجابة والإخفاق.

## الحل

احتفظ بكائنات النطاق دقيقة الحبيبات، ولا تكشفها عن بُعد. أضف واجهة طرقها مشكّلة حول ما يحتاج العملاء البعيدون إنجازه: «احصل على كل شيء لشاشة الطلب»، و«غيّر عنوان الشحن»، و«التقط هذه البنود». وكل طريقة واجهة:

1. تقبل مدخلاتها كائن نقل بيانات أو بضع قيم بسيطة.
2. تحدد كائنات النطاق ذات الصلة وتستدعي طرقها دقيقة الحبيبات.
3. تجمّع النتيجة في كائن نقل بيانات وتعيده.

ينبغي ألا تحتوي الواجهة منطق عمل. تبقى قواعد التحقق، والحسابات، والثوابت في النطاق أو في [طبقة الخدمة](../طبقة-الخدمة/). ومهام الواجهة الوحيدة الترجمة بين الشكل البعيد بالجملة والشكل المحلي دقيق الحبيبات، إضافة إلى الشواغل التي تنتمي إلى حد بعيد: الفحوص الأمنية، وتحديد المعاملات، والتسلسل.

المشاركون:

- **الواجهة البعيدة**: الواجهة خشنة الحبيبات المكشوفة عن بُعد.
- **كائنات نقل البيانات**: حزم بيانات قابلة للتسلسل تعبر السلك.
- **المجمِّعات**: تربط بين كائنات النطاق وكائنات نقل البيانات؛ يضعها فاولر بجانب كائن نقل البيانات.
- **كائنات النطاق دقيقة الحبيبات** أو الخدمات: حيث يحدث العمل الحقيقي.
- **العميل البعيد**: يُجري استدعاءات خشنة قليلة بدلًا من دقيقة كثيرة.

كيف تختلف عن المداخل المشابهة؟ تبسّط [الواجهة](../الواجهة/) لدى GoF نظامًا فرعيًا معقدًا لأي عميل، محلي أو بعيد؛ وتوجد الواجهة البعيدة تحديدًا لقطع رحلات الذهاب والإياب عبر حد توزيع. وتعرّف [طبقة الخدمة](../طبقة-الخدمة/) عمليات التطبيق وتنسّق منطق العمل؛ ويمكن أن تكون محلية، وكثيرًا ما تُطبَّق واجهة بعيدة فوقها. و[بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) أو [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/) وحدة نشر منفصلة عند الحافة تقف أمام خدمات كثيرة؛ بينما تعيش الواجهة البعيدة داخل تطبيق واحد، أمام كائناته.

## البنية

```mermaid
sequenceDiagram
    participant Client as Partner portal
    participant Facade as OrderRemoteFacade
    participant Order
    participant Line as OrderLine
    participant Product
    Client->>Facade: getOrderSummary("SO-1042")
    Facade->>Order: find
    loop each line (local calls)
        Facade->>Line: quantity, product
        Facade->>Product: name, sku
    end
    Facade-->>Client: OrderSummaryDto (one response)
```

الاستدعاء الوحيد الذي يعبر الشبكة السهم الأول والأخير. وكل ما داخل الحلقة استدعاء داخل العملية، يكلّف تقريبًا لا شيء. ويستقبل العميل كائن نقل بيانات واحدًا يحتوي بالضبط ما تحتاجه شاشته.

## مثال

يبقى نموذج النطاق دقيق الحبيبات. هذه نسخة مختصرة.

```typescript
class Product {
  constructor(readonly sku: string, readonly name: string, readonly unitPriceCents: number) {}
}

class ShippingAddress {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new DomainError("Country must be an ISO 3166-1 alpha-2 code");
    if (postalCode.trim() === "") throw new DomainError("Postal code is required");
  }
}

class OrderLine {
  constructor(readonly product: Product, private quantity: number, readonly binLocation: string) {}
  get qty() { return this.quantity; }
  get totalCents() { return this.quantity * this.product.unitPriceCents; }
}

class Order {
  private status: "open" | "picking" | "shipped" = "open";
  constructor(readonly id: string, readonly customerId: string, private address: ShippingAddress, readonly lines: OrderLine[]) {}

  get shippingAddress() { return this.address; }
  get currentStatus() { return this.status; }
  get totalCents() { return this.lines.reduce((sum, l) => sum + l.totalCents, 0); }

  changeShippingAddress(address: ShippingAddress): void {
    if (this.status === "shipped") throw new DomainError("Cannot change the address of a shipped order");
    this.address = address;
  }
}

class DomainError extends Error {}

interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

كائنات نقل البيانات أشكال عادية قابلة للتسلسل مصممة لمهام العميل، لا مرايا لأصناف النطاق. والواجهة رقيقة: تجد الكائنات، وتستدعيها، وتجمّع النتائج.

```typescript
export interface AddressDto { street: string; city: string; postalCode: string; country: string }

export interface OrderSummaryDto {
  orderId: string;
  status: "open" | "picking" | "shipped";
  shipTo: AddressDto;
  totalCents: number;
  lines: { sku: string; name: string; quantity: number; binLocation: string; totalCents: number }[];
}

export type FacadeResult<T> = { ok: true; value: T } | { ok: false; error: "not_found" | "forbidden" | "invalid"; message: string };

interface Caller { partnerId: string; customerIds: ReadonlySet<string> }

interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

export class OrderRemoteFacade {
  constructor(private readonly orders: OrderRepository, private readonly tx: UnitOfWork) {}

  async getOrderSummary(caller: Caller, orderId: string): Promise<FacadeResult<OrderSummaryDto>> {
    const order = await this.orders.find(orderId);
    if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
    if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
    return { ok: true, value: toSummaryDto(order) };
  }

  // One remote call replaces four setter calls and is atomic.
  async changeShippingAddress(caller: Caller, orderId: string, dto: AddressDto): Promise<FacadeResult<OrderSummaryDto>> {
    return this.tx.run(async () => {
      const order = await this.orders.find(orderId);
      if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
      if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
      try {
        order.changeShippingAddress(new ShippingAddress(dto.street, dto.city, dto.postalCode, dto.country));
      } catch (error) {
        if (error instanceof DomainError) return { ok: false, error: "invalid", message: error.message };
        throw error;
      }
      await this.orders.save(order);
      return { ok: true, value: toSummaryDto(order) };
    });
  }
}

// Assembler: domain objects to DTO. Kept separate so the domain never knows about the wire format.
function toSummaryDto(order: Order): OrderSummaryDto {
  const a = order.shippingAddress;
  return {
    orderId: order.id,
    status: order.currentStatus,
    shipTo: { street: a.street, city: a.city, postalCode: a.postalCode, country: a.country },
    totalCents: order.totalCents,
    lines: order.lines.map((l) => ({
      sku: l.product.sku,
      name: l.product.name,
      quantity: l.qty,
      binLocation: l.binLocation,
      totalCents: l.totalCents,
    })),
  };
}
```

كشف الواجهة عبر HTTP آلي. تصبح كل طريقة واجهة نقطة نهاية واحدة، ويرتبط نوع النتيجة بنظافة برموز الحالة.

```typescript
declare const facade: OrderRemoteFacade;
declare function authenticate(headers: Headers): Promise<Caller | undefined>;

const statusFor = { not_found: 404, forbidden: 403, invalid: 422 } as const;

export async function handle(request: Request): Promise<Response> {
  const caller = await authenticate(request.headers);
  if (!caller) return new Response(null, { status: 401 });

  const url = new URL(request.url);
  const match = /^\/orders\/([^/]+)(\/shipping-address)?$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 404 });
  const orderId = decodeURIComponent(match[1]);

  const result =
    request.method === "GET" && !match[2]
      ? await facade.getOrderSummary(caller, orderId)
      : request.method === "PUT" && match[2]
        ? await facade.changeShippingAddress(caller, orderId, (await request.json()) as AddressDto)
        : undefined;

  if (!result) return new Response(null, { status: 405 });
  return result.ok
    ? Response.json(result.value)
    : Response.json({ error: result.error, message: result.message }, { status: statusFor[result.error] });
}
```

ترسم بوابة الشريك الآن شاشة الطلب بطلب واحد وتغيّر عنوانًا بطلب واحد. وإن كان العنوان غير صالح، لا يتغير شيء. ولم تُلمس أصناف النطاق، وتظل الشيفرة العاملة داخل خدمة المستودع تستخدمها مباشرة. وفي الإنتاج ستتحقق أيضًا من JSON الوارد مقابل مخطط قبل بناء كائن نقل البيانات، إذ إن تأكيد النوع أعلاه ادعاء وقت الترجمة فقط.

## متى تستخدمه

- حين يستدعي العملاء كائناتك عبر حد عملية أو شبكة: خدمة أخرى، أو تطبيق جوال، أو متصفح، أو نظام شريك.
- حين يكون لديك، أو تريد إبقاء، نموذج نطاق دقيق الحبيبات سيكون ثرثارًا إن كُشف مباشرة.
- حين تحتاج مهمة عميل بعيد بيانات أو تغييرات تمتد عبر عدة كائنات، وتريد أن تكون كل مهمة استدعاءً ذريًا واحدًا.
- حين تحتاج عقدًا بعيدًا مستقرًا يستطيع التطور باستقلال عن تصميم الكائنات الداخلي.
- حين يُظهر التنميط استدعاءات بعيدة صغيرة كثيرة لكل إجراء مستخدم، وهو عرض [Chatty I/O](https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/).

## متى لا تستخدمه

- حين يعمل كل المستدعين في العملية نفسها. فالواجهة المحلية دقيقة الحبيبات تصميم أفضل، والواجهة لا تضيف إلا الترجمة.
- مكانًا لمنطق العمل. فإن بدأت طرق الواجهة تتخذ قرارات، استخرج [طبقة الخدمة](../طبقة-الخدمة/) أو انقل القواعد إلى النطاق.
- حين تنمو للواجهة طريقة لكل شاشة لكل عميل. فإن تباعد العملاء بحدة، امنح كلًّا واجهته أو طبقة [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/).
- حين يحتاج المستدعون تركيب بيانات من خدمات منفصلة كثيرة. فذلك التجميع ينتمي إلى [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/) أو [التجميع في البوابة](../التجميع-في-البوابة/)، لا داخل خدمة واحدة.
- حين تتيح لغة استعلام مثل GraphQL مسبقًا للعملاء جلب ما يحتاجونه بالضبط في رحلة ذهاب وإياب واحدة وأنت مرتاح لكلفها التشغيلية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| رحلات ذهاب وإياب قليلة لكل مهمة مستخدم، فزمن استجابة أقل بكثير عبر الشبكة | طبقة أخرى، إضافة إلى كائنات نقل البيانات والمجمِّعات للكتابة والصيانة |
| يبقى نموذج النطاق دقيق الحبيبات سليمًا للاستخدام المحلي | قد تجلب الطرق الخشنة بيانات أكثر مما يحتاجه بعض المستدعين |
| حد طبيعي للأمان، والمعاملات، والتسلسل | تميل طرق الواجهة إلى التكاثر مع تباعد احتياجات العملاء |
| العقد البعيد منفصل عن تصميم الكائنات الداخلي | شيفرة الربط متكررة وسهلة الخطأ بدقة |
| تحديثات ذرية متعددة الكائنات في استدعاء واحد | إغراء تهريب منطق العمل إلى الواجهة |

التوتر المحوري دقة الحبيبات. الاستدعاءات الخشنة فعالة عبر السلك لكنها مشكّلة باحتياجات عملاء معينين؛ والواجهات دقيقة الحبيبات قابلة لإعادة الاستخدام لكنها ثرثارة. وتحل الواجهة البعيدة التوتر برفض اختيار أحدهما: تُبقي الكائنات دقيقة الحبيبات حيث الاستدعاءات رخيصة ولا تضع الطرق الخشنة إلا عند الحد حيث الاستدعاءات غالية. والانضباط الذي تتطلبه إبقاء ذلك الحد رقيقًا. فالواجهة البعيدة التي لا تفعل إلا الإيجاد، والتفويض، والتجميع سهلة التغيير حين يتغير العملاء. والتي نمت لها قواعد عمل نموذج نطاق ثانٍ متنكر.

## ملاحظات التنفيذ

- **صمّم الطرق حول مهام العملاء.** ابدأ من شاشات المستدعين البعيدين أو تدفقات عملهم، لا من أصناف النطاق.
- **أبقِ الواجهة عديمة الحالة.** تتوسع الواجهات عديمة الحالة أفقيًا وتنجو من إعادات التشغيل؛ ويوصي فاولر بهذا، وينبغي أن تكون الجلسات ذات الحالة خيارًا متعمدًا.
- **ضع الأمان والمعاملات هنا.** الواجهة المكان الطبيعي لفحص من هو المستدعي ولفتح معاملة واحدة لكل استدعاء وتثبيتها.
- **أعد أخطاءً صريحة.** ترتبط نتيجة محددة الأنواع، كما في المثال، بنظافة برموز حالة HTTP أو رموز أخطاء RPC وتمنع تسرب استثناءات النطاق.
- **أصدِر العقد بإصدارات.** كائنات نقل البيانات واجهة برمجية عامة. أضف الحقول بتوافق وتجنب إعادة التسمية؛ ويستطيع النطاق التغير بحرية خلفها.
- **اختبر على مستويين.** اختبر المجمِّعات اختبار وحدة على كائنات النطاق، واختبر الواجهة بمستودع في الذاكرة للتحقق من التفويض والمعاملات.

## استخدامات معروفة

- غلّفت واجهة الجلسة في تطبيقات Enterprise JavaBeans حبوب الكيانات دقيقة الحبيبات خلف طرق حبوب جلسة خشنة لهذا السبب بالضبط.
- تُصمم خدمات gRPC عادةً برسائل طلب واستجابة خشنة، وتفضّل إرشادات تصميم الواجهات البرمجية من Google الطرق الموجهة بالموارد التي تعيد موارد كاملة بدلًا من حقول منفردة.
- كانت عقود خدمات Windows Communication Foundation (WCF) مع عقود البيانات شكلًا شائعًا في .NET للواجهة البعيدة مع كائنات نقل البيانات.
- كثير من واجهات REST البرمجية التي تقف أمام نموذج نطاق داخلي غني واجهات بعيدة عمليًا: تجد كل نقطة نهاية كائنات النطاق، وتستدعيها، وتسلسل تمثيلًا.

## أنماط ذات صلة

- [كائن نقل البيانات](../كائن-نقل-البيانات/): حزم البيانات التي ترسلها الواجهة وتستقبلها؛ يظهر النمطان معًا تقريبًا دائمًا.
- [الواجهة](../الواجهة/): نمط GoF العام لواجهة أبسط لنظام فرعي، دون التركيز على التوزيع.
- [طبقة الخدمة](../طبقة-الخدمة/): تعرّف عمليات التطبيق وتنسّق المنطق؛ وكثيرًا ما تجلس واجهة بعيدة فوقها.
- [بوابة واجهة برمجة التطبيقات](../بوابة-واجهة-برمجة-التطبيقات/): مكوّن حافة منفصل يقف أمام خدمات كثيرة بدلًا من كائنات تطبيق واحد.
- [واجهات خلفية للواجهات الأمامية](../واجهات-خلفية-للواجهات-الأمامية/): واجهة خلفية لكل نوع عميل، مفيدة حين لا تستطيع واجهة واحدة خدمة عملاء متباعدين.
- [التجميع في البوابة](../التجميع-في-البوابة/): يدمج الاستدعاءات إلى عدة خدمات في واحد، في البوابة لا داخل خدمة.
- [نموذج النطاق](../نموذج-النطاق/): نموذج الكائنات دقيق الحبيبات الذي تحميه الواجهة من الاستخدام البعيد الثرثار.
- [المعمارية الطبقية](../المعمارية-الطبقية/): تعلّم الواجهة الحد بين العرض البعيد والتطبيق.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002، الفصل 7، «Distribution Strategies»، والفصل 15، «Distribution Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Remote Facade»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Martin Fowler، «Microservices and the First Law of Distributed Objects»، martinfowler.com، 2014. <https://martinfowler.com/articles/distributed-objects-microservices.html>
- Deepak Alur وJohn Crupi وDan Malks، *Core J2EE Patterns: Best Practices and Design Strategies*، الطبعة الثانية، Prentice Hall، 2003.
- Oracle، «Core J2EE Patterns: Session Facade». <https://www.oracle.com/java/technologies/session-facade.html>
- Jim Waldo وGeoff Wyant وAnn Wollrath وSam Kendall، «A Note on Distributed Computing»، Sun Microsystems Laboratories، التقرير الفني SMLI TR-94-29، 1994.
- Microsoft، «Chatty I/O antipattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Martin Fowler، «Data Transfer Object»، فهرس PoEAA. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- ويكيبيديا، «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
