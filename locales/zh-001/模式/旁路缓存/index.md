---
title: 旁路缓存
slug: 旁路缓存
category: cloud
kind: pattern
summary: 让应用程序先检查一个缓存，在未命中时从数据存储加载并把结果放入缓存，并在它改变底层数据时让缓存条目失效。
aliases:
  - 延迟加载缓存
  - 旁视缓存
  - Lazy Loading Cache
  - Look-aside Cache
tags:
  - caching
  - performance
  - data
  - scalability
related:
  - 直读缓存
  - 直写缓存
  - 回写缓存
  - 物化视图
  - 请求合并
  - 无缓存
  - 延迟加载
  - 繁忙数据库
---
# 旁路缓存

## 概要

在旁路缓存中，应用程序拥有缓存逻辑。为了读取，它查看缓存；在命中时，它使用缓存的值，而在未命中时，它读取数据存储，把值写入缓存，并返回它。为了写入，它更新数据存储，然后移除（或者更新）缓存的条目。缓存从不自行与数据库对话；它位于数据路径的一旁，这正是这个名字的由来。

## 别名

延迟加载缓存（Lazy loading cache，AWS 对这种策略使用的术语）、旁视缓存（look-aside cache）、按需填充的缓存（demand-filled cache）。延迟加载这个名字指的是缓存，而不是对象加载模式[延迟加载](../延迟加载/)，尽管两者的思想是相关的。

## 意图

通过把频繁读取的数据保存在一个快速的、按需加载的缓存中，并由应用程序控制缓存什么、缓存多久以及何时使其失效，来提高读取性能并减少一个数据存储上的负载。

## 问题

一家在线商店的商品页面从一个关系型数据库中读取商品的名称、描述、价格、图片和属性。每一次页面浏览都会运行三个带有连接的查询。在正常的流量下，数据库能够应付。在一次节日促销期间，流量增加了两倍，而同样的几百个热门商品每秒钟被读取几千次。数据库的 CPU 攀升到 95%，结账查询（它们也需要数据库）开始超时，而团队花费巨资对数据库进行了纵向扩展，而这只是为了一天只变化几次的数据。

这些数据是以读取为主的，很少变化，并且对每一位访问者都是一样的。在每一个请求上都从记录系统中读取它，正是[繁忙数据库](../繁忙数据库/)问题最直白的形式。一个诸如 [Redis](https://en.wikipedia.org/wiki/Redis) 或 [Memcached](https://en.wikipedia.org/wiki/Memcached) 之类的内存存储可以在一毫秒之内应答这些读取，但它不知道如何查询商品数据库，而团队也不想把缓存产品与他们的模式耦合在一起。

## 背景与制约因素

- **读取占主导地位。** 许多数据集被读取的频率远远高于被写入的频率。
- **数据存储是瓶颈。** 它更慢，扩展起来更昂贵，并且与关键的写入共享。
- **新鲜度的要求各不相同。** 商品描述可以有几分钟的陈旧；库存水平和账户余额则常常不行。
- **缓存不是权威的。** 缓存节点会重启，在内存压力下驱逐条目，并且可能不可用。
- **并非所有东西都值得缓存。** 大多数数据很少被读取；预先填满缓存会浪费内存。
- **并发会造成竞争。** 读取和写入相互交错，而一个草率的操作顺序会在缓存中留下陈旧的数据。

## 解决方案

把缓存逻辑放在应用程序中（或者放在它所使用的一个数据访问层中），围绕着一个对数据存储一无所知的缓存。

**读取路径**

1. 在缓存中查找键。
2. 在命中时，返回缓存的值。
3. 在未命中时，从数据存储读取，把值连同一个过期时间（[存活时间](https://en.wikipedia.org/wiki/Time_to_live)，即 TTL）存入缓存，并返回它。

**写入路径**

1. 把变更写入数据存储。
2. 删除缓存的条目，使下一次读取会加载新鲜的值。

删除而不是更新缓存的条目是通常的选择：一次删除是幂等的、廉价的，并且它避免了写入一个由一次可能并发的、更旧的读取所计算出来的值。

参与者有：

- **应用程序**：实现未命中时读取并填充、写入时失效的逻辑。
- **缓存**：一个带有过期功能的快速键值存储，例如 Redis 或 Memcached，它对数据存储一无所知。
- **数据存储**：记录系统。

旁路缓存是好几种缓存策略之一，而差异在于由谁来进行加载和写入。在一个[直读缓存](../直读缓存/)中，缓存本身通过一个配置好的加载器从数据存储加载缺失的条目，所以应用程序只与缓存对话。在一个[直写缓存](../直写缓存/)中，写入要经过缓存，由缓存同步地写入存储。在一个[回写缓存](../回写缓存/)中，缓存在之后异步地写入存储。旁路缓存对缓存除了获取、设置和删除之外别无所求，这就是为什么它适用于任何缓存产品，并且是最常见的选择。一个[物化视图](../物化视图/)则又有所不同：它是一个预先计算好的、持久的投影，而不是一个按需加载的临时副本。

## 结构

```mermaid
sequenceDiagram
    participant A as Application
    participant C as Cache
    participant D as Data store
    A->>C: GET product:v2:SKU-1042
    C-->>A: miss
    A->>D: SELECT product SKU-1042
    D-->>A: row
    A->>C: SET product:v2:SKU-1042 (TTL 10 min)
    Note over A,D: Later, a price change
    A->>D: UPDATE price for SKU-1042
    A->>C: DELETE product:v2:SKU-1042
```

第一次读取未命中，并填充了缓存；随后的读取会一直命中，直到条目过期或被删除。一次价格变更会先更新数据库，然后删除条目，使下一次读取会用新的价格重新填充它。TTL 是安全网：如果一次失效丢失了，陈旧性会受到 TTL 的限制。

## 示例

下面的商品目录在一个小接口后面包装了一个数据库和一个缓存（把它适配到你的 Redis 或 Memcached 客户端）。它添加了让旁路缓存能够在生产环境中工作的细节：一个带版本的键，使一次模式变更不会读到旧的形态；TTL 抖动，使条目不会全都在同一时刻过期；对不存在的商品进行否定缓存；在缓存宕机时回退到数据库；以及在一个进程之内合并并发的未命中。

```typescript
// product-catalog.ts
export interface Product {
  sku: string;
  name: string;
  description: string;
  priceCents: number;
  currency: string;
  imageUrls: string[];
}

export interface CacheClient {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface ProductDatabase {
  findBySku(sku: string): Promise<Product | null>;
  updatePrice(sku: string, priceCents: number): Promise<void>;
}

interface CacheEntry {
  product: Product | null; // null records "does not exist"
}

export interface CatalogOptions {
  ttlSeconds: number;
  negativeTtlSeconds: number;
  keyVersion: string;
}

const withJitter = (seconds: number) => Math.round(seconds * (0.9 + Math.random() * 0.2));

export class ProductCatalog {
  private readonly inFlight = new Map<string, Promise<Product | null>>();

  constructor(
    private readonly db: ProductDatabase,
    private readonly cache: CacheClient,
    private readonly options: CatalogOptions = { ttlSeconds: 600, negativeTtlSeconds: 30, keyVersion: "v2" },
  ) {}

  async getProduct(sku: string): Promise<Product | null> {
    const key = this.key(sku);
    const cached = await this.readCache(key);
    if (cached !== undefined) return cached;

    // Many requests for one hot key can miss at the same moment; load it once per process.
    const pending = this.inFlight.get(key);
    if (pending) return pending;
    const load = this.loadAndFill(sku, key).finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, load);
    return load;
  }

  async updatePrice(sku: string, priceCents: number): Promise<void> {
    await this.db.updatePrice(sku, priceCents); // the database is the source of truth
    try {
      await this.cache.delete(this.key(sku)); // invalidate; the next read reloads
    } catch (error) {
      console.error(`Cache invalidation failed for ${sku}; stale for up to ${this.options.ttlSeconds}s`, error);
    }
  }

  private key(sku: string): string {
    return `product:${this.options.keyVersion}:${sku}`;
  }

  private async readCache(key: string): Promise<Product | null | undefined> {
    try {
      const raw = await this.cache.get(key);
      return raw === null ? undefined : (JSON.parse(raw) as CacheEntry).product;
    } catch (error) {
      console.warn(`Cache read failed for ${key}; using the database`, error);
      return undefined;
    }
  }

  private async loadAndFill(sku: string, key: string): Promise<Product | null> {
    const product = await this.db.findBySku(sku);
    const ttl = product ? withJitter(this.options.ttlSeconds) : this.options.negativeTtlSeconds;
    const entry: CacheEntry = { product };
    try {
      await this.cache.set(key, JSON.stringify(entry), ttl);
    } catch (error) {
      console.warn(`Cache fill failed for ${key}`, error); // still return the data
    }
    return product;
  }
}
```

使用它看起来就像使用任何存储库一样。调用者并不知道一个值是否来自缓存。

```typescript
// product-page.ts
import { ProductCatalog, type CacheClient, type ProductDatabase } from "./product-catalog.js";

declare const productDb: ProductDatabase; // your SQL access layer
declare const redisCache: CacheClient;    // a thin adapter over your Redis client

const catalog = new ProductCatalog(productDb, redisCache);

export async function handleProductPage(sku: string): Promise<Response> {
  const product = await catalog.getProduct(sku);
  if (!product) return new Response("Not found", { status: 404 });
  return Response.json(product, { headers: { "cache-control": "public, max-age=60" } });
}

export async function handlePriceChange(sku: string, priceCents: number): Promise<void> {
  await catalog.updatePrice(sku, priceCents);
}
```

库存水平被有意地排除在 `Product` 之外。它们随着每一个订单而变化，并且在结账时必须是准确的，所以它们直接从库存服务读取。决定*不*缓存什么是设计的一半。

## 何时使用

- 数据被读取的频率远高于被写入的频率，而同样的项目会被反复读取。
- 缓存产品只提供获取、设置和删除，没有内建的直读或直写支持。
- 访问模式是不可预测的，所以按需加载胜过预先加载所有东西。
- 由一个 TTL 限定的短暂陈旧对业务来说是可以接受的。
- 你希望系统在缓存不可用时继续工作，只是更慢一些。

## 何时不使用

- 数据在每一次读取时都必须与存储保持强一致，例如余额或者在结账时被预留的库存。
- 数据集足够小、足够静态，可以在启动时被完整地加载到内存中；一个简单的进程内副本更简单。
- 写入与读取一样频繁，所以条目在被重用之前就已经被失效了。
- 缓存充当了一个会话存储，或者充当了只存在于这里的数据的主存储；那不是缓存。
- 你希望由缓存拥有加载，使每一个应用程序都得到完全相同的行为；一个[直读缓存](../直读缓存/)会把那种逻辑集中起来。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 适用于任何键值缓存；不需要缓存一侧的集成 | 每一条应用程序路径都必须正确地实现这套逻辑 |
| 只有真正被读取的数据才会占用缓存内存 | 一个项目的每一次首次读取，以及失效之后的每一次读取，都是一次缓慢的未命中 |
| 当缓存失败时，系统会降级到数据库的速度 | 读取与写入之间的竞争可能会留下陈旧的条目，直到 TTL 到期 |
| 应用程序控制键、TTL 和序列化 | 热键的过期可能会导致一场相同数据库查询的踩踏 |
| 对于以读取为主的数据，可以大幅降低数据库负载 | 失效逻辑必须触及每一条写入路径，包括批处理作业 |

核心矛盾在于新鲜度与负载之间。更长的 TTL 和更广泛的缓存会削减数据库负载和延迟，同时也会扩大用户看到旧数据的窗口。失效会缩小这个窗口，但只对那些经过了记得进行失效的代码的写入有效。根据业务对每一类数据所能容忍的程度设定 TTL，在你所控制的每一条写入路径上进行失效，并把 TTL 当作对那些你无法控制的写入路径的保证。

## 实现要点

- **了解陈旧设置竞争。** 一个读取者未命中，并读取了旧的行；一个写入者更新了行，并删除了键；然后读取者把旧的值写入了缓存。TTL 会限制这种情况。Facebook 的 memcache 论文描述了“租约”，一种让缓存可以拒绝这种迟到的设置的令牌，而同样的机制也可以抑制踩踏。
- **防止踩踏。** 当一个热键过期时，许多请求会同时未命中。像上面那样按进程合并未命中，添加 TTL 抖动，并对于非常热的键，考虑在后台提前刷新。一般性的技术是[请求合并](../请求合并/)；另请参见[缓存踩踏](https://en.wikipedia.org/wiki/Cache_stampede)。
- **短暂地缓存否定结果。** 没有它，对不存在的键的请求总是会打到数据库上，而攻击者可以利用这一点。
- **对你的键进行版本控制。** 在键中包含一个模式版本，使一次改变了缓存形态的部署不会读到旧的条目。
- **在写入时优先选择删除而不是设置。** 由写入者设置新的值，有覆盖一个来自并发写入者的更新鲜的值的风险。
- **留意命中率。** 输出命中、未命中和填充错误。一个低的命中率意味着你在为一个几乎不起作用的缓存付费。
- **不要在不进行度量的情况下进行缓存。** 相反的失败，[无缓存](../无缓存/)，是真实存在的，但一个为从来不是瓶颈的数据增加了延迟和不一致性的缓存也同样是真实存在的。

## 已知应用

- Facebook 在 MySQL 前面把 memcached 作为一个“按需填充的旁视缓存”运行，在数据库写入之后删除键，正如 Nishtala 及其同事在 NSDI 2013 上所描述的那样。
- AWS 以延迟加载的名称为 Amazon ElastiCache 记录了这种策略，与直写并列。
- Azure 架构中心把它描述为 Azure Cache for Redis 的一个标准模式。
- Spring Framework 的缓存注解（`@Cacheable` 和 `@CacheEvict`）以声明式的方式围绕方法调用实现了旁路缓存。

## 相关模式

- [直读缓存](../直读缓存/)：缓存自己加载缺失的条目，所以应用程序只与缓存对话。
- [直写缓存](../直写缓存/)：写入经过缓存同步地到达存储，在写入时让缓存保持新鲜。
- [回写缓存](../回写缓存/)：写入被缓冲在缓存中，并在之后被刷新到存储。
- [物化视图](../物化视图/)：一个持久的、预先计算好的读取模型，而不是一个临时的、按需的副本。
- [请求合并](../请求合并/)：合并并发的相同请求，是对未命中时的踩踏的主要防御。
- [延迟加载](../延迟加载/)：在第一次需要数据时才加载它的对象层面的思想。
- [无缓存](../无缓存/)：旁路缓存最常修复的那个反模式。
- [繁忙数据库](../繁忙数据库/)：通常促使人们添加一个缓存的那个症状。

## 参考文献与延伸阅读

- Microsoft，“Cache-Aside pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft，“Caching guidance”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Rajesh Nishtala 等，“Scaling Memcache at Facebook”，第 10 届 USENIX 网络系统设计与实现研讨会（NSDI 13），2013 年。<https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Amazon Web Services，“Caching strategies”，Amazon ElastiCache 文档。<https://docs.aws.amazon.com/AmazonElastiCache/latest/dg/Strategies.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。<https://dataintensive.net/>
- Wikipedia，“Cache (computing)”。<https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia，“Cache stampede”。<https://en.wikipedia.org/wiki/Cache_stampede>
