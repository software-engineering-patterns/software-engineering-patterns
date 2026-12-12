---
title: 面条代码
slug: 面条代码
category: anti-patterns
kind: anti-pattern
summary: 控制流被标志、跳转和共享状态纠缠得如此厉害的代码，以至于如果不追踪每一行，你就无法沿着其中的一条路径走下去。
aliases:
  - 意大利面条代码
  - Spaghetti code
tags:
  - control-flow
  - readability
  - maintainability
  - structured-programming
  - refactoring
related:
  - 大泥球
  - 箭头型代码
  - 过长函数
  - 条件复杂度
  - 回调地狱
  - 分解条件表达式
  - 以卫语句取代嵌套条件表达式
  - 有限状态机
---
# 面条代码

## 概要

面条代码是这样的代码：它的[控制流](https://en.wikipedia.org/wiki/Control_flow)如此频繁地回绕到自身，以至于拉动其中一根面条就会牵动整盘面条。执行在各个分支之间跳来跳去，在一个地方设置的标志改变了远处作出的决定，而共享变量从许多条路径上被修改。你仍然可以运行它，它甚至可能是正确的，但没有人能从头到尾地读懂它并预测它会做什么。

## 别名

面条代码本身并没有一个被广泛使用的替代名称，但在开发者的民间传说中，它有一个面食表亲家族。“千层面代码”（lasagna code）描述的是太多薄薄的层次，而“意大利饺子代码”（ravioli code）描述的是一大群其交互难以理解的微小对象。那些是不同的问题，只有面条代码关乎纠缠在一起的控制流。

## 症状

- **你需要一个调试器才能理解它。** 阅读代码并不能告诉你对于一个给定的输入会运行哪一条路径；你必须单步执行它。
- **操纵后续代码的标志。** 诸如 `done`、`skip`、`retry` 或 `isSpecial` 之类的布尔值在一个分支中被设置，又在几个分支之后被检查，所以一行代码的含义取决于历史。
- **深层嵌套。** 条件语句在循环之中，循环又在条件语句之中，这种形态被称为[箭头型代码](../箭头型代码/)。
- **从中间跳出。** 带标签的 `break` 和 `continue`，埋在不同深度的提前返回，为了逃出循环而抛出的异常（参见[用异常控制流程](../用异常控制流程/)）。在较老的语言中则是 `goto`。
- **被重复用于不同目的的变量。** `result` 先保存一个计数，然后是一个状态字符串，再然后是一个错误。
- **非常长的函数。** 面条代码在一个[过长函数](../过长函数/)中蓬勃生长，因为纠缠需要空间。
- **很高的复杂度度量值。** 由 Thomas McCabe 在 1976 年提出的[圈复杂度](https://en.wikipedia.org/wiki/Cyclomatic_complexity)计算一个函数中独立路径的数量。在面条代码中，几十的数值很常见。
- **在面向对象的代码中，对象实际上是过程。** Brown 等人把面向对象的面条代码描述为以过程命名的类，带有很长的方法，很少使用继承或[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))，并且对象之间几乎没有关系。
- **异步的纠缠。** 嵌套的回调以及分叉又重新汇合的 Promise 链，这是被称为[回调地狱](../回调地狱/)的异步变体。

## 成因

- **打补丁而不是重新设计。** 每一次缺陷修复都会在症状出现的地方再添加一个 `if`。几年之后，这个函数就编码了它的全部缺陷历史。
- **从一种情况增长到许多种情况的需求。** 代码是为一家运输承运商编写的，然后用一个标志硬加上了第二家承运商，接着又用另一个标志加上了第三家。
- **没有对所涉及的状态进行建模。** 当领域中存在状态和状态转换（一个订单、一批货物、一笔支付），而代码却没有显式地表示它们时，这些状态最终会被编码为布尔值的组合。
- **害怕改变结构。** 没有测试，重构就让人感觉有风险，所以开发者转而添加分支。
- **缺乏经验或语言习惯。** 那些在带有 `goto` 或全局变量的语言中学习编程的开发者，或者那些从未见过有人讲解[结构化编程](https://en.wikipedia.org/wiki/Structured_programming)的开发者，可能不会意识到这种纠缠是一个问题。
- **时间压力。** 理清纠缠需要思考的时间；添加一个分支只需要一分钟。

## 后果

- **缺陷隐藏在路径的组合之中。** 有了十几个标志，可能的路径数量就会爆炸。其中许多从未被测试过，而有些会产生毫无意义的结果。
- **修复会导致回归。** 修改一个分支会改变另一个分支所依赖的一个标志，所以在一个地方的修复会破坏同一个函数中其他地方的某些东西。
- **评审是无效的。** 一位阅读差异的评审者看不到它影响了哪些路径，所以评审会批准他们并不理解的修改。
- **测试需要穷举的用例。** 因为行为取决于历史，单元测试需要很长的准备工作才能到达一个特定的状态，而覆盖率数字美化了真实的情况。
- **形成知识孤岛。** 那个理解这个函数的人会成为它永久的所有者。

面条代码是一个代码层面的问题。当同样的结构缺失出现在模块之间、依赖关系朝着每一个方向延伸时，你就有了一个[大泥球](../大泥球/)。两者通常会一起出现，但你可以一次一个函数地修复面条代码，这使它成为一个很好的起点。

## 示例

一个物流服务从承运商那里接收跟踪事件并更新货物。下面这个函数一开始很小，然后每发生一次事故就吸收一个特殊情况。

```typescript
type CarrierEvent = {
  trackingNumber: string;
  carrier: "acme" | "rapid" | "postal";
  code: string;
  occurredAt: string;
};

type ShipmentStatus = "label-created" | "in-transit" | "out-for-delivery" | "delivered" | "exception" | "returned";

interface Shipment { id: string; status: ShipmentStatus; attempts: number; customerEmail: string }

declare const shipments: {
  find(trackingNumber: string): Promise<Shipment | undefined>;
  save(s: Shipment): Promise<void>;
};
declare function notify(email: string, message: string): Promise<void>;

export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let processed = 0;
  let notifyCustomer = false;
  let msg = "";
  outer: for (const e of events) {
    const s = await shipments.find(e.trackingNumber);
    if (s) {
      if (s.status !== "delivered" && s.status !== "returned") {
        let code = e.code;
        if (e.carrier === "rapid") {
          if (code === "D1" || code === "D2") code = "DL";
          else if (code === "OFD") code = "OD";
        } else if (e.carrier === "postal") {
          if (code.startsWith("9")) { code = "EX"; }
        }
        if (code === "DL") {
          s.status = "delivered";
          notifyCustomer = true;
          msg = "Your package was delivered";
        } else if (code === "OD") {
          if (s.status === "exception") {
            msg = "";
            continue outer; // ignore, exception wins until support clears it
          }
          s.status = "out-for-delivery";
          notifyCustomer = s.attempts === 0;
          msg = "Out for delivery today";
        } else if (code === "EX") {
          s.attempts++;
          if (s.attempts >= 3) {
            s.status = "returned";
            msg = "Your package is being returned";
            notifyCustomer = true;
          } else {
            s.status = "exception";
          }
        } else {
          if (s.status === "label-created") s.status = "in-transit";
          else { processed++; continue; }
        }
        await shipments.save(s);
        if (notifyCustomer && msg) await notify(s.customerEmail, msg);
        processed++;
      }
    }
  }
  return processed;
}
```

试着只根据代码回答几个问题。在一个尝试次数少于三次的“EX”事件之后，顾客会收到通知吗？这取决于同一批次中更早的一个事件是否把 `notifyCustomer` 设置为 true，因为这个标志从未被重置。一批被退回的货物能回到运输中状态吗？不能，但你只能从上面十二行的一个条件中得知这一点。一个针对运输中货物的未知事件会被算作已处理吗？会，这是通过一个跳过保存的 `continue` 实现的。每一个答案都需要进行追踪，而第一个答案是一个缺陷，它一直在发送过时的“今日派送中”电子邮件。

## 重构后的方案

这团纠缠来自于编织在一起的三个关注点：翻译承运商代码、决定货物的下一个状态，以及执行副作用。把它们分开，并用一个[有限状态机](../有限状态机/)让状态变得显式。使用[分解条件表达式](../分解条件表达式/)和[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)来把剩下的部分展平。

```typescript
type Signal = "delivered" | "out-for-delivery" | "exception" | "scan";

const carrierCodes: Record<CarrierEvent["carrier"], (code: string) => Signal> = {
  acme: (c) => (c === "DL" ? "delivered" : c === "OD" ? "out-for-delivery" : c === "EX" ? "exception" : "scan"),
  rapid: (c) => (c === "D1" || c === "D2" ? "delivered" : c === "OFD" ? "out-for-delivery" : "scan"),
  postal: (c) => (c.startsWith("9") ? "exception" : c === "DL" ? "delivered" : "scan"),
};

type Transition = { status: ShipmentStatus; attempts: number; notice?: string };

const MAX_ATTEMPTS = 3;

// Pure: given the current shipment and a signal, decide what happens next.
export function nextState(s: Shipment, signal: Signal): Transition | undefined {
  if (s.status === "delivered" || s.status === "returned") return undefined;

  switch (signal) {
    case "delivered":
      return { status: "delivered", attempts: s.attempts, notice: "Your package was delivered" };
    case "out-for-delivery":
      if (s.status === "exception") return undefined;
      return {
        status: "out-for-delivery",
        attempts: s.attempts,
        notice: s.attempts === 0 ? "Out for delivery today" : undefined,
      };
    case "exception": {
      const attempts = s.attempts + 1;
      return attempts >= MAX_ATTEMPTS
        ? { status: "returned", attempts, notice: "Your package is being returned" }
        : { status: "exception", attempts };
    }
    case "scan":
      return s.status === "label-created" ? { status: "in-transit", attempts: s.attempts } : undefined;
  }
}

// Imperative shell: load, decide, save, notify. One event at a time, no carried flags.
export async function handleCarrierEvents(events: CarrierEvent[]): Promise<number> {
  let applied = 0;
  for (const event of events) {
    const shipment = await shipments.find(event.trackingNumber);
    if (!shipment) continue;

    const transition = nextState(shipment, carrierCodes[event.carrier](event.code));
    if (!transition) continue;

    await shipments.save({ ...shipment, status: transition.status, attempts: transition.attempts });
    if (transition.notice) await notify(shipment.customerEmail, transition.notice);
    applied++;
  }
  return applied;
}

// Usage: the decision logic is now testable with plain values.
const sample: Shipment = { id: "s-1", status: "exception", attempts: 1, customerEmail: "a@example.com" };
console.assert(nextState(sample, "out-for-delivery") === undefined);
console.assert(nextState(sample, "exception")?.status === "exception");
console.assert(nextState({ ...sample, attempts: 2 }, "exception")?.status === "returned");
```

现在，每一部分都只回答一个问题。承运商翻译是一张查找表，所以添加一家承运商只是添加一个条目，而不是另一个分支。`nextState` 是一个[纯函数](https://en.wikipedia.org/wiki/Pure_function)，你可以逐个情况地阅读它的行为，并且无需模拟对象就能测试它，而 TypeScript 会检查每一个信号都得到了处理。循环体中没有在迭代之间存活下来的标志，这从构造上消除了过时通知的缺陷。返回值的含义也略有改变，从“我们处理过的事件”变成了“被应用的状态转换”；这类决定要有意识地与调用方一起作出，而不是保留一个偶然的结果。

如何在真实的代码上安全地到达那里：

1. **首先固定行为。** 编写[特征测试](../特征测试/)用例，输入录制下来的数据，并对输出和副作用（包括缺陷）进行断言。把缺陷修复作为单独的、可见的修改来进行。
2. **把决定与效果分开。** 用[提炼函数](../提炼函数/)把纯逻辑抽取出来，使你能够直接测试它。这是缩影版的[函数式核心，命令式外壳](../函数式核心-命令式外壳/)思想。
3. **用值替换标志。** 返回一个描述要做什么的结果，而不是设置一些之后的代码会检查的布尔值。
4. **为状态命名。** 如果布尔值组合起来描述了状态，就用一个联合类型或一个状态机替换它们。
5. **用卫语句展平。** 先处理各个出口，然后让主路径在一层缩进上运行。
6. **当分支逐渐长出行为时，考虑多态。** 如果每一个情况都长出了它自己的逻辑，[以多态取代条件表达式](../以多态取代条件表达式/)或[状态模式](../状态模式/)会给每一个情况一个它自己的归宿。

## 何时使用

纠缠在一起的控制流从来都不是好的设计，但有些时候不去管它是明智的：

- **生成的代码。** 由工具生成的解析器、词法分析器和状态表常常是一大堆跳转。没有人阅读或编辑它们，而生成器的输入才是真正的源代码。
- **手工调优的热点路径。** 一个编解码器或解析器中经过仔细测量的内层循环，可能会为了速度而使用标志和跳转。让它保持小巧、隔离、经过大量测试，并用注释说明原因。
- **一次性的脚本。** 一个只运行一次然后就被删除的数据迁移不需要很漂亮。
- **计划被移除的代码。** 如果这个模块正在被替换，理清它可能是白费力气。遏制它，然后继续前进。

## 何时不使用

- **经常变化的业务规则。** 定价、资格和工作流代码会被不断地编辑，而每一处纠缠都会成倍地增加每一次编辑的成本。
- **由好几个人维护的代码。** 如果理解它需要它的作者，它就是团队的一个风险。
- **任何缺陷代价高昂的地方。** 支付、医疗和与安全相关的逻辑需要评审者能够验证的路径。
- **当你即将添加另一个分支时。** 那是进行重构最便宜的时刻，因为你已经加载了上下文，并且有理由测试这个区域。
- **异步的工作流。** 纠缠在一起的回调隐藏了错误处理和取消；改用 `async`/`await` 和显式的状态。

## 相关模式

- [大泥球](../大泥球/)：在模块和系统层面上同样的结构缺失。
- [箭头型代码](../箭头型代码/)：深层嵌套的条件语句，面条代码的一种常见形态。
- [过长函数](../过长函数/)：给面条代码提供了生长空间的异味。
- [条件复杂度](../条件复杂度/)：条件语句不断增多，直到行为难以预测。
- [回调地狱](../回调地狱/)：纠缠在一起的控制流的异步形式。
- [分解条件表达式](../分解条件表达式/)和[以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：首先应当使用的重构手法。
- [有限状态机](../有限状态机/)和[状态模式](../状态模式/)：取代标志组合的显式模型。
- [上帝对象](../上帝对象/)：一个类层面的囤积问题；上帝对象中常常包含面条式的方法，但两者的修复方式不同。

## 参考文献与延伸阅读

- Edsger W. Dijkstra，“Go To Statement Considered Harmful”，载于 *Communications of the ACM*，11(3)，1968 年。引发了结构化编程之争的那封信。<https://doi.org/10.1145/362929.362947>
- Corrado Böhm 和 Giuseppe Jacopini，“Flow Diagrams, Turing Machines and Languages with Only Two Formation Rules”，载于 *Communications of the ACM*，9(5)，1966 年。证明了顺序、选择和迭代就已足够的结果。
- Donald E. Knuth，“Structured Programming with go to Statements”，载于 *ACM Computing Surveys*，6(4)，1974 年。关于何时跳转是合理的一个细致入微的反驳观点。
- Thomas J. McCabe，“A Complexity Measure”，载于 *IEEE Transactions on Software Engineering*，SE-2(4)，1976 年。圈复杂度的定义。
- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把面条代码列为一种软件开发反模式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。分解条件表达式、卫语句以及多态方面的重构手法。<https://refactoring.com/>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。用于理清未经测试的代码的特征测试和接缝。
- Wikipedia，“Spaghetti code”。<https://en.wikipedia.org/wiki/Spaghetti_code>
