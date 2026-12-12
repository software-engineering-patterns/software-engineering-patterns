---
title: 暗发布
slug: 暗发布
category: devops
kind: pattern
summary: 在生产环境中针对真实的用户请求运行新的后端行为，而不向任何人展示它的结果，使你可以在公开上线之前度量它的负载、性能和正确性。
aliases:
  - 暗上线
  - 暗发布
  - Dark Launching
  - Dark Release
tags:
  - deployment
  - release-engineering
  - capacity-planning
  - risk-reduction
related:
  - 功能开关
  - 流量镜像
  - 金丝雀发布
  - 蓝绿部署
  - 抽象分支
  - 持续交付
  - 应用指标
  - 基于主干的开发
---
# 暗发布

## 概要

暗发布把新的功能交付到生产环境中，并由真实的用户流量来调用它，但隐藏它的输出：用户得到的体验和之前完全一样，而新的代码路径在幕后运行。你在任何人能够看到它之前很久，就了解到这个功能在真实的负载、真实的数据之下表现如何。当数字看起来没有问题时，你再打开可见的那一部分。

## 别名

暗上线（Dark Launching）、暗发布（Dark Release）。有些团队说“以影子模式上线”，这与[流量镜像](../流量镜像/)有所重叠；下面会说明其中的区别。

## 意图

把一个新功能的运维风险（负载、延迟、失败、数据正确性）与暴露它的产品风险分离开来，并在用户不受影响的情况下，用生产流量首先消除运维风险。

## 问题

一家网上零售商计划在结账页面上添加“购买了此商品的顾客还购买了”的推荐。推荐引擎是一个新的服务，它会查询一个大型模型和一个产品图。在负载测试中，它轻松地处理了每秒 2,000 个请求。但是没有人知道真实的结账流量的形状：促销期间的突发、包含 80 件商品的购物车所构成的长尾、来自拥有不寻常商品目录的批发账户的购物车所占的比例。如果结果发现引擎让结账增加了 400 毫秒，或者在黑色星期五的高峰时崩溃了，零售商就会在最糟糕的时刻、当着顾客的面发现这一点，而市场团队已经宣布了这个功能。

团队可以运行更多的合成[负载测试](https://en.wikipedia.org/wiki/Load_testing)，但合成的流量总会漏掉一些东西。他们可以发布给一小部分用户，但那样的话，那些用户就会看到一个测试了一半的功能。他们想要的是真实的流量，而没有真实的暴露。

## 背景与制约因素

- **真实的流量是最好的负载测试。** 它的组成、它的突发和它的数据都无法被忠实地合成。
- **暴露会造成承诺。** 一旦用户看到了一个功能，移除它就是一个产品决定，而不是一个技术决定。
- **新的路径要耗费资源。** 在后台调用它会消耗调用方和新服务中的容量，而这个成本恰恰就是你想要度量的东西。
- **用户的路径不能变慢。** 暗调用不能给触发它的那个请求增加延迟或失败。
- **副作用是危险的。** 如果新的代码会写入数据、发送电子邮件或者从银行卡上扣款，不可见地运行它可能会造成非常可见的伤害。
- **市场和工程的时间线各不相同。** 代码在上线日期之前很久就准备好了；公开的宣布是一个单独的事件。

## 解决方案

把新的代码部署到生产环境中，并从现有的请求路径中调用它，但丢弃或悄悄地记录它的结果，而不是展示它。用一个[功能开关](../功能开关/)来控制这个调用，使你可以把触发暗路径的请求比例从 1% 逐步提高到 100%，并在它造成麻烦时立即把它关闭。度量关于暗路径的一切：延迟、错误率、调用方和被调用方的资源使用，以及在可能的情况下，它的结果是否正确。当数字让你满意时，再添加面向用户的那一部分。Martin Fowler 的描述建议最后再构建那个可见的部分，放在一个拱心石接口（Keystone Interface）之后：一个最终的界面部件，一旦添加，就会让已经在运行的功能变得可见。

参与者有：

- **现有的请求路径**：像以前一样为用户提供服务，并且仍然是响应的事实来源。
- **暗路径**：新的功能，用真实的输入来调用。
- **开关**：按请求决定是否调用暗路径，以及以什么样的采样率调用。
- **隔离包装器**：异步地或者在一个严格的时间限制之内运行暗调用，捕获它的所有错误，并抑制它的副作用。
- **遥测**：记录暗路径的行为，并可选地把它的结果与现有路径的结果进行比较。

它与相邻的模式有何不同：

- **[功能开关](../功能开关/)**是一种机制；暗发布是它的一种用法，其中开关控制的是调用，而不是可见性。
- **[流量镜像](../流量镜像/)**在网络层把请求复制到一个单独的部署，并丢弃它的响应。暗发布发生在应用之内，由应用选择调用什么以及使用哪些数据，并且它通常针对的是一项新的能力，而不是一个现有能力的新版本。
- **[金丝雀发布](../金丝雀发布/)**把新版本的结果暴露给一部分用户。在暗发布中，无论流量份额是多少，都没有用户看到结果。
- **[蓝绿部署](../蓝绿部署/)**关注的是哪一个构建为流量提供服务。暗发布则在任何一个在线的构建之内运行。

## 结构

```mermaid
sequenceDiagram
    participant U as User
    participant C as Checkout service
    participant T as Toggle
    participant R as Recommendation service (dark)
    participant M as Metrics
    U->>C: POST /checkout
    C->>T: dark-launch "recommendations"?
    T-->>C: yes (sampled 10%)
    C-)R: getRecommendations(cart) in background
    C-->>U: checkout page (unchanged)
    R--)C: results or error
    C->>M: latency, errors, result size
```

结账服务完全像以前那样为用户提供服务。当开关对请求进行采样时，服务发出暗调用而不等待它，返回正常的响应，并在暗调用完成时记录它发生了什么。推荐服务看到的是真实的流量；用户则看不到任何新的东西。

## 示例

下面的辅助函数在后台运行一个暗调用，带有一个采样率、一个硬性的超时，以及完全的错误隔离。它记录延迟和结果，并且可以可选地把暗结果与来自在线路径的一个值进行比较。

```typescript
interface DarkLaunchToggles {
  sampleRate(feature: string): number; // 0..1, read from the toggle system on each call
}

interface DarkMetrics {
  timing(name: string, ms: number, tags: Record<string, string>): void;
  increment(name: string, tags: Record<string, string>): void;
}

interface DarkCallOptions<T> {
  feature: string;
  timeoutMs: number;
  call: (signal: AbortSignal) => Promise<T>;
  inspect?: (result: T) => Record<string, string>; // extra tags, never the raw result
}

export class DarkLauncher {
  constructor(
    private readonly toggles: DarkLaunchToggles,
    private readonly metrics: DarkMetrics,
    private readonly random: () => number = Math.random,
  ) {}

  /** Fire and forget. Never throws, never delays the caller. */
  run<T>(options: DarkCallOptions<T>): void {
    if (this.random() >= this.toggles.sampleRate(options.feature)) return;

    const started = performance.now();
    const signal = AbortSignal.timeout(options.timeoutMs);
    const tags = { feature: options.feature };

    void options
      .call(signal)
      .then((result) => {
        const extra = options.inspect?.(result) ?? {};
        this.metrics.increment("dark_launch.calls", { ...tags, ...extra, outcome: "ok" });
      })
      .catch((error: unknown) => {
        const outcome = signal.aborted ? "timeout" : "error";
        this.metrics.increment("dark_launch.calls", { ...tags, outcome });
        if (outcome === "error") console.warn(`dark launch ${options.feature} failed`, error);
      })
      .finally(() => {
        this.metrics.timing("dark_launch.latency_ms", performance.now() - started, tags);
      });
  }
}
```

下面是它在结账流程中的样子。推荐客户端是新的代码；结账响应在任何方面都不依赖于它。

```typescript
interface Cart { id: string; customerId: string; lines: Array<{ sku: string; quantity: number }> }
interface Recommendation { sku: string; score: number }

interface RecommendationClient {
  forCart(cart: Cart, options: { signal: AbortSignal; dryRun: true }): Promise<Recommendation[]>;
}

declare const toggles: DarkLaunchToggles;
declare const metrics: DarkMetrics;
declare const recommendations: RecommendationClient;
declare function priceCart(cart: Cart): Promise<{ totalCents: number }>;
declare function renderCheckout(cart: Cart, totals: { totalCents: number }): string;

const dark = new DarkLauncher(toggles, metrics);

export async function checkoutPage(cart: Cart): Promise<string> {
  dark.run({
    feature: "checkout-recommendations",
    timeoutMs: 800,
    call: (signal) => recommendations.forCart(cart, { signal, dryRun: true }),
    inspect: (recs) => ({ empty: String(recs.length === 0) }),
  });

  const totals = await priceCart(cart);
  return renderCheckout(cart, totals); // unchanged: no recommendations shown yet
}
```

有三个细节很重要。`dryRun: true` 标志告诉推荐服务不要根据这些流量写入曝光日志或更新模型，因为没有用户看到任何东西。超时限制了后台工作可以在结账进程中占用资源多长时间。而暗调用在定价工作之前开始，使它与真实的请求并发地运行，这正是功能上线时你会做的事情；在那个位置上度量它，能告诉你真实的成本。

在上线时，你把发出即忘的调用替换为一个被等待的调用（带有它自己的[超时](../超时/)和回退），并把推荐面板添加到页面上。最后的这个变化就是拱心石。

## 何时使用

- 一个新的功能会给一条现有的请求路径增加显著的负载或延迟，而你需要在用户依赖于它之前知道增加了多少。
- 一个新的后端服务必须在公开上线日期之前在生产规模上得到证明。
- 你正在替换一个算法，并希望在切换之前在真实的输入上把新的结果与旧的结果进行比较。
- 真实的流量模式（突发、数据倾斜、长尾）很难在一个测试环境中重现。
- 产品和工程希望把“代码已经在生产环境中”与“功能已经宣布”解耦。

## 何时不使用

- 当新的路径有你无法抑制的副作用时，例如从银行卡上扣款、发送消息，或者在没有试运行模式的情况下写入记录系统。
- 当调用方承受不起额外的负载时。暗发布会花费真实的容量；在一个已经饱和的服务上，它可能会造成它本来要防止的那次中断。
- 当你需要了解用户如何反应时。没有人看到一个暗功能，所以为此使用 [a-b-测试](../a-b-测试/)或[金丝雀发布](../金丝雀发布/)。
- 当你希望在不触碰应用代码的情况下，针对完全相同的输入测试一个现有服务的完整新版本时。[流量镜像](../流量镜像/)在基础设施层做到了这一点。
- 当所涉及的数据在法律上还不能被发送给新的组件时，例如一个尚未通过隐私审查的新供应商。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用真实的流量和真实的数据验证负载、延迟和错误 | 为结果会被丢弃的工作消耗生产容量 |
| 用户什么也看不到，所以一次失败对他们来说是不可见的 | 副作用必须被仔细地禁用，否则它们会泄漏到现实世界中 |
| 通过一个开关进行逐步提升和紧急停止 | 增加了以后必须移除的临时代码和开关 |
| 把部署与公开上线解耦 | 只度量系统的行为，而不度量用户的行为 |
| 使新旧逻辑之间的结果比较成为可能 | 后台工作仍然可能耗尽诸如连接池之类的共享资源 |

核心矛盾在于真实性与安全性之间。暗路径越忠实地反映上线后的功能将会做的事情，你学到的就越多，而它通过共享资源或副作用影响真实用户的机会也就越多。在读取和负载上追求真实性，在写入上拒绝真实性：以真实的规模运行真实的查询，但在上线之前，让每一个外部可见的效果都成为空操作。

## 实现要点

- **隔离资源。** 给暗客户端它自己的连接池或并发限制（参见[舱壁](../舱壁/)），使一个缓慢的新服务无法让在线路径陷入资源匮乏。
- **先采样，再逐步提升。** 从 1% 开始，观察调用方自己的延迟以及暗路径的延迟，并分步骤地增加。开关就是你的紧急停止开关。
- **在替换逻辑时比较结果。** 对于现有行为的一个新实现，运行两者，返回旧的结果，并记录不匹配的情况。GitHub 的开源 Scientist 库恰恰就是围绕这个思想构建的。
- **让暗结果远离分析数据。** 给暗流量打上标签，使仪表盘、计费和机器学习的训练数据不会把它算作真实的流量。
- **规划清理工作。** 在上线之后，删除暗包装器和开关。在 Pete Hodgson 的分类中，暗发布开关是短期的发布开关，而陈旧的开关会变成死代码。
- **观察调用方。** 暗发布的主要风险不是新的服务失败；而是旧的服务因为额外的工作而变慢。

## 已知应用

- Facebook 的工程师描述了 2008 年对 Facebook Chat 进行的暗发布：在聊天界面可见之前，聊天后端就已经从现有用户的页面上接收到了真实的流量。
- GitHub 的 Scientist 库（Ruby 实现，并有移植到其他语言的版本）在生产环境中把一条候选代码路径与现有的路径一起运行，并报告不匹配的情况，这是一种针对重构的暗发布。
- 诸如 LaunchDarkly 和 Unleash 之类的功能管理产品，以及诸如 OpenFeature 之类的开放标准，提供了暗发布所依赖的采样开关。

## 相关模式

- [功能开关](../功能开关/)：控制暗路径是否运行以及以什么比例运行的机制。
- [流量镜像](../流量镜像/)：基础设施层面的对应物，把完整的请求复制到一个单独的部署。
- [金丝雀发布](../金丝雀发布/)：暗发布之后的下一步，这时一些用户会看到结果。
- [抽象分支](../抽象分支/)：引入了新旧实现可以并排运行的接缝。
- [舱壁](../舱壁/)：防止暗路径的资源使用伤害在线路径。
- [应用指标](../应用指标/)：你从一次暗发布中真正学到的东西。
- [基于主干的开发](../基于主干的开发/)：暗发布让未完成的功能可以持续地合并和部署。
- [持续交付](../持续交付/)：把部署与发布分离开来的更广泛的实践。

## 参考文献与延伸阅读

- Martin Fowler，“DarkLaunching”，martinfowler.com，2020 年。<https://martinfowler.com/bliki/DarkLaunching.html>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
- Eugene Letuchy，“Facebook Chat”，Facebook Engineering 笔记，2008 年。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。<https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Gene Kim、Jez Humble、Patrick Debois、John Willis 和 Nicole Forsgren，*The DevOps Handbook*，第 2 版，IT Revolution，2021 年。讨论了把暗发布作为一种低风险的发布技术。<https://itrevolution.com/product/the-devops-handbook-second-edition/>
- GitHub，Scientist：“A Ruby library for carefully refactoring critical paths”。<https://github.com/github/scientist>
- Wikipedia，“Feature toggle”。<https://en.wikipedia.org/wiki/Feature_toggle>
