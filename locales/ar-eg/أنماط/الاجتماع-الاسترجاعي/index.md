---
title: الاجتماع الاسترجاعي
slug: الاجتماع-الاسترجاعي
category: organizational
kind: pattern
summary: بإيقاع منتظم، يتوقف الفريق لينظر في طريقة عمله، ويتفق على عدد قليل من التحسينات الملموسة، ويتابعها.
aliases:
  - الاجتماع الاسترجاعي
  - Retro
  - الاجتماع الاسترجاعي للدورة
  - الاجتماع الاسترجاعي النبضي
  - Retrospective
  - Sprint retrospective
  - Heartbeat retrospective
tags:
  - agile
  - continuous-improvement
  - team-practices
  - scrum
related:
  - المراجعة-اللاحقة-دون-لوم
  - الاجتماع-اليومي-القصير
  - الوتيرة-المستدامة
  - تحديد-الوقت
  - تعريف-الإنجاز
  - استبيان-تجربة-المطورين
  - حد-العمل-الجاري
---
# الاجتماع الاسترجاعي

## ملخص

الاجتماع الاسترجاعي اجتماع منتظم محدد الوقت يفحص فيه الفريق طريقة عمله الأخيرة، ويجد ما ساعد وما أضر، ويلتزم بتجربة أو تجربتين محددتين ليجربهما بعد ذلك. ويحوّل «يجب أن نصلح ذلك يومًا ما» إلى إجراء له مالك وموعد متابعة. وحين يُعقد في كل دورة أو كل بضعة أسابيع، يكون محرك التحسين المستمر للفريق.

## أسماء أخرى

Retro؛ والاجتماع الاسترجاعي للدورة (sprint retrospective، في Scrum)؛ والاجتماع الاسترجاعي النبضي (heartbeat retrospective، مصطلح Derby وLarsen للنوع القصير المتكرر، مقابل الاجتماع الاسترجاعي في نهاية المشروع).

## الغرض

إعطاء الفريق وقتًا محميًا متكررًا لفحص عمليته، وعلاقاته، وأدواته، وتكييفها بخطوات صغيرة قابلة للاختبار، حتى تتحسن طريقة عمل الفريق بثبات تحسّن المنتج نفسه.

## المشكلة

شحن فريق مدفوعات كل أسبوعين لمدة عام. وتتكرر الشكاوى نفسها في أحاديث الممرات: بيئة التجهيز معطلة دائمًا يوم الاثنين، ومراجعات الكود تبقى يومين، ومناوبة الاستدعاء غير عادلة، ولا أحد يعرف من يملك اختبار التسوية المتقلب. ويتفق الجميع على أن هذه مشكلات. ولا أحد لديه وقت لإصلاحها، لأن إصلاحها ليس مهمة أحد وكل دورة ممتلئة بالميزات.

أحيانًا تفرض أزمة تغييرًا. فبعد انقطاع سيئ، تدعو الإدارة إلى اجتماع، وتوزع اللوم ضمنًا، وتعلن خطوة موافقة جديدة. وتبطئ خطوة الموافقة الجميع، وتبقى الأسباب الأصلية دون مساس، ويتعلم الناس السكوت في الاجتماع التالي. لا يحدث التحسين إلا عبر الألم، والتغييرات التي ينتجها كثيرًا ما تكون الخاطئة.

ما ينقص هو طريقة روتينية منخفضة المخاطر لمن يقومون بالعمل لملاحظة الاحتكاك، والحديث عنه بأمان، وتغيير شيء واحد في كل مرة.

## السياق والقوى المؤثرة

- **الفرق لا تستطيع رؤية عمليتها أثناء تشغيلها.** يومًا بيوم، يذهب الانتباه إلى العمل، لا إلى طريقة أدائه.
- **المنغصات الصغيرة تتراكم.** تأخير مراجعة ليومين أو بيئة معطلة يكلف قليلًا كل يوم وكثيرًا كل ربع.
- **الناس يحتاجون أمانًا للتحدث.** النقاش الصادق حول الأخطاء والاحتكاك لا يحدث إلا حين لا يخشى الناس اللوم. وهذا هو [الأمان النفسي](https://en.wikipedia.org/wiki/Psychological_safety).
- **الاجتماعات تكلف وقتًا.** ساعة مع ثمانية أشخاص يوم عمل كامل، فيجب أن ينتج الاجتماع شيئًا.
- **التغيير يحتاج ملكية.** الأفكار بلا مالكين ومواعيد تتبخر بحلول الدورة التالية.
- **الطقوس تتحلل.** الصيغة نفسها كل أسبوعين تصبح مملة، والفرق المملولة تتوقف عن إثارة القضايا الحقيقية.

## الحل

اعقد اجتماعًا استرجاعيًا بإيقاع ثابت، عادةً في نهاية كل دورة، بصندوق زمني ثابت (كثيرًا من 45 إلى 90 دقيقة لدورة من أسبوعين). واتبع بنية تنتقل من البيانات إلى القرارات. وتصف Esther Derby وDiana Larsen خمس مراحل:

1. **مهّد المسرح.** اذكر الهدف والصندوق الزمني، وابدأ بجولة حتى يتحدث الجميع مبكرًا. وتقرأ فرق كثيرة التوجيه الأساسي (Prime Directive) لـNorm Kerth، الذي يطلب من الجميع افتراض أن الناس أدوا أفضل عمل استطاعوه بالنظر إلى ما عرفوه، ومهاراتهم، والموارد المتاحة، والموقف القائم.
2. **اجمع البيانات.** ابنِ صورة مشتركة لما حدث: خطًا زمنيًا، أو مقاييس، أو محفزات بسيطة مثل «سار جيدًا / حيّرنا / سار سيئًا». الحقائق أولًا، والتفسيرات لاحقًا.
3. **ولّد الرؤى.** ابحث عن الأنماط والأسباب. وتساعد تقنيات مثل [لماذا الخمسة](https://en.wikipedia.org/wiki/Five_whys) أو مخطط عظم السمكة على الانتقال من الأعراض إلى الأسباب.
4. **قرر ما ستفعله.** اختر من تجربة إلى ثلاث، لكلٍّ منها مالك، وخطوة أولى ملموسة، وطريقة لمعرفة هل نجحت.
5. **اختتم الاجتماع الاسترجاعي.** لخّص القرارات، واسأل باختصار كيف يمكن تحسين الاجتماع الاسترجاعي نفسه.

المشاركون:

- **الفريق**: كل من يقوم بالعمل. ويحضر المديرون بدعوة، لأن حضورهم قد يغيّر ما يرغب الناس في قوله.
- **الميسّر**: يحافظ على الوقت، ويختار الأنشطة، ويتأكد من سماع الأصوات الأهدأ. وتبديل الدور، أو استعارة ميسّر من فريق آخر، يمنع الميسّر من توجيه النتيجة.
- **بنود الإجراءات**: المخرج. وتذهب إلى لوحة الفريق أو قائمة مهامه بجانب عمل الميزات، فتتنافس على الوقت علنًا.
- **الإجراءات السابقة**: تُراجع في بداية كل اجتماع استرجاعي. والإجراء الذي لا يتحرك أبدًا بيانات أيضًا.

الاجتماع الاسترجاعي ليس [مراجعة لاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/). فالمراجعة اللاحقة تحقق في حادثة واحدة بعمق، عادةً بعد وقوعها بقليل، وقد تشمل فرقًا كثيرة. أما الاجتماع الاسترجاعي فينظر في فترة من العمل العادي لفريق واحد، وفق جدول، سواء ساء شيء أم لا. ويتشارك الاثنان روح عدم اللوم ويغذي كلٌّ منهما الآخر: كثيرًا ما تظهر دروس المراجعة اللاحقة موضوعاتٍ في الاجتماع الاسترجاعي.

## البنية

```mermaid
flowchart LR
    Work[Iteration of work] --> Stage[1. Set the stage]
    Stage --> Data[2. Gather data]
    Data --> Insight[3. Generate insights]
    Insight --> Decide[4. Decide what to do]
    Decide --> Close[5. Close]
    Close --> Actions[(Action items with owners)]
    Actions --> Work
    Actions -->|reviewed first| Stage
```

تنتهي كل دورة عمل بالمراحل الخمس. والمخرج قائمة قصيرة من الإجراءات المملوكة، تعود إلى الدورة التالية عملًا حقيقيًا. ويبدأ الاجتماع الاسترجاعي التالي بمراجعة تلك الإجراءات، فتنغلق الحلقة: يتعلم الفريق هل نجحت تجاربه، لا فقط هل كانت لديه أفكار جيدة.

## مثال

الاجتماع الاسترجاعي محادثة، لكن الفرق كثيرًا ما تحتفظ بأداة صغيرة تمنع الإجراءات من الاختفاء بصمت. تتتبع وحدة TypeScript هذه إجراءات الاجتماعات الاسترجاعية عبر الدورات، وتعلّم القديمة منها، وتبني قسم «راجع إجراءات المرة الماضية» الافتتاحي في جدول الأعمال التالي، مع خطة محددة الوقت للمراحل الخمس.

```typescript
type ActionStatus = "open" | "done" | "dropped";

export interface RetroAction {
  id: string;
  createdInSprint: number;
  description: string;
  owner: string;
  successSignal: string; // how we will know it worked
  status: ActionStatus;
  outcome?: string;
}

export interface AgendaItem {
  stage: "Set the stage" | "Gather data" | "Generate insights" | "Decide what to do" | "Close";
  minutes: number;
  activity: string;
}

const STAGE_WEIGHTS: ReadonlyArray<[AgendaItem["stage"], number]> = [
  ["Set the stage", 0.1],
  ["Gather data", 0.3],
  ["Generate insights", 0.3],
  ["Decide what to do", 0.2],
  ["Close", 0.1],
];

export class RetroLog {
  private readonly actions = new Map<string, RetroAction>();

  add(action: Omit<RetroAction, "status">): void {
    if (!action.owner.trim()) throw new Error(`Action ${action.id} needs an owner`);
    if (!action.successSignal.trim()) throw new Error(`Action ${action.id} needs a success signal`);
    this.actions.set(action.id, { ...action, status: "open" });
  }

  resolve(id: string, status: Exclude<ActionStatus, "open">, outcome: string): void {
    const action = this.actions.get(id);
    if (!action) throw new Error(`Unknown action ${id}`);
    this.actions.set(id, { ...action, status, outcome });
  }

  open(): RetroAction[] {
    return [...this.actions.values()].filter((a) => a.status === "open");
  }

  stale(currentSprint: number, maxAgeSprints = 2): RetroAction[] {
    return this.open().filter((a) => currentSprint - a.createdInSprint >= maxAgeSprints);
  }

  agenda(currentSprint: number, totalMinutes: number, gatherActivity: string): AgendaItem[] {
    const activities: Record<AgendaItem["stage"], string> = {
      "Set the stage": "Read the Prime Directive; one-word check-in",
      "Gather data": gatherActivity,
      "Generate insights": "Dot-vote the top themes; Five Whys on the top one",
      "Decide what to do": "Pick at most 2 experiments, each with an owner and a success signal",
      Close: "Summarize decisions; quick return-on-time-invested vote",
    };
    const plan = STAGE_WEIGHTS.map(([stage, weight]) => ({
      stage,
      minutes: Math.round(totalMinutes * weight),
      activity: activities[stage],
    }));

    const open = this.open();
    if (open.length > 0) {
      const stale = new Set(this.stale(currentSprint).map((a) => a.id));
      const review = open
        .map((a) => `${a.id} (${a.owner})${stale.has(a.id) ? " STALE: finish, re-plan, or drop" : ""}`)
        .join("; ");
      plan[0] = { ...plan[0], activity: `${plan[0].activity}. Review open actions: ${review}` };
    }
    return plan;
  }
}
```

وهكذا يستخدمها فريق على مدى ثلاث دورات:

```typescript
const log = new RetroLog();

// Sprint 14 retrospective
log.add({
  id: "R14-1",
  createdInSprint: 14,
  description: "Reset the staging database automatically every Sunday night",
  owner: "Priya",
  successSignal: "No 'staging is broken' messages on Monday mornings for two weeks",
});
log.add({
  id: "R14-2",
  createdInSprint: 14,
  description: "Agree that reviews are picked up within 4 working hours",
  owner: "Marco",
  successSignal: "Median time to first review under 4 hours on the team dashboard",
});

// Sprint 15 retrospective: one experiment worked
log.resolve("R14-1", "done", "Zero Monday breakages in sprint 15");

// Sprint 16 retrospective agenda, 60 minutes
for (const item of log.agenda(16, 60, "Timeline of sprint 16 with incident and deploy markers")) {
  console.log(`${item.minutes.toString().padStart(2)} min  ${item.stage}: ${item.activity}`);
}
//  6 min  Set the stage: Read the Prime Directive; one-word check-in. Review open actions: R14-2 (Marco) STALE: finish, re-plan, or drop
// 18 min  Gather data: Timeline of sprint 16 with incident and deploy markers
// 18 min  Generate insights: Dot-vote the top themes; Five Whys on the top one
// 12 min  Decide what to do: Pick at most 2 experiments, each with an owner and a success signal
//  6 min  Close: Summarize decisions; quick return-on-time-invested vote
```

خياران تصميميان يحملان الدرس. يتطلب كل إجراء مالكًا وإشارة نجاح، لأن «حسّنوا المراجعات» أمنية و«متوسط الوقت حتى المراجعة الأولى أقل من 4 ساعات» تجربة. وتُعرض الإجراءات القديمة في البداية تمامًا، فيجب على الفريق صراحة إنهاؤها، أو إعادة تخطيطها، أو إسقاطها بدلًا من ترك القائمة تنمو إلى مقبرة.

## متى تستخدمه

- يعمل الفريق بدورات أو بتدفق مستمر ويستطيع تخصيص ساعة كل أسبوعين إلى أربعة أسابيع.
- تتكرر الإحباطات نفسها بشكل غير رسمي ولا تُصلح أبدًا.
- الفريق جديد، أو تغيرت عضويته، أو تبنى ممارسة جديدة ويحتاج ضبطها.
- بعد إصدار، أو معلم، أو فترة صعبة، جلسةً أطول وأعمق تغطي مشروعًا كاملًا.
- تريد أن تأتي أفكار التحسين ممن يقومون بالعمل بدلًا من أن تُفرض من الخارج.

## متى لا تستخدمه

- مباشرة بعد حادثة إنتاج خطيرة، بديلًا عن تحقيق صحيح. نفّذ [مراجعة لاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/) أولًا؛ ويستطيع الاجتماع الاسترجاعي التقاط موضوعاتها.
- حين لا يوجد أمان نفسي وسيُستخدم الاجتماع لتوزيع اللوم. أصلح مشكلة الأمان (كثيرًا بتغيير من يحضر ومن ييسّر) قبل عقد الاجتماعات الاسترجاعية، وإلا علّمت الناس السكوت.
- حين لا يملك الفريق سلطة تغيير أي شيء يناقشه. فالاجتماعات الاسترجاعية التي لا تنتج إلا الشكاوى تولّد السخرية؛ وسّع سلطة الفريق أو صعّد بشكل منهجي.
- حين يكون الإيقاع متكررًا لدرجة أن لا شيء تغيّر منذ المرة السابقة. مدّد الفاصل بدلًا من عقد طقس فارغ.
- تقييمَ أداء للأفراد. فالملاحظات لشخص مكانها محادثة خاصة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجعل التحسين روتينيًا بدلًا من أن تقوده الأزمات | يكلف الفريق كله ساعة أو أكثر كل دورة |
| يُظهر المشكلات مبكرًا، بينما إصلاحها رخيص | الصيغ المكررة تصبح آلية وتتوقف عن إظهار القضايا الحقيقية |
| يبني ملكية مشتركة لعملية الفريق | كثيرًا ما تتجاوز الإجراءات سلطة الفريق، فتؤدي إلى الإحباط |
| التجارب الصغيرة آمنة التجربة وسهلة العكس | قد توجّه الأصوات المهيمنة النتيجة دون تيسير جيد |
| ينشئ سجلًا لما جربه الفريق وتعلمه | دون متابعة، تتكدس الإجراءات ويفقد الاجتماع مصداقيته |

التوتر المحوري بين الكلام والتغيير. الاجتماع الاسترجاعي سهل العقد وصعب الجعل مهمًا. فالقيمة كلها في الإجراءات القليلة التي ينجزها الفريق فعلًا، فاجتماع قصير بتجربة واحدة منجزة يتفوق على طويل بعشر أفكار منسية. أبقِ قائمة الإجراءات صغيرة جدًا، وضع الإجراءات على اللوحة نفسها مع عمل الميزات، وابدأ كل اجتماع استرجاعي بفحص ما حدث للإجراءات الأخيرة.

## ملاحظات التنفيذ

- **نوّع الأنشطة.** بدّل الصيغ (الخطوط الزمنية، والمركب الشراعي، ونجم البحر، وغاضب/حزين/سعيد، ومراجعة المقاييس) حتى لا يتقادم الاجتماع. وكتاب Derby وLarsen وموقع Retromat مصدران غنيان.
- **أحضر بيانات.** زمن الدورة، وتكرار النشر، وأعداد الحوادث، ونتائج [استبيان تجربة المطورين](../استبيان-تجربة-المطورين/) ترسّخ المحادثة في الحقائق لا الذاكرة.
- **قيّد العمل الجاري للتحسينات أيضًا.** إجراءان على الأكثر لكل اجتماع استرجاعي [حد عمل جارٍ](../حد-العمل-الجاري/) معقول.
- **حدّد الوقت بصرامة.** انضباط [تحديد الوقت](../تحديد-الوقت/) يبقي الاجتماع قصيرًا بما يكفي ليرغب الناس في العودة.
- **صعّد بشكل منهجي.** احتفظ بقائمة منفصلة للقضايا الخارجة عن سيطرة الفريق وأعطها لشخص يستطيع التصرف فيها، مع مواعيد.
- **الفرق البعيدة** تستطيع استخدام لوحة مشتركة عبر الإنترنت، لكن ينبغي أن تبقي الكاميرات اختيارية والمدخلات المجهولة متاحة للموضوعات الحساسة.
- **راقب الاتجاه.** إن ظهر الموضوع نفسه في ثلاثة اجتماعات استرجاعية متتالية، فالتجارب أصغر مما ينبغي، أو السبب خارج الفريق. وفي الحالتين، قل ذلك.
- **افحص عبء العمل.** الاجتماعات الاسترجاعية مكان طبيعي لملاحظة أن الفريق انجرف بعيدًا عن [الوتيرة المستدامة](../الوتيرة-المستدامة/).

## استخدامات معروفة

- يعرّف Scrum Guide الاجتماع الاسترجاعي للدورة بأنه أحد أحداث Scrum، يُعقد في نهاية كل دورة.
- يطلب المبدأ الثاني عشر من البيان الرشيق (Agile Manifesto) من الفرق التأمل على فترات منتظمة في كيفية أن تصبح أكثر فاعلية والتعديل وفقًا لذلك.
- [مراجعة ما بعد العمل](https://en.wikipedia.org/wiki/After-action_review) في جيش الولايات المتحدة ممارسة أقدم وثيقة الصلة أثّرت في الاجتماعات الاسترجاعية في البرمجيات.
- كانت الاجتماعات الاسترجاعية للمشاريع لدى Norm Kerth، الموصوفة في كتابه عام 2001، جلسات متعددة الأيام في نهاية المشاريع الكبيرة؛ واختصرتها الفرق الرشيقة إلى الشكل النبضي المتكرر.

## أنماط ذات صلة

- [المراجعة اللاحقة دون لوم](../المراجعة-اللاحقة-دون-لوم/): تحقيق خاص بحادثة؛ والاجتماع الاسترجاعي هو النظير المجدول عام الغرض.
- [الاجتماع اليومي القصير](../الاجتماع-اليومي-القصير/): الفحص اليومي للعمل؛ والاجتماع الاسترجاعي يفحص كيف يعمل الفريق.
- [الوتيرة المستدامة](../الوتيرة-المستدامة/): الاجتماعات الاسترجاعية هي حيث يُسمّى الحمل الزائد ويُعالج في أغلب الأحيان.
- [تحديد الوقت](../تحديد-الوقت/): يبقي الاجتماع الاسترجاعي ومراحله محدودة.
- [تعريف الإنجاز](../تعريف-الإنجاز/): كثيرًا ما يُنقّح إجراءً استرجاعيًا حين تتكرر مشكلات الجودة.
- [حد العمل الجاري](../حد-العمل-الجاري/): ينطبق على إجراءات التحسين بقدر ما ينطبق على الميزات.
- [استبيان تجربة المطورين](../استبيان-تجربة-المطورين/): يوفر البيانات لمرحلة جمع البيانات.

## المراجع وقراءات إضافية

- Norman L. Kerth، *Project Retrospectives: A Handbook for Team Reviews*، Dorset House، 2001. مصدر التوجيه الأساسي.
- Esther Derby وDiana Larsen، *Agile Retrospectives: Making Good Teams Great*، Pragmatic Bookshelf، 2006. <https://pragprog.com/titles/dlret/agile-retrospectives/>
- Esther Derby وDiana Larsen وDavid Horowitz، *Agile Retrospectives, Second Edition: A Practical Guide for Catalyzing Team Learning and Improvement*، Pragmatic Bookshelf، 2024. <https://pragprog.com/titles/dlret2/agile-retrospectives-second-edition/>
- Ken Schwaber وJeff Sutherland، *The Scrum Guide*، 2020. انظر «Sprint Retrospective». <https://scrumguides.org/scrum-guide.html>
- Kent Beck وآخرون، «Principles behind the Agile Manifesto»، 2001. <https://agilemanifesto.org/principles.html>
- Retrospective Wiki، «The Prime Directive». <https://retrospectivewiki.org/index.php?title=The_Prime_Directive>
- Amy C. Edmondson، *The Fearless Organization*، Wiley، 2018. عن الأمان النفسي في الفرق.
- Wikipedia، «Retrospective». <https://en.wikipedia.org/wiki/Retrospective>
