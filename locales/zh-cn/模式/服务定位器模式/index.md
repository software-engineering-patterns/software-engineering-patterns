---
title: 服务定位器模式
slug: 服务定位器模式
category: object-oriented-design
kind: pattern
summary: 提供一个中央注册表，代码在运行时向它索取所需服务的实现，使调用者依赖于注册表，而不是具体类。
aliases:
  - 服务注册表（进程内）
  - Service Registry (in-process)
tags:
  - instance-lookup
  - decoupling
  - global-state
  - dependency-management
related:
  - 依赖注入
  - 控制反转
  - 注册表
  - 单例模式
  - 空对象模式
  - 服务注册表
  - 插件模式
  - 测试替身
---
# 服务定位器模式

## 概要

服务定位器是一个知道如何获取应用可能需要的每一项服务的对象。需要支付网关或日志记录器的代码向定位器索取（`locator.get(PaymentGateway)`），而不是构造一个具体类。它把调用者与实现解耦了，但现在每个调用者都依赖于定位器，并把自己真正的依赖藏在方法体中，这就是为什么许多实践者把它当作[依赖注入](../依赖注入/)的后备方案，而不是首选。

## 别名

有时被称为进程内的服务注册表。不要把它与微服务中的[服务注册表](../服务注册表/)相混淆，后者追踪正在运行的服务实例的网络位置；两者共享一个思想，但在不同的规模上解决不同的问题。

## 意图

让每一次对服务的请求都经过一个众所周知的查找点，这个查找点可以在启动时配置，也可以在运行时改变，从而把使用服务的代码与选择和创建服务实现的代码解耦。

## 问题

你的电商平台接收来自十几个合作伙伴的 webhook：支付提供方、承运商、电商平台。一个小框架根据配置按名称加载一个处理器类，并用 `new HandlerClass()` 调用它；它是多年前编写的，许多团队都依赖于它，而且它总是调用一个无参数的构造函数。

`CarrierStatusHandler` 需要订单仓储、通知服务和一个时钟。它无法通过构造函数接收它们，所以第一个版本自己构建了它们：

```typescript
export class CarrierStatusHandler {
  private readonly orders = new PostgresOrderRepository(process.env.DATABASE_URL!);
  private readonly notifications = new SmsNotifier(process.env.SMS_KEY!);
  // ...
}
```

现在每个处理器都打开自己的数据库连接池，测试需要真实的基础设施，而更换短信提供方意味着要编辑三十个处理器类。这个季度你无法修改那个框架。你需要一种方式，让在你控制之外被实例化的代码能够获取共享的、可配置的服务。

## 背景与制约因素

- **有些对象是由你无法控制的代码构造的。** 遗留框架、基于反射的加载器和某些 UI 工具包会调用无参数的构造函数。
- **实现必须在一个地方选定。** 生产、预发布和测试需要不同的服务，而不必编辑使用者。
- **服务应当被共享。** 每个进程一个数据库连接池和一个 HTTP 客户端，而不是每个处理器一个。
- **依赖应当是可见的。** 读者应当无需阅读每一个方法体，就能知道一个类需要什么。
- **测试应当相互隔离。** 一个由所有测试共享的全局注册表，很容易被留下脏数据。
- **故障应当尽早出现。** 在凌晨三点，因为一种罕见类型的第一个 webhook 才发现一项注册缺失，比在启动时就失败要糟糕得多。

## 解决方案

创建一个具有两个操作的定位器对象：为一个服务键注册一个实现，以及获取一个键对应的实现。在启动时配置它一次（就在[依赖注入](../依赖注入/)会构建其对象图的同一个地方）。使用者在需要某项服务时调用 `get`。

参与者包括：

- **服务接口（Service interface）**：使用者所依赖的东西，例如 `OrderRepository`。
- **服务键（Service key）**：标识一项服务。在 TypeScript 中，接口在运行时并不存在，所以键是有类型的令牌（一个 `symbol`，或者一个携带幻影类型的对象）。
- **服务定位器（Service Locator）**：注册表。它把键映射到实例或工厂，并且可以缓存实例。
- **配置器（Configurator）**：注册各个实现的启动代码。
- **使用者（Consumer）**：向定位器索取服务的代码。

Martin Fowler 2004 年的文章清楚地阐明了其中的选择。服务定位器和依赖注入都消除了对具体类的依赖；它们的区别在于方向。在 DI 中，依赖被推入类中，类从不提及这一机制。在服务定位器中，类主动拉取依赖，并且必须知道定位器的存在。两者都是解耦的形式，但只有 DI 是对依赖获取的完整[控制反转](../控制反转/)。

定位器常常被做成全局可访问的（[单例模式](../单例模式/)或静态的），这正是它大多数问题的根源。一个被显式传递给少数需要它的地方的定位器，保留了大部分好处，而代价更少。

## 结构

```mermaid
classDiagram
    class ServiceLocator {
        -factories: Map
        -instances: Map
        +register(key, factory)
        +get(key) T
        +verify(keys)
    }
    class CarrierStatusHandler {
        +handle(event)
    }
    class OrderRepository {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Startup {
        +configure()
    }
    CarrierStatusHandler ..> ServiceLocator : get(Orders), get(Notify)
    Startup ..> ServiceLocator : register(...)
    ServiceLocator ..> OrderRepository : returns
    ServiceLocator ..> Notifier : returns
    OrderRepository <|.. PostgresOrderRepository
    Notifier <|.. SmsNotifier
```

在启动时，配置器为每个键注册一个工厂。当框架创建一个 `CarrierStatusHandler` 时，处理器向定位器索取它所需要的服务。定位器在首次使用时调用工厂，缓存实例并返回它。处理器依赖于接口和定位器，而从不依赖于 `PostgresOrderRepository` 或 `SmsNotifier`。

## 示例

一个有类型的定位器能让编译器站在你这一边。`ServiceKey<T>` 携带服务类型，于是 `get` 在调用处无需类型转换就能返回正确的类型。

```typescript
export class ServiceKey<T> {
  declare readonly _type: T; // phantom field: carries T at compile time only
  constructor(readonly name: string) {}
}

export class ServiceLocator {
  readonly #factories = new Map<ServiceKey<unknown>, () => unknown>();
  readonly #instances = new Map<ServiceKey<unknown>, unknown>();

  register<T>(key: ServiceKey<T>, factory: () => T): void {
    this.#factories.set(key, factory);
    this.#instances.delete(key);
  }

  get<T>(key: ServiceKey<T>): T {
    if (this.#instances.has(key)) return this.#instances.get(key) as T;
    const factory = this.#factories.get(key);
    if (!factory) throw new Error(`No service registered for ${key.name}`);
    const instance = factory() as T;
    this.#instances.set(key, instance);
    return instance;
  }

  // Fail at startup, not on the first request that needs a missing service.
  verify(keys: readonly ServiceKey<unknown>[]): void {
    const missing = keys.filter((k) => !this.#factories.has(k)).map((k) => k.name);
    if (missing.length) throw new Error(`Missing services: ${missing.join(", ")}`);
  }
}
```

服务契约和它们的键放在一起，位于一个使用者可以导入、却不会引入任何实现的模块中：

```typescript
export interface Order { id: string; customerPhone: string; status: "paid" | "shipped" | "delivered" }

export interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  updateStatus(id: string, status: Order["status"]): Promise<void>;
}

export interface Notifier {
  text(phone: string, message: string): Promise<void>;
}

export const Services = {
  orders: new ServiceKey<OrderRepository>("OrderRepository"),
  notifier: new ServiceKey<Notifier>("Notifier"),
} as const;

// One process-wide locator, configured at startup.
export const locator = new ServiceLocator();
```

处理器仍然由遗留框架以无参数的方式构造。它在构造函数中而不是在方法深处解析自己的服务，所以它的依赖至少被列在一个显而易见的地方：

```typescript
interface CarrierEvent { orderId: string; status: "in_transit" | "delivered" }

export class CarrierStatusHandler {
  readonly #orders = locator.get(Services.orders);
  readonly #notifier = locator.get(Services.notifier);

  async handle(event: CarrierEvent): Promise<void> {
    const order = await this.#orders.find(event.orderId);
    if (!order) return; // unknown order: ignore, carrier retries are noisy
    if (event.status === "delivered" && order.status !== "delivered") {
      await this.#orders.updateStatus(order.id, "delivered");
      await this.#notifier.text(order.customerPhone, `Order ${order.id} was delivered.`);
    }
  }
}
```

启动代码注册真实的实现，并在接收流量之前验证这些注册：

```typescript
import { PostgresOrderRepository } from "./infra/postgres-orders.js";
import { SmsNotifier } from "./infra/sms.js";
import { createPool } from "./infra/db.js";

const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/shop");
locator.register(Services.orders, () => new PostgresOrderRepository(pool));
locator.register(Services.notifier, () => new SmsNotifier(process.env.SMS_KEY ?? ""));
locator.verify(Object.values(Services));
```

测试在创建处理器之前替换注册。这样做是可行的，但要注意其中的代价：处理器的签名中没有任何东西告诉测试应当注册哪些服务，而且必须重置这个全局变量，以免下一个测试看到这些伪对象。

```typescript
const texts: string[] = [];
locator.register(Services.orders, () => ({
  find: async (id) => ({ id, customerPhone: "+15550100", status: "shipped" }),
  updateStatus: async () => {},
}));
locator.register(Services.notifier, () => ({ text: async (_phone, msg) => void texts.push(msg) }));

await new CarrierStatusHandler().handle({ orderId: "o-42", status: "delivered" });
console.log(texts); // ["Order o-42 was delivered."]
```

长期来看最干净的做法，是让定位器成为一座小岛的组合根：让框架创建一个薄薄的适配器，由它从定位器解析服务，并通过构造函数把它们传给一个 `CarrierStatusService`。这样一来，对定位器的调用就只存在于一条边界上，而其下的逻辑则是普通的、依赖注入的代码。

## 何时使用

- 对象由一个你无法修改、而且只会调用无参数构造函数的框架或加载器创建。
- 你在给一个大型遗留代码库补上解耦，而把构造函数参数贯穿每一层目前还不可行。定位器是迈向 DI 的一个合理的中间步骤。
- 一个插件宿主必须让各自独立编写的插件获取宿主服务（日志、配置、存储），而宿主并不知道这些插件的构造函数。
- 一个游戏或模拟系统需要少数几项真正横切的服务（音频、输入、日志），几乎每个对象都要用到它们，而且代码库本来就偏爱全局访问；Robert Nystrom 的 *Game Programming Patterns* 讨论了这种情况。
- 你需要在运行时为整个进程替换一项服务（例如，当设备丢失时，用一个静音的[空对象模式](../空对象模式/)替换音频服务）。

## 何时不使用

- 你掌控着对象的构造。通过构造函数使用[依赖注入](../依赖注入/)；它让依赖变得可见，并能由编译器进行检查。
- 你在编写一个可复用的库。一个调用全局定位器的库，会迫使每个使用者都去配置这个定位器；应改为以参数的形式接收依赖。
- 你已经有了一个 DI 容器，却很想从应用类中调用 `container.resolve()`。这会把容器变成一个定位器，并放弃你当初采用它的那些好处。
- 测试在同一个进程中并行运行，并共享全局定位器；一个测试中的注册会泄漏到另一个测试中。
- 你需要跨网络查找服务。那是带有客户端或服务端发现机制的[服务注册表](../服务注册表/)，而不是一个进程内的定位器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在你无法控制构造函数的地方也能工作 | 依赖被藏在方法体中；签名对一个类需要什么撒了谎 |
| 使用者依赖于接口，而不是具体类 | 现在每个使用者都依赖于定位器本身 |
| 很容易以增量的方式引入遗留代码中 | 缺失的注册在运行时才失败，可能是在启动之后很久 |
| 可以在运行时全局地替换实现 | 全局的可变状态让测试和并行测试变得复杂 |
| 延迟工厂避免了构造用不到的服务 | 要在另一个应用中复用，就得把定位器及其配置一起带过去 |

核心矛盾在于触达范围与诚实之间。定位器可以触达任何地方的任何对象，包括由不归你所有的代码创建的对象，正是这种触达能力让它在框架和遗留系统中得以存续。代价是一个类真正的依赖不再在它的接口中声明，于是编译器无法检查它们，读者也看不见它们。Mark Seemann 那个被广泛引用的、认为服务定位器是一种反模式的论证，恰恰建立在这一点之上。把定位器当作一种边界工具：在构造不由你掌控的地方使用它，在那条边界上解析一次，然后从那里向内进行注入。

## 实现要点

- **使用有类型的键。** 字符串键加上每个调用处的 `as` 类型转换，会招致拼写错误和错误的类型。`ServiceKey<T>` 或者一个基于类的令牌，能让查找保持类型安全。
- **在构造函数中而不是在方法中解析。** 在类的顶部拉取服务，至少把依赖记录在了一个地方，并且会在构造时而不是在操作进行到一半时失败。
- **在启动时验证。** 在提供服务之前，检查每一个预期的键都已注册。
- **明确地决定生命周期。** 示例为每个键缓存一个实例。如果你需要每个请求一个实例，就注册一个工厂，并在文档中说明 `get` 每次都会创建一个新对象，或者为每个请求创建一个有作用域的子定位器。
- **提供一个安全的默认值。** Nystrom 建议默认注册一个[空对象模式](../空对象模式/)（例如一个静音的音频服务），这样缺少提供者时会优雅地降级，而不是崩溃。只对“什么都不做”确实可以接受的服务这样做。
- **在测试中重置。** 给定位器提供一种清空注册、或者保存快照并恢复注册的方式，并在测试的清理阶段调用它。更好的做法是，把一个全新的定位器实例传给被测代码。
- **不要把定位器藏在更多的全局变量后面。** 一个静态的 `Locator.instance` 加上一个静态的 `Locator.get`，会让替换变得更难。把定位器传给少数需要它的地方，是一项代价很小的改进。

## 已知应用

- Java EE 应用传统上使用 JNDI（Java 命名和目录接口）查找来获取数据源和企业 bean；*Core J2EE Patterns* 一书把服务定位器记录为对这些查找的一层包装。
- 在 .NET 中，`IServiceProvider.GetService` 是一个定位器接口；Microsoft 的依赖注入指南建议不要在应用代码中把它当作服务定位器来使用。
- Android 的 `Context.getSystemService` 按名称返回位置管理器或通知管理器之类的平台服务。
- Angular 的 `Injector.get` 可以被当作定位器使用，尽管 Angular 代码通常更偏爱构造函数注入或 `inject()` 函数。
- 游戏引擎通常通过定位器风格的全局访问来暴露引擎服务（音频、输入、物理），正如 *Game Programming Patterns* 中所描述的那样。

## 相关模式

- [依赖注入](../依赖注入/)：主要的替代方案；依赖是被推进来的，而不是被拉出来的，所以它们保持可见。
- [控制反转](../控制反转/)：更宽泛的原则；定位器反转了对实现的选择，却没有反转获取依赖这一动作。
- [注册表](../注册表/)：Fowler 提出的企业模式，一个用来查找其他对象的众所周知的对象；服务定位器是专门用于服务的注册表。
- [单例模式](../单例模式/)：定位器常常被实现为单例，并继承了它们的全局状态问题。
- [空对象模式](../空对象模式/)：一个合理的默认注册，使缺失的服务什么也不做，而不是失败。
- [服务注册表](../服务注册表/)：把服务名称映射到网络地址的分布式近亲。
- [插件模式](../插件模式/)：插件常常通过在加载时交给它们的一个定位器来获取宿主服务。
- [测试替身](../测试替身/)：你在测试期间注册到定位器中的伪对象。

## 参考文献与延伸阅读

- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。对服务定位器和依赖注入的标准比较。<https://martinfowler.com/articles/injection.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。包含用于 JNDI 查找的服务定位器模式。
- Mark Seemann，“Service Locator is an Anti-Pattern”，blog.ploeh.dk，2010 年。<https://blog.ploeh.dk/2010/02/03/ServiceLocatorisanAnti-Pattern/>
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。在其反模式一章中讨论了服务定位器。<https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“Service Locator”。<https://gameprogrammingpatterns.com/service-locator.html>
- Microsoft，“Dependency injection guidelines”，Microsoft Learn。<https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/guidelines>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Registry”。<https://martinfowler.com/eaaCatalog/registry.html>
- Wikipedia，“Service locator pattern”。<https://en.wikipedia.org/wiki/Service_locator_pattern>
