---
title: क्वेरी ऑब्जेक्ट
slug: क्वेरी-ऑब्जेक्ट
category: enterprise-application
kind: pattern
summary: एक डेटाबेस क्वेरी को डोमेन शब्दों से बने एक ऑब्जेक्ट के रूप में प्रस्तुत करें, जो फिर स्वयं को SQL या किसी दूसरी क्वेरी भाषा में अनुवाद कर सके।
aliases:
  - क्वेरी ऑब्जेक्ट
  - क्राइटेरिया ऑब्जेक्ट
  - Criteria Object
  - Criteria Query
tags:
  - object-relational-mapping
  - persistence
  - querying
  - domain-specific-language
related:
  - रिपॉज़िटरी
  - स्पेसिफ़िकेशन
  - इंटरप्रेटर
  - मेटाडेटा-मैपिंग
  - डेटा-मैपर
  - फ़्लुएंट-इंटरफ़ेस
  - बिल्डर
  - कंपोज़िट
---
# क्वेरी ऑब्जेक्ट

## सारांश

एक Query Object एक ऐसा ऑब्जेक्ट है जो एक डेटाबेस क्वेरी को डोमेन मॉडल के शब्दों में प्रस्तुत करता है: फ़ील्ड, तुलनाएँ, संयोजन, क्रम, और paging। कॉलर इसे criteria जोड़कर बनाते हैं, और Query Object स्वयं को केवल अंतिम क्षण में SQL (या एक दस्तावेज़ क्वेरी, या एक API कॉल) में बदलता है। यह बाकी एप्लिकेशन को SQL strings लिखे बिना या टेबल और कॉलम नाम जाने बिना डेटाबेस से प्रश्न पूछने देता है।

## अन्य नाम

क्राइटेरिया ऑब्जेक्ट, क्राइटेरिया क्वेरी। Hibernate और Jakarta Persistence API अपने संस्करणों को Criteria API कहते हैं; .NET के LINQ (Language Integrated Query) expression trees एक भाषा-स्तरीय संबंधी हैं।

## उद्देश्य

कोड को क्वेरी डोमेन की शब्दावली में, जोड़ने योग्य ऑब्जेक्ट के रूप में, व्यक्त करने दें, और डेटाबेस की क्वेरी भाषा में अनुवाद को एक जगह रखें।

## समस्या

आप एक ऑनलाइन स्टोर का बैक ऑफ़िस चलाते हैं। ऑर्डर खोज स्क्रीन में एक दर्जन वैकल्पिक फ़िल्टर हैं: स्थिति, न्यूनतम कुल, इस तिथि के बाद दिया गया, ग्राहक ईमेल में शामिल, शिपिंग देश, और कुछ और। हर संयोजन एक अलग `WHERE` clause पैदा करता है।

पहला संस्करण strings जोड़ता है: `if (filters.status) sql += " AND status = '" + filters.status + "'"`। यह तब तक काम करता है जब तक कोई O'Brien नाम के ग्राहक को नहीं खोजता और क्वेरी टूट जाती है, और तभी आपको एहसास होता है कि यह शुरू से एक [SQL injection](https://en.wikipedia.org/wiki/SQL_injection) छेद था। दूसरा संस्करण placeholders उपयोग करता है, लेकिन अब कोड इंडेक्स काउंटरों का एक उलझाव है, कॉलम नाम (`total_cents`, `placed_at`, `ship_country`) सर्विस परत में बिखरे हैं, और जब डेटाबेस टीम `ship_country` का नाम `shipping_country_code` करती है तो आप कोडबेस में string literals grep कर रहे होते हैं।

फिर रिपोर्टिंग टीम एक CSV निर्यात के लिए वही फ़िल्टर चाहती है, और ग्राहक सेवा टूल “इस ग्राहक के अभी भी खुले ऑर्डर” चाहता है, जो फिर वही लॉजिक है। string-बनाने वाले कोड की हर कॉपी थोड़ी बहती है। आपको “लंबित या भुगतान किए गए ऑर्डर, 100 डॉलर से ऊपर, इस महीने दिए गए” को एक मान के रूप में वर्णित करने, उसे इधर-उधर पास करने, पुनः उपयोग करने, टेस्ट करने, और कोड के एक टुकड़े को उसे सही SQL में बदलने देने का तरीका चाहिए।

## संदर्भ और प्रभावी कारक

- **क्वेरी गतिशील रूप से जोड़ी जाती हैं।** वैकल्पिक फ़िल्टर, उपयोगकर्ता-चुने क्रम, और paging का मतलब है कि SQL टेक्स्ट रनटाइम तक ज्ञात नहीं।
- **SQL strings भंगुर हैं।** हाथ से बनी strings injection बग, typos, और placeholder बेमेल को आमंत्रित करती हैं जो केवल क्वेरी चलने पर दिखते हैं।
- **कॉलर डोमेन शब्दों में सोचते हैं।** सर्विस परत “ऑर्डर” और “कुल” के बारे में जानती है, `orders.total_cents` के बारे में नहीं।
- **स्कीमा ज्ञान एक जगह होना चाहिए।** कोड में बिखरे कॉलम नाम हर नाम बदलने को एक खोज बना देते हैं।
- **क्वेरी पुनः उपयोग योग्य और टेस्ट योग्य होनी चाहिए।** वही criteria एक स्क्रीन, एक निर्यात, और एक टेस्ट की सेवा करें, आदर्श रूप से बिना डेटाबेस के।
- **अमूर्तता रिस सकती है या लागत ले सकती है।** आपकी अपनी एक क्वेरी भाषा छिपा सकती है कि वास्तव में कौन सा SQL चलता है, और यह कभी सब कुछ कवर नहीं करती जो SQL कर सकता है।

## समाधान

एक क्वेरी को ऑब्जेक्ट के एक ट्री के रूप में मॉडल करें। leaf criteria एक डोमेन फ़ील्ड की तुलना एक मान से करते हैं (`total >= 10000`, `status in (pending, paid)`)। composite criteria दूसरों को `and` और `or` से जोड़ते हैं। Query Object criteria और क्रम और paging रखता है, और एक मेथड उजागर करता है जो पूरे ट्री को bound parameters के साथ एक क्वेरी string में render करती है। फ़ील्ड नाम डोमेन नाम हैं; Query Object उन्हें कॉलम में अनुवाद करने के लिए मैपिंग जानकारी उपयोग करता है, अक्सर [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/) से।

यह क्वेरी पर लागू [इंटरप्रेटर](../इंटरप्रेटर/) पैटर्न है: criteria ट्री abstract syntax है, और SQL में render करना एक व्याख्या है। क्योंकि ट्री बस डेटा है, आप दूसरी व्याख्याएँ जोड़ सकते हैं, जैसे टेस्ट या कैशिंग के लिए इसे मेमोरी में ऑब्जेक्ट के विरुद्ध मूल्यांकन करना।

प्रतिभागी हैं:

- **Criterion**: एक फ़ील्ड पर एक leaf शर्त, या दूसरे criteria को जोड़ने वाला एक composite (एक [कंपोज़िट](../कंपोज़िट/))।
- **Query Object**: criteria, क्रम, और paging रखता है; उन्हें बनाने के लिए एक [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/) देता है।
- **फ़ील्ड मैपिंग**: डोमेन फ़ील्ड नामों को कॉलम नामों में अनुवाद करती है।
- **Renderer**: criteria ट्री पर चलता है और क्वेरी टेक्स्ट और parameters पैदा करता है। यह अक्सर क्वेरी पर ही एक मेथड है।
- **Executor**: आमतौर पर एक [रिपॉज़िटरी](../रिपॉज़िटरी/) या [डेटा मैपर](../डेटा-मैपर/), जो render की गई क्वेरी चलाता है और पंक्तियों को डोमेन ऑब्जेक्ट में बदलता है।

## संरचना

```mermaid
classDiagram
    class Query~T~ {
        +where(criterion) Query
        +orderBy(field, direction) Query
        +page(number, size) Query
        +toSql(table, columns) SqlText
        +matches(entity: T) boolean
    }
    class Criterion~T~ {
        <<union>>
    }
    class Comparison {
        field
        op
        value
    }
    class InList {
        field
        values
    }
    class Junction {
        op: and or
        criteria
    }
    class OrderRepository {
        +search(query) Order[]
    }
    Query o-- Criterion
    Criterion <|-- Comparison
    Criterion <|-- InList
    Criterion <|-- Junction
    Junction o-- Criterion
    OrderRepository --> Query : renders and runs
```

क्लाइंट डोमेन शब्दों में criteria जोड़कर एक `Query` बनाता है। एक `Junction` दूसरे criteria रखता है, इसलिए मनमाने ढंग से नेस्टेड `and` और `or` शर्तें एक ट्री बनाती हैं। repository क्वेरी से एक टेबल और एक फ़ील्ड-से-कॉलम map के विरुद्ध ख़ुद को render करने को कहती है, परिणामी टेक्स्ट को उसके parameters के साथ चलाती है, और पंक्तियों को वापस ऑर्डर में मैप करती है। वही ट्री `matches` से सीधे ऑब्जेक्ट के विरुद्ध मूल्यांकित किया जा सकता है।

## उदाहरण

डोमेन टाइप और criteria से शुरू करें। सहायक फ़ंक्शन टाइप सिस्टम का उपयोग करते हैं ताकि `gte("totalCents", "lots")` या `eq("stauts", "paid")` compile होने में विफल हो।

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  shippingCountry: string;
  placedAt: Date;
}

type Field<T> = keyof T & string;
type Scalar = string | number | boolean | Date;

export type Criterion<T> =
  | { kind: "compare"; field: Field<T>; op: "=" | "<>" | ">" | ">=" | "<" | "<="; value: Scalar }
  | { kind: "in"; field: Field<T>; values: readonly Scalar[] }
  | { kind: "contains"; field: Field<T>; text: string }
  | { kind: "junction"; op: "AND" | "OR"; criteria: readonly Criterion<T>[] };

export const eq = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "=", value });
export const gte = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: ">=", value });
export const lt = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "<", value });
export const isIn = <T, K extends Field<T>>(field: K, values: readonly (T[K] & Scalar)[]): Criterion<T> =>
  ({ kind: "in", field, values });
export const contains = <T, K extends Field<T>>(field: K, text: string): Criterion<T> =>
  ({ kind: "contains", field, text });
export const anyOf = <T>(...criteria: Criterion<T>[]): Criterion<T> =>
  ({ kind: "junction", op: "OR", criteria });
```

Query Object criteria, क्रम, और paging एकत्र करता है, और दो व्याख्याएँ जानता है: SQL rendering और इन-मेमोरी मिलान।

```typescript
export type ColumnMap<T> = Record<Field<T>, string>;
export interface SqlText {
  text: string;
  params: unknown[];
}

export class Query<T> {
  private readonly criteria: Criterion<T>[] = [];
  private readonly ordering: { field: Field<T>; direction: "ASC" | "DESC" }[] = [];
  private limit?: number;
  private offset = 0;

  where(criterion: Criterion<T>): this {
    this.criteria.push(criterion);
    return this;
  }

  orderBy(field: Field<T>, direction: "ASC" | "DESC" = "ASC"): this {
    this.ordering.push({ field, direction });
    return this;
  }

  page(pageNumber: number, pageSize: number): this {
    this.limit = pageSize;
    this.offset = (Math.max(pageNumber, 1) - 1) * pageSize;
    return this;
  }

  toSql(table: string, columns: ColumnMap<T>): SqlText {
    const params: unknown[] = [];
    const bind = (value: unknown) => `$${params.push(value)}`;

    const render = (c: Criterion<T>): string => {
      switch (c.kind) {
        case "compare":
          return `${columns[c.field]} ${c.op} ${bind(c.value)}`;
        case "in":
          return c.values.length ? `${columns[c.field]} = ANY(${bind(c.values)})` : "FALSE";
        case "contains":
          return `${columns[c.field]} ILIKE ${bind(`%${c.text.replace(/[\\%_]/g, "\\$&")}%`)}`;
        case "junction":
          return c.criteria.length
            ? `(${c.criteria.map(render).join(` ${c.op} `)})`
            : c.op === "AND" ? "TRUE" : "FALSE";
      }
    };

    let text = `SELECT * FROM ${table}`;
    if (this.criteria.length) text += ` WHERE ${this.criteria.map(render).join(" AND ")}`;
    if (this.ordering.length) {
      text += ` ORDER BY ${this.ordering.map((o) => `${columns[o.field]} ${o.direction}`).join(", ")}`;
    }
    if (this.limit !== undefined) text += ` LIMIT ${bind(this.limit)} OFFSET ${bind(this.offset)}`;
    return { text, params };
  }

  // A second interpretation of the same tree, for in-memory fakes and caches.
  matches(entity: T): boolean {
    const test = (c: Criterion<T>): boolean => {
      if (c.kind === "junction") {
        return c.op === "AND" ? c.criteria.every(test) : c.criteria.some(test);
      }
      const actual = entity[c.field] as unknown;
      switch (c.kind) {
        case "in":
          return c.values.some((v) => sameValue(actual, v));
        case "contains":
          return String(actual).toLowerCase().includes(c.text.toLowerCase());
        case "compare":
          return compare(actual, c.op, c.value);
      }
    };
    return this.criteria.every(test);
  }
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v) as string | number | boolean;
const sameValue = (a: unknown, b: unknown) => comparable(a) === comparable(b);

function compare(a: unknown, op: string, b: unknown): boolean {
  const [x, y] = [comparable(a), comparable(b)];
  switch (op) {
    case "=": return x === y;
    case "<>": return x !== y;
    case ">": return x > y;
    case ">=": return x >= y;
    case "<": return x < y;
    default: return x <= y;
  }
}
```

कॉलम मैपिंग एकमात्र जगह है जहाँ स्कीमा दिखता है। एक repository क्वेरी चलाती है:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

const orderColumns: ColumnMap<Order> = {
  id: "id",
  customerEmail: "customer_email",
  status: "status",
  totalCents: "total_cents",
  shippingCountry: "shipping_country_code",
  placedAt: "placed_at",
};

interface OrderRow {
  id: string;
  customer_email: string;
  status: OrderStatus;
  total_cents: number;
  shipping_country_code: string;
  placed_at: Date;
}

export class OrderRepository {
  constructor(private readonly db: Sql) {}

  async search(query: Query<Order>): Promise<Order[]> {
    const { text, params } = query.toSql("orders", orderColumns);
    const rows = await this.db.query<OrderRow>(text, params);
    return rows.map((r) => ({
      id: r.id,
      customerEmail: r.customer_email,
      status: r.status,
      totalCents: r.total_cents,
      shippingCountry: r.shipping_country_code,
      placedAt: r.placed_at,
    }));
  }
}
```

खोज स्क्रीन अपने फ़ॉर्म को एक क्वेरी में अनुवाद करती है, बिना एक भी कॉलम नाम या SQL टुकड़े के:

```typescript
interface OrderSearchForm {
  statuses?: OrderStatus[];
  minTotalCents?: number;
  emailContains?: string;
  placedAfter?: Date;
  page?: number;
}

export function orderSearch(form: OrderSearchForm): Query<Order> {
  const q = new Query<Order>();
  if (form.statuses?.length) q.where(isIn<Order, "status">("status", form.statuses));
  if (form.minTotalCents !== undefined) q.where(gte<Order, "totalCents">("totalCents", form.minTotalCents));
  if (form.emailContains) q.where(contains<Order, "customerEmail">("customerEmail", form.emailContains));
  if (form.placedAfter) q.where(gte<Order, "placedAt">("placedAt", form.placedAfter));
  return q.orderBy("placedAt", "DESC").page(form.page ?? 1, 50);
}

const query = orderSearch({ statuses: ["pending", "paid"], minTotalCents: 10_000, emailContains: "o'brien" });
console.log(query.toSql("orders", orderColumns));
// { text: "SELECT * FROM orders WHERE status = ANY($1) AND total_cents >= $2
//          AND customer_email ILIKE $3 ORDER BY placed_at DESC LIMIT $4 OFFSET $5",
//   params: [["pending", "paid"], 10000, "%o'brien%", 50, 0] }

const results = await new OrderRepository(db).search(query);

// The same query object filters an in-memory list in a unit test:
const fixture: Order[] = [
  { id: "o1", customerEmail: "kate.obrien@example.com", status: "paid", totalCents: 12_500, shippingCountry: "IE", placedAt: new Date() },
];
console.log(new Query<Order>().where(anyOf<Order>(eq<Order, "status">("status", "paid"), lt<Order, "totalCents">("totalCents", 500))).matches(fixture[0]!));
```

ईमेल में apostrophe हानिरहित है क्योंकि हर मान एक bound parameter है, और देश कॉलम के नाम बदलने ने `orderColumns` में एक पंक्ति छुई। स्पष्ट टाइप arguments केवल इसलिए हैं क्योंकि सहायक एंटिटी पर generic हैं; एक वास्तविक कोडबेस में आप उन्हें एक बार बाँधेंगे, उदाहरण के लिए एक छोटे `orderCriteria` ऑब्जेक्ट से जिसके फ़ंक्शन `Order` के लिए टाइप्ड हैं।

## कब उपयोग करें

- क्वेरी वैकल्पिक फ़िल्टर, क्रम विकल्पों, और paging से गतिशील रूप से बनती हैं, और string जोड़ना असुरक्षित या अपठनीय हो रहा है।
- आप चाहते हैं कि कॉलर डोमेन शब्दों में क्वेरी करें और कॉलम नाम और SQL dialect विवरण एक परत में रहें।
- वही criteria कई जगह चलने चाहिए: एक स्क्रीन, एक निर्यात, एक बैकग्राउंड जॉब, और टेस्ट।
- आप टेस्ट में एक इन-मेमोरी नक़ली repository चाहते हैं जो वास्तविक डेटाबेस जैसी ही क्वेरी का सम्मान करे।
- आप एक [रिपॉज़िटरी](../रिपॉज़िटरी/) बना रहे हैं और विशेष-उद्देश्य finders की एक लंबी सूची के बजाय एक सामान्य `matching(query)` मेथड चाहते हैं।
- आप एक से अधिक backend को लक्षित करते हैं (मान लीजिए SQL और एक खोज इंडेक्स) और कई renderers के साथ एक क्वेरी प्रतिनिधित्व चाहते हैं।

## कब उपयोग न करें

- आपकी क्वेरी कम और निश्चित हैं। एक हाथ से लिखे, parameterized SQL स्टेटमेंट के साथ एक नामित repository मेथड स्पष्ट और tune करने में आसान है।
- आप पहले से एक अच्छे criteria API, LINQ, या Kysely जैसे type-safe बिल्डर वाला ORM या क्वेरी बिल्डर उपयोग करते हैं। अपना लिखने के बजाय उसे उपयोग करें।
- क्वेरी को सरल criteria से परे SQL सुविधाएँ चाहिए: window functions, recursive common table expressions, lateral joins, विक्रेता-विशिष्ट hints। एक घरेलू क्वेरी भाषा पीछे रहेगी, और raw SQL ईमानदार विकल्प है।
- आवश्यकता एक बिज़नेस नियम है (“एक ऑर्डर अतिदेय है अगर...”) जो अधिकांशतः मेमोरी में मूल्यांकित होता है। वह [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/) है; एक query object उसे render कर सकता है, लेकिन नियम ही मुद्दा है।
- रिपोर्टिंग और एनालिटिक्स, जहाँ विश्लेषकों को पूरा SQL चाहिए। उन्हें views और एक केवल-पठन कनेक्शन दें, अपना डोमेन क्वेरी API नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कॉलम नामों से स्वतंत्र, डोमेन शब्दों में व्यक्त क्वेरी | सीखने को एक और अमूर्तता; डेवलपर को जानना होगा कि यह कौन सा SQL पैदा करता है |
| निर्माण से bound parameters, string-निर्मित injection बग को समाप्त करते हुए | कभी पूरा SQL कवर नहीं करता; जटिल क्वेरी को एक बचाव का रास्ता चाहिए |
| criteria जुड़ते हैं, इसलिए फ़िल्टर स्क्रीन और जॉब में पुनः उपयोग योग्य हैं | जनरेट किया SQL हाथ से लिखे SQL की तुलना में tune करना कठिन हो सकता है |
| स्कीमा या dialect बदलने पर बदलने की एक जगह | एक पूर्ण-सुविधा query object लिखना एक बड़ा काम है; आमतौर पर आपको नहीं लिखना चाहिए |
| क्वेरी मान हैं: लॉग, कैश, टेस्ट, और इधर-उधर पास करना आसान | इन-मेमोरी और SQL व्याख्याएँ असहमत हो सकती हैं (collation, null हैंडलिंग, case) |
| कई renderers अलग backends को लक्षित कर सकते हैं | फ़ील्ड नामों और मानों की टाइप सुरक्षा के लिए सावधान generic typing चाहिए |

केंद्रीय तनाव अमूर्तता और डेटाबेस की पूरी शक्ति तक पहुँच के बीच है। एक Query Object आपको सुरक्षा, पुनः उपयोग, और एक डोमेन शब्दावली देता है, और यह डेटाबेस को बस इतना छिपाता है कि आप भूल सकते हैं कि यह क्या कर रहा है। सबसे अच्छी जगह रोज़मर्रा की फ़िल्टर की गई सूचियों और खोजों का बड़ा वर्ग है, जहाँ criteria सरल हैं और संयोजन मायने रखता है। जब एक क्वेरी को वास्तविक SQL कौशल चाहिए, तो Query Object से बाहर निकलें, SQL लिखें, और repository में उसे एक नाम दें। Fowler नोट करते हैं कि एक पूर्ण Query Object बनाना परिष्कृत है और अधिकांश टीमें इसे स्वयं लिखने के बजाय एक मैपिंग टूल से पाती हैं। वह सलाह आज और भी लागू होती है, जब हर प्रमुख भाषा में परिपक्व क्वेरी बिल्डर और ORMs मौजूद हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पुनः उपयोग के लिए अपरिवर्तनीयता को प्राथमिकता दें।** उदाहरण संक्षिप्तता के लिए बदलता है। अगर क्वेरी साझा हैं (कई स्क्रीन द्वारा बढ़ाई गई एक आधार क्वेरी), तो हर बिल्डर मेथड को एक नया इंस्टेंस लौटाने दें ताकि एक कॉलर दूसरे की क्वेरी न बदल सके।
- **renderer को dialect-जागरूक रखें।** placeholder syntax (`$1` बनाम `?`), `ILIKE`, `= ANY(...)`, और paging syntax डेटाबेस के बीच भिन्न हैं। dialect विकल्पों को criteria में नहीं, renderer में रखें।
- **`LIKE` patterns में wildcard अक्षरों को escape करें।** bound parameters injection रोकते हैं, लेकिन `%` टाइप करने वाला एक उपयोगकर्ता फिर भी एक pattern का अर्थ बदलता है।
- **दो व्याख्याओं पर नज़र रखें।** अगर आप टेस्ट के लिए मेमोरी में क्वेरी मूल्यांकित करते हैं, तो परिणामों को case संवेदनशीलता, null तुलनाओं, और समय क्षेत्रों पर डेटाबेस से मेल खाना चाहिए। एक integration test रखें जो वही क्वेरी एक वास्तविक डेटाबेस के विरुद्ध चलाए।
- **क्रमबद्ध और फ़िल्टर योग्य फ़ील्ड की whitelist बनाएँ।** request parameters से फ़ील्ड नाम लेना केवल तब सुरक्षित है जब उन्हें कॉलम map से जाँचा जाए, जो टाइप्ड `keyof` फ़ील्ड compile समय पर करते हैं लेकिन HTTP सीमा पर नहीं।
- **Query by Example पर विचार करें।** सरल समानता खोजों के लिए, एक आंशिक डोमेन ऑब्जेक्ट (“इस स्थिति और इस देश वाले ऑर्डर”) क्वेरी के रूप में काम कर सकता है, और Query Object उसके गैर-ख़ाली फ़ील्ड से criteria बनाता है।
- **render किया SQL लॉग करें।** एक query object को उसका आउटपुट देखे बिना डीबग करना अनुमान है।

## ज्ञात उपयोग

- Hibernate का Criteria API और Jakarta Persistence Criteria API क्वेरी को ऑब्जेक्ट ग्राफ़ के रूप में बनाते हैं जो SQL में अनुवादित होते हैं।
- .NET में LINQ `IQueryable` पर क्वेरी को expression trees के रूप में प्रस्तुत करता है, जिन्हें Entity Framework Core SQL में अनुवाद करता है।
- SQLAlchemy की SQL expression भाषा और ORM क्वेरी API कॉलम expressions से `select()` ऑब्जेक्ट जोड़ते हैं और उन्हें हर dialect के लिए render करते हैं।
- Kysely और Knex.js TypeScript और JavaScript क्वेरी बिल्डर हैं जो क्वेरी को ऑब्जेक्ट के रूप में प्रस्तुत करते हैं और उन्हें bound parameters के साथ SQL में compile करते हैं।
- Spring Data JPA Jakarta Persistence Criteria API के ऊपर Query by Example और specifications को सपोर्ट करता है।

## संबंधित पैटर्न

- [रिपॉज़िटरी](../रिपॉज़िटरी/): आमतौर पर query objects (`matching(query)`) स्वीकार करती है और उन्हें चलाती है; repository संग्रह है, query object प्रश्न है।
- [स्पेसिफ़िकेशन](../स्पेसिफ़िकेशन/): `isSatisfiedBy` वाला एक डोमेन नियम ऑब्जेक्ट; एक query object specifications को SQL में render कर सकता है, लेकिन एक specification पहले एक बिज़नेस predicate है।
- [इंटरप्रेटर](../इंटरप्रेटर/): एक Query Object एक छोटी क्वेरी भाषा के लिए एक interpreter है, SQL rendering एक व्याख्या के रूप में।
- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): वह फ़ील्ड-से-कॉलम अनुवाद देता है जो क्वेरी को डोमेन नाम उपयोग करने देता है।
- [डेटा मैपर](../डेटा-मैपर/): render की गई क्वेरी चलाता है और पंक्तियों को ऑब्जेक्ट में बदलता है।
- [कंपोज़िट](../कंपोज़िट/): नेस्टेड `and` और `or` criteria एक composite ट्री बनाते हैं।
- [फ़्लुएंट इंटरफ़ेस](../फ़्लुएंट-इंटरफ़ेस/): क्वेरी को क़दम-दर-क़दम बनाने की सामान्य शैली।
- [बिल्डर](../बिल्डर/): निर्माण शैली में संबंधित; एक Builder एक उत्पाद जोड़ता है, जबकि एक Query Object स्वयं उत्पाद है और स्वयं की व्याख्या कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, Interpreter और Query by Example से उसके संबंध सहित। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Query Object”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Interpreter और Composite देखें।
- Eric Evans और Martin Fowler, “Specifications”। वह पेपर जो specification ऑब्जेक्ट को क्वेरी जनरेशन से जोड़ता है। <https://martinfowler.com/apsupp/spec.pdf>
- Oracle, “Using the Criteria API to Create Queries”, The Java EE 7 Tutorial। <https://docs.oracle.com/javaee/7/tutorial/persistence-criteria.htm>
- Microsoft, “Language Integrated Query (LINQ)”, C# दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Microsoft, “Querying Data”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/querying/>
- Kysely दस्तावेज़ीकरण। <https://kysely.dev/>
- Wikipedia, “Query by Example”। <https://en.wikipedia.org/wiki/Query_by_Example>
