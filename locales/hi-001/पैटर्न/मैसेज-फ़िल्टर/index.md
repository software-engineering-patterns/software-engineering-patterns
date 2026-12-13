---
title: मैसेज फ़िल्टर
slug: मैसेज-फ़िल्टर
category: enterprise-integration
kind: pattern
summary: केवल वे संदेश आगे भेजें जिनकी एक प्राप्तकर्ता को परवाह है और बाकी को फेंक दें, हर संदेश पर लागू मानदंडों के आधार पर।
aliases:
  - मैसेज फ़िल्टर
  - संदेश फ़िल्टर
  - Message Filter
  - Filter
tags:
  - messaging
  - integration
  - routing
  - filtering
related:
  - कंटेंट-आधारित-राउटर
  - सेलेक्टिव-कंज़्यूमर
  - कंटेंट-फ़िल्टर
  - मैसेज-राउटर
  - आइडेम्पोटेंट-रिसीवर
  - पब्लिश-सब्सक्राइब-चैनल
  - पाइप-और-फ़िल्टर
  - डायनेमिक-राउटर
---
# मैसेज फ़िल्टर

## सारांश

एक Message Filter एक इनपुट और एक आउटपुट वाले चैनल पर बैठता है। हर संदेश के लिए, यह एक शर्त का मूल्यांकन करता है और या तो संदेश को अपरिवर्तित आगे भेजता है या उसे फेंक देता है। तब प्राप्तकर्ता केवल वे संदेश देखते हैं जो उनके लिए मायने रखते हैं, चैनल पर बाकी सब के बारे में जाने, parse किए, या अस्वीकार किए बिना।

## अन्य नाम

फ़िल्टर (filter)। stream प्रसंस्करण APIs में वही ऑपरेशन `filter` के रूप में आता है, एक stream पर लागू [filter higher-order function](https://en.wikipedia.org/wiki/Filter_(higher-order_function))।

## उद्देश्य

एक प्राप्तकर्ता तक पहुँचने से पहले एक चैनल से अरुचिकर संदेश हटाएँ, ताकि प्राप्तकर्ता केवल वे संदेश संभाले जिनके लिए वह बना था।

## समस्या

एक भुगतान प्लेटफ़ॉर्म हर कार्ड प्राधिकरण को एक [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/) पर प्रकाशित करता है: प्रति मिनट दसियों हज़ार, सभी व्यापारियों और राशियों के पार। नई हाथ से धोखाधड़ी समीक्षा सर्विस को केवल उच्च-जोखिम श्रेणियों के व्यापारियों से 5,000 US डॉलर से ऊपर के प्राधिकरण चाहिए, शायद ट्रैफ़िक का 0.1 प्रतिशत।

अगर समीक्षा सर्विस पूरी stream की सदस्यता लेती है, तो उसे हर संदेश deserialize करना होगा, राशि और व्यापारी श्रेणी जाँचनी होगी, और हर 1,000 में से 999 फेंकने होंगे। समीक्षा सर्विस का कोड अब अस्वीकृति लॉजिक से भरा है, इसकी scaling उस ट्रैफ़िक से चलती है जिसकी उसे परवाह नहीं, और जब भी वह पीछे रहती है उसकी queue अप्रासंगिक संदेशों से भर जाती है। प्राधिकरण सर्विस से एक अलग “उच्च-मूल्य जोखिम भरा प्राधिकरण” stream प्रकाशित करवाना इस उपभोक्ता के लिए इसे हल करेगा, लेकिन तब प्राधिकरण टीम प्रति downstream ज़रूरत एक विशेष चैनल की मालिक होगी।

आप जो चाहते हैं वह एक छोटा, अलग क़दम है जो केवल वे संदेश आने दे जिन्हें धोखाधड़ी समीक्षकों को देखना चाहिए।

## संदर्भ और प्रभावी कारक

- **प्रकाशकों को आउटपुट को हर उपभोक्ता के अनुसार नहीं ढालना चाहिए।** एक पूरी stream प्रसारित करना प्रकाशक को सरल और अलग रखता है।
- **उपभोक्ताओं को वह संसाधित नहीं करना चाहिए जिसकी उन्हें ज़रूरत नहीं।** अप्रासंगिक संदेश bandwidth, CPU, queue जगह, और logs में ध्यान ख़र्च करते हैं।
- **फेंकना एक निर्णय है।** जानबूझकर एक संदेश गिराना उसे दुर्घटनावश खोने से अलग पहचाना जाना चाहिए।
- **मानदंड बदलते हैं।** धोखाधड़ी सीमा बदलेगी; फ़िल्टर को प्रकाशक या उपभोक्ता को छुए बिना समायोजित करना आसान होना चाहिए।
- **फ़िल्टरिंग स्थान मायने रखता है।** broker पर फ़िल्टर करना नेटवर्क ट्रैफ़िक बचाता है; उपभोक्ता में फ़िल्टर करना लॉजिक को उसके मालिक के पास रखता है; एक अलग फ़िल्टर घटक बीच में बैठता है।
- **कुछ फ़िल्टर को memory चाहिए।** डुप्लिकेट हटाना या प्रति ग्राहक दर-सीमित करना पहले के संदेशों को याद रखना माँगता है, जो फ़िल्टर के परिचालन चरित्र को बदलता है।

## समाधान

प्राप्तकर्ता तक के रास्ते पर एक फ़िल्टर रखें। फ़िल्टर हर संदेश के विरुद्ध एक predicate का मूल्यांकन करता है। अगर predicate सच है, तो संदेश अपरिवर्तित आउटपुट चैनल पर जारी रहता है। अगर नहीं, तो फ़िल्टर उसे फेंक देता है, वैकल्पिक रूप से उसे एक discard चैनल पर भेजते हुए या उसे गिनते हुए।

प्रतिभागी हैं:

- **इनपुट चैनल**: पूरी stream ढोता है।
- **फ़िल्टर**: predicate रखता है और उसे हर संदेश पर लागू करता है। यह कभी संदेश संशोधित नहीं करता।
- **आउटपुट चैनल**: केवल स्वीकृत संदेशों को प्राप्तकर्ता तक ढोता है।
- **Discard प्रबंधन** (वैकल्पिक): एक metric, debug स्तर पर एक लॉग, या ऑडिट के लिए एक discard चैनल।

फ़िल्टर routing परिवार का सबसे सरल सदस्य है, और अंतरों को सीधा रखना सार्थक है:

- एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) कई आउटपुट में से एक चुनता है। एक फ़िल्टर एक आउटपुट और “कहीं नहीं” वाला एक router है।
- एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) वही काम प्राप्त करने वाले endpoint के अंदर करता है, आमतौर पर एक broker-पक्ष selector या सदस्यता फ़िल्टर के ज़रिए। एक Message Filter pipeline में एक अलग घटक है।
- एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) का नाम समान और काम असंबंधित है: यह एक संदेश के अंदर से फ़ील्ड हटाता है, जबकि एक Message Filter पूरे संदेश हटाता है।
- एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/) को एक stateful फ़िल्टर के रूप में देखा जा सकता है जिसका predicate है “क्या मैंने यह message ID पहले देखा है?”।

क्योंकि एक फ़िल्टर का एक इनपुट और एक आउटपुट है, यह स्वाभाविक रूप से एक [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) pipeline में जुड़ता है।

## संरचना

```mermaid
flowchart LR
    A[Authorization service] --> PS[(authorizations, publish-subscribe)]
    PS --> L[Ledger]
    PS --> AN[Analytics]
    PS --> F{Message Filter: amount over 5000 and high-risk MCC}
    F -->|accept| OUT[(fraud.review-candidates)]
    F -->|reject| DISC[Count and discard]
    OUT --> FR[Fraud review service]
```

हर सदस्य को हर प्राधिकरण मिलता है। ledger और एनालिटिक्स उन सभी को चाहते हैं। धोखाधड़ी समीक्षा पथ के सामने एक फ़िल्टर है, इसलिए उसका अपना चैनल और सर्विस केवल योग्य होने वाले छोटे अंश को ढोते हैं। अस्वीकृत संदेश गिने जाते हैं ताकि शून्य स्वीकृत संदेशों तक अचानक गिरावट पर ध्यान जाए।

## उदाहरण

एक फ़िल्टर एक pluggable predicate वाला सामान्य infrastructure है। यह वर्ज़न stateless predicates सपोर्ट करता है और स्वीकृत और अस्वीकृत गिनतियाँ दर्ज करता है।

```typescript
interface Message<T> {
  headers: { messageId: string; type: string } & Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

export type Predicate<T> = (message: Message<T>) => boolean;

export class MessageFilter<T> {
  private accepted = 0;
  private rejected = 0;

  constructor(
    private readonly name: string,
    private readonly predicate: Predicate<T>,
    private readonly output: Channel<T>,
    private readonly discard?: Channel<T>, // optional audit trail
  ) {}

  async handle(message: Message<T>): Promise<void> {
    if (this.predicate(message)) {
      this.accepted++;
      await this.output.send(message);
      return;
    }
    this.rejected++;
    if (this.discard) await this.discard.send(message);
  }

  stats(): { name: string; accepted: number; rejected: number } {
    return { name: this.name, accepted: this.accepted, rejected: this.rejected };
  }
}
```

धोखाधड़ी-समीक्षा फ़िल्टर छोटे predicates को जोड़ता है ताकि हर शर्त स्वतंत्र रूप से टेस्ट और बदली जा सके। सीमा और श्रेणियाँ कॉन्फ़िगरेशन से आती हैं, इसलिए धोखाधड़ी टीम उन्हें कोड बदलाव के बिना समायोजित कर सकती है।

```typescript
interface Authorization {
  authorizationId: string;
  merchantId: string;
  merchantCategoryCode: string; // ISO 18245 MCC, for example "7995" for gambling
  amountMinor: number;
  currency: string;
  approved: boolean;
}

const all =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (message) =>
    predicates.every((p) => p(message));

interface FraudFilterConfig {
  minAmountMinorUsd: number;
  highRiskCategories: ReadonlySet<string>;
}

function fraudReviewCandidates(config: FraudFilterConfig): Predicate<Authorization> {
  const isApproved: Predicate<Authorization> = (m) => m.body.approved;
  const isUsd: Predicate<Authorization> = (m) => m.body.currency === "USD";
  const isHighValue: Predicate<Authorization> = (m) => m.body.amountMinor >= config.minAmountMinorUsd;
  const isHighRisk: Predicate<Authorization> = (m) => config.highRiskCategories.has(m.body.merchantCategoryCode);
  return all(isApproved, isUsd, isHighValue, isHighRisk);
}

const fraudFilter = new MessageFilter<Authorization>(
  "fraud-review-candidates",
  fraudReviewCandidates({
    minAmountMinorUsd: 500_000, // 5,000.00 USD
    highRiskCategories: new Set(["4829", "6051", "7995"]),
  }),
  channel<Authorization>("fraud.review-candidates"),
);

subscribe<Authorization>("payments.authorizations", (message) => fraudFilter.handle(message));
setInterval(() => metrics.gauge("filter.stats", fraudFilter.stats()), 30_000);

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { gauge(name: string, value: Record<string, string | number>): void };
```

`isUsd` predicate नोट करें। इस फ़िल्टर के पहले मसौदे ने मुद्रा जाँचे बिना राशियों की तुलना की, और यह चुपचाप 5,000 जापानी येन (लगभग 35 डॉलर) को उच्च मूल्य मान लेता। फ़िल्टर चुपचाप विफल होते हैं, इसलिए उनके predicates यथार्थवादी, अटपटे डेटा के साथ टेस्ट के हक़दार हैं: दूसरी मुद्राएँ, लापता फ़ील्ड, सीमा राशियाँ।

अगर आपका broker सदस्यता फ़िल्टर सपोर्ट करता है (उदाहरण के लिए topic सदस्यताओं पर SQL-जैसे फ़िल्टर, या एक notification topic पर filter policies), तो आप वही predicate broker पर धकेल सकते हैं और एक फ़िल्टर घटक चलाना छोड़ सकते हैं। लॉजिक वही है; केवल उसका स्थान बदलता है।

## कब उपयोग करें

- एक प्राप्तकर्ता को एक बड़ी stream का एक छोटा, सुपरिभाषित उपसमूह चाहिए जिसे दूसरे प्राप्तकर्ता पूरा उपभोग करते हैं।
- आप प्रकाशक को एक अनुकूलित stream बनाने के लिए बदल नहीं सकते या नहीं चाहते।
- आप अस्वीकृति लॉजिक को प्राप्तकर्ता के बिज़नेस कोड से बाहर चाहते हैं, ताकि प्राप्तकर्ता मान सके कि वह जो भी संदेश देखता है वह प्रासंगिक है।
- आप एक प्रसंस्करण pipeline बना रहे हैं और एक ऐसा क़दम चाहिए जो टेस्ट संदेश, heartbeats, या दूसरे tenants के इवेंट हटाए।
- आपको ज्ञात-ख़राब या अवांछित संदेशों (उदाहरण के लिए, एक बंद किए क्षेत्र के इवेंट) को downstream सिस्टम तक पहुँचने से पहले रोकना है।

## कब उपयोग न करें

- हर संदेश को किसी handler तक पहुँचना होगा। फेंकना फ़िल्टर का काम है; अगर अस्वीकृत संदेशों को कहीं जाना है, तो स्पष्ट गंतव्यों के साथ एक [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/) उपयोग करें।
- broker आपके लिए फ़िल्टर कर सकता है। broker-पक्ष सदस्यता फ़िल्टर या एक [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/) नेटवर्क ट्रैफ़िक और एक अतिरिक्त घटक बचाते हैं।
- आप पूरे संदेश नहीं, संवेदनशील या भारी फ़ील्ड हटाना चाहते हैं। वह एक [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/) है।
- predicate को प्रति संदेश महँगे lookups चाहिए। पहले stream समृद्ध करें, या फिर से विचार करें कि क्या उस निर्णय के लिए एक फ़िल्टर सही जगह है।
- आप जो अंश रखते हैं वह बड़ा है और प्राप्तकर्ता में अतिरिक्त संदेश संभालने की लागत तुच्छ है। एक फ़िल्टर चलाने को एक hop और एक घटक जोड़ता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| प्राप्तकर्ता केवल प्रासंगिक संदेश देखते हैं | फेंके गए संदेश चले गए; एक ग़लत predicate चुपचाप डेटा खोता है |
| प्रकाशक सामान्य और अलग रहता है | deploy और निगरानी करने को एक और घटक या hop |
| फ़िल्टर मानदंड प्रकाशक और प्राप्तकर्ता से स्वतंत्र रूप से बदल सकते हैं | मानदंड बिज़नेस लॉजिक को फ़िल्टर और प्राप्तकर्ता के बीच बाँटते हैं |
| pipelines में साफ़ जुड़ता है | stateful फ़िल्टर (deduplication, throttling) को भंडारण और सफ़ाई चाहिए |
| प्राप्तकर्ता के लिए भार, queue गहराई, और शोर घटाता है | transport के बाद फ़िल्टरिंग फेंके गए संदेशों के लिए फिर भी नेटवर्क लागत चुकाती है |

केंद्रीय तनाव सरलता और चुप्पी के बीच है। एक फ़िल्टर लगभग उतना ही सरल है जितने एकीकरण घटक हो सकते हैं, और वह सरलता उसका मुख्य जोखिम छिपाती है: सब कुछ गिराने वाला फ़िल्टर बिल्कुल एक शांत दिन जैसा दिखता है। स्वीकृत और अस्वीकृत गिनतियों को प्रथम-श्रेणी metrics मानें, एक असामान्य अनुपात पर alert करें, और संदेह होने पर एक छोटी अवधारण अवधि वाला discard चैनल रखें ताकि आप पता लगा सकें कि आपने क्या फेंका।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **कभी परिवर्तित न करें।** संदेश बदलने वाला एक फ़िल्टर भेस में एक translator है। इसे केवल-पढ़ने वाला रखें।
- **stateless predicates को प्राथमिकता दें।** अगर आपको स्टेट चाहिए, जैसे deduplication के लिए, तो उसे ऐसा ही नाम दें (एक [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/)) और उसका भंडारण, समाप्ति, और पुनर्प्राप्ति जानबूझकर डिज़ाइन करें।
- **जितना जल्दी सस्ता हो फ़िल्टर करें।** broker-पक्ष फ़िल्टरिंग सबसे अधिक बचाती है; सोर्स के पास एक फ़िल्टर घटक प्राप्तकर्ता का नेटवर्क और queue बचाता है; प्राप्तकर्ता के अंदर फ़िल्टरिंग कोड स्पष्टता के अलावा कुछ नहीं बचाती।
- **जहाँ संभव हो headers पर route करें।** केवल headers पढ़ने वाला फ़िल्टर उन bodies को deserialize करने से बचता है जिन्हें वह फेंकने वाला है।
- **लापता डेटा के बारे में स्पष्ट रहें।** तय करें कि `merchantCategoryCode` के बिना एक संदेश पास होता है या विफल, और उसे टेस्ट करें। JavaScript में अपरिभाषित तुलनाएँ चुपचाप false आँकी जाती हैं।
- **predicate का वर्ज़न करें।** startup पर फ़िल्टर का कॉन्फ़िगरेशन लॉग करें ताकि आप बता सकें कि जब एक संदेश गिराया गया तब कौन सा नियम लागू था।

## ज्ञात उपयोग

- अपाचे कैमल एक Filter EIP (`filter(predicate)`) देता है जो मेल न खाने वाले संदेशों को रोकता है।
- स्प्रिंग इंटीग्रेशन का filter endpoint संदेशों को पास या ड्रॉप करता है और अस्वीकृत संदेशों को एक discard चैनल पर भेज सकता है।
- अमेज़न SNS सदस्यता filter policies हर सदस्य को केवल वे संदेश प्राप्त करने देती हैं जिनके attributes या body policy से मेल खाते हैं।
- एज़्योर सर्विस बस topic सदस्यताएँ SQL और correlation फ़िल्टर सपोर्ट करती हैं ताकि हर सदस्यता topic के संदेशों का एक उपसमूह प्राप्त करे।
- काफ़्का Streams streams पर `filter` और `filterNot` ऑपरेशन देता है।

## संबंधित पैटर्न

- [कंटेंट-आधारित राउटर](../कंटेंट-आधारित-राउटर/): कई गंतव्यों में से चुनता है; एक फ़िल्टर का एक गंतव्य है या कोई नहीं।
- [सेलेक्टिव कंज़्यूमर](../सेलेक्टिव-कंज़्यूमर/): वही विचार प्राप्त करने वाले endpoint या broker के अंदर लागू करता है।
- [कंटेंट फ़िल्टर](../कंटेंट-फ़िल्टर/): संदेश हटाने के बजाय एक संदेश के अंदर से डेटा हटाता है।
- [मैसेज राउटर](../मैसेज-राउटर/): उन घटकों का व्यापक परिवार जो तय करते हैं कि संदेश कहाँ जाते हैं।
- [आइडेम्पोटेंट रिसीवर](../आइडेम्पोटेंट-रिसीवर/): एक stateful फ़िल्टर जो डुप्लिकेट गिराता है।
- [पब्लिश-सब्सक्राइब चैनल](../पब्लिश-सब्सक्राइब-चैनल/): वह प्रसारण चैनल जिसके पीछे फ़िल्टर सबसे अधिक बैठते हैं।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): वह आर्किटेक्चरल शैली जिसमें फ़िल्टर pipelines में जोड़े जाते हैं।
- [डायनेमिक राउटर](../डायनेमिक-राउटर/): फ़िल्टर के साथ जोड़ा जाता है जब प्राप्तकर्ता अपने मानदंड घोषित करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Gregor Hohpe और Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003। <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Message Filter को एक routing पैटर्न के रूप में परिभाषित करता है और उसकी तुलना Selective Consumer से करता है।
- Gregor Hohpe, “Message Filter”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Filter.html>
- Gregor Hohpe, “Selective Consumer”, Enterprise Integration Patterns वेबसाइट। <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Apache Camel दस्तावेज़ीकरण, “Filter”। <https://camel.apache.org/components/latest/eips/filter-eip.html>
- Spring Integration संदर्भ, “Filter”। <https://docs.spring.io/spring-integration/reference/filter.html>
- Amazon Web Services, “Amazon SNS message filtering”, Amazon SNS Developer Guide। <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, “Topic filters and actions”, Azure Service Bus दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Apache Kafka दस्तावेज़ीकरण, “Kafka Streams”। <https://kafka.apache.org/documentation/streams/>
- Wikipedia, “Enterprise Integration Patterns”। <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
