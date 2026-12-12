---
title: टाइमआउट
slug: टाइमआउट
category: resilience
kind: pattern
summary: किसी भी कॉल के response की प्रतीक्षा की अवधि पर एक ऊपरी सीमा रखें, और समय ख़त्म होने को एक सामान्य, संभालने योग्य विफलता मानें।
aliases:
  - टाइमआउट
  - समय-सीमा
  - Timeout
  - Time limit
  - Time limiter
tags:
  - fault-tolerance
  - distributed-systems
  - latency
  - stability
related:
  - डेडलाइन-प्रोपेगेशन
  - रीट्राई
  - सर्किट-ब्रेकर
  - बल्कहेड
  - फ़ॉलबैक
  - हेज्ड-रिक्वेस्ट
  - फ़ेल-फ़ास्ट
---
# टाइमआउट

## सारांश

एक timeout सीमित करता है कि एक caller किसी ऑपरेशन के पूरा होने की कितनी देर प्रतीक्षा करता है। जब सीमा गुज़रती है, तो caller प्रतीक्षा बंद करता है, जो पकड़े था उसे छोड़ता है, और परिणाम को एक विफलता के रूप में संभालता है। timeouts वितरित सिस्टमों में सबसे बुनियादी स्थिरता तंत्र हैं, क्योंकि उनके बिना एक अकेली अटकी निर्भरता caller के हर thread, connection, और request को हमेशा के लिए पकड़ सकती है।

## अन्य नाम

समय सीमा (time limit), समय सीमक (time limiter, Resilience4j का नाम)। जब सीमा समय के एक निरपेक्ष बिंदु के रूप में व्यक्त हो और सर्विसों के बीच भेजी जाए, तो इसे आमतौर पर एक deadline कहा जाता है; [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) देखें।

## उद्देश्य

गारंटी दें कि कोई caller एक remote संसाधन पर अनिश्चित काल तक प्रतीक्षा न करे, ताकि धीमी या अनुत्तरदायी निर्भरताएँ सीमित संसाधन ख़र्च करें और स्पष्ट विफलताएँ पैदा करें जिन पर बाक़ी सिस्टम प्रतिक्रिया कर सके।

## समस्या

आपकी इन्वेंटरी सर्विस storefront के लिए “इस product की कितनी इकाइयाँ उपलब्ध हैं?” का उत्तर देती है। ऐसा करने के लिए यह अपने डेटाबेस से query करती है और एक गोदाम सर्विस को कॉल करती है। एक रात, एक नेटवर्क बदलाव गोदाम सर्विस को पहुँच योग्य लेकिन black-holed छोड़ देता है: TCP connection खुलता है, request भेजा जाता है, और कोई response कभी वापस नहीं आता। कोई त्रुटि नहीं, कोई reset नहीं, बस चुप्पी।

इन्वेंटरी सर्विस के HTTP client में कोई request timeout कॉन्फ़िगर नहीं है। हर storefront request अब एक socket पर प्रतीक्षा करता है जो कभी डेटा नहीं लौटाएगा। डिफ़ॉल्ट operating system TCP सेटिंग्स उस प्रतीक्षा को कई मिनटों तक चलने दे सकती हैं। एक मिनट के भीतर, client के pool का हर connection अटका है। नए requests एक connection के लिए कतार में लगते हैं। इन्वेंटरी पर storefront की अपनी कॉलें उनके पीछे ढेर होती हैं, storefront के workers भर जाते हैं, और home page load होना बंद कर देता है। गोदाम सर्विस एक पेज की एक मामूली सुविधा है, और उसने पूरी site गिरा दी।

मूल कारण नेटवर्क बदलाव नहीं। यह है कि श्रृंखला में कुछ भी प्रतीक्षा बंद करने को तैयार नहीं था। Michael Nygard की *Release It!* integration points को सिस्टमों के प्रमुख हत्यारे के रूप में अलग करती है, और एक timeout के बिना एक कॉल बिना किसी रक्षा का एक integration point है।

## संदर्भ और प्रभावी कारक

- **remote कॉलें अटक सकती हैं।** खोए packets, resets न भेजने वाले मृत hosts, अटका garbage collection, deadlocked सर्वर, और भरी queues सभी caller को चुप्पी जैसे दिखते हैं।
- **प्रतीक्षा संसाधन पकड़ती है।** हर लंबित कॉल एक socket, एक pool slot, memory, और अक्सर दूसरे छोर पर एक उपयोगकर्ता रखती है।
- **डिफ़ॉल्ट ख़तरनाक हैं।** कई clients बिना timeout या बहुत लंबे वालों के साथ आते हैं, और अलग परतें (connect, read, कुल request) अलग डिफ़ॉल्ट रखती हैं।
- **बहुत छोटा भी एक विफलता है।** निर्भरता की सामान्य tail latency से नीचे एक timeout स्वस्थ-लेकिन-धीमे responses को त्रुटियों में बदलता है, और भार जोड़ने वाले पुनःप्रयासों को आमंत्रित करता है।
- **time out होना काम को पलटता नहीं।** caller के हार मानने के बाद सर्वर ऑपरेशन पूरा कर सकता है, इसलिए एक time-out हुए write का परिणाम अज्ञात है।
- **नेस्टेड कॉलें एक घड़ी साझा करती हैं।** 2-सेकंड बजट वाला एक उपयोगकर्ता request जो तीन सर्विसों तक फैलता है, हर एक को 2 सेकंड नहीं दे सकता।

## समाधान

process सीमा पार करने वाली हर कॉल को एक स्पष्ट समय सीमा दें, और समाप्ति को एक त्रुटि बनाएँ जिसे caller सोच-समझकर संभाले।

1. **सीमा डेटा से सेट करें।** इसे निर्भरता के अवलोकित latency वितरण पर आधारित करें, आमतौर पर सफल कॉलों के एक ऊँचे percentile (उदाहरण के लिए 99वें या 99.9वें) से थोड़ा ऊपर, और caller के अपने बजट से नीचे।
2. **हर चरण ढकें।** connection स्थापना, पूरा request (body पढ़ने सहित), और pool प्राप्ति सीमित करें। एक अकेला read timeout हर कुछ सेकंड में एक byte टपकाने वाले सर्वर को नहीं रोकता।
3. **रद्द करें, सिर्फ़ छोड़ें नहीं।** जब सीमा गुज़रे, तो अंतर्निहित I/O abort करें ताकि socket और memory मुक्त हों, और caller की ओर से शुरू किए काम तक रद्दीकरण प्रसारित करें।
4. **timeout को स्पष्ट रूप से संभालें।** प्रति कॉल तय करें कि पुनःप्रयास करना है (केवल idempotent होने पर), fallback करना है, या एक स्पष्ट त्रुटि के साथ request विफल करना है।
5. **परतों के पार बजट बनाएँ।** भीतरी timeouts बाहरी वालों से छोटे होने चाहिए, और आदर्श रूप से कुल request के शेष समय से व्युत्पन्न।

प्रतिभागी हैं:

- **Caller**: ऑपरेशन शुरू करता है और समय बजट का मालिक है।
- **Timer**: बजट ख़र्च होने पर fire होता है।
- **रद्दीकरण संकेत**: “अभी रुको” को I/O परत और किसी भी नेस्टेड काम तक ले जाता है (TypeScript में, एक `AbortSignal`)।
- **ऑपरेशन**: remote कॉल, जिसे संकेत का सम्मान करना होगा।
- **Timeout handler**: समाप्ति को एक पुनःप्रयास, एक [फ़ॉलबैक](../फ़ॉलबैक/), या एक त्रुटि से जोड़ता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Caller
    participant T as Timer
    participant S as Remote service
    C->>T: start (limit 800 ms)
    C->>S: request (with cancellation signal)
    Note over S: no response
    T-->>C: limit reached
    C->>S: abort (close socket)
    C->>C: handle TimeoutError: fallback, retry, or fail
```

caller request के साथ एक timer शुरू करता है और timer को एक रद्दीकरण संकेत से जोड़ता है। अगर response पहले आता है, तो timer साफ़ होता है। अगर timer पहले fire होता है, तो संकेत request को abort करता है, connection मुक्त होता है, और caller एक विशिष्ट timeout त्रुटि प्राप्त करता है जिसे वह एक सर्वर त्रुटि से अलग बता सकता है।

## उदाहरण

नीचे की इन्वेंटरी सर्विस एक कुल request बजट सेट करती है, शेष बजट से प्रति-कॉल timeouts व्युत्पन्न करती है, और गोदाम सर्विस के बहुत धीमे होने पर एक cached अनुमान पर fallback करती है। यह `AbortSignal.timeout` और `AbortSignal.any` उपयोग करती है, जो आधुनिक browsers में और Node.js 20 और बाद में उपलब्ध हैं।

```typescript
export class TimeoutError extends Error {
  constructor(public readonly operation: string, public readonly limitMs: number) {
    super(`${operation} timed out after ${limitMs} ms`);
    this.name = "TimeoutError";
  }
}

/** A request-scoped time budget that nested calls draw from. */
export class Deadline {
  private readonly expiresAt: number;

  constructor(budgetMs: number, private readonly now: () => number = Date.now) {
    this.expiresAt = now() + budgetMs;
  }

  remainingMs(): number {
    return Math.max(0, this.expiresAt - this.now());
  }

  /** The smaller of a per-call limit and what is left of the overall budget. */
  limitFor(perCallMs: number): number {
    return Math.min(perCallMs, this.remainingMs());
  }
}

export async function withTimeout<T>(
  operation: string,
  limitMs: number,
  run: (signal: AbortSignal) => Promise<T>,
  parent?: AbortSignal,
): Promise<T> {
  if (limitMs <= 0) throw new TimeoutError(operation, 0);
  const timer = AbortSignal.timeout(limitMs);
  const signal = parent ? AbortSignal.any([parent, timer]) : timer;
  try {
    return await run(signal);
  } catch (error) {
    if (timer.aborted) throw new TimeoutError(operation, limitMs);
    throw error;
  }
}
```

उपलब्धता endpoint में उपयोग:

```typescript
interface Availability {
  sku: string;
  available: number;
  source: "live" | "cached";
}

declare const db: {
  query<R>(sql: string, params: unknown[], options: { signal: AbortSignal }): Promise<R[]>;
};
declare const availabilityCache: {
  get(sku: string): number | undefined;
  set(sku: string, value: number): void;
};

async function fetchWarehouseStock(sku: string, signal: AbortSignal): Promise<number> {
  const response = await fetch(`https://warehouse.internal.example.com/v1/stock/${encodeURIComponent(sku)}`, {
    signal,
  });
  if (!response.ok) throw new Error(`warehouse returned HTTP ${response.status}`);
  const body = (await response.json()) as { onHand: number };
  return body.onHand;
}

export async function getAvailability(sku: string, requestSignal: AbortSignal): Promise<Availability> {
  const deadline = new Deadline(1_000); // the storefront expects an answer within 1 s

  const [{ reserved }] = await withTimeout(
    "reservations query",
    deadline.limitFor(300),
    (signal) =>
      db.query<{ reserved: number }>(
        "SELECT coalesce(sum(quantity), 0) AS reserved FROM reservations WHERE sku = $1",
        [sku],
        { signal },
      ),
    requestSignal,
  );

  try {
    const onHand = await withTimeout(
      "warehouse stock",
      deadline.limitFor(600),
      (signal) => fetchWarehouseStock(sku, signal),
      requestSignal,
    );
    availabilityCache.set(sku, onHand);
    return { sku, available: Math.max(0, onHand - reserved), source: "live" };
  } catch (error) {
    const cached = availabilityCache.get(sku);
    if (error instanceof TimeoutError && cached !== undefined) {
      console.warn(error.message, { sku });
      return { sku, available: Math.max(0, cached - reserved), source: "cached" };
    }
    throw error;
  }
}
```

तीन विवरण मायने रखते हैं। प्रति-कॉल सीमाएँ (300 ms और 600 ms) हर निर्भरता के latency profile से आती हैं, लेकिन `limitFor` उन्हें सिकोड़ता है जब कुल बजट लगभग ख़र्च हो चुका हो, इसलिए endpoint कभी अपना 1-सेकंड वादा पार नहीं करता। timeout वास्तविक `fetch` और query को abort करता है बजाय केवल उनके परिणामों को अनदेखा करने के, इसलिए sockets मुक्त होते हैं। और `TimeoutError` एक विशिष्ट टाइप है, इसलिए fallback केवल धीमेपन पर लागू होता है, न कि, मान लीजिए, एक अज्ञात product के लिए एक `404` पर।

## कब उपयोग करें

- हर नेटवर्क कॉल: HTTP, gRPC, डेटाबेस queries, cache lookups, message broker publishes, DNS lookups।
- दुर्लभ साझा संसाधन प्राप्त करना: connection pool checkouts, locks, semaphores।
- एक ज्ञात latency वादे वाले उपयोगकर्ता-सामने ऑपरेशनों की प्रतीक्षा, जैसे एक पेज render या एक API service-level objective।
- fan-out requests जहाँ एक धीमी शाखा अन्यथा पूरे response को रोक देगी।
- पृष्ठभूमि jobs जो तृतीय पक्षों को कॉल करते हैं, ताकि एक अटका vendor एक worker को हमेशा के लिए न जमाए।

## कब उपयोग न करें

- विशुद्ध रूप से CPU-बद्ध in-process काम जिसे बाधित नहीं किया जा सकता। एक timer उसी thread पर एक कसे loop को नहीं रोक सकता; काम को एक worker पर ले जाएँ और उसके बजाय उसे समाप्त करें, या input आकार सीमित करें।
- ऐसे ऑपरेशन जिनकी अवधि वैध रूप से असीमित है और प्रगति के रूप में बेहतर व्यक्त होती है, जैसे एक बड़ी file upload। एक कुल सीमा के बजाय एक निष्क्रिय timeout (N सेकंड तक कोई bytes नहीं) उपयोग करें।
- गैर-idempotent writes को रद्द करने और मान लेने के तरीक़े के रूप में कि वे नहीं हुए। एक timeout आपको कुछ नहीं बताता कि सर्वर ने पूरा किया या नहीं; मिलान करें या एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) उपयोग करें।
- हर जगह एक ही स्थिरांक कॉपी करना। एक अकेला वैश्विक “30 सेकंड” एक नीति है जिसे किसी ने नहीं चुना; प्रति निर्भरता सीमाएँ सेट करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी भी धीमी निर्भरता द्वारा पकड़े जा सकने वाले संसाधन सीमित करता है | बहुत छोटी सीमाएँ स्वस्थ requests विफल करती हैं और त्रुटि दरें फुलाती हैं |
| चुप अटकाव को स्पष्ट, अवलोकनीय त्रुटियों में बदलता है | एक time-out हुए write का परिणाम अज्ञात है |
| आपके अपने callers के प्रति latency वादों को लागू करने योग्य बनाता है | प्रति-निर्भरता समायोजन चाहिए जो सिस्टम बदलने पर खिसकता है |
| circuit breakers और पुनःप्रयासों को एक ऐसा संकेत देता है जिस पर वे कार्य कर सकें | छोड़ा काम सर्वर पर चलता रह सकता है और क्षमता बर्बाद कर सकता है |
| आधुनिक रद्दीकरण primitives के साथ लागू करना सस्ता | समन्वित न हुए नेस्टेड timeouts एक-दूसरे का खंडन करते हैं |

केंद्रीय तनाव एक धीमी-लेकिन-स्वस्थ निर्भरता को पर्याप्त समय देने और एक ऐसी से अपनी रक्षा करने के बीच है जो कभी उत्तर नहीं देगी। सीमा बहुत ऊँची सेट करें और एक अटकाव फिर भी आपके संसाधन सोखता है, बस धीरे। बहुत कम सेट करें और आप सामान्य tail latency को त्रुटियों में बदलते हैं, जो फिर भार जोड़ने वाले पुनःप्रयास ट्रिगर करती हैं। बाहर का रास्ता मापन है: हर निर्भरता के latency percentiles जानें, सीमा उस tail से ठीक ऊपर सेट करें जिसकी आप प्रतीक्षा करने को तैयार हैं, और सुनिश्चित करें कि नेस्टेड सीमाओं का योग सबसे बाहरी बजट के अंदर फ़िट हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **डिफ़ॉल्ट जाँचें।** हर client library का audit करें। कुछ में कोई कुल request timeout ही नहीं; दूसरे केवल connection setup सीमित करते हैं। उदाहरण के लिए, Node.js का `fetch` कार्यान्वयन केवल headers और body की प्रतीक्षा में निष्क्रियता सीमित करता है (डिफ़ॉल्ट रूप से कई मिनट) और जब तक आप एक signal न दें कोई कुल request सीमा नहीं रखता।
- **body को भी सीमित करें।** एक timeout जो headers को ढकता है लेकिन body streaming को नहीं, एक धीमे सर्वर को अनिश्चित काल तक डेटा टपकाने देता है।
- **timeouts और पुनःप्रयासों को एक बजट चाहिए।** हर एक 2-सेकंड timeout वाले तीन प्रयास backoff से पहले 6-सेकंड का सबसे बुरा मामला है। सुनिश्चित करें कि यह caller की सीमा में फ़िट हो, या [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) को बाद के प्रयास सिकोड़ने दें।
- **timeout को breaker के अंदर रखें।** एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) धीमी कॉलों को केवल तभी विफलताओं के रूप में देखता है जब एक timeout उन्हें बदले।
- **एक bulkhead के साथ जोड़ें।** timeouts सीमित करते हैं कि हर कॉल एक संसाधन कितनी देर पकड़ती है; एक [बल्कहेड](../बल्कहेड/) सीमित करता है कि कितनी कॉलें एक साथ उसे पकड़ें। आपको दोनों चाहिए, क्योंकि एक ऊँची request दर गुणा एक मामूली timeout फिर भी एक pool भर सकता है (यह [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) है: समवर्तिता बराबर आगमन दर गुणा सिस्टम में समय)।
- **सर्वर-पक्ष सीमाएँ भी सेट करें।** डेटाबेस statement timeouts और सर्वर request timeouts छोड़े गए काम को client के हार मानने के बाद चलते रहने से रोकते हैं।
- **tail latency के लिए hedging पर विचार करें।** अगर requests का एक छोटा अंश बहुत धीमा है, तो [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) एक timeout और फिर एक पुनःप्रयास से बेहतर हो सकते हैं।
- **latency injection से टेस्ट करें।** staging में कृत्रिम विलंब और black-holed connections जोड़ें, और assert करें कि caller अपने बजट के भीतर विफल हो।

## ज्ञात उपयोग

- जीआरपीसी clients से deadlines में सोचने की अपेक्षा करता है; एक के बिना कॉल अनिश्चित काल तक प्रतीक्षा करती है, और gRPC दस्तावेज़ीकरण हमेशा एक सेट करने की सलाह देता है।
- रेज़िलिएंस4जे का TimeLimiter और Polly की timeout रणनीति Java और .NET में कॉलों को समय सीमाओं से लपेटते हैं।
- पोस्टग्रेएसक्यूएल की `statement_timeout` और `lock_timeout` सेटिंग्स बहुत लंबी चलने वाली queries और lock प्रतीक्षाओं को abort करती हैं।
- एनवॉय और दूसरे proxies प्रति-route request timeouts और निष्क्रिय timeouts लागू करते हैं।
- नेटफ़्लिक्स Hystrix ने डिफ़ॉल्ट रूप से हर निर्भरता कॉल को एक timeout में लपेटा।

## संबंधित पैटर्न

- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): शेष समय बजट को downstream सर्विसों तक भेजता है ताकि नेस्टेड timeouts सहमत हों।
- [रीट्राई](../रीट्राई/): अक्सर एक idempotent कॉल पर timeout के बाद का अगला चरण।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): timeouts को विफलताओं के रूप में गिनता है और बार-बार time out होने वाली निर्भरता को कॉल करना बंद करता है।
- [बल्कहेड](../बल्कहेड/): समवर्तिता सीमित करता है जहाँ timeout अवधि सीमित करता है।
- [फ़ॉलबैक](../फ़ॉलबैक/): समय ख़त्म होने पर क्या लौटाना है।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): एक timeout की प्रतीक्षा किए बिना tail latency घटाता है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): अटकने के बजाय जल्दी विफलता रिपोर्ट करने का व्यापक सिद्धांत।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। timeouts इसके मूल स्थिरता पैटर्नों में से एक हैं। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- gRPC, “gRPC and Deadlines”, gRPC blog। <https://grpc.io/blog/deadlines/>
- Jeffrey Dean और Luiz André Barroso, “The Tail at Scale”, *Communications of the ACM* 56(2), 2013। <https://doi.org/10.1145/2408776.2408794>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- MDN Web Docs, “AbortSignal: timeout() static method”। <https://developer.mozilla.org/en-US/docs/Web/API/AbortSignal/timeout_static>
- Polly दस्तावेज़ीकरण, “Timeout resilience strategy”। <https://www.pollydocs.org/strategies/timeout.html>
- Resilience4j दस्तावेज़ीकरण, “TimeLimiter”। <https://resilience4j.readme.io/docs/timeout>
- PostgreSQL दस्तावेज़ीकरण, “Client Connection Defaults” (`statement_timeout`, `lock_timeout`)। <https://www.postgresql.org/docs/current/runtime-config-client.html>
- Wikipedia, “Timeout (computing)”। <https://en.wikipedia.org/wiki/Timeout_(computing)>
