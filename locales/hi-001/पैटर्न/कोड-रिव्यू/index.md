---
title: कोड रिव्यू
slug: कोड-रिव्यू
category: organizational
kind: pattern
summary: हर बदलाव को merge करने से पहले लेखक के अलावा किसी और से जाँचवाएँ, दोष खोजने, ज्ञान साझा करने, और codebase को सुसंगत रखने के लिए।
aliases:
  - कोड रिव्यू
  - कोड समीक्षा
  - सहकर्मी समीक्षा
  - आधुनिक कोड समीक्षा
  - पुल रिक्वेस्ट समीक्षा
  - Code Review
  - Peer Review
  - Modern Code Review
  - Pull Request Review
tags:
  - code-quality
  - collaboration
  - knowledge-sharing
  - version-control
related:
  - पेयर-प्रोग्रामिंग
  - मॉब-प्रोग्रामिंग
  - सामूहिक-कोड-स्वामित्व
  - कंटीन्यूअस-इंटीग्रेशन
  - ट्रंक-आधारित-डेवलपमेंट
  - लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच
  - बाइकशेडिंग
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
---
# कोड रिव्यू

## सारांश

code review लेखक के अलावा एक या अधिक लोगों द्वारा एक बदलाव को साझा codebase का हिस्सा बनने से पहले पढ़वाने और अनुमोदित करवाने, या सुधार माँगने की प्रथा है। यह औपचारिक, बैठक-आधारित निरीक्षण के रूप में शुरू हुई और अब आमतौर पर एक pull request या change list की एक हल्की, उपकरण-आधारित, अतुल्यकालिक समीक्षा है। इसका घोषित लक्ष्य दोष खोजना है; व्यवहार में, इसके बड़े लाभ ज्ञान साझाकरण, संगति, और डिज़ाइन समस्याओं को फैलने से पहले पकड़ना हैं।

## अन्य नाम

सहकर्मी समीक्षा (Peer Review), आधुनिक कोड समीक्षा (Modern Code Review, हल्की, उपकरण-आधारित समीक्षा के लिए अनुसंधान शब्द), पुल रिक्वेस्ट समीक्षा (Pull Request Review), और, औपचारिक विविधता के लिए, [Software Inspection](https://en.wikipedia.org/wiki/Software_inspection) या Fagan Inspection।

## उद्देश्य

हर बदलाव पर integrate होने से पहले आँखों की एक दूसरी जोड़ी लगाएँ, ताकि दोष, अस्पष्ट कोड, और डिज़ाइन भटकाव जल्दी पकड़े जाएँ और हर बदलाव का ज्ञान कम से कम एक अन्य व्यक्ति के साथ साझा हो।

## समस्या

आठ की एक payments टीम अपने परीक्षण के बाद सीधे main branch में merge करती है। छह महीनों में, तीन incidents उन बदलावों तक पहुँचते हैं जिन पर कोई भी सहकर्मी प्रश्न उठाता: एक refund पथ जिसने पैसे के लिए floating-point अंकगणित उपयोग किया, एक सीमा के बिना एक retry loop, और एक database migration जिसने व्यावसायिक घंटों के दौरान एक बड़ी table को lock किया। इस बीच, codebase तीन अलग त्रुटि-संचालन शैलियों, दो HTTP clients, और एक module में भटक गया है जिसे केवल इसका लेखक समझता है। जब वह लेखक दूसरी टीम में जाता है, कोई आत्मविश्वास से settlement तर्क नहीं बदल सकता।

इनमें से किसी समस्या को पहचानने के लिए प्रतिभा की ज़रूरत नहीं थी। हर एक को केवल यह चाहिए था कि लेखक के अलावा कोई बदलाव देखे और ship होने से पहले एक प्रश्न पूछे। टीम की प्रक्रिया ने उन्हें कोई क्षण नहीं दिया जहाँ ऐसा होता, और कोई साझा जगह नहीं जहाँ परिपाटियों पर चर्चा और उन्हें लागू किया जाता।

## संदर्भ और प्रभावी कारक

- **लेखक अपनी धारणाओं के प्रति अंधे हैं।** आप वह पढ़ते हैं जो आप लिखना चाहते थे, न कि जो आपने लिखा।
- **दोष जल्दी ठीक करना सस्ता है।** समीक्षा में पाया एक bug मिनट खर्च करता है; production में वही bug एक incident खर्च करता है।
- **समीक्षा में समय और ध्यान लगता है।** समीक्षकों का अपना काम है, और समीक्षा की प्रतीक्षा lead time जोड़ती है।
- **बड़े बदलाव समीक्षकों को हराते हैं।** diff बढ़ने के साथ ध्यान तेज़ी से गिरता है, और विशाल बदलाव बिना पढ़े अनुमोदित होते हैं।
- **समीक्षा gatekeeping बन सकती है।** समीक्षक रुचि पर रोक सकते हैं, और लेखक मदद के बजाय आँका हुआ महसूस कर सकते हैं।
- **उपकरण और स्वचालन भार का हिस्सा उठा सकते हैं।** formatting, linting, और type checking को मानव आँखों की ज़रूरत नहीं।

## समाधान

एक बदलाव merge होने से पहले, लेखक के अलावा कम से कम एक योग्य व्यक्ति इसकी समीक्षा करता है, और उनके अनुमोदन तक merge अवरुद्ध रहता है। बदलावों को छोटा रखें, सब कुछ यांत्रिक स्वचालित करें, और मानव समीक्षा को शुद्धता, डिज़ाइन, पठनीयता, और परीक्षणों पर केंद्रित करें।

प्रतिभागी हैं:

- **लेखक**: यह क्या करता है और क्यों इसके स्पष्ट विवरण के साथ एक छोटा, आत्मनिर्भर बदलाव तैयार करता है, और पहले स्वयं इसकी समीक्षा करता है।
- **समीक्षक**: बदलाव पढ़ता है, ज़रूरत हो तो इसे चलाता है, प्रश्न पूछता है, सुधार सुझाता है, और तब अनुमोदित करता है जब बदलाव codebase के समग्र स्वास्थ्य को सुधारता है, भले ही यह पूर्ण न हो।
- **कोड स्वामी**: एक क्षेत्र के लिए ज़िम्मेदार लोग या टीमें, जिन्हें वहाँ बदलावों के समीक्षकों में होना चाहिए। GitHub की CODEOWNERS file और Gerrit के owner plugins इसे encode करते हैं।
- **समीक्षा उपकरण**: GitHub, GitLab, [Gerrit](https://en.wikipedia.org/wiki/Gerrit_(software)), Phabricator-शैली उपकरण, या समान, जो diff दिखाते हैं, चर्चा रखते हैं, और अनुमोदन दर्ज करते हैं।
- **स्वचालन**: [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/), linters, formatters, type checkers, और [static program analysis](https://en.wikipedia.org/wiki/Static_program_analysis) जो मानव समीक्षा से पहले चलते हैं ताकि समीक्षक यांत्रिक मुद्दों पर ध्यान खर्च न करें।

आधुनिक प्रथा 1970 के दशक में IBM में Michael Fagan के निरीक्षणों से उतरती है, जो औपचारिक बैठकें, परिभाषित भूमिकाएँ (moderator, reader, author, inspectors), और checklists उपयोग करते थे। उन्होंने काम किया, लेकिन वे महँगे थे। हल्की, उपकरण-आधारित समीक्षा ने मूल विचार (कोई और बदलाव पढ़ता है) रखा और बैठक छोड़ दी। Microsoft में Alberto Bacchelli और Christian Bird के 2013 के अध्ययन ने पाया कि हालाँकि developers दोष खोजने को अपनी मुख्य प्रेरणा बताते हैं, समीक्षा टिप्पणियों का एक बड़ा हिस्सा इसके बजाय कोड सुधारों, समझ, और ज्ञान स्थानांतरण से संबंधित है।

code review अतुल्यकालिक है और कोड लिखे जाने के बाद होता है। [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/) और [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/) तुल्यकालिक विकल्प हैं जो कोड लिखते समय समीक्षा करते हैं। कई टीमें उन्हें जोड़ती हैं: जोड़ी वाले बदलावों को हल्की समीक्षा या कोई नहीं मिलती, और अकेले बदलावों को पूरी समीक्षा मिलती है।

## संरचना

```mermaid
sequenceDiagram
    participant A as Author
    participant CI as CI checks
    participant R as Reviewer (code owner)
    participant M as Main branch
    A->>CI: push small change
    CI-->>A: lint, types, tests pass
    A->>R: request review with description
    R-->>A: questions and suggestions
    A->>CI: push fixes
    CI-->>R: checks pass again
    R-->>A: approve this revision
    A->>M: merge
```

लेखक एक बदलाव push करता है और स्वचालन पहले इसे जाँचता है। प्रभावित कोड का स्वामी एक समीक्षक इसे पढ़ता और टिप्पणी करता है। लेखक सुधारों के साथ प्रतिक्रिया देता है, जो जाँचें फिर से चलाते हैं। अनुमोदन एक विशिष्ट revision पर लागू होता है; अगर लेखक अनुमोदन के बाद फिर से push करता है, तो कई टीमें एक ताज़ा नज़र माँगती हैं। केवल तब बदलाव main branch तक पहुँचता है।

## उदाहरण

अधिकांश समीक्षा नीति एक hosting platform की settings में रहती है, लेकिन नियमों को सटीक रूप से समझना सार्थक है, और कई टीमें उन नियमों के लिए एक custom जाँच जोड़ती हैं जो platform में नहीं। नीचे का TypeScript एक समीक्षा नीति के विरुद्ध एक pull request का मूल्यांकन करता है: path द्वारा आवश्यक कोड स्वामी (“अंतिम मेल खाता नियम जीतता है” के साथ, वही वरीयता जो GitHub CODEOWNERS के लिए उपयोग करता है), अनुमोदनों की एक न्यूनतम संख्या, कोई स्व-अनुमोदन नहीं, नए commits द्वारा अमान्य अनुमोदन, और एक आकार चेतावनी जो लेखकों को छोटे बदलावों की ओर धकेलती है।

```typescript
interface OwnershipRule {
  pattern: string;          // path prefix, for example "services/payments/"
  owners: readonly string[];
}

interface Review {
  reviewer: string;
  state: "approved" | "changes_requested" | "commented";
  commitSha: string;        // revision the reviewer saw
  teams: readonly string[];
}

interface PullRequest {
  author: string;
  headSha: string;
  changedFiles: readonly { path: string; additions: number; deletions: number }[];
  reviews: readonly Review[];
}

interface ReviewPolicy {
  minApprovals: number;
  dismissStaleApprovals: boolean;
  maxChangedLinesBeforeWarning: number;
}

interface PolicyResult {
  mergeable: boolean;
  missingOwners: string[];
  blockingReviewers: string[];
  validApprovals: string[];
  warnings: string[];
}

function ownersFor(path: string, rules: readonly OwnershipRule[]): readonly string[] {
  let owners: readonly string[] = [];
  for (const rule of rules) if (path.startsWith(rule.pattern)) owners = rule.owners; // last match wins
  return owners;
}

export function evaluate(pr: PullRequest, rules: readonly OwnershipRule[], policy: ReviewPolicy): PolicyResult {
  const latestByReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.reviewer === pr.author) continue; // authors cannot approve their own change
    if (review.state !== "commented") latestByReviewer.set(review.reviewer, review);
  }

  const approvals = [...latestByReviewer.values()].filter(
    (r) => r.state === "approved" && (!policy.dismissStaleApprovals || r.commitSha === pr.headSha),
  );
  const blocking = [...latestByReviewer.values()].filter((r) => r.state === "changes_requested");

  const requiredOwners = new Set(pr.changedFiles.flatMap((f) => ownersFor(f.path, rules)));
  const satisfied = (owner: string) =>
    approvals.some((r) => r.reviewer === owner || r.teams.includes(owner));
  const missingOwners = [...requiredOwners].filter((o) => !satisfied(o));

  const warnings: string[] = [];
  const changedLines = pr.changedFiles.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (changedLines > policy.maxChangedLinesBeforeWarning) {
    warnings.push(`${changedLines} changed lines; consider splitting so reviewers can read it carefully`);
  }
  const stale = [...latestByReviewer.values()].filter((r) => r.state === "approved" && r.commitSha !== pr.headSha);
  if (policy.dismissStaleApprovals && stale.length > 0) {
    warnings.push(`approvals from ${stale.map((r) => r.reviewer).join(", ")} predate the latest commit`);
  }

  return {
    mergeable: approvals.length >= policy.minApprovals && missingOwners.length === 0 && blocking.length === 0,
    missingOwners,
    blockingReviewers: blocking.map((r) => r.reviewer),
    validApprovals: approvals.map((r) => r.reviewer),
    warnings,
  };
}
```

payments टीम पर एक pull request, एक आवश्यक status जाँच के रूप में चलाया गया:

```typescript
const rules: OwnershipRule[] = [
  { pattern: "", owners: ["@acme/backend"] },
  { pattern: "services/payments/", owners: ["@acme/payments"] },
  { pattern: "db/migrations/", owners: ["@acme/payments", "@acme/dba"] },
];

const pr: PullRequest = {
  author: "lucia",
  headSha: "c3f9e1a",
  changedFiles: [
    { path: "services/payments/refunds.ts", additions: 84, deletions: 12 },
    { path: "services/payments/refunds.test.ts", additions: 120, deletions: 0 },
    { path: "db/migrations/0042_add_refund_reason.sql", additions: 6, deletions: 0 },
  ],
  reviews: [
    { reviewer: "lucia", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments"] },
    { reviewer: "dev", state: "approved", commitSha: "a71b0d2", teams: ["@acme/payments"] },
    { reviewer: "noor", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments", "@acme/backend"] },
  ],
};

const result = evaluate(pr, rules, { minApprovals: 2, dismissStaleApprovals: true, maxChangedLinesBeforeWarning: 400 });
console.log(result);
// {
//   mergeable: false,
//   missingOwners: ["@acme/dba"],
//   blockingReviewers: [],
//   validApprovals: ["noor"],
//   warnings: ["approvals from dev predate the latest commit"]
// }
```

Lucia का अपना अनुमोदन अनदेखा किया जाता है। Dev ने एक पहले revision को अनुमोदित किया, इसलिए Lucia के फिर से push करने के बाद वह अनुमोदन अब नहीं गिना जाता। Noor का अनुमोदन payments स्वामियों को संतुष्ट करता है, लेकिन migration को एक database समीक्षक भी चाहिए। ठीक वही migration जिसने समस्या कहानी में एक table lock की अब उस व्यक्ति के बिना merge नहीं हो सकता जो इसे पकड़ने की सबसे अधिक संभावना रखता है। ध्यान दें कि 222 बदली पंक्तियाँ चेतावनी सीमा से नीचे हैं; बदलावों को इतना छोटा रखना ही सावधान समीक्षा संभव बनाता है।

## कब उपयोग करें

- एक से अधिक व्यक्ति codebase पर काम करते हैं, और कोई हर बदलाव पर जोड़ी या mob नहीं बना रहा।
- बदलाव उच्च-जोखिम क्षेत्रों को छूते हैं: पैसा, सुरक्षा, data migrations, concurrency, सार्वजनिक APIs।
- आप चाहते हैं कि हर बदलाव का ज्ञान कम से कम दो दिमाग़ों में रहे, और परिपाटियों पर context में चर्चा हो।
- विनियमन या अनुबंध सबूत माँगते हैं कि बदलावों की समीक्षा हुई, जैसे कर्तव्यों के पृथक्करण नियंत्रण।
- open source या [इनर सोर्स](../इनर-सोर्स/) projects जहाँ स्वामी टीम के बाहर के योगदानकर्ता बदलाव प्रस्तावित करते हैं।

## कब उपयोग न करें

- बदलाव एक जोड़ी या एक mob में लिखा गया। इसकी वास्तविक समय में कम से कम एक अन्य व्यक्ति द्वारा पहले से समीक्षा हो चुकी है; एक अतिरिक्त अतुल्यकालिक समीक्षा ज़्यादातर देरी जोड़ती है। कई टीमें इसे एक स्पष्ट अपवाद बनाती हैं।
- स्वचालन के विकल्प के रूप में। अगर समीक्षक अपना समय formatting, import क्रम, या type त्रुटियों पर बिताते हैं, तो इसके बजाय उपकरण जोड़ें।
- मुख्य डिज़ाइन चर्चा के रूप में। एक 2,000-पंक्ति pull request में एक architecture प्रस्तावित करना लेखक और समीक्षक दोनों का समय बर्बाद करता है; पहले एक डिज़ाइन खाके, एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/), या एक [रिक्वेस्ट फ़ॉर कमेंट्स प्रक्रिया](../रिक्वेस्ट-फ़ॉर-कमेंट्स-प्रक्रिया/) के साथ दृष्टिकोण पर सहमत हों।
- एक उच्च-भरोसे वाली टीम में तुच्छ, कम-जोखिम बदलावों के लिए जो “ship, show, ask” का अभ्यास करती है: कुछ बदलाव merge करके बाद में दिखाए जा सकते हैं, या बिल्कुल बिना समीक्षा के merge किए जा सकते हैं।
- जब समीक्षा turnaround दिनों में मापा जाता है और कोई इसे ठीक नहीं करेगा। एक धीमा समीक्षा gate टीमों को बड़े batches और [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/) आदतों की ओर धकेलता है जो समीक्षा द्वारा बचाए से अधिक खर्च करती हैं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| merge से पहले दोषों, जोखिम भरे पैटर्नों, और अस्पष्ट कोड को पकड़ता है | हर बदलाव में प्रतीक्षा समय जोड़ता है |
| हर बदलाव का ज्ञान कम से कम एक और व्यक्ति तक फैलाता है | बड़े बदलावों को सतही समीक्षा और झूठा आत्मविश्वास मिलता है |
| codebase में परिपाटियों और डिज़ाइन को सुसंगत रखता है | gatekeeping, nitpicking, या [बाइकशेडिंग](../बाइकशेडिंग/) में बदल सकता है |
| किसने क्या समीक्षा की इसका एक audit योग्य record बनाता है | समीक्षा भार कुछ वरिष्ठ लोगों पर केंद्रित होता है |
| context में कम अनुभवी developers का मार्गदर्शन करता है | कोड लिखे जाने के बाद, डिज़ाइन समस्याएँ देर से पाता है |

केंद्रीय तनाव गहनता और प्रवाह के बीच है। हर समीक्षा एक queue है, और queue जितनी लंबी, लेखक प्रतीक्षा को परिशोधित करने के लिए उतने बड़े batches बनाते हैं, जो हर समीक्षा को उथला बनाता है। Google की प्रकाशित प्रथाएँ इसे समीक्षकों से अधिकतम एक व्यावसायिक दिन में प्रतिक्रिया देने और उन बदलावों को अनुमोदित करने को कहकर हल करती हैं जो कोड के समग्र स्वास्थ्य को सुधारते हैं भले ही वे पूर्ण न हों, और Sadowski और सहयोगियों का 2018 का केस अध्ययन ज़्यादातर छोटे बदलावों की घंटों में पूरी हुई समीक्षाओं का वर्णन करता है। बदलावों को छोटा रखें, जल्दी समीक्षा करें, यांत्रिक हिस्सों को स्वचालित करें, और डिज़ाइन चर्चा को पहले ले जाएँ, और समीक्षा एक gate के बजाय एक तेज़ प्रतिक्रिया loop बन जाती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **बदलावों को छोटा रखें।** कुछ सौ बदली पंक्तियाँ एक सामान्य व्यावहारिक छत है। refactorings को व्यवहार बदलावों से अलग करें, और निर्भर बदलावों को stack करें।
- **एक विवरण लिखें।** बताएँ कि क्या बदला, क्यों, और कैसे परखा गया। ticket या निर्णय record link करें। समीक्षक पहले विवरण पढ़ते हैं।
- **पहले स्वचालित करें।** formatters, linters, type checks, और परीक्षण समीक्षा से पहले चलते हैं। मनुष्यों से वह करने को न कहें जो एक machine बेहतर करती है।
- **एक turnaround अपेक्षा निर्धारित करें।** दिनों में नहीं, घंटों में समीक्षाएँ शुरू करें। समीक्षा अनुरोधों को नया काम शुरू करने से उच्च प्राथमिकता मानें।
- **must-fix को सुझावों से अलग करें।** वैकल्पिक टिप्पणियों के आगे “nit:” या “optional:” लगाएँ ताकि लेखक जाने कि merge को क्या रोकता है।
- **दयालु और विशिष्ट रहें।** व्यक्ति पर नहीं, कोड पर टिप्पणी करें। क्यों समझाएँ, और जहाँ हो सके एक विकल्प प्रस्तावित करें।
- **भार फैलाएँ।** समीक्षकों को घुमाएँ और टीम-स्तरीय कोड स्वामी उपयोग करें ताकि समीक्षा एक वरिष्ठ व्यक्ति पर निर्भर न हो, जो [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/) भी बनाता है।
- **बासी अनुमोदनों के बारे में तय करें।** नए commits के बाद फिर से अनुमोदन माँगना सुरक्षित है; इसके बिना छोटे अनुवर्ती सुधारों की अनुमति देना तेज़ है। स्पष्ट रूप से चुनें।
- **परीक्षणों की कोड जितनी गंभीरता से समीक्षा करें।** लापता या कमज़ोर परीक्षण रोकने लायक सबसे सामान्य चीज़ हैं।

## ज्ञात उपयोग

- माइकल फ़ेगन की IBM में निरीक्षण प्रक्रिया, 1976 में प्रकाशित, व्यवस्थित code review का मूल है।
- गूगल अपने मुख्य repository में अनिवार्य रूप से हर बदलाव की समीक्षा माँगता है और अपने समीक्षक और लेखक मार्गदर्शकों को “Google Engineering Practices” के रूप में प्रकाशित करता है।
- लिनक्स kernel mailing lists पर patches की समीक्षा करता है, जहाँ हर subsystem के maintainers बदलाव स्वीकार या अस्वीकार करते हैं। Eric Raymond का “given enough eyeballs, all bugs are shallow”, जिसे [Linus's law](https://en.wikipedia.org/wiki/Linus%27s_law) के रूप में जाना जाता है, व्यापक समीक्षा के लिए open source तर्क है।
- गिटहब pull requests आवश्यक समीक्षाओं और CODEOWNERS के साथ, GitLab merge requests अनुमोदन नियमों के साथ, और Gerrit की प्रति-revision voting सबसे सामान्य उपकरण-आधारित कार्यान्वयन हैं।

## संबंधित पैटर्न

- [पेयर प्रोग्रामिंग](../पेयर-प्रोग्रामिंग/): लिखते समय तुल्यकालिक समीक्षा; जोड़ी वाले बदलावों को अक्सर बाद में कम या कोई समीक्षा नहीं चाहिए।
- [मॉब प्रोग्रामिंग](../मॉब-प्रोग्रामिंग/): पूरी-टीम तुल्यकालिक समीक्षा जो समीक्षा queue हटाती है।
- [सामूहिक कोड स्वामित्व](../सामूहिक-कोड-स्वामित्व/): समीक्षा वह ज्ञान फैलाती है जो साझा स्वामित्व को काम करवाता है, और टीम-स्तरीय कोड स्वामी अकेले gatekeepers से बचाते हैं।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): स्वचालित जाँचें मानव समीक्षा से पहले चलती हैं और integrations को छोटा रखती हैं।
- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): छोटी, तेज़ समीक्षाओं के साथ जुड़ता है; धीमी समीक्षाएँ टीमों को इससे दूर धकेलती हैं।
- [लंबे समय तक चलने वाली फ़ीचर ब्रांच](../लंबे-समय-तक-चलने-वाली-फ़ीचर-ब्रांच/): वह anti-pattern जिसे धीमी, भारी समीक्षा प्रोत्साहित करती है।
- [बाइकशेडिंग](../बाइकशेडिंग/): तुच्छ बिंदुओं पर ध्यान खर्च करने का समीक्षा विफलता मोड।
- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): डिज़ाइन निर्णयों को pull requests से एक समीक्षा योग्य, टिकाऊ record में ले जाता है।

## संदर्भ और आगे पढ़ने के लिए

- Michael E. Fagan, “Design and code inspections to reduce errors in program development”, *IBM Systems Journal*, खंड 15, अंक 3, 1976। <https://doi.org/10.1147/sj.153.0182>
- Alberto Bacchelli और Christian Bird, “Expectations, Outcomes, and Challenges of Modern Code Review”, *Proceedings of the 35th International Conference on Software Engineering (ICSE)*, IEEE, 2013। <https://doi.org/10.1109/ICSE.2013.6606617>
- Caitlin Sadowski, Emma Söderberg, Luke Church, Michal Sipko, और Alberto Bacchelli, “Modern Code Review: A Case Study at Google”, *Proceedings of the 40th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*, ACM, 2018। <https://doi.org/10.1145/3183519.3183525>
- Google, “Google Engineering Practices Documentation: Code Review”। <https://google.github.io/eng-practices/review/>
- Jason Cohen, *Best Kept Secrets of Peer Code Review*, SmartBear Software, 2006।
- Rouan Wilsenach, “Ship / Show / Ask”, martinfowler.com, 2021। <https://martinfowler.com/articles/ship-show-ask.html>
- GitHub Docs, “About code owners”। <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Eric S. Raymond, *The Cathedral and the Bazaar*, O'Reilly Media, 1999।
- Wikipedia, “Code review”। <https://en.wikipedia.org/wiki/Code_review>
