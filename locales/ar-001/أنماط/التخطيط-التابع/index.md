---
title: التخطيط التابع
slug: التخطيط-التابع
category: enterprise-application
kind: pattern
summary: دع مخطِّط المالك يحمّل ويحفظ صنفًا تابعًا ليست له هوية خاصة، فلا يحتاج التابع أبدًا إلى مخطِّط، أو حقل هوية، أو تتبع تغييرات منفصل.
aliases:
  - التخطيط التابع
  - المجموعة المملوكة
  - مجموعة العناصر
  - Dependent Mapping
  - Owned Collection
  - Element Collection
tags:
  - object-relational-mapping
  - persistence
  - aggregates
  - relational-databases
related:
  - تخطيط-المفتاح-الأجنبي
  - القيمة-المضمّنة
  - التجميعة
  - مُخطِّط-البيانات
  - وحدة-العمل
  - حقل-الهوية
  - كائن-القيمة
  - القفل-المتفائل-دون-اتصال
---
# التخطيط التابع

## ملخص

يضع التخطيط التابع صنفًا مسؤولًا عن حفظ صنف آخر. فالتابع (بند طلب، أو محطة مسار، أو صنف فاتورة) ينتمي إلى مالك واحد بالضبط ولا معنى له وحده، فلا يحصل على مخطِّط، ولا [حقل الهوية](../حقل-الهوية/) خاص، ولا مدخل في خريطة الهوية. ويحمّل مخطِّط المالك التوابع مع المالك، وعند الحفظ، يحذفها عادةً ويعيد كتابتها جملة.

## أسماء أخرى

المجموعة المملوكة أو مجموعة العناصر. تسمّي Java Persistence API مجموعة التوابع القابلة للتضمين `@ElementCollection`، ويسمّيها Entity Framework Core أنواع الكيانات المملوكة حين تُربط بـ`OwnsMany`.

## الغرض

تبسيط الاستمرارية للكائنات التي لا يُوصل إليها إلا عبر مالك واحد، بجعل المالك مسؤولًا عن دورة حياتها الكاملة في قاعدة البيانات.

## المشكلة

لنظام مشتريات أوامر شراء، ولكل أمر بنود: SKU، وكمية، وسعر وحدة. والبند بلا معنى خارج أمره. لا أحد يبحث عن «البند 3» مباشرة، ولا كائن آخر يحمل إشارة إليه، وحين يُحذف الأمر، تذهب بنوده معه.

إن ربطت البنود كأي كيان آخر، تدفع ثمن آليات لا تحتاجها. يحصل كل بند على مفتاح بديل، ومخطِّط، وخانة في خريطة الهوية، وتسجيل في [وحدة العمل](../وحدة-العمل/) لكل إدراج، وتحديث، وحذف. ويجب أن تتذكر الشيفرة التي تعدّل كمية تمييز البند متسخًا. ويجب أن تتذكر الشيفرة التي تزيل بندًا تمييزه للحذف. وحين يعيد مشترٍ ترتيب البنود، ويحذف اثنين، ويضيف واحدًا، يجب أن يستنتج المخطِّط تسلسلًا دقيقًا من التحديثات والحذوفات عبر الصفوف. وكل خطوة من تلك مكان لخلل، ولا يخدم أيٌّ منها متطلبًا حقيقيًا، لأن الشيء الوحيد الذي يفعله أي أحد بالبنود تحميلها وحفظها مع الأمر.

## السياق والقوى المؤثرة

- **للابن مالك واحد، مدى الحياة.** لا يُشارك أبدًا، ولا يُنقل إلى مالك آخر أبدًا، ولا يُشار إليه من مكان آخر أبدًا.
- **يُقرأ الابن ويُكتب عبر المالك.** لا استعلام، ولا شاشة، ولا خدمة تحمّله وحده.
- **التتبع الدقيق للتغييرات مكلف.** تتبع الحالة المتسخة لكل ابن منفصلًا يضاعف شيفرة المخطِّط ومدخلات وحدة العمل.
- **إعادة الكتابة جملةً تكلّف كتابات.** حذف كل البنود وإعادة إدراجها عند كل حفظ يجري إدخالًا وإخراجًا أكثر من اللازم تمامًا.
- **قواعد الاتساق تمتد عبر المالك والأبناء.** تشمل إجمالي الأمر، وحدود البنود، وفحوص الائتمان البنود كلها دفعة واحدة، فينبغي أن تتغير معًا.
- **ستُغرى شيفرة أخرى بالوصول إلى الداخل.** إن حمل شيء خارج المالك إشارة إلى تابع، قد يُبطلها الحفظ جملةً بصمت.

## الحل

امنح مخطِّط المالك كل المسؤولية عن التوابع.

- **التحميل.** حين يُحمّل المالك، يحمّل المخطِّط توابعه في العملية نفسها، إما بربط أو باستعلام ثانٍ مفهرس بمعرّف المالك، ويبنيها كائنات عادية داخل المالك.
- **الحفظ.** حين يُدرج المالك، يدرج المخطِّط توابعه. وحين يُحدَّث المالك، يحذف المخطِّط كل صفوف التوابع للمالك ويدرج الحالية. وحين يُحذف المالك، تُحذف التوابع أيضًا، عادةً بمفتاح أجنبي متتالٍ.
- **تتبع التغييرات.** لا تُسجَّل التوابع في وحدة العمل. وأي تغيير على تابع يمر عبر طريقة على المالك، تميّز المالك متسخًا. والمالك وحدة الاستمرارية.
- **الهوية.** تحتاج صفوف التوابع إلى مفتاح في قاعدة البيانات، لكنه يمكن أن يكون مشتقًا: مفتاح المالك زائد موضع أو رقم بند. ولا تُطلب هوية في الذاكرة، ما يجعل التوابع مرشحة جيدة لـ[كائن القيمة](../كائن-القيمة/) غير قابلة للتغيير.

المشاركون:

- **المالك** (`PurchaseOrder`)، كيان بحقل هوية.
- **التابع** (`OrderLine`)، لا يُوصل إليه إلا عبر المالك.
- **مخطِّط المالك**، يقرأ الجدولين ويكتبهما.

النمط جانب الاستمرارية من [التجميعة](../التجميعة/) في التصميم الموجه بالنطاق: المالك جذر التجميعة، والتوابع داخليات لا يجوز للعالم الخارجي الإشارة إليها.

## البنية

```mermaid
classDiagram
  class PurchaseOrder {
    +id: number
    +supplierId: number
    +version: number
    +lines: OrderLine[]
    +addLine()
    +changeQuantity()
    +removeLine()
  }
  class OrderLine {
    +sku: string
    +quantity: number
    +unitPriceCents: number
  }
  class PurchaseOrderMapper {
    +find(id)
    +insert(order)
    +update(order)
  }
  PurchaseOrder *-- "0..*" OrderLine : owns
  PurchaseOrderMapper ..> PurchaseOrder : loads and saves
  PurchaseOrderMapper ..> OrderLine : loads and saves
```

معيّن التركيب هو الجزء المهم: لا يوجد البند إلا داخل أمره. ولا يوجد `OrderLineMapper`. وفي قاعدة البيانات، لـ`purchase_order_lines` مفتاح أجنبي إلى `purchase_orders` مع `ON DELETE CASCADE` ومفتاح أساسي `(order_id, line_no)`، حيث `line_no` الموضع الذي يسنده المخطِّط عند الحفظ.

## مثال

البنود قيم غير قابلة للتغيير. ويمر كل تغيير عبر الأمر، الذي يتتبع علامة اتساخه. ويعيد المخطِّط كتابة البنود داخل المعاملة نفسها التي تحدّث الترويسة، ويستخدم عمود إصدار لاكتشاف التعديلات المتزامنة.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("quantity must be a positive integer");
  }

  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class PurchaseOrder {
  private dirty = false;

  constructor(
    readonly id: number,
    readonly supplierId: number,
    readonly version: number,
    private lines: OrderLine[],
  ) {}

  get items(): readonly OrderLine[] {
    return this.lines;
  }

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.totalCents, 0);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    if (this.lines.length >= 200) throw new Error("an order holds at most 200 lines");
    this.lines = [...this.lines, new OrderLine(sku, quantity, unitPriceCents)];
    this.dirty = true;
  }

  changeQuantity(sku: string, quantity: number): void {
    this.lines = this.lines.map((l) => (l.sku === sku ? new OrderLine(l.sku, quantity, l.unitPriceCents) : l));
    this.dirty = true;
  }

  removeLine(sku: string): void {
    this.lines = this.lines.filter((l) => l.sku !== sku);
    this.dirty = true;
  }
}

type OrderRow = { id: number; supplier_id: number; version: number };
type LineRow = { sku: string; quantity: number; unit_price_cents: number };

class PurchaseOrderMapper {
  constructor(private readonly db: Sql) {}

  async find(id: number): Promise<PurchaseOrder | undefined> {
    const [row] = await this.db.query<OrderRow>(
      "SELECT id, supplier_id, version FROM purchase_orders WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    const lines = await this.db.query<LineRow>(
      "SELECT sku, quantity, unit_price_cents FROM purchase_order_lines WHERE order_id = $1 ORDER BY line_no",
      [id],
    );
    return new PurchaseOrder(
      row.id,
      row.supplier_id,
      row.version,
      lines.map((l) => new OrderLine(l.sku, l.quantity, l.unit_price_cents)),
    );
  }

  async update(order: PurchaseOrder): Promise<void> {
    if (!order.isDirty) return;
    await this.db.transaction(async (tx) => {
      const bumped = await tx.query<{ id: number }>(
        "UPDATE purchase_orders SET version = version + 1, total_cents = $3 WHERE id = $1 AND version = $2 RETURNING id",
        [order.id, order.version, order.totalCents],
      );
      if (bumped.length === 0) throw new Error(`Purchase order ${order.id} was changed by someone else`);

      // Dependents have no identity to track, so replace them wholesale.
      await tx.query("DELETE FROM purchase_order_lines WHERE order_id = $1", [order.id]);
      await this.insertLines(tx, order);
    });
  }

  private async insertLines(tx: Sql, order: PurchaseOrder): Promise<void> {
    const lines = order.items;
    if (lines.length === 0) return;
    await tx.query(
      `INSERT INTO purchase_order_lines (order_id, line_no, sku, quantity, unit_price_cents)
       SELECT $1, n, sku, qty, price
         FROM unnest($2::int[], $3::text[], $4::int[], $5::int[]) AS t(n, sku, qty, price)`,
      [
        order.id,
        lines.map((_, i) => i + 1),
        lines.map((l) => l.sku),
        lines.map((l) => l.quantity),
        lines.map((l) => l.unitPriceCents),
      ],
    );
  }
}

// Usage: a buyer edits a draft order.
export async function reviseDraft(db: Sql, orderId: number): Promise<number> {
  const mapper = new PurchaseOrderMapper(db);
  const order = await mapper.find(orderId);
  if (!order) throw new Error(`No purchase order ${orderId}`);

  order.changeQuantity("BOLT-M8-50", 400);
  order.removeLine("WASHER-M8");
  order.addLine("NUT-M8", 400, 4);

  await mapper.update(order);
  return order.totalCents;
}
```

لاحظ ما هو مفقود. لا `OrderLineMapper`، ولا معرّفات بنود في الذاكرة، ولا علامات اتساخ لكل بند. ويحرس الأمر ثوابته (حد 200 بند، والكميات الموجبة) ويعامل المخطِّط الأمر كله وحدةً واحدة. ويحمي فحص الإصدار على صف الترويسة البنود أيضًا، لأن لا أحد يستطيع إعادة كتابة البنود دون رفع إصدار الترويسة؛ وهذا مثال صغير على [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/) مطبقًا على مستوى المالك.

## متى تستخدمه

- حين يكون للكائنات الفرعية مالك واحد بالضبط طوال حياتها: بنود الطلبات، وأصناف الفواتير، ومحطات المسارات، ومكونات الوصفات، ومدخلات تاريخ العناوين.
- حين لا يحمل شيء خارج المالك إشارة إلى ابن، ولا يحمّل أي استعلام الأبناء دون مالكهم.
- حين تكون المجموعات صغيرة إلى متوسطة، فتكون إعادة كتابتها عند الحفظ رخيصة.
- حين تنمذج تجميعة في التصميم الموجه بالنطاق وتريد أن يطابق حد الاستمرارية حد الاتساق.
- حين يكون الأبناء قيمًا بطبيعتهم، وتود جعلهم غير قابلين للتغيير.

## متى لا تستخدمه

- حين تحتاج كائنات أخرى إلى الإشارة إلى الابن مباشرة، مثل شحنة تشير إلى بنود طلب محددة. فالابن يحتاج الآن إلى هوية خاصة؛ اربطه بـ[تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/).
- حين تكون المجموعة كبيرة (آلاف الصفوف) أو تتغير عنصرًا عنصرًا بمعدل عالٍ. فيولّد الحذف وإعادة الإدراج حركة كتابة ثقيلة وتنازعًا على الأقفال؛ فتتبّع التغييرات لكل صف بدلًا من ذلك.
- حين تكون صفوف الأبناء هدف مفاتيح أجنبية لجداول أخرى أو لمُطلِقات تدقيق تعامل الحذف والإدراج حذوفات حقيقية.
- حين يكون «الابن» قيمة واحدة ببضعة حقول لا مجموعة. فـ[القيمة المضمّنة](../القيمة-المضمّنة/) تخزنها في صف المالك بلا جدول ثانٍ.
- حين تستعلم التقارير والخدمات الأخرى الأبناء بكثافة وحدهم. فسترى أرقام البنود تتبدل عند كل حفظ، ما قد يكسر افتراضاتها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| مخطِّط واحد لكل تجميعة؛ لا مخطِّطات، ولا حقول هوية، ولا مدخلات خريطة هوية للأبناء. | كل حفظ للمالك يعيد كتابة كل أبنائه، حتى إن تغير واحد. |
| ينهار تتبع التغييرات إلى علامة اتساخ واحدة على المالك. | لا يمكن الإشارة إلى الأبناء من الخارج، ويجب فرض ذلك بالعرف أو التصميم. |
| يمكن أن تكون التوابع قيمًا غير قابلة للتغيير، ما يزيل فئة من أخطاء التسمية المستعارة. | يرى التاريخ على مستوى الصف والمُطلِقات حذوفات وإدراجات بدلًا من تحديثات. |
| يحمي القفل على مستوى المالك التجميعة كلها باتساق. | تُعاد إسناد أرقام البنود أو المواضع عند الحفظ، فليست معرّفات مستقرة. |
| يتوافق التحميل والحفظ مع حد الاتساق في النطاق. | تجعل المجموعات الكبيرة النهج الجملي بطيئًا. |

التوتر المحوري بين الدقة والبساطة. يمنحك تتبع كل صف ابن منفردًا أقل كتابات وهويات صفوف مستقرة، ويكلّف شيفرة كثيرة وأخطاء كثيرة. ويتخلى التخطيط التابع عن تلك الدقة عن قصد: المالك الشيء الوحيد ذو الهوية، ويُعاد كتابة أبنائه كتلةً. ويؤتي الرهان ثماره حين يكون الأبناء قليلي العدد، وخاصين بمالكهم، ويُعالجون دائمًا معًا، وهذا بالضبط شكل التجميعة حسنة التصميم.

## ملاحظات التنفيذ

- **وجّه كل التغييرات عبر المالك.** اكشف المجموعة للقراءة فقط (`readonly OrderLine[]`) وامنح المالك طرقًا للتعديلات. فإن استطاع المستدعون الدفع إلى المصفوفة، لا يستطيع المالك معرفة أنه متسخ.
- **اجعل التوابع غير قابلة للتغيير** حين تستطيع. استبدال بند بدلًا من تعديله يعني ألا تستطيع إشارة قديمة تغييره من وراء ظهر المالك.
- **قارن بدلًا من إعادة الكتابة** إن نمت المجموعة. تستطيع الاحتفاظ بقواعد الملكية في التخطيط التابع مع حساب الإدراجات، والتحديثات، والحذوفات بالمقارنة مع لقطة مأخوذة وقت التحميل.
- **استخدم الحذوفات المتتالية** على المفتاح الأجنبي لجدول التوابع حتى لا يترك حذف المالك يتامى.
- **تداخل بحذر.** يمكن لتابع أن يملك توابع خاصة (محطة مسار بنوافذ توصيلها). ويعالج مخطِّط الجذر كل المستويات، فأبقِ العمق ضحلًا.
- **اختبر برحلة ذهاب وإياب.** حمّل مالكًا، وغيّره، واحفظ، وأعد التحميل، وقارن. يلتقط ذلك أخطاء الترتيب والأعمدة المنسية أسرع من اختبارات الوحدة لـSQL المخطِّط.

## استخدامات معروفة

- يربط `@ElementCollection` في Java Persistence API مجموعة من القيم الأساسية أو القابلة للتضمين بجدول مجموعة يملكه الكيان، بلا هوية كيان منفصلة. وللمجموعات غير المرتبة بلا مفتاح، يعيد Hibernate عمومًا إنشاء صفوف المجموعة حين تتغير، وهي استراتيجية الحذف وإعادة الإدراج نفسها.
- تخزّن أنواع الكيانات المملوكة في Entity Framework Core بـ`OwnsMany` المجموعات المملوكة في جدول منفصل، تُحمّل وتُحفظ عبر المالك.
- تضمّن قواعد البيانات المستندية مثل MongoDB مصفوفات الأبناء داخل المستند الأب، ما يمنح دلالات الملكية نفسها بتخطيط تخزين مختلف.

## أنماط ذات صلة

- [التجميعة](../التجميعة/): مفهوم التصميم الموجه بالنطاق الذي يطبّقه التخطيط التابع في طبقة الاستمرارية.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): التخطيط العام للأبناء ذوي الهوية الخاصة الذين يستطيعون الانتقال بين المالكين.
- [القيمة المضمّنة](../القيمة-المضمّنة/): تخزّن قيمة تابعة واحدة في صف المالك نفسه بدلًا من جدول فرعي.
- [كائن القيمة](../كائن-القيمة/): الشكل الطبيعي للتوابع، لأنها لا تحتاج هوية.
- [حقل الهوية](../حقل-الهوية/): يحتاجه المالك، لا توابعه.
- [وحدة العمل](../وحدة-العمل/): تتتبع المالك فقط؛ ولا تُسجَّل التوابع أبدًا.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): مخطِّط بيانات المالك يقوم بكل العمل.
- [القفل المتفائل دون اتصال](../القفل-المتفائل-دون-اتصال/): يحمي إصدار على المالك المجموعة كلها.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Dependent Mapping»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/dependentMapping.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. يعرّف التجميعات، النظير في جانب النطاق لهذا النمط. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013. إرشادات عملية لتصميم التجميعات واستمراريتها.
- Microsoft، «Owned Entity Types»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Hibernate ORM User Guide، «Collections». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- مواصفة Jakarta Persistence. <https://jakarta.ee/specifications/persistence/>
- ويكيبيديا، «Object composition». <https://en.wikipedia.org/wiki/Object_composition>
