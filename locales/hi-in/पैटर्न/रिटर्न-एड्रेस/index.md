---
title: रिटर्न एड्रेस
slug: रिटर्न-एड्रेस
category: enterprise-integration
kind: pattern
summary: अनुरोध संदेश उस चैनल का पता ढोता है जहाँ उत्तर जाना चाहिए, ताकि एक उत्तरदाता किसी भी अनुरोधकर्ता को उसे पहले से जाने बिना उत्तर दे सके।
aliases:
  - रिटर्न एड्रेस
  - वापसी पता
  - Return Address
  - Reply-To
tags:
  - messaging
  - integration
  - routing
  - request-reply
related:
  - रिक्वेस्ट-रिप्लाई
  - कोरिलेशन-आइडेंटिफ़ायर
  - रूटिंग-स्लिप
  - सर्विस-एक्टिवेटर
  - मैसेजिंग-गेटवे
  - अमान्य-मैसेज-चैनल
  - डेड-लेटर-चैनल
  - मैसेज-राउटर
---
# रिटर्न एड्रेस

## सारांश

एक return address एक अनुरोध संदेश पर एक header है जो उस चैनल का नाम देता है जहाँ उत्तर भेजा जाना चाहिए। उत्तरदाता उसे पढ़ता है और अपना उत्तर वहाँ भेजता है, एक स्थिर, hard-coded उत्तर चैनल के बजाय। यह एक उत्तरदाता को कई अनुरोधकर्ताओं की सेवा करने देता है, हर अनुरोधकर्ता को चुनने देता है कि उसके उत्तर कहाँ पहुँचें, और यहाँ तक कि एक अनुरोधकर्ता को उत्तर को पूरी तरह एक अलग घटक की ओर निर्देशित करने देता है।

## अन्य नाम

उत्तर-पता (Reply-To), वह नाम जिसे अधिकांश messaging APIs उपयोग करती हैं (Jakarta Messaging में `JMSReplyTo`, Advanced Message Queuing Protocol (AMQP) में `reply_to`, Azure Service Bus में `ReplyTo`) और ईमेल में `Reply-To` header।

## उद्देश्य

उत्तरदाता को बताएँ कि उत्तर कहाँ भेजना है, ताकि उत्तरदाता उन्हें कॉल करने वाले एप्लिकेशन से स्वतंत्र रहें।

## समस्या

आपकी credit check सर्विस एक प्रश्न का उत्तर देती है: क्या यह बिज़नेस ग्राहक इस आकार का ऑर्डर उधार पर दे सकता है? तीन अलग एप्लिकेशन इससे पूछते हैं।

- ऑनलाइन ऑर्डरिंग सर्विस checkout के दौरान पूछती है। यह दस इंस्टेंस चलाती है, जिनमें से हर एक को अपने उत्तर चाहिए, क्योंकि हर एक प्रतीक्षारत ग्राहक को memory में रखता है।
- बिक्री प्रतिनिधियों का customer relationship management (CRM) टूल पूछता है जब एक प्रतिनिधि एक बड़ा quote तैयार करता है। इसके उत्तर CRM की अपनी queue पर आने चाहिए।
- एक रात्रिकालीन खाता समीक्षा job हर सक्रिय खाते के बारे में पूछता है। यह चाहता है कि उत्तर स्वयं को नहीं बल्कि एक परिणाम aggregator को जाएँ जो एक रिपोर्ट बनाता है।

credit सर्विस का पहला वर्ज़न हर उत्तर `credit.replies` पर भेजता है। अब ऑर्डरिंग इंस्टेंस एक-दूसरे के उत्तर और CRM के प्राप्त करते हैं, और उन्हें फ़िल्टर या आगे भेजना पड़ता है। CRM जोड़ने का मतलब था credit सर्विस में एक कोड बदलाव ताकि उसके उत्तर कहीं और भेजे जाएँ, किसने पूछा इसके बारे में किसी अनुमान के आधार पर। रात्रिकालीन job एक और विशेष मामले के बिना असंभव है।

credit सर्विस को यह जानने की ज़रूरत नहीं होनी चाहिए कि उसके कॉलर कौन हैं या वे कैसे deploy हैं। इसका काम प्रश्न का उत्तर देना और उत्तर को वहाँ रखना है जहाँ पूछने वाला चाहता है।

## संदर्भ और प्रभावी कारक

- **उत्तरदाताओं को पुनः उपयोग योग्य होना चाहिए।** एक सर्विस जो अपने कॉलरों के उत्तर चैनल hard-code करती है, जब भी एक नया कॉलर प्रकट होता है उसे बदलना पड़ता है।
- **अनुरोधकर्ता अपनी topology जानते हैं।** केवल कॉलर जानता है कि उत्तर एक इंस्टेंस queue, एक साझा queue, या किसी दूसरे घटक पर जाने चाहिए।
- **संदेश कोई अंतर्निहित मूल नहीं ढोते।** एक TCP कनेक्शन के विपरीत, एक queue से निकाले संदेश का भेजने वाले तक कोई अंतर्निहित वापसी पथ नहीं।
- **उत्तर चैनल अस्थायी हो सकते हैं।** कई अनुरोधकर्ता प्रति इंस्टेंस या प्रति session एक अल्पकालिक queue बनाते हैं, जिसका नाम पहले से ज्ञात नहीं।
- **एक कॉलर-प्रदत्त पता इनपुट है।** अगर एक हमलावर या एक बग इसे सेट कर सकता है, तो उत्तरदाता डेटा ग़लत जगह भेज सकता है।
- **कुछ अनुरोधों को उत्तर की ज़रूरत नहीं।** उत्तरदाता को समझदारी से व्यवहार करना होगा जब कोई पता न दिया गया हो।

## समाधान

अनुरोधकर्ता अपने चुने उत्तर चैनल का पता अनुरोध संदेश के एक header में रखता है। उत्तरदाता, जब उसके पास एक परिणाम होता है, उस header को पढ़ता है और उत्तर नामित चैनल पर भेजता है। उत्तरदाता में इसका कोई ज्ञान नहीं कि उत्तर कहाँ जाते हैं; वह बस हर अनुरोध पर दिए निर्देशों का पालन करता है।

नाम एक काग़ज़ी पत्र पर वापसी पते से आता है: जो भी पत्र का उत्तर देता है उसे भेजने वाले को पहले से जानने की ज़रूरत नहीं, क्योंकि लिफ़ाफ़ा बताता है कि वापस कहाँ लिखना है। पते का अनुरोधकर्ता का अपना होना भी ज़रूरी नहीं। एक अनुरोधकर्ता उत्तरों को किसी दूसरे एप्लिकेशन की ओर निर्देशित कर सकता है जो उन्हें संसाधित करेगा, जो पूछने वाले घटक को उत्तर संभालने वाले घटक से अलग करता है।

प्रतिभागी हैं:

- **अनुरोधकर्ता**: उत्तर चैनल चुनता है और उसका पता अनुरोध पर लगाता है।
- **अनुरोध संदेश**: एक header में return address ढोता है, आमतौर पर एक [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/) के साथ।
- **उत्तरदाता**: return address पढ़ता है और उत्तर वहाँ भेजता है। यह आमतौर पर एक [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/) या एक सर्विस के चारों ओर एक सामान्य उत्तर आवरण है।
- **उत्तर चैनल**: header में नामित गंतव्य। यह अनुरोधकर्ता या एक तृतीय पक्ष का हो सकता है।

एक return address उत्तर देता है “उत्तर कहाँ जाना चाहिए?” correlation identifier उत्तर देता है “यह उत्तर किस अनुरोध के लिए है?” अधिकांश [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/) डिज़ाइनों को दोनों चाहिए।

यह routing पैटर्न से भी भिन्न है। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) प्रसंस्करण क़दमों का एक पूरा यात्रा-कार्यक्रम ढोता है, और हर क़दम संदेश को अगले तक आगे भेजता है। एक [मैसेज राउटर](../मैसेज-राउटर/) नियमों या सामग्री से गंतव्य तय करता है। एक return address सबसे सरल मामला है: एक गंतव्य, भेजने वाले द्वारा चुना, उत्तर के लिए एक बार उपयोग किया।

## संरचना

```mermaid
flowchart LR
    O[Ordering instance 4] -->|replyTo=ordering.4.replies| Q((credit.requests))
    C[CRM tool] -->|replyTo=crm.credit-replies| Q
    N[Nightly review job] -->|replyTo=accounts.review-results| Q
    Q --> S[Credit check service]
    S -->|reply| R1((ordering.4.replies))
    S -->|reply| R2((crm.credit-replies))
    S -->|reply| R3((accounts.review-results))
    R3 --> A[Review results aggregator]
```

तीनों अनुरोधकर्ता एक ही अनुरोध queue पर भेजते हैं। credit सर्विस हर अनुरोध को एक ही तरह संभालती है, फिर उत्तर को उस चैनल पर भेजती है जिसका अनुरोध ने नाम दिया। ऑर्डरिंग इंस्टेंस 4 को केवल अपने उत्तर मिलते हैं। CRM को अपनी queue पर अपने उत्तर मिलते हैं। रात्रिकालीन job के उत्तर एक aggregator को जाते हैं, जिससे job सीधे कभी नहीं सुनता।

## उदाहरण

उत्तरदाता पक्ष return address पढ़ता है, उसे एक नीति के विरुद्ध जाँचता है, और उत्तर वहाँ भेजता है। अमान्य पते वाले अनुरोध मोड़ दिए जाते हैं, उत्तर नहीं दिए जाते।

```typescript
export interface MessageHeaders {
  messageId: string;
  messageType: string;
  replyTo?: string;
  correlationId?: string;
}

export interface Message<T = unknown> {
  headers: MessageHeaders;
  body: T;
}

export interface Broker {
  send(channel: string, message: Message): Promise<void>;
  consume(channel: string, handler: (message: Message) => Promise<void>): void;
}

// A caller-supplied destination is untrusted input.
export interface ReturnAddressPolicy {
  allows(address: string): boolean;
}

export class PrefixPolicy implements ReturnAddressPolicy {
  constructor(private readonly allowedPrefixes: readonly string[]) {}
  allows(address: string): boolean {
    return /^[a-z0-9.-]+$/.test(address) && this.allowedPrefixes.some((p) => address.startsWith(p));
  }
}

export interface CreditCheckRequest {
  customerId: string;
  amountCents: number;
  currency: string;
}

export interface CreditDecision {
  customerId: string;
  approved: boolean;
  availableCreditCents: number;
  reason?: string;
}

export class CreditCheckReplier {
  constructor(
    private readonly broker: Broker,
    private readonly policy: ReturnAddressPolicy,
    private readonly decide: (request: CreditCheckRequest) => Promise<CreditDecision>,
  ) {}

  start(requestChannel: string): void {
    this.broker.consume(requestChannel, (message) => this.onRequest(message));
  }

  private async onRequest(request: Message): Promise<void> {
    const { replyTo, messageId, correlationId } = request.headers;

    if (replyTo === undefined) {
      // No return address: nobody wants an answer. Decide anyway if it has side effects; here it does not.
      return;
    }
    if (!this.policy.allows(replyTo)) {
      await this.broker.send("credit.invalid-requests", request);
      return;
    }

    const decision = await this.decide(request.body as CreditCheckRequest);
    await this.broker.send(replyTo, {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CreditDecision.v1",
        correlationId: correlationId ?? messageId,
      },
      body: decision,
    });
  }
}
```

अनुरोधकर्ता अपने पते चुनते हैं। ध्यान दें कि रात्रिकालीन job उत्तर एक अलग एप्लिकेशन को भेजता है।

```typescript
declare const broker: Broker;
declare const instanceId: string;
declare function evaluateCredit(request: CreditCheckRequest): Promise<CreditDecision>;
declare function activeAccounts(): AsyncIterable<{ customerId: string; exposureCents: number }>;

// Credit service: knows nothing about its callers.
new CreditCheckReplier(
  broker,
  new PrefixPolicy(["ordering.", "crm.", "accounts."]),
  evaluateCredit,
).start("credit.requests");

// Ordering service instance: replies come back to this instance only.
async function requestCreditCheck(customerId: string, amountCents: number): Promise<string> {
  const messageId = crypto.randomUUID();
  await broker.send("credit.requests", {
    headers: {
      messageId,
      messageType: "credit.CheckCredit.v1",
      replyTo: `ordering.${instanceId}.replies`,
      correlationId: messageId,
    },
    body: { customerId, amountCents, currency: "USD" } satisfies CreditCheckRequest,
  });
  return messageId; // the caller waits for a reply with this correlation id
}

// Nightly review job: fire the requests, let the aggregator handle the answers.
async function runNightlyReview(runId: string): Promise<void> {
  for await (const account of activeAccounts()) {
    await broker.send("credit.requests", {
      headers: {
        messageId: crypto.randomUUID(),
        messageType: "credit.CheckCredit.v1",
        replyTo: "accounts.review-results",
        correlationId: `${runId}:${account.customerId}`,
      },
      body: { customerId: account.customerId, amountCents: account.exposureCents, currency: "USD" },
    });
  }
}
```

credit सर्विस CRM या रात्रिकालीन job को सपोर्ट करने के लिए कभी नहीं बदली। रात्रिकालीन job उत्तरों के लिए सुनता भी नहीं; `accounts.review-results` पर aggregator उनका उपभोग करता है और उन्हें एक रिपोर्ट में समूहबद्ध करने के लिए correlation identifier में run identifier का उपयोग करता है। पूछने को संभालने से अलग करना इस पैटर्न का वह हिस्सा है जिसे टीमें सबसे अधिक अनदेखा करती हैं।

## कब उपयोग करें

- एक उत्तरदाता कई अनुरोधकर्ताओं की सेवा करता है, या भविष्य में करेगा।
- अनुरोधकर्ता कई इंस्टेंस के रूप में चलते हैं, हर एक को अपने उत्तर चाहिए, या अस्थायी उत्तर queues उपयोग करते हैं जिनके नाम पहले से ज्ञात नहीं।
- उत्तर संसाधित करने वाला घटक अनुरोध भेजने वाले से अलग है, जैसे एक batch job जो एक [एग्रीगेटर](../एग्रीगेटर/) को डेटा देता है।
- आप चाहते हैं कि उत्तरदाता अपने कॉलरों की topology के ज्ञान के बिना deploy और टेस्ट योग्य हो।
- आप एक सामान्य request-reply परत बना रहे हैं, जैसे एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/), जिसे कई सर्विस साझा करती हैं।

## कब उपयोग न करें

- ठीक एक अनुरोधकर्ता और एक स्थिर उत्तर चैनल है, और यह नहीं बदलेगा। एक कॉन्फ़िगर किया उत्तर चैनल सरल है और कॉलर इनपुट सत्यापित करने से बचाता है।
- बातचीत एकतरफ़ा है। कोई उत्तर अपेक्षित न करने वाली कमांड और इवेंट को कोई return address नहीं ढोना चाहिए, ताकि उत्तरदाता ऐसे उत्तर भेजने में काम बर्बाद न करें जिन्हें कोई नहीं पढ़ता।
- संदेश को एक अंतिम गंतव्य से पहले कई प्रसंस्करण क़दमों से गुज़रना होगा। एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) उपयोग करें।
- उत्तर गंतव्यों को कॉलरों के बजाय केंद्रीय नीति (अनुपालन, डेटा निवास) से तय होना चाहिए। उत्तरों को प्लेटफ़ॉर्म टीम द्वारा नियंत्रित एक [मैसेज राउटर](../मैसेज-राउटर/) के ज़रिए route करें।
- transport पहले से एक वापसी पथ देता है, जैसे HTTP या gRPC responses के साथ। वहाँ एक reply-to header जोड़ना वही दोहराता है जो कनेक्शन करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उत्तरदाता कोड बदलावों के बिना किसी भी संख्या में अनुरोधकर्ताओं की सेवा करते हैं | उत्तर गंतव्य कॉलर-प्रदत्त इनपुट है जिसे सत्यापित करना होगा |
| अनुरोधकर्ता इंस्टेंस queues, साझा queues, या तृतीय-पक्ष handlers चुनते हैं | डिलीट या अस्थायी queues पर उत्तर विफल होते हैं और उन्हें एक fallback चाहिए |
| पूछने वाले घटक को उत्तर संभालने वाले से अलग करता है | प्रवाह ट्रेस करना कठिन है क्योंकि गंतव्य रन टाइम पर तय होते हैं |
| अस्थायी और गतिशील रूप से नामित उत्तर चैनलों के साथ काम करता है | उत्तरदाता को कई गंतव्यों पर भेजने की अनुमति चाहिए |
| अधिकांश brokers द्वारा समर्थित छोटा, मानक header | एक correlation identifier के बिना, अनुरोधकर्ता फिर भी उत्तरों का मिलान नहीं कर सकता |

केंद्रीय तनाव लचीलेपन और नियंत्रण के बीच है। हर अनुरोध को यह कहने देना कि उसका उत्तर कहाँ जाता है, उत्तरदाताओं को पुनः उपयोग योग्य और अनुरोधकर्ताओं को अपनी topology व्यवस्थित करने को स्वतंत्र बनाता है, लेकिन यह एक routing निर्णय कॉलर को सौंपता है। एक भरोसेमंद आंतरिक सिस्टम में यह लगभग हमेशा सही सौदा है। भरोसे की सीमाओं के पार, इसे सीमित करें: केवल ज्ञात गंतव्यों के एक समूह की अनुमति दें, उत्तरदाता की भेजने की अनुमतियों का दायरा सीमित करें, और अमान्य पतों वाले अनुरोधों को एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर route करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **broker का मानक header उपयोग करें।** एक कस्टम फ़ील्ड के बजाय `JMSReplyTo`, AMQP `reply-to` property, या Service Bus `ReplyTo` को प्राथमिकता दें, ताकि टूल और फ़्रेमवर्क उसे पहचानें।
- **पता सत्यापित करें।** syntax और एक allowlist जाँचें, और उत्तरदाता को केवल वही भेजने की अनुमतियाँ दें जिनकी उसे ज़रूरत है। वरना एक विकृत या दुर्भावनापूर्ण अनुरोध उत्तरदाता से डेटा कहीं भी भिजवा सकता है जहाँ वह पहुँच सकता है।
- **न पहुँचाए जा सकने वाले उत्तरों को संभालें।** एक अस्थायी उत्तर queue उसके अनुरोधकर्ता के मरने पर ग़ायब हो जाती है। भेजने की विफलता पकड़ें, उसे correlation identifier के साथ लॉग करें, और आगे बढ़ें; हमेशा के लिए पुनःप्रयास न करें या अनुरोध queue को न रोकें। कुछ टीमें ऐसे उत्तरों को एक [डेड लेटर चैनल](../डेड-लेटर-चैनल/) पर भेजती हैं।
- **तय करें कि लापता पते का क्या मतलब है।** आमतौर पर इसका मतलब “कोई उत्तर नहीं चाहिए” है। इसे दस्तावेज़ित करें, और अगर अनुरोध side effects वाली एक कमांड है तो फिर भी काम करें।
- **इसे correlation के साथ जोड़ें।** अनुरोध के correlation identifier (या message identifier) को उत्तर में कॉपी करें ताकि अनुरोधकर्ता उसका मिलान कर सके।
- **सीधे उत्तर तंत्रों पर विचार करें।** RabbitMQ का direct reply-to और NATS inbox subjects return addresses हैं जो असली queues बनाने से बचाते हैं।
- **कई पतों के साथ टेस्ट करें।** उत्तरदाता को वैध, अमान्य, और लापता पतों के साथ, और उत्तर भेजने में विफल होने वाले एक broker stub के साथ unit test करें।

## ज्ञात उपयोग

- जकार्ता Messaging (पहले JMS) `JMSReplyTo` header परिभाषित करता है, जो एक `Destination` रखता है, अक्सर अनुरोधकर्ता द्वारा बनाई एक `TemporaryQueue`।
- एएमक्यूपी 0-9-1 (RabbitMQ द्वारा उपयोग) और AMQP 1.0 एक `reply-to` संदेश property परिभाषित करते हैं। RabbitMQ का direct reply-to विशेष पता `amq.rabbitmq.reply-to` उपयोग करता है।
- नैट्स request-reply हर अनुरोध के उत्तर subject के रूप में एक अद्वितीय inbox subject सेट करता है।
- एज़्योर सर्विस बस संदेशों में उत्तरों को route करने के लिए `ReplyTo` और `ReplyToSessionId` properties हैं।
- ईमेल में RFC 5322 में परिभाषित `Reply-To` header है, जो एक मेल क्लाइंट को बताता है कि उत्तर कहाँ जाने चाहिए, `From` पते से स्वतंत्र। SMTP का reverse-path (bounce पता) डिलीवरी विफलताओं के लिए समान भूमिका निभाता है।

## संबंधित पैटर्न

- [रिक्वेस्ट-रिप्लाई](../रिक्वेस्ट-रिप्लाई/): वह बातचीत जिसमें एक return address उपयोग होता है।
- [कोरिलेशन आइडेंटिफ़ायर](../कोरिलेशन-आइडेंटिफ़ायर/): साथी header जो उत्तरों को अनुरोधों से मिलाता है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक बहु-क़दम यात्रा-कार्यक्रम ढोता है, जबकि एक return address एक गंतव्य ढोता है।
- [मैसेज राउटर](../मैसेज-राउटर/): भेजने वाले के निर्देश के बजाय नियमों से गंतव्य तय करता है।
- [सर्विस एक्टिवेटर](../सर्विस-एक्टिवेटर/): आमतौर पर return address पढ़ता है और एक सर्विस की ओर से उत्तर भेजता है।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): return address सेट करता है ताकि एप्लिकेशन कोड उसे कभी न देखे।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ अनुपयोगी return addresses वाले अनुरोध जाते हैं।
- [डेड लेटर चैनल](../डेड-लेटर-चैनल/): उन उत्तरों के लिए एक जगह जो पहुँचाए नहीं जा सकते।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-and-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Return Address”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ReturnAddress.html>
- Eclipse Foundation, *Jakarta Messaging 3.1* विनिर्देश, `JMSReplyTo` header सहित। <https://jakarta.ee/specifications/messaging/3.1/>
- OASIS, *Advanced Message Queuing Protocol (AMQP) Version 1.0*, Part 3: Messaging, message properties। <https://docs.oasis-open.org/amqp/core/v1.0/os/amqp-core-messaging-v1.0-os.html>
- RabbitMQ, “Direct Reply-to”। <https://www.rabbitmq.com/docs/direct-reply-to>
- Microsoft, “Messages, payloads, and serialization”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-messages-payloads>
- P. Resnick (संपादक), RFC 5322, “Internet Message Format”, IETF, 2008। `Reply-To` header परिभाषित करता है। <https://www.rfc-editor.org/rfc/rfc5322>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, अध्याय 3। <https://www.manning.com/books/microservices-patterns>
- Wikipedia, “Bounce address”। <https://en.wikipedia.org/wiki/Bounce_address>
