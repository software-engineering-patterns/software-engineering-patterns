---
title: 架构师也写代码
slug: 架构师也写代码
category: organizational
kind: pattern
summary: 作出架构决策的人也编写生产代码，使他们的设计始终立足于代码实际需要的东西。
aliases:
  - 动手型架构师
  - 写代码的架构师
  - Hands-On Architect
  - Coding Architect
tags:
  - architecture
  - team-structure
  - feedback
  - organizational-patterns
related:
  - 架构决策记录
  - 架构适应度函数
  - 行走骨架
  - 结对编程
  - 征求意见流程
  - 赋能团队
  - 大型预先设计
  - 康威定律
---
# 架构师也写代码

## 概要

架构师也写代码是指，无论是谁塑造了一个系统的架构，都应当同时编写它的代码中有意义的一部分。与团队一起构建的架构师会很快地了解到他们的设计在哪里有帮助、在哪里有害，而团队则通过在可工作的代码中而不是在图中看到架构来学习它。这个模式来自 James Coplien 和 Neil Harrison 的组织模式目录。

## 别名

动手型架构师（Hands-On Architect）、写代码的架构师（Coding Architect）。Martin Fowler 的文章“Who Needs an Architect?”描述了一个相关的对比：一种架构师从上方作出所有重要的决定，另一种架构师则与开发者密切合作并帮助他们成长。

## 意图

让架构决策与实现的现实保持联系，给架构师关于其选择所造成后果的快速反馈，并让开发者通过直接的协作而不是通过传达下来的文档来学习架构。

## 问题

一家物流公司有一个由三位资深工程师组成的架构小组。他们为十二个交付团队制作参考架构、审查设计并审批技术选型。他们中没有一个人在十八个月里提交过代码。

他们最新的标准规定，每一个服务都必须通过一个带有模式注册表和发件箱表的共享事件库来发布领域事件。它在图上看起来很整洁。在实践中，这个库的重试行为会在负载之下重复发送事件，发件箱迁移会把一张繁忙的表锁定好几分钟，而模式注册表客户端会让两个团队所使用的无服务器函数的冷启动增加 200 毫秒。每一个团队都分别发现了这些问题，并以不同的方式绕过它们。几个月之后，架构师们才在一次设计审查中听说了这些问题，而它们听起来就像是对标准的抵制。

从架构师的角度看，团队似乎缺乏纪律。从团队的角度看，架构师似乎脱离了实际。两种看法都部分正确，而根本原因是结构性的：作决定的人从来感受不到他们的决定所造成的后果，而感受到后果的人又没有一条便捷的反馈渠道。这就是典型的[象牙塔](https://en.wikipedia.org/wiki/Ivory_tower)式失败。

## 背景与制约因素

- **架构决策的撤销代价很高。** 你希望作出这些决策的人拥有尽可能好的信息。
- **真相在代码中。** 性能、可测试性以及一个抽象所带来的摩擦，只有在有人用它进行构建时才会显现出来。
- **架构师有着广泛的职责。** 花在编码上的时间，就是没有花在跨团队的对齐、与利益相关方的讨论以及长期规划上的时间。
- **关键路径需要可靠的人。** 一位会被拉去开会的架构师，作为紧急生产工作的负责人是有风险的。
- **没有可信度的权威是站不住的。** 团队会更乐意遵循一个显然理解他们日常工作的人的指导，而不是一个不理解的人。
- **技能会衰退。** 一位停止编码的资深工程师，会在两三年之内就与当前的工具和惯用法脱节。

## 解决方案

让实现成为架构师工作的一部分。架构师在一个交付团队内部工作（或者在各个团队之间轮换），并编写生产代码，尤其是体现架构的代码：穿过一个新边界的第一个切片、每个人都将使用的共享抽象、最困难的集成。他们在这些工作上与开发者结对，并持续参与足够长的时间，以便与结果共处。

Coplien 和 Harrison 把这个模式与一个伙伴模式*架构师掌控产品*（Architect Controls Product）搭配在一起：一个人或一个小组保持架构的连贯性。架构师也写代码则让这种掌控保持诚实。架构师的权威来自于构建，而不仅仅来自于审批。

参与者有：

- **架构师**：作出或促成架构决策，并编写生产代码，尤其是基础性的部分。
- **开发者**：在架构之上构建功能，与架构师结对，并及早地反馈问题。
- **架构产物**：架构师以代码的形式或者与代码一起编写的决策记录、适应度函数和参考实现。
- **反馈循环**：架构师自己使用这个设计的经验，加上与使用它的开发者之间的直接对话。

许多团队采用的一条实用规则是：架构师不应当负责一次发布的关键路径上的任务，因为架构工作会打断他们。相反，他们应当构建那些重要但对时间表有容忍度的东西，例如一种新集成方式的参考实现、一个共享库，或者一个新系统的[行走骨架](../行走骨架/)。

## 结构

```mermaid
flowchart TD
    A[Architect] -->|proposes design| D[Architectural decision]
    A -->|writes first implementation| C[Reference code in the product]
    D --> C
    C -->|friction, defects, performance| A
    Dev[Developers] -->|pair on and extend| C
    Dev -->|feedback in daily work| A
    D --> R[Decision record and fitness functions]
```

架构师的决策会很快地变成代码，常常是架构师亲自与开发者一起编写的代码。这些代码所揭示出来的东西会直接反馈给架构师，后者会在决策扩散之前对它进行调整。开发者从代码和结对中学习设计，而决策会被记录下来，使以后的读者知道它为什么存在。

## 示例

假设架构师已经决定，一个订单平台中的每一个命令处理器都必须是幂等的，并且必须通过一个事务性的发件箱来发布事件。架构师没有编写一份标准文档，而是实现了第一个处理器，以及一个让这个决策变得容易遵循的小型辅助函数。这段 TypeScript 代码就是这个模式所产生的那种贡献。

```typescript
export interface Tx {
  query<T = unknown>(sql: string, params?: unknown[]): Promise<T[]>;
}

export interface Database {
  transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;
}

export interface DomainEvent {
  type: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

export interface CommandResult<R> {
  result: R;
  events: DomainEvent[];
}

// The architectural decision, made executable: idempotency plus outbox in one place.
export function defineCommandHandler<C extends { idempotencyKey: string }, R>(
  name: string,
  handle: (tx: Tx, command: C) => Promise<CommandResult<R>>,
) {
  return async (db: Database, command: C): Promise<R> =>
    db.transaction(async (tx) => {
      const prior = await tx.query<{ response: R }>(
        "SELECT response FROM processed_commands WHERE handler = $1 AND idempotency_key = $2",
        [name, command.idempotencyKey],
      );
      if (prior[0]) return prior[0].response;

      const { result, events } = await handle(tx, command);

      for (const event of events) {
        await tx.query(
          "INSERT INTO outbox (event_type, aggregate_id, payload) VALUES ($1, $2, $3)",
          [event.type, event.aggregateId, JSON.stringify(event.payload)],
        );
      }
      await tx.query(
        "INSERT INTO processed_commands (handler, idempotency_key, response) VALUES ($1, $2, $3)",
        [name, command.idempotencyKey, JSON.stringify(result)],
      );
      return result;
    });
}

// The first real handler, written by the architect while pairing with the team.
interface PlaceOrder {
  idempotencyKey: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

export const placeOrder = defineCommandHandler<PlaceOrder, { orderId: string }>(
  "place-order",
  async (tx, cmd) => {
    if (cmd.lines.length === 0) throw new Error("An order needs at least one line");
    const totalCents = cmd.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const orderId = crypto.randomUUID();
    await tx.query(
      "INSERT INTO orders (id, customer_id, total_cents, status) VALUES ($1, $2, $3, 'placed')",
      [orderId, cmd.customerId, totalCents],
    );
    return {
      result: { orderId },
      events: [{ type: "OrderPlaced", aggregateId: orderId, payload: { customerId: cmd.customerId, totalCents } }],
    };
  },
);

// Usage from an HTTP route or message consumer:
// const { orderId } = await placeOrder(db, { idempotencyKey: req.headers["idempotency-key"], ...body });
```

编写这段代码让架构师学到了三件一份文档会隐藏起来的事情。`processed_commands` 表需要一个保留策略，否则它会无限增长。把响应存储为 JSON 意味着处理器必须返回可序列化的值，这就排除了返回类实例的可能。而仅靠幂等性检查并不能阻止带有相同键的两个并发请求：两者都可能在任何一方插入之前通过 `SELECT`。在 `(handler, idempotency_key)` 上的一个唯一约束会让第二个事务失败并回滚，而调用方会重试并得到已存储的响应。最终的设计在任何其他团队采用它之前就解决了这全部三个问题。

## 何时使用

- 你正在作出一些将在多年里塑造许多开发者工作方式的架构决策，并希望先用真实的代码来检验它们。
- 团队抱怨架构标准不符合他们的现实，或者正在悄悄地绕过它们。
- 正在引入一种新的架构风格、平台或集成方式，并且需要有人构建第一个真实的实例。
- 组织足够小（一个到几个团队），使架构师能够实际地把三分之一或更多的时间花在编码上。
- 你希望通过结对而不是通过评审关卡来培养开发者的架构技能。

## 何时不使用

- 架构师的角色主要是关于企业范围的项目组合、供应商或合规方面的决策，这些决策并不对应于任何一个代码库。在一个单一的团队中编码，并不能给他们具有代表性的反馈。
- 架构师最终会负责关键路径上的交付工作，同时又被拉去参加跨团队的会议，这会让他们在两方面都成为瓶颈。
- 组织把“架构师”这个标签用于一个纯粹的促进角色，并且拥有一支已经负责设计决策的、强大而受信任的工程队伍。在那里增加实现方面的职责几乎没有什么好处。
- 你正处于巨大的交付压力之下，而架构师的编码时间将完全来自于加班。那是一条通往倦怠而不是更好设计的道路。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 设计在扩散之前就用真实的代码进行了验证 | 用于跨团队协调和长期规划的时间更少了 |
| 架构师能保持最新的技术技能和可信度 | 如果被分配了关键路径上的工作，架构师可能会成为交付瓶颈 |
| 开发者通过结对而不是阅读来学习架构 | 存在架构师偏向自己团队的代码库和视角的风险 |
| 关于糟糕决策的反馈在几天而不是几个月之内到达 | 更难配备人员：需要在设计和编码两方面都很强的人 |
| 架构决策以可工作的、可复用的代码的形式到来 | 架构师可能会滑向“只是写代码”，而忽视了架构师的角色 |

核心矛盾在于广度与深度之间。一位从不编码的架构师拥有最广阔的视野和最薄弱的反馈；一位只编码的架构师拥有深入的反馈，却没有时间抬头看。这个模式要求一种有意的划分，而这种划分必须在两个方向上都受到保护：架构师不应当被完全拉进会议中，也不应当完全退缩到代码中。

## 实现要点

- **选择正确的代码。** 基础性的部分、参考实现，以及会成为生产代码的概念验证是理想的选择。带有硬性截止日期的功能工作则不是。
- **结对，而不是移交。** 关键在于共同的理解。如果架构师独自编写基础部分，然后把它扔过墙去，你就失去了一半的价值。
- **在各个团队之间轮换。** 在一个多团队的组织中，一位在每一个团队中嵌入几个月的架构师，会比一位一直待在一个团队中的架构师得到更广泛的反馈。
- **把决策变成代码产物。** 把决策记录为一份[架构决策记录](../架构决策记录/)，然后把重要的决策编码为一个[架构适应度函数](../架构适应度函数/)，使它们无需架构师的监督就能得到执行。
- **留意康威定律。** 架构师在组织中的位置会塑造他们所产生的架构，正如[康威定律](../康威定律/)所预测的那样。把他们嵌入团队中，会让沟通结构以及由此产生的设计变得不那么自上而下。
- **当心另一边的反模式。** 一位预先设计好一切、然后独自编码实现的架构师，只是在多了几个步骤的情况下践行[大型预先设计](../大型预先设计/)。

## 已知应用

- Coplien 和 Harrison 根据他们对软件组织的研究报告了这个模式，其中包括他们在构建自己的模式语言时所观察到的高生产力团队。
- 许多使用资深工程师或首席工程师职级（而不是一个单独的架构师职位序列）的组织，都期望这些工程师继续编写代码，这就是这个模式的另一个名字。
- 开源项目通常就是以这种方式工作的：为一个项目设定架构的维护者，通常就是它最活跃的提交者。

## 相关模式

- [架构决策记录](../架构决策记录/)：记录架构师已在代码中验证过的决策背后的理由。
- [架构适应度函数](../架构适应度函数/)：把决策的执行自动化，使架构师无需亲自监督。
- [行走骨架](../行走骨架/)：架构师在一个新系统上的理想的第一项编码任务。
- [结对编程](../结对编程/)：传递架构理解的主要载体。
- [征求意见流程](../征求意见流程/)：一种在架构师构建第一个版本之前收集广泛意见的方式。
- [赋能团队](../赋能团队/)：一种由架构专家通过与其他团队并肩工作来帮助它们的团队形态。
- [大型预先设计](../大型预先设计/)：这个模式所要平衡的方法。
- [康威定律](../康威定律/)：解释了为什么架构师所处的位置会塑造系统。

## 参考文献与延伸阅读

- James O. Coplien 和 Neil B. Harrison，*Organizational Patterns of Agile Software Development*，Pearson Prentice Hall，2004 年。“Architect Also Implements”和“Architect Controls Product”的出处。
- James O. Coplien，“A Generative Development-Process Pattern Language”，载于 James O. Coplien 和 Douglas C. Schmidt（编），*Pattern Languages of Program Design*，Addison-Wesley，1995 年。这些组织模式的一个更早的形式。
- Martin Fowler，“Who Needs an Architect?”，*IEEE Software*，2003 年。<https://martinfowler.com/ieeeSoftware/whoNeedsArchitect.pdf>
- Gregor Hohpe，*The Software Architect Elevator*，O'Reilly，2020 年。关于架构师在董事会会议室与代码之间往返穿梭。
- Joel Spolsky，“Don't Let Architecture Astronauts Scare You”，Joel on Software，2001 年。<https://www.joelonsoftware.com/2001/04/21/dont-let-architecture-astronauts-scare-you/>
- Andrew Harmel-Law，“Scaling the Practice of Architecture, Conversationally”，martinfowler.com，2021 年。<https://martinfowler.com/articles/scaling-architecture-conversationally.html>
- Ward Cunningham 及其他贡献者，“Architect Also Implements”，WikiWikiWeb。<https://wiki.c2.com/?ArchitectAlsoImplements>
- Wikipedia，“Organizational patterns”。<https://en.wikipedia.org/wiki/Organizational_patterns>
