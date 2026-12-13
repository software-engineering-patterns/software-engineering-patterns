---
title: الخريطة والاختزال
slug: الخريطة-والاختزال
category: data
kind: pattern
summary: عالج مجموعة بيانات ضخمة بالتوازي بتعيين كل سجل إلى أزواج مفتاح وقيمة، وتجميع الأزواج حسب المفتاح عبر الأجهزة، واختزال كل مجموعة إلى نتيجة.
aliases:
  - الخريطة والاختزال
  - MapReduce
  - Map-Reduce
  - Map and Reduce
tags:
  - batch
  - distributed-systems
  - parallelism
  - big-data
related:
  - التفرع-والضم
  - التوزيع-والتجميع
  - معالجة-التدفقات
  - الأنابيب-والمرشحات
  - الأقسام-الثابتة
  - الاستخراج-والتحويل-والتحميل
  - بحيرة-البيانات
  - المنسّق-والعمّال
---
# الخريطة والاختزال

## ملخص

الخريطة والاختزال (MapReduce) نموذج برمجة للمعالجة الدفعية على بيانات أكبر من أن يتسع لها جهاز واحد. تكتب دالتين: `map`، التي تحوّل كل سجل مدخل إلى صفر أو أكثر من أزواج المفتاح والقيمة، و`reduce`، التي تتلقى كل القيم لمفتاح واحد وتنتج مخرجًا. ويشغّل إطار عمل مخطِّطات كثيرة بالتوازي، ويخلط مخرجاتها حتى تصل كل قيمة لمفتاح معين إلى المختزِل نفسه، ويعالج عنك التقسيم، والجدولة، وأعطال الأجهزة.

## أسماء أخرى

Map-Reduce، والخريطة والاختزال (map and reduce). والاسم مستعار من عمليتي [map](https://en.wikipedia.org/wiki/Map_(higher-order_function)) و[fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) في البرمجة الوظيفية. ويسمّي «MapReduce» أيضًا نظام Google الأصلي وتنفيذ Hadoop؛ وهذه الصفحة عن النمط.

## الغرض

السماح للمطورين العاديين بالتعبير عن حسابات متوازية واسعة النطاق دالتين بسيطتين بلا آثار جانبية، بينما يتولى الإطار التوزيع، ونقل البيانات، وتحمّل الأعطال.

## المشكلة

يحفظ بائع تجزئة إلكتروني سنتين من سجلات وصول خادم الويب في نظام ملفات موزع: نحو 40 تيرابايت في آلاف الملفات المضغوطة. ويطرح فريق التسويق سؤالًا بسيطًا: لكل منتج، كم زائرًا متميزًا شاهد صفحته كل يوم، وكم من أولئك الزوار أضافه إلى سلته؟

على جهاز واحد، يحتاج سكربت يقرأ 40 تيرابايت تسلسليًا ببضع مئات من الميجابايتات في الثانية أيامًا، قبل أي عدّ. وحمل مجموعات الزوار لكل منتج ولكل يوم في الذاكرة مستحيل. فيكتب الفريق برنامجًا موزعًا: قسّم الملفات بين 200 جهاز، ودع كلًّا منها يعدّ محليًا، ثم اجمع. وفي غضون أسبوع يتعاملون مع تقسيمات غير متساوية، وجهاز يموت في المنتصف ويفقد أعداده الجزئية، وخطوة جمع هي نفسها أكبر من جهاز واحد، وإدراك أن السؤال التالي (أعلى المُحيلين لكل فئة) يحتاج كتابة التمديدات نفسها مجددًا.

منطق العدّ عشرون سطرًا. ومنطق التوزيع، والاستعادة، ونقل البيانات آلاف، وهو نفسه لكل سؤال.

## السياق والقوى المؤثرة

- **البيانات تتجاوز جهازًا واحدًا.** يجبرك وقت القراءة والذاكرة كلاهما على توزيع العمل.
- **تتعطل الأجهزة.** عند مئات العقد، العطل أثناء مهمة متعددة الساعات متوقع، لا استثنائي.
- **نقل البيانات مكلف.** عرض نطاق الشبكة أشحّ من عرض نطاق القرص المحلي، فينبغي أن تذهب الحوسبة إلى البيانات.
- **تتشارك معظم التحليلات شكلًا.** استخرج شيئًا لكل سجل، وجمّع حسب مفتاح، واجمع لكل مجموعة.
- **المطورون ليسوا خبراء أنظمة موزعة.** يجب أن يكون النموذج بسيطًا بما يكفي ليكتب مطورو التطبيقات مهامَّ صحيحة.
- **الإنتاجية تتفوق على الكمون.** النتائج في دقائق أو ساعات مقبولة لأسئلة الدفعات.

## الحل

نظّم الحساب دالتين نقيتين يوفرهما المستخدم، ودع إطارًا يشغّلهما.

- **Map**: `(inputKey, inputValue) -> list of (k2, v2)`. تُستدعى مرة لكل سجل مدخل، باستقلال، بالتوازي عبر تقسيمات المدخلات.
- **الخلط (Shuffle)**: يؤديه الإطار. يقسّم مخرجات map حسب المفتاح (عادةً `hash(k2) mod R` لعدد R من المختزِلات)، ويرتب كل قسم حسب المفتاح، وينقله عبر الشبكة إلى مختزِله.
- **Reduce**: `(k2, list of v2) -> list of output values`. تُستدعى مرة لكل مفتاح متميز مع كل قيمة صدرت لذلك المفتاح.

تحسّن دالتان اختياريتان الكفاءة:

- **المُجمِّع (Combiner)**: اختزال محلي لكل مخطِّط يجمّع مسبقًا قبل الخلط، صالح حين تكون عملية الاختزال [تجميعية](https://en.wikipedia.org/wiki/Associative_property) وتبديلية (المجاميع، والأعداد، والقيم القصوى).
- **المُقسِّم (Partitioner)**: يتجاوز التقسيم الافتراضي بالتجزئة، مثلًا لإرسال كل مفاتيح عميل واحد إلى مختزِل واحد، أو لموازنة فضاء مفاتيح منحرف.

يوفر الإطار الباقي. يقسّم منسّق (تسميه ورقة Google الرئيس) المدخلات، ويجدول مهام map على أجهزة تحمل البيانات أصلًا (محلية البيانات)، ويتتبع التقدم، ويعيد تنفيذ المهام من العمّال المتعطلين، ويبدأ مهام «احتياطية» مكررة للمتباطئين قرب نهاية المهمة. ولأن map وreduce حتميتان وبلا آثار جانبية، فإعادة تشغيل مهمة آمنة دائمًا، وهذا ما يجعل نموذج الاستعادة البسيط هذا يعمل.

## البنية

```mermaid
flowchart LR
    I1[Split 1] --> M1[Map + combine]
    I2[Split 2] --> M2[Map + combine]
    I3[Split 3] --> M3[Map + combine]
    M1 -->|partition 0| R1[Reduce 0]
    M1 -->|partition 1| R2[Reduce 1]
    M2 -->|partition 0| R1
    M2 -->|partition 1| R2
    M3 -->|partition 0| R1
    M3 -->|partition 1| R2
    R1 --> O1[(Output part 0)]
    R2 --> O2[(Output part 1)]
    C[Coordinator] -.schedules, retries.-> M1
    C -.-> R1
```

يذهب كل تقسيم مدخلات إلى مهمة map واحدة. وتكتب كل مهمة map مخرجها في R من الأقسام على القرص المحلي. وفي الخلط، يسحب كل مختزِل قسمه من كل مخطِّط، ويدمجها ويرتبها حسب المفتاح، ويستدعي `reduce` مرة لكل مفتاح. ويراقب المنسّق كل ذلك ويعيد جدولة أي مهمة يختفي عاملها. والمخرج ملف واحد لكل مختزِل.

## مثال

تنفذ TypeScript أدناه النموذج في عملية واحدة حتى تكون الأجزاء المتحركة مرئية: تعريف مهمة عام، ومشغّلًا يوازي مهام map، ومُجمِّعًا اختياريًا، وتقسيمًا بالتجزئة، وخلطًا. ثم تعرّف مهمة مشاهدات المنتجات من المشكلة. وعلى عنقود حقيقي سيكون المشغّل Hadoop أو Spark أو خدمة مُدارة، لكن كود المهمة سيبدو مشابهًا إلى حد كبير.

```typescript
interface MapReduceJob<In, K, V, Out> {
  map(record: In, emit: (key: K, value: V) => void): void;
  combine?(key: K, values: V[]): V;           // must be associative and commutative
  reduce(key: K, values: V[]): Out;
  keyToString(key: K): string;                // stable encoding for partitioning and grouping
}

function hashString(s: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function runMapReduce<In, K, V, Out>(
  job: MapReduceJob<In, K, V, Out>,
  splits: AsyncIterable<In>[],
  reducers: number,
): Promise<Map<string, Out>> {
  // Map phase: one task per split, run concurrently. Each task returns R partitions.
  const mapOutputs = await Promise.all(splits.map(async (split) => {
    const local = new Map<string, { key: K; values: V[] }>();
    for await (const record of split) {
      job.map(record, (key, value) => {
        const k = job.keyToString(key);
        const group = local.get(k) ?? { key, values: [] };
        group.values.push(value);
        local.set(k, group);
      });
    }
    const partitions: Map<string, { key: K; values: V[] }>[] = Array.from({ length: reducers }, () => new Map());
    for (const [k, group] of local) {
      const values = job.combine ? [job.combine(group.key, group.values)] : group.values;
      partitions[hashString(k) % reducers].set(k, { key: group.key, values });
    }
    return partitions;
  }));

  // Shuffle and reduce: reducer r pulls partition r from every map task.
  const results = new Map<string, Out>();
  for (let r = 0; r < reducers; r++) {
    const merged = new Map<string, { key: K; values: V[] }>();
    for (const partitions of mapOutputs) {
      for (const [k, group] of partitions[r]) {
        const target = merged.get(k) ?? { key: group.key, values: [] };
        target.values.push(...group.values);
        merged.set(k, target);
      }
    }
    for (const k of [...merged.keys()].sort()) {
      const { key, values } = merged.get(k)!;
      results.set(k, job.reduce(key, values));
    }
  }
  return results;
}

// The application job: distinct viewers and add-to-cart conversions per product per day.
interface AccessLogLine { timestamp: string; visitorId: string; path: string; method: string }
type ProductDay = { productId: string; day: string };
type Signal = { viewers: Set<string>; adders: Set<string> };

const productPage = /^\/products\/([A-Za-z0-9-]+)$/;
const addToCart = /^\/cart\/items\/([A-Za-z0-9-]+)$/;

export const productEngagementJob: MapReduceJob<AccessLogLine, ProductDay, Signal, { viewers: number; adders: number; conversion: number }> = {
  map(line, emit) {
    const day = line.timestamp.slice(0, 10);
    const view = line.method === "GET" ? productPage.exec(line.path) : null;
    if (view) emit({ productId: view[1], day }, { viewers: new Set([line.visitorId]), adders: new Set() });
    const add = line.method === "POST" ? addToCart.exec(line.path) : null;
    if (add) emit({ productId: add[1], day }, { viewers: new Set(), adders: new Set([line.visitorId]) });
  },
  combine(_key, values) {
    // Set union is associative and commutative, so local pre-aggregation is safe.
    return values.reduce((acc, v) => ({
      viewers: new Set([...acc.viewers, ...v.viewers]),
      adders: new Set([...acc.adders, ...v.adders]),
    }));
  },
  reduce(key, values) {
    const all = productEngagementJob.combine!(key, values);
    const viewers = all.viewers.size;
    const adders = [...all.adders].filter((v) => all.viewers.has(v)).length;
    return { viewers, adders, conversion: viewers === 0 ? 0 : adders / viewers };
  },
  keyToString: (k) => `${k.productId}|${k.day}`,
};

// Usage
declare function readLogSplit(path: string): AsyncIterable<AccessLogLine>;
const splits = ["logs/2026-12-01/part-000.gz", "logs/2026-12-01/part-001.gz"].map(readLogSplit);
const report = await runMapReduce(productEngagementJob, splits, 8);
console.log(report.get("sofa-oslo-3|2026-12-01"));
```

لاحظ ما يكتبه مؤلف المهمة: ثلاث دوال صغيرة بلا معرفة بالأجهزة، أو الشبكات، أو الأعطال. والمُجمِّع آمن لأن اتحاد المجموعات لا يهتم بالتجميع أو الترتيب. ولاحظ أيضًا ضعفًا كلاسيكيًا: شحن مجموعات الزوار مكلف للمنتجات الشائعة. وفي الإنتاج ستُصدر `(productId, day, visitorId)` مفتاحًا في مهمة أولى لإزالة التكرار، ثم تعدّ في مهمة ثانية، أو تستخدم عدّادًا تقريبيًا للقيم المتميزة مثل HyperLogLog.

## متى تستخدمه

- حين تحتاج معالجة مجموعات بيانات أكبر من جهاز واحد، دفعيًا، بنتائج في دقائق أو ساعات.
- حين يناسب الحساب شكل «حوّل كل سجل، وجمّع حسب المفتاح، واجمع كل مجموعة»، مثل العدّ، والفهرسة، والربط، أو بناء الفهارس المعكوسة.
- حين يكون العمل [متوازيًا بشكل محرج](https://en.wikipedia.org/wiki/Embarrassingly_parallel) لكل سجل، ويمكن أن يجري التجميع لكل مفتاح باستقلال.
- حين تعمل على أجهزة سلعية تكون الأعطال فيها روتينية ويجب معالجتها تلقائيًا.
- حين تريد نموذجًا بسيطًا مقيدًا يستطيع مطورون كثيرون استخدامه بشكل صحيح.

## متى لا تستخدمه

- حين تحتاج نتائج منخفضة الكمون أو مستمرة؛ استخدم [معالجة التدفقات](../معالجة-التدفقات/).
- حين تكون الخوارزمية تكرارية (خوارزميات الرسوم البيانية، وتدريب تعلم الآلة) وستسلسل عشرات المهام التي يكتب كلٌّ منها إلى القرص؛ فمحركات تدفق البيانات مثل Apache Spark تحفظ البيانات الوسيطة في الذاكرة وتناسب أفضل بكثير.
- حين تتسع البيانات براحة على جهاز واحد. فعملية واحدة، أو قاعدة بيانات عمودية، ستكون أسرع وأبسط بكثير.
- حين تستطيع التعبير عن الاستعلام بـSQL مقابل محرك مستودع أو مستودع بحيرة يوازيه لك أصلًا.
- حين يحتاج العمل تنسيقًا دقيقًا أو حالة مشتركة قابلة للتغيير بين المهام؛ ففكّر في [التفرع والضم](../التفرع-والضم/) داخل جهاز واحد أو تصميم موزع مختلف.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتوسع إلى آلاف الأجهزة بنموذج برمجة بسيط جدًا | كمون عالٍ: كل مهمة دفعة كاملة بكتابات قرص بين المراحل |
| تحمّل أعطال تلقائي بإعادة تشغيل مهام حتمية | تصبح الخوارزميات التكرارية ومتعددة المراحل سلاسل طويلة من المهام |
| ينقل الحوسبة إلى البيانات، موفرًا عرض نطاق الشبكة | الخلط مكلف وحساس لانحراف المفاتيح |
| تجعل الدوال النقية المهام سهلة الاختبار والتفكير | مقيِّد: تحتاج حسابات كثيرة التواءات محرجة لتناسبه |
| يعمل على عتاد سلعي وتخزين رخيص | حلت محله عمليًا إلى حد كبير محركات تدفق البيانات وSQL الأعلى مستوى |

التوتر المحوري بين البساطة والتعبيرية. نجح نموذج الخريطة والاختزال لأنه مقيد لدرجة أن إطارًا يستطيع موازاة أي شيء مكتوب فيه واستعادته. والقيد نفسه يجعل الخطوط متعددة الخطوات خرقاء وبطيئة، لأن كل خطوة تجسّد مخرجها. ولهذا يستخدم معظم العمل الجديد محركات تدفق البيانات (Spark، وFlink، وApache Beam) أو محركات SQL تترجم الاستعلامات إلى رسوم بيانية من مراحل شبيهة بـmap وreduce. ويعيش النمط داخل تلك الأنظمة حتى حين لا يكتب أحد دالة `reduce` يدويًا.

## ملاحظات التنفيذ

- **أبقِ map وreduce حتميتين.** لا أرقام عشوائية، أو ساعات، أو استدعاءات خارجية تتغير نتائجها، وإلا ستنتج المهام المعاد تنفيذها مخرجًا مختلفًا.
- **استخدم المُجمِّعات للمجاميع التجميعية.** كثيرًا ما تقلّص حجم الخلط بمراتب عشرية.
- **انتبه للانحراف.** يرسل مفتاح واحد ساخن جدًا (زائر روبوت، أو معرّف منتج فارغ) معظم البيانات إلى مختزِل واحد ويوقف المهمة. رشّح، أو أضف ملحًا للمفتاح، أو استخدم مقسِّمًا مخصصًا.
- **اكتب المخرج ذريًا.** تكتب المختزِلات إلى ملفات مؤقتة وتعيد تسميتها عند النجاح، فلا تترك مهمة معادة المحاولة مخرجًا جزئيًا أبدًا.
- **سلسل المهام عن قصد.** تصبح الخطوط المعقدة تسلسلات من المهام؛ وينبغي أن يتتبع منسّق اعتمادياتها، كما في [الأنابيب والمرشحات](../الأنابيب-والمرشحات/).
- **اختبر محليًا.** لأن النموذج نقي، يكون مشغّل في الذاكرة مثل الذي أعلاه أداة اختبار ممتازة لمنطق المهام.

## استخدامات معروفة

- نظام MapReduce الأصلي من Google، الذي وصفه Jeffrey Dean وSanjay Ghemawat عام 2004، والذي استخدمته Google لبناء فهرس بحث الويب لديها بين مهام كثيرة أخرى.
- Apache Hadoop MapReduce، التنفيذ مفتوح المصدر الذي عرّف، مع HDFS، منظومة البيانات الضخمة المبكرة.
- تعمّم Apache Spark وApache Flink وApache Beam النموذج إلى رسوم بيانية من المشغّلات تتضمن `map` و`flatMap` و`groupByKey` و`reduceByKey`.
- تستخدم Apache CouchDB دوال map وreduce لتعريف عروضها.
- قدّمت MongoDB أمر `mapReduce`، أُهمل لاحقًا لصالح خط التجميع لديها.

## أنماط ذات صلة

- [التفرع والضم](../التفرع-والضم/): يقسّم العمل تعاوديًا عبر الخيوط على جهاز واحد؛ ويقسّم نموذج الخريطة والاختزال عبر الأجهزة ويضيف خلطًا بالمفاتيح.
- [التوزيع والتجميع](../التوزيع-والتجميع/): يرسل طلبًا واحدًا إلى مستجيبين كثيرين ويجمّع الردود؛ ويقسّم نموذج الخريطة والاختزال البيانات، لا الطلبات.
- [المنسّق والعمّال](../المنسّق-والعمّال/): شكل المنسّق والعمّال الذي يتبعه الرئيس والمهام في نموذج الخريطة والاختزال.
- [معالجة التدفقات](../معالجة-التدفقات/): النظير المستمر، الذي يعالج البيانات غير المحدودة عند وصولها.
- [الأقسام الثابتة](../الأقسام-الثابتة/): تقنية التقسيم وراء إسناد hash-mod-R في الخلط.
- [الأنابيب والمرشحات](../الأنابيب-والمرشحات/): الأسلوب الأوسع لتسلسل مراحل المعالجة، الذي تتبعه خطوط الخريطة والاختزال متعددة المهام.
- [الاستخراج والتحويل والتحميل](../الاستخراج-والتحويل-والتحميل/): كانت مهام الخريطة والاختزال محرك تحويل شائعًا لـETL واسع النطاق.
- [بحيرة البيانات](../بحيرة-البيانات/): نوع التخزين الذي تقرأ منه مهام الخريطة والاختزال وتكتب إليه عادةً.

## المراجع وقراءات إضافية

- Jeffrey Dean وSanjay Ghemawat، «MapReduce: Simplified Data Processing on Large Clusters»، OSDI 2004. <https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/>
- Jeffrey Dean وSanjay Ghemawat، «MapReduce: Simplified Data Processing on Large Clusters»، *Communications of the ACM*، المجلد 51، العدد 1، 2008. <https://doi.org/10.1145/1327452.1327492>
- Martin Kleppmann، *Designing Data-Intensive Applications*، O'Reilly Media، 2017، الفصل 10، «Batch Processing». <https://dataintensive.net/>
- Tom White، *Hadoop: The Definitive Guide*، الطبعة الرابعة، O'Reilly Media، 2015. <https://www.oreilly.com/library/view/hadoop-the-definitive/9781491901687/>
- Jimmy Lin وChris Dyer، *Data-Intensive Text Processing with MapReduce*، Morgan & Claypool، 2010.
- Matei Zaharia وآخرون، «Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing»، NSDI 2012. <https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia>
- Apache Hadoop، «MapReduce Tutorial». <https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html>
- ويكيبيديا، «MapReduce». <https://en.wikipedia.org/wiki/MapReduce>
