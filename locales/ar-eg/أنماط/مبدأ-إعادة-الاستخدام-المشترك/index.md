---
title: مبدأ إعادة الاستخدام المشترك
slug: مبدأ-إعادة-الاستخدام-المشترك
category: principles
kind: principle
summary: لا تجبر مستخدمي مكوّن على الاعتماد على أشياء لا يحتاجونها؛ فالأصناف التي يُعاد استخدامها معًا تنتمي معًا، والباقي ينتمي إلى مكان آخر.
aliases:
  - مبدأ إعادة الاستخدام المشترك
  - CRP
  - Common Reuse Principle
tags:
  - package-design
  - component-design
  - reuse
  - dependencies
related:
  - مبدأ-فصل-الواجهات
  - مبدأ-الإغلاق-المشترك
  - مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار
  - جحيم-التبعيات
  - مبدأ-التبعيات-اللادورية
  - كائن-الإله
  - الاقتران-المنخفض
---
# مبدأ إعادة الاستخدام المشترك

## ملخص

يقول مبدأ إعادة الاستخدام المشترك (CRP) إن المكوّن ينبغي ألا يحتوي إلا الأشياء التي يميل مستخدموه إلى استخدامها معًا. فإن اعتمدت على مكوّن من أجل دالة واحدة، فأنت تعتمد عليه كله: تستقبل إصداراته، وتعيد البناء حين يتغير، وتسحب تبعياته المتعدية، وترث أخطاءه وثغراته. ويطلب منك CRP إبقاء الأصناف التي لا يُعاد استخدامها معًا منفصلة، حتى لا يدفع أي مستهلك ثمن شيفرة لا يستدعيها أبدًا.

## النص

صياغة روبرت سي. مارتن في *Clean Architecture*: «لا تجبر مستخدمي مكوّن على الاعتماد على أشياء لا يحتاجونها».

وصياغته الأقدم، في *Agile Software Development: Principles, Patterns, and Practices*، تذكر الجانب الإيجابي: الأصناف في الحزمة يُعاد استخدامها معًا، وإن أعدت استخدام أحد أصناف حزمة، فأنت تعيد استخدامها كلها.

CRP إذن بيان عن أي الأصناف ينبغي *ألا* تتشارك مكوّنًا بقدر ما هو عن أيها ينبغي أن تتشاركه. فالأصناف المرتبطة بإحكام بعضها ببعض (مجموعة ومكرّراتها، أو مجموع وأنواع قيمه) تنتمي معًا. أما الأصناف التي لا تتشارك إلا موضوعًا، مثل «الأدوات المساعدة»، فلا.

## الأصل

قدّم مارتن CRP في عموده عام 1996 في *C++ Report* «Granularity»، مع [مبدأ تكافؤ إعادة الاستخدام والإصدار](../مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار/) و[مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/). والثلاثة مبادئ [تماسك](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) المكوّنات، جُمعت في كتابه عام 2002 وأُعيدت صياغتها للمكوّنات في *Clean Architecture* (2017).

يصف مارتن CRP بأنه النسخة العامة من [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/) (ISP). يقول ISP إن العميل ينبغي ألا يعتمد على طرق لا يستخدمها؛ ويقول CRP إن العميل ينبغي ألا يعتمد على أصناف (أو وحدات كاملة) لا يستخدمها. ويقوم الاثنان على الملاحظة نفسها: الاعتماد على أي شيء اعتماد عليه كله، لأن التغيير في أي جزء قد يجبرك على إعادة الترجمة، أو إعادة الاختبار، أو إعادة النشر.

## الشرح

حين تعتمد خدمتك على مكوّن، تتدفق ثلاثة أشياء من ذلك المكوّن إليك:

- **الإصدارات.** كل نسخة جديدة قرار لك: رقِّ، واختبر، وانشر، أو تخلّف. فإن جمع المكوّن عشرة أشياء غير مترابطة، تحصل على إصدارات لتغييرات في تسعة أشياء لا تستخدمها.
- **التبعيات المتعدية.** كل ما يستورده المكوّن تستورده أنت. فمساعد صغير يجلس بجانب معالج PDF يجرّ المعالج، وخطوطه، وروابطه الأصلية إلى بنائك. وهكذا يبدأ [جحيم التبعيات](../جحيم-التبعيات/) عادةً.
- **المخاطر.** الثغرة في أي جزء من المكوّن نتيجة ضد خدمتك. فماسحات الأمن لا تعرف أنك لا تستدعي إلا `formatMoney`.

وفي شيفرة المتصفح هناك رابع: حجم الحزمة المجمّعة. يساعد هزّ الشجرة حين تُكتب المكتبة لأجله، لكن الوحدات ذات الآثار الجانبية، وملفات البراميل التي تعيد تصدير كل شيء، وحزم CommonJS كثيرًا ما تُبطله.

وصفة CRP تقسيم المكوّنات على خطوط المستهلكين. اسأل: أي الأصناف يستخدم كل مستهلك؟ فإن وقع المستهلكون في عناقيد تستخدم أجزاء منفصلة، فكل عنقود يقترح مكوّنًا.

المخالف المعتاد حزمة «common» أو «shared» أو «utils». تبدأ صغيرة وتنمو بالتراكم، لأن إضافة مساعد هناك أسهل طريقة لمشاركته. وبعد عامين تحتوي تنسيق التواريخ، وغلاف عميل HTTP، وقارئ أعلام الميزات، وتوليد PDF، ورافع S3، وكل خدمة في الشركة تعتمد عليها. إنها ابنة عم [كائن الإله](../كائن-الإله/) على مستوى المكوّنات.

يشدّ CRP نحو مكوّنات صغيرة. وهذا يضعه في توتر مع REP (الذي يفضّل وحدات إصدار أقل وأكبر لتقليل الكلفة) ومع CCP (الذي يفضّل جمع الأشياء التي تتغير معًا، بغض النظر عمن يستخدمها). ونصيحة مارتن أن التوازن يتحول على مدى حياة المشروع: مبكرًا، قابلية التطوير أهم ما يكون ويقود CCP؛ ومع بدء فرق أخرى في إعادة استخدام الشيفرة، يكتسب CRP وزنًا.

## مثال

يملك فريق منصة متجر `@shop/common`. وتعتمد عليها ست خدمات. وقبل تقسيمها، يريد الفريق بيانات عمن يستخدم ماذا، فيكتب محللًا صغيرًا باستخدام واجهة مترجم TypeScript البرمجية يسجّل أي الاستيرادات المسمّاة يأخذها كل مستهلك من الحزمة.

```typescript
// tools/import-usage.ts
import { readFile } from "node:fs/promises";
import ts from "typescript";

export async function namedImportsFrom(files: readonly string[], packageName: string): Promise<Set<string>> {
  const used = new Set<string>();
  for (const file of files) {
    const source = ts.createSourceFile(file, await readFile(file, "utf8"), ts.ScriptTarget.ES2022, true);
    for (const statement of source.statements) {
      if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
      const specifier = statement.moduleSpecifier.text;
      if (specifier !== packageName && !specifier.startsWith(`${packageName}/`)) continue;
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) used.add((element.propertyName ?? element.name).text);
      } else if (bindings && ts.isNamespaceImport(bindings)) {
        used.add("*"); // namespace import: cannot tell, assume everything
      }
    }
  }
  return used;
}

export interface UsageReport { consumer: string; used: string[]; unusedShare: number }

export function report(exported: readonly string[], usage: ReadonlyMap<string, Set<string>>): UsageReport[] {
  return [...usage].map(([consumer, used]) => {
    const names = used.has("*") ? [...exported] : exported.filter((e) => used.has(e));
    return { consumer, used: names, unusedShare: 1 - names.length / exported.length };
  });
}
```

تشغيله على الخدمات الست ينتج صورة واضحة:

```typescript
const exported = ["Money", "formatMoney", "parseMoney", "renderInvoicePdf", "uploadToBucket", "isFeatureEnabled", "retry"];

const usage = new Map<string, Set<string>>([
  ["checkout", new Set(["Money", "formatMoney", "retry", "isFeatureEnabled"])],
  ["catalog", new Set(["Money", "formatMoney"])],
  ["invoicing", new Set(["Money", "formatMoney", "renderInvoicePdf", "uploadToBucket"])],
  ["search", new Set(["isFeatureEnabled", "retry"])],
]);

for (const r of report(exported, usage)) {
  console.log(`${r.consumer}: uses ${r.used.length} of ${exported.length} (${Math.round(r.unusedShare * 100)}% unused)`);
}
// checkout: uses 4 of 7 (43% unused)
// catalog: uses 2 of 7 (71% unused)
// invoicing: uses 4 of 7 (43% unused)
// search: uses 2 of 7 (71% unused)
```

لا تستخدم خدمة الفهرس إلا أنواع المال، لكنها تشحن معالج PDF وتبعيات خطوطه الأصلية في صورة حاويتها، وأُعيد نشرها ثلاث مرات في الربع الماضي لإصلاحات تخطيط الفواتير. والعناقيد بديهية: المال (يستخدمه الجميع تقريبًا)، والمرونة والأعلام (تستخدمها الخدمات الخلفية)، والمستندات (لا تستخدمها إلا الفوترة). فيقسم الفريق وفقًا لذلك.

```typescript
// @shop/money: tiny, stable, used everywhere
export interface Money { readonly amountMinor: number; readonly currency: string }

export function formatMoney(money: Money, locale = "en-US"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: money.currency }).format(money.amountMinor / 100);
}

// @shop/documents: heavy dependencies, used by invoicing only
import type { Money } from "@shop/money";
import { formatMoney } from "@shop/money";

export interface InvoiceLine { description: string; quantity: number; unitPrice: Money }

export async function renderInvoicePdf(invoiceNumber: string, lines: readonly InvoiceLine[]): Promise<Uint8Array> {
  const rows = lines.map((l) => `${l.quantity} x ${l.description} @ ${formatMoney(l.unitPrice)}`);
  return renderPdf({ title: `Invoice ${invoiceNumber}`, rows }); // wraps the PDF engine
}

declare function renderPdf(doc: { title: string; rows: string[] }): Promise<Uint8Array>;

// catalog service: now depends on @shop/money only
import { formatMoney } from "@shop/money";

export function priceLabel(amountMinor: number): string {
  return formatMoney({ amountMinor, currency: "USD" });
}
```

صار لخدمة الفهرس تبعية صغيرة واحدة نادرًا ما تتغير. وإصلاحات تخطيط الفواتير تصدر `@shop/documents` ولا تلمس أحدًا آخر. وبقي نوع `Money` وتنسيقه معًا لأن كل مستهلك يستخدم أحدهما يستخدم الآخر.

## متى تستخدمه

- حين تستهلك حزمة مشتركة عدة فرق أو خدمات يستخدم كلٌّ منها شريحة مختلفة منها.
- حين يشتكي المستهلكون من ترقيات، أو إعادات بناء، أو إعادات نشر تطلقها تغييرات لا تعنيهم.
- حين يسحب مستهلك خفيف تبعيات متعدية ثقيلة (وحدات أصلية، أو حزم تطوير كبيرة) عبر حزمة مشتركة.
- حين يعلّم المسح الأمني ثغرات في أجزاء من تبعية لا تستدعيها الخدمة أبدًا.
- حين تنشر مكتبة لمستخدمين خارجيين يقدّرون التبعيات الصغيرة المركزة والحزم المجمّعة الصغيرة.

## متى لا تستخدمه

- داخل وحدة نشر واحدة تُبنى وتُطلق كوحدة، حيث الاعتماد على وحدة لا تستخدمها لا يكلّف شيئًا وقت الإصدار.
- حين سيفصل التقسيم أصنافًا تتغير دائمًا معًا؛ فينبغي أن يفوز [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/) عادةً ما دامت الشيفرة شابة وتُغيَّر في الغالب.
- حين تفوق كلفة إصدار حزم صغيرة كثيرة كلفة الشيفرة غير الضرورية (مثلًا، فريق لا يستطيع بعدُ أتمتة النشر).
- حين يمنح هزّ الشجرة وصادرات المسارات الفرعية المستهلكين العزل الذي يحتاجونه مسبقًا دون وحدات إصدار منفصلة. فأحيانًا يكون الإصلاح الأرخص مداخل `"exports"` في حزمة واحدة بدلًا من خمس حزم.

## تطبيق المبدأ

1. **اجمع بيانات الاستخدام.** امسح المستهلكين بحثًا عن الاستيرادات، كما في المثال، أو استخدم رسم الوحدات في أداة البناء لديك. ولاحظ أي الأجزاء يستخدم كل مستهلك.
2. **اعثر على العناقيد.** اجمع الصادرات التي تُستخدم معًا دائمًا تقريبًا. والصادرات التي يستخدمها مستهلك واحد ولا يلمسها الآخرون أبدًا مرشحة للنقل.
3. **انظر إلى الوزن المتعدي.** حتى العنقود متساوي الحجم يستحق مكوّنه الخاص إن جلب معه تبعيات ثقيلة.
4. **قسّم، وأبقِ الحزمة القديمة واجهة فترة.** أعد التصدير من الحزم الجديدة في القديمة وأهملها، حتى يستطيع المستهلكون الترحيل وفق جدولهم. وهذا يحترم [مبدأ تكافؤ إعادة الاستخدام والإصدار](../مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار/).
5. **افحص الرسم.** يجب ألا تشكّل المكوّنات الجديدة دورات (انظر [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/)). وتذهب الأنواع المشتركة عادةً إلى أكثر الحزم استقرارًا وأصغرها، وتعتمد عليها الحزم الأثقل.
6. **توقف عن الإضافة إلى «common».** ضع الشيفرة المشتركة الجديدة في مكوّن مسمّى بما يفعله. فاسم مثل `money` أو `documents` يقاوم التراكم أفضل بكثير من `utils`.

## سوء التطبيق والحدود

إن أُخذ CRP إلى أقصاه، ينتج حزمة لكل دالة. وتُظهر حادثة left-pad عام 2016، التي كسرت فيها إزالة حزمة npm من أحد عشر سطرًا عمليات البناء عبر منظومة JavaScript، كلفة رسم تبعيات مصنوع من أجزاء صغيرة جدًا: كل حزمة إصدار، وقائم على الصيانة، وخطر في سلسلة الإمداد. الصغير جيد؛ والمجهري ليس كذلك.

ولا يستطيع CRP أيضًا رؤية المستقبل. فالمستهلك الذي لا يستخدم إلا أنواع المال اليوم قد يحتاج إلى المستندات في الربع القادم. ولا بأس بذلك: الاعتماد على مكوّنين سهل. والخطأ إبقاء كل شيء معًا «احتياطًا».

أخيرًا، «يُستخدم معًا» ليس هو «ذو صلة». فقد يتعلق مساعدان كلاهما بالتواريخ ويكون لهما مستهلكون مختلفون تمامًا. ويهتم CRP بالاستخدام، لا بالموضوع، ولهذا قد تظل الأكياس المسمّاة بالموضوع مثل «date-utils» تنتهكه.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا يستقبل المستهلكون إلا الإصدارات التي تؤثر فيهم | مكوّنات أكثر، لكلٍّ منها كلفة إصدار وصيانة |
| أشجار تبعيات متعدية وصور وحزم مجمّعة أصغر | قد تحتاج ميزة واحدة تغييرات في عدة مكوّنات صغيرة |
| سطح هجوم أصغر ونتائج ثغرات غير ذات صلة أقل | يتطلب بيانات استخدام وإعادة فحص دورية |
| أسماء وأغراض مكوّنات أوضح | إن أُفرط فيه، يقود إلى رسم هش من حزم صغيرة جدًا |

التوتر المحوري مرة أخرى بين من يعيدون استخدام المكوّن ومن يغيّرونه. يحمي CRP المستهلكين من شيفرة لا يستخدمونها؛ ويحمي مبدأ الإغلاق المشترك القائمين على الصيانة من بعثرة تغيير واحد عبر أماكن كثيرة. وحد المكوّن الجيد حد تستطيع المجموعتان التعايش معه، ومكانه يتحرك مع نمو عدد المستهلكين.

## أنماط ذات صلة

- [مبدأ فصل الواجهات](../مبدأ-فصل-الواجهات/): الفكرة نفسها للطرق على واجهة؛ ويطبّقها CRP على مكوّنات كاملة.
- [مبدأ الإغلاق المشترك](../مبدأ-الإغلاق-المشترك/): القوة المعاكسة، تشدّ الشيفرة التي تتغير معًا إلى مكوّن واحد.
- [مبدأ تكافؤ إعادة الاستخدام والإصدار](../مبدأ-تكافؤ-إعادة-الاستخدام-والإصدار/): مبدأ التماسك الثالث، الذي يجعل كل مكوّن وحدة إصدار مرقّمة.
- [جحيم التبعيات](../جحيم-التبعيات/): نتيجة شائعة لتجاهل CRP (أشجار متعدية منتفخة) وللإفراط فيه (حزم صغيرة جدًا كثيرة).
- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): يجب ألا ينشئ تقسيم المكوّنات دورات.
- [كائن الإله](../كائن-الإله/): النظير على مستوى الأصناف لحزمة «common» المتنامية أبدًا.
- [الاقتران المنخفض](../الاقتران-المنخفض/): الهدف الأوسع الذي يخدمه CRP على مستوى المكوّنات.

## المراجع وقراءات إضافية

- Robert C. Martin، *Clean Architecture: A Craftsman's Guide to Software Structure and Design*، Prentice Hall، 2017، الفصل 13، «Component Cohesion». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin، *Agile Software Development: Principles, Patterns, and Practices*، Prentice Hall، 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin، «Granularity»، *C++ Report*، نوفمبر-ديسمبر 1996.
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، الفصل 21، «Dependency Management».
- توثيق TypeScript، «Using the Compiler API». <https://github.com/microsoft/TypeScript/wiki/Using-the-Compiler-API>
- توثيق Node.js، «Modules: Packages»، عن حقل `exports`. <https://nodejs.org/api/packages.html>
- ويكيبيديا، «Package principles». <https://en.wikipedia.org/wiki/Package_principles>
- ويكيبيديا، «npm left-pad incident». <https://en.wikipedia.org/wiki/Npm_left-pad_incident>
