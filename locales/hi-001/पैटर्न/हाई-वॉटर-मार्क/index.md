---
title: हाई-वॉटर मार्क
slug: हाई-वॉटर-मार्क
category: distributed-systems
kind: pattern
summary: वह सबसे ऊँचा log index ट्रैक करें जिसे replicas के एक quorum ने संग्रहीत किया है, और केवल उस index तक की प्रविष्टियों को committed और दृश्यमान मानें।
aliases:
  - हाई-वॉटर मार्क
  - उच्च जल चिह्न
  - High-Water Mark
  - Commit Index
  - High Watermark
tags:
  - replication
  - consistency
  - consensus
  - distributed-systems
related:
  - रेप्लिकेटेड-लॉग
  - कोरम
  - लीडर-और-फ़ॉलोअर
  - लो-वॉटर-मार्क
  - राइट-अहेड-लॉग
  - जनरेशन-क्लॉक
  - फ़ॉलोअर-रीड
  - रिक्वेस्ट-वेटिंग-लिस्ट
---
# हाई-वॉटर मार्क

## सारांश

एक प्रतिकृत log में, leader followers के पास होने से पहले प्रविष्टियाँ स्थानीय रूप से जोड़ता है। high-water mark उस अंतिम प्रविष्टि का index है जिसे replicas के एक [quorum](https://en.wikipedia.org/wiki/Quorum_(distributed_computing)) ने टिकाऊ रूप से संग्रहीत किया है। चिह्न पर या उसके नीचे की प्रविष्टियाँ committed हैं: वे nodes के किसी भी अल्पमत के नुक़सान से बचती हैं, इसलिए उन्हें लागू किया, clients को स्वीकृत, और पाठकों को दिखाया जा सकता है। उसके ऊपर की प्रविष्टियाँ अभी भी अस्थायी हैं।

## अन्य नाम

commit index (Raft में शब्द), उच्च जल चिह्न (High Watermark, Apache Kafka में शब्द), और कुछ डेटाबेस में majority commit point। इसे Node.js streams में `highWaterMark` कहलाने वाली buffer-आकार दहलीज़ से भ्रमित न करें, जो backpressure के बारे में है, प्रतिकृति के बारे में नहीं।

## उद्देश्य

एक प्रतिकृत log में जो सुरक्षित है और जो नहीं उसके बीच एक स्पष्ट रेखा खींचें, ताकि कोई भी, client या replica, ऐसी प्रविष्टि पर कार्य न करे जिसे एक leader विफलता अभी भी मिटा सकती है।

## समस्या

एक तीन-node ledger cluster लें। leader “खाता 42 में $500 जमा करो” प्राप्त करता है, उसे अपने [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में प्रविष्टि 108 के रूप में जोड़ता है, और उसे दोनों followers को भेजना शुरू करता है। एक पाठक leader से खाता 42 का शेष पूछता है। leader के log में प्रविष्टि 108 है, इसलिए वह $500 शामिल करने को लुभाया जाता है।

अब किसी भी follower को प्रविष्टि 108 मिलने से पहले leader का नेटवर्क केबल खींच लिया जाता है। followers एक नया leader चुनते हैं, जिसने जमा के बारे में कभी नहीं सुना। पाठक पहले ही $500 देख चुका है जो अब कहीं मौजूद नहीं जहाँ cluster पहुँच सके। अगर पाठक एक भुगतान स्क्रीन था जिसने ग्राहक को वह पैसा ख़र्च करने दिया, तो अब आपके पास एक वास्तविक नुक़सान है।

वही समस्या followers पर दिखती है। एक follower जिसने पुराने leader से प्रविष्टियाँ 106 से 110 प्राप्त की हैं, नहीं जान सकता कि cluster समग्र रूप से उनमें से कौन सी रखेगा। अगर वह उन सभी को अपनी स्टेट पर लागू करता है और reads परोसता है, तो वह ऐसी प्रविष्टियाँ उजागर कर सकता है जिन्हें नया leader बाद में ओवरराइट करे।

आपको एक नियम चाहिए जिसे हर node स्थानीय रूप से लागू कर सके: इस index तक log अंतिम है, और उसके परे कुछ भी दृश्यमान नहीं होना चाहिए।

## संदर्भ और प्रभावी कारक

- **प्रतिकृति तात्कालिक नहीं।** हमेशा एक खिड़की होती है जिसमें leader के पास ऐसी प्रविष्टियाँ हैं जो followers के पास नहीं।
- **कोई भी अल्पमत विफल हो सकता है।** एक बहुमत पर संग्रहीत प्रविष्टि किसी भी भविष्य के बहुमत के कम से कम एक node पर मौजूद होगी, इसलिए एक सही ढंग से चुने नए leader के पास वह होगी। एक अल्पमत पर की प्रविष्टि की ऐसी कोई गारंटी नहीं।
- **clients तेज़ स्वीकृतियाँ चाहते हैं।** हर replica की प्रतीक्षा सबसे धीमे node को latency तय करने देगी; एक बहुमत की प्रतीक्षा वह न्यूनतम है जो सुरक्षा की गारंटी देता है।
- **followers डिज़ाइन से पीछे रहते हैं।** वे leader के बाद commitment के बारे में जानते हैं, आमतौर पर अगले प्रतिकृति संदेश या heartbeat पर।
- **leaders बदलते हैं।** एक नए leader के पास एक पहले के leader की प्रविष्टियाँ हो सकती हैं जिनकी commit स्थिति अज्ञात है, और उसे उन प्रविष्टियों की replicas को भोलेपन से नहीं गिनना चाहिए।

## समाधान

leader, हर follower के लिए, उस follower द्वारा स्वीकृत सबसे ऊँचा log index (उसका match index) ट्रैक करता है। हर स्वीकृति के बाद, यह स्वयं को गिनते हुए, nodes के एक बहुमत पर मौजूद सबसे ऊँचा index गणना करता है। वह index, अगर वर्तमान चिह्न से ऊँचा है, तो नया high-water mark बन जाता है।

फिर leader:

- committed प्रविष्टियों को क्रम में अपनी state machine पर लागू करता है;
- उन प्रविष्टियों की प्रतीक्षा करते client requests पूरे करता है (एक [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/));
- followers को हर प्रतिकृति request और heartbeat में वर्तमान high-water mark शामिल करता है।

हर follower प्रविष्टियाँ केवल पिछली बार प्राप्त high-water mark तक लागू करता है, और reads (अगर कोई परोसता है) केवल उस लागू स्टेट से परोसता है।

दो नियम चिह्न को सुरक्षित रखते हैं:

- **यह कभी पीछे नहीं जाता।** एक बार एक प्रविष्टि committed हो जाए तो वह committed रहती है।
- **एक leader इसे केवल अपने term की प्रविष्टियाँ गिनकर आगे बढ़ाता है।** Raft में, एक नया leader एक पुरानी प्रविष्टि को केवल इसलिए committed घोषित नहीं करता कि अब एक बहुमत उसे रखता है; वह अपनी पीढ़ी की एक प्रविष्टि commit करता है, जो अप्रत्यक्ष रूप से उससे पहले सब कुछ commit करती है। यहीं एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) अपनी उपयोगिता साबित करता है।

प्रतिभागी हैं leader का प्रतिकृति ट्रैकर (match indexes और चिह्न), लंबित client requests की प्रतीक्षा सूची, वे followers जो प्रविष्टियाँ संग्रहीत करते हैं और चिह्न सीखते हैं, और हर node पर state machines जो केवल committed प्रविष्टियाँ लागू करती हैं।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: credit acc-42 $500
    L->>L: append entry 108
    par replicate
      L->>F1: append 108 (high-water mark 107)
      L->>F2: append 108 (high-water mark 107)
    end
    F1-->>L: ack, match index 108
    L->>L: 108 is on 2 of 3 nodes: high-water mark = 108
    L->>L: apply 108
    L-->>C: committed
    L->>F1: heartbeat (high-water mark 108)
    L->>F2: heartbeat (high-water mark 108)
    F1->>F1: apply up to 108
```

तीन nodes के साथ, leader और एक follower एक बहुमत है। जैसे ही Follower 1 प्रविष्टि 108 की स्वीकृति देता है, leader धीमे Follower 2 की प्रतीक्षा किए बिना चिह्न उठा सकता है, प्रविष्टि लागू कर सकता है, और client को उत्तर दे सकता है। followers अगले संदेश पर नया चिह्न सीखते हैं और उस तक लागू करते हैं।

## उदाहरण

नीचे का ट्रैकर एक ledger cluster के leader के अंदर चलता है। यह match indexes से चिह्न गणना करता है, एक पहले की पीढ़ी की प्रविष्टियाँ गिनकर commit करने से इनकार करता है, और प्रतीक्षा करते client requests को उनकी प्रविष्टियाँ committed होने पर resolve करता है।

```typescript
export class CommitTimeoutError extends Error {
  constructor(readonly index: number) {
    super("Entry " + index + " was not committed in time");
    this.name = "CommitTimeoutError";
  }
}

interface Waiter {
  index: number;
  resolve: () => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class HighWaterMarkTracker {
  private highWaterMark = 0;
  private readonly matchIndex = new Map<string, number>();
  private waiters: Waiter[] = [];

  constructor(
    private readonly followerIds: readonly string[],
    private readonly currentGeneration: number,
    private readonly generationOf: (index: number) => number,
    private readonly onCommit: (upTo: number) => void,
  ) {
    for (const id of followerIds) this.matchIndex.set(id, 0);
  }

  get current(): number {
    return this.highWaterMark;
  }

  /** Called after the leader durably appends locally and after each follower ack. */
  update(leaderLastIndex: number, followerId?: string, followerMatchIndex?: number): void {
    if (followerId !== undefined && followerMatchIndex !== undefined) {
      const previous = this.matchIndex.get(followerId) ?? 0;
      this.matchIndex.set(followerId, Math.max(previous, followerMatchIndex));
    }

    const indexes = [leaderLastIndex, ...this.matchIndex.values()].sort((a, b) => b - a);
    const majority = Math.floor(indexes.length / 2) + 1;
    const candidate = indexes[majority - 1] ?? 0;

    if (candidate <= this.highWaterMark) return; // never move backward
    if (this.generationOf(candidate) !== this.currentGeneration) return; // see Raft section 5.4.2

    this.highWaterMark = candidate;
    this.onCommit(candidate);
    this.releaseWaiters();
  }

  waitForCommit(index: number, timeoutMs: number): Promise<void> {
    if (index <= this.highWaterMark) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const waiter: Waiter = {
        index,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((w) => w !== waiter);
          reject(new CommitTimeoutError(index));
        }, timeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  /** Fails all pending requests, for example when this node stops being leader. */
  abandon(reason: Error): void {
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(reason);
    }
    this.waiters = [];
  }

  private releaseWaiters(): void {
    const ready = this.waiters.filter((w) => w.index <= this.highWaterMark);
    this.waiters = this.waiters.filter((w) => w.index > this.highWaterMark);
    for (const w of ready) {
      clearTimeout(w.timer);
      w.resolve();
    }
  }
}
```

leader ट्रैकर को अपने write पथ और अपने प्रतिकृति responses में जोड़ता है। ध्यान दें कि client को केवल commitment के बाद उत्तर दिया जाता है, और reads लागू स्टेट से परोसे जाते हैं, जो कभी चिह्न से आगे नहीं चलती।

```typescript
interface LedgerEntry {
  index: number;
  generation: number;
  accountId: string;
  deltaCents: number;
}

declare function appendDurably(entry: LedgerEntry): Promise<void>;
declare function replicateToFollowers(entry: LedgerEntry, highWaterMark: number): void;

const GENERATION = 7;
const log: LedgerEntry[] = [];
const balances = new Map<string, number>();
let appliedIndex = 0;

const tracker = new HighWaterMarkTracker(
  ["ledger-2", "ledger-3"],
  GENERATION,
  (index) => log[index - 1]?.generation ?? -1,
  (upTo) => {
    for (; appliedIndex < upTo; appliedIndex++) {
      const entry = log[appliedIndex]!;
      balances.set(entry.accountId, (balances.get(entry.accountId) ?? 0) + entry.deltaCents);
    }
  },
);

export async function credit(accountId: string, deltaCents: number): Promise<number> {
  const entry: LedgerEntry = { index: log.length + 1, generation: GENERATION, accountId, deltaCents };
  log.push(entry);
  await appendDurably(entry);
  replicateToFollowers(entry, tracker.current);
  tracker.update(log.length);
  await tracker.waitForCommit(entry.index, 2_000);
  return balances.get(accountId) ?? 0;
}

// Called by the replication layer when a follower acknowledges.
export function onFollowerAck(followerId: string, matchIndex: number): void {
  tracker.update(log.length, followerId, matchIndex);
}

export function readBalance(accountId: string): number {
  return balances.get(accountId) ?? 0; // only committed entries are ever applied
}
```

अगर प्रविष्टि 108 के एक follower तक पहुँचने से पहले leader अपनी स्थिति खो देता है, तो `waitForCommit` timeout होता है या `abandon` उसे अस्वीकार करता है, और client को एक झूठे “पूरा” के बजाय एक त्रुटि मिलती है। client को फिर एक idempotency key के साथ पुनःप्रयास करना चाहिए, क्योंकि प्रविष्टि अभी भी नए leader के तहत commit हो सकती है।

## कब उपयोग करें

- आप [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/) के साथ nodes के पार एक log की प्रतिकृति बनाते हैं और हर replica के पास होने से पहले writes की स्वीकृति देते हैं।
- clients या downstream उपभोक्ताओं को कभी ऐसा डेटा नहीं देखना चाहिए जिसे एक failover वापस ले सके।
- followers log को एक state machine पर लागू करते हैं और reads परोस सकते हैं।
- आपको निगरानी के लिए और यह तय करने के लिए कि उपभोक्ता क्या पढ़ सकते हैं, प्रतिकृति प्रगति का वर्णन करने वाली एक अकेली संख्या चाहिए।

## कब उपयोग न करें

- प्रतिकृति डिज़ाइन से asynchronous है और आप failover पर हाल के writes खोना स्वीकार करते हैं, जैसे कई primary-replica डेटाबेस setups में। गणना के लिए कोई quorum नहीं; [प्राइमरी-रेप्लिका रेप्लिकेशन](../प्राइमरी-रेप्लिका-रेप्लिकेशन/) देखें।
- आप प्रति-request read और write quorums के साथ [लीडरलेस रेप्लिकेशन](../लीडरलेस-रेप्लिकेशन/) उपयोग करते हैं। हर ऑपरेशन अपनी सुसंगतता तय करता है; चिह्नित करने के लिए कोई अकेली log स्थिति नहीं।
- आप तय कर रहे हैं कि क्या हटाया जा सकता है। वह log के विपरीत छोर पर [लो-वॉटर मार्क](../लो-वॉटर-मार्क/) है।
- आप एक stream प्रोसेसर में इवेंट-समय प्रगति ट्रैक कर रहे हैं। वहाँ “watermark” का अर्थ कुछ असंबंधित है।
- एक अकेला node डेटा रखता है। उसका अपना flushed log पहले से commit बिंदु है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| clients केवल वह डेटा देखते हैं जो किसी भी अल्पमत विफलता से बचता है | write latency में एक follower तक कम से कम एक round trip शामिल है |
| तेज़ followers commitment ढोते हैं; धीमे उसे नहीं रोकते | followers leader से एक संदेश बाद commits देखते हैं |
| एक एकदिश संख्या प्रतिकृति सुरक्षा पकड़ती है | leader बदलावों के पार सावधान प्रबंधन चाहिए |
| स्वाभाविक रूप से apply loop और client स्वीकृतियों को चलाता है | एक विभाजित leader ऐसी प्रविष्टियाँ स्वीकार करता रहता है जो शायद कभी commit न हों |
| अंतिम index और चिह्न के बीच lag के रूप में निगरानी करना आसान | followers से reads leader की तुलना में बासी हो सकते हैं |

केंद्रीय तनाव latency और सुरक्षा के बीच है। सभी replicas के बजाय एक बहुमत के साथ चिह्न आगे बढ़ाना एक धीमे node को cluster रोकने से बचाता है जबकि यह गारंटी संरक्षित करता है कि committed प्रविष्टियाँ failover से बचें। क़ीमत यह है कि किसी भी क्षण replicas का एक अल्पमत पीछे हो सकता है, जो मायने रखता है जब आप उनसे पढ़ते हैं: [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/) को या तो वह बासीपन स्वीकार करना होगा या पहले leader से वर्तमान चिह्न पूछना होगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पीढ़ी जाँचें मायने रखती हैं।** क्लासिक बग एक नए leader का एक पुराने term की प्रविष्टि को commit करना है क्योंकि वह अब एक बहुमत पर बैठी है, जिसके बाद बाद में चुना गया एक अलग node उसे ओवरराइट करता है। Raft का पेपर इस मामले को विस्तार से समझाता है; केवल वर्तमान पीढ़ी की प्रविष्टियाँ commit करें और उन्हें पहले वालों को ढोने दें।
- **followers काट सकते हैं।** एक leader बदलाव पर, एक follower के पास अप्रतिबद्ध प्रविष्टियाँ हो सकती हैं जो नए leader के log से टकराती हैं। restart पर high-water mark के ऊपर सब कुछ काटना Kafka का मूल दृष्टिकोण था, और KIP-101 ने कुछ विफलता क्रमों में डेटा खोने या विचलित होने के प्रदर्शन के बाद इसे leader-epoch-आधारित काट से बदला।
- **जो चाहिए उसे स्थायी करें।** Raft को commit index स्थायी करने की ज़रूरत नहीं, क्योंकि उसे फिर से गणना किया जा सकता है; कई कार्यान्वयन restart तेज़ करने के लिए उसे फिर भी स्थायी करते हैं।
- **इसे उपभोक्ताओं को उजागर करें।** Kafka में, उपभोक्ता केवल high watermark तक पढ़ सकते हैं, जो उन्हें ऐसे संदेश संसाधित करने से रोकता है जो ग़ायब हो सकते हैं।
- **अंतराल पर नज़र रखें।** जब leader के अंतिम index और चिह्न के बीच की दूरी बढ़े तो alert करें: इसका मतलब है followers धीमे या अपहुँच हैं, और writes timeout होने वाले हैं।

## ज्ञात उपयोग

- Raft हर सर्वर पर एक `commitIndex` बनाए रखता है; ईटीसीडी, हाशीकॉर्प Consul, और कॉकरोचडीबी जैसे कार्यान्वयन उस पर बनते हैं।
- अपाचे काफ़्का प्रति partition एक high watermark ट्रैक करता है, जो सभी in-sync replicas के पास एक offset होने पर आगे बढ़ता है, और उपभोक्ताओं को केवल उसके नीचे पढ़ने देता है।
- अपाचे ज़ूकीपर का Zab protocol followers के एक quorum द्वारा स्वीकृत होने पर एक प्रस्ताव commit करता है।
- मोंगोडीबी replica sets एक majority commit बिंदु ट्रैक करते हैं जो write concern “majority” वाले writes और read concern “majority” वाले reads का समर्थन करता है।

## संबंधित पैटर्न

- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): वह log जिसका commit बिंदु यह पैटर्न परिभाषित करता है।
- [कोरम](../कोरम/): बहुमत नियम जो तय करता है कि एक प्रविष्टि कब सुरक्षित है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): leader चिह्न गणना करता है और उसे वितरित करता है।
- [लो-वॉटर मार्क](../लो-वॉटर-मार्क/): log के दूसरे छोर पर फेंकने का बिंदु।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): प्रविष्टियों की हर node की स्थानीय, टिकाऊ कॉपी।
- [जनरेशन क्लॉक](../जनरेशन-क्लॉक/): एक नए leader को केवल गिनकर पुरानी प्रविष्टियाँ commit करने से रोकता है।
- [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/): client requests को तब तक रखता है जब तक चिह्न उनकी प्रविष्टियों को पार न कर ले।
- [फ़ॉलोअर रीड](../फ़ॉलोअर-रीड/): followers reads केवल उनके ज्ञात चिह्न पर या उसके नीचे की स्टेट से परोसते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। अध्याय “High-Water Mark”। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “High-Water Mark”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/high-watermark.html>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Apache Kafka, “KIP-101: Alter Replication Protocol to use Leader Epoch rather than High Watermark for Truncation”। <https://cwiki.apache.org/confluence/display/KAFKA/KIP-101+-+Alter+Replication+Protocol+to+use+Leader+Epoch+rather+than+High+Watermark+for+Truncation>
- Apache Kafka दस्तावेज़ीकरण, “Replication” डिज़ाइन अनुभाग। <https://kafka.apache.org/documentation/>
- Flavio Junqueira, Benjamin Reed, और Marco Serafini, “Zab: High-performance broadcast for primary-backup systems”, IEEE/IFIP International Conference on Dependable Systems and Networks (DSN), 2011।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 5 और 9। <https://dataintensive.net/>
- MongoDB दस्तावेज़ीकरण, “Write Concern”। <https://www.mongodb.com/docs/manual/reference/write-concern/>
