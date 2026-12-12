---
title: 纳米服务
slug: 纳米服务
category: anti-patterns
kind: anti-pattern
summary: 服务被拆分得如此之细，以至于运行、调用和协调每一个服务的成本超过了它所做的有用工作。
aliases:
  - 纳米服务
  - 每函数一服务
  - Nano-services
  - Function-per-service
tags:
  - microservices
  - distributed-systems
  - service-granularity
  - architecture
related:
  - 微服务架构
  - 分布式单体
  - 按业务能力分解
  - 按子域分解
  - 模块化单体
  - 限界上下文
  - 频繁-i-o
  - 每服务一个数据库
---
# 纳米服务

## 概要

纳米服务是被切分得如此之小、以至于每一个都几乎什么事情都做不了的服务。一个单一的业务操作，例如为一个购物车定价，会扇出到十几次网络跳转之中，而每一次跳转都有它自己的部署流水线、监控和值班轮换。Arnon Rotem-Gal-Oz 在 2014 年为这个反模式命名，并给出了一个干脆利落的定义：“纳米服务是一个其开销（通信、维护等等）超过了其效用的服务。”这个系统付出了一个分布式架构的每一项成本，而本应证明其合理性的独立性却几乎一点也没有得到。

## 别名

纳米服务（nano-services）、每函数一服务（function-per-service），或者干脆就是“走得太远的微服务”。团队还会把结果描述为一个服务动物园，或者一张死星图，这个名称来自于一些大型组织公开过的、关于它们自己的服务资产的密集依赖图。

## 症状

- **以函数而不是能力命名的服务。** `tax-rate-service`、`currency-format-service`、`validate-email-service`、`calculate-discount-service`。每一个都可以是一个单独导出的函数，而在某些情况下，它确实就是一个被包装在一个 HTTP 服务器之中的函数。
- **一个请求，许多次跳转。** 一个单一的用户动作要依次经过五个、十个或二十个服务。[分布式追踪](../分布式追踪/)视图看起来像一道道楼梯。
- **总是一起变化的服务。** 一条新的折扣规则需要协调地发布折扣、定价和购物车服务。没有人会单独部署其中的一个。
- **基础设施的分量远超逻辑。** 一个服务的 Dockerfile、Helm chart、CI 流水线、仪表盘和警报规则比它的业务代码还要长。
- **啰嗦的、细粒度的 API。** 调用方遍历各个条目，并为每一个条目发出一次远程调用，这是架构层面上的[频繁 I/O](../频繁-i-o/)反模式。
- **所有权很单薄或者缺失。** 服务的数量比工程师还多，所以许多服务没有真正的所有者，只有一张电子表格中的一个名字。
- **延迟预算被管道消耗殆尽。** 序列化、TLS（传输层安全）握手、服务网格边车和重试所花费的时间比计算本身还多。

## 成因

- **把“微”当作一个大小目标。** 这个词会引发一场竞相缩小的比赛。团队把更小等同于更好，并以服务的数量或每个服务的代码行数来衡量成功，而不是询问一个服务是否对应于一项连贯的业务能力。
- **按技术层次或动词进行分解。** 沿着函数（“验证”、“计算”、“格式化”）而不是沿着[限界上下文](../限界上下文/)进行拆分，会产生一些共享同一个模型、并且无法独立变化的服务。
- **照搬大公司的形态。** 一个有五十名工程师的组织采用了在一家有几千名工程师的公司中行之有效的“每个两人团队一个服务”的布局，却没有那些让这种布局变得负担得起的平台投资。这是架构规模上的[货物崇拜编程](../货物崇拜编程/)。
- **廉价的部署平台。** 函数即服务平台和 Kubernetes 模板让创建一个新服务只需几分钟的工作，所以再多一个服务的边际成本看起来为零。运行成本会在之后到来。
- **误解了复用。** “电子邮件验证在三个地方被使用，所以它应当是一个服务。”共享的逻辑以一个库的形式共享，远比以一个网络依赖的形式共享要便宜。
- **划得太小的组织边界。** 遵循[康威定律](https://en.wikipedia.org/wiki/Conway%27s_law)，非常小的团队或个人所有权往往会产生非常小的服务。

## 后果

- **每一次调用都可能失败。** 每一次跳转都受制于[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)：网络并不可靠，延迟并不为零，带宽也并非无限。过去的一次函数调用，现在需要超时、重试和[断路器](../断路器/)。
- **不断累积的延迟和可用性损失。** 如果十个服务都必须作出响应，而每一个的可用性是 99.9%，那么这条链的可用性大约是 99.0%。延迟也会以同样的方式累加，而尾部延迟累加得更糟。
- **一致性变成了一个分布式问题。** 本应在一起的数据被分散到了各个服务之中，所以过去只是一次数据库事务的更新，现在需要一个[Saga 模式](../saga-模式/)，或者接受不一致。
- **运维成本随着服务数量而增长。** 每一个服务都需要构建、部署、密钥、仪表盘、警报、依赖升级和安全补丁。Fowler 把这称为[微服务溢价](https://martinfowler.com/bliki/MicroservicePremium.html)；纳米服务要多次支付这笔溢价，却几乎得不到回报。
- **修改变得更难，而不是更容易。** 因为这些部分并不是独立的，一个功能会触及好几个代码仓库，并需要一次编排好的发布，而这正是[分布式单体](../分布式单体/)的决定性特征。
- **调试要跨越整个服务群。** 重现一个缺陷可能需要在本地运行十五个服务，所以开发者针对共享的环境进行测试，并很晚才得知出现了故障。

## 示例

一家网上商店为一个购物车定价。计算的每一个步骤都位于它自己的服务之中，因为每一个步骤“都是一个独立的关注点”。

```typescript
interface CartLine { sku: string; quantity: number }
interface PricedCart { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number; display: string }

async function call<T>(service: string, path: string, body: unknown): Promise<T> {
  const res = await fetch(`http://${service}.internal${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(500),
  });
  if (!res.ok) throw new Error(`${service} ${path} failed with ${res.status}`);
  return (await res.json()) as T;
}

export async function priceCart(customerId: string, region: string, lines: CartLine[]): Promise<PricedCart> {
  // One remote call per line, just to read a price.
  const prices = await Promise.all(
    lines.map((l) => call<{ unitPriceCents: number }>("unit-price-service", "/price", { sku: l.sku })),
  );

  const { subtotalCents } = await call<{ subtotalCents: number }>("subtotal-service", "/sum", {
    lines: lines.map((l, i) => ({ quantity: l.quantity, unitPriceCents: prices[i].unitPriceCents })),
  });
  const { tier } = await call<{ tier: "standard" | "gold" }>("loyalty-tier-service", "/tier", { customerId });
  const { discountCents } = await call<{ discountCents: number }>("discount-service", "/discount", { subtotalCents, tier });
  const { rate } = await call<{ rate: number }>("tax-rate-service", "/rate", { region });
  const { taxCents } = await call<{ taxCents: number }>("tax-amount-service", "/apply", { amountCents: subtotalCents - discountCents, rate });
  const totalCents = subtotalCents - discountCents + taxCents;
  const { display } = await call<{ display: string }>("currency-format-service", "/format", { cents: totalCents, currency: "USD" });

  return { subtotalCents, discountCents, taxCents, totalCents, display };
}
```

一个有八行商品的购物车会发出十四次网络调用，其中六次是严格按顺序进行的。如果七个服务中的任何一个正在部署、很慢或者配置错误，结账就会失败。添加一条“买二送一”的规则，意味着要步调一致地修改小计、折扣以及可能还有单价服务，因为这条规则需要同时用到数量和价格。而 `tax-amount-service` 只是负载均衡器后面的一次乘法运算：它的可用性目标、它的警报以及它的依赖升级，都要为一行算术花费真实的工程时间。

## 重构后的方案

把那些共享一个模型、并且一起变化的服务合并为一个与某项业务能力（在这里是“定价”）对齐的服务，并把各个步骤作为普通的模块保留在它内部。用[按业务能力分解](../按业务能力分解/)或[按子域分解](../按子域分解/)来划定服务边界，而不是按动词划定。诸如货币格式化之类的共享辅助功能则成为一个库。

```typescript
// pricing/rules.ts: pure functions, tested without any network.
export type Tier = "standard" | "gold";
export interface PricedLine { sku: string; quantity: number; unitPriceCents: number }

export const subtotal = (lines: PricedLine[]): number =>
  lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);

export function discount(subtotalCents: number, tier: Tier): number {
  const loyalty = tier === "gold" ? Math.round(subtotalCents * 0.1) : 0;
  const volume = subtotalCents > 10_000 ? 500 : 0;
  return loyalty + volume;
}

export const tax = (amountCents: number, rate: number): number => Math.round(amountCents * rate);

// pricing/service.ts: the one pricing service owns its data and its rules.
export interface PricingStore {
  unitPrices(skus: string[]): Promise<Map<string, number>>;
  taxRate(region: string): Promise<number>;
}
export interface CustomerDirectory { tier(customerId: string): Promise<Tier> }

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export class PricingService {
  constructor(private readonly store: PricingStore, private readonly customers: CustomerDirectory) {}

  async priceCart(customerId: string, region: string, lines: { sku: string; quantity: number }[]) {
    const [prices, rate, tier] = await Promise.all([
      this.store.unitPrices(lines.map((l) => l.sku)), // one batched query
      this.store.taxRate(region),
      this.customers.tier(customerId), // the only remote call: a different capability
    ]);
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new Error(`Unknown SKU ${l.sku}`);
      return { ...l, unitPriceCents };
    });
    const subtotalCents = subtotal(priced);
    const discountCents = discount(subtotalCents, tier);
    const taxCents = tax(subtotalCents - discountCents, rate);
    const totalCents = subtotalCents - discountCents + taxCents;
    return { subtotalCents, discountCents, taxCents, totalCents, display: usd.format(totalCents / 100) };
  }
}

// Usage
const pricing = new PricingService(
  {
    unitPrices: async (skus) => new Map(skus.map((s) => [s, 1_500])),
    taxRate: async () => 0.0725,
  },
  { tier: async () => "gold" },
);
pricing.priceCart("cust-42", "US-CA", [{ sku: "MUG-01", quantity: 4 }]).then((p) => console.log(p.display));
```

十四次调用变成了一次数据库往返，以及对顾客能力的一次远程调用，而顾客能力确实属于另一个团队。一条新的促销规则只是对一个函数的一次修改，由快速的单元测试覆盖，在一次部署中发布。定价仍然是一个可以独立部署的服务，所以你在那些重要的地方保留了[微服务架构](../微服务架构/)的好处：独立的所有权、独立的扩展，以及遵循[每服务一个数据库](../每服务一个数据库/)的独立数据存储。

从一个现有的纳米服务资产迁移到那里：

1. **绘制变更耦合图。** 查看版本控制历史和发布说明，找出那些通常一起部署的服务。它们是合并的候选者。
2. **绘制运行时耦合图。** 使用调用链追踪找出那些总是被同一个调用方按顺序调用、而从不被其他任何人调用的服务。
3. **在现有的 API 之后进行合并。** 把小服务的代码作为模块移到目标服务之中，暂时保留旧的端点作为单薄的转发，并重定向调用方。
4. **淘汰空壳。** 一旦流向旧端点的流量降到零，就删除它们的流水线、仪表盘和警报。只有当基础设施也一并消失时，节省才是真实的。
5. **把通用的辅助功能变成库。** 格式化、验证以及类似的纯工具函数以带版本的包的形式发布。

如果你不确定边界应当在哪里，一个带有强制模块边界的[模块化单体](../模块化单体/)能让你在为网络跳转付出代价之前，以很低的成本发现它们。

## 何时使用

非常小的服务偶尔是一个合理的、有意为之的选择：

- **真正独立的、事件驱动的胶水。** 一个调整上传图片大小或转发 webhook 载荷的函数，没有共享的模型，也没有同步的调用方，可以是一个单独的微小可部署单元，而不会牵连其他服务。
- **截然不同的运行时需求。** 一个需要 GPU、特殊许可证、隔离的安全区域或不同扩展特性的小部件，即使它的代码很短，也可能证明它值得拥有自己的进程。
- **隔离有风险的依赖。** 把一个容易崩溃的原生库或一个不受信任的插件包装在它自己的小服务之中，可以遏制它的故障。
- **一个强大的平台让开销变得可以忽略不计。** 如果你的组织已经拥有成熟的、自动化的资源配置、可观测性和所有权工具，那么一个服务的盈亏平衡点规模就更小。但它仍然不是零。

## 何时不使用

- **当这些部分共享一个领域模型时。** 如果两个服务交换同样的实体并且一起变化，那么它们就是一个被一分为二的服务。
- **当调用是同步的并且是顺序进行的时。** 延迟和失败概率会随着请求路径上的每一次跳转而不断累积。
- **当你的服务比能够拥有它们的人还多时。** 没有所有者的服务会腐坏，而它们的依赖会得不到修补。
- **当领域是新的或者仍在变化时。** 过早地、过小地划定的边界，移动起来代价高昂，正如 Fowler 在 [MonolithFirst](https://martinfowler.com/bliki/MonolithFirst.html) 中所论述的那样。
- **当“复用”是唯一的理由时。** 共享一个库，而不是一个网络端点。

## 相关模式

- [微服务架构](../微服务架构/)：纳米服务所越过了头的那种风格；好的微服务是围绕业务能力来确定大小的。
- [分布式单体](../分布式单体/)：纳米服务的常见归宿，在那里许多可部署单元仍然必须一起发布。纳米服务关乎的是太小的服务；分布式单体关乎的是耦合太紧的服务，而两者常常同时出现。
- [按业务能力分解](../按业务能力分解/)和[按子域分解](../按子域分解/)：能产生大小合理的服务的分解策略。
- [限界上下文](../限界上下文/)：一个服务通常应当与之匹配或包含它的领域驱动设计边界。
- [模块化单体](../模块化单体/)：一个成本更低的替代方案，它保留了边界，却没有网络跳转。
- [频繁 I/O](../频繁-i-o/)：细粒度的服务几乎总会产生的性能反模式。
- [每服务一个数据库](../每服务一个数据库/)：一条很好的规则，但当服务小到无法拥有有意义的数据时，它就会变得令人痛苦。

## 参考文献与延伸阅读

- Arnon Rotem-Gal-Oz，“Services, Microservices, Nanoservices: oh my!”，博客文章，2014 年 3 月。这个术语的出处及其定义。<https://arnon.me/2014/03/services-microservices-nanoservices/>
- Arnon Rotem-Gal-Oz，*SOA Patterns*，Manning，2012 年。来自面向服务架构时代的服务设计模式和反模式。
- James Lewis 和 Martin Fowler，“Microservices”，martinfowler.com，2014 年。<https://martinfowler.com/articles/microservices.html>
- Martin Fowler，“MicroservicePremium”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MicroservicePremium.html>
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Sam Newman，*Building Microservices*，第 2 版，O'Reilly Media，2021 年。讨论了服务的大小、耦合以及何时不应拆分。
- Neal Ford、Mark Richards、Pramod Sadalage 和 Zhamak Dehghani，*Software Architecture: The Hard Parts*，O'Reilly Media，2021 年。涵盖了用于选择服务大小的粒度分解因素和整合因素。
- Chris Richardson，“Pattern: Decompose by business capability”，microservices.io。<https://microservices.io/patterns/decomposition/decompose-by-business-capability.html>
- Wikipedia，“Fallacies of distributed computing”。<https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
- Wikipedia，“Microservices”。<https://en.wikipedia.org/wiki/Microservices>
