---
title: मैसेज ब्रोकर
slug: मैसेज-ब्रोकर
category: enterprise-integration
kind: pattern
summary: कई applications के बीच संदेशों को एक केंद्रीय hub से route करें जो हर संदेश प्राप्त करता है, उसके गंतव्य तय करता है, ज़रूरत के अनुसार उसका अनुवाद करता है, और उसे आगे भेजता है।
aliases:
  - मैसेज ब्रोकर
  - संदेश दलाल
  - Message Broker
  - Integration hub
  - Hub-and-spoke integration
tags:
  - messaging
  - routing
  - integration
  - middleware
related:
  - ब्रोकर
  - मैसेज-बस
  - मैसेज-राउटर
  - मैसेज-ट्रांसलेटर
  - कैनोनिकल-डेटा-मॉडल
  - कंटेंट-आधारित-राउटर
  - पब्लिश-सब्सक्राइब-चैनल
  - नॉर्मलाइज़र
---
# मैसेज ब्रोकर

## सारांश

एक message broker एक केंद्रीय एकीकरण hub है। applications अपने संदेश broker को भेजते हैं और उससे संदेश प्राप्त करते हैं; broker तय करता है कि हर संदेश कहाँ जाना चाहिए, उसे हर प्राप्तकर्ता के अपेक्षित फ़ॉर्मेट में बदलता है, और उसे पहुँचाता है। भेजने वाले और प्राप्तकर्ता केवल broker को जानते हैं, इसलिए routing और अनुवाद नियम जो वरना हर जोड़ीवार कनेक्शन में बिखरे होते, एक जगह रहते हैं।

## अन्य नाम

एकीकरण hub, [hub-and-spoke](https://en.wikipedia.org/wiki/Spoke%E2%80%93hub_distribution_paradigm) एकीकरण। नाम से सावधान रहें: रोज़मर्रा की बोली में “message broker” का मतलब RabbitMQ या ActiveMQ जैसा एक [message-oriented middleware](https://en.wikipedia.org/wiki/Message-oriented_middleware) सर्वर भी है। वे प्रोडक्ट चैनल और डिलीवरी देते हैं। यहाँ वर्णित पैटर्न बीच में बैठने वाले routing और अनुवाद लॉजिक के बारे में है, जिसे आप ऐसे प्रोडक्ट के ऊपर बना सकते हैं।

## उद्देश्य

एक संदेश के गंतव्य को उसके भेजने वाले से अलग करें और संदेशों के प्रवाह पर केंद्रीय नियंत्रण रखें, हर संदेश को एक ऐसे hub से route करके जो इस बात के नियमों का मालिक है कि संदेश कहाँ जाते हैं और कैसे रूपांतरित होते हैं।

## समस्या

चिकित्सा आपूर्ति का एक वितरक छह मूल सिस्टम चलाता है: एक ग्राहक संबंध प्रबंधन (CRM) सिस्टम, एक ऑर्डर प्रबंधन सिस्टम, एक गोदाम प्रबंधन सिस्टम, एक बिलिंग सिस्टम, एक आपूर्तिकर्ता portal, और एक रिपोर्टिंग warehouse। वर्षों में बात करने की ज़रूरत वाली हर जोड़ी को अपना कनेक्शन मिला। ऑर्डर सिस्टम गोदाम को fixed-width टेक्स्ट में और बिलिंग को XML के रूप में ऑर्डर भेजता है। CRM ग्राहक बदलाव ऑर्डर, बिलिंग, और रिपोर्टिंग को तीन अलग आकारों में धकेलता है। जब बिलिंग एक विक्रेता प्रोडक्ट से दूसरे पर गई, तो चार दूसरे सिस्टम को अपना बाहरी कोड बदलना पड़ा।

n सिस्टम के साथ, point-to-point एकीकरण को n(n-1)/2 तक कनेक्शन चाहिए हो सकते हैं, हर एक अपने routing निर्णयों और फ़ॉर्मेट रूपांतरणों के साथ। छह सिस्टम का मतलब 15 तक एकीकरण; बारह का मतलब 66 तक। कोई हर भेजने वाले का कोड पढ़े बिना “ग्राहक अपडेट कौन प्राप्त करता है?” का उत्तर नहीं दे सकता। एक सातवाँ सिस्टम जोड़ना, नया ई-कॉमर्स storefront, मौजूदा अधिकांश को छूने का मतलब है।

routing ज्ञान ही समस्या है। यह हर भेजने वाले में फैला है, और हर भेजने वाला हर प्राप्तकर्ता में हर बदलाव की क़ीमत चुकाता है।

## संदर्भ और प्रभावी कारक

- **कई applications, कई प्रवाह।** एकीकरणों की संख्या सिस्टम की संख्या से बहुत तेज़ी से बढ़ती है।
- **भेजने वालों को प्राप्तकर्ता नहीं जानने चाहिए।** अपने प्राप्तकर्ताओं का नाम लेने वाले भेजने वाले को उनके बदलने पर बदलना होगा।
- **फ़ॉर्मेट भिन्न हैं और भिन्न रहेंगे।** पैकेज्ड applications और legacy सिस्टम को एक schema पर सहमत नहीं कराया जा सकता।
- **किसी को बड़ी तस्वीर चाहिए।** operations, सुरक्षा, और ऑडिट टीमें यह देखने, निगरानी करने, और नियंत्रित करने के लिए एक जगह चाहती हैं कि कौन से संदेश कहाँ जाते हैं।
- **केंद्रीय घटक जोखिम केंद्रित करते हैं।** एक hub जिससे हर संदेश गुज़रता है एक throughput बाधा और एक single point of failure है जब तक आप दोनों के लिए डिज़ाइन न करें।
- **केंद्रीय टीमें भी बाधा बनती हैं।** अगर एक प्रवाह में हर बदलाव को एकीकरण टीम चाहिए, तो डिलीवरी धीमी होती है।

## समाधान

केंद्र में एक message broker रखें। हर application एक आने वाले और एक जाने वाले चैनल के साथ broker से जुड़ता है, आमतौर पर एक [चैनल अडैप्टर](../चैनल-अडैप्टर/) या एक [मैसेजिंग गेटवे](../मैसेजिंग-गेटवे/) के ज़रिए। broker हर संदेश प्राप्त करता है, उसे एक साझा आंतरिक रूप में अनुवाद करता है, गंतव्य तय करने के लिए routing नियम लागू करता है, संदेश को हर गंतव्य के फ़ॉर्मेट में अनुवाद करता है, और उसे आगे भेजता है।

प्रतिभागी हैं:

- **Spoke applications**: एकीकृत किए जा रहे सिस्टम। हर एक केवल broker से बात करता है।
- **आने वाले अनुवादक**: हर application के मूल फ़ॉर्मेट को broker के आंतरिक मॉडल में बदलते हैं, अक्सर एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/)। साथ में वे एक [नॉर्मलाइज़र](../नॉर्मलाइज़र/) के रूप में काम करते हैं।
- **Routing नियम**: प्रति संदेश तय करते हैं कि किन applications को उसे प्राप्त करना चाहिए। आंतरिक रूप से ये [मैसेज राउटर](../मैसेज-राउटर/) घटक हैं, अक्सर [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) और recipient-list नियम।
- **जाने वाले अनुवादक**: [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/) घटकों का उपयोग करके आंतरिक मॉडल से हर प्राप्तकर्ता के फ़ॉर्मेट में बदलते हैं।
- **Broker runtime**: नियमों और अनुवादकों की मेज़बानी करता है, चैनल प्रबंधित करता है, और निगरानी और त्रुटि प्रबंधन देता है।

EIP पुस्तक Message Broker को एक आर्किटेक्चरल पैटर्न के रूप में प्रस्तुत करती है जो इन छोटे routing और रूपांतरण पैटर्न को एक hub में बाँधता है। इसकी तुलना तीन पड़ोसियों से करें:

- [ब्रोकर](../ब्रोकर/) आर्किटेक्चर पैटर्न (POSA पुस्तकों से) remote invocation के बारे में है: clients proxies के ज़रिए सर्विस को कॉल करते हैं, और broker सर्वर ढूँढता है। Message Broker applications के बीच asynchronous संदेशों को route करने के बारे में है।
- एक [मैसेज बस](../मैसेज-बस/) साझा infrastructure है जहाँ applications साझा चैनलों, संदेश फ़ॉर्मेट, और commands पर सहमत होते हैं, ताकि वे बीच में एक स्मार्ट hub के बिना बात कर सकें। एक bus सहमति को किनारों पर धकेलता है; एक broker बुद्धि को केंद्र में रखता है।
- एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) प्राप्तकर्ताओं को सदस्यता लेकर चुनने देता है कि वे क्या सुनें। एक broker केंद्रीय नियमों के अनुसार उनके लिए तय करता है।

## संरचना

```mermaid
flowchart LR
    CRM[CRM] --> In1[Inbound translator]
    Orders[Order system] --> In2[Inbound translator]
    In1 --> Router{Routing rules}
    In2 --> Router
    Router --> Out1[Outbound translator]
    Router --> Out2[Outbound translator]
    Router --> Out3[Outbound translator]
    Out1 --> Billing[Billing]
    Out2 --> WMS[Warehouse]
    Out3 --> Reporting[Reporting]
    subgraph Broker[Message broker hub]
        In1
        In2
        Router
        Out1
        Out2
        Out3
    end
```

संदेश बाईं ओर हर भेजने वाले के मूल फ़ॉर्मेट में प्रवेश करते हैं। आने वाले अनुवादक उन्हें canonical रूप में बदलते हैं, routing नियम गंतव्य चुनते हैं, और जाने वाले अनुवादक हर प्राप्तकर्ता का फ़ॉर्मेट बनाते हैं। storefront जोड़ने का मतलब एक आने वाला अनुवादक, शायद एक जाने वाला अनुवादक, और कुछ routing नियम है। कोई मौजूदा application नहीं बदलता।

## उदाहरण

नीचे का broker ऐसे hub का application-पक्ष मूल है। एक `Transport` interface अंतर्निहित messaging प्रोडक्ट का प्रतिनिधित्व करता है। routing नियम डेटा और predicates हैं, इसलिए उन्हें एक फ़ाइल में सूचीबद्ध, टेस्ट, और समीक्षा किया जा सकता है।

```typescript
interface RawMessage {
  source: string;       // which application sent it
  contentType: string;  // "application/json", "text/x-fixed-width", ...
  body: string;
  headers: Record<string, string>;
}

interface Transport {
  subscribe(channel: string, handler: (message: RawMessage) => Promise<void>): void;
  send(channel: string, message: RawMessage): Promise<void>;
}

// Canonical model shared inside the hub.
type CanonicalEvent =
  | { kind: "CustomerChanged"; customerId: string; name: string; creditHold: boolean; region: string }
  | { kind: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; region: string };

interface Spoke {
  name: string;
  inboundChannel: string;
  outboundChannel: string;
  toCanonical?: (message: RawMessage) => CanonicalEvent;
  fromCanonical?: (event: CanonicalEvent) => RawMessage;
}

interface RoutingRule {
  name: string;
  matches: (event: CanonicalEvent) => boolean;
  destinations: string[];
}

class UnroutableMessageError extends Error {}

class MessageBroker {
  private readonly spokes = new Map<string, Spoke>();

  constructor(
    private readonly transport: Transport,
    private readonly rules: RoutingRule[],
    private readonly invalidChannel: string,
  ) {}

  register(spoke: Spoke): void {
    this.spokes.set(spoke.name, spoke);
    if (spoke.toCanonical) {
      this.transport.subscribe(spoke.inboundChannel, (message) => this.route(spoke, message));
    }
  }

  private async route(sender: Spoke, message: RawMessage): Promise<void> {
    let event: CanonicalEvent;
    try {
      event = sender.toCanonical!(message);
    } catch (error) {
      await this.transport.send(this.invalidChannel, { ...message, headers: { ...message.headers, error: String(error) } });
      return;
    }

    const destinations = new Set(this.rules.filter((r) => r.matches(event)).flatMap((r) => r.destinations));
    destinations.delete(sender.name); // never echo a message back to its sender
    if (destinations.size === 0) throw new UnroutableMessageError(`no route for ${event.kind} from ${sender.name}`);

    await Promise.all(
      [...destinations].map(async (name) => {
        const target = this.spokes.get(name);
        if (!target?.fromCanonical) throw new UnroutableMessageError(`destination ${name} is not registered`);
        const outbound = target.fromCanonical(event);
        outbound.headers["correlation-id"] = message.headers["correlation-id"] ?? crypto.randomUUID();
        await this.transport.send(target.outboundChannel, outbound);
      }),
    );
  }
}
```

बिज़नेस के लिए दिलचस्प हिस्सा नियम टेबल और अनुवादक हैं। गोदाम fixed-width टेक्स्ट चाहता है; रिपोर्टिंग JSON चाहती है; बिलिंग को credit hold पर ग्राहकों के बारे में तुरंत सुनना होगा:

```typescript
declare const transport: Transport;

const rules: RoutingRule[] = [
  { name: "orders-to-fulfillment", matches: (e) => e.kind === "OrderPlaced", destinations: ["warehouse", "billing", "reporting"] },
  { name: "customer-to-orders", matches: (e) => e.kind === "CustomerChanged", destinations: ["orders", "reporting"] },
  { name: "credit-holds-to-billing", matches: (e) => e.kind === "CustomerChanged" && e.creditHold, destinations: ["billing"] },
];

const broker = new MessageBroker(transport, rules, "hub.invalid");

broker.register({
  name: "crm",
  inboundChannel: "crm.out",
  outboundChannel: "crm.in",
  toCanonical: (m) => {
    const c = JSON.parse(m.body) as { id: string; displayName: string; onHold: "Y" | "N"; territory: string };
    return { kind: "CustomerChanged", customerId: c.id, name: c.displayName, creditHold: c.onHold === "Y", region: c.territory };
  },
});

broker.register({
  name: "warehouse",
  inboundChannel: "wms.out",
  outboundChannel: "wms.in",
  fromCanonical: (e) => {
    if (e.kind !== "OrderPlaced") throw new UnroutableMessageError("warehouse accepts orders only");
    const lines = e.lines.map((l) => `${l.sku.padEnd(12)}${String(l.quantity).padStart(6, "0")}`).join("\n");
    return { source: "hub", contentType: "text/x-fixed-width", body: `ORD${e.orderId.padEnd(16)}\n${lines}`, headers: {} };
  },
});

broker.register({
  name: "reporting",
  inboundChannel: "reporting.out",
  outboundChannel: "reporting.in",
  fromCanonical: (e) => ({ source: "hub", contentType: "application/json", body: JSON.stringify(e), headers: {} }),
});
// orders and billing are registered the same way.
```

ध्यान दें कि क्या अनुपस्थित है: CRM नहीं जानता कि बिलिंग मौजूद है, और गोदाम नहीं जानता कि ऑर्डर कहाँ से आते हैं। नियम टेबल एकीकरण परिदृश्य का दस्तावेज़ीकरण भी है।

## कब उपयोग करें

- आप कई applications एकीकृत करते हैं, विशेष रूप से पैकेज्ड या legacy सिस्टम जिन्हें आप बदल नहीं सकते, और point-to-point कनेक्शन गुणा हो रहे हैं।
- applications अलग फ़ॉर्मेट और protocols उपयोग करते हैं, और आप रूपांतरणों का मालिक होने के लिए एक जगह चाहते हैं।
- एक केंद्रीय टीम एकीकरण, निगरानी, और अनुपालन के लिए ज़िम्मेदार है, और उसे प्रवाह देखने और नियंत्रित करने के लिए एक जगह चाहिए।
- routing नियम applications से अधिक बार बदलते हैं, उदाहरण के लिए जैसे क्षेत्र, भागीदार, या सहायक कंपनियाँ जोड़ी जाती हैं।
- आपको हर संदेश का सुसंगत cross-cutting प्रबंधन चाहिए: ऑडिटिंग, अमान्य संदेश प्रबंधन, और replay।

## कब उपयोग न करें

- आपके पास एक टीम के स्वामित्व वाली मुट्ठी भर सर्विस हैं जो इवेंट फ़ॉर्मेट पर सहमत हो सकती हैं। एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) या “स्मार्ट endpoints और मूर्ख pipes” वाला एक [मैसेज बस](../मैसेज-बस/) सरल है।
- कई स्वायत्त टीमें स्वतंत्र रूप से ship करती हैं। एक केंद्रीय hub जिससे हर बदलाव को गुज़रना होगा एक संगठनात्मक बाधा बन जाता है।
- आपको कुछ प्रवाहों पर बहुत ऊँचा throughput या बहुत कम latency चाहिए। एक सीधा चैनल अतिरिक्त hop और अनुवाद लागत से बचता है।
- broker बिज़नेस लॉजिक (मूल्य निर्धारण, पात्रता, स्वीकृतियाँ) रखने लगेगा। वह applications में या एक [प्रोसेस मैनेजर](../प्रोसेस-मैनेजर/) में होना चाहिए।
- आपको केवल remote कॉल के लिए स्थान पारदर्शिता चाहिए। वह [ब्रोकर](../ब्रोकर/) आर्किटेक्चर पैटर्न है, यह नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| n(n-1)/2 तक point-to-point एकीकरणों को hub के n कनेक्शनों में घटाता है | hub एक संभावित single point of failure और throughput बाधा है |
| भेजने वाले और प्राप्तकर्ता एक-दूसरे को नहीं जानते | हर प्रवाह hub टीम और उसके release चक्र पर निर्भर है |
| routing और अनुवाद नियम एक समीक्षा योग्य जगह में रहते हैं | hub लॉजिक के एक बड़े, नाज़ुक भंडार में बढ़ सकता है |
| केंद्रीय निगरानी, ऑडिटिंग, और त्रुटि प्रबंधन | हर संदेश पर एक अतिरिक्त hop और अतिरिक्त रूपांतरण |
| नए applications मौजूदा को बदले बिना जुड़ते हैं | canonical मॉडल ऐसे समझौतों में भटकते हैं जो किसी सिस्टम पर अच्छे से फ़िट नहीं होते |

केंद्रीय तनाव केंद्रीय नियंत्रण और टीम स्वायत्तता के बीच है। एक hub आपको हर एकीकरण देखने, शासित करने, और बदलने के लिए एक जगह देता है, जो ठीक वही है जो कई पैकेज्ड applications वाली कंपनी को चाहिए। वही hub बदलाव अनुरोधों की एक queue और लॉजिक का कूड़ाघर बन जाता है जब कई स्वतंत्र टीमें अपनी सर्विस बनाती हैं। यही मुख्य कारण है कि microservices आंदोलन ने “स्मार्ट endpoints और मूर्ख pipes” को प्राथमिकता दी। broker वहाँ उपयोग करें जहाँ applications स्मार्ट नहीं हो सकते, और उसे पतला रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **hub को stateless रखें और उसे क्षैतिज रूप से scale करें।** एक ही आने वाले चैनलों से [प्रतिस्पर्धी कंज़्यूमर](../प्रतिस्पर्धी-कंज़्यूमर/) के रूप में पढ़ने वाले कई इंस्टेंस चलाएँ। कोई भी स्टेट messaging सिस्टम या एक डेटाबेस में रखें।
- **brokers के एक पदानुक्रम पर विचार करें।** EIP पुस्तक बड़े परिदृश्यों के लिए इसकी सिफ़ारिश करती है: प्रति बिज़नेस इकाई या क्षेत्र एक स्थानीय broker स्थानीय ट्रैफ़िक route करता है, और एक उच्च-स्तरीय broker उनके बीच ट्रैफ़िक संभालता है, बिल्कुल एक नेटवर्क में subnets की तरह।
- **एक अमान्य संदेश चैनल उपयोग करें।** अनुवाद में विफल संदेशों को कहीं दृश्यमान जाना चाहिए, कभी चुपचाप गिराए नहीं जाने चाहिए ([अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) देखें)।
- **नियम टेबल को कोड मानें।** उसका वर्ज़न करें, समीक्षा करें, और हर नियम के लिए नमूना संदेशों से टेस्ट करें।
- **canonical मॉडल का वर्ज़न करें।** फ़ील्ड जोड़ना आसान है; अर्थ बदलना नहीं। अनुवादक तोड़ने वाले बदलावों को सहनीय बनाते हैं, लेकिन केवल अगर आप जानबूझकर वर्ज़न करें।
- **hub को orchestrate न करने दें।** routing और अनुवाद उसका काम है। बहु-क़दम बिज़नेस प्रक्रियाएँ एक process manager में होनी चाहिए, जो broker के बगल में चल सकता है।

## ज्ञात उपयोग

- एकीकरण brokers, जो hub-आधारित routing और रूपांतरण देते हैं, जैसे आईबीएम इंटीग्रेशन बस (पहले WebSphere Message Broker), टिब्को, और माइक्रोसॉफ़्ट बिज़टॉक सर्वर।
- अपाचे कैमल और स्प्रिंग इंटीग्रेशन, जावा में broker-शैली hubs बनाने के लिए आमतौर पर उपयोग किए जाते हैं।
- अमेज़न EventBridge जैसे cloud इवेंट routers, जहाँ केंद्रीय नियम इवेंट मिलाते हैं और उन्हें targets पर route करते हैं, वैकल्पिक रूप से इनपुट रूपांतरित करते हुए।
- एज़्योर Logic Apps की एंटरप्राइज़ एकीकरण सुविधाएँ, जो business-to-business संदेशों के लिए schema mapping और routing देती हैं।

## संबंधित पैटर्न

- [ब्रोकर](../ब्रोकर/): एक मध्यस्थ के ज़रिए remote invocation का आर्किटेक्चर पैटर्न; भावना में संबंधित, उद्देश्य में भिन्न।
- [मैसेज बस](../मैसेज-बस/): वह विकल्प जो एक स्मार्ट hub के बजाय साझा फ़ॉर्मेट और चैनलों पर निर्भर है।
- [मैसेज राउटर](../मैसेज-राउटर/): broker के अंदर routing building block।
- [मैसेज ट्रांसलेटर](../मैसेज-ट्रांसलेटर/): broker के अंदर रूपांतरण building block।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): साझा आंतरिक मॉडल जो अनुवादकों को गुणा होने से रोकता है।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): एक hub में सबसे आम प्रकार का routing नियम।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): एक केंद्रीय नियम के बजाय प्राप्तकर्ताओं को सदस्यता से चुनने देता है।
- [नॉर्मलाइज़र](../नॉर्मलाइज़र/): कई आने वाले फ़ॉर्मेट को एक में बदलता है, जैसा broker का आने वाला पक्ष करता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। Message Broker की मूल कैटलॉग प्रविष्टि। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe और Bobby Woolf, “Message Broker”, enterpriseintegrationpatterns.com। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad, और Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996। तुलना के लिए Broker आर्किटेक्चर पैटर्न का वर्णन करती है।
- James Lewis और Martin Fowler, “Microservices”, martinfowler.com, 2014। केंद्रीय एकीकरण hubs की प्रतिक्रिया के रूप में “smart endpoints and dumb pipes” पर चर्चा करता है। <https://martinfowler.com/articles/microservices.html>
- Apache Camel दस्तावेज़ीकरण, “Message Broker”। <https://camel.apache.org/components/latest/eips/message-broker.html>
- Amazon Web Services, “What Is Amazon EventBridge?”, Amazon EventBridge User Guide। <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html>
- Microsoft, “Publisher-Subscriber pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, “Message broker”। <https://en.wikipedia.org/wiki/Message_broker>
- Wikipedia, “Enterprise service bus”। <https://en.wikipedia.org/wiki/Enterprise_service_bus>
