---
title: المستودع الأحادي
slug: المستودع-الأحادي
category: devops
kind: pattern
summary: احتفظ بمشروعات، ومكتبات، وخدمات كثيرة في مستودع واحد تحت التحكم بالإصدارات بأدوات مشتركة، حتى تهبط التغييرات عبرها ذريًا.
aliases:
  - المستودع الأحادي
  - المستودع الأحادي
  - المستودع الواحد
  - Monorepo
  - Monolithic repository
  - Single repository
tags:
  - version-control
  - build-systems
  - code-organization
  - developer-productivity
related:
  - التطوير-القائم-على-الجذع
  - التكامل-المستمر
  - الإصدار-الدلالي
  - مبدأ-التبعيات-اللادورية
  - ابنِ-مرة-انشر-مرات
  - خط-أنابيب-النشر
  - قانون-كونواي
  - معمارية-الخدمات-المصغرة
---
# المستودع الأحادي

## ملخص

يخزّن المستودع الأحادي مشروعات متمايزة كثيرة (تطبيقات، وخدمات، ومكتبات مشتركة) في مستودع [تحكم بالإصدارات](https://en.wikipedia.org/wiki/Version_control) واحد، بتاريخ واحد، ومجموعة أدوات واحدة، واعتماديات بين المشروعات معبّر عنها إشارات مصدرية بدلًا من إصدارات منشورة. ويمكن مراجعة التغيير الذي يمس مكتبة وكل مستدعيها، واختباره، وإيداعه وحدةً ذرية واحدة. وللبقاء سريعًا على نطاق واسع، يحتاج المستودع الأحادي نظام بناء يفهم رسم المشروعات ولا يبني ويختبر إلا ما يؤثر فيه التغيير.

## أسماء أخرى

المستودع المتجانس (Monolithic repository)، أو المستودع المفرد (Single repository)، أو «مستودع واحد». ويُسمّى الترتيب المعاكس، مستودع لكل مشروع، عادةً polyrepo أو multi-repo.

## الغرض

جعل التغييرات عبر المشروعات رخيصة وآمنة بوضع كل الكود ذي الصلة في مكان واحد حيث يكون مرئيًا، ومصدرًا معًا، ومتحققًا منه معًا، مع إبقاء البناءات والملكية محصورة في المشروعات التي يمسها كل تغيير فعلًا.

## المشكلة

تشغّل شركة تجزئة واجهة برمجية للدفع، وواجهة متجر، ومهمة تقارير ليلية، ودزينة مكتبات مشتركة، كلٌّ في مستودعه. مكتبة `money`، التي تنسّق مبالغ العملة وتقرّبها، فيها علة: تقرّب مبالغ الضريبة بنصف سنت بشكل غير متسق مع مكتبة المدفوعات.

يستغرق إصلاحها أسبوعًا. تغيّر `money` وتنشر 3.2.0. ثم تفتح طلبات سحب في خمسة مستودعات مستهلكة لزيادة الاعتمادية. اثنان منها لا يزالان على 2.x بسبب تغيير كاسر غير ذي صلة في العام الماضي، فيحتاجان ترحيلًا أولًا. ولم يُضبط CI لمهمة التقارير أبدًا لتشغيل اختبارات التكامل مقابل إصدارات المكتبة الجديدة، فلا يلاحظ أحد أنها تنكسر حتى يكون التقرير المالي الشهري خاطئًا. وفي الأثناء ثبّتت واجهة المتجر 3.1.4 عبر اعتمادية متعدية، فيجري الإنتاج الآن قاعدتي تقريب مختلفتين في آن.

حوّلت كل حدود بين المستودعات تغييرًا بسيطًا إلى مشكلة تنسيق: إصدارات للنشر، ونطاقات للزيادة، وخطوط CI للإطلاق، وفرق للملاحقة. وتصبح إعادات الهيكلة الكبيرة، مثل إعادة تسمية دالة واسعة الاستخدام، مستحيلة عمليًا، فتراكم قاعدة الكود حلولًا ملتوية.

## السياق والقوى المؤثرة

- **التغييرات الذرية مقابل التواريخ المستقلة.** تريد تغيير مكتبة ومستدعيها معًا، لكن كل فريق يريد أيضًا إيقاعه الخاص.
- **الرؤية مقابل العزل.** رؤية كل الكود تشجع إعادة الاستخدام وتجعل تحليل الأثر سهلًا؛ وتجعل أيضًا الاعتماد على أشياء لا ينبغي لك سهلًا.
- **تنمو كلفة البناء مع الحجم.** بناء كل شيء واختباره بسذاجة مع كل إيداع يصبح غير محتمل عند بضع مئات من المشروعات.
- **يجب أن تبقى الملكية واضحة.** يجب أن يقول مستودع واحد مع ذلك أي فريق يراجع أي مجلد.
- **افتراضات الأدوات.** تفترض مضيفات تحكم بالإصدارات، وبيئات تطوير، وأنظمة CI كثيرة مشروعًا واحدًا لكل مستودع وتتباطأ على المستودعات الكبيرة جدًا.
- **الاعتماديات الماسية.** مع مستودعات منفصلة، قد تتطلب مكتبتان إصدارين غير متوافقين من ثالثة؛ ومع مستودع واحد، هناك إصدار واحد من كل شيء.

## الحل

ضع المشروعات في مستودع واحد واستبدل اعتماديات الإصدارات المنشورة باعتماديات مصدرية على الرأس الحالي. ثم أضف البنية التحتية التي تجعل هذا قابلًا للعمل:

- **سياسة إصدار واحد.** توجد كل مكتبة داخلية بإصدار واحد بالضبط: الذي في الإيداع الذي تنظر إليه. وتُثبّت اعتماديات الأطراف الثالثة أيضًا مرة للمستودع كله حيث أمكن.
- **رسم مشروعات صريح.** يعلن كل مشروع المشروعات التي يعتمد عليها. وتقرأ أداة البناء هذا الرسم، الذي يجب أن يكون [رسمًا موجهًا غير دوري](https://en.wikipedia.org/wiki/Directed_acyclic_graph).
- **بناءات المتأثر فقط.** لكل تغيير، احسب المشروعات التي تغيرت ملفاتها وكل ما يعتمد عليها تعديًا، وابنِ واختبر تلك فقط. وخزّن مخرجات البناء مؤقتًا ببصمة المحتوى حتى لا يُعاد بناء المشروعات غير المتغيرة أبدًا.
- **فرض الحدود.** تُفحص قواعد مثل «لا يجوز للتطبيقات استيراد تطبيقات أخرى» أو «لا يجوز لمكتبات النطاق استيراد مكتبات الوصول إلى البيانات» في CI، فلا تصبح الرؤية فوضى.
- **ملكية المجلدات.** يربط ملف مالكي كود المسارات بالفرق، وتُوجّه المراجعات وفقًا لذلك.
- **سير عمل قائم على الجذع.** فروع قصيرة العمر تُدمج في خط رئيسي واحد، لأن الفرع طويل العمر في مستودع أحادي يتباعد عن كل شيء في آن.

المشاركون هم **المستودع** (تاريخ واحد)، و**المشروعات** (تطبيقات ومكتبات في مجلداتها الخاصة)، و**رسم المشروعات**، و**نظام البناء** (الذي يحسب المشروعات المتأثرة ويخزّن المخرجات مؤقتًا)، و**قواعد الملكية**، و**CI**، الذي يشغّل المجموعة المتأثرة مع كل تغيير.

المستودع الأحادي قرار عن مكان عيش الكود المصدري. وليس قرارًا عن كيفية نشر البرمجيات. تستطيع إبقاء مئة خدمة مصغرة منشورة باستقلال في مستودع أحادي واحد، وتستطيع بناء متجانس واحد قابل للنشر من مستودعات كثيرة.

## البنية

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

تعتمد التطبيقات على المكتبات عبر رسم المشروعات، لا عبر سجل حزم. حين يغيّر إيداع ملفات تحت `libs/payments-client`، يربط نظام البناء تلك الملفات بمشروعها المالك، ويمشي الرسم إلى الخلف لإيجاد كل معتمد (هنا `checkout-api`)، ولا يشغّل إلا تلك البناءات والاختبارات، معيدًا استخدام النتائج المخزنة لكل شيء آخر. ويؤثر تغيير في `money` في كل مشروع، وهذه بالضبط الإشارة التي تريدها قبل دمجه.

## مثال

يحتاج CI إلى إجابة ثلاثة أسئلة على كل طلب سحب: أي المشروعات يؤثر فيها هذا التغيير، وبأي ترتيب ينبغي بناؤها، وهل يكسر التغيير أي قاعدة حدود؟ تفعل الأدوات المذكورة تحت الاستخدامات المعروفة هذا عنك؛ ويُظهر كود TypeScript التالي المنطق الجوهري حتى يكون السلوك واضحًا.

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

وها هو في سكربت CI لمستودع التجزئة:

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

يعيد تغيير في الاسترداد بناء مشروعين من ستة. وسيعيد تغيير في `money` بناء الستة كلها، ويضبط تغيير في ملف القفل الجذري `runEverything`، لأن ترقية اعتمادية مشتركة قد تؤثر في أي شيء. وتضيف الأدوات الحقيقية التخزين المؤقت البعيد فوق ذلك، فحتى المشروعات المتأثرة تتخطى العمل الذي تُجزّأ مدخلاته إلى نتيجة حسبها أحد أصلًا.

## متى تستخدمه

- تملك عدة فرق كودًا يتغير معًا كثيرًا: مكتبات نطاق مشتركة، وحزم SDK للعملاء والخدمات التي تستدعيها، وأنظمة التصميم والتطبيقات التي تستخدمها.
- تريد أن تحدث إعادات الهيكلة واسعة النطاق وترقيات الاعتماديات في تغيير واحد مراجع بدلًا من حملة عبر مستودعات كثيرة.
- تعاني من انحراف الإصدارات بين المكتبات الداخلية، أو تعارضات الاعتماديات الماسية بينها.
- أنت مستعد للاستثمار في أدوات البناء (اكتشاف المتأثر، والتخزين المؤقت، وفحوص الحدود) والاستمرار في الاستثمار مع نمو المستودع.
- تفضّل مؤسستك معايير مشتركة للتدقيق، والاختبار، وCI على التنوع لكل فريق.

## متى لا تستخدمه

- حين لا تتشارك المشروعات شيئًا وتملكها مجموعات غير مترابطة. يضيف مستودع واحد كلفة أدوات بلا تغييرات ذرية تُكسب.
- حين يتطلب التحكم بالوصول ألا تقرأ بعض الفرق أو المتعاقدين كودًا معينًا. تمنح معظم المضيفات صلاحية القراءة لكل مستودع، والقيود على مستوى المسار محدودة.
- حين تنشر مكونات مفتوحة المصدر بمجتمعها وإيقاع إصدارها الخاص؛ يتوقع المساهمون الخارجيون مستودعًا مركّزًا.
- حين لا تستطيع تمويل بنية البناء التحتية. المستودع الأحادي الذي يعيد بناء كل شيء مع كل إيداع أبطأ من مستودعات منفصلة.
- حين تحتاج الفرق عمدًا سلاسل أدوات أو إصدارات لغات مختلفة لا يمكن أن تتعايش تحت نظام بناء واحد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| إيداعات ذرية عبر المكتبات ومستدعيها | يتطلب نظام بناء واعيًا بالرسم ليبقى سريعًا |
| إصدار واحد لكل مكتبة داخلية؛ لا انحراف إصدارات | يتأثر كل فريق بأدوات المستودع الشاملة وترقيات الاعتماديات |
| اكتشاف، وبحث في الكود، وتحليل أثر سهلة | تدعو الرؤية إلى اقتران غير مرغوب ما لم تُفرض الحدود |
| إعادات الهيكلة الكبيرة ممكنة وقابلة للمراجعة | التحكم الدقيق بصلاحية القراءة صعب |
| CI، وتدقيق، واصطلاحات مشتركة جاهزة | تتباطأ عمليات Git، والاستنساخ، وفهرسة بيئة التطوير على نطاق كبير جدًا |
| يزيل النشر الداخلي وزيادة النطاقات | يحتاج إيقاع الإصدار المستقل أدوات إضافية (وسوم وسجلات تغيير لكل مشروع) |

التوتر المحوري بين الاقتران والتنسيق. تجعل المستودعات المنفصلة الاقتران صريحًا ومكلفًا، وهذا يحمي الحدود ويجعل التنسيق بطيئًا. ويجعل المستودع الأحادي التنسيق رخيصًا، وهذا يجعل أيضًا الاقتران العرضي رخيصًا. وتنجح المستودعات الأحادية حين تقرن المؤسسة المستودع المشترك بحواجز واقية قوية: قواعد اعتماديات مفروضة تحترم [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/)، وملكية كود واضحة، ونظام بناء يبقي التغذية الراجعة سريعة. ودون تلك، تحصل على مستودع كبير يتصرف كبرنامج واحد متشابك.

## ملاحظات التنفيذ

- **ابدأ بمساحات العمل.** تربط مساحات عمل npm، وYarn، وpnpm الحزم المحلية معًا. وتدع إشارات مشروعات TypeScript المترجم يبني الحزم تدريجيًا بترتيب الاعتماديات.
- **أضف أداة واعية بالرسم حين تتباطأ البناءات.** يضيف Nx وTurborepo اكتشاف المتأثر والتخزين المؤقت إلى مساحات عمل JavaScript؛ ويوفر Bazel، وBuck2، وPants بناءات محكمة مستقلة عن اللغة للمستودعات الكبيرة جدًا.
- **عامل الملفات الجذرية بعناية.** تؤثر ملفات القفل، وإعدادات المترجم المشتركة، وتعريفات CI في كل مشروع. توقع أن تطلق تغييراتها بناءات كاملة، وراجعها وفقًا لذلك.
- **أبقِ الرسم غير دوري.** أفشل CI عند الدورات، كما يفعل المثال. تجعل الدورة اكتشاف المتأثر بلا معنى وترتيب البناء غير معرّف.
- **أصدر باستقلال حين يلزم.** المشروعات المنشورة منفصلة لا يزال ممكنًا بناؤها مرة وترقيتها عبر البيئات؛ انظر [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/). والحزم المنشورة خارجيًا لا تزال تستطيع استخدام [الإصدار الدلالي](../الإصدار-الدلالي/) عبر أدوات مثل Changesets.
- **اجعل الملكية صريحة.** يوجّه ملف CODEOWNERS المراجعات ويجعل واضحًا من تسأل.
- **راقب حجم المستودع.** تبقي السحوبات المتفرقة، والاستنساخات الجزئية، ومراقبو نظام الملفات Git قابلًا للاستخدام مع نمو التاريخ.
- **استخدمه مع التطوير القائم على الجذع.** فروع الميزات طويلة العمر مكلفة خصوصًا حين يتشارك كل شيء تاريخًا واحدًا؛ و[التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/) و[التكامل المستمر](../التكامل-المستمر/) رفيقان طبيعيان.

## استخدامات معروفة

- تحتفظ Google بالغالبية العظمى من كودها المصدري في مستودع واحد، Piper، وصفه Potvin وLevenberg عام 2016، مع نظام البناء Blaze (المفتوح المصدر باسم Bazel).
- تبني Meta مستودعًا أحاديًا كبيرًا بـBuck2 ونظام التحكم بالمصدر Sapling لديها.
- نقلت Microsoft قاعدة كود Windows إلى مستودع Git واحد وبنت Virtual File System for Git (لاحقًا Scalar) لجعله عمليًا.
- تحتفظ مشروعات مفتوحة المصدر مثل Babel، وJest، وإطار Angular بحزم منشورة كثيرة في مستودع واحد.
- Nx، وTurborepo، وLerna، وRush، وBazel، وPants أدوات بُنيت خصيصًا لإدارة المستودعات الأحادية.

## أنماط ذات صلة

- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): نموذج التفريع الذي يبقي التاريخ المشترك الواحد سليمًا.
- [التكامل المستمر](../التكامل-المستمر/): يتحقق من كل تغيير مقابل كل ما يؤثر فيه، وهو ما يجعل المستودع الأحادي حسابه ممكنًا.
- [الإصدار الدلالي](../الإصدار-الدلالي/): بديل المستودعات المتعددة لإبلاغ التوافق بين المكتبات المصدرة منفصلة.
- [مبدأ التبعيات اللادورية](../مبدأ-التبعيات-اللادورية/): القاعدة التي يجب أن يطيعها رسم المشروعات.
- [ابنِ مرة، انشر مرات](../ابنِ-مرة-انشر-مرات/): كيف تحصل المشروعات القابلة للنشر باستقلال في مستودع واحد مع ذلك على آثارها الخاصة.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يجري لكل مشروع، تطلقه المجموعة المتأثرة.
- [قانون كونواي](../قانون-كونواي/): تميل بنية المستودع إلى عكس بنية التواصل، في الاتجاهين.
- [معمارية الخدمات المصغرة](../معمارية-الخدمات-المصغرة/): متعامدة مع قرار المستودع الأحادي؛ تستطيع الخدمات العيش في مستودع واحد أو كثيرة.

## المراجع وقراءات إضافية

- Rachel Potvin وJosh Levenberg، «Why Google Stores Billions of Lines of Code in a Single Repository»، *Communications of the ACM* 59(7)، 2016. <https://doi.org/10.1145/2854146>
- Titus Winters وTom Manshreck وHyrum Wright (محررون)، *Software Engineering at Google*، O'Reilly، 2020، خصوصًا الفصل 16، «Version Control and Branch Management»، والفصل 18، «Build Systems and Build Philosophy». <https://abseil.io/resources/swe-book>
- Ciera Jaspan ومساهمون، «Advantages and Disadvantages of a Monolithic Repository: A Case Study at Google»، ICSE Software Engineering in Practice، 2018.
- Dan Luu، «Advantages of monorepos»، 2015. <https://danluu.com/monorepo/>
- Paul Hammant، «Monorepos»، Trunk Based Development. <https://trunkbaseddevelopment.com/monorepos/>
- توثيق Bazel. <https://bazel.build/>
- توثيق Nx. <https://nx.dev/>
- توثيق npm، «workspaces». <https://docs.npmjs.com/cli/v10/using-npm/workspaces>
- TypeScript Handbook، «Project References». <https://www.typescriptlang.org/docs/handbook/project-references.html>
- ويكيبيديا، «Monorepo». <https://en.wikipedia.org/wiki/Monorepo>
