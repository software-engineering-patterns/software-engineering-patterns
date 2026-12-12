---
title: 解析器组合子
slug: 解析器组合子
category: functional
kind: pattern
summary: 把解析器构建为普通的值，并用高阶函数把小的解析器组合成更大的解析器，使文法直接用宿主语言编写出来。
aliases:
  - 组合子解析
  - 单子式解析器
  - Combinator Parsing
  - Monadic Parser
tags:
  - parsing
  - higher-order-functions
  - domain-specific-languages
  - composition
related:
  - 解释器模式
  - 解析-而非验证
  - 单子
  - 应用函子
  - 函数组合
  - 高阶函数
  - 代数数据类型
  - 智能构造器
---
# 解析器组合子

## 概要

一个解析器组合子库把一个解析器表示为一个从输入到“一个结果和剩余的输入，或者一次失败”的函数。小的解析器识别单个的记号，而诸如 `seq`、`alt`、`many` 和 `map` 之类的组合子把它们粘合成针对整门语言的解析器。文法变成了你的宿主语言中的普通代码：带类型、可重构、可测试，并且没有单独的生成步骤。

## 别名

组合子解析（combinator parsing）、单子式解析器（monadic parser，因为通常的解析器类型构成一个[单子](https://en.wikipedia.org/wiki/Monad_(functional_programming))）。各个库常常把它称为“parsec 风格”的解析，这个名字来自颇具影响力的 Haskell 库 Parsec。

## 意图

让开发者通过组合微小的、可独立测试的解析器，为一门小型或中型语言编写一个解析器，使代码与文法相对应，并直接产生带类型的结果。

## 问题

一家网上商店的订单仪表板有一个搜索框。支持人员希望输入诸如 `status:paid amount>=100 -customer:"ACME Ltd"` 之类的查询。第一个实现按空格拆分，然后按冒号拆分。它在带有空格的、加了引号的名字上出了错，无法表达 `>=`，悄无声息地忽略了像 `amout>100` 这样的拼写错误，并把每一个问题都报告为“无效的查询”。第二次尝试使用了一个巨大的正则表达式。它能处理引号，但无法阅读，而没有人敢添加财务团队所要求的 `created:2026-03-01..2026-03-31` 范围语法。

一个诸如 ANTLR 或 yacc 之类的解析器生成器可以处理这个文法，但它会带来一个构建步骤、需要保持同步的生成代码、一门需要学习的单独的文法语言以及一个运行时库，而这一切只是为了一个 Web 应用之内的一个有十条规则的文法。一个手工编写的[递归下降解析器](https://en.wikipedia.org/wiki/Recursive_descent_parser)是一个合理的选择，但每一条规则都要重新实现同样的杂务：跟踪位置、尝试各个备选项、回溯、收集错误、跳过空白。

你想要的是一个文法的清晰、普通代码的便利以及带类型的输出，而不需要生成器。

## 背景与制约因素

- **语言很小，但很真实。** 搜索查询、配置片段、调度表达式、带单位注解的数量以及日志格式，都需要超出 `split` 的结构。
- **文法会增长。** 新的运算符和语法会随着时间的推移而到来；解析器必须保持易于修改。
- **错误消息很重要。** 用户需要知道输入在哪里出了错，以及期望的是什么。
- **类型应当流动。** 解析器的输出应当是一个带类型的[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)或领域对象，而不是松散的字符串。
- **工具的代价。** 一个单独的文法文件和代码生成器会增加构建的复杂性，而这可能得不偿失。
- **性能通常是次要的，** 但并不总是如此：非常大的输入或者热路径更偏向于生成的或手工调优的解析器。

## 解决方案

定义一个解析器类型，即一个接受输入和一个位置、并返回一次成功（一个值和新的位置）或一次失败（位置以及期望的是什么）的函数。然后提供两种构建块：

- **原语解析器**：`literal(">=")`、`regex(/[a-z]+/)`、`eof`。每一个都识别输入的一小部分。
- **组合子**：接受解析器并返回新解析器的[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)。`seq(a, b, c)` 按顺序运行解析器，并返回一个由结果组成的元组。`alt(a, b)` 尝试各个备选项。`many(p)` 进行重复。`optional(p)` 让某个东西成为可选的。`map(p, f)` 转换一个结果。`lazy(() => p)` 允许递归的文法。

因为每一个组合子都返回一个解析器，你可以为中间的解析器命名，单独测试它们，并重用它们，就像你对函数所做的那样。文法的规则变成了你的代码中的常量。

这种方法是在函数式编程社区中发展起来的。Philip Wadler 1985 年的论文“How to Replace Failure by a List of Successes”引入了结果列表的表示方式，Hutton 和 Meijer 的“Monadic Parser Combinators”（1996 年）展示了单子如何组织这个库，而 Parsec（2001 年）凭借良好的错误消息和可预测的性能让这种技术变得实用。

参与者有：

- **解析器类型**：函数类型及其结果类型。
- **原语**：针对字面量、字符类和输入结束的解析器。
- **组合子**：排序、选择、重复、转换和递归。
- **文法**：由上述各项构建出来的领域解析器，例如 `term` 和 `query`。
- **运行器**：一个在整个输入上运行文法并格式化错误的顶层函数。

## 结构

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

解析器之树与文法相对应。叶子是原语解析器；内部节点是决定它们的子级的结果如何被排序、选择或重复的组合子。在输入上运行 `query` 会沿着这棵树向下调用，而每一个解析器要么报告带有一个值和一个新位置的成功，要么报告带有它所期望的东西的失败。

## 示例

一个紧凑的组合子内核。真实的项目会使用一个库（参见已知应用），但亲手编写一次这个内核，可以表明其中没有任何魔法：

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

搜索文法，被编写为读起来几乎就像文法本身的有名字的解析器：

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

使用它，并把带类型的结果变成一个作用于订单的过滤器：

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

以后添加日期范围语法，只是向 `value` 中添加一个新的解析器（`seq(date, literal(".."), date)`）。每一个部分都可以被单元测试：`quoted('"a \\"b\\""', 0)` 返回去掉转义的字符串以及闭合引号之后的位置。

## 何时使用

- 你需要解析一门小型到中型的语言：搜索查询、过滤表达式、配置格式、模板语法、单位和数量、调度表达式，或者一门自定义的[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)。
- 你希望解析器的输出是带类型的领域值，并且你希望文法与使用它的代码放在一起。
- 文法经常变化，并且必须对不是解析专家的人保持可读。
- 你想要良好的、能感知位置的错误消息，而无需在每一条规则中手工编写错误跟踪。
- 你的语言有一等函数，以及一个能够承载解析器结果类型的类型系统。

## 何时不使用

- 一个正则表达式或者 `split` 确实就足够了，例如从一个已知的格式中提取一个版本号。
- 一种标准格式已经有了一个成熟的解析器：JSON、YAML、CSV、XML、URL、日期。使用那个库。
- 文法很大、有歧义或者是左递归的（例如，一门带有许多优先级层次的完整编程语言）。一个解析器生成器或者一个精心手工编写的解析器可能更清晰、更快；组合子需要额外的工作来处理左递归。
- 吞吐量至关重要（数 GB 的日志、以线速运行的网络协议）。天真的组合子在每一步都会进行分配并回溯；优先使用一个专门的、经过调优的解析器。
- 团队需要一个由非程序员或其他语言共享的文法规范。一个被生成器使用的文法文件是一个更好的共享产物。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 文法是普通的代码：带类型、可重构、可以逐块测试 | 天真的实现会回溯并进行分配，所以它们可能很慢 |
| 没有代码生成器或单独的构建步骤 | 左递归的规则会永远循环，除非被重写或得到特殊的支持 |
| 结果是带类型的值，而不是需要后处理的字符串 | 错误消息需要有意的设计（最远的失败、标签、提交点） |
| 很容易用新的组合子和领域特定的辅助函数进行扩展 | 深度嵌套的组合子可能会产生令人困惑的类型错误 |
| 小的规则可以在好几个文法之间重用 | 读者必须学习所选的库的组合子词汇 |

核心矛盾在于便利与控制之间。组合子让一个解析器易于编写和修改，因为文法和代码是同一个东西。这种便利隐藏了一个生成器或手工编写的解析器会让其变得显式的决策：发生了多少回溯，错误在哪里被报告，优先级如何被解决。选择一个对于选择和提交有着清晰语义的库，给你的规则加上标签，使错误读起来很好，并在把它用于大型输入之前进行基准测试。

## 实现要点

- **理解你的选择语义。** 上面的内核在 `alt` 中自由地回溯，很像一个[解析表达式文法](https://en.wikipedia.org/wiki/Parsing_expression_grammar)。Parsec 则是一旦一个备选项消费了输入就会提交，并需要一个显式的 `try` 才能回溯，这会带来更好的错误和性能。
- **小心地排列备选项。** `alt(literal(">"), literal(">="))` 永远无法完整地匹配 `>=`，因为 `>` 首先就成功了。把更长的记号放在前面，或者单独进行分词。
- **在一个地方处理空白。** 一个跳过尾随空白的 `token` 包装器，让文法免于 `ws` 的噪音。
- **消除左递归。** 把 `expr = expr "+" term | term` 重写为 `term (("+") term)*` 并折叠结果，或者使用一个库的运算符优先级辅助函数（Megaparsec 和 Parsec 都提供了一个）。
- **对递归使用 `lazy`。** 诸如带括号的表达式之类的递归规则需要一个被推迟的引用，使解析器常量在被使用之前就已被定义。
- **报告最远的失败。** 跟踪到达的最深位置以及那里期望的记号集合，会给出指向真正问题的消息。
- **在解析之后进行验证。** 让文法只关乎语法；在带类型的树上检查语义（未知的字段、类型不匹配），就像 `toPredicate` 所做的那样。这就是应用于文本的[解析-而非验证](../解析-而非验证/)。
- **自底向上地测试。** 每一个解析器都是一个函数，所以直接测试原语和小的规则，然后如果你还有一个打印器的话，就用基于属性的往返测试来测试整个文法。

## 已知应用

- Haskell 中的 Parsec、Megaparsec 和 attoparsec。Pandoc 的读取器和 ShellCheck 的解析器都是构建在 Parsec 之上的。
- F# 的 FParsec，以及 Scala 的 scala-parser-combinators 模块和 fastparse。
- Rust 中的 nom、combine 和 chumsky；nom 被广泛地用于二进制格式和协议。
- JavaScript 和 TypeScript 中的 Parsimmon 和 arcsecond。
- Graham Hutton 的教科书 *Programming in Haskell* 作为一个教学示例，从零开始构建了一个解析器组合子库。

## 相关模式

- [解释器模式](../解释器模式/)：对一门被表示为一棵树的语言的句子进行求值；解析器组合子是根据文本构建那棵树的一种便利方式。
- [解析-而非验证](../解析-而非验证/)：把原始输入变成精确类型的原则；组合子为结构化的文本做到了这一点。
- [单子](../单子/)：解析器类型的 `flatMap` 让后面的解析可以依赖于前面的结果，就像在带长度前缀的格式中那样。
- [应用函子](../应用函子/)：带有 `map` 的 `seq` 是应用式的组合，它足以处理上下文无关文法，并能对文法进行静态分析。
- [函数组合](../函数组合/)：组合子是特化于解析器的组合。
- [高阶函数](../高阶函数/)：每一个组合子都是一个高阶函数。
- [代数数据类型](../代数数据类型/)：解析通常的目标，一棵每种结构一个情况的带类型语法树。
- [智能构造器](../智能构造器/)：针对单个值的那道门；一个解析器是针对结构化文本的那道门。

## 参考文献与延伸阅读

- Graham Hutton 和 Erik Meijer，“Monadic Parser Combinators”，技术报告 NOTTCS-TR-96-4，诺丁汉大学计算机科学系，1996 年。<https://www.cs.nott.ac.uk/~pszgmh/monparsing.pdf>
- Graham Hutton 和 Erik Meijer，“Monadic Parsing in Haskell”，*Journal of Functional Programming*，8(4)，1998 年。<https://doi.org/10.1017/S0956796898003050>
- Philip Wadler，“How to Replace Failure by a List of Successes”，*Functional Programming Languages and Computer Architecture*（FPCA），Springer，1985 年。
- Graham Hutton，“Higher-Order Functions for Parsing”，*Journal of Functional Programming*，2(3)，1992 年。
- Daan Leijen 和 Erik Meijer，“Parsec: Direct Style Monadic Parser Combinators for the Real World”，技术报告 UU-CS-2001-27，乌得勒支大学，2001 年。
- Bryan Ford，“Parsing Expression Grammars: A Recognition-Based Syntactic Foundation”，*Proceedings of the ACM Symposium on Principles of Programming Languages*（POPL），2004 年。
- Graham Hutton，*Programming in Haskell*，第 2 版，剑桥大学出版社，2016 年。包含关于单子式解析器的一章。
- Scott Wlaschin，“Understanding Parser Combinators”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/posts/understanding-parser-combinators/>
- Wikipedia，“Parser combinator”。<https://en.wikipedia.org/wiki/Parser_combinator>
