---
title: عملية طلب التعليقات
slug: عملية-طلب-التعليقات
category: organizational
kind: pattern
summary: اقترح التغييرات المهمة وثائقَ مكتوبة يستطيع كل متأثر قراءتها والتعليق عليها لفترة محددة قبل اتخاذ القرار.
aliases:
  - عملية طلب التعليقات
  - عملية RFC
  - طلب النقاش
  - مراجعة وثيقة التصميم
  - Request for Comments Process
  - RFC Process
  - Request for Discussion
  - Design Document Review
tags:
  - decision-making
  - documentation
  - architecture
  - collaboration
related:
  - سجل-القرارات-المعمارية
  - المعماري-يُنفّذ-أيضًا
  - مراجعة-الشيفرة
  - المصدر-الداخلي
  - التصميم-باللجنة
  - جدال-سقيفة-الدراجات
  - شلل-التحليل
  - مجتمع-الممارسة
---
# عملية طلب التعليقات

## ملخص

تطلب عملية طلب التعليقات (RFC) من كل من يقترح تغييرًا مهمًا أن يكتبه وثيقة، ويعمّمها على كل من قد يتأثر، ويجمع التعليقات لفترة محددة قبل اتخاذ القرار. وتستعير اسمها وروحها من سلسلة [طلبات التعليقات](https://en.wikipedia.org/wiki/Request_for_Comments) التي شكّلت الإنترنت منذ 1969. وحين تُنفّذ جيدًا، تتيح لمؤسسة نامية اتخاذ قرارات عابرة للفرق علنًا، وبشكل غير متزامن، مع أثر مكتوب.

## أسماء أخرى

عملية RFC؛ وطلب النقاش (Request for Discussion، RFD) في Oxide Computer Company؛ ووثائق التصميم أو مراجعات التصميم في شركات كثيرة؛ ومقترحات التحسين في المصدر المفتوح (PEPs في Python، وKEPs في Kubernetes).

## الغرض

إظهار المعرفة، والاعتراضات، والبدائل الموجودة عبر المؤسسة قبل تثبيت قرار مهم، وجعل اتخاذ القرار شفافًا، وشاملًا، وغير متزامن بدلًا من أن يعتمد على من حضر اجتماعًا.

## المشكلة

نمت شركة تجارة إلكترونية من ثلاث فرق إلى خمس عشرة. وفي الربع الماضي، قرر فريق الدفع تبني وسيط رسائل جديد لأحداث الطلبات. اختاروه في اجتماع ساعتين مع قائدهم التقني ومعماري، وبدؤوا البناء. وبعد ستة أسابيع، اكتشف فريق المستودع القرار حين طُلب منه استهلاك الأحداث الجديدة. كانوا قد توحدوا بالفعل على وسيط مختلف، ولديهم أدلة تشغيل له، ومناوبة تعرفه جيدًا. واكتشف فريق منصة البيانات الأمر بعد شهر من ذلك، حين لم تستطع مهام الاستيعاب لديهم قراءة الصيغة الجديدة.

لم يتصرف أحد بسوء نية. اتخذ فريق الدفع قرارًا معقولًا مع من في الغرفة. لكن الغرفة كانت أصغر مما ينبغي، ولم يعلم أحد خارجها أن قرارًا يُتخذ. وامتدت كلفة التوفيق بين وسيطين إلى أشهر.

والإخفاق المعاكس شائع بالقدر نفسه: يذهب كل قرار عابر للفرق إلى مجلس معمارية أسبوعي، حيث يصبح حفنة من أشخاص مزدحمي التقويم عنق زجاجة، ولا تُتخذ القرارات إلا بسرعة انعقاد المجلس.

## السياق والقوى المؤثرة

- **المعرفة موزعة.** من يعرفون عن قيد ما ليسوا في الغالب من يتخذون القرار.
- **الاجتماعات لا تتوسع.** المراجعة المتزامنة تحتاج تقويم الجميع في آن واحد ولا تترك سجلًا مكتوبًا للمنطق.
- **الكتابة توضّح التفكير.** تتغير مقترحات كثيرة، أو يُتخلى عنها، بينما يكتبها أصحابها.
- **الانفتاح يجلب الضجيج.** مراجعون أكثر يعني تعليقات أكثر، بما فيها الخارجة عن الموضوع والجدالات حول التوافه.
- **القرارات تحتاج نهاية.** النقاش بلا موعد نهائي أو صاحب قرار ينجرف إلى [شلل التحليل](../شلل-التحليل/).
- **الاستقلالية مهمة.** ينبغي ألا تحتاج الفرق إذنًا لكل خيار؛ بل ينبغي أن تمر عبر عملية أوسع فقط القرارات التي تؤثر في غيرها.

## الحل

أنشئ عملية مكتوبة خفيفة للقرارات التي تعبر حدود الفرق أو يصعب عكسها:

1. **اكتب.** يكتب صاحب الاقتراح طلب تعليقات من قالب: المشكلة، والأهداف وغير الأهداف، والتصميم المقترح، والبدائل المدروسة، والمخاطر، وخطة الطرح، والأسئلة المفتوحة.
2. **انشر.** يذهب طلب التعليقات إلى مكان يستطيع الجميع إيجاده، عادةً مستودع (طلبَ سحب) أو مساحة وثائق مشتركة، ويُعلن عنه لمن يرجح أن يتأثروا.
3. **ناقش.** يجوز لأي شخص التعليق خلال فترة مراجعة محددة. ويجيب الكاتب، ويراجع، ويسجّل ما تغير.
4. **قرر.** يقبل صاحب قرار مسمّى بوضوح (الكاتب تحت عملية استشارة، أو مجموعة صغيرة من المعتمدين، أو فريق المسؤولين) الاقتراح، أو يرفضه، أو يؤجله. وتضيف بعض العمليات فترة تعليق نهائية: نافذة أخيرة قصيرة، معلنة صراحة، يثبت القرار بعدها.
5. **سجّل.** تُحفظ الحالة النهائية لطلب التعليقات، وكثيرًا ما يُستخلص القرار في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/).

المشاركون:

- **الكاتب**: يملك الاقتراح، ويقود النقاش، ويراجعه.
- **المراجعون**: كل متأثر أو مطّلع؛ يعلّقون، ويثيرون المخاوف، ويقترحون البدائل.
- **صاحب القرار**: الشخص أو المجموعة المسؤولة عن النتيجة، مسمّاة مسبقًا.
- **الراعي** (اختياري): شخص كبير يساعد الكاتب على اجتياز العملية ويبقي النقاش على المسار.
- **مستودع طلبات التعليقات**: الموطن القابل للبحث لكل المقترحات وحالاتها.

تُظهر فرقة عمل هندسة الإنترنت (IETF)، الموثقة عمليتها في RFC 2026، أن الفكرة تستطيع التوسع إلى آلاف المشاركين. وتقوم قراراتها على [التوافق التقريبي](https://en.wikipedia.org/wiki/Consensus_decision-making) لا الإجماع، كما يشرح RFC 7282: السؤال ليس هل يتفق الجميع، بل هل سُمع كل اعتراض وعولج. وعمليات طلب التعليقات في الشركات أخف بكثير، لكن الأفكار الجوهرية تنتقل.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Draft: author writes from template
    Draft --> InReview: published and announced
    InReview --> InReview: comments and revisions
    InReview --> FinalComment: decider signals intent
    FinalComment --> Accepted: no new blocking concerns
    FinalComment --> InReview: new concern raised
    InReview --> Rejected
    InReview --> Postponed
    Accepted --> Implemented
    Implemented --> [*]
    Rejected --> [*]
    Postponed --> Draft: revisited later
```

تصبح المسودة علنية حين يُعلن عنها. والمراجعة تكرارية وغير متزامنة. وحين يعتقد صاحب القرار أن النقاش تقارب، يعلن فترة تعليق نهائية مع نتيجة مقترحة. والصمت طوال تلك النافذة يؤكد القرار؛ ومخاوف جديدة حقًا تعيد فتح المراجعة. وتبقى طلبات التعليقات المرفوضة والمؤجلة في المستودع، وهو ما يوفّر على الكتّاب مستقبلًا تكرار النقاشات القديمة.

## مثال

يسهل الحفاظ على قواعد العملية حين يفرض روبوت الأجزاء المملة. وتنمذج وحدة TypeScript هذه دورة حياة طلب التعليقات والفحوص التي يشغّلها روبوت المستودع وفق جدول: تنبيه المراجعات المتعثرة، وإغلاق فترات التعليق النهائية تلقائيًا.

```typescript
type RfcStatus = "draft" | "in-review" | "final-comment" | "accepted" | "rejected" | "postponed";

interface Rfc {
  id: number;
  title: string;
  author: string;
  deciders: string[];
  status: RfcStatus;
  statusChangedAt: Date;
  lastActivityAt: Date;
  proposedOutcome?: "accepted" | "rejected" | "postponed";
  blockingConcerns: { by: string; resolved: boolean }[];
}

interface ProcessPolicy {
  minReviewDays: number;
  finalCommentDays: number;
  staleAfterDays: number;
}

type BotAction =
  | { kind: "close-final-comment"; rfcId: number; outcome: NonNullable<Rfc["proposedOutcome"]> }
  | { kind: "reopen-review"; rfcId: number; reason: string }
  | { kind: "nudge"; rfcId: number; who: string[]; message: string };

const DAY_MS = 24 * 60 * 60 * 1000;
const daysSince = (from: Date, now: Date) => (now.getTime() - from.getTime()) / DAY_MS;

export function startFinalComment(rfc: Rfc, outcome: NonNullable<Rfc["proposedOutcome"]>, policy: ProcessPolicy, now: Date): Rfc {
  if (rfc.status !== "in-review") throw new Error(`RFC ${rfc.id} is not in review`);
  if (daysSince(rfc.statusChangedAt, now) < policy.minReviewDays) {
    throw new Error(`RFC ${rfc.id} needs at least ${policy.minReviewDays} days of review first`);
  }
  if (rfc.blockingConcerns.some((c) => !c.resolved)) {
    throw new Error(`RFC ${rfc.id} has unresolved blocking concerns`);
  }
  return { ...rfc, status: "final-comment", proposedOutcome: outcome, statusChangedAt: now };
}

export function reviewTick(rfcs: Rfc[], policy: ProcessPolicy, now: Date): BotAction[] {
  const actions: BotAction[] = [];
  for (const rfc of rfcs) {
    if (rfc.status === "final-comment" && rfc.proposedOutcome) {
      const open = rfc.blockingConcerns.filter((c) => !c.resolved);
      if (open.length > 0) {
        actions.push({ kind: "reopen-review", rfcId: rfc.id, reason: `New blocking concern from ${open[0]!.by}` });
      } else if (daysSince(rfc.statusChangedAt, now) >= policy.finalCommentDays) {
        actions.push({ kind: "close-final-comment", rfcId: rfc.id, outcome: rfc.proposedOutcome });
      }
    } else if (rfc.status === "in-review" && daysSince(rfc.lastActivityAt, now) >= policy.staleAfterDays) {
      actions.push({
        kind: "nudge",
        rfcId: rfc.id,
        who: rfc.deciders,
        message: `"${rfc.title}" has had no activity for ${policy.staleAfterDays} days. Decide, postpone, or ask for specific input.`,
      });
    }
  }
  return actions;
}

// Usage: a scheduled job loads open RFCs from the repository and applies the actions.
const policy: ProcessPolicy = { minReviewDays: 7, finalCommentDays: 5, staleAfterDays: 14 };
const now = new Date("2026-06-15T09:00:00Z");

const brokerRfc: Rfc = {
  id: 42,
  title: "Standardize on one message broker for domain events",
  author: "checkout-team",
  deciders: ["architecture-guild"],
  status: "in-review",
  statusChangedAt: new Date("2026-06-01T09:00:00Z"),
  lastActivityAt: new Date("2026-06-12T16:30:00Z"),
  blockingConcerns: [{ by: "warehouse-team", resolved: true }],
};

const inFinalComment = startFinalComment(brokerRfc, "accepted", policy, new Date("2026-06-09T09:00:00Z"));
for (const action of reviewTick([inFinalComment], policy, now)) {
  console.log(action); // { kind: "close-final-comment", rfcId: 42, outcome: "accepted" }
}
```

يرمّز الكود ثلاثة قرارات إجرائية أهم من الكود نفسه: حد أدنى لفترة المراجعة حتى ينال من في مناطق زمنية أخرى ومن في إجازة فرصة عادلة، وقاعدة أن المخاوف المانعة غير المحلولة تمنع الإغلاق، وتنبيه لأصحاب القرار المسمّين (لا الكاتب) حين يتعثر طلب تعليقات، لأن طلبات التعليقات المتعثرة تنتظر دائمًا تقريبًا قرارًا لا مزيدًا من التعليقات.

## متى تستخدمه

- يؤثر قرار في أكثر من فريق: بنية تحتية مشتركة، أو عقود بين الخدمات، أو خيارات منصة، أو اصطلاحات على مستوى المؤسسة.
- المؤسسة كبيرة أو موزعة بما يكفي ألا يستطيع كل المراجعين المناسبين الحضور في اجتماع واحد، أو يعملون عبر مناطق زمنية.
- تريد تاريخًا قابلًا للبحث لسبب إجراء التغييرات المهمة وأي البدائل رُفضت.
- يحتاج مشروع مصدر مفتوح طريقة عادلة وشفافة لاقتراح المساهمين الخارجيين تغييرات جوهرية.
- تريد استبدال مجلس مراجعة معمارية يمثل عنق زجاجة بعملية تتوسع.

## متى لا تستخدمه

- القرار محلي لفريق واحد وسهل العكس. دع الفريق يقرر؛ فاشتراط طلب تعليقات هناك يبطئه فقط.
- يحتاج السؤال تجريبًا سريعًا أكثر من النقاش. ابنِ [استكشافًا سريعًا](../الاستكشاف-السريع/) أولًا وأحضر الأدلة إلى طلب تعليقات إن ظل مطلوبًا.
- المؤسسة صغيرة بما يكفي أن كل المتأثرين يتحدثون يوميًا أصلًا. ومحادثة مع سجل قرار تكفي.
- الثقافة تعاقب المعارضة. فستكون التعليقات المكتوبة إما صامتة أو سياسية، وتصبح العملية مسرحًا.
- حالة طوارئ تحتاج فعلًا الآن. قرر، وتصرف، واكتب طلب التعليقات أو سجل القرار بعد ذلك لالتقاط المنطق.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجمع المعرفة من عبر المؤسسة قبل الالتزام | أبطأ من قرار يُتخذ في غرفة |
| غير متزامنة: تعمل عبر المناطق الزمنية والتقاويم | كتابة طلب تعليقات جيد تأخذ جهدًا حقيقيًا |
| تترك سجلًا متينًا قابلًا للبحث للمنطق والبدائل | تجلب [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/) حول التفاصيل السهلة النقاش |
| تعطي الجميع، لا الكبار فقط، طريقة لاقتراح التغيير | قد تنزلق إلى [التصميم باللجنة](../التصميم-باللجنة/) دون صاحب قرار واضح |
| تكشف الكتابة المقترحات الضعيفة قبل أن يبنيها أحد | دون مواعيد نهائية، تنجرف المراجعة وتتعثر المقترحات |

التوتر المحوري بين الشمول والحسم. كلما دعوت أشخاصًا أكثر، جمعت معرفة أكثر وصعب التقارب. وتحل عمليات طلب التعليقات الناجحة هذا بفصل المدخلات عن القرار: يجوز لأي شخص التعليق، ويقرر شخص أو مجموعة مسمّاة، ولفترة المراجعة نهاية. فالانفتاح بلا صاحب قرار ينتج شللًا؛ وصاحب القرار بلا انفتاح يعيد إنتاج غرفة الاجتماعات.

## ملاحظات التنفيذ

- **حدّد العتبة.** اكتب أي القرارات تحتاج طلب تعليقات (مثلًا، مخازن بيانات إنتاج جديدة، أو تغييرات الواجهة البرمجية العامة، أو أي شيء يؤثر في أكثر من فريق). وكل ما عدا ذلك قرار للفريق.
- **سمِّ صاحب القرار مسبقًا.** يذكر كل طلب تعليقات من سيقرر. وتحت عملية الاستشارة، يقرر الكاتب بعد طلب المشورة من كل متأثر؛ والمقاربة التي يصفها Andrew Harmel-Law تقرن هذا بسجلات القرارات المعمارية.
- **استخدم قالبًا، وأبقه قصيرًا.** المشكلة، والاقتراح، والبدائل، والمخاطر، والطرح. واطلب غير الأهداف صراحة؛ فهي تمنع جدالات النطاق.
- **افصل المخاوف المانعة عن الاقتراحات.** دع المراجعين يعلّمون تعليقًا بأنه مانع. ولا يجب حل إلا المخاوف المانعة قبل القبول.
- **حدّد وقتًا للمراجعة.** أسبوع إلى أسبوعين شائع، مع فترة تعليق نهائية أقصر. وأعلن الاثنتين بوضوح.
- **اجعل الأرشيف قابلًا للبحث.** رقّم طلبات التعليقات وخزّنها في مستودع أو مساحة مفهرسة. فطلبات التعليقات المرفوضة القديمة ثمينة.
- **سجّل القرار.** حالما يُقبل، لخّصه في [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/) حتى يسهل إيجاد النتيجة دون إعادة قراءة النقاش كله.
- **اربطه بالممارسة.** المقترحات الراسخة في كود عامل، وكثيرًا من أسلوب عمل [المعماري يُنفّذ أيضًا](../المعماري-يُنفّذ-أيضًا/)، تحصل على مراجعات أفضل وأسرع.

## استخدامات معروفة

- تنشر IETF معايير الإنترنت طلباتِ تعليقات، متبعة العملية المعرّفة في RFC 2026. وبدأت السلسلة بـRFC 1، «Host Software»، لـSteve Crocker عام 1969.
- يقرر مشروع Rust التغييرات الجوهرية في اللغة والمكتبات عبر طلبات التعليقات في مستودع `rust-lang/rfcs`، بما فيها فترة تعليق نهائية.
- تستخدم Python مقترحات تحسين Python (PEPs)، الموصوفة في PEP 1.
- تستخدم Kubernetes مقترحات تحسين Kubernetes (KEPs) في مستودع `kubernetes/enhancements`.
- تدير Oxide Computer Company عمليتها الداخلية باسم طلبات النقاش، الموصوفة علنًا في RFD 1.
- تستخدم شركات كثيرة وثائق تصميم يراجعها الأقران قبل بدء العمل الكبير؛ وقد وصف Malte Ubl ممارسة Google.

## أنماط ذات صلة

- [سجل القرارات المعمارية](../سجل-القرارات-المعمارية/): السجل الموجز للقرار الذي يصل إليه طلب التعليقات؛ تحمل طلبات التعليقات النقاش، وسجلات القرارات النتيجة.
- [المعماري يُنفّذ أيضًا](../المعماري-يُنفّذ-أيضًا/): يرسّخ المقترحات في كود حقيقي، وهو ما يحسّن جودة طلبات التعليقات.
- [مراجعة الشيفرة](../مراجعة-الشيفرة/): المراجعة المكتوبة غير المتزامنة نفسها مطبقة على الكود لا على المقترحات.
- [المصدر الداخلي](../المصدر-الداخلي/): تعاون مفتوح عبر الفرق، كثيرًا ما يستخدم طلبات التعليقات للمساهمات الأكبر.
- [مجتمع الممارسة](../مجتمع-الممارسة/): منتدى طبيعي لمراجعة طلبات التعليقات حول الاهتمامات المشتركة.
- [التصميم باللجنة](../التصميم-باللجنة/): النمط المضاد الذي تخاطر به عملية طلب التعليقات دون صاحب قرار واضح.
- [جدال سقيفة الدراجات](../جدال-سقيفة-الدراجات/): انتباه غير متناسب للتفاصيل التافهة، وهو خطر شائع في المراجعة المفتوحة.
- [شلل التحليل](../شلل-التحليل/): ما يحدث حين لا تنتهي فترات المراجعة أبدًا.

## المراجع وقراءات إضافية

- Scott Bradner، RFC 2026، «The Internet Standards Process -- Revision 3»، IETF، 1996. <https://www.rfc-editor.org/rfc/rfc2026>
- Steve Crocker، RFC 1، «Host Software»، 1969. <https://www.rfc-editor.org/rfc/rfc1>
- Pete Resnick، RFC 7282، «On Consensus and Humming in the IETF»، 2014. <https://www.rfc-editor.org/rfc/rfc7282>
- Oxide Computer Company، «RFD 1: Requests for Discussion». <https://rfd.shared.oxide.computer/rfd/0001>
- كتاب Rust RFC Book والمستودع. <https://rust-lang.github.io/rfcs/>
- Python Software Foundation، «PEP 1: PEP Purpose and Guidelines». <https://peps.python.org/pep-0001/>
- مستودع Kubernetes Enhancement Proposals. <https://github.com/kubernetes/enhancements>
- Malte Ubl، «Design Docs at Google»، Industrial Empathy، 2020. <https://www.industrialempathy.com/posts/design-docs-at-google/>
- Gergely Orosz، «Scaling Engineering Teams via RFCs: Writing Things Down»، The Pragmatic Engineer. <https://blog.pragmaticengineer.com/scaling-engineering-teams-via-writing-things-down-rfcs/>
- Andrew Harmel-Law، «Scaling the Practice of Architecture, Conversationally»، martinfowler.com، 2021. <https://martinfowler.com/articles/scaling-architecture-conversationally.html>
