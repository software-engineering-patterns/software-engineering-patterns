---
title: 回退
slug: 回退
category: resilience
kind: pattern
summary: 当一个操作失败时，返回一个预先准备好的替代结果，例如一个缓存的值、一个默认值或一次更简单的计算，而不是传播错误。
aliases:
  - 回退响应
  - 备用方案
  - Fallback Response
  - Plan B
tags:
  - fault-tolerance
  - distributed-systems
  - error-handling
related:
  - 断路器
  - 优雅降级
  - 超时
  - 重试
  - 故障转移
  - 静态稳定性
  - 特例
  - 旁路缓存
---
# 回退

## 概要

回退是当真正的答案无法获得时你所给出的答案。当一次调用失败、超时或被一个断路器拒绝时，调用者会返回一个它事先准备好的替代品：最后一个已知良好的值、一个合理的默认值、一个空的但有效的结果，或者一条更廉价路径的输出。用户得到了某种有用的东西，而失败被限制在局部。

## 别名

回退响应（Fallback response）、备用方案（Plan B）。Hystrix 把产生它的方法称为 `getFallback`。

## 意图

通过事先定义一个可以接受的替代结果是什么样子，并以一种系统其余部分可以识别的方式返回那个替代品，来遏制一个单一依赖的失败。

## 问题

一家在线商店的一个商品详情页面调用五个服务：目录、定价、库存、评价和推荐。一天傍晚，推荐服务开始超时。页面处理器一起等待所有五个调用，所以当推荐抛出异常时，整个页面返回了一个 `500`。客户无法看到一件商品，更不用说购买它了，就因为一个“你可能还喜欢”的轮播坏了。

错误处理在技术上是正确的：有东西失败了，而失败被报告了。它在商业上也是荒谬的。页面有一个清晰的重要性层级，而代码没有表达出它。没有人决定过页面在没有推荐的情况下应当做什么，所以默认的行为就变成了“什么都不工作”。

解决办法是针对每一个依赖显式地做出那个决定：没有推荐，就显示来自一个缓存列表的畅销商品；没有评价，就隐藏评价部分；没有实时库存，就显示“在结账时查看库存情况”；没有定价，就失败，因为显示一个错误的价格比什么都不显示更糟糕。

## 背景与制约因素

- **依赖会独立地失败。** 在一个有着好几个下游调用的服务中，大多数时候总有某个依赖处于降级状态。
- **用户看重部分的答案。** 一个没有轮播的页面远远好过一个错误页面。
- **有些数据永远不能被替代。** 一个陈旧的价格、一个默认的账户余额，或者一个猜测出来的授权决定，可能会造成真正的危害。
- **回退很少被演练。** 只在一次中断期间运行的代码，恰恰是在一次中断期间最不可能正常工作的代码。
- **回退也可能失败。** 一个调用另一个远程服务的回退，有着与原始调用同样的失败模式。
- **调用者需要知道。** 完全隐藏一次回退，会让系统在并不健康时看起来很健康，并且可能会污染缓存或下游的决策。

## 解决方案

包装对每一个非关键依赖的调用，使它在失败时返回一个替代品，而不是抛出异常。与产品负责人一起决定这个替代品，因为它更多的是一个业务决策，而不是一个技术决策。

常见的回退种类，大致按从最有用到最没用的顺序：

- **最后一个已知良好的值。** 提供最近一次成功响应的一个缓存副本，可能是陈旧的。适用于目录、配置和推荐。
- **静态的或预先计算的默认值。** 一个精选的畅销商品列表、一个默认的运送时间估计、一个通用的横幅。
- **更廉价的计算。** 用一个简单的基于规则的答案代替一个机器学习模型，或者用一个本地的近似值代替一次远程调用。
- **空的但有效的结果。** 一个空列表，常常被构建为一个[特例](../特例/)对象，使调用者可以在没有特殊处理的情况下渲染“没有推荐”。
- **推迟的动作。** 接受请求并稍后完成它，例如把一次支付或一封电子邮件排队。
- **以一个清晰的错误快速失败。** 对于必须正确的数据，正确的回退是一个显式的、描述清楚的失败。

参与者有：

- **调用者**：需要一个结果的代码。
- **主操作**：正常的路径，通常受到一个[超时](../超时/)的保护，并且常常受到一个[断路器](../断路器/)的保护。
- **回退提供者**：产生替代品。它应当是本地的、快速的，并且不会以与主操作同样的方式失败。
- **结果标记**：一个告诉调用者它得到的是真正的答案还是替代品的字段或类型。

回退是一种针对每一次调用的机制。[优雅降级](../优雅降级/)是决定哪些功能可以被削减的全系统策略，而回退是它的主要工具之一。[故障转移](../故障转移/)则又有所不同：它把同一个请求发送给同一个服务的一个冗余副本，期望得到一个完整的答案，而一个回退接受的是一个次一等的答案。

## 结构

```mermaid
flowchart TD
    A[Caller] --> B[Primary call with timeout]
    B -->|success| C[Store as last known good]
    C --> D[Return result, source: live]
    B -->|error, timeout, or circuit open| E{Last known good available and fresh enough?}
    E -->|yes| F[Return cached result, source: stale]
    E -->|no| G[Return static default, source: default]
```

调用者总是通过包装器进行调用。一次成功的调用会作为副作用刷新最后一个已知良好的副本，所以回退由正常的流量持续地维护着。在失败时，包装器会沿着一条短的替代品链往下走，并给结果打上它来自何处的标签。

## 示例

下面的辅助函数带着一个超时运行一个主操作，并沿着一条回退链往下走。每一个结果都携带着它的 `source`，使页面可以相应地进行渲染，而指标可以统计每一条路径被使用的频率。

```typescript
export type ResultSource = "live" | "stale" | "default";

export interface Sourced<T> {
  value: T;
  source: ResultSource;
  error?: unknown;
}

export interface FallbackOptions<T> {
  name: string;
  timeoutMs: number;
  lastKnownGood?: { get(): T | undefined; set(value: T): void };
  defaultValue: () => T;
  shouldFallback?: (error: unknown) => boolean;
  onFallback?: (name: string, source: ResultSource, error: unknown) => void;
}

export async function withFallback<T>(
  primary: (signal: AbortSignal) => Promise<T>,
  options: FallbackOptions<T>,
): Promise<Sourced<T>> {
  try {
    const value = await primary(AbortSignal.timeout(options.timeoutMs));
    options.lastKnownGood?.set(value);
    return { value, source: "live" };
  } catch (error) {
    if (options.shouldFallback && !options.shouldFallback(error)) throw error;

    const cached = options.lastKnownGood?.get();
    if (cached !== undefined) {
      options.onFallback?.(options.name, "stale", error);
      return { value: cached, source: "stale", error };
    }
    options.onFallback?.(options.name, "default", error);
    return { value: options.defaultValue(), source: "default", error };
  }
}

export class TtlCache<T> {
  private entry?: { value: T; storedAt: number };

  constructor(private readonly maxAgeMs: number, private readonly now: () => number = Date.now) {}

  get(): T | undefined {
    if (!this.entry || this.now() - this.entry.storedAt > this.maxAgeMs) return undefined;
    return this.entry.value;
  }

  set(value: T): void {
    this.entry = { value, storedAt: this.now() };
  }
}
```

这里是商品页面。推荐和评价有回退；定价则有意地没有。推荐回退到昨天的畅销商品，这是由一个部署步骤写入服务自己的打包文件中的，所以这个回退没有远程依赖。

```typescript
interface ProductSummary { sku: string; name: string; imageUrl: string }
interface Review { author: string; rating: number; text: string }
interface Price { amountCents: number; currency: string }

const BESTSELLERS: readonly ProductSummary[] = loadBundledBestsellers();
const recommendationCache = new Map<string, TtlCache<ProductSummary[]>>();

class HttpError extends Error {
  constructor(public readonly status: number) {
    super(`HTTP ${status}`);
  }
}

async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal });
  if (!response.ok) throw new HttpError(response.status);
  return (await response.json()) as T;
}

function cacheFor(sku: string): TtlCache<ProductSummary[]> {
  let cache = recommendationCache.get(sku);
  if (!cache) recommendationCache.set(sku, (cache = new TtlCache<ProductSummary[]>(6 * 60 * 60 * 1000)));
  return cache;
}

const logFallback = (name: string, source: ResultSource, error: unknown) =>
  metrics.increment("fallback_used_total", { dependency: name, source, error: String(error) });

async function loadProductPage(sku: string) {
  const [price, recommendations, reviews] = await Promise.all([
    // No fallback: a wrong price is worse than no page.
    getJson<Price>(`https://pricing.internal/v1/prices/${sku}`, AbortSignal.timeout(800)),
    withFallback(
      (signal) => getJson<ProductSummary[]>(`https://recs.internal/v1/similar/${sku}`, signal),
      {
        name: "recommendations",
        timeoutMs: 300,
        lastKnownGood: cacheFor(sku),
        defaultValue: () => BESTSELLERS.filter((p) => p.sku !== sku).slice(0, 8),
        onFallback: logFallback,
      },
    ),
    withFallback(
      (signal) => getJson<Review[]>(`https://reviews.internal/v1/products/${sku}/reviews`, signal),
      {
        name: "reviews",
        timeoutMs: 400,
        defaultValue: () => [],
        // A 404 means "no reviews yet", which is a real answer, not a failure.
        shouldFallback: (error) => !(error instanceof HttpError && error.status === 404),
        onFallback: logFallback,
      },
    ),
  ]);

  return {
    sku,
    price,
    recommendations: recommendations.value,
    recommendationsTitle: recommendations.source === "live" ? "You might also like" : "Popular right now",
    reviews: reviews.value,
    reviewsUnavailable: reviews.source !== "live",
  };
}

declare function loadBundledBestsellers(): ProductSummary[];
declare const metrics: { increment(name: string, labels: Record<string, string>): void };
```

注意当页面提供默认列表时，它是如何改变自己的措辞的，以及它显示的是“评价暂时不可用”，而不是“还没有评价”。回退是诚实的。在实践中，评价的一个 404 也会在到达 `withFallback` 之前被处理；这里的 `shouldFallback` 钩子展示了一个原则：并不是每一个错误都应当得到一个替代品。

## 何时使用

- 一个依赖丰富了一个响应，但对它的核心目的来说并不是必不可少的。
- 存在一个合理的替代品：最近的数据、一个精选的默认值、一个空状态，或者一次更廉价的计算。
- 一个部分的答案比一个错误能更好地服务用户或下游系统。
- 依赖位于一个断路器之后，而断路器在断开时需要有东西可以返回。
- 回退可以在本地产生，而不需要另一次可能以同样方式失败的网络调用。

## 何时不使用

- 对于一个错误的或陈旧的答案会造成危害的数据：结账时的价格、账户余额、授权和权限检查、医疗或安全数据。
- 当回退路径与主路径依赖于同样的基础设施（同一个数据库、网络或区域），使两者一起失败时。
- 当回退比主操作昂贵得多时，例如从一个缓存回退到一次完整的数据库扫描，这会把一次小的失败变成一次过载。
- 当没有人会注意到回退正在被使用时。无声的回退可能会运行好几个月，并掩盖真正的缺陷；如果你无法监控它，就优先选择一个清晰的错误。
- 作为一种逃避决定错误语义的方式。“在任何异常上都返回 null”是[错误隐藏](../错误隐藏/)，而不是一个回退。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在一个非关键依赖失败时让主要的体验保持正常 | 陈旧的或默认的数据可能会误导用户或下游系统 |
| 把失败遏制在局部，而不是让它级联 | 回退代码路径很少被演练，并且可能会腐化 |
| 自然地与断路器和超时搭配使用 | 增加了一种必须被设计、测试和监控的模式 |
| 让业务优先级在代码中变得显式 | 如果回退的使用没有被追踪和告警，可能会掩盖中断 |
| 当回退是一个缓存或常量时，常常很廉价 | 调用其他服务的回退会增加新的失败模式和负载 |

核心矛盾在于可用性与正确性之间。每一个回退都用正确的答案换取了一个可用的答案，而这种交换对于一个轮播来说没问题，对于一个余额来说则是危险的。Amazon 的 Builders' Library 更进一步，认为许多回退策略本身就是有风险的，因为它们很少被测试，并且恰恰在最糟糕的时刻改变系统的行为。它的建议是优先选择那种“回退”路径一直都在被演练的设计，例如总是从一个在本地刷新的副本提供服务。让回退保持简单、本地和可见，并拒绝为必须正确的数据添加回退。

## 实现要点

- **为被替代的结果打上标签。** 返回一个来源标记或一个特有的类型，使调用者、缓存和日志可以区分真实的结果与替代品。不要把回退的值当作新鲜的值写回共享的缓存中。
- **为陈旧性设定边界。** 决定一个最后已知良好的值可以有多老，并在超过那个时长之后转向默认值或一个错误。
- **让回退保持在本地。** 一个进行网络调用的回退需要它自己的超时和它自己的回退，而这条链会很快变长。优先使用常量、打包的数据和进程内的缓存。
- **持续地演练它们。** 在测试中、在[混沌工程](../混沌工程/)实验中，以及理想情况下在生产环境中通过一小部分流量或[演练日](../演练日/)演习来运行回退路径。
- **进行统计并告警。** 一个针对每一个依赖的回退使用情况的指标，常常是麻烦最早的迹象。
- **选择触发它的东西。** 超时、连接错误、`5xx` 响应以及断开的断路器应当触发一个回退；诸如 `400` 响应之类的调用者缺陷通常不应当触发。

## 已知应用

- Netflix Hystrix 让回退成为每一个命令中一等公民的一部分，与超时、舱壁和断路器并列。
- Resilience4j 和 Spring Cloud Circuit Breaker 让你可以把回退方法附加到被装饰的调用上。
- 面向 .NET 的 Polly 提供了一个可以与重试和断路器策略组合使用的回退策略。
- 内容分发网络可以在源站失败时使用 `stale-if-error` 缓存指令提供陈旧的缓存内容。

## 相关模式

- [断路器](../断路器/)：决定何时停止调用一个依赖；回退决定转而返回什么。
- [优雅降级](../优雅降级/)：回退逐个调用地实现的全系统策略。
- [超时](../超时/)：把挂起变成可以触发一个回退的失败。
- [重试](../重试/)：先再次尝试主操作；回退是在重试用尽或不合适时所发生的事情。
- [故障转移](../故障转移/)：切换到一个冗余的副本以获得一个完整的答案，而不是接受一个次一等的答案。
- [静态稳定性](../静态稳定性/)：把系统设计成依靠现有的状态继续工作，减少了对回退模式的需求。
- [特例](../特例/)：空的但有效的回退结果的一种方便的形态。
- [旁路缓存](../旁路缓存/)：最后已知良好的值的一个常见来源。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Netflix，Hystrix wiki，“How it Works”，包括回退的语义。<https://github.com/Netflix/Hystrix/wiki/How-it-Works>
- Jacob Gabrielson，“Avoiding fallback in distributed systems”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Polly 文档，“Fallback resilience strategy”。<https://www.pollydocs.org/strategies/fallback.html>
- Microsoft，“Circuit Breaker pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- AWS Well-Architected Framework，Reliability Pillar，“REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies”。<https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- M. Nottingham，RFC 5861，“HTTP Cache-Control Extensions for Stale Content”，2010 年。<https://www.rfc-editor.org/rfc/rfc5861>
