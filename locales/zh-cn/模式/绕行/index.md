---
title: 绕行
slug: 绕行
category: enterprise-integration
kind: pattern
summary: 一个可切换的路由器，当通过一个控制通道被打开时，它会让消息先经过额外的步骤，例如校验、日志记录或调试，然后再继续前往它们正常的目的地。
aliases:
  - Detour
tags:
  - messaging
  - system-management
  - routing
  - debugging
related:
  - 控制总线
  - 窃听器
  - 基于内容的路由器
  - 消息路由器
  - 管道与过滤器
  - 路由单
  - 功能开关
  - 消息过滤器
---
# 绕行

## 概要

绕行是放置在一个消息流中的一个路由器，它有两条路径：一条通往通常目的地的直接路径，以及一条经过额外步骤的较长路径，这些步骤会在每一条消息重新汇入同一个目的地之前对它进行检查、校验或修改。使用哪一条路径取决于一个由外部控制的开关，通常是通过一个[控制总线](../控制总线/)，而不是取决于消息的内容。你打开绕行来进行调查或防护，再关闭它来恢复全速运行。

## 别名

Detour。

## 意图

让运维人员按需地在一个正在运行的消息流中插入额外的处理步骤，例如校验、调试或测试插桩，然后再把它们移除，而无需重新部署或修改任何一侧的组件。

## 问题

你的定价服务发布 `PriceChanged` 消息，这些消息经过一个转换器流入一个店面商品目录。在一次发布之后，少数几个商品开始显示零价格。转换器的日志很干净，而定价团队坚持认为他们的输出是正确的。你想在两个组件之间校验每一条消息，记录那些失败的消息，并把可疑的消息扣留下来以供人工查看。

你可以永久性地加上那种校验，但为了解决一个偶尔出现的问题，它会在每一条消息上、永远地消耗延迟和金钱。你可以部署一个带有调试代码的修补版转换器，但那会改变你正在调查的那个组件本身，并且需要一个发布周期。你可以挂接一个[窃听器](../窃听器/)，但窃听器只会复制消息；它无法阻止一个错误的价格到达店面。

你想要的是一条可以在运行时打开和关闭的旁路：在你调查期间让消息经过额外的检查，然后在你完成之后再让它们直接通过。

## 背景与制约因素

- **额外的步骤是有代价的。** 校验、日志记录和扩充会增加延迟、计算，有时还有许可费用。你不想永久性地在每一条消息上付出这种代价。
- **问题是间歇性的。** 你需要在出了问题时、在一次测试期间或者在一段有风险的时期使用额外的步骤，而不是一直使用。
- **组件不应当为了被观察而改变。** 编辑生产者或消费者来加入调试代码，会改变你正试图理解的那种行为。
- **仅仅检查可能是不够的。** 有时你必须阻止或修复消息，而不只是查看它们。
- **切换必须快速而安全。** 打开或关闭绕行应当只需要几秒钟，并且绝不能丢失或重复消息。
- **两条路径必须终止于同一个地方。** 除了一些额外的延迟之外，消费者不应当注意到一条消息是否走了绕行。

## 解决方案

在发送者与接收者之间插入一个带有两个输出通道的路由器。Hohpe 和 Woolf 把它描述为一个基于上下文的路由器：它的决策取决于从外部设置的状态，而不是取决于消息中的内容。

- 在**关闭**状态下，路由器把每一条消息原封不动地转发到原来的目的地通道。
- 在**打开**状态下，路由器把每一条消息发送到一个绕行通道。那条路径上的组件检查或修改消息，并最终把它发送到同一个目的地。

参与者有：

- **绕行路由器**：一个其路由决策读取的是一个开关而不是消息的[消息路由器](../消息路由器/)。
- **开关**：路由器的状态，通过[控制总线](../控制总线/)来改变。
- **绕行路径**：一个或多个按照[管道与过滤器](../管道与过滤器/)排列的过滤器，它们执行校验、日志记录、扩充或测试步骤。
- **目的地通道**：由两条路径共享。

绕行路径可以做一个过滤器能做的任何事情：校验一个模式并把失败的消息路由到一个隔离通道，加上诊断消息头，减慢消息的速度以重现一个竞态条件，或者对已知的错误数据应用一个临时的修复。

## 结构

```mermaid
flowchart LR
    P[Pricing service] --> IN[(prices.raw)]
    IN --> D{Detour router}
    CB[Control Bus] -. on / off .-> D
    D -->|off| OUT[(prices.catalog)]
    D -->|on| V[Validate prices]
    V --> L[Log and annotate]
    L --> OUT
    V -->|invalid| Q[(prices.quarantine)]
    OUT --> S[Storefront catalog]
```

通常情况下，路由器把每一次价格变化都直接发送到 `prices.catalog`。当一位运维人员通过控制总线发送“打开绕行”时，路由器把它的输出切换到校验步骤。有效的消息被记录、加上注解，并被转发到同一个 `prices.catalog` 通道；无效的消息则去往一个隔离通道。在两种情况下，店面都从 `prices.catalog` 消费，并不知道绕行的存在。

## 示例

这个 TypeScript 绕行路由器从一个由控制代理更新的小状态持有者中读取它的开关。绕行路径是一个步骤列表，其中的每一个步骤都可以放行、修改或转移一条消息。

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface PriceChanged {
  sku: string;
  priceCents: number;
  currency: string;
  effectiveFrom: string;
}

type StepResult<T> = { action: "continue"; message: Message<T> } | { action: "divert"; channel: Channel<T>; reason: string };
type DetourStep<T> = (message: Message<T>) => Promise<StepResult<T>>;

export class DetourSwitch {
  private enabled = false;
  private enabledBy?: string;
  private expiresAt?: number;

  turnOn(operator: string, durationMs: number): void {
    this.enabled = true;
    this.enabledBy = operator;
    this.expiresAt = Date.now() + durationMs;
  }

  turnOff(): void {
    this.enabled = false;
    this.enabledBy = undefined;
    this.expiresAt = undefined;
  }

  get isOn(): boolean {
    if (this.enabled && this.expiresAt !== undefined && Date.now() > this.expiresAt) this.turnOff();
    return this.enabled;
  }

  get owner(): string | undefined {
    return this.enabledBy;
  }
}

export class DetourRouter<T> {
  constructor(
    private readonly destination: Channel<T>,
    private readonly steps: readonly DetourStep<T>[],
    private readonly detourSwitch: DetourSwitch,
  ) {}

  async route(message: Message<T>): Promise<void> {
    if (!this.detourSwitch.isOn) {
      await this.destination.send(message);
      return;
    }
    let current: Message<T> = {
      ...message,
      headers: { ...message.headers, "x-detour": "on", "x-detour-owner": this.detourSwitch.owner ?? "unknown" },
    };
    for (const step of this.steps) {
      const result = await step(current);
      if (result.action === "divert") {
        await result.channel.send({ ...current, headers: { ...current.headers, "x-divert-reason": result.reason } });
        return;
      }
      current = result.message;
    }
    await this.destination.send(current);
  }
}
```

为定价调查进行连接。校验步骤把零价格或负价格转移到隔离区，而一个日志步骤记录下通过的内容。

```typescript
declare const catalogChannel: Channel<PriceChanged>;
declare const quarantineChannel: Channel<PriceChanged>;
declare function onControlCommand(handler: (cmd: { kind: string; operator: string; minutes?: number }) => void): void;
declare function consume(queue: string, handler: (m: Message<PriceChanged>) => Promise<void>): void;

const validatePrice: DetourStep<PriceChanged> = async (message) => {
  const { priceCents, currency } = message.body;
  if (!Number.isInteger(priceCents) || priceCents <= 0) {
    return { action: "divert", channel: quarantineChannel, reason: `non-positive price ${priceCents}` };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { action: "divert", channel: quarantineChannel, reason: `bad currency ${currency}` };
  }
  return { action: "continue", message };
};

const logPrice: DetourStep<PriceChanged> = async (message) => {
  console.info(JSON.stringify({ event: "detour-pass", id: message.id, sku: message.body.sku, price: message.body.priceCents }));
  return { action: "continue", message };
};

const priceDetour = new DetourSwitch();
const router = new DetourRouter(catalogChannel, [validatePrice, logPrice], priceDetour);

onControlCommand((cmd) => {
  if (cmd.kind === "price-detour-on") priceDetour.turnOn(cmd.operator, (cmd.minutes ?? 60) * 60_000);
  if (cmd.kind === "price-detour-off") priceDetour.turnOff();
});

consume("prices.raw", (message) => router.route(message));
```

在实践中有两个细节很重要。开关会自行过期，所以一个被人忘记关闭的绕行不会变成一个永久的、无人负责的校验层。而每一条走了绕行的消息都携带着一个 `x-detour` 消息头以及启用它的运维人员的名字，所以下游的日志会清楚地表明哪些消息被以不同的方式处理了，以及为什么。

## 何时使用

- 你需要调查两个组件之间的一个生产问题，而不重新部署其中任何一个。
- 你想在一段有风险的时期进行临时的校验或清理，例如在一个合作伙伴修改了他们的消息格式之后的最初几个小时。
- 你运行着需要额外步骤的测试场景，例如注入延迟或记录消息，而这些步骤只在测试活跃期间才需要。
- 额外的处理必须能够阻止或修改消息，而一个[窃听器](../窃听器/)无法做到这一点。
- 运维人员已经有了一个[控制总线](../控制总线/)或者一种类似的运行时开关机制。

## 何时不使用

- 你只需要看到消息。一个[窃听器](../窃听器/)把流量复制到一个旁路通道，而不触碰主路径，这更安全，也不会增加延迟。
- 路径应当取决于消息中的内容，例如订单类型或地区。那是一个由消息数据而不是一个外部开关驱动的[基于内容的路由器](../基于内容的路由器/)。
- 额外的步骤应当始终运行。把它们变成管道的一个永久组成部分，而不是一个可切换的绕行。
- 每一条消息都应当携带它自己的步骤列表。那是一个[路由单](../路由单/)。
- 顺序很重要，而绕行路径比直接路径慢得多。打开开关可能会让较晚的消息超越较早的消息；参见实现要点。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在运行时加入诊断或防护步骤，无需重新部署 | 路由器始终位于路径之中，即使在关闭时也会增加一个小的跳转 |
| 可以阻止、修复消息或给消息加上注解，而不只是观察它们 | 绕行上的消息可能会超越直接路径上的消息，或者落在它们后面 |
| 发送者和接收者都不需要改变 | 一个被遗忘的绕行会变成没有文档记录的永久处理 |
| 把额外步骤的成本限制在需要它们的时候 | 行为因一个运行时开关而不同，这让推理和审计变得复杂 |
| 天然地与一个控制总线配合用于运维 | 绕行步骤运行在生产环境中，必须与主路径同样可靠 |

核心矛盾在于灵活性与可预测性之间。一个绕行给了运维人员一根强有力的杠杆：在不进行发布的情况下，实时地改变生产环境处理消息的方式。同样是这根杠杆，意味着系统的行为取决于不在源代码控制之中的状态。让绕行保持可见并且短命：给它们指定负责人和过期时间，在一份审计日志中记录每一次切换，并给那些走了较长路径的消息加上注解。如果一个绕行一直打开了好几周，它就不再是一个绕行了；通过代码评审把它的步骤提升到常规的管道之中。

## 实现要点

- **跨越切换时的顺序。** 当你打开绕行时，已经在直接路径上的消息可能会在那些经过绕行的消息之后到达，而当你关闭它时则可能相反。如果顺序很重要，就在切换之前排空路由器，或者在目的地处放置一个[重排序器](../重排序器/)。
- **分布式路由器中的开关状态。** 如果好几个路由器实例消费同一个通道，它们必须都看到开关的变化。在一个发布-订阅控制通道上广播命令，并接受一个实例之间存在分歧的短暂时间窗口。
- **标记被转移的消息。** 被隔离的消息需要原因以及足够的上下文，以便在修复之后进行重放。
- **让关闭路径保持简单。** 关闭路径应当是一次不进行任何解析的直接转发，使路由器在不使用时增加的成本可以忽略不计。
- **如果你有一个功能开关服务，就使用它。** 开关并不一定要通过消息传递到达；一个[功能开关](../功能开关/)系统可以扮演同样的角色，只要它可以快速地修改并且经过审计。
- **测试两条路径。** 在测试中让同样的消息分别在打开和关闭状态下通过，并比较目的地的输出。

## 已知应用

- Apache Camel 在它所支持的企业集成模式目录中，把 Detour 列在 System Management 之下。在一个 Camel 路由中，你可以用一个其条件读取一个运行时标志的 Choice 构建一个绕行。
- 诸如 Istio 之类的服务网格根据运行时配置而不是代码修改，让 HTTP 流量经过不同的路径，这是这个模式在请求-响应中的类比。
- Hohpe 和 Woolf 的书在它的 System Management 一章中，把 Detour 与 Wire Tap 和 Control Bus 放在一起讨论。

## 相关模式

- [控制总线](../控制总线/)：打开和关闭一个绕行的常见方式。
- [窃听器](../窃听器/)：复制消息以供检查，而不改变路径；当你只需要查看时使用它。
- [基于内容的路由器](../基于内容的路由器/)：根据消息内容选择一条路径；一个绕行根据外部状态进行选择。
- [消息路由器](../消息路由器/)：绕行所特化的一般性模式。
- [管道与过滤器](../管道与过滤器/)：绕行路径的结构。
- [路由单](../路由单/)：把步骤列表附加到每一条消息上，而不是全局地切换路径。
- [消息过滤器](../消息过滤器/)：绕行路径上的一个常见步骤，丢弃或转移不想要的消息。
- [功能开关](../功能开关/)：一个通用的运行时开关，常常是实现绕行开关的一种实用方式。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 11 章“System Management”介绍了 Detour。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Detour”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/Detour.html>
- Gregor Hohpe 和 Bobby Woolf，“Control Bus”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe 和 Bobby Woolf，“Introduction to System Management”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Apache Camel 文档，“Enterprise Integration Patterns”。<https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。<https://martinfowler.com/articles/feature-toggles.html>
