---
title: التذكار
slug: التذكار
category: object-oriented-design
kind: pattern
summary: التقط الحالة الداخلية لكائن في لقطة معتمة يستطيع كائن آخر الاحتفاظ بها وإعادتها لاحقًا، حتى تُستعاد الحالة دون كسر التغليف.
aliases:
  - التذكار
  - الرمز
  - اللقطة
  - Memento
  - Token
  - Snapshot
tags:
  - gof
  - behavioral
  - undo
  - encapsulation
related:
  - الأمر
  - المكرّر
  - النموذج-الأولي
  - الكائن-غير-القابل-للتغيير
  - النسخ-عند-الكتابة
  - اللقطة
  - مصادر-الأحداث
  - واجهة-المستخدم-المتفائلة
---
# التذكار

## ملخص

يتيح التذكار لكائن (المُنشئ) أن يحزم حالته في لقطة لا يعرف قراءتها سواه. ويخزّن كائن آخر (الحارس) تلك اللقطات ويعيد واحدة منها حين يحين وقت التراجع، لكنه لا يستطيع النظر داخلها أو تغييرها. فتحصل على التراجع ونقاط الحفظ وتجارب «ماذا لو» دون كشف حقول المُنشئ لبقية البرنامج.

## أسماء أخرى

الرمز (Token)، وهو الاسم البديل المذكور في كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). وفي الاستخدام اليومي يقول الناس لقطة أو نقطة حفظ.

## الغرض

التقاط الحالة الداخلية لكائن وإخراجها، دون انتهاك [التغليف](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))، حتى يمكن إعادة الكائن إلى هذه الحالة لاحقًا. ونصفا هذه الجملة يتجاذبان، والنمط موجود لإرضاء كليهما: تغادر الحالة الكائن، ومع ذلك لا يستطيع أحد سوى الكائن قراءتها.

## المشكلة

خذ أداة بناء عروض الأسعار التي يستخدمها فريق مبيعات بين الشركات لتسعير أثاث المكاتب لعملاء من الشركات. لعرض السعر بنود، وكميات، وخصم متفاوض عليه، وتاريخ انتهاء، ومجموعة من قواعد الأعمال: لا يُسمح بخصومات تتجاوز 40%، ويجب أن تكون الكميات موجبة، ويجب أن يبقى المجموع فوق حد أدنى للهامش قبل إرسال العرض.

طلب مندوبو المبيعات ثلاثة أشياء:

- **التراجع**، عدة خطوات إلى الوراء، لأنهم يجرّبون وهم على الهاتف مع العملاء.
- **سيناريوهات «ماذا لو»**: «أرني المجموع مع زيادة 5% في سعر القائمة وخصم 15%، وإن نزل تحت الحد الأدنى، فأعد كل شيء كما كان».
- **العمليات الجماعية الآمنة**: ينبغي أن تنجح إعادة تسعير كل البنود بالكامل أو أن تترك العرض دون مساس.

كان الحل السريع أن يُسمح لمكوّن السجل بنسخ حقول العرض: `history.push({ lines: quote.lines, discount: quote.discount, ... })`. وأجبر ذلك صنف `Quote` على كشف كل حقل بدالة قراءة وتعيين عامة حتى يستطيع السجل قراءتها وكتابتها. وخلال أسابيع بدأت شيفرة أخرى تستخدم دوال التعيين تلك مباشرة، متجاوزة التحقق من الخصم، فوصل عرض بخصم 55% إلى عميل. وحين أضاف الفريق حقل `validUntil`، لم ينسخه السجل، فترك التراجع تاريخ الانتهاء متغيرًا بصمت. ولأن `quote.lines` كانت مصفوفة قابلة للتغيير يتشاركها العرض والسجل، فإن تعديل كمية غيّر النسخة «المحفوظة» أيضًا.

المشكلة الكامنة: التراجع يتطلب أن يحمل شخص من خارج الكائن حالته، والطريقة البديهية لفعل ذلك تكسر قدرة الكائن على حماية ثوابته.

## السياق والقوى المؤثرة

- **يجب تخزين الحالة خارج الكائن.** تعيش مكدسات التراجع ونقاط الحفظ والمسودات في مكوّنات أخرى بدورات حياة أخرى.
- **يجب أن يحتفظ الكائن بالتحكم في ثوابته.** فتح كل الحقول لحفظها واستعادتها يدعو إلى سوء الاستخدام.
- **يجب أن تكون الحالة المحفوظة كاملة ومتسقة.** اللقطة التي تفوّت حقلًا، أو تشارك مرجعًا قابلًا للتغيير، أسوأ من عدمها.
- **قد تكون اللقطات مكلفة.** نسخ مخطط كائنات كبير مع كل ضغطة مفتاح يكلّف ذاكرة ووقتًا.
- **ينبغي ألا يعتمد الحامل على التنسيق.** إذا عرف مكوّن السجل حقول العرض، فكل تغيير في الحقول يتموج إليه.

## الحل

دع المُنشئ ينشئ اللقطة بنفسه. فهو يعيد كائن تذكار لا تظهر محتوياته إلا للمُنشئ. يتلقى الحارس التذكارات، ويخزّنها كما يشاء، ثم يمرر واحدًا منها عائدًا إلى طريقة `restore` في المُنشئ. لا يرى الحارس إلا واجهة ضيقة (ربما تسمية وطابعًا زمنيًا)؛ ويرى المُنشئ الحالة الكاملة.

المشاركون هم:

- **المُنشئ**: الكائن الذي تُحفظ حالته، مثل `Quote`. ينشئ تذكارات لحالته الحالية ويستعيد نفسه منها.
- **التذكار**: اللقطة. يكشف واجهة ضيقة لكل من عدا المُنشئ وواجهة عريضة للمُنشئ.
- **الحارس**: يحتفظ بالتذكارات دون فحصها أو تعديلها، مثل `QuoteHistory` بمكدسي التراجع والإعادة.

تطبّق C++ الفصل بين «واجهة عريضة للمُنشئ وواجهة ضيقة للجميع» بأصناف `friend`. وليس في TypeScript أصدقاء، لكن `WeakMap` على مستوى الوحدة من التذكار إلى الحالة يعطي الأثر نفسه: يحمل الحارس كائنًا ليس فيه إلا تسمية، ولا تستطيع البحث عن الحالة خلفه إلا الشيفرة في وحدة المُنشئ.

تعتمد كلفة اللقطة على كيفية تمثيل الحالة. فإذا كانت حالة المُنشئ قابلة للتغيير، وجب أن يحمل التذكار نسخة عميقة. وإذا كانت الحالة [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/) يُستبدل مع كل تغيير، فاللقطة مجرد مرجع، وتتشارك اللقطات المتتالية أغلب بنيتها. وهذه الفكرة، القريبة من [النسخ عند الكتابة](../النسخ-عند-الكتابة/)، هي ما يجعل التراجع رخيصًا في مكتبات الحالة الحديثة.

## البنية

```mermaid
classDiagram
    class Quote {
        -state: QuoteState
        +addLine(line)
        +applyDiscount(percent)
        +save(label) QuoteMemento
        +restore(memento)
    }
    class QuoteMemento {
        +label: string
        +takenAt: Date
    }
    class QuoteState {
        <<private to Quote module>>
        lines
        discountPercent
        validUntil
    }
    class QuoteHistory {
        -undoStack: QuoteMemento[]
        -redoStack: QuoteMemento[]
        +record(label, change)
        +undo()
        +redo()
    }
    Quote ..> QuoteMemento : creates
    Quote ..> QuoteState : reads behind memento
    QuoteHistory o--> QuoteMemento : stores, never inspects
    QuoteHistory --> Quote : save and restore
```

يطلب `QuoteHistory` من `Quote` أن يحفظ نفسه قبل كل تغيير ويدفع التذكار الناتج إلى مكدس التراجع. وللتراجع، يسلّم تذكارًا عائدًا إلى `Quote.restore`. ولا يحمل التذكار في شكله العام إلا تسمية وطابعًا زمنيًا؛ وتجلس `QuoteState` الكاملة خلفه في تخزين لا تستطيع قراءته إلا وحدة العرض.

## مثال

يحتفظ المُنشئ بحالته قيمةً واحدة غير قابلة للتغيير ويستبدلها مع كل تغيير. وهذا يجعل اللقطات ثابتة الزمن ويضمن ألا يستطيع أحد تغيير حالة محفوظة:

```typescript
// quote.ts
export interface QuoteLine {
  readonly sku: string;
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface QuoteState {
  readonly customerId: string;
  readonly lines: readonly QuoteLine[];
  readonly discountPercent: number;
  readonly validUntil: string;
}

// The narrow interface everyone else sees.
export interface QuoteMemento {
  readonly label: string;
  readonly takenAt: Date;
}

// The wide interface: only this module can read what a memento holds.
const snapshots = new WeakMap<QuoteMemento, { owner: Quote; state: QuoteState }>();

export class Quote {
  private state: QuoteState;

  constructor(customerId: string, validUntil: string) {
    this.state = { customerId, lines: [], discountPercent: 0, validUntil };
  }

  addLine(line: QuoteLine): void {
    if (line.quantity <= 0) throw new RangeError("quantity must be positive");
    this.state = { ...this.state, lines: [...this.state.lines, Object.freeze({ ...line })] };
  }

  applyDiscount(percent: number): void {
    if (percent < 0 || percent > 40) throw new RangeError("discount must be between 0 and 40 percent");
    this.state = { ...this.state, discountPercent: percent };
  }

  repriceAll(factor: number): void {
    const lines = this.state.lines.map((l) => ({ ...l, unitPriceCents: Math.round(l.unitPriceCents * factor) }));
    this.state = { ...this.state, lines };
  }

  extend(validUntil: string): void {
    this.state = { ...this.state, validUntil };
  }

  get totalCents(): number {
    const gross = this.state.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - this.state.discountPercent / 100));
  }

  save(label: string): QuoteMemento {
    const memento: QuoteMemento = Object.freeze({ label, takenAt: new Date() });
    snapshots.set(memento, { owner: this, state: this.state }); // immutable, so no copy needed
    return memento;
  }

  restore(memento: QuoteMemento): void {
    const entry = snapshots.get(memento);
    if (!entry || entry.owner !== this) throw new Error("memento does not belong to this quote");
    this.state = entry.state;
  }
}
```

يدير الحارس السجل. ولا يرى أبدًا بندًا أو خصمًا:

```typescript
// quote-history.ts
import type { Quote, QuoteMemento } from "./quote";

export class QuoteHistory {
  private readonly undoStack: QuoteMemento[] = [];
  private readonly redoStack: QuoteMemento[] = [];

  constructor(private readonly quote: Quote, private readonly limit = 100) {}

  record<T>(label: string, change: () => T): T {
    const before = this.quote.save(label);
    try {
      const result = change();
      this.undoStack.push(before);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      return result;
    } catch (error) {
      this.quote.restore(before); // a failed change leaves no trace
      throw error;
    }
  }

  undo(): string | undefined {
    const memento = this.undoStack.pop();
    if (!memento) return undefined;
    this.redoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  redo(): string | undefined {
    const memento = this.redoStack.pop();
    if (!memento) return undefined;
    this.undoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  get entries(): string[] {
    return this.undoStack.map((m) => `${m.takenAt.toISOString()}  ${m.label}`);
  }
}
```

في الاستخدام، يمر كل تعديل عبر الحارس، وتجربة «ماذا لو» نقطة حفظ واستعادة مشروطة:

```typescript
import { Quote } from "./quote";
import { QuoteHistory } from "./quote-history";

const quote = new Quote("acme-corp", "2027-01-15");
const history = new QuoteHistory(quote);

history.record("Add standing desks", () =>
  quote.addLine({ sku: "DESK-STD", description: "Standing desk", quantity: 20, unitPriceCents: 48_000 }));
history.record("Add chairs", () =>
  quote.addLine({ sku: "CHAIR-ERG", description: "Ergonomic chair", quantity: 20, unitPriceCents: 32_000 }));
history.record("Volume discount", () => quote.applyDiscount(12));
quote.totalCents; // 1_408_000

history.undo();   // "Volume discount"
quote.totalCents; // 1_600_000
history.redo();

try {
  history.record("Manager override", () => quote.applyDiscount(55));
} catch {
  quote.totalCents; // still 1_408_000; the failed change was rolled back
}

// What-if: raise list prices 5% and offer 15% off; keep it only above the margin floor.
const checkpoint = quote.save("before what-if");
quote.repriceAll(1.05);
quote.applyDiscount(15);
if (quote.totalCents < 1_450_000) quote.restore(checkpoint);
quote.totalCents; // 1_408_000: the scenario came to 1_428_000, below the floor, so it was rolled back
```

لاحظ ما لم يستطع الحارس فعله: لم يستطع ضبط خصم 55% بالكتابة في حقل، ولم يستطع نسيان حقل `validUntil`، ولم يستطع إفساد حالة محفوظة بتغيير مصفوفة. وإضافة حقل جديد إلى `QuoteState` لا تتطلب أي تغيير في `QuoteHistory`.

## متى تستخدمه

- حين تحتاج إلى التراجع والإعادة، ويكون عكس كل عملية يدويًا معقدًا أو عرضة للخطأ.
- حين تريد نقاط حفظ: جرّب عملية أو سيناريو، وتراجع إن كانت النتيجة غير مقبولة.
- حين يجب أن تكون عملية متعددة الخطوات كلها أو لا شيء، وليس للكائن دعم مدمج للمعاملات.
- حين يجب أن يحمل مكوّن آخر الحالة السابقة لكائن، دون أن يستطيع قراءتها أو تغييرها.
- حين تعرض تغييرات متفائلة في واجهة المستخدم وتحتاج إلى عكسها إذا رفض الخادم التغيير.
- حين تكون الحالة غير قابلة للتغيير أصلًا، فتكون اللقطات شبه مجانية ولا يكلّف النمط إلا القليل.

## متى لا تستخدمه

- حين تكون الحالة ضخمة وقابلة للتغيير، وتكون اللقطات متكررة. فالنسخ العميقة لمخططات كبيرة مع كل تغيير بطيئة ونهمة للذاكرة؛ خزّن عمليات قابلة للعكس بـ[الأمر](../الأمر/) بدلًا من ذلك.
- حين يكون لكل عملية معكوس بسيط ودقيق («أضف 5» يُتراجع عنها بـ«اطرح 5»). فالأمر ذو طريقة `undo` أخف من لقطة كاملة.
- حين تحتاج إلى سجل دائم قابل للتدقيق لكل تغيير وسببه. فاللقطات تخبرك بما كانت عليه الحالة، لا بما حدث؛ وذلك [مصادر الأحداث](../مصادر-الأحداث/).
- حين تتضمن الحالة موارد خارجية: اتصالات مفتوحة، ورسائل بريد أُرسلت، ومدفوعات حُصّلت. فالتذكار يستعيد الذاكرة، لا العالم.
- حين لا تكون للكائن ثوابت تستحق الحماية. إذا كان سجل بيانات بسيطًا، فنسخه بـ`structuredClone` مقبول ولا يضيف النمط الرسمي شيئًا.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| يحافظ على التغليف: لا يقرأ حالته إلا المُنشئ | لقطات الحالة القابلة للتغيير تتطلب نسخًا عميقة تكلّف وقتًا وذاكرة |
| يبسّط المُنشئ؛ فهو لا يدير سجله بنفسه | لا يعرف الحراس حجم التذكارات وقد يكدّسون الذاكرة |
| التراجع دقيق وكامل، بما في ذلك الحقول المضافة لاحقًا | تحتاج اللغات التي لا وصول فيها للأصدقاء إلى حلول التفافية لإبقاء التذكارات معتمة |
| يعمل مع التغييرات الاعتباطية، لا مع ما له معكوس معروف فقط | تتخطى استعادة الحالة منطق المجال الذي أنتجها عادةً، فقد تخرج الآثار الجانبية والبيانات المشتقة عن التزامن |
| رخيص مع الحالة غير القابلة للتغيير والمشاركة البنيوية | التذكارات المحفوظة دائمًا تحتاج إلى تنسيق مستقر ذي إصدارات، ما يعيد الترابط |

التوتر المحوري بين تخزين الحالة وتخزين العمليات. يسجّل التذكار أين كنت، ما يجعل التراجع بسيطًا ودقيقًا لكنه قد يكون مكلفًا ولا يقول شيئًا عن كيف وصلت إلى هناك. ويسجّل الأمر ما فعلته، وهو مضغوط وقابل للشرح لكنه يحتاج إلى معكوس صحيح لكل عملية. وكثير من المحررات تستخدم الاثنين: الأوامر للسجل، والتذكارات داخل الأوامر التي يصعب حساب معكوسها.

## ملاحظات التنفيذ

- **اجعل الحالة غير قابلة للتغيير إن استطعت.** استبدال كائن حالة مجمّد مع كل تغيير يحوّل اللقطات إلى نسخ مراجع ويستبعد التغيير العرضي للحالات المحفوظة. ومكتبات مثل Immer تجعل ذلك عمليًا للبيانات المتداخلة.
- **وإلا فانسخ نسخًا عميقًا ومتعمدًا.** تتعامل `structuredClone` مع البيانات البسيطة والخرائط والمجموعات والتواريخ، لكن لا مع نسخ الأصناف ذات السلوك أو الدوال. اكتب طريقة لقطة صريحة حين تتضمن الحالة كائنات كهذه.
- **ضع حدًا للحارس.** حدّد سقفًا لسجل التراجع بالعدد أو بالحجم التقديري. فالمكدسات غير المحدودة تسريب ذاكرة شائع في جلسات التحرير الطويلة.
- **اربط التذكارات بمُنشئها.** استعادة تذكار في الكائن الخطأ خطأ خفي؛ ويتحقق المثال من الملكية.
- **خزّن تذكارات تدريجية حين تكون اللقطات كبيرة.** يشير كتاب GoF إلى أنه حين تحدث التغييرات بترتيب متوقع (كما في مكدس التراجع)، يمكن للتذكار أن يسجّل التغيير منذ السابق فقط.
- **حفظ التذكارات دائمًا يغيّر الصفقة.** التذكار المحفوظ على القرص أو في التخزين المحلي لـ«استئناف مسودتك» يحتاج إلى تنسيق قابل للتسلسل وذي إصدارات. عامله مخططًا وانقله بين الإصدارات، كما تعامل [اللقطة](../اللقطة/) لقطاتها.
- **استخدم النسخ تذكارات.** إنتاج التذكار بالنسخ على طريقة [النموذج الأولي](../النموذج-الأولي/) شائع حين يدعم المُنشئ نسخ نفسه أصلًا.
- **اقرنه بالتكرار.** يمكن لـ[المكرّر](../المكرّر/) أن يكشف موقعه تذكارًا، حتى يُوقف الاجتياز مؤقتًا ويُستأنف في مكان آخر.
- **استخدمه للتحديثات المتفائلة.** خذ تذكارًا قبل تطبيق تغيير [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/)؛ فإن رفضه الخادم، فاستعد.

## استخدامات معروفة

- تتضمن حزمة `javax.swing.undo` في Java Swing الصنف `StateEdit` والواجهة `StateEditable`، حيث يخزّن الكائن حالته قبل التعديل وبعده حتى يمكن التراجع عن التعديل باستعادتها.
- يحتفظ توثيق Redux حول تطبيق سجل التراجع بلقطات ماضية ومستقبلية لشجرة الحالة، وتستخدم Redux DevTools الحالات المسجّلة لتصحيح الأخطاء بالسفر عبر الزمن.
- ينتج Immer لقطات حالة غير قابلة للتغيير ومتشاركة بنيويًا، تستخدمها تطبيقات كثيرة تذكاراتٍ رخيصة للتراجع.
- تتيح نقاط الحفظ في SQL (`SAVEPOINT` و`ROLLBACK TO SAVEPOINT`) للمعاملة العودة إلى نقطة سابقة، وهي الفكرة نفسها مطبّقة داخل قاعدة بيانات.
- تلتقط [لقطات](https://en.wikipedia.org/wiki/Snapshot_(computer_storage)) الآلات الافتراضية وأنظمة الملفات حالة النظام حتى يمكن استعادتها لاحقًا، دون أن يعرف المستخدم التنسيق الداخلي.
- تلتقط حالات الحفظ ونقاط التفتيش في ألعاب الفيديو عالم اللعبة حتى يستطيع اللاعب العودة إليه.

## أنماط ذات صلة

- [الأمر](../الأمر/): يمكن للأوامر تخزين تذكار قبل التنفيذ واستعادته عند التراجع؛ والاثنان هما المكوّنان القياسيان لأنظمة التراجع.
- [المكرّر](../المكرّر/): يمكن التقاط موقع المكرّر تذكارًا لإيقاف الاجتياز مؤقتًا واستئنافه.
- [النموذج الأولي](../النموذج-الأولي/): النسخ طريقة مريحة لينتج المُنشئ تذكاره.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): تجعل الحالة غير القابلة للتغيير التذكارات رخيصة وآمنة، إذ اللقطة مجرد مرجع.
- [النسخ عند الكتابة](../النسخ-عند-الكتابة/): يشارك البنية غير المتغيرة بين الإصدارات، ما يُبقي اللقطات الكثيرة في المتناول.
- [اللقطة](../اللقطة/): تحفظ لقطات دورية لحالة التجميع لتسريع إعادة بنائها من الأحداث.
- [مصادر الأحداث](../مصادر-الأحداث/): تخزّن التغييرات لا الحالات، فيمكن إعادة بناء أي حالة سابقة وشرحها.
- [واجهة المستخدم المتفائلة](../واجهة-المستخدم-المتفائلة/): تعود إلى حالة محفوظة حين يرفض الخادم تغييرًا متفائلًا.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للتذكار في الفهرس.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول التذكار في ملحق الأنماط المتبقية.
- Joshua Bloch، *Effective Java*، الطبعة الثالثة، Addison-Wesley، 2018. البند 50، «Make defensive copies when needed»، يشرح أخطاء الاسم المستعار التي تعانيها اللقطات الساذجة.
- Chris Okasaki، *Purely Functional Data Structures*، Cambridge University Press، 1998. أسس بنى البيانات الدائمة، التي تجعل اللقطات الكثيرة رخيصة.
- Redux، «Implementing Undo History». <https://redux.js.org/usage/implementing-undo-history>
- توثيق Immer. <https://immerjs.github.io/immer/>
- Refactoring.Guru، «Memento». <https://refactoring.guru/design-patterns/memento>
- ويكيبيديا، «Memento pattern». <https://en.wikipedia.org/wiki/Memento_pattern>
