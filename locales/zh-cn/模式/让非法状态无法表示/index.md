---
title: 让非法状态无法表示
slug: 让非法状态无法表示
category: functional
kind: pattern
summary: 塑造你的类型，使在领域中无效的数据组合根本无法被构造出来，并被编译器拒绝。
aliases:
  - 让不可能的状态成为不可能
  - Make Impossible States Impossible
tags:
  - type-driven-design
  - domain-modeling
  - algebraic-data-types
  - correctness
related:
  - 代数数据类型
  - 解析-而非验证
  - 类型状态
  - 智能构造器
  - 品牌类型
  - 选项类型
  - 基本类型偏执
  - 值对象
---
# 让非法状态无法表示

## 概要

设计数据类型，使类型所允许的每一个值都是领域的一个有效状态。不是使用一个带有许多可选字段和一个状态字符串的记录，再加上注释中关于哪些字段与哪个状态相配的规则，而是使用一个[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)，它的变体恰好携带那些放在一起有意义的字段。本来会是运行时检查或者无声的数据损坏的缺陷，变成了编译错误。

## 别名

让不可能的状态成为不可能（make impossible states impossible），这是 Richard Feldman 2016 年在 elm-conf 上关于 Elm 中同一个思想的演讲标题。

## 意图

把领域不变量从分散的运行时检查和开发人员的记忆中转移到类型的结构之中，使无效的组合无法被构建出来，而处理一个值的代码被迫应对每一种有效的情况。

## 问题

一个订单履约服务像这样对一个货件进行建模：

```typescript
interface Shipment {
  orderId: string;
  status: string;           // "pending" | "shipped" | "delivered" | "canceled", hopefully
  carrier?: string;         // set when shipped
  trackingNumber?: string;  // set when shipped
  shippedAt?: Date;
  deliveredAt?: Date;       // set when delivered
  cancelReason?: string;    // set when canceled
}
```

这个类型允许可选字段存在与否的 32 种组合（五个字段，每一个要么存在要么不存在），再乘以 `status` 的任何字符串。领域只允许四种。其他每一种组合都是一个等待着作者的缺陷：一个没有跟踪号的“已送达”货件、一个带有 `deliveredAt` 的“已取消”货件、一个没有任何 `switch` 能匹配的、像 `"cancelled"` 这样的拼写错误。每一个使用者都编写防御性的代码（`shipment.trackingNumber ?? "unknown"`），而每一个防御性的分支都是一个缺陷被隐藏而不是被修复的地方。

Yaron Minsky 描述了 Jane Street 在 OCaml 中遇到的同一个问题：一个连接记录带有“何时连接”、“何时断开”和“最后一次 ping”的可选字段，而类型允许诸如一个断开的连接却有一个正在进行中的 ping 之类的荒谬情况。

## 背景与制约因素

- **不变量总是存在于某个地方。** 如果不在类型中，它们就存在于校验代码、注释和部落知识之中，而所有这些都会偏离。
- **使用者比生产者多。** 一个地方创建一个货件；几十个地方读取它。每一个读取者都要为类型所允许的每一个非法状态付出代价。
- **编译器是一个免费的、不知疲倦的审查者。** 它在每一次构建时都检查每一个调用点，而测试做不到这一点。
- **存储格式和传输格式是扁平的。** 数据库和 JSON 偏爱带有可空列的宽记录，所以精确的类型需要在边缘处进行转换。
- **有些不变量对类型系统来说过于丰富。** “送达日期晚于发货日期”在大多数语言的类型中都很难表达。
- **精确是有繁文缛节的代价的。** 更多的类型和更多的模式匹配，对于简单的数据来说可能会让人感觉很沉重。

## 解决方案

用[代数数据类型](../代数数据类型/)对领域进行建模：对总是在一起的数据使用积（“和”），对备选项使用和（“或”）。然后移除领域所禁止的每一个可以表示的状态。实用的做法有：

- **用一个可辨识联合取代一个状态字符串加上可选字段。** 每一个变体只持有在那个状态中有效的字段，而它们是必需的，而不是可选的。
- **用一个枚举取代成对的布尔值。** `isLoading` 和 `hasError` 允许“正在加载并且有一个错误”；一个 `status: "idle" | "loading" | "failed" | "loaded"` 则不允许。
- **从结构上编码“至少一个”。** “一个客户需要一个电子邮件或一个邮寄地址，或者两者都有”变成了一个有三种情况的联合，而不是两个可选字段。
- **编码非空性。** `readonly [T, ...T[]]` 不可能为空。
- **包装受约束的基本类型。** 一个必须是正整数的数量，变成一个只由一个[智能构造器](../智能构造器/)产生的[品牌类型](../品牌类型/)。
- **进行穷尽的匹配。** 当添加了一个新的变体、而一个 `switch` 没有处理它时，让编译器发出抱怨。

参与者是领域类型本身、根据原始输入产生它们的构造函数（或解析函数），以及对它们进行模式匹配的使用者。

这个模式关乎的是*静止状态下数据的形态*。它的兄弟模式涵盖了其他的角度：[解析-而非验证](../解析-而非验证/)关乎的是原始输入变成这些精确类型的那个边界，而[类型状态](../类型状态/)关乎的是限制在哪个状态下可以调用哪些*操作*。

## 结构

```mermaid
classDiagram
    class Shipment {
        <<union>>
    }
    class Pending {
        status = pending
        orderId
    }
    class Shipped {
        status = shipped
        orderId
        carrier
        trackingNumber
        shippedAt
    }
    class Delivered {
        status = delivered
        orderId
        carrier
        trackingNumber
        shippedAt
        deliveredAt
    }
    class Canceled {
        status = canceled
        orderId
        reason
    }
    Shipment <|-- Pending
    Shipment <|-- Shipped
    Shipment <|-- Delivered
    Shipment <|-- Canceled
```

一个 `Shipment` 恰好是四个变体之一，通过字面量 `status` 字段来区分。一个 `Delivered` 货件总是有一个跟踪号和一个送达日期；一个 `Canceled` 货件则两者都永远没有。当你检查 `status` 时，TypeScript 会收窄类型，所以在每一个分支之内，只有那个变体的字段是可用的。

## 示例

首先是货件，被重写为一个可辨识联合，带有只能产生合法状态的状态转换。

```typescript
type OrderId = string & { readonly __brand: "OrderId" };

interface Tracking {
  readonly carrier: "UPS" | "FedEx" | "DHL" | "USPS";
  readonly trackingNumber: string;
  readonly shippedAt: Date;
}

type Shipment =
  | { readonly status: "pending"; readonly orderId: OrderId }
  | { readonly status: "shipped"; readonly orderId: OrderId; readonly tracking: Tracking }
  | { readonly status: "delivered"; readonly orderId: OrderId; readonly tracking: Tracking; readonly deliveredAt: Date }
  | { readonly status: "canceled"; readonly orderId: OrderId; readonly reason: string };

type Pending = Extract<Shipment, { status: "pending" }>;
type Shipped = Extract<Shipment, { status: "shipped" }>;

function ship(s: Pending, tracking: Tracking): Shipped {
  return { status: "shipped", orderId: s.orderId, tracking };
}

function deliver(s: Shipped, deliveredAt: Date): Shipment {
  return { status: "delivered", orderId: s.orderId, tracking: s.tracking, deliveredAt };
}

function cancel(s: Pending, reason: string): Shipment {
  return { status: "canceled", orderId: s.orderId, reason };
}

function assertNever(x: never): never {
  throw new Error(`unhandled variant: ${JSON.stringify(x)}`);
}

function customerMessage(s: Shipment): string {
  switch (s.status) {
    case "pending":
      return "We are preparing your order.";
    case "shipped":
      return `On its way with ${s.tracking.carrier}, tracking ${s.tracking.trackingNumber}.`;
    case "delivered":
      return `Delivered on ${s.deliveredAt.toDateString()}.`;
    case "canceled":
      return `Canceled: ${s.reason}.`;
    default:
      return assertNever(s); // adding a "returned" variant makes this line a compile error
  }
}
```

注意现在有什么是不可能的。你无法在没有跟踪信息和日期的情况下写出 `{ status: "delivered", orderId }`；编译器会拒绝它。你无法在一个待处理的货件上调用 `deliver`，因为它接受的是 `Shipped`。而且没有任何代码需要 `trackingNumber ?? "unknown"`。

接下来是 Scott Wlaschin 的 *Designing with types* 系列中的经典联系信息案例：一个客户必须可以通过电子邮件、邮寄或者两者联系到。

```typescript
interface EmailContact { readonly email: string; readonly verified: boolean }
interface PostalContact { readonly street: string; readonly city: string; readonly postalCode: string; readonly country: string }

// Before: { email?: EmailContact; postal?: PostalContact } allows neither.
type ContactInfo =
  | { readonly kind: "emailOnly"; readonly email: EmailContact }
  | { readonly kind: "postalOnly"; readonly postal: PostalContact }
  | { readonly kind: "both"; readonly email: EmailContact; readonly postal: PostalContact };

function sendOrderConfirmation(contact: ContactInfo, orderSummary: string): string[] {
  switch (contact.kind) {
    case "emailOnly":
      return [`email ${contact.email.email}: ${orderSummary}`];
    case "postalOnly":
      return [`print letter to ${contact.postal.city}`];
    case "both":
      return contact.email.verified
        ? [`email ${contact.email.email}: ${orderSummary}`]
        : [`print letter to ${contact.postal.city}`];
  }
}

// Usage
const shipment: Shipment = ship({ status: "pending", orderId: "ord_1001" as OrderId }, {
  carrier: "UPS",
  trackingNumber: "1Z999AA10123456784",
  shippedAt: new Date("2026-05-02T14:30:00Z"),
});
console.log(customerMessage(shipment));
console.log(sendOrderConfirmation({ kind: "postalOnly", postal: { street: "1 Main St", city: "Springfield", postalCode: "62701", country: "US" } }, "Order ord_1001"));
```

用法中的 `orderId` 类型转换代替的是一个智能构造器，来自外部世界的原始字符串会在那里被检查一次并打上品牌。

## 何时使用

- 一个记录有一个状态或类型字段，加上一些其是否存在取决于它的可选字段。
- 你看到两个或更多不可能同时为真的布尔值（`isDraft`、`isPublished`、`isArchived`）。
- 使用者充满了防御性检查、非空断言（`!`）或者“这永远不应该发生”的错误。
- 领域中有着确实带有不同数据的状态，例如支付（已授权、已扣款、已退款）、货件以及 UI 代码中的远程数据（未请求、正在加载、已失败、已加载）。
- 你正在添加一个新的状态，并希望编译器列出每一个必须处理它的地方。
- 数据是领域的核心，并且被许多地方读取，所以它的精确性会带来广泛的回报。

## 何时不使用

- 数据是你不加解释就直接传递的东西，例如一个转发 JSON 的代理。精确的类型只是装饰。
- 不变量无法在你的类型系统中合理地表达（跨字段的算术、在一个集合中的唯一性）。在一个[智能构造器](../智能构造器/)或[契约式设计](../契约式设计/)检查中强制执行它，而不是扭曲类型。
- 模型在一个原型中仍在被探索，而状态每天都在变化。一旦形态稳定下来，再收紧类型。
- 一个类型错误的代价无论如何都会在边界处承担，例如一个你只是显示其行的报表查询。让它们保持扁平。
- 你会需要几十个几乎相同的变体。这是一个信号，说明模型需要一种不同的分解，而不是更多的情况。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 整类的缺陷变成了编译错误 | 要编写更多的类型和更多的模式匹配 |
| 使用者去掉了防御性检查和非空断言 | 需要在边缘处与扁平的数据库行和 JSON 之间进行映射 |
| 穷尽的匹配会标记出每一个必须处理一个新状态的地方 | 有些不变量无法放进类型系统，仍然需要运行时检查 |
| 类型为新的读者精确地记录了领域 | 过于巧妙的类型可能比一条注释更难阅读 |
| 重构更安全，因为编译器跟踪着每一次使用 | 改变一个变体的形态会波及每一个使用者（这是有意为之的，但仍然是工作量） |

核心矛盾在于精确与摩擦之间。你从类型中移除的每一个非法状态，都是少一件需要测试的事情、少一个防御性的分支，但每一个新类型都是需要命名、映射和维护的东西。把精确花在数据被频繁读取、状态有着有意义的差异的地方；在边缘处容忍宽松，在那里数据只是路过，只要你在你的领域逻辑触及它之前把它转换为精确的类型。

## 实现要点

- **使用字面量判别字段。** TypeScript 会根据一个共同的字面量字段（`status`、`kind`、`type`）收窄联合。避免根据 `typeof` 或字段是否存在进行判别。
- **开启严格模式。** 正是 `strictNullChecks` 让可选字段变得诚实。添加 `noUncheckedIndexedAccess` 和 `exactOptionalPropertyTypes` 以获得进一步的精确性。
- **检查穷尽性。** `assertNever` 辅助函数，或者一个 `satisfies never` 检查，会让一个缺失的情况成为一个编译错误。
- **在边界处转换。** 用一个解析器把数据库行和 JSON 一次性地转换为精确的类型（参见[解析-而非验证](../解析-而非验证/)），并在写入时转换回去。
- **避免在变体之间“共享”可选字段。** 如果两个变体共享数据，就把它放进一个两者都要求的嵌套对象中（比如 `tracking`）。
- **取代基本类型。** 对每一个标识符都使用 `string` 是[基本类型偏执](../基本类型偏执/)；品牌或[值对象](../值对象/)可以阻止你在需要一个 `CustomerId` 的地方传入一个 `OrderId`。
- **有意地使用 `Option` 而不是 `null`。** 当缺失是一个合法的状态时，一个[选项类型](../选项类型/)或者一个联合变体会让这一点变得显式。

## 已知应用

- Jane Street 的 OCaml 代码库，如 Yaron Minsky 在“Effective ML”和“OCaml for the Masses”中所描述的那样，把这作为一条核心设计原则来应用。
- Elm 应用程序通常把远程数据建模为 `NotAsked | Loading | Failure | Success`（`RemoteData` 包），而不是一组布尔值。
- Rust 的标准库使用 `Option` 和 `Result`，使“没有值”和“错误”成为类型检查器跟踪的状态。
- Scott Wlaschin 的 *Domain Modeling Made Functional* 中的 F# 领域模型把订单工作流（未校验的、已校验的、已定价的）编码为不同的类型。

## 相关模式

- [代数数据类型](../代数数据类型/)：用来塑造状态的工具。
- [解析-而非验证](../解析-而非验证/)：原始输入如何在边界处被转变为这些精确的类型。
- [类型状态](../类型状态/)：把这个思想从数据扩展到操作，使一个方法只能在一个有效的状态中被调用。
- [智能构造器](../智能构造器/)：通过控制构造来强制执行类型系统无法表达的不变量。
- [品牌类型](../品牌类型/)：把受约束的基本类型与原始的基本类型区分开来。
- [选项类型](../选项类型/)：让缺失变得显式，而不是依赖于 `null`。
- [基本类型偏执](../基本类型偏执/)：这个模式所治愈的那种坏味道。
- [值对象](../值对象/)：针对小的、自我校验的领域值的面向对象对应物。

## 参考文献与延伸阅读

- Yaron Minsky，“Effective ML Revisited”，Jane Street 技术博客，2011 年。回顾了让这个说法流行起来的 2010 年“Effective ML”演讲。<https://blog.janestreet.com/effective-ml-revisited/>
- Yaron Minsky，“OCaml for the Masses”，*ACM Queue* 9(9)，2011 年，以及 *Communications of the ACM* 54(11)，2011 年。
- Scott Wlaschin，“Designing with types: Making illegal states unrepresentable”，F# for Fun and Profit，2013 年。<https://fsharpforfunandprofit.com/posts/designing-with-types-making-illegal-states-unrepresentable/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Richard Feldman，“Making Impossible States Impossible”，elm-conf 演讲，2016 年。
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- TypeScript 手册，“Narrowing”（可辨识联合和穷尽性检查）。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Algebraic data type”。<https://en.wikipedia.org/wiki/Algebraic_data_type>
- Wikipedia，“Tagged union”。<https://en.wikipedia.org/wiki/Tagged_union>
