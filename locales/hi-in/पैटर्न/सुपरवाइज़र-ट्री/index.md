---
title: सुपरवाइज़र ट्री
slug: सुपरवाइज़र-ट्री
category: resilience
kind: pattern
summary: प्रक्रियाओं को एक पदानुक्रम में व्यवस्थित करें जहाँ हर supervisor अपने children पर नज़र रखता है, उनके विफल होने पर एक घोषित रणनीति से उन्हें restart करता है, और जब restarts मदद करना बंद करें तो अपने parent तक बढ़ाता है।
aliases:
  - पर्यवेक्षक वृक्ष
  - सुपरवाइज़र ट्री
  - पर्यवेक्षण पदानुक्रम
  - Supervisor Tree
  - Supervision Tree
  - Supervision Hierarchy
tags:
  - fault-tolerance
  - erlang
  - actors
  - process-management
related:
  - लेट-इट-क्रैश
  - वॉचडॉग-टाइमर
  - एक्टर-मॉडल
  - बल्कहेड
  - शेड्यूलर-एजेंट-सुपरवाइज़र
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - फ़ेल-फ़ास्ट
---
# सुपरवाइज़र ट्री

## सारांश

एक पर्यवेक्षक वृक्ष एक प्रोग्राम के चलते हिस्सों को एक पदानुक्रम में व्यवस्थित करता है। workers वास्तविक काम करते हैं; supervisors workers शुरू करने, उनके मरने पर नोटिस करने, और एक घोषित रणनीति के अनुसार उन्हें restart करने के अलावा कुछ नहीं करते। जब एक supervisor एक child को बहुत कम समय में बहुत बार restart करता है, तो वह हार मानता है, अपना उप-वृक्ष बंद करता है, और अपने parent supervisor को तय करने देता है कि आगे क्या करना है।

## अन्य नाम

पर्यवेक्षण वृक्ष (supervision tree), पर्यवेक्षण पदानुक्रम (supervision hierarchy)। Erlang और Elixir कोड में आप अक्सर “the supervision tree” को एक application की पूरी प्रक्रिया संरचना के अर्थ में उपयोग होते देखेंगे।

## उद्देश्य

विफलताओं को सिस्टम के सबसे छोटे हिस्से तक सीमित करें जिसे एक ज्ञात अच्छी स्थिति में reset किया जा सके, उस हिस्से को restart करके स्वचालित रूप से उबरें, और जब स्थानीय पुनर्प्राप्ति काम न करे तो एक नियंत्रित तरीक़े से बढ़ाएँ।

## समस्या

एक ऑर्डर सर्विस की कल्पना करें जो एक दीर्घजीवी Node.js प्रक्रिया के अंदर चलती है। यह एक भुगतान gateway से एक स्थायी connection रखती है, एक worker जो उस connection से cards पर शुल्क लेता है, एक worker जो हर कुछ सेकंड में इन्वेंटरी गिनती sync करता है, और एक worker जो shipping labels छापता है। इनमें से हर एक अपनी स्टेट वाला एक loop है।

एक रात भुगतान gateway connection गिरा देता है। शुल्क worker, जो पुराने connection का एक संदर्भ रखता है, हर iteration पर throw करना शुरू करता है। किसी ने एक वर्ष पहले loop body के चारों ओर एक `try/catch` जोड़ा था, इसलिए worker हर 500 मिलीसेकंड एक त्रुटि log करता है और कभी नहीं उबरता। इस बीच, label printer में एक bug एक अनसंभाला rejection पैदा करता है जो चुपचाप उसका loop समाप्त करता है। प्रक्रिया अभी भी चालू है, health check अभी भी उत्तर देता है, और चार में से दो उप-सिस्टम मृत हैं।

सामान्य सुधार इसे बदतर बनाते हैं। हर कॉल को रक्षात्मक त्रुटि संचालन में लपेटना पुनर्प्राप्ति लॉजिक को बिज़नेस कोड में फैलाता है, और वह लॉजिक शायद ही परीक्षित होता है। किसी भी त्रुटि पर पूरी प्रक्रिया restart करना टूटे वालों के साथ स्वस्थ इन्वेंटरी worker को भी फेंक देता है। आप जो चाहते हैं वह एक संरचना है जो जानती है कि कौन से हिस्से एक-दूसरे पर निर्भर हैं, टूटे हिस्से को restart करती है (और केवल उन हिस्सों को जो उस पर निर्भर हैं), और जब restart स्पष्ट रूप से कुछ ठीक नहीं कर रहा तो कोशिश करना बंद करती है।

## संदर्भ और प्रभावी कारक

- **अधिकांश production दोष क्षणिक हैं।** [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) पर Joe Armstrong के काम ने देखा कि टेस्टिंग से बचने वाले कई bugs timing-निर्भर हैं; विफल component को एक साफ़ स्थिति से restart करना आमतौर पर उन्हें दूर कर देता है।
- **पुनर्प्राप्ति कोड त्रुटि-प्रवण है।** दूषित in-memory स्थिति सुधारने की कोशिश करने वाला कोड लिखना कठिन और टेस्ट करना और कठिन है। स्थिति को फेंककर फिर से शुरू करना सरल है।
- **components एक-दूसरे पर निर्भर हैं।** एक connection उपयोग करने वाले worker को connection के restart होने पर restart होना चाहिए, वरना वह एक बासी संदर्भ रखेगा।
- **restarts हमेशा loop कर सकते हैं।** एक component जो ग़लत config फ़ाइल के कारण startup पर crash होता है हर restart पर फिर crash होगा और logs भरते हुए CPU जलाएगा।
- **कुछ विफलताओं को एक बड़ा reset चाहिए।** अगर एक worker को restart करना मदद नहीं करता, तो उसके चारों ओर के समूह, या पूरे node, को restart करना कर सकता है।
- **बंद करने का क्रम मायने रखता है।** आश्रितों को उन चीज़ों से पहले रुकना चाहिए जिन पर वे निर्भर हैं, और उनके बाद शुरू होना चाहिए।

## समाधान

हर प्रोग्राम को दो प्रकार के components में बाँटें। **Workers** बिज़नेस काम करते हैं और उन्हें विफल होने की अनुमति है। **Supervisors** में कोई बिज़नेस लॉजिक नहीं; वे children की एक निश्चित सूची शुरू करते हैं, उनके बाहर निकलने पर नज़र रखते हैं, और एक के बाहर निकलने पर एक नीति लागू करते हैं। चूँकि एक supervisor स्वयं दूसरे supervisor का एक child है, परिणाम एक वृक्ष है जिसकी पत्तियाँ workers हैं और जिसकी जड़ application है।

हर supervisor घोषित करता है:

- **एक restart रणनीति** जो तय करती है कि एक के विफल होने पर कौन से children restart होते हैं:
  - *one-for-one*: केवल विफल child को restart करो। इसे तब उपयोग करें जब children स्वतंत्र हैं।
  - *one-for-all*: हर child को रोको और restart करो। इसे तब उपयोग करें जब children कसकर जुड़े हैं और केवल साथ में अर्थ रखते हैं।
  - *rest-for-one*: विफल child और उसके बाद शुरू हुए हर child को restart करो। इसे तब उपयोग करें जब बाद के children पहले वालों पर निर्भर हैं, यही कारण है कि child सूची का क्रम मायने रखता है।
- **प्रति child एक restart प्रकार**: *permanent* children हमेशा restart होते हैं, *transient* children केवल एक असामान्य निकास के बाद restart होते हैं, और *temporary* children कभी restart नहीं होते।
- **एक restart तीव्रता**: T की अवधि में अधिकतम N restarts। अगर सीमा पार होती है, तो supervisor अपने सभी children रोकता है और एक त्रुटि के साथ बाहर निकलता है, जिसे उसका अपना parent एक child crash के रूप में देखता है।
- **एक बंद करने का क्रम**: children सूची क्रम में शुरू होते हैं और उल्टे क्रम में रुकते हैं।

प्रतिभागी हैं:

- **Worker**: एक start ऑपरेशन और एक अवलोकनीय निकास वाली एक प्रक्रिया, actor, task, या loop।
- **Supervisor**: child विनिर्देश, रणनीति, और तीव्रता counter रखता है।
- **Child विनिर्देश**: एक child को कैसे शुरू करें, उसकी पहचान, और उसका restart प्रकार।
- **Root supervisor**: वृक्ष का शीर्ष; अगर यह हार मानता है, तो पूरा application बाहर निकलता है और operating system, container orchestrator, या एक [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/) कार्यभार संभालता है।

वृक्ष वह तंत्र है जो [लेट इट क्रैश](../लेट-इट-क्रैश/) को सुरक्षित बनाता है। “क्रैश होने दो” दर्शन है (“workers में रक्षात्मक पुनर्प्राप्ति कोड मत लिखो, इसके बजाय crash करो”); पर्यवेक्षक वृक्ष वह संरचना है जो गारंटी देती है कि एक crash किसी द्वारा नोटिस और संभाला जाए।

## संरचना

```mermaid
graph TD
    Root["order-service (one-for-one)"]
    Pay["payments (rest-for-one)"]
    Ful["fulfillment (one-for-one)"]
    Conn["gateway-connection (permanent)"]
    Charge["charge-worker (permanent)"]
    Inv["inventory-sync (permanent)"]
    Label["label-printer (transient)"]
    Root --> Pay
    Root --> Ful
    Pay --> Conn
    Pay --> Charge
    Ful --> Inv
    Ful --> Label
```

अगर gateway connection मरता है, तो payments supervisor (rest-for-one) connection और फिर उस पर निर्भर शुल्क worker को restart करता है; fulfillment कभी नोटिस नहीं करता। अगर label printer crash होता है, तो केवल वह restart होता है। अगर gateway connection एक मिनट में चार बार crash होता है, तो payments supervisor अपनी तीव्रता पार करता है, अपना उप-वृक्ष रोकता है, और विफल होता है; फिर root पूरे payments उप-वृक्ष को एक बार restart करता है, और अगर वह विफल होता रहता है, तो root स्वयं हार मानता है और प्रक्रिया बाहर निकलती है ताकि प्लेटफ़ॉर्म उसे बदल सके।

## उदाहरण

Node.js में कोई अंतर्निहित supervisors नहीं, लेकिन विचार asynchronous loops में साफ़-सुथरा अनुवादित होता है। हर child एक promise उजागर करता है जो उसके बाहर निकलने पर settle होता है और उसे रोकने का एक तरीक़ा। supervisor निकासों पर अपनी प्रतिक्रियाओं को क्रमबद्ध करता है ताकि दो एक साथ crashes restarts को आपस में न मिला सकें।

```typescript
type RestartType = "permanent" | "transient" | "temporary";
type Strategy = "one-for-one" | "one-for-all" | "rest-for-one";

export interface RunningChild {
  readonly exited: Promise<void>; // resolves on normal exit, rejects on crash
  stop(): Promise<void>;
}

export interface ChildSpec {
  id: string;
  restart: RestartType;
  start(): Promise<RunningChild>;
}

export interface SupervisorOptions {
  name: string;
  strategy: Strategy;
  maxRestarts: number; // restart intensity...
  periodMs: number;    // ...within this window
  children: ChildSpec[];
  log?: (message: string) => void;
  now?: () => number;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, cause: unknown) {
    super(`Supervisor "${supervisor}" exceeded its restart intensity`, { cause });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly running = new Map<string, RunningChild>();
  private restartTimes: number[] = [];
  private shuttingDown = false;
  private reactions: Promise<void> = Promise.resolve();
  private finish: () => void = () => {};
  private fail: (error: Error) => void = () => {};
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(private readonly options: SupervisorOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  /** Lets this supervisor be supervised by another one. */
  asChild(restart: RestartType = "permanent"): ChildSpec {
    return { id: this.options.name, restart, start: () => this.start() };
  }

  async start(): Promise<RunningChild> {
    this.shuttingDown = false;
    this.restartTimes = [];
    const exited = new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = reject;
    });
    for (const spec of this.options.children) await this.startChild(spec);
    return { exited, stop: () => this.shutdown() };
  }

  private async startChild(spec: ChildSpec): Promise<void> {
    const child = await spec.start();
    this.running.set(spec.id, child);
    child.exited.then(
      () => this.enqueue(() => this.onExit(spec, child, false, undefined)),
      (error: unknown) => this.enqueue(() => this.onExit(spec, child, true, error)),
    );
  }

  private enqueue(reaction: () => Promise<void>): void {
    this.reactions = this.reactions.then(reaction);
  }

  private async onExit(spec: ChildSpec, child: RunningChild, crashed: boolean, error: unknown): Promise<void> {
    // Ignore exits we caused ourselves while stopping or restarting children.
    if (this.shuttingDown || this.running.get(spec.id) !== child) return;
    this.running.delete(spec.id);
    this.log(`[${this.options.name}] ${spec.id} ${crashed ? `crashed: ${String(error)}` : "exited"}`);

    const shouldRestart = spec.restart === "permanent" || (spec.restart === "transient" && crashed);
    if (!shouldRestart) return;

    if (!this.withinIntensity()) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, error));
      return;
    }

    const affected = this.affectedBy(spec);
    try {
      for (const s of [...affected].reverse()) await this.stopChild(s.id);
      for (const s of affected) {
        if (s === spec || s.restart !== "temporary") await this.startChild(s);
      }
    } catch (startError) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, startError));
    }
  }

  private withinIntensity(): boolean {
    const now = this.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < this.options.periodMs);
    this.restartTimes.push(now);
    return this.restartTimes.length <= this.options.maxRestarts;
  }

  private affectedBy(failed: ChildSpec): ChildSpec[] {
    const children = this.options.children;
    switch (this.options.strategy) {
      case "one-for-one":
        return [failed];
      case "one-for-all":
        return children;
      case "rest-for-one":
        return children.slice(children.indexOf(failed));
    }
  }

  private async stopChild(id: string): Promise<void> {
    const child = this.running.get(id);
    if (!child) return;
    this.running.delete(id); // delete first so its exit is not treated as a crash
    await child.stop();
  }

  private async stopAll(): Promise<void> {
    this.shuttingDown = true;
    for (const spec of [...this.options.children].reverse()) await this.stopChild(spec.id);
  }

  private async shutdown(): Promise<void> {
    await this.stopAll();
    this.finish();
  }

  private async giveUp(reason: Error): Promise<void> {
    this.log(`[${this.options.name}] giving up: ${reason.message}`);
    await this.stopAll();
    this.fail(reason); // the parent sees this as a crash of this subtree
  }
}
```

Workers सामान्य loops हैं। यह helper एक आवधिक job को एक child में बदलता है; एक uncaught त्रुटि loop समाप्त करती है, `exited` को reject करती है, और supervisor को तय करने देती है कि आगे क्या होगा।

```typescript
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function periodicWorker(
  id: string,
  restart: RestartType,
  intervalMs: number,
  tick: (signal: AbortSignal) => Promise<void>,
): ChildSpec {
  return {
    id,
    restart,
    async start() {
      const controller = new AbortController();
      const exited = (async () => {
        while (!controller.signal.aborted) {
          await tick(controller.signal); // no try/catch: a failure ends the worker
          await pause(intervalMs, controller.signal);
        }
      })();
      return {
        exited,
        async stop() {
          controller.abort();
          await exited.catch(() => {});
        },
      };
    },
  };
}

interface GatewayConnection {
  readonly closed: Promise<void>;
  charge(orderId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}
declare function openGatewayConnection(): Promise<GatewayConnection>;
declare function nextPendingCharge(): Promise<{ orderId: string; amountCents: number } | undefined>;
declare function syncInventoryCounts(signal: AbortSignal): Promise<void>;
declare function printQueuedLabels(signal: AbortSignal): Promise<void>;

let gateway: GatewayConnection | undefined;

const gatewayConnection: ChildSpec = {
  id: "gateway-connection",
  restart: "permanent",
  async start() {
    const connection = await openGatewayConnection();
    gateway = connection;
    return {
      exited: connection.closed.then(() => { throw new Error("gateway connection closed"); }),
      stop: () => connection.close(),
    };
  },
};

const chargeWorker = periodicWorker("charge-worker", "permanent", 500, async () => {
  if (!gateway) throw new Error("no gateway connection");
  const pending = await nextPendingCharge();
  if (pending) await gateway.charge(pending.orderId, pending.amountCents);
});

const payments = new Supervisor({
  name: "payments",
  strategy: "rest-for-one", // charge-worker depends on gateway-connection
  maxRestarts: 3,
  periodMs: 60_000,
  children: [gatewayConnection, chargeWorker],
  log: console.log,
});

const fulfillment = new Supervisor({
  name: "fulfillment",
  strategy: "one-for-one",
  maxRestarts: 5,
  periodMs: 60_000,
  children: [
    periodicWorker("inventory-sync", "permanent", 5_000, syncInventoryCounts),
    periodicWorker("label-printer", "transient", 1_000, printQueuedLabels),
  ],
  log: console.log,
});

const root = new Supervisor({
  name: "order-service",
  strategy: "one-for-one",
  maxRestarts: 2,
  periodMs: 300_000,
  children: [payments.asChild(), fulfillment.asChild()],
  log: console.log,
});

const app = await root.start();
app.exited.then(
  () => process.exit(0),
  (error: unknown) => {
    console.error("root supervisor gave up; exiting so the platform restarts us", error);
    process.exit(1);
  },
);
process.once("SIGTERM", () => void app.stop());
```

ध्यान दें कि workers से क्या ग़ायब है: कोई पुनःप्रयास loops नहीं, कोई फिर से जुड़ने का लॉजिक नहीं, कोई “क्या connection अभी भी वैध है?” जाँच नहीं। शुल्क worker एक स्वस्थ connection मानता है और अगर वह नहीं है तो crash होता है; rest-for-one रणनीति गारंटी देती है कि एक ताज़ा connection मौजूद होने के बाद वह restart हो। root का निकास एक जानबूझकर अंतिम क़दम है: जब स्थानीय पुनर्प्राप्ति विफल हो चुकी है, तो प्रक्रिया समाप्त होती है और अगली परत (systemd, Kubernetes, या एक cloud autoscaling group) उसे restart करती है।

## कब उपयोग करें

- एक लंबी चलने वाली प्रक्रिया कई स्वतंत्र या ढीले रूप से निर्भर गतिविधियाँ होस्ट करती है: उपभोक्ता, pollers, connection धारक, schedulers।
- विफलताएँ ज़्यादातर क्षणिक हैं, इसलिए एक component का एक साफ़ restart आमतौर पर समस्या ठीक करता है।
- आप सस्ती, अलग प्रक्रियाओं या actors (Erlang, Elixir, Akka) वाले प्लेटफ़ॉर्म पर चलते हैं जहाँ पर्यवेक्षण मूल मुहावरा है।
- कुछ components दूसरों पर निर्भर हैं और उन्हें एक साथ, क्रम में, restart होना चाहिए।
- आप चाहते हैं कि पुनर्प्राप्ति नीति `catch` blocks में बिखरी होने के बजाय एक स्थान पर घोषित हो।

## कब उपयोग न करें

- प्रोग्राम एक अल्पकालिक request handler या एक batch job है; caller या scheduler को पूरी चीज़ का पुनःप्रयास करने दें।
- workers परिवर्तनीय in-memory स्टेट साझा करते हैं, इसलिए एक को restart करना दूसरों को एक दूषित दृश्य के साथ छोड़ता है। पहले युग्मन ठीक करें, या समूह को one-for-all मानें।
- विफलताएँ नियतात्मक हैं (ख़राब कॉन्फ़िगरेशन, schema बेमेल)। restart करना बस loop करेगा; इसके बजाय startup पर तेज़ी से विफल हों और alert करें।
- runtime वास्तव में एक crash को अलग नहीं कर सकता। एक अकेली JavaScript प्रक्रिया में, एक worker जो memory लीक करता है या event loop रोकता है सबको गिरा देता है; प्रक्रिया के अंदर पर्यवेक्षण मदद नहीं कर सकता, और आपको प्रक्रिया-स्तर अलगाव या एक [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/) चाहिए।
- एक अकेला बाहरी process manager (systemd, Kubernetes) पहले से वह एक चीज़ restart करता है जो आपकी प्रक्रिया करती है। एक दूसरी परत थोड़ा ही जोड़ती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| पुनर्प्राप्ति लॉजिक एक घोषणात्मक स्थान पर रहता है, बिज़नेस कोड से बाहर | अगर कोई crash logs और restart metrics नहीं देखता तो restarts bugs छिपाते हैं |
| विफलताएँ सबसे छोटे restart योग्य उप-वृक्ष तक सीमित हैं | एक runtime या अनुशासन चाहिए जहाँ crashes अलग और अवलोकनीय हों |
| निर्भरता-सचेत restarts (rest-for-one, one-for-all) बासी संदर्भों से बचते हैं | रणनीतियाँ और तीव्रताएँ चुनने में निर्भरताओं के बारे में वास्तविक विचार लगता है |
| restart तीव्रता अनंत crash loops रोकती है और बढ़ाती है | एक worker में रखी स्टेट restart पर खो जाती है जब तक कहीं और सहेजी न हो |
| बंद करने का क्रम स्पष्ट और पूर्वानुमेय है | गहरे वृक्ष वृद्धि पथ के बारे में तर्क करना कठिन बनाते हैं |

केंद्रीय तनाव स्व-उपचार और दृश्यता के बीच है। एक वृक्ष जो चीज़ों को चुपचाप restart करता है सिस्टम को चालू रखता है, जो मुद्दा है, लेकिन यह एक गंभीर bug को महीनों तक छिपाए भी रख सकता है जबकि एक worker हर दस मिनट crash होता है। हर restart को एक संकेत मानें: प्रति child और प्रति supervisor एक metric जारी करें, बढ़ती restart दरों पर alert करें, और restart तीव्रताओं को इतना कम रखें कि एक वास्तव में टूटा component हमेशा झूलने के बजाय एक दिखाई देने वाली विफलता तक बढ़े।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **children को जानबूझकर क्रमबद्ध करें।** निर्भरताएँ पहले शुरू करें। rest-for-one केवल तभी काम करता है जब सूची क्रम वास्तविक निर्भरताएँ दर्शाए।
- **supervisors को मूर्ख रखें।** बिज़नेस काम करने वाला एक supervisor बिज़नेस कारणों से crash हो सकता है, और फिर कुछ भी उसके children का पर्यवेक्षण नहीं कर रहा।
- **प्रति स्तर तीव्रता समायोजित करें।** निचले स्तर अधिक restarts सह सकते हैं; root को बहुत कम सहना चाहिए। OTP के डिफ़ॉल्ट (पाँच सेकंड में एक restart) जानबूझकर सख़्त हैं।
- **बाहरी निर्भरताओं के लिए backoff जोड़ें।** एक बंद डेटाबेस के विरुद्ध एक connection धारक को तुरंत restart करना बस उस पर हथौड़ा चलाता है। Akka के backoff supervisors और Elixir libraries विलंब जोड़ते हैं; अपने कोड में, नेटवर्क से बात करने वाले children को restart करने से पहले [जिटर के साथ एक्सपोनेंशियल बैकऑफ़](../जिटर-के-साथ-एक्सपोनेंशियल-बैकऑफ़/) के साथ प्रतीक्षा करें।
- **जो बचना चाहिए उसे सहेजें।** कोई भी चीज़ जो एक worker को नहीं खोनी चाहिए एक डेटाबेस, एक टिकाऊ कतार, या supervisor के child विनिर्देश arguments में होती है, worker memory में नहीं।
- **stop को सीमित बनाएँ।** OTP हर child को मारे जाने से पहले एक shutdown timeout घोषित करने देता है। अपने `stop()` कार्यान्वयनों को भी एक [टाइमआउट](../टाइमआउट/) दें, वरना एक अटका child पूरा restart रोकता है।
- **मारकर टेस्ट करें।** ऐसे टेस्ट लिखें जो हर child को crash करें और assert करें कि कौन से भाई-बहन restart हुए। घड़ी inject करें, जैसा उदाहरण करता है, ताकि sleep किए बिना तीव्रता टेस्ट हो।

## ज्ञात उपयोग

- एर्लांग/OTP का `supervisor` व्यवहार, मूल रूप, एक-के-लिए-एक, एक-के-लिए-सभी, शेष-के-लिए-एक, और सरल एक-के-लिए-एक रणनीतियों के साथ, और तीव्रता और अवधि की सेटिंग्स।
- एलिक्सिर के `Supervisor` और `DynamicSupervisor` modules, OTP पर बने।
- अक्का (और Apache Pekko) actor पर्यवेक्षण, जहाँ एक parent actor तय करता है कि एक विफल child फिर शुरू हो, restart हो, या रुके।
- सिस्टमडी unit निर्भरताएँ `Restart=`, `StartLimitBurst=`, और `StartLimitIntervalSec=` के साथ उसी नीति का एक सपाट, operating-system-स्तर संस्करण व्यक्त करती हैं।
- क्यूबरनेटीज़ विफल containers को exponential backoff (`CrashLoopBackOff`) के साथ restart करता है, एक प्रक्रिया वृक्ष के सबसे बाहरी supervisor के रूप में कार्य करते हुए।

## संबंधित पैटर्न

- [लेट इट क्रैश](../लेट-इट-क्रैश/): वह दर्शन जिसे पर्यवेक्षक वृक्ष सुरक्षित बनाते हैं; workers crash होते हैं, supervisors उबारते हैं।
- [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/): बिना crash हुए अटकने वाले components पकड़ता है, जिन्हें निकासों पर नज़र रखने वाला एक supervisor कभी नोटिस नहीं करता।
- [एक्टर मॉडल](../एक्टर-मॉडल/): वह समवर्तिता model जहाँ पर्यवेक्षण पदानुक्रम सबसे स्वाभाविक हैं।
- [बल्कहेड](../बल्कहेड/): संसाधनों को अलग करता है ताकि एक विफलता दूसरों को भूखा न रख सके; उप-वृक्ष bulkheads का एक संरचनात्मक रूप हैं।
- [शेड्यूलर एजेंट सुपरवाइज़र](../शेड्यूलर-एजेंट-सुपरवाइज़र/): एक cloud पैटर्न जो एक वितरित workflow के चरणों का पर्यवेक्षण करता है, दीर्घजीवी प्रक्रियाओं का नहीं।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): वृक्ष की जड़ जीवित और उपयोगी है या नहीं इसका बाहरी दृश्य।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): workers को तेज़ी से और ज़ोर से विफल होना चाहिए ताकि supervisor कार्य कर सके।

## संदर्भ और आगे पढ़ने के लिए

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, PhD थीसिस, Royal Institute of Technology (KTH), Stockholm, 2003। पर्यवेक्षण वृक्षों का आधारभूत विवरण। <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, दूसरा संस्करण, Pragmatic Bookshelf, 2013। <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP दस्तावेज़ीकरण, “Supervisor Behaviour”, OTP Design Principles। <https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP दस्तावेज़ीकरण, `supervisor` module संदर्भ। <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir दस्तावेज़ीकरण, “Supervisor”। <https://hexdocs.pm/elixir/Supervisor.html>
- Akka दस्तावेज़ीकरण, “Fault Tolerance”। <https://doc.akka.io/libraries/akka-core/current/typed/fault-tolerance.html>
- Fred Hebert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, अध्याय “Who Supervises The Supervisors?”। <https://learnyousomeerlang.com/supervisors>
- Fred Hebert, “The Zen of Erlang”, 2016। <https://ferd.ca/the-zen-of-erlang.html>
