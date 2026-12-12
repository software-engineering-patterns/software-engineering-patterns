---
title: 动态路由器
slug: 动态路由器
category: enterprise-integration
kind: pattern
summary: 一个路由器，它的路由规则在运行时由来自目的地本身的控制消息来构建和修改。
aliases:
  - 自配置路由器
  - Self-Configuring Router
tags:
  - messaging
  - integration
  - routing
  - runtime-configuration
related:
  - 基于内容的路由器
  - 消息路由器
  - 控制总线
  - 接收者列表
  - 消息过滤器
  - 路由单
  - 服务注册表
  - 选择性消费者
---
# 动态路由器

## 概要

动态路由器根据并不归它所有的规则，把每一条消息路由到一个目的地。目的地通过一个控制通道宣告自己，说“把匹配这些条件的消息发送给我”，之后再以同样的方式撤回。路由器把这些宣告保存在一个规则库中，并据此进行路由，所以你可以增加、移动或移除接收者，而无需重新部署路由器。

## 别名

自配置路由器（Self-Configuring Router）。在一些框架中，“动态路由器”这个名称被用于一个不同的思想，即一个在运行时一步一步地计算下一跳的路由器；参见实现要点。

## 意图

保留一个单一的、中央的路由决策所带来的效率，同时让目的地的集合及其职责在目的地自己的控制之下于运行时发生变化。

## 问题

一家物流公司通过区域性的运费计算引擎来计算运费：一个用于北美，一个用于欧盟，一个用于英国，并且随着公司的扩张还会有新的引擎。请求流经一个[基于内容的路由器](../基于内容的路由器/)，它的规则表把目的地国家映射到正确的引擎。

在只有三个引擎时，这还行得通。现在，各个区域团队按照它们自己的日程推出引擎，拆分区域（“加拿大下周二迁移到它自己的引擎”），并在迁移期间运行临时引擎。每一次变化都需要向由平台团队拥有的路由器提交一个拉取请求，进行一次部署，并小心地掌握时机，使路由器不会把加拿大的请求发送给一个还没有上线的引擎，或者继续把它们发送给一个已经关闭的引擎。在一个季度里，有两次一个请求落到了一个已经下线的队列上，并一直躺在那里，直到一位客户投诉。

路由器已经成为每一个区域的发布计划相互碰撞的地方。“我现在处理加拿大”这一知识属于加拿大引擎，而路由表却属于别人。

## 背景与制约因素

- **中央路由是高效的。** 每条消息一个决策，在一个地方做出，避免了每一个接收者都去检查并丢弃流量。
- **中央的知识是一个瓶颈。** 一个每当接收者发生变化时都必须被编辑的路由器，会把每一个接收者团队都耦合到一个发布流程上。
- **接收者了解它们自己的能力。** 构建引擎的团队知道它处理什么，以及它何时准备就绪。
- **接收者来来去去。** 扩展事件、迁移和故障会改变目的地的集合，而无需任何人编辑配置。
- **规则可能会冲突。** 两个接收者可能会认领同样的消息；路由器需要一项针对这种情况的策略。
- **规则库是状态。** 它必须在路由器重启之后依然存在，并且绝不能继续路由到那些没有道别就死掉了的接收者。

## 解决方案

给路由器两个输入：正常的消息通道和一个控制通道。接收者向路由器发送控制消息：一个指明它们的通道并描述它们想要的消息的订阅，以及在它们停止时的一个取消订阅。路由器把订阅存储在一个规则库中，并通过针对当前规则评估每一条传入的消息来路由它。

参与者有：

- **输入通道**：承载需要被路由的消息。
- **控制通道**：承载来自接收者的订阅和取消订阅消息。它常常是一个[控制总线](../控制总线/)的一部分。
- **动态路由器**：根据控制消息维护规则库，并据此路由每一条消息。
- **规则库**：当前的（条件，目的地）对的集合，被持久化下来，使它在重启之后依然存在。
- **接收者**：在启动时带着它们的条件进行订阅，在订阅过期时续订，并在关闭时取消订阅。

因为规则是以消息的形式到达的，它们必须是数据，而不是代码：一份国家列表、一个消息头的值、一个用受限语言写成的表达式。由路由器来解释它们。

路由器还需要一项冲突策略。常见的选择有：首个订阅胜出、最具体的规则胜出、声明的优先级最高者胜出，或者直接拒绝一个重叠的订阅。这个模式的[接收者列表](../接收者列表/)变体会发送给每一个匹配的接收者，而不是从中选择一个，这在可以接受广播时回避了冲突。

与它的邻居相比：一个基于内容的路由器具有同样的路由行为，但规则表是固定的；一个[选择性消费者](../选择性消费者/)让每一个接收者过滤一个共享通道，所以根本就没有路由器；一个[服务注册表](../服务注册表/)为请求/响应调用记录服务的所在位置，它是动态路由器规则库在同步世界中的近亲。

## 结构

```mermaid
sequenceDiagram
    participant CA as Canada engine
    participant NA as North America engine
    participant CC as Control channel
    participant DR as Dynamic Router
    participant IN as Rate requests
    NA->>CC: subscribe(countries=US,CA,MX, channel=rates.na)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>NA: route to rates.na
    CA->>CC: subscribe(countries=CA, priority=10, channel=rates.ca)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>CA: route to rates.ca (higher priority)
```

北美引擎首先订阅，并收到加拿大的请求。当新的加拿大引擎上线时，它以一条更窄的规则和一个更高的优先级进行订阅，而路由器开始把加拿大的请求发送到那里，无需任何部署。如果加拿大引擎取消订阅或者它的租约到期，加拿大的流量会自动回落到北美。

## 示例

路由器存储带有租约的订阅。接收者必须在租约过期之前续订，所以一个没有取消订阅就崩溃了的接收者会自行从规则库中消失。

```typescript
interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

// Rules travel as data over the control channel.
type Criteria =
  | { kind: "header-in"; header: string; values: string[] }
  | { kind: "header-equals"; header: string; value: string };

type ControlMessage =
  | { type: "subscribe"; subscriberId: string; channel: string; criteria: Criteria; priority: number; leaseMs: number }
  | { type: "unsubscribe"; subscriberId: string };

interface Subscription {
  subscriberId: string;
  channel: string;
  criteria: Criteria;
  priority: number;
  expiresAt: number;
}

function matches(criteria: Criteria, headers: Record<string, string>): boolean {
  const actual = headers[criteria.header];
  if (actual === undefined) return false;
  return criteria.kind === "header-in" ? criteria.values.includes(actual) : actual === criteria.value;
}

export class DynamicRouter<T> {
  private readonly rules = new Map<string, Subscription>();

  constructor(
    private readonly resolveChannel: (name: string) => Channel<T>,
    private readonly unroutable: Channel<T>,
    private readonly persist: (rules: Subscription[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  async onControl(message: ControlMessage): Promise<void> {
    if (message.type === "subscribe") {
      this.rules.set(message.subscriberId, {
        subscriberId: message.subscriberId,
        channel: message.channel,
        criteria: message.criteria,
        priority: message.priority,
        expiresAt: this.now() + message.leaseMs,
      });
    } else {
      this.rules.delete(message.subscriberId);
    }
    await this.persist([...this.rules.values()]);
  }

  async route(message: Message<T>): Promise<string | undefined> {
    const now = this.now();
    const candidates = [...this.rules.values()]
      .filter((s) => s.expiresAt > now && matches(s.criteria, message.headers))
      .sort((a, b) => b.priority - a.priority || a.subscriberId.localeCompare(b.subscriberId));

    const winner = candidates[0];
    if (!winner) {
      await this.unroutable.send(message);
      return undefined;
    }
    await this.resolveChannel(winner.channel).send(message);
    return winner.subscriberId;
  }

  restore(saved: Subscription[]): void {
    for (const s of saved) this.rules.set(s.subscriberId, s);
  }
}
```

每一个运费计算引擎在启动时订阅，以它的租约的一部分时长为周期通过计时器续订，并在优雅关闭时取消订阅。路由器本身永远不了解区域；它只知道消息头、优先级和通道名称。

```typescript
interface RateRequest { shipmentId: string; weightGrams: number; destinationCountry: string }

// Router process
const router = new DynamicRouter<RateRequest>(
  (name) => channel<RateRequest>(name),
  channel<RateRequest>("rates.unroutable"),
  (rules) => ruleStore.save("rate-router", rules),
);
router.restore(await ruleStore.load("rate-router"));
subscribe<ControlMessage>("rates.router.control", (m) => router.onControl(m.body));
subscribe<RateRequest>("rates.requests", async (m) => {
  await router.route(m);
});

// Canada rating engine process
const control = channel<ControlMessage>("rates.router.control");
const LEASE_MS = 30_000;

async function announce(): Promise<void> {
  await control.send({
    headers: {},
    body: {
      type: "subscribe",
      subscriberId: "rating-engine-ca",
      channel: "rates.ca",
      criteria: { kind: "header-in", header: "destination-country", values: ["CA"] },
      priority: 10,
      leaseMs: LEASE_MS,
    },
  });
}

await announce();
const renewal = setInterval(() => void announce(), LEASE_MS / 3);

process.once("SIGTERM", async () => {
  clearInterval(renewal);
  await control.send({ headers: {}, body: { type: "unsubscribe", subscriberId: "rating-engine-ca" } });
});

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const ruleStore: {
  save(key: string, rules: Subscription[]): Promise<void>;
  load(key: string): Promise<Subscription[]>;
};
```

基于一个消息头（`destination-country`）进行路由，让规则评估保持廉价，并让路由器独立于每一个消息体的格式。基于订阅者 ID 的确定性决胜规则意味着，具有相同规则库的两个路由器会做出相同的选择，而如果你运行不止一个路由器实例，这一点就很重要。

## 何时使用

- 接收者经常被增加、移除或重新划定范围，而它们的所有者应当能够在不修改路由器的情况下做到这一点。
- 你仍然希望每条消息只有一个路由决策，而不是让每一个接收者都去检查一个共享的流。
- 接收者可以用简单的、数据驱动的条件来描述它们处理什么。
- 你在进行迁移或逐步移交，其中一部分消息的职责从一个接收者转移到另一个接收者。
- 你已经有了一个控制通道或[控制总线](../控制总线/)，并希望路由也参与其中。

## 何时不使用

- 目的地的集合很小并且很稳定。一个带有经过评审的规则表的[基于内容的路由器](../基于内容的路由器/)更简单，也更容易推理。
- 接收者不可信。任何可以发送控制消息的组件都可以把流量重定向到它自己，所以控制通道需要你可能并不具备的身份认证和授权。
- 规则需要任意的代码。通过一个通道传送可执行的谓词是一个安全和版本管理方面的问题。
- 代理已经支持按订阅的过滤器。让接收者通过一个[选择性消费者](../选择性消费者/)或代理的订阅规则进行过滤，可以在没有定制路由器的情况下实现类似的解耦。
- 你需要同一条消息到达每一个感兴趣的接收者。使用一个发布-订阅通道或一个[接收者列表](../接收者列表/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 接收者无需部署路由器就能改变路由 | 路由行为不再在源代码控制中可见 |
| 每条消息一个单一的、高效的路由决策 | 规则库是必须被持久化、复制和过期处理的状态 |
| 借助租约，崩溃的接收者会自动退出 | 租约的时机会造成一些窗口期，在其间消息会去往一个已死的接收者或者无处可去 |
| 通过优先级支持逐步移交 | 相互冲突的订阅需要一项清晰的、有文档记录的策略 |
| 天然地契合控制总线和服务发现 | 控制通道是一个对安全敏感的攻击面 |

核心矛盾在于灵活性与可预测性之间。一个静态的路由器可以被评审：打开文件，你就知道一条消息会去往哪里。一个动态路由器的行为取决于最近到达的任何订阅，这在迁移期间很强大，而在事故期间则令人困惑。用可见性来弥补。通过一个管理端点暴露当前的规则库，记录每一次订阅变化，并记录是哪一条规则路由了每一条消息（例如使用[消息历史](../消息历史/)），使“为什么这条消息去了那里？”有一个答案。

## 实现要点

- **使用租约，而不仅仅是取消订阅消息。** 进程会不辞而别地崩溃。让未被续订的订阅过期，可以让规则库保持真实。
- **持久化规则库。** 在一次重启之后，一个规则库为空的路由器会把一切都发送到无法路由通道，直到接收者续订。从存储中恢复，或者在路由器发出它已经重启的信号时，让接收者重新宣告。
- **让决胜规则具有确定性。** 先按优先级排序，再按一个稳定的键排序，使多个路由器实例能够达成一致。
- **保护控制通道。** 对订阅者进行身份认证，并限制每一个订阅者可以认领哪些通道和条件。
- **让条件保持简单。** 消息头相等、集合成员关系和前缀可以覆盖大多数情况，并且很容易校验。除非你需要，否则避免使用一种通用的表达式语言。
- **了解命名上的冲突。** Apache Camel 核心中的“Dynamic Router”EIP 会反复计算下一个端点，直到它返回 null，这种行为更像一个动态的[路由单](../路由单/)。Camel 单独的、带有控制通道的 Dynamic Router 组件，才与这里所描述的模式相符。
- **测试订阅的竞争情况。** 模拟一个在一条消息正在被路由时到达的订阅、一个在移交中途过期的租约，以及两个认领同一个键的订阅者。

## 已知应用

- Apache Camel 的 Dynamic Router 组件（自 Camel 3.15 起可用）让参与者可以通过一个控制通道，带着一个谓词和一个端点 URI 进行订阅和取消订阅，与这个模式非常吻合。
- Spring Integration 的路由器可以在运行时修改它们的通道映射，包括通过一个控制总线，它的文档把这称为动态路由器。
- 诸如 Envoy 之类的服务网格和代理通过发现 API（xDS 协议）在运行时接收路由配置，所以路由会随着服务的注册和注销而变化；这是同样的思想应用于请求流量。

## 相关模式

- [基于内容的路由器](../基于内容的路由器/)：静态的版本，带有一张由路由器拥有的规则表。
- [消息路由器](../消息路由器/)：路由组件的一般性家族。
- [控制总线](../控制总线/)：订阅通常经由的管理通道。
- [接收者列表](../接收者列表/)：可以用同样的方式变成动态的，发送给每一个匹配的订阅者。
- [消息过滤器](../消息过滤器/)：没有路由器时每一个接收者都需要的东西；订阅就是被集中持有的过滤器。
- [路由单](../路由单/)：预先计算出一整条路线，并把它附加到消息上。
- [服务注册表](../服务注册表/)：一个自我维护的规则库在请求/响应中的类似物。
- [选择性消费者](../选择性消费者/)：把决策推给接收者，而不是在一个路由器中收集它们的规则。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> 定义了动态路由器及其控制通道。
- Gregor Hohpe，“Dynamic Router”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/DynamicRouter.html>
- Gregor Hohpe，“Control Bus”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Apache Camel 文档，“Dynamic Router” 组件。<https://camel.apache.org/components/latest/dynamic-router-component.html>
- Apache Camel 文档，“Dynamic Router” EIP（核心）。<https://camel.apache.org/components/latest/eips/dynamicRouter-eip.html>
- Spring Integration 参考文档，“Routers”，包括关于动态路由器的章节。<https://docs.spring.io/spring-integration/reference/router.html>
- Chris Richardson，“Pattern: Service registry”，microservices.io。<https://microservices.io/patterns/service-registry.html>
- Envoy 文档，“xDS REST and gRPC protocol”。<https://www.envoyproxy.io/docs/envoy/latest/api-docs/xds_protocol>
