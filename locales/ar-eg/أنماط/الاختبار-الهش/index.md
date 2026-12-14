---
title: الاختبار الهش
slug: الاختبار-الهش
category: anti-patterns
kind: anti-pattern
summary: اختبار ينكسر حين يتغير الكود بطرق لا تؤثر في السلوك الذي يُقصد فحصه، لأنه مقترن بالبنية، أو البيانات، أو السياق بدلًا من النتائج.
aliases:
  - الاختبار الهش
  - الاختبار القصِف
  - الاختبار المفرط في التحديد
  - Fragile Test
  - Brittle Test
  - Overspecified Test
tags:
  - testing
  - test-design
  - coupling
  - refactoring
related:
  - الاختبار-المتقلب
  - مخروط-الآيس-كريم
  - الكائن-الوهمي
  - الكائن-المزيّف
  - كائن-الصفحة
  - باني-بيانات-الاختبار
  - التأكيد-المخصص
  - التجهيزة-المشتركة
---
# الاختبار الهش

## ملخص

يفشل الاختبار الهش حين تغيّر النظام قيد الاختبار بطريقة ينبغي ألا تهمه. تعيد تسمية طريقة خاصة، أو تجمّع استدعاءين لقاعدة البيانات في واحد، أو تضيف حقلًا إلى سجل، أو تعيد صياغة رسالة سجل، فتصبح دزينة اختبارات حمراء رغم أن كل سلوك مرئي للمستخدم لم يتغير. فالاختبارات تفحص كيف يؤدي الكود عمله بدلًا من ماهية العمل، فتعاقب إعادة الهيكلة بدلًا من حمايتها.

## أسماء أخرى

الاختبار القصِف، والاختبار المفرط في التحديد. ويصنّف Gerard Meszaros الاختبار الهش رائحةَ اختبار في *xUnit Test Patterns* (2007). ويصوغ Vladimir Khorikov، في *Unit Testing Principles, Practices, and Patterns* (2020)، الصفة المعاكسة بأنها «مقاومة إعادة الهيكلة»، إحدى ركائزه الأربع لاختبار الوحدة الجيد، ويسمي الإخفاقات التي تنتجها الاختبارات الهشة «إيجابيات كاذبة».

الهش ليس مثل [الاختبار المتقلب](../الاختبار-المتقلب/). الاختبار المتقلب يعطي نتائج مختلفة على الكود نفسه. والاختبار الهش يعطي النتيجة الخاطئة نفسها في كل مرة، لكن فقط بعد تغيير كان ينبغي أن يكون غير ضار. وكلاهما يُضعف الثقة، ويحتاجان علاجين مختلفين.

## الأعراض

- **تكسر إعادة الهيكلة الاختبارات.** إعادة هيكلة خالصة لا تغيّر أي سلوك تتركك تعدّل ملفات الاختبار ساعة.
- **تفشل اختبارات كثيرة لسبب واحد.** تغيير توقيع مُنشئ، أو عمود قاعدة بيانات، أو محدد CSS (أوراق الأنماط المتتالية)، أو تجهيزة مشتركة يُفشل 30 اختبارًا دفعة واحدة.
- **فروق الاختبار تعكس فروق الإنتاج.** كل طلب سحب يغيّر `OrderService` يغيّر أيضًا `OrderService.test.ts` سطرًا بسطر، حتى حين لا يتغير سلوك.
- **التحقق من الكائنات الوهمية في كل مكان.** تؤكد الاختبارات أن المتعاون A استُدعي مرة واحدة بهذه المعاملات بالضبط، ثم استُدعي B، ثم C، بما فيهم متعاونون داخليون ليسوا من شأن أحد آخر.
- **مقارنات النصوص واللقطات لكائنات كاملة.** يقارن اختبار نص JSON كبيرًا أو لقطة كبيرة، وأي حقل جديد، أو مفتاح معاد ترتيبه، أو تغيير تنسيق يُفشله.
- **اختبار الطرق الخاصة.** تمد الاختبارات يدها إلى الداخل بالتحويلات، أو الانعكاس، أو صادرات «مرئية للاختبار».
- **«فقط حدّث اللقطة».** الاستجابة المعتادة لاختبار لقطة أحمر إعادة توليدها دون قراءة الفرق.

## الأسباب

يجمّع Meszaros الأسباب الجذرية في أربع «حساسيات»، إضافة إلى بضع عادات برمجة محددة:

- **حساسية الواجهة (Interface Sensitivity).** تستدعي الاختبارات أجزاء كثيرة من الواجهة مباشرة، فيكسرها أي تغيير في التوقيع. والاختبارات التي تقود واجهة عبر نقرات مسجلة أو محددات خام الحالة الكلاسيكية، ولهذا [مخروط الآيس كريم](../مخروط-الآيس-كريم/) مكلف جدًا صيانةً.
- **حساسية السلوك (Behavior Sensitivity).** تغيير سلوك واحد يكسر اختبارات كانت عن شيء آخر، لأن تلك الاختبارات استخدمت السلوك المتغير لإعداد تجهيزتها أو بلوغ هدفها بشكل غير مباشر.
- **حساسية البيانات (Data Sensitivity).** تعتمد الاختبارات على صفوف في [التجهيزة المشتركة](../التجهيزة-المشتركة/) أو قاعدة بيانات مبذورة. يضيف أحدهم منتجًا لاختباره الجديد فينكسر تأكيد «عدد المنتجات» لديك.
- **حساسية السياق (Context Sensitivity).** تعتمد الاختبارات على شيء خارج الكود: التاريخ، أو الإعداد المحلي، أو المنطقة الزمنية للآلة، أو علم ميزة.
- **البرمجيات المفرطة في التحديد (Overspecified Software).** استخدام كثيف لـ[الكائن الوهمي](../الكائن-الوهمي/) للتحقق من كل استدعاء صادر، بما فيها الاستدعاءات للمساعدات الداخلية. ويناقش «Mocks Aren't Stubs» لـFowler هذه الكلفة لأسلوب «أنصار الكائنات الوهمية»: تصبح الاختبارات مقترنة بالتنفيذ.
- **المساواة الحساسة (Sensitive Equality).** مقارنة الكائنات عبر شكلها النصي، فتكسر تغييرات التنسيق المساواة.
- **التجهيزة الهشة (Fragile Fixture).** تُعدَّل تجهيزة قياسية لتناسب اختبارًا جديدًا، فتنكسر الاختبارات الأخرى التي استخدمتها.

وتحت معظم هذه الشيء نفسه: الاختبار يعرف أكثر مما ينبغي. فهو يعتمد على تفاصيل تنفيذ كان الكود حرًا في تغييرها، ما يخرق [إخفاء المعلومات](https://en.wikipedia.org/wiki/Information_hiding) من جانب الاختبار.

## العواقب

- **تتوقف إعادة الهيكلة.** حين يكلف كل تنظيف ظهيرة من إصلاح الاختبارات، يكف الناس عن التنظيف. والاختبارات التي كان يُفترض أن تجعل التغيير آمنًا تجعله مكلفًا.
- **يدرّب الضجيج الناس على تعديل الاختبارات عميانًا.** إن كانت معظم الإخفاقات إنذارات كاذبة، تصبح العادة «اجعل الاختبار ينجح». وفي النهاية يُـ«صلَح» انحدار حقيقي بتغيير القيمة المتوقعة.
- **تُحذف الاختبارات.** تحذف الفرق تحت ضغط المواعيد أو تتخطى الاختبارات التي تنكسر أكثر، وهي كثيرًا التي تغطي أعقد كود.
- **كلفة صيانة عالية.** يلاحظ Meszaros أن الاختبارات الهشة ضارة خصوصًا في المشاريع التي تسلّم تدريجيًا، لأن الكود يتغير باستمرار ويجب أن تتغير الاختبارات معه.
- **ثقة منخفضة على أي حال.** رغم كل ذلك الجهد، قد تنجح مجموعة تتحقق من تسلسلات الاستدعاء بينما النتيجة الفعلية خاطئة، لأن أحدًا لم يفحص النتيجة.

## مثال

تسعّر خدمة طلبات البنود، وتحفظ الطلب، وتنشر حدثًا. وتحاكي اختباراتها كل متعاون وتتحقق من كل استدعاء.

```typescript
// order-service.ts
export interface OrderLine { sku: string; quantity: number }
export interface PlaceOrder { orderId: string; customerId: string; lines: OrderLine[] }
export interface SavedOrder { id: string; customerId: string; totalCents: number; status: "placed" }

export interface PricingClient { priceOf(sku: string): Promise<number> }
export interface OrderRepository { save(order: SavedOrder): Promise<void> }
export interface EventBus { publish(topic: string, payload: string): Promise<void> }

export class OrderService {
  constructor(
    private readonly pricing: PricingClient,
    private readonly orders: OrderRepository,
    private readonly bus: EventBus,
  ) {}

  async place(cmd: PlaceOrder): Promise<SavedOrder> {
    let totalCents = 0;
    for (const line of cmd.lines) {
      totalCents += (await this.pricing.priceOf(line.sku)) * line.quantity;
    }
    const order: SavedOrder = { id: cmd.orderId, customerId: cmd.customerId, totalCents, status: "placed" };
    await this.orders.save(order);
    await this.bus.publish("orders", JSON.stringify({ type: "OrderPlaced", orderId: order.id, totalCents }));
    return order;
  }
}
```

```typescript
// order-service.test.ts
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import { OrderService } from "./order-service.js";

test("place order", async () => {
  const priceOf = mock.fn(async (sku: string) => (sku === "MUG-01" ? 1_500 : 4_000));
  const save = mock.fn(async () => {});
  const publish = mock.fn(async () => {});
  const service = new OrderService({ priceOf }, { save }, { publish });

  await service.place({ orderId: "o-1", customerId: "c-9", lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] });

  assert.equal(priceOf.mock.callCount(), 2);
  assert.deepEqual(priceOf.mock.calls.map((c) => c.arguments), [["MUG-01"], ["KETTLE-04"]]);
  assert.deepEqual(save.mock.calls[0].arguments, [{ id: "o-1", customerId: "c-9", totalCents: 7_000, status: "placed" }]);
  assert.deepEqual(publish.mock.calls[0].arguments, ["orders", '{"type":"OrderPlaced","orderId":"o-1","totalCents":7000}']);
});
```

الآن تصل ثلاثة تغييرات معقولة، لا يغيّر أيٌّ منها ما يراه العميل:

1. يضيف فريق التسعير `priceAll(skus)` لتقليل رحلات الذهاب والإياب الشبكية. والتحول إليها يكسر تأكيدات عدد الاستدعاءات وترتيبها.
2. يكتسب سجل الطلب حقل `currency`. فتنكسر مقارنة معامل `save` الدقيقة.
3. تضيف حمولة الحدث `customerId` لمشترك جديد، أو يعيد أحدهم ترتيب المفاتيح. فتنكسر مقارنة النص.

كل إخفاق إيجابي كاذب. وفي الأثناء، الشيء الوحيد المهم (طلب من كوبين وغلاية واحدة يكلف 70.00 دولارًا ويُسجَّل مقدَّمًا) لا يُفحص إلا بشكل غير مباشر، مدفونًا في مقارنة بنيوية.

## الحل بعد إعادة الهيكلة

اختبر السلوك القابل للملاحظة عبر الواجهة العامة، وتحقق فقط من النتائج والتفاعلات التي هي جزء من العقد. وتحديدًا:

- استخدم [الكائن المزيّف](../الكائن-المزيّف/) (تنفيذ عامل في الذاكرة) للمتعاونين الذين تملكهم، وأكّد على الحالة التي ينتهون إليها، بدلًا من التحقق من الاستدعاءات.
- احتفظ بفحوص التفاعل للرسائل التي تغادر نظامك ويعتمد عليها أحد آخر، مثل الحدث المنشور. وحتى حينها، افحص المعنى (النوع، والحقول المفتاحية)، لا البايتات الدقيقة.
- ابنِ المدخلات بـ[باني بيانات الاختبار](../باني-بيانات-الاختبار/) حتى يغيّر حقل مطلوب جديد بانيًا واحدًا، لا خمسين اختبارًا.
- غلّف المقارنات ذات المعنى في [التأكيد المخصص](../التأكيد-المخصص/) حتى يعيش تعريف «المكافئ» في مكان واحد.

```typescript
// order-service.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { OrderService, type EventBus, type OrderRepository, type PlaceOrder, type PricingClient, type SavedOrder } from "./order-service.js";

class InMemoryOrders implements OrderRepository {
  readonly byId = new Map<string, SavedOrder>();
  async save(order: SavedOrder): Promise<void> { this.byId.set(order.id, order); }
}

class PriceList implements PricingClient {
  constructor(private readonly cents: Record<string, number>) {}
  async priceOf(sku: string): Promise<number> {
    const price = this.cents[sku];
    if (price === undefined) throw new Error(`Unknown SKU ${sku}`);
    return price;
  }
}

class RecordingBus implements EventBus {
  readonly events: Array<{ topic: string; body: Record<string, unknown> }> = [];
  async publish(topic: string, payload: string): Promise<void> {
    this.events.push({ topic, body: JSON.parse(payload) as Record<string, unknown> });
  }
}

const anOrder = (overrides: Partial<PlaceOrder> = {}): PlaceOrder => ({
  orderId: "o-1",
  customerId: "c-9",
  lines: [{ sku: "MUG-01", quantity: 1 }],
  ...overrides,
});

function assertPublished(bus: RecordingBus, type: string, fields: Record<string, unknown>): void {
  const match = bus.events.find((e) => e.body.type === type);
  assert.ok(match, `expected a ${type} event`);
  for (const [k, v] of Object.entries(fields)) assert.equal(match.body[k], v, `${type}.${k}`);
}

function setup() {
  const orders = new InMemoryOrders();
  const bus = new RecordingBus();
  const service = new OrderService(new PriceList({ "MUG-01": 1_500, "KETTLE-04": 4_000 }), orders, bus);
  return { orders, bus, service };
}

test("an order is priced and recorded as placed", async () => {
  const { orders, service } = setup();
  await service.place(anOrder({ lines: [{ sku: "MUG-01", quantity: 2 }, { sku: "KETTLE-04", quantity: 1 }] }));

  const saved = orders.byId.get("o-1");
  assert.equal(saved?.totalCents, 7_000);
  assert.equal(saved?.status, "placed");
});

test("placing an order announces it to other services", async () => {
  const { bus, service } = setup();
  await service.place(anOrder({ orderId: "o-2" }));
  assertPublished(bus, "OrderPlaced", { orderId: "o-2", totalCents: 1_500 });
});
```

أعِد تطبيق التغييرات الثلاثة. التحول إلى `priceAll` يعني إضافة طريقة واحدة إلى `PriceList`؛ ولا يتغير أي تأكيد. وحقل `currency` جديد تتجاهله الاختبارات التي لا تهتم به، وإن أصبح مطلوبًا في الأمر، فلا يتغير إلا `anOrder`. وإضافة `customerId` إلى الحدث أو إعادة ترتيب مفاتيحه لا تغيّر شيئًا. ومع ذلك، ما زال خطأ حقيقي، مثل الضرب بالكمية الخاطئة أو نسيان النشر، يُفشل اختبارًا برسالة واضحة.

ينطبق التفكير نفسه على مستويات أخرى. لاختبارات الواجهة، يضع [كائن الصفحة](../كائن-الصفحة/) المحددات في مكان واحد ويتيح للاختبارات التحدث بلغة المستخدم («أضف إلى السلة»)، والمحددات القائمة على الأدوار أو اللافتات تنجو من تغييرات الترميز أفضل من مسارات CSS. ولاختبارات اللقطات، أبقِ اللقطات صغيرة ومركزة، وراجع كل فرق لقطة كما تراجع الكود. ولحساسية البيانات، أعطِ كل اختبار بياناته الخاصة بدلًا من الاعتماد على صفوف بذرة مشتركة.

## متى تستخدمه

بعض الاقتران بالتفاصيل هو مغزى الاختبار، وحينها تكون «الهشاشة» ميزة:

- **العقود المنشورة وصيغ النقل.** إن كانت فرق أخرى تحلل JSON الخاص بك، فاختبار يثبّت المخطط أو أسماء الحقول بالضبط ينبغي أن ينكسر حين تغيّرها. وهذا غرض اختبارات العقود.
- **البروتوكولات حيث التفاعل هو السلوك.** حين تكون النتيجة التي تهمك «يُرسل طلب خصم واحد بالضبط» أو «تحدث إعادة المحاولة بعد تحرير القفل»، يكون التحقق من التفاعل بكائن وهمي الفحص الصحيح.
- **اختبارات النسخة الذهبية أثناء إعادة الكتابة.** يثبّت [اختبار الموافقة](../اختبار-الموافقة/) و[اختبار التوصيف](../اختبار-التوصيف/) عن عمد المخرجات الحالية بالتفصيل حتى يُلاحظ أي فرق. واقبل الهشاشة طوال عمر الترحيل، ثم استبدل بها اختبارات مركزة.
- **مخرجات الأمن والامتثال.** قد تكون الصيغ الدقيقة لسجلات التدقيق أو التقارير التنظيمية مطلوبة قانونيًا، فتكون الفحوص على مستوى البايت مناسبة.

## متى لا تستخدمه

- **حين تتحقق الاختبارات من الاستدعاءات للمتعاونين الداخليين.** الأصناف التي تملكها وتستطيع إعادة هيكلتها بحرية ينبغي أن تُفحص بالنتيجة، لا بتسلسل الاستدعاء.
- **حين تكسر إعادة هيكلة بلا تغيير سلوك الاختبارات.** هذا تعريف الرائحة؛ أصلح الاختبارات جزءًا من إعادة الهيكلة.
- **حين تقارن الاختبارات كائنات كاملة نصوصًا أو لقطات كبيرة.** قارن الحقول المهمة، بتأكيد مخصص إن لزم.
- **حين تعتمد اختبارات كثيرة على تجهيزة مشتركة واحدة أو مجموعة بيانات بذرة.** أعطِ كل اختبار البيانات التي يحتاجها.
- **حين تستورد الاختبارات دوالًا خاصة أو تستخدم التحويلات لبلوغ الداخل.** اختبر عبر الواجهة العامة، أو استخرج المنطق إلى وحدة عامة خاصة به.

## أنماط ذات صلة

- [الاختبار المتقلب](../الاختبار-المتقلب/): إخفاقات غير حتمية على كود لم يتغير، بينما تفشل الاختبارات الهشة حتميًا بعد تغييرات غير ضارة.
- [مخروط الآيس كريم](../مخروط-الآيس-كريم/): مجموعة تهيمن عليها اختبارات الواجهة ذات حساسية واجهة عالية وهشة بالبناء.
- [الكائن الوهمي](../الكائن-الوهمي/): قوي للعقود الصادرة، والمصدر الرئيسي للاختبارات المفرطة في التحديد حين يُستخدم لكل شيء.
- [الكائن المزيّف](../الكائن-المزيّف/): تنفيذ عامل خفيف يتيح للاختبارات التأكيد على الحالة بدلًا من الاستدعاءات.
- [كائن الصفحة](../كائن-الصفحة/): يعزل بنية الواجهة حتى تنجو الاختبارات من تغييرات الترميز.
- [باني بيانات الاختبار](../باني-بيانات-الاختبار/): يمتص تغييرات المُنشئ والمخطط في مكان واحد.
- [التأكيد المخصص](../التأكيد-المخصص/): يعرّف «المكافئ» مرة، حتى لا تفرط الاختبارات في المقارنة.
- [التجهيزة المشتركة](../التجهيزة-المشتركة/): مصدر حساسية البيانات والتجهيزات الهشة.

## المراجع وقراءات إضافية

- Gerard Meszaros، *xUnit Test Patterns: Refactoring Test Code*، Addison-Wesley، 2007. رائحة Fragile Test وحساسياتها. <http://xunitpatterns.com/Fragile%20Test.html>
- Vladimir Khorikov، *Unit Testing Principles, Practices, and Patterns*، Manning، 2020. مقاومة إعادة الهيكلة ومتى تُستخدم الكائنات الوهمية. <https://www.manning.com/books/unit-testing>
- Martin Fowler، «Mocks Aren't Stubs»، martinfowler.com، 2007. <https://martinfowler.com/articles/mocksArentStubs.html>
- Steve Freeman وNat Pryce، *Growing Object-Oriented Software, Guided by Tests*، Addison-Wesley، 2009. إرشاد حول محاكاة الأدوار لا الكائنات، والإصغاء لألم الاختبارات.
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google: Lessons Learned from Programming Over Time*، O'Reilly، 2020. يناقش فصل اختبار الوحدة الاختبارات القصفة والاختبار عبر الواجهات البرمجية العامة. <https://abseil.io/resources/swe-book>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. تعتمد إعادة الهيكلة على اختبارات تفحص السلوك، لا البنية. <https://refactoring.com/>
- Ham Vocke، «The Practical Test Pyramid»، martinfowler.com، 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Martin Fowler، «Test Double»، martinfowler.com، 2006. <https://martinfowler.com/bliki/TestDouble.html>
