---
title: 抽象泄漏
slug: 抽象泄漏
category: anti-patterns
kind: anti-pattern
summary: 一个声称隐藏了其底层细节、却迫使调用方无论如何都要理解这些细节才能得到正确或可接受行为的抽象。
aliases:
  - 抽象泄漏
  - 泄漏的抽象
  - 抽象泄漏定律
  - Law of Leaky Abstractions
tags:
  - abstraction
  - api-design
  - distributed-systems
  - performance
related:
  - 信息隐藏
  - n-1-查询问题
  - 频繁-i-o
  - 远程外观
  - 仓储
  - 防腐层
  - 外观模式
  - 内部平台效应
---
# 抽象泄漏

## 概要

泄漏的抽象是这样一种接口：它承诺你可以忽略它下面的东西，然后在负载之下、在失败时或者在边界处打破了这个承诺。Joel Spolsky 2002 年的文章“The Law of Leaky Abstractions”陈述了这条一般规则：“所有不平凡的抽象，在某种程度上，都是有泄漏的。”泄漏是不可避免的；反模式在于在设计时假装它们不存在，于是泄漏以故障、性能断崖和令人困惑的错误的形式让调用方大吃一惊。好的抽象会在它们的接口中承认它们重要的成本和失败模式。

## 别名

抽象泄漏定律，来自 Spolsky 的那篇文章。密切相关的想法包括[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)，它列出了“网络就只是一次函数调用”的种种泄漏；以及海勒姆定律（Hyrum's Law），它说只要有足够多的用户，一个接口的每一个可观察的行为都会被人依赖，无论契约是怎么说的。

## 症状

- **“你需要知道它底层是怎么工作的。”** 一个[抽象](https://en.wikipedia.org/wiki/Abstraction_(computer_science))的入职文档里包括了一个关于其内部机制的章节，因为否则调用方就无法很好地使用它。
- **依赖于不可见细节的性能。** 看起来像是对一个内存中的列表进行循环的代码，却为每一个元素发出一次数据库查询或 HTTP（超文本传输协议）请求。
- **外来的错误。** 一个名为 `getCustomer` 的方法抛出 `ECONNRESET`、一个 SQL 死锁代码或者一个 HTTP 429 状态，而接口中没有提到其中的任何一个。
- **绕过抽象的变通办法。** 调用方强制转换为具体类型，调用一个“原始的”应急出口，或者在包装器之外添加 sleep 和重试。
- **随规模而改变的行为。** 这个抽象在开发者的笔记本电脑上能工作，在生产环境中面对更多的数据、更高的延迟或更多的并发时却失败了。
- **Spolsky 的经典例子：** TCP（传输控制协议）呈现出一个可靠的流，直到网线被拔掉为止；SQL 隐藏了查询计划，直到一个查询比一个等价的查询慢上一千倍为止；按行而不是按列遍历一个二维数组会因为缓存而改变速度。

## 成因

- **隐藏了重要的东西。** 延迟、局部故障、顺序和成本不是你可以抽象掉的细节。一个隐藏了它们的接口，隐藏了调用方所需要的信息。
- **把位置透明当作目标。** Waldo、Wyant、Wollrath 和 Kendall 的“A Note on Distributed Computing”论证了让远程对象看起来像本地对象是一个错误，因为延迟、内存访问、局部故障和并发在根本上是不同的。
- **从顺利路径出发进行设计。** 接口是围绕成功的调用来塑造的；超时和重试是之后才被硬加上去的。
- **为包装而包装的通用包装器。** 把一个功能丰富的库包装在一个“更简单的”库之中，常常会去掉你在出问题时所需要的功能，并增加了一个双向泄漏的层次。
- **对象关系映射的乐观主义。** 把表当作对象图来对待会招致延迟加载带来的意外；Ted Neward 在他关于[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)的文章中，把这片领域称为“计算机科学的越南战争”。

## 后果

- **性能断崖。** [N+1 查询问题](../n-1-查询问题/)和[频繁 I/O](../频繁-i-o/)是一个让远程调用看起来不花成本的抽象的典型结果。
- **脆弱的错误处理。** 调用方要么忽略未知的错误，要么通过匹配来自它们本不应该知道的层次的字符串来捕获这些错误。
- **在学习时节省时间、在调试时却耗费时间的抽象。** Spolsky 的观点是：抽象加快了编写代码的速度，但当出问题时，你仍然需要理解下面的那一层。
- **通过泄漏产生的耦合。** 一旦调用方依赖于底层的行为，你就无法在不破坏它们的情况下更换实现，这违背了抽象的初衷。
- **虚假的信心。** 团队因为接口这么说，就认为一个组件是可以互换的，然后在一次迁移中才知道并非如此。

## 示例

一个店面团队把他们的顾客服务的 REST（表述性状态转移）API 包装在一个仓储之中，使应用程序代码“不需要知道 HTTP”：

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export interface CustomerRepository {
  get(id: string): Promise<Customer>;
}

export class HttpCustomerRepository implements CustomerRepository {
  constructor(private readonly baseUrl: string) {}

  async get(id: string): Promise<Customer> {
    const response = await fetch(`${this.baseUrl}/customers/${encodeURIComponent(id)}`);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return (await response.json()) as Customer;
  }
}

// Application code, written against the "simple" interface.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  customers: CustomerRepository,
): Promise<Customer[]> {
  const result: Customer[] = [];
  for (const order of orders) {
    const customer = await customers.get(order.customerId); // one network round trip per order
    if (customer.tier === "gold") result.push(customer);
  }
  return result;
}
```

这个接口看起来像是一次映射查找。在生产环境中，一份覆盖 5,000 个订单的报表会发出 5,000 次顺序的 HTTP 调用，每次 40 毫秒：超过三分钟。当顾客服务对这阵突发请求进行限流时，调用方看到的是 `Error: HTTP 429`，而完全不知道是否应该重试。一位不存在的顾客和一个无法访问的服务都表现为通用的错误。没有超时，所以一个缓慢的响应就会让整份报表停滞。这些行为中的每一个都来自于那个接口声称隐藏了的网络。

## 重构后的方案

你无法移除泄漏，所以要让那些重要的泄漏成为契约的一部分。围绕真实的成本来设计接口：在往返代价高昂的地方使用批量操作，提供明确的超时和取消，并用调用方的术语来表达错误，同时附上足够的信息让调用方决定该怎么做。

```typescript
interface Customer { id: string; name: string; tier: "standard" | "gold" }

export type CustomerLookupError =
  | { kind: "not-found"; id: string }
  | { kind: "unavailable"; retryAfterMs?: number }
  | { kind: "timeout"; afterMs: number };

export class CustomerLookupFailed extends Error {
  constructor(readonly detail: CustomerLookupError) { super(`Customer lookup failed: ${detail.kind}`); }
}

export interface CustomerDirectory {
  /** One remote call for up to 500 ids. Missing ids are absent from the map. */
  getMany(ids: readonly string[], options: { timeoutMs: number }): Promise<Map<string, Customer>>;
}

export class HttpCustomerDirectory implements CustomerDirectory {
  static readonly maxBatch = 500;
  constructor(private readonly baseUrl: string) {}

  async getMany(ids: readonly string[], { timeoutMs }: { timeoutMs: number }): Promise<Map<string, Customer>> {
    const unique = [...new Set(ids)];
    const result = new Map<string, Customer>();
    for (let i = 0; i < unique.length; i += HttpCustomerDirectory.maxBatch) {
      const batch = unique.slice(i, i + HttpCustomerDirectory.maxBatch);
      let response: Response;
      try {
        response = await fetch(`${this.baseUrl}/customers:batchGet`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ ids: batch }),
          signal: AbortSignal.timeout(timeoutMs),
        });
      } catch (error) {
        if (error instanceof DOMException && error.name === "TimeoutError") {
          throw new CustomerLookupFailed({ kind: "timeout", afterMs: timeoutMs });
        }
        throw new CustomerLookupFailed({ kind: "unavailable" });
      }
      if (response.status === 429 || response.status >= 500) {
        const retryAfter = Number(response.headers.get("retry-after"));
        throw new CustomerLookupFailed({ kind: "unavailable", retryAfterMs: retryAfter ? retryAfter * 1000 : undefined });
      }
      for (const customer of (await response.json()) as Customer[]) result.set(customer.id, customer);
    }
    return result;
  }
}

// Usage: the caller sees the cost model (batching, timeout) and handles failures in its own terms.
export async function goldCustomersWithOpenOrders(
  orders: { customerId: string }[],
  directory: CustomerDirectory,
): Promise<Customer[]> {
  const customers = await directory.getMany(orders.map((o) => o.customerId), { timeoutMs: 2_000 });
  return [...customers.values()].filter((c) => c.tier === "gold");
}
```

现在，报表发出十次调用，而不是 5,000 次。`CustomerDirectory` 这个名称，以及带有一个超时的 `getMany` 签名，告诉读者这是一次远程查找，而不是一个集合。错误是一个小的、封闭的集合，调用方可以据此采取行动：在一段延迟之后重试，报告一条缺失的记录，或者放弃。HTTP 的细节仍然是隐藏的，这是抽象中有用的那一部分；不再被隐藏的是成本和失败行为，而这些是调用方一直都需要的。

一些实用的指导原则：

- **隐藏机制，暴露成本。** 调用方不需要知道线路格式；他们确实需要知道一次调用是远程的、缓慢的或者受限的。
- **在边界处转换错误。** 一个[防腐层](../防腐层/)或适配器应当把外来的错误映射为领域错误，并保留原始错误作为原因以便调试。
- **优先采用粗粒度的远程接口。** [远程外观](../远程外观/)之所以存在，恰恰是因为细粒度的接口会泄漏延迟。
- **了解下面的一层。** Spolsky 的实用建议是：你仍然需要了解你所使用的抽象下面是什么，因为你最终会去调试它。
- **记录你愿意支持的可观察行为**并测试它，因为根据海勒姆定律，用户无论如何都会依赖于其余的部分。

## 何时使用

在以下情况下，接受一个已知的泄漏是合理的：

- **简单的接口涵盖了几乎所有的用法**，而泄漏只在一个你不会达到的规模上才重要。一个命令行工具中的本地内存仓储可以放心地忽略网络方面的问题。
- **你在制作原型**，并且想要一个高层接口的便利，同时计划在真实的工作负载到来时重新审视它。
- **泄漏被记录在文档中并受到监控**，例如一个 ORM（对象关系映射）配合查询日志以及测试中的 N+1 检测一起使用，使团队能够在用户之前发现这个成本。
- **替代方案更糟。** 一个完全诚实的接口可能详细到不再是一个抽象，这是[内部平台效应](../内部平台效应/)的陷阱。

## 何时不使用

- **当抽象把一个网络边界隐藏在一个看起来像本地的接口之后**，并且在循环中或热点路径上被使用时。
- **当故障必须被正确地处理时**，例如支付、库存预留，或者任何绝不能做两次的事情。
- **当实现预计会发生变化时。** 与泄漏的行为耦合在一起的调用方会在替换时被破坏。
- **当延迟或成本对用户很重要时**，因为抽象会恰好隐藏那些让它们保持在低水平所需要的信息。
- **当调用方不知道实现就无法解释抽象的错误时。**

## 相关模式

- [信息隐藏](../信息隐藏/)：抽象所应用的原则；一个泄漏的抽象隐藏了错误的东西，或者声称隐藏了它无法隐藏的东西。
- [N+1 查询问题](../n-1-查询问题/)：数据访问抽象最常见的性能泄漏。
- [频繁 I/O](../频繁-i-o/)：许多小的远程调用，常常是由看起来像本地的细粒度接口所导致的。
- [远程外观](../远程外观/)：一个为远程使用而设计的粗粒度接口，而不是隐藏远程性。
- [仓储](../仓储/)：一个有用的持久化抽象，当它假装远程存储是内存中的集合时就会发生泄漏。
- [防腐层](../防腐层/)：在边界处转换另一个系统的模型和错误，使它们不会向内泄漏。
- [外观模式](../外观模式/)：简化一个子系统；一个隐藏了基本成本的外观会变成一个泄漏的抽象。
- [内部平台效应](../内部平台效应/)：相反的失败，一个抽象暴露了如此之多的东西，以至于重新创造出了它下面的平台。

## 参考文献与延伸阅读

- Joel Spolsky，“The Law of Leaky Abstractions”，*Joel on Software*，2002 年。<https://www.joelonsoftware.com/2002/11/11/the-law-of-leaky-abstractions/>
- Wikipedia，“Leaky abstraction”。<https://en.wikipedia.org/wiki/Leaky_abstraction>
- Jim Waldo、Geoff Wyant、Ann Wollrath 和 Sam Kendall，“A Note on Distributed Computing”，Sun Microsystems Laboratories 技术报告 SMLI TR-94-29，1994 年。
- Wikipedia，“Fallacies of distributed computing”。<https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Hyrum Wright，“Hyrum's Law”。<https://www.hyrumslaw.com/>
- Titus Winters、Tom Manshreck 和 Hyrum Wright（编），*Software Engineering at Google: Lessons Learned from Programming Over Time*，O'Reilly Media，2020 年。讨论了海勒姆定律及其对修改接口的影响。
- Ted Neward，“The Vietnam of Computer Science”，2006 年。一篇关于对象关系映射之泄漏的文章。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。涵盖了远程外观、仓储以及细粒度远程接口的成本。
- David L. Parnas，“On the Criteria to Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，1972 年。信息隐藏的基础。<https://doi.org/10.1145/361598.361623>
