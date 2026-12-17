---
title: القفل الاستراتيجي
slug: القفل-الاستراتيجي
category: concurrency
kind: pattern
summary: اجعل آلية مزامنة المكوّن معاملًا قابلًا للتركيب، حتى تستطيع الشيفرة نفسها العمل بلا قفل، أو بقفل إقصاء، أو بقفل قراءة وكتابة بحسب طريقة استخدامها.
aliases:
  - القفل الاستراتيجي
  - Strategized Locking
tags:
  - posa2
  - locking
  - synchronization
  - policy
related:
  - الاستراتيجية
  - القفل-المحدود-النطاق
  - الواجهة-الآمنة-للخيوط
  - قفل-القراءة-والكتابة
  - الكائن-الفارغ
  - كائن-المراقب
  - حقن-التبعيات
---
# القفل الاستراتيجي

## ملخص

يُخرج نمط القفل الاستراتيجي القفل من الشيفرة المصدرية للمكوّن ويمرره إليه معاملًا. يستدعي المكوّن «خذ للقراءة» و«خذ للكتابة» على أي استراتيجية قفل أُعطيت له، ويقرر المستدعي إن كان ذلك يعني عملية فارغة، أو قفل إقصاء، أو قفل قراءة وكتابة، أو شيئًا أغرب. فيخدم تنفيذ واحد حينها الأدوات أحادية الخيط، والخوادم عالية التزامن، والاختبارات، دون نسخ تتباعد.

## الغرض

جعل آلية مزامنة المكوّن معاملًا حتى يمكن تهيئته للتزامن الذي سيواجهه فعلًا، مع الإبقاء على تنفيذ واحد لمنطقه الوظيفي.

## المشكلة

تحتفظ منصة مدفوعات بأسعار صرف العملات الأجنبية في مخزن مفاتيح وقيم، مفتاح لكل عملة. ويغلّف مكوّن صغير `ExchangeRateTable` ذلك المخزن: تقرأ `convert` سعرين وتحسب مبلغًا، وتكتب `replaceAll` لقطة جديدة لـ160 عملة، مفتاحًا تلو الآخر. ولأن كل استدعاء للمخزن لاتزامني، قد تقرأ `convert` تبدأ في منتصف `replaceAll` سعر يورو جديدًا وسعر ين قديمًا وتنتج تحويلًا لم يُسعّره أحد قط. وفي خدمة الدفع، التي تحوّل آلاف المبالغ في الدقيقة بينما يعمل عمل تحديث كل بضع دقائق، ذلك التضارب علة حقيقية.

أول إصلاح للفريق قفل إقصاء داخل `ExchangeRateTable`. يجعل ذلك الدفع صحيحًا، لكن التحويلات تنتظر الآن بعضها مع أن القراءات لا تتعارض أبدًا مع القراءات، ويرتفع تأخير الدفع عند المئين 99. وفي الأثناء يدفع عمل التسوية الليلي لفريق المالية، الذي يستخدم المكوّن نفسه من حلقة تسلسلية واحدة، ثمن قفل لا يحتاجه أبدًا. فيقترح أحدهم نسخة، `ExchangeRateTableUnsafe`، لعمل الدفعات، ويقترح آخر `ExchangeRateTableRW` بقفل قراءة وكتابة للدفع. والآن توجد ثلاث نسخ من حساب التحويل، وسيهبط إصلاح التقريب التالي في إحداها.

المنطق الوظيفي نفسه في كل حالة. المزامنة وحدها تختلف، وتختلف بحسب *سياق النشر*، لا بحسب قاعدة عمل.

## السياق والقوى المؤثرة

- **مكوّن واحد، وعدة سياقات تزامن.** تعمل الشيفرة نفسها في دفعة أحادية الخيط، وخادم متزامن مشغول، واختبارات الوحدة.
- **للقفل كلفة.** تضيف الأقفال غير اللازمة تأخيرًا وتنافسًا؛ ونوع القفل الخطأ (حصري حيث يكفي المشترك) يهدر التزامن.
- **المنطق المكرر ينجرف.** النسخ التي لا تختلف إلا في القفل تتباعد فور حصول إحداها على إصلاح علة تفوت الأخريات.
- **المزامنة اهتمام بالصحة.** يجب أن يكون اختيار «بلا قفل» قرارًا متعمدًا من شخص يعرف أن المكوّن غير مشترك.
- **يجب أن يبقى أخذ القفل آمنًا.** أيًّا كانت الاستراتيجية، يجب أن يحدث التحرير في كل مسار خروج.
- **المواربة ليست مجانية.** يضيف القفل القابل للتركيب واجهة ومعامل باني، وفي بعض اللغات كلفة تشغيل صغيرة.

## الحل

عرّف واجهة استراتيجية قفل تصف العمليات التي يحتاجها المكوّن (عادةً أخذ مشترك للقراءات وأخذ حصري للكتابات) وتُرجع حارسًا يحرر القفل. وأعطِ المكوّن استراتيجية قفل عبر بانيه واستخدمها، مع [القفل المحدود النطاق](../القفل-المحدود-النطاق/)، حول كل قسم حرج. ووفّر مجموعة استراتيجيات ملموسة:

- **القفل الفارغ**: الأخذ والتحرير لا يفعلان شيئًا. إنه [الكائن الفارغ](../الكائن-الفارغ/) للمزامنة، يُستخدم حين يكون المكوّن محصورًا في مهمة أو خيط واحد.
- **قفل الإقصاء**: كل أخذ حصري.
- **قفل القراءة والكتابة**: تتشارك القراءات، وتُقصي الكتابات الجميع؛ انظر [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/).
- **الأقفال المتخصصة**: الأقفال التكرارية، وأقفال الملفات، والأقفال فوق الذاكرة المشتركة بين خيوط العمال، أو الأقفال المجهزة بالقياس للاختبارات.

المشاركون:

- **المكوّن**: الشيفرة ذات الأقسام الحرجة، المكتوبة مرة مقابل واجهة استراتيجية القفل.
- **استراتيجية القفل**: واجهة أخذ الحراس.
- **استراتيجيات القفل الملموسة**: الفارغ، والإقصاء، والقراءة والكتابة، وغيرها.
- **الحارس**: الكائن الذي يحرر القفل عند الخروج من النطاق، فلا يعتمد التحرير على الاستراتيجية.
- **المُهيِّئ**: العميل أو جذر التركيب الذي يختار استراتيجية لكل استخدام للمكوّن.

هذا [الاستراتيجية](../الاستراتيجية/) مخصصًا للمزامنة، والتخصيص مهم. فالاستراتيجية السلوكية تغيّر *ما* يحسبه المكوّن. أما استراتيجية القفل فيجب ألا تغيّر ما يحسبه المكوّن إطلاقًا؛ إنها تغيّر فقط أي التداخلات ممكنة. لهذا يجب أن تحترم كل استراتيجية العقد نفسه: حارس القراءة يُقصي الكتّاب، وحارس الكتابة يُقصي الجميع، والقفل الفارغ لا يكون مشروعًا إلا حين لا يمكن حدوث تداخل.

## البنية

```mermaid
classDiagram
    class ExchangeRateTable {
        -store: RateStore
        -lock: LockStrategy
        +convert(amount, from, to)
        +replaceAll(snapshot)
    }
    class LockStrategy {
        <<interface>>
        +acquireRead() Guard
        +acquireWrite() Guard
    }
    class NullLock
    class MutexLock
    class ReadWriteLock
    class Guard {
        <<Disposable>>
        +[Symbol.dispose]()
    }
    ExchangeRateTable --> LockStrategy : uses
    LockStrategy <|.. NullLock
    LockStrategy <|.. MutexLock
    LockStrategy <|.. ReadWriteLock
    LockStrategy ..> Guard : returns
```

لا يعرف `ExchangeRateTable` إلا واجهة `LockStrategy`. وفي كل قسم حرج يطلب حارس قراءة أو كتابة ويحمله بتصريح `using`. ويقرر جذر التركيب أي استراتيجية ملموسة يمرر: `ReadWriteLock` في خدمة الدفع، و`NullLock` في العمل الليلي.

## مثال

تأتي استراتيجيات القفل أولًا. تُرجع كلٌّ منها حارسًا `Disposable`، مباشرة أو عبر وعد، فتستطيع المكوّنات دائمًا كتابة `using guard = await lock.acquireRead()`.

```typescript
export interface LockStrategy {
  readonly name: string;
  acquireRead(): Disposable | Promise<Disposable>;
  acquireWrite(): Disposable | Promise<Disposable>;
}

function guardFor(release: () => void): Disposable {
  let held = true;
  return {
    [Symbol.dispose]() {
      if (!held) return;
      held = false;
      release();
    },
  };
}

// For components confined to a single task: no synchronization at all.
export class NullLock implements LockStrategy {
  readonly name = "none";
  private static readonly guard: Disposable = { [Symbol.dispose]() {} };
  acquireRead(): Disposable {
    return NullLock.guard;
  }
  acquireWrite(): Disposable {
    return NullLock.guard;
  }
}

// Every acquisition is exclusive.
export class MutexLock implements LockStrategy {
  readonly name = "mutex";
  private locked = false;
  private readonly waiters: Array<() => void> = [];

  async acquireRead(): Promise<Disposable> {
    return this.acquireWrite();
  }

  async acquireWrite(): Promise<Disposable> {
    if (this.locked) await new Promise<void>((grant) => this.waiters.push(grant));
    else this.locked = true;
    return guardFor(() => {
      const next = this.waiters.shift();
      if (next) next();
      else this.locked = false;
    });
  }
}

// Readers share; a writer excludes everyone. Requests are granted in arrival order.
export class ReadWriteLock implements LockStrategy {
  readonly name = "read-write";
  private readers = 0;
  private writing = false;
  private readonly queue: Array<{ mode: "read" | "write"; grant: () => void }> = [];

  async acquireRead(): Promise<Disposable> {
    if (!this.writing && this.queue.length === 0) this.readers++;
    else await new Promise<void>((grant) => this.queue.push({ mode: "read", grant }));
    return guardFor(() => {
      this.readers--;
      this.drain();
    });
  }

  async acquireWrite(): Promise<Disposable> {
    if (!this.writing && this.readers === 0 && this.queue.length === 0) this.writing = true;
    else await new Promise<void>((grant) => this.queue.push({ mode: "write", grant }));
    return guardFor(() => {
      this.writing = false;
      this.drain();
    });
  }

  private drain(): void {
    while (!this.writing && this.queue.length > 0) {
      const next = this.queue[0]!;
      if (next.mode === "write") {
        if (this.readers > 0) return;
        this.queue.shift();
        this.writing = true;
        next.grant();
        return;
      }
      this.queue.shift();
      this.readers++;
      next.grant();
    }
  }
}
```

يُكتب المكوّن مرة واحدة. ولا يذكر قفلًا ملموسًا أبدًا:

```typescript
export interface RateStore {
  get(currency: string): Promise<number | undefined>; // units per 1 USD
  set(currency: string, rate: number): Promise<void>;
}

export interface RateSnapshot {
  asOf: Date;
  rates: Record<string, number>;
}

export class ExchangeRateTable {
  private asOf: Date | null = null;

  constructor(private readonly store: RateStore, private readonly lock: LockStrategy) {}

  async convert(amountMinor: number, from: string, to: string): Promise<number> {
    using guard = await this.lock.acquireRead();
    const [fromRate, toRate] = await Promise.all([this.store.get(from), this.store.get(to)]);
    if (fromRate === undefined) throw new Error(`no rate for ${from}`);
    if (toRate === undefined) throw new Error(`no rate for ${to}`);
    return Math.round((amountMinor / fromRate) * toRate);
  }

  async replaceAll(snapshot: RateSnapshot): Promise<void> {
    using guard = await this.lock.acquireWrite();
    for (const [currency, rate] of Object.entries(snapshot.rates)) {
      await this.store.set(currency, rate);
    }
    this.asOf = snapshot.asOf;
  }

  get ratesAsOf(): Date | null {
    return this.asOf;
  }
}
```

تحدث التهيئة حيث يُجمّع كل برنامج. تشارك خدمة الدفع جدولًا واحدًا عبر كل الطلبات، فتحتاج قفلًا حقيقيًا، ولأن التحويلات تفوق التحديثات بكثير، يتيح قفل القراءة والكتابة لها العمل جنبًا إلى جنب:

```typescript
class LatentStore implements RateStore {
  private readonly rates = new Map<string, number>();
  private pause(): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, 5));
  }
  async get(currency: string): Promise<number | undefined> {
    await this.pause();
    return this.rates.get(currency);
  }
  async set(currency: string, rate: number): Promise<void> {
    await this.pause();
    this.rates.set(currency, rate);
  }
}

// Checkout service: shared by every request.
const checkoutRates = new ExchangeRateTable(new LatentStore(), new ReadWriteLock());
await checkoutRates.replaceAll({ asOf: new Date("2026-03-02T08:00:00Z"), rates: { USD: 1, EUR: 0.9, JPY: 150 } });

const refresh = checkoutRates.replaceAll({
  asOf: new Date("2026-03-02T08:05:00Z"),
  rates: { USD: 1, EUR: 0.8, JPY: 120 },
});
const quotes = await Promise.all([
  checkoutRates.convert(10_000, "EUR", "JPY"), // queued behind the refresh
  checkoutRates.convert(10_000, "EUR", "JPY"),
]);
await refresh;
console.log(quotes, await checkoutRates.convert(10_000, "EUR", "JPY"));
// [ 1500000, 1500000 ] 1500000: new rates only, never a mix such as 0.8 with 150

// Nightly reconciliation: one sequential loop owns its own table.
const nightlyRates = new ExchangeRateTable(new LatentStore(), new NullLock());
```

أخذ التحديث حارس الكتابة أولًا، فينتظره عرضا السعر الصادران أثناء تعليقه ثم يُخدمان من اللقطة الجديدة الكاملة. ولو وصلا أولًا، لعملا معًا على اللقطة القديمة ولانتظرهما التحديث. وفي الحالتين يرى كل عرض سعر مجموعة أسعار واحدة متسقة، ولا تحجب عروض الأسعار بعضها أبدًا. استبدل `ReadWriteLock` بـ`NullLock` في خدمة الدفع ولن يمنع شيء عرض سعر يتداخل مع التحديث من الجمع بين سعر اليورو الجديد وسعر الين القديم. هذا هو الخطر الذي يُدخله النمط: القفل الفارغ لا يكون صحيحًا إلا حيث المكوّن غير مشترك، وتهيئته في مكوّن مشترك تعيد العلة الأصلية.

يحصل الاختبار على استراتيجيته. يغلّف قفل مُسجِّل أي استراتيجية أخرى ويسجّل ما يأخذه المكوّن، فيستطيع اختبار أن يؤكد، مثلًا، أن `replaceAll` تأخذ حارس كتابة وأن `convert` لا تأخذ إلا حراس قراءة:

```typescript
export class RecordingLock implements LockStrategy {
  readonly name: string;
  readonly events: string[] = [];

  constructor(private readonly inner: LockStrategy) {
    this.name = `recording(${inner.name})`;
  }

  async acquireRead(): Promise<Disposable> {
    return this.record("read", await this.inner.acquireRead());
  }

  async acquireWrite(): Promise<Disposable> {
    return this.record("write", await this.inner.acquireWrite());
  }

  private record(mode: string, guard: Disposable): Disposable {
    this.events.push(`acquire ${mode}`);
    return guardFor(() => {
      this.events.push(`release ${mode}`);
      guard[Symbol.dispose]();
    });
  }
}
```

## متى تستخدمه

- حين سيُستخدم مكوّن، أو مكتبة، أو بنية بيانات قابلة لإعادة الاستخدام في سياقات مشتركة متزامنة وفي سياقات محصورة بمالك واحد كليهما.
- حين تواجه عمليات نشر مختلفة للمكوّن نفسه أنماط تنافس مختلفة، مثل القراءة في الغالب في خدمة والكتابة الكثيفة في أخرى.
- حين تُغرى بنسخ فئة لإنشاء متغيرات «آمنة للخيوط» و«غير آمنة».
- حين تريد تبديل آليات المزامنة (قفل إقصاء داخل العملية، وقفل عبر العمال فوق الذاكرة المشتركة، وقفل ملف) دون لمس المنطق الوظيفي.
- حين تحتاج الاختبارات رصد القفل أو التحكم فيه، مثلًا لتأكيد انضباط القفل أو لفرض تداخل معين.

## متى لا تستخدمه

- حين يكون للمكوّن سياق استخدام واحد بالضبط وسيظل كذلك. ثبّت القفل الصحيح في الشيفرة؛ فالمعامل الذي لا يغيّره أحد هو [العمومية التخمينية](../العمومية-التخمينية/).
- حين يكون اختيار الاستراتيجية الخطأ سهلًا وخطرًا، ولا يستطيع من يهيئون المكوّن بشكل معقول معرفة إن كان مشتركًا. فالمكوّن الآمن دائمًا أفضل من مرن يخطئ أحيانًا.
- حين تعتمد صحة المكوّن على دلالات قفل محدد، مثل قابلية إعادة الدخول أو متغيرات الشرط. فـ«الاستراتيجية» حينها ليست قابلة للتبديل حقًا.
- حين ينبغي ألا تكون المزامنة في المكوّن إطلاقًا. فالبيانات غير القابلة للتغيير، أو [النسخ عند الكتابة](../النسخ-عند-الكتابة/)، أو تمرير الرسائل، أو حصر الحالة في مالك واحد قد يزيل القفل كليًا.
- حين يجب أن يمتد القفل عبر عدة مكوّنات، فمعامل قفل على كلٍّ منها لا يعطيك الذرية عبرها؛ نسّق على مستوى أعلى.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تنفيذ واحد للمنطق الوظيفي لكل سياق تزامن | يجب أن يختار أحدهم الاستراتيجية الصحيحة، والاختيار الخاطئ سباق صامت |
| ادفع ثمن المزامنة التي يحتاجها كل نشر بالضبط | معامل وواجهة إضافيان على كل مكوّن مقفل |
| تُركّب أنواع الأقفال الجديدة دون تحرير المكوّن | يجب أن تحترم كل الاستراتيجيات العقد الدلالي نفسه، وهو سهل الانتهاك |
| يصبح انضباط القفل قابلًا للاختبار عبر استراتيجيات مجهزة بالقياس | مواربة وقت التشغيل؛ في JavaScript حتى القفل الفارغ يضيف `await` لكل استدعاء |
| يشجع أقسامًا حرجة واضحة، مكتوبة مرة مقابل واجهة | الاستراتيجيات غير القابلة للتبديل حقًا (القابلة لإعادة الدخول مقابل غيرها) تسبب الجمود |

التوتر المحوري بين المرونة والأمان. جعل القفل معاملًا يعني أن مكوّنًا واحدًا يلائم كل سياق، لكنه يسلّم أيضًا قرار صحة لمن يبني المكوّن. اجعل الافتراضي استراتيجية آمنة (قفل إقصاء أو قفل قراءة وكتابة) واشترط اختيارًا صريحًا مسمى بوضوح، مثل `new NullLock()` في جذر التركيب، للانسحاب. وتأكد من أن توثيق المكوّن ينص على العقد الذي يجب أن تفي به كل استراتيجية.

## ملاحظات التنفيذ

- **ادمجه مع القفل المحدود بالنطاق.** تُرجع الاستراتيجيات حراسًا، وتحملها المكوّنات دائمًا في تصريحات `using`، فيكون التحرير صحيحًا أيًّا كانت الاستراتيجية.
- **ادمجه مع الواجهة الآمنة للخيوط.** اقفل في الطرق العامة فقط واستدعِ الطرق الداخلية غير المقفلة من هناك. وإلا تجمّد الاستراتيجية غير القابلة لإعادة الدخول المكوّن على نفسه. انظر [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/).
- **التهيئة وقت الترجمة مقابل وقت التشغيل.** كثيرًا ما تمرر C++ القفل معامل قالب، وهي صورة من [التصميم القائم على السياسات](https://en.wikipedia.org/wiki/Policy-based_design)، فيُترجم القفل الفارغ إلى لا شيء. وتُمحى الأنواع العامة في TypeScript، فالاستراتيجية كائن يُختار وقت التشغيل؛ والكلفة صغيرة لكنها ليست صفرًا.
- **أبقِ الواجهة في حدها الأدنى.** أخذ القراءة والكتابة يغطي معظم المكوّنات. ولا تضف محاولة الأخذ أو المهل إلا حين يحتاجها مكوّن، إذ يجب حينها أن تنفذها كل استراتيجية.
- **سمِّ القفل الفارغ بصوت عالٍ.** ينبغي أن يجد البحث عن `NullLock` كل مكان قرر فيه أحدهم أن مكوّنًا غير مشترك.
- **تجنب خلط الاستراتيجيات على مورد واحد.** مكوّنان يحرسان المخزن الكامن نفسه بنسخ أقفال مختلفة لا يحميان شيئًا. شارك نسخة الاستراتيجية حين يتشاركان الحالة.
- **ما وراء العملية الواحدة.** تستطيع خيوط العمال تشارك قفل مبني على `SharedArrayBuffer` و`Atomics`، يندرج استراتيجيةً أخرى. والأقفال عبر العمليات أو الآلات مشكلة مختلفة؛ انظر [القفل الموزع](../القفل-الموزع/).

## استخدامات معروفة

- يجعل إطار ACE مكوّنات كثيرة، مثل طوابير رسائله ومخصصات ذاكرته، معلّمة بنوع القفل، مع `ACE_Null_Mutex` استراتيجيةً فارغة.
- جعلت Booch Components، مكتبة فئات C++ مبكرة، سياسات القفل معاملات بالقوالب؛ ويستشهد بها البحث الأصلي للنمط.
- تستخدم مكتبة Loki لـAndrei Alexandrescu فئة سياسة لنموذج الخيوط (`SingleThreaded`، و`ClassLevelLockable`، و`ObjectLevelLockable`) للغرض نفسه.
- تتيح واجهتا `java.util.concurrent.locks.Lock` و`ReadWriteLock` في Java للمكوّنات قبول أي تنفيذ قفل، بما فيه `ReentrantReadWriteLock` وعروض الأقفال التي يوفرها `StampedLock`.

## أنماط ذات صلة

- [الاستراتيجية](../الاستراتيجية/): النمط العام؛ ويطبقه القفل الاستراتيجي على المزامنة، حيث يجب أن يحافظ كل متغير على سلوك المكوّن.
- [القفل المحدود النطاق](../القفل-المحدود-النطاق/): أسلوب الحارس الذي يجعل أي استراتيجية تحرر بشكل صحيح.
- [الواجهة الآمنة للخيوط](../الواجهة-الآمنة-للخيوط/): النمط المرافق الذي يمنع الجمود الذاتي حين لا تكون الاستراتيجية قابلة لإعادة الدخول.
- [قفل القراءة والكتابة](../قفل-القراءة-والكتابة/): إحدى أنفع الاستراتيجيات الملموسة للمكوّنات التي تُقرأ في الغالب.
- [الكائن الفارغ](../الكائن-الفارغ/): القفل الفارغ كائن فارغ يطفئ المزامنة بلا شروط.
- [كائن المراقب](../كائن-المراقب/): صورة ثابتة مدمجة من المزامنة، خيار التصميم المعاكس.
- [حقن التبعيات](../حقن-التبعيات/): كيف يوفر المُهيِّئ الاستراتيجية المختارة للمكوّن.

## المراجع وقراءات إضافية

- Douglas C. Schmidt وMichael Stal وHans Rohnert وFrank Buschmann، *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*، Wiley، 2000. المدخل المرجعي في الفهرس. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt، «Strategized Locking, Thread-safe Interface, and Scoped Locking: Patterns and Idioms for Simplifying Multi-threaded C++ Components»، *C++ Report*، 1999. <https://www.dre.vanderbilt.edu/~schmidt/PDF/locking-patterns.pdf>
- Andrei Alexandrescu، *Modern C++ Design: Generic Programming and Design Patterns Applied*، Addison-Wesley، 2001. يقدم التصميم القائم على السياسات، بما فيه سياسات الخيوط.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. نمط الاستراتيجية الذي يخصصه هذا النمط.
- Brian Goetz وTim Peierls وJoshua Bloch وJoseph Bowbeer وDavid Holmes وDoug Lea، *Java Concurrency in Practice*، Addison-Wesley، 2006. يغطي الفصل 13 الأقفال الصريحة وأقفال القراءة والكتابة.
- MDN Web Docs، «Atomics». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics>
- ويكيبيديا، «Readers-writer lock». <https://en.wikipedia.org/wiki/Readers%E2%80%93writer_lock>
