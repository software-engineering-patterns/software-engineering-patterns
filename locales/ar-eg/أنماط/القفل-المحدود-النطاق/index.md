---
title: القفل المحدود النطاق
slug: القفل-المحدود-النطاق
category: concurrency
kind: pattern
summary: خذ قفلًا حين يدخل التحكم نطاقًا وحرّره تلقائيًا حين يغادره، أيًّا كانت طريقة المغادرة، بربط القفل بعمر كائن حارس.
aliases:
  - القفل المحدود بالنطاق
  - الحارس
  - الكتلة المتزامنة
  - Scoped Locking
  - Guard
  - Synchronized Block
tags:
  - posa2
  - locking
  - synchronization
  - idiom
related:
  - اكتساب-المورد-هو-التهيئة
  - القفل-الاستراتيجي
  - الواجهة-الآمنة-للخيوط
  - كائن-المراقب
  - قفل-القراءة-والكتابة
  - القفل-الضمني
  - القفل-الموزع
---
# القفل المحدود النطاق

## ملخص

يجعل القفل المحدود بالنطاق تحرير القفل شيئًا تفعله اللغة عنك. تأخذ القفل بإنشاء كائن حارس في أعلى كتلة، ويحرره الحارس حين تنتهي الكتلة، سواء بالوصول إلى نهايتها، أو بـ`return` مبكر، أو بـ`break`، أو باستثناء مرمي. إنه [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/) مطبقًا على الأقفال، ويزيل أشيع علة قفل تمامًا: نسيان فك القفل في مسار ما.

## أسماء أخرى

الحارس (Guard)، والكتلة المتزامنة (Synchronized Block). يعرفه مبرمجو C++ باسم `std::lock_guard` أو `std::scoped_lock`؛ وتبنيه Java وC# في اللغة كتلَ `synchronized` و`lock`.

## الغرض

ضمان أخذ القفل حين يدخل التحكم قسمًا حرجًا وتحريره تلقائيًا حين يغادره، في كل مسار خروج من القسم.

## المشكلة

تعالج خدمة مستودع في Node.js حجوزات المخزون لمتجر إلكتروني. يقرأ الحجز الكمية الحالية من مخزن مفاتيح وقيم، ويفحصها، ويكتب الكمية الجديدة، ويسجّل حركة مخزون. وكل خطوة من تلك `await`. يشغّل Node.js JavaScript على خيط واحد، لكن كل `await` نقطة يمكن أن تعمل فيها شيفرة طلب آخر. فقد يقرأ متسوقان يشتريان آخر وحدتين من المصباح نفسه كلاهما «2 متاحتان»، ويطرح كلاهما كميته، وينجح كلاهما. هذه [حالة سباق](https://en.wikipedia.org/wiki/Race_condition) حقيقية كأي حالة في الشيفرة متعددة الخيوط، وقد وعد المتجر الآن بمصباح لا يملكه.

يضيف الفريق قفل إقصاء. تبدو النسخة الأولى هكذا:

```typescript
await mutex.acquire();
const onHand = await store.getOnHand(sku);
if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // lock never released
await store.setOnHand(sku, onHand - quantity);
mutex.release();
```

يرمي مسار نفاد المخزون خطأً بينما قفل الإقصاء محمول، فينتظر كل حجز لاحق لذلك الرمز SKU إلى الأبد. ويعمل الإصلاح (`mutex.release()` قبل `throw`) حتى يضيف أحدهم `return` لحالة حدية جديدة، أو يرفض `setOnHand` لأن المخزن تجاوز مهلته. فكل مسار خروج فرصة لتسريب القفل، وعدد مسارات الخروج لا يفعل إلا النمو. تلتقط مراجعة الشيفرة بعضها. ويجد الإنتاج الباقي، عادةً تراكمًا بطيئًا صامتًا من الطلبات العالقة.

## السياق والقوى المؤثرة

- **للأقسام الحرجة مخارج كثيرة.** العودات المبكرة، والاستثناءات المرمية، والوعود المرفوضة، و`break` الحلقات كلها تغادر القسم.
- **القفل المتسرب انقطاع صامت.** لا شيء ينهار؛ تنتظر الطلبات ببساطة حتى تنتهي مهلة شيء ما، والسبب بعيد عن العَرَض.
- **التحرير مرتين علة أيضًا.** مع بعض الأقفال يفسد الحالة أو يحرر قفلًا يحمله أحد آخر الآن.
- **الإقران اليدوي لا يتوسع.** مطابقة كل أخذ بتحرير يدويًا سهلة الخطأ أثناء الصيانة، لا أثناء الكتابة الأولى.
- **ينبغي أن يكون نطاق القفل مرئيًا.** يحتاج القراء أن يروا بلمحة أي العبارات تعمل تحت القفل.
- **يجب أن تتعاون اللغة.** يعتمد الأسلوب على بنية تشغّل التنظيف حتميًا عند الخروج من النطاق.

## الحل

عرّف حارسًا يأخذ إنشاؤه القفل ويحرره التخلص منه. وصرّح بالحارس في بداية القسم الحرج باستخدام بنية تضمن اللغة تنظيفها عند الخروج من النطاق: هادم كائن المكدس في C++، و`Drop` في Rust، وعبارة `with` في Python، وتصريح `using` في C# وفي JavaScript وTypeScript الحديثتين. فيصبح نطاق الكتلة نطاق القفل.

المشاركون:

- **القفل**: آلية المزامنة الكامنة، مثل قفل إقصاء، أو [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/)، أو إشارة سيمافور.
- **الحارس**: كائن صغير يأخذ القفل حين يُنشأ ويحرره في خطاف تنظيفه. ويتذكر إن كان لا يزال يحمل القفل، فيكون التحرير المزدوج غير ضار.
- **القسم الحرج**: الكتلة التي يعيش فيها الحارس.

في TypeScript 5.2 وما بعده، ينفذ الحارس `Disposable` (طريقة `[Symbol.dispose]()`)، ويصرّح به القسم الحرج بـ`using`. ويحوّل المترجم ذلك إلى ما يعادل `try`/`finally` يتخلص من الحارس في كل خروج. وإن تطلب تحرير القفل نفسه عملًا لاتزامنيًا، مثل قفل استشاري في قاعدة بيانات، ينفذ الحارس `AsyncDisposable` بدلًا من ذلك وتكتب `await using`.

## البنية

```mermaid
sequenceDiagram
    participant Caller
    participant Section as Critical section (block)
    participant Guard
    participant Lock
    Caller->>Section: enter block
    Section->>Lock: lock()
    Lock-->>Section: Guard (lock held)
    Section->>Section: work, may return or throw
    Section->>Guard: [Symbol.dispose]() at scope exit
    Guard->>Lock: release, or hand over to next waiter
    Section-->>Caller: result or exception
```

تطلب الكتلة من القفل حارسًا وتحمله في تصريح `using`. وأيًّا كان ما يحدث بالداخل، تستدعي مغادرة الكتلة طريقة التخلص في الحارس، التي تحرر القفل أو تسلّمه مباشرة إلى المنتظر التالي. ويرى المستدعي النتيجة أو الاستثناء الأصلي، دون تغيير.

## مثال

أولًا، قفل إقصاء لاتزامني تُرجع طريقته `lock` حارسًا. يصطف المنتظرون بالترتيب، وعند التحرير تنتقل الملكية مباشرة إلى المنتظر التالي، فلا يستطيع قادم جديد التسلل بينهما.

```typescript
export class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) {
      await new Promise<void>((resolve) => this.waiters.push(resolve));
    } else {
      this.locked = true;
    }
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return; // a second release is a no-op
        held = false;
        const next = this.waiters.shift();
        if (next) next(); // ownership passes directly to the next waiter
        else this.locked = false;
      },
    };
  }

  get isLocked(): boolean {
    return this.locked;
  }
}

// One mutex per key, so reservations for different SKUs do not wait on each other.
export class KeyedMutex {
  private readonly mutexes = new Map<string, AsyncMutex>();

  for(key: string): AsyncMutex {
    let mutex = this.mutexes.get(key);
    if (!mutex) {
      mutex = new AsyncMutex();
      this.mutexes.set(key, mutex);
    }
    return mutex;
  }
}
```

والآن خدمة الحجز. القسم الحرج هو جسم `reserve`، ويربط تصريح `using` القفل به:

```typescript
export class OutOfStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly onHand: number) {
    super(`${sku}: requested ${requested}, only ${onHand} on hand`);
    this.name = "OutOfStockError";
  }
}

export interface StockMovement {
  sku: string;
  delta: number;
  orderId: string;
  at: Date;
}

export interface StockStore {
  getOnHand(sku: string): Promise<number>;
  setOnHand(sku: string, onHand: number): Promise<void>;
  appendMovement(movement: StockMovement): Promise<void>;
}

export class InventoryService {
  private readonly locks = new KeyedMutex();

  constructor(private readonly store: StockStore) {}

  async reserve(sku: string, quantity: number, orderId: string): Promise<number> {
    if (quantity <= 0) throw new RangeError("quantity must be positive"); // no lock needed yet

    using guard = await this.locks.for(sku).lock();

    const onHand = await this.store.getOnHand(sku);
    if (onHand < quantity) throw new OutOfStockError(sku, quantity, onHand); // guard released
    const remaining = onHand - quantity;
    await this.store.setOnHand(sku, remaining); // if this rejects, guard released
    await this.store.appendMovement({ sku, delta: -quantity, orderId, at: new Date() });
    return remaining; // guard released after the return value is computed
  }
}
```

للتحقق من صموده، شغّل دفقة حجوزات متزامنة على مخزن في الذاكرة يحاكي تأخير الشبكة مع كل استدعاء:

```typescript
class SlowMemoryStore implements StockStore {
  readonly movements: StockMovement[] = [];
  constructor(private readonly levels: Map<string, number>) {}

  private latency(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, Math.random() * 20));
  }
  async getOnHand(sku: string): Promise<number> {
    await this.latency();
    return this.levels.get(sku) ?? 0;
  }
  async setOnHand(sku: string, onHand: number): Promise<void> {
    await this.latency();
    this.levels.set(sku, onHand);
  }
  async appendMovement(movement: StockMovement): Promise<void> {
    await this.latency();
    this.movements.push(movement);
  }
}

const store = new SlowMemoryStore(new Map([["LAMP-ARC-01", 5]]));
const inventory = new InventoryService(store);

const attempts = Array.from({ length: 8 }, (_, i) => inventory.reserve("LAMP-ARC-01", 1, `ord-${2000 + i}`));
const results = await Promise.allSettled(attempts);

const sold = results.filter((r) => r.status === "fulfilled").length;
console.log({ sold, rejected: results.length - sold, onHand: await store.getOnHand("LAMP-ARC-01") });
// { sold: 5, rejected: 3, onHand: 0 }
```

أزل سطر `using` وشغّله مجددًا: تقرأ عدة حجوزات الكمية نفسها، ويصعد `sold` إلى 8، ولا يزال المخزن يدّعي بقاء بعض المخزون. ومع وجود الحارس، تنجح خمسة بالضبط وتحرر الرفضات الثلاثة القفل في طريقها للخروج، فلا ينتظر أحد إلى الأبد. ولا يُذكر اسم المتغير `guard` مجددًا أبدًا، وهذا هو المقصود: مهمة التصريح الوحيدة امتلاك القفل لبقية الكتلة.

للمقارنة، يُترجم `using` تقريبًا إلى هذا، وهو ما كان عليك كتابته، بشكل صحيح، في كل مرة بدونه:

```typescript
async function reserveManually(mutex: AsyncMutex, work: () => Promise<number>): Promise<number> {
  const guard = await mutex.lock();
  try {
    return await work();
  } finally {
    guard[Symbol.dispose]();
  }
}
```

## متى تستخدمه

- أي قسم حرج له أكثر من مخرج، بما فيها التي قد ترمي خطأً أو ترفض.
- الشيفرة اللاتزامنية حيث يمتد تسلسل قراءة وفحص وكتابة عبر `await` وتلمس مهام أخرى الحالة نفسها.
- الشيفرة متعددة الخيوط في اللغات ذات التنظيف الحتمي (C++، وRust، وC#، وPython، وJava مع `synchronized` أو try-with-resources).
- الشيفرة التي سيصونها أشخاص غير مؤلفها، أي كل الشيفرة تقريبًا.
- أي مورد بعمليتي أخذ وتحرير مقترنتين، لا الأقفال فقط: مقابض الملفات، ومعاملات قواعد البيانات، والسيمافورات، وعقود إيجار الاتصالات.

## متى لا تستخدمه

- حين يجب أن يعيش القفل أطول من الكتلة التي أخذته، مثلًا قفل يُسلّم بين الاستدعاءات الراجعة أو يُحمل عبر عدة طلبات. فالتحرير القائم على النطاق سيسقطه مبكرًا جدًا؛ أدِر ذلك العمر صراحةً وبعناية، أو أعد التصميم.
- حين تحتاج القفل يدًا بيد (اقفل A، اقفل B، حرر A، اقفل C)، حيث تُحرر الأقفال بترتيب مختلف عن ترتيب أخذها. فالنطاقات المتداخلة لا تستطيع التعبير عن ذلك.
- حين تكون الحالة محمية عبر العمليات أو الآلات. فقفل الإقصاء المحلي للعملية لا يفعل شيئًا لنسختين من الخدمة؛ استخدم معاملة قاعدة بيانات، أو التزامن المتفائل، أو [القفل الموزع](../القفل-الموزع/).
- في اللغات أو بيئات التشغيل التي لا تنظيف حتميًا فيها عند الخروج من النطاق، حيث تعمل المُنهيات في وقت مجهول. استخدم `try`/`finally` أو دالة «مع القفل» عالية الرتبة بدلًا من ذلك.
- حين يكون القفل الأداة الخطأ كليًا: تصاميم الكاتب الواحد، أو البيانات غير القابلة للتغيير، أو تمرير الرسائل قد تزيل الحاجة إلى القفل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يُحرر القفل في كل مسار خروج، بما فيه الاستثناءات والعودات المبكرة | نطاق القفل يساوي نطاق الكتلة، الذي قد يكون أوسع من الحالة التي تحتاج حماية |
| نطاق القفل مرئي في إزاحة الشيفرة | يخفي التحرير، فقد لا يلاحظ القراء كم يُحمل القفل |
| يزيل قوالب `try`/`finally` المتكررة | لا يساعد في الجمود، أو ترتيب الأقفال، أو حمل قفل عبر إدخال وإخراج بطيء |
| يصبح التحرير المزدوج غير ضار حين يتتبع الحارس الحالة | يتطلب دعم اللغة (`using`، والهوادم، و`with`)، وفي JavaScript، بيئة تشغيل بـ`Symbol.dispose` أو حشوة |
| يعمل لأي مورد بأخذ وتحرير مقترنين | التحرير المبكر، قبل انتهاء الكتلة، يحتاج طريقة صريحة أو كتلة متداخلة إضافية |

التوتر المحوري بين الأمان والدقة. ربط القفل بكتلة يجعل التحرير تلقائيًا وصحيحًا، لكنه يجعل الكتلة أيضًا وحدة القفل، والكتل تميل إلى النمو. فحارس مصرّح به في أعلى دالة من 60 سطرًا يحمل القفل للأسطر الستين كلها، بما فيها استدعاء التسجيل وتحديث المقاييس اللذان لم يحتاجاه أبدًا. أبقِ الأقسام الحرجة صغيرة: احسب ما تستطيع قبل أخذ الحارس، وأدخل كتلة متداخلة أو دالة مساعدة حين لا يحتاج القفل إلا جزء من الدالة.

## ملاحظات التنفيذ

- **اجعل التحرير متساوي القوة.** ينبغي أن يسجل الحارس إن كان لا يزال يحمل القفل، كما يفعل `held` أعلاه. فلا يضر حينها تحرير مبكر صريح يتبعه خروج من النطاق.
- **لا تدع الحارس يفلت.** إرجاع حارس، أو تخزينه في حقل، أو أسره في استدعاء راجع يكسر ضمان النطاق.
- **انتبه لـ`await` داخل القفل.** كل `await` تحت حارس يطيل الوقت الذي تنتظره المهام الأخرى. اجلب البيانات للقراءة فقط التي تحتاجها قبل أخذ القفل حين تسمح الصحة.
- **احذر الجمود الذاتي.** القفل غير القابل لإعادة الدخول الذي تأخذه طريقة تستدعي بعدها طريقة أخرى تأخذ القفل نفسه ينتظر إلى الأبد. و[الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/) هي العلاج القياسي.
- **جهّز سلسلة الأدوات.** تحتاج TypeScript الإصدار 5.2 أو ما بعده ومكتبة `esnext.disposable` (أو مكتبة ECMAScript أحدث تتضمنها). وحين تفتقر بيئة التشغيل إلى `using` أصيل، تترجمه TypeScript إلى `try`/`finally`، لكن `Symbol.dispose` يجب أن يوجد وقت التشغيل. ومع تفعيل `noUnusedLocals`، يبلّغ المترجم عن حارس لا يُقرأ أبدًا؛ اسبق اسمه بشرطة سفلية (`_guard`) للإشارة إلى أن التصريح موجود لنطاقه فقط.
- **نظّف الأقفال المفهرسة بالمفاتيح.** `KeyedMutex` الذي لا ينسى المفاتيح أبدًا ينمو مع عدد رموز SKU المرئية. أزل قفل إقصاء مفتاح حين يُفك ولا منتظرين له إن كان فضاء المفاتيح كبيرًا.
- **اختبر المسارات غير السعيدة.** اكتب اختبارات ترمي خطأً، وتعود مبكرًا، وترفض داخل القسم الحرج، ثم أكّد أن المستدعي التالي يأخذ القفل فورًا.

## استخدامات معروفة

- تأخذ `std::lock_guard` و`std::scoped_lock` و`std::unique_lock` في C++ قفل إقصاء في بانياتها وتحرره في هوادمها.
- تُرجع `Mutex::lock` في Rust `MutexGuard`؛ ولا يمكن بلوغ البيانات المحمية إلا عبر الحارس، وإسقاطه يفك قفل الإقصاء.
- تحرر كتل `synchronized` في Java وعبارة `lock` في C# المراقب في كل خروج، بما فيه الاستثناءات.
- يدعم `threading.Lock` في Python عبارة `with`، التي تحرر القفل حين تخرج الكتلة.
- قالب `ACE_Guard` في إطار ACE هو مثال POSA2 الأصلي على الأسلوب.
- أدخلت TypeScript 5.2 تصريحات `using` و`await using` للكائنات التي تنفذ `Symbol.dispose` و`Symbol.asyncDispose`.

## أنماط ذات صلة

- [اكتساب المورد هو التهيئة](../اكتساب-المورد-هو-التهيئة/): الأسلوب العام؛ والقفل المحدود بالنطاق تطبيقه على الأقفال.
- [القفل الاستراتيجي](../القفل-الاستراتيجي/): يجعل نوع القفل الذي يأخذه الحارس قابلًا للتركيب، فيستطيع مكوّن واحد العمل بقفل حقيقي أو بلا قفل.
- [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/): تقرر *أين* توضع الحراس (الطرق العامة فقط) لتجنب الجمود الذاتي والقفل الزائد.
- [كائن المراقب](../كائن-المراقب/): كائن تستخدم كل طريقة متزامنة فيه قفلًا محدودًا بالنطاق، زائد متغيرات شرط للانتظار.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): قفل بحارسين منفصلين للقراءة والكتابة، كلٌّ منهما قابل للاستخدام بهذا الأسلوب.
- [القفل الضمني](../القفل-الضمني/): ينقل أخذ القفل إلى طبقة إطار حتى لا تستطيع شيفرة التطبيق نسيانه، الهدف نفسه بحبيبات أخشن.
- [القفل الموزع](../القفل-الموزع/): ما تحتاجه حين تكون الحالة مشتركة عبر العمليات، حيث لا يصل الحارس المحلي للعملية.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt، «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components»، *C++ Report*، 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Bjarne Stroustrup، *The C++ Programming Language*، الطبعة الرابعة، Addison-Wesley، 2013. يشرح إدارة الموارد عبر البانيات والهوادم.
- فريق TypeScript، «TypeScript 5.2 release notes»، القسم الخاص بتصريحات `using` والإدارة الصريحة للموارد. <https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- MDN Web Docs، «using». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/using>
- cppreference.com، «std::lock_guard». <https://en.cppreference.com/w/cpp/thread/lock_guard>
- توثيق مكتبة Rust القياسية، «MutexGuard». <https://doc.rust-lang.org/std/sync/struct.MutexGuard.html>
- Microsoft، «The lock statement»، مرجع لغة C#. <https://learn.microsoft.com/en-us/dotnet/csharp/language-reference/statements/lock>
- ويكيبيديا، «Lock (computer science)». <https://en.wikipedia.org/wiki/Lock_(computer_science)>
