---
title: 代数数据类型
slug: 代数数据类型
category: functional
kind: pattern
summary: 通过组合字段（“和”，即积）和备选项（“或”，即和）来构建数据类型，使每一个值都恰好是一种已知的情况，而编译器可以检查每一种情况是否都得到了处理。
aliases:
  - ADT
  - 和类型与积类型
  - 带标签的联合
  - 可辨识联合
  - Sum and product types
  - Tagged union
  - Discriminated union
tags:
  - type-design
  - domain-modeling
  - pattern-matching
  - functional-programming
related:
  - 让非法状态无法表示
  - 选项类型
  - 结果类型
  - 访问者模式
  - 有限状态机
  - 折叠
  - 透镜
  - 状态模式
---
# 代数数据类型

## 概要

一个[代数数据类型](https://en.wikipedia.org/wiki/Algebraic_data_type)（ADT）是由两种运算构建而成的类型：积（product），它把好几个值组合在一起（一个带有这个字段*和*那个字段的记录），以及和（sum），它提供在备选项之间的一个选择（这种情况*或*那种情况）。与[模式匹配](https://en.wikipedia.org/wiki/Pattern_matching)配对时，和类型让编译器可以证明你的代码处理了每一种情况。在 TypeScript 中，日常的形式是可辨识联合。

## 别名

ADT（不要与*抽象*数据类型混淆，后者关乎的是隐藏表示）。和类型这一半也被称为[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)、变体（variant）、可辨识联合（discriminated union）、选择类型（choice type）或密封层次结构（sealed hierarchy）。

## 意图

把数据建模为它可以采用的确切形态的集合，每一种形态只携带对它有意义的字段，使不可能的组合无法被构造出来，而每一个使用者都被迫考虑每一种形态。

## 问题

一个物流服务跟踪货件。第一个版本为所有东西使用一个带有可选字段的接口：

```text
status: "pending" | "dispatched" | "delivered" | "returned"
carrier?: string; trackingNumber?: string; dispatchedAt?: Date
deliveredAt?: Date; signedBy?: string; returnReason?: string
```

不到一年，数据中就出现了被标记为“已送达”却没有送达日期的货件、带有跟踪号的“待处理”货件，以及没有原因的“已退回”货件。每一个读取货件的函数都以一个防御性的代码块开头：如果状态是已送达并且 `deliveredAt` 已定义，等等。有些函数忘记了。客户通知邮件连续一周打印出“送达于 undefined”。

当团队为丢失的包裹添加了一个“异常”状态时，他们用 grep 搜索 `status ===`，并更新了他们找到的地方。他们漏掉了计费作业，它悄无声息地对丢失的包裹收取了送达费，因为它的 `if/else` 链条把每一个未知的状态都当作已送达。

类型说的是每一个字段在每一个状态中都可能存在。真实的领域说的完全不是这样：跟踪号恰好在承运商拿到包裹时才存在。类型与领域意见不一，而编译器站在了类型那一边。

## 背景与制约因素

- **领域有着各种情况。** 支付方式、货件状态、API 响应和解析结果天然地是“这些中的一个”。
- **每一种情况都有它自己的数据。** 一次卡支付有一个卡号后四位；一次银行转账有一个账户参考号。把两者硬塞进一个记录中，会让大多数字段变成可选的。
- **可选字段会让无效状态成倍增加。** 六个可选字段允许 64 种组合；领域可能只允许四种。
- **新的情况会到来。** 你希望由编译器、而不是由一次 grep，来找到每一个必须改变的地方。
- **有些操作的添加比情况的添加更频繁。** ADT 让新的操作变得廉价，而让新的情况变得昂贵，这与类层次结构相反。这就是[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)。
- **序列化很重要。** 数据会跨越进程边界，而一个标签字段可以在 JSON 中幸存下来，类的身份则不能。

## 解决方案

把数据描述为积的和。每一个备选项都是一个记录类型，它携带一个字面量标签（通常是 `kind` 或 `type`）以及恰好对那种情况有效的字段。备选项的联合就是这个类型。使用者对标签进行 switch；类型检查器在每一个分支之内把值收窄为相匹配的备选项，所以它的字段无需可选检查就可以使用。末尾的一个穷尽性检查（把剩余的值赋给 `never`）会把一个被遗忘的情况变成一个编译错误。

ADT 可以是递归的：一种情况可以包含这个类型本身的值，这就是你对树、表达式和规则集进行建模的方式。递归的 ADT 通过结构递归来消费，其推广形式是一个[折叠](../折叠/)。

参与者有：

- **积类型**：把字段组合在一起的记录或元组。
- **和类型**：备选项的联合，每一个都带有标签。
- **构造函数**：构建每一种情况的小函数，通常会校验输入（参见[智能构造器](../智能构造器/)）。
- **模式匹配**：对标签进行的一次 `switch`，在每一个分支中进行收窄。
- **穷尽性检查**：一次 `never` 赋值，或者一个编译器特性，当一种情况未被处理时它会失败。

这个名字来自计数。一个有 2 个值的类型与一个有 3 个值的类型的积有 2 x 3 = 6 个值；它们的和有 2 + 3 = 5 个值。以这种方式思考可以告诉你你的类型允许多少种状态，以及这是否与领域相符。

## 结构

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        kind = "pending"
        warehouse: string
    }
    class Dispatched {
        kind = "dispatched"
        carrier: string
        trackingNumber: string
        dispatchedAt: Date
    }
    class Delivered {
        kind = "delivered"
        trackingNumber: string
        deliveredAt: Date
        signedBy: string or null
    }
    class Lost {
        kind = "lost"
        trackingNumber: string
        reportedAt: Date
    }
    Shipment <|-- Pending
    Shipment <|-- Dispatched
    Shipment <|-- Delivered
    Shipment <|-- Lost
```

`Shipment` 是四个积的和。没有任何一种情况携带不属于它的字段，所以“带有跟踪号的待处理”是无法表达的。一个作用于 `Shipment` 的函数对 `kind` 进行匹配，并在每一个分支之内只看到那种情况的字段。

## 示例

作为一个可辨识联合的货件模型，带有构造函数和状态转换：

```typescript
type Shipment =
  | { readonly kind: "pending"; readonly orderId: string; readonly warehouse: string }
  | { readonly kind: "dispatched"; readonly orderId: string; readonly carrier: string; readonly trackingNumber: string; readonly dispatchedAt: Date }
  | { readonly kind: "delivered"; readonly orderId: string; readonly trackingNumber: string; readonly deliveredAt: Date; readonly signedBy: string | null }
  | { readonly kind: "lost"; readonly orderId: string; readonly trackingNumber: string; readonly reportedAt: Date };

type Dispatched = Extract<Shipment, { kind: "dispatched" }>;

const pending = (orderId: string, warehouse: string): Shipment => ({ kind: "pending", orderId, warehouse });

// Transitions accept only the case they apply to.
function dispatch(s: Extract<Shipment, { kind: "pending" }>, carrier: string, trackingNumber: string, at: Date): Dispatched {
  return { kind: "dispatched", orderId: s.orderId, carrier, trackingNumber, dispatchedAt: at };
}

function deliver(s: Dispatched, at: Date, signedBy: string | null): Shipment {
  return { kind: "delivered", orderId: s.orderId, trackingNumber: s.trackingNumber, deliveredAt: at, signedBy };
}

function assertNever(x: never): never {
  throw new Error(`Unhandled case: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.kind) {
    case "pending":
      return `Your order ${s.orderId} is being prepared at our ${s.warehouse} warehouse.`;
    case "dispatched":
      return `Shipped with ${s.carrier}. Track it with ${s.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}${s.signedBy ? `, signed by ${s.signedBy}` : ""}.`;
    case "lost":
      return `We are sorry: parcel ${s.trackingNumber} is lost. A replacement is on its way.`;
    default:
      return assertNever(s);
  }
}

function deliveryFeeCents(s: Shipment): number {
  switch (s.kind) {
    case "delivered":
      return 599;
    case "pending":
    case "dispatched":
    case "lost":
      return 0;
    default:
      return assertNever(s);
  }
}
```

添加第五种情况，比如 `{ kind: "returned"; reason: string }`，会让 `customerMessage` 和 `deliveryFeeCents` 都无法通过编译，直到你决定它们各自应当做什么。这正是计费作业中的那个缺陷。

一个递归的 ADT 对促销规则进行建模，其中规则可以组合其他规则。一个单一的递归函数对这棵树进行解释：

```typescript
interface Cart { readonly subtotalCents: number; readonly itemCount: number; readonly couponCodes: readonly string[] }

type Promotion =
  | { readonly kind: "percentOff"; readonly percent: number }
  | { readonly kind: "fixedOff"; readonly cents: number }
  | { readonly kind: "ifMinItems"; readonly minItems: number; readonly then: Promotion }
  | { readonly kind: "ifCoupon"; readonly code: string; readonly then: Promotion }
  | { readonly kind: "best"; readonly options: readonly Promotion[] };

function discountCents(p: Promotion, cart: Cart): number {
  switch (p.kind) {
    case "percentOff":
      return Math.round((cart.subtotalCents * p.percent) / 100);
    case "fixedOff":
      return Math.min(p.cents, cart.subtotalCents);
    case "ifMinItems":
      return cart.itemCount >= p.minItems ? discountCents(p.then, cart) : 0;
    case "ifCoupon":
      return cart.couponCodes.includes(p.code) ? discountCents(p.then, cart) : 0;
    case "best":
      return Math.max(0, ...p.options.map((o) => discountCents(o, cart)));
    default:
      return assertNever(p);
  }
}

const springSale: Promotion = {
  kind: "best",
  options: [
    { kind: "ifMinItems", minItems: 3, then: { kind: "percentOff", percent: 15 } },
    { kind: "ifCoupon", code: "SPRING10", then: { kind: "fixedOff", cents: 1000 } },
  ],
};

console.log(discountCents(springSale, { subtotalCents: 8000, itemCount: 3, couponCodes: ["SPRING10"] })); // 1200
```

因为 `Promotion` 是带有一个标签的普通数据，市场团队的规则编辑器可以把它存储为 JSON，而边界处的一个模式校验器可以把它解析回这个联合。

## 何时使用

- 一个值是一组固定的备选项之一，每一个都带有它自己的数据：支付方式、工作流状态、API 响应、解析结果、命令和事件。
- 你不断地发现“当状态为 X 时是必需的”可选字段。那是一个试图出来的和类型。
- 你希望在添加一种新的情况时，由编译器找到每一个使用者。
- 你需要能够干净地序列化的数据，例如消息或事件，其中一个标签字段可以在传输中幸存下来。
- 你正在对树进行建模：表达式语言、规则引擎、文档结构、抽象语法树。
- 你想要在一个领域模型中[让非法状态无法表示](../让非法状态无法表示/)。

## 何时不使用

- 变体的集合是开放的，而插件或其他团队会添加新的变体。使用一个带有多态方法的接口，使新的变体不需要编辑一个中心化的联合。
- 每一种情况都共享几乎所有的字段，只在一个没有任何代码根据它进行分支的标志上有所不同。一个单一的记录更简单。
- 每一个变体都携带着大量属于它的数据的行为。一个类层次结构，或者[状态模式](../状态模式/)，可能会更好地组织那些行为。
- 你的语言无法检查穷尽性，而团队也不会采用 `never` 惯用法。你保留了形态上的好处，却失去了主要的安全网。
- 联合非常庞大（几十种情况），而大多数使用者只关心其中两种。考虑拆分它，或者把情况分组为一个嵌套的和类型。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 字段的无效组合无法被构造出来。 | 添加一种情况意味着要编辑每一个使用者（这是有意为之的，但仍然是工作量）。 |
| 穷尽性检查把遗漏的情况变成编译错误。 | 行为分散在各个函数之中，而不是按变体组织在一起。 |
| 收窄消除了每一个分支之内的可选字段检查。 | 联合不支持第三方在不编辑源代码的情况下进行扩展。 |
| 带有标签的普通数据可以干净地进行序列化和版本管理。 | 在没有原生支持的语言中，标签和构造函数会增加一些样板代码。 |
| 新的操作很廉价：再编写一个函数即可。 | 深度递归的类型需要注意栈深度和性能。 |

核心矛盾是表达式问题。ADT 让添加操作变得廉价，而让添加情况变得昂贵；带有虚方法的类层次结构让添加情况变得廉价，而让添加操作变得昂贵。根据你的领域沿着哪一个轴增长来做出选择。货件状态很少变化，而经常增加新的报表，所以一个联合很合适。一个支付提供商插件系统经常增加新的提供商，所以一个接口很合适。

## 实现要点

- **在整个代码库中挑选一个标签名**（`kind` 或 `type`），并让它成为一个字符串字面量，使它可以在 JSON 和日志中幸存下来。
- **穷尽性。** 在一个 `default` 分支中使用 `assertNever`，或者启用一条诸如 typescript-eslint 的 `switch-exhaustiveness-check` 之类的 lint 规则。如果没有其中之一，TypeScript 只会间接地、以一个缺失的返回值的形式报告一个被遗忘的情况，并且只有当函数声明了一个排除 `undefined` 的返回类型时才会这样做。
- **收窄状态转换。** 对只适用于一种情况的函数使用 `Extract<Union, { kind: "x" }>`，就像 `dispatch` 和 `deliver` 所做的那样。然后类型系统就会强制执行状态机。
- **在边缘处进行校验。** 来自网络的 JSON 在你解析它之前并不是一个 `Shipment`。使用一个模式库，或者一个返回一个[结果类型](../结果类型/)的手工编写的解析器。
- **其他语言。** Rust 的 `enum`、带有关联值的 Swift `enum`、Kotlin 的 `sealed` 类、Java 的带有记录和 `switch` 中的模式匹配的密封接口、F# 的可辨识联合以及 OCaml 和 Haskell 的变体，都用原生的穷尽性检查表达了同样的思想。
- **避免布尔汤。** 两个永远不会同时为真的布尔值，就是一个伪装起来的有三种情况的和类型。

## 已知应用

- HOPE 语言（Burstall、MacQueen 和 Sannella，大约 1980 年）引入了带有模式匹配的代数数据类型；Standard ML、Miranda 和 Haskell 把它们发扬光大。
- Rust 的 `Option` 和 `Result` 是标准库中的和类型，而 `match` 会检查穷尽性。
- TypeScript 的可辨识联合在手册的收窄一章中有所记录，并被广泛地用于 Redux 动作。
- Java 添加了密封类（JEP 409）和针对 `switch` 的模式匹配（JEP 441），给了这门语言穷尽的和类型。
- 在 OCaml、Haskell、Rust 以及许多其他实现语言中，编译器把抽象语法树表示为递归的 ADT。

## 相关模式

- [让非法状态无法表示](../让非法状态无法表示/)：设计原则；ADT 是应用它的主要工具。
- [选项类型](../选项类型/)和[结果类型](../结果类型/)：两个最常见的 ADT，针对缺失和失败进行了标准化。
- [访问者模式](../访问者模式/)：在一个封闭的情况集合之上进行模式匹配的面向对象编码；在支持它的语言中，一个带有 `switch` 的 ADT 通常更简单。
- [有限状态机](../有限状态机/)：一个由状态组成的 ADT 加上带类型的状态转换函数，就是一个紧凑的、经过检查的状态机。
- [状态模式](../状态模式/)：面向对象的替代方案，它把行为与每一个状态捆绑在一起，而不是对它进行匹配。
- [折叠](../折叠/)：消费一个递归 ADT 的通用方式，每种情况一个处理器。
- [透镜](../透镜/)：透镜聚焦于积类型的字段，而棱镜聚焦于和类型的情况。
- [智能构造器](../智能构造器/)：控制每一种情况如何被构建，使它的不变量得以成立。

## 参考文献与延伸阅读

- Wikipedia，“Algebraic data type”。<https://en.wikipedia.org/wiki/Algebraic_data_type>
- R. M. Burstall、D. B. MacQueen 和 D. T. Sannella，“HOPE: An Experimental Applicative Language”，*Proceedings of the 1980 LISP Conference*，ACM，1980 年。
- Benjamin C. Pierce，*Types and Programming Languages*，MIT Press，2002 年。关于变体和递归类型的章节。
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。领域模型中的选择类型。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky、Anil Madhavapeddy 和 Jason Hickey，*Real World OCaml*，“Variants”一章。<https://dev.realworldocaml.org/variants.html>
- TypeScript 手册，“Narrowing”，关于可辨识联合的一节。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- The Rust Programming Language，第 6 章“Enums and Pattern Matching”。<https://doc.rust-lang.org/book/ch06-00-enums.html>
- OpenJDK，“JEP 409: Sealed Classes”。<https://openjdk.org/jeps/409>
- Wikipedia，“Expression problem”。<https://en.wikipedia.org/wiki/Expression_problem>
