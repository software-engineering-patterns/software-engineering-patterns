---
title: 服务注册表
slug: 服务注册表
category: microservices
kind: pattern
summary: 维护一个记录服务实例及其网络位置的实时数据库，使客户端和路由器可以在运行时找到健康的实例。
aliases:
  - 服务目录
  - 发现服务器
  - Service Directory
  - Discovery Server
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - infrastructure
related:
  - 客户端发现
  - 服务端发现
  - 自注册
  - 第三方注册
  - 健康端点监控
  - 心跳
  - 租约
  - 注册表
---
# 服务注册表

## 概要

服务注册表是一个数据库，记录着一个系统中的服务、每一个服务当前正在运行的实例，以及在哪里可以访问到它们。实例在启动时被添加，在停止或者不再响应健康检查时被移除。客户端、网关和负载均衡器查询它，把一个像 `payments` 这样的逻辑名称转换为一个当前的地址列表。

## 别名

服务目录（Service Directory）、发现服务器（Discovery Server）、服务目录（Service Catalog，在某些产品中）。不要把它与 *Patterns of Enterprise Application Architecture* 中对象层面的[注册表](../注册表/)相混淆，后者是一个用于查找其他对象的众所周知的进程内对象；也不要把它与一个容器镜像仓库相混淆。

## 意图

通过维护一个权威的、持续更新的、从服务名称到健康实例地址的映射，把服务的消费者与服务提供者的网络位置解耦。

## 问题

一个支付服务运行在一个自动扩缩容的集群上。在一个安静的早晨，有三个实例；到了午餐时间，有十四个。每一个实例在启动时都会得到一个由容器调度器分配的 IP 地址和端口。滚动部署每周都会好几次替换每一个实例，而偶尔会有实例崩溃，并被重新调度到一台不同的主机上。

结账服务需要调用支付服务。一个列出了 `10.0.4.17:8080` 等地址的配置文件在几分钟之内就会出错。指向一个固定的负载均衡器地址会有所帮助，但仍然需要有人告诉负载均衡器哪些实例存在以及哪些是健康的。一条静态的 DNS 记录变更起来很慢，并且忽略了健康状况。无论由什么来回答“支付服务现在在哪里？”，它都必须像集群一样快速地变化，并且必须停止分发已经死亡的实例的地址。

## 背景与制约因素

- **实例是动态的。** 自动扩缩容、部署和失败会不断地改变地址。
- **消费者希望使用稳定的名称。** 代码应当写“payments”，而不是一个 IP 地址。
- **陈旧的条目会导致错误。** 把流量路由到一个死亡的实例会造成超时和重试。
- **注册表是关键的。** 如果什么都找不到任何东西，整个系统就会停止，所以它必须是高可用的。
- **一致性与可用性。** 在一次网络分区期间，注册表应当拒绝回答，还是用可能陈旧的数据回答？（参见 [CAP 定理](https://en.wikipedia.org/wiki/CAP_theorem)。）
- **查找负载很高。** 每一次调用都可能变成一次查找；消费者需要缓存和变更通知。

## 解决方案

运行一个专用的、被复制的注册表服务。它暴露一个小的 API：

- **注册**：一个实例（或者代表它的某个东西）记录服务名称、实例 ID、地址、端口，以及诸如版本、可用区和协议之类的元数据。
- **续期或健康检查**：注册表得知一个实例仍然存活，要么通过对一个有时限的[租约](../租约/)的[心跳](../心跳/)续期，要么通过主动探测一个[健康端点监控](../健康端点监控/)。
- **注销**：一个实例在优雅关闭时被移除，或者在它的租约过期或健康检查失败时被自动移除。
- **查询与监视**：消费者请求一个服务的健康实例，并且可以订阅变更，而不是进行轮询。

另外两个决策塑造了你的发现设计的其余部分：

- **由谁注册？** 实例自己（[自注册](../自注册/)），或者一个监视部署平台的单独的注册器（[第三方注册](../第三方注册/)）。
- **由谁查询？** 调用方客户端（[客户端发现](../客户端发现/)），或者位于中间的一个路由器、负载均衡器或网关（[服务端发现](../服务端发现/)）。

参与者有：

- **注册表**：被复制的实例记录存储，通常构建在一个诸如 [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) 之类的共识协议或者对等复制之上。
- **服务实例**：一个有地址的、正在运行的服务副本。
- **注册器**：写入记录的实例本身或者一个平台组件。
- **消费者**：读取记录的一个客户端、网关或路由器。
- **健康检查器**：决定哪些记录仍然有效的机制。

## 结构

```mermaid
sequenceDiagram
    participant P as Payments instance
    participant R as Service registry
    participant C as Checkout (consumer)
    P->>R: register(payments, 10.0.4.17:8080, ttl=15s)
    loop every 5s
        P->>R: renew(instanceId)
    end
    C->>R: lookup(payments)
    R-->>C: [10.0.4.17:8080, 10.0.6.3:8080]
    C->>P: POST /charges
    Note over P,R: instance crashes, renewals stop
    R->>R: lease expires, remove instance
    R-->>C: change notification: instance removed
```

实例带着一个生存时间（TTL）进行注册，并以一个固定的间隔对它进行续期。消费者查找当前的列表并缓存它。当续期停止时，租约过期，注册表移除这个实例并通知监视者，所以消费者会在大约一个 TTL 之内停止向它发送流量。

## 示例

这个内存中的注册表展示了核心的机制：基于租约的注册、过期、按元数据过滤，以及让消费者可以等待变更而不是进行轮询的带版本的监视。一个生产环境的注册表会在好几个节点之间复制这个状态。

```typescript
export interface InstanceRecord {
  service: string;
  instanceId: string;
  host: string;
  port: number;
  metadata: Record<string, string>; // e.g. { version: "2.3.1", zone: "us-east-1a" }
}

interface Entry extends InstanceRecord {
  expiresAt: number;
}

type Watcher = (instances: InstanceRecord[], index: number) => void;

export class ServiceRegistry {
  private readonly entries = new Map<string, Map<string, Entry>>();
  private readonly watchers = new Map<string, Set<Watcher>>();
  private index = 0; // increases on every change, like a version number
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly ttlMs = 15_000,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), 1_000);
  }

  close(): void {
    clearInterval(this.sweeper);
  }

  register(record: InstanceRecord): void {
    const byId = this.entries.get(record.service) ?? new Map<string, Entry>();
    byId.set(record.instanceId, { ...record, expiresAt: this.now() + this.ttlMs });
    this.entries.set(record.service, byId);
    this.changed(record.service);
  }

  renew(service: string, instanceId: string): boolean {
    const entry = this.entries.get(service)?.get(instanceId);
    if (!entry) return false; // caller must re-register, e.g. after the registry restarted
    entry.expiresAt = this.now() + this.ttlMs;
    return true;
  }

  deregister(service: string, instanceId: string): void {
    if (this.entries.get(service)?.delete(instanceId)) this.changed(service);
  }

  lookup(service: string, filter: Record<string, string> = {}): InstanceRecord[] {
    const now = this.now();
    return [...(this.entries.get(service)?.values() ?? [])]
      .filter((e) => e.expiresAt > now)
      .filter((e) => Object.entries(filter).every(([k, v]) => e.metadata[k] === v))
      .map(({ expiresAt: _expiresAt, ...record }) => record);
  }

  // Resolves when the service's instance list changes after knownIndex, or after waitMs.
  watch(service: string, knownIndex: number, waitMs = 30_000): Promise<{ instances: InstanceRecord[]; index: number }> {
    if (this.index > knownIndex) return Promise.resolve({ instances: this.lookup(service), index: this.index });
    return new Promise((resolve) => {
      const set = this.watchers.get(service) ?? new Set<Watcher>();
      const done: Watcher = (instances, index) => {
        clearTimeout(timer);
        set.delete(done);
        resolve({ instances, index });
      };
      const timer = setTimeout(() => done(this.lookup(service), this.index), waitMs);
      set.add(done);
      this.watchers.set(service, set);
    });
  }

  private expire(): void {
    const now = this.now();
    for (const [service, byId] of this.entries) {
      let removed = false;
      for (const [id, entry] of byId) {
        if (entry.expiresAt <= now) {
          byId.delete(id);
          removed = true;
        }
      }
      if (removed) this.changed(service);
    }
  }

  private changed(service: string): void {
    this.index++;
    const instances = this.lookup(service);
    for (const notify of [...(this.watchers.get(service) ?? [])]) notify(instances, this.index);
  }
}

// Usage
const registry = new ServiceRegistry(15_000);
registry.register({
  service: "payments",
  instanceId: "payments-7f9c",
  host: "10.0.4.17",
  port: 8080,
  metadata: { version: "2.3.1", zone: "us-east-1a" },
});

const { index } = await registry.watch("payments", -1);
console.log(registry.lookup("payments", { zone: "us-east-1a" }));

// A consumer waits for the next change, then refreshes its cache.
registry.watch("payments", index).then(({ instances }) => {
  console.log(`payments now has ${instances.length} instance(s)`);
});
registry.deregister("payments", "payments-7f9c");
```

`index` 的工作方式就像 Consul 中的修改索引或者 etcd 中的修订号：一个消费者记住它看到的最后一个索引，并请求只在存在更新的东西时才被唤醒。这把数以千计的轮询客户端变成了数量不多的被挂起的请求，并且让一个消费者可以检测到它错过了变更。

## 何时使用

- 由于自动扩缩容、容器或频繁的部署，服务实例有着动态的地址。
- 你在一个已经提供了发现功能的平台之外运行，或者跨越好几个需要一个共享视图的平台运行。
- 消费者需要实例的元数据（版本、可用区、协议、权重）来进行更智能的路由或金丝雀发布。
- 你正在实现[客户端发现](../客户端发现/)，或者需要为[服务端发现](../服务端发现/)的一个路由器提供数据。

## 何时不使用

- 你的平台已经提供了一个注册表。Kubernetes 为每一个 Service 维护端点，并通过集群 DNS 暴露它们；在它旁边运行第二个注册表会增加一个需要保持同步的事实来源。
- 地址很少改变；位于一个负载均衡器或一个静态 DNS 名称后面的几台固定主机会更简单。
- 你只需要配置少数几个外部依赖；[外部化配置](../外部化配置/)就足够了。
- 你无法运维一个被复制的、高可用的集群。一个脆弱的注册表比没有注册表更糟糕。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消费者使用逻辑名称，不受扩缩容和重新部署的影响 | 又一个需要运行、保护、升级和监控的关键系统 |
| 失败的实例会被自动移除 | 条目可能会陈旧长达一个 TTL，所以客户端仍然需要重试 |
| 丰富的元数据使感知可用区的路由和金丝雀成为可能 | 注册和健康逻辑必须与每一个服务或平台集成 |
| 监视能把变更快速地推送给许多消费者 | 在分区下选择一致性还是可用性会带来真实的后果 |

核心矛盾在于新鲜度与可用性之间。一个强一致的注册表（ZooKeeper、etcd、Consul 服务器）永远不会给出相互冲突的答案，但在它失去法定人数时可能会拒绝写入。一个可用性优先的注册表（默认模式下的 Netflix Eureka）在分区期间会继续回答，可能使用陈旧的数据，甚至在它怀疑是网络而不是实例出了问题时会停止让条目过期。对于发现而言，一个被客户端配合重试和超时来对待的、稍微陈旧的列表，通常好过根本没有列表，这就是为什么许多设计会在消费者一侧积极地进行缓存。

## 实现要点

- **使用租约，而不是永久的记录。** 每一个注册都应当在没有续期时过期，否则已经停止的实例会永远逗留下去。
- **一起调整 TTL 和续期间隔。** 以 TTL 的三分之一或更短的间隔进行续期，使一次丢失的心跳不会驱逐一个健康的实例。
- **检查就绪状态，而不仅仅是存活状态。** 一个已经启动、但仍在预热缓存或迁移其模式的实例还不应当接收流量。
- **在消费者中进行缓存**，并在注册表无法访问时继续使用最后已知的列表。
- **防范大规模驱逐。** 如果大多数实例同时消失了，在清空列表之前先怀疑是网络问题（Eureka 把这称为自我保护）。
- **保护写入。** 任何能够注册一个实例的人都能劫持流量；要求对注册进行认证和授权。
- **测试。** 在集成测试中模拟崩溃（没有注销）、缓慢的心跳以及注册表重启，以检查实例会重新注册而消费者会恢复。

## 已知应用

Netflix Eureka 是一个为 AWS 构建、并被集成到 Spring Cloud 中的注册表。HashiCorp Consul 提供了一个带有健康检查、DNS 和 HTTP 接口以及阻塞查询的目录。Apache ZooKeeper 和 etcd 是常常被用作注册表的基于共识的存储；etcd 支撑着 Kubernetes API，而后者跟踪着每一个 Service 的端点。AWS Cloud Map 为云资源提供了一个托管的注册表。

## 相关模式

- [客户端发现](../客户端发现/)：消费者查询注册表并自己挑选一个实例。
- [服务端发现](../服务端发现/)：一个路由器或负载均衡器代表消费者查询注册表。
- [自注册](../自注册/)：每一个实例注册并续期它自己的记录。
- [第三方注册](../第三方注册/)：一个单独的注册器让注册表与部署平台保持同步。
- [健康端点监控](../健康端点监控/)：注册表或注册器如何判定一个实例是健康的。
- [心跳](../心跳/)和[租约](../租约/)：会过期的注册背后的存活机制。
- [注册表](../注册表/)：名字相似、范围小得多的进程内对象模式。
- [服务定位器模式](../服务定位器模式/)：按名称查找依赖的进程内对应物。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns: With Examples in Java*，Manning，2018 年，第 3 章，关于服务发现的一节。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Service registry”，microservices.io。<https://microservices.io/patterns/service-registry.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly，2021 年，关于服务发现的一章。<https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix，Eureka 项目及其 wiki。<https://github.com/Netflix/eureka>
- HashiCorp，Consul 文档。<https://developer.hashicorp.com/consul/docs>
- Kubernetes 文档，“Service”。<https://kubernetes.io/docs/concepts/services-networking/service/>
- Patrick Hunt、Mahadev Konar、Flavio P. Junqueira 和 Benjamin Reed，“ZooKeeper: Wait-free coordination for Internet-scale systems”，USENIX ATC 2010。
- Diego Ongaro 和 John Ousterhout，“In Search of an Understandable Consensus Algorithm”，USENIX ATC 2014。
- Wikipedia，“Service discovery”。<https://en.wikipedia.org/wiki/Service_discovery>
