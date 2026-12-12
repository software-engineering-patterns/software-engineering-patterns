---
title: कंक्रीट टेबल इनहेरिटेंस
slug: कंक्रीट-टेबल-इनहेरिटेंस
category: enterprise-application
kind: pattern
summary: एक inheritance पदानुक्रम को हर ठोस क्लास के लिए एक आत्मनिर्भर टेबल के साथ रिलेशनल टेबल से मैप करें, हर एक उस क्लास का हर फ़ील्ड रखती है, विरासत में मिले फ़ील्ड सहित।
aliases:
  - कंक्रीट टेबल इनहेरिटेंस
  - टेबल प्रति ठोस क्लास
  - Table per Concrete Class
  - Table per Concrete Type
  - Leaf Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - क्लास-टेबल-इनहेरिटेंस
  - सिंगल-टेबल-इनहेरिटेंस
  - डेटा-मैपर
  - आइडेंटिटी-फ़ील्ड
  - फ़ॉरेन-की-मैपिंग
  - मेटाडेटा-मैपिंग
  - क्वेरी-ऑब्जेक्ट
---
# कंक्रीट टेबल इनहेरिटेंस

## सारांश

Concrete Table Inheritance एक inheritance पदानुक्रम की हर ठोस क्लास को उसकी अपनी टेबल में संग्रहीत करता है, और उनमें से हर टेबल वह हर कॉलम रखती है जिसकी क्लास को ज़रूरत है, विरासत में मिले फ़ील्ड सहित। abstract superclasses को कोई टेबल नहीं मिलती। एक ऑब्जेक्ट पढ़ना या लिखना ठीक एक टेबल छूता है, जो एकल-क्लास पहुँच को तेज़ और सरल बनाता है, जबकि पूरे पदानुक्रम में फैले प्रश्नों को एक `UNION` चाहिए और unique keys जैसे क्रॉस-टेबल नियमों को अतिरिक्त ध्यान चाहिए।

## अन्य नाम

Hibernate में टेबल प्रति ठोस क्लास (`InheritanceType.TABLE_PER_CLASS`), Entity Framework Core में टेबल प्रति ठोस टाइप (Table per Concrete Type, TPC), और कुछ लेखन में लीफ़ टेबल इनहेरिटेंस। SQLAlchemy इसे concrete table inheritance कहता है।

## उद्देश्य

हर ठोस क्लास को एक पूर्ण, स्वतंत्र टेबल के रूप में प्रस्तुत करें, ताकि हर ऑब्जेक्ट ठीक एक पंक्ति में रहे और एक ज्ञात टाइप के साथ काम करने के आम मामले को कोई joins और कोई अनुपयोगी कॉलम न चाहिए।

## समस्या

एक स्टोर की कल्पना करें जो दो बहुत अलग प्रकार के प्रोडक्ट बेचता है। भौतिक प्रोडक्ट में एक वज़न, पैकेज आयाम, एक शिपिंग श्रेणी, और एक गोदाम bin है। डिजिटल प्रोडक्ट में एक डाउनलोड URL, एक फ़ाइल आकार, और एक लाइसेंस सीट गिनती है। दोनों एक SKU (stock keeping unit), एक नाम, एक क़ीमत, और एक सक्रिय फ़्लैग साझा करते हैं, इसलिए कोड में आप एक abstract `Product` मॉडल करते हैं जिसके नीचे `PhysicalProduct` और `DigitalProduct` हैं।

fulfillment सर्विस केवल भौतिक प्रोडक्ट से निपटती है: वह उन्हें चुनती, पैक करती, और तौलती है, एक घंटे में हज़ारों बार। लाइसेंस सर्विस केवल डिजिटल प्रोडक्ट से निपटती है। कोई भी दूसरे की पंक्तियाँ या कॉलम नहीं देखना चाहता।

Single Table Inheritance के साथ, दोनों सर्विस आधी पंक्तियों के लिए ख़ाली कॉलम से भरी एक चौड़ी `products` टेबल पढ़ती हैं, और आप `weight_grams` को `NOT NULL` नहीं बना सकते। Class Table Inheritance के साथ, हर fulfillment लुकअप `products` को `physical_products` से join करता है, और हर insert दो टेबल छूता है। दोनों एक ऐसे [polymorphism](https://en.wikipedia.org/wiki/Polymorphism_(computer_science)) की लागत चुकाते हैं जिसे ये सर्विस कभी उपयोग नहीं करतीं।

आप जो चाहते हैं वह यह है कि “एक भौतिक प्रोडक्ट” एक टेबल में एक पंक्ति हो, हर कॉलम अर्थपूर्ण और constrained हो, और abstract `Product` कोड में अपनी टेबल थोपे बिना मौजूद हो।

## संदर्भ और प्रभावी कारक

- **अधिकांश पहुँच ज्ञात ठोस टाइप से है।** हर फ़ीचर, स्क्रीन, या सर्विस एक प्रकार के ऑब्जेक्ट के साथ काम करती है।
- **हर टेबल स्व-वर्णनात्मक होनी चाहिए।** हर कॉलम हर पंक्ति पर लागू होता है, इसलिए `NOT NULL` और `CHECK` constraints ईमानदार हैं।
- **joins और बहु-टेबल लेखन latency और lock विवाद जोड़ते हैं।** उनसे बचना hot paths की मदद करता है।
- **कुछ प्रश्न फिर भी पदानुक्रम में फैलते हैं।** नाम से खोज, “क्या यह SKU लिया जा चुका है”, या एक साइटव्यापी मूल्य रिपोर्ट को हर प्रोडक्ट चाहिए।
- **पहचान पूरे पदानुक्रम में अद्वितीय होनी चाहिए।** एक ऑर्डर पंक्ति जो कहती है “प्रोडक्ट 9f3c...” उसका मतलब एक प्रोडक्ट होना चाहिए, चाहे वह किसी भी टेबल में रहता हो।
- **superclass बदलाव लहरें पैदा करते हैं।** abstract क्लास में जोड़ा गया एक फ़ील्ड हर ठोस टेबल में जोड़ना होगा।

## समाधान

हर ठोस क्लास को उसकी अपनी टेबल दें। उस टेबल में क्लास के अपने फ़ील्ड और उसकी superclasses से विरासत में मिले हर फ़ील्ड के कॉलम जाते हैं। abstract क्लास की कोई टेबल नहीं; उनके फ़ील्ड उनके नीचे की हर ठोस टेबल में, डुप्लिकेट होकर, दिखते हैं। एक ऑब्जेक्ट एक टेबल में एक पंक्ति है।

एक ऐसा ऑब्जेक्ट लोड करने के लिए जिसकी क्लास आप जानते हैं, एक टेबल पढ़ें। एक ऐसा ऑब्जेक्ट लोड करने के लिए जिसकी क्लास आप नहीं जानते, या तो हर ठोस टेबल को क्वेरी करें (आमतौर पर साझा कॉलम पर `UNION ALL` से), या कहीं और पर्याप्त जानकारी रखें, जैसे रेफ़र करने वाली पंक्ति में, ताकि पता हो कि किस टेबल में देखना है।

क्योंकि कोई आम टेबल नहीं, डेटाबेस अपने आप गारंटी नहीं दे सकता कि एक आइडेंटिफ़ायर या एक SKU टेबल में अद्वितीय है। आप इसे निर्माण से अद्वितीय keys (UUIDs या एक साझा sequence) से, और बिज़नेस keys के लिए एप्लिकेशन जाँचों या एक छोटी साझा key टेबल से हल करते हैं।

प्रतिभागी हैं:

- **ठोस टेबल**: हर ठोस क्लास के लिए एक, हर एक पूर्ण और स्वतंत्र।
- **Abstract क्लास**: केवल कोड में मौजूद; उनके फ़ील्ड हर ठोस टेबल में दोहराए जाते हैं।
- **हर-क्लास mappers**: आमतौर पर हर ठोस क्लास के लिए एक [डेटा मैपर](../डेटा-मैपर/), हर एक तुच्छ रूप से सरल।
- **बहुरूपी finder**: एक घटक जो सभी ठोस टेबल को क्वेरी करके और परिणाम मिलाकर पदानुक्रम-व्यापी प्रश्नों का उत्तर देता है।
- **Key जनरेटर**: उन आइडेंटिफ़ायर का स्रोत जो सभी टेबल में अद्वितीय हैं ([आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) देखें)।

## संरचना

```mermaid
flowchart LR
    subgraph Code
        Product["Product (abstract)<br/>id, sku, name, priceCents, active"]
        Physical["PhysicalProduct<br/>weightGrams, shippingClass"]
        Digital["DigitalProduct<br/>downloadUrl, fileSizeBytes, licenseSeats"]
        Product --> Physical
        Product --> Digital
    end
    subgraph Database
        PT[("physical_products<br/>id, sku, name, price_cents, active,<br/>weight_grams, shipping_class")]
        DT[("digital_products<br/>id, sku, name, price_cents, active,<br/>download_url, file_size_bytes, license_seats")]
    end
    Physical -. "one row" .-> PT
    Digital -. "one row" .-> DT
```

`Product` की कोई टेबल नहीं। `PhysicalProduct` `physical_products` से मैप होता है, जो अपने कॉलम के साथ साझा कॉलम (`id`, `sku`, `name`, `price_cents`, `active`) दोहराती है। `DigitalProduct` `digital_products` में वही करता है। एक fulfillment क्वेरी बिना joins के एक टेबल पढ़ती है। एक कैटलॉग-व्यापी खोज दोनों टेबल पढ़ती है और उन्हें मिलाती है, और उस संयोजन में केवल साझा कॉलम मेल खाते हैं।

## उदाहरण

स्कीमा हर टेबल में साझा कॉलम दोहराता है। एक छोटी `product_skus` टेबल पूरे पदानुक्रम में SKU अद्वितीयता लागू करती है, क्योंकि कोई भी ठोस टेबल अकेले यह नहीं कर सकती।

```sql
CREATE TABLE product_skus (
  sku  text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('physical', 'digital'))
);

CREATE TABLE physical_products (
  id             uuid PRIMARY KEY,
  sku            text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name           text NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents >= 0),
  active         boolean NOT NULL,
  weight_grams   integer NOT NULL CHECK (weight_grams > 0),
  shipping_class text NOT NULL
);

CREATE TABLE digital_products (
  id              uuid PRIMARY KEY,
  sku             text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name            text NOT NULL,
  price_cents     integer NOT NULL CHECK (price_cents >= 0),
  active          boolean NOT NULL,
  download_url    text NOT NULL,
  file_size_bytes bigint NOT NULL,
  license_seats   integer NOT NULL CHECK (license_seats > 0)
);
```

डोमेन क्लास:

```typescript
export type ProductKind = "physical" | "digital";
export type ShippingClass = "letter" | "parcel" | "freight";

export interface ProductFields {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  active: boolean;
}

export abstract class Product {
  abstract readonly kind: ProductKind;
  constructor(readonly fields: ProductFields) {}
}

export class PhysicalProduct extends Product {
  readonly kind = "physical";
  constructor(fields: ProductFields, readonly weightGrams: number, readonly shippingClass: ShippingClass) {
    super(fields);
  }
}

export class DigitalProduct extends Product {
  readonly kind = "digital";
  constructor(
    fields: ProductFields,
    readonly downloadUrl: string,
    readonly fileSizeBytes: number,
    readonly licenseSeats: number,
  ) {
    super(fields);
  }
}
```

हर ठोस क्लास का एक सादा, एकल-टेबल mapper है। एक साझा आधार क्लास विरासत में मिले कॉलम संभालती है ताकि वे दो बार न लिखे जाएँ।

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  price_cents: number;
  active: boolean;
}

const fieldsFrom = (row: ProductRow): ProductFields => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  priceCents: row.price_cents,
  active: row.active,
});

abstract class ConcreteProductMapper<T extends Product, Row extends ProductRow> {
  protected abstract readonly table: string;
  protected abstract readonly kind: ProductKind;
  protected abstract ownColumns(product: T): Record<string, unknown>;
  protected abstract load(row: Row): T;

  constructor(protected readonly db: Sql) {}

  async insert(product: T): Promise<void> {
    const f = product.fields;
    const columns: Record<string, unknown> = {
      id: f.id, sku: f.sku, name: f.name, price_cents: f.priceCents, active: f.active,
      ...this.ownColumns(product),
    };
    const names = Object.keys(columns);
    const placeholders = names.map((_, i) => `$${i + 1}`).join(", ");
    await this.db.transaction(async (tx) => {
      await tx.query("INSERT INTO product_skus (sku, kind) VALUES ($1, $2)", [f.sku, this.kind]);
      await tx.query(
        `INSERT INTO ${this.table} (${names.join(", ")}) VALUES (${placeholders})`,
        Object.values(columns),
      );
    });
  }

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findActive(): Promise<T[]> {
    const rows = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE active ORDER BY name`);
    return rows.map((row) => this.load(row));
  }
}

interface PhysicalRow extends ProductRow {
  weight_grams: number;
  shipping_class: ShippingClass;
}

export class PhysicalProductMapper extends ConcreteProductMapper<PhysicalProduct, PhysicalRow> {
  protected readonly table = "physical_products";
  protected readonly kind = "physical";
  protected ownColumns(p: PhysicalProduct) {
    return { weight_grams: p.weightGrams, shipping_class: p.shippingClass };
  }
  protected load(row: PhysicalRow) {
    return new PhysicalProduct(fieldsFrom(row), row.weight_grams, row.shipping_class);
  }
}

interface DigitalRow extends ProductRow {
  download_url: string;
  file_size_bytes: string; // bigint arrives as a string from most drivers
  license_seats: number;
}

export class DigitalProductMapper extends ConcreteProductMapper<DigitalProduct, DigitalRow> {
  protected readonly table = "digital_products";
  protected readonly kind = "digital";
  protected ownColumns(p: DigitalProduct) {
    return { download_url: p.downloadUrl, file_size_bytes: p.fileSizeBytes, license_seats: p.licenseSeats };
  }
  protected load(row: DigitalRow) {
    return new DigitalProduct(fieldsFrom(row), row.download_url, Number(row.file_size_bytes), row.license_seats);
  }
}
```

पदानुक्रम-व्यापी प्रश्न एक अलग finder से होकर जाते हैं जो साझा कॉलम का union करता है और फिर, ज़रूरत हो तो, सही ठोस mapper को सौंपता है:

```typescript
export interface ProductSummary extends ProductFields {
  kind: ProductKind;
}

export class ProductCatalog {
  constructor(
    private readonly db: Sql,
    private readonly physical: PhysicalProductMapper,
    private readonly digital: DigitalProductMapper,
  ) {}

  async search(term: string, limit = 20): Promise<ProductSummary[]> {
    const rows = await this.db.query<ProductRow & { kind: ProductKind }>(
      `SELECT id, sku, name, price_cents, active, 'physical' AS kind FROM physical_products
         WHERE active AND name ILIKE $1
       UNION ALL
       SELECT id, sku, name, price_cents, active, 'digital' AS kind FROM digital_products
         WHERE active AND name ILIKE $1
       ORDER BY name
       LIMIT $2`,
      [`%${term}%`, limit],
    );
    return rows.map((row) => ({ ...fieldsFrom(row), kind: row.kind }));
  }

  async load(summary: ProductSummary): Promise<Product | undefined> {
    return summary.kind === "physical"
      ? this.physical.findById(summary.id)
      : this.digital.findById(summary.id);
  }
}
```

उपयोग में, fulfillment सर्विस एक टेबल छूती है और कुछ नहीं, जबकि स्टोरफ़्रंट खोज union की क़ीमत चुकाती है:

```typescript
const physical = new PhysicalProductMapper(db);
const digital = new DigitalProductMapper(db);
const catalog = new ProductCatalog(db, physical, digital);

await physical.insert(
  new PhysicalProduct(
    { id: crypto.randomUUID(), sku: "MUG-BLUE-12", name: "Blue mug", priceCents: 1_800, active: true },
    420,
    "parcel",
  ),
);

const shippable = await physical.findActive(); // one table, no joins
const hits = await catalog.search("mug");      // both tables, shared columns only
const first = hits[0] ? await catalog.load(hits[0]) : undefined;
console.log(shippable.length, first?.kind);
```

mapper में टेबल नाम एक constant से आता है, कभी उपयोगकर्ता इनपुट से नहीं, इसलिए string interpolation सुरक्षित है; [SQL injection](https://en.wikipedia.org/wiki/SQL_injection) से बचने के लिए हर मान अब भी एक bound parameter से होकर जाता है।

## कब उपयोग करें

- लगभग सभी पठन और लेखन एक ज्ञात ठोस क्लास को लक्षित करते हैं, और पदानुक्रम-व्यापी क्वेरी दुर्लभ हैं या धीमी हो सकती हैं।
- ठोस क्लास कुछ फ़ील्ड साझा करती हैं और उनके अपने कई हैं, इसलिए एक अकेली टेबल अधिकांशतः ख़ाली होगी।
- अलग टीमें या सर्विस अलग ठोस टाइप की मालिक हैं और स्वतंत्र टेबल चाहती हैं जिन्हें वे अपने कार्यक्रम पर इंडेक्स, partition, और migrate कर सकें।
- superclass कोड पुनः उपयोग की एक सुविधा है न कि एक अवधारणा जिसे दूसरी टेबल को रेफ़र करना है।
- आप हर ऑब्जेक्ट के लिए सबसे कम गतिशील हिस्से चाहते हैं: एक पंक्ति, एक टेबल, एक सरल mapper।

## कब उपयोग न करें

- दूसरी टेबल को “किसी भी प्रोडक्ट” तक एक foreign key चाहिए (ऑर्डर पंक्तियाँ, समीक्षाएँ, इच्छा सूचियाँ)। एक साझा टेबल के बिना रेफ़र करने को कुछ नहीं; [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/) आपको एक देता है।
- बहुरूपी क्वेरी आम हैं, जैसे एक क्रमबद्ध, पेज वाले फ़ीड में मिश्रित संग्रह सूचीबद्ध करना। कई टेबल पर unions लिखने में धीमे, इंडेक्स करने में कठिन, और पेज करने में दर्दनाक हैं।
- superclass अक्सर बदलती है। हर नया साझा फ़ील्ड हर ठोस टेबल पर एक migration है, जिसे ग़लत करना आसान है।
- पदानुक्रम छोटा है और subclasses एक या दो कॉलम से भिन्न हैं। [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/) सरल है और बहुरूपी क्वेरी मुफ़्त में सपोर्ट करता है।
- ऑब्जेक्ट अपने जीवन के दौरान ठोस क्लास बदलते हैं, जिसका यहाँ मतलब एक पंक्ति को एक टेबल से दूसरी में ले जाना है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक ऑब्जेक्ट एक टेबल में एक पंक्ति है; एकल-क्लास पहुँच के लिए कोई joins नहीं | पदानुक्रम-व्यापी क्वेरी को हर ठोस टेबल में `UNION ALL` चाहिए |
| हर कॉलम हर पंक्ति पर लागू होता है, इसलिए constraints ईमानदार हैं | रेफ़र करने को कोई अकेली टेबल नहीं, इसलिए आधार टाइप तक foreign keys संभव नहीं |
| हर टेबल को उसके अपने वर्कलोड के लिए इंडेक्स, partition, और tune किया जा सकता है | आइडेंटिफ़ायर और बिज़नेस keys को दूसरे तरीकों से टेबल में अद्वितीय रखना होगा |
| सरल mappers, सरल inserts, एक ऑब्जेक्ट के लिए कोई बहु-टेबल ट्रांज़ैक्शन नहीं | साझा कॉलम डुप्लिकेट हैं; एक superclass बदलाव हर टेबल पर एक migration है |
| एक ठोस क्लास जोड़ना दूसरों को छुए बिना एक टेबल जोड़ता है | एक ऑब्जेक्ट को दूसरी क्लास में ले जाने का मतलब उसकी पंक्ति को टेबल के बीच ले जाना है |
| बाहरी पाठकों के लिए टेबल समझना आसान है | “सभी प्रोडक्ट” पर रिपोर्ट को हर टेबल जानना और टेबल जुड़ने के साथ बने रहना होगा |

केंद्रीय तनाव हर ठोस टाइप तक तेज़, स्वतंत्र पहुँच और पदानुक्रम को एक चीज़ के रूप में मानने की क्षमता के बीच है। Concrete Table Inheritance पहले के लिए कड़ा अनुकूलन करता है: यह सबसे सरल संभव मैपिंग है जब कोड एक समय में एक क्लास के साथ काम करता है। यह वह साझा पहचान छोड़ देता है जो रेफ़रेंस और क्रॉस-टाइप क्वेरी को आसान बनाती है। अगर आप ख़ुद को कई जगह एक ही `UNION` लिखते, या आधार क्लास तक एक foreign key की कामना करते पाते हैं, तो पदानुक्रम इस पैटर्न की अपेक्षा से अधिक बहुरूपी रूप से उपयोग हो रहा है, और Class Table या Single Table Inheritance आपकी बेहतर सेवा करेंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **primary keys को टेबल में अद्वितीय बनाएँ।** सभी ठोस टेबल के लिए UUIDs या एक अकेला साझा डेटाबेस sequence उपयोग करें। अलग हर-टेबल auto-increment काउंटर एक ही `id` दो बार बाँटेंगे, और केवल `id` से keyed एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) फिर दो ऑब्जेक्ट को भ्रमित करेगा।
- **बिज़नेस keys की स्पष्ट रूप से रक्षा करें।** SKUs जैसे मानों को टेबल में अद्वितीय रखने के लिए एक छोटी key टेबल (ऊपर `product_skus` की तरह), एक trigger, या एक अकेली सर्विस में एक जाँच चाहिए।
- **आधार टाइप तक रेफ़रेंस जानबूझकर संभालें।** आम विकल्प हैं बिना डेटाबेस-लागू foreign key के कॉलम का एक जोड़ा (`product_kind`, `product_id`), या हर ठोस टेबल के लिए एक nullable foreign key कॉलम एक `CHECK` के साथ कि ठीक एक सेट हो। दोनों वैकल्पिक उपाय हैं, इसलिए यह पैटर्न चुनने से पहले गिनें कि आपको कितने चाहिए।
- **union को एक जगह रखें।** पदानुक्रम-व्यापी क्वेरी को एक finder या एक डेटाबेस view में रखें ताकि एक नई ठोस टेबल एक जगह जोड़ी जाए। केवल साझा कॉलम चुनें, बाकी के लिए `NULL` से भरें, और `SELECT *` कॉलम क्रम पर निर्भर रहने के बजाय कॉलम स्पष्ट रूप से सूचीबद्ध करें।
- **साझा कॉलम स्वचालित करें।** एक superclass फ़ील्ड बदलाव को हर टेबल तक पहुँचना होगा; हर एक को हाथ से संपादित करने के बजाय क्लास परिभाषाओं या एक [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/) से migrations जनरेट करें।
- **अपने डेटाबेस की अंतर्निहित सुविधाएँ जानें।** PostgreSQL table inheritance एक parent टेबल को अपने children को स्वचालित रूप से क्वेरी करने देता है, जो इस पैटर्न जैसा दिखता है, लेकिन उसका दस्तावेज़ीकरण चेतावनी देता है कि unique constraints और foreign keys parent और children में नहीं फैलते।
- **क्रॉस-टेबल invariants टेस्ट करें।** ऐसे टेस्ट लिखें जो टेबल में डुप्लिकेट आइडेंटिफ़ायर और SKUs डालने की कोशिश करें, क्योंकि कोई अकेला constraint आपकी रक्षा नहीं करता।

## ज्ञात उपयोग

- Hibernate और Jakarta Persistence API इस मैपिंग को `@Inheritance(strategy = InheritanceType.TABLE_PER_CLASS)` के रूप में सपोर्ट करते हैं, बहुरूपी लोड के लिए `UNION` क्वेरी का उपयोग करते हुए।
- Entity Framework Core EF Core 7.0 से इसे table-per-concrete-type (TPC) रणनीति के रूप में सपोर्ट करता है, और उसका दस्तावेज़ीकरण टेबल में अद्वितीय key जनरेशन की सिफ़ारिश करता है, जैसे sequences या GUIDs।
- SQLAlchemy concrete table inheritance को सपोर्ट करता है, एक union के ज़रिए बहुरूपी लोडिंग सहित।
- Django की abstract आधार क्लास वही टेबल लेआउट पैदा करती हैं: हर child model को विरासत में मिले फ़ील्ड वाली एक टेबल मिलती है, और abstract parent को कोई नहीं, हालाँकि Django उनमें बहुरूपी क्वेरी नहीं देता।
- TypeORM इस लेआउट को एक abstract आधार एंटिटी का उपयोग करते हुए “Concrete Table Inheritance” के रूप में प्रलेखित करता है।

## संबंधित पैटर्न

- [क्लास टेबल इनहेरिटेंस](../क्लास-टेबल-इनहेरिटेंस/): साझा keys के साथ हर क्लास के लिए एक टेबल; joins की लागत पर आधार टाइप तक रेफ़रेंस सपोर्ट करता है।
- [सिंगल टेबल इनहेरिटेंस](../सिंगल-टेबल-इनहेरिटेंस/): एक टेबल में पूरा पदानुक्रम; सस्ती बहुरूपी क्वेरी, कई ख़ाली कॉलम।
- [डेटा मैपर](../डेटा-मैपर/): वह परत जो मैपिंग लागू करती है; यहाँ, आमतौर पर हर ठोस क्लास के लिए एक छोटा mapper।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): पहचान सभी ठोस टेबल में अद्वितीय होनी चाहिए, जो आकार देता है कि आप इसे कैसे जनरेट करते हैं।
- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): यहाँ कठिन, क्योंकि आधार टाइप तक रेफ़रेंस के लिए कोई अकेली लक्ष्य टेबल नहीं।
- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): एक ORM को एक घोषणा से दोहराए कॉलम और union क्वेरी जनरेट करने देता है।
- [क्वेरी ऑब्जेक्ट](../क्वेरी-ऑब्जेक्ट/): पदानुक्रम-व्यापी union के लिए एक अच्छा घर ताकि कॉलर उसे न दोहराएँ।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। मूल कैटलॉग प्रविष्टि, उन keys की चर्चा सहित जो टेबल में अद्वितीय होनी चाहिए। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Concrete Table Inheritance”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/concreteTableInheritance.html>
- Scott W. Ambler, “Mapping Objects to Relational Databases: O/R Mapping In Detail”, agiledata.org। <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, “Inheritance”, Entity Framework Core दस्तावेज़ीकरण। TPC रणनीति और उसकी key जनरेशन आवश्यकताओं को कवर करता है। <https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM User Guide, “Inheritance” अनुभाग। <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy दस्तावेज़ीकरण, “Mapping Class Inheritance Hierarchies”। <https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- PostgreSQL दस्तावेज़ीकरण, “Inheritance”। inheriting टेबल में unique constraints और foreign keys पर चेतावनियाँ शामिल हैं। <https://www.postgresql.org/docs/current/ddl-inherit.html>
- Wikipedia, “Object-relational mapping”। <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
