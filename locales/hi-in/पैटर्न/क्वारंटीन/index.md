---
title: क्वारंटीन
slug: क्वारंटीन
category: cloud
kind: pattern
summary: packages, container images, और OS images जैसी तृतीय-पक्ष कलाकृतियों को एक अलग क्षेत्र में तब तक रोकें जब तक एक स्वचालित प्रक्रिया उन्हें सत्यापित न करे और उपयोग के लिए सुरक्षित चिह्नित न करे।
aliases:
  - संगरोध
  - क्वारंटीन
  - कलाकृति संगरोध
  - निर्भरता संगरोध
  - Quarantine
  - Artifact Quarantine
  - Dependency Quarantine
tags:
  - security
  - supply-chain
  - devops
  - governance
related:
  - गेटकीपर
  - डिफ़ेंस-इन-डेप्थ
  - डिप्लॉयमेंट-पाइपलाइन
  - पॉलिसी-ऐज़-कोड
  - सैंडबॉक्स
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - ज़ीरो-ट्रस्ट-आर्किटेक्चर
---
# क्वारंटीन

## सारांश

संगरोध पैटर्न आपकी टीम के बाहर से आने वाली हर कलाकृति को तब तक अविश्वसनीय मानता है जब तक अन्यथा सिद्ध न हो। नए packages, container images, infrastructure modules, और विक्रेता images एक अलग भंडार में उतरते हैं, स्वचालित जाँचों के एक परिभाषित समूह से गुज़रते हैं, और केवल तब एक विश्वसनीय भंडार में प्रकाशित होते हैं जिसे builds और तैनातियों को उपयोग करने की अनुमति है। जो कुछ भी विफल होता है वह बंद रहता है।

## अन्य नाम

कलाकृति संगरोध (artifact quarantine) और निर्भरता संगरोध (dependency quarantine)। repository उत्पाद अक्सर प्रवर्तन बिंदु को एक repository firewall कहते हैं।

## उद्देश्य

सुनिश्चित करें कि तृतीय-पक्ष software आपके कार्यभार में केवल तब प्रवेश करे जब उसे स्पष्ट, संगठन-अनुमोदित मानदंडों के विरुद्ध सत्यापित किया गया हो, और एक ऐसी कलाकृति का उपभोग असंभव बनाएँ जो पास नहीं हुई।

## समस्या

एक प्लेटफ़ॉर्म टीम कुछ सौ सर्विसें चलाती है। developers जब भी ज़रूरत हो npm packages जोड़ते हैं, सार्वजनिक container registries से base images खींचते हैं, और community repositories से Terraform modules कॉपी करते हैं। builds निर्भरताएँ सीधे सार्वजनिक internet से लाते हैं।

एक सोमवार एक लोकप्रिय package जिस पर एक logging library निर्भर है एक नया patch वर्ज़न प्रकाशित करता है। maintainer का खाता समझौता किया गया था, और नए वर्ज़न में एक post-install script है जो environment variables पढ़ती है और उन्हें एक दूरस्थ सर्वर पर भेजती है। क्योंकि सर्विसें केवल major वर्ज़न pin करती हैं, उस दिन चलने वाला हर build नया patch खींचता है। CI runners अपने परिवेश में तैनाती credentials रखते हैं। जब तक किसी को advisory दिखती है, दर्जनों builds script निष्पादित कर चुके होते हैं।

टीम के अपने कोड में कुछ भी ग़लत नहीं था। कमज़ोरी वह रास्ता था जिससे बाहरी कोड उनके सिस्टमों तक पहुँचा: “किसी ने इसे प्रकाशित किया” और “हमारे build ने इसे निष्पादित किया” के बीच कोई जाँच-चौकी नहीं थी। इस आकार की वास्तविक घटनाएँ, जैसे typosquatted packages, अपहृत maintainer खाते, और dependency confusion हमले, सामूहिक रूप से [supply chain attacks](https://en.wikipedia.org/wiki/Supply_chain_attack) कहलाती हैं। बाद में तैयार application को scan करना कुछ समस्याएँ खोजता है, लेकिन तब तक दुर्भावनापूर्ण कोड आपके build infrastructure पर चल चुका होता है।

## संदर्भ और प्रभावी कारक

- **तृतीय-पक्ष software अपरिहार्य है।** आधुनिक applications ज़्यादातर open-source निर्भरताएँ, सार्वजनिक base images, और विक्रेता components हैं।
- **सार्वजनिक स्रोत आपके नियंत्रण में नहीं।** packages बदले, हटाए, typosquat किए, या एक चुराए खाते से प्रकाशित किए जा सकते हैं।
- **developers को गति चाहिए।** एक प्रक्रिया जो एक patch release अनुमोदित करने में एक सप्ताह लेती है बायपास की जाएगी।
- **जाँचें कलाकृति प्रकार पर निर्भर करती हैं।** एक OS image सत्यापित करना एक Python wheel या एक Helm chart सत्यापित करने से अलग है।
- **विश्वास क्षीण होता है।** एक कलाकृति जो कल साफ़ थी उसमें कल एक गंभीर कमज़ोरी प्रकट हो सकती है।
- **प्रवर्तन तकनीकी होना चाहिए।** एक नीति जो कहती है “केवल अनुमोदित packages उपयोग करें” अनदेखी होती है जब तक builds भौतिक रूप से अननुमोदित तक न पहुँच सकें।
- **केंद्रीय बनाम स्थानीय स्वामित्व।** एक केंद्रीय टीम प्रक्रिया को मानकीकृत कर सकती है, लेकिन हर कार्यभार की अतिरिक्त आवश्यकताएँ हो सकती हैं।

## समाधान

कलाकृति भंडारण को दो क्षेत्रों में बाँटें और उनके बीच एक स्वचालित सत्यापन प्रक्रिया रखें।

1. **अनुरोध।** एक उपभोक्ता (एक developer, एक pipeline, या एक निर्भरता bot) स्रोत और सटीक वर्ज़न या digest से एक कलाकृति माँगता है। अभी कुछ भी उपयोग योग्य नहीं।
2. **ग्रहण।** संगरोध प्रक्रिया जाँचती है कि अनुरोध अधिकृत है, बाहरी स्रोत से कलाकृति लाती है, और उसे एक अविश्वसनीय भंडार में संग्रहित करती है जिसे builds नहीं पढ़ सकते।
3. **सत्यापन।** कलाकृति के विरुद्ध जाँचों की एक श्रृंखला चलती है। सामान्य जाँचों में अखंडता (hash स्रोत द्वारा प्रकाशित से मेल खाता है), उत्पत्ति (अपेक्षित प्रकाशक से एक मान्य हस्ताक्षर या attestation), ज्ञात कमज़ोरियाँ, malware पहचान, license संगतता, और प्रकार-विशिष्ट नियम जैसे “कोई install scripts नहीं” या “image non-root के रूप में चलती है” शामिल हैं।
4. **निर्णय और प्रकाशन।** अगर हर आवश्यक जाँच पास होती है, तो कलाकृति एक सत्यापन रिपोर्ट के साथ एनोटेट होकर बिना बदले एक विश्वसनीय भंडार में कॉपी होती है। रिपोर्ट रिकॉर्ड करती है कि क्या जाँचा गया, परिणाम, और एक समाप्ति तिथि जिसके बाद निर्णय अब मान्य नहीं। अगर कोई जाँच विफल होती है, तो कलाकृति संगरोध में रहती है और अनुरोधकर्ता को कारण बताया जाता है।
5. **संकेत।** प्रक्रिया एक इवेंट जारी करती है ताकि उपभोक्ता और dashboards जानें कि कलाकृति उपलब्ध है या अस्वीकृत।

उपभोक्ता केवल विश्वसनीय भंडार से निर्भरताएँ हल करने के लिए कॉन्फ़िगर हैं। नेटवर्क और पहचान नियंत्रण अविश्वसनीय भंडार और सार्वजनिक internet को build agents से पहुँच से बाहर बनाते हैं।

संगरोध कभी कलाकृति को संशोधित नहीं करता। यह तय करता है, मरम्मत नहीं करता। एक कमज़ोर निर्भरता ठीक करने का मतलब है एक नया वर्ज़न माँगना और उसे भी संगरोध से गुज़ारना।

प्रतिभागी हैं:

- **उपभोक्ता**: कलाकृतियाँ माँगता है और केवल विश्वसनीय उपयोग करता है।
- **बाहरी स्रोत**: एक सार्वजनिक registry, विक्रेता download site, या community repository।
- **अविश्वसनीय भंडार**: लाई गई लेकिन असत्यापित कलाकृतियों के लिए एक अलग रोक क्षेत्र।
- **सत्यापन pipeline**: जाँचों का कॉन्फ़िगर योग्य समूह, अक्सर [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/) से परिभाषित।
- **विश्वसनीय भंडार**: वह आंतरिक registry या feed जिससे builds और तैनातियाँ उपभोग करते हैं।
- **सत्यापन रिपोर्ट**: हर निर्णय का हस्ताक्षरित या संग्रहित साक्ष्य, एक समाप्ति के साथ।

## संरचना

```mermaid
flowchart LR
    Dev[Consumer] -->|1. request name@version| Intake[Quarantine intake]
    Intake -->|2. fetch| Public[(Public registry)]
    Intake -->|store| Untrusted[(Untrusted store)]
    Untrusted --> Checks{3. Verification checks}
    Checks -->|pass| Trusted[(Trusted registry)]
    Checks -->|fail| Rejected[Rejected, reason recorded]
    Trusted -->|5. event: available| Dev
    Build[Build agents] -->|resolve only| Trusted
    Build -.-x|blocked by network policy| Public
```

उपभोक्ता एक विशिष्ट कलाकृति माँगता है। intake उसे अविश्वसनीय भंडार में लाता है। जाँचें वहाँ चलती हैं, जहाँ कुछ भी उसे एक build के हिस्से के रूप में निष्पादित नहीं कर सकता। पास होने वाली कलाकृतियाँ byte दर byte, अपनी रिपोर्ट के साथ, विश्वसनीय registry में कॉपी होती हैं; विफल होने वाली कारण के साथ रिकॉर्ड होती हैं। build agents केवल विश्वसनीय registry तक पहुँच सकते हैं, जो वह टुकड़ा है जो एक नीति को एक लागू नियंत्रण में बदलता है।

## उदाहरण

यह TypeScript सर्विस npm packages के लिए संगरोध अनुरोध संभालती है। हर जाँच एक छोटा फ़ंक्शन है जो एक निर्णय लौटाता है, इसलिए अलग कलाकृति प्रकार अलग जाँच सूचियाँ जोड़ सकते हैं। registry और scanners interfaces हैं, क्योंकि व्यवहार में वे बाहरी उत्पाद हैं।

```typescript
type Verdict = { check: string; passed: boolean; severity: "blocking" | "advisory"; detail: string };

interface ArtifactRef { ecosystem: "npm"; name: string; version: string }

interface FetchedArtifact {
  ref: ArtifactRef;
  tarball: Uint8Array;
  sha512: string;            // computed locally, base64
  publishedIntegrity: string; // what the registry metadata claims
  manifest: { scripts?: Record<string, string>; license?: string };
  attestation?: { issuer: string; subject: string };
}

interface VerificationReport {
  ref: ArtifactRef;
  sha512: string;
  verdicts: Verdict[];
  trusted: boolean;
  verifiedAt: string;
  expiresAt: string;
}

type Check = (artifact: FetchedArtifact) => Promise<Verdict>;

interface QuarantineDeps {
  fetchFromUpstream(ref: ArtifactRef): Promise<FetchedArtifact>;
  saveUntrusted(artifact: FetchedArtifact): Promise<void>;
  publishTrusted(artifact: FetchedArtifact, report: VerificationReport): Promise<void>;
  recordRejection(report: VerificationReport): Promise<void>;
  emit(event: { type: "ArtifactTrusted" | "ArtifactRejected"; report: VerificationReport }): Promise<void>;
  now(): Date;
}

export class PackageQuarantine {
  constructor(
    private readonly deps: QuarantineDeps,
    private readonly checks: Check[],
    private readonly validityDays = 30,
  ) {}

  async process(ref: ArtifactRef): Promise<VerificationReport> {
    if (!/^\d+\.\d+\.\d+(-[\w.]+)?$/.test(ref.version)) {
      throw new Error(`Exact versions only; got "${ref.version}"`);
    }
    const artifact = await this.deps.fetchFromUpstream(ref);
    await this.deps.saveUntrusted(artifact);

    // Run every check so the report is complete, even after a failure.
    const verdicts = await Promise.all(
      this.checks.map((check) =>
        check(artifact).catch((error: unknown): Verdict => ({
          check: check.name || "unknown",
          passed: false, // a check that crashes is a failure, never a pass
          severity: "blocking",
          detail: `check errored: ${String(error)}`,
        })),
      ),
    );

    const now = this.deps.now();
    const report: VerificationReport = {
      ref,
      sha512: artifact.sha512,
      verdicts,
      trusted: verdicts.every((v) => v.passed || v.severity === "advisory"),
      verifiedAt: now.toISOString(),
      expiresAt: new Date(now.getTime() + this.validityDays * 86_400_000).toISOString(),
    };

    if (report.trusted) {
      await this.deps.publishTrusted(artifact, report);
      await this.deps.emit({ type: "ArtifactTrusted", report });
    } else {
      await this.deps.recordRejection(report);
      await this.deps.emit({ type: "ArtifactRejected", report });
    }
    return report;
  }
}
```

जाँचें स्वयं सामान्य फ़ंक्शन हैं। ये चार अखंडता, उत्पत्ति, install-समय कोड निष्पादन, और ज्ञात कमज़ोरियों को कवर करती हैं:

```typescript
declare const vulnerabilityDb: { lookup(ref: ArtifactRef): Promise<{ id: string; cvss: number }[]> };

const integrityMatches: Check = async function integrityMatches(a) {
  const ok = a.publishedIntegrity === `sha512-${a.sha512}`;
  return { check: "integrity", passed: ok, severity: "blocking", detail: ok ? "hash matches" : "hash mismatch" };
};

const hasProvenance: Check = async function hasProvenance(a) {
  const ok = a.attestation !== undefined && a.attestation.issuer.startsWith("https://");
  return { check: "provenance", passed: ok, severity: "advisory", detail: ok ? `attested by ${a.attestation!.issuer}` : "no attestation" };
};

const noInstallScripts: Check = async function noInstallScripts(a) {
  const risky = ["preinstall", "install", "postinstall"].filter((s) => a.manifest.scripts?.[s]);
  return { check: "install-scripts", passed: risky.length === 0, severity: "blocking", detail: risky.join(", ") || "none" };
};

const noCriticalVulns: Check = async function noCriticalVulns(a) {
  const critical = (await vulnerabilityDb.lookup(a.ref)).filter((v) => v.cvss >= 9);
  return { check: "vulnerabilities", passed: critical.length === 0, severity: "blocking", detail: critical.map((v) => v.id).join(", ") || "no critical findings" };
};

declare const deps: QuarantineDeps;
const quarantine = new PackageQuarantine(deps, [integrityMatches, hasProvenance, noInstallScripts, noCriticalVulns]);

const report = await quarantine.process({ ecosystem: "npm", name: "date-fns", version: "3.6.0" });
console.log(report.trusted ? "available in internal registry" : report.verdicts.filter((v) => !v.passed));
```

उपभोग पक्ष पर, build का package manager केवल विश्वसनीय registry की ओर इशारा करता है, और एक pipeline चरण फिर से जाँचता है कि हर हल की गई कलाकृति के पास एक ऐसी रिपोर्ट है जो समाप्त नहीं हुई। वह दूसरी जाँच “विश्वास क्षीण होता है” कारक को संभालती है: 40 दिन पहले अनुमोदित एक कलाकृति को अगले release द्वारा उपयोग से पहले फिर से सत्यापित करना होगा।

## कब उपयोग करें

- आपका कार्यभार आपकी टीम के बाहर बनी कलाकृतियों का उपभोग करता है: open-source packages, सार्वजनिक container images, community infrastructure modules, या विक्रेता OS images और installers।
- एक समझौता की गई निर्भरता के गंभीर परिणाम होंगे, जैसे production credentials, ग्राहक डेटा, या विनियमित सिस्टमों तक पहुँच।
- आपको auditors या ग्राहकों को दिखाना है कि कौन से तृतीय-पक्ष components अनुमोदित थे, किसके द्वारा, और किस साक्ष्य पर।
- कई टीमें उन्हीं बाहरी स्रोतों का उपभोग करती हैं और एक साझा, मानकीकृत सत्यापन प्रक्रिया से लाभ उठाएँगी।
- आप पहले से एक आंतरिक कलाकृति registry या mirror चलाते हैं और उसे एकमात्र पहुँच योग्य स्रोत बना सकते हैं।

## कब उपयोग न करें

- उन कलाकृतियों के लिए जिन्हें आपकी अपनी pipeline आपके अपने source से बनाती है। उन्हें एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) के ज़रिए हस्ताक्षर और promotion चाहिए, जहाँ [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) परीक्षित bytes को समान रखता है, संगरोध नहीं।
- runtime पर अविश्वसनीय requests या डेटा मान्य करने के लिए। वह एक [गेटकीपर](../गेटकीपर/) या input सत्यापन का काम है, एक कलाकृति प्रक्रिया का नहीं।
- जब टीम के पास कोई सहमत सत्यापन नियम नहीं। अस्पष्ट मानदंडों वाला एक संगरोध या तो सब कुछ अनुमोदित करता है या सब कुछ रोकता है।
- बिना secrets और बिना production पथ वाले फेंकने योग्य prototypes के लिए, जहाँ ऊपरी भार जोखिम से अधिक है।
- निरंतर scanning के प्रतिस्थापन के रूप में। संगरोध पास करना एक समय-बिंदु निर्णय है, स्थायी गारंटी नहीं।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| अविश्वसनीय कोड कभी बिना जाँचे builds या production तक नहीं पहुँचता | “एक नया वर्ज़न मौजूद है” और “हम इसे उपयोग कर सकते हैं” के बीच विलंब जोड़ता है |
| हर तृतीय-पक्ष कलाकृति का एक audit योग्य रिकॉर्ड बनाता है | दो भंडार और एक सत्यापन pipeline चलाने और सुरक्षित करने की ज़रूरत |
| प्रति टीम दोहराने के बजाय supply chain जाँचों को केंद्रीकृत करता है | false positives developers को रोकते हैं और जुगाड़ों को आमंत्रित करते हैं |
| सद्भावना से नहीं, नेटवर्क और पहचान नियंत्रणों से लागू | तत्काल सुरक्षा patches को भी संगरोध की प्रतीक्षा करनी होगी जब तक एक तेज़ पथ न हो |
| समाप्त होने वाली रिपोर्टें आवधिक पुनर्मूल्यांकन को मजबूर करती हैं | जाँचें केवल ज्ञात समस्याएँ खोजती हैं; नया malware पास हो सकता है |

केंद्रीय तनाव सुरक्षा और developer प्रवाह के बीच है। आपकी जोड़ी हर जाँच एक दुर्भावनापूर्ण या कमज़ोर कलाकृति का जोखिम घटाती है, और हर जाँच देरी और एक वैध अनुरोध के अस्वीकृत होने का एक और तरीक़ा भी जोड़ती है। अगर संगरोध धीमा या अपारदर्शी है, तो developers हाथ से कोड vendor करेंगे या internet तक दूसरा रास्ता खोजेंगे, और आप पहले से कम सुरक्षित रह जाते हैं। इसे तेज़ और स्व-सेवा रखें: स्वचालित जाँचें, दिन नहीं मिनट, स्पष्ट अस्वीकृति कारण, और महत्वपूर्ण सुरक्षा सुधारों के लिए एक त्वरित पथ जो फिर भी अवरोधक जाँचें चलाता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **सटीक वर्ज़न या digests माँगें।** “latest” को संगरोध करना अर्थहीन है; एक tag जिस कलाकृति की ओर इशारा करता है वह अनुमोदन के बाद बदल सकती है।
- **sandbox के बिना सत्यापन के दौरान कभी निष्पादित न करें।** कुछ जाँचें, जैसे गतिशील malware विश्लेषण, को कलाकृति चलानी होती है। वह एक फेंकने योग्य, नेटवर्क-प्रतिबंधित [सैंडबॉक्स](../सैंडबॉक्स/) में करें, कभी साझा build agents पर नहीं।
- **बंद होकर विफल हों।** एक जाँच जो crash होती है या timeout होती है एक विफलता है। अधूरी रिपोर्ट वाली कलाकृति विश्वसनीय नहीं।
- **बायपास कठिन बनाएँ।** build agents की सीधी internet पहुँच रोकें, और पहचान नियंत्रण उपयोग करें ताकि केवल संगरोध प्रक्रिया विश्वसनीय भंडार में लिख सके। यहीं [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/) और [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/) पैटर्न से मिलते हैं।
- **विश्वसनीय कलाकृतियों को फिर से scan करें।** नई कमज़ोरियाँ रोज़ प्रकट होती हैं। संग्रहित कलाकृतियों पर जाँचें फिर से चलाएँ और एक अवरोधक निष्कर्ष दिखने पर विश्वास रद्द करें।
- **इसे अस्थिर-test संगरोध से अलग रखें।** टीमें अविश्वसनीय tests को मुख्य suite से बाहर ले जाकर भी “संगरोध” करती हैं। वह प्रथा नाम साझा करती है, उद्देश्य नहीं।
- **इसे ख़रीदने पर विचार करें।** repository firewall उत्पाद और संकलित open-source catalogs इसका अधिकांश लागू करते हैं। उनकी लागत को अपनी प्रक्रिया चलाने के विरुद्ध तौलें।
- **ज्ञात-ख़राब नमूनों से टेस्ट करें।** जानबूझकर विफल होने वाली कलाकृतियों का एक छोटा समूह रखें (ग़लत hash, install scripts, ज्ञात गंभीर कमज़ोरी) और यह सिद्ध करने के लिए उन्हें नियमित रूप से संगरोध से चलाएँ कि जाँचें अभी भी रोकती हैं।

## ज्ञात उपयोग

- माइक्रोसॉफ़्ट का एज़्योर आर्किटेक्चर सेंटर कंटेनर इमेजों, पैकेजों, कोड-के-रूप-में-इन्फ़्रास्ट्रक्चर मॉड्यूलों, और ऑपरेटिंग सिस्टम इमेजों के लिए पैटर्न दस्तावेज़ित करता है।
- सिक्योर सप्लाई चेन कंज़म्पशन फ़्रेमवर्क (S2C2F), अब Open Source Security Foundation (OpenSSF) के तहत रखा गया, open-source निर्भरताओं को आंतरिक mirrors के ज़रिए ग्रहण करने और उपयोग से पहले उन्हें scan करने की सिफ़ारिश करता है।
- सोनाटाइप का repository firewall उत्पाद नीति का उल्लंघन करने वाले open-source components को एक repository manager तक पहुँचने से पहले संगरोध कर सकता है।
- ईमेल सुरक्षा उत्पाद संदिग्ध संदेशों को वितरण से पहले समीक्षा के लिए संगरोध करते हैं, उसी विचार का एक पुराना अनुप्रयोग।

## संबंधित पैटर्न

- [गेटकीपर](../गेटकीपर/): किनारे पर runtime requests को मान्य और साफ़ करता है; संगरोध software कलाकृतियों को build में प्रवेश से पहले मान्य करता है।
- [डिफ़ेंस इन डेप्थ](../डिफ़ेंस-इन-डेप्थ/): संगरोध एक परत है, जिसके बाद निरंतर scanning और runtime नियंत्रण आते हैं।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): केवल विश्वसनीय कलाकृतियों का उपभोग करता है और release से पहले अपनी जाँचें जोड़ता है।
- [पॉलिसी ऐज़ कोड](../पॉलिसी-ऐज़-कोड/): सत्यापन नियमों को व्यक्त करता है ताकि वे versioned, समीक्षित, और परीक्षण योग्य हों।
- [सैंडबॉक्स](../सैंडबॉक्स/): उन जाँचों के लिए अलग परिवेश जिन्हें एक कलाकृति निष्पादित करनी है।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): आंतरिक समकक्ष, आपकी अपनी कलाकृतियों को build से production तक बिना बदले रखता है।
- [ज़ीरो ट्रस्ट आर्किटेक्चर](../ज़ीरो-ट्रस्ट-आर्किटेक्चर/): किसी input पर इस कारण कभी भरोसा न करने का व्यापक रुख़ कि वह कहाँ से आया।

## संदर्भ और आगे पढ़ने के लिए

- Microsoft, “Quarantine pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/quarantine>
- Microsoft, “Gatekeeper pattern”, Azure Architecture Center। <https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- OpenSSF, “Secure Supply Chain Consumption Framework (S2C2F)”। <https://github.com/ossf/s2c2f>
- OpenSSF, “SLSA: Supply-chain Levels for Software Artifacts”। <https://slsa.dev/>
- National Institute of Standards and Technology, *Cybersecurity Supply Chain Risk Management Practices for Systems and Organizations*, NIST Special Publication 800-161 Revision 1, 2022।
- National Institute of Standards and Technology, *Secure Software Development Framework (SSDF) Version 1.1*, NIST Special Publication 800-218, 2022।
- Marc Ohm, Henrik Plate, Arnold Sykosch, और Michael Meier, “Backstabber's Knife Collection: A Review of Open Source Software Supply Chain Attacks”, DIMVA 2020, Springer, 2020।
- Wikipedia, “Supply chain attack”। <https://en.wikipedia.org/wiki/Supply_chain_attack>
