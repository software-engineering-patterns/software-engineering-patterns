---
title: मैसेज चैनल
slug: मैसेज-चैनल
category: enterprise-integration
kind: pattern
summary: एक भेजने वाले एप्लिकेशन को messaging सिस्टम में एक नामित, तार्किक पाइप के ज़रिए प्राप्त करने वाले एप्लिकेशन से जोड़ें, ताकि भेजने वाले एक प्राप्तकर्ता के बजाय एक चैनल को संबोधित करें।
aliases:
  - मैसेज चैनल
  - संदेश चैनल
  - चैनल
  - कतार
  - Message Channel
  - Channel
  - Queue
  - Topic
tags:
  - messaging
  - eip
  - channels
  - asynchronous
related:
  - मैसेजिंग
  - मैसेज
  - पॉइंट-टू-पॉइंट-चैनल
  - पब्लिश-सब्सक्राइब-चैनल
  - डेटाटाइप-चैनल
  - डेड-लेटर-चैनल
  - अमान्य-मैसेज-चैनल
  - मैसेज-एंडपॉइंट
---
# मैसेज चैनल

## सारांश

एक message channel एक messaging सिस्टम के अंदर एक नामित, तार्किक पता है। एक भेजने वाला एक चैनल पर एक संदेश लिखता है; एक प्राप्तकर्ता एक चैनल से संदेश पढ़ता है; किसी को भी यह जानने की ज़रूरत नहीं कि दूसरी तरफ़ कौन है। एक सिस्टम में चैनलों का समूह, उनके नामों, अर्थों, और हर एक द्वारा ढोए जाने वाले डेटा के प्रकार के साथ, उन्हें उपयोग करने वाले एप्लिकेशन के बीच वास्तविक इंटरफ़ेस है।

## अन्य नाम

चैनल (Channel)। प्रोडक्ट अपने नाम उपयोग करते हैं: एक-से-एक डिलीवरी के लिए एक *queue* और एक-से-कई डिलीवरी के लिए एक *topic* (या एक exchange, या एक subject)। Kafka अपने चैनलों को topics कहता है, पैमाने के लिए विभाजित।

## उद्देश्य

भेजने वालों और प्राप्तकर्ताओं को एक साझा, स्थिर पता दें जिससे संदेश बहते हैं, ताकि एप्लिकेशन इस पर सहमत हों कि डेटा का आदान-प्रदान *कहाँ* करना है, एक-दूसरे की पहचान, स्थान, या संख्या के बारे में कुछ जाने बिना।

## समस्या

एक ऑनलाइन स्टोर [मैसेजिंग](../मैसेजिंग/) अपनाता है और छोटे से शुरू करता है: `orders` नाम की एक queue। ऑर्डर सर्विस हर ऑर्डर-संबंधी संदेश उसमें डालती है: नए ऑर्डर, रद्दीकरण, पता बदलाव, और refunds, हर एक एक `type` फ़ील्ड के साथ। गोदाम सर्विस `orders` से उपभोग करती है और नए ऑर्डर और रद्दीकरण संभालती है।

फिर बिलिंग टीम को भी refunds और नए ऑर्डर चाहिए, इसलिए वे भी `orders` से उपभोग करते हैं। एक घंटे के भीतर, दोनों टीमें लापता संदेशों की रिपोर्ट करती हैं। वे लापता नहीं: एक queue हर संदेश को ठीक एक उपभोक्ता तक पहुँचाती है, इसलिए गोदाम और बिलिंग सर्विस एक ही संदेशों के लिए प्रतिस्पर्धा कर रही हैं, और हर एक उनमें से लगभग आधे देखती है। बिलिंग आधे ऑर्डर का इनवॉइस बनाती है; गोदाम उनमें से आधे ship करता है।

टीम बिलिंग से जो वह प्राप्त करती है उसे फिर से प्रकाशित करवाकर इसे ठीक करती है, जो एक loop बनाता है। कोई सुझाव देता है कि उपभोक्ताओं को जो नहीं चाहिए उसे “झाँककर वापस रख” देना चाहिए। इस बीच गोदाम कोड में `type` पर एक बढ़ता `switch` है, और हर नया संदेश टाइप, यहाँ तक कि केवल बिलिंग के लिए वाला भी, पहले गोदाम में deploy होना चाहिए ताकि वह एक अज्ञात टाइप पर crash न हो।

मूल ग़लती “चैनल” को एक कार्यान्वयन विवरण मानना है। कौन से चैनल मौजूद हैं, क्या हर एक एक प्राप्तकर्ता को या सबको पहुँचाता है, और हर एक क्या ढोता है, ये डिज़ाइन निर्णय हैं, और यहाँ किसी ने उन्हें नहीं लिया।

## संदर्भ और प्रभावी कारक

- **भेजने वालों को प्राप्तकर्ताओं को नहीं जानना चाहिए।** एक नया प्राप्तकर्ता जोड़ने के लिए भेजने वाले को बदलना नहीं पड़ना चाहिए।
- **डिलीवरी अर्थ भिन्न हैं।** कुछ संदेश कई कर्मियों में से एक द्वारा एक बार किया जाने वाला काम हैं; दूसरे ऐसी ख़बर हैं जिसे हर इच्छुक पक्ष को देखना चाहिए।
- **प्राप्तकर्ताओं को जानना है कि उन्हें क्या मिल रहा है।** कई असंबंधित टाइप ढोने वाला एक चैनल हर प्राप्तकर्ता को उन सबको समझने के लिए मजबूर करता है।
- **चैनल मुफ़्त नहीं।** हर एक बनाने, सुरक्षित करने, निगरानी करने, और अंततः सेवानिवृत्त करने को कॉन्फ़िगरेशन है। हज़ारों तदर्थ चैनल एक ओवरलोडेड चैनल जितने ही प्रबंधित करने में कठिन हैं।
- **चैनल लंबे समय तक चलने वाले contracts हैं।** एक का नाम बदलने का मतलब हर भेजने वाले और प्राप्तकर्ता का समन्वय करना है।
- **अमान्य और न पहुँचाए जा सकने वाले संदेशों को जाने के लिए कहीं चाहिए**, वरना वे रोकते हैं या ग़ायब हो जाते हैं।

## समाधान

एप्लिकेशन को स्पष्ट रूप से डिज़ाइन किए चैनलों के ज़रिए जोड़ें। हर चैनल का एक नाम, एक डिलीवरी अर्थ, और उन संदेशों के लिए एक contract है जिन्हें वह ढोता है। एक भेजने वाला नाम से एक चैनल पर लिखता है; messaging सिस्टम संदेश को वहाँ रखता है; प्राप्तकर्ता नाम से चैनल से पढ़ते हैं। चैनल दोनों पक्षों को पहचान में (भेजने वाला नहीं जानता कौन पढ़ता है), संख्या में (एक प्राप्तकर्ता या सौ), और समय में (प्राप्तकर्ता बाद में पढ़ सकता है) अलग करता है।

चैनल दो मूल प्रकार में आते हैं:

- **[पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/)**: हर संदेश ठीक एक प्राप्तकर्ता द्वारा उपभोग होता है, तब भी जब कई प्राप्तकर्ता सुनते हैं। इसे कमांड और कार्य आइटम के लिए उपयोग करें। एक point-to-point चैनल पर कई प्राप्तकर्ता [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में काम करते हैं।
- **[पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/)**: हर संदेश हर सदस्य को पहुँचाया जाता है। इसे उन इवेंट के लिए उपयोग करें जिनकी कई एप्लिकेशन परवाह करते हैं।

अच्छा चैनल डिज़ाइन *Enterprise Integration Patterns* कैटलॉग से लिए कुछ नियमों का पालन करता है:

- **प्रति चैनल एक डेटा टाइप**, [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) पैटर्न, ताकि प्राप्तकर्ता जानें कि उन्हें कहाँ से क्या मिलेगा।
- **विफलताओं के लिए अलग चैनल**: उन संदेशों के लिए एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) जिन्हें एक प्राप्तकर्ता समझ नहीं सकता, और उन संदेशों के लिए एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) जिन्हें messaging सिस्टम पहुँचा नहीं सकता।
- **चैनलों का नाम डेटा के लिए रखें, उपभोक्ता के लिए नहीं**: `sales.order-placed` एक तीसरे सदस्य के आने से बच जाता है; `warehouse-feed` नहीं।

प्रतिभागी हैं:

- **चैनल**: डिलीवरी अर्थ और एक अपेक्षित संदेश टाइप वाला एक नामित, तार्किक पता।
- **भेजने वाला**: एक भेजने वाले endpoint के ज़रिए एक चैनल पर संदेश लिखता है।
- **प्राप्तकर्ता**: एक प्राप्त करने वाले endpoint के ज़रिए एक चैनल से संदेश पढ़ता है।
- **Messaging सिस्टम**: चैनल बनाता है, उनमें संदेश संग्रहीत करता है, और उनके अर्थ लागू करता है।

एक चैनल एक *तार्किक* अवधारणा है। RabbitMQ में एक point-to-point चैनल आमतौर पर एक टिकाऊ queue है और एक publish-subscribe चैनल प्रति सदस्य एक queue वाला एक fanout या topic exchange है; Kafka में दोनों topics हैं, और अंतर इससे आता है कि क्या प्राप्तकर्ता एक consumer group साझा करते हैं। एप्लिकेशन कोड को तार्किक चैनल व्यक्त करना चाहिए और एक adapter को उसे प्रोडक्ट से मैप करने देना चाहिए।

## संरचना

```mermaid
flowchart LR
    O[Order service] -- ShipOrder --> P2P[["warehouse.ship-order (point-to-point)"]]
    P2P --> W1[Warehouse worker 1]
    P2P -. or .-> W2[Warehouse worker 2]
    O -- OrderPlaced --> PS[["sales.order-placed (publish-subscribe)"]]
    PS --> B[Billing]
    PS --> L[Loyalty]
    PS --> A[Analytics]
    P2P -. rejected .-> DL[["dead-letter"]]
```

ऑर्डर सर्विस अब अलग अर्थ वाले दो चैनलों पर भेजती है। एक `ShipOrder` कमांड एक point-to-point चैनल पर जाती है, जहाँ ठीक एक गोदाम कर्मी उसे उठाता है। एक `OrderPlaced` इवेंट एक publish-subscribe चैनल पर जाता है, और बिलिंग, loyalty, और एनालिटिक्स हर एक अपनी कॉपी प्राप्त करते हैं। जो संदेश संसाधित नहीं हो सकते वे loop करने या ग़ायब होने के बजाय एक dead-letter चैनल पर जाते हैं। एक चौथा सदस्य जोड़ने का मतलब एक नई सदस्यता बनाना है, ऑर्डर सर्विस में बिना किसी बदलाव के।

## उदाहरण

एप्लिकेशन अपने चैनलों को एक बार, कोड में, उनके नामों, अर्थों, और संदेश parsers के साथ वर्णित करता है। एक adapter `amqplib` क्लाइंट उपयोग करते हुए उन तार्किक परिभाषाओं को RabbitMQ पर मैप करता है; एक और adapter वही परिभाषाएँ Kafka या एक cloud सर्विस पर मैप कर सकता है।

```typescript
// channels.ts: the catalog of channels, shared by senders and receivers
export type ChannelKind = "point-to-point" | "publish-subscribe";

export interface ChannelDefinition<T> {
  name: string;
  kind: ChannelKind;
  parse: (raw: unknown) => T; // throws when the message does not match the channel's type
}

export const defineChannel = <T>(name: string, kind: ChannelKind, parse: (raw: unknown) => T): ChannelDefinition<T> =>
  ({ name, kind, parse });

export interface ShipOrder { orderId: string; lines: { sku: string; quantity: number }[] }
export interface OrderPlaced { orderId: string; customerId: string; totalCents: number; placedAt: string }

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

export const Channels = {
  shipOrder: defineChannel<ShipOrder>("warehouse.ship-order", "point-to-point", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || !Array.isArray(raw.lines)) {
      throw new TypeError("not a ShipOrder");
    }
    return raw as unknown as ShipOrder;
  }),
  orderPlaced: defineChannel<OrderPlaced>("sales.order-placed", "publish-subscribe", (raw) => {
    if (!isRecord(raw) || typeof raw.orderId !== "string" || typeof raw.totalCents !== "number") {
      throw new TypeError("not an OrderPlaced");
    }
    return raw as unknown as OrderPlaced;
  }),
} as const;
```

RabbitMQ adapter हर तार्किक चैनल को सही broker ऑब्जेक्ट में बदलता है और हर जगह वही स्वीकृति और dead-letter नियम लागू करता है:

```typescript
import amqp, { type ConfirmChannel, type ConsumeMessage } from "amqplib";
import type { ChannelDefinition } from "./channels.js";

const DEAD_LETTER = "dead-letter";

export class RabbitChannels {
  private constructor(private readonly broker: ConfirmChannel) {}

  static async connect(url: string): Promise<RabbitChannels> {
    const connection = await amqp.connect(url);
    const broker = await connection.createConfirmChannel();
    await broker.prefetch(20);
    await broker.assertExchange(DEAD_LETTER, "fanout", { durable: true });
    await broker.assertQueue(DEAD_LETTER, { durable: true });
    await broker.bindQueue(DEAD_LETTER, DEAD_LETTER, "");
    return new RabbitChannels(broker);
  }

  async send<T>(channel: ChannelDefinition<T>, body: T, correlationId?: string): Promise<void> {
    await this.declare(channel);
    const content = Buffer.from(JSON.stringify(body));
    const options = { persistent: true, contentType: "application/json", messageId: crypto.randomUUID(), correlationId };
    if (channel.kind === "point-to-point") this.broker.sendToQueue(channel.name, content, options);
    else this.broker.publish(channel.name, "", content, options);
    await this.broker.waitForConfirms(); // resolve only once the broker has stored the message
  }

  async receive<T>(
    channel: ChannelDefinition<T>,
    subscriber: string,
    handler: (body: T, raw: ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    await this.declare(channel);
    let queue = channel.name;
    if (channel.kind === "publish-subscribe") {
      // Each subscriber gets its own durable queue bound to the exchange, so each sees every message.
      queue = `${channel.name}.${subscriber}`;
      await this.broker.assertQueue(queue, { durable: true, deadLetterExchange: DEAD_LETTER });
      await this.broker.bindQueue(queue, channel.name, "");
    }

    await this.broker.consume(queue, async (message) => {
      if (!message) return; // the broker canceled this consumer
      let body: T;
      try {
        body = channel.parse(JSON.parse(message.content.toString("utf8")));
      } catch {
        this.broker.nack(message, false, false); // wrong type for this channel: dead-letter, never requeue
        return;
      }
      try {
        await handler(body, message);
        this.broker.ack(message);
      } catch {
        this.broker.nack(message, false, !message.fields.redelivered); // retry once, then dead-letter
      }
    });
  }

  private async declare<T>(channel: ChannelDefinition<T>): Promise<void> {
    if (channel.kind === "point-to-point") {
      await this.broker.assertQueue(channel.name, { durable: true, deadLetterExchange: DEAD_LETTER });
    } else {
      await this.broker.assertExchange(channel.name, "fanout", { durable: true });
    }
  }
}
```

भेजने वाले और प्राप्तकर्ता अब चैनलों के संदर्भ में बात करते हैं, और अर्थ परिभाषा से आते हैं:

```typescript
import { Channels } from "./channels.js";

const channels = await RabbitChannels.connect(process.env.AMQP_URL ?? "amqp://localhost");

// Order service: one command for the warehouse, one event for whoever cares.
await channels.send(Channels.shipOrder, { orderId: "8812", lines: [{ sku: "KETTLE-1", quantity: 2 }] });
await channels.send(Channels.orderPlaced, {
  orderId: "8812", customerId: "c-1042", totalCents: 8_998, placedAt: new Date().toISOString(),
});

// Billing and loyalty each receive every OrderPlaced; warehouse workers share ShipOrder.
await channels.receive(Channels.orderPlaced, "billing", async (order) => console.info(`invoice ${order.orderId}`));
await channels.receive(Channels.orderPlaced, "loyalty", async (order) => console.info(`points for ${order.customerId}`));
await channels.receive(Channels.shipOrder, "warehouse", async (cmd) => console.info(`pick ${cmd.orderId}`));
```

ध्यान दें कि हर handler में `body` का टाइप चैनल परिभाषा से आता है: भेजने वाले पक्ष पर compiler द्वारा और प्राप्त करने वाले पक्ष पर parser द्वारा लागू एक Datatype Channel। यह भी ध्यान दें कि बिलिंग और loyalty अब प्रतिस्पर्धा नहीं करते, क्योंकि publish-subscribe चैनल हर सदस्य को अपनी queue देता है।

## कब उपयोग करें

- कभी भी जब एप्लिकेशन [मैसेजिंग](../मैसेजिंग/) के ज़रिए संवाद करते हैं: हर संदेश किसी चैनल पर यात्रा करता है, इसलिए प्रश्न केवल यह है कि क्या आप चैनलों को जानबूझकर डिज़ाइन करते हैं।
- आपको भेजने वालों को बदले बिना प्राप्तकर्ता जोड़ने हैं, उदाहरण के लिए ऑर्डर इवेंट के नए उपभोक्ता।
- काम को परस्पर बदलने योग्य कर्मियों के एक पूल में बाँटना है (point-to-point)।
- कई एप्लिकेशन को एक ही तथ्य पर प्रतिक्रिया देनी है (publish-subscribe)।
- आप ट्रैफ़िक को टाइप, प्राथमिकता, या tenant के अनुसार अलग करना चाहते हैं ताकि एक प्रवाह दूसरे को भूखा या भ्रष्ट न कर सके।

## कब उपयोग न करें

- एक प्राप्तकर्ता को सामग्री के आधार पर एक व्यस्त चैनल से संदेशों का एक उपसमूह चुनना है। लगभग समान चैनलों को हाथ से गुणा करने के बजाय एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) या एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) के साथ routing पर विचार करें।
- आप प्रति प्राप्त करने वाले इंस्टेंस या प्रति अनुरोध एक चैनल बनाने को ललचा रहे हैं। हज़ारों अल्पकालिक चैनलों के बजाय उत्तरों के लिए एक [रिटर्न एड्रेस](../रिटर्न-एड्रेस/) और correlation उपयोग करें, जब तक broker उसके लिए डिज़ाइन न हो।
- दो घटक एक ही प्रक्रिया और एक ही deployment में रहते हैं। एक इन-प्रोसेस queue या एक सीधी कॉल एक broker चैनल से सरल है।
- चैनल “लचीलेपन के लिए” कई असंबंधित टाइप ढोएगा। वह ओवरलोडेड `orders` queue को फिर से बनाता है; टाइप के अनुसार बाँटें।
- अंतःक्रिया को एक तत्काल synchronous उत्तर चाहिए और दोनों पक्ष हमेशा उपलब्ध हैं। [रिमोट प्रोसीजर इनवोकेशन](../रिमोट-प्रोसीजर-इनवोकेशन/) बेहतर फ़िट हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले और प्राप्तकर्ता पहचान, संख्या, और समय में अलग हैं | चैनल लंबे समय तक चलने वाले contracts हैं जिनका नाम बदलना कठिन है |
| डिलीवरी अर्थ (एक या सब) स्पष्ट हैं | बहुत सारे चैनल एक परिचालन और शासन बोझ बन जाते हैं |
| टाइप्ड चैनल प्राप्तकर्ताओं को सरल और सुरक्षित बनाते हैं | बहुत कम चैनल routing और टाइप जाँचों को हर प्राप्तकर्ता में धकेलते हैं |
| भेजने वालों को छुए बिना नए प्राप्तकर्ता जोड़े जा सकते हैं | प्रोडक्ट अंतर (queues, exchanges, topics, partitions) abstract न किए जाएँ तो लीक होते हैं |
| विफलताओं का एक परिभाषित गंतव्य है | चैनल topology कोड में अदृश्य है जब तक आप एक कैटलॉग न रखें |

केंद्रीय तनाव कम चैनलों और कई के बीच है। कम, सामान्य-उद्देश्य चैनल स्थापित करने में आसान हैं और हर प्राप्तकर्ता से छँटाई और फ़िल्टर करवाते हैं। कई विशिष्ट चैनल प्राप्तकर्ताओं को सरल बनाते हैं और चैनल प्रबंधन को वास्तविक काम में बदलते हैं। Hohpe और Woolf देखते हैं कि चैनल आमतौर पर गतिशील रूप से बनाए जाने के बजाय डिज़ाइन समय पर तय होते हैं, जो सही डिफ़ॉल्ट है: चैनलों के समूह को एक API मानें, उसे ऊपर के `Channels` ऑब्जेक्ट जैसे एक कैटलॉग में रखें, और उसमें बदलावों की समीक्षा वैसे करें जैसे आप एक API बदलाव की करेंगे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक चैनल कैटलॉग रखें।** हर चैनल को उसके स्वामी, अर्थ, संदेश टाइप, और उपभोक्ताओं के साथ सूचीबद्ध करें। जहाँ संभव हो उससे broker कॉन्फ़िगरेशन जनरेट करें।
- **एक नामकरण परिपाटी उपयोग करें।** `<owning-domain>.<message-name>` (`sales.order-placed`, `warehouse.ship-order`) जैसा कुछ पाठकों को बताता है कि चैनल का स्वामी कौन है और उससे क्या बहता है।
- **idempotent रूप से घोषित करें।** एक queue या exchange assert करना जो पहले से समान सेटिंग्स के साथ मौजूद है RabbitMQ में सुरक्षित है; बेमेल सेटिंग्स विफल होती हैं, जो कॉन्फ़िगरेशन बहाव को जल्दी पकड़ता है।
- **अमान्य को न पहुँचाए जा सकने से अलग करें।** एक विकृत संदेश एक invalid message चैनल पर आता है; एक सही बना संदेश जो लगातार विफल होता है एक dead-letter चैनल पर आता है। कई टीमें उन्हें मिलाती हैं; अगर आप करें तो कारण एक header में रखें।
- **क्रम का ध्यान रखें।** competing consumers वाला एक point-to-point चैनल प्रसंस्करण क्रम संरक्षित नहीं करता। अगर क्रम मायने रखता है, तो key के अनुसार विभाजित करें या प्रति key एक अकेला उपभोक्ता उपयोग करें।
- **प्रति चैनल सुरक्षित करें।** हर एप्लिकेशन को केवल उन चैनलों पर भेजने या प्राप्त करने के अधिकार दें जिन्हें वह उपयोग करता है।
- **प्रति चैनल निगरानी करें।** प्रति चैनल गहराई, सबसे पुराने संदेश की आयु, और उपभोक्ता गिनती मूल स्वास्थ्य metrics हैं।

## ज्ञात उपयोग

- RabbitMQ चैनलों को AMQP 0-9-1 मॉडल के तहत queues और exchanges (direct, fanout, topic, और headers) के रूप में लागू करता है।
- Java Message Service API point-to-point और publish-subscribe चैनलों के लिए `Queue` और `Topic` गंतव्य परिभाषित करती है।
- Apache Kafka topics publish-subscribe चैनलों के रूप में काम करते हैं, और consumer groups हर समूह के भीतर एक topic को एक point-to-point चैनल की तरह व्यवहार करवाते हैं।
- Amazon SQS queues और SNS topics, और subscriptions वाले Azure Service Bus queues और topics, सीधे दो चैनल प्रकारों से मैप होते हैं।

## संबंधित पैटर्न

- [मैसेजिंग](../मैसेजिंग/): वह एकीकरण शैली जिसे चैनल संभव बनाते हैं।
- [मैसेज](../मैसेज/): जो एक चैनल से यात्रा करता है।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/): एक चैनल जो हर संदेश एक प्राप्तकर्ता को पहुँचाता है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): एक चैनल जो हर संदेश हर सदस्य को पहुँचाता है।
- [डेटाटाइप चैनल](../डेटाटाइप-चैनल/): प्रति चैनल एक संदेश टाइप, ताकि प्राप्तकर्ता जानें कि क्या अपेक्षा करें।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ messaging सिस्टम उन संदेशों को रखता है जिन्हें वह पहुँचा नहीं सकता।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ प्राप्तकर्ता उन संदेशों को रखते हैं जिन्हें वे समझ नहीं सकते।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): वह एप्लिकेशन कोड जो एक चैनल से जुड़ता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message Channel”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageChannel.html>
- Gregor Hohpe और Bobby Woolf, “Introduction to Messaging Channels”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingChannelsIntro.html>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained”। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- RabbitMQ दस्तावेज़ीकरण, “Queues”। <https://www.rabbitmq.com/docs/queues>
- amqplib दस्तावेज़ीकरण, “Channel API reference”। <https://amqp-node.github.io/amqplib/channel_api.html>
- Apache Kafka दस्तावेज़ीकरण। <https://kafka.apache.org/documentation/>
- Microsoft, “Publisher-Subscriber pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, “Message queue”। <https://en.wikipedia.org/wiki/Message_queue>
