---
title: تجربة المنتج ذاتيًا
slug: تجربة-المنتج-ذاتيًا
category: organizational
kind: pattern
summary: يستخدم بانو المنتج المنتجَ بأنفسهم، في عمل حقيقي وقبل العملاء، فيشعرون بعيوبه واحتكاكه أولًا.
aliases:
  - تجربة المنتج ذاتيًا
  - أكل طعام كلبك
  - شرب شمبانياك
  - الاستضافة الذاتية
  - Dogfooding
  - Eating your own dog food
  - Drinking your own champagne
  - Self-hosting
tags:
  - feedback
  - product-quality
  - release-management
  - engineering-culture
related:
  - إصدار-الكناري
  - مفتاح-الميزة
  - الإطلاق-المظلم
  - المسار-الذهبي
  - فريق-المنصة
  - استبيان-تجربة-المطورين
  - المنتج-الأدنى-القابل-للتطبيق
  - التسليم-المستمر
---
# تجربة المنتج ذاتيًا

## ملخص

تعني تجربة المنتج ذاتيًا (dogfooding) أن المؤسسة التي تبني منتجًا تستخدم ذلك المنتج بنفسها، في عملها الحقيقي، وعادةً قبل أن يحصل عليه العملاء الخارجيون. فيصبح البنّاؤون المستخدمين الأوائل والأكثر تطلبًا. وتظهر الأخطاء، والميزات المفقودة، والمنغصات اليومية مبكرًا، أمام الأشخاص القادرين على إصلاحها، بدلًا من أن تصل لاحقًا تذاكرَ دعم.

## أسماء أخرى

[أكل طعام كلبك](https://en.wikipedia.org/wiki/Eating_your_own_dog_food) (Eating your own dog food)، العبارة الكاملة. واقتُرحت «شرب شمبانياك» (Drinking your own champagne) و«icecreaming» بديلين أكثر ودًا. و«الاستضافة الذاتية» (self-hosting) المصطلح المحايد، وله في المترجمات معنى محدد: [المترجم ذاتي الاستضافة](https://en.wikipedia.org/wiki/Self-hosting_(compilers)) يترجم نفسه. واستخدم مطورو الحواسيب المركزية في IBM عبارة «أكل طبخنا» (eating our own cooking).

## الغرض

وضع بانِي المنتج في مقعد المستخدم حقًا، لعمل حقيقي مستدام، حتى تخلق مشكلات الجودة واحتكاك الاستخدام ضغطًا مباشرًا شخصيًا على الفريق القادر على إزالتها.

## المشكلة

تأمل شركة تبني منتجًا لمحادثة الفرق وتنسيق الحوادث. يعمل المهندسون بجد، ومجموعة الاختبارات خضراء، وخط أنابيب [التسليم المستمر](../التسليم-المستمر/) يشحن عدة مرات يوميًا. لكن داخليًا، ينسّق المهندسون عبر أداة محادثة لمنافس، وتُدار حوادث المناوبة في منتج آخر. ولا أحد في الفريق يستخدم منتجه لأكثر من اختبار دخان.

تظهر العواقب ببطء. البحث عبر الخيوط الطويلة بطيء حالما تملك قناة سنة من التاريخ، لكن لا ملف بيانات اختبار يملك سنة من التاريخ. والإشعارات على اتصال جوال متقلب تصل مرتين أو لا تصل أبدًا، وهو ما لا يلاحظه أحد على شبكة المكتب اللاسلكية بحساب اختبار. وتدفق «ابدأ حادثة» من سبع خطوات، بدا جيدًا في مراجعة تصميم ويبدو لا يُطاق في الثالثة فجرًا. وتصل كل مشكلة في النهاية إلى الفريق تذكرةَ دعم، مصفاة عبر وكيل دعم، بعد أسابيع من كتابة الكود، وتتنافس في قائمة المهام مع ميزات جديدة يستطيع مدير منتج عرضها.

تتحقق الاختبارات المؤتمتة مما فكرت في تحديده. وتراقب دراسات قابلية الاستخدام وبرامج النسخ التجريبية أشخاصًا آخرين لفترات قصيرة. ولا يعطي أي منهما البنّائين التجربة المحسوسة للاعتماد على المنتج حين يهم الأمر. يحتاج الفريق حلقة تغذية راجعة مستمرة، وواقعية، وشخصية.

## السياق والقوى المؤثرة

- **النماذج الذهنية للبنّائين تختلف عن المستخدمين.** يعرف المهندسون أين يعيش كل إعداد وماذا يعني كل خطأ؛ والاستخدام الحقيقي يكشف ما لم يعودوا يرونه.
- **الظروف الواقعية صعبة المحاكاة.** أحجام البيانات الحقيقية، والشبكات الحقيقية، والمقاطعات الحقيقية، والرهانات الحقيقية تنتج إخفاقات لا تنتجها أي بيئة اختبار.
- **التغذية الراجعة تفقد قوتها مع المسافة.** العيب الذي تصطدم به بنفسك في لحظة سيئة يُصلح؛ والعيب نفسه في تذكرة يُفرز.
- **الموظفون ليسوا عملاء.** هم أكثر تقنية، وأكثر تسامحًا، ومُعدّون بشكل مختلف، ولديهم أحيانًا وصول يفتقده العملاء.
- **المستخدمون الداخليون يدفعون ضريبة إنتاجية.** النسخة غير المستقرة تبطئ الشركة كلها، والاستخدام القسري لأداة أدنى يضر بالمعنويات.
- **الإصدار للداخليين أولًا يحتاج بنية تحتية.** تحتاج طريقة لتوجيه الموظفين إلى نسخ أحدث والتقاط تغذيتهم الراجعة مع السياق.

## الحل

اجعل المنتج أداتك الافتراضية للعمل الذي صُمم له، ووجّه موظفيك إلى النسخ الجديدة أولًا.

المشاركون:

- **فريق المنتج**: من يبنون المنتج، ويلتزمون باستخدامه في عملهم.
- **حلقة التجربة الذاتية**: مجموعة من المستخدمين الداخليين (فريق المنتج، ثم الشركة الأوسع) يتلقون النسخ قبل العملاء الخارجيين. وتستخدم مؤسسات كثيرة عدة حلقات: الفريق نفسه، ثم كل الموظفين، ثم [إصدار الكناري](../إصدار-الكناري/) لشريحة من العملاء، ثم الجميع.
- **آلية التوجيه**: كيف يحصل المستخدمون الداخليون على النسخة الأحدث، عادةً [مفتاح ميزة](../مفتاح-الميزة/) مرتبط بالحساب أو المؤسسة، أو نشر داخلي منفصل، أو قناة تحديث ما قبل الإصدار للبرمجيات المثبتة.
- **قناة التغذية الراجعة**: طريقة منخفضة الاحتكاك للإبلاغ عن المشكلات من داخل المنتج، موسومة تلقائيًا بالنسخة، والبيئة، وسياق المستخدم.
- **بوابة الترقية**: معايير صريحة يجب أن تستوفيها النسخة في حلقة التجربة الذاتية قبل أن تصل إلى العملاء، مثل حد أدنى من فترة الاستخدام الحقيقي وعدم وجود بلاغات داخلية مفتوحة عالية الخطورة.
- **الراعي التنفيذي**: شخص يجعل «نستخدم منتجنا» توقعًا ويقبل الكلفة العرضية للاضطراب الداخلي.

تتعلق تجربة المنتج ذاتيًا بـ*من* يستخدم البرمجيات و*لماذا*، لا بـ*كيف* تُنشر. فإصدارات الكناري، والإطلاقات المظلمة، ومفاتيح الميزات تقنيات نشر تجعل التجربة الذاتية عملية؛ والنمط نفسه هو الالتزام بأن يعتمد البنّاؤون على ما يبنونه. وتكمّل أيضًا السؤال: [استبيان تجربة المطورين](../استبيان-تجربة-المطورين/) يخبرك بما يبلّغ عنه المستخدمون، بينما تتيح لك التجربة الذاتية الشعور به بنفسك.

## البنية

```mermaid
flowchart LR
    Build["New build"] --> Ring0["Ring 0: product team"]
    Ring0 --> Gate1{"Promotion gate"}
    Gate1 -- "criteria met" --> Ring1["Ring 1: all employees"]
    Ring1 --> Gate2{"Promotion gate"}
    Gate2 -- "criteria met" --> Canary["Canary: small share of customers"]
    Canary --> All["All customers"]
    Ring0 -. "in-product feedback" .-> Triage["Triage with version and context"]
    Ring1 -. "in-product feedback" .-> Triage
    Triage -. "blocking issues" .-> Gate1
    Triage -. "blocking issues" .-> Gate2
```

تهبط النسخة الجديدة أولًا لدى الفريق الذي كتبها، ثم لدى بقية الشركة، ثم لدى مجموعة صغيرة من العملاء، وأخيرًا لدى الجميع. ويستطيع كل مستخدم داخلي الإبلاغ عن المشكلات من داخل المنتج، وتحمل تلك البلاغات نسخة البناء حتى يربطها الفرز بتغيير. وتقرأ بوابات الترقية الاستخدام والبلاغات المفتوحة معًا، فالنسخة التي لم يستخدمها أحد فعلًا، أو التي فيها مشكلات خطيرة معروفة، لا تتقدم.

## مثال

كود TypeScript أدناه هو جانب التطبيق من إعداد تجربة ذاتية قائم على الحلقات لمنتج المحادثة. يُسند كل مستخدم إلى حلقة إصدار، ويسجّل الاستخدام الداخلي الحقيقي، ويلتقط التغذية الراجعة مع السياق، ويقرر هل يجوز ترقية نسخة إلى الحلقة التالية.

```typescript
type Ring = "team" | "employees" | "canary" | "general";
const RING_ORDER: readonly Ring[] = ["team", "employees", "canary", "general"];

interface User {
  id: string;
  orgId: string;
  isEmployee: boolean;
  teamIds: readonly string[];
}

type Severity = "blocker" | "major" | "minor";

interface FeedbackReport {
  id: string;
  buildId: string;
  userId: string;
  severity: Severity;
  summary: string;
  context: { route: string; platform: string; networkType?: string };
  resolved: boolean;
  createdAt: Date;
}

interface PromotionCriteria {
  minDistinctUsers: number;
  minDaysInRing: number;
  maxOpenBlockers: number;
  maxOpenMajors: number;
}

const PRODUCT_TEAM_ID = "team-chat";

export function ringFor(user: User): Ring {
  if (user.teamIds.includes(PRODUCT_TEAM_ID)) return "team";
  if (user.isEmployee) return "employees";
  return "general"; // canary membership is assigned separately by the deployment system
}

export class DogfoodProgram {
  private readonly usage = new Map<string, Set<string>>(); // buildId -> userIds
  private readonly reports: FeedbackReport[] = [];
  private readonly ringEnteredAt = new Map<string, { ring: Ring; at: Date }>();

  constructor(
    private readonly criteria: Record<Exclude<Ring, "general">, PromotionCriteria>,
    private readonly now: () => Date = () => new Date(),
  ) {}

  release(buildId: string, ring: Ring): void {
    this.ringEnteredAt.set(buildId, { ring, at: this.now() });
  }

  // Called from the product's session start, so only real use counts.
  recordUse(buildId: string, user: User): void {
    if (!user.isEmployee) return;
    const users = this.usage.get(buildId) ?? new Set<string>();
    users.add(user.id);
    this.usage.set(buildId, users);
  }

  report(input: Omit<FeedbackReport, "resolved" | "createdAt">): FeedbackReport {
    const report = { ...input, resolved: false, createdAt: this.now() };
    this.reports.push(report);
    return report;
  }

  resolve(reportId: string): void {
    const r = this.reports.find((x) => x.id === reportId);
    if (r) r.resolved = true;
  }

  canPromote(buildId: string): { ok: boolean; next?: Ring; reasons: string[] } {
    const entry = this.ringEnteredAt.get(buildId);
    if (!entry) return { ok: false, reasons: ["build has not been released to any ring"] };
    if (entry.ring === "general") return { ok: false, reasons: ["already generally available"] };

    const c = this.criteria[entry.ring];
    const reasons: string[] = [];
    const users = this.usage.get(buildId)?.size ?? 0;
    const days = (this.now().getTime() - entry.at.getTime()) / 86_400_000;
    const open = this.reports.filter((r) => r.buildId === buildId && !r.resolved);
    const blockers = open.filter((r) => r.severity === "blocker").length;
    const majors = open.filter((r) => r.severity === "major").length;

    if (users < c.minDistinctUsers) reasons.push(`only ${users} of ${c.minDistinctUsers} internal users`);
    if (days < c.minDaysInRing) reasons.push(`only ${days.toFixed(1)} of ${c.minDaysInRing} days in ring`);
    if (blockers > c.maxOpenBlockers) reasons.push(`${blockers} open blocker(s)`);
    if (majors > c.maxOpenMajors) reasons.push(`${majors} open major issue(s)`);

    const next = RING_ORDER[RING_ORDER.indexOf(entry.ring) + 1];
    return { ok: reasons.length === 0, next, reasons };
  }
}
```

وهذا سكربت مدير إصدار يفحص النسخة `2026.12.1` بعد يومين مع فريق المنتج.

```typescript
let clock = new Date("2026-12-01T09:00:00Z");
const program = new DogfoodProgram(
  {
    team: { minDistinctUsers: 15, minDaysInRing: 2, maxOpenBlockers: 0, maxOpenMajors: 2 },
    employees: { minDistinctUsers: 300, minDaysInRing: 5, maxOpenBlockers: 0, maxOpenMajors: 0 },
    canary: { minDistinctUsers: 0, minDaysInRing: 3, maxOpenBlockers: 0, maxOpenMajors: 0 },
  },
  () => clock,
);

program.release("2026.12.1", "team");

for (let i = 0; i < 18; i++) {
  program.recordUse("2026.12.1", {
    id: `eng-${i}`, orgId: "internal", isEmployee: true, teamIds: [PRODUCT_TEAM_ID],
  });
}

const bug = program.report({
  id: "fb-311",
  buildId: "2026.12.1",
  userId: "eng-4",
  severity: "blocker",
  summary: "Incident channel not created when started from mobile on cellular",
  context: { route: "/incidents/new", platform: "ios", networkType: "cellular" },
});

clock = new Date("2026-12-03T10:00:00Z");
console.log(program.canPromote("2026.12.1"));
// { ok: false, next: "employees", reasons: ["1 open blocker(s)"] }

program.resolve(bug.id);
console.log(program.canPromote("2026.12.1"));
// { ok: true, next: "employees", reasons: [] }
```

العائق في هذا المثال من نوع العيوب التي توجد التجربة الذاتية لإيجادها: مهندس مناوب، على هاتف، على شبكة خلوية، يحاول بدء حادثة. لم يغطِّ ذلك أي اختبار تجهيز. وترفض البوابة أيضًا ترقية نسخة لم يستخدمها أحد، وهو ما يمنع «التجربة الذاتية» من أن تصبح بهدوء «نشرناها داخليًا ولم يفتحها أحد».

## متى تستخدمه

- مؤسستك نفسها مستخدم معقول للمنتج: المحادثة، والبريد، والتحكم بالمصادر، والتكامل المستمر، وقابلية الرصد، وأدوات التوثيق، والمنصات الداخلية، وأدوات المطورين.
- تبني منصة داخلية أو [مسارًا ذهبيًا](../المسار-الذهبي/). فـ[فريق المنصة](../فريق-المنصة/) الذي ينشر خدماته عبر منصته يجد الحواف الحادة قبل الفرق المتوافقة مع التدفق.
- تعتمد مشكلات الجودة على ظروف حقيقية (بيانات طويلة العمر، وشبكات متقلبة، وأحمال عمل حقيقية) لا تعيد إنتاجها الاختبارات وبيئة التجهيز.
- تستطيع توجيه المستخدمين الداخليين إلى نسخ أحدث بكلفة رخيصة، مثلًا بمفاتيح الميزات أو قناة ما قبل الإصدار.
- تريد أن يشعر البنّاؤون بإلحاح دين قابلية الاستخدام، لا أن يقرؤوا عنه فقط في التذاكر.

## متى لا تستخدمه

- حين يكون موظفوك بدائل ضعيفة لعملائك: نظام سريري للمستشفيات، أو تطبيق للأطفال، أو منتج لسوق ولغة لا يتشاركهما موظفوك. استخدم البحث مع مستخدمين حقيقيين، وبرامج النسخ التجريبية، و[المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/) بدلًا من ذلك، وعامل الاستخدام الداخلي إشارة ثانوية على الأكثر.
- بديلًا عن اختبار قابلية الاستخدام. فالداخليون تعلموا الالتفافات؛ وتسامحهم ليس تسامح عملائك.
- حين يعرّض فرض منتج غير ناضج على الشركة كلها العمل الحرج للخطر، مثل جعل الرواتب أو المراقبة الأمنية تعتمد على نسخة ألفا. قيّد الحلقة أو احتفظ ببديل.
- حين يختلف الإعداد الداخلي كثيرًا عن العملاء (صلاحيات خاصة، وشبكات داخلية، وأعلام غير مُصدرة) لدرجة أن النجاح الداخلي لا يثبت إلا قليلًا.
- قاعدةً سياسية تحظر أدوات أفضل لعمل غير ذي صلة. فتجربة المنتج الذي تبنيه ذاتيًا مفيدة؛ ورفض كل منتج منافس من حيث المبدأ ليس كذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجد العيوب تحت ظروف حقيقية تفوّتها الاختبارات | الموظفون مستخدمون منحازون: خبراء، ومتسامحون، ومُعدّون بشكل مختلف |
| تعطي البنّائين دافعًا مباشرًا محسوسًا لإصلاح الاحتكاك | النسخ غير المستقرة تفرض ضريبة على إنتاجية المؤسسة كلها |
| تقصّر حلقة التغذية الراجعة من أسابيع إلى ساعات | قد تخلق نقاطًا عمياء بالتحسين من أجل سير العمل الداخلي |
| تبني المصداقية مع العملاء («نحن نعمل عليه أيضًا») | التبني القسري لأداة أدنى يضر بالمعنويات |
| تقترن طبيعيًا بعمليات الطرح منخفضة المخاطر على حلقات | قد تنزلق إلى تفكير «لم يُخترع هنا» |

التوتر المحوري بين الواقعية والتمثيل. الاستخدام الداخلي أقصى ما يكون حقيقيًا: رهانات حقيقية، وبيانات حقيقية، وإحباط حقيقي. وهو أيضًا عينة من مجموعة سكانية غير عادية جدًا. وكلما اعتمدت أكثر على التجربة الذاتية، خاطرت أكثر ببناء المنتج الذي يريده مهندسوك. أبقِ نوعي الأدلة منفصلين: عامل نتائج التجربة الذاتية دليلًا قويًا عن العيوب والموثوقية، ودليلًا أضعف عما يقدّره العملاء. واقرنها ببحث العملاء وقياسات الإنتاج، وانتبه للميزات التي لا يطلبها إلا الداخليون.

## ملاحظات التنفيذ

- **اجعل النسخة الداخلية الافتراض، لا اشتراكًا اختياريًا.** حلقات التجربة الذاتية الاختيارية تجذب المتحمسين الذين يتحملون الألم؛ والحلقات الافتراضية تقيس ما يختبره الجميع.
- **احتفظ بمخرج طوارئ.** دع المستخدمين الداخليين يعودون إلى النسخة المستقرة للعمل الحرج، واحتسب حالات العودة إشارة.
- **أبلغ من داخل المنتج.** الاختصار الذي يلتقط النسخة، والمسار، والمنصة، والسجلات الأخيرة يحصل على بلاغات أكثر بكثير من نموذج على صفحة إنترانت.
- **احذر انجراف [لم يُخترع هنا](https://en.wikipedia.org/wiki/Not_invented_here).** تنطبق التجربة الذاتية على ما تبنيه، لا على كل أداة تستخدمها شركتك.
- **انزع الامتيازات الداخلية.** شغّل حسابات التجربة الذاتية بصلاحيات وإعدادات شبيهة بالعملاء حيثما أمكن، وإلا أخفى النجاح الداخلي أخطاء الصلاحيات والإعداد الأولي.
- **ميّزها عن إصدارات الكناري.** [إصدار الكناري](../إصدار-الكناري/) يعرّض عملاء حقيقيين لخطر صغير ويراقب المقاييس؛ والتجربة الذاتية تعرّض موظفيك أولًا وتعتمد على حكمهم إضافة إلى المقاييس. وتفعل فرق كثيرة الاثنين، بهذا الترتيب.
- **ميّزها عن الإطلاقات المظلمة.** [الإطلاق المظلم](../الإطلاق-المظلم/) يشغّل مسارات كود جديدة بشكل غير مرئي للمستخدمين؛ والتجربة الذاتية استخدام مرئي متعمد.

## استخدامات معروفة

- Microsoft: وفق التاريخ المروي عادةً، روّج بريد المدير Paul Maritz عام 1988 «Eating our own Dogfood» للمصطلح داخليًا، واشتهر فريق Windows NT بقيادة Dave Cutler بتشغيل نسخ NT اليومية على أجهزته، وهي قصة يرويها *Showstopper!*.
- استخدم ترحيل البريد الداخلي لدى Microsoft إلى Exchange في منتصف تسعينيات القرن العشرين بيئة اختبار اسمها الرمزي «Dogfood».
- صرّحت Oracle بأنها تشغّل Oracle Linux عبر أسطول خوادمها الكبير.
- Hewlett-Packard، وMozilla، وApple، وAtari من المؤسسات التي أُفيد بأنها مارستها، والأخيرتان في حقبة الحاسوب الشخصي المبكرة.
- جادل Donald Knuth في ورقته عام 1989 عن أخطاء TeX بأن مصمم النظام ينبغي أن يكون أيضًا منفّذه وأول مستخدم واسع النطاق له، وهو تعبير مبكر عن الفكرة في البرمجيات.

## أنماط ذات صلة

- [إصدار الكناري](../إصدار-الكناري/): الحلقة الموجهة للعملاء التي كثيرًا ما تتبع حلقات التجربة الذاتية الداخلية.
- [مفتاح الميزة](../مفتاح-الميزة/): الآلية المعتادة لتوجيه الموظفين إلى سلوك غير مُصدر.
- [الإطلاق المظلم](../الإطلاق-المظلم/): تمرين غير مرئي للكود الجديد في الإنتاج، حيث التجربة الذاتية استخدام مرئي متعمد.
- [المسار الذهبي](../المسار-الذهبي/): ينبغي أن تبني فرق المنصة خدماتها على المسار الذي تقدمه.
- [فريق المنصة](../فريق-المنصة/): نوع الفريق الأكثر استفادة من كونه أول عميل لنفسه.
- [استبيان تجربة المطورين](../استبيان-تجربة-المطورين/): يسأل المستخدمين كيف تبدو التجربة؛ والتجربة الذاتية تتيح للبنّائين الشعور بها مباشرة.
- [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/): التعلم من مستخدمين خارجيين حقيقيين حين لا يكون الداخليون ممثِّلين.
- [التسليم المستمر](../التسليم-المستمر/): الإصدارات المتكررة الموثوقة تجعل الحلقات الداخلية عملية.

## المراجع وقراءات إضافية

- Wikipedia، «Eating your own dog food». <https://en.wikipedia.org/wiki/Eating_your_own_dog_food>
- Warren Harrison، «Eating Your Own Dog Food»، *IEEE Software*، 2006. افتتاحية عن الممارسة وأصل العبارة.
- G. Pascal Zachary، *Showstopper! The Breakneck Race to Create Windows NT and the Next Generation at Microsoft*، Free Press، 1994. <https://en.wikipedia.org/wiki/Showstopper!>
- Joel Spolsky، «What is the Work of Dogs in this Country?»، Joel on Software، 2001. <https://www.joelonsoftware.com/2001/05/05/what-is-the-work-of-dogs-in-this-country/>
- Donald E. Knuth، «The Errors of TeX»، *Software: Practice and Experience*، 1989.
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- Danilo Sato، «CanaryRelease»، martinfowler.com، 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Matthew Skelton وManuel Pais، *Team Topologies: Organizing Business and Technology Teams for Fast Flow*، IT Revolution، 2019. <https://teamtopologies.com/book>
