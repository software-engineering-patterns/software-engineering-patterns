---
title: الكائن المزيّف
slug: الكائن-المزيّف
category: testing
kind: pattern
summary: استبدل اعتمادية ثقيلة في الاختبارات بتنفيذ عامل صغير للواجهة نفسها، مثل مستودع في الذاكرة، يتصرف باتساق دون كلفة الشيء الحقيقي أو آثاره الجانبية.
aliases:
  - الكائن المزيّف
  - المزيف
  - المزيف في الذاكرة
  - Fake Object
  - Fake
  - In-memory fake
tags:
  - test-doubles
  - unit-testing
  - xunit-patterns
  - test-isolation
related:
  - بديل-الاختبار
  - بديل-الاختبار-الثابت
  - الكائن-الوهمي
  - جاسوس-الاختبار
  - الكائن-الصوري
  - المستودع
  - الاختبار-المحكم-الإغلاق
  - محاكاة-الخدمات
---
# الكائن المزيّف

## ملخص

الكائن المزيف تنفيذ حقيقي عامل لواجهة اعتمادية يسلك طريقًا مختصرًا لا تستطيع النسخة الإنتاجية سلوكه: يحفظ البيانات في خريطة بدلًا من قاعدة بيانات، ويرسل «البريد» إلى مصفوفة، أو يقرأ الوقت من متغير بدلًا من ساعة النظام. يتحدث الكود قيد الاختبار إليه تمامًا كما سيتحدث إلى الشيء الحقيقي، ويجيب المزيف باتساق، فتعود القيمة المكتوبة في استدعاء في الاستدعاء التالي. فتحصل على اختبارات سريعة وحتمية لا تزال تمرّن تسلسلات سلوك واقعية.

## أسماء أخرى

المزيف (Fake)، والمزيف في الذاكرة (in-memory fake). ويفهرسه Gerard Meszaros نوعًا من الأنواع الخمسة لـ[بدائل الاختبار](https://en.wikipedia.org/wiki/Test_double)، بجانب [الكائن الصوري](../الكائن-الصوري/)، و[بديل الاختبار الثابت](../بديل-الاختبار-الثابت/)، و[جاسوس الاختبار](../جاسوس-الاختبار/)، و[الكائن الوهمي](../الكائن-الوهمي/). وكثيرًا ما تُسمى المزيفات المحددة بما تستبدله: قاعدة بيانات مزيفة، وقاعدة بيانات في الذاكرة، وخدمة ويب مزيفة، وساعة مزيفة.

## الغرض

ترك الاختبارات تمرّن النظام قيد الاختبار (SUT) مقابل اعتمادية تتصرف كالحقيقية، دون بطء التنفيذ الحقيقي، أو كلفته، أو عدم حتميته، أو آثاره الجانبية.

## المشكلة

خذ خدمة طلبات. يحجز تقديم الطلب مخزونًا، ويحفظ الطلب، ويتيح لاحقًا للعميل إلغاءه، ما يحرر الحجز. وتمر كل واحدة من تلك الخطوات عبر `OrderRepository` مدعوم بـPostgreSQL و`InventoryGateway` يستدعي واجهة مستودع برمجية.

تستطيع اختبار هذا مقابل قاعدة البيانات الحقيقية، لكن حينها يحتاج كل اختبار خادمًا عاملًا، وترحيلات مخطط، وتنظيفًا، وتستغرق المجموعة دقائق. وتستطيع استبدال المستودع بعقب يعيد قيمًا معلبة، لكن لاختبار الإلغاء مشكلة: يحتاج إيجاد الطلب الذي حفظته خطوة «تقديم الطلب» للتو، بالحالة التي ضبطتها تلك الخطوة. والعقب المضبوط بـ`findById.mockResolvedValue(someOrder)` يعيد ما أخبرته به، بغض النظر عما كتبه النظام قيد الاختبار. فيرمّز الاختبار الآن تخمين مؤلفه عن كتابات النظام قيد الاختبار بدلًا من كتاباته الفعلية، وتمر علة تنسى فيها الخدمة حفظ تغيير الحالة بسلام.

تزيد أطر المحاكاة هذا سوءًا مع نمو السيناريو. ينتهي اختبار «قدّم، ثم اشحن جزئيًا، ثم ألغِ الباقي» بدزينة أسطر `when(...).thenReturn(...)` تعكس التنفيذ خطوة بخطوة. أعد هيكلة الخدمة لتستدعي `save` مرة بدلًا من مرتين فيفشل الاختبار رغم أن السلوك مطابق. تلك رائحة [الاختبار الهش](../الاختبار-الهش/)، وتأتي من مطالبة بديل مكتوب السيناريو بلعب دور ذي حالة.

## السياق والقوى المؤثرة

- **الاعتماديات الحقيقية بطيئة أو غير متاحة.** تضيف قواعد البيانات، ووسطاء الرسائل، وبوابات الدفع، والواجهات البرمجية لأطراف ثالثة ثواني لكل اختبار، أو تحتاج اعتمادات، أو تكلف مالًا لكل استدعاء.
- **الاعتماديات الحقيقية غير حتمية.** تتقدم الساعات، والمعرّفات عشوائية، والشبكات تُسقط الحزم.
- **يجري النظام قيد الاختبار محادثة مع الاعتمادية.** يكتب، ويقرأ مجددًا، ويحدّث، ويستعلم. ويجب أن تعود القيم التي مررها سابقًا لاحقًا.
- **تقرن البدائل المكتوبة السيناريو الاختبارات بتسلسلات الاستدعاءات.** كل قيمة معادة ذات عقب تصريح عن كيفية تنفيذ النظام قيد الاختبار.
- **المزيف كود، والكود قد يكون خاطئًا.** إن تصرف المزيف بشكل مختلف عن الشيء الحقيقي، تنجح الاختبارات ويفشل الإنتاج.
- **يجب أن يصونه أحد.** ينمو المزيف مع الواجهة التي ينفذها.

## الحل

اكتب تنفيذًا خفيفًا لواجهة الاعتمادية يقدم السلوك المرصود نفسه للعمليات التي يستخدمها كودك، مع إسقاط الصفات التي لا تحتاجها الاختبارات: الديمومة، وقابلية التوسع، والأمان، والنقل الشبكي. وثبّته في النظام قيد الاختبار عبر الدرز نفسه الذي يستخدمه التنفيذ الحقيقي، عادةً [حقن التبعيات](../حقن-التبعيات/) عبر المُنشئ.

خلافًا للعقب أو المحاكي، لا يُضبط المزيف لكل اختبار باستدعاءات متوقعة أو قيم معادة. تضع الاختبارات المزيف في حالة بداية (كثيرًا عبر «باب خلفي» للاختبار فقط مثل دالة `seed`)، وتشغّل النظام قيد الاختبار، ثم تفحص إما نتائج النظام قيد الاختبار أو حالة المزيف الناتجة.

المشاركون:

- **النظام قيد الاختبار**: الكود قيد الاختبار، مثل `OrderService`.
- **المكوّن المعتمد عليه (DOC)**: الواجهة التي يحتاجها النظام قيد الاختبار، مثل `OrderRepository`.
- **التنفيذ الحقيقي**: صنف الإنتاج، مثل `PostgresOrderRepository`.
- **الكائن المزيف**: التنفيذ الخفيف للواجهة نفسها، مثل `InMemoryOrderRepository`.
- **اختبارات العقد**: مجموعة اختبارات مشتركة واحدة تعمل مقابل التنفيذ الحقيقي والمزيف كليهما، تبقي المزيف صادقًا.

## البنية

```mermaid
classDiagram
    class OrderService {
        +placeOrder(cmd)
        +cancelOrder(id)
    }
    class OrderRepository {
        <<interface>>
        +save(order)
        +findById(id)
    }
    class PostgresOrderRepository {
        +save(order)
        +findById(id)
    }
    class InMemoryOrderRepository {
        -orders: Map
        +save(order)
        +findById(id)
        +seed(orders)
    }
    OrderService --> OrderRepository
    OrderRepository <|.. PostgresOrderRepository
    OrderRepository <|.. InMemoryOrderRepository
```

لا تعتمد `OrderService` إلا على واجهة `OrderRepository`. يمرر ربط الإنتاج `PostgresOrderRepository`؛ وتمرر الاختبارات `InMemoryOrderRepository`. ودالة `seed` في المزيف ليست جزءًا من الواجهة، فلا يستطيع كود الإنتاج استدعاءها؛ وتوجد فقط لتدع الاختبارات ترتب الحالة بسرعة. وتمرّن مجموعة عقد مشتركة التنفيذين كليهما حتى يبقى سلوكهما المرصود متطابقًا.

## مثال

أنواع النطاق والواجهة التي تعتمد عليها الخدمة:

```typescript
export type OrderStatus = "placed" | "canceled";

export interface Order {
  readonly id: string;
  readonly customerId: string;
  readonly lines: ReadonlyArray<{ sku: string; quantity: number }>;
  readonly status: OrderStatus;
  readonly placedAt: Date;
}

export interface OrderRepository {
  save(order: Order): Promise<void>;
  findById(id: string): Promise<Order | undefined>;
  findOpenByCustomer(customerId: string): Promise<Order[]>;
}

export interface Clock {
  now(): Date;
}
```

المستودع المزيف. ينسخ الكائنات عند الدخول والخروج حتى لا تنجح الاختبارات عرضًا عبر المراجع المشتركة، وهي طريقة كلاسيكية تجعل المزيفات أكثر تسامحًا من قاعدة بيانات.

```typescript
export class InMemoryOrderRepository implements OrderRepository {
  private readonly orders = new Map<string, Order>();

  async save(order: Order): Promise<void> {
    this.orders.set(order.id, structuredClone(order));
  }

  async findById(id: string): Promise<Order | undefined> {
    const found = this.orders.get(id);
    return found ? structuredClone(found) : undefined;
  }

  async findOpenByCustomer(customerId: string): Promise<Order[]> {
    return [...this.orders.values()]
      .filter((o) => o.customerId === customerId && o.status === "placed")
      .sort((a, b) => a.placedAt.getTime() - b.placedAt.getTime())
      .map((o) => structuredClone(o));
  }

  // Test-only back door: arrange state without going through the SUT.
  seed(...orders: Order[]): void {
    for (const order of orders) this.orders.set(order.id, structuredClone(order));
  }
}

export class FakeClock implements Clock {
  constructor(private current: Date) {}
  now(): Date {
    return new Date(this.current);
  }
  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }
}
```

تفرض الخدمة قيد الاختبار قاعدة أعمال: لا يمكن إلغاء طلب إلا خلال 30 دقيقة من تقديمه.

```typescript
export class CancellationWindowClosedError extends Error {
  constructor(orderId: string) {
    super(`Order ${orderId} can no longer be canceled`);
    this.name = "CancellationWindowClosedError";
  }
}

const CANCELLATION_WINDOW_MS = 30 * 60 * 1000;

export class OrderService {
  constructor(
    private readonly orders: OrderRepository,
    private readonly clock: Clock,
    private readonly newId: () => string = () => crypto.randomUUID(),
  ) {}

  async placeOrder(customerId: string, lines: Order["lines"]): Promise<Order> {
    const order: Order = { id: this.newId(), customerId, lines, status: "placed", placedAt: this.clock.now() };
    await this.orders.save(order);
    return order;
  }

  async cancelOrder(orderId: string): Promise<void> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    if (this.clock.now().getTime() - order.placedAt.getTime() > CANCELLATION_WINDOW_MS) {
      throw new CancellationWindowClosedError(orderId);
    }
    await this.orders.save({ ...order, status: "canceled" });
  }
}
```

تستخدم الاختبارات مشغّل الاختبارات المدمج في Node. لاحظ أن لا شيء هنا يكتب سيناريو لـ`findById`: تكتب الخدمة طلبًا، ويعيد المزيف بالضبط ما كُتب.

```typescript
import { test, beforeEach } from "node:test";
import assert from "node:assert/strict";

let repo: InMemoryOrderRepository;
let clock: FakeClock;
let service: OrderService;

beforeEach(() => {
  repo = new InMemoryOrderRepository();
  clock = new FakeClock(new Date("2026-03-02T10:00:00Z"));
  service = new OrderService(repo, clock);
});

test("a customer can cancel an order within the window", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 2 }]);
  clock.advance(10 * 60 * 1000);

  await service.cancelOrder(order.id);

  assert.equal((await repo.findById(order.id))?.status, "canceled");
  assert.deepEqual(await repo.findOpenByCustomer("cus_42"), []);
});

test("cancellation is refused after 30 minutes", async () => {
  const order = await service.placeOrder("cus_42", [{ sku: "MUG-01", quantity: 1 }]);
  clock.advance(31 * 60 * 1000);

  await assert.rejects(service.cancelOrder(order.id), CancellationWindowClosedError);
  assert.equal((await repo.findById(order.id))?.status, "placed");
});
```

أخيرًا، مجموعة العقد التي تبقي المزيف صادقًا. تعمل الدالة نفسها مقابل المزيف في كل بناء ومقابل مستودع PostgreSQL في مرحلة تكامل أبطأ.

```typescript
export function orderRepositoryContract(name: string, makeRepo: () => Promise<OrderRepository>): void {
  test(`${name}: findOpenByCustomer excludes canceled orders and sorts by placement`, async () => {
    const repo = await makeRepo();
    const base = { customerId: "cus_7", lines: [{ sku: "TEA-02", quantity: 1 }] };
    await repo.save({ ...base, id: "o2", status: "placed", placedAt: new Date("2026-01-02T00:00:00Z") });
    await repo.save({ ...base, id: "o1", status: "placed", placedAt: new Date("2026-01-01T00:00:00Z") });
    await repo.save({ ...base, id: "o3", status: "canceled", placedAt: new Date("2026-01-03T00:00:00Z") });

    const open = await repo.findOpenByCustomer("cus_7");
    assert.deepEqual(open.map((o) => o.id), ["o1", "o2"]);
  });
}

orderRepositoryContract("InMemoryOrderRepository", async () => new InMemoryOrderRepository());
// In the integration suite:
// orderRepositoryContract("PostgresOrderRepository", () => makePostgresRepoWithCleanSchema());
```

## متى تستخدمه

- الاعتمادية بطيئة، أو مكلفة، أو متقلبة، أو غير متاحة في بيئة الاختبار: قاعدة بيانات، أو بوابة دفع، أو حاوية تخزين سحابية، أو مزود بريد.
- يجري النظام قيد الاختبار محادثة متعددة الخطوات مع الاعتمادية، حيث يجب قراءة القيم المكتوبة سابقًا لاحقًا.
- تجد نفسك تكتب سلاسل طويلة من القيم المعادة ذات العقب تعكس التنفيذ.
- تستخدم اختبارات كثيرة عبر قاعدة الكود الاعتمادية نفسها، فيسدد مزيف واحد جيد البناء كلفته مرات كثيرة.
- تحتاج تحكمًا حتميًا في الوقت، أو العشوائية، أو توليد المعرّفات (الساعات المزيفة ومولّدات المعرّفات المزيفة من أثمن المزيفات على الإطلاق).
- تريد تشغيل التطبيق محليًا أو في العروض التوضيحية دون خدمات خارجية.

## متى لا تستخدمه

- لا يحتاج الاختبار إلا إجابة معلبة لاستعلام واحد. [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/) أرخص ويصرّح بنيته بوضوح أكبر.
- غرض الاختبار فحص أن استدعاءً محددًا أُجري، مثل «نُشر حدث تدقيق». استخدم [جاسوس الاختبار](../جاسوس-الاختبار/) أو [الكائن الوهمي](../الكائن-الوهمي/).
- لا يستخدم المسار قيد الاختبار الاعتمادية فعلًا أبدًا. مرر [الكائن الصوري](../الكائن-الصوري/).
- السلوك الذي تحتاج التحقق منه يعيش في الاعتمادية الحقيقية نفسها: دلالات استعلامات SQL، وعزل المعاملات، وقيود التفرد، وترتيب البحث النصي الكامل. اختبر مقابل الشيء الحقيقي، مثلًا في حاوية.
- كتابة مزيف أمين أصعب من تشغيل الشيء الحقيقي. كثيرًا ما تكون قاعدة بيانات حقيقية خفيفة في حاوية أبسط من إعادة تنفيذ لغة استعلام.
- الواجهة ضخمة والكود يستخدم شريحة صغيرة جدًا منها. ضيّق الواجهة أولًا (محوّل تملكه)، ثم زيّف ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| سريع وحتمي: تعمل الاختبارات في أجزاء من الثانية دون شبكة | قد ينجرف المزيف عن السلوك الحقيقي، فينتج ثقة زائفة |
| يدعم سيناريوهات واقعية ذات حالة دون كتابة سيناريو لكل اختبار | يكلف جهدًا هندسيًا حقيقيًا للبناء والصيانة |
| تؤكد الاختبارات على النتائج، فتنجو من إعادة هيكلة تسلسلات الاستدعاءات | يخفي السلوك الذي لا يمثله المزيف (القيود، والعزل، والكمون) |
| يخدم مزيف واحد مئات الاختبارات والتطوير المحلي | قد تخفي علة في المزيف علة في النظام قيد الاختبار |
| يشجع واجهة نظيفة حول الاعتمادية | يغري بإضافة ميزات للاختبار فقط تتسرب إلى الواجهة |

التوتر المحوري بين الأمانة والكلفة. يستحق المزيف مكانه بكونه أرخص من الاعتمادية الحقيقية، ولا يبقى جديرًا بالثقة إلا ما دام يتصرف كالاعتمادية الحقيقية. احسم ذلك بتزييف واجهة ضيقة تملكها بدلًا من واجهة مورّد مترامية، وبتشغيل مجموعة اختبارات عقد مشتركة مقابل المزيف والتنفيذ الحقيقي كليهما، وبإبقاء مجموعة صغيرة من اختبارات التكامل تستخدم الشيء الحقيقي للسلوك الذي يتخطاه المزيف عمدًا.

## ملاحظات التنفيذ

- **امتلك الواجهة التي تزيفها.** زيّف `OrderRepository` الخاص بك، لا مشغّل قاعدة البيانات. فتزييف مشغّل أو ORM يجرّك إلى إعادة تنفيذ SQL.
- **انسخ عند الدخول والخروج.** المزيفات في الذاكرة التي تعيد مرجع الكائن نفسه تدع الاختبار ينجح حين يعدّل النظام قيد الاختبار كيانًا وينسى حفظه. والتخزين الحقيقي كان سيفقد ذلك التغيير.
- **مثّل الإخفاقات المهمة.** إن رمى المستودع الحقيقي استثناءً عند مفتاح مكرر، فينبغي أن يرمي المزيف أيضًا. وفكّر في مفتاح لجعل المزيف يفشل عند الطلب حتى تكون مسارات الخطأ قابلة للاختبار.
- **أبقِ الأبواب الخلفية خارج الواجهة.** تنتمي دوال مثل `seed` و`clear` إلى صنف المزيف فقط.
- **اشحن المزيفات بجانب التنفيذ الحقيقي.** حين ينشر الفريق الذي يملك مكتبة عميل مزيفها أيضًا، يكون المزيف أرجح بكثير أن يبقى صحيحًا. ويحاجّ كتاب Google عن الاختبار لصالح هذا بالضبط.
- **المتغيرات.** يسمّي Meszaros قواعد البيانات المزيفة، وقواعد البيانات في الذاكرة، وخدمات الويب المزيفة، وطبقات الخدمات المزيفة. وتقع الوكلاء المسجِّلة التي تلتقط الاستجابات الحقيقية لإعادة تشغيلها («المزيف ذاتي التهيئة» لدى Martin Fowler) بين المزيف و[محاكاة الخدمات](../محاكاة-الخدمات/).
- **لا تخلط «المزيف» بـ«أي بديل».** تسمي بعض المكتبات كل بديل مزيفًا. وفي هذا الفهرس، للمزيف سلوك عامل؛ وللعقب إجابات معلبة.

## استخدامات معروفة

- كثيرًا ما تشغّل مشاريع Spring Boot اختبارات المستودعات مقابل قاعدة بيانات H2 مضمنة بدلًا من قاعدة بيانات الإنتاج، وهو مزيف على مستوى قاعدة البيانات؛ وتفضّل الإرشادات الحديثة على نحو متزايد الحاويات للسلوك الخاص بقاعدة البيانات.
- توفر حزمة `net/http/httptest` في مكتبة Go القياسية خادم HTTP داخل العملية تستخدمه الاختبارات خدمة ويب مزيفة.
- تحاكي أداة LocalStack كثيرًا من الواجهات البرمجية لـAmazon Web Services محليًا للتطوير والاختبار.
- يوثّق Entity Framework Core من Microsoft مزودًا في الذاكرة للاختبار ويحذر صراحة من اختلافاته عن قاعدة بيانات علائقية.
- تستبدل مزيفات السفر عبر الزمن مثل المؤقتات المزيفة في Sinon والمؤقتات المزيفة في Jest وVitest ساعة النظام.

## أنماط ذات صلة

- [بديل الاختبار](../بديل-الاختبار/): المصطلح المظلة؛ والمزيف نوع البديل ذو السلوك العامل.
- [بديل الاختبار الثابت](../بديل-الاختبار-الثابت/): يعيد مدخلات غير مباشرة معلبة مضبوطة لكل اختبار؛ ويحسب المزيف الإجابات من حالته الخاصة.
- [الكائن الوهمي](../الكائن-الوهمي/): يتحقق من الاستدعاءات المتوقعة؛ ولا يتحقق المزيف من أي شيء.
- [جاسوس الاختبار](../جاسوس-الاختبار/): يسجل الاستدعاءات لتأكيدات لاحقة؛ ويستطيع المزيف تسجيل الحالة أيضًا، لكن غرضه أن يتصرف، لا أن يرصد.
- [الكائن الصوري](../الكائن-الصوري/): يملأ معاملًا لا يُستخدم أبدًا؛ ويُستخدم المزيف بكثافة.
- [المستودع](../المستودع/): أشيع واجهة للتزييف؛ والمستودع في الذاكرة المثال القياسي.
- [الاختبار المحكم الإغلاق](../الاختبار-المحكم-الإغلاق/): المزيفات أداة رئيسية لإزالة الاعتماديات الخارجية من اختبار.
- [محاكاة الخدمات](../محاكاة-الخدمات/): قريب أثقل خارج العملية يحاكي خدمات شبكة كاملة.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. مصدر اسم النمط وتصنيف بدائل الاختبار. <https://www.informit.com/store/xunit-test-patterns-refactoring-test-code-9780131495050>
- Gerard Meszaros، «Fake Object»، xunitpatterns.com. <http://xunitpatterns.com/Fake%20Object.html>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler، «TestDouble»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
- Martin Fowler، «InMemoryTestDatabase»، martinfowler.com. <https://martinfowler.com/bliki/InMemoryTestDatabase.html>
- Martin Fowler، «SelfInitializingFake»، martinfowler.com. <https://martinfowler.com/bliki/SelfInitializingFake.html>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 13، «Test Doubles». <https://abseil.io/resources/swe-book/html/ch13.html>
- Google Testing Blog، «Testing on the Toilet: Know Your Test Doubles»، 2013. <https://testing.googleblog.com/2013/07/testing-on-toilet-know-your-test-doubles.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. <http://www.growing-object-oriented-software.com/>
