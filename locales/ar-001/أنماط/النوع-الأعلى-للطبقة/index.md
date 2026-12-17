---
title: النوع الأعلى للطبقة
slug: النوع-الأعلى-للطبقة
category: enterprise-application
kind: pattern
summary: امنح كل صنف في طبقة نوعًا أساسيًا مشتركًا واحدًا يحمل السلوك الذي تتشاركه كلها، مثل الهوية، أو الإصدارات، أو جمع الأحداث.
aliases:
  - النوع الأعلى للطبقة
  - الصنف الأساسي للطبقة
  - Layer Supertype
  - Layer Base Class
tags:
  - poeaa
  - inheritance
  - domain-model
  - reuse
related:
  - نموذج-النطاق
  - مُخطِّط-البيانات
  - حقل-الهوية
  - السجل-النشط
  - استخراج-صنف-أعلى
  - طريقة-القالب
  - التركيب-بدلًا-من-الوراثة
  - المعمارية-الطبقية
---
# النوع الأعلى للطبقة

## ملخص

النوع الأعلى للطبقة صنف مجرد يوسّعه كل صنف في طبقة واحدة، حتى يُكتب السلوك الذي تحتاجه الطبقة كلها مرة واحدة. قد ترث كل كائنات النطاق الهوية والمساواة من أساس `Entity`؛ وقد ترث كل مخطِّطات البيانات سير عمل التحميل والحفظ من `AbstractMapper`. والنمط صغير وشبه بديهي، ولهذا بالضبط يستحق التسمية: إنه يعلّم استخدامًا متعمدًا ومحدودًا للوراثة لا عرضيًا.

## أسماء أخرى

الصنف الأساسي للطبقة. ويستخدم Martin Fowler أيضًا كلمة «seedwork» للمجموعة الصغيرة من الأصناف الأساسية والواجهات التي ينسخها فريق من مشروع إلى مشروع، والنوع الأعلى للطبقة عادةً قلبها.

## الغرض

إزالة التكرار المشترك بين كل نوع في طبقة بنقله إلى نوع أعلى واحد، ومنح بقية النظام نوعًا واحدًا يستطيع الاعتماد عليه حين يعالج «أي كائن نطاق» أو «أي مخطِّط».

## المشكلة

تخيّل طبقة النطاق لنظام طلبات مبني بـ[نموذج النطاق](../نموذج-النطاق/) و[مُخطِّط البيانات](../مُخطِّط-البيانات/). هناك دزينة من أصناف الكيانات: `Order`، و`Customer`، و`Product`، و`Shipment`، و`Invoice`، وهكذا. ويحتاج كلٌّ منها الأشياء القليلة نفسها:

- معرّف، يُخصص عند الإنشاء ولا يتغير بعده أبدًا ([حقل الهوية](../حقل-الهوية/)).
- مساواة قائمة على ذلك المعرّف، حتى يتساوى كائنان محمّلان من الصف نفسه.
- رقم إصدار للقفل المتفائل، ترفعه شيفرة الاستمرارية بعد كل كتابة ناجحة.
- قائمة أحداث نطاق تُطلق أثناء عملية عمل، تُفرّغ بعد تثبيت المعاملة.

يطبّق أول كيانين هذه يدويًا. وينسخ الثالث من الأول. وبحلول العاشر، هناك ثلاث طرق `equals` مختلفة قليلًا (واحدة تقارن `constructor.name`، وأخرى تنسى مقارنة الأنواع إطلاقًا)، وكيانان لا يفرّغان قوائم أحداثهما أبدًا، وحقل إصدار اسمه `version` في بعض الأصناف و`rowVersion` في أخرى.

ولطبقة المخطِّطات الداء نفسه. يبني كل مخطِّط `INSERT` أو `UPDATE`، ويفحص الإصدار، ويرفعه، وينشر الأحداث. ويفعلها كلٌّ بترتيب مختلف قليلًا، وأحدها ينشر الأحداث قبل نجاح الكتابة.

لا شيء هنا صعب. إنه مكرر فحسب، والشيفرة المكررة تنحرف. وليس لديك أيضًا نوع يعني «كيان»، فيجب أن تقبل البنية التحتية العامة (وحدة عمل، أو سجل تدقيق، أو ذاكرة مؤقتة) `unknown` وتأمل.

## السياق والقوى المؤثرة

- **يتشارك كل نوع في الطبقة حقًا بعض السلوك.** الهوية، والإصدارات، والطوابع الزمنية للتدقيق، وجمع الأحداث المشتبه بهم المعتادون.
- **التكرار ينحرف.** تصبح عشر نسخ من طريقة مساواة عشر طرق مساواة مختلفة بدقة.
- **تريد البنية التحتية نوعًا مشتركًا.** [وحدة العمل](../وحدة-العمل/) أو مخطِّط عام أبسط بكثير حين يستطيع قول `T extends Entity`.
- **الوراثة اقتران قوي.** يعتمد كل صنف فرعي على كل تفصيل في أبيه، ويلمس تغيير في الأساس الطبقة كلها.
- **الوراثة الأحادية نادرة.** في TypeScript، وJava، وC#، لا يستطيع الصنف توسيع إلا أب واحد، فإنفاق تلك الخانة على أساس طبقة يستبعد الهرميات الأخرى.
- **تجذب الأصناف الأساسية الفوضى.** حالما يوجد أب مشترك، يُغري وضع أي شيء يحتاجه صنفان فرعيان فيه.

## الحل

أنشئ صنفًا مجردًا واحدًا لكل طبقة واجعل كل صنف في تلك الطبقة يوسّعه. ولا تضع فيه إلا ما يصدق على كل عضو في الطبقة، وأبقه صغيرًا. ووصف فاولر نفسه في *Patterns of Enterprise Application Architecture* (PoEAA) قصير: حين يكون لكل الكائنات في طبقة طرق لا تريد تكرارها، انقل ذلك السلوك إلى نوع أعلى مشترك.

المشاركون:

- **النوع الأعلى للطبقة**: الصنف الأساسي المجرد، مثل `Entity` لطبقة النطاق أو `Mapper` لطبقة مصدر البيانات. يحمل الحالة والسلوك المشتركين وكثيرًا ما يعرّف خطافات مجردة أو محمية للأصناف الفرعية.
- **أعضاء الطبقة**: الأصناف الملموسة للطبقة، مثل `Order` أو `OrderMapper`. ترث السلوك المشترك وتضيف سلوكها.
- **العملاء والبنية التحتية**: الشيفرة التي تعالج الأعضاء عبر النوع الأعلى، مثلًا أساس مخطِّط يقبل أي `Entity`.

قد يكون للطبقة أكثر من نوع أعلى حين يكون لها أكثر من نوع كائنات. فكثيرًا ما يكون لطبقة النطاق أساس `Entity` وأساس منفصل لـ[كائن القيمة](../كائن-القيمة/)، لأن للنوعين قواعد مساواة متعاكسة. وما يثبّطه النمط صنف أساسي شامل واحد عبر الطبقات: `BaseObject` توسّعه كائنات النطاق، والمتحكمات، والمخطِّطات كلها ليس لديه شيء مشترك ذو معنى ليحمله.

النوع الأعلى للطبقة استخدام ضيق متعمد لـ[الوراثة](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)). وكثيرًا ما يُدمج بـ[طريقة القالب](../طريقة-القالب/): يطبّق النوع الأعلى سير العمل الثابت ويستدعي خطوات مجردة يملؤها كل صنف فرعي، كما يفعل المخطِّط في المثال أدناه.

## البنية

```mermaid
classDiagram
    class Entity~TId~ {
        <<abstract>>
        +id: TId
        +version: number
        +equals(other) boolean
        #record(event)
        +pullEvents() DomainEvent[]
    }
    class Order
    class Customer
    class Mapper~T~ {
        <<abstract>>
        +findById(id) Promise~T~
        +save(entity) Promise~void~
        #toRow(entity)*
        #fromRow(row)*
    }
    class OrderMapper
    class CustomerMapper
    Entity <|-- Order
    Entity <|-- Customer
    Mapper <|-- OrderMapper
    Mapper <|-- CustomerMapper
    Mapper ..> Entity : works with any
```

طبقتان، ونوعان أعليان. في طبقة النطاق، يوفّر `Entity` الهوية، والمساواة، والإصدارات، وجمع الأحداث لكل كيان. وفي طبقة مصدر البيانات، يوفّر `Mapper` سير عمل التحميل والحفظ، بما في ذلك فحص الإصدار المتفائل ونشر الأحداث، ولا يسأل كل مخطِّط ملموس إلا كيف يحوّل بين كيانه وصف قاعدة بيانات. ولأن `Mapper` مكتوب مقابل `Entity`، يستطيع قراءة `id` و`version` من أي كيان دون معرفة صنفه الملموس.

## مثال

أولًا النوع الأعلى للنطاق. إنه رقيق عمدًا: الهوية، والمساواة، والإصدار، والأحداث المعلقة.

```typescript
export interface DomainEvent {
  readonly type: string;
  readonly entityId: string;
  readonly occurredAt: Date;
}

export abstract class Entity<TId extends string = string> {
  private pendingEvents: DomainEvent[] = [];
  private currentVersion: number;

  protected constructor(readonly id: TId, version = 0) {
    this.currentVersion = version;
  }

  get version(): number {
    return this.currentVersion;
  }

  get isNew(): boolean {
    return this.currentVersion === 0;
  }

  equals(other: Entity<TId> | null | undefined): boolean {
    if (!other) return false;
    if (other === this) return true;
    return other.constructor === this.constructor && other.id === this.id;
  }

  protected record(type: string, occurredAt = new Date()): void {
    this.pendingEvents.push({ type, entityId: this.id, occurredAt });
  }

  pullEvents(): DomainEvent[] {
    const events = this.pendingEvents;
    this.pendingEvents = [];
    return events;
  }

  // Called by the persistence layer after a successful write.
  markPersisted(version: number): void {
    this.currentVersion = version;
  }
}
```

لا يحتوي الكيان الملموس الآن إلا سلوك العمل:

```typescript
export type OrderStatus = "draft" | "placed" | "canceled";
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order extends Entity {
  private lineItems: OrderLine[] = [];
  private orderStatus: OrderStatus = "draft";

  constructor(id: string, readonly customerId: string, version = 0) {
    super(id, version);
  }

  static restore(id: string, customerId: string, status: OrderStatus, lines: OrderLine[], version: number): Order {
    const order = new Order(id, customerId, version);
    order.orderStatus = status;
    order.lineItems = lines;
    return order;
  }

  get status(): OrderStatus { return this.orderStatus; }
  get lines(): readonly OrderLine[] { return this.lineItems; }
  get totalCents(): number {
    return this.lineItems.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  addLine(line: OrderLine): void {
    if (this.orderStatus !== "draft") throw new Error(`Order ${this.id} is already ${this.orderStatus}`);
    this.lineItems.push(line);
  }

  place(): void {
    if (this.lineItems.length === 0) throw new Error("Cannot place an empty order");
    this.orderStatus = "placed";
    this.record("OrderPlaced");
  }
}
```

تحصل طبقة مصدر البيانات على نوعها الأعلى. يملك سير العمل (إدراج أو تحديث بإصدار، ثم وسم كمحفوظ، ثم نشر الأحداث) ولا يترك للأصناف الفرعية إلا تحويل الصفوف، وهذه طريقة قالب.

```typescript
export interface Db {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
  execute(sql: string, params: readonly unknown[]): Promise<number>; // rows affected
}
export interface EventPublisher { publish(events: readonly DomainEvent[]): Promise<void> }

export class ConcurrencyError extends Error {
  constructor(table: string, id: string) {
    super(`${table} ${id} was changed by someone else`);
    this.name = "ConcurrencyError";
  }
}

type PersistedRow = { id: string; version: number };

export abstract class Mapper<T extends Entity, Row extends Record<string, unknown>> {
  protected constructor(
    protected readonly db: Db,
    private readonly events: EventPublisher,
    private readonly table: string, // a constant from code, never user input
  ) {}

  protected abstract toRow(entity: T): Row;
  protected abstract fromRow(row: Row & PersistedRow): T;

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row & PersistedRow>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.fromRow(row) : undefined;
  }

  async save(entity: T): Promise<void> {
    const row = this.toRow(entity);
    const columns = Object.keys(row);
    const values = Object.values(row);
    const next = entity.version + 1;

    if (entity.isNew) {
      const slots = columns.map((_, i) => `$${i + 3}`).join(", ");
      await this.db.execute(
        `INSERT INTO ${this.table} (id, version, ${columns.join(", ")}) VALUES ($1, $2, ${slots})`,
        [entity.id, next, ...values],
      );
    } else {
      const sets = columns.map((c, i) => `${c} = $${i + 4}`).join(", ");
      const affected = await this.db.execute(
        `UPDATE ${this.table} SET version = $1, ${sets} WHERE id = $2 AND version = $3`,
        [next, entity.id, entity.version, ...values],
      );
      if (affected === 0) throw new ConcurrencyError(this.table, entity.id);
    }

    entity.markPersisted(next);
    await this.events.publish(entity.pullEvents());
  }
}
```

كل مخطِّط ملموس الآن بضعة أسطر من الترجمة:

```typescript
type OrderRow = { customer_id: string; status: string; lines: string };

export class OrderMapper extends Mapper<Order, OrderRow> {
  constructor(db: Db, events: EventPublisher) {
    super(db, events, "orders");
  }

  protected toRow(order: Order): OrderRow {
    return { customer_id: order.customerId, status: order.status, lines: JSON.stringify(order.lines) };
  }

  protected fromRow(row: OrderRow & PersistedRow): Order {
    const lines = JSON.parse(row.lines) as OrderLine[];
    return Order.restore(row.id, row.customer_id, row.status as OrderStatus, lines, row.version);
  }
}

// Usage
declare const db: Db;
declare const publisher: EventPublisher;

const orders = new OrderMapper(db, publisher);
const order = new Order(crypto.randomUUID(), "cust-42");
order.addLine({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.place();

await orders.save(order); // INSERT with version 1, then publishes OrderPlaced
const reloaded = await orders.findById(order.id);
console.log(reloaded?.equals(order), reloaded?.version); // true 1
```

إضافة `Customer` تعني الآن كتابة قواعد عمل العميل ومخطِّطًا من عشرة أسطر. وتأتي الهوية، والمساواة، والقفل المتفائل، ونشر الأحداث مجانًا وتتصرف بالطريقة نفسها في كل مكان.

## متى تستخدمه

- حين يحتاج كل صنف في طبقة الحفنة نفسها من السلوكيات، ورأيت مسبقًا نسخًا من ذلك السلوك تنحرف.
- حين تحتاج شيفرة البنية التحتية (المخطِّطات، ووحدة العمل، وسجل التدقيق، والذاكرة المؤقتة) نوعًا مشتركًا تعمل مقابله، مثل «أي كيان».
- حين يكون السلوك المشترك مستقرًا وشاملًا حقًا داخل الطبقة: الهوية، والإصدار، والطوابع الزمنية، وجمع الأحداث.
- حين تريد سير عمل ثابتًا لكل عضو في الطبقة ببضع خطوات متغيرة، وهو ما يعبّر عنه نوع أعلى بطرق قالب جيدًا.
- حين يتوقع إطار عمل مسبقًا صنفًا أساسيًا (أساس نموذج مخطِّط كائنات علائقي، أو أساس متحكم) وتريد مكانًا واحدًا خاصًا بك بين الإطار وأصنافك.

## متى لا تستخدمه

- حين لا ينطبق السلوك «المشترك» إلا على بعض أعضاء الطبقة. فضعه في [المزيج](../المزيج/)، أو دالة مساعدة، أو كائن متعاون بدلًا من فرضه على الجميع.
- حين تحتاج الأصناف خانة وراثتها الأحادية لهرمية نطاق حقيقية، وسيدفع النوع الأعلى تلك الهرمية إلى أشكال محرجة.
- حين يمتد الصنف الأساسي عبر الطبقات (`BaseObject` للمتحكمات، والكيانات، والمخطِّطات على حد سواء). فلا شيء ذو معنى للمشاركة، والاقتران كلفة خالصة.
- حين يكون السلوك مجرد سطرين تستطيع دالة عادية توفيرهما. فالدالة أسهل اختبارًا وإزالة لاحقًا.
- حين تبني تخمينيًا، قبل وجود صنف ثانٍ أو ثالث. فانتظر [قاعدة الثلاثة](../قاعدة-الثلاثة/) ثم [استخراج صنف أعلى](../استخراج-صنف-أعلى/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يعيش السلوك المشترك في مكان واحد بالضبط | يقترن كل صنف فرعي بكل تفصيل في الصنف الأساسي |
| هوية، ومساواة، وسلوك استمرارية متسقة عبر الطبقة | يلمس تغيير الصنف الأساسي الطبقة كلها دفعة واحدة |
| يمكن تحديد أنواع البنية التحتية العامة مقابل النوع الأعلى | يستهلك خانة الوراثة الأحادية في أغلب اللغات |
| الأصناف الجديدة في الطبقة أقصر وتركّز على قواعدها | تميل الأصناف الأساسية إلى النمو مكبات |
| موطن طبيعي لطرق القالب التي تثبّت سير عمل على مستوى الطبقة | يجب أن ينظر القرّاء في مكانين لفهم صنف فرعي |

التوتر المحوري بين إزالة التكرار وتجنب الاقتران الذي تجلبه الوراثة. يدفع نوع أعلى صغير بثلاث أو أربع مسؤوليات راسخة ثمن نفسه سريعًا ونادرًا ما يتغير. ويصبح الكبير الملف الأكثر تعديلًا والأكثر رهبة في قاعدة الشيفرة، حيث يكسر تغيير «صغير» في التدقيق أربعين صنفًا فرعيًا. والانضباط الذي يُبقي النمط سليمًا اختبار عضوية صارم: لا ينتمي عضو إلى النوع الأعلى إلا إن صدق على كل صنف في الطبقة، اليوم، بلا استثناءات أو علامات.

## ملاحظات التنفيذ

- **أبقِه رقيقًا.** يتسع أساس `Entity` جيد لشاشة واحدة. فإن وجدت نفسك تضيف حقلًا منطقيًا لا تضبطه إلا بعض الأصناف الفرعية، فالسلوك ينتمي إلى مكان آخر.
- **نوع أعلى واحد لكل نوع كائن، لا لكل مشروع.** للكيانات وكائنات القيمة دلالات مساواة متعاكسة؛ فامنح كلًّا أساسه.
- **استخدم الخطافات المحمية بدلًا من الضوابط العامة.** في المثال، `record` محمية حتى لا يطلق الأحداث إلا الكيان نفسه، و`markPersisted` الباب الواحد الموثّق الذي تستخدمه طبقة الاستمرارية.
- **استخدم الأنواع العامة لأنواع الهوية.** يتيح `Entity<TId>` لكيان استخدام سلاسل UUID ولآخر استخدام [النوع الموسوم](../النوع-الموسوم/) دون تحويلات.
- **انتبه للمساواة عبر الأصناف الفرعية.** مقارنة `constructor` في `equals` تمنع `Order` و`Invoice` يتشاركان معرّفًا من التساوي، لكنها أيضًا تكسر المساواة لأصناف الوكيل الفرعية التي يولّدها مخطِّط الكائنات العلائقي. قرّر أيهما مهم في مكدسك.
- **فضّل التركيب للميزات المتعامدة.** يقطع التدقيق، والحذف الناعم، ومرشحات تعدد المستأجرين الطبقة بشكل غير متساوٍ. فهي أفضل متعاونات أو [المزيج](../المزيج/) منها حقولًا إضافية في الأساس. وهذا [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/) مطبقًا داخل النمط.
- **اختبر النوع الأعلى مرة واحدة، عبر صنف فرعي اختباري صغير.** ثم تستطيع اختبارات الأصناف الفرعية الوثوق به والتركيز على قواعد العمل.
- **راقب عمق الهرمية.** نوع أعلى للطبقة مع مستوى واحد من الأصناف الملموسة سهل التتبع. وعدة أصناف مجردة وسيطة تقود إلى [مشكلة اليويو](../مشكلة-اليويو/).
- **لا تخلطه بـ[السجل النشط](../السجل-النشط/).** الصنف الأساسي للسجل النشط نوع أعلى للطبقة أيضًا، لكنه يمزج الاستمرارية في كائنات النطاق؛ والنمط هنا يعمل جيدًا بالقدر نفسه مع كائنات نطاق لا تعرف شيئًا عن قاعدة البيانات.

## استخدامات معروفة

- يولّد Ruby on Rails صنف `ApplicationRecord` توسّعه كل نماذج التطبيق و`ApplicationController` توسّعه كل المتحكمات، ما يعطي كل طبقة مكانًا واحدًا للسلوك المشترك بين أساس الإطار وأصناف التطبيق.
- يدعم Django النماذج الأساسية المجردة (`class Meta: abstract = True`) حتى يعرّف المشروع الحقول المشتركة مثل الطوابع الزمنية مرة واحدة لكل نموذج.
- يصف إرشاد معمارية الخدمات المصغرة لـ.NET من Microsoft (تطبيق eShopOnContainers المرجعي) أصناف «seedwork» أساسية مثل `Entity` و`ValueObject` يوسّعها كل صنف نطاق في خدمة.
- يوفر Spring Data الصنفين الأساسيين `AbstractPersistable` و`AbstractAuditable` لكيانات JPA.

## أنماط ذات صلة

- [نموذج النطاق](../نموذج-النطاق/): الطبقة التي تتشارك كياناتها أغلب الأحيان نوعًا أعلى `Entity`.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): كثيرًا ما تتشارك المخطِّطات نوعًا أعلى مخطِّطًا مجردًا يحمل سير عمل التحميل والحفظ.
- [حقل الهوية](../حقل-الهوية/): الهوية التي يملكها نوع الكيان الأعلى عادةً.
- [طريقة القالب](../طريقة-القالب/): كثيرًا ما يثبّت النوع الأعلى سير العمل ويترك خطوات مجردة؛ يقول النوع الأعلى للطبقة أين يجلس الصنف الأساسي، وتقول طريقة القالب كيف يستدعي الأصناف الفرعية.
- [استخراج صنف أعلى](../استخراج-صنف-أعلى/): إعادة الهيكلة التي تُدخل عادةً نوعًا أعلى للطبقة حالما يظهر التكرار.
- [السجل النشط](../السجل-النشط/): الأصناف الأساسية لأطر السجل النشط شكل مألوف أثقل من النوع الأعلى للطبقة.
- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): الثقل المقابل الذي يمنع النوع الأعلى من ابتلاع سلوك لا تحتاجه إلا بعض الأصناف الفرعية.
- [المعمارية الطبقية](../المعمارية-الطبقية/): تعرّف الطبقات التي تحصل كلٌّ منها على نوعها الأعلى.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، «Layer Supertype». <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Layer Supertype»، ملخص الفهرس على martinfowler.com. <https://martinfowler.com/eaaCatalog/layerSupertype.html>
- Martin Fowler، «Seedwork»، martinfowler.com bliki. <https://martinfowler.com/bliki/Seedwork.html>
- Microsoft، «Seedwork (reusable base classes and interfaces for your domain model)»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/seedwork-domain-model-base-classes-interfaces>
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. انظر «Extract Superclass» و«Replace Superclass with Delegate». <https://martinfowler.com/books/refactoring.html>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. «Template Method» ونقاش وراثة الأصناف مقابل تركيب الكائنات.
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. التمييز بين الكيانات وكائنات القيمة الذي يحفّز أنواعًا عليا منفصلة.
- Ruby on Rails Guides، «Active Record Basics». <https://guides.rubyonrails.org/active_record_basics.html>
