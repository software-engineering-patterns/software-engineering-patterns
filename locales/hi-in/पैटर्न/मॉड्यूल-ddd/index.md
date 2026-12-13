---
title: मॉड्यूल (DDD)
slug: मॉड्यूल-ddd
category: domain-driven-design
kind: pattern
summary: एक bounded context के अंदर निकट संबंधित domain अवधारणाओं का एक नामित समूह, ऐसे चुना गया कि उसकी सीमा मॉडल की कहानी का हिस्सा बताए और समूहों के बीच युग्मन कम रखे।
aliases:
  - मॉड्यूल (डोमेन-ड्रिवन डिज़ाइन)
  - डीडीडी मॉड्यूल
  - पैकेज
  - Module (Domain-Driven Design)
  - Module
  - Package
tags:
  - domain-driven-design
  - modularity
  - cohesion
  - code-organization
related:
  - बाउंडेड-कॉन्टेक्स्ट
  - सर्वव्यापी-भाषा
  - एग्रीगेट
  - मॉड्यूल
  - मॉड्यूलर-मोनोलिथ
  - हाई-कोहेज़न
  - लो-कपलिंग
  - अचक्रीय-निर्भरता-सिद्धांत
---
# मॉड्यूल (DDD)

## सारांश

domain-driven design में, एक Module मॉडल के उन हिस्सों को समूहित करता है जो अवधारणात्मक रूप से साथ हैं, जैसे “invoicing” के aggregates, value objects, और सर्विसें, और उस समूह को सर्वव्यापी भाषा से एक नाम देता है। modules एक अकेले bounded context को अध्यायों में विभाजित करते हैं जिन्हें एक पाठक एक समय में एक समझ सकता है। उनकी सीमाएँ डिज़ाइन का हिस्सा हैं, इसलिए वे classes जितनी देखभाल और refactoring की पात्र हैं।

## अन्य नाम

पैकेज (Package), उस Java संरचना के नाम पर जो Eric Evans के मन में थी। TypeScript में इकाई आमतौर पर एक `index.ts` प्रवेश बिंदु वाली एक directory, या एक workspace package है। यह प्रविष्टि DDD मॉडलिंग पैटर्न के बारे में है। object-उन्मुख [मॉड्यूल](../मॉड्यूल/) प्रविष्टि एक छोटी exported API के पीछे स्थिति और फ़ंक्शन छिपाने के कोड-स्तरीय मुहावरे को कवर करती है, जो एक JavaScript closure चाल के रूप में शुरू हुआ; DDD modules आमतौर पर उस तंत्र का उपयोग करते हैं, लेकिन उनका उद्देश्य एक मॉडल को अर्थ द्वारा विभाजित करना है।

## उद्देश्य

मॉडल की कहानी classes से मोटे स्तर पर बताएँ, ताकि लोग एक बड़े मॉडल को टुकड़ों में समझ सकें, और ताकि कोड की भौतिक संरचना domain की अवधारणात्मक संरचना का अनुसरण करे, हर module के अंदर उच्च सामंजस्य और उनके बीच कम युग्मन के साथ।

## समस्या

एक billing संदर्भ छोटा शुरू होता है, प्रति तकनीकी भूमिका एक folder के साथ: `entities/`, `services/`, `repositories/`, `events/`। दो वर्ष बाद `entities/` में साठ files हैं। invoices, credit notes, payment plans, dunning पत्र, कर नियम, और मूल्य सूचियाँ वर्णानुक्रम में साथ-साथ बैठी हैं। dunning पर काम करने वाला एक developer एक अवधारणा का अनुसरण करने के लिए पाँच folders खोलता है। layout में कुछ भी नहीं कहता कि dunning invoicing पर निर्भर है लेकिन इसका उल्टा नहीं, इसलिए कोई invoice aggregate में एक dunning helper import करता है, और अब दोनों को अलग से समझा या बदला नहीं जा सकता। जब टीम collections को उसकी अपनी सर्विस में विभाजित करना चाहती है, कोई नहीं बता सकता कि जोड़ कहाँ हैं।

domain विशेषज्ञों ने कभी अपनी सोच को “entities” और “services” द्वारा व्यवस्थित नहीं किया। वे invoicing, collections, और pricing के बारे में बात करते हैं। कोड ने वह शब्दावली खो दी है जिसे वे बड़ी तस्वीर के लिए उपयोग करते हैं।

## संदर्भ और प्रभावी कारक

- **संज्ञानात्मक सीमाएँ।** लोग एक समय में केवल कुछ अवधारणाएँ दिमाग़ में रख सकते हैं। सैकड़ों classes के एक मॉडल को एक उच्च-स्तरीय संरचना चाहिए।
- **सर्वव्यापी भाषा में बड़े शब्द भी हैं।** विशेषज्ञ अपने काम के क्षेत्रों का नाम रखते हैं, और वे नाम कोड में दिखने चाहिए, जैसा [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/) में वर्णित है।
- **सामंजस्य और युग्मन।** [Cohesion](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) साथ बदलने वाली चीज़ों के साथ रहने के बारे में है; [coupling](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) इस बारे में है कि एक हिस्से को दूसरे के बारे में कितना जानना है। अच्छे modules पहले को बढ़ाते और दूसरे को घटाते हैं।
- **तकनीकी परतें भी वास्तविक हैं।** persistence कोड और domain कोड को अलग रहना चाहिए, और वह दबाव परत द्वारा व्यवस्थित करने की ओर खींचता है।
- **सीमाएँ कठोर होती हैं।** एक बार एक module सीमा मौजूद होने पर, imports और टीम आदतें उसके चारों ओर बनती हैं। बाद में modules का नाम बदलना या विभाजित करना महँगा है, इसलिए कई टीमें कभी नहीं करतीं।
- **Tooling डिफ़ॉल्ट।** frameworks और generators अक्सर तकनीकी प्रकार द्वारा scaffold करते हैं, जो टीमों को ग़लत दिशा में धकेलता है।

## समाधान

एक bounded context की domain परत को domain अवधारणाओं के नाम पर modules में व्यवस्थित करें। module सीमाएँ वैसे चुनें जैसे आप class सीमाएँ चुनते हैं: उन अवधारणाओं के चारों ओर जो सुसंगत हैं, जो साथ बदलती हैं, और जिन पर विशेषज्ञ साथ चर्चा करते हैं। फिर हर module के interface को जान-बूझकर बनाएँ:

- **modules का नाम सर्वव्यापी भाषा से रखें।** `invoicing`, `collections`, `pricing`, कभी `utils` या `models` नहीं।
- **एक aggregate और उसकी स्वामित्व वाली हर चीज़ को एक ही module में रखें।** एक [एग्रीगेट](../एग्रीगेट/) को modules में विभाजित करना उसकी संगति सीमा छिपाता है।
- **एक छोटी सार्वजनिक सतह उजागर करें।** हर module का एक प्रवेश बिंदु है जो export करता है कि दूसरे modules क्या उपयोग कर सकते हैं। बाक़ी सब आंतरिक है।
- **निर्भरताओं को एक-तरफ़ा रखें।** modules को ऐसे व्यवस्थित करें कि निर्भरताएँ एक directed acyclic graph बनाएँ, [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/) का अनुसरण करते हुए। अगर दो modules को एक-दूसरे की ज़रूरत है, तो सीमा संभवतः ग़लत है, या एक [डोमेन इवेंट](../डोमेन-इवेंट/) को उल्टी कॉल की जगह लेनी चाहिए।
- **modules के अंदर परतें बनाएँ, उनके पार नहीं।** एक अवधारणा का domain कोड उसके module में रखें; infrastructure adapters एक समानांतर संरचना में या module के एक `infrastructure` subfolder में रह सकते हैं, जब तक domain कोड उन पर निर्भर न हो।
- **मॉडल गहरा होने पर modules को refactor करें।** Evans बताते हैं कि classes विकसित होते समय modules जम जाते हैं। एक भ्रामक module नाम या सीमा को एक मॉडल समस्या मानें और उसे ठीक करें।

प्रतिभागी हैं स्वयं **modules**, उनके **सार्वजनिक interfaces**, उनके बीच **निर्भरताएँ**, और **जाँचें** (compiler settings, lint नियम, architecture tests) जो उन निर्भरताओं को ईमानदार रखती हैं।

एक module एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) नहीं है। एक bounded context के सभी modules एक मॉडल और एक सर्वव्यापी भाषा साझा करते हैं; एक शब्द का संदर्भ के हर module में एक ही अर्थ है। जब एक शब्द का अलग modules में अलग अर्थ होने लगे, तो आपने एक bounded context सीमा पाई है, module सीमा नहीं।

## संरचना

```mermaid
flowchart TB
    subgraph Billing["Billing bounded context"]
        Pricing["pricing<br/>PriceList, TaxRule"]
        Invoicing["invoicing<br/>Invoice, CreditNote"]
        Collections["collections<br/>PaymentPlan, DunningLetter"]
    end
    Invoicing --> Pricing
    Collections --> Invoicing
    Collections -.->|subscribes to InvoiceOverdue| Invoicing
```

billing संदर्भ में तीन modules हैं। `pricing` सबसे स्थिर है और किसी और पर निर्भर नहीं। `invoicing` कुल की गणना के लिए pricing उपयोग करता है। `collections` invoicing के सार्वजनिक interface पर निर्भर है और उसके events पर प्रतिक्रिया करता है, लेकिन invoicing collections के बारे में कुछ नहीं जानता। हर तीर केवल एक module के सार्वजनिक प्रवेश बिंदु से गुज़रता है।

## उदाहरण

billing संदर्भ के लिए file layout, domain अवधारणा द्वारा व्यवस्थित:

```text
src/billing/
  pricing/
    index.ts            // public: PriceList, Money, TaxRule
    price-list.ts
    tax-rule.ts
  invoicing/
    index.ts            // public: Invoice, InvoiceId, InvoiceOverdue, InvoiceRepository
    invoice.ts
    invoice-number-sequence.ts   // internal
  collections/
    index.ts            // public: DunningPolicy, startDunning
    payment-plan.ts
    dunning-letter.ts
    dunning-policy.ts
```

`invoicing` प्रवेश बिंदु केवल वह export करता है जो दूसरे modules को उपयोग करना चाहिए। इसका आंतरिक संख्या अनुक्रम export नहीं किया गया।

```typescript
// src/billing/invoicing/index.ts
export { Invoice, type InvoiceId } from "./invoice.js";
export type { InvoiceOverdue } from "./invoice.js";
export type { InvoiceRepository } from "./invoice.js";

// src/billing/invoicing/invoice.ts
import { type Money, addMoney } from "../pricing/index.js";
import { nextInvoiceNumber } from "./invoice-number-sequence.js";

export type InvoiceId = string & { readonly __brand: "InvoiceId" };

export interface InvoiceOverdue {
  type: "InvoiceOverdue";
  invoiceId: InvoiceId;
  customerId: string;
  amountDue: Money;
  daysOverdue: number;
}

export interface InvoiceRepository {
  findOverdue(asOf: Date): Promise<Invoice[]>;
}

export class Invoice {
  private constructor(
    readonly id: InvoiceId,
    readonly number: string,
    readonly customerId: string,
    readonly dueDate: Date,
    private readonly lineTotals: readonly Money[],
  ) {}

  static issue(id: InvoiceId, customerId: string, dueDate: Date, lineTotals: Money[]): Invoice {
    if (lineTotals.length === 0) throw new Error("An invoice needs at least one line");
    return new Invoice(id, nextInvoiceNumber(dueDate), customerId, dueDate, lineTotals);
  }

  get total(): Money {
    return this.lineTotals.reduce(addMoney);
  }

  overdueEvent(asOf: Date): InvoiceOverdue | undefined {
    const days = Math.floor((asOf.getTime() - this.dueDate.getTime()) / 86_400_000);
    if (days <= 0) return undefined;
    return { type: "InvoiceOverdue", invoiceId: this.id, customerId: this.customerId, amountDue: this.total, daysOverdue: days };
  }
}
```

`collections` module invoicing के सार्वजनिक interface पर निर्भर है, और कुछ नहीं। इसके अपने नियम (कब कौन सा पत्र भेजना है) इसके अंदर रहते हैं।

```typescript
// src/billing/collections/dunning-policy.ts
import type { InvoiceOverdue } from "../invoicing/index.js";

export type DunningStage = "friendly-reminder" | "formal-notice" | "final-demand";

export class DunningPolicy {
  constructor(private readonly thresholds = { formal: 14, final: 30 }) {}

  stageFor(event: InvoiceOverdue): DunningStage {
    if (event.daysOverdue >= this.thresholds.final) return "final-demand";
    if (event.daysOverdue >= this.thresholds.formal) return "formal-notice";
    return "friendly-reminder";
  }
}

// src/billing/collections/index.ts
export { DunningPolicy, type DunningStage } from "./dunning-policy.js";
```

परंपराएँ तब तक क्षय होती हैं जब तक कुछ उन्हें जाँचे नहीं। एक छोटा architecture test, बाक़ी suite के साथ चलाया गया, तब विफल होता है जब एक module दूसरे module के internals import करता है या जब एक निर्भरता ग़लत दिशा में इंगित करती है।

```typescript
// test/architecture.test.ts
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import assert from "node:assert/strict";
import { test } from "node:test";

const root = "src/billing";
const allowed: Record<string, string[]> = {
  pricing: [],
  invoicing: ["pricing"],
  collections: ["invoicing", "pricing"],
};

function* sourceFiles(dir: string): Generator<string> {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) yield* sourceFiles(path);
    else if (path.endsWith(".ts")) yield path;
  }
}

test("billing modules respect their boundaries", () => {
  const violations: string[] = [];
  for (const file of sourceFiles(root)) {
    const owner = relative(root, file).split(sep)[0]!;
    const source = readFileSync(file, "utf8");
    for (const [, target] of source.matchAll(/from\s+["']\.\.\/([^"']+)["']/g)) {
      const [module, ...rest] = target!.split("/");
      if (!module || module === owner) continue;
      if (!allowed[owner]?.includes(module)) violations.push(`${file}: ${owner} may not depend on ${module}`);
      if (rest.join("/") !== "index.js") violations.push(`${file}: import ${module} through its index.js only`);
    }
  }
  assert.deepEqual(violations, []);
});
```

test जान-बूझकर सरल है: यह एक स्तर ऊपर relative imports संभालता है, जो modules एक-दूसरे को कैसे संदर्भित करते हैं। बड़े codebases वाली टीमें आमतौर पर इसके बजाय एक समर्पित उपकरण की ओर बढ़ती हैं।

## कब उपयोग करें

- एक bounded context उससे आगे बढ़ गया है जो एक व्यक्ति एक अकेली folder listing में scan कर सकता है, मोटे तौर पर कुछ दर्जन domain types।
- domain विशेषज्ञ पहले से अपने काम को नामित क्षेत्रों में विभाजित करते हैं, और आप चाहते हैं कि कोड उस शब्दावली को दर्पण करे।
- आप बाद में एक सिस्टम विभाजित करने की तैयारी कर रहे हैं और चाहते हैं कि जोड़ अभी दृश्यमान और लागू हों, जैसे एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) में।
- कई developers या जोड़े उसी संदर्भ में काम करते हैं और उन्हीं files में टकराते रहते हैं।
- आप चाहते हैं कि नए टीम सदस्य तकनीकी प्रकार के बजाय अवधारणा द्वारा अपना रास्ता खोजें।

## कब उपयोग न करें

- मुट्ठी भर types वाले एक छोटे संदर्भ में। एक अकेला folder दो-दो files वाले तीन folders से स्पष्ट है।
- एक bounded context के विकल्प के रूप में। अगर एक ही शब्द का दो “modules” में अलग अर्थ है, तो उन्हें अलग folders नहीं, अलग मॉडल चाहिए।
- जब समूहन विशुद्ध रूप से तकनीकी होगा (सभी repositories साथ, सभी DTOs साथ)। वह परत द्वारा व्यवस्थित करता है, जो मॉडलिंग से एक अलग चिंता है।
- जब आप अभी अवधारणाओं का नाम नहीं रख सकते। अनुमानों पर आधारित समय से पहले module सीमाएँ जल्दी कठोर होती हैं; मॉडल के थोड़ा स्थिर होने तक प्रतीक्षा करें।

## लाभ-हानि

| लाभ | हानि |
| --- | --- |
| बड़े मॉडल नामित टुकड़ों में समझने योग्य बनते हैं | बहुत जल्दी चुनी सीमाएँ हिलाने में महँगी हैं |
| कोड संरचना सर्वव्यापी भाषा बोलती है | cross-cutting बदलाव कई modules को छूते हैं |
| लागू सार्वजनिक interfaces आकस्मिक युग्मन घटाते हैं | ईमानदार रहने के लिए tooling या tests चाहिए |
| स्पष्ट जोड़ बाद में सर्विसों में निष्कर्षण आसान बनाते हैं | bounded contexts समझे जा सकते हैं, एक अधिक महत्वपूर्ण सीमा को धुँधला करते हुए |
| जब modules के स्वामी हों तो समानांतर कार्य आसान है | अतिरिक्त प्रवेश-बिंदु files और import अनुशासन |

केंद्रीय तनाव स्थिरता और निष्ठा के बीच है। एक module संरचना तभी उपयोगी है जब लोग उस पर भरोसा करें, जो इसे स्थिर रखने का तर्क देता है। लेकिन मॉडल समय के साथ गहरा होता है, और एक module layout जो पिछले वर्ष की समझ को दर्शाता था अब भ्रमित करता है। Evans चेतावनी देते हैं कि modules को अक्सर स्थिर माना जाता है जबकि उनके अंदर की classes स्वतंत्र रूप से विकसित होती हैं। module refactoring को सामान्य मॉडल refactoring मानें: छोटा, बार-बार, और अंतर्दृष्टि से संचालित, जाँचों के साथ ताकि एक नाम बदलाव चुपचाप सीमाएँ न तोड़े।

## कार्यान्वयन संबंधी टिप्पणियाँ

- **Module, bounded context, या सर्विस?** modules एक मॉडल को विभाजित करते हैं। एक [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/) मॉडलों के बीच एक सीमा है। एक सर्विस एक deployment इकाई है। एक bounded context में अक्सर कई modules होते हैं; एक [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/) में अक्सर कई bounded contexts होते हैं, हर एक modules से बना।
- **सुविधा द्वारा package करें, परत द्वारा नहीं।** domain अवधारणा द्वारा समूहन को अक्सर “package by feature” कहा जाता है। एक module के भीतर आप अभी भी domain, application, और infrastructure कोड अलग कर सकते हैं।
- **भाषा की दृश्यता सुविधाएँ उपयोग करें।** TypeScript में कोई package-private दृश्यता नहीं, इसलिए प्रवेश-बिंदु files, workspace packages के लिए `package.json` में `exports` field, और lint या architecture जाँचों पर निर्भर रहें। Java में package-private दृश्यता और Java Platform Module System है; .NET में `internal` और अलग assemblies हैं।
- **package सिद्धांतों का ध्यान रखें।** Robert C. Martin का [सामान्य क्लोज़र सिद्धांत](../सामान्य-क्लोज़र-सिद्धांत/) (जो साथ बदलता है उसे समूहित करें) और [स्थिर निर्भरता सिद्धांत](../स्थिर-निर्भरता-सिद्धांत/) (स्थिरता की ओर निर्भर रहें) रेखाएँ कहाँ खींचनी हैं और तीर किस दिशा में जाने चाहिए इस पर ठोस मार्गदर्शन देते हैं।
- **उल्टी निर्भरताओं के लिए events।** जब एक upstream module को downstream कुछ trigger करना हो, तो downstream कोड import करने के बजाय एक [डोमेन इवेंट](../डोमेन-इवेंट/) प्रकाशित करें जिसकी downstream module सदस्यता लेता है।
- **साझा types।** `Money` जैसे वास्तव में साझा value types सबसे स्थिर module (यहाँ `pricing`) में या एक छोटे साझा module में होते हैं जो किसी पर निर्भर नहीं।

## ज्ञात उपयोग

- स्प्रिंग Modulith application के मुख्य package के हर प्रत्यक्ष subpackage को एक application module मानता है, सत्यापित करता है कि modules केवल एक-दूसरे की सार्वजनिक API उपयोग करते हैं, और module संरचना का दस्तावेज़ीकरण करता है।
- आर्कयूनिट (ArchUnit) Java टीमों को module और परत निर्भरता नियमों को unit tests के रूप में व्यक्त करने देता है।
- एनएक्स (Nx) build सिस्टम एक `enforce-module-boundaries` lint नियम देता है, और dependency-cruiser JavaScript और TypeScript codebases में import नियम मान्य करता है।
- जावा Platform Module System, Java 9 में प्रस्तुत, एक module को घोषित करने देता है कि वह कौन से packages export करता है और किन modules की उसे ज़रूरत है।

## संबंधित पैटर्न

- [बाउंडेड कॉन्टेक्स्ट](../बाउंडेड-कॉन्टेक्स्ट/): मॉडलों के बीच बड़ी सीमा; modules एक संदर्भ को उप-विभाजित करते हैं।
- [सर्वव्यापी भाषा](../सर्वव्यापी-भाषा/): module नामों का स्रोत।
- [एग्रीगेट](../एग्रीगेट/): वह इकाई जिसे कभी modules में विभाजित नहीं किया जाना चाहिए।
- [मॉड्यूल](../मॉड्यूल/): उसी नाम का कोड-स्तरीय encapsulation मुहावरा; DDD modules इसका उपयोग करते हैं, लेकिन अपनी सीमाएँ domain अर्थ द्वारा चुनते हैं।
- [मॉड्यूलर मोनोलिथ](../मॉड्यूलर-मोनोलिथ/): एक architecture जो एक पूरे application के पैमाने पर modular सीमाएँ लागू करता है।
- [हाई कोहेज़न](../हाई-कोहेज़न/) और [लो कपलिंग](../लो-कपलिंग/): वे गुण जिन्हें अच्छी module सीमाएँ अधिकतम और न्यूनतम करती हैं।
- [अचक्रीय निर्भरता सिद्धांत](../अचक्रीय-निर्भरता-सिद्धांत/): module निर्भरता graph को चक्रों से मुक्त रखता है।

## संदर्भ और आगे पढ़ने के लिए

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, अध्याय 5, “A Model Expressed in Software”, खंड “Modules (a.k.a. Packages)”। <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Dog Ear Publishing, 2015। <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, अध्याय 9, “Modules”। <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017। घटक सामंजस्य और युग्मन सिद्धांतों को कवर करती है। <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- David L. Parnas, “On the Criteria to Be Used in Decomposing Systems into Modules”, *Communications of the ACM*, 15(12), 1972। <https://doi.org/10.1145/361598.361623>
- Spring Modulith संदर्भ दस्तावेज़ीकरण। <https://docs.spring.io/spring-modulith/reference/>
- Wikipedia, “Modular programming”। <https://en.wikipedia.org/wiki/Modular_programming>
- Wikipedia, “Package principles”। <https://en.wikipedia.org/wiki/Package_principles>
