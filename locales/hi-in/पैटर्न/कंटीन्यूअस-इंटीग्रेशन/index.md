---
title: कंटीन्यूअस इंटीग्रेशन
slug: कंटीन्यूअस-इंटीग्रेशन
category: devops
kind: pattern
summary: हर developer छोटे बदलावों को कम से कम प्रतिदिन एक साझा mainline में merge करता है, और एक स्वचालित build और test run मिनटों में हर merge को सत्यापित करता है।
aliases:
  - कंटीन्यूअस इंटीग्रेशन
  - सतत एकीकरण
  - सीआई
  - Continuous Integration
  - CI
tags:
  - devops
  - version-control
  - automated-testing
  - extreme-programming
related:
  - ट्रंक-आधारित-डेवलपमेंट
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिलीवरी
  - लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच
  - फ़ीचर-टॉगल
  - टेस्ट-पिरामिड
  - हर्मेटिक-टेस्ट
  - ब्रांच-बाय-एब्स्ट्रैक्शन
---
# कंटीन्यूअस इंटीग्रेशन

## सारांश

Continuous Integration (CI) हर developer के काम को एक साझा mainline में बार-बार, कम से कम दिन में एक बार, merge करने और हर merge को एक स्वचालित build और एक तेज़, स्व-परीक्षण suite से सत्यापित करने की प्रथा है। जब build टूटता है, इसे ठीक करना टीम की सर्वोच्च प्राथमिकता है। लाभ यह है कि integration एक कष्टदायक घटना होना बंद कर देता है और एक ग़ैर-घटना बन जाता है जो दिन में कई बार होती है।

## अन्य नाम

सीआई (CI)। कई लोग “CI” का उपयोग उस server या सर्विस के लिए भी करते हैं जो builds चलाती है (एक “CI tool”)। यह एक उपकरण है जो प्रथा का समर्थन करता है; सबके हफ़्ते-लंबी branches पर काम करते हुए एक चलाना continuous integration नहीं है।

## उद्देश्य

हर किसी के काम को हर दूसरे के काम के साथ integrated रखें ताकि टकराव, टूटे builds, और regressions प्रस्तुत होने के मिनटों में मिलें, जब वे छोटे, सस्ते, और लेखक के मन में अभी भी ताज़ा हों।

## समस्या

एक order प्रबंधन सिस्टम बनाती आठ की एक टीम की कल्पना करें। हर developer एक सुविधा लेता है, एक branch बनाता है, और इस पर दो या तीन हफ़्ते काम करता है। pricing engineer `Order.total` का नाम बदलकर `Order.grandTotal` करता है। inventory engineer एक नया reservation चरण जोड़ता है जो `Order.total` पढ़ता है। दोनों branches अलग-थलग build होती हैं और अपने tests पास करती हैं।

sprint के अंत में, सब merge करते हैं। merge conflicts सुलझाने में एक दिन लगता है। फिर build उन तरीक़ों से विफल होता है जिनका किसी ने अनुमान नहीं लगाया, क्योंकि दो बदलाव जो हर एक समझ में आते थे अब एक-दूसरे का खंडन करते हैं। हर branch पर पास हुए tests संयोजन पर विफल होते हैं। कोई नहीं जानता कि किसके बदलाव ने कौन सी विफलता पैदा की, इसलिए पूरी टीम “integration सप्ताह” एक साथ debug करने में बिताती है, और release फिसल जाती है। अगले sprint, लोग दर्द से बचने के लिए और भी लंबे समय तक branch करते हैं, जो अगले merge को बदतर बनाता है।

यह वह integration समस्या है जिसे [Extreme Programming](https://en.wikipedia.org/wiki/Extreme_programming) हल करने निकला। integration की लागत बदलाव के आकार से कहीं तेज़ी से बढ़ती है: दो छोटे diffs शायद ही कभी टकराते हैं, दो बड़े लगभग हमेशा, और कारण खोजने का समय अंतिम ज्ञात अच्छी state के बाद से बदली हर पंक्ति के साथ बढ़ता है।

## संदर्भ और प्रभावी कारक

- **merge दर्द विचलन के साथ बढ़ता है।** काम की दो पंक्तियाँ जितनी देर अलग रहती हैं, उतना अधिक वे भटकती हैं और उनका सामंजस्य उतना कठिन होता है।
- **feedback समय के साथ मूल्य खोता है।** एक commit के पाँच मिनट बाद रिपोर्ट की गई एक विफलता मुट्ठी भर पंक्तियों की ओर इशारा करती है। वही विफलता दो हफ़्ते बाद रिपोर्ट होने पर सैकड़ों की ओर इशारा करती है।
- **developers अलगाव चाहते हैं।** एक branch पर अकेले काम करना सुरक्षित लगता है और आपको किसी को परेशान किए बिना आधा-अधूरा काम commit करने देता है।
- **एक साझा mainline को अनुशासन चाहिए।** अगर कोई भी कुछ भी push कर सकता है, तो एक टूटी mainline सबको रोकती है।
- **tests में समय लगता है।** एक संपूर्ण suite आत्मविश्वास देता है, लेकिन एक 90-मिनट build बार-बार integration को अव्यावहारिक बनाता है।
- **अधूरी सुविधाओं को फिर भी merge होना होता है।** दैनिक integration का मतलब है कि अधूरी सुविधाओं का कोड उपयोगकर्ताओं के लिए तैयार होने से पहले mainline में उतरता है।

## समाधान

जल्दी और अक्सर integrate करें, और automation को तुरंत बताने दें कि integration काम किया या नहीं। Fowler का लेख मुख्य प्रथाओं को सूचीबद्ध करता है, जो एक छोटी सूची तक सिमटती हैं:

- **[version control](https://en.wikipedia.org/wiki/Version_control) में एक mainline रखें** जिसमें product बनाने के लिए ज़रूरी सब कुछ हो: source, tests, build scripts, schema migrations, और विन्यास।
- **build को स्वचालित करें** ताकि एक अकेला command एक साफ़ checkout से सिस्टम को compile, lint, और test करे ([build automation](https://en.wikipedia.org/wiki/Build_automation))।
- **build को स्व-परीक्षण बनाएँ।** एक हरे build का मतलब होना चाहिए कि software काम करता है, जिसके लिए एक सार्थक स्वचालित suite चाहिए।
- **हर कोई कम से कम प्रतिदिन mainline पर push करता है।** काम छोटी वृद्धियों में आता है, हर एक mainline को release योग्य छोड़ते हुए।
- **हर push एक build ट्रिगर करता है** एक साफ़, production-जैसी integration machine पर, केवल लेखक के laptop पर नहीं।
- **टूटे builds तुरंत ठीक करें।** एक लाल mainline एक line-रोको घटना है; पहले revert करें, बाद में debug करें।
- **build को तेज़ रखें।** लगभग दस मिनट या कम के एक commit build का लक्ष्य रखें, और धीमे tests को बाद के चरणों में ले जाएँ।
- **status दृश्य बनाएँ** ताकि सब जानें कि mainline स्वस्थ है या नहीं और कौन इसे ठीक कर रहा है।

प्रतिभागी हैं:

- **Developer workstation**: जहाँ आप push करने से पहले वही build स्थानीय रूप से चलाते हैं।
- **Mainline**: अकेली साझा branch जो वर्तमान सत्य का प्रतिनिधित्व करती है।
- **Integration build**: स्वचालित job जो हर push के बाद mainline checkout करता है और commit build चलाता है।
- **Test suite**: ज़्यादातर तेज़ unit tests, एक [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) के आकार में, [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/) के साथ ताकि परिणाम network या साझा state पर निर्भर न हों।
- **Team agreement**: सामाजिक अनुबंध कि एक टूटा build सबकी समस्या है और लाल रहते कोई और commits नहीं जोड़ता।

अधूरी सुविधाएँ एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे merge होती हैं या [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/) के साथ क्रमिक रूप से बनाई जाती हैं, इसलिए दैनिक merge करना आपको कभी उपयोगकर्ताओं को आधी सुविधा ship करने पर मजबूर नहीं करता।

## संरचना

```mermaid
sequenceDiagram
    participant Dev as Developer
    participant Main as Mainline
    participant CI as Integration build
    participant Team
    Dev->>Dev: pull latest mainline, run local build
    Dev->>Main: push small change
    Main->>CI: trigger build
    CI->>CI: compile, lint, unit tests (under 10 min)
    alt build green
        CI->>Team: mainline healthy
    else build red
        CI->>Team: alert: mainline broken
        Dev->>Main: revert or fix immediately
    end
```

loop छोटा है और दिन में कई बार दोहराया जाता है। आप pull करते हैं, स्थानीय रूप से build करते हैं, और एक छोटा बदलाव push करते हैं। integration build एक साफ़ machine पर संयोजन सत्यापित करता है। एक हरे परिणाम का मतलब है कि आपका काम integrated है और बाक़ी सब इसके ऊपर बनाएँगे। एक लाल परिणाम line रोकता है: लेखक मिनटों में revert या ठीक करता है, और कोई टूटे build के ऊपर असंबंधित काम push नहीं करता। [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) commit build पास होने के बाद चलने वाले धीमे चरणों के साथ इस loop को विस्तारित करता है।

## उदाहरण

integration build आमतौर पर एक CI सर्विस में विन्यस्त होता है, लेकिन जो तर्क मायने रखता है वह आपके repository में रहता है ताकि developers ठीक वही चीज़ स्थानीय रूप से चला सकें। यह TypeScript script एक order प्रबंधन सर्विस के लिए commit build है। यह हर चरण क्रम में चलाती है, पहली विफलता पर रुकती है, और एक समय बजट लागू करती है ताकि एक धीरे-धीरे बढ़ता build चुपचाप सहन किए जाने के बजाय नोटिस हो।

```typescript
// scripts/commit-build.ts
import { spawn } from "node:child_process";

interface BuildStep {
  name: string;
  command: string;
  args: string[];
}

interface StepResult {
  name: string;
  ok: boolean;
  durationMs: number;
}

const steps: BuildStep[] = [
  { name: "install", command: "npm", args: ["ci", "--no-audit"] },
  { name: "typecheck", command: "npx", args: ["tsc", "--noEmit"] },
  { name: "lint", command: "npx", args: ["eslint", "src", "--max-warnings=0"] },
  { name: "unit tests", command: "npx", args: ["vitest", "run", "--reporter=dot"] },
  { name: "migrations check", command: "node", args: ["scripts/check-migrations.js"] },
];

const BUDGET_MS = 10 * 60_000; // a commit build slower than this discourages frequent integration

function runStep(step: BuildStep): Promise<StepResult> {
  const started = performance.now();
  return new Promise((resolve) => {
    const child = spawn(step.command, step.args, { stdio: "inherit", env: { ...process.env, CI: "true" } });
    child.on("close", (code) =>
      resolve({ name: step.name, ok: code === 0, durationMs: performance.now() - started }),
    );
    child.on("error", () =>
      resolve({ name: step.name, ok: false, durationMs: performance.now() - started }),
    );
  });
}

async function main(): Promise<number> {
  const results: StepResult[] = [];
  for (const step of steps) {
    console.log(`\n=== ${step.name} ===`);
    const result = await runStep(step);
    results.push(result);
    if (!result.ok) break; // fail fast: the first red step is the useful one
  }

  const total = results.reduce((sum, r) => sum + r.durationMs, 0);
  console.table(results.map((r) => ({ step: r.name, ok: r.ok, seconds: (r.durationMs / 1000).toFixed(1) })));

  if (results.some((r) => !r.ok)) {
    console.error("Commit build FAILED. Fix or revert before pushing anything else.");
    return 1;
  }
  if (total > BUDGET_MS) {
    console.warn(`Commit build passed but took ${Math.round(total / 1000)} s, over the ${BUDGET_MS / 1000} s budget.`);
    return process.env.ENFORCE_BUILD_BUDGET === "true" ? 1 : 0;
  }
  console.log("Commit build green.");
  return 0;
}

process.exitCode = await main();
```

दूसरी script आदत के developer पक्ष को दर्ज करती है: नवीनतम mainline लाएँ, साबित करें कि संयोजन build होता है, और केवल तब push करें। इसे `npm run integrate` जैसी एक npm script से जोड़ें।

```typescript
// scripts/integrate.ts
import { execFileSync } from "node:child_process";

function git(...args: string[]): string {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

const status = git("status", "--porcelain");
if (status !== "") {
  console.error("Commit or stash your changes before integrating.");
  process.exit(1);
}

git("fetch", "origin", "main");
const behind = Number(git("rev-list", "--count", "HEAD..origin/main"));
if (behind > 0) {
  console.log(`Rebasing onto ${behind} new mainline commit(s)...`);
  git("rebase", "origin/main");
}

// Run the exact same build the integration server runs.
execFileSync("npx", ["tsx", "scripts/commit-build.ts"], { stdio: "inherit" });

git("push", "origin", "HEAD:main");
console.log("Integrated. Watch the mainline build until it goes green.");
```

जो टीमें pull requests के ज़रिए हर बदलाव की समीक्षा करती हैं वे pull requests को छोटा रखकर, उन्हें घंटों में merge करके, और merged परिणाम पर यह build चलाकर (कुछ hosting सर्विसें यह एक merge queue से करती हैं) वही प्रभाव पाती हैं। बात आवृत्ति और सत्यापन की है, सटीक Git commands की नहीं।

## कब उपयोग करें

- एक से अधिक व्यक्ति एक ही codebase बदलते हैं, और आप बड़े, देर से merges के लिए भुगतान करना बंद करना चाहते हैं।
- आप अक्सर release करना चाहते हैं, या कम से कम सक्षम होना। CI [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) की नींव है।
- आप एक साफ़ checkout से सिस्टम को स्वचालित रूप से build और test कर सकते हैं, या वहाँ पहुँचने में निवेश करने को तैयार हैं।
- regressions वर्तमान में देर से मिलते हैं, manual testers या उपयोगकर्ताओं द्वारा, और कोई नहीं कह सकता कि किस बदलाव ने उन्हें पैदा किया।
- आप [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) अपना रहे हैं और उस सुरक्षा जाल की ज़रूरत है जो एक साझा trunk को कार्यशील बनाता है।

## कब उपयोग न करें

- आपके पास भरोसे लायक कोई स्वचालित tests नहीं। एक build जो केवल compile करता है झूठा आत्मविश्वास देता है; एक छोटा, तेज़, सार्थक suite लिखकर शुरू करें, फिर निरंतर integrate करें।
- open source projects जहाँ योगदान अविश्वसनीय अजनबियों से आते हैं। CI जाँचों के साथ अल्पकालिक pull requests वहाँ सही मॉडल हैं, लेकिन हर योगदानकर्ता द्वारा दैनिक integration यथार्थवादी नहीं।
- एक अकेले developer द्वारा फेंकने योग्य prototypes या spikes, जहाँ integrate करने के लिए कोई और नहीं और कोड सप्ताह से नहीं बचेगा।
- “हम एक build server चलाते हैं” के label के रूप में। अगर branches हफ़्तों जीती हैं, तो एक CI tool जोड़ना आपको continuous integration नहीं देता; पहले [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/) आदत ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| merge conflicts छोटे रहते हैं और उन्हें पैदा करने वाले व्यक्ति द्वारा सुलझाए जाते हैं | एक तेज़, विश्वसनीय स्वचालित build और test suite में निवेश चाहिए |
| regressions मिनटों में मिलते हैं और एक छोटे बदलाव तक ट्रेस होते हैं | टीम अनुशासन माँगता है: लाल पर line रोकें, कभी टूटे build के ऊपर push न करें |
| mainline लगभग हमेशा एक कार्यशील state में है | अधूरी सुविधाएँ mainline में उतरती हैं और toggles या अमूर्तताओं से छिपानी होती हैं |
| साझा कोड एक साथ विकसित होता है, इसलिए codebase में refactoring सुरक्षित है | flaky tests जल्दी भरोसा घटाते हैं और उन्हें ठीक या अलग करना होगा |
| बार-बार, कम-जोखिम releases सक्षम करता है | build infrastructure codebase बढ़ने के साथ पैसा और ध्यान लेता है |

केंद्रीय तनाव अलगाव और integration के बीच है। अलगाव उत्पादक लगता है क्योंकि किसी और के बदलाव आपको बाधित नहीं करते, लेकिन यह केवल काम को मिलाने की लागत टालता है, और टाली लागत बढ़ती है। continuous integration दिन में कई बार छोटी integration लागतें चुकाना चुनता है बदले में कभी एक विशाल न चुकाने के। वह विकल्प तभी काम करता है जब integrate करना सस्ता हो, यही कारण है कि build गति और test विश्वसनीयता गौण चिंताएँ नहीं: वे तय करती हैं कि प्रथा बचती है या नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **build समय को एक बजट मानें।** एक dashboard पर commit build अवधि देखें। जब यह दस मिनट से आगे रेंगे, तो समानांतर करें, निर्भरताएँ cache करें, धीमे tests को एक बाद के चरण में बाँटें, या अनावश्यक tests हटाएँ।
- **flaky tests को जल्दी अलग करें।** एक test जो यादृच्छिक रूप से विफल होता है लोगों को लाल builds अनदेखा करना सिखाता है। इसे gating suite से बाहर ले जाएँ, एक ticket दर्ज करें, और इसे ठीक करें।
- **debug करने से पहले revert करें।** एक टूटे commit को revert करने में सेकंड लगते हैं और टीम को अनब्लॉक करता है। debugging लेखक की machine पर हो सकती है।
- **merged परिणाम पर build करें।** एक branch को अलग-थलग परखना integration नहीं। commit को वैसे build करें जैसा यह mainline पर मौजूद होगा, जो merge queues और “pre-merge on main” builds करते हैं।
- **build को ज़रूरी सब कुछ version करें**, डेटाबेस migrations ([वर्ज़न्ड डेटाबेस माइग्रेशन](../वर्ज़न्ड-डेटाबेस-माइग्रेशन/) देखें) और infrastructure परिभाषाओं सहित।
- **build को hermetic रखें।** निर्भरता संस्करण पिन करें, commit चरण में साझा test वातावरणों को कॉलों से बचें, और build को किसी भी साफ़ machine पर reproducible बनाएँ।
- **integration आवृत्ति मापें।** गिनें कि हर developer कितनी बार mainline में merge करता है। अगर उत्तर “साप्ताहिक” है, तो आपके पास एक CI server है, continuous integration नहीं।

## ज्ञात उपयोग

- एक्सट्रीम प्रोग्रामिंग ने 1990 के दशक के अंत में continuous integration को अपनी मुख्य प्रथाओं में से एक बनाया, और ThoughtWorks का CruiseControl एक शुरुआती समर्पित CI server था।
- गूगल एक अकेले साझा repository के विरुद्ध presubmit और post-submit testing चलाता है, जैसा *Software Engineering at Google* में वर्णित है।
- होस्टेड सर्विसें जैसे GitHub Actions, GitLab CI/CD, CircleCI, और Azure Pipelines, और Jenkins जैसे स्व-होस्टेड servers लाखों projects के लिए integration builds चलाते हैं।
- गिटहब और GitLab merge queues देते हैं जो हर बदलाव को उतरने से पहले नवीनतम mainline के विरुद्ध परखते हैं, जो भारी merge traffic के तहत mainline को हरा रखता है।

## संबंधित पैटर्न

- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): branching मॉडल जो दैनिक integration को स्वाभाविक बनाता है; CI वह सत्यापन loop है जो इसे सुरक्षित बनाता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): production की ओर बाद के, धीमे चरणों के साथ commit build को विस्तारित करता है।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): CI पर बनता है ताकि हर हरा mainline build एक release उम्मीदवार हो।
- [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/): वह anti-pattern जिसे CI बदलता है।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): अधूरे काम को उपयोगकर्ताओं तक पहुँचे बिना दैनिक merge होने देता है।
- [ब्रांच बाय एब्स्ट्रैक्शन](../ब्रांच-बाय-एब्स्ट्रैक्शन/): बड़े बदलावों को छोटे, हमेशा-कार्यशील चरणों में उतरने देता है।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): test आकार जो commit build को तेज़ रखता है।
- [हर्मेटिक टेस्ट](../हर्मेटिक-टेस्ट/): integration builds को नियतात्मक रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Martin Fowler, “Continuous Integration”, martinfowler.com, 2006, 2024 में काफ़ी संशोधित। <https://martinfowler.com/articles/continuousIntegration.html>
- Martin Fowler और Matthew Foemmel, “Continuous Integration” (मूल 2000 संस्करण), martinfowler.com। <https://martinfowler.com/articles/originalContinuousIntegration.html>
- Kent Beck और Cynthia Andres, *Extreme Programming Explained: Embrace Change*, दूसरा संस्करण, Addison-Wesley, 2004।
- Paul M. Duvall, Steve Matyas, और Andrew Glover, *Continuous Integration: Improving Software Quality and Reducing Risk*, Addison-Wesley, 2007।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 3, “Continuous Integration”। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 23, “Continuous Integration”। <https://abseil.io/resources/swe-book/html/ch23.html>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- DORA, “Capabilities: Continuous integration”। <https://dora.dev/capabilities/continuous-integration/>
- Microsoft, “What is Continuous Integration?”, Microsoft Learn। <https://learn.microsoft.com/en-us/devops/develop/what-is-continuous-integration>
- Wikipedia, “Continuous integration”। <https://en.wikipedia.org/wiki/Continuous_integration>
