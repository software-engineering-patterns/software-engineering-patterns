---
title: الإرسال المزدوج
slug: الإرسال-المزدوج
category: object-oriented-design
kind: pattern
summary: اختر الشيفرة التي تعمل بناءً على أنواع كائنين وقت التشغيل بإجراء استدعاءين افتراضيين متسلسلين، يحسم كلٌّ منهما أحد النوعين.
aliases:
  - الإرسال المزدوج
  - تعدد الأشكال المتعدد
  - Double Dispatch
  - Multiple polymorphism
tags:
  - polymorphism
  - behavioral
  - dispatch
  - type-systems
related:
  - الزائر
  - تعدد-الأشكال
  - استبدال-الشرط-بتعدد-الأشكال
  - نوع-البيانات-الجبري
  - مبدأ-المفتوح-المغلق
  - المفسّر
  - المركّب
---
# الإرسال المزدوج

## ملخص

تختار استدعاءات الطرق العادية في اللغات كائنية التوجه تطبيقًا من نوع كائن واحد وقت التشغيل، هو المستقبِل. أما الإرسال المزدوج فيختار تطبيقًا من نوعي كائنين وقت التشغيل: يحسم الاستدعاء الأول نوع المستقبِل، ثم يستدعي ذلك المستقبِل الوسيطَ عائدًا، ممررًا نفسه، فيحسم الاستدعاء الثاني النوع الآخر. وصف دان إنغالز (Dan Ingalls) التقنية عام 1986 لـSmalltalk، وهي المحرك داخل نمط [الزائر](../الزائر/).

## أسماء أخرى

تعدد الأشكال المتعدد (Multiple polymorphism)، وهو المصطلح في ورقة إنغالز الأصلية. والإرسال المزدوج الحالة الخاصة ذات الوسيطين من [الإرسال المتعدد](https://en.wikipedia.org/wiki/Multiple_dispatch)، الذي توفّره بعض اللغات (CLOS في Common Lisp، وJulia) أصلًا.

## الغرض

اختيار السلوك وفق الأنواع الملموسة لمشاركَين في عملية دون فحوص أنواع، بحيث يكون لكل تركيبة تطبيقها الخاص في موضع واضح، ويستطيع المترجم مساعدتك على إبقاء مجموعة التركيبات كاملة.

## المشكلة

تحسب خدمة فوترة ضريبة المبيعات لكل سطر فاتورة. وتعتمد الضريبة على شيئين في آن: ما يُباع وأين يُباع. تُفرض على السلعة المادية في ولاية أمريكية ضريبة بمعدل الولاية ما لم تكن طعامًا وتعفي الولاية الطعام. وتُفرض على التنزيل الرقمي في ولاية أمريكية ضريبة فقط في الولايات التي تفرض ضريبة على السلع الرقمية. والخدمة معفاة في النموذج المبسط. وفي دولة من الاتحاد الأوروبي، تدفع السلع المادية المعدل القياسي لضريبة القيمة المضافة (VAT)، ويدفع الطعام والكتب الإلكترونية معدلًا مخفضًا، وتدفع الخدمات المعدل القياسي.

يبدو التطبيق الأول هكذا:

```typescript
function taxFor(item: LineItem, place: Jurisdiction): number {
  if (place instanceof UsState) {
    if (item instanceof PhysicalGood) { /* food exemption, state rate */ }
    else if (item instanceof DigitalGood) { /* digital flag */ }
    else if (item instanceof ServiceItem) { return 0; }
  } else if (place instanceof EuCountry) {
    if (item instanceof PhysicalGood) { /* reduced rate for food */ }
    // ...
  }
  throw new Error("unsupported combination");
}
```

كل نوع منتج أو ولاية قضائية جديد يعني إيجاد كل عش من فحوص الأنواع هذه وإضافة فروع. وانسَ واحدًا فيظهر الخطأ وقت التشغيل، في الإنتاج، عند أول فاتورة تصيب التركيبة المفقودة. ولا يساعد تعدد الأشكال العادي مباشرة: طريقة على `LineItem` تعرف نوع العنصر لكنها لا ترى الولاية القضائية إلا عبر واجهتها، والعكس صحيح. ويبدو التحميل الزائد كأنه قد يساعد، لكن ليس في TypeScript تحميل زائد وقت التشغيل إطلاقًا، وفي Java وC# يُختار التحميل الزائد وقت الترجمة من النوع المصرّح به، لا الفعلي.

## السياق والقوى المؤثرة

- **السلوك يعتمد على زوج من الأنواع.** لا يحدد أي من النوعين وحده النتيجة.
- **الإرسال الأحادي هو ما تعطيك إياه اللغة.** تختار الاستدعاءات الافتراضية بالمستقبِل فقط.
- **فحوص الأنواع هشة.** سلاسل `instanceof` تبعثر معرفة كل تركيبة وتفشل بصمت أو وقت التشغيل حين يُضاف نوع.
- **تريد الاكتمال وقت الترجمة.** ينبغي أن تُنتج إضافة نوع أخطاءً في كل مكان يجب أن يعالجه.
- **يتغير التسلسلان الهرميان بمعدلات مختلفة.** تُضاف الولايات القضائية كثيرًا؛ وأنواع المنتجات نادرًا. وأي جانب يتغير أكثر يقرر أي جانب رخيص التوسيع.
- **للمعرفة الدورية كلفة.** جعل تسلسلين يعرف كلٌّ منهما الآخر يربطهما.

## الحل

قسّم القرار إلى استدعاءين افتراضيين.

1. يستدعي العميل طريقة على الكائن الأول، ممررًا الثاني: `item.taxIn(jurisdiction)`. يحسم الإرسال الأحادي النوع الملموس للعنصر.
2. في الداخل، يستدعي كل عنصر ملموس طريقة على الكائن الثاني يرمّز اسمها (أو، في اللغات ذات التحميل الزائد، نوع معاملها) نوعه، ممررًا نفسه: `jurisdiction.taxOnPhysical(this)`. ويحسم الإرسال الأحادي الآن نوع الولاية القضائية، ونوع العنصر ثابت أصلًا بحكم الطريقة التي استُدعيت.

الطريقة التي تعمل في النهاية، مثل `EuCountry.taxOnPhysical`، تعرف النوعين الملموسين كليهما ساكنًا ولا تحتوي إلا قاعدة ذلك الزوج.

المشاركون:

- **العنصر الأساسي** (`LineItem` وأصنافه الفرعية): يصرّح بطريقة الإرسال الأولى، ويمرر في كل صنف فرعي إلى الطريقة الخاصة بالنوع على المشارك الآخر.
- **المعالج الثانوي** (`Jurisdiction` وأصنافه الفرعية): يصرّح بطريقة لكل نوع عنصر أساسي ويطبّق القاعدة لكل زوج.
- **العميل**: يستدعي الطريقة الأولى ولا يفحص الأنواع أبدًا.

[الزائر](../الزائر/) هو هذا الترتيب بالضبط مع إعادة تسمية المعالج الثانوي «زائرًا»، والطريقة الأولى `accept`، والهدف إضافة عمليات جديدة على تسلسل عناصر مستقر. الإرسال المزدوج هو الآلية؛ والزائر تصميم واحد مبني عليها.

## البنية

```mermaid
sequenceDiagram
    participant C as Invoice (client)
    participant I as PhysicalGood
    participant J as EuCountry
    C->>I: taxIn(jurisdiction)
    Note over I: dispatch 1 resolves item type
    I->>J: taxOnPhysical(this)
    Note over J: dispatch 2 resolves jurisdiction type
    J-->>I: tax in cents
    I-->>C: tax in cents
```

تحمل الفاتورة أسطرًا نوعها `LineItem` وولاية قضائية نوعها `Jurisdiction`. وتستدعي `taxIn`. يهبط الاستدعاء الافتراضي الأول في `PhysicalGood`، التي تعرف أنها مادية فتستدعي `taxOnPhysical`. ويهبط الاستدعاء الافتراضي الثاني في `EuCountry`. قفزتان، بلا فحوص أنواع، والقاعدة تعيش في طريقة مسمّاة باسم زوجها.

## مثال

المعدلات أدناه توضيحية، وليست نصيحة ضريبية.

```typescript
type Cents = number;

interface Jurisdiction {
  readonly code: string;
  taxOnPhysical(item: PhysicalGood): Cents;
  taxOnDigital(item: DigitalGood): Cents;
  taxOnService(item: ServiceItem): Cents;
}

interface LineItem {
  readonly sku: string;
  readonly priceCents: Cents;
  taxIn(place: Jurisdiction): Cents;
}

class PhysicalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isFood: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnPhysical(this); }
}

class DigitalGood implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents, readonly isEbook: boolean) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnDigital(this); }
}

class ServiceItem implements LineItem {
  constructor(readonly sku: string, readonly priceCents: Cents) {}
  taxIn(place: Jurisdiction): Cents { return place.taxOnService(this); }
}

const pct = (cents: Cents, rate: number): Cents => Math.round(cents * rate);

class UsState implements Jurisdiction {
  constructor(
    readonly code: string,
    private readonly rate: number,
    private readonly taxesDigital: boolean,
    private readonly exemptsFood: boolean,
  ) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return item.isFood && this.exemptsFood ? 0 : pct(item.priceCents, this.rate);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return this.taxesDigital ? pct(item.priceCents, this.rate) : 0;
  }
  taxOnService(_item: ServiceItem): Cents { return 0; }
}

class EuCountry implements Jurisdiction {
  constructor(readonly code: string, private readonly standard: number, private readonly reduced: number) {}
  taxOnPhysical(item: PhysicalGood): Cents {
    return pct(item.priceCents, item.isFood ? this.reduced : this.standard);
  }
  taxOnDigital(item: DigitalGood): Cents {
    return pct(item.priceCents, item.isEbook ? this.reduced : this.standard);
  }
  taxOnService(item: ServiceItem): Cents { return pct(item.priceCents, this.standard); }
}
```

لا يرى العميل إلا الواجهتين:

```typescript
function invoiceTax(lines: readonly LineItem[], place: Jurisdiction): Cents {
  return lines.reduce((sum, line) => sum + line.taxIn(place), 0);
}

const cart: LineItem[] = [
  new PhysicalGood("COFFEE-1KG", 2_400, true),
  new PhysicalGood("GRINDER", 8_900, false),
  new DigitalGood("BREW-GUIDE-EPUB", 1_200, true),
  new ServiceItem("INSTALL", 5_000),
];

const places: Record<string, Jurisdiction> = {
  "US-WA": new UsState("US-WA", 0.065, true, true),
  "US-CA": new UsState("US-CA", 0.0725, false, true),
  NL: new EuCountry("NL", 0.21, 0.09),
};

for (const [code, place] of Object.entries(places)) {
  console.log(code, invoiceTax(cart, place));
}
// US-WA 657   (grinder 579 + e-book 78)
// US-CA 645   (grinder only)
// NL 3243     (216 + 1869 + 108 + 1050)
```

أضف نوع عنصر `Subscription` فيوقفك المترجم حتى تحصل `Jurisdiction` على `taxOnSubscription` وتطبّقها الولايتان القضائيتان كلتاهما. وأضف `CanadianProvince` فتكتب صنفًا واحدًا؛ ولا يتغير شيء آخر.

### البديل الأصيل في TypeScript

كثيرًا ما ينمذج مبرمجو TypeScript المجموعات المغلقة من المتغيرات اتحاداتٍ مميَّزة بدلًا من تسلسلات أصناف. ويمكنك الحصول على ضمان «كل زوج معالج» نفسه بجدول مفتاحه المميِّزان كلاهما، مستخدمًا نوع قالب حرفي فيفحص المترجم المصفوفة كلها:

```typescript
type Item =
  | { kind: "physical"; priceCents: Cents; isFood: boolean }
  | { kind: "digital"; priceCents: Cents; isEbook: boolean }
  | { kind: "service"; priceCents: Cents };
type Place = { kind: "us"; rate: number; taxesDigital: boolean } | { kind: "eu"; standard: number; reduced: number };

type Rule<I extends Item["kind"], P extends Place["kind"]> =
  (item: Extract<Item, { kind: I }>, place: Extract<Place, { kind: P }>) => Cents;
type RuleTable = { [K in `${Item["kind"]}:${Place["kind"]}`]:
  K extends `${infer I extends Item["kind"]}:${infer P extends Place["kind"]}` ? Rule<I, P> : never };

const rules: RuleTable = {
  "physical:us": (i, p) => (i.isFood ? 0 : pct(i.priceCents, p.rate)),
  "digital:us": (i, p) => (p.taxesDigital ? pct(i.priceCents, p.rate) : 0),
  "service:us": () => 0,
  "physical:eu": (i, p) => pct(i.priceCents, i.isFood ? p.reduced : p.standard),
  "digital:eu": (i, p) => pct(i.priceCents, i.isEbook ? p.reduced : p.standard),
  "service:eu": (i, p) => pct(i.priceCents, p.standard),
};

function taxOf(item: Item, place: Place): Cents {
  const rule = rules[`${item.kind}:${place.kind}`] as (i: Item, p: Place) => Cents;
  return rule(item, place);
}
```

هنا الإرسال بحث في جدول بدلًا من استدعاءين افتراضيين، والمفتاح المفقود خطأ ترجمة. والتحويل الوحيد في `taxOf` ثمن عدم ربط TypeScript المميِّزين بنفسها.

## متى تستخدمه

- حين تعتمد نتيجة عملية على الأنواع الملموسة لكائنين، مثل معالجة التصادم بين كيانات لعبة، أو الضريبة حسب العنصر والولاية القضائية، أو التحويل بين أزواج من الصيغ.
- حين توشك على كتابة كتل `instanceof` أو `switch` متداخلة على رمزَي نوع.
- حين تريد أن ينبّه المترجم إلى كل تركيبة مفقودة حين يُضاف نوع.
- حين تطبّق [الزائر](../الزائر/) وتريد فهم سبب وجود `accept`.
- حين يكون أحد التسلسلين مستقرًا والآخر ينمو: ضع الطرق الخاصة بالنوع على واجهة الجانب النامي فيعني النمو إضافة أصناف.

## متى لا تستخدمه

- حين يعتمد السلوك على نوع واحد فقط. فتعدد الأشكال العادي، أو [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/)، يكفي.
- حين ينمو التسلسلان كلاهما كثيرًا. فكل نوع جديد على الجانب الأساسي يلمس كل صنف على الجانب الثانوي. وهذه [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem)، والإرسال المزدوج لا يفعل سوى نقل الألم.
- حين تكون التركيبات في أغلبها متماثلة، مع استثناءات قليلة. فقاعدة افتراضية مع بحث صغير عن الاستثناءات أبسط من N في M طريقة.
- حين تملك لغتك إرسالًا متعددًا أو [مطابقة أنماط](https://en.wikipedia.org/wiki/Pattern_matching) شاملة على الصفوف (Julia وCLOS وRust وScala وOCaml). استخدم الميزة الأصلية.
- حين لا تستطيع تغيير الأصناف الأساسية (تأتي من مكتبة). فلا تستطيع إضافة طريقة الإرسال الأولى، فاستخدم جدول بحث مفتاحه النوع بدلًا من ذلك.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| لا فحوص أنواع؛ لقاعدة كل زوج طريقتها المسمّاة | يصبح التسلسلان مدركين لبعضهما، وهذه تبعية دورية |
| يبلّغ المترجم عن التركيبات المفقودة حين يُضاف نوع | إضافة نوع أساسي تلمس كل صنف ثانوي |
| يعمل مع اللغات العادية ذات الإرسال الأحادي | يرتد تدفق التحكم بين الكائنات ويصعب تتبعه |
| يتجمع طبيعيًا مع الزائر والمركّب والمفسّر | تنمو N في M طريقة بسرعة؛ وشيفرة متكررة في كل صنف أساسي |
| سريع: استدعاءان افتراضيان، بلا انعكاس | العمليات المتماثلة (A مع B تساوي B مع A) تحتاج إلى عناية لتجنب القواعد المكررة |

التوتر المحوري هو أي محور تغيير تجعله رخيصًا. يجعل الإرسال المزدوج إضافة الأنواع الثانوية (الولايات القضائية، والزائرون، والعمليات) رخيصة وإضافة الأنواع الأساسية مكلفة. وإن أخطأت في تخمين أي جانب ينمو، فستحصل على أسوأ ما في الاثنين. انظر في تاريخ تغييراتك قبل الاختيار، وفضّل تصميمًا قائمًا على الجداول أو مطابقة الأنماط حين يتغير الجانبان كثيرًا.

## ملاحظات التنفيذ

- **لا تعتمد على التحميل الزائد للإرسال الثاني.** في Java وC#، كتابة `visit(Physical)` و`visit(Digital)` تحميلين زائدين لا تعمل إلا لأن الاستدعاء يحدث داخل الصنف الملموس، حيث لـ`this` نوع ساكن دقيق. وإن استُدعي من الخارج بمتغير من النوع الأساسي، يُختار التحميل الزائد ساكنًا وتعمل الطريقة الخاطئة. وليس في TypeScript تحميل زائد وقت التشغيل، فاستخدم أسماء طرق مميزة.
- **عالج الأزواج المتماثلة صراحةً.** للتصادمات، قرّر هل تتشارك `asteroid.collideWith(ship)` و`ship.collideWith(asteroid)` قاعدة واحدة، ووجّه إحداهما إلى الأخرى.
- **وفّر القيم الافتراضية عن قصد.** المعالج الأساسي المجرد ذو التطبيق الافتراضي يوفّر الشيفرة المتكررة لكنه يعيد مشكلة السقوط الصامت التي كان النمط يُفترض أن يزيلها. فضّل الطرق الصريحة لأي شيء مهم.
- **الحساب هو الحالة الكلاسيكية.** استخدمت ورقة إنغالز الإكراه العددي: ينبغي أن ينتج `Integer + Float` قيمة `Float` بغض النظر عن ترتيب المعاملين. وبروتوكول `__add__` و`__radd__` في Python نسخة على مستوى اللغة من الفكرة نفسها.
- **الاختبار.** اكتب اختبارًا مدفوعًا بجدول بصف لكل زوج. فإن كان في الجدول صف مفقود، فقد يكون في الشيفرة أيضًا.

## استخدامات معروفة

- طبّقت ورقة إنغالز التقنية في Smalltalk على الحساب مختلط الأنواع وعلى عرض الكائنات الرسومية على وسائط إخراج مختلفة، حيث تعتمد الشيفرة على الشكل والوسيط معًا.
- واجهة شجرة المترجم javac (`com.sun.source.tree.Tree.accept` مع `TreeVisitor`) و`ASTVisitor` في Eclipse JDT زائرون، ومن ثم إرسال مزدوج، على أشجار الصياغة.
- تجرّب العوامل الثنائية في Python طريقة المعامل الأيسر وتلجأ إلى الطريقة المنعكسة للمعامل الأيمن (مثل `__radd__`)، فتعتمد النتيجة على نوعي المعاملين كليهما.
- يجري نوع `dynamic` في C# حسم التحميل الزائد وقت التشغيل على أنواع الوسائط، ما يعطي إرسالًا مزدوجًا دون استدعاء الرد.
- تختار Julia وCLOS في Common Lisp الطرق من أنواع كل الوسائط، جاعلتين الإرسال المزدوج ميزة مدمجة.

## أنماط ذات صلة

- [الزائر](../الزائر/): أشهر تطبيق للإرسال المزدوج، يضيف عمليات على تسلسل عناصر.
- [تعدد الأشكال](../تعدد-الأشكال/): الإرسال الأحادي، لبنة البناء التي يسلسلها الإرسال المزدوج مرتين.
- [استبدال الشرط بتعدد الأشكال](../استبدال-الشرط-بتعدد-الأشكال/): إعادة الهيكلة لمحور نوع واحد؛ ويمدها الإرسال المزدوج إلى اثنين.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): البديل الوظيفي، حيث تحل المطابقة الشاملة على زوج من المتغيرات محل الاستدعاءين.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يُبقي الإرسال المزدوج تسلسلًا مفتوحًا للتوسيع والآخر مغلقًا.
- [المفسّر](../المفسّر/) و[المركّب](../المركّب/): بنى شجرية كثيرًا ما يعمل عليها الزائر والإرسال المزدوج.

## المراجع وقراءات إضافية

- Daniel H. H. Ingalls، «A Simple Technique for Handling Multiple Polymorphism»، *Proceedings of OOPSLA '86*، ACM، 1986. <https://doi.org/10.1145/28697.28732>
- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. يناقش فصل الزائر الإرسال المزدوج.
- Scott Meyers، *More Effective C++: 35 New Ways to Improve Your Programs and Designs*، Addison-Wesley، 1996. البند 31، «Making functions virtual with respect to more than one object»، يعالج التصادمات تفصيلًا.
- Philip Wadler، «The Expression Problem»، رسالة إلى قائمة بريد java-genericity، 1998. <https://homepages.inf.ed.ac.uk/wadler/papers/expression/expression.txt>
- Sonya E. Keene، *Object-Oriented Programming in Common Lisp: A Programmer's Guide to CLOS*، Addison-Wesley، 1989. الطرق المتعددة الأصيلة.
- توثيق Julia، «Methods». <https://docs.julialang.org/en/v1/manual/methods/>
- ويكيبيديا، «Double dispatch». <https://en.wikipedia.org/wiki/Double_dispatch>
