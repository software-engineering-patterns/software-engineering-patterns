---
title: ट्रांज़ैक्शनल आउटबॉक्स
slug: ट्रांज़ैक्शनल-आउटबॉक्स
category: distributed-systems
kind: pattern
summary: बाहर जाने वाले संदेशों को बिज़नेस बदलाव वाले उसी डेटाबेस ट्रांज़ैक्शन में एक outbox table में लिखें, फिर उन्हें उस table से broker पर प्रकाशित करें, ताकि स्टेट और संदेश कभी असहमत न हों।
aliases:
  - ट्रांज़ैक्शनल आउटबॉक्स
  - लेन-देन आउटबॉक्स
  - Transactional Outbox
  - Outbox
  - Outbox pattern
tags:
  - distributed-systems
  - microservices
  - messaging
  - consistency
  - reliability
related:
  - ट्रांज़ैक्शनल-इनबॉक्स
  - पोलिंग-पब्लिशर
  - ट्रांज़ैक्शन-लॉग-टेलिंग
  - चेंज-डेटा-कैप्चर
  - सागा
  - डोमेन-इवेंट
  - गारंटीड-डिलीवरी
  - आइडेम्पोटेंट-रिसीवर
---
# ट्रांज़ैक्शनल आउटबॉक्स

## सारांश

एक सर्विस जो अपना डेटाबेस बदलती है और एक संदेश भी प्रकाशित करती है, dual-write समस्या का सामना करती है: एक write सफल हो सकता है जबकि दूसरा विफल हो। Transactional Outbox समस्या हटाता है संदेश को बिज़नेस बदलाव वाले उसी स्थानीय [database transaction](https://en.wikipedia.org/wiki/Database_transaction) के अंदर एक outbox table में डालकर। एक अलग relay प्रक्रिया outbox पढ़ती है और हर संदेश को [message broker](https://en.wikipedia.org/wiki/Message_broker) पर प्रकाशित करती है, broker के स्वीकार करने तक पुनःप्रयास करते हुए।

## अन्य नाम

आउटबॉक्स (outbox), आउटबॉक्स पैटर्न। पुराना messaging साहित्य यही विचार “store and forward” और [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) के producer पक्ष के तहत वर्णित करता है।

## उद्देश्य

गारंटी दें कि एक संदेश प्रकाशित होता है अगर, और केवल अगर, उसे बनाने वाला डेटाबेस ट्रांज़ैक्शन commit होता है, डेटाबेस और broker में फैले एक वितरित ट्रांज़ैक्शन के बिना।

## समस्या

एक ऑर्डर सर्विस एक नया ऑर्डर सहेजती है और एक `OrderPlaced` इवेंट प्रकाशित करती है ताकि इन्वेंटरी, billing, और email सर्विसें प्रतिक्रिया कर सकें। स्वाभाविक पहला मसौदा ऐसा दिखता है: एक ट्रांज़ैक्शन शुरू करो, ऑर्डर डालो, commit करो, फिर `broker.publish(...)` कॉल करो।

अब विफलता मामलों से गुज़रें। अगर प्रक्रिया commit के बाद लेकिन publish से पहले crash होती है, फिर से तैनात होती है, या अपना नेटवर्क connection खोती है, तो ऑर्डर मौजूद है और downstream में कोई कभी उसके बारे में नहीं सुनता। स्टॉक कभी आरक्षित नहीं होता और ग्राहक को कभी पुष्टि नहीं मिलती। क्रम पलटें (पहले publish, फिर commit) और आपको उल्टा बग मिलता है: commit एक constraint उल्लंघन या एक deadlock पर विफल होता है, और downstream सर्विसें एक ऐसे ऑर्डर पर कार्य करती हैं जो मौजूद नहीं। publish को खुले ट्रांज़ैक्शन के अंदर लपेटना भी मदद नहीं करता: डेटाबेस के commit का निर्णय लेने से पहले broker ने संदेश स्वीकार कर लिया है।

पाठ्यपुस्तक सुधार [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/) उपयोग करते हुए डेटाबेस और broker के पार एक वितरित ट्रांज़ैक्शन है। व्यवहार में अधिकांश आधुनिक brokers (Apache Kafka, Amazon SQS, अधिकांश cloud pub/sub सर्विसें) XA ट्रांज़ैक्शनों में भाग नहीं लेते, और जो लेते हैं वे इसके लिए latency और परिचालन नाज़ुकता में भुगतान करते हैं। आपको दो ऐसे सिस्टमों के बीच atomicity चाहिए जो एक-दूसरे से समन्वय नहीं करेंगे।

## संदर्भ और प्रभावी कारक

- **डेटाबेस और broker अलग सिस्टम हैं।** कोई साझा ट्रांज़ैक्शन नहीं, और एक crash किन्हीं दो writes के बीच पड़ सकता है।
- **संदेश खोना अस्वीकार्य है।** downstream सर्विसें, [सागा](../सागा/), और read models हर स्टेट बदलाव की घोषणा पर निर्भर हैं।
- **प्रेत संदेश उतने ही बुरे हैं।** roll back हुए बदलाव का वर्णन करने वाला एक संदेश downstream स्टेट भ्रष्ट करता है।
- **request पथ तेज़ रहना चाहिए।** उपयोगकर्ताओं को broker round trip की प्रतीक्षा नहीं करनी चाहिए, और एक broker outage सर्विस को ऑर्डर स्वीकार करने से नहीं रोकना चाहिए।
- **क्रम अक्सर मायने रखता है।** उपभोक्ता आमतौर पर एक इकाई के बारे में इवेंट उसी क्रम में अपेक्षा करते हैं जिसमें वे हुए।
- **ठीक-एक-बार डिलीवरी उपलब्ध नहीं।** कोई भी व्यावहारिक योजना कम से कम एक बार डिलीवर करती है, इसलिए उपभोक्ताओं को दोहराव से निपटना होगा।

## समाधान

डेटाबेस को स्टेट और प्रकाशित करने के इरादे दोनों के लिए सत्य का एकमात्र स्रोत मानें। बिज़नेस डेटा बदलने वाले उसी स्थानीय ट्रांज़ैक्शन में, एक `outbox` table में संदेश का वर्णन करने वाली एक row डालें: एक ID, गंतव्य topic, एक partition या aggregate key, payload, और एक निर्माण timestamp। या तो दोनों rows commit होती हैं या कोई नहीं।

एक message relay फिर rows को outbox से broker पर ले जाता है। यह हर row प्रकाशित करता है, broker की स्वीकृति की प्रतीक्षा करता है, और केवल तब row को प्रकाशित चिह्नित करता है (या उसे हटाता है)। अगर relay प्रकाशित करने के बाद लेकिन चिह्नित करने से पहले crash होता है, तो restart पर row फिर से प्रकाशित होती है। वह दोहराव कभी संदेश न खोने की क़ीमत है।

relay बनाने के दो आम तरीक़े हैं:

- **[पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/):** relay आवधिक रूप से अप्रकाशित rows के लिए outbox से query करता है। सरल, portable, और किसी भी डेटाबेस पर काम करता है, polling भार और कुछ latency की लागत पर।
- **[ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/):** relay [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) के ज़रिए डेटाबेस का commit log (PostgreSQL write-ahead log, MySQL binlog) पढ़ता है और डाली गई outbox rows को संदेशों में बदलता है। कम latency, कोई polling queries नहीं, अधिक infrastructure।

प्रतिभागी हैं:

- **बिज़नेस सर्विस**: स्टेट बदलाव करती है और उसी ट्रांज़ैक्शन में outbox row लिखती है।
- **Outbox table**: प्रकाशन की प्रतीक्षा करते संदेशों के लिए टिकाऊ, क्रमित भंडारण।
- **Message relay**: outbox पढ़ता है, broker पर प्रकाशित करता है, और प्रगति रिकॉर्ड करता है।
- **Message broker**: subscribers को संदेश डिलीवर करता है।
- **उपभोक्ता**: संदेशों को idempotent रूप से प्रोसेस करते हैं, क्योंकि डिलीवरी कम से कम एक बार है। [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/) उपभोक्ता-पक्ष समकक्ष है।

## संरचना

```mermaid
flowchart LR
    C[Client] -->|place order| S[Order service]
    subgraph DB[Order database, one local transaction]
        T[(orders)]
        O[(outbox)]
    end
    S -->|insert order| T
    S -->|insert OrderPlaced| O
    R[Message relay] -->|poll or tail log| O
    R -->|publish, await ack| B[[Message broker]]
    R -->|mark published| O
    B --> I[Inventory service]
    B --> E[Email service]
```

ऑर्डर सर्विस कभी broker से बात नहीं करती। यह ऑर्डर और outbox row को एक साथ commit करती है, इसलिए किसी भी बिंदु पर एक crash या तो दोनों या कोई नहीं छोड़ता। relay अपने schedule पर चलता है: यह commit हुई outbox rows पढ़ता है, उन्हें प्रकाशित करता है, और रिकॉर्ड करता है कि कौन सी हो चुकीं। subscribers हर इवेंट कम से कम एक बार प्राप्त करते हैं, आमतौर पर प्रति-aggregate क्रम में।

## उदाहरण

यह उदाहरण एक न्यूनतम SQL client interface उपयोग करता है जो आम PostgreSQL drivers के आकार से मेल खाता है। ऑर्डर सर्विस ऑर्डर और उसका इवेंट एक ट्रांज़ैक्शन में लिखती है।

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface OutboxMessage {
  id: string;
  topic: string;
  aggregateId: string; // used as the partition key to keep per-order ordering
  type: string;
  payload: unknown;
}

async function appendToOutbox(tx: SqlClient, message: OutboxMessage): Promise<void> {
  await tx.query(
    `INSERT INTO outbox (id, topic, aggregate_id, type, payload, created_at)
     VALUES ($1, $2, $3, $4, $5, now())`,
    [message.id, message.topic, message.aggregateId, message.type, JSON.stringify(message.payload)],
  );
}

interface PlaceOrderCommand {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrderCommand): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO orders (id, customer_id, status, total_cents) VALUES ($1, $2, 'placed', $3)`,
      [orderId, command.customerId, totalCents],
    );
    for (const line of command.lines) {
      await tx.query(
        `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)`,
        [orderId, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    await appendToOutbox(tx, {
      id: crypto.randomUUID(),
      topic: "orders",
      aggregateId: orderId,
      type: "OrderPlaced",
      payload: { orderId, customerId: command.customerId, lines: command.lines, totalCents },
    });
  });

  return orderId; // no broker call on the request path
}
```

relay एक polling publisher है। `FOR UPDATE SKIP LOCKED` कई relay instances को एक ही row समवर्ती रूप से दो बार प्रकाशित किए बिना काम साझा करने देता है, और batch निर्माण क्रम में प्रकाशित होता है।

```typescript
interface MessagePublisher {
  // Resolves only after the broker has durably accepted the message.
  publish(topic: string, key: string, message: { id: string; type: string; body: string }): Promise<void>;
}

interface OutboxRow {
  id: string;
  topic: string;
  aggregate_id: string;
  type: string;
  payload: string;
}

export class OutboxRelay {
  private stopped = false;

  constructor(
    private readonly db: Database,
    private readonly publisher: MessagePublisher,
    private readonly batchSize = 100,
    private readonly idleDelayMs = 500,
  ) {}

  async runForever(): Promise<void> {
    while (!this.stopped) {
      const published = await this.publishBatch().catch((error: unknown) => {
        console.error("outbox relay batch failed", error);
        return 0;
      });
      if (published === 0) await new Promise((r) => setTimeout(r, this.idleDelayMs));
    }
  }

  stop(): void {
    this.stopped = true;
  }

  async publishBatch(): Promise<number> {
    return this.db.transaction(async (tx) => {
      const { rows } = await tx.query<OutboxRow>(
        `SELECT id, topic, aggregate_id, type, payload::text AS payload
           FROM outbox
          WHERE published_at IS NULL
          ORDER BY created_at, id
          LIMIT $1
          FOR UPDATE SKIP LOCKED`,
        [this.batchSize],
      );
      for (const row of rows) {
        // If this throws, the transaction rolls back and the rows stay unpublished.
        await this.publisher.publish(row.topic, row.aggregate_id, {
          id: row.id,
          type: row.type,
          body: row.payload,
        });
      }
      if (rows.length > 0) {
        await tx.query(`UPDATE outbox SET published_at = now() WHERE id = ANY($1)`, [rows.map((r) => r.id)]);
      }
      return rows.length;
    });
  }
}

declare const db: Database;
declare const kafkaPublisher: MessagePublisher;

const relay = new OutboxRelay(db, kafkaPublisher);
void relay.runForever();
await placeOrder(db, { customerId: "cus-311", lines: [{ sku: "KB-TKL-RED", quantity: 1, unitPriceCents: 12_900 }] });
```

ध्यान दें कि क्या होता है जब broker एक batch के पहले तीन संदेश स्वीकार करता है और फिर चौथे पर विफल होता है: पूरा batch roll back होता है, इसलिए पहले तीन अगले दौर पर फिर से प्रकाशित होते हैं। इसलिए हर उपभोक्ता को संदेश `id` पर दोहराव हटाना होगा, जिसे relay अपरिवर्तित अग्रेषित करता है।

## कब उपयोग करें

- एक सर्विस को अपना डेटाबेस बदलना और दूसरी सर्विसों को उस बदलाव के बारे में सूचित करना होगा, और एक सूचना खोना या गढ़ना वास्तविक नुक़सान करेगा।
- आपका broker आपके डेटाबेस के साथ एक वितरित ट्रांज़ैक्शन में नहीं जुड़ सकता, जो सामान्य मामला है।
- आप [सागा](../सागा/) या इवेंट-चालित workflows चलाते हैं जहाँ हर चरण स्थानीय स्टेट commit करता है और फिर अगला command या इवेंट जारी करता है।
- आप चाहते हैं कि broker बंद रहते सर्विस writes स्वीकार करती रहे, उसके लौटने पर backlog प्रकाशित करते हुए।
- आप aggregates द्वारा उठाए [डोमेन इवेंट](../डोमेन-इवेंट/) प्रकाशित करते हैं और चाहते हैं कि वे aggregate के साथ atomic रूप से संग्रहीत हों।

## कब उपयोग न करें

- संदेश सर्वोत्तम-प्रयास है, जैसे एक cache-warming संकेत या एक metrics ping, और कभी-कभार हानि ठीक है। सीधे प्रकाशित करें।
- सर्विस [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) उपयोग करती है, जहाँ इवेंट भंडार पहले से स्टेट का रिकॉर्ड है और subscribers द्वारा पढ़ा जा सकता है; एक outbox उसे दोहराएगा।
- डेटा भंडार में बिज़नेस डेटा और outbox में फैले कोई ट्रांज़ैक्शन नहीं (कुछ key-value भंडार)। इसके बजाय एक मूल change stream खोजें या write का पुनर्गठन करें।
- उपभोक्ताओं को संदेश synchronous रूप से, उसी request के भीतर चाहिए। बीच में एक queue, outbox हो या न हो, आपको वह नहीं देगी।
- broker और डेटाबेस एक ही सिस्टम हैं और पहले से एक साथ commit करते हैं, उदाहरण के लिए उसी डेटाबेस में एक queue table जिसका सीधे उपभोग होता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| केवल एक स्थानीय ट्रांज़ैक्शन से स्टेट बदलाव और संदेश atomic हैं | डिलीवरी कम से कम एक बार बन जाती है, इसलिए हर उपभोक्ता को idempotent होना होगा |
| request पथ broker उपलब्धता पर निर्भर नहीं | commit और प्रकाशन के बीच latency जोड़ता है (polling अंतराल या log पिछड़न) |
| किसी भी broker के साथ काम करता है, XA समर्थन रहित सहित | outbox table को indexing, सफ़ाई, और निगरानी चाहिए |
| relay के क्रम में प्रकाशित करने पर प्रति-aggregate क्रम संरक्षित करता है | एक अकेला क्रमित relay throughput सीमित करता है; उसे बढ़ाने में पुनर्क्रमण का जोखिम |
| संदेश डेटाबेस से निरीक्षण योग्य और replay योग्य हैं | log tailing संचालित करने के लिए Change Data Capture infrastructure जोड़ता है |

केंद्रीय तनाव विश्वसनीयता और सरलता के बीच है। एक सीधा publish कोड की एक line है और लगभग हमेशा सही है; outbox एक table, एक relay प्रक्रिया, और हर उपभोक्ता के लिए एक दोहराव-प्रबंधन दायित्व जोड़ता है, दो writes के बीच के अंतराल में दुर्लभ crash को ढकने के लिए। किसी भी वित्तीय, इन्वेंटरी-संबंधी, या एक saga को खिलाने वाली चीज़ के लिए, वह दुर्लभ crash पैमाने पर होगा, इसलिए अतिरिक्त तंत्र अपनी लागत वसूलता है। प्रति संदेश प्रकार तय करें, और ईमानदार रहें कि एक खोया संदेश कितना ख़र्च करेगा।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **outbox साफ़ करें।** प्रकाशित rows को एक schedule पर हटाएँ या संग्रहित करें। एक हमेशा बढ़ता outbox relay की query धीमी करता है और backups फुलाता है।
- **relay query को index करें।** अप्रकाशित rows पर एक आंशिक index (`WHERE published_at IS NULL`) polling सस्ता रखता है।
- **क्रम प्रति key रखें, वैश्विक रूप से नहीं।** aggregate ID को partition key के रूप में प्रकाशित करें। अगर आप relay को shard करते हैं, तो aggregate ID से shard करें ताकि एक ऑर्डर के इवेंट एक relay पर रहें।
- **ज़हरीले संदेशों पर नज़र रखें।** एक संदेश जिसे broker स्थायी रूप से अस्वीकार करता है (बहुत बड़ा, अमान्य topic) batch को हमेशा के लिए रोकता है। प्रयास गिनें और लगातार विफलताओं को एक alert के साथ एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) table में ले जाएँ।
- **ट्रांज़ैक्शन को बहुत देर खुला न रखें।** एक डेटाबेस ट्रांज़ैक्शन के अंदर प्रकाशित करना, जैसा उदाहरण करता है, broker कॉलों की अवधि तक row locks रखता है। छोटे batches इसे सस्ता रखते हैं। एक विकल्प है rows को एक lease column से दावा करना, ट्रांज़ैक्शन के बाहर प्रकाशित करना, और बाद में उन्हें चिह्नित करना।
- **इवेंट को table से अलग करें।** एक सोचा-समझा, संस्करणित संदेश payload संग्रहीत करें, row का dump नहीं। outbox आपके सार्वजनिक अनुबंध का हिस्सा है।
- **पिछड़न की निगरानी करें।** सबसे पुरानी अप्रकाशित row की आयु पर alert करें; यह relay के लिए सबसे अच्छा अकेला स्वास्थ्य संकेत है।
- **पड़ोसियों से अलग करें।** [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/) और [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/) relay लागू करने के तरीक़े हैं, outbox के विकल्प नहीं। बिज़नेस tables पर कच्चा [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/) एक outbox के बिना row बदलाव प्रकाशित करता है, जो उपभोक्ताओं को आपके schema से जोड़ता है। [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/) उपभोग करने वाले पक्ष पर दर्पण-छवि समस्या हल करता है।

## ज्ञात उपयोग

- डेबेज़ियम एक Outbox Event Router देता है जो डेटाबेस log से पकड़े गए एक outbox table में inserts को Kafka संदेशों में बदलता है।
- एनसर्विसबस में एक अंतर्निहित Outbox सुविधा है जो बाहर जाने वाले संदेशों को handler के डेटाबेस ट्रांज़ैक्शन के साथ संग्रहीत करती है और आने वाले संदेशों का दोहराव भी हटाती है।
- मासट्रांज़िट Entity Framework Core और MongoDB के लिए transactional outbox समर्थन देता है।
- इवेंचुएट Tram, Chris Richardson द्वारा, polling और log-tailing दोनों relays के साथ outbox लागू करता है।
- माइक्रोसॉफ़्ट का Azure Architecture Center transactional batches और change feed उपयोग करते हुए Azure Cosmos DB पर outbox का एक कार्यान्वयन दस्तावेज़ित करता है।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/): उपभोक्ता-पक्ष समकक्ष जो प्राप्त संदेशों का दोहराव हटाता और रिकॉर्ड करता है।
- [पोलिंग पब्लिशर](../पोलिंग-पब्लिशर/): outbox से query करके relay लागू करने का एक तरीक़ा।
- [ट्रांज़ैक्शन लॉग टेलिंग](../ट्रांज़ैक्शन-लॉग-टेलिंग/): दूसरा तरीक़ा, डेटाबेस commit log पढ़कर।
- [चेंज डेटा कैप्चर](../चेंज-डेटा-कैप्चर/): log tailing की अंतर्निहित तकनीक।
- [सागा](../सागा/): outboxes पर निर्भर ताकि हर चरण का स्टेट बदलाव और अगला संदेश एक साथ commit हों।
- [डोमेन इवेंट](../डोमेन-इवेंट/): outbox में सबसे अधिक लिखा जाने वाला संदेश प्रकार।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): broker-पक्ष टिकाऊपन जिसे outbox वापस producer तक बढ़ाता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): उपभोक्ताओं को जो चाहिए, क्योंकि outbox कम से कम एक बार डिलीवर करता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, “Interprocess communication in a microservice architecture”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, “Pattern: Polling publisher”, microservices.io। <https://microservices.io/patterns/data/polling-publisher.html>
- Chris Richardson, “Pattern: Transaction log tailing”, microservices.io। <https://microservices.io/patterns/data/transaction-log-tailing.html>
- Gunnar Morling, “Reliable Microservices Data Exchange With the Outbox Pattern”, Debezium blog, 2019। <https://debezium.io/blog/2019/02/19/reliable-microservices-data-exchange-with-the-outbox-pattern/>
- Debezium दस्तावेज़ीकरण, “Outbox Event Router”। <https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html>
- Microsoft, “Transactional Outbox pattern with Azure Cosmos DB”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/transactional-out-box-cosmos>
- Particular Software, NServiceBus दस्तावेज़ीकरण, “Outbox”। <https://docs.particular.net/nservicebus/outbox/>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Guaranteed Delivery” और “Transactional Client”। <https://www.enterpriseintegrationpatterns.com/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”।
