---
title: स्टेट वॉच
slug: स्टेट-वॉच
category: distributed-systems
kind: pattern
summary: clients को एक समन्वय सर्वर पर keys में रुचि पंजीकृत करने और एक connection पर बदलाव इवेंट प्राप्त करने दें, एक disconnect के बाद polling के बजाय अंतिम देखे revision से फिर शुरू करते हुए।
aliases:
  - स्टेट वॉच
  - स्थिति निगरानी
  - State Watch
  - Watch
  - Change Notification
  - List-Then-Watch
tags:
  - coordination
  - notifications
  - service-discovery
  - distributed-systems
related:
  - लीज़
  - रेप्लिकेटेड-लॉग
  - वर्ज़न्ड-वैल्यू
  - हार्टबीट
  - चेंज-डेटा-कैप्चर
  - इवेंट-कैरिड-स्टेट-ट्रांसफ़र
  - लीडर-चुनाव
  - सिंगल-सॉकेट-चैनल
---
# स्टेट वॉच

## सारांश

State Watch एक client को एक सर्वर से कहने देता है “इन keys के बदलने पर मुझे सूचित करो”, फिर हर बदलाव को एक खुले connection पर एक इवेंट के रूप में प्राप्त करने देता है। हर इवेंट एक revision संख्या ढोता है, इसलिए disconnect होने वाला client फिर से जुड़ सकता है और ठीक वहीं से फिर शुरू कर सकता है जहाँ उसने छोड़ा। यह एक समन्वय भंडार को poll करने को एक push stream से बदलता है जो सस्ती और तेज़ दोनों है।

## अन्य नाम

निगरानी (watch), बदलाव सूचना (change notification), या सूची-फिर-निगरानी (list-then-watch, पूरे read और उसके बाद एक watch के लिए Kubernetes शब्द)।

## उद्देश्य

कई clients को साझा cluster स्टेट, जैसे सदस्यता, कॉन्फ़िगरेशन, या lock धारकों, का एक अद्यतन दृश्य रखने दें, बदलाव होते ही उन्हें धकेलकर, reconnects के पार बदलाव खोए बिना और सर्वर पर polls से हथौड़ा चलाए बिना।

## समस्या

एक ऑर्डर सर्विस को स्वस्थ इन्वेंटरी सर्विस instances का वर्तमान समूह जानना है। हर इन्वेंटरी instance स्वयं को एक समन्वय भंडार में `/services/inventory/<instance-id>` के तहत पंजीकृत करता है, एक [लीज़](../लीज़/) से जुड़ा ताकि instance के मरने पर प्रविष्टि ग़ायब हो जाए।

पहला संस्करण poll करता है: हर ऑर्डर सर्विस instance हर दो सेकंड पूरा उपसर्ग पढ़ता है। 300 ऑर्डर instances के साथ, भंडार प्रति सेकंड 150 पूरे reads का उत्तर देता है चाहे कुछ बदला हो या नहीं, और ऑर्डर सर्विस फिर भी एक मृत इन्वेंटरी instance के ग़ायब होने के बाद दो सेकंड तक उस पर route करती है। अंतराल छोटा करें और भार बढ़ता है; लंबा करें और बासीपन बढ़ता है। इससे भी बुरा, polls अल्पकालिक स्थितियों को पूरी तरह छोड़ सकते हैं, जैसे दो reads के बीच छोड़ा और फिर से प्राप्त किया एक lock, जो तब मायने रखता है जब एक client हर संक्रमण पर प्रतिक्रिया करना चाहता है।

आप चाहते हैं कि भंडार clients को बताए कि क्या बदला, जैसे ही वह बदले, और आप चाहते हैं कि connections गिरने पर यह सही रहे, जो वे गिरेंगे।

## संदर्भ और प्रभावी कारक

- **reads बदलावों से बहुत अधिक हैं।** सदस्यता और कॉन्फ़िगरेशन शायद ही बदलते हैं लेकिन लगातार पढ़े जाते हैं।
- **बासीपन की लागत है।** एक मृत node पर route करना, या एक पुराने कॉन्फ़िगरेशन पर कार्य करना, त्रुटियाँ पैदा करता है।
- **connections विफल होते हैं।** clients और सर्वर restart होते हैं, load balancers निष्क्रिय connections गिराते हैं, और नेटवर्क विभाजित होते हैं। एक client के disconnected रहते भेजे इवेंट चुपचाप ग़ायब नहीं होने चाहिए।
- **सर्वर memory सीमित है।** सर्वर हर धीमे client के लिए हर पिछला इवेंट हमेशा नहीं रख सकता।
- **clients को एक सुसंगत आरंभिक बिंदु चाहिए।** बदलावों की एक stream उस snapshot के बिना अर्थहीन है जिस पर उसे लागू किया जाए।
- **क्रम मायने रखता है।** एक delete जो उस put से पहले पहुँचता है जिसका वह अनुसरण करता है client को ग़लत स्टेट के साथ छोड़ता है।

## समाधान

watch को एक ऐसे भंडार के ऊपर बनाएँ जिसका हर बदलाव एक एकदिश बढ़ता revision पाता है, जो स्वाभाविक है जब भंडार एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) से बदलाव लागू करता है और [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/) रखता है। फिर:

1. **सूची।** client उन keys की वर्तमान स्टेट पढ़ता है जिनकी उसे परवाह है और उस read का भंडार revision नोट करता है।
2. **Watch।** client उसी key या उपसर्ग पर उस revision प्लस एक से शुरू होने वाला एक watch खोलता है। सर्वर watch को connection के विरुद्ध पंजीकृत करता है।
3. **Stream।** हर बार एक मेल खाती key बदलने पर, सर्वर revision क्रम में एक इवेंट (put या delete, key, मान, revision) भेजता है। client उसे अपने स्थानीय दृश्य पर लागू करता है और revision रिकॉर्ड करता है।
4. **फिर शुरू करें।** अगर connection गिरता है, तो client फिर से जुड़ता है, संभवतः एक दूसरे सर्वर पर, और अपने अंतिम देखे revision प्लस एक से watch करने को कहता है। सर्वर इतिहास से रखे इवेंट फिर से चलाता है।
5. **इतिहास चले जाने पर फिर सूची बनाएँ।** सर्वर एक सीमित इतिहास रखता है और पुराने इवेंट compact करता है। अगर माँगा revision compaction बिंदु से पुराना है, तो सर्वर ऐसा कहता है, और client चरण 1 पर लौटता है।

सर्वर को इवेंट केवल बदलाव के committed (log से लागू) होने के बाद भेजने चाहिए, कभी एक अस्थायी write पर नहीं, वरना clients ऐसे बदलावों पर प्रतिक्रिया करेंगे जो बाद में ग़ायब हो जाते हैं।

प्रतिभागी हैं:

- **Watch registry**: सर्वर पर, key उपसर्गों को सक्रिय पर्यवेक्षकों और उनके connections पर map करती है।
- **इवेंट इतिहास**: छूटे इवेंट फिर से चलाने के लिए उपयोग किए रखे, revision-क्रमित बदलाव; एक सीमा के बाद compact किए।
- **Watch client**: सूची बनाता है, watch करता है, इवेंट को एक स्थानीय cache पर लागू करता है, अंतिम revision ट्रैक करता है, और फिर शुरू करना और फिर सूची बनाना संभालता है।
- **स्थानीय दृश्य**: watch की स्टेट की client-पक्ष कॉपी जिसे application पढ़ता है।

यह एक नेटवर्क के पार फैला [observer pattern](https://en.wikipedia.org/wiki/Observer_pattern) है, नेटवर्क से निपटने के लिए जोड़ी revision संख्याओं के साथ।

## संरचना

```mermaid
sequenceDiagram
    participant O as Order service
    participant S as Coordination store
    participant I as Inventory instance
    O->>S: range("/services/inventory/")
    S-->>O: 3 instances at revision 120
    O->>S: watch(prefix, fromRevision 121)
    I->>S: lease expires, key deleted
    S-->>O: delete inv-2, revision 125
    Note over O,S: connection drops
    O->>S: watch(prefix, fromRevision 126)
    S-->>O: put inv-4, revision 131
    O->>S: watch(prefix, fromRevision 90) after long outage
    S-->>O: compacted, relist required
```

ऑर्डर सर्विस revision 120 पर एक सुसंगत snapshot से शुरू करती है, फिर 121 से watch करती है। जब एक इन्वेंटरी instance का lease समाप्त होता है, तो भंडार उसकी key हटाता है और revision 125 पर delete धकेलता है। एक छोटे disconnect के बाद, client 126 से फिर शुरू करता है और जो छूटा वह प्राप्त करता है। एक लंबे outage के बाद, माँगा revision सर्वर के इतिहास से पुराना है, इसलिए client को फिर से सूची बनानी होगी।

## उदाहरण

भंडार interface etcd के range और watch ऑपरेशनों को दर्शाता है। client एक स्थानीय map रखता है, इवेंट क्रम में लागू करता है, दोहराव अनदेखा करता है, और बताए जाने पर कि उसका revision compact हो चुका है फिर सूची बनाता है।

```typescript
import { setTimeout as sleep } from "node:timers/promises";

export type WatchEvent =
  | { type: "put"; key: string; value: string; revision: number }
  | { type: "delete"; key: string; revision: number };

export class CompactedError extends Error {
  constructor(public readonly compactRevision: number) {
    super(`requested revision is older than compacted revision ${compactRevision}`);
  }
}

export interface CoordinationStore {
  range(prefix: string): Promise<{ entries: Map<string, string>; revision: number }>;
  /** Streams events with revision >= fromRevision until the signal aborts. */
  watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent>;
}

export class WatchedPrefix {
  private view = new Map<string, string>();
  private lastRevision = 0;
  private readonly controller = new AbortController();

  constructor(
    private readonly store: CoordinationStore,
    private readonly prefix: string,
    private readonly onChange: (view: ReadonlyMap<string, string>) => void,
  ) {}

  snapshot(): ReadonlyMap<string, string> {
    return this.view;
  }

  async start(): Promise<void> {
    await this.relist();
    void this.loop();
  }

  stop(): void {
    this.controller.abort();
  }

  private async relist(): Promise<void> {
    const { entries, revision } = await this.store.range(this.prefix);
    this.view = new Map(entries);
    this.lastRevision = revision;
    this.onChange(this.view);
  }

  private async loop(): Promise<void> {
    let backoffMs = 100;
    while (!this.controller.signal.aborted) {
      try {
        const events = this.store.watch(this.prefix, this.lastRevision + 1, this.controller.signal);
        for await (const event of events) {
          this.apply(event);
          backoffMs = 100;
        }
      } catch (error) {
        if (this.controller.signal.aborted) return;
        if (error instanceof CompactedError) {
          await this.relist(); // history is gone: start from a fresh snapshot
          continue;
        }
        await sleep(backoffMs); // connection lost: resume from lastRevision + 1
        backoffMs = Math.min(backoffMs * 2, 5_000);
      }
    }
  }

  private apply(event: WatchEvent): void {
    if (event.revision <= this.lastRevision) return; // duplicate after a resume
    if (event.type === "put") this.view.set(event.key, event.value);
    else this.view.delete(event.key);
    this.lastRevision = event.revision;
    this.onChange(this.view);
  }
}
```

एक in-memory भंडार सर्वर पक्ष दिखाता है: compaction के साथ एक revisioned इतिहास, और पर्यवेक्षक जो पहले इतिहास से और फिर live पोषित होते हैं।

```typescript
type Listener = (event: WatchEvent) => void;

export class InMemoryStore implements CoordinationStore {
  private readonly data = new Map<string, string>();
  private readonly history: WatchEvent[] = [];
  private readonly listeners = new Set<Listener>();
  private revision = 0;
  private compactedThrough = 0;

  put(key: string, value: string): void {
    this.data.set(key, value);
    this.publish({ type: "put", key, value, revision: ++this.revision });
  }

  delete(key: string): void {
    if (this.data.delete(key)) this.publish({ type: "delete", key, revision: ++this.revision });
  }

  compact(throughRevision: number): void {
    this.compactedThrough = throughRevision;
    while (this.history.length && this.history[0].revision <= throughRevision) this.history.shift();
  }

  async range(prefix: string) {
    const entries = new Map([...this.data].filter(([k]) => k.startsWith(prefix)));
    return { entries, revision: this.revision };
  }

  async *watch(prefix: string, fromRevision: number, signal: AbortSignal): AsyncIterable<WatchEvent> {
    if (fromRevision <= this.compactedThrough) throw new CompactedError(this.compactedThrough);
    const queue: WatchEvent[] = this.history.filter((e) => e.revision >= fromRevision);
    let wake: (() => void) | undefined;
    const listener: Listener = (e) => { queue.push(e); wake?.(); };
    this.listeners.add(listener);
    signal.addEventListener("abort", () => wake?.());
    try {
      while (!signal.aborted) {
        const next = queue.shift();
        if (next) {
          if (next.key.startsWith(prefix)) yield next;
          continue;
        }
        await new Promise<void>((resolve) => (wake = resolve));
      }
    } finally {
      this.listeners.delete(listener);
    }
  }

  private publish(event: WatchEvent): void {
    this.history.push(event);
    for (const listener of this.listeners) listener(event);
  }
}

// Usage: an order service tracking inventory instances.
const store = new InMemoryStore();
store.put("/services/inventory/inv-1", "10.0.1.11:8080");
store.put("/services/inventory/inv-2", "10.0.1.12:8080");

const inventory = new WatchedPrefix(store, "/services/inventory/", (view) =>
  console.log("inventory instances:", [...view.values()]),
);
await inventory.start();

store.put("/services/inventory/inv-3", "10.0.1.13:8080");
store.delete("/services/inventory/inv-1"); // its lease expired
store.put("/services/payments/pay-1", "10.0.2.21:8080"); // other prefix: not delivered
await sleep(10);
inventory.stop();
```

application हर request पर `inventory.snapshot()` पढ़ता है; यह कभी नेटवर्क की प्रतीक्षा नहीं करता। वर्तमान रहने की लागत प्रति वास्तविक बदलाव एक इवेंट है, प्रति client प्रति polling अंतराल एक पूरा read नहीं।

## कब उपयोग करें

- कई clients को साझा स्टेट के एक छोटे, धीरे बदलते समूह को ट्रैक करना है: सर्विस सदस्यता, leader पहचान, कॉन्फ़िगरेशन, feature flags, lock धारक।
- clients को बदलावों पर तुरंत प्रतिक्रिया करनी होगी, उदाहरण के लिए एक मृत instance पर route करना बंद करने या एक lock छोड़े जाते ही उसका प्रयास करने के लिए।
- आपका समन्वय भंडार पहले से बदलावों को revisions सौंपता है (etcd, ZooKeeper, Kubernetes API सर्वर, Consul)।
- polling आवश्यक ताज़गी पर या तो बहुत महँगी होगी या अल्पकालिक मध्यवर्ती स्थितियों को छोड़ देगी।
- आप ऐसे controllers बना रहे हैं जो इच्छित और वास्तविक स्टेट का मिलान करते हैं और keys के एक उपसमूह के लिए एक विश्वसनीय बदलाव feed चाहिए।

## कब उपयोग न करें

- स्टेट लगातार बदलती है (प्रति request counters, metrics)। watch streams लगभग हर write को हर पर्यवेक्षक तक ढोएँगी; एक उद्देश्य-निर्मित डेटा pipeline उपयोग करें।
- डेटा बड़ा है या एक समन्वय भंडार के बजाय एक बिज़नेस डेटाबेस का है। दूसरी सर्विस को बिज़नेस बदलाव stream करना [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) या [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/) है।
- कुछ सेकंड का बासीपन ठीक है और clients कम हैं। एक सरल आवधिक read संचालित करने और तर्क करने में आसान है।
- आप हर client से दीर्घजीवी connections वहन नहीं कर सकते (कुछ serverless वातावरण, बिना proxy परत के बहुत बड़े client बेड़े)।
- clients को हर बदलाव का ठीक-एक-बार बिज़नेस संसाधन चाहिए। एक watch आपको बताता है कि स्टेट अभी क्या है; यह एक टिकाऊ work queue नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बदलाव मिलीसेकंडों के भीतर clients तक पहुँचते हैं | हर पर्यवेक्षक एक connection और सर्वर-पक्ष पंजीकरण रखता है |
| भार बदलाव की दर के साथ बढ़ता है, clients गुणा poll दर के साथ नहीं | सीमित इतिहास का मतलब है लंबे समय से disconnected clients को फिर सूची बनानी होगी |
| revisions disconnect के बाद फिर शुरू करना हानिरहित और क्रमित बनाते हैं | client लॉजिक सूक्ष्म है: सूची, watch, dedupe, फिर शुरू, फिर सूची |
| हर committed संक्रमण पकड़ता है, जिसे polling छोड़ सकती है | बदलावों का एक उछाल एक साथ हर पर्यवेक्षक तक फैलता है |
| अल्पकालिक पंजीकरणों के लिए leases के साथ स्वाभाविक रूप से जुड़ता है | अगर सर्वर इवेंट को समेटता है तो clients मध्यवर्ती स्थितियाँ छोड़ सकते हैं |

केंद्रीय तनाव सर्वर memory और client पुनर्प्राप्ति लागत के बीच है। एक लंबा रखा इतिहास clients को फिर सूची बनाए बिना लंबे outages के बाद फिर शुरू करने देता है, लेकिन सर्वर memory और disk में उसका भुगतान करता है। एक छोटा इतिहास सर्वर को हल्का रखता है लेकिन अधिक पूरी फिर-सूचियाँ बलपूर्वक करवाता है, जो ठीक तब सबसे अधिक चोट करती हैं जब एक outage के बाद कई clients एक साथ फिर से जुड़ते हैं। इतिहास को अपनी सामान्य disconnect अवधि के लिए आकार दें और फिर सूची बनाना सस्ता बनाएँ, उदाहरण के लिए बड़ी श्रेणियों को पृष्ठांकित करके।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सूची कभी न छोड़ें।** उसी revision पर शुरू होने वाले snapshot के बिना एक watch अंतराल छोड़ता है। Kubernetes informers और etcd clients दोनों इसी कारण list-then-watch का पालन करते हैं।
- **revision से deduplicate करें।** एक resume के बाद, सर्वर वे इवेंट फिर चला सकता है जिन्हें client पहले लागू कर चुका। अंतिम लागू revision पर या नीचे किसी भी इवेंट को अनदेखा करना client को idempotent बनाता है।
- **compaction को स्पष्ट रूप से संभालें।** etcd एक compacted-revision त्रुटि लौटाता है और Kubernetes API एक “expired” कारण के साथ HTTP 410 Gone लौटाता है; दोनों का मतलब है “अभी फिर सूची बनाओ”।
- **प्रगति सूचनाएँ भेजें।** अगर एक client एक शांत उपसर्ग watch करता है, तो उसका अंतिम revision भंडार के से पीछे गिरता है और जल्द compact हो जाता है। etcd की progress notifications और Kubernetes bookmarks बिना वास्तविक बदलाव के client का revision आगे बढ़ाते हैं।
- **अपने सर्वर के watch अर्थ जानें।** क्लासिक ZooKeeper watches एक-बार के हैं: वे एक बार चलते हैं और फिर से पंजीकृत करने होंगे, इसलिए client बीच के बदलाव छोड़ने से बचने के लिए फिर पढ़ता है। नए ZooKeeper संस्करण स्थायी watches जोड़ते हैं।
- **followers से सावधानी से watch करें।** follower replicas से watches परोसना भार फैलाता है, लेकिन एक पिछड़ता follower इवेंट देर से पहुँचाता है। सुनिश्चित करें कि इवेंट केवल replica के उन्हें लागू करने के बाद पहुँचाए जाएँ।
- **मृत streams का पता लगाएँ।** एक अर्ध-खुला TCP connection जीवित दिख सकता है। watch stream पर एक [हार्टबीट](../हार्टबीट/) या keepalive उपयोग करें और उसके रुकने पर फिर से जुड़ें।
- **reconnects फैलाएँ।** एक सर्वर restart के बाद, हज़ारों पर्यवेक्षक एक साथ फिर से जुड़ते हैं। jittered backoff जोड़ें, जैसा उदाहरण का दोगुना होता विलंब करना शुरू करता है।

## ज्ञात उपयोग

- ईटीसीडी revisions, उपसर्ग watches, compaction त्रुटियों, और प्रगति सूचनाओं के साथ gRPC streams पर एक watch API देता है।
- क्यूबरनेटीज़ API सर्वर `resourceVersion` उपयोग करते हुए हर संसाधन प्रकार पर watch उजागर करता है; client-go informers स्थानीय caches के साथ list-then-watch लागू करते हैं।
- अपाचे ज़ूकीपर znodes पर watches का समर्थन करता है, जिन्हें Hunt और सहयोगी polling के बिना समन्वय recipes बनाने के लिए केंद्रीय बताते हैं।
- गूगल की Chubby clients को फ़ाइल सामग्री बदलावों, lock प्राप्ति, और master failover के लिए इवेंट सूचनाएँ पहुँचाती है।
- हाशीकॉर्प Consul एक index से key की blocking queries का समर्थन करता है, उसी विचार का एक long-polling रूप।

## संबंधित पैटर्न

- [लीज़](../लीज़/): watch किए पंजीकरण आमतौर पर leases से जुड़े होते हैं, इसलिए एक मृत client की key हटाई जाती है और पर्यवेक्षक उसके बारे में सुनते हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): committed, क्रमित बदलावों का सोर्स जिनसे watch इवेंट बनते हैं।
- [वर्ज़न्ड वैल्यू](../वर्ज़न्ड-वैल्यू/): वे revisions संग्रहीत करता है जो फिर शुरू करना और deduplication संभव बनाते हैं।
- [हार्टबीट](../हार्टबीट/): टूटी watch streams और मृत clients का पता लगाता है।
- [लीडर चुनाव](../लीडर-चुनाव/): followers नेतृत्व बदलावों के बारे में जल्दी जानने के लिए leader key watch करते हैं।
- [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/): एक client के लिए watch इवेंट आमतौर पर एक क्रमित connection पर यात्रा करते हैं।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): बिज़नेस डेटाबेस के लिए समान विचार, समन्वय clients के बजाय downstream सिस्टम को पोषित करता है।
- [इवेंट-कैरिड स्टेट ट्रांसफ़र](../इवेंट-कैरिड-स्टेट-ट्रांसफ़र/): सर्विस स्टेट बदलावों को इवेंट के रूप में प्रकाशित करती हैं; State Watch इसके बजाय clients से एक साझा भंडार की सदस्यता लिवाता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, “State Watch”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/state-watch.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free coordination for Internet-scale systems”, USENIX ATC 2010। <https://www.usenix.org/legacy/event/atc10/tech/full_papers/Hunt.pdf>
- Mike Burrows, “The Chubby lock service for loosely-coupled distributed systems”, OSDI 2006। <https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- etcd दस्तावेज़ीकरण, “etcd API” (watch API)। <https://etcd.io/docs/v3.5/learning/api/>
- Kubernetes दस्तावेज़ीकरण, “Kubernetes API Concepts” (बदलावों की कुशल पहचान)। <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- Erich Gamma, Richard Helm, Ralph Johnson, और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994 (Observer पैटर्न)।
- Wikipedia, “Observer pattern”। <https://en.wikipedia.org/wiki/Observer_pattern>
