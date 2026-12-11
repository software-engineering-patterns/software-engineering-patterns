---
title: 拦截器模式
slug: 拦截器模式
category: object-oriented-design
kind: pattern
summary: 让一个框架在其处理过程中定义明确的节点上，调用已注册的扩展，并把一个上下文对象传给它们，使新的服务无需修改框架就能加入。
aliases:
  - 拦截器
  - Interceptor
tags:
  - posa
  - frameworks
  - extensibility
  - cross-cutting-concerns
related:
  - 责任链模式
  - 装饰器模式
  - 请求管道
  - 代理模式
  - 观察者模式
  - 插件模式
  - 微内核架构
  - 开闭原则
---
# 拦截器模式

## 概要

拦截器是一段代码，当框架内部发生某个特定事件时，框架会自动调用它，比如一个请求到达、一条消息即将被发送、一次调用已经返回。框架定义拦截点和接口，把一个描述该事件的上下文对象交给每一个已注册的拦截器，并让它观察或改变接下来发生的事情。身份认证、审计、指标和追踪被加入到框架之中，而无需任何人编辑框架的代码。

## 意图

通过定义拦截点、一个拦截器接口，以及一个用上下文对象调用已注册拦截器的分发器，让服务可以被透明地加入框架，并在某些事件发生时被自动触发。这是 *Pattern-Oriented Software Architecture, Volume 2*（POSA2）中给出的意图，这里的措辞稍短一些。

## 问题

假设你负责维护一个订单管理平台中每个服务都在使用的内部命令总线。各个团队发送 `PlaceOrder`、`CancelOrder` 和 `IssueRefund` 等命令，而你的总线把每个命令路由到它的处理器。它运行良好，团队们也很喜欢它。

然后，需求开始涌来。安全团队希望每一个命令都根据调用者的权限进行检查。财务部门希望每一笔退款都有一条审计记录，包括是谁发起的，以及是否成功。平台团队希望按命令类型统计延迟直方图。可观测性团队希望在每个处理器周围加上一个追踪跨度（span）。一个产品团队希望在维护窗口期间拒绝命令。

你可以把这些全都加进总线的 `dispatch` 方法里。不出一个季度，`dispatch` 就会变成 300 行的条件判断，总线的每一次发布都背负着五个团队的关注点，而那个想要维护开关的产品团队，不得不等待你的发布列车。更糟的是，下一个需求是你无法预测的，而满足它的唯一方式就是再次修改框架。

总线自己的工作是路由。这些是[横切关注点](https://en.wikipedia.org/wiki/Cross-cutting_concern)：它们适用于每一个命令，却不属于任何一个命令。团队们真正需要的，是一种被认可的方式，能在特定的时刻挂接到总线上，看到正在发生什么，偶尔还能改变它，而无需分叉或编辑总线。

## 背景与制约因素

- **框架比它们的需求活得更久。** 一个框架会被许多应用复用，而这些应用的需要是框架作者无法预见的。
- **核心应当保持小而稳定。** 加入核心的每一个关注点，都是每一个用户都要为之付出代价、每一次发布都必须携带的关注点。
- **扩展需要真实的信息。** 一个审计钩子如果看不到命令、调用者和结果，就毫无用处。
- **有些扩展必须能够进行干预。** 授权必须能够阻止一个命令；一个租户过滤器可能需要改写它。
- **扩展不应能够破坏一切。** 一个可以完全访问框架内部的拦截器可能会破坏它；访问必须受到控制。
- **顺序很重要。** 授权应当在审计记录“已尝试”之前运行，而追踪应当包裹住一切。
- **开销很重要。** 拦截点位于热点路径上；在没有任何监听者时，它们几乎不应产生任何代价。

## 解决方案

找出框架中扩展会关心的事件，并把每一个事件变成一个拦截点。为每一个拦截点定义一个带有回调方法的拦截器接口，以及一个上下文对象，它暴露事件的数据，外加一组受控的操作（读取命令、替换负载、否决调用）。在每一个拦截点上提供一个分发器，应用程序通过它注册和移除拦截器。当框架到达这个拦截点时，它构建上下文，并请求分发器调用每一个已注册的拦截器。

参与者包括：

- **具体框架（Concrete framework）**：运行核心流程的可复用基础设施（命令总线、对象请求代理、HTTP 服务器）。
- **拦截点（Interception points）**：流程中定义明确的时刻，例如“分发之前”、“分发之后”和“出错时”。
- **拦截器（Interceptor）**：扩展所实现的接口，它所支持的每一个拦截点对应一个回调。
- **具体拦截器（Concrete interceptors）**：服务本身：授权、审计、指标。
- **上下文对象（Context object）**：在一个拦截点上可用的信息和操作。交给拦截器的是一个上下文，而不是框架本身，正是这一点让它们无法触及内部。
- **分发器（Dispatcher）**：持有某个拦截点上已注册的拦截器，为它们排序，并调用它们。
- **应用程序（Application）**：向分发器注册拦截器，通常在启动时，有时在运行时。

与简单回调的关键区别在于设计：框架作者事先决定了哪里允许扩展、扩展可以看到什么，以及它可以改变什么。这让拦截成为一种有计划的扩展机制，而不是事后的补救，并让框架对修改保持封闭、同时对扩展保持开放，这就是应用于基础设施的[开闭原则](../开闭原则/)。

## 结构

```mermaid
sequenceDiagram
    participant App as Application
    participant Bus as CommandBus (framework)
    participant D as Dispatcher
    participant Auth as AuthorizationInterceptor
    participant Audit as AuditInterceptor
    participant H as Handler
    App->>D: register(Auth), register(Audit)
    App->>Bus: send(IssueRefund)
    Bus->>D: beforeDispatch(context)
    D->>Auth: beforeDispatch(context)
    Auth-->>D: ok (or context.reject)
    D->>Audit: beforeDispatch(context)
    Bus->>H: handle(command)
    H-->>Bus: result
    Bus->>D: afterDispatch(context with result)
    D->>Audit: afterDispatch(context)
    Bus-->>App: result
```

应用程序只注册一次拦截器。对于每一个命令，总线到达它的“分发之前”拦截点，构建一个上下文，并把它交给分发器，后者按顺序调用每一个拦截器。任何一个拦截器都可以通过上下文否决这个命令。如果没有拦截器这样做，总线就调用处理器，然后到达“分发之后”拦截点，并附上结果重复这一过程。处理器永远不知道拦截器的存在。

## 示例

下面的命令总线有三个拦截点，以及一个按优先级为拦截器排序的分发器。拦截器接收到一个上下文，它暴露命令和调用者，允许它们为后续的拦截器附加属性，并提供一种唯一的、受控的方式来停止处理。

```typescript
interface Command {
  readonly type: string;
  readonly payload: Record<string, unknown>;
}

interface Caller {
  userId: string;
  roles: readonly string[];
}

export class CommandRejectedError extends Error {
  constructor(public readonly commandType: string, public readonly reason: string) {
    super(`${commandType} rejected: ${reason}`);
    this.name = "CommandRejectedError";
  }
}

export class DispatchContext {
  readonly startedAt = performance.now();
  readonly attributes = new Map<string, unknown>();
  result?: unknown;
  error?: unknown;

  constructor(readonly command: Command, readonly caller: Caller) {}

  reject(reason: string): never {
    throw new CommandRejectedError(this.command.type, reason);
  }
}

export interface CommandInterceptor {
  readonly name: string;
  readonly priority?: number; // lower runs first
  beforeDispatch?(context: DispatchContext): void | Promise<void>;
  afterDispatch?(context: DispatchContext): void | Promise<void>;
  onError?(context: DispatchContext): void | Promise<void>;
}

type InterceptionPoint = "beforeDispatch" | "afterDispatch" | "onError";

class InterceptorDispatcher {
  private interceptors: CommandInterceptor[] = [];

  register(interceptor: CommandInterceptor): () => void {
    this.interceptors = [...this.interceptors, interceptor].sort(
      (a, b) => (a.priority ?? 100) - (b.priority ?? 100),
    );
    return () => {
      this.interceptors = this.interceptors.filter((i) => i !== interceptor);
    };
  }

  async fire(point: InterceptionPoint, context: DispatchContext): Promise<void> {
    // "after" and "error" run in reverse order so outer interceptors see the final outcome.
    const ordered = point === "beforeDispatch" ? this.interceptors : this.interceptors.toReversed();
    for (const interceptor of ordered) {
      await interceptor[point]?.(context);
    }
  }
}

type Handler = (command: Command, caller: Caller) => Promise<unknown>;

export class CommandBus {
  private readonly handlers = new Map<string, Handler>();
  readonly interceptors = new InterceptorDispatcher();

  handle(type: string, handler: Handler): void {
    this.handlers.set(type, handler);
  }

  async send<T = unknown>(command: Command, caller: Caller): Promise<T> {
    const handler = this.handlers.get(command.type);
    if (!handler) throw new Error(`No handler for ${command.type}`);

    const context = new DispatchContext(command, caller);
    try {
      await this.interceptors.fire("beforeDispatch", context);
      context.result = await handler(command, caller);
      await this.interceptors.fire("afterDispatch", context);
      return context.result as T;
    } catch (error) {
      context.error = error;
      await this.interceptors.fire("onError", context);
      throw error;
    }
  }
}
```

现在是具体的拦截器。每一个都是专注于一个关注点的小对象，并且它们都不触及总线的内部：

```typescript
const permissions: Record<string, string> = {
  IssueRefund: "finance",
  CancelOrder: "support",
};

const authorization: CommandInterceptor = {
  name: "authorization",
  priority: 10,
  beforeDispatch(context) {
    const required = permissions[context.command.type];
    if (required && !context.caller.roles.includes(required)) {
      context.reject(`caller lacks role "${required}"`);
    }
  },
};

const audit = (log: AuditLog): CommandInterceptor => ({
  name: "audit",
  priority: 20,
  async afterDispatch(context) {
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome: "succeeded" });
  },
  async onError(context) {
    const outcome = context.error instanceof CommandRejectedError ? "rejected" : "failed";
    await log.append({ type: context.command.type, userId: context.caller.userId, outcome });
  },
});

const metrics = (histogram: Histogram): CommandInterceptor => ({
  name: "metrics",
  priority: 0,
  afterDispatch: (context) => histogram.observe(context.command.type, performance.now() - context.startedAt),
  onError: (context) => histogram.observe(`${context.command.type}:error`, performance.now() - context.startedAt),
});

interface AuditLog { append(entry: { type: string; userId: string; outcome: string }): Promise<void> }
interface Histogram { observe(label: string, ms: number): void }
declare const auditLog: AuditLog;
declare const commandLatency: Histogram;

// Application wiring
const bus = new CommandBus();
bus.handle("IssueRefund", async (command) => ({ refundId: `rf_${command.payload.orderId}` }));

bus.interceptors.register(metrics(commandLatency));
bus.interceptors.register(authorization);
bus.interceptors.register(audit(auditLog));

// A maintenance window can be switched on and off at run time.
const stopMaintenance = bus.interceptors.register({
  name: "maintenance",
  priority: 5,
  beforeDispatch: (context) => context.reject("platform is in a maintenance window"),
});
stopMaintenance();

const refund = await bus.send<{ refundId: string }>(
  { type: "IssueRefund", payload: { orderId: "ord_1042", amountCents: 2_500 } },
  { userId: "u_17", roles: ["finance"] },
);
console.log(refund.refundId); // rf_ord_1042
```

总线对角色、审计日志或直方图一无所知。下个月增加一个追踪拦截器，只需一个新对象和一次 `register` 调用。上下文对象是守门人：拦截器可以读取命令、记录属性以及拒绝，但它们无法替换处理器，也无法清空注册表。

## 何时使用

- 你在构建一个框架、中间件或平台，许多应用会使用它，而你无法预测它们的横切需求。
- 几个相互独立的关注点（安全、审计、指标、追踪、租户隔离）需要观察或影响同一个核心流程。
- 扩展必须能够在不重新编译或重新部署框架的情况下被加入、移除或重新排序，有时是在运行时。
- 你希望精确地控制扩展可以看到什么、做什么，而不是让它们去继承或修补核心。
- 你已经有一个天然的事件结构（请求进入、响应发出、出错），它可以映射到少数几个拦截点上。

## 何时不使用

- 你在编写只有一个流程、一两个关注点的应用代码。直接调用函数即可。
- 你需要包装的是单个对象，而不是一个框架。[装饰器模式](../装饰器模式/)或[代理模式](../代理模式/)更简单，不需要注册、优先级或上下文类型。
- 每一步都应当决定是否把控制权传给下一步，并且可以随意短路。那是[职责链模式](../责任链模式/)或者中间件式的[请求管道](../请求管道/)，其中每个元素都显式地调用 `next()`。
- 监听者只需要被告知发生了某件事，并且绝不能影响它。普通的[观察者模式](../观察者模式/)通知就足够了。
- 拦截点会细粒度到如此程度（每一次方法调用），以至于你真正想要的是面向切面编程或语言层面的代理，以及随之而来的所有可调试性代价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的服务无需修改框架就能加入 | 控制流变得隐式；阅读总线的代码并不能告诉你什么会运行 |
| 关注点被分离成一个个小的、可以独立测试的对象 | 拦截器的顺序是微妙缺陷的一个来源 |
| 拦截器可以在运行时注册和移除 | 每一个拦截点都会增加开销，即使它很少被使用 |
| 上下文对象限制了扩展可以触碰的东西 | 预先设计正确的拦截点和上下文很难；太少则无用，太多则成为维护负担 |
| 框架获得了一个稳定的、有文档的扩展表面 | 一个行为不端的拦截器（缓慢、抛出异常、随意修改）会拖累每一个请求 |

核心矛盾在于开放与控制之间。每一个拦截点、上下文上的每一个字段，都是对扩展作者的一项承诺，而承诺是很难收回的。拦截点太少，人们就会分叉你的框架；太多，你就再也无法重构它。从人们实际提出的关注点出发，暴露能够满足它们的最窄的上下文，并且只在一个真实的拦截器需要时才增加拦截点。

## 实现要点

- **显式地定义顺序。** 使用优先级或具名的阶段，而不是注册顺序。以相反的顺序运行“之后”的回调，使第一个进入的拦截器包裹住其他所有拦截器，正如示例所做的那样。
- **决定错误如何传播。** 一个失败的审计拦截器应当让命令失败吗？通常不应当；把非关键的拦截器包装起来，让它们的错误被记录并吞掉，只让授权这样的守门人抛出异常。
- **让上下文保持狭窄。** 暴露数据和少数几个操作，而不是框架实例。一个暴露一切的上下文，会把这个模式变成猴子补丁。
- **让空的情形保持廉价。** 当某个拦截点上没有注册任何拦截器时，跳过构建上下文或遍历。
- **考虑一个接口还是多个接口。** POSA2 讨论了两种做法：带有许多回调的单一拦截器接口，以及每个拦截点一个接口。TypeScript 中的可选方法让单一接口的形式很方便。
- **避免重入带来的意外。** 一个通过同一条总线发送另一个命令的拦截器，可能会递归地触发它自己；要检测或禁止这种情况。
- **单独测试拦截器。** 每一个具体拦截器都可以通过手工构造一个上下文来测试；对框架则只需用一个记录型拦截器测试一次，断言各个拦截点按顺序触发。

## 已知应用

- CORBA 可移植拦截器（Portable Interceptors），它让 ORB（对象请求代理）在客户端和服务器端调用请求拦截器；POSA2 在很大程度上借鉴了这一脉络。
- Jakarta EE（原 Java EE）拦截器，通过 `@AroundInvoke` 及相关注解应用于受管 bean。
- 在大多数语言实现中，gRPC 都为一元调用和流式调用提供了客户端和服务器端的拦截器。
- JavaScript HTTP 客户端中的 Axios 请求和响应拦截器。
- Spring MVC 的 `HandlerInterceptor`，带有 `preHandle`、`postHandle` 和 `afterCompletion` 回调。
- Apache CXF 和许多企业服务总线，用按阶段组织的拦截器构建了它们的整个处理链。

## 相关模式

- [职责链模式](../责任链模式/)：每个处理者显式地把控制权向后传递；拦截器则由分发器在固定的节点上调用，它们自己并不驱动流程。
- [请求管道](../请求管道/)：用 `next()` 调用包裹请求的中间件；许多框架把它们的中间件称为“拦截器”，两者在实践中界限模糊。
- [装饰器模式](../装饰器模式/)：包装一个对象以增加行为；拦截器模式则为框架的事件增加行为，作用于它所处理的每一个请求。
- [代理模式](../代理模式/)：一个可以拦截对某个对象的调用的替身；动态代理是实现拦截点的一种常见方式。
- [观察者模式](../观察者模式/)：只通知，不施加影响；拦截器还可以否决或修改。
- [插件模式](../插件模式/)和[微内核架构](../微内核架构/)：更宽泛的可扩展性方法，其中拦截器常常是挂接的机制。
- [开闭原则](../开闭原则/)：拦截点在框架中付诸实践的原则。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。拦截器模式最初的描述。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Frank Buschmann、Kevlin Henney 和 Douglas C. Schmidt，*Pattern-Oriented Software Architecture, Volume 4: A Pattern Language for Distributed Computing*，Wiley，2007 年。把拦截器放在一个更大的中间件模式语言之中。
- Jakarta EE，“Jakarta Interceptors”规范。<https://jakarta.ee/specifications/interceptors/>
- gRPC 文档，“Interceptors”。<https://grpc.io/docs/guides/interceptors/>
- Axios 文档，“Interceptors”。<https://axios-http.com/docs/interceptors>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。关于职责链、装饰器和代理，它们是拦截器最常被拿来比较的模式。
- Wikipedia，“Interceptor pattern”。<https://en.wikipedia.org/wiki/Interceptor_pattern>
