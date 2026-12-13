---
title: الذاكرة المعاملاتية البرمجية
slug: الذاكرة-المعاملاتية-البرمجية
category: concurrency
kind: pattern
summary: جمّع قراءات الذاكرة المشتركة وكتاباتها في معاملات تُثبَّت ذريًا أو تُعاد، بدلًا من حماية الذاكرة بالأقفال.
aliases:
  - الذاكرة المعاملاتية البرمجية
  - STM
  - الذاكرة المعاملاتية
  - Software Transactional Memory
  - Transactional memory
tags:
  - concurrency
  - transactions
  - lock-free
  - composability
related:
  - التحكم-المتفائل-في-التزامن
  - كائن-المراقب
  - قفل-القراءة-والكتابة
  - نموذج-الممثلين
  - النسخ-عند-الكتابة
  - وحدة-العمل
  - العمليات-التسلسلية-المتواصلة
---
# الذاكرة المعاملاتية البرمجية

## ملخص

تجلب الذاكرة المعاملاتية البرمجية (STM) معاملات بأسلوب قواعد البيانات إلى المتغيرات العادية في الذاكرة. تغلّف كتلة شيفرة في `atomically`، وتقرأ متغيرات معاملاتية خاصة وتكتبها داخلها، وتجعل بيئة التشغيل الكتلة كلها تبدو حادثة في لحظة واحدة. وإن غيّرت معاملة أخرى شيئًا قرأته، تُتراجع معاملتك وتُعاد، فلا تكتب قفلًا أبدًا وتتركب العمليات الذرية الصغيرة في أكبر.

## أسماء أخرى

STM. والذاكرة المعاملاتية (TM) المصطلح الجامع الذي يغطي أيضًا التنفيذات العتادية مثل Transactional Synchronization Extensions (TSX) من Intel.

## الغرض

السماح للمبرمجين بالتصريح بالعمليات التي يجب أن تكون ذرية، وترك بيئة التشغيل تشغّلها بالتزامن، وتكتشف التعارضات، وتعيد المحاولة، حتى تتركب الشيفرة المتزامنة الصحيحة كما تتركب الشيفرة التسلسلية.

## المشكلة

تتتبع خدمة تذاكر المقاعد لكل فعالية ومحفظة مدفوعة مسبقًا لكل عميل. يجب أن يخصم شراء التذاكر من المحفظة ويأخذ المقاعد معًا: لا أحدهما بلا الآخر أبدًا. ويفعل الاسترداد العكس، وينقل التحويل المقاعد بين فعاليتين حين يُعاد جدولة عرض.

مع الأقفال، تحتاج كل عملية من تلك أخذ عدة أقفال. إن قفلت `buy` المحفظة ثم الفعالية، وقفلت `reschedule` الفعالية ثم المحفظة، قد يتجمد استدعاءان متزامنان [جمودًا](https://en.wikipedia.org/wiki/Deadlock). تصلح ذلك بترتيب أقفال عام، يجب أن يتذكره كل مطور إلى الأبد. والأسوأ أن الأقفال لا تتركب: لديك `debit` صحيحة آمنة للخيوط و`takeSeats` صحيحة آمنة للخيوط، لكن استدعاء إحداهما بعد الأخرى ليس ذريًا، ولا سبيل لجمعهما دون فتح كلتيهما وإعادة كتابة قفلهما.

توجد المسألة نفسها في الشيفرة اللاتزامنية أحادية الخيط. فالشراء الذي يقرأ المحفظة، وينتظر بـ`await` عرض سعر رسوم، ثم يكتب الرصيد الجديد قد يتداخل مع شراء آخر عند `await`، فيضيع خصم واحد.

## السياق والقوى المؤثرة

- **الذرية عبر عدة متغيرات.** تمتد ثوابت العمل عبر أكثر من قطعة حالة.
- **الأقفال لا تتركب.** عمليتان صحيحتان قائمتان على الأقفال مجتمعتين ليستا صحيحتين تلقائيًا، وترتيب الأقفال اصطلاح عام غير مفروض.
- **الأقفال الخشنة تقتل التزامن.** القفل الكبير الواحد آمن ويسلسل كل شيء.
- **التعارضات نادرة عادةً.** تلمس معظم العمليات المتزامنة بيانات مختلفة.
- **انتظار شرط شائع.** «احجب حتى تتوفر مقاعد» صعب التعبير عنه بشكل صحيح بالأقفال ومتغيرات الشرط.
- **لا يمكن التراجع عن الآثار الجانبية.** لا تستطيع بيئة التشغيل التراجع عن أي شيء يغادر الذاكرة (الإدخال والإخراج، واستدعاءات الشبكة).

## الحل

استبدل المتغيرات المشتركة القابلة للتغيير بمتغيرات معاملاتية (TVars، أو refs) ولا تسمح بلمسها إلا داخل معاملة.

1. تسجّل المعاملة كل متغير تقرؤه، مع الإصدار الذي رأته، في **مجموعة قراءة**، وتخزّن كل كتابة في **مجموعة كتابة** دون لمس الذاكرة المشتركة.
2. عند التثبيت، **تتحقق** بيئة التشغيل: يجب أن يكون لكل متغير في مجموعة القراءة لا يزال الإصدار الذي رأته المعاملة. إن كان كذلك، تنشر مجموعة الكتابة ذريًا وتزيد الإصدارات. وإن لم يكن، تتخلص من مجموعة الكتابة وتعيد تشغيل المعاملة من البداية.
3. تستطيع المعاملة استدعاء **retry** لتقول «الحالة ليست مناسبة لي بعد». فتتخلى عنها بيئة التشغيل ولا تعيد تشغيلها إلا بعد أن يتغير أحد المتغيرات التي قرأتها، ما يحل محل متغيرات الشرط.

المشاركون:

- **المتغير المعاملاتي**: يحمل قيمة ورقم إصدار.
- **المعاملة**: مجموعة القراءة، ومجموعة الكتابة، وإصدار اللقطة الذي بدأت منه.
- **الكتلة الذرية**: الشيفرة التي تعمل معاملةً وقد تُعاد مرات كثيرة.
- **بيئة التشغيل**: تؤدي التحقق، والتثبيت، ومعالجة التعارض، والإيقاظات لـretry.

هذا [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) مطبقًا على الذاكرة، بدعم لغوي. وما تضيفه STM هو التركيب: أي دالة تأخذ معاملة يمكن استدعاؤها من أي أخرى، ويُثبَّت العمل المجتمع واحدًا. وأظهر Tim Harris وSimon Marlow وSimon Peyton Jones وMaurice Herlihy في 2005 كيف يجعل `retry` و`orElse` حتى العمليات الحاجبة قابلة للتركيب.

## البنية

```mermaid
flowchart TD
    Start([atomically]) --> Run[run block: reads logged, writes buffered]
    Run --> Retry{called retry?}
    Retry -- yes --> Wait[wait until a variable in the read set changes]
    Wait --> Start
    Retry -- no --> Validate{read set unchanged?}
    Validate -- no --> Start
    Validate -- yes --> Commit[publish write set, bump versions, wake waiters]
    Commit --> Done([return result])
```

تشغّل كل محاولة الكتلة مقابل لقطة متسقة، مسجّلة القراءات ومخزّنة الكتابات. وإن طلبت الكتلة إعادة المحاولة، تركنها بيئة التشغيل حتى يتغير شيء قرأته. وإلا تتحقق بيئة التشغيل من مجموعة القراءة. ويعيد التعارض المعاملة إلى البداية بلقطة جديدة؛ وتتيح مجموعة قراءة نظيفة للكتابات المخزنة أن تصبح مرئية دفعة واحدة.

## مثال

تستخدم STM المضغوطة هذه ساعة إصدار عامة، بروح خوارزمية Transactional Locking II (TL2). في JavaScript تعمل خطوة التثبيت تزامنيًا، فهي ذرية على حلقة الأحداث بلا أي أقفال. وتأتي التعارضات المثيرة من معاملات تمتد عبر نقاط `await`.

```typescript
let globalClock = 0;

export class TVar<T> {
  version = 0;
  readonly waiters = new Set<() => void>();
  constructor(public value: T) {} // touch only through a Transaction
}

class ConflictSignal extends Error {}
class RetrySignal extends Error {}

export class Transaction {
  private readonly readVersion = globalClock;
  private readonly reads = new Map<TVar<unknown>, number>();
  private readonly writes = new Map<TVar<unknown>, unknown>();

  read<T>(tvar: TVar<T>): T {
    if (this.writes.has(tvar)) return this.writes.get(tvar) as T;
    // Changed since we started: reading it would mix two snapshots.
    if (tvar.version > this.readVersion) throw new ConflictSignal();
    this.reads.set(tvar, tvar.version);
    return tvar.value;
  }

  write<T>(tvar: TVar<T>, value: T): void {
    this.writes.set(tvar, value);
  }

  modify<T>(tvar: TVar<T>, change: (current: T) => T): void {
    this.write(tvar, change(this.read(tvar)));
  }

  retry(): never {
    throw new RetrySignal();
  }

  commit(): boolean {
    for (const [tvar, seen] of this.reads) if (tvar.version !== seen) return false;
    if (this.writes.size === 0) return true;
    const writeVersion = ++globalClock;
    const toWake = new Set<() => void>();
    for (const [tvar, value] of this.writes) {
      tvar.value = value;
      tvar.version = writeVersion;
      tvar.waiters.forEach((w) => toWake.add(w));
    }
    toWake.forEach((wake) => wake());
    return true;
  }

  waitForChange(signal?: AbortSignal): Promise<void> {
    if (this.reads.size === 0) throw new Error("retry() without reads would wait forever");
    return new Promise((resolve, reject) => {
      const vars = [...this.reads.keys()];
      const cleanup = () => {
        vars.forEach((v) => v.waiters.delete(wake));
        signal?.removeEventListener("abort", onAbort);
      };
      const wake = () => { cleanup(); resolve(); };
      const onAbort = () => { cleanup(); reject(signal?.reason); };
      if ([...this.reads].some(([v, seen]) => v.version !== seen)) return resolve();
      vars.forEach((v) => v.waiters.add(wake));
      signal?.addEventListener("abort", onAbort, { once: true });
    });
  }
}

export async function atomically<T>(
  block: (tx: Transaction) => T | Promise<T>,
  options: { maxConflicts?: number; signal?: AbortSignal } = {},
): Promise<T> {
  const maxConflicts = options.maxConflicts ?? 100;
  for (let conflicts = 0; conflicts < maxConflicts; ) {
    options.signal?.throwIfAborted();
    const tx = new Transaction();
    try {
      const result = await block(tx);
      if (tx.commit()) return result;
      conflicts++;
    } catch (error) {
      if (error instanceof ConflictSignal) conflicts++;
      else if (error instanceof RetrySignal) await tx.waitForChange(options.signal);
      else throw error; // business error: abort, nothing was written
    }
  }
  throw new Error(`transaction gave up after ${maxConflicts} conflicts`);
}
```

تأخذ العمليات الصغيرة معاملة وتتركب بحرية. `buyTickets` ذرية لأن المساعدين كليهما يعملان داخل المعاملة نفسها، ولا يعرف أيٌّ منهما أو يهتم.

```typescript
class InsufficientFundsError extends Error {}
class SoldOutError extends Error {}

function debit(tx: Transaction, wallet: TVar<number>, cents: number): void {
  const balance = tx.read(wallet);
  if (balance < cents) throw new InsufficientFundsError(`balance ${balance} < ${cents}`);
  tx.write(wallet, balance - cents);
}

function takeSeats(tx: Transaction, seats: TVar<number>, count: number): void {
  const available = tx.read(seats);
  if (available < count) throw new SoldOutError(`only ${available} seats left`);
  tx.write(seats, available - count);
}

const wallets = new Map([["cus_77", new TVar(20_000)], ["cus_91", new TVar(9_000)]]);
const concertSeats = new TVar(2);
const priceCents = 4_500;

async function buyTickets(customerId: string, count: number): Promise<number> {
  const wallet = wallets.get(customerId);
  if (!wallet) throw new Error(`unknown customer ${customerId}`);
  return atomically(async (tx) => {
    takeSeats(tx, concertSeats, count);
    const feeCents = await quoteServiceFee(count); // must be a pure, repeatable read
    const total = count * priceCents + feeCents;
    debit(tx, wallet, total);
    return total;
  });
}

// Waits (without polling) until a refund or a new release frees seats.
function waitForSeats(tx: Transaction, minimum: number): void {
  if (tx.read(concertSeats) < minimum) tx.retry();
}

const results = await Promise.allSettled([buyTickets("cus_77", 2), buyTickets("cus_91", 2)]);
// One purchase commits; the other reruns, sees 0 seats, and rejects with SoldOutError.

declare function quoteServiceFee(ticketCount: number): Promise<number>;
```

يقرأ الشراءان كلاهما `concertSeats` عند الإصدار 0 ثم يتوقفان عند عرض سعر الرسوم. ويثبّت أول من يستأنف ويزيد الإصدار. ويخفق الثاني في التحقق، ويُعاد مقابل اللقطة الجديدة، ويرمي `SoldOutError`، تاركًا المحفظة دون مساس. ويستطيع عامل قائمة انتظار استدعاء `atomically((tx) => { waitForSeats(tx, 2); takeSeats(tx, concertSeats, 2); })` والنوم حتى تظهر مقاعد.

## متى تستخدمه

- حين يجب أن تتغير عدة متغيرات مشتركة معًا، وتركيبات العمليات مفتوحة.
- حين يكون التنافس منخفضًا إلى متوسط: تعمل معاملات كثيرة بالتزامن، لكنها نادرًا ما تلمس المتغيرات نفسها.
- حين تحتاج حجبًا قابلًا للتركيب، مثل «خذ من هذا الطابور، أو من ذاك»، وهو محرج بالأقفال ومتغيرات الشرط.
- حين يكون للغتك أو بيئة تشغيلك دعم STM ناضج، مثل Haskell، أو Clojure، أو مكتبات Scala.
- حين تهم الصحة وقابلية الصيانة أكثر من اعتصار آخر نانوثانية.

## متى لا تستخدمه

- حين يجب أن تؤدي المعاملات إدخالًا وإخراجًا، أو ترسل رسائل، أو تستدعي خدمات خارجية بآثار جانبية. فتلك لا يمكن التراجع عنها، وستكررها إعادة التشغيل.
- حين تكون متغيرات قليلة ساخنة جدًا. فالتعارضات المستمرة تسبب إعادات تشغيل متكررة، وعملًا مهدرًا، و[تضورًا](https://en.wikipedia.org/wiki/Starvation_(computer_science)) محتملًا للمعاملات الطويلة؛ والقفل أو المالك الواحد، كما في [نموذج الممثلين](../نموذج-الممثلين/)، يعمل أفضل.
- حين تكون الحالة مملوكة لخيط واحد أو ممثل واحد على أي حال. فتمرير الرسائل يتجنب المشاركة كليًا.
- حين لا STM لبيئة تشغيلك وستصنع خاصتك للإنتاج. فالدقائق (العتامة، واستعادة الذاكرة، والعدالة) كبيرة.
- حين تعيش البيانات في قاعدة بيانات. استخدم معاملات قاعدة البيانات أو [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/) على الصفوف، لا طبقة في الذاكرة قد تخالفها.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا جمود من ترتيب الأقفال | عمل مهدر حين تتعارض المعاملات وتُعاد |
| تتركب العمليات الذرية في عمليات ذرية أكبر | لا إدخال وإخراج ولا آثار جانبية لا رجعة فيها داخل المعاملات |
| يعطي `retry` حجبًا بلا متغيرات شرط | عبء مسك دفاتر مع كل قراءة وكتابة |
| يعمل قراء وكتّاب البيانات المنفصلة بالتوازي التام | قد تتضور المعاملات الطويلة تحت التنافس |
| تنص الشيفرة على ما يجب أن يكون ذريًا، لا كيف يُقفل | الأداء أصعب توقعًا منه مع الأقفال |

التوتر المحوري بين قابلية التركيب وقابلية التوقع. تعطيك الأقفال تحكمًا دقيقًا في الكلفة والترتيب، وتتفكك حين تحاول جمعها. وتعطيك STM التركيب والتحرر من الجمود، وفي المقابل تقبل إعادات تشغيل تعتمد كلفتها على تنافس لا تراه في الشيفرة. وتتألق STM في اللغات التي تستطيع فرض قاعدة «لا آثار جانبية داخل المعاملة»، ولهذا جعلها نظام أنواع Haskell، حيث لا تستطيع أفعال `STM` أداء `IO`، ناجحة جدًا هناك.

## ملاحظات التنفيذ

- **أبقِ المعاملات قصيرة ونقية.** أدِّ الإدخال والإخراج قبلها أو بعدها. وإن اضطررت لقراءة بيانات خارجية بالداخل، كما يفعل عرض سعر الرسوم، فاجعلها متساوية القوة وتقبّل أنها قد تعمل عدة مرات.
- **اضمن لقطات متسقة.** المعاملة التي ترى نصف كتابات أخرى قد تدور إلى الأبد أو تقسم على صفر قبل أن يلتقطها التحقق. وتوفر ساعة إصدار عامة، كما في المثال، هذه الخاصية، المسماة العتامة (opacity).
- **خزّن قيمًا غير قابلة للتغيير.** يمكن تغيير `TVar` يحمل كائنًا قابلًا للتغيير دون أن تلاحظ بيئة التشغيل. ادمج مع [النسخ عند الكتابة](../النسخ-عند-الكتابة/) أو البيانات غير القابلة للتغيير.
- **قيّد إعادات التشغيل وأضف تراجعًا.** تحت التنافس، تراجع بين المحاولات وأظهر خطأً واضحًا بعد تعارضات كثيرة جدًا.
- **انتبه للهجين.** خلط حالة محمية بـSTM مع حالة محمية بالأقفال أو غير محمية يعيد إدخال السباقات التي أزلتها.
- **اختبر بتعارضات مفروضة.** أدخل نقاط `await` أو تأخيرات عشوائية بين القراءات والتثبيت لجعل إعادات التشغيل تحدث في الاختبارات.

## استخدامات معروفة

- يشحن Glasgow Haskell Compiler (GHC) الـSTM في حزمة `stm`، مع `TVar` و`retry` و`orElse`.
- تنفذ refs و`dosync` في Clojure STM متعددة الإصدارات للتغييرات المنسقة لعدة مراجع.
- توفر ZIO وCats Effect مكتبات STM لـScala.
- نفذت معالجات Intel TSX وIBM POWER ذاكرة معاملاتية عتادية، واستخدمتها بعض بيئات التشغيل لإسقاط الأقفال.
- نقل الباحثون STM إلى C++ وJava و.NET؛ وأُوقف STM.NET التجريبي من Microsoft، وهذا بحد ذاته نقطة بيانات مفيدة عن الصعوبة في اللغات غير النقية.

## أنماط ذات صلة

- [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/): مخطط القراءة والتحقق والكتابة العام الذي تطبقه STM على متغيرات الذاكرة.
- [كائن المراقب](../كائن-المراقب/): البديل القائم على الأقفال الذي يحمي كائنًا واحدًا في كل مرة ولا يتركب عبر الكائنات.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): يحسّن تزامن القراءة لمورد واحد، لكنه لا يزال يتطلب ترتيب الأقفال عبر عدة موارد.
- [نموذج الممثلين](../نموذج-الممثلين/): يتجنب الذاكرة المشتركة كليًا بإعطاء كل قطعة حالة مالكًا واحدًا.
- [العمليات التسلسلية المتواصلة](../العمليات-التسلسلية-المتواصلة/): ينسّق عبر القنوات بدلًا من المتغيرات المشتركة.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): يبقي القيم المخزنة في المتغيرات المعاملاتية غير قابلة للتغيير بأمان.
- [وحدة العمل](../وحدة-العمل/): النظير المؤسسي الذي يخزّن التغييرات على كائنات المجال ويثبّتها معًا في قاعدة بيانات.

## المراجع وقراءات إضافية

- Nir Shavit وDan Touitou، «Software Transactional Memory»، *Proceedings of the 14th ACM Symposium on Principles of Distributed Computing (PODC)*، 1995. <https://doi.org/10.1145/224964.224987>
- Tim Harris وSimon Marlow وSimon Peyton Jones وMaurice Herlihy، «Composable Memory Transactions»، *Proceedings of the 10th ACM SIGPLAN Symposium on Principles and Practice of Parallel Programming (PPoPP)*، 2005. <https://doi.org/10.1145/1065944.1065952>
- Maurice Herlihy وJ. Eliot B. Moss، «Transactional Memory: Architectural Support for Lock-Free Data Structures»، *Proceedings of the 20th Annual International Symposium on Computer Architecture (ISCA)*، 1993. <https://doi.org/10.1145/165123.165164>
- Dave Dice وOri Shalev وNir Shavit، «Transactional Locking II»، *Distributed Computing (DISC 2006)*، Lecture Notes in Computer Science 4167، Springer، 2006.
- Simon Peyton Jones، «Beautiful Concurrency»، في Andy Oram وGreg Wilson (محرران)، *Beautiful Code*، O'Reilly، 2007.
- Maurice Herlihy وNir Shavit، *The Art of Multiprocessor Programming*، Morgan Kaufmann، 2008. يتضمن فصلًا عن الذاكرة المعاملاتية.
- Calin Cascaval وزملاؤه، «Software Transactional Memory: Why Is It Only a Research Toy?»، *ACM Queue*، 2008.
- توثيق حزمة `stm` في Haskell. <https://hackage.haskell.org/package/stm>
- توثيق Clojure، «Refs and Transactions». <https://clojure.org/reference/refs>
- ويكيبيديا، «Software transactional memory». <https://en.wikipedia.org/wiki/Software_transactional_memory>
