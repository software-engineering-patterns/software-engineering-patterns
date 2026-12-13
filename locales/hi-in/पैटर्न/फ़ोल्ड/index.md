---
title: फ़ोल्ड
slug: फ़ोल्ड
category: functional
kind: pattern
summary: एक recursive डेटा संरचना को प्रति मामला एक फ़ंक्शन देकर और एक generic traversal को टुकड़ों को संयोजित करने देकर एक अकेले परिणाम में समेटें।
aliases:
  - फ़ोल्ड
  - रिड्यूस
  - संचय
  - समुच्चय
  - इंजेक्ट
  - कैटामॉर्फ़िज़्म
  - Fold
  - Reduce
  - Accumulate
  - Aggregate
  - Inject
  - Catamorphism
tags:
  - recursion
  - higher-order-functions
  - collections
  - data-processing
related:
  - रिड्यूसर
  - मोनॉइड
  - हायर-ऑर्डर-फ़ंक्शन
  - विज़िटर
  - बीजगणितीय-डेटा-टाइप
  - mapreduce
  - लूप-को-पाइपलाइन-से-बदलें
  - ट्रैम्पोलिन
---
# फ़ोल्ड

## सारांश

एक fold एक डेटा संरचना पर चलता है और उसके तत्वों को एक परिणाम में संयोजित करता है, हर प्रकार के तत्व के लिए आपके दिए एक फ़ंक्शन और रिक्त मामले के लिए एक प्रारंभिक मान का उपयोग करते हुए। `Array.prototype.reduce` वह fold है जिससे हर कोई मिला है, लेकिन विचार किसी भी recursive संरचना पर लागू होता है: पेड़, expression syntax, इवेंट logs। एक बार आप एक संरचना के लिए एक fold लिख लें, तो उस पर अधिकांश लूप एक हाथ से लिखे traversal के बजाय संयोजन फ़ंक्शनों का एक चुनाव बन जाते हैं।

## अन्य नाम

रिड्यूस (reduce; JavaScript, Python, Java streams), संचय (accumulate; C++ `std::accumulate`), समुच्चय (aggregate; C# LINQ), इंजेक्ट (inject; Ruby, Smalltalk), `foldLeft` और `foldRight` (Scala, Haskell के `foldl` और `foldr`)। किसी भी [algebraic data type](https://en.wikipedia.org/wiki/Algebraic_data_type) पर सामान्य रूप को शोध साहित्य में एक [catamorphism](https://en.wikipedia.org/wiki/Catamorphism) कहा जाता है।

## उद्देश्य

एक recursive संरचना पर traversal कैसे होता है उसे इससे अलग करें कि traversal के दौरान क्या गणना होती है, ताकि traversal एक बार लिखा जाए और संरचना पर हर गणना संयोजन फ़ंक्शनों के एक छोटे समूह के रूप में व्यक्त हो।

## समस्या

एक inventory सर्विस उत्पादों को एक श्रेणी पेड़ में संग्रहीत करती है: “Kitchen” में “Cookware” और “Small Appliances” हैं, “Cookware” में “Pans” और “Pots” हैं, और उत्पाद हर स्तर से लटकते हैं। व्यवसाय उस पेड़ के बारे में नए प्रश्न पूछता रहता है। “Kitchen” के अंतर्गत कुल stock मूल्य क्या है? किन श्रेणियों में किसी भी गहराई पर कोई उत्पाद नहीं? पेड़ कितना गहरा है, ताकि menu renderer अपना layout नियोजित कर सके? पेड़ को एक nested navigation menu के रूप में render करें। प्रति शीर्ष-स्तर श्रेणी कम-stock उत्पाद गिनें।

हर प्रश्न का उत्तर उसके अपने recursive फ़ंक्शन से दिया गया। हर एक चलना फिर से लागू करता है: बच्चों में recurse करें, पत्ती मामला संभालें, परिणाम संयोजित करें। उनमें से दो भूल गए कि एक श्रेणी में उत्पाद और बच्चे दोनों हो सकते हैं। एक फ़ंक्शन के बाहर घोषित एक साझा counter को संशोधित करता है, इसलिए उसे दो बार चलाना एक ग़लत उत्तर देता है। जब टीम ने एक दूसरे array में संग्रहीत “featured” उपश्रेणियाँ जोड़ीं, तो पाँच फ़ंक्शनों को वही सुधार चाहिए था और केवल तीन को मिला।

सपाट सूचियों के साथ भी यही होता है। एक बैंक खाते का शेष, कुल शुल्क, और overdraft गिनती हर एक उसी ledger प्रविष्टियों पर एक अलग `for` लूप से गणना की जाती है, हर एक अपने परिवर्तनशील संचायकों के साथ, हर एक प्रविष्टि types के थोड़े अलग प्रबंधन के साथ।

traversal हर बार वही है। केवल संयोजन चरण भिन्न होता है। फिर भी कोड दोनों को एक साथ मिलाता है, इसलिए हर नया प्रश्न traversal दोहराता है और संरचना में हर बदलाव हर प्रश्न को छूता है।

## संदर्भ और प्रभावी कारक

- **recursive संरचनाएँ सामान्य हैं।** सूचियाँ, पेड़, nested JSON, syntax trees, और संगठन चार्ट सभी आकार साझा करते हैं “एक node या तो रिक्त है या एक मान और छोटे nodes”।
- **प्रश्न संरचनाओं से तेज़ बढ़ते हैं।** आप एक पेड़ पर नई गणनाएँ पेड़ का आकार बदलने से कहीं अधिक बार जोड़ते हैं।
- **हाथ से लिखा recursion त्रुटि-प्रवण है।** एक मामला भूलना, रिक्त संरचना को ग़लत संभालना, या परिवर्तनशील स्थिति लीक करना सामान्य bugs हैं।
- **पाठक इरादा चाहते हैं, यांत्रिकी नहीं।** “stock मूल्य का योग करें” वैसा ही पढ़ना चाहिए, index variables के एक ढेर की तरह नहीं।
- **प्रदर्शन और stack गहराई मायने रखती है।** गहरी संरचनाएँ एक भोले recursive traversal के [call stack](https://en.wikipedia.org/wiki/Call_stack) को overflow कर सकती हैं, और कुछ भाषाएँ एक fold दिशा को दूसरी से कहीं सस्ता बनाती हैं।
- **समानांतरता को बीजगणितीय संरचना चाहिए।** एक fold को workers में बाँटना केवल तब सुरक्षित है जब संयोजन चरण साहचर्य हो।

## समाधान

प्रति डेटा संरचना एक generic फ़ंक्शन लिखें जो जानता है कि उस पर traversal कैसे करना है। यह संरचना के हर मामले के लिए, एक फ़ंक्शन लेता है जो वर्णन करता है कि उस मामले के साथ क्या करना है, उसके बच्चों के पहले से folded परिणाम दिए जाने पर। एक सूची के लिए, मामले “रिक्त” (एक प्रारंभिक मान) और “तत्व और शेष” (एक संयोजन फ़ंक्शन) हैं। एक पेड़ के लिए, मामला “अपने बच्चों के परिणामों के साथ node” है।

इसे देखने का एक सहायक तरीक़ा: एक fold डेटा में हर constructor को एक फ़ंक्शन से बदलता है। `cons(1, cons(2, cons(3, empty)))` के रूप में बनी एक सूची को `(+)` और `0` के साथ fold करने पर `1 + (2 + (3 + 0))` बनती है। ग्राहम हटन का 1999 का tutorial दिखाता है कि यह विचार कितनी दूर पहुँचता है: `sum`, `length`, `map`, `filter`, `reverse`, और कई और सभी folds हैं, और fold का सार्वभौमिक गुण उनके बारे में तथ्य साबित करने का एक तरीक़ा देता है।

प्रतिभागी हैं:

- **संरचना**: recursive डेटा, जैसे एक array, एक सूची, या एक श्रेणी पेड़।
- **Fold फ़ंक्शन**: generic traversal, जैसे `reduce` या `foldCategory`। यह प्रति संरचना एक बार लिखा जाता है।
- **बीजगणित**: प्रति-मामला फ़ंक्शन (और प्रारंभिक मान) जो एक गणना का वर्णन करते हैं। अलग बीजगणित उसी fold से अलग उत्तर देते हैं।
- **परिणाम**: उत्पन्न अकेला मान, जो एक संख्या, एक string, एक नई संरचना, या एक साथ कई सारांशों का एक record हो सकता है।

सूचियों के साथ दो folds आते हैं। एक बायाँ fold (`reduce`) पहले तत्व से आगे एक संचायक के साथ संयोजित करता है, और स्वाभाविक रूप से एक लूप में फ़िट होता है। एक दायाँ fold (`reduceRight`, Haskell का `foldr`) अंत से संयोजित करता है, सूची की संरचना से मेल खाता है, और आलसी भाषाओं में जल्दी रुक सकता है या अनंत सूचियों पर काम कर सकता है।

## संरचना

```mermaid
flowchart TB
    subgraph Data[Category tree]
        K[Kitchen] --> C[Cookware]
        K --> A[Small Appliances]
        C --> P[Pans]
        C --> T[Pots]
    end
    Data --> F["foldCategory(tree, algebra)"]
    Alg1["algebra: stock value"] --> F
    Alg2["algebra: max depth"] --> F
    Alg3["algebra: render menu"] --> F
    F --> R["one result per algebra"]
```

fold पहले पत्तियों पर जाता है, बीजगणित के साथ उनके परिणामों की गणना करता है, फिर उन परिणामों को हर parent को सौंपता है, जो उन्हें अपने डेटा के साथ संयोजित करता है, जब तक root अंतिम उत्तर उत्पन्न न करे। fold कभी नहीं बदलता; एक अलग प्रश्न पूछने के लिए आप बीजगणित बदलते हैं।

## उदाहरण

एक सपाट ledger से शुरू करें। एक बायाँ fold एक अकेले pass में कई सारांशों की गणना करता है, step फ़ंक्शन के बाहर कोई परिवर्तनशील स्थिति के बिना:

```typescript
type LedgerEntry =
  | { kind: "deposit"; amountCents: number; at: string }
  | { kind: "withdrawal"; amountCents: number; at: string }
  | { kind: "fee"; amountCents: number; reason: string; at: string };

interface AccountSummary {
  balanceCents: number;
  feesCents: number;
  overdrafts: number;
}

const emptySummary: AccountSummary = { balanceCents: 0, feesCents: 0, overdrafts: 0 };

function applyEntry(acc: AccountSummary, entry: LedgerEntry): AccountSummary {
  switch (entry.kind) {
    case "deposit":
      return { ...acc, balanceCents: acc.balanceCents + entry.amountCents };
    case "withdrawal": {
      const balanceCents = acc.balanceCents - entry.amountCents;
      const wentNegative = acc.balanceCents >= 0 && balanceCents < 0;
      return { ...acc, balanceCents, overdrafts: acc.overdrafts + (wentNegative ? 1 : 0) };
    }
    case "fee":
      return { ...acc, balanceCents: acc.balanceCents - entry.amountCents, feesCents: acc.feesCents + entry.amountCents };
  }
}

const ledger: LedgerEntry[] = [
  { kind: "deposit", amountCents: 50_000, at: "2026-03-01" },
  { kind: "withdrawal", amountCents: 62_000, at: "2026-03-04" },
  { kind: "fee", amountCents: 3_500, reason: "overdraft", at: "2026-03-04" },
  { kind: "deposit", amountCents: 20_000, at: "2026-03-10" },
];

const summary = ledger.reduce(applyEntry, emptySummary);
// { balanceCents: 4500, feesCents: 3500, overdrafts: 1 }
```

क्योंकि `applyEntry` एक शुद्ध step फ़ंक्शन है, यह [इवेंट सोर्सिंग](../इवेंट-सोर्सिंग/) के लिए इवेंट handler के रूप में भी काम करता है: एक aggregate की वर्तमान स्थिति उसके इवेंट्स पर एक fold है।

अब पेड़। `foldCategory` एक बार लिखा जाता है। यह पहले बच्चों के परिणामों की गणना करता है और उन्हें, node के साथ, बीजगणित को देता है:

```typescript
interface Product { sku: string; name: string; unitCostCents: number; onHand: number; reorderLevel: number }

interface Category {
  name: string;
  products: readonly Product[];
  children: readonly Category[];
}

function foldCategory<R>(category: Category, algebra: (node: Category, childResults: R[]) => R): R {
  return algebra(category, category.children.map((child) => foldCategory(child, algebra)));
}

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);

// Each question is now just an algebra.
const stockValueCents = (tree: Category) =>
  foldCategory<number>(tree, (node, kids) =>
    sum(node.products.map((p) => p.unitCostCents * p.onHand)) + sum(kids));

const depth = (tree: Category) =>
  foldCategory<number>(tree, (_node, kids) => 1 + Math.max(0, ...kids));

const emptyCategories = (tree: Category) =>
  foldCategory<{ hasProducts: boolean; empty: string[] }>(tree, (node, kids) => {
    const hasProducts = node.products.length > 0 || kids.some((k) => k.hasProducts);
    const empty = kids.flatMap((k) => k.empty);
    return { hasProducts, empty: hasProducts ? empty : [...empty, node.name] };
  }).empty;

const renderMenu = (tree: Category) =>
  foldCategory<string>(tree, (node, kids) =>
    kids.length === 0 ? `<li>${node.name}</li>` : `<li>${node.name}<ul>${kids.join("")}</ul></li>`);

const kitchen: Category = {
  name: "Kitchen",
  products: [],
  children: [
    {
      name: "Cookware",
      products: [{ sku: "PAN-28", name: "Skillet 28 cm", unitCostCents: 2_400, onHand: 40, reorderLevel: 10 }],
      children: [
        { name: "Pans", products: [], children: [] },
        { name: "Pots", products: [{ sku: "POT-5L", name: "Stockpot 5 L", unitCostCents: 3_100, onHand: 4, reorderLevel: 8 }], children: [] },
      ],
    },
    { name: "Small Appliances", products: [], children: [] },
  ],
};

console.log(stockValueCents(kitchen)); // 108400
console.log(depth(kitchen));           // 3
console.log(emptyCategories(kitchen)); // ["Pans", "Small Appliances"]
console.log(renderMenu(kitchen));
```

समस्या से “featured उपश्रेणियाँ” array जोड़ना अब `foldCategory` में एक-पंक्ति बदलाव है, और हर बीजगणित इसे स्वचालित रूप से उठा लेता है।

## कब उपयोग करें

- आप एक सूची, पेड़, या दूसरी recursive संरचना पर सारांशों (योग, गिनतियाँ, अधिकतम, rendered आउटपुट) की गणना करते हैं।
- कई गणनाएँ एक ही संरचना पर चलती हैं, और आप चाहते हैं कि चलना एक बार लिखा और टेस्ट किया जाए।
- आप परिवर्तनशील संचायकों वाले लूप्स के बजाय शुद्ध, टेस्ट योग्य step फ़ंक्शन चाहते हैं।
- आप इवेंट्स या commands के एक अनुक्रम से स्थिति फिर से बनाते हैं, जैसे event sourcing या एक Redux-शैली [रिड्यूसर](../रिड्यूसर/) में।
- संयोजन ऑपरेशन एक identity के साथ साहचर्य है, इसलिए fold को threads या machines में बाँटा जा सकता है।

## कब उपयोग न करें

- एक जल्दी `break` के साथ एक सरल `for...of` लूप स्पष्ट है। `reduce` हमेशा हर तत्व पर जाता है; अगर आपको पहले मेल पर रुकना है, तो `find`, `some`, या एक लूप उपयोग करें।
- step फ़ंक्शन एक फैला हुआ block होगा जो कई असंबंधित fields अपडेट करता है। कई नामित ऑपरेशन (`filter`, `map`, `sum`) या एक सादा लूप अक्सर एक घने `reduce` से बेहतर पढ़ते हैं।
- आप हर चरण पर संचायक को spread करके एक बड़ा array या object बना रहे हैं (`[...acc, x]`)। वह द्विघाती है; `map`, `flatMap`, या एक ऐसे फ़ंक्शन के अंदर एक परिवर्तनशील स्थानीय संचायक उपयोग करें जो बाहर से शुद्ध रहता है।
- संरचना बहुत गहरी है और आपकी भाषा में tail-call उन्मूलन नहीं। एक भोला recursive पेड़ fold stack overflow कर सकता है; एक स्पष्ट stack या एक [ट्रैम्पोलिन](../ट्रैम्पोलिन/) उपयोग करें।
- traversal को वास्तव में अब तक के परिणामों के आधार पर अपना क्रम बदलना या उप-पेड़ छोड़ने हैं। एक हाथ से लिखा traversal या एक zipper एक मरोड़े बीजगणित से अधिक ईमानदार हो सकता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| traversal प्रति संरचना एक बार लिखा और टेस्ट किया जाता है | घने `reduce` कॉल एक समतुल्य लूप से पढ़ने में कठिन हो सकते हैं |
| हर गणना एक छोटा, शुद्ध, पुनः उपयोग योग्य बीजगणित है | अतिरिक्त मशीनरी के बिना एक सख़्त fold में कोई जल्दी निकास नहीं |
| संरचना में बदलाव एक जगह किए जाते हैं | भोले recursive folds गहरे डेटा पर stack overflow कर सकते हैं |
| समीकरणीय तर्क और प्रमाणों (सार्वभौमिक गुण) का समर्थन करता है | बायाँ बनाम दायाँ folds भाषाओं में प्रदर्शन और आलस्य में भिन्न होते हैं |
| साहचर्य बीजगणित स्वाभाविक रूप से समानांतर होते हैं | एक pass में कई परिणाम संयोजित करने के लिए एक tuple या record संचायक चाहिए |

केंद्रीय तनाव अमूर्तन और प्रत्यक्षता के बीच है। एक fold recursion के एक पैटर्न का नाम रखता है, इसलिए जो पाठक इसे जानते हैं वे एक नज़र में इरादा देखते हैं, और संरचना का traversal तर्क एक जगह रहता है। जो पाठक इसे नहीं जानते वे एक लंबी पंक्ति के अंत में एक दो-argument callback और एक प्रारंभिक मान के साथ एक अपारदर्शी `reduce` देखते हैं। folds वहाँ उपयोग करें जहाँ step फ़ंक्शन छोटा और नामित है, बीजगणित को एक type annotation दें, और विशिष्ट folds (`sum`, `some`, `groupBy`) पसंद करें जब मानक library में पहले से एक हो।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **हमेशा एक प्रारंभिक मान पास करें।** JavaScript में, एक के बिना `[].reduce(fn)` एक `TypeError` फेंकता है, और मिश्रित types के साथ यह चुपचाप पहले तत्व को संचायक के रूप में उपयोग करता है।
- **step फ़ंक्शन को नाम दें।** `ledger.reduce(applyEntry, emptySummary)` एक वाक्य की तरह पढ़ता है। एक या दो पंक्तियों से लंबे inline arrow फ़ंक्शन इरादा छिपाते हैं।
- **बायाँ या दायाँ।** JavaScript जैसी सख़्त भाषाओं में, बायाँ fold पसंद करें। Haskell में, `foldl` अमूल्यांकित thunks जमा करता है; सख़्त संचय के लिए `foldl'` और आलसी, short-circuiting काम के लिए `foldr` उपयोग करें, जैसा विषय पर HaskellWiki पृष्ठ समझाता है।
- **समानांतर folds को एक [मोनॉइड](../मोनॉइड/) चाहिए।** अगर step साहचर्य है और उसकी एक identity है, तो आप chunks को स्वतंत्र रूप से fold कर सकते हैं और उन्हें संयोजित कर सकते हैं, जो [MapReduce](../mapreduce/) और समानांतर streams काम करने का तरीक़ा है।
- **ज़रूरत होने पर पेड़ folds को stack-सुरक्षित बनाएँ।** दसियों हज़ार स्तरों वाले पेड़ों के लिए, fold को एक स्पष्ट stack के साथ फिर से लिखें, या एक trampoline उपयोग करें।
- **बीजगणितों को अकेले टेस्ट करें।** क्योंकि हर बीजगणित एक node और उसके बच्चों के परिणामों का एक फ़ंक्शन है, आप पूरा पेड़ बनाए बिना इसे हाथ से बने इनपुट पर टेस्ट कर सकते हैं।

## ज्ञात उपयोग

- जावास्क्रिप्ट का `Array.prototype.reduce` और `reduceRight`।
- हैस्केल की `Foldable` type class, `foldr`, `foldl'`, और `foldMap` के साथ।
- जावा का `Stream.reduce`, C# का LINQ `Aggregate`, Rust का `Iterator::fold`, Scala का `foldLeft` और `foldRight`, और Python का `functools.reduce`।
- रिडक्स reducers वर्तमान स्थिति पर actions fold करके अगली application स्थिति की गणना करते हैं।
- इवेंट-सोर्स्ड सिस्टम संग्रहीत इवेंट्स को एक apply फ़ंक्शन के ज़रिए fold करके aggregate स्थिति फिर से बनाते हैं।
- कंपाइलर कई विश्लेषण (मुक्त variables, constant folding, type checking) एक syntax tree पर folds के रूप में लागू करते हैं।

## संबंधित पैटर्न

- [रिड्यूसर](../रिड्यूसर/): एक fold का step फ़ंक्शन, actions की एक stream को एक बार में एक संसाधित करने के लिए अकेले उपयोग किया गया; एक fold एक reducer को पूरे collection पर लागू करता है।
- [मोनॉइड](../मोनॉइड/): एक identity के साथ एक साहचर्य ऑपरेशन, जो एक fold को बाँटने और समानांतर करने के लिए सुरक्षित बनाता है।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): fold आदर्श उच्च-क्रम फ़ंक्शन है, step तर्क को एक argument के रूप में लेता हुआ।
- [विज़िटर](../विज़िटर/): एक संरचना पर ऑपरेशन परिभाषित करने का object-oriented तरीक़ा; एक fold एक visitor है जिसके methods स्थिति संशोधित करने के बजाय मान लौटाते हैं।
- [बीजगणितीय डेटा टाइप](../बीजगणितीय-डेटा-टाइप/): हर algebraic data type का एक fold है जो हर constructor को एक फ़ंक्शन से बदलता है।
- [MapReduce](../mapreduce/): एक वितरित fold, एक map चरण और एक साहचर्य reduce चरण के साथ।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): वह refactoring जो अक्सर संचायक लूप्स को folds और संबंधित collection ऑपरेशनों में बदलती है।
- [ट्रैम्पोलिन](../ट्रैम्पोलिन/): गहरे recursive folds को stack overflow होने से रोकता है।

## संदर्भ और आगे पढ़ने के लिए

- Graham Hutton, “A tutorial on the universality and expressiveness of fold”, *Journal of Functional Programming*, 9(4), 1999। <https://doi.org/10.1017/S0956796899003500>
- Erik Meijer, Maarten Fokkinga, और Ross Paterson, “Functional Programming with Bananas, Lenses, Envelopes and Barbed Wire”, *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1991। वह शोध-पत्र जिसने प्रोग्रामिंग में catamorphisms को लोकप्रिय बनाया।
- Richard Bird, *Introduction to Functional Programming using Haskell*, दूसरा संस्करण, Prentice Hall, 1998।
- Wikipedia, “Fold (higher-order function)”। <https://en.wikipedia.org/wiki/Fold_(higher-order_function)>
- Wikipedia, “Catamorphism”। <https://en.wikipedia.org/wiki/Catamorphism>
- MDN Web Docs, “Array.prototype.reduce()”। <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/reduce>
- HaskellWiki, “Foldr Foldl Foldl'”। <https://wiki.haskell.org/Foldr_Foldl_Foldl%27>
- Python दस्तावेज़ीकरण, “functools.reduce”। <https://docs.python.org/3/library/functools.html#functools.reduce>
