---
title: अरेंज-एक्ट-असर्ट
slug: अरेंज-एक्ट-असर्ट
category: testing
kind: pattern
summary: हर test को तीन दृश्यमान blocks के रूप में व्यवस्थित करें, स्थिति तैयार करना, परीक्षण के तहत एक काम करना, और परिणाम जाँचना, ताकि कोई भी पाठक एक नज़र में देख सके कि क्या परखा जा रहा है।
aliases:
  - व्यवस्थित-करें-कार्य-करें-जाँचें
  - अरेंज-एक्ट-असर्ट
  - एएए
  - 3ए
  - Arrange-Act-Assert
  - AAA
  - 3A
tags:
  - unit-testing
  - test-structure
  - readability
related:
  - गिवन-व्हेन-देन
  - चार-चरणीय-टेस्ट
  - कस्टम-असर्शन
  - टेस्ट-डेटा-बिल्डर
  - फ़्रेश-फ़िक्स्चर
  - पैरामीटराइज़्ड-टेस्ट
  - टेस्ट-ड्रिवन-डेवलपमेंट
---
# अरेंज-एक्ट-असर्ट

## सारांश

Arrange-Act-Assert (AAA) एक test body को एक निश्चित क्रम में तीन blocks के रूप में संरचित करता है: test को जिन objects और डेटा की ज़रूरत है उन्हें arrange करें, परीक्षण के तहत एक व्यवहार को invoke करके act करें, और assert करें कि अपेक्षित परिणाम हुआ। blocks दृश्य रूप से अलग होते हैं, आमतौर पर एक ख़ाली पंक्ति से, कभी-कभी टिप्पणियों से। यह [unit tests](https://en.wikipedia.org/wiki/Unit_testing) के लिए सबसे व्यापक रूप से उपयोग किया layout है, क्योंकि यह एक test के उद्देश्य को सेकंडों में पठनीय बनाता है।

## अन्य नाम

एएए (AAA), या “3A”, वह नाम जो Bill Wake ने 2001 में पैटर्न का वर्णन करते समय उपयोग किया।

## उद्देश्य

हर test को एक छोटी, पूर्वानुमेय कहानी बताने दें, ताकि एक पाठक test को पंक्ति दर पंक्ति पढ़े बिना परीक्षण के तहत व्यवहार, जिन पूर्व-शर्तों पर यह निर्भर है, और जिस अपेक्षा को यह जाँचता है, खोज सके।

## समस्या

एक inventory सर्विस के लिए एक test file की कल्पना करें जो दो साल में बढ़ी है। एक test stock प्राप्त करता है, कुछ आरक्षित करता है, उपलब्धता जाँचता है, फिर आरक्षित करता है, त्रुटि जाँचता है, एक आरक्षण छोड़ता है, और एक बार फिर उपलब्धता जाँचता है। दूसरा test एक अलग object के बारे में दो assertions के बाद, आधे रास्ते में inventory बनाता है। तीसरा परीक्षण के तहत method को एक `assert.equal` argument के अंदर बुलाता है, इसलिए कॉल और जाँच एक पंक्ति हैं, और पाठक को समझना पड़ता है कि कौन सा हिस्सा व्यवहार है और कौन सा अपेक्षा।

जब इनमें से एक test continuous integration में विफल होता है, तो on call व्यक्ति file खोलता है और interleaved setup, कॉलों, और जाँचों की 40 पंक्तियों के बीच एक लाल पंक्ति देखता है। क्या विफलता पहले आरक्षण में थी या दूसरे में? क्या state परीक्षण के तहत व्यवहार के कारण ग़लत है या एक पहले के चरण के कारण? कोई debugger के बिना नहीं बता सकता। इससे भी बुरा, कोई नहीं बता सकता कि test *किसलिए* था, इसलिए कोई नहीं जानता कि सही सुधार कोड में है या test में।

मूल कारण परीक्षण के तहत ख़राब कोड नहीं है। यह बिना सुसंगत आकार वाले tests हैं। हर एक उस क्रम में लिखा गया जो उसके लेखक को सूझा, और हर एक कई चीज़ें करता है।

## संदर्भ और प्रभावी कारक

- **tests लिखे जाने से कहीं अधिक बार पढ़े जाते हैं।** वे code review के दौरान, विफल होने पर, और जब कोई जानना चाहता है कि एक class का उपयोग कैसे किया जाना है, पढ़े जाते हैं।
- **एक test को एक व्यवहार जाँचना चाहिए।** तीन व्यवहारों का अभ्यास करने वाला एक test तीन कारणों से विफल होता है और उनमें से किसी को स्पष्ट रूप से प्रलेखित नहीं करता।
- **setup अक्सर लंबा होता है; action शायद ही कभी।** दिलचस्प पंक्ति तैयारी के बीच खोना आसान है।
- **संगति पढ़ने की लागत घटाती है।** अगर एक codebase में हर test का एक ही आकार है, तो एक पाठक की आँख सीधे बीच के block पर जाती है।
- **कुछ व्यवहार एक मान उत्पन्न करते हैं, कुछ state बदलते हैं, कुछ throw करते हैं।** संरचना को तीनों के लिए काम करना होगा।
- **औपचारिकता भी एक लागत है।** एक तीन-पंक्ति test पर अनिवार्य टिप्पणियाँ और helper परतें शोर जोड़ती हैं।

## समाधान

हर test को तीन blocks के रूप में लिखें, इस क्रम में, और उन्हें अलग रखें:

- **Arrange।** [system under test](https://en.wikipedia.org/wiki/System_under_test) (SUT), इसके सहयोगी, और इनपुट डेटा बनाएँ। SUT को उस state में रखें जिसकी परिदृश्य को ज़रूरत है। यहाँ कुछ भी वह चीज़ नहीं होनी चाहिए जिसे आप परख रहे हैं।
- **Act।** परीक्षण के तहत व्यवहार को invoke करें, आदर्श रूप से एक अकेले statement में। लौटाए मान, या thrown त्रुटि, को एक variable में पकड़ें।
- **Assert।** परिणाम जाँचें: लौटाया मान, SUT की नई state, या एक सहयोगी के साथ अंतःक्रिया। केवल उन चीज़ों पर assert करें जो act से निकलती हैं।

blocks के बीच एक ख़ाली पंक्ति आमतौर पर पर्याप्त है। `// Arrange` जैसी टिप्पणियाँ तब मदद करती हैं जब blocks लंबे हों या जब एक टीम आदत सीख रही हो, और शोर हैं जब हर block एक पंक्ति हो।

पैटर्न को काम कराने वाले नियम छोटे हैं। हर test में ठीक एक act है। assertions कभी act से पहले नहीं आते (सिवाय उन guard assertions के जो व्यवस्था जाँचते हैं, जो arrange block के अंत में होते हैं)। और act block में कोई setup और कोई जाँच नहीं होती, ताकि एक पाठक इसकी ओर इशारा करके कह सके “यही वह है जिसके बारे में test है”।

## संरचना

```mermaid
flowchart LR
    A["Arrange: build SUT, collaborators, inputs"] --> B["Act: call one behavior"]
    B --> C["Assert: check result, state, or interactions"]
```

प्रवाह सख़्ती से बाएँ से दाएँ, एक बार चलता है। अगर आप Assert से वापस Act तक एक तीर चाहते पाते हैं, तो आपके पास एक में दो tests हैं, और इलाज उन्हें विभाजित करना है। arrange block उतना लंबा हो सकता है जितनी परिदृश्य को ज़रूरत है, हालाँकि एक लंबा block एक builder या एक fixture helper निकालने का संकेत है। act block एक नज़र में पढ़ने के लिए पर्याप्त छोटा होना चाहिए।

## उदाहरण

नीचे की inventory सर्विस एक online store के लिए हाथ में stock और आरक्षणों को ट्रैक करती है। यह एक clock फ़ंक्शन लेती है ताकि tests समय नियंत्रित कर सकें।

```typescript
type Sku = string;

export class OutOfStockError extends Error {
  constructor(readonly sku: Sku, readonly requested: number, readonly available: number) {
    super(`Cannot reserve ${requested} of ${sku}; only ${available} available`);
    this.name = "OutOfStockError";
  }
}

export interface Reservation {
  id: string;
  sku: Sku;
  quantity: number;
  expiresAt: Date;
}

export class Inventory {
  private readonly onHand = new Map<Sku, number>();
  private readonly reserved = new Map<Sku, number>();
  private nextId = 1;

  constructor(private readonly now: () => Date, private readonly holdMinutes = 15) {}

  receive(sku: Sku, quantity: number): void {
    this.onHand.set(sku, (this.onHand.get(sku) ?? 0) + quantity);
  }

  available(sku: Sku): number {
    return (this.onHand.get(sku) ?? 0) - (this.reserved.get(sku) ?? 0);
  }

  reserve(sku: Sku, quantity: number): Reservation {
    const available = this.available(sku);
    if (quantity > available) throw new OutOfStockError(sku, quantity, available);
    this.reserved.set(sku, (this.reserved.get(sku) ?? 0) + quantity);
    const expiresAt = new Date(this.now().getTime() + this.holdMinutes * 60_000);
    return { id: `res-${this.nextId++}`, sku, quantity, expiresAt };
  }
}
```

यहाँ उस प्रकार का test है जिसका समस्या खंड ने वर्णन किया। यह काम करता है, लेकिन यह तीन व्यवहारों को परखता है और setup, actions, और जाँचों को interleave करता है:

```typescript
test("inventory works", () => {
  const inventory = new Inventory(() => new Date("2026-03-01T10:00:00Z"));
  inventory.receive("KETTLE-01", 10);
  assert.equal(inventory.reserve("KETTLE-01", 3).quantity, 3);
  assert.equal(inventory.available("KETTLE-01"), 7);
  assert.throws(() => inventory.reserve("KETTLE-01", 8));
  inventory.receive("KETTLE-01", 5);
  assert.equal(inventory.reserve("KETTLE-01", 8).expiresAt.toISOString(), "2026-03-01T10:15:00.000Z");
});
```

व्यवहार द्वारा विभाजित और Arrange-Act-Assert के रूप में व्यवस्थित, वही कवरेज एक विनिर्देश की तरह पढ़ता है। tests Node के अंतर्निहित test runner और सख़्त assertions उपयोग करते हैं:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { Inventory, OutOfStockError } from "./inventory.js";

const tenAm = () => new Date("2026-03-01T10:00:00Z");

test("reserving stock reduces what is available", () => {
  // Arrange
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 10);

  // Act
  inventory.reserve("KETTLE-01", 3);

  // Assert
  assert.equal(inventory.available("KETTLE-01"), 7);
});

test("a reservation expires after the hold period", () => {
  const inventory = new Inventory(tenAm, 15);
  inventory.receive("KETTLE-01", 10);

  const reservation = inventory.reserve("KETTLE-01", 1);

  assert.deepEqual(reservation.expiresAt, new Date("2026-03-01T10:15:00Z"));
});

test("reserving more than is available is rejected and changes nothing", () => {
  const inventory = new Inventory(tenAm);
  inventory.receive("KETTLE-01", 2);

  const act = () => inventory.reserve("KETTLE-01", 5);

  assert.throws(act, OutOfStockError);
  assert.equal(inventory.available("KETTLE-01"), 2);
});
```

कुछ विवरणों पर ध्यान दें। पहला test टिप्पणियाँ उपयोग करता है क्योंकि यह file में पहला है और परंपरा तय करता है; बाक़ी ख़ाली पंक्तियों पर निर्भर हैं। तीसरा test act को एक फ़ंक्शन, `act`, के रूप में पकड़ता है, क्योंकि `assert.throws` को इसे बुलाना है; act अभी भी एक अकेली, नामित पंक्ति है। और तीसरे test में दो assertions हैं। यह ठीक है: दोनों एक act के एक परिणाम का वर्णन करते हैं (“अस्वीकृत और कुछ नहीं बदलता”)। नियम प्रति test एक व्यवहार है, प्रति test एक assertion नहीं।

जब arrange block बढ़ता है, तो इसे act को डुबोने देने के बजाय बाहर ले जाएँ। एक छोटा helper परिदृश्य को दृश्यमान रखता है:

```typescript
function inventoryWith(stock: Record<Sku, number>): Inventory {
  const inventory = new Inventory(tenAm);
  for (const [sku, quantity] of Object.entries(stock)) inventory.receive(sku, quantity);
  return inventory;
}

test("reservations for one SKU do not affect another", () => {
  const inventory = inventoryWith({ "KETTLE-01": 4, "TEAPOT-02": 6 });

  inventory.reserve("KETTLE-01", 4);

  assert.equal(inventory.available("TEAPOT-02"), 6);
});
```

## कब उपयोग करें

- एक [xUnit](https://en.wikipedia.org/wiki/XUnit) शैली के ढाँचे (जैसे जेस्ट, वाइटेस्ट, मोका, node:test, जेयूनिट, एनयूनिट, पाइटेस्ट) में लिखे लगभग हर इकाई परीक्षण और अधिकांश एकीकरण परीक्षण।
- code review दिशानिर्देश, जहाँ एक साझा आकार समीक्षकों को जाँचने के लिए कुछ ठोस देता है (“act कहाँ है?”)।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/) का अभ्यास करने वाली टीमें, जहाँ पहले assert block लिखना और पीछे की ओर काम करना एक आम आदत है।
- tests जो इस बात के दस्तावेज़ीकरण के रूप में पढ़े जाएँगे कि एक API को कैसे बुलाया जाना है।
- एक पुराने test suite को refactor करना: लंबे tests को उनकी act पंक्तियों के साथ विभाजित करना एक सुरक्षित, यांत्रिक पहला कदम है।

## कब उपयोग न करें

- परिदृश्य जिन्हें टीम के बाहर के हितधारकों को पढ़ना या लिखना है। [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/) domain भाषा में वही तीन-भाग विचार उपयोग करता है और उस दर्शक वर्ग के लिए बेहतर फिट है।
- tests जिन्हें अस्थायी files, डेटाबेस पंक्तियों, या servers जैसे बाहरी संसाधनों की स्पष्ट सफ़ाई चाहिए। [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/) उपयोग करें, जो एक teardown चरण जोड़ता है, या fixture hooks पर निर्भर करें।
- जान-बूझकर क्रमिक workflow tests (उदाहरण के लिए एक end-to-end checkout प्रवाह) जहाँ मुद्दा क्रम है। उन्हें एक act में बाध्य करना चरणों को छिपाता है; इसके बजाय चरणों को नाम दें।
- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/), जहाँ “arrange” block एक generator है और आकार है “सभी इनपुट के लिए, यह गुण सही है”।
- Snapshot या [अप्रूवल टेस्टिंग](../अप्रूवल-टेस्टिंग/), जहाँ assert block एक अनुमोदित file के विरुद्ध एक अकेली तुलना है और labels कम जोड़ते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| एक पाठक परीक्षण के तहत व्यवहार तुरंत खोज लेता है | अधिक, छोटे tests को प्रोत्साहित करता है, जिनका कुछ टीमें दोहराव के रूप में विरोध करती हैं |
| हर test एक व्यवहार जाँचता है, इसलिए विफलताएँ एक कारण की ओर इशारा करती हैं | साझा setup tests के बीच कॉपी होता है जब तक आप helpers न निकालें |
| एक समान आकार code review को तेज़ बनाता है | तुच्छ tests पर labels शोर हैं |
| लंबे arrange blocks दृश्यमान हो जाते हैं, जो आपको बेहतर fixtures की ओर धकेलता है | बहु-चरण workflows बिना तोड़-मरोड़ के एक act में फिट नहीं होते |
| किसी भी test framework के साथ काम करता है और कोई उपकरण नहीं चाहिए | सफ़ाई के बारे में कुछ नहीं कहता, जिसकी कुछ tests को ज़रूरत है |

केंद्रीय तनाव पठनीयता और दोहराव के बीच है। एक पूरे workflow का अभ्यास करने वाला एक अकेला test कुल पंक्तियों में छोटा और पढ़ने में कठिन है; दस Arrange-Act-Assert tests कुल मिलाकर लंबे हैं और हर एक आसान है। आमतौर पर पठनीय विकल्प जीतता है, क्योंकि tests तब पढ़े जाते हैं जब कुछ टूटा हो और पाठक जल्दी में हो। दोहराव को tests को वापस मिलाकर नहीं, बल्कि [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/), [ऑब्जेक्ट मदर](../ऑब्जेक्ट-मदर/), या छोटे factory फ़ंक्शनों से चुकाएँ।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **एक act, एक पंक्ति, जब संभव हो।** अगर act कई statements लेता है, तो पूछें कि क्या API बुलाने में अटपटी है। कभी-कभी test आपको डिज़ाइन के बारे में कुछ बता रहा होता है।
- **act के परिणाम को नाम दें।** `const reservation = inventory.reserve(...)` कॉल expression पर सीधे assert करने से बेहतर पढ़ता है, और act और assert को अलग रखता है।
- **guard assertions arrange के हैं।** एक जाँच कि व्यवस्था वैसी है जैसी आप सोचते हैं (उदाहरण के लिए कि एक fixture file मौजूद है) arrange block के अंत में जाती है, ताकि इसे परिणाम न समझा जाए।
- **कई assertions ठीक हैं जब वे एक परिणाम का वर्णन करते हैं।** thrown त्रुटि और अपरिवर्तित state दोनों जाँचना एक परिणाम है। दो असंबंधित व्यवहार जाँचना दो tests है। एक [कस्टम असर्शन](../कस्टम-असर्शन/) संबंधित जाँचों को एक अर्थपूर्ण नाम के तहत बाँध सकता है।
- **arrange block को ईमानदार रखें।** प्रति test एक [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/) को प्राथमिकता दें; `beforeEach` में छिपा साझा setup arrange block को चूक द्वारा झूठ बोलने देता है।
- **“क्यों” के लिए test नाम उपयोग करें।** test का नाम व्यवहार और अपेक्षा पर रखें (“उपलब्ध stock से परे आरक्षणों को अस्वीकार करता है”), ताकि तीन blocks को केवल “कैसे” दिखाना पड़े।
- **linters मदद कर सकते हैं।** कुछ lint नियम बिना assertions वाले tests, या hooks में assertions को चिह्नित करते हैं; वे पैटर्न के सबसे आम टूटने को पकड़ते हैं।
- **भिन्न होने वाले इनपुट एक table में होते हैं।** जब कई tests एक act साझा करते हैं और केवल डेटा में भिन्न होते हैं, तो एक [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/) संरचना रखता है और प्रतियाँ हटाता है।

## ज्ञात उपयोग

- बिल वेक (Bill Wake) ने 2001 में अपनी XP123 site पर “3A” layout का वर्णन किया, और यह Extreme Programming समुदाय में फैल गया।
- माइक्रोसॉफ़्ट की .NET unit testing सर्वोत्तम प्रथाएँ स्पष्ट रूप से Arrange, Act, Assert layout की सिफ़ारिश करती हैं।
- व्लादिमीर खोरिकोव की *Unit Testing Principles, Practices, and Patterns* पूरे में AAA को मानक test संरचना के रूप में उपयोग करती है और इसके रूपांतरों पर चर्चा करती है।
- कई IDE test templates और code generators डिफ़ॉल्ट रूप से `// Arrange`, `// Act`, `// Assert` टिप्पणियाँ उत्सर्जित करते हैं।

## संबंधित पैटर्न

- [गिवन-व्हेन-देन](../गिवन-व्हेन-देन/): व्यवहार-चालित परिदृश्यों के लिए व्यावसायिक भाषा में व्यक्त वही तीन-भाग आकार।
- [चार-चरणीय टेस्ट](../चार-चरणीय-टेस्ट/): Meszaros का सूत्रीकरण, जो सत्यापन के बाद एक स्पष्ट teardown चरण जोड़ता है।
- [कस्टम असर्शन](../कस्टम-असर्शन/): assert block को छोटा और इरादा-प्रकट रखता है।
- [टेस्ट डेटा बिल्डर](../टेस्ट-डेटा-बिल्डर/): जब objects जटिल हों तो arrange block को छोटा रखता है।
- [फ़्रेश फ़िक्स्चर](../फ़्रेश-फ़िक्स्चर/): हर test को उसकी अपनी व्यवस्था देता है ताकि tests स्वतंत्र रहें।
- [पैरामीटराइज़्ड टेस्ट](../पैरामीटराइज़्ड-टेस्ट/): कई इनपुट के पार एक arrange-act-assert body फिर से उपयोग करता है।
- [टेस्ट-ड्रिवन डेवलपमेंट](../टेस्ट-ड्रिवन-डेवलपमेंट/): वह अभ्यास जिसमें AAA tests सबसे अधिक लिखे जाते हैं, अक्सर पहले assert।

## संदर्भ और आगे पढ़ने के लिए

- William C. Wake, “3A: Arrange, Act, Assert”, XP123। <https://xp123.com/3a-arrange-act-assert/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007। “Four-Phase Test” देखें। <http://xunitpatterns.com/Four%20Phase%20Test.html>
- Vladimir Khorikov, *Unit Testing Principles, Practices, and Patterns*, Manning, 2020। <https://www.manning.com/books/unit-testing>
- Microsoft, “Best practices for writing unit tests”, .NET दस्तावेज़ीकरण। <https://learn.microsoft.com/en-us/dotnet/core/testing/unit-testing-best-practices>
- Kent Beck, *Test-Driven Development: By Example*, Addison-Wesley, 2002।
- Roy Osherove, *The Art of Unit Testing*, दूसरा संस्करण, Manning, 2013।
- Martin Fowler, “GivenWhenThen”, martinfowler.com, 2013। <https://martinfowler.com/bliki/GivenWhenThen.html>
- Wikipedia, “Unit testing”। <https://en.wikipedia.org/wiki/Unit_testing>
