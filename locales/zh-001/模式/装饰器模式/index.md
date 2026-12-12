---
title: 装饰器模式
slug: 装饰器模式
category: object-oriented-design
kind: pattern
summary: 用另一个接口相同的对象包装一个对象，在委托之前或之后增加行为，使各项职责可以在运行时层层叠加，而无需子类化。
aliases:
  - 包装器
  - Wrapper
tags:
  - gof
  - structural
  - composition
  - cross-cutting-concerns
related:
  - 代理模式
  - 适配器模式
  - 组合模式
  - 策略模式
  - 责任链模式
  - 拦截器模式
  - 组合优于继承
  - 开闭原则
---
# 装饰器模式

## 概要

装饰器实现与它所包装的对象相同的接口，把每一次调用转发给被包装对象，并在调用进入或返回的途中增加一些东西：日志、重试、缓存、指标、校验、压缩。由于装饰器看起来与它所包装的东西一模一样，装饰器可以层层嵌套，而每一层都保持小巧，并且对其他层一无所知。这是在运行时为单个对象增加职责的面向对象方式，而不是在编译时为整个类增加职责。

## 别名

包装器（Wrapper），这是《设计模式》一书给出的别名。[适配器模式](../适配器模式/)也被称为包装器，两者共用这个名字，所以要明确说明你指的是哪一个。TypeScript 的 `@decorator` 语法和 Python 的 `@decorator` 语法是语言特性，背后的想法相关（包装一个函数或类），但与这个模式并不是一回事。

## 意图

动态地给一个对象添加一些额外的职责。就扩展功能而言，装饰器模式提供了一种比子类化更为灵活的替代方案。“动态地”很重要：你在组装对象时决定应用哪些层，而不是在声明类时。

## 问题

你的结账服务通过一个 `PaymentGateway` 接口调用支付服务商，这个接口只有一个方法 `charge`。一年下来，需求不断累积。运维团队希望记录每一笔扣款的耗时和结果。财务团队希望每家服务商都有一个指标。服务商偶尔会返回 503（服务不可用），所以以这种方式失败的扣款应当重试，但必须带上幂等键，确保客户永远不会被扣款两次。风控团队希望超过某个阈值的扣款经过一道额外的检查。而在预发布环境中，这一切都不应该访问网络。

第一次尝试是子类化：`LoggingStripeGateway`，然后是 `RetryingLoggingStripeGateway`，再为第二家服务商写同样的一对。每一种组合都是一个类，而各项关注点的顺序被固化在了继承体系中。第二次尝试把一切都塞进了一个由标志控制的 `StripeGateway.charge` 方法（`if (config.retry)`、`if (config.log)`），结果这个方法有 200 行长，而特定于服务商的代码根本无从找起。现在，重试逻辑的测试需要一个伪 HTTP 服务器，因为重试和 HTTP 住在同一个方法里。

你希望每一项关注点都是一个独立的小对象，可以按环境添加、移除或重新排序，而不必触碰服务商客户端，也不必为每一种组合写一个类。

## 背景与制约因素

- **各项职责是可选的、可组合的。** 生产环境需要日志、指标和重试；测试什么都不需要；批处理作业需要重试但不需要风控检查。
- **顺序很重要。** 把日志放在重试循环之外，每笔扣款记录一条；放在里面，每次尝试记录一条。你希望这个选择是可见的、容易修改的。
- **核心对象应当保持专注。** 服务商客户端应当只了解 HTTP 和服务商的 API，别的一概不管。
- **子类化无法扩展。** 每增加一项可选关注点，子类的数量就翻一倍，而继承在编译时就把组合固定了下来。
- **调用者不应察觉。** 结账流程依赖于 `PaymentGateway`，在增加一层时不应发生变化。
- **每一层都有代价。** 每个包装器都会增加一个栈帧、一个调试时需要查看的地方，还可能增加延迟。

## 解决方案

让每个装饰器拥有与它所装饰的组件相同的接口，并持有对该组件的引用。装饰器的每个方法完成自己额外的工作，然后委托给被包装的组件。客户端按需构建自己的层叠结构：把一个具体组件包装进一个装饰器，再把它包装进另一个装饰器，以此类推，然后把最外层的对象交给需要 `PaymentGateway` 的代码。

参与者包括：

- **组件（Component）**：所有对象共享的接口，例如 `PaymentGateway`。
- **具体组件（Concrete component）**：完成真正工作的对象，例如 `HttpPaymentGateway`。
- **装饰器（Decorator）**：实现组件接口、并持有对另一个组件的引用的对象。当接口有多个方法时，常见的做法是提供一个默认转发所有方法的基础装饰器类。
- **具体装饰器（Concrete decorators）**：`LoggingGateway`、`RetryingGateway`、`MetricsGateway`，每一个增加一项职责。

装饰器依赖于[组合优于继承](../组合优于继承/)，并让组件保持[对扩展开放、对修改封闭](../开闭原则/)：你通过增加一个类来扩展行为，而不是编辑服务商客户端。

## 结构

```mermaid
classDiagram
    class PaymentGateway {
        <<interface>>
        +charge(request) Promise~ChargeResult~
    }
    class HttpPaymentGateway {
        +charge(request) Promise~ChargeResult~
    }
    class LoggingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class RetryingGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    class MetricsGateway {
        -inner: PaymentGateway
        +charge(request) Promise~ChargeResult~
    }
    PaymentGateway <|.. HttpPaymentGateway
    PaymentGateway <|.. LoggingGateway
    PaymentGateway <|.. RetryingGateway
    PaymentGateway <|.. MetricsGateway
    LoggingGateway o--> PaymentGateway : wraps
    RetryingGateway o--> PaymentGateway : wraps
    MetricsGateway o--> PaymentGateway : wraps
```

每个装饰器既是一个 `PaymentGateway`，又拥有一个 `PaymentGateway`。在运行时，这些对象形成一条链：`Logging → Metrics → Retrying → Http`。一次调用进入最外层的装饰器，每一层完成自己的部分并把调用向内传递，而结果再以相反的顺序穿过同样的层返回出来。

## 示例

组件接口和具体组件。服务商客户端了解它的 API，别的一概不知。

```typescript
interface ChargeRequest {
  orderId: string;
  amountCents: number;
  currency: "USD" | "EUR";
  paymentMethodToken: string;
  idempotencyKey: string;
}

type ChargeResult =
  | { status: "succeeded"; chargeId: string }
  | { status: "declined"; reason: string };

interface PaymentGateway {
  charge(request: ChargeRequest): Promise<ChargeResult>;
}

class TransientPaymentError extends Error {}

class HttpPaymentGateway implements PaymentGateway {
  constructor(private readonly baseUrl: string, private readonly apiKey: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const res = await fetch(new URL("/v1/charges", this.baseUrl), {
      method: "POST",
      headers: {
        authorization: `Bearer ${this.apiKey}`,
        "content-type": "application/json",
        "idempotency-key": req.idempotencyKey,
      },
      body: JSON.stringify({ amount: req.amountCents, currency: req.currency, source: req.paymentMethodToken }),
      signal: AbortSignal.timeout(5_000),
    });
    if (res.status >= 500 || res.status === 429) throw new TransientPaymentError(`provider returned ${res.status}`);
    const body = (await res.json()) as { id?: string; error?: { message: string } };
    return res.ok && body.id
      ? { status: "succeeded", chargeId: body.id }
      : { status: "declined", reason: body.error?.message ?? "unknown" };
  }
}
```

每个装饰器只做一件事，其余的都委托出去：

```typescript
interface Logger { info(msg: string, data: object): void; warn(msg: string, data: object): void }
interface Metrics { timing(name: string, ms: number, tags: Record<string, string>): void }

class LoggingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly log: Logger) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    try {
      const result = await this.inner.charge(req);
      this.log.info("charge finished", { orderId: req.orderId, status: result.status, ms: performance.now() - started });
      return result;
    } catch (err) {
      this.log.warn("charge failed", { orderId: req.orderId, error: String(err), ms: performance.now() - started });
      throw err;
    }
  }
}

class MetricsGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly metrics: Metrics, private readonly provider: string) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    const started = performance.now();
    let outcome = "error";
    try {
      const result = await this.inner.charge(req);
      outcome = result.status;
      return result;
    } finally {
      this.metrics.timing("payments.charge", performance.now() - started, { provider: this.provider, outcome });
    }
  }
}

class RetryingGateway implements PaymentGateway {
  constructor(private readonly inner: PaymentGateway, private readonly attempts = 3, private readonly baseDelayMs = 200) {}

  async charge(req: ChargeRequest): Promise<ChargeResult> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.inner.charge(req); // same idempotency key on every attempt
      } catch (err) {
        if (!(err instanceof TransientPaymentError) || attempt >= this.attempts) throw err;
        const delay = this.baseDelayMs * 2 ** (attempt - 1) * (0.5 + Math.random());
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

组装按环境在一个地方进行。顺序是显式的，也容易修改：

```typescript
function buildGateway(env: "production" | "test", deps: { log: Logger; metrics: Metrics }): PaymentGateway {
  if (env === "test") {
    return { charge: async (req) => ({ status: "succeeded", chargeId: `test_${req.orderId}` }) };
  }
  const http = new HttpPaymentGateway("https://api.payments.example", "sk_live_from_secret_store");
  // Log once per charge (outside), measure per attempt (inside retry).
  return new LoggingGateway(new RetryingGateway(new MetricsGateway(http, deps.metrics, "acme-pay")), deps.log);
}

const gateway = buildGateway("production", {
  log: { info: (m, d) => console.log(m, d), warn: (m, d) => console.warn(m, d) },
  metrics: { timing: () => {} },
});

const result = await gateway.charge({
  orderId: "ord_8812",
  amountCents: 4_999,
  currency: "USD",
  paymentMethodToken: "pm_card_visa",
  idempotencyKey: crypto.randomUUID(),
});
```

每个装饰器都可以借助一个两行的内层伪网关单独测试：一个先抛出两次 `TransientPaymentError`、然后成功的伪对象，就是重试测试所需的全部东西。不需要 HTTP 服务器。

对于只有一个函数的接口，装饰器也可以是一个[高阶函数](https://en.wikipedia.org/wiki/Higher-order_function)，它接收一个函数，并返回一个签名相同的函数：

```typescript
type Charge = PaymentGateway["charge"];

const withTiming = (name: string, fn: Charge): Charge => async (req) => {
  const t = performance.now();
  try { return await fn(req); } finally { console.log(name, Math.round(performance.now() - t), "ms"); }
};
```

## 何时使用

- 你需要为接口背后的对象增加可选的、可组合的职责（日志、指标、缓存、重试、授权、校验、压缩、加密）。
- 不同的环境或客户需要同样一组关注点的不同组合。
- 子类化会为每一种组合产生一个类，或者要扩展的类是密封的、第三方的或自动生成的。
- 你希望核心对象专注于自己的领域，把横切关注点推到一个个独立的、可单独测试的类中。
- 你想为一个实例增加行为，而不影响同一个类的其他实例。

## 何时不使用

- 增加的行为改变了接口（重命名方法、改变参数）。那是[适配器模式](../适配器模式/)。
- 你需要控制对一个对象的访问、延迟创建它，或者充当一个远程对象的替身，而且不应由客户端来组装这些层。那是[代理模式](../代理模式/)，它结构相同，但目的不同。
- 这项关注点适用于框架流水线中的每一个请求（每个 HTTP 请求、每条消息）。注册一次的中间件或[拦截器模式](../拦截器模式/)，比逐个包装对象更简单。
- 接口很宽（二十个方法），而装饰器只关心其中一个。每个装饰器都必须转发其余所有方法，既繁琐又容易出错；应先把接口收窄。
- 调用者依赖于对象标识或具体类型（`instanceof HttpPaymentGateway`）。包装器会同时破坏这两者。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 职责可以在运行时按实例添加和组合 | 小对象很多；层叠结构比单个类更难看清 |
| 每项关注点都小巧、专注、可单元测试 | 包装的顺序会改变行为，而顺序错误是很隐蔽的缺陷 |
| 核心组件保持不变 | 被包装的对象失去了标识和具体类型 |
| 避免了因组合而导致的子类爆炸 | 宽接口的每一个方法都必须被转发 |
| 接口相同，所以调用者无需改变 | 栈跟踪和调试器会显示一层又一层的委托 |

核心矛盾在于可组合性与可见性之间。装饰器让你可以自由地混合各项关注点，但一次调用的行为现在取决于在别处做出的组装决定。把这种组装放在每个环境一个的函数中，以装饰器所增加的那一项职责来命名它，并且至少测试一次组合后的层叠结构，因为顺序（例如，缓存位于授权之内还是之外）可能就是正确与不安全之间的区别。

## 实现要点

- **让装饰器保持透明。** 装饰器应当遵守组件的契约。如果它吞掉错误或改变结果类型，调用者会大吃一惊。应当在接口中把这类行为明确表达出来。
- **仔细考虑顺序。** 把重试放在[断路器](../断路器/)之内，每次调用计一次失败；放在之外，每次尝试计一次失败。把缓存放在授权之外，可能会把一个用户的数据提供给另一个用户。把预期的顺序写在组装代码旁边。
- **转发一切。** 对于多方法的接口，编写一个把每个方法都转发给 `inner` 的基类，让具体装饰器只重写它们要改变的部分。只有当类声明了 `implements` 该接口时，TypeScript 才会标出缺失的方法。
- **重试需要幂等性。** 重试装饰器只能包装可以安全重复执行的操作，或者必须像示例中那样携带一个幂等键。参见[重试](../重试/)。
- **不要与语言层面的装饰器相混淆。** TypeScript 5.0 支持标准的 ECMAScript 装饰器（作用于类或方法上的 `@logged`），它们是在定义时应用的元编程钩子。它们可以为整个类实现这个模式，但模式本身讲的是在运行时包装对象。
- **利用你的依赖注入容器。** 许多依赖注入容器都可以在一个服务周围注册装饰器，这让组装保持声明式。
- **与策略模式区分开来。** 《设计模式》一书说得很妙：装饰器改变的是对象的外壳，而[策略模式](../策略模式/)改变的是对象的内核。

## 已知应用

- Java I/O：`BufferedInputStream`、`DataInputStream` 和 `GZIPInputStream` 包装任意一个 `InputStream`，分别增加缓冲、类型化读取或解压缩。
- .NET 流：`BufferedStream`、`GZipStream` 和 `CryptoStream` 包装另一个 `Stream`。
- .NET 的 `HttpClient` 管道由一个个 `DelegatingHandler` 实例构建而成，每一个都包装一个内层处理器，以增加重试、日志或身份验证。
- Python 的函数装饰器语法（PEP 318）被广泛用于编写包装器，例如 `functools.lru_cache`，它在不改变函数签名的前提下为函数增加记忆化。
- 《设计模式》一书中的例子：在 InterViews 和 ET++ 工具包中为可视组件添加边框和滚动条。

## 相关模式

- [代理模式](../代理模式/)：结构相同，意图不同；代理控制对其目标对象的访问，并且通常负责管理它，而装饰器增加职责，由客户端来层层叠加。
- [适配器模式](../适配器模式/)：改变对象的接口；装饰器保持接口不变，改变行为。
- [组合模式](../组合模式/)：装饰器就像是恰好只有一个子节点的组合，用于增加行为而不是进行聚合。
- [策略模式](../策略模式/)：通过替换一个部件，从内部改变对象；装饰器通过包装，从外部改变对象。
- [责任链模式](../责任链模式/)：同样是一条传递调用的对象链，但每一环都可能处理请求并就此停止；装饰器则总是会委托下去。
- [拦截器模式](../拦截器模式/)：框架层面的钩子，把横切行为应用到许多对象上，常常建立在装饰器或代理之上。
- [组合优于继承](../组合优于继承/)：让装饰器比子类组合更可取的原则。
- [开闭原则](../开闭原则/)：装饰器在不修改被装饰类的情况下扩展行为。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。装饰器模式最初的目录条目。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 3 章用饮料调料和 Java I/O 来讲解装饰器。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Move Embellishment to Decorator”。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 18 条，“Favor composition over inheritance”（复合优先于继承），构建了一个转发式的包装类。
- PEP 318，“Decorators for Functions and Methods”。<https://peps.python.org/pep-0318/>
- TypeScript Handbook，“Decorators”。<https://www.typescriptlang.org/docs/handbook/decorators.html>
- Refactoring.Guru，“Decorator”。<https://refactoring.guru/design-patterns/decorator>
- Wikipedia，“Decorator pattern”。<https://en.wikipedia.org/wiki/Decorator_pattern>
