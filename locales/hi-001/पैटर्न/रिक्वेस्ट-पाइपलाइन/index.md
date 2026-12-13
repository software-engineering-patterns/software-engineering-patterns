---
title: रिक्वेस्ट पाइपलाइन
slug: रिक्वेस्ट-पाइपलाइन
category: distributed-systems
kind: pattern
summary: हर response की प्रतीक्षा किए बिना एक connection पर कई requests भेजें, ताकि नेटवर्क round trips जुड़ने के बजाय अतिव्याप्त हों।
aliases:
  - रिक्वेस्ट पाइपलाइन
  - अनुरोध पाइपलाइन
  - Request Pipeline
  - Pipelining
  - Pipelined requests
tags:
  - distributed-systems
  - networking
  - latency
  - throughput
related:
  - सिंगल-सॉकेट-चैनल
  - रिक्वेस्ट-बैच
  - सिंगुलर-अपडेट-क्यू
  - रिक्वेस्ट-वेटिंग-लिस्ट
  - कोरिलेशन-आइडेंटिफ़ायर
  - बैकप्रेशर
  - रेप्लिकेटेड-लॉग
  - लीडर-और-फ़ॉलोअर
---
# रिक्वेस्ट पाइपलाइन

## सारांश

एक request pipeline एक client को पिछले request का response आने से पहले अगला request तार पर डालने देती है। requests और responses अभी भी एक क्रमित connection पर यात्रा करते हैं, लेकिन round trips अतिव्याप्त होते हैं, इसलिए throughput नेटवर्क latency के बजाय bandwidth और सर्वर गति से सीमित होता है। उड़ान में requests की संख्या पर एक सीमा client को सर्वर पर हावी होने से रोकती है।

## अन्य नाम

पाइपलाइनिंग (pipelining), पाइपलाइन किए अनुरोध (pipelined requests)। HTTP/1.1 इसी विचार को [HTTP pipelining](https://en.wikipedia.org/wiki/HTTP_pipelining) कहता है; Redis इसे “pipelining” के रूप में दस्तावेज़ित करता है।

## उद्देश्य

एक लंबे round-trip समय वाले connection पर एक साथ कई requests उड़ान में रखकर throughput सुधारें और end-to-end latency घटाएँ, जबकि उस क्रम को सुरक्षित रखें जिसमें वे भेजे गए और यह सीमित करें कि कितना अस्वीकृत काम जमा हो सकता है।

## समस्या

एक प्रतिकृत ऑर्डर डेटाबेस की कल्पना करें। leader हर स्वीकृत ऑर्डर को अपने [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में जोड़ता है और फिर नई प्रविष्टियाँ हर follower को भेजता है। सबसे सरल प्रतिकृति loop प्रविष्टियों का एक batch भेजता है, follower की स्वीकृति की प्रतीक्षा करता है, और केवल तब अगला भेजता है।

leader और एक follower 2 मिलीसेकंड के [round-trip time](https://en.wikipedia.org/wiki/Round-trip_delay) के साथ अलग उपलब्धता क्षेत्रों में बैठे हैं। follower को एक batch अपने log में जोड़ने में लगभग 0.2 मिलीसेकंड लगते हैं। सख़्त request और response के साथ, leader उस follower को प्रति सेकंड अधिकतम 500 batches भेज सकता है, और connection अपने समय का लगभग 90% निष्क्रिय बिताता है, packets के नेटवर्क पार करने की प्रतीक्षा में। ऑर्डर के एक उछाल के तहत, प्रविष्टियाँ leader पर कतार में लगती हैं, commit latency चढ़ती है, और कोई CPU, disk, या bandwidth में bottleneck नहीं पा सकता। bottleneck प्रतीक्षा है।

अधिक connections खोलना latency छिपाएगा, लेकिन follower को प्रविष्टियाँ log क्रम में लागू करनी होंगी। कई connections उन्हें क्रम से बाहर पहुँचाएँगे और follower को पुनर्क्रमित करने, buffer करने, और अंतराल पहचानने को मजबूर करेंगे। आप जो चाहते हैं वह एक क्रमित connection (एक [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/)) रखना और हर भेजने के बाद प्रतीक्षा करना बंद करना है।

## संदर्भ और प्रभावी कारक

- **latency हावी है।** जब round-trip समय सर्वर द्वारा हर request पर बिताए समय से बहुत बड़ा है, तो सख़्त request और response के तहत connection अधिकतर निष्क्रिय है।
- **क्रम मायने रखता है।** प्रतिकृति, log shipping, और कई stateful protocols को requests उसी क्रम में संसाधित चाहिए जिसमें वे जारी किए गए। एक अकेला connection आपको वह क्रम मुफ़्त देता है।
- **सर्वर की memory सीमित है।** उड़ान में हर request दोनों पक्षों पर buffers घेरता है। असीमित pipelining एक धीमे सर्वर को एक memory समस्या में बदलती है।
- **विफलताओं का श्रेय देना कठिन है।** जब दस requests उड़ान में हों और connection गिरे, तो client को तय करना होगा कि उनमें से किसने प्रभाव डाला।
- **Head-of-line blocking।** एक क्रमित connection पर, एक धीमा request उसके पीछे हर response को विलंबित करता है। [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking) देखें।
- **कॉल करने वाले कोड की सरलता।** कॉल करने वाले `await send(request)` लिखना चाहते हैं और windows और अनुक्रम संख्याओं के बारे में तर्क नहीं करना चाहते।

## समाधान

भेजने को प्राप्त करने से अलग करें। client requests तैयार होते ही connection पर लिखता है, जब तक अनुत्तरित requests की संख्या एक सीमा, **अधिकतम उड़ान में requests**, से नीचे रहे। एक अलग पाठक responses आते ही उपभोग करता है और मेल खाते लंबित request को पूरा करता है। जब सीमा पहुँच जाती है, तो नए requests एक स्थानीय queue में तब तक प्रतीक्षा करते हैं जब तक एक response एक slot मुक्त न करे।

प्रतिभागी हैं:

- **कॉलर**: वह कोड जो requests जारी करता है और उनके परिणामों की प्रतीक्षा करता है।
- **Pipelined client**: connection, उड़ान-में तालिका, और प्रतीक्षा queue का मालिक है। यह हर request को एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) सौंपता है ताकि responses मिलाए जा सकें भले ही protocol उन्हें क्रम से बाहर अनुमति दे।
- **प्रेषक**: उड़ान-में गिनती सीमा से नीचे रहते हुए connection पर requests लिखता है।
- **प्राप्तकर्ता**: responses पढ़ता है, हर एक को उसके लंबित request से मिलाता है, उसे पूरा करता है, और एक slot मुक्त करता है।
- **सर्वर**: connection से requests आगमन क्रम में संसाधित करता है और उसी क्रम में responses लिखता है। सर्वर पक्ष पर, एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) एक स्वाभाविक फ़िट है, क्योंकि यह requests एक-एक करके क्रम में संसाधित करता है।

उड़ान-में सीमा एक sliding window है, वही विचार जो TCP अपनी congestion window के लिए उपयोग करता है। इसे लगभग उतने requests पर सेट करें जितने सर्वर एक round trip के दौरान पूरे कर सकता है। [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) के अनुसार, throughput उड़ान में requests की संख्या को हर एक के सिस्टम में बिताए समय से भाग देने के बराबर है, इसलिए 2 मिलीसेकंड round trip पर 10 की एक window प्रति सेकंड 5,000 तक requests अनुमति देती है, pipelining के बिना 500 की तुलना में।

## संरचना

```mermaid
sequenceDiagram
    participant C as Pipelined client
    participant S as Server
    C->>S: request 1
    C->>S: request 2
    C->>S: request 3
    Note over C: window of 3 is full, request 4 waits locally
    S-->>C: response 1
    C->>S: request 4
    S-->>C: response 2
    S-->>C: response 3
    S-->>C: response 4
```

client तीन requests लगातार भेजता है। जब window भर जाती है, तो request 4 client की queue में प्रतीक्षा करता है। जैसे ही response 1 आता है, एक slot खुलता है और request 4 निकलता है, जबकि responses 2 और 3 अभी भी नेटवर्क पार कर रहे हैं। सर्वर इस client से कभी तीन से अधिक अनुत्तरित requests नहीं देखता, और वह उन्हें उसी क्रम में संभालता है जिसमें वे पहुँचे।

## उदाहरण

नीचे का client किसी भी क्रमित, framed transport (लंबाई-उपसर्ग frames वाला एक TCP socket, एक WebSocket, या एक test double) पर काम करता है। यह हर request को एक correlation ID से टैग करता है, अधिकतम `maxInFlight` requests बकाया रखता है, बाक़ी को queue करता है, और connection बंद होने पर सब कुछ लंबित विफल करता है।

```typescript
export interface Frame {
  correlationId: number;
  payload: unknown;
}

export interface FramedTransport {
  send(frame: Frame): void;
  onFrame(handler: (frame: Frame) => void): void;
  onClose(handler: (reason: Error) => void): void;
}

interface Pending {
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

interface Queued {
  payload: unknown;
  resolve: (payload: unknown) => void;
  reject: (error: Error) => void;
}

export class PipelinedClient {
  private nextId = 1;
  private readonly inFlight = new Map<number, Pending>();
  private readonly waiting: Queued[] = [];
  private closedWith: Error | undefined;

  constructor(
    private readonly transport: FramedTransport,
    private readonly maxInFlight = 16,
    private readonly maxQueued = 1_000,
    private readonly timeoutMs = 5_000,
  ) {
    transport.onFrame((frame) => this.handleResponse(frame));
    transport.onClose((reason) => this.failAll(reason));
  }

  request<T>(payload: unknown): Promise<T> {
    if (this.closedWith) return Promise.reject(this.closedWith);
    if (this.waiting.length >= this.maxQueued) {
      return Promise.reject(new Error("pipeline queue full; slow down"));
    }
    return new Promise<T>((resolve, reject) => {
      this.waiting.push({ payload, resolve: resolve as (p: unknown) => void, reject });
      this.drain();
    });
  }

  get outstanding(): number {
    return this.inFlight.size;
  }

  private drain(): void {
    while (this.inFlight.size < this.maxInFlight && this.waiting.length > 0) {
      const next = this.waiting.shift()!;
      const correlationId = this.nextId++;
      const timer = setTimeout(
        () => this.failAll(new Error(`request ${correlationId} timed out`)),
        this.timeoutMs,
      );
      this.inFlight.set(correlationId, { resolve: next.resolve, reject: next.reject, timer });
      this.transport.send({ correlationId, payload: next.payload });
    }
  }

  private handleResponse(frame: Frame): void {
    const pending = this.inFlight.get(frame.correlationId);
    if (!pending) return; // late response after a timeout; ignore
    this.inFlight.delete(frame.correlationId);
    clearTimeout(pending.timer);
    pending.resolve(frame.payload);
    this.drain();
  }

  // On an ordered channel, one lost response means the stream is unreliable:
  // fail everything and let the caller reconnect and resend.
  private failAll(reason: Error): void {
    this.closedWith = reason;
    for (const pending of this.inFlight.values()) {
      clearTimeout(pending.timer);
      pending.reject(reason);
    }
    this.inFlight.clear();
    for (const queued of this.waiting.splice(0)) queued.reject(reason);
  }
}
```

यहाँ एक leader ऑर्डर log प्रविष्टियों की एक follower तक प्रतिकृति बनाता है। वह अब अगला batch भेजने से पहले हर स्वीकृति की प्रतीक्षा नहीं करता, फिर भी प्रविष्टियाँ log क्रम में पहुँचती हैं क्योंकि वे एक connection साझा करती हैं।

```typescript
interface LogEntry { index: number; term: number; command: { type: "PlaceOrder"; orderId: string } }
interface AppendRequest { kind: "append"; leaderTerm: number; entries: LogEntry[] }
interface AppendResponse { success: boolean; matchIndex: number }

class FollowerReplicator {
  private matchIndex = 0;

  constructor(private readonly client: PipelinedClient, private readonly term: number) {}

  async replicate(entries: LogEntry[]): Promise<void> {
    const response = await this.client.request<AppendResponse>({
      kind: "append",
      leaderTerm: this.term,
      entries,
    } satisfies AppendRequest);
    if (!response.success) throw new Error(`follower rejected entries at ${entries[0]?.index}`);
    this.matchIndex = Math.max(this.matchIndex, response.matchIndex);
  }

  get acknowledgedUpTo(): number {
    return this.matchIndex;
  }
}

declare const transport: FramedTransport;
declare function nextEntriesFromLog(): AsyncIterable<LogEntry[]>;

const replicator = new FollowerReplicator(new PipelinedClient(transport, 8), 42);
const inFlight: Promise<void>[] = [];
for await (const batch of nextEntriesFromLog()) {
  inFlight.push(replicator.replicate(batch)); // do not await here: that would undo the pipeline
}
await Promise.all(inFlight);
console.log(`follower acknowledged up to index ${replicator.acknowledgedUpTo}`);
```

loop जानबूझकर हर कॉल की प्रतीक्षा नहीं करता। client में 8 की window, loop नहीं, तय करती है कि कितने batches बकाया हैं। `maxQueued` सीमा [बैकप्रेशर](../बैकप्रेशर/) संकेत है: जब follower बहुत पीछे गिरता है, तो `request` अस्वीकार करता है और leader अपना सेवन धीमा कर सकता है या follower को पिछड़ा चिह्नित कर सकता है।

## कब उपयोग करें

- client और सर्वर के बीच round-trip समय प्रति request सर्वर के संसाधन समय की तुलना में बड़ा है, जैसे cross-zone या cross-region links में।
- एक connection पर requests को क्रम में संसाधित होना होगा, इसलिए समानांतर connections खोलना शुद्धता तोड़ेगा।
- एक leader followers तक एक log की प्रतिकृति बनाता है और क्रम छोड़े बिना उच्च throughput चाहता है।
- एक client एक सर्वर को कई छोटे, स्वतंत्र commands जारी करता है जो उन्हें जल्दी संभालता है, जैसे एक key-value भंडार या cache।
- आप पहले से एक [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/) उपयोग करते हैं और उसे निष्क्रिय बैठने से रोकना चाहते हैं।

## कब उपयोग न करें

- हर request पिछले के परिणाम पर निर्भर है (एक मान पढ़ो, फिर तय करो क्या लिखना है)। उत्तर आने तक कुछ भी उड़ान में नहीं हो सकता।
- सर्वर एक connection पर क्रम-में संसाधन की गारंटी नहीं देता और protocol में कोई correlation identifiers नहीं। तब pipelining बेमेल responses देती है।
- requests की बहुत भिन्न लागतें हैं, इसलिए आगे एक धीमा उसके पीछे कई तेज़ वालों को रोकेगा। इसके बजाय स्वतंत्र streams वाला एक multiplexed protocol उपयोग करें।
- requests [idempotent](https://en.wikipedia.org/wiki/Idempotence) नहीं हैं और आप एक connection विफलता के बाद नहीं बता सकते कि उनमें से कौन लागू हुए।
- round-trip समय बहुत छोटे हैं (एक ही host, एक ही rack) और अतिरिक्त स्टेट इसके लायक़ नहीं।
- आपको कम प्रतीक्षाओं के बजाय कम संदेश चाहिए। requests को एक संदेश में जोड़ना एक [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| throughput अब प्रति round trip एक request से सीमित नहीं | अधिक client स्टेट: उड़ान-में तालिका, प्रतीक्षा queue, timers |
| एक connection पर request क्रम रखता है | Head-of-line blocking: एक धीमा response उसके पीछे हर response को विलंबित करता है |
| जब सर्वर क्रम में संसाधित करता है तो मौजूदा request और response protocols के साथ काम करता है | एक connection विफलता के बाद, कई उड़ान-में requests का परिणाम अज्ञात है |
| एक समायोज्य window स्वाभाविक प्रवाह नियंत्रण देती है | बहुत बड़ी window सर्वर memory बर्बाद करती है और पुनर्प्राप्ति लंबी करती है |
| और भी ऊँचे throughput के लिए batching के साथ अच्छी तरह जुड़ता है | त्रुटि प्रबंधन मोटा है: एक खोया response आमतौर पर पूरी pipeline विफल करता है |

केंद्रीय तनाव throughput और blast radius के बीच है। एक बड़ी window link को अधिक व्यस्त रखती है और अधिक latency सोखती है, लेकिन इसका मतलब यह भी है कि कुछ ग़लत होने पर अधिक requests अधर में हैं, अधिक memory buffers में बैठी है, और एक अकेला धीमा request उसके पीछे अधिक काम रोकता है। requests में व्यक्त अपने link के bandwidth-delay गुणनफल के पास एक window से शुरू करें, मापें, और tail latency बढ़ने पर उसे घटाएँ। idempotent handlers या अनुक्रम संख्याओं से पुनःप्रयास किए requests को सुरक्षित बनाएँ, ताकि “अंतिम स्वीकृत के बाद सब कुछ फिर भेजो” हमेशा एक सही पुनर्प्राप्ति हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Request Pipeline बनाम Request Batch।** एक [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/) कई requests को एक नेटवर्क संदेश में पैक करता है, प्रति-संदेश अतिरिक्त भार काटते हुए। एक pipeline बीच में प्रतीक्षा किए बिना अलग संदेश भेजती है, निष्क्रिय समय काटते हुए। वे पूरक हैं: Kafka producers प्रति partition records batch करते हैं और प्रति connection कई batches उड़ान में भी रखते हैं।
- **Request Pipeline बनाम Request Coalescing।** [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) समान समवर्ती requests को एक में विलय करता है। Pipelining हर request को अलग रखती है।
- **पुनःप्रयास पर क्रम।** अगर client एक विफल request का पुनःप्रयास करता है जबकि बाद वाले पहले ही सफल हो चुके, तो क्रम खो जाता है। Kafka इसे `max.in.flight.requests.per.connection` सीमित करके और, idempotent producer सक्षम होने पर, प्रति-partition अनुक्रम संख्याएँ उपयोग करके संबोधित करता है ताकि broker दोहराव और क्रम से बाहर writes अस्वीकार कर सके।
- **विफलता प्रबंधन।** एक क्रमित channel पर, सबसे सरल सही व्यवहार उदाहरण वाला है: जब कोई request time out होता है, तो connection को टूटा मानें, सभी उड़ान-में requests विफल करें, फिर से जुड़ें, और अंतिम स्वीकृत स्थान से फिर भेजें।
- **सर्वर पक्ष।** सर्वर को पिछला response लिखे जाते समय अगला request पढ़ना होगा, और उसे क्रम में उत्तर देना होगा। इसे स्टेट बदलावों के लिए एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) के साथ, और जब responses दूसरे nodes पर निर्भर हों तब एक [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/) के साथ जोड़ें।
- **टेस्टिंग।** एक in-memory transport उपयोग करें जो responses को एक नियंत्रणीय मात्रा से विलंबित करे। assert करें कि कभी `maxInFlight` से अधिक frames बकाया नहीं, कि responses सही promises resolve करते हैं, और कि transport बंद करना हर लंबित और queued कॉल अस्वीकार करता है।

## ज्ञात उपयोग

- एचटीटीपी/1.1 ने pipelining परिभाषित की (RFC 9112 यह नियम रखता है कि responses request क्रम में वापस आते हैं)। browsers ने head-of-line blocking और बगी proxies के कारण इसे अधिकतर अक्षम किया, और HTTP/2 ने इसे multiplexed streams से बदल दिया।
- रेडिस clients pipelining का समर्थन करते हैं, उत्तर पढ़ने से पहले कई commands भेजते हुए।
- अपाचे काफ़्का producers प्रति broker connection `max.in.flight.requests.per.connection` तक अस्वीकृत requests रखते हैं।
- ईटीसीडी जैसे Raft कार्यान्वयन followers को AppendEntries संदेश pipeline करते हैं, और Raft शोध-प्रबंध pipelining को एक अनुकूलन के रूप में वर्णित करता है।
- अपाचे ज़ूकीपर का leader हर स्वीकृति की प्रतीक्षा किए बिना प्रति follower एक अकेले connection पर followers को प्रस्ताव stream करता है।

## संबंधित पैटर्न

- [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/): वह क्रमित connection देता है जिस पर pipeline चलती है।
- [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/): requests को एक संदेश में समूहित करता है; pipelining अलग संदेशों को अतिव्याप्त करती है। अक्सर साथ उपयोग।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): सर्वर पर pipelined requests को एक-एक करके, क्रम में संसाधित करता है।
- [रिक्वेस्ट वेटिंग लिस्ट](../रिक्वेस्ट-वेटिंग-लिस्ट/): एक सर्वर को connection पाठक को रोके बिना, दूसरे nodes के उत्तर देने तक एक pipelined request रखने देता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): एक से अधिक बकाया होने पर responses को requests से मिलाता है।
- [बैकप्रेशर](../बैकप्रेशर/): window और queue सीमाएँ एक backpressure तंत्र हैं।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) और [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): pipelined प्रतिकृति का सबसे आम परिवेश।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Request Pipeline”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/request-pipeline.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, USENIX Annual Technical Conference, 2014। <https://raft.github.io/raft.pdf>
- R. Fielding, M. Nottingham, और J. Reschke (संपादक), RFC 9112, “HTTP/1.1”, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9112>
- Redis दस्तावेज़ीकरण, “Redis pipelining”। <https://redis.io/docs/latest/develop/using-commands/pipelining/>
- Apache Kafka दस्तावेज़ीकरण, producer कॉन्फ़िगरेशन (`max.in.flight.requests.per.connection`, `enable.idempotence`)। <https://kafka.apache.org/documentation/>
- Wikipedia, “HTTP pipelining”। <https://en.wikipedia.org/wiki/HTTP_pipelining>
