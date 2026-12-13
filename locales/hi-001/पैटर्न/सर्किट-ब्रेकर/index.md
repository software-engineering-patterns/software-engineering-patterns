---
title: सर्किट ब्रेकर
slug: सर्किट-ब्रेकर
category: resilience
kind: pattern
summary: एक विफल होती निर्भरता को कुछ समय के लिए कॉल करना बंद करें, इसके बजाय तेज़ी से विफल हों, और उस पर फिर से भरोसा करने से पहले सावधानी से जाँचें।
aliases:
  - सर्किट ब्रेकर
  - परिपथ विच्छेदक
  - Circuit Breaker
  - Breaker
tags:
  - fault-tolerance
  - distributed-systems
  - microservices
  - stability
related:
  - रीट्राई
  - टाइमआउट
  - बल्कहेड
  - फ़ॉलबैक
  - जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - लोड-शेडिंग
---
# सर्किट ब्रेकर

## सारांश

एक circuit breaker एक remote निर्भरता पर कॉलों को लपेटता है और उन्हें विफल होते देखता है। जब विफलताएँ एक सीमा पार करती हैं, तो breaker “खुलता” है और आगे की कॉलों को तुरंत अस्वीकार करता है, निर्भरता को छुए बिना। एक ठंडे होने की अवधि के बाद यह कुछ परीक्षण कॉलें जाने देता है, और केवल तब फिर बंद होता है जब वे सफल हों। परिणाम यह है कि एक बीमार सर्विस हर caller को अपने साथ नीचे खींचना बंद कर देती है।

## अन्य नाम

ब्रेकर (breaker)। कुछ libraries पूरे तंत्र को “fuse” कहती हैं, हालाँकि एक fuse एक-बार का है और एक breaker स्वयं को reset करता है।

## उद्देश्य

एक विफल या धीमी निर्भरता को caller के संसाधन समाप्त करने से रोकें, निर्भरता को उबरने की जगह दें, और धीमी, महँगी विफलताओं को तेज़, सस्ती, स्पष्ट विफलताओं में बदलें जिन्हें caller संभाल सके।

## समस्या

एक checkout सर्विस की कल्पना करें जो HTTP पर एक भुगतान प्रदाता को कॉल करती है। एक दोपहर प्रदाता उत्तर देने में 30 सेकंड लेने लगता है, और फिर time out होता है। हर checkout request अब विफल होने से पहले 30 सेकंड तक एक connection, एक thread या event-loop slot, और memory का एक टुकड़ा पकड़े रहता है। requests उसके पीछे ढेर हो जाते हैं। connection pool ख़ाली हो जाता है, checkout सर्विस health checks का उत्तर देना बंद कर देती है, load balancer उसे अस्वस्थ चिह्नित करता है, और product पेज जो cart सारांश के लिए checkout को कॉल करते हैं वे भी अटकने लगते हैं।

checkout कोड में कुछ भी टूटा नहीं था। एक remote निर्भरता धीमी हो गई, और क्योंकि हर caller विनम्रता से प्रतीक्षा और पुनःप्रयास करता रहा, धीमापन बाहर फैल गया। यह एक [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) है: एक component में एक दोष उसके पड़ोसियों पर अधिभार डालता है, जो फिर विफल होते हैं और अपने पड़ोसियों पर अधिभार डालते हैं।

दो अवलोकन सुधार संभव बनाते हैं। पहला, जब एक निर्भरता पिछली 50 कॉलों में लगातार विफल हुई है, तो 51वीं कॉल भी लगभग निश्चित रूप से विफल होगी, इसलिए उसे करना शुद्ध बर्बादी है। दूसरा, निर्भरता के उबरने की संभावना अधिक है अगर उसके callers उस पर हथौड़ा चलाना बंद करें।

## संदर्भ और प्रभावी कारक

- **remote कॉलें स्थानीय कॉलों से अलग तरह विफल होती हैं।** वे अटक सकती हैं, time out हो सकती हैं, त्रुटियाँ लौटा सकती हैं, या धीरे सफल हो सकती हैं। एक स्थानीय फ़ंक्शन आपको कभी कुछ नहीं के लिए 30 सेकंड प्रतीक्षा नहीं करवाता।
- **प्रतीक्षा महँगी है।** हर अवरुद्ध कॉल संसाधन पकड़ती है: sockets, pool slots, memory, उपयोगकर्ता का धैर्य।
- **पुनःप्रयास भार गुणा करते हैं।** एक संघर्षरत सर्विस का पुनःप्रयास एक क्षणिक अड़चन के लिए सही प्रतिवर्त है और एक निरंतर outage के लिए ग़लत।
- **आप फिर भी निर्भरता वापस चाहते हैं।** एक स्थायी कटौती आसान है; यह जानना कि कब फिर कोशिश करनी है कठिन हिस्सा है।
- **callers को एक स्पष्ट संकेत चाहिए।** “भुगतान प्रदाता बंद है, fallback उपयोग करो” 30 सेकंड बाद एक सामान्य timeout से कहीं अधिक उपयोगी है।
- **झूठे सकारात्मक चोट पहुँचाते हैं।** एक breaker जो एक अकेली त्रुटि पर, या बुरे input से होने वाली त्रुटियों पर, ट्रिप होता है स्वस्थ ट्रैफ़िक अस्वीकार करता है।

## समाधान

निर्भरता के सामने एक stateful proxy रखें। proxy तीन स्थितियों वाली एक छोटी [finite-state machine](https://en.wikipedia.org/wiki/Finite-state_machine) है:

- **Closed (बंद)।** सामान्य ऑपरेशन। कॉलें गुज़रती हैं। breaker एक हाल की window पर सफलताएँ और विफलताएँ रिकॉर्ड करता है। जब विफलता दर (या गिनती) एक सीमा पार करती है, तो यह Open में जाता है।
- **Open (खुला)।** कॉलें निर्भरता से संपर्क किए बिना, एक विशिष्ट “circuit open” त्रुटि के साथ तुरंत विफल होती हैं। एक कॉन्फ़िगर की ठंडे होने की अवधि के बाद, breaker Half-Open में जाता है।
- **Half-Open (अर्ध-खुला)।** breaker सीमित संख्या में परीक्षण कॉलें जाने देता है। अगर वे सफल होती हैं, तो यह अपने counters reset करता है और Closed में जाता है। अगर कोई विफल होती है, तो यह सीधे Open में वापस जाता है और ठंडे होने की अवधि फिर शुरू करता है।

प्रतिभागी हैं:

- **Client**: वह कोड जो निर्भरता को कॉल करना चाहता है।
- **Circuit breaker**: स्थिति, विफलता आँकड़े, और कॉन्फ़िगरेशन (सीमा, window, ठंडे होने की अवधि, परीक्षण गिनती) रखता है।
- **संरक्षित ऑपरेशन**: remote कॉल, आमतौर पर पहले से एक [टाइमआउट](../टाइमआउट/) में लिपटी।
- **विफलता वर्गीकारक**: तय करता है कि कौन से परिणाम विफलता के रूप में गिने जाएँ। एक `503 Service Unavailable` गिना जाता है; caller के अपने बुरे input से होने वाला एक `400 Bad Request` आमतौर पर नहीं गिना जाना चाहिए।

breaker निर्भरता को काम नहीं करवाता। यह बदलता है कि विफलता की क्या लागत है: धीमी और संसाधन-भूखी के बजाय, विफलता तेज़ और स्पष्ट बन जाती है, जो client को एक [फ़ॉलबैक](../फ़ॉलबैक/) चुनने, काम को बाद के लिए कतार में लगाने, या एक स्पष्ट त्रुटि रिपोर्ट करने देती है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Closed
    Closed --> Closed: success, or failure below threshold
    Closed --> Open: failure rate crosses threshold
    Open --> Open: call rejected immediately
    Open --> HalfOpen: cool-down elapsed
    HalfOpen --> Closed: trial calls succeed
    HalfOpen --> Open: any trial call fails
```

client हमेशा breaker से बात करता है, कभी सीधे निर्भरता से नहीं। Closed में, breaker हर कॉल अग्रेषित करता है और परिणाम रिकॉर्ड करता है। Open में, यह निर्भरता की ओर से एक तत्काल अस्वीकृति के साथ उत्तर देता है। Half-Open में, यह probes के रूप में कॉलों की एक छोटी, नियंत्रित संख्या अग्रेषित करता है। हर संक्रमण एक log line और एक metric जारी करने का अच्छा क्षण है, क्योंकि स्थिति बदलता एक breaker एक वितरित सिस्टम के सबसे उपयोगी संकेतों में से एक है।

## उदाहरण

यह TypeScript breaker हाल के परिणामों की एक sliding window, एक न्यूनतम कॉल गिनती ताकि एक शुरुआती विफलता उसे ट्रिप न कर सके, एक ठंडे होने की अवधि, और समवर्ती half-open probes पर एक सीमा उपयोग करता है।

```typescript
type BreakerState = "closed" | "open" | "half-open";

export class CircuitOpenError extends Error {
  constructor(public readonly circuitName: string, public readonly retryAfterMs: number) {
    super(`Circuit "${circuitName}" is open; retry after ${retryAfterMs} ms`);
    this.name = "CircuitOpenError";
  }
}

export interface CircuitBreakerOptions {
  name: string;
  failureRateThreshold: number; // 0..1, for example 0.5
  minimumCalls: number;         // do not judge on fewer calls than this
  windowSize: number;           // number of recent calls to remember
  openDurationMs: number;       // cool-down before probing
  halfOpenMaxCalls: number;     // concurrent probes allowed
  isFailure?: (error: unknown) => boolean;
  onStateChange?: (from: BreakerState, to: BreakerState) => void;
  now?: () => number;           // injectable clock for tests
}

export class CircuitBreaker {
  private state: BreakerState = "closed";
  private outcomes: boolean[] = []; // true = failure
  private openedAt = 0;
  private halfOpenInFlight = 0;
  private halfOpenSuccesses = 0;
  private readonly now: () => number;
  private readonly isFailure: (error: unknown) => boolean;

  constructor(private readonly options: CircuitBreakerOptions) {
    this.now = options.now ?? Date.now;
    this.isFailure = options.isFailure ?? (() => true);
  }

  get currentState(): BreakerState {
    if (this.state === "open" && this.now() - this.openedAt >= this.options.openDurationMs) {
      this.transition("half-open");
    }
    return this.state;
  }

  async execute<T>(operation: () => Promise<T>): Promise<T> {
    const state = this.currentState;

    if (state === "open") {
      const retryAfter = this.options.openDurationMs - (this.now() - this.openedAt);
      throw new CircuitOpenError(this.options.name, Math.max(0, retryAfter));
    }
    if (state === "half-open" && this.halfOpenInFlight >= this.options.halfOpenMaxCalls) {
      throw new CircuitOpenError(this.options.name, 0);
    }

    if (state === "half-open") this.halfOpenInFlight++;
    try {
      const result = await operation();
      this.recordSuccess(state);
      return result;
    } catch (error) {
      if (this.isFailure(error)) this.recordFailure(state);
      else this.recordSuccess(state); // caller errors say nothing about dependency health
      throw error;
    } finally {
      if (state === "half-open") this.halfOpenInFlight--;
    }
  }

  private recordSuccess(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.halfOpenSuccesses++;
      if (this.halfOpenSuccesses >= this.options.halfOpenMaxCalls) this.transition("closed");
      return;
    }
    this.push(false);
  }

  private recordFailure(stateAtCall: BreakerState): void {
    if (stateAtCall === "half-open") {
      this.transition("open");
      return;
    }
    this.push(true);
    const failures = this.outcomes.filter(Boolean).length;
    if (
      this.outcomes.length >= this.options.minimumCalls &&
      failures / this.outcomes.length >= this.options.failureRateThreshold
    ) {
      this.transition("open");
    }
  }

  private push(failed: boolean): void {
    this.outcomes.push(failed);
    if (this.outcomes.length > this.options.windowSize) this.outcomes.shift();
  }

  private transition(to: BreakerState): void {
    const from = this.state;
    if (from === to) return;
    this.state = to;
    this.outcomes = [];
    this.halfOpenSuccesses = 0;
    if (to === "open") this.openedAt = this.now();
    this.options.onStateChange?.(from, to);
  }
}
```

यहाँ उपयोग में breaker है, एक भुगतान प्रदाता की रक्षा करते हुए। timeout breaker के अंदर बैठता है ताकि धीमी कॉलें विफलताओं के रूप में गिनी जाएँ, और circuit खुला होने पर client भुगतान को कतार में लगाने पर fallback करता है।

```typescript
class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

const paymentsBreaker = new CircuitBreaker({
  name: "payments-provider",
  failureRateThreshold: 0.5,
  minimumCalls: 20,
  windowSize: 50,
  openDurationMs: 30_000,
  halfOpenMaxCalls: 3,
  // A 4xx means our request was wrong, not that the provider is unhealthy.
  isFailure: (error) => !(error instanceof HttpError && error.status < 500),
  onStateChange: (from, to) => console.warn(`payments breaker: ${from} -> ${to}`),
});

interface ChargeRequest { orderId: string; amountCents: number; currency: string }
interface ChargeResult { status: "charged" | "queued"; reference: string }

async function chargeCard(request: ChargeRequest): Promise<ChargeResult> {
  try {
    return await paymentsBreaker.execute(async () => {
      const response = await fetch("https://payments.example.com/v1/charges", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": request.orderId },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(2_000),
      });
      if (!response.ok) throw new HttpError(response.status);
      const body = (await response.json()) as { id: string };
      return { status: "charged" as const, reference: body.id };
    });
  } catch (error) {
    if (error instanceof CircuitOpenError) {
      await enqueueForLater(request); // fallback: accept the order, charge when the provider recovers
      return { status: "queued", reference: request.orderId };
    }
    throw error;
  }
}

declare function enqueueForLater(request: ChargeRequest): Promise<void>;
```

तीन विवरणों पर ध्यान दें। idempotency key उसी शुल्क के बाद के पुनःप्रयास को सुरक्षित बनाती है ([आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) देखें)। 2-सेकंड timeout गारंटी देता है कि एक अटका प्रदाता जल्दी विफलता के रूप में गिना जाए। और fallback एक बिज़नेस निर्णय है: इस दुकान के लिए, ऑर्डर स्वीकार करना और बाद में शुल्क लेना बिक्री खोने से बेहतर है।

## कब उपयोग करें

- आप एक remote सर्विस, डेटाबेस, या तृतीय-पक्ष API को कॉल करते हैं जो धीमी या अनुपलब्ध हो सकती है।
- उस निर्भरता की एक विफलता caller में दुर्लभ संसाधन बाँध सकती है: threads, connections, pool slots, memory।
- निर्भरता के बंद होने पर आपके पास एक समझदार विकल्प है: एक cached मान, एक डिफ़ॉल्ट, एक queue, एक घटी सुविधा, या एक स्पष्ट त्रुटि।
- आपकी सर्विस के कई instances एक ही निर्भरता को कॉल करते हैं, इसलिए सामूहिक पुनःप्रयास दबाव उसे उबरने से रोक सकता है।
- आप एक निर्भरता के अस्वस्थ होने पर एक स्पष्ट, अवलोकनीय संकेत चाहते हैं।

## कब उपयोग न करें

- विशुद्ध रूप से स्थानीय, in-process संसाधनों पर कॉलों के लिए, जहाँ विफलता वैसे भी तत्काल और सस्ती है।
- अपने स्वयं के बुरे input से होने वाली त्रुटियों को संभालने के विकल्प के रूप में। सत्यापन विफलताएँ एक outage नहीं हैं।
- जब हर कॉल एक endpoint के पीछे एक अलग संसाधन को लक्षित करती है (उदाहरण के लिए, प्रति-tenant shards)। एक अकेला breaker एक बुरे shard को सबको रोकने देगा; प्रति shard एक breaker उपयोग करें या कोई breaker नहीं।
- जब निर्भरता अनिवार्य है, कोई fallback नहीं, और requests दुर्लभ हैं। एक स्पष्ट त्रुटि के साथ एक सादा timeout आपको जो चाहिए वह सब हो सकता है।
- एकमात्र लचीलापन तंत्र के रूप में। timeouts के बिना एक breaker कभी धीमी कॉलों को विफल होते नहीं देखता, और एक fallback के बिना एक breaker केवल तेज़ी से विफल होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| caller संसाधन जल्दी मुक्त करके cascading विफलताएँ रोकता है | स्टेट, कॉन्फ़िगरेशन, और टेस्ट करने को एक और component जोड़ता है |
| संघर्षरत निर्भरता को उबरने की जगह देता है | ख़राब समायोजित सीमाएँ झूठे ट्रिप पैदा करती हैं या बहुत देर से ट्रिप होती हैं |
| धीमी विफलताओं को तेज़, स्पष्ट, संभालने योग्य में बदलता है | खुले रहते, कुछ requests विफल होते हैं जो सफल हो सकते थे |
| स्थिति बदलावों से निर्भरता स्वास्थ्य दिखाई देता है | प्रति-instance breakers एक-दूसरे से असहमत होते हैं; साझा स्टेट समन्वय लागत जोड़ती है |
| fallbacks से सुरुचिपूर्ण अवनति सक्षम करता है | अगर कोई breaker स्थिति पर alert नहीं करता तो एक वास्तविक outage छिपा सकता है |

केंद्रीय तनाव सुरक्षा और उपलब्धता के बीच है। एक संवेदनशील breaker caller और निर्भरता की आक्रामक रूप से रक्षा करता है, लेकिन ऐसे requests अस्वीकार करता है जो सफल होते। एक उदार breaker अधिक ट्रैफ़िक जाने देता है, लेकिन एक वास्तविक outage पर धीरे प्रतिक्रिया करता है। इसे डेटा से हल करें: न्यूनतम कॉल गिनती इतनी ऊँची सेट करें कि सांख्यिकीय शोर breaker को ट्रिप न कर सके, सीमा को कच्ची गिनती के बजाय विफलता दर पर आधारित करें, और ठंडे होने की अवधि को निर्भरता के सामान्य पुनर्प्राप्ति समय के अनुसार समायोजित करें। फिर स्थिति बदलावों पर alert करें ताकि एक खुला breaker एक page हो, एक रहस्य नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **धीमी कॉलों को विफलताओं के रूप में गिनें।** हमेशा breaker के अंदर एक [टाइमआउट](../टाइमआउट/) रखें। कुछ libraries त्रुटि दर से अलग एक “धीमी कॉल दर” भी ट्रैक करती हैं।
- **विफलताओं को वर्गीकृत करें।** timeouts, connection त्रुटियाँ, और `5xx` responses गिनें। caller से होने वाले `4xx` responses को अनदेखा करें, और caller द्वारा ट्रिगर रद्दीकरणों को अनदेखा करें।
- **दायरा सोच-समझकर चुनें।** प्रति निर्भरता एक breaker सामान्य शुरुआती बिंदु है। सूक्ष्म दायरे (प्रति endpoint, प्रति host, प्रति tenant) उपयोग करें जब एक निर्भरता के हिस्से स्वतंत्र रूप से विफल होते हैं।
- **प्रति-instance स्टेट सामान्यतः ठीक है।** आपकी सर्विस का हर instance अपना breaker रखता है। वे जल्दी अभिसरित होते हैं क्योंकि वे सब एक ही विफलताएँ देखते हैं। साझा, वितरित breaker स्टेट शायद ही अपनी जटिलता के लायक़ है।
- **पुनःप्रयासों के साथ सावधानी से जोड़ें।** पुनःप्रयास breaker के अंदर केवल तब जाते हैं जब आप हर पुनःप्रयास गिनवाना चाहते हैं; अधिक बार वे बाहर जाते हैं, [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के साथ, और breaker के खुला रिपोर्ट करते ही रुकते हैं।
- **एक inject योग्य घड़ी से टेस्ट करें।** उदाहरण का `now` विकल्प टेस्ट को sleep करने के बजाय समय आगे बढ़ाने देता है।
- **स्टेट उजागर करें।** breaker स्थिति को एक metric के रूप में प्रकाशित करें और उसे health endpoints में शामिल करें, लेकिन केवल इसलिए अपना readiness check विफल न करें कि एक downstream breaker खुला है, वरना आप वह outage फैलाएँगे जिसे आप रोकना चाहते थे।

## ज्ञात उपयोग

- नेटफ़्लिक्स Hystrix ने Java सर्विसों के लिए पैटर्न को लोकप्रिय बनाया; यह अब maintenance mode में है, और इसका दस्तावेज़ीकरण अभी भी डिज़ाइन अच्छी तरह समझाता है।
- रेज़िलिएंस4जे, आम Java उत्तराधिकारी, गिनती-आधारित और समय-आधारित sliding windows और धीमी-कॉल सीमाएँ देता है।
- पॉली .NET के लिए circuit breakers देता है।
- ओपोसम Node.js के लिए एक circuit breaker देता है।
- इस्टियो और एनवॉय जैसे service meshes breaker-जैसा “outlier detection” लागू करते हैं जो अस्वस्थ hosts को load-balancing pools से बाहर करता है।

## संबंधित पैटर्न

- [टाइमआउट](../टाइमआउट/): अटकने को उन विफलताओं में बदलता है जिन्हें breaker गिन सकता है; इसे हर breaker के अंदर उपयोग करें।
- [रीट्राई](../रीट्राई/): संक्षिप्त, क्षणिक दोष संभालता है; breaker पुनःप्रयास रोकता है जब एक दोष निरंतर हो।
- [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/): पुनःप्रयासों को फैलाता है ताकि वे एक thundering herd में समकालिक न हों।
- [बल्कहेड](../बल्कहेड/): सीमित करता है कि कोई एक निर्भरता कितने संसाधन ख़र्च कर सकती है, breaker की समय-आधारित सुरक्षा का पूरक।
- [फ़ॉलबैक](../फ़ॉलबैक/): breaker के ना कहने पर client जो करता है।
- [लोड शेडिंग](../लोड-शेडिंग/): सर्वर-पक्ष समकक्ष, जहाँ अधिभारित सर्विस स्वयं काम अस्वीकार करती है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): load balancers और निगरानी को स्वास्थ्य रिपोर्ट करता है, अक्सर breaker स्थिति के साथ।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): वह anti-pattern जिसे रोकने में एक breaker मदद करता है।

## संदर्भ और आगे पढ़ने के लिए

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। वह पुस्तक जिसने सॉफ़्टवेयर के लिए पैटर्न का नाम रखा। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Martin Fowler, “CircuitBreaker”, martinfowler.com, 2014। <https://martinfowler.com/bliki/CircuitBreaker.html>
- Microsoft, “Circuit Breaker pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Chris Richardson, “Pattern: Circuit Breaker”, microservices.io। <https://microservices.io/patterns/reliability/circuit-breaker.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- Marc Brooker, “Timeouts, retries, and backoff with jitter”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Resilience4j दस्तावेज़ीकरण, “CircuitBreaker”। <https://resilience4j.readme.io/docs/circuitbreaker>
- Netflix, Hystrix wiki, “How it Works”। <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Wikipedia, “Circuit breaker design pattern”। <https://en.wikipedia.org/wiki/Circuit_breaker_design_pattern>
