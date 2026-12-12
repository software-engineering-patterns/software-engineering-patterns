---
title: 谦卑对象
slug: 谦卑对象
category: testing
kind: pattern
summary: 把逻辑从难以测试的代码（UI、定时器、框架回调、I/O）中移到一个单独的、易于测试的组件中，只留下一个简单到不需要测试的薄外壳。
aliases:
  - 谦卑对话框
  - 谦卑可执行体
  - 谦卑视图
  - Humble Dialog
  - Humble Executable
  - Humble View
tags:
  - testability
  - unit-testing
  - separation-of-concerns
  - boundaries
related:
  - 函数式核心-命令式外壳
  - 被动视图
  - 模型-视图-展示器
  - 六边形架构
  - 测试替身
  - 接缝
  - 依赖注入
  - 展示模型
---
# 谦卑对象

## 概要

有些代码之所以难以测试，是因为它运行的位置：在一个 UI 框架之内、在一个定时器上、在一个消息队列回调中、在一个数据库事务背后。谦卑对象模式把这样一个组件一分为二。所有的决策都移到一个你可以快速、直接地测试的普通对象或函数中。留在边界上的部分，也就是谦卑对象，只负责收集输入、调用逻辑并应用结果，并且保持得如此简单，以至于几乎不需要测试。

## 别名

谦卑对话框（Humble Dialog），出自 Michael Feathers 2002 年的文章“The Humble Dialog Box”，那篇文章把这个思想应用于桌面对话框。Gerard Meszaros 在 *xUnit Test Patterns* 中对它进行了推广，并命名了一些变体，例如谦卑对话框、谦卑可执行体（Humble Executable）和谦卑事务控制器（Humble Transaction Controller）。谦卑视图（Humble View）在 UI 架构的讨论中很常见。

## 意图

当逻辑与一个缓慢的、异步的或者在测试中难以构造的环境紧密耦合时，通过把这些逻辑与承载它的、受环境约束的代码分离开来，让它变得可测试。

## 问题

一家医疗诊所在预约之前发送短信提醒：一条在 24 小时之前，一条在 2 小时之前。一个计划任务每五分钟运行一次。第一个版本看起来是这样的：

```typescript
cron.schedule("*/5 * * * *", async () => {
  const { rows } = await db.query("select * from appointments where starts_at < now() + interval '25 hours'");
  for (const appt of rows) {
    const hoursLeft = (appt.starts_at.getTime() - Date.now()) / 3_600_000;
    if (appt.status === "canceled" || !appt.phone) continue;
    if (hoursLeft <= 24 && !(await alreadySent(appt.id, 24))) { /* format, send, record */ }
    if (hoursLeft <= 2 && !(await alreadySent(appt.id, 2))) { /* format, send, record */ }
  }
});
```

业务规则位于一个 cron 回调之中，与 SQL、系统时钟和一个短信客户端混杂在一起。要测试“如果预约只提前了三个小时，就不要发送 24 小时提醒”，你需要一个带有夹具的数据库、一个伪造的短信服务器、一种触发回调的方法，以及对 `Date.now()` 的控制。每一个测试都要花费好几秒，而且很脆弱。于是团队只写了三个测试，而那个让很晚才预约的患者在一分钟之内收到两条短信的缺陷被发布到了生产环境。

同样的形态随处可见：一个在事件处理器中计算折扣的 React 组件、一个在框架回调中进行验证和路由的 Lambda 处理器、一个在代理客户端的处理器中决定重试的消息消费者。逻辑很简单。是环境让它变得难以触及。

## 背景与制约因素

- **有些环境会抗拒测试。** UI 工具包、调度器、服务器、消息代理和事务需要繁重的设置、真实的时间或者真实的基础设施。
- **逻辑值得拥有快速的测试。** 业务决策有许多用例并且经常变化；它们需要廉价、彻底的测试。
- **模拟可能会掩盖问题。** 模拟框架让你能够进行测试，但这些测试与框架的细节耦合在一起，并且仍然在一个别扭的宿主中运行逻辑。
- **边界代码仍然必须存在。** 总得有东西去读取时钟、查询数据库并发送消息。
- **集成仍然很重要。** 把逻辑拆分出来并不能证明连接是正确的；你仍然需要一些通过真实边界的测试。
- **过度拆分会损害可读性。** 把每一个两行的处理器都拆分成两个组件，会让简单的代码变得更难理解。

## 解决方案

把难以测试的组件拆分成两部分：

- **可测试的逻辑**：一个普通的函数或对象，它以参数的形式接收它所需要的一切（数据、当前时间、配置），并以值的形式返回决策（发送什么、渲染什么、提交什么）。它对框架一无所知。
- **谦卑对象**：必须位于那个别扭环境中的部分。它从环境中收集输入，调用逻辑，并执行返回的决策。它不包含任何值得测试的条件判断；理想情况下，它是没有分支的直线代码。

参与者有：

- **环境**：调用谦卑对象的框架、调度器、UI 工具包或基础设施。
- **谦卑对象**：环境与逻辑之间的一个薄适配器。
- **逻辑组件**：被提取出来的决策，直接用快速的[单元测试](https://en.wikipedia.org/wiki/Unit_testing)进行测试。
- **决策值**：逻辑返回、谦卑对象应用的普通数据，例如一个要发送的提醒列表，或一个要显示的视图模型。

有两种连接这两部分的方式。在第一种方式中，逻辑返回值，而谦卑对象根据它们采取行动，这让逻辑成为一个纯函数，并且完全不需要[测试替身](../测试替身/)。在第二种方式中，逻辑通过一个接口回调到谦卑对象（`view.showError(...)`），而测试用一个伪造的视图来替换它。Meszaros 描述了这两种方式；第一种通常更容易测试和推理。

它与类似条目的关系：

- [函数式核心-命令式外壳](../函数式核心-命令式外壳/)是一种架构风格，它在整个程序中把所有的副作用都推到一个外层的外壳中。谦卑对象则是一个局部的、出于测试动机的举措，你可以在任何一个单独的别扭边界上采取它，而被提取的逻辑不一定要是纯函数式的。
- [被动视图](../被动视图/)和[模型-视图-展示器](../模型-视图-展示器/)是应用于用户界面的谦卑对象：视图变得谦卑，展示器持有逻辑。
- 在[六边形架构](../六边形架构/)中，适配器在一个可测试的核心周围扮演谦卑的角色。

## 结构

```mermaid
flowchart LR
    Env["Environment<br/>(scheduler, UI, broker)"] --> H["Humble object<br/>gather, call, apply"]
    H -->|inputs as plain data| L["Logic<br/>pure decisions"]
    L -->|decisions as plain data| H
    H --> IO["Side effects<br/>(DB, SMS, DOM)"]
    T["Fast unit tests"] --> L
    IT["Few integration tests"] -.-> H
```

环境调用谦卑对象。谦卑对象读取它所需要的东西，把它们作为普通数据交给逻辑，再收到普通数据，然后应用它们。快速的单元测试直接针对逻辑，并覆盖每一条规则。少量较慢的集成测试演练谦卑对象，以检查连接。

## 示例

首先是被提取出来的逻辑。它接收预约、已经发送过的提醒集合、当前时间和一项策略，并返回要发送的提醒。它不接触时钟、数据库或网络。

```typescript
// reminders/plan.ts
export interface Appointment {
  id: string;
  patientFirstName: string;
  phone: string | null;
  startsAt: Date;
  timeZone: string; // IANA zone of the clinic, for example "America/Chicago"
  status: "booked" | "canceled";
}

export interface ReminderPolicy {
  leadTimesHours: readonly number[]; // for example [24, 2]
}

export interface Reminder {
  key: string; // appointmentId:leadHours, used for idempotency
  appointmentId: string;
  phone: string;
  message: string;
}

const HOUR_MS = 3_600_000;

export function planReminders(
  appointments: readonly Appointment[],
  alreadySent: ReadonlySet<string>,
  now: Date,
  policy: ReminderPolicy,
): Reminder[] {
  const reminders: Reminder[] = [];
  const leads = [...policy.leadTimesHours].sort((a, b) => a - b); // closest first

  for (const appt of appointments) {
    if (appt.status !== "booked" || !appt.phone) continue;
    const msUntilStart = appt.startsAt.getTime() - now.getTime();
    if (msUntilStart <= 0) continue;

    // Only the closest due reminder matters; a late booking should not get two texts at once.
    const due = leads.find((lead) => msUntilStart <= lead * HOUR_MS);
    if (due === undefined) continue;

    const key = `${appt.id}:${due}`;
    if (alreadySent.has(key)) continue;

    const time = new Intl.DateTimeFormat("en-US", {
      timeZone: appt.timeZone, weekday: "long", hour: "numeric", minute: "2-digit",
    }).format(appt.startsAt);
    reminders.push({
      key,
      appointmentId: appt.id,
      phone: appt.phone,
      message: `Hi ${appt.patientFirstName}, this is a reminder of your appointment on ${time}. Reply C to cancel.`,
    });
  }
  return reminders;
}
```

接下来是谦卑对象。它读取时钟和数据库，调用逻辑，然后发送。只有一个循环，没有任何业务决策。

```typescript
// reminders/job.ts
import { planReminders, type Appointment } from "./plan";

interface Db {
  query<Row>(sql: string, params?: unknown[]): Promise<{ rows: Row[] }>;
}
interface SmsClient {
  send(to: string, body: string): Promise<void>;
}

export async function runReminderJob(db: Db, sms: SmsClient, now: Date = new Date()): Promise<number> {
  const { rows: appointments } = await db.query<Appointment>(
    `select id, patient_first_name as "patientFirstName", phone, starts_at as "startsAt",
            time_zone as "timeZone", status
       from appointments where starts_at between $1 and $1::timestamptz + interval '25 hours'`,
    [now],
  );
  const { rows: sent } = await db.query<{ key: string }>(
    "select key from reminders_sent where sent_at > $1::timestamptz - interval '2 days'", [now],
  );

  const reminders = planReminders(appointments, new Set(sent.map((r) => r.key)), now, { leadTimesHours: [24, 2] });

  for (const reminder of reminders) {
    await sms.send(reminder.phone, reminder.message);
    await db.query("insert into reminders_sent (key, sent_at) values ($1, $2) on conflict do nothing", [reminder.key, now]);
  }
  return reminders.length;
}

// Wiring, at the process entry point:
// cron.schedule("*/5 * * * *", () => runReminderJob(pool, smsClient));
```

针对规则的测试快速、同步，并且不需要替身。时间只是一个参数。

```typescript
// reminders/plan.test.ts
import { describe, expect, it } from "vitest";
import { planReminders, type Appointment } from "./plan";

const policy = { leadTimesHours: [24, 2] } as const;
const now = new Date("2026-04-13T15:00:00Z");
const hoursFromNow = (h: number) => new Date(now.getTime() + h * 3_600_000);

const appointment = (overrides: Partial<Appointment> = {}): Appointment => ({
  id: "appt-1", patientFirstName: "Sam", phone: "+15555550100",
  startsAt: hoursFromNow(20), timeZone: "America/Chicago", status: "booked", ...overrides,
});

describe("planReminders", () => {
  it("sends the 24-hour reminder once the window opens", () => {
    const [reminder] = planReminders([appointment()], new Set(), now, policy);
    expect(reminder?.key).toBe("appt-1:24");
    expect(reminder?.message).toContain("Tuesday");
  });

  it("sends only the 2-hour reminder for a late booking", () => {
    const reminders = planReminders([appointment({ startsAt: hoursFromNow(1.5) })], new Set(), now, policy);
    expect(reminders.map((r) => r.key)).toEqual(["appt-1:2"]);
  });

  it("does not resend a reminder that was already sent", () => {
    expect(planReminders([appointment()], new Set(["appt-1:24"]), now, policy)).toEqual([]);
  });

  it("skips canceled appointments and patients without a phone", () => {
    const appts = [appointment({ status: "canceled" }), appointment({ id: "appt-2", phone: null })];
    expect(planReminders(appts, new Set(), now, policy)).toEqual([]);
  });

  it("sends nothing for appointments that have already started", () => {
    expect(planReminders([appointment({ startsAt: hoursFromNow(-0.5) })], new Set(), now, policy)).toEqual([]);
  });
});
```

问题陈述中那个关于晚预约的缺陷，现在是一个在一毫秒内运行完的一行测试。谦卑的 `runReminderJob` 得到一两个针对真实测试数据库和伪造短信客户端的集成测试，以检查 SQL 和连接是否正确。

## 何时使用

- 逻辑位于一个框架回调、UI 事件处理器、计划任务、无服务器处理器或消息消费者之内，而测试它需要启动那个环境。
- 测试依赖于真实的时间、线程或异步投递，并因此变得缓慢或不稳定。
- 你发现自己为了触及几行业务规则而去模拟一个框架的内部。
- 一个 UI 组件把渲染与值得彻底测试的计算或验证混在一起。
- 你正在为遗留代码添加测试，需要一种安全的、渐进的方式把规则从一个不可测试的宿主中拉出来。

## 何时不使用

- 组件没有真正的逻辑；它只是把一个框架连接到一个服务上。拆分它只会增加一个文件，而没有任何测试价值。
- 环境本身已经很容易测试，例如一个纯函数框架，或者一个拥有快速、可靠组件测试的 UI 库。
- 真正值得关注的风险是集成本身（SQL 的正确性、框架的配置）；提取逻辑并不能测试这些，所以应该投资于集成测试。
- 提取需要跨越边界传递如此多的环境状态，以至于逻辑组件变成了框架的一面镜子。
- 代码是一个短命的原型，在那里对测试的投资不会有回报。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 逻辑获得了快速、确定、彻底的测试 | 原来只有一个组件的地方现在有两个 |
| 测试只需要很少或不需要测试替身 | 谦卑的部分仍然需要一些集成测试 |
| 时间、随机性和 I/O 变成了显式的输入 | 跨越边界映射数据会增加代码 |
| 逻辑可以在其他宿主（CLI、API、任务）中复用 | 随着时间的推移，逻辑可能会泄漏回谦卑的一侧 |
| 让策略与机制之间的边界变得可见 | 过度使用会把简单的代码分割成不必要的层次 |

核心矛盾在于“谦卑”必须谦卑到什么程度。只有当边界代码简单到不对它进行单元测试是一种合理的风险时，这个模式才有效。每一个悄悄溜回外壳中的条件判断（“这里就跳过这一种情况吧”）都是逃离了测试的逻辑。一条实用的规则：如果谦卑对象中的某一行可能以一种集成测试在第一次运行时无法捕获的方式出错，那么它就属于逻辑组件。

## 实现要点

- **把时间作为数据传递。** 在谦卑对象中读取一次时钟，然后把 `now` 传进去。随机数、环境变量和配置也是如此。
- **返回决策，而不是效果。** 一个提醒列表、一个视图模型或一个命令对象，比对一个模拟对象的调用更容易进行断言。
- **让外壳保持为直线代码。** 遍历返回的决策的循环是没有问题的；基于业务规则的分支则不行。
- **让效果具有幂等性。** 谦卑对象可能会在应用决策的中途崩溃。像 `appt-1:24` 这样的键加上 `on conflict do nothing`，可以让重新运行保持安全。
- **对外壳进行少量但真实的测试。** 一两个针对真实基础设施的集成测试，可以捕获单元测试永远无法捕获的连接和查询错误。
- **把它用作一种遗留代码技术。** Michael Feathers 的[接缝](../接缝/)和萌芽（sprout）技术与谦卑对象天然地搭配：先提取逻辑，然后在它周围增加测试。
- **在边缘注入依赖。** 谦卑对象通过参数或[依赖注入](../依赖注入/)接收它的数据库和客户端，这也让它的集成测试更容易设置。
- **对于 UI，选择一种展示模式。** [被动视图](../被动视图/)、[展示模型](../展示模型/)和[模型-视图-展示器](../模型-视图-展示器/)是让一个视图变得谦卑的成熟方式。

## 已知应用

- 桌面和移动平台上的模型-视图-展示器和模型-视图-视图模型框架让视图保持谦卑，使展示器和视图模型可以进行单元测试。
- Robert C. Martin 的 *Clean Architecture* 把展示器和视图描述为在架构边界上对谦卑对象模式的一种应用。
- 针对诸如 AWS Lambda 之类平台的无服务器指南通常建议让处理器保持精简，并把逻辑移到可以单独测试的模块中，这就是应用于函数处理器的这个模式。
- Gary Bernhardt 的“Boundaries”演讲普及了与之密切相关的函数式核心和命令式外壳风格，它建立在同样的分离之上。

## 相关模式

- [函数式核心-命令式外壳](../函数式核心-命令式外壳/)：以一个纯的核心，把同样的拆分作为一种覆盖整个架构的风格来应用。
- [被动视图](../被动视图/)：一个完全由展示器驱动的谦卑视图。
- [模型-视图-展示器](../模型-视图-展示器/)：把 UI 逻辑从谦卑视图中移出去的展示模式。
- [展示模型](../展示模型/)：视图状态和逻辑位于一个可测试的模型中，并有一个绑定到它的薄视图。
- [六边形架构](../六边形架构/)：适配器是围绕一个可测试的应用程序核心的谦卑对象。
- [测试替身](../测试替身/)：当逻辑回调到谦卑的一侧时需要它；当逻辑返回值时则可以避免。
- [接缝](../接缝/)：遗留代码中的一个概念，指可以为测试改变行为的地方，常常由这种拆分所创造。
- [依赖注入](../依赖注入/)：向谦卑对象提供基础设施，而无需将其硬编码。

## 参考文献与延伸阅读

- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年。Humble Object 及其变体。<http://xunitpatterns.com/Humble%20Object.html>
- Michael Feathers，“The Humble Dialog Box”，Object Mentor，2002 年。
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。“Presenters and Humble Objects”一章。
- Martin Fowler，“Passive View”，martinfowler.com，2006 年。<https://martinfowler.com/eaaDev/PassiveScreen.html>
- Gary Bernhardt，“Boundaries”，SCNA 演讲，2012 年。<https://www.destroyallsoftware.com/talks/boundaries>
- Vladimir Khorikov，*Unit Testing: Principles, Practices, and Patterns*，Manning，2020 年。讨论了把领域逻辑与控制器分离开来的谦卑对象方法。<https://www.manning.com/books/unit-testing>
- Wikipedia，“Separation of concerns”。<https://en.wikipedia.org/wiki/Separation_of_concerns>
