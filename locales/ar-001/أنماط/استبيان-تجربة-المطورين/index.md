---
title: استبيان تجربة المطورين
slug: استبيان-تجربة-المطورين
category: organizational
kind: pattern
summary: اسأل المهندسين، بانتظام وبسرية، كيف تساعد أدواتهم وعملياتهم وبيئتهم عملهم أو تعيقه، واستخدم الإجابات بجانب بيانات الأنظمة لاختيار التحسينات والتحقق منها.
aliases:
  - استبيان تجربة المطورين
  - استبيان DevEx
  - استبيان رضا المطورين
  - استبيان الرضا الهندسي
  - Developer Experience Survey
  - DevEx survey
  - Developer satisfaction survey
  - Engineering satisfaction survey
tags:
  - developer-productivity
  - measurement
  - feedback
  - platform-engineering
related:
  - تجربة-المنتج-ذاتيًا
  - فريق-المنصة
  - المسار-الذهبي
  - الاجتماع-الاسترجاعي
  - الوتيرة-المستدامة
  - الفريق-التمكيني
  - مجتمع-الممارسة
  - هدف-مستوى-الخدمة
---
# استبيان تجربة المطورين

## ملخص

يسأل استبيان تجربة المطورين المهندسين، وفق جدول منتظم وبمجموعة ثابتة من الأسئلة، كيف يبدو عملهم: ما مدى سرعة حلقات التغذية الراجعة لديهم، وكم احتكاكًا تضيفه أدواتهم، وكم مرة يحصلون على وقت دون مقاطعة، وما مدى رضاهم. وتُجمّع النتائج حسب الفريق والمجال، وتُقارن عبر الوقت، وتُقرأ مع بيانات الأنظمة مثل أوقات البناء. والمغزى تقرير ما يُصلح بعد ذلك والتحقق من أن الإصلاح الأخير نجح.

## أسماء أخرى

استبيان DevEx، واستبيان رضا المطورين، واستبيان الرضا الهندسي. وتعطي بعض الشركات استبيانها اسمًا داخليًا؛ والصيغة نفسها.

## الغرض

قياس أجزاء [إنتاجية المطورين](https://en.wikipedia.org/wiki/Developer_productivity) التي لا يستطيع الإبلاغ عنها إلا المطورون (الاحتكاك، والمقاطعات، والثقة، والرضا) حتى يذهب الاستثمار في الأدوات والعمليات حيث يزيل أكبر قدر من الألم، وحتى تستطيع معرفة هل فعل ذلك.

## المشكلة

تخيّل مؤسسة هندسية من 400 شخص بها [فريق منصة](../فريق-المنصة/) مسؤول عن التكامل المستمر (CI)، وبيئات التطوير المحلية، وأدوات النشر. وتسأل القيادة فريق المنصة سؤالًا عادلًا: «أين ينبغي أن نستثمر الربع القادم، وكيف سنعرف أن ذلك ساعد؟».

لدى فريق المنصة لوحات معلومات. متوسط مدة التكامل المستمر أحد عشر دقيقة. وتكرار النشر سليم. وتُدمج طلبات السحب في نحو يوم. وبهذه الأرقام، تبدو الأمور جيدة، ويُغرى الفريق بقضاء الربع في ترحيل يجده مثيرًا.

لكن الأرقام تفوّت ما يشكو منه المهندسون فعلًا في أحاديث الممرات: البيئة المحلية تستغرق نصف يوم للإعداد وتنكسر بعد كل تحديث اعتماديات؛ والاختبارات المتقلبة من طرف إلى طرف تفرض إعادات تشغيل، فيكون وقت التكامل المستمر *المعاش* أقرب إلى أربعين دقيقة؛ وتوثيق الخدمات الداخلية مبعثر؛ وتنتظر فرق الجوال يومين لمراجعة الكود من مراجع واحد محمّل فوق طاقته. وبعض هذا غير مرئي للقياسات لأنه يحدث على الحواسيب المحمولة أو في رؤوس الناس. وبعضه مرئي لكن المتوسطات تغرقه. والأصوات الأعلى في الممرات ليست عينة ممثِّلة: إنهم من يصادف جلوسهم قرب فريق المنصة.

تحتاج طريقة لسماع الجميع، باتساق، بصيغة تستطيع مقارنتها عبر الفرق وعبر الوقت، دون تحويلها إلى تقييم أداء.

## السياق والقوى المؤثرة

- **مقاييس النشاط سهلة الجمع وسهلة سوء القراءة.** الإيداعات، وطلبات السحب، وأسطر الكود تقول القليل عن قدرة الناس على أداء عمل جيد، وتدعو إلى التلاعب، كما يتنبأ [قانون غودهارت](https://en.wikipedia.org/wiki/Goodhart%27s_law).
- **بعض الاحتكاك لا يراه إلا من يشعر به.** الحمل المعرفي، والمقاطعات، والتوثيق المربك لا تترك أثرًا في سجلات الأنظمة.
- **الإدراك وبيانات الأنظمة يختلفان، وكلاهما مفيد.** البناء السريع الذي لا يثق به المهندسون ما زال مشكلة.
- **الإجابات الصادقة تحتاج أمانًا.** لن يبلّغ الناس عن مدير سيئ أو إلزام مكروه إن خشوا التعرف عليهم.
- **إرهاق الاستبيانات حقيقي.** الاستبيانات الطويلة أو المتكررة تحصل على معدلات استجابة منخفضة وإجابات مهملة.
- **السؤال يخلق التزامًا.** الاستبيان الذي تختفي نتائجه يعلّم الناس أن الإجابة بلا جدوى، ويُظهر ذلك معدل الاستجابة التالي.

## الحل

نفّذ استبيانًا قصيرًا متكررًا سريًا بنواة ثابتة من الأسئلة، وحلّله حسب الفريق وحسب مجال سير عمل المطورين، وأغلق الحلقة علنًا بالتصرف بناءً على ما يكشفه.

يجادل إطار SPACE (الرضا والرفاه، والأداء، والنشاط، والتواصل والتعاون، والكفاءة والتدفق) لـForsgren وزملائها بأن الإنتاجية لا يمكن التقاطها بمقياس واحد وينبغي قياسها عبر عدة أبعاد، بمزج البيانات الإدراكية من الناس مع بيانات الأنظمة من الأدوات. ويضيّق إطار DevEx اللاحق لـNoda وStorey وForsgren وGreiler تركيز الاستبيان إلى ثلاثة أبعاد يختبرها المطورون مباشرة: **حلقات التغذية الراجعة** (ما مدى سرعة معرفتك هل يعمل شيء)، و**الحمل المعرفي** (كم يجب أن تحمل في رأسك لإنجاز الأمور)، و**حالة التدفق** (كم مرة تستطيع العمل دون مقاطعة).

المشاركون:

- **مالك الاستبيان**: عادةً فريق منصة، أو إنتاجية مطورين، أو [فريق تمكيني](../الفريق-التمكيني/)، مع راعٍ في القيادة الهندسية.
- **الأداة**: من 15 إلى 30 سؤالًا، معظمها على [مقياس ليكرت](https://en.wikipedia.org/wiki/Likert_scale)، كلٌّ منها مرتبط ببُعد ومجال من سير العمل (البناء، والاختبار، والمراجعة، والنشر، والتوثيق، والمناوبة)، إضافة إلى سؤال أو اثنين مفتوحي النص. وتبقى الأسئلة الجوهرية ثابتة حتى تكون الاتجاهات ذات معنى.
- **المستجيبون**: كل المهندسين، يُدعون وفق إيقاع متوقع، عادةً فصليًا أو مرتين سنويًا.
- **طبقة السرية**: تجمع عضوية الفريق للتجميع لكنها لا تبلّغ أبدًا عن مجموعات أصغر من حجم أدنى، وهي فكرة مرتبطة بـ[إخفاء الهوية k](https://en.wikipedia.org/wiki/K-anonymity).
- **التحليل**: درجات الاستحسان لكل سؤال، ولكل فريق، ولكل مجال، مقارنة بالجولة السابقة ومربوطة بمقاييس الأنظمة (مدة التكامل المستمر، ومعدل الاختبارات المتقلبة، وزمن انتظار المراجعة).
- **حلقة الفعل**: نتائج منشورة، وعدد صغير من التحسينات الملتزم بها، ومتابعة في الجولة التالية للتحقق من أن الدرجات تحركت.

الاستبيان أداة تشخيص، لا لوحة نتائج. يخبرك أين تنظر، والعمل اللاحق (المقابلات، والقياسات، و[تجربة المنتج ذاتيًا](../تجربة-المنتج-ذاتيًا/) للأدوات المعنية) يخبرك ما تغيّره.

## البنية

```mermaid
flowchart LR
    Design["Stable question set\nmapped to dimensions and areas"] --> Run["Run survey\n(quarterly, confidential)"]
    Run --> Agg["Aggregate by team and area\n(suppress small groups)"]
    Telemetry["System data:\nCI time, flaky tests, review latency"] --> Agg
    Agg --> Pick["Pick top 2 or 3 friction points"]
    Pick --> Act["Improve tooling or process"]
    Act --> Share["Publish results and commitments"]
    Share --> Run
```

تبدأ الحلقة بأداة ثابتة حتى تكون كل جولة قابلة للمقارنة بالسابقة. وتُجمّع الاستجابات على مستوى لا يمكن فيه التعرف على أحد، ثم تُربط بالقياسات للمجالات نفسها. ويختار المالك عددًا صغيرًا من نقاط الاحتكاك للعمل عليها، ويقول ذلك علنًا، ويتحقق في الجولة التالية هل تحسنت تلك الدرجات. والدورة هي النمط؛ والاستبيان لمرة واحدة مجرد استطلاع.

## مثال

ينمذج كود TypeScript أدناه جولة استبيان: أسئلة مرتبطة بأبعاد DevEx ومجالات سير العمل، واستجابات سرية، وتجميعًا لكل فريق مع حجب المجموعات الصغيرة، ومقارنة بين الجولات، وقائمة مرتبة من نقاط الاحتكاك تربط استحسان الاستبيان بالقياسات.

```typescript
type Dimension = "feedback-loops" | "cognitive-load" | "flow-state" | "satisfaction";
type Area = "local-dev" | "ci" | "code-review" | "deploy" | "docs" | "on-call";
type Likert = 1 | 2 | 3 | 4 | 5;

interface Question {
  id: string;
  text: string;
  dimension: Dimension;
  area: Area;
}

interface Response {
  respondentTeam: string; // no individual identifier is stored
  answers: Record<string, Likert | undefined>; // undefined means skipped
}

interface AreaTelemetry {
  area: Area;
  metric: string;
  value: number;
  unit: string;
}

interface Score {
  favorable: number; // share of 4s and 5s, 0..1
  responses: number;
}

const MIN_GROUP_SIZE = 5;

function score(values: readonly Likert[]): Score {
  const favorable = values.filter((v) => v >= 4).length;
  return { favorable: values.length ? favorable / values.length : 0, responses: values.length };
}

export class SurveyRound {
  constructor(
    public readonly id: string,
    private readonly questions: readonly Question[],
    private readonly responses: readonly Response[],
  ) {}

  private answersFor(questionId: string, team?: string): Likert[] {
    return this.responses
      .filter((r) => team === undefined || r.respondentTeam === team)
      .map((r) => r.answers[questionId])
      .filter((a): a is Likert => a !== undefined);
  }

  byQuestion(): Map<string, Score> {
    return new Map(this.questions.map((q) => [q.id, score(this.answersFor(q.id))]));
  }

  // Teams below the minimum size are reported as suppressed, never as numbers.
  byTeam(questionId: string): Map<string, Score | "suppressed"> {
    const teams = new Set(this.responses.map((r) => r.respondentTeam));
    const result = new Map<string, Score | "suppressed">();
    for (const team of teams) {
      const values = this.answersFor(questionId, team);
      result.set(team, values.length < MIN_GROUP_SIZE ? "suppressed" : score(values));
    }
    return result;
  }

  frictionRanking(previous: SurveyRound | undefined, telemetry: readonly AreaTelemetry[]) {
    const now = this.byQuestion();
    const before = previous?.byQuestion();
    return this.questions
      .map((q) => {
        const current = now.get(q.id)!;
        const prior = before?.get(q.id);
        return {
          question: q.text,
          area: q.area,
          dimension: q.dimension,
          favorable: Math.round(current.favorable * 100),
          change: prior ? Math.round((current.favorable - prior.favorable) * 100) : undefined,
          telemetry: telemetry.filter((t) => t.area === q.area).map((t) => `${t.metric}: ${t.value} ${t.unit}`),
        };
      })
      .sort((a, b) => a.favorable - b.favorable);
  }
}
```

وهذا فريق المنصة يقرأ نتائج الربع الرابع بجانب الربع الثالث، بعد قضاء الربع في الاختبارات المتقلبة.

```typescript
const questions: Question[] = [
  { id: "ci-trust", text: "I trust CI results without rerunning them", dimension: "feedback-loops", area: "ci" },
  { id: "local-setup", text: "I can get a working local environment quickly", dimension: "feedback-loops", area: "local-dev" },
  { id: "docs-find", text: "I can find documentation for services I depend on", dimension: "cognitive-load", area: "docs" },
  { id: "focus", text: "I regularly get two or more hours of uninterrupted focus time", dimension: "flow-state", area: "on-call" },
];

declare function loadResponses(roundId: string): Promise<Response[]>;
declare function loadTelemetry(): Promise<AreaTelemetry[]>;

const [q3Responses, q4Responses, telemetry] = await Promise.all([
  loadResponses("2026-Q3"),
  loadResponses("2026-Q4"),
  loadTelemetry(), // for example: { area: "ci", metric: "flaky rerun rate", value: 4, unit: "%" }
]);

const q3 = new SurveyRound("2026-Q3", questions, q3Responses);
const q4 = new SurveyRound("2026-Q4", questions, q4Responses);

for (const item of q4.frictionRanking(q3, telemetry)) {
  const delta = item.change === undefined ? "new" : `${item.change >= 0 ? "+" : ""}${item.change} pts`;
  console.log(`${item.favorable}% favorable (${delta}) ${item.question} [${item.telemetry.join("; ")}]`);
}

for (const [team, s] of q4.byTeam("focus")) {
  console.log(team, s === "suppressed" ? "too few responses to report" : `${Math.round(s.favorable * 100)}%`);
}
```

ثلاثة خيارات تصميمية أهم من الكود. تحمل الاستجابات فريقًا، لا شخصًا، وتُحجب الفرق الصغيرة، فلا يستطيع مدير فريق من ثلاثة أشخاص استنتاج من أجاب بماذا. ويرتبط كل سؤال بمجال حتى تهبط درجات الاستبيان بجانب القياسات للجزء نفسه من سير العمل، وهناك تظهر الخلافات المثيرة. ويبلّغ الترتيب عن التغير منذ الجولة الأخيرة، لأن عمل الاستبيان أن يخبرك هل حرّك العمل على الاختبارات المتقلبة فعلًا «أثق بنتائج التكامل المستمر»، لا أن ينتج درجة واحدة.

## متى تستخدمه

- لديك، أو أنت على وشك تمويل، جهد منصة، أو أدوات، أو إنتاجية مطورين وتحتاج اختيار أولوياته وتبريرها.
- تبدو مقاييس الأنظمة سليمة لكن المهندسين يبلّغون عن احتكاك، أو تشك في أنهم سيفعلون إن سُئلوا.
- المؤسسة كبيرة بما يكفي (عشرات المهندسين أو أكثر) أن أحاديث الممرات لم تعد تصل إلى الجميع.
- تريد التحقق من أن تحسينًا، مثل [مسار ذهبي](../المسار-الذهبي/) جديد أو بناء أسرع، غيّر فعلًا كيف يبدو العمل.
- تريد إنذارًا مبكرًا بمشكلات في [الوتيرة المستدامة](../الوتيرة-المستدامة/)، مثل تزايد المقاطعات أو تراجع الرضا.

## متى لا تستخدمه

- في فريق صغير بما يكفي أن [الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/) أو محادثة مباشرة تغطي الجميع؛ فالاستبيان الرسمي يضيف عبئًا ولا يستطيع إبقاء الإجابات سرية.
- حين لا يملك أحد السعة أو السلطة للتصرف بناءً على النتائج. فتنفيذ استبيان ستتجاهله يضر بالثقة أكثر من عدم السؤال.
- مقياسَ أداء فرديًا، أو لترتيب الفرق مقابل بعضها. فسيجيب الناس استراتيجيًا، وستتوقف البيانات عن أن تكون صادقة.
- بديلًا عن مقاييس الأنظمة. فأهداف الموثوقية وزمن الاستجابة مكانها [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/)؛ والاستبيان يكمّل القياسات، لا يحل محلها.
- حين تحتاج إجابة سريعة عن سؤال محدد واحد. قابل حفنة من المهندسين أو راقب أحدهم يستخدم الأداة بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يلتقط الاحتكاك الذي لا تستطيع القياسات رؤيته | البيانات المبلّغ عنها ذاتيًا عرضة لـ[انحياز الاستجابة](https://en.wikipedia.org/wiki/Response_bias) والمزاج |
| يصل إلى كل مهندس، لا الأعلى صوتًا فقط | يكلف وقت الجميع ويخاطر بإرهاق الاستبيانات |
| يعطي اتجاهًا قابلًا للمقارنة عبر الوقت | تحتاج الاتجاهات أداة ثابتة، وهو ما يحدّ من تغيير الأسئلة |
| يساعد على ترتيب أولويات الاستثمار في الأدوات وتبريره | يُساء استخدامه بسهولة لوحةَ نتائج للفرق أو المديرين |
| يشير إلى أن القيادة تهتم بكيف يبدو العمل | النتائج التي لا يُتصرف بناءً عليها تآكل الثقة ومعدلات الاستجابة المستقبلية |

التوتر المحوري بين القياس والثقة. كلما استُخدمت النتائج للحكم (على الفرق، أو المديرين، أو فريق المنصة نفسه)، قلّ صدق الإجابات. وكلما حُميت (التجميع، والحجب، ولا ترتيب)، قلّت دقة البيانات. واحسمه لصالح الثقة: أبلغ على المستوى الذي يحدث فيه الفعل (مجال من سير العمل، أو مجموعة فرق)، لا على المستوى الفردي أبدًا، وأنفق مصداقية الاستبيان على تحسينات مرئية لا على المقارنات.

## ملاحظات التنفيذ

- **أبقه قصيرًا.** من عشر إلى خمس عشرة دقيقة على الأكثر. كل سؤال تضيفه يخفض الإكمال وجودة الإجابات.
- **جمّد مجموعة جوهرية من الأسئلة.** بدّل بضعة أسئلة اختيارية في كل جولة للموضوعات الحالية، لكن أبقِ النواة ثابتة لعام على الأقل.
- **اسأل عن التجربة، لا عن آراء في الأشخاص.** «أستطيع إيجاد توثيق للخدمات التي أعتمد عليها» قابل للتنفيذ؛ و«فريق المنصة متعاون» يدعو السياسة.
- **انشر النتائج في غضون أسابيع قليلة**، مع الشيئين أو الثلاثة التي ستعمل عليها ومالك لكلٍّ منها.
- **اقرن الدرجات بالقياسات والمقابلات.** حين يقول الاستبيان إن التكامل المستمر غير جدير بالثقة وتقول لوحة المعلومات إنه بخير، فالفجوة هي الاكتشاف.
- **راقب معدل الاستجابة.** المعدل المتراجع نتيجة بحد ذاته، تعني عادةً أن الناس لم يعودوا يصدقون أن الإجابات تقود إلى التغيير.
- **انتبه لـ[أثر هوثورن](https://en.wikipedia.org/wiki/Hawthorne_effect) والموسمية.** تنخفض الدرجات بعد إعادات التنظيم وأثناء فترات الضغط؛ قارن المتشابه بالمتشابه.
- **استخدم المجتمعات للتعمق.** [مجتمع الممارسة](../مجتمع-الممارسة/) للاختبار أو عمل الواجهات الأمامية مكان جيد لاستكشاف سبب انخفاض درجة.

## استخدامات معروفة

- وصفت Google تنفيذ استبيان متكرر للرضا الهندسي ودمجه مع مقاييس قائمة على السجلات في عمودها «Developer Productivity for Humans» في *IEEE Software*.
- نفّذ برنامج DORA (DevOps Research and Assessment) استبيانات سنوية كبيرة منذ 2014، تُنشر تقاريرَ State of DevOps، والبحث وراء *Accelerate* قائم على الاستبيانات.
- طوّر إطاري SPACE وDevEx باحثون في Microsoft، وGitHub، وجامعة Victoria من بين آخرين، وكلاهما يوصي ببيانات الاستبيانات مدخلًا جوهريًا.
- تنشر شركات كثيرة تدير منصات مطورين داخلية استبيانات مطورين فصلية مدخلًا رئيسيًا لخرائط طريق المنصات.

## أنماط ذات صلة

- [تجربة المنتج ذاتيًا](../تجربة-المنتج-ذاتيًا/): يشعر البنّاؤون بالتجربة مباشرة؛ ويسمعها الاستبيان من الجميع.
- [فريق المنصة](../فريق-المنصة/): أشيع مالك ومستهلك لنتائج الاستبيان.
- [المسار الذهبي](../المسار-الذهبي/): استجابة متكررة لنتائج الاستبيان، وينبغي أن يظهر تبنيه في الجولة التالية.
- [الاجتماع الاسترجاعي](../الاجتماع-الاسترجاعي/): تغذية راجعة حوارية على مستوى الفريق؛ والاستبيان هو النظير الكمي على مستوى المؤسسة.
- [الوتيرة المستدامة](../الوتيرة-المستدامة/): درجات التدفق والرضا إنذارات مبكرة حين تصبح الوتيرة غير مستدامة.
- [الفريق التمكيني](../الفريق-التمكيني/): وسيلة جيدة للتصرف بناءً على نتائج تحتاج تدريبًا لا أدوات.
- [مجتمع الممارسة](../مجتمع-الممارسة/): مكان للتحقيق في الدرجات المنخفضة في حرفة محددة وإصلاحها.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): أهداف على مستوى الأنظمة تكمّل بيانات الاستبيان الإدراكية.

## المراجع وقراءات إضافية

- Nicole Forsgren وMargaret-Anne Storey وChandra Maddila وThomas Zimmermann وBrian Houck وJenna Butler، «The SPACE of Developer Productivity: There's more to it than you think»، *ACM Queue*، المجلد 19، العدد 1، 2021. <https://doi.org/10.1145/3454122.3454124>
- Abi Noda وMargaret-Anne Storey وNicole Forsgren وMichaela Greiler، «DevEx: What Actually Drives Productivity»، *ACM Queue*، 2023. <https://doi.org/10.1145/3595878>
- Michaela Greiler وMargaret-Anne Storey وAbi Noda، «An Actionable Framework for Understanding and Improving Developer Experience»، *IEEE Transactions on Software Engineering*، 2022.
- Nicole Forsgren وJez Humble وGene Kim، *Accelerate: The Science of Lean Software and DevOps*، IT Revolution، 2018. <https://itrevolution.com/product/accelerate/>
- DORA، برنامج البحث وتقارير State of DevOps. <https://dora.dev/research/>
- Ciera Jaspan وCollin Green، عمود «Developer Productivity for Humans»، *IEEE Software*، من 2022 فصاعدًا.
- Tim Cochran، «Maximizing Developer Effectiveness»، martinfowler.com، 2021. <https://martinfowler.com/articles/developer-effectiveness.html>
- Robert M. Groves وFloyd J. Fowler Jr. وMick P. Couper وJames M. Lepkowski وEleanor Singer وRoger Tourangeau، *Survey Methodology*، الطبعة الثانية، Wiley، 2009.
- Wikipedia، «Developer experience». <https://en.wikipedia.org/wiki/Developer_experience>
