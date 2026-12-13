---
title: سرقة العمل
slug: سرقة-العمل
category: concurrency
kind: pattern
summary: أعطِ كل عامل طابورًا مزدوج الطرفين من المهام ودع العمال الخاملين يسرقون من الطرف البعيد لطابور عامل مشغول، فيتوازن الحمل ذاتيًا بلا طابور مركزي مشترك.
aliases:
  - سرقة العمل
  - مجدول سرقة العمل
  - سرقة المهام
  - Work Stealing
  - Work-stealing scheduler
  - Task stealing
tags:
  - scheduling
  - load-balancing
  - parallelism
  - multicore
related:
  - التفرع-والضم
  - مجمّع-الخيوط
  - المنتج-والمستهلك
  - المستهلكون-المتنافسون
  - المخزن-الحلقي
  - التزامن-المهيكل
  - الحاجز
---
# سرقة العمل

## ملخص

في مجدول سرقة العمل، يملك كل خيط عامل طابورًا مزدوج الطرفين (deque) من المهام. يدفع العامل المهام التي ينشئها إلى قاع طابوره ويسحب العمل من القاع أيضًا. وحين يفرغ طابوره، يصبح سارقًا: يختار عاملًا آخر عشوائيًا ويسرق مهمة من *قمة* طابور ذلك العامل. ونادرًا ما يلمس العمال المشغولون الحالة المشتركة، ويجد العمال الخاملون العمل بسرعة، ويتوازن الحمل ذاتيًا، ولهذا تستخدمه كل بيئات تشغيل المهام الحديثة تقريبًا.

## أسماء أخرى

مجدول سرقة العمل (Work-stealing scheduler)، وسرقة المهام (task stealing). والسياسة المعاكسة، حيث يدفع العمال المشغولون فائض المهام إلى الخاملين أو إلى طابور مركزي، تُسمى مشاركة العمل (work sharing).

## الغرض

إبقاء كل عامل مشغولًا بمهام مُنشأة ديناميكيًا ومتفاوتة الحجم، بأقل مزامنة ممكنة وأكبر قدر ممكن من [محلية](https://en.wikipedia.org/wiki/Locality_of_reference) الذاكرة المؤقتة.

## المشكلة

يجب أن يعيد فريق بحث فهرسة كتالوج منتجات بعد تغيير مخطط. الكتالوج شجرة فئات: «المنزل» يحوي «المطبخ»، الذي يحوي «الأجهزة الصغيرة»، الذي يحوي «الغلايات»، وهكذا، مع منتجات في كل مستوى. بعض الفروع ضئيل؛ و«الإلكترونيات» وحدها تحمل 40% من المنتجات. ولا أحد يعرف شكل الشجرة مسبقًا؛ تكتشف الأبناء فقط بجلب صفحة فئة.

تسلّم المحاولة الأولى فئة عليا واحدة لكل عامل من ثمانية. ينتهي سبعة في دقائق، ويعمل عامل «الإلكترونيات» ساعة. وتضع المحاولة الثانية كل مهمة في طابور مشترك واحد يسحب منه كل العمال. التوازن الآن جيد، لكن كل فئة مجلوبة تدفع عشرات المهام الجديدة، ويصبح الطابور المشترك أسخن كائن في البرنامج: في بيئة تشغيل متعددة الخيوط يتنافس كل دفع وسحب على القفل أو العملية الذرية نفسها، وينمو الطابور بالعرض أولًا، حاملًا مئات آلاف مهام المنتجات المعلقة في الذاكرة دفعة واحدة.

يحتاج العمل موازنة ديناميكية كالطابور المشترك، بلا الطابور المشترك.

## السياق والقوى المؤثرة

- **المهام تنشئ مهامًا.** العمل التكراري والشجري ([التفرع والضم](../التفرع-والضم/)، واجتياز الرسوم، والمحللات، والزواحف) يولّد عمله أثناء تشغيله.
- **كلف المهام غير متوقعة.** لا يستطيع التقسيم الثابت معرفة أي فرع هو المكلف.
- **الطوابير المشتركة تتنافس.** الطابور الواحد الذي يلمسه كل عامل مع كل عملية يحد التوسع على أنوية كثيرة.
- **المحلية مجدية.** المهمة التي ينشئها عامل تعمل عادةً على بيانات لمسها ذلك العامل للتو ولا تزال في ذاكرته المؤقتة.
- **ينبغي أن تبقى الذاكرة محدودة.** التوسع بالعرض أولًا لشجرة كبيرة قد يحمل عملًا معلقًا أكثر بكثير من التوسع بالعمق أولًا.
- **العمال الخاملون هدر.** لكن البحث عن العمل يكلف أيضًا، فيجب أن يكون البحث رخيصًا ونادرًا حين يكون الجميع مشغولين.

## الحل

أعطِ كل عامل [طابورًا مزدوج الطرفين](https://en.wikipedia.org/wiki/Double-ended_queue) بنوعين من الوصول:

- **يعمل المالك في القاع.** يدفع المهام المُنشأة حديثًا إلى القاع ويسحب من القاع. هذا الداخل أخيرًا يخرج أولًا، فيعمل المالك بالعمق أولًا، على أحدث المهام وأكثرها ملاءمة للذاكرة المؤقتة، ويبقي طابوره قصيرًا.
- **يأخذ السارقون من القمة.** حين يفرغ طابور عامل، يختار ضحية، عادةً عشوائيًا، ويسرق أقدم مهمة في قمة طابور الضحية. وفي أعباء العمل التكرارية تميل أقدم مهمة إلى أن تكون أكبر مشكلة فرعية متبقية (شجرة فرعية كاملة)، فتنقل سرقة واحدة عملًا كثيرًا ونادرًا ما يعود السارقون.

ولأن المالك والسارقين يعملون عند طرفين متقابلين، لا يتعارضون إلا حين يبقى في الطابور عنصر واحد. وتجعل التنفيذات المتزامنة مثل طابور Chase-Lev دفع المالك وسحبه شبه مجانيين، وتستخدم [مقارنة وتبديلًا](https://en.wikipedia.org/wiki/Compare-and-swap) واحدًا لحسم السباق على العنصر الأخير.

أثبت Robert Blumofe وCharles Leiserson في 1999 أن سرقة العمل العشوائية تنفذ حسابًا متعدد الخيوط صارمًا تمامًا بعمل كلي *T₁* وطول مسار حرج *T∞* على *P* معالجًا في زمن متوقع *T₁/P + O(T∞)*، وهذا أمثل تقاربيًا، وبمساحة *P* ضعف المساحة التسلسلية على الأكثر. وتعود الفكرة على الأقل إلى عمل F. Warren Burton وM. Ronan Sleep في 1981 على البرامج الدالية، وجعلتها لغة Cilk عملية.

المشاركون:

- **العامل**: خيط (أو، في المثال، حلقة لاتزامنية) ينفذ المهام.
- **الطابور مزدوج الطرفين**: واحد لكل عامل؛ القاع للمالك، والقمة للسارقين.
- **المهمة**: وحدة عمل قد تولّد مهامًا أخرى في طابور عاملها.
- **اختيار الضحية**: عادةً عشوائي منتظم، وأحيانًا منحاز نحو الأنوية القريبة.
- **اكتشاف الإنهاء والركن**: كيف ينام العمال الخاملون حين لا شيء للسرقة، وكيف يعرف المجدول أن كل العمل انتهى.

## البنية

```mermaid
flowchart LR
    subgraph W1[Worker 1: busy]
        D1["deque: top [crawl Electronics/TV] ... [reindex P-17] bottom"]
    end
    subgraph W2[Worker 2: busy]
        D2["deque: top [crawl Garden] ... bottom"]
    end
    subgraph W3[Worker 3: idle]
        D3["deque: empty"]
    end
    W1 -- "push/pop bottom (LIFO)" --> D1
    W2 -- "push/pop bottom (LIFO)" --> D2
    W3 -. "steal top (oldest, biggest)" .-> D1
```

العاملان 1 و2 مشغولان، يعمل كلٌّ منهما بالعمق أولًا في قاع طابوره دون لمس طابور أحد آخر. وقد نفد عمل العامل 3، فيختار العامل 1 عشوائيًا، ويسرق المهمة في قمة طابور العامل 1، وهي فئة فرعية كاملة غير مستكشفة. ثم يوسّع العامل 3 تلك الشجرة الفرعية في طابوره ويبقى مشغولًا وقتًا طويلًا دون السرقة مجددًا.

## مثال

يطبق هذا المجدول السياسة على زحف لاتزامني. في خيط JavaScript واحد «العمال» حلقات لاتزامنية متزامنة، فيحد المثال الإدخال والإخراج الجاري بعدد العمال ويُظهر انضباط الجدولة (LIFO للطابور الذاتي، وFIFO لسرقة الأقدم، والنوم والإيقاظ، والإنهاء) تمامًا كما تستخدمه بيئة تشغيل متعددة الخيوط. وفي بيئة تشغيل متعددة الخيوط سيحتاج الطابور خوارزمية Chase-Lev الخالية من الأقفال؛ وهنا تجعل حلقة الأحداث كل عملية ذرية.

```typescript
export class WorkDeque<T> {
  private items: (T | undefined)[] = new Array(16);
  private top = 0;    // next index a thief takes
  private bottom = 0; // next free index for the owner

  get size(): number {
    return this.bottom - this.top;
  }

  pushBottom(item: T): void {
    if (this.size === this.items.length) this.grow();
    this.items[this.bottom % this.items.length] = item;
    this.bottom++;
  }

  popBottom(): T | undefined {
    if (this.size === 0) return undefined;
    this.bottom--;
    return this.take(this.bottom);
  }

  stealTop(): T | undefined {
    if (this.size === 0) return undefined;
    const item = this.take(this.top);
    this.top++;
    return item;
  }

  private take(index: number): T | undefined {
    const slot = index % this.items.length;
    const item = this.items[slot];
    this.items[slot] = undefined; // let the garbage collector reclaim finished tasks
    return item;
  }

  private grow(): void {
    const next = new Array<T | undefined>(this.items.length * 2);
    for (let i = this.top; i < this.bottom; i++) next[i % next.length] = this.items[i % this.items.length];
    this.items = next;
  }
}

export type Job = (spawn: (child: Job) => void) => Promise<void>;
export interface WorkerStats { executed: number; stolen: number }

export class WorkStealingScheduler {
  private readonly deques: WorkDeque<Job>[];
  private readonly stats: WorkerStats[];
  private readonly sleepers: Array<() => void> = [];
  private readonly errors: unknown[] = [];
  private outstanding = 0; // queued plus running

  constructor(private readonly workers: number, private readonly random: () => number = Math.random) {
    this.deques = Array.from({ length: workers }, () => new WorkDeque<Job>());
    this.stats = Array.from({ length: workers }, () => ({ executed: 0, stolen: 0 }));
  }

  async run(roots: readonly Job[]): Promise<WorkerStats[]> {
    roots.forEach((job, i) => this.submit(i % this.workers, job));
    await Promise.all(this.deques.map((_, id) => this.workerLoop(id)));
    if (this.errors.length > 0) throw new AggregateError(this.errors, `${this.errors.length} jobs failed`);
    return this.stats;
  }

  private submit(workerId: number, job: Job): void {
    this.outstanding++;
    this.deques[workerId].pushBottom(job);
    this.sleepers.shift()?.(); // wake one idle worker so it can steal
  }

  private async workerLoop(id: number): Promise<void> {
    for (;;) {
      const job = this.deques[id].popBottom() ?? this.steal(id);
      if (job) {
        try {
          await job((child) => this.submit(id, child)); // children go to this worker's own deque
        } catch (error) {
          this.errors.push(error);
        } finally {
          this.stats[id].executed++;
          if (--this.outstanding === 0) for (const wake of this.sleepers.splice(0)) wake();
        }
        continue;
      }
      if (this.outstanding === 0) return; // nothing queued or running anywhere: done
      await new Promise<void>((resolve) => this.sleepers.push(resolve));
    }
  }

  private steal(thief: number): Job | undefined {
    const start = Math.floor(this.random() * this.workers);
    for (let k = 0; k < this.workers; k++) {
      const victim = (start + k) % this.workers;
      if (victim === thief) continue;
      const job = this.deques[victim].stealTop();
      if (job) {
        this.stats[thief].stolen++;
        return job;
      }
    }
    return undefined;
  }
}
```

الزحف نفسه عمل تكراري. تولّد كل صفحة فئة عملًا لكل فئة فرعية وعملًا لكل منتج، ويتولى المجدول من يشغّل ماذا.

```typescript
interface CategoryPage { id: string; childCategoryIds: string[]; productIds: string[] }

declare function fetchCategory(id: string): Promise<CategoryPage>;
declare function reindexProduct(productId: string): Promise<void>;

let reindexed = 0;

const crawl = (categoryId: string): Job => async (spawn) => {
  const page = await fetchCategory(categoryId);
  for (const childId of page.childCategoryIds) spawn(crawl(childId));
  for (const productId of page.productIds) {
    spawn(async () => {
      await reindexProduct(productId);
      reindexed++;
    });
  }
};

const scheduler = new WorkStealingScheduler(8);
const stats = await scheduler.run(["electronics", "home", "garden", "toys"].map(crawl));

console.log(`reindexed ${reindexed} products`);
console.table(stats); // a high "stolen" count on one worker shows it helped with Electronics
```

أربعة جذور لثمانية عمال ستترك نصف العمال خاملين تحت الإسناد الثابت. وهنا يسرق العمال الخاملون فورًا أقدم الأعمال من المشغولين، وهي زحوف فئات فرعية، فخلال بضع عمليات جلب يكون الثمانية كلهم مشغولين ويبقون كذلك حتى آخر منتج. ولا يزال كل عامل يعمل بالعمق أولًا على طابوره، ما يبقي عدد أعمال المنتجات المعلقة صغيرًا.

## متى تستخدمه

- حين تولّد المهام مهامًا فرعية ديناميكيًا: فرّق تسد التكراري، واجتياز الأشجار والرسوم، والزواحف، والمترجمات، وأنظمة البناء.
- حين تتفاوت كلف المهام كثيرًا ولا يمكن توقعها، فيترك التقسيم الثابت العمال خاملين.
- حين ستتنافس أنوية كثيرة على طابور مشترك واحد.
- حين تبني أو تختار بيئة تشغيل مهام عامة الغرض يجب أن تؤدي جيدًا بلا ضبط لكل عبء عمل.

## متى لا تستخدمه

- حين تكون المهام متجانسة ومعروفة مسبقًا. فالتقسيم الثابت أو الحلقة المتوازية البسيطة أرخص وأسهل في التفكير.
- حين تصل المهام من الخارج (طلبات HTTP، ورسائل الطوابير) بدلًا من أن تولّدها مهام جارية. فالطابور المشترك مع [المستهلكون المتنافسون](../المستهلكون-المتنافسون/) أو [مجمّع الخيوط](../مجمّع-الخيوط/) أبسط، ونادرًا ما يكون التنافس عنق الزجاجة بمعدلات الطلبات.
- حين يجب أن تعمل المهام بترتيب عام صارم أو بالأولوية. فالسرقة تعيد ترتيب التنفيذ؛ استخدم طابور أولويات أو طابورًا مرتبًا واحدًا.
- حين تكون المهام مثبتة بموارد (وحدة معالجة رسومات، أو مقبس محدد، أو عدة أدوات واجهة مرتبطة بخيط) ولا تستطيع العمل على أي عامل.
- حين يكون لديك حفنة عمال ومهام خشنة. فالآلية تكلف أكثر من عدم التوازن.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| موازنة حمل تلقائية للعمل غير المنتظم والديناميكي | الطوابير مزدوجة الطرفين المتزامنة دقيقة؛ والنسخ الصحيحة الخالية من الأقفال تحتاج ترتيب ذاكرة حذرًا |
| نادرًا ما يتزامن المالكون؛ ولا يظهر التنافس إلا حين يخمل أحد | ترتيب التنفيذ غير حتمي، ما يعقّد التصحيح |
| يبقي التنفيذ المحلي بـLIFO الذواكر المؤقتة دافئة والذاكرة محدودة | تفقد المهام المسروقة المحلية وقد تلمس ذاكرة بعيدة |
| فعال بإثبات لحسابات التفرع والضم | يهدر العمال الخاملون الدائرون على محاولات السرقة المعالج ما لم يُركنوا |
| لا عنق زجاجة مركزي مع نمو عدد الأنوية | لا أولوية عامة ولا عدالة بين المهام |

التوتر المحوري بين المحلية والتوازن. تشغيل مهامك بالعمق أولًا أكفأ ما يستطيعه عامل، والسرقة تكسر تلك المحلية عمدًا لإصلاح عدم التوازن. وتحل سرقة العمل التوتر بجعل السرقة نادرة وكبيرة: يأخذ السارقون الأقدم والأكبر، فتشتري كل سرقة امتدادًا طويلًا من العمل المحلي. وحين تصبح السرقة متكررة، يعني ذلك عادةً أن المهام صغيرة جدًا أو أن عبء العمل مسطح جدًا ليستفيد منها.

## ملاحظات التنفيذ

- **استخدم طابورًا مُثبتًا.** طابور Chase-Lev الدائري هو التصميم القياسي الخالي من الأقفال؛ والتنفيذات الصحيحة لنماذج الذاكرة الضعيفة دقيقة، ففضّل مكتبة أو بيئة تشغيل على كتابة خاصتك.
- **اركن العمال الخاملين.** الدوران على السرقات الفاشلة يحرق المعالج. تحاول المجدولات الحقيقية بضع جولات من السرقة، ثم تنام، وتُوقظ حين يظهر عمل جديد، كـ`sleepers` في المثال.
- **اكتشف الإنهاء بشكل صحيح.** عُدّ المهام المصطفة زائد العاملة، كما يفعل `outstanding`، أو استخدم عداد مراحل. فالتحقق فقط من فراغ كل الطوابير يفوّت المهام العاملة التي على وشك توليد أبناء.
- **اسرق النصف، أحيانًا.** تسرق بعض بيئات التشغيل نصف طابور الضحية دفعة واحدة لتقليل عدد السرقات لأعباء العمل المسطحة.
- **انتبه للضم.** في بيئات تشغيل التفرع والضم ينبغي أن يشغّل العامل الذي ينتظر ابنًا مهامًا أخرى (مهامه أو مسروقة) أثناء انتظاره، بدلًا من حجب الخيط.
- **قِس السرقات.** عدادات لكل عامل للمهام المنفذة والمسروقة، مثل `WorkerStats` هنا، تُظهر بسرعة إن كان العمل دقيق الحبيبات جدًا أو موزعًا بشكل رديء.

## استخدامات معروفة

- Cilk وOpenCilk، لغتا البحث اللتان طُورت فيهما سرقة العمل وحُللت.
- `ForkJoinPool` في Java، الذي يعمل أيضًا منفذًا افتراضيًا للتيارات المتوازية وطرق `CompletableFuture` اللاتزامنية.
- مجمّع خيوط .NET، الذي يعطي كل خيط عامل طابورًا محليًا ويتيح للخيوط الخاملة السرقة من الأخرى.
- مجدول بيئة تشغيل Go، حيث لكل معالج منطقي طابور تشغيل محلي من goroutines وتسرق المعالجات الخاملة من الأخرى.
- Tokio، بيئة التشغيل اللاتزامنية لـRust، الذي يستخدم مجدوله متعدد الخيوط طوابير لكل عامل مع السرقة.
- Rayon لـRust وIntel oneTBB لـC++.

## أنماط ذات صلة

- [التفرع والضم](../التفرع-والضم/): بنية البرنامج التي تجدولها سرقة العمل على أفضل وجه؛ التفرع والضم هو *ما* يعمل بالتوازي، وسرقة العمل *أين* و*متى*.
- [مجمّع الخيوط](../مجمّع-الخيوط/): مجموعة عمال قابلين لإعادة الاستخدام؛ والمجمّع بطابور مشترك واحد هو بديل مشاركة العمل.
- [المنتج والمستهلك](../المنتج-والمستهلك/): مخزن مشترك بين المنتجين والمستهلكين، وهو بالضبط الطابور المركزي الذي تتجنبه سرقة العمل.
- [المستهلكون المتنافسون](../المستهلكون-المتنافسون/): موازنة الحمل عبر العمليات أو الآلات عبر طابور رسائل مشترك.
- [المخزن الحلقي](../المخزن-الحلقي/): المصفوفة الدائرية خلف طوابير Chase-Lev و`WorkDeque` في المثال.
- [التزامن المهيكل](../التزامن-المهيكل/): نطاقات تملك المهام المولّدة، التي كثيرًا ما تنفذها بيئات تشغيل سرقة العمل.
- [الحاجز](../الحاجز/): بديل قائم على المراحل ينتظر فيه العمال بعضهم بدلًا من مشاركة العمل.

## المراجع وقراءات إضافية

- Robert D. Blumofe وCharles E. Leiserson، «Scheduling Multithreaded Computations by Work Stealing»، *Journal of the ACM*، 46(5)، 1999. <https://doi.org/10.1145/324133.324234>
- Matteo Frigo وCharles E. Leiserson وKeith H. Randall، «The Implementation of the Cilk-5 Multithreaded Language»، Proceedings of the ACM SIGPLAN Conference on Programming Language Design and Implementation (PLDI)، 1998. <https://doi.org/10.1145/277650.277725>
- David Chase وYossi Lev، «Dynamic Circular Work-Stealing Deque»، Proceedings of the ACM Symposium on Parallelism in Algorithms and Architectures (SPAA)، 2005. <https://doi.org/10.1145/1073970.1073974>
- Nimar S. Arora وRobert D. Blumofe وC. Greg Plaxton، «Thread Scheduling for Multiprogrammed Multiprocessors»، Proceedings of the ACM Symposium on Parallel Algorithms and Architectures (SPAA)، 1998.
- F. Warren Burton وM. Ronan Sleep، «Executing Functional Programs on a Virtual Tree of Processors»، Proceedings of the Conference on Functional Programming Languages and Computer Architecture، 1981.
- Maurice Herlihy وNir Shavit وVictor Luchangco وMichael Spear، *The Art of Multiprocessor Programming*، الطبعة الثانية، Morgan Kaufmann، 2020.
- Carl Lerche، «Making the Tokio scheduler 10x faster»، مدونة Tokio، 2019. <https://tokio.rs/blog/2019-10-scheduler>
- Oracle، توثيق Java SE 21 API، «ForkJoinPool». <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/util/concurrent/ForkJoinPool.html>
- ويكيبيديا، «Work stealing». <https://en.wikipedia.org/wiki/Work_stealing>
