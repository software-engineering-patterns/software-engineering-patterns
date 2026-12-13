---
title: सर्विस टेम्पलेट
slug: सर्विस-टेम्पलेट
category: microservices
kind: pattern
summary: हर नई सर्विस एक बनाए रखे, काम करने वाले परियोजना ढाँचे को कॉपी करके शुरू करें जिसमें पहले से वह build, तैनाती, और परिचालन setup है जिसकी आपका संगठन अपेक्षा करता है।
aliases:
  - सर्विस टेम्प्लेट
  - सेवा साँचा
  - परियोजना टेम्प्लेट
  - स्टार्टर टेम्प्लेट
  - Service Template
  - Service Scaffold
  - Project Template
  - Starter Template
tags:
  - microservices
  - scaffolding
  - developer-experience
  - platform-engineering
related:
  - माइक्रोसर्विस-चेसिस
  - गोल्डन-पाथ
  - कॉन्फ़िगरेशन-के-बजाय-परिपाटी
  - एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन
  - हेल्थ-एंडपॉइंट-मॉनिटरिंग
  - माइक्रोसर्विस-आर्किटेक्चर
  - सर्विस-पर-टीम
---
# सर्विस टेम्पलेट

## सारांश

एक सर्विस टेम्प्लेट एक चलाने योग्य उदाहरण परियोजना है जिसे आप एक नई सर्विस बनाने के लिए कॉपी करते हैं। इसमें पहले से directory layout, build scripts, test setup, container परिभाषा, तैनाती pipeline, और आपके [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) पर एक निर्भरता शामिल है, इसलिए नई सर्विस पहले दिन build होती है, अपनी pipeline पास करती है, और तैनात होती है। आप नमूना बिज़नेस लॉजिक को अपने से बदलते हैं और बाक़ी सब रखते हैं।

## अन्य नाम

सर्विस स्कैफ़ोल्ड (Service Scaffold), परियोजना टेम्प्लेट (Project Template), स्टार्टर टेम्प्लेट (Starter Template)। आंतरिक developer portals अक्सर templates को एक “गोल्डन पाथ” के प्रवेश बिंदु के रूप में प्रस्तुत करते हैं।

## उद्देश्य

एक नई सर्विस में बिज़नेस लॉजिक की पहली पंक्ति से पहले आने वाले दिनों के setup काम को हटाएँ, और हर नई सर्विस को संगठन के वर्तमान मानकों के अनुरूप शुरू कराएँ।

## समस्या

एक logistics कंपनी की एक टीम को एक नई Route Pricing सर्विस चाहिए। कोई भी pricing कोड लिखने से पहले, किसी को एक repository बनानी होगी, एक directory layout चुनना होगा, TypeScript compiler और linter कॉन्फ़िगर करने होंगे, unit और contract tests सेट करने होंगे, एक Dockerfile लिखनी होगी, एक CI pipeline बनानी होगी, सर्विस को तैनाती सिस्टम में पंजीकृत करना होगा, dashboards और alerts जोड़ने होंगे, और logging, metrics, और स्वास्थ्य जाँचें जोड़नी होंगी।

यह करने वाला engineer आमतौर पर उस सबसे हाल की सर्विस को कॉपी करता है जिस पर उसने काम किया। उस सर्विस में एक बासी base image, एक lint नियम जिसे सबने बंद कर दिया, एक hardcoded port, और एक अलग test runner के साथ आधा-हटाया प्रयोग है। वे विचित्रताएँ भी कॉपी हो जाती हैं। एक महीने बाद, नई सर्विस base image के लिए एक सुरक्षा scan में विफल होती है और उसके alerts नहीं चलते क्योंकि metric नाम dashboards से भिन्न हैं।

कॉपी करना सही प्रवृत्ति है। एक मनमानी सर्विस को कॉपी करना समस्या है। संगठन के पास कोई एक स्थान नहीं जो कहे “आज एक सही नई सर्विस ऐसी दिखती है”।

## संदर्भ और प्रभावी कारक

- **setup काम बड़ा और दोहराव वाला है।** इसका अधिकांश किसी दी गई भाषा और runtime में हर सर्विस के लिए एक जैसा है।
- **मानक बदलते हैं।** base images, CI चरण, और lint नियम समय के साथ बदलते हैं, और नई सर्विसों को नवीनतम version पर शुरू होना चाहिए।
- **टीमों को अलग होने की जगह चाहिए।** एक बार सर्विस मौजूद होने पर, उसकी टीम उसकी मालिक है और कुछ भी बदल सकती है।
- **कॉपी किया कोड भटकता है।** template में बदलाव उससे बनी सर्विसों में स्वचालित रूप से नहीं बहते।
- **एक चेसिस सब कुछ नहीं कर सकता।** build फ़ाइलें, pipelines, और repository layout ऐसी चीज़ें नहीं जो एक runtime library दे सके।
- **कई stacks समर्थित हो सकते हैं।** एक बहुभाषी संगठन को प्रति समर्थित stack एक template चाहिए, हर एक एक मालिक के साथ।

## समाधान

सर्विस टेम्प्लेटों की एक छोटी संख्या बनाए रखें, प्रति समर्थित stack एक, प्रथम-श्रेणी उत्पादों के रूप में। हर template placeholder नामों और एक न्यूनतम उदाहरण endpoint के साथ एक पूर्ण, चलाने योग्य सर्विस है। एक generator template कॉपी करता है, सर्विस नाम, मालिक, और समान parameters प्रतिस्थापित करता है, और अक्सर repository और pipeline भी बनाता है।

प्रतिभागी हैं:

- **Template repository**: अपने आप में एक काम करने वाली सर्विस, CI में build और टेस्ट की गई ताकि वह कभी सड़े नहीं। इसमें फ़ाइल सामग्री और paths में `{{serviceName}}` जैसे placeholders हैं।
- **Generator**: एक command-line उपकरण या developer portal क्रिया जो parameters माँगती है, उन्हें मान्य करती है, template render करती है, और (वैकल्पिक रूप से) repository, pipeline, और catalog प्रविष्टि बनाती है।
- **चेसिस निर्भरता**: template [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) पर निर्भर करता है ताकि runtime चिंताएँ कॉपी के बाद भी सुधरती रहें।
- **Template मालिक**: आमतौर पर एक प्लेटफ़ॉर्म टीम जो template को वर्तमान रखती है और बदलाव प्रकाशित करती है।

मुख्य भेद: एक template source कोड है जिसे आप एक बार कॉपी करते हैं, इसलिए template में बाद के बदलाव मौजूदा सर्विसों तक नहीं पहुँचते। जो कुछ भी आप बेड़े में अपडेट करते रहना चाहते हैं वह चेसिस, एक साझा CI कॉन्फ़िगरेशन, या एक base image में संबंधित है, template फ़ाइलों में नहीं।

## संरचना

```mermaid
flowchart LR
    dev[Developer] -->|name, owner, options| gen[Generator]
    tpl[(Template repository<br/>tested in CI)] --> gen
    gen --> repo[(New service repository)]
    gen --> ci[CI pipeline created]
    gen --> cat[Service catalog entry]
    repo -->|depends on| chassis[Microservice chassis package]
    repo -->|first deploy| env[Staging environment]
```

developer कुछ parameters देता है। generator वर्तमान template पढ़ता है, उसे एक नई repository में render करता है, और आसपास के infrastructure को पंजीकृत करता है। तब से, नई repository टीम की है; प्लेटफ़ॉर्म से एकमात्र चालू कड़ी चेसिस जैसी versioned निर्भरताओं के ज़रिए है।

## उदाहरण

नीचे का generator एक template directory को एक नई सर्विस में render करता है। यह सर्विस नाम मान्य करता है, फ़ाइल paths और सामग्री में placeholders प्रतिस्थापित करता है, एक मौजूदा directory को अधिलेखित करने से इनकार करता है, और binary फ़ाइलें छोड़ता है।

```typescript
import { mkdir, readdir, readFile, writeFile, stat } from "node:fs/promises";
import path from "node:path";

export interface TemplateParams {
  serviceName: string;   // kebab-case, for example "route-pricing"
  owningTeam: string;
  description: string;
  port: number;
}

const BINARY_EXTENSIONS = new Set([".png", ".jpg", ".ico", ".woff2"]);

export function validateParams(p: TemplateParams): string[] {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(p.serviceName)) problems.push("serviceName must be kebab-case, 3-41 chars");
  if (!/^[a-z][a-z0-9-]+$/.test(p.owningTeam)) problems.push("owningTeam must be a team slug");
  if (!Number.isInteger(p.port) || p.port < 1024 || p.port > 65535) problems.push("port must be 1024-65535");
  return problems;
}

function placeholders(p: TemplateParams): Record<string, string> {
  const pascal = p.serviceName.replace(/(^|-)([a-z])/g, (_m, _d, c: string) => c.toUpperCase());
  return {
    serviceName: p.serviceName,
    ServiceName: pascal,
    owningTeam: p.owningTeam,
    description: p.description,
    port: String(p.port),
  };
}

function render(text: string, values: Record<string, string>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (match, key: string) => {
    if (!(key in values)) throw new Error(`Unknown placeholder ${match}`);
    return values[key];
  });
}

async function copyTree(from: string, to: string, values: Record<string, string>): Promise<string[]> {
  const written: string[] = [];
  await mkdir(to, { recursive: true });
  for (const entry of await readdir(from, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const source = path.join(from, entry.name);
    const target = path.join(to, render(entry.name, values));
    if (entry.isDirectory()) {
      written.push(...(await copyTree(source, target, values)));
    } else if (BINARY_EXTENSIONS.has(path.extname(entry.name))) {
      await writeFile(target, await readFile(source));
      written.push(target);
    } else {
      await writeFile(target, render(await readFile(source, "utf8"), values));
      written.push(target);
    }
  }
  return written;
}

export async function generateService(templateDir: string, outputRoot: string, params: TemplateParams): Promise<string[]> {
  const problems = validateParams(params);
  if (problems.length > 0) throw new Error(`Invalid parameters: ${problems.join("; ")}`);

  const target = path.join(outputRoot, params.serviceName);
  const exists = await stat(target).then(() => true, () => false);
  if (exists) throw new Error(`${target} already exists; refusing to overwrite`);

  return copyTree(templateDir, target, placeholders(params));
}

// Usage: node generate.js route-pricing pricing-team "Prices delivery routes" 8080
const [serviceName, owningTeam, description, port] = process.argv.slice(2);
const files = await generateService("./templates/typescript-http", "./services", {
  serviceName,
  owningTeam,
  description,
  port: Number(port),
});
console.log(`Created ${files.length} files. Next: git init, push, and open the pipeline.`);
```

template के अंदर, प्रवेश बिंदु placeholders वाली एक वास्तविक सर्विस है। क्योंकि template का अपना CI इसे नमूना मानों के साथ render करता है और tests चलाता है, किसी के कॉपी करने से पहले एक टूटा template पकड़ा जाता है:

```typescript
// templates/typescript-http/src/main.ts
import { startService, env } from "@acme/service-chassis";

interface {{ServiceName}}Config { port: number }

await startService<{{ServiceName}}Config>({
  name: "{{serviceName}}",
  version: process.env.APP_VERSION ?? "dev",
  config: { port: env.int({{port}}) },
  routes: {
    // Replace this sample route with your own endpoints.
    "GET /hello": async () => ({ status: 200, body: { service: "{{serviceName}}", team: "{{owningTeam}}" } }),
  },
});
```

template में एक Dockerfile, संगठन के साझा CI चरणों को कॉल करने वाली एक pipeline परिभाषा, स्वामी टीम का नाम देने वाला एक catalog descriptor, और starter dashboards भी हैं। उनमें से कुछ भी TypeScript नहीं, लेकिन समय की बचत वहीं से आती है।

## कब उपयोग करें

- आपका संगठन नियमित रूप से नई सर्विसें बनाता है, मान लें प्रति तिमाही कुछ से अधिक।
- नई सर्विसों को अपने पहले commit से एक आधार-रेखा (सुरक्षा scanning, अवलोकनीयता, स्वामित्व metadata) पूरी करनी चाहिए।
- एक नई सर्विस setup करने में वर्तमान में दिन लगते हैं, या यह एक ऐसे व्यक्ति पर निर्भर है जो तरीक़ा जानता है।
- आपके पास पहले से एक [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/) है, या आप बना रहे हैं, और चाहते हैं कि नई सर्विसें उस पर शुरू हों।
- आप विकल्पों को मना किए बिना टीमों को एक समर्थित stack की ओर ले जाना चाहते हैं, एक [गोल्डन पाथ](../गोल्डन-पाथ/) के पीछे का विचार।

## कब उपयोग न करें

- आप साल में एक बार एक नई सर्विस बनाते हैं। इसके बजाय एक अच्छी जाँच-सूची लिखें।
- आप जो साझा करना चाहते हैं उसका अधिकांश मौजूदा सर्विसों में वर्तमान रहना चाहिए। उसे एक चेसिस, साझा pipeline, या base image में रखें; एक template केवल निर्माण समय पर मदद करता है।
- template का कोई मालिक नहीं होगा। एक बिना-रखरखाव template किसी के न होने से बदतर है, क्योंकि यह एक आधिकारिक मुहर के साथ पुरानी प्रथाएँ फैलाता है।
- आपकी सर्विसें इतनी भिन्न हैं (stream processors, batch jobs, web APIs) कि एक template अधिकतर हटाना होगा। कई संकीर्ण templates दें या कोई नहीं।
- template एक ऐसा framework अनिवार्य करने का वाहन है जिस पर टीमें सहमत नहीं हुईं। आपको forks और नाराज़गी मिलेगी।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| नई सर्विसें एक काम करने वाली pipeline के साथ मिनटों में शुरू होती हैं | कॉपी की फ़ाइलें generation के तुरंत बाद template से भटकती हैं |
| हर नई सर्विस वर्तमान मानकों पर शुरू होती है | template को एक उत्पाद की तरह बनाए रखना और टेस्ट करना होगा |
| परंपराओं को encode करता है ताकि टीमों को उन्हें फिर से खोजना न पड़े | प्रति stack एक template रखरखाव को गुणा करता है |
| एक नई सर्विस अलग करने की बाधा घटाता है | ऐसी सर्विसें बनाने को प्रोत्साहित कर सकता है जो modules होनी चाहिए थीं |
| टीमें परिणाम की मालिक हैं और कुछ भी बदल सकती हैं | template फ़ाइलों में सुधार पुरानी सर्विसों तक हाथ से धकेलने होंगे |

केंद्रीय तनाव एक मज़बूत शुरुआत और चालू संरेखण के बीच है। एक template हर नई सर्विस को एक सही पहला दिन देता है, और फिर छोड़ देता है: कॉपी के क्षण से, सर्विस और template अलग-अलग विकसित होते हैं। यह एक सुविधा है, क्योंकि टीमों को स्वामित्व चाहिए, लेकिन इसका मतलब है कि अकेला template एक बेड़े को सुसंगत नहीं रख सकता। इसे upgrade योग्य निर्भरताओं (चेसिस, साझा CI चरण, base images) के साथ जोड़ें और कॉपी किए हिस्से को जितना संभव हो पतला रखें।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **template को टेस्ट करें।** इसे CI में नमूना parameters के साथ render करें, build करें, इसके tests चलाएँ, और आदर्श रूप से इसे एक sandbox में तैनात करें। एक template जो केवल प्लेटफ़ॉर्म टीम के laptops पर compile होता है महीनों में छोड़ दिया जाएगा।
- **कॉपी किए लॉजिक को न्यूनतम करें।** भटकने वाली 200-पंक्ति pipeline फ़ाइल के बजाय साझा CI चरणों के एक-पंक्ति संदर्भ को प्राथमिकता दें।
- **parameters मान्य करें।** सर्विस नाम DNS नाम, package नाम, और metric उपसर्ग बनते हैं; उनमें से किसी को भी तोड़ने वाली कोई भी चीज़ अस्वीकार करें।
- **आसपास का भी generate करें।** एक ही क्रिया में repository, pipeline, और catalog प्रविष्टि बनाना सबसे त्रुटि-प्रवण हाथ के चरण हटाता है।
- **अपडेट दें, सावधानी से।** Cruft (Cookiecutter पर निर्मित) जैसे उपकरण template बदलावों को मौजूदा परियोजनाओं पर patches के रूप में लागू कर सकते हैं। इसे एक सुविधा मानें, संरेखण की गारंटी नहीं।
- **इसे गैंग ऑफ़ फ़ोर पैटर्न से भ्रमित न करें।** एक सर्विस टेम्प्लेट एक परियोजना ढाँचा है। [टेम्पलेट मेथड](../टेम्पलेट-मेथड/) एक एल्गोरिदम के चरणों को बदलने के लिए एक object-oriented पैटर्न है और असंबंधित है।
- **[कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/) पर भरोसा करें।** template को जितनी कम फ़ाइलें चाहिए, भटकने को उतना कम है।

## ज्ञात उपयोग

- बैकस्टेज, मूल रूप से स्पॉटिफ़ाई में बना developer portal, Software Templates देता है जो repositories का ढाँचा बनाते हैं और उन्हें उसके catalog में पंजीकृत करते हैं। स्पॉटिफ़ाई इन्हें अपने golden paths की शुरुआत के रूप में वर्णित करता है।
- स्प्रिंग इनिशियलाइज़र (start.spring.io) चुनी निर्भरताओं के साथ स्प्रिंग बूट परियोजना ढाँचे generate करता है।
- कुकीकटर और योमैन व्यापक रूप से उपयोग होने वाले सामान्य-उद्देश्य परियोजना generators हैं जो template directories render करते हैं।

## संबंधित पैटर्न

- [माइक्रोसर्विस चेसिस](../माइक्रोसर्विस-चेसिस/): वह निर्भरता जिसे एक template खींचता है; चेसिस upgrade योग्य रहता है जबकि template एक बार कॉपी होता है।
- [गोल्डन पाथ](../गोल्डन-पाथ/): उपकरणों और प्रथाओं से समर्थित, पक्का मार्ग; templates आमतौर पर उसका प्रवेश बिंदु हैं।
- [कॉन्फ़िगरेशन के बजाय परिपाटी](../कॉन्फ़िगरेशन-के-बजाय-परिपाटी/): घटाता है कि एक template को कितना स्पष्ट करना होगा।
- [एक्सटर्नलाइज़्ड कॉन्फ़िगरेशन](../एक्सटर्नलाइज़्ड-कॉन्फ़िगरेशन/): templates को पहले दिन से परिवेश से कॉन्फ़िगरेशन जोड़ना चाहिए।
- [हेल्थ एंडपॉइंट मॉनिटरिंग](../हेल्थ-एंडपॉइंट-मॉनिटरिंग/): एक काम करने वाला स्वास्थ्य endpoint एक अच्छे template की आधार-रेखा का हिस्सा है।
- [सर्विस पर टीम](../सर्विस-पर-टीम/) और [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): वह संगठनात्मक और आर्किटेक्चरल संदर्भ जो सर्विसें बनाना template बनाने लायक बार-बार बनाता है।

## संदर्भ और आगे पढ़ने के लिए

- Chris Richardson, “Pattern: Service Template”, microservices.io। <https://microservices.io/patterns/service-template.html>
- Chris Richardson, “Pattern: Microservice chassis”, microservices.io। <https://microservices.io/patterns/microservice-chassis.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018। <https://www.manning.com/books/microservices-patterns>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, दूसरा संस्करण, O'Reilly, 2021।
- ThoughtWorks, “Tailored service templates”, Technology Radar। <https://www.thoughtworks.com/radar/techniques/tailored-service-templates>
- Spotify Engineering, “How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem”, 2020। <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Backstage दस्तावेज़ीकरण, “Software Templates”। <https://backstage.io/docs/features/software-templates/>
- Cookiecutter दस्तावेज़ीकरण। <https://cookiecutter.readthedocs.io/>
- Spring Initializr। <https://start.spring.io/>
