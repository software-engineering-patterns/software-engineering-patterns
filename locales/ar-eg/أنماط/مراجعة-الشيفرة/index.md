---
title: مراجعة الشيفرة
slug: مراجعة-الشيفرة
category: organizational
kind: pattern
summary: اجعل شخصًا غير الكاتب يفحص كل تغيير قبل دمجه، لإيجاد العيوب، وتبادل المعرفة، والحفاظ على تماسك قاعدة الكود.
aliases:
  - مراجعة الشيفرة
  - مراجعة الأقران
  - مراجعة الكود الحديثة
  - مراجعة طلبات السحب
  - Code Review
  - Peer Review
  - Modern Code Review
  - Pull Request Review
tags:
  - code-quality
  - collaboration
  - knowledge-sharing
  - version-control
related:
  - البرمجة-الثنائية
  - البرمجة-الجماعية
  - الملكية-الجماعية-للشيفرة
  - التكامل-المستمر
  - التطوير-القائم-على-الجذع
  - فرع-الميزة-طويل-العمر
  - جدال-سقيفة-الدراجات
  - سجل-القرارات-المعمارية
---
# مراجعة الشيفرة

## ملخص

مراجعة الشيفرة ممارسة جعل شخص أو أكثر غير الكاتب يقرأ تغييرًا ويعتمده، أو يطلب تحسينات، قبل أن يصبح جزءًا من قاعدة الكود المشتركة. بدأت فحصًا رسميًا قائمًا على الاجتماعات وهي الآن عادةً مراجعة خفيفة غير متزامنة مبنية على الأدوات لطلب سحب أو قائمة تغييرات. وهدفها المعلن إيجاد العيوب؛ وعمليًا، فوائدها الأكبر تبادل المعرفة، والاتساق، والتقاط مشكلات التصميم قبل أن تنتشر.

## أسماء أخرى

مراجعة الأقران (Peer Review)، ومراجعة الكود الحديثة (Modern Code Review، وهو المصطلح البحثي للمراجعة الخفيفة المبنية على الأدوات)، ومراجعة طلبات السحب (Pull Request Review)، وللشكل الرسمي، [فحص البرمجيات](https://en.wikipedia.org/wiki/Software_inspection) (Software Inspection) أو فحص Fagan.

## الغرض

وضع زوج ثانٍ من العيون على كل تغيير قبل دمجه، حتى تُلتقط العيوب، والكود غير الواضح، وانجراف التصميم مبكرًا وتُتشارك معرفة كل تغيير مع شخص آخر على الأقل.

## المشكلة

يدمج فريق مدفوعات من ثمانية أشخاص مباشرة في الفرع الرئيسي بعد اختبارهم الخاص. وخلال ستة أشهر، تعود ثلاث حوادث إلى تغييرات كان أي زميل سيتساءل عنها: مسار استرداد استخدم حساب الفاصلة العائمة للمال، وحلقة إعادة محاولة بلا حد، وترحيل قاعدة بيانات قفل جدولًا كبيرًا أثناء ساعات العمل. وفي الأثناء، انجرفت قاعدة الكود إلى ثلاثة أساليب مختلفة لمعالجة الأخطاء، وعميلي HTTP، ووحدة لا يفهمها إلا كاتبها. وحين ينتقل ذلك الكاتب إلى فريق آخر، لا يستطيع أحد تغيير منطق التسوية بثقة.

لم تتطلب أي من هذه المشكلات عبقرية لرصدها. بل تطلبت كلٌّ منها فقط أن ينظر شخص غير الكاتب إلى التغيير ويطرح سؤالًا قبل شحنه. ولم تعطهم عملية الفريق لحظة يحدث فيها ذلك، ولا مكانًا مشتركًا تُناقش فيه الاصطلاحات وتُفرض.

## السياق والقوى المؤثرة

- **الكتّاب عميان عن افتراضاتهم.** تقرأ ما قصدت كتابته، لا ما كتبته.
- **العيوب أرخص إصلاحًا مبكرًا.** خلل يُكتشف في المراجعة يكلف دقائق؛ والخلل نفسه في الإنتاج يكلف حادثة.
- **المراجعة تأخذ وقتًا وانتباهًا.** للمراجعين عملهم الخاص، وانتظار المراجعة يضيف إلى المهلة الزمنية.
- **التغييرات الكبيرة تهزم المراجعين.** ينخفض الانتباه بسرعة مع نمو الفرق، وتُعتمد التغييرات الضخمة دون قراءة.
- **المراجعة قد تصبح حراسة بوابات.** قد يمنع المراجعون بناءً على الذوق، وقد يشعر الكتّاب بأنهم يُحاكمون لا يُساعدون.
- **الأدوات والأتمتة تستطيع حمل جزء من العبء.** التنسيق، والتدقيق، وفحص الأنواع لا تحتاج عيونًا بشرية.

## الحل

قبل دمج تغيير، يراجعه شخص مؤهل واحد على الأقل غير الكاتب، ويُمنع الدمج حتى يعتمده. أبقِ التغييرات صغيرة، وأتمت كل ما هو آلي، وركّز المراجعة البشرية على الصحة، والتصميم، وقابلية القراءة، والاختبارات.

المشاركون:

- **الكاتب**: يُعد تغييرًا صغيرًا مكتفيًا ذاتيًا بوصف واضح لما يفعله ولماذا، ويراجعه بنفسه أولًا.
- **المراجع**: يقرأ التغيير، ويشغّله إن لزم، ويطرح الأسئلة، ويقترح التحسينات، ويعتمده حين يحسّن التغيير الصحة العامة لقاعدة الكود، حتى إن لم يكن مثاليًا.
- **مالكو الكود**: أشخاص أو فرق مسؤولة عن مجال، يجب أن يكونوا بين المراجعين للتغييرات فيه. ويرمّز ملف CODEOWNERS في GitHub وإضافات المالكين في Gerrit ذلك.
- **أداة المراجعة**: GitHub، أو GitLab، أو [Gerrit](https://en.wikipedia.org/wiki/Gerrit_(software))، أو أدوات على غرار Phabricator، أو ما يشبهها، تعرض الفرق، وتحمل النقاش، وتسجّل الاعتماد.
- **الأتمتة**: [التكامل المستمر](../التكامل-المستمر/)، والمدققات، والمنسّقات، وفاحصات الأنواع، و[التحليل الثابت للبرامج](https://en.wikipedia.org/wiki/Static_program_analysis) التي تعمل قبل المراجعة البشرية حتى لا ينفق المراجعون الانتباه على المسائل الآلية.

تنحدر الممارسة الحديثة من فحوص Michael Fagan في IBM في سبعينيات القرن العشرين، التي استخدمت اجتماعات رسمية، وأدوارًا محددة (المنسّق، والقارئ، والكاتب، والفاحصون)، وقوائم تحقق. ونجحت، لكنها كانت مكلفة. واحتفظت المراجعة الخفيفة المبنية على الأدوات بالفكرة الجوهرية (يقرأ شخص آخر التغيير) وأسقطت الاجتماع. ووجدت دراسة Alberto Bacchelli وChristian Bird عام 2013 في Microsoft أنه رغم أن المطورين يذكرون إيجاد العيوب دافعهم الرئيسي، فإن حصة كبيرة من تعليقات المراجعة تتعلق بدلًا من ذلك بتحسينات الكود، والفهم، ونقل المعرفة.

مراجعة الشيفرة غير متزامنة وتحدث بعد كتابة الكود. و[البرمجة الثنائية](../البرمجة-الثنائية/) و[البرمجة الجماعية](../البرمجة-الجماعية/) بديلان متزامنان يراجعان أثناء كتابة الكود. وتدمج فرق كثيرة بينها: التغييرات المبرمجة ثنائيًا تحصل على مراجعة أخف أو لا شيء، والتغييرات المنفردة تحصل على مراجعة كاملة.

## البنية

```mermaid
sequenceDiagram
    participant A as Author
    participant CI as CI checks
    participant R as Reviewer (code owner)
    participant M as Main branch
    A->>CI: push small change
    CI-->>A: lint, types, tests pass
    A->>R: request review with description
    R-->>A: questions and suggestions
    A->>CI: push fixes
    CI-->>R: checks pass again
    R-->>A: approve this revision
    A->>M: merge
```

يدفع الكاتب تغييرًا وتفحصه الأتمتة أولًا. ويقرؤه مراجع يملك الكود المتأثر ويعلّق. ويرد الكاتب بإصلاحات، تعيد تشغيل الفحوص. وينطبق الاعتماد على مراجعة (revision) محددة؛ فإن دفع الكاتب مجددًا بعد الاعتماد، تشترط فرق كثيرة نظرة جديدة. وعندئذ فقط يصل التغيير إلى الفرع الرئيسي.

## مثال

تعيش معظم سياسة المراجعة في إعدادات منصة الاستضافة، لكن القواعد تستحق الفهم بدقة، وتضيف فرق كثيرة فحصًا مخصصًا للقواعد التي تفتقدها المنصة. ويقيّم كود TypeScript أدناه طلب سحب مقابل سياسة مراجعة: مالكو كود مطلوبون حسب المسار (مع «آخر قاعدة مطابقة تفوز»، وهي الأسبقية نفسها التي يستخدمها GitHub لـCODEOWNERS)، وحد أدنى لعدد الاعتمادات، ولا اعتماد ذاتي، واعتمادات تُبطلها الإيداعات الجديدة، وتحذير حجم يدفع الكتّاب نحو تغييرات أصغر.

```typescript
interface OwnershipRule {
  pattern: string;          // path prefix, for example "services/payments/"
  owners: readonly string[];
}

interface Review {
  reviewer: string;
  state: "approved" | "changes_requested" | "commented";
  commitSha: string;        // revision the reviewer saw
  teams: readonly string[];
}

interface PullRequest {
  author: string;
  headSha: string;
  changedFiles: readonly { path: string; additions: number; deletions: number }[];
  reviews: readonly Review[];
}

interface ReviewPolicy {
  minApprovals: number;
  dismissStaleApprovals: boolean;
  maxChangedLinesBeforeWarning: number;
}

interface PolicyResult {
  mergeable: boolean;
  missingOwners: string[];
  blockingReviewers: string[];
  validApprovals: string[];
  warnings: string[];
}

function ownersFor(path: string, rules: readonly OwnershipRule[]): readonly string[] {
  let owners: readonly string[] = [];
  for (const rule of rules) if (path.startsWith(rule.pattern)) owners = rule.owners; // last match wins
  return owners;
}

export function evaluate(pr: PullRequest, rules: readonly OwnershipRule[], policy: ReviewPolicy): PolicyResult {
  const latestByReviewer = new Map<string, Review>();
  for (const review of pr.reviews) {
    if (review.reviewer === pr.author) continue; // authors cannot approve their own change
    if (review.state !== "commented") latestByReviewer.set(review.reviewer, review);
  }

  const approvals = [...latestByReviewer.values()].filter(
    (r) => r.state === "approved" && (!policy.dismissStaleApprovals || r.commitSha === pr.headSha),
  );
  const blocking = [...latestByReviewer.values()].filter((r) => r.state === "changes_requested");

  const requiredOwners = new Set(pr.changedFiles.flatMap((f) => ownersFor(f.path, rules)));
  const satisfied = (owner: string) =>
    approvals.some((r) => r.reviewer === owner || r.teams.includes(owner));
  const missingOwners = [...requiredOwners].filter((o) => !satisfied(o));

  const warnings: string[] = [];
  const changedLines = pr.changedFiles.reduce((sum, f) => sum + f.additions + f.deletions, 0);
  if (changedLines > policy.maxChangedLinesBeforeWarning) {
    warnings.push(`${changedLines} changed lines; consider splitting so reviewers can read it carefully`);
  }
  const stale = [...latestByReviewer.values()].filter((r) => r.state === "approved" && r.commitSha !== pr.headSha);
  if (policy.dismissStaleApprovals && stale.length > 0) {
    warnings.push(`approvals from ${stale.map((r) => r.reviewer).join(", ")} predate the latest commit`);
  }

  return {
    mergeable: approvals.length >= policy.minApprovals && missingOwners.length === 0 && blocking.length === 0,
    missingOwners,
    blockingReviewers: blocking.map((r) => r.reviewer),
    validApprovals: approvals.map((r) => r.reviewer),
    warnings,
  };
}
```

طلب سحب في فريق المدفوعات، مشغّلًا فحص حالة مطلوبًا:

```typescript
const rules: OwnershipRule[] = [
  { pattern: "", owners: ["@acme/backend"] },
  { pattern: "services/payments/", owners: ["@acme/payments"] },
  { pattern: "db/migrations/", owners: ["@acme/payments", "@acme/dba"] },
];

const pr: PullRequest = {
  author: "lucia",
  headSha: "c3f9e1a",
  changedFiles: [
    { path: "services/payments/refunds.ts", additions: 84, deletions: 12 },
    { path: "services/payments/refunds.test.ts", additions: 120, deletions: 0 },
    { path: "db/migrations/0042_add_refund_reason.sql", additions: 6, deletions: 0 },
  ],
  reviews: [
    { reviewer: "lucia", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments"] },
    { reviewer: "dev", state: "approved", commitSha: "a71b0d2", teams: ["@acme/payments"] },
    { reviewer: "noor", state: "approved", commitSha: "c3f9e1a", teams: ["@acme/payments", "@acme/backend"] },
  ],
};

const result = evaluate(pr, rules, { minApprovals: 2, dismissStaleApprovals: true, maxChangedLinesBeforeWarning: 400 });
console.log(result);
// {
//   mergeable: false,
//   missingOwners: ["@acme/dba"],
//   blockingReviewers: [],
//   validApprovals: ["noor"],
//   warnings: ["approvals from dev predate the latest commit"]
// }
```

يُتجاهل اعتماد Lucia الذاتي. واعتمد Dev مراجعة سابقة، فبعد أن دفعت Lucia مجددًا لم يعد ذلك الاعتماد محتسبًا. ويستوفي اعتماد Noor مالكي المدفوعات، لكن الترحيل يحتاج أيضًا مراجع قاعدة بيانات. فالترحيل نفسه الذي قفل جدولًا في قصة المشكلة لا يستطيع الآن الدمج دون الشخص الأرجح لالتقاطه. ولاحظ أن 222 سطرًا متغيرًا تحت عتبة التحذير؛ فإبقاء التغييرات بهذا الصغر هو ما يجعل المراجعة الدقيقة ممكنة.

## متى تستخدمه

- يعمل أكثر من شخص على قاعدة الكود، ولا أحد يبرمج ثنائيًا أو جماعيًا على كل تغيير.
- تمس التغييرات مجالات عالية المخاطر: المال، أو الأمان، أو ترحيلات البيانات، أو التزامن، أو الواجهات البرمجية العامة.
- تريد أن تعيش معرفة كل تغيير في رأسين على الأقل، وأن تُناقش الاصطلاحات في سياقها.
- تتطلب الأنظمة أو العقود دليلًا على أن التغييرات رُوجعت، مثل ضوابط فصل المهام.
- مشاريع المصدر المفتوح أو [المصدر الداخلي](../المصدر-الداخلي/) حيث يقترح مساهمون من خارج الفريق المالك تغييرات.

## متى لا تستخدمه

- كُتب التغيير في زوج أو مجموعة. فقد راجعه بالفعل شخص آخر على الأقل في الوقت الحقيقي؛ والمراجعة غير المتزامنة الإضافية تضيف في الغالب تأخيرًا. وتجعل فرق كثيرة هذا استثناءً صريحًا.
- بديلًا عن الأتمتة. إن قضى المراجعون وقتهم في التنسيق، أو ترتيب الاستيرادات، أو أخطاء الأنواع، فأضف أدوات بدلًا من ذلك.
- النقاشَ الرئيسي للتصميم. اقتراح معمارية في طلب سحب من 2,000 سطر يهدر وقت الكاتب والمراجع؛ اتفقوا على المقاربة أولًا بمخطط تصميم، أو [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/)، أو [عملية طلب التعليقات](../عملية-طلب-التعليقات/).
- للتغييرات التافهة منخفضة المخاطر في فريق عالي الثقة يمارس «ship, show, ask» (اشحن، اعرض، اسأل): بعض التغييرات يمكن دمجها وعرضها بعد ذلك، أو دمجها دون مراجعة على الإطلاق.
- حين يُقاس وقت استجابة المراجعة بالأيام ولن يصلح أحد ذلك. فبوابة المراجعة البطيئة تدفع الفرق نحو دفعات كبيرة وعادات [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/) التي تكلف أكثر مما توفره المراجعة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تلتقط العيوب، والأنماط الخطرة، والكود غير الواضح قبل الدمج | تضيف وقت انتظار إلى كل تغيير |
| تنشر معرفة كل تغيير إلى شخص آخر على الأقل | التغييرات الكبيرة تحصل على مراجعة سطحية وثقة زائفة |
| تبقي الاصطلاحات والتصميم متسقة عبر قاعدة الكود | قد تتحول إلى حراسة بوابات، أو تدقيق في التوافه، أو [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/) |
| تنشئ سجلًا قابلًا للتدقيق لمن راجع ماذا | يتركز عبء المراجعة على بضعة أشخاص كبار |
| توجّه المطورين الأقل خبرة في السياق | تجد مشكلات التصميم متأخرة، بعد كتابة الكود |

التوتر المحوري بين الشمول والتدفق. كل مراجعة طابور، وكلما طال الطابور، كبرت الدفعات التي ينشئها الكتّاب لتوزيع كلفة الانتظار، وهو ما يجعل كل مراجعة أضحل. وتحل ممارسات Google المنشورة هذا بطلب أن يستجيب المراجعون في غضون يوم عمل واحد على الأكثر وأن يعتمدوا التغييرات التي تحسّن الصحة العامة للكود حتى إن لم تكن مثالية، وتصف دراسة الحالة لـSadowski وزملائه عام 2018 مراجعات لتغييرات صغيرة في معظمها تُنجز في غضون ساعات. أبقِ التغييرات صغيرة، وراجع بسرعة، وأتمت الأجزاء الآلية، وانقل نقاش التصميم أبكر، فتصبح المراجعة حلقة تغذية راجعة سريعة لا بوابة.

## ملاحظات التنفيذ

- **أبقِ التغييرات صغيرة.** بضع مئات من الأسطر المتغيرة سقف عملي شائع. افصل إعادات الهيكلة عن تغييرات السلوك، وكدّس التغييرات المعتمدة بعضها على بعض.
- **اكتب وصفًا.** قل ما تغيّر، ولماذا، وكيف اختُبر. اربط التذكرة أو سجل القرار. فالمراجعون يقرؤون الوصف أولًا.
- **أتمت أولًا.** تعمل المنسّقات، والمدققات، وفحوص الأنواع، والاختبارات قبل المراجعة. لا تطلب من البشر فعل ما تفعله الآلة أفضل.
- **ضع توقعًا لوقت الاستجابة.** ابدأ المراجعات في غضون ساعات، لا أيام. وعامل طلبات المراجعة أولوية أعلى من بدء عمل جديد.
- **افصل ما يجب إصلاحه عن الاقتراحات.** ابدأ التعليقات الاختيارية بـ«nit:» أو «optional:» حتى يعرف الكاتب ما يمنع الدمج.
- **كن لطيفًا ومحددًا.** علّق على الكود، لا على الشخص. اشرح لماذا، واقترح بديلًا حيث تستطيع.
- **وزّع العبء.** بدّل المراجعين واستخدم مالكي كود على مستوى الفريق حتى لا تعتمد المراجعة على شخص كبير واحد، وهو ما يبني أيضًا [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/).
- **قرر بشأن الاعتمادات القديمة.** اشتراط إعادة الاعتماد بعد إيداعات جديدة أكثر أمانًا؛ والسماح بإصلاحات متابعة صغيرة دونه أسرع. اختر صراحة.
- **راجع الاختبارات بجدية مراجعة الكود.** الاختبارات المفقودة أو الضعيفة أشيع شيء يستحق المنع.

## استخدامات معروفة

- عملية الفحص لـMichael Fagan في IBM، المنشورة عام 1976، هي أصل مراجعة الكود المنهجية.
- تشترط Google مراجعة كل تغيير تقريبًا في مستودعها الرئيسي وتنشر أدلة المراجعين والكتّاب لديها باسم «Google Engineering Practices».
- تُراجع نواة Linux الرقع على القوائم البريدية، حيث يقبل المسؤولون عن كل نظام فرعي التغييرات أو يرفضونها. وعبارة Eric Raymond «given enough eyeballs, all bugs are shallow» (مع عيون كافية، كل الأخطاء ضحلة)، المعروفة بـ[قانون Linus](https://en.wikipedia.org/wiki/Linus%27s_law)، هي حجة المصدر المفتوح للمراجعة الواسعة.
- طلبات السحب في GitHub مع المراجعات المطلوبة وCODEOWNERS، وطلبات الدمج في GitLab مع قواعد الاعتماد، والتصويت لكل مراجعة في Gerrit هي أشيع التنفيذات المبنية على الأدوات.

## أنماط ذات صلة

- [البرمجة الثنائية](../البرمجة-الثنائية/): مراجعة متزامنة أثناء الكتابة؛ وكثيرًا ما تحتاج التغييرات المبرمجة ثنائيًا مراجعة لاحقة قليلة أو لا شيء.
- [البرمجة الجماعية](../البرمجة-الجماعية/): مراجعة متزامنة للفريق كله تزيل طابور المراجعة.
- [الملكية الجماعية للشيفرة](../الملكية-الجماعية-للشيفرة/): تنشر المراجعة المعرفة التي تجعل الملكية المشتركة تعمل، ويتجنب مالكو الكود على مستوى الفريق حراس البوابات المنفردين.
- [التكامل المستمر](../التكامل-المستمر/): تعمل الفحوص المؤتمتة قبل المراجعة البشرية وتبقي عمليات الدمج صغيرة.
- [التطوير القائم على الجذع](../التطوير-القائم-على-الجذع/): يقترن بالمراجعات الصغيرة السريعة؛ والمراجعات البطيئة تدفع الفرق بعيدًا عنه.
- [فرع الميزة طويل العمر](../فرع-الميزة-طويل-العمر/): النمط المضاد الذي تشجعه المراجعة البطيئة الثقيلة.
- [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/): نمط فشل المراجعة بإنفاق الانتباه على نقاط تافهة.
- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): ينقل قرارات التصميم من طلبات السحب إلى سجل متين قابل للمراجعة.

## المراجع وقراءات إضافية

- Michael E. Fagan، «Design and code inspections to reduce errors in program development»، *IBM Systems Journal*، المجلد 15، العدد 3، 1976. <https://doi.org/10.1147/sj.153.0182>
- Alberto Bacchelli وChristian Bird، «Expectations, Outcomes, and Challenges of Modern Code Review»، *Proceedings of the 35th International Conference on Software Engineering (ICSE)*، IEEE، 2013. <https://doi.org/10.1109/ICSE.2013.6606617>
- Caitlin Sadowski وEmma Söderberg وLuke Church وMichal Sipko وAlberto Bacchelli، «Modern Code Review: A Case Study at Google»، *Proceedings of the 40th International Conference on Software Engineering: Software Engineering in Practice (ICSE-SEIP)*، ACM، 2018. <https://doi.org/10.1145/3183519.3183525>
- Google، «Google Engineering Practices Documentation: Code Review». <https://google.github.io/eng-practices/review/>
- Jason Cohen، *Best Kept Secrets of Peer Code Review*، SmartBear Software، 2006.
- Rouan Wilsenach، «Ship / Show / Ask»، martinfowler.com، 2021. <https://martinfowler.com/articles/ship-show-ask.html>
- GitHub Docs، «About code owners». <https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/about-code-owners>
- Eric S. Raymond، *The Cathedral and the Bazaar*، O'Reilly Media، 1999.
- Wikipedia، «Code review». <https://en.wikipedia.org/wiki/Code_review>
