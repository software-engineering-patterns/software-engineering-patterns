---
title: सिंगुलर अपडेट क्यू
slug: सिंगुलर-अपडेट-क्यू
category: distributed-systems
kind: pattern
summary: स्टेट के एक हिस्से के हर बदलाव को एक अकेले worker द्वारा संसाधित एक queue से गुज़ारें, ताकि अपडेट एक बार में एक, क्रम में, बिना locks के हों।
aliases:
  - सिंगुलर अपडेट क्यू
  - एकल अपडेट कतार
  - Singular Update Queue
  - Single-threaded update queue
  - Single writer
tags:
  - distributed-systems
  - concurrency
  - ordering
  - state-management
related:
  - एक्टर-मॉडल
  - इवेंट-लूप
  - एक्टिव-ऑब्जेक्ट
  - प्रोड्यूसर-कंज़्यूमर
  - राइट-अहेड-लॉग
  - रिक्वेस्ट-बैच
  - रिक्वेस्ट-वेटिंग-लिस्ट
  - बैकप्रेशर
---
# सिंगुलर अपडेट क्यू

## सारांश

एक singular update queue किसी स्टेट के सभी बदलावों को एक ऐसी queue पर रखकर क्रमबद्ध करती है जिसे ठीक एक worker उपभोग करता है। कई clients समवर्ती रूप से अपडेट जमा कर सकते हैं, लेकिन worker उन्हें एक के बाद एक, जमा करने के क्रम में लागू करता है, और हर client का future उसके अपडेट के पूरा होने पर पूरा करता है। आपको एक lock की सुरक्षा और एक पूर्वानुमेय क्रम मिलता है, कॉलरों को रोके बिना और lock प्रतिस्पर्धा के बिना।

## अन्य नाम

एकल-thread अपडेट कतार (single-threaded update queue), एकल लेखक (single writer)। Joshi की सूची इसे Singular Update Queue कहती है। single writer सिद्धांत, जैसा Martin Thompson ने वर्णित किया, प्रदर्शन पक्ष से देखा गया वही विचार है।

## उद्देश्य

साझा स्टेट के अपडेट को एक निष्पादन पथ पर क्रमिक रूप से संसाधित करके सुरक्षित और क्रमित बनाएँ, जबकि कॉलरों को asynchronous रूप से काम जमा करने दें और कॉल करने वाले threads (या event loop) को मुक्त रखें।

## समस्या

एक wallet सर्विस ग्राहक शेष memory में रखती है और हर बदलाव को स्वीकृत करने से पहले एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में जोड़कर टिकाऊ बनाती है। एक debit का handler ऐसा दिखता है: शेष पढ़ो, जाँचो कि वह राशि को कवर करता है, log में एक “debited” रिकॉर्ड जोड़ो, फिर शेष अपडेट करो।

सर्विस Node.js पर चलती है, जो single-threaded है, इसलिए टीम ने माना कि कोई race नहीं हो सकती। एक है। log append asynchronous है, और जब एक debit अपने disk write की प्रतीक्षा करता है, तो event loop उसी wallet के लिए एक और debit चलाता है। दोनों 100 का शेष पढ़ते हैं, दोनों तय करते हैं कि 80 का debit ठीक है, दोनों जोड़ते हैं, और wallet माइनस 60 पर समाप्त होता है। एक multi-threaded सर्वर में वही बग बिना किसी `await` के प्रकट होता है, बस दो threads के आपस में गुँथने से।

सामान्य सुधार प्रति wallet एक lock है। locks काम करते हैं, लेकिन अपनी परेशानी लाते हैं: कॉलर रुकते हैं या उन्हें स्वयं queue करना पड़ता है, disk I/O के पार lock रखना प्रतिस्पर्धा बढ़ाता है, अलग क्रम में लिए दो locks deadlock करते हैं, और जिस क्रम में प्रतीक्षारत कॉलर lock प्राप्त करते हैं वह अक्सर अनिर्दिष्ट है। log को, इस बीच, एक सुपरिभाषित क्रम में प्रविष्टियाँ चाहिए ताकि एक crash के बाद उसे फिर से चलाना ठीक वही शेष फिर से बनाए।

## संदर्भ और प्रभावी कारक

- **समवर्ती उत्पादक।** requests एक साथ कई connections, threads, या async tasks पर आते हैं।
- **अपरिवर्तनीय नियम reads और writes में फैले हैं।** “शेष कभी ऋणात्मक नहीं होता” के लिए जाँच और write को बीच में और कुछ के बिना होना आवश्यक है।
- **क्रम निर्धारक होना चाहिए।** एक write-ahead log, एक प्रतिकृत state machine, या एक audit trail को अपडेट का एक अकेला total order चाहिए।
- **कॉलरों को नहीं रुकना चाहिए।** एक event loop में, रुकना सब कुछ रोकता है; एक thread pool में, रुके threads बर्बाद क्षमता हैं।
- **locks को सही करना कठिन है।** lock क्रम, lock granularity, और asynchronous सीमाओं के पार lock दायरा बग्स के क्लासिक सोर्स हैं।
- **एक worker एक throughput छत है।** क्रमिक संसाधन throughput को उतने तक सीमित करता है जितना एक worker कर सकता है, इसलिए हर अपडेट छोटा होना चाहिए, या धीमा हिस्सा batch होना चाहिए।

## समाधान

स्टेट को एक मालिक दें: एक worker जो उसे संशोधित करने की अनुमति वाला एकमात्र कोड है। स्टेट बदलना चाहने वाला हर कॉलर बदलाव को एक request के रूप में लपेटता है, उसे मालिक की queue पर रखता है, और परिणाम के लिए एक future (TypeScript में, एक `Promise`) प्राप्त करता है। worker queue से requests एक-एक करके लेता है, हर एक को स्टेट पर लागू करता है, और उसका future पूरा करता है।

प्रतिभागी हैं:

- **Clients**: अपडेट requests जमा करते हैं और उनके परिणामों की प्रतीक्षा करते हैं। वे कभी स्टेट को सीधे नहीं छूते।
- **Queue**: requests का एक first-in, first-out buffer, सीमित ताकि requests की बाढ़ असीमित memory वृद्धि के बजाय [बैकप्रेशर](../बैकप्रेशर/) बने।
- **Worker**: एकल उपभोक्ता। यह हर request के लिए अपडेट handler क्रम में चलाता है। केवल worker स्टेट बदलता है।
- **स्टेट**: संरक्षित किया जा रहा डेटा, जैसे in-memory शेष, एक log, या cluster metadata।
- **पूर्णता**: प्रति request एक future या callback, worker द्वारा परिणाम के साथ resolve।

क्योंकि केवल एक worker स्टेट छूता है, कोई अपडेट एक आधे-पूरे दूसरे अपडेट को नहीं देख सकता, और queue क्रम ही अपडेट क्रम है। यह ठीक एक उपभोक्ता के साथ [producer-consumer](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem) व्यवस्था है, और वही विचार एक [एक्टर मॉडल](../एक्टर-मॉडल/) mailbox और एक [इवेंट लूप](../इवेंट-लूप/) का आधार है।

एक उपयोगी परिष्कार यह है कि worker को वर्तमान में queue की हर चीज़ निकालने दें, उसे लागू करने दें, और फिर उनके सभी futures पूरे करने से पहले पूरे समूह के लिए एक महँगा चरण (एक log flush) करने दें। वह सर्वर-पक्ष [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/) है, जिसे group commit भी कहा जाता है।

## संरचना

```mermaid
flowchart LR
    C1[Client 1] -->|submit| Q[(Bounded FIFO queue)]
    C2[Client 2] -->|submit| Q
    C3[Client 3] -->|submit| Q
    Q -->|take one at a time| W[Single worker]
    W -->|apply| S[(State and write-ahead log)]
    W -.->|resolve future| C1
    W -.->|resolve future| C2
    W -.->|resolve future| C3
```

clients समवर्ती रूप से जमा करते हैं और तुरंत एक future वापस पाते हैं। queue एक क्रम तय करती है। अकेला worker हर request को स्टेट पर लागू करता है, किसी भी टिकाऊ write सहित, और फिर मेल खाता future resolve करता है। clients कभी एक-दूसरे से प्रतिस्पर्धा नहीं करते, क्योंकि उनमें से कोई स्टेट नहीं छूता।

## उदाहरण

नीचे की queue asynchronous handlers को क्रमबद्ध करती है। यह सामान्य, सीमित है, और requests को समूहों में निकालती है ताकि handler प्रति समूह एक बार log flush कर सके।

```typescript
export class QueueFullError extends Error {
  constructor() {
    super("update queue is full");
    this.name = "QueueFullError";
  }
}

interface Item<Req, Res> {
  request: Req;
  resolve: (result: Res) => void;
  reject: (error: Error) => void;
}

export class SingularUpdateQueue<Req, Res> {
  private readonly items: Item<Req, Res>[] = [];
  private running = false;

  constructor(
    // Applies a group of requests in order and returns one outcome per request.
    private readonly handleGroup: (requests: Req[]) => Promise<(Res | Error)[]>,
    private readonly capacity = 10_000,
    private readonly maxGroupSize = 256,
  ) {}

  submit(request: Req): Promise<Res> {
    if (this.items.length >= this.capacity) return Promise.reject(new QueueFullError());
    return new Promise<Res>((resolve, reject) => {
      this.items.push({ request, resolve, reject });
      if (!this.running) void this.run();
    });
  }

  private async run(): Promise<void> {
    this.running = true;
    try {
      while (this.items.length > 0) {
        const group = this.items.splice(0, this.maxGroupSize);
        try {
          const outcomes = await this.handleGroup(group.map((i) => i.request));
          group.forEach((item, n) => {
            const outcome = outcomes[n];
            if (outcome instanceof Error) item.reject(outcome);
            else item.resolve(outcome as Res);
          });
        } catch (error) {
          const reason = error instanceof Error ? error : new Error(String(error));
          for (const item of group) item.reject(reason);
        }
      }
    } finally {
      this.running = false;
    }
  }
}
```

wallet सर्विस queue के ज़रिए अपने शेष की मालिक है। handler हर debit को उसी समूह में पहले के requests द्वारा पहले से बदले शेष के विरुद्ध जाँचता है, सभी स्वीकृत records जोड़ता है, एक बार flush करता है, और केवल तब नए शेष प्रकाशित करता है।

```typescript
type WalletCommand =
  | { type: "credit"; walletId: string; amountCents: number }
  | { type: "debit"; walletId: string; amountCents: number };

interface LedgerRecord { walletId: string; deltaCents: number; at: string }

interface DurableLog {
  append(records: LedgerRecord[]): Promise<void>; // writes and fsyncs
}

class InsufficientFundsError extends Error {}

export class WalletService {
  private readonly balances = new Map<string, number>();
  private readonly updates: SingularUpdateQueue<WalletCommand, number>;

  constructor(private readonly log: DurableLog) {
    this.updates = new SingularUpdateQueue((commands) => this.apply(commands));
  }

  credit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "credit", walletId, amountCents });
  }

  debit(walletId: string, amountCents: number): Promise<number> {
    return this.updates.submit({ type: "debit", walletId, amountCents });
  }

  balanceOf(walletId: string): number {
    return this.balances.get(walletId) ?? 0;
  }

  private async apply(commands: WalletCommand[]): Promise<(number | Error)[]> {
    const working = new Map<string, number>();
    const records: LedgerRecord[] = [];
    const outcomes: (number | Error)[] = [];
    const at = new Date().toISOString();

    for (const command of commands) {
      const current = working.get(command.walletId) ?? this.balanceOf(command.walletId);
      const delta = command.type === "credit" ? command.amountCents : -command.amountCents;
      if (current + delta < 0) {
        outcomes.push(new InsufficientFundsError(`wallet ${command.walletId} has ${current}`));
        continue;
      }
      working.set(command.walletId, current + delta);
      records.push({ walletId: command.walletId, deltaCents: delta, at });
      outcomes.push(current + delta);
    }

    await this.log.append(records); // one flush for the whole group
    for (const [walletId, balance] of working) this.balances.set(walletId, balance);
    return outcomes;
  }
}

declare const ledgerLog: DurableLog;
const wallets = new WalletService(ledgerLog);
await wallets.credit("w-17", 100_00);

const results = await Promise.allSettled([
  wallets.debit("w-17", 80_00),
  wallets.debit("w-17", 80_00), // rejected: the first debit already took the funds
]);
console.log(results.map((r) => r.status)); // [ "fulfilled", "rejected" ]
```

दो debits ठीक समस्या की तरह दौड़ते हैं, लेकिन अब वे आपस में नहीं गुँथ सकते। दूसरा पहले द्वारा छोड़ा शेष देखता है, और log records को उसी क्रम में रखता है जिसमें वे लागू हुए। अगर log append throw करता है, तो कोई शेष नहीं बदलता और समूह में हर request अस्वीकार होता है, इसलिए memory और disk कभी असहमत नहीं होते।

## कब उपयोग करें

- कई समवर्ती requests एक ही स्टेट को संशोधित करते हैं, और अपरिवर्तनीय नियमों में उसे पढ़ना और फिर लिखना शामिल है।
- अपडेट को एक निर्धारक क्रम में लागू और log करना होगा, जैसे एक write-ahead log या एक प्रतिकृत state machine में।
- आप सूक्ष्म locking से बचना चाहते हैं, ख़ासकर asynchronous I/O के पार जहाँ एक lock रखना अटपटा है।
- हर अपडेट छोटा है, या धीमा हिस्सा (एक disk flush, एक नेटवर्क send) अपडेट के एक समूह द्वारा साझा किया जा सकता है।
- आप cluster metadata प्रबंधन, एक log appender, एक सहमति state machine, या एक प्रति-entity actor बना रहे हैं।

## कब उपयोग न करें

- अपडेट स्वतंत्र हैं और अलग डेटा छूते हैं, इसलिए समानांतर संसाधन सुरक्षित और तेज़ होगा। सब कुछ के लिए एक queue के बजाय स्टेट को विभाजित करें और हर partition को अपनी queue दें।
- अलग अपडेट धीमे हैं और batch नहीं किए जा सकते, इसलिए एक worker एक bottleneck बनता है और queue latency फट जाती है।
- काम अधिकतर पढ़ना है। reads को लेखक से गुज़ारना बिना सुरक्षा लाभ के latency जोड़ता है; पाठकों को worker द्वारा प्रकाशित एक अपरिवर्तनीय snapshot देखने दें।
- एक डेटाबेस ट्रांज़ैक्शन पहले से आपको ज़रूरी अलगाव देता है, और स्टेट उस डेटाबेस में रहती है, आपकी प्रक्रिया में नहीं।
- आपको कॉलरों के बीच प्राथमिकता या निष्पक्षता चाहिए। एक सादी first-in, first-out queue कोई भी नहीं देती।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| संरक्षित स्टेट पर कोई locks नहीं, कोई deadlocks नहीं, कोई खोए अपडेट नहीं | throughput एक worker से सीमित |
| अपडेट का एक अकेला, निर्धारक क्रम | एक धीमा अपडेट उसके पीछे हर अपडेट को विलंबित करता है |
| कॉलर non-blocking रहते हैं और एक future पाते हैं | queue गहराई भार के तहत latency जोड़ती है; सीमाएँ और निगरानी चाहिए |
| group commit और batching का स्वाभाविक बिंदु | worker में एक त्रुटि प्रति item संभाली न जाए तो उसके पीछे queue की हर चीज़ को प्रभावित करती है |
| तर्क करने और निर्धारक रूप से टेस्ट करने में आसान | नवीनतम स्टेट चाहने वाले reads को या तो queue होना होगा या थोड़ा बासी snapshot स्वीकार करना होगा |

केंद्रीय तनाव सरलता और क्रम बनाम समानांतरता है। एक worker शुद्धता को देखना आसान बनाता है और आपको वह क्रम देता है जो logs और replicas को चाहिए, लेकिन यह throughput पर एक छत रखता है। सामान्य बचाव shard करना है: प्रति partition, प्रति खाता, या प्रति key श्रेणी एक queue, ताकि हर queue सरल रहे और पूरा सिस्टम समानांतर चले। एक queue के भीतर, हर चरण छोटा रखें और धीमे काम (I/O) को एक समूहित चरण में ले जाएँ जो प्रति batch एक बार चलता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Singular Update Queue बनाम locks।** एक [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/) कॉलरों से एक lock की प्रतीक्षा करवाकर स्टेट की रक्षा करता है। queue कॉलरों से काम सौंपवाकर स्टेट की रक्षा करती है। दूसरा lock क्रम बग्स से बचता है और asynchronous कोड के लिए उपयुक्त है।
- **Singular Update Queue बनाम Actor Model और Active Object।** एक [एक्टर मॉडल](../एक्टर-मॉडल/) actor एक पहचान और एक mailbox वाली एक singular update queue है, लाखों instances तक बढ़ाई गई। एक [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/) वही queue एक method-call interface के पीछे रखता है। यह पैटर्न वह न्यूनतम तंत्र है जिस पर दोनों निर्भर हैं।
- **queue सीमित करें।** एक असीमित queue memory समाप्त होने तक अधिभार छिपाती है। queue भरी होने पर एक स्पष्ट त्रुटि से अस्वीकार करें, या उत्पादक को रोकें।
- **worker के अंदर दूसरे nodes की प्रतीक्षा न करें।** अगर एक अपडेट को followers के उत्तर चाहिए, तो उसे रिकॉर्ड करें, worker को queue पर लौटाएँ, और client का future एक [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/) में रखें। अन्यथा एक धीमा follower हर अपडेट रोकता है।
- **पाठकों के लिए अपरिवर्तनीय snapshots प्रकाशित करें।** हर समूह के बाद, worker एक जमी कॉपी (या एक स्थायी डेटा structure) प्रकाशित कर सकता है जिसे पाठक queue किए बिना उपयोग करते हैं।
- **queues की pipelines।** बड़े सिस्टम कई एकल-worker चरणों को श्रृंखलाबद्ध करते हैं, हर एक अपनी queue के साथ: parse, लागू, स्थायी, उत्तर। ZooKeeper की request processor श्रृंखला इस आकार का अनुसरण करती है।
- **टेस्टिंग।** क्योंकि worker एकमात्र परिवर्तक है, आप requests का एक अनुक्रम देकर और परिणामों और परिणामी स्टेट पर assert करके इसे टेस्ट कर सकते हैं, बिना races या sleeps के।

## ज्ञात उपयोग

- एलमैक्स आर्किटेक्चर अपना बिज़नेस लॉजिक Disruptor ring buffer से पोषित एक अकेले thread पर चलाता है, जैसा Martin Fowler ने वर्णित किया।
- रेडिस commands एक अकेले मुख्य thread पर चलाता है, यही कारण है कि हर command atomic है।
- अपाचे ज़ूकीपर requests को request processors की एक श्रृंखला से संसाधित करता है, हर एक अपनी queue और thread के साथ।
- अपाचे काफ़्का का controller, Kafka 1.1 में पुनर्डिज़ाइन के बाद से, एक single-threaded इवेंट queue से controller इवेंट संसाधित करता है।
- ईटीसीडी का Raft कार्यान्वयन Raft state machine को एक goroutine से चलाता है जो channels पर प्रस्ताव और संदेश प्राप्त करता है।
- नोड.जेएस event loop स्वयं JavaScript कोड के लिए एक singular update queue है; समस्या का बग दिखाता है कि handlers के I/O की प्रतीक्षा करने पर यह क्यों पर्याप्त नहीं।

## संबंधित पैटर्न

- [एक्टर मॉडल](../एक्टर-मॉडल/): विचार को mailboxes वाले कई स्वतंत्र single-threaded actors तक सामान्यीकृत करता है।
- [एक्टिव ऑब्जेक्ट](../एक्टिव-ऑब्जेक्ट/): एक singular update queue को एक साधारण object interface के पीछे छिपाता है।
- [इवेंट लूप](../इवेंट-लूप/): एक single-threaded dispatcher; एक singular update queue अक्सर एक पर बनाई जाती है।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): सामान्य queueing व्यवस्था; यहाँ ठीक एक उपभोक्ता के साथ।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): प्रविष्टियों का एक अकेला क्रम चाहिए, जो queue देती है।
- [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/): एक समूह निकालता और एक बार flush करता worker सर्वर-पक्ष batching है।
- [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/): दूसरे nodes पर निर्भर responses को रखता है ताकि worker कभी प्रतीक्षा न करे।
- [बैकप्रेशर](../बैकप्रेशर/): एक सीमित queue वह है जिससे worker उत्पादकों पर वापस धकेलता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Singular Update Queue”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/singular-update-queue.html>
- Martin Fowler, “The LMAX Architecture”, martinfowler.com, 2011। <https://martinfowler.com/articles/lmax.html>
- LMAX, Disruptor दस्तावेज़ीकरण। <https://lmax-exchange.github.io/disruptor/>
- Martin Thompson, “Single Writer Principle”, Mechanical Sympathy blog, 2011।
- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Wikipedia, “Producer-consumer problem”। <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
