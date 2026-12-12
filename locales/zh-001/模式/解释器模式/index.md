---
title: 解释器模式
slug: 解释器模式
category: object-oriented-design
kind: pattern
summary: 把一门小语言的语法表示为一个类层次结构，并通过遍历由这些对象组成的树来对这门语言中的句子求值。
aliases: []
tags:
  - gof
  - behavioral
  - domain-specific-language
  - abstract-syntax-tree
related:
  - 组合模式
  - 访问者模式
  - 规约模式
  - 规则引擎
  - 解析器组合子
  - 代数数据类型
  - 享元模式
  - 查询对象
---
# 解释器模式

## 概要

解释器模式让一门小语言的每条规则都拥有自己的类，于是这门语言中的一个句子就变成了一棵对象树：一棵[抽象语法树](https://en.wikipedia.org/wiki/Abstract_syntax_tree)。每个节点都知道如何根据一个上下文对自己求值，而对根节点求值就是对整个句子求值。它适用于简单而稳定的语言，例如资格规则、搜索过滤条件和定价公式，在这些场合，你希望由非程序员或配置来表达逻辑，然后由你的代码运行它。

## 意图

给定一个语言，定义它的文法的一种表示，并定义一个解释器，这个解释器使用该表示来解释语言中的句子。这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书的定义。用日常的话来说：当一个问题总是以“同样几个条件的各种组合”的形式反复出现时，就为这些组合写一门微型语言，并让一棵对象树来对它求值。

## 问题

设想一家网店的促销引擎。市场部每周都会推出好几个活动，每个活动都有自己的资格规则：

- 当小计至少为 50 美元、且收货地不是阿拉斯加或夏威夷时，免运费。
- 金卡会员，或者任何首次下单的顾客，享受八五折优惠。
- 当购物车中包含某个特定 SKU、且订单是通过移动应用下的时，赠送礼品。

最初的几条规则是用 TypeScript 函数编写的。每个新活动都意味着给工程团队提一张工单、一次代码评审和一次部署。市场部要求有一个可以勾选条件的表单，工程团队的回应是在活动表上增加越来越多的布尔标志：`requiresGoldTier`、`minSubtotalCents`、`excludeRegions`、`firstOrderOnly`。每一种新的组合（“金卡会员*或*首次下单”）都需要另一个标志，或者在代码中加一个特例，因为扁平的标志只能表达“且”。不到一年，资格检查就变成了一个读取二十个可空列的 200 行函数，不运行它，谁也说不清一个活动到底要求什么。

市场部需要的，是一种能够写出下面这样的条件、把它与活动一起存储、并让系统对它求值的方式：

```text
cart.subtotalCents >= 5000 and (customer.tier == "gold" or customer.firstOrder == true)
  and not shipping.region == "AK-HI"
```

这是一门小型[领域特定语言](https://en.wikipedia.org/wiki/Domain-specific_language)中的一个句子。解释器模式是运行它的最直接的方式。

## 背景与制约因素

- **同样的构件可以无穷无尽地重新组合。** 用“且”“或”“非”连接起来的比较涵盖了大多数规则，但组合是无限的。
- **规则的变化比代码更快。** 它们应当存放在数据中，无需部署就能修改。
- **规则必须是可解释的。** 客服和市场部需要能把规则读出来，看清一个订单为什么符合或不符合资格。
- **语法小而稳定。** 只有少数几种节点类型，不太可能增长很多。
- **性能不是首要关注点。** 规则在每次结账时只运行一次，而不是每秒运行数百万次。
- **语言总是会增长。** 每一门小语言离变量、函数和循环都只差一个功能请求。沿着那条路走下去，就会在不经意间造出一门编程语言。

## 解决方案

先写下语法，然后为每条语法规则创建一个类。终结规则（叶子，例如一个字面值或一次单独的比较）成为终结符表达式类。由其他规则构建而成的规则（例如“且”“或”“非”）成为持有子节点的非终结符表达式类。它们都实现同一个带有 `interpret(context)` 方法的接口。非终结符对它的子节点求值并合并结果；终结符则直接查看上下文。

参与者包括：

- **抽象表达式（Abstract expression）**：公共接口，例如带有 `interpret(facts)` 的 `RuleExpression`。
- **终结符表达式（Terminal expression）**：树的叶子，例如 `Comparison`。
- **非终结符表达式（Nonterminal expression）**：每条组合语法规则一个，例如 `And`、`Or` 和 `Not`。
- **上下文（Context）**：解释器在求值时所需的信息，例如关于当前购物车和顾客的事实。
- **客户端（Client）**：构建这棵树（直接构建或借助解析器），并在根节点上调用 `interpret`。

注意，表达式树就是一个[组合模式](../组合模式/)结构。解释器模式就是把组合模式应用于语法，并以求值作为操作。也要注意这个模式没有涉及的内容：GoF 一书明确指出，它并不处理解析。把文本变成树是另一项工作，可以由手写的[递归下降解析器](https://en.wikipedia.org/wiki/Recursive_descent_parser)、解析器生成器或[解析器组合子](../解析器组合子/)来完成。你也可以完全跳过文本，直接从界面或 JSON 构建树。

## 结构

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

客户端构建一棵树，它的内部节点是 `And`、`Or` 和 `Not`，叶子是 `Comparison` 节点，然后用一组事实在根节点上调用 `interpret`。每个内部节点对它的子节点求值并合并它们的答案；每个叶子读取一项事实，并把它与一个字面值进行比较。树的形状与语法相互映照。

## 示例

非正式地写出语法：

```text
rule       := or
or         := and ("or" and)*
and        := unary ("and" unary)*
unary      := "not" unary | "(" rule ")" | comparison
comparison := field operator literal
operator   := "==" | "!=" | ">=" | "<=" | ">" | "<"
literal    := number | "quoted string" | true | false
```

每条在求值时有意义的规则对应一个类：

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

这就是整个模式。你已经可以在代码中构建并运行一条规则了：

```typescript
const freeShipping = new And(
  new Comparison("cart.subtotalCents", ">=", 5_000),
  new Not(new Comparison("shipping.region", "==", "AK-HI")),
);

freeShipping.interpret({ "cart.subtotalCents": 6_400, "shipping.region": "CONTIGUOUS" }); // true
```

要把规则存储为文本，就增加一个解析器。它不属于这个模式，但一个小小的递归下降解析器可以逐行映照语法：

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

促销服务现在从数据库加载规则，解析一次，然后在每次结账时对它们求值：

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

这棵树能以规范化的形式把自己打印回来，这为客服人员提供了每条规则准确而易读的表述。在保存时而不是在结账时拒绝格式错误的规则，只需要在管理接口中调用一次 `RuleParser.parse`。

## 何时使用

- 一个反复出现的问题可以用一门简单语言中的句子来表达：资格规则、告警条件、访问策略、搜索过滤条件、功能开关的目标定向、定价公式。
- 语法很小（十几种节点类型或更少），而且你预计它会保持这样。
- 逻辑必须存放在数据中，以便无需部署就能修改、由非开发人员编写，或者因租户而异。
- 你需要检查、解释或变换规则，而不仅仅是运行它们，对象树支持这一点，而编译后的函数不支持。
- 效率是次要的关注点，或者规则被求值的次数很少，树的遍历已经足够快。

## 何时不使用

- 语法很大，或者增长得很快。每条规则一个类会变得难以管理；应当使用解析器生成器、现成的表达式语言或嵌入式脚本运行时。
- 在热点路径上性能很重要。与编译成闭包、字节码或本机代码相比，遍历树的速度很慢。
- 所谓的“语言”其实只是几个布尔选项。在代码中组合标志或[规约模式](../规约模式/)更简单。
- 你需要在树上进行许多不同的操作（求值、类型检查、优化、美化打印、翻译成 SQL）。把每个操作都放到每个节点类上，会让每个操作分散在整个层次结构中；应改用[访问者模式](../访问者模式/)，或者带有穷尽模式匹配的[代数数据类型](../代数数据类型/)。
- 已有一个成熟的规则引擎或表达式引擎能满足需求。自己动手构建往往会逐渐滑向一个通用的[规则引擎](../规则引擎/)，或者陷入[内部平台效应](../内部平台效应/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每条语法规则都是一个小类，易于阅读和测试 | 庞大的语法会导致类爆炸，难以维护 |
| 通过编写一个新类来增加新的表达式类型 | 新的操作需要触及每一个类（表达式问题） |
| 规则存放在数据中，无需部署即可修改，可以由工程团队以外的人编写 | 与编译后的代码相比，遍历树的求值方式很慢 |
| 树可以被打印、检查、解释和变换 | 你现在拥有了一门语言：错误消息、版本控制、文档和工具 |
| 与组合模式、访问者模式和享元模式自然地结合 | 用户会要求更强的能力，而每一次增加都会让这门语言更难推理 |

核心矛盾在于表达能力与拥有成本之间。一门只有三个组合子的微型语言是一份礼物：规则变成了数据，数据变得可以解释，而求值器只需一屏代码。此后增加的每一项功能（变量、算术、函数、循环）都会让这门语言更强大，也让你更接近于维护一门编程语言，却没有真正的编程语言所拥有的任何工具。有意识地让语法保持小巧，而当它不再小巧时，就转向一个真正的解析器和求值器，或者一门成熟的表达式语言。

## 实现要点

- **把解析与解释分开。** 有了树之后，这个模式才开始发挥作用。把解析器放在它自己的模块中，这样你也可以从 JSON 或规则构建器界面构建树。
- **解析一次，多次求值。** 在规则被保存或加载时解析并校验它们，并缓存这棵树。在保存时拒绝错误的规则，可以让你免于在结账时遭遇意外。
- **尽可能让上下文显式且有类型。** 缺失的字段应当像 `Comparison` 那样大声失败，而不是悄无声息地与 `undefined` 进行比较。在保存时根据一个已知的模式校验所引用的字段名。
- **短路求值。** 上面的 `And` 和 `Or` 使用了 JavaScript 的 `&&` 和 `||`，所以只有在需要时才会运行右侧。当叶子代价高昂时，这一点很重要。
- **为更多的操作做好准备。** [表达式问题](https://en.wikipedia.org/wiki/Expression_problem)很快就会显现：增加 `fields()`、`toSql()` 或 `explain()` 意味着要编辑每一个类。如果你预计会有好几个操作，就把节点建模为一个可辨识联合，并把每个操作写成一个带有穷尽 `switch` 的函数，或者使用访问者模式。
- **共享终结符节点。** 相同的叶子可以借助[享元模式](../享元模式/)在多棵树之间共享，GoF 一书建议对终结符这样做。
- **当树的遍历变慢时就进行编译。** 常见的下一步是把树一次性转换成一棵闭包树，然后在每个请求上调用这个闭包。结构保持不变；每次调用时的分派开销则消失了。
- **防范滥用。** 如果由不受信任的用户编写规则，就要限制深度和大小，以防深度嵌套的表达式造成拒绝服务。

## 已知应用

- Spring 表达式语言（SpEL）把表达式解析成由节点对象组成的抽象语法树，并根据一个求值上下文对它们求值。
- 遍历树的解释器，例如 Robert Nystrom 在 *Crafting Interpreters* 中构建的 jlox 解释器，把程序作为由表达式对象和语句对象组成的树来求值。
- Java 的 `java.util.regex.Pattern` 把正则表达式编译成一张由内部节点对象组成的图，用来与输入进行匹配。
- JsonLogic 把布尔规则和算术规则表示为嵌套的 JSON 对象，并递归地对它们求值，这是同一思想的纯数据形式。
- 《设计模式》一书引用了 Smalltalk 编译器，以及用于解释文件格式描述的 SPECTalk 工具。

## 相关模式

- [组合模式](../组合模式/)：表达式树就是一个组合；解释器模式为它增加了语法和求值操作。
- [访问者模式](../访问者模式/)：把操作移出节点类，于是你无需逐个编辑节点，就能增加求值、打印和检查。
- [规约模式](../规约模式/)：在代码中用且、或、非组合业务谓词；解释器模式则增加了一门可以存储和解析的语言。
- [规则引擎](../规则引擎/)：一个管理和执行大量规则的完整系统；解释器常常是它的求值核心。
- [解析器组合子](../解析器组合子/)：构建解析器的一种方式，由它产生供解释器求值的树。
- [代数数据类型](../代数数据类型/)：同一棵树的函数式表示，它让增加操作变得容易，而增加节点类型变得更难。
- [享元模式](../享元模式/)：在多棵树之间共享相同的终结符节点以节省内存。
- [查询对象](../查询对象/)：一棵由条件对象组成的树，它被解释成 SQL，而不是在内存中求值。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。解释器模式最初的目录条目。
- Martin Fowler 与 Rebecca Parsons，*Domain-Specific Languages*，Addison-Wesley，2010 年。讲解了语义模型、解析策略，以及何时值得使用内部或外部 DSL。<https://martinfowler.com/books/dsl.html>
- Robert Nystrom，*Crafting Interpreters*，Genever Benning，2021 年。完整地讲解了如何构建一个遍历树的解释器，再构建一个字节码解释器。<https://craftinginterpreters.com/>
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Replace Implicit Language with Interpreter”。
- Eric Evans 和 Martin Fowler，“Specifications”，一篇关于组合业务谓词的论文，与小型规则语言密切相关。
- Alfred V. Aho、Monica S. Lam、Ravi Sethi 和 Jeffrey D. Ullman，*Compilers: Principles, Techniques, and Tools*，第 2 版，Addison-Wesley，2006 年。关于语法、解析和语法树的标准教材。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。在介绍其余模式的附录中讲解了解释器模式。
- Wikipedia，“Interpreter pattern”。<https://en.wikipedia.org/wiki/Interpreter_pattern>
