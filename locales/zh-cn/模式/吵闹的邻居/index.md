---
title: 吵闹的邻居
slug: 吵闹的邻居
category: anti-patterns
kind: anti-pattern
summary: 一个共享系统中的某个租户或工作负载消耗了太多的公共资源，以至于其他租户的性能下降。
aliases:
  - 吵闹的邻居
  - 吵闹的租户
  - 资源霸占者
  - Noisy Tenant
  - Resource Hog
tags:
  - performance
  - multitenancy
  - cloud
  - isolation
related:
  - 多租户
  - 舱壁
  - 节流
  - 限流
  - 混洗分片
  - 部署标记
  - 优先级队列
  - 基于队列的负载均衡
---
# 吵闹的邻居

## 概要

吵闹的邻居是这样一个租户、顾客或工作负载：它在共享基础设施上的活动降低了其他所有人的体验。在一个[多租户](https://en.wikipedia.org/wiki/Multitenancy)系统中，租户们共享 CPU、数据库连接、队列、缓存和网络链路。当没有任何东西限制任何一个单独的租户可以占用多少这些资源时，一个租户的批量导入、失控的脚本或流量尖峰就会变成每一个租户的故障。这个反模式不在于那个繁忙的租户；而在于那个让一个繁忙的租户能够挤掉其他人的设计。

## 别名

Microsoft 的 Azure Architecture Center 把它描述为吵闹的邻居反模式（Noisy Neighbor antipattern）。同样的术语也被用于共享一台物理主机的虚拟机，在那里一个客户机对磁盘或缓存的使用会拖慢它的邻居。你还会听到“吵闹的租户”、“资源霸占者”，或者“那个运行了导出的顾客”。

## 症状

- **随着某一位顾客的活动而来来去去的性能问题。** 所有租户的延迟在同样的时间出现尖峰，而这些时间与某一个租户的批处理作业或工作时间相吻合。
- **健康的平均值掩盖了不满的租户。** 汇总的指标看起来可以接受，但按租户细分的数据显示，大多数租户在受苦，而一个租户消耗了大部分的容量。
- **队列等待时间主导了延迟。** 工作项在一个共享的先进先出队列中，排在来自一个租户的几千个条目后面。
- **意外地触及共享的限制。** 在某一个租户的高峰期，连接池、来自第三方的 API 配额或数据库吞吐量单位被耗尽了。
- **支持工单扎堆出现。** 许多顾客同时抱怨速度缓慢，而他们之中没有任何人做了什么不寻常的事情。
- **没有人能回答“谁在使用这些容量？”** 遥测数据缺少一个租户维度，所以吵闹的邻居是看不见的。

## 成因

- **没有每租户限制的共享资源。** 连接池、队列和工作进程集群是按照总负载来确定规模的，并假设租户们的行为是相似的。
- **形态截然不同的工作负载。** 大多数租户发出小的交互式请求；少数几个在同一条路径上运行大型的导出、导入或分析作业。
- **全局的先进先出调度。** 一个单一的队列按到达顺序处理工作，所以谁最先提交了最多的工作，谁就最先得到服务。
- **推动密集部署的成本压力。** 把许多租户放在共享的基础设施上，正是多租户的意义所在，也是它主要的经济优势。隔离是要花钱的，所以它被推迟了。
- **缺失的租户级遥测。** 没有每租户的指标，在它造成伤害之前，没有人能看到不平衡。
- **没有边界的功能。** 一个接受“导出一切”、却没有分页或大小上限的 API，会招致没有边界的资源使用。

## 后果

- **不可预测的服务水平。** 你的服务水平目标取决于最繁忙的租户正在做什么，而这是你无法控制的。
- **不公平的结果。** 小租户为一个大租户的使用付出代价，这会破坏信任，并可能违反合同承诺。
- **昂贵的过度配置。** 通常的反应是为所有人增加容量，以吸收某一个租户的高峰。
- **升级与流失。** 受影响的顾客把问题升级，有些人离开了，而那个吵闹的租户可能根本不知道自己造成了什么。
- **更难的事故响应。** 没有隔离，一个恶意的行为者（或者一个租户的缺陷）会有一个波及整个系统的爆炸半径。

## 示例

一个软件即服务（SaaS）开票平台允许租户生成成批的 PDF 发票。所有的请求都进入一个由固定的工作进程池服务的内存队列。大多数租户在月底提交 10 到 50 张发票；一个大租户提交了 40,000 张。

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

export class InvoiceRenderer {
  private readonly queue: InvoiceJob[] = [];
  private active = 0;

  constructor(private readonly concurrency: number) {}

  submit(jobs: InvoiceJob[]): void {
    this.queue.push(...jobs); // one shared FIFO for everyone
    this.pump();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      renderInvoicePdf(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
```

在每月一号的 9:00，那个大租户提交了 40,000 张发票。有 16 个工作进程、每张发票大约 200 毫秒，队列需要八分多钟才能清空。一个在 9:01 提交了 12 张发票的小租户要排在所有这 40,000 张后面等待。没有任何东西坏掉了，然而几百位顾客看到他们的发票“卡住了”，而一位顾客得到了极好的吞吐量。

## 重构后的方案

给每一个租户一份有界的共享资源份额，并在租户之间公平地调度，而不是按到达顺序调度。下面的调度器为每个租户维护一个队列，并以轮询的顺序为租户提供服务，同时限制任何一个单独的租户在同一时间可以占用的工作进程数量。准入控制会拒绝那些会把一个租户的积压推到超过一个配额的提交，使调用方得到一个清晰的信号，而不是一个不断增长的队列。

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

export class TenantQuotaExceededError extends Error {
  constructor(public readonly tenantId: string, public readonly backlog: number) {
    super(`Tenant ${tenantId} has ${backlog} jobs queued; try again later`);
    this.name = "TenantQuotaExceededError";
  }
}

interface FairSchedulerOptions {
  concurrency: number;          // total workers
  maxActivePerTenant: number;   // cap on workers one tenant can hold
  maxBacklogPerTenant: number;  // admission control
}

export class FairInvoiceScheduler {
  private readonly queues = new Map<string, InvoiceJob[]>();
  private readonly activeByTenant = new Map<string, number>();
  private readonly ring: string[] = []; // tenants with queued work, in round-robin order
  private active = 0;

  constructor(
    private readonly options: FairSchedulerOptions,
    private readonly work: (job: InvoiceJob) => Promise<void>,
  ) {}

  submit(tenantId: string, jobs: InvoiceJob[]): void {
    const queue = this.queues.get(tenantId) ?? [];
    if (queue.length + jobs.length > this.options.maxBacklogPerTenant) {
      throw new TenantQuotaExceededError(tenantId, queue.length);
    }
    if (queue.length === 0) this.ring.push(tenantId);
    queue.push(...jobs);
    this.queues.set(tenantId, queue);
    this.pump();
  }

  private pump(): void {
    let skipped = 0;
    while (this.active < this.options.concurrency && this.ring.length > 0 && skipped < this.ring.length) {
      const tenantId = this.ring.shift()!;
      const queue = this.queues.get(tenantId)!;
      const tenantActive = this.activeByTenant.get(tenantId) ?? 0;

      if (tenantActive >= this.options.maxActivePerTenant) {
        this.ring.push(tenantId); // at its cap; give others a turn
        skipped++;
        continue;
      }

      skipped = 0;
      const job = queue.shift()!;
      if (queue.length > 0) this.ring.push(tenantId);
      else this.queues.delete(tenantId);

      this.active++;
      this.activeByTenant.set(tenantId, tenantActive + 1);
      this.work(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.activeByTenant.set(tenantId, (this.activeByTenant.get(tenantId) ?? 1) - 1);
          this.pump();
        });
    }
  }
}

// Usage: 16 workers, no tenant may hold more than 6, backlog capped at 50,000.
declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

const scheduler = new FairInvoiceScheduler(
  { concurrency: 16, maxActivePerTenant: 6, maxBacklogPerTenant: 50_000 },
  renderInvoicePdf,
);

export function handleBatchRequest(tenantId: string, invoiceIds: string[]): { status: number; body: string } {
  try {
    scheduler.submit(tenantId, invoiceIds.map((invoiceId) => ({ tenantId, invoiceId })));
    return { status: 202, body: "accepted" };
  } catch (error) {
    if (error instanceof TenantQuotaExceededError) return { status: 429, body: error.message };
    throw error;
  }
}
```

现在，那个大租户最多使用 16 个工作进程中的 6 个，它的批次仍然能完成（大约 22 分钟，而不是 8 分钟），而那个小租户的 12 张发票在不到一秒钟之内就开始处理了。当其他人都不忙时，进一步的改进可以让大租户借用空闲的容量；一个保持工作的调度器会在其他队列为空时提高每租户的上限。

公平调度是其中一层。一个完整的方法通常会组合好几层：

- **在边缘进行每租户的[限流](../限流/)**，常常使用一个[令牌桶](https://en.wikipedia.org/wiki/Token_bucket)，使请求的突发在到达共享资源之前就受到限制。速率限制针对每一个客户端执行一份契约；[节流](../节流/)是当整个系统接近容量时降级或拒绝工作的更宽泛的实践。你常常两者都需要。
- **针对不同工作负载类型的[舱壁](../舱壁/)分区**，例如为交互式请求和批量导出分别设置工作进程池，使一个批处理永远无法让交互式流量得不到资源。
- **分层放置。** 使用[部署标记](../部署标记/)或一个专用的数据库，把使用量过大的租户迁移到专用的容量上。许多 SaaS 产品把这作为一个高级层级来出售。
- **[混洗分片](../混洗分片/)**把每一个租户分配给一个小的、随机的工作进程或节点子集，使一个吵闹的租户只影响那几个恰好与它共享同一个子集的租户。
- **[优先级队列](../优先级队列/)处理**，当某些工作更紧急时，不过仅有优先级并不等于公平：一个高优先级的吵闹租户仍然会让它的同伴得不到资源。
- **每租户的遥测。** 给每一个指标、日志和追踪都打上一个租户标识符。你无法管理你无法归因的东西。

## 何时使用

在以下情况下，接受一些吵闹邻居的风险是一个合理的、有意为之的权衡：

- **租户很少、相似并且值得信任。** 拥有可比工作负载的内部团队，可能还不值得设置每租户的控制。
- **成本占主导地位，而服务水平是尽力而为的。** 一个免费层级可以松散地共享容量，只要付费层级与它隔离开来。
- **相对于任何一个租户，空闲容量都很大。** 如果最大的租户最多只能使用系统的一小部分，争用就不会对其他人造成太大的伤害。
- **你在验证一个产品。** 在早期，使用简单的共享基础设施发布，对每租户的使用情况进行埋点，并在你看到真实的不平衡之后再添加隔离。

## 何时不使用

- **当租户有合同规定的服务水平时。** 付费的顾客不应当依赖于彼此的行为。
- **当工作负载相差几个数量级时。** 批量作业和交互式请求绝不能共享一个没有边界的池。
- **当租户运行你无法控制的代码或查询时。** 用户自定义的报表、脚本或集成可能会消耗没有边界的资源。
- **当一个单独租户的失败模式可能影响到每个人时。** 一位顾客的集成中的一个重试循环，绝不应当变成一次波及整个系统的事故。

## 相关模式

- [多租户](../多租户/)：让吵闹的邻居成为可能的架构；这个反模式是它主要的运营风险。
- [舱壁](../舱壁/)：对资源进行分区，使一个消费者无法耗尽其他人所需要的东西。
- [限流](../限流/)：在边缘为每一个租户的请求速率设定边界。
- [节流](../节流/)：在容量耗尽时拒绝或降级工作的全系统控制。
- [混洗分片](../混洗分片/)：限制有多少租户与任何一个吵闹的租户命运与共。
- [部署标记](../部署标记/)：把大租户迁移到它们自己的技术栈副本之上。
- [优先级队列](../优先级队列/)：按重要性对工作进行排序，与公平调度互为补充。
- [基于队列的负载均衡](../基于队列的负载均衡/)：平滑突发流量，但需要每租户的公平性，以避免变成示例中那个共享的 FIFO。

## 参考文献与延伸阅读

- Microsoft，“Noisy Neighbor antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Microsoft，“Architect multitenant solutions on Azure”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft，“Bulkhead pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- David Yanacek，“Fairness in multi-tenant systems”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Colm MacCárthaigh，“Workload isolation using shuffle-sharding”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”，涵盖了每位顾客的限制。<https://sre.google/sre-book/handling-overload/>
- Wikipedia，“Multitenancy”。<https://en.wikipedia.org/wiki/Multitenancy>
- Wikipedia，“Cloud computing issues”，其中讨论了租户之间的性能干扰。<https://en.wikipedia.org/wiki/Cloud_computing_issues>
