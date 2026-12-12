---
title: 代理模式
slug: 代理模式
category: object-oriented-design
kind: pattern
summary: 在一个真实对象前面放置一个接口相同的替身对象来控制对它的访问，无论这意味着跨网络调用它、延迟创建它，还是先检查权限。
aliases:
  - 替身
  - Surrogate
tags:
  - gof
  - structural
  - access-control
  - lazy-loading
  - remote-objects
related:
  - 装饰器模式
  - 适配器模式
  - 外观模式
  - 延迟加载
  - 延迟初始化
  - 大使模式
  - 智能代理
  - 远程过程调用
---
# 代理模式

## 概要

代理实现与某个真实对象（目标对象）相同的接口，并位于目标对象与其客户端之间。客户端以为自己在与目标对象交谈；而由代理决定调用何时、是否以及如何抵达目标对象。经典的种类有远程代理（目标对象位于另一个进程中）、虚拟代理（目标对象代价高昂，只在需要时才创建）和保护代理（调用者必须获准才能执行操作）。

## 别名

替身（Surrogate），这是《设计模式》一书给出的别名。许多框架把自动生成的远程代理称为“桩”或“客户端桩”。

## 意图

为其他对象提供一种代理以控制对这个对象的访问。重点在于*控制*：代理管理着与目标对象的关系，包括它位于何处、何时存在，以及谁可以使用它。

## 问题

你的订单服务需要从库存服务获取库存水平，库存服务运行在别处，并暴露一个 HTTP API。订单代码在十几个地方调用 `inventory.available(sku)`，还有几个管理页面会在盘点后调用 `inventory.adjust(sku, delta, reason)` 来修正数量。

出现了三个问题。第一，每个调用点都要构建 URL、添加认证头、解析 JSON 并映射 HTTP 错误，于是网络细节泄漏进了业务逻辑，单元测试也需要一个 HTTP 模拟。第二，构建客户端代价高昂：它要通过服务发现解析服务地址，并加载 TLS（传输层安全）客户端证书。那些从不访问库存的命令行工具，因为客户端在启动时就被急切地创建出来，也要付出这份启动代价。第三，库存调整必须受到限制：只有具备相应角色的员工才可以调整库存，而大额调整还需要主管批准。如今，这项检查被复制在两个知道它的管理页面中，而上个月新增的第三个页面忘了它。

三个问题的形态相同。需要有个东西站在调用者与真实的库存之间，拥有完全相同的接口，让调用者浑然不觉。

## 背景与制约因素

- **客户端应当基于同一个接口编写代码。** 订单逻辑想要的是 `InventoryService`，而不是 HTTP、服务发现或授权的细节。
- **目标对象是远程的、代价高昂的，或者是敏感的。** 每一种情况都需要一种不同的控制。
- **控制必须保持一致。** 一项需要每个调用者都记得去做的权限检查，迟早会被遗忘。
- **可替换性很重要。** 测试和工具应当能够换入一个伪对象或本地实现，而不必修改调用者。
- **透明从来都不是完美的。** 远程调用可能失败，而且比本地调用慢；延迟创建的对象可能在首次使用时失败。代理无法完全隐藏这些。
- **每一层都会增加延迟和间接，** 这在热点路径上很重要。

## 解决方案

定义目标对象的接口，并让代理实现它。代理持有（或者知道如何获取）对真实目标对象的引用。每个方法执行与该种代理相适应的控制逻辑，然后转发给目标对象；对于远程代理，则由它自己把请求发送到网络另一端。

参与者包括：

- **目标接口（Subject）**：真实对象和代理共享的接口，这里是 `InventoryService`。
- **真实目标（Real subject）**：代理所代表的对象。对于远程代理，真实目标位于另一个进程中，而代理是它在本地的代表。
- **代理（Proxy）**：实现目标接口并控制访问。常见的种类有：
  - *远程代理*：对调用进行编码，并把它发送给位于另一个地址空间中的目标对象（`RemoteInventory`）。
  - *虚拟代理*：把代价高昂的目标对象的创建推迟到它第一次被使用时（`LazyInventory`）。
  - *保护代理*：在转发之前检查调用者的权限（`AuthorizingInventory`）。
  - *智能引用*：在访问时增加簿记工作，例如引用计数、加锁或缓存。

它与[装饰器模式](../装饰器模式/)的区别在于目的，而不在于形状。装饰器增加可选的职责，由客户端随意叠加；代理控制对其目标对象的访问，并且通常自行决定如何创建或抵达目标对象。

## 结构

```mermaid
classDiagram
    class InventoryService {
        <<interface>>
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class RemoteInventory {
        -baseUrl: string
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class LazyInventory {
        -subject: Promise~InventoryService~
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class AuthorizingInventory {
        -subject: InventoryService
        +available(sku) Promise~number~
        +adjust(sku, delta, reason) Promise~number~
    }
    class OrderService
    OrderService --> InventoryService
    InventoryService <|.. RemoteInventory
    InventoryService <|.. LazyInventory
    InventoryService <|.. AuthorizingInventory
    AuthorizingInventory o--> InventoryService : guards
    LazyInventory o--> InventoryService : creates on first use
    RemoteInventory ..> InventoryAPI : HTTP
```

`OrderService` 只依赖于 `InventoryService`。在运行时，它收到的是一个 `AuthorizingInventory`，它守护着一个 `LazyInventory`，后者在首次使用时构建一个 `RemoteInventory`；远程代理随后通过 HTTP 与真实的库存服务通信。每一个代理对调用者都是不可见的。

## 示例

目标接口和远程代理。所有的网络细节都集中在这里，所以调用者永远看不到 URL。

```typescript
interface InventoryService {
  available(sku: string): Promise<number>;
  /** Returns the new on-hand quantity. */
  adjust(sku: string, delta: number, reason: string): Promise<number>;
}

class InventoryUnavailableError extends Error {}
class ForbiddenError extends Error {}

class RemoteInventory implements InventoryService {
  constructor(private readonly baseUrl: URL, private readonly accessToken: () => Promise<string>) {}

  async available(sku: string): Promise<number> {
    const body = await this.call<{ available: number }>("GET", `/v1/skus/${encodeURIComponent(sku)}/availability`);
    return body.available;
  }

  async adjust(sku: string, delta: number, reason: string): Promise<number> {
    const body = await this.call<{ onHand: number }>("POST", `/v1/skus/${encodeURIComponent(sku)}/adjustments`, { delta, reason });
    return body.onHand;
  }

  private async call<T>(method: "GET" | "POST", path: string, payload?: object): Promise<T> {
    let res: Response;
    try {
      res = await fetch(new URL(path, this.baseUrl), {
        method,
        headers: { authorization: `Bearer ${await this.accessToken()}`, "content-type": "application/json" },
        body: payload ? JSON.stringify(payload) : undefined,
        signal: AbortSignal.timeout(2_000),
      });
    } catch (err) {
      throw new InventoryUnavailableError("inventory service unreachable", { cause: err });
    }
    if (res.status === 403) throw new ForbiddenError("inventory service refused the request");
    if (!res.ok) throw new InventoryUnavailableError(`inventory service returned ${res.status}`);
    return (await res.json()) as T;
  }
}
```

虚拟代理把代价高昂的初始化推迟到第一次调用时，并让并发的调用者共享同一次正在进行中的创建：

```typescript
class LazyInventory implements InventoryService {
  private subject: Promise<InventoryService> | undefined;

  constructor(private readonly create: () => Promise<InventoryService>) {}

  private real(): Promise<InventoryService> {
    this.subject ??= this.create().catch((err: unknown) => {
      this.subject = undefined; // allow a later call to retry creation
      throw err;
    });
    return this.subject;
  }

  async available(sku: string) { return (await this.real()).available(sku); }
  async adjust(sku: string, delta: number, reason: string) { return (await this.real()).adjust(sku, delta, reason); }
}
```

保护代理在唯一的一个地方强制执行规则。读取直接通过；写入则要经过检查：

```typescript
interface Principal { userId: string; roles: ReadonlySet<string> }

class AuthorizingInventory implements InventoryService {
  constructor(
    private readonly subject: InventoryService,
    private readonly currentPrincipal: () => Principal,
    private readonly supervisorThreshold = 100,
  ) {}

  available(sku: string) { return this.subject.available(sku); }

  adjust(sku: string, delta: number, reason: string) {
    const who = this.currentPrincipal();
    if (!who.roles.has("inventory:adjust")) {
      return Promise.reject(new ForbiddenError(`${who.userId} may not adjust stock`));
    }
    if (Math.abs(delta) > this.supervisorThreshold && !who.roles.has("inventory:supervisor")) {
      return Promise.reject(new ForbiddenError(`adjustments over ${this.supervisorThreshold} units need a supervisor`));
    }
    return this.subject.adjust(sku, delta, `${reason} [by ${who.userId}]`);
  }
}
```

装配只发生一次。调用者收到一个 `InventoryService`，永远不会知道真实对象前面站着哪些代理：

```typescript
declare function discoverService(name: string): Promise<URL>;
declare function loadClientToken(): Promise<string>;
declare function currentPrincipal(): Principal; // e.g. read from per-request context

const inventory: InventoryService = new AuthorizingInventory(
  new LazyInventory(async () => new RemoteInventory(await discoverService("inventory"), loadClientToken)),
  currentPrincipal,
);

class OrderService {
  constructor(private readonly inventory: InventoryService) {}

  async canFulfill(lines: readonly { sku: string; quantity: number }[]): Promise<boolean> {
    const levels = await Promise.all(lines.map((l) => this.inventory.available(l.sku)));
    return lines.every((l, i) => levels[i]! >= l.quantity);
  }
}

const orders = new OrderService(inventory);
console.log(await orders.canFulfill([{ sku: "BEAN-1KG", quantity: 2 }]));
```

JavaScript 还有一个内置的 `Proxy` 对象，它可以拦截任意对象上的属性访问。它是许多动态代理背后的语言特性，可以构建一个通用代理，而不必为接口的每个成员编写一个方法：

```typescript
function traced<T extends object>(target: T, onCall: (method: string, ms: number) => void): T {
  return new Proxy(target, {
    get(obj, prop, receiver) {
      const value: unknown = Reflect.get(obj, prop, receiver);
      if (typeof value !== "function") return value;
      return async (...args: unknown[]) => {
        const started = performance.now();
        try {
          return await value.apply(obj, args);
        } finally {
          onCall(String(prop), performance.now() - started);
        }
      };
    },
  });
}

const observed = traced(inventory, (method, ms) => console.log(`inventory.${method} took ${ms.toFixed(1)} ms`));
```

像 `traced` 这样的通用代理很方便，但绕开了编译器对每个方法的视角，所以只把它们留给真正统一的关注点，并对它们进行充分的测试。

## 何时使用

- 真实对象位于另一个进程或另一台机器上，而你希望调用者通过一个本地接口来使用它（远程代理、客户端桩）。
- 真实对象的创建或加载代价高昂，而许多代码路径从不使用它（虚拟代理）。
- 在抵达真实对象之前，必须一致地检查访问权限（保护代理）。
- 你需要在每次访问时进行簿记：引用计数、加锁、审计、缓存结果，或者追踪脏状态（智能引用）。
- 你希望在测试或工具中替换真实对象，而不修改调用者。

## 何时不使用

- 你想以可叠加的层次增加由客户端选择的可选行为，例如日志或指标。那是[装饰器模式](../装饰器模式/)，尽管代码看起来很像。
- 客户端所需的接口与目标对象的接口不同。那是[适配器模式](../适配器模式/)。
- 你想在多个对象之上提供一个更简单的接口。那是[外观模式](../外观模式/)。
- 隐藏网络会误导调用者。一个看起来像本地调用的远程调用，会招致频繁交互、延迟沉重的用法；[分布式计算的谬误](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing)在这里同样适用。有时，一个显式异步的、粗粒度的客户端比一个透明的代理更诚实。
- 这项关注点属于进程之外，例如一个服务的每一次出站调用所需的双向 TLS、重试或路由。[大使模式](../大使模式/)或服务网格代理可以在不修改代码的情况下处理这些。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 调用者对位置、生命周期和访问规则一无所知 | 透明可能隐藏调用者本应重视的延迟和失败模式 |
| 访问控制和簿记集中在一个地方 | 又多了一层需要调试，栈跟踪也变得更长 |
| 代价高昂的目标对象只在需要时才创建 | 延迟创建把失败从启动时挪到了首次使用时，更难被发现 |
| 便于在测试和本地工具中替换 | 对代理和目标对象进行的标识检查（`===`、`instanceof`）结果不同 |
| 通用代理（动态的或语言层面的）可以一次覆盖许多接口 | 动态代理削弱了静态类型，其属性访问语义可能出人意料 |

核心矛盾在于透明与诚实之间。代理之所以有价值，恰恰因为调用者无法把它与真实对象区分开来，但有些差异，比如一次网络往返或一次权限失败，正是调用者应当在设计时考虑的。让接口如实反映这些现实（异步的方法、`InventoryUnavailableError` 和 `ForbiddenError` 这样的有类型错误），只让代理隐藏那些对调用者确实无关紧要的东西。

## 实现要点

- **让接口适应最慢的那个实现。** 如果目标对象可能是远程的，它的接口就应当是异步的，错误也应当是显式的，即使对于本地实现也是如此。
- **延迟创建需要注意并发。** 缓存创建过程的 promise，而不是结果，这样两个并发的首次调用就不会创建出两个目标对象；并在失败时清除它，以免暂时性错误被永久缓存。
- **决定由谁拥有目标对象。** 虚拟代理或远程代理通常负责创建和销毁它的目标对象；保护代理通常是接收一个目标对象。要写进文档，尤其是当目标对象持有连接时。
- **保护代理是第二道防线。** 远程服务仍然必须执行授权。客户端的检查能给出快速、友好的错误，但它永远不应是唯一的检查。
- **缓存代理需要失效规则。** 即使只把 `available` 缓存几秒钟，也可能导致超卖；要决定你能容忍的数据陈旧程度，或者使用带有显式过期时间的[旁路缓存](../旁路缓存/)。
- **了解语言特性。** JavaScript 的 `Proxy` 和 `Reflect`、Java 的 `java.lang.reflect.Proxy`，以及 .NET 的 `DispatchProxy` 都能在运行时创建代理。根据接口定义语言（gRPC、OpenAPI）生成的桩，是在构建时产生的远程代理。
- **名称冲突。** [延迟加载](../延迟加载/)把虚拟代理列为它的形式之一。企业集成中的[智能代理](../智能代理/)是一种追踪请求-应答消息的消息模式，而不是这个对象模式。

## 已知应用

- JavaScript 的 `Proxy` 对象在 ECMAScript 2015 中被标准化，它驱动着 Vue 3 的响应式系统和 Immer 的草稿对象。
- Java 的 `java.lang.reflect.Proxy` 在运行时创建动态代理；Spring 框架使用 JDK 动态代理或由 CGLIB 生成的子类，在 bean 周围施加事务和安全控制。
- Hibernate 为延迟加载的关联返回代理，在首次访问时从数据库加载真实的实体。
- gRPC 和 Java RMI（远程方法调用）生成客户端桩，它们就是服务器对象的远程代理。
- .NET 的 Moq 和 Java 的 Mockito 等模拟库会生成记录并验证调用的代理对象。

## 相关模式

- [装饰器模式](../装饰器模式/)：结构相同；装饰器增加由客户端选择的、可叠加的职责，而代理控制访问，并且常常管理它的目标对象。
- [适配器模式](../适配器模式/)：为它的目标对象提供一个不同的接口；代理提供的是同一个接口。
- [外观模式](../外观模式/)：在许多对象之上提供一个新的、更简单的接口；代理则是一个对象的替身。
- [延迟加载](../延迟加载/)：用于推迟加载的企业模式，虚拟代理是它的实现方式之一。
- [延迟初始化](../延迟初始化/)：在对象内部推迟创建；虚拟代理则从外部透明地做到这一点。
- [大使模式](../大使模式/)：一个部署在服务旁边、进程之外的代理，代表服务处理网络方面的关注点。
- [智能代理](../智能代理/)：一个在请求-应答流程中追踪消息的企业集成模式；名字相似，问题不同。
- [远程过程调用](../远程过程调用/)：一种集成方式，远程代理让它看起来就像本地调用。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。代理模式最初的目录条目，包括远程代理、虚拟代理和保护代理。
- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。收录了代理模式，并给出了一组详细的变体。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 11 章讲解了远程代理、虚拟代理和保护代理。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。关于数据访问中的虚拟代理，参见“Lazy Load”。<https://martinfowler.com/eaaCatalog/lazyLoad.html>
- MDN Web Docs，“Proxy”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Proxy>
- Microsoft，“Ambassador pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/ambassador>
- Refactoring.Guru，“Proxy”。<https://refactoring.guru/design-patterns/proxy>
- Wikipedia，“Proxy pattern”。<https://en.wikipedia.org/wiki/Proxy_pattern>
