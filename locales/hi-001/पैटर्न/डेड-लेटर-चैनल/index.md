---
title: डेड लेटर चैनल
slug: डेड-लेटर-चैनल
category: enterprise-integration
kind: pattern
summary: जब messaging सिस्टम एक संदेश नहीं पहुँचा सकता, तो वह उसे खोने या हमेशा के लिए पुनःप्रयास करने के बजाय एक समर्पित चैनल पर ले जाता है।
aliases:
  - डेड लेटर चैनल
  - मृत पत्र चैनल
  - Dead Letter Channel
  - Dead letter queue
  - DLQ
  - Dead letter topic
  - Dead letter exchange
tags:
  - messaging
  - error-handling
  - fault-tolerance
  - integration
related:
  - अमान्य-मैसेज-चैनल
  - गारंटीड-डिलीवरी
  - मैसेज-एक्सपायरेशन
  - रीट्राई
  - आइडेम्पोटेंट-रिसीवर
  - प्रतिस्पर्धी-कंज़्यूमर
  - मैसेज-स्टोर
  - चैनल-पर्जर
---
# डेड लेटर चैनल

## सारांश

एक Dead Letter Channel वह जगह है जहाँ messaging सिस्टम उन संदेशों को रखता है जिन्हें पहुँचाने की उसने हार मान ली है: समाप्त हुए संदेश, अपने अधिकतम डिलीवरी प्रयास पार करने वाले संदेश, और ऐसे संदेश जिन्हें कहीं route नहीं किया जा सका। गिराए जाने या हमेशा के लिए फिर से पहुँचाए जाने के बजाय, संदेश एक ऐसे चैनल में पहुँचता है जिसकी ऑपरेटर और टूल निगरानी, निरीक्षण, और जिससे replay कर सकते हैं। नाम डाक सेवा के अपरिदेय पत्रों के लिए [dead mail](https://en.wikipedia.org/wiki/Dead_mail) कार्यालय से लिया गया है।

## अन्य नाम

मृत पत्र कतार (dead letter queue, DLQ), dead letter topic, dead letter exchange (RabbitMQ)। कुछ टीमें replay क़दम को “redrive” कहती हैं, उस शब्द के अनुसार जिसे Amazon SQS उपयोग करता है।

## उद्देश्य

उस संदेश पर messaging सिस्टम द्वारा ख़र्च किए प्रयास को सीमित करें जिसे वह पहुँचा नहीं सकता, और उस संदेश को, उसके विफल होने के कारण के साथ, कहीं दृश्यमान संरक्षित करें, ताकि एक ख़राब संदेश हमेशा के लिए loop न कर सके और कुछ भी चुपचाप न खोए।

## समस्या

एक भुगतान सर्विस एक queue से `PaymentCaptured` इवेंट उपभोग करती है और उन्हें एक ledger में लिखती है। एक इवेंट एक ऐसे व्यापारी खाते का हवाला देता है जो एक घंटे पहले डिलीट हो गया था, इसलिए ledger insert एक foreign key का उल्लंघन करता है। उपभोक्ता throw करता है, broker फिर से पहुँचाता है, उपभोक्ता फिर throw करता है। broker यह तब तक करता रहेगा जब तक आप उसे करने देंगे।

तीन बुरी चीज़ें होती हैं। उपभोक्ता एक ऐसे संदेश पर CPU और लॉग मात्रा जलाता है जो कभी सफल नहीं होगा। अगर queue क्रमबद्ध है, तो उसके पीछे हर भुगतान प्रतीक्षा करता है। और कई उपभोक्ताओं के प्रतिस्पर्धा करने पर, विषैला संदेश उनके बीच उछलता है, कभी-कभी प्रक्रियाओं को crash करता है जो फिर अपने पास रखे स्वस्थ संदेश गिरा देती हैं।

दूसरे न पहुँचाए जा सकने वाले संदेश अलग दिखते हैं लेकिन वही दर्द पैदा करते हैं। एक क़ीमत अपडेट अपनी समाप्ति के बाद queue में बैठा रहता है क्योंकि उपभोक्ता रखरखाव के लिए बंद थे; उसे अब पहुँचाना एक बासी क़ीमत लागू करेगा। एक संदेश एक ऐसे exchange पर प्रकाशित होता है जिसकी binding एक deployment में हटा दी गई, इसलिए broker के पास उसे रखने को कोई queue नहीं। एक ट्रैफ़िक उछाल के दौरान एक queue अपनी लंबाई सीमा पर पहुँच जाती है।

हर मामले में messaging सिस्टम एक ऐसे संदेश का सामना करता है जिसे वह उपयोगी रूप से पहुँचा नहीं सकता। उसे एक नियम चाहिए कि कब कोशिश बंद करनी है, और एक जगह चाहिए जहाँ बंद करने पर संदेश रखना है।

## संदर्भ और प्रभावी कारक

- **पुनःप्रयास क्षणिक दोषों में मदद करते हैं और स्थायी दोषों में नुक़सान करते हैं।** एक deadlock दूसरे प्रयास पर साफ़ हो जाता है। एक लापता foreign key नहीं।
- **broker अंतर नहीं बता सकता।** broker के दृष्टिकोण से, crash हुआ उपभोक्ता और एक संदेश अस्वीकार करने वाला उपभोक्ता एक जैसे दिखते हैं: कोई स्वीकृति नहीं।
- **[गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) संदेश न खोने का वादा करता है।** एक न पहुँचाए जा सकने वाले संदेश को गिराना वह वादा तोड़ता है।
- **throughput और क्रम मायने रखते हैं।** एक queue के शीर्ष पर पुनःप्रयास किया जाने वाला संदेश अपने पीछे सब कुछ रोकता है।
- **किसी को अंततः निर्णय लेना होगा।** एक मृत संदेश को उसे ठीक करके replay करने, या उसे सचेत रूप से फेंकने के लिए एक इंसान या एक स्वचालित नीति चाहिए।
- **मात्रा बड़ी हो सकती है।** एक downstream निर्भरता में एक outage मिनटों में हज़ारों संदेशों को dead-letter कर सकता है, इसलिए चैनल, उसके alerts, और उसके replay टूल को थोक का सामना करना होगा।

## समाधान

messaging सिस्टम को एक डिलीवरी नीति और एक dead letter चैनल के साथ कॉन्फ़िगर करें। नीति बताती है कि एक संदेश कब मृत है: एक सीमा से अधिक डिलीवरी गिनती, अपने time to live से अधिक आयु, कोई मेल खाता route नहीं, या requeue के बिना स्पष्ट अस्वीकृति। जब नीति ट्रिगर होती है, तो सिस्टम संदेश को, यह वर्णन करने वाले metadata के साथ कि क्यों, dead letter चैनल पर ले जाता है, और उसे मूल चैनल से हटा देता है।

प्रतिभागी हैं:

- **सोर्स चैनल**: वह queue या सदस्यता जिस पर संदेश था।
- **Messaging सिस्टम**: broker, या उसकी ओर से कार्य करने वाली एक उपभोक्ता लाइब्रेरी, जो प्रयास गिनती है, समाप्ति जाँचती है, और स्थानांतरण करती है।
- **डिलीवरी नीति**: अधिकतम डिलीवरी प्रयास, time to live, और कौन सी अस्वीकृतियाँ अंतिम मानी जाती हैं।
- **Dead letter चैनल**: मृत संदेशों का गंतव्य। आमतौर पर प्रति सोर्स queue एक, कभी-कभी प्रति सिस्टम एक साझा।
- **Dead letter metadata**: कारण, सोर्स चैनल, डिलीवरी गिनती, पहली और अंतिम विफलता के समय, और उपभोक्ता द्वारा रिपोर्ट की गई अंतिम त्रुटि।
- **ऑपरेटर टूलिंग**: dead letter गहराई पर alerts, संदेशों का निरीक्षण करने के लिए एक viewer, और एक redrive टूल जो कारण ठीक होने के बाद उन्हें सोर्स पर वापस ले जाता है।

यह स्पष्ट होना मदद करता है कि क्या कहाँ आता है। Dead Letter Channel उन संदेशों के लिए messaging सिस्टम की क्रियाविधि है जिन्हें वह पहुँचा नहीं सका। [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) उन संदेशों के लिए प्राप्त करने वाले एप्लिकेशन की क्रियाविधि है जो उसने प्राप्त किए लेकिन विकृत माने। कई brokers एक dead letter queue देते हैं जो दोनों का काम करती है, जो ठीक है, जब तक metadata दर्ज करता है कि किस प्रकार की विफलता ने हर संदेश को वहाँ रखा। अपनी runbooks में उन्हें एक जैसा मानना ऐसे संदेशों को replay करने की ओर ले जाता है जो कभी सफल नहीं हो सकते।

## संरचना

```mermaid
sequenceDiagram
    participant P as Producer
    participant Q as payments.captured
    participant C as Consumer
    participant D as payments.captured.dlq
    participant O as Operator tool
    P->>Q: PaymentCaptured
    loop up to maxDeliveries
        Q->>C: deliver (attempt n)
        C-->>Q: failure, no ack
    end
    Q->>D: move with reason and delivery count
    D->>O: depth alert
    O->>D: inspect, then fix the cause
    O->>Q: redrive selected messages
    Q->>C: deliver again
    C-->>Q: ack
```

producer हमेशा की तरह प्रकाशित करता है। broker संदेश पहुँचाता है, उपभोक्ता विफल होता है, और broker प्रयास गिनता है। प्रयासों की कॉन्फ़िगर की गई संख्या के बाद, broker संदेश को निदान properties के साथ dead letter queue पर ले जाता है। dead letter queue की गहराई पर एक alert एक व्यक्ति को लाता है, जो कारण खोजता और ठीक करता है (यहाँ, व्यापारी रिकॉर्ड पुनर्स्थापित करना) और फिर संदेशों को सोर्स queue पर redrive करता है, जहाँ वे अब सफल होते हैं।

## उदाहरण

अधिकांश brokers आपके लिए स्थानांतरण लागू करते हैं, इसलिए एप्लिकेशन-पक्ष काम तीन जगहों पर है: विफलताओं को वर्गीकृत करना ताकि स्थायी वाली जल्दी मरें, उपयोगी निदान दर्ज करना, और सुरक्षित redrive टूलिंग बनाना। नीचे का उपभोक्ता एक कॉन्फ़िगर की गई अधिकतम डिलीवरी गिनती वाले broker पर चलता है, और उन विफलताओं के लिए उस गिनती को छोटा करता है जिन्हें वह स्थायी जानता है।

```typescript
interface Delivery<T> {
  messageId: string;
  body: T;
  deliveryCount: number;
  enqueuedAt: Date;
}

interface QueueReceiver<T> {
  receive(maxMessages: number): Promise<Delivery<T>[]>;
  complete(delivery: Delivery<T>): Promise<void>;
  abandon(delivery: Delivery<T>): Promise<void>; // makes it visible again; counts an attempt
  deadLetter(delivery: Delivery<T>, reason: string, description: string): Promise<void>;
}

interface PaymentCaptured {
  paymentId: string;
  merchantId: string;
  amountCents: number;
  currency: string;
  capturedAt: string;
}

export class PermanentFailure extends Error {
  constructor(public readonly code: string, message: string) {
    super(message);
    this.name = "PermanentFailure";
  }
}

const MAX_DELIVERIES = 5; // mirrors the queue's configured limit

export async function runLedgerConsumer(
  receiver: QueueReceiver<PaymentCaptured>,
  recordInLedger: (event: PaymentCaptured) => Promise<void>,
  log: (entry: Record<string, unknown>) => void,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await receiver.receive(10);
    for (const delivery of batch) {
      try {
        await recordInLedger(delivery.body);
        await receiver.complete(delivery);
      } catch (error) {
        if (error instanceof PermanentFailure) {
          // No point waiting for the broker to count to MAX_DELIVERIES.
          await receiver.deadLetter(delivery, error.code, error.message);
          log({ level: "warn", event: "dead-lettered", messageId: delivery.messageId, code: error.code });
        } else {
          log({
            level: delivery.deliveryCount >= MAX_DELIVERIES ? "error" : "info",
            event: "delivery-failed",
            messageId: delivery.messageId,
            attempt: delivery.deliveryCount,
            error: String(error),
          });
          await receiver.abandon(delivery); // the broker dead-letters after the limit
        }
      }
    }
  }
}
```

redrive टूल वह जगह है जहाँ अधिकांश वास्तविक नुक़सान होता है, क्योंकि लोग इसे एक घटना के दौरान जल्दी में चलाते हैं। यह वर्ज़न संदेशों को छोटे batches में वापस ले जाता है, उनके आइडेंटिफ़ायर संरक्षित करता है ताकि एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) डुप्लिकेट गिरा सके, उन संदेशों को छोड़ता है जिनका कारण कहता है कि वे कभी सफल नहीं हो सकते, और एक सीमा पर रुकता है ताकि एक ग़लती सोर्स queue में बाढ़ न लाए।

```typescript
interface DeadLetter<T> {
  messageId: string;
  body: T;
  reason: string;           // for example "MaxDeliveryCountExceeded" or "merchant-not-found"
  sourceQueue: string;
  deadLetteredAt: Date;
}

interface DeadLetterQueue<T> {
  peekBatch(max: number): Promise<DeadLetter<T>[]>;
  remove(letter: DeadLetter<T>): Promise<void>;
}

interface QueueSender<T> {
  send(queue: string, body: T, options: { messageId: string; headers: Record<string, string> }): Promise<void>;
}

export interface RedriveOptions {
  maxMessages: number;
  batchSize: number;
  pauseBetweenBatchesMs: number;
  include: (letter: DeadLetter<unknown>) => boolean;
}

export async function redrive<T>(
  dlq: DeadLetterQueue<T>,
  sender: QueueSender<T>,
  options: RedriveOptions,
): Promise<{ moved: number; skipped: number }> {
  let moved = 0;
  let skipped = 0;
  while (moved < options.maxMessages) {
    const batch = await dlq.peekBatch(Math.min(options.batchSize, options.maxMessages - moved));
    const eligible = batch.filter((letter) => options.include(letter));
    skipped += batch.length - eligible.length;
    if (eligible.length === 0) break;
    for (const letter of eligible) {
      await sender.send(letter.sourceQueue, letter.body, {
        messageId: letter.messageId, // same id, so duplicates are detectable downstream
        headers: { "x-redriven-at": new Date().toISOString(), "x-dead-letter-reason": letter.reason },
      });
      await dlq.remove(letter); // only after the send succeeded
      moved++;
    }
    await new Promise((resolve) => setTimeout(resolve, options.pauseBetweenBatchesMs));
  }
  return { moved, skipped };
}

// During an incident review: replay only messages that died from the outage.
declare const paymentsDlq: DeadLetterQueue<PaymentCaptured>;
declare const paymentsSender: QueueSender<PaymentCaptured>;

const result = await redrive(paymentsDlq, paymentsSender, {
  maxMessages: 5_000,
  batchSize: 50,
  pauseBetweenBatchesMs: 500,
  include: (letter) => letter.reason === "MaxDeliveryCountExceeded",
});
console.log(`redriven ${result.moved}, left for review ${result.skipped}`);
```

infrastructure पक्ष पर, queue स्वयं नीति ढोती है। Amazon SQS में वह सोर्स queue पर एक `maxReceiveCount` के साथ एक redrive policy है। RabbitMQ में यह queue पर एक `dead-letter-exchange` argument या policy है, और quorum queues पर एक डिलीवरी सीमा। Azure Service Bus में हर queue और सदस्यता की एक अंतर्निहित dead-letter subqueue और एक `MaxDeliveryCount` सेटिंग है।

## कब उपयोग करें

- आप [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/) उपयोग करते हैं और संदेश खोने का ख़र्च नहीं उठा सकते, फिर भी उन संदेशों का पुनःप्रयास बंद करना होगा जो कभी सफल नहीं होंगे।
- उपभोक्ता विफलता पर पुनःप्रयास करते हैं, इसलिए एक अकेला विषैला संदेश अन्यथा हमेशा के लिए loop कर सकता है।
- संदेश [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) के ज़रिए एक time to live ढोते हैं, और आप उन्हें चुपचाप खोने के बजाय जानना चाहते हैं कि कौन से समाप्त हुए।
- routing रन टाइम पर कॉन्फ़िगर होता है (bindings, सदस्यताएँ, फ़िल्टर), इसलिए एक संदेश बिना गंतव्य के रह सकता है।
- आप [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) चलाते हैं, जहाँ एक विषैला संदेश बार-बार कर्मियों को crash कर सकता है।

## कब उपयोग न करें

- क्षणिक दोषों के लिए एकमात्र त्रुटि प्रबंधन के रूप में। अगर एक downstream API दस मिनट के लिए बंद है और आपकी डिलीवरी सीमा तीन तेज़ प्रयास है, तो आप स्वस्थ संदेशों को dead-letter कर देंगे। पहले backoff के साथ एक [रीट्राई](../रीट्राई/) नीति उपयोग करें।
- सर्वोत्तम-प्रयास डेटा के लिए जहाँ हानि स्वीकार्य है, जैसे बार-बार ताज़ा होने वाले sensor readings। संदेश गिराना सरल है।
- जब कोई मालिक नहीं है। एक dead letter queue जिस पर कोई alert नहीं करता या जिसे कोई ख़ाली नहीं करता, एक भ्रामक नाम वाला धीमा memory leak है।
- सामान्य बिज़नेस परिणामों के लिए एक कार्य queue के रूप में, जैसे “भुगतान अस्वीकृत”। एक अस्वीकृत भुगतान एक वैध परिणाम है और अपने इवेंट का हक़दार है, एक dead letter का नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| विषैले संदेश उपभोक्ताओं को रोकना और crash करना बंद करते हैं | stream से एक संदेश हटाना प्रति-key क्रम तोड़ता है |
| न पहुँचाए जा सकने वाले संदेश रखे जाते हैं, खोए नहीं | निगरानी, स्वामित्व, और runbooks चाहिए |
| डिलीवरी सीमाएँ बर्बाद काम को सीमित करती हैं | बहुत कम सीमाएँ संक्षिप्त outages के दौरान संदेशों को dead-letter करती हैं |
| metadata समझाता है कि हर संदेश क्यों मरा | redrive डुप्लिकेट बना सकता है और downstream idempotent होना चाहिए |
| अधिकांश brokers द्वारा मूल रूप से समर्थित | dead letters पुराने होते हैं; एक पुराने संदेश को replay करना बासी डेटा लागू कर सकता है |

केंद्रीय तनाव एक संदेश को पर्याप्त मौक़े देने और बाकी सब कुछ को उससे बचाने के बीच है। एक उच्च डिलीवरी सीमा लंबे outages सहन करती है लेकिन विषैले संदेशों को अधिक संसाधन उपभोग करने और अधिक ट्रैफ़िक में देरी करने देती है। एक कम सीमा throughput की रक्षा करती है लेकिन जब भी एक निर्भरता लड़खड़ाती है तो अच्छे संदेशों को dead-letter करती है। सामान्य समाधान तीन चीज़ों को जोड़ना है: प्रयासों के बीच backoff ताकि एक मामूली सीमा एक सार्थक समय तक फैले, स्थायी ज्ञात विफलताओं के लिए स्पष्ट जल्दी dead-lettering, और इतनी अच्छी redrive टूलिंग कि एक स्वस्थ संदेश को dead-letter करना एक संकट के बजाय एक छोटी असुविधा हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **गहराई और आयु पर alert करें।** एक शून्य-नहीं dead letter queue ध्यान की हक़दार है; एक बढ़ती हुई एक page की। सबसे पुराने संदेश की आयु भी ट्रैक करें।
- **कारण रखें।** dead letter के साथ अंतिम exception संदेश और stack सारांश संग्रहीत करें। अकेले “MaxDeliveryCountExceeded” आपको क्यों के बारे में कुछ नहीं बताता।
- **अवधारण अवधि का ध्यान रखें।** dead letter queues की आमतौर पर अपनी संदेश अवधारण होती है। SQS मानक queues के लिए, एक dead-letter किए संदेश की अवधारण घड़ी मूल enqueue समय से शुरू होती है, इसलिए dead letter queue की अवधारण सोर्स queue से लंबी सेट करें।
- **क्रम परिणामों पर विचार करें।** अगर उपभोक्ता प्रति key क्रम पर निर्भर हैं (उदाहरण के लिए प्रति खाता), तो एक संदेश को dead-letter करना उसी key के बाद के संदेशों को क्रम से बाहर लागू होने दे सकता है। या तो उस key को रोकें या handlers को सहनशील बनाएँ।
- **pub-sub में विष पर नज़र रखें।** topics और सदस्यताओं के साथ, प्रति सदस्यता एक dead letter गंतव्य कॉन्फ़िगर करें; एक सदस्य की विफलता को दूसरों को प्रभावित नहीं करना चाहिए।
- **जानबूझकर purge करें।** जो संदेश कभी सफल नहीं हो सकते उन्हें एक [मैसेज स्टोर](../मैसेज-स्टोर/) में संग्रहीत करें या एक [चैनल पर्जर](../चैनल-पर्जर/) से सचेत रूप से फेंकें, निर्णय के एक रिकॉर्ड के साथ।
- **सीमा टेस्ट करें।** एक integration test लिखें जो एक ऐसा संदेश प्रकाशित करे जिसे handler हमेशा अस्वीकार करता है, और assert करें कि वह कॉन्फ़िगर किए प्रयासों के बाद अपेक्षित metadata के साथ dead letter queue पर पहुँचता है।

## ज्ञात उपयोग

- अमेज़न SQS (Amazon SQS) `maxReceiveCount` वाली एक redrive policy के ज़रिए dead-letter queues सपोर्ट करता है, और संदेशों को सोर्स queue पर वापस ले जाने के लिए एक redrive सुविधा देता है।
- रैबिटएमक्यू (RabbitMQ) उन संदेशों को dead-letter करता है जो requeue के बिना अस्वीकार होते हैं, समाप्त होते हैं, एक queue लंबाई सीमा पार करते हैं, या एक quorum queue डिलीवरी सीमा पार करते हैं, उन्हें एक कॉन्फ़िगर किए dead letter exchange पर route करते हुए।
- एज़्योर सर्विस बस (Azure Service Bus) हर queue और topic सदस्यता को एक dead-letter subqueue देता है और `MaxDeliveryCount` पार करने वाले या (सक्षम होने पर) समाप्त होने वाले संदेशों को dead-letter करता है।
- गूगल क्लाउड Pub/Sub अधिकतम डिलीवरी प्रयासों के साथ सदस्यताओं पर dead-letter topics सपोर्ट करता है।
- अमेज़न SNS (Amazon SNS) उन संदेशों के लिए dead-letter queues सपोर्ट करता है जो एक सदस्य endpoint तक पहुँचाए नहीं जा सकते।
- अपाचे कैमल (Apache Camel) एक Dead Letter Channel त्रुटि handler लागू करता है जो एक संदेश को एक dead letter endpoint पर ले जाने से पहले पुनः डिलीवरी नीतियाँ लागू करता है।

## संबंधित पैटर्न

- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): उन संदेशों के लिए एप्लिकेशन-स्तरीय समकक्ष जो ठीक पहुँचते हैं लेकिन समझे नहीं जा सकते।
- [गारंटीड डिलीवरी](../गारंटीड-डिलीवरी/): संदेश न खोने का वादा, जिसे dead letter चैनल तब निभाता है जब डिलीवरी असंभव हो।
- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/): एक संदेश के मृत होने के मुख्य कारणों में से एक।
- [रीट्राई](../रीट्राई/): dead letter चैनल के संभालने से पहले क्षणिक दोषों को संभालता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): redrive को सुरक्षित बनाता है जब एक संदेश विफल होने से पहले आंशिक रूप से संसाधित हुआ था।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): जहाँ विषैले संदेश एक डिलीवरी सीमा के बिना सबसे अधिक नुक़सान करते हैं।
- [मैसेज स्टोर](../मैसेज-स्टोर/): उन मृत संदेशों के लिए दीर्घकालिक संग्रह जिन्हें रखना होगा।
- [चैनल पर्जर](../चैनल-पर्जर/): एक चैनल को जानबूझकर साफ़ करता है, समीक्षा के बाद एक dead letter queue सहित।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Dead Letter Channel”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DeadLetterChannel.html>
- Amazon Web Services, “Using dead-letter queues in Amazon SQS”, Amazon SQS Developer Guide। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html>
- RabbitMQ दस्तावेज़ीकरण, “Dead Letter Exchanges”। <https://www.rabbitmq.com/docs/dlx>
- Microsoft, “Overview of Service Bus dead-letter queues”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-dead-letter-queues>
- Google Cloud, “Dead-letter topics”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/dead-letter-topics>
- Apache Camel दस्तावेज़ीकरण, “Dead Letter Channel”। <https://camel.apache.org/components/latest/eips/dead-letter-channel.html>
- Robin Moffatt, “Kafka Connect Deep Dive: Error Handling and Dead Letter Queues”, Confluent blog। <https://www.confluent.io/blog/kafka-connect-deep-dive-error-handling-dead-letter-queues/>
- Wikipedia, “Dead letter queue”। <https://en.wikipedia.org/wiki/Dead_letter_queue>
