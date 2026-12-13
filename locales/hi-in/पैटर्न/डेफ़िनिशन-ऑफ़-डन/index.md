---
title: डेफ़िनिशन ऑफ़ डन
slug: डेफ़िनिशन-ऑफ़-डन
category: organizational
kind: pattern
summary: गुणवत्ता मानदंडों की एक स्पष्ट, साझा checklist पर सहमत हों जिसे काम का हर टुकड़ा किसी के इसे done कहने से पहले पूरा करे।
aliases:
  - पूर्णता की परिभाषा
  - डन की परिभाषा
  - डीओडी
  - पूर्णता मानदंड
  - Definition of Done
  - DoD
  - Done Criteria
tags:
  - agile
  - scrum
  - quality
  - process
related:
  - यूज़र-स्टोरी
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-इंटीग्रेशन
  - कोड-रिव्यू
  - बिहेवियर-ड्रिवन-डेवलपमेंट
  - टाइमबॉक्सिंग
  - वर्क-इन-प्रोग्रेस-सीमा
  - स्मोक-टेस्ट
---
# डेफ़िनिशन ऑफ़ डन

## सारांश

एक Definition of Done (DoD) गुणवत्ता मानदंडों की एक छोटी, स्पष्ट सूची है जिसे एक टीम हर काम मद पर उसके पूर्ण गिने जाने से पहले लागू करती है: उदाहरण के लिए, कोड समीक्षित, परीक्षण पास, दस्तावेज़ीकरण अद्यतन, staging पर deployed। यह product पर काम करने वाले हर किसी द्वारा साझा है और story से story नहीं बदलती। इसका उद्देश्य “done” को हर किसी के लिए एक ही चीज़ का मतलब बनाना है, ताकि समाप्त काम वास्तव में release योग्य हो और इसके पीछे कोई छिपा काम न घिसटे।

## अन्य नाम

डीओडी (DoD), पूर्णता मानदंड (done criteria)। [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management)) में, Definition of Done औपचारिक रूप से Increment से जुड़ी प्रतिबद्धता है।

## उद्देश्य

समाप्त काम के लिए गुणवत्ता मानदंड को स्पष्ट, साझा, और सुसंगत बनाएँ, ताकि प्रगति reports ईमानदार हों, increments release योग्य हों, और अधूरा काम चुपचाप [technical debt](https://en.wikipedia.org/wiki/Technical_debt) के रूप में जमा न हो।

## समस्या

एक पुनरावृत्ति के अंत में, एक payments dashboard बनाने वाली टीम आठ stories done रिपोर्ट करती है। product स्वामी उनमें से तीन release करने की कोशिश करते हैं और पाते हैं कि एक के पास अपने त्रुटि पथों के लिए कोई परीक्षण नहीं, एक कभी एक developer के laptop से आगे deploy नहीं हुई, और एक ने reference दस्तावेज़ीकरण अद्यतन किए बिना सार्वजनिक API बदल दिया जिस पर partner integrators निर्भर हैं। developers आश्चर्यचकित हैं: उनके लिए, “done” का मतलब था “कोड मेरी branch पर काम करता है और pull request merge हो गया”।

किसी ने झूठ नहीं बोला। हर व्यक्ति के पास done की एक निजी, उचित परिभाषा थी। developer ने कोड के बारे में सोचा, tester ने परीक्षण कवरेज के बारे में, product स्वामी ने कुछ ऐसा जिसे ग्राहक उपयोग कर सकें। उन परिभाषाओं के बीच का अंतर वास्तविक काम है (परीक्षण, दस्तावेज़ीकरण, deployment, सुरक्षा समीक्षा) जिसकी किसी ने योजना नहीं बनाई और जिसे release दिन तक कोई नहीं देखता। यह sprint दर sprint “अधूरे काम” के रूप में जमा होता है, और एक release अज्ञात आकार का एक स्थिरीकरण project बन जाता है।

## संदर्भ और प्रभावी कारक

- **“Done” अस्पष्ट है।** विभिन्न भूमिकाएँ स्वाभाविक रूप से विभिन्न अंतिम बिंदुओं के बारे में सोचती हैं।
- **छिपा काम योजना को विकृत करता है।** अगर velocity उन मदों को गिनती है जिन्हें अभी भी परीक्षण और deployment चाहिए, तो पूर्वानुमान कल्पना हैं।
- **गुणवत्ता दबाव एक timebox के अंत में चरम पर होता है।** एक स्पष्ट मानदंड के बिना, परीक्षण और दस्तावेज़ीकरण पहली चीज़ें हैं जो कटती हैं।
- **checklists नौकरशाही बन सकती हैं।** तीस मदों की एक सूची जिसे कोई नहीं पढ़ता उन पाँच से बदतर है जिनका हर कोई सम्मान करता है।
- **क्षमताएँ समय के साथ बढ़ती हैं।** एक टीम जो अभी स्वचालित रूप से deploy नहीं कर सकती आज “production में deployed” शामिल नहीं कर सकती, लेकिन इसकी आकांक्षा करनी चाहिए।
- **कई टीमें, एक product।** जब कई टीमें एक release में योगदान देती हैं, उनकी परिभाषाएँ संगत होनी चाहिए वरना integration विफल होता है।

## समाधान

एक टीम के रूप में, वे मानदंड लिखें जिन्हें हर increment को संतुष्ट करना होगा, सूची को दृश्यमान बनाएँ, और इसे बिना अपवाद हर मद पर लागू करें। Definition of Done को पूरा न करने वाला काम done नहीं है: यह प्रदर्शित नहीं होता, गिना नहीं जाता, और release नहीं होता। 2020 Scrum Guide के तहत, Definition of Done को पूरा न करने वाली एक मद release या Sprint Review में प्रस्तुत नहीं की जा सकती, और भविष्य के विचार के लिए Product Backlog में लौटती है।

प्रतिभागी हैं:

- **Definition of Done**: मानदंडों की एक छोटी, विशिष्ट सूची, आदर्श रूप से जाँचने योग्य, जो सभी काम मदों पर लागू होती है। सामान्य प्रविष्टियाँ code review, स्वचालित परीक्षण, static analysis, दस्तावेज़ीकरण, सुरक्षा जाँचें, और एक दिए परिवेश में deployment कवर करती हैं।
- **टीम**: परिभाषा की स्वामी है और इसे बनाए रखती है, और ख़ुद को इस पर रखती है। जब एक संगठन के पास एक मानक Definition of Done है, Scrum Guide इसे वह न्यूनतम मानती है जिसका टीमों को पालन करना होगा।
- **स्वीकृति मानदंड**: प्रति-मद स्थितियाँ जो वर्णन करती हैं कि एक विशिष्ट [यूज़र स्टोरी](../यूज़र-स्टोरी/) को *क्या* करना होगा। Definition of Done उस *गुणवत्ता मानदंड* का वर्णन करती है जो हर मद पर लागू होता है। एक मद तब done है जब यह दोनों को पूरा करती है।
- **स्वचालन**: [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) और [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) जाँचें जो जितने संभव मानदंड यांत्रिक रूप से लागू करती हैं।
- **Retrospective**: नियमित क्षण जहाँ टीम अपनी क्षमताओं के बढ़ने के साथ परिभाषा को मज़बूत करती है।

### यह अपने पड़ोसियों से कैसे भिन्न है

स्वीकृति मानदंड और [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/) परिदृश्य प्रति-story हैं; Definition of Done सार्वभौमिक है। एक deployment pipeline के गुणवत्ता gates एक Definition of Done के हिस्सों का स्वचालित *प्रवर्तन* हैं, लेकिन परिभाषा उन चीज़ों को भी कवर करती है जिन्हें कोई pipeline नहीं जाँचती, जैसे एक product स्वामी की समीक्षा या एक अद्यतन runbook। [कोड रिव्यू](../कोड-रिव्यू/) आमतौर पर सूची पर एक मद है। कुछ टीमें एक “definition of ready” भी रखती हैं जो वर्णन करती है कि एक मद शुरू करने के लिए कब पर्याप्त स्पष्ट है; यह काम में प्रवेश को नियंत्रित करती है, जबकि Definition of Done निकास को नियंत्रित करती है।

## संरचना

```mermaid
flowchart LR
    S[Story with acceptance criteria] --> W[Work]
    W --> A{Acceptance criteria met?}
    A -- no --> W
    A -- yes --> D{Definition of Done met?}
    D -- no --> W
    D -- yes --> I[Part of the releasable increment]
    DoD[Shared Definition of Done] -. applies to every item .-> D
    CI[Pipeline checks] -. automate part of .-> D
```

हर story अपने स्वीकृति मानदंड रखती है, लेकिन उसी Definition of Done gate से गुज़रती है। स्वचालित pipeline जाँचें अधिकांश मानदंड संतुष्ट करती हैं; कुछ मानव निर्णय रहते हैं। केवल दोनों gates पार करने वाली मदें increment में शामिल होती हैं। प्रतिक्रिया तीर काम की ओर वापस चलते हैं, कभी “अपवादों के साथ done” की ओर आगे नहीं।

## उदाहरण

एक Definition of Done को ईमानदार रखने का एक व्यावहारिक तरीका इसे data के रूप में encode करना और pipeline में जितना संभव हो इसका मूल्यांकन करना है। यह TypeScript payments टीम की परिभाषा को नामित मानदंडों की एक सूची के रूप में व्यक्त करता है, कुछ स्वचालित और कुछ को एक दर्ज मानव sign-off चाहिए।

```typescript
interface ChangeEvidence {
  itemId: string;
  approvals: { reviewer: string; author: boolean }[];
  testResults: { passed: number; failed: number; skipped: number };
  lineCoveragePercent: number;
  changedFiles: string[];
  openApiChanged: boolean;
  docsUpdated: boolean;
  staticAnalysisErrors: number;
  highSeverityVulnerabilities: number;
  stagingDeploy?: { version: string; smokeTestsPassed: boolean };
  signOffs: Partial<Record<"product-owner" | "security", string>>; // role -> who signed
}

type Check = { kind: "automated"; test: (e: ChangeEvidence) => boolean } | { kind: "sign-off"; role: keyof ChangeEvidence["signOffs"] };

interface Criterion {
  id: string;
  description: string;
  check: Check;
  appliesTo?: (e: ChangeEvidence) => boolean; // default: every item
}

export const paymentsDefinitionOfDone: readonly Criterion[] = [
  {
    id: "peer-reviewed",
    description: "Reviewed and approved by at least one engineer other than the author",
    check: { kind: "automated", test: (e) => e.approvals.some((a) => !a.author) },
  },
  {
    id: "tests-green",
    description: "All automated tests pass, none skipped without a linked ticket",
    check: { kind: "automated", test: (e) => e.testResults.failed === 0 && e.testResults.skipped === 0 },
  },
  {
    id: "coverage",
    description: "Line coverage of changed modules is at least 80%",
    check: { kind: "automated", test: (e) => e.lineCoveragePercent >= 80 },
  },
  {
    id: "static-analysis",
    description: "No static analysis errors and no high-severity dependency vulnerabilities",
    check: { kind: "automated", test: (e) => e.staticAnalysisErrors === 0 && e.highSeverityVulnerabilities === 0 },
  },
  {
    id: "api-docs",
    description: "Public API reference updated when the OpenAPI contract changes",
    check: { kind: "automated", test: (e) => e.docsUpdated },
    appliesTo: (e) => e.openApiChanged,
  },
  {
    id: "on-staging",
    description: "Deployed to staging and smoke tests pass",
    check: { kind: "automated", test: (e) => e.stagingDeploy?.smokeTestsPassed === true },
  },
  {
    id: "security-review",
    description: "Security sign-off for changes touching card data handling",
    check: { kind: "sign-off", role: "security" },
    appliesTo: (e) => e.changedFiles.some((f) => f.startsWith("src/card-vault/")),
  },
  {
    id: "po-accepted",
    description: "Product owner has accepted the item against its acceptance criteria",
    check: { kind: "sign-off", role: "product-owner" },
  },
];

export interface DoneReport {
  itemId: string;
  done: boolean;
  unmet: { id: string; description: string }[];
}

export function evaluateDone(e: ChangeEvidence, dod: readonly Criterion[]): DoneReport {
  const unmet = dod
    .filter((c) => c.appliesTo?.(e) ?? true)
    .filter((c) => (c.check.kind === "automated" ? !c.check.test(e) : !e.signOffs[c.check.role]))
    .map(({ id, description }) => ({ id, description }));
  return { itemId: e.itemId, done: unmet.length === 0, unmet };
}
```

pipeline किसी मद को board पर “Done” में ले जाने से पहले `evaluateDone` call करती है, और परिणाम pull request पर post करती है।

```typescript
const evidence: ChangeEvidence = {
  itemId: "PAY-482",
  approvals: [{ reviewer: "mira", author: false }],
  testResults: { passed: 412, failed: 0, skipped: 0 },
  lineCoveragePercent: 86.4,
  changedFiles: ["src/refunds/partial-refund.ts", "openapi/payments.yaml"],
  openApiChanged: true,
  docsUpdated: false,
  staticAnalysisErrors: 0,
  highSeverityVulnerabilities: 0,
  stagingDeploy: { version: "2026.12.11-3", smokeTestsPassed: true },
  signOffs: { "product-owner": "dana" },
};

const report = evaluateDone(evidence, paymentsDefinitionOfDone);
if (!report.done) {
  console.log(`${report.itemId} is not done:`);
  for (const u of report.unmet) console.log(`  - ${u.id}: ${u.description}`);
  process.exitCode = 1;
}
// PAY-482 is not done:
//   - api-docs: Public API reference updated when the OpenAPI contract changes
```

आंशिक refund सुविधा काम करती है, product स्वामी द्वारा स्वीकार की गई है, और staging पर चलती है। यह अभी भी done नहीं है, क्योंकि integrators एक अप्रलेखित बदलाव देखेंगे। ठीक यही वह अंतर है जिससे payments टीम पहले अचंभित हुई थी। सुरक्षा मानदंड लागू नहीं होता, क्योंकि कोई card-vault file नहीं बदली। परिभाषा को version control में रखना टीम को यह इतिहास भी देता है कि इसका गुणवत्ता मानदंड कैसे बढ़ा है।

## कब उपयोग करें

- software वृद्धिशील रूप से वितरित करने वाली कोई भी टीम, जहाँ “समाप्त” का मतलब आगे छिपे काम के बिना “release योग्य” होना चाहिए।
- कई भूमिकाएँ (developers, testers, designers, operations) हर मद में योगदान देती हैं और हर एक एक अलग अंतिम बिंदु मान सकती है।
- कई टीमें एक product में योगदान देती हैं और उनके increments को साफ़ integrate होना चाहिए; उन्हें एक साझा या संगत परिभाषा चाहिए।
- velocity या throughput संख्याएँ पूर्वानुमान के लिए उपयोग होती हैं, और केवल वास्तव में समाप्त काम गिनना चाहिए।
- releases स्थिरीकरण चरणों में बदल गए हैं, एक संकेत कि अधूरा काम ढेर हो रहा है।

## कब उपयोग न करें

- प्रति-मद स्वीकृति मानदंडों के विकल्प के रूप में। Definition of Done इस बारे में कुछ नहीं कहती कि एक विशेष सुविधा को क्या करना चाहिए।
- एक [स्पाइक](../स्पाइक/) जैसे फेंकने योग्य काम के लिए, जिसका output एक release योग्य increment के बजाय ज्ञान है; इसे अपने हल्के निकास मानदंड दें।
- टीम के बाहर से थोपी गई और कभी पुनर्विचार न की गई एक लंबी अनुपालन checklist के रूप में। एक परिभाषा जिसका कोई स्वामी नहीं, tick की जाती है, सम्मानित नहीं।
- जब यह उन आकांक्षाओं को बंडल करती है जिन्हें टीम अभी पूरा नहीं कर सकती (production तक बिना पहुँच के “production में deployed”)। तब हर मद विफल होती है, और परिभाषा अनदेखी होती है। जो प्राप्त करने योग्य है उससे शुरू करें और जानबूझकर मानदंड ऊँचा करें।
- केवल एक release के अंत में जोड़े गए gate के रूप में। इसका मूल्य हर मद पर इसके समाप्त होने के साथ इसे लागू करने से आता है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| भूमिकाओं में “done” का साझा, स्पष्ट अर्थ | सहमत होने और वर्तमान रखने में प्रयास लगता है |
| प्रगति reports और पूर्वानुमान release योग्य काम को दर्शाते हैं | मदों को समाप्त होने में अधिक समय लगता है, कम से कम शुरुआत में, क्योंकि छिपा काम अब दृश्यमान है |
| अधूरे काम को release crunches में ढेर होने से रोकता है | अगर मानदंड अस्पष्ट हैं या लागू नहीं होते तो एक box-ticking अनुष्ठान बन सकता है |
| timebox दबाव में भी गुणवत्ता स्थिर रहती है | एक-आकार की परिभाषा तुच्छ बदलावों के लिए भारी हो सकती है |
| दोहराने योग्य जाँचों के स्वचालन को प्रोत्साहित करता है | संगठन-व्यापी परिभाषाएँ एक टीम के संदर्भ से टकरा सकती हैं |

केंद्रीय तनाव कठोरता और व्यावहारिकता के बीच है। एक मज़बूत परिभाषा हर increment को भरोसेमंद बनाती है, लेकिन हर मानदंड हर मद पर समय खर्च करता है, और एक अति-महत्वाकांक्षी सूची अपवादों में ढह जाती है। एक कमज़ोर परिभाषा पूरी करना आसान है और छिपे काम को जगह पर छोड़ती है। रास्ता परिभाषा को एक जीवित समझौते के रूप में मानना है: उन मानदंडों से शुरू करें जिन्हें टीम हर मद पर ईमानदारी से पूरा कर सके, उन्हें स्वचालित करें ताकि वे कम खर्च करें, और क्षमताओं के बढ़ने के साथ retrospectives में एक समय में एक मज़बूत मानदंड जोड़ें। इस तरह लागू, एक [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/) लय दायरे को लचीला बनाती है, मानदंड को कभी नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **इसे छोटा और परीक्षण योग्य रखें।** पाँच से दस विशिष्ट मानदंड आकांक्षाओं के एक पृष्ठ को हराते हैं। “परीक्षण लिखे” अस्पष्ट है; “सभी परीक्षण पास, कोई छोड़ा नहीं” जाँचने योग्य है।
- **जो कर सकें स्वचालित करें।** pipeline को परीक्षण, विश्लेषण, कवरेज सीमाएँ, और deployment लागू करने दें; वास्तविक निर्णय calls के लिए मानव sign-offs रखें।
- **इसे दृश्यमान बनाएँ।** इसे board पर, repository में, और pull request template में रखें।
- **सशर्त मानदंड संयम से उपयोग करें।** “card-handling कोड बदलने पर सुरक्षा समीक्षा” जैसे नियम उपयोगी हैं, लेकिन बहुत सारी शर्तें परिभाषा के बारे में तर्क करना कठिन बनाती हैं।
- **कभी आंशिक रूप से done चिह्नित न करें।** परिभाषा में विफल मद काम में या backlog में वापस जाती है; इसे एक footnote के साथ न गिनें।
- **retrospectives में पुनर्विचार करें।** मानदंड ऊँचा करना, उदाहरण के लिए “staging पर deployed” से “एक flag के पीछे production में deployed” तक, एक परिपक्व होती टीम का संकेत है।
- **टीमों में संरेखित करें।** जब कई टीमें एक product साझा करती हैं, एक सामान्य परिभाषा पर सहमत हों, और टीमों को ऊपर से सख़्त स्थानीय मानदंड जोड़ने दें।
- **प्रवाह सीमाओं के साथ जोड़ें।** एक [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/) के साथ, केवल परिभाषा को पूरा करने वाली मदें एक slot मुक्त करती हैं, जो “लगभग done” काम को सीमा के बाहर छिपने से रोकता है।

## संबंधित पैटर्न

- [यूज़र स्टोरी](../यूज़र-स्टोरी/): मद-विशिष्ट स्वीकृति मानदंड रखती है जो Definition of Done के साथ बैठते हैं।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): परिभाषा के अधिकांश हिस्से को स्वचालित और लागू करती है।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): “integrated और परीक्षित” को एक मानदंड बनाता है जो हर commit पर जाँचा जाता है।
- [कोड रिव्यू](../कोड-रिव्यू/): सूची पर एक लगभग-सार्वभौमिक प्रविष्टि।
- [बिहेवियर-ड्रिवन डेवलपमेंट](../बिहेवियर-ड्रिवन-डेवलपमेंट/): स्वीकृति मानदंडों को निष्पादन योग्य परिदृश्यों के रूप में व्यक्त करता है।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): एक परिवेश में “deployed और काम करता” के लिए एक सामान्य मानदंड।
- [टाइमबॉक्सिंग](../टाइमबॉक्सिंग/): समय तय करती है और दायरे को लचीला बनाती है, Definition of Done गुणवत्ता को स्थिर रखते हुए।
- [वर्क-इन-प्रोग्रेस सीमा](../वर्क-इन-प्रोग्रेस-सीमा/): यह तय करने के लिए परिभाषा उपयोग करती है कि एक मद कब सिस्टम छोड़ती है।

## संदर्भ और आगे पढ़ने के लिए

- Ken Schwaber और Jeff Sutherland, *The Scrum Guide*, 2020। Definition of Done को Increment के लिए प्रतिबद्धता के रूप में परिभाषित करती है। <https://scrumguides.org/scrum-guide.html>
- Mike Cohn, *Succeeding with Agile: Software Development Using Scrum*, Addison-Wesley, 2009।
- Ken Schwaber, *Agile Project Management with Scrum*, Microsoft Press, 2004।
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010।
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018।
- Agile Alliance, “Definition of Done”, Agile Glossary। <https://agilealliance.org/glossary/definition-of-done/>
- Martin Fowler, “TechnicalDebt”, martinfowler.com। <https://martinfowler.com/bliki/TechnicalDebt.html>
- Wikipedia, “Scrum (project management)”। <https://en.wikipedia.org/wiki/Scrum_(project_management)>
