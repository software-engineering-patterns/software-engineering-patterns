---
title: القيمة المضمّنة
slug: القيمة-المضمّنة
category: enterprise-application
kind: pattern
summary: خزّن كائن قيمة صغيرًا، مثل مبلغ مالي أو نطاق تواريخ، مجموعةً من الأعمدة في جدول مالكه بدلًا من جدول خاص به.
aliases:
  - القيمة المضمّنة
  - تخطيط الكائن المجمّع
  - تخطيط المكوّن
  - Embedded Value
  - Aggregate Object Mapping
  - Component Mapping
  - Embeddable
tags:
  - object-relational-mapping
  - persistence
  - value-objects
  - relational-databases
related:
  - كائن-القيمة
  - المال
  - التخطيط-التابع
  - الكائن-الكبير-المتسلسل
  - تخطيط-المفتاح-الأجنبي
  - مُخطِّط-البيانات
  - هوس-الأنواع-البدائية
  - كتل-البيانات
---
# القيمة المضمّنة

## ملخص

تربط القيمة المضمّنة كائنًا صغيرًا بعدة أعمدة في الجدول الذي يخزّن مالكه. فيصبح السعر الليلي لحجز `rate_amount` و`rate_currency` على صف `reservations`، وتصبح إقامته `check_in` و`check_out`. ولا تحصل القيمة على جدول، ولا مفتاح، ولا مخطِّط خاص؛ يبنيها مخطِّط المالك من تلك الأعمدة ويسطّحها عائدة عند الحفظ.

## أسماء أخرى

تخطيط الكائن المجمّع في Oracle TopLink (لا علاقة له بتجميعات التصميم الموجه بالنطاق)، وتخطيط المكوّن في Hibernate، و`@Embeddable` و`@Embedded` في Java Persistence API، والأنواع المملوكة والأنواع المعقدة في Entity Framework Core، و`composed_of` في Rails.

## الغرض

ترك نموذج النطاق يستخدم [كائنات قيمة](https://en.wikipedia.org/wiki/Value_object) غنية دون دفع ثمن جدول منفصل، وربط، وهوية ليست للقيم.

## المشكلة

لنظام حجز فندقي `Reservation` بسعر ليلي، وخصم اختياري، وإقامة من تسجيل الوصول إلى المغادرة. وشيفرة النطاق أنظف بكثير بنوع `Money`، الذي يرفض جمع اليورو مع الدولار ويعالج التقريب في مكان واحد، ونوع `DateRange`، الذي يعرف كيف يعدّ الليالي ويختبر التداخل. ودونهما، تمرر كل خدمة أزواج `amount` و`currency` وأزواج `start` و`end`، وعاجلًا أو آجلًا يقارن أحدهم تاريخ بداية بتاريخ نهاية خاطئ. ولتلك الرائحة أسماء: [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/) و[كتل البيانات](../كتل-البيانات/).

حفظ كائنات القيمة بسذاجة يجعل الأمور أسوأ. جدول `money` بعمود معرّف، يشير إليه `reservations` بمفتاح أجنبي، يحوّل كل قراءة إلى ربط وكل كتابة إلى إدراجين. والأسوأ أنه يمنح المبلغ المالي هوية ينبغي ألا تكون له: حجزان بـ180 دولارًا لليلة لا يتشاركان «صف مال»، وتحديث أحدهما يجب ألا يحدّث الآخر. فستنمذج بنية الجداول شيئًا زائفًا عن النطاق.

ما تريده النوع الغني في الذاكرة والأعمدة العادية على القرص.

## السياق والقوى المؤثرة

- **للقيم لا هوية.** نسختا `Money(180, "USD")` قابلتان للتبادل. ومنحهما مفتاحًا أساسيًا يخترع هوية ليست في النطاق.
- **تنتمي القيم إلى مالك واحد.** لا يُشارك سعر حجز أبدًا مع حجز آخر، فلا يضيف المفتاح الأجنبي شيئًا.
- **الربطات والجداول الإضافية تكلّف.** يضيف كل جدول منفصل ربطًا إلى القراءات وعبارة إلى الكتابات.
- **يجب أن تبقى الأعمدة قابلة للاستعلام.** تحتاج التقارير «الإيرادات حسب العملة» و«الحجوزات المتداخلة مع الأسبوع القادم»، ما يتطلب أعمدة حقيقية محددة الأنواع قابلة للفهرسة.
- **القيم الاختيارية تعقّد التسطيح.** يجب تمييز الخصم الغائب عن خصم تصادف أن حقوله فارغة أو صفر.
- **يصبح المخطط أعرض.** تضيف كل قيمة مضمّنة أعمدة إلى جدول المالك، ويجب ألا تتصادم الأسماء حين يضمّن صنف نوع القيمة نفسه مرتين.

## الحل

حين يحمّل مخطِّط المالك صفًا، يقرأ أعمدة القيمة ويبني كائن القيمة. وحين يحفظ المالك، يقرأ حقول القيمة ويكتبها في الصف نفسه. ولا يعرف كائن القيمة نفسه شيئًا عن قاعدة البيانات.

استخدم بادئة لإبقاء أسماء الأعمدة فريدة ومقروءة: `rate_amount`، و`rate_currency`، و`discount_amount`، و`discount_currency`. وللقيمة الاختيارية، قرّر قاعدة للغياب، عادةً «القيمة مفقودة حين تكون كل أعمدتها فارغة»، وافرضها بقيد فحص حتى لا توجد صفوف نصف مملوءة.

ولأن القيمة غير قابلة للتغيير ومملوكة، لا تحدّثها في مكانها أبدًا. يستبدل النطاق القيمة كلها (`reservation.applyDiscount(new Money(...))`)، ويُميَّز المالك متسخًا، ويكتب الحفظ التالي كل عمود من القيمة الجديدة.

المشاركون:

- **المالك** (`Reservation`)، كيان بجدوله وهويته الخاصين.
- **القيمة المضمّنة** (`Money`، و`DateRange`)، [كائن القيمة](../كائن-القيمة/) غير قابل للتغيير بلا شيفرة استمرارية.
- **مخطِّط المالك**، يسطّح القيم إلى أعمدة ويعيد بناءها عند التحميل.

## البنية

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    R["Reservation<br/>id, guestId"]
    S["DateRange<br/>start, end"]
    M1["Money (rate)<br/>amount, currency"]
    M2["Money (discount)<br/>optional"]
    R --> S
    R --> M1
    R --> M2
  end
  subgraph Table["reservations table"]
    C["id | guest_id<br/>check_in | check_out<br/>rate_amount | rate_currency<br/>discount_amount | discount_currency"]
  end
  Mapper["ReservationMapper"] -- "flatten on save" --> Table
  Mapper -- "rebuild on load" --> Memory
```

تصبح ثلاثة كائنات قيمة في الذاكرة ستة أعمدة في صف واحد. والمخطِّط الشيفرة الوحيدة التي تعرف البادئات وقاعدة الفراغ. ولا يوجد ربط: يعود الحجز كله، بقيمه، من قراءة صف واحد.

## مثال

يخزّن `Money` الوحدات الصغرى (السنتات) عمود `bigint` لتجنب أخطاء الفاصلة العائمة. والخصم اختياري، ويُبقي قيد فحص عمودَيه إما معيّنين كليهما أو فارغين كليهما.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

class Money {
  constructor(readonly minorUnits: bigint, readonly currency: string) {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`bad currency ${currency}`);
  }
  times(n: number): Money {
    return new Money(this.minorUnits * BigInt(n), this.currency);
  }
  minus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("currency mismatch");
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }
  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits && this.currency === other.currency;
  }
}

class DateRange {
  constructor(readonly start: string, readonly end: string) {
    if (end <= start) throw new RangeError("end must be after start"); // ISO dates compare lexically
  }
  get nights(): number {
    return Math.round((Date.parse(this.end) - Date.parse(this.start)) / 86_400_000);
  }
  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }
}

class Reservation {
  constructor(
    readonly id: string,
    readonly guestId: string,
    public stay: DateRange,
    public nightlyRate: Money,
    public discount: Money | null = null,
  ) {}

  get total(): Money {
    const gross = this.nightlyRate.times(this.stay.nights);
    return this.discount ? gross.minus(this.discount) : gross;
  }
}

type ReservationRow = {
  id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  rate_amount: string; // bigint arrives as a string from most drivers
  rate_currency: string;
  discount_amount: string | null;
  discount_currency: string | null;
};

const COLUMNS =
  "id, guest_id, check_in::text, check_out::text, rate_amount, rate_currency, discount_amount, discount_currency";

class ReservationMapper {
  constructor(private readonly db: Sql) {}

  private static toMoney(amount: string | null, currency: string | null): Money | null {
    if (amount === null && currency === null) return null; // all-null means "no value"
    if (amount === null || currency === null) throw new Error("half-populated Money columns");
    return new Money(BigInt(amount), currency);
  }

  private static load(row: ReservationRow): Reservation {
    return new Reservation(
      row.id,
      row.guest_id,
      new DateRange(row.check_in, row.check_out),
      ReservationMapper.toMoney(row.rate_amount, row.rate_currency)!,
      ReservationMapper.toMoney(row.discount_amount, row.discount_currency),
    );
  }

  async find(id: string): Promise<Reservation | undefined> {
    const [row] = await this.db.query<ReservationRow>(`SELECT ${COLUMNS} FROM reservations WHERE id = $1`, [id]);
    return row && ReservationMapper.load(row);
  }

  // Embedded columns are ordinary columns, so the database can filter on them.
  async findOverlapping(roomId: string, stay: DateRange): Promise<Reservation[]> {
    const rows = await this.db.query<ReservationRow>(
      `SELECT ${COLUMNS} FROM reservations
        WHERE room_id = $1 AND check_in < $3 AND $2 < check_out`,
      [roomId, stay.start, stay.end],
    );
    return rows.map(ReservationMapper.load);
  }

  async save(r: Reservation): Promise<void> {
    await this.db.query(
      `UPDATE reservations
          SET check_in = $2, check_out = $3,
              rate_amount = $4, rate_currency = $5,
              discount_amount = $6, discount_currency = $7
        WHERE id = $1`,
      [
        r.id,
        r.stay.start,
        r.stay.end,
        r.nightlyRate.minorUnits.toString(),
        r.nightlyRate.currency,
        r.discount?.minorUnits.toString() ?? null,
        r.discount?.currency ?? null,
      ],
    );
  }
}

// Usage: extend a stay by one night and apply a loyalty discount.
export async function extendWithLoyalty(db: Sql, reservationId: string, roomId: string): Promise<Money> {
  const mapper = new ReservationMapper(db);
  const r = await mapper.find(reservationId);
  if (!r) throw new Error(`No reservation ${reservationId}`);

  const end = new Date(Date.parse(r.stay.end) + 86_400_000).toISOString().slice(0, 10);
  const longer = new DateRange(r.stay.start, end);
  const clashes = (await mapper.findOverlapping(roomId, longer)).filter((o) => o.id !== r.id);
  if (clashes.length > 0) throw new Error("room is booked for the extra night");

  r.stay = longer; // replace values, never mutate them
  r.discount = new Money(2_000n, r.nightlyRate.currency);
  await mapper.save(r);
  return r.total;
}
```

يُبقي القيد الداعم القيمة الاختيارية متماسكة:

```sql
ALTER TABLE reservations ADD CONSTRAINT discount_all_or_nothing
  CHECK ((discount_amount IS NULL) = (discount_currency IS NULL));
```

يُظهر استعلام التداخل الميزة الرئيسية على تخزين القيمة كتلةً أو مستند JSON: `check_in` و`check_out` عمودا تاريخ حقيقيان، فيستطيع فهرس على `(room_id, check_in)` خدمة فحص التوفر.

## متى تستخدمه

- حين يكون الكائن [كائن القيمة](../كائن-القيمة/): معرّفًا بسماته، وغير قابل للتغيير، ولا يُشارك أبدًا بالهوية. و[المال](../المال/)، ونطاقات التواريخ، والعناوين، والإحداثيات، والقياسات الحالات الكلاسيكية.
- حين تكون للقيمة حفنة من الحقول وشكل ثابت.
- حين يكون لكل مالك واحدة على الأكثر من كل قيمة كهذه، أو عدد صغير ثابت (عنوان الفوترة وعنوان الشحن).
- حين تحتاج إلى الاستعلام، أو الفرز، أو الفهرسة بحقول القيمة.
- حين تعيد الهيكلة بعيدًا عن هوس الأنواع البدائية وتريد أن يبقى مخطط قاعدة البيانات كما هو: الأعمدة موجودة مسبقًا، ولا يتغير إلا النموذج في الذاكرة.

## متى لا تستخدمه

- حين يكون للمالك عدد متغير من القيم، مثل قائمة أرقام هواتف. لا يمكن أن تتكرر الأعمدة؛ فاستخدم جدولًا فرعيًا بـ[التخطيط التابع](../التخطيط-التابع/).
- حين يكون للكائن هوية أو يكون مشتركًا، مثل عميل تشير إليه طلبات كثيرة. فاستخدم [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/).
- حين تكون القيمة بنية عميقة أو غير منتظمة (خيارات متداخلة، وشجرة تهيئة) لا تستعلم بحقولها أبدًا. فـ[الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/) يتجنب عشرات الأعمدة المتناثرة.
- حين يضمّن مالكون كثيرون القيمة الكبيرة نفسها ويكون عرض الجدول مشكلة مسبقًا. فالصفوف العريضة جدًا تضر بكفاءة الذاكرة المؤقتة وتجعل المخططات صعبة القراءة.
- حين يتغير شكل القيمة كثيرًا. فكل حقل جديد ترحيل مخطط على كل جدول مالك يضمّنها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| أنواع قيمة غنية في الذاكرة، وأعمدة عادية على القرص. | تنمو جداول المالكين أعرض مع كل قيمة مضمّنة. |
| لا ربط ولا إدراج إضافي: تُحمّل القيمة وتُحفظ مع مالكها. | تحتاج القيم الاختيارية إلى عرف للغياب، وقيد لفرضه. |
| تبقى الأعمدة محددة الأنواع، وقابلة للفهرسة، وقابلة للاستعلام بأي أداة SQL. | لا تعمل إلا للقيم المنفردة أو عدد ثابت منها، لا المجموعات. |
| تعكس النطاق بصدق: ليست للقيمة هوية في المخطط أيضًا. | تغيير حقول نوع القيمة يعني ترحيل كل جدول يضمّنه. |
| يمكن تغليف الأعمدة غير المطبّعة الموجودة في كائنات قيمة دون تغييرات مخطط. | يجب إدارة بادئات الأعمدة وتسميتها يدويًا أو بتهيئة مخطِّط الكائنات العلائقي. |

التوتر المحوري بين الأنواع المعبّرة في الشيفرة والصف العلائقي المسطح الثابت. تحله القيمة المضمّنة بإبقاء قاعدة البيانات مسطحة ونقل البنية إلى المخطِّط، وهذا تقريبًا دائمًا القرار الصحيح للقيم الصغيرة. ويتوقف عن العمل حين تكف «القيمة» عن كونها صغيرة وثابتة: ما إن تحتاج إلى قائمة، أو هوية، أو بنية عميقة، الجأ إلى تخطيط مختلف بدلًا من إضافة أعمدة أكثر.

## ملاحظات التنفيذ

- **اكتب قاعدة الفراغ.** «كل الأعمدة فارغة تعني غائبة» العرف الشائع. افرضه بقيد فحص، واجعل المخطِّط يخفق بصوت عالٍ على الصفوف نصف المملوءة بدلًا من التخمين.
- **احذر فخ «القيمة الفارغة».** لا تستطيع بعض مخطِّطات الكائنات العلائقية التمييز بين قيمة مضمّنة غائبة وأخرى كل حقولها فارغة، وتعيد `null` في الحالتين. فإن كانت القيمة الفارغة كليًا ذات معنى في نطاقك، أضف عمود حضور صريحًا.
- **ضع البادئات باتساق.** اختر `<role>_<field>` (`rate_amount`، و`discount_amount`) حتى لا يتصادم تضمينان للنوع نفسه.
- **خزّن المال بالوحدات الصغرى** أعدادًا صحيحة أو أعدادًا عشرية ثابتة الفاصلة، لا فاصلة عائمة أبدًا.
- **تداخل باعتدال.** عنوان يضمّن إحداثيًا جغرافيًا يعمل، لكن التداخل العميق ينتج أسماء أعمدة طويلة ومخطِّطات معقدة.
- **قارن بالقيمة.** امنح كائنات القيمة طريقة `equals`؛ ففحص الاتساخ الذي يقارن الإشارات سيظن أن قيمة محمّلة حديثًا تختلف عن المخزنة.

## استخدامات معروفة

- تربط أصناف `@Embeddable` في Java Persistence API، المطبّقة في Hibernate (الذي يسمّيها مكوّنات) وEclipseLink، أنواع القيمة في جدول الكيان المالك، مع `@AttributeOverride` لأسماء الأعمدة.
- يربط Entity Framework Core أنواع الكيانات المملوكة بـ`OwnsOne` بأعمدة جدول المالك افتراضيًا، وأضاف EF Core 8 الأنواع المعقدة للكائنات الشبيهة بالقيم.
- يبني `composed_of` في Active Record لـRuby on Rails كائنات قيمة من عدة أعمدة في نموذج.
- يدعم TypeORM الكيانات المضمّنة التي تضيف أعمدة الصنف المضمّن، ببادئة، إلى الجدول الأب.

## أنماط ذات صلة

- [كائن القيمة](../كائن-القيمة/): نوع الكائن الذي يحفظه هذا النمط.
- [المال](../المال/): أكثر القيم المضمّنة شيوعًا.
- [التخطيط التابع](../التخطيط-التابع/): للقيم المملوكة التي تأتي في مجموعات متغيرة الطول وتحتاج جدولًا فرعيًا.
- [الكائن الكبير المتسلسل](../الكائن-الكبير-المتسلسل/): يخزّن قيمة أو رسمًا عمود كتلة واحدًا، مقايضًا قابلية الاستعلام بالمرونة.
- [تخطيط المفتاح الأجنبي](../تخطيط-المفتاح-الأجنبي/): للكائنات المشار إليها ذات الهوية الخاصة.
- [مُخطِّط البيانات](../مُخطِّط-البيانات/): مخطِّط بيانات المالك يجري التسطيح.
- [هوس الأنواع البدائية](../هوس-الأنواع-البدائية/) و[كتل البيانات](../كتل-البيانات/): روائح الشيفرة التي تساعد القيم المضمّنة على إزالتها دون تغيير المخطط.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مصدر النمط. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Embedded Value»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/embeddedValue.html>
- Martin Fowler، «ValueObject»، martinfowler.com bliki. <https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003. فصل كائنات القيمة. <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Microsoft، «Owned Entity Types»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Microsoft، «What's New in EF Core 8» (كائنات القيمة باستخدام الأنواع المعقدة). <https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-8.0/whatsnew>
- Ruby on Rails API، «ActiveRecord::Aggregations::ClassMethods» (`composed_of`). <https://api.rubyonrails.org/classes/ActiveRecord/Aggregations/ClassMethods.html>
- توثيق TypeORM، «Embedded Entities». <https://typeorm.io/embedded-entities>
- Hibernate ORM User Guide، «Embeddable values». <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
