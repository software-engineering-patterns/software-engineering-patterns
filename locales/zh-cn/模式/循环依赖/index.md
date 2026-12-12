---
title: 循环依赖
slug: 循环依赖
category: anti-patterns
kind: anti-pattern
summary: 两个或更多的模块直接地或通过一条链条相互依赖，于是它们之中没有一个能够被单独地构建、测试、复用或理解。
aliases:
  - 循环依赖
  - 依赖环
  - Cyclic Dependency
  - Dependency Cycle
tags:
  - coupling
  - modularity
  - architecture
  - build-systems
related:
  - 无环依赖原则
  - 依赖倒置原则
  - 分离接口
  - 观察者模式
  - 稳定依赖原则
  - 分层架构
  - 大泥球
  - 依赖地狱
---
# 循环依赖

## 概要

当模块 A 依赖于模块 B，而 B 直接地或通过其他模块又依赖回 A 时，就存在一个循环依赖。环中的模块不再是独立的单元：没有其他模块，你就无法编译、测试、发布或推理其中的一个，所以实际上它们构成了一个带有误导性内部边界的大模块。在 JavaScript 和 TypeScript 中，环还会导致真实的运行时缺陷，因为模块初始化的顺序变得很重要，并可能让导入的值是 undefined。

## 别名

循环依赖（Cyclic Dependency）、依赖环（Dependency Cycle）。当环的成员是相互调用对方方法的类时，人们也会说它们是[相互递归的](https://en.wikipedia.org/wiki/Mutual_recursion)。Robert C. Martin 的[无环依赖原则](../无环依赖原则/)是这个反模式所违反的规则：包的依赖图应当是一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)。不要把它与[依赖地狱](../依赖地狱/)相混淆，后者关乎的是相互冲突的第三方包版本，而不是你自己的模块之间的环。

## 症状

- **工具报告了它。** `madge --circular`、dependency-cruiser、ESLint 的 `import/no-cycle` 规则，或者你的构建系统的依赖图视图列出了一些环。在大型代码库中，第一次运行常常会发现几十个。
- **导入时出现 `undefined`。** 从另一个模块导入的一个值是 `undefined`，或者你得到了“ReferenceError: Cannot access 'X' before initialization”，而当有人重新排列导入的顺序时，这个错误会消失或者转移到别处。
- **需要半个代码库的测试。** 测试一个小模块会拉进一长串回绕到自身的导入，所以模拟其中的一个是不够的。
- **必须一起发布的包。** 在一个单体仓库中，发布 `billing` 需要一个新版本的 `customers`，而它又需要一个新的 `billing`。两者都无法先行一步。
- **构建顺序上的取巧。** 必须运行两次的项目引用或构建步骤，或者为了打破一个编译器拒绝接受的环而创建的一个 `types-only` 文件。
- **“懒加载导入就行了”的修复。** 仅仅为了躲开一个环而在函数体内添加的 `require()` 或者一个动态的 `import()`。

## 成因

- **领域中的双向关系。** 顾客有订单，而订单有顾客。把两个方向都建模为模块导入，会立即产生一个环。
- **以直接的方式连接的回调。** 一个低层模块需要通知一个高层模块，于是它导入了那个模块，而高层模块已经导入了这个低层模块。
- **不断增长的工具模块。** 一个 `utils` 或 `common` 模块开始依赖于领域模块，因为某个辅助函数需要一个类型，而每一个领域模块都已经依赖于 `utils`。
- **桶文件。** 重新导出一切的 `index.ts` 文件让人很容易在 `orders` 自己的依赖内部导入 `../orders` 而没有察觉。
- **渐进的侵蚀。** 在一个大型系统中，一位开发者添加了一个方便的导入，却没有看到在五个模块之外存在着反向的路径。Lakos 观察到，这种偶然的循环物理依赖是大型 C++ 系统的一个核心问题。
- **错位的职责。** 一个函数位于模块 A 中，但主要是关于 B 的数据的，于是 B 的调用方导入了 A，而 A 又导入了 B。这是模块规模上的[依恋情结](../依恋情结/)。

## 后果

- **环才是单元。** 环中的每一个模块都必须与其他模块一起被理解、编译和测试。Martin 描述了这种效应：环构成了一个单一的大组件，而对任何一个成员的修改都可能影响到所有成员。
- **初始化顺序的缺陷。** ECMAScript 模块会在依赖者之前对依赖进行求值。在一个环中，这不可能对每个模块都成立，所以总有一个模块先运行，并看到另一个模块尚未初始化的导出。它是否会失败，取决于应用程序首先导入的是哪一个模块。
- **复用是不可能的。** 如果 `pricing` 依赖于 `orders`，而 `orders` 又依赖于 `pricing`，你就无法把 `pricing` 提取为一个库。
- **缓慢而脆弱的构建。** 当对一个模块的修改会使它所在环中的每一个模块都失效时，增量编译器和构建缓存就会失去效力。
- **某些运行时中的内存泄漏。** 在对象层面上，引用环会挫败纯粹的[引用计数](https://en.wikipedia.org/wiki/Reference_counting)垃圾回收器。JavaScript 引擎使用追踪式回收器，能够处理这种情况，但以双向方式连接对象的缓存和事件监听器仍然会让彼此保持存活。
- **侵蚀会加速。** 一旦一个环存在了，在它内部再添加一条边就不需要任何代价，所以环会不断增长，直到系统的大部分都成为一团乱麻，这是一条通往[大泥球](../大泥球/)的道路。

## 示例

一个开票服务有两个模块。`customers.ts` 需要一位顾客的未结余额，它根据未结清的发票来计算这个余额。`invoices.ts` 需要顾客的付款条件来计算到期日，并为现场销售定义了一张默认的发票。

```typescript
// customers.ts
import { Invoice, openInvoicesFor } from "./invoices.js";

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  outstandingCents(all: readonly Invoice[]): number {
    return openInvoicesFor(this.id, all).reduce((sum, inv) => sum + inv.amountCents, 0);
  }

  canBuy(amountCents: number, all: readonly Invoice[]): boolean {
    return this.outstandingCents(all) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts
import { Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export function openInvoicesFor(customerId: string, all: readonly Invoice[]): Invoice[] {
  return all.filter((inv) => inv.customer.id === customerId && !inv.paid);
}

// Evaluated at module load.
export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts
import { Customer } from "./customers.js"; // customers.ts imports invoices.ts, which evaluates first
// ReferenceError: Cannot access 'WALK_IN' before initialization
```

求值的顺序决定了一切。如果应用程序首先导入 `invoices.ts`，`invoices.ts` 会等待 `customers.ts` 完成，`WALK_IN` 存在，一切都好。如果它首先导入 `customers.ts`，加载器会在 `customers.ts` 运行之前启动 `invoices.ts`，此时 `WALK_IN` 仍然处于它的暂时性死区之中，于是应用程序在启动时崩溃。在 `main.ts` 中对导入顺序作一次看似无害的修改，或者一个直接导入 `customers.ts` 的新测试，都会在两种情况之间来回切换。打包工具和 CommonJS 也会表现出同一类缺陷，有时是以一个悄无声息的 `undefined` 而不是一个错误的形式。除了崩溃之外，设计上的问题依然存在：不加载发票，你就无法测试信用检查；不加载顾客，你就无法测试发票的到期日。

## 重构后的方案

通过决定依赖应当指向哪个方向、并反转或移除那些指向另一个方向的边，来打破每一个环。有三种标准的做法：

1. **用一个接口反转一条边。** 应当更稳定的那个模块声明它所需要的接口；另一个模块实现它。这就是[依赖倒置原则](../依赖倒置原则/)，而接口的放置方式就是[分离接口](../分离接口/)。
2. **提取共享的部分。** 如果两个模块都需要同一个概念，就把它移到一个两者都依赖的第三个模块中。
3. **用事件取代一条回调的边。** 如果较低层的模块只需要通知较高层的模块，就发布一个事件，让较高层的模块订阅它，就像在[观察者模式](../观察者模式/)中那样。

在这里，`customers` 是更稳定的概念。它不应当知道发票是什么；它只需要知道“这位顾客欠了多少钱？”。

```typescript
// customers.ts: depends on nothing in this service.
export interface BalanceSource {
  outstandingCents(customerId: string): number;
}

export class Customer {
  constructor(readonly id: string, readonly name: string, readonly paymentTermsDays: number, readonly creditLimitCents: number) {}

  canBuy(amountCents: number, balances: BalanceSource): boolean {
    return balances.outstandingCents(this.id) + amountCents <= this.creditLimitCents;
  }
}

export const WALK_IN = new Customer("walk-in", "Walk-in customer", 0, 0);
```

```typescript
// invoices.ts: depends on customers, never the reverse.
import { type BalanceSource, Customer, WALK_IN } from "./customers.js";

export class Invoice {
  constructor(readonly id: string, readonly customer: Customer, readonly amountCents: number, readonly issuedOn: Date, public paid = false) {}

  get dueOn(): Date {
    const due = new Date(this.issuedOn);
    due.setUTCDate(due.getUTCDate() + this.customer.paymentTermsDays);
    return due;
  }
}

export class InvoiceLedger implements BalanceSource {
  constructor(private readonly invoices: readonly Invoice[]) {}
  outstandingCents(customerId: string): number {
    return this.invoices
      .filter((inv) => inv.customer.id === customerId && !inv.paid)
      .reduce((sum, inv) => sum + inv.amountCents, 0);
  }
}

export const CASH_SALE_TEMPLATE = new Invoice("template", WALK_IN, 0, new Date(0), true);
```

```typescript
// main.ts: the composition root wires the two together.
import { Customer } from "./customers.js";
import { Invoice, InvoiceLedger } from "./invoices.js";

const acme = new Customer("c-17", "Acme Bakery", 30, 500_000);
const ledger = new InvoiceLedger([
  new Invoice("inv-1", acme, 320_000, new Date("2026-11-02")),
  new Invoice("inv-2", acme, 90_000, new Date("2026-11-20"), true),
]);
console.log(acme.canBuy(150_000, ledger)); // true: 320,000 + 150,000 <= 500,000
console.log(acme.canBuy(200_000, ledger)); // false
```

现在依赖图是从 `main` 到 `invoices` 再到 `customers`，没有回头的路径。导入顺序不再重要。`Customer` 可以用一行假的 `BalanceSource` 进行测试。如果将来某个报表模块需要顾客的余额，它依赖的是 `BalanceSource`，而不是发票。

用工具让它保持这样。把 `import/no-cycle` 添加到 ESLint 中，或者在 CI（持续集成）中运行 `madge --circular src` 或 dependency-cruiser，使一个新的环会让构建失败。在一个单体仓库中，声明包之间允许的依赖方向（好几种单体仓库工具都支持模块边界规则），使依赖图保持分层。对于一个已经有许多环的现有代码库，把当前的环记录为一条基线，只对新的环报错，并在你触及旧的环时移除它们。查找环是一个图论问题：环就是模块图的[强连通分量](https://en.wikipedia.org/wiki/Strongly_connected_component)，Tarjan 算法能在线性时间内找到它们。

## 何时使用

在少数几个狭窄的地方，环是可以接受的：

- **在一个单一的内聚模块内部。** 位于同一个文件或小包中、对一种双向领域关系进行建模的类（一个树节点及其子节点，一个订单及其明细行），可以相互引用。无环依赖原则关乎的是模块和包之间的依赖图，而不是每一个类。
- **相互递归的函数。** 解析器和解释器常常有 `parseExpression` 调用 `parseTerm`、而后者又调用 `parseExpression` 的情况。把它们放在一个模块中。
- **仅类型的导入。** `import type` 的边在编译时会被擦除，不会导致初始化缺陷。它们仍然在概念上耦合了模块，所以把它们当作一个较小的问题，而不是一张免费通行证。
- **生成的代码**，例如根据一个带有双向关系的模式生成的 ORM（对象关系映射）实体，只要没有任何手写的代码参与到环中。

## 何时不使用

- **在包、库或可部署单元之间。** 这里的环会阻碍独立的版本管理和发布，这违背了把它们分开的初衷。
- **跨越架构层次。** 如果领域层从 Web 层导入东西，[分层架构](../分层架构/)就已经悄然崩塌了。
- **当环中的任何一个模块在加载时运行代码时。** 顶层的常量、注册和装饰器让初始化顺序变得重要，而环让它变得不可预测。
- **当环经过一个共享的 `utils` 或 `common` 模块时。** 这些模块应当是叶子，不依赖于你领域中的任何东西。
- **当不同的团队拥有环中的不同成员时。** 那么每一次修改都需要跨团队的协调，而这正是模块化本应消除的成本。

## 相关模式

- [无环依赖原则](../无环依赖原则/)：这个反模式所违反的原则；组件的依赖图中必须没有环。
- [依赖倒置原则](../依赖倒置原则/)：反转一个环中的一条边的主要技术。
- [分离接口](../分离接口/)：把一个接口放在客户端的模块中，而把实现放在别处，这就是在物理上安排反转的方式。
- [观察者模式](../观察者模式/)：用一个订阅取代一个回调依赖，移除了反向的边。
- [稳定依赖原则](../稳定依赖原则/)：告诉你剩下的那条边应当指向哪个方向，即指向更稳定的模块。
- [分层架构](../分层架构/)：一种禁止向上依赖的结构，因此从构造上禁止了大多数的环。
- [大泥球](../大泥球/)：不受控制的环所导向的地方，随着系统越来越多的部分坍缩成一团乱麻。
- [依赖地狱](../依赖地狱/)：一个不同的依赖问题，关乎的是外部包的不兼容版本，而不是环。

## 参考文献与延伸阅读

- John Lakos，*Large-Scale C++ Software Design*，Addison-Wesley，1996 年。层级化以及循环物理依赖的成本。<https://www.informit.com/store/large-scale-c-plus-plus-software-design-9780201633627>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。无环依赖原则以及打破环的技术。
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。组件原则，包括无环依赖。
- Hayden Melton 和 Ewan Tempero，“An empirical study of cycles among classes in Java”，载于 *Empirical Software Engineering* 12(4)，2007 年。发现环在真实的 Java 代码库中普遍存在。<https://doi.org/10.1007/s10664-006-9033-1>
- Robert Tarjan，“Depth-First Search and Linear Graph Algorithms”，载于 *SIAM Journal on Computing*，1972 年。查找强连通分量的经典算法。
- Node.js 文档，“Modules: CommonJS modules”，包括关于环的章节。<https://nodejs.org/api/modules.html>
- eslint-plugin-import，“import/no-cycle”规则文档。<https://github.com/import-js/eslint-plugin-import/blob/main/docs/rules/no-cycle.md>
- Madge，一个用于可视化模块图并查找循环依赖的工具。<https://github.com/pahen/madge>
- Wikipedia，“Circular dependency”。<https://en.wikipedia.org/wiki/Circular_dependency>
- Wikipedia，“Acyclic dependencies principle”。<https://en.wikipedia.org/wiki/Acyclic_dependencies_principle>
