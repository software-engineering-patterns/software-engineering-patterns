---
title: रीट्राई
slug: रीट्राई
category: resilience
kind: pattern
summary: जब एक कॉल ऐसे कारण से विफल होती है जो गुज़र जाने की संभावना है, तो उसे सीमित बार, एक विलंब के साथ, और केवल तभी फिर से आज़माएँ जब उसे दोहराना सुरक्षित हो।
aliases:
  - रिट्राई
  - पुनःप्रयास
  - Retry
  - Retry with backoff
  - Automatic retry
tags:
  - fault-tolerance
  - distributed-systems
  - transient-faults
related:
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - टाइमआउट
  - सर्किट-ब्रेकर
  - आइडेम्पोटेंसी-की
  - रीट्राई-स्टॉर्म
  - हेज्ड-रिक्वेस्ट
  - फ़ॉलबैक
  - डेडलाइन-प्रोपेगेशन
---
# रीट्राई

## सारांश

Retry एक ऐसे ऑपरेशन को फिर से जारी करता है जो एक क्षणिक दोष के साथ विफल हुआ, इस दाँव पर कि अगला प्रयास सफल होगा। एक अच्छी पुनःप्रयास नीति तय करती है कि कौन सी विफलताएँ दोहराने लायक़ हैं, कितने प्रयास करने हैं, उनके बीच कितनी प्रतीक्षा करनी है, और कब हार माननी है। अच्छी तरह किया जाए, तो यह उन संक्षिप्त अड़चनों को छिपाता है जो हर वितरित सिस्टम में होती हैं; बुरी तरह किया जाए, तो यह एक छोटे outage को एक बड़े में बदल देता है।

## अन्य नाम

बैकऑफ़ के साथ पुनःप्रयास (retry with backoff), स्वचालित पुनःप्रयास (automatic retry)। कई client libraries कॉन्फ़िगरेशन को एक “retry policy” या “retry strategy” कहती हैं।

## उद्देश्य

एक application को remote कॉलों में अल्पकालिक विफलताओं (गिरे connections, संक्षिप्त अनुपलब्धता, क्षणिक throttling) से उन्हें उपयोगकर्ताओं तक लाए बिना बचने दें, जबकि पुनःप्रयासों से जुड़ने वाले अतिरिक्त भार और latency को दृढ़ नियंत्रण में रखें।

## समस्या

आपकी ऑर्डर सर्विस हर नया ऑर्डर एक प्रबंधित डेटाबेस में लिखती है और फिर एक message broker पर एक “order placed” इवेंट प्रकाशित करती है। अधिकांश दिन यह काम करता है। घंटे में कुछ बार, हालाँकि, एक कॉल विफल होती है: broker के सामने का load balancer एक connection रीसायकल करता है, डेटाबेस एक replica पर failover होता है और दो सेकंड के लिए connections मना करता है, या broker partitions rebalance करते हुए `503 Service Unavailable` का उत्तर देता है। हर विफलता कुछ सेकंड से कम रहती है, और एक क्षण बाद एक समान कॉल सफल होगी।

पुनःप्रयासों के बिना, उनमें से हर अड़चन एक विफल checkout और एक support ticket बन जाती है। स्पष्ट सुधार एक loop है जो फिर कोशिश करता है। भोले loop की, हालाँकि, अपनी समस्याएँ हैं। यह एक `400 Bad Request` का पुनःप्रयास करता है जो हमेशा विफल होगा। यह तुरंत पुनःप्रयास करता है, इसलिए यह लगातार तीन बार उसी दो-सेकंड failover window में पड़ता है। यह एक भुगतान capture का पुनःप्रयास करता है जो response खोने से पहले वास्तव में सर्वर पर सफल हुआ था, और ग्राहक से दो बार शुल्क लेता है। और जब broker वास्तव में बंद है, तो हर सर्विस का हर instance एक साथ पुनःप्रयास करता है, पहले से संघर्षरत सिस्टम पर पड़ने वाले ट्रैफ़िक को गुणा करते हुए।

तो समस्या यह है कि विफल कॉलों को तब कैसे दोहराएँ जब उन्हें दोहराना मदद करे, और केवल तभी।

## संदर्भ और प्रभावी कारक

- **अधिकांश remote विफलताएँ क्षणिक हैं।** connection resets, leader चुनाव, failovers, और throttling responses आमतौर पर मिलीसेकंड से सेकंडों में साफ़ हो जाते हैं।
- **कुछ विफलताएँ स्थायी हैं।** सत्यापन त्रुटियाँ, प्राधिकरण विफलताएँ, और “not found” पुनःप्रयास पर कभी सफल नहीं होंगी।
- **कुछ विफलताएँ अस्पष्ट हैं।** एक timeout या एक गिरा connection आपको नहीं बताता कि सर्वर ने ऑपरेशन किया या नहीं। इसे दोहराना केवल तभी सुरक्षित है जब ऑपरेशन [idempotent](https://en.wikipedia.org/wiki/Idempotence) हो।
- **पुनःप्रयास भार गुणा करते हैं।** अगर तीन परतों में से हर एक तीन बार पुनःप्रयास करती है, तो एक उपयोगकर्ता request सबसे निचली परत पर 27 कॉलें बन सकता है।
- **उपयोगकर्ताओं का एक latency बजट है।** एक ऐसे request पर 90 सेकंड पुनःप्रयास करना जिसे उपयोगकर्ता 5 के बाद छोड़ देता है, किसी की मदद नहीं करता।
- **समकालिक पुनःप्रयास टकराते हैं।** एक साथ विफल हुए और एक ही schedule पर पुनःप्रयास करने वाले clients फिर एक साथ विफल होते हैं।

## समाधान

remote कॉल को एक पुनःप्रयास नीति में लपेटें जो चार प्रश्नों का स्पष्ट उत्तर देती है:

1. **क्या यह विफलता पुनःप्रयास योग्य है?** परिणामों को वर्गीकृत करें। connection त्रुटियाँ, idempotent कॉलों पर timeouts, `408`, `429 Too Many Requests`, `502`, `503`, और `504` आमतौर पर हैं। दूसरे `4xx` responses नहीं।
2. **क्या यह ऑपरेशन दोहराने में सुरक्षित है?** reads और स्वाभाविक रूप से idempotent writes (एक पूरा संसाधन `PUT` करना, `DELETE`) हैं। गैर-idempotent writes केवल सर्वर द्वारा सम्मानित एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के साथ सुरक्षित हैं।
3. **कितनी प्रतीक्षा करनी है?** एक ऐसा विलंब उपयोग करें जो प्रयासों के बीच बढ़े, आमतौर पर [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/)। मौजूद होने पर सर्वर-प्रदत्त `Retry-After` header का सम्मान करें।
4. **कब रुकना है?** प्रयासों की संख्या और कुल बीता समय दोनों सीमित करें, और caller की समय-सीमा और रद्दीकरण का सम्मान करें।

प्रतिभागी हैं:

- **Caller**: वह कोड जिसे परिणाम चाहिए।
- **पुनःप्रयास नीति**: वर्गीकारक, प्रयास सीमा, विलंब schedule, और कुल बजट।
- **ऑपरेशन**: remote कॉल, आदर्श रूप से अपने प्रति-प्रयास [टाइमआउट](../टाइमआउट/) के साथ।
- **घड़ी और sleeper**: inject योग्य ताकि टेस्ट वास्तव में प्रतीक्षा न करें।

Retry stack की एक परत में होता है, आमतौर पर वह जो उपयोगकर्ता-सामने request के सबसे निकट है और फिर भी पूरा बजट देख सकती है, या विफल होती निर्भरता के सबसे निकट वाली अगर client library पहले से पुनःप्रयास करती है। एक चुनें और बाक़ी जगह पुनःप्रयास बंद करें।

## संरचना

```mermaid
sequenceDiagram
    participant C as Caller
    participant P as Retry policy
    participant S as Remote service
    C->>P: execute(operation)
    P->>S: attempt 1
    S-->>P: 503 Service Unavailable
    P->>P: retryable? budget left? wait with backoff
    P->>S: attempt 2
    S-->>P: connection reset
    P->>P: retryable? budget left? wait longer
    P->>S: attempt 3
    S-->>P: 200 OK
    P-->>C: result
```

caller ऑपरेशन नीति को सौंपता है और या तो एक परिणाम या अंतिम त्रुटि प्राप्त करता है। प्रयासों के बीच नीति दो प्रश्न पूछती है: क्या यह त्रुटि पुनःप्रयास के लायक़ है, और क्या बजट बचा है (प्रयास, बीता समय, caller की समय-सीमा)? अगर किसी का उत्तर नहीं है, तो नीति रुकती है और फिर से throw करती है। अन्यथा यह एक बढ़ते, यादृच्छिक विलंब के लिए sleep करती है और फिर कोशिश करती है।

## उदाहरण

यह नीति त्रुटियों को वर्गीकृत करती है, `Retry-After` का सम्मान करती है, पूर्ण jitter के साथ सीमित exponential backoff उपयोग करती है, एक प्रयास सीमा और एक बीते-समय बजट दोनों लागू करती है, और caller के `AbortSignal` के fire होने पर रुकती है।

```typescript
export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly retryAfterMs?: number,
  ) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
  }
}

export interface RetryOptions {
  maxAttempts: number;     // including the first attempt
  baseDelayMs: number;
  maxDelayMs: number;
  totalBudgetMs: number;   // give up once this much time has passed
  isRetryable?: (error: unknown) => boolean;
  onRetry?: (attempt: number, delayMs: number, error: unknown) => void;
  signal?: AbortSignal;
  now?: () => number;
  random?: () => number;
}

const RETRYABLE_STATUS = new Set([408, 429, 502, 503, 504]);

export function defaultIsRetryable(error: unknown): boolean {
  if (error instanceof HttpError) return RETRYABLE_STATUS.has(error.status);
  if (error instanceof DOMException && error.name === "TimeoutError") return true;
  return error instanceof TypeError; // fetch reports network failures as TypeError
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function withRetry<T>(
  operation: (attempt: number) => Promise<T>,
  options: RetryOptions,
): Promise<T> {
  const now = options.now ?? Date.now;
  const random = options.random ?? Math.random;
  const isRetryable = options.isRetryable ?? defaultIsRetryable;
  const startedAt = now();

  for (let attempt = 1; ; attempt++) {
    options.signal?.throwIfAborted();
    try {
      return await operation(attempt);
    } catch (error) {
      if (attempt >= options.maxAttempts || !isRetryable(error)) throw error;

      const ceiling = Math.min(options.maxDelayMs, options.baseDelayMs * 2 ** (attempt - 1));
      let delayMs = Math.floor(random() * ceiling); // full jitter
      if (error instanceof HttpError && error.retryAfterMs !== undefined) {
        delayMs = Math.max(delayMs, error.retryAfterMs);
      }
      if (now() - startedAt + delayMs > options.totalBudgetMs) throw error;

      options.onRetry?.(attempt, delayMs, error);
      await sleep(delayMs, options.signal);
    }
  }
}
```

अब ऑर्डर सर्विस इसे एक इवेंट प्रकाशित करने के लिए उपयोग करती है। publish ऑर्डर से व्युत्पन्न एक idempotency key ढोता है, इसलिए एक अस्पष्ट विफलता के बाद एक पुनःप्रयास एक दोहराया इवेंट पैदा नहीं कर सकता।

```typescript
interface OrderPlaced {
  orderId: string;
  customerId: string;
  totalCents: number;
}

function parseRetryAfter(header: string | null): number | undefined {
  if (header === null) return undefined;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return seconds * 1000;
  const date = Date.parse(header);
  return Number.isNaN(date) ? undefined : Math.max(0, date - Date.now());
}

export async function publishOrderPlaced(event: OrderPlaced, signal: AbortSignal): Promise<void> {
  await withRetry(
    async () => {
      const response = await fetch("https://events.internal.example.com/v1/topics/orders", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "idempotency-key": `order-placed-${event.orderId}`,
        },
        body: JSON.stringify(event),
        signal: AbortSignal.any([signal, AbortSignal.timeout(1_500)]),
      });
      if (!response.ok) {
        throw new HttpError(response.status, parseRetryAfter(response.headers.get("retry-after")));
      }
    },
    {
      maxAttempts: 4,
      baseDelayMs: 100,
      maxDelayMs: 2_000,
      totalBudgetMs: 5_000,
      signal,
      onRetry: (attempt, delayMs, error) =>
        console.warn(`publish retry ${attempt} in ${delayMs} ms`, { orderId: event.orderId, error }),
    },
  );
}
```

कुछ चीज़ें यहाँ वास्तविक काम कर रही हैं। हर प्रयास का अपना 1.5-सेकंड timeout है, caller के signal के साथ जोड़ा, इसलिए एक अटका प्रयास पूरा बजट नहीं खा सकता। `totalBudgetMs` जाँच एक ऐसा sleep शुरू करने से मना करती है जो बजट पार कर दे। और `onRetry` हर पुनःप्रयास log करता है, क्योंकि एक बढ़ती पुनःप्रयास दर अक्सर मुसीबत में पड़ी निर्भरता का पहला दिखाई देने वाला लक्षण है।

## कब उपयोग करें

- remote सर्विसों, डेटाबेस, queues, या cloud APIs पर कॉलें जो क्षणिक विफलता मोड (failovers, throttling, rolling तैनातियाँ) दस्तावेज़ित करती हैं।
- idempotent ऑपरेशन, या एक idempotency key या एक सर्वर-पक्ष दोहराव जाँच से संरक्षित गैर-idempotent।
- पृष्ठभूमि और batch काम जहाँ कुछ सेकंड की अतिरिक्त latency बहुत कम ख़र्च करती है और एक विफल job बहुत।
- responses जो स्पष्ट रूप से एक पुनःप्रयास आमंत्रित करते हैं, जैसे एक `Retry-After` header के साथ `429` या `503`।
- connection स्थापना, जहाँ एक ताज़ा connection अक्सर एक स्वस्थ host पर पड़ता है।

## कब उपयोग न करें

- त्रुटियाँ जो दोहराने पर नहीं बदलेंगी: सत्यापन विफलताएँ, `401`, `403`, `404`, `409` विवाद जिन्हें एक मानव या एक अलग request चाहिए।
- दोहराव हटाने के बिना गैर-idempotent ऑपरेशन, जैसे “एक बही प्रविष्टि जोड़ो” या “एक email भेजो”, जहाँ एक दोहराव एक विफलता से बदतर है।
- जब एक निचली परत पहले से पुनःप्रयास करती है। ढेर किए पुनःप्रयास गुणा होते हैं; उनमें से एक बंद करें।
- जब निर्भरता स्पष्ट रूप से एक निरंतर अवधि के लिए बंद है। इसके बजाय एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) को तेज़ी से विफल होने दें।
- इंटरैक्टिव requests जिनका latency बजट पहले ही ख़र्च हो चुका है। एक त्रुटि लौटाएँ या एक [फ़ॉलबैक](../फ़ॉलबैक/) उपयोग करें।
- एक निर्धारक बग या एक क्षमता समस्या के सुधार के रूप में। एक अधिभारित सर्विस का पुनःप्रयास उसे केवल और अधिभारित करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्षणिक दोषों को छिपाता है जो अन्यथा उपयोगकर्ताओं तक पहुँचते | हर विफल-फिर-पुनःप्रयास request में latency जोड़ता है |
| जोड़ना सस्ता, विशेष रूप से एक library के ज़रिए | एक संघर्षरत निर्भरता पर भार गुणा करता है |
| पृष्ठभूमि और batch काम के लिए सफलता दरें सुधारता है | गैर-idempotent ऑपरेशनों पर दोहराए दुष्प्रभावों का जोखिम |
| `Retry-After` जैसे सर्वर संकेतों के साथ काम करता है | जब तक पुनःप्रयास मापे न जाएँ वास्तविक समस्याएँ छिपा सकता है |
| timeouts, breakers, और backoff के साथ जुड़ता है | परतों के पार ढेर किए पुनःप्रयास घातांकीय रूप से बढ़ते हैं |

केंद्रीय तनाव दृढ़ता और संयम के बीच है। हर पुनःप्रयास इस एक request के सफल होने की संभावना बढ़ाता है, और हर पुनःप्रयास ठीक उस क्षण भार जोड़ता है जब निर्भरता उसे सोखने में सबसे कम सक्षम है। जब विफलताएँ दुर्लभ और स्वतंत्र हैं, तो पुनःप्रयास लगभग मुफ़्त और बहुत प्रभावी हैं। जब विफलताएँ सहसंबद्ध हैं (एक वास्तविक outage), तो हज़ारों clients के पुनःप्रयास एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) बन जाते हैं। अच्छी नीतियाँ इसे थोड़ा पुनःप्रयास करके, जल्दी पीछे हटकर, कुल पुनःप्रयास ट्रैफ़िक सीमित करके, और निरंतर विफलताओं को एक circuit breaker को सौंपकर हल करती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक पुनःप्रयास बजट उपयोग करें।** प्रति-request प्रयास सीमाओं के अलावा, पुनःप्रयासों को कुल ट्रैफ़िक के एक अंश तक सीमित करें (उदाहरण के लिए, पुनःप्रयास request मात्रा में अधिकतम 10 प्रतिशत जोड़ सकते हैं)। कुछ service meshes और Amazon Web Services (AWS) software development kits (SDKs) इसके लिए एक token bucket उपयोग करते हैं, ताकि अधिकांश कॉलों के विफल होने पर पुनःप्रयास अपने आप रुकें।
- **एक परत पर पुनःप्रयास करें।** सर्विसों की एक श्रृंखला में, किनारे पर या निर्भरता client पर पुनःप्रयास करें, दोनों पर नहीं। शेष समय-सीमा को [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) से नीचे भेजें ताकि भीतरी परतें उसके पार पुनःप्रयास न करें।
- **पहले ऑपरेशन को idempotent बनाएँ।** idempotency के बिना पुनःप्रयास एक दोहराए-दुष्प्रभाव जनक हैं। key पहले प्रयास से पहले एक बार बनाएँ, और हर प्रयास के लिए उसे फिर से उपयोग करें।
- **reads और writes पर timeouts में अंतर करें।** एक time-out हुआ read हमेशा पुनःप्रयास करने में सुरक्षित है। एक time-out हुआ write केवल दोहराव हटाने के साथ सुरक्षित है।
- **ऐसे ट्रांज़ैक्शन के अंदर पुनःप्रयास न करें जिसे आप roll back करने वाले हैं।** काम की पूरी इकाई का पुनःप्रयास करें, उसके बीच के एक statement का नहीं।
- **पुनःप्रयास log करें और गिनें।** प्रति प्रयास संख्या एक metric जारी करें। एक स्वस्थ सिस्टम लगभग सभी सफलताएँ प्रयास 1 पर दिखाता है।
- **दोष injection से टेस्ट करें।** टेस्ट में `503`, connection resets, और धीमे responses inject करें, और एक inject योग्य घड़ी और यादृच्छिक स्रोत उपयोग करें ताकि टेस्ट तुरंत और निर्धारक रूप से चलें।
- **भिन्नता: hedging।** एक विफलता की प्रतीक्षा करने के बजाय, [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/) एक छोटे विलंब के बाद एक दूसरी कॉपी भेजते हैं और जो उत्तर पहले आए उसे लेते हैं। यह कम tail latency के लिए अतिरिक्त भार का व्यापार करता है।

## ज्ञात उपयोग

- एडब्ल्यूएस SDKs exponential backoff, jitter, और एक client-पक्ष पुनःप्रयास कोटा के साथ standard और adaptive पुनःप्रयास मोड लागू करते हैं।
- गूगल Cloud client libraries Cloud Storage और दूसरी सर्विसों के लिए एक दस्तावेज़ित पुनःप्रयास रणनीति का पालन करती हैं।
- पॉली (.NET) और Resilience4j (Java) कॉन्फ़िगर योग्य पुनःप्रयास रणनीतियाँ देते हैं।
- जीआरपीसी सर्विस कॉन्फ़िगरेशन में घोषित पुनःप्रयास नीतियों का समर्थन करता है, भार सीमित करने के लिए पुनःप्रयास throttling के साथ।
- इस्टियो और Linkerd जैसे service meshes proxy पर विफल requests का पुनःप्रयास करते हैं, Linkerd पुनःप्रयास बजट उपयोग करता है।

## संबंधित पैटर्न

- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): वह विलंब schedule जो अधिकांश पुनःप्रयास नीतियों को उपयोग करना चाहिए।
- [टाइमआउट](../टाइमआउट/): हर प्रयास को सीमित करता है ताकि पुनःप्रयास हो ही सकें।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): जब एक दोष क्षणिक के बजाय निरंतर हो तो पुनःप्रयास रोकता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): गैर-idempotent ऑपरेशनों को दोहराने में सुरक्षित बनाता है।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): वह anti-pattern जो अनियंत्रित पुनःप्रयास पैदा करते हैं।
- [हेज्ड रिक्वेस्ट](../हेज्ड-रिक्वेस्ट/): एक सक्रिय चचेरा भाई जो पहले प्रयास के विफल होने से पहले एक दोहराव भेजता है।
- [फ़ॉलबैक](../फ़ॉलबैक/): पुनःप्रयास ख़त्म होने पर क्या करना है।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): पुनःप्रयासों को caller के कुल समय बजट के अंदर रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Microsoft, “Retry pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Microsoft, “Transient fault handling”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transient-faults>
- Microsoft, “Retry Storm antipattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/retry-storm/>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS, “Retry behavior”, AWS SDKs and Tools Reference Guide। <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, “Retry” मार्गदर्शिका। <https://grpc.io/docs/guides/retry/>
- Polly दस्तावेज़ीकरण, “Retry resilience strategy”। <https://www.pollydocs.org/strategies/retry.html>
- Brandur Leach, “Designing robust and predictable APIs with idempotency”, Stripe blog, 2017। <https://stripe.com/blog/idempotency>
