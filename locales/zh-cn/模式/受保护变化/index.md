---
title: 受保护变化
slug: 受保护变化
category: grasp
kind: pattern
summary: 找出那些可能发生变化或不稳定的地方，用一个稳定的接口把它们包裹起来，使它们发生变化时系统的其余部分不受干扰。
aliases:
  - 受保护的变化
  - Protected Variation
tags:
  - grasp
  - responsibility-assignment
  - information-hiding
  - change-management
related:
  - 间接
  - 多态
  - 开闭原则
  - 信息隐藏
  - 低耦合
  - 适配器模式
  - 容错读取者
  - 你不会需要它
---
# 受保护变化

## 概要

受保护变化告诉你，要找出设计中那些你预期会发生变化或不稳定的点，并以这样的方式分配职责：让一个稳定的接口包围住它们中的每一个。外部的代码只依赖于那个接口，所以当内部的东西变化时，损害就被限制在内部。它是大多数其他 GRASP 模式以及许多经典设计模式背后的原则。

## 别名

受保护的变化（Protected Variation，单数形式），这是 Larman 在 2001 年 IEEE Software 专栏中使用的形式。这个思想是对[信息隐藏](https://en.wikipedia.org/wiki/Information_hiding)的重新表述，并且与[开闭原则](../开闭原则/)非常接近。

## 意图

设计对象、子系统和系统，使某些元素中的变化或不稳定不会对其他元素产生不良影响。Larman 的简短表述是：识别出预测会发生变化或不稳定的点，并分配职责，在它们周围创建一个稳定的接口。

## 问题

一家订阅盒子公司按月向顾客收费。它起初只有一家支付服务商，而这家服务商的客户端库被直接用在计费作业、结账页面、客服控制台中的退款工具，以及把发票标记为已付款的 webhook 处理器中。服务商的类型（`ChargeObject`、`PaymentIntentStatus`）被存进了你的数据库列中，也出现在你的分析事件里。

现在，公司扩展到了两个欧洲国家，在那里另一家服务商有更好的本地支付方式和更低的费用。财务团队还希望在主要服务商宕机时有一家后备服务商。四个模块中的每一个都必须了解第二家服务商。每一次状态比较（`if (charge.status === "succeeded")`）都必须理解第二套状态名称。更糟的是，原来的服务商在一个新的 API 版本中，给它的 webhook 负载增加了一个字段，并重命名了一个枚举值，而对负载进行严格解析的 webhook 处理器，开始在生产环境中拒绝合法的事件。

两种不同的变化击中了同一段代码：一种是已知的、由业务驱动的变化（由哪家服务商处理哪位顾客），另一种是外部的、无法预测的变化（服务商负载的演进）。两者都没有被隔离，所以两者都扩散开来。

## 背景与制约因素

- **有些变化是可以预测的。** 业务方已经在谈论增加服务商和国家。这些是你今天就能看到的变化点。
- **有些不稳定来自外部。** 第三方 API、法规、硬件和合作伙伴的文件格式，按照别人的时间表变化。
- **变化沿着依赖扩散。** 每一个知道某个易变细节的模块，都是在这个细节变化时你必须编辑、测试和部署的模块。
- **保护不是免费的。** 接口、适配器和配置会增加代码，并让系统更难从头到尾地阅读。
- **臆测的代价也很高。** “以防它变化”而包装每一个类，会产生永远收不回成本的层次，这正是[你不会需要它](../你不会需要它/)所警告的。
- **稳定的接口必须精心选择。** 一个照搬某家服务商怪癖的接口什么也保护不了；第二家服务商就会打破它。

## 解决方案

找出变化点，用一个由依赖于它的代码所拥有的稳定接口包裹住每一个变化点。然后，确保外部的一切都只与那个接口交谈。Larman 区分了两种点：

- **变化点（Variation points）**：存在于当前系统或其需求中的变化，例如多家支付服务商，或者每个国家不同的税务规则。
- **演进点（Evolution points）**：将来可能出现、但不在今天的需求之中的臆测性变化点。

例行地保护变化点。只有当以后再加上保护的代价会很高、并且变化的可能性是真实的时候，才保护演进点。这种判断是这个模式的核心。

受保护变化是一个目标，有许多机制可以实现它。Larman 列出了好几种，它们对应着一些熟悉的工具：

- **带有[多态](../多态/)的接口**：调用者依赖于一个抽象，而每一个变体都实现它。常常通过一个[适配器模式](../适配器模式/)对象与[间接](../间接/)结合使用。
- **数据驱动的设计**：会变化的行为从配置、表格或规则中读取，而不是写在代码中，所以你修改的是数据，而不是部署代码。
- **服务查找**：客户端通过一个注册表、命名服务或[依赖注入](../依赖注入/)容器来找到实现，而不是自己构造它们。
- **解释器驱动的设计和反射式设计**：规则引擎和元数据驱动的映射，让行为无需修改代码就能变化。
- **统一访问与可替换性**：[里氏替换原则](../里氏替换原则/)确保了接口之后的任何实现都可以代替任何其他实现。
- **结构隐藏**：[迪米特法则](../迪米特法则/)让客户端不去穿行那些形态可能会变化的对象图。
- **标准协议与宽容的读取**：一种稳定的传输格式，以及一个忽略它不需要的字段的[容错读取者](../容错读取者/)，能保护你不受外部数据变化的影响。

它与间接的区别在于目的与机制。间接说的是“在中间放点什么”；受保护变化说的是“阻止这一特定的变化扩散”，而中间者只是做到这一点的方式之一。它与[开闭原则](../开闭原则/)的区别主要在于范围：Bertrand Meyer 的原则是关于模块对修改封闭、对扩展开放的，而 Larman 认为，它本质上就是应用于模块的受保护变化。它与[信息隐藏](../信息隐藏/)的区别主要在于词汇：David Parnas 1972 年的论文要求设计者把“可能会变化的设计决策”隐藏在模块接口之后，这是同一条指示。

## 结构

```mermaid
classDiagram
    class BillingJob
    class RefundTool
    class PaymentRouter {
        +gatewayFor(customer) PaymentGateway
    }
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
        +refund(chargeRef, amount) Promise~ChargeResult~
    }
    class ProviderAGateway
    class ProviderBGateway
    class RoutingRules {
        country to provider table
    }
    BillingJob --> PaymentRouter
    RefundTool --> PaymentRouter
    PaymentRouter --> RoutingRules : reads
    PaymentRouter --> PaymentGateway : returns
    PaymentGateway <|.. ProviderAGateway
    PaymentGateway <|.. ProviderBGateway
```

变化点是“哪一家支付服务商，使用什么 API”。稳定的接口是 `PaymentGateway`，它以公司自己的术语来表达（`ChargeResult` 带有 `succeeded`、`declined`、`pending` 这几种状态）。服务商适配器在公司的术语与每家服务商的 API 之间进行双向翻译。`PaymentRouter` 根据数据（`RoutingRules`）挑选一个网关，所以增加一个国家只是一次配置变更。计费作业和退款工具只依赖于路由器和接口。

## 示例

稳定的接口使用的是公司的词汇，而绝不使用任何服务商的词汇：

```typescript
type Currency = "USD" | "EUR" | "GBP";
type ChargeStatus = "succeeded" | "declined" | "pending";

interface ChargeRequest {
  idempotencyKey: string;
  customerRef: string;
  amountMinor: number; // cents, pence
  currency: Currency;
}

interface ChargeResult {
  status: ChargeStatus;
  providerRef: string;
  declineReason?: string;
}

interface PaymentGateway {
  readonly provider: string;
  charge(req: ChargeRequest): Promise<ChargeResult>;
  refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult>;
}
```

每一个适配器都是唯一了解自己服务商的代码。状态和错误的翻译住在这里，服务商 API 版本的变化也在这里被吸收：

```typescript
class ProviderAGateway implements PaymentGateway {
  readonly provider = "provider-a";
  constructor(private readonly baseUrl: string, private readonly secret: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const body = await this.post("/v3/charges", {
      amount: req.amountMinor, currency: req.currency.toLowerCase(), customer: req.customerRef,
    }, req.idempotencyKey);
    return { status: this.mapStatus(body.status), providerRef: String(body.id), declineReason: body.failure_code ?? undefined };
  }

  async refund(providerRef: string, amountMinor: number): Promise<ChargeResult> {
    const body = await this.post("/v3/refunds", { charge: providerRef, amount: amountMinor }, `refund-${providerRef}-${amountMinor}`);
    return { status: this.mapStatus(body.status), providerRef: String(body.id) };
  }

  // Unknown statuses map to "pending" so a new provider value cannot crash callers.
  private mapStatus(raw: unknown): ChargeStatus {
    switch (raw) {
      case "succeeded": return "succeeded";
      case "failed": case "canceled": return "declined";
      default: return "pending";
    }
  }

  private async post(path: string, payload: object, idempotencyKey: string): Promise<Record<string, any>> {
    const res = await fetch(new URL(path, this.baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${this.secret}`, "content-type": "application/json", "idempotency-key": idempotencyKey },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500) throw new Error(`provider-a unavailable: ${res.status}`);
    return (await res.json()) as Record<string, any>;
  }
}

class ProviderBGateway implements PaymentGateway {
  readonly provider = "provider-b";
  constructor(private readonly client: { authorize(p: object): Promise<{ pspReference: string; resultCode: string; refusalReason?: string }>;
                                         refund(p: object): Promise<{ pspReference: string; status: string }> }) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const r = await this.client.authorize({
      reference: req.idempotencyKey, shopperReference: req.customerRef,
      amount: { value: req.amountMinor, currency: req.currency },
    });
    const status: ChargeStatus = r.resultCode === "Authorised" ? "succeeded" : r.resultCode === "Refused" ? "declined" : "pending";
    return { status, providerRef: r.pspReference, declineReason: r.refusalReason };
  }

  async refund(providerRef: string, amountMinor: number, currency: Currency): Promise<ChargeResult> {
    const r = await this.client.refund({ originalReference: providerRef, amount: { value: amountMinor, currency } });
    return { status: r.status === "received" ? "pending" : "declined", providerRef: r.pspReference };
  }
}
```

由哪家服务商为哪位顾客服务，是业务方已经计划好的变化，所以它住在数据之中：

```typescript
interface Customer { id: string; country: string; paymentRef: string }

type RoutingRules = { byCountry: Record<string, string>; defaultProvider: string };

class PaymentRouter {
  readonly #gateways: ReadonlyMap<string, PaymentGateway>;

  constructor(gateways: readonly PaymentGateway[], private readonly rules: RoutingRules) {
    this.#gateways = new Map(gateways.map((g) => [g.provider, g]));
  }

  gatewayFor(customer: Customer): PaymentGateway {
    const name = this.rules.byCountry[customer.country] ?? this.rules.defaultProvider;
    const gateway = this.#gateways.get(name);
    if (!gateway) throw new Error(`No gateway registered for provider "${name}"`);
    return gateway;
  }
}
```

计费作业现在对两种变化都免疫了。它从不提及任何服务商：

```typescript
async function chargeMonthly(router: PaymentRouter, customer: Customer, amountMinor: number, period: string) {
  const gateway = router.gatewayFor(customer);
  const result = await gateway.charge({
    idempotencyKey: `sub-${customer.id}-${period}`,
    customerRef: customer.paymentRef,
    amountMinor,
    currency: customer.country === "GB" ? "GBP" : customer.country === "US" ? "USD" : "EUR",
  });
  if (result.status === "declined") console.warn(`Charge declined for ${customer.id}: ${result.declineReason}`);
  return result;
}

const rules: RoutingRules = { byCountry: { DE: "provider-b", NL: "provider-b" }, defaultProvider: "provider-a" };
```

在从配置中加载了 `rules`、并注册了两个网关之后，让第二家服务商负责法国，只需要对 `rules` 做一行修改，而任何一家服务商的 API 版本变化，都只需编辑一个适配器。`mapStatus` 的默认值和有选择的字段读取，就是一个微缩版的宽容读取：来自服务商的一个新字段或新状态，无法破坏计费作业。

## 何时使用

- 你今天就能说出变化是什么：多家供应商、多个国家、多种文件格式、多种定价规则、多种硬件设备。
- 一个依赖不受你的控制，并且已知会变化：一个第三方 API、一个合作伙伴的数据源、一项法规、一个操作系统服务。
- 一个组件在你自己的系统内部是不稳定的，例如一个正在被重写的模块，或者一个契约仍在确定之中的团队服务。
- 以后再修改某个细节会代价高昂：已发布的 API、持久化的数据格式、与其他团队的契约、你无法强制升级的移动客户端。
- 你需要一个接缝，来测试依赖于某些缓慢、昂贵或不确定的东西的代码。

## 何时不使用

- 这种“变化”是想象出来的。包装一个从未变化过、也没有人打算替换的依赖，就是[夸夸其谈通用性](../夸夸其谈通用性/)。等待证据，正如[你不会需要它](../你不会需要它/)所建议的那样。
- 以后再加上保护的代价很低。如果这个依赖只在你拥有的一个模块中使用，你可以在第二个变体出现的那一天再引入一个接口。
- 你将要编写的接口只是某一个实现的 API 的副本。那什么也保护不了；从调用者的需要出发来设计接口，否则就跳过它。
- 变化是领域的核心，应当是可见的。把一条业务规则的各种变体藏在配置之后，可能会让这些规则无法作为代码被评审或测试。
- 在一个小型的、短命的程序中，性能或简洁比灵活性更重要。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 变化点上的改动保持在局部；需要编辑和重新部署的模块更少 | 需要编写和维护额外的接口、适配器和配置 |
| 新的变体（服务商、国家、格式）可以在客户端几乎不变或完全不变的情况下加入 | 对什么会变化的错误猜测，会产生与真实变化不相符的抽象 |
| 外部的不稳定（API 版本、负载变化）在一个地方被吸收 | 最小公分母式的接口可能会掩盖各个实现的有用特性 |
| 用于测试和替换的清晰接缝 | 数据驱动的变化把逻辑转移到了更难测试和评审的配置中 |
| 鼓励从调用者的视角来设计接口 | 读者必须跟随接口和连接代码，才能找到实际运行的代码 |

核心矛盾在于远见与臆测之间。在你能说出名字的变化点上，保护既廉价又有价值；而在你只是在猜测的演进点上，保护既昂贵又常常是浪费。Larman 的建议是一种成本收益的判断，而不是一种条件反射：保护你知道会变化的东西，而对于其余的东西，让代码保持足够干净，使得以后再加上保护只是一次重构，而不是一次重写。新手设计者往往什么都不保护；有经验的设计者有时会保护一切。技巧在于选择。

## 实现要点

- **从调用者一方来编写接口。** 列出计费需要什么（收费、退款、一个它能理解的状态），然后让服务商去适应它。从某一家服务商的 SDK 推导出来的接口，会把这家服务商泄漏到一切之中。
- **把外部的枚举映射为你自己的枚举。** 服务商增加一个状态值，绝不应当让你的代码崩溃。把未知的值默认为一个安全的状态，记录它们，并发出警报。
- **宽容地读取外部数据。** 挑出你需要的字段，忽略其余的字段，并避免对你无法控制的负载进行严格的模式校验。这就是[容错读取者](../容错读取者/)，它是数据层面上的受保护变化。
- **不要把服务商的标识符放进共享的存储中。** 存储你自己的状态值和一个服务商引用，而不是服务商的原始对象，否则一次迁移就不得不改写历史。
- **对业务方拥有的变化，优先使用数据。** 路由表、特性开关和费率表，让运营人员无需部署就能改变行为。在加载时校验这些数据。
- **针对同一份契约测试每一个实现。** 一套针对每一个网关运行的共享测试，能捕获那些满足了类型检查器、却不满足行为要求的适配器。
- **重新审视演进点。** 为一个从未到来的变化而加上的保护，是[内联类](../内联类/)或移除的候选。

## 已知应用

- 操作系统的设备驱动程序模型，在稳定的系统调用之后保护应用程序不受硬件变化的影响。
- [Java 数据库连接](https://en.wikipedia.org/wiki/Java_Database_Connectivity)（JDBC）和[开放数据库互连](https://en.wikipedia.org/wiki/Open_Database_Connectivity)（ODBC）保护应用程序不受不同数据库产品之间差异的影响。
- Java 的服务提供者接口机制（`java.util.ServiceLoader`）在运行时发现实现，这是一种服务查找形式的保护。
- HTTP 和其他标准协议保护客户端和服务器不受彼此实现的影响；Larman 把这样的标准列为保护机制。
- Alistair Cockburn 所描述的六边形架构中的端口与适配器，在整个应用程序的尺度上应用了这个模式。

## 相关模式

- [间接](../间接/)：受保护变化最常见的机制；一个中间者吸收了变化。
- [多态](../多态/)：让各种变体位于同一个接口之后的 GRASP 模式。
- [开闭原则](../开闭原则/)：针对模块表述的几乎相同的思想；Larman 把它视为受保护变化的一个特例。
- [信息隐藏](../信息隐藏/)：Parnas 关于把可能变化的决策隐藏在接口之后的原始表述。
- [低耦合](../低耦合/)：阻止变化扩散的结构性质。
- [适配器模式](../适配器模式/)：让一个外部 API 适应你的稳定接口的常用方式。
- [容错读取者](../容错读取者/)：针对外部数据格式变化的保护。
- [你不会需要它](../你不会需要它/)：一种制衡力量，防止你去保护那些永远不会演进的演进点。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。“GRASP: More Objects with Responsibilities”一章介绍了受保护变化及其机制。
- Craig Larman，“Protected Variation: The Importance of Being Closed”，*IEEE Software*，第 18 卷第 3 期，2001 年。
- Alistair Cockburn，“Prioritizing Forces in Software Design”，载于 John Vlissides、James Coplien 和 Norman Kerth（编），*Pattern Languages of Program Design 2*，Addison-Wesley，1996 年。受保护的变化作为一个具名模式的更早发表，Larman 承认了这一出处。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，*Communications of the ACM*，第 15 卷第 12 期，1972 年。<https://doi.org/10.1145/361598.361623>
- Bertrand Meyer，*Object-Oriented Software Construction*，Prentice Hall，1988 年。开闭原则的起源。
- Alistair Cockburn，“Hexagonal Architecture”。<https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler，“TolerantReader”，2011 年。<https://martinfowler.com/bliki/TolerantReader.html>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
