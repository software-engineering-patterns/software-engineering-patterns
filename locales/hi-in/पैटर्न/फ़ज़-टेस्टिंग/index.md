---
title: फ़ज़ टेस्टिंग
slug: फ़ज़-टेस्टिंग
category: testing
kind: pattern
summary: एक प्रोग्राम को स्वचालित रूप से उत्पन्न, विकृत, या अप्रत्याशित इनपुट की बड़ी मात्रा खिलाएँ और crashes, hangs, और टूटे अपरिवर्तनीय नियमों पर नज़र रखें।
aliases:
  - फ़ज़ टेस्टिंग
  - फ़ज़िंग
  - फ़ज़
  - Fuzz Testing
  - Fuzzing
  - Fuzz
tags:
  - robustness
  - security
  - input-handling
  - automation
related:
  - प्रॉपर्टी-आधारित-टेस्टिंग
  - म्यूटेशन-टेस्टिंग
  - इनपुट-वैलिडेशन
  - पार्स-करें-वैलिडेट-नहीं
  - केऑस-इंजीनियरिंग
  - टेस्ट-पिरामिड
  - सैंडबॉक्स
---
# फ़ज़ टेस्टिंग

## सारांश

fuzz testing एक प्रोग्राम पर उत्पन्न इनपुट की विशाल संख्या फेंकता है, उनमें से अधिकांश अजीब या टूटे, और किसी भी ऐसे इनपुट को चिह्नित करता है जो इसे crash, hang, memory समाप्त, या एक बताए अपरिवर्तनीय नियम का उल्लंघन कराता है। आधुनिक fuzzers उदाहरण इनपुट के एक corpus को mutate करते हैं और नए कोड तक पहुँचने वाले mutations रखने के लिए code-coverage प्रतिक्रिया उपयोग करते हैं, इसलिए वे गहरे पथों की खोज करते हैं जिनके लिए कोई मनुष्य test लिखने का नहीं सोचेगा।

## अन्य नाम

फ़ज़िंग (Fuzzing), या बस फ़ज़ (fuzz)। Coverage-guided fuzzing और grey-box fuzzing प्रमुख आधुनिक रूपांतर के नाम हैं।

## उद्देश्य

उन इनपुट को खोजें जिनके लिए आपका कोड कभी डिज़ाइन नहीं किया गया, इससे पहले कि एक हमलावर, एक दूषित file, या एक अभागा ग्राहक करे, और हर एक को एक दोहराने योग्य regression test में बदलें।

## समस्या

आपका warehouse सिस्टम दर्जनों आपूर्तिकर्ताओं से CSV files के रूप में purchase orders import करता है। parser का एक ठोस unit test suite है: सुगठित पंक्तियाँ, एक अनुपस्थित field, एक ऋणात्मक मात्रा, बहुत अधिक दशमलव वाला एक मूल्य। हर मामला पास होता है। फिर एक आपूर्तिकर्ता का export उपकरण एक मात्रा column में `1e21` लिखता है, और importer इसे एक integer के रूप में स्वीकार करता है और एक sextillion इकाइयाँ आरक्षित करने की कोशिश करता है। एक सप्ताह बाद एक दूसरी file में मूल्य column में `N/A` है, और parser इकाई मूल्य के रूप में `NaN` संग्रहीत करता है, जो इसे छूने वाले हर invoice योग को दूषित करता है।

हर bug पीछे मुड़कर देखने में स्पष्ट और पहले अदृश्य था। उदाहरण-आधारित tests केवल उन मामलों को जाँचते हैं जिनकी उनके लेखक ने कल्पना की, और लेखक ने उन इनपुट की कल्पना की जिन्हें संभालने के लिए कोड लिखा गया। strings का क्षेत्र विशाल है, और ख़तरनाक वाले (अजीब encodings, चरम संख्याएँ, embedded separators, control characters, बहुत लंबे fields) वहाँ रहते हैं जहाँ आप नहीं देख रहे।

अविश्वसनीय डेटा parse करने वाले कोड के लिए, दाँव ऊँचे हैं। memory-असुरक्षित भाषाओं में ये वे इनपुट हैं जो [buffer overflows](https://en.wikipedia.org/wiki/Buffer_overflow) और दूरस्थ कोड execution बन जाते हैं; managed भाषाओं में वे denial of service, डेटा दूषण, और [regular expression denial of service](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service) बन जाते हैं।

## संदर्भ और प्रभावी कारक

- **इनपुट क्षेत्र विशाल हैं।** आप उनकी गणना नहीं कर सकते, और कौन से इनपुट मायने रखते हैं इसके बारे में आपका अंतर्ज्ञान इससे पक्षपाती है कि आपने कोड कैसे लिखा।
- **यादृच्छिक इनपुट अधिकतर जल्दी अस्वीकृत होता है।** शुद्ध शोर शायद ही कभी पहली syntax जाँच से आगे जाता है, इसलिए भोली fuzzing केवल सामने का दरवाज़ा परखती है।
- **अक्सर कोई सटीक अपेक्षित output नहीं।** एक यादृच्छिक इनपुट के लिए आप शायद ही कभी सही उत्तर जानते हैं, इसलिए आपको सस्ते [test oracles](https://en.wikipedia.org/wiki/Test_oracle) चाहिए: “crash नहीं होता”, “hang नहीं होता”, “round-trip होता है”, “एक संदर्भ कार्यान्वयन से मेल खाता है”।
- **machine समय सस्ता है; मानव समय नहीं।** एक fuzzer प्रति घंटा लाखों executions बिना निगरानी चला सकता है।
- **खोजें कार्रवाई योग्य होनी चाहिए।** एक 40 KB विफल इनपुट debug करना कठिन है; एक न्यूनतम 6-byte वाला आसान है।
- **निरंतर integration (CI) बजट सीमित हैं।** प्रभावी fuzzing घंटों या दिनों तक चलती है, जो एक pull-request जाँच में फिट नहीं होती।

## समाधान

एक छोटा *fuzz target* लिखें: एक फ़ंक्शन जो मनमाने bytes या एक string लेता है, उन्हें परीक्षण के तहत कोड को पास करता है, और केवल तब विफल होता है जब कुछ वास्तव में ग़लत होता है। फिर एक fuzzing engine को इसे लाखों बार बुलाने दें।

प्रतिभागी हैं:

- **Fuzz target (harness)**: कच्चे इनपुट को परीक्षण के तहत कोड के अनुकूल बनाता है और अपरिवर्तनीय नियमों पर assert करता है। इसे तेज़, नियतात्मक, और कॉलों के बीच बने रहने वाले दुष्प्रभावों से मुक्त होना चाहिए।
- **Seed corpus**: यथार्थवादी उदाहरण इनपुट (वैध files, दर्ज अनुरोध) का एक समूह जो fuzzer को parser के सामने के दरवाज़े से आगे एक बढ़त देता है।
- **Mutation engine या generator**: bits पलटकर, “दिलचस्प” मान डालकर, corpus प्रविष्टियों को जोड़कर, या, grammar-आधारित fuzzers में, स्वरूप के एक grammar से उत्पन्न करके नए इनपुट उत्पन्न करता है।
- **Feedback**: coverage instrumentation जो engine को बताता है कि क्या एक इनपुट नए कोड तक पहुँचा। जो पहुँचते हैं वे corpus में जोड़े जाते हैं। यही आधुनिक fuzzers को प्रभावी बनाता है।
- **Oracle**: क्या एक विफलता के रूप में गिना जाता है। crashes और न पकड़े exceptions आधार-रेखा हैं। [AddressSanitizer](https://en.wikipedia.org/wiki/AddressSanitizer) जैसे sanitizers चुप memory त्रुटियों को crashes में बदलते हैं; आपके अपने assertions तर्क त्रुटियों को crashes में बदलते हैं।
- **Minimizer और crash store**: हर विफल इनपुट को एक छोटे reproducer तक सिकोड़ते हैं और इसे सहेजते हैं, ताकि यह एक स्थायी regression test बन सके।

यह तकनीक University of Wisconsin में Barton Miller द्वारा पढ़ाई गई 1988 की एक स्नातक कक्षा से आती है, 1990 में Miller, Lars Fredriksen, और Bryan So द्वारा प्रकाशित। उन्होंने मानक UNIX utilities में यादृच्छिक characters pipe किए और उनमें से मोटे तौर पर एक चौथाई से एक तिहाई को crash या hang किया। coverage मार्गदर्शन, Michał Zalewski के American Fuzzy Lop (AFL) और LLVM के libFuzzer द्वारा लोकप्रिय, ने इसे एक मुख्यधारा engineering अभ्यास में बदल दिया।

## संरचना

```mermaid
flowchart LR
    Seeds[Seed corpus] --> Corpus[(Corpus)]
    Corpus --> Pick[Pick an input]
    Pick --> Mutate[Mutate]
    Mutate --> Target[Fuzz target]
    Target -->|new coverage| Corpus
    Target -->|crash, hang, or invariant broken| Minimize[Minimize]
    Minimize --> Crashes[(Crash store)]
    Crashes --> Regression[Regression tests]
```

engine बार-बार corpus से एक इनपुट चुनता है, इसे mutate करता है, और target चलाता है। अगर run ऐसे कोड तक पहुँचता है जहाँ कोई पहले का इनपुट नहीं पहुँचा, तो नया इनपुट corpus में शामिल होता है और आगे के mutation के लिए एक सीढ़ी बन जाता है। अगर run विफल होता है, तो engine इनपुट को सबसे छोटे संस्करण तक सिकोड़ता है जो फिर भी विफल हो और इसे संग्रहीत करता है। developers bug ठीक करते हैं और reproducer को एक सामान्य unit test के रूप में commit करते हैं, ताकि वही bug वापस न आ सके।

## उदाहरण

यहाँ समस्या कथन का order-line parser है, इसके bugs के साथ।

```typescript
// src/order-import.ts
export class OrderImportError extends Error {
  constructor(message: string, readonly line: string) {
    super(message);
    this.name = "OrderImportError";
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export function parseOrderLine(line: string): OrderLine {
  const fields = line.split(",").map((field) => field.trim());
  if (fields.length !== 3) throw new OrderImportError("expected 3 fields", line);

  const [sku, rawQuantity, rawPrice] = fields as [string, string, string];
  if (!SKU_PATTERN.test(sku)) throw new OrderImportError("invalid SKU", line);

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new OrderImportError("invalid quantity", line);
  }

  const unitPriceCents = Math.round(Number(rawPrice) * 100);
  return { sku, quantity, unitPriceCents };
}

export function formatOrderLine(order: OrderLine): string {
  return `${order.sku},${order.quantity},${(order.unitPriceCents / 100).toFixed(2)}`;
}
```

oracle बताता है कि क्या हमेशा सत्य होना चाहिए। इसे कभी एक विशिष्ट इनपुट का सही उत्तर जानने की ज़रूरत नहीं: `OrderImportError` के साथ अस्वीकार करना हमेशा स्वीकार्य है, कोई दूसरा exception एक bug है, और कोई भी स्वीकृत पंक्ति अपरिवर्तनीय नियमों को संतुष्ट करनी चाहिए और एक format-और-फिर-parse round trip से बचनी चाहिए।

```typescript
// fuzz/order-line.oracle.ts
import { isDeepStrictEqual } from "node:util";
import {
  formatOrderLine,
  OrderImportError,
  parseOrderLine,
  type OrderLine,
} from "../src/order-import.js";

export function checkOrderLine(line: string): string | null {
  let parsed: OrderLine;
  try {
    parsed = parseOrderLine(line);
  } catch (error) {
    return error instanceof OrderImportError ? null : `unexpected ${String(error)}`;
  }
  if (!Number.isSafeInteger(parsed.quantity) || parsed.quantity < 1) {
    return `quantity out of range: ${parsed.quantity}`;
  }
  if (!Number.isSafeInteger(parsed.unitPriceCents) || parsed.unitPriceCents < 0) {
    return `price out of range: ${parsed.unitPriceCents}`;
  }
  const reparsed = parseOrderLine(formatOrderLine(parsed));
  return isDeepStrictEqual(reparsed, parsed) ? null : "round trip changed the order line";
}
```

वास्तविक काम के लिए एक coverage-guided engine सही उपकरण है, लेकिन एक छोटा mutation fuzzer चलते हिस्से दिखाता है। यह एक seeded [pseudorandom number generator](https://en.wikipedia.org/wiki/Pseudorandom_number_generator) उपयोग करता है ताकि हर run दोहराने योग्य हो, character-स्तरीय संपादनों और “दिलचस्प” tokens के मिश्रण से seeds को mutate करता है, और जो भी पाता है उसे न्यूनतम करता है।

```typescript
// fuzz/run-order-line-fuzz.ts
import { checkOrderLine } from "./order-line.oracle.js";

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const INTERESTING = [
  "", " ", ",", "-1", "0", "1e21", "NaN", "N/A", "0x1F", "Infinity",
  "9".repeat(400), String.fromCharCode(0),
];
const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

function mutate(input: string, rng: Rng): string {
  const at = Math.floor(rng() * (input.length + 1));
  switch (Math.floor(rng() * 4)) {
    case 0: // delete a character
      return input.slice(0, at) + input.slice(at + 1);
    case 1: // insert a random ASCII character
      return input.slice(0, at) + String.fromCharCode(Math.floor(rng() * 128)) + input.slice(at);
    case 2: { // replace one field with an interesting token
      const fields = input.split(",");
      fields[Math.floor(rng() * fields.length)] = pick(INTERESTING, rng);
      return fields.join(",");
    }
    default: // splice the string with a shifted copy of itself
      return input.slice(0, at) + input.slice(Math.floor(rng() * input.length));
  }
}

const kindOf = (failure: string): string => failure.split(":")[0]!;

function minimize(input: string, kind: string): string {
  let current = input;
  for (let i = 0; i < current.length; ) {
    const candidate = current.slice(0, i) + current.slice(i + 1);
    const failure = checkOrderLine(candidate);
    if (failure !== null && kindOf(failure) === kind) current = candidate;
    else i++;
  }
  return current;
}

export function fuzzOrderLines(seed: number, iterations: number): Map<string, string> {
  const rng = mulberry32(seed);
  const corpus = ["ABC-123,2,19.99", "WIDGET-9,100,0.50", "X1Y,1,1000"];
  const failures = new Map<string, string>(); // failure kind -> minimized input

  for (let i = 0; i < iterations; i++) {
    let input = pick(corpus, rng);
    for (let edits = 1 + Math.floor(rng() * 3); edits > 0; edits--) input = mutate(input, rng);

    const failure = checkOrderLine(input);
    if (failure === null) continue;
    const kind = kindOf(failure);
    if (!failures.has(kind)) failures.set(kind, JSON.stringify(minimize(input, kind)));
  }
  return failures;
}

for (const [kind, input] of fuzzOrderLines(20_261_211, 200_000)) {
  console.log(`${kind}: ${input}`);
}
```

इस seed के साथ, run लगभग एक सेकंड में समाप्त होता है और तीन न्यूनतम इनपुट रिपोर्ट करता है। `"C23,2,N"` मूल्य नियम तोड़ता है, क्योंकि `Number("N")` `NaN` है। `"X1Y,9999999999999999,"` मात्रा नियम तोड़ता है: संख्या JavaScript के लिए एक integer है, लेकिन सुरक्षित सीमा से परे, और ख़ाली मूल्य चुपचाप शून्य बन गया। `"X1Y,1,-0"` round trip तोड़ता है, क्योंकि parser एक ऋणात्मक शून्य रखता है जिसे स्वरूपण `0.00` में बदलता है। ध्यान दें कि यह क्या रिपोर्ट नहीं करता: `0x1F` ख़ुशी से 31 की मात्रा के रूप में स्वीकार होता है, क्योंकि यह कोई बताया नियम नहीं तोड़ता। एक oracle केवल वह पकड़ता है जो यह कहता है। हर न्यूनतम इनपुट एक unit test बनता है, और सुधार `Number` पर भरोसा करने के बजाय स्पष्ट patterns (मात्रा के लिए `/^\d{1,6}$/`, मूल्य के लिए `/^\d{1,7}(\.\d{1,2})?$/`) के साथ fields parse करना है, [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/) की भावना में।

निरंतर fuzzing के लिए, एक coverage-guided engine को उसी oracle की ओर इंगित करें। Jazzer.js के साथ, target एक module है जो एक `fuzz` फ़ंक्शन export करता है:

```typescript
// fuzz/order-line.jazzer.ts
import { checkOrderLine } from "./order-line.oracle.js";

export function fuzz(data: Buffer): void {
  const failure = checkOrderLine(data.toString("utf8"));
  if (failure !== null) throw new Error(failure);
}
```

engine parser को instrument करता है, एक corpus directory बढ़ाता है, और हर crashing इनपुट को एक file में लिखता है जिसे आप फिर से चला सकते हैं।

## कब उपयोग करें

- किसी भी स्वरूप के लिए parsers, decoders, और deserializers जो एक भरोसा सीमा पार करता है: file uploads, network protocols, configuration, query भाषाएँ।
- memory-असुरक्षित भाषाओं में लिखा कोड, या managed कोड से बुलाए native extensions।
- एक सस्ते, मज़बूत oracle वाले फ़ंक्शन: round-trips (encode फिर decode), एक संदर्भ कार्यान्वयन के विरुद्ध differential जाँचें, या output पर अपरिवर्तनीय नियम।
- सुरक्षा-संवेदनशील घटक जैसे authentication token प्रबंधन, image processing, और compression।
- परिपक्व कोड जिसके उदाहरण-आधारित tests सभी पास होते हैं और जिसकी bug रिपोर्टें “अजीब इनपुट” से आती रहती हैं।

## कब उपयोग न करें

- ऐसा कोड जिसका व्यवहार उस बाहरी state पर निर्भर है जिसे runs के बीच reset नहीं किया जा सकता, जैसे एक live डेटाबेस या एक दूरस्थ API। इसके बजाय एक शुद्ध core को fuzz करें।
- तर्क जहाँ हर इनपुट वैध है और एकमात्र प्रश्न यह है कि व्यावसायिक नियम सही है या नहीं। [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/) या उदाहरण tests उन नियमों को बेहतर व्यक्त करते हैं।
- एक लंबे समय बजट के साथ हर pull request पर एक द्वार के रूप में। CI में छोटी smoke fuzzing और समर्पित infrastructure पर लंबे अभियान चलाएँ।
- यह मापने के लिए कि आपके tests अच्छे हैं या नहीं। वह [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/) है, जो इनपुट के बजाय कोड को mutate करता है।
- गिरे connections जैसे infrastructure दोषों के प्रति लचीलापन परखने के लिए; fault injection या [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) उपयोग करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| ऐसे bugs खोजता है जिन्हें परखने का किसी ने नहीं सोचा | केवल अपने oracle जितना अच्छा; कोई नियम न तोड़ने वाले तर्क bugs अनदेखे रहते हैं |
| बिना निगरानी चलता है और hardware के साथ scale करता है | लंबे runs चाहिए, और परिणाम asynchronously आते हैं |
| न्यूनतम, दोहराने योग्य विफल इनपुट उत्पन्न करता है | अत्यधिक संरचित इनपुट को गहरे जाने के लिए grammars या custom mutators चाहिए |
| सुरक्षा-प्रासंगिक memory और parsing bugs में विशेष रूप से मज़बूत | अनियतात्मक targets ऐसी खोजें उत्पन्न करते हैं जिन्हें आप दोहरा नहीं सकते |
| बढ़ता corpus एक regression suite का भी काम करता है | APIs बदलने पर harnesses को अनुरक्षण चाहिए |

केंद्रीय तनाव विस्तार और गहराई के बीच है। असंरचित mutation व्यापक रूप से खोजता है लेकिन अपना अधिकांश समय उन इनपुट पर बिताता है जिन्हें पहली जाँच अस्वीकार करती है। संरचना-जागरूक fuzzing (grammars, typed इनपुट providers, tokens के शब्दकोश) तर्क में गहरे जाती है, स्वरूप के बारे में धारणाएँ encode करने की क़ीमत पर, जो ठीक वे धारणाएँ हैं जिन्हें एक fuzzer को चुनौती देनी है। अधिकांश टीमें दोनों करती हैं: गहराई के लिए एक संरचित harness और सबसे बाहरी सीमा पर एक कच्चा-bytes harness।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **targets को नियतात्मक रखें।** किसी भी यादृच्छिकता को seed करें, समय स्थिर करें, और global state reset करें, वरना engine की coverage प्रतिक्रिया शोर बन जाती है। एक [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/) का अनुशासन सीधे लागू होता है।
- **वास्तविक डेटा से seed करें।** यथार्थवादी files का एक corpus fuzzer को इसके सामने के दरवाज़े के बजाय parser के अंदर शुरू करने देता है।
- **एक शब्दकोश जोड़ें।** आपके स्वरूप के keywords, delimiters, और magic numbers खोज को नाटकीय रूप से तेज़ करते हैं।
- **sanitizers के साथ चलाएँ** native कोड में: AddressSanitizer, UndefinedBehaviorSanitizer, और MemorySanitizer अव्यक्त दोषों को तत्काल crashes में बदलते हैं।
- **runs को अलग करें।** production engines targets को समय और memory सीमाओं के साथ चलाते हैं, अक्सर एक अलग process में, क्योंकि एक synchronous अनंत loop को JavaScript के अंदर से बाधित नहीं किया जा सकता। एक timeout को एक खोज के रूप में मानें।
- **reproducers commit करें।** हर crash एक नामित unit test बनता है, और corpus directory check in करने या CI runs के बीच cache करने योग्य है।
- **property-based testing से अंतर जानें।** दोनों इनपुट उत्पन्न करते हैं और गुण जाँचते हैं। property-based उपकरण typed मान उत्पन्न करते हैं, unit suite के अंदर कुछ सौ मामले चलाते हैं, और संरचनात्मक रूप से सिकोड़ते हैं। fuzzers bytes या strings पर काम करते हैं, coverage प्रतिक्रिया उपयोग करते हैं, और घंटों चलते हैं। सीमा धुँधली हो रही है: fast-check और Hypothesis जैसी libraries fuzzing विचार उधार लेती हैं, और कुछ fuzzers typed इनपुट स्वीकार करते हैं।

## ज्ञात उपयोग

- ओएसएस-फ़ज़, open source परियोजनाओं के लिए Google की निरंतर fuzzing सर्विस, ClusterFuzz infrastructure पर libFuzzer, AFL++, और दूसरे engines चलाती है।
- अमेरिकन फ़ज़ी लॉप (AFL) और इसके समुदाय उत्तराधिकारी AFL++ ने व्यापक रूप से उपयोग की जाने वाली libraries और उपकरणों की एक लंबी सूची में bugs खोजे हैं।
- एलएलवीएम libFuzzer C और C++ के लिए एक in-process coverage-guided engine है।
- गो में Go 1.18 से इसके मानक toolchain (`go test -fuzz`) में अंतर्निहित fuzzing है।
- जैज़र और Jazzer.js coverage-guided fuzzing को JVM और Node.js पर लाते हैं।
- विस्कॉन्सिन विश्वविद्यालय के fuzz अध्ययन 1990 से दशकों और platforms के पार दोहराए गए हैं।

## संबंधित पैटर्न

- [प्रॉपर्टी-आधारित टेस्टिंग](../प्रॉपर्टी-आधारित-टेस्टिंग/): सबसे निकट संबंधी; लंबे, coverage-guided अभियानों के बजाय unit suite के अंदर typed generators और स्पष्ट गुण।
- [म्यूटेशन टेस्टिंग](../म्यूटेशन-टेस्टिंग/): tests को अंक देने के लिए कोड mutate करता है, जहाँ fuzzing bugs खोजने के लिए इनपुट mutate करती है।
- [इनपुट वैलिडेशन](../इनपुट-वैलिडेशन/): वह बचाव जिसे fuzzing सबसे अधिक अधूरा सिद्ध करती है।
- [पार्स करें, वैलिडेट नहीं](../पार्स-करें-वैलिडेट-नहीं/): एक डिज़ाइन जो parsers को fuzz करना आसान और तोड़ना कठिन बनाता है।
- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): चलते infrastructure में दोष डालता है, जहाँ fuzzing कोड में विकृत डेटा डालती है।
- [सैंडबॉक्स](../सैंडबॉक्स/): नुक़सान को सीमित करता है जब एक parser जिसे आप पूरी तरह fuzz नहीं कर सके शत्रुतापूर्ण इनपुट से मिलता है।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): fuzz targets आमतौर पर unit स्तर पर, तेज़ tests के बगल में बैठते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Barton P. Miller, Lars Fredriksen, और Bryan So, “An Empirical Study of the Reliability of UNIX Utilities”, *Communications of the ACM*, 1990। <https://doi.org/10.1145/96267.96279>
- Barton P. Miller और सहयोगी, “Fuzz Testing of Application Reliability”, University of Wisconsin। <https://pages.cs.wisc.edu/~bart/fuzz/>
- Andreas Zeller, Rahul Gopinath, Marcel Böhme, Gordon Fraser, और Christian Holler, *The Fuzzing Book*, CISPA Helmholtz Center for Information Security। <https://www.fuzzingbook.org/>
- Michael Sutton, Adam Greene, और Pedram Amini, *Fuzzing: Brute Force Vulnerability Discovery*, Addison-Wesley, 2007।
- LLVM Project, “libFuzzer: a library for coverage-guided fuzz testing”। <https://llvm.org/docs/LibFuzzer.html>
- Google, OSS-Fuzz दस्तावेज़ीकरण। <https://google.github.io/oss-fuzz/>
- Michał Zalewski, American Fuzzy Lop। <https://lcamtuf.coredump.cx/afl/>
- The Go Authors, “Go Fuzzing”। <https://go.dev/doc/security/fuzz/>
- Code Intelligence, Jazzer.js। <https://github.com/CodeIntelligenceTesting/jazzer.js>
- Wikipedia, “Fuzzing”। <https://en.wikipedia.org/wiki/Fuzzing>
