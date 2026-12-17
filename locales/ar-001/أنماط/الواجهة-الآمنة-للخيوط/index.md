---
title: الواجهة الآمنة للخيوط
slug: الواجهة-الآمنة-للخيوط
category: concurrency
kind: pattern
summary: خذ الأقفال فقط عند نقاط الدخول العامة للمكوّن وأدِّ العمل الحقيقي في طرق خاصة تفترض أن القفل محمول أصلًا، فلا تقفل الاستدعاءات الداخلية مرتين أبدًا.
aliases:
  - الواجهة الآمنة للخيوط
  - Thread-Safe Interface
tags:
  - posa2
  - locking
  - synchronization
  - deadlock
related:
  - القفل-المحدود-النطاق
  - القفل-الاستراتيجي
  - كائن-المراقب
  - الكائن-النشط
  - قفل-القراءة-والكتابة
  - إخفاء-المعلومات
---
# الواجهة الآمنة للخيوط

## ملخص

تقسّم الواجهة الآمنة للخيوط مكوّنًا متزامنًا إلى طبقتين. تكوّن الطرق العامة الواجهة: تأخذ كلٌّ منها قفل المكوّن مرة واحدة، وتستدعي التنفيذ، وتحرر القفل. وتكوّن الطرق الخاصة التنفيذ: تفترض أن القفل محمول، ولا تأخذه أبدًا، وتستدعي بعضها بحرية. ويمنع التقسيم المكوّن من التجمد على قفله، ويوقفه عن دفع ثمن القفل مرارًا للاستدعاءات التي يجريها على نفسه.

## الغرض

تقليل عبء القفل إلى الحد الأدنى وضمان ألا «تتجمد ذاتيًا» استدعاءات الطرق داخل المكوّن بمحاولة إعادة أخذ قفل يحمله المكوّن أصلًا.

## المشكلة

تحتفظ خدمة تنفيذ طلبات بدفتر في الذاكرة لحجوزات المخزون أمام قاعدة بيانات مخزون أبطأ. للدفتر حفنة طرق: `available(sku)`، و`reserve(orderId, lines)`، و`release(orderId)`، كلٌّ منها محمية بقفل إقصاء لاتزامني لأن كلًّا منها تنتظر قاعدة البيانات في منتصف قراءة الحالة المشتركة وتحديثها. ويستخدم الفريق [القفل المحدود النطاق](../القفل-المحدود-النطاق/)، فتبدأ كل طريقة بـ`using guard = await this.mutex.lock()`، وكان الدفتر صحيحًا لأشهر.

ثم يحصل العملاء على القدرة على تعديل طلب قبل شحنه. التنفيذ الطبيعي يعيد استخدام الموجود:

```typescript
async replace(orderId: string, lines: OrderLine[]): Promise<void> {
  using guard = await this.mutex.lock();
  await this.release(orderId);       // tries to lock the same mutex: waits forever
  await this.reserve(orderId, lines);
}
```

يعلق التعديل الأول، وكذلك كل استدعاء لاحق على الدفتر، لأن `release` تنتظر قفلًا يحمله مستدعيها نفسه. هذا [جمود ذاتي](https://en.wikipedia.org/wiki/Deadlock_(computer_science)). وإزالة القفل من `replace` تُذهب التعليق وتكسر الذرية بهدوء: بين `release` و`reserve`، قد يأخذ طلب آخر المخزون الذي أعاده العميل للتو، فيخفق التعديل وقد ذهبت أصناف العميل الأصلية.

المشكلة الأعمق أن كل طريقة تخلط مسؤوليتين: *المزامنة* (الحصول على وصول حصري) و*الوظيفة* (أداء العمل). وما دامت كل طريقة تفعل الاثنين، لا يمكن تركيب الطرق.

## السياق والقوى المؤثرة

- **تستدعي المكوّنات نفسها.** تُبنى العمليات الأكبر طبيعيًا من الأصغر، والأصغر طرق أصلًا.
- **معظم الأقفال غير قابلة لإعادة الدخول.** كثير من أقفال الإقصاء، وكل اللاتزامنية تقريبًا، تتجمد أو تخفق حين يأخذها حاملها مجددًا.
- **الأقفال القابلة لإعادة الدخول تخفي المشكلات.** يتجنب [قفل الإقصاء القابل لإعادة الدخول](https://en.wikipedia.org/wiki/Reentrant_mutex) التعليق لكنه يكلف أكثر لكل أخذ، ويتيح لطريقة العمل بينما ثوابت الكائن محدثة جزئيًا لدى مستدعيها.
- **الشيفرة اللاتزامنية بلا هوية خيط.** لا يستطيع قفل في JavaScript بسهولة معرفة إن كانت المهمة التي تطلبه هي التي تحمله أصلًا.
- **للقفل كلفة.** يستغرق كل أخذ وقتًا حتى بلا تنافس، والحمل والتحرير المتكرران داخل عملية واحدة يفتحان نوافذ لمهام أخرى.
- **ينبغي ألا يحتاج المستدعون خارج المكوّن معرفة القفل.** أمان الخيوط مهمة المكوّن.

## الحل

افصل الواجهة عن التنفيذ على طول حد المزامنة:

- **طرق الواجهة** عامة. تأخذ كلٌّ منها قفل المكوّن مرة واحدة بالضبط، ويُفضّل بحارس محدود بالنطاق، وتفوّض إلى طريقة تنفيذ أو أكثر، وتحرر القفل عند الخروج. ولا تستدعي طرق الواجهة أبدًا طرق واجهة أخرى للمكوّن نفسه.
- **طرق التنفيذ** خاصة. تثق بأن المستدعي يحمل القفل. ولا تأخذه أو تحرره أبدًا، ولا تستدعي إلا طرق تنفيذ أخرى.

يجعل اصطلاح تسمية القاعدة مرئية في كل موقع استدعاء. تستخدم هذه الصفحة اللاحقة `Locked`، التي تعني، كما في نواة Linux، «يجب أن يحمل المستدعي القفل»، لا «هذه الطريقة تقفل». ومع وجود التقسيم، تصبح `replace` طريقة واجهة تأخذ القفل مرة وتركّب `releaseLocked` و`reserveLocked`، فيكون التعديل كله ذريًا ولا شيء يقفل مرتين.

المشاركون:

- **المكوّن الآمن للخيوط**: الكائن الذي تُتشارك حالته بين مهام أو خيوط متزامنة.
- **القفل**: آلية مزامنة المكوّن، ثابتة أو مقدمة عبر [القفل الاستراتيجي](../القفل-الاستراتيجي/).
- **طرق الواجهة**: نقاط الدخول العامة القافلة.
- **طرق التنفيذ**: العاملات الخاصة غير القافلة التي تفترض أن القفل محمول.

## البنية

```mermaid
flowchart LR
    Client1[Client task] --> A[available]
    Client2[Client task] --> R[reserve]
    Client3[Client task] --> X[replace]
    subgraph Interface["Public interface: lock once"]
        A
        R
        X
        L[release]
    end
    subgraph Impl["Private implementation: lock already held"]
        AL[availableLocked]
        RL[reserveLocked]
        LL[releaseLocked]
    end
    A --> AL
    R --> RL
    RL --> AL
    L --> LL
    X --> LL
    X --> RL
```

لا تدخل الأسهم من العملاء إلا الطبقة العامة. ولا تذهب الأسهم من الطبقة العامة إلا لأسفل، لا جانبيًا إلى طريقة عامة أخرى أبدًا. وداخل طبقة التنفيذ، تستدعي الطرق بعضها بحرية لأن القفل محمول أصلًا. وإن رسمت يومًا سهمًا من الطبقة السفلى عائدًا إلى العليا، فقد أعدت إدخال الجمود الذاتي.

## مثال

يتضمن المثال قفل إقصاء لاتزامنيًا صغيرًا ليكون قائمًا بذاته. تُرجع طريقته `lock` حارسًا `Disposable` للاستخدام مع `using`.

```typescript
class AsyncMutex {
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async lock(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    let held = true;
    return {
      [Symbol.dispose]: () => {
        if (!held) return;
        held = false;
        const next = this.waiters.shift();
        if (next) next();
        else this.locked = false;
      },
    };
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
}

export interface StockLevels {
  onHand(sku: string): Promise<number>; // slow: backed by the stock database
}

export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`${sku}: requested ${requested}, available ${available}`);
    this.name = "InsufficientStockError";
  }
}
```

يطبق الدفتر النمط. اقرأ القسم العام أولًا: كل طريقة هناك ثلاثة أسطر من المزامنة والتفويض.

```typescript
export class ReservationLedger {
  private readonly mutex = new AsyncMutex();
  private readonly reservations = new Map<string, readonly OrderLine[]>();

  constructor(private readonly stock: StockLevels) {}

  // ----- Interface methods: acquire the lock once, then delegate. -----

  async available(sku: string): Promise<number> {
    using _guard = await this.mutex.lock();
    return this.availableLocked(sku);
  }

  async reserve(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    await this.reserveLocked(orderId, lines);
  }

  async release(orderId: string): Promise<boolean> {
    using _guard = await this.mutex.lock();
    return this.releaseLocked(orderId);
  }

  // Atomic edit: no other task can take the released stock in between.
  async replace(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    using _guard = await this.mutex.lock();
    const previous = this.reservations.get(orderId);
    this.releaseLocked(orderId);
    try {
      await this.reserveLocked(orderId, lines);
    } catch (error) {
      if (previous) this.reservations.set(orderId, previous); // restore the original order
      throw error;
    }
  }

  // ----- Implementation methods: the caller holds the lock. Never lock here. -----

  private async availableLocked(sku: string): Promise<number> {
    const onHand = await this.stock.onHand(sku);
    let reserved = 0;
    for (const lines of this.reservations.values()) {
      for (const line of lines) if (line.sku === sku) reserved += line.quantity;
    }
    return onHand - reserved;
  }

  private async reserveLocked(orderId: string, lines: readonly OrderLine[]): Promise<void> {
    if (this.reservations.has(orderId)) throw new Error(`order ${orderId} already has a reservation`);
    const wanted = new Map<string, number>();
    for (const { sku, quantity } of lines) wanted.set(sku, (wanted.get(sku) ?? 0) + quantity);

    for (const [sku, quantity] of wanted) {
      const free = await this.availableLocked(sku);
      if (free < quantity) throw new InsufficientStockError(sku, quantity, free);
    }
    this.reservations.set(orderId, lines);
  }

  private releaseLocked(orderId: string): boolean {
    return this.reservations.delete(orderId);
  }
}
```

استخدام الدفتر يشبه استخدام أي كائن آخر. ولا يرى المستدعون القفل أبدًا:

```typescript
const stockDb: StockLevels = {
  async onHand(sku) {
    await new Promise((resolve) => setTimeout(resolve, 10)); // simulated query latency
    return ({ "CHAIR-OAK": 4, "TABLE-OAK": 1 } as Record<string, number>)[sku] ?? 0;
  },
};

const ledger = new ReservationLedger(stockDb);

await ledger.reserve("ord-501", [{ sku: "CHAIR-OAK", quantity: 2 }]);

// The customer edits the order while another customer tries to buy chairs.
const [edit, competitor] = await Promise.allSettled([
  ledger.replace("ord-501", [
    { sku: "CHAIR-OAK", quantity: 4 },
    { sku: "TABLE-OAK", quantity: 1 },
  ]),
  ledger.reserve("ord-502", [{ sku: "CHAIR-OAK", quantity: 1 }]),
]);

console.log(edit.status, competitor.status, await ledger.available("CHAIR-OAK"));
// fulfilled rejected 0: the edit ran atomically, and the competitor saw no chairs left
```

يعمل التعديل والحجز المنافس بالتزامن، لكن لأن `replace` تحمل القفل لتسلسل التحرير والحجز كله، يعمل المنافس إما كليًا قبله أو كليًا بعده. وهنا اصطف خلف التعديل ولم يجد كراسي متبقية. لا شيء يعلق، ولا تنتظر طريقة عامة أبدًا قفلًا يحمله مستدعيها.

## متى تستخدمه

- حين يحمي مكوّن حالته بقفل وتستدعي طرقه بعضها.
- حين يكون القفل غير قابل لإعادة الدخول، وهذا يشمل معظم أقفال الإقصاء اللاتزامنية وكثيرًا من أقفال الإقصاء لأنظمة التشغيل.
- حين تريد أن تكون العمليات المركبة (التعديل، والتحويل، والتبديل) ذرية، مبنية من عمليات أصغر تُقدَّم أيضًا بمفردها.
- حين يكون أخذ القفل مكلفًا أو متنازعًا عليه بما يكفي لأن يظهر أخذه مرارًا داخل عملية واحدة في التنميط.
- حين تصمم [كائن المراقب](../كائن-المراقب/) أو أي فئة تُتشارك نسخها بين الخيوط، أو العمال، أو المهام اللاتزامنية المتزامنة.

## متى لا تستخدمه

- حين لا تستدعي طرق المكوّن بعضها أبدًا. فقفل لكل طريقة عامة، مع [القفل المحدود النطاق](../القفل-المحدود-النطاق/)، كافٍ أصلًا.
- حين يكون الكائن محصورًا في خيط أو مهمة واحدة، أو غير قابل للتغيير. فلا شيء لقفله.
- حين يحتاج العملاء تركيب عدة استدعاءات ذريًا من الخارج، مثلًا «افحص، ثم احجز». فالنمط يجعل كل استدعاء ذريًا، لا تسلسلات الاستدعاءات؛ اكشف طريقة مركبة أو معاملة بدلًا من ذلك.
- حين تحدث استدعاءات راجعة إلى شيفرة العميل بينما القفل محمول، وقد تستدعي تلك الشيفرة المكوّن مجددًا. لا يستطيع النمط منع إعادة الدخول تلك؛ حرر القفل قبل الاستدعاء للخارج، أو ضع الاستدعاء الراجع في طابور.
- حين يكون المكوّن أبسط بصفته [الكائن النشط](../الكائن-النشط/) أو خلف طابور بكاتب واحد، حيث يحل التسلسل محل القفل كليًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يزيل الجمود الذاتي من الاستدعاءات داخل المكوّن | يضاعف عدد الطرق: مغلّف عام وعامل خاص لكل عملية |
| تقفل كل عملية عامة مرة واحدة بالضبط، فيقل العبء | قاعدة «المستدعي يحمل القفل» اصطلاح لا يفحصه المترجم |
| تصبح العمليات المركبة ذرية وسهلة البناء | لا تستطيع الطرق العامة إعادة استخدام بعضها، وقد يبدو ذلك محرجًا |
| يعمل مع أقفال رخيصة غير قابلة لإعادة الدخول | لا يحمي من الاستدعاءات الراجعة أو الكائنات الأخرى التي تعيد دخول المكوّن |
| يجعل حد المزامنة صريحًا وقابلًا للمراجعة | تُحمل الأقفال للطريقة العامة كلها، ربما أطول من اللازم |

التوتر المحوري بين قابلية التركيب والانضباط. يعطيك النمط طرقًا داخلية قابلة للتركيب بحرية وأخذًا واحدًا للقفل لكل عملية، لكن فقط ما دام الجميع يحترمون الطبقات. فاختصار واحد، طريقة تنفيذ تستدعي طريقة عامة «هذه المرة فقط»، يعيد الجمود. والقفل القابل لإعادة الدخول يزيل تلك الحافة الحادة على حساب السرعة وعلى حساب ترك الشيفرة تعمل فوق حالة محدثة جزئيًا. فضّل التقسيم الصريح، وادعمه باصطلاح تسمية، وافحصه في مراجعة الشيفرة أو بقاعدة فحص تعلّم الاستدعاءات من طرق `...Locked` إلى طرق عامة للفئة نفسها.

## ملاحظات التنفيذ

- **استخدم اصطلاح تسمية والتزم به.** اللاحقة `Locked`، أو اللاحقة `_unlocked`، أو فئة داخلية منفصلة للتنفيذ كلها تعمل. المهم أن يستطيع القارئ معرفة طبقة الطريقة عند موقع الاستدعاء.
- **فكّر في كائن تنفيذ داخلي.** نقل طرق التنفيذ إلى فئة خاصة لا وصول لها إلى القفل يجعل القاعدة بنيوية: لا يستطيع التنفيذ القفل حتى عرضًا.
- **اقرنه بالقفل المحدود بالنطاق.** تأخذ كل طريقة واجهة حارسها بـ`using`، فيُحرر القفل في كل خروج، بما فيه `throw` في `reserveLocked`.
- **اقرنه بالقفل الاستراتيجي.** لأن كل طريقة عامة تقفل مرة واحدة بالضبط، تعمل أي استراتيجية، بما فيها أقفال الإقصاء غير القابلة لإعادة الدخول والأقفال الفارغة.
- **استعد الثوابت قبل أن ترمي خطأً.** تستعيد طريقة `replace` الحجز السابق حين يخفق الجديد. ويجب أن تترك العملية الذرية الحالة كما وجدتها حين تخفق.
- **لا تستدعِ للخارج وأنت تحمل القفل.** استدعاء المستمعين، أو الاستدعاءات الراجعة، أو المكوّنات الأخرى من طريقة تنفيذ يدعو إلى إعادة الدخول والجمود بترتيب الأقفال. اجمع ما يجب أن يحدث وأدِّه بعد تحرير الحارس.
- **اختبر بالتزامن، لا بالاستدعاءات التسلسلية فقط.** شغّل العمليات المركبة بالتزامن مع البسيطة وأكّد النتائج وغياب التعليق كليهما، مثلًا بمهلة اختبار.

## استخدامات معروفة

- يطبق إطار ACE النمط عبر مكوّناته المتزامنة؛ ويستخدم البحث الأصلي للنمط ذاكرة ملفات مؤقتة مبنية على ACE مثالًا.
- تستخدم مكتبة Go القياسية اللاحقة `Locked` للطرق التي تتطلب أن يحمل المستدعي قفل إقصاء؛ في `net/http`، مثلًا، تأخذ `persistConn.CloseWithError` قفل إقصاء الاتصال وتفوّض إلى `persistConn.closeLocked`.
- كثيرًا ما تقرن نواة Linux دالة قافلة بمتغير يتوقع أن يحمل المستدعي القفل، معلّمًا بلاحقة `_locked` أو ببادئة شرطتين سفليتين: تأخذ `skb_dequeue` قفل طابور مخازن المقابس المؤقتة، بينما تفترض `__skb_dequeue` أنه محمول.

## أنماط ذات صلة

- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): كيف تأخذ كل طريقة واجهة القفل وتحرره بأمان.
- [القفل الاستراتيجي](../القفل-الاستراتيجي/): يجعل القفل قابلًا للتركيب؛ وتمنع الواجهة الآمنة للخيوط الاستراتيجيات غير القابلة لإعادة الدخول من التجمد.
- [كائن المراقب](../كائن-المراقب/): كائن متزامن تتبع طرقه هذا التقسيم، زائد متغيرات شرط لانتظار الحالة.
- [الكائن النشط](../الكائن-النشط/): بديل يسلسل الاستدعاءات عبر طابور وخيط مخصص، فلا يحتاج المكوّن قفلًا.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): تستطيع طرق الواجهة أخذ حارس مشترك أو حصري بحسب إن كانت تعدّل الحالة.
- [إخفاء المعلومات](../إخفاء-المعلومات/): طبقة التنفيذ مخفية تحديدًا لأن استدعاءها بلا القفل غير آمن.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt، «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components»، *C++ Report*، 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. يناقش الفصل 4 تركيب الفئات الآمنة للخيوط والقفل على جانب العميل.
- Doug Lea، *Concurrent Programming in Java: Design Principles and Patterns*، الطبعة الثانية، Addison-Wesley، 1999.
- Maurice Herlihy وNir Shavit، *The Art of Multiprocessor Programming*، Morgan Kaufmann، 2008.
- ويكيبيديا، «Reentrant mutex». <https://en.wikipedia.org/wiki/Reentrant_mutex>
- ويكيبيديا، «Thread safety». <https://en.wikipedia.org/wiki/Thread_safety>
