---
title: हार्टबीट
slug: हार्टबीट
category: distributed-systems
kind: pattern
summary: हर node से अपने साथियों को एक छोटा आवधिक संदेश भिजवाएँ ताकि वे एक जीवित node को एक मृत या अपहुँच node से इस आधार पर अलग बता सकें कि वह कितनी देर चुप रहा है।
aliases:
  - हार्टबीट
  - धड़कन संदेश
  - Heartbeat
  - Keepalive
  - Liveness ping
tags:
  - failure-detection
  - distributed-systems
  - cluster-membership
  - liveness
related:
  - लीज़
  - लीडर-और-फ़ॉलोअर
  - गॉसिप-प्रसार
  - जनरेशन-क्लॉक
  - टाइमआउट
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - वॉचडॉग-टाइमर
  - इमर्जेंट-लीडर
---
# हार्टबीट

## सारांश

एक heartbeat एक छोटा संदेश है जो एक node एक निश्चित अंतराल पर अपने साथियों को भेजता है, “मैं अभी भी यहाँ हूँ” से अधिक कुछ नहीं कहते हुए। हर प्राप्तकर्ता दर्ज करता है कि उसने हर प्रेषक से अंतिम बार कब सुना, और जब एक प्रेषक एक timeout से अधिक चुप रहता है, तो प्राप्तकर्ता उसके विफल होने का संदेह करता है और कार्य करता है: एक नया leader चुनता है, काम फिर से सौंपता है, या node को एक सदस्यता सूची से हटाता है। heartbeats सबसे सरल व्यावहारिक [failure detector](https://en.wikipedia.org/wiki/Failure_detector) हैं और लगभग हर clustered सिस्टम के नीचे बैठते हैं जिसे आप संचालित करेंगे।

## अन्य नाम

Keepalive, जीवितता ping (liveness ping)। TCP में, “keepalive” एक विशिष्ट socket विकल्प का भी नाम है जो निष्क्रिय कनेक्शनों की जाँच करता है; यहाँ का पैटर्न application स्तर पर काम करता है और प्रक्रिया के बारे में कुछ कहता है, केवल कनेक्शन के बारे में नहीं।

## उद्देश्य

एक cluster में हर node को, एक सीमित समय के भीतर, यह जानने दें कि एक साथी ने प्रगति करना बंद कर दिया है, ताकि cluster हमेशा उसकी प्रतीक्षा करने के बजाय विफलता के चारों ओर route कर सके।

## समस्या

एक समन्वयक और बीस workers वाले एक job scheduler की कल्पना करें। समन्वयक हर worker को invoice-rendering jobs का एक batch सौंपता है और परिणामों की अपेक्षा करता है। एक शाम एक worker के host की बिजली चली जाती है। समन्वयक के दृष्टिकोण से कुछ नहीं होता: कोई त्रुटि नहीं, कोई बंद कनेक्शन नहीं, कोई संदेश नहीं। एक crash हुई प्रक्रिया घोषणा नहीं कर सकती कि वह crash हुई है।

समन्वयक jobs के timeout होने की प्रतीक्षा कर सकता था, लेकिन job अवधियाँ सेकंडों से एक घंटे तक भिन्न होती हैं, इसलिए कोई भी job timeout या तो लंबे jobs के लिए बहुत छोटा है या विफलता के लिए बहुत लंबा। इस बीच ग्राहक उन invoices की प्रतीक्षा करते हैं जो कभी नहीं आएँगे, और कोई काम फिर से नहीं सौंपता।

गहरी समस्या यह है कि एक asynchronous नेटवर्क में एक धीमा node और एक मृत node एक जैसे दिखते हैं। संदेशों में मनमाने ढंग से देरी हो सकती है, इसलिए कोई पर्यवेक्षक निश्चित नहीं हो सकता कि एक node विफल हुआ है। आप जो कर सकते हैं वह है तय करना कि जो node “काफ़ी देर” चुप रहा है उसे विफल माना जाना चाहिए, और उस चुप्पी को देखना सस्ता और पता लगाना तेज़ बनाना।

## संदर्भ और प्रभावी कारक

- **crash हुई प्रक्रियाएँ चुप हैं।** पहचान संदेशों की अनुपस्थिति से चालित होनी चाहिए, जिसका मतलब है किसी को संदेशों की अपेक्षा करनी होगी।
- **नेटवर्क packets में देरी और गिराव करते हैं।** एक चूका संदेश कुछ साबित नहीं करता; उनकी एक श्रृंखला सबूत है।
- **तेज़ पहचान और सटीक पहचान अलग खींचती हैं।** एक छोटा timeout crashes को जल्दी नोटिस करता है और स्वस्थ-लेकिन-धीमे nodes को भी मृत घोषित करता है। एक लंबा timeout झूठे alarms से बचता है और काम अटका छोड़ता है।
- **विराम होते हैं।** [Garbage collection](https://en.wikipedia.org/wiki/Garbage_collection_(computer_science)) विराम, virtual machine migrations, और अतिभारित hosts एक स्वस्थ प्रक्रिया को सेकंडों के लिए जमा सकते हैं।
- **heartbeat ट्रैफ़िक अतिरिक्त भार है।** कई nodes के साथ, सब-से-सब heartbeats cluster आकार के वर्ग के साथ बढ़ते हैं।
- **घड़ियाँ असहमत होती हैं।** प्रेषक और प्राप्तकर्ता की wall clocks भटकती हैं, इसलिए प्राप्तकर्ता प्रेषक द्वारा संदेश में रखे timestamps पर भरोसा नहीं कर सकता।

## समाधान

हर node जिसे देखा जाना चाहिए एक प्रेषक चलाता है जो एक निश्चित अंतराल पर एक heartbeat भेजता है। निगरानी करने वाला हर node एक मॉनिटर चलाता है जो हर heartbeat आने का स्थानीय समय दर्ज करता है और आवधिक रूप से जाँचता है कि हर प्रेषक कितनी देर चुप रहा है। अगर चुप्पी एक दहलीज़ से अधिक होती है, तो मॉनिटर उस node के बारे में अपना दृष्टिकोण बदलता है और जिसे भी परवाह है उसे सूचित करता है।

दहलीज़ को अंतराल के एक गुणज के रूप में चुनें: एक आम अंगूठा नियम है कि timeout को कई चूके heartbeats और अपेक्षित नेटवर्क देरी कवर करनी चाहिए, ताकि एक खोया packet failover ट्रिगर न करे। कई सिस्टम दो दहलीज़ें उपयोग करते हैं, एक “संदिग्ध” स्तर जो node को नया काम जाने से रोकता है और एक “मृत” स्तर जो महँगी पुनर्प्राप्ति ट्रिगर करता है।

प्रतिभागी हैं:

- **प्रेषक**: एक timer पर heartbeats भेजता है। एक heartbeat प्रेषक की पहचान और, आमतौर पर, एक incarnation संख्या और sequence संख्या ढोता है ताकि बासी या डुप्लिकेट संदेश अनदेखे किए जा सकें।
- **मॉनिटर**: अपनी एकदिश घड़ी पर मापे अंतिम-देखे समयों की एक तालिका रखता है, उसका एक timer पर मूल्यांकन करता है, और स्थिति बदलाव भेजता है।
- **सदस्यता या पुनर्प्राप्ति लॉजिक**: एक leader चुनकर, partitions फिर से सौंपकर, या routing अपडेट करके स्थिति बदलावों पर प्रतिक्रिया करता है।
- **Transport**: अक्सर एक समर्पित चैनल या मौजूदा ट्रैफ़िक पर सवारी। एक node से कोई भी वास्तविक request जीवन का सबूत गिना जाता है, इसलिए व्यस्त सिस्टम ट्रैफ़िक बहते रहने पर स्पष्ट heartbeats छोड़ सकते हैं।

heartbeats किसी भी दिशा में बह सकते हैं। Raft जैसे [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) सिस्टम में, leader followers को heartbeats भेजता है, और एक follower जो उन्हें सुनना बंद करता है वह एक चुनाव शुरू करता है। worker pools में, workers एक समन्वयक को heartbeats भेजते हैं। बड़े clusters में, nodes [गॉसिप प्रसार](../गॉसिप-प्रसार/) के ज़रिए heartbeat counters का आदान-प्रदान करते हैं ताकि किसी node को हर दूसरे node से संपर्क न करना पड़े।

## संरचना

```mermaid
sequenceDiagram
    participant W as Worker (sender)
    participant C as Coordinator (monitor)
    loop every interval (1 s)
        W->>C: heartbeat {from, incarnation, sequence}
        C->>C: lastSeen[W] = now (monotonic)
    end
    Note over W: worker crashes
    C->>C: silence > 3 s: mark suspect, stop assigning
    C->>C: silence > 10 s: mark dead
    C->>C: reassign the worker's jobs
```

worker हर सेकंड एक heartbeat भेजता है। समन्वयक जीवितता तय करने के लिए कभी worker का timestamp नहीं पढ़ता; यह अपनी घड़ी पर चुप्पी मापता है। बिना heartbeat के तीन सेकंड बाद यह worker को नए jobs देना बंद करता है। दस के बाद यह worker पर हार मानता है और उसके jobs फिर से सौंपता है। अगर worker बाद में फिर दिखता है, तो उसका अगला heartbeat उसे वापस जीवित में ले जाता है, और incarnation संख्या समन्वयक को बताती है कि यह वही प्रक्रिया है या एक restart हुई।

## उदाहरण

उदाहरण job scheduler के लिए एक प्रेषक और एक मॉनिटर बनाता है। मॉनिटर एक injectable घड़ी उपयोग करता है ताकि टेस्ट बिना सोए समय आगे बढ़ा सकें।

```typescript
type NodeId = string;
type Liveness = "alive" | "suspect" | "dead";

interface HeartbeatMessage {
  from: NodeId;
  incarnation: number; // changes every time the process restarts
  sequence: number;    // increases with every heartbeat from one incarnation
}

interface HeartbeatTransport {
  send(to: NodeId, message: HeartbeatMessage): Promise<void>;
}

export class HeartbeatSender {
  private sequence = 0;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly self: NodeId,
    private readonly incarnation: number,
    private readonly coordinator: NodeId,
    private readonly transport: HeartbeatTransport,
    private readonly intervalMs: number,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      const message = { from: this.self, incarnation: this.incarnation, sequence: ++this.sequence };
      // A lost heartbeat is information for the monitor, not an error to retry.
      this.transport.send(this.coordinator, message).catch(() => undefined);
    }, this.intervalMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }
}

interface MonitorOptions {
  suspectAfterMs: number;
  deadAfterMs: number;
  checkEveryMs: number;
  now?: () => number; // must be monotonic
  onChange?: (node: NodeId, from: Liveness, to: Liveness, incarnation: number) => void;
}

interface PeerRecord {
  lastSeen: number;
  incarnation: number;
  sequence: number;
  status: Liveness;
}

export class HeartbeatMonitor {
  private readonly peers = new Map<NodeId, PeerRecord>();
  private readonly now: () => number;
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly options: MonitorOptions) {
    if (options.deadAfterMs <= options.suspectAfterMs) {
      throw new Error("deadAfterMs must be greater than suspectAfterMs");
    }
    this.now = options.now ?? (() => performance.now());
  }

  receive(message: HeartbeatMessage): void {
    const peer = this.peers.get(message.from);
    if (peer) {
      const older =
        message.incarnation < peer.incarnation ||
        (message.incarnation === peer.incarnation && message.sequence <= peer.sequence);
      if (older) return; // delayed or duplicated packet
    }
    const previous = peer?.status ?? "dead";
    this.peers.set(message.from, {
      lastSeen: this.now(),
      incarnation: message.incarnation,
      sequence: message.sequence,
      status: "alive",
    });
    if (previous !== "alive") this.options.onChange?.(message.from, previous, "alive", message.incarnation);
  }

  statusOf(node: NodeId): Liveness {
    return this.peers.get(node)?.status ?? "dead";
  }

  start(): void {
    this.timer = setInterval(() => this.evaluate(), this.options.checkEveryMs);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  evaluate(): void {
    const now = this.now();
    for (const [node, peer] of this.peers) {
      const silence = now - peer.lastSeen;
      const next: Liveness =
        silence >= this.options.deadAfterMs ? "dead"
        : silence >= this.options.suspectAfterMs ? "suspect"
        : "alive";
      if (next !== peer.status) {
        const from = peer.status;
        peer.status = next;
        this.options.onChange?.(node, from, next, peer.incarnation);
      }
    }
  }
}
```

समन्वयक मॉनिटर को अपनी job तालिका से जोड़ता है। संदिग्ध workers को नए jobs मिलना बंद हो जाता है; मृत workers अपने रखे jobs खो देते हैं।

```typescript
interface JobTable {
  jobsHeldBy(worker: NodeId): Promise<string[]>;
  requeue(jobIds: string[], reason: string): Promise<void>;
}

declare const jobs: JobTable;
const assignable = new Set<NodeId>();

const monitor = new HeartbeatMonitor({
  suspectAfterMs: 3_000,
  deadAfterMs: 10_000,
  checkEveryMs: 500,
  onChange: async (worker, from, to, incarnation) => {
    console.info(`worker ${worker} (incarnation ${incarnation}): ${from} -> ${to}`);
    if (to === "alive") assignable.add(worker);
    else assignable.delete(worker);
    if (to === "dead") {
      const held = await jobs.jobsHeldBy(worker);
      await jobs.requeue(held, `worker ${worker} missed heartbeats for 10 s`);
    }
  },
});
monitor.start();

// Called by the RPC layer for every heartbeat that arrives.
export function onHeartbeat(message: HeartbeatMessage): void {
  monitor.receive(message);
}

// On each worker:
// new HeartbeatSender("worker-07", Date.now(), "coordinator", transport, 1_000).start();
```

तीन विवरण मायने रखते हैं। जीवितता समन्वयक पर `performance.now()` से मापी जाती है, इसलिए समय सिंक्रनाइज़ेशन से wall-clock छलाँगें एक विफलता नक़ली नहीं कर सकतीं। incarnation संख्या समन्वयक को एक पिछली प्रक्रिया से एक विलंबित heartbeat अनदेखा करने और यह नोटिस करने देती है कि एक “लौटता” worker वास्तव में एक ताज़ा प्रक्रिया है जिसने अपनी in-memory स्टेट खो दी है। और एक मृत worker से काम फिर से queue करना केवल तभी सुरक्षित है जब worker, अगर आख़िरकार वह जीवित निकले, फिर भी परिणाम commit न कर सके; वह एक [लीज़](../लीज़/) या एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) का काम है, heartbeat का नहीं।

## कब उपयोग करें

- एक cluster को crash हुए या विभाजित nodes को नोटिस करना और बिना इंसान के प्रतिक्रिया करनी होगी: leader failover, partition फिर से आवंटन, job फिर से queue करना।
- followers को जानना है कि उनका leader जीवित है ताकि वे न होने पर एक चुनाव शुरू कर सकें।
- एक समन्वयक लंबे समय तक चलने वाला काम सौंपता है और ग़ायब होने वाले workers से उसे वापस लेना होगा।
- clients एक सर्वर पर sessions या locks रखते हैं, और client के ग़ायब होने पर सर्वर को उन्हें समाप्त करना होगा।
- कनेक्शन ऐसे firewalls या load balancers से गुज़रते हैं जो निष्क्रिय प्रवाह गिराते हैं, और एक आवधिक संदेश पथ खुला रखता है।

## कब उपयोग न करें

- एकल-request बातचीत, जहाँ एक प्रति-request [टाइमआउट](../टाइमआउट/) पहले से वह सब बताता है जो एक heartbeat बताता।
- एक load balancer या orchestrator द्वारा बाहरी health checks; वह [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/) है, साथी-से-साथी जीवितता के बजाय एक सर्विस की तैयारी की pull-आधारित जाँच।
- विशेष स्वामित्व के लिए आपके एकमात्र सुरक्षा तंत्र के रूप में। एक heartbeat आपको बता सकता है कि एक node शायद मृत है; यह एक रुके node को जागने और कार्य करने से नहीं रोक सकता। fencing के साथ एक lease उपयोग करें।
- सब-से-सब heartbeats वाले बहुत बड़े, सपाट clusters। ट्रैफ़िक वर्गीय रूप से बढ़ता है; इसके बजाय gossip या एक पदानुक्रम उपयोग करें।
- उसी प्रक्रिया के अंदर से एक अटकी प्रक्रिया का पता लगाना; एक [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/) बेहतर फ़िट है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| लागू करने और तर्क करने में सरल | एक मृत node को एक धीमे या विभाजित node से अलग नहीं कर सकता |
| सीमित पहचान समय, कॉन्फ़िगरेशन द्वारा सेट | timeouts एक अनुमान हैं; ग़लत अनुमान झूठे failovers या धीमी पुनर्प्राप्ति पैदा करते हैं |
| प्रति संदेश सस्ता, और वास्तविक ट्रैफ़िक उसकी जगह खड़ा हो सकता है | संदेश गिनती cluster आकार के साथ बढ़ती है, सब-से-सब होने पर वर्गीय रूप से |
| leaders, workers, clients, और sessions के लिए समान रूप से काम करता है | एक node heartbeat करने लायक़ जीवित हो सकता है फिर भी वास्तविक काम करने में असमर्थ |
| स्थिति बदलाव एक मूल्यवान परिचालन संकेत हैं | झूठे संदेह से ट्रिगर failover मूल दोष से अधिक नुक़सान कर सकता है |

केंद्रीय तनाव गति बनाम सटीकता है। timeout से आप जो भी मिलीसेकंड घटाते हैं वह पुनर्प्राप्ति तेज़ और झूठे सकारात्मक अधिक बार बनाता है, और एक झूठा सकारात्मक मुफ़्त नहीं: यह चुनाव, डेटा स्थानांतरण, और दोहराया काम ट्रिगर करता है, जो ठीक उस क्षण भार जोड़ते हैं जब सिस्टम पहले से तनाव में है। कई अंतरालों के एक timeout से शुरू करें जो आपके सबसे बुरे देखे विराम से आराम से अधिक हो, मापें कि आप कितनी बार झूठा संदेह देखते हैं, और केवल तब उसे कसें। जहाँ आपको अनुकूली दहलीज़ें चाहिए, एक accrual detector जो हाँ/ना उत्तर के बजाय एक संदेह स्तर देता है एक निश्चित संख्या से बेहतर काम करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्राप्तकर्ता पर एक एकदिश घड़ी से चुप्पी मापें।** कभी प्रेषक के timestamp की प्राप्तकर्ता की wall clock से तुलना न करें।
- **heartbeats को महत्वपूर्ण पथ से दूर रखें।** अगर heartbeats भारी requests के साथ एक single-threaded queue साझा करते हैं, तो एक व्यस्त लेकिन स्वस्थ node मृत दिखता है। कुछ सिस्टम उन्हें एक समर्पित कनेक्शन या प्राथमिकता देते हैं।
- **heartbeat को वास्तविक स्वास्थ्य दर्शाने दें** जब वह मायने रखे: एक heartbeat thread जो मुख्य event loop के अटके रहते चलता है, झूठ रिपोर्ट करता है। उसी loop से भेजना जो काम करता है अक्सर अधिक ईमानदार है।
- **दो दहलीज़ें उपयोग करें।** “संदिग्ध” पर कार्य करना सस्ता है (नया काम भेजना बंद करें); “मृत” महँगी पुनर्प्राप्ति ट्रिगर करता है।
- **Phi accrual पहचान**, Hayashibara और सहयोगियों से, आगमन-अंतराल समयों के वितरण का मॉडल बनाती है और एक संदेह स्तर देती है। Apache Cassandra और Akka इसके रूप उपयोग करते हैं।
- **gossip या पदानुक्रम से scale करें।** SWIM-शैली protocols हर दौर में कुछ यादृच्छिक साथियों की जाँच करते हैं और gossip से सदस्यता बदलाव फैलाते हैं, प्रति-node भार स्थिर रखते हुए।
- **एक injectable घड़ी और एक हानिपूर्ण नक़ली transport से टेस्ट करें।** हर तीसरा संदेश गिराएँ, jitter जोड़ें, और जाँचें कि किसी को मृत घोषित नहीं किया जाता।
- **पहचान ढोएँ।** एक incarnation या [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) मान शामिल करना एक restart हुए node को उससे अलग करता है जो बस चुप था।

## ज्ञात उपयोग

- Raft leaders heartbeats के रूप में ख़ाली `AppendEntries` संदेश भेजते हैं; जो followers एक यादृच्छिक election timeout के भीतर कुछ नहीं सुनते वे एक चुनाव शुरू करते हैं। etcd और Consul Raft पर बने हैं।
- अपाचे ज़ूकीपर clients sessions जीवित रखने के लिए pings भेजते हैं; जब एक session timeout होता है, तो उसके ephemeral nodes हटा दिए जाते हैं।
- क्यूबरनेटीज़ nodes heartbeats के रूप में `kube-node-lease` namespace में `Lease` objects नवीनीकृत करते हैं, और node controller नवीनीकरण बंद करने वाले nodes को not ready चिह्नित करता है।
- अपाचे काफ़्का उपभोक्ता group समन्वयक को heartbeats भेजते हैं, जो एक उपभोक्ता के रुकने पर partitions को फिर से संतुलित करता है।
- अपाचे कैसेंड्रा gossip के ज़रिए heartbeat स्टेट का आदान-प्रदान करता है और एक phi accrual failure detector लागू करता है।
- अपाचे हडूप HDFS DataNodes NameNode को heartbeats भेजते हैं, जो उन DataNodes से blocks की फिर से प्रतिकृति बनाता है जिन्हें वह मृत मानता है।

## संबंधित पैटर्न

- [लीज़](../लीज़/): heartbeat-जैसे संदेशों से नवीनीकृत एक समय-सीमित अनुदान; lease, न कि heartbeat, स्वामित्व को सुरक्षित बनाती है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): leader के heartbeats followers को बताते हैं कि कब एक चुनाव शुरू करना है।
- [गॉसिप प्रसार](../गॉसिप-प्रसार/): सब-से-सब ट्रैफ़िक के बिना बड़े clusters में heartbeat counters फैलाता है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): heartbeats और नेतृत्व को एक epoch से टैग करता है ताकि बासी leaders और restart हुए nodes पहचाने जा सकें।
- [इमर्जेंट लीडर](../इमर्जेंट-लीडर/): सबसे पुराने जीवित node को leader चुनने के लिए heartbeat-आधारित सदस्यता पर निर्भर है।
- [टाइमआउट](../टाइमआउट/): प्रति-request समकक्ष; एक heartbeat timeout एक कॉल के बजाय चुप्पी पर एक timeout है।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): साथी जीवितता संदेशों के बजाय बाहरी, pull-आधारित health checks।
- [वॉचडॉग टाइमर](../वॉचडॉग-टाइमर/): एक लटकी प्रक्रिया का स्थानीय रूप से पता लगाता है; heartbeats दूसरे nodes से उसका पता लगाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “Heartbeat”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Heartbeat”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/heartbeat.html>
- Tushar Deepak Chandra और Sam Toueg, “Unreliable Failure Detectors for Reliable Distributed Systems”, *Journal of the ACM* 43(2), 1996।
- Naohiro Hayashibara, Xavier Défago, Rami Yared, और Takuya Katayama, “The φ Accrual Failure Detector”, Proceedings of the 23rd IEEE Symposium on Reliable Distributed Systems (SRDS), 2004।
- Abhinandan Das, Indranil Gupta, और Ashish Motivala, “SWIM: Scalable Weakly-consistent Infection-style Process Group Membership Protocol”, Proceedings of the International Conference on Dependable Systems and Networks (DSN), 2002।
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 8, “The Trouble with Distributed Systems”। <https://dataintensive.net/>
- Kubernetes दस्तावेज़ीकरण, “Leases”। <https://kubernetes.io/docs/concepts/architecture/leases/>
- Wikipedia, “Heartbeat (computing)”। <https://en.wikipedia.org/wiki/Heartbeat_(computing)>
