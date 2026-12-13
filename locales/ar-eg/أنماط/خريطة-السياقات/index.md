---
title: خريطة السياقات
slug: خريطة-السياقات
category: domain-driven-design
kind: pattern
summary: وثّق كل سياق محدود والعلاقات الفعلية بينها، بما في ذلك من يعتمد على من وكيف تُترجم النماذج.
aliases:
  - خريطة السياقات
  - رسم خرائط السياقات
  - Context Map
  - Context Mapping
tags:
  - domain-modeling
  - strategic-design
  - integration
  - team-organization
related:
  - السياق-المحدود
  - اللغة-المشتركة
  - طبقة-مكافحة-الفساد
  - النواة-المشتركة
  - العميل-والمورّد
  - الممتثل
  - خدمة-المضيف-المفتوح
  - اللغة-المنشورة
---
# خريطة السياقات

## ملخص

خريطة السياقات وصف لكل [السياق المحدود](../السياق-المحدود/) المشاركة في نظام والعلاقات بينها: أي سياق في المنبع، وأيها في المصب، وأين تُتشارك النماذج، وأين تُترجم، وكيف تتعاون الفرق. وتسجّل الأرض كما هي، لا كما يتمنى أحد أن تكون. وهي عادةً مخطط زائد بضع جمل لكل علاقة، وبشكل متزايد ملف قابل للقراءة آليًا تستطيع الاختبارات فحصه.

## أسماء أخرى

رسم خرائط السياقات (Context Mapping)، الذي يسمّي نشاط رسم الخريطة وصيانتها.

## الغرض

جعل الحدود بين النماذج، والعلاقات السياسية والتقنية عبر تلك الحدود، صريحة، حتى ترى الفرق أين تحدث الترجمة، ومن يستطيع تغيير ماذا، وأي المخاطر تأتي من الاعتماد على فرق أخرى.

## المشكلة

لشركة لوجستيات اثنا عشر فريقًا. أدى كلٌّ منها عمل نمذجة جيدًا داخل مجاله. ثم يمس مشروع لتقديم التوصيل في اليوم نفسه الطلبات، والتوجيه، والأسطول، والفوترة، ومزود خرائط من طرف ثالث، ولا يستطيع أحد الإجابة عن أسئلة بسيطة. هل يستخدم التوجيه صنف `Address` الخاص بفريق الطلبات مباشرة، أم صنفه الخاص؟ إن أعادت الطلبات تسمية حقل، من ينكسر؟ هل واجهة الأسطول البرمجية شيء يستطيع التوجيه طلب تغييره، أم يجب أن يأخذ ما يحصل عليه؟ هل يتسرب نموذج بيانات مزود الخرائط إلى كود التوجيه؟

الإجابات موجودة، مبعثرة في رؤوس الناس. وبعضها خاطئ. يعتقد فريق التوجيه أن لديه اتفاقًا مع الأسطول للحصول على حقل جديد الربع القادم؛ ولم يسمع فريق الأسطول به قط. وتستورد الفوترة بصمت مكتبة من الطلبات، فهي مقترنة أشد بكثير مما يظن أحد. نموذج كل فريق متسق داخليًا، لكن النظام ككل مشهد غير مرسوم، وتظل مشاريع التكامل تتعثر بالاعتماديات الخفية نفسها.

المشكلة ليست الحدود نفسها. بل أن طبيعتها غير مرئية، فيستند التخطيط، والتقدير، وتقييم المخاطر كلها إلى تخمينات.

## السياق والقوى المؤثرة

- **السياقات ليست مستقلة.** تحتاج الأنظمة الحقيقية بيانات وسلوكًا من بعضها، فلكل حد علاقة عبره.
- **العلاقات تقنية جزئيًا وتنظيمية جزئيًا.** هل تستطيع طلب تغيير من فريق آخر يعتمد على الأولويات، والميزانيات، والنفوذ، لا الواجهات البرمجية فقط.
- **تتموج قرارات المنبع إلى المصب.** يشكّل السياق الذي يعتمد عليه آخرون أولئك، سواء اعترف أي جانب بذلك أم لا.
- **الخرائط الصادقة غير مريحة.** الاعتراف بـ«نحن ممتثلون لنظام ERP» أو «هذا الجزء كرة طين كبيرة» قد يبدو اعترافًا بالفشل.
- **تتقادم الخرائط.** تتغير الحدود والعلاقات مع إعادات التنظيم، والموردين الجدد، وإعادة الهيكلة.
- **يحتاج الناس مفردات مشتركة للعلاقات.** دون أسماء لأنواع العلاقات، يبدأ كل نقاش من الصفر.

## الحل

وصفة Evans، بإعادة صياغة: حدد كل نموذج في اللعب وأعطِ كل سياق محدود اسمًا، جزءًا من [اللغة المشتركة](../اللغة-المشتركة/). ثم صف نقاط التماس بينها، موضحًا ترجمة صريحة لأي تواصل ومبرزًا أي مشاركة. ارسم الأرض الموجودة؛ وتناول التحولات لاحقًا.

لكل علاقة اتجاه. يؤثر سياق **المنبع** في سياق المصب: قد تكسر تغييراته المصب أو تفرض عليه تغييرات. ويعتمد سياق **المصب** عليه. ويعطيك فهرس Evans لأنماط العلاقات، الموسَّع في *Domain-Driven Design Reference* لعام 2015، أسماءً للأشكال الشائعة:

- **[الشراكة](../الشراكة/)**: فريقان ينجحان أو يخفقان معًا، فينسقان التخطيط والتكامل عن كثب.
- **[النواة المشتركة](../النواة-المشتركة/)**: سياقان يتشاركان جزءًا صغيرًا متفقًا عليه صراحة من النموذج، لا يتغير إلا بموافقة الفريقين.
- **[العميل والمورّد](../العميل-والمورّد/)**: تُؤخذ احتياجات فريق المصب في الحسبان في تخطيط فريق المنبع، بأولويات متفاوض عليها واختبارات قبول.
- **[الممتثل](../الممتثل/)**: يعتمد فريق المصب نموذج المنبع كما هو، لأنه لا يملك نفوذًا للتأثير فيه والترجمة لا تستحق الكلفة.
- **[طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/)**: يبني فريق المصب طبقة مترجمة لإبقاء نموذج المنبع خارج نموذجه.
- **[خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/)**: يقدم سياق المنبع بروتوكولًا محدد التعريف لكل المستهلكين بدلًا من تكاملات مفصّلة.
- **[اللغة المنشورة](../اللغة-المنشورة/)**: صيغة تبادل مشتركة موثقة (كثيرًا ما تُستخدم مع خدمة المضيف المفتوح)، مثل مخطط صناعي.
- **[الطرق المنفصلة](../الطرق-المنفصلة/)**: السياقات غير متكاملة إطلاقًا، لأن الفائدة لا تبرر الكلفة.
- **[كرة الطين الكبيرة](../كرة-الطين-الكبيرة/)**: جزء من النظام بنماذج مختلطة متناقضة؛ ارسم حدًا حوله ولا تدعه ينتشر.

المشاركون هم السياقات، والفرق المالكة، والعلاقات (كلٌّ باتجاه ونمط)، وآليات التكامل (الواجهات البرمجية، والأحداث، والمكتبات المشتركة، والمترجمون). والخريطة نفسها هي الأداة، تُحفظ حيث ستراها الفرق.

## البنية

```mermaid
flowchart LR
    Orders["Orders (core)"]
    Routing["Routing (core)"]
    Fleet["Fleet"]
    Billing["Billing"]
    Maps["Mapping provider (external)"]
    ERP["Legacy ERP"]

    Orders -- "U / D: Open Host Service + Published Language" --> Routing
    Fleet -- "U / D: Customer-Supplier" --> Routing
    Maps -- "U / D: Anti-Corruption Layer in Routing" --> Routing
    Orders -- "U / D: Shared Kernel (Money, Address)" --- Billing
    ERP -- "U / D: Conformist" --> Billing
```

تشير الأسهم من المنبع إلى المصب. ويسمّي كل وسم نمط العلاقة، وحيث يفيد، أين تعيش الترجمة. وتُظهر الخريطة بنظرة أن للتوجيه ثلاث اعتماديات منبع ويحمي نفسه من المزود الخارجي بطبقة مكافحة فساد، وأن الفوترة ممتثلة لنظام ERP، وهي مخاطرة معروفة تستحق النقاش. إنها رسم حي، لا مواصفة رسمية؛ ونصيحة Brandolini أن ترسم ما هو صحيح اليوم، بعيوبه.

## مثال

يتعفن المخطط على ويكي. وتحفظ فرق كثيرة الآن الخريطة بيانات في المستودع، وتولّد المخططات منها، وتضيف اختبار معمارية يخفق حين ينمو في الكود اعتماد لا تعلنه الخريطة. يُظهر المثال ذلك النهج في TypeScript.

```typescript
// architecture/context-map.ts
export type ContextName = "orders" | "routing" | "fleet" | "billing" | "mapsProvider" | "erp";

export type Relationship =
  | { kind: "partnership"; between: [ContextName, ContextName] }
  | { kind: "sharedKernel"; between: [ContextName, ContextName]; sharedModule: string }
  | { kind: "customerSupplier"; upstream: ContextName; downstream: ContextName }
  | { kind: "conformist"; upstream: ContextName; downstream: ContextName }
  | { kind: "anticorruptionLayer"; upstream: ContextName; downstream: ContextName; translatorModule: string }
  | { kind: "openHostService"; upstream: ContextName; downstream: ContextName; publishedLanguage?: string }
  | { kind: "separateWays"; between: [ContextName, ContextName] };

export interface BoundedContextInfo {
  owner: string;
  subdomain: "core" | "supporting" | "generic";
  external?: boolean;
}

export const contexts: Record<ContextName, BoundedContextInfo> = {
  orders: { owner: "team-checkout", subdomain: "core" },
  routing: { owner: "team-dispatch", subdomain: "core" },
  fleet: { owner: "team-fleet", subdomain: "supporting" },
  billing: { owner: "team-finance", subdomain: "supporting" },
  mapsProvider: { owner: "vendor", subdomain: "generic", external: true },
  erp: { owner: "it-operations", subdomain: "generic", external: true },
};

export const relationships: Relationship[] = [
  { kind: "openHostService", upstream: "orders", downstream: "routing", publishedLanguage: "orders-events-v2" },
  { kind: "customerSupplier", upstream: "fleet", downstream: "routing" },
  { kind: "anticorruptionLayer", upstream: "mapsProvider", downstream: "routing", translatorModule: "routing/acl/maps" },
  { kind: "sharedKernel", between: ["orders", "billing"], sharedModule: "shared-kernel/money-address" },
  { kind: "conformist", upstream: "erp", downstream: "billing" },
];
```

تجيب دالة صغيرة عن «هل يجوز للسياق A الاعتماد على السياق B؟» من الخريطة، ويشغّلها اختبار معمارية مقابل رسم الاستيرادات الحقيقي. وسيأتي رسم الاستيرادات من أداة مثل محلل اعتماديات؛ وهنا يُمرَّر مباشرة.

```typescript
// architecture/check-dependencies.ts
import { relationships, type ContextName, type Relationship } from "./context-map";

export interface ImportEdge {
  fromContext: ContextName;
  toContext: ContextName;
  fromFile: string;
}

function permits(rel: Relationship, edge: ImportEdge): boolean {
  switch (rel.kind) {
    case "partnership":
    case "sharedKernel":
      return rel.between.includes(edge.fromContext) && rel.between.includes(edge.toContext);
    case "anticorruptionLayer":
      // Only the translator module may touch the upstream model.
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext
        && edge.fromFile.startsWith(rel.translatorModule);
    case "customerSupplier":
    case "conformist":
    case "openHostService":
      return rel.downstream === edge.fromContext && rel.upstream === edge.toContext;
    case "separateWays":
      return false;
  }
}

export function undeclaredDependencies(edges: ImportEdge[]): ImportEdge[] {
  return edges.filter(
    (edge) => edge.fromContext !== edge.toContext && !relationships.some((rel) => permits(rel, edge)),
  );
}

export function toMermaid(): string {
  const lines = ["flowchart LR"];
  for (const rel of relationships) {
    if ("upstream" in rel) lines.push(`  ${rel.upstream} -- "${rel.kind}" --> ${rel.downstream}`);
    else lines.push(`  ${rel.between[0]} -- "${rel.kind}" --- ${rel.between[1]}`);
  }
  return lines.join("\n");
}
```

يحوّل الاختبار الخريطة إلى حاجز حماية. حين يستورد أحد في التوجيه أنواع SDK لمزود الخرائط خارج طبقة مكافحة الفساد، أو تبدأ الفوترة باستدعاء الأسطول، يخفق البناء برسالة تقول أي علاقة مفقودة.

```typescript
// architecture/context-map.test.ts
import { test } from "node:test";
import assert from "node:assert/strict";
import { undeclaredDependencies, type ImportEdge } from "./check-dependencies";

test("code dependencies match the context map", () => {
  const edges: ImportEdge[] = [
    { fromContext: "routing", toContext: "orders", fromFile: "routing/inbound/order-events.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/acl/maps/geocoder.ts" },
    { fromContext: "routing", toContext: "mapsProvider", fromFile: "routing/domain/route-planner.ts" },
    { fromContext: "billing", toContext: "fleet", fromFile: "billing/fuel-surcharge.ts" },
  ];

  const violations = undeclaredDependencies(edges).map((e) => `${e.fromFile} -> ${e.toContext}`);

  assert.deepEqual(violations, [
    "routing/domain/route-planner.ts -> mapsProvider", // provider model leaking past the ACL
    "billing/fuel-surcharge.ts -> fleet",              // relationship nobody declared
  ]);
});
```

يُعرض الاختبار عمدًا بإخفاقات، حتى ترى ما يلتقطه. وكل مخالفة بداية محادثة لا علة: إما الكود خاطئ، أو الخريطة قديمة وتحتاج الفرق الاتفاق على علاقة جديدة. وتلك القيمة الحقيقية لخريطة السياقات. إنها تحوّل الاعتماديات الضمنية إلى قرارات صريحة.

## متى تستخدمه

- حين يوجد أكثر من سياق محدود، خاصة حين تملكها فرق مختلفة.
- حين تخطط لمشروع تكامل، أو ترحيل، أو تقسيم، وتحتاج معرفة أين المخاطر وكلف الترجمة.
- حين يظل أعضاء الفريق الجدد، أو المعماريون، أو المديرون يسألون «من يعتمد على من؟».
- حين تتكامل مع أنظمة خارجية أو موروثة وتحتاج أن تقرر هل تمتثل، أو تترجم، أو تبقى منفصلًا.
- حين يكون لدى الفرق اتفاقات خفية أو متنازع عليها حول من يغيّر ماذا لمن.

## متى لا تستخدمه

- نظام فريق واحد بسياق محدود واحد؛ فلا شيء لرسمه.
- رسمًا لمعمارية مستهدفة يتجاهل الحالة الحالية. ابدأ بخريطة صادقة لليوم، ثم ارسم خريطة مستقبلية منفصلة إن احتجت واحدة.
- أداة مؤسسية ثقيلة تصونها مجموعة معمارية منفصلة. فالخريطة التي لا تحررها الفرق المالكة تتقادم بسرعة.
- بديلًا عن الحديث. تسجّل الخريطة الاتفاقات؛ ولا تنشئها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجعل نقاط الاقتران والترجمة مرئية | تتطلب جهدًا لبنائها بصدق وإبقائها حديثة |
| تعطي الفرق أسماء مشتركة لأنواع العلاقات | قد يكون تدوين الحقائق التنظيمية محرجًا |
| تُظهر مخاطر مثل اعتماديات الامتثال على منابع متقلبة | تبسّط المخططات بإفراط علاقات تختلف حسب الميزة |
| توجّه القرارات بشأن طبقات مكافحة الفساد، والنوى المشتركة، وبنية الفرق | الخريطة القديمة تضلل أكثر من غياب الخريطة |
| يمكن فحصها تلقائيًا حين تُحفظ كودًا | تحتاج الخرائط المفحوصة آليًا أدوات تفهم تخطيط وحداتك |

التوتر المحوري بين الدقة والكلفة. لا تفيد خريطة السياقات إلا حين تقول الحقيقة، بما فيها الحقائق غير المريحة عن النفوذ والموروث، والحقيقة تظل تتغير. أبقِ الخريطة صغيرة، وقريبة من الكود، تملكها الفرق التي عليها، وتُراجع كلما تغيرت علاقة. والخريطة التقريبية الحديثة أفضل من الدقيقة المتقادمة.

## ملاحظات التنفيذ

- **ارسم ما هو كائن، لا ما ينبغي أن يكون.** Evans صريح في هذا: صف الأرض الموجودة أولًا، وخطط للتحولات بعد ذلك.
- **سجّل الاتجاه لكل علاقة.** وسما «U» و«D» (المنبع والمصب) أكثر تعليق منفرد فائدة.
- **دوّن نقاط الترجمة.** أظهر أين تعيش [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/) وأين تُستخدم [اللغة المنشورة](../اللغة-المنشورة/).
- **علّق على علاقات الفرق أيضًا.** يصف العميل والمورّد والممتثل ديناميكيات الفرق بقدر الكود. وإن كان منبع رئيسي لا يستجيب، ينبغي أن تقول الخريطة ذلك.
- **اجمعها مع تصنيف النطاقات الفرعية.** يُظهر تعليم السياقات أساسية، أو داعمة، أو عامة (انظر [النطاق الأساسي](../النطاق-الأساسي/)) أين تكون علاقات الامتثال مقبولة وأين تكون خطرة.
- **استخدم ورش العمل.** تُظهر جلسات رسم خرائط السياقات بممثلين من كل فريق، كثيرًا بعد [عصف الأحداث](../عصف-الأحداث/)، العلاقات بسرعة.
- **الأدوات موجودة.** يوفر Context Mapper لغة خاصة بالمجال لخرائط السياقات ويولّد المخططات؛ وتنشر DDD Crew ورقة مرجعية مجانية لرسم خرائط السياقات.

## استخدامات معروفة

- قدّم *Domain-Driven Design* لـEvans خرائط السياقات مع أنماط العلاقات؛ وأضاف *Domain-Driven Design Reference* لعام 2015 الشراكة وكرة الطين الكبيرة إلى الفهرس.
- نشر مقال Alberto Brandolini في InfoQ رسم خرائط السياقات نشاطًا عمليًا ملائمًا لورش العمل.
- يوفر Context Mapper، وهو إطار نمذجة مفتوح المصدر، لغة خاصة بالمجال (DSL) لخرائط السياقات ويولّد المخططات منها.
- يوفر مستودع رسم خرائط السياقات من DDD Crew على GitHub بطاقة مرجعية واسعة الاستخدام لأنماط العلاقات.

## أنماط ذات صلة

- [السياق المحدود](../السياق-المحدود/): عُقد الخريطة.
- [اللغة المشتركة](../اللغة-المشتركة/): تصبح أسماء السياقات وأسماء العلاقات جزءًا من المفردات المشتركة.
- [طبقة مكافحة الفساد](../طبقة-مكافحة-الفساد/): علاقة مصب تترجم نموذجًا أجنبيًا.
- [النواة المشتركة](../النواة-المشتركة/): علاقة يشترك فيها سياقان في ملكية جزء صغير من النموذج.
- [العميل والمورّد](../العميل-والمورّد/): فريق منبع يخطط لاحتياجات المصب.
- [الممتثل](../الممتثل/): فريق مصب يعتمد نموذج المنبع دون تغيير.
- [خدمة المضيف المفتوح](../خدمة-المضيف-المفتوح/) و[اللغة المنشورة](../اللغة-المنشورة/): منبع يقدم بروتوكولًا وصيغة واحدة لكل المستهلكين.
- [الطرق المنفصلة](../الطرق-المنفصلة/) و[الشراكة](../الشراكة/): الطرفان الأقصيان لغياب التكامل والتنسيق الكامل.

## المراجع وقراءات إضافية

- Eric Evans، *Domain-Driven Design: Tackling Complexity in the Heart of Software*، Addison-Wesley، 2003، الفصل 14، «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans، *Domain-Driven Design Reference: Definitions and Pattern Summaries*، Domain Language، 2015. <https://www.domainlanguage.com/ddd/reference/>
- Alberto Brandolini، «Strategic Domain Driven Design with Context Mapping»، InfoQ، 2009. <https://www.infoq.com/articles/ddd-contextmapping/>
- Vaughn Vernon، *Implementing Domain-Driven Design*، Addison-Wesley، 2013، الفصل 3، «Context Maps». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon، *Domain-Driven Design Distilled*، Addison-Wesley، 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Vlad Khononov، *Learning Domain-Driven Design*، O'Reilly، 2021.
- DDD Crew، «Context Mapping»، GitHub. <https://github.com/ddd-crew/context-mapping>
- توثيق Context Mapper، «Context Map». <https://contextmapper.org/docs/context-map/>
- Microsoft، «Use domain analysis to model microservices»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
