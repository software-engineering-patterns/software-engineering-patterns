---
title: कंटेंट-आधारित राउटर
slug: कंटेंट-आधारित-राउटर
category: enterprise-integration
kind: pattern
summary: हर संदेश का निरीक्षण करें और संदेश में क्या है उसके आधार पर उसे कई आउटपुट चैनलों में से ठीक एक पर भेजें।
aliases:
  - कंटेंट-बेस्ड राउटर
  - सामग्री-आधारित router
  - Content-Based Router
  - Content Router
  - Choice
tags:
  - messaging
  - integration
  - routing
related:
  - मैसेज-राउटर
  - मैसेज-फ़िल्टर
  - डायनेमिक-राउटर
  - रेसिपिएंट-लिस्ट
  - रूटिंग-स्लिप
  - सेलेक्टिव-कंज़्यूमर
  - अमान्य-मैसेज-चैनल
  - रूल्स-इंजन
---
# कंटेंट-आधारित राउटर

## सारांश

एक Content-Based Router हर आने वाले संदेश को पढ़ता है, उसकी सामग्री (body फ़ील्ड, headers, या दोनों) का मूल्यांकन करता है, और संदेश को कई आउटपुट चैनलों में से एक पर आगे भेजता है। भेजने वाले एक अकेले चैनल पर प्रकाशित करते हैं और उन्हें यह जानने की ज़रूरत नहीं कि कौन सा सिस्टम कौन सा मामला संभालता है। routing निर्णय एक जगह रहता है जिसे आप पढ़, टेस्ट, और बदल सकते हैं।

## अन्य नाम

सामग्री router (Content Router); कई एकीकरण फ़्रेमवर्क में “choice”; सामान्य नेटवर्किंग और middleware शब्दों में [content-based routing](https://en.wikipedia.org/wiki/Content-based_routing)।

## उद्देश्य

भेजने वालों को प्राप्तकर्ताओं के समूह से अलग करें, “यह संदेश कौन संभालता है?” निर्णय को भेजने वाले से बाहर निकालकर एक समर्पित घटक में ले जाकर जो संदेश की सामग्री से तय करता है।

## समस्या

एक ऑनलाइन खुदरा विक्रेता एक checkout सर्विस के ज़रिए ऑर्डर लेता है, लेकिन उन्हें तीन बहुत अलग सिस्टम के ज़रिए पूरा करता है। घरेलू रूप से ship होने वाला भौतिक सामान मुख्य गोदाम प्रबंधन सिस्टम को जाता है। अंतरराष्ट्रीय शिपमेंट एक तृतीय-पक्ष logistics भागीदार को जाते हैं जो सीमा शुल्क संभालता है। गिफ़्ट कार्ड और सॉफ़्टवेयर लाइसेंस एक डिजिटल पूर्ति सर्विस को जाते हैं जो कभी एक डिब्बा नहीं छूती।

checkout का पहला वर्ज़न `if` statements के साथ बस तीनों सिस्टम को कॉल करता था: cart जाँचो, फिर सही API कॉल करो। फिर ख़तरनाक सामग्रियों (lithium बैटरियों) को एक अलग carrier चाहिए था। फिर एक marketplace कार्यक्रम ने तृतीय-पक्ष विक्रेताओं द्वारा पूरे किए ऑर्डर के लिए एक चौथा सिस्टम जोड़ा। हर बदलाव का मतलब checkout को संपादित और फिर से deploy करना था, एक सर्विस जिसका वास्तविक काम भुगतान लेना और ऑर्डर की पुष्टि करना है। checkout टीम हर पूर्ति निर्णय के लिए बाधा बन गई, और “यह ऑर्डर कहाँ जाता है” का लॉजिक तीन जगहों पर `if` statements में बिखरा था।

आप चाहते हैं कि checkout एक बार “एक ऑर्डर दिया गया” प्रकाशित करे, और आप चाहते हैं कि कुछ और तय करे कि वह कहाँ जाता है।

## संदर्भ और प्रभावी कारक

- **भेजने वालों को प्राप्तकर्ता topology नहीं जाननी चाहिए।** एक भेजने वाला जिस हर प्राप्तकर्ता के बारे में जानता है वह एक coupling बिंदु है जो बिज़नेस के साथ बदलता है।
- **हर संदेश ठीक एक बार संभाला जाना चाहिए।** ऑर्डर के लिए, दो पूर्ति सिस्टम को एक कॉपी भेजना दो पार्सल ship करता है।
- **routing नियम बदलते हैं।** नए प्रोडक्ट, क्षेत्र, और भागीदार नियमित रूप से आते हैं, और आप वे बदलाव एक छोटी जगह में चाहते हैं।
- **निर्णय संदेश के डेटा पर निर्भर है।** देश, प्रोडक्ट टाइप, ग्राहक स्तर, या राशि चुनाव चलाते हैं, केवल संदेश टाइप नहीं।
- **अज्ञात मामलों को ग़ायब नहीं होना चाहिए।** किसी नियम से मेल न खाने वाला संदेश एक बग या एक नया बिज़नेस मामला है, कभी चुपचाप गिराने वाली चीज़ नहीं।
- **routing सस्ता होना चाहिए।** router हर संदेश के रास्ते में बैठता है, इसलिए उसे तेज़ होना चाहिए और हर निर्णय के लिए धीमे lookups नहीं चाहिए।

## समाधान

भेजने वाले के चैनल और प्राप्तकर्ताओं के चैनलों के बीच एक router डालें। हर संदेश के लिए, router शर्तों की एक क्रमबद्ध सूची (संदेश पर [predicates](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic))) का मूल्यांकन करता है और संदेश को पहली मेल खाने वाली शर्त के चैनल पर आगे भेजता है। अगर कुछ मेल नहीं खाता, तो वह संदेश को एक डिफ़ॉल्ट चैनल या एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर भेजता है।

प्रतिभागी हैं:

- **इनपुट चैनल**: जहाँ भेजने वाले प्रकाशित करते हैं, downstream विभाजन से अनजान।
- **Router**: नियम रखता है, उनका मूल्यांकन करता है, और आगे भेजता है। यह संदेश नहीं बदलता और संदेशों के बीच स्टेट नहीं रखता।
- **नियम**: क्रमबद्ध predicates, हर एक एक गंतव्य के साथ जोड़ा। नियम कोड, कॉन्फ़िगरेशन, या एक टेबल में प्रविष्टियाँ हैं।
- **आउटपुट चैनल**: प्रति गंतव्य एक, हर एक उस सिस्टम द्वारा उपभोग किया जो उस मामले का मालिक है।
- **डिफ़ॉल्ट या अमान्य चैनल**: उन संदेशों को पकड़ता है जिन पर कोई नियम दावा नहीं करता।

एक Content-Based Router एक विशिष्ट प्रकार का [मैसेज राउटर](../मैसेज-राउटर/) है। इसके भाई-बहन हर एक एक आयाम में भिन्न हैं:

- एक [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/) का एक आउटपुट है और या तो आगे भेजता है या गिराता है।
- एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) एक संदेश को एक साथ कई गंतव्यों पर भेजता है।
- एक [डायनेमिक राउटर](../डायनेमिक-राउटर/) के नियम प्राप्तकर्ता एक नियंत्रण चैनल के ज़रिए रन टाइम पर बदलते हैं।
- एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) निर्णय को प्राप्तकर्ताओं पर ले जाता है, जिनमें से हर एक एक साझा चैनल से अपने चाहे संदेश चुनता है।

## संरचना

```mermaid
flowchart LR
    C[Checkout] --> IN[(orders.placed)]
    IN --> R{Content-Based Router}
    R -->|all items digital| D[(fulfillment.digital)]
    R -->|contains hazmat| H[(fulfillment.hazmat)]
    R -->|destination not US| I[(fulfillment.international)]
    R -->|domestic, physical| W[(fulfillment.warehouse)]
    R -->|no rule matched| X[(orders.unroutable)]
```

checkout हर ऑर्डर एक चैनल पर प्रकाशित करता है। router नियमों को क्रम से टेस्ट करता है और हर ऑर्डर को ठीक एक आउटपुट पर आगे भेजता है। नियम क्रम मायने रखता है: बैटरियों वाला एक अंतरराष्ट्रीय ऑर्डर ख़तरनाक सामग्री carrier को जाना चाहिए, इसलिए वह नियम अंतरराष्ट्रीय वाले से पहले आता है। कुछ भी अप्रत्याशित एक ऐसे चैनल पर आता है जिसकी कोई निगरानी करता है।

## उदाहरण

यह router एक क्रमबद्ध नियम टेबल उपयोग करता है। हर नियम का logs और metrics के लिए एक नाम, एक predicate, और एक गंतव्य है। router stateless है और अपने चैनल नामों से आगे विशिष्ट पूर्ति सिस्टम के बारे में कुछ नहीं जानता।

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  kind: "physical" | "digital";
  hazardClass?: string; // for example "UN3481" for lithium-ion batteries
}

interface OrderPlaced {
  orderId: string;
  shipTo?: { country: string; postalCode: string };
  lines: OrderLine[];
  sellerId?: string; // set for marketplace orders
}

interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface Route<T> {
  name: string;
  matches: (message: Message<T>) => boolean;
  to: Channel<T>;
}

export class ContentBasedRouter<T> {
  constructor(
    private readonly routes: readonly Route<T>[],
    private readonly unroutable: Channel<T>,
    private readonly onRouted?: (routeName: string, message: Message<T>) => void,
  ) {}

  async route(message: Message<T>): Promise<string> {
    const route = this.routes.find((r) => r.matches(message));
    if (!route) {
      await this.unroutable.send({
        ...message,
        headers: { ...message.headers, "x-routing-failure": "no matching route" },
      });
      this.onRouted?.("unroutable", message);
      return "unroutable";
    }
    await route.to.send(message);
    this.onRouted?.(route.name, message);
    return route.name;
  }
}
```

नियम उस बिज़नेस बातचीत की तरह पढ़ते हैं जिसने उन्हें बनाया। हर predicate एक छोटा शुद्ध फ़ंक्शन है, जो टेबल को एक broker के बिना unit test करना आसान बनाता है।

```typescript
const isDigitalOnly = (o: OrderPlaced) => o.lines.every((l) => l.kind === "digital");
const hasHazmat = (o: OrderPlaced) => o.lines.some((l) => l.hazardClass !== undefined);
const isInternational = (o: OrderPlaced) => o.shipTo !== undefined && o.shipTo.country !== "US";
const isMarketplace = (o: OrderPlaced) => o.sellerId !== undefined;

const fulfillmentRouter = new ContentBasedRouter<OrderPlaced>(
  [
    { name: "digital", matches: (m) => isDigitalOnly(m.body), to: channel("fulfillment.digital") },
    { name: "marketplace", matches: (m) => isMarketplace(m.body), to: channel("fulfillment.marketplace") },
    { name: "hazmat", matches: (m) => hasHazmat(m.body), to: channel("fulfillment.hazmat") },
    { name: "international", matches: (m) => isInternational(m.body), to: channel("fulfillment.international") },
    { name: "warehouse", matches: (m) => m.body.shipTo !== undefined, to: channel("fulfillment.warehouse") },
  ],
  channel("orders.unroutable"),
  (routeName) => metrics.increment("orders.routed", { route: routeName }),
);

subscribe<OrderPlaced>("orders.placed", (message) => fulfillmentRouter.route(message).then(() => undefined));

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { increment(name: string, tags: Record<string, string>): void };
```

इस तरह की एक टेबल समीक्षाओं को आसान बनाती है: एक क्षेत्र जोड़ना एक प्रविष्टि है, क्रम बदलना एक diff में दिखता है, और एक टेस्ट हर नियम के लिए assert कर सकता है “यह नमूना ऑर्डर hazmat को जाता है”। यह भी नोट करें कि router क्या नहीं करता: यह मिश्रित डिजिटल और भौतिक पंक्तियों वाले ऑर्डर को विभाजित नहीं करता। अगर यह एक आवश्यकता बन जाए, तो router के सामने एक [स्प्लिटर](../स्प्लिटर/) रखें और हर हिस्से को अलग से route करें।

## कब उपयोग करें

- संदेशों की एक तार्किक stream को उसकी सामग्री के आधार पर अलग सिस्टम द्वारा संभाला जाना चाहिए।
- भेजने वालों को इससे अनजान रहना चाहिए कि कितने प्राप्तकर्ता मौजूद हैं और उनके बीच ज़िम्मेदारी कैसे बँटी है।
- हर संदेश को ठीक एक गंतव्य पर जाना चाहिए।
- routing नियम इतने स्थिर हैं कि वे आपके deploy किए कोड या कॉन्फ़िगरेशन में रह सकें, और आप उन्हें एक जगह दृश्यमान चाहते हैं।
- आप legacy या तृतीय-पक्ष सिस्टम एकीकृत कर रहे हैं जो स्वयं फ़िल्टर नहीं कर सकते।

## कब उपयोग न करें

- अकेला संदेश टाइप गंतव्य तय करता है। प्रति टाइप अलग चैनल ([डेटाटाइप चैनल](../डेटाटाइप-चैनल/)) एक router से सरल हैं।
- कई प्राप्तकर्ताओं को एक ही संदेश चाहिए। इसके बजाय एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) या एक publish-subscribe चैनल उपयोग करें।
- प्राप्तकर्ता स्वतंत्र रूप से संदेशों में शामिल होना चाहते हैं और broker सदस्यता फ़िल्टर सपोर्ट करता है। एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) या broker-पक्ष फ़िल्टरिंग एक केंद्रीय घटक से बचाती है।
- प्राप्तकर्ता रन टाइम पर आते-जाते हैं और उन्हें घोषित करना होगा कि वे क्या संभालते हैं। नियम टेबल को फिर से deploy करने से बेहतर एक [डायनेमिक राउटर](../डायनेमिक-राउटर/) फ़िट होता है।
- routing लॉजिक को ऐसा डेटा चाहिए जो संदेश में नहीं, जैसे एक ग्राहक की credit स्थिति। router से दूसरी सर्विस कॉल करवाने के बजाय पहले संदेश समृद्ध करें ([कंटेंट एनरिचर](../कंटेंट-एनरिचर/))।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले प्राप्तकर्ता topology से अलग हैं | router को हर गंतव्य और उसके नियम जानने होंगे |
| routing लॉजिक एक टेस्ट योग्य जगह में रहता है | एक प्राप्तकर्ता जोड़ने का मतलब router बदलना है |
| हर संदेश ठीक एक handler को जाता है | router एक साझा घटक बन जाता है जिसे हर टीम छूती है |
| प्राथमिकता व्यक्त करने के लिए नियमों को क्रमबद्ध किया जा सकता है | अतिव्यापी नियम क्रम पर निर्भर हैं, जो ग़लत करना आसान है |
| route न हो सकने वाले संदेश एक समर्पित चैनल पर सामने आते हैं | latency का एक hop और deploy और निगरानी करने को एक और चीज़ जोड़ता है |

केंद्रीय तनाव केंद्रीय ज्ञान और वितरित स्वामित्व के बीच है। एक Content-Based Router कुशल और समझने में आसान है क्योंकि वह जानता है कि कौन क्या संभालता है। वही ज्ञान इसे एक समन्वय बिंदु बनाता है: हर नए प्राप्तकर्ता को एक router बदलाव चाहिए। मुट्ठी भर स्थिर गंतव्यों के लिए, यह एक अच्छा सौदा है। जब गंतव्य गुणा होते हैं या साप्ताहिक बदलते हैं, तो निर्णय को बाहर धकेलें, या तो प्राप्तकर्ताओं को (Selective Consumer) या एक ऐसे router को जिसके नियम प्राप्तकर्ता स्वयं बनाए रखते हैं (Dynamic Router)।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक डिफ़ॉल्ट रखें।** एक स्पष्ट route न हो सकने वाला चैनल नियमों में अंतरालों को दृश्यमान काम की वस्तुओं में बदलता है।
- **क्रम स्पष्ट बनाएँ।** पहला-मेल अर्थ उपयोग करें और नियमों को एक क्रमबद्ध सूची में रखें। अगर नियमों को इसके बजाय परस्पर अनन्य होना है, तो टेस्ट करें कि कोई नमूना संदेश दो से मेल नहीं खाता।
- **predicates को शुद्ध और तेज़ रखें।** कोई नेटवर्क कॉल नहीं, कोई डेटाबेस lookups नहीं। अगर एक निर्णय को बाहरी डेटा चाहिए, तो pipeline में पहले संदेश समृद्ध करें।
- **जब कर सकें headers पर route करें।** header-आधारित routing body को deserialize करने से बचाती है और तब भी काम करती है जब body एन्क्रिप्टेड या एक अज्ञात फ़ॉर्मेट में हो। एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) एक आम routing key है।
- **router में रूपांतरण न करें।** एक router जो संदेशों को फिर से आकार भी देता है, एक में दो घटक है। इसके बजाय जाने वाले चैनल पर एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) रखें।
- **प्रति route एक metric भेजें।** route गिनतियाँ एक सस्ता बिज़नेस dashboard और एक प्रारंभिक चेतावनी हैं जब एक नियम मेल खाना बंद कर दे।
- **एक [रूल्स इंजन](../रूल्स-इंजन/) पर केवल जटिल, बार-बार बदलने वाले नियमों के लिए विचार करें** जिनके मालिक ग़ैर-डेवलपर हों। अधिकांश टीमों के लिए, टेस्ट वाली एक कोड टेबल सुरक्षित रूप से बदलना आसान है।

## ज्ञात उपयोग

- अपाचे कैमल अपने Choice EIP (`choice().when(...).otherwise(...)`) से पैटर्न लागू करता है।
- स्प्रिंग इंटीग्रेशन payload-type, header-value, और expression-आधारित routers देता है।
- रैबिटएमक्यू के direct, topic, और headers exchanges routing keys या header मानों के आधार पर संदेशों को queues पर route करते हैं।
- अमेज़न EventBridge नियम इवेंट को JSON इवेंट patterns के विरुद्ध मिलाते हैं और मेल खाते इवेंट targets को भेजते हैं।
- एज़्योर Logic Apps और समान एकीकरण प्लेटफ़ॉर्म condition और switch actions देते हैं जो सामग्री से संदेश route करते हैं।

## संबंधित पैटर्न

- [मैसेज राउटर](../मैसेज-राउटर/): सामान्य पैटर्न; एक Content-Based Router संदेश की सामग्री के आधार पर चुनता है।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): एक आउटपुट वाला router जो या तो आगे भेजता है या फेंकता है।
- [डायनेमिक राउटर](../डायनेमिक-राउटर/): एक content-based router जिसके नियम प्राप्तकर्ता रन टाइम पर अपडेट करते हैं।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): एक संदेश को एक के बजाय कई गंतव्यों पर भेजता है।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): routing निर्णय को हर प्राप्तकर्ता पर ले जाता है।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): एक समय में एक hop तय करने के बजाय संदेश से गंतव्यों का एक क्रम जोड़ता है।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ किसी नियम से मेल न खाने वाले संदेश जाने चाहिए।
- [रूल्स इंजन](../रूल्स-इंजन/): एक विकल्प जब routing नियम कोड से बड़े हो जाएँ।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Content-Based Router को एक मूल routing पैटर्न के रूप में परिभाषित करता है।
- Gregor Hohpe, “Content-Based Router”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Gregor Hohpe, “Message Router”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel दस्तावेज़ीकरण, “Choice”। <https://camel.apache.org/components/latest/eips/choice-eip.html>
- Spring Integration संदर्भ, “Routers”। <https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ दस्तावेज़ीकरण, “Exchanges”। <https://www.rabbitmq.com/docs/exchanges>
- Amazon Web Services, “Amazon EventBridge event patterns”, Amazon EventBridge User Guide। <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-event-patterns.html>
- Claus Ibsen और Jonathan Anstey, *Camel in Action*, दूसरा संस्करण, Manning, 2018।
- Wikipedia, “Content-based routing”। <https://en.wikipedia.org/wiki/Content-based_routing>
