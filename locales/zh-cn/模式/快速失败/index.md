---
title: 快速失败
slug: 快速失败
category: principles
kind: principle
summary: 尽可能早地检测到错误，并以清晰、可见的失败停下来，而不是在一种不良的状态下继续运行。
aliases:
  - 及早崩溃
  - Fail-fast
  - Crash early
tags:
  - error-handling
  - assertions
  - debugging
  - reliability
related:
  - 错误隐藏
  - 契约式设计
  - 任其崩溃
  - 稳健性原则
  - 解析-而非验证
  - 断路器
  - 故障安全默认
  - 引入断言
---
# 快速失败

## 概要

快速失败（Fail Fast）的意思是，当你的代码检测到某些东西不对时，它就在那里停下来并大声地报告，而不是去猜测、替换一个默认值或者继续运行。一个紧挨着其成因、带有精确消息的失败，只需要几分钟就能修复。同样的缺陷，如果在几个小时之后，以损坏的数据或三个模块之外的一个奇怪症状的形式被发现，可能要花上好几天。快速失败并不会减少你写出的缺陷数量；它让发现缺陷变得便宜。

## 表述

Jim Shore 在他 2004 年发表于 *IEEE Software* 的专栏文章“Fail Fast”中这样描述它：当问题发生时，一个快速失败的系统会立即且明显地失败。他把它与“缓慢失败”进行对比：软件自动地绕过一个问题，继续运行，然后在之后以奇怪的方式失败。

*The Pragmatic Programmer* 把一条密切相关的提示表述为“及早崩溃”（Crash Early）：一个死掉的程序通常比一个残废的程序造成的破坏要小得多。

## 起源

这个术语来自系统设计，在那里，一个[快速失败系统](https://en.wikipedia.org/wiki/Fail-fast_system)是指在其接口处立即报告失败、而不是试图继续一个可能有缺陷的过程的系统。Jim Gray 在 1980 年代于 Tandem 公司所做的关于容错系统的工作就建立在这一点之上：在检测到内部错误时干净利落地停下来的组件，让系统的其余部分可以检测到这次失败并接管工作。

Shore 2004 年的专栏文章发表在 *IEEE Software* 中由 Martin Fowler 主持的“Design”栏目里，它把这个思想带进了日常的应用程序代码。他贯穿始终的例子是一个从配置文件中读取 `maxConnections` 设置的方法。“稳健”的版本在属性缺失时返回默认值 10。如果配置文件中的一个拼写错误让真正的设置被隐藏了，系统就会悄悄地以错误的值运行，而几周之后才有人以一次神秘的性能下降的形式发现它。快速失败的版本会抛出一个指出该属性和该文件的异常，于是在系统启动的那一刻拼写错误就被发现了。Shore 接着论证，[断言](https://en.wikipedia.org/wiki/Assertion_(software_development))是关键的工具，它们的消息应当包含修复问题所需的信息，并且应当有一个全局的错误处理器在顶层捕获失败，使快速失败不意味着给用户带来一次不友好的崩溃。

这个思想出现在许多其他地方：Java 的“快速失败”迭代器，它在迭代期间集合被修改时抛出 `ConcurrentModificationException`，而不是返回不可预测的结果；Bertrand Meyer 的[契约式设计](../契约式设计/)，在那里，违反前置条件会在破坏契约的那次调用处停止执行；以及下文将讨论的 Erlang 的“任其崩溃”哲学。

## 解释

每一个缺陷都有一个成因和一个症状。两者之间在时间上和代码上的距离，决定了这个缺陷有多难修复。快速失败缩短了这段距离。

想一想当代码“宽容”时会发生什么。一个函数在期待一个客户 ID 的地方收到了 `undefined`，于是它使用一个空字符串。这个空字符串流进了一个不返回任何行的查询，于是一份报表显示该客户的收入为零。一位财务分析师在一周之后注意到了这一点。没有人能从这份报表中看出，是十几个服务中的哪一个产生了这个空 ID。如果第一个函数抛出了 `TypeError: customerId is required (order 8812, source: import job)`，修复办法就会一目了然，并且立竿见影。

快速失败包括几个部分：

- **在边界处检查假设。** 在启动时校验配置，在公开的入口处校验参数，在外部数据到达时校验它。
- **对于表明存在缺陷或错误配置的情况，优先使用异常，而不是悄无声息的默认值。**
- **让非法状态不可能出现，或者能被立即检测到。** 拒绝构建无效对象的构造函数可以永久地实现快速失败。
- **为必须修复它的人编写消息。** 包含值、预期和上下文。调用栈已经告诉了你位置。
- **在顶层捕获，而不是在中间。** 每一个请求、作业或消息都有一个顶层处理器，它记录失败，返回一个干净的错误，并让进程继续为其他工作服务。

快速失败针对的是缺陷和无效状态，而不是每一条不愉快的路径。一位顾客输入一张过期的卡，是一个预期之中的业务结果；返回一个结果，并显示一条有帮助的消息。一个值为 `NaN` 的付款金额到达扣款代码，则是一个缺陷；停下来。

把这条原则与借用这个说法的运行时弹性模式区分开来也是值得的。[断路器](../断路器/)通过拒绝对一个已知宕机的依赖的调用来“快速失败”；那是为了在故障期间节省资源，而不是为了暴露缺陷。[任其崩溃](../任其崩溃/)是一种 Erlang 架构，在那里崩溃的进程会被监督者重新启动；它依赖于在每个进程内部快速失败，并在其周围增加了一个恢复结构。

## 示例

一个计费服务在启动时需要配置，并计算发票明细行。缓慢失败的版本看起来很友好。

```typescript
// Fails slowly: every problem is papered over.
const config = {
  taxRate: Number(process.env.TAX_RATE) || 0,          // typo in env var => no tax charged
  currency: process.env.CURRENCY ?? "USD",
  paymentApiUrl: process.env.PAYMENT_API_URL ?? "",    // empty => every charge fails later
};

function lineTotalCents(unitPriceCents: number, quantity: number): number {
  return Math.round(unitPriceCents * (quantity || 1) * (1 + config.taxRate)); // 0 quantity becomes 1
}
```

如果 `TAX_RATE` 在一份部署清单中被拼错了，服务照样启动，通过它的健康检查，并在一个月里不含税地向顾客收费。一个为零的数量，本来标志着上游存在一个缺陷，却悄悄地变成了一。

快速失败的版本在边缘处一次性地检查所有东西，用的消息直接指向修复办法。

```typescript
class ConfigurationError extends Error {
  override name = "ConfigurationError";
}

function assert(condition: unknown, message: () => string): asserts condition {
  if (!condition) throw new Error(`Assertion failed: ${message()}`);
}

function requireEnv(env: Record<string, string | undefined>, key: string): string {
  const value = env[key];
  if (value === undefined || value.trim() === "") {
    throw new ConfigurationError(`Missing required environment variable ${key}`);
  }
  return value;
}

interface BillingConfig {
  readonly taxRate: number;
  readonly currency: "USD" | "EUR";
  readonly paymentApiUrl: URL;
}

function loadBillingConfig(env: Record<string, string | undefined>): BillingConfig {
  const rawRate = requireEnv(env, "TAX_RATE");
  const taxRate = Number(rawRate);
  if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 0.5) {
    throw new ConfigurationError(`TAX_RATE must be a number between 0 and 0.5, got "${rawRate}"`);
  }

  const currency = requireEnv(env, "CURRENCY");
  if (currency !== "USD" && currency !== "EUR") {
    throw new ConfigurationError(`CURRENCY must be USD or EUR, got "${currency}"`);
  }

  let paymentApiUrl: URL;
  try {
    paymentApiUrl = new URL(requireEnv(env, "PAYMENT_API_URL"));
  } catch (cause) {
    throw new ConfigurationError("PAYMENT_API_URL is not a valid URL", { cause });
  }

  return Object.freeze({ taxRate, currency, paymentApiUrl });
}

function lineTotalCents(config: BillingConfig, unitPriceCents: number, quantity: number): number {
  assert(Number.isSafeInteger(unitPriceCents) && unitPriceCents >= 0,
    () => `unitPriceCents must be a non-negative integer, got ${unitPriceCents}`);
  assert(Number.isSafeInteger(quantity) && quantity > 0,
    () => `quantity must be a positive integer, got ${quantity}`);
  return Math.round(unitPriceCents * quantity * (1 + config.taxRate));
}

// Startup: refuse to run with bad configuration.
declare const env: Record<string, string | undefined>;
declare function startServer(config: BillingConfig): void;

let config: BillingConfig;
try {
  config = loadBillingConfig(env);
} catch (error) {
  console.error(`Billing service cannot start: ${(error as Error).message}`);
  throw error; // the deployment fails its readiness check; the old version keeps serving
}
startServer(config);

// Per request: a top-level handler turns a defect into a clean 500 and an alert.
async function handleInvoiceRequest(run: () => Promise<unknown>): Promise<{ status: number; body: unknown }> {
  try {
    return { status: 200, body: await run() };
  } catch (error) {
    console.error("invoice request failed", error); // reported to exception tracking
    return { status: 500, body: { error: "internal_error" } };
  }
}
```

拼错的 `TAX_RATE` 现在会在第一分钟就叫停部署上线，并给出一条指出该变量的消息。一个为零的数量会在接收它的那一行抛出异常，消息中带有这个值。而且因为失败在每个请求的顶层被捕获一次，一个糟糕的请求会返回一个干净的错误，而服务则继续处理其他请求。

## 何时使用

- 在启动时加载配置、密钥和特性开关时。
- 公开的函数和构造函数，在那里无效的参数表明调用者存在一个缺陷。
- 领域对象内部的不变式：一个负数余额、一个没有明细行的订单、一次本应不可能的状态转换。
- 开发和测试环境，在那里每一次尽早的失败都是一份廉价的缺陷报告。
- 数据管道，在那里一条坏记录悄无声息地传播，可能会损坏下游的数据表。
- 并发代码，在那里检测到不一致之后继续运行，可能会造成极难重现的破坏。

## 何时不使用

- 预期之中的业务结果，例如一张被拒的卡、一件缺货的商品或者一次失败的登录。把它们建模为结果，而不是崩溃。
- 来自不受信任的用户的输入，在那里你应当进行校验并给出有帮助的响应，而不是抛出一个未处理的错误。（尽早校验对于这个请求来说仍然是快速失败；只不过它以一个 400 结束，而不是一次崩溃。）
- 安全攸关的控制回路，在那里停下来比在降级模式下继续运行更危险；使用[故障安全默认](../故障安全默认/)和[优雅降级](../优雅降级/)。
- 那些失败不应当拖垮核心路径的可选功能，例如结账页面上的推荐。用一个[回退](../回退/)把它们包容起来。
- 与许多你无法修复的外部实现进行互操作时，对于非关键字段，[稳健性原则](../稳健性原则/)和[容错读取者](../容错读取者/)可能更合适。

## 应用该原则

1. **在启动时校验配置**，如果配置有误就拒绝启动。让你的就绪检查依赖于它。
2. **守护公开的入口**，使用清晰的参数检查，对目前隐含的假设使用[引入断言](../引入断言/)。
3. **在边界处解析为精确的类型**（[解析-而非验证](../解析-而非验证/)），使无效的数据无法越过它而存在。
4. **永远不要吞掉异常。** 一个空的 `catch` 块就是[错误隐藏](../错误隐藏/)，与这条原则恰恰相反。
5. **编写可以据之行动的消息**：值、预期，以及足以定位来源的上下文。
6. **为每一个请求、作业或消息安装一个顶层处理器**，由它记录日志、报告给异常追踪系统，并返回一个干净的错误。
7. **测试失败路径。** 一个在测试中从未触发过的检查，是一个你不知道它是否有效的检查。

## 误用与局限

最常见的误用是因为一个糟糕的请求而让整个进程崩溃。快速失败应当停止的是碰到缺陷的那个工作单元，而不是每一个正在进行中的工作单元。这就是顶层处理器之所以重要的原因。

第二种是把用户的失误当作缺陷。因为一位用户在电话号码字段中输入了字母就抛出一个未处理的异常，是在错误的地方快速失败。进行校验，作出解释，让他们重试。

第三种是断言造成的噪音。检查每一个琐碎的条件会让代码杂乱，并把重要的检查淹没。去断言那些之后很难诊断的东西，而不是类型系统已经保证了的东西。

最后，在生产环境中，有时你希望快速失败并继续前进：大声地报告这个异常情况，隔离受影响的条目，然后继续处理其余的部分。这仍然是这条原则，只要失败是可见的，并且没有任何东西带着损坏的状态继续前进。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 缺陷在靠近其成因的地方浮现，所以修复它们很便宜 | 可见的失败更多，尤其是在早期 |
| 防止损坏的数据扩散 | 一次范围划定不当的失败可能会拖垮超出应有范围的东西 |
| 错误配置在部署时就被发现，而不是由顾客发现 | 需要一个顶层的处理策略来保护用户 |
| 断言在代码中记录了假设 | 过多的检查让代码杂乱，并会轻微地拖慢热点路径 |
| 建立起对一个运行中的系统处于有效状态的信心 | 可能与同马虎的外部对等方进行互操作相冲突 |

核心矛盾在于短期的可用性与长期的正确性之间。在出错之后继续运行，让事情在今天得以运转，却会在之后以更难诊断、代价更高的方式失败。立即停下来，代价是现在就有一次可见的失败。小心地选择范围：让包含该缺陷的最小工作单元失败，在顶层捕获它，并让这次失败无法被忽视。

## 相关模式

- [错误隐藏](../错误隐藏/)：吞掉错误的反模式，快速失败的存在就是为了防止它。
- [契约式设计](../契约式设计/)：前置条件和不变式是具有形式化基础的快速失败检查。
- [任其崩溃](../任其崩溃/)：一种建立在每个进程内部快速失败之上、并增加了受监督的重启的架构。
- [稳健性原则](../稳健性原则/)：相反的本能，容忍不完美的输入；调和两者的办法是只在含义无关紧要的地方保持宽容。
- [解析-而非验证](../解析-而非验证/)：把边界检查变成类型，使无效的数据无法继续传播。
- [断路器](../断路器/)：一种针对已知宕机的依赖进行快速失败的弹性模式，是同一个说法的另一种含义。
- [故障安全默认](../故障安全默认/)：当出了问题时，朝着安全的方向拒绝或停止。
- [引入断言](../引入断言/)：把一个隐含的假设变成一个显式的、快速失败的检查的重构手法。

## 参考文献与延伸阅读

- Jim Shore，“Fail Fast”，*IEEE Software*，2004 年 9/10 月。<https://martinfowler.com/ieeeSoftware/failFast.pdf>
- David Thomas 和 Andrew Hunt，*The Pragmatic Programmer: Your Journey to Mastery*，二十周年纪念版，Addison-Wesley，2019 年。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。
- Jim Gray，“Why Do Computers Stop and What Can Be Done About It?”，Tandem Technical Report 85.7，1985 年。
- Joe Armstrong，“Making reliable distributed systems in the presence of software errors”，博士论文，斯德哥尔摩皇家理工学院，2003 年。<https://www.erlang.org/download/armstrong_thesis_2003.pdf>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Oracle，Java SE 文档，“ConcurrentModificationException”。<https://docs.oracle.com/javase/8/docs/api/java/util/ConcurrentModificationException.html>
- Wikipedia，“Fail-fast system”。<https://en.wikipedia.org/wiki/Fail-fast_system>
