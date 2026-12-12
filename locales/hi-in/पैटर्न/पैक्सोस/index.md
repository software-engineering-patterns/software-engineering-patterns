---
title: पैक्सोस
slug: पैक्सोस
category: distributed-systems
kind: pattern
summary: सर्वरों के एक समूह को crashes और खोए संदेशों के बावजूद एक अकेले मान पर सहमत होने दें, लगातार बढ़ती ballot संख्याओं के तहत दो quorum-आधारित चरण, prepare और accept, चलाकर।
aliases:
  - पैक्सोस
  - Paxos
  - Single-Decree Paxos
  - Synod Algorithm
tags:
  - distributed-systems
  - consensus
  - fault-tolerance
  - quorum
related:
  - रेप्लिकेटेड-लॉग
  - कोरम
  - जनरेशन-क्लॉक
  - लीडर-चुनाव
  - टू-फ़ेज़-कमिट
  - लीज़
  - फ़ेंसिंग-टोकन
  - डिस्ट्रिब्यूटेड-लॉक
---
# पैक्सोस

## सारांश

Paxos एक [consensus](https://en.wikipedia.org/wiki/Consensus_(computer_science)) एल्गोरिदम है: यह सर्वरों के एक समूह को ठीक एक मान चुनने देता है भले ही उनमें से कुछ crash हों, संदेश खोएँ या विलंबित हों, और कई सर्वर एक साथ अलग मान प्रस्तावित करें। एक प्रस्तावक पहले स्वीकारकर्ताओं के एक बहुमत के साथ एक संख्यांकित ballot आरक्षित करता है (prepare), कोई भी ऐसा मान सीखता है जिसे वे पहले स्वीकार कर चुके हों, और फिर एक बहुमत से उस ballot के तहत एक मान स्वीकार करने को कहता है (accept)। एक बार एक बहुमत स्वीकार कर ले, तो मान हमेशा के लिए चुना जाता है।

## अन्य नाम

एकल-निर्णय पैक्सोस (single-decree Paxos), सिनॉड एल्गोरिदम (“The Part-Time Parliament” में केंद्रीय protocol के लिए Lamport का नाम)। एक स्थिर leader के साथ, log के हर slot के लिए इसे दोहराना Multi-Paxos कहलाता है।

## उद्देश्य

अविश्वसनीय सर्वरों के एक समूह के बीच एक मान पर सहमति तक पहुँचें, ताकि एक बार एक बहुमत के स्वीकार करने के बाद चुना मान कभी खोए या बदले नहीं, और ताकि समूह तब तक निर्णय ले सके जब तक एक बहुमत चालू हो और एक-दूसरे से बात कर सके।

## समस्या

आपका billing प्लेटफ़ॉर्म एक रात्रि billing job चलाता है, और तीन scheduler सर्वर उसे launch कर सकते हैं। हर रात के run का ठीक एक worker मालिक होना चाहिए: दो मालिक ग्राहकों से दो बार शुल्क लेंगे, और कोई मालिक नहीं किसी से शुल्क नहीं लेगा। schedulers को “2026-12-11 के run का मालिक worker-b है” पर सहमत होना होगा, और हर scheduler को, निर्णय के दौरान सोए हुए एक सहित, बाद में वही उत्तर सीखना होगा।

सरल योजनाएँ टूटती हैं। “सबसे कम सर्वर ID तय करता है” तब विफल होता है जब वह सर्वर बंद हो। “पहला संदेश जीतता है” इसलिए विफल होता है कि अलग सर्वर संदेशों को अलग क्रम में देखते हैं। हर सर्वर से वोट माँगना और सर्वसम्मति आवश्यक करना तब विफल होता है जब कोई एक सर्वर अपहुँच हो। बहुमत मतदान सही सहज बोध है, लेकिन एक भोला बहुमत वोट फिर भी विभाजित हो सकता है जब दो प्रस्तावक एक साथ चलें और हर एक अतिव्याप्त सर्वरों से वोट इकट्ठा करे जो फिर अपना मन बदलें।

आपको एक ऐसा protocol चाहिए जिसमें प्रतिस्पर्धी प्रस्ताव दोनों न जीत सकें, एक निर्णय किसी भी अल्पमत के crash से बचे, और देर से आने वाले मौजूदा निर्णय को ओवरराइट करने के बजाय अपनाने को मजबूर हों।

## संदर्भ और प्रभावी कारक

- **सर्वर crash और restart होते हैं।** हर एक को restarts के पार अपने वादे याद रखने होंगे, वरना उसे स्वयं का खंडन करने के लिए छला जा सकता है।
- **संदेश खोते, विलंबित, दोहराए, और पुनर्क्रमित होते हैं।** protocol सुरक्षा के लिए समय पर निर्भर नहीं कर सकता।
- **कई प्रस्तावक समवर्ती रूप से कार्य कर सकते हैं।** leader election स्वयं एक सहमति समस्या है, इसलिए आप एक अकेला प्रस्तावक नहीं मान सकते।
- **सुरक्षा का कभी उल्लंघन नहीं होना चाहिए।** दो मान चुनना, एक बार भी, अस्वीकार्य है।
- **जीवंतता विलंबित हो सकती है।** [FLP impossibility result](https://en.wikipedia.org/wiki/Consensus_(computer_science)) साबित करता है कि कोई निर्धारक एल्गोरिदम एक पूरी तरह asynchronous सिस्टम में एक भी crash के साथ समाप्ति की गारंटी नहीं दे सकता, इसलिए आप स्वीकार करते हैं कि प्रतिस्पर्धा के तहत प्रगति रुक सकती है और उसे बहाल करने के लिए timeouts और backoff उपयोग करते हैं।
- **बहुमत अतिव्याप्त होते हैं।** एक ही समूह के कोई भी दो बहुमत कम से कम एक सदस्य साझा करते हैं, जो वह गुण है जिसका Paxos उपयोग करता है।

## समाधान

Paxos की तीन भूमिकाएँ हैं, जो व्यवहार में हर सर्वर एक साथ निभाता है: **प्रस्तावक** मान सुझाते हैं, **स्वीकारकर्ता** वोट देते हैं, और **शिक्षार्थी** पता लगाते हैं कि क्या चुना गया। हर प्रस्ताव एक **ballot संख्या** ढोता है जो अद्वितीय और पूर्ण रूप से क्रमित है, आमतौर पर (दौर, प्रस्तावक ID) की एक जोड़ी। एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) वही विचार है।

**चरण 1, prepare।** एक प्रस्तावक अपने देखे किसी भी ballot से ऊँचा ballot चुनता है और स्वीकारकर्ताओं को `prepare(b)` भेजता है। एक स्वीकारकर्ता जिसने एक ऊँचे ballot का वादा नहीं किया, `b` से नीचे कुछ भी स्वीकार न करने का वादा करता है, उस वादे को टिकाऊ रूप से रिकॉर्ड करता है, और पहले से स्वीकृत सबसे ऊँचे-ballot मान के साथ उत्तर देता है, अगर कोई हो।

**चरण 2, accept।** अगर एक बहुमत ने वादा किया, तो प्रस्तावक अपना मान चुनता है: अगर किसी उत्तर में एक स्वीकृत मान था, तो उसे उनमें से सबसे ऊँचे ballot वाला मान उपयोग करना होगा; केवल अगर किसी में नहीं था तो वह अपना उपयोग कर सकता है। वह `accept(b, value)` भेजता है। एक स्वीकारकर्ता स्वीकार करता है जब तक उसने तब से एक ऊँचे ballot का वादा न किया हो, स्वीकृति को टिकाऊ रूप से रिकॉर्ड करता है, और उत्तर देता है।

**चुना गया।** एक बार एक बहुमत ने एक ही ballot स्वीकार कर लिया, तो मान चुना जाता है। शिक्षार्थी इसे एक बहुमत से सुनकर, या प्रस्तावक द्वारा बताए जाकर, खोजते हैं।

यह क्यों काम करता है? मान लीजिए मान `v` ballot 5 पर एक बहुमत द्वारा चुना गया। एक ऊँचे ballot वाले किसी भी प्रस्तावक को एक बहुमत से वादे लेने होंगे, और वह बहुमत उस से अतिव्याप्त होता है जिसने `v` स्वीकार किया। इसलिए कम से कम एक वादा `v` रिपोर्ट करता है, और Lamport का प्रमाण दिखाता है कि रिपोर्ट किया सबसे ऊँचे-ballot मान हमेशा `v` है, जो नए प्रस्तावक को फिर से `v` प्रस्तावित करने को मजबूर करता है। प्रतिस्पर्धी प्रस्तावक एक-दूसरे से पुनःप्रयास करवा सकते हैं, लेकिन वे समूह से दो मान नहीं चुनवा सकते।

प्रतिभागी हैं:

- **प्रस्तावक**: दो चरण चलाता है और ऊँचे ballots के साथ पुनःप्रयास करता है।
- **स्वीकारकर्ता**: सबसे ऊँचा वादा किया ballot और अंतिम स्वीकृत (ballot, मान), टिकाऊ रूप से संग्रहीत करता है।
- **शिक्षार्थी**: स्वीकृतियों के एक बहुमत से चुना मान निर्धारित करता है।
- **[कोरम](../कोरम/)**: स्वीकारकर्ताओं का कोई भी बहुमत; Flexible Paxos दिखाता है कि केवल चरण 1 और चरण 2 quorums को प्रतिच्छेद करने की ज़रूरत है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Proposer (sched-1)
    participant A1 as Acceptor 1
    participant A2 as Acceptor 2
    participant A3 as Acceptor 3
    P->>A1: prepare(ballot 3.sched-1)
    P->>A2: prepare(ballot 3.sched-1)
    P->>A3: prepare(ballot 3.sched-1)
    A1-->>P: promise, accepted none
    A2-->>P: promise, accepted (2.sched-2, worker-b)
    Note over A3: crashed
    Note over P: majority promised; must propose worker-b
    P->>A1: accept(3.sched-1, worker-b)
    P->>A2: accept(3.sched-1, worker-b)
    A1-->>P: accepted
    A2-->>P: accepted
    Note over P: chosen = worker-b
```

Sched-1 worker-a चाहता था, लेकिन स्वीकारकर्ता 2 रिपोर्ट करता है कि sched-2 के एक पहले के ballot ने worker-b को कहीं पहले ही स्वीकृत करवा लिया। Sched-1 नहीं जानता कि worker-b चुना गया या नहीं, इसलिए वह सुरक्षित खेलता है और worker-b प्रस्तावित करता है। स्वीकारकर्ता 3 का crash मायने नहीं रखता, क्योंकि तीन में से दो एक बहुमत है।

## उदाहरण

उदाहरण एक billing run का मालिक चुनने के लिए single-decree Paxos लागू करता है। स्वीकारकर्ता उत्तर देने से पहले अपनी स्टेट स्थायी करते हैं; transport अमूर्त है ताकि वह production में HTTP या gRPC और टेस्ट में in-memory हो सके।

```typescript
interface Ballot { round: number; proposerId: string }

const compareBallots = (a: Ballot, b: Ballot): number =>
  a.round - b.round || a.proposerId.localeCompare(b.proposerId);

interface Accepted<V> { ballot: Ballot; value: V }

type PrepareReply<V> =
  | { ok: true; accepted?: Accepted<V> }
  | { ok: false; promised: Ballot };

type AcceptReply = { ok: true } | { ok: false; promised: Ballot };

interface AcceptorState<V> { promised?: Ballot; accepted?: Accepted<V> }

interface DurableStore<V> {
  load(): Promise<AcceptorState<V>>;
  save(state: AcceptorState<V>): Promise<void>; // must fsync before resolving
}

export class Acceptor<V> {
  private state: AcceptorState<V> = {};
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private readonly store: DurableStore<V>) {}

  async init(): Promise<void> {
    this.state = await this.store.load();
  }

  prepare(ballot: Ballot): Promise<PrepareReply<V>> {
    return this.serialized(async () => {
      const { promised, accepted } = this.state;
      if (promised && compareBallots(ballot, promised) <= 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted };
      await this.store.save(this.state); // a promise forgotten after a crash breaks safety
      return { ok: true, accepted };
    });
  }

  accept(ballot: Ballot, value: V): Promise<AcceptReply> {
    return this.serialized(async () => {
      const { promised } = this.state;
      if (promised && compareBallots(ballot, promised) < 0) return { ok: false, promised };
      this.state = { promised: ballot, accepted: { ballot, value } };
      await this.store.save(this.state);
      return { ok: true };
    });
  }

  // One request at a time, so a save cannot interleave with another check.
  private serialized<T>(work: () => Promise<T>): Promise<T> {
    const result = this.queue.then(work);
    this.queue = result.catch(() => undefined);
    return result;
  }
}

export interface AcceptorClient<V> {
  prepare(ballot: Ballot): Promise<PrepareReply<V>>;
  accept(ballot: Ballot, value: V): Promise<AcceptReply>;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export class Proposer<V> {
  private round = 0;

  constructor(
    private readonly id: string,
    private readonly acceptors: AcceptorClient<V>[],
    private readonly maxAttempts = 10,
  ) {}

  private get majority(): number {
    return Math.floor(this.acceptors.length / 2) + 1;
  }

  async propose(myValue: V): Promise<V> {
    for (let attempt = 0; attempt < this.maxAttempts; attempt++) {
      const ballot: Ballot = { round: ++this.round, proposerId: this.id };

      const promises = await this.ask((a) => a.prepare(ballot));
      const granted = promises.filter((r) => r.ok);
      if (granted.length >= this.majority) {
        // Adopt the highest-ballot value any acceptor has already accepted.
        const prior = granted
          .flatMap((r) => (r.ok && r.accepted ? [r.accepted] : []))
          .sort((x, y) => compareBallots(y.ballot, x.ballot))[0];
        const value = prior ? prior.value : myValue;

        const acks = await this.ask((a) => a.accept(ballot, value));
        if (acks.filter((r) => r.ok).length >= this.majority) return value;
        this.observe(acks);
      } else {
        this.observe(promises);
      }
      await sleep(20 + Math.random() * 100 * (attempt + 1)); // randomized backoff breaks duels
    }
    throw new Error(`no value chosen after ${this.maxAttempts} attempts`);
  }

  private async ask<R>(call: (a: AcceptorClient<V>) => Promise<R>): Promise<R[]> {
    const settled = await Promise.allSettled(this.acceptors.map(call));
    return settled.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
  }

  private observe(replies: ({ ok: true } | { ok: false; promised: Ballot })[]): void {
    for (const r of replies) if (!r.ok) this.round = Math.max(this.round, r.promised.round);
  }
}
```

दो schedulers एक ही billing run सौंपने की दौड़ लगाते हैं, हर एक एक अलग worker को प्राथमिकता देते हुए। जो भी समाप्त हो, दोनों एक ही मालिक सीखते हैं:

```typescript
interface RunOwner { runDate: string; workerId: string }

const memoryStore = <V>(): DurableStore<V> => {
  let saved: AcceptorState<V> = {};
  return { load: async () => saved, save: async (s) => { saved = structuredClone(s); } };
};

const acceptors = await Promise.all(
  [1, 2, 3].map(async () => {
    const a = new Acceptor<RunOwner>(memoryStore<RunOwner>());
    await a.init();
    return a;
  }),
);

const sched1 = new Proposer<RunOwner>("sched-1", acceptors);
const sched2 = new Proposer<RunOwner>("sched-2", acceptors);

const [seen1, seen2] = await Promise.all([
  sched1.propose({ runDate: "2026-12-11", workerId: "worker-a" }),
  sched2.propose({ runDate: "2026-12-11", workerId: "worker-b" }),
]);
console.log(seen1.workerId === seen2.workerId); // always true
```

एक वास्तविक तैनाती में आप स्वीकारकर्ता स्टेट को run तारीख़ से key करेंगे (प्रति निर्णय एक Paxos instance), हर दूरस्थ कॉल में एक [टाइमआउट](../टाइमआउट/) जोड़ेंगे, और विजेता से billing सिस्टम छूते समय ballot को एक [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/) के रूप में उपयोग करवाएँगे।

## कब उपयोग करें

- सर्वरों के एक समूह को एक ऐसे तथ्य पर सहमत होना होगा जिसे पूर्ववत नहीं किया जा सकता: एक leader, एक lock मालिक, एक कॉन्फ़िगरेशन वर्ज़न, एक log में अगली प्रविष्टि।
- सुरक्षा मनमाने संदेश विलंबों और सर्वर crashes के तहत टिकनी चाहिए, और आप कम से कम तीन स्वीकारकर्ता चला सकते हैं।
- आप एक समन्वय सर्विस, एक metadata भंडार, या एक प्रतिकृत डेटाबेस बना रहे हैं, जहाँ Multi-Paxos या एक संबंधी log को क्रमबद्ध करता है।
- आपको replicas के पार एक अकेली key पर compare-and-set अर्थ चाहिए, जैसे lightweight transactions में।

## कब उपयोग न करें

- एक मौजूदा समन्वय सर्विस (etcd, ZooKeeper, Consul) या सशर्त writes वाला एक डेटाबेस पहले से आपको ज़रूरी सहमति देता है। सहमति लागू करने के बजाय उसे उपयोग करें।
- आपको एक मान के बजाय एक पूरा क्रमित log चाहिए। Raft या Multi-Paxos पर बना एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) उपयोग करें; प्रति प्रविष्टि स्वतंत्र single-decree instances चलाना धीमा है।
- हर प्रतिभागी को एक बदलाव पर सहमत होना होगा, जैसे डेटाबेस के पार एक ट्रांज़ैक्शन commit करते समय। वह atomic commit है, [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) का काम; Paxos को केवल एक बहुमत चाहिए और एक असहमत प्रतिभागी को मतों से हराने देगा।
- nodes झूठ बोल सकते हैं या समझौता किए जा सकते हैं। Paxos crashes सहता है, [Byzantine faults](https://en.wikipedia.org/wiki/Byzantine_fault) नहीं; आपको एक Byzantine दोष सहिष्णु protocol चाहिए।
- अंतिम सहमति काफ़ी अच्छी है। [गॉसिप प्रसार](../गॉसिप-प्रसार/) या एक CRDT कहीं सस्ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| crashes, हानि, विलंब, और पुनर्क्रमण के तहत सुरक्षित सिद्ध | समझना कठिन और सूक्ष्म रूप से ग़लत लागू करना आसान |
| स्वीकारकर्ताओं के किसी भी अल्पमत की विफलता सहता है | अपने मूल रूप में प्रति निर्णय दो round trips |
| सुरक्षा के लिए किसी निश्चित leader की ज़रूरत नहीं | द्वंद्वरत प्रस्तावक backoff या एक leader के बिना प्रगति अनिश्चित काल तक विलंबित कर सकते हैं |
| logs (Multi-Paxos), लचीले quorums, और तेज़ पथों तक सामान्यीकृत होता है | पेपर log प्रबंधन, सदस्यता बदलाव, और snapshots कार्यान्वयनकर्ता पर छोड़ता है |
| व्यापक रूप से तैनात production सिस्टम का आधार | हर स्वीकारकर्ता write टिकाऊ होना चाहिए, disk latency जोड़ते हुए |

केंद्रीय तनाव सुरक्षा और जीवंतता के बीच है। Paxos कभी सुरक्षा से समझौता नहीं करता: संदेश चाहे कैसे भी विलंबित हों, दो मान कभी नहीं चुने जाते। क़ीमत यह है कि जब तक प्रस्तावक एक-दूसरे को पहले से रोकते रहें, यह समाप्त होने का वादा नहीं कर सकता। व्यावहारिक सिस्टम एक विशिष्ट प्रस्तावक (एक [लीज़](../लीज़/) रखने वाला leader) चुनकर इसे हल करते हैं, जो आम मामले में Paxos को एक तेज़, एक-round-trip protocol में बदलता है, और केवल नेतृत्व बदलने पर पूरे द्वि-चरणीय दौरों पर लौटते हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उत्तर देने से पहले स्थायी करें।** एक स्वीकारकर्ता जो restart के बाद एक वादा भूल जाता है सुरक्षा तोड़ सकता है। यह सबसे आम कार्यान्वयन बग है।
- **ballots को अद्वितीय बनाएँ।** ballot में प्रस्तावक ID शामिल करें ताकि दो प्रस्तावक कभी एक ही संख्या उपयोग न करें।
- **यादृच्छिक रूप से पीछे हटें।** एक-दूसरे को पहले से रोकते रहने वाले दो प्रस्तावक क्लासिक livelock है; यादृच्छिक विलंब या एक leader इसे ठीक करते हैं।
- **logs के लिए Multi-Paxos उपयोग करें।** एक स्थिर leader सभी भविष्य के slots के लिए चरण 1 एक बार चलाता है और फिर केवल चरण 2 संदेश जारी करता है, प्रति प्रविष्टि एक round trip।
- **कुशलता से सीखें।** स्वीकारकर्ता शिक्षार्थियों को सीधे सूचित कर सकते हैं, या प्रस्तावक चरण 2 के बाद चुना मान प्रसारित कर सकता है।
- **इंजीनियरिंग विवरण पढ़ें।** “Paxos Made Live” वर्णन करता है कि Chubby बनाने के लिए Google को क्या जोड़ना पड़ा: disk भ्रष्टाचार प्रबंधन, master leases, समूह सदस्यता, और व्यापक टेस्टिंग।
- **एक library या सर्विस को प्राथमिकता दें।** जब तक सहमति आपका उत्पाद न हो, etcd, ZooKeeper, या एक अच्छी तरह टेस्ट की library उपयोग करें और अपना प्रयास application पर लगाएँ।

## ज्ञात उपयोग

- गूगल की Chubby lock सर्विस अपने डेटाबेस की प्रतिकृति के लिए Multi-Paxos उपयोग करती है, जैसा Burrows के 2006 के पेपर और “Paxos Made Live” में वर्णित है।
- गूगल स्पैनर हर डेटा split की प्रतिकृति एक Paxos समूह से बनाता है।
- अपाचे कैसेंड्रा एक Paxos-आधारित protocol से lightweight transactions (compare-and-set) लागू करता है।
- सेफ़ monitors cluster map पर सहमत होने के लिए Paxos उपयोग करते हैं।
- राफ़्ट, ज़ैब (ZooKeeper), और व्यूस्टैम्प्ड प्रतिकृति निकट संबंधित डिज़ाइनों से वही समस्या हल करते हैं।

## संबंधित पैटर्न

- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): प्रति log प्रविष्टि एक बार सहमति चलाता है; Multi-Paxos और Raft उसके सामान्य इंजन हैं।
- [कोरम](../कोरम/): अतिव्याप्त बहुमत जो Paxos को सुरक्षित बनाते हैं।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): एकदिश बढ़ती संख्या जिसे Paxos एक ballot कहता है।
- [लीडर चुनाव](../लीडर-चुनाव/): Paxos पर बनाया जा सकता है, और Multi-Paxos चरण 1 छोड़ने के लिए एक leader उपयोग करता है।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): atomic commit को सर्वसम्मति चाहिए; Paxos को एक बहुमत। Paxos Commit उन्हें जोड़ता है।
- [लीज़](../लीज़/): एक Paxos leader को तेज़ reads और कम द्वंद्वों के लिए अकेले कार्य करने का एक समय-सीमित अधिकार देता है।
- [फ़ेंसिंग टोकन](../फ़ेंसिंग-टोकन/): चुना ballot downstream संसाधनों को एक हटाए गए प्रस्तावक से बचाता है।
- [डिस्ट्रिब्यूटेड लॉक](../डिस्ट्रिब्यूटेड-लॉक/): एक आम application जिसकी शुद्धता नीचे सहमति पर निर्भर है।

## संदर्भ और आगे पढ़ने के लिए

- Leslie Lamport, “The Part-Time Parliament”, *ACM Transactions on Computer Systems*, 1998। मूल पेपर। <https://doi.org/10.1145/279227.279229>
- Leslie Lamport, “Paxos Made Simple”, *ACM SIGACT News*, 2001। छोटा, सरल-भाषा संस्करण। <https://lamport.azurewebsites.net/pubs/paxos-simple.pdf>
- Tushar Chandra, Robert Griesemer, और Joshua Redstone, “Paxos Made Live: An Engineering Perspective”, *Proceedings of the 26th ACM Symposium on Principles of Distributed Computing* (PODC), 2007। <https://doi.org/10.1145/1281100.1281103>
- Mike Burrows, “The Chubby Lock Service for Loosely-Coupled Distributed Systems”, *OSDI*, 2006। <https://www.usenix.org/legacy/event/osdi06/tech/burrows.html>
- Heidi Howard, Dahlia Malkhi, और Alexander Spiegelman, “Flexible Paxos: Quorum Intersection Revisited”, 2016। <https://arxiv.org/abs/1608.06696>
- Michael J. Fischer, Nancy A. Lynch, और Michael S. Paterson, “Impossibility of Distributed Consensus with One Faulty Process”, *Journal of the ACM*, 1985। <https://doi.org/10.1145/3149.214121>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Paxos पैटर्न शामिल है। <https://martinfowler.com/articles/patterns-of-distributed-systems/paxos.html>
- Wikipedia, “Paxos (computer science)”। <https://en.wikipedia.org/wiki/Paxos_(computer_science)>
