---
title: ट्रांज़ैक्शन लॉग टेलिंग
slug: ट्रांज़ैक्शन-लॉग-टेलिंग
category: microservices
kind: pattern
summary: outbox table में लिखे संदेशों को डेटाबेस का ट्रांज़ैक्शन log पढ़कर प्रकाशित करें, ताकि हर committed बदलाव बिना polling के commit क्रम में message broker तक पहुँचे।
aliases:
  - ट्रांज़ैक्शन लॉग टेलिंग
  - लेनदेन लॉग अनुसरण
  - लॉग-आधारित संदेश रिले
  - Transaction Log Tailing
  - Log-Based Message Relay
  - Outbox via Change Data Capture
tags:
  - messaging
  - microservices
  - change-data-capture
  - consistency
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - पोलिंग-पब्लिशर
  - चेंज-डेटा-कैप्चर
  - आइडेम्पोटेंट-रिसीवर
  - राइट-अहेड-लॉग
  - इवेंट-सोर्सिंग
  - सागा
  - मैसेज-ब्रोकर
---
# ट्रांज़ैक्शन लॉग टेलिंग

## सारांश

ट्रांज़ैक्शन लॉग टेलिंग एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के message relay को लागू करने का एक तरीक़ा है। एक relay प्रक्रिया डेटाबेस का ट्रांज़ैक्शन log (PostgreSQL write-ahead log, MySQL binary log, एक MongoDB oplog) पढ़ती है, outbox table में डाली गई पंक्तियाँ चुनती है, और उन्हें एक message broker पर प्रकाशित करती है। क्योंकि log केवल committed बदलाव दर्ज करता है, commit क्रम में, relay ठीक वही प्रकाशित करता है जो application ने commit किया, कम latency के साथ और tables पर बिना किसी polling query के।

## अन्य नाम

लॉग-आधारित संदेश रिले (log-based message relay), [परिवर्तन डेटा कैप्चर](https://en.wikipedia.org/wiki/Change_data_capture) के ज़रिए आउटबॉक्स (outbox via CDC)। डेबेज़ियम अपने कार्यान्वयन को “आउटबॉक्स इवेंट राउटर” कहता है।

## उद्देश्य

एक सर्विस द्वारा अपनी outbox table में committed संदेशों को विश्वसनीय रूप से प्रकाशित करें, क्रम में और कम latency के साथ, डेटाबेस पर query भार जोड़े बिना या application से outbox पंक्ति डालने के अलावा कुछ भी करवाए बिना।

## समस्या

एक order सर्विस PostgreSQL में एक नया ऑर्डर लिखती है और उसे Kafka पर एक `OrderCreated` इवेंट से बाक़ी सिस्टम को बताना है। डेटाबेस में लिखना और फिर Kafka पर प्रकाशित करना एक dual write है: अगर प्रक्रिया दोनों के बीच crash होती है, तो ऑर्डर मौजूद है और किसी को पता नहीं चलता; अगर वह पहले प्रकाशित करती है, तो उपभोक्ता एक ऐसे ऑर्डर के बारे में सुन सकते हैं जो rollback हो गया। [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) इवेंट को ऑर्डर वाले उसी स्थानीय ट्रांज़ैक्शन में एक `outbox` table में डालकर इसे ठीक करता है। अब किसी चीज़ को उस table से पंक्तियाँ Kafka तक ले जानी होंगी।

सबसे सरल relay एक [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) है जो हर कुछ सौ milliseconds में outbox table को query करता है। 3,000 ऑर्डर प्रति सेकंड पर, वह relay एक समस्या बनता है। बार-बार की polling queries ऑर्डर कार्यभार से प्रतिस्पर्धा करती हैं, latency poll अंतराल से सीमित है, और समवर्ती ट्रांज़ैक्शनों में सख़्त commit क्रम में प्रकाशित करना केवल queries से आश्चर्यजनक रूप से कठिन है: कम ID वाली एक पंक्ति ऊँची ID वाली पंक्ति के बाद commit हो सकती है, इसलिए “मेरे देखे अंतिम ID के बाद सब कुछ” चुपचाप संदेश छोड़ देता है।

डेटाबेस पहले से अपनी स्थायित्व और प्रतिकृति के लिए हर committed बदलाव का एक परिपूर्ण, क्रमबद्ध रिकॉर्ड रखता है। आप उसके बजाय उसे पढ़ना चाहते हैं।

## संदर्भ और प्रभावी कारक

- **परमाणुता।** बिज़नेस बदलाव और संदेश को एक साथ commit या विफल होना चाहिए, जो outbox पहले से देता है।
- **क्रम।** उपभोक्ताओं को अक्सर एक aggregate के इवेंट उसी क्रम में चाहिए जिसमें वे commit हुए।
- **Latency।** downstream सर्विसें इवेंट milliseconds के भीतर चाहती हैं, अगले poll के बाद नहीं।
- **डेटाबेस भार।** एक गर्म outbox table पर polling queries और index रखरखाव वास्तविक क्षमता खाते हैं।
- **परिचालन जटिलता।** log readers डेटाबेस-विशिष्ट हैं, उन्हें प्रतिकृति विशेषाधिकार चाहिए, और उन्हें अपनी स्थिति सावधानी से ट्रैक करनी होगी।
- **दोहराव।** प्रकाशित करने और प्रगति दर्ज करने के बीच crash होने वाला कोई भी relay कुछ संदेशों को फिर से प्रकाशित करेगा।

## समाधान

एक relay चलाएँ जो डेटाबेस से एक प्रतिकृति client के रूप में जुड़ता है, या डेटाबेस का change stream API उपयोग करता है, और ट्रांज़ैक्शन log से committed बदलाव पढ़ता है। relay outbox table में inserts के लिए filter करता है, हर एक को एक broker संदेश में बदलता है, उसे प्रकाशित करता है, और फिर दर्ज करता है कि उसने कितना पढ़ा है (log स्थिति) ताकि वह restart के बाद फिर से शुरू कर सके।

प्रतिभागी हैं:

- **सर्विस**: एक स्थानीय ट्रांज़ैक्शन में बिज़नेस पंक्तियाँ और outbox पंक्तियाँ डालती है। यह इन संदेशों के लिए कभी broker से बात नहीं करती।
- **Outbox table**: संदेश रखती है: एक ID, aggregate प्रकार और ID, इवेंट प्रकार, payload, और headers।
- **ट्रांज़ैक्शन log**: committed बदलावों का डेटाबेस का अपना स्थायी, क्रमबद्ध log; [राइट-अहेड लॉग](../राइट-अहेड-लॉग/) देखें।
- **Log tailer (message relay)**: log पढ़ता है, outbox inserts filter करता है, उन्हें प्रकाशित करता है, और अपनी स्थिति checkpoint करता है। Kafka Connect पर चलने वाला Debezium एक व्यापक उदाहरण है।
- **Message broker**: संदेश प्राप्त करता है, आमतौर पर प्रति-aggregate क्रम रखने के लिए aggregate ID से partitioned।
- **उपभोक्ता**: संदेश संसाधित करते हैं, एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) से दोहराव हटाते हुए क्योंकि वितरण कम से कम एक बार है।

यह अपने पड़ोसियों से कैसे संबंधित है: [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) log से डेटाबेस बदलावों को stream करने की सामान्य तकनीक है। ट्रांज़ैक्शन लॉग टेलिंग एक table, outbox, पर लागू CDC है, जिसकी पंक्तियाँ कच्चे table बदलावों के बजाय जान-बूझकर डिज़ाइन किए संदेश हैं। [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) उसी outbox को relay करने का दूसरा तरीक़ा है, सरलता के लिए latency और भार का व्यापार करते हुए।

## संरचना

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as PostgreSQL
    participant L as Log tailer
    participant B as Kafka
    participant C as Consumer
    S->>DB: BEGIN; INSERT order; INSERT outbox; COMMIT
    DB-->>L: committed change from WAL (outbox insert)
    L->>B: publish OrderCreated (key = orderId)
    B-->>L: ack
    L->>DB: confirm log position (LSN)
    B->>C: deliver OrderCreated
    C->>C: deduplicate by message ID, then handle
```

सर्विस एक बार, अपने डेटाबेस में commit करती है। डेटाबेस commit को अपने log में लिखता है, जैसा वह हमेशा करता है। tailer committed outbox insert प्राप्त करता है, उसे प्रकाशित करता है, broker की पावती की प्रतीक्षा करता है, और केवल तब log स्थिति की पुष्टि करता है। अगर tailer पुष्टि से पहले crash होता है, तो वह अंतिम पुष्ट स्थिति से फिर से पढ़ता है, इसलिए कुछ नहीं खोता और कुछ संदेश दो बार प्रकाशित हो सकते हैं।

## उदाहरण

सर्विस पक्ष साधारण है: एक ट्रांज़ैक्शन ऑर्डर और उसकी outbox पंक्ति लिखता है। नीचे का relay एक decoded logical replication stream का उपभोग करता है। `ChangeStream` interface आपके द्वारा उपयोग किए decoder के लिए खड़ा है (उदाहरण के लिए एक `pgoutput` client library, या Debezium अगर आप tailer बिल्कुल नहीं लिखना चाहते); प्रकाशन KafkaJS producer API उपयोग करता है।

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";
import { randomUUID } from "node:crypto";

// Service side: business row and message in one local transaction.
export async function createOrder(pool: Pool, customerId: string, totalCents: number): Promise<string> {
  const orderId = randomUUID();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'created')",
      [orderId, customerId, totalCents],
    );
    await client.query(
      `INSERT INTO outbox (id, aggregate_type, aggregate_id, event_type, payload)
       VALUES ($1, 'order', $2, 'OrderCreated', $3)`,
      [randomUUID(), orderId, JSON.stringify({ orderId, customerId, totalCents })],
    );
    await client.query("COMMIT");
    return orderId;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// Relay side: tail the log, publish outbox inserts, then confirm the position.
export interface RowInsert {
  lsn: bigint;                       // log sequence number of the commit
  table: string;
  row: Record<string, string | null>;
}

export interface ChangeStream {
  start(fromLsn: bigint | null): AsyncIterable<RowInsert[]>; // one batch per transaction
  confirm(lsn: bigint): Promise<void>; // lets the database recycle older WAL
}

export class OutboxLogTailer {
  constructor(
    private readonly changes: ChangeStream,
    private readonly producer: Producer,
    private readonly topicFor: (aggregateType: string) => string,
  ) {}

  async run(resumeFrom: bigint | null): Promise<void> {
    for await (const transaction of this.changes.start(resumeFrom)) {
      const outboxRows = transaction.filter((change) => change.table === "outbox");
      if (outboxRows.length > 0) {
        await this.producer.send({
          topic: this.topicFor(outboxRows[0].row.aggregate_type ?? "unknown"),
          messages: outboxRows.map(({ row }) => ({
            key: row.aggregate_id,            // same key, same partition, same order
            value: row.payload,
            headers: { messageId: row.id ?? "", eventType: row.event_type ?? "" },
          })),
        });
      }
      // Confirm only after the broker has acknowledged.
      const last = transaction.at(-1);
      if (last) await this.changes.confirm(last.lsn);
    }
  }
}

// Usage
const tailer = new OutboxLogTailer(walStream, kafkaProducer, (type) => `${type}-events`);
await kafkaProducer.connect();
await tailer.run(await checkpoints.lastConfirmedLsn("order-outbox"));
```

`walStream`, `kafkaProducer`, और `checkpoints` startup पर बनाए जाते हैं। उदाहरण संक्षिप्तता के लिए प्रति ट्रांज़ैक्शन एक aggregate प्रकार मानता है; एक production relay पंक्तियों को topic से समूहित करता है। डेटाबेस पक्ष पर आप outbox table के लिए एक publication और tailer के लिए एक logical replication slot बनाएँगे, और slot को बहुत पीछे गिरने से रोकेंगे, क्योंकि PostgreSQL WAL को तब तक रखता है जब तक slot उसकी पुष्टि न करे। कई टीमें outbox पंक्तियों को insert के तुरंत बाद हटाती हैं, या table को partition करके पुराने partitions गिराती हैं, क्योंकि log ने उन्हें पहले से पकड़ लिया।

## कब उपयोग करें

- आप एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करते हैं और कम latency या ऊँचा throughput चाहिए जो polling सस्ते में नहीं दे सकता।
- उपभोक्ताओं को संदेश commit क्रम में चाहिए, कम से कम प्रति aggregate।
- outbox table इतनी गर्म है कि polling queries बिज़नेस कार्यभार से प्रतिस्पर्धा करेंगी।
- आपका डेटाबेस एक समर्थित log या change stream उजागर करता है: पोस्टग्रेएसक्यूएल का logical decoding, माइएसक्यूएल का binary log, मोंगोडीबी के change streams, डायनेमोडीबी स्ट्रीम्स।
- आप पहले से दूसरे उद्देश्यों के लिए CDC infrastructure चलाते हैं, जैसे Kafka Connect पर Debezium।

## कब उपयोग न करें

- संदेश मात्रा मामूली है और कुछ सौ milliseconds की देरी ठीक है। एक [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) बनाने, टेस्ट करने, और संचालित करने में कहीं सरल है।
- आप प्रतिकृति विशेषाधिकार या log पहुँच नहीं पा सकते, जो कुछ प्रबंधित डेटाबेस tiers पर और कड़े परिवेशों में सामान्य है।
- डेटाबेस के पास कोई स्थिर, प्रलेखित change log interface नहीं। एक अप्रलेखित log प्रारूप को parse करना आपको उन आंतरिक विवरणों से बाँधता है जो versions के बीच बदलते हैं।
- आपकी टीम को replication slots, connectors, या log retention संचालित करने का कोई अनुभव नहीं। एक अटका slot एक डेटाबेस disk भर सकता है।
- आप जान-बूझकर बनाए संदेशों को relay करने के बजाय कच्चे table बदलावों को दूसरे सिस्टमों तक stream करना चाहते हैं। वह सामान्य [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) है, schema युग्मन के इर्द-गिर्द अलग डिज़ाइन चिंताओं के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| डेटाबेस पर कोई polling भार नहीं | डेटाबेस-विशिष्ट, और अक्सर ऊँचे प्रतिकृति विशेषाधिकार चाहिए |
| कम latency: ट्रांज़ैक्शन commit होते ही संदेश बहते हैं | एक रुका tailer डेटाबेस से log segments रखवाता है, जो disk ख़त्म कर सकता है |
| commit क्रम में प्रकाशित करता है, समवर्ती ट्रांज़ैक्शनों में भी | अधिक infrastructure: connectors, offset भंडारण, निगरानी |
| application केवल पंक्तियाँ डालता है; सर्विस में कोई प्रकाशन कोड नहीं | एक सरल polling लूप की तुलना में स्थानीय रूप से टेस्ट करना कठिन |
| ऊँचे throughput तक scale करता है | वितरण कम से कम एक बार है, इसलिए उपभोक्ताओं को दोहराव हटाने होंगे |

केंद्रीय तनाव परिचालन सरलता और दक्षता के बीच है। polling के बारे में तर्क करना आसान है और यह हर जगह चलता है जहाँ SQL चलता है, लेकिन इसमें queries लगती हैं, latency जुड़ती है, और समवर्तिता के तहत क्रम सूक्ष्म रूप से ग़लत होता है। log tailing डेटाबेस के अपने log का पुनः उपयोग करके क्रम और latency सही करता है, निम्न-स्तरीय, डेटाबेस-विशिष्ट तंत्र पर निर्भर होने की क़ीमत पर जिसकी सावधानी से निगरानी करनी होगी। अगर आप पहले से CDC tooling चलाते हैं, तो क़ीमत अधिकतर चुकाई जा चुकी है। अगर नहीं, तो polling से शुरू करें और ज़रूरत मापने पर बदलें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रकाशन के बाद checkpoint करें।** broker की पावती के बाद ही log स्थिति की पुष्टि करें। उल्टा क्रम crash पर संदेश खोता है।
- **दोहराव की अपेक्षा करें।** हर संदेश में एक अद्वितीय message ID शामिल करें और उपभोक्ताओं को idempotent बनाएँ; [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) देखें।
- **aggregate से key करें।** aggregate ID को partition key के रूप में उपयोग करें ताकि एक ऑर्डर के इवेंट क्रम में रहें।
- **lag की निगरानी करें।** वर्तमान log स्थिति और tailer की पुष्ट स्थिति के बीच की दूरी पर, और replication slot के रखे आकार पर alert करें।
- **slot हानि और failover की योजना बनाएँ।** replication slots हर setup में एक डेटाबेस failover से नहीं बच सकते। जानें कि आपका tailer कैसे उबरता है, और जब वह उबरे तो दोहराव के एक उछाल की अपेक्षा करें।
- **outbox schema स्थिर रखें।** tailer उस पर निर्भर है। payload को version करें, table के आकार को नहीं।
- **एक मौजूदा tailer को प्राथमिकता दें।** Debezium का outbox event router routing, keys, और headers संभालता है; अपना log decoder लिखना शायद ही उचित है।

## ज्ञात उपयोग

- डेबेज़ियम, एक open-source CDC प्लेटफ़ॉर्म, PostgreSQL, MySQL, MongoDB, SQL Server, और दूसरों के लिए connectors देता है, साथ ही इस पैटर्न के लिए डिज़ाइन किया एक outbox event router रूपांतरण।
- क्रिस रिचर्डसन के इवेंटुएट ट्रैम framework में एक CDC सर्विस शामिल है जो outbox संदेशों को relay करने के लिए MySQL binary log या PostgreSQL WAL का अनुसरण करती है, और poll भी कर सकती है।
- अमेज़न डायनेमोडीबी स्ट्रीम्स और मोंगोडीबी change streams एक समर्थित API के रूप में वही क्षमता उजागर करते हैं, जो उन डेटाबेसों पर log tailing को स्वाभाविक relay बनाता है।
- माइक्रोसॉफ़्ट एज़्योर कॉसमॉस डीबी के लिए एक transactional outbox कार्यान्वयन प्रलेखित करता है जो कॉसमॉस डीबी change feed उपयोग करके outbox documents relay करता है।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): वह पैटर्न जिसकी यह relay सेवा करता है।
- [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/): वैकल्पिक relay जो समय-समय पर outbox table को query करता है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): सामान्य तकनीक; log tailing जान-बूझकर बनाए संदेशों के एक outbox पर केंद्रित CDC है।
- [राइट-अहेड लॉग](../राइट-अहेड-लॉग/): वह डेटाबेस तंत्र जिसे tailer पढ़ता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): कम से कम एक बार relaying से उत्पन्न दोहराव संभालता है।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): जब event store डेटाबेस हो, तो उसके log का अनुसरण इवेंट प्रकाशित करता है।
- [सागा](../सागा/): saga प्रतिभागी विश्वसनीय इवेंट और command प्रकाशन पर निर्भर हैं।
- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): relay किए संदेशों का गंतव्य।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, transactional messaging पर खंड। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Transaction log tailing”, microservices.io। <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- Debezium दस्तावेज़ीकरण, “Outbox Event Router”। <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- PostgreSQL दस्तावेज़ीकरण, “Logical Decoding”। <https://www.postgresql.org/docs/current/logicaldecoding.html>
- MongoDB दस्तावेज़ीकरण, “Change Streams”। <https://www.mongodb.com/docs/manual/changeStreams/>
- Amazon Web Services, “Change data capture for DynamoDB Streams”, Amazon DynamoDB Developer Guide। <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/Streams.html>
- Microsoft, “Implement the Transactional Outbox pattern by using Azure Cosmos DB”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”।
- Wikipedia, “Change data capture”। <https://en.wikipedia.org/wiki/Change_data_capture>
