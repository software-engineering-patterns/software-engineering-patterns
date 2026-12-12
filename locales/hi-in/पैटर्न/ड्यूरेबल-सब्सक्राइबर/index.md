---
title: ड्यूरेबल सब्सक्राइबर
slug: ड्यूरेबल-सब्सक्राइबर
category: enterprise-integration
kind: pattern
summary: एक सदस्यता जिसे messaging सिस्टम सदस्य के डिस्कनेक्ट रहते जीवित रखता है, प्रकाशित संदेश सहेजते हुए और फिर से जुड़ने पर उन्हें पहुँचाते हुए।
aliases:
  - ड्यूरेबल सब्सक्राइबर
  - टिकाऊ सदस्य
  - Durable Subscriber
  - Durable Subscription
  - Persistent Session
tags:
  - messaging
  - publish-subscribe
  - reliability
  - integration
  - eip
related:
  - पब्लिश-सब्सक्राइब-चैनल
  - गारंटीड-डिलीवरी
  - मैसेज-एक्सपायरेशन
  - पॉइंट-टू-पॉइंट-चैनल
  - इवेंट-ड्रिवन-कंज़्यूमर
  - आइडेम्पोटेंट-रिसीवर
  - डेड-लेटर-चैनल
  - इवेंट-सोर्सिंग
---
# ड्यूरेबल सब्सक्राइबर

## सारांश

एक durable subscriber एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) का एक सदस्य है जिसकी सदस्यता उसके कनेक्शन से अधिक जीवित रहती है। जब सदस्य ऑफ़लाइन है, एक deployment, एक crash, या एक नेटवर्क विभाजन के लिए, तो messaging सिस्टम उसकी ओर से चैनल पर प्रकाशित संदेश संग्रहीत करता रहता है। जब सदस्य फिर से जुड़ता है, तो उसे वह सब कुछ मिलता है जो छूटा, क्रम में, जैसे वह कभी गया ही न हो।

## अन्य नाम

टिकाऊ सदस्यता (Durable Subscription)। [MQTT](https://en.wikipedia.org/wiki/MQTT) समकक्ष को एक persistent session कहता है। Apache Kafka जैसे log-आधारित brokers में, commit किए offsets वाला एक consumer group वही भूमिका निभाता है।

## उद्देश्य

एक सदस्य को उसके जुड़े न रहते प्रकाशित संदेश चूकने से रोकें, messaging सिस्टम से सदस्य के लौटने तक सदस्यता के लिए उन संदेशों को रखवाकर।

## समस्या

एक ऑनलाइन catalog जब भी एक व्यापारी कोई क़ीमत बदलता है तो एक `PriceChanged` इवेंट प्रकाशित करता है। कई सर्विस सदस्यता लेती हैं: search indexer search index में क़ीमतें अपडेट करता है, storefront cache उत्पाद पृष्ठों को अमान्य करता है, और एक live संचालन dashboard हाल के बदलावों का एक ticker दिखाता है।

एक मंगलवार सुबह search indexer फिर से deploy किया गया। deployment ने चार मिनट लिए, जिसके दौरान व्यापारियों ने 2,300 क़ीमतें बदलीं। सदस्यता एक सादी, कनेक्शन-सीमित थी: जब indexer डिस्कनेक्ट हुआ, तो broker भूल गया कि वह मौजूद था, और 2,300 इवेंट cache और dashboard को पहुँचाए गए लेकिन indexer की ओर से किसी को नहीं। अगले सप्ताह तक, जब तक एक रात्रिकालीन पूर्ण reindex ने बराबरी नहीं की, छूट वाले उत्पाद खोजने वाले ग्राहकों ने पुरानी क़ीमतें देखीं, और कुछ ने आइटम को उत्पाद पृष्ठ की तुलना में search में सस्ता देखा।

broker के पास संदेश थे; publish-subscribe अर्थ बस कहता है “वर्तमान सदस्यों को पहुँचाओ”, और चार मिनट तक indexer एक नहीं था। दूसरी ओर, dashboard को वास्तव में छूटे इवेंट की परवाह नहीं थी: चार-मिनट-पुराने क़ीमत बदलावों का एक ticker बेकार है।

## संदर्भ और प्रभावी कारक

- **सदस्य ऑफ़लाइन होते हैं।** deployments, crashes, scaling इवेंट, और नेटवर्क समस्याएँ सभी एक सदस्य को थोड़ी देर अनुपस्थित करते हैं।
- **कुछ सदस्यों को हर संदेश चाहिए।** indexers, read models, ऑडिट trails, और integrations को सही रहने के लिए पूरी stream देखनी होगी।
- **कुछ को नहीं।** live dashboards और caches अंतराल सह सकते हैं, और उन्हें पुराने संदेश फिर से चलाना बर्बादी है।
- **भंडारण सीमित है।** अगर एक durable subscriber कभी नहीं लौटता, तो broker उसके लिए संदेश जमा करता रहता है।
- **निर्माताओं को परवाह नहीं करनी चाहिए।** catalog को एक बार प्रकाशित करना चाहिए, यह ट्रैक किए बिना कि कौन से सदस्य चालू हैं।
- **फिर से चलाना झटके बनाता है।** एक घंटे बाद फिर से जुड़ने वाला सदस्य एक साथ एक घंटे के backlog का सामना करता है।

## समाधान

सदस्यता को स्वयं messaging सिस्टम में एक टिकाऊ object बनाएँ, एक कनेक्शन के बजाय एक स्थिर नाम से पहचाना। जब सदस्य जुड़ता है, तो वह अपनी नामित सदस्यता से जुड़ता है। जब वह डिस्कनेक्ट होता है, तो सदस्यता बनी रहती है, और broker उससे मेल खाने वाला हर संदेश संग्रहीत करता रहता है। जब सदस्य उसी नाम से फिर से जुड़ता है, तो broker संग्रहीत संदेश पहुँचाता है, फिर live वाले।

Hohpe और Woolf इसे इस तरह कहते हैं: पैटर्न “the messaging system save messages published while the subscriber is disconnected” करवाता है। वे यह भी ज़ोर देते हैं कि सदस्य के जुड़े रहते टिकाऊपन कुछ नहीं बदलता; अंतर पूरी तरह इसमें है कि अंतराल के दौरान broker कैसे व्यवहार करता है।

इसे [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) से अलग करने में सावधान रहें। guaranteed delivery संदेशों को डिस्क पर स्थायी करता है ताकि एक broker crash उन्हें न खोए। एक durable subscription एक सदस्यता को जीवित रखती है ताकि एक सदस्य की अनुपस्थिति उन्हें न खोए। आपको आमतौर पर दोनों चाहिए: सब कुछ memory में रखने वाले broker पर एक durable subscription एक सदस्य restart से बचती है लेकिन एक broker restart से नहीं।

अंदर से, कई brokers एक durable subscription को प्रति सदस्यता एक छिपी queue के रूप में लागू करते हैं: topic हर संदेश को हर सदस्यता की queue में कॉपी करता है, और हर सदस्य अपनी queue का एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) की तरह उपभोग करता है। log-आधारित brokers इसके बजाय एक साझा log रखते हैं और प्रति सदस्यता एक स्थिति (offset) संग्रहीत करते हैं, इसलिए “टिकाऊ” का मतलब है “याद रखता है कि आप कहाँ थे” और retention प्रति सदस्य के बजाय समय या आकार से सीमित है।

प्रतिभागी हैं:

- **प्रकाशक**: topic पर प्रकाशित करता है, इससे अनजान कि कौन जुड़ा है।
- **Durable subscription**: broker में एक नामित, स्थायी entity जो संदेश जमा करती है या एक स्थिति ट्रैक करती है।
- **सदस्य**: सदस्यता के नाम के साथ जुड़ता है, उपभोग करता है, और स्वीकृति देता है।
- **Retention नीति**: सीमित करती है कि broker एक अनुपस्थित सदस्य के लिए कितना या कितनी देर संग्रहीत करता है।

## संरचना

```mermaid
sequenceDiagram
    participant P as Catalog service
    participant T as Topic
    participant S as search-indexer subscription
    participant I as Search indexer
    I->>S: attach (subscription name)
    P->>T: PriceChanged #1
    T->>S: store
    S->>I: deliver #1
    I-->>S: ack
    Note over I: indexer redeploys, disconnected
    P->>T: PriceChanged #2, #3
    T->>S: store #2, #3
    I->>S: attach again (same name)
    S->>I: deliver #2, #3
    I-->>S: ack
```

सदस्यता सदस्य के कनेक्शन से स्वतंत्र है। संदेश #2 और #3 तब प्रकाशित होते हैं जब indexer दूर है; सदस्यता उन्हें संग्रहीत करती है, और जब indexer उसी नाम के तहत फिर से जुड़ता है तो वह किसी नए संदेश से पहले उन्हें प्राप्त करता है।

## उदाहरण

यह उदाहरण `amqplib` के ज़रिए RabbitMQ उपयोग करता है। RabbitMQ में, एक durable subscription exchange से bound एक नामित, टिकाऊ queue है; एक non-durable subscription एक exclusive, सर्वर-नामित queue है जो अपने कनेक्शन के साथ ग़ायब हो जाती है। कोड दोनों दिखाता है, क्योंकि catalog को दोनों चाहिए।

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

const EXCHANGE = "catalog.price-changed";

interface PriceChanged {
  eventId: string;
  sku: string;
  priceCents: number;
  currency: string;
  changedAt: string;
}

async function declareTopic(channel: Channel): Promise<void> {
  await channel.assertExchange(EXCHANGE, "fanout", { durable: true });
}

// Durable: the queue survives disconnects and broker restarts, and is removed
// only if no consumer has used it for 7 days.
export async function durableSubscribe(
  channel: Channel,
  subscriptionName: string,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue(subscriptionName, {
    durable: true,
    exclusive: false,
    autoDelete: false,
    expires: 7 * 24 * 60 * 60 * 1000,
    maxLength: 500_000,
    deadLetterExchange: "catalog.dlx",
  });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.prefetch(50);
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

// Non-durable: the queue exists only while this connection is open.
export async function liveSubscribe(
  channel: Channel,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  await declareTopic(channel);
  const { queue } = await channel.assertQueue("", { exclusive: true, autoDelete: true });
  await channel.bindQueue(queue, EXCHANGE, "");
  await channel.consume(queue, (msg) => void handleDelivery(channel, msg, handle), { noAck: false });
}

async function handleDelivery(
  channel: Channel,
  msg: ConsumeMessage | null,
  handle: (event: PriceChanged) => Promise<void>,
): Promise<void> {
  if (msg === null) return;
  try {
    await handle(JSON.parse(msg.content.toString("utf8")) as PriceChanged);
    channel.ack(msg);
  } catch (error) {
    console.error("price-changed handling failed", error);
    channel.nack(msg, false, false); // to the dead-letter exchange
  }
}

export async function publishPriceChanged(channel: Channel, event: PriceChanged): Promise<void> {
  await declareTopic(channel);
  channel.publish(EXCHANGE, "", Buffer.from(JSON.stringify(event)), {
    persistent: true, // Guaranteed Delivery: written to disk on durable queues
    messageId: event.eventId,
    contentType: "application/json",
  });
}

// Usage in the search indexer: same name on every start, so it reattaches.
declare const searchIndex: {
  upsertPrice(sku: string, priceCents: number, asOf: string): Promise<void>;
};

const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();
await durableSubscribe(channel, "search-indexer.price-changed", (event) =>
  // Upsert guarded by changedAt, so replays and duplicates cannot regress a price.
  searchIndex.upsertPrice(event.sku, event.priceCents, event.changedAt),
);

// Usage in the dashboard: gaps are fine, so it uses a throwaway subscription.
// await liveSubscribe(channel, async (event) => ticker.push(event));
```

दोनों फ़ंक्शन के बीच का अंतर मुट्ठी भर queue विकल्प है, और यह ठीक 2,300 क़ीमत बदलाव खोने और न खोने के बीच का अंतर है। टिकाऊ queue का एक स्थिर नाम है जिसे indexer हर शुरुआत पर फिर से उपयोग करता है, broker restarts से बचती है, और उपभोक्ता के जाने पर हटाई नहीं जाती। `expires` और `maxLength` विकल्प retention नीति हैं: एक सप्ताह के लिए छोड़ी गई सदस्यता हटा दी जाती है, और एक backlog असीमित नहीं बढ़ सकता। `persistent: true` के साथ प्रकाशित करना [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) जोड़ता है, ताकि संग्रहीत संदेश एक broker restart से भी बचें।

## कब उपयोग करें

- सदस्य व्युत्पन्न स्टेट (एक search index, एक read model, एक cache जिसे सही होना चाहिए, एक data warehouse feed) बनाए रखता है जो एक इवेंट चूकने पर ग़लत हो जाता है।
- सदस्य नियमित रूप से छोटी अवधियों के लिए ऑफ़लाइन होते हैं: rolling deployments, autoscaling, रखरखाव, या रुक-रुक कर जुड़े उपकरण।
- downstream साझेदारों या integrations को हर इवेंट प्राप्त करना होगा भले ही उनका पक्ष कुछ देर अनुपलब्ध हो।
- आप एक अंतराल के बाद सोर्स से स्टेट आसानी से फिर से नहीं बना सकते, इसलिए अंतराल रोकना उन्हें ठीक करने से सस्ता है।

## कब उपयोग न करें

- सदस्य को केवल वर्तमान की परवाह है: live dashboards, उपस्थिति संकेतक, real-time tickers। उन्हें बासी इवेंट फिर से चलाना बर्बादी है। एक non-durable subscription उपयोग करें।
- सदस्य गतिशील रूप से और बड़ी संख्या में आते-जाते हैं, जैसे प्रति browser session एक। हर durable subscription भंडारण जमा करती है; छोड़ी गई एक leak बन जाती हैं।
- संदेश जल्दी मूल्य खोते हैं। टिकाऊपन के साथ [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) जोड़ें, या टिकाऊपन पूरी तरह छोड़ें।
- आपको इतिहास में किसी भी बिंदु से replay चाहिए, नए सदस्यों के लिए भी। एक रखा गया log या [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) भंडार बेहतर उपकरण है; एक durable subscription केवल अपने बनाए जाने के क्षण से संदेश सहेजती है।
- ठीक एक तार्किक उपभोक्ता है। एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर एक सादी queue सरल है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सदस्य downtime के दौरान कोई संदेश नहीं खोता | हर अनुपस्थित सदस्य के साथ broker भंडारण बढ़ता है |
| सदस्य स्वतंत्र रूप से deploy और restart कर सकते हैं | छोड़ी गई सदस्यताएँ साफ़ होने तक चुपचाप backlog जमा करती हैं |
| प्रकाशक सदस्य उपलब्धता से अनजान रहते हैं | एक लंबी रुकावट के बाद फिर से जुड़ना एक बड़ा झटका बनाता है |
| अंतराल के पार क्रम संरक्षित है | सदस्यता नाम साझा, लंबे समय तक रहने वाले पहचानकर्ता बन जाते हैं जिन्हें शासन चाहिए |
| ठीक-एक-बार प्रभावों के लिए idempotent प्रसंस्करण के साथ स्वाभाविक जोड़ी | Guaranteed Delivery के बिना टिकाऊपन broker विफलता पर फिर भी संदेश खोता है |

केंद्रीय तनाव पूर्णता और संसाधन लागत के बीच है। हर durable subscription broker का एक वादा है कि वह किसी ऐसे के लिए संदेश याद रखेगा जो शायद न लौटे। वह वादा सस्ता है जब सदस्य मिनटों में लौटते हैं और महँगा जब वे कभी नहीं लौटते। वादे को स्पष्ट करें: retention सीमाएँ सेट करें, बढ़ते backlogs पर alert करें, और सदस्यता रद्द करने को एक जानबूझकर ऑपरेशन मानें जो तब होता है जब एक उपभोक्ता सेवानिवृत्त होता है। टिकाऊपन हर सदस्यता का गुण है, topic का नहीं, इसलिए इसे प्रति सदस्य चुनें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्थिर नाम उपयोग करें।** सदस्यता पहचान हर restart पर एक जैसी होनी चाहिए, उदाहरण के लिए सर्विस नाम से व्युत्पन्न, न कि एक host नाम या एक यादृच्छिक ID से।
- **जानबूझकर सदस्यता रद्द करें।** जब एक सर्विस सेवानिवृत्त होती है, तो उसकी सदस्यता हटाएँ। वरना broker उसे तब तक भरता रहता है जब तक एक सीमा न छू जाए।
- **retention सीमित करें।** अधिकतम लंबाई, संदेश time-to-live, या निष्क्रिय समाप्ति उपयोग करें, और अगर डेटा मायने रखता है तो चुपचाप खोने के बजाय अतिप्रवाह को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर route करें।
- **प्रति सदस्यता backlog की निगरानी करें।** एक सदस्यता पर बढ़ता backlog या तो एक धीमा उपभोक्ता है या एक मृत; दोनों एक alert के हक़दार हैं।
- **बराबरी वाले झटकों की योजना बनाएँ।** prefetch और समवर्तिता सीमित करें ताकि एक लौटता सदस्य अपनी निर्भरताओं को अभिभूत किए बिना अपना backlog संसाधित करे।
- **डुप्लिकेट की अपेक्षा करें।** फिर से जुड़ने के बाद फिर से डिलीवरी आम है; handlers को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाएँ।
- **एक durable subscription को सावधानी से scale करें।** एक durable subscription साझा करने वाले कई इंस्टेंस उस पर प्रतिस्पर्धी उपभोक्ता बन जाते हैं; यही Jakarta Messaging की साझा durable subscriptions और Kafka consumer groups देते हैं।

## ज्ञात उपयोग

- जकार्ता मैसेजिंग (पहले JMS) durable subscriptions परिभाषित करता है, एक client पहचानकर्ता और सदस्यता नाम से पहचानी गईं, और JMS 2.0 से साझा durable subscriptions भी।
- एज़्योर सर्विस बस topic सदस्यताएँ वैकल्पिक निष्क्रियता पर स्वतः-हटाने के साथ टिकाऊ entities हैं।
- गूगल क्लाउड Pub/Sub सदस्यताएँ एक कॉन्फ़िगर करने योग्य अवधि के लिए अस्वीकृत संदेश रखती हैं चाहे कोई सदस्य जुड़ा हो या नहीं।
- अपाचे काफ़्का consumer groups offsets commit करते हैं, इसलिए एक restart हुआ उपभोक्ता topic की retention अवधि के भीतर वहीं से फिर शुरू होता है जहाँ उसने छोड़ा था।
- एमक्यूटीटी persistent sessions उन clients के लिए सदस्यताएँ और queued संदेश रखते हैं जो एक clean session के बिना फिर से जुड़ते हैं, जो रुक-रुक कर जुड़े उपकरणों के लिए उपयुक्त है।
- रैबिटएमक्यू exchanges से bound टिकाऊ, नामित queues के साथ यह प्रभाव हासिल करता है।

## संबंधित पैटर्न

- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): वह चैनल जिसकी सदस्यताओं को यह पैटर्न टिकाऊ बनाता है।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): broker विफलता के विरुद्ध संदेश स्थायी करता है; टिकाऊपन सदस्य अनुपस्थिति से बचाता है।
- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/): सीमित करता है कि संग्रहीत संदेश कितनी देर पहुँचाने लायक़ रहें।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): एक durable subscription अक्सर प्रति सदस्य एक निजी queue की तरह व्यवहार करती है।
- [इवेंट-ड्रिवन कंज़्यूमर](../इवेंट-ड्रिवन-कंज़्यूमर/): सामान्य तरीक़ा जिससे एक durable subscriber फिर से जुड़ने पर प्राप्त करता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से जुड़ने से बने डुप्लिकेट संभालता है।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ अतिप्रवाह और विफल संदेश जाते हैं।
- [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/): पूरा इतिहास रखता है, एक सदस्यता द्वारा संग्रहीत से परे replay सक्षम करते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Durable Subscriber”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DurableSubscription.html>
- Jakarta EE, “Jakarta Messaging” विनिर्देश। <https://jakarta.ee/specifications/messaging/>
- Microsoft, “Service Bus queues, topics, and subscriptions”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Google Cloud, “Subscription overview”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/subscription-overview>
- RabbitMQ दस्तावेज़ीकरण, “Queues”। <https://www.rabbitmq.com/docs/queues>
- RabbitMQ, “Publish/Subscribe” tutorial (JavaScript)। <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- OASIS, “MQTT Version 5.0” मानक। <https://docs.oasis-open.org/mqtt/mqtt/v5.0/mqtt-v5.0.html>
- Apache ActiveMQ Classic दस्तावेज़ीकरण, “How do durable queues and topics work”। <https://activemq.apache.org/components/classic/documentation/how-do-durable-queues-and-topics-work>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 queue-आधारित और log-आधारित brokers और consumer offsets की तुलना करता है।
- Wikipedia, “Publish-subscribe pattern”। <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
