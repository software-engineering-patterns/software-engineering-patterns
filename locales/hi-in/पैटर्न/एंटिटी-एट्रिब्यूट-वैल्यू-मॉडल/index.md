---
title: एंटिटी-एट्रिब्यूट-वैल्यू मॉडल
slug: एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल
category: data
kind: pattern
summary: विरल, खुले-अंत गुणों को columns के बजाय (entity, attribute, value) की पंक्तियों के रूप में संग्रहीत करें, schema लचीलेपन के लिए query सरलता और अखंडता का सौदा करते हुए।
aliases:
  - एंटिटी-एट्रिब्यूट-वैल्यू मॉडल
  - सत्ता-गुण-मान मॉडल
  - ईएवी
  - ओपन स्कीमा
  - वर्टिकल डेटाबेस मॉडल
  - ऑब्जेक्ट-एट्रिब्यूट-वैल्यू मॉडल
  - Entity-Attribute-Value Model
  - EAV
  - Open schema
  - Vertical database model
  - Object-attribute-value model
tags:
  - relational-databases
  - schema-design
  - sparse-data
  - metadata-driven
related:
  - सीरियलाइज़्ड-lob
  - सिंगल-टेबल-इनहेरिटेंस
  - क्लास-टेबल-इनहेरिटेंस
  - कंक्रीट-टेबल-इनहेरिटेंस
  - पॉलीग्लॉट-पर्सिस्टेंस
  - डीनॉर्मलाइज़ेशन
---
# एंटिटी-एट्रिब्यूट-वैल्यू मॉडल

## सारांश

Entity-Attribute-Value (EAV) मॉडल डेटा को तीन भागों की संकरी पंक्तियों के रूप में संग्रहीत करता है: कौन सी entity, कौन सा गुण, और क्या मान। एक नया गुण जोड़ने का मतलब एक metadata table में एक पंक्ति डालना है, एक table बदलना नहीं। यह विरल, तेज़ी से बदलते, उपयोगकर्ता-परिभाषित गुणों के लिए उपयुक्त है, और यह दुरुपयोग के लिए प्रसिद्ध है: एक सामान्य-उद्देश्य schema के रूप में यह types, बाधाएँ, और सरल queries छोड़ देता है, यही कारण है कि Bill Karwin इसे अपने SQL antipatterns में सूचीबद्ध करते हैं।

## अन्य नाम

ईएवी (EAV), ओपन स्कीमा (open schema), वर्टिकल डेटाबेस मॉडल (vertical database model), ऑब्जेक्ट-एट्रिब्यूट-वैल्यू मॉडल (object-attribute-value model), और, नैदानिक सिस्टमों में, अवलोकनों की “row modeling”। class और संबंध metadata वाले एक variant को EAV/CR कहा जाता है।

## उद्देश्य

एक relational डेटाबेस को ऐसी entities रखने दें जिनके गुणों का समूह बड़ा, विरल, और run time पर परिभाषित है, गुण परिभाषाओं को schema से डेटा में ले जाकर, जबकि उन गुणों को मान्य और प्रस्तुत करने के लिए पर्याप्त metadata (types, अनुमत मान, आवश्यक flags) रखते हुए।

## समस्या

आप एक ऑनलाइन marketplace चलाते हैं। एक laptop में screen आकार, RAM, CPU, और battery जीवन है। एक T-shirt में आकार, रंग, कपड़ा, और fit है। एक साइकिल में frame आकार, पहिया व्यास, और gears की संख्या है। श्रेणी managers हर सप्ताह नई श्रेणियाँ जोड़ते हैं और एक डेटाबेस migration और एक deploy की प्रतीक्षा किए बिना गुण (monitors के लिए “refresh rate”, जूतों के लिए “vegan leather”) जोड़ना चाहते हैं।

स्पष्ट relational डिज़ाइन, एक `product` table पर प्रति गुण एक column, सैकड़ों columns के साथ समाप्त होता है, किसी भी दी गई पंक्ति के लिए लगभग सभी null। प्रति श्रेणी एक table साफ़ है लेकिन हर बार जब एक श्रेणी manager के पास एक विचार हो तो एक migration का मतलब है, और श्रेणियों में एक खोज दर्जनों tables पर एक union बन जाती है। नैदानिक सिस्टम बड़े पैमाने पर उसी आकार का सामना करते हैं: दसियों हज़ार संभावित lab tests और अवलोकन हैं, और कोई एक रोगी visit मुट्ठी भर दर्ज करता है।

आपको ऐसे गुण संग्रहीत करने हैं जिनके बारे में schema पहले से नहीं जानता, और फिर भी लोगों को “RAM कम से कम 16 GB” द्वारा उत्पाद छानने देना है।

## संदर्भ और प्रभावी कारक

- **विरलता।** संभावित गुणों का स्थान बड़ा है; हर entity एक छोटा उपसमूह उपयोग करती है। एक column-प्रति-गुण table अधिकतर [nulls](https://en.wikipedia.org/wiki/Null_(SQL)) है।
- **बदलाव दर।** नए गुण अक्सर दिखते हैं, डेवलपरों के बजाय domain विशेषज्ञों द्वारा परिभाषित।
- **Relational infrastructure।** बाक़ी सिस्टम (ऑर्डर, inventory, रिपोर्टिंग) transactions वाले एक relational डेटाबेस में रहता है, और आप उत्पाद डेटा भी वहीं चाहते हैं।
- **अखंडता।** आप अभी भी types, आवश्यक fields, और अनुमत मान चाहते हैं, जो एक column परिभाषा आपको मुफ़्त में देती।
- **Query लागत।** एक entity को फिर से बनाना, या कई गुणों पर छानना, पंक्तियों को वापस columns में pivot करने की माँग करता है।
- **रिपोर्टिंग।** विश्लेषक और business intelligence उपकरण प्रति गुण एक column की अपेक्षा करते हैं।

## समाधान

डेटा को तीन प्रकार की tables में विभाजित करें:

- **Entity table।** प्रति चीज़ (उत्पाद, रोगी visit) एक पंक्ति, उन गुणों के साथ जो हर entity में हैं सामान्य columns के रूप में: पहचानकर्ता, श्रेणी, निर्माण तारीख़।
- **Attribute table (metadata)।** प्रति गुण परिभाषा एक पंक्ति: code, label, डेटा type, इकाई, अनुमत मान, क्या यह आवश्यक है, और यह किस श्रेणी पर लागू होता है।
- **Value table।** प्रति entity और गुण जिसका एक मान है एक पंक्ति: entity id, attribute id, और मान।

मान कठिन हिस्सा है। एक अकेला `TEXT` column types खोता है और `ORDER BY` और सीमा filters को ग़लत बनाता है। सामान्य सुधार प्रति डेटा type एक typed column (`value_text`, `value_number`, `value_date`, `value_boolean`) है एक जाँच के साथ कि ठीक एक सेट है, या प्रति डेटा type एक value table।

applications कभी उपयोगकर्ताओं को मनमाने गुण नाम लिखने नहीं देते; हर मान एक परिभाषित गुण को संदर्भित करता है, और application गुण के metadata के विरुद्ध मानों को मान्य करता है। यह metadata-संचालित दृष्टिकोण एक अनुशासित EAV डिज़ाइन को, जैसा Prakash Nadkarni और सहकर्मियों द्वारा वर्णित नैदानिक सिस्टमों में, उस antipattern से अलग करता है जिसके बारे में Karwin चेतावनी देते हैं, जहाँ मुक्त-पाठ नामों वाली एक `(entity, attr_name, value)` table चुपचाप schema को बदल देती है।

EAV को किनारों पर रखें। वे गुण जो हर entity में हैं, और कुछ भी जिस पर आप लगातार join, filter, या aggregate करते हैं, वास्तविक columns में होने चाहिए।

## संरचना

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ ATTRIBUTE_DEFINITION : defines
    PRODUCT ||--o{ PRODUCT_ATTRIBUTE_VALUE : has
    ATTRIBUTE_DEFINITION ||--o{ PRODUCT_ATTRIBUTE_VALUE : types
    PRODUCT {
        uuid id PK
        text category_id FK
        text name
        int price_cents
    }
    ATTRIBUTE_DEFINITION {
        int id PK
        text category_id FK
        text code
        text data_type
        bool required
    }
    PRODUCT_ATTRIBUTE_VALUE {
        uuid product_id FK
        int attribute_id FK
        text value_text
        float value_number
        bool value_boolean
        date value_date
    }
```

`PRODUCT` वह रखता है जो हर उत्पाद में है। `ATTRIBUTE_DEFINITION` बताता है कि हर श्रेणी कौन से गुण उपयोग कर सकती है और हर एक किस type का है। `PRODUCT_ATTRIBUTE_VALUE` प्रति उत्पाद और गुण एक पंक्ति रखता है, मान गुण के type से मेल खाते column में। value table की primary key `(product_id, attribute_id)` है, इसलिए एक उत्पाद एक गुण के लिए दो मान नहीं रख सकता।

## उदाहरण

PostgreSQL में schema:

```sql
CREATE TABLE attribute_definition (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES category(id),
  code        text NOT NULL,
  label       text NOT NULL,
  data_type   text NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'date')),
  required    boolean NOT NULL DEFAULT false,
  allowed     text[],
  UNIQUE (category_id, code)
);

CREATE TABLE product_attribute_value (
  product_id    uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  attribute_id  int  NOT NULL REFERENCES attribute_definition(id),
  value_text    text,
  value_number  double precision,
  value_boolean boolean,
  value_date    date,
  PRIMARY KEY (product_id, attribute_id),
  CHECK (num_nonnulls(value_text, value_number, value_boolean, value_date) = 1)
);
CREATE INDEX ON product_attribute_value (attribute_id, value_number);
CREATE INDEX ON product_attribute_value (attribute_id, value_text);
```

application परत metadata के विरुद्ध मान्य करती है, typed मान लिखती है, entities फिर से जोड़ती है, और filter queries बनाती है। ध्यान दें कि हर filter एक join जोड़ता है।

```typescript
type DataType = "string" | "number" | "boolean" | "date";
type AttributeValue = string | number | boolean | Date;

interface AttributeDefinition {
  id: number;
  code: string;
  label: string;
  dataType: DataType;
  required: boolean;
  allowed: string[] | null;
}

interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

const COLUMN: Record<DataType, string> = {
  string: "value_text",
  number: "value_number",
  boolean: "value_boolean",
  date: "value_date",
};

export class AttributeValidationError extends Error {}

export class ProductAttributeStore {
  constructor(private readonly db: Db) {}

  async definitions(categoryId: string): Promise<Map<string, AttributeDefinition>> {
    const rows = await this.db.query<AttributeDefinition>(
      `SELECT id, code, label, data_type AS "dataType", required, allowed
         FROM attribute_definition WHERE category_id = $1`,
      [categoryId],
    );
    return new Map(rows.map((d) => [d.code, d]));
  }

  async setAttributes(productId: string, categoryId: string, values: Record<string, AttributeValue>): Promise<void> {
    const defs = await this.definitions(categoryId);
    for (const def of defs.values()) {
      if (def.required && values[def.code] === undefined) {
        throw new AttributeValidationError(`${def.label} is required`);
      }
    }
    await this.db.transaction(async (tx) => {
      for (const [code, value] of Object.entries(values)) {
        const def = defs.get(code);
        if (!def) throw new AttributeValidationError(`Unknown attribute "${code}" for ${categoryId}`);
        checkType(def, value);
        const column = COLUMN[def.dataType];
        await tx.query(
          `INSERT INTO product_attribute_value (product_id, attribute_id, ${column})
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id) DO UPDATE
             SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number,
                 value_boolean = EXCLUDED.value_boolean, value_date = EXCLUDED.value_date`,
          [productId, def.id, value],
        );
      }
    });
  }

  async getAttributes(productId: string): Promise<Record<string, AttributeValue>> {
    const rows = await this.db.query<{
      code: string;
      value_text: string | null;
      value_number: number | null;
      value_boolean: boolean | null;
      value_date: Date | null;
    }>(
      `SELECT d.code, v.value_text, v.value_number, v.value_boolean, v.value_date
         FROM product_attribute_value v
         JOIN attribute_definition d ON d.id = v.attribute_id
        WHERE v.product_id = $1`,
      [productId],
    );
    const result: Record<string, AttributeValue> = {};
    for (const r of rows) {
      result[r.code] = r.value_text ?? r.value_number ?? r.value_boolean ?? (r.value_date as Date);
    }
    return result;
  }

  /** Every filter becomes one more join against the value table. */
  async findProducts(
    categoryId: string,
    filters: { code: string; op: "=" | "<" | "<=" | ">" | ">="; value: AttributeValue }[],
  ): Promise<string[]> {
    const defs = await this.definitions(categoryId);
    const params: unknown[] = [categoryId];
    const joins = filters.map((f, i) => {
      const def = defs.get(f.code);
      if (!def) throw new AttributeValidationError(`Unknown attribute "${f.code}"`);
      checkType(def, f.value);
      params.push(def.id, f.value);
      const a = params.length - 1;
      return `JOIN product_attribute_value v${i}
                ON v${i}.product_id = p.id AND v${i}.attribute_id = $${a}
               AND v${i}.${COLUMN[def.dataType]} ${f.op} $${a + 1}`;
    });
    const rows = await this.db.query<{ id: string }>(
      `SELECT p.id FROM product p ${joins.join("\n")} WHERE p.category_id = $1`,
      params,
    );
    return rows.map((r) => r.id);
  }
}

function checkType(def: AttributeDefinition, value: AttributeValue): void {
  const ok =
    (def.dataType === "string" && typeof value === "string") ||
    (def.dataType === "number" && typeof value === "number" && Number.isFinite(value)) ||
    (def.dataType === "boolean" && typeof value === "boolean") ||
    (def.dataType === "date" && value instanceof Date);
  if (!ok) throw new AttributeValidationError(`${def.label} must be a ${def.dataType}`);
  if (def.allowed && !def.allowed.includes(String(value))) {
    throw new AttributeValidationError(`${def.label} must be one of ${def.allowed.join(", ")}`);
  }
}
```

एक catalog सर्विस से इसका उपयोग:

```typescript
declare const db: Db;
const attributes = new ProductAttributeStore(db);

await attributes.setAttributes("6f1c0e2a-8d4b-4c55-9a51-2d0c1b7e9f10", "laptops", {
  screen_inches: 14,
  ram_gb: 16,
  cpu_family: "arm",
  touchscreen: false,
});

const matches = await attributes.findProducts("laptops", [
  { code: "ram_gb", op: ">=", value: 16 },
  { code: "screen_inches", op: "<=", value: 14 },
]);
```

सत्यापन कोड EAV की दृश्यमान बनी क़ीमत है: सब कुछ जो एक column type, `NOT NULL`, और एक `CHECK` बाधा लागू करती अब application तर्क है, और कोई भी लेखक जो इस class को बायपास करता है नियमों को बायपास करता है। filter query दूसरी क़ीमत है: दो filters का मतलब उसी बड़ी table के विरुद्ध दो joins, और दस filters का मतलब दस।

## कब उपयोग करें

- गुण समूह बड़ा और विरल है, और अधिकांश entities कुछ गुण उपयोग करती हैं: कई श्रेणियों में उत्पाद विनिर्देश, नैदानिक अवलोकन, प्रयोगशाला परिणाम, sensor metadata।
- domain विशेषज्ञ, डेवलपर नहीं, नए गुण परिभाषित करते हैं, और उन्हें schema migrations के बिना ऐसा करना होता है।
- आपको वैसे भी उत्पन्न forms और filters चलाने के लिए गुण-स्तरीय metadata (labels, इकाइयाँ, अनुमत मान, प्रदर्शन क्रम) चाहिए।
- आपको प्रति-मान audit या इतिहास चाहिए, जहाँ प्रति मान एक पंक्ति timestamps और लेखकत्व के लिए एक स्वाभाविक इकाई है।
- आपके डेटाबेस में एक अच्छा document type नहीं, या नियम चाहते हैं कि गुण अलग-अलग संबोधित करने योग्य और auditable पंक्तियाँ हों।

## कब उपयोग न करें

- गुण डिज़ाइन समय पर ज्ञात हैं और वर्ष में कुछ बार बदलते हैं। columns और migrations उपयोग करें; [वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/) देखें।
- विविधता उपप्रकारों के एक छोटे, स्थिर समूह का अनुसरण करती है। [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/), [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/), या [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/) उपयोग करें।
- आपके डेटाबेस में indexing के साथ PostgreSQL `jsonb` जैसा एक अच्छा document column type है। application कोड में एक schema के साथ एक [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) या JSON column आमतौर पर सरल और तेज़ है।
- डेटा अखंडता नियम लचीलेपन से अधिक मायने रखते हैं: गुण मानों से foreign keys, entities में विशिष्टता, या cross-गुण बाधाएँ।
- मुख्य कार्यभार विश्लेषणात्मक है। हर रिपोर्ट के लिए EAV डेटा pivot करना धीमा और त्रुटि-प्रवण है; पहले इसे एक चौड़ी table या [स्टार स्कीमा](../स्टार-स्कीमा/) में load करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| schema बदलावों के बिना नए गुण | types, `NOT NULL`, foreign keys, और `CHECK` बाधाएँ application कोड में जाती हैं |
| भंडारण मौजूद मानों के अनुपात में, संभावित गुणों के नहीं | एक entity पढ़ने का मतलब कई पंक्तियाँ; N गुणों पर छानने का मतलब N joins |
| metadata forms, सत्यापन, और search facets चला सकता है | queries लिखने, अनुकूलित करने, और विश्लेषकों को सौंपने में कठिन हैं |
| प्रति-मान auditing और इतिहास स्वाभाविक रूप से फिट होते हैं | query planner के पास हर गुण मिलाने वाली table पर ख़राब आँकड़े हैं |
| किसी भी relational डेटाबेस में काम करता है | antipattern में फिसलना आसान: मुक्त-पाठ गुण नाम, untyped मान, पूरा domain एक table में |

केंद्रीय तनाव schema लचीलेपन और उस सब के बीच है जो schema आपको मुफ़्त में देता है। हर गारंटी जो एक column परिभाषा देती है (एक type, एक बाधा, एक सार्थक index, एक पठनीय query) को एक EAV डिज़ाइन में हाथ से फिर से बनाना होता है, और हर डेवलपर जो इसके विरुद्ध एक query लिखता है उसे फिर से बने नियम जानने होते हैं। वह लागत तब चुकाने लायक़ है जब गुण वास्तव में डेटा हैं, run time पर व्यवसाय द्वारा परिभाषित और बदले गए। migrations लिखने से बचने के लिए यह चुकाने लायक़ नहीं। आज एक typed JSON column अक्सर बेहतर समझौता है, और EAV अपनी जगह मुख्य रूप से वहाँ कमाता है जहाँ प्रति-मान metadata, audit, या portability मायने रखती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **typed value columns उपयोग करें,** या प्रति type एक value table। एक अकेला text column संख्यात्मक तुलनाओं और क्रमबद्धता को ग़लत बनाता है।
- **उपयोगकर्ताओं से सीधे गुण नाम कभी स्वीकार न करें।** हमेशा attribute definition table के ज़रिए, id द्वारा, हल करें, जैसा उदाहरण करता है।
- **उन filters के लिए index करें जो आप देते हैं:** `(attribute_id, value_number)` और `(attribute_id, value_text)` planner को एक गुण मान द्वारा entities जल्दी खोजने देते हैं।
- **reads के लिए pivot करें।** listing पृष्ठों और faceted search के लिए एक materialized चौड़ा view, या Elasticsearch या OpenSearch जैसा एक search index बनाएँ, और EAV को system of record के रूप में रखें।
- **संकर डिज़ाइन अच्छी तरह काम करते हैं।** सामान्य गुण columns के रूप में, विरल वाले EAV या JSON में। Magento का catalog entity table पर स्थिर गुणों के साथ यही करता है।
- **metadata को version करें।** एक गुण का type या अनुमत मान बदलने को मौजूदा मानों के एक migration की ज़रूरत है, ठीक जैसे एक column बदलाव को होती।
- **validator को वैसे परखें जैसे आप एक schema को परखेंगे।** ग़ायब आवश्यक मान, ग़लत types, अज्ञात codes, और अनुमत सूची के बाहर मान।

## ज्ञात उपयोग

- मैजेंटो (Adobe Commerce) catalog और ग्राहक गुणों को डेटा type द्वारा विभाजित EAV tables में संग्रहीत करता है।
- ओपनएमआरएस, open-source चिकित्सा record सिस्टम, नैदानिक अवलोकनों को concept और value पंक्तियों के रूप में दर्ज करता है।
- आई2बी2 नैदानिक शोध platform तथ्यों को रोगी, concept, और समय द्वारा keyed एक केंद्रीय अवलोकन table में रखता है।
- वर्डप्रेस मनमाने post और उपयोगकर्ता metadata को `wp_postmeta` और `wp_usermeta` key और value tables में संग्रहीत करता है।

## संबंधित पैटर्न

- [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/): लचीले गुणों को प्रति entity एक serialized document के रूप में संग्रहीत करता है; आज के JSON columns इसके उत्तराधिकारी और EAV का सामान्य विकल्प हैं।
- [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/): nullable columns के साथ कुछ ज्ञात उपप्रकारों के बीच विविधता संभालता है।
- [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/): प्रति उपप्रकार एक table; बेहतर जब उपप्रकार स्थिर हों।
- [कंक्रीट टेबल इनहेरिटेंस](../कंक्रीट-टेबल-इनहेरिटेंस/): प्रति ठोस उपप्रकार एक पूर्ण table, एक विकल्प जब उपप्रकार शायद ही queries साझा करते हों।
- [पॉलीग्लॉट पर्सिस्टेंस](../पॉलीग्लॉट-पर्सिस्टेंस/): लचीले गुण डेटा को relational पंक्तियों में ठूँसने के बजाय एक document भंडार में रखता है।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): EAV पंक्तियों को चौड़े read मॉडलों में pivot करना एक जान-बूझकर denormalization चरण है।

## संदर्भ और आगे पढ़ने के लिए

- Bill Karwin, *SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2022, अध्याय “Entity-Attribute-Value”। <https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Wikipedia, “Entity-attribute-value model”। <https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Prakash M. Nadkarni, *Metadata-driven Software Systems in Biomedicine: Designing Systems that Can Adapt to Changing Knowledge*, Springer, 2011।
- Valentin Dinu और Prakash Nadkarni, “Guidelines for the effective use of entity-attribute-value modeling for biomedical databases”, *International Journal of Medical Informatics*, 2007।
- Prakash M. Nadkarni et al., “Organization of heterogeneous scientific data using the EAV/CR representation”, *Journal of the American Medical Informatics Association*, 1999।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, विकल्पों के लिए “Serialized LOB” और inheritance mapping पैटर्न।
- PostgreSQL दस्तावेज़ीकरण, “JSON Types”। <https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL दस्तावेज़ीकरण, “hstore”। <https://www.postgresql.org/docs/current/hstore.html>
