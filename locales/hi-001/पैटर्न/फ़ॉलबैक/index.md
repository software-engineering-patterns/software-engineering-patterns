---
title: फ़ॉलबैक
slug: फ़ॉलबैक
category: resilience
kind: pattern
summary: जब एक ऑपरेशन विफल हो, तो त्रुटि प्रसारित करने के बजाय एक तैयार वैकल्पिक परिणाम लौटाएँ, जैसे एक cached मान, एक डिफ़ॉल्ट, या एक सरल गणना।
aliases:
  - फ़ॉलबैक
  - वैकल्पिक उत्तर
  - Fallback
  - Fallback Response
  - Plan B
tags:
  - fault-tolerance
  - distributed-systems
  - error-handling
related:
  - सर्किट-ब्रेकर
  - ग्रेसफ़ुल-डिग्रेडेशन
  - टाइमआउट
  - रीट्राई
  - फ़ेलओवर
  - स्टैटिक-स्टेबिलिटी
  - स्पेशल-केस
  - कैश-असाइड
---
# फ़ॉलबैक

## सारांश

एक fallback वह उत्तर है जो आप देते हैं जब वास्तविक उत्तर उपलब्ध नहीं। जब एक कॉल विफल होती है, time out होती है, या एक circuit breaker द्वारा अस्वीकार होती है, तो caller पहले से तैयार एक विकल्प लौटाता है: अंतिम ज्ञात अच्छा मान, एक समझदार डिफ़ॉल्ट, एक ख़ाली लेकिन वैध परिणाम, या एक सस्ते पथ का output। उपयोगकर्ता को कुछ उपयोगी मिलता है, और विफलता स्थानीय रहती है।

## अन्य नाम

फ़ॉलबैक उत्तर (fallback response), प्लान बी (Plan B)। Hystrix ने इसे बनाने वाली method को `getFallback` कहा।

## उद्देश्य

एक अकेली निर्भरता की विफलता को सीमित करें, पहले से परिभाषित करके कि एक स्वीकार्य विकल्प परिणाम कैसा दिखता है, और उस विकल्प को ऐसे तरीक़े से लौटाकर जिसे बाक़ी सिस्टम पहचान सके।

## समस्या

एक online दुकान में एक product विवरण पेज पाँच सर्विसों को कॉल करता है: catalog, pricing, इन्वेंटरी, reviews, और recommendations। एक शाम recommendations सर्विस time out होने लगती है। पेज handler सभी पाँच कॉलों की एक साथ प्रतीक्षा करता है, इसलिए जब recommendations throw करता है, तो पूरा पेज एक `500` लौटाता है। ग्राहक एक product देख भी नहीं सकते, ख़रीदना तो दूर, क्योंकि एक “आपको यह भी पसंद आ सकता है” carousel टूटा है।

त्रुटि प्रबंधन तकनीकी रूप से सही है: कुछ विफल हुआ, और विफलता रिपोर्ट हुई। यह व्यावसायिक रूप से बेतुका भी है। पेज का महत्व का एक स्पष्ट पदानुक्रम है, और कोड उसे व्यक्त नहीं करता। किसी ने तय नहीं किया कि recommendations के बिना पेज को क्या करना चाहिए, इसलिए डिफ़ॉल्ट “कुछ काम नहीं करता” बन गया।

सुधार यह है कि वह निर्णय स्पष्ट रूप से, प्रति निर्भरता, लें: recommendations के बिना, एक cached सूची से bestsellers दिखाएँ; reviews के बिना, reviews खंड छिपाएँ; live इन्वेंटरी के बिना, “checkout पर उपलब्धता जाँचें” दिखाएँ; pricing के बिना, विफल हों, क्योंकि एक ग़लत क़ीमत दिखाना कुछ न दिखाने से बदतर है।

## संदर्भ और प्रभावी कारक

- **निर्भरताएँ स्वतंत्र रूप से विफल होती हैं।** कई downstream कॉलों वाली एक सर्विस में, अधिकांश समय कोई न कोई निर्भरता घटी होती है।
- **उपयोगकर्ता आंशिक उत्तरों को महत्व देते हैं।** एक carousel के बिना एक पेज एक त्रुटि पेज से कहीं बेहतर है।
- **कुछ डेटा कभी प्रतिस्थापित नहीं होना चाहिए।** एक बासी क़ीमत, एक डिफ़ॉल्ट account शेष, या एक अनुमानित प्राधिकरण निर्णय वास्तविक नुक़सान कर सकता है।
- **fallbacks शायद ही कभी चलाए जाते हैं।** केवल एक outage के दौरान चलने वाला कोड वह कोड है जिसके एक outage के दौरान काम करने की सबसे कम संभावना है।
- **fallbacks भी विफल हो सकते हैं।** एक fallback जो दूसरी remote सर्विस को कॉल करता है उसके मूल वाले ही विफलता मोड हैं।
- **callers को जानना चाहिए।** एक fallback को पूरी तरह छिपाना सिस्टम को स्वस्थ दिखाता है जब वह नहीं है, और caches या downstream निर्णयों को ज़हरीला कर सकता है।

## समाधान

एक गैर-महत्वपूर्ण निर्भरता पर हर कॉल को ऐसे लपेटें कि, विफलता पर, यह throw करने के बजाय एक विकल्प लौटाए। विकल्प product मालिकों के साथ मिलकर तय करें, क्योंकि यह तकनीकी से अधिक एक बिज़नेस निर्णय है।

fallback के आम प्रकार, मोटे तौर पर सबसे से सबसे कम उपयोगी तक:

- **अंतिम ज्ञात अच्छा मान।** सबसे हाल के सफल response की एक cached कॉपी परोसें, संभवतः बासी। catalogs, कॉन्फ़िगरेशन, और recommendations के लिए अच्छा काम करता है।
- **स्थिर या पूर्व-गणित डिफ़ॉल्ट।** bestsellers की एक चुनी सूची, एक डिफ़ॉल्ट shipping अनुमान, एक सामान्य banner।
- **सस्ती गणना।** एक machine learning model की जगह एक सरल नियम-आधारित उत्तर, या एक remote कॉल की जगह एक स्थानीय अनुमान।
- **ख़ाली लेकिन वैध परिणाम।** एक ख़ाली सूची, अक्सर एक [स्पेशल केस](../स्पेशल-केस/) object के रूप में बनी, ताकि caller बिना विशेष प्रबंधन के “कोई recommendations नहीं” render कर सके।
- **स्थगित क्रिया।** request स्वीकार करें और उसे बाद में पूरा करें, जैसे एक भुगतान या एक email को कतार में लगाना।
- **एक स्पष्ट त्रुटि के साथ तेज़ी से विफल।** उस डेटा के लिए जो सही होना चाहिए, सही fallback एक स्पष्ट, अच्छी तरह वर्णित विफलता है।

प्रतिभागी हैं:

- **Caller**: वह कोड जिसे एक परिणाम चाहिए।
- **प्राथमिक ऑपरेशन**: सामान्य पथ, आमतौर पर एक [टाइमआउट](../टाइमआउट/) से और अक्सर एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) से संरक्षित।
- **Fallback प्रदाता**: विकल्प बनाता है। इसे स्थानीय, तेज़, और प्राथमिक की तरह विफल होने में असमर्थ होना चाहिए।
- **परिणाम चिह्नक**: एक फ़ील्ड या टाइप जो caller को बताता है कि उसे वास्तविक उत्तर मिला या विकल्प।

Fallback एक प्रति-कॉल तंत्र है। [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) सिस्टम-व्यापी रणनीति है जो तय करती है कि कौन सी सुविधाएँ घटाई जा सकती हैं, और fallbacks उसके मुख्य उपकरणों में से एक हैं। [फ़ेलओवर](../फ़ेलओवर/) फिर अलग है: यह एक ही request को उसी सर्विस की एक अतिरेक कॉपी पर भेजता है, एक पूरे उत्तर की अपेक्षा करते हुए, जबकि एक fallback एक कमतर स्वीकार करता है।

## संरचना

```mermaid
flowchart TD
    A[Caller] --> B[Primary call with timeout]
    B -->|success| C[Store as last known good]
    C --> D[Return result, source: live]
    B -->|error, timeout, or circuit open| E{Last known good available and fresh enough?}
    E -->|yes| F[Return cached result, source: stale]
    E -->|no| G[Return static default, source: default]
```

caller हमेशा wrapper से गुज़रता है। एक सफल कॉल एक दुष्प्रभाव के रूप में अंतिम ज्ञात अच्छी कॉपी ताज़ा करती है, इसलिए fallback सामान्य ट्रैफ़िक द्वारा लगातार बनाए रखा जाता है। विफलता पर, wrapper विकल्पों की एक छोटी श्रृंखला से नीचे चलता है और परिणाम को इससे चिह्नित करता है कि वह कहाँ से आया।

## उदाहरण

नीचे का helper एक timeout के साथ एक प्राथमिक ऑपरेशन चलाता है और fallbacks की एक श्रृंखला पर चलता है। हर परिणाम अपना `source` ढोता है, इसलिए पेज उसके अनुसार render कर सकता है और metrics गिन सकते हैं कि हर पथ कितनी बार उपयोग होता है।

```typescript
export type ResultSource = "live" | "stale" | "default";

export interface Sourced<T> {
  value: T;
  source: ResultSource;
  error?: unknown;
}

export interface FallbackOptions<T> {
  name: string;
  timeoutMs: number;
  lastKnownGood?: { get(): T | undefined; set(value: T): void };
  defaultValue: () => T;
  shouldFallback?: (error: unknown) => boolean;
  onFallback?: (name: string, source: ResultSource, error: unknown) => void;
}

export async function withFallback<T>(
  primary: (signal: AbortSignal) => Promise<T>,
  options: FallbackOptions<T>,
): Promise<Sourced<T>> {
  try {
    const value = await primary(AbortSignal.timeout(options.timeoutMs));
    options.lastKnownGood?.set(value);
    return { value, source: "live" };
  } catch (error) {
    if (options.shouldFallback && !options.shouldFallback(error)) throw error;

    const cached = options.lastKnownGood?.get();
    if (cached !== undefined) {
      options.onFallback?.(options.name, "stale", error);
      return { value: cached, source: "stale", error };
    }
    options.onFallback?.(options.name, "default", error);
    return { value: options.defaultValue(), source: "default", error };
  }
}

export class TtlCache<T> {
  private entry?: { value: T; storedAt: number };

  constructor(private readonly maxAgeMs: number, private readonly now: () => number = Date.now) {}

  get(): T | undefined {
    if (!this.entry || this.now() - this.entry.storedAt > this.maxAgeMs) return undefined;
    return this.entry.value;
  }

  set(value: T): void {
    this.entry = { value, storedAt: this.now() };
  }
}
```

यहाँ product पेज है। recommendations और reviews के fallbacks हैं; pricing के जानबूझकर नहीं। recommendations कल के bestsellers पर fallback करती हैं, जिन्हें एक तैनाती चरण सर्विस के अपने bundle में लिखता है ताकि fallback की कोई remote निर्भरता न हो।

```typescript
interface ProductSummary { sku: string; name: string; imageUrl: string }
interface Review { author: string; rating: number; text: string }
interface Price { amountCents: number; currency: string }

const BESTSELLERS: readonly ProductSummary[] = loadBundledBestsellers();
const recommendationCache = new Map<string, TtlCache<ProductSummary[]>>();

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

function cacheFor(sku: string): TtlCache<ProductSummary[]> {
  let cache = recommendationCache.get(sku);
  if (!cache) recommendationCache.set(sku, (cache = new TtlCache<ProductSummary[]>(6 * 60 * 60 * 1000)));
  return cache;
}

const logFallback = (name: string, source: ResultSource, error: unknown) =>
  metrics.increment("fallback_used_total", { dependency: name, source, error: String(error) });

async function loadProductPage(sku: string) {
  const [price, recommendations, reviews] = await Promise.all([
    // No fallback: a wrong price is worse than no page.
    getJson<Price>(`https://pricing.internal/v1/prices/${sku}`, AbortSignal.timeout(800)),
    withFallback(
      (signal) => getJson<ProductSummary[]>(`https://recs.internal/v1/similar/${sku}`, signal),
      {
        name: "recommendations",
        timeoutMs: 300,
        lastKnownGood: cacheFor(sku),
        defaultValue: () => BESTSELLERS.filter((p) => p.sku !== sku).slice(0, 8),
        onFallback: logFallback,
      },
    ),
    withFallback(
      (signal) => getJson<Review[]>(`https://reviews.internal/v1/products/${sku}/reviews`, signal),
      {
        name: "reviews",
        timeoutMs: 400,
        defaultValue: () => [],
        // A 404 means "no reviews yet", which is a real answer, not a failure.
        shouldFallback: (error) => !(error instanceof HttpError && error.status === 404),
        onFallback: logFallback,
      },
    ),
  ]);

  return {
    sku,
    price,
    recommendations: recommendations.value,
    recommendationsTitle: recommendations.source === "live" ? "You might also like" : "Popular right now",
    reviews: reviews.value,
    reviewsUnavailable: reviews.source !== "live",
  };
}

declare function loadBundledBestsellers(): ProductSummary[];
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

ध्यान दें कि डिफ़ॉल्ट सूची परोसते समय पेज अपने शब्द कैसे बदलता है, और “अभी तक कोई reviews नहीं” के बजाय “reviews अस्थायी रूप से अनुपलब्ध हैं” दिखाता है। fallback ईमानदार है। व्यवहार में, reviews के लिए एक 404 भी `withFallback` तक पहुँचने से पहले संभाला जाएगा; यहाँ `shouldFallback` hook यह सिद्धांत दिखाता है कि हर त्रुटि एक विकल्प के लायक़ नहीं।

## कब उपयोग करें

- एक निर्भरता एक response को समृद्ध करती है लेकिन उसके मूल उद्देश्य के लिए आवश्यक नहीं।
- एक उचित विकल्प मौजूद है: हाल का डेटा, एक चुना डिफ़ॉल्ट, एक ख़ाली स्थिति, या एक सस्ती गणना।
- उपयोगकर्ताओं या downstream सिस्टमों को एक त्रुटि से बेहतर एक आंशिक उत्तर परोसता है।
- निर्भरता एक circuit breaker के पीछे है, जिसे खुले रहते लौटाने को कुछ चाहिए।
- fallback स्थानीय रूप से बनाया जा सकता है, बिना एक और नेटवर्क कॉल के जो उसी तरह विफल हो सके।

## कब उपयोग न करें

- उस डेटा के लिए जहाँ एक ग़लत या बासी उत्तर नुक़सान करता है: checkout पर क़ीमतें, account शेष, प्राधिकरण और अनुमति जाँच, चिकित्सा या सुरक्षा डेटा।
- जब fallback पथ प्राथमिक वाले ही infrastructure (एक ही डेटाबेस, नेटवर्क, या क्षेत्र) पर निर्भर है, इसलिए दोनों एक साथ विफल होते हैं।
- जब fallback प्राथमिक से कहीं अधिक महँगा है, जैसे एक cache से एक पूरे डेटाबेस scan पर fallback करना, जो एक छोटी विफलता को एक अधिभार में बदलता है।
- जब कोई नोटिस नहीं करेगा कि fallback उपयोग में है। चुप fallbacks महीनों चल सकते हैं और वास्तविक दोष छिपा सकते हैं; अगर आप इसकी निगरानी नहीं कर सकते, तो एक स्पष्ट त्रुटि को प्राथमिकता दें।
- त्रुटि अर्थों पर निर्णय लेने से बचने के तरीक़े के रूप में। “किसी भी exception पर null लौटाओ” [एरर छिपाना](../एरर-छिपाना/) है, एक fallback नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक गैर-महत्वपूर्ण निर्भरता के विफल होने पर मुख्य अनुभव काम करता रखता है | बासी या डिफ़ॉल्ट डेटा उपयोगकर्ताओं या downstream सिस्टमों को गुमराह कर सकता है |
| विफलता को फैलाने के बजाय स्थानीय रूप से सीमित करता है | fallback कोड पथ शायद ही चलाए जाते हैं और सड़ सकते हैं |
| circuit breakers और timeouts के साथ स्वाभाविक रूप से जुड़ता है | एक मोड जोड़ता है जिसे डिज़ाइन, टेस्ट, और निगरानी करना होगा |
| बिज़नेस प्राथमिकताओं को कोड में स्पष्ट बनाता है | अगर fallback उपयोग ट्रैक और alert न हो तो outages छिपा सकता है |
| जब fallback एक cache या स्थिरांक हो तो अक्सर सस्ता | दूसरी सर्विसों को कॉल करने वाले fallbacks नए विफलता मोड और भार जोड़ते हैं |

केंद्रीय तनाव उपलब्धता और शुद्धता के बीच है। हर fallback सही उत्तर का व्यापार एक उपलब्ध उत्तर के लिए करता है, और वह व्यापार एक carousel के लिए ठीक है और एक शेष के लिए ख़तरनाक। Amazon की Builders' Library आगे जाती है और तर्क देती है कि कई fallback रणनीतियाँ स्वयं जोखिम भरी हैं, क्योंकि वे शायद ही टेस्ट होती हैं और ठीक सबसे बुरे क्षण पर सिस्टम व्यवहार बदलती हैं। इसकी सलाह ऐसे डिज़ाइनों को प्राथमिकता देना है जहाँ “fallback” पथ वह है जो हर समय चलाया जाता है, उदाहरण के लिए हमेशा एक स्थानीय रूप से ताज़ा कॉपी से परोसकर। fallbacks को सरल, स्थानीय, और दिखाई देने योग्य रखें, और उन्हें उस डेटा के लिए जोड़ने से मना करें जो सही होना चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रतिस्थापित परिणामों को चिह्नित करें।** एक स्रोत चिह्नक या एक विशिष्ट टाइप लौटाएँ ताकि callers, caches, और logs वास्तविक को विकल्प से अलग बता सकें। fallback मानों को साझा caches में ऐसे वापस न लिखें मानो वे ताज़ा हों।
- **बासीपन सीमित करें।** तय करें कि एक अंतिम ज्ञात अच्छा मान कितना पुराना हो सकता है, और उस आयु से आगे डिफ़ॉल्ट या एक त्रुटि पर गिरें।
- **fallbacks स्थानीय रखें।** एक नेटवर्क कॉल करने वाले fallback को अपना timeout और अपना fallback चाहिए, और वह श्रृंखला जल्दी लंबी होती है। स्थिरांकों, bundled डेटा, और in-process caches को प्राथमिकता दें।
- **उन्हें लगातार चलाएँ।** fallback पथ टेस्ट में, [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) प्रयोगों में, और आदर्श रूप से production में ट्रैफ़िक के एक छोटे प्रतिशत या [गेम डे](../गेम-डे/) अभ्यासों के ज़रिए चलाएँ।
- **गिनें और alert करें।** प्रति निर्भरता fallback उपयोग के लिए एक metric अक्सर मुसीबत का सबसे पहला संकेत है।
- **चुनें कि क्या इसे ट्रिगर करता है।** timeouts, connection त्रुटियाँ, `5xx` responses, और खुले circuits को एक fallback ट्रिगर करना चाहिए; `400` responses जैसे caller बग आमतौर पर नहीं।

## ज्ञात उपयोग

- नेटफ़्लिक्स Hystrix ने timeouts, bulkheads, और circuit breakers के साथ fallbacks को हर command का एक प्रथम-श्रेणी हिस्सा बनाया।
- रेज़िलिएंस4जे और Spring Cloud Circuit Breaker आपको सजाई कॉलों से fallback methods जोड़ने देते हैं।
- पॉली .NET के लिए एक fallback रणनीति देता है जिसे retry और circuit breaker रणनीतियों के साथ जोड़ा जा सकता है।
- कंटेंट डिलीवरी नेटवर्क origin विफल होने पर `stale-if-error` cache directive उपयोग करते हुए बासी cached सामग्री परोस सकते हैं।

## संबंधित पैटर्न

- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): तय करता है कि एक निर्भरता को कब कॉल करना बंद करना है; fallback तय करता है कि इसके बजाय क्या लौटाना है।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): सिस्टम-व्यापी रणनीति जिसे fallbacks कॉल दर कॉल लागू करते हैं।
- [टाइमआउट](../टाइमआउट/): अटकाव को विफलताओं में बदलता है जो एक fallback ट्रिगर कर सकती हैं।
- [रीट्राई](../रीट्राई/): पहले प्राथमिक को फिर आज़माता है; एक fallback वह है जो पुनःप्रयास ख़त्म या अनुचित होने पर होता है।
- [फ़ेलओवर](../फ़ेलओवर/): एक पूरे उत्तर के लिए एक अतिरेक replica पर बदलता है, एक कमतर स्वीकार करने के बजाय।
- [स्टैटिक स्टेबिलिटी](../स्टैटिक-स्टेबिलिटी/): सिस्टमों को मौजूदा स्टेट पर काम करते रहने के लिए डिज़ाइन करता है, fallback मोड की ज़रूरत घटाते हुए।
- [स्पेशल केस](../स्पेशल-केस/): ख़ाली-लेकिन-वैध fallback परिणामों के लिए एक सुविधाजनक आकार।
- [कैश-असाइड](../कैश-असाइड/): अंतिम ज्ञात अच्छे मानों का एक आम स्रोत।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix, Hystrix wiki, “How it Works”, fallback अर्थों सहित। <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Jacob Gabrielson, “Avoiding fallback in distributed systems”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Polly दस्तावेज़ीकरण, “Fallback resilience strategy”। <https://www.pollydocs.org/strategies/fallback.html>
- Microsoft, “Circuit Breaker pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS Well-Architected Framework, Reliability Pillar, “REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies”। <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- M. Nottingham, RFC 5861, “HTTP Cache-Control Extensions for Stale Content”, 2010। <https://www.rfc-editor.org/rfc/rfc5861>
