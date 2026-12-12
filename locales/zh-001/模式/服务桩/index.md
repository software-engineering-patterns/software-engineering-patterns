---
title: 服务桩
slug: 服务桩
category: enterprise-application
kind: pattern
summary: 用一个位于同一接口之后的简单的进程内替身，替换一个麻烦的外部服务，使开发和测试运行得快速、廉价并且可预测。
aliases:
  - 模拟服务
  - 伪造服务
  - Mock Service
  - Fake Service
tags:
  - testing
  - integration
  - external-services
  - test-doubles
related:
  - 网关
  - 分离接口
  - 插件模式
  - 测试替身
  - 伪对象
  - 模拟对象
  - 服务虚拟化
  - 消费者驱动契约
---
# 服务桩

## 概要

服务桩是一个外部服务的小型本地实现，你的应用程序在开发和测试期间可以用它来代替真实的服务。应用程序通过一个被定义为接口的[网关](../网关/)与服务交谈，而一个配置开关决定这个接口的背后是真实的远程客户端还是桩。桩回答得快速、确定，而且免费，所以你不再需要等待一个你无法控制的系统（也不再需要为它付费）。

## 别名

模拟服务（Mock Service）、伪造服务（Fake Service）。在 Gerard Meszaros 的 *xUnit Test Patterns* 的术语中，一个服务桩通常要么是一个[测试桩](https://en.wikipedia.org/wiki/Test_stub)（预置的答案），要么是一个伪造对象（一个能工作但经过简化的实现），取决于它承载了多少逻辑。

## 意图

在日常开发和自动化测试中，消除对一个缓慢的、不可靠的、昂贵的或者尚未构建好的外部服务的依赖，同时让应用程序代码与在生产环境中运行的代码完全相同。

## 问题

你的订单系统通过调用一个第三方税务服务商来计算销售税。这家服务商很准确，能处理数千个司法管辖区，而这正是你购买它的原因。但它在日常工作中也很让人头疼：

- 每一次调用需要 300 到 800 毫秒，而沙盒环境还要更慢。
- 沙盒每隔几周就会停机维护，通常恰好在冲刺评审期间。
- 生产环境中的每一次调用都要计费，而沙盒有一个每月配额，你的持续集成流水线到第二周就会把它耗尽。
- 答案取决于服务商在不通知你的情况下更新的税率表，所以一个上个月断言 `8.875%` 的测试现在失败了。
- 新的开发者在能够在他们的笔记本电脑上运行结账流程之前，需要凭据、一个 VPN 配置文件以及一个被列入白名单的 IP 地址。

于是团队开始绕开它。有些测试被标记为“在 CI 中跳过”。有些开发者在本地把税费调用注释掉。少数测试会访问沙盒并随机失败，这让所有人都学会了忽略红色的构建。结账代码，也就是你真正拥有并需要彻底测试的那部分，得到的覆盖最少，因为它位于你无法控制的那部分之上。

你想要的是，为生产环境以及一小组有意为之的集成测试保留真实的集成，而在其他所有地方使用某种平淡无奇的本地东西。

## 背景与制约因素

- **外部服务不在你的控制之下。** 它们的延迟、可用性、配额和数据按照别人的日程变化。
- **快速的反馈很重要。** 单元测试和组件测试需要在几秒钟之内运行完毕，这就排除了对第三方的网络调用。
- **确定性很重要。** 一个依赖于供应商实时税率表的测试，无法长期断言一个精确的值。
- **保真度也很重要。** 桩简化得越多，它就越可能偏离真实服务的行为，而缺陷就藏在这道缝隙之中。
- **应用程序代码不应当知道。** 在业务逻辑中到处撒上 `if (isTest)` 检查，比原来的问题还要糟糕。
- **有时真实的服务还不存在。** 两个团队并行构建，而其中一个团队在另一个团队发布之前就需要某个可以调用的东西。

## 解决方案

把外部服务放在一个类型为接口的[网关](../网关/)之后，这个接口在使用它的包中定义（一个[分离接口](../分离接口/)）。编写两个实现：与服务商交谈的真实客户端，以及一个在本地进行回答的服务桩。在启动时、在一个地方，使用配置或一个[插件模式](../插件模式/)机制在两者之间做出选择，使任何业务代码都不会根据它得到的是哪一个而进行分支。

在测试允许的范围内让桩保持简单。Martin Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中的建议是，一个桩通常应当只有几行代码：在所有地方使用一个统一的税率往往就足够好了。当测试需要特定的行为（一位免税客户、一个特定的司法管辖区、一个服务商错误）时，增加一个能让测试设置这些情况的最小的钩子，例如一个用于注册一项免税的方法，或者一个让下一次调用失败的方法。

参与者：

- **服务接口**：应用程序所依赖的网关契约，以你的领域的术语而不是供应商的术语来表达。
- **真实网关**：调用外部服务并翻译其响应的生产环境实现。
- **服务桩**：一个返回可预测结果的进程内实现，带有可供测试使用的可选钩子。
- **组合根**：决定接入哪一个实现的单一地方。
- **客户端**：使用接口、并且永远不知道它们拥有的是哪一个实现的应用服务。

## 结构

```mermaid
classDiagram
    class TaxService {
        <<interface>>
        +quote(request) Promise~TaxQuote~
    }
    class HttpTaxService {
        -baseUrl
        -apiKey
        +quote(request) Promise~TaxQuote~
    }
    class StubTaxService {
        -flatRate
        -exemptCustomers
        +quote(request) Promise~TaxQuote~
        +exempt(customerId)
        +failNextCall(error)
    }
    class CheckoutService {
        +priceOrder(order)
    }
    class Container {
        +createTaxService(config) TaxService
    }
    TaxService <|.. HttpTaxService
    TaxService <|.. StubTaxService
    CheckoutService --> TaxService
    Container ..> HttpTaxService : production
    Container ..> StubTaxService : dev and test
```

`CheckoutService` 只依赖于 `TaxService`。容器读取一次配置，然后交回 HTTP 客户端或者桩。桩的额外方法（`exempt`、`failNextCall`）只存在于具体类上，所以持有一个 `StubTaxService` 的测试可以使用它们，而生产代码甚至看不到它们。

## 示例

一个订单系统的税务网关。接口住在结账代码的旁边；HTTP 客户端和桩都实现了它。

```typescript
// tax-service.ts: the gateway contract, in domain terms
export interface TaxLine {
  sku: string;
  amountCents: number;
  taxCode: string; // e.g. "GENERAL", "FOOD", "DIGITAL"
}

export interface TaxRequest {
  customerId: string;
  shipTo: { country: string; region: string; postalCode: string };
  lines: TaxLine[];
}

export interface TaxQuote {
  totalTaxCents: number;
  lines: { sku: string; taxCents: number; rate: number }[];
}

export class TaxServiceUnavailable extends Error {}

export interface TaxService {
  quote(request: TaxRequest): Promise<TaxQuote>;
}
```

真实的网关在供应商的 API 与接口之间进行双向翻译：

```typescript
// http-tax-service.ts
import { TaxQuote, TaxRequest, TaxService, TaxServiceUnavailable } from "./tax-service.js";

interface VendorResponse {
  total_tax: string;
  lines: { item_code: string; tax: string; rate: string }[];
}

export class HttpTaxService implements TaxService {
  constructor(
    private readonly baseUrl: string,
    private readonly apiKey: string,
    private readonly timeoutMs = 2_000,
  ) {}

  async quote(request: TaxRequest): Promise<TaxQuote> {
    const res = await fetch(`${this.baseUrl}/v2/transactions/quote`, {
      method: "POST",
      headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        customer_code: request.customerId,
        ship_to: request.shipTo,
        lines: request.lines.map((l) => ({
          item_code: l.sku,
          amount: (l.amountCents / 100).toFixed(2),
          tax_code: l.taxCode,
        })),
      }),
      signal: AbortSignal.timeout(this.timeoutMs),
    }).catch((err: unknown) => {
      throw new TaxServiceUnavailable(`tax provider unreachable: ${String(err)}`);
    });

    if (!res.ok) throw new TaxServiceUnavailable(`tax provider returned ${res.status}`);
    const body = (await res.json()) as VendorResponse;
    return {
      totalTaxCents: Math.round(Number(body.total_tax) * 100),
      lines: body.lines.map((l) => ({
        sku: l.item_code,
        taxCents: Math.round(Number(l.tax) * 100),
        rate: Number(l.rate),
      })),
    };
  }
}
```

桩被有意地做得很小：一个统一的税率，外加测试真正需要的两个钩子。

```typescript
// stub-tax-service.ts
import { TaxQuote, TaxRequest, TaxService } from "./tax-service.js";

export class StubTaxService implements TaxService {
  private readonly exemptCustomers = new Set<string>();
  private pendingFailure: Error | undefined;

  constructor(private readonly flatRate = 0.1) {}

  exempt(customerId: string): void {
    this.exemptCustomers.add(customerId);
  }

  failNextCall(error: Error): void {
    this.pendingFailure = error;
  }

  async quote(request: TaxRequest): Promise<TaxQuote> {
    if (this.pendingFailure) {
      const error = this.pendingFailure;
      this.pendingFailure = undefined;
      throw error;
    }
    const rate = this.exemptCustomers.has(request.customerId) ? 0 : this.flatRate;
    const lines = request.lines.map((l) => ({
      sku: l.sku,
      taxCents: Math.round(l.amountCents * rate),
      rate,
    }));
    return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
  }
}
```

一个组合根挑选实现。代码库中的其他任何地方都不检查环境。

```typescript
// container.ts
import { HttpTaxService } from "./http-tax-service.js";
import { StubTaxService } from "./stub-tax-service.js";
import { TaxService } from "./tax-service.js";

export interface AppConfig {
  taxProvider: "http" | "stub";
  taxBaseUrl?: string;
  taxApiKey?: string;
}

export function createTaxService(config: AppConfig): TaxService {
  if (config.taxProvider === "stub") return new StubTaxService(0.1);
  if (!config.taxBaseUrl || !config.taxApiKey) {
    throw new Error("taxBaseUrl and taxApiKey are required when taxProvider is 'http'");
  }
  return new HttpTaxService(config.taxBaseUrl, config.taxApiKey);
}
```

结账代码依赖于接口，而测试通过桩来驱动它：

```typescript
// checkout-service.ts
import { TaxService, TaxServiceUnavailable } from "./tax-service.js";

export interface CartLine { sku: string; unitPriceCents: number; quantity: number; taxCode: string }

export class CheckoutService {
  constructor(private readonly tax: TaxService) {}

  async priceOrder(customerId: string, postalCode: string, cart: CartLine[]) {
    const subtotalCents = cart.reduce((s, l) => s + l.unitPriceCents * l.quantity, 0);
    try {
      const quote = await this.tax.quote({
        customerId,
        shipTo: { country: "US", region: "NY", postalCode },
        lines: cart.map((l) => ({ sku: l.sku, amountCents: l.unitPriceCents * l.quantity, taxCode: l.taxCode })),
      });
      return { subtotalCents, taxCents: quote.totalTaxCents, totalCents: subtotalCents + quote.totalTaxCents, taxEstimated: false };
    } catch (err) {
      if (!(err instanceof TaxServiceUnavailable)) throw err;
      // Let the customer continue; tax is finalized at capture time.
      return { subtotalCents, taxCents: 0, totalCents: subtotalCents, taxEstimated: true };
    }
  }
}

// checkout-service.test.ts (node:test)
import { test } from "node:test";
import assert from "node:assert/strict";
import { StubTaxService } from "./stub-tax-service.js";
import { CartLine, CheckoutService } from "./checkout-service.js";
import { TaxServiceUnavailable } from "./tax-service.js";

const cart: CartLine[] = [{ sku: "MUG-01", unitPriceCents: 1_250, quantity: 2, taxCode: "GENERAL" }];

test("adds tax at the stub's flat rate", async () => {
  const checkout = new CheckoutService(new StubTaxService(0.1));
  const priced = await checkout.priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxCents, 250);
  assert.equal(priced.totalCents, 2_750);
});

test("exempt customers pay no tax", async () => {
  const tax = new StubTaxService(0.1);
  tax.exempt("charity-7");
  const priced = await new CheckoutService(tax).priceOrder("charity-7", "10001", cart);
  assert.equal(priced.taxCents, 0);
});

test("falls back to an estimate when the provider is down", async () => {
  const tax = new StubTaxService();
  tax.failNextCall(new TaxServiceUnavailable("simulated outage"));
  const priced = await new CheckoutService(tax).priceOrder("cust-1", "10001", cart);
  assert.equal(priced.taxEstimated, true);
});
```

注意，那个服务中断的测试几乎不可能针对供应商的沙盒来进行。有了一个桩，它只需要三行。

## 何时使用

- 外部服务很慢、有速率限制、按调用计费，或者在其测试环境中不稳定。
- 你需要确定的答案，使测试可以断言精确的值。
- 你想要演练失败路径（超时、错误响应、部分数据），而真实的服务很少能按需产生它们。
- 真实的服务仍在由另一个团队构建，而你们已经就接口达成了一致。
- 新的开发者应当能够在没有凭据或网络访问的情况下在本地运行应用程序。
- 你在对你自己的系统进行演示或负载测试，并且不想给服务商增加负载或为它付费。

## 何时不使用

- 你最需要验证的东西就是集成本身：请求格式、认证、错误码。为此使用契约测试，或者使用一小组针对真实沙盒的测试。
- 这个服务快速、免费、在本地并且可靠（例如一个你在容器中运行的数据库）。一个真实的实例以很小的代价给你更多的信心。
- 忠实地重现服务的行为所需的代码几乎和服务本身一样多。那样你就是在维护第二个产品，而桩会发生偏离。
- 你需要检查你的代码是如何被调用的（确切的参数、调用次数）。那是一个[模拟对象](../模拟对象/)或测试间谍，一种目标不同的不同工具。
- 好几个用不同语言编写的应用程序都需要同一个替身。网络层面的[服务虚拟化](../服务虚拟化/)从一个地方为它们全体提供服务。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 测试在几毫秒内运行，不需要网络或凭据。 | 桩可能会偏离真实的服务，并掩盖集成缺陷。 |
| 答案是确定的，并且容易进行断言。 | 简化的行为（一个统一的税率）可能会让领域缺陷溜过去。 |
| 可以按需触发失败模式。 | 每一个新的测试需求都诱使你往桩中增加逻辑。 |
| 团队可以针对一个约定好的接口并行工作。 | 需要一个网关接口和一个组合根，而有些代码库缺少它们。 |
| 没有按调用计费、配额或沙盒停机。 | 如果没有任何东西演练过真实的客户端，就会带来虚假的信心。 |

核心矛盾在于简单性与保真度之间。一个桩通过保持平凡来证明它的价值：一个统一的税率、一个固定的响应、一个用于失败的开关。你增加的每一点真实性都让某个测试更有说服力，也让桩的正确性更难维护。出路是不再要求桩去证明集成。让桩覆盖你的逻辑，而用一小组针对真实服务的测试，或者用锁定了你所依赖之物的[消费者驱动契约](../消费者驱动契约/)，单独地覆盖集成。

## 实现要点

- **以你的术语来设计接口。** 如果 `TaxService` 照搬供应商的 JSON，桩也就不得不模仿供应商。一个以领域为形态的接口让两个实现都保持小巧，并让你以后可以更换供应商。
- **把开关放在一个地方。** 配置加上一个工厂，或者一个按名称加载的[插件模式](../插件模式/)，就足够了。避免分散的环境检查。
- **让测试钩子显式并局部化。** 诸如 `exempt` 和 `failNextCall` 之类的方法属于具体的桩类，而不是接口，所以生产代码无法调用它们。为每一个测试创建一个新的桩，以避免状态在测试之间泄漏。
- **对两者运行同样的测试。** 一个以 `StubTaxService` 和 `HttpTaxService` 为参数的共享契约测试套件，是发现偏离的最廉价方式。如果沙盒很慢，就在夜间或发布之前运行 HTTP 那一半。
- **永远不要意外地发布桩。** 当生产环境的配置选择了桩时，在启动时快速失败，并记录选择了哪一个实现。
- **桩、伪造还是模拟？** 如果这个替身返回预置的值，它就是 Meszaros 意义上的桩。如果它持有状态，并且表现得像服务的一个小型版本（一个记得已扣款项的内存支付账本），它就是一个[伪对象](../伪对象/)。Fowler 的服务桩涵盖了这两者；[测试替身](../测试替身/)条目解释了完整的分类。
- **进程外的变体。** 当你无法修改客户端代码，或者想要对 HTTP 层本身打桩时，就运行一个桩服务器。这就逐渐过渡到了[服务虚拟化](../服务虚拟化/)：思想是相同的，但接缝是网络，而不是一个接口。

## 已知应用

- Fowler 在 PoEAA 中的例子是一个用统一税率打桩的销售税服务，后来被扩展为能处理免税的州。
- [WireMock](https://wiremock.org/) 和 [Mountebank](https://www.mbtest.dev/) 为你的应用程序所调用的服务提供打桩的 HTTP 响应，这是这个模式的进程外形式。
- [Mock Service Worker](https://mswjs.io/) 在浏览器和 Node.js 中拦截 `fetch`，使前端代码在开发和测试期间可以针对打桩的 API 运行。
- 支付服务商通常会提供带有特殊卡号的测试模式，这些卡号总是成功或总是被拒绝，这是同一思想的一种由供应商托管的变体。

## 相关模式

- [网关](../网关/)：桩所实现的、位于外部服务之上的接口。
- [分离接口](../分离接口/)：把网关契约放在客户端的包中，使实现可以变化。
- [插件模式](../插件模式/)：在配置时而不是编译时链接所选择的实现。
- [测试替身](../测试替身/)：一般性的家族；服务桩是位于一个外部服务边界上的测试替身。
- [伪对象](../伪对象/)：一个有状态的、能工作的替身；一种更丰富的服务桩。
- [模拟对象](../模拟对象/)：验证交互，而不是提供答案。
- [服务虚拟化](../服务虚拟化/)：在网络层面应用的同一思想，跨团队和跨语言共享。
- [消费者驱动契约](../消费者驱动契约/)：通过对照你的期望检查真实的服务商，让桩保持诚实。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 18 章“Base Patterns”描述了服务桩。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Service Stub”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/serviceStub.html>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。定义了测试桩、伪造对象以及其他测试替身。<http://xunitpatterns.com/Test%20Stub.html>
- Martin Fowler，“Mocks Aren't Stubs”，martinfowler.com，2007 年。<https://martinfowler.com/articles/mocksArentStubs.html>
- Martin Fowler，“TestDouble”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/TestDouble.html>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。讲述了在替换第三方服务之前，先把它们包装在你自己的接口之后。
- Pact 文档，消费者驱动的契约测试。<https://docs.pact.io/>
- Wikipedia，“Test stub”。<https://en.wikipedia.org/wiki/Test_stub>
