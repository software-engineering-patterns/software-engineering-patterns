---
title: सिमेंटिक वर्ज़निंग
slug: सिमेंटिक-वर्ज़निंग
category: devops
kind: pattern
summary: हर release के संगतता वादे को एक MAJOR.MINOR.PATCH संस्करण संख्या में encode करें ताकि उपभोक्ता सुरक्षित और स्वचालित रूप से upgrade कर सकें।
aliases:
  - सिमेंटिक वर्ज़निंग
  - अर्थपूर्ण संस्करणीकरण
  - सेमवर
  - Semantic Versioning
  - SemVer
tags:
  - versioning
  - releases
  - dependencies
  - api-design
related:
  - api-वर्ज़निंग
  - api-डेप्रिकेशन
  - डिपेंडेंसी-हेल
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - टॉलरेंट-रीडर
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - पुनः-उपयोग-रिलीज़-समतुल्यता-सिद्धांत
  - मोनोरेपो
---
# सिमेंटिक वर्ज़निंग

## सारांश

Semantic Versioning एक library या API की हर release को एक तीन-भाग संख्या, MAJOR.MINOR.PATCH, देता है, और हर भाग को एक निश्चित अर्थ देता है: एक major वृद्धि संगतता तोड़ती है, एक minor वृद्धि पीछे की ओर संगत सुविधाएँ जोड़ती है, और एक patch वृद्धि interface बदले बिना bugs ठीक करती है। क्योंकि संख्या एक वादा बताती है, उपभोक्ता “2.4.0 या उससे ऊपर कोई भी 2.x” जैसी ranges घोषित कर सकते हैं और tooling को एक आश्चर्यजनक breaking बदलाव के डर के बिना सुधार और सुविधाएँ उठाने दे सकते हैं।

## अन्य नाम

सेमवर (SemVer)। यह योजना semver.org पर Semantic Versioning 2.0.0 विनिर्देश द्वारा परिभाषित है।

## उद्देश्य

एक release के संगतता प्रभाव को machine-पठनीय बनाएँ, ताकि उत्पादक breaking बदलावों को स्पष्ट रूप से संप्रेषित करें और उपभोक्ता सुरक्षित upgrades को स्वचालित कर सकें जबकि असुरक्षित वालों को अस्वीकार करें।

## समस्या

मान लें आपकी टीम `@acme/inventory-client` प्रकाशित करती है, एक TypeScript package जिसे हर order, fulfillment, और reporting सर्विस stock आरक्षित करने के लिए उपयोग करती है। releases तिथि द्वारा, या उस दिन जो सही लगा उसके द्वारा क्रमांकित होती हैं: 4.7, फिर 4.8, फिर 5.0 क्योंकि marketing ने माँगा, फिर 5.0.1 जिसने चुपचाप `reserve()` का नाम बदलकर `reserveStock()` कर दिया।

उपभोक्ता संख्या से नहीं बता सकते कि कौन से upgrades सुरक्षित हैं। कुछ टीमें ठीक संस्करण pin करती हैं और कभी upgrade नहीं करतीं, इसलिए वे एक rounding bug के एक महत्वपूर्ण सुधार से चूक जाती हैं जो stock को अधिक बेचता है। दूसरी “latest” पर तैरती हैं और रात 2 बजे टूटती हैं जब एक नाम बदला function एक minor release जैसे दिखने वाले में ship होता है। एक तीसरी सर्विस एक साझा reporting library के ज़रिए अप्रत्यक्ष रूप से client पर निर्भर है, जिसने एक अलग ठीक संस्करण pin किया, और अब package manager या तो दो प्रतियाँ install करता है या बिल्कुल हल करने से मना करता है। यह उलझन [dependency hell](https://en.wikipedia.org/wiki/Dependency_hell) है, और यह आपके जोड़े हर package के साथ बदतर होती है।

अंतर्निहित समस्या यह है कि एक संस्करण संख्या अधिकांश tooling द्वारा देखा जाने वाला एकमात्र संकेत है, और यहाँ यह संगतता के बारे में कोई जानकारी नहीं रखती।

## संदर्भ और प्रभावी कारक

- **उपभोक्ता बिना प्रयास के सुधार चाहते हैं।** सुरक्षा patches और bug सुधार एक नियमित update के साथ आने चाहिए, एक migration project नहीं।
- **उपभोक्ता सुविधाएँ चाहने से अधिक टूटने से डरते हैं।** अगर कोई भी upgrade उन्हें तोड़ सकता है, तो वे पूरी तरह upgrade करना बंद कर देते हैं।
- **उत्पादकों को विकसित होना है।** किसी को न तोड़ने के लिए हमेशा के लिए जमी एक library ऐसी ग़लतियाँ जमा करती है जिन्हें यह कभी ठीक नहीं कर सकती।
- **सकर्मक निर्भरताएँ बाधाओं को गुणा करती हैं।** एक package manager को एक संस्करण खोजना होगा जो graph में हर range को संतुष्ट करे; ठीक pins इसे लगभग असंभव बनाते हैं।
- **मनुष्य संगतता का ग़लत अनुमान लगाते हैं।** “breaking” क्या गिना जाता है यह सूक्ष्म है: एक response से एक वैकल्पिक field हटाना, एक type को सख़्त करना, या एक default बदलना सभी किसी को तोड़ सकते हैं।
- **tooling केवल संख्याएँ पढ़ता है।** range समाधान, स्वचालित update bots, और lockfiles सभी संस्करण strings पर काम करते हैं, इसलिए अर्थ को string में रहना होगा।

## समाधान

Semantic Versioning विनिर्देश द्वारा परिभाषित [software versioning](https://en.wikipedia.org/wiki/Software_versioning) परिपाटी अपनाएँ:

1. **एक सार्वजनिक API घोषित करें।** लिखें कि क्या शामिल है: निर्यात functions और types, HTTP endpoints, विन्यास keys, CLI flags, file प्रारूप। संस्करण संख्या केवल इस सतह के बारे में बोलती है।
2. **releases को MAJOR.MINOR.PATCH क्रमांकित करें।** पीछे की ओर संगत bug सुधारों के लिए PATCH बढ़ाएँ, पीछे की ओर संगत नई कार्यक्षमता (अप्रचलनों सहित) के लिए MINOR, और किसी भी असंगत बदलाव के लिए MAJOR। एक भाग बढ़ाना इसके दाईं ओर के भागों को शून्य पर reset करता है।
3. **कभी एक released संस्करण संशोधित न करें।** एक बार 2.4.1 प्रकाशित हो जाए, इसकी सामग्री निश्चित है। ग़लतियाँ एक नई release से ठीक करें।
4. **0.y.z को प्रारंभिक विकास मानें।** कुछ भी किसी भी समय बदल सकता है, और सार्वजनिक API को स्थिर नहीं माना जाना चाहिए। संस्करण 1.0.0 वह क्षण है जब आप वादा करना शुरू करते हैं।
5. **pre-release और build प्रत्यय उपयोग करें।** `3.0.0-rc.1` जैसी एक pre-release `3.0.0` से पहले क्रमित होती है और अस्थिरता का संकेत देती है। `+sha.5114f85` जैसा build metadata सूचनात्मक है और वरीयता की तुलना करते समय अनदेखा किया जाता है।

प्रतिभागी हैं:

- **Producer**: वह टीम जो package या API की स्वामी है और हर release के लिए वृद्धि तय करती है।
- **Public API contract**: वह दस्तावेज़ित सतह जिसका संस्करण वर्णन करता है।
- **Version number**: encoded वादा।
- **Consumer**: कोड जो package पर निर्भर है और एक स्वीकार्य range घोषित करता है।
- **Resolver**: package manager या update bot जो हर घोषित range को संतुष्ट करने वाले ठोस संस्करण चुनता है।

## संरचना

```mermaid
flowchart LR
    C[Change merged] --> K{Effect on public API?}
    K -- incompatible --> MA[Bump MAJOR<br/>reset MINOR and PATCH]
    K -- new, compatible --> MI[Bump MINOR<br/>reset PATCH]
    K -- fix only --> PA[Bump PATCH]
    K -- none --> NO[No release needed]
    MA --> PUB[Publish immutable version]
    MI --> PUB
    PA --> PUB
    PUB --> RES[Resolver matches consumer ranges]
    RES --> U1[Consumer on ^2.4.0 gets 2.x updates]
    RES --> U2[Consumer must opt in to 3.0.0]
```

हर बदलाव को घोषित सार्वजनिक API पर इसके प्रभाव द्वारा वर्गीकृत किया जाता है। वर्गीकरण वृद्धि तय करता है, वृद्धि एक नया अपरिवर्तनीय संस्करण उत्पन्न करती है, और resolvers उपभोक्ता की घोषित range उपयोग करके तय करते हैं कि वह संस्करण स्वचालित रूप से उठाया जाता है या नहीं। minor और patch releases अपने आप उपभोक्ताओं तक बहती हैं; एक major release तब तक प्रतीक्षा करती है जब तक हर उपभोक्ता migrate करना नहीं चुनता।

## उदाहरण

निम्नलिखित module Semantic Versioning के वे हिस्से लागू करता है जो एक release pipeline को चाहिए: आधिकारिक व्याकरण के साथ parsing, वरीयता की तुलना (pre-release नियमों सहित), एक caret range की जाँच जैसा npm इसकी व्याख्या करता है, और Conventional Commits शैली में लिखे commits से अगला संस्करण व्युत्पन्न करना।

```typescript
export interface SemVer {
  readonly major: number;
  readonly minor: number;
  readonly patch: number;
  readonly prerelease: readonly (string | number)[];
  readonly build: readonly string[];
}

// Grammar from semver.org, without named groups.
const SEMVER_PATTERN =
  /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parse(text: string): SemVer {
  const match = SEMVER_PATTERN.exec(text.trim());
  if (!match) throw new Error(`Not a semantic version: "${text}"`);
  const [, major, minor, patch, pre, build] = match;
  return {
    major: Number(major),
    minor: Number(minor),
    patch: Number(patch),
    prerelease: pre ? pre.split(".").map((id) => (/^\d+$/.test(id) ? Number(id) : id)) : [],
    build: build ? build.split(".") : [],
  };
}

export function format(v: SemVer): string {
  const pre = v.prerelease.length > 0 ? `-${v.prerelease.join(".")}` : "";
  const build = v.build.length > 0 ? `+${v.build.join(".")}` : "";
  return `${v.major}.${v.minor}.${v.patch}${pre}${build}`;
}

function compareIdentifiers(a: string | number, b: string | number): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "number") return -1; // numeric identifiers sort before alphanumeric ones
  if (typeof b === "number") return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

// Negative if a < b, zero if equal precedence, positive if a > b. Build metadata is ignored.
export function compare(a: SemVer, b: SemVer): number {
  const core = a.major - b.major || a.minor - b.minor || a.patch - b.patch;
  if (core !== 0) return Math.sign(core);

  const aPre = a.prerelease.length > 0;
  const bPre = b.prerelease.length > 0;
  if (!aPre || !bPre) return Number(bPre) - Number(aPre); // a release outranks its pre-releases

  const length = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < length; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    const result = compareIdentifiers(x, y);
    if (result !== 0) return Math.sign(result);
  }
  return 0;
}

// npm-style caret range: ^1.2.3 means >=1.2.3 <2.0.0, ^0.2.3 means >=0.2.3 <0.3.0.
export function satisfiesCaret(version: SemVer, base: SemVer): boolean {
  if (compare(version, base) < 0) return false;
  const sameCore =
    version.major === base.major && version.minor === base.minor && version.patch === base.patch;
  if (version.prerelease.length > 0 && !(base.prerelease.length > 0 && sameCore)) return false;
  if (base.major > 0) return version.major === base.major;
  if (base.minor > 0) return version.major === 0 && version.minor === base.minor;
  return version.major === 0 && version.minor === 0 && version.patch === base.patch;
}

export type ChangeKind = "breaking" | "feature" | "fix" | "internal";

export function classifyCommit(message: string): ChangeKind {
  const [header = "", ...body] = message.split("\n");
  const breakingFooter = body.some((line) => /^BREAKING[ -]CHANGE:/.test(line));
  if (/^\w+(\([^)]*\))?!:/.test(header) || breakingFooter) return "breaking";
  if (/^feat(\([^)]*\))?:/.test(header)) return "feature";
  if (/^fix(\([^)]*\))?:/.test(header)) return "fix";
  return "internal";
}

export function bump(current: SemVer, changes: readonly ChangeKind[]): SemVer {
  const fresh = { prerelease: [], build: [] };
  const { major, minor, patch } = current;
  if (changes.includes("breaking")) {
    // Before 1.0.0 nothing is promised; by convention breaking changes bump MINOR.
    return major === 0
      ? { ...fresh, major: 0, minor: minor + 1, patch: 0 }
      : { ...fresh, major: major + 1, minor: 0, patch: 0 };
  }
  if (changes.includes("feature")) return { ...fresh, major, minor: minor + 1, patch: 0 };
  if (changes.includes("fix")) return { ...fresh, major, minor, patch: patch + 1 };
  return current;
}
```

यहाँ बताया गया है कि inventory client का release job इसे कैसे उपयोग करता है, और एक उपभोक्ता की range कैसे प्रतिक्रिया करती है:

```typescript
const current = parse("2.4.1");
const commits = [
  "fix(stock): round reserved quantities down instead of up",
  "feat(stock): add reserveBatch() for multi-line orders",
  "docs: explain warehouse codes",
];

const next = bump(current, commits.map(classifyCommit));
console.log(format(next)); // "2.5.0"

// The order service declared "@acme/inventory-client": "^2.4.0".
const declared = parse("2.4.0");
console.log(satisfiesCaret(next, declared));               // true: picked up automatically
console.log(satisfiesCaret(parse("3.0.0"), declared));     // false: needs a deliberate upgrade
console.log(satisfiesCaret(parse("2.6.0-rc.1"), declared)); // false: pre-releases are opt-in
console.log(compare(parse("3.0.0-rc.2"), parse("3.0.0-rc.10")) < 0); // true: numeric comparison
```

ध्यान दें कि `rc.2` `rc.10` से पहले क्रमित होता है क्योंकि संख्यात्मक पहचानकर्ता संख्याओं के रूप में तुलना करते हैं। सादा string sorting इसे ग़लत करता है, जो release scripts में string तुलना के बजाय एक वास्तविक कार्यान्वयन उपयोग करने का एक कारण है।

## कब उपयोग करें

- आप एक library, SDK, plugin API, या CLI प्रकाशित करते हैं जिस पर दूसरी टीमें या जनता एक package manager के ज़रिए निर्भर हैं।
- उपभोक्ता संस्करण ranges घोषित करते हैं और ठोस संस्करण चुनने के लिए एक resolver पर निर्भर करते हैं।
- आप चाहते हैं कि स्वचालित update उपकरण patch और minor upgrades को आत्मविश्वास के साथ merge करें।
- आपको एक स्पष्ट, लागू करने योग्य नियम चाहिए कि कब एक migration guide और एक अप्रचलन खिड़की आवश्यक है।
- एक निर्भरता graph में कई packages को एक साझा निर्भरता के एक संगत संस्करण पर सहमत होना चाहिए।

## कब उपयोग न करें

- बिना प्रोग्रामेटिक उपभोक्ताओं वाले एक end-user application या एक website के लिए। कोई आपकी marketing site के विरुद्ध एक range हल नहीं करता; एक build संख्या या [calendar versioning](https://calver.org/) अधिक संप्रेषित करता है।
- उन packages के लिए जो एक [मोनोरेपो](../मोनोरेपो/) के अंदर lockstep में चलते हैं और कभी बाहर से उपभोग नहीं होते; वहाँ, commit hash ही संस्करण है।
- एक web API के लिए जहाँ आप deployment नियंत्रित करते हैं और clients एक संस्करण नहीं चुन सकते। साप्ताहिक बदलने वाली एक तीन-भाग संख्या के बजाय `/v2` जैसे स्पष्ट, लंबे जीवित संस्करणों के साथ [API वर्ज़निंग](../api-वर्ज़निंग/) उपयोग करें।
- जब आप वादा निभाने को तैयार नहीं। झूठ बोलने वाली एक SemVer संख्या एक तिथि से बदतर है, क्योंकि tooling इस पर भरोसा करता है।
- स्वतंत्र पाठकों और लेखकों वाले डेटा प्रारूपों या protocols के लिए, जहाँ आगे और पीछे की ओर संगतता नियम (एक [टॉलरेंट रीडर](../टॉलरेंट-रीडर/), schema विकास नियम) एक अकेली संख्या से अधिक मायने रखते हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| संगतता मनुष्यों और उपकरणों द्वारा पठनीय है | “breaking” क्या है यह तय करने के लिए विवेक और अनुशासन चाहिए |
| उपभोक्ता ranges के ज़रिए स्वचालित रूप से सुधार पाते हैं | व्यवहार बदलने वाला हर bug सुधार किसी के लिए breaking है (Hyrum का नियम) |
| resolvers साझा निर्भरताओं को deduplicate कर सकते हैं | major वृद्धियाँ एक ecosystem को असंगत द्वीपों में बाँट सकती हैं |
| migration guides और अप्रचलनों के लिए एक स्पष्ट trigger देता है | बड़ी, दुर्लभ major releases को प्रोत्साहित करता है जिन्हें अपनाना कष्टदायक है |
| व्यापक रूप से समझा; हर प्रमुख package manager द्वारा समर्थित | एक release की गुणवत्ता, प्रदर्शन, या सुरक्षा के बारे में कुछ नहीं कहता |

केंद्रीय तनाव ईमानदारी और सुविधा के बीच है। Hyrum का नियम देखता है कि पर्याप्त उपयोगकर्ताओं के साथ, आपके सिस्टम के हर अवलोकनीय व्यवहार पर कोई न कोई निर्भर होगा, इसलिए एक सख़्त पठन लगभग हर बदलाव को major बना देगा। जो उत्पादक बहुत बार major बढ़ाते हैं वे उपभोक्ताओं को major वृद्धियाँ अनदेखा करने या हमेशा के लिए pin करने का प्रशिक्षण देते हैं; जो बहुत कम बढ़ाते हैं वे minor releases में लोगों को तोड़ते हैं और भरोसा नष्ट करते हैं। व्यावहारिक समाधान सार्वजनिक API को संकीर्ण और स्पष्ट रूप से परिभाषित करना, इसे स्वचालित API diffing और [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) से परखना, और इसे [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) से विकसित करना है ताकि अधिकांश बदलाव योगात्मक और minor हों, हटाने अच्छी तरह घोषित majors में batched हों।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **वृद्धि को स्वचालित करें।** अगला संस्करण release समय पर एक संख्या टाइप करते मनुष्य के बजाय commit messages (Conventional Commits) या प्रति-बदलाव notes (जैसे Changesets उपकरण करता है) से व्युत्पन्न करें।
- **CI में सार्वजनिक API का diff करें।** एक TypeScript package की निर्यात type सतह निकालने वाले उपकरण एक build विफल कर सकते हैं जब एक हटाना या signature बदलाव एक major वृद्धि के साथ न हो।
- **एक minor में अप्रचलित करें, एक major में हटाएँ।** पुराने function को अप्रचलित चिह्नित करें, इसका प्रतिस्थापन ship करें, और इसे केवल अगले major पर हटाएँ। [API डेप्रिकेशन](../api-डेप्रिकेशन/) देखें।
- **majors के लिए pre-releases ship करें।** `3.0.0-rc.1` को एक अलग वितरण tag के तहत प्रकाशित करें ताकि शुरुआती अपनाने वाले बाक़ी सबको यह मिले बिना परख सकें।
- **एक changelog रखें।** प्रविष्टियों को Added, Changed, Deprecated, Removed, Fixed, और Security के तहत समूहित करें ताकि उपभोक्ता देख सकें कि एक वृद्धि में क्या है।
- **type-स्तरीय बदलावों पर नज़र रखें।** TypeScript में, एक parameter type संकीर्ण करना, एक return type चौड़ा करना, या एक वैकल्पिक property को आवश्यक बनाना breaking है भले ही runtime व्यवहार अपरिवर्तित हो।
- **0.x को जल्दी छोड़ें।** production सिस्टमों के आप पर निर्भर रहते वर्षों तक 0.y.z में रहना उपभोक्ताओं को कोई सुरक्षा नहीं देता। जब वास्तविक उपयोगकर्ता API पर निर्भर हों तो 1.0.0 release करें।
- **कभी फिर से प्रकाशित न करें।** अगर 2.4.1 टूटा था, तो 2.4.2 प्रकाशित करें। अधिकांश registries एक संस्करण overwrite करने से मना करती हैं, और आपको इसे एक सुविधा मानना चाहिए।

## ज्ञात उपयोग

- एनपीएम, यार्न, और पीएनपीएम caret (`^`) और tilde (`~`) ranges की Semantic Versioning के अनुसार व्याख्या करते हैं, `node-semver` library उपयोग करते हुए।
- कार्गो, Rust package manager, एक खाली संस्करण आवश्यकता को SemVer नियमों का पालन करती एक caret आवश्यकता मानता है।
- गो modules semantic version tags माँगते हैं, और major संस्करण 2 या उच्चतर पर एक module को अपने import पथ में major संस्करण शामिल करना होगा (“semantic import versioning”)।
- पीएचपी के लिए कंपोज़र और रूबी के लिए बंडलर SemVer-शैली ranges उपयोग करके निर्भरता बाधाएँ हल करते हैं।
- हेल्म charts स्वयं chart के लिए एक SemVer संस्करण रखते हैं।

## संबंधित पैटर्न

- [API वर्ज़निंग](../api-वर्ज़निंग/): एक network API के अनुबंध को version करता है; SemVer एक वितरित artifact को version करता है।
- [API डेप्रिकेशन](../api-डेप्रिकेशन/): वह प्रक्रिया जो हटानों को उन्हें करने वाली major release से पहले घोषित करती है।
- [डिपेंडेंसी हेल](../डिपेंडेंसी-हेल/): वह anti-pattern जिससे SemVer ranges एक resolver को बचने में मदद करती हैं।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): अधिकांश बदलावों को योगात्मक रखता है ताकि वे minor releases के रूप में ship हों।
- [टॉलरेंट रीडर](../टॉलरेंट-रीडर/): उपभोक्ताओं को योगात्मक बदलावों के प्रति लचीला बनाता है, ताकि minor releases वास्तव में सुरक्षित हों।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): सत्यापित करता है कि एक release ज्ञात उपभोक्ताओं को नहीं तोड़ती, tests के साथ संख्या का समर्थन करते हुए।
- [पुनः उपयोग-रिलीज़ समतुल्यता सिद्धांत](../पुनः-उपयोग-रिलीज़-समतुल्यता-सिद्धांत/): पुन: उपयोग की इकाई release की इकाई है, जिसे एक संस्करण संख्या मिलती है।
- [मोनोरेपो](../मोनोरेपो/): एक विकल्प जहाँ आंतरिक उपभोक्ता हमेशा head के विरुद्ध build करते हैं, संस्करण ranges की ज़रूरत घटाते हुए।

## संदर्भ और आगे पढ़ने के लिए

- Tom Preston-Werner, “Semantic Versioning 2.0.0”। विनिर्देश, आधिकारिक regular expression सहित। <https://semver.org/spec/v2.0.0.html>
- npm Docs, “About semantic versioning”। <https://docs.npmjs.com/about-semantic-versioning>
- npm, `node-semver`, npm द्वारा उपयोग ranges का संदर्भ कार्यान्वयन। <https://github.com/npm/node-semver>
- Conventional Commits 1.0.0, एक commit message परिपाटी जो SemVer वृद्धियों पर map होती है। <https://www.conventionalcommits.org/en/v1.0.0/>
- Olivier Lacan, “Keep a Changelog” 1.1.0। <https://keepachangelog.com/en/1.1.0/>
- Russ Cox, “Semantic Import Versioning”, research!rsc, 2018। <https://research.swtch.com/vgo-import>
- Hyrum Wright, “Hyrum's Law”। <https://www.hyrumslaw.com/>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 21, “Dependency Management”। <https://abseil.io/resources/swe-book>
- Calendar Versioning, applications और समय-आधारित releases के लिए एक वैकल्पिक योजना। <https://calver.org/>
- Wikipedia, “Software versioning”। <https://en.wikipedia.org/wiki/Software_versioning>
