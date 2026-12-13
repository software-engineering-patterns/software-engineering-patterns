---
title: एक बार बिल्ड, कई बार डिप्लॉय
slug: एक-बार-बिल्ड-कई-बार-डिप्लॉय
category: devops
kind: pattern
summary: हर संस्करण को ठीक एक बार एक अकेले अपरिवर्तनीय artifact में build करें, फिर उसी artifact को हर वातावरण से होकर promote करें, वातावरण अंतरों को runtime विन्यास के रूप में देते हुए।
aliases:
  - एक बार बनाएँ कई बार डिप्लॉय करें
  - बिल्ड वन्स डिप्लॉय मेनी
  - आर्टिफ़ैक्ट प्रमोशन
  - Build Once Deploy Many
  - Only Build Your Binaries Once
  - Artifact Promotion
tags:
  - devops
  - continuous-delivery
  - deployment
  - supply-chain
related:
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-डिलीवरी
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - अपरिवर्तनीय-इन्फ्रास्ट्रक्चर
  - gitops
  - सिमेंटिक-वर्ज़निंग
  - फ़ेल-फ़ास्ट
  - सीक्रेट-मैनेजमेंट
---
# एक बार बिल्ड, कई बार डिप्लॉय

## सारांश

Build Once, Deploy Many का मतलब है एक दिए commit को एक artifact में compile और package करना, इसे अपरिवर्तनीय रूप से पहचानना (एक content digest या अद्वितीय संस्करण द्वारा), और उस ठीक artifact को testing, staging, और production में deploy करना। प्रति वातावरण कुछ भी फिर से build नहीं होता। वातावरणों के बीच जो भी भिन्न है, जैसे डेटाबेस URLs या सुविधा settings, deploy समय या run समय पर दिया जाता है, कभी build में पकाया नहीं जाता।

## अन्य नाम

“Only build your binaries once”, वह नाम जो Jez Humble और David Farley *Continuous Delivery* में इस प्रथा के लिए उपयोग करते हैं। आर्टिफ़ैक्ट प्रमोशन (Artifact Promotion), या “promote करें, फिर से build नहीं”।

## उद्देश्य

गारंटी दें कि production में चलता artifact byte-दर-byte वही है जिसने हर पिछला test चरण पास किया, ताकि test परिणाम वास्तव में उस पर लागू हों जो आप release करते हैं।

## समस्या

एक invoicing टीम की तीन branches वाली एक pipeline है: `develop`, `release`, और `main`। हर branch बदलने पर अपनी Docker image बनाती है, वातावरण नाम से tagged: `invoicing:staging`, `invoicing:prod`। staging build `NODE_ENV=staging` सेट करता है और एक staging विन्यास file bundle करता है; production build एक production वाली bundle करता है।

एक release staging में एक सप्ताह की testing पास करती है। release दिन, टीम `main` में merge करती है, production build चलता है, और deployment सफल होता है। एक घंटे में, हर ग्राहक के लिए PDF generation विफल होता है। जाँच दिखाती है कि staging build और production build के बीच, एक सकर्मक निर्भरता ने एक breaking बदलाव के साथ एक नया minor संस्करण प्रकाशित किया, और production build ने इसे उठा लिया क्योंकि उस build चरण में lock file का सम्मान नहीं हुआ। production में image कभी परखी नहीं गई थी। न ही production विन्यास file, जिसमें एक queue नाम में typo था।

टीम ने एक चीज़ परखी और दूसरी ship की। हर पुनर्निर्माण एक अलग compiler, base image, निर्भरता समाधान, या build flag को output बदलने का एक अवसर है, और हर वातावरण-विशिष्ट build ऐसा विन्यास पकाता है जिसका अभ्यास केवल उस वातावरण में होता है।

## संदर्भ और प्रभावी कारक

- **builds विश्वसनीय रूप से पुनरुत्पादनीय नहीं हैं।** तैरते निर्भरता संस्करण, base image updates, timestamps, और build-machine अंतर outputs बदलते हैं। [Reproducible builds](https://en.wikipedia.org/wiki/Reproducible_builds) संभव हैं लेकिन जानबूझकर प्रयास लेते हैं।
- **testing एक विशिष्ट artifact के बारे में सबूत है।** एक पास test उसी commit से बाद में बने एक अलग binary के बारे में कुछ नहीं कहता।
- **वातावरण वैध रूप से भिन्न हैं।** hostnames, credentials, क्षमता settings, और तीसरे-पक्ष endpoints staging और production में समान नहीं।
- **गति मायने रखती है।** हर वातावरण के लिए फिर से build करना pipeline समय बर्बाद करता है, कभी-कभी प्रति चरण कई मिनट।
- **ट्रेस करने योग्यता आवश्यक है।** incident responders और auditors को एक चलती process से उस ठीक commit और build तक जाना होता है जिसने इसे उत्पन्न किया।
- **secrets artifacts में नहीं होने चाहिए।** एक image में पकाई कोई भी चीज़ हर उस व्यक्ति द्वारा पठनीय है जो इसे pull कर सकता है।

## समाधान

delivery प्रक्रिया को तीन अलग चरणों में बाँटें, जैसा [Twelve-Factor App](https://12factor.net/build-release-run) पद्धति उन्हें कहती है: build, release, और run। build चरण एक commit को एक बार एक artifact में बदलता है। release चरण उस artifact को एक वातावरण के विन्यास के साथ जोड़ता है। run चरण release निष्पादित करता है।

build [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) की शुरुआत में होता है, [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) जाँचों के ठीक बाद। artifact एक repository में प्रकाशित होता है और अपरिवर्तनीय रूप से पहचाना जाता है: `sha256:3f1c...` जैसा एक container image digest, या एक संस्करण संख्या जिसे repository overwrite करने से मना करता है। हर बाद का चरण, integration tests से production तक, वह पहचानकर्ता pull करता है। चरणों के बीच promotion का मतलब है दर्ज करना कि artifact ने एक चरण पास किया और अगले चरण को इसे deploy करने देना; इसका मतलब कभी फिर से build करना नहीं।

application को [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/) के ज़रिए startup पर वातावरण-विशिष्ट मान पढ़ने, उन्हें सत्यापित करने, और ग़लत होने पर शुरू होने से मना करने के लिए लिखा जाता है। secrets runtime पर एक secret store से आते हैं।

प्रतिभागी हैं:

- **Build stage**: प्रति commit एक बार artifact compile, package, और tag करता है।
- **Artifact repository**: artifacts को अपरिवर्तनीय रूप से संग्रहीत करता है; उदाहरणों में container registries और [binary repository managers](https://en.wikipedia.org/wiki/Binary_repository_manager) शामिल हैं।
- **Artifact identifier**: एक content digest या अद्वितीय संस्करण, source commit और build metadata के साथ दर्ज।
- **Promotion record**: सबूत कि एक दिए artifact ने एक दिया चरण पास किया, अक्सर एक हस्ताक्षरित attestation।
- **Environment configuration**: deploy या run समय पर दिए प्रति-वातावरण मान।
- **Deployment stages**: हर एक पहचानकर्ता द्वारा वही artifact pull करता है और इसे अपने विन्यास के साथ जोड़ता है।

## संरचना

```mermaid
flowchart LR
    Commit[Commit abc123] --> Build[Build once]
    Build --> Repo[(Artifact repository: digest sha256:3f1c)]
    Repo --> Test[Test env]
    Repo --> Stage[Staging]
    Repo --> Prod[Production]
    CfgT[Test config] --> Test
    CfgS[Staging config] --> Stage
    CfgP[Production config and secrets] --> Prod
    Test -->|attest: passed| Repo
    Stage -->|attest: passed| Repo
```

एक commit एक artifact उत्पन्न करता है। हर वातावरण वही digest pull करता है और अपना विन्यास देता है। पास होने वाला हर चरण digest के विरुद्ध एक attestation दर्ज करता है, और अगला चरण deploy करने से पहले उन attestations को जाँचता है। इसलिए production ठीक वे bytes चलाता है जिन्हें test और staging ने सत्यापित किया, विन्यास के साथ जुड़े जो एकमात्र अभीष्ट अंतर है।

## उदाहरण

TypeScript के दो टुकड़े इसे काम कराते हैं। पहला, application startup पर सभी वातावरण-विशिष्ट settings लोड करता है और अगर कुछ भी अनुपस्थित या विकृत है तो जल्दी विफल होता है, ताकि एक विन्यास ग़लती तब पकड़ी जाए जब release शुरू होती है, न कि जब पहला invoice उत्पन्न होता है।

```typescript
export interface InvoicingConfig {
  environment: "test" | "staging" | "production";
  databaseUrl: URL;
  invoiceQueueName: string;
  pdfServiceUrl: URL;
  maxInvoiceLines: number;
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined>): InvoicingConfig {
  const problems: string[] = [];

  const required = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) problems.push(`${key} is required`);
    return value ?? "";
  };
  const url = (key: string): URL => {
    const raw = required(key);
    try {
      return new URL(raw);
    } catch {
      if (raw) problems.push(`${key} is not a valid URL`);
      return new URL("http://invalid.local");
    }
  };

  const environment = required("APP_ENV");
  if (environment && !["test", "staging", "production"].includes(environment)) {
    problems.push(`APP_ENV must be test, staging, or production, got "${environment}"`);
  }

  const maxLines = Number(env["MAX_INVOICE_LINES"] ?? "500");
  if (!Number.isInteger(maxLines) || maxLines <= 0) problems.push("MAX_INVOICE_LINES must be a positive integer");

  const config: InvoicingConfig = {
    environment: environment as InvoicingConfig["environment"],
    databaseUrl: url("DATABASE_URL"),
    invoiceQueueName: required("INVOICE_QUEUE_NAME"),
    pdfServiceUrl: url("PDF_SERVICE_URL"),
    maxInvoiceLines: maxLines,
  };

  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

// At startup: the same image reads different values in each environment.
const config = loadConfig(process.env);
console.info(JSON.stringify({ event: "startup", environment: config.environment, build: process.env.BUILD_DIGEST }));
```

दूसरा, pipeline में promotion चरण digest द्वारा deploy करता है और किसी भी artifact को अस्वीकार करता है जिसने पिछले चरण पास नहीं किए। इसमें कोई build चरण नहीं।

```typescript
export type Stage = "test" | "staging" | "production";

const prerequisites: Record<Stage, Stage[]> = {
  test: [],
  staging: ["test"],
  production: ["test", "staging"],
};

export interface Attestation {
  digest: string;
  stage: Stage;
  passed: boolean;
  pipelineRunId: string;
}

export interface ArtifactRepository {
  exists(image: string, digest: string): Promise<boolean>;
  attestations(digest: string): Promise<Attestation[]>;
  attest(attestation: Attestation): Promise<void>;
}

export interface Deployer {
  deploy(stage: Stage, imageRef: string): Promise<void>;
  smokeTest(stage: Stage): Promise<boolean>;
}

export async function promote(
  image: string,
  digest: string,
  target: Stage,
  runId: string,
  repo: ArtifactRepository,
  deployer: Deployer,
): Promise<void> {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error(`Refusing mutable reference "${digest}"; promote by content digest`);
  }
  if (!(await repo.exists(image, digest))) throw new Error(`${image}@${digest} is not in the repository`);

  const passed = new Set((await repo.attestations(digest)).filter((a) => a.passed).map((a) => a.stage));
  const missing = prerequisites[target].filter((s) => !passed.has(s));
  if (missing.length > 0) {
    throw new Error(`${digest} has not passed: ${missing.join(", ")}`);
  }

  await deployer.deploy(target, `${image}@${digest}`);
  const healthy = await deployer.smokeTest(target);
  await repo.attest({ digest, stage: target, passed: healthy, pipelineRunId: runId });
  if (!healthy) throw new Error(`Smoke tests failed in ${target} for ${digest}`);
}

// Pipeline usage: the digest came from the single build stage earlier in this run.
await promote(
  "registry.example.com/invoicing",
  "sha256:3f1c9a0e7b6d5c4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f",
  "production",
  "run-8812",
  artifactRepo,
  kubernetesDeployer,
);

declare const artifactRepo: ArtifactRepository;
declare const kubernetesDeployer: Deployer;
```

इसके रहते, समस्या की release-दिन विफलता नहीं हो सकती। production deployment वह digest उपयोग करता है जिसने staging पास किया, इसलिए निर्भरता वही है जो परखी गई। queue नाम typo विन्यास में है, और fail-fast loader नए संस्करण के शुरू होते ही इसे रिपोर्ट करता है, आमतौर पर एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) या [कैनरी रिलीज़](../कैनरी-रिलीज़/) के दौरान जो किसी ग्राहक के प्रभावित होने से पहले रुक जाता है।

## कब उपयोग करें

- आपके पास एक commit और production के बीच एक से अधिक वातावरण हैं, और पहले के वातावरणों में test परिणाम release को उचित ठहराने के लिए हैं।
- आपके builds पूरी तरह पुनरुत्पादनीय नहीं हैं, जो लगभग हमेशा होता है जब तक आपने इसमें भारी निवेश नहीं किया।
- आपको एक चलते artifact से उसके commit, build, और test सबूत तक ट्रेस करने योग्यता चाहिए।
- pipelines धीमी हैं और प्रति चरण फिर से build करना समय बर्बाद करता है।
- आप [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) अपना रहे हैं, जहाँ हर commit एक release उम्मीदवार होना चाहिए।

## कब उपयोग न करें

- जब लक्ष्य platforms को वास्तव में अलग binaries चाहिए (उदाहरण के लिए, अलग processor architectures या operating systems के लिए अलग builds)। प्रति लक्ष्य एक बार build करें, फिर उनमें से हर artifact को promote करें।
- mobile app store releases के लिए जहाँ store build को फिर से हस्ताक्षरित या फिर से package करता है; सिद्धांत को store submission तक लागू करें और store का चरण स्वीकार करें।
- जब विन्यास को वास्तव में compile करना होता है, जैसे कुछ embedded firmware। अगर hardware अनुमति दे तो एक विन्यास partition के साथ एक अकेले build को प्राथमिकता दें; वरना हर variant को अलग से परखें।
- अगर वातावरण-विशिष्ट व्यवहार पूरे कोड में बिखरी `if (env === "production")` branches के रूप में लागू है। पहले वह ठीक करें; वरना वही artifact उन तरीक़ों से अलग व्यवहार करता है जो tests ने कभी नहीं देखे।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| production ठीक वही चलाता है जो परखा गया | विन्यास को builds से बाहर रखने का अनुशासन चाहिए |
| तेज़ pipelines: एक build, कई deploys | applications को runtime पर विन्यास लोड और सत्यापित करना होगा |
| digest से commit और सबूत तक स्पष्ट ट्रेस करने योग्यता | artifact repositories को प्रतिधारण नीतियाँ और पहुँच नियंत्रण चाहिए |
| rollback एक ज्ञात पहले के digest को फिर से deploy करना है | वातावरण मानों को inline करने वाले frontend bundles को अतिरिक्त काम चाहिए |
| हस्ताक्षर और supply-chain attestations सक्षम करता है | विन्यास स्वयं परखने और version करने के लिए एक नई चीज़ बन जाता है |

केंद्रीय तनाव build समय पर सुविधा और release समय पर आत्मविश्वास के बीच है। build में विन्यास पकाना सुविधाजनक है: एक file, एक जगह, कोई runtime loading नहीं। लेकिन इसका मतलब है हर वातावरण को एक अलग artifact मिलता है, और test सबूत स्थानांतरित होना बंद कर देता है। Build Once, Deploy Many वातावरण अंतरों को सिस्टम के किनारे पर ले जाता है, जहाँ वे स्पष्ट और छोटे हैं। लागत थोड़ी अधिक runtime plumbing है; लाभ यह है कि “इसने staging पास किया” अंततः production के बारे में कुछ मतलब रखता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **digest द्वारा promote करें, tag द्वारा नहीं।** `latest` या `staging` जैसे tags परिवर्तनीय pointers हैं। content digests दर्ज और deploy करें; tags केवल मानव-अनुकूल labels के रूप में उपयोग करें।
- **repository को अपरिवर्तनीय बनाएँ।** registry या package repository को एक मौजूदा संस्करण overwrite करने को अस्वीकार करने के लिए विन्यस्त करें।
- **build metadata दर्ज करें।** commit SHA, build समय, और pipeline run ID embed या संलग्न करें। उन्हें एक version endpoint और logs के ज़रिए उजागर करें।
- **हस्ताक्षर और attest करें।** SLSA (Supply-chain Levels for Software Artifacts) जैसे supply-chain ढाँचे और Sigstore जैसे उपकरण आपको artifacts हस्ताक्षरित करने और उद्गम दर्ज करने देते हैं, ताकि deployments सत्यापित कर सकें कि एक artifact कहाँ से आया।
- **frontend builds संभालें।** single-page applications अक्सर build समय पर वातावरण मान inline करते हैं। इसके बजाय, एक छोटी runtime विन्यास file serve करें या deploy समय पर HTML में मान डालें।
- **विन्यास को अलग से version करें।** विन्यास बदलाव भी बदलाव हैं। उन्हें version control में रखें, उनकी समीक्षा करें, और उन्हें उन्हीं चरणों से deploy करें, अक्सर [GitOps](../gitops/) के साथ।
- **secrets बाहर रखें।** उन्हें runtime पर एक secret store से लोड करें; [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/) देखें।
- **Immutable Infrastructure से संबंध।** [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/) वही नियम पूरी server images पर लागू करता है: एक बार build करें, परखें, और संशोधित करने के बजाय बदलें। Build Once, Deploy Many application artifact और वातावरणों से इसकी यात्रा के बारे में है।
- **संस्करण संख्याएँ मनुष्यों के लिए हैं।** [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) संगतता संप्रेषित करता है, लेकिन digest वह है जो पहचान की गारंटी देता है।

## ज्ञात उपयोग

- डॉकर हब, अमेज़न ECR, और एज़्योर Container Registry जैसी container registries images को content digest द्वारा संबोधित करती हैं और tag अपरिवर्तनीयता settings का समर्थन करती हैं।
- जेफ़्रॉग Artifactory और सोनाटाइप Nexus जैसे binary repository managers फिर से build किए बिना repositories के बीच artifacts promote करने का समर्थन करते हैं।
- कुबेरनेटीज़ deployments images को digest (`image@sha256:...`) द्वारा संदर्भित कर सकते हैं, इसलिए manifest ठीक bytes को pin करता है।
- एसएलएसए ढाँचा उद्गम आवश्यकताएँ परिभाषित करता है जो promoted artifacts को सत्यापन योग्य बनाती हैं।

## संबंधित पैटर्न

- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): वह pipeline जिसका पहला चरण artifact बनाता है और जिसके बाद के चरण इसे promote करते हैं।
- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): इस प्रथा पर निर्भर है ताकि हर उम्मीदवार release के रूप में परखा जाए।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): application-पक्ष सक्षमकर्ता जो वातावरण मानों को artifact से बाहर रखता है।
- [अपरिवर्तनीय इन्फ्रास्ट्रक्चर](../अपरिवर्तनीय-इन्फ्रास्ट्रक्चर/): server images पर लागू वही build-once अनुशासन।
- [GitOps](../gitops/): pull request द्वारा promotion जो एक digest को एक वातावरण की घोषणा से अगले में ले जाता है।
- [फ़ेल फ़ास्ट](../फ़ेल-फ़ास्ट/): startup पर विन्यास सत्यापित करें ताकि ग़लतियाँ deploy पर सामने आएँ।
- [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/): अपरिवर्तनीय पहचानकर्ताओं के ऊपर मानव-पठनीय संस्करण।
- [सीक्रेट मैनेजमेंट](../सीक्रेट-मैनेजमेंट/): artifact के बजाय credentials कहाँ से आते हैं।

## संदर्भ और आगे पढ़ने के लिए

- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। अध्याय 5, “Anatomy of the Deployment Pipeline”, “Only Build Your Binaries Once” का वर्णन करता है। <https://martinfowler.com/books/continuousDelivery.html>
- Adam Wiggins, *The Twelve-Factor App*, “V. Build, release, run”। <https://12factor.net/build-release-run>
- Adam Wiggins, *The Twelve-Factor App*, “III. Config”। <https://12factor.net/config>
- Jez Humble, continuousdelivery.com। <https://continuousdelivery.com/>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- SLSA, “Supply-chain Levels for Software Artifacts” विनिर्देश। <https://slsa.dev/spec/v1.0/>
- Sigstore दस्तावेज़ीकरण। <https://docs.sigstore.dev/>
- Kief Morris, “ImmutableServer”, martinfowler.com, 2013। <https://martinfowler.com/bliki/ImmutableServer.html>
