---
title: إصدار الكناري
slug: إصدار-الكناري
category: devops
kind: pattern
summary: اطرح إصدارًا جديدًا على شريحة صغيرة مراقبة من حركة الإنتاج أولًا، وقارنه بالإصدار الحالي، ووسّع الكشف فقط بينما تبقى المقاييس سليمة.
aliases:
  - إصدار الكناري
  - نشر الكناري
  - الكنرنة
  - التسليم التدريجي
  - Canary Release
  - Canary Deployment
  - Canarying
  - Progressive Delivery
tags:
  - deployment
  - release-engineering
  - risk-reduction
  - observability
related:
  - النشر-الأزرق-والأخضر
  - النشر-المتدحرج
  - مفتاح-الميزة
  - اختبار-a-b
  - عكس-حركة-المرور
  - هدف-مستوى-الخدمة
  - ميزانية-الأخطاء
  - شبكة-الخدمات
---
# إصدار الكناري

## ملخص

يرسل إصدار الكناري حصة صغيرة من حركة الإنتاج الحقيقية، كثيرًا من 1 إلى 5 بالمئة، إلى إصدار جديد بينما يبقى كل شيء آخر على الحالي. تقارن الإصدارين على المقاييس المهمة، وتزيد الحصة خطوة خطوة فقط بينما يبدو الإصدار الجديد سليمًا على الأقل كالقديم. وإن لم يكن، توجّه الشريحة عائدة، ولا يرى المشكلة إلا جزء صغير من المستخدمين.

## أسماء أخرى

نشر الكناري (Canary Deployment)، والكنرنة (Canarying). ويقول بائعو الأدوات كثيرًا «التسليم التدريجي» للكناري الآلي متعدد الخطوات المدفوع بتحليل المقاييس. ويأتي الاسم من ممارسة [الأنواع الحارسة](https://en.wikipedia.org/wiki/Sentinel_species) لدى عمال المناجم الذين حملوا طيور الكناري تحت الأرض إنذارًا مبكرًا بالغاز السام.

## الغرض

حصر نطاق انفجار الإصدار السيئ بكشفه لعينة صغيرة قابلة للقياس من الحركة الحقيقية أولًا، وتحويل قرار الاستمرار إلى مقارنة مبنية على الأدلة لا إلى أمل.

## المشكلة

تُصدر منصة مدفوعات إصدارًا جديدًا من خدمة التفويض. يجتاز كل اختبار في [خط أنابيب النشر](../خط-أنابيب-النشر/)، وتبدو بيئة التجهيز جيدة. في الإنتاج، ترسل شبكة بطاقات واحدة حقل استجابة بصيغة مختلفة قليلًا عن تجهيزات الاختبار، فيرفض المحلل الجديد 4 بالمئة من التفويضات من تلك الشبكة. ولأن الإصدار ذهب إلى كل الخوادم دفعة واحدة، يبدأ كل تاجر يستخدم تلك الشبكة في رؤية رفض خلال دقيقة. وتشتعل خطوط الدعم قبل أن ينتهي المهندس المناوب من قراءة الإنذار.

حقيقتان تقودان الحل. أولًا، لا تظهر بعض العيوب إلا تحت حركة حقيقية: بيانات حقيقية، وإصدارات عملاء حقيقية، وأنماط حمل حقيقية، وأطراف ثالثة حقيقية. ولا يزيل أي قدر من الاختبار قبل الإنتاج تلك الشريحة الأخيرة من المخاطر. ثانيًا، يعتمد مقدار الضرر الذي يحدثه عيب على عدد المستخدمين الذين يصلهم قبل أن يلاحظ أحد ويتفاعل. لو خدم الإصدار الجديد 2 بالمئة من الحركة لخمس عشرة دقيقة، لظهر الرفض فرقًا واضحًا بين الإصدارين بينما يؤثر في جزء ضئيل من المعاملات.

## السياق والقوى المؤثرة

- **يختلف الإنتاج عن كل بيئة اختبار.** لا يمكن إعادة إنتاج أشكال البيانات، ومزيج الحركة، وسلوك الاعتماديات بالكامل.
- **يقود نطاق الانفجار الكلفة.** العيب نفسه حادث عند كشف 100 بالمئة وحاشية عند 1 بالمئة.
- **العينات الصغيرة صاخبة.** عند 1 بالمئة من الحركة، قد تبدو بضعة طلبات سيئة الحظ تراجعًا، وقد يختبئ تراجع حقيقي في الضجيج.
- **السرعة مهمة.** كل ساعة إضافية يجريها الكناري تؤخر الإصدار؛ وكل خطوة متخطاة ترفع المخاطر.
- **يجب أن تتعايش الإصدارات.** طوال مدة الكناري، يخدم الإصداران حركة حقيقية مقابل قواعد البيانات، والذاكرات المؤقتة، والطوابير نفسها.
- **يلاحظ المستخدمون عدم الاتساق.** إن تنقّل مستخدم بين الإصدارات مع كل طلب، قد يرى ميزة تظهر وتختفي.

## الحل

انشر الإصدار الجديد إلى جانب القديم، ثم انقل نسبة صغيرة من الحركة إليه عبر موجّه: موازن حمل بأهداف موزونة، أو بوابة واجهة برمجية، أو [شبكة الخدمات](../شبكة-الخدمات/). اجمع المقاييس نفسها من الإصدارين، وقارن الكناري بخط أساس، وتقدّم عبر جدول أوزان متزايدة (مثلًا 1، و5، و25، و50، و100 بالمئة) فقط حين تنجح المقارنة. وإن فشلت مقارنة، اضبط وزن الكناري على صفر.

المشاركون:

- **خط الأساس**: الإصدار الحالي، يخدم معظم الحركة. توصي توجيهات SRE لدى Google بالمقارنة مقابل مجموعة خط أساس بحجم الكناري وعمره نفسيهما، بدلًا من الأسطول كله، حتى لا تحرّف الذاكرات المؤقتة الدافئة وأوقات التشغيل الطويلة المقارنة.
- **الكناري**: الإصدار الجديد، يخدم شريحة مضبوطة.
- **مقسّم الحركة**: يسند الطلبات أو المستخدمين إلى خط الأساس أو الكناري بالوزن، ويُفضّل أن يبقي كل مستخدم على جانب واحد.
- **تحليل الكناري**: يقارن مقاييس مثل معدل الأخطاء، و[مئينات](https://en.wikipedia.org/wiki/Percentile) الكمون، والتشبع، وإشارات العمل (التفويضات الموافق عليها، والطلبات المقدمة) بين المجموعتين ويعيد نجاحًا، أو فشلًا، أو غير حاسم.
- **متحكم الترقية**: يقدّم الطرح، أو يوقفه مؤقتًا، أو يتراجع عنه بناءً على ذلك الحكم.

الكناري مرتبط بعدة جيران ومختلف عنهم. يبدّل [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) كل الحركة دفعة واحدة؛ وينقلها الكناري تدريجيًا. ويمر [النشر المتدحرج](../النشر-المتدحرج/) أيضًا بحالات مختلطة، لكن إيقاعه يحدده استبدال النسخ، لا حكم مقيس، وحصة حركته أثر جانبي لعدد النسخ المحدّثة. ويقسم [اختبار A/B](../اختبار-a-b/) الحركة أيضًا، لكنه يسأل سؤال منتج («أي إصدار يجعل المستخدمين يتصرفون أفضل؟») ويحتاج قوة إحصائية على مدى أيام، بينما يسأل الكناري سؤالًا تشغيليًا («هل البناء الجديد سليم على الأقل بالقدر نفسه؟») على مدى دقائق أو ساعات. ويرسل [عكس حركة المرور](../عكس-حركة-المرور/) نسخًا من الطلبات إلى الإصدار الجديد دون أن يرى المستخدمون استجاباته أبدًا، وهو أأمن أيضًا لكنه لا يستطيع كشف المشكلات في الآثار التي يكبتها النسخ.

## البنية

```mermaid
flowchart LR
    Users[Users] --> Splitter{Traffic splitter}
    Splitter -- 95% --> Baseline[Baseline v1]
    Splitter -- 5% --> Canary[Canary v2]
    Baseline --> Metrics[(Metrics)]
    Canary --> Metrics
    Metrics --> Analysis[Canary analysis]
    Analysis -- pass --> Controller[Promotion controller]
    Analysis -- fail --> Controller
    Controller -- set weights --> Splitter
```

يوجّه المقسّم معظم الحركة إلى خط الأساس وشريحة صغيرة إلى الكناري. ويصدر الاثنان المقاييس نفسها، موسومة بالإصدار. ويقارن التحليل المجموعتين على مدى فاصل ويسلّم حكمًا إلى المتحكم، الذي إما يرفع وزن الكناري إلى الخطوة التالية أو يسقطه إلى صفر. وتتكرر الحلقة حتى يبلغ الكناري 100 بالمئة ويُتقاعد خط الأساس.

## مثال

لجانب التطبيق مهمة واحدة: وسم كل مقياس بإصداره حتى يمكن مقارنة المجموعتين. وينفذ المتحكم أدناه كناريًا متدرجًا بتحليل آلي. والمقسّم مجرد؛ عمليًا سيحدّث مسارًا موزونًا في موازن حمل أو شبكة خدمات.

```typescript
// In the service: every metric carries the version label.
const VERSION = process.env.APP_VERSION ?? "unknown";

export function recordAuthorization(outcome: "approved" | "declined" | "error", latencyMs: number): void {
  metrics.increment("authorizations_total", { version: VERSION, outcome });
  metrics.observe("authorization_latency_ms", latencyMs, { version: VERSION });
}

declare const metrics: {
  increment(name: string, labels: Record<string, string>): void;
  observe(name: string, value: number, labels: Record<string, string>): void;
};
```

```typescript
interface TrafficSplitter {
  setCanaryWeight(percent: number): Promise<void>;
}

interface GroupStats {
  requests: number;
  errors: number;
  p99LatencyMs: number;
  approvalRate: number; // a business signal, not only a technical one
}

interface MetricsSource {
  stats(version: string, windowMinutes: number): Promise<GroupStats>;
}

type Verdict = "pass" | "fail" | "inconclusive";

interface CanaryPolicy {
  steps: number[];            // canary weights, ending at 100
  stepMinutes: number;
  minRequestsPerStep: number; // below this, the sample is too small to judge
  maxErrorRateDelta: number;  // absolute, for example 0.002 = 0.2 percentage points
  maxLatencyRatio: number;    // canary p99 may be at most this multiple of baseline p99
  maxApprovalRateDrop: number;
  maxInconclusive: number;
}

export function judge(baseline: GroupStats, canary: GroupStats, policy: CanaryPolicy): Verdict {
  if (canary.requests < policy.minRequestsPerStep) return "inconclusive";
  const errorRate = (s: GroupStats) => s.errors / Math.max(1, s.requests);
  if (errorRate(canary) - errorRate(baseline) > policy.maxErrorRateDelta) return "fail";
  if (canary.p99LatencyMs > baseline.p99LatencyMs * policy.maxLatencyRatio) return "fail";
  if (baseline.approvalRate - canary.approvalRate > policy.maxApprovalRateDrop) return "fail";
  return "pass";
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function runCanary(
  splitter: TrafficSplitter,
  source: MetricsSource,
  versions: { baseline: string; canary: string },
  policy: CanaryPolicy,
): Promise<"promoted" | "rolled-back"> {
  for (const weight of policy.steps) {
    await splitter.setCanaryWeight(weight);
    if (weight === 100) return "promoted";

    let inconclusive = 0;
    for (;;) {
      await sleep(policy.stepMinutes * 60_000);
      const [b, c] = await Promise.all([
        source.stats(versions.baseline, policy.stepMinutes),
        source.stats(versions.canary, policy.stepMinutes),
      ]);
      const verdict = judge(b, c, policy);
      console.info(`canary ${versions.canary} at ${weight}%: ${verdict}`, { baseline: b, canary: c });
      if (verdict === "pass") break;
      if (verdict === "fail" || ++inconclusive > policy.maxInconclusive) {
        await splitter.setCanaryWeight(0);
        return "rolled-back";
      }
    }
  }
  return "promoted";
}

// Usage from a deployment pipeline
declare const meshSplitter: TrafficSplitter;
declare const prometheus: MetricsSource;

const result = await runCanary(meshSplitter, prometheus, { baseline: "4.18.2", canary: "4.19.0" }, {
  steps: [1, 5, 25, 50, 100],
  stepMinutes: 10,
  minRequestsPerStep: 2_000,
  maxErrorRateDelta: 0.002,
  maxLatencyRatio: 1.2,
  maxApprovalRateDrop: 0.005,
  maxInconclusive: 2,
});
if (result === "rolled-back") process.exitCode = 1;
```

العتبات هنا فروق ثابتة بسيطة، وهذه بداية معقولة. وتستخدم أنظمة الكناري الناضجة مثل Kayenta لدى Netflix وGoogle اختبارات إحصائية (مثلًا [اختبار مان ويتني U](https://en.wikipedia.org/wiki/Mann%E2%80%93Whitney_U_test)) عبر مقاييس كثيرة وتجمع النتائج في درجة. ولاحظ فحص `approvalRate`: قد يكون الإصدار سليمًا تقنيًا، بلا أخطاء وبكمون طبيعي، بينما يرفض بهدوء مدفوعات صالحة. ضمّن مقياس عمل واحدًا على الأقل.

## متى تستخدمه

- تشغّل خدمة بحركة كافية لتنتج شريحة من 1 إلى 5 بالمئة مقاييس ذات معنى خلال دقائق.
- تتدرج كلفة العيب مع عدد المستخدمين الذين يصلهم، وتريد تحديد ذلك العدد.
- تستطيع تشغيل إصدارين جنبًا إلى جنب مقابل البيانات نفسها، بمخططات وصيغ رسائل متوافقة.
- لديك مقاييس لكل إصدار وتستطيع أتمتة المقارنة، أو على الأقل قراءتها بموثوقية.
- لا يستطيع الاختبار قبل الإنتاج إعادة إنتاج المزيج الحقيقي من العملاء، والبيانات، والاعتماديات.

## متى لا تستخدمه

- للخدمات منخفضة الحركة، حيث تنتج الشريحة الصغيرة طلبات أقل من أن تميّز تراجعًا عن الضجيج. استخدم [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/) باختبارات دخان جيدة، أو [الإطلاق المظلم](../الإطلاق-المظلم/) بحمل اصطناعي.
- حين لا يستطيع إصداران التعايش بأمان، مثلًا تغيير غير متوافق لقاعدة بيانات مشتركة أو بروتوكول سلكي.
- للتغييرات التي لا يمكن قياس آثارها لكل إصدار: مهمة ترحيل، أو تقرير دفعي، أو تغيير على جانب العميل لا تصل أخطاؤه أبدًا إلى مقاييسك.
- حين يكون السؤال عن سلوك المستخدمين أو نتائج العمل على مدى أيام. هذا سؤال [اختبار A/B](../اختبار-a-b/)، وعتبات الكناري ليست تجربة صالحة.
- حين تحتاج إصدار ميزة محددة لعملاء محددين. استخدم [مفتاح الميزة](../مفتاح-الميزة/) على الكود المنشور أصلًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصر ضرر الإصدار السيئ في حصة صغيرة من المستخدمين | يجري إصداران جنبًا إلى جنب، فيجب أن تكون البيانات والبروتوكولات متوافقة |
| يلتقط العيوب التي لا تكشفها إلا الحركة الحقيقية | العينات الصغيرة ضعيفة إحصائيًا؛ وتحتاج العتبات ضبطًا |
| التراجع تغيير وزن، لا إعادة نشر | تستغرق الإصدارات أطول: عشرات الدقائق إلى ساعات لكل طرح |
| يعطي قرار ترقية مبنيًا على الأدلة | يتطلب مقاييس لكل إصدار، وتوجيهًا، وأدوات تحليل |
| يعمل جيدًا مع الأتمتة والنشر المستمر | لا يزال المستخدمون في شريحة الكناري يختبرون العيب |

التوتر المحوري بين السرعة والثقة. تضيف كل خطوة وكل دقيقة مراقبة ثقة لكنها تؤخر الإصدار، وتنتج أصغر الخطوات أكثر البيانات ضجيجًا. احسمه بترك حجم الحركة يقرر: انتظر حدًا أدنى من الطلبات لكل خطوة بدلًا من وقت ثابت، وابدأ بوزن ضئيل فقط لمدة تكفي لالتقاط الانهيارات، وأنفق معظم المراقبة عند وزن متوسط حيث العينة كبيرة والكشف لا يزال محدودًا.

## ملاحظات التنفيذ

- **استخدم إسنادًا لاصقًا.** جزّئ معرّف مستخدم أو جلسة لتقرير عضوية الكناري حتى لا يتقلب مستخدم بين الإصدارات لكل طلب. والتوجيه العشوائي لكل طلب مقبول للواجهات البرمجية عديمة الحالة التي تستهلكها الآلات.
- **قارن مقابل خط أساس طازج.** انشر نسخة جديدة من الإصدار القديم إلى جانب الكناري وقارن هذين، حتى لا تُحتسب الذاكرات المؤقتة الباردة وتسخين JIT ضد الكناري.
- **راقب أكثر من الأخطاء.** مئينات الكمون، والتشبع، وحلقات الانهيار، ومقياس عمل واحد على الأقل. واربط العتبات بـ[هدف مستوى الخدمة](../هدف-مستوى-الخدمة/) حيث تستطيع.
- **أنفق ميزانية الأخطاء بوعي.** يستهلك الكناري الذي يفشل قليلًا من [ميزانية الأخطاء](../ميزانية-الأخطاء/)؛ وسياسة الكناري التي لا تفشل أبدًا متساهلة جدًا على الأرجح أو لا تراقب الإشارات الصحيحة.
- **ابدأ بالمستخدمين الداخليين.** توجّه منظمات كثيرة الموظفين إلى الكناري أولًا («أكل طعام الكلاب») قبل أي حركة خارجية.
- **انتبه للآثار الجانبية المشتركة.** يكتب الكناري بيانات حقيقية. ولا يُلغى نقل الحركة بعيدًا علة تفسد السجلات؛ اقرن الكناري بالنسخ الاحتياطية والكتابات عديمة التكرار.
- **اكنرن الإعدادات أيضًا.** تسبب تغييرات الإعدادات حصة كبيرة من الانقطاعات. ادفعها عبر الطرح المرحلي نفسه كالكود.

## استخدامات معروفة

- يخصص SRE Workbook لدى Google فصلًا لكنرنة الإصدارات، بما في ذلك مقارنة خط الأساس واختيار المقاييس.
- أنشأت Netflix وGoogle مشروع Kayenta، خدمة تحليل كناري آلي مفتوحة المصدر مدمجة مع Spinnaker.
- ينفذ Argo Rollouts وFlagger كناري متدرجًا بتحليل المقاييس على Kubernetes.
- يدعم Istio وشبكات خدمات أخرى التوجيه الموزون بين الإصدارات لنقل حركة الكناري.
- يقدّم AWS CodeDeploy إعدادات نشر كناري لدوال Lambda وخدمات Amazon ECS.

## أنماط ذات صلة

- [النشر الأزرق والأخضر](../النشر-الأزرق-والأخضر/): تبديل دفعة واحدة بتراجع فوري؛ وكثيرًا ما تجري مرحلة كناري على البيئة الخضراء أولًا.
- [النشر المتدحرج](../النشر-المتدحرج/): تدريجي بعدد النسخ لا بحصة حركة مقيسة.
- [اختبار A/B](../اختبار-a-b/): يقسم الحركة لمقارنة سلوك المستخدمين بصرامة إحصائية، لا للحكم على الصحة التشغيلية.
- [عكس حركة المرور](../عكس-حركة-المرور/): ينسخ الحركة إلى الإصدار الجديد دون كشف المستخدمين إطلاقًا؛ خطوة طبيعية قبل الكناري.
- [مفتاح الميزة](../مفتاح-الميزة/): يكنرن ميزة بدلًا من ثنائي، بتمكينها لنسبة من المستخدمين.
- [هدف مستوى الخدمة](../هدف-مستوى-الخدمة/): يوفر العتبات التي يحكم الكناري مقابلها.
- [ميزانية الأخطاء](../ميزانية-الأخطاء/): يحدد مقدار المخاطر التي يجوز لعملية الإصدار استهلاكها.
- [شبكة الخدمات](../شبكة-الخدمات/): يوفر توجيهًا موزونًا دقيقًا وقياسًا عن بعد لكل إصدار.

## المراجع وقراءات إضافية

- Danilo Sato، «CanaryRelease»، martinfowler.com، 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Alec Warner وŠtěpán Davidovič، «Canarying Releases»، الفصل 16 من *The Site Reliability Workbook*، تحرير Betsy Beyer وNiall Richard Murphy وDavid K. Rensin وKent Kawahara وStephen Thorne، O'Reilly، 2018. <https://sre.google/workbook/canarying-releases/>
- Jez Humble وDavid Farley، *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*، Addison-Wesley، 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Clare Liguori، «Automating safe, hands-off deployments»، Amazon Builders' Library. <https://aws.amazon.com/builders-library/automating-safe-hands-off-deployments/>
- Kayenta، تحليل الكناري الآلي، مستودع المصدر. <https://github.com/spinnaker/kayenta>
- توثيق Argo Rollouts. <https://argo-rollouts.readthedocs.io/en/stable/>
- توثيق Flagger. <https://docs.flagger.app/>
- توثيق Istio، «Traffic Shifting». <https://istio.io/latest/docs/tasks/traffic-management/traffic-shifting/>
- Microsoft، «Recommendations for safe deployment practices»، Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/operational-excellence/safe-deployments>
