---
title: ट्रांज़ैक्शनल क्लाइंट
slug: ट्रांज़ैक्शनल-क्लाइंट
category: enterprise-integration
kind: pattern
summary: messaging सिस्टम के साथ एक client के session को transactional बनाएँ, ताकि भेजने और प्राप्त करने का एक समूह, और कभी-कभी डेटाबेस काम, या तो सभी प्रभावी हों या कोई नहीं।
aliases:
  - ट्रांज़ैक्शनल क्लाइंट
  - लेन-देन client
  - Transactional Client
  - Transacted Session
  - Transactional Messaging
tags:
  - messaging
  - endpoints
  - transactions
  - consistency
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - ट्रांज़ैक्शनल-इनबॉक्स
  - आइडेम्पोटेंट-रिसीवर
  - गारंटीड-डिलीवरी
  - टू-फ़ेज़-कमिट
  - प्रतिस्पर्धी-कंज़्यूमर
  - इवेंट-ड्रिवन-कंज़्यूमर
  - सागा
---
# ट्रांज़ैक्शनल क्लाइंट

## सारांश

एक Transactional Client messaging ऑपरेशनों को एक transaction में समूहित करता है। transaction के अंदर भेजे संदेश commit होने तक प्राप्तकर्ताओं को दिखाई नहीं देते, और प्राप्त संदेश commit होने तक चैनल से हटाए नहीं जाते। अगर कुछ भी विफल होता है, तो यह rollback करता है: भेजे संदेश फेंक दिए जाते हैं और प्राप्त संदेश फिर से डिलीवरी के लिए चैनल पर लौट आते हैं। एक डेटाबेस के साथ विस्तारित, वही विचार संदेश प्रसंस्करण को स्टेट बदलावों से बाँधता है ताकि वे साथ सफल या विफल हों।

## अन्य नाम

लेन-देन वाला session (transacted session, जावा मैसेज सर्विस द्वारा उपयोग किया शब्द), लेन-देन वाली messaging। काफ़्का का वर्ज़न आमतौर पर consume-transform-produce loops के लिए “transactions” या “exactly-once semantics” कहलाता है।

## उद्देश्य

एक messaging client को एक transaction का दायरा नियंत्रित करने दें, ताकि एक संदेश प्राप्त करना, उसके माँगे काम को करना, और परिणामी संदेश भेजना एक atomic इकाई के रूप में व्यवहार करें।

## समस्या

एक inventory सर्विस `OrderPlaced` संदेशों का उपभोग करती है। हर एक के लिए यह स्टॉक आरक्षित करती है और या तो `StockReserved` या `StockUnavailable` प्रकाशित करती है। एक भोला उपभोक्ता क्रम में चार काम करता है: संदेश प्राप्त करें (जिसे broker पहुँचाया गिनता है), आरक्षण टेबल अपडेट करें, परिणाम प्रकाशित करें, और स्वीकृति दें।

अब विचार करें कि जब प्रक्रिया हर क़दम पर crash होती है तो क्या होता है:

- प्राप्त करने के बाद लेकिन डेटाबेस अपडेट करने से पहले: अगर संदेश प्राप्ति पर स्वतः-स्वीकृत था, तो ऑर्डर खो जाता है। कोई आरक्षण नहीं, कोई उत्तर नहीं, और ऑर्डर हमेशा के लिए “स्टॉक की प्रतीक्षा” में बैठा रहता है।
- डेटाबेस अपडेट करने के बाद लेकिन प्रकाशित करने से पहले: स्टॉक आरक्षित है, लेकिन किसी को बताया नहीं जाता। ऑर्डर सर्विस अंततः time out होकर रद्द करती है, और स्टॉक बंद रहता है।
- प्रकाशित करने के बाद लेकिन स्वीकृति देने से पहले: broker `OrderPlaced` फिर से पहुँचाता है, सर्विस दूसरी बार स्टॉक आरक्षित करती है, और एक दूसरा `StockReserved` प्रकाशित करती है।

हर विफलता दुर्लभ है, लेकिन कई इंस्टेंस में प्रति घंटे हज़ारों ऑर्डर पर, “दुर्लभ” का मतलब “हर सप्ताह” है। मूल कारण यह है कि प्राप्त करना, अपडेट करना, भेजना, और स्वीकृति देना दो अलग सिस्टम के विरुद्ध चार स्वतंत्र ऑपरेशन हैं, सब-या-कुछ-नहीं की किसी साझा धारणा के बिना।

## संदर्भ और प्रभावी कारक

- **messaging clients सामान्य रूप से हर ऑपरेशन को अलग से commit करते हैं।** एक भेजना तुरंत दिखाई देता है; एक प्राप्ति स्वीकृत होने पर अंतिम है।
- **बिज़नेस ऑपरेशन कई क़दमों में फैले हैं।** एक अनुरोध प्राप्त करना, स्टेट बदलना, और उत्तर देना एक तार्किक इकाई बनाते हैं।
- **क़दमों के बीच crashes होते हैं।** प्रक्रियाएँ मारी जाती हैं, containers फिर से निर्धारित होते हैं, नेटवर्क विभाजित होते हैं।
- **डेटाबेस और broker अलग संसाधन प्रबंधक हैं।** उन्हें साथ commit कराने के लिए या तो एक वितरित transaction protocol या एक ऐसा डिज़ाइन चाहिए जो उसकी ज़रूरत से बचे।
- **वितरित transactions महँगे हैं।** [Two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol) latency जोड़ता है, हर प्रतिभागी में समन्वयक सपोर्ट चाहता है, और समन्वयक के विफल होने पर रुक जाता है। कई आधुनिक brokers इसे बिल्कुल सपोर्ट नहीं करते।
- **फिर से डिलीवरी सामान्य पुनर्प्राप्ति तंत्र है।** अगर काम rollback होता है, तो संदेश वापस आता है, इसलिए प्रसंस्करण को एक ही संदेश फिर से देखना सहना होगा।

## समाधान

messaging सिस्टम के साथ client के session को transactional बनाएँ, और transaction सीमा को काम की पूरी इकाई के चारों ओर रखें। मूल रूप, सबसे सरल से सबसे माँग वाले तक, हैं:

1. **केवल-भेजो transaction**: एक निर्माता कई संदेश भेजता है और उन्हें साथ commit करता है, इसलिए प्राप्तकर्ता सभी देखते हैं या कोई नहीं। एक batch या संबंधित इवेंट का एक समूह प्रकाशित करने के लिए उपयोगी।
2. **प्राप्त-संसाधित-भेजो transaction**: एक उपभोक्ता एक संदेश प्राप्त करता है, परिणामी संदेश भेजता है, और commit करता है। commit पर, इनपुट उपभोग होता है और आउटपुट atomic रूप से दिखाई देते हैं। rollback पर, आउटपुट ग़ायब हो जाते हैं और इनपुट फिर से पहुँचाया जाता है। यह क्लासिक broker-स्थानीय रूप है, JMS transacted sessions, Azure Service Bus transactions, और Kafka transactions द्वारा सपोर्ट किया।
3. **messaging और डेटाबेस**: प्राप्ति, डेटाबेस अपडेट, और भेजना सभी साथ commit होते हैं। X/Open XA protocol सपोर्ट करने वाले एक broker और एक डेटाबेस के साथ, एक transaction प्रबंधक उन्हें two-phase commit से समन्वयित कर सकता है। आज अधिक आम रूप से, आप संदेश स्टेट और बिज़नेस स्टेट दोनों को डेटाबेस में रखकर वितरित transaction से बचते हैं: जाने वाले संदेश उसी स्थानीय transaction में एक outbox टेबल में जाते हैं ([ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/)), और संसाधित आने वाले message IDs एक inbox टेबल में जाते हैं ([ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/))।

प्रतिभागी हैं:

- **Transactional client**: वह निर्माता या उपभोक्ता जो शुरू, commit, और rollback करता है।
- **Transactional session या निर्माता**: वह messaging API object जो भेजने को buffer करता है और स्वीकृतियों को commit तक टालता है।
- **Messaging सिस्टम**: uncommitted भेजने को प्राप्तकर्ताओं से अदृश्य रखता है और uncommitted प्राप्तियों को locked या अस्वीकृत रखता है।
- **दूसरे संसाधन** (वैकल्पिक): एक डेटाबेस, एक transaction प्रबंधक के ज़रिए उसी transaction में शामिल, या एक outbox के ज़रिए संगत रखा।

स्पष्ट रहें कि यह पैटर्न आपको क्या नहीं देता। एक transaction एक client के ऑपरेशनों का दायरा बनाता है; यह एक बहु-सर्विस बिज़नेस प्रक्रिया को atomic नहीं बनाता। उसके लिए आपको एक [सागा](../सागा/) चाहिए। और क्योंकि rollback फिर से डिलीवरी की ओर ले जाता है, एक Transactional Client को फिर भी एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) चाहिए जब भी दुष्प्रभाव transaction से बचते हैं, जैसे भेजा गया एक ईमेल या कॉल की गई एक बाहरी API।

## संरचना

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Transactional consumer
    participant DB as Database
    B->>C: deliver OrderPlaced (locked, not yet consumed)
    C->>DB: BEGIN
    C->>DB: check inbox for message ID
    C->>DB: reserve stock
    C->>DB: insert StockReserved into outbox
    C->>DB: insert message ID into inbox
    C->>DB: COMMIT
    C->>B: acknowledge OrderPlaced
    Note over C,B: crash before ack: broker redelivers, inbox check skips it
    participant R as Outbox relay
    R->>DB: read unpublished outbox rows
    R->>B: publish StockReserved
    R->>DB: mark rows published
```

आरेख डेटाबेस-केंद्रित रूप दिखाता है जो आज अधिकांश टीमें उपयोग करती हैं। स्थानीय डेटाबेस transaction वास्तविक atomic इकाई है: आरक्षण, जाने वाला संदेश, और आने वाले संदेश को संसाधित करने का रिकॉर्ड साथ commit होते हैं। broker स्वीकृति commit के बाद होती है; अगर वह खो जाए, तो फिर से डिलीवरी inbox जाँच से टकराती है और एक no-op बन जाती है। एक अलग relay outbox पंक्तियाँ प्रकाशित करता है, जाने वाले संदेशों की कम-से-कम-एक-बार डिलीवरी देते हुए। broker-स्थानीय रूप सरल दिखता है: उपभोक्ता एक broker transaction खोलता है, प्राप्त करता है, भेजता है, और commit करता है, broker आउटपुट को दृश्यमान और इनपुट को एक क़दम में उपभोग करते हुए।

## उदाहरण

पहला TypeScript उदाहरण broker-स्थानीय रूप दिखाता है, Kafka जैसे transactional broker clients पर मॉडल किया एक consume-transform-produce loop। interfaces छोटे हैं ताकि transaction सीमाएँ दृश्यमान रहें।

```typescript
export interface IncomingMessage {
  id: string;
  topic: string;
  partition: number;
  offset: string;
  body: string;
}

export interface BrokerTransaction {
  send(topic: string, key: string, body: string): Promise<void>;
  markConsumed(message: IncomingMessage): Promise<void>; // commit input position with the transaction
  commit(): Promise<void>;
  abort(): Promise<void>;
}

export interface TransactionalProducer {
  beginTransaction(): Promise<BrokerTransaction>;
}

interface OrderPlaced { orderId: string; lines: { sku: string; quantity: number }[] }

// Pure decision logic: what to emit for a given order, given current stock.
function decide(order: OrderPlaced, available: Map<string, number>) {
  const short = order.lines.filter((l) => (available.get(l.sku) ?? 0) < l.quantity);
  return short.length === 0
    ? { topic: "inventory.stock-reserved", body: { orderId: order.orderId } }
    : { topic: "inventory.stock-unavailable", body: { orderId: order.orderId, skus: short.map((l) => l.sku) } };
}

export async function handleInTransaction(
  producer: TransactionalProducer,
  message: IncomingMessage,
  stockLevels: () => Promise<Map<string, number>>,
): Promise<void> {
  const order = JSON.parse(message.body) as OrderPlaced;
  const tx = await producer.beginTransaction();
  try {
    const outcome = decide(order, await stockLevels());
    await tx.send(outcome.topic, order.orderId, JSON.stringify(outcome.body));
    await tx.markConsumed(message); // input is consumed only if the outputs commit
    await tx.commit();
  } catch (error) {
    await tx.abort(); // outputs discarded; the input will be read again
    throw error;
  }
}
```

यह broker के भीतर atomic है, लेकिन स्टॉक स्तर एक ऐसे डेटाबेस में रहते हैं जिसे broker transaction नहीं देख सकता। जब काम डेटाबेस स्टेट बदलता है, तो नीचे का डेटाबेस-केंद्रित रूप सुरक्षित है। यह deduplication के लिए एक inbox टेबल और जाने वाले संदेशों के लिए एक outbox टेबल उपयोग करता है, सभी एक स्थानीय transaction में।

```typescript
export interface Sql {
  query<T = unknown>(text: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}
export interface Database {
  transaction<T>(work: (sql: Sql) => Promise<T>): Promise<T>; // BEGIN ... COMMIT, ROLLBACK on throw
}

export interface Delivery {
  messageId: string;
  body: string;
  ack(): Promise<void>;
  nack(requeue: boolean): Promise<void>;
}

export async function reserveStock(db: Database, delivery: Delivery): Promise<void> {
  const order = JSON.parse(delivery.body) as OrderPlaced;
  try {
    await db.transaction(async (sql) => {
      const inbox = await sql.query(
        "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
        [delivery.messageId],
      );
      if (inbox.rowCount === 0) return; // already processed; commit nothing new

      let reserved = true;
      for (const line of order.lines) {
        const updated = await sql.query(
          "UPDATE stock SET available = available - $2 WHERE sku = $1 AND available >= $2",
          [line.sku, line.quantity],
        );
        if (updated.rowCount === 0) { reserved = false; break; }
      }
      if (!reserved) throw new StockShortError(order.orderId);

      await sql.query(
        "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
        ["inventory.stock-reserved", order.orderId, JSON.stringify({ orderId: order.orderId })],
      );
    });
  } catch (error) {
    if (error instanceof StockShortError) {
      await recordUnavailable(db, delivery.messageId, order.orderId); // separate transaction, no partial reservation
    } else {
      await delivery.nack(true); // transient failure: roll back and let the broker redeliver
      return;
    }
  }
  await delivery.ack(); // after commit; a lost ack only causes a deduplicated redelivery
}

class StockShortError extends Error {
  constructor(readonly orderId: string) { super(`Insufficient stock for order ${orderId}`); }
}

async function recordUnavailable(db: Database, messageId: string, orderId: string): Promise<void> {
  await db.transaction(async (sql) => {
    const inbox = await sql.query(
      "INSERT INTO inbox (message_id, received_at) VALUES ($1, now()) ON CONFLICT DO NOTHING",
      [messageId],
    );
    if (inbox.rowCount === 0) return;
    await sql.query(
      "INSERT INTO outbox (topic, message_key, body) VALUES ($1, $2, $3)",
      ["inventory.stock-unavailable", orderId, JSON.stringify({ orderId })],
    );
  });
}
```

समस्या के crash मामलों पर फिर से चलें। commit से पहले एक crash आरक्षण, outbox पंक्ति, और inbox पंक्ति को rollback करता है, और broker फिर से पहुँचाता है। commit के बाद लेकिन स्वीकृति से पहले एक crash एक फिर से डिलीवरी की ओर ले जाता है जिसे inbox insert एक no-op में बदल देता है। जाने वाला इवेंट खो नहीं सकता, क्योंकि यह आरक्षण के समान transaction में एक पंक्ति है। जब स्टॉक कम है, तो पहला transaction पूरी तरह rollback होता है, इसलिए कुछ पंक्तियों का एक आंशिक आरक्षण कभी नहीं बचता, और एक दूसरा transaction नकारात्मक परिणाम दर्ज करता है।

## कब उपयोग करें

- एक उपभोक्ता को हर आने वाले संदेश को जाने वाले संदेशों में बदलना होगा, और उस क़दम को खोना या दोहराना दिखाई देने वाली बिज़नेस त्रुटियाँ पैदा करेगा।
- एक निर्माता को कई संदेश प्रकाशित करने होंगे जो केवल साथ में सार्थक हैं।
- संदेश प्रसंस्करण डेटाबेस स्टेट बदलता है, और स्टेट बदलाव और जाने वाले संदेशों को सहमत होना होगा।
- आपको हाथ से सफ़ाई के बिना फिर से डिलीवरी द्वारा crashes से उबरना है।
- आपका broker मूल रूप से transactions सपोर्ट करता है, या आप एक डेटाबेस नियंत्रित करते हैं जहाँ एक outbox और inbox रह सकते हैं।

## कब उपयोग न करें

- संदेश स्वतंत्र, idempotent सूचनाएँ हैं जहाँ एक कभी-कभी डुप्लिकेट या हानि स्वीकार्य है। सादी स्वीकृतियाँ सस्ती हैं।
- आपको कई सर्विस के पार atomicity चाहिए। एक client में एक transaction उन्हें नहीं फैला सकता; क्षतिपूर्ति क़दमों के साथ एक [सागा](../सागा/) उपयोग करें।
- throughput और latency atomicity से अधिक मायने रखते हैं, और कम-से-कम-एक-बार डिलीवरी के साथ एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) पहले से सही परिणाम देता है।
- आपको एक broker और एक डेटाबेस के बीच XA two-phase commit की ज़रूरत होगी जो उसे अच्छे से सपोर्ट नहीं करते। एक वितरित transaction थोपने के बजाय एक outbox उपयोग करें।
- काम उन बाहरी सिस्टम को कॉल करता है जो transaction में भाग नहीं ले सकते, जैसे भुगतान प्रदाता या ईमेल। rollback उन कॉल को पूर्ववत नहीं कर सकता; इसके बजाय उन्हें idempotent डिज़ाइन करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| transaction के दायरे के भीतर आंशिक परिणाम ख़त्म करता है | non-transactional messaging से कम throughput और अधिक latency |
| crash पुनर्प्राप्ति फिर से डिलीवरी तक घट जाती है | लंबे transactions locks रखते हैं और दूसरे उपभोक्ताओं को फिर से डिलीवरी विलंबित करते हैं |
| स्पष्ट, समीक्षा योग्य काम-की-इकाई सीमाएँ | broker-स्थानीय transactions डेटाबेस writes कवर नहीं करते |
| डेटाबेस संगति के लिए outbox और inbox के साथ स्वाभाविक रूप से जुड़ता है | XA two-phase commit जटिल, धीमा, और अक्सर अनुपलब्ध है |
| JMS, Kafka, Azure Service Bus, और दूसरों द्वारा मूल रूप से सपोर्ट किया | जब बाहरी दुष्प्रभाव transaction से बचते हैं तो सुरक्षा का एक झूठा एहसास देता है |

केंद्रीय तनाव atomicity और दायरे के बीच है। आप transaction को जितना व्यापक बनाते हैं (broker और डेटाबेस और अधिक), गारंटी उतनी मज़बूत और लागत उतनी अधिक, जब तक आप अपने सभी परिचालन बोझों के साथ two-phase commit तक नहीं पहुँचते। उद्योग ने बड़े पैमाने पर एक बीच का रास्ता अपनाया है: atomic इकाई को एक डेटाबेस या एक broker तक स्थानीय रखें, संदेशों को एक outbox और inbox के साथ उस इकाई में ले जाएँ, और इकाइयों के बीच कम-से-कम-एक-बार डिलीवरी स्वीकार करें, idempotent उपभोक्ताओं द्वारा डुप्लिकेट को हानिरहित बनाते हुए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **transactions छोटे रखें।** प्राप्त करें, संसाधित करें, भेजें, commit करें। धीमी बाहरी सर्विस को कॉल करते समय एक transaction खुला न रखें; वह हर दूसरे उपभोक्ता के लिए lock समय और फिर से डिलीवरी विलंब बढ़ाता है।
- **commit के बाद स्वीकृति दें**, कभी पहले नहीं। स्वतः-स्वीकृति मोड पैटर्न को विफल करते हैं।
- **फिर से डिलीवरी की अपेक्षा करें।** transactions के साथ भी, commit और स्वीकृति के बीच एक crash, या एक broker failover, एक संदेश दो बार पहुँचा सकता है। एक inbox या एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) से डुप्लिकेट हटाएँ।
- **ज़हरीले संदेशों को सीमित करें।** हमेशा विफल होने वाला संदेश हमेशा के लिए rollback और फिर से पहुँचाया जाएगा। एक अधिकतम डिलीवरी गिनती और एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) कॉन्फ़िगर करें।
- **अपने broker के अर्थ समझें।** Kafka transactions `read_committed` isolation उपयोग करने वाले पाठकों के लिए आउटपुट और उपभोक्ता offsets को atomic बनाते हैं, लेकिन बाहरी डेटाबेस कवर नहीं करते। RabbitMQ के AMQP 0-9-1 transactions भारी हैं, और उसका दस्तावेज़ीकरण अधिकांश विश्वसनीय प्रकाशन के लिए publisher confirms की सिफ़ारिश करता है।
- **[प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के साथ क्रम का ध्यान रखें।** rollback और फिर से डिलीवरी संदेशों को फिर से क्रमबद्ध कर सकते हैं; अगर क्रम मायने रखता है, तो key से partition करें।
- **crash बिंदु टेस्ट करें।** एक integration test में हर क़दम के बाद विफलताएँ डालें और assert करें कि अंतिम स्टेट सही है और कोई संदेश खोया या दो बार लागू नहीं हुआ।

## ज्ञात उपयोग

- जावा मैसेज सर्विस (JMS) transacted sessions सपोर्ट करती है जिनमें भेजना और प्राप्त करना साथ commit या rollback होते हैं, और Spring का `JmsTransactionManager` उन्हें declarative transactions से एकीकृत करता है।
- अपाचे काफ़्का ने वर्ज़न 0.11 से transactions सपोर्ट किए हैं, एक निर्माता को कई partitions पर atomic रूप से लिखने और उपभोक्ता offsets commit करने देते हुए, जिसे Kafka Streams exactly-once प्रसंस्करण के लिए उपयोग करता है।
- एज़्योर सर्विस बस ऐसे transactions सपोर्ट करती है जो एक अकेली messaging entity पर ऑपरेशनों को समूहित करते हैं, एक “send via” entity के ज़रिए प्राप्त-और-भेजो सहित।
- रैबिटएमक्यू प्रकाशनों और स्वीकृतियों के लिए AMQP 0-9-1 transaction class (`tx.select`, `tx.commit`, `tx.rollback`) लागू करता है।
- अपाचे कैमल और स्प्रिंग इंटीग्रेशन transacted routes और प्रवाह देते हैं जो संदेश प्रबंधन को एक transaction में लपेटते हैं।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): जाने वाले संदेशों को स्टेट बदलावों के समान स्थानीय transaction में डेटाबेस में लिखता है; two-phase commit के बिना एक Transactional Client को एक डेटाबेस तक विस्तारित करने का सामान्य तरीक़ा।
- [ट्रांज़ैक्शनल इनबॉक्स](../ट्रांज़ैक्शनल-इनबॉक्स/): आने वाले message IDs को उसी transaction में दर्ज करता है, फिर से डिलीवरी को सुरक्षित बनाते हुए।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): डुप्लिकेट प्रसंस्करण को हानिरहित बनाता है; जब भी प्रभाव transaction से बचते हैं तब आवश्यक।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): संदेशों को स्थायी रखता है ताकि वे broker restarts से बचें; transactions तय करते हैं कि वे कब भेजे या उपभोग किए गिने जाते हैं।
- [टू-फ़ेज़ कमिट](../टू-फ़ेज़-कमिट/): वह protocol जो एक broker और एक डेटाबेस को atomic रूप से commit करने देता है, महत्वपूर्ण लागत पर।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक queue पढ़ने वाले कई transactional clients; rollbacks संदेशों को दूसरे उपभोक्ता के लेने के लिए लौटाते हैं।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): अधिकांश transactional clients द्वारा उपयोग की उपभोक्ता शैली, हर handler कॉल के चारों ओर transaction लपेटे।
- [सागा](../सागा/): सर्विस के पार एक बिज़नेस transaction का समन्वय करता है, जहाँ एक अकेला client transaction नहीं पहुँच सकता।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”, Transactional Client का परिचय देता है।
- Gregor Hohpe और Bobby Woolf, “Transactional Client”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TransactionalClient.html>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। अध्याय 3 transactional messaging कवर करता है।
- Apurva Mehta और Jason Gustafson, “Transactions in Apache Kafka”, Confluent blog, 2017। <https://www.confluent.io/blog/transactions-apache-kafka/>
- Microsoft, “Transactions in Azure Service Bus”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-transactions>
- RabbitMQ दस्तावेज़ीकरण, “Consumer Acknowledgements and Publisher Confirms”। <https://www.rabbitmq.com/docs/confirms>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Transaction Support”। <https://docs.spring.io/spring-integration/reference/transactions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017। अध्याय 9 वितरित transactions, XA, और exactly-once संदेश प्रसंस्करण पर चर्चा करता है।
- Wikipedia, “Two-phase commit protocol”। <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
