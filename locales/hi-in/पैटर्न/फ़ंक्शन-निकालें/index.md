---
title: फ़ंक्शन निकालें
slug: फ़ंक्शन-निकालें
category: refactorings
kind: refactoring
summary: कोड का एक टुकड़ा लें जो एक पहचानने योग्य काम करता है, इसे अपने function में ले जाएँ, और उस function को इस आधार पर नाम दें कि टुकड़ा किसलिए है।
aliases:
  - फ़ंक्शन निकालें
  - मेथड निकालें
  - Extract Function
  - Extract Method
tags:
  - refactoring
  - readability
  - functions
  - decomposition
related:
  - फ़ंक्शन-इनलाइन-करें
  - वेरिएबल-निकालें
  - लंबा-फ़ंक्शन
  - डुप्लिकेट-कोड
  - टेम्प-को-क्वेरी-से-बदलें
  - चरण-को-विभाजित-करें
  - कंडीशनल-को-विघटित-करें
  - टिप्पणियाँ
---
# फ़ंक्शन निकालें

## सारांश

Extract Function कोड का एक टुकड़ा लेता है जो एक पहचानने योग्य काम करता है, इसे एक नए function में ले जाता है, और टुकड़े को उस function की एक call से बदलता है। नए function का नाम इस आधार पर रखा जाता है कि कोड किसलिए है, न कि यह कैसे करता है। यह सबसे सामान्य [refactoring](https://en.wikipedia.org/wiki/Code_refactoring) है, और यह है कि अधिकांश लंबे, उलझे functions कैसे पठनीय बनना शुरू होते हैं। Martin Fowler की *Refactoring* के पहले संस्करण में इसे Extract Method कहा गया था, और अधिकांश editors अभी भी उस नाम का उपयोग करते हैं।

## प्रेरणा

एक function निकालने का सबसे अच्छा कारण इरादे को implementation से अलग करना है। जब आप कोड का एक block पढ़ते हैं और आपको रुककर पता लगाना पड़ता है कि यह क्या करता है, तो वह block एक नाम का हक़दार है। एक बार इसके पास एक हो, अगला पाठक नाम देखता है, उद्देश्य समझता है, और body में केवल तभी गोता लगाता है जब उन्हें विवरणों की परवाह हो।

*Refactoring* के दूसरे संस्करण में Fowler का अंगूठे का नियम है कि जब भी आपको यह पता लगाने के लिए प्रयास करना पड़े कि एक टुकड़ा क्या करता है, उसे निकालें, भले ही परिणाम एक-पंक्ति function हो। यह उन लोगों को आश्चर्यचकित करता है जिन्होंने प्रदर्शन के लिए या “इधर-उधर कूदने” के लिए छोटे functions से डरना सीखा। दोनों डर ज़्यादातर पुराने हैं:

- **प्रदर्शन।** आधुनिक compilers और JavaScript engines आपके लिए छोटे hot functions को [inline](https://en.wikipedia.org/wiki/Inline_expansion) करते हैं। एक function call लगभग कभी आपकी बाधा नहीं है, और अगर एक profiler कहता है कि है, तो आप उस एक call को inline कर सकते हैं। [समय से पहले ऑप्टिमाइज़ेशन](../समय-से-पहले-ऑप्टिमाइज़ेशन/) देखें।
- **नेविगेशन।** छोटे functions आपको केवल तभी नेविगेशन की लागत देते हैं जब वे बुरी तरह नामित हों। एक अच्छे नाम का मतलब है कि आपको function खोलने की ज़रूरत ही नहीं। “Go to definition” बाक़ी संभालता है।

Extract Function के लिए बुलाने वाले विशिष्ट संकेत:

- एक [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/), जहाँ इसे समझने के लिए आपको scroll करना पड़ता है, या जहाँ ख़ाली पंक्तियाँ और टिप्पणियाँ इसे “अनुच्छेदों” में विभाजित करती हैं।
- अगली कुछ पंक्तियाँ क्या करती हैं यह समझाने वाली एक टिप्पणी। टिप्पणी आमतौर पर वह नाम है जो function का होना चाहिए था ([टिप्पणियाँ](../टिप्पणियाँ/) देखें)।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/), जहाँ वही टुकड़ा दो या अधिक स्थानों पर दिखता है। एक बार निकालें, दो बार call करें।
- एक conditional जिसकी branches या शर्त पढ़ना कठिन है ([कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/) देखें)।
- एक loop जो कई काम करता है, जहाँ [लूप विभाजित करें](../लूप-विभाजित-करें/) के बाद हर body अपने नाम की हक़दार है।
- कोड जो [abstraction](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) के स्तरों को मिलाता है: string formatting के बगल में business नियम database calls के बगल में।

Extract Function एक सक्षम करने वाला कदम भी है। कई बड़ी refactorings, जैसे [फ़ंक्शन स्थानांतरित करें](../फ़ंक्शन-स्थानांतरित-करें/), [चरण को विभाजित करें](../चरण-को-विभाजित-करें/), [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/), और [कंडीशनल को पॉलीमॉर्फ़िज़्म से बदलें](../कंडीशनल-को-पॉलीमॉर्फ़िज़्म-से-बदलें/), एक टुकड़े को अपने function में खींचकर शुरू होती हैं ताकि इसे ले जाया, पुन: उपयोग किया, या override किया जा सके।

Kent Beck ने *Smalltalk Best Practice Patterns* में लक्ष्य स्थिति को Composed Method pattern के रूप में वर्णित किया: हर method एक पहचानने योग्य कार्य करता है, और इसमें हर operation abstraction के एक ही स्तर पर बैठता है। Extract Function वह चाल है जिसे आप वहाँ पहुँचने के लिए दोहराते हैं।

## प्रक्रिया

यह छोटे चरणों में करें, हर एक के बाद परीक्षण पास होते हुए। अगर आपके पास स्वचालित “Extract Function” समर्थन वाला एक [integrated development environment](https://en.wikipedia.org/wiki/Integrated_development_environment) है (Visual Studio Code, WebStorm, और अधिकांश TypeScript-जागरूक editors में यह है), tool को चरण 2 से 5 करने दें, फिर समीक्षा करें कि इसने क्या उत्पन्न किया।

1. **एक नया function बनाएँ और इसे इसके इरादे के आधार पर नाम दें।** पूछें “यह क्या करता है?”, न कि “यह कैसे करता है?”। अगर आप एक अच्छा नाम नहीं सोच सकते, तो यह एक संकेत है कि टुकड़ा एक सुसंगत इकाई नहीं है; एक छोटा या बड़ा टुकड़ा आज़माएँ। एक मिनट के लिए एक placeholder नाम ठीक है, लेकिन commit करने से पहले इसका नाम बदलें।
2. **टुकड़े को नए function में कॉपी करें।** अभी के लिए मूल को जगह पर छोड़ें।
3. **उन variables को देखें जिनका टुकड़ा उपयोग करता है लेकिन घोषित नहीं करता।** ये source function के स्थानीय variables और parameters हैं।
   - variables जिन्हें टुकड़ा केवल पढ़ता है parameters बन जाते हैं।
   - केवल टुकड़े के अंदर उपयोग के लिए घोषित variables नए function में चले जाते हैं।
   - एक variable जिसे टुकड़ा assign करता है और caller बाद में उपयोग करता है return मान बन जाता है। अगर ठीक एक है, तो इसे return करें। अगर कई हैं, तो इसका आमतौर पर मतलब है कि टुकड़ा बहुत अधिक करता है: एक छोटा टुकड़ा चुनें, या पहले [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/) या [वेरिएबल विभाजित करें](../वेरिएबल-विभाजित-करें/) का उपयोग करें। एक object या tuple return करना एक अंतिम उपाय के रूप में काम करता है।
   - उन parameters पर नज़र रखें जिन्हें टुकड़ा mutate करता है। एक argument को mutate करने के बजाय एक नया मान return करना पसंद करें।
4. **compile करें।** `strict` सक्षम के साथ TypeScript में, type checker अधिकांश छूटे variables को तुरंत पकड़ता है: आप जो कुछ भी भूले वह एक “unknown name” error है।
5. **मूल टुकड़े को नए function की एक call से बदलें।** return मान को उस variable को assign करें जिसकी caller को ज़रूरत है।
6. **परीक्षण चलाएँ।** व्यवहार ठीक पहले जैसा होना चाहिए। commit करें।
7. **दोहराव खोजें।** वही काम करने वाले अन्य कोड को खोजें, और इसे [इनलाइन कोड को फ़ंक्शन कॉल से बदलें](../इनलाइन-कोड-को-फ़ंक्शन-कॉल-से-बदलें/) का उपयोग करके नए function की एक call से बदलें।

अगर चरण 3 parameters और outputs की एक लंबी सूची में बदल जाता है, तो रुकें। टुकड़ा अपने परिवेश से उलझा है। पीछे हटें, संबंधित पंक्तियों को समूहित करने के लिए पहले [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/) के साथ सुलझाएँ, या एक छोटा टुकड़ा निकालें। अपने स्थानीय variables के कारण निकासी का विरोध करने वाले function के लिए Fowler का अंतिम उपाय उपकरण [फ़ंक्शन को कमांड से बदलें](../फ़ंक्शन-को-कमांड-से-बदलें/) है, जो locals को fields में बदलता है।

## उदाहरण

यहाँ एक function है जो एक online दुकान में एक order के लिए एक रसीद print करता है। यह काम करता है, इसके परीक्षण हैं, और किसी को इसे पढ़ने में आनंद नहीं आता।

```typescript
interface LineItem {
  sku: string;
  description: string;
  quantity: number;
  unitPriceCents: number;
}

interface Order {
  id: string;
  customerName: string;
  placedAt: Date;
  items: LineItem[];
  couponCode?: string;
  shippingCountry: string;
}

export function printReceipt(order: Order): string {
  const lines: string[] = [];

  // header
  lines.push("==============================");
  lines.push(`Receipt for order ${order.id}`);
  lines.push(`Customer: ${order.customerName}`);
  lines.push(`Date: ${order.placedAt.toISOString().slice(0, 10)}`);
  lines.push("==============================");

  // items and subtotal
  let subtotal = 0;
  for (const item of order.items) {
    const lineTotal = item.quantity * item.unitPriceCents;
    subtotal += lineTotal;
    lines.push(
      `${item.quantity} x ${item.description.padEnd(20)} ${(lineTotal / 100).toFixed(2)}`,
    );
  }

  // discount: 10% off with SAVE10, capped at $25
  let discount = 0;
  if (order.couponCode === "SAVE10") {
    discount = Math.min(Math.round(subtotal * 0.1), 2_500);
  }

  // shipping: free over $50 domestic, flat $15 international
  let shipping = 0;
  if (order.shippingCountry !== "US") {
    shipping = 1_500;
  } else if (subtotal - discount < 5_000) {
    shipping = 599;
  }

  const total = subtotal - discount + shipping;
  lines.push(`Subtotal: ${(subtotal / 100).toFixed(2)}`);
  if (discount > 0) lines.push(`Discount: -${(discount / 100).toFixed(2)}`);
  lines.push(`Shipping: ${(shipping / 100).toFixed(2)}`);
  lines.push(`Total: ${(total / 100).toFixed(2)}`);
  return lines.join("\n");
}
```

टिप्पणियाँ वह काम कर रही हैं जो नामों को करना चाहिए, और धन formatting `(x / 100).toFixed(2)` पाँच बार दिखती है। आइए चरणों में निकालें, हर एक के बाद परीक्षण चलाते हुए।

**चरण 1: कोई स्थानीय variables नहीं।** header केवल `order` और `lines` का उपयोग करता है। `lines` को अंदर पास करने और इसे mutate करने के बजाय, नए function से अपनी पंक्तियाँ return करवाएँ।

```typescript
function receiptHeader(order: Order): string[] {
  return [
    "==============================",
    `Receipt for order ${order.id}`,
    `Customer: ${order.customerName}`,
    `Date: ${order.placedAt.toISOString().slice(0, 10)}`,
    "==============================",
  ];
}
```

**चरण 2: एक दोहराई अभिव्यक्ति।** धन formatting एक पंक्ति है, लेकिन यह पाँच बार दिखती है और इसका इरादा एक नज़र में स्पष्ट नहीं है। एक एक-पंक्ति function ठीक है।

```typescript
function formatMoney(cents: number): string {
  return (cents / 100).toFixed(2);
}
```

**चरण 3: एक variable जो पढ़ा जाता है।** छूट नियम `subtotal` और `order.couponCode` पढ़ता है और एक मान उत्पन्न करता है। केवल-पढ़ने वाले inputs parameters बन जाते हैं; एकल assigned मान return मान बन जाता है।

```typescript
const SAVE10_RATE = 0.1;
const SAVE10_CAP_CENTS = 2_500;

function discountFor(couponCode: string | undefined, subtotalCents: number): number {
  if (couponCode !== "SAVE10") return 0;
  return Math.min(Math.round(subtotalCents * SAVE10_RATE), SAVE10_CAP_CENTS);
}

function shippingFor(country: string, discountedSubtotalCents: number): number {
  if (country !== "US") return 1_500;
  return discountedSubtotalCents < 5_000 ? 599 : 0;
}
```

**चरण 4: एक loop जो दो काम करता है।** item loop subtotal भी जमा करता है और पंक्तियाँ भी format करता है। इसे जैसा है निकालने के लिए दो outputs चाहिए होंगे, जो प्रक्रिया से चेतावनी संकेत है। इसलिए पहले [लूप विभाजित करें](../लूप-विभाजित-करें/) लागू करें, फिर हर आधे को निकालें। subtotal एक query बन जाता है, जो आपको परिवर्तनशील `let` हटाने भी देता है।

```typescript
function lineTotal(item: LineItem): number {
  return item.quantity * item.unitPriceCents;
}

function subtotalOf(items: readonly LineItem[]): number {
  return items.reduce((sum, item) => sum + lineTotal(item), 0);
}

function itemLines(items: readonly LineItem[]): string[] {
  return items.map(
    (item) => `${item.quantity} x ${item.description.padEnd(20)} ${formatMoney(lineTotal(item))}`,
  );
}
```

**बाद में।** शीर्ष-स्तरीय function अब एक रसीद की विषय सूची की तरह पढ़ता है।

```typescript
export function printReceipt(order: Order): string {
  const subtotal = subtotalOf(order.items);
  const discount = discountFor(order.couponCode, subtotal);
  const shipping = shippingFor(order.shippingCountry, subtotal - discount);
  const total = subtotal - discount + shipping;

  return [
    ...receiptHeader(order),
    ...itemLines(order.items),
    ...totalsLines({ subtotal, discount, shipping, total }),
  ].join("\n");
}

function totalsLines(t: { subtotal: number; discount: number; shipping: number; total: number }): string[] {
  return [
    `Subtotal: ${formatMoney(t.subtotal)}`,
    ...(t.discount > 0 ? [`Discount: -${formatMoney(t.discount)}`] : []),
    `Shipping: ${formatMoney(t.shipping)}`,
    `Total: ${formatMoney(t.total)}`,
  ];
}
```

और उपयोग अपरिवर्तित है, जो बिंदु है: callers और परीक्षण कभी ध्यान नहीं देते।

```typescript
const receipt = printReceipt({
  id: "ORD-1042",
  customerName: "Dana Reyes",
  placedAt: new Date("2026-03-14T10:22:00Z"),
  items: [
    { sku: "MUG-01", description: "Ceramic mug", quantity: 2, unitPriceCents: 1_250 },
    { sku: "TEA-07", description: "Loose-leaf tea", quantity: 1, unitPriceCents: 1_899 },
  ],
  couponCode: "SAVE10",
  shippingCountry: "US",
});
console.log(receipt);
```

ध्यान दें कि आपने पठनीयता से परे क्या प्राप्त किया। छूट और shipping नियम अब [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) हैं जिनका आप एक पूर्ण order बनाए और एक string parse किए बिना सीधे [unit test](https://en.wikipedia.org/wiki/Unit_testing) कर सकते हैं। pricing गणित formatting से अलग है, जो [चरण को विभाजित करें](../चरण-को-विभाजित-करें/) की ओर पहला कदम है: एक चरण एक रसीद model की गणना करता है, एक दूसरा इसे text, HTML, या एक PDF के रूप में render करता है। और “shipping की गणना कैसे होती है?” पूछने वाले एक product manager को अब एक पाँच-पंक्ति function दिखाया जा सकता है।

## कब उपयोग करें

- **जब आपको एक टुकड़े को समझने के लिए दो बार पढ़ना पड़ता है।** अगर एक टिप्पणी समझाती है कि एक ब्लॉक क्या करता है, तो ब्लॉक को निकालें और टिप्पणी को फ़ंक्शन नाम के रूप में उपयोग करें।
- **जब एक फ़ंक्शन क्रम में कई काम करता है।** हर चरण को निकालें ताकि मूल फ़ंक्शन नामित चरणों की एक छोटी सूची के रूप में पढ़े। [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) देखें।
- **जब वही टुकड़ा एक से अधिक स्थानों पर दिखता है।** [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) हटाने के लिए एक बार निकालें और हर स्थान से कॉल करें।
- **जब आप तर्क के एक टुकड़े का अपने आप परीक्षण करना चाहते हैं।** एक शुद्ध, निकाली गई गणना का परीक्षण एक हैंडलर के अंदर दबी उन्हीं पंक्तियों से कहीं आसान है।
- **जब आप एक बड़े बदलाव की तैयारी कर रहे हैं।** जिस भाग को आपको बदलना है उसे निकालना इसे अलग करता है, ताकि अगली रीफ़ैक्टरिंग या फ़ीचर एक छोटे फ़ंक्शन को छुए।

## कब उपयोग न करें

- **जब आप एक अच्छा नाम नहीं खोज सकते।** `doStuff`, `processPart2`, या `helper` नामक एक function कोड को समझाए बिना छिपाता है। यह इसे inline छोड़ने से बदतर है। एक अलग सीमा खोजें, या domain स्पष्ट होने तक इसे अकेला छोड़ दें। [रहस्यमय नाम](../रहस्यमय-नाम/) देखें।
- **जब body पहले से इसे उतनी ही स्पष्टता से कहती है जितना एक नाम कहेगा।** `order.items.length === 0` को `hasNoItems(order)` में निकालना मदद कर सकता है; `a + b` को `add(a, b)` में निकालना नहीं करता। परीक्षण यह है कि क्या एक पाठक को inline कोड समझने के लिए सोचना पड़ता है।
- **जब टुकड़ा अपने परिवेश से उलझा है।** अगर निकासी को पाँच parameters चाहिए और तीन मान return करती है, तो आप उलझन को हटाने के बजाय ले जा रहे हैं। पहले सुलझाएँ, या एक छोटा टुकड़ा निकालें। एक [लंबी पैरामीटर सूची](../लंबी-पैरामीटर-सूची/) दृश्य लक्षण है।
- **जब आप एक अकेली अवधारणा को बिखेरेंगे।** एक सुसंगत 15-पंक्ति algorithm को पाँच तीन-पंक्ति functions में काटना जो केवल एक साथ अर्थपूर्ण हैं पाठक को इसे फिर से जोड़ने के लिए मजबूर करता है। अर्थ की रेखाओं के साथ निकालें, पंक्ति गिनती के साथ नहीं।
- **जब कोई परीक्षण नहीं और कोई विश्वसनीय tool नहीं है।** परीक्षणों के बिना एक dynamically typed codebase में हाथ से निकासी चुपचाप व्यवहार बदल सकती है: एक छूटा variable, एक बदला मूल्यांकन क्रम, एक खोया शुरुआती `return`। पहले कोड को परीक्षण के अंतर्गत लाएँ, जैसा Michael Feathers *Working Effectively with Legacy Code* में वर्णन करते हैं, या अपने editor की स्वचालित refactoring का उपयोग करें।
- **जब टुकड़े में शुरुआती निकास हैं।** टुकड़े के बीच में एक `return`, `break`, या `continue` caller में नियंत्रण प्रवाह बदलता है। आप फिर भी निकाल सकते हैं, लेकिन आपको निकास को एक return मान में अनुवाद करना होगा जिसे caller जाँचता है, जो अक्सर पहले [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) के साथ पुनर्गठन का संकेत है।
- **एक वास्तविक hot path पर जहाँ माप कहता है कि call मायने रखती है।** TypeScript में दुर्लभ, लेकिन कुछ engines में तंग संख्यात्मक loops में संभव। पहले मापें।

## उलटी रीफ़ैक्टरिंग

[फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/) ठीक उलटा है। इसका उपयोग करें जब एक function की body उसके नाम जितनी स्पष्ट हो, जब अप्रत्यक्षता functions की एक श्रृंखला में ढेर हो गई हो जो बस एक दूसरे को प्रत्यायोजित करते हैं, या एक अस्थायी कदम के रूप में: बुरी तरह विभाजित functions के एक समूह को वापस एक में inline करें, फिर बेहतर सीमाओं के साथ फिर से निकालें। वह inline-फिर-पुनः-निकालें चाल अक्सर अति-उत्साही निकासी के पिछले दौर को ठीक करने का सबसे तेज़ तरीका है।

## संबंधित पैटर्न

- [फ़ंक्शन इनलाइन करें](../फ़ंक्शन-इनलाइन-करें/): उलटा; एक निकासी को पूर्ववत करें जिसने अपनी जगह नहीं कमाई।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): हल्का भाई-बहन, एक function बनाने के बजाय एक अभिव्यक्ति को स्थानीय रूप से नाम देना।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): code smell जिसका Extract Function सबसे अधिक इलाज करता है।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/): साझा टुकड़े को एक बार निकालें और इसे हर उस स्थान से call करें जहाँ यह दिखा।
- [टिप्पणियाँ](../टिप्पणियाँ/): एक block का वर्णन करने वाली एक टिप्पणी आमतौर पर होने की प्रतीक्षा में एक function नाम है।
- [टेम्प को क्वेरी से बदलें](../टेम्प-को-क्वेरी-से-बदलें/): अस्थायी variables को functions में बदलता है, जो उन locals को हटाता है जो निकासी को अजीब बनाते हैं।
- [चरण को विभाजित करें](../चरण-को-विभाजित-करें/): कई निकासियों से बना एक बड़ा पुनर्गठन, गणना को प्रस्तुति से अलग करना।
- [कंडीशनल को विघटित करें](../कंडीशनल-को-विघटित-करें/): एक `if` की शर्त और हर branch पर लागू Extract Function।
- [फ़ंक्शन डिक्लेरेशन बदलें](../फ़ंक्शन-डिक्लेरेशन-बदलें/): निकाले गए function की भूमिका स्पष्ट होने पर इसका नाम बदलें या पुनः आकार दें।
- [एकल उत्तरदायित्व सिद्धांत](../एकल-उत्तरदायित्व-सिद्धांत/): वह design सिद्धांत जिसे छोटे, अच्छी तरह नामित functions सबसे छोटे पैमाने पर व्यवहार में लाते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 6 Extract Function के साथ खुलता है, इसकी प्रक्रिया और “इरादा बनाम implementation” तर्क सहित। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Extract Function”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/extractFunction.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, पहला संस्करण (Kent Beck, John Brant, William Opdyke, और Don Roberts के साथ), Addison-Wesley, 1999। मूल “Extract Method” प्रविष्टि।
- Martin Fowler, “FunctionLength”, martinfowler.com, 2016। अपने इरादे के आधार पर नामित छोटे functions के लिए Fowler का तर्क। <https://martinfowler.com/bliki/FunctionLength.html>
- Kent Beck, *Smalltalk Best Practice Patterns*, Prentice Hall, 1997। Composed Method pattern प्रस्तुत करता है जिसे Extract Function उत्पन्न करता है।
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004। “Compose Method” refactoring बार-बार की निकासी पर निर्मित है।
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008, अध्याय 3, “Functions”।
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। बिना परीक्षण वाले कोड को परीक्षण के अंतर्गत कैसे लाएँ ताकि निकासी सुरक्षित हो।
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, PhD thesis, University of Illinois at Urbana-Champaign, 1992। व्यवहार-संरक्षित refactorings का प्रारंभिक औपचारिक उपचार।
- Visual Studio Code दस्तावेज़ीकरण, “Refactoring”, TypeScript के लिए Extract Method और Extract Function सहित। <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, “Code refactoring”। <https://en.wikipedia.org/wiki/Code_refactoring>
