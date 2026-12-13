---
title: مُركِّب المحللات
slug: مُركِّب-المحللات
category: functional
kind: pattern
summary: ابنِ المحللات قيمًا عادية واجمع الصغيرة منها في أكبر بدوال عالية الرتبة، فتُكتب القواعد النحوية مباشرة في اللغة المضيفة.
aliases:
  - مُركِّب المحللات
  - التحليل بالمركِّبات
  - المحلل الموناديّ
  - Parser Combinator
  - Combinator Parsing
  - Monadic Parser
tags:
  - parsing
  - higher-order-functions
  - domain-specific-languages
  - composition
related:
  - المفسّر
  - حلّل-لا-تتحقق
  - الموناد
  - الدالّي-التطبيقي
  - تركيب-الدوال
  - الدالة-عالية-الرتبة
  - نوع-البيانات-الجبري
  - المُنشئ-الذكي
---
# مُركِّب المحللات

## ملخص

تمثّل مكتبة مركِّبات المحللات المحلل دالةً من المدخل إلى «نتيجة والمدخل المتبقي، أو إخفاق». تتعرف المحللات الصغيرة على رموز مفردة، وتلصقها المركِّبات مثل `seq` و`alt` و`many` و`map` في محللات للغات كاملة. وتصبح القواعد النحوية شيفرة عادية في لغتك المضيفة: ذات أنواع، وقابلة للاختبار، وقابلة لإعادة الهيكلة، وبلا خطوة مولّد منفصلة.

## أسماء أخرى

التحليل بالمركِّبات (Combinator Parsing)، والمحلل الموناديّ (Monadic Parser، لأن نوع المحلل المعتاد يشكّل [موناد](https://en.wikipedia.org/wiki/Monad_(functional_programming))). وكثيرًا ما تسميه المكتبات التحليل «بأسلوب parsec» نسبةً إلى مكتبة Haskell المؤثرة Parsec.

## الغرض

السماح للمطورين بكتابة محلل للغة صغيرة أو متوسطة بتركيب محللات ضئيلة قابلة للاختبار باستقلال، فتعكس الشيفرة القواعد النحوية وتنتج نتائج ذات أنواع مباشرة.

## المشكلة

للوحة طلبات متجر إلكتروني مربع بحث. يريد موظفو الدعم كتابة استعلامات مثل `status:paid amount>=100 -customer:"ACME Ltd"`. يقسم التنفيذ الأول على المسافات ثم على النقطتين. فينكسر على الأسماء المقتبسة ذات المسافات، ولا يستطيع التعبير عن `>=`، ويتجاهل بصمت الأخطاء الإملائية مثل `amout>100`، ويبلغ عن كل مشكلة بـ«استعلام غير صالح». وتستخدم محاولة ثانية تعبيرًا نمطيًا واحدًا كبيرًا. يعالج علامات الاقتباس لكنه غير مقروء، ولا يجرؤ أحد على إضافة صياغة النطاق `created:2026-03-01..2026-03-31` التي طلبها فريق المالية.

سيعالج مولّد محللات مثل ANTLR أو yacc القواعد النحوية، لكنه يجلب خطوة بناء، وشيفرة مولّدة تجب مزامنتها، ولغة قواعد نحوية منفصلة للتعلم، ومكتبة وقت تشغيل، كل ذلك لقواعد نحوية من عشر قواعد داخل تطبيق ويب. و[محلل النزول التكراري](https://en.wikipedia.org/wiki/Recursive_descent_parser) المكتوب يدويًا خيار معقول، لكن كل قاعدة تعيد تنفيذ الأعمال الروتينية نفسها: تتبع الموضع، وتجربة البدائل، والتراجع، وجمع الأخطاء، وتخطي المسافات.

ما تريده وضوح القواعد النحوية، وراحة الشيفرة العادية، ومخرج ذو أنواع، بلا المولّد.

## السياق والقوى المؤثرة

- **اللغة صغيرة لكنها حقيقية.** تحتاج استعلامات البحث، ومقتطفات التهيئة، وتعابير الجدولة، والكميات المعلّمة بالوحدات، وصيغ السجلات كلها بنية تتجاوز `split`.
- **تنمو القواعد النحوية.** تصل عوامل وصياغات جديدة مع الوقت؛ ويجب أن يبقى المحلل سهل التغيير.
- **رسائل الخطأ مهمة.** يحتاج المستخدمون معرفة أين ساء المدخل وما كان متوقعًا.
- **ينبغي أن تتدفق الأنواع.** ينبغي أن يكون مخرج المحلل [شجرة صياغة مجردة](https://en.wikipedia.org/wiki/Abstract_syntax_tree) ذات أنواع أو كائن مجال، لا سلاسل مرتخية.
- **كلفة الأدوات.** يضيف ملف قواعد نحوية منفصل ومولّد شيفرة تعقيد بناء قد لا يسدد ثمنه.
- **الأداء ثانوي عادةً،** لكن ليس دائمًا: تفضّل المدخلات الكبيرة جدًا أو المسارات الساخنة المحللات المولّدة أو المضبوطة يدويًا.

## الحل

عرّف نوع محلل، دالة تأخذ المدخل وموضعًا وتُرجع إما نجاحًا (قيمة والموضع الجديد) أو إخفاقًا (الموضع وما كان متوقعًا). ثم وفّر نوعين من لبنات البناء:

- **المحللات البدائية**: `literal(">=")` و`regex(/[a-z]+/)` و`eof`. يتعرف كلٌّ منها على قطعة صغيرة من المدخل.
- **المركِّبات**: [دوال عالية الرتبة](https://en.wikipedia.org/wiki/Higher-order_function) تأخذ محللات وتُرجع محللات جديدة. تشغّل `seq(a, b, c)` المحللات بالترتيب وتُرجع صفًا من النتائج. وتجرب `alt(a, b)` البدائل. وتكرر `many(p)`. وتجعل `optional(p)` شيئًا اختياريًا. وتحوّل `map(p, f)` نتيجة. وتتيح `lazy(() => p)` القواعد النحوية التكرارية.

لأن كل مركِّب يُرجع محللًا، تستطيع تسمية المحللات الوسيطة، واختبارها وحدها، وإعادة استخدامها، تمامًا كما تفعل مع الدوال. وتصبح قواعد القواعد النحوية ثوابت في شيفرتك.

طُوّر النهج في مجتمع البرمجة الوظيفية. قدّمت ورقة Philip Wadler عام 1985 «How to Replace Failure by a List of Successes» تمثيل قائمة النتائج، وأظهرت «Monadic Parser Combinators» لـHutton وMeijer (1996) كيف تنظم المونادات المكتبة، وجعلت Parsec (2001) التقنية عملية برسائل خطأ جيدة وأداء متوقع.

المشاركون:

- **نوع المحلل**: نوع الدالة ونوع نتيجتها.
- **البدائيات**: محللات للحرفيات، وفئات الأحرف، ونهاية المدخل.
- **المركِّبات**: التسلسل، والاختيار، والتكرار، والتحويل، والتكرار الذاتي.
- **القواعد النحوية**: محللات المجال المبنية مما سبق، مثل `term` و`query`.
- **المشغّل**: دالة على المستوى الأعلى تشغّل القواعد النحوية على المدخل كله وتنسّق الأخطاء.

## البنية

```mermaid
flowchart TB
    Query["query = seq(ws, many(token(term)), eof)"] --> Term
    Term["term = seq(optional('-'), field, op, value)"] --> Field["field = regex(identifier)"]
    Term --> Op["op = alt('>=', '<=', '>', '<', ':')"]
    Term --> Value["value = alt(quoted, number, word)"]
    Value --> Quoted["quoted = regex(string literal)"]
    Value --> Number["number = regex(digits)"]
    Value --> Word["word = regex(non-space)"]
```

تعكس شجرة المحللات القواعد النحوية. الأوراق محللات بدائية؛ والعقد الداخلية مركِّبات تقرر كيف تُسلسل نتائج أبنائها، أو تُختار، أو تُكرر. وتشغيل `query` على المدخل يستدعي نزولًا عبر الشجرة، ويبلغ كل محلل عن نجاح بقيمة وموضع جديد، أو عن إخفاق بما كان يتوقعه.

## مثال

نواة مركِّبات مدمجة. ستستخدم المشاريع الحقيقية مكتبة (انظر الاستخدامات المعروفة)، لكن كتابة النواة مرة تُظهر أنه لا سحر:

```typescript
type Success<T> = { ok: true; value: T; pos: number };
type Failure = { ok: false; pos: number; expected: string[] };
export type Parser<T> = (input: string, pos: number) => Success<T> | Failure;

type ValuesOf<Ps extends readonly Parser<unknown>[]> = { [K in keyof Ps]: Ps[K] extends Parser<infer T> ? T : never };

export const literal = <S extends string>(text: S): Parser<S> => (input, pos) =>
  input.startsWith(text, pos) ? { ok: true, value: text, pos: pos + text.length } : { ok: false, pos, expected: [JSON.stringify(text)] };

export const regex = (re: RegExp, label: string): Parser<string> => {
  const sticky = new RegExp(re.source, re.flags.replace("y", "") + "y");
  return (input, pos) => {
    sticky.lastIndex = pos;
    const m = sticky.exec(input);
    return m ? { ok: true, value: m[0], pos: pos + m[0].length } : { ok: false, pos, expected: [label] };
  };
};

export const eof: Parser<null> = (input, pos) =>
  pos === input.length ? { ok: true, value: null, pos } : { ok: false, pos, expected: ["end of input"] };

export const map = <A, B>(p: Parser<A>, f: (a: A) => B): Parser<B> => (input, pos) => {
  const r = p(input, pos);
  return r.ok ? { ok: true, value: f(r.value), pos: r.pos } : r;
};

export const seq = <Ps extends readonly Parser<unknown>[]>(...parsers: Ps): Parser<ValuesOf<Ps>> => (input, pos) => {
  const values: unknown[] = [];
  let at = pos;
  for (const p of parsers) {
    const r = p(input, at);
    if (!r.ok) return r;
    values.push(r.value);
    at = r.pos;
  }
  return { ok: true, value: values as unknown as ValuesOf<Ps>, pos: at };
};

// Try each alternative from the same position; report the furthest failure.
export const alt = <T>(...parsers: Parser<T>[]): Parser<T> => (input, pos) => {
  let best: Failure = { ok: false, pos, expected: [] };
  for (const p of parsers) {
    const r = p(input, pos);
    if (r.ok) return r;
    if (r.pos > best.pos) best = r;
    else if (r.pos === best.pos) best = { ...best, expected: [...best.expected, ...r.expected] };
  }
  return best;
};

// Repeat until p fails without consuming input; a failure after consuming input is a real error.
export const many = <T>(p: Parser<T>): Parser<T[]> => (input, pos) => {
  const values: T[] = [];
  let at = pos;
  for (;;) {
    const r = p(input, at);
    if (!r.ok) return r.pos > at ? r : { ok: true, value: values, pos: at };
    if (r.pos === at) return { ok: true, value: values, pos: at }; // guard against infinite loops
    values.push(r.value);
    at = r.pos;
  }
};

export const lazy = <T>(thunk: () => Parser<T>): Parser<T> => (input, pos) => thunk()(input, pos);

export const optional = <T>(p: Parser<T>): Parser<T | undefined> => alt<T | undefined>(p, (_input, pos) => ({ ok: true, value: undefined, pos }));
```

قواعد البحث النحوية، مكتوبة محللاتٍ مسمّاة تُقرأ تقريبًا كالقواعد النحوية نفسها:

```typescript
type Op = ":" | ">=" | "<=" | ">" | "<";
interface Term { negated: boolean; field: string; op: Op; value: string | number }

const ws = regex(/\s*/, "whitespace");
const token = <T>(p: Parser<T>): Parser<T> => map(seq(p, ws), ([value]) => value);

const field = regex(/[a-z][a-z_]*/, "field name");
const op = alt<Op>(literal(">="), literal("<="), literal(">"), literal("<"), literal(":"));
const quoted = map(regex(/"(?:[^"\\]|\\.)*"/, "quoted string"), (s) => JSON.parse(s) as string);
const number = map(regex(/-?\d+(?:\.\d+)?(?=\s|$)/, "number"), Number);
const word = regex(/[^\s"]+/, "value");
const value = alt<string | number>(quoted, number, word);

const term: Parser<Term> = map(
  seq(optional(literal("-")), field, op, value),
  ([minus, f, o, v]) => ({ negated: minus !== undefined, field: f, op: o, value: v }),
);

const query: Parser<Term[]> = map(seq(ws, many(token(term)), eof), ([, terms]) => terms);

export function parseQuery(input: string): { ok: true; terms: Term[] } | { ok: false; message: string } {
  const r = query(input, 0);
  if (r.ok) return { ok: true, terms: r.value };
  const expected = [...new Set(r.expected)].join(", ");
  return { ok: false, message: `${input}\n${" ".repeat(r.pos)}^ expected ${expected} at column ${r.pos + 1}` };
}
```

استخدامها، وتحويل النتيجة ذات الأنواع إلى مرشح على الطلبات:

```typescript
interface OrderRow { id: string; status: string; customer: string; amountCents: number }

const fieldsOf: Record<string, (o: OrderRow) => string | number> = {
  status: (o) => o.status,
  customer: (o) => o.customer,
  amount: (o) => o.amountCents / 100,
};

function toPredicate(terms: Term[]): (o: OrderRow) => boolean {
  const checks = terms.map((t) => {
    const get = fieldsOf[t.field];
    if (!get) throw new Error(`Unknown field "${t.field}"`);
    const test = (actual: string | number): boolean => {
      switch (t.op) {
        case ":": return String(actual).toLowerCase() === String(t.value).toLowerCase();
        case ">": return actual > t.value;
        case ">=": return actual >= t.value;
        case "<": return actual < t.value;
        case "<=": return actual <= t.value;
      }
    };
    return (o: OrderRow) => test(get(o)) !== t.negated;
  });
  return (o) => checks.every((check) => check(o));
}

const orders: OrderRow[] = [
  { id: "o-1", status: "paid", customer: "ACME Ltd", amountCents: 25_000 },
  { id: "o-2", status: "paid", customer: "Globex", amountCents: 14_000 },
  { id: "o-3", status: "pending", customer: "Initech", amountCents: 90_000 },
];

const parsed = parseQuery('status:paid amount>=100 -customer:"ACME Ltd"');
if (parsed.ok) console.log(orders.filter(toPredicate(parsed.terms)).map((o) => o.id)); // ["o-2"]

const bad = parseQuery("status:paid amount=>100");
if (!bad.ok) console.log(bad.message);
// status:paid amount=>100
//                   ^ expected ">=", "<=", ">", "<", ":" at column 19
```

إضافة صياغة نطاق التواريخ لاحقًا محلل جديد واحد (`seq(date, literal(".."), date)`) يُضاف إلى `value`. ويمكن اختبار كل قطعة وحدةً: تُرجع `quoted('"a \\"b\\""', 0)` السلسلة غير المهرّبة والموضع بعد علامة الاقتباس الختامية.

## متى تستخدمه

- حين تحتاج تحليل لغة صغيرة إلى متوسطة: استعلامات البحث، وتعابير الترشيح، وصيغ التهيئة، وصياغة القوالب، والوحدات والكميات، وتعابير الجدولة، أو [لغة خاصة بالمجال](https://en.wikipedia.org/wiki/Domain-specific_language) مخصصة.
- حين تريد أن يكون مخرج المحلل قيم مجال ذات أنواع، وتريد أن تعيش القواعد النحوية بجوار الشيفرة التي تستخدمها.
- حين تتغير القواعد النحوية كثيرًا ويجب أن تبقى مقروءة لأناس ليسوا متخصصين في التحليل.
- حين تريد رسائل خطأ جيدة واعية بالموضع دون كتابة تتبع الأخطاء يدويًا في كل قاعدة.
- حين تكون للغتك دوال من الدرجة الأولى ونظام أنواع يستطيع حمل أنواع نتائج المحللات.

## متى لا تستخدمه

- حين يكفي تعبير نمطي أو `split` حقًا، مثل استخراج رقم إصدار من صيغة معروفة.
- حين يكون لصيغة قياسية محلل ناضج أصلًا: JSON وYAML وCSV وXML وعناوين URL والتواريخ. استخدم المكتبة.
- حين تكون القواعد النحوية كبيرة، أو ملتبسة، أو تكرارية يسارًا (مثلًا لغة برمجة كاملة بمستويات أسبقية كثيرة). فقد يكون مولّد المحللات أو المحلل المكتوب يدويًا بعناية أوضح وأسرع؛ وتحتاج المركِّبات عملًا إضافيًا لمعالجة التكرار اليساري.
- حين تكون الإنتاجية حرجة (سجلات بعدة غيغابايت، وبروتوكولات الشبكة بسرعة الخط). تخصص المركِّبات الساذجة لكل خطوة وتتراجع؛ ففضّل محللًا متخصصًا مضبوطًا.
- حين يحتاج الفريق مواصفة قواعد نحوية يتشاركها غير المبرمجين أو لغات أخرى. فملف القواعد النحوية الذي يستخدمه مولّد قطعة مشتركة أفضل.

## المفاضلات

| المزايا | العيوب |
| --- | --- |
| القواعد النحوية شيفرة عادية: ذات أنواع، وقابلة لإعادة الهيكلة، وقابلة للاختبار قطعة قطعة | تتراجع التنفيذات الساذجة وتخصص، فقد تكون بطيئة |
| لا مولّد شيفرة ولا خطوة بناء منفصلة | تدور القواعد التكرارية يسارًا إلى الأبد ما لم يُعد كتابتها أو تُدعم خصيصًا |
| النتائج قيم ذات أنواع، لا سلاسل لمعالجة لاحقة | تحتاج رسائل الخطأ تصميمًا مقصودًا (أبعد إخفاق، والتسميات، ونقاط الالتزام) |
| سهل التوسيع بمركِّبات جديدة ومساعدات خاصة بالمجال | قد تنتج المركِّبات المتداخلة بعمق أخطاء أنواع مربكة |
| يمكن إعادة استخدام القواعد الصغيرة عبر عدة قواعد نحوية | يجب أن يتعلم القراء مفردات مركِّبات المكتبة المختارة |

التوتر المحوري بين الراحة والتحكم. تجعل المركِّبات المحلل سهل الكتابة والتغيير لأن القواعد النحوية والشيفرة شيء واحد. وتخفي تلك الراحة قرارات سيجعلها المولّد أو المحلل المكتوب يدويًا صريحة: كم من التراجع يحدث، وأين يُبلغ عن الأخطاء، وكيف تُحل الأسبقية. اختر مكتبة بدلالات واضحة للاختيار والالتزام، وسمِّ قواعدك حتى تُقرأ الأخطاء جيدًا، وقِس الأداء قبل استخدامها على المدخلات الكبيرة.

## ملاحظات التنفيذ

- **افهم دلالات الاختيار لديك.** تتراجع النواة أعلاه بحرية في `alt`، كثيرًا مثل [قواعد التعابير التحليلية](https://en.wikipedia.org/wiki/Parsing_expression_grammar). وتلتزم Parsec بدلًا من ذلك حالما يستهلك بديل مدخلًا وتتطلب `try` صريحة للتراجع، ما يعطي أخطاء وأداء أفضل.
- **رتّب البدائل بعناية.** لن تطابق `alt(literal(">"), literal(">="))` أبدًا `>=` كاملة، لأن `>` تنجح أولًا. ضع الرموز الأطول أولًا، أو رمّز بشكل منفصل.
- **عالج المسافات في مكان واحد.** يبقي مغلِّف `token` يتخطى المسافات اللاحقة القواعد النحوية خالية من ضجيج `ws`.
- **أزل التكرار اليساري.** أعد كتابة `expr = expr "+" term | term` بصورة `term (("+") term)*` واطوِ النتائج، أو استخدم مساعد أسبقية العوامل في مكتبة (توفر Megaparsec وParsec كلتاهما واحدًا).
- **استخدم `lazy` للتكرار.** تحتاج القواعد التكرارية مثل التعابير بين الأقواس مرجعًا مؤجلًا حتى يُعرّف ثابت المحلل قبل استخدامه.
- **أبلغ عن أبعد إخفاق.** تتبع أعمق موضع بُلغ ومجموعة الرموز المتوقعة هناك يعطي رسائل تشير إلى المشكلة الحقيقية.
- **تحقق بعد التحليل.** أبقِ القواعد النحوية عن الصياغة؛ وافحص الدلالات (الحقول المجهولة، وعدم تطابق الأنواع) على الشجرة ذات الأنواع، كما تفعل `toPredicate`. وهذا [حلّل، لا تتحقق](../حلّل-لا-تتحقق/) مطبقًا على النص.
- **اختبر من الأسفل للأعلى.** كل محلل دالة، فاختبر البدائيات والقواعد الصغيرة مباشرة، ثم القواعد النحوية كلها باختبارات ذهاب وإياب قائمة على الخصائص إن كانت لديك طابعة أيضًا.

## استخدامات معروفة

- Parsec وMegaparsec وattoparsec في Haskell. وقارئات Pandoc ومحلل ShellCheck مبنية على Parsec.
- FParsec لـF#، ووحدة scala-parser-combinators وfastparse لـScala.
- nom وcombine وchumsky في Rust؛ وتُستخدم nom على نطاق واسع للصيغ الثنائية والبروتوكولات.
- Parsimmon وarcsecond في JavaScript وTypeScript.
- يبني كتاب Graham Hutton التعليمي *Programming in Haskell* مكتبة مركِّبات محللات من الصفر مثالًا تعليميًا.

## أنماط ذات صلة

- [المفسّر](../المفسّر/): يقيّم جمل لغة ممثلة شجرةً؛ ومركِّبات المحللات طريقة مريحة لبناء تلك الشجرة من النص.
- [حلّل، لا تتحقق](../حلّل-لا-تتحقق/): مبدأ تحويل المدخل الخام إلى أنواع دقيقة؛ وتفعل المركِّبات هذا للنص المهيكل.
- [الموناد](../الموناد/): تتيح `flatMap` في نوع المحلل للتحليل اللاحق الاعتماد على النتائج السابقة، كما في الصيغ المسبوقة بالطول.
- [الدالّي التطبيقي](../الدالّي-التطبيقي/): `seq` مع `map` تركيب تطبيقي، يكفي للقواعد النحوية الخالية من السياق ويمكّن التحليل الساكن للقواعد النحوية.
- [تركيب الدوال](../تركيب-الدوال/): المركِّبات تركيب متخصص للمحللات.
- [الدالة عالية الرتبة](../الدالة-عالية-الرتبة/): كل مركِّب واحد منها.
- [نوع البيانات الجبري](../نوع-البيانات-الجبري/): الهدف المعتاد للتحليل، شجرة صياغة ذات أنواع بحالة واحدة لكل بنية.
- [المُنشئ الذكي](../المُنشئ-الذكي/): البوابة للقيم المفردة؛ والمحلل البوابة للنص المهيكل.

## المراجع وقراءات إضافية

- Graham Hutton وErik Meijer، «Monadic Parser Combinators»، التقرير التقني NOTTCS-TR-96-4، قسم علوم الحاسوب، University of Nottingham، 1996. <https://www.cs.nott.ac.uk/~pszgmh/monparsing.pdf>
- Graham Hutton وErik Meijer، «Monadic Parsing in Haskell»، *Journal of Functional Programming*، 8(4)، 1998. <https://doi.org/10.1017/S0956796898003050>
- Philip Wadler، «How to Replace Failure by a List of Successes»، *Functional Programming Languages and Computer Architecture* (FPCA)، Springer، 1985.
- Graham Hutton، «Higher-Order Functions for Parsing»، *Journal of Functional Programming*، 2(3)، 1992.
- Daan Leijen وErik Meijer، «Parsec: Direct Style Monadic Parser Combinators for the Real World»، التقرير التقني UU-CS-2001-27، Utrecht University، 2001.
- Bryan Ford، «Parsing Expression Grammars: A Recognition-Based Syntactic Foundation»، *Proceedings of the ACM Symposium on Principles of Programming Languages* (POPL)، 2004.
- Graham Hutton، *Programming in Haskell*، الطبعة الثانية، Cambridge University Press، 2016. يتضمن فصلًا عن المحللات الموناديّة.
- Scott Wlaschin، «Understanding Parser Combinators»، F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/understanding-parser-combinators/>
- ويكيبيديا، «Parser combinator». <https://en.wikipedia.org/wiki/Parser_combinator>
