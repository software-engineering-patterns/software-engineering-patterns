---
title: المراجعة اللاحقة دون لوم
slug: المراجعة-اللاحقة-دون-لوم
category: devops
kind: pattern
summary: بعد الحادثة، دوّن ما حدث ولماذا بدا معقولًا في حينه، مركزًا على الأنظمة والظروف بدلًا من البحث عمن يُلام، وحوّل الدروس إلى إجراءات متتبَّعة.
aliases:
  - المراجعة اللاحقة دون لوم
  - مراجعة ما بعد الحادثة دون لوم
  - مراجعة ما بعد الحادثة
  - مراجعة التعلم
  - Blameless Postmortem
  - Blameless Post-Incident Review
  - Post-Incident Review
  - Learning Review
tags:
  - incident-management
  - site-reliability-engineering
  - culture
  - learning
related:
  - قيادة-الحوادث
  - يوم-المحاكاة
  - دليل-التشغيل
  - ميزانية-الأخطاء
  - هدف-مستوى-الخدمة
  - الاجتماع-الاسترجاعي
  - المطوّر-البطل
---
# المراجعة اللاحقة دون لوم

## ملخص

المراجعة اللاحقة دون لوم مراجعة مكتوبة لحادثة تشرح ما حدث، وما عرفه الناس وفعلوه في كل لحظة، وأي ظروف في النظام سمحت بوقوع الإخفاق. وتفترض أن الجميع تصرفوا بمعقولية بالنظر إلى ما استطاعوا رؤيته، فيستطيع الناس رواية القصة كاملة دون خوف من العقاب. والمخرج رواية مشتركة للحادثة زائد قائمة قصيرة من الإجراءات المملوكة والمتتبَّعة التي تجعل الحادثة التالية أقل احتمالًا أو أقل ضررًا.

## أسماء أخرى

مراجعة ما بعد الحادثة دون لوم (Blameless Post-Incident Review)، ومراجعة ما بعد الحادثة (Post-Incident Review أو PIR)، ومراجعة التعلم (Learning Review)، واسترجاع الحادثة (Incident Retrospective). وتتجنب بعض المؤسسات كلمة «postmortem» (تشريح ما بعد الوفاة) لأن أحدًا لم يمت؛ والممارسة واحدة.

## الغرض

التعلم قدر الإمكان من كل إخفاق بجعل مشاركة أقرب الناس إليه لما رأوه، وفكروا فيه، وفعلوه بالضبط آمنةً، ثم تحويل ذلك الفهم إلى تغييرات في النظام بدلًا من توبيخ الأفراد.

## المشكلة

في الساعة 14:05 يوم ثلاثاء، يشغّل مهندس ترحيل قاعدة بيانات يضيف فهرسًا إلى جدول `orders`. وتشغّله أداة الترحيل دون خيار «concurrently»، فيُقفل الجدول لإحدى عشرة دقيقة، ويفشل الدفع لكل عميل. ويضيع الإيراد، وتلاحظ وسائل التواصل الاجتماعي، ويسأل مسؤول تنفيذي «من فعل هذا؟».

الإجابة الواضحة هي المهندس الذي شغّل الترحيل. يمكنك كتابة «خطأ بشري» في التقرير، وإخباره بأن يكون أكثر حذرًا، والمضي. لكن لاحظ ما يتركه ذلك دون مساس: أداة الترحيل التي تبني الفهارس افتراضيًا بقفل، ومراجعة الكود التي لم تلتقطه، وقاعدة بيانات التجهيز ذات المئة صف حيث استغرق القفل أجزاء من الثانية، والإنذار المفقود على زمن انتظار الأقفال، وخط أنابيب النشر الذي شغّل تغييرات المخطط أثناء ذروة الحركة. والمهندس التالي، الحذر بالقدر نفسه، سيقع في الفخ نفسه.

والأسوأ أن كل من يشاهد يتعلم درسًا لم تقصده: حين ينكسر شيء، الزم الصمت. فالمرة القادمة التي يلاحظ فيها أحدهم أنه نشر شيئًا غريبًا، سيتردد في قول ذلك في قناة الحادثة، وسيطول الانقطاع. ومع الوقت، تحصل المؤسسة على معلومات أقل عن إخفاقاتها بالضبط حين تحتاج أكثر. وهذه هي المشكلة الجوهرية التي يعالجها النمط: يبدو اللوم مساءلةً، ومع ذلك يدمر تدفق المعلومات الذي تعتمد عليه المساءلة الحقيقية.

## السياق والقوى المؤثرة

- **الأنظمة المعقدة تفشل بطرق معقدة.** لمعظم الحوادث المهمة عدة عوامل مساهمة اصطفت معًا، كما في [نموذج الجبن السويسري](https://en.wikipedia.org/wiki/Swiss_cheese_model). و«السبب الجذري» الواحد تبسيط في العادة.
- **[انحياز الإدراك المتأخر](https://en.wikipedia.org/wiki/Hindsight_bias) قوي.** بعد الواقعة، يبدو الفعل الصحيح واضحًا. وفي حينها، مع معلومات جزئية وإنذارات تنطلق، لم يكن كذلك.
- **الناس يخفون ما يُعاقب عليه.** إن كلفك الاعتراف بخطأ مكافأتك، فستعترف بأخطاء أقل.
- **المساءلة ما زالت مهمة.** يريد العملاء، والجهات التنظيمية، والقادة أن يعرفوا أن أحدًا يملك الإصلاح. ولا يمكن أن يعني غياب اللوم أن أحدًا ليس مسؤولًا عن شيء.
- **الكتابة تأخذ وقتًا.** تتنافس المراجعة الشاملة مع عمل الميزات، وتتخطاها الفرق تحت الضغط.
- **بنود الإجراءات تتعفن.** المراجعة التي تنتج عشرين بندًا مبهمًا، لا يُتتبع أي منها، لا تغير شيئًا وتعلّم الناس أن المراجعات مسرحية.

## الحل

عامل كل حادثة مهمة فرصةً للتعلم عن النظام، وأجرِ مراجعة مكتوبة مهيكلة تحت قواعد أساسية صريحة لعدم اللوم. وتأتي الفكرة من مجالات حرجة للسلامة مثل الطيران والرعاية الصحية، حيث تفصل [ثقافة العدالة](https://en.wikipedia.org/wiki/Just_culture) (just culture) بين الأخطاء الصادقة، التي تُعامل إشاراتٍ عن النظام، والسلوك المتهور أو الخبيث، وهو نادر ويُعالج بشكل منفصل. وأدخل منشور John Allspaw في Etsy عام 2012 الفكرة إلى عمليات الويب، وجعلها كتاب *Site Reliability Engineering* من Google ممارسة قياسية.

الحركات الجوهرية:

1. **أطلقها وفق معايير واضحة.** قرر مسبقًا ما يتطلب مراجعة: توقف مرئي للمستخدم فوق عتبة، أو فقدان بيانات، أو استدعاء للمهندس المناوب احتاج تدخلًا، أو احتراق كبير لـ[ميزانية الأخطاء](../ميزانية-الأخطاء/)، أو أي حادثة يطلب أحدهم مراجعتها.
2. **ابنِ الخط الزمني أولًا.** أعد بناء الأحداث من سجلات المحادثات، والإنذارات، وتاريخ النشر، واللوحات قبل أن يقدم أحد آراءه. وسجّل ما عرفه كل شخص في كل لحظة.
3. **اسأل «كيف» و«ماذا»، لا «من» و«لماذا لم تفعل».** «ما الذي جعل تشغيل الترحيل في 14:05 يبدو آمنًا؟» ينتج معلومات. و«لماذا لم تتحقق؟» ينتج دفاعية.
4. **حدد العوامل المساهمة، بالجمع.** انظر في الأدوات، والقيم الافتراضية، والمراقبة، والتوثيق، والتوظيف، والحوافز. واستبدل «الخطأ البشري» بالظروف التي جعلت الخطأ سهلًا وأثره كبيرًا.
5. **اتفقوا على عدد صغير من الإجراءات المملوكة.** لكل إجراء مالك واحد، وأولوية، وموعد استحقاق، ويعيش في المتتبّع نفسه الذي يعيش فيه عمل المنتج.
6. **راجع وانشر.** يتحقق مراجع كبير من العمق والجودة، ثم تُشارك الوثيقة على نطاق واسع. وقراءة المراجعات اللاحقة للفرق الأخرى من أرخص طرق التعلم.

المشاركون:

- **الكاتب**: عادةً شخص شارك في الحادثة، وكثيرًا قائد الحادثة من [قيادة الحوادث](../قيادة-الحوادث/)، يصوغ الوثيقة.
- **الميسّر**: يدير اجتماع المراجعة، ويفرض لغة خالية من اللوم، ويبقي النقاش على الأنظمة.
- **المستجيبون وأصحاب المصلحة**: يساهمون برؤيتهم للخط الزمني ويراجعون المسودة.
- **مالكو الإجراءات**: يتحملون مسؤولية كل بند متابعة.
- **المراجع أو المعتمِد**: يؤكد أن التحليل سليم وأن الإجراءات تعالج العوامل المساهمة.

## البنية

```mermaid
flowchart LR
    A[Incident resolved] --> B{Meets review criteria?}
    B -- no --> Z[Note in incident log]
    B -- yes --> C[Draft timeline from logs, chat, alerts]
    C --> D[Review meeting with blameless ground rules]
    D --> E[Contributing factors]
    E --> F[Owned, prioritized actions]
    F --> G[Approval and publication]
    G --> H[Actions tracked to completion]
    H --> I[Trends across postmortems]
```

تنتهي حادثة ويتحقق الفريق منها مقابل معايير المراجعة. فإن استوفتها، يصوغ الكاتب خطًا زمنيًا من مصادر موضوعية قبل الاجتماع، فيبدأ النقاش من الحقائق. ويملأ الاجتماع ما عرفه الناس ولماذا كانت أفعالهم معقولة، ثم يستخرج العوامل المساهمة وقائمة قصيرة من الإجراءات. وبعد الاعتماد، تُنشر الوثيقة، وتُتتبع الإجراءات مثل أي عمل آخر، ويقرأ أحدهم دوريًا عبر مراجعات لاحقة كثيرة ليرصد الموضوعات المتكررة.

## مثال

البرمجيات المفيدة هنا صغيرة: سجل مراجعة لاحقة مهيكل، وفحص يرفض اللغة ذات الطابع اللائم والإجراءات غير المتتبَّعة قبل النشر، وتقرير عن الإجراءات المتأخرة. ويمثّل كود TypeScript هذا تلك الأدوات لفريق يخزن المراجعات اللاحقة بيانات بجانب متتبّع حوادثه.

```typescript
type Severity = "SEV1" | "SEV2" | "SEV3";

interface TimelineEntry {
  at: Date;
  actor: string; // a role, such as "on-call engineer", not a name
  event: string;
  knownAtTheTime?: string;
}

interface ActionItem {
  id: string;
  description: string;
  owner: string;
  kind: "prevent" | "detect" | "mitigate" | "process";
  priority: "P0" | "P1" | "P2";
  dueDate: Date;
  trackerUrl: string;
  done: boolean;
}

interface Postmortem {
  incidentId: string;
  title: string;
  severity: Severity;
  startedAt: Date;
  resolvedAt: Date;
  customerImpact: string;
  timeline: TimelineEntry[];
  contributingFactors: string[];
  whatWentWell: string[];
  actions: ActionItem[];
}

const BLAME_PHRASES: RegExp[] = [
  /human error/i,
  /should have known/i,
  /careless(ly|ness)?/i,
  /failed to/i,
  /why didn'?t (he|she|they|you)/i,
];

export interface ReviewFinding {
  field: string;
  message: string;
}

export function reviewDraft(pm: Postmortem, now = new Date()): ReviewFinding[] {
  const findings: ReviewFinding[] = [];
  const prose: [string, string][] = [
    ["customerImpact", pm.customerImpact],
    ...pm.contributingFactors.map((f, i): [string, string] => [`contributingFactors[${i}]`, f]),
    ...pm.timeline.map((t, i): [string, string] => [`timeline[${i}]`, t.event]),
  ];

  for (const [field, text] of prose) {
    for (const phrase of BLAME_PHRASES) {
      if (phrase.test(text)) {
        findings.push({ field, message: `Rephrase "${text.match(phrase)?.[0]}" as a condition in the system.` });
      }
    }
  }

  if (pm.timeline.length < 3) {
    findings.push({ field: "timeline", message: "Timeline is too thin to support the analysis." });
  }
  if (pm.contributingFactors.length < 2) {
    findings.push({ field: "contributingFactors", message: "Look for more than one contributing factor." });
  }
  if (pm.actions.length === 0) {
    findings.push({ field: "actions", message: "A postmortem with no actions needs an explicit justification." });
  }
  if (pm.actions.length > 8) {
    findings.push({ field: "actions", message: "Too many actions; keep the ones you will actually do." });
  }
  for (const a of pm.actions) {
    if (!a.owner.trim()) findings.push({ field: `actions.${a.id}`, message: "Every action needs one owner." });
    if (!a.trackerUrl.startsWith("https://")) {
      findings.push({ field: `actions.${a.id}`, message: "Link the action to the work tracker." });
    }
    if (a.dueDate <= now) findings.push({ field: `actions.${a.id}`, message: "Due date is already in the past." });
  }
  return findings;
}

export function overdueActions(all: Postmortem[], now = new Date()): Array<ActionItem & { incidentId: string }> {
  return all
    .flatMap((pm) => pm.actions.map((a) => ({ ...a, incidentId: pm.incidentId })))
    .filter((a) => !a.done && a.dueDate < now)
    .sort((a, b) => a.priority.localeCompare(b.priority) || a.dueDate.getTime() - b.dueDate.getTime());
}

// Usage
const draft: Postmortem = {
  incidentId: "INC-2291",
  title: "Checkout unavailable for 11 minutes during index migration",
  severity: "SEV1",
  startedAt: new Date("2026-03-10T14:05:00Z"),
  resolvedAt: new Date("2026-03-10T14:16:00Z"),
  customerImpact: "All checkout attempts failed with HTTP 503 for 11 minutes.",
  timeline: [
    { at: new Date("2026-03-10T14:05:00Z"), actor: "deploy pipeline", event: "Migration 0142 started on orders table." },
    {
      at: new Date("2026-03-10T14:07:00Z"),
      actor: "on-call engineer",
      event: "Paged for checkout error rate above 5%.",
      knownAtTheTime: "Dashboards showed database CPU normal; lock waits were not graphed.",
    },
    { at: new Date("2026-03-10T14:16:00Z"), actor: "database", event: "Index build finished and the lock released." },
  ],
  contributingFactors: [
    "Migration tool builds indexes with a table lock unless told otherwise.",
    "Staging data is too small for lock duration to show up.",
    "No alert or dashboard for lock wait time.",
    "Schema migrations run automatically during peak hours.",
  ],
  whatWentWell: ["Page fired within two minutes.", "Status page updated within five minutes."],
  actions: [
    {
      id: "A1",
      description: "Make non-locking index builds the default in the migration linter.",
      owner: "platform-team",
      kind: "prevent",
      priority: "P0",
      dueDate: new Date("2026-03-24T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/PLAT-881",
      done: false,
    },
    {
      id: "A2",
      description: "Graph and alert on lock wait time for the orders database.",
      owner: "data-platform",
      kind: "detect",
      priority: "P1",
      dueDate: new Date("2026-03-31T00:00:00Z"),
      trackerUrl: "https://tracker.example.com/DATA-412",
      done: false,
    },
  ],
};

const findings = reviewDraft(draft, new Date("2026-03-11T09:00:00Z"));
console.log(findings.length === 0 ? "Ready for review" : findings);
```

لاحظ ما يرمّزه الكود. يستخدم الخط الزمني الأدوار، لا الأسماء، وفيه حقل لما كان معروفًا في حينه، وهو ما يدفع الكتّاب إلى وصف الموقف من داخله. ويدفع المدقق الكتّاب بعيدًا عن «human error» و«failed to» نحو الظروف. وتفرض فحوص الإجراءات مالكًا واحدًا ورابط متتبّع، لأن الإجراءات غير المتتبَّعة أشيع طريقة تفشل بها المراجعات اللاحقة في تغيير أي شيء. لا تستطيع أداة أن تجعل ثقافة خالية من اللوم، لكنها تستطيع جعل الصيغة الخالية من اللوم المسار السهل.

## متى تستخدمه

- بعد أي حادثة ذات أثر مرئي للمستخدم، أو فقدان بيانات، أو انكشاف أمني.
- بعد حادثة وشيكة كانت ستكون خطيرة، مثل إعدادات سيئة التُقطت بالحظ قبل ثوانٍ من الطرح.
- حين تستهلك حادثة حصة كبيرة من ميزانية الأخطاء لـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/).
- حين يتكرر النوع نفسه من الحوادث أكثر من مرة وتريد فهم النمط.
- بعد [يوم محاكاة](../يوم-المحاكاة/) كشف سلوكًا مفاجئًا، باستخدام الصيغة نفسها لالتقاط الدروس.

## متى لا تستخدمه

- للإنذارات التافهة المفهومة جيدًا التي يعالجها [دليل التشغيل](../دليل-التشغيل/) أصلًا؛ سجّلها وانظر في الاتجاهات بدلًا من كتابة وثيقة لكل إنذار.
- حين يوجد دليل على تخريب متعمد أو سلوك خبيث؛ فذلك تحقيق أمني أو تحقيق موارد بشرية بقواعد مختلفة، وتسميته خاليًا من اللوم ستكون غير صادقة.
- بديلًا عن تقييم الأداء. إن قرأ المديرون المراجعات اللاحقة ليقيّموا الناس، فالصيغة مكسورة أصلًا.
- حين لن تحترم القيادة وعد عدم اللوم. عملية زائفة خالية من اللوم أسوأ من لا عملية، لأنها تعلّم الناس أن الصراحة فخ.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يشارك الناس ما حدث فعلًا، فيكون التحليل أدق. | تأخذ وقتًا حقيقيًا من المستجيبين والمراجعين بعد كل حادثة. |
| تستهدف الإصلاحات الأنظمة والقيم الافتراضية، وهو ما يحمي الجميع، لا الشخص المعني فقط. | قد تنجرف إلى لوم «النظام» بإبهام، دون إجراء ملموس. |
| تبني مكتبة قابلة للبحث من معرفة الإخفاقات عبر الفرق. | تتطلب دعمًا قياديًا مستدامًا؛ فتوبيخ علني واحد يمحو سنوات من الثقة. |
| تقلل الخوف، وهو ما يقصّر الحوادث المستقبلية لأن الناس يتكلمون أبكر. | تتنافس بنود الإجراءات مع عمل خارطة الطريق وكثيرًا ما تتقادم دون تتبع. |
| تنشر الوثائق المشتركة الدروس فيما وراء الفريق الذي وقعت له الحادثة. | الكتابة الجيدة عن الحوادث المعقدة مهارة يفتقدها كثير من المهندسين في البداية. |

التوتر المحوري بين المساءلة والصراحة. تحتاج المؤسسات إلى إظهار أن أحدًا يملك النتيجة، والطريقة الغريزية لذلك تسمية مذنب. وينقل نهج عدم اللوم المساءلة من «من سببها» إلى «من يملك تحسينها»، ومن الأفراد إلى النظام. ولا ينجح ذلك إلا إن حمى القادة بشكل مرئي الأشخاص الذين يبلّغون عن أخطائهم. فصيغة الوثيقة هي الجزء السهل؛ والثقة وراءها هي ما تبنيه حقًا.

## ملاحظات التنفيذ

- **اكتبها قريبًا.** صُغ المسودة في غضون أيام قليلة، ما دام سجل المحادثات والذكريات طازجة. وجدول اجتماع المراجعة حين تُغلق الحادثة.
- **استخدم قالبًا.** يجعل الشكل المتسق (الملخص، والأثر، والخط الزمني، والعوامل المساهمة، وما سار جيدًا، وأين حالفنا الحظ، والإجراءات) المراجعات اللاحقة أسرع كتابة وأسهل مقارنة.
- **ضمّن «أين حالفنا الحظ».** الحظ الذي حدّ من الضرر عامل مساهم خفي؛ ولن يكون موجودًا المرة القادمة.
- **احذر مع [الأسئلة الخمسة](https://en.wikipedia.org/wiki/Five_whys) (five whys).** قد يساعد سؤال «لماذا» المتكرر، لكن السلسلة الواحدة تميل إلى الانتهاء عند شخص. تفرّع إلى عدة سلاسل، وفضّل أسئلة «كيف».
- **ميّز [تحليل السبب الجذري](https://en.wikipedia.org/wiki/Root_cause_analysis) عن التعلم.** يتجنب كثير من الممارسين الآن عبارة «السبب الجذري» لأنها توحي بسبب واحد. و«العوامل المساهمة» أصدق.
- **تتبّع الإجراءات مثل عمل المنتج.** ضعها في المتتبّع الرئيسي بأولويات. وراجع إجراءات المراجعات اللاحقة المتأخرة في اجتماع عمليات منتظم.
- **اقرأ عبر المراجعات اللاحقة.** كل ربع سنة، ابحث عن موضوعات مثل تغييرات الإعدادات، أو انتهاء صلاحية الشهادات، أو الإنذارات المفقودة. فمن هناك تأتي أكبر الاستثمارات.
- **احتفِ بالمراجعات اللاحقة الجيدة.** تبرز بعض الفرق «مراجعة الشهر». ومكافأة الصراحة هي كيف تنتشر الثقافة.

## استخدامات معروفة

- نشرت Etsy مقال John Allspaw «Blameless PostMortems and a Just Culture» عام 2012 وبنت ثقافة عملياتها حوله.
- تشترط ممارسة SRE في Google مراجعات لاحقة للحوادث التي تستوفي معايير محددة وتصف العملية في الفصل 15 من *Site Reliability Engineering*.
- تنشر PagerDuty عملية المراجعة اللاحقة الداخلية لديها وقوالبها دليلًا مفتوحًا.
- يصف Incident Management Handbook من Atlassian المراجعات اللاحقة دون لوم خطوةً إلزامية بعد الحوادث الكبرى.
- تنشر شركات كثيرة تقارير حوادث عامة خالية من اللوم للانقطاعات الكبرى، وهي ممارسة تبني أيضًا ثقة العملاء.

## أنماط ذات صلة

- [قيادة الحوادث](../قيادة-الحوادث/): تنسّق الاستجابة أثناء الحادثة؛ وتتعلم المراجعة اللاحقة منها بعد ذلك.
- [يوم المحاكاة](../يوم-المحاكاة/): يتمرن على الإخفاقات عمدًا؛ وتُدوّن نتائجه بالطريقة نفسها الخالية من اللوم.
- [دليل التشغيل](../دليل-التشغيل/): من المخرجات الشائعة للمراجعة اللاحقة دليل تشغيل جديد أو محسّن.
- [ميزانية الأخطاء](../ميزانية-الأخطاء/): احتراق الميزانية محفّز شائع للمراجعة وطريقة لترتيب أولوية إجراءاتها.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعرّف ما يعنيه «الأثر المرئي للمستخدم» في معايير المراجعة.
- [الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/): القريب في عملية الفريق؛ يراجع الاجتماع الاسترجاعي كيف عمل الفريق خلال دورة، وتراجع المراجعة اللاحقة حادثة واحدة بعمق.
- [المطوّر البطل](../المطوّر-البطل/): النمط المضاد الذي تشجعه ثقافات اللوم، حيث يرقّع شخص واحد كل شيء بصمت ولا يتحسن النظام أبدًا.

## المراجع وقراءات إضافية

- John Allspaw، «Blameless PostMortems and a Just Culture»، Etsy Code as Craft، 2012. <https://www.etsy.com/codeascraft/blameless-postmortems>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 15، «Postmortem Culture: Learning from Failure». <https://sre.google/sre-book/postmortem-culture/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، الفصل 10، «Postmortem Culture: Learning from Failure». <https://sre.google/workbook/postmortem-culture/>
- Sidney Dekker، *The Field Guide to Understanding 'Human Error'*، الطبعة الثالثة، CRC Press، 2014. <https://www.routledge.com/The-Field-Guide-to-Understanding-Human-Error/Dekker/p/book/9781472439055>
- PagerDuty، «Postmortem Best Practices» (توثيق المراجعات اللاحقة في PagerDuty). <https://docs.pagerduty.com/ops-guides/postmortem-best-practices>
- Atlassian، «Blameless postmortems»، أدلة Incident Management. <https://www.atlassian.com/incident-management/postmortem/blameless>
- Jesse Robbins وKripa Krishnan وJohn Allspaw وTom Limoncelli، «Resilience Engineering: Learning to Embrace Failure»، ACM Queue، المجلد 10، العدد 9، 2012. <https://queue.acm.org/detail.cfm?id=2371297>
- Wikipedia، «Just culture». <https://en.wikipedia.org/wiki/Just_culture>
- Wikipedia، «Postmortem documentation». <https://en.wikipedia.org/wiki/Postmortem_documentation>
