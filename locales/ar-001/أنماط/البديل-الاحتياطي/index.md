---
title: البديل الاحتياطي
slug: البديل-الاحتياطي
category: resilience
kind: pattern
summary: حين تخفق عملية، أرجع نتيجة بديلة مُعدّة، مثل قيمة مخزنة مؤقتًا، أو افتراضية، أو حساب أبسط، بدلًا من تمرير الخطأ.
aliases:
  - البديل الاحتياطي
  - الاستجابة البديلة
  - الخطة ب
  - Fallback
  - Fallback Response
  - Plan B
tags:
  - fault-tolerance
  - distributed-systems
  - error-handling
related:
  - قاطع-الدائرة
  - التدهور-الرشيق
  - المهلة
  - إعادة-المحاولة
  - تجاوز-الفشل
  - الاستقرار-الساكن
  - الحالة-الخاصة
  - التخزين-المؤقت-الجانبي
---
# البديل الاحتياطي

## ملخص

البديل الاحتياطي هو الإجابة التي تعطيها حين لا تكون الإجابة الحقيقية متاحة. فحين يخفق استدعاء، أو تنتهي مهلته، أو يرفضه قاطع دائرة، يُرجع المستدعي بديلًا أعدّه مسبقًا: آخر قيمة جيدة معروفة، أو افتراضيًا معقولًا، أو نتيجة فارغة لكنها صالحة، أو مخرجات مسار أرخص. فيحصل المستخدم على شيء مفيد، ويبقى الإخفاق محليًا.

## أسماء أخرى

الاستجابة البديلة (Fallback response)، والخطة ب (Plan B). وسمّى Hystrix الدالة التي تنتجه `getFallback`.

## الغرض

احتواء إخفاق اعتمادية واحدة بتعريف شكل النتيجة البديلة المقبولة مسبقًا، وإرجاع ذلك البديل بطريقة يستطيع باقي النظام التعرف عليها.

## المشكلة

تستدعي صفحة تفاصيل منتج في متجر إلكتروني خمس خدمات: الفهرس، والتسعير، والمخزون، والمراجعات، والتوصيات. وذات مساء تبدأ خدمة التوصيات بانتهاء مهلتها. ينتظر معالج الصفحة الاستدعاءات الخمسة معًا، فحين ترمي التوصيات استثناءً، تُرجع الصفحة كلها `500`. فلا يستطيع العملاء رؤية منتج، ناهيك عن شرائه، لأن عرض «قد يعجبك أيضًا» معطوب.

معالجة الخطأ صحيحة تقنيًا: أخفق شيء، وأُبلغ عن الإخفاق. وهي أيضًا عبثية تجاريًا. فللصفحة تسلسل أهمية واضح، والشيفرة لا تعبّر عنه. لم يقرر أحد ما ينبغي أن تفعله الصفحة بلا توصيات، فصار الافتراضي «لا شيء يعمل».

الإصلاح اتخاذ ذلك القرار صراحة، لكل اعتمادية: بلا توصيات، اعرض الأكثر مبيعًا من قائمة مخزنة مؤقتًا؛ وبلا مراجعات، أخفِ قسم المراجعات؛ وبلا مخزون حي، اعرض «تحقق من الإتاحة عند الدفع»؛ وبلا تسعير، أخفق، لأن عرض سعر خاطئ أسوأ من عدم عرض شيء.

## السياق والقوى المؤثرة

- **تخفق الاعتماديات باستقلال.** في خدمة بعدة استدعاءات لاحقة، تكون اعتمادية ما متدهورة أغلب الوقت.
- **يقدّر المستخدمون الإجابات الجزئية.** صفحة بلا عرض أفضل بكثير من صفحة خطأ.
- **بعض البيانات يجب ألا تُستبدل أبدًا.** السعر البائت، أو رصيد الحساب الافتراضي، أو قرار التفويض المخمَّن قد يسبب ضررًا حقيقيًا.
- **نادرًا ما تُمارس البدائل.** الشيفرة التي لا تعمل إلا أثناء انقطاع هي الأقل احتمالًا أن تعمل أثناء انقطاع.
- **قد تخفق البدائل أيضًا.** البديل الذي يستدعي خدمة بعيدة أخرى له أنماط إخفاق الأصل نفسها.
- **يحتاج المستدعون أن يعرفوا.** إخفاء البديل تمامًا يجعل النظام يبدو سليمًا وهو ليس كذلك، وقد يسمم الذاكرات المؤقتة أو القرارات اللاحقة.

## الحل

غلّف كل استدعاء لاعتمادية غير حرجة بحيث يُرجع، عند الإخفاق، بديلًا بدلًا من رمي استثناء. وقرر البديل مع مالكي المنتج، لأنه قرار عمل أكثر منه تقنيًا.

الأنواع الشائعة من البدائل، تقريبًا من الأنفع إلى الأقل نفعًا:

- **آخر قيمة جيدة معروفة.** قدّم نسخة مخزنة مؤقتًا من أحدث استجابة ناجحة، ربما بائتة. ينجح جيدًا للفهارس، والتهيئة، والتوصيات.
- **افتراضي ثابت أو محسوب مسبقًا.** قائمة منتقاة من الأكثر مبيعًا، أو تقدير شحن افتراضي، أو لافتة عامة.
- **حساب أرخص.** إجابة بسيطة قائمة على قواعد بدلًا من نموذج تعلم آلي، أو تقريب محلي بدلًا من استدعاء بعيد.
- **نتيجة فارغة لكنها صالحة.** قائمة فارغة، كثيرًا مبنية كائنَ [الحالة الخاصة](../الحالة-الخاصة/)، فيستطيع المستدعي عرض «لا توصيات» بلا معالجة خاصة.
- **إجراء مؤجل.** اقبل الطلب وأنهه لاحقًا، مثل وضع دفعة أو بريد في طابور.
- **أخفق سريعًا بخطأ واضح.** للبيانات التي يجب أن تكون صحيحة، البديل الصحيح إخفاق صريح موصوف جيدًا.

المشاركون:

- **المستدعي**: الشيفرة التي تحتاج نتيجة.
- **العملية الأساسية**: المسار العادي، محمي عادةً بـ[المهلة](../المهلة/) وكثيرًا بـ[قاطع الدائرة](../قاطع-الدائرة/).
- **مزوّد البديل**: ينتج البديل. وينبغي أن يكون محليًا، وسريعًا، وغير قادر على الإخفاق بالطريقة نفسها التي تخفق بها الأساسية.
- **علامة النتيجة**: حقل أو نوع يخبر المستدعي إن حصل على الإجابة الحقيقية أو البديل.

البديل الاحتياطي آلية لكل استدعاء. و[التدهور الرشيق](../التدهور-الرشيق/) الاستراتيجية على مستوى النظام التي تقرر أي الميزات يجوز تقليصها، والبدائل إحدى أدواتها الرئيسية. و[تجاوز الفشل](../تجاوز-الفشل/) مختلف مجددًا: يرسل الطلب نفسه إلى نسخة احتياطية من الخدمة نفسها، متوقعًا إجابة كاملة، بينما يقبل البديل إجابة أقل.

## البنية

```mermaid
flowchart TD
    A[Caller] --> B[Primary call with timeout]
    B -->|success| C[Store as last known good]
    C --> D[Return result, source: live]
    B -->|error, timeout, or circuit open| E{Last known good available and fresh enough?}
    E -->|yes| F[Return cached result, source: stale]
    E -->|no| G[Return static default, source: default]
```

يمر المستدعي دائمًا عبر المغلّف. ويحدّث الاستدعاء الناجح نسخة آخر قيمة جيدة معروفة أثرًا جانبيًا، فتحافظ الحركة العادية على البديل باستمرار. وعند الإخفاق، يمشي المغلّف عبر سلسلة قصيرة من البدائل ويوسم النتيجة بمصدرها.

## مثال

يشغّل المساعد أدناه عملية أساسية بمهلة ويمشي عبر سلسلة بدائل. وتحمل كل نتيجة `source` خاصتها، فتستطيع الصفحة العرض بحسبها وتستطيع المقاييس عدّ مرات استخدام كل مسار.

```typescript
export type ResultSource = "live" | "stale" | "default";

export interface Sourced<T> {
  value: T;
  source: ResultSource;
  error?: unknown;
}

export interface FallbackOptions<T> {
  name: string;
  timeoutMs: number;
  lastKnownGood?: { get(): T | undefined; set(value: T): void };
  defaultValue: () => T;
  shouldFallback?: (error: unknown) => boolean;
  onFallback?: (name: string, source: ResultSource, error: unknown) => void;
}

export async function withFallback<T>(
  primary: (signal: AbortSignal) => Promise<T>,
  options: FallbackOptions<T>,
): Promise<Sourced<T>> {
  try {
    const value = await primary(AbortSignal.timeout(options.timeoutMs));
    options.lastKnownGood?.set(value);
    return { value, source: "live" };
  } catch (error) {
    if (options.shouldFallback && !options.shouldFallback(error)) throw error;

    const cached = options.lastKnownGood?.get();
    if (cached !== undefined) {
      options.onFallback?.(options.name, "stale", error);
      return { value: cached, source: "stale", error };
    }
    options.onFallback?.(options.name, "default", error);
    return { value: options.defaultValue(), source: "default", error };
  }
}

export class TtlCache<T> {
  private entry?: { value: T; storedAt: number };

  constructor(private readonly maxAgeMs: number, private readonly now: () => number = Date.now) {}

  get(): T | undefined {
    if (!this.entry || this.now() - this.entry.storedAt > this.maxAgeMs) return undefined;
    return this.entry.value;
  }

  set(value: T): void {
    this.entry = { value, storedAt: this.now() };
  }
}
```

هذه صفحة المنتج. للتوصيات والمراجعات بدائل؛ وليس للتسعير عمدًا. وترجع التوصيات إلى الأكثر مبيعًا بالأمس، الذي تكتبه خطوة نشر في حزمة الخدمة نفسها فلا يكون للبديل اعتمادية بعيدة.

```typescript
interface ProductSummary { sku: string; name: string; imageUrl: string }
interface Review { author: string; rating: number; text: string }
interface Price { amountCents: number; currency: string }

const BESTSELLERS: readonly ProductSummary[] = loadBundledBestsellers();
const recommendationCache = new Map<string, TtlCache<ProductSummary[]>>();

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

function cacheFor(sku: string): TtlCache<ProductSummary[]> {
  let cache = recommendationCache.get(sku);
  if (!cache) recommendationCache.set(sku, (cache = new TtlCache<ProductSummary[]>(6 * 60 * 60 * 1000)));
  return cache;
}

const logFallback = (name: string, source: ResultSource, error: unknown) =>
  metrics.increment("fallback_used_total", { dependency: name, source, error: String(error) });

async function loadProductPage(sku: string) {
  const [price, recommendations, reviews] = await Promise.all([
    // No fallback: a wrong price is worse than no page.
    getJson<Price>(`https://pricing.internal/v1/prices/${sku}`, AbortSignal.timeout(800)),
    withFallback(
      (signal) => getJson<ProductSummary[]>(`https://recs.internal/v1/similar/${sku}`, signal),
      {
        name: "recommendations",
        timeoutMs: 300,
        lastKnownGood: cacheFor(sku),
        defaultValue: () => BESTSELLERS.filter((p) => p.sku !== sku).slice(0, 8),
        onFallback: logFallback,
      },
    ),
    withFallback(
      (signal) => getJson<Review[]>(`https://reviews.internal/v1/products/${sku}/reviews`, signal),
      {
        name: "reviews",
        timeoutMs: 400,
        defaultValue: () => [],
        // A 404 means "no reviews yet", which is a real answer, not a failure.
        shouldFallback: (error) => !(error instanceof HttpError && error.status === 404),
        onFallback: logFallback,
      },
    ),
  ]);

  return {
    sku,
    price,
    recommendations: recommendations.value,
    recommendationsTitle: recommendations.source === "live" ? "You might also like" : "Popular right now",
    reviews: reviews.value,
    reviewsUnavailable: reviews.source !== "live",
  };
}

declare function loadBundledBestsellers(): ProductSummary[];
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

لاحظ كيف تغيّر الصفحة صياغتها حين تقدم القائمة الافتراضية، وتعرض «المراجعات غير متاحة مؤقتًا» بدلًا من «لا مراجعات بعد». فالبديل صادق. وفي الممارسة، سيُعالج 404 للمراجعات أيضًا قبل الوصول إلى `withFallback`؛ ويبيّن خطاف `shouldFallback` هنا المبدأ بأن ليس كل خطأ يستحق بديلًا.

## متى تستخدمه

- حين تُثري اعتمادية استجابة لكنها ليست أساسية لغرضها الجوهري.
- حين يوجد بديل معقول: بيانات حديثة، أو افتراضي منتقى، أو حالة فارغة، أو حساب أرخص.
- حين يُخدم المستخدمون أو الأنظمة اللاحقة بإجابة جزئية أفضل من خطأ.
- حين تكون الاعتمادية خلف قاطع دائرة، يحتاج شيئًا يُرجعه وهو مفتوح.
- حين يمكن إنتاج البديل محليًا، بلا استدعاء شبكة آخر قد يخفق بالطريقة نفسها.

## متى لا تستخدمه

- للبيانات التي تسبب الإجابة الخاطئة أو البائتة فيها ضررًا: الأسعار عند الدفع، وأرصدة الحسابات، وفحوص التفويض والأذونات، والبيانات الطبية أو المتعلقة بالسلامة.
- حين يعتمد مسار البديل على البنية التحتية نفسها التي تعتمد عليها الأساسية (قاعدة البيانات، أو الشبكة، أو المنطقة نفسها)، فيخفقان معًا.
- حين يكون البديل أغلى بكثير من الأساسية، مثل الرجوع من ذاكرة مؤقتة إلى مسح كامل لقاعدة البيانات، ما يحوّل إخفاقًا صغيرًا إلى حمل زائد.
- حين لن يلاحظ أحد أن البديل قيد الاستخدام. فالبدائل الصامتة قد تعمل شهورًا وتُخفي عيوبًا حقيقية؛ وإن لم تستطع مراقبته، ففضّل خطأً واضحًا.
- طريقةً لتجنب تقرير دلالات الأخطاء. فـ«أرجع null عند أي استثناء» [إخفاء الأخطاء](../إخفاء-الأخطاء/)، لا بديل احتياطي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُبقي التجربة الرئيسية تعمل حين تخفق اعتمادية غير حرجة | قد تضلل البيانات البائتة أو الافتراضية المستخدمين أو الأنظمة اللاحقة |
| يحتوي الإخفاق محليًا بدلًا من تمريره متتاليًا | نادرًا ما تُمارس مسارات شيفرة البدائل وقد تتعفن |
| يقترن طبيعيًا مع قواطع الدوائر والمهل | يضيف وضعًا يجب تصميمه، واختباره، ومراقبته |
| يجعل أولويات العمل صريحة في الشيفرة | قد يُخفي الانقطاعات إن لم يُتتبع استخدام البديل ويُنبَّه عليه |
| رخيص كثيرًا حين يكون البديل ذاكرة مؤقتة أو ثابتًا | تضيف البدائل التي تستدعي خدمات أخرى أنماط إخفاق وحملًا جديدة |

التوتر المحوري بين الإتاحة والصحة. كل بديل يقايض الإجابة الصحيحة بإجابة متاحة، وتلك المقايضة مقبولة لعرض دوّار وخطرة لرصيد. وتذهب Amazon Builders' Library أبعد وتجادل بأن استراتيجيات بديلة كثيرة خطرة بذاتها، لأنها نادرًا ما تُختبر وتغيّر سلوك النظام في أسوأ لحظة بالضبط. ونصيحتها تفضيل التصاميم التي يكون فيها مسار «البديل» هو الذي يُمارس طوال الوقت، مثلًا بالتقديم دائمًا من نسخة محلية مُحدَّثة. أبقِ البدائل بسيطة، ومحلية، ومرئية، وارفض إضافتها للبيانات التي يجب أن تكون صحيحة.

## ملاحظات التنفيذ

- **وسم النتائج البديلة.** أرجع علامة مصدر أو نوعًا مميزًا حتى يستطيع المستدعون، والذاكرات المؤقتة، والسجلات تمييز الحقيقي من البديل. ولا تكتب قيم البديل عائدًا في الذاكرات المؤقتة المشتركة كأنها طازجة.
- **حُدّ القِدم.** قرر كم يجوز أن يكون عمر آخر قيمة جيدة معروفة، وانتقل إلى الافتراضي أو خطأ بعد ذلك العمر.
- **أبقِ البدائل محلية.** البديل الذي يجري استدعاء شبكة يحتاج مهلته وبديله الخاصين، وتطول تلك السلسلة سريعًا. فضّل الثوابت، والبيانات المحزومة، والذاكرات المؤقتة داخل العملية.
- **مارسها باستمرار.** شغّل مسارات البدائل في الاختبارات، وفي تجارب [هندسة الفوضى](../هندسة-الفوضى/)، ومثاليًا في الإنتاج عبر نسبة صغيرة من الحركة أو تمارين [يوم المحاكاة](../يوم-المحاكاة/).
- **عُدّ ونبّه.** مقياس لاستخدام البديل لكل اعتمادية كثيرًا ما يكون أبكر علامة على المتاعب.
- **اختر ما يطلقه.** ينبغي أن تطلق المهل، وأخطاء الاتصال، واستجابات `5xx`، والدوائر المفتوحة بديلًا؛ وعلل المستدعي مثل استجابات `400` عادةً لا ينبغي.

## استخدامات معروفة

- جعل Netflix Hystrix البدائل جزءًا أصيلًا من كل أمر، بجانب المهل، وحواجز العزل، وقواطع الدوائر.
- يتيح Resilience4j وSpring Cloud Circuit Breaker إرفاق دوال بديلة بالاستدعاءات المزخرفة.
- يوفر Polly لـ.NET استراتيجية بديل يمكن تركيبها مع استراتيجيات إعادة المحاولة وقاطع الدائرة.
- تستطيع شبكات توصيل المحتوى تقديم محتوى مخزن مؤقتًا بائت حين يخفق الأصل، باستخدام توجيه الذاكرة المؤقتة `stale-if-error`.

## أنماط ذات صلة

- [قاطع الدائرة](../قاطع-الدائرة/): يقرر متى يُكف عن استدعاء اعتمادية؛ ويقرر البديل ما يُرجع بدلًا من ذلك.
- [التدهور الرشيق](../التدهور-الرشيق/): الاستراتيجية على مستوى النظام التي تنفذها البدائل استدعاءً باستدعاء.
- [المهلة](../المهلة/): تحوّل التعليق إلى إخفاقات قد تطلق بديلًا.
- [إعادة المحاولة](../إعادة-المحاولة/): تحاول الأساسية مجددًا أولًا؛ والبديل ما يحدث حين تُستنفد إعادات المحاولة أو لا تكون ملائمة.
- [تجاوز الفشل](../تجاوز-الفشل/): يتحول إلى نسخة احتياطية لإجابة كاملة، بدلًا من قبول إجابة أقل.
- [الاستقرار الساكن](../الاستقرار-الساكن/): يصمم الأنظمة لتواصل العمل على الحالة الموجودة، مقللًا الحاجة إلى أوضاع البدائل.
- [الحالة الخاصة](../الحالة-الخاصة/): شكل ملائم لنتائج البدائل الفارغة لكن الصالحة.
- [التخزين المؤقت الجانبي](../التخزين-المؤقت-الجانبي/): مصدر شائع لآخر القيم الجيدة المعروفة.

## المراجع وقراءات إضافية

- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix، ويكي Hystrix، «How it Works»، بما فيها دلالات البديل. <https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Jacob Gabrielson، «Avoiding fallback in distributed systems»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- توثيق Polly، «Fallback resilience strategy». <https://www.pollydocs.org/strategies/fallback.html>
- Microsoft، «Circuit Breaker pattern»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Betsy Beyer وChris Jones وJennifer Petoff وNiall Richard Murphy (محررون)، *Site Reliability Engineering*، O'Reilly، 2016، الفصل 22، «Addressing Cascading Failures». <https://sre.google/sre-book/addressing-cascading-failures/>
- AWS Well-Architected Framework، Reliability Pillar، «REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies». <https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- M. Nottingham، RFC 5861، «HTTP Cache-Control Extensions for Stale Content»، 2010. <https://www.rfc-editor.org/rfc/rfc5861>
