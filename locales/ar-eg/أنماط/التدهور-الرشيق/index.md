---
title: التدهور الرشيق
slug: التدهور-الرشيق
category: resilience
kind: pattern
summary: صمّم النظام ليُبقي أهم وظائفه عاملة، بجودة أو ميزات أقل، حين تخفق أجزاء منه أو حين تنقصه السعة.
aliases:
  - التدهور الرشيق
  - الوضع المتدهور
  - الخفوت الجزئي
  - Graceful Degradation
  - Degraded Mode
  - Brownout
tags:
  - fault-tolerance
  - availability
  - overload
  - product-design
related:
  - البديل-الاحتياطي
  - التخلص-من-الحمل
  - قاطع-الدائرة
  - مفتاح-الميزة
  - الاستقرار-الساكن
  - التحسين-التدريجي
  - مراقبة-نقطة-نهاية-الصحة
  - هدف-مستوى-الخدمة
---
# التدهور الرشيق

## ملخص

يعني التدهور الرشيق أن يفقد النظام قدراته بترتيب مخطط بدلًا من أن يخفق دفعة واحدة. فحين تنكسر اعتمادية أو يتجاوز الحمل السعة، يوقف النظام ميزاته الأقل أهمية أو يبسّطها، فتواصل المهمة الجوهرية (أخذ الطلبات، أو تشغيل الفيديو، أو إرسال الرسائل) العمل. وهو قرار تصميمي يُتخذ مسبقًا، بين المهندسين ومالكي المنتج معًا، لا رد فعل مرتجل أثناء حادثة.

## أسماء أخرى

الوضع المتدهور (Degraded mode)، ووضع الوظائف المقلصة (reduced functionality mode). وحين يطلقه الحمل لا الإخفاق، يُسمى كثيرًا الخفوت الجزئي (brownout)، نسبةً إلى [المصطلح الكهربائي](https://en.wikipedia.org/wiki/Brownout_(electricity)) لخفض جهد متعمد يتجنب انقطاعًا كاملًا.

## الغرض

حفظ الخدمة الأساسية تحت الإخفاق الجزئي أو الحمل الزائد بترتيب الميزات بحسب أهميتها، وتعريف شكل كلٍّ منها في صورة مقلصة، والتبديل بين مستويات الخدمة عمدًا وبشكل قابل للرصد.

## المشكلة

يبيع موقع تذاكر مقاعد لحفل شهير. يُفتح البيع عند 10:00، وترتفع الحركة إلى عشرين ضعف مستواها العادي خلال دقيقة. وكل صفحة تفعل الكثير: اقتراحات فعاليات مخصصة، وخريطة مقاعد حية، وفعاليات شوهدت مؤخرًا، ومربع بحث بترتيب متسامح مع الأخطاء الإملائية، ولوحة سلع ذات صلة. وكل ميزة تجري استعلامات قاعدة بيانات واستدعاءات خدمات.

عند 10:01 يتشبع عنقود البحث، ثم خدمة التوصيات، ثم قاعدة البيانات المشتركة. وتتباطأ كل ميزة معًا، لأن كلًّا منها تتنافس على الموارد نفسها. وبحلول 10:03 لا يستطيع أحد إكمال شراء. فقد أخفقت الميزات التي تجلب المال والميزات التي تزيّن الصفحة وحدةً واحدة، لأن النظام لم يكن لديه تصور أن بعضها أهم.

لو قرر الفريق مسبقًا أن الموقع أثناء البيع لا يحتاج إلا صفحات الفعاليات، وخريطة المقاعد، والدفع، لاستطاعوا إيقاف كل شيء آخر عند 10:00 وخدمة ثلاثة أضعاف المشترين بالعتاد نفسه.

## السياق والقوى المؤثرة

- **للميزات قيم مختلفة.** الدفع أساسي؛ والتوصيات لطيفة الوجود. وينبغي أن يعرف النظام الفرق.
- **الإخفاقات جزئية.** في نظام موزع، يكون مكوّن ما متدهورًا عادةً. والسلوك الكل أو لا شيء يحوّل الأعطال الصغيرة إلى انقطاعات كاملة.
- **الحمل الزائد إخفاق سعة.** خفض كلفة كل طلب قد ينقذ خدمة بفعالية إضافة آلات، وأسرع بكثير.
- **نادرًا ما تُستخدم الأوضاع المتدهورة.** مسارات الشيفرة نادرة الممارسة عرضة للعلل، فقد لا تنجح خطة تدهور لم تُختبر قط.
- **يلاحظ المستخدمون.** ينبغي أن تكون التجربة المتدهورة صادقة ومتماسكة، لا صفحة بأدوات معطوبة ومؤشرات تحميل لا تتوقف.
- **لا بد أن يقرر أحد.** لإيقاف الميزات تبعات على المنتج، والإيرادات، والقانون؛ وينبغي ألا يخترع المهندسون وحدهم ترتيب الأولويات أثناء حادثة.

## الحل

عامل التدهور ميزةً للنظام بتصميمها الخاص.

1. **صنّف الميزات.** رتّب كل قدرة حرجة، أو مهمة، أو اختيارية، مع مالكي المنتج. ولكلٍّ منها، عرّف صورة متدهورة: تُقدَّم من الذاكرة المؤقتة، أو تُبسَّط، أو تُجعل للقراءة فقط، أو تؤجَّل، أو تُخفى.
2. **عرّف مستويات الخدمة.** جمّع الصور المتدهورة في عدد صغير من المستويات المسماة، مثلًا `normal`، و`reduced`، و`essential`، و`emergency`. ويسرد كل مستوى أي الميزات مشغلة، أو مبسطة، أو موقوفة.
3. **اختر المطلقات.** تتغير المستويات تلقائيًا من الإشارات (التأخير، ومعدل الخطأ، وعمق الطابور، والمعالج، وصحة الاعتماديات من قواطع الدوائر) ويدويًا عبر ضوابط المشغّل مثل [مفتاح الميزة](../مفتاح-الميزة/) المستخدمة [مفاتيحَ إيقاف](https://en.wikipedia.org/wiki/Kill_switch).
4. **اجعل الميزات تستشير المستوى.** تسأل كل ميزة متحكمًا مركزيًا إن كانت ستعمل، وكيف.
5. **تعافَ بحذر.** اصعد مستوى واحدًا في كل مرة، مع تخلف مغناطيسي، حتى لا يتأرجح النظام بين المستويات.

المشاركون:

- **متحكم التدهور**: يحمل المستوى الحالي، ويقيّم الإشارات، ويطبّق تجاوزات المشغّل.
- **الإشارات**: قياسات الصحة والحمل التي تقود التغييرات التلقائية.
- **سياسات الميزات**: قواعد لكل ميزة تربط كل مستوى بسلوك.
- **البدائل**: الآليات لكل استدعاء التي تنتج نتائج مقلصة، الموصوفة في [البديل الاحتياطي](../البديل-الاحتياطي/).
- **ضوابط المشغّل**: طريقة لفرض مستوى أثناء الحوادث أو الفعاليات المخططة.

يقبع التدهور الرشيق فوق عدة أنماط أخرى. يعالج [البديل الاحتياطي](../البديل-الاحتياطي/) استدعاءً مخفقًا واحدًا؛ ويقرر التدهور الرشيق، للنظام كله، أي الميزات يجوز تقليصها وبأي ترتيب. ويرفض [التخلص من الحمل](../التخلص-من-الحمل/) طلبات كاملة حين تكون الخدمة مثقلة؛ ويخفض التدهور الرشيق كلفة كل طلب فيقل ما يحتاج رفضًا. و[التحسين التدريجي](../التحسين-التدريجي/) النظير في واجهة المستخدم الذي يبدأ من تجربة أساسية ويضيف الميزات حين يدعمها المتصفح، بينما يبدأ التدهور الرشيق من التجربة الكاملة ويزيل الميزات حين لا يستطيع النظام تحمّلها.

## البنية

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Reduced: latency or errors above threshold
    Reduced --> Essential: still above threshold, or dependency down
    Essential --> Emergency: operator override
    Emergency --> Essential: operator releases
    Essential --> Reduced: healthy for 5 minutes
    Reduced --> Normal: healthy for 5 minutes
```

ينزل المتحكم سريعًا حين تكون الإشارات سيئة ويصعد ببطء حين تتعافى. وتقرأ الميزات المستوى الحالي مع كل طلب. ففي `normal`، يعمل كل شيء. وفي `reduced`، تُقدَّم الميزات الاختيارية من الذاكرة المؤقتة أو تُخفى. وفي `essential`، لا يعمل إلا التدفق الجوهري. وفي `emergency`، يكون المشغّلون قد جمّدوا النظام إلى أصغر بصمة آمنة له، مثل التصفح للقراءة فقط زائد الدفع.

## مثال

يقيّم المتحكم أدناه بضع إشارات، وينزل فورًا حين تتجاوز العتبات، ويصعد مستوى واحدًا في كل مرة بعد فترة هادئة، ويحترم تجاوز المشغّل.

```typescript
export const LEVELS = ["normal", "reduced", "essential", "emergency"] as const;
export type ServiceLevel = (typeof LEVELS)[number];

export interface HealthSignals {
  p99LatencyMs: number;
  errorRate: number;         // 0..1 over the last minute
  cpuUtilization: number;    // 0..1
  openCircuits: ReadonlySet<string>;
}

export interface DegradationOptions {
  latencyBudgetMs: number;
  errorRateBudget: number;
  cpuBudget: number;
  criticalDependencies: readonly string[];
  recoveryQuietPeriodMs: number;
  onChange?: (from: ServiceLevel, to: ServiceLevel, reason: string) => void;
  now?: () => number;
}

export class DegradationController {
  private level: ServiceLevel = "normal";
  private override: ServiceLevel | undefined;
  private lastBadAt = 0;
  private lastStepUpAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: DegradationOptions) {
    this.now = options.now ?? Date.now;
  }

  get current(): ServiceLevel {
    return this.override ?? this.level;
  }

  atLeast(level: ServiceLevel): boolean {
    return LEVELS.indexOf(this.current) >= LEVELS.indexOf(level);
  }

  setOverride(level: ServiceLevel | undefined, operator: string): void {
    const before = this.current;
    this.override = level;
    if (before !== this.current) this.options.onChange?.(before, this.current, `override by ${operator}`);
  }

  evaluate(signals: HealthSignals): void {
    const target = this.targetFor(signals);
    const now = this.now();
    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target.level);

    if (targetIndex > currentIndex) {
      this.lastBadAt = now;
      this.move(target.level, target.reason); // degrade immediately
    } else if (targetIndex < currentIndex) {
      const quiet = now - Math.max(this.lastBadAt, this.lastStepUpAt);
      if (quiet >= this.options.recoveryQuietPeriodMs) {
        this.lastStepUpAt = now;
        this.move(LEVELS[currentIndex - 1], "recovered"); // recover one step at a time
      }
    } else if (targetIndex > 0) {
      this.lastBadAt = now;
    }
  }

  private targetFor(s: HealthSignals): { level: ServiceLevel; reason: string } {
    const o = this.options;
    if (o.criticalDependencies.some((d) => s.openCircuits.has(d))) {
      return { level: "essential", reason: "critical dependency unavailable" };
    }
    const overBudget = [
      s.p99LatencyMs > o.latencyBudgetMs,
      s.errorRate > o.errorRateBudget,
      s.cpuUtilization > o.cpuBudget,
    ].filter(Boolean).length;
    if (overBudget >= 2) return { level: "essential", reason: "multiple budgets exceeded" };
    if (overBudget === 1) return { level: "reduced", reason: "one budget exceeded" };
    return { level: "normal", reason: "healthy" };
  }

  private move(to: ServiceLevel, reason: string): void {
    if (to === this.level) return;
    const before = this.current;
    this.level = to;
    if (before !== this.current) this.options.onChange?.(before, this.current, reason);
  }
}
```

تستشير الميزات المتحكم. وتُبقي صفحة الفعالية أدناه خريطة المقاعد وزر الشراء في كل مستوى، وتقدم الاقتراحات المخزنة مؤقتًا عند `reduced`، وتُسقط اللوحات الاختيارية كليًا عند `essential`.

```typescript
const degradation = new DegradationController({
  latencyBudgetMs: 750,
  errorRateBudget: 0.02,
  cpuBudget: 0.85,
  criticalDependencies: ["inventory", "payments"],
  recoveryQuietPeriodMs: 5 * 60_000,
  onChange: (from, to, reason) => log.warn({ from, to, reason }, "service level changed"),
});

setInterval(async () => degradation.evaluate(await collectSignals()), 5_000);

interface EventPage {
  eventId: string;
  seatMap: SeatMap;
  suggestions: EventSummary[] | null;
  merchandise: Product[] | null;
  notice?: string;
}

async function renderEventPage(eventId: string, userId: string): Promise<EventPage> {
  const seatMap = await inventory.seatMap(eventId); // critical at every level

  let suggestions: EventSummary[] | null = null;
  if (!degradation.atLeast("reduced")) suggestions = await recommender.forUser(userId, eventId);
  else if (!degradation.atLeast("essential")) suggestions = await suggestionCache.popular(eventId);

  const merchandise = degradation.atLeast("reduced") ? null : await merch.forEvent(eventId);

  return {
    eventId,
    seatMap,
    suggestions,
    merchandise,
    notice: degradation.atLeast("essential")
      ? "We are experiencing very high demand. Some features are temporarily unavailable."
      : undefined,
  };
}

// During an incident or a planned on-sale, operators can force a level.
degradation.setOverride("essential", "on-call: concert on-sale 10:00");

interface SeatMap { sections: unknown[] }
interface EventSummary { id: string; title: string }
interface Product { sku: string; name: string }
declare const inventory: { seatMap(eventId: string): Promise<SeatMap> };
declare const recommender: { forUser(userId: string, eventId: string): Promise<EventSummary[]> };
declare const suggestionCache: { popular(eventId: string): Promise<EventSummary[]> };
declare const merch: { forEvent(eventId: string): Promise<Product[]> };
declare function collectSignals(): Promise<HealthSignals>;
declare const log: { warn(fields: object, message: string): void };
```

الصفحة المتدهورة متماسكة: تعرض إشعارًا واضحًا، وتعمل الميزات المتبقية بالكامل، ولا شيء ينتظر خدمة قرر النظام أصلًا تخطيها. وتخطي الاستدعاءات كليًا، بدلًا من إجرائها والتخلص من نتائجها، هو ما يحرر السعة للدفع.

## متى تستخدمه

- حين يكون لمنتجك ميزات مختلفة الأهمية بوضوح تتشارك البنية التحتية.
- حين تكون قفزات الحركة متوقعة (تخفيضات، وإطلاقات، وبث) أو غير متوقعة لكن يمكن النجاة منها بعمل أقل لكل طلب.
- حين تكون عدة اعتماديات اختيارية ويمكن أن تخفق دون جعل التدفق الجوهري عديم الفائدة.
- حين تشغّل خدمات موجهة للمستخدم بأهداف إتاحة، مثل [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/)، تُقاس على الرحلة الجوهرية.
- حين يحتاج المشغّلون رافعة سريعة آمنة أثناء الحوادث أقل جذرية من صفحة انقطاع كامل.

## متى لا تستخدمه

- حين تكون كل وظيفة أساسية والإجابة الجزئية خاطئة، كما في نظام مقاصة مدفوعات أو متحكم سلامة؛ فهناك، أخفق بوضوح أو حوّل احتياطيًا.
- حين ينتهك الوضع المقلص التزامات قانونية، أو تعاقدية، أو متعلقة بالسلامة، مثل تخطي فحوص الاحتيال أو سجلات التدقيق لتوفير السعة.
- في الأنظمة الصغيرة بميزة أو اثنتين، حيث يكفي [البديل الاحتياطي](../البديل-الاحتياطي/) على الاعتمادية الاختيارية الوحيدة ويكون متحكم المستويات عبئًا.
- حين لا يستطيع الفريق اختبار الأوضاع المتدهورة والتمرن عليها. فخطة تدهور غير مختبرة قد تخفق أسوأ من غياب الخطة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبقي وظيفة العمل الجوهرية متاحة تحت الإخفاق والحمل الزائد | يتطلب قرارات منتج واتفاقًا مستمرًا على الأولويات |
| يحرر السعة أسرع بكثير من التوسع الأفقي | الأوضاع المتدهورة مسارات شيفرة تحتاج اختبارات، وتمارين، وصيانة |
| يعطي المشغّلين رافعة آمنة متمرَّنًا عليها أثناء الحوادث | يرى المستخدمون منتجًا أقل، ما قد يكلف تفاعلًا أو إيرادات |
| يجعل أولويات الميزات صريحة ومرئية | قد تتأرجح المطلقات التلقائية أو تتدهور بلا داعٍ إن ضُبطت بشكل سيئ |
| يحتوي الإخفاقات الجزئية بدلًا من تضخيمها | قد تكون التفاعلات بين المستويات والميزات صعبة الاستدلال |

التوتر المحوري بين الثراء والمرونة. كل ميزة تستطيع إيقافها ميزة يجب أن تعمل في وضعين، وكل مستوى تضيفه حالة أخرى للاختبار. أبقِ عدد المستويات صغيرًا، ورتّب الميزات مع مالكي المنتج قبل الحادثة لا أثناءها، وتمرن على الانتقالات. فخطة تدهور مورست في [يوم المحاكاة](../يوم-المحاكاة/) تساوي أكثر بكثير من خطة متقنة لا توجد إلا في وثيقة تصميم.

## ملاحظات التنفيذ

- **تخطَّ العمل، لا تتخلص منه.** تأتي فائدة السعة من عدم إجراء الاستدعاء. فالميزة التي تعمل ثم تُخفي نتيجتها لا توفر شيئًا.
- **أضف تخلفًا مغناطيسيًا.** تدهور سريعًا وتعافَ ببطء، مستوى واحدًا في كل مرة، مع فترة هادئة بين الخطوات.
- **اكشف المستوى.** انشره مقياسًا، وضمّنه في تفاصيل [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/)، ونبّه حين يتغير. ولا تعلّم النسخة غير سليمة لمجرد أنها متدهورة؛ فذلك هو الغرض من التدهور.
- **قرر النطاق.** يمكن أن تكون المستويات لكل نسخة، أو لكل منطقة، أو عامة. وتحتاج المستويات العامة مخزن تهيئة مشترك وينبغي أن تظل ترجع إلى افتراضي محلي آمن حين يتعذر الوصول إلى ذلك المخزن، وهذا [الاستقرار الساكن](../الاستقرار-الساكن/) مطبّقًا على المتحكم نفسه.
- **فضّل البدائل المخزنة مؤقتًا والثابتة.** ينبغي أن تعتمد الصور المتدهورة على بنية تحتية أقل، لا أكثر.
- **تمرّن.** افرض كل مستوى في بيئة الاختبار المرحلي وفي الإنتاج خلال نوافذ الحركة المنخفضة، وتأكد من أن الصفحة متماسكة وأن التوفير حقيقي.

## استخدامات معروفة

- يصف كتاب SRE من Google تقديم نتائج متدهورة، مثل البحث في جزء أصغر من فهرس أو استخدام بيانات مخزنة مؤقتًا، استجابةً للحمل الزائد.
- تصمم Netflix خدماتها بحيث تستطيع التخصيص والميزات غير الأساسية الأخرى أن تخفق دون إيقاف التشغيل، باستخدام البدائل وقواطع الدوائر.
- يوصي AWS Well-Architected Framework بتحويل الاعتماديات الصلبة إلى اعتماديات لينة عبر التدهور الرشيق.
- يدرج Azure Well-Architected Framework من Microsoft التدهور الرشيق ضمن استراتيجيات الحفاظ على الذات للموثوقية.
- تشغّل مواقع تجزئة وتذاكر كثيرة أوضاعًا «خفيفة» مخططة أثناء فعاليات البيع القصوى، موقفةً الميزات غير الأساسية عبر أعلام الميزات.

## أنماط ذات صلة

- [البديل الاحتياطي](../البديل-الاحتياطي/): الآلية لكل استدعاء التي تنتج نتائج مقلصة للميزات الفردية.
- [التخلص من الحمل](../التخلص-من-الحمل/): يرفض طلبات كاملة حين لا يكفي خفض كلفتها.
- [قاطع الدائرة](../قاطع-الدائرة/): يكشف الاعتماديات المخفقة ويوفر إشارة لتغيير المستويات.
- [مفتاح الميزة](../مفتاح-الميزة/): الآلية التي يستخدمها المشغّلون لإيقاف الميزات سريعًا.
- [الاستقرار الساكن](../الاستقرار-الساكن/): يواصل العمل على الحالة الموجودة حين تخفق أنظمة التحكم.
- [التحسين التدريجي](../التحسين-التدريجي/): النظير في واجهة المستخدم الذي يبني صعودًا من تجربة أساسية.
- [مراقبة نقطة نهاية الصحة](../مراقبة-نقطة-نهاية-الصحة/): يبلّغ عن الحالة المتدهورة دون إخراج النسخة من الخدمة.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعرّف أي الرحلات يجب أن تبقى متاحة، ما يوجه ترتيب الأولويات.

## المراجع وقراءات إضافية

- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 21، «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne (محررون)، *The Site Reliability Workbook*، O'Reilly، 2018، الفصل 11، «Managing Load». <https://sre.google/workbook/managing-load/>
- AWS Well-Architected Framework، Reliability Pillar، «REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies». <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- Microsoft، «Architecture strategies for self-healing and self-preservation»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/reliability/self-preservation>
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Jacob Gabrielson، «Avoiding fallback in distributed systems»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- ويكيبيديا، «Fault tolerance». <https://en.wikipedia.org/wiki/Fault_tolerance>
