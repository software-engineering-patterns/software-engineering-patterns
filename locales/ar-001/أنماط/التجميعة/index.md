---
title: التجميعة
slug: التجميعة
category: domain-driven-design
kind: pattern
summary: اجمع الكيانات وكائنات القيمة في عنقود بجذر واحد يحرس ثوابته ويُحمَّل، ويُغيَّر، ويُحفظ وحدةً واحدة.
aliases:
  - التجميعة
  - جذر التجميعة
  - حد الاتساق
  - Aggregate
  - Aggregate Root
  - Consistency Boundary
tags:
  - domain-modeling
  - tactical-design
  - consistency
  - transactions
related:
  - الكيان
  - كائن-القيمة
  - المستودع
  - حدث-النطاق
  - المصنع
  - التحكم-المتفائل-في-التزامن
  - الملحمة
  - صندوق-الصادر-المعاملاتي
---
# التجميعة

## ملخص

التجميعة عنقود من [الكيان](../الكيان/) و[كائن القيمة](../كائن-القيمة/) يُعامل وحدةً واحدة لتغييرات البيانات. وكيان واحد هو جذر التجميعة: لا يجوز للكود الخارجي حمل مراجع إلا إلى الجذر، ويمر كل تغيير عبره، فيستطيع الجذر فرض القواعد التي يجب أن تصمد دائمًا عبر العنقود. وتغيّر كل معاملة تجميعة واحدة، وتشير التجميعات إلى بعضها بالهوية.

## أسماء أخرى

جذر التجميعة (Aggregate Root)، وبدقة، الجذر هو كيان الدخول، والتجميعة العنقود كله. وحد الاتساق (Consistency Boundary)، الذي يصف غرضها. ولا ينبغي خلطها بنمط المراسلة [المُجمِّع](../المُجمِّع/)، الذي يجمع الرسائل المترابطة، ولا بدوال التجميع مثل `SUM` في SQL.

## الغرض

تعريف حدود واضحة حول مجموعات من الكائنات يجب أن تكون متسقة معًا، حتى تُفرض [الثوابت](https://en.wikipedia.org/wiki/Class_invariant) في مكان واحد، وتبقى المعاملات صغيرة، ولا يفسد المستخدمون المتزامنون تغييرات بعضهم.

## المشكلة

يتيح نظام المشتريات في شركة لعدة موظفين تحرير أمر الشراء نفسه. لكل أمر أسطر (قطعة، وكمية، وسعر) وحد إنفاق معتمد. والقاعدة بسيطة: يجب ألا يتجاوز مجموع الأسطر الحد المعتمد أبدًا.

ينمذج الكود `PurchaseOrder` و`OrderLine` كائنين منفصلين، يُحمَّل كلٌّ منهما ويُحفظ وحده، ويعمل فحص الحد في المتحكم الذي يضيف سطرًا. تفتح Alice الأمر PO-881، بحد 5,000 دولار، ومجموع حالي 4,200 دولار، وتضيف سطرًا بـ500 دولار. وفي اللحظة نفسها، يفتح Bob الأمر نفسه ويغيّر الكمية في سطر موجود، مضيفًا 600 دولار. يمر كل فحص مقابل ما رآه كل شخص. وينجح الحفظان كلاهما، لأنهما كتبا صفوفًا مختلفة. ومجموع الأمر الآن 5,300 دولار ولم يكسر أحد قاعدة بمفرده.

وثمة إخفاق ثانٍ معاكس في قاعدة الكود نفسها. لتكون «آمنة»، جعلت فرقة أخرى `Supplier` يحمل قائمة بكل أمر شراء وُضع لديه على الإطلاق، تُحمّل كلها معًا. وحفظ أي أمر يقفل الآن صف المورّد، وخلال نهاية الشهر، تنتهي مهل المشترين وهم ينتظرون بعضهم على سجلات موردين لم يقصدوا تغييرها قط.

فللنظام حدود صغيرة جدًا (ثابت يمتد عبر الأمر والأسطر غير محمي) وكبيرة جدًا (أوامر غير مترابطة تتنافس على مورّد) في آن واحد. وما ينقصه قرار مقصود بشأن أي الكائنات يجب أن تتغير معًا وأيها لا يلزم.

## السياق والقوى المؤثرة

- **تمتد بعض القواعد عبر عدة كائنات.** «مجموع الأسطر داخل الحد» يشمل الأمر وكل أسطره.
- **التزامن حقيقي.** يغيّر عدة مستخدمين وعمليات البيانات في آن واحد؛ والفحوص مقابل قراءات قديمة تكذب.
- **المعاملات الكبيرة تؤذي.** قفل كائنات كثيرة أو إصدارها معًا يسبب التنافس، والجمود، والحفظ الفاشل تحت الحمل.
- **تغري رسوم الكائنات بالتجول.** إن استطاع كل كائن التنقل إلى كل كائن آخر، فقد يمس أي تغيير أي شيء، ولا يكون لشيء مالك واضح.
- **ليست كل قاعدة واجبة الصحة فورًا.** يمكن تلبية قواعد كثيرة عابرة للكائنات خلال ثوانٍ بدلًا من المعاملة نفسها، والعمل كثيرًا ما يقبل ذلك.
- **يرفع التوزيع الرهانات.** في نظام بعدة قواعد بيانات أو خدمات، لا توجد معاملة رخيصة عبر كل شيء؛ انظر [حجة Pat Helland](https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf) بأن الأنظمة القابلة للتوسع يجب أن تعمل داخل مثل هذه الحدود.

## الحل

اجمع الكيانات وكائنات القيمة في تجميعات وعرّف حدودًا حول كلٍّ منها. اختر كيانًا واحدًا ليكون جذر كل تجميعة، واسمح للكائنات الخارجية بحمل مراجع إلى الجذر فقط. وداخل الحد، طبّق كل الثوابت في نهاية كل عملية. وخزّن التجميعات كاملة واسترجعها، عبر [المستودع](../المستودع/) واحد لكل جذر تجميعة.

حوّل مقال Vaughn Vernon «Effective Aggregate Design» هذا إلى أربع قواعد عملية:

1. **نمذج الثوابت الحقيقية في حدود الاتساق.** يُرسم الحد حول ما يجب أن يكون متسقًا في نهاية كل معاملة، لا حول ما هو «جزء من» شيء مفاهيميًا.
2. **صمم تجميعات صغيرة.** معظم التجميعات كيان جذر زائد بضعة كائنات قيمة. والعناقيد الكبيرة تتنافس وتُحمّل ببطء.
3. **أشر إلى التجميعات الأخرى بالهوية.** يحمل `PurchaseOrder` قيمة `SupplierId`، لا كائن `Supplier`. وهذا يبقي الحدود صريحة ويتيح للتجميعات العيش في مخازن مختلفة.
4. **استخدم الاتساق النهائي خارج الحد.** تعدّل معاملة واحدة تجميعة واحدة. وحين يجب أن يسبب تغيير تغييرات في مكان آخر، انشر [حدث النطاق](../حدث-النطاق/) وحدّث التجميعة الأخرى في معاملة منفصلة.

المشاركون:

- **جذر التجميعة**: كيان بهوية عالمية، ونقطة الدخول الوحيدة للتغييرات، وحارس الثوابت.
- **الكيانات الداخلية**: لها هوية محلية للتجميعة (السطر 3 من PO-881)، ولا تُسلَّم أبدًا للتعديل.
- **كائنات القيمة**: أجزاء غير قابلة للتعديل مثل المبالغ المالية والكميات.
- **المستودع**: يحمّل التجميعة كلها ويحفظها ذريًا، عادةً برقم إصدار لـ[التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/).
- **أحداث النطاق**: تعلن التغييرات التي تتفاعل معها تجميعات أو سياقات أخرى.

## البنية

```mermaid
classDiagram
    direction LR
    class PurchaseOrder {
        <<aggregate root>>
        +PurchaseOrderId id
        +SupplierId supplierId
        -Money approvedLimit
        -int version
        +addLine(partNumber, quantity, unitPrice)
        +changeQuantity(lineNo, quantity)
        +submit()
        -assertWithinLimit()
    }
    class OrderLine {
        <<entity>>
        +int lineNo
        +string partNumber
        +int quantity
        +Money unitPrice
    }
    class Money {
        <<value object>>
    }
    class Supplier {
        <<separate aggregate root>>
        +SupplierId id
    }
    PurchaseOrder "1" *-- "many" OrderLine
    OrderLine --> Money
    PurchaseOrder ..> Supplier : references by id only
```

يملك `PurchaseOrder` أسطره؛ ولا شيء خارجه يستطيع الوصول إلى `OrderLine` إلا عبر الجذر. وتمر كل عملية قد تؤثر في المجموع عبر الجذر، الذي يفحص الحد قبل الإرجاع. والمورّد تجميعة منفصلة يُشار إليها بالمعرّف، فلا يحمّل تغيير أمر المورّد أو يقفله أبدًا. ويتيح الحقل `version` للمستودع كشف عمليات الحفظ المتزامنة للأمر نفسه.

## مثال

```typescript
export class Money {
  private constructor(readonly cents: number, readonly currency: string) {}
  static of(cents: number, currency = "USD"): Money {
    if (!Number.isInteger(cents)) throw new Error("Money must be whole cents");
    return new Money(cents, currency);
  }
  add(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("Currency mismatch");
    return new Money(this.cents + other.cents, this.currency);
  }
  times(quantity: number): Money {
    return new Money(this.cents * quantity, this.currency);
  }
  greaterThan(other: Money): boolean {
    return this.cents > other.cents;
  }
}

class OrderLine {
  constructor(
    readonly lineNo: number,
    readonly partNumber: string,
    private _quantity: number,
    readonly unitPrice: Money,
  ) {}
  get quantity(): number { return this._quantity; }
  get subtotal(): Money { return this.unitPrice.times(this._quantity); }
  // Only the root calls this; the class is not exported.
  setQuantity(quantity: number): void { this._quantity = quantity; }
}

export class LimitExceededError extends Error {
  constructor(orderId: string, total: Money, limit: Money) {
    super(`Purchase order ${orderId} would total ${total.cents} cents, over its limit of ${limit.cents}`);
    this.name = "LimitExceededError";
  }
}

export type PurchaseOrderEvent =
  | { type: "PurchaseOrderSubmitted"; orderId: string; supplierId: string; totalCents: number };

type Status = "draft" | "submitted";

export interface PurchaseOrderView {
  id: string;
  supplierId: string;
  status: Status;
  totalCents: number;
  lines: ReadonlyArray<{ lineNo: number; partNumber: string; quantity: number; unitPriceCents: number }>;
}

export class PurchaseOrder {
  private readonly lines: OrderLine[] = [];
  private status: Status = "draft";
  private readonly events: PurchaseOrderEvent[] = [];

  constructor(
    readonly id: string,
    readonly supplierId: string, // a reference by identity, not a Supplier object
    private readonly approvedLimit: Money,
    public version = 0,
  ) {}

  addLine(partNumber: string, quantity: number, unitPrice: Money): void {
    this.ensureDraft();
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const lineNo = this.lines.length + 1;
    this.lines.push(new OrderLine(lineNo, partNumber, quantity, unitPrice));
    this.assertWithinLimit(() => this.lines.pop());
  }

  changeQuantity(lineNo: number, quantity: number): void {
    this.ensureDraft();
    const line = this.lines.find((l) => l.lineNo === lineNo);
    if (!line) throw new Error(`No line ${lineNo} on ${this.id}`);
    if (quantity <= 0) throw new Error("Quantity must be positive");
    const previous = line.quantity;
    line.setQuantity(quantity);
    this.assertWithinLimit(() => line.setQuantity(previous));
  }

  submit(): void {
    this.ensureDraft();
    if (this.lines.length === 0) throw new Error("Cannot submit an empty purchase order");
    this.status = "submitted";
    this.events.push({ type: "PurchaseOrderSubmitted", orderId: this.id, supplierId: this.supplierId, totalCents: this.total.cents });
  }

  get total(): Money {
    return this.lines.reduce((sum, line) => sum.add(line.subtotal), Money.of(0, this.approvedLimit.currency));
  }

  // Outsiders get a read-only view, never the internal OrderLine objects.
  view(): PurchaseOrderView {
    return {
      id: this.id, supplierId: this.supplierId, status: this.status, totalCents: this.total.cents,
      lines: this.lines.map((l) => ({ lineNo: l.lineNo, partNumber: l.partNumber, quantity: l.quantity, unitPriceCents: l.unitPrice.cents })),
    };
  }

  pullEvents(): PurchaseOrderEvent[] {
    return this.events.splice(0, this.events.length);
  }

  private assertWithinLimit(undo: () => void): void {
    const total = this.total;
    if (total.greaterThan(this.approvedLimit)) {
      undo(); // leave the aggregate exactly as it was
      throw new LimitExceededError(this.id, total, this.approvedLimit);
    }
  }

  private ensureDraft(): void {
    if (this.status !== "draft") throw new Error(`Purchase order ${this.id} is ${this.status}`);
  }
}
```

يحفظ المستودع التجميعة كلها بفحص إصدار. وهذا ما يحوّل سباق Alice وBob إلى تعارض نظيف بدلًا من مخالفة قاعدة صامتة.

```typescript
export class ConcurrencyConflictError extends Error {}

export interface PurchaseOrderRepository {
  findById(id: string): Promise<PurchaseOrder | undefined>;
  // Saves root, lines, and pending events atomically if the stored version still equals order.version.
  save(order: PurchaseOrder): Promise<void>;
}

export class AddLineHandler {
  constructor(private readonly orders: PurchaseOrderRepository) {}

  async handle(cmd: { orderId: string; partNumber: string; quantity: number; unitPriceCents: number }): Promise<void> {
    const order = await this.orders.findById(cmd.orderId);
    if (!order) throw new Error(`Unknown purchase order ${cmd.orderId}`);
    order.addLine(cmd.partNumber, cmd.quantity, Money.of(cmd.unitPriceCents));
    await this.orders.save(order); // one aggregate per transaction
  }
}

// What happens to Alice and Bob now:
// 1. Both load PO-881 at version 7 (total $4,200, limit $5,000).
// 2. Alice adds a $500 line; the root checks $4,700 <= $5,000 and her save moves it to version 8.
// 3. Bob raises a quantity by $600; his in-memory check passes against version 7,
//    but save() finds version 8 in storage and throws ConcurrencyConflictError.
// 4. Bob's client reloads (total $4,700) and retries: the root now rejects $5,300 with LimitExceededError.
```

يحدث التفاعل مع التقديم خارج التجميعة. يحدّث معالج يستمع لـ`PurchaseOrderSubmitted` رقم الالتزامات المفتوحة للمورّد في معاملته الخاصة. وإن أخفق تحديث المورّد، يُعاد؛ ولا ينتظره أمر الشراء، ولا يقفل المورّد أبدًا.

```typescript
interface SupplierRepository {
  findById(id: string): Promise<{ recordCommitment(cents: number, orderId: string): void } | undefined>;
  save(supplier: unknown): Promise<void>;
}

export async function onPurchaseOrderSubmitted(
  event: Extract<PurchaseOrderEvent, { type: "PurchaseOrderSubmitted" }>,
  suppliers: SupplierRepository,
): Promise<void> {
  const supplier = await suppliers.findById(event.supplierId);
  if (!supplier) return;
  supplier.recordCommitment(event.totalCents, event.orderId); // idempotent per orderId
  await suppliers.save(supplier);
}
```

في الإنتاج ستخزّن الأحداث في معاملة الأمر نفسها، باستخدام [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/)، حتى لا يضيع حدث أبدًا إن انهارت العملية بين الحفظ والنشر.

## متى تستخدمه

- حين يكون لديك [نموذج النطاق](../نموذج-النطاق/) بثوابت تمتد عبر عدة كائنات ويجب أن تصمد بعد كل تغيير.
- حين يعدّل عدة مستخدمين أو عمليات كائنات العمل نفسها بالتزامن.
- حين تحتاج قواعد واضحة لما يجوز لمعاملة مسّه، خاصة مع نمو النظام أو توزّعه.
- حين تريد أن يملك كل مستودع، أو تدفق أحداث، أو خدمة وحدات بيانات محددة التعريف. والتجميعات الوحدة الطبيعية لتدفقات [مصادر الأحداث](../مصادر-الأحداث/).
- حين تصير رسوم الكائنات مترابطة لدرجة أن أي تغيير يبدو أنه يحمّل نصف قاعدة البيانات ويقفله.

## متى لا تستخدمه

- لشاشات CRUD البسيطة بلا ثوابت عابرة للكائنات؛ فـ[نص المعاملة](../نص-المعاملة/) أو [السجل النشط](../السجل-النشط/) أقل مراسم.
- لنماذج القراءة، والتقارير، والبحث. استعلم عنها مباشرة، أو ابنِ إسقاطات بـ[فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/)؛ فتحميل التجميعات لعرض القوائم بطيء وعديم الجدوى.
- حين يجب أن تصمد قاعدة حقًا عبر نسخ كثيرة في آن واحد (مثلًا، «أسماء المستخدمين فريدة عالميًا») وتحاول إجبارها في تجميعة ضخمة واحدة. استخدم قيدًا في قاعدة البيانات، أو تجميعة حجز، أو [خدمة النطاق](../خدمة-النطاق/) بفحص مخصص.
- حين لا يستطيع العمل تحمل أي تأخير بين التغييرات المترابطة ولا تستطيع تلك التغييرات تشارك حد. راجع النموذج أو اقبل حدًا أكبر عن علم، بدلًا من التظاهر بأن التجميعات الصغيرة مجانية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُفرض الثوابت في مكان واحد بالضبط | اختيار الحدود صعب والأخطاء مكلفة التراجع |
| معاملات صغيرة متوقعة بتنافس قليل | تصبح القواعد العابرة للتجميعات متسقة نهائيًا |
| وحدة واضحة للتخزين، والتخزين المؤقت، والأحداث، والتجزئة | مزيد من الأحداث، والمعالجات، وأنماط الإخفاق لإدارتها |
| تخفق التحريرات المتزامنة بصخب بدلًا من إفساد البيانات | تحتاج بعض الاستعلامات إسقاطات بدلًا من التنقل |
| تُعيَّن الحدود جيدًا إلى الخدمات وقواعد البيانات | يجد المطورون المعتادون على رسوم كائنات غنية مراجع المعرّفات محرجة |

التوتر المحوري بين الاتساق والتزامن. تستطيع تجميعة أكبر فرض قواعد أكثر ذريًا، لكنها تُحمَّل أكثر، وتُقفل أكثر، وتتعارض أكثر. وتتوسع تجميعة أصغر وتبقى سريعة، لكنها تدفع القواعد إلى الاتساق النهائي، بأحداث وتعويضات. ونصيحة Vernon أن تبدأ صغيرًا وتكبّر حدًا فقط حين يتطلب ثابت حقيقي ذلك، وأن تسأل خبراء النطاق بأي سرعة تحتاج قاعدة عابرة للتجميعات حقًا أن تُلبّى. والإجابة كثيرًا «خلال بضع دقائق مقبول».

## ملاحظات التنفيذ

- **جد الثوابت أولًا.** اسأل «ما الذي يجب أن يكون صحيحًا بعد كل تغيير منفرد؟» تلك القواعد، وتلك فقط، تعرّف الحد.
- **أبقِ الداخليات خاصة.** لا تصدّر أصناف الكيانات الداخلية ولا تُرجع مجموعات قابلة للتعديل. أرجع نسخًا أو عروضًا للقراءة فقط.
- **مستودع واحد لكل جذر تجميعة.** لا يوجد `OrderLineRepository`.
- **أصدر الجذر.** زِد إصدارًا عند كل حفظ لأي جزء من التجميعة، وافحصه، حتى تتعارض تغييرات الأسطر أيضًا بشكل صحيح.
- **اترك التجميعة صالحة عند الإخفاق.** تحقق قبل التعديل، أو تراجع كما يفعل المثال، حتى لا يترك خطأ مرمي حالة نصف مطبقة في الذاكرة أبدًا.
- **نسّق عبر التجميعات بالأحداث.** استخدم المعالجات للتفاعلات البسيطة و[الملحمة](../الملحمة/) أو [مدير العمليات](../مدير-العمليات/) لسير العمل متعدد الخطوات بالتعويض.
- **راقب الحجم.** التجميعات بآلاف الأبناء (كل التعليقات على منشور، وكل المعاملات على حساب) تشير عادةً إلى تجميعة مفقودة. نمذج الأبناء تجميعاتٍ خاصة بهم تشير إلى الأب بالمعرّف.
- **لا تخلطها بـ[وحدة العمل](../وحدة-العمل/).** تتتبع وحدة العمل التغييرات داخل معاملة عمل؛ وتعرّف التجميعة ما يجب أن يُسمح لتلك المعاملة بتغييره.

## استخدامات معروفة

- يستخدم *Domain-Driven Design* لـEvans أمر شراء بحد معتمد وبنود لإيضاح ثوابت التجميعة، ومثال شحن البضائع للحدود.
- تستخدم مقالات Vernon «Effective Aggregate Design» وكتاب *Implementing Domain-Driven Design* قائمة أعمال منتج في Scrum لإظهار لماذا تخفق التجميعات الكبيرة تحت التزامن.
- تنظم قواعد بيانات مصادر الأحداث مثل EventStoreDB (الآن KurrentDB) التدفقات لكل نسخة تجميعة، وتبني أطر مثل Axon Framework (Java) نموذج أوامرها حول التجميعات.
- ينمذج تطبيق Microsoft المرجعي eShopOnContainers الصنف `Order` جذر تجميعة ببنود الطلب في خدمة الطلبات المصغرة.

## أنماط ذات صلة

- [الكيان](../الكيان/): الجذر وأي كائنات داخلية ذات هوية.
- [كائن القيمة](../كائن-القيمة/): الأجزاء غير القابلة للتعديل التي تجعل التجميعات صغيرة وآمنة.
- [المستودع](../المستودع/): يحمّل التجميعات كاملة ويحفظها، مستودع واحد لكل جذر.
- [المصنع](../المصنع/): ينشئ التجميعات المعقدة في حالة أولية صالحة.
- [حدث النطاق](../حدث-النطاق/): كيف تعلن التجميعات التغييرات التي يتفاعل معها آخرون.
- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): يكشف عمليات الحفظ المتزامنة للتجميعة نفسها.
- [الملحمة](../الملحمة/): تنسق العمل طويل التشغيل عبر عدة تجميعات أو خدمات.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): ينشر أحداث التجميعة بموثوقية مع تغيّر حالتها.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 6، «The Life Cycle of a Domain Object». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon، «Effective Aggregate Design»، الأجزاء من الأول إلى الثالث، 2011. <https://www.dddcommunity.org/library/vernon_2011/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 10، «Aggregates». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Martin Fowler، «DDD_Aggregate»، martinfowler.com، 2013. <https://martinfowler.com/bliki/DDD_Aggregate.html>
- Pat Helland، «Life beyond Distributed Transactions: an Apostate's Opinion»، Conference on Innovative Data Systems Research (CIDR)، 2007. <https://www.cidrdb.org/cidr2007/papers/cidr07p15.pdf>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Microsoft، «Design a microservice domain model»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/microservice-domain-model>
- Microsoft، «Using tactical DDD to design microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/tactical-ddd>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
