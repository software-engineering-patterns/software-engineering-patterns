---
title: 消息网关
slug: 消息网关
category: enterprise-integration
kind: pattern
summary: 把所有特定于消息传递的代码包裹在一个小的、领域特定的接口之后，使应用程序的其余部分调用普通的方法，而从不接触通道、消息或关联。
aliases:
  - 消息外观
  - Messaging Facade
tags:
  - messaging
  - endpoints
  - encapsulation
  - integration
related:
  - 网关
  - 消息映射器
  - 服务激活器
  - 请求-应答
  - 关联标识符
  - 通道适配器
  - 消息端点
  - 外观模式
---
# 消息网关

## 概要

消息网关是一个对应用程序代码隐藏消息系统的类。它以领域的语言暴露方法，例如 `requestCreditScore(applicant)`，并在内部构建消息，把它们发送到正确的通道，然后等待回复或者路由回复。应用程序的其余部分依赖于网关的接口，并不知道它后面是一个消息代理、一次 HTTP 调用，还是一个测试替身。

## 别名

消息外观（Messaging facade）。Spring Integration 把它的实现直接称为“网关”，而 Apache Camel 通过从一个接口生成的代理提供同样的思想。

## 意图

把对消息系统的访问封装起来，与应用程序的其余部分隔离，使业务代码调用领域特定的方法，并且不受消息 API、消息格式和通道名称的干扰。

## 问题

一个借贷平台在批准一笔贷款之前需要一个信用评分。征信机构的集成作为一个单独的服务运行，只能通过一个[消息代理](https://en.wikipedia.org/wiki/Message_broker)访问：你向 `credit.score.requests` 发送一条带有一个回复地址和一个关联 ID 的请求消息，而一条回复会在一段时间之后到达你的回复队列。

第一个实现把这段逻辑直接放在贷款审批服务中。`approveLoan` 函数创建一个代理连接，生成一个关联 ID，把申请人序列化为征信机构的 JSON 格式，设置 `reply-to` 消息头，进行发布，订阅回复队列，按关联 ID 过滤回复，解析响应，并处理一个超时。四十行管道代码包围着四行借贷策略。

后来，预审批流程中也需要同样的信用检查，于是管道代码被复制了过去。审批规则的一个单元测试现在需要一个伪造的代理。当平台团队更换代理时，他们在三个服务中的九个文件里找到了代理客户端的调用。当征信机构修改它的消息格式时，每一份副本都需要更新。如果不先阅读消息代码，就没有人能读懂借贷规则。

## 背景与制约因素

- **消息 API 是通用的、低层次的。** 连接、会话、通道、消息头、确认和序列化都与所提出的业务问题毫无关系。
- **业务代码应当表达意图。** “获取这位申请人的信用评分”是想法；代码应当看起来就是那样。
- **异步性会泄漏。** 基于消息传递的请求-应答需要关联、超时和回复处理，而调用者不应当重新实现这些东西。
- **可测试性很重要。** 业务逻辑应当在没有代理的情况下就可以测试。
- **基础设施会变化。** 代理、通道名称和消息格式的变化与业务规则的变化遵循不同的日程。
- **隐藏得太多是危险的。** 消息调用是远程的，可能会很慢或者失败。一个看起来像本地调用的接口可能会误导它的调用者。

## 解决方案

创建一个网关：一个带有领域特定接口的类，它是应用程序中对于一次给定的交互唯一接触消息 API 的地方。它的方法接受并返回领域对象。在内部，它：

1. 把领域对象转换为消息，通常是委托给一个[消息映射器](../消息映射器/)。
2. 带着正确的消息头把它们发送到正确的通道。
3. 对于请求-应答交互，分配一个[关联标识符](../关联标识符/)，设置一个[返回地址](../返回地址/)，等待匹配的回复，并把它转换回一个领域对象。
4. 把消息传递的失败（超时、代理错误、错误回复）转换为在领域中有意义的异常。

参与者有：

- **网关接口**：领域特定的方法，以应用程序所理解的术语来定义。把它定义为一个接口（或者一个 TypeScript 类型）让你可以替换实现。
- **消息实现**：使用消息客户端实现这个接口的类。
- **消息系统**：通道以及它们背后的代理。
- **应用程序代码**：只依赖于接口。

网关有两种风格。一个**同步网关**把回复返回给调用者，要么阻塞，要么在 TypeScript 中返回一个在回复到达时兑现的 Promise。一个**异步网关**在发送之后立即返回，并在之后通过一个回调、一个事件或者一个单独的处理器投递回复。TypeScript 的 Promise 模糊了这条界线，但对于超时以及当调用者在回复到达之前已经离开时会发生什么，这个区别仍然很重要。

消息网关是一个[消息端点](../消息端点/)出站的、面向应用程序的一侧。它的镜像是[服务激活器](../服务激活器/)，后者接收消息并调用一个普通的服务方法。它是 Fowler 的[网关](../网关/)在消息传递方面的特化，也是[外观模式](../外观模式/)的一个亲戚：它简化了一个复杂的子系统。它不同于一个[通道适配器](../通道适配器/)，后者从外部把一个对消息传递一无所知的应用程序（常常是一个你无法修改的应用程序）连接到一个通道；也不同于一个[API 网关](../api-网关/)，后者是面向外部客户端的一个网络层面的入口点。

## 结构

```mermaid
classDiagram
    class LoanApprovalService {
        +approve(application) Decision
    }
    class CreditBureauGateway {
        <<interface>>
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessagingCreditBureauGateway {
        -bus MessageBus
        -pending Map
        +getCreditScore(applicant) Promise~CreditScore~
        -onReply(message)
    }
    class InMemoryCreditBureauGateway {
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessageBus {
        <<interface>>
        +send(channel, message)
        +subscribe(channel, handler)
    }
    LoanApprovalService --> CreditBureauGateway
    CreditBureauGateway <|.. MessagingCreditBureauGateway
    CreditBureauGateway <|.. InMemoryCreditBureauGateway
    MessagingCreditBureauGateway --> MessageBus
```

贷款审批服务只知道 `CreditBureauGateway`。在生产环境中，它得到的是消息实现，后者使用总线，并维护一张以关联 ID 为键的待定请求表。在测试中，它得到的是一个内存中的桩。只有消息实现会导入任何与代理相关的东西。

## 示例

下面的 TypeScript 展示了一个同步的请求-应答网关。它只订阅一次一个私有的回复通道，按关联 ID 把回复与待定的请求匹配起来，并强制执行一个超时，使调用者永远不会无限期地等待。

```typescript
import { randomUUID } from "node:crypto";

// Messaging abstraction, implemented elsewhere for the actual broker.
export interface BusMessage {
  body: string;
  headers: Record<string, string>;
}
export interface MessageBus {
  send(channel: string, message: BusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: BusMessage) => void): Promise<void>;
}

// Domain types and the gateway interface the application depends on.
export interface Applicant { applicantId: string; nationalId: string; dateOfBirth: string }
export interface CreditScore { score: number; band: "A" | "B" | "C" | "D"; retrievedAt: Date }

export class CreditBureauUnavailableError extends Error {}
export class ApplicantNotFoundError extends Error {}

export interface CreditBureauGateway {
  getCreditScore(applicant: Applicant): Promise<CreditScore>;
}

interface Pending {
  resolve: (score: CreditScore) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class MessagingCreditBureauGateway implements CreditBureauGateway {
  private readonly pending = new Map<string, Pending>();

  private constructor(
    private readonly bus: MessageBus,
    private readonly replyChannel: string,
    private readonly timeoutMs: number,
  ) {}

  static async create(bus: MessageBus, instanceId: string, timeoutMs = 5_000): Promise<MessagingCreditBureauGateway> {
    const gateway = new MessagingCreditBureauGateway(bus, `credit.score.replies.${instanceId}`, timeoutMs);
    await bus.subscribe(gateway.replyChannel, (m) => gateway.onReply(m));
    return gateway;
  }

  getCreditScore(applicant: Applicant): Promise<CreditScore> {
    const correlationId = randomUUID();
    return new Promise<CreditScore>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new CreditBureauUnavailableError(`No credit score reply within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(correlationId, { resolve, reject, timer });

      const request = {
        subject: { id: applicant.nationalId, dob: applicant.dateOfBirth },
        product: "consumer-loan",
      };
      this.bus
        .send("credit.score.requests", {
          body: JSON.stringify(request),
          headers: {
            "correlation-id": correlationId,
            "reply-to": this.replyChannel,
            "message-type": "CreditScoreRequest.v1",
          },
        })
        .catch((error: unknown) => {
          clearTimeout(timer);
          this.pending.delete(correlationId);
          reject(new CreditBureauUnavailableError(`Could not send request: ${String(error)}`));
        });
    });
  }

  private onReply(message: BusMessage): void {
    const correlationId = message.headers["correlation-id"];
    const entry = correlationId ? this.pending.get(correlationId) : undefined;
    if (!correlationId || !entry) return; // late or unknown reply; the caller already gave up
    clearTimeout(entry.timer);
    this.pending.delete(correlationId);

    const reply = JSON.parse(message.body) as
      | { status: "ok"; score: number; band: CreditScore["band"] }
      | { status: "not-found" }
      | { status: "error"; reason: string };

    if (reply.status === "ok") entry.resolve({ score: reply.score, band: reply.band, retrievedAt: new Date() });
    else if (reply.status === "not-found") entry.reject(new ApplicantNotFoundError("Bureau has no record"));
    else entry.reject(new CreditBureauUnavailableError(reply.reason));
  }
}
```

业务代码读起来就像业务代码：

```typescript
type Decision = { outcome: "approved" | "declined" | "manual-review"; reason: string };

export class LoanApprovalService {
  constructor(private readonly creditBureau: CreditBureauGateway) {}

  async approve(applicant: Applicant, amountCents: number): Promise<Decision> {
    try {
      const { band } = await this.creditBureau.getCreditScore(applicant);
      if (band === "A" || (band === "B" && amountCents <= 2_000_000)) return { outcome: "approved", reason: `band ${band}` };
      if (band === "D") return { outcome: "declined", reason: "band D" };
      return { outcome: "manual-review", reason: `band ${band}` };
    } catch (error) {
      if (error instanceof ApplicantNotFoundError) return { outcome: "manual-review", reason: "no credit file" };
      if (error instanceof CreditBureauUnavailableError) return { outcome: "manual-review", reason: "bureau unavailable" };
      throw error;
    }
  }
}

// In a unit test, no broker is needed.
const stubBureau: CreditBureauGateway = {
  getCreditScore: async () => ({ score: 780, band: "A", retrievedAt: new Date() }),
};
const decision = await new LoanApprovalService(stubBureau).approve(
  { applicantId: "a-1", nationalId: "123-45-6789", dateOfBirth: "1990-04-01" },
  1_500_000,
);
```

网关把消息层面的结果变成了领域异常。`LoanApprovalService` 永远看不到一个关联 ID、一个通道名称或一个 JSON 消息体，而征信机构的消息格式被限制在一个类之中。一条在超时之后才到达的迟到回复会被忽略，而不是导致崩溃，因为调用者已经被告知征信机构不可用。

## 何时使用

- 应用程序代码需要通过一个消息系统发送消息或进行请求-应答，而你希望业务逻辑不受消息 API 的干扰。
- 同一种消息交互在代码中的好几个地方被使用。
- 你想在没有代理的情况下对业务逻辑进行单元测试。
- 你可能会在不修改业务代码的情况下更换代理、通道布局或消息格式。
- 你想在一次异步的请求-应答交换之上提供一个看起来是同步的 API，并在一个地方处理超时。

## 何时不使用

- 应用程序本身就是一个消息处理器（路由器、过滤器、转换器）的管道，其中消息就是领域。隐藏它们只会增加间接性而没有任何好处。
- 你无法修改应用程序，或者它应当完全不知道消息传递的存在。一个[通道适配器](../通道适配器/)从外部连接它。
- 你需要接收消息并调用应用程序逻辑。那是网关的入站对应物[服务激活器](../服务激活器/)的工作。
- 网关会隐藏那些调用者必须处理的延迟和故障模式。如果调用者需要知道一项操作是异步的，并且可能在几个小时之后才完成，就显式地对它进行建模，而不是把它伪装成一个返回值的方法调用。
- 一个框架已经可以从一个接口生成网关，就像 Spring Integration 和 Apache Camel 那样。使用它，而不是手写管道代码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务代码读起来就是领域逻辑，没有消息管道代码 | 又多了一层需要编写、命名和维护 |
| 消息代码存在于一个地方，并在一个地方修改 | 一个方法调用式的接口可能会隐藏远程的延迟和部分失败 |
| 业务逻辑可以用一个简单的桩进行测试 | 同步网关在等待回复时会占用资源 |
| 代理、通道和格式的变化保持局部 | 待定请求的状态存在于内存中，会在重启时丢失 |
| 消息错误变成有意义的领域异常 | 一个不断扩张以覆盖每一种交互的网关会变成一个上帝对象 |

核心矛盾在于封装与诚实之间。一个网关之所以有价值，恰恰是因为它隐藏了消息传递的细节，而当它隐藏了一次调用是远程的、异步的和可能失败的这一事实时，它就是危险的。让接口保持领域的形状，并返回 Promise；通过特定的错误类型把故障模式变成接口的一部分；并给每一个请求-应答方法一个超时。目标是隐藏对话是如何发生的，而不是隐藏对话正在发生。

## 实现要点

- **每个协作者一个网关。** 按照它们所交谈的远程服务或能力对方法进行分组（`CreditBureauGateway`、`InventoryGateway`），而不是为所有的消息传递使用一个网关。
- **委托转换。** 把领域对象与消息体之间的映射保留在一个[消息映射器](../消息映射器/)之中，使网关专注于交换本身。
- **每个实例使用一个私有的回复通道**，或者一个带有选择性消费的共享通道，并始终用一个[关联标识符](../关联标识符/)来匹配回复。
- **为重启做好计划。** 当一个进程死亡时，内存中的待定表就会消失。如果回复绝不能丢失，就持久化请求，并用一个不依赖于原始调用者的处理器来处理回复，采用[流程管理器](../流程管理器/)的风格。
- **与韧性模式结合起来。** 对于请求-应答，一个[超时](../超时/)是必不可少的，而一个包裹在网关方法外面的[断路器](../断路器/)可以防止一个已经失效的征信机构拖住调用者。
- **即发即忘的方法**仍然应当返回一个在代理接受了消息时兑现的 Promise，使调用者知道发送是否成功了。
- **测试网关本身**，针对一个可以迟到、乱序或者根本不投递回复的内存总线。

## 已知应用

- Spring Integration 的消息网关从一个 Java 接口生成一个代理；方法调用变成配置好的通道上的消息，带有可选的回复通道和超时。
- Apache Camel 通过 Bean 集成以及把接口调用变成路由调用的代理，支持消息网关模式。
- 许多团队围绕 RabbitMQ、Apache Kafka、Amazon SQS 或 Azure Service Bus 的客户端手写网关类，就像上面的示例那样，常常是作为一种六边形（端口与适配器）架构的一部分，其中网关接口就是一个端口。

## 相关模式

- [网关](../网关/)：Fowler 用于封装对一个外部系统的访问的一般性模式；消息网关是它的消息传递特定形式。
- [消息映射器](../消息映射器/)：在领域对象与消息之间进行转换；网关通常委托给一个映射器。
- [服务激活器](../服务激活器/)：接收消息并调用应用程序服务的入站对应物。
- [请求-应答](../请求-应答/)：一个同步网关所隐藏的消息交换。
- [关联标识符](../关联标识符/)：网关如何把回复与请求匹配起来。
- [通道适配器](../通道适配器/)：从外部把一个应用程序连接到消息传递，而应用程序并不知情。
- [消息端点](../消息端点/)：一个应用程序与一个通道之间连接的一般性概念；一个网关是一种端点。
- [外观模式](../外观模式/)：用于简化一个子系统的面向对象模式；一个网关是消息 API 之上的一个外观。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 10 章“Messaging Endpoints”介绍了 Messaging Gateway。
- Gregor Hohpe 和 Bobby Woolf，“Messaging Gateway”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Gateway”。<https://martinfowler.com/eaaCatalog/gateway.html>
- Spring Integration 参考文档，“Messaging Gateways”。<https://docs.spring.io/spring-integration/reference/gateway.html>
- Apache Camel 文档，“Messaging Gateway”。<https://camel.apache.org/components/latest/eips/messaging-gateway.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。外观模式。
- Alistair Cockburn，“Hexagonal Architecture”，2005 年。<https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia，“Facade pattern”。<https://en.wikipedia.org/wiki/Facade_pattern>
