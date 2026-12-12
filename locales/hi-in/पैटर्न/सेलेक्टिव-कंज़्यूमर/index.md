---
title: सेलेक्टिव कंज़्यूमर
slug: सेलेक्टिव-कंज़्यूमर
category: enterprise-integration
kind: pattern
summary: एक उपभोक्ता जो संदेश गुणों पर मानदंड घोषित करता है ताकि messaging सिस्टम एक साझा चैनल से केवल वे संदेश पहुँचाए जो वह चाहता है।
aliases:
  - सेलेक्टिव कंज़्यूमर
  - चयनात्मक उपभोक्ता
  - Selective Consumer
  - Message Selector
  - Subscription Filter
tags:
  - messaging
  - filtering
  - routing
  - integration
  - eip
related:
  - मैसेज-फ़िल्टर
  - कंटेंट-आधारित-राउटर
  - डेटाटाइप-चैनल
  - पब्लिश-सब्सक्राइब-चैनल
  - प्रतिस्पर्धी-कंज़्यूमर
  - ड्यूरेबल-सब्सक्राइबर
  - मैसेज-डिस्पैचर
  - मैसेज-एक्सपायरेशन
---
# सेलेक्टिव कंज़्यूमर

## सारांश

एक selective consumer messaging सिस्टम को बताता है कि वह कौन से संदेश चाहता है, निर्माताओं द्वारा सेट header मानों पर एक expression का उपयोग करके, और केवल वही प्राप्त करता है। कई उपभोक्ता एक चैनल साझा कर सकते हैं, हर एक अपना टुकड़ा देखता है। जब broker चयन का मूल्यांकन करता है, तो अवांछित संदेश कभी नेटवर्क पार करके उपभोक्ता तक नहीं पहुँचते।

## अन्य नाम

संदेश चयनकर्ता (Message Selector, जकार्ता मैसेजिंग, पहले JMS, का शब्द और Enterprise Integration Patterns साइट पर पैटर्न के पृष्ठ का नाम)। cloud brokers में सदस्यता फ़िल्टर या filter policy।

## उद्देश्य

एक उपभोक्ता को एक व्यापक मिश्रण ढोने वाले चैनल से केवल उसके मानदंडों से मेल खाने वाले संदेश प्राप्त करने दें, मानदंडों के हर संयोजन के लिए एक अलग चैनल की आवश्यकता के बिना।

## समस्या

एक खुदरा विक्रेता हर ऑर्डर को एक `orders` topic पर प्रकाशित करता है। तीन टीमें उन ऑर्डर के उपसमूहों की परवाह करती हैं:

- यूरोपीय पूर्ति केंद्र EU को ship होने वाले ऑर्डर चाहता है।
- धोखाधड़ी समीक्षा 1,000 डॉलर से ऊपर के ऑर्डर और मूल्य की परवाह किए बिना हर marketplace ऑर्डर चाहती है।
- गिफ़्ट-रैपिंग सर्विस उपहार विकल्पों वाले ऑर्डर चाहती है।

पहले दृष्टिकोण ने हर टीम को सब कुछ की सदस्यता दी। हर सर्विस ने पूरी ऑर्डर बौछार प्राप्त की, हर payload deserialize किया, कुछ फ़ील्ड जाँचे, और जो प्राप्त किया उसका 80 से 95 प्रतिशत फेंक दिया। यूरोपीय सर्विस उन अमेरिकी ऑर्डर पर क्षेत्र-पार bandwidth का भुगतान कर रही थी जिन्हें उसने कभी उपयोग नहीं किया। फिर ऑर्डर body में एक schema बदलाव ने गिफ़्ट-रैपिंग सर्विस का parser तोड़ा, भले ही उपहार ऑर्डर नहीं बदले थे, क्योंकि उसे जो कुछ चाहिए था उसे ढूँढने के लिए हर संदेश parse करना पड़ता था।

विकल्प, प्रति रुचि एक चैनल बनाना (`orders-eu`, `orders-high-value`, `orders-marketplace`, `orders-gift`), ने समस्या को ऑर्डर सर्विस पर धकेला, जिसे अब हर उपभोक्ता की रुचियाँ जाननी थीं और हर ऑर्डर को कई जगहों पर प्रकाशित करना था। और धोखाधड़ी समीक्षा की रुचि दो मानदंडों का संयोजन है, जो एक चैनल पर साफ़ तरह से मैप नहीं होता।

## संदर्भ और प्रभावी कारक

- **उपभोक्ता उपसमूह चाहते हैं।** रुचियाँ अक्सर किसी भी उचित रूप से बनाए चैनल से संकीर्ण होती हैं।
- **रुचियाँ अतिव्यापी हैं और बदलती हैं।** एक ऑर्डर कई टीमों के लिए मायने रख सकता है, और टीमें निर्माता से पूछे बिना मानदंड जोड़ती हैं।
- **निर्माताओं को अनजान रहना चाहिए।** ऑर्डर सर्विस को ऑर्डर के बारे में तथ्य प्रकाशित करने चाहिए, यह सूची बनाए नहीं रखनी चाहिए कि कौन क्या चाहता है।
- **बर्बादी वास्तविक है।** केवल फेंकने के लिए संदेश पहुँचाना bandwidth, CPU, और, मीटर वाली सर्विस पर, पैसा ख़र्च करता है।
- **चैनल फैलाव की भी लागत है।** हर अतिरिक्त चैनल को नामकरण, अनुमतियाँ, निगरानी, और कोई ऐसा चाहिए जो याद रखे कि वह क्यों मौजूद है।
- **चयनकर्ता केवल headers देखते हैं।** brokers आमतौर पर body पर नहीं, गुणों पर फ़िल्टर का मूल्यांकन करते हैं, इसलिए निर्माताओं को सही फ़ील्ड को बढ़ावा देना होगा।

## समाधान

निर्माताओं से हर संदेश में चयन मानों को गुणों के रूप में जोड़वाएँ, और हर उपभोक्ता से एक चयनकर्ता पंजीकृत करवाएँ: उन गुणों पर एक predicate। messaging सिस्टम चयनकर्ता का मूल्यांकन करता है और उस उपभोक्ता को केवल मेल खाने वाले संदेश पहुँचाता है। Hohpe और Woolf तीन भाग पहचानते हैं: निर्दिष्ट करने वाला निर्माता, जो चयन मान सेट करता है; स्वयं चयन मान; और चयनात्मक उपभोक्ता, जो केवल अपने मानदंड पूरे करने वाले संदेश प्राप्त करता है।

मेल न खाने वाले संदेशों के साथ क्या होता है यह चैनल पर निर्भर है:

- **एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) पर**, हर सदस्य को अपनी कॉपी मिलती है, और मेल न खाने वाली कॉपी बस उस सदस्य को नहीं पहुँचाई जाती। यह आम और सुरक्षित मामला है।
- **एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) पर**, कई चयनात्मक उपभोक्ता प्रभावी रूप से [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) बन जाते हैं जो केवल मेल खाने वाले संदेशों के लिए प्रतिस्पर्धा करते हैं। किसी उपभोक्ता से मेल न खाने वाला संदेश queue पर अनिश्चित काल तक रहता है, या जब तक [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/) उसे हटा न दे। चयनकर्ताओं को ऐसा डिज़ाइन करें कि हर मान्य चयन मान का एक लेने वाला हो।

पड़ोसियों के बारे में सटीक होना मदद करता है। एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) एक pipeline में एक घटक है जो downstream सभी के लिए मेल न खाने वाले संदेश फेंकता है। एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) हर संदेश को केंद्रीय रूप से कई चैनलों में से एक पर भेजता है, और उसे सभी गंतव्य जानने होंगे। एक selective consumer चैनल को साझा रखता है और चयन को हर उपभोक्ता के साथ रखता है, इसलिए नए मानदंडों के साथ एक नया उपभोक्ता जोड़ना किसी मौजूदा घटक को नहीं छूता।

प्रतिभागी हैं:

- **निर्दिष्ट करने वाला निर्माता**: चयन मानों को संदेश गुणों के रूप में सेट करता है।
- **चैनल**: एक topic या queue जिसका broker चयनकर्ताओं का मूल्यांकन कर सके।
- **चयनकर्ता**: संदेश गुणों पर एक expression, अक्सर [SQL](https://en.wikipedia.org/wiki/SQL) के एक उपसमूह में।
- **चयनात्मक उपभोक्ता**: चयनकर्ता पंजीकृत करता है और केवल मेल खाने वाले संदेश प्राप्त करता है।

## संरचना

```mermaid
flowchart LR
    O[Order service] -->|"properties: region, totalCents, channel, gift"| T[[orders topic]]
    T -->|"region = 'EU'"| S1[(fulfillment-eu)]
    T -->|"totalCents >= 100000 OR channel = 'marketplace'"| S2[(fraud-review)]
    T -->|"gift = TRUE"| S3[(gift-wrapping)]
    S1 --> C1[EU fulfillment]
    S2 --> C2[Fraud review]
    S3 --> C3[Gift wrapping]
```

ऑर्डर सर्विस एक बार प्रकाशित करती है, ऑर्डर से कॉपी किए कुछ गुणों के साथ। हर सदस्यता broker द्वारा मूल्यांकित एक फ़िल्टर नियम ढोती है। एक संदेश हर उस सदस्यता में पहुँचता है जिसके नियम से वह मेल खाता है, और किसी और में नहीं। उपभोक्ता कभी ऐसे ऑर्डर नहीं देखते जो उन्होंने नहीं माँगे।

## उदाहरण

यह उदाहरण `@azure/service-bus` SDK के ज़रिए Azure Service Bus topics उपयोग करता है। निर्माता चयन मानों को application गुणों तक बढ़ाता है; हर टीम एक SQL फ़िल्टर के साथ अपनी सदस्यता बनाती है; फिर उपभोक्ता केवल मेल खाने वाले ऑर्डर प्राप्त करते हैं।

```typescript
import { ServiceBusClient, ServiceBusAdministrationClient } from "@azure/service-bus";

interface Order {
  orderId: string;
  shipTo: { country: string; region: "EU" | "NA" | "APAC" };
  totalCents: number;
  salesChannel: "web" | "app" | "marketplace";
  giftOptions?: { wrap: boolean; message?: string };
}

const connectionString = process.env.SERVICEBUS_CONNECTION_STRING!;
const TOPIC = "orders";

// Specifying producer: copy the selection values into properties.
export async function publishOrder(client: ServiceBusClient, order: Order): Promise<void> {
  const sender = client.createSender(TOPIC);
  try {
    await sender.sendMessages({
      messageId: order.orderId,
      subject: "OrderPlaced",
      contentType: "application/json",
      body: order,
      applicationProperties: {
        region: order.shipTo.region,
        totalCents: order.totalCents,
        channel: order.salesChannel,
        gift: order.giftOptions?.wrap ?? false,
      },
    });
  } finally {
    await sender.close();
  }
}

// Each consumer owns its selector. Creating the subscription with the rule
// avoids a window where the default "accept everything" rule applies.
export async function ensureSelectiveSubscription(
  admin: ServiceBusAdministrationClient,
  subscription: string,
  sqlExpression: string,
): Promise<void> {
  if (await admin.subscriptionExists(TOPIC, subscription)) return;
  await admin.createSubscription(TOPIC, subscription, {
    maxDeliveryCount: 10,
    defaultRuleOptions: { name: "selector", filter: { sqlExpression } },
  });
}

// Usage: the fraud-review service.
const admin = new ServiceBusAdministrationClient(connectionString);
await ensureSelectiveSubscription(
  admin,
  "fraud-review",
  "totalCents >= 100000 OR channel = 'marketplace'",
);

const client = new ServiceBusClient(connectionString);
const receiver = client.createReceiver(TOPIC, "fraud-review");

receiver.subscribe(
  {
    async processMessage(message) {
      const order = message.body as Order;
      console.log(`review order ${order.orderId}: ${order.totalCents} via ${order.salesChannel}`);
      // Returning normally completes the message; throwing abandons it for redelivery.
    },
    async processError(args) {
      console.error("fraud-review receiver error", args.error);
    },
  },
  { maxConcurrentCalls: 8 },
);
```

धोखाधड़ी-समीक्षा सर्विस एक पंक्ति में अपनी रुचि घोषित करती है और कभी 20-डॉलर का वेब ऑर्डर नहीं देखती। यूरोपीय पूर्ति सर्विस `ensureSelectiveSubscription(admin, "fulfillment-eu", "region = 'EU'")` कॉल करेगी और अपना प्राप्तकर्ता चलाएगी। ऑर्डर सर्विस केवल तब बदलती है जब एक नए चयन मान की ज़रूरत हो, न कि जब एक नया उपभोक्ता आए।

जहाँ broker फ़िल्टर नहीं कर सकता, जैसे Apache Kafka के साथ, आप फिर भी client पर पैटर्न लागू कर सकते हैं: हर रिकॉर्ड पढ़ें, body parse करने से पहले headers के विरुद्ध चयनकर्ता जाँचें, और मेल न खाने वाले रिकॉर्ड छोड़ें जबकि फिर भी उनके offsets commit करें। आप decoupling रखते हैं लेकिन bandwidth चुकाते हैं।

## कब उपयोग करें

- कई उपभोक्ताओं को एक stream के अलग, संभवतः अतिव्यापी उपसमूह चाहिए, और उपसमूह कुछ गुणों पर व्यक्त किए जा सकते हैं।
- उपभोक्ताओं की रुचियाँ निर्माता से अधिक बार बदलती हैं, और आप निर्माता बदले या चैनल बनाए बिना मानदंड जोड़ना चाहते हैं।
- अवांछित संदेश पहुँचाना महँगा है: क्षेत्र-पार bandwidth, मीटर वाले reads, या धीमे उपभोक्ता।
- broker सर्वर-पक्ष चयनकर्ता सपोर्ट करता है, जैसे जकार्ता मैसेजिंग के चयनकर्ता, सर्विस बस के नियम, अमेज़न SNS की filter policies, गूगल क्लाउड Pub/Sub के फ़िल्टर, और रैबिटएमक्यू की topic bindings।
- एक queue पर, आपके पास चयन मानों का एक छोटा, बंद समूह और हर एक के लिए एक उपभोक्ता है, उदाहरण के लिए केवल टेस्ट संदेश पढ़ने वाला एक टेस्ट परिवेश।

## कब उपयोग न करें

- उपसमूह स्थिर, कम हैं, और अलग संदेश टाइप से मेल खाते हैं। प्रति टाइप एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) अधिक स्पष्ट और निगरानी में आसान है।
- चयन संदेश body, जटिल लॉजिक, या बाहरी डेटा पर निर्भर है। brokers गुणों पर फ़िल्टर करते हैं; एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) उपयोग करें या उपभोक्ता में फ़िल्टर करें।
- एक point-to-point queue पर जहाँ कुछ चयन मानों का कोई उपभोक्ता न हो। वे संदेश अनदेखे जमा होते हैं; इसके बजाय उन्हें स्पष्ट रूप से route करें।
- चयन एक केंद्रीय बिज़नेस नियम है (“उच्च-मूल्य ऑर्डर धोखाधड़ी समीक्षा को जाते हैं”) जो एक सदस्य के कॉन्फ़िगरेशन के बजाय एक ऑडिट योग्य जगह में रहना चाहिए।
- आपको चाहिए कि हर संदेश अंततः एक प्रक्रिया में कई विशेष handlers में से ठीक एक द्वारा संभाला जाए। एक [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/) body तक पूरी पहुँच के साथ प्राप्ति के बाद तय करता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| उपभोक्ता केवल वही प्राप्त करते हैं जो वे चाहते हैं; कम bandwidth और parsing | निर्माताओं को चयन मानों को गुणों तक बढ़ाना और उन्हें सटीक रखना होगा |
| नए मानदंडों के साथ एक उपभोक्ता जोड़ने को कोई निर्माता या चैनल बदलाव नहीं चाहिए | चयनकर्ता उपभोक्ताओं में बिखरा कॉन्फ़िगरेशन हैं, ऑडिट करना कठिन |
| प्रति रुचि एक से कम चैनल | broker-पक्ष फ़िल्टरिंग broker CPU ख़र्च करती है; जटिल चयनकर्ता throughput धीमा करते हैं |
| topics पर अतिव्यापी रुचियाँ स्वाभाविक हैं | queues पर, मेल न खाने वाले संदेश चुपचाप जमा हो सकते हैं |
| उपभोक्ता उन संदेशों में body schema बदलावों से सुरक्षित हैं जिन्हें वे छोड़ते हैं | चयनकर्ता भाषाएँ विक्रेता-विशिष्ट हैं और गुणों तक सीमित हैं |

केंद्रीय तनाव विकेंद्रीकृत चयन और केंद्रीय दृश्यता के बीच है। चयनात्मक उपभोक्ता हर टीम को अपनी रुचि व्यक्त करने देते हैं, जो संगठनात्मक रूप से scale करता है और निर्माताओं को सरल रखता है। क़ीमत यह है कि “कौन क्या प्राप्त करता है” अब एक जगह लिखा नहीं, और एक चयनकर्ता में एक टाइपो एक त्रुटि उठाने के बजाय चुपचाप संदेश गिराता है। चयनकर्ता सरल रखें, उन्हें उपभोक्ता के कोड के साथ वर्ज़न करें, और उन सदस्यताओं पर alert करें जिनकी संदेश गिनतियाँ ग़लत दिखती हैं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **गुणों के एक छोटे, स्थिर समूह को बढ़ावा दें।** उन्हें संदेश अनुबंध का हिस्सा मानें, schema के साथ दस्तावेज़ित। उन फ़ील्ड को बढ़ावा देने से बचें जिनके नाम बदल सकते हैं।
- **queues पर मेल न खाने वाले संदेशों की जाँच करें।** अगर आप एक point-to-point चैनल पर चयनकर्ता उपयोग करते हैं, तो एक catch-all उपभोक्ता, एक समाप्ति समय, या पुराने संदेशों की एक आवधिक जाँच जोड़ें।
- **डिफ़ॉल्ट नियम का ध्यान रखें।** कुछ brokers एक सब-स्वीकार फ़िल्टर के साथ एक सदस्यता बनाते हैं; चयनकर्ता atomic रूप से बनाएँ या डिफ़ॉल्ट तुरंत हटाएँ।
- **टाइप रूपांतरण से सावधान रहें।** चयनकर्ता भाषाएँ broker के आधार पर टाइप की तुलना सख़्ती से या ढीले ढंग से करती हैं। एक string के रूप में भेजी संख्या चुपचाप `totalCents >= 100000` से मेल खाने में विफल हो सकती है।
- **चयनकर्ताओं को वास्तविक नमूनों के विरुद्ध टेस्ट करें।** प्रतिनिधि संदेशों का एक समूह रखें और assert करें कि हर एक किन सदस्यताओं तक पहुँचता है।
- **जहाँ उपलब्ध हो broker-पक्ष फ़िल्टरिंग को प्राथमिकता दें।** client-पक्ष चयन वही decoupling देता है लेकिन बचत नहीं।

## ज्ञात उपयोग

- जकार्ता मैसेजिंग संदेश चयनकर्ता headers और गुणों पर SQL-92 सशर्त expressions का एक उपसमूह उपयोग करते हैं।
- एज़्योर सर्विस बस topic सदस्यताएँ SQL फ़िल्टर और correlation फ़िल्टर उपयोग करती हैं।
- अमेज़न SNS सदस्यता filter policies चुनती हैं कि कौन से संदेश हर सदस्य queue या endpoint तक पहुँचते हैं।
- गूगल क्लाउड Pub/Sub सदस्यताएँ संदेश attributes पर फ़िल्टर कर सकती हैं।
- रैबिटएमक्यू topic और headers exchanges हर queue की bindings को चुनने देते हैं कि वह कौन से संदेश प्राप्त करे।
- अपाचे ActiveMQ और अपाचे कैमल JMS-शैली चयनकर्ता लागू करते हैं।

## संबंधित पैटर्न

- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): एक pipeline में मेल न खाने वाले संदेश फेंकता है; selective consumer दूसरों के लिए संदेश हटाए बिना प्रति उपभोक्ता चुनता है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): अलग चैनलों पर केंद्रीय routing, निर्णय की विपरीत स्थिति।
- [डेटाटाइप चैनल](../डेटाटाइप-चैनल/): प्रति टाइप अलग चैनल; अक्सर सरल विकल्प।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): वह चैनल जहाँ चयनात्मक उपभोक्ता सबसे सुरक्षित हैं।
- [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/): जो एक queue पर चयनात्मक उपभोक्ता बन जाते हैं।
- [ड्यूरेबल सब्सक्राइबर](../ड्यूरेबल-सब्सक्राइबर/): अक्सर जोड़ा जाता है, ताकि एक फ़िल्टर की सदस्यता उपभोक्ता के ऑफ़लाइन रहते संदेश रखे।
- [मैसेज डिस्पैचर](../मैसेज-डिस्पैचर/): उपभोक्ता के अंदर, प्राप्ति के बाद एक handler चुनता है।
- [मैसेज एक्सपायरेशन](../मैसेज-एक्सपायरेशन/): उन संदेशों को साफ़ करता है जिनसे कोई चयनकर्ता कभी मेल नहीं खाता।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 10, “Messaging Endpoints”।
- Gregor Hohpe और Bobby Woolf, “Selective Consumer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Microsoft, “Topic filters and actions”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Amazon Web Services, “Amazon SNS message filtering”, Amazon SNS Developer Guide। <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Google Cloud, “Filter messages from a subscription”, Pub/Sub दस्तावेज़ीकरण। <https://cloud.google.com/pubsub/docs/subscription-message-filter>
- RabbitMQ, “Topics” tutorial (JavaScript)। <https://www.rabbitmq.com/tutorials/tutorial-five-javascript>
- Apache ActiveMQ Classic दस्तावेज़ीकरण, “Selectors”। <https://activemq.apache.org/components/classic/documentation/selectors>
- Apache Camel दस्तावेज़ीकरण, “Selective Consumer”। <https://camel.apache.org/components/latest/eips/selective-consumer.html>
- Jakarta EE, “Jakarta Messaging” विनिर्देश। <https://jakarta.ee/specifications/messaging/>
- Wikipedia, “Publish-subscribe pattern”। <https://en.wikipedia.org/wiki/Publish%E2%80%93subscribe_pattern>
