---
title: هندسة الفوضى
slug: هندسة-الفوضى
category: testing
kind: pattern
summary: شغّل تجارب حذرة متحكمًا فيها تحقن إخفاقات من العالم الحقيقي في نظام عامل لمعرفة هل يصمد أمامها فعلًا، قبل أن يكتشف انقطاع ذلك نيابة عنك.
aliases:
  - هندسة الفوضى
  - اختبار الفوضى
  - تجريب المرونة
  - Chaos Engineering
  - Chaos Testing
  - Resilience Experimentation
tags:
  - resilience
  - production-testing
  - fault-injection
  - site-reliability-engineering
related:
  - يوم-المحاكاة
  - هدف-مستوى-الخدمة
  - قاطع-الدائرة
  - البديل-الاحتياطي
  - المهلة
  - التدهور-الرشيق
  - محاكاة-الخدمات
  - إصدار-الكناري
---
# هندسة الفوضى

## ملخص

هندسة الفوضى انضباط التجريب على نظام لبناء الثقة بقدرته على الصمود أمام الظروف المضطربة في الإنتاج. تعرّف ما يبدو عليه «العادي» بمصطلحات قابلة للقياس، وتصوغ فرضية بأن العادي سيستمر أثناء حدوث فشل ما، وتحقن ذلك الفشل في شريحة صغيرة متحكم فيها من النظام الحقيقي، وتبحث عن فرق. والفرق ضعف وجدته وفق جدولك الخاص بدلًا من الثالثة فجرًا.

## أسماء أخرى

اختبار الفوضى (Chaos testing)، وتجريب المرونة (resilience experimentation)، و(للتقنية الأضيق المتمثلة في كسر الأشياء عمدًا) [حقن الأعطال](https://en.wikipedia.org/wiki/Fault_injection). ونشرت Netflix، حيث سُميت الممارسة، أدوات منفردة مثل Chaos Monkey يُخلط بينها أحيانًا وبين الانضباط كله.

## الغرض

كشف نقاط الضعف المنظومية (المهل المفقودة، والبدائل الاحتياطية غير المختبرة، والاعتماديات المخفية، وعواصف إعادة المحاولة، ومنحدرات السعة) برصد سلوك النظام الحقيقي تحت أعطال واقعية، مع الحد من الأثر على المستخدمين.

## المشكلة

فعلت واجهة متجرك كل ما توصي به أدبيات المرونة. تستدعي صفحة المنتج خدمة التوصيات عبر [قاطع الدائرة](../قاطع-الدائرة/) مع [المهلة](../المهلة/) و[البديل الاحتياطي](../البديل-الاحتياطي/) يعرض الأكثر مبيعًا بدلًا من الاختيارات المخصصة. رُوجع الكود، وتنجح اختبارات الوحدات، ويؤكد اختبار تكامل باعتمادية بطيئة محاكاة أن البديل الاحتياطي ينطلق.

ثم تتدهور خدمة التوصيات في الإنتاج حقيقةً. يتبين أن المهلة في الكود 800 ملّي ثانية، لكن حاوية جانبية لشبكة الخدمات تعيد محاولة الاستدعاءات المنتهية المهلة ثلاث مرات، فتنتظر كل صفحة أكثر من ثلاث ثوانٍ بكثير. ولا ينفتح القاطع أبدًا لأن الحاوية الجانبية تخفي الإخفاقات. ويقرأ البديل الاحتياطي الأكثر مبيعًا من ذاكرة مؤقتة يتبين أن خدمة التوصيات نفسها هي من يسخّنها. يرتفع كمون الصفحات، ويتشبع مجمع خيوط طبقة الويب، وتسقط صفحة الدفع، التي تتشارك ذلك المجمع، معه.

تصرف كل مكوّن منفرد كما صُمم. وعاش الفشل في التفاعلات بينها، وفي ضبط خارج الكود، وفي اعتمادية لم يرسمها أحد على مخطط. ولم يكن أي اختبار يعمل بمعزل ليجدها، لأن ما فشل هو النظام ككل، تحت حركة حقيقية، في البيئة الحقيقية.

## السياق والقوى المؤثرة

- **تفشل الأنظمة المعقدة بطرق ناشئة.** في نظام موزع، يعتمد السلوك على تفاعل الخدمات، والبنية التحتية، والضبط، والحمل. والاستدلال على المكونات واحدًا واحدًا يفوّته.
- **الإنتاج مختلف.** نادرًا ما يطابق مزيج الحركة، وحجم البيانات، وطوبولوجيا الشبكة، والحاويات الجانبية، وسياسات التوسع التلقائي في الإنتاج نظيراتها في التجهيز.
- **للتجارب كلفة.** حقن الفشل في نظام حي يخاطر بأثر حقيقي على المستخدمين، ويجب أن تكون تلك المخاطرة محدودة.
- **تحتاج الثقة دليلًا.** «لدينا بديل احتياطي» اعتقاد؛ و«قطعنا التوصيات عن 5% من الحركة ولم يتحرك التحويل» دليل.
- **تقاوم المؤسسات كسر الأشياء عمدًا.** دون ثقة، وحواجز حماية، ودعم قيادي، تُلغى التجارب بعد أول فزعة.
- **إيجاد الأعطال مبكرًا أرخص.** الضعف الذي يُكتشف في تجربة مخططة بمهندسين يراقبون يكلّف أقل بكثير من الضعف نفسه حين يُكتشف أثناء حادثة ذروة حركة.

## الحل

عامل المرونة سؤالًا تجريبيًا وأجب عنه بـ[المنهج العلمي](https://en.wikipedia.org/wiki/Scientific_method). تصف مبادئ هندسة الفوضى الحلقة:

1. **عرّف الحالة المستقرة** مخرجًا قابلًا للقياس يعكس تجربة المستخدم، مثل الطلبات في الدقيقة، أو معدل الدفع الناجح، أو كمون الصفحة عند المئين 99. وفضّل مقاييس مستوى الأعمال على رسوم المعالج البيانية.
2. **افترض** أن الحالة المستقرة ستستمر في مجموعة ضابطة ومجموعة تجريبية معًا.
3. **أدخل متغيرات** تعكس أحداث العالم الحقيقي: إنهاء نسخ، وكمون مضاف، وحزم مسقطة، واعتمادية تعيد أخطاء، ومنطقة تنطفئ، وانحراف ساعة، وقرص ممتلئ.
4. **حاول دحض الفرضية** بمقارنة المجموعة التجريبية بالضابطة.

وتضيف الممارسة حواجز حماية تجعل الحلقة آمنة بما يكفي لتشغيلها على أنظمة حقيقية:

- **قلّل نصف قطر الانفجار.** ابدأ بجزء ضئيل من الحركة، أو نسخة واحدة، أو مستخدمين داخليين، ووسّع فقط مع نمو الثقة.
- **عرّف شروط الإيقاف مقدمًا.** إن تجاوز معدل خطأ أو حد كمون مرتبط بـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) لديك، توقف عن الحقن فورًا وتلقائيًا.
- **شغّل في الإنتاج، في النهاية.** ابدأ في التجهيز لإزالة المشكلات الواضحة، لكن أدرك أن أثمن الاكتشافات تأتي من البيئة الحقيقية.
- **أتمت وكرر.** تتقادم التجربة المنفردة مع تغير النظام. وتلتقط التجارب المستمرة انحدارات المرونة كما تلتقط الاختبارات انحدارات السلوك.

المشاركون:

- **تعريف التجربة**: الفرضية، ومقياس الحالة المستقرة، والعطل، ونطاق الهدف، والمدة، وشروط الإيقاف.
- **حاقن الأعطال**: الآلية التي تسبب الفشل، على مستوى البنية التحتية (إنهاء النسخ، وإضافة كمون الشبكة) أو مستوى التطبيق (خطاف بنطاق الطلب يؤخر الاستدعاءات أو يفشلها).
- **مجس الحالة المستقرة**: يستعلم المقاييس للمجموعتين الضابطة والتجريبية.
- **متحكم التجربة**: يبدأ العطل، ويراقب المجس، ويوقف عند الخرق، ويوقف العطل في النهاية، ويسجل النتيجة.
- **البشر**: الفريق الذي يصمم التجربة، ويراقبها، ويحوّل الاكتشافات إلى إصلاحات.

## البنية

```mermaid
sequenceDiagram
    participant C as Experiment controller
    participant M as Metrics
    participant F as Fault injector
    participant S as Production system
    C->>M: Measure steady state (control and experiment groups)
    C->>F: Enable fault for experiment group only
    F->>S: Inject latency or errors in a small slice
    loop Every few seconds until duration ends
        C->>M: Compare experiment group to control
        alt Abort condition breached
            C->>F: Disable fault immediately
        end
    end
    C->>F: Disable fault
    C->>C: Record result, confirm or refute hypothesis
```

لا يثق المتحكم أبدًا بلقطة واحدة. يقارن المجموعة التجريبية بمجموعة ضابطة مأخوذة من الحركة نفسها في الوقت نفسه، حتى لا يُظن انخفاض يومي عادي أثرًا للعطل. والعطل دائمًا قابل للعكس ودائمًا محدد النطاق، ويُختبر مسار الإيقاف قبل تشغيل التجربة.

## مثال

تُحقن الأعطال على مستوى البنية التحتية (إنهاء النسخ، وإضافة كمون الشبكة) عادةً بأدوات المنصة وتوصف في الضبط. والقطعة على جانب التطبيق المعروضة هنا خطاف أعطال بنطاق الطلب، يدعك تستهدف فوجًا دقيقًا من الحركة، إضافة إلى متحكم صغير يشغّل تجربة واحدة بإيقاف تلقائي.

```typescript
export type Fault =
  | { kind: "latency"; dependency: string; delayMs: number }
  | { kind: "error"; dependency: string; status: number };

export interface ActiveExperiment {
  id: string;
  fault: Fault;
  cohortPercent: number; // share of requests in the experiment group
  endsAt: number;
}

// Shared registry, updated by the controller (for example through a config service).
export const faultRegistry = { active: undefined as ActiveExperiment | undefined };

function inCohort(requestId: string, percent: number): boolean {
  let hash = 0;
  for (const ch of requestId) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return hash % 10_000 < percent * 100;
}

export class FaultInjectedError extends Error {
  constructor(public readonly status: number, dependency: string) {
    super(`chaos experiment: injected ${status} for ${dependency}`);
  }
}

// Wraps every outbound call to a named dependency.
export async function withFaults<T>(dependency: string, requestId: string, call: () => Promise<T>): Promise<T> {
  const exp = faultRegistry.active;
  if (exp && exp.fault.dependency === dependency && Date.now() < exp.endsAt && inCohort(requestId, exp.cohortPercent)) {
    const { fault } = exp;
    if (fault.kind === "error") throw new FaultInjectedError(fault.status, dependency);
    const delayMs = fault.delayMs;
    await new Promise((r) => setTimeout(r, delayMs));
  }
  return call();
}
```

تستخدم صفحة المنتج الخطاف حول استدعائها الحقيقي. ولا يتغير شيء آخر، فتمرّن التجربة المهلة، والقاطع، والبديل الاحتياطي نفسها التي في الإنتاج.

```typescript
interface Product { sku: string; name: string }

async function recommendationsFor(customerId: string, requestId: string): Promise<Product[]> {
  try {
    return await withFaults("recommendations", requestId, async () => {
      const res = await fetch(`https://recs.internal.example.com/v1/customers/${customerId}/picks`, {
        signal: AbortSignal.timeout(800),
      });
      if (!res.ok) throw new Error(`recommendations returned ${res.status}`);
      return (await res.json()) as Product[];
    });
  } catch {
    return bestSellersFromLocalCache(); // fallback that must not depend on recommendations
  }
}

declare function bestSellersFromLocalCache(): Product[];
```

يحوّل المتحكم الفرضية إلى كود: قارن نجاح الدفع بين الفوجين، وأوقف حين تقع المجموعة التجريبية تحت الضابطة بأكثر من هامش متفق عليه.

```typescript
interface CohortMetrics { checkoutSuccessRate: number; p99LatencyMs: number; requests: number }

interface MetricsProbe {
  sample(experimentId: string, windowSeconds: number): Promise<{ control: CohortMetrics; experiment: CohortMetrics }>;
}

interface ExperimentPlan {
  id: string;
  hypothesis: string;
  fault: Fault;
  cohortPercent: number;
  durationMs: number;
  maxSuccessRateDrop: number; // abort if experiment is this far below control, for example 0.01
  maxP99LatencyMs: number;
  minRequests: number;        // do not judge on too little traffic
}

type Outcome = "hypothesis-held" | "hypothesis-refuted" | "aborted";

export async function runExperiment(plan: ExperimentPlan, probe: MetricsProbe, log = console.log): Promise<Outcome> {
  const endsAt = Date.now() + plan.durationMs;
  faultRegistry.active = { id: plan.id, fault: plan.fault, cohortPercent: plan.cohortPercent, endsAt };
  log(`[${plan.id}] started: ${plan.hypothesis}`);
  let worstDrop = 0;
  try {
    while (Date.now() < endsAt) {
      await new Promise((r) => setTimeout(r, 10_000));
      const { control, experiment } = await probe.sample(plan.id, 60);
      if (experiment.requests < plan.minRequests) continue;
      const drop = control.checkoutSuccessRate - experiment.checkoutSuccessRate;
      worstDrop = Math.max(worstDrop, drop);
      log(`[${plan.id}] drop=${drop.toFixed(4)} p99=${experiment.p99LatencyMs}ms`);
      // Abort early on a clear breach; a smaller drop just refutes the hypothesis.
      if (drop > plan.maxSuccessRateDrop * 2 || experiment.p99LatencyMs > plan.maxP99LatencyMs) {
        log(`[${plan.id}] abort condition breached, stopping`);
        return "aborted";
      }
    }
    return worstDrop > plan.maxSuccessRateDrop ? "hypothesis-refuted" : "hypothesis-held";
  } finally {
    faultRegistry.active = undefined; // always remove the fault, whatever happened
    log(`[${plan.id}] fault removed`);
  }
}

const outcome = await runExperiment(
  {
    id: "recs-latency-2026-12",
    hypothesis: "Checkout success is unaffected when recommendations add 3 s of latency for 2% of requests",
    fault: { kind: "latency", dependency: "recommendations", delayMs: 3_000 },
    cohortPercent: 2,
    durationMs: 15 * 60_000,
    maxSuccessRateDrop: 0.005,
    maxP99LatencyMs: 2_500,
    minRequests: 500,
  },
  prometheusProbe,
);
console.log(outcome);

declare const prometheusProbe: MetricsProbe;
```

بتشغيلها مقابل واجهة المتجر في قسم المشكلة، ستتوقف هذه التجربة خلال دقيقة: يقفز كمون المئين 99 للفوج التجريبي أبعد بكثير من 2.5 ثانية لأن إعادات محاولة الحاوية الجانبية تضاعف التأخير. تلك تجربة ناجحة. وجدت الضعف مؤثرة في 2% من الحركة لأقل من دقيقة، وتخبرك بالضبط بما تصلحه: وافق سياسة إعادة المحاولة في الشبكة مع مهلة التطبيق، وأعطِ البديل الاحتياطي ذاكرة مؤقتة لا تعتمد على الخدمة التي يحل محلها.

## متى تستخدمه

- نظامك موزع بما يكفي لتنشأ الإخفاقات من تفاعلات لا تستطيع الاستدلال عليها مكوّنًا مكوّنًا.
- بنيت آليات مرونة (مهل، وقواطع، وبدائل احتياطية، وتبديل عند الفشل، وتوسع تلقائي) وتريد دليلًا على أنها تعمل في البيئة الحقيقية.
- لديك قابلية مراقبة جيدة: مقاييس تعكس تجربة المستخدم، مقسمة حتى تستطيع مقارنة الأفواج في وقت شبه حقيقي.
- لديك تاريخ حوادث يُظهر الفئات نفسها من الإخفاقات متكررة، وتريد إيجاد التالية قبل أن تجدك.
- تستعد لحدث ضغط معروف (ذروة مبيعات، أو ترحيل منطقة) وتريد التمرن على أنماط الفشل التي تخشاها.
- تمارس مؤسستك أصلًا تمارين [يوم المحاكاة](../يوم-المحاكاة/) وتريد جعل التعلم مستمرًا ومؤتمتًا.

## متى لا تستخدمه

- حين تعرف أصلًا أن النظام سينهار. أصلح الضعف المعروف أولًا؛ فالتجربة التي تؤكد ما يتوقعه الجميع لا تعلّم شيئًا وتؤذي المستخدمين.
- حين لا تستطيع قياس الحالة المستقرة. دون مقاييس مواجهة للمستخدم ومقارنة الأفواج، تكسر الأشياء دون تعلم أي شيء.
- حين لا تملك طريقة سريعة مختبرة لإيقاف العطل. العطل الذي لا تستطيع إزالته في ثوانٍ حادثة، لا تجربة.
- لنظام متجانس صغير بحفنة اعتماديات، حيث تغطي اختبارات التكامل العادية مع [محاكاة الخدمات](../محاكاة-الخدمات/) أنماط الفشل المهمة.
- في بيئات إنتاج حرجة السلامة أو شديدة التنظيم حيث أي تدهور مستحث غير مقبول، ما لم يراعِ تصميم التجربة والموافقات ذلك صراحة.
- حين لا يدعمها الفريق أو المؤسسة. فالتجربة الأولى التي تفاجئ مهندس المناوبة لدى فريق آخر قد تنهي البرنامج.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يجد نقاط ضعف منظومية لا تستطيع اختبارات المكونات إيجادها | يخاطر عمدًا بأثر حقيقي على المستخدمين، مهما كان محدودًا |
| ينتج دليلًا بدلًا من افتراضات عن المرونة | يتطلب قابلية مراقبة ناضجة ومقاييس على مستوى الأفواج |
| يمرّن مسارات البدائل الاحتياطية والتبديل التي لا تعمل خلاف ذلك إلا في الحوادث | يحتاج أدوات، وحواجز حماية، ووقت هندسة لتصميم تجارب جيدة |
| يبني ألفة الفريق بالفشل، محسّنًا الاستجابة للحوادث | قد يخلق احتكاكًا مؤسسيًا وخوفًا إن قُدّم بإهمال |
| تلتقط التجارب المستمرة انحدارات المرونة | الفرضية الصامدة تثبت فقط أن هذا العطل، بهذا المقياس، اليوم، كان قابلًا للنجاة |

التوتر المحوري بين التعلم والمخاطرة. أثمن التجارب تعمل في الإنتاج، بمقياس واقعي، وبأعطال واقعية، وهناك بالضبط حيث تستطيع أن تؤذي أكثر. وتحل هندسة الفوضى التوتر بأنصاف أقطار انفجار صغيرة، وشروط إيقاف مؤتمتة، ومقارنة بمجموعة ضابطة، وتوسيع تدريجي، حتى تشتري قدرًا كبيرًا من التعلم بقدر صغير صريح متفق عليه من المخاطرة. وإن لم تستطع جعل المخاطرة صغيرة وصريحة، فلا تشغّل التجربة بعد.

## ملاحظات التنفيذ

- **ابدأ بالحوادث المعروفة.** أعد إنتاج فئة عطل آذتك سابقًا، وتأكد أن الإصلاح يصمد، ثم انتقل إلى أعطال لم ترها.
- **أعلن التجارب.** انشر ما يعمل، وأين، ومتى، وعلّق على لوحات المعلومات. ولا ينبغي أبدًا أن يظن مهندسو المناوبة تجربة حادثة، أو العكس.
- **اختبر مسار الإيقاف أولًا.** أطلق شرط الإيقاف عمدًا في التجهيز وقس كم يستغرق العطل ليختفي.
- **فضّل استهداف الأفواج على المضيفين الكاملين** حين تحتاج تحكمًا دقيقًا. يعطي الحقن على مستوى الطلب، بمفتاح معرّف طلب أو مستخدم مستقر، أنصاف أقطار انفجار دقيقة ومجموعات ضابطة نظيفة.
- **احترم ميزانية الأخطاء.** اربط عتبات الإيقاف بـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) لديك وأوقف التجارب مؤقتًا حين تكاد ميزانية الأخطاء تُستنفد.
- **أبقِ كود الأعطال خارج المسار الساخن حين يكون غير نشط.** ينبغي أن يكون الخطاف فحصًا رخيصًا لا يفعل شيئًا ما لم تكن تجربة نشطة، وينبغي أن يكون تفعيله من خارج مستوى التحكم لديك مستحيلًا.
- **ميّز الجيران.** [يوم المحاكاة](../يوم-المحاكاة/) تمرين مجدول متمحور حول الناس كثيرًا ما يستخدم أدوات الفوضى؛ وهندسة الفوضى الممارسة المستمرة المدفوعة بالفرضيات. وتحقن [محاكاة الخدمات](../محاكاة-الخدمات/) الأعطال في محاكاة اعتمادية في بيئة اختبار، وهذا أرخص وأكثر أمانًا لكنه لا يستطيع كشف التفاعلات الخاصة بالإنتاج. ويسأل اختبار الحمل كم حركة يستطيع النظام تحملها؛ وتسأل هندسة الفوضى ماذا يحدث حين تنكسر أجزاء منه.
- **غذِّ الاكتشافات في قائمة الأعمال.** التجربة التي تدحض فرضيتها قيّمة فقط إن أصلح أحدهم الضعف وأعاد تشغيل التجربة للتأكيد.

## استخدامات معروفة

- أنشأت Netflix أداة Chaos Monkey، التي تنهي نسخ الإنتاج عشوائيًا، وبنت لاحقًا Simian Army ومنصة أتمتة الفوضى (ChAP) لتجارب مستهدفة قائمة على الأفواج.
- تقدم Amazon Web Services خدمة AWS Fault Injection Service لتشغيل تجارب متحكم فيها مقابل موارد AWS.
- تقدم Microsoft خدمة Azure Chaos Studio لتجارب الأعطال مقابل موارد Azure والأجهزة الافتراضية.
- توفر Gremlin منصة تجارية لهندسة الفوضى؛ وChaos Mesh وLitmusChaos مشروعان مفتوحا المصدر من Cloud Native Computing Foundation لـKubernetes.
- يشغّل برنامج Google لاختبار التعافي من الكوارث (DiRT) تمارين فشل واسعة النطاق عبر الشركة.

## أنماط ذات صلة

- [يوم المحاكاة](../يوم-المحاكاة/): تمرين فريق مخطط للاستجابة للفشل؛ وهندسة الفوضى الممارسة المستمرة التجريبية وراءه.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يعرّف الحالة المستقرة وعتبات الإيقاف.
- [قاطع الدائرة](../قاطع-الدائرة/): موضوع شائع للتجارب؛ تتحقق الفوضى من أنه ينفصل حين ينبغي.
- [البديل الاحتياطي](../البديل-الاحتياطي/): تفحص التجارب أن البدائل الاحتياطية تعمل فعلًا ولا تتشارك الاعتمادية الفاشلة.
- [المهلة](../المهلة/): حقن الكمون أكثر اختبار مباشر لضبط المهل عبر الطبقات.
- [التدهور الرشيق](../التدهور-الرشيق/): السلوك الذي يُظهره نظام مصمم جيدًا تحت الأعطال التي تحقنها هندسة الفوضى.
- [محاكاة الخدمات](../محاكاة-الخدمات/): تحقن الأعطال في اعتماديات محاكاة في الاختبارات، مكمّل أرخص وأكثر أمانًا.
- [إصدار الكناري](../إصدار-الكناري/): يتشارك فكرة تعريض فوج صغير للتغيير ومقارنته بمجموعة ضابطة.

## المراجع وقراءات إضافية

- Ali Basiri وNiosha Behnam وRuud de Rooij وLorin Hochstein وLuke Kosewski وJustin Reynolds وCasey Rosenthal، «Chaos Engineering»، *IEEE Software*، المجلد 33، العدد 3، 2016.
- «Principles of Chaos Engineering». <https://principlesofchaos.org/>
- Casey Rosenthal وNora Jones، *Chaos Engineering: System Resiliency in Practice*، O'Reilly، 2020.
- Jesse Robbins وKripa Krishnan وJohn Allspaw وTom Limoncelli، «Resilience Engineering: Learning to Embrace Failure»، *ACM Queue*، المجلد 10، العدد 9، 2012.
- Michael T. Nygard، *Release It! Design and Deploy Production-Ready Software*، الطبعة الثانية، Pragmatic Bookshelf، 2018. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix، توثيق Chaos Monkey. <https://netflix.github.io/chaosmonkey/>
- Microsoft، «What is Azure Chaos Studio?»، Microsoft Learn. <https://learn.microsoft.com/en-us/azure/chaos-studio/chaos-studio-overview>
- ويكيبيديا، «Chaos engineering». <https://en.wikipedia.org/wiki/Chaos_engineering>
