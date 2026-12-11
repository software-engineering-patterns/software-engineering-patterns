---
title: 依赖倒置原则
slug: 依赖倒置原则
category: principles
kind: principle
summary: 让高层策略拥有它所需要的抽象，并让数据库和 API 之类的低层细节依赖于这些抽象，而不是反过来。
aliases:
  - DIP
tags:
  - solid
  - architecture
  - coupling
  - abstraction
related:
  - 依赖注入
  - 控制反转
  - 六边形架构
  - 整洁架构
  - 分离接口
  - 接口隔离原则
  - 稳定抽象原则
  - 好莱坞原则
---
# 依赖倒置原则

## 概要

依赖倒置原则（DIP，Dependency Inversion Principle）说的是，系统中重要的部分，即业务规则，不应当依赖于可替换的部分，例如数据库、消息代理或供应商 SDK。两者都应当依赖于一个抽象，而这个抽象属于业务一方。于是，源代码层面的依赖从细节指向策略，与运行时控制流动的方向相反。这种反转就是“倒置”。

## 表述

Robert C. Martin 的两部分表述是：

> A. 高层模块不应当依赖于低层模块。两者都应当依赖于抽象。
>
> B. 抽象不应当依赖于细节。细节应当依赖于抽象。

它是 SOLID 中的“D”。A 部分关乎模块之间依赖的方向。B 部分关乎一个抽象可以提及什么：一个用于存储订单的接口应当谈论订单，而不是 SQL 数据行或 HTTP 状态码。

## 起源

Martin 在 1996 年的一篇 *C++ Report* 文章“The Dependency Inversion Principle”中提出了这条原则，并在 *Agile Software Development*（2002 年）中加以发展。他把它与结构化设计中传统的分层风格进行了对比，在那种风格中，一个顶层的策略模块调用中层模块，中层模块再调用低层的工具模块，每一层都导入它下面的那一层。在那种风格中，一个低层模块的改动可能会迫使改动一路向上传播，而高层策略如果不连带它的工具模块，就无法被复用。

Martin 观察到，设计良好的面向对象程序把这一点倒置了：策略声明一个接口，而工具模块实现它。后来，他把这一点作为“依赖规则”变成了 *Clean Architecture*（2017 年）的骨干：源代码依赖只能向内指向更高层的策略。Alistair Cockburn 的[六边形架构](../六边形架构/)（端口与适配器）和 Jeffrey Palermo 的[洋葱架构](../洋葱架构/)，是同一思想在架构层面的表达。

## 解释

每一次函数调用都有两个方向：控制的方向（在运行时谁调用谁），以及源代码依赖的方向（谁导入谁）。在天真的代码中，它们指向同一个方向。`OrderService` 调用 `PostgresOrderTable`，所以 `order-service.ts` 导入 `postgres-order-table.ts`。于是业务规则知道了 Postgres。

DIP 让运行时的调用保持不变，而把导入翻转过来。订单模块用它自己的术语声明一个 `OrderRepository` 接口。Postgres 模块导入这个接口并实现它。在运行时，`OrderService` 仍然调用 Postgres 的代码。在编译时，Postgres 的代码依赖于订单模块，而订单模块不依赖于任何基础设施。

为什么要费这番周折？

- **稳定性。** 业务策略因为业务原因而变化。基础设施因为技术原因而变化：一次库的升级、一次数据库迁移、一家新的云服务商。DIP 阻止了技术上的变动波及策略。
- **可测试性。** 依赖于一个抽象的策略，可以用一个内存中的实现进行测试，只需几毫秒，无需网络。
- **延迟决策。** 你可以在决定使用哪个数据库或队列之前，就编写并测试业务规则。
- **复用与替换。** 同样的策略可以与不同的细节一起运行：生产环境中使用真实的支付服务商，预发布环境中使用一个沙箱。

“抽象”这个词很容易被误读。一个从具体类生成的接口，带有同样的方法名和同样的供应商特定类型，并没有倒置任何东西。B 部分很重要：抽象必须由高层模块的需要来塑造，并用它的词汇来表达。所有权也很重要。如果接口住在基础设施包中，策略仍然要导入基础设施。接口应当与策略住在一起，Martin Fowler 把这种模式称为[分离接口](../分离接口/)。

DIP 很容易与三个邻近的思想相混淆：

- **[依赖注入](../依赖注入/)**是一种技术：一个对象从外部接收它的协作者，而不是自己构造它们。它是为被倒置的抽象提供实现的常用方式，不过你也可以注入具体类，而什么也不倒置。
- **[控制反转](../控制反转/)**是一个更宽泛的思想：由框架来调用你的代码，而不是由你的代码去调用一个库，它常常被概括为[好莱坞原则](../好莱坞原则/)：“别给我们打电话，我们会打给你”。
- **DIP** 是一条关于源代码依赖的方向以及谁拥有抽象的规则。

## 示例

一个订单履约工作流决定如何寄送已付款的订单。第一个版本直接导入了基础设施。

```typescript
// fulfillment/fulfill-order.ts (before)
import { Pool } from "pg";
import { ShipFastClient } from "shipfast-sdk";
import nodemailer from "nodemailer";

export class FulfillOrder {
  private readonly pool = new Pool({ connectionString: process.env.DATABASE_URL });
  private readonly carrier = new ShipFastClient({ apiKey: process.env.SHIPFAST_KEY! });
  private readonly mail = nodemailer.createTransport({ host: "smtp.internal" });

  async run(orderId: string): Promise<void> {
    const { rows } = await this.pool.query("SELECT * FROM orders WHERE id = $1", [orderId]);
    const order = rows[0];
    if (order.status !== "paid") return;
    const weight = order.items.reduce((g: number, i: any) => g + i.weight_grams * i.qty, 0);
    const label = await this.carrier.createLabel({ to: order.shipping_address, grams: weight, service: weight > 20_000 ? "FREIGHT" : "PARCEL" });
    await this.pool.query("UPDATE orders SET status = 'shipped', tracking = $2 WHERE id = $1", [orderId, label.trackingNumber]);
    await this.mail.sendMail({ to: order.email, subject: "Your order shipped", text: label.trackingUrl });
  }
}
```

这里的业务规则既小又有价值：只有已付款的订单才发货，重的订单走货运，顾客会收到一个物流跟踪链接。它被埋在 SQL 列名、某个供应商 SDK 的类型以及 SMTP 之中。没有数据库、承运商沙箱和邮件服务器，你就无法测试它。更换承运商意味着要编辑履约策略。

倒置之后，履约模块用它自己的语言陈述它需要什么。

```typescript
// fulfillment/ports.ts: owned by the high-level module
export interface OrderItem { sku: string; weightGrams: number; quantity: number }
export interface Address { name: string; line1: string; city: string; postalCode: string; country: string }
export interface FulfillableOrder {
  id: string;
  status: "pending" | "paid" | "shipped" | "canceled";
  customerEmail: string;
  shipTo: Address;
  items: OrderItem[];
}

export interface Orders {
  find(orderId: string): Promise<FulfillableOrder | undefined>;
  markShipped(orderId: string, trackingNumber: string): Promise<void>;
}

export type ServiceLevel = "parcel" | "freight";
export interface Shipment { trackingNumber: string; trackingUrl: string }

export interface Carrier {
  ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment>;
}

export interface CustomerNotifier {
  orderShipped(email: string, orderId: string, shipment: Shipment): Promise<void>;
}
```

```typescript
// fulfillment/fulfill-order.ts: pure policy, no infrastructure imports
const FREIGHT_THRESHOLD_GRAMS = 20_000;

export class FulfillOrder {
  constructor(
    private readonly orders: Orders,
    private readonly carrier: Carrier,
    private readonly notifier: CustomerNotifier,
  ) {}

  async run(orderId: string): Promise<"shipped" | "skipped"> {
    const order = await this.orders.find(orderId);
    if (!order || order.status !== "paid") return "skipped";

    const grams = order.items.reduce((sum, i) => sum + i.weightGrams * i.quantity, 0);
    const level: ServiceLevel = grams > FREIGHT_THRESHOLD_GRAMS ? "freight" : "parcel";

    const shipment = await this.carrier.ship(order.shipTo, grams, level);
    await this.orders.markShipped(order.id, shipment.trackingNumber);
    await this.notifier.orderShipped(order.customerEmail, order.id, shipment);
    return "shipped";
  }
}
```

细节依赖于策略的抽象。一个[适配器模式](../适配器模式/)对象在端口与供应商之间进行翻译。

```typescript
// infrastructure/shipfast-carrier.ts: imports fulfillment, never the reverse
interface ShipFastApi {
  createLabel(req: { to: Address; grams: number; service: "PARCEL" | "FREIGHT" }): Promise<{
    trackingNumber: string;
    trackingUrl: string;
  }>;
}

export class ShipFastCarrier implements Carrier {
  constructor(private readonly api: ShipFastApi) {}

  async ship(to: Address, totalGrams: number, level: ServiceLevel): Promise<Shipment> {
    const label = await this.api.createLabel({
      to,
      grams: totalGrams,
      service: level === "freight" ? "FREIGHT" : "PARCEL",
    });
    return { trackingNumber: label.trackingNumber, trackingUrl: label.trackingUrl };
  }
}
```

组合根，通常是 `main.ts`，是唯一知道每一个具体类型的地方。测试使用同样那些端口的内存实现。

```typescript
// test/fulfill-order.test.ts
class InMemoryOrders implements Orders {
  readonly trackingNumbers = new Map<string, string>();
  constructor(private readonly byId = new Map<string, FulfillableOrder>()) {}
  async find(id: string) { return this.byId.get(id); }
  async markShipped(id: string, trackingNumber: string) {
    const o = this.byId.get(id);
    if (o) this.byId.set(id, { ...o, status: "shipped" });
    this.trackingNumbers.set(id, trackingNumber);
  }
}

const shipped: ServiceLevel[] = [];
const fakeCarrier: Carrier = {
  ship: async (_to, _grams, level) => {
    shipped.push(level);
    return { trackingNumber: "TRK1", trackingUrl: "https://track.example/TRK1" };
  },
};
const silentNotifier: CustomerNotifier = { orderShipped: async () => {} };

const orders = new InMemoryOrders(new Map([["o-1", {
  id: "o-1", status: "paid", customerEmail: "ana@example.com",
  shipTo: { name: "Ana", line1: "1 Main St", city: "Springfield", postalCode: "12345", country: "US" },
  items: [{ sku: "SOFA-3", weightGrams: 45_000, quantity: 1 }],
}]]));

const outcome = await new FulfillOrder(orders, fakeCarrier, silentNotifier).run("o-1");
console.assert(outcome === "shipped" && shipped[0] === "freight", "heavy orders go by freight");
```

注意端口中没有包含的东西：没有来自供应商的 `PARCEL` 字符串常量，没有 SQL 数据行，没有 SMTP 选项。更换为另一家承运商意味着编写另一个适配器。`FulfillOrder` 及其测试保持原样。

## 何时使用

- 业务规则依赖于因自身原因而变化的基础设施：数据库、队列、支付或物流服务商、电子邮件服务、云 SDK。
- 你希望在没有外部系统的情况下，快速且确定地测试领域策略。
- 某个供应商或技术的选择尚不确定，或者很可能会改变，而你希望撤销这个决定的代价很低。
- 好几个团队分别负责策略和基础设施，他们之间需要一份稳定的契约。
- 你在构建一个库或框架，并希望用户能够插入他们自己的实现。

## 何时不使用

- 简单的 CRUD（增、查、改、删）应用，几乎没有需要保护的策略，而“业务逻辑”就是数据库模式。
- 稳定而普遍的依赖，例如语言的标准库、`Date` 或 `Math`。包装它们只会增加噪音，而提供不了任何保护。
- 短命的脚本、原型和探针，在那里编写的速度比可替换性更重要。
- 唯一的实现将永远是当前这一个，并且针对它进行测试的代价很低，例如在测试中使用的嵌入式数据库。
- 抽象只会照搬某一家供应商的 API。那只是转移了耦合，而没有减少它。

## 应用该原则

1. **识别策略。** 找出编码了业务决策的代码，以及它所伸手去拿的基础设施。
2. **从策略的视角编写端口。** 以需要为它命名（`Carrier`、`Orders`），使用领域类型，并且只包含这个策略所调用的操作。[接口隔离原则](../接口隔离原则/)在这里能帮上忙。
3. **把接口与策略放在一起。** 由基础设施包导入它。在你的构建或 linter 中用一条依赖规则检查领域模块从不导入基础设施模块；一个[架构适应度函数](../架构适应度函数/)可以自动地强制执行这一点。
4. **在边缘实现适配器。** 在适配器内部，而不是在策略中，进行领域类型与供应商类型之间的翻译。
5. **在一个组合根中进行连接。** 手动使用构造函数注入；只有当对象图变得很大时，才求助于一个容器。
6. **测试两边。** 用伪对象对策略进行单元测试。针对每一个适配器，用真实的依赖运行集成测试，使伪对象不会与现实脱节。

## 误用与局限

- **为一切都建立接口。** 一个只出于习惯而创建的、恰好只有一个 `UserService` 实现的 `IUserService`，只是增加了一个文件和编辑器中的一次跳转，如果两者住在同一个模块中，它什么也没有倒置。
- **形状像细节的抽象。** 一个带有 `query(sql: string)` 的 `DatabasePort`，会通过抽象泄漏细节，违反了 B 部分。
- **错误的所有权。** 把接口放在一个共享的“契约”包或基础设施包中，可能会重新造成原来的依赖，而且现在还多了一跳。
- **对容器的崇拜。** 过度依赖基于反射的注入容器，可能会掩盖依赖图。DIP 关乎结构；普通的构造函数通常就足够了。
- **最小公分母。** 一个为了适应每一家可能的供应商而设计的抽象，可能会失去你实际需要的特性，例如事务、流式处理或批量操作。为你的策略的需要而设计，而不是为假想中的替代品而设计。
- **有时漏洞百出的抽象是不可避免的。** 真实依赖的延迟、部分失败和一致性语义依然重要。一个端口无法让一次远程调用表现得像一次本地调用；参见[有漏洞的抽象](../抽象泄漏/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务策略不受基础设施变动的影响 | 更多的类型、文件和间接层 |
| 对领域逻辑进行快速、确定的测试 | 没有集成测试，伪对象可能会与真实行为脱节 |
| 技术决策可以被推迟或撤销 | 从调用点导航到实现需要额外的步骤 |
| 清晰的架构边界，可以由工具来强制执行 | 设计得不好的端口会泄漏细节，或者阻碍需要的特性 |
| 支持插件和替代实现 | 对于几乎没有策略的轻薄应用来说大材小用 |

核心矛盾在于直接性与保护之间。直接调用数据库是从意图到可运行代码的最短路径，而它会把你的规则焊死在今天的技术上。倒置依赖要花费一个接口、一个适配器和一些连接代码，换来的是可以被测试、可以被推理、并且在技术变化时依然能够保留的规则。在策略有价值而细节易变的地方，付出这份代价。

## 相关模式

- [依赖注入](../依赖注入/)：为被倒置的抽象提供实现的常用机制。
- [控制反转](../控制反转/)和[好莱坞原则](../好莱坞原则/)：关于谁控制流程的更宽泛的思想；DIP 关乎源代码依赖的方向。
- [六边形架构](../六边形架构/)和[整洁架构](../整洁架构/)：建立在 DIP 之上的架构，端口由核心拥有，适配器位于边缘。
- [分离接口](../分离接口/)：Fowler 提出的在一个包中定义接口、在另一个包中实现它的模式。
- [接口隔离原则](../接口隔离原则/)：让端口保持狭窄，并按照客户端的需要来塑造。
- [稳定抽象原则](../稳定抽象原则/)：包层面的 DIP；稳定的包应当是抽象的。
- [适配器模式](../适配器模式/)：以供应商 API 实现一个端口的常用方式。
- [开闭原则](../开闭原则/)：正是被倒置的依赖，让新的实现可以在不修改策略的情况下插入。

## 参考文献与延伸阅读

- Robert C. Martin，“The Dependency Inversion Principle”，*C++ Report*，1996 年。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 11 章“DIP: The Dependency Inversion Principle”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。<https://martinfowler.com/articles/injection.html>
- Brett L. Schuchert，“DIP in the Wild”，martinfowler.com，2013 年。<https://martinfowler.com/articles/dipInTheWild.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。描述了分离接口。
- Microsoft，“Architectural principles”，.NET 架构指南。讲解了依赖倒置和显式依赖。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/architectural-principles>
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。
- Wikipedia，“Dependency inversion principle”。<https://en.wikipedia.org/wiki/Dependency_inversion_principle>
