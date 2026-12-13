---
title: कंटीन्यूअस डिलीवरी
slug: कंटीन्यूअस-डिलीवरी
category: devops
kind: pattern
summary: software को हर समय release योग्य state में रखें, ताकि किसी भी अच्छे build को production में डालना एक कम-जोखिम, बटन-दबाओ व्यावसायिक निर्णय हो।
aliases:
  - कंटीन्यूअस डिलीवरी
  - सतत वितरण
  - सीडी
  - Continuous Delivery
  - CD
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - कंटीन्यूअस-इंटीग्रेशन
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिप्लॉयमेंट
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - फ़ीचर-टॉगल
  - ब्लू-ग्रीन-डिप्लॉयमेंट
  - एक्सपैंड-और-कॉन्ट्रैक्ट
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
---
# कंटीन्यूअस डिलीवरी

## सारांश

Continuous Delivery (CD) software को इस तरह बनाने का अनुशासन है कि इसे किसी भी समय production में release किया जा सके। एक स्वचालित [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) पास करने वाला हर बदलाव एक release उम्मीदवार उत्पन्न करता है जो deploy योग्य होने के लिए ज्ञात है, और इसे release करना एक नियमित, बटन-दबाओ चरण है। release करना है या नहीं और कब, यह एक व्यावसायिक निर्णय बन जाता है, एक तकनीकी project नहीं।

## अन्य नाम

सीडी (CD)। संक्षिप्त नाम अस्पष्ट है, क्योंकि [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/) भी इसे उपयोग करता है। इस catalog में, CD का मतलब Continuous Delivery है।

## उद्देश्य

releases को उबाऊ बनाएँ। “कोड पूरा है” और “उपयोगकर्ताओं के पास है” के बीच के manual, त्रुटि-प्रवण, उच्च-औपचारिकता वाले काम को हटाएँ, ताकि आप छोटे batches बार-बार release कर सकें, कुछ ग़लत होने पर जल्दी उबर सकें, और एक बड़ा निवेश समाप्त होने से बहुत पहले production से वास्तविक feedback पा सकें।

## समस्या

एक कंपनी पर विचार करें जो एक web app के ज़रिए subscriptions बेचती है। developers [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) का अभ्यास करते हैं, इसलिए mainline दिन में कई बार build होती है और इसके unit tests पास होते हैं। release करना, हालाँकि, एक अलग दुनिया है। हर छह हफ़्ते एक release manager एक branch काटता है, कोड जमाता है, और एक QA टीम को एक build सौंपता है, जो manual regression testing पर दो हफ़्ते बिताती है। operations को एक 40-चरण runbook, हाथ से चलाने के लिए SQL scripts की एक सूची, और एक production विन्यास file मिलती है जो staging से उन तरीक़ों से भिन्न है जिन्हें कोई पूरी तरह याद नहीं रखता।

release रात 10 बजे शुरू होती है। चरण 23 विफल होता है क्योंकि एक विन्यास key का नाम बदला गया था। एक developer को page किया जाता है, server पर file patch करता है, और release सुबह 3 बजे लँगड़ाती हुई निकलती है। दो दिन बाद, पाँच हफ़्ते पहले किए एक बदलाव में एक bug billing में सामने आता है। इसे खोजने का मतलब छह हफ़्तों के commits छानना है, और सुधार को अगली release train की प्रतीक्षा करनी होती है या एक तनावपूर्ण आपातकालीन hotfix प्रक्रिया से गुज़रना होता है।

व्यवसाय दो बार भुगतान करता है: सुविधाएँ हफ़्तों तक समाप्त लेकिन अनुपयोगी बैठी रहती हैं, और हर release ठीक इसलिए जोखिम भरी है क्योंकि यह बड़ी और दुर्लभ है। दर्द और भी कम releases को प्रोत्साहित करता है, जो हर एक को बड़ा और अधिक जोखिम भरा बनाती हैं।

## संदर्भ और प्रभावी कारक

- **जोखिम batch आकार के साथ बढ़ता है।** 400 बदलावों वाली एक release के विफल होने के कहीं अधिक तरीक़े हैं, और इसका निदान करना कहीं कठिन है, चार वाली की तुलना में।
- **manual चरण अविश्वसनीय हैं।** लोग चरण छोड़ते हैं, commands ग़लत टाइप करते हैं, और अदस्तावेज़ित ज्ञान पर निर्भर करते हैं, विशेष रूप से सुबह 3 बजे।
- **व्यवसाय समय पर नियंत्रण चाहता है।** marketing launches, नियामक समय-सीमाएँ, और ग्राहक प्रतिबद्धताएँ हमेशा कोड के तैयार होने से मेल नहीं खातीं।
- **वातावरण भटकते हैं।** production से अलग विन्यस्त staging production के बारे में ज़्यादा कुछ साबित नहीं कर सकता।
- **आत्मविश्वास को सबूत चाहिए।** “यह मेरी machine पर काम किया” एक release को उचित नहीं ठहराता; स्वचालित, दोहराने योग्य जाँचें करती हैं।
- **सब कुछ एक साथ पूरा नहीं होता।** अधूरी सुविधाओं के कोड को release योग्य कोड के साथ सह-अस्तित्व में रहना होगा।
- **कुछ बदलाव पलटना कठिन है**, जैसे डेटाबेस schema बदलाव और डेटा migrations।

## समाधान

mainline में हर commit को एक संभावित release मानें, और एक सिस्टम बनाएँ जो उस संभावना को स्वचालित रूप से साबित या असिद्ध करे। Humble और Farley की पुस्तक सिद्धांतों का वर्णन करती है, जो व्यवहार में इन प्रतिबद्धताओं तक सिमटते हैं:

- **production तक पथ को स्वचालित करें।** build, test, provisioning, विन्यास, डेटाबेस migration, और deployment सभी scripted और दोहराने योग्य हैं ([software deployment](https://en.wikipedia.org/wiki/Software_deployment) कोड है, एक दस्तावेज़ नहीं)।
- **binaries एक बार बनाएँ** और उसी artifact को हर वातावरण से होकर बढ़ावा दें ([एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/))।
- **एक deployment pipeline उपयोग करें** जो क्रमिक रूप से अधिक महँगी जाँचें चलाती है, ताकि एक उम्मीदवार या तो भरोसा कमाए या एक स्पष्ट कारण के साथ अस्वीकार हो।
- **वातावरणों को एक जैसा रखें** उन्हें [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) से परिभाषित करके।
- **हर वातावरण में एक ही तरह deploy करें**, ताकि production deployment के होने से पहले दर्जनों बार अभ्यास हो चुका हो।
- **deploy करने को release करने से अलग करें।** अधूरी या जोखिम भरी सुविधाएँ एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे अंधेरे में ship होती हैं और अलग से चालू की जाती हैं।
- **डेटाबेस बदलावों को पीछे की ओर संगत बनाएँ** [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/) के साथ, ताकि application के पुराने और नए संस्करण एक ही schema के विरुद्ध चल सकें और rollback संभव रहे।
- **pipeline विफल होने पर line रोकें।** एक लाल pipeline का मतलब है कि software release योग्य नहीं, और वह टीम की सर्वोच्च प्राथमिकता है।

प्रतिभागी हैं:

- **Release candidate**: एक mainline commit से बना एक अपरिवर्तनीय, versioned artifact।
- **Deployment pipeline**: स्वचालित चरण जो उम्मीदवार के बारे में सबूत इकट्ठा करते हैं।
- **Environments**: test, staging, और production, सभी कोड के रूप में परिभाषित और एक ही तंत्र से deploy किए।
- **Release decision**: वह व्यक्ति या नीति जो चुनती है कि कौन सा हरा उम्मीदवार live जाता है और कब।
- **Deployment mechanism**: एक script या उपकरण, हर वातावरण के लिए समान, अक्सर [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/) जैसी एक शून्य-downtime रणनीति के साथ।

## संरचना

```mermaid
flowchart LR
    Commit[Commit to mainline] --> Build[Build artifact once]
    Build --> Tests[Automated test stages]
    Tests -->|fail| Fix[Stop the line, fix]
    Tests -->|pass| Candidate[Releasable candidate]
    Candidate --> Staging[Deploy to staging]
    Staging --> Decision{Business decides to release?}
    Decision -->|yes, push button| Prod[Deploy to production]
    Decision -->|not yet| Wait[Candidate waits, still releasable]
```

एक commit एक artifact उत्पन्न करता है। pipeline इसे बढ़ती महँगी स्वचालित जाँचों से गुज़ारती है। एक विफलता line रोकती है, और टीम कुछ और करने से पहले इसे ठीक करती है। सब कुछ पास करने वाला एक उम्मीदवार release योग्य है: इसे एक बटन दबाने पर production में भेजा जा सकता है, उसी तंत्र का उपयोग करते हुए जिसने इसे पहले ही staging में deploy किया। अंतिम चरण एक निर्णय है, एक project नहीं। [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/) से अंतर ठीक वह हीरा है: Continuous Delivery में एक व्यक्ति या एक व्यावसायिक नियम चुनता है कि कब release करना है; Continuous Deployment में हर पास होने वाला उम्मीदवार स्वचालित रूप से live जाता है।

## उदाहरण

Continuous Delivery का हृदय यह है कि release करना सस्ता और सुरक्षित है। यह TypeScript release command वह है जो एक subscription billing सर्विस के लिए “बटन” चलाता है। यह कुछ भी release करने से मना करता है जिसने इसे अर्जित नहीं किया, pipeline द्वारा दर्ज सबूत जाँचता है, सत्यापित करता है कि लंबित डेटाबेस migrations पीछे की ओर संगत हैं, और फिर ठीक वह artifact deploy करता है जो पास हुआ, इसके content digest द्वारा।

```typescript
// tools/release.ts
type StageName = "commit" | "acceptance" | "performance" | "security-scan" | "staging-smoke";

interface StageResult {
  stage: StageName;
  status: "passed" | "failed";
  finishedAt: string;
}

interface ReleaseCandidate {
  version: string;        // for example "2026.12.11-482"
  gitSha: string;
  imageDigest: string;    // sha256:..., the immutable artifact the pipeline tested
  stages: StageResult[];
  migrations: { id: string; compatibility: "expand" | "contract" | "breaking" }[];
}

interface CandidateStore {
  get(version: string): Promise<ReleaseCandidate | undefined>;
  currentProductionVersion(): Promise<string>;
}

interface Deployer {
  deploy(environment: "production", imageDigest: string, version: string): Promise<void>;
}

const REQUIRED_STAGES: StageName[] = ["commit", "acceptance", "performance", "security-scan", "staging-smoke"];

export class ReleaseRefused extends Error {
  constructor(public readonly reasons: string[]) {
    super(`Release refused:\n - ${reasons.join("\n - ")}`);
    this.name = "ReleaseRefused";
  }
}

export function releaseBlockers(candidate: ReleaseCandidate): string[] {
  const reasons: string[] = [];
  for (const stage of REQUIRED_STAGES) {
    const result = candidate.stages.find((s) => s.stage === stage);
    if (!result) reasons.push(`stage "${stage}" has not run`);
    else if (result.status !== "passed") reasons.push(`stage "${stage}" failed`);
  }
  for (const migration of candidate.migrations) {
    if (migration.compatibility === "breaking") {
      reasons.push(`migration ${migration.id} breaks the running version; split it into expand and contract`);
    }
  }
  return reasons;
}

export async function release(
  version: string,
  store: CandidateStore,
  deployer: Deployer,
  requestedBy: string,
): Promise<void> {
  const candidate = await store.get(version);
  if (!candidate) throw new ReleaseRefused([`no release candidate named ${version}`]);

  const blockers = releaseBlockers(candidate);
  if (blockers.length > 0) throw new ReleaseRefused(blockers);

  const previous = await store.currentProductionVersion();
  console.log(`${requestedBy} is releasing ${version} (${candidate.gitSha.slice(0, 8)}), replacing ${previous}`);

  // Same deploy mechanism as staging, same artifact digest that was tested.
  await deployer.deploy("production", candidate.imageDigest, candidate.version);
  console.log(`Released ${version}. To roll back: npm run release -- ${previous}`);
}
```

यह ऐसे उपयोग होता है। product manager ने तय किया है कि नई वार्षिक billing योजना सोमवार को launch होती है। कोड हफ़्तों पहले अंधेरे में ship हुआ, इसलिए सोमवार की release एक toggle बदलाव है। आज की release बस इस सप्ताह के सुधारों का छोटा batch है, नवीनतम हरे उम्मीदवार से चुना:

```typescript
// tools/release-cli.ts
import { release, ReleaseRefused } from "./release.js";
import { httpCandidateStore, kubernetesDeployer } from "./adapters.js";

const [version] = process.argv.slice(2);
if (!version) {
  console.error("usage: npm run release -- <version>");
  process.exit(2);
}

try {
  await release(version, httpCandidateStore(), kubernetesDeployer(), process.env.USER ?? "unknown");
} catch (error) {
  if (error instanceof ReleaseRefused) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
```

rollback पिछले संस्करण के साथ वही command है, जो केवल इसलिए काम करता है क्योंकि migrations पीछे की ओर संगत थे और पुराना artifact अभी भी digest द्वारा संग्रहीत है। ध्यान दें कि क्या अनुपस्थित है: कोई runbook नहीं, कोई manual SQL नहीं, कोई वातावरण-विशिष्ट build नहीं।

## कब उपयोग करें

- आप एक सर्विस या product चलाते हैं जिसके उपयोगकर्ता बार-बार, छोटे सुधारों से लाभान्वित होते हैं, और releases वर्तमान में धीमी, जोखिम भरी, या तनावपूर्ण हैं।
- व्यवसाय हर बार एक engineering project की प्रतीक्षा किए बिना release समय चुनना चाहता है (launch तिथियाँ, ग्राहक प्रतिबद्धताएँ, विनियमित स्वीकृति चरण)।
- आप पहले से [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) का अभ्यास करते हैं और चाहते हैं कि production तक का बाक़ी पथ build जितना विश्वसनीय हो।
- विनियमित वातावरण जिन्हें release से पहले sign-off चाहिए। Continuous Delivery मानव स्वीकृति रखता है और इसके आसपास सब कुछ स्वचालित, auditable, और दोहराने योग्य बनाता है।
- आप तेज़ उबरना चाहते हैं: वही तंत्र जो release करता है मिनटों में rollback या roll forward कर सकता है।

## कब उपयोग न करें

- आप अभी निरंतर integrate नहीं करते। अधिकांश समय हरी रहने वाली mainline के बिना, कोई release योग्य उम्मीदवार नहीं; CI से शुरू करें।
- ऐसा software जिसकी release एक बाहरी लय द्वारा शासित है जिसे आप प्रभावित नहीं कर सकते, जैसे एक factory में hardware में जलाया firmware। तब भी, आंतरिक प्रथाएँ (automation, एक artifact, एक pipeline) मदद करती हैं, लेकिन “किसी भी समय release” लक्ष्य नहीं।
- एक-बार की scripts, शोध कोड, या अल्पकालिक prototypes, जहाँ एक pipeline बनाने की लागत कभी बचत से अधिक होगी।
- जब आपको हर पास होने वाला बदलाव स्वचालित रूप से production में चाहिए और इसके समर्थन के लिए निगरानी है। वह [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/) है, एक आगे का क़दम।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| छोटे batches हर release को कम जोखिम और निदान में आसान बनाते हैं | automation, tests, और वातावरणों में बड़ा शुरुआती निवेश |
| releases नियमित बनती हैं, रात भर की घटनाएँ नहीं | architectural बदलाव चाहिए: पीछे की ओर संगत migrations, toggles, कोड के रूप में विन्यास |
| व्यवसाय engineering काम से स्वतंत्र, समय नियंत्रित करता है | उम्मीदवारों के ढेर लगने पर manual स्वीकृति चरण फिर से अड़चनें बन सकते हैं |
| छोटे बदलावों पर वास्तविक उपयोगकर्ताओं से तेज़ feedback | toggles और समानांतर schema संस्करण अस्थायी जटिलता जोड़ते हैं |
| rollback और roll-forward अभ्यस्त और तेज़ हैं | कमज़ोर स्वचालित tests “release योग्य” को अर्थहीन बनाते हैं |
| बेहतर delivery प्रदर्शन, जैसा DORA शोध रिपोर्ट करता है | development, QA, और operations में सांस्कृतिक बदलाव अक्सर सबसे कठिन हिस्सा है |

केंद्रीय तनाव गति और आत्मविश्वास के बीच है। पारंपरिक release प्रक्रियाएँ धीमा होकर आत्मविश्वास ख़रीदती हैं: freezes, लंबे manual test चक्र, और बड़ी समन्वित releases। Continuous Delivery तर्क देता है कि यह उल्टा है, क्योंकि इससे उत्पन्न बड़े batches जोखिम का मुख्य स्रोत हैं। यह इसके बजाय automation और दोहराव से आत्मविश्वास ख़रीदता है, ताकि production deployment एक अच्छी तरह परखी प्रक्रिया का सौवाँ run हो। क़ीमत वहाँ पहुँचने का engineering निवेश है, और pipeline को हरा रखने का निरंतर अनुशासन।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **अड़चन से शुरू करें।** commit से production तक के वर्तमान पथ को map करें, मापें कि हर चरण कितना समय लेता है, और पहले सबसे धीमे या सबसे त्रुटि-प्रवण चरण को स्वचालित करें।
- **pipeline को production तक का एकमात्र रास्ता बनाएँ।** अगर लोग एक आपातकाल में इसके आसपास हाथ से deploy कर सकते हैं, तो वे करेंगे, और pipeline सच बताना बंद कर देगी। इसके बजाय आपातकालीन पथ को pipeline से तेज़ी से गुज़ारें।
- **प्रति artifact सबूत दर्ज करें।** संग्रहीत करें कि हर उम्मीदवार ने कौन से चरण पास किए, digest द्वारा keyed। releases और audits फिर राय के बजाय तथ्य पढ़ते हैं।
- **deploy को release से अलग करें।** कोड को अंधेरे में deploy करना और इसे एक toggle से चालू करना आपको उस तिथि पर एक deployment के बिना एक launch तिथि पर सुविधाएँ release करने देता है।
- **डेटाबेस को साथ रखें।** schema बदलाव कई releases में expand, migrate, contract का पालन करते हैं। कभी ऐसा migration ship न करें जिसे वर्तमान में चलता संस्करण सहन नहीं कर सकता।
- **queue देखें।** अगर हरे उम्मीदवार स्वीकृति के लिए दिनों प्रतीक्षा करते हैं, तो batch आकार फिर से बढ़ता है। commit से production तक lead time मापें।
- **DORA metrics उपयोग करें** (deployment आवृत्ति, बदलावों के लिए lead time, बदलाव विफलता दर, और सर्विस बहाल करने का समय) यह बताने के लिए कि चीज़ें सुधर रही हैं या नहीं।

## ज्ञात उपयोग

- इस प्रथा को Jez Humble और David Farley ने अपनी 2010 की पुस्तक में ThoughtWorks के काम के आधार पर नाम दिया और संहिताबद्ध किया।
- एट्सी, Flickr, और कई दूसरी web कंपनियों ने 2009 से 2011 के आसपास कभी-कभार releases से प्रति दिन कई deployments तक जाने का सार्वजनिक रूप से वर्णन किया।
- फ़ेसबुक ने “Rapid release at massive scale” (2017) में साप्ताहिक से अर्ध-निरंतर web releases तक अपने बदलाव का वर्णन किया।
- गूगल की *Software Engineering at Google* continuous delivery को एक अध्याय समर्पित करती है, जिसमें flags और progressive rollouts का इसका उपयोग शामिल है।
- स्पिनेकर, आर्गो सीडी, गिटलैब सीआई/सीडी, गिटहब एक्शन्स, और एज़्योर पाइपलाइन्स जैसे उपकरण सतत वितरण पाइपलाइनों के लिए निर्माण खंड प्रदान करते हैं।

## संबंधित पैटर्न

- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): पूर्वापेक्षा; Continuous Delivery इसे “build काम करता है” से “software release योग्य है” तक विस्तारित करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): केंद्रीय तंत्र जो commits को सिद्ध release उम्मीदवारों में बदलता है।
- [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/): manual release निर्णय हटाता है ताकि हर पास होने वाला बदलाव live जाए।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): गारंटी देता है कि आपने जो परखा वही आप release करते हैं।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): कोड deploy करने को सुविधाएँ release करने से अलग करता है।
- [ब्लू-ग्रीन डिप्लॉयमेंट](../ब्लू-ग्रीन-डिप्लॉयमेंट/): एक शून्य-downtime release और rollback तकनीक।
- [एक्सपैंड और कॉन्ट्रैक्ट](../एक्सपैंड-और-कॉन्ट्रैक्ट/): releases में schema बदलावों को संगत रखता है।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): वातावरणों को reproducible और एक जैसा रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Jez Humble, continuousdelivery.com, principles और patterns पृष्ठों सहित। <https://continuousdelivery.com/>
- Martin Fowler, “ContinuousDelivery”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ContinuousDelivery.html>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- DORA, “Capabilities: Continuous delivery”। <https://dora.dev/capabilities/continuous-delivery/>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, अध्याय 24, “Continuous Delivery”। <https://abseil.io/resources/swe-book/html/ch24.html>
- Chuck Rossi, “Rapid release at massive scale”, Engineering at Meta, 2017। <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Dave Farley, *Modern Software Engineering: Doing What Works to Build Better Software Faster*, Addison-Wesley, 2021।
- Microsoft, “What is Continuous Delivery?”, Microsoft Learn। <https://learn.microsoft.com/en-us/devops/deliver/what-is-continuous-delivery>
- Wikipedia, “Continuous delivery”। <https://en.wikipedia.org/wiki/Continuous_delivery>
