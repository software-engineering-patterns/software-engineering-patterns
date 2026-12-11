---
title: 契约式设计
slug: 契约式设计
category: principles
kind: principle
summary: 把每一个例程的义务和保证规定为前置条件、后置条件和不变式，使调用者和实现者都确切地知道谁对什么负责。
aliases:
  - DbC
  - 契约编程
  - 按契约编程
  - Contract programming
  - Programming by contract
tags:
  - correctness
  - assertions
  - api-design
  - object-oriented-design
related:
  - 里氏替换原则
  - 快速失败
  - 引入断言
  - 命令查询分离
  - 稳健性原则
  - 消费者驱动契约
  - 品牌类型
  - 类型状态
---
# 契约式设计

## 概要

契约式设计（DbC，Design by Contract）把一个例程与其调用者之间的关系当作一份商业合同来对待。调用者承诺满足例程的前置条件；作为回报，例程承诺它的后置条件，并且每一个对象在两次调用之间都保持它的类不变式完好无损。把这些条件写下来，并在运行时检查它们，就让责任变得明确：当出了问题时，契约会告诉你这是谁的缺陷。

## 表述

每一个例程都有一份由三类断言构成的契约：

- **[前置条件](https://en.wikipedia.org/wiki/Precondition)**：调用例程时必须为真的东西。它是调用者的义务，也是例程的利益。
- **[后置条件](https://en.wikipedia.org/wiki/Postcondition)**：例程在正常返回时所保证的东西。它是例程的义务，也是调用者的利益。
- **[类不变式](https://en.wikipedia.org/wiki/Class_invariant)**：只要没有任何例程正在一个实例上执行，对每一个实例都为真的东西。每一个公开例程在进入时都可以假定它成立，并且在退出时必须恢复它。

由此得出两条规则。一个例程不得防御性地检查它自己的前置条件，然后去做别的事情；如果前置条件被违反了，那就是调用者有一个缺陷，正确的回应是报告它。并且，当一个子类重新定义一个例程时，它只能削弱前置条件、加强后置条件，使针对父类契约编写的代码仍然能够工作。

## 起源

Bertrand Meyer 创造了这个术语，并在 1980 年代中期把这种方法构建进了 Eiffel 编程语言。他在 *Object-Oriented Software Construction*（1988 年；第二版 1997 年）以及 1992 年发表于 *IEEE Computer* 的“Applying 'Design by Contract'”中描述了它。“Design by Contract”是 Eiffel Software 的注册商标，这就是为什么其他一些语言和库改用“契约编程”（contract programming）这个说法。

这些思想建立在更早的关于程序正确性的工作之上。Robert Floyd 和 Tony Hoare 在 1960 年代后期展示了如何借助每条语句前后的断言对程序进行推理；[霍尔逻辑](https://en.wikipedia.org/wiki/Hoare_logic)把它写成 `{P} C {Q}`：如果在命令 C 之前 P 成立，那么在它之后 Q 成立。Meyer 的贡献在于让这些断言成为日常面向对象设计的一部分：可以在运行时执行，通过类层次结构继承，并在文档中可见。

子契约规则预示了由 Barbara Liskov 和 Jeannette Wing 于 1994 年以[行为子类型](https://en.wikipedia.org/wiki/Behavioral_subtyping)之名形式化的[里氏替换原则](../里氏替换原则/)。Meyer 还提出了[命令查询分离](../命令查询分离/)，两者相得益彰：没有副作用的查询，正是你用来编写契约的东西。

## 解释

没有契约，每一个例程都面临着同一个问题：如果我的输入是错的怎么办？各个团队对它的回答并不一致。有些例程检查一切，有些什么也不检查，还有许多在好几个层次上检查某些东西。结果是重复的校验、相互矛盾的错误处理，以及最糟糕的是，对于谁应当保证什么缺乏共同的理解。

DbC 用一种分工来回答这个问题。以一个带有 `reserve(sku, quantity)` 操作的库存账本为例：

| | 义务 | 利益 |
| --- | --- | --- |
| **调用者** | 传入一个已知的 SKU 和一个不大于可用数量的正数 | 库存被预留，可用数量恰好减少了那么多 |
| **账本** | 恰好预留那么多数量，并保持计数一致 | 无需处理未知的 SKU、零或负数的数量 |

账本的前置条件是调用者的问题。如果调用者可能会传入一个不可用的数量，调用者就要先进行检查（使用一个诸如 `available(sku)` 的查询），或者使用一个为这种情况而设计的不同操作（例如 `tryReserve`，它的契约允许失败，并把失败作为一个结果报告出来）。无论哪种方式，这个决定都住在一个地方。

这与[防御式编程](https://en.wikipedia.org/wiki/Defensive_programming)形成了鲜明的对比，后者说的是每一个例程都应当保护自己免受任何输入的影响。Meyer 认为，冗余的防御性检查增加了复杂性，却没有增加正确性：如果一个前置条件是契约的一部分，那么在例程内部检查它并“处理”违规，只会掩盖调用者的缺陷，而不是修复它。DbC 仍然会检查前置条件（至少在开发期间），但会把一次违规当作一个要大声报告的缺陷，这就是应用于契约的[快速失败](../快速失败/)原则。

它也不同于[稳健性原则](../稳健性原则/)（“接收时要宽容”）。稳健性原则是一种针对信任边界上的协议的立场，在那里你无法修复另一方。DbC 针对的是那些调用者属于同一个程序、并且可以被修复的代码。在信任边界上（用户输入、网络请求、文件），你进行校验并返回错误；在它的后面，你陈述契约并断言它们。

“契约”这个术语也出现在[消费者驱动的契约](../消费者驱动契约/)中，那是一种测试模式，由服务的消费者发布他们对一个 API 的期望。那是一个处于不同层次的不同思想：它检查的是已部署服务之间消息的形态，而不是一个程序内部例程的逻辑条件。

契约同时服务于好几个目的：

- **规约。** 它们精确地说明了一个例程做什么，比散文更加紧凑。
- **文档。** 工具可以提取它们；读者可以在签名旁边看到它们。
- **测试辅助。** 在运行时检查的契约，把每一次测试和每一次手工运行都变成了对规约的一次检查。一个失败的后置条件可以精确地指出出问题的例程。
- **调试辅助。** 一个被违反的前置条件归咎于调用者；一个被违反的后置条件或不变式归咎于例程。

## 示例

TypeScript 没有内置的契约语法，但[断言](https://en.wikipedia.org/wiki/Assertion_(software_development))函数（`asserts` 返回类型，在 TypeScript 3.7 中加入）可以让你实现其中的大部分，而且编译器会在它们之后收窄类型。下面是一个小的契约模块，以及一个使用它的库存账本。

```typescript
// contracts.ts
export class ContractViolation extends Error {
  constructor(public readonly kind: "precondition" | "postcondition" | "invariant", message: string) {
    super(`${kind} violated: ${message}`);
    this.name = "ContractViolation";
  }
}

// Cheap checks always run; expensive ones can be disabled in production builds.
export const checkExpensiveContracts = process.env.CONTRACTS !== "cheap";

export function precondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("precondition", message);
}

export function postcondition(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("postcondition", message);
}

export function invariant(condition: unknown, message: string): asserts condition {
  if (!condition) throw new ContractViolation("invariant", message);
}
```

```typescript
// stock-ledger.ts
import { checkExpensiveContracts, invariant, postcondition, precondition } from "./contracts.js";

interface StockLevel { onHand: number; reserved: number }

export class StockLedger {
  private readonly levels = new Map<string, StockLevel>();

  // Queries: no side effects, safe to use inside contracts.
  knows(sku: string): boolean {
    return this.levels.has(sku);
  }

  available(sku: string): number {
    const level = this.levels.get(sku);
    return level ? level.onHand - level.reserved : 0;
  }

  receive(sku: string, quantity: number): void {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku) ?? { onHand: 0, reserved: 0 };
    this.levels.set(sku, { ...level, onHand: level.onHand + quantity });

    postcondition(this.available(sku) === before + quantity, "available stock grows by the received quantity");
    this.checkInvariant();
  }

  reserve(sku: string, quantity: number): void {
    precondition(this.knows(sku), `unknown SKU ${sku}`);
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    precondition(quantity <= this.available(sku), `only ${this.available(sku)} of ${sku} available, asked for ${quantity}`);
    const before = this.available(sku);

    const level = this.levels.get(sku)!;
    this.levels.set(sku, { ...level, reserved: level.reserved + quantity });

    postcondition(this.available(sku) === before - quantity, "available stock shrinks by the reserved quantity");
    this.checkInvariant();
  }

  // A second operation whose contract allows the "not enough stock" case.
  tryReserve(sku: string, quantity: number): { ok: true } | { ok: false; available: number } {
    precondition(Number.isInteger(quantity) && quantity > 0, `quantity must be a positive integer, got ${quantity}`);
    const available = this.available(sku);
    if (!this.knows(sku) || quantity > available) return { ok: false, available };
    this.reserve(sku, quantity);
    return { ok: true };
  }

  private checkInvariant(): void {
    if (!checkExpensiveContracts) return;
    for (const [sku, { onHand, reserved }] of this.levels) {
      invariant(onHand >= 0 && reserved >= 0, `${sku}: counts must not be negative`);
      invariant(reserved <= onHand, `${sku}: reserved ${reserved} exceeds on hand ${onHand}`);
    }
  }
}
```

在边界上，一个 HTTP 处理器校验不受信任的输入，并把问题转换为响应。在边界之后，代码依赖于契约。

```typescript
// reserve-handler.ts
import { StockLedger } from "./stock-ledger.js";

const ledger = new StockLedger();
ledger.receive("MUG-001", 40);

export async function handleReserve(request: Request): Promise<Response> {
  const body = (await request.json()) as { sku?: unknown; quantity?: unknown };
  if (typeof body.sku !== "string" || typeof body.quantity !== "number" || !Number.isInteger(body.quantity) || body.quantity <= 0) {
    return Response.json({ error: "sku must be a string and quantity a positive integer" }, { status: 400 });
  }

  const result = ledger.tryReserve(body.sku, body.quantity);
  return result.ok
    ? Response.json({ reserved: body.quantity }, { status: 201 })
    : Response.json({ error: "insufficient stock", available: result.available }, { status: 409 });
}
```

这个处理器从不以一个未经检查的数量调用 `reserve`，所以一个到达生产环境的 `ContractViolation` 意味着一个编程错误，它应当被记录下来并触发告警，而不是作为“库存不足”展示给顾客。还要注意，`tryReserve` 的前置条件比 `reserve` 更弱：它是为那些无法事先知道可用数量的调用者而设计的操作。

你可以把一些前置条件移进类型系统中。一个诸如 `PositiveInt` 的[带标记类型](../品牌类型/)，只能由一个进行校验的构造函数创建，它把“数量必须是一个正整数”从一个运行时检查变成了一个编译期检查，而[类型状态](../类型状态/)模式对关于一个对象状态的前置条件做了同样的事情。

## 何时使用

- 带有真实规则（库存水平、账户余额、日程安排）的领域逻辑，在那里一条被悄悄违反的规则会损坏数据。
- 被其他开发者使用的库和模块 API，在那里精确的义务可以防止误用和推卸责任。
- 类层次结构和接口实现，以便让可替换性规则变得明确且可以检查。
- 难以穷尽测试的代码路径，在那里在运行时检查的后置条件和不变式可以在日常使用和测试期间抓住错误。
- 重构遗留代码，在那里增加断言可以记录你所学到的东西（参见[引入断言](../引入断言/)）。

## 何时不使用

- 作为信任边界上输入校验的替代品。用户输入、网络负载和文件必须被校验，并被转换为错误响应，而不是被断言。
- 对于那些在正常运行中预期会失败的条件，例如“这件商品有库存”。在契约中把它们建模为结果或异常，而不是前置条件。
- 对于那些代价高到会改变例程复杂度的检查（通过重新排序来验证一次排序），在生产环境的热点路径中。只在测试或调试构建中运行它们。
- 对于琐碎的 getter 和简单的数据容器，在那里契约只会重述代码。
- 当类型系统可以直接表达这个条件时。在可以的地方，优先使用类型，而不是运行时断言。

## 应用该原则

1. **从查询开始。** 设计没有副作用的查询（`available`、`knows`、`isEmpty`），使契约可以用它们来表达。这正是命令查询分离发挥价值的地方。
2. **编写调用者可以检查的前置条件。** 一个前置条件必须是调用者可以使用公开的查询来确立或测试的东西。否则，它就不能理所当然地成为调用者的义务。
3. **用可观察的变化来陈述后置条件。** 捕获你所需要的“之前”的值（就像示例中的 `before`），并在之后进行比较。
4. **在每一个公开的修改性例程的末尾检查不变式。** 让它保持廉价，或者让它可以被开关。
5. **决定在生产环境中运行什么。** 许多团队让前置条件始终开启（它们通常很廉价，并且能抓住集成方面的缺陷），并在测试之外禁用代价高昂的后置条件和不变式。明确地做出这个选择，就像 `CONTRACTS` 标志所做的那样。
6. **遵守子契约规则。** 一个接口的实现或一个子类可以接受更多、承诺更多，但永远不能接受更少或承诺更少。
7. **让违规变得响亮。** 一次契约违规就是一个缺陷。连同上下文一起记录它，让请求或作业失败，并发出告警。永远不要捕获 `ContractViolation` 然后继续运行。

## 误用与局限

最常见的误用是把那些可能合理地失败的业务规则变成前置条件，然后捕获违规来显示一条用户消息。这让异常承载了正常的控制流（参见[将异常用作控制流](../用异常控制流程/)），并模糊了缺陷与预期结果之间的界线。

另一种是在断言内部产生副作用。如果一份契约调用了某个会改变状态的东西，那么禁用契约就会改变行为。契约必须只使用纯粹的查询。

在运行时检查的契约，其效果取决于你所运行到的路径。它们在违规发生时抓住违规，而不是在那之前。对契约的静态验证是存在的（围绕 Eiffel、Ada SPARK、Dafny 的工具），但在主流的应用程序代码中很少见。

在没有原生支持的语言中，契约对工具来说是不可见的：它们不会出现在生成的文档中，也不会被自动继承。在 TypeScript 中，一个覆写某个方法的子类不会继承父类的 `precondition` 调用；你必须组织代码（例如，在基类中设置一个检查契约并调用一个受保护的抽象钩子的公开方法），才能让契约固定下来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者与例程之间清晰的责任划分 | 需要编写额外的代码，并让它与行为保持同步 |
| 缺陷在靠近其成因的地方浮现，并明确了责任归属 | 运行时的代价，迫使你决定在生产环境中检查什么 |
| 契约兼作精确的、可执行的文档 | 没有语言支持时，契约不会被继承，也不会被工具提取 |
| 消除了跨越多个层次的冗余防御性检查 | 被误用于预期的失败时，会把异常推进正常的流程 |
| 让子类和实现的可替换性规则变得明确 | 只检查你所运行的路径；它不是一份证明 |

核心矛盾在于精确与代价之间。你写下的每一份契约，都更加精确地确定了行为，并抓住更多的缺陷，而每一份契约都是必须被维护的代码，如果在运行时检查，还要被执行。把契约花在那些被违反的假设会损坏数据或误导调用者的地方，在类型系统能够承载条件的地方依靠它，并让琐碎的代码保持原样。

## 相关模式

- [里氏替换原则](../里氏替换原则/)：DbC 的子契约规则使之具体化的子类型规则。
- [快速失败](../快速失败/)：如何应对一次契约违规：停下来并报告，不要勉强继续。
- [引入断言](../引入断言/)：给已有代码增加契约检查的重构手法。
- [命令查询分离](../命令查询分离/)：Meyer 的配套原则；纯粹的查询让契约成为可能。
- [稳健性原则](../稳健性原则/)：相对立的立场，适用于协议边界，而不是程序内部。
- [消费者驱动的契约](../消费者驱动契约/)：“契约”的另一种用法，用于测试团队之间的服务 API。
- [带标记类型](../品牌类型/)：把简单的前置条件从运行时检查移进类型中。
- [类型状态](../类型状态/)：把关于一个对象状态的前置条件编码进它的类型中。

## 参考文献与延伸阅读

- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。权威的论述，包括子契约规则。
- Bertrand Meyer，“Applying 'Design by Contract'”，*IEEE Computer*，25(10)，1992 年。<https://doi.org/10.1109/2.161279>
- C. A. R. Hoare，“An Axiomatic Basis for Computer Programming”，*Communications of the ACM*，12(10)，1969 年。<https://doi.org/10.1145/363235.363259>
- Barbara Liskov 和 Jeannette Wing，“A Behavioral Notion of Subtyping”，*ACM Transactions on Programming Languages and Systems*，16(6)，1994 年。
- Richard Mitchell 和 Jim McKim，*Design by Contract, by Example*，Addison-Wesley，2002 年。
- Eiffel 文档，“ET: Design by Contract (tm), Assertions and Exceptions”。<https://www.eiffel.org/doc/eiffel/ET-_Design_by_Contract_%28tm%29%2C_Assertions_and_Exceptions>
- TypeScript 3.7 发布说明，“Assertion Functions”。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-3-7.html>
- Wikipedia，“Design by contract”。<https://en.wikipedia.org/wiki/Design_by_contract>
