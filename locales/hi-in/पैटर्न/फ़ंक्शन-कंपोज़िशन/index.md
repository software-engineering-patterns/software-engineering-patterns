---
title: फ़ंक्शन कंपोज़िशन
slug: फ़ंक्शन-कंपोज़िशन
category: functional
kind: pattern
summary: एक फ़ंक्शन के आउटपुट को अगले के इनपुट में डालकर एक नया फ़ंक्शन बनाएँ, ताकि छोटे चरण एक pipeline में संयोजित हों।
aliases:
  - फ़ंक्शन संयोजन
  - फ़ंक्शन कंपोज़िशन
  - कंपोज़
  - पाइप
  - फ़ंक्शन पाइपलाइन
  - Function Composition
  - Compose
  - Pipe
  - Function pipeline
tags:
  - functional-programming
  - pipelines
  - modularity
  - reuse
related:
  - प्योर-फ़ंक्शन
  - हायर-ऑर्डर-फ़ंक्शन
  - पॉइंट-फ़्री-स्टाइल
  - पाइप-और-फ़िल्टर
  - रेलवे-ओरिएंटेड-प्रोग्रामिंग
  - डेकोरेटर
  - लूप-को-पाइपलाइन-से-बदलें
  - मोनॉइड
---
# फ़ंक्शन कंपोज़िशन

## सारांश

फ़ंक्शन संयोजन दो फ़ंक्शनों को एक तीसरे में संयोजित करता है: पहला लागू करें, फिर उसका परिणाम दूसरे को पास करें। उसे दोहराएँ और आपको एक pipeline मिलती है जिसमें हर चरण एक छोटा, अलग से परीक्षण योग्य फ़ंक्शन है और पूरा चरणों को क्रम में सूचीबद्ध करके परिभाषित होता है। TypeScript में आप एक `pipe` या `flow` सहायक से, या nested कॉल लिखकर संयोजित करते हैं, और type checker पुष्टि करता है कि हर चरण का आउटपुट अगले चरण के इनपुट में फ़िट होता है।

## अन्य नाम

कंपोज़ (compose), पाइप (pipe), फ़्लो (flow), फ़ंक्शन पाइपलाइन (function pipeline)। गणितज्ञ `f` और `g` के संयोजन को `g ∘ f` लिखते हैं। libraries दिशा पर भिन्न हैं: `compose(g, f)` दाएँ से बाएँ लागू होता है, जैसे गणित में, जबकि `pipe(f, g)` और `flow(f, g)` बाएँ से दाएँ लागू होते हैं, पढ़ने के क्रम में।

## उद्देश्य

एक जटिल रूपांतरण को सरल रूपांतरणों के एक क्रमबद्ध अनुक्रम के रूप में व्यक्त करें, ताकि हर चरण का स्वतंत्र रूप से नाम रखा, टेस्ट, पुनः उपयोग, और पुनर्क्रमित किया जा सके, और समग्र रूपांतरण एक नज़र में दिखे।

## समस्या

एक थोक व्यवसाय retailers से CSV uploads के रूप में थोक ऑर्डर स्वीकार करता है। हर पंक्ति को parse, trim और सामान्यीकृत (बड़े अक्षरों में SKUs, integers के रूप में मात्राएँ), बुनियादी नियमों के विरुद्ध जाँचा, catalog क़ीमतों से समृद्ध, और ऑर्डर सर्विस द्वारा अपेक्षित आकार में बदला जाना है। पहले version ने इसे एक फ़ंक्शन में किया:

```typescript
function importRow(raw: string): OrderLineInput {
  const cols = raw.split(",");
  const sku = cols[0].trim().toUpperCase();
  const qty = parseInt(cols[1], 10);
  if (!sku || Number.isNaN(qty) || qty <= 0) throw new Error("bad row");
  const price = catalog[sku];
  if (price === undefined) throw new Error("unknown SKU");
  return { sku, quantity: qty, unitPriceCents: price, requestedBy: cols[2]?.trim() ?? "" };
}
```

फिर आवश्यकताएँ बढ़ीं। एक retailer commas के बजाय semicolons भेजता है। दूसरा spaces वाले SKUs भेजता है। 500 से अधिक मात्राओं को एक manual-approval flag चाहिए। वही सामान्यीकरण web form में दर्ज ऑर्डरों के लिए चाहिए, जो CSV parsing चरण छोड़ता है। हर बदलाव एक ऐसे फ़ंक्शन के बीच में जाता है जो पाँच काम करता है, और web form के लिए “सामान्यीकृत करें, फिर मान्य करें, फिर मूल्य दें” का पुनः उपयोग करने का मतलब उससे पंक्तियाँ कॉपी करना है। CSV भी लिखे बिना सामान्यीकरण को टेस्ट करने का कोई तरीक़ा नहीं।

चरण हमेशा अलग विचार थे। कोड के पास बस “यह, फिर यह, फिर यह” कहने का कोई तरीक़ा नहीं था सिवाय उन्हें एक ही body में एक के बाद एक लिखने के।

## संदर्भ और प्रभावी कारक

- **रूपांतरण स्वाभाविक रूप से चरणों में विघटित होते हैं।** parse, सामान्यीकरण, सत्यापन, समृद्धि, और formatting अलग बदलने के कारणों वाली अलग चिंताएँ हैं।
- **चरण अलग संयोजनों में पुनः उपयोग होते हैं।** web form और CSV import अधिकांश चरण साझा करते हैं लेकिन सभी नहीं।
- **पढ़ने का क्रम मायने रखता है।** ऊपर से नीचे पढ़ी pipeline अंदर से बाहर पढ़े nested कॉलों से अनुसरण करने में आसान है।
- **types को मेल खाना होगा।** हर चरण का आउटपुट अगले के लिए एक वैध इनपुट होना चाहिए, और आप चाहते हैं कि compiler इसे जाँचे, एक runtime त्रुटि नहीं।
- **हर चरण एक सरल मान-से-मान फ़ंक्शन नहीं है।** कुछ विफल हो सकते हैं, कुछ asynchronous हैं, और कुछ को कॉन्फ़िगरेशन चाहिए।
- **अति-विघटन नुक़सान करता है।** चतुर नामों वाले बारह एक-पंक्ति फ़ंक्शन छह ईमानदार पंक्तियों से पढ़ने में कठिन हो सकते हैं।

## समाधान

हर चरण को एक इनपुट और एक आउटपुट वाले एक फ़ंक्शन के रूप में लिखें। फिर उन्हें एक संयोजन सहायक के साथ संयोजित करें जो एक नया फ़ंक्शन लौटाता है:

- `compose(g, f)` `(x) => g(f(x))` लौटाता है।
- `pipe(f, g, h)` `(x) => h(g(f(x)))` लौटाता है, चरणों को उस क्रम में सूचीबद्ध करते हुए जिसमें वे चलते हैं।

संयोजन [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) के साथ सबसे अच्छा काम करता है: अगर हर चरण शुद्ध है, तो संयोजित फ़ंक्शन शुद्ध है, और उसका व्यवहार उसके हिस्सों का योग है। यह [associative](https://en.wikipedia.org/wiki/Associative_property) भी है: `pipe(pipe(f, g), h)` `pipe(f, pipe(g, h))` जैसा ही व्यवहार करता है। इसका मतलब है कि आप व्यवहार बदले बिना चरणों को नामित उप-pipelines (`normalize`, `validate`) में समूहित कर सकते हैं, जो संयोजन को केवल syntax नहीं बल्कि एक डिज़ाइन उपकरण बनाता है। एक type से स्वयं तक के फ़ंक्शन, संयोजन के तहत और तटस्थ तत्व के रूप में identity फ़ंक्शन के साथ, एक [मोनॉइड](../मोनॉइड/) बनाते हैं, “संयोजन योग्य, एक तटस्थ तत्व के साथ” का बीजगणितीय नाम।

प्रतिभागी हैं:

- **चरण**: एकल-argument फ़ंक्शन, हर एक एक रूपांतरण करता है।
- **संयोजन ऑपरेटर**: `pipe`, `flow`, या `compose`, एक [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/) जो फ़ंक्शन लेता है और उनका संयोजन लौटाता है।
- **संयोजित फ़ंक्शन**: नया फ़ंक्शन, जिसका आप नाम रखते हैं और किसी भी दूसरे की तरह कॉल करते हैं।
- **Adapters**: छोटे फ़ंक्शन जो आउटपुट को नया आकार देते हैं या अतिरिक्त arguments तय करते हैं (अक्सर [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) या [करीइंग](../करीइंग/) के ज़रिए) ताकि चरण एक साथ फ़िट हों।

संयोजन [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/), architectural पैटर्न, से पैमाने और तंत्र में भिन्न है: Pipes and Filters स्वतंत्र घटकों को, अक्सर प्रक्रियाओं को, streams या कतारों के ज़रिए जोड़ता है, जबकि फ़ंक्शन संयोजन एक प्रक्रिया के अंदर साधारण फ़ंक्शन कॉलों के ज़रिए होता है। विचार वही है; लागत और विफलता मोड बहुत अलग हैं।

## संरचना

```mermaid
flowchart LR
    In["raw CSV line"] --> P[parseCsvLine]
    P --> N[normalize]
    N --> V[validate]
    V --> E["enrichWith(catalog)"]
    E --> Out["Result&lt;OrderLineInput&gt;"]
    subgraph importRow ["importRow = pipe(parseCsvLine, normalize, validate, enrichWith(catalog))"]
        P
        N
        V
        E
    end
```

डेटा चार चरणों से बाएँ से दाएँ बहता है। box संयोजित फ़ंक्शन है: कॉलर एक फ़ंक्शन, `importRow`, देखते हैं, एक कच्ची पंक्ति से एक परिणाम तक। web form एक दूसरी pipeline में `normalize`, `validate`, और `enrichWith(catalog)` का पुनः उपयोग करता है जो CSV के बजाय form fields से शुरू होती है।

## उदाहरण

पहले, एक typed `pipe` सहायक। TypeScript एक signature में “किसी भी संख्या में फ़ंक्शन जिनके types श्रृंखलित होते हैं” व्यक्त नहीं कर सकता, इसलिए libraries overloads उपयोग करती हैं। इस उदाहरण के लिए पाँच चरण पर्याप्त हैं; वास्तविक libraries आगे जाती हैं।

```typescript
export function pipe<A, B>(ab: (a: A) => B): (a: A) => B;
export function pipe<A, B, C>(ab: (a: A) => B, bc: (b: B) => C): (a: A) => C;
export function pipe<A, B, C, D>(ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): (a: A) => D;
export function pipe<A, B, C, D, E>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E,
): (a: A) => E;
export function pipe<A, B, C, D, E, F>(
  ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F,
): (a: A) => F;
export function pipe(...fns: Array<(x: any) => unknown>): (x: unknown) => unknown {
  return (x) => fns.reduce((acc, fn) => fn(acc), x);
}
```

कुछ चरण विफल हो सकते हैं। फेंकने के बजाय, हर चरण एक `Result` लौटाता है, और एक छोटा सहायक `andThen` एक विफल होने योग्य चरण को उठाता है ताकि एक पहले के चरण के विफल होने पर वह काम छोड़ दे। यह [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/) के पीछे का विचार है।

```typescript
type Result<T> = { ok: true; value: T } | { ok: false; error: string };
const ok = <T>(value: T): Result<T> => ({ ok: true, value });
const fail = <T = never>(error: string): Result<T> => ({ ok: false, error });

const andThen =
  <A, B>(step: (a: A) => Result<B>) =>
  (input: Result<A>): Result<B> =>
    input.ok ? step(input.value) : input;

interface RawLine { sku: string; quantity: string; requestedBy: string }
interface NormalizedLine { sku: string; quantity: number; requestedBy: string }
interface OrderLineInput extends NormalizedLine { unitPriceCents: number; needsApproval: boolean }

const parseCsvLine = (line: string): Result<RawLine> => {
  const cols = line.split(/[,;]/).map((c) => c.trim());
  return cols.length < 2 ? fail(`expected at least 2 columns, got ${cols.length}`)
    : ok({ sku: cols[0], quantity: cols[1], requestedBy: cols[2] ?? "" });
};

const normalize = (raw: RawLine): NormalizedLine => ({
  sku: raw.sku.replace(/\s+/g, "").toUpperCase(),
  quantity: Number(raw.quantity),
  requestedBy: raw.requestedBy.trim(),
});

const validate = (line: NormalizedLine): Result<NormalizedLine> =>
  !/^[A-Z0-9-]{3,20}$/.test(line.sku) ? fail(`invalid SKU "${line.sku}"`)
    : !Number.isInteger(line.quantity) || line.quantity <= 0 ? fail(`invalid quantity for ${line.sku}`)
    : ok(line);

const enrichWith =
  (catalog: ReadonlyMap<string, number>) =>
  (line: NormalizedLine): Result<OrderLineInput> => {
    const unitPriceCents = catalog.get(line.sku);
    return unitPriceCents === undefined
      ? fail(`unknown SKU ${line.sku}`)
      : ok({ ...line, unitPriceCents, needsApproval: line.quantity > 500 });
  };

const map =
  <A, B>(fn: (a: A) => B) =>
  (input: Result<A>): Result<B> =>
    input.ok ? ok(fn(input.value)) : input;
```

अब हर pipeline एक परिभाषा है, एक procedure नहीं। CSV import और web form बीच का हिस्सा साझा करते हैं, और compiler हर जोड़ जाँचता है:

```typescript
const catalog = new Map<string, number>([["TEA-OOLONG", 1_250], ["MUG-STONE", 1_800]]);

const checkAndPrice = pipe(validate, andThen(enrichWith(catalog)));

const importCsvLine = pipe(parseCsvLine, map(normalize), andThen(checkAndPrice));

const importFormLine = pipe(normalize, checkAndPrice);

console.log(importCsvLine("tea-oolong; 12; Dana"));
// { ok: true, value: { sku: "TEA-OOLONG", quantity: 12, requestedBy: "Dana", unitPriceCents: 1250, needsApproval: false } }
console.log(importCsvLine("MUG STONE,600"));
// { ok: false, error: "unknown SKU MUGSTONE" }
console.log(importFormLine({ sku: "mug-stone", quantity: "2.5", requestedBy: "Lee" }));
// { ok: false, error: "invalid quantity for MUG-STONE" }
```

अगर आप CSV pipeline में `map(normalize)` भूल जाते हैं, तो `pipe` type-check में विफल होता है, क्योंकि अगला चरण एक `Result<NormalizedLine>` की अपेक्षा करता है और `parseCsvLine` एक `Result<RawLine>` उत्पन्न करता है। दूसरा आउटपुट यह भी दिखाता है कि अलग चरण क्यों मदद करते हैं: “MUG STONE” bug (क्या spaces ग़ायब होने के बजाय hyphens बनने चाहिए?) केवल `normalize` के बारे में एक प्रश्न है, और उसके टेस्ट को न CSV चाहिए न catalog।

## कब उपयोग करें

- एक रूपांतरण स्वाभाविक रूप से चरणों का एक अनुक्रम है: parsing, सामान्यीकरण, सत्यापन, समृद्धि, formatting, serializing।
- वही चरण अलग संयोजनों में कई प्रवाहों में दिखते हैं।
- आप चाहते हैं कि हर चरण एक छोटे [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/) के रूप में परीक्षण योग्य हो और समग्र प्रवाह एक सूची के रूप में पठनीय।
- collections पर डेटा प्रसंस्करण, जहाँ `map`, `filter`, और `reduce` की एक श्रृंखला उलझे accumulators वाले एक लूप को बदलती है ([लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/) देखें)।
- cross-cutting व्यवहार के साथ फ़ंक्शनों को लपेटना: wrapper फ़ंक्शनों पर `pipe` कई [डेकोरेटर](../डेकोरेटर/)-शैली परतों को एक स्पष्ट क्रम में लागू करता है।

## कब उपयोग न करें

- चरण बहुत मध्यवर्ती स्थिति साझा करते हैं। अगर चरण चार को चरण एक, दो, और तीन से आउटपुट चाहिए, तो एक pipeline से एक बढ़ते tuple या object को गुज़ारना स्थानीय चरों वाले एक फ़ंक्शन से भद्दा है।
- प्रवाह मध्यवर्ती परिणामों पर भारी रूप से शाखा करता है। एक pipeline एक रेखा है; एक निर्णय पेड़ `if` statements वाले कोड के रूप में बेहतर लिखा जाता है।
- संयोजन के लिए आकार फ़िट करने के लिए कई adapter फ़ंक्शनों की ज़रूरत होगी। जब adapters चरणों से अधिक हों, तो abstraction आपसे लड़ रहा है।
- टीम शैली से अपरिचित है और pipeline तीन क्रमिक `const` घोषणाओं पर कुछ नहीं जोड़ती, जो भी संयोजन हैं और किसी सहायक की ज़रूरत नहीं।
- point-free श्रृंखलाएँ इतनी संक्षिप्त कि कोई नहीं बता सकता कि चरणों के बीच क्या बहता है। वह रेखा कहाँ है इसके लिए [पॉइंट-फ़्री स्टाइल](../पॉइंट-फ़्री-स्टाइल/) देखें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| हर चरण छोटा, नामित, और अकेले परीक्षण योग्य है | अप्रत्यक्षता: प्रवाह एक सूची में है, तर्क कहीं और |
| pipelines पढ़ने, पुनर्क्रमित करने, और पुनः उपयोग में आसान हैं | type inference generic चरणों के साथ संघर्ष करता है; आपको annotations की ज़रूरत हो सकती है |
| associativity आपको चरणों को स्वतंत्र रूप से नामित उप-pipelines में समूहित करने देती है | debugging कठिन है: चरणों के बीच जाँचने के लिए कोई स्थानीय चर नहीं |
| compiler चरणों के बीच हर connection जाँचता है | त्रुटियों और async चरणों को अतिरिक्त तंत्र (`Result`, async pipe) चाहिए |
| शुद्ध, एकल-उद्देश्य फ़ंक्शनों को प्रोत्साहित करता है | overloaded `pipe` signatures प्रति कॉल चरणों की संख्या सीमित करते हैं |

केंद्रीय तनाव घोषणात्मक स्पष्टता और परिचालन पारदर्शिता के बीच है। एक pipeline आपको बताती है कि किस क्रम में क्या होता है, जो डिज़ाइन समझने और बदलने के लिए उत्कृष्ट है। यह मध्यवर्ती मान छिपाती है, जो असुविधाजनक है जब आप रात 2 बजे debug कर रहे हों। दोनों रखें: अपनी मध्यवर्ती pipelines का नाम रखें ताकि stack trace का कुछ मतलब हो, जब आपको अंदर देखना हो तो एक `tap` चरण जोड़ें (एक फ़ंक्शन जो अपना इनपुट log करता है और उसे अपरिवर्तित लौटाता है), और जब एक प्रवाह में चरणों से अधिक निर्णय हों तो सादे `const` statements पर लौटें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बाएँ-से-दाएँ को प्राथमिकता दें।** `pipe` और `flow` निष्पादन क्रम में पढ़ते हैं, जिसे अधिकांश टीमें गणितीय `compose` से आसान पाती हैं।
- **चरणों को एकल-argument रखें।** संयोजन एक-argument फ़ंक्शनों पर काम करता है। कॉन्फ़िगरेशन को पहले से तय करने के लिए [पार्शियल एप्लिकेशन](../पार्शियल-एप्लिकेशन/) या `enrichWith(catalog)` जैसी एक factory उपयोग करें।
- **async संयोजन।** promises लौटाने वाले चरणों के लिए, एक async pipe लिखें जो हर चरण का await करे, या Effect या fp-ts जैसी एक library उपयोग करें जो प्रभावों को स्पष्ट रूप से मॉडल करती है। एक sync `pipe` में sync और async चरण मिलाना चुपचाप promises आगे पास करता है।
- **त्रुटि संचालन।** या तो exceptions को प्रसारित होने दें (सरल, लेकिन हर चरण फेंक सकता है) या `Result` और `andThen` और `map` जैसे सहायक उपयोग करें ताकि विफलताएँ मान हों। एक pipeline के भीतर दोनों को न मिलाएँ।
- **pipeline ऑपरेटर पर नज़र रखें।** TC39 pipeline ऑपरेटर प्रस्ताव (`|>`) संयोजन को library कोड के बजाय syntax बनाएगा। यह अभी भाषा का हिस्सा नहीं है, इसलिए एक transpiler के बिना इस पर निर्भर न रहें।
- **`tap` के साथ debug करें।** `const tap = <T>(fn: (x: T) => void) => (x: T): T => { fn(x); return x; };` आपको श्रृंखला तोड़े बिना चरणों के बीच log करने देता है।

## ज्ञात उपयोग

- यूनिक्स shell pipelines, जहाँ `|` standard input पढ़ने और standard output लिखने वाले programs को संयोजित करता है, software में सबसे पुराना व्यापक रूप से उपयोग किया जाने वाला संयोजन।
- रैम्डा का `pipe` और `compose`, Lodash का `flow` और `flowRight`, और fp-ts का `pipe` और `flow`।
- रिडक्स की `compose` उपयोगिता, store enhancers और middleware संयोजित करने के लिए उपयोग की जाती है।
- हैस्केल का `.` ऑपरेटर और F# के `>>` और `|>` ऑपरेटर, जो संयोजन को रोज़मर्रा के syntax का हिस्सा बनाते हैं।
- आरएक्सजेएस का `pipe` method, जो observable streams पर operators संयोजित करता है।

## संबंधित पैटर्न

- [प्योर फ़ंक्शन](../प्योर-फ़ंक्शन/): संयोजन सबसे सुरक्षित और सबसे पूर्वानुमेय है जब हर चरण शुद्ध हो।
- [हायर-ऑर्डर फ़ंक्शन](../हायर-ऑर्डर-फ़ंक्शन/): `pipe` और `compose` उच्च-क्रम फ़ंक्शन हैं।
- [पॉइंट-फ़्री स्टाइल](../पॉइंट-फ़्री-स्टाइल/): फ़ंक्शनों को उनके arguments का नाम लिए बिना पूरी तरह संयोजनों के रूप में परिभाषित करना।
- [पाइप और फ़िल्टर](../पाइप-और-फ़िल्टर/): architectural समकक्ष, streams के ज़रिए स्वतंत्र घटकों को संयोजित करना।
- [रेलवे-ओरिएंटेड प्रोग्रामिंग](../रेलवे-ओरिएंटेड-प्रोग्रामिंग/): त्रुटियों को शेष चरणों के चारों ओर route करके विफल हो सकने वाले चरणों को संयोजित करना।
- [डेकोरेटर](../डेकोरेटर/): wrappers संयोजित करना decorators को ढेर करने का फ़ंक्शनल तरीक़ा है।
- [लूप को पाइपलाइन से बदलें](../लूप-को-पाइपलाइन-से-बदलें/): वह refactoring जो loops को संयोजित collection ऑपरेशनों में बदलती है।
- [मोनॉइड](../मोनॉइड/): वह बीजगणित जो समझाता है कि संयोजित चरणों को समूहित करना व्यवहार क्यों नहीं बदलता।

## संदर्भ और आगे पढ़ने के लिए

- Wikipedia, “Function composition (computer science)”। <https://en.wikipedia.org/wiki/Function_composition_(computer_science)>
- Wikipedia, “Function composition” (गणितीय ऑपरेशन)। <https://en.wikipedia.org/wiki/Function_composition>
- John Hughes, “Why Functional Programming Matters”, *The Computer Journal* 32(2), 1989। <https://doi.org/10.1093/comjnl/32.2.98>
- Brian Lonsdorf, *Professor Frisby's Mostly Adequate Guide to Functional Programming*, अध्याय 5, “Coding by Composing”। <https://github.com/MostlyAdequate/mostly-adequate-guide>
- Scott Wlaschin, “Function composition”, F# for Fun and Profit। <https://fsharpforfunandprofit.com/posts/function-composition/>
- Scott Wlaschin, *Domain Modeling Made Functional*, Pragmatic Bookshelf, 2018। typed चरणों को संयोजित करके एक पूरा ऑर्डर-लेने वाला workflow बनाती है। <https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Martin Fowler, “Replace Loop with Pipeline”, Refactoring catalog। <https://refactoring.com/catalog/replaceLoopWithPipeline.html>
- TC39, “Pipe Operator (|>) for JavaScript” प्रस्ताव। <https://github.com/tc39/proposal-pipeline-operator>
- Kyle Simpson, *Functional-Light JavaScript*, 2017, अध्याय 4, “Composing Functions”। <https://github.com/getify/Functional-Light-JS>
