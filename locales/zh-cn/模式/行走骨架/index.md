---
title: 行走骨架
slug: 行走骨架
category: organizational
kind: pattern
summary: 在添加真正的功能之前，首先构建并部署一个新系统中尽可能薄的端到端切片，把它所有主要的架构部分连接起来。
aliases:
  - 钢线
  - 生产环境中的 Hello World
  - Steel Thread
  - Hello World in Production
tags:
  - architecture
  - delivery
  - risk-reduction
  - continuous-delivery
related:
  - 曳光弹
  - 探针
  - 最小可行产品
  - 部署流水线
  - 持续交付
  - 冒烟测试
  - 架构师也写代码
  - 架构适应度函数
---
# 行走骨架

## 概要

行走骨架是一个新系统的微小实现，它端到端地执行一个微不足道的功能，穿过每一个主要的架构组件，并被自动地构建、测试和部署到一个类生产环境中。它几乎没有任何功能，但每一块骨头都连接在一起，并且它能够行走。Alistair Cockburn 为它命名，而 Steve Freeman 和 Nat Pryce 让它成为了针对整个系统进行测试驱动开发的起点。

## 别名

钢线（Steel Thread，一些组织中用于指称类似的薄端到端切片的术语）、生产环境中的 Hello World（Hello World in Production）。它与[曳光弹](../曳光弹/)密切相关，但又不尽相同；参见下面的相关模式。

## 意图

在项目刚开始、修复成本最低的时候，就把集成、基础设施和部署方面的风险暴露出来，并给团队一条通往生产环境的自动化路径，让以后的每一个功能都可以沿着它前进。

## 问题

一个团队开始为一家连锁诊所构建一个新的预约调度系统。计划很合理：一个 Web 前端、一个 API 服务、一个 PostgreSQL 数据库、一个通过一个短信提供商发送提醒的消息队列，以及部署到公司的 Kubernetes 集群。他们按照层次拆分工作。两位开发者为预约和可用时段构建了一个丰富的领域模型。一位开发者针对模拟的响应构建前端。一位开发者编写提醒工作进程。基础设施被安排在“以后，等有东西可以部署的时候”。

十个星期之后，他们尝试把它组装起来。平台团队提供的数据库运行的是一个较旧的主版本，缺少模式所依赖的一项功能。集群的网络策略阻止了工作进程访问短信提供商，而修改它们需要一次排队三个星期的安全审查。前端关于认证的假设与公司的身份提供商不匹配。从来没有任何东西在一个真实的环境中端到端地运行过，所以这些问题全都是在最后一刻同时被发现的，而那时时间表上已经没有任何余地了。

没有一行代码是糟糕的。风险在于组件之间的连接以及通往生产环境的路径，而这恰恰是团队留到最后的那一部分。

## 背景与制约因素

- **意外藏身于集成之中。** 各自孤立运行时都正常的组件，放在一起时常常会失败。
- **基础设施有前置时间。** 环境、凭据、防火墙规则和审批可能需要几个星期才能安排好。
- **架构是一个假设。** 在数据流经所有部分之前，你并不知道这个设计是否可行。
- **功能才是利益相关方想要的。** 把最初的几个星期花在管道工程上，可能看起来像是没有进展。
- **在开始时进行自动化是最容易的。** 给一个庞大的现有代码库添加一条构建和部署流水线，比从第一天起就培育一条要困难得多。
- **早期的结构会塑造之后的一切。** 第一个切片无论是什么样子，都会成为其他开发者所复制的模板。

## 解决方案

在构建任何真正的功能之前，先构建能够端到端地演练整个架构的最小功能片段，并把它的构建、测试和部署自动化。对于调度系统来说，这可能是：一个让你提交一个预约请求的页面，一个把它存储到真实数据库中的 API 端点，真实队列上的一条消息，以及一个记录（或发送）一条提醒的工作进程。通过一条自动化的流水线把它部署到一个类生产环境中，并用一个[端到端测试](https://en.wikipedia.org/wiki/End-to-end_testing)来证明整条链路是可以工作的。

骨架是生产代码，而不是一个原型。你保留它，并一个功能一个功能地让它成长，在骨头上添加血肉。Cockburn 指出，骨架不必在每一个细节上都使用最终的架构，但它应当把主要的架构组件连接在一起；随着系统的成长，架构和功能会并行地演进。

参与者有：

- **薄的端到端功能**：有意地保持微不足道，选择它是为了触及每一个组件。
- **架构组件**：用户界面、服务、数据存储、消息传递、外部集成；每一个都以其最简单的真实形式出现。
- **自动化的构建和[部署流水线](../部署流水线/)**：在每一次提交时编译、测试和部署。
- **端到端验收测试**：通过已部署的系统演练这个功能，并在任何一个连接断开时失败。
- **目标环境**：尽可能接近生产环境，最好就是生产环境本身，放在一个开关之后，或者没有公共流量。

Freeman 和 Pryce 在 *Growing Object-Oriented Software, Guided by Tests* 中，以这种方式开始每一个新系统：第一个验收测试针对已部署的系统运行，所以在行走骨架存在之前它是无法通过的。首先编写这个测试，会迫使基础设施方面的问题在第一天就浮出水面。

## 结构

```mermaid
flowchart LR
    Dev[Commit] --> Pipe[Build, unit test, package]
    Pipe --> Deploy[Deploy to production-like environment]
    Deploy --> E2E[End-to-end test]
    subgraph Skeleton["Walking skeleton: one trivial request"]
        UI[Web page] --> API[API service]
        API --> DB[(Database)]
        API --> Q[[Message queue]]
        Q --> W[Reminder worker]
        W --> SMS[SMS provider sandbox]
    end
    E2E --> UI
    E2E -->|asserts reminder sent| W
```

每一次提交都通过流水线流入一个真实的环境。端到端测试驱动一个微不足道的请求穿过每一个组件，并检查最远的那一端。以后的功能会复用同一条路径；骨架会长出血肉，但骨头和流水线会保持在原处。

## 示例

下面是用 TypeScript 编写的调度骨架的 API 那一侧。它接受一个预约请求，把它存储到 PostgreSQL 中，发布一条提醒消息，并暴露一个检查其真实依赖的健康端点。领域逻辑是有意保持微不足道的；关键在于每一个连接都是真实的。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import pg from "pg";

interface Queue {
  publish(topic: string, message: object): Promise<void>;
  ping(): Promise<boolean>;
}

interface AppointmentRequest {
  clinicId: string;
  patientPhone: string;
  startsAt: string; // ISO 8601
}

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function isAppointmentRequest(body: unknown): body is AppointmentRequest {
  const b = body as Partial<AppointmentRequest> | null;
  return typeof b?.clinicId === "string" && typeof b.patientPhone === "string" && !Number.isNaN(Date.parse(b.startsAt ?? ""));
}

function send(res: ServerResponse, status: number, body: object): void {
  res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
}

export function startSkeleton(db: pg.Pool, queue: Queue, port: number) {
  const server = createServer(async (req, res) => {
    try {
      if (req.method === "GET" && req.url === "/health") {
        const [dbOk, queueOk] = await Promise.all([
          db.query("SELECT 1").then(() => true, () => false),
          queue.ping(),
        ]);
        return send(res, dbOk && queueOk ? 200 : 503, { db: dbOk, queue: queueOk, version: process.env.GIT_SHA ?? "dev" });
      }

      if (req.method === "POST" && req.url === "/appointments") {
        const body = await readJson(req);
        if (!isAppointmentRequest(body)) return send(res, 400, { error: "invalid appointment request" });

        const { rows } = await db.query<{ id: string }>(
          "INSERT INTO appointments (clinic_id, patient_phone, starts_at) VALUES ($1, $2, $3) RETURNING id",
          [body.clinicId, body.patientPhone, body.startsAt],
        );
        const id = rows[0]!.id;
        await queue.publish("appointment-reminders", { appointmentId: id, phone: body.patientPhone, startsAt: body.startsAt });
        return send(res, 201, { id });
      }

      send(res, 404, { error: "not found" });
    } catch (err) {
      console.error(err);
      send(res, 500, { error: "internal error" });
    }
  });
  server.listen(port);
  return server;
}
```

流水线的最后一个阶段针对已部署的环境运行一个端到端测试。这是团队编写的第一个测试，并且它会作为一个[冒烟测试](../冒烟测试/)在系统的整个生命周期中一直留在测试套件中。

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

const BASE_URL = process.env.SKELETON_URL ?? "http://localhost:8080";
const SMS_SANDBOX_URL = process.env.SMS_SANDBOX_URL ?? "http://localhost:9090";

async function waitFor<T>(probe: () => Promise<T | undefined>, timeoutMs: number): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await probe();
    if (value !== undefined) return value;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Condition not met within ${timeoutMs} ms`);
}

test("an appointment request travels all the way to an SMS reminder", async () => {
  const health = await fetch(`${BASE_URL}/health`);
  assert.equal(health.status, 200, "deployed service and its dependencies are healthy");

  const phone = `+1555${Math.floor(Math.random() * 1e7).toString().padStart(7, "0")}`;
  const created = await fetch(`${BASE_URL}/appointments`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ clinicId: "clinic-001", patientPhone: phone, startsAt: "2027-01-15T09:30:00Z" }),
  });
  assert.equal(created.status, 201);

  const message = await waitFor(async () => {
    const res = await fetch(`${SMS_SANDBOX_URL}/messages?to=${encodeURIComponent(phone)}`);
    const messages = (await res.json()) as { to: string; body: string }[];
    return messages[0];
  }, 30_000);
  assert.match(message.body, /reminder/i);
});
```

当这个测试第一次针对真实的环境通过时，团队就证明了数据库版本是可行的，网络策略允许工作进程访问短信沙箱，凭据已经接好，并且流水线能够进行部署。在上面那个版本的故事中，其中的每一项都是一个足以毁掉项目的意外。

## 何时使用

- 你正在开始一个新的系统或一个新的主要组件，它有好几个必须协同工作的架构部分。
- 部署、环境或集成涉及其他团队，或者有很长的前置时间。
- 这个架构对团队或组织来说是新的，需要及早地进行验证。
- 你希望从第一天起就进行持续交付，而不是以后再改装。
- 好几位开发者或好几个团队将并行地构建功能，并需要一个可以工作的、共享的基础来进行构建。

## 何时不使用

- 你正在向一个已经拥有一条可以工作的流水线和成熟架构的系统添加一个功能。骨架已经存在了。
- 你还不知道要构建什么，或者核心技术究竟是否可行。先进行一次[探针](../探针/)来回答这个问题；骨架的前提是你有一个可信的架构可以连接。
- 这项工作是一次用完即弃的实验或一个一次性的脚本，永远不会被部署和维护。
- 问题在于用户是否想要这个产品，而不是系统是否能够工作。那需要一个[最小可行产品](../最小可行产品/)，它可能远没有骨架那么技术化。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 集成和部署方面的风险在最初的几天就浮现出来 | 最初的几个星期几乎看不到功能上的进展 |
| 从一开始就有一条通往生产环境的自动化路径 | 需要及早地获得环境和基础设施的访问权限 |
| 以后的每一个功能都通过一条经过验证的路线交付 | 第一个切片的结构会被复制，所以早期的捷径会扩散开来 |
| 架构是用真实的代码而不是图来验证的 | 端到端测试更慢，并且可能更难稳定下来 |
| 并行的团队共享一个可以工作的基线 | 可能会诱使团队止步于骨架，并对管道工程进行过度设计 |

核心矛盾在于可见的进展与不可见的风险之间。利益相关方看到的是功能；骨架几乎不交付任何功能。但一个有功能却没有经过验证的通往生产环境的路径的项目，背负着隐藏的风险，而这些风险会在最糟糕的时候到期。骨架用一点早期可见的进展，换取首先消除这种风险，而当架构有不止一两个活动部件时，这种交换几乎总是值得的。

## 实现要点

- **让功能保持微不足道。** 如果第一个切片需要真正的业务规则，那么你是在构建一个功能，而不是一个骨架。“存储一个请求并发送一条消息”就已经足够了。
- **让它成为真实的。** 使用真实的数据库引擎、真实的队列、真实的身份提供商、真实的部署目标。一个建立在模拟之上的骨架，对集成什么也证明不了。
- **立即把部署自动化。** 一个手工部署的骨架只是半个骨架。流水线是它的一部分，最好与[持续交付](../持续交付/)的实践保持一致。
- **把它当作生产代码。** 它是其他人会复制的模板。一位与团队一起构建它的架构师，就像在[架构师也写代码](../架构师也写代码/)中那样，会及早地确立良好的约定。
- **及早添加护栏。** 在代码还很小的时候，添加一两个[架构适应度函数](../架构适应度函数/)（模块边界、一个延迟预算）的代价很低。
- **了解它与它的邻居有何不同。** 一个[探针](../探针/)是用完即弃的研究。一个来自 *The Pragmatic Programmer* 的[曳光弹](../曳光弹/)同样会被保留，同样是端到端的，但它的重点在于瞄准：发射一个可以工作的切片，看看你离目标有多近，然后进行调整。行走骨架的重点则在于在开发功能之前把每一个架构组件和部署路径连接起来。在实践中，一个行走骨架常常就是第一颗曳光弹。
- **为它设定时间限制。** 几天到两个星期是典型的。如果花的时间长得多，那就是基础设施在告诉你一些重要的事情。

## 已知应用

- Alistair Cockburn 在 *Crystal Clear* 以及他关于 Crystal 方法的其他著作中，把行走骨架描述为一项核心策略。
- Steve Freeman 和 Nat Pryce 在 *Growing Object-Oriented Software, Guided by Tests* 中，从一个行走骨架及其第一个端到端测试开始构建他们的实例。
- 许多从一个平台的[黄金路径](../黄金路径/)模板开始构建新服务的团队，实际上会自动得到一个为他们生成的行走骨架：一个接好了流水线、健康检查和可观测性的可部署服务。

## 相关模式

- [曳光弹](../曳光弹/)：一个被保留下来、用于引导开发的端到端切片；一个行走骨架常常就是第一颗曳光弹。
- [探针](../探针/)：用于回答一个问题的、用完即弃的探索；当技术尚未得到验证时，在骨架之前进行它。
- [最小可行产品](../最小可行产品/)：检验市场需求；骨架检验技术可行性。
- [部署流水线](../部署流水线/)：作为骨架的一部分构建，并用于之后的一切。
- [持续交付](../持续交付/)：骨架让它从第一次提交起就成为可能。
- [冒烟测试](../冒烟测试/)：骨架的端到端测试通常会成为系统的冒烟测试。
- [架构师也写代码](../架构师也写代码/)：构建骨架是一位架构师很自然的动手任务。
- [架构适应度函数](../架构适应度函数/)：在骨架还很小的时候值得添加的护栏。

## 参考文献与延伸阅读

- Alistair Cockburn，*Crystal Clear: A Human-Powered Methodology for Small Teams*，Addison-Wesley，2004 年。描述了行走骨架策略。
- Steve Freeman 和 Nat Pryce，*Growing Object-Oriented Software, Guided by Tests*，Addison-Wesley，2009 年。其中有关于从一个行走骨架开始的章节。<https://growing-object-oriented-software.com/>
- David Thomas 和 Andrew Hunt，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。描述了曳光弹。<https://pragprog.com/titles/tpp20/the-pragmatic-programmer-20th-anniversary-edition/>
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。
- Ward Cunningham 及其他贡献者，“Walking Skeleton”，WikiWikiWeb。<https://wiki.c2.com/?WalkingSkeleton>
- Wikipedia，“Alistair Cockburn”。<https://en.wikipedia.org/wiki/Alistair_Cockburn>
