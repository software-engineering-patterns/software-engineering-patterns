---
title: स्लोली चेंजिंग डाइमेंशन
slug: स्लोली-चेंजिंग-डाइमेंशन
category: data
kind: pattern
summary: तय करें, प्रति गुण, कि एक data warehouse dimension वर्णनात्मक डेटा में बदलावों को कैसे संभालता है, मान को अधिलेखित करने से लेकर प्रभावी तारीख़ों के साथ एक नई versioned पंक्ति रखने तक।
aliases:
  - स्लोली चेंजिंग डाइमेंशन
  - धीरे-धीरे बदलने वाला आयाम
  - एससीडी
  - टाइप 2 डाइमेंशन
  - Slowly Changing Dimension
  - SCD
  - Type 2 Dimension
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - history
related:
  - स्टार-स्कीमा
  - स्नोफ़्लेक-स्कीमा
  - टेम्पोरल-टेबल
  - बाइटेम्पोरल-डेटा
  - चेंज-डेटा-कैप्चर
  - डेटा-वॉल्ट
  - डेटा-लेकहाउस
---
# स्लोली चेंजिंग डाइमेंशन

## सारांश

एक dimensional data warehouse में, तथ्यों (बिक्री, shipments, clicks) का वर्णन dimensions (ग्राहक, उत्पाद, स्टोर) द्वारा होता है। वे वर्णन बदलते हैं: ग्राहक स्थानांतरित होते हैं, उत्पादों का पुनर्वर्गीकरण होता है, स्टोर managers बदलते हैं। एक slowly changing dimension (SCD) एक dimension है जिसकी पंक्तियाँ ऐसे बदलावों को एक चुने हुए तरीक़े से संभालने के लिए जान-बूझकर डिज़ाइन की गई हैं। सबसे प्रसिद्ध तकनीकें हैं Type 1 (गुण अधिलेखित करें), Type 2 (प्रभावी तारीख़ों और एक नई surrogate key के साथ एक नया पंक्ति version जोड़ें), और Type 3 (पिछला मान एक अतिरिक्त column में रखें)।

## अन्य नाम

एससीडी (SCD)। व्यवहार में लोग अक्सर पूरा इतिहास रखने वाले एक dimension के लिए “टाइप 2 डाइमेंशन” कहते हैं, क्योंकि Type 2 अब तक की सबसे सामान्य ऐतिहासिक तकनीक है।

## उद्देश्य

विश्लेषणात्मक परिणामों को समय के बारे में ईमानदार बनाएँ, ताकि हर तथ्य उस वर्णनात्मक संदर्भ के विरुद्ध रिपोर्ट हो जो तथ्य होने के समय सत्य था, या आज के संदर्भ के विरुद्ध, हर गुण के लिए एक जान-बूझकर चुनाव के अनुसार।

## समस्या

एक खुदरा विक्रेता के warehouse में एक बिक्री [fact table](https://en.wikipedia.org/wiki/Fact_table) और नाम, email, शहर, बिक्री क्षेत्र, और loyalty tier जैसे गुणों वाला एक ग्राहक [dimension](https://en.wikipedia.org/wiki/Dimension_(data_warehouse)) है। एक क्षेत्रीय manager एक सरल प्रश्न पूछता है: “West क्षेत्र ने पिछले वर्ष कितना बेचा?”

ग्राहक 8812 जुलाई तक Denver (West क्षेत्र) में रहती थी और फिर Chicago (Central क्षेत्र) चली गई। customer relationship management (CRM) सिस्टम से रात्रि load ने बस उसका शहर और क्षेत्र अधिलेखित कर दिया। अब उसकी सभी ख़रीदारियाँ, Denver में बिताए आठ महीनों सहित, Central के अंतर्गत दिखती हैं। हर बार जब कोई ग्राहक दूर जाता है तो West क्षेत्र के पिछले वर्ष के आँकड़े गिरते हैं, और Central के बढ़ते हैं। पिछले वर्ष के आँकड़े इस पर निर्भर बदलते हैं कि आप रिपोर्ट कब चलाते हैं, और कोई भी board बैठक में प्रस्तुत संख्याओं को पुनः उत्पन्न नहीं कर सकता।

विपरीत ग़लती उतनी ही वास्तविक है। जब एक ग्राहक अपने email में एक टंकण त्रुटि ठीक करती है, तो कोई उसके इतिहास का एक नया version नहीं चाहता; यह हमेशा वही email वाली वही ग्राहक थी। और जब marketing “Gold” loyalty tier का नाम “Premier” करता है, तो वे शायद चाहते हैं कि सारा इतिहास नया नाम दिखाए।

इसलिए प्रश्न यह नहीं कि इतिहास रखें या नहीं, बल्कि यह कि कौन से बदलाव ऐतिहासिक रूप से मायने रखते हैं, और कैसे।

## संदर्भ और प्रभावी कारक

- **तथ्य अपरिवर्तनीय हैं, वर्णन नहीं।** एक बिक्री एक समय पर हुई; ग्राहक के गुण उसके बाद कई बार बदल सकते हैं।
- **अलग गुणों को अलग व्यवहार चाहिए।** सुधार, नाम बदलाव, और वास्तविक-दुनिया बदलाव सभी स्रोत से एक ही “मान अलग है” संकेत के रूप में आते हैं।
- **रिपोर्टें पुनः उत्पन्न करने योग्य होनी चाहिए।** finance और प्रबंधन को पिछले वर्ष की संख्याएँ स्थिर रहनी चाहिए।
- **कुछ प्रश्न आज का दृश्य चाहते हैं।** “ग्राहकों के वर्तमान क्षेत्र द्वारा बिक्री” भी एक वैध प्रश्न है।
- **joins सरल रहने चाहिए।** एक [स्टार स्कीमा](../स्टार-स्कीमा/) का बिंदु यह है कि विश्लेषक तथ्यों को एक key पर dimensions से जोड़ते हैं।
- **dimension आकार मायने रखता है।** बार-बार बदलने वाले एक गुण पर इतिहास ट्रैक करना एक बड़े dimension में पंक्तियों को कई गुना कर सकता है।

## समाधान

एक entity के लिए व्यवसाय के पहचानकर्ता (प्राकृतिक key, जैसे एक CRM ग्राहक ID) को उसके एक version के लिए warehouse के पहचानकर्ता (एक [surrogate key](https://en.wikipedia.org/wiki/Surrogate_key), आमतौर पर एक integer) से अलग करें। तथ्य उस version की surrogate key संदर्भित करते हैं जो तथ्य होने के समय वर्तमान था। फिर हर गुण के लिए एक बदलाव-संभालने का प्रकार चुनें:

- **Type 0, मूल रखें।** पहले load के बाद मान कभी नहीं बदलता, उदाहरण के लिए मूल credit score या पहली ख़रीद की तारीख़।
- **Type 1, अधिलेखित करें।** entity के हर version में मान बदलें। इतिहास नए मान के साथ पुनः कथित होता है। सुधारों और उन गुणों के लिए उपयोग करें जिनका कोई ऐतिहासिक विश्लेषण नहीं करता।
- **Type 2, नई पंक्ति जोड़ें।** वर्तमान पंक्ति को समाप्त करें (उसकी अंत तारीख़ सेट करें और उसका current flag साफ़ करें) और एक नई surrogate key, नए मानों, और एक प्रभावी तारीख़ के साथ एक नई पंक्ति डालें। पुराने तथ्य पुरानी पंक्ति की ओर इंगित करते रहते हैं; नए तथ्य नई की ओर।
- **Type 3, नया गुण जोड़ें।** वर्तमान मान के बगल में एक “पिछला मान” column रखें, उदाहरण के लिए `current_region` और `previous_region`। ठीक एक स्तर की “पहले और बाद” तुलना का समर्थन करता है, आमतौर पर एक नियोजित पुनर्गठन के आसपास।
- **Type 4, mini-dimension।** तेज़ी से बदलने वाले गुणों, जैसे आयु band या आय band, को एक अलग छोटे dimension में ले जाएँ, ताकि मुख्य dimension विस्फोटित न हो।
- **Type 6, संकर।** 1, 2, और 3 को जोड़ें: Type 2 पंक्तियाँ, साथ में हर पंक्ति पर एक Type 1 “वर्तमान मान” column, ताकि आप एक join के साथ ऐतिहासिक या वर्तमान क्षेत्र किसी के भी द्वारा रिपोर्ट कर सकें।

Kimball का बाद का लेखन Types 5 और 7 भी नामित करता है, जो एक mini-dimension या एक दोहरे join पथ को दूसरे प्रकारों के साथ जोड़ते हैं।

प्रतिभागी हैं:

- **स्रोत सिस्टम**: हर entity की वर्तमान स्थिति देता है, आमतौर पर एक पूर्ण extract के रूप में या [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से बदलाव records के रूप में।
- **Dimension table**: surrogate key द्वारा keyed पंक्तियाँ, प्राकृतिक key, गुणों, `valid_from`, `valid_to`, और `is_current` के साथ।
- **Dimension loader**: आने वाले records की वर्तमान पंक्तियों से तुलना करता है और प्रति गुण चुना प्रकार लागू करता है।
- **Fact loader**: वह surrogate key खोजता है जिसकी वैधता तथ्य की इवेंट तारीख़ को कवर करती है।

एक परिचालन [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) की तुलना में, जिसे डेटाबेस transaction time का उपयोग करके बनाए रखता है, एक Type 2 dimension load प्रक्रिया द्वारा बनाए रखा जाता है और उसकी प्रभावी तारीख़ें उससे आती हैं जो load तय करे, अक्सर load तारीख़ या स्रोत से एक व्यावसायिक प्रभावी तारीख़। यह आमतौर पर एक समयरेखा दर्ज करता है। अगर आपको भेद करना है कि एक बदलाव कब सत्य था और warehouse ने उसे कब जाना, तो वह [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) है।

## संरचना

```mermaid
erDiagram
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_CUSTOMER {
        int customer_key PK "surrogate"
        string customer_id "natural key"
        string email "Type 1"
        string city "Type 2"
        string region "Type 2"
        string current_region "Type 1 on all rows (Type 6)"
        date valid_from
        date valid_to
        boolean is_current
    }
    FACT_SALES {
        int date_key
        int customer_key FK
        int product_key
        int amount_cents
    }
```

हर ग्राहक की कई dimension पंक्तियाँ हो सकती हैं, प्रति version एक, सभी प्राकृतिक key साझा करती हुई। हर बिक्री ठीक एक version संदर्भित करती है। बिक्री को `region` द्वारा समूहित करना ऐतिहासिक दृश्य देता है (बिक्री के समय ग्राहक कहाँ था); `current_region` द्वारा समूहित करना आज का दृश्य देता है, fact table में किसी बदलाव के बिना।

## उदाहरण

यह TypeScript dimension loader एक रात्रि extract, transform, और load ([ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load)) job में चलता है। शहर और क्षेत्र Type 2 हैं, नाम और email Type 1 हैं, और `currentRegion` Type 6 overlay है। in-memory भंडार उदाहरण को आत्मनिर्भर रखता है; production में वही तर्क एक SQL `MERGE` या एक dbt snapshot बनता है।

```typescript
type IsoDate = string; // "YYYY-MM-DD"
const OPEN_END: IsoDate = "9999-12-31";

interface CustomerSource {
  customerId: string;
  name: string;
  email: string;
  city: string;
  region: string;
}

interface CustomerDimRow extends CustomerSource {
  customerKey: number;
  currentRegion: string;
  validFrom: IsoDate;
  validTo: IsoDate;
  isCurrent: boolean;
}

const TYPE_2_ATTRIBUTES = ["city", "region"] as const;
const TYPE_1_ATTRIBUTES = ["name", "email"] as const;

export class CustomerDimension {
  private rows: CustomerDimRow[] = [];
  private nextKey = 1;

  /** Apply one day's extract. Returns counts for the load audit log. */
  load(extract: CustomerSource[], loadDate: IsoDate): { inserted: number; versioned: number; overwritten: number } {
    let inserted = 0, versioned = 0, overwritten = 0;

    for (const incoming of extract) {
      const current = this.rows.find((r) => r.customerId === incoming.customerId && r.isCurrent);

      if (!current) {
        this.insertVersion(incoming, loadDate);
        inserted++;
        continue;
      }

      const type2Changed = TYPE_2_ATTRIBUTES.some((a) => current[a] !== incoming[a]);
      const type1Changed = TYPE_1_ATTRIBUTES.some((a) => current[a] !== incoming[a]);

      if (type1Changed) {
        // Type 1: correct every version of this customer.
        for (const row of this.versionsOf(incoming.customerId)) {
          for (const a of TYPE_1_ATTRIBUTES) row[a] = incoming[a];
        }
        overwritten++;
      }

      if (type2Changed) {
        current.validTo = loadDate;
        current.isCurrent = false;
        this.insertVersion(incoming, loadDate);
        // Type 6 overlay: every version learns the latest region.
        for (const row of this.versionsOf(incoming.customerId)) row.currentRegion = incoming.region;
        versioned++;
      }
    }
    return { inserted, versioned, overwritten };
  }

  /** Surrogate key for the version in effect on the fact's date. */
  keyFor(customerId: string, eventDate: IsoDate): number {
    const row = this.rows.find(
      (r) => r.customerId === customerId && r.validFrom <= eventDate && eventDate < r.validTo,
    );
    if (!row) throw new Error(`No customer version for ${customerId} on ${eventDate}`);
    return row.customerKey;
  }

  byKey(customerKey: number): CustomerDimRow | undefined {
    return this.rows.find((r) => r.customerKey === customerKey);
  }

  private versionsOf(customerId: string): CustomerDimRow[] {
    return this.rows.filter((r) => r.customerId === customerId);
  }

  private insertVersion(source: CustomerSource, from: IsoDate): void {
    this.rows.push({
      ...source,
      customerKey: this.nextKey++,
      currentRegion: source.region,
      validFrom: from,
      validTo: OPEN_END,
      isCurrent: true,
    });
  }
}
```

fact loader इवेंट तारीख़ द्वारा surrogate keys हल करता है, और रिपोर्टें फिर ऐतिहासिक या वर्तमान दृश्य चुन सकती हैं।

```typescript
interface SaleFact { customerKey: number; saleDate: IsoDate; amountCents: number }

const customers = new CustomerDimension();
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana@example.com", city: "Denver", region: "West" }],
  "2025-01-01",
);
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana.ruiz@example.com", city: "Chicago", region: "Central" }],
  "2025-07-15",
);

const sales: SaleFact[] = [
  { saleDate: "2025-03-02", amountCents: 12_000 },
  { saleDate: "2025-09-18", amountCents: 8_500 },
].map((s) => ({ ...s, customerKey: customers.keyFor("C-8812", s.saleDate) }));

function totalsBy(view: "region" | "currentRegion"): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const region = customers.byKey(sale.customerKey)![view];
    totals.set(region, (totals.get(region) ?? 0) + sale.amountCents);
  }
  return totals;
}

console.log(totalsBy("region"));        // Map { "West" => 12000, "Central" => 8500 }
console.log(totalsBy("currentRegion")); // Map { "Central" => 20500 }
console.log(customers.byKey(1)?.email); // "ana.ruiz@example.com": Type 1 corrected history too
```

मार्च की बिक्री हमेशा के लिए West क्षेत्र में रहती है, इसलिए पिछले वर्ष की क्षेत्रीय रिपोर्ट स्थिर है। email बदलाव ने एक नया version नहीं बनाया; इसने बस दोनों पंक्तियों को सुधारा। और Type 6 column उसी fact table को दूसरे मॉडल के बिना “हमारे ग्राहक अब कहाँ हैं?” का उत्तर देने देता है।

## कब उपयोग करें

- विश्लेषक तथ्यों को उन वर्णनात्मक गुणों द्वारा काटते हैं जो समय के साथ बदलते हैं, और ऐतिहासिक संदर्भ उत्तर बदलता है।
- स्रोत सिस्टम के आगे बढ़ने के बाद रिपोर्टें पुनः उत्पन्न करने योग्य होनी चाहिए।
- आप एक [स्टार स्कीमा](../स्टार-स्कीमा/) या समान dimensional मॉडल बना रहे हैं और dimension पंक्तियों को version करने का एक मानक, व्यापक रूप से समझा तरीक़ा चाहिए।
- स्रोत सिस्टम केवल वर्तमान स्थिति रखते हैं, इसलिए warehouse एकमात्र जगह है जहाँ इतिहास रह सकता है।
- आपको उन्हीं तथ्यों से “जैसा था” और “जैसा अब है” दोनों समूहन चाहिए (Type 6)।

## कब उपयोग न करें

- कोई भी गुण का ऐतिहासिक विश्लेषण नहीं करता। Type 1 अधिलेखन सरल है और dimension को छोटा रखता है।
- गुण बहुत बार बदलता है, जैसे एक चालू खाता शेष या एक web session का पृष्ठ। वह एक तथ्य या एक mini-dimension (Type 4) है, Type 2 गुण नहीं।
- परिचालन applications को transactions, audits, या विवादों के लिए इतिहास चाहिए। इसके बजाय परिचालन डेटाबेस में एक [टेम्पोरल टेबल](../टेम्पोरल-टेबल/) या [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/) उपयोग करें।
- आपको इतिहास के सुधारों को वास्तविक बदलावों से अलग दर्ज करना है, “जैसा ज्ञात था” रिपोर्टिंग के साथ। अकेला Type 2 वह व्यक्त नहीं कर सकता; एक bitemporal मॉडल कर सकता है।
- आपकी कच्ची integration परत को किसी भी व्यावसायिक नियम लागू होने से पहले auditing के लिए हर स्रोत बदलाव संरक्षित करना होगा। एक [डेटा वॉल्ट](../डेटा-वॉल्ट/) satellite या एक कच्चा बदलाव log बेहतर फिट है, ऊपर बने SCDs के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तथ्य उस संदर्भ में रिपोर्ट होते हैं जो उनके होने के समय सत्य था | Type 2 dimensions हर ट्रैक किए बदलाव के साथ बढ़ते हैं |
| ऐतिहासिक रिपोर्टें स्थिर और पुनः उत्पन्न करने योग्य रहती हैं | fact loads को एक सरल key मिलान के बजाय एक तारीख़-सीमित lookup चाहिए |
| joins सरल रहते हैं: प्रति तथ्य एक surrogate key | अलग entities गिनने के लिए प्राकृतिक key चाहिए, surrogate नहीं |
| प्रति-गुण चुनाव व्यावसायिक अर्थ से मेल खाता है | प्रकार ग़लत चुनना चुपचाप इतिहास पुनः कथित करता है या table फुलाता है |
| मुख्यधारा उपकरणों द्वारा समर्थित प्रसिद्ध तकनीक | देर से आने वाले तथ्य और पिछली तारीख़ के बदलाव प्रभावी तारीख़ों को जटिल बनाते हैं |

केंद्रीय तनाव ऐतिहासिक सटीकता और सरलता के बीच है। आप जो हर Type 2 गुण जोड़ते हैं वह किसी रिपोर्ट को अधिक सच्चा और हर query को थोड़ा कठिन बनाता है: गिनतियों को प्राकृतिक key उपयोग करनी होगी, joins को current flags समझने होंगे, और dimension बढ़ता है। रिपोर्टें पढ़ने वाले व्यावसायिक स्वामियों के साथ प्रति गुण प्रकार तय करें, उन निर्णयों को लिखें, और उन गुणों पर इतिहास ट्रैक करने का विरोध करें जिनके बारे में किसी ने नहीं पूछा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक बदलाव hash उपयोग करें।** हर पंक्ति पर संग्रहीत, Type 2 गुणों के एक hash की तुलना करना बड़े loads में columns की एक-एक करके तुलना से तेज़ और कम त्रुटि-प्रवण है।
- **प्रभावी तारीख़ें जान-बूझकर चुनें।** load तारीख़ सरल है लेकिन वास्तविक बदलाव और load के बीच हुए तथ्यों को ग़लत ठहरा सकती है। जब मौजूद हो तो स्रोत से एक व्यावसायिक प्रभावी तारीख़ को प्राथमिकता दें।
- **देर से आने वाले तथ्य संभालें।** वर्तमान version से पहले दिनांकित एक तथ्य को अपनी इवेंट तारीख़ पर वैध version खोजना होगा, यही कारण है कि lookups `is_current` के बजाय तारीख़ सीमाएँ उपयोग करते हैं।
- **देर से आने वाले dimension सदस्य संभालें।** अगर एक तथ्य ऐसे ग्राहक के लिए आता है जिसे dimension ने नहीं देखा, तो एक “अनुमानित” placeholder पंक्ति डालें और विवरण आने पर उसे जगह पर अपडेट करें।
- **दोनों अंत परंपराएँ संगत रखें।** range joins सरल रखने के लिए अर्ध-खुली सीमाएँ (`valid_from <= d < valid_to`) और एक निश्चित दूर-भविष्य अंत तारीख़ उपयोग करें, कभी `NULL` नहीं।
- **प्राकृतिक key से गिनें।** “2025 में कितने ग्राहकों ने ख़रीदा” को अलग `customer_id` गिनना होगा, `customer_key` नहीं।
- **उपकरणों को plumbing करने दें।** कई transformation उपकरण Type 2 सीधे लागू करते हैं, जो हाथ से लिखे merge तर्क को घटाता है।

## ज्ञात उपयोग

- डीबीटी के snapshots परिवर्तनशील स्रोत tables पर Type 2 इतिहास लागू करते हैं, स्वचालित रूप से वैधता columns जोड़ते हुए।
- एसक्यूएल Server Integration Services (SSIS) ने लंबे समय से एक Slowly Changing Dimension transformation दिया है।
- माइक्रोसॉफ़्ट का star schemas पर Power BI मार्गदर्शन Type 1 और Type 2 slowly changing dimensions पर चर्चा करता है।
- खुदरा, बैंकिंग, बीमा, और स्वास्थ्य सेवा में Kimball-शैली warehouses नियमित रूप से Type 2 ग्राहक, उत्पाद, और प्रदाता dimensions उपयोग करते हैं।

## संबंधित पैटर्न

- [स्टार स्कीमा](../स्टार-स्कीमा/): वह dimensional मॉडल जिसके dimensions को SCD तकनीकें बनाए रखती हैं।
- [स्नोफ़्लेक स्कीमा](../स्नोफ़्लेक-स्कीमा/): सामान्यीकृत dimensions, जहाँ versioning को कई tables में समन्वित करना होगा।
- [टेम्पोरल टेबल](../टेम्पोरल-टेबल/): transaction time द्वारा परिचालन, डेटाबेस-अनुरक्षित इतिहास, load-अनुरक्षित प्रभावी तारीख़ों के बजाय।
- [बाइटेम्पोरल डेटा](../बाइटेम्पोरल-डेटा/): दो समयरेखाएँ, जब सुधारों को वास्तविक बदलावों से अलग करना हो।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): स्रोत बदलावों की एक सटीक feed जो Type 2 प्रभावी तारीख़ों को अधिक सटीक बनाती है।
- [डेटा वॉल्ट](../डेटा-वॉल्ट/): satellites में कच्चा, insert-only इतिहास रखता है, जिससे SCD dimensions अक्सर निकाले जाते हैं।
- [डेटा लेकहाउस](../डेटा-लेकहाउस/): dimensional मॉडलों और उनके इतिहास के लिए एक सामान्य आधुनिक घर।

## संदर्भ और आगे पढ़ने के लिए

- Ralph Kimball और Margy Ross, *The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*, तीसरा संस्करण, Wiley, 2013। SCD Types 0 से 7 के लिए मानक संदर्भ। <https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Ralph Kimball, “Slowly Changing Dimensions”, Kimball Group, 2008। <https://www.kimballgroup.com/2008/08/slowly-changing-dimensions/>
- Kimball Group, “Type 2: Add New Row”, Kimball Dimensional Modeling Techniques। <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/>
- Kimball Group, “Dimensional Modeling Techniques”। <https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- dbt दस्तावेज़ीकरण, “Snapshots”। <https://docs.getdbt.com/docs/build/snapshots>
- Microsoft, “Understand star schema and the importance for Power BI”। <https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia, “Slowly changing dimension”। <https://en.wikipedia.org/wiki/Slowly_changing_dimension>
