---
title: 微内核架构
slug: 微内核架构
category: architecture
kind: pattern
summary: 保留一个只提供必要机制的小而稳定的核心，并以插件模块的形式交付特性，由核心通过一份固定的契约来发现、加载和调用它们。
aliases:
  - 微内核
  - 插件架构
  - Microkernel
  - Plug-in architecture
tags:
  - posa
  - extensibility
  - plug-ins
  - modularity
related:
  - 插件模式
  - 组件配置器模式
  - 扩展接口模式
  - 反射架构
  - 分层架构
  - 开闭原则
  - 规则引擎
  - 代理者模式
---
# 微内核架构

## 概要

微内核架构把一个系统拆分为一个最小化的核心和一组插件模块。核心提供每一个特性都需要的少数几种机制（注册、生命周期、通信、共享服务），除此之外什么也不提供；插件提供实际的特性，并通过一份已发布的、带版本的契约与核心交谈。你通过增加、移除或替换插件来扩展或定制系统，而不是通过编辑核心。

## 别名

微内核、插件架构。Mark Richards 和 Neal Ford 把“微内核架构”用于应用程序层面的风格；这个名字来自操作系统，在那里，一个[微内核](https://en.wikipedia.org/wiki/Microkernel)只把调度、内存和消息传递保留在内核中，而把驱动程序和文件系统作为单独的服务器来运行。

## 意图

通过把一个最小化的功能核心与扩展的功能以及特定于客户的部分分离开来，让一个系统能够适应不断变化的需求以及许多种部署变体，使每一部分都可以按照自己的时间表演进。

## 问题

设想一家零售商的订单履约服务，它通过好几家承运商发货。第一个版本支持一家承运商，它的 API 调用被直接写进了结账流程。然后来了第二家承运商，然后是一家在两座城市提供当日达的区域快递，然后是一家负责大件商品的货运代理。每一次集成都给费率报价函数增加了它自己的分支、它自己的面单格式、它自己的错误处理，以及它自己的配置键。

现在，核心的物流逻辑（挑选最便宜的合格选项，预订它，存储追踪单号）被埋在了四个承运商集成之中。对区域快递的一次缺陷修复，需要发布整个服务。一个想要自己的承运商集成的合作伙伴，不得不分叉这个代码库。针对最便宜选项规则的测试，要为每一家承运商启动模拟对象，因为它们全都被连接进了一个函数。

经常变化的东西（承运商）和很少变化的东西（选择和预订一次发货的规则）住在同一份代码中。这个系统需要一条让新的承运商可以插入的接缝。

## 背景与制约因素

- **特性因客户、市场或部署而异。** 一个核心产品以许多种配置被销售或部署。
- **核心必须保持稳定。** 插件来来去去；它们所依赖的契约则不应当如此。
- **第三方可能会编写扩展。** 你无法审查它们的代码，也无法把它与你的代码一起重新编译。
- **失败必须被遏制。** 一个出了问题的插件不应当拖垮整个系统。
- **核心太小会把复杂性推向外部。** 如果核心提供的东西太少，每一个插件都会重新实现日志记录、配置和重试。
- **核心太大则违背了初衷。** 每一个被加入核心的特性，都让它更难修改，也更难进行版本控制。

## 解决方案

把系统划分为一个核心和若干插件，并让它们之间的边界成为一份显式的契约。

POSA1 用五个参与者描述了操作系统风格的版本：

- **微内核**：提供核心的机制，例如通信、资源处理和插件管理。
- **内部服务器**：用依赖于平台的功能来扩展微内核，例如设备驱动程序。只有微内核会调用它们。
- **外部服务器**：使用微内核来实现系统的某种特定视图，有时被称为一种“个性”。不同的外部服务器可以在同一个核心之上提供不同的 API。
- **适配器**：把外部服务器对客户端隐藏起来，使客户端看到一个稳定的接口。
- **客户端**：通过适配器使用服务的应用程序。

应用程序层面的系统通常把它简化为 Richards 和 Ford 所描述的两种角色：

- **核心系统**：运行系统所需的最少逻辑，加上一个插件注册表以及插件所要实现的契约。
- **插件模块**：实现契约的独立组件，包含专门化的处理，并且在理想情况下彼此之间没有依赖。

契约是这个设计的核心。它规定了一个插件必须提供什么，核心作为回报提供什么服务，以及版本如何协商。插件通过一个注册表来发现：一个配置文件、一次目录扫描、一份包清单，或者在启动时进行的显式注册。

## 结构

```mermaid
flowchart LR
    Client[Checkout service] --> Core
    subgraph Core["Core system (fulfillment kernel)"]
        Registry[Plug-in registry]
        Contract[[Carrier contract v2]]
        Services[Core services: config, logging]
    end
    Registry --> P1[Parcel carrier plug-in]
    Registry --> P2[Same-day courier plug-in]
    Registry --> P3[Freight plug-in]
    P1 -. implements .-> Contract
    P2 -. implements .-> Contract
    P3 -. implements .-> Contract
    P1 -. uses .-> Services
```

客户端只会调用核心。在启动时，核心加载插件清单，检查每一个插件所针对的契约版本是否是它所支持的，用一个指向核心服务的句柄激活它，并把它记录在注册表中。当客户端请求物流报价时，核心把请求分发给每一个能够处理这次发货的插件，隔离任何失败或超时的插件，并对结果应用核心规则（最便宜的合格报价）。

## 示例

核心定义了契约以及它所提供的服务。插件在激活时接收这些服务，所以它们从不导入核心的内部。

```typescript
// contract.ts: the only module plug-ins may import.
export const CARRIER_API_VERSION = 2;

export interface Shipment {
  orderId: string;
  destinationPostalCode: string;
  destinationCountry: string;
  weightGrams: number;
  declaredValueCents: number;
}

export interface Quote {
  carrierId: string;
  serviceLevel: "standard" | "express" | "same-day" | "freight";
  priceCents: number;
  estimatedDays: number;
}

export interface CoreServices {
  config(key: string): string | undefined;
  log(level: "info" | "warn" | "error", message: string, fields?: Record<string, unknown>): void;
}

export interface CarrierPlugin {
  readonly carrierId: string;
  supports(shipment: Shipment): boolean;
  quote(shipment: Shipment, signal: AbortSignal): Promise<Quote[]>;
  book(shipment: Shipment, quote: Quote): Promise<{ trackingNumber: string }>;
}

export interface PluginManifest {
  name: string;
  apiVersion: number;
  activate(services: CoreServices): CarrierPlugin | Promise<CarrierPlugin>;
}
```

```typescript
// kernel.ts: the core system.
import { CARRIER_API_VERSION, type CarrierPlugin, type CoreServices, type PluginManifest, type Quote, type Shipment } from "./contract.js";

export class FulfillmentKernel {
  private readonly plugins = new Map<string, CarrierPlugin>();

  constructor(private readonly services: CoreServices, private readonly quoteTimeoutMs = 1_500) {}

  async register(manifest: PluginManifest): Promise<void> {
    if (manifest.apiVersion !== CARRIER_API_VERSION) {
      this.services.log("warn", "plug-in skipped: incompatible contract", { name: manifest.name, apiVersion: manifest.apiVersion });
      return;
    }
    const plugin = await manifest.activate(this.services);
    if (this.plugins.has(plugin.carrierId)) throw new Error(`Duplicate carrier id: ${plugin.carrierId}`);
    this.plugins.set(plugin.carrierId, plugin);
    this.services.log("info", "plug-in registered", { name: manifest.name, carrierId: plugin.carrierId });
  }

  async quotes(shipment: Shipment): Promise<Quote[]> {
    const eligible = [...this.plugins.values()].filter((p) => p.supports(shipment));
    const results = await Promise.allSettled(
      eligible.map((p) => p.quote(shipment, AbortSignal.timeout(this.quoteTimeoutMs))),
    );
    return results.flatMap((result, i) => {
      if (result.status === "fulfilled") return result.value;
      // One misbehaving plug-in must not break checkout.
      this.services.log("error", "quote failed", { carrierId: eligible[i]!.carrierId, reason: String(result.reason) });
      return [];
    });
  }

  async shipCheapest(shipment: Shipment): Promise<{ quote: Quote; trackingNumber: string }> {
    const [best] = (await this.quotes(shipment)).sort((a, b) => a.priceCents - b.priceCents);
    if (!best) throw new Error(`No carrier can ship order ${shipment.orderId}`);
    const { trackingNumber } = await this.plugins.get(best.carrierId)!.book(shipment, best);
    return { quote: best, trackingNumber };
  }
}
```

一个插件是一个单独的模块，可能是一个单独的包，它导出一份清单：

```typescript
// plugins/same-day-courier.ts
import { CARRIER_API_VERSION, type PluginManifest } from "../contract.js";

const SERVED_PREFIXES = ["941", "100"]; // San Francisco and Manhattan ZIP prefixes

export const manifest: PluginManifest = {
  name: "same-day-courier",
  apiVersion: CARRIER_API_VERSION,
  activate(services) {
    const baseUrl = services.config("SAME_DAY_COURIER_URL") ?? "https://api.courier.example.com";
    return {
      carrierId: "same-day-courier",
      supports: (s) => s.destinationCountry === "US" && SERVED_PREFIXES.some((p) => s.destinationPostalCode.startsWith(p)) && s.weightGrams <= 10_000,
      async quote(s, signal) {
        const res = await fetch(`${baseUrl}/v1/rates?zip=${s.destinationPostalCode}&grams=${s.weightGrams}`, { signal });
        if (!res.ok) throw new Error(`courier rates returned ${res.status}`);
        const { cents } = (await res.json()) as { cents: number };
        return [{ carrierId: "same-day-courier", serviceLevel: "same-day", priceCents: cents, estimatedDays: 0 }];
      },
      async book(s) {
        const res = await fetch(`${baseUrl}/v1/bookings`, { method: "POST", body: JSON.stringify({ orderId: s.orderId }) });
        if (!res.ok) throw new Error(`courier booking returned ${res.status}`);
        return (await res.json()) as { trackingNumber: string };
      },
    };
  },
};
```

在启动时，宿主从配置中读取已启用插件的列表，并动态地加载它们：

```typescript
import { FulfillmentKernel } from "./kernel.js";
import type { PluginManifest } from "./contract.js";

const services = {
  config: (key: string) => process.env[key],
  log: (level: string, message: string, fields?: Record<string, unknown>) => console.log(JSON.stringify({ level, message, ...fields })),
};

const kernel = new FulfillmentKernel(services);
const enabled = (process.env.CARRIER_PLUGINS ?? "parcel-carrier,same-day-courier").split(",");

for (const name of enabled) {
  const { manifest } = (await import(`./plugins/${name}.js`)) as { manifest: PluginManifest };
  await kernel.register(manifest);
}

const result = await kernel.shipCheapest({
  orderId: "ord_7781", destinationPostalCode: "94107", destinationCountry: "US", weightGrams: 1_200, declaredValueCents: 4_900,
});
console.log(`Booked ${result.quote.carrierId}, tracking ${result.trackingNumber}`);
```

（这里的宿主运行在 Node.js 上，由它提供 `process.env`。）一家新的承运商就是一个新文件加上一次配置改动。内核的最便宜报价规则只需针对伪造的插件测试一次。

## 何时使用

- 一个产品以许多种变体（按客户、按国家、按版本）进行部署，而这些变体在一些定义明确的领域中有所不同。
- 第三方或其他团队需要在无法访问其源代码的情况下扩展这个产品。
- 可变的部分可以用一份稳定的契约来描述：“一家承运商”、“一种文件格式”、“一套税务规则”、“一个语言服务器”。
- 你希望独立于核心来发布扩展并为它们标注版本。
- 类似产品的应用程序，例如 IDE、浏览器、设计工具和工作流引擎，在那里可扩展性是一项用户愿意为之付费的特性。

## 何时不使用

- 系统只有一种部署和一个团队，而这些“插件”总是会一起发布。普通的模块和接口能以更少的机制给你同样的接缝。
- 你还说不出扩展点是什么。一份设计得过早的契约会冻结错误的抽象。
- 插件需要对彼此的数据进行深入而频繁的访问。这会把注册表变成一个依赖枢纽，并让契约变得有漏洞。
- 你需要每一部分在不同的机器上独立地扩展或部署。那是[微服务架构](../微服务架构/)关心的问题；一个微内核通常是一个可部署单元。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新特性以插件的形式到来，而无需触及核心 | 契约的设计很困难，而修改它会破坏每一个插件 |
| 特定于客户的变体只是配置，而不是分叉 | 动态加载和版本检查增加了启动时的复杂性 |
| 插件可以被独立地开发、测试和发布 | 插件通常共享一个进程，所以在没有沙箱的情况下隔离是有限的 |
| 一个小的核心更容易理解、保障安全并保持稳定 | 跨插件的特性（一个插件需要另一个插件）很别扭 |
| 失败可以按插件被遏制 | 间接以及通过核心进行的分发可能会损害性能 |

核心矛盾在于核心的大小。你加入核心的每一项服务，都为插件作者节省了力气，也让核心更难保持稳定。你留在核心之外的每一项服务，都让核心保持小巧，却把重复推给了插件。一条好的规则是：只有当大多数插件都需要某项能力、并且它不太可能变化时，才把它放进核心，并从第一个版本开始就显式地为契约标注版本。

## 实现要点

- **为契约标注版本。** 在每一份清单中放入一个 API 版本，并拒绝或适配不匹配的情况。在迁移期间至少支持一个以前的版本。
- **把服务传进去，不要让插件导入核心。** 把一个 `CoreServices` 对象交给 `activate`，让依赖只指向契约，这就是在系统尺度上应用的[依赖倒置原则](../依赖倒置原则/)。
- **遏制失败。** 像示例中那样使用超时和 `Promise.allSettled`。对于不受信任的插件，在一个单独的进程、工作线程或沙箱中运行它们，并通过消息进行交谈。
- **让插件保持独立。** 如果两个插件必须协作，就让协作经过一份由核心定义的契约。
- **生命周期很重要。** 许多系统需要 `activate`、`deactivate`，有时还需要热重载；关于那个动态的部分，参见[组件配置器模式](../组件配置器模式/)。
- **与插件模式（PoEAA）区分开来。** Martin Fowler 的[插件模式](../插件模式/)关乎在链接时通过配置选择一个接口的某一个实现。微内核则是一种围绕一个核心和许多扩展的、整个系统的结构。

## 已知应用

- 诸如 Mach、QNX 和 L4 家族之类的操作系统保留了一个最小化的内核，并在用户空间中运行驱动程序和服务。
- Eclipse IDE 构建在一个 OSGi 运行时之上，在那里几乎每一个特性，包括 Java 工具，都是一个插件包。
- Visual Studio Code 保留了一个紧凑的编辑器核心，并通过运行在一个单独的扩展宿主进程中的扩展来交付语言支持和工具。
- 网页浏览器暴露了扩展 API，让第三方可以在不修改浏览器的情况下增加行为。
- 诸如 webpack 和 ESLint 之类的构建工具，围绕一个核心引擎加上插件和规则来组织。

## 相关模式

- [插件模式](../插件模式/)：通过配置选择一个实现的更小的对象层面的模式；一个微内核会使用许多插件。
- [组件配置器模式](../组件配置器模式/)：增加了组件在运行时的加载、卸载和重新配置。
- [扩展接口模式](../扩展接口模式/)：让一个组件暴露好几个带版本的接口，这有助于演进一份插件契约。
- [反射架构](../反射架构/)：POSA1 中针对可适应系统的另一个模式，它通过元对象、而不是插件来改变行为。
- [分层架构](../分层架构/)：常常在核心内部使用，并且在如何处理变化上形成了对比。
- [开闭原则](../开闭原则/)：微内核在整个系统的层面上所应用的原则。
- [规则引擎](../规则引擎/)：一种专门化的核心，在那里业务规则扮演着插件的角色。
- [代理者模式](../代理者模式/)：POSA1 中针对分布式通信的模式，当插件在进程之外运行时，有时会与微内核结合起来。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。微内核模式出现在可适应系统的部分。<https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1%3A+A+System+of+Patterns-p-9780471958697>
- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture: An Engineering Approach*，O'Reilly，2020 年。包含关于微内核架构风格的一章。<https://www.oreilly.com/library/view/fundamentals-of-software/9781492043447/>
- Mark Richards，*Software Architecture Patterns*，O'Reilly，2015 年。一份向许多应用开发者介绍了微内核风格的简短报告。
- Jochen Liedtke，“On µ-Kernel Construction”，*Proceedings of the 15th ACM Symposium on Operating Systems Principles*，1995 年。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。插件模式。
- Visual Studio Code，“Extension API”文档。<https://code.visualstudio.com/api>
- OSGi Working Group，OSGi 规范。<https://www.osgi.org/>
- Wikipedia，“Microkernel”。<https://en.wikipedia.org/wiki/Microkernel>
- Wikipedia，“Plug-in (computing)”。<https://en.wikipedia.org/wiki/Plug-in_(computing)>
