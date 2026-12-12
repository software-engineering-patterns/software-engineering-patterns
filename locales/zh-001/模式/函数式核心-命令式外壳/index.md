---
title: 函数式核心，命令式外壳
slug: 函数式核心-命令式外壳
category: functional
kind: pattern
summary: 把决策放在作用于普通值的纯函数中，并把所有的 I/O 推入一个薄薄的外层，由它收集输入、调用核心并执行核心的结果。
aliases:
  - 不纯-纯-不纯三明治
  - 纯核心
  - 有效果的外壳
  - Impureim Sandwich
  - Pure Core
  - Effectful Shell
tags:
  - architecture
  - purity
  - testability
  - side-effects
related:
  - 纯函数
  - 谦卑对象
  - 六边形架构
  - 自由单子
  - 无标签终态
  - 不可变对象
  - 命令查询分离
  - 归约器
---
# 函数式核心，命令式外壳

## 概要

把一个功能拆分为两层。函数式核心是一组[纯函数](https://en.wikipedia.org/wiki/Pure_function)，它们接受普通的数据，做出每一个决策，并返回描述应当发生什么的普通数据。命令式外壳是一个薄薄的层，它读取时钟、数据库和网络，调用核心，然后执行核心所返回的动作。几乎所有的逻辑和几乎所有的测试都存在于核心之中；外壳只有很少的分支，并由少数几个集成测试覆盖。

## 别名

不纯-纯-不纯三明治（impureim sandwich，Mark Seemann 对这种形态的称呼：不纯的读取、纯粹的决策、不纯的写入）。纯核心（pure core）、有效果的外壳（effectful shell）。

## 意图

通过让系统中包含有趣决策的部分没有[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))，让它变得易于测试和推理，并把效果限制在一个它自己几乎没有任何逻辑的小外层之中。

## 问题

一个订阅服务每天晚上为客户的套餐续订。最初编写的续订作业遍历今天到期的订阅，并对每一个订阅从数据库中读取客户的支付方式，检查卡是否已过期，调用 `Date.now()` 计算宽限期，通过支付网关对卡进行扣款，更新订阅行，并发送一封电子邮件。规则不断增长：年度套餐有 7 天的宽限期，月度套餐有 3 天，一次失败的扣款会在第 1 天和第 3 天重试，而第三次失败会取消套餐。

测试“一个其卡已经失败两次、现在处于宽限期第 3 天的月度套餐会被取消”，需要一个预先填充了正确行的数据库、一个被配置为失败的桩支付网关、一个伪造的时钟以及一个邮件间谍，并且全部都要以正确的顺序设置好。每一个测试都是为了一行断言而写的五十行设置代码。测试很慢，所以开发人员很少运行它们，而且只要 SQL 发生变化它们就会失败，尽管业务规则并没有变。

规则和管道工作纠缠在了一起。你无法在不测试另一个的情况下测试一个。

## 背景与制约因素

- **业务规则经常变化，值得拥有许多快速的测试。** 宽限期和重试调度正是缺陷所在的地方。
- **I/O 很慢、不稳定，并且难以伪造。** 数据库、网关和时钟会让测试变得缓慢并且不确定。
- **模拟对象会把测试耦合到实现上。** 验证“先调用了一次 `charge`，然后调用了 `update`”会在你重新排列无害的调用时失败。
- **有些决策需要只有在中途才能得到的数据。** 一次扣款的结果决定了下一个步骤，这会与一个严格的读取、决策、写入序列相冲突。
- **开发人员喜欢从上到下地编写代码。** 交错地进行读取、决策和写入是自然的第一稿。
- **在一门不强制纯粹性的语言中，纯粹性**依赖于纪律：TypeScript 会允许一个“核心”函数调用 `fetch`。

## 解决方案

把每一个操作重新组织为三个步骤：

1. **收集**（外壳）：读取决策所需要的一切：数据库中的行、当前时间、配置。把它转换为普通的、不可变的值。
2. **决策**（核心）：用这些值调用纯函数。它们返回一个描述结果的结果，通常是一个由命令组成的列表，例如“对这张卡进行扣款”、“把这个订阅标记为逾期”、“发送这封电子邮件”。
3. **执行**（外壳）：按顺序针对真实世界执行所描述的命令。

当一个决策依赖于一个动作的结果时（先扣款，然后根据是否成功来决策），就重复这个三明治：外壳执行扣款，然后把结果传回另一个纯函数。核心从不调用外壳。依赖指向内部，就像在[六边形架构](../六边形架构/)中那样，但核心甚至不调用端口：它返回值。

参与者有：

- **核心函数**：纯粹的、确定性的、同步的。输入和输出都是普通的数据，理想情况下是[不可变对象](../不可变对象/)。
- **决策值**：核心所返回的数据，通常是一个由命令或事件组成的[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)。
- **外壳**：与外部世界对话的代码。它有尽可能少的条件判断，理想情况下除了根据决策值进行分派之外一个也没有。
- **组合根**：外壳被连接到真实基础设施的地方，例如一个 HTTP 处理器、一个调度作业或者一个命令行入口点。

为这个模式命名的 Gary Bernhardt 简单地划出了这条界线：核心有许多路径而没有依赖，所以你大量地对它进行单元测试；外壳有许多依赖而很少路径，所以你轻量地对它进行集成测试。

## 结构

```mermaid
flowchart LR
    subgraph Shell[Imperative shell]
        R[Read: DB, clock, config]
        A[Act: charge, update, email]
    end
    subgraph Core[Functional core]
        D[planRenewal: pure function]
    end
    R -->|plain values| D
    D -->|list of actions| A
    A -->|charge outcome| D2[applyChargeResult: pure function]
    D2 -->|more actions| A
```

在每一个三明治中，数据都沿着一个方向流动。外壳进行读取，把值交给核心，并执行返回回来的东西。第二个更小的三明治处理扣款的结果。`Core` 方框中没有任何东西从 `Shell` 方框中导入任何东西。

## 示例

核心持有续订规则。它接受一个订阅的快照和当前时间，并返回一个决策。

```typescript
// ---- Functional core: no imports from infrastructure, no Date.now(), no await.

type Plan = "monthly" | "annual";

interface Subscription {
  readonly id: string;
  readonly customerEmail: string;
  readonly plan: Plan;
  readonly priceCents: number;
  readonly renewsAt: Date;
  readonly failedAttempts: number;
  readonly cardExpiresAt: Date;
}

type Action =
  | { readonly type: "charge"; readonly subscriptionId: string; readonly amountCents: number }
  | { readonly type: "markPastDue"; readonly subscriptionId: string; readonly failedAttempts: number }
  | { readonly type: "cancel"; readonly subscriptionId: string; readonly reason: string }
  | { readonly type: "renew"; readonly subscriptionId: string; readonly nextRenewal: Date }
  | { readonly type: "email"; readonly to: string; readonly template: "card-expired" | "payment-failed" | "canceled" | "renewed" };

const DAY_MS = 86_400_000;
const GRACE_DAYS: Record<Plan, number> = { monthly: 3, annual: 7 };
const MAX_ATTEMPTS = 3;

export function planRenewal(sub: Subscription, now: Date): Action[] {
  if (now < sub.renewsAt) return [];

  const daysOverdue = Math.floor((now.getTime() - sub.renewsAt.getTime()) / DAY_MS);
  if (daysOverdue > GRACE_DAYS[sub.plan] || sub.failedAttempts >= MAX_ATTEMPTS) {
    return [
      { type: "cancel", subscriptionId: sub.id, reason: "payment not received within grace period" },
      { type: "email", to: sub.customerEmail, template: "canceled" },
    ];
  }
  if (sub.cardExpiresAt <= now) {
    return [{ type: "email", to: sub.customerEmail, template: "card-expired" }];
  }
  return [{ type: "charge", subscriptionId: sub.id, amountCents: sub.priceCents }];
}

export function applyChargeResult(sub: Subscription, succeeded: boolean): Action[] {
  if (succeeded) {
    const months = sub.plan === "annual" ? 12 : 1;
    const next = new Date(sub.renewsAt);
    next.setUTCMonth(next.getUTCMonth() + months);
    return [
      { type: "renew", subscriptionId: sub.id, nextRenewal: next },
      { type: "email", to: sub.customerEmail, template: "renewed" },
    ];
  }
  return [
    { type: "markPastDue", subscriptionId: sub.id, failedAttempts: sub.failedAttempts + 1 },
    { type: "email", to: sub.customerEmail, template: "payment-failed" },
  ];
}
```

外壳被有意地设计得很无聊。它进行读取，调用核心，并分派动作。

```typescript
// ---- Imperative shell: all I/O lives here.

interface SubscriptionStore {
  dueOnOrBefore(date: Date): Promise<Subscription[]>;
  renew(id: string, nextRenewal: Date): Promise<void>;
  markPastDue(id: string, failedAttempts: number): Promise<void>;
  cancel(id: string, reason: string): Promise<void>;
}
interface PaymentGateway { charge(subscriptionId: string, amountCents: number): Promise<{ ok: boolean }> }
interface Mailer { send(to: string, template: string): Promise<void> }

export async function runNightlyRenewals(
  store: SubscriptionStore,
  payments: PaymentGateway,
  mailer: Mailer,
  clock: () => Date = () => new Date(),
): Promise<void> {
  const now = clock();
  for (const sub of await store.dueOnOrBefore(now)) {
    for (const action of planRenewal(sub, now)) {
      if (action.type === "charge") {
        const { ok } = await payments.charge(action.subscriptionId, action.amountCents);
        for (const followUp of applyChargeResult(sub, ok)) await perform(followUp);
      } else {
        await perform(action);
      }
    }
  }

  async function perform(action: Action): Promise<void> {
    switch (action.type) {
      case "renew": return store.renew(action.subscriptionId, action.nextRenewal);
      case "markPastDue": return store.markPastDue(action.subscriptionId, action.failedAttempts);
      case "cancel": return store.cancel(action.subscriptionId, action.reason);
      case "email": return mailer.send(action.to, action.template);
      case "charge": throw new Error("charge must be handled by the caller");
    }
  }
}
```

针对规则的测试根本不需要任何伪造。每一个测试都是一行输入和一行期望的输出：

```typescript
import { strict as assert } from "node:assert";

const base: Subscription = {
  id: "sub_42",
  customerEmail: "ana@example.com",
  plan: "monthly",
  priceCents: 1_500,
  renewsAt: new Date("2026-03-01T00:00:00Z"),
  failedAttempts: 2,
  cardExpiresAt: new Date("2028-01-01T00:00:00Z"),
};

// Monthly plan, two failures, day 4: past the 3-day grace period, so cancel.
assert.deepEqual(
  planRenewal(base, new Date("2026-03-05T09:00:00Z")).map((a) => a.type),
  ["cancel", "email"],
);

// Same plan on day 2: try the charge again.
assert.deepEqual(planRenewal(base, new Date("2026-03-03T09:00:00Z"))[0], {
  type: "charge",
  subscriptionId: "sub_42",
  amountCents: 1_500,
});
```

外壳得到一两个针对一个真实数据库和一个沙箱支付网关的集成测试，检查的是动作被执行了，而不是选择了哪些动作。

## 何时使用

- 一个功能有着与 I/O 混合在一起的、不那么简单的业务规则（定价、调度、资格、工作流转换）。
- 你的测试很慢或者大量使用模拟对象，因为在没有基础设施的情况下无法检验规则。
- 你想要可以重放的确定性行为：把同样的输入喂给核心并得到同样的决策，这对于调试生产事故很有用。
- 工作天然地契合读取、决策、写入：请求处理器、批处理作业、消息消费者、游戏循环以及 UI 更新函数（Elm 架构就是应用于用户界面的这个模式）。
- 你想要在一个面向对象的代码库中朝着函数式编程迈出温和的一步，而无需新的库或类型级别的机制。

## 何时不使用

- 代码几乎全是 I/O，决策微不足道，例如一个代理或一个数据复制作业。一个只有一个 `if` 的核心不值得进行拆分。
- 决策需要太大而无法预先加载、必须被流式处理或惰性获取的数据，例如扫描十亿行。在这里，一个流式的设计，或者一个诸如[自由单子](../自由单子/)或[无标签终态](../无标签终态/)之类的效果抽象更合适。
- 决策依赖于许多轮与逻辑交错在一起的 I/O，例如一个协商协议。你最终会得到太多小小的三明治，以至于拆分不再有帮助。
- 硬实时的或非常热的路径，在那里构建中间的动作列表代价太高。
- 规则由数据库拥有（存储过程、约束），而应用程序代码被有意地保持得很薄。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 规则用普通的值进行测试：快速、确定性、没有模拟 | 需要预先收集输入，这可能会过度获取 |
| 核心代码易于阅读和局部地推理 | 多步骤的工作流需要好几个三明治，这可能会让人感觉支离破碎 |
| 决策是数据，所以它们可以被记录、审计或预览 | 动作类型增加了一套需要维护的小词汇 |
| 不需要任何框架或库 | TypeScript 不会强制执行纯粹性；必须依靠纪律和 lint |
| 鼓励小的、可组合的函数和不可变的数据 | 习惯了“边走边做”式代码的开发人员需要改变习惯 |

核心矛盾在于预先收集与按需获取之间。一个纯粹的核心只能用被交给它的数据进行决策，所以外壳必须预料到核心需要什么。当那个集合很小并且可以预测时，这适用于大多数业务操作，这个模式几乎是免费的，并在可测试性上带来丰厚的回报。当所需的数据在深层的链条中依赖于更早的决策时，要么接受好几个三明治，要么求助于一个让纯粹的代码可以请求数据的效果抽象，代价是更多的机制。

## 实现要点

- **把时间传进来。** `Date.now()` 和随机数生成器都是输入。在外壳中读取它们，并把它们作为参数传递。
- **返回决策，而不是回调。** 返回一个由带标签的动作组成的列表，可以让核心保持可检查。返回执行 I/O 的闭包会让外壳偷偷溜回来。
- **让外壳远离业务条件判断。** 如果你在外壳中发现了 `if (sub.plan === "annual")`，就把它移到核心中。这与[谦卑对象](../谦卑对象/)是同样的纪律。
- **强制执行边界。** 把核心放在它自己的模块或包中，并用一条 lint 规则禁止导入基础设施模块。
- **遵守查询和命令的角色。** 核心函数是[命令查询分离](../命令查询分离/)意义上的查询：它们回答问题。外壳发出命令。
- **与基于属性的测试配对。** 纯函数是理想的目标：“一次成功的扣款总是会让续订日期向前推进”可以在数千个生成的订阅上进行检查。
- **为长期存在的状态使用一个归约器的形态。** 对于 UI 或事件溯源的系统，核心通常是 `(state, event) => [state, actions]`，一个还会返回命令的[归约器](../归约器/)。

## 已知应用

- Gary Bernhardt 的 Destroy All Software 录屏以及他的“Boundaries”演讲（2012 年）引入了这个名字，并用一个 Twitter 客户端进行了演示。
- Elm 架构把每一个 Elm 应用程序组织为一个返回一个新模型和命令的纯 `update` 函数，而运行时就是外壳。
- Redux 的归约器是作用于状态和动作的纯函数，而诸如 thunk 和 saga 之类的中间件是有效果的外壳。
- Mark Seemann 关于“不纯-纯-不纯三明治”的文章把同样的结构应用于 ASP.NET 请求处理器。

## 相关模式

- [纯函数](../纯函数/)：核心的基本构件。
- [谦卑对象](../谦卑对象/)：有着同样直觉的测试模式；让难以测试的部分薄到几乎不需要测试。
- [六边形架构](../六边形架构/)：同样把领域与基础设施隔离开来，但通过领域调用的端口；在这里核心什么也不调用。
- [自由单子](../自由单子/)和[无标签终态](../无标签终态/)：更重量级的技术，当一个三明治不够用时，它们让纯粹的代码可以在计算中途请求效果。
- [不可变对象](../不可变对象/)：跨越边界的值的自然形态。
- [命令查询分离](../命令查询分离/)：核心回答查询；外壳发出命令。
- [归约器](../归约器/)：在事件驱动和 UI 系统中核心的一种常见形态。

## 参考文献与延伸阅读

- Gary Bernhardt，“Functional Core, Imperative Shell”，Destroy All Software 录屏，2012 年。<https://www.destroyallsoftware.com/screencasts/catalog/functional-core-imperative-shell>
- Gary Bernhardt，“Boundaries”，SCNA 演讲，2012 年。<https://www.destroyallsoftware.com/talks/boundaries>
- Mark Seemann，“Impureim sandwich”，ploeh 博客，2020 年。<https://blog.ploeh.dk/2020/03/02/impureim-sandwich/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。把工作流展示为把 I/O 推到边缘的纯管道。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Alistair Cockburn，“Hexagonal Architecture”，2005 年。<https://alistair.cockburn.us/hexagonal-architecture>
- Gerard Meszaros，*xUnit Test Patterns: Refactoring Test Code*，Addison-Wesley，2007 年，“Humble Object”。<http://xunitpatterns.com/Humble%20Object.html>
- Elm 指南，“The Elm Architecture”。<https://guide.elm-lang.org/architecture/>
- Wikipedia，“Pure function”。<https://en.wikipedia.org/wiki/Pure_function>
