---
title: प्रोड्यूसर-कंज़्यूमर
slug: प्रोड्यूसर-कंज़्यूमर
category: concurrency
kind: pattern
summary: काम बनाने वाले कोड को उसे संसाधित करने वाले कोड से एक सीमित buffer से अलग करें, ताकि हर पक्ष अपनी गति से चले और buffer भरा या ख़ाली होने पर तेज़ पक्ष प्रतीक्षा करे।
aliases:
  - प्रोड्यूसर-कंज़्यूमर
  - उत्पादक-उपभोक्ता
  - सीमित बफ़र
  - उत्पादक-उपभोक्ता कतार
  - Producer-Consumer
  - Bounded Buffer
  - Producer-Consumer Queue
tags:
  - concurrency
  - queues
  - backpressure
  - throughput
related:
  - गार्डेड-सस्पेंशन
  - बैकप्रेशर
  - प्रतिस्पर्धी-कंज़्यूमर
  - क्यू-आधारित-लोड-लेवलिंग
  - थ्रेड-पूल
  - पाइप-और-फ़िल्टर
  - रिंग-बफ़र
  - कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस
---
# प्रोड्यूसर-कंज़्यूमर

## सारांश

उत्पादक-उपभोक्ता काम के items बनाने वाली गतिविधियों और उन्हें संभालने वाली गतिविधियों के बीच एक buffer रखता है। उत्पादक buffer में items जोड़ते हैं; उपभोक्ता उन्हें निकालते हैं। एक *सीमित* buffer भरा होने पर उत्पादकों को और ख़ाली होने पर उपभोक्ताओं को प्रतीक्षा कराता है, इसलिए दोनों पक्ष समवर्ती रूप से, अलग गतियों पर चलते हैं, बिना किसी के दूसरे को अभिभूत किए या निष्क्रिय घूमे। यह समवर्ती programming के सबसे पुराने पैटर्नों में से एक है और अभी भी thread pools, logging pipelines, और डेटा imports की रीढ़ है।

## अन्य नाम

सीमित बफ़र (Bounded Buffer), उत्पादक-उपभोक्ता कतार (Producer-Consumer Queue)। एड्सगर डाइक्स्ट्रा ने 1960 के दशक में [semaphores](https://en.wikipedia.org/wiki/Semaphore_(programming)) को प्रेरित करने के लिए इसका उपयोग किया, और पाठ्यपुस्तकीय version [producer-consumer समस्या](https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem) है।

## उद्देश्य

काम के उत्पादन को उसके उपभोग से अलग करें ताकि हर एक समवर्ती रूप से और अपनी दर पर आगे बढ़ सके, एक सीमित buffer के साथ जो छोटे उछालों को समतल करे और एक पक्ष के पीछे गिरने पर backpressure लागू करे।

## समस्या

हर रात आपकी ऑर्डर सर्विस एक marketplace भागीदार से पिछले दिन के ऑर्डर import करती है। भागीदार का API 200 के pages में ऑर्डर लौटाता है। हर ऑर्डर को मान्य करना, आपके domain मॉडल पर map करना, और आपके डेटाबेस में लिखना होगा, जिसमें प्रति ऑर्डर लगभग 15 milliseconds लगते हैं।

पहला कार्यान्वयन एक सरल लूप है: एक page लाएँ, उसके 200 ऑर्डर एक-एक करके लिखें, अगला page लाएँ। डेटाबेस काम करते समय नेटवर्क निष्क्रिय है, और नेटवर्क काम करते समय डेटाबेस निष्क्रिय है। 400,000 ऑर्डरों के एक import में लगभग दो घंटे लगते हैं।

दूसरा कार्यान्वयन हर page जितनी तेज़ी से हो सके लाता है और प्रतीक्षा किए बिना हर ऑर्डर के लिए एक डेटाबेस write चलाता है। import एक मिनट तेज़ है, फिर memory लंबित writes के कई gigabytes तक चढ़ती है, डेटाबेस connection pool ख़त्म हो जाता है, और प्रक्रिया बीच में एक out-of-memory त्रुटि से मर जाती है, एक आधा-imported दिन छोड़ते हुए।

आपको लाना और लिखना ओवरलैप होना, कई writes को समानांतर में चलना, और इस पर कुछ ऊपरी सीमा चाहिए कि लाने वाला लिखने वालों से कितना आगे दौड़ सकता है।

## संदर्भ और प्रभावी कारक

- **उत्पादन और उपभोग अलग दरों पर चलते हैं**, और दरें समय के साथ बदलती हैं: एक धीमा page, एक डेटाबेस checkpoint, बड़े ऑर्डरों का एक उछाल।
- **दोनों को ओवरलैप करना throughput बढ़ाता है**, क्योंकि किसी भी पक्ष को दूसरे के काम करते समय निष्क्रिय नहीं रहना पड़ता।
- **असीमित buffering एक धीमे दिन की प्रतीक्षा में एक memory leak है।** अगर उत्पादक पर्याप्त देर तक उपभोक्ताओं से आगे दौड़ें, तो एक असीमित कतार प्रक्रिया के मरने तक बढ़ती है।
- **उपभोक्ताओं को स्वतंत्र रूप से scale करना पड़ सकता है**: एक उत्पादक, कई उपभोक्ता, या उल्टा।
- **बंद होना व्यवस्थित होना चाहिए।** उपभोक्ताओं को जानना है कि कब और items नहीं आएँगे, और किसी भी पक्ष पर एक त्रुटि को दूसरे को रोकना होगा।
- **क्रम मायने रख सकता है या नहीं।** कई उपभोक्ता items को एक-दूसरे के सापेक्ष क्रम से बाहर संसाधित करते हैं।

## समाधान

एक निश्चित क्षमता और दो blocking ऑपरेशनों के साथ एक साझा buffer प्रस्तुत करें:

- **put(item)**: अगर buffer में जगह है, तो item जोड़ें; अगर वह भरा है, तो उत्पादक को तब तक निलंबित करें जब तक एक उपभोक्ता कुछ न निकाले।
- **take()**: अगर buffer में items हैं, तो एक निकालें; अगर वह ख़ाली है, तो उपभोक्ता को तब तक निलंबित करें जब तक एक उत्पादक कुछ न जोड़े, या जब तक buffer बंद और ख़ाली न हो।

दोनों ऑपरेशन [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/) हैं: “भरा नहीं” `put` की रक्षा करता है, “ख़ाली नहीं” `take` की रक्षा करता है। एक **close** ऑपरेशन जोड़ें ताकि उत्पादक stream के अंत का संकेत दे सकें; उपभोक्ता जो buffered है उसे पूरा करके रुकते हैं।

प्रतिभागी हैं:

- **उत्पादक**: काम के items बनाते हैं और उन्हें `put` करते हैं। वे नहीं जानते कि कौन उपभोग करता है।
- **सीमित buffer**: कतार, उसकी क्षमता, और प्रतीक्षा लॉजिक। अक्सर एक [circular buffer](https://en.wikipedia.org/wiki/Circular_buffer) के रूप में लागू।
- **उपभोक्ता**: items `take` करते हैं और उन्हें संसाधित करते हैं। वे नहीं जानते कि किसने उत्पादन किया।
- **समन्वयक**: दोनों पक्ष शुरू करता है, उत्पादन समाप्त होने पर buffer बंद करता है, और विफलताएँ प्रसारित करता है।

क्षमता मुख्य tuning घुंडी है। यह तय करती है कि buffer कितना उछाल सोख सकता है और कितनी memory रख सकता है, और यह वह तंत्र है जिससे एक धीमा उपभोक्ता एक तेज़ उत्पादक को धीमा करता है: अपने सबसे सरल रूप में [बैकप्रेशर](../बैकप्रेशर/)।

## संरचना

```mermaid
flowchart LR
    P[Producer: fetch partner pages] -->|put, waits when full| B[(Bounded buffer, capacity 500)]
    B -->|take, waits when empty| C1[Consumer 1: write order]
    B -->|take, waits when empty| C2[Consumer 2: write order]
    B -->|take, waits when empty| C3[Consumer 3: write order]
    B -->|take, waits when empty| C4[Consumer 4: write order]
    P -.->|close when done| B
```

उत्पादक pages लाता है और buffer में ऑर्डर रखता है जब तक वह 500 न रखे; फिर `put` उपभोक्ताओं के पकड़ने तक उत्पादक को निलंबित करता है। चार उपभोक्ता समवर्ती रूप से ऑर्डर लेते हैं और उन्हें डेटाबेस में लिखते हैं। जब उत्पादक पूरा करता है, तो वह buffer बंद करता है। उपभोक्ता जो बचा है उसे ख़ाली करते हैं, फिर stream का अंत देखकर बाहर निकलते हैं। किसी भी बिंदु पर memory में 500 से अधिक ऑर्डर प्रतीक्षा नहीं कर रहे, डेटाबेस कितना भी धीमा हो जाए।

## उदाहरण

यह सीमित channel लगभग 60 पंक्तियों में पूरा पैटर्न है। यह items को सीधे एक प्रतीक्षारत उपभोक्ता को सौंपता है जब एक मौजूद हो, अपनी क्षमता तक buffer करता है, और उससे आगे उत्पादकों को निलंबित करता है।

```typescript
export class ChannelClosedError extends Error {
  constructor(message = "channel is closed") {
    super(message);
    this.name = "ChannelClosedError";
  }
}

type PendingPut<T> = { item: T; resolve: () => void; reject: (error: Error) => void };

export class BoundedChannel<T> implements AsyncIterable<T> {
  private readonly buffer: T[] = [];
  private readonly takers: Array<(result: IteratorResult<T, undefined>) => void> = [];
  private readonly putters: PendingPut<T>[] = [];
  private closeReason: Error | undefined;
  private closed = false;

  constructor(private readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) throw new RangeError("capacity must be >= 1");
  }

  put(item: T): Promise<void> {
    if (this.closed) return Promise.reject(this.closeReason ?? new ChannelClosedError());
    const taker = this.takers.shift();
    if (taker) {
      taker({ value: item, done: false }); // hand off directly to a waiting consumer
      return Promise.resolve();
    }
    if (this.buffer.length < this.capacity) {
      this.buffer.push(item);
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => this.putters.push({ item, resolve, reject }));
  }

  take(): Promise<IteratorResult<T, undefined>> {
    if (this.buffer.length > 0) {
      const value = this.buffer.shift()!;
      const putter = this.putters.shift(); // room freed: admit one waiting producer
      if (putter) {
        this.buffer.push(putter.item);
        putter.resolve();
      }
      return Promise.resolve({ value, done: false });
    }
    if (this.closed) return Promise.resolve({ value: undefined, done: true });
    return new Promise((resolve) => this.takers.push(resolve));
  }

  /** No more puts. Consumers drain the buffer, then finish. A reason marks an abnormal stop. */
  close(reason?: Error): void {
    if (this.closed) return;
    this.closed = true;
    this.closeReason = reason;
    for (const putter of this.putters.splice(0)) putter.reject(reason ?? new ChannelClosedError());
    for (const taker of this.takers.splice(0)) taker({ value: undefined, done: true });
  }

  async *[Symbol.asyncIterator](): AsyncIterator<T> {
    for (;;) {
      const result = await this.take();
      if (result.done) return;
      yield result.value;
    }
  }
}
```

रात का import एक उत्पादक को चार उपभोक्ताओं से जोड़ता है। अगर एक उपभोक्ता विफल होता है, तो वह अपनी त्रुटि के साथ channel बंद करता है, जो उत्पादक को उसके अगले `put` पर रोकता है और वास्तविक कारण सामने लाता है।

```typescript
interface PartnerOrder { externalId: string; placedAt: string; lines: { sku: string; qty: number }[] }
interface PartnerApi { pages(since: Date): AsyncIterable<{ orders: PartnerOrder[] }> }
interface OrderRepository { upsertFromPartner(order: PartnerOrder): Promise<void> }

export async function importPartnerOrders(
  partner: PartnerApi,
  orders: OrderRepository,
  since: Date,
  { consumers = 4, bufferSize = 500 } = {},
): Promise<{ imported: number }> {
  const channel = new BoundedChannel<PartnerOrder>(bufferSize);

  const produce = async (): Promise<void> => {
    try {
      for await (const page of partner.pages(since)) {
        for (const order of page.orders) await channel.put(order); // waits when the buffer is full
      }
      channel.close();
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
  };

  const consume = async (): Promise<number> => {
    let count = 0;
    try {
      for await (const order of channel) {
        await orders.upsertFromPartner(order); // idempotent on externalId, so a rerun is safe
        count++;
      }
    } catch (error) {
      channel.close(error as Error);
      throw error;
    }
    return count;
  };

  const [, ...counts] = await Promise.all([
    produce(),
    ...Array.from({ length: consumers }, () => consume()),
  ]);
  return { imported: counts.reduce((sum, n) => sum + n, 0) };
}

const result = await importPartnerOrders(partnerClient, orderRepository, startOfYesterday());
console.info(`imported ${result.imported} partner orders`);

declare const partnerClient: PartnerApi;
declare const orderRepository: OrderRepository;
declare function startOfYesterday(): Date;
```

चार उपभोक्ताओं के साथ डेटाबेस काम चार चौड़ा चलता है, लाना लिखने के साथ ओवरलैप होता है, और memory मोटे तौर पर 500 buffered ऑर्डरों पर सपाट रहती है। वही import जिसमें दो घंटे लगते थे अब लगभग आधे घंटे में पूरा होता है, निष्क्रिय समय के बजाय डेटाबेस से सीमित।

## कब उपयोग करें

- काम के दो चरण अलग या परिवर्तनशील गतियों पर चलते हैं, और आप चाहते हैं कि वे ओवरलैप हों।
- एक पक्ष को स्वतंत्र रूप से scale करना होगा: कई लेखकों को भरने वाला एक पाठक, या एक log लेखक को भरने वाले कई request handlers।
- आपको memory या एक downstream संसाधन की रक्षा के लिए in-flight काम पर एक कठोर सीमा चाहिए।
- आप उछालों को समतल करना चाहते हैं: उत्पादन के एक छोटे spike को गिराने या अस्वीकार करने के बजाय सोखा जाना चाहिए।
- उत्पादक को यह नहीं जानना या परवाह करना चाहिए कि items कैसे, या कितने workers द्वारा, संसाधित होते हैं।

## कब उपयोग न करें

- उत्पादक और उपभोक्ता हमेशा एक ही गति से चलते हैं और काम छोटा है। एक सीधी फ़ंक्शन कॉल सरल और तेज़ है।
- items को कड़ाई से क्रम में संसाधित करना होगा और काम विभाजित नहीं हो सकता। कई उपभोक्ता क्रम तोड़ते हैं; एक अकेला उपभोक्ता आपको एक लूप पर कोई लाभ नहीं दे सकता। (क्रमबद्ध स्थिति अपडेट के लिए उपयोग होने वाले एकल-उपभोक्ता प्रकार के लिए [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) देखें।)
- उत्पादक और उपभोक्ता अलग प्रक्रियाओं या सर्विसों में रहते हैं। [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) और [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) के साथ एक message broker उपयोग करें; एक in-memory buffer crash पर सब कुछ खोता है।
- काम को restarts से बचना होगा। in-memory buffers स्थायी नहीं हैं; एक स्थायी कतार या [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करें।
- उत्पादक को कभी प्रतीक्षा नहीं करनी चाहिए, उदाहरण के लिए एक latency-महत्वपूर्ण request पथ। तब एक भरे buffer को रोकने के बजाय गिराना, अस्वीकार करना, या shed करना होगा; उस नीति को स्पष्ट रूप से तय करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्पादन और उपभोग को ओवरलैप करता है, throughput बढ़ाते हुए | एक component, tune करने को एक क्षमता, और बंद करने का लॉजिक जोड़ता है |
| सीमित क्षमता memory को सीमित करती है और backpressure लागू करती है | एक भरा buffer उत्पादकों को रोकता है, जो upstream कॉलरों को आश्चर्यचकित कर सकता है |
| उत्पादक और उपभोक्ता स्वतंत्र रूप से scale और विकसित होते हैं | कई उपभोक्ता items के बीच क्रम खोते हैं |
| काम गिराए बिना छोटे उछाल सोखता है | buffered items crash पर खो जाते हैं |
| सरल, अच्छी तरह से समझा गया, और हर मानक library में उपलब्ध | दोनों पक्षों के बीच त्रुटि प्रसार को सोचा-समझा डिज़ाइन चाहिए |

केंद्रीय तनाव buffer आकार है। एक छोटा buffer memory कम और latency अनुमानित रखता है लेकिन दोनों पक्षों को कसकर युग्मित करता है, इसलिए एक पक्ष पर कोई भी रुकावट दूसरे को रोकती है। एक बड़ा buffer उन्हें अलग करता है और लंबे उछाल सोखता है, लेकिन यह एक स्थायी रूप से बहुत धीमे उपभोक्ता को buffer भरने तक छिपाता है, और यह crash पर खोए काम की मात्रा और items के प्रतीक्षा में बैठने का समय बढ़ाता है। [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) मदद करता है: buffer में items की औसत संख्या आगमन दर गुणा औसत प्रतीक्षा के बराबर है, इसलिए क्षमता उस उछाल से चुनें जिसे आप सोखना चाहते हैं, और हमेशा भरे buffer को एक संकेत मानें कि आपको अधिक buffer नहीं, अधिक उपभोक्ता चाहिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **buffer को हमेशा सीमित करें।** “असीमित” इस पैटर्न में सबसे सामान्य production bug है। Java का `LinkedBlockingQueue` डिफ़ॉल्ट रूप से असीमित है; एक क्षमता दें।
- **भरे-buffer नीति तय करें।** उत्पादक को रोकें (जैसा यहाँ), सबसे नया गिराएँ, सबसे पुराना गिराएँ, या एक त्रुटि से अस्वीकार करें। logging pipelines अक्सर गिराती हैं; वित्तीय imports रोकते हैं।
- **अंत का स्पष्ट रूप से संकेत दें।** channel बंद करना, या प्रति उपभोक्ता एक “poison pill” sentinel रखना, उपभोक्ताओं को बाहर निकलने को कहता है। इसके बिना वे हमेशा प्रतीक्षा करते हैं।
- **विफलता को दोनों दिशाओं में प्रसारित करें।** एक विफल उपभोक्ता को उत्पादक को रोकना होगा, और एक विफल उत्पादक को उपभोक्ताओं को रोकना होगा। उदाहरण त्रुटि के साथ channel बंद करता है ताकि हर पक्ष एक ही कारण देखे।
- **उपभोक्ताओं को idempotent बनाएँ।** अगर आप एक विफल import फिर से चलाते हैं, तो विफलता से पहले संसाधित items फिर से आएँगे; [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) उसे हानिरहित बनाता है।
- **कतार गहराई देखें।** buffer आकार और उत्पादक प्रतीक्षा समय को metrics के रूप में निर्यात करें; क्षमता पर टिका buffer का मतलब है कि उपभोक्ता bottleneck हैं।
- **threads होने पर library version उपयोग करें।** Java का `BlockingQueue`, .NET का `System.Threading.Channels`, Go के buffered channels, और Python का `queue.Queue` सभी इस पैटर्न को सही ढंग से लागू करते हैं।

## ज्ञात उपयोग

- जावा के `java.util.concurrent.BlockingQueue` कार्यान्वयन (`ArrayBlockingQueue`, `LinkedBlockingQueue`) और उन पर बने executors।
- डॉटनेट का `System.Threading.Channels`, सीमित channels और कॉन्फ़िगर करने योग्य full-mode नीतियों के साथ।
- गो के buffered channels, जो [कम्युनिकेटिंग सीक्वेंशियल प्रोसेस](../कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस/) की परंपरा में producer-consumer को एक भाषा primitive बनाते हैं।
- पाइथन का `maxsize` के साथ `queue.Queue`।
- एलमैक्स डिसरप्टर, एक उच्च-प्रदर्शन [रिंग बफ़र](../रिंग-बफ़र/) जो उत्पादकों और उपभोक्ताओं के बीच एक कतार को बदलता है।
- लॉगिंग libraries के asynchronous appenders, जो एक पृष्ठभूमि लेखक thread के लिए log इवेंट buffer करते हैं।

## संबंधित पैटर्न

- [गार्डेड सस्पेंशन](../गार्डेड-सस्पेंशन/): `put` और `take` दोनों के पीछे का प्रतीक्षा तंत्र।
- [बैकप्रेशर](../बैकप्रेशर/): सामान्य सिद्धांत; एक सीमित buffer इसका सबसे सरल in-process रूप है।
- [थ्रेड पूल](../थ्रेड-पूल/): worker उपभोक्ताओं के एक निश्चित समूह के साथ tasks की एक producer-consumer कतार।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक message broker उपयोग करते हुए, प्रक्रियाओं के पार वही आकार।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): एक स्थायी कतार जो एक सर्विस को भार spikes से बचाती है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): कई producer-consumer चरणों को एक pipeline में जोड़ता है।
- [रिंग बफ़र](../रिंग-बफ़र/): एक निश्चित-आकार, अक्सर lock-मुक्त, buffer कार्यान्वयन।
- [कम्युनिकेटिंग सीक्वेंशियल प्रोसेस](../कम्युनिकेटिंग-सीक्वेंशियल-प्रोसेस/): समवर्तिता को पूरी तरह channels पर संवाद करने वाली प्रक्रियाओं के रूप में मॉडल करता है।

## संदर्भ और आगे पढ़ने के लिए

- Edsger W. Dijkstra, “Cooperating Sequential Processes”, EWD 123, 1965। <https://www.cs.utexas.edu/~EWD/transcriptions/EWD01xx/EWD123.html>
- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, और Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006, अध्याय 5, “Building Blocks”, blocking कतारों और producer-consumer पैटर्न पर। <https://jcip.net/>
- Doug Lea, *Concurrent Programming in Java: Design Principles and Patterns*, दूसरा संस्करण, Addison-Wesley, 1999।
- Oracle, “BlockingQueue”, Java SE 21 API दस्तावेज़ीकरण। <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/BlockingQueue.html>
- Microsoft, “System.Threading.Channels library”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/core/extensions/channels>
- Python दस्तावेज़ीकरण, “queue: A synchronized queue class”। <https://docs.python.org/3/library/queue.html>
- Wikipedia, “Producer-consumer problem”। <https://en.wikipedia.org/wiki/Producer%E2%80%93consumer_problem>
