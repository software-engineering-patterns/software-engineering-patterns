---
title: कोरिलेशन आइडेंटिफ़ायर
slug: कोरिलेशन-आइडेंटिफ़ायर
category: enterprise-integration
kind: pattern
summary: हर उत्तर या अनुवर्ती संदेश एक आइडेंटिफ़ायर ढोता है जो उसे उस अनुरोध या बातचीत से बाँधता है जिससे वह संबंधित है, ताकि प्राप्तकर्ता उनका मिलान कर सके।
aliases:
  - कोरिलेशन आइडेंटिफ़ायर
  - सहसंबंध पहचानकर्ता
  - Correlation Identifier
  - Correlation ID
tags:
  - messaging
  - integration
  - request-reply
  - observability
related:
  - रिक्वेस्ट-रिप्लाई
  - रिटर्न-एड्रेस
  - एग्रीगेटर
  - प्रोसेस-मैनेजर
  - सागा
  - मैसेज-सीक्वेंस
  - आइडेम्पोटेंसी-की
  - डिस्ट्रिब्यूटेड-ट्रेसिंग
---
# कोरिलेशन आइडेंटिफ़ायर

## सारांश

एक correlation identifier एक संदेश header में ढोया गया एक मान है जो बताता है कि यह संदेश किस पहले के संदेश, या किस बड़ी बातचीत, से संबंधित है। अपने क्लासिक रूप में, अनुरोधकर्ता हर अनुरोध को एक अद्वितीय आइडेंटिफ़ायर देता है और उत्तरदाता उसे उत्तर में कॉपी करता है, ताकि अनुरोधकर्ता बता सके कि कौन सा उत्तर किस अनुरोध का जवाब है। वही विचार एक बिज़नेस ट्रांज़ैक्शन के हर संदेश को एक साथ बाँधने तक बढ़ता है, जो लंबे asynchronous प्रवाहों को संसाधित और debug करना संभव बनाता है।

## अन्य नाम

सहसंबंध पहचान (correlation ID)। संदेश प्रणालियों की प्रोग्रामिंग इंटरफ़ेस इसे सीधे नाम देती हैं: जकार्ता मैसेजिंग में `JMSCorrelationID`, एएमक्यूपी में `correlation-id`, और एज़्योर सर्विस बस में `CorrelationId`।

## उद्देश्य

एक अनुरोधकर्ता को जिसने कई अनुरोध भेजे हैं, हर उत्तर को उस अनुरोध से मिलाने दें जिसका वह जवाब देता है, और अधिक सामान्य रूप से किसी भी प्राप्तकर्ता को एक संदेश को उस बातचीत से जोड़ने दें जिसका वह हिस्सा है।

## समस्या

आपकी checkout सर्विस [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) का पालन करते हुए एक message broker पर एक pricing सर्विस को quote अनुरोध भेजती है। एक अकेले checkout इंस्टेंस के शिखर पर 300 अलग ख़रीदारों के लिए 300 quote अनुरोध चल रहे हैं। उत्तर इंस्टेंस की उत्तर queue पर उस क्रम में आते हैं जिसमें pricing उन्हें पूरा करती है, जो भेजे जाने का क्रम नहीं है: चालीस आइटम वाला एक cart एक आइटम वाले cart से अधिक समय लेता है। कुछ अनुरोध time out होते हैं और उनके उत्तर देर से आते हैं। कुछ उत्तर डुप्लिकेट हैं, क्योंकि broker ने एक pricing इंस्टेंस के बीच में crash होने के बाद एक अनुरोध फिर से पहुँचाया।

हर उत्तर कहता है “कुल: 258.00”। यह किस ख़रीदार के लिए है? उत्तर में ऐसी किसी चीज़ के बिना जो अनुरोध की ओर वापस इशारा करे, checkout इंस्टेंस नहीं जान सकता।

समस्या उत्तरों से आगे बढ़ती है। एक ऑर्डर checkout, भुगतान, इन्वेंटरी, और शिपिंग से गुज़रता है, कई मिनटों में एक दर्जन संदेशों के रूप में। जब एक ग्राहक कॉल करके कहता है कि ऑर्डर अटका है, तो सहायता टीम पाँच सर्विस के लॉग खोजती है। उस प्रवाह के हर संदेश पर एक साझा आइडेंटिफ़ायर के बिना, कहानी को एक साथ जोड़ने का कोई तरीक़ा नहीं।

## संदर्भ और प्रभावी कारक

- **उत्तर क्रम से बाहर आते हैं।** उत्तरदाता समानांतर और अलग गतियों पर काम करते हैं, इसलिए आगमन क्रम कुछ नहीं बताता।
- **कई बातचीत एक चैनल साझा करती हैं।** एक उत्तर queue या इवेंट stream एक साथ कई अनुरोधों के संदेश ढोती है।
- **अनुरोधकर्ताओं को सफ़ाई करनी होगी।** पहले ही time out हुए अनुरोध के लिए एक उत्तर को पहचाना और गिराया जाना चाहिए, किसी दूसरे अनुरोध के उत्तर के रूप में ग़लत नहीं समझा जाना चाहिए।
- **बातचीत कई hops में फैली हैं।** एक बिज़नेस ट्रांज़ैक्शन में कई संदेश और सर्विस शामिल हो सकती हैं, जिनमें से हर एक को जानना है कि वह किस ट्रांज़ैक्शन की सेवा करता है।
- **आइडेंटिफ़ायर पर्याप्त अद्वितीय होने चाहिए।** एक ही आइडेंटिफ़ायर वाले दो अनुरोध एक ख़रीदार को दूसरे का quote दिखाते हैं।
- **asynchronous प्रवाहों को debug करना कठिन है।** अनुसरण करने को कोई call stack न होने पर, संदेशों में आइडेंटिफ़ायर ही खींचने को एकमात्र धागा हैं।

## समाधान

हर अनुरोध को एक अद्वितीय आइडेंटिफ़ायर दें। उत्तरदाता उस आइडेंटिफ़ायर को उत्तर पर एक correlation identifier header में कॉपी करता है। जब एक उत्तर आता है, तो अनुरोधकर्ता correlation identifier से बकाया अनुरोध देखता है और उसे पूरा करता है।

Hohpe और Woolf मान के लिए दो आम विकल्प वर्णित करते हैं। उत्तरदाता अनुरोध के अपने message identifier को उत्तर के correlation identifier में कॉपी कर सकता है, या अनुरोधकर्ता अनुरोध पर एक स्पष्ट correlation identifier सेट कर सकता है, जिसे उत्तरदाता आगे कॉपी करता है। मान एक बिज़नेस key भी हो सकता है, जैसे एक ऑर्डर नंबर, जब वह स्वाभाविक रूप से बातचीत की पहचान करता है। Chris Richardson की *Microservices Patterns* microservices के बीच asynchronous request/response के लिए वही तंत्र वर्णित करती है: command message एक message identifier और एक उत्तर चैनल ढोता है, और उत्तर का correlation identifier अनुरोध का message identifier रखता है।

सरल उत्तरों से आगे, एक correlation identifier एक पूरी बातचीत में पिरोया जा सकता है। एक संदेश संभालते समय बना हर संदेश आने वाले correlation identifier को कॉपी करता है, इसलिए बिज़नेस ट्रांज़ैक्शन के सभी संदेश उसे साझा करते हैं। कई टीमें एक causation identifier भी जोड़ती हैं: उस संदेश का message identifier जिसने सीधे इसे पैदा किया। साथ मिलकर वे आपको समूह (ऑर्डर 1042 के लिए सब कुछ) और श्रृंखला (यह शिपमेंट उस भुगतान के कारण बुक हुआ) दोनों देते हैं।

प्रतिभागी हैं:

- **अनुरोधकर्ता या आरंभकर्ता**: आइडेंटिफ़ायर निर्दिष्ट करता है और उसके अंतर्गत बकाया अनुरोध या बातचीत याद रखता है।
- **संदेश**: अपना अद्वितीय message identifier ढोता है और, जब वह एक पहले के संदेश से संबंधित है, एक correlation identifier।
- **उत्तरदाता या handler**: आइडेंटिफ़ायर को उत्तर में या परिणामस्वरूप भेजे किसी भी संदेश में कॉपी करता है।
- **Correlator**: वह कोड जो correlation identifier से स्टेट देखता है: एक लंबित-अनुरोध map, एक [एग्रीगेटर](../एग्रीगेटर/), एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/), या एक [सागा](../सागा/) इंस्टेंस।

पड़ोसियों को अलग रखें। एक message identifier एक संदेश के लिए अद्वितीय है; एक correlation identifier संदेशों को जोड़ता है। एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) एक तार्किक ऑपरेशन की पहचान करता है ताकि दोहराव पहचाने जा सकें, एक बातचीत की नहीं। एक [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/) एक बड़े संदेश के हिस्सों को फिर से जोड़ने के लिए एक आइडेंटिफ़ायर और एक स्थिति उपयोग करता है। [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) में एक trace identifier observability के लिए तकनीकी spans को सहसंबंधित करता है; एक correlation identifier एप्लिकेशन के अपने संदेश अनुबंध का हिस्सा है और व्यवहार चलाता है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Checkout
    participant P as Pricing
    C->>P: request A (messageId=a1)
    C->>P: request B (messageId=b2)
    P-->>C: reply (correlationId=b2)
    Note over C: pending[b2] resolved for shopper B
    P-->>C: reply (correlationId=a1)
    Note over C: pending[a1] resolved for shopper A
    P-->>C: duplicate reply (correlationId=a1)
    Note over C: no pending[a1]: drop and count
```

checkout दो अनुरोध भेजता है और हर एक को उसके message identifier के अंतर्गत दर्ज करता है। pricing पहले B का उत्तर देती है, `b2` को correlation identifier में कॉपी करते हुए, और checkout सही ख़रीदार का अनुरोध पूरा करता है। A का उत्तर अगला आता है और A पूरा करता है। A के लिए एक डुप्लिकेट उत्तर को कुछ लंबित नहीं मिलता, इसलिए checkout उसे ग़लत लागू करने के बजाय गिरा देता है।

## उदाहरण

उत्तरदाता-पक्ष कोड को शायद ही कभी एक नियम से अधिक चाहिए: आइडेंटिफ़ायर कॉपी करो। यह सहायक संभाले जा रहे संदेश से जाने वाले headers बनाता है, ताकि हर handler correlation को सुसंगत रूप से फैलाए।

```typescript
export interface MessageHeaders {
  messageId: string;      // unique to this message
  correlationId: string;  // shared by the whole conversation
  causationId?: string;   // the message that caused this one
  messageType: string;
  replyTo?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// Start a new conversation, for example when an HTTP request creates an order.
export function newConversation(messageType: string, correlationId?: string): MessageHeaders {
  const messageId = crypto.randomUUID();
  return { messageId, correlationId: correlationId ?? messageId, messageType };
}

// Continue a conversation: same correlation, new message, causation points at the parent.
export function followUp(parent: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: parent.correlationId,
    causationId: parent.messageId,
    messageType,
  };
}

// Reply to a request: correlate on the request's message id.
export function replyTo(request: MessageHeaders, messageType: string): MessageHeaders {
  return {
    messageId: crypto.randomUUID(),
    correlationId: request.messageId,
    causationId: request.messageId,
    messageType,
  };
}
```

एक भुगतान handler ऑर्डर बातचीत जारी रखता है। यह हर पंक्ति के साथ correlation identifier लॉग करता है और उसे अगले संदेश को आगे देता है।

```typescript
interface PaymentRequested { orderId: string; amountCents: number; currency: string }
interface PaymentCaptured { orderId: string; paymentId: string; amountCents: number }

interface Logger {
  info(message: string, fields: Record<string, unknown>): void;
}

declare const broker: Broker;
declare const log: Logger;
declare function capture(orderId: string, amountCents: number, currency: string): Promise<string>;

broker.consume("payments.commands", async (message) => {
  const fields = {
    correlationId: message.headers.correlationId,
    causationId: message.headers.causationId,
    messageId: message.headers.messageId,
  };
  const request = message.body as PaymentRequested;
  log.info("capturing payment", { ...fields, orderId: request.orderId });

  const paymentId = await capture(request.orderId, request.amountCents, request.currency);

  const captured: Message<PaymentCaptured> = {
    headers: followUp(message.headers, "payments.PaymentCaptured.v1"),
    body: { orderId: request.orderId, paymentId, amountCents: request.amountCents },
  };
  await broker.send("payments.events", captured);
  log.info("payment captured", { ...fields, paymentId });
});
```

एक orchestrator एक बिज़नेस key पर सहसंबंधित करता है। यहाँ ऑर्डर नंबर correlation identifier है, इसलिए हर आने वाला संदेश बिना किसी lookup टेबल के सही saga इंस्टेंस पर route किया जा सकता है।

```typescript
type OrderSagaState = "awaiting-payment" | "awaiting-stock" | "completed" | "canceled";

interface SagaStore {
  load(correlationId: string): Promise<{ state: OrderSagaState } | undefined>;
  save(correlationId: string, state: OrderSagaState): Promise<void>;
}

declare const sagas: SagaStore;

// Placing an order starts a conversation whose correlation id is the order number.
const start: Message<PaymentRequested> = {
  headers: newConversation("payments.RequestPayment.v1", "ord-1042"),
  body: { orderId: "ord-1042", amountCents: 25_800, currency: "USD" },
};
await sagas.save("ord-1042", "awaiting-payment");
await broker.send("payments.commands", start);

broker.consume("orders.saga-inbox", async (message) => {
  const saga = await sagas.load(message.headers.correlationId);
  if (!saga) {
    log.info("no saga for message; dropping", { correlationId: message.headers.correlationId });
    return;
  }
  if (message.headers.messageType === "payments.PaymentCaptured.v1" && saga.state === "awaiting-payment") {
    await sagas.save(message.headers.correlationId, "awaiting-stock");
    await broker.send("inventory.commands", {
      headers: followUp(message.headers, "inventory.ReserveStock.v1"),
      body: { orderId: message.headers.correlationId },
    });
  }
});
```

अब लॉग में `ord-1042` खोजना सर्विस के पार उस ऑर्डर का हर क़दम लौटाता है, और causation identifiers सटीक श्रृंखला फिर से बनाते हैं। [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) उदाहरण में लंबित-अनुरोध map दूसरा आम correlator है: यह उत्तर नियम का पालन करता है, जहाँ correlation identifier अनुरोध का message identifier है।

## कब उपयोग करें

- एक अनुरोधकर्ता के एक साझा उत्तर चैनल पर एक से अधिक अनुरोध चल रहे हैं, जो लगभग हमेशा होता है।
- उत्तर क्रम से बाहर, देर से, या एक से अधिक बार आ सकते हैं।
- एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/), [सागा](../सागा/), या [एग्रीगेटर](../एग्रीगेटर/) को आने वाले संदेशों को सही इंस्टेंस या समूह पर route करना होगा।
- आपको सहायता, ऑडिटिंग, या debugging के लिए कई सर्विस और संदेशों के पार एक बिज़नेस ट्रांज़ैक्शन ट्रेस करना है।
- अनुरोधों के एक batch के उत्तरों को एक रिपोर्ट या सारांश के लिए समूहबद्ध होना चाहिए, जैसे जब एक रात्रिकालीन job हर अनुरोध को अपने run identifier से टैग करता है।

## कब उपयोग न करें

- एक synchronous कॉल पहले से कनेक्शन के ज़रिए प्रतिक्रिया को अनुरोध से बाँधता है, जैसे एक HTTP response के साथ। मिलान के लिए एक correlation header जोड़ना कुछ नहीं जोड़ता (हालाँकि tracing के लिए एक फिर भी मदद कर सकता है)।
- आपको एक ही ऑपरेशन के retries deduplicate करने हैं। वह एक [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/) है: प्रति तार्किक ऑपरेशन एक key, प्रति बातचीत नहीं।
- आपको एक विभाजित संदेश के हिस्सों को क्रम से फिर से जोड़ना है। [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/) उपयोग करें, जो आइडेंटिफ़ायर में एक स्थिति और एक आकार जोड़ता है।
- एकमात्र लक्ष्य सर्विस के पार तकनीकी latency विश्लेषण है। मानक trace context (उदाहरण के लिए W3C `traceparent` header) और [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/) टूलिंग एक घरेलू header से बेहतर यह करते हैं।
- एकतरफ़ा इवेंट जिनकी संबंधित होने को कोई बातचीत नहीं। एक अलग-थलग इवेंट पर एक correlation identifier हानिरहित लेकिन अर्थहीन है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अनुरोधकर्ता क्रम, देरी, या दोहराव की परवाह किए बिना उत्तरों का मिलान करते हैं | हर handler को आइडेंटिफ़ायर फैलाना होगा; एक भुलक्कड़ handler श्रृंखला तोड़ता है |
| aggregators, sagas, और process managers को अपना स्टेट खोजने देता है | बिज़नेस-key आइडेंटिफ़ायर एक ही entity के बारे में बातचीत के पार टकरा सकते हैं |
| asynchronous प्रवाहों को लॉग में खोजने योग्य बनाता है | यादृच्छिक आइडेंटिफ़ायर कोई अर्थ नहीं ढोते, इसलिए उपयोगी होने के लिए उन्हें logging चाहिए |
| सस्ता: एक header, अधिकांश brokers द्वारा मूल रूप से समर्थित | tracing और idempotency keys से अतिव्यापी, जो टीमों को भ्रमित करता है |
| उत्तर handler को अनुरोधकर्ता से अलग होने देता है | timeouts लापता होने पर असीमित लंबित-अनुरोध maps memory लीक करते हैं |

केंद्रीय तनाव एक संकीर्ण और एक व्यापक अर्थ के बीच है। संकीर्ण रूप से, एक correlation identifier एक उत्तर को एक अनुरोध से मिलाता है, जो सटीक और आसान है। व्यापक रूप से, यह एक पूरी बातचीत को लेबल करता है, जो orchestration और debugging के लिए बेहद उपयोगी है, लेकिन केवल अगर हर घटक इसे ईमानदारी से कॉपी करे, और केवल अगर हर कोई सहमत हो कि “बातचीत” का क्या मतलब है। इसे स्पष्ट रूप से तय करें: अपने संदेश अनुबंध में परिभाषित करें कि कौन सा header बातचीत आइडेंटिफ़ायर ढोता है, कौन सा कारण, और कौन सा संदेश की अपनी पहचान, और प्रसार को हर handler में नहीं, एक साझा सहायक में लागू करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **broker का header उपयोग करें।** `JMSCorrelationID`, AMQP `correlation-id`, और Service Bus `CorrelationId` टूल द्वारा और Service Bus correlation filters जैसी फ़िल्टरिंग सुविधाओं द्वारा समझे जाते हैं।
- **आइडेंटिफ़ायर ठीक से जनरेट करें।** एक [universally unique identifier](https://en.wikipedia.org/wiki/Universally_unique_identifier) (UUID) या कोई दूसरी टकराव-प्रतिरोधी योजना उपयोग करें। प्रति इंस्टेंस counters restarts के बाद टकराते हैं।
- **बिज़नेस keys सावधानी से चुनें।** एक ऑर्डर नंबर एक बातचीत आइडेंटिफ़ायर के रूप में केवल तब काम करता है जब हर ऑर्डर की एक समय में उस टाइप की अधिकतम एक बातचीत हो। अन्यथा इसे किसी अद्वितीय चीज़ के साथ जोड़ें, जैसे `ord-1042:refund-2`।
- **हर रास्ते पर लंबित प्रविष्टियाँ हटाएँ।** सफलता, त्रुटि उत्तर, timeout, और भेजने की विफलता सभी को प्रविष्टि साफ़ करनी होगी, वरना map हमेशा बढ़ता है।
- **अज्ञात आइडेंटिफ़ायर को सामान्य मानें।** देर से और डुप्लिकेट उत्तर आएँगे। उन्हें गिराएँ, लॉग करें, और गिनती ट्रैक करें।
- **एक जगह फैलाएँ।** `followUp` जैसा एक सहायक या एक messaging middleware हर handler लेखक से याद रखने को कहने से अधिक विश्वसनीय है।
- **tracing से जोड़ें।** correlation identifier को लॉग फ़ील्ड और span attributes में रखें, और उसके साथ trace context ढोएँ, ताकि बिज़नेस और तकनीकी दृश्य जुड़ें।

## ज्ञात उपयोग

- जकार्ता Messaging (पहले JMS) एक उत्तर को उसके अनुरोध से जोड़ने के लिए `JMSCorrelationID` header परिभाषित करता है।
- एएमक्यूपी 0-9-1 और AMQP 1.0 `message-id` और `correlation-id` properties परिभाषित करते हैं; RabbitMQ remote procedure call tutorial उत्तरों के मिलान के लिए `correlation_id` उपयोग करता है।
- एज़्योर सर्विस बस एक `CorrelationId` property और correlation filters देता है जो उससे संदेश route करते हैं।
- ईमेल threading उत्तरों को उन संदेशों से जोड़ने के लिए RFC 5322 में परिभाषित `Message-ID`, `In-Reply-To`, और `References` headers उपयोग करती है जिनका वे उत्तर देते हैं।
- एनसर्विसबस और मासट्रांज़िट जैसे messaging फ़्रेमवर्क message handlers के पार बातचीत और correlation identifiers स्वचालित रूप से फैलाते हैं।

## संबंधित पैटर्न

- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह आदान-प्रदान जिसमें correlation identifiers उत्तरों को अनुरोधों से मिलाते हैं।
- [रिटर्न एड्रेस](../रिटर्न-एड्रेस/): उत्तरदाता को बताता है कि उत्तर कहाँ भेजना है; correlation अनुरोधकर्ता को बताता है कि यह किस अनुरोध का उत्तर है।
- [एग्रीगेटर](../एग्रीगेटर/): संबंधित संदेशों को जोड़ने से पहले correlation identifier से समूहबद्ध करता है।
- [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/): संदेशों को सही प्रक्रिया इंस्टेंस पर route करने के लिए correlation उपयोग करता है।
- [सागा](../सागा/): प्रतिभागी उत्तरों और इवेंट को सही saga इंस्टेंस से सहसंबंधित करता है।
- [मैसेज सीक्वेंस](../मैसेज-सीक्वेंस/): एक विभाजित संदेश को फिर से जोड़ने के लिए एक आइडेंटिफ़ायर और एक स्थिति उपयोग करता है।
- [आइडेम्पोटेंसी की](../आइडेम्पोटेंसी-की/): deduplication के लिए एक ऑपरेशन की पहचान करता है, correlation से अलग काम।
- [डिस्ट्रिब्यूटेड ट्रेसिंग](../डिस्ट्रिब्यूटेड-ट्रेसिंग/): observability के लिए सर्विस के पार तकनीकी spans को सहसंबंधित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Correlation Identifier”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3 (asynchronous request/response) और अध्याय 4 (sagas)। <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, “Pattern: Distributed tracing”, microservices.io। <https://microservices.io/patterns/observability/distributed-tracing.html>
- Gregor Hohpe, “Your Coffee Shop Doesn't Use Two-Phase Commit”, 2005। एक रोज़मर्रा की asynchronous प्रक्रिया में correlation दिखाता है। <https://www.enterpriseintegrationpatterns.com/ramblings/18_starbucks.html>
- Microsoft, “Messages, payloads, and serialization”, Azure Service Bus दस्तावेज़ीकरण, message routing और correlation सहित। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- W3C, “Trace Context”, W3C Recommendation। <https://www.w3.org/TR/trace-context/>
- RabbitMQ, “Remote procedure call (RPC)” tutorial (JavaScript)। <https://www.rabbitmq.com/tutorials/tutorial-six-javascript>
- P. Resnick (संपादक), RFC 5322, “Internet Message Format”, IETF, 2008। `Message-ID`, `In-Reply-To`, और `References` परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc5322>
