---
title: الكائن النشط
slug: الكائن-النشط
category: concurrency
kind: pattern
summary: أعطِ كائنًا خيط تحكمه وطابور طلبات، حتى يستدعي المستدعون طرقه لاتزامنيًا ويحصلوا على مستقبل بينما يشغّلها الكائن واحدًا تلو الآخر.
aliases:
  - الكائن النشط
  - الكائن المتزامن
  - Active Object
  - Concurrent Object
tags:
  - concurrency
  - asynchronous
  - posa2
  - futures
related:
  - كائن-المراقب
  - المستقبل-والوعد
  - نموذج-الممثلين
  - الأمر
  - الوكيل
  - المنتج-والمستهلك
  - نصف-متزامن-نصف-غير-متزامن
  - مجمّع-الخيوط
---
# الكائن النشط

## ملخص

يفصل الكائن النشط استدعاء طريقة عن تشغيلها. يحوّل وكيل كل استدعاء إلى كائن طلب، ويضعه في طابور، ويسلّم المستدعي فورًا مستقبلًا. ويأخذ مجدول يعمل على خيط تحكم الكائن الطلبات من الطابور وينفذها واحدًا تلو الآخر مقابل التنفيذ الحقيقي، فلا يحتاج التنفيذ قفلًا أبدًا.

## أسماء أخرى

الكائن المتزامن (Concurrent Object)، الاسم البديل المدرج في POSA2. وتصف مكتبات ممثلين كثيرة ممثليها أيضًا بأنهم كائنات نشطة.

## الغرض

فصل استدعاء الطريقة عن تنفيذها، حتى يستطيع العملاء استدعاء كائن بالتزامن دون حجب، بينما يعالج الكائن تلك الاستدعاءات تسلسليًا في خيطه ويستطيع تقرير ترتيب تشغيلها.

## المشكلة

تخيّل خدمة المخزون لمتجر إلكتروني. يغيّر الدفع، ومكتب المرتجعات، وتطبيق الماسح في المستودع، وعمل إعادة التخزين الليلي كلها مستويات المخزون لرموز SKU نفسها. وتقرأ كل عملية الكمية الحالية، وتفحص قاعدة («لا تبع تحت الصفر أبدًا»، «احجز خمس وحدات لطلبات السوق»)، وتكتب الكمية الجديدة إلى قاعدة البيانات، وتنشر حدثًا.

في بيئة تشغيل متعددة الخيوط، قد يقرأ دفعان «3 وحدات متبقية» في اللحظة نفسها ويبيع كلاهما 2. وفي Node.js قد تظن أن الخيط الواحد يحميك، لكنه لا يفعل: تنتظر كل عملية كتابة قاعدة البيانات، وبينما تنتظر، تعمل عملية أخرى وتقرأ الكمية القديمة. وفي الحالتين لديك [حالة سباق](https://en.wikipedia.org/wiki/Race_condition).

الإصلاح البديهي قفل حول كل طريقة. وهذا يعمل حتى تصبح الطرق مثيرة. فحجز صنف نفد مخزونه ينبغي أن ينتظر عمل إعادة التخزين بدلًا من الإخفاق. والمستدعون على مسار الطلب ينبغي ألا يُحجبوا بينما قاعدة البيانات بطيئة. وكل طريقة جديدة مكان آخر قد ينسى فيه أحد أخذ القفل، أو يأخذ قفلين بالترتيب الخطأ.

ما تريده أن يتصرف المخزون كموظف واحد خلف شباك: يُسقط الجميع قسيمة طلب ويحصلون على تذكرة مطالبة، ويعمل الموظف على القسائم بترتيب يختاره.

## السياق والقوى المؤثرة

- **ينبغي ألا يُحجب المستدعون.** تريد معالجات الطلبات إطلاق العمل والمضي في أشياء أخرى، وجمع النتيجة لاحقًا.
- **ينبغي أن تبقى الحالة بسيطة.** الشيفرة التي تملك مستويات المخزون أسهل كتابةً واختبارًا إن استطاعت افتراض ألا شيء آخر يلمس الحالة أثناء عملها.
- **بعض الاستدعاءات يجب أن تنتظر شرطًا.** قد يحتاج حجز الانتظار حتى يصل المخزون، وينبغي ألا يعطّل ذلك الانتظار استدعاءات غير ذات صلة.
- **الترتيب مهم، لكن ليس دائمًا الأول يُخدم أولًا.** ينبغي أن تتقدم إعادات التخزين على الحجوزات التي تنتظرها.
- **للتزامن عبء.** يكلف الطابور، والمجدول، وتبديل السياق لكل استدعاء أكثر من استدعاء طريقة مباشر.

## الحل

قسّم الكائن إلى وجه عام يراه المستدعون ومحرك خاص يؤدي العمل، يصل بينهما طابور.

المشاركون:

- **الوكيل**: يكشف الطرق نفسها للكائن الحقيقي. وتحزّم كل طريقة معاملاتها في طلب طريقة، وتضعه في الطابور، وتُرجع [مستقبلًا](https://en.wikipedia.org/wiki/Futures_and_promises) (`Promise` في TypeScript). وهو [الوكيل](../الوكيل/) بالمعنى الكلاسيكي.
- **طلب الطريقة**: كائن [الأمر](../الأمر/) يحمل معاملات الاستدعاء، وحارسًا يقول إن كان الاستدعاء يستطيع العمل بعد، والشيفرة التي تشغّله.
- **قائمة التنشيط**: طابور طلبات الطرق المعلقة.
- **المجدول**: يعمل في خيط تحكم الكائن النشط. ويختار مرارًا طلبًا قابلًا للتشغيل من قائمة التنشيط (حارسه صحيح) وينفذه.
- **الخادم**: التنفيذ الحقيقي. لا يستدعيه إلا المجدول، طلبًا واحدًا في كل مرة، فيحمل حالة عادية غير متزامنة.
- **المستقبل**: مقبض المستدعي إلى النتيجة أو الخطأ النهائي.

الحارس هو ما يجعل هذا أكثر من طابور أمام فئة. فطلب الطريقة الذي شرطه المسبق خاطئ يبقى في القائمة بينما تعمل الطلبات اللاحقة، ويفحصه المجدول مجددًا بعد كل تغيير في الحالة.

## البنية

```mermaid
sequenceDiagram
    participant C as Client
    participant P as Proxy
    participant A as Activation list
    participant S as Scheduler
    participant V as Servant
    C->>P: reserve(order, sku, qty)
    P->>A: enqueue(MethodRequest)
    P-->>C: Promise
    S->>A: take next runnable request
    A-->>S: MethodRequest (guard true)
    S->>V: reserve(order, sku, qty)
    V-->>S: reservation id
    S-->>C: resolve Promise
```

يعود استدعاء العميل فور أن يضع الوكيل الطلب في الطابور. ومن ذلك الحين لا يحمل العميل إلا مستقبلًا. ويُخرج المجدول، الذي يملك الخادم، الطلبات التي تجتاز حراسها من الطابور، ويشغّلها بالتناوب، ويسوّي كل مستقبل. وتبقى الطلبات التي تخفق حراسها في الطابور حتى يغيّر طلب لاحق حالة الخادم.

## مثال

يسلسل هذا المثال عمليات المخزون في حلقة مجدول لاتزامنية واحدة. تنتظر طرق الخادم كتابات قاعدة البيانات، وينتظر المجدول انتهاء كلٍّ منها قبل بدء التالية، فلا تتداخل عمليتان أبدًا. ويمكن أن تنتظر الحجوزات اختياريًا وصول المخزون.

```typescript
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
  reject: (reason: unknown) => void;
}

function deferred<T>(): Deferred<T> {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Runnable {
  readonly name: string;
  canRun(): boolean;
  run(): Promise<void>;
  fail(reason: unknown): void;
}

class MethodRequest<T> implements Runnable {
  private readonly result = deferred<T>();

  constructor(
    readonly name: string,
    private readonly body: () => Promise<T>,
    private readonly guard: () => boolean = () => true,
  ) {}

  get promise(): Promise<T> {
    return this.result.promise;
  }

  canRun(): boolean {
    return this.guard();
  }

  async run(): Promise<void> {
    try {
      this.result.resolve(await this.body());
    } catch (error) {
      this.result.reject(error);
    }
  }

  fail(reason: unknown): void {
    this.result.reject(reason);
  }
}

export class QueueFullError extends Error {}

class Scheduler {
  private readonly activationList: Runnable[] = [];
  private wake: (() => void) | undefined;
  private stopped = false;
  private readonly loop: Promise<void>;

  constructor(private readonly capacity: number) {
    this.loop = this.dispatch();
  }

  submit<T>(request: MethodRequest<T>): Promise<T> {
    if (this.stopped) return Promise.reject(new Error("scheduler stopped"));
    if (this.activationList.length >= this.capacity) {
      return Promise.reject(new QueueFullError(`${request.name}: activation list full`));
    }
    this.activationList.push(request);
    this.nudge();
    return request.promise;
  }

  // Re-check guards, for example after a deadline passes.
  nudge(): void {
    this.wake?.();
    this.wake = undefined;
  }

  async stop(): Promise<void> {
    this.stopped = true;
    this.nudge();
    await this.loop;
    for (const pending of this.activationList.splice(0)) {
      pending.fail(new Error("scheduler stopped"));
    }
  }

  private async dispatch(): Promise<void> {
    while (!this.stopped) {
      const index = this.activationList.findIndex((r) => r.canRun());
      if (index >= 0) {
        const [next] = this.activationList.splice(index, 1);
        await next!.run(); // one request at a time, even across awaits
        continue;
      }
      await new Promise<void>((resolve) => (this.wake = resolve));
    }
  }
}

interface StockStore {
  saveLevel(sku: string, quantity: number): Promise<void>;
  saveReservation(orderId: string, sku: string, quantity: number): Promise<string>;
}

export class InsufficientStockError extends Error {}

// The servant: plain state, no locks.
class InventoryServant {
  private readonly levels = new Map<string, number>();

  constructor(private readonly store: StockStore) {}

  available(sku: string): number {
    return this.levels.get(sku) ?? 0;
  }

  async restock(sku: string, quantity: number): Promise<number> {
    const next = this.available(sku) + quantity;
    await this.store.saveLevel(sku, next);
    this.levels.set(sku, next);
    return next;
  }

  async reserve(orderId: string, sku: string, quantity: number): Promise<string> {
    const current = this.available(sku);
    if (current < quantity) {
      throw new InsufficientStockError(`${sku}: wanted ${quantity}, have ${current}`);
    }
    await this.store.saveLevel(sku, current - quantity);
    this.levels.set(sku, current - quantity);
    return this.store.saveReservation(orderId, sku, quantity);
  }
}

// The proxy: the only thing callers see.
export class Inventory {
  constructor(
    private readonly servant: InventoryServant,
    private readonly scheduler: Scheduler,
  ) {}

  restock(sku: string, quantity: number): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("restock", () => this.servant.restock(sku, quantity)),
    );
  }

  reserve(orderId: string, sku: string, quantity: number, waitMs = 0): Promise<string> {
    const deadline = Date.now() + waitMs;
    if (waitMs > 0) setTimeout(() => this.scheduler.nudge(), waitMs);
    return this.scheduler.submit(
      new MethodRequest(
        "reserve",
        () => this.servant.reserve(orderId, sku, quantity),
        // Run when stock is there, or when it is time to give up and fail.
        () => this.servant.available(sku) >= quantity || Date.now() >= deadline,
      ),
    );
  }

  available(sku: string): Promise<number> {
    return this.scheduler.submit(
      new MethodRequest("available", async () => this.servant.available(sku)),
    );
  }

  shutdown(): Promise<void> {
    return this.scheduler.stop();
  }
}

export function createInventory(store: StockStore): Inventory {
  return new Inventory(new InventoryServant(store), new Scheduler(10_000));
}
```

وهنا قيد الاستخدام. يتسابق دفعان على الوحدات الأخيرة، وينتظر طلب متأخر إعادة التخزين التي تصل بعد لحظة.

```typescript
const store: StockStore = {
  async saveLevel() {
    await new Promise((r) => setTimeout(r, 20)); // simulated database latency
  },
  async saveReservation(orderId) {
    return `res-${orderId}`;
  },
};

const inventory = createInventory(store);
await inventory.restock("SKU-BLUE-MUG", 3);

const results = await Promise.allSettled([
  inventory.reserve("A-100", "SKU-BLUE-MUG", 2),
  inventory.reserve("A-101", "SKU-BLUE-MUG", 2),          // fails: only 1 left
  inventory.reserve("A-102", "SKU-BLUE-MUG", 4, 5_000),   // waits for stock
  (async () => {
    await new Promise((r) => setTimeout(r, 100));
    return inventory.restock("SKU-BLUE-MUG", 10);
  })(),
]);

console.log(results.map((r) => r.status)); // fulfilled, rejected, fulfilled, fulfilled
console.log(await inventory.available("SKU-BLUE-MUG")); // 7
await inventory.shutdown();
```

ينتظر الخادم كتابة مدتها 20 ملي ثانية في منتصف `reserve`، وهذا بالضبط حيث ستتيح فئة لاتزامنية ساذجة لحجز ثانٍ قراءة مخزون بائت. وهنا لا تستطيع، لأن المجدول لا يبدأ الطلب التالي حتى يُسوّى الحالي. ويجلس الطلب المتأخر (`A-102`) في قائمة التنشيط بينما يعمل عمل آخر، ووصول إعادة التخزين يجعل حارسه صحيحًا.

## متى تستخدمه

- حين يستدعي مستدعون كثيرون عمليات على مكوّن واحد ذي حالة، وتريد كتابة شيفرة المكوّن كأنها أحادية الخيط.
- حين ينبغي أن يحصل المستدعون على مستقبل بدلًا من الحجب، مثلًا خيط واجهة يجب أن يبقى متجاوبًا أو معالج طلبات بمهلته.
- حين تكون لبعض العمليات شروط مسبقة قد تصبح صحيحة لاحقًا، وتريدها أن تنتظر دون حجب عمليات أخرى.
- حين تريد التحكم في ترتيب التنفيذ بسياسة (الأولوية، والعدالة، والموعد النهائي) بدلًا من أيٍّ أمسك القفل أولًا.
- حين يغلّف الكائن موردًا يجب ألا يُلمس إلا من خيط واحد، مثل عدة أدوات واجهة، أو جهاز عتادي، أو مكتبة عميل غير آمنة للخيوط.

## متى لا تستخدمه

- حين تكون العمليات قصيرة والتنافس منخفضًا. فـ[كائن المراقب](../كائن-المراقب/) أو قفل بسيط يكلف أقل بكثير من طابور وتبديل سياق لكل استدعاء.
- حين يحتاج المستدعون النتيجة فورًا وسينتظرون المستقبل في السطر التالي على أي حال؛ فقد أضفت تأخيرًا ولم تكسب شيئًا.
- حين يكون العمل مقيدًا بالمعالج وقابلًا للتوازي. فالكائن النشط الواحد يشغّل طلبًا واحدًا في كل مرة؛ استخدم [مجمّع الخيوط](../مجمّع-الخيوط/) أو [التفرع والضم](../التفرع-والضم/) بدلًا من ذلك.
- حين تحتاج مكوّنات مستقلة كثيرة يسلسل كلٌّ منها حالته ويراسل بعضها. فذلك [نموذج الممثلين](../نموذج-الممثلين/)، بإشرافه وعنونته، لا كائن نشط واحد مبني يدويًا.
- حين تعيش الحالة في قاعدة بيانات توفر أصلًا المعاملات أو [التحكم المتفائل في التزامن](../التحكم-المتفائل-في-التزامن/)؛ فالتسلسل في الذاكرة يكرر ذلك العمل وينكسر حين تشغّل نسختين.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تحتاج شيفرة الخادم أقفالًا ويسهل التفكير فيها | يدفع كل استدعاء ثمن التخصيص، والطابور، وقفزة خيط أو مهمة |
| لا يُحجب المستدعون أبدًا على الخادم | تصل النتائج لاحقًا؛ ويجب أن يعالج المستدعون المستقبلات والأخطاء لاتزامنيًا |
| تتيح الحراس للاستدعاءات انتظار الشروط المسبقة دون حجب غيرها | الحارس الذي لا يصبح صحيحًا أبدًا يترك طلبًا في الطابور إلى الأبد ما لم تضف مواعيد نهائية |
| يستطيع المجدول تطبيق سياسات ترتيب | المجدول الواحد سقف إنتاجية ونقطة تنافس وحيدة |
| سهولة اختبار الخادم وحده، تزامنيًا | التصحيح أصعب: تتوقف تتبعات المكدس عند الطابور |

التوتر المحوري بين البساطة داخل الكائن والتكلفة عند حوافه. نقل كل التزامن إلى طابور واحد يجعل الخادم صحيحًا بشكل تافه، لكن كل مستدعٍ يتعامل الآن مع اللاتزامن، ويصبح الطابور عنق الزجاجة. استخدم الكائن النشط حين تكون صحة منطق معقد ذي حالة أثمن من تأخير كل استدعاء، وقيّد قائمة التنشيط حتى يُرفض فيض المستدعين بدلًا من وضعه في الطابور بلا حد.

## ملاحظات التنفيذ

- **قيّد قائمة التنشيط.** يخفي الطابور غير المقيد الحمل الزائد حتى تنفد الذاكرة. ارفض بخطأ واضح، كما يفعل `QueueFullError`، ودع المستدعين يطبقون [التخلص من الحمل](../التخلص-من-الحمل/) أو يتراجعون.
- **أعطِ الحراس مواعيد نهائية.** الطلب المحروس بلا مهلة تسرب ينتظر الوقوع. ويوقظ المثال المجدول حين يمر موعد نهائي حتى يستطيع الطلب العمل والإخفاق بنظافة.
- **البحث عن الطلبات القابلة للتشغيل O(n).** هذا مقبول لمئات الطلبات في الطابور. ولأكثر من ذلك، احتفظ بطوابير منفصلة لكل شرط حارس ولا تعد فحص إلا التي قد يؤثر فيها تغيير الحالة.
- **الخيوط الحقيقية.** في Java أو C++، يعمل المجدول على خيط مخصص وقائمة التنشيط طابور آمن للخيوط. وفي JavaScript تستطيع وضع الخادم في عامل (`worker_threads` أو Web Worker) واستخدام `postMessage` قائمةَ تنشيط، ما يضيف توازيًا حقيقيًا مع المستدعي على حساب نسخ المعاملات.
- **لا تستدعِ الوكيل من الخادم وتنتظره.** المجدول مشغول بتشغيل الطلب الحالي، فلا يستطيع الطلب المتداخل البدء أبدًا: جمود ذاتي.
- **اختبر الخادم مباشرة.** إنه فئة عادية؛ اختبر قواعده وحدويًا تزامنيًا واحتفظ ببضعة اختبارات تكامل للترتيب وسلوك الحراس.

## استخدامات معروفة

- يصف Lavender وSchmidt النمط من استخدامه في بوابات الاتصالات وفي إطار C++ المسمى ACE (ADAPTIVE Communication Environment)، الذي يشحن `ACE_Task` و`ACE_Activation_Queue` لبناء الكائنات النشطة.
- يحوّل `Looper` و`Handler` في Android خيطًا إلى كائن نشط: ترسل الخيوط الأخرى الرسائل إلى المعالج، ويشغّلها الحلّاق على خيطه.
- تجعل عدد أدوات الواجهة مثل Swing (`SwingUtilities.invokeLater`) وWPF (`Dispatcher.InvokeAsync`) خيط الواجهة كائنًا نشطًا يملك كل حالة العناصر.
- تعمم بيئات تشغيل الممثلين مثل Akka وMicrosoft Orleans الفكرة: كل ممثل كائن نشط بصندوق بريد وخيط منطقي واحد.

## أنماط ذات صلة

- [كائن المراقب](../كائن-المراقب/): البديل التزامني. يشغّل المستدعون الطريقة على خيطهم تحت قفل بدلًا من تسليمها إلى خيط الكائن.
- [المستقبل والوعد](../المستقبل-والوعد/): مقبض النتيجة الذي تُرجعه كل طريقة كائن نشط.
- [الأمر](../الأمر/): طلب الطريقة كائن أمر بحارس.
- [الوكيل](../الوكيل/): النصف الموجه للعميل من النمط.
- [نموذج الممثلين](../نموذج-الممثلين/): كائنات نشطة كثيرة لا تتواصل إلا بالرسائل، بعنونة وإشراف.
- [المنتج والمستهلك](../المنتج-والمستهلك/): قائمة التنشيط طابور منتج ومستهلك بمستهلك واحد.
- [نصف متزامن/نصف غير متزامن](../نصف-متزامن-نصف-غير-متزامن/): كثيرًا ما يستخدم الكائنات النشطة طبقةَ طابور بين النصفين اللاتزامني والتزامني.
- [مجمّع الخيوط](../مجمّع-الخيوط/): ما تلجأ إليه حين تكون الطلبات مستقلة وتريد التوازي لا التسلسل.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> يغطي الفصل 5 الكائن النشط.
- R. Greg Lavender وDouglas C. Schmidt، «Active Object: An Object Behavioral Pattern for Concurrent Programming»، في *Pattern Languages of Program Design 2*، تحرير John Vlissides وJames Coplien وNorman Kerth، Addison-Wesley، 1996. <https://www.dre.vanderbilt.edu/~schmidt/PDF/Act-Obj.pdf>
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999.
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. <https://jcip.net/>
- Android Developers، مرجع الواجهة البرمجية «Looper». <https://developer.android.com/reference/android/os/Looper>
- توثيق Node.js، «Worker threads». <https://nodejs.org/api/worker_threads.html>
- ويكيبيديا، «Active object». <https://en.wikipedia.org/wiki/Active_object>
