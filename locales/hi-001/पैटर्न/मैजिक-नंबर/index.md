---
title: मैजिक नंबर
slug: मैजिक-नंबर
category: code-smells
kind: code-smell
summary: कोड में एक अस्पष्ट संख्यात्मक literal जिसका अर्थ, उत्पत्ति, और अन्य मानों से संबंध पाठक को अनुमान लगाना पड़ता है।
aliases:
  - जादुई संख्या
  - मैजिक नंबर
  - जादुई लिटरल
  - अनाम संख्यात्मक स्थिरांक
  - Magic Number
  - Magic Literal
  - Unnamed Numerical Constant
tags:
  - readability
  - maintainability
  - refactoring
  - code-quality
related:
  - मैजिक-लिटरल-बदलें
  - हार्ड-कोडिंग
  - प्रिमिटिव-ऑब्सेशन
  - रहस्यमय-नाम
  - डुप्लिकेट-कोड
  - शॉटगन-सर्जरी
  - वैल्यू-ऑब्जेक्ट
  - वेरिएबल-निकालें
---
# मैजिक नंबर

## सारांश

एक [magic number](https://en.wikipedia.org/wiki/Magic_number_(programming)) एक संख्यात्मक literal है जो बिना नाम या स्पष्टीकरण के कोड में दिखता है: `if (attempts > 3)`, `price * 0.0825`, `setTimeout(poll, 86400000)`। computer को परवाह नहीं, लेकिन हर मानव पाठक को पता लगाना पड़ता है कि संख्या का क्या मतलब है, यह कहाँ से आई, और क्या कहीं और वही संख्या वही अवधारणा है। इसे एक अच्छी तरह नामित [constant](https://en.wikipedia.org/wiki/Constant_(computer_programming)), या एक समृद्ध type से बदलें, ताकि कोड कहे कि इसका क्या मतलब है और मान ठीक एक स्थान पर रहे। वही तर्क status codes और role नामों जैसे “जादुई strings” पर लागू होता है; इलाज के लिए Fowler की refactoring को इसी कारण से Replace Magic Literal कहा जाता है।

## लक्षण

- 0, 1, और स्पष्ट पहचान मानों के अलावा literals शर्तों और अंकगणित के अंदर दिखते हैं: `0.2`, `7`, `1440`, `4096`।
- वही literal कई files में दिखता है, और आप नहीं बता सकते कि क्या हर घटना का मतलब एक ही चीज़ है। क्या यह `30` दिनों में trial अवधि है, minutes में session timeout, या page आकार?
- संख्या के बगल में एक टिप्पणी इसे समझाती है: `// 15 minutes`। टिप्पणी एक नाम है जो बाहर निकलने का प्रयास कर रहा है।
- दो literals गुप्त रूप से संबंधित हैं (एक स्थान पर `60 * 60 * 24`, दूसरे में `86400`) और केवल एक update होता है।
- एक code review पूछता है “यह संख्या कहाँ से आती है?” और कोई नहीं जानता।
- linters इसे चिह्नित करते हैं: ESLint का `no-magic-numbers` नियम (और इसका typescript-eslint विस्तार) एक अनुमत सूची के बाहर संख्यात्मक literals की रिपोर्ट करता है।

## यह नुकसानदेह क्यों है

**यह इरादा छिपाता है।** `if (score < 580)` किसी के लिए भी अर्थहीन है जो पहले से domain नहीं जानता। `if (score < SUBPRIME_CREDIT_SCORE_CUTOFF)` स्वयं को समझाता है, और पाठक को खोजने और business से पूछने के लिए एक शब्द देता है।

**यह असंगत बदलाव को आमंत्रित करता है।** जब एक tax दर, एक retry सीमा, या एक timeout बदलता है, कोई literal खोजता है और जो घटनाएँ वे पाते हैं उन्हें संपादित करता है। वे उन घटनाओं को भी संपादित करते हैं जो संयोग से मान साझा करती हैं लेकिन कुछ और मतलब रखती हैं, और वे अलग तरह से लिखी घटनाओं को छोड़ देते हैं (`0.25` बनाम `25 / 100`)। यह एक search box के साथ [शॉटगन सर्जरी](../शॉटगन-सर्जरी/) है, और यह bugs उत्पन्न करता है जो बदलाव से पहले लिखे हर परीक्षण को पास करते हैं।

**यह इकाइयाँ छिपाता है।** एक timeout को पास किया गया एक ख़ाली `5000` milliseconds या seconds हो सकता है। इकाई भ्रम software में bugs के सबसे महँगे वर्गों में से एक है, और एक magic number पाठक को जाँचने के लिए कुछ नहीं देता।

**यह संयोग को अर्थ के साथ मिलाता है।** दो अलग नियम जो दोनों `30` का उपयोग करते हैं संबंधित दिखते हैं जब वे नहीं हैं, और दो नियम जिन्हें हमेशा सहमत होना चाहिए असंबंधित दिखते हैं जब उनमें से एक ग़लती से `29` लिखा जाता है।

**यह परीक्षण और tuning को रोकता है।** एक अभिव्यक्ति में दबी एक सीमा को एक परीक्षण द्वारा संदर्भित नहीं किया जा सकता, और इसे खोजने के लिए पूरा function पढ़े बिना समायोजित नहीं किया जा सकता।

## कारण

- **जब अर्थ आपके दिमाग़ में हो तब कोड लिखना।** जब आप इसे type करते हैं तो आप जानते हैं कि 0.0825 स्थानीय sales tax दर है। अगला पाठक नहीं जानता।
- **specifications या spreadsheets से सूत्र कॉपी करना** शब्दों के नामों को साथ लाए बिना।
- **छोटे, त्वरित सुधार।** “सीमा 3 से 5 करें” एक-अक्षर संपादन के रूप में सबसे आसान है।
- **स्थिरांकों के लिए कोई घर नहीं।** अगर codebase में domain नीतियों के लिए कोई स्पष्ट module नहीं है, तो लोग literal वहाँ रखते हैं जहाँ उन्हें ज़रूरत है।
- **बुरे नाम नामकरण को हतोत्साहित करते हैं।** जिन टीमों ने `const FIVE = 5` देखा है वे निष्कर्ष निकालती हैं कि स्थिरांक कुछ नहीं जोड़ते। वहाँ समस्या नाम थी, अभ्यास नहीं।
- **configuration को कोड के रूप में मानना।** मान जो प्रति environment configurable होने चाहिए inline type किए जाते हैं, जो [हार्ड कोडिंग](../हार्ड-कोडिंग/) anti-pattern में बहता है।

## उदाहरण

एक subscription billing module तय करता है कि विफल card charges को कब retry करना है, एक account को कब निलंबित करना है, और कितना tax जोड़ना है।

```typescript
interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (sub.failedCharges >= 4) return null;
  const delay = 2 ** sub.failedCharges * 3600000;
  return new Date(now.getTime() + Math.min(delay, 86400000));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null) return false;
  return sub.failedCharges >= 4 && now.getTime() - sub.lastFailureAt.getTime() > 604800000;
}

export function invoiceTotalCents(sub: Subscription): number {
  const rate = sub.region === "CA" ? 0.0725 : sub.region === "NY" ? 0.04 : 0.0625;
  return Math.round(sub.planPriceCents * (1 + rate));
}
```

प्रश्न जिनका एक समीक्षक को इस पर भरोसा करने से पहले उत्तर देना होगा: क्या `nextRetryAt` में `4` `shouldSuspend` में `4` जैसा ही नियम है? (यह है: “चार विफलताओं के बाद retry करना बंद करें और निलंबित करें”, लेकिन कोड ऐसा नहीं कहता।) `3600000` और `604800000` किन इकाइयों में हैं? (एक घंटा और सात दिन, milliseconds में।) क्या होता है जब product एक दस-दिन grace period चाहता है: क्या किसी को याद है कि `604800000` बदलने वाली संख्या है? और क्या वे tax दरें राज्य दरें, संयुक्त दरें, या कुछ ऐसा है जिसे finance टीम को हर जनवरी update करना होगा?

यहाँ नामों, इकाइयों, और हर नीति के लिए एक घर के साथ वही तर्क है:

```typescript
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const dunningPolicy = {
  maxFailedCharges: 4,
  firstRetryDelayMs: 1 * MS_PER_HOUR,
  maxRetryDelayMs: 1 * MS_PER_DAY,
  gracePeriodMs: 7 * MS_PER_DAY,
} as const;

// Base state sales tax rates; finance reviews these each January.
export const STATE_SALES_TAX_RATE = {
  CA: 0.0725,
  NY: 0.04,
  TX: 0.0625,
} as const satisfies Record<Subscription["region"], number>;

interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

const retriesExhausted = (sub: Subscription): boolean =>
  sub.failedCharges >= dunningPolicy.maxFailedCharges;

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (retriesExhausted(sub)) return null;
  const backoffMs = dunningPolicy.firstRetryDelayMs * 2 ** sub.failedCharges;
  return new Date(now.getTime() + Math.min(backoffMs, dunningPolicy.maxRetryDelayMs));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null || !retriesExhausted(sub)) return false;
  return now.getTime() - sub.lastFailureAt.getTime() > dunningPolicy.gracePeriodMs;
}

export function invoiceTotalCents(sub: Subscription): number {
  return Math.round(sub.planPriceCents * (1 + STATE_SALES_TAX_RATE[sub.region]));
}

// Usage
const sub: Subscription = {
  id: "sub_42", planPriceCents: 1999, failedCharges: 2,
  lastFailureAt: new Date("2026-03-01T09:00:00Z"), region: "NY",
};
console.log(nextRetryAt(sub, new Date("2026-03-01T10:00:00Z"))); // four hours later
console.log(invoiceTotalCents(sub)); // 2079
```

पठनीयता से परे तीन चीज़ें सुधरीं। साझा नियम “चार विफलताएँ” का अब एक नाम है, इसलिए retry तर्क और निलंबन तर्क अलग नहीं बह सकते। अवधियाँ नामित इकाइयों से बनी हैं, इसलिए `7 * MS_PER_DAY` एक नज़र में जाँचने योग्य है। और tax table region type के साथ `satisfies` का उपयोग करती है, इसलिए दर के बिना एक region जोड़ना चुपचाप Texas पर गिरने के बजाय compile में विफल होता है, जैसा nested ternary ने किया।

नामित मान कहाँ रहने चाहिए इस पर एक शब्द। एक अकेली `constants.ts` file का विरोध करें जो application में हर संख्या इकट्ठा करती है। यह एक कबाड़ दराज़ में बदल जाती है जहाँ `MAX_RETRIES`, `PAGE_SIZE`, और `VAT_RATE` बिना स्वामी के साथ-साथ बैठते हैं, और यह एक import के ज़रिए असंबंधित modules को जोड़ती है। हर स्थिरांक को उस नीति के बगल में रखें जिससे यह संबंधित है (dunning module `dunningPolicy` का स्वामी है, tax module दर table का स्वामी है), और इसे केवल तभी export करें जब अन्य modules को वास्तव में ज़रूरत हो। जब एक मान का engineering के बाहर एक स्वामी है, जैसे tax दरों के लिए finance, तो एक छोटी टिप्पणी में ऐसा कहें और विचार करें कि क्या यह उस data में होना चाहिए जिसे स्वामी update कर सकता है।

ध्यान दें कि क्या नामित नहीं किया गया। `2 ** sub.failedCharges` में `2` exponential backoff का आधार है, और `1 + rate` में `1` अंकगणितीय पहचान है। उन्हें `TWO` और `ONE` नाम देना अर्थ नहीं, शोर जोड़ेगा। एक अच्छा स्थिरांक नाम मान की भूमिका का वर्णन करता है, कभी इसके अंकों का नहीं।

## मददगार रीफ़ैक्टरिंग

- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): प्रत्यक्ष इलाज। एक नामित स्थिरांक प्रस्तुत करें, फिर हर घटना को बदलें जिसका मतलब एक ही चीज़ है, अंधा search और replace करने के बजाय हर एक को जाँचते हुए।
- [वेरिएबल निकालें](../वेरिएबल-निकालें/): जब एक literal एक अभिव्यक्ति का भाग है, तो मध्यवर्ती परिणाम को नाम देना अक्सर literal को भी नाम देता है।
- [प्रिमिटिव को ऑब्जेक्ट से बदलें](../प्रिमिटिव-को-ऑब्जेक्ट-से-बदलें/): जब संख्या इकाइयाँ या नियम ले जाती है (धन, अवधियाँ, प्रतिशत), `Duration` या `Money` जैसा एक [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/) इकाई errors का एक पूरा वर्ग हटाता है। [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/) देखें।
- [पैरामीटर ऑब्जेक्ट लाएँ](../पैरामीटर-ऑब्जेक्ट-लाएँ/): जब कई संबंधित सीमाएँ एक साथ यात्रा करती हैं, तो उन्हें समूहित करें, जैसे ऊपर `dunningPolicy` करता है।
- मान को configuration में ले जाएँ जब यह प्रति environment या ग्राहक भिन्न होना चाहिए, या operators द्वारा बिना deploy के बदला जाना चाहिए।

## कब उपयोग करें

एक literal को inline छोड़ना एक उचित विकल्प है जब:

- **मान संदर्भ में स्वयं स्पष्ट है**: शुरुआती मानों या वृद्धियों के रूप में 0 और 1, आधा या दोगुना करने के लिए 2, एक प्रतिशत रूपांतरण में 100, `hours / 24` में 24 जब वेरिएबल पहले से नामित है।
- **लिटरल स्वयं परिभाषा है**, जैसे स्थिरांक घोषणा के अंदर, एक लुकअप टेबल, या एक परीक्षण फ़िक्स्चर जहाँ ठोस मान ही बिंदु है (`expect(total).toBe(2079)`)।
- **संख्या एक गणितीय सूत्र से आती है** जिसे पाठक इसके मानक रूप में पहचानेंगे, और हर गुणांक को नाम देना इसे धुँधला कर देगा।
- **मान एक बार दिखता है, एक फ़ंक्शन में जिसका नाम पहले से इसे समझाता है**, जैसे `% 4`, `% 100`, और `% 400` के साथ `isLeapYear`।
- **एक संदर्भ के बगल में एक बार उपयोग किए प्रोटोकॉल या फ़ॉर्मेट स्थिरांक**, जैसे विनिर्देश खंड का हवाला देने वाली टिप्पणी के साथ एक पार्सर में एक बाइट ऑफ़सेट।

## कब उपयोग न करें

मान को नाम दें जब:

- यह एक business नियम encode करता है: एक कीमत, शुल्क, tax दर, सीमा, threshold, retry गिनती, या grace period।
- इसकी इकाइयाँ हैं, विशेष रूप से समय, धन, या data आकार।
- यह एक से अधिक बार दिखता है, या कहीं और किसी अन्य literal से संबंधित है।
- कोई इसे बदलने के लिए कहेगा इसकी संभावना है।
- इसका अर्थ केवल इस पंक्ति को पढ़ने वाले एक नए टीम सदस्य के लिए स्पष्ट नहीं है।
- यह सुरक्षा या सुरक्षितता व्यवहार को नियंत्रित करता है, जैसे lockout प्रयास, token जीवनकाल, या rate सीमाएँ।

## संबंधित पैटर्न

- [मैजिक लिटरल बदलें](../मैजिक-लिटरल-बदलें/): वह refactoring जो इस smell को ठीक करती है।
- [हार्ड कोडिंग](../हार्ड-कोडिंग/): उन मानों को embed करने का व्यापक anti-pattern जो configuration या data में होने चाहिए। एक नामित स्थिरांक एक magic number को ठीक करता है लेकिन फिर भी hard-coded हो सकता है; दोनों समस्याएँ अलग हैं और कभी-कभी अलग सुधार चाहिए।
- [रहस्यमय नाम](../रहस्यमय-नाम/): एक magic number चरम मामला है, बिल्कुल भी बिना नाम का एक मान।
- [प्रिमिटिव ऑब्सेशन](../प्रिमिटिव-ऑब्सेशन/): धन और अवधियों के लिए ख़ाली संख्याएँ एक साथ दोनों smells हैं।
- [डुप्लिकेट कोड](../डुप्लिकेट-कोड/) और [शॉटगन सर्जरी](../शॉटगन-सर्जरी/): दोहराए magic numbers मान बदलने पर जिसमें बदल जाते हैं।
- [वैल्यू ऑब्जेक्ट](../वैल्यू-ऑब्जेक्ट/): एक type जो एक मात्रा को उसकी इकाई और नियमों के साथ ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Steve McConnell, *Code Complete*, दूसरा संस्करण, Microsoft Press, 2004। मूलभूत data types के इसके उपचार में magic numbers से बचने पर चर्चा करता है।
- Brian W. Kernighan और Rob Pike, *The Practice of Programming*, Addison-Wesley, 1999। शैली पर इसके अध्याय में magic numbers पर चर्चा करता है।
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, दूसरा संस्करण, Addison-Wesley, 2018। Replace Magic Literal का वर्णन करता है। <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, refactorings का online catalog। <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008। magic numbers को नामित स्थिरांकों से बदलने की सिफ़ारिश करता है।
- ESLint दस्तावेज़ीकरण, “no-magic-numbers” नियम। <https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint दस्तावेज़ीकरण, “no-magic-numbers” नियम। <https://typescript-eslint.io/rules/no-magic-numbers/>
- Wikipedia, “Magic number (programming)”। <https://en.wikipedia.org/wiki/Magic_number_(programming)>
