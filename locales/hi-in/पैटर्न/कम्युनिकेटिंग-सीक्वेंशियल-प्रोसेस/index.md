---
title: कम्युनिकेटिंग सीक्वेंशियल प्रोसेस
slug: कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस
category: concurrency
kind: pattern
summary: एक समवर्ती program को स्वतंत्र क्रमिक प्रक्रियाओं के रूप में संरचित करें जो कोई स्थिति साझा नहीं करतीं और केवल channels पर मान भेजकर समन्वय करती हैं।
aliases:
  - कम्युनिकेटिंग सीक्वेंशियल प्रोसेसेज़
  - संवादी क्रमिक प्रक्रियाएँ
  - सीएसपी
  - चैनल
  - संवाद करके memory साझा करें
  - Communicating Sequential Processes
  - CSP
  - Channels
  - Share memory by communicating
tags:
  - message-passing
  - channels
  - pipelines
  - process-calculus
related:
  - एक्टर-मॉडल
  - प्रोड्यूसर-कंज़्यूमर
  - बैकप्रेशर
  - पाइप-और-फ़िल्टर
  - स्ट्रक्चर्ड-कॉनकरेंसी
  - साझा-परिवर्तनशील-स्टेट
  - फ़्यूचर-और-प्रॉमिस
  - प्रतिस्पर्धी-कंज़्यूमर
---
# कम्युनिकेटिंग सीक्वेंशियल प्रोसेस

## सारांश

संवादी क्रमिक प्रक्रियाएँ (CSP) एक समवर्ती program को छोटी क्रमिक प्रक्रियाओं से बनाती हैं जो कभी memory साझा नहीं करतीं। वे channels पर मान भेजकर समन्वय करती हैं: एक send तब तक प्रतीक्षा करता है जब तक एक प्राप्तकर्ता मान न ले (या जब तक एक सीमित buffer में जगह न हो), और एक receive एक मान आने तक प्रतीक्षा करता है। channel समकालन की इकाई बनता है, इसलिए pipelines, fan-out, और fan-in मुट्ठी भर सरल टुकड़ों से निकल आते हैं।

## अन्य नाम

सीएसपी (CSP); रोज़मर्रा की programming बातचीत में “चैनल” (channels)। Go समुदाय शैली को इस तरह सारांशित करता है: “memory साझा करके संवाद न करें; इसके बजाय, संवाद करके memory साझा करें।”

## उद्देश्य

साझा डेटा के चारों ओर locks को स्पष्ट संवाद से बदलें, ताकि समवर्ती कोड का हर टुकड़ा एक सादा क्रमिक लूप हो और टुकड़ों के बीच हर संवाद एक नामित channel पर एक send या एक receive के रूप में दृश्यमान हो।

## समस्या

एक ऑर्डर-प्रसंस्करण सर्विस एक HTTP endpoint से ऑर्डर प्राप्त करती है, हर एक को एक fraud-scoring API को भेजती है, और फिर या तो उसे ship करती है या मैन्युअल समीक्षा के लिए रोकती है। intake उछाल वाला है: एक marketing email एक मिनट में 2,000 ऑर्डर ला सकता है। fraud API धीमा है (प्रति कॉल लगभग 300 ms) और अनुबंध अधिकतम चार समवर्ती कॉलों की अनुमति देता है।

पहला version ऑर्डरों को एक साझा array में धकेलता है, और timers का एक समूह array को poll करता है, in-flight fraud कॉलों का एक counter जाँचता है, और परिणामों को fulfillment के लिए एक दूसरे array में धकेलता है। कोड एक शांत दिन पर काम करता है। उछाल के दौरान, पहला array बिना सीमा के बढ़ता है क्योंकि कुछ भी intake को धीमा होने को नहीं कहता। दो pollers कभी-कभी एक ही ऑर्डर उठाते हैं क्योंकि “array से लें” चरण और “लिया गया चिह्नित करें” चरण एक `await` से अलग हैं। बंद करना एक अनुमान है: प्रक्रिया पाँच सेकंड प्रतीक्षा करती है और उम्मीद करती है कि arrays ख़ाली हैं। इनमें से हर bug समन्वय कोड में रहता है, बिज़नेस लॉजिक में नहीं, और समन्वय कोड तीन modules में फैला है।

## संदर्भ और प्रभावी कारक

- **चरण अलग गतियों पर चलते हैं।** एक धीमे उपभोक्ता को भरने वाले एक तेज़ उत्पादक को धीमा होने का एक तरीक़ा चाहिए, वरना memory अंतर चुकाती है।
- **समवर्तिता सीमित होनी चाहिए।** बाहरी APIs, डेटाबेसों, और CPUs सभी की क्षमता सीमाएँ हैं जिनका आपको सम्मान करना होगा।
- **साझा कतारों को सावधान locking चाहिए।** “जाँचें फिर लें” races तब दिखती हैं जब भी कई workers एक परिवर्तनशील संरचना साझा करते हैं।
- **बंद करना व्यवस्थित होना चाहिए।** हर in-flight item को पूरा होना चाहिए, और हर चरण को जानना चाहिए कि और इनपुट नहीं आ रहा।
- **क्रमिक कोड पढ़ना आसान है।** एक लूप जो प्राप्त करता है, संसाधित करता है, और भेजता है कुछ ऐसा है जिसका टीम में कोई भी पालन कर सकता है।
- **समन्वय दृश्यमान होना चाहिए।** आप सिस्टम की संचार संरचना देखना चाहते हैं, उसे flags और counters से फिर से बनाना नहीं।

## समाधान

टोनी होर के 1978 के शोध-पत्र “Communicating Sequential Processes” ने प्रस्तावित किया कि इनपुट और आउटपुट मूल programming primitives हैं और क्रमिक प्रक्रियाओं की समानांतर रचना समवर्तिता को संरचित करने का मौलिक तरीक़ा है। शोध-पत्र में, प्रक्रियाएँ एक-दूसरे का सीधे नाम लेती थीं और संचार एक synchronous मिलन था। बाद के काम (होर की 1985 की पुस्तक, occam भाषा, और अंततः Newsqueak, Limbo, और Go) ने channel को एक प्रथम-श्रेणी मान बनाया जिसे प्रक्रियाएँ साझा करती हैं, जो वह रूप है जिसे आज अधिकांश developers उपयोग करते हैं। सिद्धांत एक [process calculus](https://en.wikipedia.org/wiki/Process_calculus) के रूप में ऐसे tools के साथ जारी है जो डिज़ाइनों को deadlock के लिए जाँच सकते हैं।

कार्यशील पैटर्न के कुछ नियम हैं:

- **प्रक्रियाएँ** क्रमिक कोड हैं: एक लूप जो कुछ channels से प्राप्त करता है और दूसरों को भेजता है। वे अपनी स्थानीय स्थिति रखती हैं और कुछ साझा नहीं करतीं।
- **Channels** प्रक्रियाओं के बीच मान ले जाते हैं। एक *unbuffered* channel एक मिलन है: भेजने वाला तब तक प्रतीक्षा करता है जब तक एक प्राप्तकर्ता मान न ले। क्षमता *n* वाला एक *buffered* channel भेजने वाले को *n* items आगे दौड़ने देता है, फिर उसे रोकता है, जो अंतर्निहित [बैकप्रेशर](../बैकप्रेशर/) है।
- **बंद करना** एक channel प्राप्तकर्ताओं को बताता है कि और मान नहीं आएँगे। प्राप्तकर्ता जो buffered है उसे ख़ाली करके रुकते हैं, जो आपको मुफ़्त में साफ़ बंद करना देता है।
- **चुनाव** (Go का `select`, होर के guarded commands से विरासत में) एक प्रक्रिया को एक साथ कई channels पर प्रतीक्षा करने और जो पहले तैयार हो उसके साथ आगे बढ़ने देता है, जिस तरह timeouts और रद्दीकरण व्यक्त किए जाते हैं।

प्रतिभागी प्रक्रियाएँ, उनके बीच के channels, और वह wiring कोड हैं जो channels बनाता है, प्रक्रियाएँ शुरू करता है, और आउटपुट तब बंद करता है जब उन्हें भरने वाली प्रक्रियाएँ पूरी हो जाएँ।

[एक्टर मॉडल](../एक्टर-मॉडल/) से अंतर स्पष्ट रूप से कहने योग्य है। एक actor की एक पहचान और एक mailbox है, और उसके पते वाला कोई भी उसे asynchronously भेज सकता है। एक CSP प्रक्रिया अनाम है; जिसकी पहचान है वह channel है, और कई प्रक्रियाएँ एक ही channel से पढ़ या उसमें लिख सकती हैं। actors इस पर ज़ोर देते हैं कि *कौन* प्राप्त करता है; CSP *संबंध* और उसके द्वारा निहित समकालन पर ज़ोर देता है।

## संरचना

```mermaid
flowchart LR
    I[Intake process] -- "orders (capacity 100)" --> W1[Fraud scorer 1]
    I -- orders --> W2[Fraud scorer 2]
    I -- orders --> W3[Fraud scorer 3]
    I -- orders --> W4[Fraud scorer 4]
    W1 -- "scored (capacity 20)" --> F[Fulfillment process]
    W2 -- scored --> F
    W3 -- scored --> F
    W4 -- scored --> F
```

intake प्रक्रिया हर ऑर्डर को एक buffered `orders` channel में भेजती है। चार scorer प्रक्रियाएँ एक ही channel से प्राप्त करती हैं, इसलिए हर ऑर्डर उनमें से ठीक एक को जाता है, जो बिना किसी “लिया गया चिह्नित करें” चरण के fan-out देता है। सभी scorers एक `scored` channel (fan-in) में भेजते हैं जिसे एक अकेली fulfillment प्रक्रिया ख़ाली करती है। जब API धीमा हो, तो `scored` और `orders` buffers भरते हैं, और intake के sends प्रतीक्षा करने लगते हैं: धीमापन अपने आप upstream जाता है। जब intake पूरा करती है, तो वह `orders` बंद करती है; buffer ख़ाली होने के बाद scorers अपने loops से निकलते हैं; जब सभी scorers पूरे हो जाएँ, तो wiring कोड `scored` बंद करता है, और fulfillment पूरा होता है।

## उदाहरण

JavaScript में कोई अंतर्निहित channels नहीं, लेकिन एक सही वाला एक पृष्ठ पर फ़िट होता है। यह version unbuffered और buffered channels, close अर्थों, और `for await` पुनरावृत्ति का समर्थन करता है।

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("send on closed channel");
    this.name = "ChannelClosedError";
  }
}

interface WaitingSender<T> {
  value: T;
  resolve: () => void;
  reject: (error: Error) => void;
}

export class Channel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly receivers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly senders: WaitingSender<T>[] = [];
  private closed = false;

  constructor(private readonly capacity = 0) {}

  send(value: T): Promise<void> {
    if (this.closed) return Promise.reject(new ChannelClosedError());
    const receiver = this.receivers.shift();
    if (receiver) {
      receiver({ value, done: false }); // rendezvous: hand over directly
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(value);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.senders.push({ value, resolve, reject }));
  }

  receive(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift() as T;
      const sender = this.senders.shift();
      if (sender) {
        this.buffer.push(sender.value); // a waiting sender takes the freed slot
        sender.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    const sender = this.senders.shift();
    if (sender) {
      sender.resolve();
      return Promise.resolve({ value: sender.value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.receivers.push(resolve));
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    for (const receiver of this.receivers.splice(0)) receiver({ value: undefined, done: true });
    for (const sender of this.senders.splice(0)) sender.reject(new ChannelClosedError());
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.receive();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

channels हाथ में होने पर, ऑर्डर pipeline तीन छोटे क्रमिक loops और wiring की कुछ पंक्तियाँ है। हर लूप single-threaded कोड की तरह पढ़ता है।

```typescript
interface Order { id: string; customerId: string; totalCents: number }
interface ScoredOrder extends Order { riskScore: number }

declare function scoreOrder(order: Order): Promise<number>; // calls the fraud API
declare function ship(order: ScoredOrder): Promise<void>;
declare function holdForReview(order: ScoredOrder): Promise<void>;

export async function runOrderPipeline(
  incoming: AsyncIterable<Order>,
  fraudWorkers = 4,
): Promise<{ shipped: number; held: number }> {
  const orders = new Channel<Order>(100);
  const scored = new Channel<ScoredOrder>(20);

  const intake = (async () => {
    try {
      for await (const order of incoming) await orders.send(order); // waits when the buffer is full
    } finally {
      orders.close();
    }
  })();

  const scorers = Array.from({ length: fraudWorkers }, async () => {
    for await (const order of orders) {
      const riskScore = await scoreOrder(order);
      await scored.send({ ...order, riskScore });
    }
  });
  const scoringDone = Promise.all(scorers).finally(() => scored.close());

  const fulfillment = (async () => {
    let shipped = 0;
    let held = 0;
    for await (const order of scored) {
      if (order.riskScore < 0.8) {
        await ship(order);
        shipped++;
      } else {
        await holdForReview(order);
        held++;
      }
    }
    return { shipped, held };
  })();

  await Promise.all([intake, scoringDone]);
  return fulfillment;
}
```

देखें कि क्या ग़ायब है। कोई “in-flight” counter नहीं, क्योंकि ठीक चार scorer loops मौजूद हैं और हर एक एक समय में एक ऑर्डर संभालता है। कोई polling नहीं, क्योंकि receives प्रतीक्षा करते हैं। कोई बंद करने का timer नहीं, क्योंकि बंद करना intake से fulfillment तक झरने की तरह बहता है। और memory buffers में मोटे तौर पर 120 ऑर्डरों पर सीमित रहती है, उछाल कितना भी बड़ा हो।

## कब उपयोग करें

- काम चरणों (parse, enrich, score, store) से बहता है जो अलग गतियों पर चलते हैं और उनके बीच सीमित buffers चाहिए।
- आपको एक साझा स्रोत से खींचने वाले समवर्ती workers की एक निश्चित संख्या चाहिए, हर item ठीक एक बार संभाला जाए।
- बंद करना और ख़ाली करना अनुमानित होना चाहिए: जो in flight है उसे पूरा करें, फिर रुकें।
- आप timeouts, रद्दीकरण, और “जो पहले आए” को कई channels पर प्रतीक्षा के रूप में व्यक्त करना चाहते हैं।
- आप चाहते हैं कि सिस्टम की संचार संरचना इतनी स्पष्ट हो कि उसे बनाया, समीक्षा किया, या model-check भी किया जा सके।

## कब उपयोग न करें

- स्थिति के हर टुकड़े का एक स्वाभाविक स्वामी है जिसे कई असंबंधित पक्षों को नाम से संबोधित करना होगा, जैसे प्रति ग्राहक एक shopping cart। [एक्टर मॉडल](../एक्टर-मॉडल/) बेहतर फ़िट होता है।
- काम एक अकेला request है जो कुछ कॉलों में fan out होकर जुड़ता है; [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/) combinators channels से सरल हैं।
- संचार को स्थायित्व के साथ प्रक्रिया या मशीन सीमाओं को पार करना होगा। एक message broker उपयोग करें; in-memory channels crash पर सब कुछ खोते हैं।
- साझा डेटा एक अधिकतर-read cache या एक counter है। एक lock, एक atomic, या [कॉपी-ऑन-राइट](../कॉपी-ऑन-राइट/) counter की स्वामी एक प्रक्रिया से कम कोड है।
- डिज़ाइन को जटिल परस्पर जुड़ी प्रतीक्षाओं वाले कई channels चाहिए। unbuffered channels ऐसे चक्र बनाना आसान बनाते हैं जो deadlock होते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर प्रक्रिया क्रमिक कोड है जिसे पढ़ना और टेस्ट करना आसान है | channel चक्र deadlock कर सकते हैं, और runtime इसे केवल तब पहचान सकता है जब सब कुछ रुक जाए |
| सीमित channels अतिरिक्त तंत्र के बिना backpressure देते हैं | बहुत छोटे buffers चरणों को क्रमबद्ध करते हैं; बहुत बड़े अधिभार छिपाते हैं |
| channels बंद करना साफ़, झरने जैसा बंद करना देता है | त्रुटियों को स्पष्ट channels या एक साझा रद्दीकरण संकेत चाहिए; वे अपने आप प्रसारित नहीं होतीं |
| fan-out और fan-in को कोई locks या “लिया गया” flags नहीं चाहिए | goroutine-शैली leaks: एक ऐसे channel पर हमेशा रुकी एक प्रक्रिया जिसे कोई नहीं पढ़ता |
| संचार graph स्पष्ट है और औपचारिक रूप से विश्लेषित किया जा सकता है | कई channels पर चुनाव (`select`) runtime समर्थन के बिना अच्छी तरह लागू करना कठिन है |

केंद्रीय तनाव स्पष्ट समकालन और छिपे युग्मन के बीच है। CSP समन्वय के हर बिंदु को एक send या receive के रूप में दृश्यमान बनाता है, जो डेटा संरचनाओं में बिखरे locks से एक बड़ा क़दम है। वह स्पष्टता का मतलब यह भी है कि एक रुका send एक वास्तविक प्रतीक्षा है, और एक भूला प्राप्तकर्ता एक वास्तविक अटकाव है। जहाँ हो सके graphs को acyclic रखें, हर channel को ठीक एक बंद करने वाला दें (वह प्रक्रिया या wiring कोड जो उसके उत्पादकों का स्वामी है), और रद्दीकरण को हर लूप के लिए एक प्रथम-श्रेणी इनपुट मानें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रति channel एक बंद करने वाला।** एक channel को उत्पादक पक्ष से बंद करें, और तभी जब सभी उत्पादक पूरे हो जाएँ, जैसा ऊपर `scoringDone` करता है। प्राप्तकर्ताओं को कभी बंद नहीं करना चाहिए।
- **त्रुटियों को जान-बूझकर प्रसारित करें।** अगर `scoreOrder` विफल होता है, तो वह scorer रुकता है जबकि दूसरे जारी रहते हैं, और अगर वे सब रुक जाते हैं, तो intake एक भरे channel पर हमेशा प्रतीक्षा करती है। production कोड को हर प्रक्रिया को एक `AbortSignal` देना चाहिए और abort पर channels बंद या ख़ाली करने चाहिए, जो [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/) दायरे स्वचालित करते हैं।
- **buffer आकार इरादे से चुनें।** शून्य का मतलब lockstep सौंपना है। एक छोटा buffer घबराहट को समतल करता है। एक बड़ा buffer एक कतार है, और कतारों को निगरानी चाहिए।
- **select को सावधानी चाहिए।** `select` को सही ढंग से लागू करने का मतलब कई channels पर रुचि पंजीकृत करना और एक के चलने पर बाक़ी सबसे हटना है। promises की दौड़ लगाने के बजाय एक library या एक runtime उपयोग करें जो इसे देता है, जो मान खो सकता है।
- **स्वामित्व भेजने को प्राथमिकता दें।** एक मान भेजें और उसका उपयोग बंद करें। साझा heaps वाली भाषाओं में, एक परिवर्तनशील object भेजना और उसे बदलते रहना data races फिर से प्रस्तुत करता है।
- **छोटे buffers के साथ टेस्ट करें।** क्षमता शून्य या एक के साथ tests चलाना क्रम मान्यताओं और deadlocks को हिलाकर निकालता है जिन्हें बड़े buffers छिपाते हैं।

## ज्ञात उपयोग

- गो goroutines, channels, और `select`, आज सबसे व्यापक रूप से उपयोग होने वाला CSP-शैली सिस्टम।
- ओकैम और इनमॉस transputer, जिसने CSP channels को hardware links में लागू किया।
- क्लोज़र की core.async library, जो Go-शैली channels को JVM और ClojureScript पर लाई।
- कोटलिन coroutines का `Channel` और `select`।
- रस्ट का `std::sync::mpsc` और crossbeam-channel crate।
- एफ़डीआर refinement checker, जो समवर्ती और सुरक्षा-महत्वपूर्ण सिस्टमों के CSP मॉडल सत्यापित करता है।

## संबंधित पैटर्न

- [एक्टर मॉडल](../एक्टर-मॉडल/): नामित actors और asynchronous mailboxes के साथ संदेश भेजना, जहाँ CSP अनाम प्रक्रियाएँ और साझा channels उपयोग करता है।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): उत्पादकों और उपभोक्ताओं के बीच एक सीमित buffer; एक buffered channel ठीक वही buffer है।
- [बैकप्रेशर](../बैकप्रेशर/): सीमित channels भेजने वालों को रोककर इसे स्वाभाविक रूप से लागू करते हैं।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): वह आर्किटेक्चरल शैली जिसे CSP pipelines एक प्रक्रिया के अंदर साकार करती हैं।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक channel पढ़ने वाले कई scorers का messaging-सिस्टम version।
- [स्ट्रक्चर्ड कॉनकरेंसी](../स्ट्रक्चर्ड-कॉनकरेंसी/): दायरे जो एक pipeline में हर प्रक्रिया को एक साथ रद्द और जोड़ते हैं।
- [साझा परिवर्तनशील स्टेट](../साझा-परिवर्तनशील-स्टेट/): वह विकल्प जिससे बचने के लिए CSP डिज़ाइन किया गया है।
- [फ़्यूचर और प्रॉमिस](../फ़्यूचर-और-प्रॉमिस/): एक-बार परिणाम, जहाँ एक channel एक अनुक्रम ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- C. A. R. Hoare, “Communicating Sequential Processes”, *Communications of the ACM*, 21(8), 1978। <https://doi.org/10.1145/359576.359585>
- C. A. R. Hoare, *Communicating Sequential Processes*, Prentice Hall International, 1985।
- A. W. Roscoe, *The Theory and Practice of Concurrency*, Prentice Hall, 1997।
- Alan A. A. Donovan और Brian W. Kernighan, *The Go Programming Language*, Addison-Wesley, 2015। अध्याय 8 और 9 goroutines, channels, और साझा variables को कवर करते हैं।
- Andrew Gerrand, “Share Memory By Communicating”, The Go Blog, 2010। <https://go.dev/blog/codelab-share>
- The Go Authors, “Effective Go”, खंड “Concurrency”। <https://go.dev/doc/effective_go>
- Rob Pike, “Concurrency is not Parallelism”, Heroku Waza पर वार्ता, 2012। <https://go.dev/talks/2012/waza.slide>
- Wikipedia, “Communicating sequential processes”। <https://en.wikipedia.org/wiki/Communicating_sequential_processes>
