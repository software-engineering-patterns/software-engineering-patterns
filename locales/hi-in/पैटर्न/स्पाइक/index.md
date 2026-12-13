---
title: स्पाइक
slug: स्पाइक
category: organizational
kind: pattern
summary: एक विशिष्ट प्रश्न का उत्तर देने के लिए फेंकने योग्य कोड लिखने में थोड़ा, निश्चित समय बिताएँ, ताकि काम का एक जोखिम भरा या अनुमान न लगाने योग्य टुकड़ा कुछ ऐसा बने जिसकी आप योजना बना सकें।
aliases:
  - स्पाइक
  - स्पाइक समाधान
  - तकनीकी स्पाइक
  - अनुसंधान स्पाइक
  - Spike
  - Spike Solution
  - Technical Spike
  - Research Spike
tags:
  - agile
  - extreme-programming
  - risk-reduction
  - estimation
related:
  - ट्रेसर-बुलेट
  - वॉकिंग-स्केलेटन
  - टाइमबॉक्सिंग
  - मिनिमम-वायबल-प्रोडक्ट
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - एनालिसिस-पैरालिसिस
  - यूज़र-स्टोरी
---
# स्पाइक

## सारांश

एक spike एक छोटा, जानबूझकर फेंकने योग्य प्रयोग है: कुछ घंटों या दिनों का कोड जो केवल एक ऐसे प्रश्न का उत्तर देने के लिए लिखा गया जिसका उत्तर टीम सोचकर या पढ़कर नहीं दे सकती। इसमें एक सटीक प्रश्न, एक निश्चित timebox, और एक लिखित परिणाम है। कोड फेंक दिया जाता है; ज्ञान, और आमतौर पर एक बेहतर अनुमान, वह है जो आप रखते हैं।

## अन्य नाम

स्पाइक समाधान (Spike solution, मूल [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) शब्द), तकनीकी स्पाइक (technical spike), अनुसंधान स्पाइक (research spike)। टीमें *कार्यात्मक spikes*, जो खोजते हैं कि users एक सुविधा के साथ कैसे परस्पर क्रिया करेंगे, को *तकनीकी spikes* से भी अलग करती हैं, जो एक technology या डिज़ाइन की खोज करते हैं।

## उद्देश्य

एक तकनीकी या कार्यात्मक दृष्टिकोण के बारे में अनिश्चितता को जल्दी और सस्ते में घटाएँ, ताकि टीम एक असिद्ध विचार पर production कोड प्रतिबद्ध किए बिना अनुमान लगा सके, एक डिज़ाइन चुन सके, या आगे न बढ़ने का निर्णय ले सके।

## समस्या

आपकी टीम से ग्राहकों को inventory सिस्टम में 200,000 तक product पंक्तियों का एक CSV upload करने देने को कहा जाता है। योजना के दौरान, story को दो दिन से तीन सप्ताह तक के अनुमान मिलते हैं। असहमति प्रयास के बारे में नहीं है; यह उन तथ्यों के बारे में है जो किसी के पास नहीं। क्या streaming parser जिस पर आप पहले से निर्भर हैं अंतर्निहित newlines वाले quoted fields संभाल सकता है? क्या catalog सर्विस के विरुद्ध हर पंक्ति को सत्यापित करना 30-सेकंड अनुरोध सीमा तोड़ देगा? क्या database का bulk insert साथ चलता है, या आपको एक background job चाहिए?

आप एक घंटे बहस कर सकते हैं, एक दिन दस्तावेज़ीकरण पढ़ सकते हैं, या सुविधा बनाना शुरू कर सकते हैं और आधे रास्ते में उत्तर खोज सकते हैं, एक डिज़ाइन पर प्रतिबद्ध होने के बाद। पहले दो शायद ही कभी कुछ तय करते हैं। तीसरा बदतर है: जब तक आप सीखते हैं कि parser अंतर्निहित newlines पर अटकता है, आपके पास एक आधा बना controller, एक migration, और एक sprint प्रतिबद्धता है जिसने आसान पथ माना।

## संदर्भ और प्रभावी कारक

- **कुछ प्रश्नों का उत्तर केवल कोड दे सकता है।** प्रदर्शन, आपके data के साथ library व्यवहार, और API विचित्रताएँ अनुभवजन्य हैं। राय तब तक अभिसरित नहीं होतीं जब तक कोई एक प्रयोग न चलाए।
- **अनुमानों को ज्ञान चाहिए।** अज्ञानता में लगाया अनुमान एक संख्या के रूप में सजा एक अटकल है। इस पर बनी योजना त्रुटि विरासत में पाती है।
- **अनुसंधान उपलब्ध समय भरने के लिए फैलता है।** एक सीमा के बिना, जाँच सब कुछ पढ़ने और “बस निश्चित होने के लिए” सुविधा बनाने में भटक जाती है।
- **प्रायोगिक कोड डिज़ाइन से निम्न गुणवत्ता का है।** यह परीक्षण, त्रुटि संचालन, और संरचना छोड़ता है। अगर यह production में रिसता है, तो यह एक दायित्व बन जाता है।
- **सीख साझा होनी चाहिए।** एक developer की खोज की दोपहर का थोड़ा मूल्य है अगर बाकी टीम कभी परिणाम न सुने।
- **हर अज्ञात एक spike के योग्य नहीं।** spikes क्षमता खर्च करते हैं जो मूल्य वितरित करने में जा सकती थी।

## समाधान

Extreme Programming, जैसा Kent Beck ने वर्णित किया और Don Wells ने प्रलेखित किया, एक spike को एक संभावित समाधान की खोज के लिए लिखे एक बहुत सरल program के रूप में मानता है, केवल जाँच के तहत समस्या को संबोधित करते हुए और अन्य सभी चिंताओं को अनदेखा करते हुए। नाम पूरी समस्या में एक कील ठोकने की छवि जगाता है: संकीर्ण, गहरा, और तेज़, हर उस चीज़ को अनदेखा करते हुए जो प्रश्न से संबंधित नहीं।

एक अच्छे spike के चार भाग हैं:

- **एक प्रश्न।** एक संलग्न निर्णय के साथ एक सटीक, उत्तर देने योग्य प्रश्न, जैसे “क्या हम वर्तमान catalog सर्विस के साथ 30 सेकंड से कम में 200,000 पंक्तियाँ सत्यापित कर सकते हैं, हाँ या नहीं?” “CSV import की जाँच करें” जैसे अस्पष्ट लक्ष्य अस्पष्ट परिणाम उत्पन्न करते हैं।
- **एक timebox।** एक निश्चित budget, अक्सर एक या दो दिन, शुरू करने से पहले सहमत। जब यह समाप्त होता है, आप रुकते हैं और जो जानते हैं उसकी रिपोर्ट करते हैं। [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) देखें।
- **फेंकने योग्य कोड।** प्रश्न का उत्तर देने के लिए आवश्यक न्यूनतम, मुख्य codebase के बाहर या एक branch पर लिखा जो कभी merge नहीं होगी। hard-code करें, परीक्षण छोड़ें, copy और paste करें।
- **एक दर्ज परिणाम।** उत्तर, सबूत, नया अनुमान, और कोई भी अनुवर्ती निर्णय, वहाँ लिखे जहाँ टीम उन्हें खोजेगी। एक महत्वपूर्ण डिज़ाइन विकल्प अक्सर एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) के योग्य होता है।

प्रतिभागी हैं:

- **टीम या product स्वामी**, जो तय करते हैं कि प्रश्न लागत के लायक है और timebox पर सहमत होते हैं।
- **Spiker**, आमतौर पर एक व्यक्ति या एक जोड़ी, जो प्रयोग चलाता है।
- **backlog पर spike मद**, जो काम को दृश्यमान और इसकी लागत को स्पष्ट बनाती है।
- **अनुवर्ती story**, जो अब अनुमान योग्य है, परिणाम के आधार पर फिर से लिखी, बाँटी, या छोड़ी गई।

### यह अपने पड़ोसियों से कैसे भिन्न है

एक [ट्रेसर बुलेट](../ट्रेसर-बुलेट/) और एक [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/) भी कोड के शुरुआती, पतले टुकड़े हैं, लेकिन आप उन्हें रखते हैं और product में बढ़ाते हैं। एक spike फेंक दिया जाता है, जो ठीक वही है जो इसे जल्दी और गंदा होने के लिए मुक्त करता है। एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) वास्तविक ग्राहकों के साथ एक व्यावसायिक परिकल्पना का परीक्षण करता है; एक spike कोड के साथ एक तकनीकी या डिज़ाइन परिकल्पना का परीक्षण करता है, आमतौर पर बिना ग्राहकों के। एक [proof of concept](https://en.wikipedia.org/wiki/Proof_of_concept) भावना में निकट है, लेकिन शब्द अक्सर हितधारकों पर लक्षित एक बड़े, प्रदर्शन योग्य artifact का संकेत देता है, जबकि एक spike टीम के अपने निर्णय लेने के लिए मौजूद है।

## संरचना

```mermaid
flowchart TD
    Q[Unknown blocks an estimate or design] --> F[Frame one answerable question]
    F --> T[Agree a timebox]
    T --> E[Write throwaway experiment]
    E --> R{Answered before the box ends?}
    R -- yes --> W[Record result and new estimate]
    R -- no --> P[Report partial findings]
    P --> D{Worth another box?}
    D -- yes --> F
    D -- no --> W
    W --> S[Rewrite, split, or drop the real story]
    E -. code is discarded .-> X[Delete branch]
```

प्रवाह एक ठोस अज्ञात से शुरू होता है जो योजना को रोकता है। टीम इसे एक प्रश्न और एक budget तक संकीर्ण करती है, और कोई सबसे छोटा प्रयोग लिखता है जो इसका उत्तर दे सकता है। अगर box पहले समाप्त होता है, spiker फिर भी रिपोर्ट करता है, और टीम सचेत रूप से तय करती है कि एक और box लायक है या नहीं। किसी भी तरह, output एक दर्ज निर्णय और एक बेहतर story है, और प्रायोगिक कोड हटा दिया जाता है।

## उदाहरण

CSV import spike पूछता है: “हमारे वर्तमान stack के साथ, क्या हम 30 सेकंड के भीतर 200,000 पंक्तियाँ parse और सत्यापित कर सकते हैं, और अगर नहीं, तो समय कहाँ जाता है?” यहाँ उस प्रकार का फेंकने योग्य TypeScript है जो एक developer एक scratch निर्देशिका में लिख सकता है। यह जानबूझकर वे कोने काटता है जो production कोड को नहीं काटने चाहिए: कोई retries नहीं, गिनती से आगे कोई त्रुटि संचालन नहीं, constants में configuration।

```typescript
// spikes/csv-import/measure.ts : throwaway, do not merge
import { createReadStream } from "node:fs";
import { parse } from "csv-parse";
import { performance } from "node:perf_hooks";

const FILE = process.argv[2] ?? "./fixtures/products-200k.csv";
const CATALOG_URL = "http://localhost:8081/v1/skus/validate";
const BATCH_SIZE = 500;
const BUDGET_MS = 30_000;

interface Row { sku: string; quantity: string; warehouse: string }

interface Timings { parseMs: number; validateMs: number; rows: number; invalid: number; batches: number }

async function validateBatch(rows: Row[]): Promise<number> {
  const response = await fetch(CATALOG_URL, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ skus: rows.map((r) => r.sku) }),
  });
  const body = (await response.json()) as { unknownSkus: string[] };
  return body.unknownSkus.length;
}

async function main(): Promise<Timings> {
  const timings: Timings = { parseMs: 0, validateMs: 0, rows: 0, invalid: 0, batches: 0 };
  const parser = createReadStream(FILE).pipe(parse({ columns: true, relax_quotes: true }));

  let batch: Row[] = [];
  let mark = performance.now();
  for await (const record of parser as AsyncIterable<Row>) {
    batch.push(record);
    timings.rows++;
    if (batch.length === BATCH_SIZE) {
      timings.parseMs += performance.now() - mark;
      const started = performance.now();
      timings.invalid += await validateBatch(batch);
      timings.validateMs += performance.now() - started;
      timings.batches++;
      batch = [];
      mark = performance.now();
    }
  }
  if (batch.length > 0) {
    timings.invalid += await validateBatch(batch);
    timings.batches++;
  }
  return timings;
}

const t = await main();
const total = t.parseMs + t.validateMs;
console.table({
  rows: t.rows,
  batches: t.batches,
  invalidRows: t.invalid,
  parseSeconds: (t.parseMs / 1000).toFixed(1),
  validateSeconds: (t.validateMs / 1000).toFixed(1),
  withinBudget: total <= BUDGET_MS,
});
```

इसे एक यथार्थवादी fixture file के विरुद्ध चलाना, quoted newlines वाली पंक्तियों सहित, प्रश्न का संख्याओं के साथ उत्तर देता है। मान लीजिए parsing में 4 सेकंड लगे और सत्यापन में 41 सेकंड, catalog सर्विस को 400 क्रमिक calls से प्रभुत्व। spike का वास्तविक deliverable तब लिखित परिणाम है, story के साथ रखा गया:

```typescript
// docs/spikes/2026-11-csv-import.ts : the recorded outcome, typed so tooling can index it
export const csvImportSpike = {
  question: "Can we parse and validate 200k rows inside the 30 s request limit?",
  timeboxDays: 1.5,
  spentDays: 1,
  answer: "No, not synchronously.",
  evidence: {
    parseSeconds: 4,
    validateSeconds: 41,
    bottleneck: "sequential catalog validation, about 100 ms per batch of 500",
    parserHandlesEmbeddedNewlines: true,
  },
  decision: "Accept the upload, return 202, validate and insert in a background job; report progress.",
  followUpStories: [
    { title: "Upload CSV and enqueue import job", estimatePoints: 3 },
    { title: "Background import worker with batch validation", estimatePoints: 5 },
    { title: "Import progress and error report page", estimatePoints: 3 },
  ],
  codeDisposition: "spike branch deleted; fixture file kept for the worker's tests",
} as const;
```

तीन सप्ताह का एक अनुमान एक दिन के प्रयास के लिए तीन अनुमान योग्य stories और एक डिज़ाइन निर्णय में बदल गया। production worker शुरू से लिखा जाएगा, परीक्षणों के साथ, spike द्वारा सूचित लेकिन इस पर निर्मित नहीं।

## कब उपयोग करें

- टीम एक विशिष्ट तकनीकी अज्ञात के कारण एक story का अनुमान नहीं लगा सकती, और उस कारण अनुमान बेतहाशा भिन्न होते हैं।
- आपको दो libraries, protocols, या डिज़ाइनों के बीच चुनना होगा, और निर्णायक कारक अनुभवजन्य है (गति, आपके data पर शुद्धता, integration की आसानी)।
- एक तृतीय-पक्ष API का दस्तावेज़ीकरण पतला या विरोधाभासी है और आपको देखना है कि यह वास्तव में कैसे व्यवहार करता है।
- एक कार्यात्मक प्रश्न, जैसे कि एक प्रस्तावित परस्पर क्रिया बिल्कुल उपयोग योग्य है या नहीं, एक मोटे clickable mock के साथ उत्तर दिया जा सकता है।
- एक जोखिम भरी धारणा नियोजित काम के एक बड़े टुकड़े के नीचे बैठी है और आप प्रतिबद्ध होने से पहले इसका परीक्षण करना चाहते हैं।

## कब उपयोग न करें

- प्रश्न का उत्तर आधे घंटे दस्तावेज़ीकरण पढ़कर या किसी जानकार से पूछकर दिया जा सकता है। इसके बजाय वह करें।
- आप पहले से उत्तर जानते हैं और “spike” वास्तव में सुविधा का पहला हिस्सा है। इसे एक story कहें और ठीक से लिखें।
- अज्ञात इस बारे में है कि ग्राहक क्या चाहते हैं या किसके लिए भुगतान करेंगे। वह user अनुसंधान या एक [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/) प्रयोग माँगता है, कोड नहीं।
- आपको बनाने के लिए एक नींव चाहिए। इसके बजाय एक [ट्रेसर बुलेट](../ट्रेसर-बुलेट/) बनाएँ, ताकि काम रखा जाए।
- टीम कठिन निर्णयों को अनिश्चित काल तक टालने के लिए spikes उपयोग कर रही है। वह एक backlog label के साथ [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/) है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अटकलों को सबूत-आधारित अनुमानों में बदलता है | user-दृश्यमान मूल्य वितरित किए बिना क्षमता खर्च करता है |
| प्रतिबद्ध होने से पहले सौदा-तोड़ने वाले जोखिम उजागर करता है | फेंकने योग्य कोड रखना लुभावना है, और production में रिसता है |
| कोने काटने की स्वतंत्रता प्रयोगों को तेज़ बनाती है | एक संकीर्ण प्रयोग एक भ्रामक रूप से आशावादी उत्तर दे सकता है |
| timebox अनिश्चितता की लागत सीमित करता है | टीमें प्रतिबद्ध होने से बचने के लिए spikes का अति-उपयोग कर सकती हैं |
| दर्ज परिणाम टीम में ज्ञान फैलाते हैं | अगर वास्तविक काम शुरू होने से पहले परिवेश बदलता है तो परिणाम बासी हो जाते हैं |

केंद्रीय तनाव गति और विश्वसनीयता के बीच है। एक spike तेज़ है क्योंकि यह प्रश्न को छोड़कर सब कुछ अनदेखा करता है, लेकिन वही shortcuts इसके उत्तर को ग़लत बना सकते हैं: एक निष्क्रिय स्थानीय सर्विस के विरुद्ध एक benchmark, या केवल साफ़ पंक्तियों वाला एक fixture, वास्तविकता से बेहतर दिखेगा। पहले से तय करके कि कौन सा सबूत आपका मन बदलेगा, यथार्थवादी data के साथ परीक्षण करके, और परिणाम के साथ स्थितियाँ बताकर spikes को ईमानदार रखें। फिर कोड हटाकर तनाव के दूसरे पक्ष की रक्षा करें, ताकि इसके shortcuts कभी production व्यवहार न बनें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **प्रश्न को एक निर्णय के रूप में लिखें।** “क्या हमें PDF generation के लिए library A या B उपयोग करनी चाहिए?” “PDF libraries देखें” से बेहतर है, क्योंकि यह आपको बताता है कि आप कब समाप्त हैं।
- **spikes को दृश्यमान बनाएँ।** उन्हें अपनी मदों के रूप में board पर रखें ताकि उनकी लागत योजना में दिखे। कई टीमें एक spike को story points के बजाय एक निश्चित timebox देती हैं, क्योंकि प्रयास अनुमानित के बजाय सीमित है।
- **box को छोटा रखें।** एक या दो दिन सामान्य है। अगर एक spike को दो सप्ताह चाहिए, तो प्रश्न बहुत व्यापक है; इसे बाँटें।
- **कोड जानबूझकर हटाएँ।** spikes को एक scratch निर्देशिका या `spike/` जैसे नाम वाली branch में रखें और परिणाम लिखे जाने के बाद इसे हटा दें। उपयोगी fixtures या परीक्षण data रखें।
- **जोखिम भरे spikes पर जोड़ी बनाएँ।** दो लोग एक से अधिक संदेहपूर्वक परिणामों की व्याख्या करते हैं।
- **box समाप्त होने पर भी रिपोर्ट करें।** “हम एक दिन में SDK को प्रमाणित नहीं करवा सके” एक वैध और मूल्यवान परिणाम है।

## संबंधित पैटर्न

- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): हर spike timeboxed है; box ही अनुसंधान को फैलने से रोकता है।
- [ट्रेसर बुलेट](../ट्रेसर-बुलेट/): रखा गया समकक्ष; spike द्वारा दृष्टिकोण व्यवहार्य दिखाने के बाद इसे बनाएँ।
- [वॉकिंग स्केलेटन](../वॉकिंग-स्केलेटन/): न्यूनतम end-to-end production सिस्टम जो अक्सर spikes के एक दौर के बाद आता है।
- [मिनिमम वायबल प्रोडक्ट](../मिनिमम-वायबल-प्रोडक्ट/): तकनीकी के बजाय बाज़ार और ग्राहक परिकल्पनाओं का परीक्षण करता है।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): यह दर्ज करने की एक टिकाऊ जगह कि एक डिज़ाइन spike ने क्या तय किया और क्यों।
- [यूज़र स्टोरी](../यूज़र-स्टोरी/): वह काम मद जिसे एक spike अनुमान योग्य बनाता है।
- [एनालिसिस पैरालिसिस](../एनालिसिस-पैरालिसिस/): वह anti-pattern जिसका spikes प्रतिकार करते हैं, और अति-उपयोग होने पर जिसमें बदल सकते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Kent Beck, *Extreme Programming Explained: Embrace Change*, Addison-Wesley, 1999। XP की योजना के हिस्से के रूप में spike समाधान प्रस्तुत करती है।
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Kent Beck और Martin Fowler, *Planning Extreme Programming*, Addison-Wesley, 2000। अपरिचित stories का अनुमान लगाने के तरीके के रूप में spikes पर चर्चा करती है।
- Mike Cohn, *Agile Estimating and Planning*, Prentice Hall, 2005।
- Don Wells, “Create a Spike Solution”, extremeprogramming.org। <http://www.extremeprogramming.org/rules/spike.html>
- Agile Alliance, “Spike”, Agile Glossary। <https://agilealliance.org/glossary/spike/>
- Wikipedia, “Spike (software development)”। <https://en.wikipedia.org/wiki/Spike_(software_development)>
