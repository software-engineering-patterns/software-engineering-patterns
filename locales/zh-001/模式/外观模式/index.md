---
title: 外观模式
slug: 外观模式
category: object-oriented-design
kind: pattern
summary: 在一个复杂的子系统前面提供一个简单的、面向任务的接口，让大多数客户端永远不需要去学习子系统中众多的类。
aliases: []
tags:
  - gof
  - structural
  - encapsulation
  - layering
related:
  - 适配器模式
  - 中介者模式
  - 远程外观
  - 网关
  - api-网关
  - 服务层
  - 包装外观模式
  - 迪米特法则
---
# 外观模式

## 概要

外观是一个对象，它提供少数几个高层操作（“下这个订单”“转换这段视频”“发送这张发票”），并通过协调若干个底层类来完成它们。客户端调用外观，而不必去学习要创建哪些对象、以什么顺序调用它们、以及出错时如何善后。对于少数需要细节的客户端，子系统仍然完全可用；外观只是让常走的路径变短。

## 意图

为子系统中的一组接口提供一个一致的界面，外观模式定义了一个高层接口，这个接口使得这一子系统更加容易使用。它减少了客户端必须了解的对象数量，从而降低了客户端与子系统内部之间的耦合，同时又不会对需要子系统的客户端隐藏它。

## 问题

在你的商店里下一个订单，涉及五个模块，每个模块归属于不同的团队：库存（预留库存）、定价（计算税费和折扣）、支付（授权银行卡）、履约（创建发货单）和通知（发送确认邮件）。每个模块都有一套自己的、合理的 API。麻烦出在调用者身上。

网页结账控制器以正确的顺序调用这五个模块，并进行正确的补偿：如果支付授权失败，就释放库存预留；如果创建发货单失败，就作废授权并释放库存。后来移动端 API 也需要结账功能，于是复制了这个控制器。再后来，客服团队做了一个“代客下单”页面，又复制了一遍。之后订阅续费任务复制了第四遍，却忘了在支付失败时释放预留，于是每天晚上都有库存从可售库存池中流失。

现在有四个调用者知道五个子系统内部的编排方式。当支付模块修改了它的授权 API 时，四个地方都坏了。没有人能有把握地说出标准的下单流程是什么，因为一共有四个版本。

## 背景与制约因素

- **子系统丰富是有充分理由的。** 库存、支付和履约各自都需要细粒度的操作来满足自己的用例。
- **大多数客户端想要的是常见任务。** 网页、移动端、客服和续费这几个调用者想要的都是“下一个订单”，而不是它背后的五个步骤。
- **编排就是知识。** 调用的顺序和失败时的补偿是业务规则，应当集中在一个地方。
- **耦合会蔓延。** 每一个直接调用子系统类的客户端，都是这些类变化时又一个会坏掉的地方。
- **有些客户端需要细节。** 仓库工具确实需要库存模块细粒度的预留 API，所以把子系统完全隐藏起来是错误的。
- **多一层就多一样要维护的东西。** 一个只是给方法改个名字的外观，只增加了间接，没有带来任何好处。

## 解决方案

创建一个外观类，它的方法对应于客户端实际执行的任务。外观知道哪些子系统对象负责任务的哪一部分，并以正确的顺序调用它们，处理其间的粘合工作（数据映射、补偿、排序）。子系统类并不知道外观的存在。想走简单路径的客户端依赖于外观；需要更多功能的客户端仍然可以直接使用子系统。

参与者包括：

- **外观（Facade）**：简化后的入口，例如带有 `placeOrder` 的 `OrderPlacement`。它委托给子系统对象，并掌管它们之间的先后顺序。
- **子系统类（Subsystem classes）**：`InventoryService`、`PricingService`、`PaymentService`、`FulfillmentService`、`NotificationService`。它们完成真正的工作，并且没有对外观的引用。
- **客户端（Clients）**：网页控制器、移动端 API、客服工具和续费任务，现在每一个都只调用一个方法。

外观是在子系统层面实现[信息隐藏](../信息隐藏/)的工具，它还帮助客户端遵循[迪米特法则](../迪米特法则/)：只与一个协作者交谈，而不是穿过它去接触五个。

## 结构

```mermaid
classDiagram
    class WebCheckout
    class RenewalJob
    class OrderPlacement {
        +placeOrder(request) Promise~PlacedOrder~
    }
    class InventoryService {
        +reserve(lines) Promise~Reservation~
        +release(reservationId) Promise~void~
    }
    class PricingService {
        +price(lines, address) Promise~PriceBreakdown~
    }
    class PaymentService {
        +authorize(token, cents) Promise~Authorization~
        +void(authorizationId) Promise~void~
    }
    class FulfillmentService {
        +createShipment(order) Promise~Shipment~
    }
    class NotificationService {
        +orderConfirmed(order) Promise~void~
    }
    WebCheckout --> OrderPlacement
    RenewalJob --> OrderPlacement
    OrderPlacement --> InventoryService
    OrderPlacement --> PricingService
    OrderPlacement --> PaymentService
    OrderPlacement --> FulfillmentService
    OrderPlacement --> NotificationService
```

所有箭头都从客户端指向外观，再从外观指向子系统。没有任何箭头从子系统类指回外观，这正是外观与[中介者模式](../中介者模式/)的区别所在，后者的同事对象知道并调用中介者。

## 示例

子系统的接口保持原样。外观负责协调它们，包括那些被复制的控制器总是弄错的补偿逻辑。

```typescript
interface OrderLine { sku: string; quantity: number }
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Reservation { id: string; expiresAt: Date }
interface PriceBreakdown { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number }
interface Authorization { id: string; amountCents: number }
interface Shipment { id: string; carrier: string; estimatedDelivery: string }

interface InventoryService {
  reserve(lines: readonly OrderLine[]): Promise<Reservation>;
  commit(reservationId: string, orderId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
}
interface PricingService { price(lines: readonly OrderLine[], shipTo: Address, couponCode?: string): Promise<PriceBreakdown> }
interface PaymentService {
  authorize(paymentToken: string, amountCents: number, orderId: string): Promise<Authorization>;
  void(authorizationId: string): Promise<void>;
}
interface FulfillmentService { createShipment(orderId: string, lines: readonly OrderLine[], shipTo: Address): Promise<Shipment> }
interface NotificationService { orderConfirmed(email: string, orderId: string, total: PriceBreakdown, shipment: Shipment): Promise<void> }
interface Logger { error(msg: string, data: object): void }

export interface PlaceOrderRequest {
  customerEmail: string;
  lines: readonly OrderLine[];
  shipTo: Address;
  paymentToken: string;
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; totalCents: number; estimatedDelivery: string }
  | { ok: false; reason: "out-of-stock" | "payment-declined" | "fulfillment-unavailable" };

export class OrderPlacement {
  constructor(
    private readonly inventory: InventoryService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly fulfillment: FulfillmentService,
    private readonly notifications: NotificationService,
    private readonly log: Logger,
    private readonly newOrderId: () => string = () => `ord_${crypto.randomUUID()}`,
  ) {}

  async placeOrder(req: PlaceOrderRequest): Promise<PlaceOrderResult> {
    const orderId = this.newOrderId();

    let reservation: Reservation;
    try {
      reservation = await this.inventory.reserve(req.lines);
    } catch {
      return { ok: false, reason: "out-of-stock" };
    }

    let auth: Authorization | undefined;
    try {
      const price = await this.pricing.price(req.lines, req.shipTo, req.couponCode);
      try {
        auth = await this.payments.authorize(req.paymentToken, price.totalCents, orderId);
      } catch {
        await this.inventory.release(reservation.id);
        return { ok: false, reason: "payment-declined" };
      }

      let shipment: Shipment;
      try {
        shipment = await this.fulfillment.createShipment(orderId, req.lines, req.shipTo);
      } catch {
        await Promise.allSettled([this.payments.void(auth.id), this.inventory.release(reservation.id)]);
        return { ok: false, reason: "fulfillment-unavailable" };
      }

      await this.inventory.commit(reservation.id, orderId);
      // A failed email must not fail the order.
      this.notifications
        .orderConfirmed(req.customerEmail, orderId, price, shipment)
        .catch((err) => this.log.error("confirmation email failed", { orderId, err: String(err) }));

      return { ok: true, orderId, totalCents: price.totalCents, estimatedDelivery: shipment.estimatedDelivery };
    } catch (err) {
      // Unexpected failure: undo whatever was done so far, then surface the error.
      await Promise.allSettled([
        auth ? this.payments.void(auth.id) : Promise.resolve(),
        this.inventory.release(reservation.id),
      ]);
      throw err;
    }
  }
}
```

每个客户端都缩减为一次调用。下面是网页控制器；续费任务和客服工具看起来也一样：

```typescript
declare const orderPlacement: OrderPlacement; // built once by the composition root

async function handleCheckout(body: PlaceOrderRequest): Promise<{ status: number; json: unknown }> {
  const result = await orderPlacement.placeOrder(body);
  if (result.ok) return { status: 201, json: result };
  const status = result.reason === "out-of-stock" ? 409 : result.reason === "payment-declined" ? 402 : 503;
  return { status, json: { error: result.reason } };
}
```

仓库工具需要手动预留和释放库存，所以它继续直接使用 `InventoryService`。外观并没有把这一点拿走。编排逻辑的测试使用五个内存中的伪对象，并进行断言，例如断言支付被拒时会释放预留，并且绝不会创建发货单；每个子系统的测试则保持原样。

## 何时使用

- 若干个客户端针对一个子系统重复同样的多步骤流程，而这个流程包含顺序规则或补偿逻辑。
- 你希望对系统进行分层：每一层都通过一小组入口与下一层交谈，而不是通过每一个类。
- 一个库或 SDK（软件开发工具包）功能强大但用起来啰嗦，而你的大部分代码只需要其中一两个常见的工作流程。
- 你正在包装遗留代码，让新代码依赖于一个干净的、面向任务的接口，同时在其背后替换遗留的内部实现。
- 你希望减少编译期或构建期的依赖，让子系统内部的变化只会导致外观被重新构建或出错。

## 何时不使用

- 外观只会把每个方法一对一地转发出去。那是[中间人](../中间人/)，它增加了一层，却没有简化任何东西。
- 客户端需要子系统的大部分灵活性。强迫它们穿过一个狭窄的外观，会导致外观不断膨胀，最终变成子系统的镜像。
- 接口已经存在，而你需要让它与另一个预期的接口相匹配。那是[适配器模式](../适配器模式/)。
- 子系统分布在网络的另一端，目标是减少往返次数。你需要的是[远程外观](../远程外观/)或[API 网关](../api-网关/)，它们会带来进程内外观所没有的序列化、版本控制和延迟方面的问题。
- 这个“外观”正在变成所有业务逻辑的栖身之所。外观负责协调；领域决策属于子系统或领域模型，否则你就是在构建一个[上帝对象](../上帝对象/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端依赖于一个小接口，而不是许多类 | 又多了一层需要维护、并与子系统的变化保持同步 |
| 编排和补偿集中在一个地方 | 如果每个新需求都往里加，它可能膨胀成上帝对象 |
| 子系统内部可以变化而不破坏客户端 | 狭窄的外观可能隐藏某些客户端需要的能力，诱使它们以不一致的方式绕过它 |
| 很容易为每个子系统使用伪对象来测试工作流程 | 只是给方法改名的薄外观，只增加了间接而没有价值 |
| 子系统对高级客户端仍然可用 | 当外观横跨多个团队的子系统时，归属不明确 |

核心矛盾在于为大多数调用者提供简单性，与为少数调用者提供强大功能之间。当外观捕获了调用者原本会重复的知识（顺序、补偿、默认值）时，它就证明了自己存在的价值。当它要么一对一地转发调用、要么试图暴露子系统能做的一切时，它就失去了价值。围绕任务来设计它，让它在逻辑上保持轻薄、在协调上保持厚实，并让高级客户端有意识地绕过它。

## 实现要点

- **以任务来命名方法。** `placeOrder`、`refundOrder`、`renewSubscription`；而不是 `callInventoryThenPayments`。
- **返回领域结果，而不是子系统类型。** 上面的外观返回 `PlaceOrderResult`，而不是把 `Authorization` 泄漏给客户端，这样子系统类型的变化就不会向外扩散。
- **让外观保持无状态。** 通过构造函数注入子系统依赖，把每个请求的数据放在方法参数中，这样一个实例就能服务所有调用者。
- **多个外观也没问题。** 一个大型子系统可以为每一类客户端（结账、后台、报表）各提供一个外观，而不是由一个外观包揽一切。
- **了解它的邻居。** [包装外观模式](../包装外观模式/)把 C 语言套接字这样的底层、非面向对象的 API 包装成类。[网关](../网关/)包装对单个外部系统的访问。[服务层](../服务层/)是整个应用范围内的操作边界，常常由多个外观组成。[防腐层](../防腐层/)在领域模型之间进行翻译，而外观并不试图做这件事。
- **分布式编排是另一回事。** 一旦各个子系统成为拥有各自数据库的独立服务，示例中的补偿逻辑就变成了一个带有持久化状态、重试和超时的 Saga。进程内的外观是不够的。

## 已知应用

- SLF4J（Simple Logging Facade for Java）在 Logback、Log4j 和 java.util.logging 前面，为应用提供统一的日志 API。
- jQuery 的 `$` 函数及其方法，是对早期浏览器中不一致的 DOM 和 XMLHttpRequest API 的外观。
- AWS SDK for Java 的 `TransferManager` 把分段上传、重试和并行分段隐藏在简单的上传和下载调用之后。
- 编译器常常在扫描器、解析器和代码生成器等子系统前面暴露一个单一的“编译”入口，这正是《设计模式》一书中起启发作用的例子。
- 操作系统的 shell 以及 `git` 的“瓷器”（porcelain）命令这样的命令行工具，位于更底层的“管道”（plumbing）命令前面。

## 相关模式

- [适配器模式](../适配器模式/)：把一个现有接口转换成客户端所期望的接口；外观则定义一个新的、更简单的接口。
- [中介者模式](../中介者模式/)：集中管理知道中介者存在的同事对象之间的通信；外观背后的子系统类并不知道它的存在。
- [远程外观](../远程外观/)：一种粗粒度的外观，旨在减少访问细粒度对象模型时的网络往返次数。
- [网关](../网关/)：包装对外部系统或资源访问的对象；它常常看起来像是一个外部 API 之上的外观。
- [API 网关](../api-网关/)：众多服务在网络层面的单一入口，是外观在基础设施领域的近亲。
- [服务层](../服务层/)：应用的操作边界，经常实现为一组外观。
- [包装外观模式](../包装外观模式/)：把过程式的底层 API 包装成内聚的类。
- [迪米特法则](../迪米特法则/)：外观让客户端只与一个直接的协作者交谈，而不必在子系统中四处穿行。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。外观模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 7 章以一个家庭影院外观为例，一并讲解适配器和外观。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。参见“Remote Facade”“Gateway”和“Service Layer”。<https://martinfowler.com/books/eaa.html>
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。描述了包装外观模式。
- SLF4J 项目文档。<https://www.slf4j.org/>
- Refactoring.Guru，“Facade”。<https://refactoring.guru/design-patterns/facade>
- Wikipedia，“Facade pattern”。<https://en.wikipedia.org/wiki/Facade_pattern>
