---
title: रेट लिमिटिंग
slug: रेट-लिमिटिंग
category: resilience
kind: pattern
summary: एक घोषित नीति के अनुसार सीमित करें कि हर client एक दी अवधि में कितने requests कर सकता है, और अतिरिक्त को मना करें या विलंबित करें।
aliases:
  - रेट लिमिटिंग
  - दर सीमन
  - Rate Limiting
  - Rate limiter
  - Request quota
tags:
  - fault-tolerance
  - api-design
  - multi-tenancy
  - traffic-management
related:
  - थ्रॉटलिंग
  - लोड-शेडिंग
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - api-गेटवे
  - बल्कहेड
  - रीट्राई
  - बैकप्रेशर
  - क्यू-आधारित-लोड-लेवलिंग
---
# रेट लिमिटिंग

## सारांश

Rate limiting इस पर एक निश्चित नीति लागू करता है कि एक client कितनी बार कुछ कर सकता है: प्रति API key प्रति सेकंड 100 requests, प्रति account प्रति मिनट 5 login प्रयास, प्रति tenant प्रति दिन 1,000 emails। सीमा के भीतर के requests गुज़रते हैं; अतिरिक्त अस्वीकार (आमतौर पर `429 Too Many Requests` के साथ) या विलंबित होता है। सीमा पहले से तय एक अनुबंध है, यह प्रतिक्रिया नहीं कि सिस्टम अभी कितना व्यस्त है, जो इसे [थ्रॉटलिंग](../थ्रॉटलिंग/) से अलग करता है।

## अन्य नाम

दर सीमक (rate limiter), अनुरोध कोटा (request quota), एपीआई कोटा (API quota)। client-पक्ष संस्करण, जहाँ एक caller किसी और के कोटे के नीचे रहने के लिए अपनी बाहरी दर स्वयं सीमित करता है, कभी अलग से वर्णित होता है, जैसे Azure Architecture Center के “Rate Limiting pattern” में।

## उद्देश्य

एक साझा सर्विस को किसी एक client के एकाधिकार से बचाएँ, clients के पार उपयोग निष्पक्ष रखें, व्यावसायिक या दुरुपयोग-रोकथाम सीमाएँ लागू करें, और clients को एक अनुमानित, दस्तावेज़ित अनुबंध दें कि वे कितना भेज सकते हैं।

## समस्या

आप एक shipping प्लेटफ़ॉर्म के लिए एक सार्वजनिक API चलाते हैं। अधिकांश ग्राहक labels बनाने और parcels ट्रैक करने के लिए प्रति सेकंड कुछ requests भेजते हैं। एक सोमवार, एक ग्राहक के नए integration में एक बग है: हर webhook पर यह अपने सभी 40,000 खुले shipments फिर से लाता है, और यह 30 worker प्रक्रियाओं से समानांतर रूप से करता है। मिनटों में यह प्रति सेकंड 3,000 requests भेज रहा है, बाक़ी सभी ग्राहकों के योग से अधिक।

आपका API बंद नहीं, लेकिन उसका डेटाबेस 95 प्रतिशत CPU पर है, सबके लिए latency तिगुनी होती है, और आपके सबसे बड़े retail ग्राहक की label छपाई एक व्यस्त गोदाम के फ़र्श पर रुक जाती है। इस बीच, एक credential-stuffing हमला login endpoint के विरुद्ध प्रति मिनट हज़ारों passwords आज़मा रहा है, और एक free-tier उपयोगकर्ता डेटा फिर से बेचने के लिए tracking endpoint को scrape कर रहा है।

सर्वर जोड़ना लक्षण का इलाज करेगा और आपसे उस विशेषाधिकार का शुल्क लेगा। वास्तविक समस्या यह है कि कुछ नहीं कहता कि किसी एक client को कितना उपयोग करने की अनुमति है, इसलिए सबसे भारी client जीतता है और बाक़ी सब हारते हैं।

## संदर्भ और प्रभावी कारक

- **क्षमता साझा है।** हर client एक ही सर्वरों, डेटाबेस, और downstream कोटों से खींचता है।
- **clients असमान और कभी शत्रुतापूर्ण हैं।** बग, आक्रामक batch jobs, scrapers, और हमलावर सभी “अधिक requests” जैसे दिखते हैं।
- **उछाल सामान्य हैं।** एक वैध client एक सेकंड में 50 requests भेज सकता है और फिर एक मिनट तक कुछ नहीं। सभी उछालों को दंडित करना अच्छे ग्राहकों को परेशान करता है।
- **सीमाएँ उत्पाद का हिस्सा हैं।** स्तर, pricing, और service-level agreements अक्सर दरों के रूप में व्यक्त होते हैं।
- **लागू करना सस्ता होना चाहिए।** सीमक हर request पर चलता है, इसलिए यह उस काम से अधिक ख़र्च नहीं कर सकता जिसकी यह रक्षा करता है।
- **वितरित लागू करना अनुमानित है।** कई API सर्वरों के साथ, एक सटीक वैश्विक गिनती को साझा स्टेट चाहिए, जो latency और एक नई निर्भरता जोड़ती है।
- **clients को अनुकूलित होना होगा।** जानकारी के बिना एक नंगी अस्वीकृति अंधे पुनःप्रयासों तक ले जाती है।

## समाधान

client की पहचान करें, उस पर लागू सीमा देखें, और request को एक counter के विरुद्ध जाँचें जो हाल के उपयोग को दर्शाता है। अगर request फ़िट होता है, तो उसे रिकॉर्ड करें और जाने दें। अगर नहीं, तो उसे एक स्पष्ट संकेत के साथ अस्वीकार करें, या फ़िट होने तक रोकें।

एक गिनती एल्गोरिदम चुनें:

- **निश्चित window**: प्रति कैलेंडर अंतराल (प्रति मिनट) requests गिनें। सरल, लेकिन एक window सीमा के पार सीमा का दोगुना तक अनुमति देता है।
- **Sliding window log**: हर request का timestamp संग्रहीत करें और अंतिम अंतराल के भीतर वालों को गिनें। सटीक, लेकिन memory सीमा के साथ बढ़ती है।
- **Sliding window counter**: वर्तमान और पिछली निश्चित windows को बीते अंश से मिलाएँ। स्थिर memory के साथ एक अच्छा अनुमान।
- **[Token bucket](https://en.wikipedia.org/wiki/Token_bucket)**: एक bucket *capacity* tokens तक रखता है और प्रति सेकंड *rate* tokens से फिर भरता है; हर request एक ख़र्च करता है। capacity तक उछालों और refill दर के बराबर एक निरंतर दर की अनुमति देता है। APIs के लिए सबसे आम चुनाव।
- **[Leaky bucket](https://en.wikipedia.org/wiki/Leaky_bucket)**: requests एक कतार में प्रवेश करते हैं जो एक निश्चित दर से ख़ाली होती है। कतार विलंब की लागत पर, output को पूरी तरह समतल करता है। generic cell rate algorithm (GCRA) एक सैद्धांतिक आगमन समय ट्रैक करके बिना कतार के वही विचार लागू करता है।

प्रतिभागी हैं:

- **Client पहचान**: वह key जिस पर सीमा लागू होती है (API key, उपयोगकर्ता, tenant, IP पता, या endpoint के साथ एक संयोजन)।
- **नीति**: प्रति key सीमाएँ, अक्सर स्तरित, अक्सर एक साथ कई (प्रति सेकंड और प्रति दिन)।
- **सीमक स्टेट**: counters या buckets, memory में या एक साझा भंडार में।
- **लागू करने का बिंदु**: एक [API गेटवे](../api-गेटवे/), proxy, या middleware जो हर request जाँचता है।
- **अस्वीकृति response**: `Retry-After` और सीमा headers के साथ `429 Too Many Requests`, RFC 6585 और RFC 9110 में परिभाषित।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant G as Enforcement point
    participant L as Limiter state
    participant A as API handler
    C->>G: request (API key)
    G->>L: take 1 token for key
    alt tokens available
        L-->>G: allowed, 41 left
        G->>A: forward
        A-->>C: 200 OK, RateLimit headers
    else bucket empty
        L-->>G: denied, retry in 350 ms
        G-->>C: 429 Too Many Requests, Retry-After: 1
    end
```

लागू करने का बिंदु client की पहचान करता है, सीमक से पूछता है कि request फ़िट होता है या नहीं, और कोई भी महँगा काम होने से पहले उसे या तो अग्रेषित करता है या अस्वीकार करता है। किसी भी तरह, response client को बताता है कि वह कहाँ खड़ा है, ताकि एक अच्छा व्यवहार करने वाला client दीवार से टकराने से पहले धीमा हो सके।

## उदाहरण

नीचे का सीमक प्रति key एक token bucket है, आलसी refill (कोई timers नहीं), एक inject योग्य घड़ी, और एक परिणाम के साथ जो HTTP परत को अपने headers के लिए चाहिए सब ढोता है।

```typescript
export interface RateLimitPolicy {
  capacity: number;        // maximum burst
  refillPerSecond: number; // sustained rate
}

export interface RateLimitDecision {
  allowed: boolean;
  remaining: number;
  retryAfterMs: number;
  limit: number;
}

interface Bucket {
  tokens: number;
  updatedAt: number;
}

export class TokenBucketLimiter {
  private readonly buckets = new Map<string, Bucket>();

  constructor(private readonly now: () => number = Date.now) {}

  take(key: string, policy: RateLimitPolicy, cost = 1): RateLimitDecision {
    const now = this.now();
    const bucket = this.buckets.get(key) ?? { tokens: policy.capacity, updatedAt: now };

    const elapsedSeconds = (now - bucket.updatedAt) / 1000;
    bucket.tokens = Math.min(policy.capacity, bucket.tokens + elapsedSeconds * policy.refillPerSecond);
    bucket.updatedAt = now;
    this.buckets.set(key, bucket);

    if (bucket.tokens >= cost) {
      bucket.tokens -= cost;
      return { allowed: true, remaining: Math.floor(bucket.tokens), retryAfterMs: 0, limit: policy.capacity };
    }
    const deficit = cost - bucket.tokens;
    return {
      allowed: false,
      remaining: 0,
      retryAfterMs: Math.ceil((deficit / policy.refillPerSecond) * 1000),
      limit: policy.capacity,
    };
  }

  /** Drop buckets that have been full for a while, to bound memory. */
  sweep(idleMs: number): void {
    const cutoff = this.now() - idleMs;
    for (const [key, bucket] of this.buckets) {
      if (bucket.updatedAt < cutoff) this.buckets.delete(key);
    }
  }
}
```

shipping API प्रति API key स्तरित सीमाएँ लागू करता है, साथ में प्रति account login प्रयासों पर एक कहीं सख़्त सीमा, मानक Fetch API `Request` और `Response` objects उपयोग करते हुए ताकि handler किसी भी आधुनिक JavaScript सर्वर runtime पर चले।

```typescript
type Tier = "free" | "standard" | "enterprise";

const TIER_POLICIES: Record<Tier, RateLimitPolicy> = {
  free: { capacity: 20, refillPerSecond: 2 },
  standard: { capacity: 100, refillPerSecond: 25 },
  enterprise: { capacity: 500, refillPerSecond: 200 },
};
const LOGIN_POLICY: RateLimitPolicy = { capacity: 5, refillPerSecond: 5 / 60 }; // 5 per minute

declare function lookupApiKey(key: string): Promise<{ accountId: string; tier: Tier } | undefined>;
declare function routeRequest(request: Request, accountId: string): Promise<Response>;

const limiter = new TokenBucketLimiter();
setInterval(() => limiter.sweep(10 * 60_000), 60_000);

function tooManyRequests(decision: RateLimitDecision): Response {
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterMs: decision.retryAfterMs }), {
    status: 429,
    headers: {
      "content-type": "application/json",
      "retry-after": String(Math.ceil(decision.retryAfterMs / 1000)),
      "x-ratelimit-limit": String(decision.limit),
      "x-ratelimit-remaining": "0",
    },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);

  if (url.pathname === "/v1/login" && request.method === "POST") {
    const { email } = (await request.clone().json()) as { email: string };
    const decision = limiter.take(`login:${email.toLowerCase()}`, LOGIN_POLICY);
    if (!decision.allowed) return tooManyRequests(decision);
    return routeRequest(request, "anonymous");
  }

  const apiKey = request.headers.get("authorization")?.replace(/^Bearer /, "");
  const account = apiKey ? await lookupApiKey(apiKey) : undefined;
  if (!account) return new Response("unauthorized", { status: 401 });

  // Bulk endpoints cost more tokens than single lookups.
  const cost = url.pathname.startsWith("/v1/shipments/bulk") ? 10 : 1;
  const decision = limiter.take(`key:${account.accountId}`, TIER_POLICIES[account.tier], cost);
  if (!decision.allowed) return tooManyRequests(decision);

  const upstream = await routeRequest(request, account.accountId);
  const response = new Response(upstream.body, upstream); // copy so headers are mutable
  response.headers.set("x-ratelimit-limit", String(decision.limit));
  response.headers.set("x-ratelimit-remaining", String(decision.remaining));
  return response;
}
```

समस्या वाला बग वाला integration अब अपने पहले 100 requests और फिर प्रति सेकंड एक स्थिर 25 पाता है, हर दूसरे request का उत्तर एक सस्ते `429` से। दूसरे ग्राहक कोई बदलाव नहीं देखते। bulk कॉलों की लागत 10 tokens रखना सीमा को अर्थपूर्ण रखता है जब एक request दस गुना काम करता है।

in-memory map एक अकेले instance के लिए काम करता है। एक load balancer के पीछे कई API सर्वरों के साथ, या तो प्रति-instance सीमाएँ रखें (नीति को instance गिनती से भाग देकर, जो अनुमानित है लेकिन किसी समन्वय की ज़रूरत नहीं), या bucket को Redis जैसे एक साझा भंडार में ले जाएँ और उसे एक script से atomic रूप से अपडेट करें। कई टीमें दोनों जोड़ती हैं: तेज़ सुरक्षा के लिए एक स्थानीय सीमक और अनुबंधित कोटे के लिए एक साझा।

## कब उपयोग करें

- सार्वजनिक या partner APIs, जहाँ clients आपके नियंत्रण से बाहर हैं और सीमाएँ अनुबंध का हिस्सा हैं।
- multi-tenant सर्विसें, एक tenant को सबके लिए बनी क्षमता ख़र्च करने से रोकने के लिए।
- दुरुपयोग-प्रवण endpoints: login, password reset, signup, खोज, कुछ भी जो email या SMS भेजता है।
- किसी और के rate-limited API पर आपकी कॉलें, जहाँ एक client-पक्ष सीमक आपको `429` responses से पता लगाने के बजाय उनके कोटे के नीचे रखता है।
- महँगे ऑपरेशन जिन्हें एक प्रति-उपयोगकर्ता बजट चाहिए, जैसे रिपोर्ट निर्माण या AI inference।

## कब उपयोग न करें

- अपनी एकमात्र अधिभार सुरक्षा के रूप में। एक प्रति-client सीमा कई अच्छा व्यवहार करने वाले clients को सामूहिक रूप से क्षमता पार करने से नहीं रोकती; उसके लिए [थ्रॉटलिंग](../थ्रॉटलिंग/) या [लोड शेडिंग](../लोड-शेडिंग/) चाहिए।
- एक धीमी निर्भरता के विरुद्ध एक साथ उड़ान में कितने requests हैं इसे सीमित करने के लिए। वह एक समवर्तिता समस्या है; एक [बल्कहेड](../बल्कहेड/) उपयोग करें।
- विश्वसनीय, सही आकार वाले callers के साथ आंतरिक सर्विस-से-सर्विस कॉलें, जहाँ सीमाएँ ज़्यादातर वैध उछालों के दौरान आश्चर्यजनक outages पैदा करती हैं।
- जब आप clients की विश्वसनीय रूप से पहचान नहीं कर सकते। केवल IP पते से सीमित करना एक साझा corporate या mobile carrier पते के पीछे सबको दंडित करता है।
- जब काम बस प्रतीक्षा कर सकता है। [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) कुछ भी अस्वीकार किए बिना उछाल सोखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी एक client को क्षमता पर एकाधिकार से रोकता है | सीमाएँ तंग होने पर वास्तविक उछालों के दौरान वैध ट्रैफ़िक अस्वीकार करता है |
| tenants के पार उपयोग को निष्पक्ष और अनुमानित बनाता है | सटीक वैश्विक सीमाओं को साझा स्टेट चाहिए और latency जोड़ती हैं |
| सस्ती अस्वीकृतियाँ महँगे backends की रक्षा करती हैं | clients को `429` सही ढंग से संभालना होगा, और कई नहीं करते |
| उत्पाद स्तरों और दुरुपयोग रोकथाम का समर्थन करता है | पहचान key चुनना कठिन है (IP, उपयोगकर्ता, tenant, endpoint) |
| clients को एक दस्तावेज़ित, टेस्ट योग्य अनुबंध देता है | स्थिर सीमाएँ सिस्टम के स्वस्थ या संघर्षरत होने पर अनुकूलित नहीं होतीं |

केंद्रीय तनाव निष्पक्षता और लचीलेपन के बीच है। एक rate limit एक client के साथ एक जैसा व्यवहार करती है चाहे आपके सर्वर निष्क्रिय हों या आग में, जो इसे अनुमानित और दस्तावेज़ित करने में आसान बनाता है, और इसका यह भी मतलब है कि यह सुबह 3 बजे ऐसे requests अस्वीकार करती है जिन्हें आप परोस सकते थे और एक घटना के दौरान ऐसे requests स्वीकार करती है जिन्हें आप वहन नहीं कर सकते। इसीलिए rate limiting आमतौर पर भार-जागरूक तंत्रों के साथ जोड़ा जाता है: rate limit tenants को एक-दूसरे से बचाती है, और throttling या load shedding सिस्टम को सबसे बचाते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपयोगी headers लौटाएँ।** हर `429` पर `Retry-After` भेजें, और हर response पर शेष और सीमा headers। IETF HTTPAPI working group का मसौदा “RateLimit header fields for HTTP” इन्हें मानकीकृत करता है; कई APIs आज `X-RateLimit-*` संस्करण उपयोग करते हैं।
- **सीमाओं की परतें बनाएँ।** एक छोटी-window उछाल सीमा (प्रति सेकंड) को एक लंबी-window कोटे (प्रति दिन) के साथ जोड़ें, और एक backstop के रूप में प्रति endpoint एक वैश्विक सीमा।
- **सोच-समझकर खुला या बंद विफल करें।** अगर साझा सीमक भंडार अपहुँच है, तो तय करें कि ट्रैफ़िक की अनुमति देनी है (अधिभार का जोखिम) या मना करना है (एक outage पैदा करते हुए)। अधिकांश APIs एक स्थानीय fallback सीमक के साथ खुला विफल होते हैं।
- **लागत गिनें, केवल requests नहीं।** महँगे endpoints को भार दें, या लौटाई rows या गणना समय से मापें।
- **महँगे काम से पहले सीमित करें।** सस्ते में प्रमाणित करें और जल्दी सीमित करें, आदर्श रूप से gateway पर, ताकि अस्वीकृत requests लगभग कुछ न ख़र्च करें।
- **घड़ी और सीमा प्रभावों पर नज़र रखें।** निश्चित windows सीमाओं पर दोहरे उछाल की अनुमति देती हैं; जब यह मायने रखता हो तो token buckets या sliding windows उपयोग करें।
- **clients की मदद करें।** सीमाएँ दस्तावेज़ित करें, और `429` पर `Retry-After` का सम्मान करते हुए [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) और [रीट्राई](../रीट्राई/) की सलाह दें।
- **एक inject की घड़ी से टेस्ट करें।** उदाहरण का `now` पैरामीटर टेस्ट को समय आगे बढ़ाने और refill ठीक-ठीक जाँचने देता है।

## ज्ञात उपयोग

- स्ट्राइप अपने API पर सीमकों की कई परतें उपयोग करता है, request-दर सीमकों और समवर्ती-request सीमकों सहित, जो उसके engineering blog पर वर्णित हैं।
- गिटहब का REST API प्रति-उपयोगकर्ता और प्रति-app घंटेवार सीमाएँ लागू करता है और उन्हें response headers में रिपोर्ट करता है।
- एनजिनएक्स का `limit_req` module प्रति key leaky-bucket सीमन लागू करता है।
- एनवॉय स्थानीय और वैश्विक rate limiting का समर्थन करता है, बाद वाला एक बाहरी rate limit सर्विस के ज़रिए।
- अमेज़न API Gateway प्रति account, stage, और usage plan token-bucket throttling लागू करता है।

## संबंधित पैटर्न

- [थ्रॉटलिंग](../थ्रॉटलिंग/): वर्तमान भार और क्षमता के अनुसार अनुकूलित होता है; rate limiting भार की परवाह किए बिना एक निश्चित प्रति-client नीति लागू करता है।
- [लोड शेडिंग](../लोड-शेडिंग/): सर्वर स्वयं अधिभारित होने पर काम गिराता है, चाहे किसी ने भी भेजा हो।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): clients को एक `429` पर कैसे प्रतिक्रिया करनी चाहिए।
- [API गेटवे](../api-गेटवे/): API rate limits के लिए सामान्य लागू करने का बिंदु।
- [बल्कहेड](../बल्कहेड/): दर के बजाय समवर्तिता सीमित करता है।
- [रीट्राई](../रीट्राई/): clients rate-limited requests का पुनःप्रयास करते हैं, आदर्श रूप से केवल `Retry-After` के बाद।
- [बैकप्रेशर](../बैकप्रेशर/): एक उपभोक्ता को producers को धीमा होने का संकेत देने देता है, एक सिस्टम के भीतर एक सहयोगी विकल्प।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): उछालों को अस्वीकार करने के बजाय एक कतार में सोखता है।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Rate Limiting pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Paul Tarjan, “Scaling your API with rate limiters”, Stripe blog, 2017। <https://stripe.com/blog/rate-limiters>
- Mark Nottingham और Roy T. Fielding, “Additional HTTP Status Codes”, RFC 6585, IETF, 2012। `429 Too Many Requests` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc6585>
- Roy T. Fielding, Mark Nottingham, और Julian Reschke (संपादक), “HTTP Semantics”, RFC 9110, IETF, 2022। `Retry-After` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc9110>
- IETF HTTPAPI Working Group, “RateLimit header fields for HTTP”, Internet-Draft। <https://datatracker.ietf.org/doc/draft-ietf-httpapi-ratelimit-headers/>
- Amazon Builders' Library, “Fairness in multi-tenant systems”। <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- NGINX दस्तावेज़ीकरण, “Module ngx_http_limit_req_module”। <https://nginx.org/en/docs/http/ngx_http_limit_req_module.html>
- GitHub Docs, “Rate limits for the REST API”। <https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api>
- Envoy दस्तावेज़ीकरण, “Global rate limiting”। <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/other_features/global_rate_limiting>
- Wikipedia, “Rate limiting”। <https://en.wikipedia.org/wiki/Rate_limiting>
