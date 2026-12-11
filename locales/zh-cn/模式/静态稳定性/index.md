---
title: 静态稳定性
slug: 静态稳定性
category: resilience
kind: pattern
summary: 把系统设计成当一个依赖失败时，它会继续做它原本正在做的事情，而无需做出改变、调用一个控制平面或切换到一种特殊的恢复模式。
aliases:
  - 静态稳定的设计
  - Statically Stable Design
tags:
  - availability
  - cloud
  - control-plane
  - fault-isolation
related:
  - 优雅降级
  - 回退
  - 故障转移
  - 稳态
  - 基于单元的架构
  - 舱壁
  - 旁路缓存
  - 外部化配置
---
# 静态稳定性

## 概要

一个静态稳定的系统在它的一个依赖失败时会照常工作，而无需为了应对而改变任何东西。容量已经被预置，配置已经在本地，请求路径中没有任何东西在等待失败的那个部分。失败时的行为与日常的行为是一样的，所以不存在一条在一次事故中途可能会让你大吃一惊的、很少被演练的恢复路径。

## 别名

静态稳定的设计（Statically stable design）。这个术语来自 Amazon Web Services，它在 Amazon Builders' Library 以及 AWS Well-Architected Framework（最佳实践 REL11-BP05，“Use static stability to prevent bimodal behavior”）中被使用。

## 意图

消除在一次失败期间*采取行动*的需要。无论系统为了在一次中断中存活下来必须做什么（增加容量、获取配置、选出一条新的路径），都事先、持续地去做，使中断不再需要它。

## 问题

一个订单履约服务决定由哪个仓库来发运每一个订单。规则位于一个配置服务中：区域映射到仓库，仓库有截单时间，有些仓库被暂时禁用了。每一个履约实例在启动时向配置服务询问路由规则，并把它们缓存五分钟。

在同一个下午，有两件事情出了问题。首先，配置服务进行了一次糟糕的部署，并开始返回错误。每一个履约实例的缓存在五分钟之内过期，每一次查找都变成了一次失败的远程调用，订单路由停止了。其次，一个[可用区](https://en.wikipedia.org/wiki/Availability_zone)（一个云区域之内的一个隔离的数据中心）宕机了，带走了三分之一的履约集群。自动扩缩容组试图在剩下的可用区中启动替换实例，但云提供商的实例启动 API 正承受着来自其他每一位做着同样事情的客户的沉重负载，而新的实例需要四十分钟才能出现。当它们终于启动时，它们却无法开始运行，因为启动需要配置服务。

在这两种情况下，系统都有一个应对失败的计划，而这个计划都要求在最糟糕的时刻做某件事：调用一个本身已经受损的依赖，或者在其他所有人都在预置容量时预置容量。恢复路径是一种与日常路径不同的运行模式，而坏掉的正是它。

## 背景与制约因素

- **控制平面的可用性低于数据平面。** 创建、配置和扩展资源的系统（[控制平面](https://en.wikipedia.org/wiki/Control_plane)）比服务流量的系统（数据平面）更复杂，变化更频繁。它们也是每一个人在一次事故期间都会伸手去够的系统。
- **恢复动作是相关的。** 当一个可用区失败时，其中的每一个租户都会同时作出反应。你计划被动地获取的容量可能并不存在。
- **很少被使用的代码路径是未经测试的。** 一个一年才运行一次的回退并没有在真实的负载下、用真实的数据、由当前版本的代码演练过。
- **双模态的行为是危险的。** 一个在正常情况下以一种方式运行、在压力下以另一种方式运行的系统，可能会倾倒进第二种模式，并放大原来的失败。
- **预先配置是要花钱的。** 持有足以失去一个可用区的闲置容量，或者把一份完整的数据集复制到每一个实例上，都是一笔真实的开销。
- **陈旧常常是可以接受的。** 对于许多决策来说，十分钟之前的配置远远好过根本没有配置。

## 解决方案

识别出每一个一旦失败就会迫使你的系统改变它正在做的事情的依赖，并安排好一切，使这种改变变得不必要。三种技术完成了大部分的工作。

- **为你所预期的失败预先配置。** 如果你在三个可用区中运行，并希望在失去一个之后存活下来，就在每一个可用区中运行足够的容量，使两个可用区就能承载全部的负载：每个可用区 50% 的峰值，总共 150%。不要依赖自动扩缩容或一次控制平面调用来弥补差额。
- **让数据平面独立于控制平面。** 把配置和状态推送到提供服务的组件上，在本地（在内存中和磁盘上）存储最后一份已知良好的副本，并从它提供服务。这样，一次控制平面的中断意味着的是“一段时间内没有变更”，而不是“没有服务”。
- **优先选择主-主（active-active）而不是主-备（active-standby）。** 如果每一个副本都已经在服务流量，失去一个就是一次负载变化，而不是一次模式变化。一个必须在一次中断期间被提升、预热或重新配置的备用节点，是一条可能会失败的恢复路径。

参与者有：

- **数据平面**：服务请求的组件。它们必须能够只使用本地的状态继续提供服务。
- **控制平面**：改变数据平面的组件（部署、扩缩容、配置）。它的失败应当让系统冻结在原地，而不是让它停止。
- **最后已知良好的状态**：一份关于数据平面所需之物的完整的、经过校验的本地副本，持续地刷新，并在重启之间持久保存。
- **预先配置的余量**：被保留起来的容量，使失去一个故障域不需要新的资源。

静态稳定性很容易与它的相邻模式混淆。[回退](../回退/)和[优雅降级](../优雅降级/)在某个东西失败时切换到不同的行为；静态稳定性则试图确保没有任何东西需要切换。[故障转移](../故障转移/)在失败时把流量转移到一个备用节点上；静态稳定性更希望那个备用节点早就已经在提供服务。来自 Michael Nygard 的 *Release It!* 的[稳态](../稳态/)是关于在没有人工干预的情况下无限期地运行（清除日志、限制缓存），这是一个相关但不同的目标。而一个在未命中时进行获取的[旁路缓存](../旁路缓存/)缓存在失败时仍然依赖于源头；一份静态稳定的副本则持有整个数据集。

## 结构

```mermaid
flowchart TB
    subgraph CP[Control plane]
        Cfg[Routing config service]
    end
    subgraph AZ1[Zone A: 50% of peak]
        F1[Fulfillment instances] --- S1[(Local snapshot)]
    end
    subgraph AZ2[Zone B: 50% of peak]
        F2[Fulfillment instances] --- S2[(Local snapshot)]
    end
    subgraph AZ3[Zone C: 50% of peak]
        F3[Fulfillment instances] --- S3[(Local snapshot)]
    end
    Cfg -. "periodic full snapshot (async)" .-> F1
    Cfg -. "periodic full snapshot (async)" .-> F2
    Cfg -. "periodic full snapshot (async)" .-> F3
    LB[Load balancer] --> F1
    LB --> F2
    LB --> F3
```

请求从负载均衡器流向所有三个可用区中的履约实例，而每一个实例都从它的本地快照作答。配置服务在后台推送或提供完整的快照；如果它失败了，虚线会变得安静，而请求路径上没有任何东西会注意到。如果一个可用区失败了，剩下的两个可用区已经持有足以承载全部负载的容量，所以不需要启动任何东西。

## 示例

这个 TypeScript 组件持有履约服务的路由规则。请求路径（`warehousesFor`）是同步的、纯粹本地的。刷新在后台进行，每一次都获取完整的快照（一种恒定工作的形式，无论是一条规则变了还是没有任何规则变化，它的行为都是一样的），在采用之前进行校验，并持久化到磁盘上，使一个被重启的实例即使在配置服务宕机时也能提供服务。

```typescript
import { readFile, rename, writeFile } from "node:fs/promises";

export interface RoutingSnapshot {
  version: number;
  generatedAt: string;
  routes: Record<string, string[]>; // region -> warehouse IDs in preference order
}

function isRoutingSnapshot(value: unknown): value is RoutingSnapshot {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Partial<RoutingSnapshot>;
  return (
    typeof v.version === "number" &&
    typeof v.generatedAt === "string" &&
    typeof v.routes === "object" && v.routes !== null &&
    Object.values(v.routes).every((ids) => Array.isArray(ids) && ids.every((id) => typeof id === "string"))
  );
}

export interface StableRoutingOptions {
  fetchSnapshot: (signal: AbortSignal) => Promise<unknown>;
  cachePath: string;
  refreshIntervalMs: number;
  fetchTimeoutMs: number;
  minRegions: number; // refuse snapshots that look truncated
}

export class StableRoutingTable {
  private snapshot: RoutingSnapshot | undefined;
  private lastSuccessfulRefresh = 0;

  constructor(private readonly options: StableRoutingOptions) {}

  /** Loads the last known good copy, then tries the control plane once. */
  async initialize(): Promise<void> {
    this.snapshot = await this.loadFromDisk();
    await this.refresh();
    if (!this.snapshot) throw new Error("no routing snapshot on disk or from the config service");
  }

  /** Background refresh; failures leave the current snapshot in place. */
  startRefreshing(signal: AbortSignal): void {
    const timer = setInterval(() => void this.refresh(), this.options.refreshIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });
  }

  /** The data plane: local, synchronous, never calls the control plane. */
  warehousesFor(region: string): readonly string[] {
    if (!this.snapshot) throw new Error("routing table not initialized");
    return this.snapshot.routes[region] ?? this.snapshot.routes["default"] ?? [];
  }

  get stalenessMs(): number {
    return Date.now() - this.lastSuccessfulRefresh;
  }

  private async refresh(): Promise<void> {
    try {
      const candidate = await this.options.fetchSnapshot(AbortSignal.timeout(this.options.fetchTimeoutMs));
      if (!isRoutingSnapshot(candidate)) throw new Error("malformed routing snapshot");
      if (Object.keys(candidate.routes).length < this.options.minRegions) {
        throw new Error(`snapshot has only ${Object.keys(candidate.routes).length} regions`);
      }
      if (this.snapshot && candidate.version < this.snapshot.version) return; // never move backward
      this.snapshot = candidate;
      this.lastSuccessfulRefresh = Date.now();
      await this.saveToDisk(candidate);
    } catch (error) {
      console.warn("routing refresh failed; keeping last known good snapshot", error);
    }
  }

  private async loadFromDisk(): Promise<RoutingSnapshot | undefined> {
    try {
      const parsed: unknown = JSON.parse(await readFile(this.options.cachePath, "utf8"));
      return isRoutingSnapshot(parsed) ? parsed : undefined;
    } catch {
      return undefined;
    }
  }

  private async saveToDisk(snapshot: RoutingSnapshot): Promise<void> {
    const temporary = `${this.options.cachePath}.tmp`;
    await writeFile(temporary, JSON.stringify(snapshot));
    await rename(temporary, this.options.cachePath); // atomic replace
  }
}
```

这个模式中关于容量的那一半是算术，值得把它编码下来，使没有人会在一次成本评审中把余量“优化”掉。

```typescript
/** Instances needed per zone so that losing some zones still leaves enough for peak load. */
export function instancesPerZone(peakRps: number, rpsPerInstance: number, zones: number, zonesLost = 1): number {
  if (zones <= zonesLost) throw new Error("cannot survive losing every zone");
  const totalNeeded = Math.ceil(peakRps / rpsPerInstance);
  return Math.ceil(totalNeeded / (zones - zonesLost));
}

// 3,000 requests/s at peak, 100 per instance, 3 zones: 15 per zone (45 total, 150%).
const perZone = instancesPerZone(3_000, 100, 3);
```

在履约服务中使用路由表看起来是这样的。注意请求处理器没有 `await` 任何由控制平面所拥有的东西。

```typescript
interface Order { id: string; shippingRegion: string }
declare function reserveAt(warehouseId: string, order: Order): Promise<boolean>;
declare function recordMetric(name: string, value: number): void;

const routing = new StableRoutingTable({
  fetchSnapshot: async (signal) => (await fetch("https://config.internal/routing/v1/snapshot", { signal })).json(),
  cachePath: "/var/lib/fulfillment/routing.json",
  refreshIntervalMs: 30_000,
  fetchTimeoutMs: 5_000,
  minRegions: 20,
});

await routing.initialize();
const stop = new AbortController();
routing.startRefreshing(stop.signal);
setInterval(() => recordMetric("routing.staleness_ms", routing.stalenessMs), 10_000);
recordMetric("fulfillment.instances_per_zone_target", perZone);

export async function routeOrder(order: Order): Promise<string> {
  for (const warehouseId of routing.warehousesFor(order.shippingRegion)) {
    if (await reserveAt(warehouseId, order)) return warehouseId;
  }
  throw new Error(`no warehouse could take order ${order.id}`);
}
```

当配置服务失败时，`routing.staleness_ms` 会攀升，并触发一条告警，但订单会继续用最后一份良好的规则进行路由。当一个可用区失败时，另外两个已经承载了负载。当一个实例在任何一次中断期间重启时，它会从磁盘读取它的快照，并立即提供服务。

## 何时使用

- 你的服务依赖于一个控制平面、配置服务或元数据存储，而它并不在请求路径的关键可用性预算之内。
- 你跨越多个故障域（可用区、区域、机架）运行，并希望在失去一个之后存活下来，而不必手忙脚乱地寻找容量。
- 如今的恢复依赖于自动扩缩容、一个故障转移脚本，或者一个恰恰会在其他所有人都做着同样事情时发生的运维动作。
- 略微陈旧的配置或元数据在几分钟或几小时内是可以接受的。
- 服务是基础性的，所以它的中断会级联到许多其他服务上。

## 何时不使用

- 数据必须是新鲜的才是正确的：授权撤销、账户余额、最后一件的库存计数。提供陈旧的数据就是一个正确性缺陷；为强一致性进行设计，并接受可用性的代价。
- 数据集太大或者太敏感，无法复制到每一个提供服务的节点上。考虑[基于单元的架构](../基于单元的架构/)，使每一个单元持有一个更小的切片。
- 永久余量的代价超过了它所防止的中断的代价，例如一个只在工作时间使用的内部工具。
- 系统还处于早期，并且变化很快。先求助于更简单的[故障转移](../故障转移/)或[优雅降级](../优雅降级/)，并在依赖关系图稳定下来之后再投入于静态稳定性。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有特殊的失败模式：恢复路径就是持续被演练的日常路径 | 永久的余量（常常是 50% 或更多）每天都要花钱 |
| 能在控制平面中断和相关的容量短缺中存活下来 | 在中断期间提供陈旧的配置或元数据 |
| 恢复更快，因为没有任何东西需要被预置或提升 | 本地副本需要校验、版本控制和安全的持久化 |
| 比有条件的回退逻辑更容易推理和测试 | 糟糕的配置也会传播并持续存在；你需要一种回滚的方式 |
| 与单元和可用区结合时会限制爆炸半径 | 需要纪律来让控制平面调用远离请求路径 |

核心矛盾在于效率与可预测性之间。这个模式中的每一种技术都会事先花费资源（闲置的容量、重复的数据、恒定的刷新流量），以避免在一次失败期间做出决策。这在顺利的日子里是浪费，而在糟糕的日子里恰恰是正确的。AWS Builders' Library 认为这是值得的，因为在压力下改变模式的系统往往会在那种模式下失败，而且你最需要采取行动的时刻，恰恰是采取行动最困难的时刻。

## 实现要点

- **审计请求路径。** 列出一个请求所发起的每一次远程调用。在被证明无害之前，任何对一个控制平面、元数据服务或配置存储的调用都是一个静态稳定性缺陷。
- **在采用之前进行校验。** 一份取代了一份良好快照的被截断的或空的快照，比没有更新更糟糕。检查大小、模式和版本，并且永远不要倒退。
- **持久化最后一份已知良好的副本。** 内存中的缓存会在重启时消失，而那恰恰是你需要它们的时候。原子地写入（先写临时文件，然后重命名）。
- **对陈旧性发出告警。** 悄无声息地提供陈旧的数据，正是一次两小时的控制平面中断变成一次两天的配置漂移的方式。输出一个陈旧性指标。
- **在可行的地方做恒定的工作。** 按固定的时间表获取整个快照，而不是对变更通知作出反应，意味着系统在正常和异常的条件下表现得完全一样。参见 Colm MacCárthaigh 在 Builders' Library 中关于恒定工作的文章。
- **通过移除依赖进行测试。** 在一次[演练日](../演练日/)中或者借助[混沌工程](../混沌工程/)，阻断配置服务并终止一个可用区的实例，然后确认错误率和延迟没有变化。
- **在没有控制平面的情况下启动实例。** 启动时的依赖是一个常见的缺口：服务在没有它的配置服务的情况下运行良好，却无法在没有它的情况下启动。

## 已知应用

- Amazon EC2 把它的控制平面（启动和修改实例）与它的数据平面（运行中的实例和网络）分离开来，使运行中的实例在控制平面受损时继续工作。
- AWS Well-Architected Framework 建议跨可用区预先配置容量，而不是依赖在一次可用区失败期间进行扩缩容。
- Kubernetes 节点会在 API 服务器不可用时继续运行它们现有的 Pod；集群无法变更，但它会继续提供服务。
- Envoy 代理会在管理服务器（xDS 控制平面）无法访问时保留它们最后收到的配置。
- 实现了 RFC 8767 的 DNS 解析器会在权威服务器无法访问时提供已过期的缓存记录。

## 相关模式

- [优雅降级](../优雅降级/)：在失败之下削减功能；静态稳定性的目标是完全不改变。
- [回退](../回退/)：在失败时切换到一个替代方案，这正是静态稳定性所避免的那种模式变化。
- [故障转移](../故障转移/)：在主节点失败时转移到一个备用节点；一个主-主的、预先配置的设计让故障转移变得无足轻重。
- [稳态](../稳态/)：让一个系统在没有干预的情况下无限期地运行；两者是互补的。
- [基于单元的架构](../基于单元的架构/)：限制每一个静态稳定的单元必须持有多少数据和容量。
- [舱壁](../舱壁/)：隔离资源，使一次失败无法耗尽其他部分。
- [旁路缓存](../旁路缓存/)：一种在未命中时仍然需要它的源头的按需缓存，与一份完整的本地快照不同。
- [外部化配置](../外部化配置/)：配置来自何处；静态稳定性决定如何在它缺席时存活下来。

## 参考文献与延伸阅读

- Becky Weiss 和 Mike Furr，“Static stability using Availability Zones”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/static-stability-using-availability-zones/>
- Amazon Web Services，“REL11-BP05 Use static stability to prevent bimodal behavior”，AWS Well-Architected Framework，Reliability Pillar。<https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_withstand_component_failures_static_stability.html>
- Amazon Web Services，“Static stability”，*AWS Fault Isolation Boundaries* 白皮书。<https://docs.aws.amazon.com/whitepapers/latest/aws-fault-isolation-boundaries/static-stability.html>
- Jacob Gabrielson，“Avoiding fallback in distributed systems”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/avoiding-fallback-in-distributed-systems/>
- Colm MacCárthaigh，“Reliability, constant work, and a good cup of coffee”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- D. Lawrence、W. Kumari 和 P. Sood，“Serving Stale Data to Improve DNS Resiliency”，RFC 8767，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8767>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
