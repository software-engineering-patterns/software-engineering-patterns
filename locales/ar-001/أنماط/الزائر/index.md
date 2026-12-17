---
title: الزائر
slug: الزائر
category: object-oriented-design
kind: pattern
summary: مثّل عملية على عناصر بنية كائنات كائنًا منفصلًا، حتى تضيف عمليات جديدة دون تغيير أصناف العناصر.
aliases:
  - الزائر
  - Visitor
tags:
  - gof
  - behavioral
  - double-dispatch
  - syntax-trees
related:
  - الإرسال-المزدوج
  - المركّب
  - المفسّر
  - المكرّر
  - نوع-البيانات-الجبري
  - مبدأ-المفتوح-المغلق
  - الاستراتيجية
---
# الزائر

## ملخص

يأخذ الزائر عملية كانت ستتوزع لولاه طريقةً واحدة على كل صنف في بنية (التقييم، والطباعة، والتحقق) ويجمعها في كائن زائر واحد له طريقة لكل نوع عنصر. ولكل عنصر طريقة واحدة `accept(visitor)` تستدعي عائدةً طريقة الزائر الصحيحة، وهي تقنية تُسمّى [الإرسال المزدوج](https://en.wikipedia.org/wiki/Double_dispatch). ويمكنك بعد ذلك إضافة عمليات جديدة بكتابة زائرين جدد، دون لمس أصناف العناصر.

## الغرض

تمثيل عملية تُجرى على عناصر بنية كائنات. يتيح لك الزائر تعريف عملية جديدة دون تغيير أصناف العناصر التي تعمل عليها. هذه صياغة كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns)، وهي دقيقة بشأن المقايضة: العمليات الجديدة رخيصة، وأنواع العناصر الجديدة ليست كذلك.

## المشكلة

يتيح محرك عروض ترويجية للمسوّقين بناء قواعد أهلية للخصومات: «عملاء المستوى الذهبي الذين يشترون الغلاية KETTLE-01 أو ينفقون 100 دولار على الأقل، ما لم تحتوِ السلة على بطاقة هدية». القواعد أشجار مكوّنة من أنواع عقد قليلة: حد أدنى للمجموع الفرعي، ويحتوي على SKU، ومستوى العميل، والمجمِّعات «كل من» و«أي من» و«ليس». يبنيها المسوّقون في شاشة إدارية، وتُخزَّن الأشجار بصيغة JSON.

كانت العملية الأولى التقييم: هل تتأهل هذه السلة؟ فحصل كل صنف عقدة على طريقة `evaluate(cart)`. ثم احتاجت الشاشة الإدارية إلى وصف مقروء، فحصل كل صنف على `describe()`. ثم احتاج فريق التخزين المؤقت إلى معرفة أي رموز SKU تذكرها القاعدة، حتى تُبطل واجهة المتجر العروض حين تتغير تلك المنتجات: فحصل كل صنف على `referencedSkus()`. ثم أراد فريق التسعير تقدير كلفة لرفض القواعد الأغلى من أن تعمل عند إتمام الشراء. ثم أراد فريق الامتثال فحصًا للقواعد التي تستهدف فئات محمية.

كل متطلب جديد يحرّر أصناف العقد الستة كلها. وأصناف العقد، التي ينبغي أن تكون مفردات صغيرة مستقرة، صارت تستورد أدوات التنسيق ومفاتيح الذاكرة المؤقتة وقوائم الامتثال. وشيفرة «صِف قاعدة» موزعة على ستة ملفات، فمراجعتها تعني فتحها كلها. ويحتاج كل فريق إلى تغيير الملفات الأساسية نفسها لميزته، فيتعارضون باستمرار.

أنواع العقد بالكاد تتغير. والعمليات تواصل الوصول. تريد كل عملية في مكان واحد.

## السياق والقوى المؤثرة

- **البنية مستقرة.** تتغير مجموعة أنواع العناصر (هنا، أنواع عقد القواعد) نادرًا، وإضافة واحد منها حدث متعمد يخضع للمراجعة.
- **العمليات تتكاثر.** تصل تحليلات وتحويلات وعروض جديدة للبنية بانتظام، وغالبًا من فرق مختلفة.
- **كل عملية تحتاج إلى منطق خاص بالنوع.** وصف عقدة «كل من» يختلف عن وصف فحص SKU، فلا يمكنك كتابة طريقة عامة واحدة.
- **ينبغي أن تكون العمليات متماسكة.** كل منطق «صِف» يجب أن يكون معًا، إلى جانب أي حالة يراكمها.
- **ينبغي أن تبقى أصناف العناصر مركّزة.** فهي ينبغي أن تنمذج المجال، لا أن تستضيف كل همّ يريد المرور عليها.
- **الإرسال الأحادي لا يكفي.** تختار أغلب اللغات كائنية التوجه الطريقة بنوع كائن واحد فقط؛ وأنت تحتاج إلى أن يعتمد الاختيار على العملية ونوع العنصر معًا.

## الحل

صرّح بواجهة زائر فيها طريقة لكل نوع عنصر ملموس، مثل `visitMinSubtotal` و`visitAllOf`. وامنح كل عنصر طريقة `accept(visitor)` تستدعي طريقة الزائر الخاصة بنوعه، ممررة نفسها. واكتب كل عملية صنفًا يطبّق واجهة الزائر. ولتشغيل عملية، استدعِ `element.accept(operation)`.

المشاركون هم:

- **الزائر**: الواجهة ذات طريقة `visitX` لكل نوع عنصر ملموس. وجعلها عامة في نوع النتيجة، `RuleVisitor<R>`، يتيح لكل عملية أن تعيد نوع قيمتها الخاص.
- **الزائرون الملموسون**: العمليات، مثل `Evaluate` و`Describe` و`ReferencedSkus`. يحتفظ كلٌّ منها بحالته، مثل السلة قيد التقييم.
- **العنصر**: الواجهة ذات `accept(visitor)`.
- **العناصر الملموسة**: أصناف العقد. كل `accept` سطر واحد لا يتغير أبدًا.
- **بنية الكائنات**: مجموعة العناصر أو شجرتها، وغالبًا [المركّب](../المركّب/). وهنا تحمل العقد المركّبة أبناءً، ويتكرر الزائرون داخلها.

الاستدعاءان (`rule.accept(visitor)` ثم `visitor.visitAllOf(rule)`) هما الإرسال المزدوج. يختار الأول بنوع العنصر، والثاني بنوع الزائر، فتعتمد الطريقة التي تعمل على كليهما.

## البنية

```mermaid
classDiagram
    class Rule {
        <<interface>>
        +accept(visitor) R
    }
    class RuleVisitor~R~ {
        <<interface>>
        +visitMinSubtotal(rule) R
        +visitContainsSku(rule) R
        +visitCustomerTier(rule) R
        +visitAllOf(rule) R
        +visitAnyOf(rule) R
        +visitNot(rule) R
    }
    class MinSubtotal
    class ContainsSku
    class AllOf {
        +rules: Rule[]
    }
    class Evaluate
    class Describe
    class ReferencedSkus
    Rule <|.. MinSubtotal
    Rule <|.. ContainsSku
    Rule <|.. AllOf
    AllOf o--> Rule : children
    RuleVisitor <|.. Evaluate
    RuleVisitor <|.. Describe
    RuleVisitor <|.. ReferencedSkus
    Rule ..> RuleVisitor : accept calls
```

يحذف المخطط `CustomerTierIs` و`AnyOf` و`Not` توفيرًا للمساحة؛ وهي تتبع الشكل نفسه. لا تعتمد العناصر إلا على واجهة الزائر. ويطبّق كل زائر ملموس كل طرق `visit`. وإضافة عملية جديدة تعني إضافة مربع على اليمين؛ وإضافة نوع عنصر جديد تعني إضافة طريقة إلى `RuleVisitor` ومن ثم إلى كل زائر على اليمين.

## مثال

أصناف العناصر صغيرة. وسلوكها الوحيد `accept`.

```typescript
type Tier = "standard" | "gold" | "platinum";

interface RuleVisitor<R> {
  visitMinSubtotal(rule: MinSubtotal): R;
  visitContainsSku(rule: ContainsSku): R;
  visitCustomerTier(rule: CustomerTierIs): R;
  visitAllOf(rule: AllOf): R;
  visitAnyOf(rule: AnyOf): R;
  visitNot(rule: Not): R;
}

interface Rule {
  accept<R>(visitor: RuleVisitor<R>): R;
}

class MinSubtotal implements Rule {
  constructor(readonly cents: number) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitMinSubtotal(this); }
}

class ContainsSku implements Rule {
  constructor(readonly sku: string) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitContainsSku(this); }
}

class CustomerTierIs implements Rule {
  constructor(readonly tier: Tier) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitCustomerTier(this); }
}

class AllOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAllOf(this); }
}

class AnyOf implements Rule {
  constructor(readonly rules: readonly Rule[]) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitAnyOf(this); }
}

class Not implements Rule {
  constructor(readonly rule: Rule) {}
  accept<R>(v: RuleVisitor<R>): R { return v.visitNot(this); }
}
```

كل عملية صنف واحد، ومنطقها كله معًا:

```typescript
interface CartSnapshot {
  subtotalCents: number;
  skus: ReadonlySet<string>;
  customerTier: Tier;
}

class Evaluate implements RuleVisitor<boolean> {
  constructor(private readonly cart: CartSnapshot) {}
  visitMinSubtotal(r: MinSubtotal): boolean { return this.cart.subtotalCents >= r.cents; }
  visitContainsSku(r: ContainsSku): boolean { return this.cart.skus.has(r.sku); }
  visitCustomerTier(r: CustomerTierIs): boolean { return this.cart.customerTier === r.tier; }
  visitAllOf(r: AllOf): boolean { return r.rules.every((child) => child.accept(this)); }
  visitAnyOf(r: AnyOf): boolean { return r.rules.some((child) => child.accept(this)); }
  visitNot(r: Not): boolean { return !r.rule.accept(this); }
}

const dollars = (cents: number) => `$${(cents / 100).toFixed(2)}`;

class Describe implements RuleVisitor<string> {
  visitMinSubtotal(r: MinSubtotal): string { return `subtotal is at least ${dollars(r.cents)}`; }
  visitContainsSku(r: ContainsSku): string { return `cart contains ${r.sku}`; }
  visitCustomerTier(r: CustomerTierIs): string { return `customer is ${r.tier}`; }
  visitAllOf(r: AllOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" and ")})`; }
  visitAnyOf(r: AnyOf): string { return `(${r.rules.map((c) => c.accept(this)).join(" or ")})`; }
  visitNot(r: Not): string { return `not ${r.rule.accept(this)}`; }
}

class ReferencedSkus implements RuleVisitor<string[]> {
  visitMinSubtotal(): string[] { return []; }
  visitContainsSku(r: ContainsSku): string[] { return [r.sku]; }
  visitCustomerTier(): string[] { return []; }
  visitAllOf(r: AllOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitAnyOf(r: AnyOf): string[] { return r.rules.flatMap((c) => c.accept(this)); }
  visitNot(r: Not): string[] { return r.rule.accept(this); }
}
```

يبدو استخدامها متماثلًا لكل عملية:

```typescript
const goldKettlePromo: Rule = new AllOf([
  new CustomerTierIs("gold"),
  new AnyOf([new ContainsSku("KETTLE-01"), new MinSubtotal(10_000)]),
  new Not(new ContainsSku("GIFT-CARD")),
]);

const cart: CartSnapshot = {
  subtotalCents: 6_499,
  skus: new Set(["KETTLE-01", "MUG-02"]),
  customerTier: "gold",
};

console.log(goldKettlePromo.accept(new Evaluate(cart)));   // true
console.log(goldKettlePromo.accept(new Describe()));
// (customer is gold and (cart contains KETTLE-01 or subtotal is at least $100.00) and not cart contains GIFT-CARD)
console.log(goldKettlePromo.accept(new ReferencedSkus())); // ["KETTLE-01", "GIFT-CARD"]
```

حين يطلب فريق الامتثال فحصه في الربع القادم، يكتب صنفًا جديدًا واحدًا يطبّق `RuleVisitor<string[]>` ويعيد المخالفات. ولا يتغير أي صنف عقدة. وحين يضيف أحدهم نوع عقدة سابعًا، يسرد المترجم كل زائر تنقصه الطريقة الجديدة، وهي بالضبط قائمة العمليات التي تحتاج إلى قرار.

في TypeScript كثيرًا ما تحصل على الفوائد نفسها بشيفرة أقل من [اتحاد موسوم](https://en.wikipedia.org/wiki/Tagged_union) و`switch` شاملة، لأن اللغة تستطيع الإرسال على حقل `kind` مباشرة:

```typescript
type RuleNode =
  | { kind: "minSubtotal"; cents: number }
  | { kind: "containsSku"; sku: string }
  | { kind: "allOf"; rules: RuleNode[] }
  | { kind: "not"; rule: RuleNode };

function referencedSkus(node: RuleNode): string[] {
  switch (node.kind) {
    case "minSubtotal": return [];
    case "containsSku": return [node.sku];
    case "allOf": return node.rules.flatMap(referencedSkus);
    case "not": return referencedSkus(node.rule);
    default: {
      const unhandled: never = node; // compile error if a kind is missing
      throw new Error(`unknown rule ${JSON.stringify(unhandled)}`);
    }
  }
}
```

هذه هي الإجابة الوظيفية عن المشكلة نفسها، [نوع البيانات الجبري](../نوع-البيانات-الجبري/) مع [مطابقة الأنماط](https://en.wikipedia.org/wiki/Pattern_matching). وهي تقابل مباشرة JSON الذي تخزّنه الشاشة الإدارية. فضّلها للبيانات التي تملكها؛ واحتفظ بالزائر القائم على الأصناف حين تحمل العناصر سلوكًا أو ثوابت خاصة بها، أو حين توسّع مكتبة تكشف واجهة زائر أصلًا.

## متى تستخدمه

- حين تكون أنواع عناصر البنية مستقرة، لكنك تواصل إضافة عمليات عليها.
- حين تحتاج عمليات كثيرة مميزة وغير مترابطة إلى منطق خاص بكل نوع عنصر، ولا تريد إثقال أصناف العناصر بها.
- حين تعمل مع [أشجار الصياغة المجردة](https://en.wikipedia.org/wiki/Abstract_syntax_tree): المترجمات، وأدوات التدقيق، ومنسّقات الشيفرة، وبُناة الاستعلامات، ومحركات القواعد.
- حين تحتاج العمليات إلى مراكمة حالة عبر الاجتياز (جدول رموز، وكلفة جارية، وقائمة مخالفات)، وهو ما يناسب حقول الزائر طبيعيًا.
- حين تملك فرق مختلفة عمليات مختلفة ولا ينبغي أن تحتاج إلى تحرير أصناف عناصر مشتركة.
- حين تفتقر لغتك إلى مطابقة الأنماط على الأنواع وتريد أن ينبّه المترجم إلى كل عملية تفوّت نوع عنصر جديدًا.

## متى لا تستخدمه

- حين تتغير أنواع العناصر كثيرًا. فكل نوع جديد يفرض تغييرًا في واجهة الزائر وكل زائر، وهذا عكس ما يحسّنه النمط.
- حين لا توجد إلا عملية أو اثنتان. فالطرق على العناصر، أو تعدد الأشكال البسيط، أبسط.
- حين تملك لغتك اتحادات مميَّزة ومطابقة أنماط شاملة (TypeScript وRust وKotlin وScala وF# وJava وC# الحديثتان). فشكل الاتحاد مع switch أعلاه يعطي الأمان نفسه بمراسم أقل.
- حين تحتاج العمليات إلى وصول خاص إلى أحشاء العناصر. فالزائرون يعملون عبر الأعضاء العامة، فستضطر إلى إضعاف التغليف.
- حين لا تحتاج إلا إلى المرور على بنية وفعل الشيء نفسه عند كل عنصر. فذلك [المكرّر](../المكرّر/) أو دالة تكرارية بسيطة.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| تُضاف عمليات جديدة دون لمس أصناف العناصر | تتطلب أنواع العناصر الجديدة تغيير كل زائر |
| يعيش منطق كل عملية وحالتها معًا في صنف واحد | يجب أن تكشف أصناف العناصر حالة عامة كافية ليعمل الزائرون |
| تبقى أصناف العناصر صغيرة ومركّزة على المجال | الإرسال على خطوتين عبر `accept` غير مباشر ويربك القادمين الجدد |
| ينبّه المترجم إلى الزائرين الذين يفوّتون نوع عنصر | شيفرة متكررة: `accept` لكل عنصر وطريقة لكل عنصر في كل زائر |
| يعمل عبر تسلسلات أصناف لا تتشارك صنفًا أساسيًا مفيدًا | يسهل أن يصبح ترتيب الاجتياز غير متسق حين يتكرر كل زائر بنفسه |

التوتر المحوري هو [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem): يمكنك أن تجعل إضافة أنواع جديدة سهلة أو إضافة عمليات جديدة سهلة، لكن التصميمات العادية لا تجعل الاثنين سهلين. الشيفرة كائنية التوجه الكلاسيكية (طريقة لكل عملية على كل صنف) تجعل الأنواع الجديدة رخيصة والعمليات الجديدة مكلفة. والزائر يقلب ذلك. اختره حين تكون بنيتك مستقرة وعملياتك ليست كذلك، وكن صادقًا بشأن أيهما يتغير فعلًا.

## ملاحظات التنفيذ

- **قرّر من يجتاز.** التكرار داخل الزائر (كما أعلاه) يمنح كل عملية التحكم في الترتيب والاختصار. والمُجتاز المنفصل الذي يستدعي الزائر عند كل عقدة يزيل شيفرة التكرار المتكررة لكنه يصعّب الخروج المبكر. وكثيرًا ما تقدّم المترجمات الاثنين.
- **أعِد قيمًا بدلًا من التغيير.** يتيح `RuleVisitor<R>` العام للزائرين إعادة النتائج، وهذا يتركب أفضل من زائرين يكتبون في حقل مشترك. ولا تستخدم حقول المراكم إلا حين تُبنى النتيجة طبيعيًا بالتراكم، مثل جدول رموز.
- **قدّم زائرًا أساسيًا افتراضيًا.** صنف أساسي تتكرر طرقه داخل الأبناء وتعيد قيمة محايدة يتيح لكل زائر ملموس أن يعيد تعريف العقد التي تهمه فقط. وتعمل زائرات Babel وESLint بهذه الطريقة، مفهرسة بنوع العقدة.
- **سمِّ الطرق بالأنواع.** استخدم `visitAllOf` بدلًا من التحميل الزائد لـ`visit`؛ فليس في TypeScript تحميل زائد وقت التشغيل، والأسماء المميزة تجعل الإرسال صريحًا.
- **فكّر في الزائر اللادوري للتسلسلات المفتوحة.** يستبدل متغير روبرت سي. مارتن (Robert C. Martin) واجهة الزائر الواحدة بواجهة صغيرة لكل نوع عنصر وفحص وقت التشغيل، فلا تفرض أنواع العناصر الجديدة تغييرات على كل زائر. وتقايض الاكتمال وقت الترجمة بتلك المرونة.
- **أعِد بناء الأشجار غير القابلة للتغيير بزائرين محوِّلين.** الزائر الذي يعيد عقدًا جديدة (`RuleVisitor<Rule>`) هو الطريقة القياسية لتبسيط الأشجار أو تحسينها أو إعادة كتابتها دون تغييرها.
- **اختبر كل زائر على أشجار صغيرة.** الزائرون دوال خالصة للشجرة ومدخلاتهم، ما يجعل الاختبارات المدفوعة بالجداول مباشرة.

## استخدامات معروفة

- تصرّح إضافات Babel بكائن زائر طرقه مفهرسة بنوع عقدة الصياغة، ويستدعيها مُجتاز Babel أثناء المرور على الشجرة.
- تعيد قواعد ESLint كائنًا من معالجات أنواع العقد يستدعيها المدقق وهو يمر على شجرة الصياغة.
- يستطيع ANTLR توليد واجهة زائر لأي قواعد نحوية، بطريقة لكل قاعدة تحليل.
- توفّر منصة مترجم Roslyn في .NET الصنفين الأساسيين `CSharpSyntaxVisitor` و`CSharpSyntaxWalker` للمحللات وإصلاحات الشيفرة.
- تعرّف واجهة معالجة التعليقات التوضيحية في Java الواجهتين `ElementVisitor` و`TypeVisitor` في `javax.lang.model`.

## أنماط ذات صلة

- [الإرسال المزدوج](../الإرسال-المزدوج/): الآلية التي يستخدمها الزائر لاختيار السلوك بنوع العنصر والعملية معًا.
- [المركّب](../المركّب/): البنية المعتادة التي يمر عليها الزائر؛ تمرر العقد المركّبة الزائر إلى أبنائها.
- [المفسّر](../المفسّر/): يعرّف قواعد نحوية تسلسلًا هرميًا من الأصناف؛ والزائر الطريقة الشائعة لإضافة التقييم والطباعة والتحليل إليه.
- [المكرّر](../المكرّر/): يمر على بنية دون سلوك خاص بالنوع؛ أما الزائر فيضيف سلوكًا لكل نوع عنصر.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): البديل الوظيفي، حيث تحل مطابقة الأنماط محل `accept` و`visit`.
- [مبدأ المفتوح المغلق](../مبدأ-المفتوح-المغلق/): يُبقي الزائر أصناف العناصر مغلقة للتعديل بينما يظل مفتوحًا للعمليات الجديدة، ويتخلى عن الخاصية نفسها لأنواع العناصر الجديدة.
- [الاستراتيجية](../الاستراتيجية/): تحزم السلوك في كائن أيضًا، لكن الاستراتيجية خوارزمية واحدة بواجهة واحدة، لا طريقة لكل نوع عنصر.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للزائر في الفهرس.
- Robert Nystrom، *Crafting Interpreters*، Genever Benning، 2021، فصل «Representing Code». يبني زائرًا لشجرة الصياغة خطوة بخطوة ويناقش مشكلة التعبير. <https://craftinginterpreters.com/representing-code.html>
- Robert C. Martin، «Acyclic Visitor»، في Robert C. Martin وDirk Riehle وFrank Buschmann (محررون)، *Pattern Languages of Program Design 3*، Addison-Wesley، 1997.
- Jens Palsberg وC. Barry Jay، «The Essence of the Visitor Pattern»، وقائع المؤتمر الدولي الثاني والعشرين لبرمجيات وتطبيقات الحاسوب (COMPSAC)، IEEE، 1998.
- Philip Wadler، «The Expression Problem»، رسالة إلى قائمة بريد java-genericity، 1998. الملاحظة التي سمّت المشكلة التي يقف الزائر على أحد جانبيها.
- Terence Parr، *The Definitive ANTLR 4 Reference*، Pragmatic Bookshelf، 2013. يتناول المستمعين والزائرين المولَّدين لأشجار التحليل.
- Jamie Kyle، «Babel Plugin Handbook». <https://github.com/jamiebuilds/babel-handbook>
- Refactoring.Guru، «Visitor». <https://refactoring.guru/design-patterns/visitor>
- ويكيبيديا، «Visitor pattern». <https://en.wikipedia.org/wiki/Visitor_pattern>
