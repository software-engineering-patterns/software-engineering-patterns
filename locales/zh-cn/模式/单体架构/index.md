---
title: 单体架构
slug: 单体架构
category: architecture
kind: pattern
summary: 把整个应用程序作为一个单元来构建、测试和部署，它运行在单个进程中，并且通常共享一个数据库。
aliases:
  - 单体
  - 单一可部署单元
  - Monolith
  - Single Deployable Unit
tags:
  - architecture-style
  - deployment
  - simplicity
related:
  - 模块化单体
  - 微服务架构
  - 分层架构
  - 大泥球
  - 绞杀者无花果应用
  - 单体持久化
  - 保持简单
  - 面向服务架构
---
# 单体架构

## 概要

单体架构把一个应用程序的每一个部分，即用户界面处理、业务逻辑和数据访问，都打包进一个单一的可部署单元。组件在一个进程中作为普通的函数相互调用，并且通常共享一个数据库。这是构建、测试、部署和调试一个系统最简单的方式，也是大多数新应用程序正确的默认选择；它的代价会随着代码库和团队数量的增长而显现出来。

## 别名

单体、单一可部署单元。Chris Richardson 的 microservices.io 目录把这个模式命名为“Monolithic Architecture”，作为与微服务进行比较的基准。不要把它与大型机或单体内核意义上的[单体系统](https://en.wikipedia.org/wiki/Monolithic_system)相混淆，后者是这个词相关但更早的用法。

## 意图

把一个应用程序作为一个内聚的单元来交付，使开发、测试、部署和运维尽可能地保持简单，并使各个组件可以直接共享内存、类型和事务。

## 问题

一个三人团队在为一家连锁理疗诊所构建一个预约系统。患者在线预约，员工管理排班，系统发送提醒，并通过银行卡收取定金。这个领域仍在被发现之中；每一周，都会有一位诊所经理解释一条之前没有人知道的规则（“初次评估需要一个 60 分钟的时段，但只能安排给资深理疗师”）。

团队可以从第一天起就把系统拆分为一个排班服务、一个患者服务、一个支付服务和一个通知服务。但是每一次拆分都需要它自己的代码仓库、管道、部署、监控和 API 契约，而预约一次就诊会变成一个跨越其中三个服务的分布式事务。每当诊所经理重新塑造一条规则时，团队都要重新协商服务的边界，而不是修改一个函数。

团队需要的是从“我们学到了一条新规则”到“它已经在生产环境中运行”的最短路径，并且可能出故障的活动部件尽可能地少。

## 背景与制约因素

- **早期开发的速度。** 一个代码库、一次构建和一次部署，让一个小团队可以快速前进。
- **不清晰的边界。** 在一个年轻的领域中，你还不知道稳定的接缝在哪里，而错误的拆分是昂贵的。
- **一致性。** 许多业务操作天然地需要一个跨越好几种数据的 [ACID](https://en.wikipedia.org/wiki/ACID) 事务。
- **运维成本。** 每一个额外的可部署单元，都意味着更多的基础设施、监控和值班负担。
- **增长。** 随着代码和团队规模的增长，一个单一的代码库可能会拖慢构建、测试和协调。
- **扩展特征。** 大多数应用程序可以通过在负载均衡器之后运行整个应用的更多副本来扩展，直到某一部分的需求与其余部分截然不同之前，这都行得通。

## 解决方案

把应用程序构建为一个包含所有代码的可部署产物（一个可执行文件、一个容器镜像、一个 WAR 文件、一个包）。在负载均衡器之后把它作为一个或多个相同的实例来运行。在内部，把代码组织为组件，最常见的是使用[分层架构](../分层架构/)（展示、应用、领域、数据访问），或者使用与领域对齐的模块。所有的组件共享进程，并且通常共享一个数据库。

参与者有：

- **入口点**：HTTP 处理器、后台作业运行器和命令行任务，全都在同一个代码库中。
- **应用和领域逻辑**：直接相互调用的普通类和函数。
- **数据访问**：一个单一的数据库，通过仓储或一个对象关系映射器进行访问，事务覆盖用例所需要的任何范围。
- **部署单元**：被一起构建、测试和发布的那一个产物。
- **负载均衡器**：把请求分散到相同的实例上，以实现水平扩展。

[模块化单体](../模块化单体/)是一个带有被强制执行的、与领域对齐的内部边界的单体；把它看作这个模式的一种结构良好的改进，而不是一种不同的部署模型。[微服务架构](../微服务架构/)是在部署上相反的选择：许多独立部署的单元。[大泥球](../大泥球/)是一个没有人照料其内部结构的单体会变成的样子。这种腐化并不是这种风格所固有的，但这种风格也没有做任何事情来防止它。

## 结构

```mermaid
flowchart TB
    Users[Browsers and mobile apps] --> LB[Load balancer]
    LB --> I1
    LB --> I2[Instance 2: same artifact]
    subgraph I1[Instance 1]
        direction TB
        Web[HTTP handlers] --> App[Booking, patients, payments, reminders]
        Jobs[Background jobs] --> App
        App --> DAL[Data access]
    end
    I1 --> DB[(Single database)]
    I2 --> DB
```

每一个实例都运行着带有同样代码的同一个产物。一个请求通过一个 HTTP 处理器进入，以普通函数调用的方式流经业务逻辑，并在一个事务之内触及数据库。后台作业，例如发送提醒，运行在同一个代码库中，并共享同样的领域逻辑。扩展意味着增加实例；部署意味着用新版本替换所有的实例。

## 示例

这个预约系统是一个 TypeScript 应用程序。这个示例的核心是 `bookAppointment`：它检查可用性，创建预约，记录定金，并安排一次提醒，全都在一个数据库事务之中。在一个分布式的设计中，这需要一个 [Saga 模式](../saga-模式/)；而在这里，它只是一个函数。

```typescript
// domain.ts
export interface Slot { therapistId: string; startsAt: Date; minutes: number }
export interface Booking { id: string; patientId: string; slot: Slot; depositCents: number; status: "confirmed" }

export class SlotUnavailableError extends Error {}

export interface Tx {
  isSlotFree(slot: Slot): Promise<boolean>;
  insertBooking(booking: Booking): Promise<void>;
  insertPayment(row: { bookingId: string; chargeId: string; amountCents: number }): Promise<void>;
  insertReminder(row: { bookingId: string; sendAt: Date; channel: "sms" | "email" }): Promise<void>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>; // serializable isolation for bookings
}

export interface CardGateway {
  authorize(patientId: string, amountCents: number, idempotencyKey: string): Promise<{ chargeId: string }>;
  void(chargeId: string): Promise<void>;
}
```

```typescript
// booking-service.ts
import { randomUUID } from "node:crypto";
import { SlotUnavailableError, type Booking, type CardGateway, type Database, type Slot } from "./domain.js";

const DEPOSIT_CENTS = 2_500;

export class BookingService {
  constructor(private readonly db: Database, private readonly cards: CardGateway) {}

  async bookAppointment(patientId: string, slot: Slot): Promise<Booking> {
    const bookingId = randomUUID();
    const { chargeId } = await this.cards.authorize(patientId, DEPOSIT_CENTS, bookingId);

    try {
      return await this.db.transaction(async (tx) => {
        if (!(await tx.isSlotFree(slot))) throw new SlotUnavailableError("That slot was just taken");

        const booking: Booking = { id: bookingId, patientId, slot, depositCents: DEPOSIT_CENTS, status: "confirmed" };
        await tx.insertBooking(booking);
        await tx.insertPayment({ bookingId, chargeId, amountCents: DEPOSIT_CENTS });
        await tx.insertReminder({
          bookingId,
          sendAt: new Date(slot.startsAt.getTime() - 24 * 60 * 60 * 1000),
          channel: "sms",
        });
        return booking;
      });
    } catch (error) {
      await this.cards.void(chargeId); // the only step outside the transaction needs explicit undo
      throw error;
    }
  }
}
```

HTTP 入口点和提醒作业住在同一个进程中，并共享同样的服务对象：

```typescript
// main.ts
import { createServer } from "node:http";
import { BookingService } from "./booking-service.js";
import { SlotUnavailableError } from "./domain.js";
import { database, cardGateway, reminders } from "./infrastructure.js";

const bookings = new BookingService(database, cardGateway);

const server = createServer(async (req, res) => {
  if (req.method === "POST" && req.url === "/bookings") {
    let raw = "";
    for await (const chunk of req) raw += chunk;
    const body = JSON.parse(raw) as { patientId: string; therapistId: string; startsAt: string; minutes: number };

    try {
      const booking = await bookings.bookAppointment(body.patientId, {
        therapistId: body.therapistId,
        startsAt: new Date(body.startsAt),
        minutes: body.minutes,
      });
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify(booking));
    } catch (error) {
      res.writeHead(error instanceof SlotUnavailableError ? 409 : 500).end();
    }
    return;
  }
  res.writeHead(404).end();
});

server.listen(Number(process.env.PORT ?? 3000));

// Background job in the same deployable: send due reminders every minute.
setInterval(() => {
  reminders.sendDue(new Date()).catch((error) => console.error("reminder job failed", error));
}, 60_000);
```

一位开发者理解一次预约所需要的一切都在一个代码仓库中，可以用“跳转到定义”来浏览，可以用一条命令来测试，并且可以用一条管道来部署。当一位诊所经理修改提醒规则时，这个修改就是一行编辑加上一次部署。如果提醒作业以后需要单独扩展，或者有第二个团队接手它，就可以用一种[绞杀者无花果应用](../绞杀者无花果应用/)的方式把它迁移出去。在有好几个实例的生产环境中，只在一个实例上运行这个作业（或者使用一个数据库锁），使提醒不会被发送两次。

## 何时使用

- 你在启动一个新产品或探索一个新领域，还不知道稳定的边界在哪里。
- 一个小团队，或者少数几个容易协调的团队，拥有整个应用程序。
- 业务操作经常需要跨越好几种数据的事务一致性。
- 负载可以通过运行整个应用程序的更多副本来应对。
- 你想要最少的运维开销：一条管道、一次部署、一套仪表盘。
- 系统是一个内部工具、一个业务线应用程序，或者一个规模适中而可以预测的产品。

## 何时不使用

- 许多团队因为彼此的发布而受阻，而协调、而不是代码，已经成为了瓶颈。首先考虑一个[模块化单体](../模块化单体/)，然后对需要独立性的部分考虑[微服务架构](../微服务架构/)。
- 系统的某一部分有着截然不同的扩展、可用性或安全需求，例如一条紧挨着管理面板的视频转码管道。
- 不同的部分确实需要不同的运行时或语言。
- 一个特性中的故障必须不能拖垮其他特性，而进程级别的隔离是唯一可以接受的保证。
- 构建和测试的周期已经变得如此缓慢，以至于开发者要等待几十分钟才能得到反馈，而增量构建工具也无法解决这个问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 开发、测试、部署和调试起来最简单 | 每一次修改都要重新部署整个应用程序 |
| 进程内调用很快，并且不会部分失败 | 一个故障域：一次泄漏或崩溃会影响一切 |
| 跨越整个领域的本地 ACID 事务 | 只能作为一个整体扩展；无法独立地确定各个部分的规模 |
| 借助 IDE 的支持，很容易在整个代码库中进行重构 | 没有纪律的话，内部耦合会成长为一个大泥球 |
| 一套基础设施、监控和值班 | 庞大的代码库会拖慢构建、测试和新人上手 |
| 直截了当的端到端测试 | 只有一个技术栈，并且升级必须一次性完成 |

核心矛盾在于现在的简单与以后的独立之间。一个单体把活动部件的数量减到最少，而这正是一个年轻的产品和一个小团队所需要的。随着组织的增长，这同一个单一单元会变成一个每个人都必须围绕它进行协调的共享资源：一次发布、一套测试、一个数据库模式。答案很少是早早地抛弃单体。从一开始就在内部的模块化上进行投入，使得当某一个具体的部分需要独立时，你可以沿着一条已经存在的接缝把它提取出来。Fowler 的“单体优先”建议和 Richardson 的目录都把单体定位为一个合理的起点，而不是一个需要纠正的错误。

## 实现要点

- **组织好内部结构。** 按业务能力组织，而不仅仅是按技术层次组织，并让各个区域之间的依赖保持显式。这让走向[模块化单体](../模块化单体/)或以后进行提取的选项保持开放。
- **让实例保持无状态。** 把会话和作业的状态存储在数据库或一个共享缓存中，使任何一个实例都可以服务任何一个请求，并让你可以进行水平扩展（参见[十二要素应用](../十二要素应用/)）。
- **守护好数据库。** 一个共享的模式是一项优势，直到每一个模块都读取每一张表为止。[单体持久化](../单体持久化/)反模式描述了当不相关的工作负载全都冲击一个存储时会发生什么。
- **协调后台工作。** 当有好几个实例在运行时，定时作业需要领导者选举、一个锁或者一个专门的工作者角色，否则它们会运行好几次。
- **安全地部署。** 因为一切都是一起发布的，所以使用[功能开关](../功能开关/)、[蓝绿部署](../蓝绿部署/)或[金丝雀发布](../金丝雀发布/)来降低发布的风险。
- **关注构建时间。** 增量构建、测试并行化以及一个支持[单一代码仓库](../单一代码仓库/)的构建工具，可以在代码库增长之后很长一段时间里让反馈保持快速。

## 已知应用

- 许多大型产品多年来一直作为单体运行，包括 Shopify 的 Ruby on Rails 核心应用程序，以及 Stack Overflow，它的团队曾公开描述过用少数几台运行着一个应用程序的网页服务器来承载其流量。
- Basecamp 作为一个单一的 Rails 应用程序运行，正如 David Heinemeier Hansson 在“The Majestic Monolith”中所描述的那样。
- 大多数网页框架，例如 Ruby on Rails、Django、Laravel、ASP.NET Core 和 Spring Boot，默认都是一个单一的可部署应用程序。

## 相关模式

- [模块化单体](../模块化单体/)：一个带有被强制执行的、与领域对齐的模块边界的单体。
- [微服务架构](../微服务架构/)：沿着业务能力拆分部署的替代方案。
- [分层架构](../分层架构/)：单体最常见的内部结构。
- [大泥球](../大泥球/)：一个被忽视的单体往往会趋向的反模式。
- [绞杀者无花果应用](../绞杀者无花果应用/)：把功能从一个单体中迁移出去的渐进方式。
- [单体持久化](../单体持久化/)：不论需求如何、把每一种数据都放进一个存储的反模式。
- [保持简单](../保持简单/)：在复杂性提出另外的要求之前偏爱单体的原则。
- [面向服务架构](../面向服务架构/)：通常把好几个单体连接起来的企业集成风格。

## 参考文献与延伸阅读

- Chris Richardson，*Microservices Patterns*，Manning，2018 年。第 1 章描述了单体架构及其优缺点。<https://www.manning.com/books/microservices-patterns>
- Chris Richardson，“Pattern: Monolithic Architecture”，microservices.io。<https://microservices.io/patterns/monolithic.html>
- Martin Fowler，“MonolithFirst”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MonolithFirst.html>
- Martin Fowler，“MicroservicePremium”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/MicroservicePremium.html>
- David Heinemeier Hansson，“The Majestic Monolith”，Signal v. Noise，2016 年。<https://signalvnoise.com/svn3/the-majestic-monolith/>
- Sam Newman，*Monolith to Microservices*，O'Reilly Media，2019 年。<https://www.oreilly.com/library/view/monolith-to-microservices/9781492047834/>
- Brian Foote 和 Joseph Yoder，“Big Ball of Mud”，Pattern Languages of Program Design 4，1999 年。<https://www.laputan.org/mud/>
- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture*，O'Reilly Media，2020 年。把诸如分层和微内核之类的单体风格与分布式风格进行了比较。
- Wikipedia，“Monolithic application”。<https://en.wikipedia.org/wiki/Monolithic_application>
