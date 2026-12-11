---
title: 责任链模式
slug: 责任链模式
category: object-oriented-design
kind: pattern
summary: 让请求沿着一条处理者对象链传递，直到其中某一个对它做出决定，使发送者永远不必知道哪个处理者会采取行动。
aliases:
  - 命令链
  - 中间件链
  - Chain of Command
  - Middleware chain
tags:
  - gof
  - behavioral
  - decoupling
  - middleware
related:
  - 装饰器模式
  - 组合模式
  - 命令模式
  - 拦截器模式
  - 管道与过滤器
  - 路由单
  - 基于内容的路由器
  - 策略模式
---
# 责任链模式

## 概要

责任链模式把一系列共享同一个接口的处理者对象排成一列。请求从链的头部进入，每个处理者要么处理它，要么把它交给下一个。发送者只与第一个处理者交谈，所以你可以增加、移除和重新排列决定请求的规则，而不必触碰发送请求的代码。

## 别名

命令链（Chain of Command）是一个较早的非正式名称。在 Web 框架中，同样的思想被称为中间件、中间件链或过滤器链，不过这些变体通常让每个处理者都完成一部分工作，而不是在第一个认领请求的处理者处停下。

## 意图

使多个对象都有机会处理请求，从而避免请求的发送者和接收者之间的耦合关系。将这些对象连成一条链，并沿着这条链传递该请求，直到有一个对象处理它为止。这与《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书中的措辞很接近，它抓住了两个要点：发送者不挑选接收者，而接收者按照一个表达优先级的顺序排列。

## 问题

设想一家网店的退款服务。顾客要求退款，必须有人或某个程序来做决定。第一个版本只有一条规则：25 美元以下的退款自动批准，其他的一律交给客服人员。后来业务发展壮大了。

- 以“改变主意”为理由的退款，在 30 天退货期之后会被拒绝，但商品损坏的随时都可以退款。
- 被风控团队标记的顾客，无论金额多少，都必须挂起并交给财务队列。
- 客服人员可以自行批准最多 150 美元的退款。超过这个金额，需要经理签字。
- 在节假日期间，退货期延长到 60 天。

由此长出来的代码是一个带有十几层嵌套条件的函数：

```typescript
async function decideRefund(req: RefundRequest): Promise<Decision> {
  if (req.reason === "changed-mind" && req.daysSinceDelivery > returnWindowDays()) {
    return { outcome: "rejected", by: "policy", note: "outside return window" };
  }
  const risk = await riskService.score(req.customerId);
  if (risk > 0.8) return { outcome: "escalated", queue: "finance", note: "risk hold" };
  if (req.amountCents <= 2_500 && req.reason !== "not-received") return { outcome: "approved", by: "auto" };
  if (req.amountCents <= 15_000) return { outcome: "approved", by: "support-agent" };
  // ...and the manager rules, the seasonal rules, the marketplace-seller rules
  return { outcome: "escalated", queue: "manager", note: "over agent limit" };
}
```

每条规则都很简单，但这个函数并不简单。检查的顺序是业务策略（风控检查必须在自动批准之前进行），却被埋在控制流里。平台团队希望让卖家配置他们自己的第一步。测试客服的额度上限需要为风控服务打桩。产品经理问：“一位被标记的顾客在十二月申请一笔 200 美元的商品损坏退款，会发生什么？”不读完整个函数，没人能回答。

## 背景与制约因素

- **有好几个对象可能处理一个请求，而应该由哪一个处理是在运行时决定的。** 金额、理由、顾客和季节都有影响。
- **顺序表达的是策略。** 有些规则必须在其他规则之前运行，而业务会改变这个顺序。
- **发送者不应知道接收者。** 退款接口不应关心某条规则是在进程内运行、调用了风控服务，还是下个季度就要被替换。
- **规则各自独立地来来去去。** 季节性规则应当在十二月加入、在一月移除，而不必编辑其他规则。
- **有些请求可能根本不会被处理。** 对于“没有人认领”，你需要一个明确的答复。
- **间接隐藏了路径。** 当一个决定分散在多个对象中时，弄清是谁做出了决定本身就成了一项调试工作。

## 解决方案

把每条规则放进它自己的处理者对象中，这些对象位于一个公共接口之后，接口只有一个方法，例如 `handle(request)`。每个处理者持有对其后继者的引用。当请求到达时，处理者检查自己是否负责。如果是，它就返回一个结果。如果不是，它就把请求转发给后继者。客户端在启动时或根据配置构建一次这条链，然后把每个请求都发送给链头。

参与者包括：

- **处理者（Handler）**：处理请求的接口，外加（可选的）指向后继者的链接。
- **具体处理者（Concrete handlers）**：一条条独立的规则。每个处理者处理它所负责的请求，并转发其余的请求。
- **客户端（Client）**：组装这条链，并把请求提交给它的第一个处理者。

这条链是一个由决策者组成的[链表](https://en.wikipedia.org/wiki/Linked_list)，而这个模式用许多小条件取代了一个大条件，每个小条件只了解自己的事务。发送者与接收者之间的[耦合](https://en.wikipedia.org/wiki/Coupling_(computer_programming))降低到只剩一个指向链头的引用。

实践中有两种常见形态。在**经典**形态中，第一个认领请求的处理者结束这次传递，正如退款示例那样。在**流水线**形态中（被 HTTP [中间件](https://en.wikipedia.org/wiki/Middleware)所采用），每个处理者都可以完成一部分工作，然后调用下一个，而任何处理者都可以提前停止（例如，一项拒绝请求的身份验证检查）。两者是同一个模式；区别在于转发是例外还是常规。

## 结构

```mermaid
classDiagram
    class Client
    class RefundHandler {
        <<interface>>
        +setNext(handler) RefundHandler
        +handle(request) Promise~Decision~
    }
    class BaseRefundHandler {
        <<abstract>>
        -next: RefundHandler
        #passOn(request) Promise~Decision~
    }
    class ReturnWindowPolicy
    class FraudScreen
    class AutoApprove
    class AgentApproval
    class ManagerEscalation
    Client --> RefundHandler : sends to head
    RefundHandler <|.. BaseRefundHandler
    BaseRefundHandler <|-- ReturnWindowPolicy
    BaseRefundHandler <|-- FraudScreen
    BaseRefundHandler <|-- AutoApprove
    BaseRefundHandler <|-- AgentApproval
    BaseRefundHandler <|-- ManagerEscalation
    BaseRefundHandler o--> RefundHandler : next
```

客户端只持有对第一个处理者的引用。每个具体处理者都扩展了一个小小的基类，这个基类保存后继者，并提供一个 `passOn` 辅助方法。请求从 `ReturnWindowPolicy` 传到 `FraudScreen`，再传到 `AutoApprove`，依此类推，直到其中某一个返回一个决定。`ManagerEscalation` 位于末尾作为兜底，所以每个请求都会得到答复。

## 示例

先是领域类型。一个可辨识联合让每一种可能的结果都变得明确：

```typescript
type RefundReason = "damaged" | "late" | "changed-mind" | "not-received";

interface RefundRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: RefundReason;
  daysSinceDelivery: number;
}

type Decision =
  | { outcome: "approved"; by: string }
  | { outcome: "rejected"; by: string; note: string }
  | { outcome: "escalated"; queue: "manager" | "finance"; note: string };

interface RefundHandler {
  setNext(next: RefundHandler): RefundHandler;
  handle(request: RefundRequest): Promise<Decision>;
}

abstract class BaseRefundHandler implements RefundHandler {
  private next?: RefundHandler;

  setNext(next: RefundHandler): RefundHandler {
    this.next = next;
    return next; // returning the successor allows a.setNext(b).setNext(c)
  }

  protected passOn(request: RefundRequest): Promise<Decision> {
    if (this.next) return this.next.handle(request);
    return Promise.resolve({ outcome: "escalated", queue: "manager", note: "no rule matched" });
  }

  abstract handle(request: RefundRequest): Promise<Decision>;
}
```

每条规则都是一个小类，只了解它自己的条件：

```typescript
class ReturnWindowPolicy extends BaseRefundHandler {
  constructor(private readonly windowDays: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.reason === "changed-mind" && req.daysSinceDelivery > this.windowDays) {
      return { outcome: "rejected", by: "policy", note: `outside ${this.windowDays}-day return window` };
    }
    return this.passOn(req);
  }
}

interface RiskService { score(customerId: string): Promise<number> }

class FraudScreen extends BaseRefundHandler {
  constructor(private readonly risk: RiskService, private readonly threshold: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    const score = await this.risk.score(req.customerId);
    if (score >= this.threshold) {
      return { outcome: "escalated", queue: "finance", note: `risk score ${score.toFixed(2)}` };
    }
    return this.passOn(req);
  }
}

class AutoApprove extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    // "Not received" needs a carrier check, so it never auto-approves.
    if (req.amountCents <= this.limitCents && req.reason !== "not-received") {
      return { outcome: "approved", by: "auto" };
    }
    return this.passOn(req);
  }
}

class AgentApproval extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.amountCents <= this.limitCents) return { outcome: "approved", by: "support-agent" };
    return this.passOn(req);
  }
}

class ManagerEscalation extends BaseRefundHandler {
  async handle(req: RefundRequest): Promise<Decision> {
    return { outcome: "escalated", queue: "manager", note: `${req.amountCents / 100} USD needs sign-off` };
  }
}
```

客户端只组装一次这条链。这段代码中的顺序就是策略，它从上往下读：

```typescript
const risk: RiskService = {
  score: async (customerId) => (customerId.startsWith("watch-") ? 0.93 : 0.12),
};

function buildRefundChain(season: "regular" | "holiday"): RefundHandler {
  const head = new ReturnWindowPolicy(season === "holiday" ? 60 : 30);
  head
    .setNext(new FraudScreen(risk, 0.8))
    .setNext(new AutoApprove(2_500))
    .setNext(new AgentApproval(15_000))
    .setNext(new ManagerEscalation());
  return head;
}

const refunds = buildRefundChain("regular");

console.log(await refunds.handle({
  id: "rf-1001", orderId: "ord-77", customerId: "c-42",
  amountCents: 1_899, reason: "damaged", daysSinceDelivery: 3,
})); // { outcome: "approved", by: "auto" }

console.log(await refunds.handle({
  id: "rf-1002", orderId: "ord-78", customerId: "watch-9",
  amountCents: 9_000, reason: "late", daysSinceDelivery: 1,
})); // { outcome: "escalated", queue: "finance", note: "risk score 0.93" }
```

切换到节假日策略就是换一条不同的链，而不是换一组不同的 `if` 语句。产品经理问题的答案现在集中在一个地方：沿着这个列表走一遍。

在 TypeScript 中，你往往根本不需要类。一个接收请求和一个 `next` 回调的函数，就是同一模式的流水线形态，Express、Koa 以及类似的框架正是这样工作的：

```typescript
type Next<Req, Res> = (req: Req) => Promise<Res>;
type Middleware<Req, Res> = (req: Req, next: Next<Req, Res>) => Promise<Res>;

function compose<Req, Res>(handlers: Middleware<Req, Res>[], last: Next<Req, Res>): Next<Req, Res> {
  return handlers.reduceRight<Next<Req, Res>>((next, handler) => (req) => handler(req, next), last);
}

const timing: Middleware<RefundRequest, Decision> = async (req, next) => {
  const started = performance.now();
  const decision = await next(req);
  console.log(`refund ${req.id}: ${decision.outcome} in ${(performance.now() - started).toFixed(1)} ms`);
  return decision;
};

const autoApprove = (limitCents: number): Middleware<RefundRequest, Decision> =>
  async (req, next) => (req.amountCents <= limitCents ? { outcome: "approved", by: "auto" } : next(req));

const decide = compose<RefundRequest, Decision>(
  [timing, autoApprove(2_500)],
  async (req) => ({ outcome: "escalated", queue: "manager", note: `review ${req.id}` }),
);
```

`timing` 总是转发并包装结果，而 `autoApprove` 在能够做出决定时停止传递。两者都符合同一个签名，这正是中间件如此容易混合和重排的原因。

## 何时使用

- 有不止一个对象可能处理一个请求，而正确的那一个取决于请求的内容或运行时条件。
- 规则被尝试的顺序本身就是会变化的策略，例如审批额度、折扣优先级或客服工单分诊。
- 你希望增加或移除规则（季节性的、按租户的、按功能开关的），而不必编辑发送者或其他规则。
- 你在构建一条请求流水线，其中横切的步骤（身份验证、日志、限流检查、压缩）包裹着一个核心处理者，就像 HTTP 中间件那样。
- 事件应当从一个具体对象向更一般的对象冒泡，直到有对象处理它为止，就像一次 UI 点击从按钮传到它的面板，再传到它的窗口。

## 何时不使用

- 一个字段恰好选定一个处理者。一张查找表或一个[基于内容的路由器](../基于内容的路由器/)可以直接挑出接收者，而不必依次询问每个候选者。
- 每个请求都必须按固定顺序经过每一个步骤，而且没有任何步骤可以提前停止。那是[管道与过滤器](../管道与过滤器/)，把它建模成一条链只会增加转发的样板代码，没有任何好处。
- 步骤的顺序因消息而异，并且应当随消息一起传递。[路由单](../路由单/)把行程附在消息上，而不是把它固定在装配中。
- 只有两三条稳定的规则。一段简短的 `if`/`else` 更清晰、更容易调试，并能在一屏之内展示整个策略。
- 你需要一个有保证的答复，承受不起“从链尾掉出去”。如果你无法设计一个终止处理者或默认值，这个模式的主要风险就成了你的主要风险。
- 延迟很重要，而这条链很长。遍历二十个处理者（其中一些还要调用远程服务）的开销会累积起来；应当预先计算或建立索引。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 发送者只知道链头，不知道接收者 | 除非添加终止处理者，否则无法保证请求会被处理 |
| 每条规则都住在自己的小而可测试的单元中 | 决策路径分散在多个对象中，在调试器里很难看清 |
| 只需修改装配，就能增加、移除或重排规则 | 顺序缺陷很隐蔽：放在前面的宽泛规则会悄无声息地遮蔽后面的规则 |
| 链可以根据配置按租户或按季节构建 | 长链会增加延迟和栈深度 |
| 流水线变体可以干净地组合横切关注点 | 修改请求的处理者会让链以难以推理的方式依赖于顺序 |

核心矛盾在于编排的灵活性与结果的可见性之间。单个函数一次就能展示每条规则及其顺序；链让每条规则能够独立演进，却让“这是谁决定的？”变成一个需要借助日志或追踪才能回答的问题。当规则变化的频率高于人们需要通读整个策略的频率，并且你把链的组装代码变成策略顺序所在的、易读的地方时，这个模式就会带来回报。

## 实现要点

- **始终要有一个终止处理者。** 末尾的兜底处理者（升级、拒绝，或返回一个“未处理”的结果）可以防止请求凭空消失。如果你更喜欢哨兵对象，就用一个[空对象模式](../空对象模式/)作为默认的后继者。
- **记录是谁做出的决定。** 在结果中包含处理者的名字，就像上面的 `by` 和 `queue` 字段那样，或者为每个处理者输出一行日志或一个追踪跨度。没有这一点，调试一条链就只能靠猜。
- **把组装集中在一个地方。** 在一个工厂函数中或根据配置构建链。一条由许多模块分别设置链接的链是无法阅读的。
- **决定处理者是否可以修改请求。** 只读的请求让处理者彼此独立。如果后面的处理者需要前面的处理者计算出的数据，就显式地附加它（例如，一个带有类型化字段的上下文对象），而不是修改共享状态。
- **注意环。** 用 `setNext` 构建链，使得把一个处理者链接到它自己或更早的处理者成为可能，这会导致无限循环。像 `compose` 那样从数组构建可以避免这一点。
- **把父节点用作后继者。** 在树形结构中，GoF 一书建议由组件的父节点充当它的后继者，UI 事件冒泡和帮助系统就是这样工作的。这让这个模式与[组合模式](../组合模式/)结合在一起。
- **既单独测试每个处理者，也整体测试整条链。** 可以用一个记录自己是否被调用的伪后继者来测试单个处理者。针对组装好的链保留几个表驱动的测试，以锁定顺序。
- **把它与装饰器区分开来。** [装饰器模式](../装饰器模式/)总是会委托，并在调用周围增加行为；链中的处理者可以决定不委托。中间件介于两者之间，这就是为什么人们常常用这两个名字来描述它。

## 已知应用

- Node.js 的 Web 框架 Express 和 Koa，把请求处理组织成一条中间件函数链，每个函数都会收到一个 `next` 回调。
- ASP.NET Core 用中间件组件构建它的请求管道，每个组件都可以把请求传下去，或者让它短路返回。
- Jakarta（前身为 Java）Servlet API 定义了 `Filter` 和 `FilterChain`，每个过滤器调用 `chain.doFilter` 来继续。
- [DOM 事件](https://en.wikipedia.org/wiki/DOM_events)从目标元素向上冒泡，穿过它的各个祖先元素，直到某个监听器停止传播为止。
- 大多数语言中的[异常处理](https://en.wikipedia.org/wiki/Exception_handling)沿着调用栈向上走，直到某个匹配的处理程序捕获该异常，这是一条由运行时构建的链。
- 《设计模式》一书引用了用户界面工具包中的上下文相关帮助，帮助请求从一个控件传到它的容器，直到有一个容器能显示帮助为止。

## 相关模式

- [装饰器模式](../装饰器模式/)：结构相似，但装饰器总是会转发并增加行为；链中的处理者可以停止请求。
- [组合模式](../组合模式/)：组件的父节点常常充当它的后继者，从而在树中实现冒泡行为。
- [命令模式](../命令模式/)：沿着链传递的请求常常是命令对象，这让它们易于记录、排队或重试。
- [拦截器模式](../拦截器模式/)：框架暴露的拦截点，通常实现为一条处理者链。
- [管道与过滤器](../管道与过滤器/)：每个过滤器按顺序处理每一个条目；链通常让一个处理者认领请求。
- [路由单](../路由单/)：消息携带着自己的步骤列表，而不是把步骤装配进系统中。
- [基于内容的路由器](../基于内容的路由器/)：检查一次消息，然后直接把它发给一个接收者，而不是依次交给每个处理者。
- [策略模式](../策略模式/)：客户端预先挑选一个算法；链则让候选者们自己在彼此之间做出决定。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。责任链模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。在介绍其余模式的附录中讲解了责任链。
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。路由单和基于内容的路由器，是这个模式在消息领域的近亲。<https://www.enterpriseintegrationpatterns.com/>
- Microsoft，“ASP.NET Core Middleware”，Microsoft Learn。<https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- Express，“Using middleware”。<https://expressjs.com/en/guide/using-middleware.html>
- Refactoring.Guru，“Chain of Responsibility”。<https://refactoring.guru/design-patterns/chain-of-responsibility>
- Wikipedia，“Chain-of-responsibility pattern”。<https://en.wikipedia.org/wiki/Chain-of-responsibility_pattern>
