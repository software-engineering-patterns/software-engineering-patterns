---
title: थ्रॉटलिंग
slug: थ्रॉटलिंग
category: resilience
kind: pattern
summary: देखें कि सिस्टम पर कितना भार है और स्वीकार किए जाने वाले काम को उसके अनुरूप नियंत्रित करें, क्षमता ख़त्म होने से पहले कम-प्राथमिकता वाले काम को धीमा, स्थगित, घटाकर, या मना करके।
aliases:
  - थ्रॉटलिंग
  - अवरोधन
  - Throttling
  - Adaptive throttling
  - Load-aware throttling
tags:
  - fault-tolerance
  - overload
  - traffic-management
  - multi-tenancy
related:
  - रेट-लिमिटिंग
  - लोड-शेडिंग
  - बैकप्रेशर
  - ग्रेसफ़ुल-डिग्रेडेशन
  - क्यू-आधारित-लोड-लेवलिंग
  - प्रायोरिटी-क्यू
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - बल्कहेड
---
# थ्रॉटलिंग

## सारांश

Throttling इस आधार पर नियंत्रित करता है कि एक सिस्टम कितना काम स्वीकार करता है कि अभी उस पर कितना भार है। जब संसाधन उपयोग एक सीमा की ओर चढ़ता है, तो सिस्टम प्रवेश धीमा करता है: यह पृष्ठभूमि jobs स्थगित करता है, महँगी वैकल्पिक सुविधाएँ बंद करता है, कम-प्राथमिकता requests को कतार में लगाता है, और अंत में उनमें से कुछ को मना करता है, सबसे महत्वपूर्ण काम परोसते रहते हुए। [रेट लिमिटिंग](../रेट-लिमिटिंग/) के विपरीत, जो एक निश्चित प्रति-client अनुबंध लागू करता है, throttling सिस्टम के अपने स्वास्थ्य से चलने वाला एक feedback loop है।

## अन्य नाम

अनुकूली थ्रॉटलिंग (adaptive throttling), भार-जागरूक थ्रॉटलिंग (load-aware throttling)। उद्योग में यह शब्द ढीले ढंग से उपयोग होता है: कुछ उत्पाद निश्चित प्रति-client सीमाओं को “throttling” कहते हैं (Amazon API Gateway कहता है), और नेटवर्क इंजीनियर जानबूझकर गति सीमाओं के लिए [bandwidth throttling](https://en.wikipedia.org/wiki/Bandwidth_throttling) उपयोग करते हैं। इस सूची में, Throttling का मतलब वर्तमान क्षमता पर आधारित नियंत्रण है, और निश्चित प्रति-client कोटे [रेट लिमिटिंग](../रेट-लिमिटिंग/) हैं।

## उद्देश्य

बढ़ती या उछलती माँग के तहत एक सिस्टम को उसकी सुरक्षित परिचालन क्षमता के भीतर रखें, ताकि वह महत्वपूर्ण काम के लिए अपनी प्रतिबद्धताएँ पूरी करता रहे, सब कुछ एक साथ ख़राब होने देने के बजाय कम महत्वपूर्ण काम को एक नियंत्रित, प्राथमिकता-क्रमित तरीक़े से त्यागकर।

## समस्या

आपका scheduling प्लेटफ़ॉर्म clinics को appointments बुक करने देता है। यह एक ही cluster और डेटाबेस से तीन प्रकार का काम परोसता है: मरीज़ appointments बुक और रद्द करते हुए, कर्मचारी कई चिकित्सकों के पार उपलब्धता खोज चलाते हुए, और रात्रिकालीन CSV exports जिन्हें clinics माँग पर भी ट्रिगर कर सकते हैं।

flu season के पहले सोमवार, सुबह 8 बजे तक booking ट्रैफ़िक तिगुना होता है। हर clinic प्रशासक dashboard भी खोलता है, जो भारी उपलब्धता खोज चलाता है, और कुछ बड़ी clinic श्रृंखलाएँ अपने सप्ताहांत का मिलान करने के लिए पूरे exports ट्रिगर करती हैं। हर request वैध है, और कोई अकेला client अपनी rate limit पार नहीं करता। साथ में, हालाँकि, वे डेटाबेस connection pool को 100 प्रतिशत पर और query latency को 20 मिलीसेकंड से 2 सेकंड तक धकेलते हैं। booking requests अब बाक़ी सब के साथ time out होते हैं।

एक rate limit मदद नहीं कर सकती थी: हर client अपने कोटे के भीतर रहा। सर्वर जोड़ना मिनट लेता है और डेटाबेस के लिए कुछ नहीं करता। जो लापता था वह एक तंत्र है जो नोटिस करे कि सिस्टम अपनी सीमा के पास है और जानबूझकर तय करे कि exports एक घंटा प्रतीक्षा कर सकते हैं, खोज थोड़े बासी cached परिणाम लौटा सकती हैं, और bookings को जो भी क्षमता बची है वह मिलती है।

## संदर्भ और प्रभावी कारक

- **क्षमता सीमित है और बदलने में धीमी।** autoscaling मिनट लेती है; डेटाबेस अक्सर एक घटना के दौरान बिल्कुल नहीं बढ़ सकते।
- **सारा काम समान रूप से मूल्यवान नहीं।** एक booking राजस्व और मरीज़ देखभाल है; एक export बाद में चल सकता है।
- **माँग सहसंबद्ध है।** उछाल साझा कारणों से आते हैं (मौसम, एक marketing email, सोमवार सुबह), इसलिए हर client एक साथ उछलता है।
- **अधिभार अरैखिक है।** एक संतृप्ति बिंदु के पार, कतारें बढ़ती हैं, latency फटती है, और throughput गिरता है। सीमा से थोड़ा नीचे रहना थोड़ा ऊपर जाने से कहीं बेहतर है।
- **संकेत पिछड़ते हैं।** उपयोग और latency माप तथ्य के बाद आते हैं, इसलिए नियंत्रण loop को दोलन से बचना होगा।
- **clients को सहयोग करना होगा।** मना किया या स्थगित काम बाद में लौटना चाहिए, तुरंत नहीं।

## समाधान

उन संसाधनों को मापें जो वास्तव में सिस्टम को सीमित करते हैं, उन्हें एक दबाव स्तर में अनुवादित करें, और हर दबाव स्तर को सबसे कम से सबसे अधिक पीड़ादायक क्रम में throttling क्रियाओं के एक समूह से जोड़ें।

सामान्य संकेत:

- bottleneck का उपयोग: connection pool, CPU, memory, कतार गहराई, event-loop विलंब।
- महत्वपूर्ण पथ की latency, उसके service-level objective से तुलना करते हुए।
- downstream संकेत, जैसे आपके द्वारा कॉल की गई एक निर्भरता से `429` या `503` responses।

सामान्य क्रियाएँ, बढ़ते क्रम में:

1. **स्थगित करें** पृष्ठभूमि और batch काम: schedulers रोकें, कतार उपभोक्ताओं को धीमा करें, exports टालें।
2. **घटाएँ** वैकल्पिक सुविधाएँ: cached या अनुमानित परिणाम परोसें, recommendations छोड़ें, पेज आकार घटाएँ। [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/) देखें।
3. **विलंबित करें** कम-प्राथमिकता requests को एक छोटी सीमा के साथ कतार में लगाकर।
4. **मना करें** कम-प्राथमिकता requests को `503 Service Unavailable` या `429` और एक `Retry-After` के साथ, जबकि महत्वपूर्ण requests बहते रहें।

प्रतिभागी हैं:

- **मॉनिटर**: संसाधन संकेतों का नमूना लेते हैं।
- **नियंत्रक**: संकेतों को एक दबाव स्तर में बदलता है, hysteresis के साथ ताकि यह डगमगाए नहीं।
- **प्राथमिकता वर्गीकारक**: हर request या job को चिह्नित करता है (महत्वपूर्ण, सामान्य, पृष्ठभूमि)।
- **Throttle**: प्रवेश बिंदु जो वर्तमान स्तर और प्राथमिकता के लिए क्रिया लागू करता है।
- **Clients**: `Retry-After` का सम्मान करते हैं और पीछे हटते हैं।

Throttling client पक्ष पर भी चल सकता है। Google की Site Reliability Engineering पुस्तक अनुकूली throttling वर्णित करती है जिसमें हर client ट्रैक करता है कि उसने कितने requests भेजे और backend ने कितने स्वीकार किए, और अनुपात के यह दिखाते ही कि backend काम मना कर रहा है स्थानीय रूप से अस्वीकार करना शुरू करता है। यह अस्वीकृत requests को नेटवर्क तक पहुँचने से भी रोकता है।

## संरचना

```mermaid
flowchart TB
    M[Monitors: pool utilization, p95 latency, queue depth] --> C[Controller with hysteresis]
    C -->|level| T{Throttle}
    R[Incoming request or job] --> K[Priority classifier]
    K --> T
    T -->|normal| A[Admit]
    T -->|elevated| D[Defer background, degrade optional features]
    T -->|high| Q[Queue or refuse normal priority]
    T -->|critical| X[Admit critical only, refuse the rest with 503]
```

नियंत्रक लगातार मापों को कुछ दबाव स्तरों में से एक में बदलता है। हर request throttle से गुज़रता है, जो वर्तमान स्तर और request की प्राथमिकता देखता है और तय करता है कि उसे प्रवेश देना है, एक घटा संस्करण प्रवेश देना है, स्थगित करना है, या मना करना है। जैसे-जैसे दबाव गिरता है, नियंत्रक एक समय में एक स्तर नीचे उतरता है, काम के हर वर्ग को बहाल करने से पहले सिस्टम के स्वस्थ रहने की प्रतीक्षा करते हुए।

## उदाहरण

नियंत्रक bottleneck संकेत पढ़ता है, एक दबाव स्तर की गणना करता है, और डगमगाने से बचने के लिए केवल एक ठंडे होने की अवधि के बाद नीचे उतरता है।

```typescript
export type Pressure = "normal" | "elevated" | "high" | "critical";
export type Priority = "critical" | "normal" | "background";

const LEVELS: Pressure[] = ["normal", "elevated", "high", "critical"];

export interface Signals {
  dbPoolUtilization: number; // 0..1
  p95LatencyMs: number;
}

export class ThrottleController {
  private level: Pressure = "normal";
  private lastRaisedAt = 0;

  constructor(
    private readonly readSignals: () => Signals,
    private readonly latencyObjectiveMs: number,
    private readonly stepDownAfterMs = 30_000,
    private readonly now: () => number = Date.now,
  ) {}

  get current(): Pressure {
    return this.level;
  }

  /** Call on a short interval, for example every second. */
  evaluate(): Pressure {
    const { dbPoolUtilization, p95LatencyMs } = this.readSignals();
    const latencyRatio = p95LatencyMs / this.latencyObjectiveMs;
    const target: Pressure =
      dbPoolUtilization > 0.95 || latencyRatio > 3 ? "critical"
      : dbPoolUtilization > 0.85 || latencyRatio > 1.5 ? "high"
      : dbPoolUtilization > 0.7 || latencyRatio > 1 ? "elevated"
      : "normal";

    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target);
    if (targetIndex > currentIndex) {
      this.level = target; // escalate immediately
      this.lastRaisedAt = this.now();
    } else if (targetIndex < currentIndex && this.now() - this.lastRaisedAt >= this.stepDownAfterMs) {
      this.level = LEVELS[currentIndex - 1]; // recover one step at a time
      this.lastRaisedAt = this.now();
    }
    return this.level;
  }
}

export type Admission =
  | { action: "admit"; degraded: boolean }
  | { action: "defer"; retryAfterSeconds: number }
  | { action: "reject"; retryAfterSeconds: number };

export function admit(level: Pressure, priority: Priority): Admission {
  if (priority === "critical") return { action: "admit", degraded: level !== "normal" };
  switch (level) {
    case "normal":
      return { action: "admit", degraded: false };
    case "elevated":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 300 }
        : { action: "admit", degraded: true };
    case "high":
      return priority === "background"
        ? { action: "defer", retryAfterSeconds: 900 }
        : { action: "reject", retryAfterSeconds: 5 };
    case "critical":
      return { action: "reject", retryAfterSeconds: priority === "background" ? 1800 : 15 };
  }
}
```

scheduling API इसे जोड़ता है। bookings महत्वपूर्ण हैं, उपलब्धता खोज सामान्य हैं और घटने पर एक cache पर fallback करती हैं, और exports पृष्ठभूमि काम हैं जो एक कतार पर स्थगित होते हैं।

```typescript
declare const dbPool: { inUse: number; size: number };
declare const latencyTracker: { p95(): number };
declare function bookAppointment(request: Request): Promise<Response>;
declare function searchAvailability(request: Request, options: { useCache: boolean }): Promise<Response>;
declare function enqueueExport(request: Request, notBefore: Date): Promise<string>;
declare function startExport(request: Request): Promise<Response>;

const controller = new ThrottleController(
  () => ({ dbPoolUtilization: dbPool.inUse / dbPool.size, p95LatencyMs: latencyTracker.p95() }),
  200, // latency objective for the booking path
);
setInterval(() => {
  const before = controller.current;
  const after = controller.evaluate();
  if (before !== after) console.warn(`throttle level ${before} -> ${after}`);
}, 1_000);

function classify(url: URL): Priority {
  if (url.pathname.startsWith("/v1/appointments")) return "critical";
  if (url.pathname.startsWith("/v1/exports")) return "background";
  return "normal";
}

function unavailable(retryAfterSeconds: number): Response {
  return new Response(JSON.stringify({ error: "temporarily_throttled" }), {
    status: 503,
    headers: { "content-type": "application/json", "retry-after": String(retryAfterSeconds) },
  });
}

export async function handle(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const decision = admit(controller.current, classify(url));

  switch (decision.action) {
    case "reject":
      return unavailable(decision.retryAfterSeconds);
    case "defer": {
      const notBefore = new Date(Date.now() + decision.retryAfterSeconds * 1000);
      const jobId = await enqueueExport(request, notBefore);
      return Response.json({ jobId, status: "scheduled", notBefore }, { status: 202 });
    }
    case "admit":
      if (url.pathname.startsWith("/v1/appointments")) return bookAppointment(request);
      if (url.pathname.startsWith("/v1/exports")) return startExport(request);
      return searchAvailability(request, { useCache: decision.degraded });
  }
}
```

flu-season सोमवार को, pool उपयोग 70 प्रतिशत पार करता है और नियंत्रक “elevated” पर जाता है। exports स्वीकार होते हैं लेकिन बाद के लिए निर्धारित (एक job ID के साथ `202 Accepted`), और खोज cached उपलब्धता पर बदलती है, जो डेटाबेस भार तेज़ी से घटाती है। अगर दबाव बढ़ता रहता है, तो सामान्य-प्राथमिकता खोज एक छोटे `Retry-After` के साथ `503` पाने लगती हैं, लेकिन throttle द्वारा bookings कभी मना नहीं होतीं। जैसे-जैसे भार गिरता है, नियंत्रक काम के अगले वर्ग को बहाल करने से पहले हर स्तर पर 30 सेकंड प्रतीक्षा करता है।

## कब उपयोग करें

- अलग महत्व के मिश्रित कार्यभार एक bottleneck साझा करते हैं जिसे आप जल्दी नहीं बढ़ा सकते, जैसे एक primary डेटाबेस।
- माँग उछाल कई clients के पार सहसंबद्ध हैं, इसलिए प्रति-client rate limits अधिभार नहीं रोकतीं।
- आपके पास ऐसा काम है जिसे वादे तोड़े बिना स्थगित, घटाया, या अनुमानित किया जा सकता है।
- एक downstream निर्भरता संकेत देती है कि वह अधिभारित है, और आप अपना उपभोग उसके अनुरूप धीमा करना चाहते हैं।
- multi-tenant प्लेटफ़ॉर्म जिन्हें tenant प्राथमिकताओं का सम्मान करते हुए समग्र सर्विस स्वास्थ्य की रक्षा करनी है।

## कब उपयोग न करें

- जब लक्ष्य निष्पक्षता या billing के लिए एक निश्चित, दस्तावेज़ित प्रति-client कोटा है। वह [रेट लिमिटिंग](../रेट-लिमिटिंग/) है।
- जब सारा काम समान रूप से महत्वपूर्ण है और कुछ भी स्थगित या घटाया नहीं जा सकता। तब throttling requests मना करने तक सिमट जाता है, जो [लोड शेडिंग](../लोड-शेडिंग/) है।
- जब अधिभार विकसित होने से तेज़ क्षमता जोड़ी जा सकती है, उदाहरण के लिए तेज़ autoscaling और अतिरिक्त गुंजाइश वाली stateless सर्विसें।
- जब आपके पास bottleneck के लिए कोई विश्वसनीय संकेत नहीं। ग़लत metric से चलने वाला एक नियंत्रक स्वस्थ सिस्टमों को throttle करता है और बीमारों को अनदेखा करता है।
- एक streaming pipeline के अंदर जहाँ उपभोक्ता सीधे producer को धीमा होने के लिए कह सकता है। वहाँ [बैकप्रेशर](../बैकप्रेशर/) सरल और अधिक सटीक है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सहसंबद्ध उछालों के तहत सिस्टम को उसके संतृप्ति बिंदु से नीचे रखता है | कम-प्राथमिकता उपयोगकर्ताओं और सुविधाओं को चरमों के दौरान बदतर सर्विस मिलती है |
| वैकल्पिक काम को जानबूझकर त्यागकर महत्वपूर्ण काम की रक्षा करता है | एक प्राथमिकता model चाहिए जिस पर बिज़नेस सहमत हो |
| स्वचालित रूप से अनुकूलित होता है; प्रति client समायोजित करने को कोई निश्चित कोटा नहीं | सावधान समायोजन के बिना नियंत्रण loops दोलन कर सकते हैं या बहुत देर से प्रतिक्रिया कर सकते हैं |
| autoscaling या operators को क्षमता जोड़ने का समय देता है | घटे और स्थगित पथ बनाने और टेस्ट करने होंगे |
| एक खड़ी-चट्टान विफलता को एक क्रमिक, अवलोकनीय में बदलता है | clients के लिए एक प्रकाशित rate limit से अनुमान लगाना कठिन |

केंद्रीय तनाव प्रतिक्रियाशीलता और स्थिरता के बीच है। एक नियंत्रक जो हर अड़चन पर तुरंत प्रतिक्रिया करता है अनावश्यक रूप से throttle करता है और स्तरों के बीच डगमगाता है, clients और operators को उलझाते हुए। एक जो धीरे प्रतिक्रिया करता है सिस्टम को कार्य करने से पहले उसका संतृप्ति बिंदु पार करने देता है, जब पुनर्प्राप्ति कहीं कठिन है। सामान्य समाधान असममित है: तेज़ी से बढ़ें, hysteresis के साथ धीरे उबरें, और त्रुटि दरों के बजाय pool उपयोग और कतार गहराई जैसे अग्रणी संकेतों पर कार्य करें, जो नुक़सान होने के बाद ही बढ़ती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वास्तविक bottleneck पर throttle करें।** CPU अक्सर ग़लत संकेत है; connection pool संतृप्ति, कतार गहराई, और एक objective के विरुद्ध latency आमतौर पर बेहतर हैं।
- **सस्ती अस्वीकृतियों को प्राथमिकता दें।** महँगा काम करने से पहले तय करें, और अस्वीकृति को स्वयं लगभग मुफ़्त बनाएँ।
- **`Retry-After` भेजें।** clients को बताएँ कि कब वापस आना है, और उनसे [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) उपयोग करने की अपेक्षा करें।
- **status codes सावधानी से चुनें।** `503` सर्वर-पक्ष क्षमता मुसीबत का संकेत देता है; `429` संकेत देता है कि client ने बहुत अधिक भेजा। कुछ APIs दोनों के लिए `429` उपयोग करते हैं; सुसंगत रहें और दस्तावेज़ित करें।
- **प्राथमिकता स्पष्ट बनाएँ।** हर request के साथ एक प्राथमिकता या महत्व मान भेजें (कुछ सिस्टम इसे सर्विस कॉलों के पार प्रसारित करते हैं), और स्थगित काम के लिए एक [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/) उपयोग करें।
- **घटे मोड टेस्ट करें।** staging में और game days में हर दबाव स्तर ज़बरदस्ती लागू करें। कभी न चलाए घटे पथ ज़रूरत पड़ने पर विफल होते हैं।
- **प्रति-tenant निष्पक्षता के साथ जोड़ें।** एक प्राथमिकता वर्ग के भीतर, शेष क्षमता निष्पक्ष रूप से साझा करें ताकि एक tenant सब पर दावा न कर सके; Kubernetes API Priority and Fairness ठीक यही करता है।

## ज्ञात उपयोग

- क्यूबरनेटीज़ API Priority and Fairness API सर्वर requests को प्राथमिकता स्तरों में वर्गीकृत करता है और सर्वर व्यस्त होने पर उन्हें निष्पक्ष रूप से कतार में लगाता है।
- गूगल की Site Reliability Engineering पुस्तक अधिभार संभालने के लिए client-पक्ष अनुकूली throttling और request महत्व वर्णित करती है।
- माइक्रोसॉफ़्ट Azure सर्विसें जैसे Azure Resource Manager और Azure Storage requests को throttle करती हैं और सीमाएँ या क्षमता पार होने पर `Retry-After` मार्गदर्शन लौटाती हैं।
- अमेज़न DynamoDB प्रावधानित या उछाल क्षमता पार करने वाले requests को एक throttling exception के साथ अस्वीकार करता है जिसे AWS SDKs backoff के साथ पुनःप्रयास करते हैं।

## संबंधित पैटर्न

- [रेट लिमिटिंग](../रेट-लिमिटिंग/): सिस्टम भार की परवाह किए बिना एक निश्चित, प्रति-client कोटा लागू करता है; throttling भार पर प्रतिक्रिया करता है।
- [लोड शेडिंग](../लोड-शेडिंग/): throttling का अंतिम चरण, बचने के लिए काम सीधे गिराना।
- [बैकप्रेशर](../बैकप्रेशर/): एक उपभोक्ता का अपने producer को धीमा होने का संकेत देना, throttling का pipeline-भीतर समरूप।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): एक throttling नीति का “वैकल्पिक सुविधाएँ घटाओ” चरण।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): जहाँ स्थगित काम क्षमता लौटने तक प्रतीक्षा करता है।
- [प्रायोरिटी क्यू](../प्रायोरिटी-क्यू/): स्थगित काम को क्रमबद्ध करता है ताकि सबसे महत्वपूर्ण पहले चले।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): clients को throttling पर कैसे प्रतिक्रिया करनी चाहिए।
- [बल्कहेड](../बल्कहेड/): प्रति कार्यभार क्षमता आरक्षित करता है, गतिशील throttling का एक स्थिर पूरक।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Throttling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Microsoft, “Rate Limiting pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/rate-limiting-pattern>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- Amazon Builders' Library, “Using load shedding to avoid overload”। <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Amazon Builders' Library, “Fairness in multi-tenant systems”। <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Kubernetes दस्तावेज़ीकरण, “API Priority and Fairness”। <https://kubernetes.io/docs/concepts/cluster-administration/flow-control/>
- Amazon Web Services, “Throttle requests to your REST APIs for better throughput in API Gateway”, Amazon API Gateway Developer Guide। <https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-request-throttling.html>
- Wikipedia, “Bandwidth throttling”। <https://en.wikipedia.org/wiki/Bandwidth_throttling>
