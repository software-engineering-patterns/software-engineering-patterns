---
title: التفويض
slug: التفويض
category: object-oriented-design
kind: pattern
summary: اجعل الكائن يسلّم جزءًا من عمله إلى كائن آخر يحمله، بدلًا من وراثة ذلك العمل من صنف أب، فتأتي إعادة الاستخدام من تركيب تتحكم فيه.
aliases:
  - التفويض
  - التمرير
  - نمط التفويض
  - Delegation
  - Forwarding
  - Delegation pattern
tags:
  - composition
  - code-reuse
  - inheritance
  - prototypes
related:
  - التركيب-بدلًا-من-الوراثة
  - المزخرف
  - الوكيل
  - الاستراتيجية
  - استبدال-الصنف-الأعلى-بمفوَّض
  - استبدال-الصنف-الفرعي-بمفوَّض
  - الرجل-الوسيط
  - المزيج
---
# التفويض

## ملخص

التفويض يعني أن الكائن يجيب عن بعض الطلبات بتمريرها إلى كائن آخر، مفوَّضه، بدلًا من معالجتها بنفسه أو وراثة معالجتها من صنف أب. يختار الكائن المفوِّض بالضبط ما يكشفه، ويستطيع تبديل المفوَّض وقت التشغيل، ويحتفظ بثوابته. والتفويض هو الآلية الكامنة تحت أنماط مألوفة كثيرة، منها [الاستراتيجية](../الاستراتيجية/) و[المزخرف](../المزخرف/) و[الوكيل](../الوكيل/)، وهو الشكل العملي لـ[التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/).

## أسماء أخرى

التمرير (Forwarding)، ونمط التفويض. وهذه، بالمعنى الدقيق، أشياء مختلفة، والفرق مهم:

- **التفويض بمعنى هنري ليبرمان (Henry Lieberman)** (1986) آلية لغوية: حين يمرر كائن رسالة إلى مفوَّضه، يظل `this` (أو `self`) يشير إلى المستقبِل الأصلي. وتعمل سلسلة النماذج الأولية في JavaScript ولغة Self بهذه الطريقة.
- **[التمرير](https://en.wikipedia.org/wiki/Forwarding_(object-oriented_programming))** هو ما تفعله أغلب الشيفرة القائمة على الأصناف: يستدعي الغلاف طريقة على المساعد، وداخل تلك الطريقة يكون `this` هو المساعد.
- **المفوَّض بمعنى Cocoa** كائن يستشيره إطار عمل لتخصيص السلوك، مثل عرض جدول يسأل مفوَّضه عن ارتفاع الصف.

أغلب «التفويض» اليومي في TypeScript تمرير، وأحيانًا يمرر المفوِّض نفسه حتى يستطيع المفوَّض الاتصال به عائدًا. تغطي هذه الصفحة الثلاثة وتذكر أيها يستخدم كل مثال. وتتناول [مقالة ويكيبيديا عن التفويض](https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)) المعنى اللغوي بعمق أكبر.

## الغرض

إعادة استخدام السلوك بتركيب الكائنات وقت التشغيل بدلًا من الوراثة من الأصناف وقت الترجمة، حتى يتحكم الكائن المعيد للاستخدام في واجهته ويستطيع تغيير الكائن الذي يعتمد عليه. ويصف كتاب *Design Patterns* التفويض بأنه طريقة لجعل التركيب قويًا لإعادة الاستخدام قوة الوراثة.

## المشكلة

تأمل جزء حفظ المخزون في نظام مستودعات. مستويات المخزون ربط من SKU إلى كمية، ولاحظ أحدهم أن JavaScript فيها `Map` أصلًا. فبدت النسخة الأولى هكذا:

```typescript
class StockLevels extends Map<string, number> {
  reserve(sku: string, quantity: number): void {
    const available = this.get(sku) ?? 0;
    if (quantity > available) throw new Error(`Insufficient stock for ${sku}`);
    this.set(sku, available - quantity);
  }
}
```

عملت لدورة عمل واحدة. ثم ظهرت المشكلات. استدعى مطوّر `stock.set("KETTLE-01", -4)` أثناء إصلاح بيانات، لأن `set` عامة وتقبل أي رقم. واستدعى آخر `stock.clear()` في أداة مساعدة للاختبار عملت مصادفةً على نسخة مشتركة. وطلب فريق التدقيق تسجيل كل تغيير في المخزون، فأعاد أحدهم تعريف `set` لتضيف إلى سجل تدقيق، ثم اكتشف أن مُنشئ `Map` يستدعي `set` لكل مدخل أولي، منتجًا سجلات تدقيق لبيانات حُمّلت فقط من قاعدة البيانات. وأخيرًا، أراد الفريق نقل مستويات المخزون إلى Redis، فوجد أن كل مستدعٍ يعتمد على واجهة `Map` الكاملة، بما فيها `forEach` و`entries` و`size`.

جعلت الوراثة `StockLevels` تعد بكل ما تعد به `Map`، وربطت سلوكها بالاستدعاءات الذاتية الداخلية لـ`Map`، وثبّتت تخزينها وقت الترجمة. ولم يُقصد شيء من ذلك. أراد الصنف مكانًا لحفظ الأرقام، لا أن يكون خريطة.

## السياق والقوى المؤثرة

- **تريد إعادة الاستخدام، لا علاقة «هو».** `StockLevels` تستخدم خريطة؛ وليست خريطة.
- **ينبغي أن تكون الواجهة العامة لك.** كشف كل طريقة موروثة يمنح المستدعين طرقًا لكسر الثوابت.
- **الأحشاء الداخلية للصنف الأب ليست عقدًا مستقرًا.** إعادة تعريف طريقة يستدعيها الصنف الأب على نفسه تربطك بتطبيقه، وهذه مشكلة «الصنف الأساسي الهش».
- **قد يحتاج المتعاون إلى التغير.** في الذاكرة اليوم، ومخزن بعيد غدًا، وبديل مزيف في الاختبارات.
- **للتمرير كلفة.** كل عملية مكشوفة تحتاج إلى طريقة تمرر الاستدعاء، والإفراط فيه ينتج أصنافًا لا تفعل شيئًا آخر.
- **أحيانًا يحتاج المساعد إلى المستدعي.** المفوَّض الذي يتخذ قرارات قد يحتاج إلى طرح أسئلة على الكائن المفوِّض، ما يُدخل مرجعًا خلفيًا.

## الحل

احمل المساعد في حقل ومرّر إليه فقط الطلبات التي لها معنى لصنفك. وحين يحتاج المفوَّض إلى سياق، مرّر الكائن المفوِّض (أو البيانات التي يحتاجها) وسيطًا.

المشاركون هم:

- **المفوِّض**: الكائن الذي يتحدث إليه العملاء. يملك الواجهة العامة والثوابت.
- **المفوَّض**: الكائن الذي يؤدي جزءًا من العمل. ونوعه واجهة حتى يمكن استبداله.
- **العميل**: الشيفرة التي تستخدم المفوِّض ولا ترى المفوَّض أبدًا.

مثال GoF نفسه `Window` تفوّض حساب المساحة إلى `Rectangle` بدلًا من الوراثة منها. والخطوة نفسها تظهر كلما اكتسب صنف متعاونًا عبر مُنشئه، وهذا [حقن التبعيات](../حقن-التبعيات/) العادي. وتختلف الأنماط المبنية على التفويض بالغرض: تفوّض الاستراتيجية خوارزمية حتى تتغير، ويفوّض المزخرف إلى الواجهة نفسها مع إضافة سلوك، ويفوّض الوكيل مع التحكم في الوصول، وتفوّض [الحالة](../الحالة/) إلى كائن يتغير مع تغير حالة المفوِّض.

## البنية

```mermaid
classDiagram
    class StockLevels {
        -store: StockStore
        -policy: ReorderPolicy
        +available(sku) number
        +reserve(sku, qty)
        +receive(sku, qty)
    }
    class StockStore {
        <<interface>>
        +get(sku) number
        +set(sku, qty)
    }
    class ReorderPolicy {
        <<interface>>
        +check(sku, levels) ReorderRequest or null
    }
    class InMemoryStockStore
    class MinMaxReorderPolicy
    StockLevels o--> StockStore : forwards storage
    StockLevels o--> ReorderPolicy : delegates decision
    StockStore <|.. InMemoryStockStore
    ReorderPolicy <|.. MinMaxReorderPolicy
    ReorderPolicy ..> StockLevels : calls back
```

تكشف `StockLevels` ثلاث عمليات مجال وتحفظ ثوابتها. وتُمرَّر طلبات التخزين إلى `StockStore`، التي قد تكون في الذاكرة، أو في Redis، أو بديلًا مزيفًا للاختبار. وتُفوَّض قرارات إعادة الطلب إلى `ReorderPolicy`، وتمرر `StockLevels` نفسها إلى السياسة حتى تقرأ السياسة المستويات الحالية. وذلك المرجع الخلفي هو التقريب القائم على الأصناف لتفويض ليبرمان: يعمل المفوَّض في سياق المستقبِل الأصلي.

## مثال

لمفوَّض التخزين واجهة ضيقة عن قصد. ولا تكشف `StockLevels` إلا ما له معنى للمخزون.

```typescript
interface StockStore {
  get(sku: string): number;
  set(sku: string, quantity: number): void;
}

class InMemoryStockStore implements StockStore {
  readonly #levels = new Map<string, number>();
  constructor(initial: Iterable<[string, number]> = []) {
    for (const [sku, qty] of initial) this.#levels.set(sku, qty);
  }
  get(sku: string) { return this.#levels.get(sku) ?? 0; }
  set(sku: string, quantity: number) { this.#levels.set(sku, quantity); }
}

interface ReorderRequest { sku: string; quantity: number }

interface ReorderPolicy {
  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null;
}

class MinMaxReorderPolicy implements ReorderPolicy {
  constructor(private readonly rules: Record<string, { min: number; max: number }>) {}

  check(sku: string, levels: Pick<StockLevels, "available">): ReorderRequest | null {
    const rule = this.rules[sku];
    if (!rule) return null;
    const onHand = levels.available(sku);
    return onHand < rule.min ? { sku, quantity: rule.max - onHand } : null;
  }
}
```

يملك المفوِّض القواعد وأثر التدقيق، ويمرر كل ما عدا ذلك:

```typescript
interface StockChange { sku: string; delta: number; reason: "reserve" | "receive"; at: Date }

class StockLevels {
  readonly #audit: StockChange[] = [];

  constructor(
    private readonly store: StockStore,
    private readonly policy: ReorderPolicy,
    private readonly onReorder: (request: ReorderRequest) => void,
  ) {}

  available(sku: string): number {
    return this.store.get(sku); // plain forwarding
  }

  reserve(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    const onHand = this.store.get(sku);
    if (quantity > onHand) throw new Error(`Insufficient stock for ${sku}: ${onHand} on hand`);
    this.#apply(sku, -quantity, "reserve");
    const request = this.policy.check(sku, this); // delegate gets the delegator
    if (request) this.onReorder(request);
  }

  receive(sku: string, quantity: number): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new Error("Quantity must be a positive integer");
    this.#apply(sku, quantity, "receive");
  }

  history(): readonly StockChange[] {
    return this.#audit;
  }

  #apply(sku: string, delta: number, reason: StockChange["reason"]): void {
    this.store.set(sku, this.store.get(sku) + delta);
    this.#audit.push({ sku, delta, reason, at: new Date() });
  }
}

const stock = new StockLevels(
  new InMemoryStockStore([["KETTLE-01", 12], ["MUG-02", 40]]),
  new MinMaxReorderPolicy({ "KETTLE-01": { min: 5, max: 20 } }),
  (r) => console.log(`Reorder ${r.quantity} x ${r.sku}`),
);

stock.reserve("KETTLE-01", 8); // logs "Reorder 16 x KETTLE-01"
console.log(stock.available("KETTLE-01"), stock.history().length); // 4 1
// stock.set(...) and stock.clear() no longer exist, and loading data creates no audit records.
```

لاحظ أن السياسة تتلقى `Pick<StockLevels, "available">`، لا الصنف كله. تمرير المفوِّض مفيد، لكن تضييق ما يستطيع المفوَّض رؤيته يمنع المرجع الخلفي من أن يصبح تبعية ثنائية الاتجاه على كل شيء.

وللمقارنة، إليك التفويض بمعنى ليبرمان، الذي تمنحك إياه JavaScript عبر النماذج الأولية. تُوجد الطريقة على النموذج الأولي، لكن `this` هو الكائن الذي تلقى الاستدعاء:

```typescript
interface Warehouse { code: string; cutoffHour: number; label(): string }

const defaults: Warehouse = {
  code: "DEFAULT",
  cutoffHour: 15,
  label() { return `${this.code} (orders before ${this.cutoffHour}:00 ship today)`; },
};

const berlin: Warehouse = Object.create(defaults);
berlin.code = "BER-1";

console.log(berlin.label()); // "BER-1 (orders before 15:00 ship today)"
```

ليس لـ`berlin` حقلا `label` أو `cutoffHour` خاصان بها؛ فهي تفوّض الاثنين إلى `defaults`، وترى `label` القيمة `berlin.code` لأن `this` ما زال `berlin`. وهكذا تعمل أصناف JavaScript تحت السطح، ولهذا التفويض والوراثة قريبان وثيقان في تلك اللغة.

## متى تستخدمه

- حين تريد إعادة استخدام سلوك صنف دون كشف واجهته كلها أو وراثة ثوابته (وقدرته على كسر ثوابتك).
- حين ينبغي أن يكون المتعاون قابلًا للاستبدال وقت التشغيل أو في الاختبارات: التخزين، والنقل، وقواعد التسعير، والسياسات.
- حين يعيد صنف فرعي تعريف طرق في الصنف الأب يستدعيها الصنف الأب داخليًا، وتواصل التعثر في ترتيب الاستدعاءات الذاتية.
- حين يحتاج كائن إلى سلوك من عدة مصادر، وهو ما لا تستطيع الوراثة الأحادية توفيره.
- حين يتيح لك إطار عمل تخصيص السلوك بتوفير كائن يتصل به عائدًا (مفوَّض على طريقة Cocoa، أو كائن معالج أحداث، أو واجهة نقطة ارتكاز).
- حين تعيد الهيكلة بعيدًا عن الوراثة باستخدام [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/) أو [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/).

## متى لا تستخدمه

- حين تكون العلاقة حقًا «هو»، ويحترم الصنف الفرعي [مبدأ استبدال ليسكوف](../مبدأ-استبدال-ليسكوف/)، وتريد الواجهة الكاملة. فالوراثة أقصر وأوضح هناك.
- حين ستمرر كل طريقة تقريبًا دون تغيير. فذلك الصنف [الرجل الوسيط](../الرجل-الوسيط/)؛ أزله ودع العملاء يستخدمون المفوَّض، أو أعد النظر في الوراثة.
- حين يجلس اللاتوجيه الإضافي في حلقة ساخنة ويُظهر تحليل الأداء أنه مهم. وهذا نادر، لكنه حقيقي في الشيفرة العددية.
- حين لا تحتاج إلا إلى إضافة طرق قليلة إلى نوع تتحكم فيه. أضفها، بدلًا من بناء غلاف.
- حين يحتاج المفوَّض إلى كثير من الحالة الخاصة للمفوِّض لأداء عمله. فذلك [حسد الميزات](../حسد-الميزات/) متنكرًا، والمنطق ينتمي على الأرجح إلى المفوِّض.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يتحكم المفوِّض في واجهته العامة وثوابته | تحتاج كل عملية مكشوفة إلى طريقة تمرير |
| يمكن تبديل المفوَّضين وقت التشغيل وتزييفهم في الاختبارات | يتوزع السلوك على كائنات، فقراءة صنف واحد تروي جزءًا أقل من القصة |
| لا اعتماد على الاستدعاءات الذاتية الداخلية لصنف أب | قد تربك الهوية: المفوِّض والمفوَّض كائنان مختلفان |
| إعادة استخدام من عدة متعاونين في آن | المراجع الخلفية من المفوَّض إلى المفوِّض قد تنشئ ترابطًا محكمًا ثنائي الاتجاه |
| فواصل واضحة لأنماط مثل الاستراتيجية والمزخرف والوكيل | سلاسل التفويض الطويلة صعبة التصحيح وقد تخفي [سلاسل الرسائل](../سلاسل-الرسائل/) |

التوتر المحوري بين التحكم والراحة. تمنحك الوراثة كل طريقة مجانًا، بما فيها التي لم تردها، وتربطك بكيفية استدعاء الأب لنفسه. ويمنحك التفويض فقط ما تكتبه، وهو أكثر أمانًا ومرونة لكنه يعني شيفرة أكثر وكائنات أكثر. اختر التفويض حين تختلف الواجهة التي تريد تقديمها عن واجهة الشيء الذي تعيد استخدامه؛ واختر الوراثة حين تكونان متطابقتين حقًا ويكون الأب مصممًا للتوسيع.

## ملاحظات التنفيذ

- **اجعل نوع المفوَّض واجهة.** اعتمد على `StockStore`، لا `InMemoryStockStore`، حتى تستطيع استبداله.
- **ضيّق المراجع الخلفية.** حين يحتاج مفوَّض إلى المفوِّض، مرّر نوعًا ضيقًا (`Pick` أو واجهة صغيرة) بدلًا من الصنف كله.
- **ولّد التمرير فقط حين يستحق.** ليس في TypeScript صياغة تفويض مدمجة. تولّد الكلمة المفتاحية `by` في Kotlin والميزات المشابهة طرق التمرير؛ وفي TypeScript، اكتبها يدويًا واكشف طرقًا أقل بدلًا من اللجوء إلى كائن `Proxy` يمرر كل شيء ديناميكيًا.
- **انتبه لـ`this` عند تمرير الطرق.** `store.get` الممررة استدعاء رد تفقد مستقبِلها. استخدم الدوال السهمية أو `bind`.
- **انتبه لهوية الكائن.** إن كان المستدعون يقارنون الكائنات أو يستخدمونها مفاتيح في الخرائط، فقرّر هل ينبغي أن يروا المفوِّض أو المفوَّض، وكن متسقًا.
- **لا تمرر إلى كل شيء.** إن كانت طرق صنف كلها تمريرات من سطر واحد، ففكّر في [إزالة الرجل الوسيط](../إزالة-الرجل-الوسيط/).
- **اختبر المفوِّض بمفوَّض مزيف.** `InMemoryStockStore` واحد منها أصلًا؛ و`ReorderPolicy` وتدية تعيد دائمًا `null` تعزل منطق الحجز.

## استخدامات معروفة

- تطبّق سلسلة النماذج الأولية في JavaScript التفويض بمعنى ليبرمان: عمليات البحث عن الخصائص التي تخفق على كائن تستمر على نموذجه الأولي، مع ربط `this` بالكائن الأصلي.
- لغة Self، التي ألهمت نموذج الكائنات في JavaScript، مبنية على النماذج الأولية والتفويض.
- تدعم Kotlin تفويض الأصناف بالكلمة المفتاحية `by`، مولّدة طرق تمرير إلى مفوَّض يطبّق الواجهة نفسها.
- تستخدم UIKit وAppKit من Apple كائنات مفوَّضة في كل مكان، مثل `UITableViewDelegate`، التي يستشيرها عرض الجدول لقرارات التخطيط والاختيار.
- تمرر `java.util.Collections.unmodifiableList` في Java والأغلفة المشابهة عمليات القراءة إلى مجموعة داعمة وترفض عمليات الكتابة.

## أنماط ذات صلة

- [التركيب بدلًا من الوراثة](../التركيب-بدلًا-من-الوراثة/): المبدأ؛ والتفويض آليته اليومية.
- [الاستراتيجية](../الاستراتيجية/): تفوّض خوارزمية إلى كائن قابل للتبادل.
- [المزخرف](../المزخرف/): يفوّض إلى كائن بالواجهة نفسها مع إضافة سلوك حوله.
- [الوكيل](../الوكيل/): يفوّض إلى موضوع حقيقي مع التحكم في الوصول إليه.
- [المزيج](../المزيج/): طريقة بديلة لإعادة استخدام السلوك تُبقيه داخل سلسلة أصناف الكائن نفسه.
- [استبدال الصنف الأعلى بمفوَّض](../استبدال-الصنف-الأعلى-بمفوَّض/): إعادة الهيكلة من نسخة `extends Map` إلى النسخة المفوِّضة.
- [استبدال الصنف الفرعي بمفوَّض](../استبدال-الصنف-الفرعي-بمفوَّض/): تحوّل التنويعات المعبَّر عنها أصنافًا فرعية إلى مفوَّضين.
- [الرجل الوسيط](../الرجل-الوسيط/): رائحة الإفراط في التفويض.

## المراجع وقراءات إضافية

- Henry Lieberman، «Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems»، في *Proceedings of OOPSLA '86*، ACM، 1986. الورقة التي عرّفت التفويض آلية لغوية.
- David Ungar وRandall B. Smith، «Self: The Power of Simplicity»، في *Proceedings of OOPSLA '87*، ACM، 1987. لغة قائمة على النماذج الأولية مبنية على التفويض.
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يناقش الفصل الأول التفويض والتركيب مقابل الوراثة.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 18، «Favor composition over inheritance»، مع مثال غلاف التمرير والتمييز عن التفويض الحقيقي.
- Martin Fowler، *Refactoring: Improving the Design of Existing Code*، الطبعة الثانية، Addison-Wesley، 2018. «Replace Superclass with Delegate» و«Replace Subclass with Delegate» و«Hide Delegate» و«Remove Middle Man». <https://martinfowler.com/books/refactoring.html>
- MDN Web Docs، «Inheritance and the prototype chain». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain>
- توثيق Kotlin، «Delegation». <https://kotlinlang.org/docs/delegation.html>
- توثيق Apple للمطورين، «UITableViewDelegate». <https://developer.apple.com/documentation/uikit/uitableviewdelegate>
- ويكيبيديا، «Delegation pattern». <https://en.wikipedia.org/wiki/Delegation_pattern>
