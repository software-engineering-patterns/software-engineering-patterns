---
title: प्लगइन
slug: प्लगइन
category: object-oriented-design
kind: pattern
summary: एप्लिकेशन किसी इंटरफ़ेस का कौन-सा कार्यान्वयन उपयोग करता है, यह स्टार्टअप पर कॉन्फ़िगरेशन से चुनें, इंटरफ़ेस के विरुद्ध कंपाइल होने वाले कोड में चुनाव को हार्ड-कोड करने के बजाय।
aliases:
  - प्लग-इन
  - Plug-in
tags:
  - poeaa
  - configuration
  - extensibility
  - dependency-management
related:
  - सेपरेटेड-इंटरफ़ेस
  - सर्विस-लोकेटर
  - डिपेंडेंसी-इंजेक्शन
  - कंपोनेंट-कॉन्फ़िगरेटर
  - माइक्रोकर्नेल-आर्किटेक्चर
  - स्ट्रैटेजी
  - सर्विस-स्टब
  - रजिस्ट्री
---
# प्लगइन

## सारांश

प्लगइन एक कार्यान्वयन को एक इंटरफ़ेस से कंपाइल के बजाय कॉन्फ़िगरेशन के दौरान जोड़ता है। कोड केवल एक इंटरफ़ेस (एक [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/)) पर निर्भर है; एक छोटी फ़ैक्टरी स्टार्टअप पर कॉन्फ़िगरेशन पढ़ती है, वहाँ नामित कार्यान्वयन लोड करती है, और उसे सौंपती है। तब वही बिल्ड प्रोडक्शन में एक असली टैक्स इंजन, टेस्ट में एक स्टब, और दूसरे देश में एक क्षेत्रीय इंजन का उपयोग कर सकता है, बिना किसी के इनवॉइस की गणना करने वाले कोड को संपादित किए। यही विचार, बड़े पैमाने पर, वह तरीका है जिससे एडिटर, बिल्ड टूल और ब्राउज़र तीसरे पक्ष को फ़ीचर जोड़ने देते हैं।

## अन्य नाम

प्लग-इन (Plug-in)। बड़े सिस्टम में यही तंत्र एक्सटेंशन, ऐड-ऑन या मॉड्यूल कहलाता है, और समग्र डिज़ाइन एक “प्लगइन आर्किटेक्चर”।

## उद्देश्य

क्लासों को कंपाइल के बजाय कॉन्फ़िगरेशन के दौरान जोड़ना, ताकि एक इंटरफ़ेस के पीछे का कार्यान्वयन वातावरण, डिप्लॉयमेंट या ग्राहक के अनुसार बदल सके, उसका उपयोग करने वाले कोड को बदले या फिर से बनाए बिना। पहला खंड *Patterns of Enterprise Application Architecture* (PoEAA) में Martin Fowler का एक-पंक्ति विवरण है।

## समस्या

एक सॉफ़्टवेयर कंपनी के लिए एक इनवॉइसिंग सर्विस पर विचार करें जो संयुक्त राज्य अमेरिका, यूरोपीय संघ और कनाडा में बेचती है। इनवॉइस को बिक्री कर या VAT (मूल्य वर्धित कर) चाहिए। प्रोडक्शन में सर्विस एक वाणिज्यिक टैक्स इंजन को कॉल करती है। डेवलपर के लैपटॉप पर उस इंजन के क्रेडेंशियल नहीं हैं। टेस्ट सूट को पूर्वानुमेय कर राशियाँ चाहिए। कनाडाई सहायक कंपनी पूरी तरह अलग टैक्स प्रोवाइडर का उपयोग करती है, जो उसके लेखाकारों द्वारा आवश्यक है।

पहला प्रयास चुनाव को कोड में रखता है:

```typescript
const tax =
  process.env.NODE_ENV === "test" ? new FixedRateTax(0.1)
  : process.env.REGION === "ca" ? new CanadianTaxProvider(process.env.CA_TAX_KEY!)
  : new CommercialTaxEngine(process.env.TAX_ENGINE_URL!, process.env.TAX_ENGINE_KEY!);
```

वह शर्त जल्द ही इनवॉइस सर्विस, कोट जेनरेटर और रिफ़ंड कैलकुलेटर में दिखती है। प्रोडक्शन बंडल टेस्ट स्टब और हर प्रोवाइडर का SDK इम्पोर्ट करता है, उपयोग हो या न हो। ऑस्ट्रेलिया के लिए एक चौथा प्रोवाइडर जोड़ने का मतलब है तीनों सर्विस को संपादित और फिर से डिप्लॉय करना। और हर सर्विस अब कंपाइल समय पर हर कार्यान्वयन पर निर्भर है, जो ठीक वह कपलिंग है जिसे इंटरफ़ेस को हटाना था।

टैक्स गणना का उपयोग करने वाले कोड को इंटरफ़ेस जानना चाहिए और कुछ नहीं। किसी को कार्यान्वयन चुनना पड़ता है, लेकिन वह कोई डिप्लॉयमेंट होना चाहिए, इनवॉइस लॉजिक नहीं।

## संदर्भ और प्रभावी कारक

- **कोड को एब्स्ट्रैक्शन पर निर्भर होना चाहिए।** एक विशिष्ट प्रोवाइडर इम्पोर्ट करने वाला बिज़नेस लॉजिक टेस्ट करने और बदलने में कठिन है, जैसा [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) कहता है।
- **अलग वातावरणों को अलग कार्यान्वयन चाहिए।** प्रोडक्शन, स्टेजिंग, स्थानीय विकास, टेस्ट और क्षेत्र शायद ही सहमत होते हैं।
- **कार्यान्वयनों की भारी या private निर्भरताएँ हैं।** SDK, क्रेडेंशियल और नेटिव लाइब्रेरी केवल वहीं लोड होनी चाहिए जहाँ उनका उपयोग होता है।
- **कॉन्फ़िगरेशन कोड से तेज़ बदलता है।** प्रोवाइडर बदलना एक डिप्लॉयमेंट सेटिंग होना चाहिए, पुल रिक्वेस्ट नहीं।
- **तीसरे पक्ष कार्यान्वयन दे सकते हैं।** पार्टनर, ग्राहक या दूसरी टीमें आपके सोर्स तक पहुँच के बिना अपना देना चाह सकते हैं।
- **[लेट बाइंडिंग](https://en.wikipedia.org/wiki/Late_binding) कंपाइल-समय जाँच खोती है।** अगर कार्यान्वयन एक फ़ाइल में नामित है, तो कंपाइलर सत्यापित नहीं कर सकता कि वह मौजूद है या इंटरफ़ेस से मेल खाता है।

## समाधान

इंटरफ़ेस को एक ऐसी जगह परिभाषित करें जो किसी कार्यान्वयन पर निर्भर न हो। हर कार्यान्वयन को उसके अपने मॉड्यूल में लिखें। एक प्लगइन फ़ैक्टरी बनाएँ जो, स्टार्टअप पर, इंटरफ़ेस के लिए एक कॉन्फ़िगरेशन प्रविष्टि पढ़ती है, नामित कार्यान्वयन लोड करती है, जाँचती है कि वह इंटरफ़ेस को संतुष्ट करता है, और एक इंस्टेंस लौटाती है। सर्विस की ज़रूरत वाला सारा कोड फ़ैक्टरी से माँगता है (या फ़ैक्टरी से माँगने वाले से इंस्टेंस पाता है) और कभी किसी कंक्रीट क्लास का नाम नहीं लेता।

प्रतिभागी हैं:

- **अलग इंटरफ़ेस**: अनुबंध, जैसे `TaxCalculator`, एक ऐसे पैकेज में परिभाषित जिस पर कार्यान्वयन निर्भर हैं, उल्टा नहीं।
- **प्लगइन कार्यान्वयन**: इंटरफ़ेस लागू करने वाले मॉड्यूल, हर एक संभवतः अपनी निर्भरताओं के साथ।
- **कॉन्फ़िगरेशन**: एक फ़ाइल, एनवायरनमेंट वेरिएबल, या सर्विस जो इस वातावरण के लिए इंटरफ़ेस को एक कार्यान्वयन से मैप करती है।
- **प्लगइन फ़ैक्टरी**: कॉन्फ़िगरेशन पढ़ती है, कार्यान्वयन लोड और सत्यापित करती है, और उसे बनाती है। Fowler नोट करते हैं कि यह आमतौर पर कई इंटरफ़ेस द्वारा साझा एक अकेला, पुनः उपयोग योग्य तंत्र है।
- **क्लाइंट**: वह कोड जो इंटरफ़ेस का उपयोग करता है और इस बात से अनजान है कि उसे कौन-सा कार्यान्वयन मिला।

बाइंडिंग एक बार, कॉन्फ़िगरेशन समय पर होती है, जिसका व्यवहार में मतलब स्टार्टअप है। यह प्लगइन को [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/) से अलग करता है, जो उन कंपोनेंट का प्रबंधन करता है जो प्रोसेस चलते समय आते-जाते हैं, और [स्ट्रैटेजी](../स्ट्रैटेजी/) से, जहाँ कोड स्वयं पहले से ज्ञात रूपों में से चुनता है।

## संरचना

```mermaid
classDiagram
    class TaxCalculator {
        <<interface>>
        +calculate(invoice) Promise~TaxResult~
    }
    class CommercialTaxEngine
    class CanadianTaxProvider
    class FixedRateTax
    class PluginFactory {
        +get(key) Promise~T~
    }
    class PluginConfig {
        tax: module path and options
    }
    class InvoiceService {
        +issue(draft) Promise~Invoice~
    }
    TaxCalculator <|.. CommercialTaxEngine
    TaxCalculator <|.. CanadianTaxProvider
    TaxCalculator <|.. FixedRateTax
    PluginFactory ..> PluginConfig : reads
    PluginFactory ..> TaxCalculator : loads implementation of
    InvoiceService --> TaxCalculator : uses
```

`InvoiceService` केवल `TaxCalculator` इंटरफ़ेस की ओर इशारा करती है। प्लगइन फ़ैक्टरी वर्तमान वातावरण के लिए कॉन्फ़िगरेशन पढ़ती है, जिस मॉड्यूल का वह नाम लेता है उसे इम्पोर्ट करती है, और `TaxCalculator` के रूप में टाइप किया गया एक इंस्टेंस लौटाती है। तीनों कार्यान्वयनों में से किसी को भी इनवॉइस कोड से रेफ़र नहीं किया जाता, इसलिए हर डिप्लॉयमेंट उनमें से ठीक एक लोड करता है।

## उदाहरण

अलग इंटरफ़ेस अपने छोटे मॉड्यूल में रहता है। कार्यान्वयन इसे इम्पोर्ट करते हैं; यह उनसे कुछ इम्पोर्ट नहीं करता।

```typescript
// tax/tax-calculator.ts
export interface InvoiceLine {
  sku: string;
  description: string;
  amountCents: number;
  taxCode: string; // for example "SAAS" or "PROFESSIONAL_SERVICES"
}

export interface TaxableInvoice {
  customerCountry: string;
  customerRegion?: string;
  customerTaxId?: string;
  lines: readonly InvoiceLine[];
}

export interface TaxResult {
  totalTaxCents: number;
  lines: readonly { sku: string; rate: number; taxCents: number }[];
}

export interface TaxCalculator {
  calculate(invoice: TaxableInvoice): Promise<TaxResult>;
}

/** Every tax plugin module default-exports a factory with this shape. */
export type TaxPluginFactory = (options: Record<string, string>) => TaxCalculator;
```

दो कार्यान्वयन, हर एक अपने मॉड्यूल में। टेस्ट प्लगइन तुच्छ है; प्रोडक्शन वाला एक HTTP API लपेटता है और अपने क्रेडेंशियल का मालिक है।

```typescript
// tax/plugins/fixed-rate.ts
import type { TaxPluginFactory } from "../tax-calculator.js";

const create: TaxPluginFactory = (options) => {
  const rate = Number(options.rate ?? "0.1");
  return {
    async calculate(invoice) {
      const lines = invoice.lines.map((l) => ({ sku: l.sku, rate, taxCents: Math.round(l.amountCents * rate) }));
      return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
    },
  };
};
export default create;
```

```typescript
// tax/plugins/commercial-engine.ts
import type { TaxPluginFactory, TaxResult } from "../tax-calculator.js";

const create: TaxPluginFactory = ({ baseUrl, apiKeyEnv }) => {
  const apiKey = process.env[apiKeyEnv ?? ""];
  if (!baseUrl || !apiKey) throw new Error("commercial-engine plugin needs baseUrl and an API key");

  return {
    async calculate(invoice) {
      const response = await fetch(new URL("/v1/calculations", baseUrl), {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(invoice),
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`tax engine returned ${response.status}`);
      return (await response.json()) as TaxResult;
    },
  };
};
export default create;
```

प्लगइन फ़ैक्टरी सामान्य है: यह जानती है कि कॉन्फ़िगरेशन कैसे पढ़ना है, एक मॉड्यूल इम्पोर्ट करना है, उसे सत्यापित करना है, और इंस्टेंस कैश करना है। यह टैक्स के बारे में कुछ नहीं जानती।

```typescript
// plugins/plugin-factory.ts
import { readFile } from "node:fs/promises";

interface PluginEntry { module: string; options?: Record<string, string> }
type PluginConfig = Record<string, PluginEntry>;

export class PluginFactory {
  private readonly instances = new Map<string, Promise<unknown>>();

  private constructor(private readonly config: PluginConfig) {}

  static async fromFile(path: string): Promise<PluginFactory> {
    return new PluginFactory(JSON.parse(await readFile(path, "utf8")) as PluginConfig);
  }

  get<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    let instance = this.instances.get(key);
    if (!instance) {
      instance = this.load(key, isValid);
      this.instances.set(key, instance);
    }
    return instance as Promise<T>;
  }

  private async load<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    const entry = this.config[key];
    if (!entry) throw new Error(`No plugin configured for "${key}"`);

    const mod = (await import(entry.module)) as { default?: unknown };
    if (typeof mod.default !== "function") {
      throw new Error(`Plugin module ${entry.module} must default-export a factory function`);
    }
    const instance: unknown = mod.default(entry.options ?? {});
    if (!isValid(instance)) {
      throw new Error(`Plugin ${entry.module} does not implement the "${key}" interface`);
    }
    return instance;
  }
}
```

हर वातावरण की अपनी कॉन्फ़िगरेशन फ़ाइल है, जिसे डिप्लॉयमेंट चुनता है। प्रोडक्शन वाणिज्यिक इंजन का उपयोग करता है; टेस्ट तय दर का उपयोग करते हैं।

```json
{
  "tax": {
    "module": "./tax/plugins/commercial-engine.js",
    "options": { "baseUrl": "https://tax-engine.example.com", "apiKeyEnv": "TAX_ENGINE_KEY" }
  }
}
```

स्टार्टअप फ़ैक्टरी से एक बार माँगता है और परिणाम उन सर्विस को पास करता है जिन्हें उसकी ज़रूरत है। इनवॉइस सर्विस एक साधारण क्लास है जो अपने कंस्ट्रक्टर में एक `TaxCalculator` पाती है:

```typescript
// main.ts
import type { TaxCalculator, TaxableInvoice } from "./tax/tax-calculator.js";
import { PluginFactory } from "./plugins/plugin-factory.js";

const isTaxCalculator = (c: unknown): c is TaxCalculator =>
  typeof c === "object" && c !== null && typeof (c as TaxCalculator).calculate === "function";

class InvoiceService {
  constructor(private readonly tax: TaxCalculator) {}

  async issue(draft: TaxableInvoice & { customerId: string }) {
    const subtotal = draft.lines.reduce((sum, l) => sum + l.amountCents, 0);
    const tax = await this.tax.calculate(draft);
    return { customerId: draft.customerId, subtotalCents: subtotal, taxCents: tax.totalTaxCents, totalCents: subtotal + tax.totalTaxCents };
  }
}

const plugins = await PluginFactory.fromFile(process.env.PLUGIN_CONFIG ?? "./config/plugins.production.json");
const invoices = new InvoiceService(await plugins.get("tax", isTaxCalculator));

const invoice = await invoices.issue({
  customerId: "cus_311",
  customerCountry: "US",
  customerRegion: "WA",
  lines: [{ sku: "PLAN-TEAM", description: "Team plan, annual", amountCents: 120_000, taxCode: "SAAS" }],
});
console.log(invoice.totalCents);
```

ऑस्ट्रेलियाई प्रोवाइडर जोड़ना अब एक नया मॉड्यूल और उस डिप्लॉयमेंट के लिए एक कॉन्फ़िगरेशन फ़ाइल है। इनवॉइस सर्विस, कोट जेनरेटर और रिफ़ंड कैलकुलेटर नहीं बदलते, और संयुक्त राज्य अमेरिका में प्रोडक्शन बंडल कभी ऑस्ट्रेलियाई SDK लोड नहीं करता।

## कब उपयोग करें

- किसी इंटरफ़ेस के पीछे का कार्यान्वयन वातावरण पर निर्भर करता है: प्रोडक्शन, स्टेजिंग, स्थानीय विकास, टेस्ट, या क्षेत्र।
- कार्यान्वयन भारी, लाइसेंस वाली, या प्लेटफ़ॉर्म-विशिष्ट निर्भरताएँ खींचते हैं जिन्हें केवल ज़रूरत की जगह लोड होना चाहिए।
- ऑपरेटर को कोड बदलाव के बिना, कॉन्फ़िगरेशन के ज़रिए कार्यान्वयन बदलने में सक्षम होना चाहिए।
- तीसरे पक्ष या दूसरी टीमें आपके प्रकाशित इंटरफ़ेस के कार्यान्वयन देती हैं, जैसे एक एडिटर, एक बिल्ड टूल, या एक पेमेंट प्लेटफ़ॉर्म में।
- आप चाहते हैं कि टेस्ट कोड में बिखरी शर्तों के बजाय कॉन्फ़िगरेशन द्वारा चुने गए एक [सर्विस स्टब](../सर्विस-स्टब/) के विरुद्ध चलें।

## कब उपयोग न करें

- एक कार्यान्वयन है और दूसरे की कोई यथार्थवादी संभावना नहीं। उसे सीधे इम्पोर्ट करें।
- सभी रूप आपके हैं, एक ही बिल्ड में भेजे जाते हैं, और रन टाइम पर बिज़नेस नियमों द्वारा चुने जाते हैं। एक रजिस्ट्री के साथ [स्ट्रैटेजी](../स्ट्रैटेजी/) का उपयोग करें।
- कंपोनेंट को प्रोसेस चलते समय लोड, रोका और बदला जाना चाहिए। वह [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/) है।
- आप पहले से एक [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) कंटेनर का उपयोग करते हैं जिसका कंपोज़िशन रूट हर वातावरण के लिए कार्यान्वयन चुन सकता है। एक अलग प्लगइन फ़ैक्टरी उसे दोहराती है।
- आप बाइंडिंग के लिए कंपाइल-समय जाँच खोना स्वीकार नहीं कर सकते (उदाहरण के लिए, सुरक्षा-महत्वपूर्ण कोड में), या आप ऐसा कोड लोड करने की अनुमति नहीं दे सकते जो हस्ताक्षरित बिल्ड का हिस्सा नहीं है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बिज़नेस कोड केवल इंटरफ़ेस पर निर्भर है | बाइंडिंग कंपाइल समय पर नहीं, स्टार्टअप पर जाँची जाती है |
| कार्यान्वयन कोड बदलाव के बिना हर वातावरण के अनुसार बदलते हैं | कॉन्फ़िगरेशन कोड जैसा बन जाता है और उसे समीक्षा, संस्करण और टेस्ट चाहिए |
| केवल ज़रूरी कार्यान्वयन और उसकी निर्भरताएँ लोड होती हैं | डीबगिंग के लिए जानना पड़ता है कि किसी डिप्लॉयमेंट ने कौन-सा प्लगइन लोड किया |
| तीसरे पक्ष सोर्स पहुँच के बिना सिस्टम को विस्तारित कर सकते हैं | एक प्रकाशित प्लगइन इंटरफ़ेस को प्लगइन तोड़े बिना बदलना कठिन है |
| टेस्ट शर्तों के बजाय कॉन्फ़िगरेशन के ज़रिए स्टब लगाते हैं | डायनामिक लोडिंग बंडलिंग, tree shaking और सुरक्षा समीक्षा को जटिल बना सकती है |

केंद्रीय तनाव अलगाव और सत्यापन-योग्यता के बीच है। कार्यान्वयन के चुनाव को कोड से बाहर ले जाना कंपाइल-समय निर्भरताएँ हटाता है और हर डिप्लॉयमेंट को वह चुनने देता है जो उसे चाहिए, और यह एरर को कंपाइलर से स्टार्टअप पर भी ले जाता है। हर प्लगइन को लोड होते ही सत्यापित करके, कॉन्फ़िगरेशन गलत होने पर जल्दी विफल होकर, और लॉग करके कि हर इंटरफ़ेस किस कार्यान्वयन में हल हुआ, सुरक्षा वापस पाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पहले उपयोग पर नहीं, स्टार्टअप पर विफल हों।** बूट के दौरान सभी कॉन्फ़िगर किए गए प्लगइन हल करें ताकि एक खराब मॉड्यूल पाथ डिप्लॉयमेंट को तुरंत रोके।
- **आकार सत्यापित करें।** एक रन-टाइम टाइप गार्ड (या एक स्कीमा) ही आपको मिलने वाली एकमात्र जाँच है; उसे सार्थक बनाएँ।
- **इंटरफ़ेस पैकेज को छोटा और स्थिर रखें।** प्लगइन उस पर निर्भर हैं, इसलिए हर बदलाव किसी के लिए तोड़ने वाला बदलाव है। अगर तीसरे पक्ष इसे लागू करते हैं तो इसका संस्करण स्पष्ट रूप से रखें।
- **हर जगह फ़ैक्टरी कॉल करने के बजाय इंस्टेंस पास करने को प्राथमिकता दें।** बिज़नेस कोड के गहरे भीतर से फ़ैक्टरी कॉल करना उसे एक [सर्विस लोकेटर](../सर्विस-लोकेटर/) में बदल देता है। प्लगइन को कंपोज़िशन रूट पर हल करें और उन्हें इंजेक्ट करें।
- **अपने बंडलर का ध्यान रखें।** गणना किए गए पाथ के साथ डायनामिक `import()` अपने आप बंडल नहीं हो सकता; या तो प्लगइन मॉड्यूल को बंडल के साथ भेजें या हर बिल्ड लक्ष्य के लिए कुंजियों को स्टैटिक इम्पोर्ट से मैप करें।
- **तीसरे पक्ष के प्लगइन को अविश्वसनीय मानें।** इन-प्रोसेस प्लगइन आपके विशेषाधिकारों के साथ चलते हैं। कई तीसरे पक्ष के प्लगइन होस्ट करने वाले सिस्टम अक्सर उन्हें अलग प्रोसेस में अलग करते हैं, जैसा Visual Studio Code अपने एक्सटेंशन होस्ट के साथ करता है।
- **रिज़ॉल्यूशन लॉग करें।** स्टार्टअप पर हर इंटरफ़ेस के लिए एक पंक्ति (“tax -> commercial-engine”) “यह कौन-सा उपयोग कर रहा है?” डीबगिंग के घंटे बचाती है।

## ज्ञात उपयोग

- Fowler का PoEAA उदाहरण एक ID जेनरेटर चुनने के लिए Plugin का उपयोग करता है: टेस्ट के लिए एक इन-मेमोरी काउंटर और प्रोडक्शन में एक डेटाबेस सीक्वेंस।
- Java का `java.util.ServiceLoader` क्लास पाथ पर कॉन्फ़िगरेशन फ़ाइलों से एक सर्विस इंटरफ़ेस के कार्यान्वयन खोजता है; JDBC (Java Database Connectivity) ड्राइवर इसी तरह मिलते हैं।
- webpack और ESLint प्लगइन दस्तावेज़ित इंटरफ़ेस लागू करते हैं और एक कॉन्फ़िगरेशन फ़ाइल में नामित होते हैं।
- Visual Studio Code एक्सटेंशन एक मैनिफ़ेस्ट में योगदान बिंदु घोषित करते हैं और एक अलग एक्सटेंशन होस्ट प्रोसेस में लोड होते हैं।
- ब्राउज़र एक्सटेंशन, ऑडियो प्लग-इन फ़ॉर्मेट, और फ़िल्टर प्लग-इन वाले इमेज एडिटर सभी इसी आकार का पालन करते हैं।

## संबंधित पैटर्न

- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): वह इंटरफ़ेस जिसे एक प्लगइन लागू करता है; प्लगइन वह तंत्र है जो कार्यान्वयन देता है।
- [सर्विस लोकेटर](../सर्विस-लोकेटर/): एक रजिस्ट्री जिससे क्लाइंट सेवाएँ क्वेरी करते हैं; एक प्लगइन फ़ैक्टरी अक्सर उसमें लपेटी जाती है, उन्हीं छिपी-निर्भरता जोखिमों के साथ।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): कंपोज़िशन रूट पर कार्यान्वयन जोड़ने का एक वैकल्पिक तरीका; कंटेनर अक्सर उसी प्रकार का कॉन्फ़िगरेशन पढ़ते हैं।
- [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): प्लगइन-शैली बाइंडिंग के ऊपर रन-टाइम लोडिंग, निलंबन और अनलोडिंग जोड़ता है।
- [माइक्रोकर्नेल आर्किटेक्चर](../माइक्रोकर्नेल-आर्किटेक्चर/): एक न्यूनतम कोर और प्लगइन के आसपास बना एक आर्किटेक्चर।
- [स्ट्रैटेजी](../स्ट्रैटेजी/): कोड द्वारा चुने गए अदला-बदली योग्य एल्गोरिद्म; एक प्लगइन कॉन्फ़िगरेशन द्वारा चुना जाता है।
- [सर्विस स्टब](../सर्विस-स्टब/): एक बाहरी सर्विस का स्थान लेने वाला एक आम टेस्ट-समय प्लगइन।
- [रजिस्ट्री](../रजिस्ट्री/): साझा ऑब्जेक्ट खोजने की एक सुपरिचित जगह, अक्सर प्लगइन इंस्टेंस से भरी।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Plugin पैटर्न का स्रोत। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Plugin”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/plugin.html>
- Martin Fowler, “Separated Interface”, PoEAA कैटलॉग। <https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Martin Fowler, “Inversion of Control Containers and the Dependency Injection pattern”, martinfowler.com, 2004। प्लगइन-शैली सर्विस लोकेशन की डिपेंडेंसी इंजेक्शन से तुलना करता है। <https://martinfowler.com/articles/injection.html>
- Oracle, “ServiceLoader”, Java SE 8 API दस्तावेज़। <https://docs.oracle.com/javase/8/docs/api/java/util/ServiceLoader.html>
- Visual Studio Code दस्तावेज़, “Contribution Points”। <https://code.visualstudio.com/api/references/contribution-points>
- webpack दस्तावेज़, “Plugins”। <https://webpack.js.org/concepts/plugins/>
- Wikipedia, “Plug-in (computing)”। <https://en.wikipedia.org/wiki/Plug-in_(computing)>
