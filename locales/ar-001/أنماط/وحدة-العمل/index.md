---
title: وحدة العمل
slug: وحدة-العمل
category: enterprise-application
kind: pattern
summary: احتفظ بقائمة الكائنات التي تنشئها معاملة عمل وتغيّرها وتحذفها، ثم اكتب كل تلك التغييرات إلى قاعدة البيانات معًا دفعة واحدة.
aliases:
  - وحدة العمل
  - Unit of Work
tags:
  - persistence
  - transactions
  - object-relational-mapping
  - databases
  - orm
related:
  - خريطة-الهوية
  - مُخطِّط-البيانات
  - المستودع
  - القفل-المتفائل-دون-اتصال
  - صندوق-الصادر-المعاملاتي
  - السجل-النشط
  - طبقة-الخدمة
---
# وحدة العمل

## ملخص

تتتبع وحدة العمل كل كائن تحمّله عملية عمل، أو تنشئه، أو تعدّله، أو تزيله. فبدلًا من الكتابة إلى قاعدة البيانات كلما تغير شيء، تعمل الشيفرة على الكائنات في الذاكرة، وفي النهاية تطلب من وحدة العمل التثبيت. ثم تفتح وحدة العمل [معاملة قاعدة بيانات](https://en.wikipedia.org/wiki/Database_transaction)، وتصدر الإدراجات، والتحديثات، والحذوفات بترتيب معقول، وتثبّت، فإما أن تحط العملية كاملة أو لا تحط إطلاقًا.

## الغرض

تنسيق كتابة كل التغييرات التي تُجرى خلال معاملة عمل، حتى تصل إلى قاعدة البيانات ذريًا، بالترتيب الصحيح، بأقل عدد ممكن من الرحلات، ودون أن يضطر كل كائن نطاق أو خدمة لإدارة الاستمرارية بنفسه.

## المشكلة

يدفع عميل ثمن سلة بثلاثة أصناف. لكل صنف، يجب أن تجد خدمة المخزون سجل المخزون في أقرب مستودع، وتحجز الكمية، وتنشئ سجل حجز مرتبطًا بالطلب. ويتبين أن الصنف الثالث ناقص المخزون.

إن كتبت كل خطوة إلى قاعدة البيانات أثناء سيرها، يكون حجزان محفوظين مسبقًا حين يخفق الثالث. فتحتاج الآن إلى شيفرة تنظيف للتراجع عنهما، وبين الكتابات والتنظيف قد ترى عملية دفع أخرى مخزونًا ليس متاحًا حقًا. يمكنك تغليف الطريقة كلها في معاملة قاعدة بيانات من البداية، لكن حينها تبقى المعاملة مفتوحة بينما تتخذ الشيفرة القرارات، وتستدعي خدمة تسعير، وتسجّل، ما يحتجز الأقفال أطول بكثير من اللازم.

وهناك أيضًا مسك دفاتر يجب إتقانه. أي الكائنات تغيرت؟ الكائن المحمّل وغير المعدّل ينبغي ألا يُكتب. والكائن المنشأ ثم المزال داخل العملية نفسها ينبغي ألا يصل إلى قاعدة البيانات أبدًا. ويجب إدراج الصفوف الفرعية بعد آبائها وحذفها قبلهم لاستيفاء [السلامة المرجعية](https://en.wikipedia.org/wiki/Referential_integrity). وتناثر ذلك المنطق عبر الخدمات يعني أن كلًّا منها يخطئ فيه قليلًا.

## السياق والقوى المؤثرة

- **معاملات العمل أكبر من العبارات المنفردة.** كثيرًا ما يغيّر إجراء مستخدم واحد عدة كائنات عبر عدة جداول.
- **الذرية متوقعة.** يفترض المستخدمون والأنظمة الأخرى أن الإجراء إما حدث أو لم يحدث.
- **معاملات قاعدة البيانات القصيرة أصح.** احتجاز الأقفال أثناء تشغيل منطق العمل أو الاستدعاءات البعيدة يضر بالإنتاجية ويدعو إلى الجمود.
- **الرحلات تكلّف وقتًا.** كتابة كل تغيير حقل فورًا تضاعف الثرثرة الشبكية.
- **ينبغي ألا تدير كائنات النطاق الاستمرارية.** خاصة مع [مُخطِّط البيانات](../مُخطِّط-البيانات/)، لا تعرف الكائنات كيف تحفظ نفسها، فيجب أن يتذكر شيء آخر حفظها.
- **الترتيب مهم.** تتطلب المفاتيح الأجنبية وقيود التفرد الإدراجات، والتحديثات، والحذوفات في تسلسل معين.

## الحل

أنشئ كائنًا يعيش طوال معاملة عمل واحدة (عادةً طلب واحد أو أمر واحد) ويسجّل التغييرات في ثلاث قوائم:

- **الكائنات الجديدة**، تُسجَّل عند إنشائها، لتُدرج.
- **الكائنات المتسخة**، تُسجَّل عند تغييرها، لتُحدَّث.
- **الكائنات المزالة**، تُسجَّل عند حذفها، لتُحذف.

حين ينتهي منطق العمل، يستدعي المستدعي `commit`. فتفتح وحدة العمل معاملة قاعدة بيانات، وتطلب من المخطِّط المناسب إدراج كل كائن مسجّل، أو تحديثه، أو حذفه بترتيب آمن، وتثبّت المعاملة. وإن أخفق أي شيء، تتراجع ولا يُكتب شيء. وإن رمى منطق العمل استثناءً قبل التثبيت، فلم يُكتب شيء أصلًا.

هناك ثلاث طرق لتعرف وحدة العمل بالتغييرات:

- **تسجيل المستدعي**: الشيفرة التي تغيّر كائنًا تستدعي أيضًا `registerDirty`. صريح، وسهل النسيان.
- **تسجيل الكائن**: يسجّل كائن النطاق نفسه من داخل معيِّناته أو طرقه. موثوق، لكنه يقرن النطاق بوحدة العمل.
- **مقارنة اللقطات**: تحتفظ وحدة العمل بنسخة من الحالة الأصلية لكل كائن محمّل وتقارن عند التثبيت. وهذا ما تفعله أغلب مخطِّطات الكائنات العلائقية (ORM) الحديثة؛ لا يحتاج استدعاءات تسجيل ويكلّف ذاكرة ومعالجة عند التثبيت.

المشاركون:

- **وحدة العمل**: قوائم التغييرات، ومنطق التثبيت، وحد المعاملة.
- **المخطِّطات**: كائنات لكل نوع تعرف كيف تُدرج، وتحدّث، وتحذف.
- **كائنات النطاق**: الأشياء التي تُغيَّر.
- **شيفرة التطبيق**: [طبقة الخدمة](../طبقة-الخدمة/) أو معالج أوامر يعرّف أين تبدأ معاملة العمل وتنتهي.

كثيرًا ما تُخلط وحدة العمل بجارين. معاملة قاعدة البيانات هي الحد الذري منخفض المستوى الذي تستخدمه وحدة العمل وقت التثبيت؛ وتمتد وحدة العمل نفسها عبر الجزء الذي في الذاكرة من العملية أيضًا. وتضمن [خريطة الهوية](../خريطة-الهوية/) أن يُحمّل كل صف كائنًا واحدًا؛ فهي تجيب عن «هل لديّ هذا مسبقًا؟»، بينما تجيب وحدة العمل عن «ماذا أحتاج إلى أن أكتب؟». ويعيش الاثنان عادةً في كائن الجلسة نفسه، لكنهما يحلان مشكلتين مختلفتين.

## البنية

```mermaid
sequenceDiagram
    participant S as Service
    participant U as UnitOfWork
    participant M as Mappers
    participant D as Database
    S->>M: find stock items
    M->>D: SELECT
    S->>S: item.reserve(qty)
    S->>U: registerDirty(item)
    S->>U: registerNew(reservation)
    S->>U: commit()
    U->>D: BEGIN
    U->>M: insert new, update dirty, delete removed
    M->>D: INSERT, UPDATE, DELETE
    U->>D: COMMIT
```

تقرأ الخدمة ما تحتاجه وتغيّر الكائنات بحرية في الذاكرة، مخبرة وحدة العمل بما حدث. ولا تحدث أي كتابات حتى `commit`. ثم، داخل معاملة قاعدة بيانات واحدة قصيرة، ترسل وحدة العمل كل تغيير إلى المخطِّط الصحيح وتثبّت. وإن رمت الخدمة استثناءً قبل التثبيت، تُتجاهل وحدة العمل ولا تعلم قاعدة البيانات شيئًا.

## مثال

تستخدم وحدة العمل أدناه تسجيل المستدعي، وتفوّض SQL إلى مخطِّطات لكل نوع، ولا تفتح معاملة قاعدة بيانات إلا وقت التثبيت.

```typescript
export interface Database {
  query<Row>(sql: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Database) => Promise<T>): Promise<T>;
}

export interface Entity {
  readonly id: string;
}

export interface Mapper<T extends Entity> {
  insert(entity: T, tx: Database): Promise<void>;
  update(entity: T, tx: Database): Promise<void>;
  delete(entity: T, tx: Database): Promise<void>;
}

type EntityClass<T extends Entity> = abstract new (...args: never[]) => T;

export class UnitOfWork {
  private readonly newObjects = new Set<Entity>();
  private readonly dirtyObjects = new Set<Entity>();
  private readonly removedObjects = new Set<Entity>();
  private readonly mappers = new Map<object, Mapper<Entity>>();
  // Insert parents before children; delete in reverse.
  private readonly order: object[] = [];

  constructor(private readonly db: Database) {}

  registerMapper<T extends Entity>(type: EntityClass<T>, mapper: Mapper<T>): this {
    this.mappers.set(type, mapper as Mapper<Entity>);
    this.order.push(type);
    return this;
  }

  registerNew(entity: Entity): void {
    if (this.dirtyObjects.has(entity) || this.removedObjects.has(entity)) {
      throw new Error(`Entity ${entity.id} is already tracked`);
    }
    this.newObjects.add(entity);
  }

  registerDirty(entity: Entity): void {
    if (this.removedObjects.has(entity)) throw new Error(`Entity ${entity.id} was removed`);
    if (!this.newObjects.has(entity)) this.dirtyObjects.add(entity);
  }

  registerRemoved(entity: Entity): void {
    if (this.newObjects.delete(entity)) return; // never persisted, nothing to delete
    this.dirtyObjects.delete(entity);
    this.removedObjects.add(entity);
  }

  async commit(): Promise<void> {
    await this.db.transaction(async (tx) => {
      for (const e of this.sorted(this.newObjects)) await this.mapperFor(e).insert(e, tx);
      for (const e of this.sorted(this.dirtyObjects)) await this.mapperFor(e).update(e, tx);
      for (const e of this.sorted(this.removedObjects).reverse()) await this.mapperFor(e).delete(e, tx);
    });
    this.newObjects.clear();
    this.dirtyObjects.clear();
    this.removedObjects.clear();
  }

  private sorted(entities: Set<Entity>): Entity[] {
    return [...entities].sort(
      (a, b) => this.order.indexOf(a.constructor) - this.order.indexOf(b.constructor),
    );
  }

  private mapperFor(entity: Entity): Mapper<Entity> {
    const mapper = this.mappers.get(entity.constructor);
    if (!mapper) throw new Error(`No mapper for ${entity.constructor.name}`);
    return mapper;
  }
}
```

نطاق المخزون ومخطِّطاته. يستخدم مخطِّط المخزون عمود إصدار، فتجعل عملية دفع متزامنة غيّرت الصف نفسه التثبيت كله يتراجع (انظر [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/)).

```typescript
export class StockItem implements Entity {
  constructor(
    readonly id: string,
    readonly sku: string,
    public onHand: number,
    public reserved: number,
    public version: number,
  ) {}

  get available(): number {
    return this.onHand - this.reserved;
  }

  reserve(quantity: number): void {
    if (quantity > this.available) {
      throw new Error(`Insufficient stock for ${this.sku}: wanted ${quantity}, have ${this.available}`);
    }
    this.reserved += quantity;
  }
}

export class Reservation implements Entity {
  readonly id = crypto.randomUUID();
  constructor(readonly orderId: string, readonly stockItemId: string, readonly quantity: number) {}
}

export class StockItemMapper implements Mapper<StockItem> {
  constructor(private readonly db: Database) {}

  async findBySku(sku: string): Promise<StockItem> {
    const [row] = await this.db.query<{ id: string; on_hand: number; reserved: number; version: number }>(
      "SELECT id, on_hand, reserved, version FROM stock_items WHERE sku = $1",
      [sku],
    );
    if (!row) throw new Error(`Unknown SKU ${sku}`);
    return new StockItem(row.id, sku, row.on_hand, row.reserved, row.version);
  }

  async insert(item: StockItem, tx: Database): Promise<void> {
    await tx.query(
      "INSERT INTO stock_items (id, sku, on_hand, reserved, version) VALUES ($1, $2, $3, $4, 1)",
      [item.id, item.sku, item.onHand, item.reserved],
    );
  }

  async update(item: StockItem, tx: Database): Promise<void> {
    const rows = await tx.query(
      "UPDATE stock_items SET on_hand = $2, reserved = $3, version = version + 1 " +
        "WHERE id = $1 AND version = $4 RETURNING id",
      [item.id, item.onHand, item.reserved, item.version],
    );
    if (rows.length === 0) throw new Error(`Stock item ${item.sku} was changed concurrently`);
    item.version += 1;
  }

  async delete(item: StockItem, tx: Database): Promise<void> {
    await tx.query("DELETE FROM stock_items WHERE id = $1", [item.id]);
  }
}

export const reservationMapper: Mapper<Reservation> = {
  async insert(r, tx) {
    await tx.query(
      "INSERT INTO reservations (id, order_id, stock_item_id, quantity) VALUES ($1, $2, $3, $4)",
      [r.id, r.orderId, r.stockItemId, r.quantity],
    );
  },
  async update() {
    throw new Error("Reservations are immutable");
  },
  async delete(r, tx) {
    await tx.query("DELETE FROM reservations WHERE id = $1", [r.id]);
  },
};
```

لا تكتب خدمة الدفع مباشرة أبدًا. فإن كان الصنف الثالث ناقصًا، ترمي `reserve` استثناءً، ولا تُستدعى `commit` أبدًا، ولا يوجد أي حجز.

```typescript
async function reserveForOrder(
  db: Database,
  orderId: string,
  lines: { sku: string; quantity: number }[],
): Promise<void> {
  const stockItems = new StockItemMapper(db);
  const uow = new UnitOfWork(db)
    .registerMapper(StockItem, stockItems)
    .registerMapper(Reservation, reservationMapper);

  for (const line of lines) {
    const item = await stockItems.findBySku(line.sku);
    item.reserve(line.quantity); // may throw: nothing has been written yet
    uow.registerDirty(item);
    uow.registerNew(new Reservation(orderId, item.id, line.quantity));
  }

  await uow.commit(); // one short transaction: updates and inserts together
}
```

ترتيب تسجيل المخطِّطات يعمل أيضًا ترتيبَ تبعية: تُكتب أصناف المخزون قبل الحجوزات التي تشير إليها، وتعمل الحذوفات بالاتجاه المعاكس.

## متى تستخدمه

- حين تغيّر عملية عمل واحدة عدة كائنات أو جداول ويجب أن تكون ذرية.
- حين تستخدم [مُخطِّط البيانات](../مُخطِّط-البيانات/) أو [المستودع](../المستودع/)، فلا تستطيع كائنات النطاق حفظ نفسها ويجب أن يتذكر شيء ما يُكتب.
- حين تريد أن تكون معاملات قاعدة البيانات قصيرة، لا تُفتح إلا بعد اتخاذ القرارات.
- حين تريد تجميع الكتابات لتقليل الرحلات، أو ترتيبها لاستيفاء المفاتيح الأجنبية.
- حين تحتاج إلى مكان واحد لإضافة سلوك تثبيت شامل: فحوص القفل المتفائل، أو سجلات التدقيق، أو رسائل صندوق الصادر.

## متى لا تستخدمه

- حين تغيّر كل عملية صفًا واحدًا. فالتحديث المباشر، أو `save` في [السجل النشط](../السجل-النشط/)، أوضح.
- حين يمتد العمل عبر عدة خدمات أو قواعد بيانات. لا تستطيع وحدة العمل جعل ذلك ذريًا؛ فاستخدم [الملحمة](../الملحمة/) أو [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/) بدلًا من ذلك.
- للمحادثات طويلة التشغيل حيث يعدّل المستخدمون على مدى دقائق أو ساعات. فإبقاء وحدة عمل مفتوحة عبر الطلبات يحتجز كائنات قديمة؛ استخدم [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) ووحدة عمل جديدة لكل طلب.
- لعمليات البيانات الجماعية على آلاف الصفوف. فتتبع كل كائن في الذاكرة هدر؛ استخدم SQL قائمًا على المجموعات.
- حين يوفّر مخطِّط الكائنات العلائقي لديك واحدة مسبقًا (وأغلبها يفعل). فلا تكتب واحدة خاصة بك إلا حين تبني طبقة الاستمرارية بنفسك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تثبّت عمليات العمل ذريًا بمعاملة واحدة قصيرة | كائن آخر يُمرَّر عبر الخدمات، أو يُحدَّد نطاقه لكل طلب |
| تبقى شيفرة النطاق والخدمات خالية من استدعاءات الاستمرارية | التغييرات غير مرئية لقاعدة البيانات حتى التثبيت، ما يفاجئ الناس |
| يمكن تجميع الكتابات وترتيبها للقيود | تسجيل المستدعي سهل النسيان؛ ومقارنة اللقطات تكلّف ذاكرة ومعالجة |
| نقطة خطاف واحدة للقفل، والتدقيق، والأحداث | تراكم وحدات العمل طويلة العمر كائنات قديمة وذاكرة |
| لا يُكتب شيء إن أخفق منطق العمل في المنتصف | تظهر الأخطاء عند التثبيت، بعيدًا عن الشيفرة التي سببتها |

التوتر المحوري بين الكتابة المؤجلة والفورية. تأجيل كل الكتابات إلى تثبيت واحد يمنح الذرية، والمعاملات القصيرة، وشيفرة نطاق نظيفة. والتأجيل نفسه يعني أن انتهاك قيد أو تعارض تزامن يظهر وقت التثبيت، بعيدًا عن السطر الذي سببه، وأن الاستعلامات التي تعمل قبل التثبيت لا ترى التغييرات المعلقة ما لم تفرّغ وحدة العمل أولًا. وتقبل أغلب الفرق تلك المقايضة: حدّد نطاق وحدة عمل واحدة لكل طلب أو أمر، وثبّت مرة واحدة في النهاية، وعامل إخفاقات التثبيت نتيجةً عادية يعالجها المستدعي.

## ملاحظات التنفيذ

- **حدّد نطاقها بمعاملة عمل واحدة.** واحدة لكل طلب HTTP، أو رسالة، أو معالج أوامر. ولا تشارك واحدة عبر الخيوط أو تحتفظ بها في متغير عام.
- **اقرنها بخريطة هوية.** إن أمكن تحميل الصف نفسه كائنين، قد تكتب وحدة العمل تحديثات متعارضة. وتجمع أغلب مخطِّطات الكائنات العلائقية الاثنين في «جلسة» أو «سياق».
- **رتّب الكتابات.** أدرج الآباء قبل الأبناء، واحذف الأبناء قبل الآباء. وتحسب مخطِّطات الكائنات العلائقية الحقيقية هذا من المفاتيح الأجنبية في الربط.
- **فرّغ قبل الاستعلامات عند الحاجة.** إن استعلمت الشيفرة قاعدة البيانات بعد تغيير الكائنات، قد «يفرّغ تلقائيًا» مخطِّط الكائنات العلائقي التغييرات المعلقة داخل المعاملة المفتوحة أولًا. فاعرف هل يفعل مخطِّطك ذلك.
- **اجعل التثبيت مكان الآثار الجانبية.** سجّل أحداث النطاق أو صفوف صندوق الصادر في المعاملة نفسها (انظر [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/))، ولا تنشر إلا بعد نجاح التثبيت.
- **اختبر بمزيف.** وحدة عمل مزيفة تسجّل التسجيلات تُبقي اختبارات الخدمات سريعة وخالية من قاعدة البيانات.

## استخدامات معروفة

- يعمل `Session` في Hibernate و`EntityManager` في JPA وحدتَي عمل: تُفحص الكيانات المُدارة بحثًا عن التغيير وتُفرَّغ عند التثبيت.
- يتتبع `DbContext` في Entity Framework Core التغييرات ويكتبها عند `SaveChanges`.
- يُوثَّق `Session` في SQLAlchemy صراحةً وحدةَ عمل، بـ`flush` و`commit`.
- يُدعم `EntityManager` في Doctrine ORM بصنف اسمه حرفيًا `UnitOfWork`.
- يطبّق MikroORM لـTypeScript النمط ويوثّقه بذلك الاسم.

## أنماط ذات صلة

- [خريطة الهوية](../خريطة-الهوية/): تضمن كائنًا واحدًا لكل صف؛ وتعتمد عليها وحدة العمل لتجنب الكتابات المتعارضة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): يجري SQL الفعلي لكل كائن وقت التثبيت.
- [المستودع](../المستودع/): واجهة شبيهة بالمجموعة لتحميل التجميعات وإضافتها؛ وكثيرًا ما تسجّل المستودعات كائناتها في وحدة عمل.
- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): فحوص الإصدار التي تشغّلها وحدة العمل عند التثبيت لاكتشاف التعديلات المتزامنة.
- [صندوق الصادر المعاملاتي](../صندوق-الصادر-المعاملاتي/): يكتب الرسائل الصادرة في التثبيت نفسه حتى لا تختلف الأحداث والحالة أبدًا.
- [طبقة الخدمة](../طبقة-الخدمة/): تعرّف أين تبدأ كل وحدة عمل وتنتهي.
- [السجل النشط](../السجل-النشط/): البديل الذي يحفظ فيه كل كائن نفسه، بلا تتبع مركزي.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. يعرّف الفصل 11 وحدة العمل، بما في ذلك تسجيل المستدعي وتسجيل الكائن. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Unit of Work»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/unitOfWork.html>
- Harry Percival وBob Gregory، *Architecture Patterns with Python*، O'Reilly Media، 2020. الفصل 6، «Unit of Work Pattern». <https://www.cosmicpython.com/book/chapter_06_uow.html>
- توثيق SQLAlchemy، «Session Basics». <https://docs.sqlalchemy.org/en/20/orm/session_basics.html>
- Microsoft، «Change Tracking in EF Core». <https://learn.microsoft.com/en-us/ef/core/change-tracking/>
- توثيق Doctrine ORM، «Doctrine Internals explained»، يتناول UnitOfWork الخاص به. <https://www.doctrine-project.org/projects/doctrine-orm/en/latest/reference/unitofwork.html>
- توثيق MikroORM، «Unit of Work». <https://mikro-orm.io/docs/unit-of-work>
- Microsoft، «Design the infrastructure persistence layer»، .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-design>
- ويكيبيديا، «Unit of work». <https://en.wikipedia.org/wiki/Unit_of_work>
