---
title: خدمة النطاق
slug: خدمة-النطاق
category: domain-driven-design
kind: pattern
summary: ضع عملية نطاق مهمة لا تنتمي طبيعيًا إلى أي كيان أو كائن قيمة في خدمة عديمة الحالة مسماة باللغة المشتركة.
aliases:
  - خدمة النطاق
  - الخدمة (في DDD)
  - Domain Service
  - Service (DDD)
tags:
  - domain-modeling
  - tactical-design
  - business-logic
related:
  - خدمة-التطبيق
  - التجميعة
  - الكيان
  - كائن-القيمة
  - نموذج-النطاق-الهزيل
  - طبقة-الخدمة
  - المواصفة
  - الاصطناع-الخالص
---
# خدمة النطاق

## ملخص

خدمة النطاق عملية عديمة الحالة في نموذج النطاق تعبّر عن مفهوم عمل لا ينتمي إلى أي [الكيان](../الكيان/) أو [كائن القيمة](../كائن-القيمة/) منفرد. تُسمى بفعل أو نشاط من [اللغة المشتركة](../اللغة-المشتركة/)، وتأخذ كائنات نطاق وتُرجعها، وتحتوي منطق عمل حقيقيًا. وتختلف عن [خدمة التطبيق](../خدمة-التطبيق/)، التي تنسق حالة استخدام ولا تحمل قواعد عمل.

## أسماء أخرى

الخدمة (Service)، في مفردات Evans الأصلية. ولأن كلمة «خدمة» محمّلة بمعانٍ كثيرة، تقول معظم الفرق «خدمة النطاق» لتمييزها عن خدمات التطبيق، وخدمات البنية التحتية، وخدمات الويب، والخدمات المصغرة.

## الغرض

إعطاء سلوك النطاق المهم الذي يمتد عبر عدة كائنات، أو لا يلائم أيًّا منها طبيعيًا، موطنًا صريحًا في النموذج، دون تشويه الكيانات بمسؤوليات لا ينبغي أن تحملها ودون تسريب المنطق إلى كود التطبيق.

## المشكلة

يشحن بائع تجزئة إلكتروني من أربعة مستودعات إقليمية. وحين يُوضع طلب، يجب أن يقرر النظام أي مستودع أو مستودعات تلبيه. تأتي القواعد من فريق العمليات: فضّل مستودعًا واحدًا يستطيع شحن كل شيء، لأن الشحنات المقسمة تكلف أكثر؛ ومن بينها، اختر الأقل كلفة شحن إلى منطقة العميل؛ وإن لم يستطع أيٌّ شحن كل شيء، قسّم الطلب، ملبيًا أكثر ما يمكن من المستودع الأرخص أولًا؛ ولا تخصص أبدًا مخزونًا محجوزًا لمستويات الأمان.

أين يذهب ذلك المنطق؟ جرّب الفريق ثلاثة أماكن، وبدا كلٌّ منها خاطئًا.

وضعوا أولًا `allocate()` على `Order`. لكن `Order` احتاج حينها وصولًا إلى مخزون كل مستودع وجدول كلف الشحن، ما جرّ مفاهيم المخزون واللوجستيات إلى نموذج الطلب وجعل تحميل طلب مستحيلًا دون تحميل نصف شبكة المستودعات.

ثم وضعوه على `Warehouse`. لكن التخصيص لا يتعلق بمستودع واحد؛ بل يقارنها كلها. وكانت دالة `Warehouse.allocate(order, otherWarehouses)` اعترافًا بأن الدالة لا تنتمي هناك.

وأخيرًا وضعوه في `PlaceOrderController`، بجانب تحليل HTTP، والمعاملة، وإرسال البريد. ونجح ذلك، حتى احتاجت مهمة إعادة التخصيص الدفعية وأداة خدمة العملاء القواعد نفسها ونسختاها. وبعد ستة أشهر اختلفت النسخ الثلاث بشأن مخزون الأمان.

قواعد التخصيص مفهوم نطاق حقيقي، يتحدث عنه فريق العمليات باستمرار. وهي ببساطة لا تنتمي إلى أي شيء منفرد.

## السياق والقوى المؤثرة

- **بعض عمليات النطاق أنشطة، لا أشياء.** «خصّص»، و«حوّل»، و«سعّر»، و«وجّه»، و«طابق» تصف عمليات تشمل عدة كائنات.
- **إجبار السلوك على كيان يشوّهه.** الكيان الذي يمد يده إلى كائنات غير مترابطة يفقد التماسك ويكسب اعتماديات.
- **المنطق خارج طبقة النطاق يتسرب ويتكرر.** تُنسخ القواعد في المتحكمات أو خدمات التطبيق بين نقاط الدخول وتتباعد.
- **يسهل الإفراط في استخدام الخدمات.** يمكن نقل كل دالة إلى خدمة، وهذا يقود مباشرة إلى [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/) حيث الكيانات أكياس بيانات.
- **ينبغي أن يكون منطق النطاق قابلًا للاختبار دون بنية تحتية.** القواعد المدفونة في كود يؤدي أيضًا الإدخال والإخراج بطيئة ومحرجة الاختبار.
- **ينبغي أن تكون اللغة مرئية.** إن كان للخبراء اسم للعملية، فينبغي أن يكون للنموذج اسم أيضًا.

## الحل

حين لا تكون عملية أو تحويل مهم في النطاق مسؤولية طبيعية لكيان أو كائن قيمة، أضف عملية إلى النموذج واجهةً مستقلة معلنة خدمةً. يصف Evans ثلاث خصائص لخدمة النطاق الجيدة:

1. ترتبط العملية بمفهوم نطاق ليس جزءًا طبيعيًا من كيان أو كائن قيمة.
2. تُعرَّف الواجهة بدلالة عناصر أخرى من نموذج النطاق.
3. العملية عديمة الحالة: يستطيع أي عميل استخدام أي نسخة، ولا تحفظ الخدمة حالة بين الاستدعاءات (قد تغيّر بالطبع حالة كائنات النطاق الممررة إليها أو تنتج كائنات جديدة).

سمِّ الخدمة وعمليتها بالنشاط، بلغة النطاق: `FulfillmentAllocator.allocate`، و`FundsTransfer.transfer`، و`PricingPolicy.priceFor`. واجعل معاملاتها ونتائجها كائنات نطاق، لا صفوف قاعدة بيانات أو طلبات HTTP.

يساعد وضع الأنواع الثلاثة من الخدمات بوضوح:

- **خدمة النطاق**: قواعد عمل تمتد عبر الكائنات. تعيش في طبقة النطاق. مثال: قواعد التخصيص.
- **[خدمة التطبيق](../خدمة-التطبيق/)**: تنسق حالة استخدام: تحمّل التجميعات عبر المستودعات، وتستدعي كائنات النطاق وخدمات النطاق، وتودع المعاملة، وتنشر الأحداث. ولا تحتوي قواعد عمل. مثال: `PlaceOrder`. و[طبقة الخدمة](../طبقة-الخدمة/) اسم Fowler لطبقة من مثل هذه الخدمات.
- **خدمة البنية التحتية**: قدرة تقنية مثل إرسال البريد أو استدعاء بوابة دفع. قد يعرّف النطاق واجهة لها، لكن التنفيذ يعيش خارج النطاق.

المشاركون هم خدمة النطاق (عديمة الحالة، كثيرًا دالة عادية أو صنف بسياسات للقراءة فقط محقونة)، وكائنات النطاق التي تأخذها وتُرجعها، وخدمة التطبيق التي تستدعيها.

## البنية

```mermaid
flowchart LR
    API[HTTP controller] --> App[PlaceOrder application service]
    App -- "load" --> Repo[(Repositories)]
    App -- "allocate(order, stock, rates)" --> DS[FulfillmentAllocator domain service]
    DS -- "Allocation value" --> App
    App -- "order.assignFulfillment(allocation)" --> Order[Order aggregate]
    App -- "save, publish events" --> Repo
```

تؤدي خدمة التطبيق السباكة: تحمّل الطلب، ولقطة مستويات المخزون، وجدول أسعار الشحن، ثم تطلب من خدمة النطاق تخصيصًا. وتطبق خدمة النطاق قواعد العمل وتُرجع كائن قيمة `Allocation`. وتسلّم خدمة التطبيق تلك القيمة إلى تجميعة `Order`، التي تتحقق منها وتسجّلها، ثم تحفظ. ولا تعرف قواعد التخصيص إلا خدمة النطاق؛ ولا تحرس ثوابت الطلب الخاصة إلا التجميعة.

## مثال

```typescript
// Domain values
export type WarehouseId = "east" | "central" | "west" | "south";
export type Region = "NE" | "SE" | "MW" | "SW" | "NW";

export interface OrderLineRequest {
  sku: string;
  quantity: number;
}

export interface StockLevel {
  warehouse: WarehouseId;
  sku: string;
  onHand: number;
  safetyStock: number;
}

export interface ShippingRates {
  costCents(from: WarehouseId, to: Region): number;
}

export interface Shipment {
  warehouse: WarehouseId;
  lines: OrderLineRequest[];
}

export class Allocation {
  constructor(readonly shipments: readonly Shipment[]) {
    if (shipments.length === 0) throw new Error("An allocation needs at least one shipment");
  }
  get isSplit(): boolean {
    return this.shipments.length > 1;
  }
}

export class InsufficientStockError extends Error {
  constructor(readonly shortages: OrderLineRequest[]) {
    super(`Cannot allocate: short on ${shortages.map((s) => `${s.quantity} x ${s.sku}`).join(", ")}`);
    this.name = "InsufficientStockError";
  }
}

// Domain service: stateless, named in the language of the operations team.
export class FulfillmentAllocator {
  constructor(private readonly rates: ShippingRates) {}

  allocate(lines: readonly OrderLineRequest[], destination: Region, stock: readonly StockLevel[]): Allocation {
    const available = this.availability(stock);
    const byCost = [...available.keys()].sort(
      (a, b) => this.rates.costCents(a, destination) - this.rates.costCents(b, destination),
    );

    // Rule 1: prefer the cheapest single warehouse that can ship everything.
    const single = byCost.find((w) => lines.every((l) => (available.get(w)?.get(l.sku) ?? 0) >= l.quantity));
    if (single) return new Allocation([{ warehouse: single, lines: lines.map((l) => ({ ...l })) }]);

    // Rule 2: otherwise split, filling from the cheapest warehouse first.
    const remaining = new Map(lines.map((l) => [l.sku, l.quantity]));
    const shipments: Shipment[] = [];
    for (const warehouse of byCost) {
      const shipmentLines: OrderLineRequest[] = [];
      for (const [sku, needed] of remaining) {
        const take = Math.min(needed, available.get(warehouse)?.get(sku) ?? 0);
        if (take > 0) {
          shipmentLines.push({ sku, quantity: take });
          remaining.set(sku, needed - take);
        }
      }
      if (shipmentLines.length > 0) shipments.push({ warehouse, lines: shipmentLines });
    }

    const shortages = [...remaining].filter(([, qty]) => qty > 0).map(([sku, quantity]) => ({ sku, quantity }));
    if (shortages.length > 0) throw new InsufficientStockError(shortages);
    return new Allocation(shipments);
  }

  // Rule 3: safety stock is never allocatable.
  private availability(stock: readonly StockLevel[]): Map<WarehouseId, Map<string, number>> {
    const result = new Map<WarehouseId, Map<string, number>>();
    for (const level of stock) {
      const free = Math.max(0, level.onHand - level.safetyStock);
      const skus = result.get(level.warehouse) ?? new Map<string, number>();
      skus.set(level.sku, free);
      result.set(level.warehouse, skus);
    }
    return result;
  }
}
```

لا تعرف تجميعة `Order` كيف يعمل التخصيص، لكنها تحرس قواعدها الخاصة بقبول واحد: يجب أن تظل في انتظار التلبية، ويجب أن يغطي التخصيص بالضبط ما طُلب.

```typescript
export class Order {
  private allocation: Allocation | null = null;

  constructor(
    readonly id: string,
    readonly destination: Region,
    readonly lines: readonly OrderLineRequest[],
  ) {}

  assignFulfillment(allocation: Allocation): void {
    if (this.allocation) throw new Error(`Order ${this.id} is already allocated`);
    const allocated = new Map<string, number>();
    for (const shipment of allocation.shipments) {
      for (const line of shipment.lines) allocated.set(line.sku, (allocated.get(line.sku) ?? 0) + line.quantity);
    }
    const matches = this.lines.length === allocated.size
      && this.lines.every((l) => allocated.get(l.sku) === l.quantity);
    if (!matches) throw new Error(`Allocation does not match order ${this.id}`);
    this.allocation = allocation;
  }
}
```

خدمة التطبيق رقيقة بالتصميم. كل شيء فيها تنسيق؛ ولا شيء فيها قاعدة عمل.

```typescript
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
interface StockQuery {
  levelsFor(skus: string[]): Promise<StockLevel[]>;
}

export class AllocateOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly stock: StockQuery,
    private readonly allocator: FulfillmentAllocator,
  ) {}

  async execute(orderId: string): Promise<Allocation> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Unknown order ${orderId}`);
    const levels = await this.stock.levelsFor(order.lines.map((l) => l.sku));
    const allocation = this.allocator.allocate(order.lines, order.destination, levels);
    order.assignFulfillment(allocation);
    await this.orders.save(order);
    return allocation;
  }
}
```

لأن خدمة النطاق خالصة باستثناء جدول أسعارها المحقون، لا تحتاج اختباراتها قاعدة بيانات، ولا محاكيات للمستودعات، ولا ساعة:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const rates: ShippingRates = {
  costCents: (from, to) => ({ east: { NE: 500 }, central: { NE: 900 } } as Record<string, Record<string, number>>)[from]?.[to] ?? 1_500,
};
const allocator = new FulfillmentAllocator(rates);

test("prefers one warehouse that can ship everything, even if not the cheapest", () => {
  const allocation = allocator.allocate(
    [{ sku: "LAMP-01", quantity: 2 }, { sku: "SHADE-07", quantity: 1 }],
    "NE",
    [
      { warehouse: "east", sku: "LAMP-01", onHand: 5, safetyStock: 1 },
      { warehouse: "east", sku: "SHADE-07", onHand: 1, safetyStock: 1 }, // only safety stock left
      { warehouse: "central", sku: "LAMP-01", onHand: 8, safetyStock: 2 },
      { warehouse: "central", sku: "SHADE-07", onHand: 4, safetyStock: 1 },
    ],
  );
  assert.equal(allocation.isSplit, false);
  assert.equal(allocation.shipments[0]?.warehouse, "central");
});
```

لاحظ النتيجة: الشرق أرخص، لكن آخر درجة لون فيه مخزون أمان، فيختار المخصِّص الوسط لتجنب التقسيم. وتلك القاعدة تعيش الآن في مكان واحد بالضبط، وتستدعي المهمة الدفعية وأداة خدمة العملاء `FulfillmentAllocator` نفسه.

## متى تستخدمه

- حين تشمل عملية عمل عدة كيانات أو تجميعات ولا تنتمي طبيعيًا إلى أيٍّ منها (التخصيص، والمطابقة، والتحويل بين الحسابات، والتوجيه، والتسعير عبر سلة).
- حين يسمّي خبراء النطاق العملية نشاطًا قائمًا بذاته.
- حين يجبر وضع السلوك على كيان ذلك الكيان على الاعتماد على كائنات خارج مسؤوليته الطبيعية.
- حين تُحتاج القواعد نفسها من عدة نقاط دخول (واجهة برمجية، ومهمة دفعية، وأداة إدارة) وتتباعد في كود التطبيق.
- حين يحتاج حساب بيانات مرجعية للقراءة فقط، مثل جداول الأسعار أو السياسات، لا ينبغي أن تكون جزءًا من حالة أي كيان.

## متى لا تستخدمه

- حين ينتمي السلوك إلى كيان أو كائن قيمة واحد. إن كانت دالة تقرأ بيانات كائن واحد وتغيّرها فقط، فضعها هناك، وأبقِ ذلك الكائن غنيًا. واللجوء إلى الخدمات أولًا ينتج [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/).
- لتنسيق حالات الاستخدام، والمعاملات، والأمن، والإدخال والإخراج. فتلك [خدمة التطبيق](../خدمة-التطبيق/)، حتى إن سُميت `OrderService`.
- للقدرات التقنية (إرسال البريد، أو استدعاء مزود دفع). فتلك خدمات بنية تحتية خلف واجهات.
- مكانًا لتجاوز ثوابت تجميعة بتغيير داخلياتها من الخارج. تستدعي خدمة النطاق دوال التجميعة؛ ولا تتخطاها.
- حين تكون العملية قاعدة قابلة لإعادة الاستخدام بشأن هل يستوفي شيء الشروط؛ فقد تعبّر عنها [المواصفة](../المواصفة/) بدقة أكبر.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تعطي قواعد العمل العابرة للكائنات موطنًا واحدًا مسمى | يسهل الإفراط في استخدامها، مستنزفة السلوك من الكيانات |
| تبقي الكيانات متماسكة وخالية من الاعتماديات غير المترابطة | تسمية «الخدمة» تخلط أدوار النطاق، والتطبيق، والبنية التحتية |
| عديمة الحالة وخالصة، فسريعة وبسيطة الاختبار | قد يكون المنطق المقسوم بين الخدمات والكيانات أصعب إيجادًا |
| قابلة لإعادة الاستخدام عبر حالات الاستخدام ونقاط الدخول | الخدمات التي تنمو إلى «مديرين» تصبح كودًا إجرائيًا |
| تجعل نشاط النطاق مرئيًا في اللغة | تحتاج انضباطًا لإبقاء الإدخال والإخراج والتنسيق خارجها |

التوتر المحوري بين نموذج غني ونموذج مريح. خدمات النطاق جزء مشروع من نموذج غني حين يكون المفهوم حقًا نشاطًا يمتد عبر الكائنات. وهي أيضًا أشيع منفذ هروب نحو الكود الإجرائي، لأن أي دالة يمكن نقلها إلى واحدة. واختبار مفيد: إن استطعت شرح العملية لخبير نطاق بأنها «X يفعل Y»، فهي تنتمي إلى X؛ وإن كان الشرح «نحن نفعل Y، آخذين في الاعتبار هذه الـX والـZ»، فهي على الأرجح خدمة نطاق.

## ملاحظات التنفيذ

- **أبقها عديمة الحالة.** احقن فقط المتعاونين للقراءة فقط مثل السياسات وجداول الأسعار. ولا تخزّن بيانات كل طلب مؤقتًا في الحقول.
- **فضّل الدوال الخالصة حيث تستطيع.** دع خدمة التطبيق تحمّل البيانات وتمررها، حتى لا تؤدي خدمة النطاق أي إدخال أو إخراج. وإن كان يجب أن تستعلم الخدمة (مثلًا، لفحص التفرد)، فاعتمد على واجهة معرّفة في النطاق.
- **أرجع القيم، ثم دع التجميعات تطبقها.** إرجاع `Allocation` يقبلها `Order` يبقي كل تجميعة مسؤولة عن ثوابتها.
- **احترم حدود التجميعات.** خدمة النطاق التي تعدّل تجميعتين في معاملة واحدة تقوض قواعد [التجميعة](../التجميعة/). وإن وجب أن تتغير الاثنتان، ففضّل الأحداث والاتساق النهائي، ما لم يصر الخبراء على الذرية وتتشارك التجميعتان مخزنًا.
- **سمّها بالنشاط.** `FulfillmentAllocator`، و`TransferFunds`، و`PremiumCalculator`؛ لا `OrderManager` أو `OrderHelper`.
- **الدوال مقبولة.** في TypeScript، الوحدة التي تصدّر دالة `allocate` خدمة نطاق جيدة تمامًا؛ والصنف مفيد أساسًا لحقن السياسات.
- **العلاقة بـGRASP.** كثيرًا ما تكون خدمة النطاق [الاصطناع الخالص](../الاصطناع-الخالص/) في طبقة النطاق، مبررة لأن الخبراء يتحدثون فعلًا عن النشاط.

## استخدامات معروفة

- يستخدم *Domain-Driven Design* لـEvans تحويل الأموال بين الحسابات وخدمة توجيه البضائع مثالين على خدمات النطاق.
- يخصص *Implementing Domain-Driven Design* لـVernon فصلًا للخدمات ويُظهر خدمات نطاق للمصادقة والحسابات، فاصلًا إياها عن خدمات التطبيق.
- تميّز إرشادات Microsoft للخدمات المصغرة في .NET خدمات النطاق عن خدمات التطبيق في تصميمها الطبقي للخدمات المصغرة بأسلوب DDD.

## أنماط ذات صلة

- [خدمة التطبيق](../خدمة-التطبيق/): تنسق حالات الاستخدام وتستدعي خدمات النطاق؛ ولا تحمل قواعد عمل.
- [طبقة الخدمة](../طبقة-الخدمة/): طبقة حد التطبيق عند Fowler، التي تقابل خدمات التطبيق لا خدمات النطاق.
- [التجميعة](../التجميعة/): تعمل خدمات النطاق مع التجميعات عبر دوالها العامة وتحترم حدودها.
- [الكيان](../الكيان/) و[كائن القيمة](../كائن-القيمة/): الموطنان الافتراضيان للسلوك؛ استخدم خدمة فقط حين لا يلائم أيٌّ منهما.
- [نموذج النطاق الهزيل](../نموذج-النطاق-الهزيل/): النمط المضاد الناتج عن نقل كل السلوك إلى الخدمات.
- [المواصفة](../المواصفة/): بديل لتغليف قاعدة عمل أو معيار اختيار قابل لإعادة الاستخدام.
- [الاصطناع الخالص](../الاصطناع-الخالص/): مبدأ GRASP لاختراع صنف ليس مفهوم نطاق؛ وخدمة النطاق نسخته بلغة النطاق.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 5، «A Model Expressed in Software». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 7، «Services». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler، «AnemicDomainModel»، martinfowler.com، 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002 (Service Layer).
- Microsoft، «Design a microservice domain model»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft، «Using tactical DDD to design microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Scott Millett وNick Tune، *Patterns, Principles, and Practices of Domain-Driven Design*، Wrox، 2015. <https://www.wiley.com/en-us/Patterns%2C+Principles%2C+and+Practices+of+Domain+Driven+Design-p-9781118714706>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
