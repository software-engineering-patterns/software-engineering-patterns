---
title: 网关
slug: 网关
category: enterprise-application
kind: pattern
summary: 把对一个外部系统或资源的访问包裹在一个对象中，它的接口说的是你的应用程序的语言，使其余的代码永远不会触及外来的 API。
aliases: []
tags:
  - poeaa
  - integration
  - encapsulation
  - testing
related:
  - 适配器模式
  - 外观模式
  - 防腐层
  - 服务桩
  - 分离接口
  - 表数据入口
  - 消息网关
  - api-网关
---
# 网关

## 概要

网关是一个封装了对一个外部系统或资源的访问的对象：一个第三方 API、一个遗留服务、一个消息代理、一种文件格式、一个数据库。你围绕你的应用程序所需要的东西、以你的应用程序的类型和词汇来设计它的接口，而网关把这些调用翻译为外来系统所期望的任何形式。外部世界所有别扭的东西都被限制在一个地方，这也为测试以及日后替换外部系统提供了一个显而易见的接缝。

## 意图

给应用程序一个单一的、专门构建的与外部资源的接触点，使外来的类型、协议和怪癖不会蔓延到整个代码库中。

## 问题

一家网上家具店通过一家货运承运商发货。这家承运商的运费 API 是外部服务的典型代表。它期望重量以磅为单位并保留一位小数，尺寸以英寸为单位，邮政编码被拆分为一个 `zip5` 和一个 `zip4`。它把价格以美元的十进制字符串的形式返回，把送达预估以相对于一个未记录在文档中的截止时间的“工作日”的形式返回，并把错误以带有一个 `errorCode` 字段的 HTTP 200 响应的形式返回。它的服务等级有着诸如 `LTL-STD` 和 `WG-2MAN`（白手套、两人配送）之类的代码。

第一位集成它的开发者直接从结账代码中调用这个 API。第二位把这段代码复制到了订单管理屏幕中。第三位在退货流程中增加了一次调用。每一位把克转换为磅的方式都略有不同；一位进行舍入，一位进行截断。每一位都把价格字符串解析为一个浮点数。当这家承运商发布它的 API 第 3 版、带有公制单位和一种新的身份验证方案时，这项变化触及了由三个团队拥有的四个模块中的十一个文件。

测试的情况更糟。每一个涉及结账的测试，要么调用真实的承运商沙箱环境，它很慢，有时还会宕机；要么用手工构建的 JSON 来模拟 `fetch`，而这些 JSON 会与承运商实际发送的内容逐渐偏离。

## 背景与制约因素

- **外部 API 是为所有人设计的，而不是为你设计的。** 它们的类型、单位和命名反映的是提供方的模型。
- **外来的概念会蔓延。** 一旦一个模块使用了承运商的服务代码，其他模块就会开始把它们传来传去。
- **外部系统按照它们自己的节奏变化。** 版本升级、弃用以及更换提供方都是不可避免的。
- **远程调用在测试中缓慢而不可靠。** 你想要快速的、确定性的测试，它们不依赖于别人的沙箱环境。
- **翻译逻辑需要一个归宿。** 单位换算、错误映射和身份验证是真实的代码，应当只被编写和测试一次。
- **包装是有代价的。** 每一个额外的层都是需要维护的代码，而一个过于通用的包装器几乎没有任何增益。

## 解决方案

编写一个对象（或一个函数模块），它是唯一被允许与外部资源交谈的代码。首先从调用者的视角来定义它的接口：应用程序需要用它自己的术语询问什么？然后实现网关，把这些请求翻译为外来的 API，并把结果翻译回来。

网关应当只包含翻译，别无其他。业务决策（选择哪一家承运商、是否适用免运费）属于领域或一个[服务层](../服务层/)。Fowler 在 2021 年关于这个模式的文章中建议把网关拆分为两个部分：

- **网关**：你的应用程序所调用的接口。它把参数转换为外来的表示，调用连接，并把结果转换回来。这一部分持有有意思的逻辑，并且易于进行单元测试。
- **连接**：围绕实际调用（一次 HTTP 请求、一次客户端库调用）的一层薄薄的包装。它做得越少越好，使得在测试中用一个桩替换它时几乎不会损失任何东西。

当接口在领域中定义、而在别处实现时，网关就变成了一个[分离接口](../分离接口/)，而在测试或本地开发期间，一个[服务桩](../服务桩/)可以代替它。

网关很容易与三个经典模式相混淆，而它们之间的区别值得说清楚：

- 一个[外观模式](../外观模式/)为一般用途简化一个复杂的子系统，并且通常由子系统的提供方编写。一个网关则由客户端为它自己的特定需要而编写。
- 一个[适配器模式](../适配器模式/)把一个现有的接口转换为另一个现有的接口。对于网关，你是在包装外来资源的同时设计目标接口。在实践中，“适配器”这个词被宽泛地使用，许多网关都被称为适配器，尤其是在[六边形架构](https://en.wikipedia.org/wiki/Hexagonal_architecture_(software))中。
- 一个[中介者模式](../中介者模式/)协调好几个知道它存在的对象。一个网关通常包装一个资源，而这个资源对网关一无所知。

## 结构

```mermaid
classDiagram
    class ShippingRates {
        <<interface>>
        +quote(shipment) Promise~RateQuote[]~
    }
    class FreightCarrierGateway {
        -connection: CarrierConnection
        +quote(shipment) Promise~RateQuote[]~
    }
    class CarrierConnection {
        <<interface>>
        +postRates(body) Promise~unknown~
    }
    class HttpCarrierConnection
    class StubCarrierConnection
    CheckoutService --> ShippingRates
    ShippingRates <|.. FreightCarrierGateway
    FreightCarrierGateway --> CarrierConnection
    CarrierConnection <|.. HttpCarrierConnection
    CarrierConnection <|.. StubCarrierConnection
```

结账依赖于 `ShippingRates`，这是一个以商店的术语编写的接口：克、厘米、以分为单位的整数、送达日期。`FreightCarrierGateway` 通过与承运商的术语之间进行来回翻译来实现它。连接完成原始的 HTTP 工作；在测试中，一个桩连接返回录制下来的响应，使网关的翻译逻辑可以在没有网络的情况下运行。

## 示例

```typescript
// The application's own vocabulary
export interface Money { amountCents: number; currency: "USD" }
export interface Parcel { weightGrams: number; lengthCm: number; widthCm: number; heightCm: number }
export interface Shipment { fromPostalCode: string; toPostalCode: string; parcels: Parcel[]; needsAssembly: boolean }
export interface RateQuote { service: "standard" | "white-glove"; price: Money; estimatedDelivery: Date }

export interface ShippingRates {
  quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]>;
}

export class ShippingUnavailableError extends Error {}

// The connection: as thin as possible
export interface CarrierConnection {
  postRates(body: unknown): Promise<unknown>;
}

export class HttpCarrierConnection implements CarrierConnection {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async postRates(body: unknown): Promise<unknown> {
    const response = await fetch(`${this.baseUrl}/v2/rates`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new ShippingUnavailableError(`Carrier HTTP ${response.status}`);
    return response.json();
  }
}

// The carrier's vocabulary, known only inside this module
interface CarrierRate { serviceCode: string; totalCharge: string; transitDays: number }
interface CarrierRatesResponse { errorCode?: string; errorMessage?: string; rates?: CarrierRate[] }

const SERVICE_CODES: Record<string, RateQuote["service"]> = { "LTL-STD": "standard", "WG-2MAN": "white-glove" };
const GRAMS_PER_POUND = 453.59237;
const CM_PER_INCH = 2.54;

export class FreightCarrierGateway implements ShippingRates {
  constructor(private readonly connection: CarrierConnection) {}

  async quote(shipment: Shipment, shipDate: Date): Promise<RateQuote[]> {
    const raw = (await this.connection.postRates({
      origin: splitZip(shipment.fromPostalCode),
      destination: splitZip(shipment.toPostalCode),
      pieces: shipment.parcels.map((p) => ({
        weightLbs: Math.ceil((p.weightGrams / GRAMS_PER_POUND) * 10) / 10, // carrier bills by the tenth, rounded up
        dimsIn: [p.lengthCm, p.widthCm, p.heightCm].map((cm) => Math.ceil(cm / CM_PER_INCH)),
      })),
      accessorials: shipment.needsAssembly ? ["ASSEMBLY"] : [],
    })) as CarrierRatesResponse;

    if (raw.errorCode) throw new ShippingUnavailableError(`${raw.errorCode}: ${raw.errorMessage ?? "unknown"}`);

    return (raw.rates ?? [])
      .filter((rate) => rate.serviceCode in SERVICE_CODES)
      .map((rate) => ({
        service: SERVICE_CODES[rate.serviceCode],
        price: { amountCents: dollarsToCents(rate.totalCharge), currency: "USD" as const },
        estimatedDelivery: addBusinessDays(shipDate, rate.transitDays),
      }));
  }
}

function splitZip(postalCode: string): { zip5: string; zip4?: string } {
  const match = /^(\d{5})(?:-(\d{4}))?$/.exec(postalCode.trim());
  if (!match) throw new RangeError(`Unsupported postal code: ${postalCode}`);
  return { zip5: match[1], zip4: match[2] };
}

function dollarsToCents(amount: string): number {
  const match = /^(\d+)\.(\d{2})$/.exec(amount);
  if (!match) throw new ShippingUnavailableError(`Unexpected price format: ${amount}`);
  return Number(match[1]) * 100 + Number(match[2]); // no floating-point rounding
}

function addBusinessDays(from: Date, days: number): Date {
  const result = new Date(from);
  let remaining = days;
  while (remaining > 0) {
    result.setUTCDate(result.getUTCDate() + 1);
    const weekday = result.getUTCDay();
    if (weekday !== 0 && weekday !== 6) remaining--;
  }
  return result;
}
```

应用代码只依赖于 `ShippingRates`，而测试通过一个桩连接来驱动网关的翻译：

```typescript
// Production wiring
const rates: ShippingRates = new FreightCarrierGateway(
  new HttpCarrierConnection("https://api.freight.example.com", process.env.CARRIER_API_KEY ?? ""),
);

export async function cheapestDelivery(shipment: Shipment): Promise<RateQuote | undefined> {
  const quotes = await rates.quote(shipment, new Date());
  return quotes.sort((a, b) => a.price.amountCents - b.price.amountCents)[0];
}

// Test: no network, real translation logic
class StubCarrierConnection implements CarrierConnection {
  lastRequest: unknown;
  constructor(private readonly response: CarrierRatesResponse) {}
  async postRates(body: unknown): Promise<unknown> {
    this.lastRequest = body;
    return this.response;
  }
}

const stub = new StubCarrierConnection({
  rates: [{ serviceCode: "WG-2MAN", totalCharge: "189.40", transitDays: 3 }],
});
const [quote] = await new FreightCarrierGateway(stub).quote(
  { fromPostalCode: "30301", toPostalCode: "94103-1234", parcels: [{ weightGrams: 40_000, lengthCm: 200, widthCm: 90, heightCm: 80 }], needsAssembly: true },
  new Date("2026-03-06T12:00:00Z"), // a Friday
);
console.assert(quote.price.amountCents === 18_940);
console.assert(quote.estimatedDelivery.toISOString().startsWith("2026-03-11")); // skips the weekend
```

当承运商发布带有公制单位的第 3 版时，只有 `FreightCarrierGateway` 及其测试需要改变。如果商店增加了第二家承运商，它就编写第二个实现同一个 `ShippingRates` 接口的网关，而结账对此毫无察觉。

## 何时使用

- 你的代码调用任何外部系统：一个第三方 API、一个遗留服务、一个云 SDK、一种文件格式、一个硬件设备。
- 外部 API 使用的类型、单位、命名或错误约定与你的不同。
- 你的代码库中有好几个部分需要同样的外部能力。
- 你想要快速、可靠的测试，它们不依赖于外部系统是否可用。
- 你预期会升级、替换或增加这项外部能力的提供方。

## 何时不使用

- 外部库已经契合你的领域形态并且很稳定，例如一个设计良好的日期库或者语言的标准库。一个包装器只会增加间接性，而没有任何翻译。
- 你想构建一个通用的、与提供方无关的网关，覆盖好几个提供方的每一项特性。为你的应用程序所需要的东西进行设计，而不是为每一个可能的提供方进行设计。
- 这个“外部系统”是你自己的数据库，通过一个已经映射到领域对象的 ORM 进行访问。一个[仓储](../仓储/)或[数据映射器](../数据映射器/)是更具体的模式。
- 你需要在网络边缘为从许多客户端到许多服务的流量进行路由、身份验证和速率限制。那是一个 [API 网关](../api-网关/)，一个名字相似、工作不同的基础设施组件。
- 两个模型之间的翻译既广泛又深入，需要它自己的一层服务和模型；求助于一个由好几个网关和翻译器构建而成的[防腐层](../防腐层/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 外来的类型和怪癖待在一个地方 | 又多了一层需要编写和维护 |
| 应用程序自始至终说的都是它自己的词汇 | 一个狭窄的接口可能会隐藏你日后需要的提供方特性 |
| 替换或升级外部系统只会触及一个模块 | 桩可能会与真实系统的行为发生偏离 |
| 一个桩连接让测试快速而确定 | 范围界定不当的网关会变成业务逻辑的垃圾场 |
| 超时、重试和错误映射的天然归宿 | 为好几个提供方设计的通用网关，最终不契合其中任何一个 |

核心矛盾在于隔离与保真之间。网关越彻底地把外来系统翻译为你的术语，你的代码就越能免受变化的影响，而你也就越依赖于你的翻译是正确的。桩让这一点变得更加尖锐：一个被打桩的网关给了你快速的测试，但它也让你的测试可以针对一个想象中的提供方而通过。用一小套针对提供方沙箱环境运行真实连接的契约测试或集成测试来平衡这一点，并让连接对象保持单薄，使未被测试的部分很小。

## 实现要点

- **从调用者一侧设计接口。** 写下你希望拥有的调用点，然后实现网关，使之成真。
- **把业务逻辑挡在外面。** 单位换算、错误映射和身份验证属于网关；定价规则和承运商选择则不属于。
- **也要翻译错误。** 把特定于提供方的失败映射为一小组应用程序异常，例如 `ShippingUnavailableError`，使调用者以一种方式处理它们。
- **把韧性放在边缘。** 超时、[重试](../重试/)和[断路器](../断路器/)逻辑可以很自然地放在网关内部或周围。
- **以能力或提供方来命名它。** 接口叫 `ShippingRates`，实现叫 `FreightCarrierGateway`，这让替换点一目了然。
- **存在特化的形式。** [表数据入口](../表数据入口/)和[行数据入口](../行数据入口/)是通往数据库表和数据行的网关；[消息网关](../消息网关/)把一个消息系统包装在特定于领域的方法之后。

## 已知应用

- 六边形架构和整洁架构代码库中的仓储和存储“适配器”，就是另一个名字下的网关。
- Active Merchant，从 Shopify 中提取出来的 Ruby 支付库，把每一个支付提供方都包装在一个位于通用计费接口之后的网关类中。
- Spring Integration 提供了一个消息网关特性，它通过一个普通的 Java 接口暴露一个消息系统。

## 相关模式

- [适配器模式](../适配器模式/)：在两个现有的接口之间进行转换；一个网关定义它自己的接口，并且可能在内部使用一个适配器。
- [外观模式](../外观模式/)：为一般用途简化一个子系统，并由它的提供方编写；一个网关由它的客户端编写。
- [防腐层](../防腐层/)：限界上下文之间一个更大的翻译边界，通常由网关构建而成。
- [服务桩](../服务桩/)：一个网关在测试或开发中的替代品。
- [分离接口](../分离接口/)：让领域拥有网关的接口，而实现住在别处。
- [表数据入口](../表数据入口/)：一个专门针对一张数据库表的网关。
- [消息网关](../消息网关/)：一个把消息系统隐藏在特定于应用程序的方法之后的网关。
- [API 网关](../api-网关/)：一个面向许多客户端的网络边缘入口点；比起这个模式，它更接近于一个外观。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 18 章，“Base Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Gateway”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/gateway.html>
- Martin Fowler，“Gateway”，martinfowler.com，2021 年。<https://martinfowler.com/articles/gateway-pattern.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。适配器模式、外观模式和中介者模式的出处。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年，“Messaging Gateway”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。<https://www.domainlanguage.com/ddd/>
- Microsoft，“Anti-corruption Layer pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
