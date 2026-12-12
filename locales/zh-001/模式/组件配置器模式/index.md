---
title: 组件配置器模式
slug: 组件配置器模式
category: object-oriented-design
kind: pattern
summary: 让一个应用程序在运行时、在配置的驱动下链接、初始化、暂停、恢复和解除链接组件实现，而无需停止或重新构建应用程序。
aliases:
  - 服务配置器
  - Service Configurator
tags:
  - posa
  - dynamic-loading
  - runtime-reconfiguration
  - lifecycle
related:
  - 插件模式
  - 微内核架构
  - 扩展接口模式
  - 功能开关
  - 注册表
  - 依赖注入
  - 策略模式
---
# 组件配置器模式

## 概要

组件配置器为应用程序中每一个可替换的部分提供一个统一的生命周期接口（初始化、终结、暂停、恢复、报告），并让一个配置器负责在运行时根据一份配置脚本加载、启动、停止和卸载这些部分。运维人员可以在进程持续处理流量的同时，增加一个新的协议处理器、替换一个定价引擎，或者暂停一个行为异常的集成。它关注的是正在运行的组件的生命周期，这正是它与那些只在启动时选择一次实现的模式的区别所在。

## 别名

服务配置器（Service Configurator），这是 Douglas Schmidt 早期论文以及 ACE 工具包的 `ACE_Service_Config` 框架中使用的名字。

## 意图

让一个应用程序能够在运行时链接和解除链接它的组件实现，而无需修改、重新编译或静态地重新链接应用程序，并让组件能够被重新配置到不同的进程中，而无需关闭和重启正在运行的进程。这是对 *Pattern-Oriented Software Architecture, Volume 2*（POSA2）中所陈述意图的转述。

## 问题

设想一个通知网关，它为一个零售平台发送订单确认、发货更新和密码重置通知。它与一个电子邮件服务商、一个短信（SMS，Short Message Service）聚合商和一个移动推送服务通信。网关以一个长期运行的进程的形式运行，持有数千个打开的连接，以及一个在内存中等待重试的消息队列。

短信聚合商宣布了一个新的 API 版本，而业务方希望为一个新市场增加第二个短信聚合商。在当前的设计下，各个渠道是在 `main.ts` 中导入和构造的。每一次改变都意味着一次代码编辑、一次构建、一次部署和一次重启。除非有人记得先把内存中的重试队列排空，否则重启就会丢掉它，而在销售旺季，运维团队反正也有变更冻结，于是新市场的上线推迟了两周。

然后，某天晚上，推送服务开始返回错误，它的客户端库在重试时还泄漏内存。运维人员只想暂停推送渠道，让电子邮件和短信继续运行，并在供应商恢复之后再恢复它。除了部署一个注释掉该渠道的版本之外，没有任何办法做到这一点。

根本的问题在于，“这个进程中运行哪些组件，以及它们处于什么状态”这一决策是在构建时固定下来的，而需要改变它的人却是在运行时工作的。

## 背景与制约因素

- **长期运行的进程重启起来代价高昂。** 它们持有连接、缓存和进行中的工作；重启会损失可用性，有时还会损失数据。
- **运行哪些组件、使用什么设置，会在部署之后发生变化。** 新市场、供应商变更、事故和实验都要求这一点。
- **组件应当被独立地开发和发布。** 一个新的渠道不应要求重新构建网关。
- **运维人员需要无需代码的控制手段。** 一个配置文件、一条管理命令或者一个信号就应当足够了。
- **组件持有资源。** 加载一个组件必须正确地初始化它；卸载一个组件必须释放它的连接、定时器和内存。
- **统一的管理需要统一的接口。** 配置器不可能了解每一个组件的怪癖。
- **动态性有其风险。** 运行时的变更可能会让进程处于一个没有人测试过的状态，而动态加载可能会引入从未被放在一起评审过的代码。

## 解决方案

定义一个带有生命周期方法的组件接口，使配置器可以在任何组件上调用这些方法。把每一个具体组件打包成可以被动态加载的形式（一个共享库、一个 JavaScript 模块、一个 bundle）。把已加载的组件保存在一个存储库中。组件配置器读取配置指令，把它们与正在运行的内容进行比较，并加载、初始化、暂停、恢复、终结和卸载组件，使两者相符。

参与者包括：

- **组件（Component）**：统一的接口，通常是 `init(args)`、`fini()`、`suspend()`、`resume()` 和 `info()`。
- **具体组件（Concrete components）**：各个实现，每一个都被打包成可以动态加载的形式，并且不知道自己是如何被加载的。
- **组件存储库（Component repository）**：追踪已加载的组件及其状态，使它们可以被查找、管理和报告。
- **组件配置器（Component configurator）**：解释配置指令（用这些参数加载这个模块，移除那个模块，暂停另一个模块），并通过存储库驱动生命周期。
- **配置来源（Configuration source）**：一份由指令组成的脚本或文件，外加一个重新读取它的触发器（一个信号、一个文件监视器、一个管理接口）。

底层的机制是[动态加载](https://en.wikipedia.org/wiki/Dynamic_loading)：把新代码引入一个正在运行的进程，并且理想情况下还能再次移除它的能力。这个模式增加了生命周期纪律，让动态加载变得足够安全、可以投入使用。

## 结构

```mermaid
classDiagram
    class Component {
        <<interface>>
        +init(args) Promise
        +fini() Promise
        +suspend() Promise
        +resume() Promise
        +info() string
    }
    class EmailChannel
    class SmsChannel
    class PushChannel
    class ComponentRepository {
        +insert(name, component)
        +remove(name)
        +find(name) Component
        +all()
    }
    class ComponentConfigurator {
        +apply(directives) Promise
        +reload() Promise
    }
    Component <|.. EmailChannel
    Component <|.. SmsChannel
    Component <|.. PushChannel
    ComponentConfigurator --> ComponentRepository : manages
    ComponentRepository o--> Component : holds
    ComponentConfigurator ..> Component : loads dynamically and drives lifecycle
```

在启动时以及每一次收到重新加载信号时，配置器读取指令，计算出它与存储库当前内容之间的差异，并应用这些差异：它导入新的模块并调用 `init`，对被移除的模块调用 `fini`，并在只有状态发生变化的地方调用 `suspend` 或 `resume`。应用程序的其余部分在存储库中查找组件，从不直接导入它们。

## 示例

通知网关定义了一个带有五个生命周期方法的渠道组件。配置文件列出了要运行哪些渠道、来自哪个模块、使用什么参数，以及每一个是否处于活动状态。

```typescript
// component.ts
export interface Component {
  init(args: Record<string, string>): Promise<void>;
  fini(): Promise<void>;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  info(): string;
}

export interface NotificationChannel extends Component {
  send(to: string, subject: string, body: string): Promise<void>;
}

export type ComponentState = "active" | "suspended";

export interface Directive {
  name: string;
  module: string;                  // path or package specifier to import
  args: Record<string, string>;
  state: ComponentState;
}
```

一个具体组件就是一个普通的模块，它的默认导出是一个工厂。它拥有自己的资源，并在 `fini` 中释放它们：

```typescript
// channels/sms-aggregator.ts
import type { NotificationChannel } from "../component.js";

export default function create(): NotificationChannel {
  let endpoint = "";
  let apiKey = "";
  let paused = false;
  let controller = new AbortController();

  return {
    async init(args) {
      endpoint = args.endpoint ?? "";
      apiKey = args.apiKey ?? "";
      if (!endpoint || !apiKey) throw new Error("sms-aggregator requires endpoint and apiKey");
    },
    async fini() {
      controller.abort(); // cancel in-flight requests
    },
    async suspend() {
      paused = true;
    },
    async resume() {
      paused = false;
      controller = new AbortController();
    },
    info() {
      return `SMS via ${new URL(endpoint).host}${paused ? " (suspended)" : ""}`;
    },
    async send(to, _subject, body) {
      if (paused) throw new Error("sms channel is suspended");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ to, text: body }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`sms send failed: ${response.status}`);
    },
  };
}
```

存储库和配置器通过接口管理任何组件。配置器计算出期望的配置与正在运行的内容之间的差异，所以重新加载一个未改变的文件不会产生任何操作：

```typescript
// configurator.ts
import { readFile } from "node:fs/promises";
import type { Component, ComponentState, Directive } from "./component.js";

interface Entry { component: Component; directive: Directive; state: ComponentState }

export class ComponentRepository<C extends Component = Component> {
  private readonly entries = new Map<string, Entry>();

  find(name: string): C | undefined {
    const entry = this.entries.get(name);
    return entry?.state === "active" ? (entry.component as C) : undefined;
  }
  get(name: string): Entry | undefined { return this.entries.get(name); }
  set(name: string, entry: Entry): void { this.entries.set(name, entry); }
  delete(name: string): void { this.entries.delete(name); }
  names(): string[] { return [...this.entries.keys()]; }
  report(): string[] { return [...this.entries.values()].map((e) => e.component.info()); }
}

export class ComponentConfigurator {
  constructor(private readonly repository: ComponentRepository, private readonly configPath: string) {}

  async reload(): Promise<void> {
    const directives = JSON.parse(await readFile(this.configPath, "utf8")) as Directive[];
    await this.apply(directives);
  }

  async apply(directives: readonly Directive[]): Promise<void> {
    const wanted = new Map(directives.map((d) => [d.name, d]));

    for (const name of this.repository.names()) {
      const current = this.repository.get(name)!;
      const next = wanted.get(name);
      const changed = !next || next.module !== current.directive.module ||
        JSON.stringify(next.args) !== JSON.stringify(current.directive.args);
      if (changed) {
        await current.component.fini();
        this.repository.delete(name);
      }
    }

    for (const directive of directives) {
      const existing = this.repository.get(directive.name);
      if (!existing) {
        const loaded = (await import(directive.module)) as { default: () => Component };
        const component = loaded.default();
        await component.init(directive.args);
        if (directive.state === "suspended") await component.suspend();
        this.repository.set(directive.name, { component, directive, state: directive.state });
      } else if (existing.state !== directive.state) {
        await (directive.state === "suspended" ? existing.component.suspend() : existing.component.resume());
        this.repository.set(directive.name, { ...existing, directive, state: directive.state });
      }
    }
  }
}
```

把它们连接起来：网关在收到 `SIGHUP`（传统的 Unix 信号，意思是“重新读取你的配置”）时重新加载配置，并为每一条消息按名字查找渠道。

```typescript
// main.ts
import type { NotificationChannel } from "./component.js";
import { ComponentConfigurator, ComponentRepository } from "./configurator.js";

const channels = new ComponentRepository<NotificationChannel>();
const configurator = new ComponentConfigurator(channels, "/etc/notify/components.json");

await configurator.reload();
process.on("SIGHUP", () => {
  configurator.reload()
    .then(() => console.info("reconfigured:", channels.report()))
    .catch((error) => console.error("reconfiguration failed; keeping previous components", error));
});

export async function notify(channelName: string, to: string, subject: string, body: string): Promise<void> {
  const channel = channels.find(channelName);
  if (!channel) throw new Error(`channel ${channelName} is not active`);
  await channel.send(to, subject, body);
}
```

配置文件是纯粹的数据。为了在供应商发生事故期间暂停推送通知，运维人员把 `"state": "active"` 改为 `"suspended"` 并发送 `SIGHUP`；为了增加第二个短信聚合商，他们加上一个指向新安装模块的条目。

```json
[
  { "name": "email", "module": "./channels/email-provider.js", "args": { "region": "us-east" }, "state": "active" },
  { "name": "sms", "module": "./channels/sms-aggregator.js", "args": { "endpoint": "https://sms.example.com/v2/messages", "apiKey": "from-secret-store" }, "state": "active" },
  { "name": "push", "module": "./channels/push-service.js", "args": {}, "state": "suspended" }
]
```

一个诚实的提醒：JavaScript 运行时会缓存已导入的模块，所以这里的“解除链接”意味着终结组件并丢弃对它的引用。加载同一个模块文件的修改版本，通常需要一个新的模块说明符（例如，一个带版本号的路径）。使用 `dlclose` 的原生环境或者 OSGi 的类加载器能够真正地卸载代码；而大多数 JavaScript 宿主做不到。

## 何时使用

- 一个长期运行的进程必须在不重启的情况下改变它所运行的组件，或者改变它们的设置。
- 运维人员需要在事故期间暂停和恢复单个集成。
- 组件与宿主应用程序分开开发、分开管理版本、分开发布。
- 同一个宿主二进制文件以不同的配置部署（不同的站点、客户或硬件），而每一处都应当只加载它所需要的东西。
- 你在构建一个由第三方用服务来扩展的服务器框架或平台。

## 何时不使用

- 实现只在启动时选择一次，之后再也不变。更简单的[插件模式](../插件模式/)（或者普通的[依赖注入](../依赖注入/)）就足够了。
- 你的部署平台已经让重启变得廉价而安全（在负载均衡器之后进行滚动部署、无状态服务）。重新部署往往比实时重新配置更简单，也经过了更充分的测试。
- 你只需要开启和关闭某些代码路径。一个[功能开关](../功能开关/)无需加载或卸载代码就能切换行为。
- 安全规则禁止加载不属于经过评审和签名的发布版本的代码。
- 组件之间共享的状态如此之多，以至于要安全地终结其中一个，就必须协调所有组件。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需重启进程就能改变正在运行的组件 | 运行时的配置会成倍增加你必须测试的组合 |
| 统一的生命周期让管理和报告变得通用 | 每一个组件都必须正确地实现生命周期，包括资源清理 |
| 组件可以被独立地开发和发布 | 动态加载削弱了编译时检查，并让调试变得复杂 |
| 运维人员在事故期间获得了细粒度的控制 | 在某些平台上卸载代码并不可靠（模块缓存、残留的引用） |
| 无需重新构建就能为每个站点定制部署 | 一份错误的配置可能会破坏一个健康的进程；你需要校验和回滚 |

核心矛盾在于运行时的灵活性与可预测性之间。每一次重新配置都会产生一个任何构建流水线都从未见过的进程状态。当重启确实代价高昂、变更确实频繁时，这个模式才物有所值；否则，不可变的部署更容易推理。如果你采用它，就要在应用配置之前先校验它，尽可能以原子的方式应用变更，并记录每一次生命周期的转换。

## 实现要点

- **先校验，再应用。** 先解析和校验整份配置，并在终结旧模块之前先加载新模块，这样一个拼写错误就不会让你连一个短信渠道都没有。
- **在终结之前先让组件静默下来。** 一个正在被移除的组件可能还有进行中的工作。先暂停它，等待进行中的操作排空，然后再调用 `fini`。
- **串行化重新配置。** 两次相互重叠的重新加载可能会发生竞争；把它们排队，或者拒绝第二次。
- **让 `info` 保持有用。** 每个组件一行状态信息，通过一个管理接口暴露出来，这就是运维人员了解实际在运行什么的方式。
- **为模块路径加上版本号。** 因为 JavaScript 会缓存模块，所以要从带版本号的路径加载新版本，并在旧版本不再被引用之后把它们当作垃圾。
- **决定组件之间是否可以相互依赖。** 如果可以，配置器就必须为初始化和终结排序；POSA2 把这一点作为这个模式的一个难点来讨论。
- **测试生命周期，而不仅仅是行为。** 对于每一个组件，测试用错误的参数调用 `init`、在发送期间调用 `suspend`，以及调用 `fini` 之后进行垃圾回收的情形。

## 已知应用

- ACE 的服务配置器框架（`ACE_Service_Config`），它读取带有 `dynamic`、`remove`、`suspend` 和 `resume` 指令的 `svc.conf` 文件；POSA2 以它为基础提出了这个模式。
- OSGi 框架，其中的 bundle 在运行时经历安装、启动、停止、更新和卸载。
- Linux 可加载内核模块，在内核运行期间用 `modprobe` 和 `rmmod` 加载和移除。
- Windows 服务控制，其中服务控制管理器（Service Control Manager）通过一个统一的控制接口启动、停止、暂停和继续服务；POSA2 把它列为一个已知应用。
- Unix 的 `inetd` 超级服务器，它在收到 `SIGHUP` 时读取配置，并按需启动服务。

## 相关模式

- [插件模式](../插件模式/)：根据配置选择一个实现，通常在启动时选择一次；组件配置器模式增加了运行时的生命周期控制。
- [微内核架构](../微内核架构/)：一个由内部和外部服务器扩展的最小核心；组件配置器模式是管理这些服务器的一种自然方式。
- [扩展接口模式](../扩展接口模式/)：让一个已加载的组件暴露多个接口，使客户端能够发现一个新配置的组件提供了什么。
- [功能开关](../功能开关/)：在运行时切换行为而无需加载代码；常常是一种更轻量的替代方案。
- [注册表](../注册表/)：组件存储库就是一个正在运行的组件的注册表。
- [依赖注入](../依赖注入/)：在启动时连接各个实现；组件配置器模式则在运行期间重新连接它们。
- [策略模式](../策略模式/)：一个被配置的组件常常为使用它的代码扮演策略的角色。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。组件配置器模式的权威描述。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt 和 Stephen D. Huston，*C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*，Addison-Wesley，2003 年。深入讲解了 ACE 服务配置器框架。
- The ADAPTIVE Communication Environment（ACE）。<https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。关于更简单的、在启动时使用的插件模式。<https://martinfowler.com/eaaCatalog/plugin.html>
- Wikipedia，“Dynamic loading”。<https://en.wikipedia.org/wiki/Dynamic_loading>
- Wikipedia，“OSGi”。<https://en.wikipedia.org/wiki/OSGi>
- Wikipedia，“Loadable kernel module”。<https://en.wikipedia.org/wiki/Loadable_kernel_module>
