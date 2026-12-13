---
title: डेटाटाइप चैनल
slug: डेटाटाइप-चैनल
category: enterprise-integration
kind: pattern
summary: हर प्रकार के डेटा के लिए एक अलग चैनल उपयोग करें, ताकि हर प्राप्तकर्ता उसका निरीक्षण किए बिना जाने कि उसे किस प्रकार का संदेश मिलेगा।
aliases:
  - डेटाटाइप चैनल
  - टाइप्ड चैनल
  - Datatype Channel
  - Typed Channel
tags:
  - messaging
  - channel-design
  - schemas
  - integration
  - eip
related:
  - मैसेज-चैनल
  - फ़ॉर्मेट-इंडिकेटर
  - कंटेंट-आधारित-राउटर
  - सेलेक्टिव-कंज़्यूमर
  - अमान्य-मैसेज-चैनल
  - कैनोनिकल-डेटा-मॉडल
  - पॉइंट-टू-पॉइंट-चैनल
  - पब्लिश-सब्सक्राइब-चैनल
---
# डेटाटाइप चैनल

## सारांश

एक datatype चैनल ठीक एक टाइप के संदेश ढोता है। ख़रीद ऑर्डर, क़ीमत अपडेट, और स्टॉक समायोजन को एक चैनल पर मिलाने और प्राप्तकर्ताओं से यह पता लगवाने के बजाय कि हर संदेश क्या है, आप हर टाइप को उसका अपना चैनल देते हैं। तब चैनल का नाम प्राप्तकर्ता को बताता है कि उसे क्या मिलेगा, और प्राप्तकर्ता हर संदेश को एक ही तरह संसाधित कर सकता है।

## अन्य नाम

टाइप्ड चैनल (typed channel)। व्यवहार में टीमें इसे नाम से पुकारने के बजाय अक्सर एक नामकरण परिपाटी के रूप में व्यक्त करती हैं, जैसे `inventory.stock-adjusted.v1`।

## उद्देश्य

हर चैनल को एक अकेले डेटा टाइप को समर्पित करके, एक प्राप्तकर्ता को उस चैनल से जानने दें जिस पर संदेश आया कि उसे कैसे संसाधित करना है।

## समस्या

एक खुदरा विक्रेता एक आने वाले चैनल, `supplier.inbound`, के ज़रिए अपने आपूर्तिकर्ताओं से एकीकृत होता है। आपूर्तिकर्ता उस पर तीन प्रकार के दस्तावेज़ भेजते हैं: ख़रीद ऑर्डर स्वीकृतियाँ, क़ीमत सूची अपडेट, और स्टॉक उपलब्धता रिपोर्ट। प्राप्त करने वाली सर्विस हर संदेश पढ़ती है, root element या कुछ फ़ील्ड देखती है, अनुमान लगाती है कि यह कौन सा दस्तावेज़ है, और सही handler को भेजती है।

अनुमान तब तक काम करता रहा जब तक एक आपूर्तिकर्ता ने अपनी क़ीमत सूची में एक `items` array नहीं जोड़ा, जिसे dispatcher “ख़रीद ऑर्डर स्वीकृति” के संकेत के रूप में उपयोग करता था। दो दिन तक, क़ीमत अपडेट ऑर्डर स्वीकृतियों के रूप में संसाधित हुए, असंबंधित ऑर्डर को पुष्ट के रूप में चिह्नित करते हुए। इस बीच, हर नए दस्तावेज़ टाइप के लिए dispatcher बदलना पड़ा, कोड का वह एक टुकड़ा जिस पर हर आपूर्तिकर्ता एकीकरण निर्भर था, और बड़ी क़ीमत सूचियों के एक झोंके ने उन स्टॉक रिपोर्ट में देरी की जिनकी स्टोर पेजों को मिनटों में ज़रूरत थी।

प्राप्तकर्ताओं को अनुमान नहीं लगाना चाहिए। एक संदेश का टाइप किसी के उसे खोलने से पहले स्पष्ट होना चाहिए।

## संदर्भ और प्रभावी कारक

- **एक संदेश संसाधित करने के लिए प्राप्तकर्ताओं को टाइप जानना होगा।** parsing, सत्यापन, और बिज़नेस लॉजिक सभी इस पर निर्भर हैं।
- **टाइप खोजने के लिए सामग्री का निरीक्षण नाज़ुक है।** फ़ॉर्मेट विकसित होने पर अनुमान-नियम टूटते हैं, और वे टाइप-पहचान लॉजिक को हर प्राप्तकर्ता में फैलाते हैं।
- **अलग टाइप के अलग सेवा स्तर हैं।** स्टॉक रिपोर्ट को कम latency चाहिए हो सकती है; क़ीमत सूचियाँ बड़ी हो सकती हैं और प्रतीक्षा कर सकती हैं। एक चैनल साझा करना एक backlog साझा करना है।
- **अलग टाइप के अलग श्रोता हैं।** ख़रीद विभाग को स्वीकृतियों की परवाह है; merchandising को क़ीमतों की। उन्हें मिलाना हर उपभोक्ता को दूसरे का डेटा पढ़ने और छोड़ने को मजबूर करता है।
- **चैनल मुफ़्त नहीं हैं।** हर एक बनाए रखने को कॉन्फ़िगरेशन, निगरानी, अनुमतियाँ, और नामकरण है। सैकड़ों छोटे चैनल अपना बोझ बन जाते हैं।
- **टाइप विकसित होते हैं।** एक स्कीमा बदलाव को उन प्राप्तकर्ताओं को नहीं तोड़ना चाहिए जिन्होंने अभी अपग्रेड नहीं किया।

## समाधान

प्रति संदेश टाइप एक चैनल बनाएँ और भेजने वालों से हर संदेश उसके टाइप के चैनल पर प्रकाशित करवाएँ। प्राप्तकर्ता उन टाइप के चैनलों की सदस्यता लेते हैं जिन्हें वे संभालते हैं (हर चैनल broker पर एक [message queue](https://en.wikipedia.org/wiki/Message_queue) या topic है) और मान सकते हैं कि एक चैनल पर आने वाली हर चीज़ उस टाइप की है। चैनल का नाम संदेश के स्कीमा के साथ-साथ अनुबंध का हिस्सा बन जाता है।

प्रतिभागी हैं:

- **भेजने वाला**: अपने बनाए हर संदेश का टाइप जानता है और मेल खाता चैनल चुनता है।
- **Datatype चैनल**: प्रति टाइप एक [मैसेज चैनल](../मैसेज-चैनल/)। हर एक एक [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) या एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) हो सकता है, इस पर निर्भर कि टाइप को कौन से डिलीवरी अर्थ चाहिए।
- **प्राप्तकर्ता**: प्रति टाइप सदस्यता लेते हैं और टाइप पहचान के बिना संदेश संसाधित करते हैं। वे फिर भी सत्यापित करते हैं, क्योंकि एक चैनल परिपाटी एक गारंटी नहीं है।
- **अमान्य संदेश चैनल**: जहाँ एक प्राप्तकर्ता ऐसा संदेश भेजता है जो उसके चैनल के टाइप से मेल नहीं खाता, ताकि ग़लती दृश्यमान हो। [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) देखें।

अगर एक भेजने वाला टाइप अलग नहीं कर सकता (उदाहरण के लिए, एक आपूर्तिकर्ता gateway जो सब कुछ एक endpoint पर प्राप्त करता है), तो किनारे पर एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) रखें ताकि संदेशों को एक बार datatype चैनलों पर छाँटा जाए, ताकि बाकी सिस्टम कभी एक मिश्रित stream न देखे।

Datatype Channel का एक आम विकल्प है: एक चैनल रखें और हर संदेश को एक header में उसके टाइप से टैग करें, [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) पैटर्न, और प्राप्तकर्ताओं से टैग पर dispatch करवाएँ या एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) से फ़िल्टर करवाएँ। यह अच्छा काम करता है जब टाइप निकट संबंधित हों और एक श्रोता साझा करें। एक header में एक टैग फिर भी सामग्री से अनुमान लगाने से कहीं बेहतर है।

टाइप्ड भाषाओं में आप विचार को कोड में ले जा सकते हैं: अपने संदेश टाइप से parameterized एक चैनल handle एक चैनल पर ग़लत टाइप प्रकाशित करने को एक compile-time त्रुटि बनाता है। यह प्रक्रिया सीमा के पार विस्तारित [type safety](https://en.wikipedia.org/wiki/Type_safety) है, भेजने वाले पक्ष पर compiler द्वारा और प्राप्त करने वाले पक्ष पर सत्यापन द्वारा लागू।

## संरचना

```mermaid
flowchart LR
    G[Supplier gateway] --> R{Content-Based Router}
    R -->|PurchaseOrderAck| C1[(supplier.po-ack.v1)]
    R -->|PriceListUpdate| C2[(supplier.price-list.v2)]
    R -->|StockReport| C3[(supplier.stock-report.v1)]
    C1 --> P[Purchasing service]
    C2 --> M[Merchandising service]
    C3 --> S[Storefront availability]
    C3 --> P
    P -.->|wrong type| X[(supplier.invalid)]
```

आपूर्तिकर्ता gateway अब भी बाहरी दुनिया से एक मिश्रित stream प्राप्त करता है, लेकिन किनारे पर एक router उसे एक बार, स्पष्ट दस्तावेज़ टाइप से, छाँटता है। तब से, हर टाइप अपने चैनल पर नाम में अपने वर्ज़न के साथ यात्रा करता है। ख़रीद विभाग स्वीकृतियाँ और स्टॉक रिपोर्ट पढ़ता है, merchandising क़ीमत सूचियाँ पढ़ता है, और storefront स्टॉक रिपोर्ट पढ़ता है। बड़ी क़ीमत सूचियों का एक झोंका अब स्टॉक रिपोर्ट में देरी नहीं करता, क्योंकि वे अब एक backlog साझा नहीं करते। अपने चैनल के स्कीमा में विफल होने वाला संदेश अमान्य संदेश चैनल पर जाता है।

## उदाहरण

हर चैनल को उसके टाइप और एक रन-टाइम जाँच के साथ घोषित करके शुरू करें। generic parameter चैनल के नाम को उसके payload टाइप से बाँधता है।

```typescript
interface ChannelDefinition<T> {
  readonly name: string;
  readonly is: (value: unknown) => value is T;
}

function defineChannel<T>(name: string, is: (value: unknown) => value is T): ChannelDefinition<T> {
  return { name, is };
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

interface PurchaseOrderAck { poNumber: string; supplierId: string; accepted: boolean; promisedDate: string }
interface PriceListUpdate { supplierId: string; effectiveFrom: string; prices: { sku: string; unitCostCents: number }[] }
interface StockReport { supplierId: string; asOf: string; levels: { sku: string; available: number }[] }

export const SupplierChannels = {
  poAck: defineChannel<PurchaseOrderAck>("supplier.po-ack.v1", (v): v is PurchaseOrderAck =>
    isRecord(v) && typeof v.poNumber === "string" && typeof v.accepted === "boolean"),
  priceList: defineChannel<PriceListUpdate>("supplier.price-list.v2", (v): v is PriceListUpdate =>
    isRecord(v) && typeof v.effectiveFrom === "string" && Array.isArray(v.prices)),
  stockReport: defineChannel<StockReport>("supplier.stock-report.v1", (v): v is StockReport =>
    isRecord(v) && typeof v.asOf === "string" && Array.isArray(v.levels)),
} as const;
```

एक टाइप्ड messaging facade untyped broker क्लाइंट को लपेटता है। इसकी `publish` मेथड केवल एक ऐसा payload स्वीकार करती है जो चैनल के टाइप से मेल खाता हो, और इसकी `subscribe` मेथड handler के देखने से पहले हर आने वाले संदेश को चैनल के guard के विरुद्ध सत्यापित करती है।

```typescript
interface RawBroker {
  publish(channel: string, body: string, headers: Record<string, string>): Promise<void>;
  subscribe(channel: string, handler: (body: string, headers: Record<string, string>) => Promise<void>): Promise<void>;
}

export class TypedMessaging {
  constructor(private readonly broker: RawBroker, private readonly invalidChannel = "supplier.invalid") {}

  publish<T>(channel: ChannelDefinition<T>, payload: T, correlationId: string): Promise<void> {
    return this.broker.publish(channel.name, JSON.stringify(payload), {
      "content-type": "application/json",
      "correlation-id": correlationId,
    });
  }

  subscribe<T>(channel: ChannelDefinition<T>, handler: (payload: T) => Promise<void>): Promise<void> {
    return this.broker.subscribe(channel.name, async (body, headers) => {
      let parsed: unknown;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = undefined;
      }
      if (!channel.is(parsed)) {
        await this.broker.publish(this.invalidChannel, body, { ...headers, "x-expected-channel": channel.name });
        return;
      }
      await handler(parsed);
    });
  }
}
```

उपयोग स्वाभाविक रूप से पढ़ता है, और compiler भेजने वाले पक्ष की रक्षा करता है:

```typescript
declare const broker: RawBroker;
declare const storefront: { updateAvailability(sku: string, available: number): Promise<void> };
const messaging = new TypedMessaging(broker);

await messaging.subscribe(SupplierChannels.stockReport, async (report) => {
  // report is a StockReport here; no type sniffing.
  for (const { sku, available } of report.levels) {
    await storefront.updateAvailability(sku, available);
  }
});

await messaging.publish(
  SupplierChannels.stockReport,
  { supplierId: "acme-tools", asOf: "2026-05-04T06:00:00Z", levels: [{ sku: "DRILL-18V", available: 140 }] },
  "batch-2026-05-04",
);

// Compile-time error: a PriceListUpdate is not a StockReport.
// await messaging.publish(SupplierChannels.stockReport, { supplierId: "acme-tools", effectiveFrom: "2026-06-01", prices: [] }, "x");
```

हाथ से लिखे guards उदाहरण को निर्भरता-मुक्त रखते हैं। एक वास्तविक सिस्टम में, TypeScript टाइप और सत्यापक दोनों एक स्कीमा (JSON Schema, Avro, या Protocol Buffers) से जनरेट करें ताकि वे अलग न बह सकें। narrowing पर TypeScript handbook का अध्याय ऊपर उपयोग किए type-predicate signatures को समझाता है।

## कब उपयोग करें

- कई संदेश टाइप एक ही सिस्टम के बीच बहते हैं, और प्राप्तकर्ता अन्यथा उन्हें अलग बताने के लिए सामग्री का निरीक्षण करेंगे।
- टाइप के अलग उपभोक्ता हैं, इसलिए उन्हें मिलाना उपभोक्ताओं को एक-दूसरे के संदेश पढ़ने और फेंकने को मजबूर करता है।
- टाइप को अलग सेवा स्तर, अवधारण, सुरक्षा अनुमतियाँ, या scaling चाहिए।
- आप चाहते हैं कि चैनल कैटलॉग दस्तावेज़ीकरण का भी काम करे: हर चैनल नाम आपको बताता है कि उससे क्या बहता है।
- आप एक नया एकीकरण डिज़ाइन कर रहे हैं और शुरू से चैनल लेआउट चुन सकते हैं।

## कब उपयोग न करें

- टाइप असंख्य, निकट संबंधित, और साथ उपभोग होते हैं, जैसे एक aggregate के दर्जनों इवेंट टाइप जिन्हें हर उपभोक्ता क्रम में चाहता है। एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) वाला एक अकेला चैनल टाइप के पार क्रम संरक्षित करता है और चैनल फैलाव से बचता है।
- टाइप के पार प्रति-entity क्रम मायने रखता है, उदाहरण के लिए “ऑर्डर बनाया गया” “ऑर्डर रद्द हुआ” से पहले संसाधित होना चाहिए। उन्हें चैनलों में बाँटना उनका सापेक्ष क्रम खो देता है।
- broker प्रति चैनल शुल्क या सीमा लगाता है और आपको उनमें से हज़ारों चाहिए होंगे। इसके बजाय टाइप परिवार से समूहबद्ध करें।
- भेजने वाला टाइप नहीं जान सकता। तब समस्या को हर प्राप्तकर्ता पर धकेलने के बजाय किनारे पर एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) से route करें।
- “टाइप” के बीच एकमात्र अंतर एक ही अवधारणा पर एक वर्ज़न नंबर है और उपभोक्ता दोनों संभाल सकते हैं। एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/) एक नए चैनल से पूरी तरह बचा सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ता चैनल से टाइप जानते हैं; कोई सामग्री सूँघना नहीं | बनाने, सुरक्षित करने, निगरानी करने, और नाम देने को अधिक चैनल |
| हर टाइप को उसका अपना backlog, scaling, और अनुमतियाँ मिलती हैं | अलग टाइप के बीच क्रम खो जाता है |
| चैनल नाम एकीकरण को दस्तावेज़ित करते हैं | भेजने वालों को जानना होगा कि हर टाइप किस चैनल पर जाता है |
| टाइप्ड क्लाइंट कोड में compile-time जाँच सक्षम करता है | एक नए टाइप को एक नया चैनल चाहिए, जिसके लिए infrastructure बदलाव चाहिए हो सकते हैं |
| ख़राब संदेश “इस चैनल के लिए ग़लत टाइप” के रूप में पहचानना आसान हैं | सूक्ष्म चैनल सैकड़ों लगभग-ख़ाली topics में फैल सकते हैं |

केंद्रीय तनाव स्पष्टता और फैलाव के बीच है। प्रति टाइप एक चैनल हर चैनल को सरल और हर प्राप्तकर्ता को सीधा बनाता है, और यह टाइप सिस्टम को संदेश के बाहर रखता है जहाँ हर कोई उसे देख सके। बहुत आगे ले जाने पर, यह अस्पष्ट स्वामित्व वाले चैनलों का एक जंगल पैदा करता है, और यह उन संदेशों को अलग करता है जिनका सापेक्ष क्रम मायने रखता है। रेखा वहाँ खींचें जहाँ श्रोता और सेवा स्तर भिन्न हों: एक टाइप को उसका अपना चैनल दें जब उसके अलग उपभोक्ता या ज़रूरतें हों, और जब टाइप साथ यात्रा करें तो एक चैनल के अंदर एक [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/) उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वर्ज़न को चैनल नाम या संदेश में रखें।** `price-list.v2` टूटने वाले बदलावों को स्पष्ट बनाता है; migration के दौरान पुराने और नए चैनल साथ-साथ चलाएँ। जोड़ने वाले बदलाव उसी चैनल पर रह सकते हैं।
- **प्राप्ति पर फिर भी सत्यापित करें।** एक datatype चैनल एक परिपाटी है, प्रवर्तन नहीं। स्कीमा के विरुद्ध सत्यापित करें और बेमेल को एक [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/) पर भेजें।
- **जहाँ उपलब्ध हो एक स्कीमा रजिस्ट्री उपयोग करें।** Confluent Schema Registry जैसे टूल एक स्कीमा को एक topic से बाँधते हैं और सोर्स पर असंगत प्रकाशनों को अस्वीकार करते हैं।
- **प्रति टाइप अर्थ चुनें।** उनके datatype चैनल पर कमांड आमतौर पर point-to-point हैं; इवेंट आमतौर पर publish-subscribe। टाइप चैनल का प्रकार तय करता है।
- **सुसंगत रूप से नाम दें।** `<domain>.<type>.v<major>` जैसी एक परिपाटी चैनलों को खोजने योग्य और अनुमतियों को wildcards से व्यक्त करना आसान रखती है।
- **एक canonical मॉडल के साथ सावधानी से जोड़ें।** एक [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/) साझा टाइप परिभाषित करता है; datatype चैनल उनमें से हर टाइप को एक घर देते हैं।

## ज्ञात उपयोग

- कई Apache Kafka deployments आमतौर पर प्रति इवेंट या रिकॉर्ड टाइप एक topic उपयोग करते हैं, जिसमें Confluent Schema Registry का डिफ़ॉल्ट subject नामकरण हर topic को एक स्कीमा से बाँधता है।
- प्रति इवेंट टाइप आमतौर पर Amazon SNS और Azure Service Bus topics बनाए जाते हैं, प्रति उपभोक्ता सदस्यताओं के साथ।
- स्प्रिंग इंटीग्रेशन (Spring Integration) आपको वे datatypes घोषित करने देता है जिन्हें एक चैनल स्वीकार करता है, इसलिए एक असंगत payload भेजना चैनल पर विफल (या रूपांतरित) होता है।
- AsyncAPI दस्तावेज़ चैनलों को उनके द्वारा ढोए संदेश स्कीमा के साथ वर्णित करते हैं, जो इस पैटर्न का दस्तावेज़ीकरण रूप है।

## संबंधित पैटर्न

- [मैसेज चैनल](../मैसेज-चैनल/): सामान्य अवधारणा; एक datatype चैनल एक-टाइप अनुबंध वाला एक चैनल है।
- [फ़ॉर्मेट इंडिकेटर](../फ़ॉर्मेट-इंडिकेटर/): एक साझा चैनल पर हर संदेश को उसके टाइप से टैग करने का विकल्प।
- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): किनारे पर एक मिश्रित stream को datatype चैनलों पर छाँटता है।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): एक प्राप्तकर्ता को एक मिश्रित चैनल से केवल कुछ संदेश लेने देता है, दूसरा विकल्प।
- [अमान्य मैसेज चैनल](../अमान्य-मैसेज-चैनल/): जहाँ वे संदेश जाते हैं जो अपने चैनल के टाइप में फ़िट नहीं होते।
- [कैनोनिकल डेटा मॉडल](../कैनोनिकल-डेटा-मॉडल/): वे साझा टाइप परिभाषित करता है जिन्हें datatype चैनल ढोते हैं।
- [पॉइंट-टू-पॉइंट चैनल](../पॉइंट-टू-पॉइंट-चैनल/) और [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): वे डिलीवरी अर्थ जिन्हें हर datatype चैनल चुनता है।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। अध्याय 4, “Messaging Channels”।
- Gregor Hohpe और Bobby Woolf, “Datatype Channel”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DatatypeChannel.html>
- Spring Integration संदर्भ दस्तावेज़ीकरण, “Message Channels”। <https://docs.spring.io/spring-integration/reference/channel.html>
- Confluent दस्तावेज़ीकरण, “Schema Registry”। <https://docs.confluent.io/platform/current/schema-registry/index.html>
- AsyncAPI दस्तावेज़ीकरण। <https://www.asyncapi.com/docs>
- TypeScript Handbook, “Narrowing”। <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- JSON Schema। <https://json-schema.org/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017। अध्याय 4, “Encoding and Evolution”, स्कीमा और संगतता कवर करता है।
- Wikipedia, “Type safety”। <https://en.wikipedia.org/wiki/Type_safety>
