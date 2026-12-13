---
title: تخطيط البيانات الوصفية
slug: تخطيط-البيانات-الوصفية
category: enterprise-application
kind: pattern
summary: صِف كيف تقابل حقول الكائنات أعمدة قاعدة البيانات بياناتٍ، ودع مخطِّطًا عامًا واحدًا يقرأ ذلك الوصف بدلًا من كتابة شيفرة الربط يدويًا لكل صنف.
aliases:
  - تخطيط البيانات الوصفية
  - البيانات الوصفية للربط
  - الربط التصريحي
  - Metadata Mapping
  - Mapping Metadata
  - Declarative Mapping
tags:
  - object-relational-mapping
  - persistence
  - metaprogramming
  - configuration
related:
  - مُخطِّط-البيانات
  - كائن-الاستعلام
  - المستودع
  - حقل-الهوية
  - العرف-بدلًا-من-التهيئة
  - وراثة-جدول-الصنف
  - المفسّر
---
# تخطيط البيانات الوصفية

## ملخص

يحمل تخطيط البيانات الوصفية تفاصيل ربط الكائنات العلائقي، مثل أي جدول يعيش فيه صنف وأي عمود يرتبط به كل حقل، في وصف تصريحي بدلًا من شيفرة مكتوبة يدويًا. ويقرأ مخطِّط عام واحد ذلك الوصف لبناء SQL ولتحويل الصفوف إلى كائنات وعودة. ويمكن أن يأتي الوصف من ملفات تهيئة، أو توصيفات أو مزخرفات في الشيفرة، أو بنية بيانات عادية، ويمكن تفسيره وقت التشغيل أو استخدامه لتوليد شيفرة مسبقًا.

## أسماء أخرى

البيانات الوصفية للربط، والربط التصريحي. وعمليًا يظهر بأسماء الآليات التي تحمله: ملفات ربط Hibernate، وتوصيفات Jakarta Persistence، وتهيئة النموذج السلسة في Entity Framework Core، والمزخرفات في مخطِّطات الكائنات العلائقية لـTypeScript.

## الغرض

إزالة الشيفرة المتكررة المعرضة للخطأ التي تنسخ كل حقل بين كائن وصف، بالتعبير عن التقابل مرة واحدة بيانات وتطبيق النسخ، وبناء الاستعلامات، وتحويل الأنواع مرة واحدة، بشكل عام.

## المشكلة

تبني نظام جدولة لعيادة بطبقة [مُخطِّط البيانات](../مُخطِّط-البيانات/) مكتوبة يدويًا. لـ`AppointmentMapper` `SELECT` يسرد أحد عشر عمودًا، و`INSERT` يسرد الأحد عشر نفسها، و`UPDATE` يسرد عشرة منها، وطريقة `load` تنسخ أحد عشر حقلًا من الصف، محوّلة `starts_at` من سلسلة إلى `Date` و`status` من رمز نصي إلى نوع اتحاد. و`PatientMapper`، و`ClinicianMapper`، و`RoomMapper`، و`InvoiceMapper` بالشكل نفسه بأسماء مختلفة.

ثم يضيف أحدهم `telehealth_url` إلى المواعيد. يضيفه إلى `SELECT` وإلى `load`، وينسى `UPDATE`، ولأسبوعين يسقط كل موعد معاد جدولته رابط الفيديو بصمت. وكانت مراجعة الشيفرة ستحتاج مقارنة خمس قوائم من أسماء الأعمدة بالعين لالتقاطه.

هذه الشيفرة ليست صعبة، إنها مملة فقط، والملل يولّد بالضبط هذا النوع من الأخطاء. يكرر كل مخطِّط الخوارزمية نفسها. ولا تختلف إلا الأسماء والتحويلات، وتلك حقائق، لا منطق.

## السياق والقوى المؤثرة

- **شيفرة الربط متكررة جدًا.** تظهر الخوارزمية نفسها (اسرد الأعمدة، واربط المعاملات، وحوّل الأنواع، وابنِ الكائنات) مرة لكل صنف.
- **التكرار يسبب الانحراف.** يجب أن تتفق قوائم الأعمدة في `SELECT`، و`INSERT`، و`UPDATE`، و`load`، ولا شيء يجبرها.
- **الربط معلومات تريدها أدوات أخرى.** تحتاج الترحيلات، والتحقق من المخطط، وبناة الاستعلامات، وشاشات الإدارة كلها معرفة أسماء الجداول والأعمدة نفسها.
- **الشيفرة العامة أصعب قراءة وتصحيحًا.** يقول تتبع مكدس عبر محرك انعكاسي أقل من تتبع عبر `AppointmentMapper.load`.
- **ليس كل ربط منتظمًا.** تحتاج بعض الحقول تحويلات مخصصة، أو أعمدة محسوبة، أو ربطات لا يستطيع وصف بسيط التعبير عنها.
- **الأداء مهم في المسارات الساخنة.** تفسير البيانات الوصفية عند كل صف يكلّف شيئًا مقارنةً بشيفرة مستقيمة.

## الحل

صِف الربط بيانات. لكل صنف، سجّل اسم الجدول، وأي حقل هو الهوية، ولكل حقل اسم عموده وأي تحويل بين تمثيلي قاعدة البيانات والنطاق. ثم اكتب مخطِّطًا عامًا واحدًا يستطيع، بالبيانات الوصفية لصنف، بناء قوائم الأعمدة، وتوليد عبارات `SELECT`، و`INSERT`، و`UPDATE`، وترجمة أسماء الحقول إلى أسماء أعمدة في الاستعلامات، وتحميل الصفوف في كائنات.

هناك طريقتان لاستخدام البيانات الوصفية:

- **الربط الانعكاسي (المفسَّر)**: يقرأ المخطِّط العام البيانات الوصفية وقت التشغيل ويستخدم [الانعكاس](https://en.wikipedia.org/wiki/Reflective_programming) أو الوصول الديناميكي إلى الخصائص لنقل القيم. مرن ولا يحتاج خطوة بناء.
- **توليد الشيفرة**: تقرأ أداة البيانات الوصفية وتُصدر أصناف مخطِّطات عادية شيفرةً مصدرية، تترجمها وتشغّلها كشيفرة مكتوبة يدويًا. سريع وسهل التتبع خطوة بخطوة، بكلفة خطوة بناء وملفات مولَّدة لإدارتها.

المشاركون:

- **البيانات الوصفية للربط**: وصف الجداول، والأعمدة، والهوية، والتحويلات. قد تعيش في ملف منفصل، أو في توصيفات أو مزخرفات على أصناف النطاق، أو في بنية بيانات محددة الأنواع.
- **المخطِّط العام**: الشيفرة التي تفسّر البيانات الوصفية لإجراء عمليات قاعدة البيانات لأي صنف مربوط.
- **محوّلات الأنواع**: كائنات صغيرة تترجم بين قيم الأعمدة وقيم النطاق (التواريخ، والتعدادات، والمال، وJSON).
- **أصناف النطاق**: من الأفضل أن تكون غير مدركة لقاعدة البيانات، باستثناء أي توصيفات تختار وضعها عليها.

## البنية

```mermaid
classDiagram
    class EntityMap~T~ {
        +table: string
        +key: keyof T
        +fields: FieldMap~T~
    }
    class FieldSpec~V~ {
        +column: string
        +converter?: Converter~V~
    }
    class Converter~V~ {
        +toDb(value: V) unknown
        +fromDb(raw: unknown) V
    }
    class MetadataMapper~T~ {
        +findById(id) T
        +findWhere(criteria) T[]
        +insert(entity: T)
        +update(entity: T)
    }
    class Sql {
        +query(text, params) Row[]
    }
    EntityMap *-- FieldSpec : one per field
    FieldSpec --> Converter
    MetadataMapper --> EntityMap : reads
    MetadataMapper --> Sql : runs generated SQL
```

لكل نوع نطاق `EntityMap` واحد يسمّي الجدول، والمفتاح، و`FieldSpec` لكل حقل. ويُكتب `MetadataMapper` مرة واحدة. وحين يُطلب منه التحميل، يبني قائمة الأعمدة من البيانات الوصفية، ويشغّل الاستعلام، ويمر على مواصفات الحقول لنسخ كل قيمة وتحويلها إلى كائن جديد. وحين يُطلب منه الحفظ، يمر على المواصفات نفسها في الاتجاه الآخر. ولأن `SELECT`، و`INSERT`، و`UPDATE` كلها تأتي من قائمة واحدة، لا يمكن أن تنحرف.

## مثال

ابدأ بأنواع النطاق وبضعة محوّلات قابلة لإعادة الاستخدام:

```typescript
export type AppointmentStatus = "booked" | "checked_in" | "completed" | "cancelled";

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  clinicianId: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  telehealthUrl: string | null;
}

export interface Patient {
  id: string;
  fullName: string;
  dateOfBirth: Date;
  email: string | null;
  allergies: string[];
}

export interface Converter<V> {
  toDb(value: V): unknown;
  fromDb(raw: unknown): V;
}

export const timestamp: Converter<Date> = {
  toDb: (d) => d.toISOString(),
  fromDb: (raw) => (raw instanceof Date ? raw : new Date(String(raw))),
};

export const jsonArray: Converter<string[]> = {
  toDb: (values) => JSON.stringify(values),
  fromDb: (raw) => (typeof raw === "string" ? (JSON.parse(raw) as string[]) : (raw as string[])),
};

export function oneOf<V extends string>(allowed: readonly V[]): Converter<V> {
  return {
    toDb: (v) => v,
    fromDb: (raw) => {
      if (typeof raw === "string" && (allowed as readonly string[]).includes(raw)) return raw as V;
      throw new Error(`Unexpected value ${String(raw)}; expected one of ${allowed.join(", ")}`);
    },
  };
}
```

البيانات الوصفية بيانات عادية محددة الأنواع. يتطلب النوع المربوط `FieldMap<T>` مدخلًا لكل خاصية من `T`، فتكون إضافة `telehealthUrl` إلى `Appointment` دون ربطها خطأ ترجمة لا فقدان بيانات صامتًا.

```typescript
export interface FieldSpec<V> {
  column: string;
  converter?: Converter<V>;
}

export type FieldMap<T> = { [K in keyof T]-?: FieldSpec<T[K]> };

export interface EntityMap<T> {
  table: string;
  key: keyof T & string;
  fields: FieldMap<T>;
}

export const appointmentMap: EntityMap<Appointment> = {
  table: "appointments",
  key: "id",
  fields: {
    id: { column: "id" },
    clinicId: { column: "clinic_id" },
    patientId: { column: "patient_id" },
    clinicianId: { column: "clinician_id" },
    startsAt: { column: "starts_at", converter: timestamp },
    durationMinutes: { column: "duration_minutes" },
    status: { column: "status", converter: oneOf(["booked", "checked_in", "completed", "cancelled"]) },
    telehealthUrl: { column: "telehealth_url" },
  },
};

export const patientMap: EntityMap<Patient> = {
  table: "patients",
  key: "id",
  fields: {
    id: { column: "id" },
    fullName: { column: "full_name" },
    dateOfBirth: { column: "date_of_birth", converter: timestamp },
    email: { column: "email" },
    allergies: { column: "allergies_json", converter: jsonArray },
  },
};
```

يخدم مخطِّط عام واحد كل كيان. ويفسّر البيانات الوصفية وقت التشغيل:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

type Row = Record<string, unknown>;
type Entry = [property: string, spec: FieldSpec<unknown>];

export class MetadataMapper<T> {
  private readonly entries: Entry[];
  private readonly selectList: string;

  constructor(private readonly db: Sql, private readonly map: EntityMap<T>) {
    this.entries = Object.entries(map.fields) as Entry[];
    this.selectList = this.entries.map(([, spec]) => spec.column).join(", ");
  }

  async findById(id: T[keyof T & string]): Promise<T | undefined> {
    const keyColumn = this.columnFor(this.map.key);
    const [row] = await this.db.query<Row>(
      `SELECT ${this.selectList} FROM ${this.map.table} WHERE ${keyColumn} = $1`,
      [id],
    );
    return row ? this.load(row) : undefined;
  }

  async findWhere(criteria: Partial<T>): Promise<T[]> {
    const params: unknown[] = [];
    const conditions = Object.entries(criteria).map(([property, value]) => {
      const spec = this.specFor(property);
      params.push(spec.converter ? spec.converter.toDb(value) : value);
      return `${spec.column} = $${params.length}`;
    });
    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const rows = await this.db.query<Row>(`SELECT ${this.selectList} FROM ${this.map.table}${where}`, params);
    return rows.map((row) => this.load(row));
  }

  async insert(entity: T): Promise<void> {
    const columns = this.entries.map(([, spec]) => spec.column);
    const placeholders = columns.map((_, i) => `$${i + 1}`);
    await this.db.query(
      `INSERT INTO ${this.map.table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
      this.valuesOf(entity, this.entries),
    );
  }

  async update(entity: T): Promise<void> {
    const nonKey = this.entries.filter(([property]) => property !== this.map.key);
    const assignments = nonKey.map(([, spec], i) => `${spec.column} = $${i + 1}`);
    const keyColumn = this.columnFor(this.map.key);
    await this.db.query(
      `UPDATE ${this.map.table} SET ${assignments.join(", ")} WHERE ${keyColumn} = $${nonKey.length + 1}`,
      [...this.valuesOf(entity, nonKey), entity[this.map.key]],
    );
  }

  columnFor(property: string): string {
    return this.specFor(property).column;
  }

  private specFor(property: string): FieldSpec<unknown> {
    const entry = this.entries.find(([p]) => p === property);
    if (!entry) throw new Error(`${this.map.table}: no mapping for property "${property}"`);
    return entry[1];
  }

  private valuesOf(entity: T, entries: Entry[]): unknown[] {
    const source = entity as Record<string, unknown>;
    return entries.map(([property, spec]) =>
      spec.converter ? spec.converter.toDb(source[property]) : source[property],
    );
  }

  private load(row: Row): T {
    const entity: Record<string, unknown> = {};
    for (const [property, spec] of this.entries) {
      const raw = row[spec.column];
      entity[property] = spec.converter && raw !== null ? spec.converter.fromDb(raw) : raw;
    }
    return entity as T;
  }
}
```

الاستخدام نفسه لكل نوع مربوط، وإضافة كيان سادس تعني كتابة بيانات وصفية، لا مخطِّطًا:

```typescript
const appointments = new MetadataMapper(db, appointmentMap);
const patients = new MetadataMapper(db, patientMap);

const todaysBookings = await appointments.findWhere({ clinicId: "c-17", status: "booked" });

for (const appt of todaysBookings) {
  const patient = await patients.findById(appt.patientId);
  console.log(appt.startsAt.toISOString(), patient?.fullName, patient?.allergies.join(", "));
}

const first = todaysBookings[0];
if (first) {
  await appointments.update({ ...first, status: "checked_in" });
}
```

تأتي أسماء الجداول والأعمدة من البيانات الوصفية فقط، لا من المستدعين أبدًا، فوضعها في نص SQL آمن؛ وتنتقل القيم دائمًا معاملاتٍ مربوطة. ويُتخطى المحوّل عند `NULL` حتى تذهب الأعمدة القابلة للفراغ مثل `email` وتعود `null`.

## متى تستخدمه

- حين يكون لديك أصناف كثيرة بربط منتظم حقلًا بحقل، والمخطِّطات المكتوبة يدويًا في الغالب الشيفرة نفسها بأسماء مختلفة.
- حين تظل قوائم الأعمدة تنحرف بين `SELECT`، و`INSERT`، و`UPDATE`، وشيفرة التحميل، مسببة أخطاء فقدان بيانات.
- حين تحتاج أدوات أخرى حقائق الربط نفسها: الترحيلات، وفحوص فروق المخطط، وبناة الاستعلامات التي تقبل أسماء حقول النطاق، وتسجيل التدقيق، أو شاشات الإدارة.
- حين تبني إطار استمرارية أو توسّعه، حيث البيانات الوصفية الطريقة المعقولة الوحيدة لدعم أصناف لم ترها بعد.
- حين تريد أن يكون الربط قابلًا للمراجعة إعلانًا مضغوطًا بجانب نوع النطاق، بدلًا من نشره عبر عدة طرق.

## متى لا تستخدمه

- حين يكون لديك حفنة من الكيانات. فثلاثة مخطِّطات صريحة أسهل قراءة وتصحيحًا من محرك عام مع بيانات وصفية.
- حين تكون أغلب الربوط غير منتظمة: قيم محسوبة، وكتابات متعددة الجداول، وإجراءات مخزنة، أو مخططات موروثة بترميزات غريبة. فتنمو البيانات الوصفية فتحات هروب حتى تصبح شيفرة مكتوبة بلغة أسوأ.
- حين تستخدم مسبقًا مخطِّط كائنات علائقيًا. فنظام بياناته الوصفية هو هذا النمط؛ اكتب توصيفات أو تهيئة نموذج بدلًا من بناء نظامك.
- حين يفضّل فريقك SQL صريحًا للأداء والرؤية في كل استعلام. فقد يناسبك باني استعلامات أو SQL عادي بنتائج محددة الأنواع أكثر من طبقة ربط.
- حين يكون نموذج النطاق بسيطًا وقاعدة البيانات هي النموذج. فـ[السجل النشط](../السجل-النشط/) مع [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/) يستطيع استنتاج أغلب الربط من الأسماء ولا يحتاج تقريبًا أي بيانات وصفية.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل شيفرة الربط المتكررة؛ ومحرك واحد يخدم كل صنف | المحرك العام أصعب قراءةً، وتصحيحًا، وتتبعًا خطوة بخطوة من الشيفرة العادية |
| تُشتق قوائم الأعمدة من مصدر واحد، فلا يمكن أن تنحرف | تحتاج الربوط غير المنتظمة فتحات هروب تعقّد البيانات الوصفية |
| تستطيع البيانات الوصفية قيادة أدوات أخرى: الترحيلات، والتحقق، وترجمة الاستعلامات | تظهر الأخطاء في البيانات الوصفية وقت التشغيل (ما لم تكن محددة الأنواع أو مولَّدة) |
| إضافة كيان إعلان، لا صنف | يضيف التفسير الانعكاسي عبئًا لكل صف في المسارات الساخنة |
| تستطيع شيفرة الاستعلام استخدام أسماء حقول النطاق وترجمتها إلى أعمدة | تقرن التوصيفات على أصناف النطاق النطاق بإطار الاستمرارية |
| الربوط مضغوطة وسهلة المراجعة | المحرك نفسه إطار تصونه الآن |

التوتر المحوري بين الشيفرة الصريحة والآليات العامة. المخطِّطات المكتوبة يدويًا واضحة: تستطيع قراءة أي SQL يعمل ولماذا بالضبط. ويقايض تخطيط البيانات الوصفية ذلك الوضوح بالاتساق والرافعة، إذ يُربط كل صنف بالطريقة نفسها بالمحرك المختبَر نفسه. وتؤتي المقايضة ثمارها حين يكون عدد الأصناف المربوطة كبيرًا وربوطها منتظمة، ولهذا يُبنى كل مخطِّط كائنات علائقي جاد عليه. ولا تؤتي ثمارها لأصناف قليلة، أو لربوط غير منتظمة لدرجة تحتاج معها البيانات الوصفية لغة برمجة نصية خاصة. وتستعيد البيانات الوصفية محددة الأنواع، كما في المثال، بعض الأمان الذي تفقده ملفات التهيئة العادية.

## ملاحظات التنفيذ

- **اختر أين تعيش البيانات الوصفية.** الملفات المنفصلة (XML، وYAML، وJSON) تُبقي أصناف النطاق نظيفة لكنها تنحرف عن الشيفرة. والتوصيفات أو المزخرفات تجلس بجانب الحقول ويسهل إبقاؤها محدثة، بكلفة شواغل الاستمرارية في النطاق. وبنية البيانات محددة الأنواع، كما أعلاه، تُبقي النطاق نظيفًا وتتيح للمترجم فحص التغطية.
- **فضّل البيانات الوصفية محددة الأنواع في TypeScript.** تجعل الأنواع المربوطة مثل `{ [K in keyof T]-?: FieldSpec<T[K]> }` الحقل المفقود أو المكتوب خطأً خطأ ترجمة وتربط نوع كل محوّل بحقله.
- **تحقق عند البدء.** قارن البيانات الوصفية بالمخطط الحي (مثلًا، عبر مخطط المعلومات في قاعدة البيانات) حين يقلع التطبيق أو في اختبار، حتى يخفق العمود المعاد تسميته سريعًا بدلًا من أول طلب.
- **قرّر بين التفسير والتوليد.** التفسير أبسط بناءً وتغييرًا. وتوليد الشيفرة (كما تفعل بعض مخطِّطات الكائنات العلائقية وبناة الاستعلامات لـTypeScript من ملف مخطط) يعطي شيفرة مقروءة، وسريعة، ومحددة الأنواع ساكنًا، لكن يجب أن تعيد التوليد بعد كل تغيير.
- **خزّن المشتقات مؤقتًا.** ابنِ قوائم الأعمدة وسلاسل SQL مرة لكل كيان، كما يفعل المُنشئ أعلاه، لا مرة لكل استدعاء.
- **احتفظ بفتحة هروب.** اسمح بمحوّل مخصص، أو تجاوز SQL خام، أو مخطِّط مكتوب يدويًا للأصناف القليلة التي لا تتلاءم. ولا تنمِّ لغة البيانات الوصفية لتغطي كل شيء.
- **اربط الوراثة صراحةً.** البيانات الوصفية حيث تعلن [وراثة جدول الصنف](../وراثة-جدول-الصنف/)، أو [وراثة الجدول الواحد](../وراثة-الجدول-الواحد/)، أو [وراثة الجدول الملموس](../وراثة-الجدول-الملموس/) لهرم، مع عمود المميِّز.
- **أعد استخدام البيانات الوصفية للاستعلامات.** يستطيع [كائن الاستعلام](../كائن-الاستعلام/) قبول أسماء حقول النطاق واستخدام البيانات الوصفية لترجمتها إلى أعمدة، فلا يكتب المستدعون أسماء أعمدة أبدًا.

## استخدامات معروفة

- يربط Hibernate الأصناف باستخدام توصيفات Jakarta Persistence أو ملفات ربط XML، مفسّرة وقت التشغيل.
- يبني Entity Framework Core نموذجه من الأعراف، وسمات توصيف البيانات، والتهيئة السلسة في `OnModelCreating`.
- يصف الربط التصريحي في SQLAlchemy الجداول والأعمدة سماتِ أصناف، يقرؤها مخطِّط الكائنات العلائقي لبناء تهيئة مخطِّطه.
- يصف TypeORM وMikroORM الكيانات بمزخرفات TypeScript تسجّل البيانات الوصفية للأعمدة ليقرأها مخطِّط الكائنات العلائقي.
- يسلك Prisma طريق توليد الشيفرة: يصف ملف مخطط النماذج، ويُصدر مولّد عميلًا محدد الأنواع.

## أنماط ذات صلة

- [مُخطِّط البيانات](../مُخطِّط-البيانات/): تخطيط البيانات الوصفية الطريقة المعتادة لتطبيق مخطِّط بيانات بشكل عام بدلًا من صنف مكتوب يدويًا لكل كيان.
- [كائن الاستعلام](../كائن-الاستعلام/): يستخدم البيانات الوصفية لترجمة أسماء حقول النطاق إلى أسماء أعمدة عند بناء SQL.
- [المستودع](../المستودع/): يجلس فوق مخطِّط موجه بالبيانات الوصفية ويمنح النطاق واجهة شبيهة بالمجموعة.
- [حقل الهوية](../حقل-الهوية/): تسجّل البيانات الوصفية أي حقل هو الهوية وكيف يُولَّد.
- [العرف بدلًا من التهيئة](../العرف-بدلًا-من-التهيئة/): يستنتج أغلب البيانات الوصفية للربط من الأسماء، فلا تعلن إلا الاستثناءات.
- [وراثة جدول الصنف](../وراثة-جدول-الصنف/): إحدى استراتيجيات الوراثة التي تختارها البيانات الوصفية عادةً.
- [المفسّر](../المفسّر/): مخطِّط البيانات الوصفية الانعكاسي مفسّر للغة ربط صغيرة.

## المراجع وقراءات إضافية

- Martin Fowler، *Patterns of Enterprise Application Architecture*، Addison-Wesley، 2002. مدخل الفهرس الأصلي، يناقش البرامج الانعكاسية مقابل توليد الشيفرة. <https://martinfowler.com/books/eaa.html>
- Martin Fowler، «Metadata Mapping»، Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/metadataMapping.html>
- Microsoft، «Creating and Configuring a Model»، توثيق Entity Framework Core. <https://learn.microsoft.com/en-us/ef/core/modeling/>
- Jakarta EE، مواصفة «Jakarta Persistence». تعرّف توصيفات الربط القياسية وواصفات XML. <https://jakarta.ee/specifications/persistence/>
- Hibernate ORM User Guide. <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- توثيق SQLAlchemy، «Table Configuration with Declarative». <https://docs.sqlalchemy.org/en/20/orm/declarative_tables.html>
- TypeScript Handbook، «Decorators». <https://www.typescriptlang.org/docs/handbook/decorators.html>
- توثيق Prisma، «Prisma schema overview». <https://www.prisma.io/docs/orm/prisma-schema/overview>
- ويكيبيديا، «Object-relational mapping». <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
