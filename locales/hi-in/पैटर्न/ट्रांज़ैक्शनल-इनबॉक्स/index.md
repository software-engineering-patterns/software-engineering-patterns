---
title: ट्रांज़ैक्शनल इनबॉक्स
slug: ट्रांज़ैक्शनल-इनबॉक्स
category: distributed-systems
kind: pattern
summary: हर आने वाले संदेश की ID को उसके कारण होने वाले स्टेट बदलाव वाले उसी डेटाबेस ट्रांज़ैक्शन में एक inbox table में रिकॉर्ड करें, ताकि फिर से डिलीवर हुए संदेश पहचाने जाएँ और केवल एक बार प्रोसेस हों।
aliases:
  - ट्रांज़ैक्शनल इनबॉक्स
  - लेन-देन इनबॉक्स
  - Transactional Inbox
  - Inbox
  - Inbox pattern
  - Idempotent Consumer
tags:
  - distributed-systems
  - microservices
  - messaging
  - idempotency
  - reliability
related:
  - ट्रांज़ैक्शनल-आउटबॉक्स
  - आइडेम्पोटेंट-रिसीवर
  - आइडेम्पोटेंसी-की
  - सागा
  - डेड-लेटर-चैनल
  - प्रतिस्पर्धी-कंज़्यूमर
  - गारंटीड-डिलीवरी
---
# ट्रांज़ैक्शनल इनबॉक्स

## सारांश

message brokers कम से कम एक बार डिलीवर करते हैं, इसलिए एक उपभोक्ता कभी-कभी एक ही संदेश दो बार प्राप्त करेगा। Transactional Inbox हर प्रोसेस हुए संदेश की ID एक inbox table में संग्रहीत करता है, और उस ID को उसी स्थानीय डेटाबेस ट्रांज़ैक्शन में डालता है जिसमें संदेश द्वारा ट्रिगर बिज़नेस बदलाव होता है। एक फिर से डिलीवर हुआ संदेश अपनी ID पहले से मौजूद पाता है और फिर से लागू हुए बिना स्वीकृत होता है, जो आपको कम-से-कम-एक-बार डिलीवरी के ऊपर प्रभावी-रूप-से-एक-बार प्रोसेसिंग देता है।

## अन्य नाम

इनबॉक्स (inbox), इनबॉक्स पैटर्न। Chris Richardson की सूची सामान्य लक्ष्य को Idempotent Consumer कहती है; inbox table इसे लागू करने का सबसे आम तरीक़ा है। कुछ frameworks, जैसे NServiceBus, inbox को “Outbox” नाम की एक सुविधा में बाँधते हैं जो दोनों दिशाओं को ढकती है।

## उद्देश्य

एक संदेश उपभोक्ता को हर संदेश के प्रभाव ठीक एक बार लागू करवाएँ, भले ही broker संदेश फिर से डिलीवर करे, “यह संदेश संभाला गया” के रिकॉर्ड को स्वयं संभालने वाले उसी atomic commit से बाँधकर।

## समस्या

एक shipping सर्विस `PaymentAuthorized` इवेंट की सदस्यता लेती है और, हर एक के लिए, एक shipment बनाती है और एक courier की दैनिक क्षमता घटाती है। broker कम-से-कम-एक-बार डिलीवरी की गारंटी देता है। वह गारंटी ईमानदार है: अगर उपभोक्ता अपना डेटाबेस ट्रांज़ैक्शन commit करने के बाद लेकिन संदेश स्वीकृत करने से पहले crash होता है, या अगर स्वीकृति नेटवर्क पर खो जाती है, या अगर एक consumer group rebalance होता है, तो broker संदेश फिर से भेजता है।

अधिकांश समय एक दोहराव हानिरहित है। कभी-कभी नहीं। एक ही ऑर्डर के लिए एक दूसरा shipment मतलब दो parcels और एक उलझा ग्राहक। courier क्षमता की एक दूसरी कमी का मतलब courier भरा दिखता है जब वह नहीं है। upstream में, एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) उपयोग करने वाला producer एक crash के बाद फिर से प्रकाशित करने के लिए डिज़ाइन किया है, इसलिए दोहराव सिस्टम का एक सामान्य, अपेक्षित हिस्सा हैं, एक दुर्लभ broker बग नहीं।

स्पष्ट सुधार है “जाँचो कि हमने यह पहले ही किया या नहीं”, लेकिन वह जाँच कहाँ रहती है? देखी IDs का एक in-memory समूह restart पर ग़ायब होता है और instances के पार साझा नहीं होता। Redis में एक जाँच और फिर एक डेटाबेस write एक अंतराल छोड़ता है: दोनों के बीच crash हो और संदेश संभाला चिह्नित है लेकिन उसके प्रभाव खो गए, या उल्टा। संभालने का रिकॉर्ड प्रभाव के साथ atomic रूप से commit होना चाहिए।

कुछ handlers स्वाभाविक रूप से [idempotent](https://en.wikipedia.org/wiki/Idempotence) हैं, जैसे “ऑर्डर स्थिति को shipped पर सेट करो”। कई नहीं: “एक counter में 1 जोड़ो”, “एक shipment डालो”, “एक email भेजो”। आपको एक तंत्र चाहिए जो उन सबके लिए काम करे।

## संदर्भ और प्रभावी कारक

- **कम-से-कम-एक-बार यथार्थवादी डिलीवरी गारंटी है।** एक नेटवर्क के पार ठीक-एक-बार डिलीवरी सामान्यतः प्राप्त नहीं की जा सकती; उपभोक्ता पर दोहराव हटाना ठीक-एक-बार प्रभाव पाने का तरीक़ा है।
- **प्रभाव और बहीखाता सहमत होने चाहिए।** “संदेश संभाला” चिह्न और बिज़नेस बदलाव दोनों commit होने चाहिए या दोनों roll back।
- **कई handlers स्वाभाविक रूप से idempotent नहीं।** inserts, वृद्धियाँ, और बाहरी सिस्टमों पर कॉल दोहराए जाने पर अपना प्रभाव दोहराते हैं।
- **उपभोक्ता बढ़ते हैं।** कई instances लगभग एक ही समय पर एक ही फिर से डिलीवर हुआ संदेश प्राप्त कर सकते हैं, इसलिए जाँच को समवर्तिता के तहत सुरक्षित होना चाहिए।
- **भंडारण मुफ़्त नहीं।** हर संदेश ID को हमेशा के लिए रिकॉर्ड करना असीमित बढ़ता है।
- **संदेशों को स्थिर IDs चाहिए।** दोहराव हटाना केवल तभी काम करता है जब producer एक बार एक ID सौंपे और हर पुनःडिलीवरी वही ढोए।

## समाधान

उपभोक्ता के अपने डेटाबेस में एक `inbox` table बनाएँ, संदेश ID से key किया (अक्सर उपभोक्ता या handler नाम के साथ जोड़ा, ताकि एक सर्विस में कई handlers एक ही संदेश स्वतंत्र रूप से प्रोसेस कर सकें)। जब एक संदेश आता है:

1. एक स्थानीय ट्रांज़ैक्शन शुरू करें।
2. संदेश ID को inbox में डालें। अगर insert primary key constraint से टकराता है, तो संदेश पहले ही प्रोसेस हो चुका: कुछ commit न करें, संदेश स्वीकृत करें, और रुकें।
3. उसी ट्रांज़ैक्शन में बिज़नेस बदलाव लागू करें।
4. commit करें, फिर broker को संदेश स्वीकृत करें।

अगर प्रक्रिया commit से पहले crash होती है, तो कुछ रिकॉर्ड नहीं हुआ और पुनःडिलीवरी सामान्य रूप से प्रोसेस होती है। अगर यह commit के बाद लेकिन स्वीकृति से पहले crash होती है, तो पुनःडिलीवरी ID पाती है और छोड़ दी जाती है। समवर्ती दोहराव primary key पर दौड़ते हैं: डेटाबेस एक insert को जीतने देता है और दूसरे को प्रतीक्षा करवाता है, फिर विफल।

एक दूसरा संस्करण, कभी store-then-process inbox कहलाता है, पूरा संदेश inbox table में लिखता है और broker को तुरंत स्वीकृत करता है; एक अलग worker फिर inbox rows को क्रम में प्रोसेस करता है और उन्हें पूरा चिह्नित करता है। यह उपभोग को प्रोसेसिंग से अलग करता है, उछालों को समतल करता है, और आपको स्थानीय रूप से पुनर्क्रमित या पुनःप्रयास करने देता है, एक दूसरे प्रोसेसिंग loop की लागत पर।

प्रतिभागी हैं:

- **Message broker**: संदेश कम से कम एक बार डिलीवर करता है।
- **उपभोक्ता**: संदेश प्राप्त करता है और handler को एक ट्रांज़ैक्शन के अंदर चलाता है।
- **Inbox table**: प्रोसेस हुई संदेश IDs का टिकाऊ रिकॉर्ड, एक अद्वितीयता constraint के साथ।
- **Handler**: बिज़नेस लॉजिक, जिसे केवल एक अकेले निष्पादन के लिए सही होना है।
- **सफ़ाई job**: broker की अधिकतम पुनःडिलीवरी window से पुरानी inbox rows हटाता है।

## संरचना

```mermaid
sequenceDiagram
    participant B as Message broker
    participant C as Shipping consumer
    participant D as Shipping database
    B->>C: PaymentAuthorized (id m-42)
    C->>D: BEGIN; INSERT inbox(m-42)
    C->>D: INSERT shipment; UPDATE courier capacity; COMMIT
    C--xB: ack lost (crash or network)
    B->>C: PaymentAuthorized (id m-42) again
    C->>D: BEGIN; INSERT inbox(m-42)
    D-->>C: duplicate key
    C->>D: ROLLBACK
    C->>B: ack
```

पहली डिलीवरी inbox row और बिज़नेस बदलाव को एक साथ commit करती है। स्वीकृति खो जाती है, इसलिए broker फिर से डिलीवर करता है। दूसरा प्रयास मौजूदा inbox row से टकराता है, इसलिए उपभोक्ता अपना ख़ाली ट्रांज़ैक्शन roll back करता है और स्वीकृत करता है। shipment ठीक एक बार मौजूद है।

## उदाहरण

नीचे का उपभोक्ता outbox उदाहरण वाला ही छोटा SQL client interface उपयोग करता है। यह PostgreSQL के `INSERT ... ON CONFLICT DO NOTHING` पर निर्भर है, जो एक दोहराव के लिए throw करने के बजाय शून्य प्रभावित rows रिपोर्ट करता है।

```typescript
interface QueryResult<R> { rows: R[]; rowCount: number | null }
interface SqlClient {
  query<R = unknown>(text: string, params?: unknown[]): Promise<QueryResult<R>>;
}
interface Database {
  transaction<T>(work: (tx: SqlClient) => Promise<T>): Promise<T>;
}

interface IncomingMessage<T> {
  id: string;   // assigned once by the producer, stable across redeliveries
  type: string;
  body: T;
}

type Handler<T> = (tx: SqlClient, message: IncomingMessage<T>) => Promise<void>;
type Outcome = "processed" | "duplicate";

export class InboxConsumer {
  constructor(private readonly db: Database, private readonly consumerName: string) {}

  async handle<T>(message: IncomingMessage<T>, handler: Handler<T>): Promise<Outcome> {
    return this.db.transaction(async (tx) => {
      const inserted = await tx.query(
        `INSERT INTO inbox (consumer, message_id, message_type, received_at)
         VALUES ($1, $2, $3, now())
         ON CONFLICT (consumer, message_id) DO NOTHING`,
        [this.consumerName, message.id, message.type],
      );
      if (inserted.rowCount === 0) return "duplicate";
      await handler(tx, message); // runs once per message ID, inside the same transaction
      return "processed";
    });
  }
}
```

यहाँ shipping handler है। यह एक shipment डालता है और क्षमता घटाता है, जिनमें से कोई भी अपने आप में idempotent नहीं।

```typescript
interface PaymentAuthorized {
  orderId: string;
  customerId: string;
  shippingAddressId: string;
}

class CourierFullError extends Error {}

const createShipment: Handler<PaymentAuthorized> = async (tx, message) => {
  const { orderId, shippingAddressId } = message.body;
  const capacity = await tx.query<{ courier_id: string }>(
    `UPDATE courier_capacity
        SET remaining = remaining - 1
      WHERE ship_date = current_date
        AND courier_id = (
          SELECT courier_id FROM courier_capacity
           WHERE ship_date = current_date AND remaining > 0
           ORDER BY remaining DESC
           LIMIT 1
           FOR UPDATE SKIP LOCKED)
      RETURNING courier_id`,
  );
  const courier = capacity.rows[0];
  if (!courier) throw new CourierFullError(`No courier capacity for order ${orderId}`);

  await tx.query(
    `INSERT INTO shipments (id, order_id, courier_id, address_id, status)
     VALUES ($1, $2, $3, $4, 'scheduled')`,
    [crypto.randomUUID(), orderId, courier.courier_id, shippingAddressId],
  );
};

interface BrokerDelivery {
  message: IncomingMessage<PaymentAuthorized>;
  ack(): Promise<void>;
  nack(options: { requeue: boolean }): Promise<void>;
}

declare const db: Database;
declare function subscribe(topic: string, onDelivery: (d: BrokerDelivery) => Promise<void>): void;

const inbox = new InboxConsumer(db, "shipping.create-shipment");

subscribe("payments", async (delivery) => {
  try {
    const outcome = await inbox.handle(delivery.message, createShipment);
    if (outcome === "duplicate") console.info(`Skipped duplicate ${delivery.message.id}`);
    await delivery.ack(); // ack only after commit
  } catch (error) {
    // Nothing committed, inbox row included, so a redelivery will try again.
    await delivery.nack({ requeue: !(error instanceof CourierFullError) });
  }
});
```

दो विवरण मायने रखते हैं। स्वीकृति सख़्ती से commit के बाद होती है, कभी पहले नहीं, इसलिए एक crash केवल एक पुनःडिलीवरी पैदा कर सकता है, कभी एक खोया संदेश नहीं। और जब handler throw करता है, तो inbox insert बाक़ी सब के साथ roll back होता है, इसलिए एक विफल प्रयास संदेश को संभाला चिह्नित नहीं करता। भरे courier जैसी एक बिज़नेस विफलता हमेशा के लिए फिर से कतार में नहीं लगती; एक वास्तविक सिस्टम में यह एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर जाएगी या एक [सागा](../सागा/) में एक क्षतिपूर्ति चरण ट्रिगर करेगी।

## कब उपयोग करें

- आपका broker कम से कम एक बार डिलीवर करता है (लगभग सभी करते हैं), और एक संदेश को दो बार लागू करना एक दिखाई देने वाली त्रुटि पैदा करेगा: दोहराए records, दोहरी गिनती, दोहरे शुल्क।
- handler के प्रभाव एक ट्रांज़ैक्शनल डेटाबेस में रहते हैं जिसे आप नियंत्रित करते हैं, इसलिए inbox row और प्रभाव एक साथ commit हो सकते हैं।
- upstream producers एक [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) या पुनःप्रयास उपयोग करते हैं जो विफलताओं के बाद जानबूझकर फिर से प्रकाशित करते हैं।
- आप एक [सागा](../सागा/) में भाग लेते हैं और दोहराए commands और क्षतिपूर्तियाँ सहनी होंगी।
- आप एक स्थानीय, query योग्य audit चाहते हैं कि हर उपभोक्ता ने कौन से संदेश संभाले।

## कब उपयोग न करें

- handler स्वाभाविक रूप से idempotent है, उदाहरण के लिए एक upsert जो एक फ़ील्ड को संदेश में ढोए एक मान पर सेट करता है, एक वर्ज़न जाँच के साथ। IDs की एक table कुछ नहीं जोड़ती।
- handler का मुख्य प्रभाव एक बाहरी कॉल है (एक email भेजना, एक card से शुल्क लेना) जो आपके डेटाबेस ट्रांज़ैक्शन से नहीं जुड़ सकती। इसके बजाय बाहरी सिस्टम को एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) दें, या inbox को एक outbox के साथ जोड़ें जो कॉल निर्धारित करता है।
- उपभोक्ता के पास कोई ट्रांज़ैक्शनल भंडार नहीं, जैसे एक stateless रूपांतरक जो संदेश फिर से प्रकाशित करता है। downstream दोहराव हटाने या broker सुविधाओं पर निर्भर रहें।
- broker का अपना दोहराव हटाना पर्याप्त है और उसकी window आपके पुनःडिलीवरी मामलों को ढकती है, उदाहरण के लिए एक अकेले producer से खिलाई एक queue पर एक अल्पकालिक दोहराव पहचान window।
- throughput चरम है और कभी-कभार एक संदेश खोना या दोहराना स्वीकार्य है, जैसे telemetry streams के साथ।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कम-से-कम-एक-बार डिलीवरी के ऊपर ठीक-एक-बार प्रभाव | प्रति संदेश एक अतिरिक्त insert, और एक index प्रविष्टि |
| ऐसे handlers के लिए काम करता है जो स्वाभाविक रूप से idempotent नहीं | केवल उसी डेटाबेस ट्रांज़ैक्शन के अंदर के प्रभावों को ढकता है |
| अद्वितीय key के ज़रिए समवर्ती दोहराई डिलीवरियों के तहत सुरक्षित | एक सफ़ाई नीति चाहिए, और बहुत जल्दी हटाना दोहराव window फिर से खोलता है |
| हर उपभोक्ता ने क्या प्रोसेस किया इसका audit योग्य रिकॉर्ड देता है | producers के स्थिर संदेश IDs सौंपने पर निर्भर |
| store-then-process संस्करण उपभोग को प्रोसेसिंग से अलग करता है | संस्करण बनाने और निगरानी करने के लिए एक दूसरा प्रोसेसिंग loop जोड़ता है |

केंद्रीय तनाव सामान्यता और पहुँच के बीच है। inbox किसी भी handler को सुरक्षित बनाता है, आपसे उसे idempotent ऑपरेशनों के चारों ओर फिर से डिज़ाइन करवाए बिना, लेकिन केवल उन प्रभावों के लिए जो उसका डेटाबेस ट्रांज़ैक्शन साझा करते हैं। उस सीमा के बाहर कुछ भी, एक email या एक भुगतान प्रदाता पर एक कॉल, संदेश के दो बार आने पर फिर भी दो बार चलता है। स्थानीय स्टेट के लिए inbox उपयोग करें और हर बाहरी चीज़ के लिए उसे idempotency keys या एक outbox के साथ जोड़ें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उपभोक्ता और संदेश ID से key करें।** एक सर्विस में दो handlers को हर एक को एक ही इवेंट प्रोसेस करने की ज़रूरत हो सकती है। एक संयुक्त key (`consumer, message_id`) उन्हें स्वतंत्र रखती है।
- **producer की ID उपयोग करें, broker की नहीं।** broker डिलीवरी tags या offsets पुनःडिलीवरी या पुनःप्रकाशन पर बदल सकते हैं। एक संदेश header में ढोई outbox row ID स्थिर है।
- **अवधारण सोच-समझकर चुनें।** inbox rows को कम से कम सबसे लंबे संभावित पुनःडिलीवरी विलंब तक रखें, एक रखे गए log से replays सहित। दिनों से सप्ताह आम है; `received_at` से batches में हटाएँ।
- **ज़हरीले संदेशों पर नज़र रखें।** हमेशा throw करने वाला एक handler हर बार inbox row roll back करता है, इसलिए संदेश हमेशा के लिए फिर से डिलीवर होता है। प्रयासों को एक अलग table में गिनें या broker की अधिकतम डिलीवरी गिनती और एक dead letter गंतव्य पर निर्भर रहें।
- **अलगाव का ध्यान रखें।** अद्वितीय constraint किसी भी अलगाव स्तर पर समवर्ती दोहराव को सुरक्षित बनाता है; दोहराव हटाने के लिए आपको serializable ट्रांज़ैक्शनों की ज़रूरत नहीं।
- **क्रम एक अलग चिंता है।** inbox दोहराव रोकता है, पुनर्क्रमण नहीं। अगर क्रम मायने रखता है, तो इकाई key से विभाजित करें या एक प्रति-इकाई वर्ज़न रखें और बासी संदेश अस्वीकार करें।
- **पड़ोसियों से अलग करें।** [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) सामान्य enterprise integration पैटर्न है; inbox उसे बनाने का एक विशिष्ट, ट्रांज़ैक्शनल तरीक़ा है। एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) एक synchronous API request पर एक client द्वारा दी जाती है, जबकि inbox asynchronous संदेशों का दोहराव हटाता है। [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/) producer-पक्ष दर्पण छवि है, और दोनों आमतौर पर एक साथ तैनात होते हैं।

## ज्ञात उपयोग

- एनसर्विसबस की Outbox सुविधा आने वाली संदेश IDs को handler के डेटाबेस में संग्रहीत करती है और पहले से प्रोसेस हुए संदेशों को छोड़ती है, बाहर जाने वाले संदेश संग्रहीत करने के साथ।
- मासट्रांज़िट का Entity Framework Core के लिए transactional outbox एक inbox state table शामिल करता है जो उपभोक्ता-पक्ष दोहराव हटाने के लिए उपयोग होती है।
- इवेंचुएट Tram, Chris Richardson द्वारा, idempotent उपभोक्ता लागू करने के लिए प्रोसेस हुई संदेश IDs एक table में रिकॉर्ड करता है।
- एज़्योर Service Bus एक कॉन्फ़िगर योग्य समय window के भीतर broker-पक्ष दोहराव पहचान देता है, एक पूरक तंत्र जो कुछ लेकिन सभी दोहराव नहीं हटाता।

## संबंधित पैटर्न

- [ट्रांज़ैक्शनल आउटबॉक्स](../ट्रांज़ैक्शनल-आउटबॉक्स/): producer-पक्ष समकक्ष; दोनों एक साथ शुरू से अंत तक प्रभावी-रूप-से-एक-बार प्रोसेसिंग देते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): वह सामान्य पैटर्न जिसे inbox लागू करता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): synchronous requests और बाहरी कॉलों के लिए दोहराव हटाना।
- [सागा](../सागा/): saga भागीदारों को दोहराए commands और क्षतिपूर्तियाँ सहनी होंगी।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ संदेश जाते हैं जब प्रोसेसिंग बार-बार विफल होती है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): बढ़ाए गए उपभोक्ता जो एक ही फिर से डिलीवर हुआ संदेश समवर्ती रूप से प्राप्त कर सकते हैं।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): कम-से-कम-एक-बार broker गारंटी जो inbox को आवश्यक बनाती है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3, “Interprocess communication in a microservice architecture”। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Idempotent Consumer”, microservices.io। <https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Chris Richardson, “Pattern: Transactional outbox”, microservices.io। <https://microservices.io/patterns/data/transactional-outbox.html>
- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, “Idempotent Receiver”। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/IdempotentReceiver.html>
- Particular Software, NServiceBus दस्तावेज़ीकरण, “Outbox”। <https://docs.particular.net/nservicebus/outbox/>
- Microsoft, “Duplicate detection”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/duplicate-detection>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, अध्याय 11, “Stream Processing”।
- Pat Helland, “Life beyond Distributed Transactions: an Apostate's Opinion”, Conference on Innovative Data Systems Research (CIDR), 2007।
