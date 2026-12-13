---
title: स्टार स्कीमा
slug: स्टार-स्कीमा
category: data
kind: pattern
summary: विश्लेषणात्मक डेटा को संख्यात्मक मापों की एक केंद्रीय fact table के रूप में मॉडल करें जो उनका वर्णन करने वाली denormalized dimension tables से घिरी हो, ताकि queries सरल joins और तेज़ aggregations हों।
aliases:
  - स्टार स्कीमा
  - तारा स्कीमा
  - स्टार जॉइन स्कीमा
  - डाइमेंशनल मॉडल
  - Star Schema
  - Star Join Schema
  - Dimensional Model
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - sql
related:
  - स्नोफ़्लेक-स्कीमा
  - स्लोली-चेंजिंग-डाइमेंशन
  - डीनॉर्मलाइज़ेशन
  - डेटा-वॉल्ट
  - डेटा-लेकहाउस
  - मटीरियलाइज़्ड-व्यू
  - डेटा-लेक
---
# स्टार स्कीमा

## सारांश

एक star schema विश्लेषणात्मक डेटा को व्यावसायिक प्रक्रियाओं के इर्द-गिर्द व्यवस्थित करता है। हर प्रक्रिया, जैसे खुदरा बिक्री या shipments, को एक fact table मिलती है जिसकी पंक्तियाँ एक घोषित grain पर माप (मात्रा, राशि, अवधि) हैं, साथ में dimension tables की foreign keys। हर dimension table (तारीख़, उत्पाद, स्टोर, ग्राहक) चौड़ी, सपाट, और denormalized है, जिसमें वे वर्णनात्मक गुण हैं जिनके द्वारा लोग छानते और समूहित करते हैं। एक whiteboard पर बनाने पर, fact table बीच में बैठती है और dimensions उसके चारों ओर, एक तारे की तरह।

## अन्य नाम

स्टार जॉइन स्कीमा (star join schema), डाइमेंशनल मॉडल (dimensional model)। एक dimensional मॉडल व्यापक दृष्टिकोण है; star schema एक relational डेटाबेस में उसका भौतिक रूप है।

## उद्देश्य

मापों को संदर्भ से अलग करके, और संदर्भ को कुछ चौड़ी, पूर्वानुमेय tables में सपाट करके, विश्लेषणात्मक डेटा को समझने में आसान और query करने में तेज़ बनाएँ।

## समस्या

एक खुदरा विक्रेता के विश्लेषक परिचालन ऑर्डर डेटाबेस को सीधे query करते हैं। “पिछली तिमाही के हर सप्ताह के लिए उत्पाद श्रेणी और क्षेत्र द्वारा बेची इकाइयाँ” का उत्तर देने के लिए, वे `orders`, `order_lines`, `products`, `product_subcategories`, `product_categories`, `stores`, `addresses`, `cities`, `regions`, और एक घर का बना कैलेंडर जोड़ते हैं, कुल ग्यारह tables। हर विश्लेषक joins थोड़ा अलग लिखता है। एक भूल जाता है कि रद्द ऑर्डर एक status flag के साथ `orders` में रहते हैं; दूसरा लौटाई items दो बार गिनता है। queries उसी डेटाबेस के लिए checkout traffic से प्रतिस्पर्धा करती हैं और उसे धीमा करती हैं। दो dashboards जिन्हें सहमत होना चाहिए उसी सप्ताह के लिए अलग राजस्व दिखाते हैं, और कोई नहीं बता सकता कि कौन सही है।

परिचालन schema ग़लत नहीं है। यह [third normal form](https://en.wikipedia.org/wiki/Third_normal_form) में है, कई छोटे, संगत writes के लिए अनुकूलित। विश्लेषण को विपरीत चाहिए: कम writes, विशाल scans, और एक संरचना जिसे एक व्यावसायिक उपयोगकर्ता पढ़ सके।

## संदर्भ और प्रभावी कारक

- **विश्लेषणात्मक queries scan और aggregate करती हैं।** वे लाखों पंक्तियाँ पढ़ती हैं और उन्हें मुट्ठी भर गुणों द्वारा समूहित करती हैं।
- **लोगों को मॉडल समझना है।** विश्लेषक, business intelligence (BI) उपकरण, और अब भाषा-मॉडल सहायक दर्जनों सामान्यीकृत tables की तुलना में कुछ स्पष्ट tables के साथ बेहतर करते हैं।
- **रिपोर्टों में संगति मायने रखती है।** राजस्व का हर dashboard पर एक ही अर्थ होना चाहिए।
- **व्यावसायिक प्रक्रियाओं के स्वाभाविक माप और संदर्भ हैं।** बिक्री की राशियाँ हैं; वे एक तारीख़ पर, एक स्टोर में, एक उत्पाद के लिए, एक ग्राहक को होती हैं।
- **भंडारण सस्ता है, joins और भ्रम महँगे।** हर उत्पाद पंक्ति पर “Beverages” दोहराने की लागत कम है; उसे ढूँढने के लिए एक पाँच-table join की लागत बहुत है।
- **इतिहास संभालना होगा।** वर्णनात्मक गुण समय के साथ बदलते हैं।

## समाधान

हर व्यावसायिक प्रक्रिया को एक fact table साथ में उसे संदर्भ देने वाले dimensions के रूप में मॉडल करें।

- **पहले grain घोषित करें।** ठीक-ठीक बताएँ कि एक fact पंक्ति क्या दर्शाती है, जैसे “एक बिक्री रसीद पर एक उत्पाद पंक्ति”। हर माप और dimension उस grain के प्रति सच्चा होना चाहिए।
- **Fact table**: संकरी और लंबी। इसमें हर dimension की foreign keys और संख्यात्मक, अधिमानतः योगात्मक, माप जैसे मात्रा और शुद्ध राशि हैं। इसमें degenerate dimensions भी हो सकते हैं, रसीद संख्या जैसे पहचानकर्ता जिनके अपने कोई गुण नहीं।
- **Dimension tables**: चौड़ी और छोटी। हर एक में एक [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key), स्रोत से प्राकृतिक key, और एक table में सपाट हर वर्णनात्मक गुण है: उत्पाद नाम, brand, उपश्रेणी, श्रेणी, विभाग।
- **तारीख़ dimension**: प्रति कैलेंडर दिन एक dimension पंक्ति, वित्तीय अवधियाँ, छुट्टियाँ, सप्ताह के दिन के नाम, और कुछ भी जिस पर व्यवसाय छानता है ले जाती हुई। यह हर query में तारीख़ अंकगणित को बदलती है।
- **Conformed dimensions**: fact tables में साझा dimensions (बिक्री, inventory, और returns के लिए वही उत्पाद और तारीख़ tables), ताकि अलग प्रक्रियाओं की भरोसेमंद रूप से तुलना हो सके।

queries एक आकार का अनुसरण करती हैं, star join: dimensions छानें, उन्हें surrogate keys पर fact से जोड़ें, dimension गुणों द्वारा समूहित करें, और fact मापों को aggregate करें। कई डेटाबेस इस आकार को पहचानते हैं और इसे अनुकूलित करते हैं।

dimensions समय के साथ बदलते हैं; वे इसे कैसे दर्ज करते हैं यह [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) तकनीकों का काम है। अगर आप इसके बजाय dimensions को उप-tables में सामान्यीकृत करते हैं (उत्पाद से उपश्रेणी से श्रेणी), तो आपके पास एक [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/) है: कम अतिरेक, अधिक joins। एक star schema केवल संदर्भ tables पर लागू जान-बूझकर [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/) है; fact tables दुबली रहती हैं।

## संरचना

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : date_key
    FACT_SALES }o--|| DIM_PRODUCT : product_key
    FACT_SALES }o--|| DIM_STORE : store_key
    FACT_SALES }o--|| DIM_CUSTOMER : customer_key
    FACT_SALES {
        int date_key FK
        int product_key FK
        int store_key FK
        int customer_key FK
        string receipt_number "degenerate dimension"
        int quantity
        int net_amount_cents
        int discount_cents
    }
    DIM_DATE {
        int date_key PK
        date full_date
        string day_of_week
        string fiscal_quarter
        boolean is_holiday
    }
    DIM_PRODUCT {
        int product_key PK
        string sku
        string product_name
        string brand
        string category
        string department
    }
    DIM_STORE {
        int store_key PK
        string store_code
        string city
        string region
    }
    DIM_CUSTOMER {
        int customer_key PK
        string customer_id
        string loyalty_tier
        string region
    }
```

fact table हर dimension को एक अकेली integer key द्वारा संदर्भित करती है। dimensions एक-दूसरे को संदर्भित नहीं करते। “गुण द्वारा माप, गुण द्वारा छाना” रूप का कोई भी प्रश्न एक fact table साथ में उसे चाहिए dimensions बनता है, कभी joins की एक श्रृंखला नहीं।

## उदाहरण

ETL (extract, transform, load) job परिचालन ऑर्डर पंक्तियों को fact पंक्तियों में बदलता है। इसका मुख्य काम प्राकृतिक keys को surrogate keys में हल करना और ग़ायब संदर्भों को एक “unknown” सदस्य से map करना है ताकि कोई तथ्य चुपचाप न गिरे।

```typescript
interface OrderLine {
  receiptNumber: string;
  soldAt: Date;
  sku: string;
  storeCode: string;
  customerId: string | null; // anonymous checkouts have none
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface SalesFact {
  dateKey: number;
  productKey: number;
  storeKey: number;
  customerKey: number;
  receiptNumber: string;
  quantity: number;
  netAmountCents: number;
  discountCents: number;
}

const UNKNOWN_MEMBER = -1; // every dimension has a row with this key

/** Date keys are yyyymmdd integers: readable, sortable, and stable. */
export function toDateKey(d: Date): number {
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export class SalesFactBuilder {
  constructor(
    private readonly productKeys: ReadonlyMap<string, number>,
    private readonly storeKeys: ReadonlyMap<string, number>,
    private readonly customerKeys: ReadonlyMap<string, number>,
    private readonly onUnknown: (dimension: string, naturalKey: string) => void,
  ) {}

  build(line: OrderLine): SalesFact {
    return {
      dateKey: toDateKey(line.soldAt),
      productKey: this.lookup("product", this.productKeys, line.sku),
      storeKey: this.lookup("store", this.storeKeys, line.storeCode),
      customerKey: line.customerId
        ? this.lookup("customer", this.customerKeys, line.customerId)
        : UNKNOWN_MEMBER,
      receiptNumber: line.receiptNumber,
      quantity: line.quantity,
      netAmountCents: line.quantity * line.unitPriceCents - line.discountCents,
      discountCents: line.discountCents,
    };
  }

  private lookup(dimension: string, keys: ReadonlyMap<string, number>, naturalKey: string): number {
    const key = keys.get(naturalKey);
    if (key === undefined) {
      this.onUnknown(dimension, naturalKey); // flag for a data-quality report, do not drop the sale
      return UNKNOWN_MEMBER;
    }
    return key;
  }
}
```

read पक्ष पर, हर रिपोर्ट का एक ही आकार है। एक छोटा, typed query फ़ंक्शन star join को एक जगह रखता है और कॉलरों को एक अनुमति सूची से समूहन गुण चुनने देता है, जो उपयोगकर्ता इनपुट को SQL पाठ से बाहर भी रखता है।

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

const GROUPABLE = {
  category: "p.category",
  brand: "p.brand",
  region: "s.region",
  fiscalQuarter: "d.fiscal_quarter",
  dayOfWeek: "d.day_of_week",
  loyaltyTier: "c.loyalty_tier",
} as const;

type GroupBy = keyof typeof GROUPABLE;

export async function salesReport(
  db: Db,
  groupBy: GroupBy[],
  fromDate: Date,
  toDate: Date,
): Promise<Record<string, string | number>[]> {
  if (groupBy.length === 0) throw new Error("Choose at least one grouping");
  const select = groupBy.map((g) => `${GROUPABLE[g]} AS "${g}"`).join(", ");
  const group = groupBy.map((g) => GROUPABLE[g]).join(", ");

  return db.query(
    `SELECT ${select},
            SUM(f.quantity)          AS "units",
            SUM(f.net_amount_cents)  AS "netAmountCents",
            COUNT(DISTINCT f.receipt_number) AS "receipts"
     FROM fact_sales f
     JOIN dim_date d     ON d.date_key = f.date_key
     JOIN dim_product p  ON p.product_key = f.product_key
     JOIN dim_store s    ON s.store_key = f.store_key
     JOIN dim_customer c ON c.customer_key = f.customer_key
     WHERE d.full_date >= $1 AND d.full_date < $2
     GROUP BY ${group}
     ORDER BY ${group}`,
    [fromDate, toDate],
  );
}

// "Units and revenue by category and region for each fiscal quarter of 2025"
declare const warehouse: Db;
const rows = await salesReport(
  warehouse,
  ["fiscalQuarter", "category", "region"],
  new Date("2025-01-01"),
  new Date("2026-01-01"),
);
console.table(rows);
```

मूल ग्यारह-table प्रश्न अब चार joins है जिन्हें हर विश्लेषक एक ही तरह लिखता है। रद्द ऑर्डर और returns को एक बार, ETL job में, fact table के grain और मापों की परिभाषा द्वारा संभाला जाता है, हर query में नहीं।

## कब उपयोग करें

- आप रिपोर्टिंग और विश्लेषण के लिए एक data warehouse, data mart, या semantic परत बना रहे हैं।
- उपयोगकर्ता उन्हीं मापों को कई वर्णनात्मक गुणों द्वारा काटते हैं और उत्तरों को उपकरणों में संगत होना चाहिए।
- business intelligence उपकरण, जैसे Power BI, Tableau, या Looker, डेटा query करेंगे; वे fact और dimension tables के इर्द-गिर्द डिज़ाइन किए गए हैं।
- कई व्यावसायिक प्रक्रियाएँ संदर्भ (उत्पाद, ग्राहक, तारीख़) साझा करती हैं और conformed dimensions के ज़रिए तुलनीय होनी चाहिए।
- आप एक columnar engine से query प्रदर्शन चाहते हैं: एक [column-oriented](https://en.wikipedia.org/wiki/Column-oriented_DBMS) fact table पर star joins वह हैं जो ये engines सबसे अच्छा करते हैं।

## कब उपयोग न करें

- परिचालन system of record के लिए। transaction processing को सामान्यीकृत tables, बाधाएँ, और छोटे writes चाहिए, चौड़े denormalized dimensions नहीं।
- जब आपको एक auditable, स्रोत-विश्वसनीय integration परत चाहिए जो बार-बार स्रोत बदलावों को सोखे। एक [डेटा वॉल्ट](../डेटा-वॉल्ट/) या एक [डेटा लेक](../डेटा-लेक/) में कच्चा zone बेहतर फिट है, downstream बने stars के साथ।
- जब dimensions विशाल, गहराई से पदानुक्रमित, और भंडारण दबाव के साथ कई टीमों में साझा हैं। एक [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/) बनाए रखने में आसान हो सकता है, अधिक joins की क़ीमत पर।
- जब कार्यभार कच्चे इवेंट्स पर खोजपूर्ण data science है, और अभी कोई स्थिर व्यावसायिक प्रक्रिया या grain मौजूद नहीं।
- जब एक पहले से गणना किया उत्तर ही आपको चाहिए। स्रोत पर एक [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/) एक पूरे dimensional मॉडल से सस्ता हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सरल, पूर्वानुमेय queries: तथ्य हर एक key पर dimensions से जुड़ते हैं | dimensions में अतिरिक्त गुण मान, और उन्हें संगत रखने के लिए ETL |
| व्यावसायिक उपयोगकर्ताओं और BI उपकरणों के लिए समझने में आसान | अग्रिम मॉडलिंग काम: grain, माप, और conformed dimensions पर सहमति होनी चाहिए |
| तेज़ aggregation, विशेष रूप से columnar engines पर | मॉडल की गई प्रक्रियाओं के बाहर प्रश्नों के लिए कम लचीला |
| हर माप की एक परिभाषा, load में एक बार लागू | many-to-many संबंधों को bridge tables चाहिए, जो star को जटिल बनाती हैं |
| conformed dimensions अलग प्रक्रियाओं की तुलना करने देते हैं | dimensions में इतिहास को slowly changing dimension तकनीकें चाहिए |

केंद्रीय तनाव उपयोग में आसानी और लचीलेपन के बीच है। एक star schema व्यावसायिक अर्थ को अपनी संरचना में पकाता है: grain, माप, और गुण पदानुक्रम। यही ठीक इसे query करने में आसान और दुरुपयोग में कठिन बनाता है, और यही इसे बदलने में धीमा भी बनाता है जब व्यवसाय एक ऐसा प्रश्न पूछता है जिसकी मॉडल ने अपेक्षा नहीं की। एक समय में एक व्यावसायिक प्रक्रिया मॉडल करके, सबसे परमाणु grain पर जो आप वहन कर सकें, इसे हल करें, ताकि नए प्रश्न आमतौर पर नए मॉडलों के बजाय मौजूदा तथ्यों पर नए समूहन हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सबसे परमाणु grain चुनें।** आप हमेशा एक विस्तृत fact table को aggregate कर सकते हैं; आप एक aggregated को कभी तोड़ नहीं सकते।
- **योगात्मक मापों को प्राथमिकता दें।** ऐसी मात्राएँ और राशियाँ संग्रहीत करें जो सभी dimensions में जुड़ती हैं। अनुपातों को अंश और हर के रूप में संग्रहीत करें, और query समय पर अनुपात की गणना करें।
- **हमेशा एक unknown सदस्य शामिल करें।** हर dimension में “Unknown” गुणों वाली -1 जैसी एक key तथ्यों को inner joins में ग़ायब होने से रोकती है।
- **एक वास्तविक तारीख़ dimension बनाएँ।** दशकों के लिए प्रति दिन एक पंक्ति उत्पन्न करें, वित्तीय कैलेंडरों और छुट्टियों के साथ। यह छोटा है और हर रिपोर्ट में अपनी लागत वसूलता है।
- **surrogate keys उपयोग करें।** वे warehouse को प्राकृतिक-key बदलावों से बचाती हैं और [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/) Type 2 को संभव बनाती हैं।
- **dimensions जल्दी conform करें।** बिक्री, inventory, और returns में एक उत्पाद dimension पर सहमत होना एक शासन वार्तालाप है; तीन टीमों के तीन versions बनाने से पहले इसे करें।
- **aggregates नियोजित करें।** बहुत बड़े तथ्यों के लिए, मोटे grains (श्रेणी द्वारा क्षेत्र द्वारा सप्ताह) पर aggregate tables या materialized views सामान्य प्रश्नों का तुरंत उत्तर देते हैं।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट Power BI semantic मॉडलों के आधार के रूप में star schemas की अनुशंसा करता है।
- किम्बॉल Group की dimensional मॉडलिंग तकनीकें, star schemas पर बनी, enterprise data warehouses के एक बड़े हिस्से का आधार हैं।
- स्नोफ़्लेक, Amazon Redshift, Google BigQuery, और Microsoft Fabric जैसे विश्लेषणात्मक डेटाबेस BI कार्यभारों के लिए आमतौर पर star schemas के साथ मॉडल किए जाते हैं।
- टीपीसी-डीएस decision-support benchmark कई fact tables के साथ एक snowflake-शैली dimensional schema उपयोग करता है, एक निकट संबंधी।

## संबंधित पैटर्न

- [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/): dimensions को पदानुक्रमों में सामान्यीकृत करता है; कम अतिरिक्त मान, अधिक joins।
- [स्लोली चेंजिंग डाइमेंशन](../स्लोली-चेंजिंग-डाइमेंशन/): समय के साथ dimension गुणों में बदलाव संभालने की तकनीकें।
- [डीनॉर्मलाइज़ेशन](../डीनॉर्मलाइज़ेशन/): वह सामान्य तकनीक जो एक star schema अपने dimensions पर लागू करता है।
- [डेटा वॉल्ट](../डेटा-वॉल्ट/): एक integration-परत मॉडल जो अक्सर downstream star schemas को भरता है।
- [डेटा लेकहाउस](../डेटा-लेकहाउस/): एक सामान्य आधुनिक platform जिस पर star schemas खुले table formats पर बनाए जाते हैं।
- [डेटा लेक](../डेटा-लेक/): कच्चा भंडारण जिससे star schemas अक्सर निकाले जाते हैं।
- [मटीरियलाइज़्ड व्यू](../मटीरियलाइज़्ड-व्यू/): एक star schema पर पहले से गणना किए aggregates, या उसका एक हल्का विकल्प।

## संदर्भ और आगे पढ़ने के लिए

- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013। <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group, “Star Schema OLAP Cube”, Kimball Dimensional Modeling Techniques। <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/star-schema-olap-cube/>
- Kimball Group, “Dimensional Modeling Techniques”। <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Microsoft, “Understand star schema and the importance for Power BI”। <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Ralph Kimball, Margy Ross, Warren Thornthwaite, Joy Mundy, और Bob Becker, *The Data Warehouse Lifecycle Toolkit*, दूसरा संस्करण, Wiley, 2008।
- Christopher Adamson, *Star Schema: The Complete Reference*, McGraw-Hill, 2010।
- Wikipedia, “Star schema”। <https://en.wikipedia.org/wiki/Star_schema>
- Wikipedia, “Dimensional modeling”। <https://en.wikipedia.org/wiki/Dimensional_modeling>
