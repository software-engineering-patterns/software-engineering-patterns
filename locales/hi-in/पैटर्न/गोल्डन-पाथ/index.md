---
title: गोल्डन पाथ
slug: गोल्डन-पाथ
category: organizational
kind: pattern
summary: सामान्य engineering कार्यों के लिए एक रायशुदा, अच्छी तरह समर्थित, और वैकल्पिक मार्ग प्रदान करें, ताकि कुछ बनाने का सबसे आसान तरीका अनुशंसित तरीका भी हो।
aliases:
  - गोल्डन पाथ
  - सुनहरा पथ
  - पक्की सड़क
  - पक्का पथ
  - Golden Path
  - Paved road
  - Paved path
tags:
  - platform-engineering
  - developer-experience
  - standardization
  - self-service
related:
  - प्लेटफ़ॉर्म-टीम
  - सर्विस-टेम्पलेट
  - माइक्रोसर्विस-चेसिस
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
  - गोल्डन-हैमर
  - एनेबलिंग-टीम
  - डिप्लॉयमेंट-पाइपलाइन
  - इनर-सोर्स
---
# गोल्डन पाथ

## सारांश

एक golden path एक सामान्य engineering कार्य करने का एक अनुशंसित, समर्थित, end-to-end तरीका है, जैसे एक backend सर्विस, एक website, या एक data pipeline बनाना। यह एक प्रारंभिक template, पहले से जुड़े tooling, दस्तावेज़ीकरण, और इसके पीछे खड़ी एक टीम को बंडल करता है। टीमें अच्छे कारण होने पर पथ छोड़ सकती हैं, लेकिन इस पर रहना इतना आसान है कि अधिकांश यही चुनती हैं।

## अन्य नाम

पक्की सड़क (Paved road, Netflix का शब्द); पक्का पथ (paved path)। Spotify के engineering blog ने 2020 में “Golden Path” को लोकप्रिय बनाया, इसे कुछ बनाने के “opinionated and supported” पथ के रूप में वर्णित करते हुए।

## उद्देश्य

एक अच्छी तरह चले मार्ग को सस्ता और विश्वसनीय बनाकर software शुरू करने और चलाने की लागत घटाएँ, विकल्पों को वर्जित किए बिना, ताकि मानकीकरण आदेश के बजाय सुविधा से आए।

## समस्या

एक online यात्रा कंपनी चार वर्षों में 30 से 400 engineers तक बढ़ी है। हर टीम ने उचित स्थानीय विकल्प चुने हैं। आज पाँच web frameworks, deploy करने के तीन तरीके, चार logging libraries, दो metrics सिस्टम, और एक दर्जन हाथ से बने CI configurations हैं। एक नए engineer को पहला बदलाव ship करने के लिए तीन सप्ताह चाहिए, क्योंकि हर repository अलग तरह से सेट है और setup ज्ञान लोगों के दिमाग़ों में रहता है। engineers इसे “तब तक पूछते रहो जब तक कोई न जाने” विकास कहते हैं।

सुरक्षा हर टीम से एक कमज़ोर निर्भरता patch करने को कहती है; इसमें दो महीने लगते हैं, क्योंकि हर stack अलग तरह से patch करता है। observability टीम साझा dashboards नहीं बना सकती क्योंकि सर्विसें असंगत तरीकों से metrics उत्सर्जित करती हैं। जब एक टीम पुनर्गठित होती है, इसकी सर्विसें अनाथ बन जाती हैं जिन्हें कोई और संचालित करना नहीं जानता।

नेतृत्व की पहली प्रवृत्ति एक आदेश है: एक framework, एक deployment उपकरण, कोई अपवाद नहीं। वह अलग तरह से विफल होता है। आदेशित stack data टीम या mobile टीम में फ़िट नहीं होता, अपवादों के लिए समीक्षा board एक अड़चन बन जाता है, और टीमें चुपचाप इसके इर्द-गिर्द काम करती हैं। कंपनी को जो चाहिए वह सामान्य विकल्प को आसान विकल्प बनाने का एक तरीका है जबकि उन मामलों के लिए जगह छोड़ते हुए जिनमें यह फ़िट नहीं होता।

## संदर्भ और प्रभावी कारक

- **स्वायत्तता मूल्यवान है।** अपने उपकरण चुनने वाली टीमें तेज़ चलती हैं और अपने परिणामों की स्वामी होती हैं।
- **विखंडन महँगा है।** हर अतिरिक्त stack सुरक्षा patches, upgrades, onboarding, और operations की लागत गुणा करता है।
- **अधिकांश ज़रूरतें सामान्य हैं।** अधिकांश नई सर्विसों को एक ही चीज़ें चाहिए: एक build, एक deployment pipeline, logging, metrics, health checks, और secrets।
- **आदेश workarounds पैदा करते हैं।** इसके पीछे एक बेहतर पथ के बिना एक नियम का अनिच्छा से पालन होता है और चुपचाप उससे बचा जाता है।
- **कुछ ज़रूरतें विशेष हैं।** machine learning, real-time सिस्टम, और प्रयोग वैध रूप से अलग उपकरण चाहते हैं।
- **एक पथ को बनाए रखना होगा।** templates सड़ते हैं, संस्करण पुराने होते हैं, और दस्तावेज़ीकरण भटकता है जब तक कोई उनका स्वामी न हो।

## समाधान

आपका संगठन जो software बनाता है उसके सबसे सामान्य प्रकार चुनें और, हर एक के लिए, “मुझे एक नया चाहिए” से “यह production में चल रहा है और कोई on call है” तक एक समर्थित पथ परिभाषित करें। उस पथ को तेज़, प्रलेखित, और स्वामित्व वाला बनाएँ, और इसे अनिवार्य बनाए बिना default बनाएँ। बड़े संगठनों में, golden paths आमतौर पर एक [internal developer platform](https://en.wikipedia.org/wiki/Internal_developer_platform) का सबसे दृश्यमान हिस्सा होते हैं।

एक golden path में आमतौर पर शामिल हैं:

- **एक template या scaffolder** जो एक काम करते skeleton के साथ एक नई repository बनाता है: build file, परीक्षण, Dockerfile, CI pipeline, logging और metrics libraries, health endpoint, और स्वामित्व metadata। यह [सर्विस टेम्पलेट](../सर्विस-टेम्पलेट/) पैटर्न है, अक्सर एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) library पर निर्मित।
- **एक चरण-दर-चरण tutorial** जो एक engineer को पथ से गुज़ारता है, विकल्पों को समझाते हुए।
- **पहले से जुड़ा infrastructure**: एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/), परिवेश, dashboards, और alerts जो पहले दिन काम करते हैं।
- **एक सहायता प्रतिबद्धता**: एक नामित टीम जो पथ बनाए रखती है, प्रश्नों का उत्तर देती है, और upgrades ship करती है।
- **दृश्यमान परिपाटियाँ**: [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) ताकि पथ पर सर्विसें एक जैसी दिखें और उपकरण उस पर भरोसा कर सकें।

प्रतिभागी हैं:

- **Platform या सक्षम टीम**: पथ, इसके templates, और इसके upgrades की स्वामी है। आमतौर पर एक [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/), कभी-कभी अपनाने के लिए एक [एनेबलिंग टीम](../एनेबलिंग-टीम/) की मदद से।
- **Stream-aligned टीमें**: पथ के users। वे इसे अपनाना चुनती हैं और इस पर प्रतिक्रिया देती हैं।
- **Template और tooling**: scaffolder, libraries, और pipeline परिभाषाएँ।
- **Developer portal या catalog**: जहाँ paths खोजे जाते हैं और जहाँ सर्विसें अपने स्वामी और metadata दर्ज करती हैं, उदाहरण के लिए Backstage।
- **पथ से बाहर टीमें**: टीमें जो जानबूझकर भटकती हैं। वे अपने विकल्प की अतिरिक्त लागत की स्वामी हैं, और उनकी ज़रूरतें पथ के अगले संस्करण को सूचित करती हैं।

जो एक पथ को एक आदेशित मानक के बजाय golden बनाता है वह सौदा है जो यह प्रदान करता है: अगर आप इस पर रहते हैं, platform टीम upgrades, सुरक्षा patches, और सहायता उठाती है। अगर आप इसे छोड़ते हैं, आप छोड़ सकते हैं, लेकिन आप उन्हें स्वयं उठाते हैं। वही सौदा पथ को ईमानदार रखता है। अगर कई टीमें इसे छोड़ती हैं, तो वह एक संकेत है कि पथ उनकी सेवा नहीं करता।

एक golden path एक [गोल्डन हैमर](../गोल्डन-हैमर/) नहीं है। golden hammer anti-pattern एक परिचित उपकरण को हर समस्या पर लागू करता है चाहे यह फ़िट हो या नहीं। एक golden path एक परिभाषित, सामान्य मामले को कवर करता है, स्पष्ट रूप से बताता है कि यह किसके लिए नहीं है, और निकास खुला छोड़ता है।

## संरचना

```mermaid
flowchart LR
    Need[Team needs a new backend service] --> Portal[Developer portal: choose a golden path]
    Portal --> Scaffold[Scaffolder creates repo from template]
    Scaffold --> Repo[Repo with build, tests, CI, observability, ownership]
    Repo --> Pipeline[Pre-wired deployment pipeline]
    Pipeline --> Prod[Running in production with dashboards and alerts]
    Platform[Platform team] -->|maintains and upgrades| Scaffold
    Platform -->|publishes| Portal
    Prod -->|conformance and feedback| Platform
    Need -.->|deliberate exception| OffPath[Off-path stack, team owns the cost]
    OffPath -.->|requirements| Platform
```

एक टीम जिसे एक नई सर्विस चाहिए developer portal में प्रासंगिक पथ खोजती है और scaffolder चलाती है। इसे एक repository मिलती है जो पहले से build, परीक्षण, deploy करती है, और मानक telemetry उत्सर्जित करती है। platform टीम template बनाए रखती है और upgrades push करती है; एक अनुरूपता जाँच रिपोर्ट करती है कि कौन सी सर्विसें पथ से भटकी हैं। पथ छोड़ने वाली टीमें जानबूझकर ऐसा करती हैं, और उनके कारण पथ के अगले संस्करण में वापस खिलाए जाते हैं।

## उदाहरण

एक golden path का मुख्य artifact template और समय के साथ सर्विसों को इसके निकट रखने का एक तरीका है। यह TypeScript उदाहरण एक छोटा template catalog, एक scaffolder जो एक template से एक नई सर्विस render करता है, और एक अनुरूपता जाँच परिभाषित करता है जो मौजूदा सर्विसों की वर्तमान पथ से तुलना करती है।

```typescript
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export interface GoldenPath {
  id: string;
  version: string;
  description: string;
  notFor: string[];             // be explicit about what the path does not cover
  owners: string;               // team that supports the path
  files: Record<string, string>; // path -> template with {{placeholders}}
  conformance: ConformanceRule[];
}

export interface ConformanceRule {
  id: string;
  description: string;
  check: (repoDir: string) => Promise<boolean>;
}

export interface ServiceParams {
  name: string;
  owner: string;
  tier: "critical" | "standard";
}

const fileExists = (p: string) => access(p).then(() => true, () => false);

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Template placeholder {{${key}}} has no value`);
    return value;
  });
}

export async function scaffold(path: GoldenPath, params: ServiceParams, targetDir: string): Promise<string[]> {
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(params.name)) {
    throw new Error(`Service name "${params.name}" must be lowercase kebab-case`);
  }
  const values = { ...params, pathId: path.id, pathVersion: path.version };
  const written: string[] = [];
  for (const [relative, template] of Object.entries(path.files)) {
    const out = join(targetDir, relative);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, render(template, values));
    written.push(relative);
  }
  return written;
}

export async function conformance(path: GoldenPath, repoDir: string) {
  const results = await Promise.all(
    path.conformance.map(async (rule) => ({ rule: rule.id, description: rule.description, passed: await rule.check(repoDir) })),
  );
  const manifest = await readFile(join(repoDir, "catalog-info.yaml"), "utf8").catch(() => "");
  const onVersion = manifest.match(/golden-path-version: "?([\d.]+)"?/)?.[1];
  return { results, onVersion: onVersion ?? "off-path", latest: path.version };
}
```

platform टीम backend सर्विस पथ एक बार परिभाषित करती है। template files यहाँ संक्षिप्त हैं; एक वास्तविक पथ एक पूर्ण build, परीक्षण setup, और pipeline परिभाषा रखता है।

```typescript
const backendService: GoldenPath = {
  id: "backend-service-ts",
  version: "3.2.0",
  description: "HTTP service on Node.js with standard logging, metrics, health checks, and CI/CD",
  notFor: ["batch jobs (use data-pipeline)", "latency-critical streaming (talk to the platform team)"],
  owners: "team-developer-platform",
  files: {
    "catalog-info.yaml": [
      "apiVersion: backstage.io/v1alpha1",
      "kind: Component",
      "metadata:",
      "  name: {{name}}",
      "  annotations:",
      "    golden-path-id: {{pathId}}",
      '    golden-path-version: "{{pathVersion}}"',
      "spec:",
      "  type: service",
      "  lifecycle: production",
      "  owner: {{owner}}",
      "",
    ].join("\n"),
    "src/server.ts": [
      'import { createService } from "@travelco/service-chassis";',
      'const service = createService({ name: "{{name}}", tier: "{{tier}}" });',
      'service.get("/health/ready", () => ({ status: "ok" }));',
      "await service.listen();",
      "",
    ].join("\n"),
    ".ci/pipeline.yaml": "uses: travelco/pipelines/node-service@v3\nwith:\n  service: {{name}}\n  tier: {{tier}}\n",
  },
  conformance: [
    { id: "ownership", description: "Has catalog-info.yaml with an owner",
      check: async (dir) => (await readFile(join(dir, "catalog-info.yaml"), "utf8").catch(() => "")).includes("owner:") },
    { id: "shared-pipeline", description: "Uses the shared pipeline v3",
      check: async (dir) => (await readFile(join(dir, ".ci/pipeline.yaml"), "utf8").catch(() => "")).includes("node-service@v3") },
    { id: "chassis", description: "Depends on the service chassis",
      check: async (dir) => (await readFile(join(dir, "package.json"), "utf8").catch(() => "")).includes("@travelco/service-chassis") },
    { id: "health", description: "Exposes a readiness endpoint",
      check: async (dir) => (await fileExists(join(dir, "src/server.ts"))) &&
        (await readFile(join(dir, "src/server.ts"), "utf8")).includes("/health/ready") },
  ],
};
```

एक product टीम एक command में एक नई सर्विस बनाती है, और platform टीम हर रात सभी repositories में अनुरूपता जाँच चलाती है:

```typescript
const created = await scaffold(backendService, { name: "fare-alerts", owner: "team-pricing", tier: "standard" }, "./fare-alerts");
console.log(`Created ${created.length} files. Next: open the Golden Path tutorial, step 2.`);

const report = await conformance(backendService, "./legacy-bookings");
console.log(report);
// {
//   results: [
//     { rule: "ownership", description: "Has catalog-info.yaml with an owner", passed: true },
//     { rule: "shared-pipeline", description: "Uses the shared pipeline v3", passed: false },
//     { rule: "chassis", description: "Depends on the service chassis", passed: true },
//     { rule: "health", description: "Exposes a readiness endpoint", passed: true },
//   ],
//   onVersion: "2.4.0",
//   latest: "3.2.0",
// }
```

output जानकारी है, प्रवर्तन नहीं। legacy bookings सर्विस पथ के एक पुराने संस्करण पर है और v3 pipeline पर नहीं गई; platform टीम इसे upgrade करने के लिए एक pull request खोल सकती है, या पूछ सकती है कि यह क्यों नहीं गई। `notFor` सूची पर भी ध्यान दें: एक golden path जो स्पष्ट रूप से बताता है कि यह कहाँ रुकता है उस एक से कहीं अधिक भरोसेमंद है जो सब कुछ फ़िट करने का दावा करता है।

## कब उपयोग करें

- कई टीमें बार-बार एक ही प्रकार की चीज़ बनाती हैं (HTTP सर्विसें, web front ends, data pipelines)।
- विखंडन दृश्यमान रूप से आपको खर्च करा रहा है: धीमा onboarding, धीमी सुरक्षा patching, असंगत operations।
- आपके पास पथ का स्वामी होने और इसे वर्तमान रखने के लिए एक टीम है, या आप इसे वित्तपोषित कर सकते हैं।
- आप technology विकल्पों के लिए एक केंद्रीय अनुमोदन board के बिना संगति चाहते हैं।
- नए engineers को अपना पहला बदलाव ship करने में सप्ताह लगते हैं क्योंकि हर repository अलग तरह से सेट है।

## कब उपयोग न करें

- संगठन इतना छोटा है कि एक साझा wiki पृष्ठ और कुछ बातचीतें हर किसी को संरेखित रखती हैं। एक पूर्ण golden path program तब तक overhead है जब तक विखंडन चोट न पहुँचाए।
- कोई इसे बनाए नहीं रखेगा। एक अरखरखाव template किसी से भी बदतर है, क्योंकि यह हर नई सर्विस में पुराने संस्करण और पैटर्न फैलाता है।
- काम वास्तव में विविध है, टीमों में कोई सामान्य आकार नहीं (एक अनुसंधान प्रयोगशाला, असंबंधित अधिग्रहणों का एक portfolio)।
- आप पथ को अनिवार्य बनाने का इरादा रखते हैं। तब आप एक मानक डिज़ाइन कर रहे हैं, और आपको इसके बारे में ईमानदार होना चाहिए, एक अपवाद प्रक्रिया सहित।
- “पथ” इसके users की ज़रूरतों के बजाय एक टीम की प्राथमिकताओं को encode करेगा। पहले users से बात करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| तेज़ शुरुआत: सप्ताहों के बजाय मिनटों में एक production-तैयार सर्विस | पथ बनाने और बनाए रखने के लिए एक वित्तपोषित टीम चाहिए |
| संगति सुरक्षा patching, upgrades, और operations को सस्ता बनाती है | templates एक बार copy होते हैं; जब तक upgrades push न हों सर्विसें भटकती हैं |
| स्वायत्तता संरक्षित करता है; टीमें पथ छोड़ सकती हैं | पथ से बाहर सर्विसें अभी भी मौजूद हैं और अभी भी देखभाल चाहती हैं |
| onboarding और टीमों के बीच जाना आसान होता है | टीमों की ज़रूरतों से पीछे रहने वाला पथ उन्हें दूर भगाता है |
| default रूप से अच्छी प्रथा (observability, सुरक्षा, स्वामित्व) encode करता है | पथ के एक छद्म आदेश या एक golden hammer बनने का जोखिम |

केंद्रीय तनाव मानकीकरण और स्वायत्तता के बीच है। बहुत कम मानकीकरण, और संगठन हर जगह विखंडन लागतें चुकाता है। बहुत अधिक, नियमों द्वारा लागू, और यह workarounds, नाराज़गी, और ख़राब फ़िट में चुकाता है। golden path प्रोत्साहनों से तनाव हल करता है: यह मानक विकल्प को स्पष्ट रूप से सस्ता बनाता है, फिर अपनाने को इस संकेत के रूप में मापता है कि पथ अच्छा है या नहीं। अगर टीमें पथ छोड़ रही हैं, सही प्रतिक्रिया पथ सुधारना है, छोड़ने को वर्जित करना नहीं।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **पथ को एक product मानें।** users का साक्षात्कार लें, पहले deploy तक समय मापें, और एक roadmap प्रकाशित करें। इसकी स्वामी [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/) को एक product टीम की तरह व्यवहार करना चाहिए।
- **एक पथ से शुरू करें।** software का सबसे सामान्य प्रकार चुनें और और जोड़ने से पहले इसके पथ को उत्कृष्ट बनाएँ।
- **भटकाव हल करें।** scaffolding एक बार की प्रति है। स्वचालित pull requests के रूप में upgrades push करें, साझा तर्क को एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) जैसी versioned libraries में रखें, और अनुरूपता जाँचें चलाएँ।
- **सीमाओं के बारे में स्पष्ट रहें।** सूचीबद्ध करें कि हर पथ क्या कवर नहीं करता और इसके बजाय किससे बात करनी है।
- **छोड़ने को जानबूझकर बनाएँ, दंडात्मक नहीं।** catalog में एक छोटा नोट जो समझाता है कि एक सर्विस पथ से बाहर क्यों है पर्याप्त है। उन कारणों को इकट्ठा करें।
- **योगदान स्वीकार करें।** templates को एक [इनर सोर्स](../इनर-सोर्स/) project के रूप में चलाएँ, ताकि जिन टीमों को एक छोटा बदलाव चाहिए वे fork करने के बजाय इसे प्रस्तावित कर सकें।
- **परिणाम मापें।** “नई repo” से “पहले production deploy” तक समय, नवीनतम संस्करण पर सर्विसों का हिस्सा, और survey परिणाम आपको बताते हैं कि पथ काम करता है या नहीं।

## ज्ञात उपयोग

- स्पॉटिफ़ाई ने 2020 में अपने Golden Paths का वर्णन किया, backend, web, data, और machine learning काम के लिए tutorials के साथ, और Backstage, अपना developer portal, open-source किया, जिसकी Software Templates सुविधा scaffolding लागू करती है।
- नेटफ़्लिक्स engineers ने लंबे समय से अपनी केंद्रीय टीमों द्वारा प्रदान अच्छी तरह समर्थित उपकरणों और प्रथाओं के लिए “paved road” शब्द उपयोग किया है, टीमें off-road जाने के लिए स्वतंत्र।
- बैकस्टेज, अब एक Cloud Native Computing Foundation project, कई संगठनों द्वारा अपने golden paths के लिए portal और catalog के रूप में उपयोग होता है।
- सीएनसीएफ़ Platforms white paper golden paths और templates को एक आंतरिक platform की सामान्य क्षमताओं के रूप में वर्णित करता है।

## संबंधित पैटर्न

- [प्लेटफ़ॉर्म टीम](../प्लेटफ़ॉर्म-टीम/): वह टीम प्रकार जो आमतौर पर golden paths बनाती और बनाए रखती है।
- [सर्विस टेम्पलेट](../सर्विस-टेम्पलेट/): वह प्रारंभिक repository जो एक golden path उत्पन्न करता है; पथ इसके इर्द-गिर्द tutorials, सहायता, और upgrades जोड़ता है।
- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): एक साझा library जो scaffolding के बाद cross-cutting चिंताओं को upgrade योग्य रखती है।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): वह सिद्धांत जो पथ पर सर्विसों को एक जैसा दिखाता है।
- [गोल्डन हैमर](../गोल्डन-हैमर/): वह anti-pattern जिससे एक golden path को वैकल्पिक और दायरे में रहकर बचना होगा।
- [एनेबलिंग टीम](../एनेबलिंग-टीम/): stream-aligned टीमों को पथ अपनाने और इसकी प्रथाएँ सीखने में मदद करती है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): अधिकांश golden paths द्वारा पहले से जुड़ा एक मुख्य घटक।
- [इनर सोर्स](../इनर-सोर्स/): users को पथ के templates में सुधार योगदान देने देता है।

## संदर्भ और आगे पढ़ने के लिए

- Gary Niemen, “How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem”, Spotify Engineering, 2020। <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage दस्तावेज़ीकरण, “Software Templates”। <https://backstage.io/docs/features/software-templates/>
- Matthew Skelton और Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019। <https://teamtopologies.com/book>
- CNCF TAG App Delivery, “CNCF Platforms White Paper”। <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Evan Bottcher, “What I Talk About When I Talk About Platforms”, martinfowler.com, 2018। <https://martinfowler.com/articles/talk-about-platforms.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018। Service Template और Microservice Chassis पैटर्नों को कवर करती है।
- Wikipedia, “Platform engineering”। <https://en.wikipedia.org/wiki/Platform_engineering>
