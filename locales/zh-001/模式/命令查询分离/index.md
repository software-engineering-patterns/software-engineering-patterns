---
title: 命令查询分离
slug: 命令查询分离
category: principles
kind: principle
summary: 每一个方法要么改变状态而不返回任何东西，要么返回一个值而不改变任何东西，绝不两者兼有。
aliases:
  - CQS
tags:
  - object-oriented-design
  - api-design
  - side-effects
  - design-by-contract
related:
  - 将查询函数和修改函数分离
  - 命令查询职责分离
  - 契约式设计
  - 告诉而非询问
  - 纯函数
  - 最小惊讶原则
  - 幂等键
---
# 命令查询分离

## 概要

命令查询分离（CQS，Command-Query Separation）把每一个方法划分为两类之一。命令改变系统的状态，不返回任何东西。查询返回信息，没有可观察到的[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))。当一个 API 把两者分开时，你可以随意多次、以任意顺序、在调试器或断言中调用任何一个查询，而不必担心你只是看了一眼就改变了什么。

## 表述

Bertrand Meyer 的表述是，函数不应当产生抽象的副作用。一个常被引用自他的著作并广为流传的简短版本是：提出一个问题不应当改变它的答案。

在实践中：

- **查询**返回一个值，并让可观察的状态保持不变。
- **命令**改变状态，不返回值（在 TypeScript 中是 `void`）。
- 一个两者都做的方法是一个“带有结果的修改器”，通常应当被拆分。

## 起源

Meyer 在 *Object-Oriented Software Construction*（第一版 1988 年，第二版 1997 年）中引入了 CQS，作为 Eiffel 语言及其方法的设计的一部分。它与他的[契约式设计](../契约式设计/)紧密相连：前置条件、后置条件和类不变式都被写成调用查询的布尔表达式。如果一个查询可以改变状态，那么对一个契约求值就可能改变正在被检查的程序的行为，而打开或关闭契约检查就会改变结果。没有副作用的查询让契约可以安全地求值。

Meyer 对“抽象”这个词很谨慎。一个查询可以改变具体的内部状态，例如缓存一个计算出的值或者记录一个访问计数，只要没有任何客户端能够通过类的公开接口观察到差别。重要的是抽象状态，即客户端可以进行推理的那个状态。

这个思想远远传播到了 Eiffel 之外。Martin Fowler 2005 年简短的 bliki 条目把它介绍给了许多开发者，并指出了经典的例外，即栈的 `pop` 操作。他的重构目录中包含[将查询函数和修改函数分离](../将查询函数和修改函数分离/)，这是把 CQS 应用于已有代码的机械化方式。

## 解释

CQS 的价值来自查询让你可以假定的东西。

**查询可以安全地重复。** 如果 `cart.total()` 是一个真正的查询，那么调用它两次会得到同样的答案，而一次也不调用则什么也不会改变。你可以在一行日志、一个模板、一个断言或一个调试器监视窗口中调用它。像 `iterator.next()` 这样的方法打破了这一点：增加一行调用它的日志就会改变程序。

**查询可以被重新排序和缓存。** 只进行读取的代码可以被自由地重新排列、记忆化，或者移出热点路径。把读取和写入混在一起的代码则不行，因为副作用的顺序很重要。

**命令是可见的。** 当状态只能通过返回 `void` 的方法改变时，代码中的每一次状态改变都是一条独占一行的语句。你无法把一次修改藏在一个 `if` 条件或一次字符串插值之中。

**推理变得局部化。** 读到 `if (account.canWithdraw(amount)) account.withdraw(amount)` 时，你知道第一次调用没有动钱。正是这种确定性让你可以快速地阅读代码。

CQS 是一条方法层面的原则。它很容易与 Greg Young 从它衍生出来的[命令查询职责分离](../命令查询职责分离/)（CQRS）相混淆。CQRS 是一种架构模式，它为写入和读取使用不同的模型，并且常常使用不同的数据存储。CQS 要求你拆分方法；CQRS 要求你拆分模型。你可以忠实地遵循 CQS，而永远不采用 CQRS。

## 示例

一个会员积分计划在购买时奖励积分，并允许顾客兑换积分。下面是一个把命令和查询混在一起的版本。

```typescript
class LoyaltyAccount {
  private points = 0;
  private history: { at: Date; delta: number; reason: string }[] = [];

  // Looks like a query, but it also expires old points as a side effect.
  getBalance(now = new Date()): number {
    this.expireOlderThan(new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000));
    return this.points;
  }

  // Changes state AND returns a value that callers use as a condition.
  redeem(amount: number): boolean {
    if (amount > this.points) return false;
    this.points -= amount;
    this.history.push({ at: new Date(), delta: -amount, reason: "redeem" });
    return true;
  }

  private expireOlderThan(cutoff: Date): void {
    /* removes old entries and reduces points */
  }
}
```

这里潜伏着两个缺陷。一个调用 `getBalance()` 来显示一个数字的客服仪表盘会悄悄地让积分过期，所以一位顾客是否会失去积分，取决于有没有人看过。而且调用者可以写出 `if (account.redeem(500) || account.redeem(250))`，把一次修改埋在一个条件中，让审查者一扫而过。

CQS 版本把每一个混合的方法都拆分开来。

```typescript
interface LedgerEntry {
  readonly at: Date;
  readonly delta: number;
  readonly reason: "purchase" | "redeem" | "expiry";
}

class InsufficientPointsError extends Error {
  constructor(readonly requested: number, readonly available: number) {
    super(`Cannot redeem ${requested} points; ${available} available`);
    this.name = "InsufficientPointsError";
  }
}

const ONE_YEAR_MS = 365 * 24 * 60 * 60 * 1000;

class LoyaltyAccount {
  #entries: LedgerEntry[] = [];

  // Queries: return values, change nothing.
  balance(): number {
    return this.#entries.reduce((sum, e) => sum + e.delta, 0);
  }

  canRedeem(amount: number): boolean {
    return amount > 0 && amount <= this.balance();
  }

  // Redemptions and earlier expiries consume the oldest points first.
  expiringBefore(cutoff: Date): number {
    let earnedBeforeCutoff = 0;
    let alreadySpent = 0;
    for (const e of this.#entries) {
      if (e.delta > 0 && e.at < cutoff) earnedBeforeCutoff += e.delta;
      if (e.delta < 0) alreadySpent -= e.delta;
    }
    return Math.max(0, Math.min(earnedBeforeCutoff - alreadySpent, this.balance()));
  }

  entries(): readonly LedgerEntry[] {
    return [...this.#entries];
  }

  // Commands: change state, return nothing.
  earn(points: number, at: Date): void {
    if (!Number.isInteger(points) || points <= 0) throw new RangeError("points must be a positive integer");
    this.#entries.push({ at, delta: points, reason: "purchase" });
  }

  redeem(amount: number, at: Date): void {
    if (!this.canRedeem(amount)) throw new InsufficientPointsError(amount, this.balance());
    this.#entries.push({ at, delta: -amount, reason: "redeem" });
  }

  expire(now: Date): void {
    const amount = this.expiringBefore(new Date(now.getTime() - ONE_YEAR_MS));
    if (amount > 0) this.#entries.push({ at: now, delta: -amount, reason: "expiry" });
  }
}

// Usage: a nightly job expires points; the dashboard only reads.
const account = new LoyaltyAccount();
account.earn(800, new Date("2025-03-01"));
account.earn(300, new Date("2026-11-20"));

const today = new Date("2026-12-11");
account.expire(today);           // command, run by the scheduler; running it twice is harmless
console.log(account.balance());  // query: 300, and safe to call again

if (account.canRedeem(250)) {
  account.redeem(250, today);    // command, on its own line
}
```

过期现在是一个由定时作业运行的显式命令，所以查看余额永远不会改变它。兑换失败通过一个携带详情的异常来表示，而 `canRedeem` 查询让调用者可以先进行检查。账本也变成了只追加的，这使得历史记录可以被审计。

## 何时使用

- 设计一个领域对象、服务或库的公开接口时。
- 任何可能会在日志、模板、断言、契约或调试器中被调用的查询。
- 你希望容易测试的代码：可以对查询进行断言，而无需为副作用设置模拟对象。
- 调用者可能会重试或缓存读取的 API，例如 HTTP `GET` 处理器，HTTP 规范把它定义为安全方法。
- 审查者需要迅速发现每一次状态改变的代码库。

## 何时不使用

- 对共享状态的原子操作，在那里检查和行动必须一起发生：`compareAndSet`、返回某个键是否存在的 `Map.prototype.delete`、`queue.poll()`，或者 `INSERT ... RETURNING id`。拆分它们会重新引入竞态条件。
- 创建某种东西、并且必须返回其生成的标识符的命令，当这个标识符无法合理地由调用者选择时。
- 为了链式调用而返回 `this` 的流式生成器和[流式接口](../流式接口/)；它们有意地用 CQS 换取了可读性。
- 像 `pop` 和 `next` 这样的栈和迭代器操作，在那里合并的形式就是人们预期的、惯用的接口。
- 远程调用，在那里命令一次往返、查询再一次往返会使延迟加倍。

## 应用该原则

1. **按类别命名。** 查询使用名词或问句式的名字（`balance`、`isOverdue`、`canRedeem`）。命令使用动词（`redeem`、`expire`、`ship`）。
2. **默认让命令返回 `void`。** 如果一个命令需要报告失败，就抛出一个异常；或者在避免使用异常的代码库中，返回一个结果类型，并把它记录为该命令的结果。
3. **搜寻查询中隐藏的写入。** getter 中的惰性清理、自动过期、计数器和“触碰”时间戳是常见的嫌疑对象。把它们移到显式的命令中。
4. **拆分混合的方法**，使用[将查询函数和修改函数分离](../将查询函数和修改函数分离/)：创建查询，让原方法调用它，然后修改调用者，让它们使用查询加命令。
5. **在可以的地方让调用者选择标识符。** 如果客户端生成一个订单 ID 或一个[幂等键](../幂等键/)，那么创建命令就不再需要返回任何东西，重试也变得安全。

## 误用与局限

CQS 关心的是可观察的状态。一个填充缓存、写入调试日志或记录一项指标的查询并没有违反它，因为调用者看不到差别。把每一次内部写入都当作违规，会导致毫无益处的别扭代码。

相反的错误是拆分那些必须是原子的操作。一旦有不止一个线程或进程共享这个对象，跨越两次调用的“先检查再行动”就是一个经典的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。在示例中，一个单线程的内存账户没有问题；一个由数据库支持的账户则会把检查和写入放在一个事务中，或者使用一次条件更新。

并发也改变了“查询”的含义。在并发更新之下，两次调用 `balance()` 可能会合理地返回不同的值。CQS 保证的是你的查询没有造成这种差别，而不是没有任何其他东西造成它。

最后，严格的 CQS 与鼓励返回结果的命令的[告诉而非询问](../告诉而非询问/)相处得不太自在。返回一个关于命令做了什么的描述，而不是不相关的状态，是一个务实的折中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 查询可以在任何地方安全地调用、重复和缓存 | 有些操作天然是原子的，必须把两者结合起来 |
| 状态改变是显式的，在审查中很容易找到 | 可能会迫使使用两次调用（先检查，再行动），而一次本就足够 |
| 契约和断言可以安全地调用查询 | 命令需要另一个渠道（异常、结果）来报告失败 |
| 简化了对代码的测试和推理 | 创建实体常常需要返回一个标识符 |
| 鼓励按意图清晰地为方法命名 | 流式和迭代器风格的 API 有意地打破了它 |

核心矛盾在于可预测性与原子性之间。CQS 通过保证读取永远不会写入，让代码变得可预测，但有些写入只有在一个不可分割的步骤中与一次读取结合起来才有意义。把 CQS 作为默认选择来遵循，并把每一个例外都当作一个有意为之、记录在案的决定：清楚地为它命名（`pop`、`takeNext`、`insertReturningId`），让调用者知道他们手里拿着的是一个命令。

## 相关模式

- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：把 CQS 应用于一个已有方法的重构手法。
- [命令查询职责分离](../命令查询职责分离/)：从 CQS 衍生出来的架构模式，拆分的是整个模型，而不是方法。
- [契约式设计](../契约式设计/)：Meyer 的方法，它依赖于断言中没有副作用的查询。
- [告诉而非询问](../告诉而非询问/)：把决策移进对象；两者互补，只是在命令的返回值上存在一点矛盾。
- [纯函数](../纯函数/)：函数式编程中的查询，完全没有副作用。
- [最小惊讶原则](../最小惊讶原则/)：一个会改变状态的 getter 是一个 API 所能做的最令人惊讶的事情之一。
- [幂等键](../幂等键/)：让调用者提供标识符，使创建命令无需返回它们。

## 参考文献与延伸阅读

- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。
- Martin Fowler，“CommandQuerySeparation”，martinfowler.com，2005 年。<https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Separate Query from Modifier”。
- Wikipedia，“Command-query separation”。<https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
- Greg Young，“CQRS Documents”，2010 年。
- Martin Fowler，“CQRS”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/CQRS.html>
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，2022 年，第 9.2.1 节“Safe Methods”。<https://www.rfc-editor.org/rfc/rfc9110>
- Eiffel Software，“Eiffel documentation”。<https://www.eiffel.org/documentation>
