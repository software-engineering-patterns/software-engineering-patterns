---
title: हेज्ड रिक्वेस्ट
slug: हेज्ड-रिक्वेस्ट
category: resilience
kind: pattern
summary: एक replica को request भेजें, और अगर उसने एक सामान्य latency के भीतर उत्तर नहीं दिया, तो दूसरी replica को एक कॉपी भेजें और जो पहले उत्तर दे उसे उपयोग करें।
aliases:
  - हेज्ड रिक्वेस्ट
  - बचाव अनुरोध
  - Hedged Requests
  - Request Hedging
  - Speculative Retry
  - Backup Requests
tags:
  - tail-latency
  - distributed-systems
  - performance
  - replication
related:
  - रीट्राई
  - टाइमआउट
  - डेडलाइन-प्रोपेगेशन
  - रिक्वेस्ट-कोअलेसिंग
  - लोड-शेडिंग
  - आइडेम्पोटेंसी-की
  - बल्कहेड
---
# हेज्ड रिक्वेस्ट

## सारांश

एक hedged request एक सर्विस की एक replica को कॉल करके शुरू होता है। अगर एक छोटे विलंब के भीतर कोई उत्तर नहीं आता, आमतौर पर 95वें-percentile latency के आसपास, तो client वही request एक दूसरी replica को भेजता है, पहला लौटने वाला response लेता है, और दूसरे को रद्द करता है। आप latency वितरण की धीमी tail काटने के लिए कुछ प्रतिशत अतिरिक्त भार चुकाते हैं।

## अन्य नाम

अनुरोध हेजिंग (request hedging), बैकअप अनुरोध (backup requests), और, Apache Cassandra में, सट्टा पुनःप्रयास (speculative retry, जिसे rapid read protection भी कहते हैं)। Dean और Barroso hedged requests को एक निकट संस्करण, tied requests, के साथ वर्णित करते हैं, जिसमें दोनों कॉपियाँ एक साथ भेजी जाती हैं और सर्वर एक-दूसरे को रद्द करते हैं।

## उद्देश्य

सबसे धीमे कुछ प्रतिशत requests को लगभग सामान्य request जितना तेज़ बनाएँ, एक पिछड़े की प्रतीक्षा करने के बजाय उसके विरुद्ध एक अतिरेक कॉपी दौड़ाकर, जोड़े भार को छोटा और सीमित रखते हुए।

## समस्या

एक product पेज की कल्पना करें जिसे 40 backend कॉलों से डेटा चाहिए: क़ीमतें, स्टॉक, reviews, shipping अनुमान। हर backend औसतन तेज़ है। इसकी median latency 8 ms है और इसका 99वाँ [percentile](https://en.wikipedia.org/wiki/Percentile) 120 ms है, क्योंकि कभी-कभी एक सर्वर garbage collection के लिए रुकता है, एक disk कतार उछलती है, एक शोरगुल वाला पड़ोसी CPU चुराता है, या एक पृष्ठभूमि compaction चलता है।

सौ में एक धीमी कॉल हानिरहित लगती है। लेकिन पेज सभी 40 कॉलों की प्रतीक्षा करता है, इसलिए पेज तब धीमा है जब उनमें से कोई एक धीमी है। सभी 40 के 1% tail से बचने की संभावना 0.99 की घात 40 है, लगभग 67%। पेज views का एक तिहाई अब कम से कम 120 ms लेता है, भले ही हर अलग सर्विस अपना latency लक्ष्य पूरा करती है। fan-out दुर्लभ पिछड़ों को सामान्य मामला बना देता है। Dean और Barroso इस प्रभाव को “the tail at scale” कहते हैं।

आप इसे हर सर्वर को tail में तेज़ बनाकर ठीक नहीं कर सकते। विराम साझा hardware, रखरखाव काम, कतारबद्धता, और operating system से आते हैं; आप उन्हें घटा सकते हैं, लेकिन कभी हटा नहीं सकते। जिसका आप लाभ उठा सकते हैं वह यह है कि धीमापन आमतौर पर स्थानीय और अस्थायी है। अभी एक garbage-collection विराम में अटकी replica एक ख़राब चुनाव है, जबकि उसी डेटा वाली दूसरी replica शायद ठीक है।

एक सादा [टाइमआउट](../टाइमआउट/) और फिर एक [रीट्राई](../रीट्राई/) ज़्यादा मदद नहीं करता। अगर timeout छोटा है, तो आप ऐसे requests छोड़ देते हैं जो पूरे होने वाले थे और काम दोगुना करते हैं। अगर यह लंबा है, तो पुनःप्रयास शुरू होने से पहले ही आप tail के अधिकांश की प्रतीक्षा कर चुके हैं।

## संदर्भ और प्रभावी कारक

- **tail latency fan-out पर हावी है।** एक request जितनी अधिक कॉलों पर निर्भर है, उतना ही सबसे धीमी उपयोगकर्ता का अनुभव तय करती है।
- **परिवर्तनशीलता ज़्यादातर क्षणिक है।** एक दी replica मिलीसेकंडों या सेकंडों के लिए धीमी है, हमेशा के लिए नहीं, और अलग replicas शायद ही एक ही क्षण धीमी होती हैं।
- **अतिरेक काम क्षमता ख़र्च करता है।** हर अतिरिक्त कॉपी CPU, नेटवर्क, और डेटाबेस समय ख़र्च करती है। लापरवाही से भेजे गए, दोहराव भार दोगुना कर सकते हैं और वही धीमापन पैदा कर सकते हैं जिससे आप बचने की कोशिश कर रहे थे।
- **केवल कुछ ऑपरेशन दोहराने में सुरक्षित हैं।** reads दो बार चलाने में आमतौर पर हानिरहित हैं। writes, शुल्क, और दुष्प्रभाव वाली कोई भी चीज़ नहीं, जब तक वे एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) न ढोएँ।
- **थोड़ी प्रतीक्षा सस्ती है।** अधिकांश requests जल्दी पूरे होते हैं। hedge को तब तक टालना जब तक सामान्य request पहले ही उत्तर दे चुका होता, का मतलब है कि आप केवल उन कुछ को दोहराते हैं जो वास्तव में धीमे हैं।
- **रद्दीकरण की गारंटी नहीं।** हारने वाली कॉपी पहले से सर्वर पर चल रही हो सकती है। उसे रद्द करना संसाधन केवल तब बचाता है जब सर्वर रद्दीकरण का सम्मान करे।

## समाधान

request को एक replica पर जारी करें और एक timer शुरू करें। अगर timer fire होने से पहले response आता है, तो आप पूरे हो गए और कोई अतिरिक्त काम नहीं भेजा गया। अगर timer पहले fire होता है, तो एक अलग replica को एक दूसरी कॉपी भेजें। जो response पहले आए उसे उपयोग करें और दूसरे को रद्द करें। वैकल्पिक रूप से एक तीसरी कॉपी के लिए दोहराएँ, हालाँकि अधिकांश सिस्टमों में दो पर्याप्त हैं।

विलंब मुख्य पैरामीटर है। Dean और Barroso सुझाते हैं कि hedge को तब तक टालें जब तक पहला request उस request वर्ग के लिए 95वें-percentile अपेक्षित latency से अधिक बकाया न रहा हो। यह अतिरिक्त भार को लगभग 5% requests तक सीमित करता है जबकि tail का अधिकांश काटता है। उनके पेपर के benchmark में, 100 सर्वरों पर फैली 1,000 keys पढ़ते हुए, 10 ms विलंब के बाद hedging ने 99.9वें-percentile latency को 1,800 ms से 74 ms तक घटाया जबकि केवल 2% अधिक requests भेजे।

प्रतिभागी हैं:

- **Client**: एक उत्तर चाहिए और परवाह नहीं कि कौन सी replica उसे देती है।
- **Hedging नीति**: विलंब (अक्सर अनुकूली, हाल की latencies से व्युत्पन्न), कॉपियों की अधिकतम संख्या, और यह नियम रखती है कि कौन सी विफलताएँ एक तत्काल अतिरिक्त प्रयास ट्रिगर करती हैं।
- **Replica समूह**: दो या अधिक सर्वर जो हर एक request का समतुल्य उत्तर दे सकते हैं।
- **Hedge बजट**: एक सीमक जो hedges को कुल ट्रैफ़िक के एक छोटे अंश तक सीमित करता है, ताकि जब एक replica के बजाय पूरा सिस्टम धीमा हो तो hedging स्वयं बंद हो।
- **रद्दीकरण channel**: client हारने वाले प्रयासों को रुकने के लिए कैसे कहता है, जैसे एक `AbortSignal`, एक HTTP/2 `RST_STREAM`, या एक gRPC रद्दीकरण।

बजट पर ज़ोर देना उचित है। जब एक replica धीमी है, तो एक hedge request बचाता है। जब हर replica धीमी है क्योंकि सिस्टम अधिभारित है, तो हर request को hedge करना भार दोगुना करता है और चीज़ें बदतर बनाता है। एक बजट जो, मान लीजिए, 5% requests के लिए hedges की अनुमति देता है पैटर्न को पहले मामले में सहायक और दूसरे में हानिरहित रखता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Hedging policy
    participant A as Replica A
    participant B as Replica B
    C->>H: get(product 42)
    H->>A: request (attempt 1)
    Note over H: wait hedge delay (p95, e.g. 15 ms)
    H->>H: budget allows a hedge?
    H->>B: request (attempt 2)
    B-->>H: response
    H-->>C: response from B
    H-)A: cancel attempt 1
```

client hedging नीति को कॉल करता है, जो request को replica A को अग्रेषित करती है और प्रतीक्षा करती है। Replica A अटकी है, इसलिए hedge विलंब के बाद नीति बजट जाँचती है और वही request replica B को भेजती है। B पहले उत्तर देती है; नीति B का उत्तर client को लौटाती है और A पर बकाया प्रयास रद्द करती है। अगर A ने विलंब के भीतर उत्तर दिया होता, तो B से कभी संपर्क नहीं होता।

## उदाहरण

यह TypeScript कार्यान्वयन हाल की latencies से व्युत्पन्न एक hedge विलंब के विरुद्ध प्रयासों को दौड़ाता है, एक अनुपात बजट से hedges सीमित करता है, एक के तेज़ी से विफल होने पर अगला प्रयास तुरंत शुरू करता है, और हारने वालों को abort करता है।

```typescript
export class LatencyTracker {
  private readonly samples: number[] = [];
  constructor(private readonly capacity = 500, private readonly fallbackMs = 50) {}

  record(ms: number): void {
    this.samples.push(ms);
    if (this.samples.length > this.capacity) this.samples.shift();
  }

  percentile(p: number): number {
    if (this.samples.length < 50) return this.fallbackMs; // not enough data yet
    const sorted = [...this.samples].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
  }
}

/** Each primary request earns a fraction of a token; each hedge spends one. */
export class HedgeBudget {
  private tokens: number;
  constructor(private readonly ratio = 0.05, private readonly maxTokens = 10) {
    this.tokens = maxTokens;
  }
  onRequest(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.ratio);
  }
  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export interface HedgeOptions {
  replicas: readonly string[];
  maxAttempts: number;
  hedgeDelayMs: number;
  budget: HedgeBudget;
  tracker: LatencyTracker;
  signal?: AbortSignal;
}

export function hedged<T>(
  attempt: (replica: string, signal: AbortSignal) => Promise<T>,
  options: HedgeOptions,
): Promise<T> {
  const { replicas, maxAttempts, hedgeDelayMs, budget, tracker, signal } = options;
  options.budget.onRequest();

  return new Promise<T>((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);

    const controllers: AbortController[] = [];
    const errors: unknown[] = [];
    let launched = 0;
    let failed = 0;
    let done = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onCallerAbort);
      for (const c of controllers) c.abort(new Error("hedge lost the race"));
    };
    const onCallerAbort = () => {
      if (done) return;
      finish();
      reject(signal!.reason);
    };
    signal?.addEventListener("abort", onCallerAbort, { once: true });

    const launch = () => {
      if (done || launched >= maxAttempts) return;
      const replica = replicas[launched % replicas.length];
      const controller = new AbortController();
      controllers.push(controller);
      launched++;
      const startedAt = performance.now();

      attempt(replica, controller.signal).then(
        (value) => {
          if (done) return;
          tracker.record(performance.now() - startedAt);
          finish();
          resolve(value);
        },
        (error: unknown) => {
          if (done) return;
          errors.push(error);
          failed++;
          if (launched < maxAttempts) {
            clearTimeout(timer); // failed fast: do not wait for the timer
            launch();
          } else if (failed === launched) {
            finish();
            reject(new AggregateError(errors, "all hedged attempts failed"));
          }
        },
      );

      clearTimeout(timer);
      if (launched < maxAttempts) {
        timer = setTimeout(() => {
          if (!done && budget.tryAcquire()) launch();
        }, hedgeDelayMs);
      }
    };

    launch();
  });
}
```

यहाँ तीन read replicas द्वारा परोसे एक product catalog के लिए उपयोग में helper है। hedge विलंब वर्तमान 95वाँ percentile है, प्रति कॉल फिर से गणना किया, और caller की अपनी समय-सीमा का `signal` के ज़रिए सम्मान होता है।

```typescript
interface Product { sku: string; name: string; priceCents: number; stock: number }

const catalogReplicas = [
  "https://catalog-a.internal.example.com",
  "https://catalog-b.internal.example.com",
  "https://catalog-c.internal.example.com",
] as const;

const catalogLatency = new LatencyTracker(1_000, 40);
const catalogBudget = new HedgeBudget(0.05, 20);

export async function getProduct(sku: string, signal?: AbortSignal): Promise<Product> {
  // Rotate the starting replica so primaries spread across the set.
  const offset = Math.floor(Math.random() * catalogReplicas.length);
  const replicas = catalogReplicas.map((_, i) => catalogReplicas[(i + offset) % catalogReplicas.length]);

  return hedged(
    async (baseUrl, attemptSignal) => {
      const response = await fetch(`${baseUrl}/v1/products/${encodeURIComponent(sku)}`, {
        signal: AbortSignal.any([attemptSignal, AbortSignal.timeout(1_000)]),
      });
      if (!response.ok) throw new Error(`catalog ${baseUrl} returned ${response.status}`);
      return (await response.json()) as Product;
    },
    {
      replicas,
      maxAttempts: 2,
      hedgeDelayMs: catalogLatency.percentile(95),
      budget: catalogBudget,
      tracker: catalogLatency,
      signal,
    },
  );
}

const product = await getProduct("SKU-4417", AbortSignal.timeout(300));
console.log(`${product.name}: ${product.stock} in stock`);
```

कुछ विवरण मायने रखते हैं। ऑपरेशन एक read है, इसलिए उसे दो बार चलाना हानिरहित है। `maxAttempts: 2` का मतलब प्रति कॉल अधिकतम एक hedge। बजट 5% requests पर फिर भरता है, इसलिए एक बेड़े-व्यापी धीमापन उसे जल्दी समाप्त करता है और hedging अपने आप रुकता है। और प्रति-प्रयास timeout और caller के signal का मतलब है कि कोई भी कॉपी उत्तर में caller की रुचि से अधिक नहीं जी सकती।

## कब उपयोग करें

- कई समतुल्य replicas वाली मुख्यतः-read सर्विसें: key-value भंडार, खोज shards, caches, catalog और profile lookups।
- कई backends तक फैलने वाले requests, जहाँ सबसे धीमी कॉल कुल latency तय करती है।
- एक लंबी, पतली tail वाले latency वितरण: एक तेज़ median और विरामों, compaction, या शोरगुल वाले पड़ोसियों से होने वाले कभी-कभार के पिछड़े।
- इंटरैक्टिव पथ जहाँ 99वाँ-percentile latency एक उपयोगकर्ता-सामने objective का हिस्सा है।
- ऐसे ऑपरेशन जो प्रकृति से idempotent हैं, या एक idempotency key से दोहराने में सुरक्षित बनाए गए।

## कब उपयोग न करें

- गैर-idempotent writes, भुगतान, या कुछ भी जो एक email भेजता है या एक box ship करता है। दो कॉपियों का मतलब दो दुष्प्रभाव।
- जब केवल एक replica है, या सभी replicas धीमापन पैदा करने वाला bottleneck साझा करती हैं (उदाहरण के लिए, वही अधिभारित primary डेटाबेस)।
- जब सिस्टम पहले से क्षमता के पास है। अतिरिक्त कॉपियाँ उसे किनारे पार धकेलती हैं; इसके बजाय [लोड शेडिंग](../लोड-शेडिंग/) या [बैकप्रेशर](../बैकप्रेशर/) उपयोग करें।
- जब latency लंबी-tail के बजाय समान रूप से ऊँची है। अगर हर request 200 ms लेता है, तो 95वें percentile पर एक hedge बस काम दोगुना करता है।
- जब सर्वर काम रद्द नहीं कर सकता। तब हर hedge एक पूरा दोहराया request ख़र्च करता है, और आपके बजट को उसका हिसाब रखना होगा।
- बड़ी विश्लेषणात्मक queries जैसे महँगे ऑपरेशन, जहाँ एक दोहराव उस latency से कहीं अधिक ख़र्च करता है जो वह बचाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अतिरिक्त भार की एक छोटी, सीमित मात्रा के लिए tail latency नाटकीय रूप से काटता है | भार जोड़ता है, जो बिना बजट के एक अधिभार को बढ़ा सकता है |
| क्षणिक, स्थानीय धीमेपन के चारों ओर उसका निदान किए बिना route करता है | केवल idempotent ऑपरेशनों के लिए सुरक्षित |
| सर्वर बदले बिना client पक्ष से काम करता है | latency ट्रैकिंग, बजट, और रद्दीकरण वास्तविक जटिलता जोड़ते हैं |
| टिकाऊपन के लिए आपके पास पहले से मौजूद प्रतिकृति के साथ अच्छी तरह जुड़ता है | रद्दीकरण का सम्मान न होने पर हारने वाली कॉपियाँ फिर भी पूरी हो सकती हैं |
| p99 latency के लिए एक सीधा, समायोज्य knob देता है | धीमी replicas छिपाता है, जो मूल कारण ठीक करने में देरी कर सकता है |

केंद्रीय तनाव latency बनाम भार है। एक छोटा hedge विलंब अधिक requests बचाता है लेकिन अधिक दोहराव भेजता है; एक लंबा सस्ता है लेकिन कम बचाता है। 95वें percentile से शुरू करें, एक बजट से hedges सीमित करें, और latency सुधार और अतिरिक्त requests दोनों मापें। hedging तब लायक़ है जब कुछ प्रतिशत अधिक ट्रैफ़िक 99वें या 99.9वें percentile में एक बड़ी कटौती ख़रीदता है, और तब नहीं जब अतिरिक्त कॉपियाँ median बढ़ाने लगें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **विलंब पर hedge, विफलता पर पुनःप्रयास।** ये अलग ट्रिगर हैं। एक पुनःप्रयास एक प्रयास के विफल होने के बाद चलता है; एक hedge तब चलता है जब पहला प्रयास अभी भी उड़ान में है। उदाहरण दोनों करता है: यह विलंब के बाद hedge करता है और एक प्रयास के तेज़ी से विफल होने पर अगला प्रयास तुरंत शुरू करता है।
- **एक अलग replica चुनें।** उसी अधिभारित सर्वर पर एक hedge बेकार है। घुमाएँ, या load balancer से पहले से आज़माई replica को बाहर करने के लिए कहें।
- **बिना पूर्वाग्रह के latency मापें।** केवल जीतने वाले प्रयासों को रिकॉर्ड करना percentile को नीचे झुकाता है। जब संभव हो पहले प्रयासों की latency अलग से ट्रैक करें, और प्रति request वर्ग अलग trackers रखें, क्योंकि “एक product लाओ” और “खोज” के बहुत अलग वितरण हैं।
- **सर्वर पर कॉपियों को एक साथ बाँधें।** Dean और Barroso के tied requests हर सर्वर को दूसरे से कहने देते हैं, “मैंने यह शुरू किया है; तुम अपना छोड़ो।” यह तब दोहराया काम टालता है जब दोनों कॉपियाँ एक ही समय पर कतारों में पहुँचें।
- **रद्दीकरण प्रसारित करें।** प्रयास का signal डेटाबेस driver तक नीचे दें, ताकि एक रद्द hedge वास्तव में रुके। [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें।
- **इसे coalescing से भ्रमित न करें।** [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) समान समवर्ती requests को एक कॉल में विलय करता है; hedging जानबूझकर एक request को दोहराता है। वे सह-अस्तित्व कर सकते हैं: पहले coalesce करें, फिर बची एकमात्र कॉल को hedge करें।
- **hedge दर पर नज़र रखें।** भेजे गए hedges और जीते hedges के लिए एक metric जारी करें। एक बढ़ती hedge दर एक प्रारंभिक चेतावनी है कि एक replica बिगड़ रही है।
- **inject किए विलंबों से टेस्ट करें।** एक नकली replica को 2% कॉलों पर 500 ms sleep करवाएँ, और assert करें कि 99वाँ percentile ढहता है जबकि अतिरिक्त request दर बजट के पास रहती है।

## ज्ञात उपयोग

- गूगल ने “The Tail at Scale” में BigTable जैसे सिस्टमों में hedged और tied requests वर्णित किए।
- जीआरपीसी अपने सर्विस कॉन्फ़िगरेशन में `hedgingDelay`, `maxAttempts`, और throttling के साथ एक hedging नीति का समर्थन करता है, जैसा gRPC प्रस्ताव A6 में निर्दिष्ट है।
- एनवॉय proxy request hedging का समर्थन करता है, प्रति-प्रयास timeouts पर hedging सहित।
- पॉली .NET के लिए एक hedging लचीलापन रणनीति देता है, जो Microsoft.Extensions.Http.Resilience के ज़रिए भी उजागर है।
- अपाचे कैसेंड्रा का `speculative_retry` table विकल्प पहली replica के एक कॉन्फ़िगर percentile से धीमी होने पर दूसरी replica को एक read भेजता है।

## संबंधित पैटर्न

- [रीट्राई](../रीट्राई/): एक विफलता के बाद दोहराता है; एक hedge किसी भी विफलता से पहले दोहराता है, विलंब से ट्रिगर।
- [टाइमआउट](../टाइमआउट/): हर प्रयास को सीमित करता है, hedged कॉपियों सहित।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): सुनिश्चित करता है कि रद्द hedges और समाप्त requests downstream काम करना बंद करें।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): उल्टी चाल, latency काटने के लिए एक कॉपी जोड़ने के बजाय भार काटने के लिए दोहराए requests विलय करना।
- [लोड शेडिंग](../लोड-शेडिंग/): सर्वरों की रक्षा करता है जब hedges और पुनःप्रयास कुल भार बहुत ऊँचा धकेलते हैं।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): अन्यथा असुरक्षित ऑपरेशनों को एक से अधिक बार भेजने में सहनीय बनाता है।
- [बल्कहेड](../बल्कहेड/): सीमित करता है कि कोई एक निर्भरता कितने समवर्ती hedges सोख सकती है।

## संदर्भ और आगे पढ़ने के लिए

- Jeffrey Dean और Luiz André Barroso, “The Tail at Scale”, *Communications of the ACM* 56(2), 2013। <https://doi.org/10.1145/2408776.2408794>
- gRPC, “Request Hedging” मार्गदर्शिका। <https://grpc.io/docs/guides/request-hedging/>
- gRPC प्रस्ताव A6, “gRPC Retry Design”, जो hedging नीतियाँ निर्दिष्ट करता है। <https://github.com/grpc/proposal/blob/master/A6-client-retries.md>
- Envoy proxy दस्तावेज़ीकरण, “HTTP routing: Request hedging”। <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing>
- Polly दस्तावेज़ीकरण, “Hedging resilience strategy”। <https://www.pollydocs.org/strategies/hedging.html>
- Ashish Vulimiri, Philip Brighten Godfrey, Radhika Mittal, Justine Sherry, Sylvia Ratnasamy, और Scott Shenker, “Low Latency via Redundancy”, ACM CoNEXT, 2013।
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
