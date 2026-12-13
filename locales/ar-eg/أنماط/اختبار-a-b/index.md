---
title: اختبار A/B
slug: اختبار-a-b
category: devops
kind: pattern
summary: أسند المستخدمين عشوائيًا إلى التجربة الحالية أو إلى متغير، وقِس مقياسًا مختارًا مسبقًا لكل مجموعة، واستخدم الإحصاء لتقرير هل سبب المتغير تحسنًا فعلًا.
aliases:
  - اختبار A/B
  - التجربة المضبوطة عبر الإنترنت
  - الاختبار المقسم
  - اختبار الدلاء
  - A/B Testing
  - Online Controlled Experiment
  - Split Testing
  - Bucket Testing
tags:
  - experimentation
  - product-analytics
  - statistics
  - release-engineering
related:
  - مفتاح-الميزة
  - إصدار-الكناري
  - الإطلاق-المظلم
  - مقاييس-التطبيق
  - التسليم-المستمر
  - هدف-مستوى-الخدمة
  - النشر-الأزرق-والأخضر
---
# اختبار A/B

## ملخص

يقسم اختبار A/B، أو التجربة المضبوطة عبر الإنترنت، المستخدمين عشوائيًا إلى مجموعة ضابطة تحتفظ بالتجربة الحالية ومجموعة معالجة أو أكثر تحصل على تغيير. يبقى كل شيء آخر كما هو، فيمكن نسب الفرق في المقياس الذي اخترته مسبقًا إلى التغيير، حالما يخبرك الإحصاء بأنه أكبر من الصدفة. إنه يحوّل جدالات المنتج («سيحب المستخدمون صفحة الدفع الجديدة») إلى قياسات.

## أسماء أخرى

التجربة المضبوطة عبر الإنترنت (Online Controlled Experiment، المصطلح الذي يفضله Kohavi وTang وXu)، والاختبار المقسم (Split Testing)، واختبار الدلاء (Bucket Testing). والاختبار بعدة معالجات اختبار A/B/n؛ والذي ينوّع عدة عوامل في آن [اختبار متعدد المتغيرات](https://en.wikipedia.org/wiki/Multivariate_testing_in_marketing).

## الغرض

إثبات هل يسبب تغيير نتيجة أفضل للمستخدمين أو للعمل، بتطبيق منطق [التجربة العشوائية المضبوطة](https://en.wikipedia.org/wiki/Randomized_controlled_trial) على برمجيات حية، واتخاذ قرارات الشحن بناءً على ذلك الدليل.

## المشكلة

تعيد وكالة سفر إلكترونية تصميم صفحة حجز الفنادق: صور أكبر، وزر «احجز» لاصق، وصناديق بيع إضافي أقل. المصممون واثقون. وفي الأسبوع التالي للإطلاق، ترتفع الحجوزات 3 بالمئة، ويحتفل الفريق. ثم يشير أحد إلى أن الأسبوع التالي للإطلاق كان أيضًا بداية العطلات المدرسية، وأن منافسًا تعطل يوم الأربعاء، وأن التسويق ضاعف ميزانية إعلانات البحث. هل كان إعادة التصميم مسؤولًا عن الثلاثة بالمئة؟ هل ساعد أصلًا؟ ربما كانت الحجوزات سترتفع 6 بالمئة دونه.

لا تستطيع مقارنات ما قبل وما بعد إجابة هذه الأسئلة، لأن كل شيء آخر يتغير مع الوقت أيضًا. والحدس ليس أفضل: الخبرة المنشورة من برامج التجريب الكبيرة في Microsoft، وGoogle، وغيرهما أن معظم الأفكار لا تحسّن المقاييس التي صُممت لتحسينها، وبعضها يجعلها أسوأ. ودون مقارنة مضبوطة، تشحن الفرق تلك الأفكار وتنسب إليها أيًّا ما جلبه التقويم.

## السياق والقوى المؤثرة

- **الارتباط ليس سببية.** تحرّك الموسمية، والتسويق، والانقطاعات، والأخبار كلها المقاييس؛ والعشوائية وحدها تفصل أثر تغييرك.
- **الآثار صغيرة.** كثيرًا ما تكون التحسينات الحقيقية جزءًا من بالمئة، فيحتاج اكتشافها مستخدمين كثيرين وإحصاءً دقيقًا.
- **الوقت يكلّف مالًا.** كل يوم تجري فيه تجربة، قد يحصل نصف المستخدمين على التجربة الأسوأ، وينتظر الفريق إجابة.
- **تغريك مقاييس كثيرة.** انظر إلى خمسين مقياسًا وسيبدو بعضها ذا دلالة بالصدفة ([مشكلة المقارنات المتعددة](https://en.wikipedia.org/wiki/Multiple_comparisons_problem)).
- **يجب أن تكون للمستخدمين تجربة متسقة.** المستخدم الذي يرى صفحة الدفع القديمة في زيارة والجديدة في التالية مرتبك، وبياناته ملوثة.
- **تختلف الآثار قصيرة المدى عن طويلة المدى.** قد يفوز تغيير بالنقرات هذا الأسبوع ويخسر بالاحتفاظ هذا الربع؛ ويزول بريق الجدة.

## الحل

ابنِ قدرة تجريب من أربعة أجزاء، ومرر كل تغيير منتج مهم عبرها.

1. **الإسناد.** اربط كل مستخدم حتميًا بمتغير بتجزئة معرّف مستقر مع ملح خاص بالتجربة، فيكون الإسناد عشوائيًا عبر المستخدمين، ومستقرًا لكل مستخدم، ومستقلًا عبر التجارب.
2. **التعريض.** قدّم المتغير عبر [مفتاح الميزة](../مفتاح-الميزة/) («مبدّل تجربة» بمصطلحات Pete Hodgson) وسجّل حدث تعريض في اللحظة التي يواجه فيها المستخدم الفرق فعلًا، لا مجرد حين يُسند.
3. **القياس.** اربط التعريضات بأحداث النتائج واحسب، لكل متغير، معيار التقييم الإجمالي (OEC): المقياس، المختار قبل بدء التجربة، الذي يعرّف النجاح. وأضف مقاييس حارسة (الكمون، والأخطاء، والإيرادات، وإلغاءات الاشتراك) يجب ألا تسوء.
4. **التحليل.** شغّل [اختبار فرضية إحصائيًا](https://en.wikipedia.org/wiki/Statistical_hypothesis_test) يقارن المعالجة بالضابطة، بعد التحقق أولًا من سلامة التقسيم نفسه، ثم قرر: اشحن، أو كرر، أو تخلَّ.

المشاركون هم **تعريف التجربة** (المتغيرات، وتوزيع الحركة، وOEC، والحراس، وحجم العينة)، و**خدمة الإسناد**، و**تنفيذ المتغير**، و**خط الأحداث**، و**محرك التحليل**.

كيف يختلف عن جيرانه:

- **[إصدار الكناري](../إصدار-الكناري/)** يقسم الحركة أيضًا، لكنه يسأل سؤالًا تشغيليًا («هل البناء الجديد سليم كالقديم؟»)، ويجري دقائق إلى ساعات، ويقارن مقاييس تقنية بعتبات فضفاضة. ويسأل اختبار A/B سؤال منتج، ويجري أيامًا أو أسابيع، ويحتاج اختبارًا بقوة إحصائية لائقة.
- **[مفتاح الميزة](../مفتاح-الميزة/)** آلية تقديم المتغيرات. وتشغيل ميزة لخمسين بالمئة من المستخدمين ليس تجربة حتى تضيف إسنادًا عشوائيًا مستقرًا، وتسجيل تعريض، وتحليلًا مسجلًا مسبقًا.
- **[الإطلاق المظلم](../الإطلاق-المظلم/)** يخفي النتائج عن المستخدمين تمامًا، فيستطيع قياس سلوك النظام لكن لا سلوك المستخدمين أبدًا.
- **[قاطع الطريق متعدد الأذرع](https://en.wikipedia.org/wiki/Multi-armed_bandit)** ينقل الحركة نحو المتغير الفائز أثناء جريان الاختبار. يقلل ذلك كلفة الاستكشاف لكنه يجعل الاستدلال النظيف أصعب؛ ويلائم الخيارات قصيرة العمر مثل العناوين أكثر من قرارات المنتج.

## البنية

```mermaid
flowchart LR
    User[User] --> Assign[Assignment: hash of user ID and salt]
    Assign -- control --> A[Current experience]
    Assign -- treatment --> B[Variant]
    A --> Exposure[Exposure events]
    B --> Exposure
    A --> Outcomes[Outcome events]
    B --> Outcomes
    Exposure --> Analysis[Analysis: SRM check, OEC, guardrails]
    Outcomes --> Analysis
    Analysis --> Decision{Ship, iterate, or abandon}
```

يصل مستخدم ويُجزّأ إلى دلو، يُربط بالضابطة أو المعالجة. ويعرض التطبيق التجربة المقابلة ويسجّل تعريضًا. وتتدفق أحداث النتائج (الحجوزات، والنقرات، والإيرادات) إلى الخط نفسه. ويربط التحليل الاثنين، ويتحقق من أن للمجموعات الأحجام المتوقعة، ويحسب OEC والحراس لكل مجموعة، ويبلّغ عن أحجام الأثر مع فترات الثقة والقيم الاحتمالية.

## مثال

يستخدم الإسناد [تجزئة FNV-1a](https://en.wikipedia.org/wiki/Fowler%E2%80%93Noll%E2%80%93Vo_hash_function) لمعرّف المستخدم وملح التجربة لوضع كل مستخدم في واحد من 10,000 دلو. واستخدام الدلاء بدلًا من تقسيم مباشر يدعك تجري تجربة على 20 بالمئة من الحركة ثم توسعها لاحقًا دون إعادة خلط أي أحد أُسند أصلًا.

```typescript
export interface Experiment {
  key: string;                 // also the salt, so experiments are independent
  trafficPercent: number;      // share of all users in the experiment at all
  variants: Array<{ name: string; weight: number }>; // weights sum to 100
}

const BUCKETS = 10_000;

function fnv1a(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function assign(experiment: Experiment, userId: string): string | null {
  const bucket = fnv1a(`${experiment.key}:${userId}`) % BUCKETS;
  const inExperiment = bucket < (experiment.trafficPercent / 100) * BUCKETS;
  if (!inExperiment) return null; // user sees the default and is not analyzed

  // Re-hash for the variant split so traffic changes do not move users between variants.
  const point = (fnv1a(`${experiment.key}:variant:${userId}`) % BUCKETS) / BUCKETS * 100;
  let cumulative = 0;
  for (const variant of experiment.variants) {
    cumulative += variant.weight;
    if (point < cumulative) return variant.name;
  }
  return experiment.variants[experiment.variants.length - 1].name;
}
```

في صفحة الحجز، يُختار المتغير ويُسجّل التعريض فقط حين تُعرض الصفحة التي تختلف فعلًا.

```typescript
declare function track(event: string, props: Record<string, string | number>): void;
declare function renderClassicHotelPage(hotelId: string): string;
declare function renderRedesignedHotelPage(hotelId: string): string;

const hotelPageRedesign: Experiment = {
  key: "hotel-page-redesign-2026-11",
  trafficPercent: 100,
  variants: [
    { name: "control", weight: 50 },
    { name: "treatment", weight: 50 },
  ],
};

export function renderHotelPage(userId: string, hotelId: string): string {
  const variant = assign(hotelPageRedesign, userId) ?? "control";
  track("experiment_exposure", { experiment: hotelPageRedesign.key, variant, userId });
  return variant === "treatment" ? renderRedesignedHotelPage(hotelId) : renderClassicHotelPage(hotelId);
}
```

يتحقق التحليل أولًا من [عدم تطابق نسبة العينة](https://en.wikipedia.org/wiki/Sample_ratio_mismatch) (SRM): إن أنتج تقسيم 50/50 عدد 50,000 و48,500 مستخدم، فشيء مكسور (إعادة توجيه تفقد المستخدمين، أو مرشح روبوتات، أو انهيار في متغير) ولا يمكن الوثوق بأي نتيجة أخرى. ثم يشغّل [اختبار z لنسبتين](https://en.wikipedia.org/wiki/Two-proportion_Z-test) على معدل التحويل.

```typescript
interface GroupResult { users: number; conversions: number }

// Standard normal CDF via the Abramowitz and Stegun approximation of erf (error below 1.5e-7).
function normalCdf(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

function twoSidedP(z: number): number {
  return 2 * (1 - normalCdf(Math.abs(z)));
}

export function sampleRatioMismatchP(control: number, treatment: number, expectedShare = 0.5): number {
  const total = control + treatment;
  const expectedControl = total * expectedShare;
  const expectedTreatment = total - expectedControl;
  const chiSquare =
    (control - expectedControl) ** 2 / expectedControl + (treatment - expectedTreatment) ** 2 / expectedTreatment;
  return twoSidedP(Math.sqrt(chiSquare)); // chi-square with 1 degree of freedom
}

export interface Analysis {
  srmP: number;
  controlRate: number;
  treatmentRate: number;
  relativeLift: number;
  pValue: number;
  ci95: [number, number]; // absolute difference in rates
  verdict: "invalid: sample ratio mismatch" | "significant" | "not significant";
}

export function analyzeConversion(control: GroupResult, treatment: GroupResult, alpha = 0.05): Analysis {
  const srmP = sampleRatioMismatchP(control.users, treatment.users);
  const p1 = control.conversions / control.users;
  const p2 = treatment.conversions / treatment.users;
  const pooled = (control.conversions + treatment.conversions) / (control.users + treatment.users);
  const sePooled = Math.sqrt(pooled * (1 - pooled) * (1 / control.users + 1 / treatment.users));
  const z = (p2 - p1) / sePooled;
  const se = Math.sqrt((p1 * (1 - p1)) / control.users + (p2 * (1 - p2)) / treatment.users);
  const diff = p2 - p1;

  return {
    srmP,
    controlRate: p1,
    treatmentRate: p2,
    relativeLift: diff / p1,
    pValue: twoSidedP(z),
    ci95: [diff - 1.96 * se, diff + 1.96 * se],
    verdict: srmP < 0.001 ? "invalid: sample ratio mismatch" : twoSidedP(z) < alpha ? "significant" : "not significant",
  };
}

// Usage after the planned two weeks, never earlier
const result = analyzeConversion(
  { users: 412_388, conversions: 16_908 },  // control: 4.10%
  { users: 411_920, conversions: 17_507 },  // treatment: 4.25%
);
console.log(result.verdict, (result.relativeLift * 100).toFixed(2) + "% lift", result.pValue.toFixed(4));
```

بهذه الأرقام يكون الرفع نحو 3.7 بالمئة نسبيًا والقيمة الاحتمالية أقل بكثير من 0.05، فإعادة التصميم ساعدت على الأرجح جدًا. وتضيف المنصات الحقيقية تقليل التباين (مثل CUPED، الذي يستخدم بيانات ما قبل التجربة)، ومقاييس النسب بطريقة دلتا، وتصحيحات لإجراء اختبارات كثيرة، لكن الشكل هو نفسه.

## متى تستخدمه

- تجري تغيير منتج قيمته غير مؤكدة وقابلة للقياس: تخطيط جديد، أو خوارزمية ترتيب، أو عرض تسعير، أو تدفق إعداد، أو نموذج توصيات.
- لديك حركة كافية لاكتشاف حجم الأثر الذي يهمك خلال وقت معقول؛ أجرِ حساب [قوة إحصائية](https://en.wikipedia.org/wiki/Statistical_power) أولًا.
- يمكن قياس النتيجة خلال مدة التجربة، أو عبر وكيل قصير المدى موثوق.
- يختلف الناس حول هل التغيير جيد، وتريد بيانات بدلًا من رأي الشخص الأعلى أجرًا لتقرر.
- تريد التقاط الضرر غير المقصود، مثل ميزة تحسّن النقرات لكنها تبطئ الصفحة أو تخفض الإيرادات.

## متى لا تستخدمه

- لسلامة الإصدار التشغيلية. للتحقق هل بناء جديد سليم، استخدم [إصدار الكناري](../إصدار-الكناري/)؛ تلائم عتباته ومقياسه الزمني ذلك السؤال.
- حين تكون الحركة أقل من أن تبلغ الدلالة في أسابيع. لا تستطيع أداة B2B بـ400 عميل اكتشاف أثر بـ2 بالمئة؛ استخدم البحث النوعي، أو اختبر التغييرات الكبيرة فقط.
- حين يؤثر المستخدمون في مجموعات مختلفة بعضهم في بعض: الأسواق، والشبكات الاجتماعية، والمخزون المشترك تنتهك افتراض الاستقلال. استخدم تصاميم العناقيد أو التبديل بدلًا من ذلك.
- للتغييرات القانونية، أو المتعلقة بالسلامة، أو الأخلاقية التي يجب أن تجريها على أي حال، أو للتجارب التي سيكون حجبها ظالمًا، مثل إصلاحات إمكانية الوصول.
- حين لا يظهر الأثر إلا على مدى أشهر (الاحتفاظ، والعلامة التجارية) ولا يوجد وكيل قصير المدى موثوق.
- حين لا يمكن عكس التغيير لمجموعة المعالجة، مثل رسالة بريد لمرة واحدة أو التزام سعري، ما لم تقبل ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يثبت السببية، لا الارتباط | يحتاج حركة ووقتًا كبيرين لاكتشاف الآثار الصغيرة |
| يلتقط الأفكار المضرة، وهي شائعة | سهل الخطأ: التلصص، وSRM، والمقاييس الكثيرة، والعشوائية السيئة |
| يحدد حجم الأثر كميًا، مع عدم اليقين | يحصل بعض المستخدمين على التجربة الأسوأ أثناء الاختبار |
| يحسم الجدالات بالأدلة | يحسّن ما تقيسه؛ والمقاييس سيئة الاختيار تضللك |
| يكتشف الحراس الآثار الجانبية على الأداء والإيرادات | البنية التحتية، والخطوط، والخبرة استثمار حقيقي |

التوتر المحوري بين السرعة والجدارة بالثقة. تريد الفرق إجابات هذا الأسبوع؛ وتحتاج الآثار الصغيرة أسابيع من البيانات، وكل اختصار (التوقف حين تنخفض القيمة الاحتمالية أول مرة تحت 0.05، أو إضافة مقاييس بعد الواقعة، أو تجاهل SRM) يحوّل الاختبار بهدوء إلى رمي عملة يبدو علمًا. قرر OEC، وحجم العينة، والمدة قبل أن تبدأ، وأتمت فحوص الصلاحية، وعامل النتائج المفاجئة بريبة: يقول قانون Twyman، كما يصوغه Kohavi وزملاؤه، إن أي رقم يبدو مثيرًا أو مختلفًا خاطئ عادةً.

## ملاحظات التنفيذ

- **لا تتلصص.** يضخّم فحص الدلالة يوميًا والتوقف عند أول نتيجة جيدة الإيجابيات الكاذبة تضخيمًا كبيرًا. إما ثبّت المدة مقدمًا أو استخدم طرق الاختبار التتابعي المصممة للمراقبة المستمرة.
- **شغّل أسابيع كاملة.** يختلف السلوك حسب يوم الأسبوع؛ والاختبار الذي يجري من الاثنين إلى الخميس منحاز.
- **شغّل اختبار A/A.** قسّم المستخدمين إلى مجموعتين متطابقتين. إن وجد خطك فروقًا ذات دلالة هناك أكثر من نحو 5 بالمئة من الوقت، فهو مكسور.
- **سجّل التعريض حيث يبدأ الفرق.** عدّ المستخدمين الذين لم يصلوا أبدًا إلى الصفحة المتغيرة يخفف الأثر ويخفيه.
- **انتبه لآثار الجدة والأولوية.** قد ينقر المستخدمون الحاليون تصميمًا جديدًا لأنه جديد ([أثر الجدة](https://en.wikipedia.org/wiki/Novelty_effect))، أو يكرهونه لأنه غير مألوف. انظر كيف يتغير الأثر مع الوقت.
- **احذر [مفارقة Simpson](https://en.wikipedia.org/wiki/Simpson%27s_paradox)** حين تغير توزيع الحركة في منتصف التجربة؛ اجمع الفترات بعناية، أو لا تغير التوزيع.
- **نظّف.** حين يُتخذ القرار، أزل المتغير الخاسر ومبدّل التجربة؛ تتعفن فروع التجارب طويلة العمر.
- **أبقِ الحراس مرتبطين بالعمليات.** ينبغي أن يغذي كمون الصفحة ومعدلات الأخطاء لكل متغير الإنذارات نفسها التي يغذيها [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) لديك.

## استخدامات معروفة

- تشغّل منصة التجريب لدى Microsoft أعدادًا كبيرة من التجارب المضبوطة عبر Bing، وOffice، ومنتجات أخرى؛ ويصف مقال Kohavi وThomke في Harvard Business Review تغييرًا صغيرًا في عناوين إعلانات Bing تبيّن أنه قيّم جدًا.
- وصفت Google بنيتها التحتية للتجارب المتداخلة، التي تدع تجارب كثيرة تجري على الحركة نفسها، في ورقة KDD 2010 لـTang وزملائه.
- كتبت Netflix، وBooking.com، وLinkedIn، وAirbnb كلها علنًا عن التجريب جزءًا جوهريًا من تطوير المنتج.
- تشمل المنصات التجارية ومفتوحة المصدر Optimizely، وGrowthBook، وStatsig، وEppo.

## أنماط ذات صلة

- [مفتاح الميزة](../مفتاح-الميزة/): الآلية التي تقدّم المتغيرات؛ ومبدّلات التجارب فئة واحدة منها.
- [إصدار الكناري](../إصدار-الكناري/): يقسم الحركة أيضًا، لكن للحكم على الصحة التشغيلية، بسرعة وبعتبات فضفاضة.
- [الإطلاق المظلم](../الإطلاق-المظلم/): يقيس سلوك النظام بلا تعريض للمستخدمين؛ خطوة شائعة قبل تجربة على ميزة ثقيلة.
- [مقاييس التطبيق](../مقاييس-التطبيق/): القياس الذي تعتمد عليه التجارب.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): مصدر عتبات الحراس للكمون والأخطاء.
- [التسليم المستمر](../التسليم-المستمر/): يجعل شحن المتغيرات والتكرار على النتائج رخيصًا.
- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): يُسمّى أحيانًا بشكل مربك «نشر A/B»؛ يبدّل البيئات وليس تجربة.

## المراجع وقراءات إضافية

- Ron Kohavi وDiane Tang وYa Xu، *Trustworthy Online Controlled Experiments: A Practical Guide to A/B Testing*، Cambridge University Press، 2020. <https://experimentguide.com/>
- Ron Kohavi وRoger Longbotham وDan Sommerfield وRandal M. Henne، «Controlled experiments on the web: survey and practical guide»، *Data Mining and Knowledge Discovery* 18، 2009. <https://doi.org/10.1007/s10618-008-0114-1>
- Ron Kohavi وAlex Deng وBrian Frasca وToby Walker وYa Xu وNils Pohlmann، «Online Controlled Experiments at Large Scale»، KDD 2013. <https://doi.org/10.1145/2487575.2488217>
- Ron Kohavi وStefan Thomke، «The Surprising Power of Online Experiments»، *Harvard Business Review*، 2017. <https://hbr.org/2017/09/the-surprising-power-of-online-experiments>
- Diane Tang وAshish Agarwal وDeirdre O'Brien وMike Meyer، «Overlapping Experiment Infrastructure: More, Better, Faster Experimentation»، KDD 2010.
- Alex Deng وYa Xu وRon Kohavi وToby Walker، «Improving the Sensitivity of Online Controlled Experiments by Utilizing Pre-Experiment Data»، WSDM 2013.
- Pete Hodgson، «Feature Toggles (aka Feature Flags)»، martinfowler.com، 2017. <https://martinfowler.com/articles/feature-toggles.html>
- ويكيبيديا، «A/B testing». <https://en.wikipedia.org/wiki/A/B_testing>
