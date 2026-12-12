---
title: 直写缓存
slug: 直写缓存
category: data
kind: pattern
summary: 每一次写入都在同一个同步操作中写到记录系统和缓存，使缓存永远不会持有比最后一次成功写入更旧的数据。
aliases:
  - 直写缓存策略
  - Write-through caching
tags:
  - caching
  - consistency
  - data-access
  - performance
related:
  - 直读缓存
  - 回写缓存
  - 旁路缓存
  - 乐观并发控制
  - 物化视图
  - 变更数据捕获
---
# 直写缓存

## 概要

在一个直写缓存中，直到记录系统和缓存都持有新的值，一次写入才算完成。调用方等待数据库写入，然后用实际被存储的东西更新缓存，并且只有到那时写入才会返回。随后的读取会在缓存中找到新鲜的数据，代价是更慢的写入，以及一个被可能永远不会被读取的数据填满的缓存。

## 别名

直写缓存策略（write-through caching）。在硬件中，同一个术语指的是一种策略，其中一个 [CPU 缓存](https://en.wikipedia.org/wiki/CPU_cache)立即把每一次存储转发到主内存，与回写缓存相对。

## 意图

在每一次写入时让一个缓存与它的后端存储保持一致，使读者无需短 TTL 或单独的失效机制就可以信任被缓存的值，而记录系统仍然是持久的副本。

## 问题

设想一个结账服务，它在每一次购物车查看和每一个结账步骤中读取客户资料（配送地址、会员等级、保存的支付方式令牌）。资料用[旁路缓存](../旁路缓存/)和一个 10 分钟的 TTL 进行缓存，以让数据库保持安静。

一位客户搬家了。这位客户在账户页面中更新了配送地址，然后立即回到购物车并结账。结账服务从缓存中读取资料，仍然看到旧的地址，并把订单发往了以前的公寓。支持人员收到了一张工单，而团队把 TTL 缩短到 30 秒。数据库的负载增加到原来的三倍，而这个缺陷仍然会发生，只是不那么频繁了。

然后团队尝试“在更新数据库之后删除缓存条目”。这在大多数情况下是有效的，直到一个竞争出现了：一个读者未命中，加载了旧的行，被一次垃圾回收暂停所延迟，写入者更新了数据库并删除了键，然后被延迟的读者把旧的行写回了缓存。陈旧的地址现在又被缓存了 10 分钟。

团队想要的东西说起来很简单：在一次写入成功之后，缓存应当包含新的值。这正是直写所承诺的。

## 背景与制约因素

- **用户会读取他们自己的写入。** 在有人改变了某样东西之后，下一个界面必须显示这一变更。
- **读取占主导地位，但写入也很重要。** 缓存的存在是为了吸收读取，而数据仍然变化得足够频繁，使陈旧变得可见。
- **记录系统必须保持权威和持久。** 因为只有缓存持有一次写入而丢失它，在这里是不可接受的。
- **写入延迟有一些余地。** 给每一次写入增加一次缓存更新，通常是一两毫秒，是负担得起的。
- **存在并发的写入者。** 对同一个键的两次更新可能会发生竞争，而缓存最终不能持有更旧的那一个。
- **缓存可能会独立地失败。** 一次缓存中断不能破坏数据，也不能悄无声息地让陈旧的条目留存数小时。

## 解决方案

让针对被缓存数据的每一次写入都经过一个单一的组件，它首先写入记录系统，然后在报告成功之前，同步地用被存储的结果更新缓存。

参与者有：

- **客户端**：写入和读取数据的代码。
- **直写缓存**（或者一个包装它的仓储）：写入的唯一路径。它调用存储，然后更新缓存。
- **记录系统**：提交写入并分配一个版本或时间戳的数据库。
- **缓存存储**：按键持有条目的内存缓存或远程缓存。

几条规则让这个模式在实践中变得安全：

1. **首先写入存储。** 如果数据库写入失败，缓存不会被触及，而调用方会看到错误。首先写入缓存会让读者看到从未被提交的数据。
2. **缓存存储所返回的东西。** 使用被持久化的记录，包括服务器分配的字段，例如版本号和 `updatedAt`，而不是请求的载荷。
3. **永远不要让一个更旧的版本覆盖一个更新的版本。** 两个写入者可能以一种顺序提交，却以另一种顺序到达缓存。对缓存更新进行一次版本检查可以防止这一点。
4. **如果缓存更新失败，就删除键。** 一个缺失的条目只会让你付出一次加载的代价；一个陈旧的条目会让你付出一个错误答案的代价。

直写只处理写入的一侧。读取仍然需要一种针对未命中的策略，这就是为什么它几乎总是与一个[直读缓存](../直读缓存/)或旁路缓存的读取配对使用。把它与[回写缓存](../回写缓存/)比较一下，后者一旦缓存持有了写入就会确认它，并在之后更新存储：更快的写入，更弱的持久性。直写保持了持久性，并以延迟作为代价。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant WT as Write-through cache
    participant DB as System of record
    participant K as Cache store
    C->>WT: save(profile change)
    WT->>DB: UPDATE ... RETURNING version
    DB-->>WT: stored record (version 8)
    WT->>K: set if newer (version 8)
    K-->>WT: ok
    WT-->>C: stored record
    C->>WT: get(customerId)
    WT->>K: get
    K-->>WT: version 8
    WT-->>C: fresh profile
```

客户端看到的是一个操作。在内部，数据库首先提交，并交回带有它的新版本的被存储的记录。缓存更新使用那条记录，并拒绝替换一个更新的版本。紧跟在写入之后的一次读取，是一次带有新数据的缓存命中。

## 示例

缓存存储接口包含一个条件设置。对于一个进程内缓存，它是一次简单的比较；对于一个诸如 Redis 之类的远程缓存，你会以原子的方式实现它，例如用一个在写入之前比较版本的小型服务器端脚本。

```typescript
export interface Versioned {
  version: number;
}

export interface CacheStore<V extends Versioned> {
  get(key: string): Promise<V | undefined>;
  setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean>;
  delete(key: string): Promise<void>;
}

export class InMemoryCacheStore<V extends Versioned> implements CacheStore<V> {
  private readonly entries = new Map<string, { value: V; expiresAt: number }>();

  constructor(private readonly now: () => number = Date.now) {}

  async get(key: string): Promise<V | undefined> {
    const entry = this.entries.get(key);
    if (!entry || entry.expiresAt <= this.now()) return undefined;
    return entry.value;
  }

  async setIfNewer(key: string, value: V, ttlMs: number): Promise<boolean> {
    const current = await this.get(key);
    if (current && current.version >= value.version) return false;
    this.entries.set(key, { value, expiresAt: this.now() + ttlMs });
    return true;
  }

  async delete(key: string): Promise<void> {
    this.entries.delete(key);
  }
}
```

仓储是客户资料唯一的写入路径。它写入数据库，然后写入缓存，并在缓存行为异常时降级为“删除”。

```typescript
export interface CustomerProfile extends Versioned {
  customerId: string;
  shippingAddress: { line1: string; city: string; postalCode: string; country: string };
  loyaltyTier: "standard" | "silver" | "gold";
  updatedAt: string;
}

export type ProfileChange = Partial<Pick<CustomerProfile, "shippingAddress" | "loyaltyTier">>;

export interface ProfileTable {
  find(customerId: string): Promise<CustomerProfile | undefined>;
  // Applies the change with optimistic locking and returns the stored row.
  update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile>;
}

export class CustomerProfileRepository {
  private readonly ttlMs = 30 * 60_000;

  constructor(
    private readonly table: ProfileTable,
    private readonly cache: CacheStore<CustomerProfile>,
    private readonly onCacheError: (error: unknown) => void = console.warn,
  ) {}

  private key(customerId: string): string {
    return `customer-profile:v1:${customerId}`;
  }

  async get(customerId: string): Promise<CustomerProfile | undefined> {
    const key = this.key(customerId);
    const cached = await this.cache.get(key).catch(() => undefined);
    if (cached) return cached;
    const row = await this.table.find(customerId);
    if (row) await this.cache.setIfNewer(key, row, this.ttlMs).catch(this.onCacheError);
    return row;
  }

  async update(customerId: string, change: ProfileChange, expectedVersion: number): Promise<CustomerProfile> {
    const stored = await this.table.update(customerId, change, expectedVersion); // system of record first
    const key = this.key(customerId);
    try {
      await this.cache.setIfNewer(key, stored, this.ttlMs);
    } catch (error) {
      this.onCacheError(error);
      await this.cache.delete(key).catch(this.onCacheError); // a miss is better than a stale hit
    }
    return stored;
  }
}

// Usage in the account page handler and in checkout:
export async function changeAddress(
  profiles: CustomerProfileRepository,
  customerId: string,
  address: CustomerProfile["shippingAddress"],
  expectedVersion: number,
) {
  const saved = await profiles.update(customerId, { shippingAddress: address }, expectedVersion);
  return { version: saved.version, address: saved.shippingAddress };
}

export async function shippingAddressForCheckout(profiles: CustomerProfileRepository, customerId: string) {
  const profile = await profiles.get(customerId);
  if (!profile) throw new Error(`No profile for customer ${customerId}`);
  return profile.shippingAddress; // fresh, because every update wrote through
}
```

`expectedVersion` 参数是数据库一侧的[乐观并发控制](../乐观并发控制/)；它产生的版本让 `setIfNewer` 可以正确地对缓存更新进行排序。读取路径也使用 `setIfNewer`，这堵上了问题陈述中的那个竞争：一个持有版本 7 的被延迟的读者，无法覆盖写入者刚刚缓存的版本 8。

## 何时使用

- 用户期望立即看到他们自己的变更，而你希望继续从缓存中为这些读取提供服务。
- 写入远不如读取频繁，所以每一次写入的额外工作总体上只是一个小的代价。
- 对被缓存数据的所有写入都经过你所控制的代码，所以你可以保证它们会经过缓存。
- 数据有一个自然的版本、序列号或更新时间戳，你可以用它来对缓存更新进行排序。
- 你需要记录系统在任何时候都保持为持久的、权威的副本。

## 何时不使用

- 写入延迟至关重要，而写入路径上的每一毫秒都很重要。如果你能容忍持久性风险，就考虑[回写缓存](../回写缓存/)。
- 数据被写入的次数远多于被读取的次数，例如日志、指标或审计轨迹。你会用没有人读取的条目填满缓存。
- 其他系统直接写入同样的表（批处理作业、管理用的 SQL、另一个服务）。它们的写入绕过了缓存；改为使用[变更数据捕获](../变更数据捕获/)来更新缓存或使其失效。
- 被缓存的值是一个在许多行之上的派生视图，所以一次写入需要重新计算许多条目。一个[物化视图](../物化视图/)更合适。
- 旁路缓存读取上的一个短 TTL 已经给出了可以接受的新鲜度。更简单的方案胜出。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 写入之后的读取会看到新的值，无需等待 TTL | 每一次写入既要为数据库写入付出代价，也要为缓存更新付出代价 |
| 记录系统保持持久和权威 | 缓存被可能永远不会被读取的已写入数据填满（写放大） |
| 更新之后的未命中更少，因为缓存被刷新而不是被清空 | 只覆盖经过缓存的写入；带外的写入会留下陈旧的条目 |
| 简单的心智模型：缓存镜像了最后一次成功的写入 | 双重写入不是原子的：在两个步骤之间的一次崩溃可能会让旧的值一直被缓存到 TTL 过期 |
| 可以自然地与直读配对，形成一个完整的缓存层 | 并发的写入者需要版本控制来保持缓存的顺序正确 |

核心矛盾在于新鲜度与在没有一个共享事务的情况下让两个副本保持同步的代价之间。直写接近于“缓存总是与数据库相符”，但两次写入仍然是独立的操作，所以在它们之间的一次崩溃或网络故障会留下一个窗口。仍然保留一个 TTL 作为安全网，在缓存出错时删除，按版本对更新进行排序，并且对于在你的服务之外被写入的数据，添加变更数据捕获，而不是信任每一个写入者都记得缓存。

## 实现要点

- **顺序很重要：先数据库，后缓存。** 首先更新缓存会暴露未被提交的数据，而一次失败的提交会在缓存中留下一个谎言。
- **无论如何都保留一个 TTL。** 直写减少了陈旧，但并没有消除它。一个 TTL 限定了一次被遗漏的更新所造成的损害。
- **在远程缓存中使用原子的条件设置。** 从客户端进行的读取、比较、写入在多个进程之间是有竞争的。在缓存服务器之内进行比较。
- **考虑“更新”与“失效”。** 在写入时删除键（写失效）更简单，并且避免了缓存从未被读取的数据，代价是在下一次读取时的一次未命中。直写在原地进行更新。许多团队从失效开始，然后对热门的键转向直写。
- **决定是在每一次写入时都缓存，还是只缓存热门的键。** 对于大型数据集，只更新已经被缓存的条目，以避免写放大。
- **测试失败路径。** 模拟一次成功提交之后的缓存超时，并检查键最终被删除了，而不是变得陈旧。

## 已知应用

- Amazon DynamoDB Accelerator（DAX）把它自己描述为一个直写缓存：写入同步地发往 DynamoDB，然后条目缓存被更新。
- Amazon ElastiCache 的文档把直写描述为它的两种主要缓存策略之一，与惰性加载并列。
- 诸如 Ehcache 之类的 JCache（JSR 107）实现通过一个配置好的 `CacheWriter` 或 `CacheLoaderWriter` 支持直写。
- 当 Hazelcast 的 `MapStore` 的写入延迟为零时，它以直写模式运行。
- 许多处理器设计中的 CPU 缓存为某些内存区域提供直写，作为回写的一个替代方案。

## 相关模式

- [直读缓存](../直读缓存/)：通常的读取一侧的伙伴；它们一起构成一个完整的缓存层。
- [回写缓存](../回写缓存/)：从缓存确认写入，并在之后持久化；更快，但带有一个直写所避免的持久性风险。
- [旁路缓存](../旁路缓存/)：应用程序直接管理缓存，通常在写入时进行失效，而不是直写。
- [乐观并发控制](../乐观并发控制/)：提供让并发的缓存更新保持有序的版本号。
- [变更数据捕获](../变更数据捕获/)：根据数据库日志更新缓存或使其失效，捕获绕过应用程序的写入。
- [物化视图](../物化视图/)：用于一次写入无法廉价地刷新的派生读模型。

## 参考文献与延伸阅读

- Amazon Web Services，“Caching strategies for Memcached”，Amazon ElastiCache 用户指南。比较了惰性加载与直写。<https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services，“Caching Best Practices”。<https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services，“DAX and DynamoDB consistency models”，Amazon DynamoDB 开发者指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft，“Caching guidance”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Ehcache 3.10 文档，“Cache Loaders and Writers”。<https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast 文档，“Working with External Data”（MapStore）。<https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- John L. Hennessy 和 David A. Patterson，*Computer Architecture: A Quantitative Approach*，Morgan Kaufmann。关于硬件缓存中直写和回写策略的标准论述。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Wikipedia，“Cache (computing)”，关于写入策略的一节。<https://en.wikipedia.org/wiki/Cache_(computing)>
