---
title: एसोसिएशन टेबल मैपिंग
slug: एसोसिएशन-टेबल-मैपिंग
category: enterprise-application
kind: pattern
summary: ऑब्जेक्ट के बीच एक many-to-many संबंध को एक अलग link टेबल के रूप में संग्रहीत करें जिसकी पंक्तियाँ हर पक्ष की एक foreign key रखती हैं।
aliases:
  - एसोसिएशन टेबल मैपिंग
  - जॉइन टेबल
  - लिंक टेबल
  - जंक्शन टेबल
  - Join Table
  - Link Table
  - Junction Table
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - फ़ॉरेन-की-मैपिंग
  - आइडेंटिटी-फ़ील्ड
  - आइडेंटिटी-मैप
  - लेज़ी-लोड
  - डेटा-मैपर
  - n1-क्वेरी-समस्या
  - एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल
  - यूनिट-ऑफ़-वर्क
---
# एसोसिएशन टेबल मैपिंग

## सारांश

Association Table Mapping एक many-to-many संबंध को उसकी अपनी टेबल में संग्रहीत करता है। उस link टेबल की हर पंक्ति एक ऑब्जेक्ट की key को दूसरे की key के साथ जोड़ती है, इसलिए तीन श्रेणियों में एक प्रोडक्ट तीन पंक्तियाँ पैदा करता है। link टेबल का मेमोरी में कोई समकक्ष क्लास नहीं: mapper दोनों पक्षों पर संग्रह भरने के लिए इसे पढ़ता है और उन संग्रहों के बदलने पर इसे लिखता है।

## अन्य नाम

जॉइन टेबल, लिंक टेबल, जंक्शन टेबल, या क्रॉस-रेफ़रेंस टेबल। डेटा मॉडलिंग में उसी संरचना को एक [associative entity](https://en.wikipedia.org/wiki/Associative_entity) कहा जाता है। ORMs इसे एनोटेशन के ज़रिए नाम देते हैं, जैसे Java Persistence API में `@JoinTable` के साथ `@ManyToMany`, Rails में `has_and_belongs_to_many`, और Entity Framework Core में skip navigations।

## उद्देश्य

एक रिलेशनल स्कीमा में ऑब्जेक्ट के बीच एक [many-to-many](https://en.wikipedia.org/wiki/Many-to-many_(data_model)) संबंध को normal form तोड़े बिना प्रस्तुत करें, जबकि इन-मेमोरी मॉडल को एक कृत्रिम link ऑब्जेक्ट से मुक्त रखें।

## समस्या

एक ऑनलाइन स्टोर प्रोडक्ट बेचता है, और प्रोडक्ट श्रेणियों से संबंधित हैं। एक trail running जूता “Running”, “Footwear”, और “Spring Sale” के तहत दिखता है। “Spring Sale” में सैकड़ों प्रोडक्ट हैं। मेमोरी में यह आसान है: हर `Product` में `Category` रेफ़रेंस का एक ऐरे है।

[फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) इसे संग्रहीत नहीं कर सकता। `products` पर एक foreign key कॉलम एक श्रेणी रखता है, तीन नहीं। key को `categories` पर रखना हर श्रेणी को एक प्रोडक्ट देता है। आप `category_1`, `category_2`, `category_3` कॉलम जोड़ सकते हैं, लेकिन चौथी श्रेणी स्कीमा तोड़ देती है और हर क्वेरी को तीनों कॉलम जाँचने होंगे। आप एक टेक्स्ट कॉलम में IDs की एक comma-separated सूची संग्रहीत कर सकते हैं, जिसे Bill Karwin “Jaywalking” एंटी-पैटर्न कहते हैं: कोई constraint IDs की रक्षा नहीं कर सकता, कोई इंडेक्स “श्रेणी 12 में सभी प्रोडक्ट” कुशलता से नहीं खोज सकता, और एक नाम बदली या डिलीट हुई श्रेणी कचरा पीछे छोड़ती है।

रिलेशनल उत्तर एक तीसरी टेबल है जिसका एकमात्र काम यह दर्ज करना है कि कौन से जोड़े मौजूद हैं। एप्लिकेशन के लिए चुनौती यह है कि इस टेबल का कोई स्वाभाविक ऑब्जेक्ट नहीं। एक प्रोडक्ट में एक श्रेणी जोड़ने वाले कोड को एक “ProductCategoryLink” नहीं बनाना चाहिए; mapper को टेबल को छिपाना होगा जबकि उसे सही रखना और लोड को तेज़ रखना होगा।

## संदर्भ और प्रभावी कारक

- **दोनों पक्षों के कई साथी हैं।** कोई भी टेबल पंक्तियाँ या कॉलम दोहराए बिना कड़ी नहीं रख सकती।
- **इन-मेमोरी मॉडल सादे संग्रह चाहता है।** एक प्रोडक्ट की श्रेणियाँ `Category` ऑब्जेक्ट की एक सूची हैं, और डोमेन कोड को यही देखना चाहिए।
- **integrity मायने रखती है।** एक डिलीट हुए प्रोडक्ट की कड़ी या एक डुप्लिकेट जोड़ा एक बग है जिसे डेटाबेस constraints और एक composite primary key से रोक सकता है।
- **लोडिंग एक अतिरिक्त छलांग लेती है।** हर प्रोडक्ट लोड को link टेबल छूनी होगी, और प्रोडक्ट के एक पेज को एक-एक करके लोड करना क्वेरी को गुणा करता है।
- **संग्रह क्रमिक रूप से बदलते हैं।** डोमेन कोड श्रेणियाँ जोड़ता और हटाता है; mapper को उसे link पंक्तियों के inserts और deletes में अनुवाद करना होगा।
- **कड़ियाँ डेटा बढ़ाने की प्रवृत्ति रखती हैं।** प्रोडक्ट टीमें जल्द “श्रेणी के भीतर स्थिति” या “कब से featured” माँगती हैं, और एक शुद्ध link टेबल के पास इसे रखने की कोई जगह नहीं।

## समाधान

दो foreign key कॉलम वाली एक link टेबल बनाएँ, संबंध के हर पक्ष के लिए एक, और जोड़े को [composite key](https://en.wikipedia.org/wiki/Composite_key) बनाएँ। दोनों रेफ़र की गई क्लास को वे keys देने के लिए एक [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/) चाहिए।

एक ऑब्जेक्ट का संग्रह लोड करने के लिए, link टेबल से दूर की टेबल के साथ join करके चुनें, पास की key से फ़िल्टर करते हुए। कई ऑब्जेक्ट के संग्रह एक साथ लोड करने के लिए, पास की keys के एक समूह से फ़िल्टर करें और परिणाम को मेमोरी में समूहित करें। हर दूर-पक्ष पंक्ति को एक [आइडेंटिटी मैप](../आइडेंटिटी-मैप/) से गुज़ारें ताकि “Running” एक ऑब्जेक्ट हो चाहे कितने भी प्रोडक्ट उसे रेफ़र करें।

सहेजने के लिए, मेमोरी में संग्रह की तुलना link टेबल में संग्रहीत जोड़ों से करें, फिर ग़ायब हुए जोड़े डिलीट करें और नए डालें। कई टूल द्वारा उपयोग किया जाने वाला एक विकल्प owner के लिए हर link पंक्ति डिलीट करके पूरा संग्रह फिर से डालना है। यह सरल और सुरक्षित है क्योंकि link पंक्तियाँ अपना कोई डेटा नहीं रखतीं, हालाँकि यह अधिक लिखता है और इंडेक्स को मथ सकता है।

प्रतिभागी:

- **दो संबंधित क्लास** (`Product` और `Category`), हर एक एक संग्रह रखती है (या उनमें से एक, अगर संबंध एक दिशा में नेविगेट होता है)।
- **Link टेबल** (`product_categories`), दो foreign keys और एक composite primary key के साथ।
- **Mapper** जो संबंध का मालिक है, जो link टेबल पढ़ता और लिखता है और उसके लिए कोई इन-मेमोरी क्लास नहीं रखता।

## संरचना

```mermaid
erDiagram
  PRODUCTS ||--o{ PRODUCT_CATEGORIES : "is listed in"
  CATEGORIES ||--o{ PRODUCT_CATEGORIES : "lists"
  PRODUCTS {
    int id PK
    string sku
    string name
  }
  PRODUCT_CATEGORIES {
    int product_id PK, FK
    int category_id PK, FK
  }
  CATEGORIES {
    int id PK
    string name
  }
```

चित्र डेटाबेस पक्ष दिखाता है। एक प्रोडक्ट की शून्य या अधिक link पंक्तियाँ हैं, और एक श्रेणी की भी; हर link पंक्ति हर एक में से ठीक एक की है। मेमोरी में कोई `ProductCategory` क्लास नहीं। `Product.categories` एक सादा ऐरे है, और `ProductMapper` एकमात्र कोड है जो जानता है कि link टेबल मौजूद है।

## उदाहरण

mapper पेज आकार की परवाह किए बिना दो क्वेरी में प्रोडक्ट का एक पेज और उनकी श्रेणियाँ लोड करता है, और एक set अंतर से श्रेणी बदलाव सहेजता है।

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Category {
  constructor(readonly id: number, public name: string) {}
}

class Product {
  constructor(
    readonly id: number,
    readonly sku: string,
    public name: string,
    public categories: Category[] = [],
  ) {}

  addCategory(category: Category): void {
    if (!this.categories.some((c) => c.id === category.id)) this.categories.push(category);
  }

  removeCategory(categoryId: number): void {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
  }
}

type ProductRow = { id: number; sku: string; name: string };
type LinkRow = { product_id: number; category_id: number; category_name: string };

class ProductMapper {
  private readonly categoryMap = new Map<number, Category>();

  constructor(private readonly db: Sql) {}

  async findPage(limit: number, offset: number): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      "SELECT id, sku, name FROM products ORDER BY id LIMIT $1 OFFSET $2",
      [limit, offset],
    );
    const products = rows.map((r) => new Product(r.id, r.sku, r.name));
    await this.loadCategories(products);
    return products;
  }

  // One query for the whole page avoids a link-table lookup per product.
  private async loadCategories(products: Product[]): Promise<void> {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const links = await this.db.query<LinkRow>(
      `SELECT pc.product_id, c.id AS category_id, c.name AS category_name
         FROM product_categories pc
         JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ANY($1)
        ORDER BY c.name`,
      [[...byId.keys()]],
    );
    for (const link of links) {
      const category = this.category(link.category_id, link.category_name);
      byId.get(link.product_id)!.categories.push(category);
    }
  }

  private category(id: number, name: string): Category {
    let c = this.categoryMap.get(id);
    if (!c) {
      c = new Category(id, name);
      this.categoryMap.set(id, c);
    }
    return c;
  }

  async saveCategories(product: Product, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ category_id: number }>(
      "SELECT category_id FROM product_categories WHERE product_id = $1",
      [product.id],
    );
    const before = new Set(stored.map((r) => r.category_id));
    const after = new Set(product.categories.map((c) => c.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      await db.query(
        "DELETE FROM product_categories WHERE product_id = $1 AND category_id = ANY($2)",
        [product.id, removed],
      );
    }
    if (added.length > 0) {
      await db.query(
        `INSERT INTO product_categories (product_id, category_id)
         SELECT $1, unnest($2::int[])
         ON CONFLICT DO NOTHING`,
        [product.id, added],
      );
    }
  }
}

// Usage: move every product in a discontinued category into "Clearance".
export async function retireCategory(db: Sql, retiredId: number, clearance: Category): Promise<number> {
  const mapper = new ProductMapper(db);
  let changed = 0;
  for (let offset = 0; ; offset += 100) {
    const page = await mapper.findPage(100, offset);
    if (page.length === 0) break;
    const affected = page.filter((p) => p.categories.some((c) => c.id === retiredId));
    await db.transaction(async (tx) => {
      for (const product of affected) {
        product.removeCategory(retiredId);
        product.addCategory(clearance);
        await mapper.saveCategories(product, tx);
      }
    });
    changed += affected.length;
  }
  return changed;
}
```

इसके पीछे का स्कीमा:

```sql
CREATE TABLE product_categories (
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX product_categories_by_category ON product_categories (category_id, product_id);
```

composite primary key डुप्लिकेट जोड़े रोकती है और प्रोडक्ट से लुकअप की सेवा करती है। दूसरा इंडेक्स उल्टे प्रश्न की सेवा करता है, “इस श्रेणी में कौन से प्रोडक्ट हैं”, जिसका primary key का कॉलम क्रम कुशलता से उत्तर नहीं दे सकता। `ON DELETE CASCADE` यहाँ सुरक्षित है क्योंकि किसी भी छोर के जाने के बाद एक link पंक्ति का कोई अर्थ नहीं।

## कब उपयोग करें

- संबंध वास्तव में many-to-many है: प्रोडक्ट और श्रेणियाँ, उपयोगकर्ता और भूमिकाएँ, छात्र और पाठ्यक्रम, लेख और टैग।
- आप चाहते हैं कि डेटाबेस गारंटी दे कि हर कड़ी वास्तविक पंक्तियों की ओर इशारा करे और कोई जोड़ा दो बार दर्ज न हो।
- कड़ी अपना कोई डेटा नहीं रखती, या केवल वह डेटा जिसे आप मैपिंग का हिस्सा मानने में सहज हैं (जैसे एक क्रम स्थिति)।
- दोनों दिशाओं से क्वेरी मायने रखती हैं, उदाहरण के लिए “इस प्रोडक्ट की श्रेणियाँ” और “इस श्रेणी में प्रोडक्ट”।
- आपको एक comma-separated ID कॉलम या क्रमांकित कॉलम के एक समूह (`tag1`, `tag2`, `tag3`) को किसी ऐसी चीज़ से बदलना है जिसके साथ constraints और इंडेक्स काम कर सकें।

## कब उपयोग न करें

- संबंध one-to-many है। child पर एक अकेली foreign key, [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/) के ज़रिए, एक कम टेबल और एक कम join चाहती है।
- कड़ी में वास्तविक बिज़नेस डेटा और व्यवहार है, जैसे एक ग्रेड और एक नामांकन तिथि वाला एक नामांकन। इसे एक प्रथम-श्रेणी क्लास और टेबल में बढ़ाएँ, दो Foreign Key Mappings से मैप किया, ताकि डोमेन इसके बारे में बात कर सके।
- “दूर पक्ष” फ़्लैग का एक छोटा निश्चित समूह है। कुछ boolean कॉलम, या सपोर्ट करने वाले डेटाबेस में एक ऐरे कॉलम, सरल हो सकते हैं जब आप कभी फ़्लैग से क्वेरी नहीं करते।
- पूरा संग्रह केवल अपने owner के हिस्से के रूप में पढ़ा और लिखा जाता है और कभी owners में क्वेरी नहीं होता। एक [सीरियलाइज़्ड LOB](../सीरियलाइज़्ड-lob/) पर्याप्त हो सकता है, integrity की लागत पर।
- आप एक link टेबल को एक “type” कॉलम के साथ किसी भी टाइप के जोड़े रखने देने के लिए ललचा रहे हैं। वह बहुरूपी कड़ी वास्तविक foreign keys नहीं रख सकती; इसके बजाय हर जोड़े के लिए अलग link टेबल पर विचार करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पूर्ण referential integrity के साथ normal form में many-to-many कड़ियाँ प्रस्तुत करता है। | हर लोड और सहेजना एक अतिरिक्त टेबल और एक अतिरिक्त join छूता है। |
| क्वेरी सामान्य joins और इंडेक्स के साथ दोनों दिशाओं में काम करती हैं। | एक समय में एक owner के संग्रह लोड करना [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/) पैदा करता है। |
| डोमेन मॉडल स्वच्छ रहता है: कोई link क्लास नहीं, बस संग्रह। | link टेबल की मेमोरी में कोई पहचान नहीं, इसलिए बदलाव ट्रैक करने के लिए अंतर निकालना चाहिए। |
| एक कड़ी जोड़ना या हटाना एक छोटा, सस्ता insert या delete है। | जब कड़ी गुण पाती है, तो मैपिंग को एक वास्तविक एंटिटी में फिर से बनाना होगा। |
| cascading deletes कड़ियों को स्वचालित रूप से साफ़ करते हैं। | अगर दोनों पक्ष लोड हों तो द्विदिश संग्रहों को हाथ से सिंक में रखना होगा। |

केंद्रीय तनाव एक ऐसे डोमेन मॉडल के बीच है जो दिखावा करना चाहता है कि कड़ियाँ मुफ़्त हैं और एक डेटाबेस जो उन्हें एक टेबल बनाता है। Association Table Mapping मेमोरी में दिखावा बनाए रखता है और mapper में उसकी क़ीमत चुकाता है: अतिरिक्त क्वेरी, अंतर लॉजिक, और सावधान batching। यह तब तक अच्छा काम करता है जब तक कड़ी शुद्ध रूप से संरचनात्मक है। जिस क्षण बिज़नेस स्वयं कड़ी के बारे में प्रश्न पूछना शुरू करता है (“यह प्रोडक्ट सेल में कब जोड़ा गया?”), दिखावा टूटता है, और कड़ी को स्पष्ट रूप से मॉडल करना बेहतर है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक owning पक्ष चुनें।** अगर `Product` और `Category` दोनों संग्रह उजागर करते हैं, तो केवल एक mapper को link टेबल लिखने दें। Java Persistence API इसे उल्टे पक्ष पर `mappedBy` से स्पष्ट करता है।
- **दोनों दिशाएँ batch करें।** owners के एक समूह के लिए link पंक्तियाँ `ANY($1)` या `IN` से लोड करें, फिर मेमोरी में समूहित करें। [लेज़ी लोड](../लेज़ी-लोड/) केवल तब लागू करें जब संग्रह अक्सर अनुपयोगी हों।
- **उल्टी दिशा को इंडेक्स करें।** composite primary key एक दिशा को कवर करती है; दूसरे कॉलम से शुरू होने वाला एक इंडेक्स जोड़ें।
- **delete-और-reinsert एक वैध शॉर्टकट है** छोटे संग्रहों के लिए जिनकी link पंक्तियाँ कोई अतिरिक्त डेटा नहीं रखतीं। इसे सही करना अंतर निकालने से आसान है, और एक [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/) इसे commit समय पर लागू कर सकता है।
- **क्रमित संग्रहों पर नज़र रखें।** अगर क्रम मायने रखता है, तो link टेबल में एक `position` कॉलम जोड़ें और सहेजने पर स्थितियाँ फिर से लिखें। उस बिंदु पर कड़ी डेटा ले जाना शुरू कर रही है; नज़र रखें कि क्या वह अपनी क्लास के लायक है।
- **इसे Entity-Attribute-Value से भ्रमित न करें।** एक link टेबल दो एंटिटी टेबल की keys जोड़ती है। [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/) मनमाने गुणों को पंक्तियों के रूप में संग्रहीत करता है, जो कमज़ोर टाइपिंग के साथ एक अलग सौदा है।

## ज्ञात उपयोग

- Java Persistence API का `@JoinTable` के साथ `@ManyToMany`, Hibernate और EclipseLink द्वारा लागू।
- Ruby on Rails Active Record का `has_and_belongs_to_many` एक नंगी join टेबल का उपयोग करता है, जबकि `has_many :through` एक join model मैप करता है जब कड़ी डेटा ले जाती है।
- Entity Framework Core skip navigations के साथ many-to-many संबंधों के लिए एक निहित join एंटिटी बनाता है, और आपको payload के साथ एक स्पष्ट join एंटिटी कॉन्फ़िगर करने देता है।
- Django का `ManyToManyField` स्वचालित रूप से एक मध्यस्थ टेबल बनाता है और अतिरिक्त फ़ील्ड वाली कड़ियों के लिए एक `through` model स्वीकार करता है।
- Prisma एक जनरेट की गई relation टेबल से समर्थित निहित many-to-many संबंधों को, और कड़ी के लिए एक model के साथ स्पष्ट वालों को सपोर्ट करता है।

## संबंधित पैटर्न

- [फ़ॉरेन की मैपिंग](../फ़ॉरेन-की-मैपिंग/): one-to-one और one-to-many कड़ियों के लिए सरल मैपिंग; link टेबल का हर कॉलम स्वयं एक foreign key है।
- [आइडेंटिटी फ़ील्ड](../आइडेंटिटी-फ़ील्ड/): वे keys देता है जिन्हें link टेबल संग्रहीत करती है।
- [आइडेंटिटी मैप](../आइडेंटिटी-मैप/): हर साझा पंक्ति के लिए एक इन-मेमोरी ऑब्जेक्ट रखता है, जैसे कई प्रोडक्ट द्वारा रेफ़र एक श्रेणी।
- [लेज़ी लोड](../लेज़ी-लोड/): अतिरिक्त join माँगने वाले एक संग्रह की लोडिंग टालता है।
- [डेटा मैपर](../डेटा-मैपर/): वह परत जो link टेबल को डोमेन मॉडल से छिपाती है।
- [यूनिट ऑफ़ वर्क](../यूनिट-ऑफ़-वर्क/): link inserts और deletes एकत्र कर सकता है और उन्हें commit पर लागू कर सकता है।
- [N+1 क्वेरी समस्या](../n1-क्वेरी-समस्या/): owner-दर-owner link पंक्तियाँ लोड करने का प्रदर्शन जाल।
- [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/): पंक्तियों की एक सतही रूप से समान टेबल जो एक अलग समस्या हल करती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। पैटर्न का स्रोत। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Association Table Mapping”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/associationTableMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010। “Jaywalking” अध्याय comma-separated विकल्प को कवर करता है और बताता है कि एक intersection टेबल उसे क्यों हराती है। <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, “Mapping Objects to Relational Databases: O/R Mapping In Detail”, Agile Data। <http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft, “Many-to-many relationships”, Entity Framework Core दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/ef/core/modeling/relationships/many-to-many>
- Ruby on Rails Guides, “Active Record Associations”। <https://guides.rubyonrails.org/association_basics.html>
- Prisma दस्तावेज़ीकरण, “Many-to-many relations”। <https://www.prisma.io/docs/orm/prisma-schema/data-model/relations/many-to-many-relations>
- Wikipedia, “Associative entity”। <https://en.wikipedia.org/wiki/Associative_entity>
- Wikipedia, “Many-to-many (data model)”। <https://en.wikipedia.org/wiki/Many-to-many_(data_model)>
