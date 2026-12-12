---
title: 直读缓存
slug: 直读缓存
category: data
kind: pattern
summary: 在一个数据存储之前放置一个缓存，使调用方永远只询问缓存，而由缓存自己从存储中加载缺失的条目。
aliases:
  - 加载式缓存
  - 自填充缓存
  - Loading cache
  - Self-populating cache
tags:
  - caching
  - performance
  - data-access
  - scalability
related:
  - 旁路缓存
  - 直写缓存
  - 回写缓存
  - 请求合并
  - 延迟加载
  - 物化视图
  - 无缓存
  - 繁忙数据库
---
# 直读缓存

## 概要

一个直读缓存位于你的应用程序与一个更慢的数据存储之间，并且它负责填充它自己。调用方向缓存询问一个键；命中时它们得到被缓存的值，而未命中时缓存会调用一个你配置的加载器，存储结果，并返回它。应用程序代码在这些读取中从不与数据库打交道，所以缓存策略存在于一个地方，而不是在每一个调用点重复。

## 别名

加载式缓存（loading cache，Java 世界中 Caffeine 和 Guava 所使用的名字）、自填充缓存（self-populating cache）。一些厂商的文档只是把“read-through”说成一个缓存产品的属性，而不是一个模式的名字。

## 意图

让被缓存的读取看起来就像普通的读取。把“检查缓存、未命中时加载、存储结果”的逻辑从应用程序中移出，放入缓存之中，使它只被编写一次，在各处表现一致，并且可以添加诸如合并对同一个键的并发加载之类的保护。

## 问题

想象一家网上商店的一个商品目录服务。每一个商品页面、搜索结果卡片和购物车商品行都需要商品详情：名称、价格、图片、库存标记。详情存储在一个关系型数据库中，而一次单一的商品查询要连接四张表，耗时约 15 毫秒。商品页面很热门：几千个商品获得了大部分流量，而一次限时抢购可以向一个单一的商品发送每秒 20,000 个请求。

团队以显而易见的方式添加了缓存。在商品控制器中，有人写了“在 Redis 中查找，如果缺失就查询数据库，然后把它放入 Redis”。一个月之后，购物车服务需要商品详情，所以第二个开发者复制了那个代码块，并稍微修改了键的格式。推荐小部件得到了第三个副本，带有一个不同的[生存时间](https://en.wikipedia.org/wiki/Time_to_live)（TTL）。现在同一个商品有三种键格式、三个 TTL，以及三种处理“商品未找到”的方式。当一次限时抢购开始时，主推商品的缓存条目过期了，而 400 个并发请求在同一瞬间全部未命中，并一起运行那个 15 毫秒的查询。数据库的 CPU 飙升，而抢购页面停滞了。

这里没有任何奇特之处。[缓存](https://en.wikipedia.org/wiki/Cache_(computing))逻辑只是分散在各个调用方之中，而每一个副本都有它自己的缺口。

## 背景与制约因素

- **读取的数量远远超过写入。** 商品详情、用户资料、配置和参考数据在每一次变更之间会被读取数千次。
- **数据源比缓存更慢或更昂贵。** 一次数据库查询、一次远程 API 调用或者一次计算，比一次内存查找的代价要高得多。
- **缓存策略的一致性很重要。** 键格式、TTL 以及对缺失数据的处理，不应当取决于是哪个开发者编写了调用点。
- **并发的未命中是危险的。** 当一个热门条目过期时，许多调用方可能会一起未命中，并蜂拥冲击数据源。
- **一定程度的陈旧是可以接受的，但有限度。** 一个商品名称可以是一分钟之前的；一个账户余额通常不能。
- **加载器必须可以被表达为一个关于键的函数。** 缓存只能加载它可以仅凭键就计算出来的东西。

## 解决方案

给缓存一个加载器：一个从键到值的函数，它知道如何从记录系统中获取数据。调用方只调用 `cache.get(key)`。缓存检查它自己的存储；命中时它返回值，而未命中时它调用加载器，带着一个 TTL 存储结果，并返回它。

参与者有：

- **客户端**：需要一个按键获取的值、并且只调用缓存的应用程序代码。
- **直读缓存**：持有条目，判定命中与未命中，强制执行 TTL 和大小限制，并协调加载。
- **加载器**：从记录系统中读取一个值的函数或对象。它在缓存被构建时配置一次。
- **记录系统**：拥有数据的数据库或服务。

两项改进把一个天真的直读缓存变成一个好的直读缓存。第一，**加载合并**：如果针对一个键的加载已经在进行之中，后来的调用方会等待同一个 promise，而不是开始它们自己的加载。那就是在缓存之内应用的[请求合并](../请求合并/)，它消除了上述问题中的蜂拥。第二，**负缓存**：当数据源报告“未找到”时，在短时间内记住这一点，使一个探测不存在的商品 ID 的机器人无法把每一个请求都变成一次数据库查询。

与[旁路缓存](../旁路缓存/)的区别在于由谁来做这项工作。在旁路缓存中，应用程序检查缓存，在未命中时查询数据库，并把结果写回。在直读中，应用程序把一个加载器一次性地交给缓存，并且再也看不到未命中的路径。数据流是相同的；职责转移了。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant RC as Read-through cache
    participant L as Loader
    participant DB as System of record
    C->>RC: get(productId)
    alt entry present and fresh
        RC-->>C: cached value
    else miss or expired
        RC->>L: load(productId)
        L->>DB: SELECT ... WHERE id = ?
        DB-->>L: row
        L-->>RC: value
        RC->>RC: store with TTL
        RC-->>C: value
    end
```

客户端永远看不到加载器或数据库。命中时缓存独自做出回答。未命中时它委托给加载器，存储返回回来的东西，并做出回答。如果第二个客户端在加载仍在运行时询问同一个键，缓存会把同一个挂起的结果交给它，而不是再次调用加载器。

## 示例

这个 TypeScript 缓存带着一个 TTL 把条目保存在内存中，在满了的时候逐出最近最少使用的条目，合并并发的加载，短暂地缓存“未找到”，并让写入方即使在一次加载进行之中时也可以安全地使一个键失效。

```typescript
export interface CacheLoader<K, V> {
  load(key: K): Promise<V | undefined>;
}

export interface ReadThroughOptions<K> {
  ttlMs: number;
  negativeTtlMs: number; // how long to remember "not found"
  maxEntries: number;
  keyOf: (key: K) => string;
  now?: () => number;
}

interface Entry<V> {
  value: V | undefined;
  expiresAt: number;
}

export class ReadThroughCache<K, V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V | undefined>>();
  private readonly now: () => number;
  readonly stats = { hits: 0, misses: 0, loads: 0 };

  constructor(
    private readonly loader: CacheLoader<K, V>,
    private readonly options: ReadThroughOptions<K>,
  ) {
    this.now = options.now ?? Date.now;
  }

  async get(key: K): Promise<V | undefined> {
    const id = this.options.keyOf(key);
    const entry = this.entries.get(id);
    if (entry && entry.expiresAt > this.now()) {
      this.entries.delete(id); // move to the most recently used position
      this.entries.set(id, entry);
      this.stats.hits++;
      return entry.value;
    }

    this.stats.misses++;
    const pending = this.inFlight.get(id);
    if (pending) return pending;

    this.stats.loads++;
    const load: Promise<V | undefined> = this.loader
      .load(key)
      .then((value) => {
        // Skip the store if the key was invalidated while we were loading.
        if (this.inFlight.get(id) === load) this.store(id, value);
        return value;
      })
      .finally(() => {
        if (this.inFlight.get(id) === load) this.inFlight.delete(id);
      });
    this.inFlight.set(id, load);
    return load;
  }

  invalidate(key: K): void {
    const id = this.options.keyOf(key);
    this.entries.delete(id);
    this.inFlight.delete(id);
  }

  private store(id: string, value: V | undefined): void {
    const ttl = value === undefined ? this.options.negativeTtlMs : this.options.ttlMs;
    this.entries.delete(id);
    this.entries.set(id, { value, expiresAt: this.now() + ttl });
    while (this.entries.size > this.options.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

加载器是唯一了解 SQL 的代码。服务中的其他一切都询问缓存。

```typescript
interface Product {
  id: string;
  name: string;
  priceCents: number;
  inStock: boolean;
}

interface Db {
  queryOne<T>(sql: string, params: unknown[]): Promise<T | undefined>;
}

class ProductLoader implements CacheLoader<string, Product> {
  constructor(private readonly db: Db) {}

  load(productId: string): Promise<Product | undefined> {
    return this.db.queryOne<Product>(
      `SELECT p.id, p.name, pr.amount_cents AS "priceCents", s.on_hand > 0 AS "inStock"
         FROM products p
         JOIN prices pr ON pr.product_id = p.id AND pr.currency = 'USD'
         JOIN stock s ON s.product_id = p.id
        WHERE p.id = $1`,
      [productId],
    );
  }
}

export function createProductCache(db: Db) {
  return new ReadThroughCache<string, Product>(new ProductLoader(db), {
    ttlMs: 60_000,
    negativeTtlMs: 5_000,
    maxEntries: 50_000,
    keyOf: (id) => `product:v2:${id}`,
  });
}

// In a request handler:
export async function productPage(products: ReadThroughCache<string, Product>, id: string) {
  const product = await products.get(id);
  if (!product) return { status: 404 as const };
  return { status: 200 as const, body: product };
}
```

当限时抢购开始、而 400 个请求在同一个商品上未命中时，`stats.loads` 增加的是一，而不是 400。键前缀 `product:v2:` 的存在，是为了让对 `Product` 形态的一次变更可以在一个新的前缀之下推出，而不是读取旧的、不兼容的条目。

## 何时使用

- 数据被读取的频率远远高于它变化的频率，而有界的陈旧是可以接受的。
- 许多调用点按键读取同一种数据，而你希望它们全部使用一个缓存策略。
- 热门的键可能会收到突发的并发请求，所以合并加载可以保护数据源。
- 值可以仅凭键就计算出来：一次 ID 查找、一个配置键、一个渲染后的片段。
- 你使用一个原生支持加载器的缓存库或产品，所以这个模式几乎不需要你付出任何代价。

## 何时不使用

- 数据必须总是最新的，例如账户余额、预留那一刻的库存数量，或者撤销之后的权限检查。
- 每一次读取都是独特的（临时报表、一次性查询），所以命中率会接近于零。
- 加载需要键所不携带的上下文，例如调用方的权限或者一个特定于请求的过滤器。把那个上下文放入键中，或者使用显式的[旁路缓存](../旁路缓存/)逻辑。
- 数据源已经足够快了。添加一个缓存会增加一个一致性问题，却没有性能上的收益。
- 你需要缓存立即反映写入。把它与[直写缓存](../直写缓存/)或写入时失效配对使用，或者不要缓存。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个缓存策略位于一个地方，而不是在每一个调用点都有副本 | 在 TTL 过期或有人使其失效之前，读取可能返回陈旧的数据 |
| 调用方保持简单：`get(key)`，别无其他 | 对每一个键的第一次请求仍然要支付完整的加载代价 |
| 是加载合并和负缓存的自然归宿 | 加载器的错误通过缓存浮现出来，这让失败变得不那么明显 |
| 很容易替换后端存储或者添加指标 | 缓存必须能够访问数据源，这把它与数据访问代码耦合在一起 |
| 对进程内缓存和远程缓存都同样适用 | 一次部署或重启之后的冷缓存会向数据源发送一阵突发的加载 |

核心矛盾在于新鲜度与负载之间。一个长的 TTL 让数据源保持安静、命中率保持高位，并提供更旧的数据。一个短的 TTL 让数据保持新鲜，并向数据库发送更多的未命中。根据每一种数据可以有多陈旧来为它挑选 TTL，而不是根据一个全局的默认值，并且对于用户会修改并期望立即看到的数据，把直读与显式的失效（或者一条直写路径）配对使用。

## 实现要点

- **合并加载。** 没有它，一个直读缓存就会有与天真的旁路缓存同样的[缓存击穿](https://en.wikipedia.org/wiki/Cache_stampede)问题。远程缓存可以在每个进程内进行合并；要获得跨进程的保护，就添加一个短期的锁或者“过期时重新验证”（stale while revalidate）的行为。
- **决定当加载器失败时该怎么做。** 通常你不应当缓存错误。有些系统在数据源宕机时把过期的条目作为一个[回退](../回退/)来提供，这常常比一个错误页面更好。
- **短暂地缓存“未找到”。** 带有一个短 TTL 的负条目可以防御枚举，以及在一个循环中请求缺失的键的缺陷。
- **为你的键设置版本。** 在键中放入一个模式版本，使一次改变了值的形态的部署不会读取旧的条目。
- **限定大小。** 一个无界的内存缓存是一个出于好意的内存泄漏。使用最近最少使用（LRU）或者一个更聪明的准入策略。
- **关注命中率。** 导出命中、未命中和加载延迟。一次部署之后下降的命中率，通常意味着一种键格式改变了。
- **在可能的地方批量加载。** 诸如 Caffeine 之类的库让一个加载器可以实现一个批量的 `loadAll`，使一个显示 40 个商品的页面发出一次查询而不是 40 次。
- **用一个可注入的时钟进行测试**，正如 `now` 选项所允许的那样，使过期测试不需要休眠。

## 已知应用

- Caffeine 和 Guava：一个 `LoadingCache` 是用一个 `CacheLoader` 构建的，并在未命中时调用它。
- Ehcache 以及其他 JSR 107（JCache）实现通过一个配置好的 `CacheLoader` 支持直读。
- Amazon DynamoDB Accelerator（DAX）是一个位于 DynamoDB 表之前的直读和直写缓存：客户端用 DynamoDB API 调用 DAX，而 DAX 在未命中时从表中获取数据。
- 内容分发网络表现为 HTTP 的直读缓存：边缘处的一次未命中会从源站获取数据并存储响应。
- 当一个文件页不在内存中时，操作系统的页缓存会直读到磁盘。

## 相关模式

- [旁路缓存](../旁路缓存/)：同样的数据流，由应用程序而不是缓存执行加载。
- [直写缓存](../直写缓存/)：写入一侧的伙伴，在数据被写入时更新缓存，让直读的条目保持新鲜。
- [回写缓存](../回写缓存/)：异步的写入一侧的伙伴，用持久性换取写入延迟。
- [请求合并](../请求合并/)：阻止并发的未命中蜂拥冲击数据源的技术。
- [延迟加载](../延迟加载/)：只在数据第一次被需要时才加载它的对象层面的思想。
- [物化视图](../物化视图/)：提前预先计算读模型，而不是按需加载。
- [繁忙数据库](../繁忙数据库/)和[无缓存](../无缓存/)：一个直读缓存常常能修复的反模式。

## 参考文献与延伸阅读

- Amazon Web Services，“Caching Best Practices”。介绍了惰性缓存、直写和 TTL。<https://aws.amazon.com/caching/best-practices/>
- Amazon Web Services，“Caching strategies for Memcached”，Amazon ElastiCache 用户指南。<https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Amazon Web Services，“DAX and DynamoDB consistency models”，Amazon DynamoDB 开发者指南。<https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/DAX.consistency.html>
- Microsoft，“Caching guidance”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Microsoft，“Cache-Aside pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Ben Manes，Caffeine wiki，“Population”。<https://github.com/ben-manes/caffeine/wiki/Population>
- Ehcache 3.10 文档，“Cache Loaders and Writers”。<https://www.ehcache.org/documentation/3.10/writers.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。<https://dataintensive.net/>
- Wikipedia，“Cache (computing)”。<https://en.wikipedia.org/wiki/Cache_(computing)>
