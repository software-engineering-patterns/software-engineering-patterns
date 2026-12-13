---
title: टॉलरेंट रीडर
slug: टॉलरेंट-रीडर
category: microservices
kind: pattern
summary: एक संदेश या response के केवल वे हिस्से पढ़ें जिनकी आपको वास्तव में ज़रूरत है, बाक़ी सब अनदेखा करें, और उसकी संरचना के बारे में यथासंभव कम धारणाएँ बनाएँ, ताकि प्रदाता आपको तोड़े बिना विकसित हो सके।
aliases:
  - टॉलरेंट रीडर
  - सहिष्णु पाठक
  - Tolerant Reader
tags:
  - api-evolution
  - integration
  - serialization
  - microservices
  - compatibility
related:
  - मज़बूती-का-सिद्धांत
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - डेटा-ट्रांसफ़र-ऑब्जेक्ट
  - api-वर्ज़निंग
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - एंटी-करप्शन-लेयर
  - पब्लिश्ड-लैंग्वेज
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
---
# टॉलरेंट रीडर

## सारांश

एक सहिष्णु पाठक एक सर्विस या संदेश का ऐसा उपभोक्ता है जो केवल वे fields निकालता है जिनकी उसे ज़रूरत है, अपरिचित fields को अनदेखा करता है, लापता वैकल्पिक डेटा को सहन करता है, और field क्रम या nesting गहराई जैसी आकस्मिक संरचना पर निर्भर होने से बचता है। तब प्रदाता हर उपभोक्ता के साथ एक release का समन्वय किए बिना fields जोड़ सकते हैं, enum मान जोड़ सकते हैं, और एक payload के असंबंधित हिस्सों को पुनर्गठित कर सकते हैं। सारी सहिष्णुता कोड के एक छोटे टुकड़े में रहती है, इसलिए उपभोक्ता का बाक़ी हिस्सा साफ़, typed objects के साथ काम करता है।

## उद्देश्य

एक उपभोक्ता को एक प्रदाता के interface के उन हिस्सों से अलग करें जिन्हें वह उपयोग नहीं करता, ताकि प्रदाता द्वारा दूसरे उपभोक्ताओं के लिए, या अपने कारणों से, किए बदलाव उसे न तोड़ें।

## समस्या

आपकी warehouse सर्विस catalog सर्विस से `ProductUpdated` इवेंट की सदस्यता लेती है। Warehouse को चार चीज़ों की परवाह है: SKU, वज़न, आयाम, और क्या item ख़तरनाक है। catalog इवेंट में चालीस fields हैं, क्योंकि marketing, search, और pricing सभी भी इसका उपभोग करते हैं।

warehouse टीम ने catalog के JSON Schema से TypeScript types उत्पन्न किए और हर आने वाले इवेंट को उस schema के विरुद्ध मान्य किया, जो कुछ भी ठीक-ठीक मेल न खाए उसे अस्वीकार करते हुए। यह कठोर लगा। फिर catalog टीम ने marketing साइट के लिए एक `sustainabilityRating` field जोड़ा। warehouse में schema validator, अज्ञात properties अस्वीकार करने के लिए कॉन्फ़िगर किया गया, हर इवेंट में विफल होने लगा। warehouse में products अपडेट होना बंद हो गए, और छह घंटे तक pick lists बासी वज़न के साथ गईं। एक सप्ताह बाद catalog टीम ने एक नया `category` मान, `"refurbished"`, जोड़ा, और category पर warehouse का संपूर्ण `switch` हर refurbished उत्पाद पर विफल हुआ, भले ही warehouse ने category को कभी किसी महत्वपूर्ण चीज़ के लिए उपयोग नहीं किया।

कोई भी बदलाव किसी उचित अर्थ में तोड़ने वाला बदलाव नहीं था। warehouse इसलिए टूटा क्योंकि उसने payload का जितना ज़रूरी था उससे कहीं अधिक पढ़ा, और उसके अपने लॉजिक की आवश्यकता से कहीं अधिक सख़्ती से पढ़ा। उस सख़्ती ने warehouse को catalog टीम के हर निर्णय से जोड़ा, दूसरे उपभोक्ताओं के लिए किए निर्णयों सहित।

## संदर्भ और प्रभावी कारक

- **प्रदाता कई उपभोक्ताओं की सेवा करते हैं।** हर उपभोक्ता interface के एक अलग उपसमूह का उपयोग करता है, और प्रदाता उन सबकी ज़रूरतें पूरी करने के लिए उसे बदलता है।
- **समन्वित releases महँगे हैं।** अगर हर जोड़ के लिए हर उपभोक्ता को पहले upgrade करना पड़े, तो स्वतंत्र तैनाती, microservices का एक मुख्य वादा, चला जाता है।
- **सख़्ती वास्तविक त्रुटियाँ पकड़ती है।** एक लापता आवश्यक field या एक विकृत राशि एक वास्तविक समस्या है जिसे आप पता लगाना चाहते हैं, ढकना नहीं।
- **उत्पन्न bindings सुविधाजनक हैं।** एक schema से कोड generation typing बचाता है, और यह आपको पूरे schema से बाँधता है।
- **चुपचाप ग़लत पढ़ना ख़तरनाक है।** सब कुछ सहन करना एक प्रदाता bug को आपके सिस्टम में दूषित डेटा में बदल सकता है।
- **अज्ञात मान आएँगे।** enums बढ़ते हैं। अगर आपका कोड “एक मान जो मैंने नहीं देखा” को दर्शा नहीं सकता, तो वह आने पर crash होगा।

## समाधान

उपभोक्ता का पढ़ने वाला कोड इस तरह लिखें कि वह payload के यथासंभव कम हिस्से पर निर्भर हो, और उस कोड को एक स्थान पर केंद्रित करें।

- **केवल वह पढ़ें जो आप उपयोग करते हैं।** वे विशिष्ट fields निकालें जिनकी आपके लॉजिक को ज़रूरत है। बाक़ी को बिना शिकायत अनदेखा करें, और उन fields को मान्य न करें जिन्हें आप कभी नहीं पढ़ते।
- **अज्ञात fields अनदेखा करें।** अतिरिक्त properties को कभी विफलता का कारण नहीं बनना चाहिए।
- **न्यूनतम संरचनात्मक धारणाएँ बनाएँ।** field क्रम, array स्थितियों, या ऐसे nesting पथ पर निर्भर न हों जिसकी आपको ज़रूरत नहीं। मार्टिन फ़ाउलर का मूल उदाहरण `/order-history/order-list/order` जैसे पूर्ण पथ के बजाय `//order` जैसी XPath खोज को प्राथमिकता देता है।
- **वैकल्पिक को डिफ़ॉल्ट दें।** जब एक वैकल्पिक field लापता हो, तो उपभोक्ता द्वारा चुना एक समझदार डिफ़ॉल्ट उपयोग करें।
- **अज्ञात को मॉडल करें।** अपरिचित enum मानों को एक स्पष्ट `"unknown"` या `"other"` मामले पर map करें जिसे आपका लॉजिक सोच-समझकर संभालता है।
- **जिस पर आप निर्भर हैं उसके बारे में सख़्त रहें।** अगर आपके लॉजिक को चाहिए एक field लापता या विकृत है, तो उस संदेश के लिए ज़ोर से विफल हों। सहिष्णुता उस पर लागू होती है जिसकी आपको ज़रूरत नहीं, उस दूषित डेटा पर नहीं जिसकी है।
- **इसे एक स्थान पर लपेटें।** पाठक को एक [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/) या एक छोटे mapping फ़ंक्शन के पीछे रखें, ताकि बाक़ी कोड एक साफ़ domain type देखे और कभी कच्चे payloads को न छुए।

प्रतिभागी हैं:

- **प्रदाता**: सर्विस या इवेंट प्रकाशक, जो interface का मालिक है और उसे विकसित करता है।
- **Payload**: response body या संदेश, जिसमें किसी एक उपभोक्ता की ज़रूरत से कहीं अधिक हो सकता है।
- **सहिष्णु पाठक**: उपभोक्ता की अकेली mapping परत, जो इस उपभोक्ता द्वारा उपयोग किए fields को निकालती, डिफ़ॉल्ट देती, और मान्य करती है।
- **उपभोक्ता मॉडल**: छोटी, typed संरचना जिसके साथ उपभोक्ता का बाक़ी हिस्सा काम करता है।

सहिष्णु पाठक [मज़बूती का सिद्धांत](../मज़बूती-का-सिद्धांत/) (“जो आप स्वीकार करते हैं उसमें उदार रहें”) का उपभोक्ता-पक्ष अनुप्रयोग है, संकीर्ण और सुरक्षित बनाया गया: जो आप अनदेखा करते हैं उसके बारे में उदार और जो आप उपयोग करते हैं उसके बारे में सख़्त रहें। यह [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/) से संबंधित है, और उससे भिन्न। एक anti-corruption layer एक विदेशी मॉडल को आपकी अवधारणाओं में अनुवादित करती है और आपके डिज़ाइन की रक्षा करती है; एक सहिष्णु पाठक उन fields में बदलावों की परवाह न करके आपकी तैनाती-योग्यता की रक्षा करता है जिन्हें आप उपयोग नहीं करते। एक अच्छी anti-corruption layer आमतौर पर सहिष्णु पाठकों से बनती है।

## संरचना

```mermaid
flowchart LR
    P[Catalog service] -->|ProductUpdated, 40 fields| R
    subgraph Warehouse service
        R[Tolerant reader] -->|4 fields, typed| M[WarehouseProduct]
        M --> L[Slotting and pick logic]
    end
    R -.->|ignores| X[marketing, search, pricing fields]
```

प्रदाता एक बड़ा payload प्रकाशित करता है। warehouse का सहिष्णु पाठक एकमात्र कोड है जो उसे छूता है। यह चार fields चुनता है, डिफ़ॉल्ट लागू करता है, अज्ञात मान map करता है, संदेश को केवल तब अस्वीकार करता है जब उन चार में से एक अनुपयोगी हो, और domain लॉजिक को एक छोटा typed object सौंपता है। दूसरे उपभोक्ताओं के लिए जोड़े गए fields उसके पास से अछूते बहते हैं।

## उदाहरण

नीचे का पाठक एक schema library के बजाय कुछ छोटे सहायक फ़ंक्शन उपयोग करता है, ताकि सहिष्णुता नियम दिखाई दें। यह प्रगति में एक field नाम बदलाव (प्रदाता `weightGrams` से `shipping.weightGrams` पर जा रहा है), अज्ञात hazard classes, और लापता वैकल्पिक आयाम संभालता है।

```typescript
// warehouse/catalog/product-reader.ts
export type HazardClass = "none" | "flammable" | "lithium-battery" | "aerosol" | "unknown";

export interface WarehouseProduct {
  sku: string;
  weightGrams: number;
  dimensionsMm: { length: number; width: number; height: number } | null;
  hazard: HazardClass;
}

export class UnreadableMessageError extends Error {
  constructor(public readonly field: string, detail: string) {
    super(`cannot read ${field}: ${detail}`);
    this.name = "UnreadableMessageError";
  }
}

type Json = Record<string, unknown>;

function isObject(value: unknown): value is Json {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

// Follow a path; return undefined if any step is missing.
function at(source: unknown, ...path: string[]): unknown {
  let current: unknown = source;
  for (const key of path) {
    if (!isObject(current)) return undefined;
    current = current[key];
  }
  return current;
}

function firstPresent(...candidates: unknown[]): unknown {
  return candidates.find((c) => c !== undefined && c !== null);
}

function positiveNumber(value: unknown): number | undefined {
  const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
  return typeof n === "number" && Number.isFinite(n) && n > 0 ? n : undefined;
}

const KNOWN_HAZARDS = new Set<HazardClass>(["none", "flammable", "lithium-battery", "aerosol"]);

export function readProductUpdated(message: unknown): WarehouseProduct {
  // Required: without these the warehouse cannot act, so fail this message loudly.
  const sku = at(message, "sku");
  if (typeof sku !== "string" || sku.trim() === "") {
    throw new UnreadableMessageError("sku", "missing or empty");
  }

  // Accept both the old and the new location while the provider migrates.
  const weightGrams = positiveNumber(
    firstPresent(at(message, "shipping", "weightGrams"), at(message, "weightGrams")),
  );
  if (weightGrams === undefined) {
    throw new UnreadableMessageError("weightGrams", `unusable for ${sku}`);
  }

  // Optional: absent or partial dimensions mean "unknown", not an error.
  const dims = firstPresent(at(message, "shipping", "dimensionsMm"), at(message, "dimensionsMm"));
  const length = positiveNumber(at(dims, "length"));
  const width = positiveNumber(at(dims, "width"));
  const height = positiveNumber(at(dims, "height"));
  const dimensionsMm =
    length !== undefined && width !== undefined && height !== undefined ? { length, width, height } : null;

  // Enums grow. An unrecognized value becomes "unknown", which slotting treats conservatively.
  const rawHazard = at(message, "hazard", "class") ?? "none";
  const hazard: HazardClass =
    typeof rawHazard === "string" && KNOWN_HAZARDS.has(rawHazard as HazardClass)
      ? (rawHazard as HazardClass)
      : "unknown";

  return { sku: sku.trim(), weightGrams, dimensionsMm, hazard };
}
```

संदेश handler पाठक उपयोग करता है और कोई और कच्चे इवेंट को नहीं छूता:

```typescript
// warehouse/catalog/product-updated-handler.ts
import { readProductUpdated, UnreadableMessageError, type WarehouseProduct } from "./product-reader.js";

export class ProductUpdatedHandler {
  constructor(
    private readonly products: { upsert(product: WarehouseProduct): Promise<void> },
    private readonly deadLetters: { send(raw: unknown, reason: string): Promise<void> },
    private readonly log: { warn(message: string, data?: unknown): void },
  ) {}

  async handle(raw: unknown): Promise<void> {
    let product: WarehouseProduct;
    try {
      product = readProductUpdated(raw);
    } catch (error) {
      if (error instanceof UnreadableMessageError) {
        await this.deadLetters.send(raw, error.message); // one bad message, not a stalled stream
        return;
      }
      throw error;
    }
    if (product.hazard === "unknown") {
      this.log.warn("unrecognized hazard class; slotting as restricted", { sku: product.sku });
    }
    await this.products.upsert(product);
  }
}

// Both of these are read successfully. The second has new fields and the new weight location.
const before = { sku: "TOOL-0042", weightGrams: 1200, category: "tools", hazard: { class: "none" } };
const after = {
  sku: "TOOL-0042",
  category: "refurbished",
  sustainabilityRating: "B",
  shipping: { weightGrams: 1200, dimensionsMm: { length: 300, width: 120, height: 80 } },
  hazard: { class: "magnetized" },
};
console.log(readProductUpdated(before), readProductUpdated(after));
```

दूसरे payload में एक नई category, एक नया marketing field, एक स्थानांतरित वज़न, और एक hazard class है जिसके बारे में warehouse ने कभी नहीं सुना। इनमें से कोई भी पाठक को नहीं तोड़ता। अज्ञात hazard एक crash या एक चुपचाप `"none"` के बजाय एक रूढ़िवादी बिज़नेस नियम के साथ एक सोचे-समझे `"unknown"` मामले के रूप में सामने आता है।

## कब उपयोग करें

- आप दूसरी टीम के स्वामित्व वाली एक सर्विस या इवेंट stream का उपभोग करते हैं जो अपने कार्यक्रम पर विकसित होती है।
- payload आपके उपयोग से कहीं बड़ा है, क्योंकि प्रदाता कई उपभोक्ताओं की सेवा करता है।
- आप स्वतंत्र रूप से तैनात करते हैं और हर जोड़ वाले बदलाव के लिए उपभोक्ताओं में releases का समन्वय नहीं कर सकते।
- आप ऐसी गणनाएँ पढ़ते हैं जिनके बढ़ने की संभावना है (statuses, categories, इवेंट प्रकार)।
- एक प्रदाता एक [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) बदलाव के बीच में है और थोड़े समय के लिए दो आकारों में डेटा भेजता है।

## कब उपयोग न करें

- डेटा एक अविश्वसनीय पक्ष से सुरक्षा-संवेदनशील इनपुट है, जहाँ अप्रत्याशित fields एक हमले का संकेत दे सकते हैं और सख़्त अस्वीकृति सुरक्षित डिफ़ॉल्ट है।
- आप requests मान्य करने वाले प्रदाता हैं। प्रदाताओं को आमतौर पर विकृत इनपुट का अर्थ अनुमान लगाने के बजाय उसे स्पष्ट रूप से अस्वीकार करना चाहिए; RFC 9413 तर्क देता है कि अत्यधिक सहिष्णुता दोषों को फैलने और स्थायी बनने देती है।
- डेटा को चुपचाप छोड़ना नुक़सान करेगा, उदाहरण के लिए जब एक अज्ञात field एक नया क़ानूनी या वित्तीय गुण हो सकता है जिसका आपके सिस्टम को सम्मान करना होगा। स्पष्ट “समझना ज़रूरी” अर्थों और versioning वाले एक schema को प्राथमिकता दें।
- दोनों पक्ष एक codebase से एक साथ तैनात होते हैं, इसलिए payload बदलाव और पाठक बदलाव हमेशा एक साथ ship होते हैं।
- प्रारूप binary और स्थितिगत है (निश्चित-चौड़ाई रिकॉर्ड, बिना ढाँचे के structs), इसलिए एक versioned प्रारूप के बिना अज्ञात हिस्सों को अनदेखा करना असंभव है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रदाता उपभोक्ताओं को तोड़े बिना fields और मान जोड़ सकते हैं | अज्ञात डेटा चुपचाप अनदेखा होता है, जो सार्थक बदलाव छिपा सकता है |
| उपभोक्ता प्रदाता releases से स्वतंत्र रूप से तैनात होते हैं | हाथ से लिखे पाठकों में उत्पन्न bindings से अधिक प्रयास लगता है |
| सारा payload संचालन एक छोटे, टेस्ट योग्य स्थान में रहता है | लापरवाही से चुने जाने पर डिफ़ॉल्ट प्रदाता bugs छिपा सकते हैं |
| अज्ञात enum मान crash होने के बजाय सोच-समझकर संभाले जाते हैं | कई आकार स्वीकार करना migrations को लंबा करता है अगर कोई पुराना न हटाए |
| किसी भी प्रारूप के साथ काम करता है: JSON, XML, Protocol Buffers, CSV | प्रदाता यह दृश्यता खोते हैं कि उपभोक्ता वास्तव में कौन से fields उपयोग करते हैं |

केंद्रीय तनाव लचीलेपन और सतर्कता के बीच है। जिसकी आपको ज़रूरत नहीं उसे अनदेखा करना आपको बदलाव के प्रति मज़बूत बनाता है, और वही आदत आपको उन बदलावों के प्रति अंधा बना सकती है जिन्हें मायने रखना चाहिए था। सीमा के बारे में सटीक होकर हल करें: जिन fields को आप उपयोग नहीं करते उनमें जोड़ और पुनःआकार सहन करें, जिन fields को आप उपयोग करते हैं उनके बारे में सख़्त और ज़ोरदार रहें, और प्रदाता को यह जानने का एक तरीक़ा दें कि आप किस पर निर्भर हैं। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) प्रदाता को ठीक-ठीक बताकर कि हर उपभोक्ता कौन से fields पढ़ता है, उस अंतिम अंतर को बंद करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपभोक्ता पक्ष पर schema validators और deserializers में “अज्ञात properties अस्वीकार करें” बंद करें।** दूसरी भाषाओं में कई JSON libraries अज्ञात properties पर विफल होने का डिफ़ॉल्ट रखती हैं, जो पैटर्न को विफल करता है।
- **विकास के लिए डिज़ाइन किए प्रारूपों को प्राथमिकता दें।** Protocol Buffers डिज़ाइन से अज्ञात fields को सुरक्षित रखते और छोड़ते हैं, और Avro पाठक और लेखक schemas का समाधान करता है, जो सहिष्णुता को wire प्रारूप में पका देता है। [schema evolution](https://en.wikipedia.org/wiki/Schema_evolution) देखें।
- **पैसे या पहचानकर्ताओं को कभी ढीले ढंग से परिवर्तित न करें।** एक वज़न को `"1200"` या `1200` के रूप में स्वीकार करना उचित है; एक राशि की मुद्रा का अनुमान लगाना नहीं।
- **dead-letter करें, रुकें नहीं।** जब एक आवश्यक field अनुपयोगी हो, तो उस एक संदेश को एक dead-letter कतार में अस्वीकार करें और उपभोग करते रहें।
- **अज्ञात गिनें।** अज्ञात enum मानों और fallback पथों के लिए एक metric उत्सर्जित करें ताकि एक बढ़ता `"unknown"` हिस्सा ध्यान में आए।
- **दोहरे-आकार समर्थन को हटाएँ** एक बार प्रदाता अपना migration पूरा कर ले, वरना पाठक धीरे-धीरे इतिहास जमा करता है।
- **परिवर्तित payloads के साथ टेस्ट करें।** पाठक को अतिरिक्त fields, पुनर्क्रमित fields, और नए enum मानों वाले payloads दें; [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) यहाँ अच्छा काम करता है।

## ज्ञात उपयोग

- मार्टिन फ़ाउलर की 2011 की bliki प्रविष्टि ने सर्विस एकीकरण के लिए पैटर्न को नाम दिया, और रॉबर्ट डेग्न्यू की *Service Design Patterns* एक पूर्ण catalog विवरण देती है।
- अपडेटिंग message types पर प्रोटोकॉल बफ़र्स का मार्गदर्शन पाठकों के उन fields को अनदेखा करने पर निर्भर करता है जिन्हें वे नहीं जानते, जो प्रारूप में निर्मित सहिष्णु पठन है।
- वेब browsers के HTML parsers प्रसिद्ध सहिष्णु पाठक हैं: वे अज्ञात elements और attributes छोड़ते हैं, जो इस तरह है कि नई HTML सुविधाएँ पुराने browsers को तोड़े बिना ship हो सकती हैं।
- जेम्स लुईस और मार्टिन फ़ाउलर का Microservices लेख versioning के बिना सर्विस interfaces को विकसित करने के तरीक़े के रूप में सहिष्णु पाठकों की सिफ़ारिश करता है।

## संबंधित पैटर्न

- [मज़बूती का सिद्धांत](../मज़बूती-का-सिद्धांत/): सामान्य सिद्धांत; सहिष्णु पाठक इसके उदार आधे हिस्से को सीमाओं के साथ उपभोक्ताओं पर लागू करता है।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): हर सहिष्णु पाठक की वास्तविक निर्भरताओं को प्रदाता के लिए दृश्य बनाता है, ताकि वह जाने कि कौन से बदलाव सुरक्षित हैं।
- [डेटा ट्रांसफ़र ऑब्जेक्ट](../डेटा-ट्रांसफ़र-ऑब्जेक्ट/): पढ़ने वाले कोड का स्वाभाविक घर, कच्चे payloads को उपभोक्ता के बाक़ी हिस्से से अलग करते हुए।
- [API वर्ज़निंग](../api-वर्ज़निंग/): प्रदाताओं को तब क्या चाहिए जब एक बदलाव संगत नहीं बनाया जा सकता; सहिष्णु पाठक घटाते हैं कि यह कितनी बार होता है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): नाम बदलने और पुनःआकार के लिए प्रदाता-पक्ष तकनीक जिससे सहिष्णु पाठक गुज़र जाते हैं।
- [एंटी-करप्शन लेयर](../एंटी-करप्शन-लेयर/): एक विदेशी मॉडल को आपके अपने में अनुवादित करती है; सहिष्णु पाठक उसका एक निर्माण खंड हैं।
- [पब्लिश्ड लैंग्वेज](../पब्लिश्ड-लैंग्वेज/): एक साझा, प्रलेखित विनिमय प्रारूप जिसका सहिष्णु पाठक उपभोग करते हैं।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): बड़े इवेंट उत्पन्न करता है जिन्हें कई उपभोक्ता आंशिक रूप से पढ़ते हैं, इस पैटर्न की क्लासिक सेटिंग।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “TolerantReader”, martinfowler.com, 2011। <https://martinfowler.com/bliki/TolerantReader.html>
- Robert Daigneau, *Service Design Patterns: Fundamental Design Solutions for SOAP/WSDL and RESTful Web Services*, Addison-Wesley, 2011। <https://www.informit.com/store/service-design-patterns-fundamental-design-solutions-9780321544209>
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Jon Postel (संपादक), RFC 761, “DoD Standard Transmission Control Protocol”, 1980। <https://www.rfc-editor.org/rfc/rfc761>
- Martin Thomson और David Schinazi, RFC 9413, “Maintaining Robust Protocols”, 2023। <https://www.rfc-editor.org/rfc/rfc9413>
- Ian Robinson, “Consumer-Driven Contracts: A Service Evolution Pattern”, martinfowler.com, 2006। <https://martinfowler.com/articles/consumerDrivenContracts.html>
- Google, “Proto3 Language Guide”, Protocol Buffers दस्तावेज़ीकरण। <https://protobuf.dev/programming-guides/proto3/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 4, “Encoding and Evolution”।
- Wikipedia, “Robustness principle”। <https://en.wikipedia.org/wiki/Robustness_principle>
