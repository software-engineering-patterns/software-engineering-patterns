---
title: डिप्लॉयमेंट पाइपलाइन
slug: डिप्लॉयमेंट-पाइपलाइन
category: devops
kind: pattern
summary: commit से production तक एक स्वचालित, चरणबद्ध पथ जो एक artifact एक बार बनाता है और इसे क्रमिक रूप से अधिक महँगी जाँचों से गुज़ारता है, पहली विफलता पर इसे अस्वीकार करते हुए।
aliases:
  - डिप्लॉयमेंट पाइपलाइन
  - बिल्ड पाइपलाइन
  - सीआई/सीडी पाइपलाइन
  - रिलीज़ पाइपलाइन
  - Deployment Pipeline
  - Build Pipeline
  - CI/CD Pipeline
  - Release Pipeline
tags:
  - devops
  - automation
  - release-engineering
  - testing
related:
  - कंटीन्यूअस-इंटीग्रेशन
  - कंटीन्यूअस-डिलीवरी
  - कंटीन्यूअस-डिप्लॉयमेंट
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - टेस्ट-पिरामिड
  - स्मोक-टेस्ट
  - इन्फ्रास्ट्रक्चर-ऐज़-कोड
  - gitops
---
# डिप्लॉयमेंट पाइपलाइन

## सारांश

एक deployment pipeline version control से production तक software पहुँचाने की आपकी प्रक्रिया की स्वचालित अभिव्यक्ति है। हर commit एक build ट्रिगर करता है जो एक अपरिवर्तनीय artifact उत्पन्न करता है, जो फिर चरणों के एक क्रम (तेज़ unit tests, फिर acceptance tests, फिर प्रदर्शन और सुरक्षा जाँचें, फिर वातावरणों में deployment) से गुज़रता है जहाँ हर चरण पिछले से अधिक महँगा और अधिक production-जैसा है। किसी भी चरण में विफल होने वाला उम्मीदवार अस्वीकार होता है; सभी पास करने वाला release योग्य सिद्ध होता है।

## अन्य नाम

बिल्ड पाइपलाइन (Build Pipeline), सीआई/सीडी पाइपलाइन (CI/CD Pipeline), रिलीज़ पाइपलाइन (Release Pipeline)। Humble और Farley “deployment pipeline” उपयोग करते हैं; कई उपकरण build jobs के किसी भी क्रम के लिए “pipeline” कहते हैं, उनमें भी जो production से काफ़ी पहले रुक जाते हैं। [CI/CD](https://en.wikipedia.org/wiki/CI/CD) भी देखें।

## उद्देश्य

हर बदलाव को इस पर तेज़, भरोसेमंद feedback दें कि यह release के योग्य है या नहीं, production तक के पथ को दृश्य और दोहराने योग्य बनाएँ, और सुनिश्चित करें कि production तक पहुँचने वाला ठीक वही artifact है जिसे परखा गया।

## समस्या

एक inventory सर्विस पर विचार करें जिसमें एक अच्छा unit test suite और एक CI server है जो इसे हर push पर चलाता है। उसके आगे, चीज़ें धुँधली हो जाती हैं। acceptance tests एक साझा वातावरण के विरुद्ध रात में चलते हैं, और जब वे विफल होते हैं कोई नहीं जानता कि दिन के 30 commits में से किसने इसे पैदा किया। प्रदर्शन suite “बड़ी releases से पहले” चलता है। हर वातावरण को release branch से अपना build मिलता है, वातावरण-विशिष्ट settings compile करके, इसलिए production में binary वास्तव में कहीं परखा नहीं गया। staging में deployment किसी के laptop पर एक script है; production में deployment operations के स्वामित्व वाली एक अलग script है।

टीम से एक सरल प्रश्न पूछें, “क्या commit `a41c9e2` production में जा सकता है?”, और कोई एक दोपहर की पुरातत्व खुदाई के बिना इसका उत्तर नहीं दे सकता। इसके विरुद्ध कौन से tests चले? किस वातावरण में यह है? क्या यह वही binary था? प्रक्रिया मौजूद है, लेकिन केवल कबीलाई ज्ञान और बिखरे jobs के रूप में, इसलिए यह एक स्पष्ट निर्णय नहीं दे सकती।

## संदर्भ और प्रभावी कारक

- **तेज़ feedback और संपूर्ण feedback विपरीत दिशाओं में खींचते हैं।** developers को मिनटों में उत्तर चाहिए; वास्तविक आत्मविश्वास को ऐसे tests चाहिए जो बहुत अधिक समय लेते हैं।
- **परखी चीज़ ही ship की गई चीज़ होनी चाहिए।** प्रति वातावरण फिर से build करना निर्भरताएँ, compiler flags, या विन्यास बदल सकता है, जो पहले के test परिणामों को निरस्त करता है।
- **वातावरण लागत में भिन्न हैं।** production-जैसे वातावरण महँगे और दुर्लभ हैं; आप हर commit को उन सभी से समानांतर में नहीं चला सकते।
- **दृश्यता मायने रखती है।** developers, testers, operations, और managers सभी को देखना है कि हर बदलाव कहाँ है और क्यों रुका।
- **manual चरणों की अभी भी जगह है।** exploratory testing, user acceptance, और कुछ स्वीकृतियों में लोग शामिल होते हैं।
- **pipelines भी software हैं।** उन्हें versioning, समीक्षा, और रखरखाव चाहिए, वरना वे किसी भी दूसरे कोड की तरह सड़ती हैं।

## समाधान

production तक के पथ को स्वचालित चरणों के एक स्पष्ट क्रम के रूप में मॉडल करें, हर commit द्वारा ट्रिगर, शुरुआत में बने एक artifact पर काम करते हुए।

1. **Commit चरण।** compile करें, तेज़ unit tests और static analysis चलाएँ, और deploy योग्य artifact बनाएँ। यह [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) build है। इसे मिनटों में समाप्त होना चाहिए, क्योंकि developers इसकी प्रतीक्षा करते हैं।
2. **Artifact repository।** artifact को एक अद्वितीय संस्करण और एक content digest के साथ संग्रहीत करें। हर बाद का चरण यह artifact लाता है; कुछ भी फिर से build नहीं होता ([एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/))।
3. **स्वचालित acceptance चरण।** artifact को एक production-जैसे test वातावरण में deploy करें, production deployment तंत्र का उपयोग करते हुए, और end-to-end और [acceptance tests](https://en.wikipedia.org/wiki/Acceptance_testing) चलाएँ।
4. **आगे के स्वचालित चरण** ज़रूरत के अनुसार: क्षमता और प्रदर्शन, सुरक्षा scanning, संगतता। ये एक-दूसरे के समानांतर चल सकते हैं।
5. **manual चरण** जहाँ वे मूल्य जोड़ते हैं: स्वचालित जाँचें पहले ही पास कर चुके एक उम्मीदवार पर exploratory testing या user acceptance, testers द्वारा तैयार होने पर खींचा।
6. **Release चरण।** सिद्ध artifact को production में deploy करें, उसके बाद एक [स्मोक टेस्ट](../स्मोक-टेस्ट/)। [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) में यह एक बटन है; [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/) में यह स्वचालित है।

दो नियम संरचना को एक साथ रखते हैं। पहला, किसी भी चरण में एक विफलता उस उम्मीदवार को रोकती है, और इसके बजाय एक नया commit आज़माया जाएगा। दूसरा, हर चरण केवल उन उम्मीदवारों को स्वीकार करता है जिन्होंने हर पिछला चरण पास किया, इसलिए उम्मीदवार के दाईं ओर बढ़ने के साथ भरोसा जमा होता है।

प्रतिभागी हैं:

- **Version control**: trigger और सत्य का स्रोत, pipeline परिभाषा सहित।
- **Stages**: सत्यापन की इकाइयाँ, सबसे सस्ती और तेज़ से सबसे महँगी और सबसे production-जैसी तक क्रमित।
- **Artifact repository**: अपरिवर्तनीय, versioned artifacts संग्रहीत करता है।
- **Environments**: [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/) से परिभाषित ताकि उन्हें विश्वसनीय रूप से बनाया और तुलना किया जा सके।
- **Pipeline record**: किस उम्मीदवार ने कौन सा चरण पास किया इसका सबूत, सबके लिए दृश्य।

## संरचना

```mermaid
flowchart LR
    VCS[Commit] --> Commit[Commit stage: compile, unit tests, build artifact]
    Commit --> Repo[(Artifact repository)]
    Repo --> Accept[Acceptance stage]
    Accept --> Perf[Performance stage]
    Accept --> Sec[Security stage]
    Perf --> UAT[Manual exploratory testing]
    Sec --> UAT
    UAT --> Prod[Production deploy and smoke test]
    Commit -.->|fail| Reject[Candidate rejected]
    Accept -.->|fail| Reject
    Perf -.->|fail| Reject
    Sec -.->|fail| Reject
```

बाएँ से दाएँ पढ़ें, हर चरण अधिक लागत लेता है और अधिक बताता है। commit चरण अधिकांश ख़राब बदलावों को सस्ते में छाँटता है, यही कारण है कि यह बाक़ी सब को रोकता है और क्यों [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) अधिकांश tests वहाँ रखता है। बाद के चरण कम बार चलते हैं, कभी-कभी केवल नवीनतम उम्मीदवार पर, बीच वालों को छोड़ते हुए। एक-दूसरे पर निर्भर न रहने वाले चरण समानांतर में चलते हैं, इसलिए pipeline अक्सर एक सीधी रेखा के बजाय एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) है। हर चरण repository से वही artifact पढ़ता है।

## उदाहरण

अधिकांश टीमें अपनी pipeline एक CI उपकरण के विन्यास प्रारूप में व्यक्त करती हैं। विचार सादे TypeScript में देखना आसान है, और कुछ टीमें प्रोग्राम योग्य pipeline उपकरणों के साथ वास्तव में अपनी pipelines इस तरह लिखती हैं। यह मॉडल निर्भरताओं के साथ चरण परिभाषित करता है, commit चरण में artifact एक बार बनाता है, इसका digest हर बाद के चरण को देता है, स्वतंत्र चरणों को समानांतर में चलाता है, और हर उम्मीदवार के लिए सबूत दर्ज करता है।

```typescript
// pipeline/pipeline.ts
export interface Artifact {
  version: string;
  digest: string; // content hash; identifies exactly what was tested
}

export interface StageContext {
  commitSha: string;
  artifact?: Artifact;
}

export interface Stage {
  name: string;
  needs: string[];
  run(ctx: StageContext): Promise<Partial<StageContext> | void>;
}

export interface StageRecord {
  stage: string;
  status: "passed" | "failed" | "skipped";
  durationMs: number;
  error?: string;
}

export async function runPipeline(stages: Stage[], commitSha: string): Promise<StageRecord[]> {
  const ctx: StageContext = { commitSha };
  const records = new Map<string, StageRecord>();
  const pending = new Set(stages.map((s) => s.name));

  while (pending.size > 0) {
    const ready = stages.filter(
      (s) => pending.has(s.name) && s.needs.every((n) => records.get(n)?.status === "passed"),
    );
    const blocked = stages.filter(
      (s) => pending.has(s.name) && s.needs.some((n) => records.has(n) && records.get(n)!.status !== "passed"),
    );

    for (const stage of blocked) {
      records.set(stage.name, { stage: stage.name, status: "skipped", durationMs: 0 });
      pending.delete(stage.name);
    }
    if (ready.length === 0) {
      if (blocked.length === 0) throw new Error("Pipeline has a cycle or an unknown dependency");
      continue;
    }

    // Independent stages run in parallel.
    await Promise.all(
      ready.map(async (stage) => {
        pending.delete(stage.name);
        const started = performance.now();
        try {
          const output = await stage.run({ ...ctx });
          if (output) Object.assign(ctx, output);
          records.set(stage.name, { stage: stage.name, status: "passed", durationMs: performance.now() - started });
        } catch (error) {
          records.set(stage.name, {
            stage: stage.name,
            status: "failed",
            durationMs: performance.now() - started,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }),
    );
  }
  return stages.map((s) => records.get(s.name)!);
}
```

यहाँ inventory सर्विस के लिए pipeline है। commit चरण एकमात्र है जो कुछ भी build करता है। हर दूसरा चरण `ctx.artifact` उपयोग करता है, और deployments एक `deploy` function से गुज़रते हैं, इसलिए production ठीक वैसे ही deploy होता है जैसे staging हुआ था।

```typescript
// pipeline/inventory-pipeline.ts
import { runPipeline, type Stage, type StageContext } from "./pipeline.js";
import { sh, buildImage, deploy, recordEvidence } from "./tasks.js";

function requireArtifact(ctx: StageContext) {
  if (!ctx.artifact) throw new Error("No artifact: the commit stage must run first");
  return ctx.artifact;
}

const stages: Stage[] = [
  {
    name: "commit",
    needs: [],
    async run(ctx) {
      await sh("npm ci && npx tsc --noEmit && npx vitest run --project unit");
      const artifact = await buildImage("inventory-api", ctx.commitSha); // the only build
      return { artifact };
    },
  },
  {
    name: "acceptance",
    needs: ["commit"],
    async run(ctx) {
      const artifact = requireArtifact(ctx);
      await deploy("acceptance", artifact);
      await sh("npx vitest run --project acceptance", { BASE_URL: "https://inventory.acceptance.internal" });
    },
  },
  {
    name: "performance",
    needs: ["acceptance"],
    async run(ctx) {
      await deploy("perf", requireArtifact(ctx));
      await sh("npx tsx perf/reserve-stock-load.ts --p99-budget-ms=250");
    },
  },
  {
    name: "security-scan",
    needs: ["commit"],
    async run(ctx) {
      await sh(`trivy image --exit-code 1 --severity HIGH,CRITICAL ${requireArtifact(ctx).digest}`);
    },
  },
  {
    name: "staging",
    needs: ["performance", "security-scan"],
    async run(ctx) {
      await deploy("staging", requireArtifact(ctx));
      await sh("npx vitest run --project smoke", { BASE_URL: "https://inventory.staging.internal" });
    },
  },
];

const commitSha = process.env.GIT_SHA!;
const records = await runPipeline(stages, commitSha);
await recordEvidence(commitSha, records); // what a release tool reads before deploying to production
console.table(records);
process.exitCode = records.every((r) => r.status === "passed") ? 0 : 1;
```

ध्यान दें कि सुरक्षा scan को केवल commit चरण चाहिए, इसलिए यह acceptance और प्रदर्शन के साथ-साथ चलता है। सबूत रिकॉर्ड समस्या खंड के प्रश्न का सीधे उत्तर देता है: किसी भी commit के लिए, आप देख सकते हैं कि कौन से चरण चले, कौन से पास हुए, और उन्होंने किस artifact digest को परखा।

## कब उपयोग करें

- आप [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) या [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/) चाहते हैं; pipeline वह है जिससे दोनों में से कोई भी लागू होता है।
- आपकी release प्रक्रिया में कई प्रकार के testing और कई वातावरण शामिल हैं, और आपको एक नज़र में जानना है कि हर बदलाव कहाँ खड़ा है।
- production incidents को “production में build वह build नहीं था जिसे हमने परखा” तक ट्रेस किया गया है।
- कई टीमों या भूमिकाओं (development, testing, operations, सुरक्षा) को “release के लिए तैयार” की एक साझा, दृश्य परिभाषा चाहिए।
- अनुपालन को हर release से पहले क्या परखा और स्वीकृत किया गया इसका सबूत चाहिए।

## कब उपयोग न करें

- एक package registry में प्रकाशित libraries, जहाँ “pipeline” एक build, एक test run, और एक publish चरण है। एक release job के साथ एक सरल CI workflow पर्याप्त है; ऐसे वातावरण न गढ़ें जो मौजूद नहीं।
- बिना उपयोगकर्ताओं वाले बहुत शुरुआती prototypes, जहाँ एक अकेला commit build ही आपको ज़रूरी सारा feedback है।
- तेज़ feedback के विकल्प के रूप में। commit चरण को छोटा रखे बिना चरण जोड़ना pipeline को एक धीमी queue में बदलता है और developers को वापस बदलावों को batch करने की ओर धकेलता है।
- जब वही artifact promote नहीं हो सकता क्योंकि वातावरण-विशिष्ट मान compile किए गए हैं। पहले विन्यास को build से बाहर ले जाकर इसे ठीक करें ([एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/)); वरना pipeline जितना दिखता है उससे कम साबित करती है।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| commit चरण से तेज़ feedback, बाद के चरणों से संपूर्ण feedback | pipeline बनाना और रखरखाव निरंतर engineering काम है |
| production तक पहुँचने वाला ठीक वही है जो परखा गया | production-जैसे वातावरण चाहिए, जिनमें पैसा लगता है |
| हर बदलाव की status और इतिहास दृश्य हैं | धीमे या flaky बाद के चरण queues बनाते हैं और भरोसा घटाते हैं |
| deployment का production से पहले हर वातावरण में अभ्यास होता है | उपकरण-विशिष्ट प्रारूपों में pipeline परिभाषाएँ आपको एक vendor में बाँध सकती हैं |
| हर release के लिए सबूत का एक audit trail उत्पन्न करता है | लंबी pipelines टीमों को “बस इस बार” चरण छोड़ने को ललचाती हैं |

केंद्रीय तनाव feedback की गति और आत्मविश्वास की गहराई के बीच है। सब कुछ एक चरण में डालें और developers प्रति commit एक घंटा प्रतीक्षा करते हैं; pipeline में बहुत कम डालें और हरे का मतलब कम है। चरणबद्ध डिज़ाइन जाँचों को सस्ती से महँगी तक क्रमित करके और शुरुआती, तेज़ चरण से अधिकांश ख़राब बदलावों को अस्वीकार कराकर इसे हल करता है। निरंतर काम हर चरण को ईमानदार (कोई flaky tests नहीं, कोई छोड़ी जाँचें नहीं) और इतना तेज़ रखना है कि पूरी चीज़ production तक सबसे आसान रास्ता बनी रहे।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **pipeline परिभाषा को version control में रखें** उस कोड के बगल में जिसे यह build करती है, और इसके बदलावों की किसी भी दूसरे कोड की तरह समीक्षा करें।
- **जल्दी विफल हों, लेकिन सब कुछ रिपोर्ट करें।** एक विफल उम्मीदवार को promote करना तुरंत रोकें, फिर भी logs और test reports प्रकाशित करते हुए ताकि कारण खोजना आसान हो।
- **बाद के चरण नवीनतम उम्मीदवार चुनते हैं।** अगर acceptance tests 30 मिनट लेते हैं और इस बीच पाँच commits आते हैं, तो सभी पाँच को queue करने के बजाय अगला नवीनतम परखें।
- **हर जगह एक ही तंत्र से deploy करें।** अगर production एक अलग script उपयोग करता है, तो pipeline ने कभी आपका deployment नहीं परखा।
- **pipeline गति को एक product metric मानें।** commit से production तक lead time और हर चरण की अवधि ट्रैक करें।
- **इसे दृश्य बनाएँ।** कौन सा commit किस चरण में है इसका एक साझा दृश्य “क्या यह अभी deploy हुआ?” बातचीत रोकता है।
- **विविधताएँ।** [GitOps](../gitops/) में, release चरण नए artifact संस्करण को एक विन्यास repository में लिखता है, और cluster में एक agent इसे लागू करता है। pipeline विचार अपरिवर्तित है; केवल अंतिम चरण का तंत्र भिन्न है।

## ज्ञात उपयोग

- हम्बल और Farley ने *Continuous Delivery* (2010) में deployment pipeline का विस्तार से वर्णन किया, Chris Read के साथ अपने पहले के paper “The Deployment Production Line” (2006) पर आधारित, जो ThoughtWorks projects से निकला।
- गोसीडी, ThoughtWorks में बनाया, स्पष्ट चरणों और artifact promotion के साथ deployment pipelines के इर्द-गिर्द डिज़ाइन किया गया था।
- जेनकिंस पाइपलाइन, गिटलैब सीआई/सीडी पाइपलाइन, गिटहब एक्शन्स वर्कफ़्लो, और एज़्योर पाइपलाइन्स सभी चरणों और निर्भरताओं को कोड के रूप में व्यक्त करते हैं।
- स्पिनेकर, Netflix में बनाया, canary और red/black (blue-green) जैसी deployment रणनीतियों के साथ बहु-चरण delivery pipelines मॉडल करता है।

## संबंधित पैटर्न

- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): pipeline का commit चरण।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): वह अनुशासन जिसे pipeline लागू करती है; pipeline इसका केंद्रीय तंत्र है।
- [कंटीन्यूअस डिप्लॉयमेंट](../कंटीन्यूअस-डिप्लॉयमेंट/): एक pipeline जिसका release चरण स्वचालित रूप से चलता है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): नियम कि हर चरण वही artifact उपयोग करता है।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): मार्गदर्शन करता है कि कौन से tests किस चरण में जाते हैं।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): हर deployment चरण के बाद त्वरित जाँच।
- [इन्फ्रास्ट्रक्चर ऐज़ कोड](../इन्फ्रास्ट्रक्चर-ऐज़-कोड/): pipeline वातावरणों को reproducible रखता है।
- [GitOps](../gitops/): एक विन्यास repository द्वारा संचालित release चरण की एक विविधता।

## संदर्भ और आगे पढ़ने के लिए

- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010, अध्याय 5, “Anatomy of the Deployment Pipeline”। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Martin Fowler, “DeploymentPipeline”, martinfowler.com, 2013। <https://martinfowler.com/bliki/DeploymentPipeline.html>
- Jez Humble, “Patterns”, continuousdelivery.com। <https://continuousdelivery.com/implementing/patterns/>
- Dave Farley, *Continuous Delivery Pipelines: How to Build Better Software Faster*, स्व-प्रकाशित, 2021।
- DORA, “Capabilities: Deployment automation”। <https://dora.dev/capabilities/deployment-automation/>
- Jenkins दस्तावेज़ीकरण, “Pipeline”। <https://www.jenkins.io/doc/book/pipeline/>
- GitLab दस्तावेज़ीकरण, “CI/CD pipelines”। <https://docs.gitlab.com/ci/pipelines/>
- Betsy Beyer, Chris Jones, Jennifer Petoff, और Niall Richard Murphy (संपादक), *Site Reliability Engineering*, O'Reilly, 2016, अध्याय 8, “Release Engineering”। <https://sre.google/sre-book/release-engineering/>
- Jez Humble, Chris Read, और Dan North, “The Deployment Production Line”, Proceedings of the Agile 2006 Conference, IEEE, 2006।
- Wikipedia, “Continuous delivery” (“Deployment pipeline” लेख वहाँ redirect होता है)। <https://en.wikipedia.org/wiki/Continuous_delivery>
