---
title: असर्शन लाएँ
slug: असर्शन-लाएँ
category: refactorings
kind: refactoring
summary: जब कोड केवल तभी काम करता है जब कोई शर्त सत्य हो, तो उस शर्त को एक assertion में बताएँ ताकि पाठक धारणा देख सकें और उल्लंघन तुरंत विफल हों।
aliases:
  - असर्शन लाएँ
  - Introduce Assertion
tags:
  - refactoring
  - assertions
  - correctness
  - debugging
related:
  - डिज़ाइन-बाय-कॉन्ट्रैक्ट
  - फ़ेल-फ़ास्ट
  - नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें
  - स्पेशल-केस-लाएँ
  - एरर-कोड-को-एक्सेप्शन-से-बदलें
  - टिप्पणियाँ
---
# असर्शन लाएँ

## सारांश

Introduce Assertion एक धारणा लेता है जिस पर कोड का एक टुकड़ा चुपचाप निर्भर करता है, जैसे “यह सूची यहाँ कभी ख़ाली नहीं है” या “छूट दर 0 और 1 के बीच है”, और इसे एक [assertion](https://en.wikipedia.org/wiki/Assertion_(software_development)) के रूप में लिखता है: एक कथन जो throw करता है अगर शर्त कभी असत्य हो। जब program सही है तो assertion कुछ नहीं बदलता। इसका मूल्य इसमें है कि यह पाठक को क्या बताता है और यह कितनी तेज़ी से ग़लत हो चुके एक program को रोकता है। यह Martin Fowler की *Refactoring* के “Simplifying Conditional Logic” अध्याय में और पहले संस्करण में उसी नाम के अंतर्गत दिखता है।

## प्रेरणा

हर ग़ैर-तुच्छ function की धारणाएँ होती हैं जो केवल कहीं और हुई किसी चीज़ के कारण सत्य हैं। allocation function मानता है कि इसके caller ने पहले से कुल stock जाँच लिया। pricing function मानता है कि promotion बनाते समय दर validate की गई थी। scheduler मानता है कि slots आरंभ समय द्वारा sorted हैं। ये तथ्य आमतौर पर अदृश्य हैं: वे मूल लेखक के दिमाग़ में, एक टिप्पणी में, या कहीं भी नहीं रहते। caller को संपादित करने वाला अगला व्यक्ति यह जाने बिना धारणा तोड़ देता है कि यह मौजूद थी, और विफलता तीन modules दूर एक नकारात्मक stock count या माइनस चार डॉलर के एक invoice के रूप में दिखती है।

एक assertion दो काम करता है।

- **यह प्रलेखित करता है।** एक पंक्ति जो `assert(slots are sorted)` पढ़ती है एक टिप्पणी है जिसे compiler और runtime लागू करते हैं। एक टिप्पणी के विपरीत, यह चुपचाप पुरानी नहीं हो सकती, क्योंकि जिस क्षण यह सत्य होना बंद होती है, यह विफल होती है। executable कथन गद्य को क्यों हराते हैं इसके लिए [टिप्पणियाँ](../टिप्पणियाँ/) देखें।
- **यह तेज़ी से विफल होता है।** जब एक धारणा का उल्लंघन होता है, तो program उस बिंदु पर रुकता है जहाँ ख़राब state पहली बार दिखाई देती है, एक संदेश के साथ जो टूटी धारणा का नाम देता है। यह एक अकेली पंक्ति पर लागू [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/) सिद्धांत है, और यह एक लंबे debugging session को एक stack trace में बदलता है।

Fowler सीमा के बारे में स्पष्ट हैं। एक assertion कुछ ऐसा बताता है जो *हमेशा* सत्य होना चाहिए अगर कोड सही है। अगर यह उपयोगकर्ता input, network data, या एक configuration file के कारण असत्य हो सकता है, तो यह एक assertion नहीं है; यह validation है, और इसे वास्तविक error handling की ज़रूरत है। परीक्षण: अगर आपने program में हर assertion हटा दिया, तो एक सही program ठीक वैसे ही व्यवहार करेगा। assertions programmer errors पकड़ते हैं, उपयोगकर्ता errors नहीं।

यह [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/) का रोज़मर्रा का, हल्का रूप भी है। Bertrand Meyer की Eiffel भाषा [preconditions](https://en.wikipedia.org/wiki/Precondition), postconditions, और class invariants को भाषा में बनाती है। TypeScript में आपको वही लाभ मिलता है, एक समय में एक धारणा, एक function के साथ जो throw करता है।

## प्रक्रिया

1. **एक धारणा खोजें।** उन टिप्पणियों को देखें जो कहती हैं “कभी नहीं होना चाहिए”, “हमेशा”, “इस बिंदु पर X set है”, या “caller गारंटी देता है”। non-null assertions (`!`), type casts (`as`), और `default:` branches देखें जो बकवास return करती हैं। हर एक एक धारणा छिपाता है।
2. **पुष्टि करें कि यह वास्तव में हमेशा सत्य है।** callers को trace करें। अगर कोई input path शर्त को असत्य बना सकता है, तो रुकें: आपको validation और error handling की ज़रूरत है, एक assertion की नहीं।
3. **assertion लिखें** उस बिंदु पर जहाँ कोड शर्त पर निर्भर होना शुरू करता है। इसे एक संदेश दें जो domain के शब्दों में कहे कि क्या अपेक्षित था।
4. **जिसे assertion बदलता है उसे हटाएँ।** धारणा का वर्णन करने वाली टिप्पणी हटाएँ और, अगर assertion एक type को संकीर्ण करता है, तो वह cast या `!` जिसे यह अनावश्यक बनाता है।
5. **परीक्षण चलाएँ।** व्यवहार अपरिवर्तित होना चाहिए। अगर एक परीक्षण अब assertion पर विफल होता है, तो आपने एक bug पाया, जो एक अच्छा परिणाम है, लेकिन इसे एक अलग बदलाव के रूप में ठीक करें।

## उदाहरण

**पहले।** एक inventory सर्विस warehouses में order पंक्तियाँ आवंटित करती है। यह तीन चीज़ें मानती है: caller ने पहले से जाँच लिया है कि कुल stock पर्याप्त है, warehouse सूची shipping प्राथमिकता द्वारा sorted है, और मात्राएँ सकारात्मक पूर्णांक हैं। इनमें से कुछ भी एक टिप्पणी को छोड़कर लिखा नहीं गया है।

```typescript
interface WarehouseStock {
  warehouseId: string;
  priority: number; // lower ships first
  available: number;
}

interface Allocation {
  warehouseId: string;
  quantity: number;
}

// Caller has already confirmed enough total stock.
export function allocate(sku: string, quantity: number, stock: WarehouseStock[]): Allocation[] {
  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }
  return allocations;
}
```

जब कोई बाद में एक fast path जोड़ता है जो stock जाँच छोड़ देता है, तो `allocate` बिना शिकायत एक आंशिक allocation return करता है। order की पुष्टि होती है, ग्राहक से शुल्क लिया जाता है, और कमी दिनों बाद warehouse में पाई जाती है।

**बाद में।** पहले, एक छोटा assertion function। TypeScript का `asserts condition` return type, TypeScript 3.7 से उपलब्ध, compiler को बताता है कि call के बाद शर्त सत्य है, इसलिए assertions types को भी संकीर्ण करते हैं।

```typescript
export class AssertionError extends Error {
  override name = "AssertionError";
}

export function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new AssertionError(message);
}
```

अब धारणाएँ कोड बन जाती हैं:

```typescript
export function allocate(sku: string, quantity: number, stock: readonly WarehouseStock[]): Allocation[] {
  assert(Number.isInteger(quantity) && quantity > 0, `allocate(${sku}): quantity must be a positive integer, got ${quantity}`);
  assert(
    stock.every((w, i) => i === 0 || stock[i - 1]!.priority <= w.priority),
    `allocate(${sku}): warehouses must be sorted by priority`,
  );

  const allocations: Allocation[] = [];
  let remaining = quantity;
  for (const w of stock) {
    if (remaining === 0) break;
    const take = Math.min(w.available, remaining);
    if (take > 0) {
      allocations.push({ warehouseId: w.warehouseId, quantity: take });
      remaining -= take;
    }
  }

  assert(remaining === 0, `allocate(${sku}): ${remaining} units unallocated; caller must check total stock first`);
  return allocations;
}
```

टिप्पणी चली गई क्योंकि अंतिम assertion दाँतों के साथ वही बात कहता है। function की अब एक दृश्य precondition और एक postcondition है।

यहाँ एक दूसरे, छोटे मामले में narrowing लाभ है। एक lookup जो “चूक नहीं सकता” पहले एक non-null assertion की ज़रूरत थी:

```typescript
const priceBySku = new Map<string, number>([["MUG-01", 1_250], ["TEA-07", 1_899]]);

function unitPriceCents(sku: string): number {
  const price = priceBySku.get(sku);
  assert(price !== undefined, `no price for ${sku}; catalog and cart are out of sync`);
  return price; // narrowed to number, no "!" needed
}

console.log(allocate("MUG-01", 5, [
  { warehouseId: "east", priority: 1, available: 3 },
  { warehouseId: "west", priority: 2, available: 10 },
])); // [{ warehouseId: "east", quantity: 3 }, { warehouseId: "west", quantity: 2 }]
console.log(unitPriceCents("TEA-07")); // 1899
```

`!` operator compiler से “मुझ पर भरोसा करें” कहता है और runtime पर कुछ नहीं। assertion compiler से वही बात कहता है और runtime पर इसकी जाँच करता है।

### assertions या validation?

इसकी तुलना एक checkout endpoint से करें जो एक web form से एक मात्रा प्राप्त करता है। मात्रा शून्य, नकारात्मक, या `"abc"` हो सकती है क्योंकि उपयोगकर्ता चीज़ें type करते हैं। इसकी जाँच validation है: एक सहायक संदेश के साथ एक 400 response return करें। वहाँ `assert` को call न करें। अगर आप उपयोगकर्ता input के कारण production logs में एक assertion fire होता देखते हैं, तो यह एक संकेत है कि सीमा से इसका validation ग़ायब है, और एक assertion का उपयोग एक ऐसे काम के लिए हो रहा है जिसके लिए यह नहीं बना था।

## कब उपयोग करें

- **जब एक टिप्पणी एक धारणा बताती है।** “यहाँ कभी नल नहीं”, “पहले से सॉर्टेड”, “कॉलर ने जाँचा”: इनमें से हर एक लिखे जाने की प्रतीक्षा में एक असर्शन है।
- **जब आप टाइप चेकर को चुप कराने के लिए एक्सक्लेमेशन या एज़ का उपयोग करने वाले हैं।** एक असर्शन आपको रनटाइम जाँच और एक उपयोगी संदेश के साथ वही नैरोइंग देता है।
- **जब डीबगिंग कारण से दूर पहुँचती रहती है।** मॉड्यूल सीमाओं पर और जटिल गणनाओं के बाद असर्शन दूषित स्टेट को वहाँ पकड़ते हैं जहाँ यह शुरू होती है।
- **जब एक एल्गोरिदम का एक [invariant](https://en.wikipedia.org/wiki/Invariant_(mathematics)#Invariants_in_computer_science) है।** योग जिन्हें संतुलित होना चाहिए, काउंटर जिन्हें ग़ैर-नकारात्मक रहना चाहिए, कलेक्शन जिन्हें सॉर्टेड रहना चाहिए। हर म्यूटेशन के बाद इनवेरिएंट को असर्ट करना विकास और परीक्षण के दौरान बग पकड़ता है।
- **जब आप जोखिम भरे कोड को रीफ़ैक्टर कर रहे हैं।** मध्यवर्ती स्टेट के बारे में अस्थायी असर्शन पुनर्गठन के दौरान आपको एक अतिरिक्त सुरक्षा जाल देते हैं; उन्हें रखें जो कुछ वास्तविक प्रलेखित करते निकलें।

## कब उपयोग न करें

- **किसी भी चीज़ के लिए जो वैध रूप से असत्य हो सकती है।** उपयोगकर्ता input, अन्य सेवाओं से data, file सामग्री, और environment variables को उचित errors के साथ validation की ज़रूरत है, assertions की नहीं।
- **उन शर्तों के लिए जिनकी type सिस्टम पहले से गारंटी देता है।** strict TypeScript में `number` typed एक parameter पर `typeof quantity === "number"` assert करना शोर है, जब तक मान एक untyped सीमा पार न करे।
- **जब जाँच एक hot path पर महँगी है।** हर call पर यह assert करना कि एक 100,000-element array sorted है रैखिक समय लेता है। या तो सस्ते में जाँचें (पहला और अंतिम element), केवल development builds में जाँचें, या गारंटी को एक type में ले जाएँ जैसे एक `SortedSlots` class जिसका constructor एक बार जाँचता है।
- **जब आप सब कुछ assert करने के लिए प्रलोभित हैं।** Fowler इसके विरुद्ध चेतावनी देते हैं। वह assert करें जिस पर कोड वास्तव में निर्भर करता है और जो एक पाठक जानना चाहेगा। तर्क से अधिक assertions वाला एक function अपना उद्देश्य छिपाता है।
- **जब assertion के side effects हैं।** `assert(queue.shift() !== undefined, ...)` state बदलता है। अगर कोई बाद में assertions हटाता या अक्षम करता है, तो व्यवहार बदलता है। assertion शर्तों को शुद्ध रखें।
- **जब आप control flow चलाने के लिए assertion error पकड़ेंगे।** अगर कोड `AssertionError` पकड़ता है और जारी रखता है, तो शर्त एक धारणा नहीं थी। एक सामान्य conditional या एक [Guard Clause](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/) का उपयोग करें।

## कार्यान्वयन संबंधी टिप्पणियाँ

Java (`-ea`), C (`NDEBUG`), या Python (`-O`) के विपरीत, JavaScript में कोई अंतर्निहित switch नहीं है जो production में assertions हटाता है, इसलिए आपके assertions हर जगह चलते हैं। सस्ती जाँचों के लिए यह आमतौर पर वही है जो आप चाहते हैं: एक सटीक संदेश के साथ एक production विफलता चुपचाप दूषण को हराती है। Node.js typed signatures के साथ एक `assert` module (`node:assert`) देता है, और browser bundles के लिए tiny-invariant जैसी छोटी libraries मौजूद हैं। आप जो भी उपयोग करें, सुनिश्चित करें कि error type अलग है, ताकि monitoring “program में एक bug है” को “उपयोगकर्ता ने एक ग़लती की” से अलग बता सके।

## संबंधित पैटर्न

- [डिज़ाइन बाय कॉन्ट्रैक्ट](../डिज़ाइन-बाय-कॉन्ट्रैक्ट/): preconditions, postconditions, और invariants का पूर्ण अनुशासन; Introduce Assertion इसका क्रमिक, एक-पंक्ति रूप है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): इसके पीछे का सिद्धांत; एक असंभव state के पहले संकेत पर रुकें।
- [नेस्टेड कंडीशनल को गार्ड क्लॉज़ से बदलें](../नेस्टेड-कंडीशनल-को-गार्ड-क्लॉज़-से-बदलें/): guard clauses असामान्य लेकिन वैध मामलों को संभालते हैं और जारी रखते या return करते हैं; assertions असंभव मामलों को संभालते हैं और throw करते हैं।
- [एरर कोड को एक्सेप्शन से बदलें](../एरर-कोड-को-एक्सेप्शन-से-बदलें/): अपेक्षित विफलताओं के लिए जिन्हें callers को संभालना चाहिए, programmer errors के बजाय।
- [स्पेशल केस लाएँ](../स्पेशल-केस-लाएँ/): एक विकल्प जब “असंभव” मान एक समझदार डिफ़ॉल्ट के साथ एक वैध मामला निकलता है।
- [टिप्पणियाँ](../टिप्पणियाँ/): एक टिप्पणी के रूप में लिखी गई धारणा आमतौर पर एक assertion के रूप में बेहतर लिखी जाती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 10, “Simplifying Conditional Logic”, Introduce Assertion और इस नियम को कवर करता है कि सही व्यवहार के लिए assertions की कभी ज़रूरत नहीं होनी चाहिए। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Introduce Assertion”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/introduceAssertion.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, दूसरा संस्करण, Prentice Hall, 1997। Design by Contract, assertions, और class invariants का निश्चित विवेचन।
- C. A. R. Hoare, “An Axiomatic Basis for Computer Programming”, *Communications of the ACM* 12(10), 1969। preconditions और postconditions की तार्किक नींव। <https://doi.org/10.1145/363235.363259>
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। “Use Assertions to Prevent the Impossible” और “Crash Early” सुझाव शामिल हैं।
- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। अध्याय 8, “Defensive Programming”, चर्चा करता है कि assertions बनाम error handling का उपयोग कब करें।
- TypeScript 3.7 release notes, “Assertion Functions”। <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Node.js दस्तावेज़ीकरण, “Assert”। <https://nodejs.org/api/assert.html>
- Wikipedia, “Assertion (software development)”। <https://en.wikipedia.org/wiki/Assertion_(software_development)>
