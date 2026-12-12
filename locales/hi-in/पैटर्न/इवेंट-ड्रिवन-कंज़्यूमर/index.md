---
title: इवेंट-ड्रिवन कंज़्यूमर
slug: इवेंट-ड्रिवन-कंज़्यूमर
category: enterprise-integration
kind: pattern
summary: एक प्राप्तकर्ता जिसे messaging सिस्टम एक संदेश आते ही एक callback के ज़रिए आह्वान करता है, ताकि application को कभी पूछना न पड़े।
aliases:
  - इवेंट-ड्रिवन कंज़्यूमर
  - धकेला उपभोक्ता
  - Event-Driven Consumer
  - Asynchronous Receiver
  - Push Consumer
  - Message Listener
tags:
  - messaging
  - integration
  - eip
  - asynchronous
related:
  - पोलिंग-कंज़्यूमर
  - मैसेज-एंडपॉइंट
  - प्रतिस्पर्धी-कंज़्यूमर
  - मैसेज-डिस्पैचर
  - सर्विस-एक्टिवेटर
  - ऑब्ज़र्वर
  - बैकप्रेशर
  - आइडेम्पोटेंट-रिसीवर
---
# इवेंट-ड्रिवन कंज़्यूमर

## सारांश

एक event-driven consumer messaging सिस्टम के साथ एक callback पंजीकृत करता है और फिर एक संदेश आने तक कुछ नहीं करता। messaging client हर संदेश पहुँचने पर उसके साथ handler को कॉल करता है, इसलिए application अपना receive loop चलाए बिना तुरंत प्रतिक्रिया देता है। यह [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) का push-आधारित समकक्ष है, और अधिकांश message listener APIs की डिफ़ॉल्ट शैली।

## अन्य नाम

asynchronous प्राप्तकर्ता (Asynchronous Receiver), धकेला उपभोक्ता (Push Consumer)। जकार्ता मैसेजिंग (पहले JMS) callback को एक `MessageListener` कहता है; Spring मेज़बान घटक को एक message listener container कहता है।

## उद्देश्य

संदेशों को उपलब्ध होते ही संसाधित करें, messaging सिस्टम को एक callback के ज़रिए हर संदेश application कोड को सौंपने देकर, application के बार-बार एक माँगने के बजाय।

## समस्या

एक भुगतान प्लेटफ़ॉर्म जब भी एक कार्ड शुल्क सफल होता है तो एक “payment captured” संदेश प्रकाशित करता है। ऑर्डर सर्विस को सेकंडों के भीतर ऑर्डर को भुगतान किया चिह्नित करना और उसे गोदाम को जारी करना होगा, क्योंकि ग्राहक ऑर्डर पृष्ठ देखते हैं और गोदाम लगभग वास्तविक समय में चुनता है।

पहला कार्यान्वयन एक loop था जो एक-सेकंड timeout के साथ `receive()` कॉल करता था। यह काम करता था, लेकिन हर इंस्टेंस दिन भर उस कॉल में रुका एक thread रखता था, अधिकतर समय एक ख़ाली queue पर। जब टीम ने refunds के लिए एक दूसरी queue और chargebacks के लिए एक तीसरी जोड़ी, तो उनके पास प्रति इंस्टेंस तीन loops, timeout और shutdown लॉजिक के तीन समूह थे, और फिर भी जब भी एक संदेश एक poll के हार मानने के ठीक बाद आता तो एक सेकंड तक की अतिरिक्त latency। जो कोड वास्तव में मायने रखता था, “ऑर्डर को भुगतान किया चिह्नित करो”, ऑर्डर से असंबंधित plumbing के अंदर दबा था।

टीम जो चाहती थी वह था कहना “जब एक payment-captured संदेश आए, तो इस फ़ंक्शन को कॉल करो” और messaging client को कनेक्शन, threads, और प्रतीक्षा की चिंता करने देना।

## संदर्भ और प्रभावी कारक

- **Latency।** संदेशों को आने के क्षण संभाला जाना चाहिए, बीच में एक polling अंतराल के बिना।
- **निष्क्रिय लागत।** अधिकतर समय करने को कुछ नहीं; एक उपभोक्ता को प्रतीक्षा करते हुए एक thread या एक नेटवर्क अनुरोध नहीं जलाना चाहिए।
- **चिंताओं का अलगाव।** बिज़नेस handlers में receive loops, timeouts, और फिर से कनेक्शन लॉजिक नहीं होना चाहिए।
- **प्रवाह नियंत्रण।** एक push-आधारित सिस्टम handler के संसाधित कर सकने से तेज़ पहुँचा सकता है, इसलिए किसी चीज़ को सीमित करना होगा कि उड़ान में कितना है।
- **समवर्तिता।** callbacks उन threads (या event-loop बारियों) पर आ सकते हैं जो application ने नहीं बनाए, जो क्रम और साझा स्टेट को प्रभावित करता है।
- **त्रुटि प्रबंधन।** जब messaging सिस्टम आपको कॉल करता है, तो उसे यह भी जानना होगा कि आप सफल हुए या नहीं, ताकि विफलताओं का पुनःप्रयास या dead-letter किया जा सके।

## समाधान

messaging client को एक handler दें और उसे आपको कॉल करने दें। application एक callback के साथ एक चैनल की सदस्यता लेता है और लौटता है। client library (या client के ज़रिए broker) callback आह्वान करके हर संदेश पहुँचाती है। जब handler पूरा होता है, तो वह संदेश की स्वीकृति देता है; जब वह विफल होता है, तो उसे अस्वीकार करता है ताकि broker उसे फिर से पहुँचा सके या एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर route कर सके।

Hohpe और Woolf इसे एक ऐसे उपभोक्ता के रूप में वर्णित करते हैं “that is automatically handed messages as they're delivered on the channel.” वे यह भी नोट करते हैं कि messaging सिस्टम संदेश कैसे प्राप्त करता है यह एक कार्यान्वयन विवरण है। व्यवहार में यह मायने रखता है: कई “event-driven” listeners एक फ़्रेमवर्क-स्वामित्व वाला polling loop हैं जो आपका callback आह्वान करता है, जो application के दृष्टिकोण से फिर भी यही पैटर्न है। परिभाषित गुण नियंत्रण का उलटाव है, [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)), न कि wire protocol।

प्रतिभागी हैं:

- **चैनल**: एक queue या सदस्यता जो पहुँचाए जाने तक संदेश रखती है।
- **Messaging client या listener container**: कनेक्शन बनाए रखता है, डिलीवरी प्राप्त करता है, callbacks निर्धारित करता है, और अस्वीकृत संदेशों पर एक सीमा लागू करता है (अक्सर prefetch कहलाती है)।
- **Handler**: application callback, आदर्श रूप से एक पतला adapter जो संदेश को एक domain सर्विस पर एक कॉल में बदलता है, जो [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) पैटर्न है।
- **स्वीकृति**: broker को handler का संकेत कि संदेश संसाधित, अस्वीकृत, या पुनःप्रयास किया जाना चाहिए।

## संरचना

```mermaid
sequenceDiagram
    participant B as Broker
    participant C as Messaging client
    participant H as Handler
    participant S as Order service
    H->>C: subscribe(queue, handler, prefetch 20)
    Note over C,H: application code is idle
    B->>C: deliver(message)
    C->>H: handler(message)
    H->>S: markPaid(orderId)
    S-->>H: ok
    H->>C: ack(message)
    C->>B: ack
```

application एक बार सदस्यता लेता है और फिर निष्क्रिय है। जब broker एक संदेश पहुँचाता है, तो client handler आह्वान करता है, जो domain लॉजिक कॉल करता है और स्वीकृति देता है। prefetch सीमा broker को बताती है कि वह इस उपभोक्ता को एक साथ कितने अस्वीकृत संदेश धकेल सकता है; जब उतने उड़ान में हों, तो broker और भेजने से पहले स्वीकृतियों की प्रतीक्षा करता है।

## उदाहरण

यह ऑर्डर-सर्विस उपभोक्ता Node.js के लिए `amqplib` library के ज़रिए RabbitMQ उपयोग करता है। handler एक domain सर्विस के चारों ओर एक पतला adapter है, prefetch उड़ान में काम सीमित करता है, और shutdown ख़ाली करने से पहले नई डिलीवरी रोकता है।

```typescript
import amqp from "amqplib";
import type { Channel, ConsumeMessage } from "amqplib";

interface PaymentCaptured {
  paymentId: string;
  orderId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

interface OrderService {
  markPaid(orderId: string, paymentId: string, amountCents: number): Promise<void>;
}

class InvalidMessageError extends Error {}

function parsePaymentCaptured(msg: ConsumeMessage): PaymentCaptured {
  const body = JSON.parse(msg.content.toString("utf8")) as Partial<PaymentCaptured>;
  if (!body.paymentId || !body.orderId || typeof body.amountCents !== "number") {
    throw new InvalidMessageError("payment-captured message is missing fields");
  }
  return body as PaymentCaptured;
}

export class PaymentCapturedConsumer {
  private consumerTag?: string;
  private inFlight = 0;
  private drained?: () => void;

  constructor(
    private readonly channel: Channel,
    private readonly queue: string,
    private readonly orders: OrderService,
  ) {}

  async start(prefetch = 20): Promise<void> {
    await this.channel.assertQueue(this.queue, {
      durable: true,
      deadLetterExchange: "payments.dlx",
    });
    await this.channel.prefetch(prefetch);
    const { consumerTag } = await this.channel.consume(
      this.queue,
      (msg) => {
        if (msg === null) return; // the broker canceled this consumer
        void this.onMessage(msg);
      },
      { noAck: false },
    );
    this.consumerTag = consumerTag;
  }

  private async onMessage(msg: ConsumeMessage): Promise<void> {
    this.inFlight++;
    try {
      const event = parsePaymentCaptured(msg);
      await this.orders.markPaid(event.orderId, event.paymentId, event.amountCents);
      this.channel.ack(msg);
    } catch (error) {
      // Bad data goes straight to the dead-letter exchange; other failures get one more try.
      const retry = !(error instanceof InvalidMessageError) && !msg.fields.redelivered;
      console.error("payment-captured failed", { retry, error });
      this.channel.nack(msg, false, retry);
    } finally {
      this.inFlight--;
      if (this.inFlight === 0) this.drained?.();
    }
  }

  async stop(): Promise<void> {
    if (this.consumerTag) await this.channel.cancel(this.consumerTag);
    if (this.inFlight > 0) await new Promise<void>((resolve) => (this.drained = resolve));
  }
}

// Usage
const connection = await amqp.connect(process.env.AMQP_URL ?? "amqp://localhost");
const channel = await connection.createChannel();

const orders: OrderService = {
  async markPaid(orderId, paymentId, amountCents) {
    // Update the order row only if it is not already paid, so redeliveries are harmless.
    console.log(`order ${orderId} paid by ${paymentId}: ${amountCents}`);
  },
};

const consumer = new PaymentCapturedConsumer(channel, "orders.payment-captured", orders);
await consumer.start();

process.once("SIGTERM", async () => {
  await consumer.stop();
  await channel.close();
  await connection.close();
});
```

ध्यान दें कि application में क्या नहीं: कोई loop नहीं, कोई receive timeout नहीं, कोई sleeping नहीं। handler केवल तब चलता है जब काम हो। `prefetch(20)` कॉल निर्णायक पंक्ति है। इसके बिना, RabbitMQ उतने संदेश धकेलता है जितने queue में हैं, और एक झटका प्रक्रिया को अभिभूत कर सकता है। इसके साथ, प्रति चैनल अधिकतम 20 अस्वीकृत संदेश उड़ान में हैं, जो एक push उपभोक्ता को वही [बैकप्रेशर](../बैकप्रेशर/) देता है जो एक polling consumer को मुफ़्त में मिलता है। shutdown पहले सदस्यता रद्द करता है, ताकि broker पहुँचाना बंद करे, फिर उड़ान में handlers के ख़त्म होने और स्वीकृति देने की प्रतीक्षा करता है।

## कब उपयोग करें

- संदेशों को न्यूनतम latency के साथ संभाला जाना चाहिए, और आगमन और प्रसंस्करण के बीच का समय उपयोगकर्ताओं के लिए मायने रखता है।
- ट्रैफ़िक अनियमित है और आप ख़ाली queues पर प्रतीक्षा में threads या अनुरोध ख़र्च नहीं करना चाहते।
- आप चाहते हैं कि handlers में केवल बिज़नेस लॉजिक हो, कनेक्शन प्रबंधन और threading एक client library या container पर छोड़े।
- एक प्रक्रिया कई चैनलों से उपभोग करती है; कई callbacks पंजीकृत करना कई receive loops चलाने से सरल है।
- आपका runtime पहले से event-driven है, जैसे अपने [event loop](https://en.wikipedia.org/wiki/Event_loop) के साथ Node.js, जहाँ रोकने वाले receive कॉल अस्वाभाविक होंगे।

## कब उपयोग न करें

- उपभोक्ता को तय करना है कि कब काम करे, उदाहरण के लिए एक रात्रिकालीन batch, एक निर्धारित मिलान, या एक job जो एक queue ख़ाली करता है और बाहर निकलता है। एक [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/) उपयोग करें।
- client library आपको अस्वीकृत डिलीवरी सीमित करने का कोई तरीक़ा नहीं देती, और handler झटकों के साथ नहीं चल सकता। prefetch सीमाओं के बिना, push डिलीवरी memory थकावट में बदल जाती है।
- आपको कई संदेशों को एक ऑपरेशन में batch करना है। polling consumers स्वाभाविक रूप से batch करते हैं; event-driven वालों को एक अतिरिक्त buffering परत चाहिए।
- सख़्त प्रसंस्करण क्रम आवश्यक है और client callbacks समवर्ती रूप से भेजता है। या तो एक समय में एक डिलीवरी थोपें या message sessions या partitions जैसा एक क्रमित तंत्र उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| आगमन से प्रबंधन तक सबसे कम latency | नियंत्रण प्रवाह उलटा है; client तय करता है कि आपका कोड कब चलता है |
| application कोड में कोई निष्क्रिय threads या ख़ाली polls नहीं | अतिभार से बचने के लिए स्पष्ट प्रवाह नियंत्रण (prefetch, समवर्तिता सीमाएँ) चाहिए |
| बिज़नेस handlers छोटे और plumbing से मुक्त रहते हैं | callback threads या समवर्ती handlers क्रम और साझा स्टेट को जटिल बनाते हैं |
| थोड़े कोड से कई चैनलों का उपभोग किया जा सकता है | callbacks में त्रुटियाँ निगलना आसान है; अनसंभाले rejections स्वीकृतियाँ खो सकते हैं |
| event-loop runtimes और listener containers में फ़िट होता है | आपके स्वामित्व वाले loop से रोकना या batch करना कठिन |

केंद्रीय तनाव प्रतिक्रियाशीलता और नियंत्रण के बीच है। push डिलीवरी तेज़ है और application कोड को साफ़ रखती है, लेकिन यह आपके कोड का समय किसी और को सौंपती है। आप कॉन्फ़िगरेशन से नियंत्रण वापस जीतते हैं: एक prefetch या समवर्तिता सीमा तय करती है कि कितना काम उड़ान में हो सकता है, एक स्वीकृति मोड तय करता है कि एक संदेश कब पूरा गिना जाता है, और एक रद्द-फिर-ख़ाली shutdown तय करता है कि कैसे रुकें। उन तीनों को सही करें और एक event-driven consumer साथ रहने के लिए सबसे आसान प्रकार है; उन्हें उनके डिफ़ॉल्ट पर छोड़ें और यह अतिभारित करने के लिए सबसे आसान प्रकार है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक prefetch या समवर्तिता सीमा सेट करें।** RabbitMQ में `basic.qos` (prefetch) उपयोग करें; Azure Service Bus में `maxConcurrentCalls` सेट करें; Spring में listener container की समवर्तिता सेट करें। असीमित push इस पैटर्न की सबसे आम विफलता है।
- **हाथ से स्वीकृति उपयोग करें।** डिलीवरी पर स्वतः-स्वीकृति का मतलब है handler के बीच एक crash संदेश खो देता है। काम commit होने के बाद स्वीकृति दें, और handler को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाएँ क्योंकि फिर से डिलीवरी होगी।
- **कभी एक handler को चुपचाप विफल न होने दें।** Node.js में, throw करने वाला एक async callback एक अनसंभाला rejection बनाता है और संदेश कभी स्वीकृत या अस्वीकृत नहीं होता। handler के अंदर हर त्रुटि पकड़ें और स्पष्ट रूप से तय करें।
- **ज़हरीले संदेशों को क्षणिक विफलताओं से अलग करें।** विकृत डेटा को तुरंत एक dead-letter गंतव्य पर जाना चाहिए; एक डेटाबेस timeout एक पुनःप्रयास का हक़दार है, आदर्श रूप से एक विलंब के साथ।
- **उपभोक्ता के जीवनकाल पर नज़र रखें।** brokers उपभोक्ताओं को रद्द कर सकते हैं (queue हटाई गई, node failover)। रद्द सूचना संभालें और फिर से जोड़ें, या प्रक्रिया को बाहर निकलने और restart होने दें।
- **handlers पतले रखें।** संदेश बदलें, एक domain सर्विस कॉल करें, स्वीकृति दें। यह domain लॉजिक को एक broker के बिना टेस्ट योग्य रखता है।
- **एक broker के बिना टेस्ट करें।** एक नक़ली संदेश और एक नक़ली चैनल के साथ सीधे handler कॉल करें, और `ack` और `nack` कॉल पर assert करें।

## ज्ञात उपयोग

- जकार्ता मैसेजिंग का `MessageListener` interface और जकार्ता EE message-driven beans पैटर्न का क्लासिक रूप हैं।
- `basic.consume` के साथ पंजीकृत रैबिटएमक्यू उपभोक्ता धकेली डिलीवरी प्राप्त करते हैं; RabbitMQ का दस्तावेज़ीकरण `basic.get` के साथ polling पर इसकी सिफ़ारिश करता है।
- स्प्रिंग के `@JmsListener`, `@RabbitListener`, और `@KafkaListener` annotations receive loop को एक listener container के अंदर छिपाते हैं और प्रति संदेश आपकी method आह्वान करते हैं। Spring Integration वही विचार एक `EventDrivenConsumer` endpoint के रूप में उजागर करता है।
- एज़्योर सर्विस बस SDKs एक processor देते हैं जो कॉन्फ़िगर करने योग्य समवर्तिता के साथ एक message handler आह्वान करता है।
- गूगल क्लाउड Pub/Sub push सदस्यताएँ सपोर्ट करता है, जहाँ सर्विस हर संदेश के लिए एक HTTPS endpoint कॉल करती है।

## संबंधित पैटर्न

- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): pull-आधारित विकल्प, जहाँ application तय करता है कि कब प्राप्त करे।
- [मैसेज एंडपॉइंट](../मैसेज-एंडपॉइंट/): application और चैनल के बीच सामान्य कनेक्शन; यह endpoint की एक शैली है।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): वह handler जो एक संदेश को एक साधारण सर्विस पर एक कॉल में बदलता है।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक queue पर कई event-driven consumers भार साझा करते हैं।
- [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/): एक उपभोक्ता जो हर संदेश performers के एक pool को सौंपता है, अक्सर एक event-driven callback के पीछे।
- [ऑब्ज़र्वर](../ऑब्ज़र्वर/): callback पंजीकरण के पीछे का in-process object पैटर्न।
- [बैकप्रेशर](../बैकप्रेशर/): जो prefetch सीमाएँ एक push उपभोक्ता के लिए देती हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से डिलीवरी को सुरक्षित बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Event-Driven Consumer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/EventDrivenConsumer.html>
- RabbitMQ दस्तावेज़ीकरण, “Consumers”। <https://www.rabbitmq.com/docs/consumers>
- RabbitMQ दस्तावेज़ीकरण, “Consumer Prefetch”। <https://www.rabbitmq.com/docs/consumer-prefetch>
- RabbitMQ दस्तावेज़ीकरण, “Consumer Acknowledgements and Publisher Confirms”। <https://www.rabbitmq.com/docs/confirms>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Message Endpoints”। <https://docs.spring.io/spring-integration/reference/endpoint.html>
- Jakarta EE, “Jakarta Messaging” विनिर्देश। <https://jakarta.ee/specifications/messaging/>
- Google Cloud, “Subscription overview”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/subscription-overview>
- Wikipedia, “Event-driven programming”। <https://en.wikipedia.org/wiki/Event-driven_programming>
