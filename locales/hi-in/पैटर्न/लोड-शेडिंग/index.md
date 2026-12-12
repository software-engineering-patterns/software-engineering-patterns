---
title: लोड शेडिंग
slug: लोड-शेडिंग
category: resilience
kind: pattern
summary: जब एक सर्विस अपनी क्षमता से आगे हो, तो कुछ requests जल्दी और सस्ते में अस्वीकार करें ताकि जिन requests को वह स्वीकार करती है वे फिर भी समय पर सफल हों।
aliases:
  - लोड शेडिंग
  - भार त्याग
  - Load Shedding
  - Shed Load
  - Admission Control
tags:
  - overload
  - fault-tolerance
  - distributed-systems
  - capacity
related:
  - बैकप्रेशर
  - रेट-लिमिटिंग
  - थ्रॉटलिंग
  - सर्किट-ब्रेकर
  - ग्रेसफ़ुल-डिग्रेडेशन
  - डेडलाइन-प्रोपेगेशन
  - क्यू-आधारित-लोड-लेवलिंग
  - रीट्राई-स्टॉर्म
---
# लोड शेडिंग

## सारांश

Load shedding एक सर्वर का स्वयं को उससे अधिक काम से बचाना है जितना वह पूरा कर सकता है। जब सर्विस पहचानती है कि वह क्षमता पर है, तो वह सब कुछ स्वीकार करने और कुछ भी समय पर पूरा न करने के बजाय, अतिरिक्त requests को तुरंत एक सस्ते और स्पष्ट “बहुत व्यस्त” उत्तर के साथ अस्वीकार करती है। लक्ष्य कुल माँग के बढ़ते रहने के दौरान goodput (उपयोगी, समय पर responses) ऊँचा रखना है।

## अन्य नाम

भार गिराना (Shed Load, वह नाम जो Michael Nygard *Release It!* में उपयोग करते हैं), प्रवेश नियंत्रण (admission control), अधिभार सुरक्षा (overload protection)।

## उद्देश्य

अधिभार के तहत एक सर्विस को उत्पादक रखें उस काम को मना करके जिसे वह समय पर पूरा नहीं कर सकती, सबसे कम महत्वपूर्ण काम पहले गिराना पसंद करते हुए, और callers को स्पष्ट रूप से बताते हुए ताकि वे पीछे हट सकें या कहीं और जा सकें।

## समस्या

एक ऑर्डर सर्विस की कल्पना करें जो प्रति instance प्रति सेकंड 800 requests आराम से संभालती है। एक marketing email जाती है, और ट्रैफ़िक प्रति सेकंड 1,500 requests पर उछलता है। सर्विस कुछ भी मना नहीं करती, इसलिए हर request स्वीकार, parse, और event loop पर या एक thread pool कतार में रखा जाता है। CPU 100 प्रतिशत पर पहुँचता है। latency 40 मिलीसेकंड से 8 सेकंड तक चढ़ती है।

clients का 2-सेकंड timeout है, इसलिए वे लगभग हर request पर हार मान लेते हैं। सर्विस, अनजान, ऐसे requests पर काम करती रहती है जिनके callers पहले ही जा चुके हैं। यह अब अपनी लगभग सारी क्षमता ऐसे उत्तर बनाने में ख़र्च कर रही है जिन्हें कोई नहीं पढ़ता। dashboard पर throughput ऊँचा दिखता है, लेकिन goodput शून्य के क़रीब है। इससे भी बुरा, clients अपनी time-out हुई कॉलों का पुनःप्रयास करते हैं, इसलिए माँग प्रति सेकंड 3,000 requests तक बढ़ती है, और सर्विस अपने आप कभी नहीं उबरती। यह एक [cascading failure](https://en.wikipedia.org/wiki/Cascading_failure) और एक [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/) का क्लासिक आकार है।

दर्दनाक सबक यह है कि सब कुछ स्वीकार करने वाला एक अधिभारित सर्वर लगभग किसी को नहीं परोसता, जबकि आधा ट्रैफ़िक जल्दी लौटाने वाला एक दूसरे आधे को अच्छी तरह परोस सकता है।

## संदर्भ और प्रभावी कारक

- **क्षमता सीमित है और बदलती है।** एक तैनाती, एक धीमी निर्भरता, या एक शोरगुल वाला पड़ोसी बिना चेतावनी के क्षमता घटा सकता है, इसलिए पिछली तिमाही में कॉन्फ़िगर एक निश्चित संख्या शायद ही सही है।
- **कतारबद्ध काम बासी हो जाता है।** caller के timeout से आगे एक कतार में प्रतीक्षा करने वाले requests अंततः चलने पर शुद्ध बर्बादी हैं।
- **अस्वीकार करना सस्ता होना चाहिए।** अगर “नहीं” कहना लगभग “हाँ” कहने जितना ख़र्च करता है, तो shedding मदद नहीं करता।
- **सारा काम समान नहीं।** एक checkout एक recommendation widget से अधिक मायने रखता है; एक उपयोगकर्ता-सामने request एक batch reindex से अधिक मायने रखता है।
- **callers अस्वीकृतियों पर प्रतिक्रिया करते हैं।** एक स्पष्ट अस्वीकृति clients को पीछे हटने, failover करने, या घटाने देती है। एक अस्पष्ट timeout अंधे पुनःप्रयासों को आमंत्रित करता है।
- **autoscaling उछालों के लिए बहुत धीमी है।** नई क्षमता मिनट लेती है; अधिभार सेकंडों में आता है।

## समाधान

सर्विस के सामने के दरवाज़े पर, किसी भी महँगे काम से पहले, एक प्रवेश जाँच रखें। हर आने वाले request के लिए, जाँच वर्तमान भार के एक संकेत से परामर्श करती है और प्रवेश देने या अस्वीकार करने का निर्णय लेती है।

उपयोगी भार संकेतों में शामिल हैं:

- **समवर्तिता**: उड़ान में requests की संख्या। [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) से, समवर्तिता बराबर throughput गुणा latency, इसलिए एक समवर्तिता सीमा दोनों को सीमित करती है।
- **कतार प्रतीक्षा समय**: एक worker के उठाने से पहले एक request कितनी देर बैठा। यह सबसे सीधा माप है कि सर्विस बराबर चल रही है या नहीं।
- **संसाधन उपयोग**: CPU, memory, या connection pool अधिग्रहण।
- **शेष समय-सीमा**: अगर caller की समय-सीमा पहले ही गुज़र चुकी है या गुज़रने वाली है, तो काम बेकार है।

प्रतिभागी हैं:

- **प्रवेश नियंत्रक**: सीमाएँ और वर्तमान counters रखता है, और प्रवेश या अस्वीकार निर्णय लेता है।
- **प्राथमिकता वर्गीकारक**: हर request को एक महत्व सौंपता है, route, caller पहचान, या एक header से।
- **सीमित कतार**: एक व्यस्त क्षण में आने वाले requests के लिए एक वैकल्पिक छोटा प्रतीक्षा क्षेत्र, एक अधिकतम लंबाई और एक अधिकतम प्रतीक्षा के साथ।
- **अस्वीकृति response**: एक तेज़, स्पष्ट उत्तर जैसे एक `Retry-After` header के साथ HTTP `503 Service Unavailable`, या gRPC `RESOURCE_EXHAUSTED`।

Load shedding सर्वर के अपने स्वास्थ्य पर आधारित एक सर्वर-पक्ष निर्णय है। यह इसे इसके पड़ोसियों से अलग करता है। [रेट लिमिटिंग](../रेट-लिमिटिंग/) सर्वर कितना स्वस्थ है इसकी परवाह किए बिना एक प्रति-client कोटा लागू करता है। [थ्रॉटलिंग](../थ्रॉटलिंग/) एक सहमत बजट के विरुद्ध संसाधन उपयोग को सीमित या धीमा करता है, अक्सर प्रति tenant। [बैकप्रेशर](../बैकप्रेशर/) काम त्यागने के बजाय producer को धीमा होने के लिए कहता है। एक [सर्किट ब्रेकर](../सर्किट-ब्रेकर/) client-पक्ष दर्पण छवि है: caller एक ऐसी निर्भरता पर भेजना बंद करता है जिसे वह अस्वस्थ मानता है।

## संरचना

```mermaid
flowchart LR
    C[Client] --> A{Admission controller}
    A -->|capacity free| W[Worker]
    A -->|busy, important| Q[Bounded queue]
    Q -->|slot frees in time| W
    Q -->|waited too long| R[503 + Retry-After]
    A -->|busy, sheddable or queue full| R
    W --> S[Response]
```

एक request पहले प्रवेश नियंत्रक तक पहुँचता है। अगर एक slot ख़ाली है, तो वह चलता है। अगर सर्विस व्यस्त है, तो महत्वपूर्ण requests एक सीमित कतार में संक्षेप में प्रतीक्षा कर सकते हैं, जबकि कम-प्राथमिकता requests तुरंत अस्वीकार होते हैं। जो कुछ भी अपनी छूट से अधिक प्रतीक्षा करता है वह देर से चलाए जाने के बजाय अस्वीकार होता है। हर अस्वीकृति सस्ती है: कोई body parsing नहीं, कोई डेटाबेस कॉल नहीं, कोई downstream fan-out नहीं।

## उदाहरण

नीचे का shedder समवर्तिता सीमित करता है, एक अधिकतम प्रतीक्षा के साथ एक छोटी सीमित कतार रखता है, महत्वपूर्ण ट्रैफ़िक के लिए क्षमता का हिस्सा आरक्षित करता है, और सर्विस के व्यस्त होते ही गिराने योग्य ट्रैफ़िक अस्वीकार करता है।

```typescript
export type Priority = "critical" | "default" | "sheddable";

export class OverloadedError extends Error {
  constructor(
    public readonly reason: "queue-full" | "queue-timeout" | "low-priority",
    public readonly retryAfterSeconds: number,
  ) {
    super(`Request shed: ${reason}`);
    this.name = "OverloadedError";
  }
}

export interface LoadShedderOptions {
  maxConcurrent: number;       // requests allowed to run at once
  reservedForCritical: number; // 0..1, share of slots only critical work may use
  maxQueueLength: number;
  maxQueueWaitMs: number;
  onShed?: (priority: Priority, reason: OverloadedError["reason"]) => void;
}

interface Waiter {
  priority: Priority;
  admit: () => void;
  timer: ReturnType<typeof setTimeout>;
}

export class LoadShedder {
  private inFlight = 0;
  private readonly queue: Waiter[] = [];

  constructor(private readonly options: LoadShedderOptions) {}

  get concurrency(): number {
    return this.inFlight;
  }

  async run<T>(priority: Priority, work: () => Promise<T>): Promise<T> {
    await this.admit(priority);
    try {
      return await work();
    } finally {
      this.release();
    }
  }

  private limitFor(priority: Priority): number {
    if (priority === "critical") return this.options.maxConcurrent;
    return Math.floor(this.options.maxConcurrent * (1 - this.options.reservedForCritical));
  }

  private admit(priority: Priority): Promise<void> {
    const queuedAhead =
      priority === "critical" ? this.queue.some((w) => w.priority === "critical") : this.queue.length > 0;

    if (!queuedAhead && this.inFlight < this.limitFor(priority)) {
      this.inFlight++;
      return Promise.resolve();
    }
    if (priority === "sheddable") return this.shed(priority, "low-priority");
    if (this.queue.length >= this.options.maxQueueLength) return this.shed(priority, "queue-full");

    return new Promise<void>((resolve, reject) => {
      const waiter: Waiter = {
        priority,
        admit: resolve,
        timer: setTimeout(() => {
          this.queue.splice(this.queue.indexOf(waiter), 1);
          this.options.onShed?.(priority, "queue-timeout");
          reject(new OverloadedError("queue-timeout", 1));
        }, this.options.maxQueueWaitMs),
      };
      // Critical work goes ahead of everything that is not critical.
      const firstNonCritical = this.queue.findIndex((w) => w.priority !== "critical");
      if (priority === "critical" && firstNonCritical !== -1) this.queue.splice(firstNonCritical, 0, waiter);
      else this.queue.push(waiter);
    });
  }

  private release(): void {
    this.inFlight--;
    const next = this.queue[0];
    if (next && this.inFlight < this.limitFor(next.priority)) {
      this.queue.shift();
      clearTimeout(next.timer);
      this.inFlight++;
      next.admit();
    }
  }

  private shed(priority: Priority, reason: OverloadedError["reason"]): Promise<never> {
    this.options.onShed?.(priority, reason);
    return Promise.reject(new OverloadedError(reason, 1));
  }
}
```

यहाँ यह `node:http` पर बनी एक ऑर्डर सर्विस की रक्षा कर रहा है। प्राथमिकता route से आती है, जाँच body पढ़ने से पहले होती है, और एक अस्वीकृति `Retry-After` के साथ एक तेज़ `503` है।

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const shedder = new LoadShedder({
  maxConcurrent: 200,
  reservedForCritical: 0.2,
  maxQueueLength: 100,
  maxQueueWaitMs: 250,
  onShed: (priority, reason) => metrics.increment("requests_shed_total", { priority, reason }),
});

function classify(req: IncomingMessage): Priority {
  const path = new URL(req.url ?? "/", "http://localhost").pathname;
  if (path.startsWith("/orders") && req.method === "POST") return "critical"; // checkout
  if (path.startsWith("/recommendations")) return "sheddable";
  return "default";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  // Work whose caller has already given up is shed before it costs anything.
  const deadline = Number(req.headers["x-request-deadline"]);
  if (Number.isFinite(deadline) && deadline <= Date.now()) {
    res.writeHead(503, { "retry-after": "1" }).end();
    return;
  }

  try {
    await shedder.run(classify(req), () => handle(req, res));
  } catch (error) {
    if (error instanceof OverloadedError) {
      res.writeHead(503, { "retry-after": String(error.retryAfterSeconds), "content-type": "application/json" });
      res.end(JSON.stringify({ error: "overloaded", reason: error.reason }));
      return;
    }
    res.writeHead(500).end();
  }
});

server.listen(8080);

declare function handle(req: IncomingMessage, res: ServerResponse): Promise<void>;
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

तीन विवरण मायने रखते हैं। कतार प्रतीक्षा छोटी है (250 मिलीसेकंड), caller के timeout से कहीं नीचे, इसलिए प्रतीक्षा करने वाला कुछ भी चलने पर पहले से बासी नहीं। गिराने योग्य ट्रैफ़िक कभी कतार में नहीं लगता। और shed counter प्राथमिकता और कारण से चिह्नित है, इसलिए एक dashboard वह क्षण दिखा सकता है जब सर्विस स्वयं की रक्षा शुरू करती है।

## कब उपयोग करें

- सर्विस ऐसा ट्रैफ़िक प्राप्त करती है जिसे वह नियंत्रित नहीं करती: सार्वजनिक APIs, उपयोगकर्ता-सामने endpoints, साझा आंतरिक प्लेटफ़ॉर्म।
- भार autoscaling के क्षमता जोड़ने से तेज़ उछल सकता है।
- callers के timeouts हैं, इसलिए देर से चलने वाला काम बर्बाद है।
- requests महत्व में भिन्न हैं और आप उन्हें दरवाज़े पर सस्ते में अलग बता सकते हैं।
- आपने भार के तहत latency को असीमित चढ़ते देखा है, या एक सर्विस जो restart होने तक कभी एक उछाल से नहीं उबरी।

## कब उपयोग न करें

- offline या batch उपभोक्ताओं के लिए जो एक टिकाऊ कतार से अपनी गति से काम खींचते हैं। वहाँ कतार पहले से अधिभार सोखती है; इसके बजाय [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) और [बैकप्रेशर](../बैकप्रेशर/) उपयोग करें।
- जब काम सुरक्षित रूप से गिराया नहीं जा सकता और caller पुनःप्रयास नहीं कर सकता, जैसे एक उपकरण से एक अस्वीकृत संदेश जो फिर नहीं भेजेगा। इसके बजाय producer को धीमा करें।
- क्षमता योजना के प्रतिस्थापन के रूप में। पाँच मिनट के उछाल के दौरान shedding स्वस्थ है; हर दोपहर 30 प्रतिशत ट्रैफ़िक गिराने का मतलब है कि आप कम-प्रावधानित हैं।
- जब आपको ग्राहकों के बीच निष्पक्षता लागू करनी है। एक वैश्विक shedder जो भी बुरे क्षण पर आए उसे अस्वीकार करता है; प्रति-tenant [रेट लिमिटिंग](../रेट-लिमिटिंग/) या [थ्रॉटलिंग](../थ्रॉटलिंग/) निष्पक्षता को संबोधित करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| माँग के क्षमता पार करने पर goodput और latency स्थिर रखता है | कुछ requests विफल होते हैं जिन्हें एक बड़ा बेड़ा परोस सकता था |
| धीमे पतन को रोकता है और सर्विस को अपने आप उबरने में मदद करता है | सीमाएँ समायोजित करना कठिन है और कोड और hardware बदलने पर खिसकती हैं |
| callers को पीछे हटने या failover करने का एक स्पष्ट, तेज़ संकेत देता है | `503` पर तुरंत पुनःप्रयास करने वाले clients लाभ को पलट सकते हैं |
| पहले कम-मूल्य काम गिराकर महत्वपूर्ण काम की रक्षा करने देता है | प्राथमिकता योजनाओं को अनुशासन चाहिए, वरना सब कुछ महत्वपूर्ण चिह्नित होता है |
| in-process लागू करना सस्ता; कोई अतिरिक्त infrastructure नहीं | प्रति-instance निर्णय असहमत हो सकते हैं जब भार instances के पार असमान हो |

केंद्रीय तनाव जितने संभव हो उतने requests परोसने और स्वीकृत वालों को अच्छी तरह परोसने के बीच है। एक उदार सीमा अधिक काम स्वीकार करती है लेकिन latency और विफलता दरों को चट्टान के किनारे तक बढ़ने देती है; एक सख़्त सीमा latency समतल रखती है लेकिन ऐसे requests लौटाती है जिन्हें सर्विस संभाल सकती थी। उन संकेतों को प्राथमिकता दें जो वह मापते हैं जिसकी आप परवाह करते हैं, जैसे कतार प्रतीक्षा समय या अवलोकित latency के सापेक्ष समवर्तिता, कच्चे CPU के बजाय, और सीमा को ऐसे load tests से टेस्ट करें जो उससे काफ़ी आगे धकेलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जितना जल्दी और सस्ते में हो सके गिराएँ।** अगर कर सकें तो प्रमाणीकरण से पहले अस्वीकार करें, और निश्चित रूप से बड़ी bodies पढ़ने या निर्भरताओं को कॉल करने से पहले। सर्विस के सामने एक load balancer या proxy और भी जल्दी गिरा सकता है।
- **अनुकूली सीमाओं को प्राथमिकता दें।** स्थिर समवर्तिता सीमाएँ बासी हो जाती हैं। [TCP congestion control](https://en.wikipedia.org/wiki/TCP_congestion_control) से उधार लिए अनुकूली एल्गोरिदम, जैसे Netflix की concurrency-limits library में gradient और AIMD (additive increase, multiplicative decrease) सीमक, अवलोकित latency के आधार पर सीमा बढ़ाते और घटाते हैं।
- **अधिभार के तहत LIFO या CoDel पर विचार करें।** जब एक कतार लंबी हो, तो सबसे पुराना request बासी होने की सबसे अधिक संभावना वाला है। [CoDel](https://en.wikipedia.org/wiki/CoDel) (controlled delay) की शैली में कतार प्रबंधन बहुत देर प्रतीक्षा कर चुके requests गिराता है, जो खड़ी कतार को छोटा रखता है।
- **पुनःप्रयासों को सहयोगी बनाएँ।** `Retry-After` भेजें, और सुनिश्चित करें कि clients [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) और पुनःप्रयास बजट उपयोग करें। Google की SRE पुस्तक सलाह देती है कि ऊँची अस्वीकृति दर देखने पर clients भी स्वयं को throttle करें।
- **समय-सीमाएँ प्रसारित करें।** [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/) के साथ, हर hop बता सकता है कि एक request अभी भी करने लायक़ है या नहीं।
- **health checks को अंधाधुंध न गिराएँ।** अगर भार के तहत liveness probe अस्वीकार होता है, तो एक orchestrator उन instances को restart कर सकता है जो केवल व्यस्त थे, अधिभार को बदतर बनाते हुए। probes को महत्वपूर्ण मानें, और उन्हें सस्ता रखें।
- **इसे टेस्ट करें।** क्षमता के दो या तीन गुना पर load tests चलाएँ और पुष्टि करें कि goodput समतल रहता है और स्वीकृत requests के लिए latency आपके [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) के अंदर रहती है।

## ज्ञात उपयोग

- गूगल की production सर्विसें requests पर महत्व labels और प्रति-task load shedding उपयोग करती हैं, जो SRE पुस्तक के “Handling Overload” अध्याय में वर्णित है।
- अमेज़न सर्विसें उड़ान-में समवर्तिता और कतार समय के आधार पर भार गिराती हैं, जैसा David Yanacek ने Amazon Builders' Library में वर्णित किया।
- नेटफ़्लिक्स का Zuul gateway प्राथमिकता-क्रमित load shedding लागू करता है, और उसकी concurrency-limits library Java सर्विसों के लिए अनुकूली सीमक देती है।
- एनवॉय proxy एक प्रवेश नियंत्रण filter देता है जो हाल की सफलता दरों के आधार पर requests को संभाव्य रूप से अस्वीकार करता है।
- लिनक्स kernel और कई routers buffers भरने से पहले packets गिराने के लिए CoDel जैसा सक्रिय कतार प्रबंधन उपयोग करते हैं।

## संबंधित पैटर्न

- [बैकप्रेशर](../बैकप्रेशर/): producers का काम गिराने के बजाय उन्हें धीमा करता है; बेहतर चुनाव जब producer प्रतीक्षा कर सके।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): सर्वर स्वास्थ्य की परवाह किए बिना लागू प्रति-client कोटे।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): एक बजट के विरुद्ध संसाधन उपयोग सीमित करता है, अक्सर प्रति tenant।
- [सर्किट ब्रेकर](../सर्किट-ब्रेकर/): client-पक्ष समकक्ष जो एक अधिभारित निर्भरता को कॉल करना बंद करता है।
- [ग्रेसफ़ुल डिग्रेडेशन](../ग्रेसफ़ुल-डिग्रेडेशन/): हर request की लागत घटाता है ताकि कम गिराने पड़ें।
- [डेडलाइन प्रोपेगेशन](../डेडलाइन-प्रोपेगेशन/): हर hop को बताता है कि एक request कब बेकार हो गया।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): जब काम स्थगित हो सके तो एक टिकाऊ कतार में उछाल सोखता है।
- [रीट्राई स्टॉर्म](../रीट्राई-स्टॉर्म/): वह anti-pattern जो एक अधिभार को एक outage में बदलता है।

## संदर्भ और आगे पढ़ने के लिए

- David Yanacek, “Using load shedding to avoid overload”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/using-load-shedding-to-avoid-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 21, “Handling Overload”। <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 22, “Addressing Cascading Failures”। <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय 11, “Managing Load”। <https://sre.google/workbook/managing-load/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। Shed Load और Create Back Pressure को स्थिरता पैटर्नों के रूप में शामिल करती है। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Ben Maurer, “Fail at Scale”, *ACM Queue*, खंड 13, अंक 8, 2015। Facebook पर अनुकूली LIFO और controlled-delay कतारबद्धता वर्णित करता है।
- Netflix, concurrency-limits library। <https://github.com/Netflix/concurrency-limits>
- Envoy दस्तावेज़ीकरण, “Admission Control”। <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/admission_control_filter>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9110, “HTTP Semantics”, 2022, खंड 15.6.4, “503 Service Unavailable”। <https://www.rfc-editor.org/rfc/rfc9110.html#name-503-service-unavailable>
