---
title: 计算资源整合
slug: 计算资源整合
category: cloud
kind: pattern
summary: 当几个任务或组件的资源、扩展和生命周期特征相互契合时，在一个计算单元中运行它们，以提高利用率，并削减成本和运维开销。
aliases:
  - 工作负载整合
  - 服务器整合
  - Workload Consolidation
  - Server Consolidation
tags:
  - cost-optimization
  - deployment
  - scalability
  - operations
related:
  - 舱壁
  - 自动扩缩容
  - 多租户
  - 每主机单服务
  - 每容器一个服务
  - 边车模式
  - 无服务器架构
  - 竞争消费者
---
# 计算资源整合

## 概要

计算资源整合把几个任务、服务或函数组合到一个单一的计算单元（一台虚拟机、一个容器、一个应用服务计划、一个函数应用或者一个集群）中，而不是给每一个它自己的单元。你整合那些资源使用、扩展需求、生命周期和安全要求相互兼容的组件，使共享的单元得到良好的利用，并且需要部署、打补丁和付费的东西更少。

## 别名

工作负载整合（Workload consolidation）。在数据中心运维中称为[服务器整合](https://en.wikipedia.org/wiki/Server_consolidation)（server consolidation）。

## 意图

提高已配置计算资源的利用率，降低成本，并减轻许多小型部署的管理负担，同时让组件在代码中保持足够的分离，使它们在特征出现分歧时可以被再次拆分开来。

## 问题

一家物流公司在一个公有云上运行它的后台办公系统。在三年的时间里，每一个新的后台作业都得到了它自己的虚拟机，因为那是简单的默认做法：一个每晚导入承运商费率表的作业，一个每小时对账发票的作业，一个发送配送延迟邮件的作业，一个重建搜索索引的作业，一个清除过期报价的作业，以及另外大约十五个。每一个都运行在团队的基础镜像所支持的最小实例规格上。监控显示，它们中的大多数平均只有 3% 到 8% 的 CPU，以及几百兆字节的内存。

每月的账单显示有二十个实例，每一个都有它自己的磁盘、公网 IP 地址、监控代理和备份策略。每一个都需要操作系统补丁。每一个都有它自己的部署流水线。当安全团队推出一个新的代理时，那就是二十个变更请求。而这些工作本身可以轻松地放进两三台机器中。

相反的极端也同样糟糕：有人建议把所有东西，包括面向客户的 API，都放到那些机器上。那样的话，每晚的索引重建就会在每晚 2:00 让 API 陷入 CPU 饥饿，而那恰恰是亚太地区的客户最忙碌的时候。

## 背景与制约因素

- **闲置容量的代价。** 云计算是按你所配置的而不是你所使用的来计费的。许多负载很轻的单元会浪费钱。
- **运维开销。** 每一个单元都需要打补丁、监控、部署、机密和网络配置。
- **隔离。** 共享一个单元的组件也共享它的故障模式：一次内存泄漏或一次 CPU 尖峰可能会伤害到邻居（[吵闹的邻居](https://en.wikipedia.org/wiki/Noisy_neighbor)问题）。
- **扩展的粒度。** 一个整合后的单元作为一个整体进行扩展。如果一个组件需要十个实例，而它的邻居只需要一个，它们全都会得到十个。
- **生命周期的耦合。** 部署或重启这个单元会影响其中的每一个组件。
- **安全边界。** 有着不同信任级别或数据分类的组件可能不被允许共享一台主机或一个进程。
- **平台的粒度。** 无服务器和容器平台已经在密集地打包工作负载，这改变了整合在哪里能带来回报。

## 解决方案

按兼容性对组件进行分组，然后把每一组放在一个计算单元中。Microsoft 的指南围绕着几个问题来框定这个决策，它们是一份很好的检查清单：

- **扩展特征。** 这些组件是否基于同样的信号、以相似的比例进行扩展？
- **生命周期。** 它们都是长期运行的，还是都是短期的作业？一个长期运行的服务和一个突发的作业有着不同的托管需求。
- **资源特征。** 它们是 CPU 密集型、内存密集型还是 I/O 密集型的，它们的峰值是否同时出现？峰值出现在不同时间的组件很适合整合。
- **发布节奏。** 它们能否在不拖慢一个团队的情况下被一起部署？
- **安全与合规。** 它们能否共享一个信任边界、网络规则和身份？

参与者有：

- **计算单元**：你为之付费并进行扩展的托管边界：一台虚拟机、一个容器、一个 Pod、一个函数应用、一个 App Service 计划。
- **被整合的组件**：现在共享这个单元的任务或服务。它们在代码中仍然是有着各自入口点的单独模块。
- **宿主进程或运行时**：启动组件，给每一个组件分配它的那一份资源，隔离失败，并干净地关闭它们。
- **资源治理**：每个组件的限制（并发上限、内存或 CPU 的请求和限制），使一个组件无法让其他组件陷入饥饿。

整合发生在好几个层面上。你可以在一台虚拟机上运行好几个进程或容器，在一个节点上运行好几个 Pod（Kubernetes 通过装箱来做到这一点），在一个函数应用中运行好几个函数，在一个 App Service 计划上运行好几个 Web 应用，或者在一个工作者进程之内运行好几种作业类型。共享的粒度越细，密度就越高，而隔离就越弱。

## 结构

```mermaid
flowchart LR
    subgraph Before["Before: one unit per task"]
        VM1["VM: rate import"]
        VM2["VM: invoice reconcile"]
        VM3["VM: delay emails"]
        VM4["VM: quote purge"]
        VM5["VM: public API"]
    end
    subgraph After["After: grouped by profile"]
        subgraph W["Worker unit (batch, I/O-bound)"]
            T1["rate import"]
            T2["invoice reconcile"]
            T3["delay emails"]
            T4["quote purge"]
        end
        API["API unit (latency-sensitive, scales on requests)"]
    end
    Before --> After
```

四个有着相似特征（低而稳定的负载、I/O 密集型、能够容忍延迟、同一个团队、同一个信任级别）的后台任务被移进了一个带有每任务限制的工作者单元。公共 API 保持独立，因为它基于一个不同的信号进行扩展，并且对延迟敏感。整合是一个分组的决策，而不是一个“把所有东西都放在一起”的决策。

## 示例

整合在应用程序一侧的体现是一个在一个进程中运行好几个独立作业的宿主。每一个作业都保留它自己的时间表、它自己的并发预算和它自己的错误边界，所以一个失败的作业不会拖垮它的邻居。第二个代码清单展示了一个团队可能会如何决定哪些组件应该放在一起。

```typescript
interface JobContext {
  signal: AbortSignal;
  log: (message: string) => void;
}

interface ConsolidatedJob {
  name: string;
  intervalMs: number;
  maxConcurrent: number; // the job's share of the unit
  timeoutMs: number;
  run(ctx: JobContext): Promise<void>;
}

class WorkerHost {
  private readonly inFlight = new Map<string, number>();
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private readonly shutdown = new AbortController();
  private readonly running = new Set<Promise<void>>();

  constructor(private readonly jobs: ConsolidatedJob[]) {}

  start(): void {
    for (const job of this.jobs) {
      this.inFlight.set(job.name, 0);
      this.timers.push(setInterval(() => this.trigger(job), job.intervalMs));
    }
  }

  private trigger(job: ConsolidatedJob): void {
    if (this.shutdown.signal.aborted) return;
    const active = this.inFlight.get(job.name) ?? 0;
    if (active >= job.maxConcurrent) return; // skip this tick rather than pile up

    this.inFlight.set(job.name, active + 1);
    const signal = AbortSignal.any([this.shutdown.signal, AbortSignal.timeout(job.timeoutMs)]);
    const log = (message: string) => console.log(JSON.stringify({ job: job.name, message }));

    const execution = job
      .run({ signal, log })
      .catch((error: unknown) => log(`failed: ${(error as Error).message}`)) // error boundary per job
      .finally(() => {
        this.inFlight.set(job.name, (this.inFlight.get(job.name) ?? 1) - 1);
        this.running.delete(execution);
      });
    this.running.add(execution);
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.shutdown.abort();
    await Promise.allSettled([...this.running]);
  }
}

declare function importCarrierRates(signal: AbortSignal): Promise<number>;
declare function reconcileInvoices(signal: AbortSignal): Promise<number>;
declare function sendDelayNotifications(signal: AbortSignal): Promise<number>;

const host = new WorkerHost([
  {
    name: "carrier-rate-import",
    intervalMs: 60 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 20 * 60_000,
    run: async ({ signal, log }) => log(`imported ${await importCarrierRates(signal)} rates`),
  },
  {
    name: "invoice-reconciliation",
    intervalMs: 15 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 10 * 60_000,
    run: async ({ signal, log }) => log(`reconciled ${await reconcileInvoices(signal)} invoices`),
  },
  {
    name: "delay-notifications",
    intervalMs: 60_000,
    maxConcurrent: 2,
    timeoutMs: 50_000,
    run: async ({ signal, log }) => log(`sent ${await sendDelayNotifications(signal)} emails`),
  },
]);

host.start();
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => void host.stop().then(() => process.exit(0)));
}
```

决定要整合什么也值得被写成代码，因为这样标准就会像任何其他变更一样被评审。这个规划器把共享一个安全区域和扩展信号的组件分为一组，然后用首次适应递减算法把它们打包进单元中，这是[装箱问题](https://en.wikipedia.org/wiki/Bin_packing_problem)的一种经典启发式方法。

```typescript
interface ComponentProfile {
  name: string;
  cpuMillicores: number; // sustained peak
  memoryMiB: number;
  scalingSignal: "requests" | "queue-depth" | "schedule";
  securityZone: "public" | "internal" | "restricted";
  latencySensitive: boolean;
}

interface UnitCapacity { cpuMillicores: number; memoryMiB: number; headroom: number }

function planConsolidation(components: ComponentProfile[], capacity: UnitCapacity): string[][] {
  const usableCpu = capacity.cpuMillicores * (1 - capacity.headroom);
  const usableMem = capacity.memoryMiB * (1 - capacity.headroom);
  const groups = new Map<string, ComponentProfile[]>();

  for (const c of components) {
    // Latency-sensitive components get their own group so batch work cannot crowd them.
    const key = c.latencySensitive ? `solo:${c.name}` : `${c.securityZone}/${c.scalingSignal}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const units: string[][] = [];
  for (const members of groups.values()) {
    const bins: { cpu: number; mem: number; names: string[] }[] = [];
    for (const c of [...members].sort((a, b) => b.memoryMiB - a.memoryMiB)) {
      const bin = bins.find((b) => b.cpu + c.cpuMillicores <= usableCpu && b.mem + c.memoryMiB <= usableMem);
      if (bin) {
        bin.cpu += c.cpuMillicores;
        bin.mem += c.memoryMiB;
        bin.names.push(c.name);
      } else {
        bins.push({ cpu: c.cpuMillicores, mem: c.memoryMiB, names: [c.name] });
      }
    }
    units.push(...bins.map((b) => b.names));
  }
  return units;
}

console.log(
  planConsolidation(
    [
      { name: "public-api", cpuMillicores: 1500, memoryMiB: 1024, scalingSignal: "requests", securityZone: "public", latencySensitive: true },
      { name: "carrier-rate-import", cpuMillicores: 300, memoryMiB: 768, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "invoice-reconciliation", cpuMillicores: 200, memoryMiB: 512, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "quote-purge", cpuMillicores: 50, memoryMiB: 128, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
    ],
    { cpuMillicores: 2000, memoryMiB: 4096, headroom: 0.3 },
  ),
); // [["public-api"], ["carrier-rate-import", "invoice-reconciliation", "quote-purge"]]
```

在基础设施一侧，同样的思想表现为容器上的资源请求和限制，它们让一个诸如 Kubernetes 之类的调度器可以把 Pod 打包到节点上；表现为好几个应用共享一个 App Service 计划；或者表现为一个函数应用中的好几个函数。上面的作业宿主应当带着显式的内存和 CPU 限制运行，使由平台而不仅仅是你的代码来强制执行这些边界。

## 何时使用

- 你运行着许多小的、使用率很低的组件，每一个都在它自己被配置的单元上，而账单或补丁积压表明了这一点。
- 好几个组件共享一个扩展信号、一个生命周期、一个发布节奏和一个信任边界。
- 组件有着互补的负载模式，例如夜间的批处理作业与白天的报表放在一起。
- 你的平台按单元（每台虚拟机、每个计划）而不是按执行次数收费。
- 你想要削减运维的繁琐工作：需要管理的流水线、代理、证书和网络规则更少。

## 何时不使用

- 组件有着不同的扩展需求。整合它们会迫使你按照最繁忙的那个组件的需求来扩展所有组件。
- 一个组件对延迟敏感或者面向客户，而它的邻居是突发性的。把它们分开，作为一个[舱壁](../舱壁/)。
- 组件处理不同分类的数据，或者需要不同的网络暴露。合规边界通常胜过成本。
- 不同的团队按照不同的时间表发布这些组件。共享的部署单元会产生发布协调。
- 你已经在一个按执行计费的平台上，例如按调用计费的函数。提供商在为你进行整合；添加你自己的一层很少会有帮助。
- 一个组件是不稳定的（内存泄漏、原生崩溃）。在它被修复之前把它隔离起来，而不是分担它的失败。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 你所付费的东西得到更高的利用率 | 吵闹的邻居会争夺 CPU、内存、磁盘和网络 |
| 需要部署、打补丁、监控和保护的单元更少 | 一次崩溃或重启会影响单元中的每一个组件 |
| 成本更低，尤其是在按单元计费的情况下 | 扩展更粗糙；所有组件一起扩展 |
| 更简单的网络拓扑，更少的证书和身份 | 安全被攻破时的爆炸半径更大 |
| 互补的峰值会平滑整体负载 | 更难按组件归因成本和资源使用 |
| 如果组件在代码中保持分离，就可以被撤销 | 共享一个单元的团队之间存在发布耦合 |

核心矛盾在于效率与隔离之间。你添加到一个单元中的每一个组件都会提高利用率、降低开销，而每一个也都会扩大可能一起失败的东西的集合。沿着真正的相似之处（特征、生命周期、所有者、信任）进行整合，为峰值保留充足的余量，强制执行每个组件的限制，并让组件保持可以单独构建，使把它们再次拆分出来只是一次配置变更，而不是一次重写。

## 实现要点

- **在分组之前进行度量。** 使用跨越至少一个完整业务周期（一周，或者一次月末结账）的真实利用率数据来找出互补的峰值。
- **在单元之内治理资源。** 使用容器的请求和限制、进程级的内存上限以及每个作业的并发限制。没有它们，整合就是一场对良好行为的赌博。
- **保持代码边界。** 整合部署，而不是代码。每一个组件都应当保留它自己的模块、配置部分和入口点。
- **按组件进行插桩。** 用组件名称为日志、指标和追踪打上标签，使整合后的单元不会变成一个不透明的整体。
- **规划优雅的关闭。** 单元的一次重启必须干净地停止每一个组件，就像 `WorkerHost.stop()` 用它的中止信号所做的那样。
- **重新审视分组。** 特征会发生漂移。一个去年还很小的作业现在可能已经大到值得拥有它自己的单元了。把整合决策作为成本评审的一部分进行复查。
- **谨慎地与自动扩缩容结合。** 如果单元基于一个组件的信号进行扩展，就要确保其他组件作为好几个实例运行是安全的（例如，定时作业需要一个[分布式锁](../分布式锁/)或领导者选举，使它们不会运行两次）。

## 已知应用

- Kubernetes 基于资源请求把 Pod 调度到节点上，并支持装箱评分策略以提高节点的利用率。
- Azure App Service 计划在同一组实例上托管多个 Web 应用，而一个 Azure Functions 应用托管多个一起扩展的函数。
- Google 的 Borg 集群管理器，由 Verma 及其同事所描述，在共享的机器上运行混合的生产和批处理工作负载以提高利用率。
- 使用 VMware ESXi 和 KVM 之类的虚拟机管理程序进行的数据中心虚拟化，被广泛地用来整合未被充分利用的物理服务器。

## 相关模式

- [舱壁](../舱壁/)：相反的压力；把组件分离开来，使失败保持被遏制的状态。两者都使用，并有意识地划出界线。
- [自动扩缩容](../自动扩缩容/)：整合后的单元作为一个整体进行扩展，这限制了哪些组件可以共享一个单元。
- [每主机单服务](../每主机单服务/)：整合所要远离的那种部署风格。
- [每容器一个服务](../每容器一个服务/)：把每一个服务单独打包，使一个调度器可以把容器整合到共享的节点上。
- [边车模式](../边车模式/)：把辅助进程与一个应用程序放在一起；那是为了功能而放在一起，而整合是为了效率而放在一起。
- [多租户](../多租户/)：跨客户而不是跨组件的整合。
- [无服务器架构](../无服务器架构/)：把整合交给平台提供商。
- [竞争消费者](../竞争消费者/)：整合后的工作者单元之内的一种常见工作负载。

## 参考文献与延伸阅读

- Microsoft，“Compute Resource Consolidation pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。
- Microsoft，“Azure App Service plan overview”。<https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans>
- Kubernetes 文档，“Resource Management for Pods and Containers”。<https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Kubernetes 文档，“Resource Bin Packing”。<https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/>
- Abhishek Verma、Luis Pedrosa、Madhukar Korupolu、David Oppenheimer、Eric Tune 和 John Wilkes，“Large-scale cluster management at Google with Borg”，EuroSys 2015。<https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Luiz André Barroso、Urs Hölzle 和 Parthasarathy Ranganathan，*The Datacenter as a Computer: Designing Warehouse-Scale Machines*，第 3 版，Morgan & Claypool，2018 年。<https://doi.org/10.2200/S00874ED3V01Y201809CAC046>
- Wikipedia，“Server consolidation”。<https://en.wikipedia.org/wiki/Server_consolidation>
- Wikipedia，“Bin packing problem”。<https://en.wikipedia.org/wiki/Bin_packing_problem>
