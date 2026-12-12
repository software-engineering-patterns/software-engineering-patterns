---
title: 插件模式
slug: 插件模式
category: object-oriented-design
kind: pattern
summary: 在启动时根据配置来选择应用程序使用某个接口的哪一个实现，而不是在针对该接口编译的代码中把这个选择写死。
aliases:
  - 插件
  - 外挂
  - Plug-in
tags:
  - poeaa
  - configuration
  - extensibility
  - dependency-management
related:
  - 分离接口
  - 服务定位器模式
  - 依赖注入
  - 组件配置器模式
  - 微内核架构
  - 策略模式
  - 服务桩
  - 注册表
---
# 插件模式

## 概要

插件模式在配置期间、而不是在编译期间，把一个实现链接到一个接口上。代码只依赖于一个接口（一个[分离接口](../分离接口/)）；一个小工厂在启动时读取配置，加载配置中指定的实现，并把它交出去。于是，同一个构建产物可以在生产环境中使用真实的税务引擎，在测试中使用一个桩，在另一个国家使用一个地区性的引擎，而无需任何人编辑计算发票的代码。同样的思想放大之后，就是编辑器、构建工具和浏览器让第三方增加功能的方式。

## 别名

插件（Plug-in）。在更大的系统中，同样的机制被称为扩展（extension）、附加组件（add-on）或模块（module），而整体的设计则被称为“插件架构”。

## 意图

在配置期间而不是编译期间链接类，使一个接口背后的实现可以因环境、部署或客户而异，而无需修改或重新构建使用它的代码。第一句话是 Martin Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中的一句话描述。

## 问题

设想一家在美国、欧盟和加拿大销售软件的公司的开票服务。发票需要计算销售税或增值税（VAT，value-added tax）。在生产环境中，服务调用一个商业税务引擎。开发者在自己的笔记本电脑上没有这个引擎的凭据。测试套件需要可以预测的税额。而加拿大子公司根据其会计师的要求，使用的是一家完全不同的税务服务商。

第一次尝试把选择放在了代码里：

```typescript
const tax =
  process.env.NODE_ENV === "test" ? new FixedRateTax(0.1)
  : process.env.REGION === "ca" ? new CanadianTaxProvider(process.env.CA_TAX_KEY!)
  : new CommercialTaxEngine(process.env.TAX_ENGINE_URL!, process.env.TAX_ENGINE_KEY!);
```

这个条件判断很快就出现在了开票服务、报价生成器和退款计算器中。无论是否用到，生产环境的打包产物都会导入测试桩和每一家服务商的 SDK。为澳大利亚增加第四家服务商，意味着要编辑并重新部署全部三个服务。而现在每一个服务在编译时都依赖于每一个实现，这恰恰是接口本应消除的耦合。

使用税额计算的代码应当只知道接口，别的什么都不知道。总得有人来挑选实现，但这个人应当是部署，而不是开票逻辑。

## 背景与制约因素

- **代码应当依赖于抽象。** 导入某个特定服务商的业务逻辑很难测试，也很难修改，正如[依赖倒置原则](../依赖倒置原则/)所说的那样。
- **不同的环境需要不同的实现。** 生产、预发布、本地开发、测试以及各个地区，很少会意见一致。
- **实现带有沉重的或私有的依赖。** SDK、凭据和原生库应当只在使用它们的地方被加载。
- **配置比代码变化得更快。** 切换服务商应当是一项部署设置，而不是一个拉取请求。
- **第三方可能会提供实现。** 合作伙伴、客户或其他团队可能希望在无法访问你的源代码的情况下，提供他们自己的实现。
- **[后期绑定](https://en.wikipedia.org/wiki/Late_binding)会失去编译时检查。** 如果实现是在一个文件中指定的，编译器就无法验证它是否存在，或者是否与接口相符。

## 解决方案

把接口定义在一个不依赖于任何实现的地方。把每一个实现写在它自己的模块中。创建一个插件工厂，它在启动时读取该接口的配置条目，加载指定的实现，检查它是否满足接口，并返回一个实例。所有需要这项服务的代码都向工厂请求（或者从向工厂请求的那一方接收实例），并且从不指名任何具体类。

参与者包括：

- **分离接口（Separated interface）**：契约，例如 `TaxCalculator`，定义在一个由实现依赖、而不是反过来依赖实现的包中。
- **插件实现（Plugin implementations）**：实现该接口的模块，每一个都可能带有自己的依赖。
- **配置（Configuration）**：一个文件、环境变量或服务，它为当前环境把接口映射到一个实现上。
- **插件工厂（Plugin factory）**：读取配置，加载并校验实现，然后构造它。Fowler 指出，它通常是一个由许多接口共享的、单一的、可复用的机制。
- **客户端（Clients）**：使用接口、并且不知道自己得到的是哪一个实现的代码。

绑定只在配置时发生一次，这在实践中意味着在启动时。这让插件模式区别于[组件配置器模式](../组件配置器模式/)，后者管理的是在进程运行期间来来去去的组件；也区别于[策略模式](../策略模式/)，在那里是代码自己在它已经知道的几种变体中进行选择。

## 结构

```mermaid
classDiagram
    class TaxCalculator {
        <<interface>>
        +calculate(invoice) Promise~TaxResult~
    }
    class CommercialTaxEngine
    class CanadianTaxProvider
    class FixedRateTax
    class PluginFactory {
        +get(key) Promise~T~
    }
    class PluginConfig {
        tax: module path and options
    }
    class InvoiceService {
        +issue(draft) Promise~Invoice~
    }
    TaxCalculator <|.. CommercialTaxEngine
    TaxCalculator <|.. CanadianTaxProvider
    TaxCalculator <|.. FixedRateTax
    PluginFactory ..> PluginConfig : reads
    PluginFactory ..> TaxCalculator : loads implementation of
    InvoiceService --> TaxCalculator : uses
```

`InvoiceService` 只指向 `TaxCalculator` 接口。插件工厂读取当前环境的配置，导入它所指定的模块，并返回一个类型为 `TaxCalculator` 的实例。开票代码没有引用三个实现中的任何一个，所以每一次部署都恰好只加载其中一个。

## 示例

分离接口住在它自己的小模块中。实现导入它；它不从实现中导入任何东西。

```typescript
// tax/tax-calculator.ts
export interface InvoiceLine {
  sku: string;
  description: string;
  amountCents: number;
  taxCode: string; // for example "SAAS" or "PROFESSIONAL_SERVICES"
}

export interface TaxableInvoice {
  customerCountry: string;
  customerRegion?: string;
  customerTaxId?: string;
  lines: readonly InvoiceLine[];
}

export interface TaxResult {
  totalTaxCents: number;
  lines: readonly { sku: string; rate: number; taxCents: number }[];
}

export interface TaxCalculator {
  calculate(invoice: TaxableInvoice): Promise<TaxResult>;
}

/** Every tax plugin module default-exports a factory with this shape. */
export type TaxPluginFactory = (options: Record<string, string>) => TaxCalculator;
```

两个实现，各自位于自己的模块中。测试插件微不足道；生产插件包装了一个 HTTP API，并拥有自己的凭据。

```typescript
// tax/plugins/fixed-rate.ts
import type { TaxPluginFactory } from "../tax-calculator.js";

const create: TaxPluginFactory = (options) => {
  const rate = Number(options.rate ?? "0.1");
  return {
    async calculate(invoice) {
      const lines = invoice.lines.map((l) => ({ sku: l.sku, rate, taxCents: Math.round(l.amountCents * rate) }));
      return { totalTaxCents: lines.reduce((sum, l) => sum + l.taxCents, 0), lines };
    },
  };
};
export default create;
```

```typescript
// tax/plugins/commercial-engine.ts
import type { TaxPluginFactory, TaxResult } from "../tax-calculator.js";

const create: TaxPluginFactory = ({ baseUrl, apiKeyEnv }) => {
  const apiKey = process.env[apiKeyEnv ?? ""];
  if (!baseUrl || !apiKey) throw new Error("commercial-engine plugin needs baseUrl and an API key");

  return {
    async calculate(invoice) {
      const response = await fetch(new URL("/v1/calculations", baseUrl), {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify(invoice),
        signal: AbortSignal.timeout(3_000),
      });
      if (!response.ok) throw new Error(`tax engine returned ${response.status}`);
      return (await response.json()) as TaxResult;
    },
  };
};
export default create;
```

插件工厂是通用的：它知道如何读取配置、导入一个模块、校验它，以及缓存实例。它对税务一无所知。

```typescript
// plugins/plugin-factory.ts
import { readFile } from "node:fs/promises";

interface PluginEntry { module: string; options?: Record<string, string> }
type PluginConfig = Record<string, PluginEntry>;

export class PluginFactory {
  private readonly instances = new Map<string, Promise<unknown>>();

  private constructor(private readonly config: PluginConfig) {}

  static async fromFile(path: string): Promise<PluginFactory> {
    return new PluginFactory(JSON.parse(await readFile(path, "utf8")) as PluginConfig);
  }

  get<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    let instance = this.instances.get(key);
    if (!instance) {
      instance = this.load(key, isValid);
      this.instances.set(key, instance);
    }
    return instance as Promise<T>;
  }

  private async load<T>(key: string, isValid: (candidate: unknown) => candidate is T): Promise<T> {
    const entry = this.config[key];
    if (!entry) throw new Error(`No plugin configured for "${key}"`);

    const mod = (await import(entry.module)) as { default?: unknown };
    if (typeof mod.default !== "function") {
      throw new Error(`Plugin module ${entry.module} must default-export a factory function`);
    }
    const instance: unknown = mod.default(entry.options ?? {});
    if (!isValid(instance)) {
      throw new Error(`Plugin ${entry.module} does not implement the "${key}" interface`);
    }
    return instance;
  }
}
```

每个环境都有自己的配置文件，由部署来选择。生产环境使用商业引擎；测试使用固定税率。

```json
{
  "tax": {
    "module": "./tax/plugins/commercial-engine.js",
    "options": { "baseUrl": "https://tax-engine.example.com", "apiKeyEnv": "TAX_ENGINE_KEY" }
  }
}
```

启动时向工厂请求一次，并把结果传给需要它的服务。开票服务是一个普通的类，它在构造函数中接收一个 `TaxCalculator`：

```typescript
// main.ts
import type { TaxCalculator, TaxableInvoice } from "./tax/tax-calculator.js";
import { PluginFactory } from "./plugins/plugin-factory.js";

const isTaxCalculator = (c: unknown): c is TaxCalculator =>
  typeof c === "object" && c !== null && typeof (c as TaxCalculator).calculate === "function";

class InvoiceService {
  constructor(private readonly tax: TaxCalculator) {}

  async issue(draft: TaxableInvoice & { customerId: string }) {
    const subtotal = draft.lines.reduce((sum, l) => sum + l.amountCents, 0);
    const tax = await this.tax.calculate(draft);
    return { customerId: draft.customerId, subtotalCents: subtotal, taxCents: tax.totalTaxCents, totalCents: subtotal + tax.totalTaxCents };
  }
}

const plugins = await PluginFactory.fromFile(process.env.PLUGIN_CONFIG ?? "./config/plugins.production.json");
const invoices = new InvoiceService(await plugins.get("tax", isTaxCalculator));

const invoice = await invoices.issue({
  customerId: "cus_311",
  customerCountry: "US",
  customerRegion: "WA",
  lines: [{ sku: "PLAN-TEAM", description: "Team plan, annual", amountCents: 120_000, taxCode: "SAAS" }],
});
console.log(invoice.totalCents);
```

增加澳大利亚的服务商，现在只需要一个新模块，外加一份用于那次部署的配置文件。开票服务、报价生成器和退款计算器都不需要改变，而美国的生产环境打包产物永远不会加载澳大利亚的 SDK。

## 何时使用

- 一个接口背后的实现取决于环境：生产、预发布、本地开发、测试或地区。
- 实现会引入沉重的、需要许可证的或特定于平台的依赖，它们应当只在需要的地方加载。
- 运维人员应当能够通过配置切换实现，而无需修改代码。
- 第三方或其他团队为你发布的接口提供实现，就像在编辑器、构建工具或支付平台中那样。
- 你希望测试针对一个由配置选择的[服务桩](../服务桩/)运行，而不是依靠散落在代码各处的条件判断。

## 何时不使用

- 只有一个实现，也没有出现另一个实现的现实可能。直接导入它。
- 各种变体都是你自己的，在同一个构建产物中发布，并由业务规则在运行时进行选择。使用带有注册表的[策略模式](../策略模式/)。
- 组件必须在进程运行期间被加载、暂停和替换。那是[组件配置器模式](../组件配置器模式/)。
- 你已经在使用一个[依赖注入](../依赖注入/)容器，它的组合根可以按环境选择实现。一个单独的插件工厂与它重复了。
- 你无法接受这种绑定失去编译时检查（例如，在安全攸关的代码中），或者你不能允许加载不属于已签名构建产物的代码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务代码只依赖于接口 | 绑定是在启动时、而不是在编译时被检查的 |
| 实现可以因环境而异，而无需修改代码 | 配置变得像代码一样，需要评审、版本管理和测试 |
| 只加载需要的实现及其依赖 | 调试时需要知道某次部署加载的是哪一个插件 |
| 第三方无需访问源代码就能扩展系统 | 一个已发布的插件接口很难在不破坏插件的情况下修改 |
| 测试通过配置而不是条件判断换上桩 | 动态加载可能会让打包、摇树优化和安全评审变得复杂 |

核心矛盾在于解耦与可验证性之间。把实现的选择移出代码，消除了编译时的依赖，并让每一次部署都能挑选它所需要的东西，同时也把错误从编译器转移到了启动时。要找回安全性，就在每个插件一加载时就校验它，在配置错误时快速失败，并记录每一个接口被解析到了哪一个实现。

## 实现要点

- **在启动时失败，而不是在首次使用时。** 在启动过程中解析所有已配置的插件，这样一个错误的模块路径会立刻让部署停下来。
- **校验形态。** 一个运行时的类型守卫（或者一个模式）是你唯一能得到的检查；让它有意义。
- **让接口包保持小巧和稳定。** 插件依赖于它，所以每一次修改对某些人来说都是破坏性的。如果有第三方实现它，就显式地为它管理版本。
- **优先传递实例，而不是到处调用工厂。** 在业务代码深处调用工厂，会把它变成一个[服务定位器模式](../服务定位器模式/)。在组合根处解析插件，然后注入它们。
- **留意你的打包工具。** 带有计算路径的动态 `import()` 可能不会被自动打包；要么把插件模块与打包产物一起发布，要么为每个构建目标把键映射到静态导入。
- **把第三方插件视为不可信的。** 进程内的插件以你的权限运行。托管大量第三方插件的系统常常把它们隔离在单独的进程中，就像 Visual Studio Code 用它的扩展宿主所做的那样。
- **记录解析结果。** 启动时每个接口一行日志（“tax -> commercial-engine”），可以省下好几个小时“它到底用的是哪一个？”的调试时间。

## 已知应用

- Fowler 在 PoEAA 中的例子用插件模式来选择一个 ID 生成器：测试中使用一个内存计数器，生产环境中使用一个数据库序列。
- Java 的 `java.util.ServiceLoader` 从类路径上的配置文件中发现一个服务接口的实现；JDBC（Java Database Connectivity）驱动程序就是这样被找到的。
- webpack 和 ESLint 的插件实现了有文档的接口，并在一个配置文件中被指名。
- Visual Studio Code 的扩展在一个清单中声明贡献点，并被加载到一个单独的扩展宿主进程中。
- 浏览器扩展、音频插件格式，以及带有滤镜插件的图像编辑器，都遵循同样的形态。

## 相关模式

- [分离接口](../分离接口/)：插件所实现的接口；插件模式是提供实现的机制。
- [服务定位器模式](../服务定位器模式/)：一个由客户端查询服务的注册表；插件工厂常常被它包装起来，并带有同样的隐藏依赖风险。
- [依赖注入](../依赖注入/)：在组合根处绑定实现的另一种方式；容器常常读取同一种配置。
- [组件配置器模式](../组件配置器模式/)：在插件式绑定之上增加了运行时的加载、暂停和卸载。
- [微内核架构](../微内核架构/)：一种围绕一个最小核心和插件构建的架构。
- [策略模式](../策略模式/)：由代码选择的可互换算法；插件则由配置来选择。
- [服务桩](../服务桩/)：一种常见的测试时插件，代替一个外部服务。
- [注册表](../注册表/)：一个寻找共享对象的众所周知的地方，常常被填入插件实例。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。插件模式的出处。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Plugin”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/plugin.html>
- Martin Fowler，“Separated Interface”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。比较了插件式的服务定位与依赖注入。<https://martinfowler.com/articles/injection.html>
- Oracle，“ServiceLoader”，Java SE 8 API 文档。<https://docs.oracle.com/javase/8/docs/api/java/util/ServiceLoader.html>
- Visual Studio Code 文档，“Contribution Points”。<https://code.visualstudio.com/api/references/contribution-points>
- webpack 文档，“Plugins”。<https://webpack.js.org/concepts/plugins/>
- Wikipedia，“Plug-in (computing)”。<https://en.wikipedia.org/wiki/Plug-in_(computing)>
