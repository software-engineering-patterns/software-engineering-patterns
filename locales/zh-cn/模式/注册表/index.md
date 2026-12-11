---
title: 注册表
slug: 注册表
category: enterprise-application
kind: pattern
summary: 一个众所周知的对象，当显式地传递常用对象和服务不切实际时，其他对象用它来找到这些对象和服务。
aliases: []
tags:
  - poeaa
  - object-lookup
  - global-state
  - testing
related:
  - 服务定位器模式
  - 单例模式
  - 依赖注入
  - 线程局部存储
  - 全局数据
  - 标识映射
  - 分离接口
  - 服务注册表
---
# 注册表

## 概要

注册表是一个众所周知的、从任何地方都可以访问的地方，代码在那里查找共享的对象和服务：时钟、税率表、当前租户的配置、这个请求的标识映射。它用便利性换取了显式的参数传递。如果谨慎地使用，配上一个狭窄的接口、一个明确的范围以及一种在测试中替换其内容的方式，它能让深层的代码保持简单。如果草率地使用，它就是一个换了个好听名字的全局变量。

## 意图

给对象一个单一的、已知的方式来找到那些它们无法方便地通过构造函数或方法参数接收的常用协作者，同时让这种查找保持可替换并有明确的范围。

## 问题

设想一个开票领域模型。在深处，`InvoiceLine.taxCents()` 需要地区税率表，而 `Invoice.issue()` 需要当前时间和汇率服务。发票由 Web 层、一个夜间计费作业、一次 CSV 导入以及一个管理控制台创建。有些发票是由一个对税费一无所知的映射器从数据库重建的。

如果每一个协作者都通过参数传递，税率表就必须一路搭车，穿过控制器、服务、工厂、映射器、发票，最后到达明细行。每一层携带它都只是为了把它传下去。更糟的是，由持久化代码重建的对象没有一个自然的地方来接收它：映射器也会需要税率表，纯粹是为了把它交给它所构建的明细行。

于是人们会求助于捷径：一个每个文件都导入的模块级 `const taxTable = loadTaxTable()`。它一直能用，直到第一个需要一个不同税率的测试，第一次每个租户都有自己的税率表的多租户部署，或者第一次两个并发的请求需要不同的汇率快照。全局变量无法按范围变化，而测试开始把状态泄漏给彼此。

## 背景与制约因素

- **有些协作者在各处以及深处都需要。** 时钟、配置、参考数据以及按请求的上下文是经典的例子。
- **参数串联是嘈杂的。** 把一个值穿过五个并不使用它的层传递下去，会遮蔽沿途的每一个签名。
- **有些对象并不是由你的代码创建的。** 由一个 ORM 或一个反序列化器重建的对象无法轻易地接受构造函数参数。
- **隐藏的依赖是有害的。** 一个悄悄地去获取一个全局变量的类，比一个声明了它需要什么的类更难理解、复用和测试。
- **范围很重要。** 有些查找是进程范围的，有些是按请求或按线程的，有些是按用户会话的。
- **测试必须能够替换。** 任何无法在测试中被覆盖的查找，终将使一个测试变得缓慢或不稳定。

## 解决方案

创建一个注册表对象，为它所持有的每一样东西提供显式的、有类型的方法，例如 `Registry.clock()` 和 `Registry.taxTable()`，并使注册表本身可以通过一个众所周知的静态访问点被访问到。在静态方法之后，委托给一个注册表实例，使这个实例可以被整体地替换：生产环境一个，测试一个，每个请求或租户一个。

Fowler 在 *Patterns of Enterprise Application Architecture*（PoEAA）中的描述强调了三项选择：

- **接口。** 偏爱显式的、具名的、有类型的方法，而不是一个通用的 `get("taxTable")`。显式的方法记录了注册表持有什么，并让编译器检查调用者。
- **范围。** 决定数据是进程范围的、线程范围的（或者在 JavaScript 中，限定于一个异步上下文的），还是会话范围的。访问点对调用者隐藏了这个选择。
- **替换。** 把数据保存在一个实例中，而不是静态字段中，使测试和特殊的上下文可以安装一个不同的实例。

参与者有：

- **注册表**：带有其有类型的访问器的众所周知的查找。
- **注册表实例**：为一个范围持有实际引用的对象。
- **范围机制**：挑选当前实例的东西，例如一个进程范围的默认实例或者一个按请求的上下文。
- **客户端**：向注册表请求它所需要的东西的代码。

Fowler 坦率地承认，注册表是最后的手段：他建议首先通过参数传递对象，或者通过其他对象访问它们，只有在那样做不切实际时才使用注册表。一个[服务定位器模式](../服务定位器模式/)是一个专门针对服务的注册表，通常以接口为键；[依赖注入](../依赖注入/)则是完全消除查找的替代方案。

## 结构

```mermaid
classDiagram
    class Registry {
        <<static access point>>
        +clock()$ Clock
        +taxTable()$ TaxTable
        +exchangeRates()$ ExchangeRates
        +install(instance)$
        +runScoped(instance, fn)$
    }
    class RegistryInstance {
        -clock: Clock
        -taxTable: TaxTable
        -exchangeRates: ExchangeRates
        +with(overrides) RegistryInstance
    }
    class Invoice
    class InvoiceLine
    Registry --> RegistryInstance : current scope
    Invoice ..> Registry : looks up clock
    InvoiceLine ..> Registry : looks up tax table
```

客户端调用 `Registry` 上的静态访问器。每一个访问器找到当前的 `RegistryInstance`（如果存在的话，就是绑定到当前请求的那个，否则就是进程默认的那个），并返回所请求的对象。测试和请求处理器可以安装一个不同的实例或为其限定范围，而无需触及客户端代码。

## 示例

这个示例使用 Node.js 的 `AsyncLocalStorage` 给每一个请求它自己的注册表范围，下面垫着一个进程范围的默认值。领域类是普通的 TypeScript。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

export interface Clock { now(): Date }
export interface TaxTable { rateFor(region: string, category: string): number }
export interface ExchangeRates { rate(from: string, to: string): number }

interface Services {
  readonly clock: Clock;
  readonly taxTable: TaxTable;
  readonly exchangeRates: ExchangeRates;
}

export class RegistryInstance {
  constructor(private readonly services: Services) {}

  get clock(): Clock { return this.services.clock; }
  get taxTable(): TaxTable { return this.services.taxTable; }
  get exchangeRates(): ExchangeRates { return this.services.exchangeRates; }

  with(overrides: Partial<Services>): RegistryInstance {
    return new RegistryInstance({ ...this.services, ...overrides });
  }
}

const scope = new AsyncLocalStorage<RegistryInstance>();
let processDefault: RegistryInstance | undefined;

export const Registry = {
  install(instance: RegistryInstance): void {
    processDefault = instance;
  },

  runScoped<T>(instance: RegistryInstance, fn: () => T): T {
    return scope.run(instance, fn);
  },

  current(): RegistryInstance {
    const instance = scope.getStore() ?? processDefault;
    if (!instance) throw new Error("Registry used before Registry.install() was called");
    return instance;
  },

  clock: (): Clock => Registry.current().clock,
  taxTable: (): TaxTable => Registry.current().taxTable,
  exchangeRates: (): ExchangeRates => Registry.current().exchangeRates,
};
```

领域代码在使用的地方请求它所需要的东西。税率表不必穿过每一个构造函数：

```typescript
export class InvoiceLine {
  constructor(
    readonly description: string,
    readonly category: "standard" | "food" | "digital",
    readonly netCents: number,
  ) {}

  taxCents(region: string): number {
    return Math.round(this.netCents * Registry.taxTable().rateFor(region, this.category));
  }
}

export class Invoice {
  private issuedAt?: Date;

  constructor(readonly number: string, readonly region: string, readonly lines: readonly InvoiceLine[]) {}

  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.netCents + line.taxCents(this.region), 0);
  }

  issue(): void {
    if (this.issuedAt) throw new Error(`Invoice ${this.number} was already issued`);
    this.issuedAt = Registry.clock().now();
  }

  get issuedOn(): Date | undefined { return this.issuedAt; }
}
```

在启动时，应用程序安装生产环境的注册表。对于每一个请求，它可以为一个变体限定范围，例如一个税率表与众不同的租户：

```typescript
declare function loadTaxTable(tenant: string): TaxTable;
declare const liveRates: ExchangeRates;

const systemClock: Clock = { now: () => new Date() };
const production = new RegistryInstance({
  clock: systemClock,
  taxTable: loadTaxTable("default"),
  exchangeRates: liveRates,
});
Registry.install(production);

async function handleIssueInvoice(tenant: string, invoice: Invoice): Promise<number> {
  const tenantRegistry = production.with({ taxTable: loadTaxTable(tenant) });
  return Registry.runScoped(tenantRegistry, async () => {
    invoice.issue();
    return invoice.totalCents; // every lookup inside sees this tenant's table
  });
}
```

测试在它们自己的范围内运行，所以即使它们并发地运行，也没有任何东西会在它们之间泄漏：

```typescript
const fixedClock: Clock = { now: () => new Date("2026-03-01T09:00:00Z") };
const flatTax: TaxTable = { rateFor: () => 0.2 };

Registry.runScoped(production.with({ clock: fixedClock, taxTable: flatTax }), () => {
  const invoice = new Invoice("INV-7", "EU-DE", [new InvoiceLine("Kettle", "standard", 5_000)]);
  invoice.issue();
  console.assert(invoice.totalCents === 6_000);
  console.assert(invoice.issuedOn?.toISOString() === "2026-03-01T09:00:00.000Z");
});
```

与[依赖注入](../依赖注入/)的版本比较一下：`new InvoiceLine(description, category, netCents, taxTable)` 和 `invoice.issue(clock)`。那个版本更加显式，并且不需要注册表，而对于应用服务，你应当优先选择它。注册表在对象的构建远离了解协作者的代码的地方，才能证明它的价值，例如由一个映射器重建的明细行。

## 何时使用

- 许多对象，常常是位于一个领域模型深处的对象，需要同样的少数几个协作者（时钟、参考数据、配置），而把它们串联穿过每一个构造函数会毫无收益地触及几十个签名。
- 对象是由你无法控制的代码创建的，例如一个 ORM 或一个反序列化器，所以构造函数注入很别扭，甚至是不可能的。
- 你需要按请求或按租户的上下文（当前用户、租户的设置、一个按请求的[标识映射](../标识映射/)），而无需到处传递一个上下文参数。
- 你在处理充满全局变量的遗留代码，并希望朝着可替换性迈出第一步：把全局变量路由到一个注册表，然后一个接一个地用注入来取代它们。

## 何时不使用

- 你的对象是由一个组合根或一个依赖注入容器创建的。注入协作者；一个注册表只会隐藏那些容器本来就能提供的依赖。
- 在库代码中。一个伸手进入全局注册表的库，会把它自己的生命周期和配置强加给每一个使用它的应用程序。
- 当只有一两个类需要这个协作者时。把它传进去。
- 作为一个由系统的许多部分写入的可变共享状态的口袋。那是披着模式名称的[全局数据](../全局数据/)和[共享可变状态](../共享可变状态/)。
- 当你需要发现服务实例的网络位置时。那是一个[服务注册表](../服务注册表/)，一个名字中带有同一个词的不同模式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 移除了那些只是为了被传递下去而存在的参数 | 依赖变得隐蔽；一个类的签名不再告诉你它需要什么 |
| 适用于由框架、映射器或反序列化器创建的对象 | 当注册表未被初始化时，代码在运行时而不是编译时失败 |
| 一个为测试或租户替换实现的单一地方 | 很容易被误用为全局状态的垃圾场 |
| 范围（进程、请求、租户）在一个地方决定 | 诸如异步上下文之类的范围机制会增加开销，并且可能在某些回调中丢失 |
| 在遗留代码中摆脱原始全局变量的一块实用的垫脚石 | 在别处复用一个类意味着要把注册表一起带上 |

核心矛盾在于便利性与显式性之间。参数让每一个依赖都可见，但可能会把签名变成噪音；一个注册表消除了这种噪音，同时也把依赖隐藏了起来。把注册表用于少数几个无处不在的、大多是只读的协作者，给它显式的、有类型的访问器，并让它的范围和替换方式保持清晰。如果你的注册表中的东西不断增多，那就是一个朝着依赖注入转变的信号。

## 实现要点

- **显式的访问器胜过字符串键。** `Registry.taxTable()` 是可发现的并且经过类型检查；`Registry.get("taxTable")` 两者都不是。
- **把数据保存在一个实例中。** 静态字段无法作为一个单位被替换。一个可替换的实例让测试、租户和请求各自看到一组一致的内容。
- **有意识地选择范围。** 进程范围的注册表适合不可变的参考数据。按请求的数据在多线程运行时中需要[线程局部存储](../线程局部存储/)，在 Node.js 中则需要一个诸如 `AsyncLocalStorage` 之类的异步上下文机制。
- **在未初始化时大声地失败。** 一条清晰的错误消息，胜过三次调用之后一个关于 `undefined` 的 `TypeError`。
- **偏爱以读为主的内容。** 一个交出不可变或实际上不可变的对象的注册表，远比一个在请求运行时其内容会发生变化的注册表更安全。
- **避免延迟创建带来的意外。** 如果一个访问器在第一次使用时创建它的对象，它必须在并发下是安全的，并且不能把昂贵的 I/O 隐藏在一个看似无害的调用之中。
- **不要让它变成一个[单例模式](../单例模式/)的坟场。** 一个注册表常常用一个单例访问点来实现，但它的价值来自于可替换。如果测试无法替换它的内容，你就失去了主要的好处。
- **规划一条退路。** 当一个类的依赖变得稳定而稀少时，把它们移到构造函数参数中，并移除它对注册表的调用。

## 已知应用

- Python 的标准 `logging` 模块保留了一个具名日志记录器的注册表：`logging.getLogger("billing")` 在进程中的任何地方都会返回同一个日志记录器对象。
- Java 的 `java.sql.DriverManager` 保留了一个已加载的 JDBC 驱动程序的注册表，并找到一个接受给定连接 URL 的驱动程序。
- 浏览器通过 `window.customElements` 暴露了一个 `CustomElementRegistry`，脚本在那里按标签名注册和查找自定义元素的定义。
- Java 命名和目录接口（JNDI）在 Java EE 应用服务器中充当数据源和企业组件的注册表。
- 面向 Node.js 的 Prometheus 客户端（`prom-client`）提供了一个默认的指标注册表，收集器向它注册，而指标端点从它读取。

## 相关模式

- [服务定位器模式](../服务定位器模式/)：一个专门用于查找服务实现的注册表，通常按接口查找；同样的权衡，常常更加明显。
- [单例模式](../单例模式/)：常常被用来实现注册表的访问点；一个注册表在其之上增加了可替换的内容和范围。
- [依赖注入](../依赖注入/)：显式的替代方案；在你控制对象创建的任何地方都应当优先选择它。
- [线程局部存储](../线程局部存储/)：线程范围或请求范围的注册表的常见机制。
- [全局数据](../全局数据/)：当一个注册表的内容是可变的并且没有范围时，它就会变成的那种坏味道。
- [标识映射](../标识映射/)：通常通过一个请求范围的注册表来访问，使一个工作单元中的所有代码共享一张映射表。
- [分离接口](../分离接口/)：注册表是在不导入的情况下找到一个分离接口的实现的一种方式。
- [服务注册表](../服务注册表/)：一个用于在网络上发现服务实例的分布式系统模式，尽管名字相似，却毫不相干。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，“Registry”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Registry”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/registry.html>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。比较了服务定位器与依赖注入。<https://martinfowler.com/articles/injection.html>
- Mark Seemann，“Service Locator is an Anti-Pattern”，ploeh 博客，2010 年。反对查找式访问的最有力论证。<https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。“Singleton”，包括其中关于单例注册表的讨论。
- Node.js 文档，“Asynchronous context tracking”（`AsyncLocalStorage`）。<https://nodejs.org/api/async_context.html>
- Python 文档，“logging: Logging facility for Python”。<https://docs.python.org/3/library/logging.html>
- Wikipedia，“Service locator pattern”。<https://en.wikipedia.org/wiki/Service_locator_pattern>
