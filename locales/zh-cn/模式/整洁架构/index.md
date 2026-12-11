---
title: 整洁架构
slug: 整洁架构
category: architecture
kind: pattern
summary: 把一个系统组织成由实体、用例、接口适配器以及框架构成的同心圆，源代码依赖只指向内部，使业务规则永远不依赖于交付或存储的细节。
aliases: []
tags:
  - architecture-style
  - dependency-inversion
  - testability
  - use-cases
related:
  - 六边形架构
  - 洋葱架构
  - 分层架构
  - 依赖倒置原则
  - 谦卑对象
  - 稳定依赖原则
  - 垂直切片架构
  - 数据传输对象
---
# 整洁架构

## 概要

整洁架构是 Robert C. Martin 把[六边形架构](../六边形架构/)、[洋葱架构](../洋葱架构/)以及类似的架构综合成的一个同心圆模型：实体位于中心，然后是用例，然后是接口适配器，然后是框架和驱动程序。它唯一的支配性规则，即依赖规则，说的是源代码依赖只指向内部。数据以简单结构的形式跨越边界，而控制通过内圆所定义的接口向外流动，所以业务规则可以在没有网页框架、数据库或用户界面的情况下被测试、部署和推理。

## 意图

通过安排策略和细节，使细节总是依赖于策略，来产出独立于框架、无需外部元素就可以测试、独立于用户界面、独立于数据库以及独立于任何外部机构的系统。

## 问题

设想一个仓储系统的库存预留功能。当一位顾客结账时，系统必须为每一件商品预留所请求的数量，在库存不足时拒绝，并遵守一条规则：一部分库存要被保留下来，作为面向高优先级客户的安全缓冲。

在现有的代码中，预留逻辑住在一个网页框架的控制器动作中。它读取框架的请求对象，调用 ORM 来锁定数据行，内联地应用缓冲规则，用 HTTP 状态码格式化一个 JSON 响应，并通过框架的日志记录器记录日志。一个为缺货订单重新预留库存的每晚批处理作业也需要同样的规则，于是批处理作业用一个伪造的请求对象来调用这个控制器动作。修改响应的样子有改变规则的风险。升级框架意味着要触及业务逻辑。而对缓冲规则的一次测试要启动整个框架。

每一种架构所回答的问题，都是哪些部分依赖于哪些部分。在这里，最重要的代码（规则）依赖于最不重要的细节（框架、ORM、JSON 的形态），所以每一次细节的改变都会波及规则。

## 背景与制约因素

- **策略比细节更有价值，也更稳定。** 业务规则因为业务上的原因而变化；框架和数据库因为技术上的原因而变化。
- **用例应当是可见的。** 一个阅读代码库的人应当看到“预留库存”和“释放预留”，而不是“控制器”和“模型”。
- **好几种交付机制共享同样的规则。** 网页、批处理作业、消息消费者和测试都会调用同样的用例。
- **当展示逻辑与用户界面工具包纠缠在一起时，它就很难测试。**
- **边界是有代价的。** 每一条边界都会增加接口和数据结构；为每一个特性都设置一整套边界，可能会让代码翻倍。
- **框架想要拥有你的代码。** 继承框架的基类，会把你的规则与框架的寿命绑在一起。

## 解决方案

把系统排列成四个同心圆（Martin 强调四个是典型的数量，而不是强制性的），并遵守**依赖规则**：内圆中的任何东西都不能知道外圆中的任何东西，包括函数、类和数据格式的名字。

- **实体**：企业范围的业务规则。即使没有软件来自动化它们也依然存在的对象或函数，例如“对于标准客户，一件库存商品不能低于它的安全缓冲”。
- **用例**：特定于应用程序的业务规则。每一个用例（一个交互器）编排实体来实现一个用户目标，并定义它所需要的边界接口。
- **接口适配器**：在便于用例使用的形式与便于外部机构使用的形式之间转换数据。控制器、展示器、视图模型和网关（仓储实现）都住在这里。
- **框架和驱动程序**：网页框架、数据库、消息代理、用户界面工具包。大部分是胶水代码。

跨越边界遵循一套固定的做法：

- 一个**控制器**把一个传入的请求转换为一个普通的**请求模型**，并通过用例的**输入边界**（一个接口）调用它。
- 用例完成它的工作，并把一个普通的**响应模型**传给它的**输出边界**（另一个接口），由适配器圆中的一个**展示器**实现。
- 展示器把响应模型转换为一个**视图模型**：已经准备好显示的字符串和标志。视图本身是一个[谦卑对象](../谦卑对象/)，它只把视图模型的字段复制到屏幕上。
- 当一个用例需要数据时，它调用一个它所拥有的**网关**接口；由一个适配器实现它。这又是[依赖倒置原则](../依赖倒置原则/)，也正是控制可以向外流动、而依赖却指向内部的方式。

整洁架构与它的前辈们的区别，主要在于对边界的这种显式处理：命名的圆、作为普通[数据传输对象](../数据传输对象/)的请求和响应模型，以及出去路上的展示器。

## 结构

```mermaid
flowchart LR
    subgraph FD["Frameworks and drivers"]
        Web[HTTP server]
        DB[(Database)]
    end
    subgraph IA["Interface adapters"]
        Ctrl[ReserveStockController]
        Pres[ReserveStockPresenter]
        Gw[SqlStockGateway]
    end
    subgraph UC["Use cases"]
        In[[ReserveStockInput]]
        Int[ReserveStockInteractor]
        Out[[ReserveStockOutput]]
        GwI[[StockGateway]]
    end
    subgraph EN["Entities"]
        Item[StockItem]
    end
    Web --> Ctrl --> In
    Int -. implements .-> In
    Int --> Item
    Int --> Out
    Pres -. implements .-> Out
    Int --> GwI
    Gw -. implements .-> GwI
    Gw --> DB
```

每一个跨越圆边界的实线箭头都指向内部，指向实体。从适配器圆指向用例圆的那两个虚线“实现”箭头，正是让控制可以向外流动的原因：交互器调用它所拥有的 `ReserveStockOutput` 和 `StockGateway`，而适配器圆提供实现。

## 示例

实体持有那些在这项业务的任何应用程序中都会成立的规则。

```typescript
// entities/stock-item.ts
export type CustomerTier = "standard" | "priority";

export class StockItem {
  constructor(readonly sku: string, private onHand: number, private reserved: number, readonly safetyBuffer: number) {}

  available(tier: CustomerTier): number {
    const free = this.onHand - this.reserved;
    return tier === "priority" ? free : Math.max(0, free - this.safetyBuffer);
  }

  reserve(quantity: number, tier: CustomerTier): void {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
    if (quantity > this.available(tier)) throw new InsufficientStock(this.sku, quantity, this.available(tier));
    this.reserved += quantity;
  }

  snapshot() {
    return { sku: this.sku, onHand: this.onHand, reserved: this.reserved, safetyBuffer: this.safetyBuffer };
  }
}

export class InsufficientStock extends Error {
  constructor(readonly sku: string, readonly requested: number, readonly available: number) {
    super(`Insufficient stock for ${sku}`);
  }
}
```

用例圆定义它的边界和普通的数据结构，然后实现交互器。

```typescript
// use-cases/reserve-stock.ts
import { type CustomerTier, InsufficientStock, type StockItem } from "../entities/stock-item.js";

export interface ReserveStockRequest { orderId: string; tier: CustomerTier; lines: { sku: string; quantity: number }[] }
export type ReserveStockResponse =
  | { kind: "reserved"; orderId: string; lines: { sku: string; quantity: number; remaining: number }[] }
  | { kind: "insufficient"; orderId: string; sku: string; requested: number; available: number }
  | { kind: "unknown-sku"; orderId: string; sku: string };

export interface ReserveStockInput { reserve(request: ReserveStockRequest): Promise<void> }
export interface ReserveStockOutput { present(response: ReserveStockResponse): void }

export interface StockGateway {
  // Loads items and runs the callback atomically; saves them if it returns normally.
  withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T>;
}

export class ReserveStockInteractor implements ReserveStockInput {
  constructor(private readonly stock: StockGateway, private readonly output: ReserveStockOutput) {}

  async reserve(request: ReserveStockRequest): Promise<void> {
    const skus = request.lines.map((l) => l.sku);
    try {
      const response = await this.stock.withItems(skus, (items): ReserveStockResponse => {
        const missing = skus.find((sku) => !items.has(sku));
        if (missing) return { kind: "unknown-sku", orderId: request.orderId, sku: missing };
        for (const line of request.lines) items.get(line.sku)!.reserve(line.quantity, request.tier);
        return {
          kind: "reserved",
          orderId: request.orderId,
          lines: request.lines.map((l) => ({ ...l, remaining: items.get(l.sku)!.available("standard") })),
        };
      });
      this.output.present(response);
    } catch (error) {
      if (!(error instanceof InsufficientStock)) throw error;
      this.output.present({ kind: "insufficient", orderId: request.orderId, sku: error.sku, requested: error.requested, available: error.available });
    }
  }
}
```

接口适配器负责进出的转换。展示器产出一个所有东西都已经格式化好的视图模型，所以视图无需做出任何决定。

```typescript
// adapters/reserve-stock-web.ts
import type { ReserveStockInput, ReserveStockOutput, ReserveStockResponse } from "../use-cases/reserve-stock.js";

export interface ReserveStockViewModel { status: number; body: { ok: boolean; message: string; lines?: string[] } }

export class ReserveStockPresenter implements ReserveStockOutput {
  viewModel: ReserveStockViewModel = { status: 500, body: { ok: false, message: "No response" } };

  present(response: ReserveStockResponse): void {
    switch (response.kind) {
      case "reserved":
        this.viewModel = {
          status: 200,
          body: { ok: true, message: `Stock reserved for ${response.orderId}`, lines: response.lines.map((l) => `${l.sku} x${l.quantity} (${l.remaining} left)`) },
        };
        break;
      case "insufficient":
        this.viewModel = { status: 409, body: { ok: false, message: `Only ${response.available} of ${response.sku} available, ${response.requested} requested` } };
        break;
      case "unknown-sku":
        this.viewModel = { status: 404, body: { ok: false, message: `Unknown product ${response.sku}` } };
        break;
    }
  }
}

export class ReserveStockController {
  constructor(private readonly useCase: ReserveStockInput) {}

  async handle(json: unknown, customerTier: "standard" | "priority"): Promise<void> {
    const body = json as { order_id?: string; items?: { sku: string; qty: number }[] };
    if (!body.order_id || !Array.isArray(body.items)) throw new TypeError("order_id and items are required");
    await this.useCase.reserve({ orderId: body.order_id, tier: customerTier, lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty })) });
  }
}
```

在最外面的圆中，一个请求处理器为每一个请求组装一个控制器和一个展示器，并把视图模型复制到 HTTP 响应中。这里的网关在内存中；一个 SQL 版本会在 `withItems` 内部用 `SELECT ... FOR UPDATE` 锁定数据行。

```typescript
// main.ts
import { StockItem } from "./entities/stock-item.js";
import { ReserveStockInteractor, type StockGateway } from "./use-cases/reserve-stock.js";
import { ReserveStockController, ReserveStockPresenter } from "./adapters/reserve-stock-web.js";

class InMemoryStockGateway implements StockGateway {
  private readonly items = new Map([
    ["KETTLE-01", new StockItem("KETTLE-01", 40, 0, 10)],
    ["TOASTER-02", new StockItem("TOASTER-02", 5, 0, 5)],
  ]);
  async withItems<T>(skus: string[], work: (items: Map<string, StockItem>) => T): Promise<T> {
    const found = new Map(skus.flatMap((s) => (this.items.has(s) ? [[s, this.items.get(s)!] as const] : [])));
    return work(found);
  }
}

const gateway = new InMemoryStockGateway();

export async function handleReserve(request: Request): Promise<Response> {
  const presenter = new ReserveStockPresenter();
  const controller = new ReserveStockController(new ReserveStockInteractor(gateway, presenter));
  const tier = request.headers.get("x-customer-tier") === "priority" ? "priority" : "standard";
  await controller.handle(await request.json(), tier);
  return Response.json(presenter.viewModel.body, { status: presenter.viewModel.status });
}

const res = await handleReserve(new Request("http://localhost/reservations", {
  method: "POST",
  body: JSON.stringify({ order_id: "ord_501", items: [{ sku: "TOASTER-02", qty: 1 }] }),
}));
console.log(res.status, await res.json()); // 409: the whole toaster stock is the safety buffer
```

每晚的缺货订单作业在同一个交互器周围有它自己的控制器和展示器（也许是一个写入一行报告的展示器）。缓冲规则通过构造一个 `StockItem` 来测试，不涉及任何框架。（一个生产环境的网关，如果 `work` 在一个多明细行订单的中途抛出异常，必须回滚预留；为了简洁起见，内存版本跳过了这一点。）

## 何时使用

- 业务规则很充实，并且会比当前的框架、数据库或用户界面存在得更久。
- 同样的用例会从好几种交付机制被调用。
- 你希望代码的结构揭示出系统做什么，并围绕用例来组织。
- 展示逻辑（格式化、状态映射、错误消息）复杂到值得拥有自己的测试。
- 团队需要关于什么可以导入什么的清晰规则，并且可以由工具强制执行。

## 何时不使用

- 简单的 CRUD 服务，在那里用例就是“保存这一行”和“读取那一行”。为每一个用例都设置四个圆的映射，大部分会是样板代码。
- 原型和短命的工具。
- 当为每一个用例都配备完整的请求模型、响应模型、展示器和视图模型会压垮一个小团队时。Martin 本人讨论过把部分边界作为一个更廉价的选择。
- 当一个框架的惯例给了你大部分的价值、而团队也不太可能替换它时。与框架作斗争有它自己的代价。
- 当特性作为完整的垂直切片发生变化、而共享的水平环会增加摩擦时；考虑[垂直切片架构](../垂直切片架构/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务规则无需框架、用户界面或数据库就可以测试 | 每个用例有许多小类型：请求、响应、边界、展示器、视图模型 |
| 框架和数据库变成了可以替换的细节 | 圆之间的映射是重复性的，并且很容易出现细微的错误 |
| 用例是显式的，很容易找到 | 带有展示器的输出边界在请求-响应式的代码中感觉不太自然 |
| 一条关于依赖的简单的、可以检查的规则 | 团队会把它过度应用于琐碎的特性 |
| 展示器让展示逻辑变得可以测试 | 间接让代码路径跟踪起来更长 |

核心矛盾在于保护与仪式之间。每一条边界都防止了一个细节泄漏进策略，而每一条边界都需要它自己的接口和数据结构。Martin 自己的建议是，架构师应当判断在哪里设置完整的边界是值得的，并且应当把一条边界的代价与没有它的代价放在一起权衡。在易变而昂贵的细节（持久化、交付、外部服务）周围划定完整的边界，并愿意为那些小而稳定的特性把边界合并起来。

## 实现要点

- **定义规则的是依赖，而不是调用。** 交互器调用展示器，但并不依赖于它。检查的是导入，而不是调用图。
- **让请求和响应模型保持普通。** 不要让实体或 ORM 数据行跨越边界；传递为用例塑造的数据结构。
- **一个返回值可以取代输出边界。** 在 TypeScript 服务中，许多团队让交互器返回响应模型，由控制器把它交给一个展示器。依赖规则仍然成立；你只是失去了让用例进行多次展示的能力。
- **用工具强制执行。** 把各个圆放进单独的包中，或者增加导入边界的代码检查规则，并在决定共享代码放在哪里时考虑[稳定依赖原则](../稳定依赖原则/)。
- **按用例组织，而不仅仅是按圆组织。** 在每一个圆内部，按特性对文件进行分组，使顶层的文件夹说的是“reservations”和“billing”，Martin 把这称为一种“尖叫的架构”（screaming architecture）。
- **了解这个家族。** [六边形架构](../六边形架构/)有一个带端口的内部和外部。[洋葱架构](../洋葱架构/)命名了围绕一个领域模型的若干环。整洁架构命名了四个圆，并详细说明了数据如何跨越它们。共同的思想是向内的依赖规则，所以遵循其中一种的代码通常也很接近其他几种。

## 已知应用

- Robert C. Martin 在 2012 年的博客文章“The Clean Architecture”中引入了这个模型，并在他 2017 年的同名书籍中对它进行了扩展。
- Microsoft 的 .NET 架构指南描述了整洁架构及其与六边形和洋葱的关系，并使用了 eShopOnWeb 参考应用程序。
- Android 官方的应用架构指南有一个由用例构成的领域层，而面向 Android 和 iOS 的社区模板常常明确地遵循整洁架构。

## 相关模式

- [六边形架构](../六边形架构/)：Martin 所引用的前辈之一；端口和适配器对应于边界以及适配器圆。
- [洋葱架构](../洋葱架构/)：另一个前辈，有着几乎相同的环和同样的向内规则。
- [分层架构](../分层架构/)：整洁架构所反转了其对数据库的向下依赖的传统堆叠风格。
- [依赖倒置原则](../依赖倒置原则/)：每一次向外的控制流动所依靠的机制。
- [谦卑对象](../谦卑对象/)：展示器和哑视图背后的模式。
- [稳定依赖原则](../稳定依赖原则/)：依赖规则针对架构所表达的那条组件层面的规则。
- [垂直切片架构](../垂直切片架构/)：一种首先按特性组织、共享更少层次的替代方案。
- [数据传输对象](../数据传输对象/)：跨越边界的请求和响应模型的形态。

## 参考文献与延伸阅读

- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Robert C. Martin，“The Clean Architecture”，The Clean Code Blog，2012 年。<https://blog.cleancoder.com/uncle-bob/2012/08/13/the-clean-architecture.html>
- Alistair Cockburn，“Hexagonal architecture”，alistair.cockburn.us，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Jeffrey Palermo，“The Onion Architecture: part 1”，jeffreypalermo.com，2008 年。<https://jeffreypalermo.com/2008/07/the-onion-architecture-part-1/>
- Ivar Jacobson、Magnus Christerson、Patrik Jonsson 和 Gunnar Övergaard，*Object-Oriented Software Engineering: A Use Case Driven Approach*，Addison-Wesley，1992 年。Martin 所致谢的实体-控制-边界划分的出处。
- Microsoft，“Common web application architectures”，.NET architecture guides。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Tom Hombergs，*Get Your Hands Dirty on Clean Architecture*，Packt，2019 年。
- Wikipedia，“Dependency inversion principle”。<https://en.wikipedia.org/wiki/Dependency_inversion_principle>
