---
title: 租约
slug: 租约
category: distributed-systems
kind: pattern
summary: 授予一个节点一项权利（归属、领导地位、一份缓存副本），除非持有者续约，否则它会在一段有界的时间之后自动到期，使一个崩溃的或被切断的持有者永远不会让系统永久阻塞。
aliases:
  - 限时租约
  - 基于租约的锁
  - Time-Bound Lease
  - Lease-Based Lock
tags:
  - coordination
  - fault-tolerance
  - leadership
  - distributed-systems
related:
  - 分布式锁
  - 防护令牌
  - 心跳
  - 领导者选举
  - 代时钟
  - 状态监视
  - 时钟约束等待
  - 复制日志
---
# 租约

## 概要

租约是一种有时间限制的授予。一个协调者在一段固定的时长内给一个节点某项权利，例如“你是唯一被允许运行计费作业的节点”或者“你可以缓存这个文件”。持有者必须在租约到期之前续约它。如果持有者崩溃了、挂起了或者失去了网络，它就会停止续约，租约就会耗尽，而协调者可以安全地把它授予其他人，而无需再听到原持有者的任何消息。

## 别名

限时租约（Time-bound lease）。一个建立在租约之上的锁有时被称为基于租约的锁（lease-based lock）；ZooKeeper 的会话和 etcd 的租约是以其他名称出现的租约实现。

## 意图

在一段有界的时期内给一个节点对一个资源的独占或特权访问，使系统可以在持有者故障时自动恢复，而无需持有者的配合，也无需猜测它是已经死掉了还是仅仅很慢。

## 问题

你运行着一组相同的调度器实例，而在任何时候都应当恰好有一个实例运行夜间计费任务。运行它两次会向客户重复扣费；不运行它则意味着没有人会收到账单。在一个共享存储中使用一个普通的锁看起来就是答案：谁先写入 `billing-run: owner=scheduler-2` 谁就获胜。

然后 `scheduler-2` 在进行到一半时被一个自动伸缩器终止了。它的锁行仍然留在那里。没有其他人能够获取这个锁，因为在存储看来，`scheduler-2` 仍然持有它。一位运维人员在凌晨 3 点被呼叫起来，手动删除一行数据。

根本的困难在于，在一个分布式系统中，你无法区分一个崩溃的节点与一个缓慢的节点，或者一个被[网络分区](https://en.wikipedia.org/wiki/Network_partition)切断的节点。任何等待持有者说“我完成了”的机制，在持有者无法说话时都会永远等待下去。你需要一种会自行结束的授予。

## 背景与制约因素

- **故障是无声的。** 一个死掉的持有者不会说再见。系统必须在没有它的情况下继续推进。
- **独占性很重要。** 同时有两个持有者意味着重复的工作、相互冲突的写入，或者脑裂的领导地位。
- **时钟是不完美的。** 每一个节点都用它自己的时钟测量时间，而时钟会漂移。在一台机器上测量的时长只是近似地与另一台机器上的时长相匹配。
- **进程会暂停。** 垃圾回收、虚拟机迁移和交换可能会让一个进程冻结好几秒钟，而它自己毫无察觉。
- **恢复速度与稳定性相互竞争。** 短的租约恢复得很快，但会消耗更多的续约流量，并有在短暂的小故障期间到期的风险；长的租约很廉价，但在一次崩溃之后会让资源无主的时间更长。
- **协调者必须是可靠的。** 如果租约状态本身可能丢失，或者在副本之间产生分歧，独占性就不复存在了。

## 解决方案

把租约存储在一个本身就具备容错能力的协调者中，通常是一个通过一个[复制日志](../复制日志/)复制其状态的小型的、基于共识的集群。一个租约有一个名称、一个持有者、一个存活时间（TTL）和一个到期时间。协议是：

1. **获取。** 一个节点带着一个 TTL 请求租约。如果没有人持有它，或者当前的租约已经到期，协调者就授予它，记录持有者，并返回一个在每一次新的授予时都会增加的租约 ID。
2. **续约。** 持有者定期地刷新租约，通常是每隔 TTL 的三分之一，这会把到期时间向后推。续约就像一个携带着权力的[心跳](../心跳/)。
3. **释放。** 一个提前完成的持有者会显式地释放租约，使其他节点无需等待。
4. **到期。** 协调者使用它自己的单调时钟检查到期时间。一个到期的租约会被移除，而下一个获取者会得到它。

关键的约束在持有者一方。持有者在发送获取或续约请求**之前**就启动它自己的定时器，并且只把租约视为在那个启动时间加上 TTL、再减去一个用于时钟漂移的安全余量之前有效。因为持有者的定时器比协调者的启动得更早，所以持有者总是相信租约比协调者认为的结束得更早。当持有者无法及时续约时，它会在其他任何节点能够被授予租约之前停止根据租约采取行动。

机器之间的时钟漂移是有界的，但却是真实存在的，所以余量很重要。租约 ID 也很重要：一个曾经被暂停的持有者可能会在醒来时相信它仍然持有租约。把租约 ID 作为一个[防护令牌](../防护令牌/)传递给下游资源，可以让它们拒绝陈旧持有者的写入。

参与者有：

- **协调者（租约管理器）**：存储、授予、续约和让租约到期，全部使用它自己的单调时钟。
- **租约持有者**：获取、续约和释放租约，并追踪它自己对有效性的保守看法。
- **被保护的资源**：租约所守护的作业、分区或数据；理想情况下，它会检查防护令牌。
- **竞争者**：等待在租约空闲时获取它的其他节点，常常是通过监视租约键。

## 结构

```mermaid
sequenceDiagram
    participant A as Scheduler A
    participant C as Lease coordinator
    participant B as Scheduler B
    A->>C: acquire("billing-run", ttl 15s)
    C-->>A: granted, leaseId 41
    loop every 5s
        A->>C: renew("billing-run", 41)
        C-->>A: renewed
    end
    Note over A: process pauses or crashes
    B->>C: acquire("billing-run")
    C-->>B: held by A
    Note over C: no renewal for 15s, lease 41 expires
    B->>C: acquire("billing-run", ttl 15s)
    C-->>B: granted, leaseId 42
```

调度器 A 获取了租约，并在每一次到期之前很早就续约它。当 A 停止续约时，协调者会在完整的 TTL 期间保留这个租约，因为它无法分辨 A 是死掉了还是很慢。只有在 TTL 过去之后，B 才会得到这个租约，并带有一个更高的租约 ID。如果 A 之后醒来，它自己的定时器已经告诉它租约没有了，而如果它无论如何都试图写入，更高的租约 ID 可以让存储拒绝它。

## 示例

下面的协调者是一个诸如 etcd 之类的基于共识的存储所提供的东西的内存模型。它使用 `performance.now()`，一个单调时钟，所以挂钟的调整无法延长或缩短租约。

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface LeaseGrant {
  readonly name: string;
  readonly holder: string;
  readonly leaseId: number;
  readonly ttlMs: number;
}

interface LeaseRecord extends LeaseGrant {
  expiresAt: number; // coordinator's monotonic clock
}

export class LeaseCoordinator {
  private readonly leases = new Map<string, LeaseRecord>();
  private lastLeaseId = 0;

  constructor(private readonly now: () => number = () => performance.now()) {}

  acquire(name: string, holder: string, ttlMs: number): LeaseGrant | undefined {
    const current = this.leases.get(name);
    if (current && current.expiresAt > this.now()) return undefined;
    const record: LeaseRecord = {
      name, holder, ttlMs, leaseId: ++this.lastLeaseId, expiresAt: this.now() + ttlMs,
    };
    this.leases.set(name, record);
    return record;
  }

  renew(name: string, leaseId: number): boolean {
    const current = this.leases.get(name);
    if (!current || current.leaseId !== leaseId || current.expiresAt <= this.now()) return false;
    current.expiresAt = this.now() + current.ttlMs;
    return true;
  }

  release(name: string, leaseId: number): void {
    if (this.leases.get(name)?.leaseId === leaseId) this.leases.delete(name);
  }

  currentLeaseId(name: string): number | undefined {
    const current = this.leases.get(name);
    return current && current.expiresAt > this.now() ? current.leaseId : undefined;
  }
}
```

持有者保存一个保守的本地截止时间，在 TTL 的三分之一处续约，并暴露一个 `AbortSignal`，它会在持有者再也无法确定自己持有租约的那一刻触发。

```typescript
export class LeaseHolder {
  private grant: LeaseGrant | undefined;
  private validUntil = 0;
  private renewTimer: NodeJS.Timeout | undefined;
  private controller = new AbortController();

  constructor(
    private readonly coordinator: LeaseCoordinator,
    private readonly name: string,
    private readonly nodeId: string,
    private readonly ttlMs = 15_000,
    private readonly driftMarginMs = 500,
  ) {}

  get leaseId(): number | undefined {
    return this.isValid() ? this.grant?.leaseId : undefined;
  }

  get signal(): AbortSignal {
    return this.controller.signal;
  }

  isValid(): boolean {
    return this.grant !== undefined && performance.now() < this.validUntil;
  }

  async tryAcquire(): Promise<boolean> {
    const sentAt = performance.now(); // start the clock before the request
    const grant = this.coordinator.acquire(this.name, this.nodeId, this.ttlMs);
    if (!grant) return false;
    this.grant = grant;
    this.controller = new AbortController();
    this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
    this.scheduleRenewal();
    return true;
  }

  private scheduleRenewal(): void {
    this.renewTimer = setTimeout(() => this.renew(), this.ttlMs / 3);
  }

  private renew(): void {
    if (!this.grant) return;
    const sentAt = performance.now();
    if (sentAt < this.validUntil && this.coordinator.renew(this.name, this.grant.leaseId)) {
      this.validUntil = sentAt + this.ttlMs - this.driftMarginMs;
      this.scheduleRenewal();
    } else {
      this.lose();
    }
  }

  release(): void {
    if (this.grant) this.coordinator.release(this.name, this.grant.leaseId);
    this.lose();
  }

  private lose(): void {
    clearTimeout(this.renewTimer);
    this.grant = undefined;
    this.controller.abort(new Error(`lease ${this.name} lost`));
  }
}
```

这里两个调度器实例争夺计费运行。获胜者在每一次写入时都传递它的租约 ID，使账单存储可以把一个陈旧的持有者隔离在外。

```typescript
interface InvoiceStore {
  writeInvoice(customerId: string, cents: number, fencingToken: number): Promise<void>;
}

async function runBillingIfLeader(holder: LeaseHolder, store: InvoiceStore, customers: string[]) {
  if (!(await holder.tryAcquire())) return "another instance is billing";
  try {
    for (const customerId of customers) {
      holder.signal.throwIfAborted(); // stop the moment the lease is in doubt
      const token = holder.leaseId;
      if (token === undefined) throw new Error("lease expired before write");
      await store.writeInvoice(customerId, 4_900, token);
    }
    return "billing complete";
  } finally {
    holder.release();
  }
}

const coordinator = new LeaseCoordinator();
const seenTokens = new Map<string, number>();
const store: InvoiceStore = {
  async writeInvoice(customerId, cents, token) {
    const highest = seenTokens.get("billing") ?? 0;
    if (token < highest) throw new Error(`stale lease ${token}; current is ${highest}`);
    seenTokens.set("billing", token);
    await sleep(5);
    console.log(`invoiced ${customerId} ${cents} cents under lease ${token}`);
  },
};

const a = new LeaseHolder(coordinator, "billing-run", "scheduler-a");
const b = new LeaseHolder(coordinator, "billing-run", "scheduler-b");
const results = await Promise.all([
  runBillingIfLeader(a, store, ["cus_1", "cus_2"]),
  runBillingIfLeader(b, store, ["cus_1", "cus_2"]),
]);
console.log(results); // one "billing complete", one "another instance is billing"
```

在生产环境中，协调者是远程的，所以 `acquire` 和 `renew` 会变成带有超时的网络调用。重要的部分在这种变化中都得以保留：本地截止时间在请求被发送之前就开始计时，续约间隔为两到三次失败的尝试留出了空间，而防护令牌会随每一个副作用一起传递。

## 何时使用

- 在任何时候都应当恰好有一个节点扮演一个角色（调度器、分区拥有者、一个组的领导者），并且故障必须被自动恢复。
- 你分发一项持有者可能永远不会归还的权利，因为它可能会崩溃或者变得无法访问：锁、缓存的副本、对一个范围的归属。
- 一个副本需要在本地提供读取，而无需每次读取都进行一轮共识，并且你可以限定时钟漂移（领导者租约、范围租约持有者）。
- 客户端注册了应当在客户端消失时随之消失的临时状态（服务注册、在线状态）。
- 你已经拥有一个一致的协调者，例如 etcd、ZooKeeper、Consul，或者一个带有条件写入的数据库。

## 何时不使用

- 正确性依赖于持有者永远不会与一个继任者重叠，而被保护的资源无法检查一个防护令牌。一个被暂停的进程可能会比它的租约活得更久；仅凭一个租约无法防止这一点。
- 你的节点上的时钟可能会跳变，或者以相差悬殊的速率运行（无人管理的硬件、挂起的笔记本电脑、某些虚拟化环境），而你无法限定漂移。
- 工作是幂等的，重复是无害的。在每一个节点上运行它，或者使用一个[幂等键](../幂等键/)，比协调独占性更简单。
- 你只需要存活信息，而不需要权力。一个[心跳](../心跳/)就足够了。
- 协调者本身是一台单一的、未被复制的服务器。它的故障会丢失所有的租约，而它的恢复必须等待最长的 TTL 过去之后才能授予任何新的租约。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 自动地从崩溃的或被分区的持有者那里恢复 | 恢复最多需要一个完整的 TTL，在此期间资源是无主的 |
| 无需区分死掉的节点与缓慢的节点 | 依赖于持有者与协调者之间有界的时钟漂移 |
| 续约同时也是一个存活信号 | 除非进行了防护，否则一个被暂停的持有者在到期之后仍然可能采取行动 |
| 让领导者租约和范围租约可以进行廉价的本地读取 | 续约流量随着租约的数量而增长，随着 TTL 的增长而减少 |
| 很容易建立在任何带有条件写入的一致存储之上 | 选择 TTL 是一个真正的调优问题，没有普适的答案 |

核心矛盾在于 TTL。一个短的 TTL 带来快速的故障转移，但也带来更多的续约负载，以及当一个持有者遇到一次短暂的网络或垃圾回收停顿时更多的虚假到期。一个长的 TTL 平稳而廉价，但在一次真正的故障之后会让资源无主的时间更长。大多数系统会选定在几秒钟到一分钟之间，在 TTL 的三分之一处续约，并加上防护，使一次虚假的到期只会浪费一些工作，而不会损坏数据。

## 实现要点

- **使用单调时钟。** 用 `performance.now()` 或 `process.hrtime.bigint()` 测量时长，永远不要用 `Date.now()`，它可能会在 NTP 校正挂钟时跳变。
- **让持有者的时钟提前启动。** 在发送请求之前记录时间，而不是在响应到达时。这样网络延迟就会对你有利。
- **减去一个漂移余量。** 机器之间的[时钟漂移](https://en.wikipedia.org/wiki/Clock_drift)通常很小，但一个占 TTL 百分之几的余量可以覆盖它。
- **协调者的故障转移。** 一个不知道现有租约最后一次是何时被续约的新协调者领导者，必须假设它们刚刚被续约过，并在让每一个租约到期之前给它一个完整的 TTL。Joshi 对这个模式的描述指出了这一点；它让租约在领导者更换之间保持安全。
- **对副作用进行防护。** 给每一次授予一个严格递增的 ID（[代时钟](../代时钟/)风格），并让存储拒绝更低的 ID。Martin Kleppmann 对分布式加锁的分析解释了为什么这是必要的。
- **让竞争者进行监视。** 竞争者可以用[状态监视](../状态监视/)订阅租约键，而不是进行轮询，并在它被删除或到期时立即尝试获取。
- **用一个可注入的时钟进行测试。** 协调者的 `now` 参数让测试可以推进时间并验证到期，而无需休眠。

## 已知应用

- Gray 和 Cheriton 在 1989 年引入了租约，用于在 V 分布式系统中保持缓存文件的一致性。
- Google 的 Chubby 锁服务用租约授予会话和锁，而 Chubby 的主节点本身就持有一个主节点租约。
- etcd 暴露了带有 TTL 的租约；附加在一个租约上的键会在租约到期时被删除，而基于 etcd 的领导者选举就建立在它们之上。
- Apache ZooKeeper 的会话表现得就像租约：临时节点会在会话超时时消失。
- Kubernetes 把 `coordination.k8s.io` API 组中的 Lease 对象用于节点心跳以及控制器副本之间的领导者选举。
- CockroachDB 给每一个范围分配一个租约持有者，它为那个范围提供读取并协调写入。
- HDFS 客户端在它们正在写入的文件上持有租约，NameNode 会在这些租约到期时回收它们。

## 相关模式

- [分布式锁](../分布式锁/)：一个锁是租约的一种用法；让锁具有时间限制正是让它能够挺过一个崩溃的持有者的原因。
- [防护令牌](../防护令牌/)：保护资源免受一个在被暂停期间租约已经到期的持有者的影响。
- [心跳](../心跳/)：报告存活状态而不授予权力；租约续约两者兼而有之。
- [领导者选举](../领导者选举/)：被选出的领导者常常持有一个租约，它定义了其领导地位被保证的时长。
- [代时钟](../代时钟/)：递增的租约 ID 充当代，对相继的持有者进行排序。
- [状态监视](../状态监视/)：让竞争者可以对一个租约被释放或到期作出反应。
- [时钟约束等待](../时钟约束等待/)：另一个把有界的时钟不确定性变成一个正确性论证的模式。
- [复制日志](../复制日志/)：协调者让租约状态保持持久和一致的方式。

## 参考文献与延伸阅读

- Cary G. Gray 和 David R. Cheriton，“Leases: An Efficient Fault-Tolerant Mechanism for Distributed File Cache Consistency”，Proceedings of the 12th ACM Symposium on Operating Systems Principles（SOSP），1989 年。<https://doi.org/10.1145/74850.74870>
- Unmesh Joshi，*Patterns of Distributed Systems*，Addison-Wesley，2023 年。<https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi，“Lease”，martinfowler.com。<https://martinfowler.com/articles/patterns-of-distributed-systems/lease.html>
- Mike Burrows，“The Chubby lock service for loosely-coupled distributed systems”，OSDI 2006。<https://research.google/pubs/the-chubby-lock-service-for-loosely-coupled-distributed-systems/>
- Martin Kleppmann，“How to do distributed locking”，2016 年。<https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 8 章“The Trouble with Distributed Systems”。<https://dataintensive.net/>
- Kubernetes 文档，“Leases”。<https://kubernetes.io/docs/concepts/architecture/leases/>
- etcd 文档，“etcd API”（租约 API）。<https://etcd.io/docs/v3.5/learning/api/>
- Wikipedia，“Lease (computer science)”。<https://en.wikipedia.org/wiki/Lease_(computer_science)>
