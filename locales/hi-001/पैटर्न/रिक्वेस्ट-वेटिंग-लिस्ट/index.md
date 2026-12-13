---
title: रिक्वेस्ट वेटिंग लिस्ट
slug: रिक्वेस्ट-वेटिंग-लिस्ट
category: distributed-systems
kind: pattern
summary: एक client request को उस शर्त के साथ रखें जिसकी वह प्रतीक्षा कर रहा है, और उसे बाद में पूरा करें जब दूसरे nodes के responses उस शर्त को संतुष्ट करें या एक timeout समाप्त हो।
aliases:
  - रिक्वेस्ट वेटिंग लिस्ट
  - अनुरोध प्रतीक्षा सूची
  - Request Waiting List
  - Purgatory
  - Pending request table
tags:
  - distributed-systems
  - replication
  - asynchronous-processing
  - consensus
related:
  - कोरम
  - हाई-वॉटर-मार्क
  - रेप्लिकेटेड-लॉग
  - लीडर-और-फ़ॉलोअर
  - सिंगुलर-अपडेट-क्यू
  - रिक्वेस्ट-पाइपलाइन
  - कोरिलेशन-आइडेंटिफ़ायर
  - टाइमआउट
---
# रिक्वेस्ट वेटिंग लिस्ट

## सारांश

एक request waiting list ऐसे client requests रखती है जिनका अभी उत्तर नहीं दिया जा सकता क्योंकि उत्तर दूसरे nodes पर निर्भर है। हर प्रविष्टि वह key रिकॉर्ड करती है जिसकी वह प्रतीक्षा करती है, client को उत्तर देने वाला callback, और एक समय-सीमा। जब follower स्वीकृतियाँ या दूसरे इवेंट आते हैं, तो सर्वर जाँचता है कि कौन सी प्रविष्टियाँ अब संतुष्ट हैं और उन्हें पूरा करता है; एक आवधिक sweep उन्हें विफल करता है जिन्होंने बहुत देर प्रतीक्षा की। request संभालने वाला सर्वर thread कभी नहीं रुकता।

## अन्य नाम

पर्गेटरी (purgatory, वह नाम जो Apache Kafka उपयोग करता है), लंबित अनुरोध तालिका (pending request table), विलंबित ऑपरेशन (delayed operations)।

## उद्देश्य

एक सर्वर को एक client को केवल तब उत्तर देने दें जब पर्याप्त दूसरे nodes ने request पर कार्य कर लिया हो, प्रतीक्षा करते समय एक thread या अपडेट queue को बाँधे बिना, और उन requests का ट्रैक खोए बिना जो कभी संतुष्ट नहीं होंगे।

## समस्या

एक तीन-node cluster ग्राहक ऑर्डर संग्रहीत करता है। writes leader पर जाते हैं, जो उन्हें अपने log में जोड़ता है और दो followers तक उनकी प्रतिकृति बनाता है। एक ऑर्डर सुरक्षित है, और स्वीकृत किया जा सकता है, केवल तब जब nodes के एक बहुमत ([कोरम](../कोरम/)) के पास वह हो। इसलिए leader को हर client का response तब तक रोकना होगा जब तक कम से कम एक follower ने प्रविष्टि की पुष्टि न कर दी हो।

पहला कार्यान्वयन स्पष्ट काम करता है। request handler प्रविष्टि जोड़ता है, उसे followers को भेजता है, और उत्तर देने से पहले स्वीकृतियों की प्रतीक्षा करता है। एक thread-per-request सर्वर पर, हर write अब एक पूरे प्रतिकृति round trip के लिए एक thread रखता है, और भार के तहत thread pool सूख जाता है। एक event loop या एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) पर, यह बदतर है: जब handler followers की प्रतीक्षा करता है, तो queue अगला write लागू नहीं कर सकती, इसलिए throughput प्रति round trip एक write तक ढह जाता है और pipelining व्यर्थ हो जाती है।

एक दूसरी समस्या है। followers log में स्थितियों की स्वीकृति देते हैं, अलग client requests की नहीं। एक स्वीकृति जो कहती है “मेरे पास index 1,042 तक सब कुछ है” हर उस client को संतुष्ट करती है जिसकी प्रविष्टि उस index पर या नीचे है, शायद उनमें से सैकड़ों। और एक crash हुआ follower कभी कुछ स्वीकृत नहीं करेगा, इसलिए leader को प्रतीक्षा रोकने का एक तरीक़ा चाहिए।

## संदर्भ और प्रभावी कारक

- **responses दूसरे nodes पर निर्भर हैं।** सर्वर तब तक उत्तर नहीं दे सकता जब तक एक quorum ने एक write की प्रतिकृति न बना ली हो, या जब तक डेटा किसी स्थिति तक न पहुँचे।
- **threads और queues क़ीमती हैं।** प्रति लंबित request एक thread या एकल अपडेट worker को रोकना throughput नष्ट करता है।
- **एक इवेंट कई requests संतुष्ट कर सकता है।** स्वीकृतियाँ संचयी हैं, इसलिए पूर्णता लॉजिक को key से sweep करना होगा, एक request देखना नहीं।
- **कुछ requests कभी पूरे नहीं होते।** nodes crash होते हैं और विभाजन होते हैं। हर लंबित request को एक समय-सीमा चाहिए।
- **clients पुनःप्रयास कर सकते हैं।** एक timed-out client फिर भेज सकता है, इसलिए अंतर्निहित write को दो बार लागू करना सुरक्षित होना चाहिए या deduplicate किया जाना चाहिए।
- **नेतृत्व बदल सकता है।** पद छोड़ने वाले leader को अपने लंबित requests विफल करने होंगे, क्योंकि वह अब उन्हें संतुष्ट नहीं कर सकता।

## समाधान

request प्रबंधन को दो चरणों में बाँटें। पहले चरण में, सर्वर अपना स्थानीय काम करता है (log में जोड़ना, followers को भेजना) और फिर, प्रतीक्षा करने के बजाय, waiting list में एक प्रविष्टि जोड़ता है और लौटता है। दूसरे चरण में, जो जब भी एक प्रासंगिक इवेंट आता है चलता है, सर्वर waiting list से हर उस प्रविष्टि को पूरा करने को कहता है जिसकी शर्त अब टिकती है।

प्रतिभागी हैं:

- **Waiting list**: लंबित प्रविष्टियों का एक संग्रह, उससे key किया जिसकी वे प्रतीक्षा करती हैं, जैसे एक log index।
- **प्रविष्टि**: key, client का request पूरा करने के लिए एक callback या promise, बनाए जाने का समय, और उसकी समय-सीमा।
- **पूर्णता शर्त**: तय करती है कि एक प्रविष्टि पूरी हो सकती है या नहीं। quorum writes के लिए, यह है “quorum-स्वीकृत index ([हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/)) मेरे index तक पहुँच गया है”।
- **इवेंट सोर्स**: follower स्वीकृतियाँ, प्रतिकृति प्रगति, या नया डेटा आना।
- **समाप्ति sweeper**: समय-समय पर उन प्रविष्टियों को विफल करता है जिनकी समय-सीमा बीत गई, ताकि सूची असीमित न बढ़ सके।

क्योंकि प्रविष्टियाँ एक log index जैसे क्रमित मान से key की गई हैं, पूर्णता एक sweep है: नए high-water mark पर या नीचे key वाली हर प्रविष्टि हटाओ। client का connection, या एक [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/) पर [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/), callback को बताता है कि response कहाँ भेजना है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Client
    participant L as Leader
    participant W as Waiting list
    participant F1 as Follower 1
    participant F2 as Follower 2
    C->>L: write order (entry at index 7)
    L->>L: append to local log
    L->>F1: replicate up to 7
    L->>F2: replicate up to 7
    L->>W: park request, key 7, deadline now + 2 s
    Note over L: handler returns, leader serves other requests
    F1-->>L: acknowledged up to 7
    L->>L: quorum index advances to 7
    L->>W: complete all keys up to 7
    W-->>C: write acknowledged
```

leader अपना स्थानीय काम करता है और request को रख देता है। जब Follower 1 की स्वीकृति आती है, तो leader उस index की फिर से गणना करता है जो एक बहुमत के पास है। तीन में से दो nodes के पास अब index 7 है, इसलिए leader waiting list से 7 पर या नीचे सब कुछ पूरा करने को कहता है, जो इस client और निचले indexes पर रखे किसी भी दूसरे को उत्तर देता है। Follower 2 की स्वीकृति, जब आती है, के पास पूरा करने को कुछ नहीं बचा।

## उदाहरण

नीचे की waiting list log index से key की गई है। यह प्रविष्टियों को index क्रम में पूरा करती है, एक timer से समाप्त वालों को विफल करती है, और node के नेतृत्व खोने पर सब कुछ एक साथ विफल कर सकती है।

```typescript
export class RequestTimeoutError extends Error {
  constructor(public readonly key: number) {
    super(`request waiting for index ${key} timed out`);
    this.name = "RequestTimeoutError";
  }
}

interface WaitingEntry<T> {
  key: number;
  deadline: number;
  resolve: (value: T) => void;
  reject: (error: Error) => void;
}

export class RequestWaitingList<T> {
  // Sorted by key; appends are usually in key order because log indexes grow.
  private entries: WaitingEntry<T>[] = [];
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly timeoutMs: number,
    sweepIntervalMs = 100,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), sweepIntervalMs);
  }

  wait(key: number): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const entry = { key, deadline: this.now() + this.timeoutMs, resolve, reject };
      const last = this.entries.at(-1);
      if (!last || last.key <= key) {
        this.entries.push(entry);
      } else {
        const at = this.entries.findIndex((e) => e.key > key);
        this.entries.splice(at, 0, entry);
      }
    });
  }

  completeUpTo(key: number, valueFor: (entryKey: number) => T): number {
    let count = 0;
    while (this.entries.length > 0 && this.entries[0]!.key <= key) {
      const entry = this.entries.shift()!;
      entry.resolve(valueFor(entry.key));
      count++;
    }
    return count;
  }

  failAll(reason: Error): void {
    for (const entry of this.entries.splice(0)) entry.reject(reason);
  }

  get size(): number {
    return this.entries.length;
  }

  close(reason = new Error("waiting list closed")): void {
    clearInterval(this.sweeper);
    this.failAll(reason);
  }

  private expire(): void {
    const now = this.now();
    const kept: WaitingEntry<T>[] = [];
    for (const entry of this.entries) {
      if (entry.deadline <= now) entry.reject(new RequestTimeoutError(entry.key));
      else kept.push(entry);
    }
    this.entries = kept;
  }
}
```

leader इसका उपयोग ऑर्डर writes को केवल तब स्वीकृत करने के लिए करता है जब cluster के एक बहुमत के पास वे हों।

```typescript
interface PlaceOrder { orderId: string; customerId: string; totalCents: number }
interface WriteAck { orderId: string; logIndex: number }

interface ReplicatedLog {
  append(command: PlaceOrder): number; // returns the new entry's index
  replicateToFollowers(): void;        // sends new entries, does not wait
}

export class OrderLeader {
  private readonly matchIndex = new Map<string, number>(); // follower id -> acknowledged index
  private readonly pending = new RequestWaitingList<number>(2_000);
  private highWaterMark = 0;

  constructor(
    private readonly log: ReplicatedLog,
    private readonly followerIds: string[],
  ) {}

  async placeOrder(command: PlaceOrder): Promise<WriteAck> {
    const index = this.log.append(command);
    this.log.replicateToFollowers();
    const committedIndex = await this.pending.wait(index); // parked, not blocking
    return { orderId: command.orderId, logIndex: committedIndex };
  }

  // Called by the network layer when a follower acknowledges replication.
  onFollowerAck(followerId: string, acknowledgedIndex: number, leaderLastIndex: number): void {
    this.matchIndex.set(followerId, Math.max(this.matchIndex.get(followerId) ?? 0, acknowledgedIndex));
    const indexes = [leaderLastIndex, ...this.followerIds.map((id) => this.matchIndex.get(id) ?? 0)]
      .sort((a, b) => b - a);
    const quorumIndex = indexes[Math.floor(indexes.length / 2)]!;
    if (quorumIndex > this.highWaterMark) {
      this.highWaterMark = quorumIndex;
      this.pending.completeUpTo(quorumIndex, (entryIndex) => entryIndex);
    }
  }

  stepDown(): void {
    this.pending.failAll(new Error("no longer leader; retry against the new leader"));
  }
}
```

तीन nodes के साथ, क्रमबद्ध सूची तीन indexes रखती है और बीच वाला वह सबसे ऊँचा index है जो कम से कम दो nodes के पास है। जब वह आगे बढ़ता है, तो उस पर या नीचे हर रखा write एक साथ पूरा होता है। एक write जिसके followers कभी उत्तर नहीं देते दो सेकंड बाद `RequestTimeoutError` के साथ विफल होता है; client उसी ऑर्डर ID के साथ पुनःप्रयास कर सकता है, जिसे ऑर्डर handler को deduplicate करना चाहिए।

## कब उपयोग करें

- एक leader को writes केवल तब स्वीकृत करने होंगे जब followers के एक quorum ने उनकी प्रतिकृति बना ली हो।
- एक request को तब तक प्रतीक्षा करनी होगी जब तक डेटा किसी स्थिति तक न पहुँचे, जैसे एक long-polling fetch में जो नए records आने या एक न्यूनतम मात्रा जमा होने पर लौटता है।
- एक सर्वर कई दूसरे nodes के पार एक request का समन्वय करता है और उत्तर देने से पहले उनके उत्तर इकट्ठा करने होंगे, एक thread रोके बिना।
- सर्वर एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) या एक event loop उपयोग करता है, जहाँ handler के अंदर प्रतीक्षा करना बाक़ी सारा काम रोक देगा।
- पूर्णता संचयी इवेंट (एक index या offset आगे बढ़ना) से ट्रिगर होती है जो एक साथ कई requests संतुष्ट कर सकते हैं।

## कब उपयोग न करें

- सर्वर स्थानीय स्टेट से तुरंत उत्तर दे सकता है। एक waiting list केवल लेखा-जोखा जोड़ती है।
- responses एक अकेली downstream कॉल से आते हैं जिसकी आपका runtime पहले से कुछ भी रोके बिना प्रतीक्षा कर सकता है, और कोई संचयी पूर्णता नहीं। एक [टाइमआउट](../टाइमआउट/) के साथ एक सादा promise पर्याप्त है।
- प्रतीक्षा सर्वर के बजाय client को करनी चाहिए, उदाहरण के लिए मिनटों लेने वाले jobs के लिए। इसके बजाय एक status URL लौटाएँ, जैसे [एसिंक्रोनस रिक्वेस्ट-रिप्लाई](../एसिंक्रोनस-रिक्वेस्ट-रिप्लाई/) में।
- आपको एक messaging सिस्टम में कई उत्तरों की सामग्री को एक संदेश में जोड़ना है। वह एक [एग्रीगेटर](../एग्रीगेटर/) या [स्कैटर-गैदर](../स्कैटर-गैदर/) है, जो एक सर्वर के अंदर के बजाय संदेश स्तर पर काम करते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सर्वर threads और अपडेट queue कभी दूसरे nodes पर नहीं रुकते | प्रबंधित करने को अतिरिक्त स्टेट: प्रविष्टियाँ, समय-सीमाएँ, sweeper |
| एक स्वीकृति कई requests को कुशलता से पूरा करती है | timeouts अस्पष्ट हैं: client के हार मानने के बाद भी write commit हो सकता है |
| समय-सीमाएँ लागू करने और memory सीमित करने का स्वाभाविक स्थान | नेतृत्व बदलाव या shutdown पर सभी प्रविष्टियाँ सही ढंग से विफल करनी होंगी |
| pipelining के साथ काम करता है, क्योंकि requests आगमन से स्वतंत्र रूप से पूरे होते हैं | key से sweep करने को एक क्रमित structure चाहिए; भोली सूचियाँ O(n) inserts ख़र्च करती हैं |
| निगरानी के लिए लंबित काम को देखने योग्य (आकार, आयु) बनाता है | clients को पुनःप्रयास के लिए तैयार रहना होगा, इसलिए writes idempotent होने चाहिए |

केंद्रीय तनाव प्रतिक्रियाशीलता और निश्चितता के बीच है। waiting list सर्वर को प्रतीक्षा करते हुए सेवा जारी रखने देती है, और समय-सीमा clients को हमेशा प्रतीक्षा करने से रोकती है, लेकिन एक timeout का मतलब “नहीं लिखा गया” नहीं। इसका मतलब है “समय पर पुष्टि नहीं हुई”। प्रविष्टि एक क्षण बाद भी एक quorum तक पहुँच सकती है। उस अस्पष्टता के लिए डिज़ाइन करें: हर write को एक idempotent पहचान दें, clients को सुरक्षित रूप से पुनःप्रयास करने दें, और दस्तावेज़ित करें कि एक timeout का मतलब “अज्ञात परिणाम” है, “विफलता” नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Key चुनाव।** quorum writes के लिए, log index से key करें और [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/) से पूरा करें। read-after-write या fetch requests के लिए, offset से key करें। multi-node reads के लिए, request ID से key करें और प्रति प्रविष्टि उत्तर गिनें।
- **डेटा structure।** log indexes बढ़ते हैं, इसलिए जोड़ना आमतौर पर अंत में होता है और पूर्णता सामने से हटाती है, जिसे एक deque स्थिर समय में संभालता है। मनमानी keys के लिए, एक sorted map या एक priority queue उपयोग करें। Kafka लाखों विलंबित ऑपरेशनों को सस्ते में प्रबंधित करने के लिए hierarchical timing wheels उपयोग करता है।
- **समाप्ति।** सूची बड़ी होने पर प्रति प्रविष्टि एक timer बनाने के बजाय समय-समय पर sweep करें। आयु और आकार को metrics के रूप में रिपोर्ट करें; एक बढ़ती सूची अक्सर पहला संकेत है कि एक follower पिछड़ रहा है।
- **नेतृत्व बदलाव।** जब एक leader पद छोड़ता है, तो हर लंबित प्रविष्टि को एक ऐसी त्रुटि से विफल करें जो client को नए leader के विरुद्ध पुनःप्रयास करने को कहे, जैसा उदाहरण का `stepDown` करता है। एक [जनरेशन क्लॉक](../जनरेशन-क्लॉक/) यह पता लगाने में मदद करता है कि node अब leader नहीं है।
- **responses का क्रम।** एक pipelined connection पर, responses को request क्रम में बाहर जाना पड़ सकता है। अगर प्रविष्टियाँ क्रम से बाहर पूरी होती हैं, तो पहले वालों के पूरे होने तक प्रति connection responses buffer करें।
- **टेस्टिंग।** एक घड़ी inject करें। assert करें कि स्वीकृतियाँ ठीक सही प्रविष्टियाँ पूरी करती हैं, कि समाप्त प्रविष्टियाँ अस्वीकार होती हैं, और कि `failAll` सूची को ख़ाली छोड़ता है।

## ज्ञात उपयोग

- अपाचे काफ़्का brokers `acks=all` वाले produce requests और एक न्यूनतम byte गिनती वाले fetch requests को “purgatory” में तब तक रखते हैं जब तक वे संतुष्ट न हों या time out न हों।
- ईटीसीडी जैसे Raft-आधारित सिस्टम client प्रस्तावों को संबंधित प्रविष्टि commit होने तक रखते हैं, फिर उत्तर देते हैं।
- अपाचे ज़ूकीपर का leader एक client write का उत्तर केवल तब देता है जब followers का एक quorum प्रस्ताव की स्वीकृति दे।

## संबंधित पैटर्न

- [कोरम](../कोरम/): परिभाषित करता है कि कितनी स्वीकृतियाँ एक request पूरा करती हैं।
- [हाई-वॉटर मार्क](../हाई-वॉटर-मार्क/): वह index जो, आगे बढ़ने पर, प्रतीक्षारत writes पूरे करता है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) और [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): प्रतिकृति पर प्रतीक्षा का सामान्य परिवेश।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): requests के सूची में प्रतीक्षा करते हुए संसाधन जारी रखती है।
- [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/): प्रति connection कई requests, हर एक तैयार होने पर waiting list द्वारा पूरा।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): अंतिम response को सही कॉलर तक route करता है।
- [टाइमआउट](../टाइमआउट/): हर प्रतीक्षारत प्रविष्टि को एक चाहिए।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Request Waiting List”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/request-waiting-list.html>
- Yasuhiro Matsuda, “Apache Kafka, Purgatory, and Hierarchical Timing Wheels”, Confluent blog, 2015। <https://www.confluent.io/blog/apache-kafka-purgatory-hierarchical-timing-wheels/>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Apache Kafka दस्तावेज़ीकरण, producer `acks` और consumer `fetch.min.bytes` कॉन्फ़िगरेशन। <https://kafka.apache.org/documentation/>
- George Varghese और Tony Lauck, “Hashed and Hierarchical Timing Wheels: Data Structures for the Efficient Implementation of a Timer Facility”, ACM Symposium on Operating Systems Principles, 1987।
- Wikipedia, “Quorum (distributed computing)”। <https://en.wikipedia.org/wiki/Quorum_(distributed_computing)>
