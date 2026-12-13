---
title: स्टेटमेंट को फ़ंक्शन में ले जाएँ
slug: स्टेटमेंट-को-फ़ंक्शन-में-ले-जाएँ
category: refactorings
kind: refactoring
summary: जब एक function को हर बार call किए जाने पर वही कथन चलते हैं, तो उन्हें उस function में ले जाएँ ताकि दोहराया कोड एक स्थान पर रहे।
aliases:
  - कथनों को फ़ंक्शन में ले जाएँ
  - Move Statements into Function
tags:
  - refactoring
  - duplication
  - functions
related:
  - स्टेटमेंट-को-कॉलर-में-ले-जाएँ
  - फ़ंक्शन-निकालें
  - फ़ंक्शन-इनलाइन-करें
  - स्टेटमेंट-खिसकाएँ
  - फ़ंक्शन-डिक्लेरेशन-बदलें
  - डुप्लिकेट-कोड
  - इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें
  - शॉटगन-सर्जरी
---
# स्टेटमेंट को फ़ंक्शन में ले जाएँ

## सारांश

Move Statements into Function उन कथनों को लेता है जो एक function की हर call के बगल में दिखते हैं और उन्हें उस function के अंदर ले जाता है। अगर `renderShipment` का हर caller इसे call करने के ठीक बाद वही tracking पंक्ति जोड़ता है, तो tracking पंक्ति वास्तव में एक shipment render करने का भाग है, और इसे वहीं रहना चाहिए। परिणाम कई के बजाय कोड की एक प्रति है, और एक function जिसका नाम अब वह सब कवर करता है जो हमेशा एक साथ होता है। इसे Martin Fowler की *Refactoring* के दूसरे संस्करण में जोड़ा गया था; इसका उलटा [स्टेटमेंट को कॉलर में ले जाएँ](../स्टेटमेंट-को-कॉलर-में-ले-जाएँ/) है।

## प्रेरणा

[डुप्लिकेट कोड](../डुप्लिकेट-कोड/) हटाना सबसे उपयोगी चीज़ों में से एक है जो एक refactoring कर सकती है। इस मामले के लिए Fowler का नियम सरल है: अगर आप हर बार एक विशेष function को call करने पर वही कोड चलता देखते हैं, तो उस दोहराए कोड को function में ही मिलाने पर ध्यान दें। फिर दोहराए कोड में कोई भी भविष्य का बदलाव एक स्थान पर होता है और हर caller इसे उठाता है।

यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) से इसमें भिन्न है कि दोहराए कथन कहाँ समाप्त होते हैं। Extract Function एक टुकड़े के चारों ओर एक नया function बनाता है। Move Statements into Function टुकड़े को एक पहले से मौजूद function में मोड़ता है, क्योंकि टुकड़ा वास्तव में उसका भाग है जो वह function करता है। दोनों दोहराव कम करते हैं; प्रश्न यह है कि क्या कथन एक नई अवधारणा बनाते हैं (extract) या एक मौजूदा को पूरा करते हैं (अंदर ले जाएँ)।

संकेत कि आपको इसकी ज़रूरत है:

- **हर call site में वही प्रस्तावना या उपसंहार है।** call से पहले एक validation, इसके बाद एक log पंक्ति, function के अपने output से पहले उत्सर्जित एक header।
- **एक bug सुधार को हर call site पर दोहराना पड़ा।** जब tracking URL format बदला, तो किसी ने पाँच files संपादित कीं। यह [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है, और साझा कथनों को अंदर ले जाने से यह एक संपादन होता।
- **नए callers अतिरिक्त कदम भूलते रहते हैं।** अगर `chargeCard` को call करना केवल तभी सही है जब आप पहले `recordPaymentAttempt` को भी call करते हैं, तो function का अनुबंध अधूरा है। आवश्यक कदम को अंदर ले जाना अगले developer के लिए एक जाल हटाता है।
- **function का नाम पहले से अतिरिक्त व्यवहार का वादा करता है।** `renderShipment` नामक एक function जो tracking पंक्ति छोड़ देता है, जिसे हर caller फिर जोड़ता है, अपने नाम पर कम दे रहा है।

जो शर्त मायने रखती है वह *हमेशा* है। अगर कथन हर call के साथ होते हैं, तो वे अंदर होने चाहिए। अगर वे अधिकांश calls के साथ होते हैं और कुछ callers कुछ अलग करते हैं, तो उन्हें अंदर ले जाना उन callers को काम पूर्ववत करने या एक flag पास करने के लिए मजबूर करेगा, और एक flag parameter अपनी smell है ([फ़्लैग आर्गुमेंट हटाएँ](../फ़्लैग-आर्गुमेंट-हटाएँ/) देखें)। उस मामले में, उन्हें बाहर छोड़ें, या साझा संयोजन को एक नए function में निकालें जो पुराने के बगल में बैठता है।

यह भी दोहराने लायक है कि “वही” का मतलब अर्थ में वही है, केवल text में नहीं। दो call sites जो दोनों call के बाद `log.info(...)` लिखती हैं, लेकिन अलग कारणों से अलग events log करती हैं, दोहराव नहीं हैं।

## प्रक्रिया

1. **दोहराए कथनों को call के बगल में लाएँ।** अगर वे हर caller में call के आसन्न नहीं हैं, तो उन्हें वहाँ ले जाने के लिए [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) का उपयोग करें, यह जाँचते हुए कि बीच में कुछ भी उनके क्रम पर निर्भर नहीं करता।
2. **अगर लक्ष्य function का केवल एक caller है,** तो caller से कथनों को काटें, उन्हें function में paste करें, और परीक्षण करें। आप पूरे हो गए।
3. **अन्यथा, एक caller में, call और उन कथनों पर [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) लागू करें जिन्हें आप ले जाना चाहते हैं।** नए function को एक अस्थायी नाम दें जिसे खोजना आसान हो, जैसे `zzNewRenderShipment`।
4. **हर अन्य caller को नए function का उपयोग करने के लिए बदलें।** हर एक के बाद परीक्षण करें।
5. **जब सभी callers नए function का उपयोग करते हैं, तो मूल function को इसमें inline करें** [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) के साथ। इसकी body अब नए function के अंदर बैठती है, ले जाए गए कथनों के साथ।
6. **नए function का नाम मूल नाम में बदलें** [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/) के साथ, या एक बेहतर नाम में अगर विस्तारित ज़िम्मेदारी एक की हक़दार है। परीक्षण करें।

extract, inline, rename क्रम एक छोटे उदाहरण के लिए घुमावदार दिखता है, लेकिन यह हर कदम को छोटा और हमेशा हरा रखता है। जब कई callers होते हैं, तो यह आपको उन्हें एक-एक करके migrate करने देता है, अगर ज़रूरत हो तो कई commits में।

## उदाहरण

एक logistics कंपनी तीन channels के ज़रिए shipment updates भेजती है: email, एक ग्राहक web page, और एक मुद्रित packing slip। हर channel shipment पंक्तियों को render करने के लिए एक साझा function को call करता है, और हर एक फिर एक tracking पंक्ति जोड़ता है।

```typescript
interface Parcel {
  trackingNumber: string;
  weightGrams: number;
}

interface Shipment {
  id: string;
  carrierName: string;
  trackingBaseUrl: string;
  shippedAt: Date;
  parcels: Parcel[];
}

export function renderShipment(shipment: Shipment): string[] {
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
  ];
}

export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  const lines = [`Hi ${customerName}, your order is on its way.`, ""];
  lines.push(...renderShipment(shipment));
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  lines.push("", "Thanks for shopping with us.");
  return lines.join("\n");
}

export function shipmentStatusPage(shipment: Shipment): string {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines.join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  const header = `Packed at ${warehouse}`;
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return [header, ...lines].join("\n");
}
```

tracking पंक्ति तीनों स्थानों पर समान है, यह हमेशा call के बाद आती है, और यह स्पष्ट रूप से एक shipment का वर्णन करने का भाग है। इसमें एक छिपा bug भी है: यह केवल पहले parcel को track करती है। इसे तीन स्थानों पर ठीक करें और आप एक को छोड़ देंगे। पहले इसे अंदर ले जाएँ, फिर इसे एक बार ठीक करें।

**चरण 1: slide करें।** कथन पहले से हर caller में call के आसन्न हैं। `packingSlip` में, `header` पंक्ति call से पहले आती है और इसके साथ परस्पर क्रिया नहीं करती, इसलिए किसी sliding की ज़रूरत नहीं है।

**चरण 2: एक caller में call और कथनों को निकालें।** `shipmentStatusPage` में:

```typescript
export function shipmentStatusPage(shipment: Shipment): string {
  return zzNewRenderShipment(shipment).join("\n");
}

function zzNewRenderShipment(shipment: Shipment): string[] {
  const lines = renderShipment(shipment);
  lines.push(`Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(shipment.parcels[0]?.trackingNumber ?? "")}`);
  return lines;
}
```

**चरण 3: अन्य callers को बदलें।** हर एक के बाद परीक्षण करें।

```typescript
export function shipmentEmailBody(customerName: string, shipment: Shipment): string {
  return [
    `Hi ${customerName}, your order is on its way.`,
    "",
    ...zzNewRenderShipment(shipment),
    "",
    "Thanks for shopping with us.",
  ].join("\n");
}

export function packingSlip(shipment: Shipment, warehouse: string): string {
  return [`Packed at ${warehouse}`, ...zzNewRenderShipment(shipment)].join("\n");
}
```

**चरण 4: मूल को नए function में inline करें, फिर नाम बदलें।** अब कुछ भी पुराने `renderShipment` को सीधे call नहीं करता, इसलिए इसकी body नए function में चली जाती है, और नया function पुराना नाम लेता है।

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const firstParcel = shipment.parcels[0];
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map((parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg)`),
    `Track it: ${shipment.trackingBaseUrl}${encodeURIComponent(firstParcel?.trackingNumber ?? "")}`,
  ];
}
```

हर caller अब ठीक वही text उत्पन्न करता है जो पहले करता था। परीक्षण अभी भी पास होते हैं, और यह commit है।

**चरण 5, एक अलग बदलाव: bug को एक बार ठीक करें।** tracking पंक्ति एक स्थान पर होने के साथ, हर parcel को अपना link देना एक अकेला, समीक्षा योग्य संपादन है।

```typescript
export function renderShipment(shipment: Shipment): string[] {
  const trackingUrl = (parcel: Parcel) => `${shipment.trackingBaseUrl}${encodeURIComponent(parcel.trackingNumber)}`;
  return [
    `Shipment ${shipment.id} via ${shipment.carrierName}`,
    `Shipped ${shipment.shippedAt.toISOString().slice(0, 10)}`,
    ...shipment.parcels.map(
      (parcel) => `  Parcel ${parcel.trackingNumber} (${(parcel.weightGrams / 1000).toFixed(1)} kg): ${trackingUrl(parcel)}`,
    ),
  ];
}

const shipment: Shipment = {
  id: "SHP-30051",
  carrierName: "Northwind Freight",
  trackingBaseUrl: "https://track.example.com/?n=",
  shippedAt: new Date("2026-09-02T15:40:00Z"),
  parcels: [
    { trackingNumber: "NW1029384", weightGrams: 2_300 },
    { trackingNumber: "NW1029385", weightGrams: 850 },
  ],
};
console.log(packingSlip(shipment, "Reno DC"));
```

refactoring और सुधार को अलग commits में रखना मायने रखता है। पहला commit साबित रूप से व्यवहार-संरक्षित है: परीक्षण नहीं बदले। दूसरा जानबूझकर व्यवहार बदलता है, और इसमें परीक्षण बदलाव ठीक वही प्रलेखित करते हैं जो बदला।

## कब उपयोग करें

- **जब वही कथन एक फ़ंक्शन की हर कॉल के साथ होते हैं।** उन्हें अंदर मोड़ें ताकि वे एक स्थान पर रहें।
- **जब कॉलर्स को एक फ़ंक्शन का सही उपयोग करने के लिए एक अतिरिक्त कदम याद रखना पड़ता है।** कदम को अंदर ले जाना सही उपयोग को एकमात्र उपयोग बनाता है।
- **जब साझा कथनों में एक बदलाव कई फ़ाइलों को छूता रहता है।** अगले बदलाव से पहले उन्हें समेकित करें।
- **जब आप दोहराए कोड में एक बग ठीक करने वाले हैं।** पहले प्रतियों को एक स्थान पर ले जाएँ, फिर इसे एक बार ठीक करें।
- **जब फ़ंक्शन का नाम पहले से बड़े व्यवहार का वर्णन करता है।** ले जाए गए कथन वह पूरा करते हैं जिसका नाम ने वादा किया।

## कब उपयोग न करें

- **जब केवल कुछ callers कथन चलाते हैं।** उन्हें अंदर ले जाना दूसरों को उनके चारों ओर काम करने के लिए मजबूर करता है, आमतौर पर एक flag के साथ। उन्हें बाहर रखें, या एक दूसरा function बनाएँ जो उन callers के लिए call और कथनों को मिलाता है जो दोनों चाहते हैं।
- **जब कथन एक जैसे दिखते हैं लेकिन अलग चीज़ों का मतलब रखते हैं।** textual समानता दोहराव नहीं है। अगर दो callers बाद में उचित रूप से भिन्न हो सकते हैं, तो उन्हें अलग छोड़ दें।
- **जब कथन abstraction के एक अलग स्तर से संबंधित हैं।** एक निम्न-स्तरीय formatting function को audit logs लिखना शुरू नहीं करना चाहिए क्योंकि हर वर्तमान caller संयोग से बाद में log करता है। इसके बजाय एक उच्च-स्तरीय function निकालें जो दोनों करता है।
- **जब लक्ष्य function एक स्थिर, साझा utility है।** application-विशिष्ट कथनों को एक व्यापक रूप से उपयोग किए जाने वाले library function में ले जाना उस library के हर अन्य उपयोगकर्ता को आपकी चिंता से जोड़ता है।
- **जब कथनों के side effects हैं जिनका समय callers के लिए मायने रखता है।** अगर एक caller इस पर निर्भर करता है, मान लें, कि log पंक्ति उसके अपने transaction के commit होने के बाद लिखी जाती है, तो पंक्ति को function में ले जाना उस क्रम को बदलता है।

## उलटी रीफ़ैक्टरिंग

[स्टेटमेंट को कॉलर में ले जाएँ](../स्टेटमेंट-को-कॉलर-में-ले-जाएँ/) ठीक उलटा है। इसका उपयोग करें जब एक function के callers को इसके अंदर के कुछ कथनों की अलग भिन्नताओं की ज़रूरत होने लगे। दोनों अक्सर एक codebase के जीवनकाल में बारी-बारी से आते हैं: व्यवहार एक function में चला जाता है जब यह सामान्य हो जाता है, और वापस बाहर चला जाता है जब यह सामान्य नहीं रहता।

## संबंधित पैटर्न

- [स्टेटमेंट को कॉलर में ले जाएँ](../स्टेटमेंट-को-कॉलर-में-ले-जाएँ/): उलटा, जब साझा व्यवहार callers के बीच भिन्न होने लगता है।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): एक टुकड़े के चारों ओर एक नया function बनाता है; यह refactoring इसे एक मध्यवर्ती कदम के रूप में उपयोग करती है।
- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): प्रक्रिया के दौरान मूल function को नए में मोड़ता है।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): दोहराए कथनों को ले जाने से पहले उन्हें call के बगल में लाता है।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): संयुक्त function को इसका मूल नाम वापस देता है, या एक बेहतर।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): वह smell जिसे यह refactoring हटाती है जब दोहराव एक call के चारों ओर बैठता है।
- [इनलाइन कोड को फ़ंक्शन कॉल से बदलें](../इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें/): इसकी calls के चारों ओर दोहराव के बजाय कहीं और एक function की body के दोहराव को संभालता है।
- [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): दोहराया call-site कोड उन संपादनों का एक कारण है जो कई files को छूते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Move Statements into Function और इसका उलटा features ले जाने पर अध्याय में दिखते हैं। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Move Statements into Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/moveStatementsIntoFunction.html>
- Martin Fowler, “Changes for the 2nd Edition of Refactoring”, martinfowler.com। दूसरे संस्करण में नई refactorings सूचीबद्ध करता है। <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer: Your Journey to Mastery*, 20वीं वर्षगाँठ संस्करण, Addison-Wesley, 2019। DRY सिद्धांत, जिसे यह refactoring एक call के चारों ओर कोड पर लागू करती है।
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007। तर्क और उस data को एक साथ रखने पर चर्चा करता है जिस पर यह काम करता है, और दोहराए कोड की लागत।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। call sites को समेकित करने से पहले उन्हें परीक्षण के अंतर्गत लाने की तकनीकें।
- Wikipedia, “Don't repeat yourself”। <https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
