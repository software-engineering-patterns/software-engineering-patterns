---
title: माइक्रोकर्नेल आर्किटेक्चर
slug: माइक्रोकर्नेल-आर्किटेक्चर
category: architecture
kind: pattern
summary: केवल आवश्यक तंत्र देने वाला एक छोटा, स्थिर कोर रखें, और फ़ीचर को प्लग-इन मॉड्यूल के रूप में दें जिन्हें कोर खोजता है, लोड करता है, और एक निश्चित अनुबंध के ज़रिए कॉल करता है।
aliases:
  - माइक्रोकर्नेल आर्किटेक्चर
  - माइक्रोकर्नेल
  - प्लग-इन आर्किटेक्चर
  - Microkernel
  - Plug-in architecture
tags:
  - posa
  - extensibility
  - plug-ins
  - modularity
related:
  - प्लगइन
  - कंपोनेंट-कॉन्फ़िगरेटर
  - एक्सटेंशन-इंटरफ़ेस
  - रिफ़्लेक्शन
  - लेयर्ड-आर्किटेक्चर
  - ओपन-क्लोज़्ड-सिद्धांत
  - रूल्स-इंजन
  - ब्रोकर
---
# माइक्रोकर्नेल आर्किटेक्चर

## सारांश

एक माइक्रोकर्नेल आर्किटेक्चर एक सिस्टम को एक न्यूनतम कोर और प्लग-इन मॉड्यूल के एक समूह में बाँटता है। कोर वे कुछ तंत्र देता है जिनकी हर फ़ीचर को ज़रूरत है (पंजीकरण, जीवनचक्र, संचार, साझा सेवाएँ) और कुछ नहीं; प्लग-इन वास्तविक फ़ीचर देते हैं और एक प्रकाशित, वर्ज़न किए गए अनुबंध के ज़रिए कोर से बात करते हैं। आप कोर संपादित करके नहीं, बल्कि प्लग-इन जोड़कर, हटाकर, या अदला-बदली करके सिस्टम को बढ़ाते या अनुकूलित करते हैं।

## अन्य नाम

माइक्रोकर्नेल, प्लग-इन आर्किटेक्चर। Mark Richards और Neal Ford एप्लिकेशन-स्तरीय शैली के लिए “microkernel architecture” का उपयोग करते हैं; नाम ऑपरेटिंग सिस्टम से आता है, जहाँ एक [microkernel](https://en.wikipedia.org/wiki/Microkernel) कर्नेल में केवल शेड्यूलिंग, मेमोरी और मैसेजिंग रखता है और ड्राइवर और फ़ाइल सिस्टम को अलग सर्वर के रूप में चलाता है।

## उद्देश्य

एक न्यूनतम कार्यात्मक कोर को विस्तारित कार्यक्षमता और ग्राहक-विशिष्ट हिस्सों से अलग करके एक सिस्टम को बदलती आवश्यकताओं और कई डिप्लॉयमेंट रूपों के अनुकूल बनाएँ, ताकि हर एक अपने समय पर विकसित हो सके।

## समस्या

कई कैरियर से शिप करने वाले एक रिटेलर के लिए एक ऑर्डर फ़ुलफ़िलमेंट सर्विस की कल्पना करें। पहली रिलीज़ ने एक कैरियर को सपोर्ट किया, उसकी API कॉल सीधे चेकआउट प्रवाह में लिखी हुई। फिर एक दूसरा कैरियर आया, फिर दो शहरों में उसी दिन डिलीवरी के लिए एक क्षेत्रीय कूरियर, फिर भारी वस्तुओं के लिए एक फ़्रेट फ़ॉरवर्डर। हर इंटीग्रेशन ने दर-कोटेशन फ़ंक्शन में अपनी शाखा, अपना लेबल फ़ॉर्मेट, अपनी त्रुटि हैंडलिंग, और अपनी कॉन्फ़िगरेशन कुंजियाँ जोड़ीं।

अब कोर शिपिंग लॉजिक (सबसे सस्ता योग्य विकल्प चुनो, उसे बुक करो, ट्रैकिंग नंबर संग्रहीत करो) चार कैरियर इंटीग्रेशन के बीच दबा है। क्षेत्रीय कूरियर के लिए एक बग फ़िक्स को पूरी सर्विस की एक रिलीज़ चाहिए। एक पार्टनर जो अपना कैरियर इंटीग्रेशन चाहता है उसे कोडबेस fork करना पड़ता है। सबसे-सस्ते-विकल्प नियम के टेस्ट हर कैरियर के लिए मॉक चलाते हैं क्योंकि वे सब एक फ़ंक्शन में जुड़े हैं।

जो अक्सर बदलता है (कैरियर) और जो शायद ही कभी बदलता है (एक शिपमेंट चुनने और बुक करने के नियम) एक ही कोड में रहते हैं। सिस्टम को एक सीवन चाहिए जहाँ नए कैरियर प्लग इन हों।

## संदर्भ और प्रभावी कारक

- **फ़ीचर ग्राहकों, बाज़ारों, या डिप्लॉयमेंट में भिन्न होते हैं।** एक कोर प्रोडक्ट कई कॉन्फ़िगरेशन में बेचा या डिप्लॉय किया जाता है।
- **कोर को स्थिर रहना चाहिए।** प्लग-इन आते-जाते हैं; जिस अनुबंध पर वे निर्भर हैं उसे नहीं बदलना चाहिए।
- **तीसरे पक्ष एक्सटेंशन लिख सकते हैं।** आप उनके कोड की समीक्षा या अपने साथ पुनः कंपाइल नहीं कर सकते।
- **विफलताएँ सीमित रहनी चाहिए।** एक टूटे प्लग-इन को पूरे सिस्टम को नहीं गिराना चाहिए।
- **बहुत छोटा कोर जटिलता को बाहर धकेलता है।** अगर कोर बहुत कम देता है, तो हर प्लग-इन लॉगिंग, कॉन्फ़िगरेशन और retry फिर से लागू करता है।
- **बहुत बड़ा कोर उद्देश्य को विफल करता है।** कोर में जोड़ा गया हर फ़ीचर उसे बदलना और वर्ज़न करना कठिन बनाता है।

## समाधान

सिस्टम को एक कोर और प्लग-इन में अलग करें, और उनके बीच की सीमा को एक स्पष्ट अनुबंध बनाएँ।

POSA1 ऑपरेटिंग-सिस्टम स्वाद का पाँच प्रतिभागियों के साथ वर्णन करती है:

- **माइक्रोकर्नेल**: संचार, संसाधन हैंडलिंग, और प्लग-इन प्रबंधन जैसे कोर तंत्र देता है।
- **आंतरिक सर्वर**: माइक्रोकर्नेल को प्लेटफ़ॉर्म पर निर्भर कार्यक्षमता से बढ़ाते हैं, जैसे डिवाइस ड्राइवर। केवल माइक्रोकर्नेल उन्हें कॉल करता है।
- **बाहरी सर्वर**: सिस्टम का एक विशेष दृश्य लागू करने के लिए माइक्रोकर्नेल का उपयोग करते हैं, जिसे कभी-कभी एक personality कहा जाता है। अलग बाहरी सर्वर एक ही कोर पर अलग API दे सकते हैं।
- **एडैप्टर**: बाहरी सर्वर को क्लाइंट से छिपाते हैं, ताकि क्लाइंट एक स्थिर इंटरफ़ेस देखें।
- **क्लाइंट**: एप्लिकेशन जो एडैप्टर के ज़रिए सेवाओं का उपयोग करते हैं।

एप्लिकेशन-स्तरीय सिस्टम आमतौर पर इसे उन दो भूमिकाओं तक सरल करते हैं जिनका Richards और Ford वर्णन करते हैं:

- **कोर सिस्टम**: सिस्टम चलाने के लिए ज़रूरी न्यूनतम लॉजिक, साथ ही एक प्लग-इन रजिस्ट्री और वह अनुबंध जिसे प्लग-इन लागू करते हैं।
- **प्लग-इन मॉड्यूल**: स्वतंत्र कंपोनेंट जो अनुबंध लागू करते हैं, विशेषीकृत प्रोसेसिंग रखते हैं, और आदर्श रूप से एक-दूसरे पर निर्भर नहीं होते।

अनुबंध डिज़ाइन का हृदय है। यह निर्दिष्ट करता है कि एक प्लग-इन को क्या देना है, कोर बदले में कौन-सी सेवाएँ देता है, और वर्ज़न कैसे तय होते हैं। प्लग-इन एक रजिस्ट्री के ज़रिए खोजे जाते हैं: एक कॉन्फ़िगरेशन फ़ाइल, एक डायरेक्टरी स्कैन, एक पैकेज मैनिफ़ेस्ट, या स्टार्टअप पर स्पष्ट पंजीकरण।

## संरचना

```mermaid
flowchart LR
    Client[Checkout service] --> Core
    subgraph Core["Core system (fulfillment kernel)"]
        Registry[Plug-in registry]
        Contract[[Carrier contract v2]]
        Services[Core services: config, logging]
    end
    Registry --> P1[Parcel carrier plug-in]
    Registry --> P2[Same-day courier plug-in]
    Registry --> P3[Freight plug-in]
    P1 -. implements .-> Contract
    P2 -. implements .-> Contract
    P3 -. implements .-> Contract
    P1 -. uses .-> Services
```

क्लाइंट केवल कोर को कॉल करता है। स्टार्टअप पर, कोर प्लग-इन मैनिफ़ेस्ट लोड करता है, जाँचता है कि हर एक उस अनुबंध वर्ज़न को लक्षित करता है जिसे वह सपोर्ट करता है, उसे कोर सेवाओं के एक हैंडल के साथ सक्रिय करता है, और उसे रजिस्ट्री में दर्ज करता है। जब क्लाइंट शिपिंग कोटेशन माँगता है, तो कोर रिक्वेस्ट को हर उस प्लग-इन तक फैलाता है जो शिपमेंट संभाल सकता है, विफल होने या टाइम आउट होने वालों को अलग करता है, और परिणामों पर कोर नियम (सबसे सस्ता योग्य कोटेशन) लागू करता है।

## उदाहरण

कोर अनुबंध और अपनी दी जाने वाली सेवाएँ परिभाषित करता है। प्लग-इन सक्रियण पर वे सेवाएँ पाते हैं, इसलिए वे कभी कोर के आंतरिक हिस्से इम्पोर्ट नहीं करते।

```typescript
// contract.ts: the only module plug-ins may import.
export const CARRIER_API_VERSION = 2;

export interface Shipment {
  orderId: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
  declaredValueCents: number;
}

export interface Quote {
  carrierId: string;
  serviceLevel: "standard" | "express" | "same-day" | "freight";
  priceCents: number;
  estimatedDays: number;
}

export interface CoreServices {
  config(key: string): string | undefined;
  log(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>): void;
}

export interface CarrierPlugin {
  readonly carrierId: string;
  supports(shipment: Shipment): boolean;
  quote(shipment: Shipment, signal: AbortSignal): Promise<Quote[]>;
  book(shipment: Shipment, quote: Quote): Promise<{ trackingNumber: string }>;
}

export interface PluginManifest {
  name: string;
  apiVersion: number;
  activate(services: CoreServices): CarrierPlugin | Promise<CarrierPlugin>;
}
```

```typescript
// kernel.ts: the core system.
import { CARRIER_API_VERSION, type CarrierPlugin, type CoreServices, type PluginManifest, type Quote, type Shipment } from "./contract.js";

export class FulfillmentKernel {
  private readonly plugins = new Map<string, CarrierPlugin>();

  constructor(private readonly services: CoreServices, private readonly quoteTimeoutMs = 1_500) {}

  async register(manifest: PluginManifest): Promise<void> {
    if (manifest.apiVersion !== CARRIER_API_VERSION) {
      this.services.log("warn", "plug-in skipped: incompatible contract", { name: manifest.name, apiVersion: manifest.apiVersion });
      return;
    }
    const plugin = await manifest.activate(this.services);
    if (this.plugins.has(plugin.carrierId)) throw new Error(`Duplicate carrier id: ${plugin.carrierId}`);
    this.plugins.set(plugin.carrierId, plugin);
    this.services.log("info", "plug-in registered", { name: manifest.name, carrierId: plugin.carrierId });
  }

  async quotes(shipment: Shipment): Promise<Quote[]> {
    const eligible = [...this.plugins.values()].filter((p) => p.supports(shipment));
    const results = await Promise.allSettled(
      eligible.map((p) => p.quote(shipment, AbortSignal.timeout(this.quoteTimeoutMs))),
    );
    return results.flatMap((result, i) => {
      if (result.status === "fulfilled") return result.value;
      // One misbehaving plug-in must not break checkout.
      this.services.log("error", "quote failed", { carrierId: eligible[i]!.carrierId, reason: String(result.reason) });
      return [];
    });
  }

  async shipCheapest(shipment: Shipment): Promise<{ quote: Quote; trackingNumber: string }> {
    const [best] = (await this.quotes(shipment)).sort((a, b) => a.priceCents - b.priceCents);
    if (!best) throw new Error(`No carrier can ship order ${shipment.orderId}`);
    const { trackingNumber } = await this.plugins.get(best.carrierId)!.book(shipment, best);
    return { quote: best, trackingNumber };
  }
}
```

एक प्लग-इन एक अलग मॉड्यूल है, संभवतः एक अलग पैकेज, जो एक मैनिफ़ेस्ट निर्यात करता है:

```typescript
// plugins/same-day-courier.ts
import { CARRIER_API_VERSION, type PluginManifest } from "../contract.js";

const SERVED_PREFIXES = ["941", "100"]; // San Francisco and Manhattan ZIP prefixes

export const manifest: PluginManifest = {
  name: "same-day-courier",
  apiVersion: CARRIER_API_VERSION,
  activate(services) {
    const baseUrl = services.config("SAME_DAY_COURIER_URL") ?? "https://api.courier.example.com";
    return {
      carrierId: "same-day-courier",
      supports: (s) => s.destinationCountry === "US" && SERVED_PREFIXES.some((p) => s.destinationPostalCode.startsWith(p)) && s.weightGrams <= 10_000,
      async quote(s, signal) {
        const res = await fetch(`${baseUrl}/v1/rates?zip=${s.destinationPostalCode}&grams=${s.weightGrams}`, { signal });
        if (!res.ok) throw new Error(`courier rates returned ${res.status}`);
        const { cents } = (await res.json()) as { cents: number };
        return [{ carrierId: "same-day-courier", serviceLevel: "same-day", priceCents: cents, estimatedDays: 0 }];
      },
      async book(s) {
        const res = await fetch(`${baseUrl}/v1/bookings`, { method: "POST", body: JSON.stringify({ orderId: s.orderId }) });
        if (!res.ok) throw new Error(`courier booking returned ${res.status}`);
        return (await res.json()) as { trackingNumber: string };
      },
    };
  },
};
```

स्टार्टअप पर, होस्ट कॉन्फ़िगरेशन से सक्षम प्लग-इन की सूची पढ़ता है और उन्हें गतिशील रूप से लोड करता है:

```typescript
import { FulfillmentKernel } from "./kernel.js";
import type { PluginManifest } from "./contract.js";

const services = {
  config: (key: string) => process.env[key],
  log: (level: string, message: string, fields?: Record<string, unknown>) => console.log(JSON.stringify({ level, message, ...fields })),
};

const kernel = new FulfillmentKernel(services);
const enabled = (process.env.CARRIER_PLUGINS ?? "parcel-carrier,same-day-courier").split(",");

for (const name of enabled) {
  const { manifest } = (await import(`./plugins/${name}.js`)) as { manifest: PluginManifest };
  await kernel.register(manifest);
}

const result = await kernel.shipCheapest({
  orderId: "ord_7781", destinationPostalCode: "94107", destinationCountry: "US", weightGrams: 1_200, declaredValueCents: 4_900,
});
console.log(`Booked ${result.quote.carrierId}, tracking ${result.trackingNumber}`);
```

(यहाँ होस्ट Node.js पर चलता है, जो `process.env` देता है।) एक नया कैरियर एक नई फ़ाइल और एक कॉन्फ़िगरेशन बदलाव है। कर्नेल का सबसे-सस्ता-कोटेशन नियम नकली प्लग-इन के विरुद्ध एक बार टेस्ट होता है।

## कब उपयोग करें

- एक प्रोडक्ट कई रूपों (प्रति ग्राहक, प्रति देश, प्रति संस्करण) में डिप्लॉय होता है जो सुपरिभाषित क्षेत्रों में भिन्न हैं।
- तीसरे पक्षों, या दूसरी टीमों, को उसके सोर्स तक पहुँच के बिना प्रोडक्ट बढ़ाना है।
- परिवर्तनशील हिस्सों का वर्णन एक स्थिर अनुबंध से किया जा सकता है: “एक कैरियर”, “एक फ़ाइल फ़ॉर्मेट”, “एक टैक्स नियम समूह”, “एक language server”।
- आप एक्सटेंशन को कोर से स्वतंत्र रूप से शिप और वर्ज़न करना चाहते हैं।
- प्रोडक्ट-जैसे एप्लिकेशन जैसे IDE, ब्राउज़र, डिज़ाइन टूल, और वर्कफ़्लो इंजन, जहाँ विस्तारशीलता एक फ़ीचर है जिसके लिए उपयोगकर्ता भुगतान करते हैं।

## कब उपयोग न करें

- सिस्टम का एक डिप्लॉयमेंट और एक टीम है, और “प्लग-इन” हमेशा एक साथ शिप होंगे। सामान्य मॉड्यूल और इंटरफ़ेस कम मशीनरी के साथ वही सीवन देते हैं।
- आप अभी नहीं कह सकते कि एक्सटेंशन बिंदु क्या हैं। बहुत जल्दी डिज़ाइन किया गया अनुबंध ग़लत एब्स्ट्रैक्शन को जमा देता है।
- प्लग-इन को एक-दूसरे के डेटा तक गहरी, बातूनी पहुँच चाहिए। वह रजिस्ट्री को एक निर्भरता हब में और अनुबंध को एक रिसने वाले में बदल देता है।
- आपको हर हिस्से की मशीनों में स्वतंत्र स्केलिंग या डिप्लॉयमेंट चाहिए। वह एक [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) की चिंता है; एक माइक्रोकर्नेल आमतौर पर एक डिप्लॉय योग्य इकाई है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नए फ़ीचर कोर छुए बिना प्लग-इन के रूप में आते हैं | अनुबंध डिज़ाइन कठिन है, और उसे बदलना हर प्लग-इन तोड़ता है |
| ग्राहक-विशिष्ट रूप कॉन्फ़िगरेशन हैं, fork नहीं | गतिशील लोडिंग और वर्ज़न जाँचें स्टार्टअप जटिलता जोड़ती हैं |
| प्लग-इन स्वतंत्र रूप से विकसित, टेस्ट और रिलीज़ हो सकते हैं | प्लग-इन आमतौर पर एक प्रोसेस साझा करते हैं, इसलिए सैंडबॉक्सिंग के बिना अलगाव सीमित है |
| एक छोटा कोर समझने, सुरक्षित करने और स्थिर रखने में आसान है | क्रॉस-प्लग-इन फ़ीचर (एक प्लग-इन को दूसरे की ज़रूरत) अटपटे हैं |
| विफलताओं को प्रति प्लग-इन सीमित किया जा सकता है | कोर से होकर अप्रत्यक्षता और फैलाव से प्रदर्शन प्रभावित हो सकता है |

केंद्रीय तनाव कोर का आकार है। कोर में जोड़ी गई हर सेवा प्लग-इन लेखकों का प्रयास बचाती है और कोर को स्थिर रखना कठिन बनाती है। छोड़ी गई हर सेवा कोर को छोटा रखती है और दोहराव को प्लग-इन में धकेलती है। एक अच्छा नियम है किसी क्षमता को कोर में तभी रखना जब अधिकांश प्लग-इन को उसकी ज़रूरत हो और उसके बदलने की संभावना कम हो, और पहली रिलीज़ से अनुबंध को स्पष्ट रूप से वर्ज़न करना।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अनुबंध का वर्ज़न बनाएँ।** हर मैनिफ़ेस्ट में एक API वर्ज़न रखें और बेमेल को अस्वीकार या अनुकूलित करें। माइग्रेशन के दौरान कम से कम एक पिछले वर्ज़न को सपोर्ट करें।
- **सेवाएँ भीतर पास करें, प्लग-इन को कोर इम्पोर्ट न करने दें।** `activate` को एक `CoreServices` ऑब्जेक्ट सौंपना निर्भरता को केवल अनुबंध की ओर इशारा करता रखता है, जो सिस्टम पैमाने पर [डिपेंडेंसी इनवर्ज़न सिद्धांत](../डिपेंडेंसी-इनवर्ज़न-सिद्धांत/) है।
- **विफलताओं को सीमित करें।** उदाहरण की तरह टाइमआउट और `Promise.allSettled` का उपयोग करें। अविश्वसनीय प्लग-इन के लिए, उन्हें एक अलग प्रोसेस, वर्कर, या सैंडबॉक्स में चलाएँ और संदेशों पर बात करें।
- **प्लग-इन को स्वतंत्र रखें।** अगर दो प्लग-इन को सहयोग करना है, तो सहयोग को कोर द्वारा परिभाषित एक अनुबंध के ज़रिए रूट करें।
- **जीवनचक्र मायने रखता है।** कई सिस्टम को `activate`, `deactivate`, और कभी-कभी hot reload चाहिए; उस गतिशील हिस्से के लिए [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/) देखें।
- **Plugin (PoEAA) से अलग करें।** Martin Fowler का [प्लगइन](../प्लगइन/) पैटर्न link time पर कॉन्फ़िगरेशन से एक इंटरफ़ेस का एक कार्यान्वयन चुनने के बारे में है। एक माइक्रोकर्नेल एक कोर और कई एक्सटेंशन के आसपास एक पूरे-सिस्टम संरचना है।

## ज्ञात उपयोग

- Mach, QNX, और L4 परिवार जैसे ऑपरेटिंग सिस्टम एक न्यूनतम कर्नेल रखते हैं और ड्राइवर और सेवाओं को यूज़र स्पेस में चलाते हैं।
- Eclipse IDE एक OSGi रनटाइम पर बना है, जहाँ लगभग हर फ़ीचर, Java टूलिंग सहित, एक प्लग-इन बंडल है।
- Visual Studio Code एक संक्षिप्त एडिटर कोर रखता है और भाषा सपोर्ट और टूल को एक अलग extension host प्रोसेस में चलने वाले एक्सटेंशन के ज़रिए देता है।
- वेब ब्राउज़र एक्सटेंशन API उजागर करते हैं जो तीसरे पक्षों को ब्राउज़र संशोधित किए बिना व्यवहार जोड़ने देते हैं।
- webpack और ESLint जैसे बिल्ड टूल एक कोर इंजन और प्लग-इन और नियमों के आसपास संगठित हैं।

## संबंधित पैटर्न

- [प्लगइन](../प्लगइन/): कॉन्फ़िगरेशन से एक कार्यान्वयन चुनने के लिए छोटा ऑब्जेक्ट-स्तरीय पैटर्न; एक माइक्रोकर्नेल कई प्लग-इन का उपयोग करता है।
- [कंपोनेंट कॉन्फ़िगरेटर](../कंपोनेंट-कॉन्फ़िगरेटर/): कंपोनेंट की रन-टाइम लोडिंग, अनलोडिंग, और पुनः कॉन्फ़िगरेशन जोड़ता है।
- [एक्सटेंशन इंटरफ़ेस](../एक्सटेंशन-इंटरफ़ेस/): एक कंपोनेंट को कई वर्ज़न किए गए इंटरफ़ेस उजागर करने देता है, जो एक प्लग-इन अनुबंध को विकसित करने में मदद करता है।
- [रिफ़्लेक्शन](../रिफ़्लेक्शन/): अनुकूलनीय सिस्टम के लिए दूसरा POSA1 पैटर्न, जो प्लग-इन के बजाय metaobjects के ज़रिए व्यवहार बदलता है।
- [लेयर्ड आर्किटेक्चर](../लेयर्ड-आर्किटेक्चर/): अक्सर कोर के भीतर उपयोग किया जाता है, और भिन्नता को संभालने के तरीके में एक विरोधाभास।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): वह सिद्धांत जिसे माइक्रोकर्नेल एक पूरे सिस्टम के स्तर पर लागू करता है।
- [रूल्स इंजन](../रूल्स-इंजन/): एक विशेषीकृत कोर जहाँ बिज़नेस नियम प्लग-इन की भूमिका निभाते हैं।
- [ब्रोकर](../ब्रोकर/): वितरित संचार के लिए POSA1 पैटर्न, कभी-कभी एक माइक्रोकर्नेल के साथ मिलाया जाता है जब प्लग-इन प्रोसेस के बाहर चलते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। Microkernel पैटर्न अनुकूलनीय सिस्टम के अंतर्गत आता है। <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Mark Richards और Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly, 2020। माइक्रोकर्नेल आर्किटेक्चर शैली पर एक अध्याय शामिल है। <https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Mark Richards, *Software Architecture Patterns*, O'Reilly, 2015। एक छोटी रिपोर्ट जिसने कई एप्लिकेशन डेवलपर को माइक्रोकर्नेल शैली से परिचित कराया।
- Jochen Liedtke, “On µ-Kernel Construction”, *Proceedings of the 15th ACM Symposium on Operating Systems Principles*, 1995।
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002। Plugin पैटर्न।
- Visual Studio Code, “Extension API” दस्तावेज़ीकरण। <https://code.visualstudio.com/api>
- OSGi Working Group, OSGi विनिर्देश। <https://www.osgi.org/>
- Wikipedia, “Microkernel”। <https://en.wikipedia.org/wiki/Microkernel>
- Wikipedia, “Plug-in (computing)”। <https://en.wikipedia.org/wiki/Plug-in_(computing)>
