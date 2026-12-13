---
title: मोनोरेपो
slug: मोनोरेपो
category: devops
kind: pattern
summary: कई projects, libraries, और सर्विसों को साझा tooling के साथ एक version-नियंत्रित repository में रखें, ताकि उनमें बदलाव atomic रूप से उतरें।
aliases:
  - मोनोरेपो
  - एकल रिपॉज़िटरी
  - अखंड रिपॉज़िटरी
  - Monorepo
  - Monolithic repository
  - Single repository
tags:
  - version-control
  - build-systems
  - code-organization
  - developer-productivity
related:
  - ट्रंक-आधारित-डेवलपमेंट
  - कंटीन्यूअस-इंटीग्रेशन
  - सिमेंटिक-वर्ज़निंग
  - अचक्रीय-निर्भरता-सिद्धांत
  - एक-बार-बिल्ड-कई-बार-डिप्लॉय
  - डिप्लॉयमेंट-पाइपलाइन
  - कॉनवे-का-नियम
  - माइक्रोसर्विस-आर्किटेक्चर
---
# मोनोरेपो

## सारांश

एक monorepo कई अलग projects (applications, सर्विसें, और साझा libraries) को एक अकेले [version control](https://en.wikipedia.org/wiki/Version_control) repository में संग्रहीत करता है, एक इतिहास, tooling के एक समूह, और projects के बीच निर्भरताओं को प्रकाशित संस्करणों के बजाय source संदर्भों के रूप में व्यक्त करते हुए। एक बदलाव जो एक library और उसके सभी callers को छूता है एक atomic इकाई के रूप में समीक्षित, परखा, और commit किया जा सकता है। पैमाने पर तेज़ रहने के लिए, एक monorepo को एक build सिस्टम चाहिए जो project graph समझता है और केवल वही build और test करता है जिसे एक बदलाव प्रभावित करता है।

## अन्य नाम

अखंड रिपॉज़िटरी (Monolithic repository), एकल रिपॉज़िटरी (Single repository), या “one repo”। विपरीत व्यवस्था, प्रति project एक repository, आमतौर पर polyrepo या multi-repo कहलाती है।

## उद्देश्य

सभी संबंधित कोड को एक जगह रखकर cross-project बदलावों को सस्ता और सुरक्षित बनाएँ जहाँ यह दृश्य हो, एक साथ versioned, और एक साथ सत्यापित, जबकि builds और स्वामित्व को उन projects तक सीमित रखें जिन्हें हर बदलाव वास्तव में छूता है।

## समस्या

एक retail कंपनी एक checkout API, एक storefront, एक रात्रि reporting job, और एक दर्जन साझा libraries चलाती है, हर एक अपने repository में। `money` library, जो मुद्रा राशियों को format और round करती है, में एक bug है: यह आधे-सेंट कर राशियों को payments library से असंगत रूप से round करती है।

इसे ठीक करने में एक सप्ताह लगता है। आप `money` बदलते हैं और 3.2.0 प्रकाशित करते हैं। फिर आप निर्भरता बढ़ाने के लिए पाँच उपभोक्ता repositories में pull requests खोलते हैं। उनमें से दो पिछले साल एक असंबंधित breaking बदलाव के कारण अभी भी 2.x पर हैं, इसलिए उन्हें पहले एक migration चाहिए। reporting job का CI कभी नए library संस्करणों के विरुद्ध integration tests चलाने के लिए सेट नहीं हुआ, इसलिए किसी को नोटिस नहीं होता कि यह टूटता है जब तक मासिक वित्त report ग़लत न हो। इस बीच storefront ने एक सकर्मक निर्भरता के ज़रिए 3.1.4 pin किया है, इसलिए production अब एक साथ दो अलग rounding नियम चलाता है।

repositories के बीच हर सीमा ने एक सरल बदलाव को एक समन्वय समस्या में बदल दिया: प्रकाशित करने के संस्करण, बढ़ाने की ranges, ट्रिगर करने की CI pipelines, और पीछा करने की टीमें। बड़े refactorings, जैसे एक व्यापक रूप से उपयोग function का नाम बदलना, व्यावहारिक रूप से असंभव हो जाते हैं, इसलिए codebase workarounds जमा करता है।

## संदर्भ और प्रभावी कारक

- **atomic बदलाव बनाम स्वतंत्र इतिहास।** आप एक library और इसके callers को एक साथ बदलना चाहते हैं, लेकिन हर टीम अपनी गति भी चाहती है।
- **दृश्यता बनाम अलगाव।** सारा कोड देखना पुन: उपयोग को प्रोत्साहित करता है और प्रभाव विश्लेषण आसान बनाता है; यह उन चीज़ों पर निर्भर होना भी आसान बनाता है जिन पर आपको नहीं होना चाहिए।
- **build लागत आकार के साथ बढ़ती है।** हर commit पर भोलेपन से सब कुछ build और test करना कुछ सौ projects पर अस्थिर हो जाता है।
- **स्वामित्व स्पष्ट रहना चाहिए।** एक repository को फिर भी बताना होगा कि कौन सी टीम किस directory की समीक्षा करती है।
- **tooling धारणाएँ।** कई version control hosts, IDEs, और CI सिस्टम प्रति repository एक project मानते हैं और बहुत बड़े repositories पर धीमे होते हैं।
- **हीरा निर्भरताएँ।** अलग repositories के साथ, दो libraries एक तीसरी के असंगत संस्करण माँग सकती हैं; एक repository के साथ, हर चीज़ का एक संस्करण है।

## समाधान

projects को एक repository में रखें और प्रकाशित-संस्करण निर्भरताओं को वर्तमान head पर source निर्भरताओं से बदलें। फिर वह infrastructure जोड़ें जो इसे कार्यशील बनाता है:

- **एक संस्करण नीति।** हर आंतरिक library ठीक एक संस्करण पर मौजूद है: वह जो आप देख रहे commit में है। जहाँ संभव हो तीसरे-पक्ष की निर्भरताएँ भी पूरे repository के लिए एक बार pin होती हैं।
- **एक स्पष्ट project graph।** हर project उन projects को घोषित करता है जिन पर यह निर्भर है। build उपकरण यह graph पढ़ता है, जो एक [directed acyclic graph](https://en.wikipedia.org/wiki/Directed_acyclic_graph) होना चाहिए।
- **केवल-प्रभावित builds।** हर बदलाव के लिए, उन projects की गणना करें जिनकी files बदलीं साथ ही उन पर निर्भर सब कुछ, सकर्मक रूप से, और केवल उन्हें build और test करें। build outputs को content hash द्वारा cache करें ताकि अपरिवर्तित projects कभी फिर से build न हों।
- **सीमा प्रवर्तन।** “applications दूसरे applications को import नहीं कर सकते” या “domain libraries data-access libraries को import नहीं कर सकतीं” जैसे नियम CI में जाँचे जाते हैं, ताकि दृश्यता एक मुफ़्त-सबके-लिए न बने।
- **directory स्वामित्व।** एक code owners file paths को टीमों पर map करती है, और समीक्षाएँ तदनुसार भेजी जाती हैं।
- **trunk-आधारित workflow।** एक मुख्य पंक्ति में merge होती अल्पकालिक branches, क्योंकि एक monorepo में एक लंबी जीवित branch एक साथ सब कुछ से भटकती है।

प्रतिभागी हैं **repository** (एक इतिहास), **projects** (अपनी directories में apps और libraries), **project graph**, **build system** (जो प्रभावित projects गणना करता है और outputs cache करता है), **ownership rules**, और **CI**, जो हर बदलाव पर प्रभावित समूह चलाता है।

एक monorepo इस बारे में एक निर्णय है कि source कोड कहाँ रहता है। यह इस बारे में निर्णय नहीं कि software कैसे deploy होता है। आप सौ स्वतंत्र रूप से deploy microservices को एक monorepo में रख सकते हैं, और आप कई repositories से एक अकेला deploy योग्य monolith बना सकते हैं।

## संरचना

```mermaid
flowchart TB
    subgraph repo[One repository, one history]
        subgraph apps[apps/]
            A1[checkout-api]
            A2[storefront]
            A3[reporting-job]
        end
        subgraph libs[libs/]
            L1[orders-domain]
            L2[payments-client]
            L3[money]
        end
    end
    A1 --> L1
    A1 --> L2
    A2 --> L1
    A3 --> L3
    L1 --> L3
    L2 --> L3
    CH[Changed files] --> BS[Build system:<br/>map files to projects,<br/>walk reverse edges]
    BS --> AF[Affected set: build, test, cache]
```

applications project graph के ज़रिए libraries पर निर्भर हैं, एक package registry के ज़रिए नहीं। जब एक commit `libs/payments-client` के तहत files बदलता है, build सिस्टम उन files को उनके स्वामी project पर map करता है, हर आश्रित (यहाँ, `checkout-api`) खोजने के लिए graph में पीछे चलता है, और केवल वे builds और tests चलाता है, बाक़ी सब के लिए cached परिणामों का पुन: उपयोग करते हुए। `money` में एक बदलाव हर project को प्रभावित करता है, जो ठीक वह संकेत है जो आप इसे merge करने से पहले चाहते हैं।

## उदाहरण

CI को हर pull request पर तीन प्रश्नों का उत्तर देना है: यह बदलाव किन projects को प्रभावित करता है, उन्हें किस क्रम में build किया जाना चाहिए, और क्या बदलाव कोई सीमा नियम तोड़ता है? ज्ञात उपयोग के तहत नामित उपकरण यह आपके लिए करते हैं; निम्नलिखित TypeScript मुख्य तर्क दिखाता है ताकि व्यवहार स्पष्ट हो।

```typescript
interface WorkspaceProject {
  readonly name: string;
  readonly root: string; // directory relative to the repository root
  readonly dependsOn: readonly string[];
  readonly tags: readonly string[]; // for example "type:app", "scope:payments"
}

interface BoundaryRule {
  readonly sourceTag: string;
  readonly allowedTargetTags: readonly string[];
}

interface AffectedResult {
  readonly projects: readonly string[];
  readonly runEverything: boolean;
}

export class ProjectGraph {
  private readonly byName = new Map<string, WorkspaceProject>();
  private readonly dependents = new Map<string, Set<string>>();

  constructor(projects: readonly WorkspaceProject[]) {
    for (const project of projects) this.byName.set(project.name, project);
    for (const project of projects) {
      for (const dep of project.dependsOn) {
        if (!this.byName.has(dep)) throw new Error(`${project.name} depends on unknown project ${dep}`);
        const set = this.dependents.get(dep) ?? new Set<string>();
        set.add(project.name);
        this.dependents.set(dep, set);
      }
    }
  }

  ownerOf(filePath: string): WorkspaceProject | undefined {
    let best: WorkspaceProject | undefined;
    for (const project of this.byName.values()) {
      const inside = filePath.startsWith(`${project.root}/`);
      if (inside && (!best || project.root.length > best.root.length)) best = project;
    }
    return best;
  }

  affectedBy(changedFiles: readonly string[]): AffectedResult {
    const queue: string[] = [];
    for (const file of changedFiles) {
      const owner = this.ownerOf(file);
      // A file outside every project (root config, lockfile) can affect anything.
      if (!owner) return { projects: this.topologicalOrder(), runEverything: true };
      queue.push(owner.name);
    }

    const affected = new Set<string>();
    while (queue.length > 0) {
      const name = queue.pop();
      if (name === undefined || affected.has(name)) continue;
      affected.add(name);
      for (const dependent of this.dependents.get(name) ?? []) queue.push(dependent);
    }
    return { projects: this.topologicalOrder().filter((n) => affected.has(n)), runEverything: false };
  }

  topologicalOrder(): string[] {
    const order: string[] = [];
    const state = new Map<string, "visiting" | "done">();
    const visit = (name: string, path: readonly string[]): void => {
      const current = state.get(name);
      if (current === "done") return;
      if (current === "visiting") throw new Error(`Dependency cycle: ${[...path, name].join(" -> ")}`);
      state.set(name, "visiting");
      for (const dep of this.byName.get(name)?.dependsOn ?? []) visit(dep, [...path, name]);
      state.set(name, "done");
      order.push(name); // dependencies first
    };
    for (const name of this.byName.keys()) visit(name, []);
    return order;
  }

  boundaryViolations(rules: readonly BoundaryRule[]): string[] {
    const violations: string[] = [];
    for (const project of this.byName.values()) {
      for (const rule of rules.filter((r) => project.tags.includes(r.sourceTag))) {
        for (const depName of project.dependsOn) {
          const dep = this.byName.get(depName);
          const allowed = dep?.tags.some((tag) => rule.allowedTargetTags.includes(tag)) ?? false;
          if (!allowed) violations.push(`${project.name} (${rule.sourceTag}) may not depend on ${depName}`);
        }
      }
    }
    return violations;
  }
}
```

और यहाँ यह retail repository के लिए एक CI script में है:

```typescript
const graph = new ProjectGraph([
  { name: "money", root: "libs/money", dependsOn: [], tags: ["type:util"] },
  { name: "orders-domain", root: "libs/orders-domain", dependsOn: ["money"], tags: ["type:domain"] },
  { name: "payments-client", root: "libs/payments-client", dependsOn: ["money"], tags: ["type:data-access"] },
  { name: "checkout-api", root: "apps/checkout-api", dependsOn: ["orders-domain", "payments-client"], tags: ["type:app"] },
  { name: "storefront", root: "apps/storefront", dependsOn: ["orders-domain"], tags: ["type:app"] },
  { name: "reporting-job", root: "apps/reporting-job", dependsOn: ["money"], tags: ["type:app"] },
]);

const violations = graph.boundaryViolations([
  { sourceTag: "type:app", allowedTargetTags: ["type:domain", "type:data-access", "type:util"] },
  { sourceTag: "type:domain", allowedTargetTags: ["type:domain", "type:util"] },
  { sourceTag: "type:util", allowedTargetTags: ["type:util"] },
]);
if (violations.length > 0) throw new Error(`Boundary violations:\n${violations.join("\n")}`);

const changed = ["libs/payments-client/src/refunds.ts", "libs/payments-client/src/refunds.test.ts"];
const { projects } = graph.affectedBy(changed);
console.log(projects); // ["payments-client", "checkout-api"]

for (const project of projects) {
  await runTask(project, "build");
  await runTask(project, "test");
}

declare function runTask(project: string, task: "build" | "test"): Promise<void>;
```

एक refund बदलाव छह में से दो projects फिर से build करता है। `money` में एक बदलाव सभी छह को फिर से build करेगा, और root lockfile में एक बदलाव `runEverything` सेट करता है, क्योंकि एक साझा निर्भरता upgrade कुछ भी प्रभावित कर सकता है। वास्तविक उपकरण ऊपर से remote caching जोड़ते हैं, ताकि प्रभावित projects भी वह काम छोड़ें जिसके inputs एक ऐसे परिणाम पर hash होते हैं जो किसी ने पहले ही गणना कर लिया।

## कब उपयोग करें

- कई टीमें ऐसे कोड की स्वामी हैं जो अक्सर एक साथ बदलता है: साझा domain libraries, client SDKs और वे सर्विसें जिन्हें वे बुलाते हैं, design systems और उन्हें उपयोग करने वाले apps।
- आप चाहते हैं कि बड़े पैमाने के refactorings और निर्भरता upgrades कई repositories में एक अभियान के बजाय एक समीक्षित बदलाव में हों।
- आप आंतरिक libraries के बीच संस्करण विषमता, या उनके बीच हीरा निर्भरता टकरावों से पीड़ित हैं।
- आप build tooling (प्रभावित पहचान, caching, सीमा जाँचें) में निवेश करने और repository बढ़ने के साथ निवेश करते रहने को तैयार हैं।
- आपका संगठन प्रति-टीम भिन्नता के बजाय linting, testing, और CI के लिए साझा मानकों को पसंद करता है।

## कब उपयोग न करें

- जब projects कुछ साझा नहीं करते और असंबंधित समूहों के स्वामित्व में हैं। एक repository बिना कोई atomic बदलाव पाए tooling लागत जोड़ता है।
- जब पहुँच नियंत्रण माँगता है कि कुछ टीमें या ठेकेदार कुछ कोड न पढ़ें। अधिकांश hosts प्रति repository पढ़ने की पहुँच देते हैं, और path-स्तरीय प्रतिबंध सीमित हैं।
- जब आप अपने समुदाय और release लय के साथ open source घटक प्रकाशित करते हैं; बाहरी योगदानकर्ता एक केंद्रित repository की अपेक्षा करते हैं।
- जब आप build infrastructure का वित्तपोषण नहीं कर सकते। हर commit पर सब कुछ फिर से build करने वाला एक monorepo अलग repositories से धीमा है।
- जब टीमों को जानबूझकर अलग toolchains या भाषा संस्करण चाहिए जो एक build सिस्टम के तहत सह-अस्तित्व में नहीं रह सकते।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| libraries और उनके callers में atomic commits | तेज़ रहने के लिए एक graph-जागरूक build सिस्टम चाहिए |
| हर आंतरिक library का एक संस्करण; कोई संस्करण विषमता नहीं | हर टीम repository-व्यापी tooling और निर्भरता upgrades से प्रभावित होती है |
| आसान खोज, code search, और प्रभाव विश्लेषण | दृश्यता अवांछित युग्मन आमंत्रित करती है जब तक सीमाएँ लागू न हों |
| बड़े refactorings व्यवहार्य और समीक्षा योग्य हैं | सूक्ष्म पढ़ने की पहुँच नियंत्रण कठिन है |
| बॉक्स से बाहर साझा CI, linting, और परिपाटियाँ | बहुत बड़े पैमाने पर Git operations, clones, और IDE indexing धीमे होते हैं |
| आंतरिक प्रकाशन और range बढ़ाना हटाता है | स्वतंत्र release लय को अतिरिक्त tooling चाहिए (प्रति-project tags और changelogs) |

केंद्रीय तनाव युग्मन और समन्वय के बीच है। अलग repositories युग्मन को स्पष्ट और महँगा बनाते हैं, जो सीमाओं की रक्षा करता है और समन्वय को धीमा बनाता है। एक monorepo समन्वय को सस्ता बनाता है, जो आकस्मिक युग्मन को भी सस्ता बनाता है। monorepos तब काम करते हैं जब संगठन साझा repository को मज़बूत रेलिंग के साथ जोड़ता है: लागू निर्भरता नियम जो [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/) का सम्मान करते हैं, स्पष्ट code स्वामित्व, और एक build सिस्टम जो feedback तेज़ रखता है। उनके बिना, आपको एक बड़ा repository मिलता है जो एक उलझे program की तरह व्यवहार करता है।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **workspaces से शुरू करें।** npm, Yarn, और pnpm workspaces स्थानीय packages को एक साथ link करते हैं। TypeScript project references compiler को निर्भरता क्रम में packages को क्रमिक रूप से build करने देते हैं।
- **builds धीमे होने पर एक graph-जागरूक उपकरण जोड़ें।** Nx और Turborepo JavaScript workspaces में प्रभावित पहचान और caching जोड़ते हैं; Bazel, Buck2, और Pants बहुत बड़े repositories के लिए hermetic, भाषा-अज्ञेय builds प्रदान करते हैं।
- **root files को सावधानी से संभालें।** lockfiles, साझा compiler विन्यास, और CI परिभाषाएँ हर project को प्रभावित करती हैं। उनमें बदलावों से पूर्ण builds ट्रिगर होने की अपेक्षा करें, और तदनुसार उनकी समीक्षा करें।
- **graph को अचक्रीय रखें।** चक्रों पर CI विफल करें, जैसा उदाहरण करता है। एक चक्र प्रभावित पहचान को अर्थहीन और build क्रम को अपरिभाषित बनाता है।
- **ज़रूरत पड़ने पर स्वतंत्र रूप से release करें।** अलग से deploy projects फिर भी एक बार build होकर वातावरणों से promote हो सकते हैं; [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/) देखें। बाहरी रूप से प्रकाशित packages फिर भी Changesets जैसे उपकरणों के ज़रिए [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/) उपयोग कर सकते हैं।
- **स्वामित्व स्पष्ट बनाएँ।** एक CODEOWNERS file समीक्षाएँ भेजती है और स्पष्ट करती है कि किससे पूछना है।
- **repository आकार पर नज़र रखें।** sparse checkouts, partial clones, और file system monitors इतिहास बढ़ने के साथ Git को उपयोगी रखते हैं।
- **इसे trunk-based development के साथ उपयोग करें।** लंबी जीवित feature branches विशेष रूप से महँगी हैं जब सब कुछ एक इतिहास साझा करता है; [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/) और [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/) स्वाभाविक साथी हैं।

## ज्ञात उपयोग

- गूगल अपने source कोड का विशाल बहुमत एक अकेले repository, Piper, में रखता है, जिसका वर्णन Potvin और Levenberg ने 2016 में किया, Blaze build सिस्टम (Bazel के रूप में open source) के साथ।
- मेटा Buck2 और अपने Sapling source control सिस्टम के साथ एक बड़ा monorepo बनाता है।
- माइक्रोसॉफ़्ट ने Windows codebase को एक अकेले Git repository में स्थानांतरित किया और इसे व्यावहारिक बनाने के लिए Virtual File System for Git (बाद में Scalar) बनाया।
- बैबेल, जेस्ट, और एंगुलर framework जैसे open source projects कई प्रकाशित packages को एक repository में रखते हैं।
- एनएक्स, टर्बोरेपो, लर्ना, रश, बेज़ल, और पैंट्स विशेष रूप से monorepos प्रबंधित करने के लिए बनाए गए उपकरण हैं।

## संबंधित पैटर्न

- [ट्रंक-आधारित डेवलपमेंट](../ट्रंक-आधारित-डेवलपमेंट/): branching मॉडल जो एक साझा इतिहास को स्वस्थ रखता है।
- [कंटीन्यूअस इंटीग्रेशन](../कंटीन्यूअस-इंटीग्रेशन/): हर बदलाव को उस सब के विरुद्ध सत्यापित करता है जिसे यह प्रभावित करता है, जिसकी गणना एक monorepo संभव बनाता है।
- [सिमेंटिक वर्ज़निंग](../सिमेंटिक-वर्ज़निंग/): अलग से released libraries के बीच संगतता संप्रेषित करने का polyrepo विकल्प।
- [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/): वह नियम जिसका project graph को पालन करना होगा।
- [एक बार बिल्ड, कई बार डिप्लॉय](../एक-बार-बिल्ड-कई-बार-डिप्लॉय/): एक repository में स्वतंत्र रूप से deploy योग्य projects को फिर भी अपने artifacts कैसे मिलते हैं।
- [डिप्लॉयमेंट पाइपलाइन](../डिप्लॉयमेंट-पाइपलाइन/): प्रति project चलती है, प्रभावित समूह द्वारा ट्रिगर।
- [कॉनवे का नियम](../कॉनवे-का-नियम/): repository संरचना संचार संरचना को प्रतिबिंबित करती है, दोनों दिशाओं में।
- [माइक्रोसर्विस आर्किटेक्चर](../माइक्रोसर्विस-आर्किटेक्चर/): monorepo निर्णय से स्वतंत्र; सर्विसें एक repository या कई में रह सकती हैं।

## संदर्भ और आगे पढ़ने के लिए

- Rachel Potvin और Josh Levenberg, “Why Google Stores Billions of Lines of Code in a Single Repository”, *Communications of the ACM* 59(7), 2016। <https://doi.org/10.1145/2854146>
- Titus Winters, Tom Manshreck, और Hyrum Wright (संपादक), *Software Engineering at Google*, O'Reilly, 2020, विशेष रूप से अध्याय 16, “Version Control and Branch Management”, और अध्याय 18, “Build Systems and Build Philosophy”। <https://abseil.io/resources/swe-book>
- Ciera Jaspan et al., “Advantages and Disadvantages of a Monolithic Repository: A Case Study at Google”, ICSE Software Engineering in Practice, 2018।
- Dan Luu, “Advantages of monorepos”, 2015। <https://danluu.com/monorepo/>
- Paul Hammant, “Monorepos”, Trunk Based Development। <https://trunkbaseddevelopment.com/monorepos/>
- Bazel दस्तावेज़ीकरण। <https://bazel.build/>
- Nx दस्तावेज़ीकरण। <https://nx.dev/>
- npm Docs, “workspaces”। <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- TypeScript Handbook, “Project References”। <https://www.typescriptlang.org/docs/handbook/project-references.html>
- Wikipedia, “Monorepo”। <https://en.wikipedia.org/wiki/Monorepo>
