---
title: सिंगल-सॉकेट चैनल
slug: सिंगल-सॉकेट-चैनल
category: distributed-systems
kind: pattern
summary: दो सर्वरों के बीच हर request एक दीर्घजीवी TCP connection पर भेजें ताकि requests उसी क्रम में पहुँचें और संसाधित हों जिसमें वे भेजे गए।
aliases:
  - सिंगल-सॉकेट चैनल
  - एकल-सॉकेट चैनल
  - Single-Socket Channel
tags:
  - distributed-systems
  - networking
  - ordering
  - replication
related:
  - रिक्वेस्ट-पाइपलाइन
  - रिक्वेस्ट-बैच
  - सिंगुलर-अपडेट-क्यू
  - लीडर-और-फ़ॉलोअर
  - रेप्लिकेटेड-लॉग
  - हार्टबीट
  - कनेक्शन-पूल
  - आइडेम्पोटेंट-रिसीवर
---
# सिंगल-सॉकेट चैनल

## सारांश

एक Single-Socket Channel एक सर्वर से दूसरे तक सारा संचार एक अकेले, दीर्घजीवी [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) connection पर रखता है। TCP पहले से गारंटी देता है कि bytes क्रम में, बिना अंतराल या दोहराव के पहुँचते हैं, इसलिए जब तक प्राप्तकर्ता उस connection से requests एक-एक करके पढ़ता और संभालता है, requests ठीक उसी क्रम में संसाधित होते हैं जिसमें वे भेजे गए। आपको क्रम और पुनःप्रेषण transport से मुफ़्त मिलते हैं, उन्हें स्वयं बनाए बिना।

## उद्देश्य

एक प्रेषक से एक प्राप्तकर्ता तक requests का क्रम सुरक्षित रखें, जैसे एक leader का एक follower तक log प्रविष्टियों की प्रतिकृति बनाना, सस्ते और विश्वसनीय रूप से, कई connections के पार application-स्तर अनुक्रमण के बजाय एक connection पर TCP की क्रम-में डिलीवरी पर निर्भर करके।

## समस्या

एक प्रतिकृत metadata भंडार में एक leader हर follower को append requests भेजता है: प्रविष्टि 101, फिर 102, फिर 103। पहला कार्यान्वयन एक [कनेक्शन पूल](../कनेक्शन-पूल/) और एक HTTP client उपयोग करता है, क्योंकि टीम हर दूसरी सर्विस को ऐसे ही कॉल करती है। भार के तहत, pool तीन requests के लिए तीन अलग connections देता है। प्रविष्टि 103 एक ताज़ा connection पर पहले पहुँचती है, प्रविष्टि 101 एक धीमे handshake के पीछे अटकी है, और प्रविष्टि 102 एक reset के बाद पुनःप्रयास की जाती है। follower 103, 102, 101 देखता है।

follower की सुसंगतता जाँच क्रम से बाहर appends अस्वीकार करती है, इसलिए leader पीछे हटता है और फिर भेजता है, और throughput ढह जाता है। इससे भी बुरा, एक नया commit index ढोने वाला heartbeat उस append से आगे निकल सकता है जिसका वह उल्लेख करता है। टीम HTTP के ऊपर अनुक्रम संख्याएँ, पुनर्क्रम buffers, और अंतराल पहचान जोड़ना शुरू करती है, जो TCP एक अकेले connection के भीतर पहले से जो करता है उसका एक धीमा, बगी पुनर्कार्यान्वयन है।

## संदर्भ और प्रभावी कारक

- **क्रम मायने रखता है।** प्रतिकृति, स्टेट बदलाव सूचनाएँ, और कई protocols केवल भेजने के क्रम में संसाधित होने पर सही हैं।
- **TCP क्रम देता है, लेकिन केवल प्रति connection।** दो connections दो स्वतंत्र streams हैं जिनके बीच कोई क्रम नहीं।
- **connections खोलना महँगा है।** TCP और TLS handshakes round trips जोड़ते हैं, इसलिए आप वैसे भी connections फिर से उपयोग करना चाहते हैं।
- **connections विफल होते हैं।** जब एक connection टूटता है, तो कुछ requests संसाधित हो चुके हो सकते हैं और दूसरे नहीं; प्रेषक अकेले TCP से नहीं बता सकता कि कौन से।
- **एक धीमा request बाक़ी को रोकता है।** एक stream पर सख़्त क्रम का मतलब [head-of-line blocking](https://en.wikipedia.org/wiki/Head-of-line_blocking) है।
- **throughput फिर भी मायने रखता है।** अगला request भेजने से पहले हर response की प्रतीक्षा connection बर्बाद करती है।

## समाधान

क्रम की ज़रूरत वाले सर्वरों की हर जोड़ी के बीच, ठीक एक connection खोलें और हर request उस पर भेजें। requests एक सामान्य-उद्देश्य pool को न सौंपें, और प्रति request एक नया connection न खोलें।

भेजने वाले पक्ष पर, channel socket का मालिक है। कॉल करने वाले requests queue में डालते हैं; channel उन्हें queue क्रम में socket पर लिखता है, ऐसे framed कि प्राप्तकर्ता संदेश सीमाएँ ढूँढ सके (उदाहरण के लिए, एक लंबाई उपसर्ग)। हर request एक correlation ID ढोता है ताकि responses कॉल करने वालों से मिलाए जा सकें।

प्राप्त करने वाले पक्ष पर, हर connection एक पाठक द्वारा पढ़ा जाता है जो requests को सख़्ती से क्रम में संभालता है, आमतौर पर उन्हें एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) को सौंपकर। responses उसी connection पर, उसी क्रम में वापस जाते हैं।

जब connection टूटता है, तो channel हर लंबित request को विफल करता है, एक नया connection खोलता है, और ऊपर के protocol को तय करने देता है कि क्या फिर भेजना है। उस protocol को दोहराव सहने होंगे, क्योंकि एक request संसाधित हो चुका हो सकता है भले ही उसका response खो गया। एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) में, follower की log index जाँच यह स्वाभाविक रूप से करती है; अन्यत्र, एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) करता है।

प्रतिभागी हैं:

- **Channel**: प्रति साथी एक socket का मालिक है, requests को क्रम में frame करता और लिखता है, responses मिलाता है, और reconnects संभालता है।
- **Framing**: एक लंबाई उपसर्ग या सीमांकक जो TCP के byte stream को अलग संदेशों में बदलता है।
- **Correlation IDs**: responses को उनके कॉल करने वालों को ढूँढने देते हैं, और एक खोए या बेमेल response का पता लगाना संभव बनाते हैं।
- **प्राप्तकर्ता loop**: connection से frames पढ़ता है और उन्हें क्रमिक रूप से संसाधित करता है।
- **पुनःप्रयास नीति**: connection टूटने पर विफल हुए requests के साथ ऊपरी परत क्या करती है।

## संरचना

```mermaid
sequenceDiagram
    participant L as Leader channel
    participant S as TCP connection
    participant F as Follower reader
    participant Q as Singular update queue
    L->>S: frame #1 append(101)
    L->>S: frame #2 append(102)
    L->>S: frame #3 heartbeat(commit=102)
    S->>F: #1, #2, #3 in send order
    F->>Q: handle #1, then #2, then #3
    Q-->>F: results in order
    F-->>L: responses #1, #2, #3 on the same connection
```

प्रेषक responses की प्रतीक्षा किए बिना तीन frames लिखता है। TCP उन्हें क्रम में पहुँचाता है, और follower उन्हें एक-एक करके संसाधित करता है, इसलिए commit index आगे बढ़ाने वाला heartbeat कभी उन appends से पहले लागू नहीं हो सकता जिन्हें वह कवर करता है।

## उदाहरण

उदाहरण अंतर्निहित `net` module उपयोग करते हुए Node.js के लिए एक client-पक्ष channel है। यह JSON संदेशों को एक 4-byte लंबाई उपसर्ग से frame करता है, एक reconnect के पार भेजने का क्रम सुरक्षित रखता है, और एक timed-out request को एक टूटे channel के रूप में मानता है, क्योंकि एक क्रमित stream पर एक लापता response का मतलब है कि आप अब आगे आने वाली चीज़ पर भरोसा नहीं कर सकते।

```typescript
import { createConnection, type Socket } from "node:net";

interface Frame<T = unknown> { id: number; type: string; body: T }

export class ChannelBrokenError extends Error {
  constructor(reason: string) {
    super(`channel broken: ${reason}`);
    this.name = "ChannelBrokenError";
  }
}

interface Pending {
  resolve: (body: unknown) => void;
  reject: (error: Error) => void;
  timer: NodeJS.Timeout;
}

export class SingleSocketChannel {
  private socket?: Socket;
  private connecting?: Promise<Socket>;
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  private buffered = Buffer.alloc(0);

  constructor(
    private readonly host: string,
    private readonly port: number,
    private readonly requestTimeoutMs = 5_000,
  ) {}

  async send<Res>(type: string, body: unknown): Promise<Res> {
    // Ids are assigned before any await, so they reflect call order.
    const id = this.nextId++;
    const socket = await this.connect(); // awaiting one shared promise resumes callers in call order
    return new Promise<Res>((resolve, reject) => {
      const timer = setTimeout(() => this.break(`request ${id} timed out`), this.requestTimeoutMs);
      this.pending.set(id, { resolve: resolve as (b: unknown) => void, reject, timer });
      const payload = Buffer.from(JSON.stringify({ id, type, body } satisfies Frame));
      const header = Buffer.alloc(4);
      header.writeUInt32BE(payload.length);
      socket.write(Buffer.concat([header, payload]));
    });
  }

  close(): void {
    this.break("closed by caller");
  }

  private connect(): Promise<Socket> {
    if (this.socket && !this.socket.destroyed) return Promise.resolve(this.socket);
    this.connecting ??= new Promise<Socket>((resolve, reject) => {
      const socket = createConnection({ host: this.host, port: this.port });
      socket.setNoDelay(true); // small frames should not wait for Nagle's algorithm
      socket.setKeepAlive(true, 10_000);
      socket.once("connect", () => {
        this.socket = socket;
        this.connecting = undefined;
        resolve(socket);
      });
      socket.on("data", (chunk) => this.onData(chunk));
      socket.on("error", (err) => {
        this.connecting = undefined;
        reject(new ChannelBrokenError(err.message));
        this.break(err.message);
      });
      socket.on("close", () => this.break("connection closed"));
    });
    return this.connecting;
  }

  private onData(chunk: Buffer): void {
    this.buffered = Buffer.concat([this.buffered, chunk]);
    while (this.buffered.length >= 4) {
      const length = this.buffered.readUInt32BE(0);
      if (this.buffered.length < 4 + length) return;
      const frame = JSON.parse(this.buffered.subarray(4, 4 + length).toString("utf8")) as Frame;
      this.buffered = this.buffered.subarray(4 + length);
      const waiter = this.pending.get(frame.id);
      if (!waiter) continue; // late reply to a request we already failed
      clearTimeout(waiter.timer);
      this.pending.delete(frame.id);
      waiter.resolve(frame.body);
    }
  }

  // Fail everything in flight; the next send opens a fresh connection.
  private break(reason: string): void {
    const socket = this.socket;
    this.socket = undefined;
    this.buffered = Buffer.alloc(0);
    socket?.destroy();
    for (const [id, waiter] of this.pending) {
      clearTimeout(waiter.timer);
      waiter.reject(new ChannelBrokenError(reason));
      this.pending.delete(id);
    }
  }
}
```

एक leader अपने पूरे term के लिए प्रति follower एक channel रखता है और उसके ज़रिए appends और heartbeats भेजता है। जब channel टूटता है, तो leader अनुमान नहीं लगाता कि क्या लागू हुआ; वह follower के अगले append के उत्तर को बताने देता है कि कहाँ से फिर शुरू करना है।

```typescript
interface AppendEntries { term: number; prevIndex: number; prevTerm: number; entries: unknown[]; leaderCommit: number }
interface AppendResult { term: number; success: boolean; matchIndex: number }

const followers = new Map([
  ["meta-2", new SingleSocketChannel("meta-2.internal", 7_400)],
  ["meta-3", new SingleSocketChannel("meta-3.internal", 7_400)],
]);

async function replicate(follower: string, request: AppendEntries): Promise<AppendResult | undefined> {
  try {
    return await followers.get(follower)!.send<AppendResult>("append", request);
  } catch (error) {
    if (error instanceof ChannelBrokenError) return undefined; // retry on the next heartbeat tick
    throw error;
  }
}
```

प्राप्त करने वाला पक्ष उतना ही महत्वपूर्ण है। हर connection के frames एक के बाद एक संसाधित होने चाहिए, उदाहरण के लिए एक प्रति-connection promise पर handlers को श्रृंखलाबद्ध करके (`queue = queue.then(() => handle(frame))`) या उन्हें एक single-threaded अपडेट queue पर धकेलकर। एक connection के frames को समवर्ती रूप से संभालना वह क्रम फेंक देगा जिसे देने के लिए channel मौजूद है।

## कब उपयोग करें

- एक leader followers को log प्रविष्टियाँ, heartbeats, या स्टेट बदलाव भेजता है, और उन्हें क्रम से बाहर संसाधित करना ग़लत या व्यर्थ होगा।
- एक client session को अपने requests उसी क्रम में लागू करवाने हैं जिसमें उसने उन्हें जारी किया, जैसे first-in, first-out ([FIFO](https://en.wikipedia.org/wiki/FIFO_(computing_and_electronics))) client क्रम गारंटियों के साथ।
- दो सर्वर संदेशों की एक स्थिर धारा का आदान-प्रदान करते हैं, इसलिए एक स्थायी connection handshake लागतों को परिशोधित करता है।
- आप स्वयं अनुक्रम संख्याएँ और पुनर्क्रम buffers बनाए रखने के बजाय transport-स्तर क्रम और पुनःप्रेषण चाहते हैं।

## कब उपयोग न करें

- requests स्वतंत्र हैं और क्रम मायने नहीं रखता। एक [कनेक्शन पूल](../कनेक्शन-पूल/) या कई connections अधिक समानांतरता देते हैं और head-of-line blocking से बचते हैं।
- एक धीमे request को दूसरों को विलंबित नहीं करना चाहिए। एक अकेली stream पर क्रम का मतलब है हर बाद का request प्रतीक्षा करता है।
- ट्रैफ़िक दुर्लभ और अनियमित है। एक बड़े mesh में सर्वरों की हर जोड़ी के बीच एक connection खुला रखना थोड़े लाभ के लिए file descriptors और keepalive ट्रैफ़िक ख़र्च करता है।
- आपको कई प्रेषकों के पार क्रम चाहिए। एक socket एक प्रेषक के requests क्रमबद्ध करता है; वैश्विक क्रम को एक [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/) या एक broker चाहिए।
- पथ ऐसे proxies या load balancers से गुज़रता है जो हर request को एक अलग backend पर route कर सकते हैं या clients के पार connections फिर से उपयोग कर सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| क्रम और पुनःप्रेषण TCP से मुफ़्त आते हैं | Head-of-line blocking: एक धीमा request बाद के सभी को विलंबित करता है |
| प्रति-request कोई handshake नहीं; स्थिर ट्रैफ़िक के लिए कम latency | एक connection सारी उपलब्ध bandwidth या cores उपयोग नहीं कर सकता |
| सरल तर्क: भेजने का क्रम संसाधन क्रम के बराबर है | एक टूटन के बाद, प्रेषक नहीं बता सकता कि कौन से requests संसाधित हुए |
| एक single-threaded प्राप्तकर्ता के लिए स्वाभाविक फ़िट | connection विफलता पहचान timeouts और keepalives पर निर्भर है |
| प्रति साथी एक pool से कम sockets | frames को समवर्ती रूप से संसाधित करने वाला एक बग चुपचाप क्रम तोड़ता है |

केंद्रीय तनाव क्रम और समानांतरता के बीच है। एक connection, क्रमिक रूप से पढ़ा गया, क्रम को तुच्छ और सस्ता बनाता है, लेकिन यह दो सर्वरों के बीच सब कुछ क्रमबद्ध करता है। अधिकांश सिस्टम अकेला channel रखते हैं और throughput वापस पाते हैं हर response की प्रतीक्षा किए बिना भेजकर ([रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/)) और कई छोटे requests को एक frame में पैक करके ([रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/)), connections के पार requests फैलाकर और क्रम खोकर नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्पष्ट रूप से frame करें।** TCP एक byte stream है, संदेश stream नहीं। एक लंबाई उपसर्ग सबसे सरल है; अधिकतम frame आकार सीमित करें ताकि एक भ्रष्ट लंबाई memory समाप्त न कर सके।
- **छोटे, latency-संवेदी frames के लिए Nagle बंद करें।** [Nagle's algorithm](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) छोटे writes विलंबित करता है; `setNoDelay(true)` उसे बंद करता है।
- **timeout पर channel तोड़ें।** अगर एक response लापता है, तो उसके बाद सब कुछ संदिग्ध है। connection बंद करना और नए सिरे से शुरू करना आगे छोड़ने से सरल और सुरक्षित है।
- **ऊपर के protocol को idempotent बनाएँ।** एक टूटन के दौरान उड़ान में requests लागू हुए हो सकते हैं या नहीं। log indexes, अनुक्रम संख्याएँ, या idempotency keys प्राप्तकर्ता को दोहराव अनदेखा करने देते हैं।
- **[हार्टबीट](../हार्टबीट/) संदेश उपयोग करें।** एक निष्क्रिय TCP connection OS के नोटिस करने से पहले मिनटों तक मृत हो सकता है; उसी channel पर application heartbeats इसे जल्दी पकड़ते हैं और middleboxes को उसे गिराने से रोकते हैं।
- **backpressure के साथ जोड़ें।** लंबित requests की संख्या सीमित करें ताकि एक धीमा प्राप्तकर्ता प्रेषक से असीमित डेटा buffer न करवाए।
- **Multiplexed protocols एक अलग चुनाव हैं।** HTTP/2 और QUIC एक connection पर कई स्वतंत्र streams चलाते हैं; क्रम एक stream के भीतर टिकता है, streams के पार नहीं, और QUIC जानबूझकर cross-stream head-of-line blocking से बचता है।

## ज्ञात उपयोग

- अपाचे ज़ूकीपर clients प्रति session एक TCP connection पर एक सर्वर से बात करते हैं, जो ZooKeeper की FIFO client क्रम गारंटी का आधार है।
- अपाचे काफ़्का producers प्रति broker एक connection रखते हैं; प्रति partition क्रम उस connection पर उड़ान में requests सीमित करने (`max.in.flight.requests.per.connection`) या idempotent producer सक्षम करने पर निर्भर है।
- ईटीसीडी जैसे Raft कार्यान्वयन हर साथी को दीर्घजीवी streaming connections पर संदेश भेजते हैं।
- उन्मेश जोशी *Patterns of Distributed Systems* में पैटर्न का वर्णन करते हैं, इसके उदाहरणों में ZooKeeper और Kafka के साथ।

## संबंधित पैटर्न

- [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/): हर response की प्रतीक्षा किए बिना channel पर कई requests भेजता है, throughput वापस पाते हुए।
- [रिक्वेस्ट बैच](../रिक्वेस्ट-बैच/): channel पर कई छोटे requests को एक frame में जोड़ता है।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): प्राप्तकर्ता पर channel के requests एक-एक करके संसाधित करता है।
- [लीडर और फ़ॉलोअर](../लीडर-और-फ़ॉलोअर/): सबसे आम परिवेश, leader से हर follower तक एक channel के साथ।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): appends की क्रम-में डिलीवरी पर निर्भर करता है और एक टूटन के बाद ठीक होने के लिए log indexes उपयोग करता है।
- [हार्टबीट](../हार्टबीट/): मृत connections और मृत साथियों का पता लगाने के लिए उसी channel पर भेजा जाता है।
- [कनेक्शन पूल](../कनेक्शन-पूल/): उलटा चुनाव, बिना क्रम के स्वतंत्र requests के लिए कई विनिमेय connections।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): एक टूटे channel के बाद फिर से भेजना सुरक्षित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। Single-Socket Channel पैटर्न शामिल है। <https://martinfowler.com/articles/patterns-of-distributed-systems/single-socket-channel.html>
- Wesley Eddy (संपादक), “Transmission Control Protocol (TCP)”, RFC 9293, IETF, 2022। <https://www.rfc-editor.org/rfc/rfc9293>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira, और Benjamin Reed, “ZooKeeper: Wait-free Coordination for Internet-scale Systems”, *USENIX Annual Technical Conference*, 2010। <https://www.usenix.org/conference/usenix-atc-10/zookeeper-wait-free-coordination-internet-scale-systems>
- Apache Kafka दस्तावेज़ीकरण, producer कॉन्फ़िगरेशन। <https://kafka.apache.org/documentation/>
- Diego Ongaro और John Ousterhout, “In Search of an Understandable Consensus Algorithm”, *USENIX Annual Technical Conference*, 2014। <https://raft.github.io/raft.pdf>
- Jana Iyengar और Martin Thomson (संपादक), “QUIC: A UDP-Based Multiplexed and Secure Transport”, RFC 9000, IETF, 2021। <https://www.rfc-editor.org/rfc/rfc9000>
- Wikipedia, “Head-of-line blocking”। <https://en.wikipedia.org/wiki/Head-of-line_blocking>
