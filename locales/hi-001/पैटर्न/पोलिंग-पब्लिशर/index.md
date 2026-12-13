---
title: पोलिंग पब्लिशर
slug: पोलिंग-पब्लिशर
category: microservices
kind: pattern
summary: outbox table में लिखे संदेशों को अप्रकाशित पंक्तियों के लिए table को समय-समय पर query करके, उन्हें message broker पर भेजकर, और प्रकाशित चिह्नित करके प्रकाशित करें।
aliases:
  - पोलिंग पब्लिशर
  - मतदान प्रकाशक
  - आउटबॉक्स पोलर
  - Polling Publisher
  - Outbox Poller
  - Polling Message Relay
tags:
  - messaging
  - microservices
  - consistency
  - databases
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - ट्रांज़ैक्शन-लॉग-टेलिंग
  - आइडेम्पोटेंट-रिसीवर
  - चेंज-डेटा-कैप्चर
  - पोलिंग-कंज़्यूमर
  - प्रतिस्पर्धी-कंज़्यूमर
  - गारंटीड-डिलीवरी
  - सागा
---
# पोलिंग पब्लिशर

## सारांश

एक पोलिंग पब्लिशर एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) के लिए सबसे सरल message relay है। एक पृष्ठभूमि प्रक्रिया बार-बार उन संदेशों के लिए outbox table को [poll](https://en.wikipedia.org/wiki/Polling_(computer_science)) करती है जो अभी प्रकाशित नहीं हुए, उन्हें message broker पर भेजती है, और फिर उन्हें प्रकाशित चिह्नित करती है या हटाती है। इसे साधारण SQL के सिवा कुछ नहीं चाहिए, इसलिए यह किसी भी relational डेटाबेस के साथ काम करता है, query भार और एक polling अंतराल तक की देरी की क़ीमत पर।

## अन्य नाम

आउटबॉक्स पोलर (outbox poller), पोलिंग संदेश रिले (polling message relay)।

## उद्देश्य

एक सर्विस द्वारा अपनी outbox table में committed संदेशों को केवल सादी डेटाबेस queries उपयोग करके विश्वसनीय रूप से message broker पर ले जाएँ, ताकि हर committed संदेश अंततः कम से कम एक बार प्रकाशित हो।

## समस्या

एक छोटा subscription बिज़नेस MySQL पर एक billing सर्विस चलाता है। जब एक invoice जारी होता है, तो सर्विस को `InvoiceIssued` प्रकाशित करना होगा ताकि email सर्विस उसे भेज सके और accounting सर्विस उसे दर्ज कर सके। टीम पहले ही कठिन तरीक़े से सीख चुकी है कि डेटाबेस commit के ठीक बाद प्रकाशित करना इवेंट खो देता है जब प्रक्रिया बीच में मरती है, इसलिए उन्होंने [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) अपनाया: invoice और एक outbox पंक्ति एक साथ commit होते हैं।

अब उन्हें एक relay चाहिए। उन्होंने [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) देखा, लेकिन उनका प्रबंधित MySQL plan binary log पहुँच सीमित करता है, टीम में किसी ने CDC (change data capture) connector नहीं चलाया, और वे प्रति मिनट लगभग 40 invoices जारी करते हैं। एक relay जिसे एक समर्पित cluster, प्रतिकृति विशेषाधिकार, और नई निगरानी चाहिए, समस्या के हक़ से कहीं अधिक तंत्र है। उन्हें कुछ ऐसा चाहिए जो उस सर्विस के अंदर चले जिसे वे पहले से तैनात करते हैं, उस डेटाबेस connection को उपयोग करे जो उनके पास पहले से है, और जिसे कोई भी engineer पाँच मिनट में पढ़ सके।

## संदर्भ और प्रभावी कारक

- **विश्वसनीयता।** कोई committed संदेश नहीं खोना चाहिए, भले ही relay एक batch के बीच crash हो।
- **सरलता।** relay को मौजूदा कौशल और infrastructure के साथ बनाना, टेस्ट करना, और संचालित करना आसान होना चाहिए।
- **पोर्टेबिलिटी।** इसे किसी भी SQL डेटाबेस पर काम करना चाहिए, उन प्रबंधित सर्विसों सहित जो अपने logs छिपाती हैं।
- **Latency।** संदेश यथोचित रूप से जल्दी पहुँचने चाहिए, हालाँकि ज़रूरी नहीं कि milliseconds के भीतर।
- **डेटाबेस भार।** हर poll प्राथमिक डेटाबेस के विरुद्ध एक query है।
- **समवर्तिता।** कई सर्विस instances एक साथ relay चला सकते हैं; उन्हें एक-दूसरे को कुचलना नहीं चाहिए।
- **क्रम।** उपभोक्ताओं को एक ही entity के संदेश क्रम में चाहिए हो सकते हैं।

## समाधान

एक लूप चलाएँ, आमतौर पर सर्विस प्रक्रिया के अंदर या उसके बगल में एक छोटे worker के रूप में, जो हर अंतराल पर यह करता है:

1. एक ट्रांज़ैक्शन शुरू करें।
2. अप्रकाशित outbox पंक्तियों का एक batch चुनें, सबसे पुरानी पहले, उन्हें lock करते हुए ताकि दूसरे relay instances उन्हें छोड़ दें (PostgreSQL और MySQL 8 पर `FOR UPDATE SKIP LOCKED`)।
3. हर पंक्ति को broker पर प्रकाशित करें और पावती की प्रतीक्षा करें।
4. पंक्तियों को प्रकाशित चिह्नित करें (या उन्हें हटाएँ)।
5. Commit करें।

अगर relay प्रकाशन के बाद और commit से पहले crash होता है, तो पंक्तियाँ अप्रकाशित रहती हैं और अगले चक्र पर फिर से भेजी जाएँगी। इसलिए वितरण कम से कम एक बार है, और उपभोक्ताओं को idempotent होना चाहिए।

प्रतिभागी हैं:

- **सर्विस**: एक ही स्थानीय ट्रांज़ैक्शन में बिज़नेस पंक्तियाँ और outbox पंक्तियाँ डालती है।
- **Outbox table**: लंबित संदेशों की कतार, एक index के साथ जो “सबसे पुराना अप्रकाशित” खोजना सस्ता बनाता है।
- **पोलिंग पब्लिशर**: वह लूप जो पंक्तियाँ पढ़ता, प्रकाशित करता, और चिह्नित करता है।
- **Message broker**: संदेश प्राप्त करता है।
- **उपभोक्ता**: [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) का पालन करते हुए message ID से दोहराव हटाते हैं।

इसे [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) से भ्रमित न करें, वह messaging पैटर्न जहाँ एक receiver तैयार होने पर एक channel से संदेश खींचता है। पोलिंग पब्लिशर भेजने वाले पक्ष पर बैठता है और एक डेटाबेस table को poll करता है, एक message channel को नहीं। [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) की तुलना में, जो डेटाबेस का अपना log पढ़ता है, पोलिंग पब्लिशर सरलता और पोर्टेबिलिटी के लिए latency, throughput, और सख़्त commit क्रम का व्यापार करता है।

## संरचना

```mermaid
sequenceDiagram
    participant S as Billing service
    participant DB as Database
    participant P as Polling publisher
    participant B as Broker
    S->>DB: BEGIN; INSERT invoice; INSERT outbox row; COMMIT
    loop every interval
        P->>DB: BEGIN; SELECT unpublished rows FOR UPDATE SKIP LOCKED
        DB-->>P: batch of rows
        P->>B: publish each message
        B-->>P: ack
        P->>DB: UPDATE outbox SET published_at = now(); COMMIT
    end
```

सर्विस केवल अपने डेटाबेस में लिखती है। publisher जागता है, row locks के तहत पंक्तियों के एक batch का दावा करता है, उन्हें प्रकाशित करता है, और उन्हें उसी ट्रांज़ैक्शन में चिह्नित करता है जो locks रखता है। समवर्ती रूप से चल रहा एक दूसरा publisher instance locked पंक्तियों को छोड़कर अगले batch का दावा करता है, इसलिए instances [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) की शैली में काम साझा करते हैं।

## उदाहरण

यह publisher node-postgres और KafkaJS उपयोग करता है। यह backlog होने पर तेज़ी से poll करता है और table ख़ाली होने पर पीछे हटता है, और यह सर्विस के हर instance में सुरक्षित रूप से चल सकता है।

```typescript
import type { Pool } from "pg";
import type { Producer } from "kafkajs";

/*
CREATE TABLE outbox (
  id             uuid PRIMARY KEY,
  aggregate_type text        NOT NULL,
  aggregate_id   text        NOT NULL,
  event_type     text        NOT NULL,
  payload        jsonb       NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  published_at   timestamptz
);
CREATE INDEX outbox_unpublished ON outbox (created_at) WHERE published_at IS NULL;
*/

interface OutboxRow {
  id: string;
  aggregate_type: string;
  aggregate_id: string;
  event_type: string;
  payload: unknown;
}

export interface PollingPublisherOptions {
  batchSize: number;
  idleDelayMs: number;   // wait when nothing was found
  busyDelayMs: number;   // wait between full batches
}

export class PollingPublisher {
  private stopped = false;

  constructor(
    private readonly pool: Pool,
    private readonly producer: Producer,
    private readonly options: PollingPublisherOptions,
  ) {}

  async run(): Promise<void> {
    while (!this.stopped) {
      let published = 0;
      try {
        published = await this.publishBatch();
      } catch (error) {
        console.error("outbox publish failed; will retry", error);
      }
      const delay = published === this.options.batchSize ? this.options.busyDelayMs : this.options.idleDelayMs;
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query("BEGIN");
      const { rows } = await client.query<OutboxRow>(
        `SELECT id, aggregate_type, aggregate_id, event_type, payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.options.batchSize],
      );
      if (rows.length === 0) {
        await client.query("COMMIT");
        return 0;
      }

      // Group by topic so each send is one request per topic.
      await this.producer.sendBatch({
        topicMessages: groupByTopic(rows).map(([topic, batch]) => ({
          topic,
          messages: batch.map((row) => ({
            key: row.aggregate_id,
            value: JSON.stringify(row.payload),
            headers: { messageId: row.id, eventType: row.event_type },
          })),
        })),
      });

      await client.query("UPDATE outbox SET published_at = now() WHERE id = ANY($1::uuid[])", [
        rows.map((row) => row.id),
      ]);
      await client.query("COMMIT");
      return rows.length;
    } catch (error) {
      await client.query("ROLLBACK"); // rows stay unpublished and are retried
      throw error;
    } finally {
      client.release();
    }
  }
}

function groupByTopic(rows: readonly OutboxRow[]): [string, OutboxRow[]][] {
  const groups = new Map<string, OutboxRow[]>();
  for (const row of rows) {
    const topic = `${row.aggregate_type}-events`;
    groups.set(topic, [...(groups.get(topic) ?? []), row]);
  }
  return [...groups.entries()];
}

// Usage: started alongside the HTTP server in every billing-service instance.
await kafkaProducer.connect();
const publisher = new PollingPublisher(pool, kafkaProducer, {
  batchSize: 100,
  idleDelayMs: 500,
  busyDelayMs: 0,
});
void publisher.run();
process.on("SIGTERM", () => publisher.stop());
```

`pool` और `kafkaProducer` सर्विस का मौजूदा डेटाबेस pool और एक KafkaJS producer हैं। आंशिक index “अप्रकाशित” query को सस्ता रखता है भले ही table में लाखों प्रकाशित पंक्तियाँ हों। एक अलग सफ़ाई job कुछ दिनों से अधिक पहले प्रकाशित पंक्तियाँ हटाता है, जो table को छोटा रखता है और debugging के लिए एक छोटा audit trail छोड़ता है।

## कब उपयोग करें

- आप एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करते हैं और संदेश मात्रा कम से मध्यम है, मान लें प्रति सेकंड सैकड़ों संदेशों तक।
- सैकड़ों milliseconds से कुछ सेकंड की देरी स्वीकार्य है।
- आप डेटाबेस के ट्रांज़ैक्शन log तक नहीं पहुँच सकते या नहीं पहुँचना चाहते (प्रबंधित डेटाबेस, सीमित विशेषाधिकार, कोई CDC अनुभव नहीं)।
- आप चाहते हैं कि relay सर्विस के अपने codebase में रहे, उसके साधारण एकीकरण tests से टेस्ट किया गया।
- आप outbox के साथ शुरुआत कर रहे हैं और सबसे सरल सही relay चाहते हैं, बाद में log tailing पर जाने के विकल्प के साथ।

## कब उपयोग न करें

- throughput इतना ऊँचा है कि polling queries बिज़नेस कार्यभार से उल्लेखनीय रूप से प्रतिस्पर्धा करेंगी।
- उपभोक्ताओं को सख़्त वैश्विक commit क्रम चाहिए। समवर्ती ट्रांज़ैक्शन `created_at` क्रम से बाहर commit हो सकते हैं, और कई publisher instances batches को आपस में मिलाते हैं।
- latency आवश्यकताएँ कम milliseconds में हैं। तेज़ी से poll करना अधिकतर डेटाबेस क्षमता जलाता है।
- आप पहले से CDC infrastructure संचालित करते हैं; तब [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) लगभग मुफ़्त है और latency और क्रम पर सख़्ती से बेहतर है।
- कोई outbox है ही नहीं और आप केवल table बदलावों को दूसरे सिस्टम तक stream करना चाहते हैं। वह [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| किसी भी SQL डेटाबेस और साधारण विशेषाधिकारों के साथ काम करता है | प्राथमिक डेटाबेस पर स्थिर query भार जोड़ता है |
| बनाना, पढ़ना, टेस्ट करना, और debug करना सरल | एक polling अंतराल तक की latency |
| मौजूदा सर्विस के अंदर चलता है; कोई नया infrastructure नहीं | क्रम अनुमानित है, ख़ासकर कई publisher instances के साथ |
| `SKIP LOCKED` के साथ row locks सभी instances को काम साझा करने देते हैं | outbox table को छोटा और तेज़ रखने के लिए सफ़ाई चाहिए |
| विफलता संचालन सादे ट्रांज़ैक्शन और पुनःप्रयास है | वितरण कम से कम एक बार है, इसलिए उपभोक्ताओं को दोहराव हटाने होंगे |

केंद्रीय तनाव सरलता और दक्षता के बीच है। पोलिंग पब्लिशर डेटाबेस से बार-बार पूछता है “कुछ नया?”, जो फ़िज़ूल है जब उत्तर आमतौर पर नहीं होता और बहुत धीमा है जब उत्तर “बहुत सारा” होता है। बदले में, इसे कोई विशेषाधिकार, कोई connectors, और कोई नए परिचालन कौशल नहीं चाहिए। मामूली मात्रा प्रकाशित करने वाली अधिकांश सर्विसों के लिए, वह व्यापार उत्कृष्ट है। query लागत और शुरू-से-अंत latency मापें, और जब संख्याएँ कहें तब log tailing पर जाएँ, उससे पहले नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक ट्रांज़ैक्शन में प्रकाशित करें, फिर चिह्नित करें।** पहले चिह्नित करना और बाद में प्रकाशित करना crash पर संदेश खोता है। commit तक row locks रखना सामान्य मामले में समवर्ती publishers को दो बार भेजने से रोकता है।
- **query के लिए index करें।** अप्रकाशित पंक्तियों पर एक आंशिक index (या एक अलग लंबित table) table बढ़ने पर polling को सस्ता रखता है।
- **निष्क्रिय होने पर पीछे हटें।** अनुकूली देरी उछालों के दौरान throughput को नुक़सान पहुँचाए बिना शांत अवधियों में भार घटाती है।
- **ज़रूरत होने पर प्रति-entity क्रम सुरक्षित रखें।** aggregate ID को broker partition key के रूप में उपयोग करें। अगर कई instances के साथ सख़्त प्रति-aggregate क्रम मायने रखता है, तो एक अकेला publisher चलाएँ (एक lease या advisory lock से चुना गया) या aggregate से पंक्तियों का दावा करें।
- **दोहराव की अपेक्षा करें।** हर संदेश एक अद्वितीय ID रखता है; उपभोक्ता संसाधित IDs दर्ज करते हैं, जैसे [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) में।
- **backlog पर नज़र रखें।** सबसे पुरानी अप्रकाशित पंक्ति की गिनती और आयु पर alert करें। एक बढ़ता backlog एक broker outage या एक अटके publisher का पहला संकेत है।
- **ज़हरीले संदेश संभालें।** अगर एक पंक्ति हमेशा प्रकाशित होने में विफल होती है (बहुत बड़ी, अमान्य topic), तो batch को हमेशा के लिए रोकने के बजाय त्रुटि दर्ज करें और उसे अलग रखें।
- **लंबी प्रतीक्षाओं में ट्रांज़ैक्शन न रखें।** एक broker timeout उपयोग करें ताकि एक धीमा broker locks और connections को अनिश्चित काल तक खुला न रखे।

## ज्ञात उपयोग

- क्रिस रिचर्डसन का इवेंटुएट ट्रैम framework log tailing के विकल्प के रूप में अपनी CDC सर्विस के लिए एक polling मोड का समर्थन करता है।
- एनसर्विसबस की outbox सुविधा बाहर जाने वाले संदेशों को एक ही ट्रांज़ैक्शन में बिज़नेस डेटाबेस में संग्रहित करती है और उन्हें बाद में भेजती है, framework में निर्मित एक निकट से संबंधित डिज़ाइन।
- कई टीमें पोस्टग्रेएसक्यूएल या माइएसक्यूएल `SKIP LOCKED` queries के साथ अपनी सर्विसों में सीधे पोलिंग पब्लिशर लागू करती हैं, इसीलिए दोनों डेटाबेसों का दस्तावेज़ीकरण `SKIP LOCKED` को कतार जैसी tables के लिए उपयुक्त बताता है।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): वह पैटर्न जिसे यह relay पूरा करता है।
- [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/): वैकल्पिक relay जो डेटाबेस log पढ़ता है; बेहतर latency और क्रम, अधिक तंत्र।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उपभोक्ता पक्ष पर आवश्यक क्योंकि वितरण कम से कम एक बार है।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): डेटाबेस बदलावों को stream करने की सामान्य तकनीक, जिसे log tailing outbox पर लागू करता है।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): एक अलग पैटर्न जो प्राप्त करने वाले पक्ष पर एक message channel को poll करता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): वर्णन करता है कि कई publisher instances row locks उपयोग करके outbox कैसे साझा करते हैं।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): वह गुण जो outbox और relay मिलकर देते हैं।
- [सागा](../सागा/): saga चरण अपने इवेंट और commands के विश्वसनीय प्रकाशन पर निर्भर हैं।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, transactional messaging पर खंड। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Polling publisher”, microservices.io। <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- PostgreSQL दस्तावेज़ीकरण, “SELECT”, locking clause और `SKIP LOCKED` पर खंड। <https://www.postgresql.org/docs/current/sql-select.html>
- Microsoft, “Implement the Transactional Outbox pattern by using Azure Cosmos DB”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/best-practices/transactional-outbox-cosmos>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Guaranteed Delivery” और “Polling Consumer”।
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”।
- Wikipedia, “Polling (computer science)”। <https://en.wikipedia.org/wiki/Polling_(computer_science)>
