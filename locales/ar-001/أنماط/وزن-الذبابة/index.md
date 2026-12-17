---
title: وزن الذبابة
slug: وزن-الذبابة
category: object-oriented-design
kind: pattern
summary: شارك كائنًا واحدًا غير قابل للتغيير بين استخدامات كثيرة، بإبقاء الحالة المتطابقة في كل مكان داخله وتمرير الحالة المختلفة إليه من الخارج.
aliases:
  - وزن الذبابة
  - Flyweight
tags:
  - gof
  - structural
  - performance
  - memory
related:
  - مجمّع-الكائنات
  - الكائن-غير-القابل-للتغيير
  - كائن-القيمة
  - المفرد
  - المركّب
  - التذكّر
  - خريطة-الهوية
  - طريقة-المصنع
---
# وزن الذبابة

## ملخص

يقلل وزن الذبابة استهلاك الذاكرة حين يحتاج البرنامج إلى عدد كبير جدًا من الكائنات المتشابهة. تقسّم حالة كل كائن إلى حالة *جوهرية*، متطابقة عبر كائنات كثيرة ويمكن مشاركتها، وحالة *عارضة*، فريدة لكل استخدام. يحمل كائن وزن ذبابة واحد مشترك وغير قابل للتغيير الجزء الجوهري؛ ويحتفظ المستدعي بالجزء العارض ويمرّره حين يستدعي وزن الذبابة. ويضمن مصنعٌ ألا يُنشأ كل وزن ذبابة مميز إلا مرة واحدة.

## الغرض

استخدام المشاركة لدعم أعداد كبيرة من الكائنات دقيقة الحبيبات بكفاءة. الكائنات دقيقة الحبيبات (مقاعد، محارف، مربعات خرائط، جسيمات)، والأعداد كبيرة (من عشرات الآلاف إلى الملايين)، والمشاركة آمنة لأن الجزء المشترك لا يتغير أبدًا.

## المشكلة

يعرض موقع بيع التذاكر لديك خريطة مقاعد تفاعلية لملعب يتسع لستين ألف مقعد. أنشأت النسخة الأولى كائن `Seat` لكل مقعد، يحمل كل ما يلزم لرسمه وتسعيره: اسم القسم، وتسمية المستوى، والسعر، ولون التعبئة، ولون الحد، ومسار الأيقونة، وميزات الإتاحة، ونص سياسة الاسترداد، إضافة إلى صفه ورقمه وموضعه وحالته.

كانت بطيئة على متصفح سطح المكتب. وعلى الهواتف المتوسطة كان النظام يغلق التبويب لاستهلاكه ذاكرة مفرطة أثناء عمليات البيع الكبرى، أي بالضبط حين يكون الأمر في أشد أهميته. وكشفت لقطة للكومة المشكلة: كل مقعد يحمل نسخه الخاصة من سلاسل نصية ومصفوفات متطابقة لآلاف المقاعد. لا يوجد إلا نحو اثني عشر نوعًا مميزًا من المقاعد (النادي، والمدرج السفلي، والمدرج العلوي، والمقاعد الميسّرة، ومقاعد المرافقين، والرؤية المحدودة)، ومع ذلك حملت الصفحة ستين ألف نسخة من أوصافها. وجعلت توقفات جمع المهملات أثناء التمرير الخريطة تتلعثم.

البيانات الخاصة بكل مقعد التي تختلف فعلًا صغيرة: الموضع، والصف، والرقم، ونوع المقعد، وهل هو متاح. وكل ما عدا ذلك مشترك، لكن نموذج الكائنات لا يعرف ذلك.

## السياق والقوى المؤثرة

- **عدد الكائنات كبير.** عشرات الآلاف من النسخ أو أكثر، تُنشأ غالبًا دفعة واحدة.
- **أغلب الحالة مكرر.** أجزاء كبيرة من كل كائن متطابقة عبر نسخ كثيرة.
- **يمكن جعل الحالة المكررة غير قابلة للتغيير.** فالحالة المشتركة التي تتغير ستسرّب التغييرات إلى كل مستخدم.
- **يمكن أن تعيش الحالة الفريدة في مكان آخر.** يستطيع المستدعي حساب الجزء المختلف أو تخزينه وتمريره.
- **الهوية لا تهم.** لا تعتمد الشيفرة على أن يكون كل مقعد كائنًا مميزًا بهوية `===` خاصة به.
- **للوضوح ثمن.** تقسيم الحالة وتمرير البيانات العارضة في كل استدعاء يجعلان الشيفرة أقل بداهة من كائن بسيط لكل شيء.

## الحل

حدّد الحالة الجوهرية التي تتشاركها كائنات كثيرة وانقلها إلى صنف وزن ذبابة غير قابل للتغيير. أزل الحالة العارضة من ذلك الصنف وامنح طرق وزن الذبابة معاملات لها. ووجّه كل عمليات الإنشاء عبر مصنع أوزان ذبابة يخزّن النسخ مؤقتًا بمفتاحها الجوهري، فيعيد طلب النوع نفسه مرتين الكائن نفسه. ويخزّن العملاء الحالة العارضة بشكل مضغوط (غالبًا في مصفوفات) مع مرجع إلى وزن الذبابة أو فهرس له.

المشاركون هم:

- **وزن الذبابة**: الواجهة التي تقبل عملياتها الحالة العارضة، مثل `SeatType.draw(surface, x, y, status)`.
- **وزن الذبابة الملموس**: كائن غير قابل للتغيير يحمل الحالة الجوهرية، مثل `SeatType` واحد لـ«المدرج السفلي، ميسّر».
- **مصنع أوزان الذبابة**: ينشئ أوزان الذبابة ويخزّنها مؤقتًا بالمفتاح، وهو هنا `SeatTypeRegistry`. ولا يستدعي العملاء المُنشئ مباشرة أبدًا.
- **العميل**: يخزّن الحالة العارضة (الصف، والرقم، والموضع، والحالة) ومرجع وزن الذبابة، ويوفّر الحالة العارضة في كل استدعاء. وهو هنا `SeatMap`.

لأن أوزان الذبابة مشتركة، يجب أن تكون [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/). هذه هي القاعدة الوحيدة التي لا يمكنك ثنيها.

وتظهر فكرة الاحتفاظ بنسخة واحدة من كل قيمة مميزة نفسها بأسماء أخرى: [حجز السلاسل النصية](https://en.wikipedia.org/wiki/String_interning) للسلاسل، و[hash consing](https://en.wikipedia.org/wiki/Hash_consing) لبنى البيانات في اللغات الوظيفية.

## البنية

```mermaid
classDiagram
    class SeatMap {
        -xs: Float32Array
        -ys: Float32Array
        -typeIndex: Uint8Array
        -status: Uint8Array
        +render(surface)
        +quote(seatIds) number
    }
    class SeatTypeRegistry {
        -cache: Map~string, SeatType~
        +get(spec) SeatType
    }
    class SeatType {
        +tier: string
        +priceCents: number
        +fill: string
        +features: string[]
        +draw(surface, x, y, status)
        +label(section, row, seatNumber) string
    }
    SeatMap --> SeatTypeRegistry : asks for
    SeatTypeRegistry o--> "many" SeatType : caches
    SeatMap ..> SeatType : passes extrinsic state
```

يحمل `SeatMap` ستين ألف مقعد في صورة مصفوفات متوازية محددة الأنواع من الحالة العارضة، إضافة إلى جدول صغير من حفنة من أوزان الذبابة `SeatType`. ولرسم المقعد *i*، يبحث عن وزن الذبابة بالفهرس ويستدعي `draw` بموضع ذلك المقعد وحالته. ويضمن السجل أن المواصفات المتساوية تعطي نسخة `SeatType` نفسها.

## مثال

يحمل وزن الذبابة الحالة الجوهرية فقط، وهو مجمّد حتى لا يغيّره شيء عن طريق الخطأ:

```typescript
interface Surface {
  fillCircle(x: number, y: number, radius: number, color: string): void;
  strokeCircle(x: number, y: number, radius: number, color: string): void;
}

enum SeatStatus { Available = 0, Held = 1, Sold = 2 }

interface SeatTypeSpec {
  tier: "club" | "lower" | "upper";
  priceCents: number;
  accessible: boolean;
  restrictedView: boolean;
}

class SeatType {
  readonly fill: string;
  readonly features: readonly string[];

  constructor(readonly tier: SeatTypeSpec["tier"], readonly priceCents: number, accessible: boolean, restrictedView: boolean) {
    this.fill = { club: "#7c3aed", lower: "#2563eb", upper: "#0891b2" }[tier];
    this.features = Object.freeze([
      ...(accessible ? ["wheelchair space", "companion seat adjacent"] : []),
      ...(restrictedView ? ["restricted view"] : []),
    ]);
    Object.freeze(this);
  }

  draw(surface: Surface, x: number, y: number, status: SeatStatus): void {
    const color = status === SeatStatus.Available ? this.fill : "#9ca3af";
    surface.fillCircle(x, y, 4, color);
    if (this.features.length > 0) surface.strokeCircle(x, y, 5, "#f59e0b");
  }

  label(section: string, row: number, seatNumber: number): string {
    const price = (this.priceCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const extras = this.features.length ? `, ${this.features.join(", ")}` : "";
    return `Section ${section}, row ${row}, seat ${seatNumber}: ${price}${extras}`;
  }
}

class SeatTypeRegistry {
  private readonly cache = new Map<string, SeatType>();
  private readonly list: SeatType[] = [];

  /** Returns the shared instance and its small integer index. */
  get(spec: SeatTypeSpec): { type: SeatType; index: number } {
    const key = `${spec.tier}|${spec.priceCents}|${spec.accessible}|${spec.restrictedView}`;
    let type = this.cache.get(key);
    if (!type) {
      if (this.list.length === 255) throw new RangeError("too many seat types for a Uint8Array index");
      type = new SeatType(spec.tier, spec.priceCents, spec.accessible, spec.restrictedView);
      this.cache.set(key, type);
      this.list.push(type);
    }
    return { type, index: this.list.indexOf(type) };
  }

  byIndex(index: number): SeatType {
    const type = this.list[index];
    if (!type) throw new RangeError(`unknown seat type ${index}`);
    return type;
  }

  get size() { return this.list.length; }
}
```

يخزّن العميل الحالة العارضة بشكل مضغوط. تُبقي المصفوفات محددة الأنواع ستين ألف مقعد في بضعة مخازن متجاورة بدلًا من ستين ألف كائن في الكومة:

```typescript
interface SeatRecord { section: string; row: number; seat: number; x: number; y: number; spec: SeatTypeSpec }

class SeatMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly rows: Uint16Array;
  private readonly numbers: Uint16Array;
  private readonly typeIndex: Uint8Array;
  private readonly status: Uint8Array;
  private readonly sectionIndex: Uint16Array;
  private readonly sectionNames: string[] = []; // each distinct name stored once (interned)

  constructor(records: readonly SeatRecord[], private readonly types: SeatTypeRegistry) {
    const n = records.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.rows = new Uint16Array(n);
    this.numbers = new Uint16Array(n);
    this.typeIndex = new Uint8Array(n);
    this.status = new Uint8Array(n); // all Available
    this.sectionIndex = new Uint16Array(n);
    const sectionIds = new Map<string, number>();
    records.forEach((r, i) => {
      this.xs[i] = r.x;
      this.ys[i] = r.y;
      this.rows[i] = r.row;
      this.numbers[i] = r.seat;
      let sectionId = sectionIds.get(r.section);
      if (sectionId === undefined) {
        sectionId = this.sectionNames.push(r.section) - 1;
        sectionIds.set(r.section, sectionId);
      }
      this.sectionIndex[i] = sectionId;
      this.typeIndex[i] = types.get(r.spec).index;
    });
  }

  render(surface: Surface): void {
    for (let i = 0; i < this.xs.length; i++) {
      this.types.byIndex(this.typeIndex[i]!).draw(surface, this.xs[i]!, this.ys[i]!, this.status[i]! as SeatStatus);
    }
  }

  markSold(seatId: number): void { this.status[seatId] = SeatStatus.Sold; }

  tooltip(seatId: number): string {
    return this.types.byIndex(this.typeIndex[seatId]!).label(this.sectionNames[this.sectionIndex[seatId]!]!, this.rows[seatId]!, this.numbers[seatId]!);
  }

  quote(seatIds: readonly number[]): number {
    return seatIds.reduce((sum, id) => sum + this.types.byIndex(this.typeIndex[id]!).priceCents, 0);
  }
}
```

الاستخدام: حمّل المكان مرة واحدة، ثم اعرض وسعّر دون تخصيص ذاكرة لكل مقعد.

```typescript
const registry = new SeatTypeRegistry();

function* generateVenue(): Generator<SeatRecord> {
  for (let section = 101; section <= 140; section++) {
    for (let row = 1; row <= 30; row++) {
      for (let seat = 1; seat <= 50; seat++) {
        yield {
          section: String(section),
          row,
          seat,
          x: (section - 101) * 260 + seat * 5,
          y: row * 9,
          spec: { tier: row <= 10 ? "lower" : "upper", priceCents: row <= 10 ? 14_500 : 6_500, accessible: row === 1 && seat <= 4, restrictedView: seat > 47 },
        };
      }
    }
  }
}

const map = new SeatMap([...generateVenue()], registry);
console.log(registry.size); // a handful of shared SeatTypes for 60,000 seats
map.markSold(12);
console.log(map.tooltip(0)); // "Section 101, row 1, seat 1: $145.00, wheelchair space, companion seat adjacent"
console.log(map.quote([200, 201]));
```

تُنشأ أنواع المقاعد مرة واحدة ويتشاركها كل مقعد مطابق. ولا يخصص العرض شيئًا لكل مقعد، ما يزيل أيضًا أغلب ضغط جمع المهملات أثناء التمرير.

## متى تستخدمه

- حين تحتاج إلى كائنات كثيرة جدًا (عشرات الآلاف أو أكثر)، وتكون الذاكرة أو جمع المهملات مشكلة مقيسة، لا تخمينًا.
- حين يمكن جعل أغلب حالة كل كائن عارضة، فيبقى عدد صغير من التركيبات الجوهرية المميزة.
- حين يمكن أن تكون الحالة المشتركة غير قابلة للتغيير.
- حين لا تعتمد شيفرتك على هوية الكائنات دقيقة الحبيبات.
- المجالات النموذجية: المحارف في تخطيط النصوص، والمربعات والرسوم المتحركة في الخرائط والألعاب، والمقاعد في خرائط الأماكن، والخلايا في جداول البيانات، والجسيمات، والقيم الصغيرة المخزنة مؤقتًا مثل الأعداد الصحيحة المغلّفة أو السلاسل المحجوزة.

## متى لا تستخدمه

- حين يكون عدد الكائنات متواضعًا. فبضعة آلاف من الكائنات البسيطة نادرًا ما تمثل مشكلة في بيئات التشغيل الحديثة، والتقسيم يجعل الشيفرة أصعب قراءة.
- حين لا تكون الحالة الجوهرية مشتركة فعلًا: إذا كان لكل كائن تقريبًا تركيبة فريدة، فذاكرة المصنع المؤقتة لا تضيف إلا عبئًا.
- حين يجب أن تتغير الحالة المشتركة لكل كائن. فالحالة المشتركة القابلة للتغيير مصنع للأخطاء؛ امنح كل كائن نسخته الخاصة.
- حين تحتاج إلى إعادة استخدام كائنات مكلفة لعميل واحد في كل مرة (اتصالات قواعد البيانات، والمخازن المؤقتة). فذلك [مجمّع الكائنات](../مجمّع-الكائنات/): الكائنات المجمّعة تُستعار حصريًا ويمكنها حمل حالة قابلة للتغيير، بينما تُشارَك أوزان الذبابة في آن واحد ويجب أن تكون غير قابلة للتغيير.
- حين تحتاج إلى كائن معتمد واحد لكل صف في قاعدة البيانات حتى تُرى التحديثات في كل مكان. فذلك [خريطة الهوية](../خريطة-الهوية/)، وهي تتعلق بالاتساق لا بالذاكرة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| انخفاض كبير في الذاكرة والتخصيص حين تكون المشاركة عالية | الشيفرة أقل مباشرة: الحالة مقسّمة وتُمرَّر هنا وهناك |
| كائنات أقل تعني عملًا أقل لجمع المهملات | يجب على المستدعين تخزين الحالة العارضة وتوفيرها بشكل صحيح |
| الكائنات المشتركة غير القابلة للتغيير آمنة للخيوط بحكم بنائها | تكلّف عمليات البحث والمعاملات الإضافية بعض وقت المعالج لكل عملية |
| تغييرات العرض المشترك (لون مستوى) تحدّث كل استخدام دفعة واحدة | قد تنمو ذاكرة المصنع المؤقتة بلا حدود إذا لم تُضبط المفاتيح |
| يشجّع على تخزين مضغوط موجّه بالبيانات لحالة كل عنصر | يضيع الاستدلال بالهوية و`instanceof` على العناصر الفردية |

التوتر المحوري بين الذاكرة والوضوح. الكائن البسيط لكل عنصر هو أسهل نموذج للقراءة وتصحيح الأخطاء؛ ويستبدل وزن الذبابة ذلك بنموذج يكون فيه «العنصر» جزئيًا فهرسًا في مصفوفات وجزئيًا كائنًا مشتركًا. أجرِ هذه المقايضة حين يُظهر محلل الأداء الكلفة، وأبقِ وزن الذبابة صغيرًا ومجمّدًا، وأخفِ التقسيم خلف صنف عميل (مثل `SeatMap`) حتى ترى بقية التطبيق عمليات بسيطة.

## ملاحظات التنفيذ

- **قِس أولًا.** استخدم لقطات الكومة أو ملفات تعريف التخصيص للتأكد من أن الحالة المكررة هي الغالبة. فكثير من مشكلات الذاكرة المتصوَّرة تسريبات، لا تكرار.
- **جمّد أوزان الذبابة.** في TypeScript تمنع حقول `readonly` الكتابة العرضية وقت الترجمة، ويفرض `Object.freeze` ذلك وقت التشغيل. ووزن الذبابة ذو الحقل القابل للتغيير متغير عام مشترك متنكر.
- **اضبط فضاء المفاتيح.** ابنِ مفاتيح التخزين المؤقت من الحقول الجوهرية فقط، وضع حدًا للذاكرة المؤقتة حين تأتي المفاتيح من مدخلات المستخدم. ويمكن لذاكرة مؤقتة قائمة على `WeakRef` أن تتيح جمع أوزان الذبابة غير المستخدمة.
- **خزّن الحالة العارضة بيانات.** المصفوفات المتوازية محددة الأنواع («بنية من المصفوفات») ملاءمة طبيعية وصديقة لذاكرة المعالج المؤقتة. وهنا يلتقي وزن الذبابة بالتصميم الموجه بالبيانات.
- **اجمعه مع المركّب بحذر.** في [المركّب](../المركّب/) من أوراق مشتركة، لا تستطيع الورقة تخزين أبيها أو موضعها، لأن لها آباء كثيرين. مرّر ذلك السياق إلى الأسفل أثناء الاجتياز.
- **مصنع لا مُنشئ.** اجعل المُنشئ خاصًا أو داخليًا في الوحدة حتى يمر كل إنشاء عبر المصنع؛ وإلا فستتسلل النسخ المكررة عائدة. انظر [طريقة المصنع](../طريقة-المصنع/).
- **وزن الذبابة ليس مفردًا.** لـ[المفرد](../المفرد/) نسخة واحدة بالضبط من الصنف؛ أما مصنع أوزان الذبابة فله نسخة واحدة لكل مفتاح مميز، وربما نسخ كثيرة لكل صنف.
- **ذو صلة بكائن القيمة والحفظ المؤقت للنتائج.** أوزان الذبابة عادةً [كائن القيمة](../كائن-القيمة/) تصادف أنها مشتركة. ويبدو مصنع أوزان الذبابة مثل [التذكّر](../التذكّر/) لمُنشئ، لكن هدفه مشاركة الذاكرة، لا توفير الحساب.

## استخدامات معروفة

- حجز السلاسل النصية: تتشارك `String.intern()` في Java، والسلاسل الحرفية في آلة Java الافتراضية، والمعرّفات في كثير من بيئات تشغيل اللغات، نسخة واحدة من كل سلسلة مميزة.
- يخزّن `Integer.valueOf` في Java القيم المغلّفة مؤقتًا في النطاق من ‎-128 إلى 127 على الأقل، فتتشارك الأعداد الصغيرة المتساوية كائنًا واحدًا. ويفعل CPython الشيء نفسه للأعداد الصغيرة.
- عمل بول كالدر (Paul Calder) ومارك لينتون (Mark Linton) على المحارف في مجموعة أدوات InterViews، الذي يستشهد به كتاب Design Patterns أصلًا للنمط: كل محرف في المستند كائن محرف مشترك يحدد سياقُه موضعَه.
- يستخدم `JTable` في Swing مكوّن عرض خلايا واحدًا لرسم كل خلية، ممررًا قيمة كل خلية وموضعها في كل استدعاء.
- تتشارك محركات الألعاب ومُعرِّضات الخرائط تعريف مربع أو رسم واحدًا بين مواضع كثيرة؛ ويطبّق العرض المتعدد النسخ في وحدة معالجة الرسوميات الفكرة نفسها على الأشكال الهندسية.

## أنماط ذات صلة

- [مجمّع الكائنات](../مجمّع-الكائنات/): يعيد استخدام الكائنات بإعارتها واحدًا تلو الآخر؛ أما أوزان الذبابة فيتشاركها كثيرون في آن، وهي غير قابلة للتغيير.
- [الكائن غير القابل للتغيير](../الكائن-غير-القابل-للتغيير/): شرط مسبق للمشاركة الآمنة.
- [كائن القيمة](../كائن-القيمة/): أوزان الذبابة عادةً كائنات قيمة أضيفت إليها المشاركة.
- [المفرد](../المفرد/): نسخة واحدة لكل صنف؛ أما مصنع أوزان الذبابة فيحتفظ بنسخة لكل مفتاح.
- [المركّب](../المركّب/): كثيرًا ما تظهر أوزان الذبابة أوراقًا مشتركة في المركّبات الكبيرة.
- [التذكّر](../التذكّر/): يخزّن نتائج حساب مؤقتًا؛ أما مصنع أوزان الذبابة فيخزّن النسخ مؤقتًا لمشاركتها.
- [خريطة الهوية](../خريطة-الهوية/): كائن واحد لكل هوية في قاعدة البيانات من أجل الاتساق، لا لتوفير الذاكرة.
- [طريقة المصنع](../طريقة-المصنع/): الطريقة المعتادة لتوجيه الإنشاء عبر ذاكرة أوزان الذبابة المؤقتة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي لوزن الذبابة في الفهرس، باستخدام المحارف في محرر مستندات.
- Paul R. Calder وMark A. Linton، «Glyphs: Flyweight Objects for User Interfaces»، *Proceedings of the 3rd Annual ACM SIGGRAPH Symposium on User Interface Software and Technology (UIST)*، 1990.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يظهر وزن الذبابة في ملحق الأنماط المتبقية.
- Robert Nystrom، *Game Programming Patterns*، Genever Benning، 2014. يطبّق فصل «Flyweight» النمط على مربعات التضاريس والغابات. <https://gameprogrammingpatterns.com/flyweight.html>
- Oracle، توثيق Java SE API لـ`Integer.valueOf(int)`. <https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html>
- Refactoring.Guru، «Flyweight». <https://refactoring.guru/design-patterns/flyweight>
- ويكيبيديا، «Flyweight pattern». <https://en.wikipedia.org/wiki/Flyweight_pattern>
