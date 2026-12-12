---
title: पॉइंट-टू-पॉइंट चैनल
slug: पॉइंट-टू-पॉइंट-चैनल
category: enterprise-integration
kind: pattern
summary: एक चैनल जो हर संदेश ठीक एक प्राप्तकर्ता को पहुँचाता है, तब भी जब कई प्राप्तकर्ता सुन रहे हों।
aliases:
  - पॉइंट-टू-पॉइंट चैनल
  - कतार
  - संदेश कतार
  - Point-to-Point Channel
  - Queue
  - Message Queue
tags:
  - messaging
  - queues
  - integration
  - eip
related:
  - मैसेज-चैनल
  - पब्लिश-सब्सक्राइब-चैनल
  - प्रतिस्पर्धी-कंज़्यूमर
  - कमांड-मैसेज
  - क्यू-आधारित-लोड-लेवलिंग
  - आइडेम्पोटेंट-रिसीवर
  - डेड-लेटर-चैनल
  - पोलिंग-कंज़्यूमर
---
# पॉइंट-टू-पॉइंट चैनल

## सारांश

एक point-to-point चैनल गारंटी देता है कि उसके द्वारा ढोया हर संदेश ठीक एक प्राप्तकर्ता द्वारा उपभोग होता है। कई प्राप्तकर्ता चैनल पर सुन सकते हैं, लेकिन जब उनमें से एक एक संदेश लेता है, तो कोई दूसरा प्राप्तकर्ता उसे नहीं पाता। यह एक कार्य कतार का अर्थ है, और यह उन कमांड और jobs के लिए सही चैनल है जिन्हें एक बार किया जाना चाहिए, प्रति listener एक बार नहीं।

## अन्य नाम

कतार (queue), संदेश कतार (message queue)। Jakarta Messaging (पहले JMS) में यह एक `Topic` के विपरीत एक `Queue` है; Azure Service Bus और Amazon SQS में यह बस एक queue है।

## उद्देश्य

सुनिश्चित करें कि ठीक एक प्राप्तकर्ता किसी दिए संदेश का उपभोग करे, ताकि संदेश द्वारा वर्णित काम एक बार हो।

## समस्या

एक ऑनलाइन स्टोर एक भुगतान सर्विस को भुगतान capture अनुरोध भेजता है। जब एक ऑर्डर ship होता है, तो पूर्ति सर्विस “ऑर्डर 7781 के लिए $84.20 capture करो” प्रकाशित करती है। Black Friday ट्रैफ़िक संभालने के लिए, भुगतान टीम अपने capture कर्मी के छह इंस्टेंस चलाती है।

पहले डिज़ाइन ने broker की प्रसारण सुविधा उपयोग की, क्योंकि ऑर्डर इवेंट के लिए टीम के पास पहले से वही था। हर इंस्टेंस ने हर capture अनुरोध प्राप्त किया। हर इंस्टेंस ने डेटाबेस जाँचा, देखा कि भुगतान अभी capture नहीं हुआ, और भुगतान प्रदाता को कॉल किया। किसी के ध्यान देने से पहले कई ग्राहकों से दो बार शुल्क लिया गया, और “सुधार” (हर capture के चारों ओर एक distributed lock) ने throughput को एक इंस्टेंस के बराबर काट दिया।

एक capture अनुरोध में काम एक बार होना चाहिए। आप तेज़ जाने के लिए कर्मी जोड़ना चाहते हैं, एक ही काम अधिक बार करने के लिए नहीं। चैनल को स्वयं चुनना चाहिए कि काम कौन करता है, और प्रति संदेश ठीक एक बार चुनना चाहिए।

## संदर्भ और प्रभावी कारक

- **कुछ संदेश काम का वर्णन करते हैं, ख़बर का नहीं।** “इस भुगतान को capture करो” या “यह इनवॉइस जनरेट करो” जैसी कमांड एक बार चलनी चाहिए। “ऑर्डर ship हुआ” जैसा इवेंट कई पक्षों में रुचि जगा सकता है।
- **throughput को क्षैतिज scale चाहिए।** आप समन्वय कोड के बिना प्रति सेकंड अधिक संदेश संसाधित करने के लिए प्राप्तकर्ता जोड़ना चाहते हैं।
- **प्राप्तकर्ता विफल होते हैं।** एक प्राप्तकर्ता एक संदेश लेने के बाद और उसे पूरा करने से पहले crash हो सकता है। संदेश खोना नहीं चाहिए।
- **ठीक-एक-बार प्रसंस्करण कठिन है।** brokers आमतौर पर कम-से-कम-एक-बार डिलीवरी का वादा कर सकते हैं, जिसका मतलब है कि एक संदेश कभी-कभी दो बार आ सकता है।
- **क्रम समानांतरता से प्रतिस्पर्धा करता है।** समानांतर काम करने वाले कई प्राप्तकर्ता संदेशों को भेजे गए क्रम से अलग क्रम में पूरा करेंगे।
- **भेजने वालों को एक विशिष्ट कर्मी नहीं चुनना चाहिए।** एक विशेष इंस्टेंस को संबोधित करना भेजने वाले को प्राप्तकर्ता के deployment से जोड़ता है।

## समाधान

संदेश को एक point-to-point चैनल पर भेजें। चैनल संदेशों को तब तक रखता है जब तक एक प्राप्तकर्ता उन्हें न ले और हर संदेश केवल एक प्राप्तकर्ता को सौंपता है। अगर कई प्राप्तकर्ता जुड़े हैं, तो वे [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) बन जाते हैं: चैनल उनके बीच संदेश वितरित करता है, और हर संदेश एक बार उपभोग होता है।

प्राप्तकर्ता विफलताओं से बचने के लिए, brokers point-to-point डिलीवरी को स्वीकृतियों के साथ जोड़ते हैं। एक प्राप्तकर्ता एक संदेश लेता है, जो उसे कुछ समय के लिए दूसरे प्राप्तकर्ताओं से छिपा देता है (एक lease, lock, या visibility timeout)। अगर प्राप्तकर्ता lease समाप्त होने से पहले स्वीकार करता है, तो संदेश हटा दिया जाता है। अगर वह crash होता है या lease समाप्त होता है, तो संदेश दूसरे प्राप्तकर्ता के लिए फिर से उपलब्ध हो जाता है। विफल प्रयासों की एक कॉन्फ़िगर की गई संख्या के बाद, broker संदेश को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर ले जाता है।

प्रतिभागी हैं:

- **भेजने वाला**: संदेश को चैनल पर प्रकाशित करता है। यह नहीं जानता कि कितने प्राप्तकर्ता मौजूद हैं या कौन संदेश संसाधित करेगा।
- **Point-to-point चैनल**: एक [message queue](https://en.wikipedia.org/wiki/Message_queue) जो संदेशों को टिकाऊ रूप से संग्रहीत करती है और हर एक को एक प्राप्तकर्ता को पहुँचाती है।
- **प्राप्तकर्ता**: चैनल से जुड़े एक या अधिक उपभोक्ता, आमतौर पर एक ही सर्विस के समान इंस्टेंस।
- **Dead letter चैनल**: जहाँ संदेश जाते हैं जब वे बार-बार प्रयासों के बाद संसाधित नहीं हो सकते।

ध्यान दें कि चैनल क्या वादा नहीं करता। चैनल के दृष्टिकोण से ठीक-एक उपभोग ठीक-एक-बार प्रसंस्करण के समान नहीं: अगर एक प्राप्तकर्ता काम पूरा करता है और स्वीकार करने से पहले crash होता है, तो संदेश फिर से पहुँचाया जाता है और काम फिर से होता है। प्राप्तकर्ताओं को एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) बनाएँ ताकि एक डुप्लिकेट हानिरहित हो।

## संरचना

```mermaid
flowchart LR
    F[Fulfillment service] -->|CapturePayment| Q[(payments.capture<br/>point-to-point)]
    Q -->|message 1| W1[Capture worker A]
    Q -->|message 2| W2[Capture worker B]
    Q -->|message 3| W3[Capture worker C]
    Q -.->|after max attempts| DLQ[(payments.capture.dlq)]
```

पूर्ति सर्विस हर capture अनुरोध एक बार भेजती है। queue संदेश 1 कर्मी A को, संदेश 2 कर्मी B को, और संदेश 3 कर्मी C को देती है। कोई संदेश एक ही समय दो कर्मियों को नहीं जाता। अगर कर्मी B संदेश 2 रखते हुए crash होता है, तो lease समाप्त होता है और queue संदेश 2 एक दूसरे कर्मी को सौंपती है। बार-बार विफल होने वाला संदेश दूसरों को रोकने के बजाय dead letter queue पर ले जाया जाता है।

## उदाहरण

नीचे का प्राप्तकर्ता एक छोटे queue इंटरफ़ेस के विरुद्ध लिखा गया है जो उन receive, acknowledge, और lease-extension ऑपरेशन पर आधारित है जो अधिकांश brokers देते हैं। यह समवर्ती संदेशों की एक सीमित संख्या के साथ capture कमांड संसाधित करता है और संसाधित कमांड IDs दर्ज करता है ताकि पुनः डिलीवरी हानिरहित हों।

```typescript
interface QueueMessage<T> {
  messageId: string;
  deliveryCount: number;
  body: T;
}

interface PointToPointQueue<T> {
  send(body: T, options?: { messageId?: string }): Promise<void>;
  receive(options: { maxMessages: number; waitSeconds: number; leaseSeconds: number }): Promise<QueueMessage<T>[]>;
  complete(message: QueueMessage<T>): Promise<void>;  // remove from the queue
  abandon(message: QueueMessage<T>): Promise<void>;   // make visible again now
}

interface CapturePayment {
  commandId: string;
  orderId: string;
  paymentIntentId: string;
  amountCents: number;
  currency: string;
}
```

भेजने वाला एक कमांड प्रकाशित करता है और आगे बढ़ता है। यह message ID को कमांड ID पर सेट करता है, जो डुप्लिकेट पहचान वाले brokers को आकस्मिक पुनः भेजने को फेंकने देता है:

```typescript
async function requestCapture(queue: PointToPointQueue<CapturePayment>, order: { id: string; paymentIntentId: string; totalCents: number }) {
  const command: CapturePayment = {
    commandId: "capture-" + order.id,
    orderId: order.id,
    paymentIntentId: order.paymentIntentId,
    amountCents: order.totalCents,
    currency: "USD",
  };
  await queue.send(command, { messageId: command.commandId });
}
```

हर कर्मी इंस्टेंस वही loop चलाता है। इस प्रक्रिया की छह कॉपियाँ चलाना आपको बिना किसी दूसरे समन्वय के छह competing consumers देता है:

```typescript
interface ProcessedCommands {
  has(commandId: string): Promise<boolean>;
  record(commandId: string): Promise<void>;
}

interface PaymentProvider {
  capture(paymentIntentId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export async function runCaptureWorker(
  queue: PointToPointQueue<CapturePayment>,
  processed: ProcessedCommands,
  provider: PaymentProvider,
  signal: AbortSignal,
): Promise<void> {
  while (!signal.aborted) {
    const batch = await queue.receive({ maxMessages: 10, waitSeconds: 20, leaseSeconds: 60 });

    await Promise.all(
      batch.map(async (message) => {
        const { commandId, paymentIntentId, amountCents } = message.body;
        try {
          if (await processed.has(commandId)) {
            await queue.complete(message); // duplicate delivery: already done
            return;
          }
          // The idempotency key makes a repeated capture a no-op at the provider.
          await provider.capture(paymentIntentId, amountCents, commandId);
          await processed.record(commandId);
          await queue.complete(message);
        } catch (error) {
          console.error("capture failed", { commandId, attempt: message.deliveryCount, error });
          await queue.abandon(message); // broker dead-letters after max attempts
        }
      }),
    );
  }
}

declare const captureQueue: PointToPointQueue<CapturePayment>;
declare const processedCommands: ProcessedCommands;
declare const paymentProvider: PaymentProvider;

const shutdown = new AbortController();
process.once("SIGTERM", () => shutdown.abort());
await runCaptureWorker(captureQueue, processedCommands, paymentProvider, shutdown.signal);
```

दोहरे शुल्क के विरुद्ध सुरक्षा की दो परतें यहाँ दिखती हैं। कर्मी की processed-command टेबल उसे उन पुनः डिलीवरी को छोड़ने देती है जिन्हें वह पहले ही संभाल चुका, प्रदाता को फिर से कॉल किए बिना। भुगतान प्रदाता को पास की गई [idempotency](https://en.wikipedia.org/wiki/Idempotence) key उन संकीर्ण खिड़कियों को कवर करती है जिन्हें टेबल नहीं कर सकती: एक कर्मी जिसने भुगतान capture किया और उसे दर्ज करने से पहले crash हुआ, या एक lease समाप्त होने के बाद एक ही संदेश की दो डिलीवरी एक-दूसरे से होड़ करते हुए। capture सफल होने के बाद ही दर्ज करना मायने रखता है; पहले दर्ज करना दोनों क़दमों के बीच एक crash को ऐसे capture को पूरा चिह्नित करने देगा जो कभी नहीं हुआ। चैनल एक समय में एक उपभोक्ता की गारंटी देता है; प्राप्तकर्ता उसे एक प्रभाव में बदलता है।

## कब उपयोग करें

- संदेश एक कमांड या job है जो एक बार किया जाना चाहिए: एक भुगतान capture करो, एक ईमेल भेजो, एक छवि का आकार बदलो, एक रिपोर्ट जनरेट करो।
- आप समन्वय कोड लिखे बिना समान प्राप्तकर्ता जोड़कर प्रसंस्करण scale करना चाहते हैं।
- आपको अचानक भार सोखना है: queue काम को buffer करती है जबकि प्राप्तकर्ता अपनी गति से संसाधित करते हैं ([क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/) देखें)।
- भेजने वाले और प्राप्तकर्ता को समय में अलग होना चाहिए, ताकि प्राप्तकर्ता भेजने वाले के विफल हुए बिना रखरखाव के लिए बंद हो सके।
- ठीक एक सर्विस एक दिए प्रकार के अनुरोध को संभालने के लिए ज़िम्मेदार है, और आप चाहते हैं कि वह स्वामित्व topology में व्यक्त हो।

## कब उपयोग न करें

- कई स्वतंत्र पक्षों को एक ही संदेश चाहिए, जैसे ईमेल, एनालिटिक्स, और loyalty सभी “ऑर्डर दिया गया” पर प्रतिक्रिया देते हुए। एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) उपयोग करें।
- सख़्त वैश्विक क्रम throughput से अधिक मायने रखता है। प्रतिस्पर्धी प्राप्तकर्ता काम का क्रम बदलते हैं; एक अकेला प्राप्तकर्ता उपयोग करें, या एक entity से keyed विभाजित या session-आधारित क्रम।
- कॉलर को जारी रखने के लिए एक तत्काल उत्तर चाहिए। fire-and-forget से बेहतर एक synchronous कॉल, या एक timeout के साथ [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) फ़िट होता है।
- आप एक queue पर कई अलग प्रकार के प्राप्तकर्ता रखने की योजना बनाते हैं, हर एक केवल कुछ संदेश लेते हुए। यह संकेत है कि आपको अलग चैनल चाहिए, शायद प्रति संदेश टाइप एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/)।
- संदेशों को बाद में नए उपभोक्ताओं द्वारा फिर से चलाया जाना है। एक queue उपभोग होने के बाद संदेश डिलीट कर देती है; एक append-only लॉग उन्हें रखता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर संदेश एक प्राप्तकर्ता द्वारा उपभोग होता है, कमांड अर्थ से मेल खाते हुए | ठीक-एक-बार प्रसंस्करण को फिर भी idempotent प्राप्तकर्ता चाहिए |
| प्राप्तकर्ता जोड़कर scale out करें; चैनल भार संतुलित करता है | समानांतर प्राप्तकर्ता संदेशों को क्रम से बाहर संसाधित करते हैं |
| टिकाऊ buffer भेजने वाले और प्राप्तकर्ता को समय में अलग करता है | queue की गहराई एक बढ़ते backlog को तब तक छिपा सकती है जब तक latency अस्वीकार्य न हो |
| विफल प्राप्तकर्ता संदेश नहीं खोते; leases और पुनः डिलीवरी उन्हें पुनर्प्राप्त करते हैं | विषैले संदेश dead letter queue तक पहुँचने तक loop कर सकते हैं |
| स्पष्ट स्वामित्व: एक queue, एक ज़िम्मेदार सर्विस | एक दूसरा इच्छुक पक्ष जोड़ने का मतलब topology बदलना है |

केंद्रीय तनाव “एक बार” और “विश्वसनीय रूप से” के बीच है। चैनल सुनिश्चित कर सकता है कि एक समय में केवल एक प्राप्तकर्ता एक संदेश रखे, और स्वीकृतियाँ सुनिश्चित करती हैं कि एक प्राप्तकर्ता के मरने पर संदेश खोए नहीं। वे दो क्रियाविधियाँ मिलकर कम-से-कम-एक-बार प्रसंस्करण पैदा करती हैं, ठीक-एक-बार नहीं: काम करने और उसे स्वीकार करने के बीच का अंतराल हमेशा एक डुप्लिकेट पैदा कर सकता है। इसे स्वीकार करें और प्राप्तकर्ताओं को डुप्लिकेट सहन करने के लिए डिज़ाइन करें, एक ऐसी broker सुविधा के पीछे भागने के बजाय जो हर विफलता मोड में अन्यथा का वादा करती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **lease को काम से लंबा सेट करें।** अगर प्रसंस्करण visibility timeout या lock अवधि से अधिक ले सकता है, तो lease को समय-समय पर बढ़ाएँ, वरना एक दूसरा प्राप्तकर्ता वही संदेश शुरू कर देगा।
- **डिलीवरी प्रयासों को सीमित करें।** एक अधिकतम डिलीवरी गिनती और एक dead letter चैनल कॉन्फ़िगर करें, और dead letter queue की गहराई पर alert करें।
- **प्रति प्राप्तकर्ता समवर्तिता सीमित करें।** बहुत बड़े prefetch या batch आकार दूसरे प्राप्तकर्ताओं को भूखा रखते हैं और crashes को अधिक महँगा बनाते हैं।
- **डुप्लिकेट पहचान के लिए message IDs उपयोग करें।** जहाँ broker इसका सपोर्ट करता है, एक निर्धारक message ID उसे भेजने वाले से आकस्मिक पुनः भेजने को फेंकने देती है।
- **जब आपको क्रम चाहिए तब विभाजित करें।** संदेशों को एक key (उदाहरण के लिए, ऑर्डर ID) से sessions या partitions में समूहबद्ध करें ताकि एक entity के संदेश क्रम से संसाधित हों जबकि अलग entities समानांतर चलें।
- **केवल गहराई नहीं, queue आयु की निगरानी करें।** सबसे पुराने संदेश की आयु आपको बताती है कि आप समय में कितने पीछे हैं, जो उपयोगकर्ता महसूस करते हैं।
- **प्रति queue एक संदेश टाइप रखें।** यह प्राप्तकर्ताओं को सरल और dead letters को समझने में आसान बनाता है।

## ज्ञात उपयोग

- Amazon SQS मानक और FIFO queues, visibility timeouts और dead letter queues तक redrive policies के साथ।
- Azure Service Bus queues, peek-lock receive, क्रमबद्ध प्रसंस्करण के लिए sessions, और डुप्लिकेट पहचान के साथ।
- कई उपभोक्ताओं वाली RabbitMQ queues, जहाँ broker हर संदेश एक उपभोक्ता को पहुँचाता है और स्वीकृति माँगता है।
- Java एप्लिकेशन सर्वरों में Jakarta Messaging `Queue` गंतव्य।
- Sidekiq, Celery, और BullMQ जैसे पृष्ठभूमि job सिस्टम ऊपर एक job-उन्मुख API वाले point-to-point चैनल हैं।

## संबंधित पैटर्न

- [मैसेज चैनल](../मैसेज-चैनल/): सामान्य अवधारणा; point-to-point इसके दो मूल डिलीवरी अर्थों में से एक है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): दूसरा मूल अर्थ, हर सदस्य को एक कॉपी पहुँचाते हुए।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): एक point-to-point चैनल पर कई प्राप्तकर्ता, भार साझा करते हुए।
- [कमांड मैसेज](../कमांड-मैसेज/): वह प्रकार का संदेश जो आमतौर पर एक point-to-point चैनल पर यात्रा करता है।
- [क्यू-आधारित लोड लेवलिंग](../क्यू-आधारित-लोड-लेवलिंग/): काम के अचानक भार को सुचारू करने के लिए एक queue को buffer के रूप में उपयोग करता है।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): फिर से पहुँचाए संदेशों को हानिरहित बनाता है।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): जहाँ संदेश जाते हैं जब कोई प्राप्तकर्ता उन्हें संसाधित नहीं कर सकता।
- [पोलिंग कंज़्यूमर](../पोलिंग-कंज़्यूमर/): वह receive loop जिसे अधिकांश queue क्लाइंट उपयोग करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 4, “Messaging Channels”।
- Gregor Hohpe और Bobby Woolf, “Point-to-Point Channel”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PointToPointChannel.html>
- Microsoft, “Competing Consumers pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers>
- Microsoft, “Queue-Based Load Leveling pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/queue-based-load-leveling>
- Microsoft, “Service Bus queues, topics, and subscriptions”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Amazon Web Services, “Amazon SQS visibility timeout”। <https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-visibility-timeout.html>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained”। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 11 message queues की लॉग-आधारित brokers से तुलना करता है।
- Wikipedia, “Message queue”। <https://en.wikipedia.org/wiki/Message_queue>
