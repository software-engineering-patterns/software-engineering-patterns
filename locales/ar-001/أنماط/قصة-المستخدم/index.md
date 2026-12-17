---
title: قصة المستخدم
slug: قصة-المستخدم
category: organizational
kind: pattern
summary: صِف شريحة صغيرة من الوظائف من وجهة نظر الشخص الذي يريدها، عنصرًا نائبًا عن محادثة ومجموعة من معايير القبول القابلة للاختبار.
aliases:
  - قصة المستخدم
  - القصة
  - قصة المستخدم الرشيقة
  - User Story
  - Story
  - Agile user story
tags:
  - agile
  - requirements
  - planning
  - extreme-programming
related:
  - تعريف-الإنجاز
  - التطوير-الموجه-بالسلوك
  - بافتراض-ثم-عندما-ثم
  - الهيكل-العظمي-الماشي
  - المنتج-الأدنى-القابل-للتطبيق
  - الاستكشاف-السريع
  - الفريق-متعدد-الوظائف
  - التصميم-الشامل-المسبق
---
# قصة المستخدم

## ملخص

قصة المستخدم وصف قصير لشيء يريده مستخدم، مكتوب بلغته، وصغير بما يكفي لإنهائه في بضعة أيام. وهي ناقصة عمدًا: البطاقة تذكير بإجراء محادثة، والتفاصيل التي تنتجها تلك المحادثة تُلتقط معاييرَ قبول تخبر الجميع متى تكون القصة منجزة. وتستبدل القصص وثيقة المتطلبات الكبيرة بتيار من الشرائح الصغيرة القيّمة القابلة للاختبار.

## أسماء أخرى

القصة (Story)؛ وقصة المستخدم الرشيقة (agile user story). وكثيرًا ما تقول الفرق «تذكرة» أو «بطاقة»، رغم أن التذكرة في متتبع المسائل مجرد الوعاء، لا القصة.

## الغرض

إبقاء المتطلبات مركزة على القيمة التي يحصل عليها شخص حقيقي، وتقسيم العمل إلى شرائح تسلّم كلٌّ منها شيئًا قابلًا للاستخدام، ونقل تفاصيل المتطلب من وثيقة إلى محادثة بين من يحتاجونه ومن يبنونه.

## المشكلة

تريد سلسلة بقالة أن يطلب العملاء عبر الإنترنت ويستلموا من المتجر. ويكتب مدير المنتج مواصفة من 40 صفحة: مواعيد الاستلام، والبدائل، والإشعارات، وحجز المدفوعات، وشاشات التجهيز للموظفين، وتسجيل الوصول في مواقف السيارات. وتقدّرها الهندسة مشروعًا واحدًا من خمسة أشهر. وبعد ثلاثة أشهر، لدى الفريق محرك حجز مواعيد جميل ولا شيء يستطيع العميل استخدامه. قالت المواصفة «يجب أن يتيح النظام للعميل اختيار نافذة استلام»، لكن لم يسأل أحد كم نافذة يستطيع المتجر توفير موظفين لها، فيدعم المحرك نوافذ من 15 دقيقة لا تستطيع المتاجر الوفاء بها. كانت الوثيقة دقيقة في الأشياء الخاطئة وصامتة عن الصحيحة.

المشكلات الأعمق بنيوية. المواصفة المكتوبة مسبقًا تجمّد التخمينات قبل أن يتعلم أحد شيئًا. وهي منظمة حسب مكونات النظام، فلا شريحة منها تستحق الشحن وحدها. وتشجع البنّائين على تنفيذ الكلمات بدلًا من فهم الحاجة، لأن الشخص الذي عرف الحاجة سلّم وثيقة ومضى.

## السياق والقوى المؤثرة

- **القيمة لا تصل إلا حين يُشحن شيء.** المكوّن نصف المبني لا يعطي المستخدمين شيئًا؛ والشريحة الرقيقة من طرف إلى طرف تعطيهم شيئًا اليوم وتعطيك تغذية راجعة.
- **الكلمات المكتوبة قناة فاقدة.** أغنى فهم للمتطلب يعيش في رؤوس المستخدمين وخبراء النطاق، وينتقل أفضل عبر المحادثة والأمثلة.
- **الخطط تحتاج وحدات.** ما زال على الفرق التقدير، وترتيب الأولويات، وتتبع التقدم، فتحتاج وحدات عمل صغيرة ومتشابهة بما يكفي للمقارنة.
- **«منجز» يجب أن يكون قابلًا للفحص.** دون معايير متفق عليها، يعني «منجز» «توقف المطور عن الكتابة».
- **بعض التفاصيل يجب أن تبقى.** القواعد المنظَّمة، والحالات الحدية، والقرارات المتخذة في المحادثة تحتاج أن تُكتب في مكان ما، وإلا ضاعت المحادثة.
- **الشرائح الصغيرة تكلف تنسيقًا.** تقسيم العمل بدقة ينشئ بنودًا أكثر للإدارة، وبعض الشرائح تبدو مصطنعة للمهندسين الذين يفكرون بالمكونات.

## الحل

عبّر عن كل متطلب قصةَ مستخدم من ثلاثة أجزاء، سمّاها Ron Jeffries «الحروف الثلاثة C»:

- **البطاقة (Card)**: عبارة قصيرة، كثيرًا بالقالب «بصفتي *دورًا*، أريد *قدرة*، حتى *فائدة*». والقالب محفّز، لا قانون؛ وعمله تسمية من يستفيد ولماذا.
- **المحادثة (Conversation)**: النقاش بين مالك المنتج، والمطورين، والمختبِرين، ويُفضّل المستخدمين الحقيقيين، حيث تُحسم التفاصيل قبيل بناء القصة.
- **التأكيد (Confirmation)**: معايير القبول، ويُفضّل أن تكون أمثلة ملموسة، تقرر هل القصة منجزة. وحين تُكتب أمثلةً، تتحول طبيعيًا إلى [اختبارات قبول](https://en.wikipedia.org/wiki/Acceptance_testing) مؤتمتة.

تستوفي القصص الجيدة قائمة تحقق INVEST لـBill Wake: **I**ndependent (مستقلة، يمكن بناؤها بأي ترتيب)، و**N**egotiable (قابلة للتفاوض، التفاصيل مفتوحة حتى المحادثة)، و**V**aluable (قيّمة، يهتم بها شخص خارج الفريق)، و**E**stimable (قابلة للتقدير، يفهمها الفريق بما يكفي لتحديد حجمها)، و**S**mall (صغيرة، تتسع براحة في دورة، عادةً بضعة أيام من العمل)، و**T**estable (قابلة للاختبار، تستطيع كتابة التأكيد).

المشاركون:

- **العميل أو مالك المنتج**: يملك قائمة المهام ويقرر ما هو قيّم وبأي ترتيب.
- **فريق التسليم**: المطورون، والمختبِرون، والمصممون الذين يسألون، ويقسّمون القصص، ويقدّرون، ويبنون. و[الفريق متعدد الوظائف](../الفريق-متعدد-الوظائف/) يستطيع أخذ قصة من طرف إلى طرف دون تسليمها.
- **قائمة المهام**: قائمة مرتبة من القصص، أكثرها تفصيلًا في الأعلى وأخشنها في الأسفل (القصص الكبيرة غير المقسمة تُسمى عادةً ملاحم epics).
- **معايير القبول**: الأمثلة المتفق عليها التي تؤكد القصة، وتُفحص مقابل [تعريف الإنجاز](../تعريف-الإنجاز/) لدى الفريق لمعايير الجودة التي تنطبق على كل قصة.

الحركة الجوهرية هي التقسيم. حين تكون قصة أكبر مما ينبغي، قسّمها على امتداد مسار المستخدم لا على امتداد المعمارية: «استلم طلبًا من المتجر» يصبح «احجز موعد استلام من قائمة يومية ثابتة»، ثم «احصل على رسالة نصية حين يكون الطلب جاهزًا»، ثم «سجّل الوصول من موقف السيارات». وكل شريحة تقطع عبر واجهة المستخدم، والمنطق، والبيانات، فيمكن شحن كلٍّ منها.

## البنية

```mermaid
flowchart LR
    Need[User need] --> Card["Card: As a role, I want X, so that Y"]
    Card --> Backlog[(Ordered backlog)]
    Backlog -->|top of backlog| Conv[Conversation: product, dev, test]
    Conv --> Split{Too big?}
    Split -->|yes| Card
    Split -->|no| Crit[Confirmation: acceptance criteria as examples]
    Crit --> Build[Build and automate checks]
    Build --> Done{Criteria pass and Definition of Done met?}
    Done -->|yes| Ship[Ship and gather feedback]
    Ship --> Need
```

تصبح الحاجة بطاقة وتدخل قائمة المهام. ومع صعودها إلى الأعلى، يجري الفريق المحادثة، ويقسّمها إن كانت أكبر مما ينبغي، ويتفق على أمثلة ملموسة. وتصبح الأمثلة اختبارات مؤتمتة، وتُبنى القصة حتى تنجح ويُستوفى تعريف الإنجاز، وشحنها ينتج تغذية راجعة تخلق حاجات جديدة. والحلقة قصيرة بالتصميم: أيام، لا أشهر.

## مثال

تعيش القصص في رؤوس الناس وعلى البطاقات، لكن تأكيدها يمكن أن يعيش في الكود. يُظهر هذا المثال شيئين قد يكتبهما فريق فعلًا بلغة TypeScript: نموذجًا صغيرًا ذا أنواع مع مدقق يعلّم مشكلات INVEST الشائعة أثناء تنقيح قائمة المهام، ومعايير القبول لقصة واحدة مكتوبة اختباراتٍ قابلة للتنفيذ.

```typescript
export interface AcceptanceCriterion {
  given: string;
  when: string;
  then: string;
}

export interface UserStory {
  id: string;
  role: string;
  capability: string;
  benefit: string;
  estimatePoints?: number;
  dependsOn: string[];
  criteria: AcceptanceCriterion[];
}

export interface StoryWarning {
  storyId: string;
  letter: "I" | "N" | "V" | "E" | "S" | "T";
  message: string;
}

const TECHNICAL_ROLES = /^(developer|system|database|backend|api)$/i;
const IMPLEMENTATION_WORDS = /\b(table|endpoint|microservice|refactor|kafka|redis|schema)\b/i;

export function lintStory(story: UserStory, maxPoints = 8): StoryWarning[] {
  const warnings: StoryWarning[] = [];
  const warn = (letter: StoryWarning["letter"], message: string) =>
    warnings.push({ storyId: story.id, letter, message });

  if (story.dependsOn.length > 0) {
    warn("I", `depends on ${story.dependsOn.join(", ")}; consider reordering or merging`);
  }
  if (IMPLEMENTATION_WORDS.test(story.capability)) {
    warn("N", "capability names an implementation; describe the user's need instead");
  }
  if (TECHNICAL_ROLES.test(story.role.trim()) || story.benefit.trim() === "") {
    warn("V", "no user-facing role or benefit; who outside the team cares?");
  }
  if (story.estimatePoints === undefined) {
    warn("E", "not estimated; the team may need a conversation or a spike first");
  } else if (story.estimatePoints > maxPoints) {
    warn("S", `${story.estimatePoints} points exceeds ${maxPoints}; split along the user's path`);
  }
  if (story.criteria.length === 0) {
    warn("T", "no acceptance criteria; agree on concrete examples before starting");
  }
  return warnings;
}

export function describe(story: UserStory): string {
  return `As a ${story.role}, I want ${story.capability}, so that ${story.benefit}.`;
}
```

أثناء التنقيح يشغّل الفريق المدقق على أعلى قائمة المهام. وهو بادئ محادثة، لا بوابة:

```typescript
const backlog: UserStory[] = [
  {
    id: "PICK-12",
    role: "shopper",
    capability: "to choose a pickup slot from today's available windows",
    benefit: "I can collect my groceries on my way home from work",
    estimatePoints: 3,
    dependsOn: [],
    criteria: [
      {
        given: "the store offers 17:00-18:00 with 2 of 20 slots left",
        when: "I open the pickup page at 15:30",
        then: "I see 17:00-18:00 marked as 'almost full'",
      },
      {
        given: "the 17:00-18:00 window has 0 slots left",
        when: "I open the pickup page",
        then: "the window is shown but cannot be selected",
      },
    ],
  },
  {
    id: "PICK-13",
    role: "backend",
    capability: "a slots table with a Redis cache",
    benefit: "",
    dependsOn: ["PICK-12"],
    criteria: [],
  },
];

for (const story of backlog) {
  for (const w of lintStory(story)) console.log(`${w.storyId} [${w.letter}] ${w.message}`);
}
// PICK-13 [I] depends on PICK-12; consider reordering or merging
// PICK-13 [N] capability names an implementation; describe the user's need instead
// PICK-13 [V] no user-facing role or benefit; who outside the team cares?
// PICK-13 [E] not estimated; the team may need a conversation or a spike first
// PICK-13 [T] no acceptance criteria; agree on concrete examples before starting
```

PICK-13 مهمة تقنية ترتدي زي قصة. والإصلاح دمجها في PICK-12، التي تحتاج شريحتها أصلًا مكانًا لتخزين المواعيد.

ثم يصبح تأكيد PICK-12 قابلًا للتنفيذ. كل مثال من المحادثة يقابل اختبارًا واحدًا، بالكلمات نفسها، باستخدام مشغّل الاختبارات المدمج في Node:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

interface PickupWindow { start: string; end: string; capacity: number; booked: number }
interface WindowView { label: string; status: "open" | "almost-full" | "full"; selectable: boolean }

export function presentWindows(windows: PickupWindow[], almostFullBelow = 3): WindowView[] {
  return windows.map((w) => {
    const left = w.capacity - w.booked;
    const status = left <= 0 ? "full" : left < almostFullBelow ? "almost-full" : "open";
    return { label: `${w.start}-${w.end}`, status, selectable: left > 0 };
  });
}

test("PICK-12: a window with 2 of 20 slots left is marked almost full", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 18 }]);
  assert.equal(view.status, "almost-full");
  assert.equal(view.selectable, true);
});

test("PICK-12: a full window is shown but cannot be selected", () => {
  const [view] = presentWindows([{ start: "17:00", end: "18:00", capacity: 20, booked: 20 }]);
  assert.deepEqual(view, { label: "17:00-18:00", status: "full", selectable: false });
});
```

تقتبس أسماء الاختبارات معرّف القصة والمثال، فيشير بناء فاشل مباشرة إلى المحادثة التي أنتجت القاعدة. والفرق التي تمارس [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/) تدفع هذا أبعد بسيناريوهات [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/) يستطيع مالك المنتج قراءتها.

## متى تستخدمه

- يسلّم الفريق تكراريًا ويستطيع شحن زيادات صغيرة أو عرضها كل أسبوع أو أسبوعين.
- المتطلبات غير مؤكدة أو ستتغير حين يرى المستخدمون برمجيات عاملة.
- الأشخاص الذين يفهمون الحاجة متاحون للتحدث مع من يبنونها، بانتظام على الأقل.
- تحتاج وحدات عمل لترتيب الأولويات والتنبؤ، وتريد أن تكون تلك الوحدات ذات معنى للأعمال.
- تريد اختبارات قبول تعود إلى حاجة مستخدم معلنة.

## متى لا تستخدمه

- العمل تقني حقًا دون أثر مرئي للمستخدم، مثل ترقية محرك قاعدة بيانات. سمّه مهمة وأعطه نتيجة واضحة؛ فإجبار «بصفتي قاعدة بيانات، أريد...» لا يساعد أحدًا.
- المتطلب قاعدة خارجية ثابتة، مثل لائحة تنظيمية أو بروتوكول منشور، حيث توجد المواصفة أصلًا وغير قابلة للتفاوض. أشر إليها واكتب معايير القبول مقابلها.
- لا يتاح أحد يفهم الحاجة للمحادثة. فالبطاقة وحدها أرق مما ينبغي، وستبني الشيء الخاطئ بسرعة.
- العمل بحث بنتيجة مجهولة. استخدم [استكشافًا سريعًا](../الاستكشاف-السريع/) محدد الوقت لتتعلم ما يكفي لكتابة القصص.
- تطلب العقود نطاقًا كاملًا معتمدًا مسبقًا. ما زالت القصص تستطيع تنظيم العمل داخليًا، لكنها لن تحل محل العقد.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تبقي كل وحدة عمل مرتبطة بمستخدم وفائدة | يسهل الظن أن البطاقة القصيرة هي المتطلب كله |
| تُشحن الشرائح الصغيرة مبكرًا وتنتج تغذية راجعة | التقسيم الجيد مهارة؛ والتقسيمات السيئة تنشئ شرائح لا يستطيع أحد استخدامها |
| تنقل المحادثة المعرفة الضمنية التي تفقدها الوثائق | تعتمد على الوصول إلى الأشخاص الذين يحملون تلك المعرفة |
| تعطي معايير القبول تعريف إنجاز مشتركًا قابلًا للاختبار | التفاصيل المبعثرة عبر قصص كثيرة يصعب رؤيتها ككل |
| الأحجام القابلة للمقارنة تجعل التخطيط والتنبؤ ممكنين | قد تتلاعب الفرق بالنقاط أو تعامل القالب طقسًا |

التوتر المحوري بين المحادثة والتوثيق. تراهن القصص على أن الفهم يُبنى بالحديث ويُؤكَّد بالأمثلة، وهو ما ينجح حين يعمل أشخاص المنتج والمهندسون عن قرب ويكون النطاق قابلًا للتعلم. وتتعثر حين تكون المعرفة موزعة على أصحاب مصلحة كثيرين، أو حين يكون النظام كبيرًا لدرجة لا يستطيع أحد رؤية الكل من كومة بطاقات، أو حين يتبدل الفريق وتضيع المحادثات. أبقِ القصص وحدة التسليم، وأضف ما يكفي فقط من السياق الدائم (خريطة قصص، ومسرد للنطاق، وبضع ملاحظات معمارية) لحمل الصورة الكبيرة.

## ملاحظات التنفيذ

- **قسّم عموديًا.** حركات التقسيم الشائعة: حسب خطوة سير العمل، أو حسب قاعدة الأعمال، أو حسب تنوع البيانات، أو المسار السعيد أولًا والحالات الحدية لاحقًا، أو «نسخة بسيطة الآن، ونسخة أفضل لاحقًا». والقصة التي لا تسلّم إلا جدول قاعدة بيانات شريحة أفقية.
- **اكتب المعايير أمثلةً.** «يعرض التوفر بشكل صحيح» غير قابل للاختبار؛ و«بقاء 2 من 20 يعرض شبه ممتلئ» اختبار.
- **نقّح في الوقت المناسب.** فصّل أعلى قائمة المهام قبل أسبوع أو أسبوعين. وتفصيل أسفلها هو [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/) بأوراق لاصقة.
- **ارسم خريطة القصص.** يرتّب رسم خرائط القصص لدى Jeff Patton القصص تحت خطوات رحلة المستخدم، وهو ما يستعيد الصورة الكبيرة التي تفقدها قائمة المهام المسطحة ويساعد على اختيار إصدار أول يعمل من طرف إلى طرف، تمامًا مثل [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/).
- **لا تفرط في الثقة بالقالب.** «بصفتي مستخدمًا، أريد زرًا» يجتاز القالب ولا يقول شيئًا. سمِّ دورًا محددًا وفائدة حقيقية.
- **قدّروا معًا.** تقنيات تحديد الحجم النسبي مثل [بوكر التخطيط](https://en.wikipedia.org/wiki/Planning_poker) مفيدة في الغالب لأن الخلاف يُظهر سوء الفهم مبكرًا.

## استخدامات معروفة

- قدّمت البرمجة القصوى القصص وحدةَ تخطيط لها في أواخر تسعينيات القرن العشرين، ويصفها كتاب Kent Beck *Extreme Programming Explained*.
- كثيرًا جدًا ما تعبّر فرق Scrum عن بنود قائمة مهام المنتج قصصًا، رغم أن Scrum Guide نفسه لا يشترط الصيغة.
- تأتي متتبعات المسائل مثل Jira وAzure DevOps بـ«Story» نوعَ بند عمل مدمجًا.
- تحوّل أدوات على طراز Cucumber وSpecFlow جزء التأكيد من القصة إلى سيناريوهات قابلة للتنفيذ.

## أنماط ذات صلة

- [تعريف الإنجاز](../تعريف-الإنجاز/): معايير جودة تنطبق على كل قصة، تكمّل معايير القبول الخاصة بكل قصة.
- [التطوير الموجه بالسلوك](../التطوير-الموجه-بالسلوك/): ينمّي التأكيد إلى مواصفة مشتركة قابلة للتنفيذ.
- [بافتراض ثم عندما ثم](../بافتراض-ثم-عندما-ثم/): صيغة شائعة لكتابة معايير قبول القصة.
- [الاستكشاف السريع](../الاستكشاف-السريع/): تحقيق محدد الوقت ينتج معرفة كافية لكتابة القصص وتقديرها.
- [الهيكل العظمي الماشي](../الهيكل-العظمي-الماشي/): أول شريحة رقيقة من طرف إلى طرف، وكثيرًا ما تكون القصص القليلة الأولى لمنتج جديد.
- [المنتج الأدنى القابل للتطبيق](../المنتج-الأدنى-القابل-للتطبيق/): مجموعة قصص مختارة لاختبار فرضية أعمال مع مستخدمين حقيقيين.
- [الفريق متعدد الوظائف](../الفريق-متعدد-الوظائف/): شكل الفريق الذي يستطيع حمل قصة عمودية من الفكرة إلى الإنتاج.
- [التصميم الشامل المسبق](../التصميم-الشامل-المسبق/): المقاربة التي تتفاعل القصص ضدها.

## المراجع وقراءات إضافية

- Mike Cohn، *User Stories Applied: For Agile Software Development*، Addison-Wesley، 2004. الكتاب القياسي في كتابة القصص وتقسيمها وتقديرها. <https://www.mountaingoatsoftware.com/books/user-stories-applied>
- Kent Beck وCynthia Andres، *Extreme Programming Explained: Embrace Change*، الطبعة الثانية، Addison-Wesley، 2004.
- Ron Jeffries، «Essential XP: Card, Conversation, Confirmation»، 2001. <https://ronjeffries.com/xprog/articles/expcardconversationconfirmation/>
- Bill Wake، «INVEST in Good Stories, and SMART Tasks»، XP123، 2003.
- Jeff Patton، *User Story Mapping: Discover the Whole Story, Build the Right Product*، O'Reilly Media، 2014.
- Martin Fowler، «UserStory»، martinfowler.com. <https://martinfowler.com/bliki/UserStory.html>
- Gojko Adzic، *Specification by Example*، Manning، 2011.
- Wikipedia، «User story». <https://en.wikipedia.org/wiki/User_story>
