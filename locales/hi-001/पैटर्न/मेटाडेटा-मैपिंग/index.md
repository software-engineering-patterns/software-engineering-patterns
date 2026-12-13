---
title: मेटाडेटा मैपिंग
slug: मेटाडेटा-मैपिंग
category: enterprise-application
kind: pattern
summary: बताएँ कि ऑब्जेक्ट फ़ील्ड डेटाबेस कॉलम से कैसे मेल खाते हैं, डेटा के रूप में, और हर क्लास के लिए हाथ से मैपिंग कोड लिखने के बजाय एक सामान्य mapper को वह विवरण पढ़ने दें।
aliases:
  - मेटाडेटा मैपिंग
  - मैपिंग मेटाडेटा
  - घोषणात्मक मैपिंग
  - Mapping Metadata
  - Declarative Mapping
tags:
  - object-relational-mapping
  - persistence
  - metaprogramming
  - configuration
related:
  - डेटा-मैपर
  - क्वेरी-ऑब्जेक्ट
  - रिपॉज़िटरी
  - आइडेंटिटी-फ़ील्ड
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
  - क्लास-टेबल-इनहेरिटेंस
  - इंटरप्रेटर
---
# मेटाडेटा मैपिंग

## सारांश

Metadata Mapping एक object-relational मैपिंग के विवरण, जैसे एक क्लास किस टेबल में रहती है और हर फ़ील्ड किस कॉलम से मैप होता है, हाथ से लिखे कोड के बजाय एक घोषणात्मक विवरण में रखता है। एक अकेला सामान्य mapper SQL बनाने और पंक्तियों को ऑब्जेक्ट में और वापस बदलने के लिए वह विवरण पढ़ता है। विवरण कॉन्फ़िगरेशन फ़ाइलों, कोड में annotations या decorators, या एक सादी डेटा संरचना से आ सकता है, और इसे रनटाइम पर interpret किया जा सकता है या पहले से कोड जनरेट करने के लिए उपयोग किया जा सकता है।

## अन्य नाम

मैपिंग मेटाडेटा, घोषणात्मक मैपिंग। व्यवहार में यह उन तंत्रों के नामों के तहत दिखता है जो इसे ले जाते हैं: Hibernate मैपिंग फ़ाइलें, Jakarta Persistence annotations, Entity Framework Core का fluent model कॉन्फ़िगरेशन, और TypeScript ORMs में decorators।

## उद्देश्य

उस दोहराव वाले, त्रुटि-प्रवण कोड को हटाएँ जो हर फ़ील्ड को एक ऑब्जेक्ट और एक पंक्ति के बीच कॉपी करता है, पत्राचार को एक बार डेटा के रूप में व्यक्त करके और कॉपी करने, क्वेरी बनाने, और टाइप रूपांतरण को एक बार, सामान्य रूप से, लागू करके।

## समस्या

आप हाथ से लिखी [डेटा मैपर](../डेटा-मैपर/) परत के साथ एक क्लिनिक शेड्यूलिंग सिस्टम बना रहे हैं। `AppointmentMapper` में ग्यारह कॉलम सूचीबद्ध करता एक `SELECT`, वही ग्यारह सूचीबद्ध करता एक `INSERT`, उनमें से दस सूचीबद्ध करता एक `UPDATE`, और एक `load` मेथड है जो पंक्ति से ग्यारह फ़ील्ड कॉपी करता है, `starts_at` को एक string से एक `Date` में और `status` को एक टेक्स्ट कोड से एक union टाइप में बदलते हुए। `PatientMapper`, `ClinicianMapper`, `RoomMapper`, और `InvoiceMapper` अलग नामों के साथ उसी आकार के हैं।

फिर कोई appointments में `telehealth_url` जोड़ता है। वे इसे `SELECT` और `load` में जोड़ते हैं, `UPDATE` भूल जाते हैं, और दो हफ़्तों तक हर पुनर्निर्धारित appointment चुपचाप अपना वीडियो लिंक गिरा देता है। इसे पकड़ने के लिए एक कोड समीक्षा को आँख से कॉलम नामों की पाँच सूचियों की तुलना करनी होती।

यह कोड कठिन नहीं, बस उबाऊ है, और ऊब ठीक इसी तरह के बग को जन्म देती है। हर mapper वही एल्गोरिदम दोहराता है। केवल नाम और रूपांतरण भिन्न हैं, और वे तथ्य हैं, लॉजिक नहीं।

## संदर्भ और प्रभावी कारक

- **मैपिंग कोड अत्यधिक दोहराव वाला है।** वही एल्गोरिदम (कॉलम सूचीबद्ध करो, parameters बाँधो, टाइप बदलो, ऑब्जेक्ट बनाओ) हर क्लास के लिए एक बार दिखता है।
- **दोहराव बहाव पैदा करता है।** `SELECT`, `INSERT`, `UPDATE`, और `load` में कॉलम की सूचियों को सहमत होना चाहिए, और कुछ भी उन्हें मजबूर नहीं करता।
- **मैपिंग वह जानकारी है जो दूसरे टूल चाहते हैं।** migrations, स्कीमा सत्यापन, क्वेरी बिल्डर, और admin स्क्रीन सभी को वही टेबल और कॉलम नाम जानने हैं।
- **सामान्य कोड पढ़ना और डीबग करना कठिन है।** एक reflective इंजन से होकर एक stack trace `AppointmentMapper.load` से होकर एक की तुलना में कम कहता है।
- **हर मैपिंग नियमित नहीं।** कुछ फ़ील्ड को कस्टम रूपांतरण, गणना किए कॉलम, या joins चाहिए जिन्हें एक सरल विवरण व्यक्त नहीं कर सकता।
- **hot paths पर प्रदर्शन मायने रखता है।** हर पंक्ति पर मेटाडेटा interpret करना सीधी-रेखा कोड की तुलना में कुछ लागत लेता है।

## समाधान

मैपिंग को डेटा के रूप में वर्णित करें। हर क्लास के लिए, टेबल नाम, कौन सा फ़ील्ड पहचान है, और हर फ़ील्ड के लिए उसका कॉलम नाम और डेटाबेस और डोमेन प्रतिनिधित्व के बीच कोई भी रूपांतरण दर्ज करें। फिर एक सामान्य mapper लिखें जो, एक क्लास का मेटाडेटा दिए जाने पर, कॉलम सूचियाँ बना सके, `SELECT`, `INSERT`, और `UPDATE` स्टेटमेंट जनरेट कर सके, क्वेरी में फ़ील्ड नामों को कॉलम नामों में अनुवाद कर सके, और पंक्तियों को ऑब्जेक्ट में लोड कर सके।

मेटाडेटा का उपयोग करने के दो तरीके हैं:

- **Reflective (interpreted) मैपिंग**: सामान्य mapper रनटाइम पर मेटाडेटा पढ़ता है और मान ले जाने के लिए [reflection](https://en.wikipedia.org/wiki/Reflective_programming) या गतिशील प्रॉपर्टी पहुँच का उपयोग करता है। यह लचीला है और किसी build क़दम की ज़रूरत नहीं।
- **कोड जनरेशन**: एक टूल मेटाडेटा पढ़ता है और सामान्य mapper क्लास को सोर्स कोड के रूप में उत्सर्जित करता है, जिसे आप हाथ से लिखे कोड की तरह compile और चलाते हैं। यह तेज़ और step through करने में आसान है, एक build क़दम और प्रबंधित करने को जनरेट की गई फ़ाइलों की लागत पर।

प्रतिभागी हैं:

- **मैपिंग मेटाडेटा**: टेबल, कॉलम, पहचान, और रूपांतरणों का विवरण। यह एक अलग फ़ाइल में, डोमेन क्लास पर annotations या decorators में, या एक टाइप्ड डेटा संरचना में रह सकता है।
- **सामान्य mapper**: वह कोड जो किसी भी मैप की गई क्लास के लिए डेटाबेस ऑपरेशन करने के लिए मेटाडेटा interpret करता है।
- **टाइप converters**: छोटे ऑब्जेक्ट जो कॉलम मानों और डोमेन मानों (तिथियाँ, enums, पैसा, JSON) के बीच अनुवाद करते हैं।
- **डोमेन क्लास**: आदर्श रूप से डेटाबेस से अनजान, उन annotations को छोड़कर जिन्हें आप उन पर रखना चुनें।

## संरचना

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

हर डोमेन टाइप का एक `EntityMap` है जो टेबल, key, और हर फ़ील्ड के लिए एक `FieldSpec` का नाम बताता है। `MetadataMapper` एक बार लिखा जाता है। लोड करने के लिए कहे जाने पर, यह मेटाडेटा से कॉलम सूची बनाता है, क्वेरी चलाता है, और हर मान को एक नए ऑब्जेक्ट में कॉपी और बदलने के लिए field specs पर चलता है। सहेजने के लिए कहे जाने पर, यह उन्हीं specs पर दूसरी दिशा में चलता है। क्योंकि `SELECT`, `INSERT`, और `UPDATE` सभी एक सूची से आते हैं, वे अलग नहीं बह सकते।

## उदाहरण

डोमेन टाइप और कुछ पुनः उपयोग योग्य converters से शुरू करें:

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

मेटाडेटा सादा, टाइप्ड डेटा है। मैप किया गया टाइप `FieldMap<T>` `T` की हर प्रॉपर्टी के लिए एक प्रविष्टि माँगता है, इसलिए `Appointment` में `telehealthUrl` को मैप किए बिना जोड़ना एक मौन डेटा हानि के बजाय एक compile त्रुटि है।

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

एक सामान्य mapper हर एंटिटी की सेवा करता है। यह रनटाइम पर मेटाडेटा interpret करता है:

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

उपयोग हर मैप किए गए टाइप के लिए एक जैसा है, और एक छठी एंटिटी जोड़ने का मतलब मेटाडेटा लिखना है, mapper नहीं:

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

टेबल और कॉलम नाम केवल मेटाडेटा से आते हैं, कभी कॉलर से नहीं, इसलिए उन्हें SQL टेक्स्ट में रखना सुरक्षित है; मान हमेशा bound parameters के रूप में यात्रा करते हैं। `NULL` के लिए converter छोड़ दिया जाता है ताकि `email` जैसे nullable कॉलम `null` के रूप में round-trip करें।

## कब उपयोग करें

- आपके पास नियमित, फ़ील्ड-दर-फ़ील्ड मैपिंग वाली कई क्लास हैं, और हाथ से लिखे mappers अधिकांशतः अलग नामों के साथ एक ही कोड हैं।
- कॉलम सूचियाँ `SELECT`, `INSERT`, `UPDATE`, और लोड कोड के बीच बहती रहती हैं, डेटा हानि बग पैदा करती हैं।
- दूसरे टूल को वही मैपिंग तथ्य चाहिए: migrations, स्कीमा अंतर जाँच, डोमेन फ़ील्ड नाम स्वीकार करने वाले क्वेरी बिल्डर, ऑडिट लॉगिंग, या admin स्क्रीन।
- आप एक persistence फ़्रेमवर्क बना या बढ़ा रहे हैं, जहाँ मेटाडेटा उन क्लास को सपोर्ट करने का एकमात्र समझदार तरीका है जिन्हें आपने अभी नहीं देखा।
- आप चाहते हैं कि मैपिंग कई मेथड में फैले होने के बजाय डोमेन टाइप के बगल में एक संक्षिप्त घोषणा के रूप में समीक्षा योग्य हो।

## कब उपयोग न करें

- आपके पास मुट्ठी भर एंटिटी हैं। तीन स्पष्ट mappers एक सामान्य इंजन और मेटाडेटा की तुलना में पढ़ने और डीबग करने में आसान हैं।
- अधिकांश मैपिंग अनियमित हैं: गणना किए मान, बहु-टेबल लेखन, stored procedures, या अजीब एन्कोडिंग वाले legacy स्कीमा। मेटाडेटा में बचाव के रास्ते बढ़ते जाते हैं जब तक वह एक बदतर भाषा में लिखा कोड न बन जाए।
- आप पहले से एक ORM उपयोग करते हैं। उसका मेटाडेटा सिस्टम यही पैटर्न है; अपना बनाने के बजाय annotations या model कॉन्फ़िगरेशन लिखें।
- आपकी टीम हर क्वेरी पर प्रदर्शन और दृश्यता के लिए स्पष्ट SQL पसंद करती है। एक क्वेरी बिल्डर या टाइप्ड परिणामों के साथ सादा SQL एक मैपिंग परत से बेहतर हो सकता है।
- डोमेन मॉडल सरल है और डेटाबेस ही मॉडल है। [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) के साथ [एक्टिव रिकॉर्ड](../एक्टिव-रिकॉर्ड/) नामों से अधिकांश मैपिंग का अनुमान लगा सकता है और लगभग कोई मेटाडेटा नहीं चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| दोहराव वाला मैपिंग कोड हटाता है; एक इंजन हर क्लास की सेवा करता है | सामान्य इंजन को सादे कोड की तुलना में पढ़ना, डीबग करना, और step through करना कठिन है |
| कॉलम सूचियाँ एक स्रोत से व्युत्पन्न हैं, इसलिए वे बह नहीं सकतीं | अनियमित मैपिंग को बचाव के रास्ते चाहिए जो मेटाडेटा को जटिल बनाते हैं |
| मेटाडेटा दूसरे टूल चला सकता है: migrations, सत्यापन, क्वेरी अनुवाद | मेटाडेटा में ग़लतियाँ रनटाइम पर सामने आती हैं (जब तक टाइप्ड या जनरेटेड न हों) |
| एक एंटिटी जोड़ना एक घोषणा है, एक क्लास नहीं | reflective interpretation hot paths पर हर-पंक्ति overhead जोड़ता है |
| क्वेरी कोड डोमेन फ़ील्ड नाम उपयोग कर सकता है और उन्हें कॉलम में अनुवाद कर सकता है | डोमेन क्लास पर annotations डोमेन को persistence फ़्रेमवर्क से जोड़ते हैं |
| मैपिंग संक्षिप्त और समीक्षा करने में आसान हैं | इंजन स्वयं एक फ़्रेमवर्क है जिसे अब आप बनाए रखते हैं |

केंद्रीय तनाव स्पष्ट कोड और सामान्य मशीनरी के बीच है। हाथ से लिखे mappers स्पष्ट हैं: आप ठीक पढ़ सकते हैं कि कौन सा SQL चलता है और क्यों। Metadata Mapping उस स्पष्टता का सौदा संगति और लाभ के लिए करता है, क्योंकि हर क्लास एक ही परखे हुए इंजन द्वारा एक ही तरह से मैप होती है। यह सौदा तब फल देता है जब मैप की गई क्लास की संख्या बड़ी है और उनकी मैपिंग नियमित हैं, यही कारण है कि हर गंभीर ORM इस पर बना है। यह कुछ क्लास के लिए, या इतनी अनियमित मैपिंग के लिए फल नहीं देता कि मेटाडेटा को अपनी एक scripting भाषा चाहिए। टाइप्ड मेटाडेटा, जैसा उदाहरण में, वह कुछ सुरक्षा वापस पाता है जो सादी कॉन्फ़िगरेशन फ़ाइलें खो देती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **चुनें कि मेटाडेटा कहाँ रहता है।** अलग फ़ाइलें (XML, YAML, JSON) डोमेन क्लास को साफ़ रखती हैं लेकिन कोड से बहती हैं। annotations या decorators फ़ील्ड के बगल में बैठते हैं और वर्तमान रखने में आसान हैं, डोमेन में persistence चिंताओं की लागत पर। एक टाइप्ड डेटा संरचना, जैसी ऊपर, डोमेन को साफ़ रखती है और compiler को कवरेज जाँचने देती है।
- **TypeScript में टाइप्ड मेटाडेटा को प्राथमिकता दें।** `{ [K in keyof T]-?: FieldSpec<T[K]> }` जैसे मैप किए टाइप एक ग़ायब या ग़लत वर्तनी वाले फ़ील्ड को एक compile त्रुटि बनाते हैं और हर converter के टाइप को उसके फ़ील्ड से बाँधते हैं।
- **startup पर सत्यापित करें।** जब एप्लिकेशन boot होता है या एक टेस्ट में, मेटाडेटा की तुलना live स्कीमा से करें (उदाहरण के लिए, डेटाबेस के information schema के ज़रिए), ताकि एक नाम बदला कॉलम पहले अनुरोध पर नहीं बल्कि तेज़ी से विफल हो।
- **interpret करने और जनरेट करने के बीच तय करें।** interpret करना बनाने और बदलने में सरल है। कोड जनरेट करना (जैसा कुछ TypeScript ORMs और क्वेरी बिल्डर एक स्कीमा फ़ाइल से करते हैं) पठनीय, तेज़, स्थिर रूप से टाइप्ड कोड देता है, लेकिन आपको हर बदलाव के बाद फिर से जनरेट करना होगा।
- **व्युत्पन्न कलाकृतियों को कैश करें।** कॉलम सूचियाँ और SQL strings हर एंटिटी के लिए एक बार बनाएँ, जैसा ऊपर का constructor करता है, हर कॉल पर एक बार नहीं।
- **एक बचाव का रास्ता रखें।** उन कुछ क्लास के लिए जो फ़िट नहीं होतीं, एक कस्टम converter, एक raw SQL override, या एक हाथ से लिखे mapper की अनुमति दें। सब कुछ कवर करने के लिए मेटाडेटा भाषा न बढ़ाएँ।
- **inheritance स्पष्ट रूप से मैप करें।** मेटाडेटा वह जगह है जहाँ आप एक पदानुक्रम के लिए [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/), [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/), या [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/) घोषित करते हैं, discriminator कॉलम के साथ।
- **क्वेरी के लिए मेटाडेटा का पुनः उपयोग करें।** एक [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/) डोमेन फ़ील्ड नाम स्वीकार कर सकता है और उन्हें कॉलम में अनुवाद करने के लिए मेटाडेटा उपयोग कर सकता है, ताकि कॉलर कभी कॉलम नाम न लिखें।

## ज्ञात उपयोग

- Hibernate Jakarta Persistence annotations या XML मैपिंग फ़ाइलों का उपयोग करके क्लास मैप करता है, रनटाइम पर interpret किए गए।
- Entity Framework Core अपना model परिपाटियों, data annotation attributes, और `OnModelCreating` में fluent कॉन्फ़िगरेशन से बनाता है।
- SQLAlchemy की declarative मैपिंग टेबल और कॉलम को क्लास attributes के रूप में वर्णित करती है, जिन्हें ORM अपना mapper कॉन्फ़िगरेशन बनाने के लिए पढ़ता है।
- TypeORM और MikroORM एंटिटी को TypeScript decorators से वर्णित करते हैं जो ORM के पढ़ने के लिए कॉलम मेटाडेटा दर्ज करते हैं।
- Prisma कोड जनरेशन का रास्ता लेता है: एक स्कीमा फ़ाइल models का वर्णन करती है, और एक जनरेटर एक टाइप्ड क्लाइंट उत्सर्जित करता है।

## संबंधित पैटर्न

- [डेटा मैपर](../डेटा-मैपर/): Metadata Mapping हर एंटिटी के लिए एक हाथ से लिखी क्लास के बजाय एक data mapper को सामान्य रूप से लागू करने का सामान्य तरीका है।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): SQL बनाते समय डोमेन फ़ील्ड नामों को कॉलम नामों में अनुवाद करने के लिए मेटाडेटा उपयोग करता है।
- [रिपॉज़िटरी](../रिपॉज़िटरी/): एक मेटाडेटा-चालित mapper के ऊपर बैठता है और डोमेन को एक संग्रह-जैसा इंटरफ़ेस देता है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): मेटाडेटा दर्ज करता है कि कौन सा फ़ील्ड पहचान है और वह कैसे जनरेट होता है।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): नामों से अधिकांश मैपिंग मेटाडेटा का अनुमान लगाता है, इसलिए आप केवल अपवाद घोषित करते हैं।
- [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/): inheritance रणनीतियों में से एक जिसे मेटाडेटा आमतौर पर चुनता है।
- [इंटरप्रेटर](../इंटरप्रेटर/): एक reflective मेटाडेटा mapper एक छोटी मैपिंग भाषा के लिए एक interpreter है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, reflective प्रोग्राम बनाम कोड जनरेशन पर चर्चा करते हुए। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Metadata Mapping”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/metadataMapping.html>
- Microsoft, “Creating and Configuring a Model”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/>
- Jakarta EE, “Jakarta Persistence” विनिर्देश। मानक मैपिंग annotations और XML descriptors को परिभाषित करता है। <https://jakarta.ee/specifications/persistence/>
- Hibernate ORM User Guide। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy दस्तावेज़ीकरण, “Table Configuration with Declarative”। <https://docs.sqlalchemy.org/en/20/orm/declarative_tables.html>
- TypeScript Handbook, “Decorators”। <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Prisma दस्तावेज़ीकरण, “Prisma schema overview”। <https://www.prisma.io/docs/orm/prisma-schema/overview>
- Wikipedia, “Object-relational mapping”। <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
