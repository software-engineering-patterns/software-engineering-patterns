---
title: नैनोसर्विसेज़
slug: नैनोसर्विसेज़
category: anti-patterns
kind: anti-pattern
summary: सर्विसें इतनी बारीकी से विभाजित की जाती हैं कि हर एक को चलाने, call करने, और समन्वित करने की लागत इसके द्वारा किए उपयोगी काम से अधिक है।
aliases:
  - नैनोसर्विसेज़
  - नैनो-सेवाएँ
  - प्रति-फ़ंक्शन सेवा
  - Nanoservices
  - Nano-services
  - Function-per-service
tags:
  - microservices
  - distributed-systems
  - service-granularity
  - architecture
related:
  - माइक्रोसर्विस-आर्किटेक्चर
  - डिस्ट्रिब्यूटेड-मोनोलिथ
  - व्यावसायिक-क्षमता-के-अनुसार-विभाजन
  - सबडोमेन-के-अनुसार-विभाजन
  - मॉड्यूलर-मोनोलिथ
  - बाउंडेड-कॉन्टेक्स्ट
  - चैटी-i-o
  - डेटाबेस-पर-सर्विस
---
# नैनोसर्विसेज़

## सारांश

nanoservices इतनी छोटी काटी गई सर्विसें हैं कि हर एक अपने आप में लगभग कुछ नहीं करती। एक अकेला व्यावसायिक operation, जैसे एक cart का मूल्य निर्धारण, एक दर्जन network hops में फैलता है, हर एक अपनी deployment pipeline, monitoring, और on-call rotation के साथ। Arnon Rotem-Gal-Oz, जिन्होंने 2014 में anti-pattern को नाम दिया, ने इसे स्पष्ट रूप से परिभाषित किया: “एक nanoservice एक सर्विस है जिसका overhead (संचार, रखरखाव, इत्यादि) इसकी उपयोगिता से अधिक है।” सिस्टम एक distributed architecture की हर लागत चुकाता है और उस स्वतंत्रता में से बहुत कम पाता है जिसे इसे उचित ठहराना था।

## अन्य नाम

नैनो-सेवाएँ (nano-services), प्रति-फ़ंक्शन सेवा (function-per-service), या बस “बहुत दूर ले जाई गई microservices”। टीमें परिणाम को एक सर्विस चिड़ियाघर या एक death-star diagram के रूप में भी वर्णित करती हैं, उन घने निर्भरता graphs के नाम पर जिन्हें कुछ बड़े संगठनों ने अपनी सर्विस संपदाओं के प्रकाशित किए हैं।

## लक्षण

- **क्षमताओं के नहीं, functions के नाम पर सर्विसें।** `tax-rate-service`, `currency-format-service`, `validate-email-service`, `calculate-discount-service`। हर एक एक अकेला exported function हो सकता है, और कुछ मामलों में यह शाब्दिक रूप से एक है, एक HTTP server में लपेटा।
- **एक अनुरोध, कई hops।** एक अकेली user क्रिया क्रम में पाँच, दस, या बीस सर्विसों को पार करती है। [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) views सीढ़ियों जैसे दिखते हैं।
- **सर्विसें जो हमेशा एक साथ बदलती हैं।** एक नए छूट नियम को discount, pricing, और cart सर्विसों के समन्वित releases चाहिए। कोई उनमें से एक को अकेले deploy नहीं करता।
- **infrastructure तर्क को बौना बनाता है।** एक सर्विस के लिए Dockerfile, Helm chart, CI pipeline, dashboards, और alert नियम इसके व्यावसायिक कोड से लंबे हैं।
- **बातूनी, बारीक APIs।** callers items पर loop करते हैं और प्रति item एक remote call करते हैं, architecture स्तर पर [चैटी I/O](../चैटी-i-o/) anti-pattern।
- **स्वामित्व पतला या लापता है।** engineers से अधिक सर्विसें हैं, इसलिए कई सर्विसों का कोई वास्तविक स्वामी नहीं, केवल एक spreadsheet में एक नाम।
- **plumbing द्वारा खपत latency budgets।** serialization, TLS (Transport Layer Security) handshakes, service-mesh sidecars, और retries गणना से अधिक समय लेते हैं।

## कारण

- **“micro” को एक आकार लक्ष्य मानना।** शब्द नीचे तक की दौड़ को आमंत्रित करता है। टीमें छोटे को बेहतर के बराबर मानती हैं और सफलता को सर्विस गिनती या प्रति सर्विस कोड की पंक्तियों से मापती हैं, यह पूछने के बजाय कि क्या एक सर्विस एक सुसंगत व्यावसायिक क्षमता से map होती है।
- **तकनीकी परत या क्रिया द्वारा विघटन।** [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) के बजाय functions (“validate”, “calculate”, “format”) के साथ विभाजन ऐसी सर्विसें उत्पन्न करता है जो एक अकेला model साझा करती हैं और स्वतंत्र रूप से नहीं बदल सकतीं।
- **बड़ी कंपनियों के आकार की नक़ल।** पचास engineers वाला एक संगठन दो-की-टीम-प्रति-सर्विस layout अपनाता है जो हज़ारों वाली एक कंपनी में काम किया, उस platform निवेश के बिना जिसने इसे वहनीय बनाया। यह architecture पैमाने पर [कार्गो कल्ट प्रोग्रामिंग](../कार्गो-कल्ट-प्रोग्रामिंग/) है।
- **सस्ते deployment platforms।** function-as-a-service platforms और Kubernetes templates एक नई सर्विस को कुछ मिनटों का काम बनाते हैं, इसलिए एक और की सीमांत लागत शून्य लगती है। चलने की लागत बाद में आती है।
- **पुन: उपयोग की ग़लत व्याख्या।** “email सत्यापन तीन जगहों पर उपयोग होता है, इसलिए इसे एक सर्विस होनी चाहिए।” साझा तर्क को एक network निर्भरता के बजाय एक library के रूप में साझा करना कहीं सस्ता है।
- **बहुत छोटी खींची संगठनात्मक सीमाएँ।** [Conway's law](https://en.wikipedia.org/wiki/Conway%27s_law) का पालन करते हुए, बहुत छोटी टीमें या व्यक्तिगत स्वामित्व बहुत छोटी सर्विसें देने की प्रवृत्ति रखते हैं।

## परिणाम

- **हर call विफल हो सकता है।** हर hop [fallacies of distributed computing](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) के अधीन है: network विश्वसनीय नहीं है, latency शून्य नहीं है, और bandwidth अनंत नहीं है। जो पहले एक function call था उसे अब timeouts, retries, और [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) चाहिए।
- **बढ़ती latency और उपलब्धता।** अगर दस सर्विसों को सभी को उत्तर देना है, और हर एक 99.9 प्रतिशत उपलब्ध है, तो श्रृंखला लगभग 99.0 प्रतिशत उपलब्ध है। latency उसी तरह जुड़ती है, और tail latency बदतर जुड़ती है।
- **संगति एक distributed समस्या बन जाती है।** जो data साथ है वह सर्विसों में फैला है, इसलिए जो अपडेट एक database transaction थे उन्हें अब एक [सागा](../सागा/) चाहिए या असंगति स्वीकार करते हैं।
- **परिचालन लागत सर्विस गिनती के साथ बढ़ती है।** हर सर्विस को builds, deployments, secrets, dashboards, alerts, निर्भरता अपग्रेड, और सुरक्षा patches चाहिए। Fowler इसे [microservice premium](https://martinfowler.com/bliki/MicroservicePremium.html) कहते हैं; nanoservices इसे कम लाभ के लिए कई बार चुकाती हैं।
- **बदलाव कठिन होता है, आसान नहीं।** क्योंकि टुकड़े स्वतंत्र नहीं हैं, एक अकेली feature कई repositories को छूती है और एक नृत्य-निर्देशित release चाहिए, जो एक [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/) का परिभाषित लक्षण है।
- **debugging पूरे बेड़े में फैलती है।** एक bug को पुनरुत्पादित करने के लिए स्थानीय रूप से पंद्रह सर्विसें चलानी पड़ सकती हैं, इसलिए developers साझा environments के विरुद्ध परीक्षण करते हैं और टूटन के बारे में देर से सीखते हैं।

## उदाहरण

एक online store एक shopping cart का मूल्य निर्धारित करता है। गणना का हर चरण अपनी सर्विस में रहता है, क्योंकि हर चरण “एक अलग चिंता है”।

```typescript
interface CartLine { sku: string; quantity: number }
interface PricedCart { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number; display: string }

async function call<T>(service: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://${service}.internal${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(500),
  });
  if (!res.ok) throw new Error(`${service} ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function priceCart(customerId: string, region: string, lines: CartLine[]): Promise<PricedCart> {
  // One remote call per line, just to read a price.
  const prices = await Promise.all(
    lines.map((l) => call<{ unitPriceCents: number }>("unit-price-service", "/price", { sku: l.sku })),
  );

  const { subtotalCents } = await call<{ subtotalCents: number }>("subtotal-service", "/sum", {
    lines: lines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: prices[i].unitPriceCents })),
  });
  const { tier } = await call<{ tier: "standard" | "gold" }>("loyalty-tier-service", "/tier", { customerId });
  const { discountCents } = await call<{ discountCents: number }>("discount-service", "/discount", { subtotalCents, tier });
  const { rate } = await call<{ rate: number }>("tax-rate-service", "/rate", { region });
  const { taxCents } = await call<{ taxCents: number }>("tax-amount-service", "/apply", { amountCents: subtotalCents - discountCents, rate });
  const totalCents = subtotalCents - discountCents + taxCents;
  const { display } = await call<{ display: string }>("currency-format-service", "/format", { cents: totalCents, currency: "USD" });

  return { subtotalCents, discountCents, taxCents, totalCents, display };
}
```

आठ पंक्तियों वाला एक cart चौदह network calls करता है, उनमें से छह सख़्त क्रम में। अगर सात सर्विसों में से कोई deploy हो रही है, धीमी है, या ग़लत configured है, तो checkout विफल होता है। एक “दो ख़रीदें, एक मुफ़्त पाएँ” नियम जोड़ने का मतलब subtotal, discount, और संभवतः unit-price सर्विसों को lockstep में बदलना है, क्योंकि नियम को मात्राएँ और कीमतें साथ चाहिए। और `tax-amount-service` एक load balancer के पीछे एक गुणा है: इसका उपलब्धता लक्ष्य, इसका alerting, और इसके निर्भरता अपग्रेड सभी अंकगणित की एक पंक्ति के लिए वास्तविक engineering समय खर्च करते हैं।

## रीफ़ैक्टर किया गया समाधान

उन सर्विसों को merge करें जो एक model साझा करती हैं और एक साथ बदलती हैं एक व्यावसायिक क्षमता से संरेखित एक सर्विस में, यहाँ “pricing”, और चरणों को इसके अंदर सामान्य modules के रूप में रखें। सर्विस सीमाएँ [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) या [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/) से खींचें, क्रिया द्वारा नहीं। currency formatting जैसे साझा helpers एक library बन जाते हैं।

```typescript
// pricing/rules.ts: pure functions, tested without any network.
export type Tier = "standard" | "gold";
export interface PricedLine { sku: string; quantity: number; unitPriceCents: number }

export const subtotal = (lines: PricedLine[]): number =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

export function discount(subtotalCents: number, tier: Tier): number {
  const loyalty = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const volume = subtotalCents > 10_000 ? 500 : 0;
  return loyalty + volume;
}

export const tax = (amountCents: number, rate: number): number => Math.round(amountCents * rate);

// pricing/service.ts: the one pricing service owns its data and its rules.
export interface PricingStore {
  unitPrices(skus: string[]): Promise<Map<string, number>>;
  taxRate(region: string): Promise<number>;
}
export interface CustomerDirectory { tier(customerId: string): Promise<Tier> }

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export class PricingService {
  constructor(private readonly store: PricingStore, private readonly customers: CustomerDirectory) {}

  async priceCart(customerId: string, region: string, lines: { sku: string; quantity: number }[]) {
    const [prices, rate, tier] = await Promise.all([
      this.store.unitPrices(lines.map((l) => l.sku)), // one batched query
      this.store.taxRate(region),
      this.customers.tier(customerId), // the only remote call: a different capability
    ]);
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new Error(`Unknown SKU ${l.sku}`);
      return { ...l, unitPriceCents };
    });
    const subtotalCents = subtotal(priced);
    const discountCents = discount(subtotalCents, tier);
    const taxCents = tax(subtotalCents - discountCents, rate);
    const totalCents = subtotalCents - discountCents + taxCents;
    return { subtotalCents, discountCents, taxCents, totalCents, display: usd.format(totalCents / 100) };
  }
}

// Usage
const pricing = new PricingService(
  {
    unitPrices: async (skus) => new Map(skus.map((s) => [s, 1_500])),
    taxRate: async () => 0.0725,
  },
  { tier: async () => "gold" },
);
pricing.priceCart("cust-42", "US-CA", [{ sku: "MUG-01", quantity: 4 }]).then((p) => console.log(p.display));
```

चौदह calls एक database round trip और ग्राहक क्षमता को एक remote call बन जाते हैं, जो वास्तव में दूसरी टीम का है। एक नया promotion नियम एक function में एक बदलाव है, तेज़ unit tests से कवर, एक deployment में ship किया। pricing एक स्वतंत्र रूप से deploy योग्य सर्विस बनी रहती है, इसलिए आप [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/) के लाभ वहाँ रखते हैं जहाँ वे मायने रखते हैं: अलग स्वामित्व, अलग scaling, और [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/) के अनुसार एक अलग data store।

एक मौजूदा nanoservice संपदा से वहाँ पहुँचने के लिए:

1. **बदलाव coupling map करें।** उन सर्विसों के लिए version-control इतिहास और release notes देखें जो आमतौर पर एक साथ deploy होती हैं। वे merge उम्मीदवार हैं।
2. **runtime coupling map करें।** उन सर्विसों को खोजने के लिए traces का उपयोग करें जो हमेशा एक ही caller द्वारा क्रम में call की जाती हैं और किसी और द्वारा कभी नहीं।
3. **मौजूदा API के पीछे merge करें।** छोटी सर्विसों के कोड को लक्ष्य सर्विस में modules के रूप में ले जाएँ, पुराने endpoints को कुछ समय के लिए पतले forwards के रूप में रखें, और callers को redirect करें।
4. **खोलों को सेवानिवृत्त करें।** एक बार पुराने endpoints पर traffic शून्य तक गिर जाए, उनकी pipelines, dashboards, और alerts हटाएँ। बचत केवल तब वास्तविक है जब infrastructure भी चला जाए।
5. **सामान्य helpers को libraries में बदलें।** formatting, सत्यापन, और समान शुद्ध utilities versioned packages के रूप में ship होती हैं।

अगर आप अनिश्चित हैं कि सीमाएँ कहाँ हैं, तो लागू module सीमाओं के साथ एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) आपको network hops के लिए भुगतान करने से पहले उन्हें सस्ते में खोजने देता है।

## कब उपयोग करें

बहुत छोटी सर्विसें कभी-कभी एक ठोस, जानबूझकर चुनाव हैं:

- **वास्तव में स्वतंत्र, इवेंट-संचालित गोंद।** एक फ़ंक्शन जो अपलोड की गई छवियों का आकार बदलता है या वेबहुक पेलोड अग्रेषित करता है, बिना साझा मॉडल और बिना सिंक्रोनस कॉलरों के, दूसरों को साथ घसीटे बिना एक अकेला छोटा डिप्लॉय योग्य हो सकता है।
- **मौलिक रूप से अलग रनटाइम ज़रूरतें।** एक छोटा टुकड़ा जिसे एक जीपीयू, एक विशेष लाइसेंस, एक अलग सुरक्षा क्षेत्र, या एक अलग स्केलिंग प्रोफ़ाइल चाहिए अपनी प्रक्रिया को उचित ठहरा सकता है भले ही इसका कोड छोटा हो।
- **जोखिम भरी निर्भरताओं का अलगाव।** एक क्रैश-प्रवण नेटिव लाइब्रेरी या एक अविश्वसनीय प्लगइन को अपनी छोटी सेवा में लपेटना इसकी विफलताओं को सीमित करता है।
- **एक मज़बूत प्लेटफ़ॉर्म ओवरहेड को नगण्य बनाता है।** अगर आपके संगठन के पास पहले से परिपक्व, स्वचालित प्रावधान, अवलोकनीयता, और स्वामित्व टूलिंग है, तो एक सेवा का ब्रेक-ईवन आकार छोटा है। यह अभी भी शून्य नहीं है।

## कब उपयोग न करें

- **जब टुकड़े एक domain model साझा करते हैं।** अगर दो सर्विसें एक ही entities का आदान-प्रदान करती हैं और एक साथ बदलती हैं, तो वे आधे में विभाजित एक सर्विस हैं।
- **जब calls synchronous और क्रमिक हैं।** latency और विफलता प्रायिकता अनुरोध पथ पर हर hop के साथ बढ़ती है।
- **जब आपके पास उनके स्वामित्व के लिए लोगों से अधिक सर्विसें हैं।** बिना स्वामी की सर्विसें सड़ती हैं, और उनकी निर्भरताएँ बिना patch के रहती हैं।
- **जब domain नया या अभी भी बदल रहा है।** बहुत जल्दी और बहुत छोटी खींची सीमाएँ हिलाने में महँगी हैं, जैसा Fowler [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html) में तर्क देते हैं।
- **जब “पुन: उपयोग” एकमात्र कारण है।** एक library साझा करें, एक network endpoint नहीं।

## संबंधित पैटर्न

- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह शैली जिससे nanoservices आगे निकल जाती हैं; अच्छी microservices व्यावसायिक क्षमताओं के आसपास आकार की होती हैं।
- [डिस्ट्रिब्यूटेड मोनोलिथ](../डिस्ट्रिब्यूटेड-मोनोलिथ/): nanoservices का सामान्य गंतव्य, जहाँ कई deployables को अभी भी एक साथ release करना होता है। nanoservices बहुत छोटी सर्विसों के बारे में हैं; एक distributed monolith बहुत coupled सर्विसों के बारे में है, और दोनों अक्सर एक साथ होते हैं।
- [व्यावसायिक क्षमता के अनुसार विभाजन](../व्यावसायिक-क्षमता-के-अनुसार-विभाजन/) और [सबडोमेन के अनुसार विभाजन](../सबडोमेन-के-अनुसार-विभाजन/): विघटन रणनीतियाँ जो समझदारी से आकार की सर्विसें उत्पन्न करती हैं।
- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): domain-driven design सीमा जिससे एक सर्विस को आमतौर पर मेल खाना या समाहित करना चाहिए।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): एक कम-लागत विकल्प जो network hops के बिना सीमाएँ रखता है।
- [चैटी I/O](../चैटी-i-o/): प्रदर्शन anti-pattern जो बारीक सर्विसें लगभग हमेशा उत्पन्न करती हैं।
- [डेटाबेस पर सर्विस](../डेटाबेस-पर-सर्विस/): एक अच्छा नियम जो दर्दनाक हो जाता है जब सर्विसें सार्थक data की स्वामी होने के लिए बहुत छोटी हैं।

## संदर्भ और आगे पढ़ने के लिए

- Arnon Rotem-Gal-Oz, “Services, Microservices, Nanoservices: oh my!”, blog post, मार्च 2014। शब्द और इसकी परिभाषा का मूल। <https://arnon.me/2014/03/services-microservices-nanoservices/>
- Arnon Rotem-Gal-Oz, *SOA Patterns*, Manning, 2012। service-oriented architecture युग से सर्विस डिज़ाइन patterns और anti-patterns।
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। <https://martinfowler.com/articles/microservices.html>
- Martin Fowler, “MicroservicePremium”, martinfowler.com, 2015। <https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler, “MonolithFirst”, martinfowler.com, 2015। <https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman, *Building Microservices*, दूसरा संस्करण, O'Reilly Media, 2021। सर्विस आकार, coupling, और कब विभाजित न करें पर चर्चा करता है।
- Neal Ford, Mark Richards, Pramod Sadalage, और Zhamak Dehghani, *Software Architecture: The Hard Parts*, O'Reilly Media, 2021। सर्विस आकार चुनने के लिए granularity disintegrators और integrators को कवर करता है।
- Chris Richardson, “Pattern: Decompose by business capability”, microservices.io। <https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- Wikipedia, “Fallacies of distributed computing”। <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Wikipedia, “Microservices”। <https://en.wikipedia.org/wiki/Microservices>
