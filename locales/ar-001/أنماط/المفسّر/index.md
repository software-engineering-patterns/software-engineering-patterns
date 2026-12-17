---
title: المفسّر
slug: المفسّر
category: object-oriented-design
kind: pattern
summary: مثّل قواعد لغة صغيرة تسلسلًا هرميًا من الأصناف، وقيّم جمل تلك اللغة بالمرور على شجرة من تلك الكائنات.
aliases:
  - المفسّر
  - Interpreter
tags:
  - gof
  - behavioral
  - domain-specific-language
  - abstract-syntax-tree
related:
  - المركّب
  - الزائر
  - المواصفة
  - محرك-القواعد
  - مُركِّب-المحللات
  - نوع-البيانات-الجبري
  - وزن-الذبابة
  - كائن-الاستعلام
---
# المفسّر

## ملخص

يعطي المفسّر كل قاعدة من قواعد لغة صغيرة صنفًا خاصًا بها، فتصبح الجملة في تلك اللغة شجرة من الكائنات: [شجرة صياغة مجردة](https://en.wikipedia.org/wiki/Abstract_syntax_tree). تعرف كل عقدة كيف تقيّم نفسها مقابل سياق، وتقييم الجذر يقيّم الجملة كلها. ويناسب اللغات البسيطة المستقرة مثل قواعد الأهلية، ومرشحات البحث، ومعادلات التسعير، حيث تريد أن يعبّر غير المبرمجين أو التهيئة عن منطق تشغّله شيفرتك بعد ذلك.

## الغرض

بالنظر إلى لغة ما، تعريف تمثيل لقواعدها مع مفسّر يستخدم ذلك التمثيل لتفسير جمل اللغة. هذا تعريف كتاب [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). وبعبارات يومية: حين تعود مشكلة مرارًا في صورة «تركيبات من الشروط القليلة نفسها»، فاكتب لغة صغيرة لتلك التركيبات ودع شجرة من الكائنات تقيّمها.

## المشكلة

خذ محرك العروض الترويجية في متجر إلكتروني. يطلق قسم التسويق عدة حملات كل أسبوع، لكلٍّ منها قاعدة أهلية خاصة:

- شحن مجاني حين يكون المجموع الفرعي 50 دولارًا على الأقل والوجهة ليست ألاسكا أو هاواي.
- خصم 15% لعملاء المستوى الذهبي، أو لأي شخص في طلبه الأول.
- هدية مع الشراء حين تحتوي السلة على SKU معيّن ويُقدَّم الطلب عبر تطبيق الهاتف المحمول.

كُتبت القواعد القليلة الأولى دوالَّ TypeScript. وكل حملة جديدة عنت تذكرة لفريق الهندسة، ومراجعة شيفرة، ونشرًا. طلب التسويق نموذجًا يختارون فيه الشروط، فاستجابت الهندسة بمجموعة متنامية من الرايات المنطقية في جدول الحملات: `requiresGoldTier` و`minSubtotalCents` و`excludeRegions` و`firstOrderOnly`. واحتاجت كل تركيبة جديدة («المستوى الذهبي *أو* الطلب الأول») إلى راية أخرى أو حالة خاصة في الشيفرة، لأن الرايات المسطحة لا تعبّر إلا عن «و». وخلال عام صار فحص الأهلية دالة من 200 سطر تقرأ عشرين عمودًا قابلًا للقيمة الفارغة، ولم يستطع أحد أن يقول ما تتطلبه الحملة فعلًا دون تشغيلها.

ما يحتاجه التسويق طريقة لكتابة شرط كهذا، وتخزينه مع الحملة، وجعل النظام يقيّمه:

```text
cart.subtotalCents >= 5000 and (customer.tier == "gold" or customer.firstOrder == true)
  and not shipping.region == "AK-HI"
```

هذه جملة في [لغة خاصة بمجال](https://en.wikipedia.org/wiki/Domain-specific_language) صغيرة. ونمط المفسّر هو أكثر الطرق مباشرة لتشغيلها.

## السياق والقوى المؤثرة

- **تتركب لبنات البناء نفسها بلا نهاية.** المقارنات المربوطة بـ«و» و«أو» و«ليس» تغطي أغلب القواعد، لكن التركيبات لا حد لها.
- **تتغير القواعد أسرع من الشيفرة.** ينبغي أن تعيش في البيانات وتتغير دون نشر.
- **يجب أن تكون القواعد قابلة للشرح.** يحتاج الدعم والتسويق إلى قراءة القاعدة ورؤية لماذا تأهل الطلب أو لم يتأهل.
- **القواعد صغيرة ومستقرة.** حفنة من أنواع العقد، ومن غير المرجح أن تنمو كثيرًا.
- **الأداء ليس الهمّ الأول.** تعمل القواعد مرة لكل عملية إتمام شراء، لا ملايين المرات في الثانية.
- **اللغات تميل إلى النمو.** كل لغة صغيرة على بُعد طلب ميزة واحد من المتغيرات والدوال والحلقات. وذلك الطريق يقود إلى بناء لغة برمجة دون قصد.

## الحل

دوّن القواعد، ثم أنشئ صنفًا لكل قاعدة نحوية. تصبح القواعد الطرفية (الأوراق، مثل قيمة حرفية أو مقارنة واحدة) أصناف تعابير طرفية. وتصبح القواعد المبنية من قواعد أخرى (مثل «و» و«أو» و«ليس») أصناف تعابير غير طرفية تحمل أبناءها. وتطبّق كلها واجهة واحدة بطريقة `interpret(context)`. يقيّم التعبير غير الطرفي أبناءه ويجمع النتائج؛ وينظر التعبير الطرفي في السياق مباشرة.

المشاركون هم:

- **التعبير المجرد**: الواجهة المشتركة، مثل `RuleExpression` مع `interpret(facts)`.
- **التعبير الطرفي**: ورقة في الشجرة، مثل `Comparison`.
- **التعبير غير الطرفي**: واحد لكل قاعدة نحوية مركّبة، مثل `And` و`Or` و`Not`.
- **السياق**: المعلومات التي يحتاجها المفسّر وقت التقييم، مثل الحقائق عن السلة والعميل الحاليين.
- **العميل**: يبني الشجرة (مباشرة أو بمحلل) ويستدعي `interpret` على جذرها.

لاحظ أن شجرة التعابير [المركّب](../المركّب/). فالمفسّر هو المركّب مطبّقًا على قواعد لغة، والتقييم هو العملية. ولاحظ أيضًا ما يتركه النمط: يقول كتاب GoF صراحةً إنه لا يتناول التحليل. فتحويل النص إلى شجرة مهمة منفصلة، يؤديها [محلل نزول تكراري](https://en.wikipedia.org/wiki/Recursive_descent_parser) مكتوب يدويًا، أو مولّد محللات، أو [مُركِّب المحللات](../مُركِّب-المحللات/). ويمكنك أيضًا تخطي النص تمامًا وبناء الأشجار من واجهة مستخدم أو من JSON.

## البنية

```mermaid
classDiagram
    class Client
    class Facts {
        <<context>>
    }
    class RuleExpression {
        <<interface>>
        +interpret(facts) boolean
        +toString() string
    }
    class Comparison {
        +field: string
        +op: Operator
        +value: Value
    }
    class And {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Or {
        +left: RuleExpression
        +right: RuleExpression
    }
    class Not {
        +operand: RuleExpression
    }
    Client --> RuleExpression : builds and evaluates
    Client ..> Facts : supplies
    RuleExpression <|.. Comparison
    RuleExpression <|.. And
    RuleExpression <|.. Or
    RuleExpression <|.. Not
    And o--> RuleExpression
    Or o--> RuleExpression
    Not o--> RuleExpression
```

يبني العميل شجرة عقدها الداخلية `And` و`Or` و`Not` وأوراقها عقد `Comparison`، ثم يستدعي `interpret` على الجذر بمجموعة من الحقائق. تقيّم كل عقدة داخلية أبناءها وتجمع إجاباتهم؛ وتقرأ كل ورقة حقيقة واحدة وتقارنها بقيمة حرفية. ويعكس شكل الشجرة القواعد النحوية.

## مثال

القواعد النحوية، بشكل غير رسمي:

```text
rule       := or
or         := and ("or" and)*
and        := unary ("and" unary)*
unary      := "not" unary | "(" rule ")" | comparison
comparison := field operator literal
operator   := "==" | "!=" | ">=" | "<=" | ">" | "<"
literal    := number | "quoted string" | true | false
```

صنف لكل قاعدة تهم وقت التقييم:

```typescript
type Value = number | string | boolean;
type Facts = Readonly<Record<string, Value>>;

const OPERATORS = ["==", "!=", ">=", "<=", ">", "<"] as const;
type Operator = (typeof OPERATORS)[number];
const isOperator = (s: string): s is Operator => (OPERATORS as readonly string[]).includes(s);

interface RuleExpression {
  interpret(facts: Facts): boolean;
  toString(): string;
}

function order(a: Value, b: Value): number {
  if (typeof a === "number" && typeof b === "number") return a - b;
  if (typeof a === "string" && typeof b === "string") return a.localeCompare(b);
  throw new TypeError(`cannot order ${typeof a} against ${typeof b}`);
}

class Comparison implements RuleExpression {
  constructor(readonly field: string, readonly op: Operator, readonly value: Value) {}

  interpret(facts: Facts): boolean {
    const actual = facts[this.field];
    if (actual === undefined) throw new Error(`unknown field: ${this.field}`);
    switch (this.op) {
      case "==": return actual === this.value;
      case "!=": return actual !== this.value;
      case ">=": return order(actual, this.value) >= 0;
      case "<=": return order(actual, this.value) <= 0;
      case ">":  return order(actual, this.value) > 0;
      case "<":  return order(actual, this.value) < 0;
    }
  }

  toString(): string {
    return `${this.field} ${this.op} ${JSON.stringify(this.value)}`;
  }
}

class And implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) && this.right.interpret(facts); }
  toString(): string { return `(${this.left} and ${this.right})`; }
}

class Or implements RuleExpression {
  constructor(readonly left: RuleExpression, readonly right: RuleExpression) {}
  interpret(facts: Facts): boolean { return this.left.interpret(facts) || this.right.interpret(facts); }
  toString(): string { return `(${this.left} or ${this.right})`; }
}

class Not implements RuleExpression {
  constructor(readonly operand: RuleExpression) {}
  interpret(facts: Facts): boolean { return !this.operand.interpret(facts); }
  toString(): string { return `not ${this.operand}`; }
}
```

هذا هو النمط كله. يمكنك بالفعل بناء قاعدة وتشغيلها في الشيفرة:

```typescript
const freeShipping = new And(
  new Comparison("cart.subtotalCents", ">=", 5_000),
  new Not(new Comparison("shipping.region", "==", "AK-HI")),
);

freeShipping.interpret({ "cart.subtotalCents": 6_400, "shipping.region": "CONTIGUOUS" }); // true
```

لتخزين القواعد نصًا، أضف محللًا. وهو ليس جزءًا من النمط، لكن محلل نزول تكراري صغيرًا يعكس القواعد النحوية سطرًا بسطر:

```typescript
type Token =
  | { kind: "number"; value: number }
  | { kind: "string"; value: string }
  | { kind: "word"; value: string }
  | { kind: "symbol"; value: string };

function tokenize(source: string): Token[] {
  const pattern = /\s*(?:(\d+(?:\.\d+)?)|"([^"]*)"|([A-Za-z_][\w.]*)|(==|!=|>=|<=|>|<|\(|\)))/y;
  const tokens: Token[] = [];
  while (pattern.lastIndex < source.length && /\S/.test(source.slice(pattern.lastIndex))) {
    const start = pattern.lastIndex;
    const m = pattern.exec(source);
    if (!m) throw new SyntaxError(`unexpected input at ${start}: "${source.slice(start, start + 12)}"`);
    if (m[1] !== undefined) tokens.push({ kind: "number", value: Number(m[1]) });
    else if (m[2] !== undefined) tokens.push({ kind: "string", value: m[2] });
    else if (m[3] !== undefined) tokens.push({ kind: "word", value: m[3] });
    else tokens.push({ kind: "symbol", value: m[4]! });
  }
  return tokens;
}

class RuleParser {
  private pos = 0;
  private constructor(private readonly tokens: Token[]) {}

  static parse(source: string): RuleExpression {
    const parser = new RuleParser(tokenize(source));
    const rule = parser.or();
    const extra = parser.tokens[parser.pos];
    if (extra) throw new SyntaxError(`unexpected "${extra.value}"`);
    return rule;
  }

  private next(): Token {
    const token = this.tokens[this.pos++];
    if (!token) throw new SyntaxError("unexpected end of rule");
    return token;
  }

  private accept(text: string): boolean {
    const token = this.tokens[this.pos];
    if (token && (token.kind === "word" || token.kind === "symbol") && token.value === text) {
      this.pos++;
      return true;
    }
    return false;
  }

  private or(): RuleExpression {
    let left = this.and();
    while (this.accept("or")) left = new Or(left, this.and());
    return left;
  }

  private and(): RuleExpression {
    let left = this.unary();
    while (this.accept("and")) left = new And(left, this.unary());
    return left;
  }

  private unary(): RuleExpression {
    if (this.accept("not")) return new Not(this.unary());
    if (this.accept("(")) {
      const inner = this.or();
      if (!this.accept(")")) throw new SyntaxError("expected )");
      return inner;
    }
    return this.comparison();
  }

  private comparison(): RuleExpression {
    const field = this.next();
    if (field.kind !== "word") throw new SyntaxError(`expected a field name, got "${field.value}"`);
    const op = this.next();
    if (op.kind !== "symbol" || !isOperator(op.value)) throw new SyntaxError(`expected an operator after ${field.value}`);
    const literal = this.next();
    if (literal.kind === "number" || literal.kind === "string") return new Comparison(field.value, op.value, literal.value);
    if (literal.kind === "word" && (literal.value === "true" || literal.value === "false")) {
      return new Comparison(field.value, op.value, literal.value === "true");
    }
    throw new SyntaxError(`expected a literal after ${field.value} ${op.value}`);
  }
}
```

تحمّل خدمة العروض الآن القواعد من قاعدة البيانات، وتحللها مرة واحدة، وتقيّمها لكل عملية إتمام شراء:

```typescript
interface Campaign { id: string; name: string; rule: RuleExpression }

const campaigns: Campaign[] = [
  { id: "ship50", name: "Free shipping over $50",
    rule: RuleParser.parse('cart.subtotalCents >= 5000 and not shipping.region == "AK-HI"') },
  { id: "gold15", name: "15% off for gold or first order",
    rule: RuleParser.parse('customer.tier == "gold" or customer.firstOrder == true') },
];

const facts: Facts = {
  "cart.subtotalCents": 4_200,
  "customer.tier": "silver",
  "customer.firstOrder": true,
  "shipping.region": "CONTIGUOUS",
};

for (const c of campaigns) {
  console.log(`${c.name}: ${c.rule.interpret(facts)} because ${c.rule}`);
}
// Free shipping over $50: false because (cart.subtotalCents >= 5000 and not shipping.region == "AK-HI")
// 15% off for gold or first order: true because (customer.tier == "gold" or customer.firstOrder == true)
```

تطبع الشجرة نفسها في صورة موحّدة، ما يعطي موظفي الدعم نصًا دقيقًا ومقروءًا لكل قاعدة. ورفض القواعد المشوهة وقت الحفظ، بدلًا من وقت إتمام الشراء، استدعاء واحد لـ`RuleParser.parse` في نقطة النهاية الإدارية.

## متى تستخدمه

- حين يمكن التعبير عن مشكلة متكررة جملًا في لغة بسيطة: قواعد الأهلية، وشروط التنبيه، وسياسات الوصول، ومرشحات البحث، واستهداف رايات الميزات، ومعادلات التسعير.
- حين تكون القواعد النحوية صغيرة (اثنا عشر نوع عقدة أو أقل) وتتوقع أن تبقى كذلك.
- حين يجب أن يعيش المنطق في البيانات حتى يتغير دون نشر، أو يكتبه غير المطورين، أو يختلف لكل مستأجر.
- حين تحتاج إلى فحص القواعد أو شرحها أو تحويلها إلى جانب تشغيلها، وهو ما تدعمه شجرة الكائنات ولا تدعمه دالة مترجمة.
- حين تكون الكفاءة همًّا ثانويًا، أو تُقيَّم القواعد نادرًا بما يكفي لأن يكون المرور على الشجرة سريعًا بما يكفي.

## متى لا تستخدمه

- حين تكون القواعد النحوية كبيرة أو تنمو بسرعة. فيصبح الصنف لكل قاعدة غير قابل للإدارة؛ استخدم مولّد محللات، أو لغة تعابير موجودة، أو بيئة تشغيل سكربتات مضمّنة.
- حين يكون الأداء مهمًا في مسار ساخن. فالمرور على الشجرة بطيء مقارنة بالترجمة إلى إغلاقات أو شيفرة بايت أو شيفرة أصلية.
- حين لا تكون «اللغة» في الحقيقة إلا بضعة خيارات منطقية. فالرايات أو [المواصفة](../المواصفة/) المركّبة في الشيفرة أبسط.
- حين تحتاج إلى عمليات مختلفة كثيرة على الشجرة (التقييم، وفحص الأنواع، والتحسين، والطباعة المنسقة، والترجمة إلى SQL). فوضع كل عملية على كل صنف عقدة يبعثر كل عملية عبر التسلسل الهرمي؛ استخدم [الزائر](../الزائر/) أو [نوع البيانات الجبري](../نوع-البيانات-الجبري/) مع مطابقة أنماط شاملة بدلًا من ذلك.
- حين يناسب محرك قواعد أو تعابير ناضج بالفعل. فبناء محركك الخاص يميل إلى الانجراف نحو [محرك القواعد](../محرك-القواعد/) عام أو نحو [تأثير المنصة الداخلية](../تأثير-المنصة-الداخلية/).

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| كل قاعدة نحوية صنف صغير واحد، سهل القراءة والاختبار | تنتج القواعد النحوية الكبيرة انفجارًا في الأصناف يصعب صيانته |
| تُضاف أنواع تعابير جديدة بكتابة صنف جديد | تتطلب العمليات الجديدة لمس كل صنف (مشكلة التعبير) |
| تعيش القواعد في البيانات، وتتغير دون نشر، ويمكن كتابتها خارج فريق الهندسة | التقييم بالمرور على الشجرة بطيء مقارنة بالشيفرة المترجمة |
| يمكن طباعة الأشجار وفحصها وشرحها وتحويلها | صرت تملك لغة: رسائل الأخطاء، وإدارة الإصدارات، والتوثيق، والأدوات |
| يتركب طبيعيًا مع المركّب والزائر ووزن الذبابة | سيطلب المستخدمون قوة أكبر، وكل إضافة تجعل الاستدلال على اللغة أصعب |

التوتر المحوري بين القدرة التعبيرية وكلفة الملكية. اللغة الصغيرة ذات المجمِّعات الثلاثة هدية: تصبح القواعد بيانات، وتصبح البيانات قابلة للشرح، ويتسع المقيّم لشاشة واحدة. وكل ميزة تُضاف بعد ذلك (المتغيرات، والحساب، والدوال، والحلقات) تجعل اللغة أقدر وتقرّبك من صيانة لغة برمجة دون أي من الأدوات التي تملكها اللغات الحقيقية. أبقِ القواعد النحوية صغيرة عن قصد، وحين تكف عن أن تكون صغيرة، انتقل إلى محلل ومقيّم حقيقيين، أو إلى لغة تعابير راسخة.

## ملاحظات التنفيذ

- **افصل التحليل عن التفسير.** يبدأ النمط حين تكون لديك شجرة. أبقِ المحلل في وحدته الخاصة حتى تستطيع أيضًا بناء الأشجار من JSON أو من واجهة بناء القواعد.
- **حلّل مرة وقيّم مرات كثيرة.** حلّل القواعد وتحقق منها حين تُحفظ أو تُحمَّل، وخزّن الشجرة مؤقتًا. فرفض القواعد السيئة وقت الحفظ يجنّبك مفاجآت وقت إتمام الشراء.
- **اجعل السياق صريحًا ومحدد الأنواع حيث تستطيع.** ينبغي أن تفشل الحقول الناقصة بصوت عالٍ، كما تفعل `Comparison`، بدلًا من المقارنة بصمت مع `undefined`. وتحقق من أسماء الحقول المشار إليها مقابل مخطط معروف وقت الحفظ.
- **اختصر التقييم.** تستخدم `And` و`Or` أعلاه `&&` و`||` في JavaScript، فلا يعمل الطرف الأيمن إلا عند الحاجة. وهذا مهم حين تكون الأوراق مكلفة.
- **خطط لمزيد من العمليات.** تعضّ [مشكلة التعبير](https://en.wikipedia.org/wiki/Expression_problem) سريعًا: إضافة `fields()` أو `toSql()` أو `explain()` تعني تحرير كل صنف. وإن توقعت عدة عمليات، فنمذج العقد اتحادًا مميَّزًا واكتب كل عملية دالة واحدة بجملة `switch` شاملة، أو استخدم الزائر.
- **شارك العقد الطرفية.** يمكن مشاركة الأوراق المتطابقة بين الأشجار باستخدام [وزن الذبابة](../وزن-الذبابة/)، وهو ما يقترحه كتاب GoF للرموز الطرفية.
- **ترجم حين يبطؤ المرور على الشجرة.** خطوة تالية شائعة هي تحويل الشجرة إلى شجرة من الإغلاقات مرة واحدة، ثم استدعاء الإغلاق في كل طلب. تبقى البنية نفسها؛ ويختفي التوزيع في كل استدعاء.
- **احترس من الإساءة.** إذا كتب مستخدمون غير موثوقين القواعد، فضع حدودًا للعمق والحجم لمنع حجب الخدمة عبر تعابير شديدة التداخل.

## استخدامات معروفة

- تحلل Spring Expression Language (SpEL) التعابير إلى شجرة صياغة مجردة من كائنات العقد وتقيّمها مقابل سياق تقييم.
- تقيّم المفسّرات التي تمر على الأشجار، مثل مفسّر jlox المبني في كتاب *Crafting Interpreters* لروبرت نيستروم (Robert Nystrom)، البرامج أشجارًا من كائنات التعابير والجمل.
- يترجم `java.util.regex.Pattern` في Java التعبير النمطي إلى مخطط من كائنات عقد داخلية تطابق المدخلات.
- يمثّل JsonLogic القواعد المنطقية والحسابية كائنات JSON متداخلة ويقيّمها تكراريًا، وهو شكل بيانات بحت للفكرة نفسها.
- يستشهد كتاب Design Patterns بمترجمات Smalltalk وبأداة SPECTalk لتفسير أوصاف تنسيقات الملفات.

## أنماط ذات صلة

- [المركّب](../المركّب/): شجرة التعابير مركّب؛ ويضيف إليها المفسّر قواعد نحوية وعملية تقييم.
- [الزائر](../الزائر/): ينقل العمليات خارج أصناف العقد، فتستطيع إضافة التقييم والطباعة والفحص دون تحرير كل عقدة.
- [المواصفة](../المواصفة/): تركّب محمولات الأعمال بـ«و» و«أو» و«ليس» في الشيفرة؛ ويضيف المفسّر لغة يمكنك تخزينها وتحليلها.
- [محرك القواعد](../محرك-القواعد/): نظام كامل لإدارة قواعد كثيرة وتنفيذها؛ والمفسّر كثيرًا ما يكون نواة التقييم فيه.
- [مُركِّب المحللات](../مُركِّب-المحللات/): طريقة لبناء المحلل الذي ينتج الشجرة التي يقيّمها المفسّر.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): التمثيل الوظيفي للشجرة نفسها، الذي يسهّل إضافة العمليات ويصعّب إضافة أنواع العقد.
- [وزن الذبابة](../وزن-الذبابة/): يشارك العقد الطرفية المتطابقة بين الأشجار لتوفير الذاكرة.
- [كائن الاستعلام](../كائن-الاستعلام/): شجرة من كائنات المعايير تُفسَّر إلى SQL بدلًا من أن تُقيَّم في الذاكرة.

## المراجع وقراءات إضافية

- Erich Gamma وRichard Helm وRalph Johnson وJohn Vlissides، *Design Patterns: Elements of Reusable Object-Oriented Software*، Addison-Wesley، 1994. المدخل الأصلي للمفسّر في الفهرس.
- Martin Fowler مع Rebecca Parsons، *Domain-Specific Languages*، Addison-Wesley، 2010. يتناول النماذج الدلالية، واستراتيجيات التحليل، ومتى تستحق اللغة الخاصة بالمجال الداخلية أو الخارجية العناء. <https://martinfowler.com/books/dsl.html>
- Robert Nystrom، *Crafting Interpreters*، Genever Benning، 2021. شرح كامل لبناء مفسّر يمر على الأشجار، ثم مفسّر شيفرة بايت. <https://craftinginterpreters.com/>
- Joshua Kerievsky، *Refactoring to Patterns*، Addison-Wesley، 2004. انظر «Replace Implicit Language with Interpreter».
- Eric Evans وMartin Fowler، «Specifications»، ورقة عن تركيب محمولات الأعمال، وثيقة الصلة بلغات القواعد الصغيرة.
- Alfred V. Aho وMonica S. Lam وRavi Sethi وJeffrey D. Ullman، *Compilers: Principles, Techniques, and Tools*، الطبعة الثانية، Addison-Wesley، 2006. النص المرجعي عن القواعد النحوية والتحليل وأشجار الصياغة.
- Eric Freeman وElisabeth Robson، *Head First Design Patterns*، الطبعة الثانية، O'Reilly Media، 2020. يتناول المفسّر في ملحق الأنماط المتبقية.
- ويكيبيديا، «Interpreter pattern». <https://en.wikipedia.org/wiki/Interpreter_pattern>
