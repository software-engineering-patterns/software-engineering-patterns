---
title: गारंटीड डिलीवरी
slug: गारंटीड-डिलीवरी
category: enterprise-integration
kind: pattern
summary: हर संदेश को हर hop पर तब तक स्थायी रखें जब तक अगला hop उसे सुरक्षित रूप से संग्रहीत न कर ले, ताकि रास्ते में कहीं भी एक crash या restart उसे खो न सके।
aliases:
  - गारंटीड डिलीवरी
  - सुनिश्चित डिलीवरी
  - Guaranteed Delivery
  - Reliable messaging
  - Persistent messaging
  - Durable messaging
  - Store and forward
tags:
  - messaging
  - reliability
  - durability
  - integration
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - ट्रांज़ैक्शनल-क्लाइंट
  - आइडेम्पोटेंट-रिसीवर
  - ड्यूरेबल-सब्सक्राइबर
  - डेड-लेटर-चैनल
  - मैसेज-स्टोर
  - मैसेजिंग
  - रीट्राई
---
# गारंटीड डिलीवरी

## सारांश

Guaranteed Delivery messaging सिस्टम से हर संदेश को उसकी प्राप्ति स्वीकार करने से पहले टिकाऊ भंडारण में लिखवाता है, और उसे वहाँ तब तक रखवाता है जब तक अगला hop पुष्टि न करे कि उसने बदले में संदेश संग्रहीत या संसाधित कर लिया है। अगर भेजने वाला, broker, या प्राप्तकर्ता crash होता है, तो संदेश अब भी कहीं disk पर है और restart के बाद डिलीवरी फिर शुरू होती है। क़ीमत है latency, disk, और लगभग निश्चितता कि कुछ संदेश एक से अधिक बार पहुँचाए जाएँगे।

## अन्य नाम

विश्वसनीय संदेश-व्यवस्था, स्थायी संदेश-व्यवस्था, और टिकाऊ संदेश-व्यवस्था (अंग्रेज़ी में reliable, persistent, या durable messaging)। अंतर्निहित तकनीक [store and forward](https://en.wikipedia.org/wiki/Store_and_forward) है। JMS इसे `PERSISTENT` डिलीवरी मोड कहता है।

## उद्देश्य

सुनिश्चित करें कि एक बार भेजने वाले ने एक संदेश messaging सिस्टम को सौंप दिया, तो संदेश प्रक्रिया crashes, broker restarts, और नेटवर्क विभाजनों से बचे, और अंततः अपने प्राप्तकर्ता तक पहुँचाया जाए।

## समस्या

एक ऑनलाइन दुकान की ऑर्डर सर्विस एक queue पर `OrderPlaced` प्रकाशित करती है। पूर्ति सर्विस उसका उपभोग करती है और स्टॉक आरक्षित करती है; बिलिंग सर्विस एक कॉपी उपभोग करती है और भुगतान capture करती है। डिफ़ॉल्ट रूप से कई brokers कतारबद्ध संदेशों को memory में रखते हैं, क्योंकि memory तेज़ है।

एक व्यस्त शुक्रवार को broker host एक आपातकालीन kernel patch के लिए restart होता है। बारह सौ `OrderPlaced` संदेश memory में बैठे थे। वे चले गए। ग्राहकों को ऑर्डर पुष्टि ईमेल मिले, लेकिन उनके ऑर्डर कभी ship नहीं होंगे और उनके कार्ड से कभी शुल्क नहीं लिया जाएगा। जब तक ग्राहक कॉल नहीं करते, किसी को पता नहीं चलता।

वही हानि दूसरे hops पर हो सकती है। ऑर्डर सर्विस ऑर्डर commit करने के बाद लेकिन broker के संदेश स्वीकार करने से पहले crash हो सकती है। पूर्ति सर्विस queue से एक संदेश ले सकती है, उसे तुरंत स्वीकार कर सकती है, और फिर स्टॉक आरक्षित करने से पहले crash हो सकती है। हर hop एक ऐसी जगह है जहाँ एक संदेश ठीक एक अस्थिर memory में रहता है, और उनमें से हर एक उसे खोने का एक मौक़ा है।

## संदर्भ और प्रभावी कारक

- **Messaging asynchronous है।** भेजने वाला प्राप्तकर्ता के कार्य करने से पहले आगे बढ़ जाता है, इसलिए भेजने वाला एक हानि को नोटिस करके बाद में फिर से नहीं भेज सकता जब तक कुछ उसे ट्रैक न करे।
- **प्रक्रियाएँ और मशीनें विफल होती हैं।** scale पर crashes, restarts, deployments, और बिजली हानि नियमित हैं, असाधारण नहीं।
- **टिकाऊपन समय लेता है।** disk पर लिखना और एक fsync, या replicas की पुष्टि की प्रतीक्षा करना, हर संदेश में मिलीसेकंड जोड़ता है।
- **टिकाऊपन जगह लेता है।** अगर एक प्राप्तकर्ता घंटों के लिए बंद है, तो उसके संदेश disk पर जमा होते हैं और आपको backlog के लिए क्षमता की योजना बनानी होगी।
- **सामान्यतः एक नेटवर्क के पार ठीक-एक-बार डिलीवरी हासिल नहीं की जा सकती।** जैसा [Two Generals' Problem](https://en.wikipedia.org/wiki/Two_Generals%27_Problem) दिखाता है, जो भेजने वाला वापस नहीं सुनता वह नहीं जान सकता कि संदेश पहुँचा या नहीं। इसलिए हानि से बचने का मतलब डुप्लिकेट स्वीकार करना है।
- **कुछ संदेश खोने में सस्ते हैं।** एक stock ticker अपडेट जो एक सेकंड बाद अगले से बदल जाता है, लागत का हक़दार नहीं।

## समाधान

हर hop से संदेश को स्वीकार करने से पहले टिकाऊ रूप से संग्रहीत करवाएँ, और उसे केवल तब डिलीट करवाएँ जब अगला hop बदले में स्वीकार करे। अभिरक्षा की श्रृंखला कभी नहीं टूटती: हर क्षण, कम से कम एक टिकाऊ भंडार संदेश रखता है।

प्रतिभागी हैं:

- **भेजने वाला**: वह एप्लिकेशन जो संदेश बनाता है। इसे संदेश को तब तक भेजा हुआ नहीं मानना चाहिए जब तक messaging सिस्टम पुष्टि न करे कि वह संग्रहीत है।
- **भेजने-पक्ष भंडार**: भेजने वाले की मशीन पर या, आज अधिक आम तौर पर, भेजने वाले के अपने डेटाबेस में एक टेबल ([ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/)), ताकि बिज़नेस बदलाव और संदेश atomically दर्ज हों।
- **स्थायी चैनलों वाला broker**: भेजने वाले को पुष्टि करने से पहले हर संदेश को एक टिकाऊ लॉग या queue में लिखता है, अक्सर replicated। टिकाऊ queues, स्थायी संदेश, और publisher confirms (या producer acknowledgments) मिलकर यह देते हैं।
- **प्राप्तकर्ता**: एक संदेश को केवल उसका प्रसंस्करण पूरा करने के बाद, या उसे अपने टिकाऊ भंडार में दर्ज करने के बाद स्वीकार करता है। तब तक, broker उसे रखता है और एक crash के बाद फिर से पहुँचाता है।
- **डुप्लिकेट प्रबंधन**: क्योंकि एक खोई स्वीकृति एक पुनः डिलीवरी की ओर ले जाती है, प्राप्तकर्ता को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) होना चाहिए।

पैटर्न जो गारंटी देता है वह “कम से कम एक बार” है, “ठीक एक बार” नहीं। कुछ प्रोडक्ट में ठीक-एक-बार दिखने वाली डिलीवरी एक message identifier पर deduplication के साथ जोड़ी गई कम-से-कम-एक-बार डिलीवरी हैं, जो infrastructure में ले जाया गया वही विचार है।

Guaranteed Delivery संदेशों के विफलताओं से बचने के बारे में है। एक [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/) एक अलग चिंता है: यह सुनिश्चित करता है कि एक publish-subscribe सदस्य उसके अलग रहते प्रकाशित संदेश न चूके। topics पर आपको आमतौर पर दोनों चाहिए: टिकाऊ सदस्यताओं पर स्थायी संदेश।

## संरचना

```mermaid
sequenceDiagram
    participant S as Order service
    participant DB as Orders DB (outbox)
    participant R as Relay
    participant B as Broker (durable queue)
    participant F as Fulfillment
    S->>DB: commit order + outbox row (one transaction)
    R->>DB: read unsent rows
    R->>B: publish persistent message
    B->>B: write to disk and replicas
    B-->>R: publisher confirm
    R->>DB: mark row sent
    B->>F: deliver
    F->>F: reserve stock (idempotent)
    F-->>B: ack
    B->>B: delete message
```

ऑर्डर और उसका जाने वाला संदेश साथ commit होते हैं। एक relay न भेजी गई पंक्तियों को स्थायी संदेशों के रूप में प्रकाशित करता है और उन्हें केवल तब भेजा गया चिह्नित करता है जब broker पुष्टि करे कि संदेश सुरक्षित रूप से संग्रहीत है। broker संदेश पूर्ति को पहुँचाता है और उसे केवल तब डिलीट करता है जब पूर्ति स्वीकार करे। किसी भी क़दम पर एक crash संदेश को एक टिकाऊ भंडार में छोड़ता है, जहाँ से उसे फिर से भेजा जाता है। “broker ने पुष्टि की” और “पंक्ति भेजी गई चिह्नित” के बीच एक crash relay से संदेश फिर से प्रकाशित करवाता है, यही कारण है कि पूर्ति को डुप्लिकेट सहन करने होंगे।

## उदाहरण

यह relay एक outbox टेबल ख़ाली करता है और broker पुष्टि के साथ प्रकाशित करता है। यह भेजने-पक्ष के तीन विफलता मामले संभालता है: broker संदेश अस्वीकार करता है, पुष्टि कभी नहीं आती, या relay batch के बीच crash होता है।

```typescript
interface OutboxRow {
  id: string;            // also used as the message id for deduplication
  destination: string;
  payload: string;
  createdAt: Date;
  attempts: number;
}

interface OutboxStore {
  claimUnsent(limit: number, leaseMs: number): Promise<OutboxRow[]>;
  markSent(id: string): Promise<void>;
  recordFailure(id: string, error: string): Promise<void>;
}

interface ConfirmingPublisher {
  // Resolves only after the broker has durably stored the message (publisher confirm / acks=all).
  publishPersistent(
    destination: string,
    body: string,
    options: { messageId: string; timeoutMs: number },
  ): Promise<void>;
}

export class OutboxRelay {
  constructor(
    private readonly outbox: OutboxStore,
    private readonly publisher: ConfirmingPublisher,
    private readonly options = { batchSize: 100, leaseMs: 30_000, confirmTimeoutMs: 5_000, idleMs: 250 },
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    while (!signal.aborted) {
      const rows = await this.outbox.claimUnsent(this.options.batchSize, this.options.leaseMs);
      if (rows.length === 0) {
        await new Promise((resolve) => setTimeout(resolve, this.options.idleMs));
        continue;
      }
      const results = await Promise.allSettled(rows.map((row) => this.publishOne(row)));
      results.forEach((result, i) => {
        if (result.status === "rejected") console.warn(`outbox ${rows[i].id} not sent: ${String(result.reason)}`);
      });
    }
  }

  private async publishOne(row: OutboxRow): Promise<void> {
    try {
      await this.publisher.publishPersistent(row.destination, row.payload, {
        messageId: row.id,
        timeoutMs: this.options.confirmTimeoutMs,
      });
    } catch (error) {
      // Unconfirmed: it may or may not be stored. Leave the row unsent and try again later.
      await this.outbox.recordFailure(row.id, String(error));
      throw error;
    }
    // Crash here, and the next claim republishes: receivers dedupe on messageId.
    await this.outbox.markSent(row.id);
  }
}
```

एप्लिकेशन ऑर्डर और outbox पंक्ति को एक डेटाबेस ट्रांज़ैक्शन में लिखता है, इसलिए एक संदेश मौजूद है अगर और केवल अगर ऑर्डर मौजूद है।

```typescript
interface Tx {
  query(sql: string, params: unknown[]): Promise<{ rowCount: number }>;
}
interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

interface PlaceOrder {
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export async function placeOrder(db: Database, command: PlaceOrder): Promise<string> {
  const orderId = crypto.randomUUID();
  const totalCents = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  await db.transaction(async (tx) => {
    await tx.query(
      "insert into orders (id, customer_id, total_cents, status) values ($1, $2, $3, 'placed')",
      [orderId, command.customerId, totalCents],
    );
    await tx.query(
      "insert into outbox (id, destination, payload, created_at, attempts) values ($1, $2, $3, now(), 0)",
      [crypto.randomUUID(), "orders.placed", JSON.stringify({ orderId, ...command, totalCents })],
    );
  });
  return orderId;
}
```

प्राप्त करने वाले पक्ष पर, पूर्ति केवल अपना काम commit होने के बाद स्वीकार करती है, और संसाधित संदेश आइडेंटिफ़ायर स्टॉक आरक्षण वाले उसी ट्रांज़ैक्शन में दर्ज करती है ताकि एक पुनः डिलीवरी एक no-op बन जाए।

```typescript
interface Delivered { messageId: string; body: string }
interface Ackable {
  ack(message: Delivered): Promise<void>;
  nack(message: Delivered): Promise<void>;
}

export async function onOrderPlaced(db: Database, channel: Ackable, message: Delivered): Promise<void> {
  try {
    await db.transaction(async (tx) => {
      const inserted = await tx.query(
        "insert into processed_messages (message_id) values ($1) on conflict do nothing",
        [message.messageId],
      );
      if (inserted.rowCount === 0) return; // duplicate delivery: already handled
      const order = JSON.parse(message.body) as { orderId: string; lines: { sku: string; quantity: number }[] };
      for (const line of order.lines) {
        await tx.query(
          "insert into reservations (order_id, sku, quantity) values ($1, $2, $3) on conflict (order_id, sku) do nothing",
          [order.orderId, line.sku, line.quantity],
        );
      }
    });
    await channel.ack(message); // only now may the broker forget the message
  } catch (error) {
    await channel.nack(message);
    throw error;
  }
}
```

infrastructure पक्ष पर, queue को टिकाऊ घोषित करना होगा, संदेशों को स्थायी के रूप में प्रकाशित करना होगा, और broker को उन्हें replicate करना चाहिए। RabbitMQ में इसका मतलब टिकाऊ quorum queues, स्थायी डिलीवरी मोड, और publisher confirms है। Apache Kafka में इसका मतलब कम से कम तीन का replication factor, producers पर `acks=all`, और एक समझदार `min.insync.replicas` है।

## कब उपयोग करें

- एक संदेश खोने का मतलब पैसा, एक ऑर्डर, एक क़ानूनी रिकॉर्ड, या एक ग्राहक का भरोसा खोना है।
- भेजने वाले और प्राप्तकर्ता ऐसे infrastructure पर चलते हैं जो नियमित रूप से restart होता है: containers, autoscaled hosts, rolling deployments।
- प्राप्तकर्ता लंबी अवधि के लिए ऑफ़लाइन हो सकते हैं और लौटने पर उन्हें पकड़ना होगा।
- आप संदेशों से सर्विस के पार एक बिज़नेस प्रक्रिया समन्वित करते हैं, जैसे एक [सागा](../सागा/) में, जहाँ एक खोया क़दम प्रक्रिया को आधे रास्ते अटका छोड़ता है।
- आपको एक ऑडिट ट्रेल चाहिए जो दिखाए कि हर बिज़नेस इवेंट अपने उपभोक्ताओं तक पहुँचा।

## कब उपयोग न करें

- telemetry, metrics, या उपस्थिति अपडेट के लिए जहाँ अगला संदेश पिछले को बदल देता है और कभी-कभार हानि हानिरहित है।
- जब शुरू-से-अंत latency पूर्णता से अधिक मायने रखती है, जैसे वास्तविक-समय game स्टेट या लाइव वीडियो signaling।
- जब प्राप्तकर्ताओं को idempotent नहीं बनाया जा सकता और डुप्लिकेट हानि से बदतर होंगे। पहले idempotency ठीक करें; पैटर्न देर-सबेर डुप्लिकेट की गारंटी देता है।
- जब उपयोगकर्ता को तत्काल त्रुटि वाला एक synchronous अनुरोध सरल और स्वीकार्य है। एक विफल form submission जिसे उपयोगकर्ता फिर से आज़मा सके, एक विस्तृत डिलीवरी pipeline से बेहतर हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| संदेश crashes, restarts, और failovers से बचते हैं | हर संदेश disk writes, replication, और अधिक latency लेता है |
| प्राप्तकर्ता डेटा खोए बिना ऑफ़लाइन हो सकते हैं | backlogs भंडारण उपभोग करते हैं और उन्हें सबसे लंबे outage के लिए आकार देना होगा |
| asynchronous वर्कफ़्लो को भरोसेमंद बनाता है | डिलीवरी कम-से-कम-एक-बार हो जाती है, इसलिए हर प्राप्तकर्ता को डुप्लिकेट प्रबंधन चाहिए |
| भेजने वाले की उपलब्धता को प्राप्तकर्ता की उपलब्धता से अलग करता है | अधिक चलते हिस्से: चलाने को outbox relays, confirms, टिकाऊ भंडार |
| हर संदेश का हिसाब रखने के लिए dead lettering के साथ जुड़ता है | विषैले संदेश भी रखे जाते हैं, और उन्हें एक dead letter नीति चाहिए |

केंद्रीय तनाव पूर्णता और लागत के बीच है। आपके जोड़ी हर गारंटी (प्रति संदेश fsync, synchronous replication, outbox टेबल, confirms) एक और विफलता मोड के प्रति प्रतिरोध ख़रीदती है और आपसे latency और संचालन में शुल्क लेती है। प्रति चैनल तय करें। पैसे या प्रतिबद्धताओं को दर्शाने वाले बिज़नेस इवेंट पूरी श्रृंखला के हक़दार हैं। परिचालन बातचीत नहीं। एक बार guaranteed delivery चुनने के बाद, इसके परिणाम को ईमानदारी से स्वीकार करें: हमेशा अधिक समन्वय के ज़रिए ठीक-एक-बार डिलीवरी के पीछे भागने के बजाय हर प्राप्तकर्ता को डुप्लिकेट के लिए डिज़ाइन करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर hop जाँचें।** एक टिकाऊ queue मदद नहीं करती अगर संदेश non-persistent प्रकाशित होते हैं, या अगर उपभोक्ता स्वचालित स्वीकृति उपयोग करते हैं। विश्वसनीयता केवल सबसे कमज़ोर hop जितनी मज़बूत है।
- **confirms उपयोग करें।** publisher confirms या producer acknowledgments के बिना, एक संदेश स्वीकार करने के ठीक बाद एक broker crash उसे फिर भी खो सकता है।
- **जहाँ कर सकें वितरित ट्रांज़ैक्शन से बचें।** आपके डेटाबेस और broker के बीच [two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) काग़ज़ पर काम करता है लेकिन धीमा है, आधुनिक brokers में ख़राब समर्थित है, और नाज़ुक है। एक outbox एक स्थानीय ट्रांज़ैक्शन से atomicity हासिल करता है। क्लासिक transactional विकल्प के लिए [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/) देखें।
- **एक स्थिर आइडेंटिफ़ायर पर dedupe करें।** message identifier एक बार जनरेट करें, जब संदेश बनाया जाए, और उसे retries और relays के पार रखें।
- **backlog क्षमता की योजना बनाएँ।** disk और अवधारण को सबसे लंबे प्राप्तकर्ता outage के लिए आकार दें जिससे आप बचना चाहते हैं, और भरने से काफ़ी पहले alert करें।
- **retries को सीमित करें।** guaranteed delivery को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) के साथ जोड़ें ताकि जो संदेश कभी संसाधित नहीं हो सकता वह हमेशा के लिए फिर से न पहुँचाया जाए।
- **chaos से टेस्ट करें।** एक load test के दौरान यादृच्छिक बिंदुओं पर broker, relay, और उपभोक्ता को मारें, फिर मिलान करें: हर ऑर्डर का ठीक एक आरक्षण होना चाहिए।

## ज्ञात उपयोग

- जावा का JMS (अब Jakarta Messaging) `PERSISTENT` और `NON_PERSISTENT` डिलीवरी मोड परिभाषित करता है, स्थायी को डिफ़ॉल्ट के रूप में।
- रैबिटएमक्यू (RabbitMQ) टिकाऊ queues, स्थायी संदेश, Raft से replicated quorum queues, और publisher confirms देता है; इसकी विश्वसनीयता मार्गदर्शिका बताती है कि उन्हें कैसे जोड़ें।
- अपाचे काफ़्का (Apache Kafka) हर रिकॉर्ड को एक replicated, टिकाऊ लॉग में संग्रहीत करता है; producers सभी in-sync replicas के पास होने तक प्रतीक्षा करने के लिए `acks=all` सेट करते हैं।
- एज़्योर सर्विस बस (Azure Service Bus) संदेशों को टिकाऊ रूप से संग्रहीत करता है और peek-lock receive देता है, जहाँ एक संदेश केवल तब हटाया जाता है जब प्राप्तकर्ता उसे पूरा करता है, साथ में message identifier से डुप्लिकेट पहचान।
- अमेज़न SQS (Amazon SQS) संदेशों को कई सर्वरों पर अतिरिक्त रूप से संग्रहीत करता है और उस संदेश को फिर से पहुँचाता है जिसका visibility timeout डिलीट हुए बिना समाप्त हो जाता है।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): भेजने वाले के hop को उसके बिज़नेस डेटा के साथ टिकाऊ और atomic बनाने का सामान्य तरीक़ा।
- [ट्रांज़ैक्शनल क्लाइंट](../ट्रांज़ैक्शनल-क्लाइंट/): क्लासिक विकल्प, जहाँ भेजना और प्राप्त करना एक ट्रांज़ैक्शन में शामिल होते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): अनिवार्य साथी, क्योंकि guaranteed delivery का मतलब कम-से-कम-एक-बार डिलीवरी है।
- [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/): सदस्य के ऑफ़लाइन रहते एक सदस्यता को जीवित रखता है; संदेश स्थायित्व का पूरक।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ गारंटीकृत संदेश जाते हैं जब वे बिल्कुल पहुँचाए नहीं जा सकते।
- [मैसेज स्टोर](../मैसेज-स्टोर/): queue के अपने अवधारण से परे ऑडिट और replay के लिए एक टिकाऊ कॉपी रखता है।
- [मैसेजिंग](../मैसेजिंग/): वह एकीकरण शैली जिसे यह पैटर्न भरोसेमंद बनाता है।
- [रीट्राई](../रीट्राई/): भेजने-पक्ष की क्रियाविधि जो अपुष्ट संदेशों को फिर से भेजती है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Guaranteed Delivery”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/GuaranteedMessaging.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”। <https://www.oreilly.com/library/view/designing-data-intensive-applications/9781491903063/>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- RabbitMQ दस्तावेज़ीकरण, “Reliability Guide”। <https://www.rabbitmq.com/docs/reliability>
- RabbitMQ दस्तावेज़ीकरण, “Consumer Acknowledgements and Publisher Confirms”। <https://www.rabbitmq.com/docs/confirms>
- Apache Kafka दस्तावेज़ीकरण, “Message Delivery Semantics”। <https://kafka.apache.org/documentation/#semantics>
- Microsoft, “Duplicate detection”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Oracle, `javax.jms.DeliveryMode`, Java EE 7 API दस्तावेज़ीकरण। <https://docs.oracle.com/javaee/7/api/javax/jms/DeliveryMode.html>
- Wikipedia, “Reliable messaging”। <https://en.wikipedia.org/wiki/Reliable_messaging>
