---
title: المخزن الحلقي
slug: المخزن-الحلقي
category: concurrency
kind: pattern
summary: خزّن طابورًا محدودًا في مصفوفة ثابتة مخصصة مسبقًا تلتف مواضع القراءة والكتابة فيها، فتتدفق البيانات بين المنتجين والمستهلكين بلا تخصيص ذاكرة ولا أقفال.
aliases:
  - المخزن الحلقي
  - المخزن الدائري
  - الطابور الدائري
  - المخزن الدوري
  - Ring Buffer
  - Circular buffer
  - Circular queue
  - Cyclic buffer
tags:
  - concurrency
  - data-structures
  - low-latency
  - lock-free
related:
  - المنتج-والمستهلك
  - الضغط-العكسي
  - مجمّع-الكائنات
  - موازنة-الحمل-عبر-الطوابير
  - التخلص-من-الحمل
  - السجل-المقطّع
  - حلقة-الأحداث
---
# المخزن الحلقي

## ملخص

المخزن الحلقي مصفوفة ثابتة الحجم تُستخدم طابورًا. يطارد موضع كتابة وموضع قراءة أحدهما الآخر حول المصفوفة، ملتفّين عائدين إلى البداية حين يصلان إلى النهاية. ولأن الذاكرة تُخصص مرة واحدة ولكل موضع مالك واحد، يمرر المخزن الحلقي البيانات بين منتج ومستهلك بلا تخصيص، وبلا نفايات، وفي حالة المنتج الواحد والمستهلك الواحد، بلا أقفال.

## أسماء أخرى

المخزن الدائري (circular buffer)، والطابور الدائري (circular queue)، والمخزن الدوري (cyclic buffer)، وفي LMAX Disruptor، ببساطة «الحلقة» (the ring).

## الغرض

توفير قناة محدودة بأسلوب الداخل أولًا يخرج أولًا (FIFO) بعمليات ثابتة الوقت، واستخدام ذاكرة متوقع، وأدنى تنسيق بين الجانب الذي يكتب والجانب الذي يقرأ.

## المشكلة

تتلقى بوابة تداول تحديثات أسعار السوق من تغذية بورصة، حتى عدة مئات آلاف في الثانية، وتسلّمها إلى محرك مخاطر يعمل على خيط آخر. يستخدم التنفيذ الأول طابور قائمة مترابطة محميًا بقفل إقصاء. وتحت الحمل، تسوء ثلاثة أشياء.

يخصص كل تحديث عقدة قائمة، فيعمل جامع النفايات باستمرار ويسبب توقفات بعشرات الملي ثواني، وهي دهر في التداول. ويُتنافس على القفل مع كل تحديث منفرد، فيقضي المنتج والمستهلك وقتًا في تسليم القفل أكثر من أداء العمل. والطابور غير محدود: حين يتأخر محرك المخاطر أثناء دفقة، ينمو الطابور حتى تنفد ذاكرة العملية، بعد وقت طويل من توقف البيانات فيه عن أن تكون مفيدة.

يظهر الشكل نفسه في سياقات أصغر. يريد مكوّن مقاييس «آخر 1,000 زمن استجابة للطلبات» لحساب مئيني. والمصفوفة التي تنمو بـ`push` وتُقلّم بـ`shift` تنسخ العناصر مع كل تقليم، والقائمة غير المحدودة تسرّب.

## السياق والقوى المؤثرة

- **الإنتاجية والتأخير ضيقان.** تهيمن الكلف لكل عنصر، بما فيها التخصيص وتسليم الأقفال، عند المعدلات العالية.
- **يجب أن تكون الذاكرة محدودة.** الطابور الذي يستطيع النمو بلا حد يحوّل مستهلكًا بطيئًا إلى انقطاع خدمة.
- **تختلف المعدلات في الدفقات.** يعمل المنتجون والمستهلكون بالمعدل المتوسط نفسه تقريبًا لكن ليس في اللحظة نفسها، فيلزم بعض التخزين المؤقت.
- **التنافس مكلف.** تقذف العدادات والأقفال المشتركة أسطر الذاكرة المؤقتة بين أنوية المعالج، وتبطئ حركة [اتساق الذاكرة المؤقتة](https://en.wikipedia.org/wiki/Cache_coherence) الناتجة الجانبين.
- **يحتاج الفيض سياسة.** حين يمتلئ المخزن، يجب أن يقرر أحد إن كان سينتظر، أو يسقط أحدث عنصر، أو يكتب فوق أقدمه.
- **يكافئ العتاد الوصول التسلسلي.** اجتياز مصفوفة متجاورة أرفق بكثير بالذواكر المؤقتة والجالبات المسبقة من مطاردة مؤشرات القوائم.

## الحل

خصّص مصفوفة ذات سعة ثابتة مرة واحدة. احتفظ بعدادين: `head`، عدد العناصر المكتوبة على الإطلاق، و`tail`، عدد العناصر المقروءة على الإطلاق. والخانة لقيمة عداد هي `counter mod capacity`. وحين تكون السعة [قوة للعدد اثنين](https://en.wikipedia.org/wiki/Power_of_two)، فذلك عملية AND بتية واحدة مع `capacity - 1`.

- **فارغ** حين `head === tail`.
- **ممتلئ** حين `head - tail === capacity`.
- **الكتابة**: إن لم يكن ممتلئًا، خزّن في الخانة `head & mask`، ثم قدّم `head`.
- **القراءة**: إن لم يكن فارغًا، حمّل من الخانة `tail & mask`، ثم قدّم `tail`.

استخدام عدادات متزايدة باستمرار، بدلًا من فهارس تلتف، يتجنب الالتباس الكلاسيكي حيث قد يعني `head === tail` الفراغ أو الامتلاء، ولا يهدر خانة.

المشاركون:

- **التخزين**: مصفوفة الخانات المخصصة مسبقًا، ويُفضل أن تحمل قيمًا أو سجلات قابلة لإعادة الاستخدام بدلًا من كائنات مخصصة حديثًا.
- **المنتج**: الكاتب الوحيد لـ`head` (في حالة المنتج الواحد).
- **المستهلك**: الكاتب الوحيد لـ`tail` (في حالة المستهلك الواحد).
- **سياسة الفيض**: احجب، أو ارفض، أو اكتب فوق أقدم مدخل.

في حالة المنتج الواحد والمستهلك الواحد (SPSC)، لكل عداد كاتب واحد بالضبط، فلا يلزم قفل. يكتب المنتج الخانة أولًا ثم ينشر `head` الجديد بتخزين تحرير (release)؛ ويقرأ المستهلك `head` بتحميل اكتساب (acquire) قبل قراءة الخانة. ويحتاج تعدد المنتجين أو المستهلكين خطوة مطالبة ذرية، مثل المقارنة والتبديل على العداد، وهذا ما يفعله مسلسِل المنتجين المتعددين في LMAX Disruptor.

المخزن الحلقي بنية بيانات تنفذ طابورًا محدودًا. وهو المحرك الأشيع داخل تصاميم [المنتج والمستهلك](../المنتج-والمستهلك/) في عملية واحدة، بينما يطبق [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/) فكرة التخزين المؤقت نفسها بين الخدمات بوسيط رسائل متين.

## البنية

```mermaid
flowchart LR
    S0[slot 0] --> S1[slot 1] --> S2[slot 2] --> S3[slot 3]
    S3 --> S4[slot 4] --> S5[slot 5] --> S6[slot 6] --> S7[slot 7]
    S7 -- wraps --> S0
    Consumer([consumer reads at tail]) -.-> S2
    Producer([producer writes at head]) -.-> S6
```

تشكّل الخانات الثماني حلقة. تحمل الخانات 2 إلى 5 عناصر غير مقروءة: سيقرأ المستهلك الخانة 2 تاليًا، وسيكتب المنتج الخانة 6 تاليًا. ويتحرك كلاهما باتجاه عقارب الساعة. وحين يلحق المنتج بالمستهلك من الخلف، يكون المخزن ممتلئًا وتنطبق سياسة الفيض؛ وحين يلحق المستهلك بالمنتج، يكون المخزن فارغًا.

## مثال

المثال الأول مخزن حلقي عام الغرض باختيار لسياسة الفيض. يحتفظ هنا بنافذة منزلقة من أزمنة الدفع الأخيرة للتقارير المئينية، كاتبًا فوق أقدم عينة حين يمتلئ.

```typescript
type OverflowPolicy = "reject" | "overwrite-oldest";

export class RingBuffer<T> {
  private readonly slots: (T | undefined)[];
  private readonly mask: number;
  private head = 0; // total writes
  private tail = 0; // total reads

  constructor(capacity: number, private readonly policy: OverflowPolicy = "reject") {
    if (!Number.isInteger(capacity) || capacity < 1 || (capacity & (capacity - 1)) !== 0) {
      throw new RangeError("capacity must be a positive power of two");
    }
    this.slots = new Array<T | undefined>(capacity);
    this.mask = capacity - 1;
  }

  get size(): number { return this.head - this.tail; }
  get capacity(): number { return this.mask + 1; }

  push(item: T): boolean {
    if (this.size === this.capacity) {
      if (this.policy === "reject") return false;
      this.tail++; // drop the oldest to make room
    }
    this.slots[this.head & this.mask] = item;
    this.head++;
    return true;
  }

  shift(): T | undefined {
    if (this.size === 0) return undefined;
    const index = this.tail & this.mask;
    const item = this.slots[index];
    this.slots[index] = undefined; // let the garbage collector reclaim it
    this.tail++;
    return item;
  }

  *[Symbol.iterator](): IterableIterator<T> {
    for (let i = this.tail; i < this.head; i++) yield this.slots[i & this.mask] as T;
  }
}

const checkoutLatencyMs = new RingBuffer<number>(1024, "overwrite-oldest");

export function recordCheckoutLatency(ms: number): void {
  checkoutLatencyMs.push(ms);
}

export function latencyPercentile(p: number): number | undefined {
  const sorted = [...checkoutLatencyMs].sort((a, b) => a - b);
  return sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))] : undefined;
}
```

أعداد JavaScript أعداد صحيحة دقيقة حتى 2^53، فلن تفيض العدادات العادية هنا عمليًا.

المثال الثاني حالة التداول: حلقة SPSC خالية من الأقفال في `SharedArrayBuffer`، مشتركة بين الخيط الرئيسي الذي يقرأ تغذية البورصة وخيط عامل يشغّل فحوص المخاطر. كل خانة سجل ثابت من أربعة أعداد، فلا يُخصص شيء لكل نبضة سعر. والعدادات 32 بت وتلتف، وهذا آمن لأن الفرق `head - tail` يُحسب بحساب 32 بت والسعة أقل بكثير من 2^31.

```typescript
// tick-ring.ts
const HEAD = 0;
const TAIL = 1;
const FIELDS = 4; // instrumentId, price, quantity, timestampMs

export interface Tick { instrumentId: number; price: number; quantity: number; timestampMs: number }

export class TickRing {
  private readonly indices: Int32Array;
  private readonly data: Float64Array;
  private readonly mask: number;

  static allocate(capacity: number): SharedArrayBuffer {
    if ((capacity & (capacity - 1)) !== 0) throw new RangeError("capacity must be a power of two");
    // 8 bytes of counters, padded to 64 so the data starts on its own cache line.
    return new SharedArrayBuffer(64 + capacity * FIELDS * Float64Array.BYTES_PER_ELEMENT);
  }

  constructor(buffer: SharedArrayBuffer) {
    this.indices = new Int32Array(buffer, 0, 2);
    this.data = new Float64Array(buffer, 64);
    this.mask = this.data.length / FIELDS - 1;
  }

  /** Producer side only. Returns false when full, so the caller chooses the overflow policy. */
  tryPush(tick: Tick): boolean {
    const head = Atomics.load(this.indices, HEAD);
    const tail = Atomics.load(this.indices, TAIL);
    if (((head - tail) | 0) > this.mask) return false;
    const base = (head & this.mask) * FIELDS;
    this.data[base] = tick.instrumentId;
    this.data[base + 1] = tick.price;
    this.data[base + 2] = tick.quantity;
    this.data[base + 3] = tick.timestampMs;
    Atomics.store(this.indices, HEAD, (head + 1) | 0); // publish only after the slot is written
    Atomics.notify(this.indices, HEAD);
    return true;
  }

  /** Consumer side only. Fills `out` to avoid allocating. */
  tryPop(out: Tick): boolean {
    const tail = Atomics.load(this.indices, TAIL);
    if (Atomics.load(this.indices, HEAD) === tail) return false;
    const base = (tail & this.mask) * FIELDS;
    out.instrumentId = this.data[base]!;
    out.price = this.data[base + 1]!;
    out.quantity = this.data[base + 2]!;
    out.timestampMs = this.data[base + 3]!;
    Atomics.store(this.indices, TAIL, (tail + 1) | 0); // hand the slot back to the producer
    return true;
  }

  /** Consumer side, worker threads only: sleep until the producer publishes. */
  waitForData(timeoutMs: number): void {
    Atomics.wait(this.indices, HEAD, Atomics.load(this.indices, TAIL), timeoutMs);
  }
}
```

```typescript
// main.ts: the producer
import { Worker } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const buffer = TickRing.allocate(65_536);
const ring = new TickRing(buffer);
const risk = new Worker(new URL("./risk-worker.js", import.meta.url), { workerData: buffer });
let dropped = 0;

export function onExchangeTick(tick: Tick): void {
  if (!ring.tryPush(tick)) dropped++; // shed load; stale prices are worthless anyway
}

risk.on("error", (error) => console.error("risk worker failed", error, { dropped }));
```

```typescript
// risk-worker.ts: the consumer
import { workerData } from "node:worker_threads";
import { TickRing, type Tick } from "./tick-ring.js";

const ring = new TickRing(workerData as SharedArrayBuffer);
const tick: Tick = { instrumentId: 0, price: 0, quantity: 0, timestampMs: 0 };

for (;;) {
  while (ring.tryPop(tick)) checkExposure(tick);
  ring.waitForData(50);
}

declare function checkExposure(tick: Tick): void;
```

سياسة المخزن الممتلئ قرار عمل. لبيانات السوق، إسقاط نبضة وعدّها أفضل من حجب قارئ التغذية. وللأوامر، ستحجب أو تطبق [الضغط العكسي](../الضغط-العكسي/) على المرسل بدلًا من ذلك.

## متى تستخدمه

- حين تحتاج FIFO محدودًا بين منتج ومستهلك، خاصةً عبر الخيوط، حيث تهم كلف التخصيص والقفل.
- النوافذ المنزلقة من البيانات الحديثة: آخر N سطر سجل، أو عينات مقاييس، أو خطوات تراجع.
- الإدخال والإخراج المتدفق، مثل عينات الصوت، وحزم الشبكة، وبايتات المنفذ التسلسلي، حيث يعمل جهاز وبرنامج بوتيرتين مختلفتين.
- الأنظمة منخفضة التأخير التي يجب أن تتجنب توقفات جمع النفايات بإعادة استخدام خانات مخصصة مسبقًا.
- الاتصال بين النواة وفضاء المستخدم، أو بين العتاد والمشغّل، عبر ذاكرة مشتركة.

## متى لا تستخدمه

- حين يجب أن يكون الطابور غير محدود أو حجمه غير متوقع ويجب الاحتفاظ بكل عنصر. فالمخزن الحلقي يفرض قرار المخزن الممتلئ.
- حين يجب أن تنجو العناصر من انهيار أو تُشارك بين عمليات على آلات مختلفة. استخدم سجلًا متينًا أو وسيط رسائل؛ انظر [السجل المقطّع](../السجل-المقطّع/) و[موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/).
- حين تحتاج العناصر ترتيبًا بالأولوية أو إزالة عشوائية. فالمخزن الحلقي FIFO صارم.
- حين تكون الإنتاجية متواضعة ويلبي طابور متزامن من المكتبة القياسية حاجتك أصلًا. فالحلقة الخالية من الأقفال المبنية يدويًا شيفرة دقيقة يصعب امتلاكها.
- حين يتنافس منتجون كثيرون ومستهلكون كثيرون على الحلقة نفسها. فبلا تصميم مسلسِل دقيق، تصبح خطوة المطالبة عنق الزجاجة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| دفع وسحب O(1) بلا تخصيص بعد الإعداد | يجب اختيار السعة الثابتة مسبقًا |
| تحوّل الذاكرة المحدودة الحمل الزائد إلى قرار صريح | يفرض المخزن الممتلئ الحجب، أو الإسقاط، أو الكتابة فوق |
| خالٍ من الأقفال في حالة SPSC | نسخ المنتجين المتعددين أو المستهلكين المتعددين أصعب بكثير في الإتقان |
| وصول تسلسلي ملائم للذاكرة المؤقتة | علل ترتيب الذاكرة دقيقة وتعتمد على المنصة |
| بنية بيانات بسيطة ومفهومة جيدًا | التكبير يهدر الذاكرة ويخفي المستهلكين البطيئين؛ والتصغير يسقط البيانات |

التوتر المحوري بين السعة والصراحة. تمتص الحلقة الأكبر دفقات أطول لكنها تؤخر لحظة ظهور المستهلك البطيء، وتضيف تأخيرًا لكل عنصر ينتظر فيها. وتبقي الحلقة الأصغر التأخير منخفضًا وتكشف الحمل الزائد بسرعة، على حساب قرارات فيض أكثر تكرارًا. حدد حجم الحلقة للدفقة التي تتوقعها، لا الأسوأ الذي تستطيع تخيله، وعامل المخزن الممتلئ إشارةً لتطبيق [التخلص من الحمل](../التخلص-من-الحمل/) أو الضغط العكسي بدلًا من خطأ يُخفى.

## ملاحظات التنفيذ

- **استخدم قوى العدد اثنين.** يحل الإخفاء بالقناع محل القسمة، وتستطيع العدادات الالتفاف طبيعيًا.
- **انشر بعد الكتابة.** يجب أن يكتب المنتج الخانة قبل تقديم `head`، بترتيب تحرير؛ ويجب أن يقرأ المستهلك `head` بترتيب اكتساب قبل قراءة الخانة. وفي JavaScript، يوفر `Atomics.load` و`Atomics.store` ذلك.
- **تجنب المشاركة الزائفة.** ضع `head` و`tail` على أسطر ذاكرة مؤقتة منفصلة في اللغات التي تتحكم في التخطيط، حتى لا يبطل المنتج والمستهلك ذاكرة بعضهما المؤقتة. ويحشو Disruptor عدادات تسلسله لهذا السبب؛ انظر [المشاركة الزائفة](https://en.wikipedia.org/wiki/False_sharing).
- **خزّن عداد الجانب الآخر مؤقتًا.** يستطيع المنتج تذكر آخر `tail` رآه ولا يعيد تحميله إلا حين تبدو الحلقة ممتلئة، موفرًا الحركة بين الأنوية.
- **فضّل السجلات القابلة لإعادة الاستخدام.** تخزين سجلات مخصصة مسبقًا في الخانات، كما يفعل Disruptor، يتجنب إنشاء كائن جديد لكل عنصر.
- **اختر استراتيجية انتظار.** يعطي الدوران المشغول أدنى تأخير ويحرق نواة؛ ويوفر النوم أو الحجب الطاقة ويضيف تأخير استيقاظ.
- **اختبر الالتفاف.** ابدأ العدادات قرب حدها الأقصى في الاختبارات لتمرين الالتفاف، وشغّل اختبارات إجهاد طويلة للمنتج والمستهلك تفحص أرقام التسلسل.

## استخدامات معروفة

- يستخدم LMAX Disruptor، مكتبة Java من LMAX Exchange، مخزنًا حلقيًا من أحداث مخصصة مسبقًا بعدادات تسلسل محشوة؛ ويستخدمه Apache Log4j 2 للمسجلات اللاتزامنية.
- يتواصل `io_uring` في Linux بين التطبيقات والنواة عبر حلقات إرسال وإتمام مشتركة.
- توفر نواة Linux `kfifo` وتوثق اصطلاحات المخزن الدائري للمشغّلات.
- تستخدم بطاقات واجهة الشبكة حلقات واصفات لطوابير الإرسال والاستقبال.
- تمرر أنظمة الصوت بيانات العينات بين استدعاء الصوت الراجع والتطبيق عبر مخازن حلقية.

## أنماط ذات صلة

- [المنتج والمستهلك](../المنتج-والمستهلك/): نمط التنسيق؛ والمخزن الحلقي طابور محدود شائع لتنفيذه.
- [الضغط العكسي](../الضغط-العكسي/): ما ينبغي أن تطلقه الحلقة الممتلئة عادةً للبيانات التي يجب ألا تضيع.
- [التخلص من الحمل](../التخلص-من-الحمل/): سياسة الفيض البديلة حين تكون البيانات البائتة عديمة القيمة.
- [مجمّع الكائنات](../مجمّع-الكائنات/): يشارك فكرة التخصيص المسبق وإعادة استخدام الذاكرة بدلًا من التخصيص لكل عنصر.
- [موازنة الحمل عبر الطوابير](../موازنة-الحمل-عبر-الطوابير/): فكرة التخزين المؤقت نفسها بين الخدمات، باستخدام طوابير متينة.
- [السجل المقطّع](../السجل-المقطّع/): بديل متين للإلحاق فقط حين يجب الاحتفاظ بالعناصر وإعادة تشغيلها.
- [حلقة الأحداث](../حلقة-الأحداث/): كثيرًا ما يكون جانب المستهلك من الحلقة، مستنزفًا إياها على دفعات بين أعمال أخرى.

## المراجع وقراءات إضافية

- Martin Thompson وDave Farley وMichael Barker وPatricia Gee وAndrew Stewart، «Disruptor: High performance alternative to bounded queues for exchanging data between concurrent threads»، LMAX، 2011. <https://lmax-exchange.github.io/disruptor/disruptor.html>
- موقع مشروع LMAX Disruptor. <https://lmax-exchange.github.io/disruptor/>
- Martin Fowler، «The LMAX Architecture»، martinfowler.com، 2011. <https://martinfowler.com/articles/lmax.html>
- توثيق نواة Linux، «Circular Buffers». <https://www.kernel.org/doc/html/latest/core-api/circular-buffers.html>
- Leslie Lamport، «Specifying Concurrent Program Modules»، *ACM Transactions on Programming Languages and Systems*، 5(2)، 1983. يحتوي الطابور الدائري الكلاسيكي للمنتج الواحد والمستهلك الواحد.
- Maurice Herlihy وNir Shavit، *The Art of Multiprocessor Programming*، Morgan Kaufmann، 2008. يغطي الطوابير المحدودة والخالية من الأقفال.
- MDN Web Docs، «Atomics». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- ويكيبيديا، «Circular buffer». <https://en.wikipedia.org/wiki/Circular_buffer>
