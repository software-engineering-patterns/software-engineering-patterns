---
title: बैकप्रेशर
slug: बैकप्रेशर
category: resilience
kind: pattern
summary: एक धीमे उपभोक्ता को सीमित buffers और माँग संकेतों के ज़रिए एक तेज़ producer पर पीछे धकेलने दें, ताकि producer उसे डुबोने के बजाय धीमा हो।
aliases:
  - बैकप्रेशर
  - पश्च दबाव
  - Backpressure
  - Back Pressure
  - Flow Control
tags:
  - flow-control
  - streaming
  - reactive
  - overload
related:
  - लोड-शेडिंग
  - थ्रॉटलिंग
  - रेट-लिमिटिंग
  - क्यू-आधारित-लोड-लेवलिंग
  - प्रोड्यूसर-कंज़्यूमर
  - रिएक्टिव-सिस्टम
  - स्ट्रीम-प्रोसेसिंग
---
# बैकप्रेशर

## सारांश

Backpressure एक feedback संकेत है जो एक उपभोक्ता से एक producer तक upstream यात्रा करता है और कहता है “धीमे हो, मैं बराबर नहीं चल सकता।” उनके बीच का हर buffer सीमित है, और जब एक buffer भरता है, तो producer अधिक काम ढेर करने के बजाय प्रतीक्षा करता है (या उसे कम माँगने को कहा जाता है)। सिस्टम तब अपने सबसे धीमे चरण की गति से चलता है, memory ख़त्म किए या चुपचाप डेटा गिराए बिना।

## अन्य नाम

पश्च दबाव (back pressure), [flow control](https://en.wikipedia.org/wiki/Flow_control_(data)), माँग संकेतन (demand signaling)। Nygard की *Release It!* इसे Create Back Pressure कहती है।

## उद्देश्य

एक pipeline को स्थिर रखें जब एक producer उससे तेज़ काम बना सकता है जितना एक उपभोक्ता संभाल सकता है, हर कतार को सीमित करके और उपभोक्ता की सीमाओं को producer तक वापस प्रसारित करके।

## समस्या

एक इन्वेंटरी सर्विस एक आपूर्तिकर्ता का रात्रिकालीन product feed import करती है: लगभग 12 मिलियन lines वाली एक 4-gigabyte file। पहला संस्करण file को disk जितनी तेज़ी से अनुमति दे पढ़ता है और हर line के लिए बिना प्रतीक्षा किए `saveProduct` कॉल करता है। पढ़ना लगभग प्रति सेकंड 200,000 lines पर चलता है। डेटाबेस प्रति सेकंड लगभग 3,000 upserts स्वीकार करता है।

सेकंडों में लाखों लंबित promises हैं, हर एक एक parsed product object और एक connection की प्रतीक्षा करता एक डेटाबेस request पकड़े। memory 6 gigabytes से ऊपर बढ़ती है और प्रक्रिया operating system द्वारा मार दी जाती है। पुनःप्रयास शुरू से शुरू होता है और उसी तरह विफल होता है।

सामान्य पहला सुधार, “बीच में एक बड़ी कतार जोड़ो”, केवल समस्या को हिलाता है। एक तेज़ producer और एक धीमे उपभोक्ता के बीच एक असीमित कतार हमेशा तब तक बढ़ती है जब तक कुछ टूट न जाए, क्योंकि दोनों दरों के बीच का अंतर कभी बंद नहीं होता। वही विफलता उन सर्विसों में दिखती है जो एक message broker से उससे तेज़ पढ़ती हैं जितना वे एक डेटाबेस में लिख सकती हैं, WebSocket सर्वरों में जो धीमे mobile clients के लिए संदेश buffer करते हैं, और microservices में जो requests को एक धीमे पड़ोसी तक फैलाती हैं।

## संदर्भ और प्रभावी कारक

- **दरें भिन्न और अस्थिर हैं।** producers और उपभोक्ता शायद ही एक ही गति से चलते हैं, और उपभोक्ता की गति उसकी अपनी निर्भरताओं पर भार के साथ बदलती है।
- **memory सीमित है।** हर buffer किया item memory ख़र्च करता है; एक असीमित buffer निरंतर अधिभार के तहत एक धीमा memory leak है।
- **buffers समस्याएँ छिपाते हैं।** एक बड़ा buffer उछालों को अच्छी तरह सोखता है, फिर भारी latency जोड़ता है, एक समस्या जिसे networking दुनिया [bufferbloat](https://en.wikipedia.org/wiki/Bufferbloat) कहती है।
- **कुछ producers प्रतीक्षा कर सकते हैं, कुछ नहीं।** एक file reader अनिश्चित काल तक रुक सकता है; telemetry भेजता एक sensor या एक button click करता उपयोगकर्ता नहीं।
- **संकेतों को सीमाएँ पार करनी होंगी।** एक प्रक्रिया के अंदर, एक promise पर प्रतीक्षा पर्याप्त है। एक नेटवर्क के पार, धीमे होने का संकेत protocol का हिस्सा होना चाहिए।
- **throughput फिर भी मायने रखता है।** producer को बहुत आक्रामक रूप से धीमा करना उपभोक्ता को निष्क्रिय छोड़ता है।

## समाधान

हर असीमित हस्तांतरण को एक सीमित वाले से बदलें, और सीमा को संवाद करने योग्य बनाएँ। दो मुख्य शैलियाँ हैं:

- **अवरोधी या प्रतीक्षारत push।** producer एक सीमित buffer में push करता है। जब buffer भरा हो, तो push तब तक पूरा नहीं होता जब तक जगह न खुले। asynchronous कोड में, `await channel.send(item)` बस अधिक समय लेता है। producer बिना किसी स्पष्ट protocol के धीमा होता है।
- **Pull या माँग-चालित।** उपभोक्ता producer को बताता है कि वह कितने items के लिए तैयार है (“मुझे 64 भेजो”), और producer बकाया माँग से अधिक कभी नहीं भेज सकता। यह [Reactive Streams](https://en.wikipedia.org/wiki/Reactive_Streams) का model है, जहाँ एक subscriber `request(n)` कॉल करता है, और TCP और HTTP/2 में credit-आधारित windows का।

प्रतिभागी हैं:

- **Producer**: काम बनाता है और संकेत का सम्मान प्रतीक्षा करके या केवल माँगा गया भेजकर करता है।
- **सीमित buffer**: छोटे उछालों को समतल करने के लिए items की सीमित संख्या रखता है।
- **उपभोक्ता**: items को अपनी स्वाभाविक गति से प्रोसेस करता है और क्षमता का संकेत देता है, buffer ख़ाली करके निहित रूप से या माँग के ज़रिए स्पष्ट रूप से।
- **अतिप्रवाह नीति**: क्या होता है जब एक producer धीमा नहीं हो सकता। विकल्प हैं गिराना (नवीनतम या सबसे पुराना), नमूना लेना, एकत्र करना, या विफल होना। इसे स्पष्ट रूप से चुनना पैटर्न का हिस्सा है।

Backpressure अपने पड़ोसियों से इसमें भिन्न है कि निर्णय कहाँ रहता है और काम का क्या होता है। [लोड शेडिंग](../लोड-शेडिंग/) में, एक अधिभारित सर्वर requests त्यागता है; backpressure के साथ, काम रखा जाता है और producer धीमा होता है। [रेट लिमिटिंग](../रेट-लिमिटिंग/) और [थ्रॉटलिंग](../थ्रॉटलिंग/) पहले से चुना एक निश्चित बजट लगाते हैं; backpressure उपभोक्ता की वास्तविक, बदलती क्षमता का अनुसरण करता है। [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) एक टिकाऊ कतार में उछाल सोखता है, और केवल तभी अच्छी तरह काम करता है जब वह कतार अपनी गति से खींचने वाले उपभोक्ताओं द्वारा ख़ाली की जाए, जो उपभोक्ता पक्ष पर लागू backpressure है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Producer
    participant B as Bounded buffer (capacity 3)
    participant C as Consumer
    P->>B: send(item 1..3)
    Note over B: buffer full
    P->>B: send(item 4)
    Note over P: send awaits
    C->>B: take()
    B-->>C: item 1
    B-->>P: send(item 4) completes
    C->>B: request more when ready
```

producer buffer को भरा होने तक भरता है। उसका अगला send पूरा नहीं होता। केवल जब उपभोक्ता एक item लेता है तब जगह खुलती है और प्रतीक्षारत send पूरा होता है। producer की गति अब उपभोक्ता की गति से शासित है, बीच में buffer छोटे उछाल सोखता है।

## उदाहरण

नीचे का channel asynchronous TypeScript के लिए एक छोटा सीमित buffer है। `send` केवल जगह होने पर resolve होता है, और `take` केवल एक item होने पर resolve होता है। channel बंद करना उपभोक्ताओं को साफ़-सुथरे ढंग से समाप्त करने देता है।

```typescript
export class ChannelClosedError extends Error {
  constructor() {
    super("Channel is closed");
    this.name = "ChannelClosedError";
  }
}

export class BoundedChannel<T> {
  private readonly items: T[] = [];
  private readonly waitingSenders: Array<() => void> = [];
  private readonly waitingTakers: Array<(result: IteratorResult<T>) => void> = [];
  private closed = false;

  constructor(private readonly capacity: number) {
    if (capacity < 1) throw new RangeError("capacity must be at least 1");
  }

  get size(): number {
    return this.items.length;
  }

  async send(item: T): Promise<void> {
    while (this.items.length >= this.capacity && !this.closed) {
      await new Promise<void>((resolve) => this.waitingSenders.push(resolve));
    }
    if (this.closed) throw new ChannelClosedError();

    const taker = this.waitingTakers.shift();
    if (taker) taker({ value: item, done: false });
    else this.items.push(item);
  }

  take(): Promise<IteratorResult<T>> {
    const item = this.items.shift();
    if (item !== undefined) {
      this.waitingSenders.shift()?.(); // one slot freed, wake one sender
      return Promise.resolve({ value: item, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.waitingTakers.push(resolve));
  }

  close(): void {
    this.closed = true;
    for (const wake of this.waitingSenders.splice(0)) wake();
    for (const taker of this.waitingTakers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncGenerator<T> {
    while (true) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

अब समस्या वाला product import। file reader producer है; डेटाबेस लेखकों की एक निश्चित संख्या उपभोक्ता हैं। क्योंकि `readline` file stream पर आलसी रूप से iterate करता है, `send` पर प्रतीक्षा पढ़ने को भी रोकती है, इसलिए backpressure पूरी तरह disk तक पहुँचता है।

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

interface ProductRow {
  sku: string;
  name: string;
  priceCents: number;
  stock: number;
}

function parseLine(line: string): ProductRow {
  const [sku, name, price, stock] = line.split("\t");
  return { sku, name, priceCents: Math.round(Number(price) * 100), stock: Number(stock) };
}

async function importFeed(path: string, writers = 8): Promise<number> {
  const channel = new BoundedChannel<ProductRow[]>(16); // at most 16 batches in memory
  let imported = 0;

  const producer = (async () => {
    const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
    let batch: ProductRow[] = [];
    try {
      for await (const line of lines) {
        batch.push(parseLine(line));
        if (batch.length === 500) {
          await channel.send(batch); // waits while the writers are behind
          batch = [];
        }
      }
      if (batch.length > 0) await channel.send(batch);
    } finally {
      channel.close();
    }
  })();

  const consumers = Array.from({ length: writers }, async () => {
    for await (const batch of channel) {
      await upsertProducts(batch); // about 3,000 rows per second across all writers
      imported += batch.length;
    }
  });

  await Promise.all([producer, ...consumers]);
  return imported;
}

const count = await importFeed("/data/feeds/supplier-2024-06-01.tsv");
console.log(`Imported ${count} products`);

declare function upsertProducts(rows: ProductRow[]): Promise<void>;
```

memory अब समतल रहती है: 500 rows के अधिकतम 16 batches buffer होते हैं, और 8 batches लिखे जा रहे हैं। import उतना समय लेता है जितना डेटाबेस को चाहिए और उससे अधिक नहीं, और डेटाबेस कभी 8 से अधिक समवर्ती writes नहीं देखता। समायोजन buffer आकार (उछाल सहनशीलता) और लेखक गिनती (उपभोक्ता throughput) चुनने का मामला है।

एक नेटवर्क के पार, उसी विचार को protocol समर्थन चाहिए। एक संदेश उपभोक्ता में, इसका मतलब एक prefetch सीमा सेट करना है ताकि broker उससे अधिक अस्वीकृत संदेश न भेजे जितने आप प्रोसेस कर सकते हैं। एक HTTP सर्विस में, इसका मतलब `Retry-After` के साथ `429` या `503` लौटाना है ताकि caller धीमा हो, जिस बिंदु पर backpressure और load shedding मिलते हैं।

## कब उपयोग करें

- एक producer उससे तेज़ डेटा बना सकता है जितना एक उपभोक्ता प्रोसेस कर सकता है, कभी-कभी भी।
- आप बड़े inputs stream करते हैं: files, डेटाबेस exports, change feeds, media।
- एक उपभोक्ता एक कठोर सीमा वाले संसाधन पर निर्भर है, जैसे एक डेटाबेस connection pool या एक तृतीय-पक्ष API कोटा।
- आप चरणों की pipelines बनाते हैं जहाँ हर चरण का अलग throughput है।
- producer प्रतीक्षा वहन कर सकता है, या उनके बीच का protocol माँग संकेतन का समर्थन करता है।

## कब उपयोग न करें

- जब producer धीमा नहीं किया जा सकता, जैसे live telemetry या बाज़ार डेटा जो देर होने पर बेकार है। एक स्पष्ट अतिप्रवाह नीति (गिराना, नमूना लेना, या एकत्र करना) या [लोड शेडिंग](../लोड-शेडिंग/) चुनें।
- जब स्रोत अविश्वसनीय है और उसे रोकना संसाधनों को खुला रखता है, जैसे एक सार्वजनिक endpoint पर गुमनाम clients। धीमे clients को connections बाँधने देने के बजाय अतिरिक्त काम जल्दी अस्वीकार करें।
- छोटे, सीमित कार्यभारों के लिए जो memory में आराम से फ़िट होते हैं। 200 items पर एक सादा `Promise.all` को किसी channel की ज़रूरत नहीं।
- जब वास्तविक समस्या स्थायी कम-क्षमता है। backpressure सिस्टम को पीछे गिरते हुए स्थिर रखता है, लेकिन backlog फिर भी स्रोत पर बढ़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| pipeline के अंदर सीमित memory और अनुमानित latency | throughput सबसे धीमे चरण से सीमित है |
| कोई चुप डेटा हानि नहीं: काम विलंबित होता है, गिराया नहीं जाता | प्रतीक्षा को upstream धकेलता है, जहाँ यह उपयोगकर्ताओं के लिए timeouts के रूप में उभर सकती है |
| उपभोक्ता की वास्तविक क्षमता के अनुसार स्वचालित रूप से अनुकूलित होता है | प्रक्रिया सीमाओं के पार protocol समर्थन चाहिए |
| bottleneck को दिखाई देने योग्य बनाता है: जो भी प्रतीक्षा कर रहा है वह उसकी ओर इशारा करता है | तर्क करना कठिन; चरणों के बीच चक्रों के साथ deadlocks संभव |
| हर पैमाने पर काम करता है, in-process streams से TCP windows तक | buffer आकार उछाल सहनशीलता बनाम latency के लिए समायोजित करने होंगे |

केंद्रीय तनाव सोखने और मना करने के बीच है। बड़े buffers उछाल सोखते हैं और सबको व्यस्त रखते हैं, लेकिन धीमे होने के संकेत में देरी करते हैं और latency जोड़ते हैं; छोटे buffers संकेत तुरंत प्रसारित करते हैं लेकिन उछालों के बीच चरणों को निष्क्रिय छोड़ते हैं। एक अच्छा डिफ़ॉल्ट एक buffer है जो सामान्य throughput के अधिकतम कुछ सेकंड ढकता है, उसके कितना भरा है इस पर metrics के साथ। जब एक buffer लगातार भरा है, तो आपके पास एक क्षमता समस्या है जिसे backpressure केवल दिखाई देने योग्य बना रहा है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर असीमित कतार खोजें।** thread pool कतारें, in-memory arrays, असीमित `Promise.all` fan-outs, और डिफ़ॉल्ट client buffers आम अपराधी हैं।
- **प्लेटफ़ॉर्म जो देता है उसे उपयोग करें।** Node.js streams `write()` के return मान और `drain` इवेंट से backpressure का संकेत देते हैं, और `stream.pipeline` इसे आपके लिए जोड़ता है। WHATWG streams एक `highWaterMark` और `desiredSize` उपयोग करते हैं। message brokers prefetch या max-in-flight सेटिंग्स देते हैं।
- **संकेत का सम्मान करें।** `write()` के `false` लौटाने को अनदेखा करना और फिर भी लिखना backpressure को पूरी तरह निष्क्रिय करता है जबकि सही दिखता है।
- **स्थान के साथ समय भी सीमित करें।** प्रतीक्षारत sends को एक [टाइमआउट](../टाइमआउट/) या रद्दीकरण के साथ जोड़ें, ताकि एक अटका उपभोक्ता producers को हमेशा के लिए न जमाए।
- **चक्रों पर नज़र रखें।** अगर चरण A B पर प्रतीक्षा करता है और B A पर, तो सीमित buffers deadlock कर सकते हैं। pipelines को चक्रहीन रखें या feedback पथों को उनकी अपनी क्षमता दें।
- **buffer अधिग्रहण मापें।** हर buffer कितना भरा है इसका एक gauge दिखाता है कि bottleneck कहाँ है और कब हिलता है।

## ज्ञात उपयोग

- टीसीपी की sliding receive window, जो एक प्राप्तकर्ता को सीमित करने देती है कि एक प्रेषक कितना अस्वीकृत डेटा भेज सकता है।
- एचटीटीपी/2 और gRPC के प्रति stream और प्रति connection flow control windows।
- रिएक्टिव Streams विनिर्देश, Project Reactor, RxJava, और Akka Streams द्वारा लागू, और Java 9 में `java.util.concurrent.Flow` के रूप में शामिल।
- नोड.जेएस streams और browsers और आधुनिक JavaScript runtimes में उपयोग होने वाला WHATWG Streams मानक।
- गो के buffered channels, जो भरे होने पर प्रेषकों को रोकते हैं।
- काफ़्का और RabbitMQ उपभोक्ता poll आकार और prefetch सीमाओं से प्रवेश नियंत्रित करते हुए।

## संबंधित पैटर्न

- [लोड शेडिंग](../लोड-शेडिंग/): अतिरिक्त काम त्यागता है जब producer धीमा नहीं किया जा सकता या नहीं किया जाना चाहिए।
- [थ्रॉटलिंग](../थ्रॉटलिंग/): उपभोक्ता की live क्षमता का अनुसरण करने के बजाय एक निश्चित बजट लागू करता है।
- [रेट लिमिटिंग](../रेट-लिमिटिंग/): प्रति-client कोटे, अक्सर एक API सीमा पर backpressure व्यक्त करने का तरीक़ा।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): उपभोक्ताओं द्वारा अपनी गति से ख़ाली किया एक टिकाऊ buffer।
- [प्रोड्यूसर-कंज़्यूमर](../प्रोड्यूसर-कंज़्यूमर/): वह समवर्तिता पैटर्न जिसे backpressure निरंतर अधिभार के तहत सुरक्षित बनाता है।
- [रिएक्टिव सिस्टम](../रिएक्टिव-सिस्टम/): वह आर्किटेक्चरल शैली जो backpressure को एक मूल गुण मानती है।
- [स्ट्रीम प्रोसेसिंग](../स्ट्रीम-प्रोसेसिंग/): pipelines जहाँ operators के बीच backpressure आवश्यक है।

## संदर्भ और आगे पढ़ने के लिए

- Jonas Bonér, Dave Farley, Roland Kuhn, और Martin Thompson, “The Reactive Manifesto”, संस्करण 2.0, 2014, और back-pressure पर इसकी शब्दावली प्रविष्टि। <https://www.reactivemanifesto.org/glossary>
- Roland Kuhn, Brian Hanafee, और Jamie Allen, *Reactive Design Patterns*, Manning, 2017। अध्याय 16 Pull, Managed Queue, और Drop सहित flow control पैटर्न शामिल करता है। <https://www.manning.com/books/reactive-design-patterns>
- Reactive Streams विनिर्देश। <https://www.reactive-streams.org/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, दूसरा संस्करण, Pragmatic Bookshelf, 2018। <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Node.js दस्तावेज़ीकरण, “Backpressuring in Streams”। <https://nodejs.org/en/learn/modules/backpressuring-in-streams>
- WHATWG, “Streams Standard”। <https://streams.spec.whatwg.org/>
- David Yanacek, “Avoiding insurmountable queue backlogs”, Amazon Builders' Library। <https://aws.amazon.com/builders-library/avoiding-insurmountable-queue-backlogs/>
- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Wikipedia, “Flow control (data)”। <https://en.wikipedia.org/wiki/Flow_control_(data)>
