---
title: रेप्लिकेटेड लॉग
slug: रेप्लिकेटेड-लॉग
category: distributed-systems
kind: pattern
summary: कई सर्वरों को sync में रखें, एक leader से हर बदलाव एक log में जुड़वाकर, उसे followers पर कॉपी करवाकर, और एक प्रविष्टि केवल तब लागू करके जब एक बहुमत ने उसे संग्रहीत कर लिया हो।
aliases:
  - रेप्लिकेटेड लॉग
  - प्रतिकृत लॉग
  - Replicated Log
  - State Machine Replication
  - Consensus Log
tags:
  - distributed-systems
  - replication
  - consensus
  - fault-tolerance
  - raft
related:
  - राइट-अहेड-लॉग
  - लीडर-और-फ़ॉलोअर
  - कोरम
  - हाई-वॉटर-मार्क
  - जनरेशन-क्लॉक
  - पैक्सोस
  - सिंगुलर-अपडेट-क्यू
  - लीडर-चुनाव
---
# रेप्लिकेटेड लॉग

## सारांश

एक replicated log सर्वरों के एक समूह को सभी से एक ही commands एक ही क्रम में चलवाकर समान रखता है। एक leader हर command अपने log में जोड़ता है, नई प्रविष्टियाँ followers को भेजता है, और एक प्रविष्टि को तब committed चिह्नित करता है जब एक बहुमत ने उसे टिकाऊ रूप से संग्रहीत कर लिया हो। फिर हर सर्वर committed प्रविष्टियाँ, log क्रम में, स्टेट की अपनी कॉपी पर लागू करता है। क्योंकि log हर जगह समान है, स्टेट हर जगह समान है, और समूह सर्वरों के किसी भी अल्पमत को खोने से बचता है।

## अन्य नाम

स्टेट मशीन प्रतिकृति (state machine replication), सहमति लॉग (consensus log)। राफ़्ट, मल्टी-पैक्सोस, ज़ैब, और व्यूस्टैम्प्ड प्रतिकृति इसे लागू करने वाले जाने-माने प्रोटोकॉल हैं।

## उद्देश्य

एक stateful सर्विस को उसकी स्टेट की कई सर्वरों के पार प्रतिकृति बनाकर दोष-सहिष्णु बनाएँ, अपडेट के एक अकेले, सहमत क्रम के साथ, ताकि clients एक सुसंगत सर्विस देखें भले ही कुछ सर्वर crash हों या विभाजित हों।

## समस्या

आपका scheduling प्लेटफ़ॉर्म एक छोटे metadata भंडार में यह आधिकारिक सूची रखता है कि कौन से jobs किन workers पर चलते हैं। उसे एक आवंटन नहीं खोना चाहिए, और उसे एक ही job दो workers को नहीं देना चाहिए। इसे एक सर्वर पर चलाना इसे विफलता का एक अकेला बिंदु बनाता है। इसे asynchronous primary-से-replica कॉपी के साथ तीन सर्वरों पर चलाने का मतलब है एक failover writes के अंतिम कुछ सेकंड खो सकता है, और दो सर्वर जो हर एक ख़ुद को primary मानते हैं विरोधी आवंटन स्वीकार कर सकते हैं।

गहरी समस्या क्रम है। अगर सर्वर A “job 7 को worker X को सौंपो” और फिर “worker X ख़ाली है, उसके jobs हटाओ” लागू करता है, जबकि सर्वर B उन्हें उलटे क्रम में प्राप्त करता है, तो वे अलग स्थितियों में पहुँचते हैं, और कुछ नहीं बताता कि कौन सही है। आपको हर सर्वर से अपडेट का ठीक वही अनुक्रम लागू करवाना है, और आपको यह तय करने के लिए एक नियम चाहिए कि एक अपडेट पर कार्य करना कब सुरक्षित है, जो किसी भी एक सर्वर के मरने के बाद भी टिके।

## संदर्भ और प्रभावी कारक

- **निर्धारक स्टेट को एक सहमत क्रम चाहिए।** वही commands उसी क्रम में लागू करने वाली दो replicas उसी स्टेट में समाप्त होती हैं; कोई भी पुनर्क्रमण उसे तोड़ता है।
- **टिकाऊपन को crashes से बचना होगा।** एक स्वीकृत write इसलिए ग़ायब नहीं हो सकता कि एक disk या एक सर्वर खो गया।
- **प्रगति को विफलताओं से बचना होगा।** सर्विस को सर्वरों का एक अल्पमत बंद होने पर writes स्वीकार करते रहना चाहिए।
- **नेटवर्क विभाजित होते हैं।** दो समूह जो एक-दूसरे को नहीं देख सकते, दोनों को writes स्वीकार नहीं करने चाहिए।
- **latency मायने रखती है।** हर write कई मशीनों पर नेटवर्क round trips और disk flushes की प्रतीक्षा करता है।
- **logs हमेशा बढ़ते हैं।** compaction के बिना, restart और बराबरी के समय असीमित बढ़ते हैं।

## समाधान

एक प्रति-सर्वर [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) को [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) और एक बहुमत [कोरम](../कोरम/) के साथ जोड़ें:

1. **प्रति term एक leader।** सर्वर एक संख्यांकित term (एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/)) के लिए एक leader चुनते हैं। केवल leader नई प्रविष्टियाँ जोड़ता है, इसलिए क्रम का एक सोर्स है।
2. **स्थानीय रूप से जोड़ें, फिर प्रतिकृति बनाएँ।** leader client का command वर्तमान term और अगले index के साथ अपने log में लिखता है, फिर उसे followers को एक append request में भेजता है जो ठीक पहले की प्रविष्टि का index और term भी बताता है।
3. **सुसंगतता जाँच।** एक follower append केवल तभी स्वीकार करता है जब उसके अपने log में उस पिछले index पर उसी term वाली एक प्रविष्टि हो। अगर नहीं, तो वह अस्वीकार करता है, और leader एक बार में एक प्रविष्टि पीछे हटता है (या संकेतों के साथ तेज़) जब तक वे मेल न खाएँ, फिर follower का भिन्न प्रत्यय ओवरराइट करता है। यह गारंटी देता है कि अगर दो logs एक प्रविष्टि पर सहमत हैं, तो वे उससे पहले की हर चीज़ पर सहमत हैं।
4. **बहुमत पर commit।** एक बार सर्वरों के एक बहुमत (leader सहित) ने एक प्रविष्टि टिकाऊ रूप से संग्रहीत कर ली, तो leader अपना commit index, [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/), आगे बढ़ाकर उसे committed चिह्नित करता है। वह नया commit index followers को बाद के संदेशों में भेजता है।
5. **क्रम में लागू करें।** हर सर्वर committed प्रविष्टियाँ अपनी [state machine](https://en.wikipedia.org/wiki/State_machine_replication) पर लागू करता है, एक के बाद एक, index क्रम में। leader लागू करने के बाद client को उत्तर देता है।
6. **सुरक्षित चुनाव।** एक सर्वर केवल उस उम्मीदवार को वोट देता है जिसका log कम से कम उसके अपने जितना अद्यतन हो। चूँकि कोई भी दो बहुमत अतिव्याप्त होते हैं, एक नया leader हमेशा हर committed प्रविष्टि रखता है।

प्रतिभागी हैं:

- **Log**: प्रविष्टियों का एक क्रमित, टिकाऊ अनुक्रम, हर एक एक index, एक term, और एक command के साथ।
- **Leader**: client commands स्वीकार करता है, प्रविष्टियों की प्रतिकृति बनाता है, और हर follower की प्रगति ट्रैक करता है।
- **Followers**: प्रविष्टियाँ संग्रहीत करते हैं, सुसंगतता जाँचते हैं, और committed प्रविष्टियाँ लागू करते हैं।
- **Commit index (high-water mark)**: एक बहुमत पर संग्रहीत ज्ञात सबसे ऊँचा index।
- **State machine**: निर्धारक application लॉजिक, जैसे एक key-value map या job आवंटन तालिका।

## संरचना

```mermaid
sequenceDiagram
    participant Client
    participant L as Leader (term 4)
    participant F1 as Follower 1
    participant F2 as Follower 2
    Client->>L: assign job-7 to worker-x
    Note over L: append index 52, term 4
    L->>F1: append [52] prev=(51, term 4), commit=51
    L->>F2: append [52] prev=(51, term 4), commit=51
    F1-->>L: ok, matched 52
    Note over L: 2 of 3 have 52, commitIndex = 52, apply
    L-->>Client: done
    F2-->>L: ok, matched 52
    L->>F1: heartbeat, commit=52
    L->>F2: heartbeat, commit=52
    Note over F1,F2: apply index 52
```

leader हर follower की प्रतीक्षा नहीं करता, केवल एक बहुमत की। Follower 2 की देर से स्वीकृति commit के बारे में कुछ नहीं बदलती। followers अगले संदेश पर commit index सीखते हैं और उस तक लागू करते हैं।

## उदाहरण

उदाहरण job आवंटन भंडार के लिए एक Raft-शैली log का प्रतिकृति केंद्र दिखाता है: follower की सुसंगतता जाँच, leader का बहुमत commit, और क्रम में लागू करना। पठनीयता के लिए leader election, term और वोट का स्थायित्व, और snapshots छोड़े गए हैं; टिप्पणियाँ उन्हें कवर करती हैं।

```typescript
interface LogEntry<C> { index: number; term: number; command: C }

interface AppendRequest<C> {
  term: number;
  leaderId: string;
  prevIndex: number;
  prevTerm: number;
  entries: LogEntry<C>[];
  leaderCommit: number;
}

interface AppendResponse { term: number; success: boolean; matchIndex: number }

interface StateMachine<C> { apply(command: C): void }

class ReplicaLog<C> {
  readonly entries: LogEntry<C>[] = []; // entries[i] has index i + 1
  commitIndex = 0;
  private lastApplied = 0;

  constructor(private readonly machine: StateMachine<C>) {}

  get lastIndex(): number { return this.entries.length; }
  termAt(index: number): number { return index === 0 ? 0 : (this.entries[index - 1]?.term ?? -1); }

  append(entry: LogEntry<C>): void { this.entries.push(entry); } // real code: fsync before acknowledging

  truncateFrom(index: number): void { this.entries.length = index - 1; }

  advanceCommit(to: number): void {
    this.commitIndex = Math.max(this.commitIndex, Math.min(to, this.lastIndex));
    while (this.lastApplied < this.commitIndex) {
      this.lastApplied++;
      this.machine.apply(this.entries[this.lastApplied - 1]!.command);
    }
  }
}

export class Follower<C> {
  currentTerm = 0;
  constructor(readonly log: ReplicaLog<C>) {}

  handleAppend(req: AppendRequest<C>): AppendResponse {
    if (req.term < this.currentTerm) return { term: this.currentTerm, success: false, matchIndex: 0 };
    this.currentTerm = req.term;

    if (this.log.termAt(req.prevIndex) !== req.prevTerm) {
      return { term: this.currentTerm, success: false, matchIndex: 0 }; // leader will back up
    }
    for (const entry of req.entries) {
      if (this.log.termAt(entry.index) !== entry.term) {
        if (entry.index <= this.log.lastIndex) this.log.truncateFrom(entry.index); // drop divergent suffix
        this.log.append(entry);
      }
    }
    const matchIndex = req.prevIndex + req.entries.length;
    this.log.advanceCommit(Math.min(req.leaderCommit, matchIndex));
    return { term: this.currentTerm, success: true, matchIndex };
  }
}

type Send<C> = (peer: string, req: AppendRequest<C>) => Promise<AppendResponse>;

export class Leader<C> {
  private readonly nextIndex = new Map<string, number>();
  private readonly matchIndex = new Map<string, number>();

  constructor(
    readonly id: string,
    readonly term: number,
    private readonly log: ReplicaLog<C>,
    private readonly peers: string[],
    private readonly send: Send<C>,
  ) {
    for (const p of peers) { this.nextIndex.set(p, log.lastIndex + 1); this.matchIndex.set(p, 0); }
  }

  async propose(command: C): Promise<number> {
    const index = this.log.lastIndex + 1;
    this.log.append({ index, term: this.term, command });
    await Promise.allSettled(this.peers.map((p) => this.replicateTo(p)));
    if (this.log.commitIndex < index) throw new Error(`entry ${index} not committed; no majority reachable`);
    return index;
  }

  async replicateTo(peer: string): Promise<void> {
    for (;;) {
      const next = this.nextIndex.get(peer)!;
      const req: AppendRequest<C> = {
        term: this.term, leaderId: this.id,
        prevIndex: next - 1, prevTerm: this.log.termAt(next - 1),
        entries: this.log.entries.slice(next - 1),
        leaderCommit: this.log.commitIndex,
      };
      const res = await this.send(peer, req);
      if (res.term > this.term) throw new Error("newer term seen; stepping down");
      if (res.success) {
        this.matchIndex.set(peer, res.matchIndex);
        this.nextIndex.set(peer, res.matchIndex + 1);
        this.updateCommitIndex();
        return;
      }
      this.nextIndex.set(peer, Math.max(1, next - 1)); // walk back to the last matching entry
    }
  }

  private updateCommitIndex(): void {
    const acked = [this.log.lastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majorityIndex = acked[Math.floor((this.peers.length + 1) / 2)]!;
    // Only entries from the current term are committed by counting replicas.
    if (majorityIndex > this.log.commitIndex && this.log.termAt(majorityIndex) === this.term) {
      this.log.advanceCommit(majorityIndex);
    }
  }
}
```

job आवंटनों के लिए state machine साधारण, निर्धारक कोड है। तीन in-process replicas को जोड़ना प्रवाह दिखाता है:

```typescript
type JobCommand =
  | { type: "assign"; jobId: string; workerId: string }
  | { type: "drain"; workerId: string };

class JobAssignments implements StateMachine<JobCommand> {
  readonly byJob = new Map<string, string>();
  apply(cmd: JobCommand): void {
    if (cmd.type === "assign") this.byJob.set(cmd.jobId, cmd.workerId);
    else for (const [job, worker] of this.byJob) if (worker === cmd.workerId) this.byJob.delete(job);
  }
}

const followers = new Map([
  ["sched-2", new Follower(new ReplicaLog(new JobAssignments()))],
  ["sched-3", new Follower(new ReplicaLog(new JobAssignments()))],
]);
const leaderState = new JobAssignments();
const leader = new Leader<JobCommand>("sched-1", 1, new ReplicaLog(leaderState), [...followers.keys()],
  async (peer, req) => followers.get(peer)!.handleAppend(req));

await leader.propose({ type: "assign", jobId: "nightly-billing", workerId: "worker-x" });
await leader.propose({ type: "drain", workerId: "worker-x" });
console.log(leaderState.byJob.size); // 0 on the leader, and on each follower after the next append
```

जाँच `termAt(majorityIndex) === this.term` सूक्ष्म और आवश्यक है: Raft का पेपर दिखाता है कि एक पुराने term की प्रविष्टि की replicas गिनने वाला leader कुछ ऐसा commit कर सकता है जिसे एक बाद का leader ओवरराइट करे।

## कब उपयोग करें

- एक छोटे, महत्वपूर्ण भंडार (कॉन्फ़िगरेशन, metadata, locks, job आवंटन, partition स्वामित्व) को स्वीकृत writes खोए बिना सर्वर विफलताओं से बचना होगा।
- सभी replicas को अपडेट एक सहमत क्रम में लागू करने होंगे, और clients को [linearizable](https://en.wikipedia.org/wiki/Linearizability) reads या writes चाहिए।
- आप विश्वसनीय, कम-latency links के साथ तीन या पाँच सर्वर चला सकते हैं, उदाहरण के लिए एक क्षेत्र के भीतर।
- आप एक डेटाबेस या broker बना रहे हैं जहाँ हर partition को एक दोष-सहिष्णु leader और एक टिकाऊ, क्रमित इतिहास चाहिए।

## कब उपयोग न करें

- backups और मिनटों के पुनर्प्राप्ति समय वाला एक अकेला सर्वर स्वीकार्य है। सहमति latency और परिचालन जटिलता जोड़ती है।
- एक पूरे बड़े डेटासेट के पार write throughput क्रम से अधिक मायने रखता है। एक log हर write को क्रमबद्ध करता है; डेटा विभाजित करें और प्रति partition एक log चलाएँ, या [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) चुनें।
- replicas महाद्वीपों में फैली हैं और हर write अंतरमहाद्वीपीय round trips का भुगतान करेगा। विवाद समाधान के साथ [मल्टी-लीडर रेप्लिकेशन](../मल्टी-लीडर-रेप्लिकेशन/) पर विचार करें।
- आपको केवल एक node के writes को उसके अपने crashes के पार टिकाऊ बनाना है। एक स्थानीय [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) पर्याप्त है।
- आप दूसरी सर्विस के उपभोग के लिए बिज़नेस इवेंट डिज़ाइन कर रहे हैं। वह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) है, एक domain modeling चुनाव; एक replicated log एक infrastructure तंत्र है (हालाँकि एक दूसरे को होस्ट कर सकता है)।
- failover पर संभावित डेटा हानि वाली asynchronous कॉपियाँ स्वीकार्य हैं। सादा [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) सस्ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| committed writes खोए बिना सर्वरों के किसी भी अल्पमत की हानि से बचता है | हर write को एक बहुमत round trip और टिकाऊ flushes चाहिए |
| एक total order replicas को समान और तर्क सरल बनाता है | throughput प्रति log एक leader से सीमित |
| split brain के बिना स्वचालित leader failover | एक बहुमत पहुँच योग्य होना चाहिए; एक अल्पमत विभाजन write नहीं कर सकता |
| log एक audit trail और change capture के लिए एक feed के रूप में भी काम करता है | log compaction, snapshots, और सदस्यता बदलाव वास्तविक जटिलता जोड़ते हैं |
| परिपक्व कार्यान्वयन मौजूद हैं (Raft libraries, etcd, ZooKeeper) | सूक्ष्म बग किनारे के मामलों में छिपते हैं; घरेलू संस्करण जोखिम भरे हैं |

केंद्रीय तनाव सुसंगतता और उपलब्धता के बीच है, जैसा [CAP theorem](https://en.wikipedia.org/wiki/CAP_theorem) इसे प्रस्तुत करता है। एक replicated log सुसंगतता चुनता है: एक विभाजन का अल्पमत पक्ष भिन्न होने के बजाय writes स्वीकार करना बंद करता है। बदले में आपको एक ऐसा सिस्टम मिलता है जो एक विश्वसनीय सर्वर की तरह व्यवहार करता है। इसका भुगतान उस छोटी, महत्वपूर्ण स्टेट पर करें जिसे इसकी ज़रूरत है, और थोक डेटा कहीं और रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्वीकृति से पहले स्थायी करें।** followers को उत्तर देने से पहले प्रविष्टियाँ flush करनी होंगी (और सर्वरों को अपना वर्तमान term और वोट flush करना होगा), वरना एक crash एक वोट या एक स्वीकृति को अनकहा कर सकता है।
- **एक library उपयोग करें।** परिपक्व Raft libraries (etcd का raft, HashiCorp raft, Apache Ratis) वर्षों के सुधार समेटती हैं। अपनी केवल सीखने के लिए लिखें।
- **Snapshot और truncate करें।** समय-समय पर state machine का snapshot लें और उससे पहले का log त्यागें; बहुत पीछे के followers को snapshots भेजें। एक [सेगमेंटेड लॉग](../सेगमेंटेड-लॉग/) truncation सस्ता बनाता है।
- **एक thread पर लागू करें।** एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) locks के बिना लागू करने को सख़्ती से क्रमित रखता है।
- **Batch और pipeline करें।** throughput वापस पाने के लिए client commands को एक append में समूहित करें और हर follower तक कई appends उड़ान में रखें।
- **reads को सावधानी चाहिए।** leader की स्टेट से पढ़ना एक नया leader मौजूद होने पर बासी डेटा लौटा सकता है; read-index जाँच या एक leader [लीज़](../लीज़/) उपयोग करें, या बासीपन-सहिष्णु reads को [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/) पर route करें।
- **सदस्यता एक बार में एक क़दम बदलें।** सर्वर जोड़ना या हटाना “बहुमत” का अर्थ बदलता है; protocol की joint consensus या single-server बदलाव प्रक्रिया उपयोग करें।
- **दोषों के तहत टेस्ट करें।** संदेश गिराने, विलंबित करने, और पुनर्क्रमित करने और सर्वरों को crash करने वाले यादृच्छिक टेस्ट (Jepsen-शैली) ऐसे बग पाते हैं जो unit tests कभी नहीं पाएँगे।

## ज्ञात उपयोग

- ईटीसीडी और Consul cluster कॉन्फ़िगरेशन एक Raft-प्रतिकृत log में संग्रहीत करते हैं; क्यूबरनेटीज़ अपनी सारी स्टेट etcd में रखता है।
- अपाचे ज़ूकीपर अपने tree की प्रतिकृति Zab atomic broadcast protocol से बनाता है।
- कॉकरोचडीबी, टीआईकेवी, और युगाबाइटडीबी प्रति डेटा range एक Raft समूह चलाते हैं।
- अपाचे काफ़्का हर partition के log की in-sync replicas तक प्रतिकृति बनाता है, और उसका KRaft mode cluster metadata को एक Raft-आधारित log में प्रबंधित करता है।
- गूगल Chubby और Spanner अपने logs की प्रतिकृति के लिए Multi-Paxos उपयोग करते हैं।

## संबंधित पैटर्न

- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): एकल-node building block; एक replicated log सहमति से कॉपी किया एक write-ahead log है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): वह भूमिका संरचना जो हर replicated log उपयोग करता है।
- [कोरम](../कोरम/): वह बहुमत नियम जो commits को विफलताओं से बचाता है।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): वह commit index जो सर्वरों को बताता है कि क्या लागू और उजागर करना सुरक्षित है।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): वह term संख्या जो सर्वरों को एक हटाए गए leader को अस्वीकार करने देती है।
- [पैक्सोस](../पैक्सोस/): वह सहमति एल्गोरिदम जिसे Multi-Paxos प्रति log slot दोहराता है।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): committed प्रविष्टियाँ एक thread पर क्रम में लागू करता है।
- [लीडर चुनाव](../लीडर-चुनाव/): वह leader चुनता है जो log को क्रमबद्ध करता है।
- [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/): हर follower तक append संदेशों को क्रम में रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, *Proceedings of the USENIX Annual Technical Conference*, 2014। Raft पेपर। <https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro>
- Raft वेबसाइट, पेपर, visualizations, और कार्यान्वयनों की एक सूची के साथ। <https://raft.github.io/>
- Fred B. Schneider, “Implementing Fault-Tolerant Services Using the State Machine Approach: A Tutorial”, *ACM Computing Surveys*, 1990। <https://doi.org/10.1145/98163.98167>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Replicated Log पैटर्न शामिल है। <https://martinfowler.com/articles/patterns-of-distributed-systems/replicated-log.html>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free Coordination for Internet-scale Systems”, *USENIX Annual Technical Conference*, 2010। <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Jay Kreps, “The Log: What every software engineer should know about real-time data's unifying abstraction”, LinkedIn Engineering blog, 2013।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, अध्याय 5 और 9। <https://dataintensive.net/>
- Wikipedia, “State machine replication”। <https://en.wikipedia.org/wiki/State_machine_replication>
- Wikipedia, “Raft (algorithm)”। <https://en.wikipedia.org/wiki/Raft_(algorithm)>
