---
title: 错误隐藏
slug: 错误隐藏
category: anti-patterns
kind: anti-pattern
summary: 代码捕获了一个错误，然后丢弃它、用一个默认值掩盖它，或者用一个更含糊的错误替换它，于是失败一直不被注意，直到它在某个遥远的地方浮现出来。
aliases:
  - 错误隐藏
  - 吞掉错误
  - 吞掉异常
  - 静默失败
  - 宝可梦式异常处理
  - Error swallowing
  - Exception swallowing
  - Silent failure
  - Pokemon exception handling
tags:
  - error-handling
  - exceptions
  - observability
  - reliability
  - debugging
related:
  - 快速失败
  - 任其崩溃
  - 用异常控制流程
  - 结果类型
  - 异常跟踪
  - 结构化日志
  - 空对象模式
  - 回调地狱
---
# 错误隐藏

## 概要

错误隐藏是捕获一次失败，然后让它消失：一个空的 `catch` 块，一个返回 `null` 或一个默认值的 `catch`，一行没有人读的日志后面接着一切照旧，或者一次丢掉了原始原因的重新抛出。代码看起来很健壮，因为它从不崩溃，但失败并没有消失。它之后会以缺失的数据、错误的总额或一位顾客的投诉的形式出现，远离导致它的那一行代码，并且没有留下任何证据。

## 别名

吞掉错误（error swallowing）或吞掉异常（exception swallowing），这是代码评审中最常见的名称。静默失败（silent failure），描述的是其效果。“宝可梦式异常处理”（“全都抓到手”）是对不加区分地捕获每一种异常类型的民间叫法，这是最常见的形式之一。Wikipedia 以[错误隐藏](https://en.wikipedia.org/wiki/Error_hiding)为题记录了这个反模式。

## 症状

- **空的 catch 块。** `catch {}`、`catch (e) { /* ignore */ }`，或者在一个 Promise 上的 `.catch(() => {})`。
- **深藏在代码中的全捕获处理程序。** 一个包裹着整个函数体的 `try`，它捕获每一种错误类型并继续执行，而不是捕获一种特定的、预期中的失败。
- **失败时返回的默认值。** 从一个 `catch` 中 `return []`、`return 0` 或 `return null`，于是调用方无法区分“没有数据”和“数据库宕机了”。
- **记录日志然后继续。** `console.error(e)` 后面接着与成功时相同的代码路径，而且常常处于一个在生产环境中被过滤掉的日志级别。
- **丢失的原因。** 在一个忽略了原始错误的 `catch` 内部 `throw new Error("Something went wrong")`，于是栈追踪和消息都消失了。
- **无法重现的缺陷。** 报告说“有时候发票总额是零”，而日志或错误跟踪器中没有任何东西能够解释它。
- **永远是绿色的仪表盘。** 当顾客在投诉时，错误率却保持平稳，因为错误从未到达它们会被计数的地方。

## 成因

- **让编译器或 linter 停止抱怨。** Java 中的受检异常，或者一条禁止未处理的 Promise 拒绝的规则，促使人们添加能让警告安静下来的最小的处理程序。
- **对崩溃的恐惧。** “页面绝不能出错”变成了“页面绝不能显示一个错误”，而这是一个不同的、危险的需求。
- **不知道该拿这个错误怎么办。** 一个底层函数无法决定一次失败是否是致命的，所以它默认地决定它不是。
- **留了下来的临时代码。** 一个在调试或演示期间添加的 `catch {}`，带着一个比它的作者存在得更久的 TODO。
- **混淆了预期的和意外的失败。** “未找到顾客”是一个预期中的结果，值得一个返回值；“连接被拒绝”是一个故障，值得被传播出去。以同样的方式对待两者会隐藏第二种。
- **乐观的默认值。** 返回一个空列表在当时感觉无害，而没有考虑谁会根据这个空列表采取行动。

## 后果

- **损坏的数据。** 一次被吞掉的失败的写入，会让系统处于一个没有人想要的状态，而之后的步骤会在它的基础上继续构建。
- **下游的错误决定。** 一个在出错时返回 0 的定价服务不会崩溃；它会把所有东西都免费卖掉。
- **漫长而昂贵的调试。** 症状在时间和地点上都出现在远离原因的地方。没有原始的错误，工程师们只能靠猜测来重建事件。
- **丢失的可观测性。** 错误跟踪、警报和错误预算都依赖于错误是可见的。被隐藏的错误让一个正在失败的系统看起来很健康。
- **安全暴露。** 被吞掉的授权或验证失败可能会让本应被拒绝的请求通过。
- **对代码的信任被侵蚀。** 一旦团队发现了一个静默的 catch，每一个无法解释的缺陷都会变成“也许又是一个”，而对系统的信心就会下降。

## 示例

一个订阅计费作业在每个周期开始时向顾客收费。每一个辅助函数都“处理”了它的错误，使这批任务永远不会停止。

```typescript
interface Subscription { id: string; customerId: string; planId: string; periodStart: Date }
interface Plan { id: string; monthlyPriceCents: number }

declare const db: {
  activeSubscriptions(): Promise<Subscription[]>;
  plan(id: string): Promise<Plan>;
  recordInvoice(subscriptionId: string, amountCents: number, chargeId: string | null): Promise<void>;
};
declare const payments: { charge(customerId: string, cents: number): Promise<{ id: string }> };
declare const tax: { rateFor(customerId: string): Promise<number> };

async function priceFor(sub: Subscription): Promise<number> {
  try {
    const plan = await db.plan(sub.planId);
    const rate = await tax.rateFor(sub.customerId);
    return Math.round(plan.monthlyPriceCents * (1 + rate));
  } catch {
    return 0; // "safe" default
  }
}

async function chargeCustomer(customerId: string, cents: number): Promise<string | null> {
  try {
    return (await payments.charge(customerId, cents)).id;
  } catch (e) {
    console.log("charge problem", e);
    return null;
  }
}

export async function runBilling(): Promise<void> {
  const subs = await db.activeSubscriptions();
  for (const sub of subs) {
    try {
      const amount = await priceFor(sub);
      const chargeId = await chargeCustomer(sub.customerId, amount);
      await db.recordInvoice(sub.id, amount, chargeId);
    } catch {
      // keep the batch going
    }
  }
}
```

沿着这段代码追踪一个糟糕的夜晚。税费服务超时了二十分钟。`priceFor` 在那段时间内为每一个订阅返回 0，`chargeCustomer` 乐呵呵地收取 0 分钱（或者网关拒绝了它，而代码记录了 `null`），然后 `recordInvoice` 为什么都没有收到的情况写下了一张已支付的发票。作业成功退出。监控显示没有错误。财务部门在月底发现了这个缺口，而如果不重放日志，没有人能知道哪些顾客受到了影响，而日志中只在调试级别包含了“charge problem”。

## 重构后的方案

原则很简单：只在你能够对一个错误做些有意义的事情的地方处理它，并让其他一切带着完整的上下文向上传递到一个能够处理它的地方。在实践中，这意味着几个具体的习惯。

**把预期的结果与故障区分开来。** 把预期的结果（卡被拒绝、顾客没有套餐）建模为值，使用一个[结果类型](../结果类型/)或一个可辨识联合。让意外的故障（超时、缺陷）作为异常传播出去。

**狭窄地捕获。** 捕获你所预期的、并且知道如何处理的那个特定的错误，然后重新抛出其他一切。

**保留原因。** 当你为了添加上下文而包装一个错误时，用 ES2022 的 `cause` 选项传递原始的错误。

**在边界处决定失败策略。** 批处理循环是唯一一个知道一个失败的订阅是否应当让这次运行停止的地方。它以一种会有人看到的方式记录每一次失败，并在有任何失败发生时报告一个整体的失败。

```typescript
// Thrown by our payment gateway adapter when the processor declines the card.
export class CardDeclinedError extends Error {
  constructor(readonly customerId: string, readonly reason: string) {
    super(`card declined for ${customerId}: ${reason}`);
    this.name = "CardDeclinedError";
  }
}

type ChargeOutcome =
  | { kind: "charged"; chargeId: string }
  | { kind: "declined"; reason: string };

async function priceFor(sub: Subscription): Promise<number> {
  // No catch: if pricing fails, the amount is unknown, and guessing is worse than stopping.
  const [plan, rate] = await Promise.all([db.plan(sub.planId), tax.rateFor(sub.customerId)]);
  return Math.round(plan.monthlyPriceCents * (1 + rate));
}

async function chargeCustomer(customerId: string, cents: number): Promise<ChargeOutcome> {
  try {
    const { id } = await payments.charge(customerId, cents);
    return { kind: "charged", chargeId: id };
  } catch (err) {
    if (err instanceof CardDeclinedError) return { kind: "declined", reason: err.reason };
    throw new Error(`payment gateway failed for customer ${customerId}`, { cause: err });
  }
}

interface BillingReport { charged: number; declined: string[]; failed: { subscriptionId: string; error: unknown }[] }

export async function runBilling(log: (event: string, data: object) => void): Promise<BillingReport> {
  const report: BillingReport = { charged: 0, declined: [], failed: [] };
  for (const sub of await db.activeSubscriptions()) {
    try {
      const amount = await priceFor(sub);
      const outcome = await chargeCustomer(sub.customerId, amount);
      if (outcome.kind === "declined") {
        report.declined.push(sub.id); // expected: dunning emails handle it
        continue;
      }
      await db.recordInvoice(sub.id, amount, outcome.chargeId);
      report.charged++;
    } catch (error) {
      // Unexpected fault: record it loudly, keep billing others, fail the run at the end.
      report.failed.push({ subscriptionId: sub.id, error });
      log("billing.subscription_failed", { subscriptionId: sub.id, error: String(error), cause: String((error as Error).cause) });
    }
  }
  return report;
}

// Usage in the scheduled job entry point
const report = await runBilling((event, data) => console.error(JSON.stringify({ event, ...data })));
if (report.failed.length > 0) {
  throw new Error(`billing run finished with ${report.failed.length} failures`); // pages someone
}
```

现在，一次税费服务故障会产生一组被清晰标识出来的失败的订阅、零张错误的发票、错误跟踪器中的一个错误，以及一个会有人在同一天早上查看的失败的作业。被拒绝的卡是一个正常的业务结果，它们作为数据流过，不会呼叫任何人。

几个相关的习惯会有所帮助：

- **把错误发送到一个[异常跟踪](../异常跟踪/)服务**，并用[结构化日志](../结构化日志/)记录它们，使它们可以被搜索和计数。
- **安装最后一道防线的处理程序**（Node.js 中的 `process.on("unhandledRejection")`，用户界面中的一个全局错误边界），它们会报告错误，然后退出或显示一个错误，而不是忽略它。
- **用 lint 规则禁止空的 catch。** ESLint 的 `no-empty` 规则和 typescript-eslint 的 `no-floating-promises` 会标记出最常见的形式。
- **在测试中让异常情况大声地表现出来。** 对于每一个依赖，编写一个让它失败的测试，并断言这次失败对调用方是可见的。

当对一个意外故障的正确反应是停下来时，就停下来：在检测到的那一点上[快速失败](../快速失败/)，而在有监督者的系统中，[任其崩溃](../任其崩溃/)，然后从一个已知的良好状态重新启动。

## 何时使用

在少数几种狭窄的情况下，忽略或替换一个错误是一个合理的、有意为之的选择，只要这个决定是明确的、局部的，并且有注释说明：

- **尽力而为的副作用。** 未能记录一个分析事件或预热一个缓存，不应当让一次结账失败。捕获它，在一个指标中对它计数，然后继续前进。
- **一个有着真实含义的、有文档记录的后备方案。** 当推荐服务宕机时显示缓存的推荐，是一个产品决定，而不是一个被隐藏的错误，这是一个[空对象模式](../空对象模式/)或一个[断路器](../断路器/)中的后备方案的工作。
- **错误处理期间的清理。** 当你已经在传播另一个错误时，如果关闭一个文件或释放一个锁失败了，那么记录这个次要的失败并保留主要的那个是正确的。
- **预期中的、无害的情况。** 删除一个已经不存在的临时文件，在那里“未找到”正是所期望的最终状态。

在所有这些情况下，都要捕获特定的错误，而不是所有的错误，并留下痕迹。

## 何时不使用

- **当你在出错时返回的值将被用于一个决定或计算时。** 一个零价格或一个空的权限列表比一次崩溃更糟糕。
- **当操作会写入数据时。** 被吞掉的写入失败会导致静默的数据损坏。
- **当你捕获每一种错误类型时。** 一个宽泛的捕获会隐藏诸如类型错误和空指针解引用之类没有人预料到的缺陷。
- **当代码远离任何能够采取行动的人时。** 底层的辅助函数应当让故障传播到一个知道策略的边界。
- **当涉及安全检查时。** 认证、授权和验证的失败绝不能默认为“允许”。
- **当唯一的处理是在一个被生产环境过滤掉的级别上记录日志时。** 那是多了几个步骤的隐藏。

## 相关模式

- [快速失败](../快速失败/)：相反的立场，在出现意外故障的第一个迹象时就停下来。
- [任其崩溃](../任其崩溃/)：Erlang 的方法，进程大声地失败，然后由监督者进行恢复。
- [用异常控制流程](../用异常控制流程/)：对异常的一种不同的误用；那一种把异常用于正常的结果，而错误隐藏丢弃了真正的故障。它们常常一起出现。
- [结果类型](../结果类型/)：一种把预期中的失败建模为值、使它们被明确处理的方式。
- [异常跟踪](../异常跟踪/)和[结构化日志](../结构化日志/)：让错误变得可见而不是被隐藏的可观测性。
- [空对象模式](../空对象模式/)：一种正当的、明确的默认值，它不同于为了隐藏一次失败而返回的 `null`。
- [回调地狱](../回调地狱/)：深度嵌套的回调让人很容易在不知不觉中丢掉一个错误参数。

## 参考文献与延伸阅读

- Wikipedia，“Error hiding”。<https://en.wikipedia.org/wiki/Error_hiding>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Don't ignore exceptions”这一条目直接讨论了空的 catch 块。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。“Dead programs tell no lies”这一主题主张尽早崩溃，而不是在一个未知的状态中继续运行。
- Jim Shore，“Fail Fast”，载于 *IEEE Software*，第 21 卷第 5 期，2004 年。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。由 Michael Feathers 撰写的错误处理一章，涵盖了用异常提供上下文。
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。稳定性模式，以及没有人能看见的失败所带来的运维成本。
- Microsoft Learn，“Best practices for exceptions”。<https://learn.microsoft.com/en-us/dotnet/standard/exceptions/best-practices-for-exceptions>
- Wikipedia，“Exception handling”。<https://en.wikipedia.org/wiki/Exception_handling>
