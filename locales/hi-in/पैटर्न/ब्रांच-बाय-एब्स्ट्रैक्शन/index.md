---
title: ब्रांच बाय एब्स्ट्रैक्शन
slug: ब्रांच-बाय-एब्स्ट्रैक्शन
category: microservices
kind: pattern
summary: एक बड़े component को छोटे, हमेशा-release योग्य चरणों में बदलें, उसके सामने एक abstraction रखकर, उस abstraction के पीछे नया कार्यान्वयन बनाकर, कॉलरों को बदलकर, और फिर पुराना हटाकर।
aliases:
  - ब्रांच बाय एब्स्ट्रैक्शन
  - अमूर्तता द्वारा शाखा
  - बीबीए
  - Branch by Abstraction
  - BbA
tags:
  - refactoring
  - migration
  - trunk-based-development
  - continuous-delivery
  - microservices
related:
  - स्ट्रैंगलर-फ़िग-एप्लिकेशन
  - फ़ीचर-टॉगल
  - पैरेलल-रन
  - ट्रंक-आधारित-डेवलपमेंट
  - लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - डिपेंडेंसी-इंजेक्शन
  - सीम
---
# ब्रांच बाय एब्स्ट्रैक्शन

## सारांश

अमूर्तता द्वारा शाखा आपको एक सिस्टम का एक बड़ा हिस्सा बदलने देती है जबकि हर कोई मुख्य रेखा पर commit करता रहता है और software release योग्य रहता है। आप जिस component को बदलना चाहते हैं उसके सामने एक abstraction परत लाते हैं, हर कॉलर को abstraction की ओर इंगित करते हैं, उसके पीछे नया कार्यान्वयन लिखते हैं, कॉलरों को बदलते हैं (अक्सर एक toggle से), और अंत में पुराना कार्यान्वयन हटाते हैं। “शाखा” कोड में रहती है, version control में नहीं।

## अन्य नाम

बीबीए (BbA)। पॉल हैमंट ने 2007 के एक blog post में यह नाम प्रस्तुत किया, स्टेसी कर्ल को इसे गढ़ने का श्रेय देते हुए और यह नोट करते हुए कि प्रथा स्वयं पुरानी थी। जेज़ हम्बल और मार्टिन फ़ाउलर ने बाद में इसके बारे में लिखा, और सैम न्यूमैन इसे एक monolith से एक सर्विस निकालने के मुख्य तरीक़ों में से एक के रूप में वर्णित करते हैं।

## उद्देश्य

एक गहराई से जड़े component के लंबे प्रतिस्थापन को एक लंबे समय तक चलने वाली version-control शाखा के बिना संभव बनाएँ, ताकि काम लगातार एकीकृत हो, लगातार ship हो, और किसी भी चरण पर रोका या पलटा जा सके।

## समस्या

आपका ऑर्डर प्रबंधन सिस्टम एक 4,000-पंक्ति module से बिक्री कर की गणना करता है जो तब लिखा गया था जब कंपनी एक देश में बेचती थी। इसे checkout से, invoicing से, refund workflow से, और एक रात के reconciliation job से कॉल किया जाता है। बिज़नेस अब बारह देशों में बेचता है, और टीम ने कर गणना को एक अलग टीम के स्वामित्व वाली एक समर्पित कर सर्विस में ले जाने का निर्णय लिया है।

स्पष्ट योजना एक `tax-service-migration` शाखा बनाना, पुराने module को उखाड़ना, नई सर्विस को कॉलें जोड़ना, और सब काम करने पर merge करना है। उस योजना में तीन महीने लगते हैं। उन महीनों के दौरान, दूसरे developers मुख्य रेखा पर checkout और invoicing बदलते रहते हैं। हर सप्ताह migration शाखा वास्तविकता से और दूर भटकती है, merges कठिन होते हैं, और कोई आंशिक काम release नहीं कर सकता क्योंकि यह सब या कुछ नहीं है। जब शाखा अंततः merge होती है, तो वह एक विशाल बदलाव के रूप में आती है जिसकी समीक्षा कठिन और rollback और भी कठिन है। यह [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/) anti-pattern है, और यह ठीक वही है जिससे [trunk-based development](https://en.wikipedia.org/wiki/Trunk-based_development) बचने की कोशिश करता है।

आपको तीन महीने के बदलाव को एक-दिन के बदलावों की एक श्रृंखला के रूप में करने का एक तरीक़ा चाहिए, जिनमें से हर एक को अपने आप merge, टेस्ट, और तैनात किया जा सके।

## संदर्भ और प्रभावी कारक

- **component व्यापक रूप से उपयोग होता है।** कॉलर codebase में फैले हैं, इसलिए आप इसे एक छोटे commit में नहीं बदल सकते।
- **प्रतिस्थापन में सप्ताह या महीने लगते हैं।** आप जो भी करें उसे आधी-अधूरी स्थिति में कई releases से बचना होगा।
- **मुख्य रेखा release योग्य रहनी चाहिए।** continuous integration और continuous delivery उस पर निर्भर हैं।
- **दूसरी टीमें वही कोड बदलती रहती हैं।** काम को एक [शाखा](https://en.wikipedia.org/wiki/Branching_(version_control)) पर अलग करना आज की सुविधा का कल के merge दर्द से व्यापार करता है।
- **आप वापसी का एक रास्ता चाहते हैं।** अगर नया कार्यान्वयन production में ग़लत व्यवहार करे, तो वापस बदलने में मिनट लगने चाहिए, तीन महीने के काम का revert नहीं।
- **abstractions की कुछ लागत है।** एक अतिरिक्त interface और एक अतिरिक्त अप्रत्यक्षता अव्यवस्था है अगर वे अपने उद्देश्य से अधिक जीवित रहें।

## समाधान

शाखा को version control के अंदर के बजाय कोड के अंदर बनाएँ। तकनीक छोटे, व्यक्तिगत रूप से सुरक्षित चरणों के एक अनुक्रम में चलती है:

1. **abstraction लाएँ।** एक interface परिभाषित करें जो पकड़े कि कॉलरों को component से क्या चाहिए। मौजूदा कार्यान्वयन को लपेटें ताकि वह interface को संतुष्ट करे।
2. **कॉलरों को abstraction पर ले जाएँ।** कॉलरों को एक-एक करके concrete module के बजाय interface पर निर्भर करने के लिए बदलें। हर बदलाव एक छोटा refactoring है जो व्यवहार सुरक्षित रखता है, इसलिए वह तुरंत merge और ship हो सकता है।
3. **नया कार्यान्वयन बनाएँ।** उसी interface के पीछे प्रतिस्थापन लिखें। यह तैनात है लेकिन निष्क्रिय, या केवल tests द्वारा उपयोग किया गया।
4. **बदलें।** कॉलों को नए कार्यान्वयन पर route करें, आमतौर पर एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के ज़रिए ताकि आप प्रति tenant, प्रति क्षेत्र, या ट्रैफ़िक के प्रतिशत से बदल सकें, और तुरंत वापस बदल सकें।
5. **पुराना कार्यान्वयन हटाएँ।** एक बार जब नए ने भरोसा अर्जित करने के लिए पर्याप्त समय तक सारा ट्रैफ़िक ढोया हो, तो legacy कोड और toggle हटाएँ।
6. **वैकल्पिक रूप से abstraction हटाएँ।** अगर interface अब अपनी उपयोगिता अर्जित नहीं करता, तो उसे inline करें। अक्सर यह रहता है, क्योंकि यह tests के लिए एक उपयोगी [सीम](../सीम/) बन गया है।

प्रतिभागी हैं:

- **कॉलर**: वह कोड जो पहले सीधे legacy component पर निर्भर था।
- **Abstraction**: वह interface जिसे दोनों कार्यान्वयन संतुष्ट करते हैं। यह वर्णन करता है कि कॉलरों को क्या चाहिए, यह नहीं कि legacy module संयोग से इसे कैसे करता है।
- **Legacy कार्यान्वयन**: मौजूदा component, abstraction को संतुष्ट करने के लिए लपेटा गया।
- **नया कार्यान्वयन**: प्रतिस्थापन, अक्सर एक नई सर्विस के लिए एक client जब लक्ष्य एक microservice निकालना हो।
- **Switch**: वह तंत्र जो run time पर एक कार्यान्वयन चुनता है, आमतौर पर एक toggle-जागरूक wrapper या [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/) कॉन्फ़िगरेशन।

इसे [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) से अलग करें। एक strangler एक सिस्टम की परिधि पर कॉलों को रोकता है (एक HTTP proxy, एक message router) और उन्हें नए कोड की ओर मोड़ता है। अमूर्तता द्वारा शाखा codebase के अंदर काम करती है, इसलिए यह तब फ़िट होती है जब आप जिस चीज़ को बदलना चाहते हैं उसे बाहर से नहीं बल्कि monolith के अंदर से कॉल किया जाता है। दोनों अक्सर एक साथ उपयोग होते हैं। यह [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) से भी भिन्न है, जो अस्थायी रूप से दोनों आकारों का समर्थन करके एक interface या schema को स्थान पर बदलता है; अमूर्तता द्वारा शाखा एक स्थिर interface के पीछे कार्यान्वयन बदलती है।

## संरचना

```mermaid
flowchart LR
    C1[Checkout] --> A
    C2[Invoicing] --> A
    C3[Refunds] --> A
    A[TaxCalculator abstraction] --> S{Toggle-aware switch}
    S -->|flag off| L[Legacy in-process tax module]
    S -->|flag on| N[Tax service client]
    N --> TS[(Tax service)]
```

हर कॉलर `TaxCalculator` abstraction से बात करता है। उसके पीछे, एक switch तय करता है कि कौन सा कार्यान्वयन हर कॉल संभालता है। migration की शुरुआत में switch हमेशा legacy module चुनता है; अंत में यह हमेशा नया client चुनता है, और legacy box हटा दिया जाता है। बीच में, दोनों एक ही समय पर production में मौजूद हैं, जो पूरा मुद्दा है: मुख्य रेखा दोनों “शाखाएँ” रखती है, और toggle उनके बीच चुनता है।

## उदाहरण

ऑर्डर सिस्टम के कॉलर पहले सीधे एक legacy module import करते थे। पहला commit abstraction और legacy कोड के चारों ओर एक adapter लाता है।

```typescript
// tax/tax-calculator.ts
export type TaxCategory = "standard" | "reduced" | "exempt";

export interface TaxableLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
  category: TaxCategory;
}

export interface TaxRequest {
  orderId: string;
  tenantId: string;
  destination: { country: string; region: string; postalCode: string };
  lines: TaxableLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: Array<{ sku: string; taxCents: number }>;
  calculatedBy: "legacy" | "tax-service";
}

export interface TaxCalculator {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

```typescript
// tax/legacy-tax-calculator.ts
import * as legacyTax from "../legacy/tax-engine.js";
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class LegacyTaxCalculator implements TaxCalculator {
  async quote(request: TaxRequest): Promise<TaxQuote> {
    // The legacy engine is synchronous and takes its own record shape.
    const result = legacyTax.computeOrderTax({
      id: request.orderId,
      stateCode: request.destination.region,
      zip: request.destination.postalCode,
      items: request.lines.map((l) => ({
        code: l.sku,
        qty: l.quantity,
        price: l.unitPriceCents / 100,
        exempt: l.category === "exempt",
        reduced: l.category === "reduced",
      })),
    });
    return {
      totalTaxCents: Math.round(result.total * 100),
      lines: result.items.map((i) => ({ sku: i.code, taxCents: Math.round(i.tax * 100) })),
      calculatedBy: "legacy",
    };
  }
}
```

फिर कॉलरों को एक-एक करके ले जाया जाता है, हर एक अपने छोटे commit में। उदाहरण के लिए, Checkout अब legacy engine import करने के बजाय एक `TaxCalculator` प्राप्त करता है:

```typescript
// checkout/checkout-service.ts
import type { TaxCalculator, TaxRequest } from "../tax/tax-calculator.js";

export class CheckoutService {
  constructor(private readonly tax: TaxCalculator) {}

  async totals(request: TaxRequest): Promise<{ subtotalCents: number; taxCents: number }> {
    const subtotalCents = request.lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
    const quote = await this.tax.quote(request);
    return { subtotalCents, taxCents: quote.totalTaxCents };
  }
}
```

सप्ताहों बाद, कर सर्विस मौजूद है। नया कार्यान्वयन उसके लिए एक client है, और एक switch प्रति tenant तय करता है कि कौन सा कार्यान्वयन उपयोग करना है:

```typescript
// tax/tax-service-calculator.ts
import type { TaxCalculator, TaxQuote, TaxRequest } from "./tax-calculator.js";

export class TaxServiceCalculator implements TaxCalculator {
  constructor(private readonly baseUrl: string, private readonly timeoutMs = 1_500) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const response = await fetch(`${this.baseUrl}/v1/quotes`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(request),
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) throw new Error(`tax service returned ${response.status}`);
    const body = (await response.json()) as { total_tax_cents: number; lines: Array<{ sku: string; tax_cents: number }> };
    return {
      totalTaxCents: body.total_tax_cents,
      lines: body.lines.map((l) => ({ sku: l.sku, taxCents: l.tax_cents })),
      calculatedBy: "tax-service",
    };
  }
}

// tax/switching-tax-calculator.ts
export interface FeatureFlags {
  isEnabled(flag: string, context: { tenantId: string }): boolean;
}

export class SwitchingTaxCalculator implements TaxCalculator {
  constructor(
    private readonly legacy: TaxCalculator,
    private readonly replacement: TaxCalculator,
    private readonly flags: FeatureFlags,
  ) {}

  quote(request: TaxRequest): Promise<TaxQuote> {
    const useNew = this.flags.isEnabled("tax-service-cutover", { tenantId: request.tenantId });
    return (useNew ? this.replacement : this.legacy).quote(request);
  }
}
```

composition root एकमात्र स्थान है जो जानता है कि दोनों कार्यान्वयन मौजूद हैं:

```typescript
// main.ts
const flags: FeatureFlags = createFlagClient(process.env.FLAGS_URL ?? "http://flags.internal");
const taxCalculator: TaxCalculator = new SwitchingTaxCalculator(
  new LegacyTaxCalculator(),
  new TaxServiceCalculator(process.env.TAX_SERVICE_URL ?? "http://tax.internal"),
  flags,
);

const checkout = new CheckoutService(taxCalculator);
const invoicing = new InvoicingService(taxCalculator);
const refunds = new RefundService(taxCalculator);

declare function createFlagClient(url: string): FeatureFlags;
```

rollout tenant दर tenant आगे बढ़ता है। जब हर tenant कुछ billing चक्रों के लिए कर सर्विस पर चल चुका हो, तो एक अंतिम commit `LegacyTaxCalculator`, `SwitchingTaxCalculator`, flag, और `legacy/tax-engine` directory हटाता है, और `TaxServiceCalculator` को सीधे composition root में जोड़ता है। (`process` संदर्भ अपनी type परिभाषाओं के साथ स्थापित एक Node.js runtime मानते हैं।)

## कब उपयोग करें

- आप एक ऐसा component बदल रहे हैं जिसे कई कॉलर उपयोग करते हैं, और काम में एक या दो दिन से अधिक लगेगा।
- आपकी टीम trunk-based development या continuous delivery का अभ्यास करती है और migration के दौरान ऐसा करते रहना चाहती है।
- आप एक monolith से कार्यक्षमता एक microservice में निकाल रहे हैं, और कार्यक्षमता एक बाहरी प्रवेश बिंदु के बजाय monolith के अंदर से invoke होती है।
- आप एक library या framework (एक object-relational mapper, एक logging library, एक payment SDK) बदल रहे हैं जो पूरे कोड में उपयोग होता है।
- आप चाहते हैं कि अगर नया कार्यान्वयन production में ग़लत व्यवहार करे तो जल्दी वापस बदलने का विकल्प हो।

## कब उपयोग न करें

- बदलाव इतना छोटा है कि एक अल्पकालिक शाखा में पूरा और merge किया जा सके। abstraction औपचारिकता होगी।
- component तक केवल सिस्टम के बाहर से, HTTP या संदेशों के ज़रिए, पहुँचा जाता है। किनारे पर ट्रैफ़िक मोड़ने वाला एक [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/) सरल है।
- कोई समझदार साझा interface मौजूद नहीं क्योंकि नया डिज़ाइन बदलता है कि कॉलरों को क्या करना होगा, केवल यह नहीं कि यह कैसे किया जाता है। पहले कॉलरों को फिर से डिज़ाइन करें, या interface के ही एक [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) बदलाव की योजना बनाएँ।
- पुराने और नए कार्यान्वयन सुरक्षित रूप से सह-अस्तित्व में नहीं रह सकते, उदाहरण के लिए क्योंकि दोनों एक ही डेटा असंगत प्रारूपों में लिखेंगे और आपके पास उन्हें तालमेल में रखने की कोई योजना नहीं।
- टीम में पूरा करने का अनुशासन नहीं। एक आधी-अधूरी अमूर्तता द्वारा शाखा कोड में अनिश्चित काल तक दो कार्यान्वयन और एक toggle छोड़ती है, जो किसी एक से भी बदतर है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर चरण मुख्य रेखा में merge होता है और release योग्य है | अवधि के लिए एक interface, एक switch, और एक दूसरा कार्यान्वयन जोड़ता है |
| कोई लंबे समय तक चलने वाली शाखा नहीं, इसलिए कोई merge दर्द नहीं | migration के दौरान दोनों कार्यान्वयनों को बनाए रखना और टेस्ट करना होगा |
| वापस बदलना एक toggle पलटना है, revert नहीं | अगर लापरवाही से निकाला गया तो abstraction legacy धारणाएँ रिसा सकता है |
| काम को बिना हानि के रोका और फिर से शुरू किया जा सकता है | अगर कोई सफ़ाई पूरी न करे तो मृत कोड और बासी toggles जमा होते हैं |
| एक [पैरेलल रन](../पैरेलल-रन/) के साथ कार्यान्वयनों की तुलना के लिए एक स्वाभाविक स्थान देता है | component के स्वामित्व वाले डेटा को अपनी migration रणनीति चाहिए हो सकती है |

केंद्रीय तनाव migration के दौरान सुरक्षा और उसके बाद सरलता के बीच है। abstraction और switch मचान हैं: वे हर मध्यवर्ती स्थिति को ship करने योग्य और पलटने योग्य बनाते हैं, और migration समाप्त होने के क्षण वे अव्यवस्था हैं। पैटर्न तभी फ़ायदा देता है जब आप अंतिम हटाने को काम का हिस्सा मानें, उसे schedule करें, और toggle की आयु ट्रैक करें ताकि “अस्थायी” चुपचाप स्थायी न बन जाए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **abstraction को कॉलरों की ओर से डिज़ाइन करें।** interface को कॉलरों की ज़रूरत के इर्द-गिर्द लिखें। अगर आप इसे यांत्रिक रूप से legacy module के public फ़ंक्शनों से निकालते हैं, तो आप पुराने डिज़ाइन को नए में पका देते हैं, और प्रतिस्थापन विचित्रताओं की नक़ल करने लगता है।
- **switch तक commits को व्यवहार-सुरक्षित रखें।** चरण 1 से 3 को कोई अवलोकनीय व्यवहार नहीं बदलना चाहिए। यह उनकी समीक्षा आसान और किसी भी दिन तैनात करना सुरक्षित बनाता है।
- **सूक्ष्म switching को प्राथमिकता दें।** एक प्रति-tenant या प्रति-request toggle आपको पहले ट्रैफ़िक का एक छोटा हिस्सा उजागर करने देता है। feature toggles पर हॉजसन का लेख इन्हें release toggles कहता है और इन्हें अल्पकालिक रखने का तर्क देता है।
- **बदलने से पहले सत्यापित करें।** दोनों कार्यान्वयन चलाएँ और एक [पैरेलल रन](../पैरेलल-रन/) से परिणामों की तुलना करें (न्यूमैन इस संयोजन को “verify branch by abstraction” कहते हैं)। shadow मोड में पाए गए बेमेल की कोई लागत नहीं।
- **डेटा की योजना बनाएँ।** अगर legacy component tables का मालिक है, तो तय करें कि क्या नई सर्विस संक्रमण के दौरान उन्हें पढ़ती है, उन्हें [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) से कॉपी करती है, या switch पर writes संभालती है। कोड abstraction अपने आप डेटा समस्या हल नहीं करता।
- **abstraction के दुर्घटनावश स्थायी बनने पर नज़र रखें।** toggle को एक मालिक और एक समाप्ति तिथि के साथ एक रजिस्टर में ट्रैक करें।
- **पुरानी शैली को बढ़ने से रोकें।** हम्बल एक सहकर्मी का नियम उद्धृत करते हैं: legacy कार्यान्वयन के नए उपयोग कभी न जोड़ें, भले ही वह तेज़ हो। legacy कॉल स्थलों की गिनती बढ़ने पर विफल होने वाली एक build जाँच migration को एक दिशा में चलाती रहती है।
- **दोनों कार्यान्वयनों को एक ही suite के विरुद्ध टेस्ट करें।** interface के लिए एक साझा अनुबंध test अंतरों को जल्दी पकड़ता है।

## ज्ञात उपयोग

- पॉल हैमंट का मूल post हज़ारों classes में Hibernate से iBatis पर जाने को एक ऐसे बदलाव के उदाहरण के रूप में उपयोग करता है जो अन्यथा एक लंबे समय तक चलने वाली शाखा को उचित ठहराता।
- जेज़ हम्बल का 2011 का लेख Go continuous delivery सर्वर के पीछे की टीम का वर्णन करता है जो एक समय में एक repository class करके iBatis से Hibernate पर, और एक समय में एक पृष्ठ करके Velocity templates से JRuby on Rails पर गई, दिन में कई बार mainline पर commit करते हुए।
- सैम न्यूमैन की *Monolith to Microservices* इसे उन सर्विसों को निकालने की एक प्राथमिक तकनीक के रूप में प्रस्तुत करती है जिनकी कार्यक्षमता एक monolith के अंदर गहराई से कॉल की जाती है।
- ट्रंक-बेस्ड डेवलपमेंट साइट (trunkbaseddevelopment.com) इसे एक अकेली मुख्य रेखा पर commit करने वाली टीमों के लिए एक मुख्य प्रथा के रूप में सूचीबद्ध करती है।

## संबंधित पैटर्न

- [स्ट्रैंगलर फ़िग एप्लिकेशन](../स्ट्रैंगलर-फ़िग-एप्लिकेशन/): एक सिस्टम को उसके किनारे पर कॉलें रोककर बदलता है; अमूर्तता द्वारा शाखा codebase के अंदर की कॉलों के लिए वही काम करती है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): पुराने और नए कार्यान्वयन के बीच सामान्य switching तंत्र।
- [पैरेलल रन](../पैरेलल-रन/): abstraction के पीछे दोनों कार्यान्वयन चलाता है और नए पर भरोसा करने से पहले उनके परिणामों की तुलना करता है।
- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): वह workflow जो अमूर्तता द्वारा शाखा को आवश्यक बनाता है और जिसे यह संभव बनाती है।
- [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/): वह anti-pattern जिसे यह तकनीक बदलती है।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): एक interface या schema को संगत चरणों में बदलता है, जबकि अमूर्तता द्वारा शाखा एक स्थिर interface के पीछे कार्यान्वयन बदलती है।
- [डिपेंडेंसी इंजेक्शन](../डिपेंडेंसी-इंजेक्शन/): composition root पर कार्यान्वयन चुनने का एक साफ़ तरीक़ा।
- [सीम](../सीम/): आप जो abstraction लाते हैं वह एक seam है, और यह अक्सर migration के बाद testing के लिए उपयोगी रहता है।

## संदर्भ और आगे पढ़ने के लिए

- Paul Hammant, “Introducing Branch By Abstraction”, paulhammant.com, 2007। <https://paulhammant.com/blog/branch_by_abstraction.html>
- Martin Fowler, “BranchByAbstraction”, martinfowler.com, 2014। <https://martinfowler.com/bliki/BranchByAbstraction.html>
- Jez Humble, “Make Large Scale Changes Incrementally with Branch By Abstraction”, continuousdelivery.com, 2011। <https://continuousdelivery.com/2011/05/make-large-scale-changes-incrementally-with-branch-by-abstraction/>
- Sam Newman, *Monolith to Microservices*, O'Reilly Media, 2019, अध्याय 3। <https://samnewman.io/books/monolith-to-microservices/>
- Paul Hammant और योगदानकर्ता, “Branch by Abstraction”, trunkbaseddevelopment.com। <https://trunkbaseddevelopment.com/branch-by-abstraction/>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato, “ParallelChange”, martinfowler.com, 2014। <https://martinfowler.com/bliki/ParallelChange.html>
- Jez Humble और David Farley, *Continuous Delivery*, Addison-Wesley, 2010।
- Wikipedia, “Trunk-based development”। <https://en.wikipedia.org/wiki/Trunk-based_development>
