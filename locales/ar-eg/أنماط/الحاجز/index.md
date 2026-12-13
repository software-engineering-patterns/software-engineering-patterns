---
title: الحاجز
slug: الحاجز
category: concurrency
kind: pattern
summary: اجعل مجموعة ثابتة من العمال المتوازين تنتظر عند نقطة مزامنة حتى يصل كلهم، ثم أطلقهم معًا إلى المرحلة التالية.
aliases:
  - الحاجز
  - الحاجز الدوري
  - الموعد
  - حاجز المزامنة
  - Barrier
  - Cyclic barrier
  - Rendezvous
  - Synchronization barrier
tags:
  - synchronization
  - parallelism
  - phases
  - bulk-synchronous
related:
  - التفرع-والضم
  - سرقة-العمل
  - مجمّع-الخيوط
  - التعليق-المحروس
  - كائن-المراقب
  - التزامن-المهيكل
  - الخريطة-والاختزال
---
# الحاجز

## ملخص

الحاجز نقطة مزامنة لعدد معروف من الأطراف. يتوقف كل طرف يصل إلى الحاجز وينتظر؛ وحين يصل الأخير، يُطلقون كلهم دفعة واحدة ويواصلون إلى المرحلة التالية. ثم يعيد الحاجز الدوري ضبط نفسه، فتستطيع المجموعة نفسها تكرار الدورة: احسب مرحلة، والتقِ عند الحاجز، واحسب المرحلة التالية. إنه العمود الفقري للخوارزميات المتوازية المرحلية مثل المحاكاة، والحالّات التكرارية، وحسابات الاستنسل.

## أسماء أخرى

الحاجز الدوري (`CyclicBarrier` في Java)، والموعد (rendezvous)، وحاجز المزامنة (synchronization barrier). وكثيرًا ما يُسمى الحاجز على كتلة خيوط وحدة معالجة الرسومات «syncthreads» فحسب، نسبةً إلى `__syncthreads()` في CUDA.

## الغرض

فصل حساب متوازٍ إلى مراحل بحيث لا يبدأ أي عامل المرحلة *n + 1* حتى ينهي كل عامل المرحلة *n*، مع إبقاء العمال، وخيوطهم، وحالتهم المحلية حية عبر المراحل.

## المشكلة

يحاكي تاجر تجزئة المخزون عبر 400 مستودع إقليمي للأيام التسعين التالية ليقرر أين يضع مخزون العطلات. لكل يوم محاكى خطوتان. أولًا، يبيع كل مستودع وفق توقع طلبه. ثانيًا، تعيد المستودعات التوازن: ينقل كلٌّ منها جزءًا من فرق المخزون نحو جيرانه، نموذج نقل جانبي هو [حساب استنسل](https://en.wikipedia.org/wiki/Stencil_code) كلاسيكي. ويقسّم أربعة خيوط عمال المستودعات، 100 لكلٍّ منها، وتتشارك مستويات المخزون في ذاكرة مشتركة.

تترك النسخة المتوازية الأولى ببساطة كل عامل يدور على أيامه. تتغير النتائج من تشغيل لآخر. والسبب سباق بيانات عبر المراحل: يصل العامل 2 إلى خطوة إعادة التوازن لليوم 14 ويقرأ مخزون جار يملكه العامل 3، الذي لا يزال يطبق مبيعات اليوم 14، أو تسابق أصلًا إلى اليوم 15. فتقرأ إعادة التوازن خليطًا من الأمس، واليوم، والغد.

تولّد النسخة الثانية عمالًا جددًا لكل خطوة من كل يوم وتضمهم، [التفرع والضم](../التفرع-والضم/) لكل خطوة. النتائج الآن صحيحة، لكن 180 جولة من بدء العمال، ونسخ التهيئة، وتدفئة الذواكر المؤقتة تكلف أكثر من المحاكاة نفسها. ما تحتاجه المحاكاة إبقاء العمال الأربعة عاملين وجعلهم يلتقون في نهاية كل خطوة.

## السياق والقوى المؤثرة

- **تعتمد المراحل على بعضها عامًا.** تقرأ الخطوة الثانية بيانات كتبها كل عامل في الخطوة الأولى.
- **العمال طويلو العمر.** إنشاء الخيوط، وتحميل البيانات، وتدفئة الذواكر المؤقتة لكل مرحلة مكلف جدًا.
- **عدد الأطراف معروف.** تشارك مجموعة العمال الثابتة نفسها في كل مرحلة.
- **أبطأ عامل يحدد الإيقاع.** ينتظر الجميع آخر واصل، فيتحول عدم التوازن مباشرة إلى وقت خمول.
- **يجب ضمان المرئية.** يجب أن تكون الكتابات قبل الحاجز مرئية لكل طرف بعده، وهذا على العتاد الحقيقي يتطلب [حاجز ذاكرة](https://en.wikipedia.org/wiki/Memory_barrier) إلى جانب الانتظار.
- **طرف مفقود يعلّق الجميع.** إن انهار عامل، ينتظر الآخرون إلى الأبد ما لم يمكن كسر الحاجز.

## الحل

أعطِ المجموعة كائن حاجز مشتركًا يعرف كم طرفًا يتوقع. يحتفظ التنفيذ النموذجي بثلاث قطع حالة:

- **عدد وصول** للمرحلة الحالية،
- **جيل** (أو رقم مرحلة) يزيد كلما انطلق الحاجز،
- علم **كسر** يُضبط إن استسلم أي طرف.

حين يصل طرف، يسجّل الجيل الحالي ويزيد العدد. وإن لم يكن الأخير، ينتظر حتى يتغير الجيل. ويعيد آخر واصل ضبط العدد إلى الصفر، ويزيد الجيل، ويوقظ الجميع. والانتظار على الجيل، بدلًا من العدد، هو ما يجعل الحاجز قابلًا لإعادة الاستخدام بأمان: الطرف السريع الذي يتسابق إلى المرحلة التالية ويصل مجددًا لا يمكن خلطه بطرف بطيء لم يغادر المرحلة السابقة بعد. وتحقق الخوارزميات الكلاسيكية الشيء نفسه بـ«عكس الاتجاه» (sense reversal).

تقدم حواجز كثيرة أيضًا **إجراء حاجز**، شيفرة يشغّلها آخر واصل مرة واحدة بالضبط لكل مرحلة قبل إطلاق أحد، وهو مفيد لتبديل المخازن، أو فحص التقارب، أو تسجيل التقدم. يقبل `CyclicBarrier` في Java واحدًا؛ ويُرجع المثال `true` لآخر واصل حتى يستطيع المستدعي فعل الشيء نفسه.

المشاركون:

- **الأطراف**: العمال الذين يحسبون ثم يصلون.
- **الحاجز**: العدد المشترك، والجيل، وعلم الكسر، زائد آلية الانتظار والإيقاظ.
- **بيانات المرحلة المشتركة**: ما يكتبه كل طرف في مرحلة ويقرؤه الآخرون في التالية.
- **إجراء الحاجز** (اختياري): عمل لكل مرحلة يُؤدى مرة، بينما الجميع متوقفون.

لا تخلط بين الحاجز وجيرانه. **الضم** ينتظر مرة، لمهام تنتهي بعدها. و**المزلاج** (`CountDownLatch` في Java، و`std::latch` في C++) لمرة واحدة ويفصل الوصول عن الانتظار: بعض الأطراف تعد تنازليًا وأخرى تنتظر. و**المُرحِّل** (phaser) يعمم الحاجز لأطراف تسجّل وتلغي تسجيلها ديناميكيًا. ويحوّل نموذج [التوازي المتزامن بالجملة](https://en.wikipedia.org/wiki/Bulk_synchronous_parallel) لـLeslie Valiant الحاجز إلى نموذج برمجة كامل من الخطوات الفائقة.

## البنية

```mermaid
sequenceDiagram
    participant W1 as Worker 1
    participant W2 as Worker 2
    participant W3 as Worker 3
    participant B as Barrier (parties = 3)
    W1->>B: arrive (count 1), wait
    W3->>B: arrive (count 2), wait
    Note over W2: still computing phase n
    W2->>B: arrive (count 3): last
    B->>B: count = 0, generation++
    B-->>W1: release
    B-->>W2: release
    B-->>W3: release
    Note over W1,W3: all start phase n + 1
```

ينهي العاملان 1 و3 المرحلة مبكرًا وينتظران. ويصل العامل 2، المتأخر، أخيرًا؛ فيعيد وصوله ضبط العدد، ويقدّم الجيل، ويطلق الجميع. ويبدأ الثلاثة المرحلة التالية عالمين أن كل كتابة من المرحلة السابقة مكتملة ومرئية.

## مثال

تعمل المحاكاة على خيوط عمال Node.js، التي تتشارك الذاكرة عبر `SharedArrayBuffer`. ويعيش الحاجز نفسه في تلك الذاكرة المشتركة ويستخدم `Atomics` للعد، والانتظار، والإيقاظ. ويحجب `Atomics.wait` الخيط المستدعي، وهذا بالضبط ما يحتاجه الحاجز ولماذا يعمل هذا داخل العمال لا على حلقة الأحداث الرئيسية.

```typescript
// shared-barrier.ts
const COUNT = 0;
const GENERATION = 1;
const BROKEN = 2;

export class BrokenBarrierError extends Error {
  constructor(reason: string) {
    super(`barrier broken: ${reason}`);
    this.name = "BrokenBarrierError";
  }
}

export class SharedBarrier {
  private readonly state: Int32Array;

  static createBuffer(): SharedArrayBuffer {
    return new SharedArrayBuffer(3 * Int32Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer, private readonly parties: number) {
    this.state = new Int32Array(buffer);
  }

  /** Blocks until all parties arrive. Returns true for exactly one party per phase (the last to arrive). */
  arriveAndWait(timeoutMs = 30_000): boolean {
    if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
    const generation = Atomics.load(this.state, GENERATION);
    const arrived = Atomics.add(this.state, COUNT, 1) + 1;

    if (arrived === this.parties) {
      Atomics.store(this.state, COUNT, 0);
      Atomics.add(this.state, GENERATION, 1);
      Atomics.notify(this.state, GENERATION);
      return true;
    }

    const deadline = Date.now() + timeoutMs;
    while (Atomics.load(this.state, GENERATION) === generation) {
      if (Atomics.load(this.state, BROKEN) === 1) throw new BrokenBarrierError("another party failed");
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        this.break();
        throw new BrokenBarrierError(`timed out after ${timeoutMs} ms`);
      }
      Atomics.wait(this.state, GENERATION, generation, remaining);
    }
    return false;
  }

  /** Releases every waiting party with an error; call it when a party cannot continue. */
  break(): void {
    Atomics.store(this.state, BROKEN, 1);
    Atomics.notify(this.state, GENERATION);
  }
}
```

يشغّل كل عامل حصته من المستودعات عبر الأيام. ويعيش المخزون في مخزنين مشتركين: تقرأ خطوة إعادة التوازن `current` (الذي كتبه الجميع أثناء المبيعات) وتكتب `next` (لمستودعاتها فقط)، ويتبادل المخزنان في نهاية اليوم. ويبقي حاجزان لكل يوم المراحل منفصلة.

```typescript
// simulation-worker.ts
import { parentPort, workerData } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

interface SimulationInput {
  barrierBuffer: SharedArrayBuffer;
  parties: number;
  stockA: SharedArrayBuffer;
  stockB: SharedArrayBuffer;
  neighbors: number[][]; // neighbors[i] lists warehouses adjacent to warehouse i
  owned: number[];       // warehouses this worker simulates
  days: number;
  transferRate: number;  // share of each stock difference moved per day
}

const input = workerData as SimulationInput;
const barrier = new SharedBarrier(input.barrierBuffer, input.parties);
let current = new Float64Array(input.stockA);
let next = new Float64Array(input.stockB);

const forecastDemand = (warehouse: number, day: number): number =>
  20 + ((warehouse * 7 + day * 13) % 11) + (day % 7 >= 5 ? 15 : 0); // weekend peak

try {
  for (let day = 0; day < input.days; day++) {
    for (const w of input.owned) current[w] = Math.max(0, current[w] - forecastDemand(w, day));

    barrier.arriveAndWait(); // every warehouse has sold before anyone reads a neighbor

    for (const w of input.owned) {
      let flow = 0;
      for (const n of input.neighbors[w]) flow += current[n] - current[w];
      next[w] = current[w] + input.transferRate * flow;
    }

    barrier.arriveAndWait(); // every next[w] is written before anyone reuses current
    [current, next] = [next, current];
  }
  parentPort?.postMessage({ ok: true });
} catch (error) {
  barrier.break(); // do not leave the other workers waiting forever
  throw error;
}
```

الحاجز الثاني سهل النسيان وضروري بقدر الأول. فبدونه، سيبدّل عامل سريع المخازن ويبدأ إعادة توازن اليوم التالي، كاتبًا في المصفوفة التي لا يزال عامل بطيء يقرؤها.

يخصص الخيط الرئيسي الذاكرة المشتركة، ويقسّم المستودعات، ويبدأ العمال، ويقرأ النتيجة:

```typescript
// run-simulation.ts
import { Worker } from "node:worker_threads";
import { SharedBarrier } from "./shared-barrier.js";

const WAREHOUSES = 400;
const WORKERS = 4;
const DAYS = 90;
const perWorker = WAREHOUSES / WORKERS;

const stockA = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
const stockB = new SharedArrayBuffer(WAREHOUSES * Float64Array.BYTES_PER_ELEMENT);
new Float64Array(stockA).fill(2_500); // opening stock per warehouse

// Regional hubs on a ring: each trades with the hub on either side.
const neighbors = Array.from({ length: WAREHOUSES }, (_, i) => [(i + WAREHOUSES - 1) % WAREHOUSES, (i + 1) % WAREHOUSES]);
const barrierBuffer = SharedBarrier.createBuffer();

const workers = Array.from({ length: WORKERS }, (_, w) =>
  new Worker(new URL("./simulation-worker.js", import.meta.url), {
    workerData: {
      barrierBuffer,
      parties: WORKERS,
      stockA,
      stockB,
      neighbors,
      owned: Array.from({ length: perWorker }, (_, k) => w * perWorker + k),
      days: DAYS,
      transferRate: 0.2,
    },
  }),
);

await Promise.all(
  workers.map((worker) => new Promise((resolve, reject) => {
    worker.once("message", resolve);
    worker.once("error", reject);
  })),
);

const finalStock = new Float64Array(DAYS % 2 === 0 ? stockA : stockB);
const shortages = finalStock.filter((units) => units < 100).length;
console.log(`warehouses below safety stock after ${DAYS} days: ${shortages}`);
```

تعطي المحاكاة الآن الجواب نفسه في كل تشغيل، ويبقى العمال الأربعة أحياء طوال الأيام التسعين. وكتابات `Float64Array` العادية آمنة القراءة بعد الحاجز لأن عمليات `Atomics` متسقة تسلسليًا: كل ما كتبه عامل قبل `Atomics.add` مرئي لكل عامل يلاحظ الجيل الجديد.

## متى تستخدمه

- حين تعمل خوارزمية تكرارية في مراحل متلازمة الخطى، وتقرأ كل مرحلة نتائج أنتجها كل العمال في السابقة: المحاكاة الفيزيائية والتجارية، وحسابات الاستنسل، والحالّات التكرارية، وخوارزميات الرسوم في خطوات فائقة.
- حين يكون العمال مكلفي الإنشاء أو يحملون حالة محلية قيمة (ذواكر مؤقتة، وأقسام بيانات)، فتريد إبقاءهم عبر المراحل.
- حين يكون عدد المشاركين ثابتًا للتشغيل.
- حين تحتاج نتيجة حتمية من شيفرة متوازية كانت ستتسابق عبر المراحل لولا ذلك.
- حين يتطلب اختبار الحمل أو قياس الأداء أن تبدأ خيوط أو عملاء كثيرون عملية في اللحظة نفسها.

## متى لا تستخدمه

- حين يكون للحساب مرحلة واحدة. استخدم [التفرع والضم](../التفرع-والضم/) واضمم مرة في النهاية.
- حين لا يحتاج العمال إلا تسليم عناصر لبعضهم. فالطابور أو القناة بين المراحل ([المنتج والمستهلك](../المنتج-والمستهلك/)) يتيح للمراحل السريعة التقدم بدلًا من الانتظار.
- حين تكون المهام غير منتظمة ومُنشأة ديناميكيًا. فالحواجز تجعل الجميع ينتظر الأبطأ؛ و[سرقة العمل](../سرقة-العمل/) يوازن مثل هذه الأحمال بدلًا من ذلك.
- إشارات «انتظر حتى تنتهي التهيئة» لمرة واحدة. فالمزلاج أو [المستقبل والوعد](../المستقبل-والوعد/) هو الأداة الصحيحة.
- حين يكون المشاركون موزعين عبر آلات بشبكات غير موثوقة. فالحاجز الموزع يحتاج خدمات تنسيق ومعالجة إخفاقات أبعد بكثير من هذا النمط.
- حين تتغير مجموعة المشاركين من مرحلة إلى أخرى. استخدم بدائية بأسلوب المُرحِّل بتسجيل ديناميكي.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| نموذج ذهني بسيط: لا تتداخل المراحل أبدًا | أبطأ عامل يحدد الإيقاع لكل مرحلة |
| يجعل الخوارزميات المتوازية المرحلية حتمية | يحجب طرف فاشل أو بطيء واحد كل الآخرين ما لم يمكن كسر الحاجز أو انتهاء مهلته |
| يبقي العمال وحالتهم أحياء عبر المراحل | تشغل الانتظارات الحاجبة الخيوط، وهذه مشكلة على حلقات الأحداث |
| يوفر مرئية الذاكرة بين المراحل | تحد كلفة المزامنة لكل مرحلة دقة حبيبات المراحل |
| يتركب مع التخزين المزدوج لفصل نظيف بين القراءة والكتابة | عدد الأطراف ثابت للحواجز الدورية |

التوتر المحوري بين البساطة ووقت الخمول. يجعل الحاجز التفكير سهلًا، إذ ترى كل مرحلة النتائج الكاملة للسابقة، ويدفع ثمن ذلك بانتظار كل عامل للأبطأ. أبقِ تلك الكلفة منخفضة بموازنة العمل لكل مرحلة، وجعل المراحل كبيرة نسبةً إلى كلفة الحاجز، وإزالة الحواجز غير اللازمة. وتستطيع بعض الخوارزميات استبدال حاجز عام بمزامنة نقطة إلى نقطة بين الجيران، ما يتيح للعمال البعيدين التباعد بأمان.

## ملاحظات التنفيذ

- **عُدّ الأجيال، لا الوصولات فقط.** يجب أن يميز الحاجز القابل لإعادة الاستخدام المراحل المتعاقبة؛ وعداد الأجيال (أو عكس الاتجاه) هو ما يمنع طرفًا سريعًا من التسلل عبر حاجز المرحلة التالية.
- **عالج الإخفاق دائمًا.** أعطِ الانتظارات مهلة واكسر الحاجز حين يخفق طرف، كما يفعل المثال. ويرمي `CyclicBarrier` في Java `BrokenBarrierException` لكل منتظر للسبب نفسه.
- **وسّع الخوارزمية مع عدد الأنوية.** يصبح العداد المشترك الواحد نقطة ساخنة على الآلات الكبيرة. وتوزع حواجز الأشجار المركّبة والنشر، التي وصفها Mellor-Crummey وScott، الحركة.
- **لا تحجب حلقة أحداث.** في JavaScript، استخدم `Atomics.wait` في العمال فقط. وللمهام اللاتزامنية على خيط واحد، يعطي حاجز لاتزامني مبني من الوعود (ينتظر كل وصول وعدًا مشتركًا يحله آخر واصل) دلالات المراحل نفسها بلا حجب.
- **استخدم آخر واصل.** إرجاع `true` (أو إجراء الحاجز) هو مكان العمل لمرة واحدة لكل مرحلة مثل فحص التقارب أو الإبلاغ عن التقدم.
- **اختبر بتوقيت منحرف.** أضف تأخيرات عشوائية لبعض العمال في الاختبارات؛ فعلل المراحل تميل للظهور فقط حين يتقدم عامل كثيرًا.

## استخدامات معروفة

- `CyclicBarrier` و`Phaser` في `java.util.concurrent` بـJava.
- `System.Threading.Barrier` في .NET، الذي يدعم إجراءً بعد المرحلة وأعداد مشاركين ديناميكية.
- `std::barrier` في C++20 (بدالة إتمام) و`std::latch` لمرة واحدة.
- `pthread_barrier_wait` في خيوط POSIX.
- `#pragma omp barrier` في OpenMP والحاجز الضمني في نهاية حلقة متوازية.
- `MPI_Barrier` في MPI لبرامج الذاكرة الموزعة.
- `__syncthreads()` في CUDA، الذي يزامن كل الخيوط في كتلة خيوط وحدة معالجة الرسومات.
- يشغّل Pregel من Google والأنظمة المنمذجة عليه (Apache Giraph) خوارزميات الرسوم في خطوات فائقة تفصلها حواجز عامة.

## أنماط ذات صلة

- [التفرع والضم](../التفرع-والضم/): ضمه انتظار لمرة واحدة في النهاية؛ والحاجز انتظار متكرر بين المراحل بين عمال طويلي العمر.
- [سرقة العمل](../سرقة-العمل/): يوازن العمل غير المنتظم ديناميكيًا، الاستراتيجية المعاكسة لجعل الجميع ينتظر الأبطأ.
- [مجمّع الخيوط](../مجمّع-الخيوط/): يوفر العمال؛ احذر من تشغيل أطراف الحاجز على مجمّع أصغر من عدد الأطراف، وإلا لا ينطلق الحاجز أبدًا.
- [التعليق المحروس](../التعليق-المحروس/): النمط العام «انتظر حتى يتحقق شرط» الذي يخصصه الحاجز.
- [كائن المراقب](../كائن-المراقب/): طريقة شائعة لتنفيذ حاجز بقفل ومتغير شرط.
- [التزامن المهيكل](../التزامن-المهيكل/): مجموعات مهام محدودة النطاق تنتهي بضم، القريب لمرة واحدة للحاجز.
- [الخريطة والاختزال](../الخريطة-والاختزال/): يعمل الخلط بين التعيين والاختزال حاجزًا عامًا عبر عنقود.

## المراجع وقراءات إضافية

- John M. Mellor-Crummey وMichael L. Scott، «Algorithms for Scalable Synchronization on Shared-Memory Multiprocessors»، *ACM Transactions on Computer Systems*، 9(1)، 1991. <https://doi.org/10.1145/103727.103729>
- Leslie G. Valiant، «A Bridging Model for Parallel Computation»، *Communications of the ACM*، 33(8)، 1990. <https://doi.org/10.1145/79173.79181>
- Maurice Herlihy وNir Shavit وVictor Luchangco وMichael Spear، *The Art of Multiprocessor Programming*، الطبعة الثانية، Morgan Kaufmann، 2020.
- Allen B. Downey، *The Little Book of Semaphores*، Green Tea Press. <https://greenteapress.com/wp/semaphores/>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006.
- Oracle، توثيق Java SE 21 API، «CyclicBarrier». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/CyclicBarrier.html>
- Microsoft، «.NET API reference: Barrier class». <https://learn.microsoft.com/en-us/dotnet/api/system.threading.barrier>
- cppreference.com، «std::barrier». <https://en.cppreference.com/w/cpp/thread/barrier>
- ويكيبيديا، «Barrier (computer science)». <https://en.wikipedia.org/wiki/Barrier_(computer_science)>
