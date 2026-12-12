---
title: 抽象工厂模式
slug: 抽象工厂模式
category: object-oriented-design
kind: pattern
summary: 提供一个用于创建一整族相关对象的接口，让客户端代码无需指名任何具体类，就能得到一套相互匹配的对象。
aliases:
  - 工具箱
  - Kit
tags:
  - gof
  - creational
  - polymorphism
  - dependency-inversion
related:
  - 工厂方法模式
  - 生成器模式
  - 原型模式
  - 单例模式
  - 桥接模式
  - 依赖注入
  - 插件模式
  - 依赖倒置原则
---
# 抽象工厂模式

## 概要

抽象工厂给客户端代码一个对象，它的职责是创建一族相关的产品：一个连接和与之匹配的命令，一个按钮和与之匹配的滚动条，一个扣款客户端和与之匹配的 Webhook 验证器。客户端通过接口向工厂请求每一个产品，从不指名任何具体类。换掉工厂，就一次性换掉了整个产品族，并且保证各个部件能够彼此配合。

## 别名

工具箱（Kit）。《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书（常被称为“四人帮”或 GoF 之书）把 Kit 列为别名，这个名字来自启发了该模式的 InterViews 工具包中的“WidgetKit”类。

## 意图

提供一个创建一系列相关或相互依赖对象的接口，而无需指定它们具体的类。重点在“系列”二字：一个工厂，多个产品，并且有一条规则：绝不混用来自不同产品族的产品。

## 问题

假设你负责一个电商平台的支付服务。一开始你只接入了一家支付服务商。现在财务部门希望为欧洲客户接入第二家服务商，而测试套件需要一个从不访问网络的伪服务商。每家服务商都带来你的代码要用到的三样东西：一个完成扣款的客户端，一个发起退款的客户端，以及一个校验传入 Webhook 签名的验证器。

这三个对象并不是相互独立的。它们共享凭据、API 版本和基础 URL。对一笔由服务商 A 扣款的交易，通过服务商 B 发起退款，好的情况是直接失败，坏的情况是招来一张客服工单。用服务商 B 的签名方案去校验来自服务商 A 的 Webhook，结果会被拒绝，订单于是一直处于未支付状态。

代码的第一个版本是分别挑选每个部件的：

```typescript
const charges = region === "eu" ? new ContosoChargeClient(cfg) : new NorthwindChargeClient(cfg);
// ...200 lines later, in another file
const refunds = provider === "contoso" ? new ContosoRefundClient(cfg) : new NorthwindRefundClient(cfg);
// ...and in the webhook handler
const verifier = process.env.PAYMENTS === "contoso" ? new ContosoVerifier(secret) : new NorthwindVerifier(secret);
```

三个条件判断，三个不同的标志，而且没有任何东西能阻止它们彼此不一致。加入伪服务商意味着要找出每一处判断。再加入第三家真实的服务商，又要重来一遍。这就是[霰弹式修改](../霰弹式修改/)，而它招来的缺陷（一对不匹配的组件）只会在生产环境中暴露出来。

## 背景与制约因素

- **产品成族出现。** 有些对象只有和它们的同族对象一起才能正确工作，系统绝不能把不同族的成员组合在一起。
- **产品族只选择一次。** 配置、租户、区域或测试夹具在启动时或每个请求中决定产品族；其余代码不应关心这一点。
- **客户端代码应当依赖抽象。** 按照[依赖倒置原则](../依赖倒置原则/)，业务逻辑应当与“一个退款客户端”打交道，而不是与“Contoso 退款客户端”打交道。
- **新的产品族比新的产品种类出现得更频繁。** 增加一家服务商很常见。增加每家服务商都必须提供的第四种对象则很少见。
- **构造细节很繁杂。** 每个产品族都需要自己的凭据、URL 和初始化步骤，而你希望把这些知识集中在一个地方。
- **每个接口都有代价。** 一个工厂接口，再加上每个产品族一个具体工厂，都是需要维护的实实在在的代码。

## 解决方案

声明一个抽象工厂接口，每种产品对应一个创建方法。为每个产品族编写一个具体工厂；每个具体工厂只创建本族的产品，并用本族共享的配置来构建它们。客户端接收一个工厂（通常通过构造函数），向它请求产品，并且只看到产品接口。

参与者包括：

- **抽象工厂**：声明各个创建方法，例如带有 `createChargeClient()`、`createRefundClient()` 和 `createWebhookVerifier()` 的 `PaymentProviderFactory`。
- **具体工厂**：每个产品族一个，例如 `NorthwindFactory`、`ContosoFactory` 和 `FakePaymentsFactory`。
- **抽象产品**：每种产品一个接口，例如 `ChargeClient`。
- **具体产品**：特定于产品族的实现。
- **客户端**：只使用抽象工厂和抽象产品的代码。

抽象工厂中的每个创建方法常常是一个[工厂方法模式](../工厂方法模式/)。两者的区别在于规模和意图：工厂方法创建一个产品，由子类重写；而抽象工厂是一个你可以到处传递的对象，它创建一套相互协调的产品。整个设计建立在[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))之上：客户端调用 `createRefundClient()`，由它持有的工厂决定由哪个类来响应。

## 结构

```mermaid
classDiagram
    class PaymentProviderFactory {
        <<interface>>
        +createChargeClient() ChargeClient
        +createRefundClient() RefundClient
        +createWebhookVerifier() WebhookVerifier
    }
    class NorthwindFactory
    class ContosoFactory
    class ChargeClient {
        <<interface>>
        +capture(req) Promise~ChargeResult~
    }
    class RefundClient {
        <<interface>>
        +refund(chargeId, amount) Promise~RefundResult~
    }
    class WebhookVerifier {
        <<interface>>
        +verify(body, signature) boolean
    }
    class PaymentService
    PaymentProviderFactory <|.. NorthwindFactory
    PaymentProviderFactory <|.. ContosoFactory
    NorthwindFactory ..> NorthwindChargeClient : creates
    NorthwindFactory ..> NorthwindRefundClient : creates
    ContosoFactory ..> ContosoChargeClient : creates
    ContosoFactory ..> ContosoRefundClient : creates
    ChargeClient <|.. NorthwindChargeClient
    ChargeClient <|.. ContosoChargeClient
    RefundClient <|.. NorthwindRefundClient
    RefundClient <|.. ContosoRefundClient
    PaymentService --> PaymentProviderFactory : uses
    PaymentService --> ChargeClient
    PaymentService --> RefundClient
```

`PaymentService` 持有一个 `PaymentProviderFactory`，并依赖三个产品接口。每个具体工厂创建自己这一族的产品（为节省篇幅，图中省略了验证器）。由于具体工厂只能创建自己的产品，通过工厂根本无法构造出一对混搭的组件。增加一家服务商意味着增加一个新的具体工厂及其产品；客户端这一侧什么都不用改。

## 示例

产品接口描述的是服务需要什么，而不是任何一家服务商的 API 长什么样。

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface ChargeRequest { orderId: string; amountCents: number; currency: string; cardToken: string }
interface ChargeResult { chargeId: string; status: "captured" | "declined" }
interface RefundResult { refundId: string; status: "pending" | "succeeded" }

interface ChargeClient { capture(req: ChargeRequest): Promise<ChargeResult> }
interface RefundClient { refund(chargeId: string, amountCents: number): Promise<RefundResult> }
interface WebhookVerifier { verify(rawBody: string, signature: string): boolean }

interface PaymentProviderFactory {
  readonly provider: string;
  createChargeClient(): ChargeClient;
  createRefundClient(): RefundClient;
  createWebhookVerifier(): WebhookVerifier;
}
```

一个具体的产品族。工厂持有共享配置，所以三个产品不可能在基础 URL、API 版本或密钥上出现分歧。

```typescript
interface NorthwindConfig { baseUrl: string; apiKey: string; webhookSecret: string }

class NorthwindFactory implements PaymentProviderFactory {
  readonly provider = "northwind";
  constructor(private readonly cfg: NorthwindConfig) {}

  private async post<T>(path: string, body: unknown): Promise<T> {
    const res = await fetch(new URL(path, this.cfg.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.cfg.apiKey}`, "nw-version": "2024-06" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(5_000),
    });
    if (!res.ok) throw new Error(`northwind ${path} failed: ${res.status}`);
    return (await res.json()) as T;
  }

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        const r = await this.post<{ id: string; state: string }>("/charges", {
          reference: req.orderId, amount: req.amountCents, currency: req.currency, source: req.cardToken,
        });
        return { chargeId: r.id, status: r.state === "succeeded" ? "captured" : "declined" };
      },
    };
  }

  createRefundClient(): RefundClient {
    return {
      refund: async (chargeId, amountCents) => {
        const r = await this.post<{ id: string; state: string }>("/refunds", { charge: chargeId, amount: amountCents });
        return { refundId: r.id, status: r.state === "succeeded" ? "succeeded" : "pending" };
      },
    };
  }

  createWebhookVerifier(): WebhookVerifier {
    const secret = this.cfg.webhookSecret;
    return {
      verify(rawBody, signature) {
        const expected = createHmac("sha256", secret).update(rawBody).digest("hex");
        return expected.length === signature.length && timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
      },
    };
  }
}
```

供测试使用的第二个产品族。它在内存中记录调用，这让它和任何生产环境的工厂一样有用：

```typescript
class FakePaymentsFactory implements PaymentProviderFactory {
  readonly provider = "fake";
  readonly captured: ChargeRequest[] = [];
  readonly refunded: Array<{ chargeId: string; amountCents: number }> = [];

  createChargeClient(): ChargeClient {
    return {
      capture: async (req) => {
        this.captured.push(req);
        return { chargeId: `ch_${this.captured.length}`, status: req.cardToken === "tok_declined" ? "declined" : "captured" };
      },
    };
  }
  createRefundClient(): RefundClient {
    return { refund: async (chargeId, amountCents) => { this.refunded.push({ chargeId, amountCents }); return { refundId: "re_1", status: "succeeded" }; } };
  }
  createWebhookVerifier(): WebhookVerifier {
    return { verify: (_body, signature) => signature === "valid" };
  }
}
```

客户端只看到抽象工厂。它一次性请求自己需要的产品并保存起来：

```typescript
class PaymentService {
  private readonly charges: ChargeClient;
  private readonly refunds: RefundClient;

  constructor(private readonly payments: PaymentProviderFactory) {
    this.charges = payments.createChargeClient();
    this.refunds = payments.createRefundClient();
  }

  async pay(orderId: string, amountCents: number, cardToken: string): Promise<ChargeResult> {
    return this.charges.capture({ orderId, amountCents, currency: "USD", cardToken });
  }

  async cancel(chargeId: string, amountCents: number): Promise<RefundResult> {
    return this.refunds.refund(chargeId, amountCents);
  }
}

// Composition root: the only place that knows which family is in use.
function paymentsFor(env: Record<string, string | undefined>): PaymentProviderFactory {
  switch (env.PAYMENTS_PROVIDER) {
    case "northwind":
      return new NorthwindFactory({ baseUrl: env.NW_URL!, apiKey: env.NW_KEY!, webhookSecret: env.NW_WEBHOOK_SECRET! });
    case "fake":
      return new FakePaymentsFactory();
    default:
      throw new Error(`Unknown payments provider: ${env.PAYMENTS_PROVIDER}`);
  }
}

const fake = new FakePaymentsFactory();
const service = new PaymentService(fake);
const charge = await service.pay("ord_1042", 2_599, "tok_visa");
await service.cancel(charge.chargeId, 2_599);
console.log(fake.captured.length, fake.refunded); // 1 [ { chargeId: 'ch_1', amountCents: 2599 } ]
```

注意 `PaymentService` 中缺少了什么：没有服务商名称，没有 URL，没有条件判断。`paymentsFor` 中的 `switch` 是配置转变为产品族的唯一地方，而这正是[依赖注入](../依赖注入/)容器会做同样工作的地方。

## 何时使用

- 几个对象必须一起使用，并且以可互换的成套形式出现：数据库驱动（连接、命令、参数）、云服务商（存储、队列、密钥）、UI 主题或平台（按钮、菜单、对话框）。
- 你需要根据配置、租户、区域或平台切换整套对象，而不匹配的组合就是缺陷。
- 你想要一个供测试使用的伪产品族或内存产品族，只需一行代码就能替换真实的产品族。
- 你发布一个库，希望用户以[插件模式](../插件模式/)的形式提供他们自己的一族实现。
- 产品种类是稳定的，而产品族的列表在不断增长。

## 何时不使用

- 你只创建一种对象。一个[工厂方法模式](../工厂方法模式/)、一个普通函数或构造函数注入就足够了。
- 只有一个产品族，也不存在现实可能的第二个。这个接口就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- 产品之间实际上并不相互依赖。如果任何扣款客户端都能和任何退款客户端配合，就分别注入它们，省掉这个协调用的工厂。
- 产品种类的集合经常变化。每增加一个新种类，都意味着接口上要增加一个新方法，并且每个具体工厂都要实现它。
- 产品族在构建时就已固定，而模块导入或打包工具的别名已经选好了正确的实现。
- 你需要一步一步地组装一个复杂对象。那是[生成器模式](../生成器模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 保证同一族的产品被一起使用 | 增加新的产品种类会牵动接口和每一个具体工厂 |
| 客户端只依赖接口，不依赖具体类 | 类型更多：每个产品族一个工厂，再加上每族每种产品一个类 |
| 替换整个产品族只需在组合根改一行 | 间接层隐藏了实际运行的具体类，让调试变慢 |
| 特定于产品族的配置集中在一处 | 工厂可能膨胀成装满无关创建方法的大杂烩 |
| 测试用的产品族让集成风格的测试又快又确定 | 带有产品族特有功能的产品，仍然必须迁就一个“最小公分母”式的接口 |

核心矛盾存在于“增加产品族”和“增加产品种类”之间。抽象工厂让前者变得廉价，让后者变得昂贵。当服务商、平台或环境不断增多，而你需要从每一个那里获得的东西保持不变时，这是一笔划算的交易。如果你发现自己每个迭代都在给工厂增加方法，那么变化的轴线就是另一条，你最好还是分别注入各个产品。

## 实现要点

- **工厂通常只有一个实例。** 每个产品族一个工厂通常就足够了，所以很容易想把它做成[单例模式](../单例模式/)。更好的做法是在组合根创建一个实例并把它传递进去；全局工厂会带来全局状态的所有测试问题。
- **基于原型的工厂。** 工厂可以不为每个产品族建一个子类，而是为每种产品持有一个[原型模式](../原型模式/)，在被请求时克隆它。这是用配置换取类，适合各产品族只在数据上有所不同的情况。
- **避开“种类参数”陷阱。** 单一的 `create(kind: string)` 方法很灵活，却丢掉了类型安全。在 TypeScript 中，如果你要走这条路，就使用映射类型，例如 `create<K extends keyof Products>(kind: K): Products[K]`，让调用者仍然得到正确的产品类型。
- **函数也完全可以。** 工厂可以是一个由创建函数组成的普通对象字面量。TypeScript 的结构化类型系统检查它是否符合接口，效果和检查类一样好。
- **决定是否共享。** `createChargeClient()` 每次应当返回一个新客户端，还是返回一个共享的客户端？两种都可以；但要写进文档，因为持有连接或连接池的客户端会关心这一点。
- **用同一份契约测试每个产品族。** 编写一个接收 `PaymentProviderFactory` 的测试套件，让它针对每个具体工厂运行，包括伪工厂。这能让伪工厂保持诚实。
- **与桥接模式的关系。** 抽象工厂常常用来创建和配置一个[桥接模式](../桥接模式/)：工厂挑选实现的一侧，把它交给抽象的一侧。

## 已知应用

- ADO.NET 的 `DbProviderFactory` 为给定的数据库提供程序创建相互匹配的 `DbConnection`、`DbCommand` 和 `DbParameter` 对象。
- Java AWT 的 `Toolkit` 在历史上负责创建每个控件背后的、特定于平台的对等对象。
- Java 的 XML API，例如 `javax.xml.parsers.DocumentBuilderFactory`，在运行时选择一个实现，并产生属于该实现的解析器。
- 《设计模式》一书把 InterViews 工具包的“Kit”类和 ET++ 窗口系统抽象作为外观风格族的启发性例子。

## 相关模式

- [工厂方法模式](../工厂方法模式/)：通过子类化创建一个产品；抽象工厂常常是一组工厂方法的集合。
- [生成器模式](../生成器模式/)：一步一步地组装一个复杂对象；抽象工厂则立即从一个产品族中返回成品。
- [原型模式](../原型模式/)：实现工厂的另一种方式，通过克隆已配置好的实例而不是子类化。
- [单例模式](../单例模式/)：具体工厂往往只需要一个，但传递一个实例要胜过使用全局变量。
- [桥接模式](../桥接模式/)：抽象工厂可以创建和配置桥接的实现一侧。
- [依赖注入](../依赖注入/)：客户端接收工厂的常用方式；容器本身也可以扮演工厂的角色。
- [插件模式](../插件模式/)：抽象工厂是供第三方产品族使用的天然扩展点。
- [依赖倒置原则](../依赖倒置原则/)：这个模式在对象创建上所应用的原则。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。抽象工厂模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。工厂一章对比了工厂方法和抽象工厂。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Encapsulate Classes with Factory”。
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，2004 年。<https://martinfowler.com/articles/injection.html>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。把工厂作为实现依赖倒置的工具来讲解。
- Microsoft，“DbProviderFactory Class”，.NET API 文档。<https://learn.microsoft.com/en-us/dotnet/api/system.data.common.dbproviderfactory>
- Refactoring.Guru，“Abstract Factory”。<https://refactoring.guru/design-patterns/abstract-factory>
- Wikipedia，“Abstract factory pattern”。<https://en.wikipedia.org/wiki/Abstract_factory_pattern>
