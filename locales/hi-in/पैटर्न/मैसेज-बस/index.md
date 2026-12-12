---
title: मैसेज बस
slug: मैसेज-बस
category: enterprise-integration
kind: pattern
summary: एप्लिकेशन के एक समूह को एक साझा messaging रीढ़, एक साझा डेटा मॉडल, और कमांड और इवेंट का एक साझा समूह दें, ताकि उनमें से कोई भी दूसरों के ध्यान दिए बिना जोड़ा या हटाया जा सके।
aliases:
  - मैसेज बस
  - संदेश बस
  - Message Bus
  - Service bus
  - Integration bus
  - Event bus
tags:
  - messaging
  - integration
  - architecture
  - decoupling
related:
  - मैसेज-ब्रोकर
  - कैनोनिकल-डेटा-मॉडल
  - पब्लिश-सब्सक्राइब-चैनल
  - चैनल-अडैप्टर
  - मैसेजिंग-गेटवे
  - कमांड-मैसेज
  - इवेंट-मैसेज
  - इवेंट-ड्रिवन-आर्किटेक्चर
---
# मैसेज बस

## सारांश

एक Message Bus एक एकीकरण आर्किटेक्चर है जिसमें अलग एप्लिकेशन एक साझा messaging infrastructure के ज़रिए सहयोग करते हैं, एक साझा संदेश फ़ॉर्मेट और कमांड और इवेंट के एक साझा कैटलॉग पर सहमत होते हुए। हर एप्लिकेशन bus से एक बार जुड़ता है, अपने adapter या gateway के ज़रिए, बजाय हर उस दूसरे एप्लिकेशन से जिसकी उसे ज़रूरत है। नए एप्लिकेशन bus की भाषा बोलकर जुड़ते हैं; पुराने किसी और के बदले बिना अलग होते हैं।

## अन्य नाम

सर्विस बस (service bus), एकीकरण बस (integration bus), इवेंट बस (event bus)। [enterprise service bus](https://en.wikipedia.org/wiki/Enterprise_service_bus) (ESB) प्रोडक्ट का एक परिवार है जो इस विचार को लागू करता है, अक्सर ऊपर routing, रूपांतरण, और orchestration जोड़कर।

## उद्देश्य

कई स्वतंत्र एप्लिकेशन को अलग रहते हुए साथ काम करने दें, उन्हें point-to-point कनेक्शनों के जाल के बजाय एक साझा संचार रीढ़ और एक साझा शब्दावली देकर।

## समस्या

एक मध्यम आकार का खुदरा विक्रेता एक बार में एक एकीकरण करके बढ़ा है। ई-कॉमर्स साइट सीधे ऑर्डर प्रबंधन सिस्टम को कॉल करती है। ऑर्डर प्रबंधन गोदाम के लिए हर घंटे एक फ़ाइल लिखता है। गोदाम SOAP पर बिलिंग को कॉल करता है, बिलिंग FTP पर लेखांकन को इनवॉइस भेजता है, और ग्राहक सेवा इनमें से तीन सिस्टम को screen-scrape करती है। एक loyalty कार्यक्रम अगला है, और उसे ऑर्डर डेटा, returns डेटा, और ग्राहक डेटा चाहिए।

कनेक्शन गिनें। `n` एप्लिकेशन के साथ, point-to-point एकीकरण `n(n - 1)/2` links की ओर जाता है, हर एक का अपना protocol, फ़ॉर्मेट, त्रुटि प्रबंधन, और मालिक। हर नए एप्लिकेशन को कई नए links चाहिए। एक एप्लिकेशन के इंटरफ़ेस में हर बदलाव कई पुराने तोड़ता है। अब कोई पूरी तस्वीर नहीं बना सकता, और एकीकरण वह जगह हैं जहाँ अधिकांश outages शुरू होते हैं।

loyalty कार्यक्रम टीम अपना चौथा और पाँचवाँ कस्टम एकीकरण नहीं बनाना चाहती। वह एक बार कहना चाहती है, “जब भी कोई ऑर्डर दिया या लौटाया जाए मुझे बताओ”, और उत्तर पाना चाहती है जहाँ से भी वह आए।

## संदर्भ और प्रभावी कारक

- **एप्लिकेशन स्वतंत्र हैं।** वे अलग टीमों या विक्रेताओं द्वारा, अलग तकनीकों पर, अलग release कार्यक्रमों के साथ बने हैं।
- **एकीकरण आवश्यकताएँ बढ़ती रहती हैं।** हर नया सिस्टम कई मौजूदा से डेटा चाहता है।
- **Point-to-point एकीकरण गुणा होते हैं।** उनकी संख्या, और हर एक के लिए ज़रूरी ज्ञान, एप्लिकेशन की संख्या से तेज़ी से बढ़ता है।
- **साझा भाषा प्रयास लेती है।** टीमों के पार साझा संदेश फ़ॉर्मेट और अर्थों पर सहमत होना धीमा, राजनीतिक, और कभी पूरा न होने वाला है।
- **केंद्रीय infrastructure एक निर्भरता है।** एक रीढ़ से गुज़रने वाली हर चीज़ उस रीढ़ की उपलब्धता और क्षमता पर निर्भर है।
- **स्मार्ट infrastructure लॉजिक को आकर्षित करता है।** एक बार एक केंद्रीय घटक होने पर, उसमें routing, रूपांतरण, और बिज़नेस नियम डालने का दबाव होता है, जहाँ कम लोग उन्हें देख या टेस्ट कर सकते हैं।

## समाधान

तीन चीज़ें स्थापित करें जो मिलकर bus बनाती हैं:

1. **एक साझा messaging infrastructure।** एक तार्किक messaging सिस्टम (एक broker cluster, या bridged वालों का एक समूह) जिस तक हर एप्लिकेशन पहुँच सके, एक सुसंगत चैनल नामकरण योजना के साथ।
2. **एक साझा डेटा मॉडल।** bus पर संदेशों के लिए एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/), ताकि वेब दुकान से एक `OrderPlaced` और कॉल सेंटर से एक `OrderPlaced` एक जैसे दिखें।
3. **एक साझा कमांड और इवेंट समूह।** उन [कमांड मैसेज](../कमांड-मैसेज/) का एक कैटलॉग जो एप्लिकेशन भेज सकते हैं और उन [इवेंट मैसेज](../इवेंट-मैसेज/) का जो वे प्रकाशित कर सकते हैं, हर एक के मालिक और स्कीमा के साथ।

हर एप्लिकेशन bus से एक इंटरफ़ेस के ज़रिए जुड़ता है जिसे वह नियंत्रित करता है। messaging के लिए बने एप्लिकेशन एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) उपयोग करते हैं। जो एप्लिकेशन बदल नहीं सकते वे एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) से जुड़ते हैं जो उनके मूल मॉडल को canonical वाले में अनुवाद करता है। इवेंट [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) पर यात्रा करते हैं ताकि कोई भी संख्या में एप्लिकेशन प्रतिक्रिया दे सकें; कमांड उन्हें संभालने वाले एप्लिकेशन के स्वामित्व वाले point-to-point चैनलों पर यात्रा करती हैं।

प्रतिभागी हैं:

- **Bus infrastructure**: brokers और चैनल, साथ में नामकरण और पहुँच परिपाटियाँ।
- **संदेश कैटलॉग**: हर कमांड और इवेंट के लिए canonical स्कीमा, वर्ज़न किए और स्वामित्व वाले।
- **Bus endpoints**: प्रति एप्लिकेशन एक gateway या adapter।
- **एप्लिकेशन**: वे सिस्टम जो प्रकाशित, सदस्यता, भेजते, और संभालते हैं।
- **शासन**: जो भी नए संदेश टाइप और टूटने वाले बदलावों को स्वीकृत करता है।

bus की तुलना [मैसेज ब्रोकर](../मैसेज-ब्रोकर/) से करना सार्थक है, कैटलॉग में उसका सबसे निकटतम पड़ोसी। एक message broker एक केंद्रीय घटक है जो संदेश प्राप्त करता है और तय करता है कि वे कहाँ जाएँ, एक hub-and-spoke router जो routing लॉजिक रखता है। एक message bus समझौतों का एक आर्किटेक्चर है: साझा infrastructure, साझा फ़ॉर्मेट, साझा कमांड। एक bus अपने अंदर brokers उपयोग कर सकता है, और एक bus में कुछ routing घटक हो सकते हैं, लेकिन इसका मुख्य वादा यह है कि एप्लिकेशन साझा अनुबंध के अनुरूप होकर जुड़ या अलग हो सकते हैं, किसी और को बदले बिना। Martin Fowler और James Lewis ने आधुनिक प्राथमिकता को “smart endpoints and dumb pipes” के रूप में संक्षेपित किया: bus को सरल रखें और लॉजिक को एप्लिकेशन में रखें।

## संरचना

```mermaid
flowchart TB
    subgraph Apps[Applications]
        WEB[Web shop]
        OMS[Order management]
        WH[Warehouse, legacy]
        BILL[Billing]
        LOY[Loyalty program, new]
    end
    WEB -- gateway --> BUS
    OMS -- gateway --> BUS
    WH -- channel adapter --> BUS
    BILL -- gateway --> BUS
    LOY -- gateway --> BUS
    BUS[[Message bus: shared channels, canonical model, command and event catalog]]
```

हर एप्लिकेशन का ठीक एक कनेक्शन है, bus से। ऑर्डर प्रबंधन bus पर `OrderPlaced` प्रकाशित करता है। बिलिंग, गोदाम adapter, और नया loyalty कार्यक्रम हर एक उसकी सदस्यता लेते हैं, बिना ऑर्डर प्रबंधन के जाने कि कितने सदस्य हैं। जब loyalty कार्यक्रम आता है, तो और कुछ नहीं बदलता: वह अपना gateway जोड़ता है, जिन इवेंट की उसे ज़रूरत है उनकी सदस्यता लेता है, और किसी और के लिए जो परवाह करता है `PointsAwarded` प्रकाशित करना शुरू करता है।

## उदाहरण

एक एप्लिकेशन के दृष्टिकोण से, एक bus का हृदय एक टाइप्ड संदेश कैटलॉग और एक छोटा क्लाइंट है जो bus की परिपाटियाँ लागू करता है: चैनल नाम, envelopes, और इवेंट प्रकाशित करने और कमांड भेजने के बीच का अंतर। यह TypeScript क्लाइंट एक pluggable transport पर बना है ताकि वही कोड production में एक असली broker पर और टेस्ट में memory में चले।

```typescript
// The shared catalog: in practice a versioned package published from one repository.
export interface Money { amountCents: number; currency: string }

export type BusEvent =
  | { type: "sales.OrderPlaced.v1"; orderId: string; customerId: string; total: Money; placedAt: string }
  | { type: "sales.OrderReturned.v1"; orderId: string; refund: Money; returnedAt: string }
  | { type: "loyalty.PointsAwarded.v1"; customerId: string; points: number; reason: string };

export type BusCommand =
  | { type: "billing.CaptureInvoice.v1"; invoiceId: string; orderId: string; amount: Money }
  | { type: "warehouse.ReserveStock.v1"; orderId: string; lines: { sku: string; quantity: number }[] };

type Message = BusEvent | BusCommand;
type ByType<U extends Message, T extends U["type"]> = Extract<U, { type: T }>;

export interface Envelope<M extends Message = Message> {
  messageId: string;
  correlationId: string;
  source: string;
  occurredAt: string;
  message: M;
}

export interface Transport {
  publish(channel: string, envelope: Envelope): Promise<void>;
  subscribe(channel: string, group: string, handler: (envelope: Envelope) => Promise<void>): Promise<void>;
}

// Conventions in one place: events fan out on topics, commands go to the owner's queue.
const eventChannel = (type: string) => `bus.events.${type}`;
const commandChannel = (type: string) => `bus.commands.${type.split(".")[0]}`;

export class MessageBus {
  constructor(private readonly transport: Transport, private readonly applicationName: string) {}

  async publish(event: BusEvent, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(eventChannel(event.type), this.wrap(event, correlationId));
  }

  async send(command: BusCommand, correlationId: string = crypto.randomUUID()): Promise<void> {
    await this.transport.publish(commandChannel(command.type), this.wrap(command, correlationId));
  }

  async on<T extends BusEvent["type"]>(
    type: T,
    handler: (event: ByType<BusEvent, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    // Group per application: each application gets its own copy; instances share it.
    await this.transport.subscribe(eventChannel(type), this.applicationName, async (envelope) => {
      await handler(envelope.message as ByType<BusEvent, T>, envelope);
    });
  }

  async handle<T extends BusCommand["type"]>(
    type: T,
    handler: (command: ByType<BusCommand, T>, envelope: Envelope) => Promise<void>,
  ): Promise<void> {
    const owner = type.split(".")[0];
    if (owner !== this.applicationName) {
      throw new Error(`${this.applicationName} cannot handle ${type}; commands belong to ${owner}`);
    }
    await this.transport.subscribe(commandChannel(type), owner, async (envelope) => {
      if (envelope.message.type !== type) return; // the owner's queue carries all of its commands
      await handler(envelope.message as ByType<BusCommand, T>, envelope);
    });
  }

  private wrap(message: Message, correlationId: string): Envelope {
    return {
      messageId: crypto.randomUUID(),
      correlationId,
      source: this.applicationName,
      occurredAt: new Date().toISOString(),
      message,
    };
  }
}
```

यहाँ नया loyalty कार्यक्रम bus से जुड़ रहा है। इसे ऑर्डर या returns की मालिक टीमों से कुछ नहीं चाहिए: यह उनके प्रकाशित इवेंट की सदस्यता लेता है और अपने प्रकाशित करता है।

```typescript
declare const transport: Transport;
declare const pointsLedger: {
  award(customerId: string, points: number, sourceMessageId: string): Promise<boolean>;
  revokeForOrder(orderId: string, sourceMessageId: string): Promise<void>;
};

const bus = new MessageBus(transport, "loyalty");

await bus.on("sales.OrderPlaced.v1", async (order, envelope) => {
  const points = Math.floor(order.total.amountCents / 100); // one point per currency unit
  const awarded = await pointsLedger.award(order.customerId, points, envelope.messageId);
  if (awarded) {
    await bus.publish(
      { type: "loyalty.PointsAwarded.v1", customerId: order.customerId, points, reason: `order ${order.orderId}` },
      envelope.correlationId,
    );
  }
});

await bus.on("sales.OrderReturned.v1", async (returned, envelope) => {
  await pointsLedger.revokeForOrder(returned.orderId, envelope.messageId);
});
```

TypeScript टाइप हर एप्लिकेशन को कैटलॉग के विरुद्ध compile-time जाँच देते हैं, और `.v1` suffix एक टूटने वाले बदलाव को पुराने वर्ज़न के साथ `.v2` के रूप में ship होने देता है जबकि सदस्य migrate करते हैं। एक बहुभाषी संगठन में कैटलॉग एक भाषा-तटस्थ स्कीमा (JSON Schema, Avro, या Protocol Buffers) में परिभाषित होगा और हर भाषा में जनरेट होगा। infrastructure पक्ष पर, `bus.events.*` चैनल प्रति उपभोक्ता एप्लिकेशन एक सदस्यता वाले topics से मैप होते हैं, और `bus.commands.<owner>` चैनल केवल मालिक एप्लिकेशन द्वारा पढ़ी जाने वाली queues से मैप होते हैं।

## कब उपयोग करें

- कई एप्लिकेशन को डेटा साझा करना और एक-दूसरे की गतिविधि पर प्रतिक्रिया देनी है, और point-to-point links असहनीय हो रहे हैं।
- एप्लिकेशन समय के साथ जुड़ते और अलग होते हैं (अधिग्रहण, नए प्रोडक्ट, सेवानिवृत्ति), और आप चाहते हैं कि हर बदलाव स्थानीय हो।
- कई टीमें कई सिस्टम की मालिक हैं, और आप एक संदेश कैटलॉग का साझा स्वामित्व स्थापित कर सकते हैं।
- आपको अंतर-एप्लिकेशन ट्रैफ़िक को देखने, सुरक्षित करने, और ऑडिट करने के लिए एक अकेली जगह चाहिए।
- legacy और आधुनिक सिस्टम को सह-अस्तित्व में रहना होगा, adapters legacy वालों को एक साझा शब्दावली पर लाते हुए।

## कब उपयोग न करें

- स्थिर, सरल एकीकरणों वाले मुट्ठी भर एप्लिकेशन के लिए। दो सीधे links एक bus से आसान हैं।
- एक एप्लिकेशन या एक छोटी सर्विस के अंदर। एक प्रक्रिया-के-भीतर [मीडिएटर](../मीडिएटर/) या सादे फ़ंक्शन कॉल infrastructure के बिना काम करते हैं।
- जब संगठन एक साझा संदेश कैटलॉग पर सहमत नहीं हो सकता, या उसे बनाए नहीं रख सकता। साझा अर्थों के बिना एक bus बस ऊपर point-to-point एकीकरणों वाला एक साझा broker है।
- जब अधिकांश बातचीत synchronous queries हैं जिन्हें एक तत्काल उत्तर चाहिए। उनके लिए APIs उपयोग करें और bus को इवेंट और कमांड के लिए रखें।
- जब आप बिज़नेस लॉजिक, orchestration, और रूपांतरणों को स्वयं bus में डालने को ललचाते हैं। यह एक केंद्रीय monolith को फिर से बनाता है जिस पर हर टीम निर्भर है और जिसका कोई मालिक नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर एप्लिकेशन एक बार एकीकृत होता है, प्रति भागीदार एक बार नहीं | bus महत्वपूर्ण साझा infrastructure है जिसे अत्यधिक उपलब्ध होना चाहिए |
| एप्लिकेशन दूसरों को प्रभावित किए बिना जुड़ते और अलग होते हैं | एक canonical मॉडल को शासन चाहिए और यह बदलने में धीमा है |
| प्रकाशकों को अपने सदस्यों को जानने की ज़रूरत नहीं | अप्रत्यक्षता शुरू-से-अंत प्रवाहों को ट्रेस और debug करना कठिन बनाती है |
| सुरक्षा, निगरानी, और ऑडिटिंग के लिए सुसंगत परिपाटियाँ | साझा स्कीमा टीमों को शब्दावली स्तर पर जोड़ते हैं |
| legacy और नए सिस्टम adapters के ज़रिए एक शब्दावली साझा करते हैं | भारी ESB प्रोडक्ट बीच में लॉजिक को न्योता देते हैं |

केंद्रीय तनाव साझा समझौते और स्वतंत्र बदलाव के बीच है। bus एप्लिकेशन को कनेक्शन स्तर पर अलग करता है (कोई किसी को सीधे कॉल नहीं करता) उन्हें शब्दावली स्तर पर जोड़कर (हर कोई canonical भाषा बोलता है)। यह सौदा आमतौर पर फ़ायदेमंद है, क्योंकि शब्दावली कनेक्शनों से धीमी बदलती है, लेकिन केवल अगर शब्दावली छोटी, वर्ज़न की हुई, और स्वामित्व वाली रहे। pipes को मूर्ख रखें, लॉजिक को एप्लिकेशन में रखें, संदेशों को संपादित करने के बजाय उनका वर्ज़न करें, और हर इवेंट का मालिक उस एप्लिकेशन को बनने दें जो जानता है कि वह कब होता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हर संदेश टाइप का मालिक बनें।** कैटलॉग में हर कमांड और इवेंट को उस एक एप्लिकेशन का नाम देना चाहिए जो उसे परिभाषित करता है। स्वामित्व उत्तर देता है “यह स्कीमा कौन बदल सकता है?”
- **वर्ज़न करें, संपादित नहीं।** जोड़ने वाले बदलाव जगह पर रह सकते हैं; टूटने वाले बदलावों को एक नए चैनल पर एक नया वर्ज़न मिलता है, और सदस्यों के चले जाने के बाद पुराना retire होता है।
- **कमांड को इवेंट से अलग करें।** कमांड का एक handler होता है और वे इरादा व्यक्त करती हैं (“इस इनवॉइस को capture करो”)। इवेंट के कोई भी संख्या में सदस्य होते हैं और वे तथ्य बताते हैं (“ऑर्डर दिया गया”)। उन्हें मिलाना स्वामित्व को धुंधला करता है।
- **tracing metadata शामिल करें।** हर envelope में message identifier, correlation identifier, सोर्स, और समय अंतर-एप्लिकेशन debugging को संभव बनाते हैं। CloudEvents जैसे मानक फ़ॉर्मेट मदद कर सकते हैं।
- **कम-से-कम-एक-बार के लिए डिज़ाइन करें।** अधिकांश buses विफलताओं के बाद फिर से पहुँचाती हैं। handlers को message identifier पर deduplicate करना चाहिए, जैसा ऊपर loyalty ledger करता है।
- **एक [कंट्रोल बस](../कंट्रोल-बस/) दें।** संचालन (उपभोक्ताओं को रोकना, चैनलों का निरीक्षण, संदेशों को replay करना) अपने प्रबंधन चैनल के हक़दार हैं।
- **विशाल साझा मॉडल से बचें।** पूरे उद्यम का एक canonical मॉडल कभी पूरा नहीं होता। केवल वही मॉडल करें जो एप्लिकेशन सीमाओं को पार करता है, और हर एप्लिकेशन को अपना आंतरिक मॉडल रखने दें।

## ज्ञात उपयोग

- एंटरप्राइज़ सर्विस बस प्रोडक्ट, जैसे MuleSoft का Mule runtime और Apache ServiceMix, ऊपर routing और रूपांतरण सुविधाओं के साथ bus लागू करते हैं।
- एज़्योर सर्विस बस और अमेज़न EventBridge प्रबंधित messaging रीढ़ देते हैं जिन पर संगठन topics, queues, और नियमों की buses बनाते हैं।
- डॉटनेट लाइब्रेरी NServiceBus और MassTransit एप्लिकेशन को RabbitMQ और Azure Service Bus जैसे brokers पर कमांड, इवेंट, और परिपाटियों वाला एक bus abstraction देती हैं।
- अपाचे काफ़्का एक इवेंट रीढ़ के रूप में व्यापक रूप से उपयोग होता है, एक schema registry साझा कैटलॉग के रूप में कार्य करते हुए।

## संबंधित पैटर्न

- [मैसेज ब्रोकर](../मैसेज-ब्रोकर/): एक केंद्रीय routing hub; एक bus साझा infrastructure और समझौतों का व्यापक आर्किटेक्चर है।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): वह साझा शब्दावली जो bus को काम करवाती है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): इवेंट हर इच्छुक एप्लिकेशन तक कैसे पहुँचते हैं।
- [चैनल अडैप्टर](../चैनल-अडैप्टर/): उन एप्लिकेशन को जोड़ता है जो मूल रूप से bus से बात नहीं कर सकते।
- [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/): आपके स्वामित्व वाले एप्लिकेशन bus से कैसे जुड़ते हैं।
- [कमांड मैसेज](../कमांड-मैसेज/): कार्य के लिए bus के अनुरोध, हर एक का एक handler।
- [इवेंट मैसेज](../इवेंट-मैसेज/): तथ्यों की bus की घोषणाएँ, किसी भी संख्या में सदस्यों के लिए।
- [इवेंट-ड्रिवन आर्किटेक्चर](../इवेंट-ड्रिवन-आर्किटेक्चर/): वह आर्किटेक्चरल शैली जिसकी अधिकांश आधुनिक buses सेवा करती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message Bus”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBus.html>
- David A. Chappell, *Enterprise Service Bus*, O'Reilly, 2004।
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। “smart endpoints and dumb pipes” का स्रोत। <https://martinfowler.com/articles/microservices.html>
- Microsoft, “Publisher-Subscriber pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Microsoft, “Asynchronous messaging options”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/guide/technology-choices/messaging>
- Chris Richardson, “Pattern: Messaging”, microservices.io। <https://microservices.io/patterns/communication-style/messaging.html>
- CloudEvents विनिर्देश, Cloud Native Computing Foundation। <https://cloudevents.io/>
- Wikipedia, “Enterprise service bus”। <https://en.wikipedia.org/wiki/Enterprise_service_bus>
