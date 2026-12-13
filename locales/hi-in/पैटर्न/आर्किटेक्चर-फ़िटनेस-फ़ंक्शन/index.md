---
title: आर्किटेक्चर फ़िटनेस फ़ंक्शन
slug: आर्किटेक्चर-फ़िटनेस-फ़ंक्शन
category: organizational
kind: pattern
summary: एक स्वचालित, वस्तुनिष्ठ जाँच जो आपको बताती है कि सिस्टम में अभी भी वह architectural विशेषता है या नहीं जिसकी आप परवाह करते हैं।
aliases:
  - आर्किटेक्चर फ़िटनेस फ़ंक्शन
  - फ़िटनेस फ़ंक्शन
  - आर्किटेक्चरल फ़िटनेस फ़ंक्शन
  - आर्किटेक्चर परीक्षण
  - Architecture Fitness Function
  - Fitness Function
  - Architectural Fitness Function
  - Architecture Test
tags:
  - architecture
  - evolutionary-architecture
  - automation
  - continuous-delivery
related:
  - आर्किटेक्चर-डिसीज़न-रिकॉर्ड
  - डिप्लॉयमेंट-पाइपलाइन
  - कंटीन्यूअस-इंटीग्रेशन
  - केऑस-इंजीनियरिंग
  - कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट
  - टेस्ट-पिरामिड
  - मॉड्यूलर-मोनोलिथ
  - बिग-बॉल-ऑफ़-मड
---
# आर्किटेक्चर फ़िटनेस फ़ंक्शन

## सारांश

एक architecture fitness function एक स्वचालित जाँच है जो मापती है कि एक सिस्टम एक architectural लक्ष्य को कितनी अच्छी तरह पूरा करता है: एक dependency नियम, एक latency budget, एक coupling सीमा, एक सुरक्षा गुण। यह बार-बार चलता है, आमतौर पर build pipeline में, और जब सिस्टम भटकता है तो ज़ोर से विफल होता है। विचार Neal Ford, Rebecca Parsons, और Patrick Kua की *Building Evolutionary Architectures* से आता है, जो [fitness function](https://en.wikipedia.org/wiki/Fitness_function) शब्द evolutionary computing से उधार लेती है।

## अन्य नाम

फ़िटनेस फ़ंक्शन (Fitness Function), आर्किटेक्चरल फ़िटनेस फ़ंक्शन (Architectural Fitness Function), आर्किटेक्चर परीक्षण (Architecture Test)। “Fitness function-driven development” test-driven development की भावना में, उन्हें पहले लिखने का वर्णन करता है।

## उद्देश्य

उन architectural इरादों को जो सामान्य रूप से आरेखों और लोगों के दिमाग़ों में रहते हैं निष्पादन योग्य, वस्तुनिष्ठ जाँचों में बदलें, ताकि architecture मायने रखने वाली विशेषताओं को चुपचाप क्षय किए बिना जल्दी विकसित हो सके।

## समस्या

एक टीम एक insurance कंपनी के लिए एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) बनाती है। उनकी architecture पहले दिन स्पष्ट है: `policies`, `claims`, और `billing` modules केवल हर module के सार्वजनिक API के ज़रिए बात करते हैं, domain कोड कभी infrastructure import नहीं करता, और quote endpoint 95वें percentile पर 300 milliseconds के भीतर उत्तर देता है। यह सब निर्णय records के एक समूह में लिखा है।

अठारह महीने और चालीस developers बाद, इनमें से कुछ भी सच नहीं। समय-सीमा दबाव में एक developer ने “बस इस एक बार” `billing` से सीधे एक `claims` repository import किया। दूसरे ने एक domain entity के अंदर एक database query डाली। एक library upgrade ने quote गणनाओं में 150 milliseconds जोड़े, और किसी ने नोटिस नहीं किया क्योंकि कार्यात्मक परीक्षण अभी भी पास हुए। हर उल्लंघन छोटा था और अपने pull request में उचित लगा। code review ने उन्हें चूक दिया क्योंकि समीक्षक जाँचते हैं कि क्या बदला, न कि बदलाव पूरे के साथ क्या करता है।

architecture वैसे ही क्षय हुई जैसे architectures आमतौर पर होती हैं: एक समय में एक विश्वसनीय shortcut, कुछ भी कहने के लिए नहीं कि “यह उस रेखा को पार करता है जिस पर हम सहमत हुए।” जब तक कोई देखता है, सिस्टम एक [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/) की ओर अच्छी तरह बढ़ चुका है, और सीमाओं को बहाल करना अपने आप में एक project है।

## संदर्भ और प्रभावी कारक

- **प्रतिक्रिया के बिना architecture क्षय होती है।** unit और कार्यात्मक परीक्षण व्यवहार सत्यापित करते हैं; वे संरचना, प्रदर्शन, या अन्य [non-functional requirements](https://en.wikipedia.org/wiki/Non-functional_requirement) के बारे में कुछ नहीं कहते।
- **मनुष्य वैश्विक जाँचों में ख़राब हैं।** समीक्षक diffs देखते हैं, dependency graphs या प्रदर्शन रुझान नहीं।
- **बदलाव निरंतर है।** आप चाहते हैं कि टीमें सिस्टम को स्वतंत्र रूप से बदलें, जिसका मतलब है कि guardrails स्वचालित होने चाहिए।
- **सब कुछ मापने योग्य नहीं।** कुछ गुण, जैसे “समझने में आसान”, वस्तुनिष्ठ जाँचों का विरोध करते हैं।
- **जाँचों की लागतें हैं।** धीमी या अस्थिर जाँचें अक्षम हो जाती हैं; अत्यधिक सख़्त जाँचें वैध बदलाव रोकती हैं।
- **विशेषताएँ प्रतिस्पर्धा करती हैं।** एक के लिए अनुकूलन (मान लीजिए, प्रदर्शन) दूसरी को ख़राब कर सकता है (मान लीजिए, modularity), इसलिए आपको एक साथ कई देखनी होंगी।

## समाधान

इस सिस्टम के लिए सबसे अधिक मायने रखने वाली architectural विशेषताओं की पहचान करें, और हर एक के लिए एक स्वचालित function लिखें जो इसे मापता है और एक pass, एक fail, या एक अंक लौटाता है। इन functions को निरंतर चलाएँ: जब वे तेज़ हों तो हर commit पर, जब धीमे हों तो रात में या प्रति release, और जब उन्हें वास्तविक traffic चाहिए तो production में।

Ford, Parsons, और Kua fitness functions को कई आयामों पर वर्गीकृत करते हैं। सबसे उपयोगी हैं:

- **परमाणु या समग्र।** एक परमाणु function एक विशेषता को अलगाव में जाँचता है (packages के बीच कोई चक्र नहीं)। एक समग्र कई परस्पर क्रिया करती विशेषताओं को एक साथ जाँचता है (एक सुरक्षा scan चलते समय load के तहत latency)।
- **ट्रिगर या निरंतर।** ट्रिगर functions एक घटना पर चलते हैं, जैसे एक commit या एक deployment। निरंतर functions लगातार निगरानी करते हैं, जैसे production alerts करते हैं।
- **स्थिर या गतिशील।** एक स्थिर function की एक निश्चित सीमा है (bundle 250 KB से कम)। एक गतिशील संदर्भ के साथ बदलता है (latency सीमाएँ जो load पर निर्भर करती हैं)।
- **स्वचालित या मैनुअल।** स्वचालन लक्ष्य है, लेकिन एक स्पष्ट स्वामी और checklist के साथ एक मैनुअल जाँच भी गिनती है।

प्रतिभागी हैं:

- **Architectural विशेषता**: वह गुण जिसे आप संरक्षित करना चाहते हैं, जैसे modularity, प्रदर्शन, या सुरक्षा।
- **Fitness function**: वह कोड जो इसे मापता है और सीमा बताता है।
- **निष्पादन संदर्भ**: pipeline चरण, निर्धारित job, या production monitor जो इसे चलाता है।
- **निर्णय record**: सीमा का तर्क, ताकि लोग जानें कि function क्यों मौजूद है और इसे बदलना कब सुरक्षित है।

मुख्य कदम आख़िरी है: एक fitness function एक architectural निर्णय का निष्पादन योग्य रूप है। एक [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/) समझाता है कि billing को claims में क्यों नहीं पहुँचना चाहिए; एक fitness function सुनिश्चित करता है कि यह नहीं पहुँचता।

## संरचना

```mermaid
flowchart LR
    ADR[Decision records] -->|define goals and thresholds| FF[Fitness functions]
    Code[Commit] --> P[Deployment pipeline]
    P --> U[Unit and functional tests]
    P --> FFS[Atomic fitness functions: dependencies, size, cycles]
    P --> FFL[Holistic fitness functions: load and security tests]
    FF --> FFS
    FF --> FFL
    Prod[Production] --> FFC[Continual fitness functions: SLO monitors]
    FFS & FFL & FFC -->|fail or trend| Team[Team decides: fix or revise decision]
```

निर्णय लक्ष्य प्रदान करते हैं। तेज़ परमाणु functions हर commit पर unit परीक्षणों के बगल में चलते हैं; धीमे समग्र वाले [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) में बाद में चलते हैं; निरंतर वाले production पर नज़र रखते हैं। हर विफलता टीम को जाती है, जो या तो कोड ठीक करती है या जानबूझकर निर्णय और इसकी सीमा संशोधित करती है।

## उदाहरण

insurance monolith के लिए ये fitness functions Node के अंतर्निहित test runner के साथ चलते हैं। पहला imports scan करके module सीमाओं और domain-infrastructure नियम को लागू करता है। दूसरा उस परिणाम file का उपयोग करके एक प्रदर्शन budget रखता है जो एक load test लिखता है। दोनों हर commit पर चलने के लिए पर्याप्त तेज़ हैं।

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";

const SRC = "src";
const MODULES = ["policies", "claims", "billing"] as const;
type ModuleName = (typeof MODULES)[number];

interface ImportEdge {
  file: string;
  target: string;
}

async function* sourceFiles(dir: string): AsyncGenerator<string> {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* sourceFiles(full);
    else if (/\.tsx?$/.test(entry.name) && !entry.name.endsWith(".test.ts")) yield full;
  }
}

async function importsIn(dir: string): Promise<ImportEdge[]> {
  const edges: ImportEdge[] = [];
  const importPattern = /^\s*import\s[^;]*?from\s+["']([^"']+)["']/gm;
  for await (const file of sourceFiles(dir)) {
    const text = await readFile(file, "utf8");
    for (const match of text.matchAll(importPattern)) {
      const spec = match[1]!;
      const target = spec.startsWith(".") ? path.normalize(path.join(path.dirname(file), spec)) : spec;
      edges.push({ file, target });
    }
  }
  return edges;
}

function moduleOf(p: string): ModuleName | undefined {
  const [root, name] = path.normalize(p).split(path.sep);
  return root === SRC ? MODULES.find((m) => m === name) : undefined;
}

test("modules depend on each other only through their public api", async () => {
  const violations = (await importsIn(SRC)).filter(({ file, target }) => {
    const from = moduleOf(file);
    const to = moduleOf(target);
    if (!from || !to || from === to) return false;
    return path.normalize(target) !== path.join(SRC, to, "api");
  });
  assert.deepEqual(
    violations.map((v) => `${v.file} -> ${v.target}`),
    [],
    "Cross-module imports must go through src/<module>/api (see ADR 4)",
  );
});

test("domain code never imports infrastructure", async () => {
  const violations: string[] = [];
  for (const m of MODULES) {
    for (const { file, target } of await importsIn(path.join(SRC, m, "domain"))) {
      if (target.includes(`${path.sep}infrastructure`) || ["pg", "node:http"].includes(target)) {
        violations.push(`${file} -> ${target}`);
      }
    }
  }
  assert.deepEqual(violations, [], "Domain must stay free of infrastructure (see ADR 2)");
});

interface LoadTestSummary {
  endpoint: string;
  requests: number;
  p95Ms: number;
  errorRate: number;
}

test("quote endpoint stays within its latency budget", async () => {
  const summary = JSON.parse(await readFile("reports/load-test-quote.json", "utf8")) as LoadTestSummary;
  assert.ok(summary.requests >= 5_000, "Too few requests for a meaningful percentile");
  assert.ok(summary.p95Ms <= 300, `p95 was ${summary.p95Ms} ms; budget is 300 ms (see ADR 9)`);
  assert.ok(summary.errorRate < 0.001, `error rate ${summary.errorRate} exceeds 0.1%`);
});
```

ध्यान दें कि हर विफलता message नियम के पीछे के निर्णय record का हवाला देता है। जब एक function विफल होता है, developer सीखता है कि क्या उल्लंघन हुआ और क्यों कहाँ पढ़ना है, जो ठीक वही जानकारी है जो कोड ठीक करने और निर्णय में बदलाव प्रस्तावित करने के बीच तय करने के लिए चाहिए। एक वास्तविक project में आप संभवतः हाथ से बने import scanner को एक समर्पित उपकरण से बदलेंगे जैसे TypeScript के लिए dependency-cruiser या Java के लिए ArchUnit, जो path aliases, re-exports, और type-only imports समझते हैं।

## कब उपयोग करें

- सिस्टम से कई योगदानकर्ताओं के साथ वर्षों तक विकसित होने की अपेक्षा है, और आप चाहते हैं कि इसके मुख्य गुण उस विकास से बचें।
- आपके पास architectural नियम (layering, module सीमाएँ, कोई चक्र नहीं) हैं जो छोटे तरीकों से टूटते रहते हैं।
- विशिष्ट गुणवत्ता विशेषताओं के स्पष्ट लक्ष्य हैं: latency budgets, bundle आकार, उपलब्धता [service-level objectives](https://en.wikipedia.org/wiki/Service-level_objective), dependency ताज़गी, license अनुपालन।
- आप architectures migrate कर रहे हैं, उदाहरण के लिए एक strangler दृष्टिकोण के साथ, और लक्ष्य की ओर प्रगति को वस्तुनिष्ठ रूप से ट्रैक करना चाहते हैं।
- आपके पास पहले से एक [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/) है जहाँ नई स्वचालित जाँचें चल सकती हैं।

## कब उपयोग न करें

- विशेषता को सार्थक रूप से मापा नहीं जा सकता, और कोई भी प्रतिनिधि जिसे आप स्वचालित कर सकते हैं गुमराह करेगा (उदाहरण के लिए, रखरखाव क्षमता के माप के रूप में कोड की पंक्तियाँ गिनना)।
- सिस्टम एक अल्पकालिक prototype या [स्पाइक](../स्पाइक/) है जिसकी architecture फेंक दिए जाने की अपेक्षा है।
- टीम architectural लक्ष्य पर सहमत नहीं हुई है। एक विवादित नियम को एक विफल build के रूप में encode करना एक डिज़ाइन चर्चा को pipeline पर लड़ाई में बदल देता है। पहले एक ADR या RFC के ज़रिए तय करें, फिर स्वचालित करें।
- जाँच इतनी धीमी या अस्थिर होगी कि यह आत्मविश्वास जोड़े बिना वितरण रोकती है। इसे एक निर्धारित run में ले जाएँ या इसे फिर से डिज़ाइन करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| architectural क्षय उस commit पर पकड़ा जाता है जो इसका कारण बनता है | अच्छे fitness functions लिखने में प्रयास और विशेषज्ञता लगती है |
| नियम वस्तुनिष्ठ और दृश्यमान हैं, कबीलाई ज्ञान नहीं | ख़राब चुने metrics खेल को आमंत्रित करते हैं या ग़लत लक्ष्य encode करते हैं |
| टीमें guardrails के अंदर स्वतंत्र रूप से कोड बदल सकती हैं | सख़्त सीमाएँ वैध, जानबूझकर बदलाव रोक सकती हैं |
| रुझान दिखाते हैं कि विशेषताएँ समय के साथ कैसे विकसित होती हैं | धीमी समग्र जाँचें प्रतिक्रिया loop लंबा करती हैं |
| विशेषताओं के बीच लाभ-हानि को स्पष्ट बनाता है | रखरखाव भार: जाँचों को architecture के साथ विकसित होना होगा |

केंद्रीय तनाव सुरक्षा और चपलता के बीच है। fitness functions इसलिए मौजूद हैं ताकि आप सिस्टम को जल्दी विकसित कर सकें, फिर भी हर एक विकास पर एक बाधा है। रास्ता सीमाओं को क़ानूनों के रूप में नहीं, निर्णयों के रूप में मानना है: हर fitness function को एक दर्ज कारण तक पहुँचना चाहिए, और एक सीमा बदलना आसान, दृश्यमान, और जानबूझकर होना चाहिए, उसी समीक्षा के ज़रिए जो किसी अन्य निर्णय को बदलती है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **उन विशेषताओं से शुरू करें जो चोट पहुँचाती हैं।** दो या तीन चुनें जो वास्तव में क्षय हुई हैं या जिन पर व्यवसाय निर्भर है। पहले दिन एक दर्जन fitness functions शोर का नुस्खा है।
- **मौजूदा उपकरण उपयोग करें।** dependency नियम: dependency-cruiser, ArchUnit, या वे module सीमाएँ जिनका आपका build उपकरण समर्थन करता है। प्रदर्शन: load-testing उपकरण जो सारांश export करते हैं। सुरक्षा: dependency और container scanners। [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/) सर्विस संगतता के लिए fitness functions हैं।
- **हर जाँच को गति के अनुसार रखें।** तेज़ संरचनात्मक जाँचें हर commit पर [टेस्ट पिरामिड](../टेस्ट-पिरामिड/) के unit परीक्षणों के बगल में चलती हैं। load और सुरक्षा परीक्षण बाद के pipeline चरणों में चलते हैं। production monitors और [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/) प्रयोग निरंतर, समग्र fitness functions के रूप में कार्य करते हैं।
- **big-bang के बजाय ratchet करें।** एक legacy codebase के लिए, आज के उल्लंघनों को एक आधार रेखा के रूप में दर्ज करें और केवल नए वालों पर विफल हों। समय के साथ आधार रेखा घटाएँ।
- **विफलताओं को समझाएँ।** एक विफलता message को नियम, आपत्तिजनक कोड, और तर्क कहाँ रहता है इसका नाम देना चाहिए।
- **fitness functions की production कोड की तरह समीक्षा करें।** वे architecture का हिस्सा हैं। सीमाओं में बदलाव उसी जाँच के योग्य हैं जो उनके द्वारा संरक्षित कोड में बदलाव।

## ज्ञात उपयोग

- फ़ोर्ड, पार्सन्स, कुआ, और बाद में Pramod Sadalage *Building Evolutionary Architectures* में Thoughtworks ग्राहक काम से कई fitness functions प्रलेखित करते हैं।
- आर्कयूनिट Java codebases में architecture नियमों को unit परीक्षणों के रूप में लिखने के लिए व्यापक रूप से उपयोग होता है।
- डिपेंडेंसी-क्रूज़र JavaScript और TypeScript projects के लिए dependency नियमों को सत्यापित और दृश्य बनाता है।
- थॉटवर्क्स ने fitness function-driven development पर मार्गदर्शन प्रकाशित किया है, विचार को test-first लागू करते हुए।
- नेटफ़्लिक्स का Chaos Monkey और इसके उत्तराधिकारी, जो production में लचीलेपन का निरंतर परीक्षण करते हैं, अक्सर समग्र, निरंतर fitness functions के रूप में उद्धृत होते हैं।

## संबंधित पैटर्न

- [आर्किटेक्चर डिसीज़न रिकॉर्ड](../आर्किटेक्चर-डिसीज़न-रिकॉर्ड/): दर्ज करता है कि एक नियम क्यों मौजूद है; fitness function इसे लागू करता है।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): जहाँ अधिकांश ट्रिगर fitness functions चलते हैं।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): तेज़ fitness functions को उनकी commit-दर-commit लय देता है।
- [केऑस इंजीनियरिंग](../केऑस-इंजीनियरिंग/): लचीलेपन के लिए एक समग्र, निरंतर fitness function।
- [कंज़्यूमर-ड्रिवन कॉन्ट्रैक्ट](../कंज़्यूमर-ड्रिवन-कॉन्ट्रैक्ट/): सर्विसों के बीच संगतता के लिए fitness functions।
- [टेस्ट पिरामिड](../टेस्ट-पिरामिड/): यह तय करने में मदद करता है कि परीक्षण suite में हर fitness function कहाँ है।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): लागू module सीमाओं पर निर्भर है, एक शास्त्रीय fitness function लक्ष्य।
- [बिग बॉल ऑफ़ मड](../बिग-बॉल-ऑफ़-मड/): वह अंतिम स्थिति जिसे fitness functions रोकने के लिए हैं।

## संदर्भ और आगे पढ़ने के लिए

- Neal Ford, Rebecca Parsons, और Patrick Kua, *Building Evolutionary Architectures: Support Constant Change*, O'Reilly, 2017। software architecture के लिए शब्द प्रस्तुत किया।
- Neal Ford, Rebecca Parsons, Patrick Kua, और Pramod Sadalage, *Building Evolutionary Architectures: Automated Software Governance*, दूसरा संस्करण, O'Reilly, 2022। साथी site: <https://evolutionaryarchitecture.com/>
- Mark Richards और Neal Ford, *Fundamentals of Software Architecture*, O'Reilly, 2020। architecture विशेषताओं और उनके शासन को कवर करती है।
- Paula Paul और Rosemary Wang, “Fitness function-driven development”, Thoughtworks, 2019। <https://www.thoughtworks.com/insights/articles/fitness-function-driven-development>
- ArchUnit दस्तावेज़ीकरण। <https://www.archunit.org/>
- dependency-cruiser। <https://github.com/sverweij/dependency-cruiser>
- Martin Fowler, “Is High Quality Software Worth the Cost?”, martinfowler.com, 2019। आंतरिक गुणवत्ता क्यों क्षय होती है और यह क्यों मायने रखती है इस पर। <https://martinfowler.com/articles/is-quality-worth-cost.html>
- Wikipedia, “Fitness function”। <https://en.wikipedia.org/wiki/Fitness_function>
