---
title: كائن المراقب
slug: كائن-المراقب
category: concurrency
kind: pattern
summary: اجعل كائنًا آمنًا للمستدعين المتزامنين بترك واحد منهم فقط يشغّل طرقه في كل مرة، مع متغيرات شرط للمستدعين الذين يجب أن ينتظروا تغير حالة الكائن.
aliases:
  - كائن المراقب
  - الكائن السلبي الآمن للخيوط
  - المراقب
  - Monitor Object
  - Thread-Safe Passive Object
  - Monitor
tags:
  - concurrency
  - synchronization
  - posa2
  - condition-variables
related:
  - الكائن-النشط
  - القفل-المحدود-النطاق
  - الواجهة-الآمنة-للخيوط
  - التعليق-المحروس
  - المنتج-والمستهلك
  - قفل-القراءة-والكتابة
  - التراجع-الفوري
---
# كائن المراقب

## ملخص

يجمع كائن المراقب الحالة المشتركة مع القفل الذي يحميها والشروط التي يستطيع المستدعون انتظارها. تأخذ كل طريقة عامة قفل الكائن عند الدخول وتحرره عند الخروج، فيكون مستدعٍ واحد على الأكثر داخل الكائن في كل مرة. وحين لا يستطيع مستدعٍ المتابعة (المخزن المؤقت ممتلئ، ولا مورد حر)، ينتظر على شرط، ما يحرر القفل حتى تُشير طريقة أخرى إلى أن الحالة تغيرت.

## أسماء أخرى

الكائن السلبي الآمن للخيوط (Thread-Safe Passive Object)، من POSA2. والبنية اللغوية الكامنة هي ببساطة [المراقب](https://en.wikipedia.org/wiki/Monitor_(synchronization))، وطرق `synchronized` في Java مع `wait` و`notify` أشهر تنفيذ.

## الغرض

مزامنة تنفيذ الطرق المتزامن حتى لا تعمل إلا طريقة واحدة داخل كائن في كل مرة، وترك الطرق تجدول تنفيذها تعاونيًا بانتظار تغييرات حالة الكائن والإشارة إليها.

## المشكلة

لمركز توزيع ستة أرصفة تحميل. تصل شاحنات من عدة ناقلين طوال اليوم، وتسند خدمة إدارة الساحة لكل شاحنة رصيفًا. وتكشف الخدمة `acquireDock(truckId)` و`releaseDock(dockId)`. وتُكتب كل إسناد أيضًا إلى سجل تدقيق، لأن عقود الناقلين تحاسب على وقت الانتظار.

احتفظ الإصدار الأول بمجموعة الأرصفة الحرة وفحصها في كل طريقة. وتحت الحمل ساء بطريقتين. حصلت شاحنتان أحيانًا على الرصيف نفسه، لأن الإسناد قرأ المجموعة الحرة، وانتظر كتابة التدقيق، وعندها فقط أزال الرصيف؛ وعمل طلب آخر في تلك الفجوة. والشاحنات التي وصلت والساحة ممتلئة حصلت على خطأ، فأعاد التطبيق المستدعي المحاولة كل بضع ثوانٍ، مالئًا السجلات ومعطيًا الشاحنات اللاحقة فرصة لتخطي الدور.

تحتاج شيئين: الإقصاء المتبادل، حتى يحدث الفحص والتحديث خطوةً واحدة، وطريقة لينتظر مستدعٍ حتى يتحرر رصيف دون دوران. وقد أخفق نشر الأقفال عبر المستدعين («تذكّر قفل الساحة قبل استدعاء هذه الطرق الثلاث») من قبل؛ فالحماية مكانها الكائن.

## السياق والقوى المؤثرة

- **مستدعون كثيرون، وقطعة حالة مشتركة واحدة.** تتطلب الصحة ألا تتداخل انتقالات الحالة.
- **ينبغي ألا يحتاج المستدعون معرفة القفل.** فإن وجب أن يقفل كل مستدعٍ بشكل صحيح، فسيخفق أحدهم.
- **بعض المستدعين يجب أن ينتظروا تغيير حالة** سيسببه مستدعٍ آخر، وينبغي أن يناموا بدلًا من الاستطلاع.
- **يجب ألا يحمل الانتظار القفل،** وإلا لا يستطيع أحد غيرهم إجراء التغيير المنتظر.
- **العمل داخل كل طريقة قصير،** والمستدعون راضون بتشغيله على خيطهم بدلًا من تسليمه.

## الحل

اجعل الكائن نفسه مسؤولًا عن المزامنة. ومشاركوه:

- **كائن المراقب**: الفئة ذات الحالة المشتركة والطرق العامة. وهو سلبي؛ لا خيط له ويعمل في خيط أي مستدعٍ يستدعيه.
- **الطرق المتزامنة**: تأخذ كلٌّ منها قفل المراقب عند الدخول وتحرره عند كل مسار خروج، بما فيها الاستثناءات.
- **قفل المراقب**: قفل [إقصاء متبادل](https://en.wikipedia.org/wiki/Mutual_exclusion)، واحد لكل كائن، يسلسل الطرق المتزامنة.
- **شروط المراقب**: [متغيرات شرط](https://en.wikipedia.org/wiki/Condition_variable) مرتبطة بالقفل. تحرر `wait()` القفل ذريًا وتعلّق المستدعي؛ وتوقظ `signal()` منتظرًا واحدًا وتوقظ `broadcast()` كلهم. ويستعيد المستدعي المستيقظ القفل قبل أن يتابع.

انتظر دائمًا في حلقة تعيد فحص الشرط. تتبع معظم المراقبات الحقيقية دلالات «Mesa»: الإشارة تلميح بأن الحالة ربما تغيرت، وحين يستعيد المنتظر القفل، قد يكون مستدعٍ آخر غيّرها مجددًا. وسلّمت مراقبات Hoare الأصلية القفل مباشرة إلى المنتظر المستيقظ، ما ضمن أن الشرط لا يزال قائمًا، لكن هذا نادرًا ما تحصل عليه اليوم.

## البنية

```mermaid
sequenceDiagram
    participant T1 as Truck A caller
    participant M as LoadingDocks monitor
    participant T2 as Truck B caller
    T1->>M: acquireDock() (lock)
    Note over M: no dock free
    M-->>M: dockFreed.wait() releases lock
    T2->>M: releaseDock(3) (lock)
    M-->>M: dockFreed.signal()
    M-->>T2: return (unlock)
    M-->>M: Truck A reacquires lock, re-checks
    M-->>T1: dock 3 (unlock)
```

تدخل الشاحنة A المراقب، فلا تجد رصيفًا حرًا، وتنتظر على الشرط `dockFreed`، ما يحرر القفل. فتستطيع الشاحنة B حينها الدخول، وتحرير الرصيف 3، والإشارة. وحين تغادر الشاحنة B، تستعيد الشاحنة A القفل، وتعيد فحص الشرط في حلقتها، وتجد الرصيف 3، وتُرجعه. ولا يكون مستدعيان داخل المراقب في وقت واحد في أي لحظة.

## مثال

لـJavaScript خيط واحد لكل حلقة أحداث، فقد تتوقع أن المراقبات غير ضرورية. لكنها تلزم لحظة انتظار طريقة شيئًا في منتصف تغيير حالة، لأن أي `await` يتيح لمستدعين آخرين العمل. يبني هذا المثال قفل مراقب وشرطًا لاتزامنيين، ثم يستخدمهما لتنفيذ أرصفة التحميل.

```typescript
class MonitorLock {
  private held = false;
  private readonly queue: Array<() => void> = [];

  async acquire(): Promise<void> {
    if (!this.held) {
      this.held = true;
      return;
    }
    // Ownership is handed over directly in release(), so no re-check is needed.
    await new Promise<void>((resolve) => this.queue.push(resolve));
  }

  release(): void {
    const next = this.queue.shift();
    if (next) next();
    else this.held = false;
  }
}

class MonitorCondition {
  private readonly waiters: Array<() => void> = [];

  constructor(private readonly lock: MonitorLock) {}

  // Caller must hold the lock. Releases it while waiting, reacquires before returning.
  async wait(): Promise<void> {
    const signaled = new Promise<void>((resolve) => this.waiters.push(resolve));
    this.lock.release();
    await signaled;
    await this.lock.acquire();
  }

  signal(): void {
    this.waiters.shift()?.();
  }

  broadcast(): void {
    for (const wake of this.waiters.splice(0)) wake();
  }
}

abstract class MonitorObject {
  protected readonly lock = new MonitorLock();

  protected async synchronized<T>(body: () => Promise<T> | T): Promise<T> {
    await this.lock.acquire();
    try {
      return await body();
    } finally {
      this.lock.release();
    }
  }
}
```

المساعد `synchronized` هو [القفل المحدود النطاق](../القفل-المحدود-النطاق/): تضمن كتلة `finally` تحرير القفل في كل مسار. والآن كائن المراقب نفسه:

```typescript
interface AuditLog {
  record(event: { type: "assigned" | "released"; dockId: number; truckId: string; at: Date }): Promise<void>;
}

export class LoadingDocks extends MonitorObject {
  private readonly free: number[];
  private readonly occupiedBy = new Map<number, string>();
  private readonly dockFreed = new MonitorCondition(this.lock);
  private readonly allIdle = new MonitorCondition(this.lock);
  private closed = false;

  constructor(dockCount: number, private readonly audit: AuditLog) {
    super();
    this.free = Array.from({ length: dockCount }, (_, i) => i + 1);
  }

  acquireDock(truckId: string): Promise<number> {
    return this.synchronized(async () => {
      while (this.free.length === 0 && !this.closed) {
        await this.dockFreed.wait(); // Mesa semantics: always re-check in a loop
      }
      if (this.closed) throw new Error("yard is closed for the day");
      const dockId = this.free.shift()!;
      this.occupiedBy.set(dockId, truckId);
      // Safe to await while holding the lock: nobody else can see a half-made change.
      await this.audit.record({ type: "assigned", dockId, truckId, at: new Date() });
      return dockId;
    });
  }

  releaseDock(dockId: number): Promise<void> {
    return this.synchronized(async () => {
      const truckId = this.occupiedBy.get(dockId);
      if (truckId === undefined) throw new Error(`dock ${dockId} is not occupied`);
      this.occupiedBy.delete(dockId);
      this.free.push(dockId);
      await this.audit.record({ type: "released", dockId, truckId, at: new Date() });
      this.dockFreed.signal();
      if (this.occupiedBy.size === 0) this.allIdle.broadcast();
    });
  }

  // End of day: refuse new trucks, wake waiters so they fail, wait for docks to empty.
  closeAndDrain(): Promise<void> {
    return this.synchronized(async () => {
      this.closed = true;
      this.dockFreed.broadcast();
      while (this.occupiedBy.size > 0) {
        await this.allIdle.wait();
      }
    });
  }

  snapshot(): Promise<{ free: number; occupied: number }> {
    return this.synchronized(() => ({ free: this.free.length, occupied: this.occupiedBy.size }));
  }
}
```

وقيد الاستخدام، بشاحنات أكثر من الأرصفة:

```typescript
const audit: AuditLog = {
  async record(event) {
    await new Promise((r) => setTimeout(r, 5)); // simulated I/O
    console.log(`${event.type} dock ${event.dockId} for ${event.truckId}`);
  },
};

const docks = new LoadingDocks(2, audit);

async function unloadTruck(truckId: string, minutes: number): Promise<void> {
  const dockId = await docks.acquireDock(truckId); // waits if the yard is full
  try {
    await new Promise((r) => setTimeout(r, minutes * 10)); // compressed time
  } finally {
    await docks.releaseDock(dockId);
  }
}

await Promise.all([
  unloadTruck("TRK-ACME-17", 3),
  unloadTruck("TRK-NORTH-02", 1),
  unloadTruck("TRK-ACME-18", 2), // waits for the first free dock
  unloadTruck("TRK-FAST-44", 1), // waits too
]);
await docks.closeAndDrain();
console.log(await docks.snapshot()); // { free: 2, occupied: 0 }
```

تفصيلان مهمان. أولًا، حلقات `while` حول `wait()`: حين يستيقظ منتظر، قد يكون مستدعٍ آخر أخذ الرصيف أصلًا، فيجب أن ينظر مجددًا. ثانيًا، يستخدم `closeAndDrain` `broadcast` لأن كل شاحنة منتظرة تحتاج رؤية علم الإغلاق، بينما يستخدم `releaseDock` `signal` لأن رصيفًا حرًا واحدًا لا يستطيع إرضاء أكثر من منتظر واحد.

## متى تستخدمه

- حين تتشارك عدة خيوط أو مستدعين لاتزامنيين قطعة صغيرة من حالة قابلة للتغيير، وكل عملية قصيرة.
- حين يجب أن تنتظر العمليات أحيانًا تغيير حالة يسببه مستدعٍ آخر: مخزن مؤقت محدود، أو مجمّع موارد، أو بوابة معدل، أو مزلاج.
- حين تريد أن تكون المزامنة مهمة الكائن، حتى لا يستطيع المستدعون نسيانها.
- حين يستطيع المستدعون تحمّل تشغيل العملية على خيطهم وانتظار القفل؛ ولا يحتاجون مستقبلًا.

## متى لا تستخدمه

- حين تؤدي الطرق عملًا طويلًا أو حاجبًا. فحمل قفل المراقب أثناءه يسلسل كل مستدعٍ خلف الأبطأ؛ فكّر في [الكائن النشط](../الكائن-النشط/) أو أعد الهيكلة حتى يحدث الجزء البطيء خارج القفل.
- حين تفوق القراءات الكتابات بكثير. فقفل واحد لكل شيء يهدر التزامن؛ ويلائم [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/) أو [النسخ عند الكتابة](../النسخ-عند-الكتابة/) أفضل.
- حين تستدعي طرق الكائن مراقبات أخرى وهي تحمل قفلها. فاستدعاءات المراقبات المتداخلة مصدر كلاسيكي للجمود.
- حين تعيش الحالة في قاعدة بيانات أو عملية أخرى. فالمراقب داخل العملية لا يحمي شيئًا حين تشغّل نسخة ثانية؛ استخدم المعاملات، أو [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/)، أو [القفل الموزع](../القفل-الموزع/).
- حين ينبغي أن يستسلم المستدعي الذي يجد الكائن في الحالة الخطأ بدلًا من الانتظار. فذلك [التراجع الفوري](../التراجع-الفوري/)، الذي لا يحتاج إلا القفل، لا الشروط.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحصل المستدعون على أمان الخيوط دون كتابة أي شيفرة قفل | لا يعمل إلا مستدعٍ واحد داخل الكائن في كل مرة، حتى للعمليات المستقلة |
| تتيح متغيرات الشرط للمستدعين الانتظار دون استطلاع | سهل سوء الاستخدام: الانتظار بـ`if` بدلًا من `while`، والإشارة إلى الشرط الخطأ، ونسيان الإشارة |
| أسلوب استدعاء تزامني؛ لا مستقبلات ولا استدعاءات راجعة | حمل القفل أثناء العمل البطيء يسلسل الجميع |
| سهل التفكير: الثوابت قائمة كلما كان القفل حرًا | قد تتجمد استدعاءات المراقبات المتداخلة |
| عبء منخفض مقارنة بتسليم العمل إلى خيط آخر | تعتمد العدالة على القفل والمجدول؛ وقد يتضور المنتظرون |

التوتر المحوري بين الأمان الخشن الحبيبات والتزامن. قفل واحد حول الكائن كله يجعل الحجة على الصحة سهلة، لأن كل طريقة ترى حالة متسقة، لكنه يعني أن مستدعيين يفعلان أشياء غير ذات صلة لا يزالان يصطفان لبعضهما. ابدأ بقفل واحد لكل كائن؛ ولا تقسّمه إلا حين يُظهر التنميط تنافسًا، وحين تفعل، دوّن أي قفل يحرس أي حقل.

## ملاحظات التنفيذ

- **أعد الفحص دائمًا في حلقة.** تجعل الاستيقاظات الزائفة (انظر [الاستيقاظ الزائف](https://en.wikipedia.org/wiki/Spurious_wakeup)) والسباقات الخاسرة `if (!ready) wait()` علةً في معظم بيئات التشغيل.
- **أشِر بعد تغيير الحالة، وأنت تحمل القفل.** الإشارة قبل التغيير، أو خارج القفل، تفتح نوافذ يستيقظ فيها منتظر، ويرى الحالة القديمة، ويعود للنوم إلى الأبد.
- **فضّل `signal` حين يستطيع منتظر واحد بالضبط المتابعة،** و`broadcast` حين قد يتيح التغيير لعدة منتظرين المتابعة أو حين ينتظر منتظرون مختلفون مسندات مختلفة على الشرط نفسه.
- **لا تستدعِ شيفرة مجهولة وأنت تحمل القفل.** فالاستدعاء الراجع لمستمع يستدعي المراقب مجددًا سيتجمد مع قفل غير قابل لإعادة الدخول ويفسد الثوابت مع قفل قابل لإعادة الدخول. ويفصل نمط [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/) الطرق العامة المقفلة عن الداخلية غير المقفلة لتجنب الجمود الذاتي.
- **في JavaScript،** لا يهم القفل إلا عبر `await`. فإن لم يكن لطريقة `await` بين قراءة الحالة وكتابتها، فهي ذرية أصلًا في حلقة الأحداث.
- **اختبر بتداخلات متعمدة.** احقن `AuditLog` بطيئًا لتوسيع نوافذ السباق، وأكّد الثوابت (لا رصيف مُسند مرتين) بعد آلاف التشغيلات العشوائية.

## استخدامات معروفة

- تبني Java المراقبات في كل كائن: تأخذ طرق `synchronized` القفل الجوهري للكائن، وتعمل `wait` و`notify` و`notifyAll` على شرطه الوحيد. ويعطي `java.util.concurrent.locks.ReentrantLock` مع `Condition` شروطًا مسماة متعددة.
- تقدم C# عبارة `lock` والفئة `System.Threading.Monitor` مع `Wait` و`Pulse` و`PulseAll`.
- توفر خيوط POSIX `pthread_mutex_t` و`pthread_cond_t`، لبنات كائنات المراقب في C وC++.
- كانت Concurrent Pascal، التي صممها Per Brinch Hansen، أول لغة بالمراقبات بنيةً مدمجة.
- يتبع `sync.Mutex` مع `sync.Cond` في Go، و`threading.Condition` في Python، النموذج نفسه.

## أنماط ذات صلة

- [الكائن النشط](../الكائن-النشط/): البديل اللاتزامني؛ يشغّل الكائن الاستدعاءات على خيطه ويُرجع مستقبلات، بدلًا من تشغيلها على خيط المستدعي تحت قفل.
- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): يضمن تحرير قفل المراقب في كل مسار خروج.
- [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/): تتجنب الجمود الذاتي حين تستدعي طرق المراقب بعضها.
- [التعليق المحروس](../التعليق-المحروس/): جزء «انتظر حتى يتحقق شرط» من المراقب، نمطًا بذاته.
- [التراجع الفوري](../التراجع-الفوري/): يعود فورًا حين تكون الحالة خاطئة، بدلًا من الانتظار.
- [المنتج والمستهلك](../المنتج-والمستهلك/): المخزن المؤقت المحدود هو كائن المراقب النموذجي في الكتب.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): يخفف قاعدة مستدعٍ واحد في كل مرة للقراء.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 5 كائن المراقب.
- C. A. R. Hoare، «Monitors: An Operating System Structuring Concept»، *Communications of the ACM* 17(10)، 1974. <https://doi.org/10.1145/355620.361161>
- Per Brinch Hansen، «The Programming Language Concurrent Pascal»، *IEEE Transactions on Software Engineering* SE-1(2)، 1975.
- Butler W. Lampson وDavid D. Redell، «Experience with Processes and Monitors in Mesa»، *Communications of the ACM* 23(2)، 1980.
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006، الفصل 14، «Building Custom Synchronizers». <https://jcip.net/>
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999.
- ويكيبيديا، «Monitor (synchronization)». <https://en.wikipedia.org/wiki/Monitor_(synchronization)>
