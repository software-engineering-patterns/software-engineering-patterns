---
title: 无缓存
slug: 无缓存
category: anti-patterns
kind: anti-pattern
summary: 在每一个请求中都从数据源获取同样的、很少变化的数据，而不是在靠近使用它的地方保留一份副本。
aliases:
  - 无缓存
  - 缺失的缓存
  - 总是去数据源取
  - Missing Cache
  - Always Go to the Source
tags:
  - performance
  - caching
  - cloud
  - scalability
related:
  - 旁路缓存
  - 直读缓存
  - 直写缓存
  - 记忆化
  - 请求合并
  - 繁忙数据库
  - 条件请求
  - 静态内容托管
---
# 无缓存

## 概要

无缓存是这样一种情况：一个应用程序一遍又一遍地从一个数据库、一个远程服务或一块磁盘中检索同样的数据，即使这些数据很少变化，而应用程序本可以保留一份副本。每一个请求都要付出往返的全部成本，而数据存储承担着不带来任何新东西的负载。修复办法通常是一个带有合理过期时间的[缓存](https://en.wikipedia.org/wiki/Cache_(computing))，但这个反模式值得拥有它自己的名称，因为它是如此常见，又是如此容易被漏掉：代码是正确的，查询单独来看很快，而问题只在总量上才会显现出来。

## 别名

Microsoft 的 Azure 性能反模式目录把它称为无缓存（No Caching）。在代码评审中，你会听到“我们在每一次页面加载时都要访问数据库”，或者“我们为每一个商品行都调用定价服务”。

## 症状

- **同一个查询主导了数据库的统计数据。** 一两个参数化查询占据了执行次数中的很大一部分，并且几乎总是返回相同的结果。
- **对一个依赖的读流量与请求流量一一对应。** 页面浏览量翻倍，产品服务的负载就翻倍，即使目录一天只变化一次。
- **永远无法改善的延迟下限。** 每一个请求都要至少付出一次网络往返的成本，去获取服务在一秒钟之前就已经见过的数据。
- **来自第三方的节流或配额错误。** 对一个有速率限制的 API（汇率、地理编码、功能开关）的调用在负载之下触及了它们的限制。
- **成本在令人意外的地方随流量增长。** 按请求付费的数据库和 API 会因为你成千上万次地读取同一条记录而向你收费。
- **尖峰式的依赖会把你拖垮。** 当数据源很慢时，每一个请求都很慢，因为没有本地副本可以作为后备。

## 成因

- **正确性优先，然后就什么都没有了。** 第一个版本获取最新的数据，因为那显然是正确的。缓存被计划在以后进行，然后就再也没有实现过。
- **对陈旧数据的恐惧。** 团队避免使用缓存，因为失效很难，就像 Martin Fowler 记录下来的、被归于 Phil Karlton 的那句玩笑话：“计算机科学中只有两件难事：缓存失效和命名。”结果是根本没有缓存，即使对于那些可以安全地陈旧几分钟的数据也是如此。
- **隐藏的重复。** 调用图深处的一个辅助函数加载税费规则；它在每一个商品行上被调用一次，所以一个有 40 行的订单会加载它们 40 次。
- **按字面意思理解无状态服务。** “我们的服务是无状态的”被理解为“我们的服务不能持有任何数据”，而它的意思只是它们不能持有无法被重建的数据。
- **缺失的 HTTP 缓存头。** 响应缺少 `Cache-Control` 或诸如 `ETag` 之类的验证器，所以浏览器、代理和内容分发网络都帮不上忙。

## 后果

- **数据存储上浪费的容量。** 数据库或上游服务把大部分精力花在回答它已经回答过的问题上。这是[繁忙数据库](../繁忙数据库/)的一个常见原因。
- **用户面对更高的延迟。** 每一个请求都要在最慢的那一跳上等待那些本可以在几微秒内从内存中读取的数据。
- **糟糕的可扩展性。** 增加应用实例会把瓶颈转移到共享的存储上，而它常常是最难扩展的组件。
- **降低的韧性。** 没有一份本地副本，数据源的一次短暂故障就会变成每一个从它读取数据的功能的故障。
- **更高的成本。** 比工作负载所需要的更多的数据库容量、更多的 API 配额和更多的出口带宽。

## 示例

一个店面渲染产品页面。每一个页面显示产品、以顾客的货币表示的价格，以及一个配送选项的列表。代码干净而正确，并且每一次都从数据源获取一切。

```typescript
interface Product {
  sku: string;
  name: string;
  description: string;
  basePriceCents: number;
}

interface ProductPage {
  product: Product;
  displayPrice: string;
  shippingOptions: string[];
}

declare const catalogDb: { findProduct(sku: string): Promise<Product | undefined> };
declare const fxService: { rate(from: string, to: string): Promise<number> };
declare const shippingDb: { optionsForCountry(country: string): Promise<string[]> };

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const product = await catalogDb.findProduct(sku);          // changes a few times a day
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const rate = await fxService.rate("USD", currency);         // third-party API, changes hourly, rate-limited
  const shippingOptions = await shippingDb.optionsForCountry(country); // changes a few times a year
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}
```

在一次促销期间，每秒 5,000 次页面浏览变成了每秒 15,000 次数据存储读取。汇率提供商每分钟允许 100 次调用；服务在第一秒就超过了这个限制，并开始让每一个页面失败。配送表上一次变化是在三月份，却每秒被读取 5,000 次。

## 重构后的方案

根据每一份数据变化的频率以及它可以陈旧到什么程度来缓存它。常见的模式是[旁路缓存](../旁路缓存/)：在缓存中查找，如果未命中，就从数据源加载，并用一个生存时间（TTL）存储结果。下面的缓存还会合并针对同一个键的并发未命中，使一个过期的热门条目不会向数据源发送一阵完全相同的请求，并且它会给 TTL 加上一点随机抖动，使一起加载的条目不会一起过期。

```typescript
interface Entry<V> {
  value: V;
  expiresAt: number;
}

export class TtlCache<V> {
  private readonly entries = new Map<string, Entry<V>>();
  private readonly inFlight = new Map<string, Promise<V>>();

  constructor(
    private readonly maxEntries: number,
    private readonly now: () => number = Date.now,
  ) {}

  async getOrLoad(key: string, ttlMs: number, load: () => Promise<V>): Promise<V> {
    const hit = this.entries.get(key);
    if (hit && hit.expiresAt > this.now()) {
      // Refresh recency for least-recently-used eviction.
      this.entries.delete(key);
      this.entries.set(key, hit);
      return hit.value;
    }
    const pending = this.inFlight.get(key);
    if (pending) return pending; // coalesce concurrent misses

    const promise = load()
      .then((value) => {
        const jitter = ttlMs * 0.1 * Math.random();
        this.entries.set(key, { value, expiresAt: this.now() + ttlMs - jitter });
        this.evictIfNeeded();
        return value;
      })
      .finally(() => this.inFlight.delete(key));
    this.inFlight.set(key, promise);
    return promise;
  }

  invalidate(key: string): void {
    this.entries.delete(key);
  }

  private evictIfNeeded(): void {
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next().value;
      if (oldest === undefined) break;
      this.entries.delete(oldest);
    }
  }
}
```

现在，页面渲染器为每一种数据类型选择一个 TTL，并且它会短暂地缓存“未找到”的结果，使对不存在的 SKU 的请求无法绕过缓存。

```typescript
const products = new TtlCache<Product | null>(50_000);
const fxRates = new TtlCache<number>(500);
const shipping = new TtlCache<string[]>(300);

export async function renderProductPage(sku: string, currency: string, country: string): Promise<ProductPage> {
  const [product, rate, shippingOptions] = await Promise.all([
    products.getOrLoad(`product:${sku}`, 5 * 60_000, async () => (await catalogDb.findProduct(sku)) ?? null),
    fxRates.getOrLoad(`fx:USD:${currency}`, 15 * 60_000, () => fxService.rate("USD", currency)),
    shipping.getOrLoad(`shipping:${country}`, 60 * 60_000, () => shippingDb.optionsForCountry(country)),
  ]);
  if (!product) throw new Error(`Unknown SKU ${sku}`);
  const displayPrice = new Intl.NumberFormat("en-US", { style: "currency", currency })
    .format((product.basePriceCents * rate) / 100);
  return { product, displayPrice, shippingOptions };
}

// When the catalog team edits a product, the admin service publishes an event.
export function onProductUpdated(sku: string): void {
  products.invalidate(`product:${sku}`);
}
```

产品的 TTL 为五分钟时，目录数据库每五分钟对每个实例上的每个 SKU 最多只会看到一次读取，而不是每次页面浏览一次。汇率在每个实例上每种货币大约每小时获取四次，远低于提供商的限制。这个修复还可以组合使用：同样的响应可以携带 `Cache-Control: public, max-age=60`，使一个内容分发网络在流量到达你的服务之前就吸收掉其中的很大一部分。

选择缓存什么以及如何缓存：

- **从数据的变化频率和对陈旧的容忍度出发。** 参考数据（国家、税率表、功能开关）能够容忍几分钟或几小时。价格可能能够容忍几秒钟。结账路径上的库存数量可能一点都无法容忍。
- **选择正确的层次。** 一个进程内缓存是最快的，但在每个实例上都是重复的，并且在重启时会丢失。一个共享的分布式缓存能一致地为所有实例提供服务，但增加了一次网络跳转。许多系统两者都用，在一个较长的共享 TTL 前面放一个较短的本地 TTL。
- **为缓存设定边界。** 一个没有边界的 `Map` 是一次出于好意的内存泄漏。设定一个最大大小和一个淘汰策略。
- **为缓存宕机做好计划。** 把它当作一种优化：在缓存出错时，退回到数据源，并用一个超时和有限的并发来加以保护。
- **当心缓存踩踏。** 合并并发的加载（参见[请求合并](../请求合并/)）以及带抖动的过期，可以防止一个热门键的过期淹没数据源。
- **测量命中率。** 一个命中率只有 20% 的缓存在为很小的收益花费内存和复杂性；调整键或 TTL，或者移除它。
- **在边缘使用 HTTP 语义。** `Cache-Control`、`ETag` 以及[条件请求](../条件请求/)处理让浏览器和代理为你进行缓存，如 RFC 9111 中所描述的那样。

## 何时使用

在好几种情况下，不使用缓存是正确的选择：

- **为了正确性，数据必须被重新读取。** 转账期间的账户余额，预留那一刻的库存，或者在一项权限被撤销之后的授权决定。
- **每一个条目只被读取一次。** 流式处理一个数据集的批处理作业，或者没有重复的、每个用户唯一的查询，从缓存中得不到任何好处。
- **数据源已经既快又近。** 从一个进程内的数据结构或一个本地的嵌入式数据库中读取，几乎没有什么可以节省的。
- **低流量。** 如果一个查询每分钟只运行几次，那么一个缓存的运维成本可能会超过它的收益。
- **数据高度敏感。** 把密钥或个人数据复制到更多的地方会扩大攻击面；有时候每一次都从受保护的数据源读取才是更安全的设计。

## 何时不使用

- **当同样的数据被读取的频率远高于它变化的频率时。** 目录、配置、参考数据和渲染好的片段都是首选的候选者。
- **当一个依赖有速率限制或按调用收费时。** 在提供商的条款允许的范围内缓存第三方的响应。
- **当数据源是扩展的瓶颈时。** 缓存常常是削减数据库负载最便宜的方式。
- **当你需要对数据源的短暂故障具有韧性时。** 在数据源恢复期间，一个缓存可以提供略微陈旧的数据，这是[优雅降级](../优雅降级/)的一种形式。

## 相关模式

- [旁路缓存](../旁路缓存/)：最常见的修复办法；由应用程序管理加载和过期。
- [直读缓存](../直读缓存/)和[直写缓存](../直写缓存/)：由缓存层本身从数据源加载或写入数据源的变体。
- [记忆化](../记忆化/)：在进程内缓存纯函数的结果，这是这种修复规模最小的形式。
- [请求合并](../请求合并/)：合并完全相同的并发请求，防止在缓存未命中时发生踩踏。
- [繁忙数据库](../繁忙数据库/)：在数据库前面没有缓存的一个常见后果。
- [条件请求](../条件请求/)：让客户端安全地复用缓存响应的 HTTP 验证器。
- [静态内容托管](../静态内容托管/)：从存储和一个内容分发网络、而不是从应用程序提供不会变化的资源。
- [语义缓存](../语义缓存/)：一种针对大型语言模型响应的专用缓存，以含义而不是精确的文本作为键。

## 参考文献与延伸阅读

- Microsoft，“No Caching antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/no-caching/>
- Microsoft，“Cache-Aside pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Microsoft，“Caching guidance”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Builders' Library，“Caching challenges and strategies”。<https://aws.amazon.com/builders-library/caching-challenges-and-strategies/>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Caching”，RFC 9111，IETF，2022 年。<https://www.rfc-editor.org/rfc/rfc9111>
- Martin Fowler，“TwoHardThings”，martinfowler.com。<https://martinfowler.com/bliki/TwoHardThings.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。讨论了派生数据、缓存及其一致性方面的权衡。
- Wikipedia，“Cache (computing)”。<https://en.wikipedia.org/wiki/Cache_(computing)>
- Wikipedia，“Cache stampede”。<https://en.wikipedia.org/wiki/Cache_stampede>
