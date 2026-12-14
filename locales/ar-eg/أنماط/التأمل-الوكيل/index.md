---
title: التأمل (الوكيل)
slug: التأمل-الوكيل
category: ai-and-ml
kind: pattern
summary: اجعل نموذجًا لغويًا ينقد محاولته بنفسه، مستخدمًا التغذية الراجعة من الاختبارات أو الفحوص حيثما أمكن، وأدخل ذلك النقد في محاولة منقحة.
aliases:
  - التأمل
  - التأمل الذاتي
  - النقد الذاتي
  - التنقيح الذاتي
  - Reflection
  - Self-Reflection
  - Self-Critique
  - Self-Refine
  - Reflexion
tags:
  - llm
  - agents
  - self-correction
  - evaluation
related:
  - المقيِّم-والمحسِّن
  - نموذج-اللغة-الكبير-حَكَمًا
  - الوكيل-المستقل
  - react
  - ذاكرة-الوكيل
  - المطالبة-بسلسلة-التفكير
  - الانعكاس
---
# التأمل (الوكيل)

## ملخص

في نمط التأمل، ينتج [نموذج لغة كبير](https://en.wikipedia.org/wiki/Large_language_model) (LLM) محاولة، ثم يفحص تلك المحاولة ويكتب نقدًا لما هو خطأ وكيف يُصلح، ثم ينتج محاولة منقحة مسترشدة بالنقد. وتتكرر الحلقة حتى ينجح العمل أو يُبلغ حد. وينجح التأمل أفضل حين يكون النقد مرتكزًا على تغذية راجعة حقيقية، مثل الاختبارات الفاشلة، أو أخطاء المدققات، أو مخرج الأدوات، لا على رأي النموذج في نفسه.

## أسماء أخرى

التأمل الذاتي (Self-reflection)، والنقد الذاتي (self-critique)، وSelf-Refine، وReflexion. وهذه الصفحة عن وكلاء النماذج اللغوية. ولا علاقة لها بـ[الانعكاس](../الانعكاس/) بالمعنى المعماري (برنامج يفحص بنيته ويعدّلها وقت التشغيل)، الذي يشاركها الاسم بالإنجليزية (Reflection).

## الغرض

تحسين جودة مخرجات النموذج في مهام ذات أخطاء قابلة للفحص بتحويل كل محاولة فاشلة إلى دروس صريحة مكتوبة تستطيع المحاولة التالية استخدامها، دون إعادة تدريب النموذج.

## المشكلة

يستخدم فريق توظيف في مستشفى نموذجًا لصياغة جداول مناوبات الممرضين الأسبوعية من قائمة قيود: حد أدنى من الموظفين لكل مناوبة، ولا يعمل أحد أكثر من خمس مناوبات، و11 ساعة راحة على الأقل بين المناوبات، وممرض مسؤول في كل مناوبة ليلية، والأيام المطلوبة إجازةً. وفي المحاولة الأولى ينتج النموذج جدولًا يبدو جيدًا ويخالف ثلاث قواعد: ممرضة مجدولة لمناوبة ليلية تليها مناوبة مبكرة (تسع ساعات راحة)، وليلة الثلاثاء بلا ممرض مسؤول، وشخص طلب إجازة السبت يعمل فيه.

الطلب مجددًا من الصفر نادرًا ما يساعد: الجدول الجديد يصلح بعض المشكلات ويُدخل أخرى، لأن لا شيء يخبر النموذج بما ساء في المرة الماضية. وسؤال النموذج «هل أنت متأكد؟» يساعد أقل: كثيرًا ما يعتذر ويغيّر تعيينات صحيحة، أو يعلن صحة الجدول المكسور. وما ينجح هو ما يفعله المجدول البشري: افحص المسودة مقابل القواعد، وسمِّ المخالفات المحددة، وفكّر في سبب حدوثها («ملأت المناوبات الليلية أخيرًا، بعد أن استُنفد الممرضون المسؤولون»)، وأعد المسودة مع هذا الدرس في الذهن.

## السياق والقوى المؤثرة

- **المسودات الأولى كثيرًا ما تكون قريبة لكن خاطئة.** كثيرًا ما تصيب النماذج معظم المهمة المقيدة وتخطئ في تفاصيل قليلة.
- **جودة التغذية الراجعة تتفاوت كثيرًا.** الاختبار الفاشل أو فاحص القيود دقيق؛ ورأي النموذج في عمله دليل ضعيف.
- **النماذج تستطيع إصلاح الأخطاء التي تُخبر بها.** حين يُعطى خطأ ملموس، يصححه النموذج عادةً.
- **النماذج ضعيفة في إيجاد أخطائها دون مساعدة.** وجد بحث Huang وزملائه أن التصحيح الذاتي الداخلي في مهام الاستدلال، بلا تغذية راجعة خارجية، كثيرًا ما لا يساعد وأحيانًا يضر.
- **كل تكرار يكلف استدعاء نموذج** ويضيف زمن استجابة.
- **الدروس قد تنتقل.** الدرس المتعلَّم في مهمة («جدول الليالي أولًا») كثيرًا ما ينطبق على التالية.

## الحل

غلّف التوليد في حلقة من المحاولة، والتقييم، والتأمل، والمراجعة:

1. **حاول.** ينتج النموذج الفاعل حلًا.
2. **قيّم.** افحص المحاولة بأفضل إشارة متاحة: مدققات حتمية، أو اختبارات وحدات، أو مترجم، أو نتائج أدوات، أو، حين لا يوجد ما هو أفضل، مطالبة ناقد أو [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/).
3. **تأمّل.** أعطِ النموذج المحاولة والتقييم، واطلب منه كتابة تشخيص قصير: ما الذي ساء، ولماذا، وماذا يفعل بشكل مختلف. والتأمل نص، لا حل جديد.
4. **راجع.** شغّل الفاعل مجددًا بالمهمة، والمحاولة السابقة، والتأملات حتى الآن.
5. **توقف** حين ينجح التقييم، أو حين يتوقف التقييم عن التحسن، أو بعد عدد ثابت من الجولات.

المشاركون:

- **الفاعل**: النموذج الذي ينتج المحاولات.
- **المقيِّم**: أي شيء يحكم على محاولة. ومثاليًا خارجي وحتمي.
- **المتأمِّل**: النموذج (كثيرًا النموذج نفسه، بمطالبة مختلفة) الذي يحوّل نتائج التقييم إلى دروس.
- **ذاكرة التأمل**: الدروس المتراكمة، المحفوظة لبقية الحلقة وأحيانًا محفوظة للمهام المستقبلية ([ذاكرة الوكيل](../ذاكرة-الوكيل/)).
- **المتحكم**: الحلقة، وقاعدة التوقف، وحد التكرار.

ورقتان مؤثرتان تحددان المجال. يستخدم Self-Refine (Madaan وزملاؤه) النموذج نفسه للتوليد، وإعطاء نفسه تغذية راجعة، والتنقيح، ضمن مهمة واحدة. ويجعل Reflexion (Shinn وزملاؤه) الوكيل يكتب تأملات لفظية بعد التجارب الفاشلة، مستخدمًا إشارات مثل نتائج الاختبارات، ويحفظها في ذاكرة حلقية حتى تتحسن التجارب اللاحقة: نوع من [التعلم المعزز](https://en.wikipedia.org/wiki/Reinforcement_learning) يُنفَّذ باللغة الطبيعية بدلًا من تحديثات الأوزان.

كيف يختلف هذا عن [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/)؟ المقيِّم والمحسِّن سير عمل بدورين متمايزين (نموذج يولّد، وآخر يقيّم ويعيد تغذية راجعة) وتركيزه حلقة التغذية الراجعة بينهما. ويتمحور التأمل حول كتابة الوكيل تشخيصه بنفسه وحمل تلك الدروس إلى الأمام. وعمليًا يمتزجان، وتستخدم أنظمة كثيرة الاثنين: مقيِّم خارجي يوفر الحقائق، والوكيل يتأمل فيها.

## البنية

```mermaid
flowchart TD
    Task[Task] --> Act[Actor: produce attempt]
    Mem[(Reflection memory)] --> Act
    Act --> Eval[Evaluator: tests, validators, critic]
    Eval -->|passes| Done[Return attempt]
    Eval -->|fails| Refl[Reflector: diagnose and write lesson]
    Refl --> Mem
    Refl --> Limit{Rounds left?}
    Limit -->|yes| Act
    Limit -->|no| Best[Return best attempt with remaining issues]
```

المقيِّم يقرر؛ والمتأمِّل يشرح؛ والفاعل يحسّن. وتتدفق الدروس إلى الذاكرة، فترى المحاولة التالية كل تشخيص سابق، لا قائمة الأخطاء الأخيرة فقط. وتحتفظ الحلقة بأفضل محاولة رأتها حتى الآن، لأن المراجعة ليست مضمونة أن تكون أفضل.

## مثال

يستخدم مولّد الجداول مدققًا حتميًا مقيِّمًا له، وهو أقوى أشكال النمط. وتُحفظ الدروس التي ساعدت للأسابيع المستقبلية.

```typescript
interface Nurse { id: string; name: string; isChargeNurse: boolean; daysOff: string[] }
interface ShiftDef { id: string; date: string; kind: "early" | "late" | "night"; start: string; end: string; minStaff: number }
interface Assignment { shiftId: string; nurseIds: string[] }
type Roster = Assignment[];

interface Violation { rule: string; detail: string }

interface Llm {
  json<T>(system: string, user: string): Promise<T>;
  text(system: string, user: string): Promise<string>;
}

interface LessonStore {
  recent(topic: string, limit: number): Promise<string[]>;
  save(topic: string, lesson: string): Promise<void>;
}

const HOUR = 3_600_000;

export function validateRoster(roster: Roster, nurses: Nurse[], shifts: ShiftDef[]): Violation[] {
  const violations: Violation[] = [];
  const byId = new Map(shifts.map((s) => [s.id, s]));
  const perNurse = new Map<string, ShiftDef[]>();

  for (const shift of shifts) {
    const assigned = roster.find((a) => a.shiftId === shift.id)?.nurseIds ?? [];
    if (assigned.length < shift.minStaff) {
      violations.push({ rule: "min-staff", detail: `${shift.id} has ${assigned.length}, needs ${shift.minStaff}` });
    }
    if (shift.kind === "night" && !assigned.some((id) => nurses.find((n) => n.id === id)?.isChargeNurse)) {
      violations.push({ rule: "charge-nurse", detail: `${shift.id} has no charge nurse` });
    }
    for (const id of assigned) {
      const nurse = nurses.find((n) => n.id === id);
      if (!nurse) violations.push({ rule: "unknown-nurse", detail: `${id} on ${shift.id}` });
      else if (nurse.daysOff.includes(shift.date)) violations.push({ rule: "day-off", detail: `${nurse.name} requested ${shift.date} off` });
      perNurse.set(id, [...(perNurse.get(id) ?? []), shift]);
    }
  }

  for (const [id, worked] of perNurse) {
    if (worked.length > 5) violations.push({ rule: "max-shifts", detail: `${id} works ${worked.length} shifts` });
    const ordered = [...worked].sort((a, b) => Date.parse(a.start) - Date.parse(b.start));
    for (let i = 1; i < ordered.length; i++) {
      const rest = (Date.parse(ordered[i].start) - Date.parse(ordered[i - 1].end)) / HOUR;
      if (rest < 11) violations.push({ rule: "rest", detail: `${id}: ${rest}h between ${ordered[i - 1].id} and ${ordered[i].id}` });
    }
  }
  // Every assignment must reference a real shift.
  for (const a of roster) if (!byId.has(a.shiftId)) violations.push({ rule: "unknown-shift", detail: a.shiftId });
  return violations;
}

export async function draftRoster(
  llm: Llm,
  lessons: LessonStore,
  nurses: Nurse[],
  shifts: ShiftDef[],
  maxRounds = 4,
): Promise<{ roster: Roster; violations: Violation[]; rounds: number }> {
  const task = `Nurses:\n${JSON.stringify(nurses)}\nShifts:\n${JSON.stringify(shifts)}`;
  const pastLessons = await lessons.recent("roster", 5);
  const reflections: string[] = [];
  let best: { roster: Roster; violations: Violation[] } | undefined;
  let previous: { roster: Roster; violations: Violation[] } | undefined;

  for (let round = 1; round <= maxRounds; round++) {
    const roster = await llm.json<Roster>(
      "Produce a weekly nurse roster as JSON: [{shiftId, nurseIds}]. Rules: minimum staff per shift, " +
        "max 5 shifts per nurse, at least 11 hours rest between shifts, a charge nurse on every night shift, " +
        "respect requested days off.\n" +
        (pastLessons.length ? `Lessons from earlier weeks:\n- ${pastLessons.join("\n- ")}\n` : "") +
        (reflections.length ? `Your reflections on failed attempts this week:\n- ${reflections.join("\n- ")}` : ""),
      previous ? `${task}\nPrevious attempt:\n${JSON.stringify(previous.roster)}` : task,
    );

    const violations = validateRoster(roster, nurses, shifts);
    if (!best || violations.length < best.violations.length) best = { roster, violations };
    if (violations.length === 0) {
      // Keep the lesson that unlocked success for future weeks.
      if (reflections.length > 0) await lessons.save("roster", reflections[reflections.length - 1]);
      return { roster, violations, rounds: round };
    }

    const reflection = await llm.text(
      "You review a failed roster. In at most three sentences, explain the root cause of these violations " +
        "and give a concrete strategy for the next attempt. Do not write a roster.",
      `Violations:\n${violations.map((v) => `${v.rule}: ${v.detail}`).join("\n")}\n` +
        `Earlier reflections:\n${reflections.join("\n") || "none"}`,
    );
    reflections.push(reflection);
    previous = { roster, violations };
  }
  // Out of rounds: return the best attempt and its remaining problems for a human scheduler.
  return { ...best!, rounds: maxRounds };
}
```

استخدامه:

```typescript
declare const llm: Llm;
declare const lessonStore: LessonStore;
declare function loadWeek(ward: string, weekStart: string): Promise<{ nurses: Nurse[]; shifts: ShiftDef[] }>;

const { nurses, shifts } = await loadWeek("ward-4b", "2026-12-14");
const result = await draftRoster(llm, lessonStore, nurses, shifts);

if (result.violations.length === 0) {
  console.log(`Valid roster after ${result.rounds} round(s).`);
} else {
  console.warn(`Best draft still has ${result.violations.length} issue(s); sending to the scheduler for review.`);
  result.violations.forEach((v) => console.warn(` - ${v.rule}: ${v.detail}`));
}
```

تشغيل نموذجي: الجولة الأولى تخالف قاعدتي الراحة والممرض المسؤول؛ ويقول التأمل «عيّنت المناوبات الليلية أخيرًا، بعد وضع الممرضين المسؤولين في مناوبات نهارية؛ عيّن الممرضين المسؤولين لليالي أولًا، ثم املأ الأيام، مع فحص فجوات الراحة»؛ وتنجح الجولة الثانية، وتُحفظ تلك الجملة فتبدأ المسودة الأولى للأسبوع القادم أذكى. والمدقق، لا النموذج، هو من يقرر ما يعنيه «النجاح».

## متى تستخدمه

- الأخطاء قابلة للاكتشاف بشيء أوثق من النموذج: الاختبارات، أو المترجمات، أو مدققات المخططات، أو فاحصات القيود، أو أخطاء الأدوات.
- المحاولات الأولى قريبة عادةً، والأخطاء من النوع الذي يستطيع النموذج إصلاحه حالما يُسمى.
- تتكرر مهام متشابهة، فالدروس المكتوبة اليوم يمكن إعادة استخدامها غدًا.
- الجودة أهم من زمن الاستجابة، وبضعة استدعاءات نموذج إضافية في المتناول.
- تشغّل [وكيلًا مستقلًا](../الوكيل-المستقل/) على مهام طويلة وتريده أن يتعلم من التجارب الفاشلة داخل الحلقة.

## متى لا تستخدمه

- لا إشارة تقييم لديك سوى حكم النموذج على نفسه، والمهمة ثقيلة الاستدلال. فالتصحيح الذاتي الداخلي كثيرًا ما لا يساعد هناك؛ أنفق الجهد على مطالبة أفضل، أو نموذج أقوى، أو فاحص حقيقي.
- تستطيع خوارزمية حتمية إنتاج نتيجة صحيحة مباشرة. فلمسألة جدولة صعبة على نطاق واسع، يتفوق محلّل القيود على نموذج في حلقة.
- زمن الاستجابة ضيق، كما في أدوار المحادثة التفاعلية أو الإكمال التلقائي.
- المخرج ذاتي و«الأفضل» غير معرّف. فقد تنجرف حلقات التأمل، مصقلةً الأسلوب بينما تغيّر المعنى.
- محاولة واحدة صحيحة عادةً. تحقق منها، ولا تتأمل إلا حين يفشل التحقق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يصلح أخطاء كثيرة دون ضبط دقيق أو مراجعة بشرية | كل جولة تضاعف الكلفة وزمن الاستجابة |
| التأملات المكتوبة تشرح ما الذي ساء | بلا تغذية راجعة خارجية، قد «يصلح» النموذج عملًا صحيحًا أو يوافق على عمل مكسور |
| قد تبقى الدروس وتحسّن المهام المستقبلية | قد تكون الدروس المخزنة خاطئة وتضلل التشغيلات اللاحقة |
| يعمل مع أي نموذج وأي مهمة قابلة للفحص | قد تتراجع المراجعات؛ ويجب أن تتتبع أفضل محاولة |
| يقترن طبيعيًا بالاختبارات والمدققات التي تملكها أصلًا | أصعب تحديدًا واختبارًا من استدعاء واحد |

التوتر المحوري بين قيمة النظرة الثانية وجودة العيون التي تنظر. حين يكون المقيِّم خارجيًا ودقيقًا، يكاد التأمل يكون مكسبًا مجانيًا: يتعلم النموذج بالضبط ما هو خطأ ويصلحه عادةً. وحين يكون المقيِّم هو النموذج نفسه يمنح نفسه درجات، قد تضخّم الحلقة النقاط العمياء للنموذج وتحرق الرموز على إعادات كتابة واثقة. ضع أقوى مقيِّم متاح في الحلقة، واستخدم النقد الذاتي للنموذج أساسًا لتحويل التغذية الراجعة الدقيقة إلى خطة مفيدة.

## ملاحظات التنفيذ

- **فضّل المقيِّمين الخارجيين.** الاختبارات، والمدققات، وفاحصات الأنواع، ونتائج الأدوات أولًا؛ ونموذج حَكَم منفصل ثانيًا؛ والنقد الذاتي أخيرًا.
- **افصل التأمل عن إعادة الكتابة.** اطلب تشخيصًا قصيرًا واستراتيجية، ثم محاولة جديدة. فطلب الاثنين معًا ينتج نقدًا سطحيًا.
- **احتفظ بأفضل محاولة.** قارن كل مراجعة بالأفضل حتى الآن باستخدام درجة المقيِّم، وأعد الأفضل، لا الأخيرة.
- **توقف عند الركود.** إن لم تتحسن الدرجة في جولة، فنادرًا ما تساعد الجولات الإضافية.
- **ضع سقفًا للجولات.** ثلاث أو أربع نموذجي. ومعظم المكسب يصل عادةً في المراجعة الأولى.
- **نسّق الدروس الدائمة.** لا تحفظ إلا الدروس التي سبقت نجاحًا، وأنهِ صلاحية القديمة، وراجعها أحيانًا. فالدرس السيئ في الذاكرة خلل يُشحن مع كل تشغيل مستقبلي.
- **سجّل التأملات.** فهي أوضح رواية لكيف يعتقد النظام أنه فشل، ومصدر غني لتحسينات المطالبات.
- **قِس الرفع.** قارن معدل النجاح والكلفة مع التأمل وبدونه على مجموعة مهام ثابتة. وإن كان الرفع صغيرًا، فالمقيِّم على الأرجح ضعيف جدًا.

## استخدامات معروفة

- أبلغ Reflexion عن مكاسب كبيرة في معايير البرمجة بالتأمل في اختبارات الوحدات الفاشلة عبر التجارب.
- أظهر Self-Refine تحسينات عبر مهام مثل الرد الحواري، وتحسين الكود، والاستدلال الرياضي باستخدام التغذية الراجعة الذاتية.
- يرسّخ CRITIC التصحيح الذاتي في تغذية الأدوات الراجعة (محركات البحث، ومفسرات الكود) بدلًا من حكم النموذج على نفسه.
- تشغّل وكلاء البرمجة عادةً حلقة التوليد، وتشغيل الاختبارات، وقراءة الإخفاقات، والمراجعة، وهي تأمل بمجموعة اختبارات مقيِّمًا.
- يستخدم Constitutional AI النقد الذاتي للنموذج والمراجعة مقابل مبادئ مكتوبة لإنتاج بيانات تدريب.

## أنماط ذات صلة

- [المقيِّم والمحسِّن](../المقيِّم-والمحسِّن/): سير عمل بدورين يقود فيه مقيِّم منفصل المراجعات؛ والتأمل يشدد على تشخيص الوكيل بنفسه وذاكرته.
- [نموذج اللغة الكبير حَكَمًا](../نموذج-اللغة-الكبير-حَكَمًا/): طريقة لبناء المقيِّم حين لا يوجد فحص حتمي.
- [الوكيل المستقل](../الوكيل-المستقل/): كثيرًا ما يعمل التأمل داخل وكيل بين التجارب.
- [ReAct](../react/): يستدل قبل كل إجراء؛ والتأمل يستدل بعد محاولة كاملة.
- [ذاكرة الوكيل](../ذاكرة-الوكيل/): حيث تعيش الدروس الدائمة.
- [المطالبة بسلسلة التفكير](../المطالبة-بسلسلة-التفكير/): الاستدلال قبل الإجابة، مقابل النقد بعدها.
- [الانعكاس](../الانعكاس/) (المعمارية): النمط غير ذي الصلة عن البرامج التي تفحص بنيتها.

## المراجع وقراءات إضافية

- Noah Shinn وFederico Cassano وEdward Berman وAshwin Gopinath وKarthik Narasimhan وShunyu Yao، «Reflexion: Language Agents with Verbal Reinforcement Learning»، NeurIPS 2023. <https://arxiv.org/abs/2303.11366>
- Aman Madaan وزملاؤه، «Self-Refine: Iterative Refinement with Self-Feedback»، NeurIPS 2023. <https://arxiv.org/abs/2303.17651>
- Jie Huang وزملاؤه، «Large Language Models Cannot Self-Correct Reasoning Yet»، ICLR 2024. <https://arxiv.org/abs/2310.01798>
- Zhibin Gou وزملاؤه، «CRITIC: Large Language Models Can Self-Correct with Tool-Interactive Critiquing»، ICLR 2024. <https://arxiv.org/abs/2305.11738>
- Yuntao Bai وزملاؤه، «Constitutional AI: Harmlessness from AI Feedback»، Anthropic، 2022. <https://arxiv.org/abs/2212.08073>
- Akari Asai وزملاؤه، «Self-RAG: Learning to Retrieve, Generate, and Critique through Self-Reflection»، ICLR 2024. <https://arxiv.org/abs/2310.11511>
- Erik Schluntz وBarry Zhang، «Building effective agents»، Anthropic، 2024. يصف سير عمل المقيِّم والمحسِّن. <https://www.anthropic.com/research/building-effective-agents>
