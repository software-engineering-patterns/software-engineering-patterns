---
title: लीडर/फ़ॉलोअर
slug: लीडर-फ़ॉलोअर
category: concurrency
kind: pattern
summary: threads का एक pool बारी-बारी से वह अकेला leader बनता है जो अगले इवेंट की प्रतीक्षा करता है; leader इवेंट को स्वयं संसाधित करने से पहले नेतृत्व एक follower को सौंपता है, इसलिए threads के बीच कोई कतार और कोई सौंपना नहीं होता।
aliases:
  - लीडर/फ़ॉलोअर्स
  - नेता/अनुयायी
  - लीडर/फ़ॉलोअर
  - Leader/Followers
  - Leader/Follower
tags:
  - concurrency
  - posa2
  - thread-pool
  - networking
  - performance
related:
  - हाफ़-सिंक-हाफ़-एसिंक
  - रिएक्टर
  - थ्रेड-पूल
  - प्रोएक्टर
  - प्रोड्यूसर-कंज़्यूमर
  - वर्क-स्टीलिंग
  - मॉनिटर-ऑब्जेक्ट
---
# लीडर/फ़ॉलोअर

## सारांश

नेता/अनुयायी उन सर्वरों के लिए एक समवर्तिता मॉडल है जो इवेंट स्रोतों के एक साझा समूह से इवेंट पढ़ते हैं। threads का एक pool बारी-बारी से काम करता है: ठीक एक thread, leader, इवेंट स्रोतों पर प्रतीक्षा करता है। जब एक इवेंट आता है, तो leader प्रतीक्षारत followers में से एक को नए leader के रूप में पदोन्नत करता है, फिर इवेंट को स्वयं संसाधित करता है। क्योंकि एक इवेंट का पता लगाने वाला thread ही उसे संभालने वाला thread भी है, उनके बीच कोई कतार नहीं है और कोई डेटा thread से thread तक नहीं जाता।

## अन्य नाम

लीडर/फ़ॉलोअर (Leader/Follower)। इस catalog में slug एक `-concurrency` प्रत्यय रखता है ताकि इसे वितरित डेटाबेसों में उपयोग होने वाली leader-और-follower प्रतिकृति योजनाओं से अलग किया जा सके, जो नाम साझा करती हैं लेकिन एक अलग समस्या हल करती हैं।

## उद्देश्य

कई threads को बारी-बारी से इवेंट का पता लगाकर, demultiplex करके, भेजकर, और संसाधित करके इवेंट स्रोतों के एक समूह को कुशलता से साझा करने दें, इवेंट को एक thread से दूसरे को सौंपने के समकालन, डेटा कॉपी, और [context switches](https://en.wikipedia.org/wiki/Context_switch) से बचते हुए।

## समस्या

एक brokerage पर एक ऑर्डर gateway कुछ लंबे समय तक चलने वाले TCP connections पर trading desks से ऑर्डर प्राप्त करता है। हर ऑर्डर को decode करना, जोखिम सीमाओं के विरुद्ध जाँचना, और एक exchange पर route करना होगा, एक सख़्त latency बजट के भीतर जो माध्यिका पर microseconds और tail पर कुछ milliseconds में मापा जाता है।

पहला डिज़ाइन स्वाभाविक था: एक I/O thread sockets से frames पढ़ता है और उन्हें एक कतार पर रखता है, और worker threads का एक pool उन्हें उतारकर संसाधित करता है। यह [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) है, और यह काम करता है। लेकिन profiling ने दिखाया कि हर ऑर्डर की latency का एक बड़ा हिस्सा कतार में ही बीतता था: उसे lock करना, एक कतार node आवंटित करना, एक सोते worker को जगाना, और CPU को उस worker पर बदलना, जिसे फिर frame के bytes को अपने CPU cache में लाना पड़ता था क्योंकि वे दूसरे core पर पढ़े गए थे।

दूसरा स्पष्ट डिज़ाइन, हर worker को sockets पर सीधे `read` कॉल करने देना, एक अलग तरीक़े से टूटता है। एक ही TCP stream पढ़ने वाले दो threads bytes को मिला देते हैं, और एक ही handle पर रुके कई threads के साथ, एक अकेला इवेंट उन सबको जगा सकता है ([thundering herd समस्या](https://en.wikipedia.org/wiki/Thundering_herd_problem)) केवल एक को छोड़कर सबके वापस सोने के लिए।

आपको कई threads के लिए बीच में बिना कतार के, और उन्हें एक-दूसरे को कुचलने दिए बिना, इवेंट स्रोतों के एक समूह को साझा करने का एक तरीक़ा चाहिए।

## संदर्भ और प्रभावी कारक

- **सौंपने में latency लगती है।** एक thread से दूसरे को एक इवेंट का हर पास locking, आवंटन, एक जागरण, और खोई [CPU cache](https://en.wikipedia.org/wiki/CPU_cache) निकटता जोड़ता है।
- **इवेंट स्रोतों को अक्सर समवर्ती रूप से नहीं पढ़ा जाना चाहिए।** एक ढाँचाबद्ध stream, `select` या `epoll` जैसा एक demultiplexer, या एक message broker session में एक समय में केवल एक पाठक हो सकता है।
- **प्रसंस्करण समानांतर में चलना चाहिए।** एक बार इवेंट पढ़ लिए जाने पर, उसे संभालना अगले इवेंट को पढ़े जाने से नहीं रोकना चाहिए।
- **एक इवेंट के लिए सभी threads को जगाना CPU बर्बाद करता है।** किसी भी क्षण केवल एक thread को स्रोतों पर प्रतीक्षा करनी चाहिए।
- **threads की संख्या सीमित होनी चाहिए,** connections की संख्या से स्वतंत्र।

## समाधान

threads का एक निश्चित pool रखें, और हर thread को तीन संभावित भूमिकाएँ दें:

- **Leader**: handle समूह पर प्रतीक्षा करने वाला एकमात्र thread। जब एक इवेंट आता है, तो यह उसे लेता है, एक follower को leader के रूप में पदोन्नत करता है, और एक processor बनता है।
- **Followers**: leader बनने की प्रतीक्षा करने वाले threads। वे इवेंट स्रोतों को नहीं छूते।
- **Processing**: एक thread जो एक इवेंट संभाल रहा है जिसे उसने leader के रूप में पढ़ा। जब यह पूरा करता है, तो यह followers में फिर से शामिल होता है (या अगर कोई नहीं है तो तुरंत leader बनता है)।

दूसरे प्रतिभागी हैं:

- **Handle समूह**: इवेंट स्रोत (sockets, एक demultiplexer, एक frame reader) जिन पर leader प्रतीक्षा करता है।
- **इवेंट handler**: एक इवेंट संसाधित करने वाला application कोड।
- **Thread समूह**: वह समकालन जो ट्रैक करता है कि leader कौन है और followers को पदोन्नति की प्रतीक्षा करने देता है। यह मूल रूप से handle समूह पर एक lock है जिसे leader प्रसंस्करण के बाद के बजाय इवेंट मिलते ही छोड़ता है।

मुख्य चाल ऑपरेशनों का क्रम है: इवेंट का पता लगाएँ, अगले leader को पदोन्नत करें, फिर संसाधित करें। प्रसंस्करण से पहले पदोन्नत करना वह है जो इस इवेंट के संभाले जाने के दौरान अगले इवेंट को पढ़ने देता है, और उसी thread में संसाधित करना वह है जो कतार हटाता है।

## संरचना

```mermaid
stateDiagram-v2
    [*] --> Follower
    Follower --> Leader: promoted
    Leader --> Processing: event detected, promote a follower
    Processing --> Follower: done, a leader exists
    Processing --> Leader: done, no leader exists
```

हर thread तीन स्थितियों से चक्र लगाता है। किसी भी समय अधिकतम एक leader है। followers पदोन्नति के लिए पंक्ति में प्रतीक्षा करते हैं। जब leader एक इवेंट देखता है, तो वह अगले follower को पदोन्नत करता है और संसाधित करना शुरू करता है; अगर इवेंट संसाधित हो गया और कोई दूसरा thread वर्तमान में leader नहीं, तो thread तुरंत नेतृत्व ले सकता है।

## उदाहरण

यह TypeScript रेखाचित्र एक length-prefixed TCP feed साझा करने वाले async workers के साथ protocol लागू करता है। frame reader के कभी दो समवर्ती पाठक नहीं होने चाहिए, वरना frames आपस में मिल जाएँगे। नेतृत्व reader की रक्षा करता है, और एक frame पढ़े जाने के क्षण छोड़ा जाता है, ताकि एक ऑर्डर को route करना कभी अगले को पढ़ने में देरी न करे।

```typescript
import { connect, type Socket } from "node:net";

interface FrameSource {
  readFrame(): Promise<Buffer | null>; // null means the stream ended
}

// Length-prefixed frames over TCP. Not safe for concurrent readers.
class SocketFrameSource implements FrameSource {
  private buffered = Buffer.alloc(0);
  private readonly chunks: AsyncIterator<Buffer>;

  constructor(socket: Socket) {
    this.chunks = socket[Symbol.asyncIterator]();
  }

  async readFrame(): Promise<Buffer | null> {
    for (;;) {
      if (this.buffered.length >= 4) {
        const length = this.buffered.readUInt32BE(0);
        if (this.buffered.length >= 4 + length) {
          const frame = this.buffered.subarray(4, 4 + length);
          this.buffered = this.buffered.subarray(4 + length);
          return frame;
        }
      }
      const { value, done } = await this.chunks.next();
      if (done) return null;
      this.buffered = Buffer.concat([this.buffered, value]);
    }
  }
}

type Handler<E> = (event: E, workerId: number) => Promise<void>;

export class LeaderFollowersPool {
  private leaderTaken = false;
  private readonly followers: Array<() => void> = [];
  private stopping = false;

  constructor(
    private readonly source: FrameSource,
    private readonly handler: Handler<Buffer>,
    private readonly size: number,
  ) {}

  run(): Promise<void> {
    const workers = Array.from({ length: this.size }, (_, id) => this.work(id));
    return Promise.all(workers).then(() => undefined);
  }

  private async becomeLeader(): Promise<void> {
    if (!this.leaderTaken) {
      this.leaderTaken = true;
      return;
    }
    await new Promise<void>((resolve) => this.followers.push(resolve)); // wait as a follower
  }

  // Hand leadership directly to the next follower so no one can slip in between.
  private promoteNewLeader(): void {
    const next = this.followers.shift();
    if (next) next();
    else this.leaderTaken = false;
  }

  private async work(workerId: number): Promise<void> {
    while (true) {
      await this.becomeLeader();
      if (this.stopping) {
        this.promoteNewLeader(); // pass the shutdown along the line
        return;
      }

      let frame: Buffer | null;
      try {
        frame = await this.source.readFrame();
      } catch (error) {
        console.error("feed read failed", error);
        frame = null;
      }
      if (frame === null) this.stopping = true;
      this.promoteNewLeader(); // before processing: the next frame can be read now
      if (frame === null) return;

      try {
        await this.handler(frame, workerId); // processed by the thread that read it
      } catch (error) {
        console.error(`worker ${workerId}: order failed`, error);
      }
    }
  }
}
```

ऑर्डर gateway के लिए pool उपयोग करना:

```typescript
interface Order { clientOrderId: string; symbol: string; side: "buy" | "sell"; quantity: number; limitPrice: number }

declare const riskLimits: { check(order: Order): Promise<void> };
declare const exchangeRouter: { route(order: Order): Promise<string> };

const feed = connect({ host: "desk-feed.internal", port: 9400 });
await new Promise<void>((resolve, reject) => feed.once("connect", resolve).once("error", reject));

const pool = new LeaderFollowersPool(
  new SocketFrameSource(feed),
  async (frame, workerId) => {
    const order = JSON.parse(frame.toString("utf8")) as Order;
    await riskLimits.check(order);
    const venueOrderId = await exchangeRouter.route(order);
    console.log(`worker ${workerId}: ${order.clientOrderId} -> ${venueOrderId}`);
  },
  8,
);

await pool.run(); // resolves when the feed closes and every worker has finished
```

यह उदाहरण क्या दिखाता है और क्या नहीं, इस पर एक नोट। एक अकेले JavaScript event loop पर “threads” async tasks हैं, इसलिए protocol सही है (एक समय में एक पाठक, पढ़ने के साथ प्रसंस्करण, frames की कोई कतार नहीं) लेकिन मुख्य लाभ, OS threads के बीच सौंपने से बचना और डेटा को एक core के cache में रखना, के लिए वास्तविक threads चाहिए। Java, C++, Rust, या Go में, वही संरचना `becomeLeader` और `promoteNewLeader` के लिए एक mutex और condition variable उपयोग करती है, और leader `readFrame` के बजाय `epoll_wait` या `select` में रुकता है।

## कब उपयोग करें

- वास्तविक OS threads वाला एक सर्वर कई छोटे requests संभालता है, और profiling I/O और worker threads के बीच कतार को latency के एक मापने योग्य हिस्से के रूप में दिखाता है।
- इवेंट स्रोतों को एक समय में एक thread द्वारा पढ़ा या demultiplex किया जाना चाहिए, लेकिन प्रसंस्करण समानांतर में चल सकता है।
- आप hot पथ पर प्रति-इवेंट आवंटन के बिना threads की एक सीमित संख्या चाहते हैं।
- इवेंट स्वतंत्र हैं और जिस भी thread ने उन्हें प्राप्त किया उसके द्वारा पूरी तरह संभाले जा सकते हैं।

## कब उपयोग न करें

- requests लंबे या CPU-भारी हैं। तब सौंपने की लागत शोर है, और [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/) बनाना, अवलोकन करना, और tune करना सरल है।
- आपको पढ़ने और संसाधित करने के बीच buffering चाहिए, उदाहरण के लिए उछाल सोखने या प्राथमिकताएँ लागू करने के लिए। नेता/अनुयायी के पास buffer करने को कोई कतार नहीं।
- एक connection पर इवेंट क्रम में संसाधित होने चाहिए। दो लगातार frames अलग threads द्वारा समवर्ती रूप से संभाले जा सकते हैं; आपको ऊपर से प्रति-connection क्रमबद्धता चाहिए।
- आपका runtime non-blocking I/O वाला एक अकेला event loop है। एक [रिएक्टर](../रिएक्टर/) कम तंत्र के साथ काम करता है।
- operating system पहले से हर इवेंट को ठीक एक प्रतीक्षारत thread को सौंपता है, जैसे completion ports के साथ। उस सुविधा पर एक [प्रोएक्टर](../प्रोएक्टर/) वही लाभ मुफ़्त में पाता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्रति इवेंट कोई कतार, कोई आवंटन, और कोई thread सौंपना नहीं | एक कतार-पोषित pool से सही ढंग से लागू करना कठिन |
| इवेंट डेटा उसे पढ़ने वाले thread के CPU cache में रहता है | कोई buffering नहीं, इसलिए कोई प्राथमिकता या उछाल समतलन नहीं |
| thundering herd से बचता है: केवल leader स्रोतों पर प्रतीक्षा करता है | एक स्रोत पर इवेंट में क्रम खो जाता है |
| connection गिनती से स्वतंत्र सीमित thread गिनती | पदोन्नति को स्वयं समकालन चाहिए, जो एक hot spot बन सकता है |
| किसी भी demultiplexer के साथ काम करता है जो केवल एक प्रतीक्षक की अनुमति देता है | अवलोकन कठिन: graph करने को कोई कतार गहराई नहीं |

केंद्रीय तनाव कच्ची दक्षता और लचीलेपन के बीच है। कतार हटाना उसकी लागतें और उसके लाभ भी हटाता है: उछाल सोखने वाला buffer, backlog मापने का स्थान, और वह अलगाव जो दोनों आधों को अलग से tune करने देता है। नेता/अनुयायी तब चुनें जब आपने मापा हो कि सौंपना मायने रखता है, और अन्यथा आधा-समकालिक/आधा-असमकालिक।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा प्रसंस्करण से पहले पदोन्नत करें।** अगर leader पहले संसाधित करता है, तो पैटर्न एक thread के सारा काम करने में ढह जाता है।
- **नेतृत्व सीधे सौंपें।** नए leader को `promoteNewLeader` के अंदर चुना गया चिह्नित करें, जैसा उदाहरण `leaderTaken` को सेट छोड़कर करता है। अन्यथा अपना काम पूरा करने वाला एक thread अंतराल में नेतृत्व पकड़ सकता है और आपको दो leaders मिलते हैं।
- **प्रसंस्करण के दौरान handle को निष्क्रिय करें।** जब handle समूह कई sockets पर एक demultiplexer हो, तो leader को वह socket निलंबित करना होगा जिसकी वह सेवा कर रहा है (उदाहरण के लिए `EPOLLONESHOT` से) ताकि नया leader वही तत्परता इवेंट फिर से न देखे, फिर प्रसंस्करण के बाद उसे फिर से सक्रिय करें।
- **baton सौंपकर बंद करें।** एक रुकने का flag और पदोन्नति हर प्रतीक्षारत follower को जागने, flag देखने, अगले को पदोन्नत करने, और बाहर निकलने देती है।
- **pool को सोच-समझकर सीमित करें।** अगर हर thread संसाधित कर रहा है, तो कोई नेतृत्व नहीं कर रहा और कोई इवेंट नहीं पढ़े जाते। pool को इस तरह आकार दें कि चरम पर, कम से कम एक thread आमतौर पर मुक्त हो।

## ज्ञात उपयोग

- टीएओ real-time CORBA object request broker और एसीई framework नेता/अनुयायी thread pools देते हैं; एसीई एक `ACE_TP_Reactor` देता है जो पैटर्न को एक Reactor पर लागू करता है।
- मूल नेता/अनुयायी शोध-पत्र पैटर्न को एक उच्च-मात्रा online transaction processing (OLTP) सिस्टम के front-end संचार सर्वरों से प्रेरित करता है, ऊपर के ऑर्डर gateway जैसा ही आकार।
- कई उच्च-प्रदर्शन नेटवर्क सर्वर जो worker threads में साझा एक `epoll` instance चलाते हैं एक नेता/अनुयायी शैली सौंपना उपयोग करते हैं, कभी-कभी अंतर्निहित रूप से `EPOLLEXCLUSIVE` या `EPOLLONESHOT` के ज़रिए।

## संबंधित पैटर्न

- [हाफ़-सिंक/हाफ़-एसिंक](../हाफ़-सिंक-हाफ़-एसिंक/): कतार-आधारित विकल्प; सरल और अधिक लचीला, प्रति इवेंट एक सौंपने की लागत के साथ।
- [रिएक्टर](../रिएक्टर/): एक thread में इवेंट demultiplex और भेजता है; नेता/अनुयायी कई threads को बारी-बारी से एक Reactor का handle समूह साझा करने देता है।
- [प्रोएक्टर](../प्रोएक्टर/): completion ports के साथ, operating system हर पूर्णता को एक thread को सौंपने का leader का काम करता है।
- [थ्रेड पूल](../थ्रेड-पूल/): नेता/अनुयायी एक thread pool है जिसमें threads एक कतार से लेने के बजाय अपना काम स्वयं लाते हैं।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): वह आकार जिससे नेता/अनुयायी जान-बूझकर बचता है।
- [वर्क स्टीलिंग](../वर्क-स्टीलिंग/): हर thread को उसकी अपनी कतार देकर कतार विवाद घटाने का एक और तरीक़ा।
- [मॉनिटर ऑब्जेक्ट](../मॉनिटर-ऑब्जेक्ट/): वास्तविक threads के साथ पदोन्नति protocol लागू करने का सामान्य तरीक़ा।

## संदर्भ और आगे पढ़ने के लिए

- Douglas C. Schmidt, Michael Stal, Hans Rohnert, और Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000। <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> अध्याय 5 Leader/Followers को कवर करता है।
- Douglas C. Schmidt, Carlos O'Ryan, Michael Kircher, Irfan Pyarali, और Frank Buschmann, “Leader/Followers: A Design Pattern for Efficient Multi-threaded I/O Demultiplexing and Dispatching”, Pattern Languages of Programs सम्मेलन (PLoP), 2000। <https://www.dre.vanderbilt.edu/~schmidt/PDF/lf.pdf>
- Douglas C. Schmidt और Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2002।
- Dan Kegel, “The C10K problem”। <http://www.kegel.com/c10k.html>
- Linux man-pages परियोजना, “epoll(7)”। <https://man7.org/linux/man-pages/man7/epoll.7.html>
- Wikipedia, “Thundering herd problem”। <https://en.wikipedia.org/wiki/Thundering_herd_problem>
