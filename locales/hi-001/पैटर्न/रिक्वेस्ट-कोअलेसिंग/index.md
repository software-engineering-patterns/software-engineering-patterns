---
title: रिक्वेस्ट कोअलेसिंग
slug: रिक्वेस्ट-कोअलेसिंग
category: resilience
kind: pattern
summary: जब कई callers एक ही समय पर एक ही चीज़ माँगते हैं, तो backend पर एक कॉल करें और उसका परिणाम उन सभी के साथ साझा करें।
aliases:
  - अनुरोध विलय
  - रिक्वेस्ट कोलेसिंग
  - Request Coalescing
  - Request Collapsing
  - Single Flight
  - Request Deduplication
tags:
  - caching
  - concurrency
  - load-reduction
  - cache-stampede
related:
  - कैश-असाइड
  - रीड-थ्रू-कैश
  - मेमोइज़ेशन
  - रिक्वेस्ट-बैच
  - हेज्ड-रिक्वेस्ट
  - लोड-शेडिंग
  - रीट्राई-स्टॉर्म
---
# रिक्वेस्ट कोअलेसिंग

## सारांश

अनुरोध विलय एक ही क्षण उड़ान में मौजूद समान requests को एक अकेली कॉल में मिलाता है। किसी दी key के लिए पहला caller काम करता है; हर वह जो उस काम के चलते समय उसी key के लिए पूछता है उसकी प्रतीक्षा करता है और वही परिणाम प्राप्त करता है। यह एक [cache stampede](https://en.wikipedia.org/wiki/Cache_stampede) के विरुद्ध मानक बचाव है, जहाँ एक लोकप्रिय cache प्रविष्टि समाप्त होती है और सैकड़ों requests एक साथ डेटाबेस पर पड़ते हैं।

## अन्य नाम

अनुरोध संकुचन (request collapsing, content delivery networks में सामान्य शब्द), एकल उड़ान (single flight, Go के `singleflight` package के नाम पर), अनुरोध दोहराव-निवारण (request deduplication), और, caching साहित्य में, cache locking या dogpile lock।

## उद्देश्य

सुनिश्चित करें कि, किसी दी key के लिए, एक समय में अधिकतम एक महँगी गणना या backend कॉल प्रगति में हो, और उस key के हर समवर्ती caller उसका परिणाम साझा करे, ताकि backend पर भार callers की संख्या के बजाय अलग keys की संख्या पर निर्भर हो।

## समस्या

एक online दुकान हर product की क़ीमत और स्टॉक 30 सेकंड के लिए cache करती है। home पेज पर एक flash sale वस्तु है, और 2,000 requests प्रति सेकंड उसे माँगते हैं। जब तक प्रविष्टि cached है, डेटाबेस उन requests को कभी नहीं देखता।

फिर प्रविष्टि समाप्त होती है। डेटाबेस से query करने और cache फिर भरने में लगने वाले 80 ms में, लगभग 160 requests आते हैं, cache ख़ाली पाते हैं, और हर एक उसी row के लिए डेटाबेस से query करता है। डेटाबेस, cache misses की सामान्य धार के लिए आकार दिया, अचानक सिस्टम की सबसे गर्म row के लिए 160 समान queries पाता है। वे उन्हीं locks और pages के लिए होड़ करती हैं, इसलिए हर एक 80 ms से अधिक लेती है, जिसका मतलब है अंतराल के दौरान अधिक requests आते हैं, जिसका मतलब अधिक समान queries। यह feedback loop एक क्लासिक [thundering herd](https://en.wikipedia.org/wiki/Thundering_herd_problem) है।

एक cache के बिना भी यही होता है। एक सर्विस जो अभी restart हुई है, startup पर हर worker द्वारा लाई गई एक कॉन्फ़िगरेशन फ़ाइल, एक प्रमाणीकरण token जिसे हर request उसके समाप्त होने पर ताज़ा करता है: जब भी कई समवर्ती callers एक ही समय पर एक ही महँगा परिणाम चाहते हैं, प्रति caller एक बार काम करना सबसे अच्छे में बर्बादी और सबसे बुरे में एक outage है।

## संदर्भ और प्रभावी कारक

- **लोकप्रियता विषम है।** थोड़ी keys अधिकांश ट्रैफ़िक पाती हैं, इसलिए उन keys की समाप्तियाँ सबसे बड़े उछाल पैदा करती हैं।
- **backends औसत के लिए आकार दिए जाते हैं।** caches वास्तविक read भार छिपाते हैं, और जब cache मदद करना बंद करता है तो backend उसे सोख नहीं सकता।
- **एक ही key के परिणाम विनिमेय हैं।** अगर दो callers उन्हीं कुछ मिलीसेकंडों में product 42 माँगते हैं, तो कोई भी दूसरे के उत्तर से संतुष्ट होगा।
- **प्रतीक्षा दोहराने से सस्ती है।** एक उड़ान-में परिणाम के लिए 80 ms प्रतीक्षा करने वाला caller एक संघर्षरत डेटाबेस के विरुद्ध अपनी 200 ms query शुरू करने वाले से बेहतर है।
- **विफलताएँ भी साझा होती हैं।** अगर अकेली कॉल विफल होती है, तो हर प्रतीक्षारत caller उसके साथ विफल होता है, जब तक आप अन्यथा योजना न बनाएँ।
- **callers की अलग समय-सीमाएँ और रद्दीकरण होते हैं।** एक अधीर caller को बाकी सबके लिए साझा काम रद्द नहीं करना चाहिए।

## समाधान

उड़ान-में ऑपरेशनों की एक table रखें, जो भी एक समतुल्य request की पहचान करे उससे keyed। जब एक कॉल आती है:

1. अगर table में इस key के लिए पहले से एक उड़ान-में ऑपरेशन है, तो उससे जुड़ें और उसके परिणाम की प्रतीक्षा करें।
2. अन्यथा, ऑपरेशन शुरू करें, उसका लंबित परिणाम table में रखें, और बाकी सबकी तरह उसकी प्रतीक्षा करें।
3. जब ऑपरेशन पूरा होता है, सफलतापूर्वक या नहीं, तो उसे table से हटाएँ और परिणाम हर प्रतीक्षक को दें।

table केवल वर्तमान में चल रहा काम रखती है। यह एक cache नहीं: एक बार ऑपरेशन पूरा होने पर, अगला caller एक ताज़ा शुरू करता है। यही कारण है कि विलय [कैश-असाइड](../कैश-असाइड/) या [रीड-थ्रू कैश](../रीड-थ्रू-कैश/) के साथ इतने स्वाभाविक रूप से जुड़ता है। cache समय के साथ दोहराए requests सोखता है, और विलय उस क्षण के दौरान समवर्ती requests सोखता है जब cache ख़ाली है।

प्रतिभागी हैं:

- **Callers**: कई समवर्ती requests जो एक ही परिणाम चाहते हैं।
- **विलयक**: उड़ान-में table और callers को मौजूदा काम से जोड़ने वाला लॉजिक।
- **Key फ़ंक्शन**: एक request को एक पहचान पर map करता है; एक ही key वाले दो requests पूरी तरह विनिमेय होने चाहिए।
- **Loader**: महँगा ऑपरेशन, जैसे एक डेटाबेस query या upstream HTTP कॉल।

एक अकेली प्रक्रिया में, उड़ान-में table बस promises का एक map है। सर्वरों के एक बेड़े में, हर instance अपने callers का विलय करता है, जो पहले से भार को “requests की संख्या” से “instances की संख्या” तक घटाता है। सख़्त नियंत्रण के लिए, साझा cache में एक वितरित lock या एक lease उपयोग करें, जैसे Facebook के memcache leases, ताकि बेड़े में केवल एक instance एक दी key फिर भरे।

## संरचना

```mermaid
sequenceDiagram
    participant C1 as Caller 1
    participant C2 as Caller 2
    participant C3 as Caller 3
    participant K as Coalescer
    participant DB as Database
    C1->>K: get(price:42)
    K->>DB: SELECT ... WHERE sku = 42
    C2->>K: get(price:42)
    Note over K: already in flight, attach
    C3->>K: get(price:42)
    Note over K: already in flight, attach
    DB-->>K: row
    K-->>C1: price
    K-->>C2: same price
    K-->>C3: same price
    Note over K: remove price:42 from in-flight table
```

Caller 1 `price:42` के लिए उड़ान में कुछ नहीं पाता, इसलिए विलयक query शुरू करता है। Callers 2 और 3 उसके पूरा होने से पहले आते हैं और उसी लंबित परिणाम से जुड़ते हैं। डेटाबेस एक query चलाता है; तीन callers को उत्तर मिलते हैं; परिणाम दिए जाते ही उड़ान-में प्रविष्टि हटा दी जाती है।

## उदाहरण

यह TypeScript विलयक लंबित promises का एक map रखता है। यह हर caller को साझा काम रद्द किए बिना अपना `AbortSignal` लागू करने देता है, और रिपोर्ट करता है कि एक परिणाम साझा हुआ या नहीं, जो metrics के लिए उपयोगी है।

```typescript
export interface CoalescedResult<T> {
  value: T;
  shared: boolean; // true if this caller joined someone else's call
}

export class RequestCoalescer<T> {
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(private readonly onShared?: (key: string) => void) {}

  async run(
    key: string,
    loader: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<CoalescedResult<T>> {
    let pending = this.inFlight.get(key);
    const shared = pending !== undefined;

    if (pending === undefined) {
      pending = loader().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    } else {
      this.onShared?.(key);
    }

    const value = await (signal ? raceAbort(pending, signal) : pending);
    return { value, shared };
  }

  get size(): number {
    return this.inFlight.size;
  }
}

/** Stop waiting when the caller aborts, without canceling the shared work. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}
```

यहाँ यह एक product क़ीमत lookup की रक्षा कर रहा है। एक cache सामने बैठता है, और विलय miss पथ की रक्षा करता है ताकि एक समाप्त गर्म key प्रति instance एक डेटाबेस query ट्रिगर करे।

```typescript
interface PriceQuote { sku: string; priceCents: number; currency: string; asOf: string }

interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

interface PriceRepository {
  findCurrentPrice(sku: string): Promise<PriceQuote | undefined>;
}

export class PriceService {
  private readonly coalescer = new RequestCoalescer<PriceQuote | undefined>((key) =>
    metrics.increment("price.coalesced", { cache: key.split(":")[0] }),
  );

  constructor(private readonly cache: Cache, private readonly repository: PriceRepository) {}

  async getPrice(sku: string, signal?: AbortSignal): Promise<PriceQuote | undefined> {
    const cacheKey = `price:v2:${sku}`;
    const cached = await this.cache.get(cacheKey);
    if (cached !== null) return JSON.parse(cached) as PriceQuote;

    const { value } = await this.coalescer.run(
      cacheKey,
      async () => {
        const quote = await this.repository.findCurrentPrice(sku);
        if (quote) {
          // Jittered TTL so hot keys do not all expire in the same second.
          const ttl = 30 + Math.floor(Math.random() * 10);
          await this.cache.set(cacheKey, JSON.stringify(quote), ttl);
        }
        return quote;
      },
      signal,
    );
    return value;
  }
}

declare const metrics: { increment(name: string, tags: Record<string, string>): void };

// 500 concurrent lookups for the same SKU cause one repository call.
declare const priceService: PriceService;
const quotes = await Promise.all(
  Array.from({ length: 500 }, () => priceService.getPrice("SKU-FLASH-01", AbortSignal.timeout(250))),
);
console.log(quotes[0]?.priceCents);
```

तीन विकल्प इंगित करने लायक़ हैं। key में एक वर्ज़न (`price:v2`) शामिल है ताकि एक schema बदलाव पुराने और नए आकार न मिलाए। loader विलय वाले खंड के अंदर cache लिखता है, इसलिए फिर भरना भी एक बार होता है। और TTL में jitter है, जो गर्म keys की समाप्तियाँ फैलाता है और एक साथ misses को पहले स्थान पर कम संभावित बनाता है।

## कब उपयोग करें

- एक cache के पीछे गर्म keys, जहाँ एक प्रविष्टि की समाप्ति या निष्कासन backend पर समान queries का एक उछाल भेज सकता है।
- महँगी, केवल-read गणनाएँ जिनकी कई समवर्ती requests को ज़रूरत है: एक साझा रिपोर्ट render करना, कॉन्फ़िगरेशन हल करना, एक feature-flag snapshot लाना।
- token या credential ताज़ा करना, जहाँ कई requests एक साथ समाप्ति नोटिस करते हैं और केवल एक ताज़ा करना होना चाहिए।
- cold starts और तैनातियाँ, जब एक ख़ाली cache वाला नया instance पूरा ट्रैफ़िक पाता है।
- proxies और content delivery networks जिन्हें origin सर्वर पर समान misses की बाढ़ अग्रेषित नहीं करनी चाहिए।

## कब उपयोग न करें

- writes या दुष्प्रभाव वाले दूसरे ऑपरेशन। एक ही body वाली दो “create order” कॉलें दो ऑर्डर हैं, एक नहीं।
- जब एक जैसे दिखने वाले requests वास्तव में विनिमेय नहीं, उदाहरण के लिए caller की अनुमतियों, locale, या session पर निर्भर responses। अगर key एक आयाम चूकती है, तो उपयोगकर्ता एक-दूसरे का डेटा देखते हैं।
- जब हर key के लिए समवर्तिता कम है। अगर समान requests लगभग कभी ओवरलैप नहीं होते, तो उड़ान-में table बिना बचत के जटिलता जोड़ती है।
- जब callers को गारंटीशुदा-ताज़ा परिणाम चाहिए जो उनके अपने request के बाद शुरू हों। एक प्रतीक्षक एक ऐसा परिणाम पा सकता है जो उसके किए एक write से ठीक पहले load होना शुरू हुआ।
- एकमात्र अधिभार सुरक्षा के रूप में। विलय दोहराई keys में मदद करता है, कई अलग keys में नहीं; उसके लिए, [लोड शेडिंग](../लोड-शेडिंग/) या [बल्कहेड](../बल्कहेड/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| backend भार अलग keys के साथ बढ़ता है, समवर्ती callers के साथ नहीं | एक विफलता हर प्रतीक्षक को एक साथ दी जाती है |
| cache stampedes और thundering herds रोकता है | एक धीमा loader हर प्रतीक्षक को धीमा बनाता है; एक अटकाव कइयों को रोकता है |
| एक अकेली प्रक्रिया में लागू करना सरल | ग़लत keys उपयोगकर्ताओं के बीच डेटा लीक करती हैं या ग़लत उत्तर लौटाती हैं |
| cache फिर भरने के दौरान प्रतीक्षकों के लिए tail latency घटाता है | बेड़े-व्यापी विलय को वितरित locks या leases चाहिए |
| किसी भी cache रणनीति के साथ साफ़-सुथरा जुड़ता है | परिणाम एक समर्पित कॉल से थोड़े अधिक बासी हो सकते हैं |

केंद्रीय तनाव साझा करने और अलगाव के बीच है। एक उड़ान-में परिणाम साझा करना भारी मात्रा में काम बचाता है, लेकिन यह कई callers के भाग्य को एक अकेले ऑपरेशन से बाँधता है। अगर वह ऑपरेशन अटकता है, तो हर प्रतीक्षक अटकता है; अगर वह विफल होता है, तो हर प्रतीक्षक विफल होता है। साझा कॉल की रक्षा loader के अंदर एक [टाइमआउट](../टाइमआउट/) से करें, हर caller को साझा promise के बाहर अपनी समय-सीमा लागू करने दें (जैसा `raceAbort` करता है), और जानबूझकर तय करें कि एक विफलता संक्षेप में cache होनी चाहिए या अगले caller द्वारा पुनःप्रयास।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सफलता के साथ-साथ विफलता पर भी प्रविष्टि हटाएँ।** `finally` उपयोग करना गारंटी देता है कि अगला caller हमेशा के लिए एक बासी rejection पाने के बजाय पुनःप्रयास करे।
- **साझा कॉल सीमित करें।** loader के अंदर एक timeout रखें। अन्यथा एक अटकी डेटाबेस query उस key के हर प्रतीक्षक को जकड़ती है।
- **caller रद्दीकरण को साझा रद्दीकरण से अलग करें।** एक अकेले caller के abort करने से उसकी अपनी प्रतीक्षा रुकनी चाहिए, वह काम नहीं जिस पर दूसरे callers निर्भर हैं। साझा काम केवल तब रद्द करें जब अंतिम प्रतीक्षक चला जाए, अगर आप reference counting लागू करते हैं।
- **keys सावधानी से चुनें।** परिणाम को प्रभावित करने वाली हर चीज़ शामिल करें: tenant, locale, API वर्ज़न, उपयोगकर्ता अनुमतियाँ। संदेह हो तो कम विलय करें।
- **ताज़ा करने के दौरान बासी डेटा परोसने पर विचार करें।** एक लोकप्रिय संस्करण stale-while-revalidate है: एक पृष्ठभूमि ताज़ा करना चलते समय समाप्त मान परोसते रहें। HTTP caches `stale-while-revalidate` Cache-Control विस्तार के ज़रिए इसका समर्थन करते हैं।
- **संभाव्य प्रारंभिक समाप्ति पर विचार करें।** Vattani, Chierichetti, और Lowenstein दिखाते हैं कि समाप्ति के पास आते ही बढ़ती संभावना के साथ एक key कैसे ताज़ा करें, ताकि किसी के miss देखने से पहले आमतौर पर एक request उसे ताज़ा कर दे।
- **इसे batching से अलग करें।** [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/) अलग requests को एक नेटवर्क round trip में जोड़ता है; विलय समान requests को एक निष्पादन में मिलाता है। [मेमोइज़ेशन](../मेमोइज़ेशन/) पूरा होने के बाद परिणाम cache करता है; विलय निष्पादन के दौरान परिणाम साझा करता है।
- **इसे hedging से अलग करें।** [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) latency काटने के लिए जानबूझकर एक request दोहराते हैं; विलय भार काटने के लिए दोहराव हटाता है। एक client दोनों कर सकता है: समान callers का विलय करें, फिर बची अकेली कॉल को hedge करें।
- **hit अनुपात मापें।** गिनें कि callers कितनी बार एक मौजूदा उड़ान से जुड़ते हैं। घटनाओं के दौरान एक ऊँचा अनुपात पुष्टि करता है कि पैटर्न अपना काम कर रहा है।

## ज्ञात उपयोग

- गो का `golang.org/x/sync/singleflight` package `Group.Do` देता है, जो एक ही key के लिए दोहराई फ़ंक्शन कॉलों को दबाता है।
- ग्रुपकैश, Brad Fitzpatrick की Go caching library, यह सुनिश्चित करने के लिए वही तंत्र उपयोग करती है कि एक अनुपस्थित key समवर्ती requests में एक बार load हो।
- एनजिनएक्स का `proxy_cache_lock` निर्देश एक समय में केवल एक request को एक नया cache तत्व भरने देता है, जबकि दूसरे प्रतीक्षा करते हैं।
- वार्निश Cache एक cache miss पर एक ही object के लिए समवर्ती requests का विलय करता है, उन्हें एक प्रतीक्षा सूची पर रखते हुए जबकि एक fetch backend पर जाता है।
- फ़ास्टली अपने content delivery network के लिए request collapsing दस्तावेज़ित करता है।
- फ़ेसबुक का memcache परिनियोजन leases उपयोग करता है ताकि केवल एक client एक अनुपस्थित key फिर भरे, जैसा “Scaling Memcache at Facebook” में वर्णित है।

## संबंधित पैटर्न

- [कैश-असाइड](../कैश-असाइड/): विलय जोड़ने का सबसे सामान्य स्थान, miss पथ पर।
- [रीड-थ्रू कैश](../रीड-थ्रू-कैश/): miss पर load करने वाला एक cache एक अंतर्निहित विलयक का स्वाभाविक घर है।
- [मेमोइज़ेशन](../मेमोइज़ेशन/): पूरे परिणाम cache करता है; विलय अभी गणना हो रहे परिणाम साझा करता है।
- [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/): अलग requests को एक संदेश में समूहित करता है; विलय समान वालों को मिलाता है।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): latency काटने के लिए जानबूझकर दोहराव जोड़ता है, उल्टा सौदा।
- [लोड शेडिंग](../लोड-शेडिंग/): backend की रक्षा करता है जब दोहराव नहीं, अलग keys अधिभार पैदा करती हैं।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): समकालिक दोहराए भार का एक और स्रोत जिसे विलय नरम कर सकता है।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Cache stampede”। <https://en.wikipedia.org/wiki/Cache_stampede>
- Andrea Vattani, Flavio Chierichetti, और Keegan Lowenstein, “Optimal Probabilistic Cache Stampede Prevention”, *Proceedings of the VLDB Endowment* 8(8), 2015। <https://www.vldb.org/pvldb/vol8/p886-vattani.pdf>
- Rajesh Nishtala और अन्य, “Scaling Memcache at Facebook”, USENIX NSDI, 2013। <https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Go package दस्तावेज़ीकरण, `golang.org/x/sync/singleflight`। <https://pkg.go.dev/golang.org/x/sync/singleflight>
- groupcache source repository। <https://github.com/golang/groupcache>
- NGINX दस्तावेज़ीकरण, `ngx_http_proxy_module`, निर्देश `proxy_cache_lock`। <https://nginx.org/en/docs/http/ngx_http_proxy_module.html>
- Microsoft, “Cache-Aside pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Wikipedia, “Thundering herd problem”। <https://en.wikipedia.org/wiki/Thundering_herd_problem>
