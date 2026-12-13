---
title: जिटर के साथ एक्सपोनेंशियल बैकऑफ़
slug: जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
category: resilience
kind: pattern
summary: क्रमिक पुनःप्रयासों के बीच घातांकीय रूप से अधिक प्रतीक्षा करें, एक अधिकतम पर सीमित, और हर प्रतीक्षा को यादृच्छिक बनाएँ ताकि एक साथ विफल हुए clients एक साथ पुनःप्रयास न करें।
aliases:
  - जिटर के साथ घातांकीय बैकऑफ़
  - एक्सपोनेंशियल बैकऑफ़
  - Exponential Backoff with Jitter
  - Randomized exponential backoff
  - Full jitter
  - Decorrelated jitter
tags:
  - fault-tolerance
  - distributed-systems
  - retries
  - contention
related:
  - रीट्राई
  - रीट्राई-स्टॉर्म
  - सर्किट-ब्रेकर
  - टाइमआउट
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - लोड-शेडिंग
---
# जिटर के साथ एक्सपोनेंशियल बैकऑफ़

## सारांश

jitter के साथ exponential backoff पुनःप्रयासों के लिए विलंब schedule है: हर प्रतीक्षा एक ऐसी श्रेणी से यादृच्छिक रूप से ली जाती है जो हर विफल प्रयास के साथ दोगुनी होती है, एक सीमा तक। घातांकीय वृद्धि एक संघर्षरत निर्भरता पर भार जल्दी घटाती है, और यादृच्छिकता कई clients के पुनःप्रयासों को समय में फैलाती है ताकि वे टकराना बंद करें। यह “पुनःप्रयास से पहले मुझे कितनी प्रतीक्षा करनी चाहिए?” का डिफ़ॉल्ट उत्तर है।

## अन्य नाम

यादृच्छिक घातांकीय बैकऑफ़ (randomized exponential backoff)। आम संस्करण अपनी jitter रणनीति के नाम पर हैं: पूर्ण jitter (full jitter), समान jitter (equal jitter), और असहसंबद्ध jitter (decorrelated jitter)।

## उद्देश्य

पुनःप्रयासों को ऐसे फैलाएँ कि जब एक निर्भरता मुसीबत में हो तो कुल पुनःप्रयास ट्रैफ़िक तेज़ी से गिरे, और एक ही क्षण विफल हुए clients को असमकालिक करें, ताकि पुनर्प्राप्ति एक साथ के पुनःप्रयासों की एक लहर से पलटी न जाए।

## समस्या

2,000 delivery-tracking उपकरणों का एक बेड़ा आपके ingestion API पर स्थान अपडेट post करता है। 14:02 पर API का डेटाबेस failover होता है, और चार सेकंड तक हर request विफल होता है। हर उपकरण अपनी विफलता उन्हीं कुछ सौ मिलीसेकंड के भीतर देखता है।

अगर उपकरण एक निश्चित एक-सेकंड विलंब के बाद पुनःप्रयास करते हैं, तो सभी 2,000 14:02:01 पर पुनःप्रयास करते हैं, फिर 14:02:02 पर, हर बार एक कसे उछाल के रूप में। जब डेटाबेस 14:02:04 पर वापस आता है, तो सामान्य प्रवाह के ऊपर 2,000 एक साथ के requests उसका स्वागत करते हैं, और उसके ठंडे caches और ख़ाली connection pools झुक जाते हैं। विफलताएँ फिर शुरू होती हैं, और उछाल दोहराता है।

सादा [exponential backoff](https://en.wikipedia.org/wiki/Exponential_backoff) (1, 2, 4, 8 सेकंड प्रतीक्षा) पुनःप्रयासों की संख्या घटाता है, लेकिन उछालों को ठीक नहीं करता। उपकरण एक साथ विफल हुए, इसलिए वे एक साथ दोगुना करते हैं, और हर पुनःप्रयास लहर फिर भी एक समकालिक विस्फोट के रूप में आती है। यह [thundering herd problem](https://en.wikipedia.org/wiki/Thundering_herd_problem) का एक रूप है: एक ही क्षण जगाए कई प्रतीक्षक, एक ही संसाधन के लिए प्रतिस्पर्धा करते हुए।

आपको एक ऐसा schedule चाहिए जो पीछे हटे भी और बिखेरे भी।

## संदर्भ और प्रभावी कारक

- **विफलताएँ सहसंबद्ध हैं।** पुनःप्रयास करने वाले clients एक ही कारण से एक ही समय पर विफल हुए, इसलिए उनकी घड़ियाँ संरेखित हैं।
- **पुनर्प्राप्ति नाज़ुक है।** एक outage से लौटती सर्विस के ठंडे caches, फिर जुड़ते clients, और एक backlog होता है। एक समकालिक विस्फोट उसे फिर गिरा सकता है।
- **callers कम latency चाहते हैं।** लंबी प्रतीक्षाएँ पुनःप्रयास ट्रैफ़िक कम रखती हैं लेकिन हर उपयोगकर्ता को प्रतीक्षा करवाती हैं; छोटी प्रतीक्षाएँ उपयोगकर्ताओं के लिए अनुकूल और निर्भरता के लिए शत्रुतापूर्ण हैं।
- **कुल काम मायने रखता है, केवल चरम भार नहीं।** jitter जो पुनःप्रयासों को पूरी तरह फैलाता है लेकिन उनकी गिनती दोगुनी करता है, एक जीत नहीं।
- **असीमित वृद्धि बेकार है।** एक विलंब जो दस प्रयासों के बाद 17 मिनट तक बढ़ता है अब एक पुनःप्रयास नहीं; यह अतिरिक्त चरणों के साथ त्याग है।
- **सर्वर कभी बेहतर जानते हैं।** एक `Retry-After` header या एक throttling response वह जानकारी ढोता है जिसे client को उपयोग करना चाहिए।

## समाधान

हर पुनःप्रयास विलंब की गणना दो चरणों में करें।

1. **घातांकीय छत।** पुनःप्रयास संख्या *n* (0 से शुरू) के लिए, छत `min(cap, base * 2^n)` है। base 100 मिलीसेकंड जैसा एक छोटा विलंब है; cap प्रतीक्षा को 10 या 20 सेकंड जैसी किसी चीज़ पर सीमित करता है।
2. **Jitter।** वास्तविक विलंब छत के नीचे यादृच्छिक रूप से लें। आम विकल्प:
   - **पूर्ण jitter**: `random(0, ceiling)`। सरल, और Marc Brooker के simulations में इसने प्रतिस्पर्धी clients के लिए सबसे कम कुल काम उपयोग किया।
   - **समान jitter**: `ceiling / 2 + random(0, ceiling / 2)`। कुछ न्यूनतम प्रतीक्षा की गारंटी देता है, लेकिन उन्हीं simulations में इसने पूर्ण jitter से थोड़ा अधिक काम किया और ध्यान देने योग्य रूप से अधिक समय लिया।
   - **असहसंबद्ध jitter**: `min(cap, random(base, previousDelay * 3))`। हर विलंब प्रयास संख्या के बजाय पिछले पर निर्भर है, जो clients को अच्छी तरह फैलाता है और स्वाभाविक रूप से काम करता है जब प्रयास गिनतियाँ ट्रैक नहीं होतीं।

प्रतिभागी हैं:

- **Backoff schedule**: प्रयास संख्या (और, असहसंबद्ध jitter के लिए, पिछले विलंब) से एक विलंब तक एक शुद्ध फ़ंक्शन।
- **यादृच्छिक स्रोत**: inject योग्य, ताकि टेस्ट निर्धारक हो सकें।
- **पुनःप्रयास loop**: [रीट्राई](../रीट्राई/) नीति जो schedule से पूछती है कि कितनी प्रतीक्षा करनी है।
- **सर्वर संकेत**: एक वैकल्पिक `Retry-After` मान जो विलंब पर एक निचली सीमा सेट करता है।

Backoff केवल “कितनी देर?” का उत्तर देता है। यह “क्या मुझे पुनःप्रयास करना भी चाहिए?” या “कितनी बार?” का उत्तर नहीं देता। वे पुनःप्रयास नीति और, निरंतर विफलताओं के लिए, एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) के हैं।

## संरचना

```mermaid
flowchart LR
    F[Attempt n failed] --> E["ceiling = min(cap, base * 2^n)"]
    E --> J{Jitter strategy}
    J -->|full| FJ["delay = random(0, ceiling)"]
    J -->|equal| EJ["delay = ceiling/2 + random(0, ceiling/2)"]
    J -->|decorrelated| DJ["delay = min(cap, random(base, prev * 3))"]
    FJ --> H["delay = max(delay, Retry-After)"]
    EJ --> H
    DJ --> H
    H --> W[Sleep, then attempt n + 1]
```

एक विफल प्रयास एक घातांकीय छत पैदा करता है। jitter रणनीति उसके नीचे एक यादृच्छिक बिंदु चुनती है। एक सर्वर संकेत, अगर मौजूद हो, विलंब को कम से कम उतना बढ़ाता है जितना सर्वर ने माँगा। पुनःप्रयास loop sleep करता है और फिर कोशिश करता है। पूर्ण jitter के साथ, एक ही क्षण विफल हुए 2,000 clients अपना पहला पुनःप्रयास पहली छत में समान रूप से फैलाते हैं, अपना दूसरा उसके दोगुने में, इत्यादि, इसलिए सर्वर पर आगमन दर लहरों में आने के बजाय सुचारू रूप से गिरती है।

## उदाहरण

नीचे के schedules शुद्ध फ़ंक्शन हैं, जो उन्हें टेस्ट करने और बदलने में बहुत आसान बनाते हैं।

```typescript
export interface BackoffOptions {
  baseMs: number;
  capMs: number;
  random?: () => number; // returns [0, 1)
}

export interface BackoffSchedule {
  nextDelayMs(attempt: number): number; // attempt is 0 for the first retry
  reset(): void;
}

export function fullJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      return Math.floor(random() * ceiling);
    },
    reset() {},
  };
}

export function equalJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const half = Math.min(capMs, baseMs * 2 ** attempt) / 2;
      return Math.floor(half + random() * half);
    },
    reset() {},
  };
}

export function decorrelatedJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  let previous = baseMs;
  return {
    nextDelayMs() {
      const upper = previous * 3;
      previous = Math.min(capMs, Math.floor(baseMs + random() * (upper - baseMs)));
      return previous;
    },
    reset() {
      previous = baseMs;
    },
  };
}
```

यहाँ एक tracking उपकरण स्थान pings का एक batch upload करता है। यह पूर्ण jitter उपयोग करता है, `Retry-After` के साथ `429` और `503` responses का सम्मान करता है, और छह प्रयासों के बाद हार मानता है ताकि batch अगले upload चक्र के लिए disk पर रखा जा सके।

```typescript
interface LocationPing {
  deviceId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
}

class UploadError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs = 0) {
    super(`upload failed with HTTP ${status}`);
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postBatch(batchId: string, pings: LocationPing[]): Promise<void> {
  const response = await fetch("https://ingest.example.com/v2/pings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": batchId },
    body: JSON.stringify(pings),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "0");
    throw new UploadError(response.status, Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0);
  }
}

export async function uploadPings(batchId: string, pings: LocationPing[]): Promise<boolean> {
  const backoff = fullJitter({ baseMs: 200, capMs: 20_000 });
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await postBatch(batchId, pings);
      return true;
    } catch (error) {
      const transient =
        (error instanceof UploadError && RETRYABLE.has(error.status)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError");
      if (!transient || attempt === maxAttempts - 1) {
        console.warn(`batch ${batchId} deferred after ${attempt + 1} attempts`, error);
        return false;
      }
      const hinted = error instanceof UploadError ? error.retryAfterMs : 0;
      await sleep(Math.max(backoff.nextDelayMs(attempt), hinted));
    }
  }
  return false;
}
```

batch ID एक idempotency key के रूप में भी काम करती है, इसलिए एक timeout के बाद एक पुनःप्रयास pings को दो बार नहीं गिन सकता। throw करने के बजाय `false` लौटाना एक उपकरण के लिए एक सोचा-समझा चुनाव है: batch स्थानीय भंडारण में रहता है और अगले निर्धारित upload के साथ जाता है, जो स्वयं jitter का एक स्वाभाविक रूप है।

एक टेस्ट schedule को ठीक-ठीक जाँचने के लिए यादृच्छिक स्रोत को स्थिर कर सकता है:

```typescript
const schedule = fullJitter({ baseMs: 100, capMs: 1_000, random: () => 0.5 });
console.assert(schedule.nextDelayMs(0) === 50);
console.assert(schedule.nextDelayMs(3) === 400);
console.assert(schedule.nextDelayMs(10) === 500); // capped at 1,000, then halved
```

## कब उपयोग करें

- एक साझा remote निर्भरता के विरुद्ध कोई भी पुनःप्रयास loop: HTTP APIs, डेटाबेस, queues, object भंडारण।
- कई clients (उपकरण, pods, serverless फ़ंक्शन) जो एक ही क्षण विफल हो सकते हैं और अन्यथा क़दम से क़दम मिलाकर पुनःप्रयास करेंगे।
- optimistic concurrency loops, जैसे compare-and-set या सशर्त writes, जहाँ प्रतिस्पर्धी लेखक टकराते रहते हैं।
- लंबे समय तक रहने वाले connections (WebSocket, message broker, डेटाबेस) के लिए reconnect loops, विशेष रूप से जब एक सर्वर restart सबको एक साथ गिराता है।
- एक asynchronous job के पूरे होने के लिए polling जब सर्वर कोई अनुमान नहीं देता।

## कब उपयोग न करें

- गैर-पुनःप्रयास योग्य त्रुटियाँ। कोई schedule एक `400 Bad Request` को सफल नहीं बनाता।
- बिना प्रतिस्पर्धा के एक समर्पित संसाधन से बात करता एक अकेला client, जहाँ सादा सीमित exponential backoff पर्याप्त है और jitter कुछ नहीं जोड़ता।
- कसी समय-सीमा वाले इंटरैक्टिव requests। दो तेज़ प्रयास, या एक [फ़ॉलबैक](../फ़ॉलबैक/), एक 20-सेकंड backoff से बेहतर है जिसे उपयोगकर्ता कभी पूरा होते नहीं देखेगा।
- जब सर्वर आपको ठीक-ठीक बताता है कि कब वापस आना है। उसके नीचे अपना schedule गढ़ने के बजाय `Retry-After` को निचली सीमा के रूप में सम्मान दें।
- सर्वर की सुरक्षा के रूप में। Backoff सहयोगी है; दुर्व्यवहार करने वाले या दुर्भावनापूर्ण clients इसे अनदेखा करते हैं, इसलिए सर्वर को फिर भी [रेट लिमिटिंग](../रेट-लिमिटिंग/) या [लोड शेडिंग](../लोड-शेडिंग/) चाहिए।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| निरंतर विफलताओं के दौरान पुनःप्रयास ट्रैफ़िक जल्दी घटाता है | उन requests के लिए latency बढ़ाता है जिनका पुनःप्रयास होता है |
| एक साथ विफल हुए clients के बीच समकालिकता तोड़ता है | यादृच्छिकता अलग request समय के बारे में तर्क करना कठिन बनाती है |
| निश्चित या बिना-jitter schedules की तुलना में कुल काम घटाता है | समायोजन चाहिए: base और cap निर्भरता के पुनर्प्राप्ति समय पर निर्भर हैं |
| शुद्ध, छोटा, एक inject किए यादृच्छिक स्रोत से टेस्ट करना आसान | client सहयोग पर निर्भर; कोई सर्वर-पक्ष गारंटी नहीं देता |
| पुनःप्रयासों, reconnects, और प्रतिस्पर्धा loops के लिए समान रूप से काम करता है | लंबे caps outages छिपा सकते हैं जब तक पुनःप्रयास मापे न जाएँ |

केंद्रीय तनाव इस request के लिए latency और साझा निर्भरता पर भार के बीच है। छोटी प्रतीक्षाएँ अलग caller की मदद करती हैं; लंबी, फैली प्रतीक्षाएँ बाक़ी सबकी मदद करती हैं। घातांकीय वृद्धि विफलताओं के बने रहने पर निर्भरता की ओर झुकती है, जो सही है: एक दोष जितना लंबा चले, अगले तेज़ पुनःप्रयास के सफल होने की संभावना उतनी कम। jitter थोड़ी अपेक्षित latency ख़र्च करता है और चरम भार में बड़ी कमी ख़रीदता है। base छोटा रखें ताकि एक अकेली अड़चन का लगभग तुरंत पुनःप्रयास हो, और cap को लगभग उस समय पर सेट करें जो आप एक failover के लिए अपेक्षित करते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पूर्ण या असहसंबद्ध jitter को प्राथमिकता दें।** Brooker की तुलना में पाया गया कि बिना-jitter exponential backoff ने सबसे अधिक काम किया, और पूर्ण jitter और असहसंबद्ध jitter दोनों ने कहीं बेहतर किया। समान jitter बीच में आता है।
- **विलंब और प्रयास सीमित करें।** cap प्रतीक्षाओं को बेतुके रूप से बढ़ने से रोकता है; प्रयास सीमा (या एक बीते-समय बजट) तय करती है कि कब हार माननी है।
- **overflow से बचें।** निश्चित-चौड़ाई पूर्णांकों वाली भाषाओं में, `base * 2^n` कुछ दर्जन प्रयासों के बाद overflow होता है; पहले प्रयास संख्या को सीमित करें। JavaScript में यह `Infinity` तक बढ़ता है, जिसे `Math.min` संभालता है, लेकिन सीमित करना फिर भी इरादा स्पष्ट करता है।
- **पर्याप्त अच्छा यादृच्छिक स्रोत उपयोग करें।** jitter के लिए `Math.random` ठीक है। हर client को एक जैसा seed न करें, वरना आप समकालिकता फिर से ले आते हैं।
- **एक पुनःप्रयास बजट के साथ जोड़ें।** Backoff हर client को धीमा करता है; एक बजट या token bucket पूरी client प्रक्रिया के पार पुनःप्रयासों को सीमित करता है, जो तब मायने रखता है जब निर्भरता पूरी तरह बंद हो।
- **निर्धारित काम को भी jitter करें।** cron jobs, cache समाप्तियाँ, और token refreshes जो घंटे पर fire होते हैं वही झुंड बनाते हैं। एक यादृच्छिक offset जोड़ें।
- **इतिहास।** यादृच्छिक backoff साझा-माध्यम networking तक जाता है: Metcalfe और Boggs का Ethernet डिज़ाइन और बाद में IEEE 802.3 में binary exponential backoff ने हर टक्कर के बाद दोगुनी होती एक श्रेणी से यादृच्छिक पुनःप्रेषण slots चुने।

## ज्ञात उपयोग

- एडब्ल्यूएस SDKs अपने standard और adaptive पुनःप्रयास मोड में jitter के साथ exponential backoff उपयोग करते हैं।
- गूगल Cloud client libraries और Cloud Storage पुनःप्रयास रणनीति jitter के साथ truncated exponential backoff दस्तावेज़ित करती हैं।
- जीआरपीसी पुनःप्रयास नीतियाँ `initialBackoff`, `maxBackoff`, और `backoffMultiplier` से यादृच्छिक exponential backoff की गणना करती हैं।
- पॉली की पुनःप्रयास रणनीति असहसंबद्ध jitter पर आधारित एक jitter विकल्प के साथ exponential backoff देती है।
- ईथरनेट का टक्कर पहचान के साथ वाहक-संवेदी बहु-पहुँच (CSMA/CD) तंत्र यादृच्छिक slot चयन के साथ सीमित द्विआधारी घातांकीय backoff उपयोग करता है।

## संबंधित पैटर्न

- [रीट्राई](../रीट्राई/): तय करता है कि क्या और कितनी बार पुनःप्रयास करना है; यह पैटर्न तय करता है कि कितनी प्रतीक्षा करनी है।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): वह anti-pattern जिसे jitter और backoff रोकने में मदद करते हैं।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): जब एक विफलता निरंतर हो तो पुनःप्रयास पूरी तरह रोकता है।
- [टाइमआउट](../टाइमआउट/): हर प्रयास को सीमित करता है ताकि backoff loop चलता रहे।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): सर्वर-पक्ष व्यवहार, अक्सर `Retry-After` के साथ एक `429`, जिससे clients को पीछे हटना चाहिए।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): उन clients पर सीमाएँ लागू करता है जो स्वेच्छा से पीछे नहीं हटते।
- [लोड शेडिंग](../लोड-शेडिंग/): सर्वर की अपनी रक्षा जब client backoff पर्याप्त न हो।

## संदर्भ और आगे पढ़ने के लिए

- Marc Brooker, “Exponential Backoff And Jitter”, AWS Architecture Blog, 2015। <https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Robert M. Metcalfe और David R. Boggs, “Ethernet: Distributed Packet Switching for Local Computer Networks”, *Communications of the ACM* 19(7), 1976। <https://doi.org/10.1145/360248.360253>
- Microsoft, “Retry pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Google Cloud, “Retry strategy”, Cloud Storage दस्तावेज़ीकरण। <https://cloud.google.com/storage/docs/retry-strategy>
- AWS, “Retry behavior”, AWS SDKs and Tools Reference Guide। <https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC, “Retry” मार्गदर्शिका। <https://grpc.io/docs/guides/retry/>
- Polly दस्तावेज़ीकरण, “Retry resilience strategy”। <https://www.pollydocs.org/strategies/retry.html>
- Wikipedia, “Exponential backoff”। <https://en.wikipedia.org/wiki/Exponential_backoff>
