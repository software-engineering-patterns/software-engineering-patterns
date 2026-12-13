---
title: लूप
slug: लूप
category: code-smells
kind: code-smell
summary: एक हाथ से लिखा loop जो एक body में filter, रूपांतरण, और संचय करता है छिपाता है कि कोड क्या गणना करता है; एक collection pipeline आमतौर पर इसे अधिक सीधे कहता है।
aliases:
  - लूप
  - लूप कोड स्मेल
  - Loops
tags:
  - refactoring
  - collections
  - functional-programming
  - readability
related:
  - लूप-को-पाइपलाइन-से-बदलें
  - लूप-विभाजित-करें
  - हायर-ऑर्डर-फ़ंक्शन
  - फ़ोल्ड
  - लंबा-फ़ंक्शन
  - परिवर्तनशील-डेटा
  - इटरेटर
  - फ़ंक्शन-निकालें
---
# लूप

## सारांश

Loops smell एक `for` या `while` loop है जो एक साथ कई काम करता है: कुछ elements को छोड़ना, बाक़ी से कुछ गणना करना, और इसके ऊपर घोषित variables में परिणाम संचित करना। loop काम करता है, लेकिन एक पाठक को यह जानने के लिए कि यह क्या उत्पन्न करता है इसे अपने दिमाग़ में simulate करना पड़ता है। Martin Fowler ने इस smell को *Refactoring* (2018) के दूसरे संस्करण में जोड़ा, तर्क देते हुए कि एक बार एक भाषा में first-class functions हों, filter, map, और reduce जैसे operations की एक [collection pipeline](https://martinfowler.com/articles/collection-pipeline/) आमतौर पर वही इरादा अधिक सीधे बताती है।

## लक्षण

- एक loop body में `continue` guards, गणनाओं, और कई बाहरी variables में `push` या `+=` कथनों का मिश्रण है।
- संचायक variables (`let total = 0`, `const result = []`) loop से पहले घोषित होते हैं और केवल loop समाप्त होने के बाद अर्थपूर्ण होते हैं।
- loop “दक्षता के लिए” एक pass में दो या तीन असंबंधित परिणामों की गणना करता है।
- index अंकगणित (`items[i]`, `i < items.length`) वहाँ दिखता है जहाँ index स्वयं element तक पहुँचने के अलावा किसी चीज़ के लिए कभी उपयोग नहीं होता।
- हाथ से बनाया deduplication, grouping, या searching (`indexOf(x) === -1`, एक मेल खोजने के लिए nested loops) जो standard library पहले से प्रदान करती है।
- loop के ऊपर एक टिप्पणी समझाती है कि यह क्या गणना करता है, क्योंकि कोड नहीं करता।

इनमें से कोई भी अकेले एक समस्या साबित नहीं करता। smell सबसे मज़बूत है जब loop मुख्य कारण है कि एक function लंबा है, और जब आप इसकी हर पंक्ति पढ़े बिना loop के output का नाम नहीं ले सकते।

## यह नुकसानदेह क्यों है

**इरादा यांत्रिकी में दबा है।** एक loop आपको बताता है कि एक collection पर *कैसे* चलना है, एक समय में एक कदम। एक pipeline आपको बताती है कि आप *क्या* चाहते हैं: “बंद items हटाए गए, बाक़ी को reorder पंक्तियों में बदला गया, लागत द्वारा क्रमित।” जब आप `filter(needsReorder).map(toReorderLine)` पढ़ते हैं, हर चरण अपने उद्देश्य का नाम लेता है। जब आप एक 20-पंक्ति loop पढ़ते हैं, आप उन चरणों को हर बार स्वयं फिर से बनाते हैं।

**कई चिंताएँ एक body साझा करती हैं।** एक loop जो एक सूची, एक total, और अलग keys के एक set की गणना करता है तीन गणनाओं को उलझाता है। एक को बदलना दूसरों को तोड़ने का जोखिम है, और उनमें से किसी को भी पहले loop को सुलझाए बिना निकाला या पुन: उपयोग नहीं किया जा सकता। यहीं Loops और [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/) एक दूसरे को मज़बूत करते हैं: loop अक्सर function में सबसे बड़ा block है, और यह [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/) का विरोध करता है क्योंकि इसके सभी टुकड़े साझा variables में लिखते हैं।

**परिवर्तनशील संचायक bugs को आमंत्रित करते हैं।** हर संचायक [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) का एक छोटा टुकड़ा है। off-by-one errors, एक संचय के ऊपर रखा एक `continue` जो अभी भी चलना चाहिए, या जब loop बाद में दूसरे loop में लपेटा जाता है तो एक भूला reset सभी क्लासिक विफलताएँ हैं। pipelines इनमें से अधिकांश variables को एक बार गणना किए मानों से बदलती हैं।

**यह छिपाता है कि आप जो कर रहे हैं उसकी लागत क्या है।** विडंबना से, “दक्षता के लिए एकल pass” loop में अक्सर एक `indexOf` होता है, एक रैखिक चाल को द्विघात काम में बदलते हुए। जब हर चरण एक नामित operation है, यह देखना आसान है कि एक `Set` या `Map` कहाँ होना चाहिए।

## कारण

- **आदत और इतिहास।** कई developers ने उन भाषाओं में programming सीखी जहाँ एक स्पष्ट loop एक collection को संसाधित करने का एकमात्र तरीका था। आदत सीमा से अधिक जीती है।
- **क्रमिक वृद्धि।** loop एक काम के साथ शुरू हुआ। एक नए report field के लिए एक दूसरा संचायक जोड़ा गया, फिर एक नए business नियम के लिए एक filter, और कोई पीछे नहीं हटा।
- **समय से पहले प्रदर्शन चिंता।** “एक loop तीन से तेज़ है” सही लगता है, और सैकड़ों या हज़ारों elements के अधिकांश in-memory collections के लिए यह कोई मापने योग्य अंतर नहीं करता।
- **अपरिचित library functions।** अगर टीम में कोई `flatMap`, `some`, `Object.groupBy`, या `new Set` तक नहीं पहुँचता, तो सब कुछ एक loop बन जाता है।
- **कॉपी-और-पेस्ट templates।** कहीं और से कॉपी किया एक loop अपनी संरचना के साथ आता है, और नया तर्क उसमें ठूँसा जाता है।

## उदाहरण

एक inventory सर्विस एक reorder report बनाती है: अपने reorder बिंदु से नीचे हर सक्रिय stock item एक पंक्ति बन जाता है, report को कुल लागत चाहिए, और purchasing शामिल warehouses की सूची चाहता है।

```typescript
interface StockItem {
  sku: string;
  warehouse: string;
  onHand: number;
  reorderPoint: number;
  unitCostCents: number;
  discontinued: boolean;
}

interface ReorderLine {
  sku: string;
  warehouse: string;
  shortfall: number;
  costCents: number;
}

interface ReorderReport {
  lines: ReorderLine[];
  totalCostCents: number;
  warehouses: string[];
}

function buildReorderReport(items: StockItem[]): ReorderReport {
  const lines: ReorderLine[] = [];
  let totalCostCents = 0;
  const warehouses: string[] = [];

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.discontinued) continue;
    if (item.onHand >= item.reorderPoint) continue;
    const shortfall = item.reorderPoint - item.onHand;
    const costCents = shortfall * item.unitCostCents;
    lines.push({ sku: item.sku, warehouse: item.warehouse, shortfall, costCents });
    totalCostCents += costCents;
    if (warehouses.indexOf(item.warehouse) === -1) {
      warehouses.push(item.warehouse);
    }
  }

  lines.sort((a, b) => b.costCents - a.costCents);
  return { lines, totalCostCents, warehouses };
}
```

यहाँ कुछ भी ग़लत नहीं है, लेकिन loop तीन चीज़ों की गणना करता है, एक index का उपयोग करता है जिसकी इसे कभी ज़रूरत नहीं, और प्रति element एक रैखिक खोज के साथ warehouses को deduplicate करता है। “reordering की ज़रूरत” का नियम जानने के लिए आपको दो `continue` कथन पढ़ने और उन्हें उलटना होगा।

[लूप विभाजित करें](../लूप-विभाजित-करें/) और फिर [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) लागू करना हर परिणाम को अपनी अभिव्यक्ति देता है, और business नियम को एक नाम मिलता है:

```typescript
const needsReorder = (item: StockItem): boolean =>
  !item.discontinued && item.onHand < item.reorderPoint;

const toReorderLine = (item: StockItem): ReorderLine => {
  const shortfall = item.reorderPoint - item.onHand;
  return {
    sku: item.sku,
    warehouse: item.warehouse,
    shortfall,
    costCents: shortfall * item.unitCostCents,
  };
};

function buildReorderReport(items: readonly StockItem[]): ReorderReport {
  const lines = items
    .filter(needsReorder)
    .map(toReorderLine)
    .toSorted((a, b) => b.costCents - a.costCents); // ES2023

  return {
    lines,
    totalCostCents: lines.reduce((sum, line) => sum + line.costCents, 0),
    warehouses: [...new Set(lines.map((line) => line.warehouse))],
  };
}
```

उपयोग दिखाता है कि एक loop अभी भी कहाँ सही उपकरण है। purchase orders जमा करना side effects का एक अनुक्रम है जो एक समय में एक चलना चाहिए, इसलिए `await` के साथ एक `for...of` किसी भी reduce-over-promises चाल से बेहतर पढ़ता है:

```typescript
interface InventoryClient {
  listStock(): Promise<StockItem[]>;
}

interface PurchasingClient {
  submitOrder(warehouse: string, lines: ReorderLine[]): Promise<void>;
}

async function submitReorders(inventory: InventoryClient, purchasing: PurchasingClient): Promise<number> {
  const report = buildReorderReport(await inventory.listStock());
  const byWarehouse = Object.groupBy(report.lines, (line) => line.warehouse); // ES2024

  for (const [warehouse, lines = []] of Object.entries(byWarehouse)) {
    await purchasing.submitOrder(warehouse, lines);
  }
  return report.totalCostCents;
}
```

refactored संस्करण सूची पर एक बार के बजाय कुछ बार चलता है। कुछ हज़ार stock items के लिए वह लागत network calls के बगल में अदृश्य है। अगर profiling कभी अन्यथा दिखाता है, तो आप उस एक स्थान पर चरणों को वापस एक साथ मिला सकते हैं, एक टिप्पणी के साथ जो कहती है क्यों।

## मददगार रीफ़ैक्टरिंग

- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): मुख्य इलाज। loop body के हर भाग को एक चरण में बदलें (guards के लिए filter, गणनाओं के लिए map, संचय के लिए reduce या `new Set` जैसा एक constructor)।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): सामान्य पहला कदम जब एक loop कई परिणामों की गणना करता है। हर परिणाम को अपना loop दें, फिर हर loop को अलग से बदलें।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): predicate और रूपांतरण को नाम दें (`needsReorder`, `toReorderLine`) ताकि pipeline एक वाक्य की तरह पढ़े।
- [एल्गोरिद्म बदलें](../एल्गोरिद्म-बदलें/): हाथ से बनाई searching, grouping, या deduplication को एक library call या एक बेहतर data संरचना से बदलें।
- [स्टेटमेंट खिसकाएँ](../स्टेटमेंट-खिसकाएँ/): संचायक घोषणाओं को उनका उपयोग करने वाले कोड के बगल में ले जाएँ, जो अक्सर प्रकट करता है कि एक loop विभाजित किया जा सकता है।

## कब उपयोग करें

एक स्पष्ट loop सहना एक उचित विकल्प है जब:

- लूप अनुक्रमिक साइड इफ़ेक्ट करता है, विशेष रूप से `await` के साथ, जहाँ क्रम और बैक-प्रेशर मायने रखते हैं। `for...of` `reduce` के अंदर प्रॉमिस को श्रृंखलाबद्ध करने से स्पष्ट है।
- प्रोफ़ाइलिंग एक गर्म पथ दिखाती है जहाँ मध्यवर्ती ऐरे आवंटित करना मायने रखता है, जैसे बड़े बफ़र पार्स करना या तंग संख्यात्मक कोड।
- एल्गोरिदम एक कदम से अगले तक जटिल स्थिति ले जाता है (एक टोकनाइज़र, एक स्टेट मशीन, दो क्रमित सूचियों का विलय), और एक पाइपलाइन को एक टपल संचायक के साथ एक अजीब `reduce` की ज़रूरत होगी।
- आपको आंशिक परिणामों के साथ जल्दी बाहर निकलने की ज़रूरत है और कोई लाइब्रेरी फ़ंक्शन (`find`, `some`, `every`, `findIndex`) फ़िट नहीं होता।
- लूप छोटा है, ठीक एक काम करता है, और पहले से पढ़ने में आसान है।

## कब उपयोग न करें

loop को सहने के बजाय ठीक करें जब:

- loop एक से अधिक परिणाम की गणना करता है, या संचय के बाद कई guard clauses रखता है।
- यह एक function के अंदर बैठता है जिसे आपको बदलने की ज़रूरत है, और loop वह है जो बदलाव को जोखिम भरा बनाता है।
- यह कुछ ऐसा फिर से लागू करता है जो standard library करती है: grouping, deduplication, searching, summing, flattening।
- इसमें पहले ही bugs दिखे हैं, जैसे एक ग़लत संचायक या एक छूटा reset।
- वही loop आकार कई स्थानों पर कॉपी किया गया है, [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) का एक संकेत जिसे एक साझा नामित चरण हटा देगा।

## संबंधित पैटर्न

- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): वह refactoring जो इस smell को हटाती है; यह पृष्ठ यह पहचानने के बारे में है कि इसे कब लागू करना है।
- [लूप विभाजित करें](../लूप-विभाजित-करें/): एक बहु-उद्देश्यीय loop को बदलने से पहले उसकी चिंताओं को अलग करता है।
- [लंबा फ़ंक्शन](../लंबा-फ़ंक्शन/): एक बड़ा loop अक्सर कारण है कि एक function लंबा है; loop ठीक करना function को छोटा करता है।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): loop संचायक परिवर्तनशील स्थिति का एक स्थानीय रूप हैं।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `filter`, `map`, और `reduce` functions को arguments के रूप में लेते हैं, जो pipelines को संभव बनाता है।
- [फ़ोल्ड](../फ़ोल्ड/): `reduce` के पीछे का सामान्य operation; कोई भी संचय loop भेष में एक fold है।
- [इटरेटर](../इटरेटर/): वह pattern जो pipelines और `for...of` को किसी भी collection पर चलने देता है, generators से बने lazy वाले सहित।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018, अध्याय 3, “Bad Smells in Code” (Kent Beck के साथ)। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Loop with Pipeline”, Refactoring catalog। <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, “Split Loop”, Refactoring catalog। <https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler, “Refactoring with Loops and Collection Pipelines”, martinfowler.com, 2015। <https://martinfowler.com/articles/refactoring-pipelines.html>
- Martin Fowler, “Collection Pipeline”, martinfowler.com, 2015। <https://martinfowler.com/articles/collection-pipeline/>
- MDN Web Docs, “Object.groupBy()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/groupBy>
- Wikipedia, “Map (higher-order function)”। <https://en.wikipedia.org/wiki/Map_(higher-order_function)>
- Wikipedia, “Fold (higher-order function)”। <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, “Code smell”। <https://en.wikipedia.org/wiki/Code_smell>
