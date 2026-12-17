---
title: تعريف الإنجاز
slug: تعريف-الإنجاز
category: organizational
kind: pattern
summary: اتفقوا على قائمة تحقق واحدة صريحة ومشتركة لمعايير الجودة يجب أن يستوفيها كل عمل قبل أن يجوز لأحد وصفه بأنه منجز.
aliases:
  - تعريف الإنجاز
  - معايير الإنجاز
  - Definition of Done
  - DoD
  - Done Criteria
tags:
  - agile
  - scrum
  - quality
  - process
related:
  - قصة-المستخدم
  - خط-أنابيب-النشر
  - التكامل-المستمر
  - مراجعة-الشيفرة
  - التطوير-الموجه-بالسلوك
  - تحديد-الوقت
  - حد-العمل-الجاري
  - اختبار-الدخان
---
# تعريف الإنجاز

## ملخص

تعريف الإنجاز (DoD) قائمة قصيرة صريحة من معايير الجودة يطبقها الفريق على كل بند عمل قبل أن يُحتسب مكتملًا: مثلًا، رُوجع الكود، ونجحت الاختبارات، وحُدّث التوثيق، ونُشر إلى بيئة التجهيز. ويتشاركه كل من يعمل على المنتج ولا يتغير من قصة إلى أخرى. وغرضه أن يجعل «منجز» يعني الشيء نفسه للجميع، حتى يكون العمل المنجز قابلًا للإصدار حقًا ولا يتبعه عمل خفي.

## أسماء أخرى

DoD، ومعايير الإنجاز (done criteria). وفي [Scrum](https://en.wikipedia.org/wiki/Scrum_(project_management))، تعريف الإنجاز رسميًا هو الالتزام المرتبط بالزيادة (Increment).

## الغرض

جعل عتبة الجودة للعمل المنجز صريحة، ومشتركة، ومتسقة، حتى تكون تقارير التقدم صادقة، والزيادات قابلة للإصدار، ولا يتراكم العمل غير المنجز بصمت [دينًا تقنيًا](https://en.wikipedia.org/wiki/Technical_debt).

## المشكلة

في نهاية دورة، يبلّغ فريق يبني لوحة معلومات مدفوعات عن ثماني قصص منجزة. ويحاول مالك المنتج إصدار ثلاث منها فيكتشف أن واحدة بلا اختبارات لمسارات أخطائها، وواحدة لم تُنشر قط أبعد من حاسوب مطور، وواحدة غيّرت الواجهة البرمجية العامة دون تحديث التوثيق المرجعي الذي يعتمد عليه مدمجو الشركاء. ويُفاجأ المطورون: «منجز» عندهم كان يعني «الكود يعمل على فرعي وطلب السحب دُمج».

لم يكذب أحد. كان لكل شخص تعريف خاص معقول للإنجاز. فكّر المطور في الكود، والمختبِر في تغطية الاختبارات، ومالك المنتج في شيء يستطيع العملاء استخدامه. والفجوة بين تلك التعريفات عمل حقيقي (الاختبار، والتوثيق، والنشر، والمراجعة الأمنية) لم يخطط له أحد ولا يراه أحد حتى يوم الإصدار. ويتراكم دورة بعد دورة «عملًا غير منجز»، ويصبح الإصدار مشروع تثبيت بحجم مجهول.

## السياق والقوى المؤثرة

- **«منجز» غامض.** تفكر الأدوار المختلفة طبيعيًا في نقاط نهاية مختلفة.
- **العمل الخفي يشوّه التخطيط.** إن كانت السرعة تحتسب بنودًا ما زالت تحتاج اختبارًا ونشرًا، فالتوقعات خيال.
- **ضغط الجودة يبلغ ذروته في نهاية الصندوق الزمني.** دون عتبة صريحة، يكون الاختبار والتوثيق أول ما يُقطع.
- **قوائم التحقق قد تصبح بيروقراطية.** قائمة من ثلاثين بندًا لا يقرؤها أحد أسوأ من خمسة يحترمها الجميع.
- **القدرات تنمو مع الوقت.** الفريق الذي لا يستطيع بعد النشر تلقائيًا لا يستطيع اليوم تضمين «نُشر إلى الإنتاج»، لكن ينبغي أن يطمح إليه.
- **فرق كثيرة، ومنتج واحد.** حين تساهم عدة فرق في إصدار واحد، يجب أن تكون تعريفاتها متوافقة وإلا فشل التكامل.

## الحل

اكتبوا، كفريق، المعايير التي يجب أن تستوفيها كل زيادة، واجعلوا القائمة مرئية، وطبقوها على كل بند دون استثناء. والعمل الذي لا يستوفي تعريف الإنجاز ليس منجزًا: لا يُعرض، ولا يُحتسب، ولا يُصدر. وبموجب Scrum Guide لعام 2020، لا يمكن إصدار بند لا يستوفي تعريف الإنجاز أو عرضه في مراجعة الدورة، ويعود إلى قائمة مهام المنتج للنظر فيه مستقبلًا.

المشاركون:

- **تعريف الإنجاز**: قائمة قصيرة محددة من المعايير، يُفضّل أن تكون قابلة للفحص، تنطبق على كل بنود العمل. وتغطي المدخلات المعتادة مراجعة الكود، والاختبارات المؤتمتة، والتحليل الثابت، والتوثيق، والفحوص الأمنية، والنشر إلى بيئة معينة.
- **الفريق**: يملك التعريف ويصونه، ويلزم نفسه به. وحين يكون للمؤسسة تعريف إنجاز قياسي، يعامله Scrum Guide على أنه الحد الأدنى الذي يجب أن تتبعه الفرق.
- **معايير القبول**: شروط لكل بند تصف *ما* يجب أن تفعله [قصة مستخدم](../قصة-المستخدم/) محددة. ويصف تعريف الإنجاز *عتبة الجودة* التي تنطبق على كل بند. ويكون البند منجزًا حين يستوفي الاثنين.
- **الأتمتة**: فحوص [خط أنابيب النشر](../خط-أنابيب-النشر/) و[التكامل المستمر](../التكامل-المستمر/) التي تفرض أكبر عدد ممكن من المعايير آليًا.
- **الاجتماع الاسترجاعي**: اللحظة المنتظمة التي يقوّي فيها الفريق التعريف مع نمو قدراته.

### كيف يختلف عن جيرانه

معايير القبول وسيناريوهات [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/) خاصة بكل قصة؛ وتعريف الإنجاز عام. وبوابات الجودة في خط أنابيب النشر هي *الفرض* المؤتمت لأجزاء من تعريف الإنجاز، لكن التعريف يغطي أيضًا أشياء لا يفحصها خط أنابيب، مثل مراجعة مالك المنتج أو دليل تشغيل محدّث. و[مراجعة الشيفرة](../مراجعة-الشيفرة/) عادةً بند واحد في القائمة. وتحتفظ بعض الفرق أيضًا بـ«تعريف الجاهزية» الذي يصف متى يكون البند واضحًا بما يكفي للبدء؛ وهو يحكم الدخول إلى العمل، بينما يحكم تعريف الإنجاز الخروج منه.

## البنية

```mermaid
flowchart LR
    S[Story with acceptance criteria] --> W[Work]
    W --> A{Acceptance criteria met?}
    A -- no --> W
    A -- yes --> D{Definition of Done met?}
    D -- no --> W
    D -- yes --> I[Part of the releasable increment]
    DoD[Shared Definition of Done] -. applies to every item .-> D
    CI[Pipeline checks] -. automate part of .-> D
```

تحمل كل قصة معايير قبولها الخاصة، لكنها تمر عبر بوابة تعريف الإنجاز نفسها. وتستوفي فحوص خط الأنابيب المؤتمتة معظم المعايير؛ ويبقى القليل منها أحكامًا بشرية. ولا تنضم إلى الزيادة إلا البنود التي تجتاز البوابتين. وتعود أسهم التغذية الراجعة إلى العمل، ولا تتقدم أبدًا إلى «منجز مع استثناءات».

## مثال

طريقة عملية لإبقاء تعريف الإنجاز صادقًا هي ترميزه بيانات وتقييم أكبر قدر ممكن منه في خط الأنابيب. ويعبّر كود TypeScript هذا عن تعريف فريق المدفوعات قائمةً من المعايير المسماة، بعضها مؤتمت وبعضها يتطلب موافقة بشرية مسجلة.

```typescript
interface ChangeEvidence {
  itemId: string;
  approvals: { reviewer: string; author: boolean }[];
  testResults: { passed: number; failed: number; skipped: number };
  lineCoveragePercent: number;
  changedFiles: string[];
  openApiChanged: boolean;
  docsUpdated: boolean;
  staticAnalysisErrors: number;
  highSeverityVulnerabilities: number;
  stagingDeploy?: { version: string; smokeTestsPassed: boolean };
  signOffs: Partial<Record<"product-owner" | "security", string>>; // role -> who signed
}

type Check = { kind: "automated"; test: (e: ChangeEvidence) => boolean } | { kind: "sign-off"; role: keyof ChangeEvidence["signOffs"] };

interface Criterion {
  id: string;
  description: string;
  check: Check;
  appliesTo?: (e: ChangeEvidence) => boolean; // default: every item
}

export const paymentsDefinitionOfDone: readonly Criterion[] = [
  {
    id: "peer-reviewed",
    description: "Reviewed and approved by at least one engineer other than the author",
    check: { kind: "automated", test: (e) => e.approvals.some((a) => !a.author) },
  },
  {
    id: "tests-green",
    description: "All automated tests pass, none skipped without a linked ticket",
    check: { kind: "automated", test: (e) => e.testResults.failed === 0 && e.testResults.skipped === 0 },
  },
  {
    id: "coverage",
    description: "Line coverage of changed modules is at least 80%",
    check: { kind: "automated", test: (e) => e.lineCoveragePercent >= 80 },
  },
  {
    id: "static-analysis",
    description: "No static analysis errors and no high-severity dependency vulnerabilities",
    check: { kind: "automated", test: (e) => e.staticAnalysisErrors === 0 && e.highSeverityVulnerabilities === 0 },
  },
  {
    id: "api-docs",
    description: "Public API reference updated when the OpenAPI contract changes",
    check: { kind: "automated", test: (e) => e.docsUpdated },
    appliesTo: (e) => e.openApiChanged,
  },
  {
    id: "on-staging",
    description: "Deployed to staging and smoke tests pass",
    check: { kind: "automated", test: (e) => e.stagingDeploy?.smokeTestsPassed === true },
  },
  {
    id: "security-review",
    description: "Security sign-off for changes touching card data handling",
    check: { kind: "sign-off", role: "security" },
    appliesTo: (e) => e.changedFiles.some((f) => f.startsWith("src/card-vault/")),
  },
  {
    id: "po-accepted",
    description: "Product owner has accepted the item against its acceptance criteria",
    check: { kind: "sign-off", role: "product-owner" },
  },
];

export interface DoneReport {
  itemId: string;
  done: boolean;
  unmet: { id: string; description: string }[];
}

export function evaluateDone(e: ChangeEvidence, dod: readonly Criterion[]): DoneReport {
  const unmet = dod
    .filter((c) => c.appliesTo?.(e) ?? true)
    .filter((c) => (c.check.kind === "automated" ? !c.check.test(e) : !e.signOffs[c.check.role]))
    .map(({ id, description }) => ({ id, description }));
  return { itemId: e.itemId, done: unmet.length === 0, unmet };
}
```

يستدعي خط الأنابيب `evaluateDone` قبل أن يجوز نقل بند إلى «Done» على اللوحة، وينشر النتيجة على طلب السحب.

```typescript
const evidence: ChangeEvidence = {
  itemId: "PAY-482",
  approvals: [{ reviewer: "mira", author: false }],
  testResults: { passed: 412, failed: 0, skipped: 0 },
  lineCoveragePercent: 86.4,
  changedFiles: ["src/refunds/partial-refund.ts", "openapi/payments.yaml"],
  openApiChanged: true,
  docsUpdated: false,
  staticAnalysisErrors: 0,
  highSeverityVulnerabilities: 0,
  stagingDeploy: { version: "2026.12.11-3", smokeTestsPassed: true },
  signOffs: { "product-owner": "dana" },
};

const report = evaluateDone(evidence, paymentsDefinitionOfDone);
if (!report.done) {
  console.log(`${report.itemId} is not done:`);
  for (const u of report.unmet) console.log(`  - ${u.id}: ${u.description}`);
  process.exitCode = 1;
}
// PAY-482 is not done:
//   - api-docs: Public API reference updated when the OpenAPI contract changes
```

ميزة الاسترداد الجزئي تعمل، وقبلها مالك المنتج، وتعمل على بيئة التجهيز. ومع ذلك ليست منجزة، لأن المدمجين سيرون تغييرًا غير موثق. وهذه بالضبط الفجوة التي فاجأت فريق المدفوعات من قبل. ولا ينطبق المعيار الأمني، لأنه لم يتغير أي ملف في خزنة البطاقات. وحفظ التعريف في التحكم بالإصدارات يعطي الفريق أيضًا تاريخًا لكيفية نمو عتبة الجودة لديه.

## متى تستخدمه

- أي فريق يسلّم البرمجيات تدريجيًا، حيث يجب أن يعني «مكتمل» «قابل للإصدار» دون عمل خفي إضافي.
- تساهم عدة أدوار (مطورون، ومختبِرون، ومصممون، وعمليات) في كل بند وقد يفترض كلٌّ منهم نقطة نهاية مختلفة.
- تساهم عدة فرق في منتج واحد ويجب أن تتكامل زياداتها بنظافة؛ فتحتاج تعريفًا مشتركًا أو متوافقًا.
- تُستخدم أرقام السرعة أو الإنتاجية للتنبؤ، ويجب ألا تحتسب إلا العمل المنجز حقًا.
- تحولت الإصدارات إلى مراحل تثبيت، وهي علامة على أن العمل غير المنجز يتراكم.

## متى لا تستخدمه

- بديلًا عن معايير القبول لكل بند. فتعريف الإنجاز لا يقول شيئًا عما ينبغي أن تفعله ميزة بعينها.
- للعمل الذي يُتخلص منه مثل [الاستكشاف السريع](../الاستكشاف-السريع/)، الذي مخرجه معرفة لا زيادة قابلة للإصدار؛ أعطه معايير خروج خفيفة خاصة به.
- قائمةَ تحقق امتثال طويلة مفروضة من خارج الفريق ولا تُراجع أبدًا. فالتعريف الذي لا يملكه أحد يُؤشّر عليه، ولا يُحترم.
- حين يجمع طموحات لا يستطيع الفريق استيفاءها بعد («نُشر إلى الإنتاج» دون وصول إلى الإنتاج). فيفشل كل بند حينئذ، ويُتجاهل التعريف. ابدأ بما يمكن تحقيقه وارفع العتبة عمدًا.
- بوابةً تُضاف فقط في نهاية الإصدار. فقيمته تأتي من تطبيقه على كل بند حين ينتهي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| معنى مشترك صريح لـ«منجز» عبر الأدوار | يتطلب جهدًا للاتفاق عليه وإبقائه حديثًا |
| تعكس تقارير التقدم والتوقعات عملًا قابلًا للإصدار | تستغرق البنود أطول لإنهائها، في البداية على الأقل، لأن العمل الخفي صار مرئيًا |
| يمنع العمل غير المنجز من التراكم في أزمات الإصدار | قد يصبح طقس تأشير إن كانت المعايير غامضة أو غير مفروضة |
| تبقى الجودة ثابتة حتى تحت ضغط الصندوق الزمني | قد يكون التعريف الموحد للجميع ثقيلًا على التغييرات التافهة |
| يشجع على أتمتة الفحوص المتكررة | قد تتصادم التعريفات على مستوى المؤسسة مع سياق الفريق |

التوتر المحوري بين الصرامة والعملية. يجعل التعريف القوي كل زيادة جديرة بالثقة، لكن كل معيار يكلف وقتًا في كل بند، والقائمة المفرطة في الطموح تنهار إلى استثناءات. والتعريف الضعيف سهل الاستيفاء ويترك العمل الخفي في مكانه. والمخرج معاملة التعريف اتفاقًا حيًا: ابدأ بمعايير يستطيع الفريق استيفاءها بصدق في كل بند، وأتمتها حتى تكلف قليلًا، وأضف معيارًا أقوى واحدًا في كل مرة في الاجتماعات الاسترجاعية مع نمو القدرات. وبتطبيقه هكذا، يمدد إيقاع [تحديد الوقت](../تحديد-الوقت/) النطاق أو يقلصه، لا العتبة أبدًا.

## ملاحظات التنفيذ

- **أبقه قصيرًا وقابلًا للاختبار.** خمسة إلى عشرة معايير محددة تتفوق على صفحة من الطموحات. «كُتبت الاختبارات» غامض؛ و«نجحت كل الاختبارات، ولم يُتخطَّ أي منها» قابل للفحص.
- **أتمت ما تستطيع.** دع خط الأنابيب يفرض الاختبارات، والتحليل، وعتبات التغطية، والنشر؛ واحتفظ بالموافقات البشرية للأحكام الحقيقية.
- **اجعله مرئيًا.** ضعه على اللوحة، وفي المستودع، وفي قالب طلب السحب.
- **استخدم المعايير الشرطية باعتدال.** قواعد مثل «مراجعة أمنية حين يتغير كود التعامل مع البطاقات» مفيدة، لكن كثرة الشروط تجعل التفكير في التعريف صعبًا.
- **لا تعلّم أبدًا شيئًا منجزًا جزئيًا.** البند الذي يفشل في التعريف يعود إلى العمل أو إلى قائمة المهام؛ لا تحتسبه مع حاشية.
- **راجعه في الاجتماعات الاسترجاعية.** رفع العتبة، مثلًا من «نُشر إلى التجهيز» إلى «نُشر إلى الإنتاج خلف علم»، علامة على فريق ينضج.
- **وفّق عبر الفرق.** حين تتشارك عدة فرق منتجًا، اتفقوا على تعريف مشترك واحد، ودعوا الفرق تضيف معايير محلية أشد فوقه.
- **اقرنه بحدود التدفق.** مع [حد العمل الجاري](../حد-العمل-الجاري/)، لا تحرر خانة إلا البنود التي تستوفي التعريف، وهو ما يمنع العمل «شبه المنجز» من الاختباء خارج الحد.

## أنماط ذات صلة

- [قصة المستخدم](../قصة-المستخدم/): تحمل معايير القبول الخاصة بالبند التي تقف بجانب تعريف الإنجاز.
- [خط أنابيب النشر](../خط-أنابيب-النشر/): يؤتمت جزءًا كبيرًا من التعريف ويفرضه.
- [التكامل المستمر](../التكامل-المستمر/): يجعل «مدمج ومختبر» معيارًا يُفحص عند كل إيداع.
- [مراجعة الشيفرة](../مراجعة-الشيفرة/): بند شبه عام في القائمة.
- [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/): يعبّر عن معايير القبول سيناريوهاتٍ قابلة للتنفيذ.
- [اختبار الدخان](../اختبار-الدخان/): معيار شائع لـ«منشور ويعمل» في بيئة.
- [تحديد الوقت](../تحديد-الوقت/): يثبّت الوقت ويغيّر النطاق، مع تعريف الإنجاز الذي يبقي الجودة ثابتة.
- [حد العمل الجاري](../حد-العمل-الجاري/): يستخدم التعريف لتقرير متى يغادر البند النظام.

## المراجع وقراءات إضافية

- Ken Schwaber وJeff Sutherland، *The Scrum Guide*، 2020. يعرّف تعريف الإنجاز بأنه الالتزام الخاص بالزيادة. <https://scrumguides.org/scrum-guide.html>
- Mike Cohn، *Succeeding with Agile: Software Development Using Scrum*، Addison-Wesley، 2009.
- Ken Schwaber، *Agile Project Management with Scrum*، Microsoft Press، 2004.
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010.
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018.
- Agile Alliance، «Definition of Done»، Agile Glossary. <https://agilealliance.org/glossary/definition-of-done/>
- Martin Fowler، «TechnicalDebt»، martinfowler.com. <https://martinfowler.com/bliki/TechnicalDebt.html>
- Wikipedia، «Scrum (project management)». <https://en.wikipedia.org/wiki/Scrum_(project_management)>
