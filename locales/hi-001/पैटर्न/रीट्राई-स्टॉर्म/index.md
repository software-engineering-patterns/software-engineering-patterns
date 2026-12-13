---
title: रीट्राई स्टॉर्म
slug: रीट्राई-स्टॉर्म
category: anti-patterns
kind: anti-pattern
summary: clients विफल अनुरोधों को इतनी आक्रामकता से retry करते हैं कि अतिरिक्त traffic एक संघर्षरत सर्विस को ठीक होने से रोकता है।
aliases:
  - रिट्राई स्टॉर्म
  - पुनःप्रयास तूफ़ान
  - पुनःप्रयास प्रवर्धन
  - पुनःप्रयास हिमस्खलन
  - Retry Storm
  - Retry Amplification
  - Retry Avalanche
tags:
  - resilience
  - performance
  - distributed-systems
  - overload
related:
  - रीट्राई
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - सर्किट-ब्रेकर
  - लोड-शेडिंग
  - टाइमआउट
  - डेडलाइन-प्रोपेगेशन
  - बैकप्रेशर
  - आइडेम्पोटेंसी-की
---
# रीट्राई स्टॉर्म

## सारांश

एक retry storm तब होता है जब कई clients एक सर्विस की विफलताओं का उत्तर तुरंत और बार-बार retry करके देते हैं, ताकि सर्विस ठीक उस क्षण अपने सामान्य भार का कई गुना प्राप्त करे जब यह इसे संभालने में सबसे कम सक्षम है। जो retries एक संक्षिप्त गड़बड़ी को छिपाने के लिए थे वे इसके बजाय एक छोटी धीमी गति को एक लंबे outage में बदल देते हैं। समस्या गहरी call श्रृंखलाओं में बढ़ती है, जहाँ हर परत स्वतंत्र रूप से retry करती है और गुणा गहराई के साथ घातीय रूप से बढ़ता है।

## अन्य नाम

Microsoft का Azure प्रदर्शन antipatterns catalog इसे Retry Storm कहता है। संबंधित शब्दों में परतों के पार गुणा के लिए “retry amplification”, और लॉकस्टेप में कार्य करने वाले कई clients के लिए [thundering herd problem](https://en.wikipedia.org/wiki/Thundering_herd_problem) शामिल हैं। [metastable failures](https://www.usenix.org/conference/osdi22/presentation/huang-lexiang) पर शोध retries को एक क्लासिक बनाए रखने वाले प्रभाव के रूप में पहचानता है: मूल trigger चले जाने के बाद भी सिस्टम बंद रहता है।

## लक्षण

- **त्रुटियाँ बढ़ने पर अनुरोध दर बढ़ती है।** आने वाले अनुरोधों और त्रुटि दरों के graphs एक साथ चलते हैं। एक स्वस्थ सिस्टम अपनी त्रुटि दर की परवाह किए बिना लगभग स्थिर माँग देखता है।
- **outage अपने कारण से अधिक जीवित रहता है।** एक database failover 20 सेकंड लेता है, लेकिन database वापस आने के बाद सर्विस 20 मिनट तक अतिभारित रहती है।
- **घटना के दौरान अधिकांश traffic retries है।** logs वही अनुरोध identifiers, या वही idempotency keys, बार-बार आते दिखाते हैं।
- **समकालिक spikes।** भार निश्चित अंतरालों (हर 1 सेकंड, हर 5 सेकंड) पर लहरों में आता है क्योंकि clients समान, बिना jitter के retry देरी का उपयोग करते हैं।
- **clients रुकने के बाद ही पुनर्प्राप्ति।** सर्विस तब ठीक होती है जब कोई traffic block करता है, callers को restart करता है, या एक configuration बदलाव deploy करता है जो retries को अक्षम करता है।
- **हर hop पर retries वाली गहरी call श्रृंखलाएँ।** gateway, backend-for-frontend, domain सर्विस, और database driver हर एक की अपनी retry नीति है।

## कारण

- **हर त्रुटि पर retry करना।** एक अतिभारित सर्विस से एक `503 Service Unavailable` या एक timeout को retry करना उसी चीज़ पर भार जोड़ता है जो अतिभारित है।
- **कोई देरी नहीं, या एक निश्चित देरी।** तत्काल retries, या हर client से एक ही निश्चित अंतराल पर retries, विस्फोटों में sync होते हैं।
- **असीमित या उदार प्रयास गिनती।** “काम करने तक retry करें” loops कभी हार नहीं मानते।
- **कई परतों पर retries।** अगर तीन परतों में से हर एक 4 तक प्रयास करती है, तो एक user अनुरोध नीचे की सर्विस को 4 × 4 × 4 = 64 calls बन सकता है।
- **काम से छोटे timeouts।** एक client जो 1 सेकंड के बाद time out होता है और retry करता है, एक सर्विस के विरुद्ध जो भार में 2 सेकंड लेती है, उस काम को छोड़ देता है जो server अभी भी कर रहा है और उसमें से और जोड़ता है।
- **कॉपी-पेस्ट लचीलापन डिफ़ॉल्ट।** libraries एक retry नीति जोड़ना आसान बनाती हैं, और टीमें पूरे सिस्टम पर विचार किए बिना हर जगह एक जोड़ती हैं।

## परिणाम

- **भार प्रवर्धन।** सर्विस एक घटना के दौरान अपनी वास्तविक माँग का एक गुणज देखती है, अक्सर इसे ख़राब से बंद तक धकेलने के लिए पर्याप्त।
- **लंबे outages।** मूल कारण ठीक होने के बाद भी, retries का backlog सर्विस को संतृप्त रखता है। यह अपने ही clients द्वारा बनाए रखी गई एक [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) है।
- **बर्बाद काम।** servers उन अनुरोधों को संसाधित करते हैं जिनके callers पहले ही हार मान चुके हैं और retry कर चुके हैं, इसलिए उपयोगी throughput गिरता है भले ही कुल काम बढ़ता है।
- **डुप्लिकेट side effects।** ग़ैर-idempotent operations को retry करना डुप्लिकेट orders, charges, या संदेश बनाता है।
- **शोरगुल वाली, भ्रामक telemetry।** अनुरोध गिनती फूलती है और त्रुटि दरें वास्तविक user प्रभाव से बदतर दिखती हैं, जो निदान को धीमा करता है।

## उदाहरण

एक mobile app एक API gateway को call करता है, जो एक order सर्विस को call करता है, जो एक inventory सर्विस को call करती है। हर परत एक अलग टीम द्वारा लिखी गई, और हर एक ने अपना “सुरक्षित” retry loop जोड़ा: तीन retries, एक निश्चित 100-millisecond विराम, किसी भी त्रुटि पर।

```typescript
async function withRetry<T>(operation: () => Promise<T>, retries = 3): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      if (attempt >= retries) throw error;
      await new Promise((resolve) => setTimeout(resolve, 100)); // fixed delay, no jitter
    }
  }
}

// Order service: reserves stock for each line, retrying every failure.
export async function reserveStock(orderId: string, sku: string, quantity: number): Promise<void> {
  await withRetry(async () => {
    const response = await fetch("https://inventory.internal/reservations", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ orderId, sku, quantity }),
      signal: AbortSignal.timeout(1_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
  });
}
```

gateway order सर्विस को अपनी call को उसी `withRetry` में लपेटता है, और mobile app भी retry करता है। एक दिन inventory database धीमा होता है और आरक्षण 1.5 सेकंड लेने लगते हैं। हर call अब 1 सेकंड पर time out होती है, इसलिए हर user अनुरोध order सर्विस पर 4 प्रयास उत्पन्न करता है, जिनमें से हर एक inventory पर 4 प्रयास करता है: प्रति gateway प्रयास 16 inventory calls, और app में प्रति tap 64। inventory traffic एक मिनट के भीतर दस गुना से अधिक उछलता है, database और धीमा होता है, और सिस्टम एक ऐसी स्थिति में बंद हो जाता है जहाँ लगभग सारा काम छोड़े अनुरोधों के retries है। database ठीक करने से तब तक मदद नहीं मिलती जब तक retries ख़ाली न हों।

## रीफ़ैक्टर किया गया समाधान

retries उपयोगी हैं; अनियंत्रित retries समस्या हैं। refactored client कई नियंत्रण एक साथ लागू करता है:

1. **केवल उन त्रुटियों को retry करें जो क्षणिक होने की संभावना है**, और `408` और `429` के अलावा कभी `4xx` responses नहीं।
2. **[जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) का उपयोग करें** ताकि retries लहरों में आने के बजाय फैलें।
3. **`Retry-After` का सम्मान करें** जब server इसे भेजता है।
4. **एक retry बजट का उपयोग करें** जो retries को प्रति client सामान्य traffic के एक अंश तक सीमित करता है। जब निर्भरता व्यापक रूप से विफल हो रही है, बजट सूख जाता है और client प्रवर्धन के बजाय तेज़ी से विफल होता है।
5. **caller की समय-सीमा का सम्मान करें** ताकि caller के पहले ही हार मानने के बाद कोई retry शुरू न हो ([डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें)।
6. **केवल एक परत पर retry करें**, और responses को चिह्नित करें ताकि upstream परतें जानें कि फिर से retry नहीं करना है।

```typescript
// Token-bucket retry budget: each success earns a fraction of a token; each retry spends one.
export class RetryBudget {
  private tokens: number;

  constructor(private readonly maxTokens = 10, private readonly tokenRatio = 0.1) {
    this.tokens = maxTokens;
  }

  onSuccess(): void {
    this.tokens = Math.min(this.maxTokens, this.tokens + this.tokenRatio);
  }

  tryAcquire(): boolean {
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

class HttpError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs?: number) {
    super(`HTTP ${status}`);
  }
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

function isRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  return error instanceof TypeError || (error instanceof DOMException && error.name === "TimeoutError");
}

function parseRetryAfter(header: string | null): number | undefined {
  if (!header) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1_000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

interface RetryOptions {
  maxAttempts: number;
  baseDelayMs: number;
  maxDelayMs: number;
  deadline: number; // epoch milliseconds by which the caller needs an answer
  budget: RetryBudget;
}

export async function callWithRetry<T>(operation: (signal: AbortSignal) => Promise<T>, options: RetryOptions): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const remaining = options.deadline - Date.now();
    if (remaining <= 0) throw new Error("deadline exceeded");
    try {
      const result = await operation(AbortSignal.timeout(remaining));
      options.budget.onSuccess();
      return result;
    } catch (error) {
      if (!isRetryable(error) || attempt >= options.maxAttempts || !options.budget.tryAcquire()) throw error;
      const backoff = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      const serverHint = error instanceof HttpError ? error.retryAfterMs : undefined;
      const delay = Math.max(serverHint ?? 0, Math.random() * backoff); // full jitter, never sooner than Retry-After
      if (Date.now() + delay >= options.deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
}
```

order सर्विस अब inventory calls के लिए एकमात्र retry नीति की स्वामी है। यह `Retry-After` header के साथ `503` लौटाकर अपने callers को retry न करने को कहती है, और gateway और app केवल उन connection विफलताओं पर retry करने के लिए configured हैं जो कभी order सर्विस तक नहीं पहुँचीं।

```typescript
const inventoryBudget = new RetryBudget(10, 0.1); // retries limited to roughly 10% of successful traffic

export async function reserveStock(orderId: string, sku: string, quantity: number, deadline: number): Promise<void> {
  await callWithRetry(
    async (signal) => {
      const response = await fetch("https://inventory.internal/reservations", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": `${orderId}:${sku}` },
        body: JSON.stringify({ orderId, sku, quantity }),
        signal,
      });
      if (!response.ok) throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
    },
    { maxAttempts: 3, baseDelayMs: 100, maxDelayMs: 2_000, deadline, budget: inventoryBudget },
  );
}
```

इन बदलावों के साथ उसी धीमेपन के दौरान सबसे बुरा मामला 64 के बजाय प्रति user अनुरोध लगभग 1.1 inventory calls है। idempotency key एक side-effecting call के लिए retries को सुरक्षित बनाती है ([आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें), और समय-सीमा उन retries को रोकती है जिन्हें user कभी नहीं देखेगा।

निरंतर विफलताओं के लिए, निर्भरता के सामने एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) जोड़ें: retry बजट प्रवर्धन को सीमित करता है, और breaker probes सफल होने तक calls को पूरी तरह रोकता है। server की तरफ़, [लोड शेडिंग](../लोड-शेडिंग/) अतिरिक्त काम को सस्ते में और जल्दी अस्वीकार करता है, जो server को उन अनुरोधों का उत्तर देने के लिए पर्याप्त स्वस्थ रखता है जिन्हें यह स्वीकार करता है। इन्हें स्पष्ट रूप से अलग करें: [रीट्राई](../रीट्राई/) client-side pattern है जो संक्षिप्त दोषों से उबरता है; एक retry storm वह है जो retry बजट, backoff, और परत अनुशासन के बिना बन जाता है; circuit breaker और load shedding हर तरफ़ के सुरक्षा वाल्व हैं।

और implementation सलाह:

- **अपने metrics में retries गिनें।** पहले प्रयासों और retries के लिए अलग counters उत्सर्जित करें। एक बढ़ता अनुपात एक प्रारंभिक चेतावनी है।
- **fault injection के साथ परीक्षण करें।** एक staging environment में एक निर्भरता को धीमा करें और मापें कि अनुरोध मात्रा कैसे बदलती है। अगर यह बढ़ती है, तो आपके पास एक प्रतीक्षारत तूफ़ान है।
- **हर आवधिक चीज़ पर jitter लगाएँ।** reconnect loops, cache refreshes, और cron-शैली jobs भी sync होते हैं।
- **timeouts को call श्रृंखला के साथ संगत बनाएँ।** आंतरिक timeouts बाहरी वालों से छोटे होने चाहिए, अन्यथा बाहरी परत उस काम को retry करती है जो आंतरिक परत अभी भी कर रही है।

## कब उपयोग करें

आक्रामक retry संकीर्ण मामलों में एक स्वीकार्य, जानबूझकर चुनाव हो सकता है:

- **विशाल अतिरिक्त क्षमता वाली एक सेवा को कॉल करने वाला एक अकेला क्लाइंट।** एक डाउनलोड को कुछ बार दोबारा आज़माने वाला एक कमांड-लाइन टूल एक कंटेंट डिलीवरी नेटवर्क को अतिभारित नहीं कर सकता।
- **स्वतंत्र प्रतिकृतियों के विरुद्ध पुनःप्रयास।** एक अलग प्रतिकृति को भेजे गए हेज्ड या दोहराए अनुरोध, एक सख़्त बजट के साथ, किसी एक सर्वर पर भार बढ़ाए बिना टेल विलंबता कम कर सकते हैं ([हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) देखें)।
- **कनेक्शन स्थापना विफलताएँ जो कभी सर्वर तक नहीं पहुँचीं।** एक विफल डीएनएस लुकअप या अस्वीकृत कनेक्शन को कुछ बार दोबारा आज़माना लगभग कोई सर्वर भार नहीं जोड़ता।
- **बैकऑफ़ के साथ ऑफ़लाइन-प्रथम क्लाइंट।** पृष्ठभूमि में सिंक करने वाला एक मोबाइल ऐप अनिश्चित काल तक दोबारा आज़मा सकता है, जब तक यह लंबे अंतरालों तक पीछे हटता है और जिटर करता है।

## कब उपयोग न करें

- **जब कई clients एक निर्भरता साझा करते हैं।** उनके retries जुड़ते हैं, और निर्भरता योग देखती है।
- **जब त्रुटि अतिभार का संकेत देती है।** `503`, `429`, और timeouts का अक्सर मतलब “कम भेजें” है, “फिर से भेजें” नहीं।
- **जब कई परतें पहले से retry करती हैं।** एक परत चुनें और बाक़ी हटा दें।
- **जब operation idempotent नहीं है।** एक idempotency key के बिना, retries डुप्लिकेट side effects बनाते हैं।
- **जब caller की समय-सीमा बीत गई है।** एक retry जिसकी कोई प्रतीक्षा नहीं करेगा शुद्ध बर्बादी है।

## संबंधित पैटर्न

- [रीट्राई](../रीट्राई/): वैध pattern जिसे यह anti-pattern भ्रष्ट करता है।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): retries को समय के साथ फैलाता है ताकि clients sync न हों।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): निरंतर विफलता के दौरान calls को पूरी तरह रोकता है, स्रोत पर तूफ़ान समाप्त करता है।
- [लोड शेडिंग](../लोड-शेडिंग/): server-side सुरक्षा जो अतिरिक्त काम को सस्ते में अस्वीकार करती है।
- [टाइमआउट](../टाइमआउट/): हर प्रयास को सीमित करता है; परतों के पार बेमेल timeouts एक सामान्य trigger हैं।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): शेष समय बजट को call श्रृंखला में नीचे पास करता है ताकि कोई परत इसके पार retry न करे।
- [बैकप्रेशर](../बैकप्रेशर/): producers को अधिक कठोरता से retry करने के बजाय धीमा होने का संकेत देता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): side-effecting operations के retries को सुरक्षित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Retry Storm antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Microsoft, “Retry pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”, जो retry बजट और प्रति-अनुरोध retry सीमाओं पर चर्चा करता है। <https://sre.google/sre-book/addressing-cascading-failures/>
- Lexiang Huang और सहयोगी, “Metastable Failures in the Wild”, 16th USENIX Symposium on Operating Systems Design and Implementation (OSDI), 2022। <https://www.usenix.org/conference/osdi22/presentation/huang-lexiang>
- Nathan Bronson और सहयोगी, “Metastable Failures in Distributed Systems”, Workshop on Hot Topics in Operating Systems (HotOS), 2021।
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022, जो `Retry-After` header और `503` status code को परिभाषित करता है। `429` status code RFC 6585 से आता है। <https://www.rfc-editor.org/rfc/rfc9110>
- Wikipedia, “Thundering herd problem”। <https://en.wikipedia.org/wiki/Thundering_herd_problem>
