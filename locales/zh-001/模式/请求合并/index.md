---
title: 请求合并
slug: 请求合并
category: resilience
kind: pattern
summary: 当许多调用者同时请求同一样东西时，只对后端进行一次调用，并与它们所有人共享这次调用的结果。
aliases:
  - 请求折叠
  - 单飞
  - 请求去重
  - Request Collapsing
  - Single Flight
  - Request Deduplication
tags:
  - caching
  - concurrency
  - load-reduction
  - cache-stampede
related:
  - 旁路缓存
  - 直读缓存
  - 记忆化
  - 请求批处理
  - 对冲请求
  - 减载
  - 重试风暴
---
# 请求合并

## 概要

请求合并把在同一时刻处于进行中的相同请求合并为一次单一的调用。对于一个给定的键，第一个调用者完成工作；在那项工作运行期间请求同一个键的每一个人都会等待它，并收到同样的结果。它是对[缓存击穿](https://en.wikipedia.org/wiki/Cache_stampede)（cache stampede）的标准防御，在缓存击穿中，一个热门的缓存条目过期了，而数百个请求同时打到数据库上。

## 别名

请求折叠（Request Collapsing，内容分发网络中通常的术语）、单飞（Single Flight，得名于 Go 的 `singleflight` 包）、请求去重（Request Deduplication），以及在缓存文献中的缓存锁（cache locking）或狗堆锁（dogpile lock）。

## 意图

确保对于任何给定的键，同一时间最多只有一次昂贵的计算或后端调用在进行中，并且这个键的每一个并发调用者都共享它的结果，使后端上的负载取决于不同键的数量，而不是调用者的数量。

## 问题

一家在线商店把每一件商品的价格和库存缓存 30 秒。首页推荐了一件限时抢购商品，每秒有 2,000 个请求询问它。在这个条目被缓存期间，数据库永远不会看到这些请求。

然后条目过期了。在查询数据库并重新填充缓存所需的 80 毫秒之内，大约有 160 个请求到达，发现缓存是空的，并且每一个都针对同一行查询数据库。按照通常涓涓细流般的缓存未命中而配置的数据库，突然间要面对针对系统中最热的那一行的 160 个完全相同的查询。它们争夺同样的锁和页，所以每一个都需要超过 80 毫秒，这意味着在这个缺口期间会有更多的请求到达，这又意味着更多完全相同的查询。这个反馈回路是一个经典的[惊群](https://en.wikipedia.org/wiki/Thundering_herd_problem)。

同样的事情在没有缓存的情况下也会发生。一个刚刚重启的服务、一个每一个工作者在启动时都会获取的配置文件、一个每一个请求在它过期时都会刷新的认证令牌：每当许多并发的调用者在同一时间想要同一个昂贵的结果时，为每一个调用者都做一次这项工作，往好了说是浪费，往坏了说就是一次中断。

## 背景与制约因素

- **热度是偏斜的。** 少数几个键获得了大部分的流量，所以这些键的过期会造成最大的突发。
- **后端是按照平均值配置的。** 缓存隐藏了真实的读取负载，而当缓存不再起作用时，后端无法吸收它。
- **同一个键的结果是可以互换的。** 如果两个调用者在同样的几毫秒之内询问商品 42，任何一个都会满意于另一个的答案。
- **等待比重复更廉价。** 一个为一个进行中的结果等待 80 毫秒的调用者，比一个针对一个正在挣扎的数据库开始它自己的 200 毫秒查询的调用者处境更好。
- **失败也是共享的。** 如果那一次单一的调用失败了，每一个正在等待的调用者都会随之失败，除非你另有计划。
- **调用者有着不同的截止时间和取消。** 一个不耐烦的调用者不应当为其他所有人取消共享的工作。

## 解决方案

保存一张进行中操作的表，以能够标识一个等价请求的东西作为键。当一次调用到达时：

1. 如果表中已经有这个键的一个进行中的操作，就附加到它上面并等待它的结果。
2. 否则，开始这个操作，把它待定的结果存储在表中，并像其他所有人一样等待它。
3. 当操作完成时，无论成功与否，都把它从表中移除，并把结果交付给每一个等待者。

这张表只保存当前正在运行的工作。它不是一个缓存：一旦操作完成，下一个调用者就会开始一次新的操作。这就是为什么合并能如此自然地与[旁路缓存](../旁路缓存/)或[直读缓存](../直读缓存/)搭配使用。缓存随着时间吸收重复的请求，而合并在缓存为空的那一刻吸收并发的请求。

参与者有：

- **调用者**：许多想要同一个结果的并发请求。
- **合并器**：进行中的表，以及把调用者附加到现有工作上的逻辑。
- **键函数**：把一个请求映射到一个身份；有着同一个键的两个请求必须是完全可以互换的。
- **加载器**：昂贵的操作，例如一次数据库查询或一次上游 HTTP 调用。

在一个单一的进程中，进行中的表就只是一个 Promise 的映射。跨越一个服务器集群，每一个实例合并它自己的调用者，这已经把负载从“请求的数量”降低到了“实例的数量”。为了更严格的控制，在共享的缓存中使用一个分布式锁或一个租约，就像 Facebook 的 memcache 租约那样，使集群中只有一个实例会重新填充一个给定的键。

## 结构

```mermaid
sequenceDiagram
    participant C1 as Caller 1
    participant C2 as Caller 2
    participant C3 as Caller 3
    participant K as Coalescer
    participant DB as Database
    C1->>K: get(price:42)
    K->>DB: SELECT ... WHERE sku = 42
    C2->>K: get(price:42)
    Note over K: already in flight, attach
    C3->>K: get(price:42)
    Note over K: already in flight, attach
    DB-->>K: row
    K-->>C1: price
    K-->>C2: same price
    K-->>C3: same price
    Note over K: remove price:42 from in-flight table
```

调用者 1 发现 `price:42` 没有进行中的操作，所以合并器开始了查询。调用者 2 和 3 在它完成之前到达，并附加到同一个待定的结果上。数据库运行了一次查询；三个调用者得到了答案；一旦结果被交付，进行中的条目就会被移除。

## 示例

这个 TypeScript 合并器保存了一个待定 Promise 的映射。它让每一个调用者可以应用它自己的 `AbortSignal`，而不会取消共享的工作，并且它会报告一个结果是否被共享，这对指标很有用。

```typescript
export interface CoalescedResult<T> {
  value: T;
  shared: boolean; // true if this caller joined someone else's call
}

export class RequestCoalescer<T> {
  private readonly inFlight = new Map<string, Promise<T>>();

  constructor(private readonly onShared?: (key: string) => void) {}

  async run(
    key: string,
    loader: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<CoalescedResult<T>> {
    let pending = this.inFlight.get(key);
    const shared = pending !== undefined;

    if (pending === undefined) {
      pending = loader().finally(() => this.inFlight.delete(key));
      this.inFlight.set(key, pending);
    } else {
      this.onShared?.(key);
    }

    const value = await (signal ? raceAbort(pending, signal) : pending);
    return { value, shared };
  }

  get size(): number {
    return this.inFlight.size;
  }
}

/** Stop waiting when the caller aborts, without canceling the shared work. */
function raceAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(signal.reason);
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(signal.reason);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve(value);
      },
      (error: unknown) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      },
    );
  });
}
```

在这里，它保护着一次商品价格查找。一个缓存位于前面，而合并守护着未命中的路径，使一个过期的热键在每一个实例上只触发一次数据库查询。

```typescript
interface PriceQuote { sku: string; priceCents: number; currency: string; asOf: string }

interface Cache {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

interface PriceRepository {
  findCurrentPrice(sku: string): Promise<PriceQuote | undefined>;
}

export class PriceService {
  private readonly coalescer = new RequestCoalescer<PriceQuote | undefined>((key) =>
    metrics.increment("price.coalesced", { cache: key.split(":")[0] }),
  );

  constructor(private readonly cache: Cache, private readonly repository: PriceRepository) {}

  async getPrice(sku: string, signal?: AbortSignal): Promise<PriceQuote | undefined> {
    const cacheKey = `price:v2:${sku}`;
    const cached = await this.cache.get(cacheKey);
    if (cached !== null) return JSON.parse(cached) as PriceQuote;

    const { value } = await this.coalescer.run(
      cacheKey,
      async () => {
        const quote = await this.repository.findCurrentPrice(sku);
        if (quote) {
          // Jittered TTL so hot keys do not all expire in the same second.
          const ttl = 30 + Math.floor(Math.random() * 10);
          await this.cache.set(cacheKey, JSON.stringify(quote), ttl);
        }
        return quote;
      },
      signal,
    );
    return value;
  }
}

declare const metrics: { increment(name: string, tags: Record<string, string>): void };

// 500 concurrent lookups for the same SKU cause one repository call.
declare const priceService: PriceService;
const quotes = await Promise.all(
  Array.from({ length: 500 }, () => priceService.getPrice("SKU-FLASH-01", AbortSignal.timeout(250))),
);
console.log(quotes[0]?.priceCents);
```

有三个选择值得指出。键包含了一个版本（`price:v2`），使一次模式变更不会混淆新旧两种形态。加载器在被合并的部分之内写入缓存，所以重新填充也只发生一次。而 TTL 是带有抖动的，这会分散热键的过期时间，并从一开始就让同时发生的未命中变得不那么可能。

## 何时使用

- 位于一个缓存后面的热键，在那里一个条目的过期或驱逐可能会把一阵完全相同的查询发送到后端。
- 许多并发请求都需要的昂贵的、只读的计算：渲染一份共享的报表、解析配置、获取一个功能标志快照。
- 令牌或凭据刷新，在那里许多请求同时注意到过期，而只应当发生一次刷新。
- 冷启动和部署，当一个有着空缓存的新实例接收全部流量时。
- 绝不能把一大批完全相同的未命中转发给源服务器的代理和内容分发网络。

## 何时不使用

- 写入或其他有副作用的操作。两次有着相同主体的“创建订单”调用是两个订单，而不是一个。
- 当看起来相似的请求实际上并不可互换时，例如取决于调用者的权限、区域设置或会话的响应。如果键遗漏了一个维度，用户就会看到彼此的数据。
- 当每一个键的并发度很低时。如果完全相同的请求几乎从不重叠，进行中的表只会增加复杂性而不会节省任何东西。
- 当调用者需要在它们自己的请求之后才开始的、保证新鲜的结果时。一个等待者可能会收到一个恰好在它所做的一次写入之前开始加载的结果。
- 作为唯一的过载保护。合并有助于重复的键，而无助于许多不同的键；对于后者，使用[减载](../减载/)或[舱壁](../舱壁/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 后端负载随着不同键的数量而不是并发调用者的数量而扩展 | 一次失败会同时被交付给每一个等待者 |
| 防止缓存击穿和惊群 | 一个缓慢的加载器会让每一个等待者都变慢；一次挂起会阻塞许多调用者 |
| 在一个单一的进程中实现起来很简单 | 错误的键会在用户之间泄露数据，或者返回错误的答案 |
| 在缓存重新填充期间降低了等待者的尾部延迟 | 全集群范围的合并需要分布式锁或租约 |
| 可以与任何缓存策略干净地组合 | 结果可能会比一次专门的调用所返回的略微陈旧 |

核心矛盾在于共享与隔离之间。共享一个进行中的结果能节省大量的工作，但它把许多调用者的命运绑在了一个单一的操作上。如果那个操作挂起了，每一个等待者都会挂起；如果它失败了，每一个等待者都会失败。用加载器内部的一个[超时](../超时/)保护共享的调用，让每一个调用者在共享的 Promise 之外强制执行它自己的截止时间（就像 `raceAbort` 所做的那样），并审慎地决定一次失败是应当被短暂地缓存，还是由下一个调用者进行重试。

## 实现要点

- **在失败和成功时都移除条目。** 使用 `finally` 保证了下一个调用者会进行重试，而不是永远收到一个陈旧的拒绝。
- **为共享的调用设定边界。** 在加载器内部放置一个超时。否则一次挂起的数据库查询会钉住这个键的每一个等待者。
- **把调用者的取消与共享的取消分离开来。** 单个调用者的中止应当停止它自己的等待，而不是其他调用者所依赖的工作。如果你实现了引用计数，只在最后一个等待者离开时才取消共享的工作。
- **仔细地选择键。** 包含会影响结果的一切：租户、区域设置、API 版本、用户权限。拿不准时，就少合并一些。
- **考虑在刷新期间提供陈旧的数据。** 一种流行的变体是“过期时重新验证”（stale-while-revalidate）：在一次后台刷新运行期间，继续提供过期的值。HTTP 缓存通过 `stale-while-revalidate` Cache-Control 扩展支持这一点。
- **考虑概率性的提前过期。** Vattani、Chierichetti 和 Lowenstein 展示了如何随着一个键接近过期而以不断增加的概率刷新它，使通常有一个请求会在任何人看到一次未命中之前刷新它。
- **把它与批处理区分开来。** [请求批处理](../请求批处理/)把不同的请求组合成一次网络往返；合并则把完全相同的请求合并为一次执行。[记忆化](../记忆化/)在完成之后缓存结果；合并在执行期间共享结果。
- **把它与对冲区分开来。** [对冲请求](../对冲请求/)有意地重复一个请求以削减延迟；合并则移除重复以削减负载。一个客户端可以两者都做：合并完全相同的调用者，然后对剩下的那一次调用进行对冲。
- **度量命中率。** 统计调用者加入一次现有调用的频率。在事故期间的一个高比率证实了这个模式正在发挥它的作用。

## 已知应用

- Go 的 `golang.org/x/sync/singleflight` 包提供了 `Group.Do`，它会抑制针对同一个键的重复函数调用。
- groupcache，Brad Fitzpatrick 开发的 Go 缓存库，使用了同样的机制来确保一个缺失的键在并发的请求之间只被加载一次。
- NGINX 的 `proxy_cache_lock` 指令让同一时间只有一个请求填充一个新的缓存元素，而其他请求会等待。
- Varnish Cache 在一次缓存未命中时合并针对同一个对象的并发请求，在一次获取发往后端期间把它们保持在一个等待列表上。
- Fastly 为它的内容分发网络记录了请求折叠。
- Facebook 的 memcache 部署使用租约，使只有一个客户端会重新填充一个缺失的键，正如“Scaling Memcache at Facebook”中所描述的那样。

## 相关模式

- [旁路缓存](../旁路缓存/)：添加合并最常见的地方，在未命中路径上。
- [直读缓存](../直读缓存/)：一个在未命中时进行加载的缓存是一个内建合并器的天然归宿。
- [记忆化](../记忆化/)：缓存已完成的结果；合并共享仍在计算中的结果。
- [请求批处理](../请求批处理/)：把不同的请求组合成一条消息；合并则合并完全相同的请求。
- [对冲请求](../对冲请求/)：有意地添加重复以削减延迟，是相反的权衡。
- [减载](../减载/)：当导致过载的是不同的键而不是重复时保护后端。
- [重试风暴](../重试风暴/)：同步的重复负载的另一个来源，合并可以缓和它。

## 参考文献与延伸阅读

- Wikipedia，“Cache stampede”。<https://en.wikipedia.org/wiki/Cache_stampede>
- Andrea Vattani、Flavio Chierichetti 和 Keegan Lowenstein，“Optimal Probabilistic Cache Stampede Prevention”，*Proceedings of the VLDB Endowment* 8(8)，2015 年。<https://www.vldb.org/pvldb/vol8/p886-vattani.pdf>
- Rajesh Nishtala 等，“Scaling Memcache at Facebook”，USENIX NSDI，2013 年。<https://www.usenix.org/conference/nsdi13/technical-sessions/presentation/nishtala>
- Go 包文档，`golang.org/x/sync/singleflight`。<https://pkg.go.dev/golang.org/x/sync/singleflight>
- groupcache 源代码仓库。<https://github.com/golang/groupcache>
- NGINX 文档，`ngx_http_proxy_module`，指令 `proxy_cache_lock`。<https://nginx.org/en/docs/http/ngx_http_proxy_module.html>
- Microsoft，“Cache-Aside pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/cache-aside>
- Wikipedia，“Thundering herd problem”。<https://en.wikipedia.org/wiki/Thundering_herd_problem>
