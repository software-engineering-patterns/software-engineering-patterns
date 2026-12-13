---
title: मैसेज राउटर
slug: मैसेज-राउटर
category: enterprise-integration
kind: pattern
summary: एक फ़िल्टर जो हर आने वाले संदेश को पढ़ता है और उसे, अपरिवर्तित, शर्तों के एक समूह द्वारा चुने गए कई आउटपुट चैनलों में से ठीक एक पर आगे भेजता है।
aliases:
  - मैसेज राउटर
  - संदेश router
  - Message Router
  - Router
tags:
  - messaging
  - routing
  - integration
  - eip
related:
  - कंटेंट-आधारित-राउटर
  - मैसेज-फ़िल्टर
  - रेसिपिएंट-लिस्ट
  - डायनेमिक-राउटर
  - रूटिंग-स्लिप
  - पाइप-और-फ़िल्टर
  - मैसेज-चैनल
  - अमान्य-मैसेज-चैनल
---
# मैसेज राउटर

## सारांश

एक message router एक चैनल से संदेशों का उपभोग करता है और हर एक को, अपरिवर्तित, शर्तों के एक समूह के आधार पर कई आउटपुट चैनलों में से एक पर फिर से प्रकाशित करता है। भेजने वाले एक अकेले, स्थिर पते पर प्रकाशित करते हैं, और यह निर्णय कि एक संदेश आगे कहाँ जाता है हर भेजने वाले में फैलने के बजाय एक छोटे घटक में रहता है। Message Router सामान्य पैटर्न है; [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/), [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/), [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/), और [डायनेमिक राउटर](../डायनेमिक-राउटर/) इसके विशेषीकृत रूप हैं।

## अन्य नाम

Router। कई एकीकरण फ़्रेमवर्क घटक के लिए सिर्फ़ शब्द “router” उपयोग करते हैं, और Apache Camel और Spring Integration दोनों routers को प्रथम-श्रेणी निर्माण खंडों के रूप में उजागर करते हैं।

## उद्देश्य

अलग प्रसंस्करण क़दमों को अलग करें ताकि संदेश शर्तों के एक समूह के आधार पर अलग फ़िल्टर को पास किए जा सकें, बिना भेजने वाले के यह जाने कि कौन सा प्राप्तकर्ता संदेश संभालेगा और बिना प्राप्तकर्ताओं के एक-दूसरे के बारे में जाने।

## समस्या

एक ऑनलाइन स्टोर की कल्पना करें जो उत्तरी अमेरिका और यूरोप में ग्राहकों को बेचता है। ऑर्डर एक चैनल, `orders.accepted`, पर वेब स्टोरफ़्रंट, मोबाइल ऐप, और एक marketplace एकीकरण से आते हैं। पूर्ति बँटी हुई है: एक US गोदाम उत्तरी अमेरिकी ऑर्डर ship करता है, एक EU गोदाम यूरोपीय, और एक drop-ship भागीदार बड़े फ़र्नीचर को संभालता है चाहे वह कहीं भी जाए।

पहले संस्करण ने routing लॉजिक हर भेजने वाले में रखा। स्टोरफ़्रंट ने देश जाँचा और `fulfillment.us` या `fulfillment.eu` पर प्रकाशित किया। मोबाइल backend ने थोड़ी अलग देश सूची के साथ यही किया। marketplace एकीकरण drop-ship फ़र्नीचर के बारे में पूरी तरह भूल गया। जब बिज़नेस ने EU विभाजन के बाद एक UK गोदाम खोला, तो तीन टीमों को अपना कोड बदलना और फिर से deploy करना पड़ा, और एक सप्ताह तक UK ऑर्डर दो अलग जगहों पर गए इस पर निर्भर कि ग्राहक ने कौन सा ऐप उपयोग किया।

विकल्प, हर ऑर्डर हर गोदाम को भेजना और हर एक को वह फेंकने देना जो उसे नहीं चाहिए, bandwidth बर्बाद करता है, हर गोदाम को उन ऑर्डर तक पहुँच देता है जिन्हें पढ़ने का उसका कोई काम नहीं, और “यह ऑर्डर कौन संभालता है?” को एक ऐसे प्रश्न में बदल देता है जिसका उत्तर कोई कोड का एक टुकड़ा पढ़कर नहीं दे सकता।

आप जो चाहते हैं वह एक अकेली जगह है जो routing नियम जानती है, भेजने वालों और संभावित प्राप्तकर्ताओं के बीच बैठती है, और हर संदेश को सही चैनल पर आगे भेजती है।

## संदर्भ और प्रभावी कारक

- **भेजने वालों को topology नहीं जाननी चाहिए।** अगर एक भेजने वाला गंतव्य तय करता है, तो हर topology बदलाव हर भेजने वाले में एक बदलाव बन जाता है।
- **प्राप्तकर्ताओं को एक-दूसरे के ट्रैफ़िक को फ़िल्टर नहीं करना चाहिए।** प्रसारण और फेंकना संसाधन बर्बाद करता है और उन घटकों को डेटा लीक करता है जिन्हें उसे नहीं देखना चाहिए।
- **routing नियम बिज़नेस लॉजिक से अधिक बार बदलते हैं।** नए गोदाम, नए भागीदार, और failover व्यवस्थाएँ अपने कार्यक्रम पर आती हैं।
- **निर्णय सस्ता और निर्धारक होना चाहिए।** एक router हर संदेश के गर्म रास्ते पर बैठता है, इसलिए वह धीमे lookups या अस्पष्ट परिणामों का ख़र्च नहीं उठा सकता।
- **संदेश अपरिवर्तित पहुँचने चाहिए।** routing को रूपांतरण से मिलाना दोनों के बारे में तर्क और टेस्ट करना कठिन बनाता है।
- **route न हो सकने वाले संदेशों को कहीं दृश्यमान जाना होगा।** एक संदेश जो किसी नियम से मेल नहीं खाता और चुपचाप ग़ायब हो जाता है, एक खोया ऑर्डर है।

## समाधान

इनपुट चैनल और उम्मीदवार आउटपुट चैनलों के बीच एक router डालें। router एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) श्रृंखला में एक विशेष प्रकार का फ़िल्टर है: यह एक संदेश का उपभोग करता है, अपने नियमों का मूल्यांकन करता है ([routing](https://en.wikipedia.org/wiki/Routing) का एक छोटा, एप्लिकेशन-स्तरीय रूप), और वही संदेश ठीक एक आउटपुट चैनल पर प्रकाशित करता है। दूसरे फ़िल्टर के विपरीत, यह संदेश सामग्री नहीं बदलता।

प्रतिभागी हैं:

- **इनपुट चैनल**: वह अकेला [मैसेज चैनल](../मैसेज-चैनल/) जिस पर भेजने वाले प्रकाशित करते हैं।
- **Router**: नियमों का एक क्रमबद्ध समूह और हर नियम से एक आउटपुट चैनल तक मैपिंग रखता है। यह हर संदेश के लिए नियमों का मूल्यांकन करता है और उसे आगे भेजता है।
- **आउटपुट चैनल**: हर संभावित गंतव्य के लिए एक। प्राप्तकर्ता केवल अपने की सदस्यता लेते हैं।
- **डिफ़ॉल्ट या route न हो सकने वाला चैनल**: जहाँ संदेश जाते हैं जब कोई नियम मेल नहीं खाता, ताकि एक इंसान या एक स्वचालित प्रक्रिया उनसे निपट सके। उन संदेशों के लिए जो केवल अप्रत्याशित के बजाय विकृत हैं, एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) उपयोग करें।

routing शर्तें दो परिवारों में आती हैं। सामग्री-आधारित शर्तें संदेश का निरीक्षण करती हैं (एक header, body में एक फ़ील्ड, उसका टाइप)। context-आधारित शर्तें वातावरण का निरीक्षण करती हैं: क्या एक गंतव्य रखरखाव में है, हर आउटपुट कितना भारित है, या कौन सा deployment slot लाइव है। पहला परिवार इतना आम है कि उसका अपना पैटर्न है, [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/)। यह पेज router को सामान्य क्रियाविधि के रूप में मानता है, दोनों परिवारों सहित।

एक message router डिफ़ॉल्ट रूप से stateless है: हर संदेश स्वतंत्र रूप से route होता है। एक stateful router पिछले संदेशों को याद रखता है, उदाहरण के लिए डुप्लिकेट गिराने या संबंधित संदेशों की एक श्रृंखला को एक ही गंतव्य पर route करने के लिए। stateful routing शक्तिशाली और scale करने में कठिन है, इसलिए उसकी ओर केवल तब हाथ बढ़ाएँ जब आपको ज़रूरत हो।

## संरचना

```mermaid
flowchart LR
    S1[Storefront] --> IN[(orders.accepted)]
    S2[Mobile backend] --> IN
    S3[Marketplace adapter] --> IN
    IN --> R{Message Router}
    R -->|furniture| DS[(fulfillment.dropship)]
    R -->|US, CA, MX| US[(fulfillment.us)]
    R -->|EU countries| EU[(fulfillment.eu)]
    R -->|no rule matched| UN[(orders.unroutable)]
    DS --> W1[Drop-ship partner]
    US --> W2[US warehouse]
    EU --> W3[EU warehouse]
```

सभी भेजने वाले `orders.accepted` पर प्रकाशित करते हैं और कुछ और नहीं जानते। router अपने नियमों का क्रम से मूल्यांकन करता है, इसलिए फ़र्नीचर नियम देश नियमों पर जीतता है। हर गोदाम अपने चैनल की सदस्यता लेता है। जो कुछ भी किसी नियम से मेल नहीं खाता `orders.unroutable` पर आता है, जहाँ एक alert चलता है और एक व्यक्ति उसे देखता है। एक UK गोदाम जोड़ने का मतलब एक नियम और एक चैनल जोड़ना है; कोई भेजने वाला नहीं बदलता।

## उदाहरण

नीचे का एप्लिकेशन-पक्ष कोड एक न्यूनतम चैनल abstraction के विरुद्ध बना एक router दिखाता है। production में चैनल एक [message broker](https://en.wikipedia.org/wiki/Message_broker) पर queues या topics होंगे; router लॉजिक वही है।

```typescript
export interface Message<T> {
  id: string;
  headers: Readonly<Record<string, string>>;
  body: T;
}

export interface OutputChannel<T> {
  readonly name: string;
  send(message: Message<T>): Promise<void>;
}

export interface InputChannel<T> {
  readonly name: string;
  consume(handler: (message: Message<T>) => Promise<void>): () => Promise<void>;
}

export interface RouteRule<T> {
  name: string;
  matches(message: Message<T>): boolean;
  to: OutputChannel<T>;
}

export interface RouterMetrics {
  routed(rule: string, channel: string): void;
}

export class MessageRouter<T> {
  constructor(
    private readonly rules: readonly RouteRule<T>[],
    private readonly unroutable: OutputChannel<T>,
    private readonly metrics: RouterMetrics,
  ) {}

  /** Forwards the message, unchanged, to the first matching channel. */
  async route(message: Message<T>): Promise<string> {
    const rule = this.rules.find((r) => r.matches(message));
    const target = rule?.to ?? this.unroutable;
    await target.send(message);
    this.metrics.routed(rule?.name ?? "unroutable", target.name);
    return target.name;
  }

  start(input: InputChannel<T>): () => Promise<void> {
    return input.consume(async (message) => {
      await this.route(message);
    });
  }
}
```

ऑर्डर डोमेन के नियम सामग्री-आधारित शर्तों (देश, प्रोडक्ट श्रेणी) को एक context-आधारित (जब EU गोदाम रखरखाव में हो तो failover) से जोड़ते हैं:

```typescript
interface AcceptedOrder {
  orderId: string;
  shipTo: { country: string; postalCode: string };
  lines: { sku: string; category: "furniture" | "electronics" | "apparel"; quantity: number }[];
}

const NORTH_AMERICA = new Set(["US", "CA", "MX"]);
const EUROPE = new Set(["DE", "FR", "NL", "BE", "IT", "ES", "AT", "IE", "PL", "SE"]);

interface WarehouseStatus {
  isAcceptingOrders(warehouse: "us" | "eu"): boolean;
}

function orderRules(
  channels: Record<"dropship" | "us" | "eu", OutputChannel<AcceptedOrder>>,
  status: WarehouseStatus,
): RouteRule<AcceptedOrder>[] {
  return [
    {
      name: "oversized-to-dropship",
      matches: (m) => m.body.lines.some((l) => l.category === "furniture"),
      to: channels.dropship,
    },
    {
      name: "north-america",
      matches: (m) => NORTH_AMERICA.has(m.body.shipTo.country),
      to: channels.us,
    },
    {
      name: "europe",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && status.isAcceptingOrders("eu"),
      to: channels.eu,
    },
    {
      // Context-based failover: EU orders ship from the US while the EU site is down.
      name: "europe-failover",
      matches: (m) => EUROPE.has(m.body.shipTo.country) && !status.isAcceptingOrders("eu"),
      to: channels.us,
    },
  ];
}
```

इसे जोड़ना startup पर कुछ पंक्तियाँ है। `connect` में broker क्लाइंट वह है जो आपका प्लेटफ़ॉर्म देता है:

```typescript
declare function connect<T>(name: string): InputChannel<T> & OutputChannel<T>;
declare const warehouseStatus: WarehouseStatus;

const router = new MessageRouter<AcceptedOrder>(
  orderRules(
    {
      dropship: connect("fulfillment.dropship"),
      us: connect("fulfillment.us"),
      eu: connect("fulfillment.eu"),
    },
    warehouseStatus,
  ),
  connect("orders.unroutable"),
  { routed: (rule, channel) => console.info("routed", { rule, channel }) },
);

const stop = router.start(connect<AcceptedOrder>("orders.accepted"));
process.on("SIGTERM", () => void stop());
```

क्योंकि नियम सादा डेटा हैं और `route` चुने गए चैनल का नाम लौटाता है, routing तालिका इन-मेमोरी चैनलों के साथ unit test करने में आसान है। प्रति देश और श्रेणी एक पंक्ति वाला एक table-driven टेस्ट आपकी topology का सबसे अच्छा दस्तावेज़ीकरण है जो आपके पास कभी होगा।

## कब उपयोग करें

- कई भेजने वाले ऐसे संदेश प्रकाशित करते हैं जिन्हें कई प्राप्तकर्ताओं में से एक तक पहुँचना है, और चुनाव संदेश या वातावरण पर निर्भर है।
- routing नियम भेजने वालों से स्वतंत्र रूप से बदलते हैं, उदाहरण के लिए जब गोदाम, भागीदार, या क्षेत्र जोड़े जाते हैं।
- आप प्राप्तकर्ताओं को उन संदेशों को देखने से रोकना चाहते हैं जो उनके नहीं, डेटा सुरक्षा या लागत के लिए।
- आपको failover या रखरखाव routing चाहिए जिसे ऑपरेटर भेजने वालों को फिर से deploy किए बिना बदल सकें।
- आप एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) प्रवाह बना रहे हैं और फ़िल्टर के बीच शाखाएँ चाहते हैं।

## कब उपयोग न करें

- हर इच्छुक प्राप्तकर्ता को एक कॉपी मिलनी चाहिए। वह एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) है, या एक [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/) जब router को कई गंतव्य चुनने हों।
- अलग टाइप के संदेश एक चैनल पर केवल इसलिए आते हैं क्योंकि किसी ने उन्हें अलग नहीं किया। हमेशा के लिए टाइप से routing करने के बजाय एक [डेटाटाइप चैनल](../डेटाटाइप-चैनल/) से चैनल डिज़ाइन ठीक करें।
- प्राप्तकर्ता सस्ते में उन संदेशों को अनदेखा कर सकता है जो उसे नहीं चाहिए और कोई गोपनीयता चिंता नहीं। एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) या broker-पक्ष subscription फ़िल्टर सरल है।
- रास्ता प्रति संदेश तय एक बहु-क़दम वर्कफ़्लो है। routers की श्रृंखलाओं से बेहतर एक [रूटिंग स्लिप](../रूटिंग-स्लिप/) या [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) फ़िट होता है।
- केवल एक गंतव्य है और दूसरे की कोई संभावना नहीं। एक नियम वाला router बस latency है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भेजने वाले एक स्थिर चैनल पर प्रकाशित करते हैं और topology बदलने पर कभी नहीं बदलते | हर संदेश में एक hop, एक deploy योग्य घटक, और कुछ latency जोड़ता है |
| routing नियम एक जगह रहते हैं, पठनीय और टेस्ट योग्य | router को हर गंतव्य जानना होगा, इसलिए यह coupling और बदलाव का एक बिंदु बन जाता है |
| प्राप्तकर्ता केवल वे संदेश देखते हैं जो उनके लिए हैं | एक बग वाला नियम एक साथ हर भेजने वाले के लिए ट्रैफ़िक ग़लत route करता है |
| failover और रखरखाव जैसे context-आधारित routing सपोर्ट करता है | stateful routing scale और पुनर्प्राप्त करना कठिन है |
| देखने में आसान: हर routing निर्णय लॉग और गिना जा सकता है | अति-उपयोग पर, routers की एक श्रृंखला प्रवाह को ट्रेस करना कठिन बनाती है |

केंद्रीय तनाव केंद्रीकरण और coupling के बीच है। सभी नियमों को एक router में रखना topology को दृश्यमान बनाता है और भेजने वालों को अनजान रखता है, जो मुद्दा है। इसका मतलब यह भी है कि router हर गंतव्य के बारे में जानता है और जब भी कोई गंतव्य प्रकट या ग़ायब होता है उसे बदलना होगा। जब वह दर्दनाक हो जाए (उदाहरण के लिए, जब कई टीमें स्वतंत्र रूप से प्राप्तकर्ता जोड़ती हैं), तो एक केंद्रीय नियम सूची संपादित करने के बजाय प्राप्तकर्ताओं को घोषित करने दें कि वे क्या चाहते हैं, एक [डायनेमिक राउटर](../डायनेमिक-राउटर/) या broker subscription फ़िल्टर के ज़रिए।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **नियम क्रम स्पष्ट बनाएँ।** एक क्रमबद्ध सूची और “पहला मेल जीतता है” अर्थ उपयोग करें। एक अक्रमबद्ध map में अतिव्यापी शर्तें अनिर्धारक बग का स्रोत हैं।
- **हमेशा एक डिफ़ॉल्ट रखें।** बेमेल संदेशों को एक दृश्यमान चैनल पर route करें और उस पर alert करें। उन्हें कभी चुपचाप न गिराएँ।
- **router को सामग्री के बारे में मूर्ख रखें।** headers या कुछ सुप्रसिद्ध फ़ील्ड पढ़ें। अगर निर्णय लेने के लिए आपको संदेश रूपांतरित करना है, तो router बहुत अधिक कर रहा है; उसके पहले एक [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) रखें।
- **routing keys के लिए headers को प्राथमिकता दें।** routing key को एक header में रखना router को बड़ी bodies parse करने से बचने देता है और broker को मूल रूप से routing करने देता है।
- **जब broker काम कर सके तो उसे उपयोग करें।** RabbitMQ exchanges, Amazon SNS subscription filter policies, और Azure Service Bus topic filters सभी broker के अंदर route करते हैं। एक एप्लिकेशन-स्तरीय router अपनी जगह तब कमाता है जब नियमों को ऐसा डेटा चाहिए जिसे broker नहीं देख सकता।
- **डिलीवरी गारंटियाँ संरक्षित रखें।** इनपुट संदेश को केवल तब स्वीकार करें जब आउटपुट चैनल पर भेजना सफल हो; वरना दोनों के बीच एक crash संदेश खो देता है।
- **तालिका टेस्ट करें, plumbing नहीं।** इन-मेमोरी चैनलों के साथ नियमों को unit test करें और असली broker के विरुद्ध एक integration test रखें।

## ज्ञात उपयोग

- Apache Camel अपने `choice` construct के ज़रिए सामग्री-आधारित routing देता है, dynamic routers, recipient lists, और routing slips के साथ, सभी पुस्तक के पैटर्न के नाम पर।
- Spring Integration payload-type, header-value, expression-आधारित, और recipient-list routers देता है।
- RabbitMQ direct, topic, और headers exchanges broker के अंदर routing key या header मानों से संदेशों को queues पर route करते हैं।
- Amazon SNS subscription filter policies और Azure Service Bus topic subscription नियम broker को हर सदस्य को केवल मेल खाते संदेश पहुँचाने देते हैं।

## संबंधित पैटर्न

- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): सबसे आम विशेषीकरण, केवल संदेश सामग्री पर routing।
- [मैसेज फ़िल्टर](../मैसेज-फ़िल्टर/): एक आउटपुट चैनल वाला एक router जो या तो आगे भेजता है या फेंकता है।
- [रेसिपिएंट लिस्ट](../रेसिपिएंट-लिस्ट/): एक संदेश को एक के बजाय कई चैनलों पर route करता है।
- [डायनेमिक राउटर](../डायनेमिक-राउटर/): एक router जिसके नियम रन टाइम पर स्वयं प्राप्तकर्ताओं द्वारा कॉन्फ़िगर होते हैं।
- [रूटिंग स्लिप](../रूटिंग-स्लिप/): hop दर hop तय करने के बजाय पूरा मार्ग संदेश से जोड़ता है।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): वह आर्किटेक्चर जिसमें एक router एक शाखा वाला फ़िल्टर है।
- [मैसेज चैनल](../मैसेज-चैनल/): वह इनपुट और आउटपुट जिन्हें router जोड़ता है।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ विकृत संदेश जाते हैं, केवल route न हो सकने वालों से अलग।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 3 Message Router प्रस्तुत करता है; अध्याय 7, “Message Routing”, इसके रूपांतर कवर करता है।
- Gregor Hohpe और Bobby Woolf, “Message Router”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageRouter.html>
- Apache Camel दस्तावेज़ीकरण, “Enterprise Integration Patterns”। <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Routers”। <https://docs.spring.io/spring-integration/reference/router.html>
- RabbitMQ दस्तावेज़ीकरण, “AMQP 0-9-1 Model Explained” (exchanges और routing)। <https://www.rabbitmq.com/tutorials/amqp-concepts>
- Amazon Web Services, “Amazon SNS message filtering”। <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, “Service Bus queues, topics, and subscriptions”, Azure दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/service-bus-queues-topics-subscriptions>
- Wikipedia, “Content-based routing”। <https://en.wikipedia.org/wiki/Content-based_routing>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
