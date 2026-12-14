---
title: الاجتماع اليومي القصير
slug: الاجتماع-اليومي-القصير
category: organizational
kind: pattern
summary: اجتماع قصير في الوقت نفسه كل يوم يفحص فيه الفريق التقدم نحو هدفه، ويرصد العوائق، ويعيد تخطيط يوم العمل التالي معًا.
aliases:
  - الاجتماع اليومي القصير
  - Daily Scrum
  - الاجتماع اليومي السريع
  - اجتماع الوقوف
  - Daily Stand-Up
  - Daily huddle
  - Stand-up meeting
tags:
  - agile
  - scrum
  - extreme-programming
  - team-practices
  - coordination
related:
  - الاجتماع-الاسترجاعي
  - تحديد-الوقت
  - حد-العمل-الجاري
  - قصة-المستخدم
  - البرمجة-الثنائية
  - الفريق-متعدد-الوظائف
  - إدارة-الفطر
---
# الاجتماع اليومي القصير

## ملخص

الاجتماع اليومي القصير اجتماع مدته 15 دقيقة على الأكثر، يُعقد في الوقت نفسه كل يوم عمل، ينظر فيه من يقومون بالعمل إلى تقدمهم نحو الهدف الحالي ويتفقون على ما يفعلونه بعد ذلك. وغرضه التنسيق بين الأقران، لا الإبلاغ إلى مدير. وتُسمّى المشكلات في الاجتماع وتُحل بعده مباشرة بواسطة الأشخاص القلائل الذين يلزم إشراكهم.

## أسماء أخرى

Daily Scrum (اسم Scrum Guide)؛ والاجتماع اليومي السريع (daily huddle)؛ و[اجتماع الوقوف](https://en.wikipedia.org/wiki/Stand-up_meeting) (stand-up meeting). ويأتي الاسم من عادة الوقوف، التي تبقي الاجتماع قصيرًا لأن لا أحد يريد الوقوف طويلًا.

## الغرض

إبقاء الفريق متوافقًا على هدف مشترك يومًا بيوم، وإظهار العوائق في غضون يوم من ظهورها، وتمكين الفريق من إعادة تخطيط عمله بنفسه كثيرًا، بأقل كلفة ممكنة من الوقت.

## المشكلة

يبني فريق من ستة تدفق إرجاع جديدًا لمتجر إلكتروني. اختار كل مطور تذكرة ويعمل عليها وسماعاته على أذنيه. ويوم الاثنين، تكتشف Aisha أن واجهة الاسترداد البرمجية التي تعتمد عليها تعيد المبالغ بوحدة عملة مختلفة عن المتوقع. فتفترض أن فريق المنصة سيصلحها وتلتف حولها. ويوم الأربعاء، ينهي Ben شاشة طباعة الملصقات ويبدأ شيئًا جديدًا، دون أن يعرف أن Chen عالق منذ يومين ينتظر صيغة الملصق، وهو سؤال كان Ben يستطيع الإجابة عنه في دقيقة. ويوم الخميس يطلب المدير تحديث حالة، فيكتب الجميع فقرة في المحادثة، ولا يقرأ أحد فقرات الآخرين.

بحلول الجمعة، ثلاثة أشخاص معطلون بطرق كان زميل آخر يستطيع فك تعطيلها، وشخصان بنيا نسختين غير متوافقتين من الدالة المساعدة نفسها، وهدف الدورة في خطر. لم يفعل أحد شيئًا خاطئًا. ببساطة لم يكن لدى الفريق لحظة منتظمة للنظر في العمل معًا.

## السياق والقوى المؤثرة

- **المشكلات أرخص في يوم ظهورها.** العائق المكتشف في اليوم الأول يكلف ساعة؛ والمكتشف في اليوم الرابع يكلف الدورة.
- **الفرق لا تنظم نفسها إلا إن تشاركت صورة.** لتقرير من يلتقط ماذا، يحتاج الجميع رؤية اللوحة كلها.
- **الاجتماعات مكلفة.** ستة أشخاص لـ30 دقيقة ثلاث ساعات عمل يوميًا، أي يومان تقريبًا أسبوعيًا.
- **المقاطعات تكسر التركيز.** اجتماع في منتصف الصباح يقسمه إلى كتلتين قصيرتين أقل فائدة.
- **الإبلاغ عن الحالة يزاحم التعاون.** حين يتحدث الناس إلى مدير، يبررون وقتهم بدلًا من طلب المساعدة.
- **الفرق البعيدة والموزعة تفقد الوعي المحيط.** دون غرفة مشتركة، لا يسمع أحد عرضًا أن زميلًا عالق.

## الحل

اعقد اجتماعًا قصيرًا محدد الوقت كل يوم عمل في الوقت والمكان نفسيهما (أو مكالمة الفيديو نفسها)، للأشخاص الذين يقومون بالعمل نحو هدف مشترك. وأبقه 15 دقيقة حتى إن كان الفريق كبيرًا. وركّزه على العمل والهدف، لا على نشاط الأفراد.

في الصيغة الكلاسيكية، من Scrum المبكر، يجيب كل شخص عن ثلاثة أسئلة: ماذا فعلت أمس مما ساعدنا نحو الهدف، وماذا سأفعل اليوم، وما الذي يعترض طريقي. وأسقط Scrum Guide لعام 2020 الأسئلة الإلزامية وذكر الغرض ببساطة: فحص التقدم نحو هدف الدورة وتكييف الخطة. وتفضّل فرق كثيرة ذات خبرة **المرور على اللوحة**: المرور على بنود العمل من العمود الأيمن (الأقرب إلى الإنجاز) إلى الأيسر، مع السؤال عما يحتاجه كل بند ليتقدم. والمرور على اللوحة يبقي الانتباه على إنهاء العمل بدلًا مما كان كل شخص مشغولًا به، ويكشف البنود التي لم يلمسها أحد.

المشاركون:

- **المطورون**: كل من يقوم بالعمل نحو الهدف، بمن فيهم المختبِرون والمصممون في [الفريق متعدد الوظائف](../الفريق-متعدد-الوظائف/). وهم يملكون الاجتماع.
- **الميسّر**: كثيرًا Scrum Master أو قائد الفريق في البداية، ثم يُبدّل لاحقًا. يبقي الاجتماع ضمن الصندوق الزمني وينقل النقاشات الطويلة إلى ما بعد الاجتماع.
- **اللوحة**: مادية أو رقمية، تُظهر كل بند جارٍ وحالته. وهي جدول الأعمال.
- **المراقبون**: مالكو المنتج، والمديرون، وأصحاب المصلحة يجوز لهم الاستماع، لكن الاجتماع ليس لهم.

القاعدة الأكثر فائدة: **سمِّه الآن، وحلّه بعد**. حين يحتاج موضوع أكثر من جملة أو اثنتين، يقول أحدهم «لنتناول ذلك بعد»، ولا يبقى إلا المعنيون. فالاجتماع القصير جدول التوجيه؛ والمحادثات اللاحقة هي حيث يُنجز العمل.

قارن هذا بـ[الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/)، الذي يحدث كل دورة وينظر في كيف يعمل الفريق. أما الاجتماع اليومي القصير فينظر في العمل نفسه فقط، ويومًا واحدًا إلى الأمام فقط.

## البنية

```mermaid
sequenceDiagram
    participant T as Team
    participant B as Board
    participant F as Facilitator
    F->>T: Start on time (15 min timebox)
    loop Each column, right to left
        T->>B: What does this item need to move?
        B-->>T: Blocked, aging, or unowned items stand out
        T->>F: "Take it after" for longer topics
    end
    F->>T: Recap the goal, blockers, and follow-ups
    Note over T: Stand-up ends
    T->>T: Small follow-up huddles with only the people involved
```

يبدأ الميسّر في الوقت المحدد بغض النظر عمن غاب. ويمر الفريق على اللوحة من البنود الأقرب إلى الإنجاز، لأن إنهاء العمل يساوي أكثر من بدئه. وتبرز البنود المعطلة، والبنود التي بقيت في عمود واحد أطول مما ينبغي، والبنود بلا مالك، وتحصل على خطوة تالية مسمّاة. وكل ما يحتاج نقاشًا يُركن لاجتماع متابعة سريع. وينتهي الاجتماع بتلخيص قصير للهدف ومن يساعد من.

## مثال

الاجتماع نفسه لا يحتاج كودًا، لكن فرقًا كثيرة تولّد عرض «مرور على اللوحة» من متتبعها للتحضير له. يقرأ سكربت TypeScript هذا بنود العمل، ويرتبها كما يفعل المرور على اللوحة، ويبرز ما يستحق الانتباه: البنود المعطلة، والبنود التي تقادمت فيما وراء زمن الدورة المعتاد للفريق، والأعمدة التي تجاوزت [حد العمل الجاري](../حد-العمل-الجاري/).

```typescript
type Column = "Ready" | "In progress" | "In review" | "Testing" | "Done";

interface WorkItem {
  key: string;
  title: string;
  column: Column;
  assignees: string[];
  enteredColumnAt: Date;
  blockedReason?: string;
}

interface BoardPolicy {
  columnOrder: Column[]; // left to right
  wipLimits: Partial<Record<Column, number>>;
  agingThresholdDays: Partial<Record<Column, number>>;
}

interface WalkLine {
  key: string;
  column: Column;
  flags: string[];
  prompt: string;
}

const DAY_MS = 86_400_000;

export function prepareBoardWalk(items: WorkItem[], policy: BoardPolicy, now = new Date()): {
  lines: WalkLine[];
  columnWarnings: string[];
} {
  const active = items.filter((i) => i.column !== "Done");
  const rightToLeft = [...policy.columnOrder].reverse();

  const columnWarnings = rightToLeft.flatMap((column) => {
    const limit = policy.wipLimits[column];
    const count = active.filter((i) => i.column === column).length;
    return limit !== undefined && count > limit
      ? [`${column} has ${count} items (limit ${limit}): who can help finish one before starting more?`]
      : [];
  });

  const lines = rightToLeft.flatMap((column) =>
    active
      .filter((i) => i.column === column)
      .sort((a, b) => a.enteredColumnAt.getTime() - b.enteredColumnAt.getTime())
      .map((item): WalkLine => {
        const flags: string[] = [];
        const ageDays = Math.floor((now.getTime() - item.enteredColumnAt.getTime()) / DAY_MS);
        const threshold = policy.agingThresholdDays[column];
        if (item.blockedReason) flags.push(`BLOCKED: ${item.blockedReason}`);
        if (threshold !== undefined && ageDays > threshold) flags.push(`AGING: ${ageDays}d in ${column}`);
        if (item.assignees.length === 0 && column !== "Ready") flags.push("NO OWNER");
        const prompt = item.blockedReason
          ? "Who can unblock this today?"
          : flags.length > 0
            ? "What is the next step, and does anyone need to pair on it?"
            : "Anything needed to move this right?";
        return { key: item.key, column, flags, prompt };
      }),
  );

  return { lines, columnWarnings };
}
```

يشغّله قائد الفريق، أو روبوت في محادثة الفريق، قبل الاجتماع ببضع دقائق:

```typescript
const now = new Date("2026-03-12T09:20:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY_MS);

const policy: BoardPolicy = {
  columnOrder: ["Ready", "In progress", "In review", "Testing", "Done"],
  wipLimits: { "In progress": 3, "In review": 2 },
  agingThresholdDays: { "In progress": 3, "In review": 1, Testing: 2 },
};

const items: WorkItem[] = [
  { key: "RET-41", title: "Print return label", column: "Testing", assignees: ["Ben"], enteredColumnAt: daysAgo(1) },
  { key: "RET-38", title: "Refund to original payment", column: "In review", assignees: ["Aisha"], enteredColumnAt: daysAgo(2) },
  { key: "RET-44", title: "Return reason picker", column: "In progress", assignees: ["Chen"], enteredColumnAt: daysAgo(4),
    blockedReason: "waiting on label format" },
  { key: "RET-45", title: "Email confirmation", column: "In progress", assignees: [], enteredColumnAt: daysAgo(1) },
  { key: "RET-46", title: "Restocking rules", column: "In progress", assignees: ["Dana"], enteredColumnAt: daysAgo(0) },
  { key: "RET-47", title: "Admin returns list", column: "In progress", assignees: ["Eli"], enteredColumnAt: daysAgo(0) },
];

const walk = prepareBoardWalk(items, policy, now);
walk.columnWarnings.forEach((w) => console.log(`! ${w}`));
for (const line of walk.lines) {
  console.log(`${line.column.padEnd(12)} ${line.key}  ${line.flags.join(", ") || "-"}  -> ${line.prompt}`);
}
// ! In progress has 4 items (limit 3): who can help finish one before starting more?
// Testing      RET-41  -  -> Anything needed to move this right?
// In review    RET-38  AGING: 2d in In review  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-44  BLOCKED: waiting on label format, AGING: 4d in In progress  -> Who can unblock this today?
// In progress  RET-45  NO OWNER  -> What is the next step, and does anyone need to pair on it?
// In progress  RET-46  -  -> Anything needed to move this right?
// In progress  RET-47  -  -> Anything needed to move this right?
```

في الاجتماع، يؤدي المخرج العمل الذي كان يُقصد بالأسئلة الثلاثة أداؤه، وبشكل أفضل. يرى Ben أن Chen معطل بسبب صيغة الملصق التي أنهاها للتو فيتفقان على الحديث بعد الاجتماع مباشرة. ويلتقط أحدهم المراجعة التي انتظرت يومين، قبل أن يبدأ أحد شيئًا جديدًا. وبند البريد بلا مالك إما يُطالب به أو يُعاد إلى Ready. ويستغرق المرور كله أقل من عشر دقائق، ولم يضطر أحد لسرد نشاط الأمس.

## متى تستخدمه

- يتشارك فريق من نحو ثلاثة إلى عشرة أشخاص هدفًا للأيام أو الأسابيع التالية ويعتمد كلٌّ منهم على عمل الآخرين.
- بنود العمل صغيرة بما يكفي ليكون تقدم يوم مرئيًا.
- يُتوقع من الفريق تنظيم نفسه: تقرير من يفعل ماذا بعد ذلك فيما بينهم.
- الفريق موزع ويفتقد الوعي المحيط لغرفة مشتركة.
- الفريق جديد أو العمل متقلب، فتتغير الخطط يوميًا.

## متى لا تستخدمه

- «الفريق» مجموعة أشخاص يعملون على أشياء غير مترابطة. فلن ينتج اجتماع يومي إلا سرد حالات؛ ويكفي تزامن أسبوعي أو تحديث غير متزامن.
- تريد الإدارة تقرير حالة يوميًا. استخدم لوحة معلومات؛ فتحويل الاجتماع القصير إلى إبلاغ يدمر غرضه ويعلّم الناس قول «لا عوائق».
- يتعاون الفريق أصلًا باستمرار، مثلًا في تبديلات [البرمجة الثنائية](../البرمجة-الثنائية/) أو البرمجة الجماعية بدوام كامل، ويتشارك لوحة واحدة في غرفة واحدة. فقد لا يضيف الاجتماع القصير إلا قليلًا؛ جرّب واحدًا أقصر أو أسقطه وانظر هل يُفتقد شيء.
- تجعل المناطق الزمنية موعدًا مشتركًا مستحيلًا دون أن ينضم أحد ليلًا. استخدم تسجيلًا مكتوبًا غير متزامن، والتقوا بشكل متزامن أقل.
- يستمر الاجتماع روتينيًا 30 دقيقة أو أكثر ولن يفرض أحد الصندوق الزمني. أصلح ذلك أولًا، وإلا تجاوزت الكلفة الفائدة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تظهر العوائق في غضون يوم | يقاطع العمل المركّز كل يوم، كثيرًا في وقت سيئ |
| يبقي الجميع متوافقين على الهدف المشترك | يتدهور بسهولة إلى إبلاغ حالة لمدير |
| يتيح للفريق إعادة تخطيط عمله بنفسه كثيرًا | قد يكون الإيقاع اليومي متكررًا أكثر من اللازم للعمل البطيء الحركة |
| يبني عادات الفريق في طلب المساعدة وعرضها | تتسلل النقاشات الطويلة وتفجّر الصندوق الزمني |
| كلفة منخفضة حين يبقى 15 دقيقة | محرج عبر المناطق الزمنية؛ ويتضايق أحدهم دائمًا |

التوتر المحوري بين التوافق والتركيز. نقطة تواصل يومية أرخص طريقة لإبقاء فريق متزامنًا، وكل دقيقة منها دقيقة من انتباه الجميع. ولا يستحق الاجتماع كلفته إلا إن بقي قصيرًا، وبقي على العمل، وأطلق تعاونًا حقيقيًا بعده. وإن غادر الناس الاجتماع دون أن يتعلموا شيئًا احتاجوه، فغيّر الصيغة (مرّ على اللوحة، واقطع الدوران على الأفراد) قبل أن تقرر أن الممارسة لا تعمل.

## ملاحظات التنفيذ

- **الوقت نفسه، والمكان نفسه، والبدء في الموعد.** تتيح قابلية التنبؤ للناس تخطيط وقت التركيز حوله. ويلحق المتأخرون بعد ذلك.
- **اختر الوقت عمدًا.** قبيل الغداء أو بعد استراحة طبيعية يقاطع أقل من منتصف الصباح.
- **تحدث إلى الفريق، لا إلى القائد.** الميسّر الذي يقف جانبًا، أو الميسّر المتناوب، يساعد على كسر عادة الإبلاغ إلى الأعلى.
- **مرّ على اللوحة.** من اليمين إلى اليسار، بندًا بندًا، مع [حد عمل جارٍ](../حد-العمل-الجاري/) يجعل «ساعد على الإنهاء قبل البدء» الافتراض.
- **اركن كل ما هو طويل.** احتفظ بقائمة مرئية للمتابعات ونفّذها مباشرة بعد ذلك مع المعنيين فقط.
- **انتبه لـ«لا عوائق» كل يوم.** تعني عادةً أن الناس لا يشعرون بالأمان لإثارة المشكلات، أو أن الاجتماع علني أكثر من اللازم. أثرها في [الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/) التالي.
- **أبقه ضمن انضباط [تحديد الوقت](../تحديد-الوقت/).** إن لم تكفِ 15 دقيقة، فقد يكون الفريق أكبر مما ينبغي أو البنود أكبر مما ينبغي؛ فكّر في تقسيم أيهما.
- **البدائل غير المتزامنة** تنجح للفرق الموزعة حين تكون التحديثات المكتوبة قصيرة، ومرتبطة ببنود اللوحة، وتُقرأ فعلًا. وتفقد الأخذ والرد السريع، فاقرنها بمكالمة حية بضع مرات أسبوعيًا.

## استخدامات معروفة

- يعرّف Scrum Guide الـDaily Scrum بأنه حدث من 15 دقيقة لمطوري فريق Scrum.
- تبنت فرق البرمجة القصوى الاجتماع اليومي القصير مبكرًا، وما زال جزءًا قياسيًا من يوم معظم فرق XP وScrum.
- تعقد فرق Kanban عادةً اجتماعًا يوميًا قصيرًا يتمحور حول اللوحة وتدفقها لا حول الأفراد.
- يفهرس مقال Jason Yip واسع الاستشهاد على martinfowler.com أنماط الاجتماعات القصيرة وأنماطها المضادة المجموعة من فرق كثيرة.

## أنماط ذات صلة

- [الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/): يفحص كيف يعمل الفريق كل دورة؛ والاجتماع اليومي القصير يفحص العمل كل يوم.
- [تحديد الوقت](../تحديد-الوقت/): حد الـ15 دقيقة هو ما يبقي الاجتماع القصير رخيصًا.
- [حد العمل الجاري](../حد-العمل-الجاري/): يجعل المرور على اللوحة يسأل «من يستطيع المساعدة على إنهاء هذا» بدلًا من «ماذا ستبدأ».
- [قصة المستخدم](../قصة-المستخدم/): القصص الصغيرة تجعل التقدم اليومي مرئيًا بما يكفي لمناقشته.
- [البرمجة الثنائية](../البرمجة-الثنائية/): الاجتماع القصير لحظة طبيعية لتقرير الأزواج أو تبديلها.
- [الفريق متعدد الوظائف](../الفريق-متعدد-الوظائف/): شكل الفريق الذي يستطيع حل معظم العوائق دون مغادرة الغرفة.
- [إدارة الفطر](../إدارة-الفطر/): النمط المضاد المحروم من المعلومات الذي يقاومه الاجتماع القصير السليم.

## المراجع وقراءات إضافية

- Ken Schwaber وJeff Sutherland، *The Scrum Guide*، 2020. انظر «Daily Scrum». <https://scrumguides.org/scrum-guide.html>
- Jason Yip، «It's Not Just Standing Up: Patterns for Daily Standup Meetings»، martinfowler.com، 2016. <https://martinfowler.com/articles/itsNotJustStandingUp.html>
- Kent Beck وCynthia Andres، *Extreme Programming Explained: Embrace Change*، الطبعة الثانية، Addison-Wesley، 2004.
- Ken Schwaber وMike Beedle، *Agile Software Development with Scrum*، Prentice Hall، 2001.
- David J. Anderson، *Kanban: Successful Evolutionary Change for Your Technology Business*، Blue Hole Press، 2010.
- Wikipedia، «Stand-up meeting». <https://en.wikipedia.org/wiki/Stand-up_meeting>
- Wikipedia، «Scrum (software development)». <https://en.wikipedia.org/wiki/Scrum_(software_development)>
