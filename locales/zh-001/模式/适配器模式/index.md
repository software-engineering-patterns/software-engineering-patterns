---
title: 适配器模式
slug: 适配器模式
category: object-oriented-design
kind: pattern
summary: 把一个现有类的接口转换成你的代码所期望的接口，使接口不兼容的类无需修改就能协同工作。
aliases:
  - 包装器
  - Wrapper
tags:
  - gof
  - structural
  - integration
  - wrapper
related:
  - 外观模式
  - 装饰器模式
  - 代理模式
  - 桥接模式
  - 防腐层
  - 适配器容器
  - 通道适配器
  - 六边形架构
---
# 适配器模式

## 概要

适配器在你的代码与一个接口不合适的类之间，放置一个小小的翻译对象。你的代码调用它原本围绕之设计的接口；适配器把每一次调用转换成另一个类所需要的形式（不同的方法名、参数结构、单位、错误约定，用回调代替 promise），再把结果翻译回来。双方都不需要改变。

## 别名

包装器（Wrapper），这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书中的别名。“包装器”也被宽泛地用来指代[装饰器模式](../装饰器模式/)和[代理模式](../代理模式/)，它们包装一个对象但不改变它的接口，所以本页使用“适配器”这个名字。

## 意图

将一个类的接口转换成客户希望的另外一个接口。适配器模式使得原本由于接口不兼容而不能一起工作的那些类可以一起工作。客户端的接口优先；是被适配者去迁就它，而不是反过来。

## 问题

你的预约产品会发送短信提醒。通知模块是基于你们团队设计的一个小接口编写的：

```typescript
interface SmsSender {
  send(message: { to: string; body: string }): Promise<{ providerMessageId: string }>;
}
```

在某些国家，当前的短信服务商正在被一家更便宜的服务商取代。新服务商的 Node.js 软件开发工具包（SDK）与你的接口毫无相似之处。它基于回调。它要求电话号码不带开头的 `+`。它把消息称为 `text`，并把长度限制在 459 个字符（三个分段）。它不是通过错误来报告失败，而是在一个成功的回调中返回数字状态码，其中有些状态码表示“请重试”，另一些则表示“这个号码永远不可用”。

你可以修改通知模块，让它直接调用新的 SDK。那样一来，模块就需要为每家服务商写一个 `if`，服务商的类型会渗入你的领域代码，而提醒调度器（它会在暂时性失败时重试）就不得不学习第二套错误码。你也无法修改这个 SDK；那是别人的代码，你以后还会升级它。两个接口都合情合理，却谁也不肯让步。

## 背景与制约因素

- **你的代码依赖于一个稳定的接口。** 它是围绕你的需求设计的，许多调用者都在使用它。
- **一个现有组件能完成这项工作，但接口不同。** 第三方 SDK、遗留模块和其他团队的服务，很少与你的结构相吻合。
- **你不能、也不应该修改任何一方。** 一方在外部；另一方被许多调用者共享。
- **不匹配之处不只是名字。** 单位、格式、错误约定、同步与异步调用、分页方式都各不相同。
- **服务商会更换。** 你希望在不触碰调用者的情况下切换服务商。
- **每一层翻译都有代价。** 它意味着更多的代码、又一个可能出错的地方，有时还会丢失信息。

## 解决方案

编写一个类，让它实现客户端所期望的接口（目标），并持有对那个不兼容对象（被适配者）的引用。每个目标方法翻译它的参数，调用被适配者，再把结果或错误翻译回来。客户端接收这个适配器，就像接收目标接口的任何其他实现一样。

参与者包括：

- **目标（Target）**：客户端使用的接口，这里是 `SmsSender`。
- **客户端（Client）**：基于目标编写的代码，这里是提醒服务。
- **被适配者（Adaptee）**：接口不兼容的现有类，这里是服务商的 SDK 客户端。
- **适配器（Adapter）**：实现目标接口并委托给被适配者，在两个方向上进行翻译。

那本书描述了两种形式。*对象适配器*把被适配者作为一个字段持有并委托给它，这是这里所展示的[对象组合](https://en.wikipedia.org/wiki/Object_composition)形式，也是你几乎总会使用的形式。*类适配器*继承被适配者，同时实现目标接口；它需要多重继承，或者被适配者是一个你可以扩展的类，而且它把适配器耦合到了被适配者的内部细节上。在 TypeScript 中，优先使用对象适配器。

适配器很容易与它在结构型模式中的邻居相混淆，所以按照它们对接口所做的事情来比较会有帮助。适配器*改变*一个接口，使之与一个现有接口相匹配。[外观模式](../外观模式/)在整个子系统之上*定义一个新的、更简单的*接口。[装饰器模式](../装饰器模式/)*保持*接口不变并增加行为。[代理模式](../代理模式/)*保持*接口不变并控制访问。[桥接模式](../桥接模式/)是预先设计的，让抽象与实现可以各自独立变化，而适配器通常是事后才应用的，为的是让现有的部件能够配合。

## 结构

```mermaid
classDiagram
    class ReminderService {
        +remind(appointment)
    }
    class SmsSender {
        <<interface>>
        +send(message) Promise~SendResult~
    }
    class QuickTextSmsAdapter {
        -client: QuickTextClient
        +send(message) Promise~SendResult~
    }
    class QuickTextClient {
        +sendMessage(params, callback)
    }
    class FakeSmsSender {
        +send(message) Promise~SendResult~
    }
    ReminderService --> SmsSender : uses
    SmsSender <|.. QuickTextSmsAdapter
    SmsSender <|.. FakeSmsSender
    QuickTextSmsAdapter --> QuickTextClient : delegates and translates
```

`ReminderService` 只依赖于 `SmsSender`。`QuickTextSmsAdapter` 实现了这个接口，并持有服务商的 `QuickTextClient`，把每次 `send` 转换成一次 `sendMessage` 调用，再把回调的结果转换回 promise。一个伪对象为测试实现同一个目标接口，而下一家服务商会有它自己的适配器。

## 示例

服务商的 SDK，即它发布时的样子。这不是你写的，你也不会去修改它；这里只有它的类型声明是重要的。

```typescript
// From the vendor package's type declarations
interface QuickTextParams { msisdn: string; text: string; sender: string; validityMinutes?: number }
interface QuickTextResponse { status: number; ref?: string; detail?: string }
declare class QuickTextClient {
  constructor(options: { accountId: string; token: string });
  sendMessage(params: QuickTextParams, callback: (err: Error | null, res?: QuickTextResponse) => void): void;
}
```

你的目标接口，以及你的重试逻辑能够理解的领域错误：

```typescript
interface OutgoingSms { to: string; body: string }
interface SendResult { providerMessageId: string }

interface SmsSender {
  send(message: OutgoingSms): Promise<SendResult>;
}

class TransientSmsError extends Error { readonly retryable = true }
class PermanentSmsError extends Error { readonly retryable = false }
```

适配器。所有的翻译都集中在这里：电话号码格式、字段名、长度限制、回调到 promise 的转换，以及状态码到有类型错误的转换。

```typescript
class QuickTextSmsAdapter implements SmsSender {
  private static readonly MAX_LENGTH = 459;

  constructor(private readonly client: QuickTextClient, private readonly senderId: string) {}

  async send({ to, body }: OutgoingSms): Promise<SendResult> {
    if (!/^\+[1-9]\d{7,14}$/.test(to)) throw new PermanentSmsError(`Not an E.164 number: ${to}`);

    const text = body.length > QuickTextSmsAdapter.MAX_LENGTH
      ? body.slice(0, QuickTextSmsAdapter.MAX_LENGTH - 3) + "..."
      : body;

    const res = await new Promise<QuickTextResponse>((resolve, reject) => {
      this.client.sendMessage({ msisdn: to.slice(1), text, sender: this.senderId, validityMinutes: 60 }, (err, response) => {
        if (err) reject(new TransientSmsError(`QuickText network error: ${err.message}`, { cause: err }));
        else if (!response) reject(new TransientSmsError("QuickText returned no response"));
        else resolve(response);
      });
    });

    return QuickTextSmsAdapter.toResult(res);
  }

  private static toResult(res: QuickTextResponse): SendResult {
    switch (res.status) {
      case 0:
        return { providerMessageId: res.ref ?? "unknown" };
      case 14: // throttled
      case 51: // carrier temporarily unavailable
        throw new TransientSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
      default: // invalid number, blocked, opted out, and so on
        throw new PermanentSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
    }
  }
}
```

因为 `send` 是 `async` 的，所以每一种失败，无论是校验错误、来自回调的网络错误，还是错误的状态码，都会以一个被拒绝的 promise 的形式到达调用者，并携带你的两种领域错误类型之一。

客户端对服务商一无所知。它依赖于目标接口和你自己的错误类型：

```typescript
interface Appointment { id: string; ownerPhone: string; petName: string; startsAt: Date; clinicName: string }

class ReminderService {
  constructor(private readonly sms: SmsSender, private readonly maxAttempts = 3) {}

  async remind(a: Appointment): Promise<"sent" | "undeliverable"> {
    const body = `Reminder: ${a.petName} has an appointment at ${a.clinicName} on ${a.startsAt.toLocaleString("en-US")}. Reply C to confirm.`;
    for (let attempt = 1; ; attempt++) {
      try {
        await this.sms.send({ to: a.ownerPhone, body });
        return "sent";
      } catch (e) {
        if (e instanceof PermanentSmsError) return "undeliverable";
        if (attempt >= this.maxAttempts) throw e;
        await new Promise((r) => setTimeout(r, 2 ** attempt * 250));
      }
    }
  }
}

// Composition root
const quickText = new QuickTextClient({ accountId: process.env.QT_ACCOUNT!, token: process.env.QT_TOKEN! });
const reminders = new ReminderService(new QuickTextSmsAdapter(quickText, "PAWCLINIC"));
await reminders.remind({
  id: "apt_311", ownerPhone: "+14155550123", petName: "Biscuit", startsAt: new Date("2026-04-02T15:30:00Z"), clinicName: "Mission Vet",
});
```

当下一家服务商到来时，它会有自己的适配器，而 `ReminderService` 不会改变。测试使用一个伪造的 `SmsSender`，同时有一个小型的契约测试套件，让每个适配器针对服务商的沙箱运行，以确保在升级 SDK 之后翻译依然正确。

适配器并不总是类。一个把一种调用约定转换成另一种的函数，同样是适配器：Node.js 的 `util.promisify` 把任何回调风格的函数适配成返回 promise 的函数，而一个对 API 响应进行 `map`、重命名字段的操作，就是一个针对数据的小型适配器。

## 何时使用

- 你想使用一个现有的类（服务商 SDK、遗留模块、另一个团队的客户端），而它的接口与你的代码所依赖的接口不匹配。
- 你正在[六边形架构](../六边形架构/)中设计一个端口，需要把它连接到真实技术的具体实现。
- 你预计会更换服务商，希望把每家服务商的怪癖限制在一个类中。
- 你需要转换调用约定：回调到 promise、流到异步可迭代对象、同步到异步、分页 API 到迭代器。
- 你想让几个相似但形状不同的类通过同一个接口来使用。
- 你正在从旧 API 迁移到新 API，希望在底层切换实现的同时，调用者能够继续正常工作。

## 何时不使用

- 双方都由你掌控，而且不匹配之处很小。修改其中一方即可；适配器只会保留一个你本可以消除的不一致。
- 目标是为调用者简化一个庞大而复杂的子系统。那是[外观模式](../外观模式/)，尽管外观和适配器常常并肩出现。
- 另一个系统的整个模型都与你的不同，而不只是接口不同（不同的概念、生命周期和不变式）。单个适配器类承担不了这样的翻译；你需要一个[防腐层](../防腐层/)，它由适配器、转换器和外观构建而成。
- 你想在不改变接口的情况下增加行为（缓存、日志、重试）。那是[装饰器模式](../装饰器模式/)或[代理模式](../代理模式/)。
- 被适配者的能力根本无法满足目标接口。如果适配器需要伪造一半的方法，或者抛出“不支持”，那么错的是目标接口。
- 你是在基础设施层面进行集成，例如以标准格式暴露一个遗留应用的指标。那是[适配器容器](../适配器容器/)，一种部署模式，而不是一个类。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需修改就能复用现有代码 | 每次调用都多了一层间接 |
| 服务商和遗留代码的怪癖被限制在一个类中 | 翻译可能丢失调用者也许需要的信息（错误细节、额外功能） |
| 调用者依赖于一个由你设计和拥有的接口 | 适配器隐藏了性能差异，例如一个看似廉价的调用实际发起了三次网络请求 |
| 服务商可以被替换，也可以并行运行 | 为众多服务商编写众多适配器，意味着在 SDK 升级时有众多翻译需要保持正确 |
| 通过目标接口的伪对象让集成变得可测试 | 由某一个被适配者塑造出来的目标接口，可能很难被下一个被适配者满足 |

核心矛盾在于隔离与保真之间。适配器翻译得越多，你的代码就越能免受对方模型的影响，而对方的细节和能力也就丢失得越多、被压扁得越多。一个好的适配器恰好翻译你的目标所需要的内容，把错误映射成调用者能据以采取行动的类别，并把原始错误附带保留下来（如上面的 `cause`）以便诊断。当你发现自己在给目标接口增加只有某一个被适配者支持的方法时，应该重新审视目标接口，而不是适配器。

## 实现要点

- **先设计目标接口。** 根据客户端的需要来塑造它，然后让被适配者去迁就它。照搬第一家服务商 SDK 的接口，只是把耦合挪了个地方。
- **有意识地翻译错误。** 把被适配者的失败映射成一小组调用者能据以行动的领域错误类型（可重试、永久性、输入无效），并通过 `cause` 保留原始错误。
- **让适配器保持轻薄。** 只做翻译：不包含业务规则。如果逻辑悄悄混了进来，它就会在下一个适配器中被重复。
- **编写契约测试。** 用一个按适配器参数化的测试套件，针对每家服务商的沙箱运行，就能在 SDK 升级时捕获翻译上的偏差。
- **双向适配器。** 偶尔，一个适配器必须同时实现两个接口，让两个子系统都能以各自的方式看待同一个对象；GoF 一书中提到了这种做法，但要尽量少用。
- **可插拔适配器。** 当一个组件必须与许多被适配者配合时，接受一些小函数（例如 `getLabel: (item: T) => string`），而不是要求为每个被适配者编写一个完整的适配器类。许多 UI 列表组件就是这样适配任意数据的。
- **以被适配者命名。** `QuickTextSmsAdapter` 说明了它包装的是哪家服务商、实现的是哪个端口，当多个适配器并存时这很有帮助。

## 已知应用

- Java 的 `java.io.InputStreamReader` 把面向字节的 `InputStream` 适配成面向字符的 `Reader` 接口，而 `Arrays.asList` 把数组适配成 `List` 接口。
- Node.js 的 `util.promisify` 把回调风格的函数适配成返回 promise 的函数。
- SLF4J 的桥接模块把对其他日志 API（例如 Apache Commons Logging 和 java.util.logging）的调用适配到 SLF4J 上。
- Axios HTTP 客户端使用适配器，在浏览器的 XMLHttpRequest 和 Node.js 的 `http` 模块之上提供统一的请求接口。
- 《设计模式》一书中起启发作用的例子是一个绘图编辑器，它把一个现有的 `TextView` 类适配到自己的 `Shape` 接口上。

## 相关模式

- [外观模式](../外观模式/)：在子系统之上定义一个新的、更简单的接口；适配器则让一个现有接口与你已有的接口相匹配。
- [装饰器模式](../装饰器模式/)：保持接口不变并增加行为；适配器改变接口。
- [代理模式](../代理模式/)：保持接口不变并控制对目标对象的访问。
- [桥接模式](../桥接模式/)：在设计之初就有意把抽象与实现分离开来；适配器则在事后协调现有的类。
- [防腐层](../防腐层/)：限界上下文之间的一整个翻译层，通常由适配器和外观构建而成。
- [适配器容器](../适配器容器/)：把容器的对外接口标准化的云部署模式，是同一思想在基础设施层面的体现。
- [通道适配器](../通道适配器/)：把应用连接到消息系统，是集成模式中的近亲。
- [六边形架构](../六边形架构/)：建立在端口与适配器之上；其中每一个被驱动的适配器都是这个模式的一个实例。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。适配器模式最初的目录条目，包括类适配器和对象适配器。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。讲解适配器与外观的一章对两者进行了对比。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。参见“Extract Adapter”和“Unify Interfaces with Adapter”。
- Alistair Cockburn，“Hexagonal Architecture”，2005 年，把应用程序描述为四周环绕着适配器的一组端口。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。防腐层一章把适配器作为它的构建单元之一来展示。
- Microsoft，“Anti-corruption Layer pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Node.js，“Util”，Node.js 文档，关于 `util.promisify` 的章节。<https://nodejs.org/api/util.html>
- Refactoring.Guru，“Adapter”。<https://refactoring.guru/design-patterns/adapter>
- Wikipedia，“Adapter pattern”。<https://en.wikipedia.org/wiki/Adapter_pattern>
