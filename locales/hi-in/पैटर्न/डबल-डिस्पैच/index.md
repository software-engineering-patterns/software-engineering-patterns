---
title: डबल डिस्पैच
slug: डबल-डिस्पैच
category: object-oriented-design
kind: pattern
summary: दो ऑब्जेक्ट के रन-टाइम टाइप के आधार पर चलाने वाला कोड चुनें, दो जुड़ी हुई वर्चुअल कॉल करके, जिनमें से हर एक एक टाइप को हल करती है।
aliases:
  - मल्टीपल पॉलीमॉर्फ़िज़्म
  - Multiple polymorphism
tags:
  - polymorphism
  - behavioral
  - dispatch
  - type-systems
related:
  - विज़िटर
  - पॉलीमॉर्फ़िज़्म
  - कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें
  - बीजगणितीय-डेटा-टाइप
  - ओपन-क्लोज़्ड-सिद्धांत
  - इंटरप्रेटर
  - कंपोज़िट
---
# डबल डिस्पैच

## सारांश

ऑब्जेक्ट-ओरिएंटेड भाषाओं में साधारण मेथड कॉल एक ऑब्जेक्ट, प्राप्तकर्ता, के रन-टाइम टाइप से एक कार्यान्वयन चुनती हैं। डबल डिस्पैच दो ऑब्जेक्ट के रन-टाइम टाइप से एक कार्यान्वयन चुनता है: पहली कॉल प्राप्तकर्ता का टाइप हल करती है, और वह प्राप्तकर्ता फिर स्वयं को पास करते हुए आर्गुमेंट में वापस कॉल करता है, इसलिए दूसरी कॉल दूसरे टाइप को हल करती है। Dan Ingalls ने 1986 में Smalltalk के लिए इस तकनीक का वर्णन किया, और यह [विज़िटर](../विज़िटर/) पैटर्न के भीतर का इंजन है।

## अन्य नाम

मल्टीपल पॉलीमॉर्फ़िज़्म (Multiple polymorphism), Ingalls के मूल पेपर का शब्द। डबल डिस्पैच [मल्टीपल डिस्पैच](https://en.wikipedia.org/wiki/Multiple_dispatch) का दो-आर्गुमेंट वाला विशेष मामला है, जिसे कुछ भाषाएँ (Common Lisp का CLOS, Julia) मूल रूप से देती हैं।

## उद्देश्य

एक ऑपरेशन में दो प्रतिभागियों के कंक्रीट टाइप के अनुसार व्यवहार चुनना, टाइप जाँच के बिना, ताकि हर संयोजन का अपना स्पष्ट रूप से स्थित कार्यान्वयन हो और कंपाइलर संयोजनों के समूह को पूरा रखने में आपकी मदद कर सके।

## समस्या

एक इनवॉइसिंग सर्विस हर इनवॉइस पंक्ति के लिए बिक्री कर की गणना करती है। कर एक साथ दो चीज़ों पर निर्भर करता है: क्या बेचा जा रहा है और कहाँ बेचा जा रहा है। किसी अमेरिकी राज्य में एक भौतिक वस्तु पर राज्य दर से कर लगता है, जब तक वह भोजन न हो और राज्य भोजन को छूट न देता हो। किसी अमेरिकी राज्य में एक डिजिटल डाउनलोड पर केवल उन राज्यों में कर लगता है जो डिजिटल वस्तुओं पर कर लगाते हैं। सरलीकृत मॉडल में एक सर्विस पर कर नहीं है। किसी EU देश में, भौतिक वस्तुएँ मानक मूल्य वर्धित कर (VAT) दर चुकाती हैं, भोजन और ई-बुक्स एक घटी हुई दर चुकाते हैं, और सेवाएँ मानक दर चुकाती हैं।

पहला कार्यान्वयन ऐसा दिखता है:

```typescript
function taxFor(item: LineItem, place: Jurisdiction): number {
  if (place instanceof UsState) {
    if (item instanceof PhysicalGood) { /* food exemption, state rate */ }
    else if (item instanceof DigitalGood) { /* digital flag */ }
    else if (item instanceof ServiceItem) { return 0; }
  } else if (place instanceof EuCountry) {
    if (item instanceof PhysicalGood) { /* reduced rate for food */ }
    // ...
  }
  throw new Error("unsupported combination");
}
```

हर नए प्रोडक्ट टाइप या क्षेत्राधिकार का मतलब है टाइप जाँचों के हर ऐसे घोंसले को खोजना और शाखाएँ जोड़ना। एक भूल जाएँ और एरर रन टाइम पर, प्रोडक्शन में, गायब संयोजन से टकराने वाले पहले इनवॉइस पर सामने आता है। साधारण पॉलीमॉर्फ़िज़्म सीधे मदद नहीं करता: `LineItem` पर एक मेथड आइटम का टाइप जानता है लेकिन क्षेत्राधिकार को केवल उसके इंटरफ़ेस के ज़रिए देखता है, और उल्टा भी। ओवरलोडिंग मददगार लग सकती है, लेकिन TypeScript में रन-टाइम ओवरलोड बिल्कुल नहीं हैं, और Java और C# में ओवरलोड कंपाइल समय पर घोषित टाइप से चुने जाते हैं, असली टाइप से नहीं।

## संदर्भ और प्रभावी कारक

- **व्यवहार टाइप की एक जोड़ी पर निर्भर है।** कोई भी टाइप अकेले परिणाम तय नहीं करता।
- **भाषा आपको एकल डिस्पैच देती है।** वर्चुअल कॉल केवल प्राप्तकर्ता पर चुनती हैं।
- **टाइप जाँचें नाज़ुक हैं।** `instanceof` श्रृंखलाएँ हर संयोजन का ज्ञान बिखेरती हैं और किसी टाइप के जोड़े जाने पर चुपचाप या रन टाइम पर विफल होती हैं।
- **आप कंपाइल-समय पूर्णता चाहते हैं।** एक टाइप जोड़ने से हर उस जगह एरर आने चाहिए जिसे उसे संभालना है।
- **दोनों पदानुक्रम अलग दरों पर बदलते हैं।** क्षेत्राधिकार अक्सर जोड़े जाते हैं; प्रोडक्ट प्रकार कभी-कभार। कौन-सा पक्ष अधिक बदलता है, यह तय करता है कि किस पक्ष को विस्तारित करना सस्ता है।
- **चक्रीय ज्ञान की एक लागत है।** दो पदानुक्रमों को एक-दूसरे के बारे में जानकार बनाना उन्हें आपस में बाँधता है।

## समाधान

निर्णय को दो वर्चुअल कॉल में बाँटें।

1. क्लाइंट पहले ऑब्जेक्ट पर एक मेथड कॉल करता है, दूसरे को पास करते हुए: `item.taxIn(jurisdiction)`। एकल डिस्पैच आइटम का कंक्रीट टाइप हल करता है।
2. भीतर, हर कंक्रीट आइटम दूसरे ऑब्जेक्ट पर एक ऐसा मेथड कॉल करता है जिसका नाम (या, ओवरलोडिंग वाली भाषाओं में, जिसका पैरामीटर टाइप) उसका अपना टाइप एनकोड करता है, स्वयं को पास करते हुए: `jurisdiction.taxOnPhysical(this)`। एकल डिस्पैच अब क्षेत्राधिकार का टाइप हल करता है, और आइटम का टाइप पहले से इस बात से तय है कि कौन-सा मेथड कॉल हुआ।

जो मेथड अंततः चलता है, जैसे `EuCountry.taxOnPhysical`, दोनों कंक्रीट टाइप स्टैटिक रूप से जानता है और उसमें केवल उस जोड़ी का नियम होता है।

प्रतिभागी:

- **प्राथमिक तत्व** (`LineItem` और उसकी सबक्लासें): पहला डिस्पैच मेथड घोषित करता है और, हर सबक्लास में, दूसरे प्रतिभागी पर टाइप-विशिष्ट मेथड को आगे भेजता है।
- **द्वितीयक हैंडलर** (`Jurisdiction` और उसकी सबक्लासें): हर प्राथमिक तत्व टाइप के लिए एक मेथड घोषित करता है और हर जोड़ी का नियम लागू करता है।
- **क्लाइंट**: पहला मेथड कॉल करता है और कभी टाइप जाँच नहीं करता।

[विज़िटर](../विज़िटर/) ठीक यही व्यवस्था है, जिसमें द्वितीयक हैंडलर का नाम “visitor” रखा गया है, पहले मेथड का नाम `accept` रखा गया है, और लक्ष्य एक स्थिर तत्व पदानुक्रम पर नए ऑपरेशन जोड़ना है। डबल डिस्पैच तंत्र है; Visitor उस पर बना एक डिज़ाइन है।

## संरचना

```mermaid
sequenceDiagram
    participant C as Invoice (client)
    participant I as PhysicalGood
    participant J as EuCountry
    C->>I: taxIn(jurisdiction)
    Note over I: dispatch 1 resolves item type
    I->>J: taxOnPhysical(this)
    Note over J: dispatch 2 resolves jurisdiction type
    J-->>I: tax in cents
    I-->>C: tax in cents
```

इनवॉइस `LineItem` के रूप में टाइप की गई पंक्तियाँ और `Jurisdiction` के रूप में टाइप किया गया एक क्षेत्राधिकार रखता है। यह `taxIn` कॉल करता है। पहली वर्चुअल कॉल `PhysicalGood` में पहुँचती है, जो जानता है कि वह भौतिक है और इसलिए `taxOnPhysical` कॉल करता है। दूसरी वर्चुअल कॉल `EuCountry` में पहुँचती है। दो छलाँगें, कोई टाइप जाँच नहीं, और नियम अपनी जोड़ी के नाम वाले मेथड में रहता है।

## उदाहरण

नीचे की दरें उदाहरण के लिए हैं, कर सलाह नहीं।

```typescript
type Cents = number;

interface Jurisdiction {
  readonly code: string;
  taxOnPhysical(item: PhysicalGood): Cents;
  taxOnDigital(item: DigitalGood): Cents;
  taxOnService(item: ServiceItem): Cents;
}

interface LineItem {
  readonly sku: string;
  readonly priceCents: Cents;
  taxIn(place: Jurisdiction): Cents;
}

class PhysicalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isFood: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnPhysical(this); }
}

class DigitalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isEbook: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnDigital(this); }
}

class ServiceItem implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnService(this); }
}

const pct = (cents: Cents, rate: number): Cents => Math.round(cents * rate);

class UsState implements Jurisdiction {
  constructor(
    readonly code: string,
    private readonly rate: number,
    private readonly taxesDigital: boolean,
    private readonly exemptsFood: boolean,
  ) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return item.isFood && this.exemptsFood ? 0 : pct(item.priceCents, this.rate);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return this.taxesDigital ? pct(item.priceCents, this.rate) : 0;
  }
  taxOnService(_item: ServiceItem): Cents { return 0; }
}

class EuCountry implements Jurisdiction {
  constructor(readonly code: string, private readonly standard: number, private readonly reduced: number) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return pct(item.priceCents, item.isFood ? this.reduced : this.standard);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return pct(item.priceCents, item.isEbook ? this.reduced : this.standard);
  }
  taxOnService(item: ServiceItem): Cents { return pct(item.priceCents, this.standard); }
}
```

क्लाइंट केवल दो इंटरफ़ेस देखता है:

```typescript
function invoiceTax(lines: readonly LineItem[], place: Jurisdiction): Cents {
  return lines.reduce((sum, line) => sum + line.taxIn(place), 0);
}

const cart: LineItem[] = [
  new PhysicalGood("COFFEE-1KG", 2_400, true),
  new PhysicalGood("GRINDER", 8_900, false),
  new DigitalGood("BREW-GUIDE-EPUB", 1_200, true),
  new ServiceItem("INSTALL", 5_000),
];

const places: Record<string, Jurisdiction> = {
  "US-WA": new UsState("US-WA", 0.065, true, true),
  "US-CA": new UsState("US-CA", 0.0725, false, true),
  NL: new EuCountry("NL", 0.21, 0.09),
};

for (const [code, place] of Object.entries(places)) {
  console.log(code, invoiceTax(cart, place));
}
// US-WA 657   (grinder 579 + e-book 78)
// US-CA 645   (grinder only)
// NL 3243     (216 + 1869 + 108 + 1050)
```

एक `Subscription` आइटम टाइप जोड़ें और कंपाइलर आपको तब तक रोकता है जब तक `Jurisdiction` को `taxOnSubscription` न मिले और दोनों क्षेत्राधिकार उसे लागू न करें। एक `CanadianProvince` जोड़ें और आप एक क्लास लिखते हैं; और कुछ नहीं बदलता।

### TypeScript का मूल विकल्प

TypeScript प्रोग्रामर अक्सर रूपों के बंद समूहों को क्लास पदानुक्रम के बजाय डिस्क्रिमिनेटेड यूनियन के रूप में मॉडल करते हैं। आप दोनों डिस्क्रिमिनेंट से कुंजीबद्ध एक टेबल के साथ वही “हर जोड़ी संभाली गई” गारंटी पा सकते हैं, एक टेम्पलेट लिटरल टाइप का उपयोग करके ताकि कंपाइलर पूरे मैट्रिक्स की जाँच करे:

```typescript
type Item =
  | { kind: "physical"; priceCents: Cents; isFood: boolean }
  | { kind: "digital"; priceCents: Cents; isEbook: boolean }
  | { kind: "service"; priceCents: Cents };
type Place = { kind: "us"; rate: number; taxesDigital: boolean } | { kind: "eu"; standard: number; reduced: number };

type Rule<I extends Item["kind"], P extends Place["kind"]> =
  (item: Extract<Item, { kind: I }>, place: Extract<Place, { kind: P }>) => Cents;
type RuleTable = { [K in `${Item["kind"]}:${Place["kind"]}`]:
  K extends `${infer I extends Item["kind"]}:${infer P extends Place["kind"]}` ? Rule<I, P> : never };

const rules: RuleTable = {
  "physical:us": (i, p) => (i.isFood ? 0 : pct(i.priceCents, p.rate)),
  "digital:us": (i, p) => (p.taxesDigital ? pct(i.priceCents, p.rate) : 0),
  "service:us": () => 0,
  "physical:eu": (i, p) => pct(i.priceCents, i.isFood ? p.reduced : p.standard),
  "digital:eu": (i, p) => pct(i.priceCents, i.isEbook ? p.reduced : p.standard),
  "service:eu": (i, p) => pct(i.priceCents, p.standard),
};

function taxOf(item: Item, place: Place): Cents {
  const rule = rules[`${item.kind}:${place.kind}`] as (i: Item, p: Place) => Cents;
  return rule(item, place);
}
```

यहाँ डिस्पैच दो वर्चुअल कॉल के बजाय एक टेबल लुकअप है, और एक गायब कुंजी एक कंपाइल एरर है। `taxOf` में अकेला कास्ट इस बात की क़ीमत है कि TypeScript दोनों डिस्क्रिमिनेंट को अपने आप सहसंबद्ध नहीं करता।

## कब उपयोग करें

- किसी ऑपरेशन का परिणाम दो ऑब्जेक्ट के कंक्रीट टाइप पर निर्भर करता है, जैसे गेम एंटिटी के बीच टक्कर संचालन, आइटम और क्षेत्राधिकार के अनुसार कर, या फ़ॉर्मेट की जोड़ियों के बीच रूपांतरण।
- आप दो टाइप कोड पर नेस्टेड `instanceof` या `switch` ब्लॉक लिखने वाले हैं।
- आप चाहते हैं कि किसी टाइप के जोड़े जाने पर कंपाइलर हर गायब संयोजन को चिह्नित करे।
- आप [विज़िटर](../विज़िटर/) लागू कर रहे हैं और समझना चाहते हैं कि `accept` क्यों मौजूद है।
- एक पदानुक्रम स्थिर है और दूसरा बढ़ता है: टाइप-विशिष्ट मेथड को बढ़ने वाले पक्ष के इंटरफ़ेस पर रखें ताकि बढ़ने का मतलब क्लासें जोड़ना हो।

## कब उपयोग न करें

- व्यवहार केवल एक टाइप पर निर्भर है। सादा पॉलीमॉर्फ़िज़्म, या [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/), काफ़ी है।
- दोनों पदानुक्रम अक्सर बढ़ते हैं। प्राथमिक पक्ष पर हर नया टाइप द्वितीयक पक्ष की हर क्लास को छूता है। यह [expression problem](https://en.wikipedia.org/wiki/Expression_problem) है, और डबल डिस्पैच केवल दर्द को खिसकाता है।
- संयोजन अधिकतर एक जैसे हैं, कुछ अपवादों के साथ। एक डिफ़ॉल्ट नियम और ओवरराइड का एक छोटा लुकअप N गुणा M मेथड से सरल है।
- आपकी भाषा में मल्टीपल डिस्पैच या टपल पर संपूर्ण [पैटर्न मैचिंग](https://en.wikipedia.org/wiki/Pattern_matching) है (Julia, CLOS, Rust, Scala, OCaml)। मूल फ़ीचर का उपयोग करें।
- आप प्राथमिक क्लासें नहीं बदल सकते (वे एक लाइब्रेरी से आती हैं)। आप पहला डिस्पैच मेथड नहीं जोड़ सकते, इसलिए इसके बजाय टाइप से कुंजीबद्ध एक लुकअप टेबल का उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| कोई टाइप जाँच नहीं; हर जोड़ी के नियम का अपना नामित मेथड है | दो पदानुक्रम परस्पर जानकार बन जाते हैं, एक चक्रीय निर्भरता |
| टाइप जोड़े जाने पर कंपाइलर गायब संयोजनों की रिपोर्ट करता है | एक प्राथमिक टाइप जोड़ना हर द्वितीयक क्लास को छूता है |
| साधारण एकल-डिस्पैच भाषाओं के साथ काम करता है | नियंत्रण प्रवाह ऑब्जेक्ट के बीच उछलता है और ट्रेस करना कठिन है |
| Visitor, Composite और Interpreter के साथ स्वाभाविक रूप से जुड़ता है | N गुणा M मेथड जल्दी बढ़ते हैं; हर प्राथमिक क्लास में बॉयलरप्लेट |
| तेज़: दो वर्चुअल कॉल, कोई रिफ़्लेक्शन नहीं | सममित ऑपरेशन (A के साथ B बराबर B के साथ A) में दोहराए नियमों से बचने के लिए सावधानी चाहिए |

केंद्रीय तनाव यह है कि आप बदलाव की कौन-सी धुरी सस्ती बनाते हैं। डबल डिस्पैच द्वितीयक टाइप (क्षेत्राधिकार, विज़िटर, ऑपरेशन) जोड़ना सस्ता और प्राथमिक टाइप जोड़ना महँगा बनाता है। अगर आप गलत अनुमान लगाते हैं कि कौन-सा पक्ष बढ़ता है, तो आपको दोनों का सबसे बुरा मिलता है। चुनने से पहले अपना बदलाव इतिहास देखें, और जब दोनों पक्ष अक्सर बदलें तो टेबल-संचालित या पैटर्न-मैचिंग डिज़ाइन को प्राथमिकता दें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **दूसरे डिस्पैच के लिए ओवरलोडिंग पर निर्भर न रहें।** Java और C# में, `visit(Physical)` और `visit(Digital)` को ओवरलोड के रूप में लिखना केवल इसलिए काम करता है क्योंकि कॉल कंक्रीट क्लास के भीतर होती है, जहाँ `this` का एक सटीक स्टैटिक टाइप है। बाहर से बेस-टाइप वाले वेरिएबल के साथ कॉल करने पर, ओवरलोड स्टैटिक रूप से चुना जाता है और गलत मेथड चलता है। TypeScript में रन-टाइम ओवरलोड नहीं हैं, इसलिए अलग मेथड नामों का उपयोग करें।
- **सममित जोड़ियों को स्पष्ट रूप से संभालें।** टक्करों के लिए, तय करें कि `asteroid.collideWith(ship)` और `ship.collideWith(asteroid)` एक नियम साझा करते हैं या नहीं, और एक को दूसरे की ओर भेजें।
- **डिफ़ॉल्ट जानबूझकर दें।** डिफ़ॉल्ट कार्यान्वयन वाला एक एब्स्ट्रैक्ट बेस हैंडलर बॉयलरप्लेट बचाता है लेकिन चुपचाप गिर जाने वाली वह समस्या वापस लाता है जिसे यह पैटर्न हटाने के लिए था। जो कुछ भी मायने रखता है उसके लिए स्पष्ट मेथड को प्राथमिकता दें।
- **अंकगणित पारंपरिक मामला है।** Ingalls के पेपर ने संख्यात्मक कोअर्शन का उपयोग किया: `Integer + Float` को ऑपरेंड क्रम की परवाह किए बिना एक `Float` बनाना चाहिए। Python का `__add__` और `__radd__` प्रोटोकॉल उसी विचार का एक भाषा-स्तरीय संस्करण है।
- **टेस्टिंग।** हर जोड़ी के लिए एक पंक्ति वाला एक टेबल-संचालित टेस्ट लिखें। अगर टेबल में एक पंक्ति गायब है, तो कोड में भी हो सकती है।

## ज्ञात उपयोग

- Ingalls के पेपर ने Smalltalk में इस तकनीक को मिश्रित-टाइप अंकगणित पर और अलग आउटपुट माध्यमों पर ग्राफ़िकल ऑब्जेक्ट प्रदर्शित करने पर लागू किया, जहाँ कोड आकृति और माध्यम दोनों पर निर्भर करता है।
- javac कंपाइलर ट्री API (`TreeVisitor` के साथ `com.sun.source.tree.Tree.accept`) और Eclipse JDT `ASTVisitor` सिंटैक्स ट्री पर Visitor, और इसलिए डबल डिस्पैच, हैं।
- Python के बाइनरी ऑपरेटर बाएँ ऑपरेंड का मेथड आज़माते हैं और दाएँ ऑपरेंड के प्रतिबिंबित मेथड (उदाहरण के लिए `__radd__`) पर लौटते हैं, इसलिए परिणाम दोनों ऑपरेंड टाइप पर निर्भर करता है।
- C# का `dynamic` टाइप आर्गुमेंट टाइप पर रन टाइम पर ओवरलोड रिज़ॉल्यूशन करता है, जो कॉलबैक के बिना डबल डिस्पैच देता है।
- Julia और Common Lisp का CLOS सभी आर्गुमेंट के टाइप से मेथड चुनते हैं, जिससे डबल डिस्पैच एक बिल्ट-इन फ़ीचर बन जाता है।

## संबंधित पैटर्न

- [विज़िटर](../विज़िटर/): डबल डिस्पैच का सबसे प्रसिद्ध अनुप्रयोग, एक तत्व पदानुक्रम पर ऑपरेशन जोड़ना।
- [पॉलीमॉर्फ़िज़्म](../पॉलीमॉर्फ़िज़्म/): एकल डिस्पैच, वह निर्माण खंड जिसे डबल डिस्पैच दो बार जोड़ता है।
- [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/): एक टाइप धुरी के लिए रीफ़ैक्टरिंग; डबल डिस्पैच इसे दो तक बढ़ाता है।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): फ़ंक्शनल विकल्प, जहाँ रूपों की एक जोड़ी पर संपूर्ण मैचिंग दो कॉल की जगह लेती है।
- [ओपन-क्लोज़्ड सिद्धांत](../ओपन-क्लोज़्ड-सिद्धांत/): डबल डिस्पैच एक पदानुक्रम को विस्तार के लिए खुला और दूसरे को बंद रखता है।
- [इंटरप्रेटर](../इंटरप्रेटर/) और [कंपोज़िट](../कंपोज़िट/): ट्री संरचनाएँ जहाँ Visitor और डबल डिस्पैच अक्सर काम करते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Daniel H. H. Ingalls, “A Simple Technique for Handling Multiple Polymorphism”, *Proceedings of OOPSLA '86*, ACM, 1986। <https://doi.org/10.1145/28697.28732>
- Erich Gamma, Richard Helm, Ralph Johnson और John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994। Visitor अध्याय डबल डिस्पैच पर चर्चा करता है।
- Scott Meyers, *More Effective C++: 35 New Ways to Improve Your Programs and Designs*, Addison-Wesley, 1996। आइटम 31, “Making functions virtual with respect to more than one object”, टक्कर संचालन पर काम करता है।
- Philip Wadler, “The Expression Problem”, java-genericity मेलिंग सूची को ईमेल, 1998। <https://homepages.inf.ed.ac.uk/wadler/papers/expression/expression.txt>
- Sonya E. Keene, *Object-Oriented Programming in Common Lisp: A Programmer's Guide to CLOS*, Addison-Wesley, 1989। मूल मल्टीमेथड।
- Julia दस्तावेज़, “Methods”। <https://docs.julialang.org/en/v1/manual/methods/>
- Wikipedia, “Double dispatch”। <https://en.wikipedia.org/wiki/Double_dispatch>
