---
title: 优雅降级
slug: 优雅降级
category: resilience
kind: pattern
summary: 把系统设计成在它的某些部分失败或容量不足时，以降低的质量或功能让它最重要的功能继续工作。
aliases:
  - 降级模式
  - 限电降级
  - Degraded Mode
  - Brownout
tags:
  - fault-tolerance
  - availability
  - overload
  - product-design
related:
  - 回退
  - 减载
  - 断路器
  - 功能开关
  - 静态稳定性
  - 渐进增强
  - 健康端点监控
  - 服务等级目标
---
# 优雅降级

## 概要

优雅降级意味着一个系统以一种计划好的顺序失去能力，而不是一下子全部失败。当一个依赖坏掉或负载超出容量时，系统会关闭或简化它不那么重要的功能，使核心工作（接受订单、播放视频、发送消息）继续运转。它是一个由工程师和产品负责人一起事先做出的设计决策，而不是在一次事故期间临时想出来的反应。

## 别名

降级模式（Degraded mode）、功能削减模式（reduced functionality mode）。当它是由负载而不是由失败触发时，它常常被称为限电降级（brownout），这个名称来自[电力术语](https://en.wikipedia.org/wiki/Brownout_(electricity))，指的是为了避免一次全面停电而刻意降低电压。

## 意图

通过按重要性对功能进行排序、定义每一个功能在削减后的形式下是什么样子，并审慎地、可观察地在不同的服务等级之间切换，在部分失败或过载之下保留必不可少的服务。

## 问题

一个票务网站出售一场热门演唱会的座位。销售在 10:00 开始，流量在一分钟之内上升到正常水平的二十倍。每一个页面都要做很多事情：个性化的活动推荐、一个实时的座位图、最近浏览过的活动、一个带有容错排序的搜索框，以及一个相关周边商品的面板。每一个功能都要进行数据库查询和服务调用。

在 10:01，搜索集群饱和了，然后是推荐服务，然后是共享的数据库。每一个功能都一起变慢了，因为每一个功能都在争夺同样的资源。到 10:03，没有人能够完成一次购买。赚钱的功能和装饰页面的功能作为一个整体失败了，因为系统没有“其中一些功能更重要”的概念。

如果团队事先决定在一次销售期间网站只需要活动页面、座位图和结账，他们就可以在 10:00 关闭其他的一切，并用同样的硬件服务三倍数量的购买者。

## 背景与制约因素

- **功能有着不同的价值。** 结账是必不可少的；推荐是锦上添花。系统应当知道这种区别。
- **失败是部分的。** 在一个分布式系统中，通常总有某个组件处于降级状态。全有或全无的行为会把小的故障变成全面的中断。
- **过载是一种容量失败。** 削减每一个请求的代价，可以像增加机器一样有效地挽救一个服务，而且快得多。
- **降级模式很少被使用。** 很少被演练的代码路径容易出现缺陷，所以一个从未被测试过的降级计划可能会不起作用。
- **用户会注意到。** 一个降级的体验应当是诚实的和连贯的，而不是一个满是坏掉的小部件和永不停止的加载动画的页面。
- **必须有人来做决定。** 关闭功能有着产品、收入和法律上的影响；不应当由工程师在一次事故期间独自发明优先级顺序。

## 解决方案

把降级当作系统的一项有着它自己设计的功能。

1. **对功能进行分类。** 与产品负责人一起把每一项能力排列为关键、重要或可选。为每一项定义一个降级的形式：从缓存提供、简化、变为只读、推迟或隐藏。
2. **定义服务等级。** 把降级的形式归入少数几个有名称的等级，例如 `normal`、`reduced`、`essential` 和 `emergency`。每一个等级都列出了哪些功能是开启的、简化的或关闭的。
3. **选择触发条件。** 等级会根据信号（延迟、错误率、队列深度、CPU、来自断路器的依赖健康状况）自动变化，也可以通过运维控制手动变化，例如被用作[紧急开关](https://en.wikipedia.org/wiki/Kill_switch)的[功能开关](../功能开关/)。
4. **让功能参考等级。** 每一个功能都询问一个中央控制器它是否应当运行，以及应当如何运行。
5. **谨慎地恢复。** 带着迟滞每次退回一个等级，使系统不会在等级之间来回摆动。

参与者有：

- **降级控制器**：持有当前的等级，评估信号，并应用运维人员的覆盖设置。
- **信号**：驱动自动变化的健康和负载测量值。
- **功能策略**：把每一个等级映射到一种行为的每功能规则。
- **回退**：产生削减后结果的每次调用的机制，在[回退](../回退/)中有所描述。
- **运维控制**：一种在事故或计划中的活动期间强制设定一个等级的方式。

优雅降级位于其他好几个模式之上。一个[回退](../回退/)处理一次失败的调用；优雅降级则为整个系统决定哪些功能可以被削减，以及以什么顺序削减。[减载](../减载/)在服务过载时拒绝整个请求；优雅降级降低每一个请求的代价，使需要被拒绝的请求更少。[渐进增强](../渐进增强/)是用户界面方面的对应物，它从一个基本的体验开始，并在浏览器支持时添加功能，而优雅降级从完整的体验开始，并在系统负担不起时移除功能。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Normal
    Normal --> Reduced: latency or errors above threshold
    Reduced --> Essential: still above threshold, or dependency down
    Essential --> Emergency: operator override
    Emergency --> Essential: operator releases
    Essential --> Reduced: healthy for 5 minutes
    Reduced --> Normal: healthy for 5 minutes
```

当信号很糟糕时，控制器会迅速下调等级，而当信号恢复时，它会缓慢地回升。功能在每一个请求上读取当前的等级。在 `normal` 中，一切都会运行。在 `reduced` 中，可选功能从缓存提供或被隐藏。在 `essential` 中，只有核心流程会运行。在 `emergency` 中，运维人员已经把系统冻结到它最小的安全占用，例如只读浏览加上结账。

## 示例

下面的控制器评估少数几个信号，在它们越过阈值时立即下调等级，在一段平静期之后每次上调一个等级，并遵守一个运维人员的覆盖设置。

```typescript
export const LEVELS = ["normal", "reduced", "essential", "emergency"] as const;
export type ServiceLevel = (typeof LEVELS)[number];

export interface HealthSignals {
  p99LatencyMs: number;
  errorRate: number;         // 0..1 over the last minute
  cpuUtilization: number;    // 0..1
  openCircuits: ReadonlySet<string>;
}

export interface DegradationOptions {
  latencyBudgetMs: number;
  errorRateBudget: number;
  cpuBudget: number;
  criticalDependencies: readonly string[];
  recoveryQuietPeriodMs: number;
  onChange?: (from: ServiceLevel, to: ServiceLevel, reason: string) => void;
  now?: () => number;
}

export class DegradationController {
  private level: ServiceLevel = "normal";
  private override: ServiceLevel | undefined;
  private lastBadAt = 0;
  private lastStepUpAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: DegradationOptions) {
    this.now = options.now ?? Date.now;
  }

  get current(): ServiceLevel {
    return this.override ?? this.level;
  }

  atLeast(level: ServiceLevel): boolean {
    return LEVELS.indexOf(this.current) >= LEVELS.indexOf(level);
  }

  setOverride(level: ServiceLevel | undefined, operator: string): void {
    const before = this.current;
    this.override = level;
    if (before !== this.current) this.options.onChange?.(before, this.current, `override by ${operator}`);
  }

  evaluate(signals: HealthSignals): void {
    const target = this.targetFor(signals);
    const now = this.now();
    const currentIndex = LEVELS.indexOf(this.level);
    const targetIndex = LEVELS.indexOf(target.level);

    if (targetIndex > currentIndex) {
      this.lastBadAt = now;
      this.move(target.level, target.reason); // degrade immediately
    } else if (targetIndex < currentIndex) {
      const quiet = now - Math.max(this.lastBadAt, this.lastStepUpAt);
      if (quiet >= this.options.recoveryQuietPeriodMs) {
        this.lastStepUpAt = now;
        this.move(LEVELS[currentIndex - 1], "recovered"); // recover one step at a time
      }
    } else if (targetIndex > 0) {
      this.lastBadAt = now;
    }
  }

  private targetFor(s: HealthSignals): { level: ServiceLevel; reason: string } {
    const o = this.options;
    if (o.criticalDependencies.some((d) => s.openCircuits.has(d))) {
      return { level: "essential", reason: "critical dependency unavailable" };
    }
    const overBudget = [
      s.p99LatencyMs > o.latencyBudgetMs,
      s.errorRate > o.errorRateBudget,
      s.cpuUtilization > o.cpuBudget,
    ].filter(Boolean).length;
    if (overBudget >= 2) return { level: "essential", reason: "multiple budgets exceeded" };
    if (overBudget === 1) return { level: "reduced", reason: "one budget exceeded" };
    return { level: "normal", reason: "healthy" };
  }

  private move(to: ServiceLevel, reason: string): void {
    if (to === this.level) return;
    const before = this.current;
    this.level = to;
    if (before !== this.current) this.options.onChange?.(before, this.current, reason);
  }
}
```

功能参考控制器。下面的活动页面在每一个等级上都保留座位图和购买按钮，在 `reduced` 时提供缓存的推荐，并在 `essential` 时完全去掉可选的面板。

```typescript
const degradation = new DegradationController({
  latencyBudgetMs: 750,
  errorRateBudget: 0.02,
  cpuBudget: 0.85,
  criticalDependencies: ["inventory", "payments"],
  recoveryQuietPeriodMs: 5 * 60_000,
  onChange: (from, to, reason) => log.warn({ from, to, reason }, "service level changed"),
});

setInterval(async () => degradation.evaluate(await collectSignals()), 5_000);

interface EventPage {
  eventId: string;
  seatMap: SeatMap;
  suggestions: EventSummary[] | null;
  merchandise: Product[] | null;
  notice?: string;
}

async function renderEventPage(eventId: string, userId: string): Promise<EventPage> {
  const seatMap = await inventory.seatMap(eventId); // critical at every level

  let suggestions: EventSummary[] | null = null;
  if (!degradation.atLeast("reduced")) suggestions = await recommender.forUser(userId, eventId);
  else if (!degradation.atLeast("essential")) suggestions = await suggestionCache.popular(eventId);

  const merchandise = degradation.atLeast("reduced") ? null : await merch.forEvent(eventId);

  return {
    eventId,
    seatMap,
    suggestions,
    merchandise,
    notice: degradation.atLeast("essential")
      ? "We are experiencing very high demand. Some features are temporarily unavailable."
      : undefined,
  };
}

// During an incident or a planned on-sale, operators can force a level.
degradation.setOverride("essential", "on-call: concert on-sale 10:00");

interface SeatMap { sections: unknown[] }
interface EventSummary { id: string; title: string }
interface Product { sku: string; name: string }
declare const inventory: { seatMap(eventId: string): Promise<SeatMap> };
declare const recommender: { forUser(userId: string, eventId: string): Promise<EventSummary[]> };
declare const suggestionCache: { popular(eventId: string): Promise<EventSummary[]> };
declare const merch: { forEvent(eventId: string): Promise<Product[]> };
declare function collectSignals(): Promise<HealthSignals>;
declare const log: { warn(fields: object, message: string): void };
```

降级后的页面是连贯的：它显示了一个清晰的通知，剩下的功能完全正常地工作，并且没有任何东西在等待一个系统已经决定跳过的服务。完全跳过这些调用，而不是发起它们然后丢弃结果，正是为结账释放出容量的关键。

## 何时使用

- 你的产品有着重要性明显不同、却共享基础设施的功能。
- 流量尖峰是可预测的（销售、发布、直播），或者是不可预测的但只要每个请求做更少的工作就能挺过去。
- 好几个依赖是可选的，它们可以失败而不会让核心流程变得毫无用处。
- 你运行着有着可用性目标的面向用户的服务，例如一个在核心用户旅程上进行度量的[服务等级目标](../服务等级目标/)。
- 运维人员在事故期间需要一个快速的、安全的、比一个全面中断页面不那么激烈的杠杆。

## 何时不使用

- 当每一项功能都是必不可少的、而一个部分的答案就是错误的时，例如在一个支付清算系统或一个安全控制器中；在那里，清晰地失败或进行故障转移。
- 当一个削减后的模式会违反法律、合同或安全义务时，例如为了节省容量而跳过欺诈检查或审计日志。
- 在只有一两项功能的小型系统中，在那里对单个可选依赖使用一个[回退](../回退/)就足够了，而一个等级控制器是额外的负担。
- 当团队无法测试和演练降级模式时。一个未经测试的降级计划可能比没有计划失败得更惨。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在失败和过载之下让核心业务功能保持可用 | 需要产品决策，以及对优先级持续达成一致 |
| 比横向扩展快得多地释放容量 | 降级模式是需要测试、演习和维护的代码路径 |
| 在事故期间给运维人员一个安全的、演练过的杠杆 | 用户看到的是一个次一等的产品，这可能会损失参与度或收入 |
| 让功能的优先级变得显式和可见 | 如果调得不好，自动触发可能会来回摆动或进行不必要的降级 |
| 遏制部分失败，而不是放大它们 | 等级与功能之间的交互可能很难推理 |

核心矛盾在于丰富性与韧性之间。每一个你可以关闭的功能，都是一个必须在两种模式下工作的功能，而你添加的每一个等级，都是又一个需要测试的状态。让等级的数量保持很少，在事故之前而不是在事故期间与产品负责人一起对功能进行排序，并演练这些转换。一个在[演练日](../演练日/)中被演练过的降级计划，远比一个只存在于设计文档中的精心设计的计划更有价值。

## 实现要点

- **跳过工作，而不是丢弃它。** 容量上的好处来自不发起调用。一个运行了然后隐藏它的结果的功能什么都没有节省。
- **加入迟滞。** 快速降级并缓慢恢复，每次一个等级，步骤之间有一段平静期。
- **暴露等级。** 把它作为一个指标发布，把它包含在[健康端点监控](../健康端点监控/)的细节中，并在它变化时发出告警。不要仅仅因为实例处于降级状态就把它标记为不健康；降级的意义正在于此。
- **决定范围。** 等级可以是每实例、每区域或全局的。全局的等级需要一个共享的配置存储，并且在那个存储无法访问时仍然应当回退到一个安全的本地默认值，这是把[静态稳定性](../静态稳定性/)应用于控制器本身。
- **优先使用缓存的和静态的替代品。** 降级的形式应当依赖更少的基础设施，而不是更多。
- **进行演练。** 在预发布环境中，以及在生产环境的低流量时段中强制进入每一个等级，并确认页面是连贯的，而节省是真实的。

## 已知应用

- Google 的 SRE 书描述了提供降级的结果，例如搜索一个索引中更小的一部分或使用缓存的数据，作为对过载的一种应对。
- Netflix 把它的服务设计成个性化和其他非必要的功能可以失败而不会停止播放，并为此使用了回退和断路器。
- AWS 的 Well-Architected Framework 建议通过优雅降级把硬依赖变成软依赖。
- Microsoft 的 Azure Well-Architected Framework 把优雅降级列为它在可靠性方面的自我保护策略之一。
- 许多零售和票务网站在高峰销售活动期间运行计划好的“精简”模式，通过功能标志关闭非必要的功能。

## 相关模式

- [回退](../回退/)：为单个功能产生削减后结果的每次调用的机制。
- [减载](../减载/)：当降低请求的代价还不够时，拒绝整个请求。
- [断路器](../断路器/)：检测正在失败的依赖，并为改变等级提供一个信号。
- [功能开关](../功能开关/)：运维人员用来快速关闭功能的机制。
- [静态稳定性](../静态稳定性/)：当控制系统失败时，依靠现有的状态继续工作。
- [渐进增强](../渐进增强/)：用户界面方面的对应物，从一个基本的体验开始逐步构建。
- [健康端点监控](../健康端点监控/)：报告降级的状态，而不会让实例退出服务。
- [服务等级目标](../服务等级目标/)：定义哪些用户旅程必须保持可用，从而指导优先级顺序。

## 参考文献与延伸阅读

- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 22 章“Addressing Cascading Failures”。<https://sre.google/sre-book/addressing-cascading-failures/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Betsy Beyer、Niall Richard Murphy、David K. Rensin、Kent Kawahara 和 Stephen Thorne（编），*The Site Reliability Workbook*，O'Reilly，2018 年，第 11 章“Managing Load”。<https://sre.google/workbook/managing-load/>
- AWS Well-Architected Framework，Reliability Pillar，“REL05-BP01 Implement graceful degradation to transform applicable hard dependencies into soft dependencies”。<https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_mitigate_interaction_failure_graceful_degradation.html>
- Microsoft，“Architecture strategies for self-healing and self-preservation”，Azure Well-Architected Framework。<https://learn.microsoft.com/en-us/azure/well-architected/reliability/self-preservation>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Jacob Gabrielson，“Avoiding fallback in distributed systems”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Wikipedia，“Fault tolerance”。<https://en.wikipedia.org/wiki/Fault_tolerance>
