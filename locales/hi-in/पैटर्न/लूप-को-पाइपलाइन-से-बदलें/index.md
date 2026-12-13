---
title: लूप को पाइपलाइन से बदलें
slug: लूप-को-पाइपलाइन-से-बदलें
category: refactorings
kind: refactoring
summary: एक collection को filter, transform, और accumulate करने वाले loop को filter, map, और reduce जैसे collection operations की एक श्रृंखला के रूप में फिर से लिखें।
aliases:
  - लूप को पाइपलाइन से बदलें
  - लूप को कलेक्शन पाइपलाइन से बदलें
  - Replace Loop with Pipeline
  - Replace Loop with Collection Pipeline
tags:
  - refactoring
  - loops
  - functional-programming
  - collections
related:
  - लूप-विभाजित-करें
  - लूप
  - हायर-ऑर्डर-फ़ंक्शन
  - प्योर-फ़ंक्शन
  - फ़ंक्शन-निकालें
  - लेज़ी-इवैल्यूएशन
  - पाइप-और-फ़िल्टर
  - परिवर्तनशील-डेटा
---
# लूप को पाइपलाइन से बदलें

## सारांश

Replace Loop with Pipeline एक collection पर एक imperative loop को operations की एक श्रृंखला में बदलता है, जिनमें से हर एक एक collection लेता है और एक नया return करता है: elements हटाने के लिए `filter`, उन्हें बदलने के लिए `map`, उन्हें फैलाने के लिए `flatMap`, उन्हें एक अकेले मान में मोड़ने के लिए `reduce`। Martin Fowler ऐसी श्रृंखला को एक collection pipeline कहते हैं। pipeline ऊपर से नीचे data के साथ क्या होता है इसके वर्णन के रूप में पढ़ती है, इसके बजाय कि एक index इसके ज़रिए कैसे चलता है। TypeScript में, भाषा में निर्मित array methods और [higher-order functions](https://en.wikipedia.org/wiki/Higher-order_function) इस refactoring को सस्ता और मुहावरेदार बनाते हैं।

## प्रेरणा

loops collections को process करने का सबसे पुराना तरीका हैं, और वे लचीले हैं: body के अंदर कुछ भी हो सकता है। वह लचीलापन ही समस्या है। एक loop को समझने के लिए, आप पूरी body पढ़ते हैं, हर उस variable को track करते हैं जिसे यह छूता है, और पता लगाते हैं कि कौन सा `continue` किन elements को छोड़ता है। loop “कैसे” कहता है; आपको “क्या” का पुनर्निर्माण करना पड़ता है।

एक pipeline “क्या” को सतह पर रखती है। तुलना करें “हर order के लिए, अगर यह रद्द है तो इसे छोड़ें, अगर यह सीमा से कम है तो इसे छोड़ें, अन्यथा इसकी customer id को एक सूची में push करें” की `orders.filter(isActive).filter(isLarge).map(o => o.customerId)` से। हर चरण का एक काम है, इसका नाम कहता है कि वह काम क्या है, और data एक दिशा में बहता है। Fowler का दूसरा संस्करण इसी कारण से [लूप](../लूप/) को एक code smell के रूप में सूचीबद्ध करता है: first-class functions वाली एक भाषा में, एक सादा loop अक्सर वह कहने का एक छूटा अवसर है जो आपका मतलब है।

पढ़ने से परे व्यावहारिक लाभ हैं:

- **कम परिवर्तनशील variables।** एक loop को आमतौर पर `let` के साथ घोषित एक accumulator या एक array की ज़रूरत होती है जिसमें यह push करता है। एक pipeline अपना परिणाम एक expression के रूप में उत्पन्न करती है, इसलिए परिणाम एक `const` हो सकता है। यह [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/) के अंतर्गत वर्णित bugs का एक स्रोत हटाता है।
- **compose करने योग्य चरण।** हर predicate या transformation एक छोटा function है जिसे आप नाम दे सकते हैं, परीक्षण कर सकते हैं, और पुन: उपयोग कर सकते हैं। `isLowOnStock` का उपयोग reorder job और dashboard दोनों कर सकते हैं।
- **आसान बदलाव।** एक चरण जोड़ना, जैसे “बंद items को भी बाहर करें”, body में दबे एक और `if` के बजाय एक-पंक्ति का सम्मिलन है।
- **type inference।** TypeScript हर चरण के ज़रिए element type का पालन करता है, और `filter` को पास किए गए type-guard predicates उनके बाद के चरणों के लिए element type को संकीर्ण करते हैं।

Fowler ने अपने 2015 के लेख “Refactoring with Loops and Collection Pipelines” में इसकी खोज की, इससे पहले कि यह *Refactoring* के दूसरे संस्करण में एक नामित refactoring बनी। विचार दोनों से पुराना है: Unix shell [pipelines](https://en.wikipedia.org/wiki/Pipeline_(software)), Smalltalk का collection protocol, और Lisp के sequence functions सभी गणना को मानों की एक धारा पर रूपांतरणों की एक श्रृंखला के रूप में व्यक्त करते हैं।

इसे [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/) के साथ भ्रमित न करें, जो स्वतंत्र processing components को, अक्सर processes के पार, उनके बीच queues या streams के साथ जोड़ने के लिए एक architectural pattern है। Replace Loop with Pipeline एक in-memory collection पर एक अकेले function के अंदर काम करता है।

## प्रक्रिया

1. **सुनिश्चित करें कि loop एक काम करता है।** अगर यह कई परिणाम संचित करता है, तो पहले [लूप विभाजित करें](../लूप-विभाजित-करें/) लागू करें। एक pipeline एक गणना व्यक्त करती है।
2. **pipeline के input के लिए एक variable बनाएँ।** आमतौर पर यह वह collection है जिस पर loop iterate करता है। अगर loop कुछ और iterate करता है, जैसे indexes की एक range या एक string की पंक्तियाँ, तो एक expression से शुरू करें जो एक array उत्पन्न करता है (`text.split("\n")`, `Array.from({ length: n }, (_, i) => i)`)।
3. **loop body के हर भाग को एक pipeline चरण में ले जाएँ, ऊपर से शुरू करते हुए।** `continue` वाला एक guard उलटी शर्त के साथ एक `filter` बन जाता है। एक नए मान की गणना एक `map` बन जाती है। एक nested loop जो प्रति element कई मान उत्पन्न करता है एक `flatMap` बन जाता है। हर चरण के बाद परीक्षण चलाएँ।
4. **संचय बदलें।** `result.push(x)` ग़ायब हो जाता है एक बार `map` मान उत्पन्न करता है। एक चलता योग एक `reduce` बन जाता है, या `some`, `every`, `find`, या `length` जैसा एक समर्पित operation जब एक फ़िट हो।
5. **pipeline को परिणाम variable में assign करें और loop हटाएँ।** परिणाम को `const` बनाएँ।
6. **उन चरणों को निकालें और नाम दें जो स्पष्ट नहीं हैं।** एक या दो पंक्तियों से लंबा एक lambda एक नामित function बनना चाहिए। परीक्षण चलाएँ।

## उदाहरण

एक warehouse सर्विस एक reorder सूची बनाती है: एक दिए गए warehouse पर SKUs (stock keeping units) जो अपने reorder point से नीचे गिर गए हैं, बंद products को अनदेखा करते हुए, order करने की मात्रा के साथ, तात्कालिकता द्वारा sorted। यहाँ loop संस्करण है:

```typescript
interface StockRecord {
  sku: string;
  warehouseId: string;
  onHand: number;
  reorderPoint: number;
  targetLevel: number;
  discontinued: boolean;
  supplierIds: string[];
}

interface ReorderLine {
  sku: string;
  quantity: number;
  coverage: number; // fraction of the reorder point still on hand
  supplierId: string;
}

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  const result: ReorderLine[] = [];
  for (let i = 0; i < stock.length; i++) {
    const record = stock[i];
    if (record.warehouseId !== warehouseId) continue;
    if (record.discontinued) continue;
    if (record.onHand >= record.reorderPoint) continue;
    if (record.supplierIds.length === 0) continue;
    result.push({
      sku: record.sku,
      quantity: record.targetLevel - record.onHand,
      coverage: record.onHand / record.reorderPoint,
      supplierId: record.supplierIds[0],
    });
  }
  result.sort((a, b) => a.coverage - b.coverage);
  return result;
}
```

`tsconfig.json` में `noUncheckedIndexedAccess` सक्षम होने के साथ, `stock[i]` और `record.supplierIds[0]` का type भी `... | undefined` होगा, जो indexing के बजाय iteration को पसंद करने का एक और छोटा कारण है।

loop एक काम करता है, इसलिए विभाजित करने के लिए कुछ नहीं है। इसे चरण दर चरण बदलें।

**चरण 1: pipeline शुरू करें और पहला guard बदलें।** warehouse भिन्न होने पर `continue` मेल खाने पर `filter` बन जाता है।

```typescript
const candidates = stock.filter((r) => r.warehouseId === warehouseId);
for (const record of candidates) {
  // remaining guards and push unchanged
}
```

**चरण 2: शेष guards बदलें।** हर `continue` एक और `filter` बन जाता है। हर एक के बाद परीक्षण चलाएँ।

**चरण 3: `push` को एक `map` से बदलें, और sort।** `map` द्वारा उत्पन्न array नया है, इसलिए इसे sort करना caller के data को प्रभावित नहीं करता। एक ES2023 `lib` setting के साथ, `toSorted` इसे स्पष्ट बनाता है।

domain नियम ले जाने वाले predicates को नाम देने के बाद, परिणाम है:

```typescript
const isAt = (warehouseId: string) => (r: StockRecord) => r.warehouseId === warehouseId;
const isActive = (r: StockRecord) => !r.discontinued;
const isBelowReorderPoint = (r: StockRecord) => r.onHand < r.reorderPoint;

type SourcedStock = StockRecord & { supplierIds: [string, ...string[]] };
const hasSupplier = (r: StockRecord): r is SourcedStock => r.supplierIds.length > 0;

const toReorderLine = (r: SourcedStock): ReorderLine => ({
  sku: r.sku,
  quantity: r.targetLevel - r.onHand,
  coverage: r.onHand / r.reorderPoint,
  supplierId: r.supplierIds[0],
});

export function buildReorderList(stock: readonly StockRecord[], warehouseId: string): ReorderLine[] {
  return stock
    .filter(isAt(warehouseId))
    .filter(isActive)
    .filter(isBelowReorderPoint)
    .filter(hasSupplier)
    .map(toReorderLine)
    .toSorted((a, b) => a.coverage - b.coverage);
}

// Usage
const lines = buildReorderList(
  [
    { sku: "TEA-07", warehouseId: "BER-1", onHand: 4, reorderPoint: 20, targetLevel: 60, discontinued: false, supplierIds: ["SUP-3"] },
    { sku: "MUG-02", warehouseId: "BER-1", onHand: 15, reorderPoint: 25, targetLevel: 80, discontinued: false, supplierIds: ["SUP-1"] },
    { sku: "OLD-99", warehouseId: "BER-1", onHand: 0, reorderPoint: 10, targetLevel: 10, discontinued: true, supplierIds: ["SUP-1"] },
  ],
  "BER-1",
);
console.log(lines.map((l) => `${l.sku}: ${l.quantity}`)); // ["TEA-07: 56", "MUG-02: 65"]
```

function body अब business नियम उस क्रम में बताती है जिसमें एक व्यक्ति इसे समझाएगा। दो विवरण इंगित करने लायक हैं। `hasSupplier` एक type guard है, इसलिए उस चरण के बाद TypeScript जानता है कि हर record का कम से कम एक supplier है, और `toReorderLine` `noUncheckedIndexedAccess` चालू होने पर भी `supplierIds[0]` को एक `string` के रूप में पढ़ सकता है। और हर predicate एक [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) है, इसलिए नियम “reorder point से नीचे” का एक अकेले object literal के साथ परीक्षण किया जा सकता है।

चार अलग `filter` calls हर एक एक मध्यवर्ती array बनाती हैं। कुछ हज़ार stock records के लिए वह लागत नगण्य है। अगर यह एक hot path में लाखों पंक्तियों पर चलता, तो आप predicates को एक `filter` में मिला सकते थे, या ECMAScript 2025 में मानकीकृत iterator helpers (`stock.values().filter(...).map(...)`) का उपयोग कर सकते थे, जो मध्यवर्ती arrays के बिना elements को एक-एक करके lazily process करते हैं। किसी के लिए भी हाथ बढ़ाने से पहले मापें।

## कब उपयोग करें

- **जब एक लूप एक कलेक्शन को फ़िल्टर, रूपांतरित, या संचित करता है, और बॉडी ज़्यादातर गार्ड और पुश है।** यह क्लासिक आकार है, और यह लगभग पंक्ति दर पंक्ति बदलता है।
- **जब एक लूप का परिणाम एक परिवर्तनशील एक्युमुलेटर में बनाया जाता है।** इसे एक एक्सप्रेशन में बदलना परिणाम को कॉन्स्ट होने देता है और क्रम बग्स की एक श्रेणी हटाता है।
- **जब वही फ़िल्टरिंग या मैपिंग तर्क कई लूप में दिखता है।** प्रेडिकेट को एक बार नाम दें और हर पाइपलाइन में इसका उपयोग करें।
- **जब एक लूप को बदलना कठिन है क्योंकि बॉडी में नई शर्तें ढेर होती रहती हैं।** एक पाइपलाइन हर शर्त को एक अलग, सम्मिलित करने योग्य चरण बनाती है।
- **जब आप चाहते हैं कि टाइप नैरोइंग गणना के ज़रिए बहे।** फ़िल्टर में टाइप-गार्ड प्रेडिकेट हर बाद के चरण के लिए एलिमेंट टाइप को संकीर्ण करते हैं।
- **स्प्लिट लूप के बाद।** एक बार हर लूप एक मान की गणना करता है, उनमें से अधिकांश एक- या दो-चरण पाइपलाइन बन जाते हैं।

## कब उपयोग न करें

- **जब loop को जटिल state के साथ जल्दी निकास की ज़रूरत है।** एक शर्त पूरी करने वाला पहला element खोजना आसान है (`find`, `some`)। जब एक चलता योग एक सीमा पार करता है, या जब दो शर्तें iterations के पार परस्पर क्रिया करती हैं, तब रुकना एक pipeline के रूप में अजीब है और अक्सर एक loop के रूप में स्पष्ट है।
- **जब हर iteration क्रमिक async काम करता है।** `for (const x of xs) await process(x)` एक-एक करके चलता है। `xs.map(async ...)` सब कुछ एक साथ शुरू करता है, और एक async callback के साथ `forEach` बिल्कुल प्रतीक्षा नहीं करता। एक loop क्रमिक awaits व्यक्त करने का ईमानदार तरीका है; नियंत्रित concurrency के लिए एक समर्पित helper का उपयोग करें, एक नंगी pipeline का नहीं।
- **जब reduce loop से पढ़ने में कठिन होगा।** एक जटिल accumulator object और callback के अंदर कई branches वाला एक `reduce` भेष में एक loop है। loop रखें, या गणना को और विभाजित करें।
- **जब profiling दिखाता है कि मध्यवर्ती arrays मायने रखते हैं।** बहुत बड़े arrays पर तंग paths में, एक अकेला loop मापने योग्य रूप से तेज़ हो सकता है और कम allocate कर सकता है। loop रखें, इसे अच्छा नाम दें, और माप की ओर इशारा करती एक टिप्पणी छोड़ें।
- **जब body मुख्य रूप से side effects के लिए मौजूद है।** हर ग्राहक को एक email भेजना एक loop है, एक pipeline नहीं। प्रभावों के लिए `map` का उपयोग करना और परिणाम को त्यागना पाठकों को भ्रमित करता है। प्रभावी iteration को `for...of` के रूप में रखें, आदर्श रूप से एक pipeline द्वारा यह चुनने के बाद कि किन elements पर कार्य करना है।
- **जब आपकी टीम pipelines को धाराप्रवाह नहीं पढ़ती।** यह शायद ही कभी एक स्थायी कारण है, क्योंकि array methods मानक JavaScript हैं, लेकिन चतुर point-free चरणों की एक लंबी श्रृंखला उन पाठकों को खो सकती है जो एक loop का पालन करेंगे। घने inline lambdas पर नामित predicates को पसंद करें।

## उलटी रीफ़ैक्टरिंग

Fowler कोई उलटा नाम नहीं देते, हालाँकि आप हमेशा एक pipeline को एक loop से बदल सकते हैं। ऊपर सूचीबद्ध कारणों से ऐसा करें: मापा गया प्रदर्शन, जटिल जल्दी निकास, या क्रमिक async काम। जब आप करते हैं, तो predicates को नामित functions के रूप में रखें और उन्हें loop body से call करें।

## संबंधित पैटर्न

- [लूप विभाजित करें](../लूप-विभाजित-करें/): सामान्य पहला कदम, ताकि हर loop आपके इसे बदलने से पहले एक अकेले परिणाम की गणना करे।
- [लूप](../लूप/): वह code smell जिसे यह refactoring संबोधित करती है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): वह भाषा feature जिस पर pipeline चरण बने हैं।
- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): pipeline चरण सबसे अच्छा काम करते हैं जब predicates और transforms के कोई side effects नहीं होते।
- [फ़ंक्शन निकालें](../फ़ंक्शन-निकालें/): ग़ैर-तुच्छ चरणों को नाम दें ताकि pipeline एक वाक्य के रूप में पढ़े।
- [लेज़ी इवैल्यूएशन](../लेज़ी-इवैल्यूएशन/): iterator-आधारित pipelines मध्यवर्ती arrays बनाने के बजाय माँग पर elements process करती हैं।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): components और processes के स्तर पर उसी आकार वाला architectural pattern।
- [परिवर्तनशील डेटा](../परिवर्तनशील-डेटा/): pipelines उन परिवर्तनशील accumulators को हटाती हैं जिनकी loops को आमतौर पर ज़रूरत होती है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। अध्याय 8, “Moving Features”, Replace Loop with Pipeline का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, “Replace Loop with Pipeline”, Refactoring catalog, refactoring.com। <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- Martin Fowler, “Collection Pipeline”, martinfowler.com, 2015। collection pipeline को परिभाषित करता है और भाषाओं में इसका सर्वेक्षण करता है। <https://martinfowler.com/articles/collection-pipeline/>
- Martin Fowler, “Refactoring with Loops and Collection Pipelines”, martinfowler.com, 2015। loops से pipelines में हल किए गए रूपांतरणों की एक श्रृंखला। <https://martinfowler.com/articles/refactoring-pipelines.html>
- MDN Web Docs, “Array”। `filter`, `map`, `flatMap`, `reduce`, `toSorted`, और संबंधित methods के लिए संदर्भ। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array>
- MDN Web Docs, “Iterator”। lazy pipelines की अनुमति देने वाले iterator helper methods के लिए संदर्भ। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Iterator>
- Harold Abelson और Gerald Jay Sussman, Julie Sussman के साथ, *Structure and Interpretation of Computer Programs*, दूसरा संस्करण, MIT Press, 1996। खंड 2.2.3 sequences को पारंपरिक interfaces के रूप में प्रस्तुत करता है, collection pipelines के पीछे का विचार।
- Wikipedia, “Pipeline (software)”। <https://en.wikipedia.org/wiki/Pipeline_(software)>
