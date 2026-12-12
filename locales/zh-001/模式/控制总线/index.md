---
title: 控制总线
slug: 控制总线
category: enterprise-integration
kind: pattern
summary: 通过在应用程序的消息流旁边运行的专用控制通道发送命令并收集状态，来管理一个分布式消息系统。
aliases:
  - 管理总线
  - 控制通道
  - Management bus
  - Control channel
tags:
  - messaging
  - system-management
  - operations
  - integration
related:
  - 消息总线
  - 绕行
  - 窃听器
  - 测试消息
  - 健康端点监控
  - 应用指标
  - 功能开关
  - 通道清除器
---
# 控制总线

## 概要

控制总线是一组专门用于管理集成系统本身的消息通道。每一个组件都在它上面监听诸如“暂停”“恢复”或“修改这项设置”之类的命令，并向它发布心跳、统计数据和错误。运维人员和工具通过一个通道族管理几十个分布式的组件，使用的是业务数据已经在其上传输的同一套消息基础设施，但与业务数据保持分离。

## 别名

管理总线（Management bus）或控制通道（Control channel）。许多团队以“控制平面”的名义构建同样的东西，借用了网络领域中与数据平面相区别的[控制平面](https://en.wikipedia.org/wiki/Control_plane)的思想。

## 意图

远程地、统一地管理、监控和重新配置一个分布式消息解决方案中的组件，而不把管理流量混入应用程序的数据通道。

## 问题

你的订单履行流程跨越三个数据中心中的十二个组件：路由器、转换器、扩充器，以及连接到一个仓库系统和一个承运商 API 的适配器。在黑色星期五，承运商 API 开始返回错误。你需要暂停承运商适配器，使消息排队等待而不是失败，检查每一个路由器在最近一分钟内处理了多少条消息，并在一个转换器中打开详细日志。有些组件运行在虚拟机上，有些在容器中，有一个是供应商的产品。

如果没有一个共享的管理通道，这些任务中的每一项都意味着一种不同的工具：SSH 登录到一台主机，用一个新的环境变量重新部署，打开一个供应商控制台，在好几台机器上用 grep 搜索日志。有些组件从运维网络根本无法访问，因为数据中心之间只开放了代理的端口。你能看到出了问题，却无法对整个系统采取行动。

这些组件已经共享了一样东西：消息系统。它们中的每一个都已经可以跨越所有涉及的网络发送和接收消息。

## 背景与制约因素

- **组件是分散的。** 它们运行在不同的主机、网络和平台上，常常位于只允许代理流量通过的防火墙之后。
- **运维人员需要一个统一的接口。** 学习一种暂停、检查和重新配置的方式远比学习十二种好。
- **管理流量绝不能干扰业务流量。** 订单的积压绝不能延误一个“暂停”命令，而大量的心跳绝不能拖慢订单。
- **控制是强大的，也是危险的。** 任何能发送“清除”或“重新路由”的人都能造成真正的破坏，所以访问必须受到严格的控制。
- **状态必须持续流动。** 健康状况、吞吐量和错误计数只有在不断到达时才有用。
- **组件应当保持简单。** 每一个组件都不应当需要它自己的管理 Web 服务器、身份验证栈和配置 API。

## 解决方案

创建专用的控制通道，它们使用与应用程序相同的消息基础设施，并在每一个组件的数据通道之外把它也连接到这些控制通道上。因此，每一个组件都位于两个消息子系统之上：应用程序的消息流和控制总线。

总线上的典型流量可以分为几组：

- **配置**：在运行时修改参数的命令，例如一张路由表、一个批大小或者一个日志级别。一个[绕行](../绕行/)就是以这种方式打开和关闭的。
- **生命周期**：启动、停止、暂停、恢复、排空。
- **心跳**：周期性的“我还活着”消息，使一个监控者可以检测到无声的故障。
- **测试消息**：注入到数据流中并加以验证的合成消息，如[测试消息](../测试消息/)中所述。
- **异常**：关于一个组件已经处理或者无法处理的错误的报告。
- **统计数据**：计数、延迟、队列深度，周期性地或者应请求发布。
- **实时控制台**：一个为整个系统发送命令并显示状态的运维工具。

参与者有：

- **被管理的组件**：任何暴露一个小的管理接口的端点、路由器、转换器或适配器。
- **控制代理**：位于组件内部或旁边的代码，它监听命令通道，对命令进行身份验证并执行它们，然后发布状态。
- **命令通道**：把指令传递给组件，常常是每个组件一个通道，或者一个带有寻址的[发布-订阅通道](../发布-订阅通道/)。
- **状态通道**：把心跳、统计数据和异常从组件传递给监控者。
- **管理控制台**：发出命令并汇总状态的工具或自动化程序。

## 结构

```mermaid
flowchart TB
    subgraph Data["Application message flow"]
        IN[(orders.in)] --> R[Order router] --> T[Translator] --> A[Carrier adapter] --> OUT[(carrier.out)]
    end
    subgraph Control["Control Bus"]
        CMD[(control.commands)]
        STAT[(control.status)]
    end
    CON[Management console] --> CMD
    CMD -.-> R
    CMD -.-> T
    CMD -.-> A
    R -.-> STAT
    T -.-> STAT
    A -.-> STAT
    STAT --> CON
```

实线路径是业务流。虚线是控制总线。控制台把命令发布到 `control.commands`；每一个组件的控制代理取走发给它的命令，执行它们，并把一个结果发布到 `control.status`。组件还会按照一个定时器在那里发布心跳和统计数据。因为控制通道是分开的，所以一个 50,000 个订单的队列不会延误一个暂停命令。

## 示例

这个 TypeScript 控制代理可以挂接到任何实现了一个小的 `Manageable` 接口的组件上。它接受来自一份运维人员允许列表的经过签名的命令，执行它们，并报告结果和心跳。

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface Bus {
  subscribe(channel: string, handler: (body: string) => Promise<void>): void;
  publish(channel: string, body: string): Promise<void>;
}

interface Manageable {
  readonly name: string;
  pause(): Promise<void>;
  resume(): Promise<void>;
  configure(settings: Record<string, string | number | boolean>): Promise<void>;
  stats(): { processed: number; failed: number; paused: boolean; backlog: number };
}

type ControlCommand =
  | { kind: "pause" }
  | { kind: "resume" }
  | { kind: "configure"; settings: Record<string, string | number | boolean> }
  | { kind: "report-stats" };

interface Envelope {
  commandId: string;
  target: string;      // component name, or "*" for all
  issuedBy: string;
  issuedAt: string;
  command: ControlCommand;
  signature: string;   // HMAC over the other fields
}

export class ControlAgent {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly bus: Bus,
    private readonly component: Manageable,
    private readonly secret: Buffer,
    private readonly allowedOperators: ReadonlySet<string>,
    private readonly maxAgeMs = 60_000,
  ) {}

  start(): void {
    this.bus.subscribe("control.commands", (body) => this.onCommand(body));
    this.timer = setInterval(() => void this.emit("heartbeat", this.component.stats()), 15_000);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private async onCommand(body: string): Promise<void> {
    const envelope = JSON.parse(body) as Envelope;
    if (envelope.target !== this.component.name && envelope.target !== "*") return;

    const rejection = this.validate(envelope);
    if (rejection) {
      await this.emit("command-rejected", { commandId: envelope.commandId, reason: rejection });
      return;
    }

    try {
      const { command } = envelope;
      switch (command.kind) {
        case "pause": await this.component.pause(); break;
        case "resume": await this.component.resume(); break;
        case "configure": await this.component.configure(command.settings); break;
        case "report-stats": break;
      }
      await this.emit("command-completed", { commandId: envelope.commandId, stats: this.component.stats() });
    } catch (error) {
      await this.emit("command-failed", { commandId: envelope.commandId, error: String(error) });
    }
  }

  private validate(e: Envelope): string | undefined {
    if (!this.allowedOperators.has(e.issuedBy)) return "operator not allowed";
    if (Date.now() - Date.parse(e.issuedAt) > this.maxAgeMs) return "command expired";
    const { signature, ...unsigned } = e;
    const expected = createHmac("sha256", this.secret).update(JSON.stringify(unsigned)).digest();
    const given = Buffer.from(signature, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "bad signature";
    return undefined;
  }

  private emit(kind: string, data: Record<string, unknown> | object): Promise<void> {
    return this.bus.publish(
      "control.status",
      JSON.stringify({ component: this.component.name, kind, at: new Date().toISOString(), data }),
    );
  }
}
```

把它用于承运商适配器，并从一个运维脚本中暂停那个适配器：

```typescript
declare const bus: Bus;
declare const carrierAdapter: Manageable; // name: "carrier-adapter"
declare const controlSecret: Buffer;

new ControlAgent(bus, carrierAdapter, controlSecret, new Set(["oncall@ops", "release-bot"])).start();

async function sendCommand(target: string, command: ControlCommand, operator: string): Promise<string> {
  const unsigned = {
    commandId: crypto.randomUUID(),
    target,
    issuedBy: operator,
    issuedAt: new Date().toISOString(),
    command,
  };
  const signature = createHmac("sha256", controlSecret).update(JSON.stringify(unsigned)).digest("hex");
  await bus.publish("control.commands", JSON.stringify({ ...unsigned, signature }));
  return unsigned.commandId; // watch control.status for this ID
}

await sendCommand("carrier-adapter", { kind: "pause" }, "oncall@ops");
```

当适配器暂停时，它会停止从它的输入队列中拉取消息，所以订单会安全地在代理中积累起来。当承运商恢复时，一个 `resume` 命令会排空积压。命令 ID 让控制台可以把每一个 `command-completed` 报告与导致它的那个请求匹配起来。注意，签名是按照固定的顺序在信封的字段上计算的，这之所以可行，是因为双方以同样的方式构建对象；一个生产版本会使用一种规范的序列化或者一种标准的令牌格式。

## 何时使用

- 你的集成解决方案跨越不同主机或网络上的许多组件，而代理是它们都能访问的唯一事物。
- 运维人员需要在运行时暂停、恢复、重新配置或检查组件，而无需重新部署。
- 你想远程地打开和关闭诸如[绕行](../绕行/)或[窃听器](../窃听器/)之类的诊断模式。
- 你需要来自那些不暴露 HTTP 端点的组件的心跳和统计数据。
- 你用[测试消息](../测试消息/)进行主动监控，并需要一个通道来报告结果。

## 何时不使用

- 你的所有组件都已经运行在一个带有管理 API 的平台上，例如 Kubernetes 或者一个托管的集成服务。使用那个平台的控制平面，而不是构建一个平行的控制平面。
- 你只需要健康检查和指标。基于拉取的[健康端点监控](../健康端点监控/)和标准的[应用指标](../应用指标/)更简单，也得到了工具更好的支持。
- 配置变更很少发生，并且可以等到一次部署。一个[功能开关](../功能开关/)服务或者重新部署更容易审计。
- 你无法妥善地保护控制通道。一个未经身份验证的控制总线，对于任何拥有代理访问权限的人来说，都是一个远程的“关闭一切”按钮。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一种统一的方式来管理异构的、分布式的组件 | 每一个组件都需要一个控制代理，这是需要构建和测试的额外代码 |
| 在代理所能到达的任何地方都能工作，包括跨越防火墙 | 总线是一个高价值的目标；它需要强有力的身份验证和审计 |
| 让管理流量远离业务通道 | 如果代理本身宕机了，你会同时失去数据和控制 |
| 异步：命令和状态可以挺过短暂的断开连接 | 异步命令让确认变得复杂；你必须对结果进行关联 |
| 心跳、统计数据和测试结果的天然归宿 | 与现代的平台控制平面和可观测性栈存在重叠 |

核心矛盾在于覆盖范围与独立性之间。依托现有的消息基础设施，让控制总线免费地覆盖到每一个组件，但这也意味着管理系统与它所管理的东西同命运。当代理过载时，控制通道可能恰恰在你需要它们的时候变得缓慢。通过单独的队列或者一个单独的虚拟主机、在代理支持的地方为控制消息设置优先级，以及为代理本身就是问题的情况准备一条后备路径（一个平台 API 或直接访问），来缓解这个问题。

## 实现要点

- **进行分离，而不仅仅是打标签。** 为控制流量使用不同的通道或者一个不同的虚拟主机，使数据通道上的积压和配额不会影响它。
- **让命令是幂等的并且会过期。** 一个在“恢复”之后才到达的迟到的“暂停”可能比没有命令更糟糕。包含一个签发时间，拒绝陈旧的命令，并给每一个命令一个 ID，使重试变得无害。
- **进行身份验证、授权和审计。** 对命令进行签名或身份验证，限制谁可以发出哪些种类的命令，并把每一个命令及其结果记录到一个持久的存储中。
- **对于状态，优先采用拉取加推送。** 周期性的心跳可以检测到无声的死亡；按需的 `report-stats` 命令在运维人员询问时给出最新的数字。
- **留意缺失的心跳。** 监控者必须对一个停止报告的组件发出告警，而不仅仅是对故障报告发出告警。
- **桥接到现代工具。** 把来自状态通道的统计数据发布到你的指标系统中，而不是从头构建仪表盘。

## 已知应用

- Spring Integration 提供了一个控制总线端点，它接受命令消息以调用 Bean 上的管理操作，例如启动和停止端点，并与 [Java 管理扩展](https://en.wikipedia.org/wiki/Java_Management_Extensions)（JMX）集成。
- Apache Camel 的 Control Bus 组件让消息可以启动、停止、挂起和恢复路由，并查询路由的状态和统计数据。
- Hohpe 和 Woolf 的书通过给它的 Loan Broker 示例加上一个管理控制台来演示这个模式。

## 相关模式

- [消息总线](../消息总线/)：应用程序数据的共享基础设施；控制总线是一条用于管理的平行总线。
- [绕行](../绕行/)：一个通过控制总线切换路径的路由器。
- [窃听器](../窃听器/)：常常通过控制命令来启用或禁用。
- [测试消息](../测试消息/)：其结果在控制总线上报告的合成流量。
- [通道清除器](../通道清除器/)：一项常常通过总线触发的管理操作。
- [健康端点监控](../健康端点监控/)：观察健康状况的、基于拉取的、面向 HTTP 的方式。
- [应用指标](../应用指标/)：来自总线的状态通常最终去往的地方。
- [功能开关](../功能开关/)：针对应用程序行为而不是集成组件的运行时配置。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。第 11 章“System Management”介绍了 Control Bus。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“Control Bus”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe 和 Bobby Woolf，“Introduction to System Management”，enterpriseintegrationpatterns.com。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Spring Integration 参考文档，“Control Bus”。<https://docs.spring.io/spring-integration/reference/control-bus.html>
- Spring Integration 参考文档，“JMX Support”。<https://docs.spring.io/spring-integration/reference/jmx.html>
- Apache Camel 文档，“Control Bus”组件。<https://camel.apache.org/components/latest/controlbus-component.html>
- Wikipedia，“Control plane”。<https://en.wikipedia.org/wiki/Control_plane>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。讲述了生产系统的控制平面和运维控制。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
