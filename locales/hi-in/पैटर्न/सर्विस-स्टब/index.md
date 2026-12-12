---
title: सर्विस स्टब
slug: सर्विस-स्टब
category: enterprise-application
kind: pattern
summary: एक परेशानी वाली बाहरी सर्विस को उसी इंटरफ़ेस के पीछे एक सरल इन-प्रोसेस स्थानापन्न से बदलें, ताकि विकास और टेस्ट तेज़, सस्ते, और पूर्वानुमेय चलें।
aliases:
  - सर्विस स्टब
  - नक़ली सर्विस
  - Service Stub
  - Mock Service
  - Fake Service
tags:
  - testing
  - integration
  - external-services
  - test-doubles
related:
  - गेटवे
  - सेपरेटेड-इंटरफ़ेस
  - प्लगइन
  - टेस्ट-डबल
  - फ़ेक-ऑब्जेक्ट
  - मॉक-ऑब्जेक्ट
  - सर्विस-वर्चुअलाइज़ेशन
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
---
# सर्विस स्टब

## सारांश

एक Service Stub एक बाहरी सर्विस का एक छोटा, स्थानीय कार्यान्वयन है जिसे आपका एप्लिकेशन विकास और टेस्टिंग के दौरान असली चीज़ के बजाय उपयोग कर सकता है। एप्लिकेशन एक इंटरफ़ेस के रूप में परिभाषित एक [गेटवे](../गेटवे/) के ज़रिए सर्विस से बात करता है, और एक कॉन्फ़िगरेशन स्विच तय करता है कि उस इंटरफ़ेस के पीछे असली दूरस्थ क्लाइंट है या stub। stub जल्दी, निर्धारक रूप से, और मुफ़्त उत्तर देता है, इसलिए आप उस सिस्टम की प्रतीक्षा (और उसके लिए भुगतान) करना बंद कर देते हैं जिसे आप नियंत्रित नहीं करते।

## अन्य नाम

नक़ली सर्विस (Mock Service, Fake Service)। Gerard Meszaros की *xUnit Test Patterns* की शब्दावली में, एक Service Stub आमतौर पर या तो एक [test stub](https://en.wikipedia.org/wiki/Test_stub) (डिब्बाबंद उत्तर) या एक Fake Object (एक काम करने वाला लेकिन सरलीकृत कार्यान्वयन) होता है, इस पर निर्भर कि वह कितना लॉजिक ढोता है।

## उद्देश्य

रोज़मर्रा के विकास और स्वचालित टेस्ट से एक धीमी, अविश्वसनीय, महँगी, या अभी-तक-न-बनी बाहरी सर्विस पर निर्भरता हटाएँ, जबकि एप्लिकेशन कोड को production में चलने वाले के समान रखें।

## समस्या

आपका ऑर्डर सिस्टम एक तृतीय-पक्ष कर प्रदाता को कॉल करके बिक्री कर गणित करता है। प्रदाता सटीक है और हज़ारों क्षेत्राधिकार संभालता है, यही कारण है कि आपने उसे ख़रीदा। रोज़-रोज़ उसके साथ काम करना भी एक सिरदर्द है:

- हर कॉल 300 से 800 मिलीसेकंड लेती है, और sandbox वातावरण उससे भी धीमा है।
- sandbox हर कुछ हफ़्तों में रखरखाव के लिए बंद होता है, आमतौर पर एक sprint review के दौरान।
- production में हर कॉल का बिल बनता है, और sandbox का एक मासिक कोटा है जिसे आपकी continuous integration पाइपलाइन दूसरे सप्ताह तक ख़त्म कर देती है।
- उत्तर उन दर तालिकाओं पर निर्भर हैं जिन्हें प्रदाता आपको बताए बिना अपडेट करता है, इसलिए पिछले महीने `8.875%` assert करने वाला एक टेस्ट अब विफल होता है।
- नए डेवलपरों को अपने लैपटॉप पर checkout प्रवाह चलाने से पहले credentials, एक VPN प्रोफ़ाइल, और एक allowlisted IP पता चाहिए।

तो टीम इसके इर्द-गिर्द काम करने लगती है। कुछ टेस्ट “CI में छोड़ें” चिह्नित हैं। कुछ डेवलपर स्थानीय रूप से कर कॉल को टिप्पणी में बदल देते हैं। कुछ टेस्ट sandbox को हिट करते हैं और यादृच्छिक रूप से विफल होते हैं, जो सबको लाल builds अनदेखा करना सिखाता है। checkout कोड, वह हिस्सा जिसके आप वास्तव में मालिक हैं और जिसे पूरी तरह टेस्ट करना है, सबसे कम कवरेज पाता है क्योंकि वह उस हिस्से के ऊपर बैठता है जिसे आप नियंत्रित नहीं कर सकते।

आप जो चाहते हैं वह है production के लिए और जानबूझकर integration tests के एक छोटे समूह के लिए असली एकीकरण रखना, और हर जगह कुछ उबाऊ और स्थानीय उपयोग करना।

## संदर्भ और प्रभावी कारक

- **बाहरी सर्विस आपके नियंत्रण के बाहर हैं।** उनकी latency, उपलब्धता, कोटा, और डेटा किसी और के कार्यक्रम पर बदलते हैं।
- **तेज़ फ़ीडबैक मायने रखता है।** unit और घटक टेस्ट को सेकंडों में चलना है, जो एक तीसरे पक्ष को नेटवर्क कॉल को बाहर करता है।
- **निर्धारकता मायने रखती है।** एक विक्रेता की लाइव दर तालिका पर निर्भर टेस्ट लंबे समय तक एक सटीक मान assert नहीं कर सकता।
- **विश्वसनीयता भी मायने रखती है।** stub जितना अधिक सरल करता है, उतना ही वह असली सर्विस के व्यवहार से बह सकता है, और बग उस अंतर में छिपते हैं।
- **एप्लिकेशन कोड को नहीं जानना चाहिए।** बिज़नेस लॉजिक में `if (isTest)` जाँचें छिड़कना मूल समस्या से बुरा है।
- **कभी-कभी असली सर्विस अभी मौजूद नहीं होती।** दो टीमें समानांतर बनाती हैं, और एक को दूसरी के ship करने से पहले कॉल करने को कुछ चाहिए।

## समाधान

बाहरी सर्विस को एक [गेटवे](../गेटवे/) के पीछे रखें जिसका टाइप एक इंटरफ़ेस है, उस पैकेज में परिभाषित जो उसे उपयोग करता है (एक [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/))। दो कार्यान्वयन लिखें: असली क्लाइंट जो प्रदाता से बात करता है, और एक Service Stub जो स्थानीय रूप से उत्तर देता है। उनके बीच एक जगह, startup पर, कॉन्फ़िगरेशन या एक [प्लगइन](../प्लगइन/) क्रियाविधि से चुनें, ताकि कोई बिज़नेस कोड कभी इस पर शाखा न करे कि उसे कौन सा मिला।

stub को उतना सरल रखें जितना टेस्ट अनुमति दें। *Patterns of Enterprise Application Architecture* (PoEAA) में Martin Fowler की सलाह है कि एक stub आमतौर पर केवल कुछ पंक्तियों का होना चाहिए: हर जगह एक सपाट कर दर अक्सर पर्याप्त है। जब टेस्ट को विशेष व्यवहार चाहिए (एक कर-मुक्त ग्राहक, एक विशिष्ट क्षेत्राधिकार, एक प्रदाता त्रुटि), तो सबसे छोटा hook जोड़ें जो एक टेस्ट को उसे स्थापित करने दे, जैसे एक छूट पंजीकृत करने या अगली कॉल को विफल करने की एक मेथड।

प्रतिभागी:

- **सर्विस इंटरफ़ेस**: वह gateway contract जिस पर एप्लिकेशन निर्भर है, विक्रेता के बजाय आपके डोमेन के शब्दों में व्यक्त।
- **असली gateway**: production कार्यान्वयन जो बाहरी सर्विस को कॉल करता है और उसके responses का अनुवाद करता है।
- **Service Stub**: एक इन-प्रोसेस कार्यान्वयन जो पूर्वानुमेय परिणाम लौटाता है, टेस्ट के लिए वैकल्पिक hooks के साथ।
- **Composition root**: वह अकेली जगह जो तय करती है कि कौन सा कार्यान्वयन जोड़ना है।
- **क्लाइंट**: एप्लिकेशन सर्विस जो इंटरफ़ेस उपयोग करती हैं और कभी नहीं जानतीं कि उनके पास कौन सा कार्यान्वयन है।

## संरचना

```mermaid
classDiagram
    class TaxService {
        <<interface>>
        +quote(request) Promise~TaxQuote~
    }
    class HttpTaxService {
        -baseUrl
        -apiKey
        +quote(request) Promise~TaxQuote~
    }
    class StubTaxService {
        -flatRate
        -exemptCustomers
        +quote(request) Promise~TaxQuote~
        +exempt(customerId)
        +failNextCall(error)
    }
    class CheckoutService {
        +priceOrder(order)
    }
    class Container {
        +createTaxService(config) TaxService
    }
    TaxService <|.. HttpTaxService
    TaxService <|.. StubTaxService
    CheckoutService --> TaxService
    Container ..> HttpTaxService : production
    Container ..> StubTaxService : dev and test
```

`CheckoutService` केवल `TaxService` पर निर्भर है। container एक बार कॉन्फ़िगरेशन पढ़ता है और या तो HTTP क्लाइंट या stub लौटाता है। stub की अतिरिक्त मेथड (`exempt`, `failNextCall`) केवल ठोस क्लास पर मौजूद हैं, इसलिए एक `StubTaxService` रखने वाले टेस्ट उन्हें उपयोग कर सकते हैं जबकि production कोड उन्हें देख भी नहीं सकता।

## उदाहरण

एक ऑर्डर सिस्टम के लिए एक कर gateway। इंटरफ़ेस checkout कोड के पास रहता है; HTTP क्लाइंट और stub दोनों इसे लागू करते हैं।

```typescript
// tax-service.ts: the gateway contract, in domain terms
export interface TaxLine {
  sku: string;
  amountCents: number;
  taxCode: string; // e.g. "GENERAL", "FOOD", "DIGITAL"
}

export interface TaxRequest {
  customerId: string;
  shipTo: { country: string; region: string; postalCode: string };
  lines: TaxLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: { sku: string; taxCents: number; rate: number }[];
}

export class TaxServiceUnavailable extends Error {}

export interface TaxService {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

असली gateway विक्रेता की API में और से अनुवाद करता है:

```typescript
// http-tax-service.ts
import { TaxQuote, TaxRequest, TaxService, TaxServiceUnavailable } from "./tax-service.js";

interface VendorResponse {
  total_tax: string;
  lines: { item_code: string; tax: string; rate: string }[];
}

export class HttpTaxService implements TaxService {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 2_000,
  ) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const res = await fetch(`${this.baseUrl}/v2/transactions/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_code: request.customerId,
        ship_to: request.shipTo,
        lines: request.lines.map((l) => ({
          item_code: l.sku,
          amount: (l.amountCents / 100).toFixed(2),
          tax_code: l.taxCode,
        })),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch((err: unknown) => {
      throw new TaxServiceUnavailable(`tax provider unreachable: ${String(err)}`);
    });

    if (!res.ok) throw new TaxServiceUnavailable(`tax provider returned ${res.status}`);
    const body = (await res.json()) as VendorResponse;
    return {
      totalTaxCents: Math.round(Number(body.total_tax) * 100),
      lines: body.lines.map((l) => ({
        sku: l.item_code,
        taxCents: Math.round(Number(l.tax) * 100),
        rate: Number(l.rate),
      })),
    };
  }
}
```

stub जानबूझकर छोटा है: एक सपाट दर, और दो hooks जिनकी टेस्ट को वास्तव में ज़रूरत है।

```typescript
// stub-tax-service.ts
import { TaxQuote, TaxRequest, TaxService } from "./tax-service.js";

export class StubTaxService implements TaxService {
  private readonly exemptCustomers = new Set<string>();
  private pendingFailure: Error | undefined;

  constructor(private readonly flatRate = 0.1) {}

  exempt(customerId: string): void {
    this.exemptCustomers.add(customerId);
  }

  failNextCall(error: Error): void {
    this.pendingFailure = error;
  }

  async quote(request: TaxRequest): Promise<TaxQuote> {
    if (this.pendingFailure) {
      const error = this.pendingFailure;
      this.pendingFailure = undefined;
      throw error;
    }
    const rate = this.exemptCustomers.has(request.customerId) ? 0 : this.flatRate;
    const lines = request.lines.map((l) => ({
      sku: l.sku,
      taxCents: Math.round(l.amountCents * rate),
      rate,
    }));
    return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
  }
}
```

एक composition root कार्यान्वयन चुनता है। कोडबेस में कुछ और वातावरण की जाँच नहीं करता।

```typescript
// container.ts
import { HttpTaxService } from "./http-tax-service.js";
import { StubTaxService } from "./stub-tax-service.js";
import { TaxService } from "./tax-service.js";

export interface AppConfig {
  taxProvider: "http" | "stub";
  taxBaseUrl?: string;
  taxApiKey?: string;
}

export function createTaxService(config: AppConfig): TaxService {
  if (config.taxProvider === "stub") return new StubTaxService(0.1);
  if (!config.taxBaseUrl || !config.taxApiKey) {
    throw new Error("taxBaseUrl and taxApiKey are required when taxProvider is 'http'");
  }
  return new HttpTaxService(config.taxBaseUrl, config.taxApiKey);
}
```

checkout कोड इंटरफ़ेस पर निर्भर है, और टेस्ट इसे stub के ज़रिए चलाते हैं:

```typescript
// checkout-service.ts
import { TaxService, TaxServiceUnavailable } from "./tax-service.js";

export interface CartLine { sku: string; unitPriceCents: number; quantity: number; taxCode: string }

export class CheckoutService {
  constructor(private readonly tax: TaxService) {}

  async priceOrder(customerId: string, postalCode: string, cart: CartLine[]) {
    const subtotalCents = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
    try {
      const quote = await this.tax.quote({
        customerId,
        shipTo: { country: "US", region: "NY", postalCode },
        lines: cart.map((l) => ({ sku: l.sku, amountCents: l.unitPriceCents * l.quantity, taxCode: l.taxCode })),
      });
      return { subtotalCents, taxCents: quote.totalTaxCents, totalCents: subtotalCents + quote.totalTaxCents, taxEstimated: false };
    } catch (err) {
      if (!(err instanceof TaxServiceUnavailable)) throw err;
      // Let the customer continue; tax is finalized at capture time.
      return { subtotalCents, taxCents: 0, totalCents: subtotalCents, taxEstimated: true };
    }
  }
}

// checkout-service.test.ts (node:test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { StubTaxService } from "./stub-tax-service.js";
import { CartLine, CheckoutService } from "./checkout-service.js";
import { TaxServiceUnavailable } from "./tax-service.js";

const cart: CartLine[] = [{ sku: "MUG-01", unitPriceCents: 1_250, quantity: 2, taxCode: "GENERAL" }];

test("adds tax at the stub's flat rate", async () => {
  const checkout = new CheckoutService(new StubTaxService(0.1));
  const priced = await checkout.priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxCents, 250);
  assert.equal(priced.totalCents, 2_750);
});

test("exempt customers pay no tax", async () => {
  const tax = new StubTaxService(0.1);
  tax.exempt("charity-7");
  const priced = await new CheckoutService(tax).priceOrder("charity-7", "10001", cart);
  assert.equal(priced.taxCents, 0);
});

test("falls back to an estimate when the provider is down", async () => {
  const tax = new StubTaxService();
  tax.failNextCall(new TaxServiceUnavailable("simulated outage"));
  const priced = await new CheckoutService(tax).priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxEstimated, true);
});
```

ध्यान दें कि outage टेस्ट विक्रेता के sandbox के विरुद्ध लगभग असंभव होता। एक stub के साथ यह तीन पंक्तियाँ है।

## कब उपयोग करें

- बाहरी सर्विस धीमी, rate-limited, प्रति कॉल बिल की जाने वाली, या अपने टेस्ट वातावरण में अस्थिर है।
- आपको निर्धारक उत्तर चाहिए ताकि टेस्ट सटीक मान assert कर सकें।
- आप विफलता रास्ते (timeouts, त्रुटि responses, आंशिक डेटा) चलाना चाहते हैं जिन्हें असली सर्विस माँग पर शायद ही कभी पैदा करती है।
- असली सर्विस अभी भी एक दूसरी टीम द्वारा बनाई जा रही है, और आप इंटरफ़ेस पर सहमत हो गए हैं।
- नए डेवलपरों को बिना credentials या नेटवर्क पहुँच के एप्लिकेशन स्थानीय रूप से चलाने में सक्षम होना चाहिए।
- आप अपने सिस्टम का demo या load test कर रहे हैं और प्रदाता पर भार डालना या उसके लिए भुगतान नहीं करना चाहते।

## कब उपयोग न करें

- जिस चीज़ को आपको सबसे अधिक सत्यापित करना है वह स्वयं एकीकरण है: अनुरोध फ़ॉर्मेट, प्रमाणीकरण, त्रुटि कोड। उसके लिए contract tests या असली sandbox के विरुद्ध एक छोटा suite उपयोग करें।
- सर्विस तेज़, मुफ़्त, स्थानीय, और विश्वसनीय है (उदाहरण के लिए एक डेटाबेस जिसे आप एक container में चलाते हैं)। एक असली इंस्टेंस कम लागत पर आपको अधिक भरोसा देता है।
- सर्विस के व्यवहार को विश्वसनीय रूप से दोहराने में लगभग उतना ही कोड लगेगा जितना स्वयं सर्विस में। तब आप एक दूसरा प्रोडक्ट बनाए रख रहे हैं, और stub बहेगा।
- आपको जाँचना है कि आपके कोड को कैसे कॉल किया गया (सटीक arguments, कॉल गिनती)। वह एक [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/) या test spy है, अलग लक्ष्यों वाला एक अलग टूल।
- अलग भाषाओं में लिखे कई एप्लिकेशन को वही स्थानापन्न चाहिए। नेटवर्क-स्तरीय [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) उन सभी को एक जगह से परोसता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| टेस्ट बिना नेटवर्क या credentials के मिलीसेकंड में चलते हैं। | stub असली सर्विस से बह सकता है और एकीकरण बग छिपा सकता है। |
| उत्तर निर्धारक हैं और assert करने में आसान। | सरलीकृत व्यवहार (एक सपाट दर) डोमेन बग को पार होने दे सकता है। |
| विफलता मोड माँग पर ट्रिगर किए जा सकते हैं। | हर नई टेस्ट ज़रूरत आपको stub में लॉजिक जोड़ने को ललचाती है। |
| टीमें एक सहमत इंटरफ़ेस के विरुद्ध समानांतर काम कर सकती हैं। | एक gateway इंटरफ़ेस और एक composition root चाहिए, जो कुछ कोडबेस में नहीं होते। |
| कोई प्रति-कॉल लागत, कोटा, या sandbox outages नहीं। | झूठा भरोसा देता है अगर कुछ भी कभी असली क्लाइंट को नहीं चलाता। |

केंद्रीय तनाव सरलता बनाम विश्वसनीयता है। एक stub तुच्छ होकर अपनी जगह कमाता है: एक सपाट दर, एक निश्चित response, विफल करने का एक स्विच। आपके द्वारा जोड़ा यथार्थवाद का हर हिस्सा किसी टेस्ट को अधिक विश्वसनीय और stub को सही रखने में अधिक महँगा बनाता है। रास्ता यह है कि stub से एकीकरण साबित करने को कहना बंद करें। stub को अपना लॉजिक कवर करने दें, और एकीकरण को अलग से असली सर्विस के विरुद्ध एक पतले suite से या [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) से कवर करें जो उसे स्थिर करते हैं जिस पर आप निर्भर हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इंटरफ़ेस अपने शब्दों में डिज़ाइन करें।** अगर `TaxService` विक्रेता के JSON की नक़ल करता है, तो stub को भी विक्रेता की नक़ल करनी होगी। एक डोमेन-आकार का इंटरफ़ेस दोनों कार्यान्वयन को छोटा रखता है और आपको बाद में विक्रेता बदलने देता है।
- **स्विच एक जगह रखें।** कॉन्फ़िगरेशन और एक factory, या नाम से लोड किया एक [प्लगइन](../प्लगइन/), पर्याप्त है। बिखरी वातावरण जाँचों से बचें।
- **टेस्ट hooks को स्पष्ट और स्थानीय बनाएँ।** `exempt` और `failNextCall` जैसी मेथड ठोस stub क्लास पर आती हैं, इंटरफ़ेस पर नहीं, ताकि production कोड उन्हें कॉल न कर सके। टेस्ट के बीच स्टेट लीक होने से बचने के लिए हर टेस्ट के लिए एक नया stub बनाएँ।
- **दोनों के विरुद्ध वही टेस्ट चलाएँ।** `StubTaxService` और `HttpTaxService` पर parameterized एक साझा contract test suite बहाव देखने का सबसे सस्ता तरीका है। अगर sandbox धीमा है तो HTTP आधे को रात में या releases से पहले चलाएँ।
- **stub को कभी ग़लती से ship न करें।** startup पर तेज़ी से विफल हों जब production कॉन्फ़िगरेशन stub चुने, और लॉग करें कि कौन सा कार्यान्वयन चुना गया।
- **Stub, fake, या mock?** अगर स्थानापन्न डिब्बाबंद मान लौटाता है, तो यह Meszaros के अर्थ में एक stub है। अगर यह स्टेट रखता है और सर्विस के एक छोटे संस्करण की तरह व्यवहार करता है (एक इन-मेमोरी भुगतान बहीखाता जो captured charges याद रखता है), तो यह एक [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/) है। Fowler का Service Stub दोनों को कवर करता है; [टेस्ट डबल](../टेस्ट-डबल/) प्रविष्टि पूर्ण वर्गीकरण समझाती है।
- **प्रक्रिया-बाहर रूपांतर।** जब आप क्लाइंट कोड नहीं बदल सकते, या स्वयं HTTP परत को stub करना चाहते हैं, तो इसके बजाय एक stub सर्वर चलाएँ। वह [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/) में बदल जाता है: विचार वही है, लेकिन seam एक इंटरफ़ेस के बजाय नेटवर्क है।

## ज्ञात उपयोग

- Fowler का PoEAA उदाहरण एक सपाट दर से stub की गई एक बिक्री कर सर्विस है, बाद में छूट वाले राज्यों को संभालने के लिए बढ़ाई गई।
- [WireMock](https://wiremock.org/) और [Mountebank](https://www.mbtest.dev/) आपके एप्लिकेशन द्वारा कॉल की जाने वाली सर्विस के लिए stub किए HTTP responses परोसते हैं, पैटर्न का प्रक्रिया-बाहर रूप।
- [Mock Service Worker](https://mswjs.io/) ब्राउज़रों और Node.js में `fetch` को रोकता है ताकि front-end कोड विकास और टेस्ट के दौरान stub की APIs के विरुद्ध चल सके।
- भुगतान प्रदाता आमतौर पर विशेष कार्ड नंबरों के साथ टेस्ट मोड देते हैं जो हमेशा सफल या हमेशा अस्वीकार होते हैं, उसी विचार का एक विक्रेता-होस्टेड रूपांतर।

## संबंधित पैटर्न

- [गेटवे](../गेटवे/): बाहरी सर्विस पर इंटरफ़ेस जिसे stub लागू करता है।
- [सेपरेटेड इंटरफ़ेस](../सेपरेटेड-इंटरफ़ेस/): gateway contract को क्लाइंट के पैकेज में रखता है ताकि कार्यान्वयन बदल सकें।
- [प्लगइन](../प्लगइन/): चुने गए कार्यान्वयन को compile time के बजाय कॉन्फ़िगरेशन समय पर जोड़ता है।
- [टेस्ट डबल](../टेस्ट-डबल/): सामान्य परिवार; Service Stub एक बाहरी सर्विस की सीमा पर एक test double है।
- [फ़ेक ऑब्जेक्ट](../फ़ेक-ऑब्जेक्ट/): एक stateful, काम करने वाला स्थानापन्न; service stub का एक समृद्ध प्रकार।
- [मॉक ऑब्जेक्ट](../मॉक-ऑब्जेक्ट/): उत्तर देने के बजाय अंतःक्रियाओं को सत्यापित करता है।
- [सर्विस वर्चुअलाइज़ेशन](../सर्विस-वर्चुअलाइज़ेशन/): वही विचार नेटवर्क स्तर पर लागू, टीमों और भाषाओं में साझा।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): असली प्रदाता को आपकी अपेक्षाओं के विरुद्ध जाँचकर stubs को ईमानदार रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। अध्याय 18, “Base Patterns”, Service Stub का वर्णन करता है। <https://martinfowler.com/books/eaa.html>
- Martin Fowler, “Service Stub”, Catalog of Patterns of Enterprise Application Architecture। <https://martinfowler.com/eaaCatalog/serviceStub.html>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। Test Stub, Fake Object, और दूसरे test doubles परिभाषित करती है। <http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler, “Mocks Aren't Stubs”, martinfowler.com, 2007। <https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler, “TestDouble”, martinfowler.com, 2006। <https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman और Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009। तृतीय-पक्ष सर्विस को प्रतिस्थापित करने से पहले उन्हें अपने इंटरफ़ेस के पीछे लपेटना कवर करती है।
- Pact दस्तावेज़ीकरण, consumer-driven contract testing। <https://docs.pact.io/>
- Wikipedia, “Test stub”। <https://en.wikipedia.org/wiki/Test_stub>
