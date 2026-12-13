---
title: टाइप ऑब्जेक्ट
slug: टाइप-ऑब्जेक्ट
category: object-oriented-design
kind: pattern
summary: किसी चीज़ के प्रकारों को सबक्लास के बजाय एक “टाइप” क्लास के इंस्टेंस के रूप में मॉडल करें, ताकि नए प्रकार कोड लिखे या डिप्लॉय किए बिना रन टाइम पर डेटा के रूप में परिभाषित किए जा सकें।
aliases:
  - आइटम डिस्क्रिप्टर
  - मेटाऑब्जेक्ट
  - Item Descriptor
  - Metaobject
tags:
  - data-driven
  - modeling
  - extensibility
  - runtime-configuration
related:
  - फ़्लाईवेट
  - प्रोटोटाइप
  - स्ट्रैटेजी
  - एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल
  - टाइप-कोड-को-सबक्लास-से-बदलें
  - मेटाडेटा-मैपिंग
  - रूल्स-इंजन
  - इनहेरिटेंस-के-बजाय-कंपोज़िशन
---
# टाइप ऑब्जेक्ट

## सारांश

टाइप ऑब्जेक्ट सबक्लास के एक पदानुक्रम को दो क्लासों से बदल देता है: एक स्वयं चीज़ों के लिए और एक उनके प्रकारों के लिए। हर चीज़ अपने टाइप ऑब्जेक्ट का एक रेफ़रेंस रखती है, जो उस प्रकार की हर चीज़ द्वारा साझा डेटा और व्यवहार रखता है। चूँकि प्रकार अब ऑब्जेक्ट हैं, आप उन्हें किसी डेटाबेस या फ़ाइल से लोड कर सकते हैं और बिना कोड बदलाव या डिप्लॉय के एक नया प्रकार जोड़ सकते हैं।

## अन्य नाम

आइटम डिस्क्रिप्टर (Item Descriptor), और ढीले रूप से मेटाऑब्जेक्ट (Metaobject)। इस पैटर्न को Ralph Johnson और Bobby Woolf ने *Pattern Languages of Program Design 3* में लिखा; Robert Nystrom की *Game Programming Patterns* ने इसे गेम डेवलपमेंट के लिए लोकप्रिय बनाया, जहाँ एक “breed” ऑब्जेक्ट परिभाषित करता है कि उस नस्ल के हर राक्षस में क्या साझा है।

## उद्देश्य

किसी एप्लिकेशन को हर श्रेणी को एक टाइप क्लास के इंस्टेंस के रूप में दर्शाकर रन टाइम पर ऑब्जेक्ट की नई श्रेणियाँ बनाने देना, और हर ऑब्जेक्ट से अपनी श्रेणी-व्यापी प्रॉपर्टी और व्यवहार उसके टाइप को डेलिगेट करवाना।

## समस्या

आपकी ऑनलाइन दुकान तीन प्रोडक्ट प्रकारों से शुरू हुई, इसलिए डेवलपर ने उन्हें क्लासों के रूप में मॉडल किया:

```typescript
abstract class Product { abstract taxCode(): string; abstract returnWindowDays(): number }
class Book extends Product { /* taxCode "BOOK", 30 days, needs ISBN */ }
class Electronics extends Product { /* taxCode "GENERAL", 15 days, needs warranty months */ }
class Grocery extends Product { /* taxCode "FOOD", no returns, needs expiry date */ }
```

फिर मर्चेंडाइज़िंग ने वाइन चाही (आयु सत्यापन, एक अलग टैक्स कोड, कोई वापसी नहीं), फिर गिफ़्ट कार्ड (कोई शिपिंग नहीं, ख़रीद पर कोई टैक्स नहीं), फिर फ़र्नीचर (फ़्रेट शिपिंग वर्ग, 60-दिन की वापसी, असेंबली विकल्प), फिर छोटी वारंटी वाला “इलेक्ट्रॉनिक्स, नवीनीकृत”। हर नया प्रकार एक नया सबक्लास, एक कोड रिव्यू, एक रिलीज़ और एक समन्वित कैटलॉग माइग्रेशन है। मर्चेंडाइज़िंग टीम की एक स्प्रेडशीट में चालीस और श्रेणियाँ हैं। इस बीच, सबक्लास लगभग पूरी तरह *डेटा* में अलग हैं (एक टैक्स कोड, एक वापसी अवधि, आवश्यक एट्रिब्यूट की एक सूची, एक शिपिंग वर्ग), और व्यवहार में जो थोड़े अंतर हैं वे अलग पैरामीटर के साथ उन्हीं नियमों के रूप हैं।

क्लास पदानुक्रम एक ऐसी कॉन्फ़िगरेशन फ़ाइल बन गया है जिसे केवल डेवलपर संपादित कर सकते हैं।

## संदर्भ और प्रभावी कारक

- **प्रकारों की संख्या बड़ी है और बढ़ती है।** नए प्रकार रिलीज़ की समय-सारणी पर नहीं, बिज़नेस की समय-सारणी पर आते हैं।
- **प्रकार अधिकतर डेटा में अलग हैं।** टैक्स कोड, सीमाएँ, अवधियाँ, आवश्यक फ़ील्ड और प्रदर्शन सेटिंग बदलती हैं; उनका उपयोग करने वाले एल्गोरिद्म नहीं।
- **गैर-डेवलपर प्रकारों के मालिक हैं।** मर्चेंडाइज़र, गेम डिज़ाइनर या ऑपरेशंस स्टाफ़ को उन्हें जोड़ने और समायोजित करने में सक्षम होना चाहिए।
- **कई इंस्टेंस हर प्रकार को साझा करते हैं।** हज़ारों प्रोडक्ट “Books” हैं; साझा डेटा को एक बार संग्रहीत करना जगह बचाता है और उसे सुसंगत रखता है।
- **कंपाइलर एक सुरक्षा जाल है जिसे आप छोड़ देंगे।** सबक्लास को टाइप जाँच मिलती है; डेटा-परिभाषित प्रकारों को रन टाइम पर सत्यापित करना पड़ता है।
- **कुछ प्रकार वास्तव में अलग व्यवहार करते हैं।** एक डेटा मॉडल केवल वही व्यवहार व्यक्त कर सकता है जिसका आपने कॉन्फ़िगर योग्य पैरामीटर के रूप में अनुमान लगाया था।

## समाधान

अवधारणा को दो क्लासों में बाँटें:

- **टाइप ऑब्जेक्ट क्लास** (`ProductType`, `Breed`, `AccountType`): हर इंस्टेंस एक प्रकार को दर्शाता है और उसके सदस्यों द्वारा साझा सब कुछ रखता है, जैसे टैक्स कोड, वापसी नीति और एट्रिब्यूट स्कीमा। यह अक्सर अपने इंस्टेंस के लिए एक फ़ैक्टरी का काम भी करता है।
- **टाइप्ड ऑब्जेक्ट क्लास** (`Product`, `Monster`, `Account`): हर इंस्टेंस एक चीज़ को दर्शाता है और अपने टाइप ऑब्जेक्ट का एक रेफ़रेंस और अपना हर-इंस्टेंस डेटा रखता है।

टाइप्ड ऑब्जेक्ट टाइप-स्तर के प्रश्नों को अपने टाइप को डेलिगेट करते हैं: `product.returnWindowDays()` `this.type.returnWindowDays` लौटाता है। नए प्रकार नए टाइप ऑब्जेक्ट बनाकर बनाए जाते हैं, आमतौर पर किसी डेटाबेस की पंक्तियों या किसी JSON फ़ाइल की प्रविष्टियों से।

दो आम विस्तार इस पैटर्न को व्यावहारिक बनाते हैं। पहला, **टाइप इनहेरिटेंस**: एक टाइप ऑब्जेक्ट का एक पैरेंट टाइप हो सकता है और वह कोई भी वैल्यू विरासत में ले सकता है जिसे वह ओवरराइड नहीं करता, इसलिए “Refurbished Electronics” केवल वही बताता है जो “Electronics” से अलग है। दूसरा, **व्यवहार चयन**: जहाँ प्रकारों को वास्तव में अलग व्यवहार चाहिए, वहाँ टाइप ऑब्जेक्ट एक कुंजी रखता है जो एक [स्ट्रैटेजी](../स्ट्रैटेजी/) चुनती है, ताकि डेटा उन व्यवहारों में से चुन सके जो कोड देता है।

यह वर्गीकरण पर लागू [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/) है। “एक Book एक Product *है*” कहने के बजाय, आप कहते हैं “इस प्रोडक्ट के *पास* एक टाइप है, और उसका टाइप Book है”।

## संरचना

```mermaid
classDiagram
    class ProductType {
        +id: string
        +name: string
        +parent: ProductType
        +taxCode: string
        +returnWindowDays: number
        +attributes: AttributeSpec[]
        +createProduct(sku, attrs) Product
    }
    class Product {
        +sku: string
        +type: ProductType
        +attributes: Record
        +returnWindowDays() number
    }
    class ProductTypeCatalog {
        +load(rows)
        +get(id) ProductType
    }
    Product --> ProductType : type
    ProductType --> ProductType : parent
    ProductTypeCatalog o-- ProductType : owns
```

एक `ProductTypeCatalog` भंडारण से टाइप परिभाषाएँ लोड करता है और हर एक को उसके पैरेंट से जोड़ता है। एक `ProductType` अपनी स्कीमा के विरुद्ध एट्रिब्यूट सत्यापित करने के बाद `Product` इंस्टेंस बनाता है। हर `Product` टाइप-स्तर के प्रश्नों का उत्तर अपने टाइप से पूछकर देता है, जो अपनी कोई वैल्यू न होने पर अपने पैरेंट तक ऊपर जाता है।

## उदाहरण

टाइप परिभाषाएँ डेटा के रूप में आती हैं। प्रोडक्शन में वे एक टेबल से आएँगी जिसे मर्चेंडाइज़र एक एडमिन स्क्रीन के ज़रिए संपादित करते हैं।

```typescript
type AttributeKind = "string" | "number" | "date";

interface AttributeSpec { name: string; kind: AttributeKind; required: boolean }

interface ProductTypeRow {
  id: string;
  name: string;
  parentId?: string;
  taxCode?: string;
  returnWindowDays?: number;
  shippingClass?: "parcel" | "freight" | "digital";
  ageRestricted?: boolean;
  attributes?: AttributeSpec[];
}

const rows: ProductTypeRow[] = [
  { id: "physical", name: "Physical goods", taxCode: "GENERAL", returnWindowDays: 30, shippingClass: "parcel", ageRestricted: false, attributes: [] },
  { id: "electronics", name: "Electronics", parentId: "physical", returnWindowDays: 15,
    attributes: [{ name: "warrantyMonths", kind: "number", required: true }] },
  { id: "electronics-refurb", name: "Refurbished electronics", parentId: "electronics",
    attributes: [{ name: "conditionGrade", kind: "string", required: true }] },
  { id: "wine", name: "Wine", parentId: "physical", taxCode: "ALCOHOL", returnWindowDays: 0, ageRestricted: true,
    attributes: [{ name: "vintage", kind: "number", required: false }] },
  { id: "gift-card", name: "Gift card", taxCode: "EXEMPT", returnWindowDays: 0, shippingClass: "digital", ageRestricted: false },
];
```

टाइप ऑब्जेक्ट अपने पैरेंट के ज़रिए विरासत में मिली वैल्यू हल करता है, एट्रिब्यूट सत्यापित करता है, और अपने प्रकार के प्रोडक्ट के लिए फ़ैक्टरी का काम करता है:

```typescript
type Attrs = Record<string, string | number>;

export class ProductType {
  constructor(private readonly row: ProductTypeRow, readonly parent?: ProductType) {}

  get id() { return this.row.id; }
  get name() { return this.row.name; }

  #inherit<K extends keyof ProductTypeRow>(key: K): NonNullable<ProductTypeRow[K]> {
    const own = this.row[key];
    if (own !== undefined) return own as NonNullable<ProductTypeRow[K]>;
    if (this.parent) return this.parent.#inherit(key);
    throw new Error(`Product type ${this.id} has no ${String(key)}`);
  }

  get taxCode() { return this.#inherit("taxCode"); }
  get returnWindowDays() { return this.#inherit("returnWindowDays"); }
  get shippingClass() { return this.#inherit("shippingClass"); }
  get ageRestricted() { return this.#inherit("ageRestricted"); }

  // Attribute specs accumulate down the hierarchy.
  get attributes(): AttributeSpec[] {
    return [...(this.parent?.attributes ?? []), ...(this.row.attributes ?? [])];
  }

  isA(ancestorId: string): boolean {
    return this.id === ancestorId || (this.parent?.isA(ancestorId) ?? false);
  }

  createProduct(sku: string, title: string, priceCents: number, attrs: Attrs): Product {
    for (const spec of this.attributes) {
      const value = attrs[spec.name];
      if (value === undefined) {
        if (spec.required) throw new Error(`${this.name} requires attribute "${spec.name}"`);
        continue;
      }
      const ok = spec.kind === "number" ? typeof value === "number" : typeof value === "string";
      if (!ok) throw new Error(`Attribute "${spec.name}" must be a ${spec.kind}`);
    }
    return new Product(sku, title, priceCents, this, attrs);
  }
}

export class Product {
  constructor(
    readonly sku: string,
    readonly title: string,
    readonly priceCents: number,
    readonly type: ProductType,
    readonly attributes: Readonly<Attrs>,
  ) {}

  canReturn(daysSincePurchase: number): boolean {
    return daysSincePurchase <= this.type.returnWindowDays;
  }

  needsAgeCheck(): boolean {
    return this.type.ageRestricted;
  }
}
```

एक कैटलॉग टाइप को एक बार बनाता है और पैरेंट जोड़ता है, चक्रों और अज्ञात पैरेंट को चेकआउट के बजाय लोड के समय अस्वीकार करते हुए:

```typescript
export class ProductTypeCatalog {
  readonly #types = new Map<string, ProductType>();

  constructor(rows: readonly ProductTypeRow[]) {
    const byId = new Map(rows.map((r) => [r.id, r]));
    const build = (id: string, seen: Set<string>): ProductType => {
      const existing = this.#types.get(id);
      if (existing) return existing;
      const row = byId.get(id);
      if (!row) throw new Error(`Unknown product type ${id}`);
      if (seen.has(id)) throw new Error(`Cycle in product types at ${id}`);
      seen.add(id);
      const parent = row.parentId ? build(row.parentId, seen) : undefined;
      const type = new ProductType(row, parent);
      this.#types.set(id, type);
      return type;
    };
    for (const row of rows) build(row.id, new Set());
  }

  get(id: string): ProductType {
    const type = this.#types.get(id);
    if (!type) throw new Error(`Unknown product type ${id}`);
    return type;
  }
}

const catalog = new ProductTypeCatalog(rows);

const laptop = catalog.get("electronics-refurb").createProduct(
  "LAP-REF-0042", "14-inch laptop, refurbished", 54_900,
  { warrantyMonths: 6, conditionGrade: "A" },
);
console.log(laptop.type.taxCode);         // "GENERAL", inherited from physical
console.log(laptop.canReturn(20));        // false: 15-day window from electronics
console.log(laptop.type.isA("physical")); // true

const rioja = catalog.get("wine").createProduct("WINE-RIO-2019", "Rioja Reserva 2019", 2_400, { vintage: 2019 });
console.log(rioja.needsAgeCheck());       // true
```

फ़्रेट शिपिंग और 60-दिन की वापसी अवधि के साथ “Furniture” जोड़ना अब एक नई पंक्ति है, एक नई क्लास नहीं। जिसे अब भी कोड चाहिए वह एक वास्तव में नया *व्यवहार* है, उदाहरण के लिए एक फ़र्नीचर-विशिष्ट असेंबली शेड्यूलिंग चरण। उसके लिए, पंक्ति में एक वैकल्पिक `fulfillmentStrategy` कुंजी जोड़ें और उसे कोड में एक [स्ट्रैटेजी](../स्ट्रैटेजी/) से मैप करें, ताकि डेटा उन व्यवहारों में से चुने जिन्हें डेवलपर ने लिखा और टेस्ट किया।

## कब उपयोग करें

- आपके पास किसी चीज़ के कई प्रकार हैं और वे मुख्य रूप से डेटा में अलग हैं: सीमाएँ, दरें, अवधियाँ, फ़्लैग, आवश्यक फ़ील्ड।
- नए प्रकार कोड रिलीज़ के बिना, ऐसे लोगों द्वारा जोड़े या समायोजित किए जाने चाहिए जो डेवलपर नहीं हैं।
- प्रकार एक स्वाभाविक पदानुक्रम बनाते हैं जहाँ अधिकांश वैल्यू विरासत में मिलती हैं और कुछ ओवरराइड होती हैं।
- कई इंस्टेंस हर प्रकार को साझा करते हैं, और आप चाहते हैं कि वह साझा डेटा एक जगह संग्रहीत और बदला जाए।
- आप एक गेम, कैटलॉग, वर्कफ़्लो टूल, या बीमा या बैंकिंग प्रोडक्ट सिस्टम बना रहे हैं जहाँ डिज़ाइनर या विश्लेषक “प्रोडक्ट” या “breeds” कॉन्फ़िगर करते हैं।

## कब उपयोग न करें

- कुछ ही प्रकार हैं और वे शायद ही बदलते हैं। सबक्लास, या एक `switch` वाला डिस्क्रिमिनेटेड यूनियन, कंपाइल-समय जाँच बनाए रखते हैं और पढ़ने में आसान हैं; [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/) देखें।
- प्रकार मुख्य रूप से *व्यवहार* में अलग हैं, डेटा में नहीं। डेटा मनमाने नए एल्गोरिद्म व्यक्त नहीं कर सकता; आप अंततः एक इंटरप्रेटर बनाएँगे। सबक्लास या [स्ट्रैटेजी](../स्ट्रैटेजी/) का उपयोग करें, या अगर नियमों को वास्तव में कॉन्फ़िगर योग्य होना है, तो एक सोचा-समझा [रूल्स इंजन](../रूल्स-इंजन/)।
- हर प्रकार नहीं, बल्कि हर इंस्टेंस को मनमाने एट्रिब्यूट चाहिए। वह एक [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/) समस्या है, उसकी अपनी लागतों के साथ।
- आप एक कॉन्फ़िगर किए गए उदाहरण को कॉपी करके नए ऑब्जेक्ट चाहते हैं। वह [प्रोटोटाइप](../प्रोटोटाइप/) है, जो एक साझा टाइप को रेफ़र करने के बजाय एक इंस्टेंस को क्लोन करता है।
- लक्ष्य केवल कई छोटे ऑब्जेक्ट के बीच अपरिवर्तनीय स्टेट साझा करके मेमोरी बचाना है, उपयोगकर्ता-परिभाषित प्रकारों की किसी धारणा के बिना। वह [फ़्लाईवेट](../फ़्लाईवेट/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नए प्रकार डेटा हैं: कोई कोड बदलाव नहीं, कोई डिप्लॉय नहीं | कंपाइलर अब प्रकारों की जाँच नहीं करता; सत्यापन लोड समय और रन टाइम पर चला जाता है |
| गैर-डेवलपर प्रकार परिभाषित और समायोजित कर सकते हैं | कॉन्फ़िगर योग्य पैरामीटर से परे व्यवहार को अब भी कोड चाहिए, और सीमा अस्पष्ट हो सकती है |
| साझा डेटा एक बार संग्रहीत होता है और एक जगह बदलता है | हर अवधारणा के लिए दो ऑब्जेक्ट (टाइप और इंस्टेंस) मॉडल को पढ़ने में कम स्पष्ट बनाते हैं |
| क्लासों को रीफ़ैक्टर किए बिना टाइप पदानुक्रम का आकार बदला जा सकता है | खराब डेटा (एक चक्र, एक गायब वैल्यू) अगर सत्यापित न हो तो प्रोडक्शन तोड़ सकता है |
| क्लास विस्फोट के बिना सैकड़ों प्रकारों तक बढ़ता है | अगर हर व्यवहार कॉन्फ़िगर योग्य हो जाए तो एक आंतरिक प्लेटफ़ॉर्म में बढ़ने की प्रवृत्ति रखता है |

केंद्रीय तनाव प्रकार परिभाषित करने वाले लोगों के लिए लचीलेपन और कोड बनाए रखने वाले लोगों के लिए सुरक्षा के बीच है। प्रकारों को टाइप सिस्टम से निकालकर डेटा में ले जाना नियंत्रण व्यवसाय को सौंपता है और हर बदलाव से एक रिलीज़ हटा देता है, लेकिन यह कंपाइलर को भी लूप से हटा देता है और एक घरेलू प्रोग्रामिंग भाषा की ओर धीमे भटकाव को आमंत्रित करता है। सीमा स्पष्ट रूप से खींचें: डेटा वैल्यू चुनता है और नामित व्यवहारों में से चयन करता है; कोड परिभाषित करता है कि वे व्यवहार क्या हैं। जब लोग टाइप टेबल में शर्तें और लूप माँगने लगें, तो रुकें और फिर से विचार करें, क्योंकि वह रास्ता [इनर-प्लेटफ़ॉर्म इफ़ेक्ट](../इनर-प्लेटफ़ॉर्म-इफ़ेक्ट/) की ओर ले जाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **लोड के समय पूरे कैटलॉग को सत्यापित करें।** जाँचें कि पैरेंट मौजूद हैं, कोई चक्र नहीं हैं, आवश्यक विरासत में मिली वैल्यू हल होती हैं, और स्ट्रैटेजी कुंजियाँ ज्ञात कोड से मैप होती हैं। एक खराब कैटलॉग को चेकआउट तक पहुँचने से पहले अस्वीकार करें।
- **टाइप ऑब्जेक्ट को अपरिवर्तनीय बनाएँ।** उन्हें एक बार लोड करें, साझा करें, और परिभाषाएँ बदलने पर पूरे कैटलॉग को परमाणु रूप से फिर से लोड करें। इंस्टेंस द्वारा उपयोग के दौरान किसी टाइप को बदलना असंगत रीड पैदा करता है।
- **तय करें कि इनहेरिटेंस कैसे काम करता है।** Nystrom टाइप लोड होने पर विरासत में मिली वैल्यू को नीचे कॉपी करने बनाम हर पहुँच पर पैरेंट को डेलिगेट करने पर चर्चा करते हैं। नीचे कॉपी करना तेज़ और तर्क करने में सरल है; डेलिगेशन रीलोड के बिना पैरेंट संपादनों को दर्शाता है।
- **टाइप डेटा नहीं, टाइप रेफ़रेंस संग्रहीत करें।** हर प्रोडक्ट पंक्ति पर `typeId` संग्रहीत करें। हर प्रोडक्ट पर टैक्स कोड कॉपी करना पैटर्न को विफल करता है और बदलावों को असंगत बनाता है।
- **जब इतिहास मायने रखे तो टाइप परिभाषाओं का संस्करण रखें।** 30-दिन की वापसी नीति के तहत दिया गया ऑर्डर उस नीति को बनाए रखना चाहिए भले ही टाइप बाद में बदल जाए; प्रासंगिक वैल्यू का ऑर्डर पर स्नैपशॉट लें।
- **एक टाइप किया हुआ निकास रास्ता रखें।** जहाँ प्रकार वास्तव में अलग व्यवहार करते हैं, वहाँ व्यवहार को व्याख्या के लिए स्ट्रिंग के रूप में एनकोड करने के बजाय एक टाइप फ़ील्ड को कोड में रजिस्टर की गई एक [स्ट्रैटेजी](../स्ट्रैटेजी/) से मैप करें।
- **असली कैटलॉग डेटा से टेस्ट करें।** प्रोडक्शन परिभाषाओं की एक कॉपी के विरुद्ध निरंतर इंटीग्रेशन में अपना कैटलॉग सत्यापन चलाएँ ताकि खराब डेटा आगे बढ़ाए जाने से पहले पकड़ा जाए।

## ज्ञात उपयोग

- गेम इंजन और गेम आमतौर पर राक्षसों, आइटम और हथियारों को डेटा फ़ाइलों के रूप में परिभाषित करते हैं जिनकी प्रविष्टियाँ टाइप ऑब्जेक्ट हैं, जैसा Nystrom के “Type Object” अध्याय में वर्णित है।
- Jira जैसे इश्यू ट्रैकर एडमिनिस्ट्रेटर को इश्यू टाइप और उनके फ़ील्ड को कोड के बजाय कॉन्फ़िगरेशन के रूप में परिभाषित करने देते हैं।
- ई-कॉमर्स प्लेटफ़ॉर्म आमतौर पर प्रोडक्ट टाइप या प्रोडक्ट टेम्पलेट मॉडल करते हैं जो परिभाषित करते हैं कि किसी प्रोडक्ट में कौन-से एट्रिब्यूट होने चाहिए।
- Smalltalk और दूसरी रिफ़्लेक्टिव भाषाएँ क्लासों को स्वयं रन टाइम पर ऑब्जेक्ट बनाती हैं, जो उसी विचार का भाषा-स्तरीय रूप है; [मेटाक्लास](https://en.wikipedia.org/wiki/Metaclass) देखें।

## संबंधित पैटर्न

- [फ़्लाईवेट](../फ़्लाईवेट/): यह भी कई ऑब्जेक्ट के बीच डेटा साझा करता है; टाइप ऑब्जेक्ट का साझा डेटा एक फ़्लाईवेट की आंतरिक स्टेट जैसा है, लेकिन टाइप ऑब्जेक्ट रन टाइम पर प्रकार परिभाषित करने के बारे में है।
- [प्रोटोटाइप](../प्रोटोटाइप/): एक साझा टाइप को रेफ़र करने के बजाय एक कॉन्फ़िगर किए गए उदाहरण को क्लोन करके ऑब्जेक्ट बनाता है।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): एक डेटा-परिभाषित टाइप को कोड में लिखे व्यवहारों में से चुनने देने का सामान्य तरीका।
- [एंटिटी-एट्रिब्यूट-वैल्यू मॉडल](../एंटिटी-एट्रिब्यूट-वैल्यू-मॉडल/): मनमाने हर-इंस्टेंस एट्रिब्यूट को पंक्तियों के रूप में संग्रहीत करता है; अक्सर टाइप ऑब्जेक्ट के साथ यह परिभाषित करने के लिए उपयोग होता है कि हर टाइप को कौन-से एट्रिब्यूट चाहिए।
- [टाइप कोड को सबक्लास से बदलें](../टाइप-कोड-को-सबक्लास-से-बदलें/): उलटा क़दम, तब उपयुक्त जब प्रकार कम हों और व्यवहार में अलग हों।
- [मेटाडेटा मैपिंग](../मेटाडेटा-मैपिंग/): संरचना को कोड से डेटा में ले जाने का एक और तरीका।
- [रूल्स इंजन](../रूल्स-इंजन/): जहाँ आप पहुँचते हैं अगर टाइप को कॉन्फ़िगर योग्य वैल्यू के बजाय कॉन्फ़िगर योग्य लॉजिक ढोना पड़े।
- [इनहेरिटेंस के बजाय कंपोज़िशन](../इनहेरिटेंस-के-बजाय-कंपोज़िशन/): वह सिद्धांत जिसे टाइप ऑब्जेक्ट वर्गीकरण पर लागू करता है।

## संदर्भ और आगे पढ़ने के लिए

- Ralph Johnson और Bobby Woolf, “Type Object”, Robert C. Martin, Dirk Riehle और Frank Buschmann (संपादक), *Pattern Languages of Program Design 3*, Addison-Wesley, 1998 में। मूल पैटर्न विवरण।
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, “Type Object”। <https://gameprogrammingpatterns.com/type-object.html>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। पड़ोसी पैटर्न के लिए Flyweight, Prototype और Strategy देखें।
- Martin Fowler, *Analysis Patterns: Reusable Object Models*, Addison-Wesley, 1997। ज्ञान स्तर और परिचालन स्तर के बँटवारे पर चर्चा करती है, जो एक गहराई से संबंधित मॉडलिंग विचार है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। उलटी दिशा के लिए “Replace Type Code with Subclasses” देखें। <https://martinfowler.com/books/refactoring.html>
- Wikipedia, “Metaobject”। <https://en.wikipedia.org/wiki/Metaobject>
- Wikipedia, “Data-driven programming”। <https://en.wikipedia.org/wiki/Data-driven_programming>
