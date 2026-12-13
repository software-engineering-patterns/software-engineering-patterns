---
title: लावा फ़्लो
slug: लावा-फ़्लो
category: anti-patterns
kind: anti-pattern
summary: प्रायोगिक या आधा-अधूरा कोड production में कठोर हो जाता है, और क्योंकि किसी को याद नहीं कि यह वहाँ क्यों है, कोई इसे हटाने की हिम्मत नहीं करता।
aliases:
  - लावा प्रवाह
  - मृत कोड
  - जीवाश्म कोड
  - Lava Flow
  - Dead Code
  - Fossilized code
tags:
  - dead-code
  - technical-debt
  - legacy-code
  - maintainability
  - refactoring
related:
  - डेड-कोड
  - डेड-कोड-हटाएँ
  - बोट-एंकर
  - अनुमानित-सामान्यता
  - फ़ीचर-टॉगल
  - कैरेक्टराइज़ेशन-टेस्ट
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - बिग-बॉल-ऑफ़-मड
---
# लावा फ़्लो

## सारांश

लावा प्रवाह वह है जो तब होता है जब जल्दी में, एक प्रयोग के रूप में, या उस दिशा के लिए लिखा कोड जिसे टीम ने बाद में छोड़ दिया, production में ship होता है और फिर ठंडे लावा की तरह जम जाता है। किसी को याद नहीं कि यह क्यों मौजूद है, कोई सिद्ध नहीं कर सकता कि यह अप्रयुक्त है, और इसलिए हर नया developer इसके आसपास काम करता है। समय के साथ codebase कठोर, आधे-समझे कोड की परतें बन जाता है जिसे बनाए रखने के लिए हर कोई भुगतान करता है और जिसे कोई छूने को तैयार नहीं।

## अन्य नाम

Brown और अन्य *AntiPatterns* (1998) में “मृत कोड” (Dead Code) को एक वैकल्पिक नाम के रूप में सूचीबद्ध करते हैं। इस सूची में, [डेड कोड](../डेड-कोड/) एक अलग code smell है: कोड जो सिद्ध रूप से कभी नहीं चलता। लावा प्रवाह व्यापक और अधिक असहज है। इसमें वह कोड शामिल है जो चल सकता है, उन कारणों से जिन्हें कोई समझा नहीं सकता, और यह उस कोड के आसपास के डर और अनिश्चितता के बारे में उतना ही है जितना स्वयं कोड के बारे में। आप “जीवाश्म कोड” (fossilized code) या “पुरातात्विक परतें” भी सुनेंगे।

## लक्षण

- **एक ही चीज़ के कई versions।** `calculateFee`, `calculateFeeV2`, `calculateFeeNew`, और `legacyFee` सभी मौजूद हैं, और आप निश्चित नहीं कि checkout किसे call करता है।
- **टिप्पणी किए blocks जिन्हें कोई नहीं हटाता।** अक्सर एक नोट के साथ जैसे “अभी के लिए रखें” एक लेखक से जो वर्षों पहले चला गया।
- **“छुएँ नहीं” टिप्पणियाँ।** चेतावनियाँ बिना किसी स्पष्टीकरण के कि क्या टूटेगा।
- **अप्रयुक्त-दिखने वाले parameters, fields, और config flags।** एक `useNewEngine` flag जो हर परिवेश में हमेशा true है, या एक function parameter जिसे हर caller `null` के रूप में पास करता है।
- **छोड़े गए अमूर्तन।** एक implementation वाला एक interface और एक दूसरा implementation आधा-लिखा, एक migration से जो आधे रास्ते में रुक गया।
- **बिना परीक्षणों और बिना callers वाला कोड जो आप पा सकें**, लेकिन जो exported है, reflected है, या एक string-आधारित lookup के ज़रिए पहुँच योग्य है, इसलिए static उपकरण सिद्ध नहीं कर सकते कि यह मृत है।
- **वर्तमान टीम से पुराने TODO और TBD चिह्न।**
- **onboarding जिसमें “उस folder को अनदेखा करें” शामिल है।**

## कारण

- **production में बढ़ाए गए prototypes।** खोजपूर्ण कोड कुछ सीखने के लिए लिखा गया था। इसने काफ़ी अच्छा काम किया, समय-सीमा आई, और यह फिर से लिखे बिना ship हुआ।
- **सफ़ाई के बिना दिशा बदलाव।** टीम ने एक नए pricing engine की ओर जाना शुरू किया, फिर प्राथमिकताएँ बदलीं। दोनों engines रहते हैं, glue कोड से जुड़े।
- **खोया ज्ञान।** जो developers जानते थे कि कौन सा कोड live था और कौन सा प्रायोगिक, वे आगे बढ़ गए। Brown और अन्य इस पर ज़ोर देते हैं: लावा प्रवाह उस विकास का एक लक्षण है जो प्रलेखित architecture या configuration प्रबंधन के बिना आगे बढ़ा।
- **साक्ष्य के बिना डर।** परीक्षणों या production telemetry के बिना, कोड हटाना एक जुआ है, और इसे हटाने वाला व्यक्ति दोष लेता है अगर कुछ टूटता है। इसे रखने में कुछ भी दृश्य खर्च नहीं होता।
- **कोई स्वामित्व नहीं।** साझा कोड जो “हर किसी” का है उसे कोई साफ़ नहीं करता।
- **एक बदलाव रणनीति के रूप में कॉपी-और-संशोधित करना।** एक function बदलने के बजाय, developers इसे एक नए नाम पर कॉपी करते हैं और प्रति बदलते हैं, मूल को उसके लिए छोड़ते हुए जो अभी भी इसे call कर सकता है।

## परिणाम

- **हर पाठक एक कर चुकाता है।** developers उस कोड को समझने में समय बिताते हैं जो शायद मायने न रखे, और वे नहीं बता सकते कि कौन सा कोड मायने रखता है।
- **bugs ग़लत जगह ठीक होते हैं।** एक developer `calculateFeeV2` पैच करता है जबकि production `calculateFee` call करता है, और bug रिपोर्ट बंद हो जाती है जबकि ग्राहक अभी भी इसे देखते हैं।
- **बदलाव फैलते हैं।** refactorings, type बदलाव, और निर्भरता अपग्रेड को मृत और live कोड दोनों को अपडेट करना होगा, क्योंकि compiler उन्हें अलग नहीं बता सकता।
- **सुरक्षा जोखिम।** भूले endpoints और handlers अभी भी production में चलते हैं, बिना पैच और बिना निगरानी के।
- **प्रवाह बढ़ता है।** नया कोड पुराने लावा के ऊपर बनाया जाता है क्योंकि वह वहाँ है, जो पुराने कोड को हटाना कठिन बनाता है। हर परत अगली की संभावना बढ़ाती है।
- **सिस्टम एक [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/) की ओर बहता है।** अस्पष्ट उद्देश्य वाली कठोर परतें मिट्टी के मुख्य अवयवों में से एक हैं।

लावा प्रवाह को अक्सर [बोट एंकर](../बोट-एंकर/) से भ्रमित किया जाता है। एक boat anchor एक घटक है जिसे टीम जानती है कि बेकार है (एक महँगी library, एक framework जिसे किसी ने नहीं अपनाया) और इसकी लागत के कारण रखती है। लावा प्रवाह वह कोड है जिसकी उपयोगिता अज्ञात है, इसे हटाने की संभावित लागत के कारण रखा गया। boat anchor का इलाज एक निर्णय है; लावा प्रवाह का इलाज साक्ष्य है।

## उदाहरण

एक payments सर्विस merchant शुल्क गणना करती है। यह दो “नया शुल्क engine” projects से गुज़री है, कोई पूरा नहीं।

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
  batchId?: string;
}

// DO NOT REMOVE: used by reconciliation? (2019)
export function legacyFee(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}

export function calculateFee(tx: Transaction, opts: { useNewEngine?: boolean; region?: string | null } = {}): number {
  if (opts.useNewEngine) return calculateFeeV2(tx);
  // const fee = legacyFee(tx.amountCents);
  // if (tx.currency !== "USD") return fee + fxSurcharge(tx);
  const rate = tx.cardPresent ? 0.026 : 0.029;
  return Math.round(tx.amountCents * rate) + 30;
}

// New engine, phase 1 of 3. TODO: tiers, FX, batches
export function calculateFeeV2(tx: Transaction): number {
  const base = tx.cardPresent ? 0.026 : 0.029;
  const fee = Math.round(tx.amountCents * base) + 30;
  return tx.batchId ? adjustForBatch(fee, tx.batchId) : fee;
}

// Not sure what this does, Priya wrote it for the Q3 pilot
function adjustForBatch(fee: number, batchId: string): number {
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}

export const FEE_FLAGS = { useNewEngine: true, enableFxSurcharge: false, pilotBatches: true };

// Callers across the codebase, found by searching:
//   checkout:       calculateFee(tx, { useNewEngine: FEE_FLAGS.useNewEngine, region: null })
//   reconciliation: registry["legacyFee"](row.amount)   <- string lookup, invisible to "find references"
```

देखें कि एक नवागंतुक को card-present दर बदलने से पहले क्या पता लगाना होगा। production `useNewEngine` को true set करता है, इसलिए `calculateFee` की अपनी body व्यवहार में मृत है, फिर भी दर दोनों functions में दिखती है, और केवल एक को ठीक करना एक वास्तविक जोखिम है। `region` विकल्प स्वीकार किया और अनदेखा किया जाता है। क्या pilot batch छूट अभी भी वास्तविक merchants के लिए प्रभावी है? क्या `legacyFee` वास्तव में एक string lookup के ज़रिए reconciliation द्वारा उपयोग किया जाता है, या वह lookup पिछले वर्ष हटा दिया गया था? इनमें से कुछ भी कोड से उत्तर योग्य नहीं, इसलिए सुरक्षित-दिखने वाली चाल एक तीसरा function जोड़ना है। प्रवाह ऐसे ही बढ़ता है।

## रीफ़ैक्टर किया गया समाधान

आप उसे refactor नहीं कर सकते जिसे आप नहीं समझते, और आप लावा प्रवाह को पढ़कर नहीं समझ सकते। इसलिए refactoring के दो चरण हैं: साक्ष्य इकट्ठा करें, फिर आत्मविश्वास से हटाएँ। Fowler का [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/) refactoring अंतिम चरण है, पहला नहीं।

चरण एक: हर संदिग्ध पथ पर एक समाधि-पत्थर (tombstone) रखें। एक tombstone एक छोटी call है जो production में दर्ज करती है कि एक पथ चला।

```typescript
interface Metrics { increment(name: string, tags: Record<string, string>): void }
declare const metrics: Metrics;

// Records that a suspect code path ran. Remove the path once the counter stays at zero.
export function tombstone(path: string, addedOn: string): void {
  metrics.increment("tombstone.hit", { path, addedOn });
}

export function legacyFee(amountCents: number): number {
  tombstone("fees.legacyFee", "2026-11-02");
  return Math.round(amountCents * 0.029) + 30;
}

function adjustForBatch(fee: number, batchId: string): number {
  tombstone("fees.adjustForBatch", "2026-11-02");
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}
```

इसे एक पूर्ण व्यावसायिक चक्र तक चलने दें: महीने-के-अंत का reconciliation, त्रैमासिक रिपोर्टें, वार्षिक job जिसे कोई याद नहीं करता। गणकों को string-आधारित lookups, reflection, और बाहरी callers जैसे अन्य सर्विसों या निर्धारित jobs की खोज के साथ जोड़ें। उन लोगों से पूछें जो जान सकते हैं, और जो आप सीखते हैं उसे एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) में दर्ज करें ताकि ज्ञान आपसे अधिक जीवित रहे।

चरण दो: एक बार साक्ष्य आ जाए (मान लीजिए `legacyFee` अभी भी मासिक चलता है, और pilot पथ कभी नहीं चलता), module को उसके चारों ओर आकार दें जो वास्तव में live है।

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
}

export interface FeeSchedule { cardPresentRate: number; cardNotPresentRate: number; fixedCents: number }

export const standardSchedule: FeeSchedule = { cardPresentRate: 0.026, cardNotPresentRate: 0.029, fixedCents: 30 };

// Reconciliation recomputes historic card-not-present fees; see ADR-0042.
export const reconciliationSchedule: FeeSchedule = { ...standardSchedule, cardPresentRate: 0.029 };

export function feeFor(tx: Transaction, schedule: FeeSchedule = standardSchedule): number {
  const rate = tx.cardPresent ? schedule.cardPresentRate : schedule.cardNotPresentRate;
  return Math.round(tx.amountCents * rate) + schedule.fixedCents;
}

// Usage
const tx: Transaction = { merchantId: "m-17", amountCents: 10_000, currency: "USD", cardPresent: true };
console.assert(feeFor(tx) === 290);
console.assert(feeFor(tx, reconciliationSchedule) === 320);
```

एक function, एक दर table, और उस reconciliation मामले के लिए एक नामित समय-सारणी जो पहले एक string lookup के पीछे छिपा था। मृत pilot पथ, अनदेखा `region` विकल्प, हमेशा-true flag, और टिप्पणी किया FX कोड चले गए। वे खोए नहीं: [version control](https://en.wikipedia.org/wiki/Version_control) उन्हें याद रखता है, जो “लेकिन अगर हमें बाद में इसकी ज़रूरत हो तो?” का उत्तर है।

नए लावा को बनने से रोकने वाले अभ्यास:

- **प्रयोगों को प्रयोगों के रूप में चिह्नित करें।** spike कोड को एक स्पष्ट रूप से नामित जगह पर रखें, या एक स्वामी और एक समाप्ति तिथि के साथ एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे, और एक हटाने का ticket प्रयोग समाप्त करने का हिस्सा बनाएँ।
- **उसी बदलाव में हटाएँ जो बदलता है।** जब आप `feeFor` लिखते हैं, callers को migrate करें और पुराने function को एक समीक्षित बदलाव में हटाएँ, इसे “सुरक्षा के लिए” छोड़ने के बजाय।
- **कभी टिप्पणी किया कोड commit न करें।** version control पहले से इतिहास रखता है।
- **जो live है उसका परीक्षण करें।** आप जिन पथों को रखते हैं उनके आसपास [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/) suites बाक़ी सब को हटाना कम डरावना बनाती हैं।
- **उपकरण उपयोग करें।** compilers, unused-export जाँचों वाले linters, और [tree shaking](https://en.wikipedia.org/wiki/Tree_shaking) करने वाले bundlers सिद्ध रूप से मृत कोड को सस्ते में पाते हैं, आपका ध्यान अनिश्चित मामलों के लिए छोड़ते हुए।

## कब उपयोग करें

एक डिज़ाइन के रूप में लावा प्रवाह का कोई पक्ष नहीं है, लेकिन एक विशेष प्रवाह को अभी के लिए जगह में छोड़ने के कारण हैं:

- **कोड एक स्थिर इंटरफ़ेस के पीछे बैठता है और बदल नहीं रहा।** अगर किसी को इसे छूने की ज़रूरत नहीं, तो पढ़ने का कर छोटा है। इसे नोट करें और आगे बढ़ें।
- **सिस्टम सेवानिवृत्ति के निकट है।** अगली तिमाही में बंद होने वाले कोड के लिए साक्ष्य इकट्ठा करने में हफ़्ते बिताना ख़राब मूल्य है।
- **आपके पास प्रोडक्शन देखने का कोई तरीका नहीं।** जब तक आप टेलीमेट्री नहीं जोड़ सकते, अनिश्चित कोड हटाना एक अनुमान है। पहले अवलोकनीयता ठीक करें।
- **अनुबंधात्मक या नियामक दायित्व।** कुछ कोड को ऐतिहासिक परिणामों को पुनरुत्पादित करने के लिए कॉल करने योग्य रहना चाहिए। उस मामले में, इसे स्पष्ट रूप से लेबल करें और परीक्षण करें, जो लावा को प्रलेखित विरासत में बदलता है।

## कब उपयोग न करें

- **जब अनिश्चित कोड उस पथ पर बैठता है जिसे आप सक्रिय रूप से बदल रहे हैं।** तब यह सबसे अधिक भ्रम और ग़लत-जगह सुधार पैदा करता है।
- **जब यह सुरक्षा जोखिम वहन करता है।** अनुरक्षित endpoints, पुराने authentication पथ, और अप्रयुक्त handlers को मृत सिद्ध करके हटाया जाना चाहिए, सहन नहीं किया जाना चाहिए।
- **जब यह अपग्रेड रोकता है।** अगर एक मृत पथ एक पुरानी library या runtime version को pin करता है, तो इसकी लागत अब छिपी नहीं।
- **जब यह onboarding धीमा कर रहा है।** अगर नए developers नियमित रूप से पूछते हैं “क्या यह उपयोग होता है?”, तो प्रश्न का एक बार और हमेशा के लिए उत्तर दें।

## संबंधित पैटर्न

- [डेड कोड](../डेड-कोड/): उस कोड के लिए code smell जो सिद्ध रूप से कभी नहीं चलता; लावा प्रवाह उस कोड की बड़ी समस्या है जिसकी स्थिति अज्ञात है।
- [डेड कोड हटाएँ](../डेड-कोड-हटाएँ/): वह refactoring जो आप तब लागू करते हैं जब साक्ष्य कहता है कि एक पथ मृत है।
- [बोट एंकर](../बोट-एंकर/): अपनी डूबी लागत के लिए रखा एक ज्ञात-बेकार घटक, डर के कारण रखे अज्ञात उद्देश्य वाले कोड के विपरीत।
- [अनुमानित सामान्यता](../अनुमानित-सामान्यता/): एक भविष्य के लिए बनाए hooks और अमूर्तन जो कभी नहीं आया, लावा का एक बार-बार स्रोत।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): प्रयोगों के लिए उपयोगी, और लावा का एक सामान्य स्रोत जब toggles कभी हटाए नहीं जाते।
- [कैरेक्टराइज़ेशन टेस्ट](../कैरेक्टराइज़ेशन-टेस्ट/): आप जो व्यवहार रखते हैं उसे pin करता है ताकि बाक़ी जा सके।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): वह “क्यों” संरक्षित करता है जो लावा प्रवाह खो देता है।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): एक सिस्टम क्या बन जाता है जब लावा परतें अनियंत्रित जमा होती हैं।

## संदर्भ और आगे पढ़ने के लिए

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III, और Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998। एक software विकास anti-pattern के रूप में Lava Flow का मूल वर्णन। <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Remove Dead Code और Speculative Generality smell। <https://refactoring.com/>
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004। अज्ञात कोड के आसपास इसे सुरक्षित रूप से बदलने के लिए पर्याप्त परीक्षण कैसे बनाएँ।
- Andrew Hunt और David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999। छोटे क्षय को फैलने से पहले ठीक करने के लिए “टूटी खिड़कियाँ” तर्क।
- Martin Fowler, “Technical Debt”, martinfowler.com। <https://martinfowler.com/bliki/TechnicalDebt.html>
- Pete Hodgson, “Feature Toggles (aka Feature Flags)”, martinfowler.com, 2017। toggles की संख्या को नियंत्रण में रखने पर सलाह शामिल। <https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia, “Lava flow (programming)”। <https://en.wikipedia.org/wiki/Lava_flow_(programming)>
- Wikipedia, “Dead code”। <https://en.wikipedia.org/wiki/Dead_code>
