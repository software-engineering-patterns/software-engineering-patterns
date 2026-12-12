---
title: रिक्वेस्ट बैच
slug: रिक्वेस्ट-बैच
category: distributed-systems
kind: pattern
summary: कई छोटे requests को एक नेटवर्क संदेश में जोड़ें ताकि प्रति-संदेश अतिरिक्त भार प्रति request एक बार के बजाय प्रति batch एक बार चुकाया जाए।
aliases:
  - रिक्वेस्ट बैच
  - अनुरोध समूहन
  - Request Batch
  - Batching
  - Request batching
tags:
  - distributed-systems
  - networking
  - throughput
  - performance
related:
  - रिक्वेस्ट-पाइपलाइन
  - सिंगल-सॉकेट-चैनल
  - सिंगुलर-अपडेट-क्यू
  - राइट-अहेड-लॉग
  - रिक्वेस्ट-कोअलेसिंग
  - बैकप्रेशर
  - रेप्लिकेटेड-लॉग
---
# रिक्वेस्ट बैच

## सारांश

एक request batch client पर कई requests इकट्ठा करता है और उन्हें सर्वर को एक संदेश के रूप में भेजता है। सर्वर पूरा batch संसाधित करता है और हर request के लिए एक अलग परिणाम के साथ एक response लौटाता है। क्योंकि नेटवर्क, serialization, और disk अतिरिक्त भार प्रति request के बजाय प्रति संदेश चुकाए जाते हैं, वही hardware प्रति सेकंड कहीं अधिक requests संभालता है, batch भरने के दौरान एक छोटे, सीमित विलंब की क़ीमत पर।

## अन्य नाम

समूहन (batching), अनुरोध समूहन (request batching)। Kafka प्रतीक्षा समय को “linger” कहता है; डेटाबेस भंडारण-पक्ष संस्करण को group commit कहते हैं।

## उद्देश्य

कई requests एक साथ भेजकर throughput बढ़ाएँ और प्रति-request लागत घटाएँ, जबकि उस अतिरिक्त latency को सीमित करें जो हर request batch भरने की प्रतीक्षा करते हुए झेल सकता है।

## समस्या

एक इन्वेंटरी सर्विस checkout से स्टॉक आरक्षण प्राप्त करती है। हर आरक्षण छोटा है: एक SKU, एक मात्रा, और एक ऑर्डर ID, लगभग 80 bytes का payload। इन्वेंटरी सर्विस एक प्रतिकृत cluster है, और हर write उसके leader से गुज़रता है, जो उसे एक [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) में जोड़ता है, log को disk पर बलपूर्वक लिखता है, और उसकी प्रतिकृति बनाता है।

एक flash sale के दौरान, checkout प्रति सेकंड 20,000 आरक्षण भेजता है। हर एक अपना नेटवर्क संदेश बनता है अपने headers के साथ, दोनों छोरों पर अपनी system call, अपना serialization pass, और leader पर अपना disk flush। एक flush तेज़ भंडारण पर भी लगभग एक मिलीसेकंड लेता है, इसलिए प्रति request flush करने वाला leader प्रति सेकंड लगभग 1,000 writes पर अटक जाता है, चाहे हर write कितना भी छोटा हो। नेटवर्क भी अक्षम है: TCP और framing अतिरिक्त भार 80 bytes के payload से बड़ा हो सकता है। cluster अपनी disks और links की क्षमता के एक अंश पर संतृप्त होता है, और अधिक checkout instances जोड़ना केवल queue लंबी करता है।

कोई भी व्यक्तिगत लागत इस पर बहुत निर्भर नहीं करती कि संदेश में कितना डेटा है। 64 KB का एक flush लगभग 80 bytes के flush जितना ख़र्च करता है। बर्बादी उन निश्चित लागतों को हज़ारों बार चुकाने में है।

## संदर्भ और प्रभावी कारक

- **निश्चित प्रति-संदेश लागतें हावी हैं।** headers, system calls, context switches, स्वीकृतियाँ, और disk flushes लगभग समान ख़र्च करते हैं चाहे संदेश एक request ढोए या सौ।
- **latency बजट वास्तविक हैं।** एक batch भरने की प्रतीक्षा उसमें हर request में विलंब जोड़ती है। कॉलर असीमित प्रतीक्षाएँ स्वीकार नहीं करेंगे।
- **भार असमान है।** भारी भार के तहत, batches तुरंत भरते हैं। हल्के भार के तहत, एक batch शायद कभी न भरे, इसलिए समय को भी भेजना ट्रिगर करना होगा।
- **आंशिक विफलता।** एक batch में एक request सत्यापन में विफल हो सकता है जबकि दूसरे सफल हों। कॉलरों को अलग परिणाम चाहिए।
- **संदेश आकार सीमाएँ।** सर्वर, brokers, और proxies संदेश आकार सीमित करते हैं। बिना सीमा बढ़ने वाला एक batch अस्वीकार होता है।
- **निष्पक्षता और memory।** एक buffer में requests रखने वाले client को उस buffer को सीमित करना होगा, वरना एक धीमा सर्वर client memory दबाव में बदल जाता है।

## समाधान

कॉलरों और connection के बीच एक batcher रखें। कॉलर अलग requests जमा करते हैं और अपने अलग परिणाम के लिए एक promise पाते हैं। batcher लंबित requests इकट्ठा करता है और उन्हें एक संदेश के रूप में flush करता है जब इनमें से कोई शर्त पूरी हो:

1. batch एक आकार सीमा (एक गिनती, एक byte आकार, या दोनों) तक पहुँचता है।
2. batch में सबसे पुराना request **linger time** के लिए प्रतीक्षा कर चुका है, एक छोटा कॉन्फ़िगर किया विलंब जैसे 5 मिलीसेकंड।

सर्वर batch खोलता है, हर request संसाधित करता है (आदर्श रूप से उन्हें एक log append और एक flush से लागू करते हुए), और उसी क्रम में या request ID से key किए परिणामों की एक सूची के साथ उत्तर देता है। batcher फिर हर कॉलर के promise को उसके अपने परिणाम या त्रुटि से पूरा करता है।

प्रतिभागी हैं:

- **कॉलर**: एक request जमा करता है और एक परिणाम की प्रतीक्षा करता है। यह नहीं जानता कि batching होती है।
- **Batcher**: requests buffer करता है, तय करता है कि कब flush करना है, और परिणामों को वापस कॉलरों तक map करता है।
- **Batch संदेश**: कई requests और, वापसी में, कई परिणाम ढोने वाला wire फ़ॉर्मेट।
- **सर्वर**: दक्षता के लिए batch को एक इकाई के रूप में संसाधित करता है, लेकिन प्रति request सफलता या विफलता रिपोर्ट करता है।

batch एक transport और दक्षता चिंता है, ट्रांज़ैक्शन नहीं। जब तक आपका protocol अन्यथा न कहे, एक batch के अंदर requests स्वतंत्र हैं: कुछ विफल हो सकते हैं जबकि दूसरे सफल हों।

## संरचना

```mermaid
sequenceDiagram
    participant A as Caller A
    participant B as Caller B
    participant C as Caller C
    participant Bt as Batcher
    participant S as Server
    A->>Bt: reserve SKU-1
    B->>Bt: reserve SKU-2
    C->>Bt: reserve SKU-3
    Note over Bt: size limit reached or linger time elapsed
    Bt->>S: batch [SKU-1, SKU-2, SKU-3]
    Note over S: one log append, one flush
    S-->>Bt: results [ok, out of stock, ok]
    Bt-->>A: ok
    Bt-->>B: out of stock
    Bt-->>C: ok
```

तीन कॉलर स्वतंत्र रूप से जमा करते हैं। batcher उनके requests तब तक रखता है जब तक flush शर्तों में से एक न लगे, फिर एक अकेला संदेश भेजता है। सर्वर तीनों को एक flush के साथ अपने log में लिखता है और तीन परिणाम लौटाता है। batcher हर परिणाम को उसके कॉलर तक वापस route करता है।

## उदाहरण

यह batcher गिनती पर, अनुमानित आकार पर, या एक linger time के बाद flush करता है, जो भी पहले हो। यह buffered requests की संख्या सीमित करता है और अलग परिणाम रिपोर्ट करता है।

```typescript
export type BatchResult<R> = { ok: true; value: R } | { ok: false; error: string };

export interface BatcherOptions<Q, R> {
  maxBatchSize: number;   // requests per batch
  maxBatchBytes: number;  // estimated payload bytes per batch
  lingerMs: number;       // longest a request waits for company
  maxBuffered: number;    // backpressure limit
  sizeOf: (request: Q) => number;
  sendBatch: (requests: Q[]) => Promise<BatchResult<R>[]>;
}

interface Entry<Q, R> {
  request: Q;
  resolve: (value: R) => void;
  reject: (error: Error) => void;
}

export class RequestBatcher<Q, R> {
  private buffer: Entry<Q, R>[] = [];
  private bufferBytes = 0;
  private lingerTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(private readonly options: BatcherOptions<Q, R>) {}

  submit(request: Q): Promise<R> {
    if (this.buffer.length >= this.options.maxBuffered) {
      return Promise.reject(new Error("batcher full; retry later"));
    }
    return new Promise<R>((resolve, reject) => {
      this.buffer.push({ request, resolve, reject });
      this.bufferBytes += this.options.sizeOf(request);

      if (
        this.buffer.length >= this.options.maxBatchSize ||
        this.bufferBytes >= this.options.maxBatchBytes
      ) {
        this.flush();
      } else if (this.lingerTimer === undefined) {
        this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
      }
    });
  }

  flush(): void {
    if (this.lingerTimer !== undefined) {
      clearTimeout(this.lingerTimer);
      this.lingerTimer = undefined;
    }
    if (this.buffer.length === 0) return;

    const batch = this.buffer.splice(0, this.options.maxBatchSize);
    this.bufferBytes = this.buffer.reduce((sum, e) => sum + this.options.sizeOf(e.request), 0);
    if (this.buffer.length > 0) {
      this.lingerTimer = setTimeout(() => this.flush(), this.options.lingerMs);
    }

    this.options
      .sendBatch(batch.map((e) => e.request))
      .then((results) => {
        if (results.length !== batch.length) {
          throw new Error(`expected ${batch.length} results, got ${results.length}`);
        }
        results.forEach((result, i) => {
          const entry = batch[i]!;
          if (result.ok) entry.resolve(result.value);
          else entry.reject(new Error(result.error));
        });
      })
      .catch((error: unknown) => {
        const reason = error instanceof Error ? error : new Error(String(error));
        for (const entry of batch) entry.reject(reason);
      });
  }
}
```

checkout कोड एक बार में एक ऑर्डर का स्टॉक आरक्षित करता है और कभी batch नहीं देखता।

```typescript
interface Reservation { orderId: string; sku: string; quantity: number }
interface ReservationConfirmed { reservationId: string; expiresAt: string }

const reservations = new RequestBatcher<Reservation, ReservationConfirmed>({
  maxBatchSize: 200,
  maxBatchBytes: 64 * 1024,
  lingerMs: 5,
  maxBuffered: 10_000,
  sizeOf: (r) => r.orderId.length + r.sku.length + 16,
  sendBatch: async (requests) => {
    const response = await fetch("https://inventory.internal/v1/reservations:batch", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ requests }),
      signal: AbortSignal.timeout(2_000),
    });
    if (!response.ok) throw new Error(`inventory returned ${response.status}`);
    const body = (await response.json()) as { results: BatchResult<ReservationConfirmed>[] };
    return body.results;
  },
});

export async function reserveStock(orderId: string, sku: string, quantity: number) {
  try {
    const confirmed = await reservations.submit({ orderId, sku, quantity });
    return { status: "reserved" as const, reservationId: confirmed.reservationId };
  } catch (error) {
    return { status: "failed" as const, reason: (error as Error).message };
  }
}
```

सर्वर पर, मेल खाता handler हर आरक्षण सत्यापित करता है, हर वैध को एक अकेले write में log में जोड़ता है, एक बार flush करता है, और request क्रम में परिणाम सूची बनाता है। एक अज्ञात SKU का आरक्षण अकेला विफल होता है; batch में बाक़ी 199 सफल होते हैं।

## कब उपयोग करें

- requests छोटे और असंख्य हैं, और निश्चित प्रति-संदेश लागतें (नेटवर्क round trips, system calls, disk flushes) उनकी संसाधन लागत पर हावी हैं।
- सर्वर requests के एक समूह को वही requests एक-एक करने से सस्ते में संसाधित कर सकता है, उदाहरण के लिए एक log append और एक flush से।
- कॉलर कहीं ऊँचे throughput के बदले कुछ मिलीसेकंड की अतिरिक्त latency सह सकते हैं।
- आप एक log की प्रतिकृति बनाते हैं और प्रति प्रतिकृति संदेश कई प्रविष्टियाँ भेजना चाहते हैं।
- एक client कई स्वतंत्र lookups करता है जिनका सर्वर एक query से उत्तर दे सकता है, जैसे ID से 50 product records load करना।

## कब उपयोग न करें

- latency throughput से अधिक मायने रखती है और ट्रैफ़िक हल्का है, इसलिए batches शायद ही भरते हैं और हर request पूरा linger time चुकाता है।
- requests पहले से बड़े हैं। बड़े payloads को batch करना अधिकतर memory दबाव जोड़ता है और एक विफलता को अधिक काम पर प्रभाव डालने देता है।
- सर्वर हर request को स्वतंत्र रूप से संसाधित करता है बिना किसी साझा लागत के जिसे परिशोधित किया जा सके; तब batching केवल एक प्रतीक्षा जोड़ती है।
- कॉलरों को एक batch में requests का एक साथ सफल या विफल होना चाहिए। वह एक ट्रांज़ैक्शन है; एक batch को atomic मानने के बजाय एक ऐसा protocol उपयोग करें जो उसे देता हो।
- लक्ष्य दोहराए समान requests हटाना है। वह [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/) है।
- लक्ष्य requests के बीच responses की प्रतीक्षा बंद करना है। वह एक [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/) है, जिसे आप batching के साथ जोड़ सकते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे requests के लिए कहीं ऊँचा throughput | प्रति request एक linger time तक latency जोड़ता है |
| कम संदेश, system calls, और disk flushes | अधिक जटिल client: buffering, timers, परिणाम routing |
| बड़े payloads पर बेहतर compression और serialization दक्षता | एक transport विफलता batch में हर request विफल करती है |
| सर्वर थोक काम अनुकूलित कर सकता है (एक flush, थोक query) | प्रति-request त्रुटि रिपोर्टिंग को एक समृद्ध wire फ़ॉर्मेट चाहिए |
| buffer सीमा के ज़रिए backpressure का स्वाभाविक बिंदु | बड़े batches memory उपयोग और tail latency बढ़ाते हैं |

केंद्रीय तनाव latency बनाम throughput है। एक लंबा linger और बड़े batches अधिक अतिरिक्त भार परिशोधित करते हैं लेकिन हर request से अधिक प्रतीक्षा करवाते हैं और batch विफल होने पर अधिक काम जोखिम में डालते हैं। एक शून्य linger time हल्के भार के तहत सबसे कम latency देता है और भारी भार के तहत फिर भी स्वाभाविक रूप से batch करता है, क्योंकि पिछले batch के उड़ान में रहते आने वाले requests अपने आप जमा होते हैं। कई सिस्टम ठीक वही अनुकूली व्यवहार उपयोग करते हैं: निष्क्रिय होने पर तुरंत भेजो, व्यस्त होने पर स्वचालित रूप से batch करो। linger time को केवल चरम throughput के विरुद्ध नहीं, अपने latency बजट के विरुद्ध समायोजित करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **जो भी पहले आए उस पर flush करें।** गिनती, bytes, और समय सीमाएँ सभी मायने रखती हैं। अकेली गिनती हल्के भार के तहत रुकती है; अकेला समय भारी भार के तहत अति-बड़े batches देता है।
- **अनुकूली batching।** एक निश्चित linger के बजाय, requests को केवल तब जमा होने दें जब पिछला batch उड़ान में हो। कई log प्रतिकृतिकर्ता ऐसे ही काम करते हैं: अगला batch वह सब है जो पिछले के भेजे जाने के बाद आया।
- **प्रति-request परिणाम।** प्रति request एक परिणाम लौटाएँ, या तो स्थिति से या एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) से key किया। एक batch को कभी एक सफलता या विफलता flag में न समेटें जब तक batch वास्तव में atomic न हो।
- **पुनःप्रयास।** अगर पूरा batch transport में विफल होता है, तो उसका पुनःप्रयास कुछ requests को दो बार लागू कर सकता है। सर्वर handlers को [idempotent](https://en.wikipedia.org/wiki/Idempotence) बनाएँ, उदाहरण के लिए प्रति request एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) के साथ।
- **सर्वर पर group commit।** सर्वर-पक्ष समकक्ष कई connections के log writes को एक flush में batch करता है। एक [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/) इसे आसान बनाता है: queue में सब कुछ निकालो, लिखो, एक बार flush करो, फिर सभी प्रतीक्षारत requests पूरे करो।
- **Nagle's algorithm से संबंध।** TCP का [Nagle's algorithm](https://en.wikipedia.org/wiki/Nagle%27s_algorithm) byte स्तर पर छोटे writes batch करता है। application-स्तर batching आमतौर पर बेहतर है क्योंकि वह request सीमाएँ जानती है, और कई सिस्टम Nagle अक्षम करते हैं ताकि उनके अपने batching निर्णय और विलंबित न हों।
- **टेस्टिंग।** `sendBatch` और एक नकली timer inject करें। assert करें कि batches आकार सीमा पर flush होते हैं, कि एक अकेला request linger time के बाद flush होता है, और कि एक विफल transport batch में हर कॉलर को अस्वीकार करता है।

## ज्ञात उपयोग

- अपाचे काफ़्का producers `batch.size` और `linger.ms` से नियंत्रित, प्रति partition records समूहित करते हैं।
- पोस्टग्रेएसक्यूएल समवर्ती ट्रांज़ैक्शन के commits को कम WAL flushes में समूहित करने के लिए `commit_delay` और `commit_siblings` देता है।
- GraphQL सर्वरों के लिए डेटालोडर library एक ही tick में जारी अलग key loads इकट्ठा करती है और एक batch loading फ़ंक्शन को एक बार कॉल करती है।
- राफ़्ट और ज़ूकीपर कार्यान्वयन प्रति प्रतिकृति संदेश कई log प्रविष्टियाँ भेजते हैं।
- कई cloud APIs batch endpoints उजागर करती हैं। अमेज़न SQS `SendMessageBatch` प्रति प्रविष्टि सफलता या विफलता रिपोर्ट करता है, और अमेज़न DynamoDB `BatchWriteItem` वे items लौटाता है जिन्हें वह संसाधित नहीं कर सका ताकि कॉलर उनका पुनःप्रयास कर सके।

## संबंधित पैटर्न

- [रिक्वेस्ट पाइपलाइन](../रिक्वेस्ट-पाइपलाइन/): संदेशों को विलय करने के बजाय round trips अतिव्याप्त करता है; दोनों अच्छी तरह जुड़ते हैं।
- [सिंगल-सॉकेट चैनल](../सिंगल-सॉकेट-चैनल/): वह क्रमित connection जिस पर batches आमतौर पर यात्रा करते हैं।
- [सिंगुलर अपडेट क्यू](../सिंगुलर-अपडेट-क्यू/): सर्वर को एक log write से कई requests निकालने और लागू करने देता है।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): जहाँ batching सबसे अधिक बचाती है, कई प्रविष्टियों में एक flush साझा करके।
- [रिक्वेस्ट कोअलेसिंग](../रिक्वेस्ट-कोअलेसिंग/): दोहराए requests विलय करता है; batching हर request को अलग रखती है।
- [बैकप्रेशर](../बैकप्रेशर/): buffer सीमा वह है जिससे एक batcher कॉलरों पर वापस धकेलता है।
- [रेप्लिकेटेड लॉग](../रेप्लिकेटेड-लॉग/): leaders प्रविष्टियों को प्रतिकृति संदेशों में batch करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023। <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, “Request Batch”, martinfowler.com। <https://martinfowler.com/articles/patterns-of-distributed-systems/request-batch.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। <https://dataintensive.net/>
- Apache Kafka दस्तावेज़ीकरण, producer कॉन्फ़िगरेशन (`batch.size`, `linger.ms`)। <https://kafka.apache.org/documentation/>
- PostgreSQL दस्तावेज़ीकरण, “WAL Configuration”। <https://www.postgresql.org/docs/current/wal-configuration.html>
- GraphQL Foundation, DataLoader। <https://github.com/graphql/dataloader>
- Martin Thompson, “Smart Batching”, Mechanical Sympathy blog, 2011।
- Wikipedia, “Nagle's algorithm”। <https://en.wikipedia.org/wiki/Nagle%27s_algorithm>
