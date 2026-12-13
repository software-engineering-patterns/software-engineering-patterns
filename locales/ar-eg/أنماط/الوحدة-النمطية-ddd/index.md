---
title: الوحدة النمطية (DDD)
slug: الوحدة-النمطية-ddd
category: domain-driven-design
kind: pattern
summary: مجموعة مسماة من مفاهيم النطاق وثيقة الصلة داخل سياق محدود، مختارة بحيث يحكي حدها جزءًا من قصة النموذج ويبقي الاقتران بين المجموعات منخفضًا.
aliases:
  - الوحدة النمطية (DDD)
  - الحزمة
  - Module (Domain-Driven Design)
  - Package
tags:
  - domain-driven-design
  - modularity
  - cohesion
  - code-organization
related:
  - السياق-المحدود
  - اللغة-المشتركة
  - التجميعة
  - الوحدة-النمطية
  - الكتلة-الأحادية-المعيارية
  - التماسك-العالي
  - الاقتران-المنخفض
  - مبدأ-التبعيات-اللادورية
---
# الوحدة النمطية (DDD)

## ملخص

في التصميم الموجه بالنطاق، تجمع الوحدة النمطية أجزاء نموذج تنتمي معًا مفاهيميًا، مثل التجميعات، وكائنات القيمة، والخدمات الخاصة بـ«الفوترة»، وتعطي تلك المجموعة اسمًا من اللغة المشتركة. وتقسم الوحدات النمطية سياقًا محدودًا واحدًا إلى فصول يستطيع القارئ فهمها واحدًا تلو الآخر. وحدودها جزء من التصميم، فتستحق العناية وإعادة الهيكلة نفسها كالأصناف.

## أسماء أخرى

الحزمة (Package)، نسبةً إلى بنية Java التي كانت في ذهن Eric Evans. وفي TypeScript الوحدة عادةً دليل بنقطة دخول `index.ts`، أو حزمة في مساحة عمل. يتناول هذا المدخل نمط النمذجة في DDD. ويغطي مدخل [الوحدة النمطية](../الوحدة-النمطية/) الكائني المصطلح على مستوى الكود لإخفاء الحالة والدوال خلف واجهة برمجية مُصدَّرة صغيرة، الذي بدأ حيلة إغلاق في JavaScript؛ وتستخدم وحدات DDD عادةً تلك الآلية، لكن غرضها تقسيم نموذج حسب المعنى.

## الغرض

حكاية قصة النموذج بحبيبات أخشن من الأصناف، حتى يستطيع الناس فهم نموذج كبير أجزاءً، وحتى تتبع البنية المادية للكود البنية المفاهيمية للنطاق، بتماسك عالٍ داخل كل وحدة واقتران منخفض بينها.

## المشكلة

يبدأ سياق فوترة صغيرًا، بمجلد لكل دور تقني: `entities/`، و`services/`، و`repositories/`، و`events/`. وبعد عامين يحمل `entities/` ستين ملفًا. تقبع الفواتير، والإشعارات الدائنة، وخطط الدفع، ورسائل المطالبة، وقواعد الضرائب، وقوائم الأسعار جنبًا إلى جنب بترتيب أبجدي. ويفتح مطور يعمل على المطالبة خمسة مجلدات لمتابعة مفهوم واحد. ولا شيء في التخطيط يقول إن المطالبة تعتمد على الفوترة لا العكس، فيستورد أحدهم مساعد مطالبة إلى تجميعة الفاتورة، والآن لا يمكن فهم الاثنين أو تغييرهما منفصلين. وحين يريد الفريق فصل التحصيل في خدمة خاصة به، لا يستطيع أحد معرفة أين الفواصل.

لم ينظم خبراء النطاق تفكيرهم قط حسب «الكيانات» و«الخدمات». بل يتحدثون عن الفوترة، والتحصيل، والتسعير. وفقد الكود المفردات التي يستخدمونها للصورة الكبيرة.

## السياق والقوى المؤثرة

- **الحدود الإدراكية.** لا يستطيع الناس حمل إلا بضعة مفاهيم في أذهانهم في آن واحد. ويحتاج نموذج من مئات الأصناف بنية أعلى مستوى.
- **للغة المشتركة كلمات كبيرة أيضًا.** يسمّي الخبراء مجالات عملهم، وينبغي أن تظهر تلك الأسماء في الكود، كما يُوصف في [اللغة المشتركة](../اللغة-المشتركة/).
- **التماسك والاقتران.** يتعلق [التماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) ببقاء الأشياء التي تتغير معًا معًا؛ ويتعلق [الاقتران](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) بمقدار ما يحتاج جزء معرفته عن آخر. والوحدات الجيدة ترفع الأول وتخفض الثاني.
- **الطبقات التقنية حقيقية أيضًا.** ينبغي أن يبقى كود التخزين وكود النطاق منفصلين، وذلك الضغط يجذب نحو التنظيم حسب الطبقة.
- **تتصلب الحدود.** بمجرد وجود حد وحدة، تتراكم حوله الاستيرادات وعادات الفريق. وإعادة تسمية الوحدات أو تقسيمها لاحقًا مكلفة، فلا تفعلها فرق كثيرة أبدًا.
- **افتراضيات الأدوات.** كثيرًا ما تنشئ الأطر والمولّدات الهياكل حسب النوع التقني، ما يدفع الفرق في الاتجاه الخاطئ.

## الحل

نظّم طبقة النطاق لسياق محدود في وحدات مسماة بمفاهيم النطاق. اختر حدود الوحدات كما تختار حدود الأصناف: حول مفاهيم متماسكة، تتغير معًا، ويناقشها الخبراء معًا. ثم اجعل واجهة كل وحدة مقصودة:

- **سمِّ الوحدات من اللغة المشتركة.** `invoicing`، و`collections`، و`pricing`، لا `utils` أو `models` أبدًا.
- **ضع التجميعة وكل ما تملكه في الوحدة نفسها.** تقسيم [التجميعة](../التجميعة/) عبر الوحدات يخفي حد اتساقها.
- **اعرض سطحًا عامًا صغيرًا.** لكل وحدة نقطة دخول تصدّر ما يجوز للوحدات الأخرى استخدامه. وكل شيء آخر داخلي.
- **أبقِ الاعتماديات أحادية الاتجاه.** رتّب الوحدات بحيث تشكّل الاعتماديات رسمًا موجهًا لا دوريًا، باتباع [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/). وإن احتاجت وحدتان بعضهما، فالحد على الأرجح خاطئ، أو ينبغي أن يحل [حدث النطاق](../حدث-النطاق/) محل الاستدعاء العكسي.
- **ضع الطبقات داخل الوحدات، لا عبرها.** ضع كود نطاق مفهوم في وحدته؛ ويمكن أن تعيش محوّلات البنية التحتية في بنية موازية أو في مجلد فرعي `infrastructure` للوحدة، ما دام كود النطاق لا يعتمد عليها.
- **أعد هيكلة الوحدات مع تعمق النموذج.** ينبّه Evans إلى أن الوحدات تميل إلى التجمد بينما تتطور الأصناف. عامل اسم وحدة أو حدًا مضللًا مشكلة نموذج وأصلحه.

المشاركون هم **الوحدات** نفسها، و**واجهاتها العامة**، و**الاعتماديات** بينها، و**الفحوص** (إعدادات المصرّف، وقواعد الفحص، واختبارات المعمارية) التي تبقي تلك الاعتماديات صادقة.

الوحدة ليست [السياق المحدود](../السياق-المحدود/). تتشارك كل الوحدات في سياق محدود نموذجًا واحدًا ولغة مشتركة واحدة؛ ويعني المصطلح الشيء نفسه في كل وحدة من السياق. وحين تبدأ كلمة تعني أشياء مختلفة في وحدات مختلفة، تكون قد وجدت حد سياق محدود، لا حد وحدة.

## البنية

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

يحتوي سياق الفوترة ثلاث وحدات. `pricing` الأكثر استقرارًا ولا تعتمد على شيء آخر. وتستخدم `invoicing` التسعير لحساب المجاميع. وتعتمد `collections` على الواجهة العامة للفوترة وتتفاعل مع أحداثها، لكن الفوترة لا تعرف شيئًا عن التحصيل. ويمر كل سهم فقط عبر نقطة الدخول العامة للوحدة.

## مثال

تخطيط الملفات لسياق الفوترة، منظمًا حسب مفهوم النطاق:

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

لا تصدّر نقطة دخول `invoicing` إلا ما ينبغي أن تستخدمه الوحدات الأخرى. ولا يُصدَّر تسلسل أرقامها الداخلي.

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

تعتمد وحدة `collections` على الواجهة العامة للفوترة، ولا شيء أكثر. وتبقى قواعدها الخاصة (متى تُرسل أي رسالة) داخلها.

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

تتحلل الاصطلاحات ما لم يفحصها شيء. يخفق اختبار معمارية قصير، يعمل مع بقية المجموعة، حين تستورد وحدة داخليات وحدة أخرى أو حين يشير اعتماد في الاتجاه الخاطئ.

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

الاختبار بسيط عمدًا: يعالج الاستيرادات النسبية بمستوى واحد للأعلى، وهي طريقة إشارة الوحدات إلى بعضها. وتلجأ الفرق ذات قواعد الكود الأكبر عادةً إلى أداة مخصصة بدلًا من ذلك.

## متى تستخدمه

- حين ينمو سياق محدود أبعد مما يستطيع شخص واحد مسحه في قائمة مجلد واحد، تقريبًا بضع عشرات من أنواع النطاق.
- حين يقسم خبراء النطاق عملهم أصلًا إلى مجالات مسماة، وتريد أن يعكس الكود تلك المفردات.
- حين تستعد لتقسيم نظام لاحقًا وتريد أن تكون الفواصل مرئية ومفروضة الآن، كما في [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/).
- حين يعمل عدة مطورين أو أزواج في السياق نفسه ويظلون يتصادمون في الملفات نفسها.
- حين تريد أن يجد أعضاء الفريق الجدد طريقهم حسب المفهوم لا حسب النوع التقني.

## متى لا تستخدمه

- في سياق صغير بحفنة من الأنواع. فمجلد واحد أوضح من ثلاثة مجلدات بملفين في كلٍّ منها.
- بديلًا عن سياق محدود. إن كانت الكلمة نفسها تعني أشياء مختلفة في «وحدتين»، فهما تحتاجان نموذجين منفصلين، لا مجلدين منفصلين.
- حين يكون التجميع تقنيًا خالصًا (كل المستودعات معًا، وكل كائنات نقل البيانات معًا). فذلك تنظيم حسب الطبقة، وهو اهتمام مختلف عن النمذجة.
- حين لا تستطيع بعد تسمية المفاهيم. فحدود الوحدات المبكرة المبنية على تخمينات تتصلب بسرعة؛ انتظر حتى يستقر النموذج قليلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تصبح النماذج الكبيرة مفهومة في قطع مسماة | الحدود المختارة مبكرًا جدًا مكلفة النقل |
| تتحدث بنية الكود اللغة المشتركة | تمس التغييرات العابرة عدة وحدات |
| تقلل الواجهات العامة المفروضة الاقتران العرضي | تحتاج أدوات أو اختبارات لتبقى صادقة |
| تجعل الفواصل الواضحة الاستخراج اللاحق إلى خدمات أسهل | قد تُخلط بالسياقات المحدودة، فيضبب حد أهم |
| العمل المتوازي أسهل حين يكون للوحدات مالكون | ملفات نقاط دخول إضافية وانضباط في الاستيراد |

التوتر المحوري بين الاستقرار والأمانة. بنية الوحدات مفيدة فقط إن وثق بها الناس، وهذا يدعو إلى إبقائها مستقرة. لكن النموذج يتعمق مع الوقت، وتخطيط وحدات عكس فهم العام الماضي يضلل الآن. ويحذّر Evans من أن الوحدات كثيرًا ما تُعامل ثابتة بينما تتطور الأصناف داخلها بحرية. عامل إعادة هيكلة الوحدات إعادة هيكلة نموذج عادية: صغيرة، ومتكررة، ومدفوعة بالبصيرة، مع فحوص قائمة حتى لا تكسر إعادة تسمية الحدود بصمت.

## ملاحظات التنفيذ

- **وحدة، أم سياق محدود، أم خدمة؟** تقسم الوحدات نموذجًا واحدًا. و[السياق المحدود](../السياق-المحدود/) حد بين النماذج. والخدمة وحدة نشر. وكثيرًا ما يحتوي سياق محدود عدة وحدات؛ وكثيرًا ما تحتوي [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/) عدة سياقات محدودة، كلٌّ منها مصنوع من وحدات.
- **حزّم حسب الميزة، لا حسب الطبقة.** يُسمى التجميع حسب مفهوم النطاق كثيرًا «التحزيم حسب الميزة». وداخل الوحدة لا تزال تستطيع فصل كود النطاق، والتطبيق، والبنية التحتية.
- **استخدم ميزات الرؤية في اللغة.** ليس في TypeScript رؤية خاصة بالحزمة، فاعتمد على ملفات نقاط الدخول، والحقل `exports` في `package.json` لحزم مساحة العمل، وفحوص القواعد أو المعمارية. ولـJava رؤية خاصة بالحزمة ونظام وحدات منصة Java؛ ولـ.NET الكلمة `internal` والتجميعات المنفصلة.
- **انتبه لمبادئ الحزم.** يعطي [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/) (اجمع ما يتغير معًا) و[مبدأ التبعيات المستقرة](../مبدأ-التبعيات-المستقرة/) (اعتمد نحو الاستقرار) لـRobert C. Martin إرشادًا ملموسًا عن أين تُرسم الخطوط وأي اتجاه ينبغي أن تتخذه الأسهم.
- **الأحداث للاعتماديات العكسية.** حين يجب أن تطلق وحدة منبع شيئًا في المصب، انشر [حدث النطاق](../حدث-النطاق/) تشترك فيه وحدة المصب بدلًا من استيراد كود المصب.
- **الأنواع المشتركة.** تنتمي أنواع القيمة المشتركة حقًا مثل `Money` إلى الوحدة الأكثر استقرارًا (هنا `pricing`) أو إلى وحدة مشتركة صغيرة لا تعتمد على شيء.

## استخدامات معروفة

- يعامل Spring Modulith كل حزمة فرعية مباشرة للحزمة الرئيسية للتطبيق وحدة تطبيق، ويتحقق من أن الوحدات لا تستخدم إلا الواجهة البرمجية العامة لبعضها، ويوثّق بنية الوحدات.
- تتيح ArchUnit لفرق Java التعبير عن قواعد اعتماديات الوحدات والطبقات اختباراتِ وحدة.
- يقدم نظام البناء Nx قاعدة فحص `enforce-module-boundaries`، وتتحقق أداة dependency-cruiser من قواعد الاستيراد في قواعد كود JavaScript وTypeScript.
- يتيح نظام وحدات منصة Java، المقدَّم في Java 9، لوحدة إعلان أي الحزم تصدّرها وأي الوحدات تتطلبها.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): الحد الأكبر بين النماذج؛ وتقسم الوحدات سياقًا واحدًا.
- [اللغة المشتركة](../اللغة-المشتركة/): مصدر أسماء الوحدات.
- [التجميعة](../التجميعة/): الوحدة التي ينبغي ألا تُقسم أبدًا عبر الوحدات النمطية.
- [الوحدة النمطية](../الوحدة-النمطية/): مصطلح التغليف على مستوى الكود بالاسم نفسه؛ تستخدمه وحدات DDD، لكنها تختار حدودها حسب معنى النطاق.
- [الكتلة الأحادية المعيارية](../الكتلة-الأحادية-المعيارية/): معمارية تطبق حدودًا معيارية على مستوى تطبيق كامل.
- [التماسك العالي](../التماسك-العالي/) و[الاقتران المنخفض](../الاقتران-المنخفض/): الصفتان اللتان تعظّم حدود الوحدات الجيدة الأولى وتقلل الثانية.
- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): يبقي رسم اعتماديات الوحدات خاليًا من الدورات.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 5، «A Model Expressed in Software»، قسم «Modules (a.k.a. Packages)». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Dog Ear Publishing، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 9، «Modules». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017. يغطي مبادئ تماسك المكونات واقترانها. <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- David L. Parnas، «On the Criteria to Be Used in Decomposing Systems into Modules»، *Communications of the ACM*، المجلد 15، العدد 12، 1972. <https://doi.org/10.1145/361598.361623>
- التوثيق المرجعي لـSpring Modulith. <https://docs.spring.io/spring-modulith/reference/>
- ويكيبيديا، «Modular programming». <https://en.wikipedia.org/wiki/Modular_programming>
- ويكيبيديا، «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
