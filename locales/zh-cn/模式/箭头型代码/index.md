---
title: 箭头型代码
slug: 箭头型代码
category: code-smells
kind: code-smell
summary: 深度嵌套的条件和循环把真正的工作远远地推向右边，形成一个难以阅读、测试和修改的箭头形状。
aliases:
  - 箭头型代码
  - 箭头反模式
  - 深度嵌套
  - 厄运金字塔
  - Arrow Anti-Pattern
  - Deep Nesting
  - Pyramid of Doom
tags:
  - readability
  - control-flow
  - refactoring
  - code-quality
related:
  - 以卫语句取代嵌套条件表达式
  - 条件复杂度
  - 过长函数
  - 回调地狱
  - 提炼函数
  - 分解条件表达式
  - 面条代码
  - 快速失败
---
# 箭头型代码

## 概要

箭头型代码是一个其 `if` 语句和循环嵌套得如此之深的函数，以至于缩进形成了一个指向右边的箭头，而重要的工作被埋在箭头的尖端。Jeff Atwood 在他 2006 年的 Coding Horror 文章“Flattening Arrow Code”中为它命名并进行了描述。读者必须把每一个外层条件都记在脑子里，才能理解单独的一行，而处理失败的 `else` 分支最终远离了它们所属的条件。通常的解药是及早检查失败并返回，使主路径沿着左边距向下运行。

## 症状

- 缩进攀升到四层、五层或更多，然后通过一段由右花括号组成的阶梯退回来。
- “快乐路径”，即这个函数存在的目的，位于[嵌套](https://en.wikipedia.org/wiki/Nesting_(computing))的最深处。
- 函数底部的 `else` 块处理的是在顶部检查的条件的错误，所以你要滚动屏幕才能把它们对上。
- 右花括号上的注释，例如 `} // end if customer active`。
- 因为缩进吃掉了屏幕而换行或水平滚动的代码行。
- 静态分析会标记它：ESLint 的 `max-depth` 规则，很高的[圈复杂度](https://en.wikipedia.org/wiki/Cyclomatic_complexity)，尤其是很高的认知复杂度，这是 SonarSource 提出的一种指标，它为每一层嵌套增加一项惩罚。
- 在异步代码中，由回调套回调构成的同样形状，常被称为“厄运金字塔”。

## 危害

**读者必须在脑子里维护一个栈。** 要理解尖端的那一行，你需要知道它上方的每一个条件：客户存在，并且是活跃的，并且订单还没有发货，并且时间窗口还没有过去，并且金额是正数。人类的工作记忆很小。每多一层，就多一个读者可能会丢掉的项目。

**错误处理远离了它的起因。** 在箭头型代码中，`if (order)` 的检查在第 3 行，而它的 `else { throw new Error("Order not found") }` 在第 40 行。把它们对上很容易出错，而只编辑其中一个、不编辑另一个也很容易。缺陷就隐藏在不匹配的 `else` 之中。

**每一条新规则都会让它变得更糟。** 阻力最小的路径是把现有的尖端再包进一个 `if` 之中。箭头每次都增长一层，而这个函数永远不会被重构，因为每一次修改看起来都很小。

**测试难以编写，也难以信任。** 到达快乐路径需要满足每一个外层条件，而每一次提前的失败都需要它自己的设置。覆盖率报告显示了哪些行被运行了，但很少能让人一眼看出一个分支是在哪种条件组合下被到达的。

**它隐藏了决策的结构。** 许多箭头函数实际上是一列相互独立的前置条件，后面跟着一个动作。嵌套让它们看起来像一棵相互依赖的选择树，而这比代码实际所做的事情更复杂。

## 成因

- **单一出口点的教条。** [结构化编程](https://en.wikipedia.org/wiki/Structured_programming)风格中的一条古老规则说，每一个函数都应当只在底部有一个 `return`。在有异常和垃圾回收的语言中，这条规则主要是在强迫嵌套。Atwood 的文章和 Fowler 的卫语句重构手法都主张改用提前返回。
- **增量式增长。** 每一个需求都在现有的核心外面再包一层。
- **先编写快乐路径**，然后随着边界情况被发现，再用检查把它包起来。
- **一个函数中混杂着多个关注点。** 验证、授权、查找和真正的工作都住在一个函数体之中，所以它们的条件层层叠加。
- **回调风格的异步代码**，其中每一步的后续操作都嵌套在前一步之中。在 TypeScript 中，`async`/`await` 消除了大部分这类原因。

## 示例

一个客服工具负责发放退款。这个函数在好几个迭代中不断增长，每一次都添加了一项检查。

```typescript
interface Order {
  id: string;
  customerId: string;
  status: "pending" | "paid" | "shipped" | "delivered" | "refunded";
  totalCents: number;
  deliveredAt: Date | null;
}
interface Agent { id: string; canRefund: boolean; refundLimitCents: number }
type RefundResult = { ok: true; refundId: string } | { ok: false; reason: string };

declare const orders: { find(id: string): Promise<Order | null> };
declare const gateway: { refund(orderId: string, amountCents: number): Promise<string> };

const REFUND_WINDOW_DAYS = 30;
const MS_PER_DAY = 86_400_000;

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (order) {
    if (agent.canRefund) {
      if (order.status === "paid" || order.status === "delivered") {
        if (amountCents > 0 && amountCents <= order.totalCents) {
          if (amountCents <= agent.refundLimitCents) {
            if (
              order.deliveredAt === null ||
              now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY
            ) {
              const refundId = await gateway.refund(order.id, amountCents);
              return { ok: true, refundId };
            } else {
              return { ok: false, reason: "Refund window has closed" };
            }
          } else {
            return { ok: false, reason: "Amount exceeds your refund limit" };
          }
        } else {
          return { ok: false, reason: "Invalid refund amount" };
        }
      } else {
        return { ok: false, reason: `Cannot refund an order that is ${order.status}` };
      }
    } else {
      return { ok: false, reason: "You are not allowed to issue refunds" };
    }
  } else {
    return { ok: false, reason: "Order not found" };
  }
}
```

真正重要的那一行，即对支付网关的调用，位于六层深处。要检查“金额超过了你的退款上限”是否真的属于上限检查，你必须数花括号。而当产品部门要求“有未决争议的订单不能退款”时，显而易见的编辑就是第七层。

看一看这些条件，你会发现它们并不依赖于彼此的分支。每一个都是一个前置条件，要么成立，要么结束这个函数。所以把每一个都反转成一个立即返回的[卫语句](https://en.wikipedia.org/wiki/Guard_(computer_science))，并把那个复合的日期测试拉进一个具名的函数之中：

```typescript
function withinRefundWindow(order: Order, now: Date): boolean {
  if (order.deliveredAt === null) return true;
  return now.getTime() - order.deliveredAt.getTime() <= REFUND_WINDOW_DAYS * MS_PER_DAY;
}

const fail = (reason: string): RefundResult => ({ ok: false, reason });

export async function refundOrder(orderId: string, amountCents: number, agent: Agent, now: Date): Promise<RefundResult> {
  const order = await orders.find(orderId);
  if (!order) return fail("Order not found");
  if (!agent.canRefund) return fail("You are not allowed to issue refunds");
  if (order.status !== "paid" && order.status !== "delivered") {
    return fail(`Cannot refund an order that is ${order.status}`);
  }
  if (amountCents <= 0 || amountCents > order.totalCents) return fail("Invalid refund amount");
  if (amountCents > agent.refundLimitCents) return fail("Amount exceeds your refund limit");
  if (!withinRefundWindow(order, now)) return fail("Refund window has closed");

  const refundId = await gateway.refund(order.id, amountCents);
  return { ok: true, refundId };
}

// Usage
const result = await refundOrder("ord_981", 1500, { id: "agt_7", canRefund: true, refundLimitCents: 5000 }, new Date());
if (!result.ok) console.warn(result.reason);
```

现在每一条规则都只有一行，失败消息就在它旁边。快乐路径位于左边距、位于底部，读者会在那里寻找它。添加争议规则只是在显而易见的位置再加一个卫语句。行为没有改变；一种快速证明这一点的方法，是针对旧版本为每一种失败原因编写一个测试，然后针对新版本运行它们。

循环会产生同样的形状。一个遍历订单的 `for`，里面是一个检查状态的 `if`，里面是一个遍历商品行的 `for`，里面是一个检查库存的 `if`，在任何工作发生之前就已经有四层了。在一个循环内部，`continue` 扮演的角色就是 `return` 在一个函数中扮演的角色：在循环体的顶部跳过那些不符合条件的条目，处理逻辑就能保持在一层。常常在循环之前加一个 `filter` 能把同样的事情说得更清楚。

关于可读性主张的一点说明：卫语句不仅仅是一个品味问题。上面提到的认知复杂度指标给原始函数打出的分数远高于扁平化后的函数，即使两者有着同样数量的决策点，因而有着同样的圈复杂度。造成差异的恰恰是嵌套。

当卫语句的列表本身变得很长时，下一步就是把验证与动作分开：对卫语句使用[提炼函数](../提炼函数/)，产生一个返回第一个失败的 `validateRefund`，让 `refundOrder` 只剩下两行。如果规则开始因客户等级或地区而变化，那就是[条件复杂度](../条件复杂度/)而不是嵌套的迹象，需要应用另一组重构手法。

## 有效的重构手法

- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：主要的解药。反转每一个前置条件，并提前返回或抛出异常。
- [分解条件表达式](../分解条件表达式/)：给复合条件一个名称，例如 `withinRefundWindow`。
- [提炼函数](../提炼函数/)：把一个深层循环或一个深层分支的主体移进它自己的函数之中，这会重置嵌套的层数。
- [合并条件表达式](../合并条件表达式/)：当好几个嵌套的检查导致同样的结果时，把它们合并成一个条件。
- [拆分循环](../拆分循环/)和[以管道取代循环](../以管道取代循环/)：当嵌套来自包含过滤条件的循环时，`filter` 和 `map` 会把它展平。
- 对于回调金字塔，转换为 `async`/`await` 或 Promise 链；参见[回调地狱](../回调地狱/)。

## 何时使用

有些嵌套是诚实的，没有问题：

- **两三层**，每一层都是算法真正的一部分，例如遍历一个网格的行和列。
- **真正具有层次性的分支**，内层的决策只有在外层之内才有意义，而每一个分支的两侧都在做真正的工作。卫语句适合前置条件，而不适合平衡的选择。
- **必须嵌套的资源作用域**，例如一个锁之内的一个事务，尤其是在没有 `using` 或 `try`-with-resources 的语言中。TypeScript 的 `using` 声明（自 TypeScript 5.2 起可用）可以展平其中的一些。
- **对性能至关重要的内层循环**，在那里提取函数会造成可测量的损害，并且性能分析器证实了这一点。

## 何时不使用

在以下情况下，把代码展平：

- 嵌套达到了四层或更多，或者达到了你的 lint 工具的 `max-depth` 阈值。
- 嵌套的条件是相互独立的前置条件，每一个都有它自己的失败结果。
- `else` 分支远离它们的 `if`，或者右花括号上带有注释。
- 你正要再添加一个条件。先展平，再添加卫语句。
- 这个函数是安全敏感的，例如授权检查，在那里一个放错位置的 `else` 可能会授予访问权限。

## 相关模式

- [以卫语句取代嵌套条件表达式](../以卫语句取代嵌套条件表达式/)：治愈这种异味的重构手法。
- [条件复杂度](../条件复杂度/)：一个近邻。箭头型代码关乎的是形状（深度）；条件复杂性关乎的是分支逻辑的数量和可变性，它可以是扁平的，却仍然难以理解。
- [过长函数](../过长函数/)：箭头型代码通常也很长，而提取函数对两者都有帮助。
- [回调地狱](../回调地狱/)：同样形状的异步版本，由嵌套的后续操作而不是嵌套的条件所造成。
- [面条代码](../面条代码/)：贯穿整个程序的非结构化控制流。箭头型代码是一个函数之内过度结构化的控制流。
- [快速失败](../快速失败/)：卫语句背后的原则：及早检测无效的状态并停下来。

## 参考文献与延伸阅读

- Jeff Atwood，“Flattening Arrow Code”，Coding Horror，2006 年。<https://blog.codinghorror.com/flattening-arrow-code/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Replace Nested Conditional with Guard Clauses 和 Decompose Conditional。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。讨论了深度嵌套的代价以及减少它的技术。
- G. Ann Campbell，“Cognitive Complexity: A new way of measuring understandability”，SonarSource 白皮书。<https://www.sonarsource.com/docs/CognitiveComplexity.pdf>
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了卫语句。
- ESLint 文档，“max-depth”规则。<https://eslint.org/docs/latest/rules/max-depth>
- Wikipedia，“Pyramid of doom (programming)”。<https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia，“Guard (computer science)”。<https://en.wikipedia.org/wiki/Guard_(computer_science)>
