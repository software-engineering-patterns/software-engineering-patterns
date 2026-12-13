---
title: معمارية لامدا
slug: معمارية-لامدا
category: data
kind: pattern
summary: عالج مجموعة بيانات رئيسية غير قابلة للتغيير مرتين، بطبقة دفعات بطيئة دقيقة وطبقة سرعة سريعة تقريبية، وادمج عروضهما وقت الاستعلام.
aliases:
  - معمارية لامدا
  - لامدا
  - Lambda Architecture
  - Lambda
tags:
  - big-data
  - stream-processing
  - batch-processing
  - analytics
related:
  - معمارية-كابا
  - معالجة-التدفقات
  - الخريطة-والاختزال
  - مصادر-الأحداث
  - العرض-المجسّد
  - بحيرة-البيانات
  - مستودع-بحيرة-البيانات
  - فصل-مسؤولية-الأوامر-والاستعلامات
---
# معمارية لامدا

## ملخص

تحسب معمارية لامدا، التي وصفها Nathan Marz، النتائج على البيانات الضخمة بمسارين متوازيين. تعيد طبقة الدفعات دوريًا حساب عروض كاملة دقيقة من سجل غير قابل للتغيير لكل البيانات المستلمة على الإطلاق. وتعالج طبقة السرعة البيانات الحديثة فقط، تزايديًا وبكمون منخفض، لتغطي الساعات التي لم تصل إليها طبقة الدفعات بعد. وتجيب طبقة التقديم عن الاستعلامات بدمج عرض الدفعات مع العرض الآني.

## أسماء أخرى

لامدا (Lambda). والاسم لا علاقة له بـAWS Lambda أو بتعابير لامدا في لغات البرمجة، مع أن النمط يتكئ فعلًا على فكرة وظيفية: كل عرض دالة نقية لكل البيانات.

## الغرض

تقديم أجوبة منخفضة الكمون على مجموعات بيانات كبيرة جدًا متنامية باستمرار مع إبقاء النظام متينًا أمام الأخطاء البشرية والبرمجية، بجعل النتيجة المرجعية إعادة حساب نقية من بيانات خام غير قابلة للتغيير وحصر المعالجة السريعة التزايدية المعرضة للأخطاء في نافذة صغيرة قابلة للتخلص منها.

## المشكلة

يجب أن تُظهر منصة إعلانات لكل معلن كم ظهورًا ونقرة تلقتها حملاته، حسب الساعة، على آخر 90 يومًا. والحركة نحو مليون حدث في الثانية. ويتوقع المعلنون أن تتحدث أرقام اليوم خلال ثوانٍ، ويُفوترون من الأرقام نفسها، فيجب أن تكون الإجماليات صحيحة.

استخدم التصميم الأول معالج تدفقات تزايديًا يحدّث العدادات في قاعدة بيانات لكل حدث. كان سريعًا، وأخطأ بالضبط بالطرق التي تخطئ بها الأنظمة التزايدية. عدّ نشر فيه علة النقرات مرتين لساعتين؛ ولم يمكن إصلاح العدادات التالفة لأن الأحداث الخام لم تُحفظ. وسبّب انقسام في الشبكة إعادات محاولة طُبقت مرتين. وتطلب كل تغيير في المخطط ترحيلًا حذرًا في المكان لمليارات العدادات القابلة للتغيير.

وتصميم دفعي خالص، يعيد حساب كل شيء من السجلات الخام كل بضع ساعات بـ[الخريطة والاختزال](../الخريطة-والاختزال/)، سيكون صحيحًا وقابلًا للإصلاح لكن متأخرًا بساعات، وهو ما لا يقبله المنتج.

## السياق والقوى المؤثرة

- **الكمون مقابل الصحة.** يريد المستخدمون أرقامًا طازجة؛ وتريد الفوترة أرقامًا دقيقة.
- **تحمّل الأخطاء البشرية.** ستُشحن العلل. وإن كانت النسخة الوحيدة من الحقيقة حالة قابلة للتغيير أتلفتها علة، فالاستعادة مستحيلة.
- **الحجم.** يستبعد حجم البيانات إعادة حساب كل شيء في كل استعلام.
- **أدوات ذلك الزمن.** حين وُصف النمط (نحو 2011)، وفّرت معالجات التدفقات مثل [Apache Storm](https://en.wikipedia.org/wiki/Apache_Storm) تسليمًا مرة على الأقل ودعمًا ضئيلًا لحالة المرة الواحدة بالضبط أو إعادة المعالجة، بينما كانت مهام دفعات [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) موثوقة لكن بطيئة.
- **الكلفة التشغيلية.** يجب بناء كل مسار معالجة إضافي، ونشره، ومراقبته، وإبقاؤه متسقًا مع الآخرين.

## الحل

قسّم النظام إلى ثلاث طبقات حول مجموعة بيانات رئيسية غير قابلة للتغيير.

- **طبقة الدفعات.** تخزّن مجموعة البيانات الرئيسية: كل حدث خام، للإلحاق فقط، لا يُحدّث أبدًا. وتشغّل دوريًا مهام [معالجة دفعية](https://en.wikipedia.org/wiki/Batch_processing) تعيد حساب عروض الدفعات من الصفر، دوالَّ نقية لكل البيانات. ولأن إعادة الحساب تبدأ من البيانات الخام كل مرة، تُصلح العلة بتصحيح الكود وإعادة التشغيل.
- **طبقة التقديم.** تفهرس عروض الدفعات وتقدّمها للقراءات العشوائية. تُحمَّل جماعيًا من طبقة الدفعات وتُبدَّل ذريًا حين يجهز عرض دفعات جديد، فلا تحتاج كتابات عشوائية.
- **طبقة السرعة.** تستهلك تدفق الأحداث نفسه بـ[معالجة التدفقات](../معالجة-التدفقات/) وتصون عروضًا آنية تغطي فقط البيانات الأحدث من آخر تشغيل دفعات مكتمل. وعروضها تزايدية وقد تكون تقريبية. وحين يلحق تشغيل دفعات، تُتخلص من حالة طبقة السرعة المقابلة، فيكون أي خطأ فيها قصير العمر.

يدمج الاستعلام الاثنين: النتيجة = دمج(عرض الدفعات، العرض الآني). والمعادلة الأساسية من كتاب Marz وWarren هي استعلام = دالة(كل البيانات)، وطبقتا الدفعات والسرعة طريقتان لحساب تلك الدالة على نطاقات زمنية مختلفة.

## البنية

```mermaid
flowchart LR
    E[Event stream] --> M[(Master dataset: immutable, append-only)]
    E --> SL[Speed layer: incremental stream processing]
    M --> BL[Batch layer: recompute views from all data]
    BL --> SV[(Serving layer: batch views)]
    SL --> RT[(Real-time views)]
    Q[Query] --> SV
    Q --> RT
    SV --> MG{Merge}
    RT --> MG
    MG --> A[Answer]
```

يذهب كل حدث إلى مكانين: يُلحق بمجموعة البيانات الرئيسية وتعالجه طبقة السرعة. تعمل طبقة الدفعات وفق جدول؛ ينتج كل تشغيل عروضًا كاملة حتى طابع زمني أفقي. وتغطي طبقة السرعة كل ما بعد ذلك الأفق. ووقت الاستعلام، تُرجع طبقة التقديم نتائج الدفعات حتى الأفق وتضيف النتائج الآنية بعده. وحين ينتهي تشغيل الدفعات التالي، يتقدم الأفق وتُسقط طبقة السرعة الحالة التي لم تعد تحتاجها.

## مثال

تُظهر TypeScript أدناه منطق جانب الاستعلام الذي يجعل لامدا تعمل، لعدّ نقرات الحملة لكل ساعة: عرض دفعات بأفق، وطبقة سرعة لا تعدّ إلا الأحداث بعد الأفق وتنهي صلاحية الحالة حين يتحرك الأفق، واستعلامًا يدمجهما. وسيعمل حساب الدفعات نفسه مهمة Spark أو MapReduce على مجموعة البيانات الرئيسية؛ وهنا هو دالة نقية حتى يكون دوره واضحًا.

```typescript
interface ClickEvent {
  eventId: string;
  campaignId: string;
  occurredAt: number; // epoch milliseconds
}

type HourKey = `${string}@${number}`; // campaignId@hourStartMs

const HOUR = 3_600_000;
const hourOf = (ms: number): number => Math.floor(ms / HOUR) * HOUR;
const keyOf = (campaignId: string, hourStart: number): HourKey => `${campaignId}@${hourStart}`;

interface BatchView {
  horizon: number; // complete for every event with occurredAt < horizon
  counts: ReadonlyMap<HourKey, number>;
}

/** Batch layer: a pure function of the whole master dataset. Rerun to fix bugs. */
function computeBatchView(masterDataset: Iterable<ClickEvent>, horizon: number): BatchView {
  const seen = new Set<string>();
  const counts = new Map<HourKey, number>();
  for (const e of masterDataset) {
    if (e.occurredAt >= horizon || seen.has(e.eventId)) continue; // exact dedupe
    seen.add(e.eventId);
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { horizon, counts };
}

/** Speed layer: incremental, recent data only, disposable. */
class SpeedLayer {
  private counts = new Map<HourKey, number>();
  private horizon = 0;

  onEvent(e: ClickEvent): void {
    if (e.occurredAt < this.horizon) return; // batch layer already owns this range
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1); // at-least-once: may overcount briefly
  }

  /** Called when a new batch view is published; drops state the batch now covers. */
  advanceHorizon(horizon: number): void {
    this.horizon = horizon;
    for (const k of this.counts.keys()) {
      const hourStart = Number(k.slice(k.lastIndexOf("@") + 1));
      if (hourStart + HOUR <= horizon) this.counts.delete(k);
    }
  }

  countFor(campaignId: string, hourStart: number): number {
    return this.counts.get(keyOf(campaignId, hourStart)) ?? 0;
  }
}

class ServingLayer {
  private view: BatchView = { horizon: 0, counts: new Map() };

  constructor(private readonly speed: SpeedLayer) {}

  publish(view: BatchView): void {
    this.view = view; // atomic swap of the whole batch view
    this.speed.advanceHorizon(view.horizon);
  }

  /** Merge: batch is authoritative before the horizon, speed covers the rest. */
  clicks(campaignId: string, fromHour: number, toHour: number): Map<number, number> {
    const result = new Map<number, number>();
    for (let h = hourOf(fromHour); h <= hourOf(toHour); h += HOUR) {
      const fromBatch = this.view.counts.get(keyOf(campaignId, h)) ?? 0;
      const fromSpeed = h + HOUR > this.view.horizon ? this.speed.countFor(campaignId, h) : 0;
      result.set(h, fromBatch + fromSpeed);
    }
    return result;
  }
}

// Usage
const master: ClickEvent[] = [];
const speed = new SpeedLayer();
const serving = new ServingLayer(speed);

function ingest(e: ClickEvent): void {
  master.push(e);     // in production: append to the data lake
  speed.onEvent(e);   // in production: a stream processor consuming the same topic
}

function nightlyBatch(now: number): void {
  const horizon = hourOf(now); // only whole hours, so each hour has one owner
  serving.publish(computeBatchView(master, horizon));
}

const t0 = Date.UTC(2026, 11, 10, 9);
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 });
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 }); // duplicate delivery
ingest({ eventId: "e2", campaignId: "winter-sale", occurredAt: t0 + HOUR + 5_000 });

console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // speed layer: 2 then 1 (overcounted)
nightlyBatch(t0 + HOUR + 10_000);
console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // batch fixed the first hour: 1 then 1
```

يُظهر التسليم المكرر وعد النمط مصغرًا. تعدّ طبقة السرعة الساعة الأولى زيادةً لأنها لا تتحمل إزالة تكرار دقيقة عبر كل التاريخ. وحين يتجاوز تشغيل الدفعات تلك الساعة، يحل العدد الدقيق لعرض الدفعات محله، وتُسقط طبقة السرعة حالتها التي صارت زائدة. وعاش الخطأ فقط حتى الدفعة التالية.

## متى تستخدمه

- حين تحتاج نتائج منخفضة الكمون ونتائج دقيقة قابلة لإعادة الإنتاج كلتيهما على مجموعة البيانات الكبيرة نفسها، ولا تستطيع حزمة التدفق لديك توفير حالة مرة واحدة بالضبط قابلة لإعادة المعالجة وحدها.
- حين تكون إعادة حساب الدفعات من البيانات الخام دفاعك الرئيسي ضد العلل، وتريد أرقامًا طازجة بين التشغيلات.
- حين يوجد منطق الدفعات أصلًا (مثلًا في خط Spark أو SQL ناضج) وتضيف عرضًا آنيًا لأحدث الساعات.
- حين تكون الأرقام الآنية التقريبية مقبولة ما دامت تُصحح لاحقًا، مثلًا لوحات تُظهر قيمًا «مؤقتة» لليوم.

## متى لا تستخدمه

- حين يدعم معالج التدفقات لديك حالة مرة واحدة بالضبط، ونوافذ زمن الحدث، وإعادة التشغيل من سجل محفوظ. فمسار تدفق واحد، [معمارية كابا](../معمارية-كابا/)، يعطي الصحة نفسها بقاعدة كود واحدة.
- حين يكون كمون الدفعات مقبولًا. إن كانت النتائج التي عمرها بضع ساعات مقبولة، فشغّل طبقة الدفعات فقط.
- حين لا يستطيع الفريق صيانة تنفيذين لمنطق العمل نفسه وإبقاءهما متسقين. فالتباعد بين كود الدفعات وكود السرعة أشيع إخفاق في لامدا.
- حين تكون منصتك [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/) تقبل جداوله كتابات التدفق وتخدم قراءات الدفعات؛ فخط واحد بمعالجة تزايدية يغطي عادةً الحاجتين.
- حين تكون أحجام البيانات متواضعة بما يكفي لأن تجيب قاعدة بيانات واحدة بـ[العرض المجسّد](../العرض-المجسّد/) عن الاستعلامات بسرعة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تجعل مجموعة البيانات الرئيسية غير القابلة للتغيير الأخطاء قابلة للاستعادة بإعادة الحساب | المنطق نفسه منفذ مرتين، في إطارين، يتباعدان |
| نتائج منخفضة الكمون من طبقة السرعة | يضيف منطق الدمج وقت الاستعلام تعقيدًا وعللًا دقيقة عند الحدود |
| أخطاء طبقة السرعة مؤقتة؛ تكتب الدفعات فوقها | نظامان للنشر، والمراقبة، والتوسيع، والدفع |
| عروض الدفعات بسيطة التقديم (تحميل جماعي، بلا كتابات عشوائية) | قد تتغير الأرقام الآنية بشكل مرئي حين تحل نتائج الدفعات محلها |
| تعمل مع أدوات تدفق تفتقر لضمانات المرة الواحدة بالضبط | أزالت معالجات التدفقات الأحدث كثيرًا من دافعها الأصلي |

التوتر المحوري بين الصحة عبر إعادة الحساب وكلفة أداء العمل مرتين. تقبل لامدا تنفيذًا مزدوجًا لتحصل على الحداثة ومسار موثوق إلى أجوبة صحيحة كليهما. وجادل نقد Jay Kreps عام 2014، الذي قدّم معمارية كابا، بأن مسار الدفعات موجود فقط لأن معالجات التدفقات كانت ضعيفة، وأن معالج تدفقات قادرًا على إعادة تشغيل سجل محفوظ يستطيع أداء المهمتين. ومنذ ذلك الحين، جعلت محركات مثل [Apache Flink](https://en.wikipedia.org/wiki/Apache_Flink) وSpark Structured Streaming تلك الحجة أقوى. وتبقى لامدا معقولة حين تملك أصلًا خط دفعات موثوقًا ولا تحتاج إلا طبقة سرعة رقيقة قابلة للتخلص منها فوقه.

## ملاحظات التنفيذ

- **شارك منطق العمل.** اكتب التحويلات الجوهرية مرة وشغّلها في الطبقتين، مثلًا بإطار يدعم الدفعات والتدفق من الكود نفسه (Apache Beam، وSpark)، أو بتوليد الاثنين من تعريف تصريحي.
- **عرّف الأفق بدقة.** يجب أن تذكر عروض الدفعات بالضبط أي الأحداث تتضمن. وحاذِ الآفاق مع نوافذ كاملة، كما يفعل المثال بالساعات، حتى لا تنقسم نافذة بين الطبقتين.
- **اختر زمن الحدث على زمن المعالجة.** يجب أن تنزل الأحداث المتأخرة في النافذة الصحيحة؛ تعالجها طبقة الدفعات طبيعيًا، وتحتاج طبقة السرعة سياسة لها.
- **اجعل مجموعة البيانات الرئيسية غير قابلة للتغيير وكاملة.** خزّن الأحداث الخام، لا المجاميع أبدًا. والمنطقة الخام في [بحيرة البيانات](../بحيرة-البيانات/) أو سجل طويل الاحتفاظ الموطن المعتاد.
- **بدّل عروض الدفعات ذريًا.** انشر إصدارًا جديدًا وحوّل القراء إليه؛ ولا تحدّث عرض تقديم في مكانه أبدًا.
- **سوِّ باستمرار.** قارن نتائج طبقة السرعة بنتائج الدفعات بمجرد أن تلحق الدفعات، ونبّه عند الانجراف. فذلك يقيس كم يرى المستخدمون أرقامهم تتغير.

## استخدامات معروفة

- طوّر Nathan Marz الأفكار أثناء بناء التحليلات في BackType وTwitter، حيث أنشأ أيضًا Apache Storm، ووصفها في تدوينة عام 2011 وفي كتاب *Big Data* مع James Warren.
- قرنت منصات تحليلات كثيرة من حقبة Hadoop مهام دفعات Hadoop أو Spark بطبقات سرعة من Storm أو Samza أو Spark Streaming؛ ويصف Azure Architecture Center من Microsoft معماريتي لامدا وكابا تصاميمَ مرجعية للبيانات الضخمة.
- تتبع أنظمة مثل Apache Druid، التي تجمع مقاطع تاريخية مبنية دفعيًا مع استيعاب آني للبيانات الحديثة، الدمج نفسه بين الدفعات والزمن الحقيقي وقت الاستعلام.

## أنماط ذات صلة

- [معمارية كابا](../معمارية-كابا/): تزيل طبقة الدفعات وتعيد المعالجة بإعادة تشغيل السجل عبر معالج التدفقات.
- [معالجة التدفقات](../معالجة-التدفقات/): التقنية التي تستخدمها طبقة السرعة.
- [الخريطة والاختزال](../الخريطة-والاختزال/): المحرك الكلاسيكي لطبقة الدفعات.
- [مصادر الأحداث](../مصادر-الأحداث/): الفكرة نفسها على مستوى التطبيق: سجل أحداث غير قابل للتغيير مصدرًا للحقيقة، تُشتق منه العروض.
- [العرض المجسّد](../العرض-المجسّد/): عروض الدفعات والعروض الآنية عروض مجسّدة على مجموعة البيانات الرئيسية.
- [بحيرة البيانات](../بحيرة-البيانات/): المخزن المعتاد لمجموعة البيانات الرئيسية.
- [مستودع بحيرة البيانات](../مستودع-بحيرة-البيانات/): منصة تتيح لجدول واحد خدمة التدفق والدفعات، مقللةً الحاجة إلى مسارين.
- [فصل مسؤولية الأوامر والاستعلامات](../فصل-مسؤولية-الأوامر-والاستعلامات/): يفصل أيضًا نموذج الكتابة (حقائق غير قابلة للتغيير) عن نماذج قراءة محسوبة مسبقًا.

## المراجع وقراءات إضافية

- Nathan Marz وJames Warren، *Big Data: Principles and best practices of scalable realtime data systems*، Manning، 2015. <https://www.manning.com/books/big-data>
- Nathan Marz، «How to beat the CAP theorem»، 2011. <http://nathanmarz.com/blog/how-to-beat-the-cap-theorem.html>
- Jay Kreps، «Questioning the Lambda Architecture»، O'Reilly Radar، 2014. <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Microsoft، «Big data architectures»، Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly، 2017. يناقش الفصل 11 معمارية لامدا وتوحيد المعالجة الدفعية ومعالجة التدفقات. <https://dataintensive.net/>
- Tyler Akidau وSlava Chernyak وReuven Lax، *Streaming Systems*، O'Reilly، 2018.
- ويكيبيديا، «Lambda architecture». <https://en.wikipedia.org/wiki/Lambda_architecture>
