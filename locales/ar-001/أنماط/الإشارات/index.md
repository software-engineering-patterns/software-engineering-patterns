---
title: الإشارات
slug: الإشارات
category: user-interface
kind: pattern
summary: احتفظ بالحالة في خلايا تفاعلية تسجّل من يقرؤها، حتى تُعاد حسابات القيم المشتقة والآثار الجانبية تلقائيًا، وفقط حيث تغير شيء فعلًا.
aliases:
  - الإشارات
  - التفاعلية الدقيقة
  - البدائيات التفاعلية
  - Signals
  - Fine-Grained Reactivity
  - Reactive Primitives
  - Observables (Knockout
  - MobX)
tags:
  - reactivity
  - state-management
  - frontend
  - dependency-tracking
related:
  - المراقب
  - التذكّر
  - التقييم-الكسول
  - النموذج-والعرض-ونموذج-العرض
  - فلَكس
  - النموذج-والعرض-والتحديث
  - المزوّد
---
# الإشارات

## ملخص

الإشارة حاوية قيمة تعرف من يعتمد عليها. قراءة إشارة داخل حساب تُشرك ذلك الحساب تلقائيًا؛ وكتابة الإشارة تعلّم كل معتمد قديمًا. وتعيد القيم المشتقة (المحسوبات) الحساب بكسل حين تُقرأ، وتعيد الآثار الجانبية (الآثار) التشغيل بعد التغيير، ولا يلمس كلٌّ منها إلا ما يعتمد على الحالة المتغيرة. والنتيجة [برمجة تفاعلية](https://en.wikipedia.org/wiki/Reactive_programming) بدقة القيم المفردة: غيّر كمية في السلة فيتحدث بالضبط المجموع الفرعي، والإجمالي، وعقد النص الثلاث التي تُظهرهما، دون مقارنة لبقية الصفحة.

## أسماء أخرى

التفاعلية الدقيقة (Fine-Grained Reactivity)؛ والبدائيات التفاعلية؛ والقابلات للمراقبة والقابلات للمراقبة المحسوبة (Knockout، وMobX)؛ وrefs وcomputed (Vue)؛ وrunes (Svelte 5). ونشر S.js وSolid اسم «الإشارة»، ثم تبنّته Preact، وAngular، وQwik، ومقترح TC39.

## الغرض

تمكينك من التصريح بالحالة والقيم المشتقة منها مرة واحدة، وجعل النظام يبقي كل شيء متسقًا ومحدّثًا بالحد الأدنى مع تغير الحالة، دون اشتراك أو إلغاء اشتراك يدوي، أو تقرير ما يُعاد عرضه.

## المشكلة

تُظهر صفحة دفع سلة: بنود أسطر بعدّادات كمية، ومجموعًا فرعيًا، وخصمًا من رمز قسيمة، وشحنًا يصبح مجانيًا فوق 75 دولارًا، وضريبة حسب ولاية الشحن، وإجماليًا. وتفعّل أيضًا زر «قدّم الطلب» فقط حين تكون السلة غير فارغة والعنوان صالحًا.

يحتفظ التنفيذ الأول بالحالة في متغيرات عادية، وبعد كل تغيير يستدعي `renderCart()`، التي تعيد حساب كل شيء وتعيد كتابة لوحة الملخص كاملة. يعمل ذلك حتى تنمو اللوحة: يعيد تغيير كمية واحدة الآن عرض أربعين بند سطر، ويعيد ضبط التركيز في حقل القسيمة، ويعيد تشغيل انتقال CSS على شريط الشحن. فينتقل الفريق إلى التحديثات اليدوية: يحدّث كل معالج بالضبط ما يؤثر فيه. وبعد شهرين، ينسى معالج ولاية الشحن تحديث شريط الشحن المجاني، ويعيد معالج القسيمة حساب الضريبة مرتين، ويُظهر تغيير كمية لفترة وجيزة إجماليًا محسوبًا من المجموع الفرعي الجديد والخصم القديم. كل علة صغيرة؛ ونمط العلل بنيوي.

تتطلب التحديثات اليدوية أن يعرف كل كاتب كل قارئ. وتتجنب إعادة عرض اللوحة كاملة تلك المعرفة على حساب عمل أكثر بكثير من اللازم. ما تريده أن تعرف كل قيمة قرّاءها الخاصين، حتى يستطيع النظام تحديثهم بالضبط.

## السياق والقوى المؤثرة

- **الحالة المشتقة في كل مكان.** الإجماليات، والتحقق، والقوائم المصفّاة، وأعلام التفعيل كلها دوال لحالة أخرى.
- **الاتساق مهم.** ينبغي ألا يُظهر أي جزء من الواجهة أبدًا إجماليًا محسوبًا من مدخلات نصف محدّثة («خلل»).
- **ينبغي أن تطابق كلفة التحديث حجم التغيير.** ينبغي ألا يعيد تغيير قيمة واحدة عرض كل شيء.
- **الاعتماديات ديناميكية.** قد يعتمد كون الضريبة معتمدة على ولاية الشحن على كون الطلب يُشحن أصلًا؛ وتخطئ قوائم الاشتراك الساكنة في هذا.
- **ينبغي ألا يعرف الكتّاب القرّاء.** ينبغي ألا تتطلب إضافة عرض جديد للإجمالي تحرير كل معالج يغير السلة.
- **قابلية التصحيح.** تتبع الاعتماديات الضمني التلقائي مريح وقد يصعب تتبعه حين يتحدث شيء بشكل غير متوقع أو يفشل في ذلك.

## الحل

مذج الحالة رسمًا بيانيًا بثلاثة أنواع من العقد:

- **الإشارات** (المصادر): تحمل قيمة. قراءة `.value` داخل سياق تتبع تسجّل اعتمادية؛ وكتابتها تُخطر المعتمدين إن تغيرت القيمة فعلًا.
- **المحسوبات** (القيم المشتقة): دالة نقية لإشارات ومحسوبات أخرى. تخزّن نتيجتها مؤقتًا، وتتتبع ما تقرؤه أثناء الحساب، وتُعلّم قديمة حين تتغير اعتمادية. ولا تعيد الحساب إلا حين تُقرأ وهي قديمة، فالاشتقاقات غير المستخدمة لا تكلّف شيئًا.
- **الآثار** (المصارف): آثار جانبية مثل تحديث DOM، أو التسجيل، أو الحفظ. تتتبع ما تقرؤه، وتعيد التشغيل بعد تغير اعتمادياتها.

يعمل تتبع الاعتماديات عبر «مراقب حالي» عام. حين يعمل محسوب أو أثر، يضبط نفسه مراقبًا حاليًا؛ وكل إشارة تُقرأ أثناء ذلك التشغيل تضيف المراقب إلى مجموعة مشتركيها. وقبل كل إعادة تشغيل، يسقط المراقب اشتراكاته القديمة، فتكون الاعتماديات دائمًا تلك المقروءة فعلًا في المرة الأخيرة، ما يعالج المنطق الشرطي بشكل صحيح.

تستخدم التحديثات مقاربة دفع وسحب. تدفع الكتابة علامة «قديم» عبر الرسم البياني وتضع الآثار المتأثرة في طابور. ثم تعمل الآثار وتسحب القيم الحديثة، ويعيد كل محسوب قديم الحساب مرة واحدة على الأكثر. ولأن الآثار لا تعمل إلا بعد انتهاء التعليم، لا ترى أبدًا مزيجًا من القيم القديمة والجديدة؛ وهكذا تحقق مكتبات الإشارات تحديثات خالية من الخلل. وتضيف مكتبات الإنتاج أرقام إصدارات أو فحوص مساواة حتى لا يوقظ محسوب لم تتغير نتيجته معتمديه، وترتب إعادة الحساب حسب [الترتيب الطوبولوجي](https://en.wikipedia.org/wiki/Topological_sorting) للرسم البياني.

الإشارات تحسين لـ[المراقب](../المراقب/)، بفرقين مهمين: الاشتراك تلقائي (القراءة اشتراك)، والقيم المشتقة من الدرجة الأولى، ومخزنة مؤقتًا، ومقيّمة بكسل، وهذا [التذكّر](../التذكّر/) بإبطال تلقائي. وتختلف عن مكتبات التدفقات مثل RxJS، التي تمذج تسلسلات أحداث عبر الزمن، بينما للإشارة دائمًا قيمة حالية واحدة. وتختلف عن [فلَكس](../فلَكس/) و[النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/)، اللذين يوجهان كل تغيير عبر مرسل مركزي أو دالة تحديث ويعيدان العرض من الحالة الجديدة؛ أما الإشارات فتدع التغييرات تنتشر محليًا عبر الرسم البياني.

## البنية

```mermaid
flowchart LR
    items["signal: items"] --> subtotal["computed: subtotal"]
    coupon["signal: coupon"] --> discount["computed: discount"]
    subtotal --> discount
    subtotal --> shipping["computed: shipping"]
    subtotal --> total["computed: total"]
    discount --> total
    shipping --> total
    total --> totalText["effect: render total"]
    shipping --> banner["effect: free-shipping banner"]
    items --> button["effect: enable Place order"]
```

تجلس الإشارات على اليسار، والمحسوبات في الوسط، والآثار على اليمين. يعلّم تغيير `items` كلًّا من `subtotal`، و`discount`، و`shipping`، و`total` قديمًا ويضع الآثار الثلاثة المعتمدة عليها في طابور. وحين تعمل الآثار، يسحب `total` القيمة `subtotal` مرة واحدة مع أنه يبلغها عبر مسارين («الماسة» في الرسم البياني)، ولا تعمل أبدًا الآثار التي لا تعتمد على `items`.

## مثال

تنفيذ إشارات مدمج في نحو 100 سطر، تليه سلة الدفع المبنية عليه. يدعم الإشارات، والمحسوبات الكسولة، والآثار بالتنظيف، والتجميع. وتضيف المكتبات الحقيقية قواطع مساواة، وكشف الدورات، وجدولة أفضل، لكن الآليات الجوهرية هي هذه.

```typescript
interface Source { observers: Set<Observer> }
interface Observer { sources: Set<Source>; markStale(): void }

let currentObserver: Observer | null = null;
let batchDepth = 0;
let flushing = false;
const queuedEffects = new Set<EffectNode>();

function track(source: Source): void {
  if (!currentObserver) return;
  source.observers.add(currentObserver);
  currentObserver.sources.add(source);
}

function notify(source: Source): void {
  for (const observer of [...source.observers]) observer.markStale();
}

function untrackAll(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

function runTracked<T>(observer: Observer, fn: () => T): T {
  untrackAll(observer); // dependencies are re-discovered on every run
  const previous = currentObserver;
  currentObserver = observer;
  try {
    return fn();
  } finally {
    currentObserver = previous;
  }
}

export interface ReadonlySignal<T> { readonly value: T; peek(): T }
export interface Signal<T> extends ReadonlySignal<T> { value: T }

class SignalNode<T> implements Source, Signal<T> {
  readonly observers = new Set<Observer>();
  constructor(private current: T) {}
  get value(): T { track(this); return this.current; }
  set value(next: T) {
    if (Object.is(next, this.current)) return;
    this.current = next;
    batch(() => notify(this));
  }
  peek(): T { return this.current; }
}

class ComputedNode<T> implements Source, Observer, ReadonlySignal<T> {
  readonly observers = new Set<Observer>();
  readonly sources = new Set<Source>();
  private stale = true;
  private cached: T | undefined;
  constructor(private readonly compute: () => T) {}
  markStale(): void {
    if (this.stale) return;
    this.stale = true;
    notify(this);
  }
  get value(): T { track(this); return this.peek(); }
  peek(): T {
    if (this.stale) {
      this.cached = runTracked(this, this.compute);
      this.stale = false;
    }
    return this.cached as T;
  }
}

class EffectNode implements Observer {
  readonly sources = new Set<Source>();
  private cleanup: (() => void) | undefined;
  private disposed = false;
  constructor(private readonly fn: () => void | (() => void)) {}
  markStale(): void { if (!this.disposed) queuedEffects.add(this); }
  run(): void {
    if (this.disposed) return;
    this.cleanup?.();
    const result = runTracked(this, this.fn);
    this.cleanup = typeof result === "function" ? result : undefined;
  }
  dispose(): void {
    this.disposed = true;
    this.cleanup?.();
    untrackAll(this);
    queuedEffects.delete(this);
  }
}

function flushEffects(): void {
  if (flushing) return; // the outer loop will pick up newly queued effects
  flushing = true;
  try {
    while (queuedEffects.size > 0) {
      const effects = [...queuedEffects];
      queuedEffects.clear();
      for (const effect of effects) effect.run();
    }
  } finally {
    flushing = false;
  }
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    if (--batchDepth === 0) flushEffects();
  }
}

export function signal<T>(initial: T): Signal<T> {
  return new SignalNode(initial);
}

export function computed<T>(fn: () => T): ReadonlySignal<T> {
  return new ComputedNode(fn);
}

export function effect(fn: () => void | (() => void)): () => void {
  const node = new EffectNode(fn);
  node.run();
  return () => node.dispose();
}
```

تصرّح السلة بحالتها واشتقاقاتها مرة واحدة. وتربط الآثار قيمًا فردية بعقد DOM فردية، فلا يلمس تغيير كمية إلا النص الذي يُظهر رقمًا متغيرًا.

```typescript
interface LineItem { sku: string; name: string; unitCents: number; quantity: number }
interface Coupon { code: string; percentOff: number }

const FREE_SHIPPING_CENTS = 7_500;
const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

const items = signal<readonly LineItem[]>([
  { sku: "TENT-2P", name: "Two-person tent", unitCents: 18_900, quantity: 1 },
  { sku: "MUG-TI", name: "Titanium mug", unitCents: 2_400, quantity: 2 },
]);
const coupon = signal<Coupon | null>(null);
const addressValid = signal(false);

const subtotal = computed(() => items.value.reduce((sum, i) => sum + i.unitCents * i.quantity, 0));
const discount = computed(() => {
  const c = coupon.value;
  return c ? Math.round((subtotal.value * c.percentOff) / 100) : 0;
});
const shipping = computed(() => (subtotal.value - discount.value >= FREE_SHIPPING_CENTS ? 0 : 899));
const total = computed(() => subtotal.value - discount.value + shipping.value);
const canPlaceOrder = computed(() => items.value.length > 0 && addressValid.value);

function bindText(selector: string, source: ReadonlySignal<number>): () => void {
  const node = document.querySelector(selector);
  if (!node) throw new Error(`missing ${selector}`);
  return effect(() => {
    node.textContent = usd.format(source.value / 100);
  });
}

bindText("#subtotal", subtotal);
bindText("#discount", discount);
bindText("#total", total);

effect(() => {
  const banner = document.querySelector<HTMLElement>("#free-shipping");
  if (banner) banner.hidden = shipping.value !== 0;
});

effect(() => {
  const button = document.querySelector<HTMLButtonElement>("#place-order");
  if (button) button.disabled = !canPlaceOrder.value;
});

export function setQuantity(sku: string, quantity: number): void {
  items.value = items.value
    .map((i) => (i.sku === sku ? { ...i, quantity } : i))
    .filter((i) => i.quantity > 0);
}

export function applyCouponAndAddress(code: string, percentOff: number): void {
  // One batch: effects run once, after both writes, and never see half the change.
  batch(() => {
    coupon.value = { code, percentOff };
    addressValid.value = true;
  });
}

setQuantity("MUG-TI", 3);
```

لاحظ أن `items` يُستبدل بمصفوفة جديدة بدلًا من تغييره. تقارن الإشارة بـ`Object.is`، فالتغيير في المكان سيمر دون ملاحظة؛ والتحديثات غير القابلة للتغيير (أو مخزن تفاعلي عميق) جزء من العقد.

## متى تستخدمه

- الواجهات ذات الحالة المشتقة الكثيرة: النماذج بالتحقق، والسلال والتسعير، ولوحات المعلومات، والمحررات، وجداول البيانات.
- التحديثات الصغيرة المتكررة حيث تكلّف إعادة عرض شجرة مكونات كاملة كثيرًا، مثل البيانات الحية، وتفاعلات السحب، والرسوم المتحركة المدفوعة بالحالة.
- تريد أن تتشارك المكونات والوحدات الحالة دون مرسل مركزي، ودون كود اشتراك وإلغاء اشتراك يدوي.
- إطارك مبني على الإشارات (Solid، وPreact Signals، وAngular، وVue، وSvelte 5، وQwik)؛ استخدم بدائياته بدلًا من وضع نظام حالة آخر فوقه.
- تحتاج ضمانات اتساق للقيم المشتقة: لا حالة مرئية محسوبة من تغييرات نصف مطبقة.

## متى لا تستخدمه

- الشاشات البسيطة ذات الحالة المشتركة أو المشتقة القليلة، حيث حالة المكوّن المحلية وإعادة العرض سريعتان بما يكفي.
- حين يقدّر الفريق سجلًا صريحًا قابلًا لإعادة التشغيل لكل تغيير حالة (التصحيح بالسفر عبر الزمن، وتدقيق إجراءات المستخدم). يجعل [فلَكس](../فلَكس/) أو [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/) كل تغيير رسالة صريحة.
- نمذجة تدفقات الأحداث بدلالات توقيت (التأجيل، والنوافذ، ودمج المصادر). تحمل الإشارة قيمة حالية؛ استخدم مكتبة تدفقات أو [التأخير والخنق](../التأخير-والخنق/) لبُعد الزمن.
- داخل إطار نموذج عرضه غير مبني لها. قد يخلق تركيب الإشارات على إطار قائم على إعادة العرض مصدرين متنافسين للحقيقة.
- حين يعتمد الكود بكثافة على تغيير الكائنات المتداخلة في مكانها ولا تستطيع تبني التحديثات غير القابلة للتغيير أو مخزنًا تفاعليًا عميقًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا تلمس التحديثات إلا ما يعتمد على التغيير | الاعتماديات الضمنية أصعب تتبعًا من الاشتراكات الصريحة |
| تبقى القيم المشتقة متسقة تلقائيًا، خالية من الخلل | القراءة خارج سياق تتبع لا تشترك بصمت |
| لا تكلّف المحسوبات الكسولة شيئًا حتى يقرأها شيء | قد تخلق الآثار التي تكتب إلى الإشارات حلقات وتتاليات تحديث |
| لا يحتاج الكتّاب أبدًا معرفة القرّاء | تفاجئ دلالات المساواة الناس (تمر التغييرات في المكان دون ملاحظة) |
| تعالج الاعتماديات الديناميكية المنطق الشرطي بشكل صحيح | تسربات ذاكرة إن لم يُتخلص من الآثار مع مالكيها |

التوتر المحوري بين التلقائي والصريح. تزيل الإشارات فئة كاملة من العلل (التحديثات المنسية، وإعادة الحساب المزدوجة، والحالة المشتقة غير المتسقة) بتتبع الاعتماديات نيابة عنك، وبالمقابل لا يكون تدفق البيانات مرئيًا إلا وقت التشغيل. وحين يتحدث شيء بشكل غير متوقع، تصحح الرسم البياني بدلًا من قراءة الكود من الأعلى إلى الأسفل. أبقِ الرسم البياني ضحلًا وحسن التسمية، وأبقِ الآثار الجانبية في عدد صغير من الآثار واضحة الملكية، وفضّل المحسوبات على الآثار التي تكتب إشارات أخرى.

## ملاحظات التنفيذ

- **فضّل المحسوبات على الآثار.** اشتق القيم بـ`computed`؛ واحتفظ بالآثار للحد مع العالم الخارجي (DOM، والتخزين، والشبكة). والأثر الذي يكتب إشارة مصدر شائع للحلقات.
- **امتلك الآثار وتخلّص منها.** اربط كل أثر بمكوّن أو نطاق يتخلص منه، وإلا تعيش الاشتراكات أطول من العناصر التي تحدّثها. وتفعل الأطر هذا عبر أشجار الملكية.
- **استخدم `peek` للقراءات غير المتتبعة.** القراءة دون اشتراك مفيدة في معالجات الأحداث وللقيم التي ينبغي ألا تطلق إعادات تشغيل.
- **جمّع الكتابات المترابطة.** جمّع الكتابات التي تنتمي معًا حتى تعمل الآثار مرة وترى حالة متسقة.
- **قواطع المساواة.** توقف تنفيذات الإنتاج الانتشار حين تساوي القيمة الجديدة لمحسوب القديمة؛ أضف هذا قبل استخدام التنفيذ التجريبي أعلاه لأي شيء حقيقي.
- **البيانات غير المتزامنة.** الإشارات متزامنة. غلّف عمليات الجلب في تجريد مورد يكشف التحميل، والخطأ، والقيمة إشارات، وألغِ الطلبات القديمة.
- **اختبر الرسم البياني، لا DOM.** المحسوبات دوال نقية للإشارات: اضبط المدخلات، واقرأ المخرجات، ولا عرض مطلوب.

## استخدامات معروفة

- قدّم Knockout (2010) القابلات للمراقبة والقابلات للمراقبة المحسوبة مع تتبع اعتماديات تلقائي إلى تطوير الويب السائد، في سياق [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/).
- تطبق MobX النموذج نفسه على حالة التطبيق، عادةً مع React.
- جعل S.js وSolid «الإشارات» المصطلح الفني وبنيا عارضًا يحدّث عقد DOM مباشرة منها، بلا DOM افتراضي.
- تبني `ref` و`computed` في Vue، وPreact Signals، وإشارات Angular، وrunes في Svelte 5، وQwik كلها على تفاعلية على طراز الإشارات.
- بلغ مقترح TC39 لإضافة الإشارات إلى JavaScript المرحلة 1 عام 2024، بهدف إعطاء الأطر لبًّا مشتركًا قابلًا للتشغيل البيني.

## أنماط ذات صلة

- [المراقب](../المراقب/): فكرة الاشتراك الأساسية؛ تجعل الإشارات الاشتراك تلقائيًا وتضيف اشتقاقات مخزنة مؤقتًا.
- [التذكّر](../التذكّر/): المحسوبات دوال مُذكّرة تُبطل ذاكرتها المؤقتة بتتبع الاعتماديات.
- [التقييم الكسول](../التقييم-الكسول/): لا تُقيّم المحسوبات إلا حين تُقرأ، فالاشتقاقات غير المستخدمة لا تكلّف شيئًا.
- [النموذج والعرض ونموذج العرض](../النموذج-والعرض-ونموذج-العرض/): كانت نماذج العرض المبنية من القابلات للمراقبة أول استخدام واسع للتفاعلية على طراز الإشارات.
- [فلَكس](../فلَكس/): يركّز التغييرات عبر مرسل ومخزن؛ وتوزع الإشارات انتشار التغيير عبر رسم بياني.
- [النموذج والعرض والتحديث](../النموذج-والعرض-والتحديث/): يعيد حساب العرض من حالة واحدة بعد كل رسالة؛ وتحدّث الإشارات الأجزاء المتأثرة فقط.
- [المزوّد](../المزوّد/): طريقة شائعة لتسليم الإشارات المشتركة إلى شجرة فرعية من المكونات.

## المراجع وقراءات إضافية

- TC39، مستودع مقترح «Signals» (المرحلة 1). <https://github.com/tc39/proposal-signals>
- توثيق Solid، «Reactivity». <https://docs.solidjs.com/concepts/reactivity>
- Ryan Carniato، «A Hands-on Introduction to Fine-Grained Reactivity»، DEV Community. <https://dev.to/ryansolid/a-hands-on-introduction-to-fine-grained-reactivity-3ndf>
- توثيق Angular، «Signals». <https://angular.dev/guide/signals>
- توثيق Preact، «Signals». <https://preactjs.com/guide/v10/signals/>
- توثيق Vue.js، «Reactivity in Depth». <https://vuejs.org/guide/extras/reactivity-in-depth.html>
- توثيق Knockout، «Observables». <https://knockoutjs.com/documentation/observables.html>
- Adam Haile، مستودع S.js. <https://github.com/adamhaile/S>
- توثيق MobX. <https://mobx.js.org/README.html>
- ويكيبيديا، «Reactive programming». <https://en.wikipedia.org/wiki/Reactive_programming>
