---
title: कंटीन्यूअस डिप्लॉयमेंट
slug: कंटीन्यूअस-डिप्लॉयमेंट
category: devops
kind: pattern
summary: स्वचालित pipeline पास करने वाला हर बदलाव स्वचालित रूप से production में जाता है, बिना किसी मानव release चरण के, निगरानी और स्वचालित rollback द्वारा सुरक्षित।
aliases:
  - कंटीन्यूअस डिप्लॉयमेंट
  - सतत परिनियोजन
  - Continuous Deployment
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - कंटीन्यूअस-डिलीवरी
  - डिप्लॉयमेंट-पाइपलाइन
  - कैनरी-रिलीज़
  - फ़ीचर-टॉगल
  - ट्रंक-आधारित-डेवलपमेंट
  - स्मोक-टेस्ट
  - सर्विस-लेवल-ऑब्जेक्टिव
  - रोलिंग-डिप्लॉयमेंट
---
# कंटीन्यूअस डिप्लॉयमेंट

## सारांश

Continuous Deployment [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/) को एक क़दम आगे ले जाता है: कोई manual release निर्णय नहीं। स्वचालित [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) पास करने वाला हर commit अपने आप production में deploy होता है, आमतौर पर merge होने के मिनटों से एक घंटे के भीतर। production निगरानी, progressive rollout, और स्वचालित rollback मानव gate को बदलते हैं।

## उद्देश्य

एक merged बदलाव से वास्तविक उपयोगकर्ता feedback तक के समय को उस न्यूनतम तक घटाएँ जिसकी automation अनुमति देता है, हर production बदलाव को जितना संभव हो छोटा रखें, और समाप्त-लेकिन-अप्रकाशित काम की queue हटाएँ, मानव स्वीकृति के बजाय स्वचालित सत्यापन पर भरोसा करके।

## समस्या

एक food delivery app चलाती एक टीम की कल्पना करें जो पहले से Continuous Delivery का अभ्यास करती है। हर हरा build release योग्य है, और एक release में एक click लगता है। फिर भी व्यवहार में बटन सप्ताह में दो बार दबाया जाता है, जो भी on call हो उसके द्वारा, बदलाव सूची पर एक त्वरित नज़र के बाद। दबावों के बीच, 30 से 60 बदलाव जमा होते हैं।

मानव gate थोड़ी सुरक्षा जोड़ता है। बटन दबाने वाला व्यक्ति सार्थक रूप से 40 बदलावों की समीक्षा नहीं कर सकता, इसलिए स्वीकृति एक रस्म बन जाती है। यह देरी और batch आकार ज़रूर जोड़ता है: जब एक मंगलवार की release विफल checkouts में एक उछाल पैदा करती है, टीम को आठ लोगों के 40 बदलावों को bisect करना होता है, जिनमें से कुछ दूसरे काम पर चले गए और context खो चुके हैं। restaurant पृष्ठ पर एक typo का एक-पंक्ति सुधार उपयोगकर्ताओं तक पहुँचने के लिए तीन दिन प्रतीक्षा करता है बिना किसी कारण के सिवाय इसके कि अगली release गुरुवार को है।

Timothy Fitz ने 2009 में IMVU में इस गतिशीलता का वर्णन किया: एक बार आपके स्वचालित tests और production निगरानी इतने अच्छे हों कि एक मनुष्य gate पर कुछ नहीं जोड़ता, gate का मुख्य प्रभाव हर release को बड़ा और धीमा बनाना है।

## संदर्भ और प्रभावी कारक

- **batch आकार जोखिम चलाता है।** प्रति deployment एक बदलाव कारण और प्रभाव को स्पष्ट बनाता है; चालीस नहीं।
- **बड़े batches की मानव स्वीकृति उथली है।** लोग सार्थक रूप से उसकी समीक्षा नहीं कर सकते जो उन्होंने नहीं लिखा, इसलिए gate अक्सर सुरक्षा के बजाय सुरक्षा का एहसास देता है।
- **स्वचालित tests कभी सब कुछ नहीं पकड़ते।** कुछ विफलताएँ केवल वास्तविक traffic, वास्तविक डेटा, और वास्तविक पैमाने के तहत दिखती हैं।
- **production सत्यापित कर सकता है।** metrics, logs, और [सिंथेटिक मॉनिटरिंग](../सिंथेटिक-मॉनिटरिंग/) regressions का जल्दी पता लगा सकते हैं अगर आप सही चीज़ें मापें।
- **कुछ बदलावों को वैसे भी एक मनुष्य चाहिए**, जैसे सुविधाएँ जिनकी marketing को घोषणा करनी है, कानूनी समीक्षा, या ग्राहक संवाद।
- **एक ख़राब deployment की लागत भिन्न होती है।** एक web पृष्ठ पर एक टूटा बटन एक दूषित ledger या एक असुरक्षित चिकित्सा device से भिन्न है।
- **rollback सस्ता होना चाहिए** स्वचालित deployment के सुरक्षित होने के लिए।

## समाधान

manual release चरण हटाएँ और जो प्रयास इसमें लगता था उसे स्वचालित सुरक्षा उपायों में निवेश करें जो हर deployment से पहले और बाद चलते हैं।

- **हर हरा commit deploy करें।** जब pipeline पास होती है, deployment स्वचालित रूप से शुरू होता है। कोई बटन नहीं दबाता।
- **बदलावों को छोटा रखें।** [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) और बार-बार integration का मतलब है कि हर deployment में एक या कुछ commits हैं।
- **deploy को release से अलग करें।** उपयोगकर्ताओं के लिए तैयार न होने वाला कोड एक [फ़ीचर टॉगल](../फ़ीचर-टॉगल/) के पीछे अंधेरे में ship होता है। deployment निरंतर है; सुविधा release एक अलग, जानबूझकर विकल्प रहता है, अक्सर product टीम द्वारा किया।
- **क्रमिक रूप से roll out करें।** पहले एक छोटे टुकड़े पर deploy करें, एक [कैनरी रिलीज़](../कैनरी-रिलीज़/) के रूप में, और केवल तब चौड़ा करें जब स्वास्थ्य अच्छा रहे। एक [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/) न्यूनतम है।
- **deploy करने के बाद स्वचालित रूप से सत्यापित करें।** नए संस्करण के विरुद्ध [स्मोक टेस्ट](../स्मोक-टेस्ट/) चलाएँ और त्रुटि दरों और latency की पिछले संस्करण से तुलना करें, एक [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/) जैसे उद्देश्यों का उपयोग करते हुए।
- **सत्यापन विफल होने पर स्वचालित रूप से rollback करें**, और एक मनुष्य के देखने तक आगे के deployments रोकें।
- **एक ब्रेक दें।** एक deployment freeze switch लोगों को एक incident या एक संवेदनशील व्यावसायिक घटना के दौरान प्रवाह रोकने देता है।

प्रतिभागी हैं:

- **Deployment pipeline**: हर commit के लिए एक सत्यापित artifact उत्पन्न करती है।
- **Deploy controller**: हरे artifacts उठाता है, उन्हें क्रमिक रूप से deploy करता है, और promote या rollback का निर्णय लेता है।
- **Health signals**: त्रुटि दर, latency, saturation, और पूर्ण orders जैसे व्यावसायिक metrics।
- **Rollback mechanism**: पिछले artifact पर जल्दी लौटता है, जिसके लिए पीछे की ओर संगत डेटा बदलाव चाहिए।
- **Freeze switch**: automation के लिए एक operator-नियंत्रित रोक।
- **Feature toggles**: नियंत्रित करते हैं कि उपयोगकर्ता क्या देखते हैं, जो deploy है उससे स्वतंत्र।

## संरचना

```mermaid
flowchart LR
    Merge[Merge to mainline] --> Pipeline[Deployment pipeline]
    Pipeline -->|fail| Stop[Stop the line]
    Pipeline -->|pass| Freeze{Deploy freeze on?}
    Freeze -->|yes| Hold[Hold until lifted]
    Freeze -->|no| Canary[Deploy to canary slice]
    Canary --> Verify{Healthy compared with baseline?}
    Verify -->|yes| Full[Roll out to all instances]
    Verify -->|no| Rollback[Automatic rollback and alert]
```

Continuous Delivery की संरचना से एकमात्र अंतर यह है कि “व्यवसाय तय करता है” हीरा चला गया है, deployment के बाद स्वचालित जाँचों से बदला। एक merged बदलाव pipeline से सीधे एक canary टुकड़े में बहता है। deploy controller canary के स्वास्थ्य की आधार-रेखा से तुलना करता है और या तो बदलाव को हर instance तक promote करता है या इसे rollback करता है और एक मनुष्य को page करता है। एक freeze switch प्रवाह रोक सकता है, लेकिन default ship करना है।

## उदाहरण

यह TypeScript deploy controller pipeline के एक हरे artifact को प्रकाशित करने के बाद चलता है। यह एक canary टुकड़े पर deploy करता है, एक स्थिर खिड़की के लिए स्वास्थ्य देखता है, इसकी स्थिर संस्करण से तुलना करता है, और या तो promote या rollback करता है। infrastructure कॉलें छोटे interfaces के पीछे बैठती हैं, इसलिए निर्णय तर्क परखने में आसान है।

```typescript
// deploy-controller/controller.ts
interface Artifact {
  version: string;
  imageDigest: string;
  commitSha: string;
}

interface HealthSnapshot {
  requests: number;
  errorRate: number;     // 0..1
  p99LatencyMs: number;
  checkoutSuccessRate: number; // business signal, 0..1
}

interface Platform {
  deployCanary(artifact: Artifact, trafficPercent: number): Promise<void>;
  promote(artifact: Artifact): Promise<void>;
  rollbackCanary(): Promise<void>;
  health(slice: "canary" | "stable", windowSeconds: number): Promise<HealthSnapshot>;
}

interface Controls {
  isDeployFrozen(): Promise<boolean>;
  notify(message: string): Promise<void>;
}

interface Policy {
  canaryTrafficPercent: number;
  observationSeconds: number;
  checkIntervalSeconds: number;
  minRequests: number;
  maxErrorRateIncrease: number;     // absolute, for example 0.005
  maxLatencyRatio: number;          // canary p99 / stable p99
  maxCheckoutSuccessDrop: number;   // absolute, for example 0.01
}

export type Verdict = { healthy: true } | { healthy: false; reason: string };

export function judge(canary: HealthSnapshot, stable: HealthSnapshot, policy: Policy): Verdict {
  if (canary.requests < policy.minRequests) return { healthy: true }; // not enough data yet to judge
  if (canary.errorRate - stable.errorRate > policy.maxErrorRateIncrease) {
    return { healthy: false, reason: `error rate ${canary.errorRate.toFixed(4)} vs ${stable.errorRate.toFixed(4)}` };
  }
  if (canary.p99LatencyMs > stable.p99LatencyMs * policy.maxLatencyRatio) {
    return { healthy: false, reason: `p99 ${canary.p99LatencyMs} ms vs ${stable.p99LatencyMs} ms` };
  }
  if (stable.checkoutSuccessRate - canary.checkoutSuccessRate > policy.maxCheckoutSuccessDrop) {
    return { healthy: false, reason: "checkout success rate dropped" };
  }
  return { healthy: true };
}

const sleep = (seconds: number) => new Promise((r) => setTimeout(r, seconds * 1000));

export async function deployContinuously(
  artifact: Artifact,
  platform: Platform,
  controls: Controls,
  policy: Policy,
): Promise<"deployed" | "rolled-back" | "held"> {
  if (await controls.isDeployFrozen()) {
    await controls.notify(`Deploy of ${artifact.version} held: freeze is on.`);
    return "held";
  }

  await platform.deployCanary(artifact, policy.canaryTrafficPercent);
  const checks = Math.ceil(policy.observationSeconds / policy.checkIntervalSeconds);

  for (let i = 0; i < checks; i++) {
    await sleep(policy.checkIntervalSeconds);
    const [canary, stable] = await Promise.all([
      platform.health("canary", policy.checkIntervalSeconds),
      platform.health("stable", policy.checkIntervalSeconds),
    ]);
    const verdict = judge(canary, stable, policy);
    if (!verdict.healthy) {
      await platform.rollbackCanary();
      await controls.notify(
        `Rolled back ${artifact.version} (${artifact.commitSha.slice(0, 8)}): ${verdict.reason}. Deploys paused for review.`,
      );
      return "rolled-back";
    }
  }

  await platform.promote(artifact);
  await controls.notify(`Deployed ${artifact.version} to all instances.`);
  return "deployed";
}
```

pipeline का अंतिम चरण इसे एक रूढ़िवादी नीति के साथ बुलाता है। controller सादा कोड है, इसलिए आप गढ़े snapshots के साथ `judge` को unit test कर सकते हैं और एक नकली `Platform` के विरुद्ध पूरा प्रवाह चला सकते हैं।

```typescript
// deploy-controller/main.ts
import { deployContinuously } from "./controller.js";
import { kubernetesPlatform, slackAndFlagControls } from "./adapters.js";

const artifact = {
  version: process.env.BUILD_VERSION!,
  imageDigest: process.env.IMAGE_DIGEST!,
  commitSha: process.env.GIT_SHA!,
};

const outcome = await deployContinuously(artifact, kubernetesPlatform("orders-api"), slackAndFlagControls(), {
  canaryTrafficPercent: 5,
  observationSeconds: 600,
  checkIntervalSeconds: 60,
  minRequests: 500,
  maxErrorRateIncrease: 0.005,
  maxLatencyRatio: 1.25,
  maxCheckoutSuccessDrop: 0.01,
});

process.exitCode = outcome === "rolled-back" ? 1 : 0;
```

व्यावसायिक संकेत मायने रखता है। कई regressions `200 OK` लौटाते हैं और फिर भी product तोड़ते हैं, इसलिए पूर्ण checkouts में गिरावट अक्सर सबसे शुरुआती ईमानदार alarm है।

## कब उपयोग करें

- web सर्विसें और backend APIs जिन्हें आप स्वयं संचालित करते हैं, जहाँ एक नया संस्करण deploy करना आपके नियंत्रण में है और मिनट लेता है।
- एक विश्वसनीय, तेज़ pipeline और अच्छी production निगरानी वाली टीमें, जो पाती हैं कि manual release चरण एक रबर स्टैम्प बन गया है।
- products जहाँ वास्तविक उपयोगकर्ताओं से तेज़ feedback बाहरी घटनाओं के साथ releases समन्वित करने से अधिक मायने रखता है।
- जब rollback सस्ता और सुरक्षित हो, क्योंकि डेटाबेस बदलाव पीछे की ओर संगत हैं और artifacts रखे जाते हैं।
- जब आप प्रति deployment सबसे छोटा संभव बदलाव चाहते हैं ताकि incidents का श्रेय देना आसान हो।

## कब उपयोग न करें

- software जिसे उपयोगकर्ता स्वयं install और अद्यतन करते हैं (app stores के ज़रिए mobile apps, desktop applications, embedded firmware)। आप आंतरिक testers के लिए निरंतर deploy कर सकते हैं, लेकिन सार्वजनिक release की अपनी लय है।
- ऐसे सिस्टम जहाँ एक अकेला ख़राब बदलाव अपरिवर्तनीय हानि पहुँचा सकता है, जैसे चिकित्सा devices, उड़ान नियंत्रण, या कुछ वित्तीय settlement सिस्टम, जब तक नियमन और आपका सुरक्षा मामला स्पष्ट रूप से स्वचालित release की अनुमति न दें।
- जब test suite या निगरानी कमज़ोर हो। मज़बूत स्वचालित सत्यापन के बिना, मानव gate हटाना आपकी एकमात्र सुरक्षा हटाता है। पहले Continuous Delivery का अभ्यास करें।
- अनुबंध या नियम जो हर production बदलाव की दस्तावेज़ित मानव स्वीकृति की माँग करते हैं। एक स्वचालित, auditable स्वीकृति चरण के साथ Continuous Delivery बेहतर फिट है।
- जब deployments विघटनकारी हों (downtime, खोए sessions, cache warm-up तूफ़ान)। अधिक बार deploy करने से पहले deployment तंत्र ठीक करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| सबसे छोटे संभव batches, इसलिए incidents एक बदलाव की ओर इशारा करते हैं | बहुत मज़बूत स्वचालित tests और production निगरानी चाहिए |
| समाप्त लेकिन अप्रकाशित काम की कोई queue नहीं | फिसलने वाले bugs एक मानव नज़र के बिना वास्तविक उपयोगकर्ताओं तक पहुँचते हैं |
| developers context ताज़ा रहते production में अपना बदलाव देखते हैं | हर बदलाव को डेटा और पिछले संस्करण के साथ पीछे की ओर संगत होना चाहिए |
| release औपचारिकता और on-call release कर्तव्य हटाता है | सुविधा launches को व्यवसाय के साथ समन्वित रहने के लिए toggles चाहिए |
| rollback, observability, और लचीलेपन में निवेश के लिए मजबूर करता है | कुछ audit और बदलाव-स्वीकृति व्यवस्थाओं को संतुष्ट करना कठिन |

केंद्रीय तनाव स्वचालित भरोसे और मानव विवेक के बीच है। एक मानव gate सुरक्षित लगता है, लेकिन व्यवहार में यह एक कमज़ोर जाँच है जो batches को बड़ा बनाती है। Continuous Deployment इसे हटाता है और विवेक को पहले (tests, code review, और toggles में) और बाद में (निगरानी और स्वचालित rollback में) ले जाता है। यह एक अच्छा व्यापार तभी है जब वे स्वचालित जाँचें मनुष्य की नज़र से बेहतर हों। अगर नहीं, तो आप तेज़ी से bugs ship करेंगे, इसलिए gate हटाने से पहले अपने सुरक्षा जाल की गुणवत्ता के बारे में ईमानदार रहें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **स्वास्थ्य संकेत सावधानी से चुनें।** त्रुटि दर और latency crashes पकड़ते हैं। व्यावसायिक metrics (orders, sign-ins, भुगतान) सूक्ष्म विफलताएँ पकड़ते हैं। उसी समय चल रहे स्थिर संस्करण के विरुद्ध तुलना करें, कल के विरुद्ध नहीं।
- **आँकने के लिए पर्याप्त traffic की माँग करें।** 20 अनुरोध serve करने वाला एक canary कुछ साबित नहीं करता। एक न्यूनतम अनुरोध गिनती और एक न्यूनतम अवलोकन समय सेट करें।
- **एक स्वचालित rollback के बाद रुकें।** एक regression के ऊपर दूसरे commits deploy करते रहें और आप वह साफ़ श्रेय खो देते हैं जो इस पैटर्न को काम कराता है।
- **freeze switch को खोजने में आसान बनाएँ** और log करें कि किसने इसे उपयोग किया। छुट्टियाँ, प्रमुख sales घटनाएँ, और सक्रिय incidents सामान्य कारण हैं।
- **डेटाबेस बदलावों को संगत रखें।** expand और contract उपयोग करें, ताकि application को rollback करना कभी ऐसे schema से न मिले जिसे यह पढ़ नहीं सकता।
- **change log को पठनीय रखें।** हर deployment को इसके commit, pull request, और लेखक से link करें, ताकि कोई भी देख सके कि क्या live है।
- **code review अभी भी मायने रखता है**, और तर्कसंगत रूप से अधिक, क्योंकि यह अब production से पहले अंतिम मानव नज़र है।

## ज्ञात उपयोग

- आईएमवीयू, जैसा Timothy Fitz ने 2009 में वर्णित किया, हर commit पर एक cluster-व्यापी test suite चलाता था और पास होने वाले बदलावों को दिन में कई बार production में deploy करता था।
- एट्सी ने 2010 के दशक की शुरुआत में अपने Deployinator उपकरण के साथ प्रति दिन दर्जनों बार production में deploy करने का सार्वजनिक रूप से वर्णन किया।
- फ़ेसबुक की web परत एक अर्ध-निरंतर push मॉडल पर चली गई, जो “Rapid release at massive scale” (2017) में वर्णित है।
- कई सॉफ़्टवेयर-एज़-ए-सर्विस कंपनियाँ Argo CD, Spinnaker, या GitHub Actions जैसे उपकरणों को Argo Rollouts या Flagger जैसे progressive delivery controllers के साथ मिलाकर हर merged pull request को स्वचालित रूप से deploy करती हैं।

## संबंधित पैटर्न

- [कंटीन्यूअस डिलीवरी](../कंटीन्यूअस-डिलीवरी/): पूर्वापेक्षा; Continuous Deployment इसका manual release निर्णय हटाता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): वह स्वचालित सत्यापन प्रदान करती है जिसे हर commit को पास करना होता है।
- [कैनरी रिलीज़](../कैनरी-रिलीज़/): स्वचालित deployment के पीछे सामान्य progressive rollout।
- [रोलिंग डिप्लॉयमेंट](../रोलिंग-डिप्लॉयमेंट/): instances को धीरे-धीरे बदलने का एक सरल तरीक़ा।
- [फ़ीचर टॉगल](../फ़ीचर-टॉगल/): सुविधा release को continuous deployment से अलग करता है।
- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): हर deploy किए batch को छोटा रखता है।
- [स्मोक टेस्ट](../स्मोक-टेस्ट/): महत्वपूर्ण पथों की एक तेज़ deployment-पश्चात जाँच।
- [सर्विस लेवल ऑब्जेक्टिव](../सर्विस-लेवल-ऑब्जेक्टिव/): rollback ट्रिगर करने वाली स्वास्थ्य सीमाएँ परिभाषित करता है।

## संदर्भ और आगे पढ़ने के लिए

- Timothy Fitz, “Continuous Deployment”, 2009। <https://timothyfitz.com/2009/02/08/continuous-deployment/>
- Timothy Fitz, “Continuous Deployment at IMVU: Doing the impossible fifty times a day”, 2009। <https://timothyfitz.com/2009/02/10/continuous-deployment-at-imvu-doing-the-impossible-fifty-times-a-day/>
- Jez Humble, “Continuous Delivery vs Continuous Deployment”, continuousdelivery.com, 2010। <https://continuousdelivery.com/2010/08/continuous-delivery-vs-continuous-deployment/>
- Jez Humble और David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010। <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Eric Ries, *The Lean Startup*, Crown Business, 2011, जो IMVU में continuous deployment पर चर्चा करती है।
- Chuck Rossi, “Rapid release at massive scale”, Engineering at Meta, 2017। <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Betsy Beyer, Niall Richard Murphy, David K. Rensin, Kent Kawahara, और Stephen Thorne (संपादक), *The Site Reliability Workbook*, O'Reilly, 2018, अध्याय 16, “Canarying Releases”। <https://sre.google/workbook/canarying-releases/>
- Nicole Forsgren, Jez Humble, और Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018। <https://itrevolution.com/product/accelerate/>
- Wikipedia, “Continuous deployment”। <https://en.wikipedia.org/wiki/Continuous_deployment>
