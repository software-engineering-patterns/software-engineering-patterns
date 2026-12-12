---
title: 依赖注入
slug: 依赖注入
category: object-oriented-design
kind: pattern
summary: 从外部（通常通过构造函数）给一个对象提供它所需要的协作者，而不是让它自己创建或查找它们。
aliases:
  - DI
  - 构造函数注入
  - Constructor Injection
tags:
  - inversion-of-control
  - testability
  - composition
  - decoupling
related:
  - 控制反转
  - 服务定位器模式
  - 依赖倒置原则
  - 策略模式
  - 抽象工厂模式
  - 测试替身
  - 接缝
  - 单例模式
---
# 依赖注入

## 概要

依赖注入（DI）是指一个对象接收它所依赖的对象，而不是自己构造它们或从某个全局变量中获取它们。最常见的形式是构造函数注入：类把它的协作者列为构造函数参数，而由程序入口附近的某一个地方来构建对象图。DI 并不需要框架；容器只是建立在普通构造函数之上的一种可选的便利。

## 别名

DI，构造函数注入（Constructor Injection，指它最常见的形式）。Martin Fowler 在他 2004 年的文章“Inversion of Control Containers and the Dependency Injection pattern”中创造了这个名字，选择它作为一个比[控制反转](../控制反转/)更具体的标签。

## 意图

把依赖的使用与它的创建和配置分离开来，使一个类只依赖于它所调用的抽象，而关于使用哪个实现的决定则位于类之外的一个地方。

## 问题

你的订阅计费服务中有一个 `RenewalService`，它向套餐在今天续订的顾客收费。第一个版本自己包办了一切：

```typescript
class RenewalService {
  private readonly db = new PostgresSubscriptions(process.env.DATABASE_URL!);
  private readonly payments = new StripeLikeClient(process.env.PAYMENTS_KEY!);
  private readonly mailer = new SmtpMailer("smtp.internal", 587);

  async renewDue(): Promise<void> {
    const due = await this.db.findDueOn(new Date());
    // charge each one, email a receipt
  }
}
```

在你尝试测试它之前，它都能工作。一个关于“银行卡被拒会让订阅进入宽限期”的单元测试，需要一个真实的数据库、真实的支付凭据和一个 SMTP 服务器，而且它还依赖于今天的日期。不编辑这个类，你就无法在预发布环境中针对沙箱支付提供方运行同样的逻辑。当支付团队更换提供方时，每一个写了 `new StripeLikeClient(...)` 的类都必须修改。而且没有人能从外部看出 `RenewalService` 需要什么：它的依赖被埋在字段初始化器和环境变量之中。

这个类在做两份工作：续订策略，以及决定它所运行的世界如何被组装起来。问题出在第二份工作上。

## 背景与制约因素

- **业务逻辑应当能够脱离基础设施进行测试。** 快速的测试需要用[测试替身](../测试替身/)来代替数据库、时钟、支付网关和邮件。
- **实现因环境而异。** 生产、预发布、本地开发和测试，各自需要不同的支付提供方、存储和时钟。
- **依赖应当是可见的。** 读者、评审者和编译器都应当能看到一个类需要什么。
- **对象图会变得很深。** 一个处理器需要一个服务，服务需要一个仓储，仓储需要一个连接池。总得有人把这一切构建出来，只构建一次，顺序正确，生命周期也正确。
- **生命周期各不相同。** 连接池在整个进程中共享，工作单元只存活一个请求，值对象在每次调用时创建。
- **装配是样板代码。** 在大型应用中，手工构造一切会变得乏味，这诱使团队转向容器及其魔法。
- **间接会损害可读性。** 如果“转到定义”落在一个接口上，而具体类是在一个配置文件中选定的，新手就会迷失方向。

## 解决方案

让每个类把它的依赖声明为构造函数参数，参数类型是它所需要的最窄的接口。类从不对一个带有行为的协作者调用 `new`，也从不深入某个全局变量。然后在应用边缘的一个地方构建对象图，Mark Seemann 把这个地方称为[组合根](https://blog.ploeh.dk/2011/07/28/CompositionRoot/)：`main` 函数、服务器的引导代码，或者测试的准备代码。

参与者包括：

- **客户端（使用者）**：需要服务的类，例如 `RenewalService`。
- **服务抽象**：客户端所依赖的接口，例如 `PaymentGateway`。这个接口由客户端拥有，这就是[依赖倒置原则](../依赖倒置原则/)。
- **服务实现**：一个具体类，例如一个 HTTP 支付客户端或者一个内存中的伪对象。
- **注入器**：创建实现并把它们传给客户端的代码。它要么是手写的（纯 DI），要么是一个 DI 容器。

有三种经典的注入方式：

- **构造函数注入**：依赖是构造函数参数。对象一旦存在就是完整且有效的。优先采用这种方式。
- **设值（属性）注入**：依赖在构造之后被赋值。适用于带有合理默认值的可选依赖；它有风险，因为对象可能在就绪之前就被使用了。
- **方法（参数）注入**：依赖被传给使用它的那个方法，适用于每次调用都不同的依赖（一个请求上下文、一个取消信号）。

DI 是实现[控制反转](../控制反转/)的一种具体方式：*创建*依赖的控制权被移出了类。它的主要替代方案是[服务定位器模式](../服务定位器模式/)，在那里类仍然要主动索取它的依赖，只不过是从一个中央注册表索取。在 DI 中，类什么也不索取；它所需要的东西被交给它。

## 结构

```mermaid
classDiagram
    class RenewalService {
        -subscriptions: SubscriptionStore
        -payments: PaymentGateway
        -notifier: Notifier
        -clock: Clock
        +renewDue() Promise~RenewalReport~
    }
    class SubscriptionStore {
        <<interface>>
    }
    class PaymentGateway {
        <<interface>>
    }
    class Notifier {
        <<interface>>
    }
    class Clock {
        <<interface>>
    }
    class CompositionRoot {
        +main()
    }
    RenewalService --> SubscriptionStore
    RenewalService --> PaymentGateway
    RenewalService --> Notifier
    RenewalService --> Clock
    SubscriptionStore <|.. PostgresSubscriptionStore
    PaymentGateway <|.. HttpPaymentGateway
    Notifier <|.. EmailNotifier
    Clock <|.. SystemClock
    CompositionRoot ..> RenewalService : constructs
    CompositionRoot ..> PostgresSubscriptionStore : constructs
    CompositionRoot ..> HttpPaymentGateway : constructs
```

`RenewalService` 只指向接口。组合根是唯一一个知道每个具体类的组件：它创建各个实现，并把它们交给 `RenewalService` 的构造函数。替换一个实现意味着编辑组合根，而不是服务。测试扮演的是第二个组合根的角色，它传入的是伪对象。

## 示例

先从服务所需要的抽象开始。它们都很小，并以服务用它们来做什么而命名，而不是以某个供应商命名。

```typescript
interface Subscription {
  id: string;
  customerEmail: string;
  priceCents: number;
  paymentMethodId: string;
  renewsOn: string; // ISO date, YYYY-MM-DD
  status: "active" | "grace" | "canceled";
}

interface SubscriptionStore {
  findDueOn(date: string): Promise<Subscription[]>;
  markRenewed(id: string, nextRenewal: string): Promise<void>;
  markInGrace(id: string): Promise<void>;
}

type ChargeResult = { ok: true; chargeId: string } | { ok: false; reason: string };

interface PaymentGateway {
  charge(paymentMethodId: string, amountCents: number, idempotencyKey: string): Promise<ChargeResult>;
}

interface Notifier {
  send(to: string, subject: string, body: string): Promise<void>;
}

interface Clock {
  today(): string;
}

interface RenewalReport { renewed: number; failed: number }
```

服务通过它的构造函数接收一切。它没有导入任何具体的基础设施。

```typescript
const addMonth = (isoDate: string): string => {
  const d = new Date(`${isoDate}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return d.toISOString().slice(0, 10);
};

export class RenewalService {
  constructor(
    private readonly subscriptions: SubscriptionStore,
    private readonly payments: PaymentGateway,
    private readonly notifier: Notifier,
    private readonly clock: Clock,
  ) {}

  async renewDue(): Promise<RenewalReport> {
    const today = this.clock.today();
    const due = await this.subscriptions.findDueOn(today);
    const report: RenewalReport = { renewed: 0, failed: 0 };

    for (const sub of due) {
      const result = await this.payments.charge(sub.paymentMethodId, sub.priceCents, `renewal:${sub.id}:${today}`);
      if (result.ok) {
        await this.subscriptions.markRenewed(sub.id, addMonth(today));
        await this.notifier.send(sub.customerEmail, "Your subscription renewed", `Receipt ${result.chargeId}`);
        report.renewed++;
      } else {
        await this.subscriptions.markInGrace(sub.id);
        await this.notifier.send(sub.customerEmail, "Payment failed", `We could not charge your card: ${result.reason}`);
        report.failed++;
      }
    }
    return report;
  }
}
```

组合根装配生产环境的对象图。这就是纯 DI：没有容器，只有构造函数。编译器会检查每一个参数。

```typescript
// main.ts: the only file that knows the concrete classes.
import { PostgresSubscriptionStore } from "./infra/postgres-subscriptions.js";
import { HttpPaymentGateway } from "./infra/http-payment-gateway.js";
import { EmailNotifier } from "./infra/email-notifier.js";
import { createPool } from "./infra/db.js";

const systemClock: Clock = { today: () => new Date().toISOString().slice(0, 10) };

async function main(): Promise<void> {
  const pool = await createPool(process.env.DATABASE_URL ?? "postgres://localhost/billing");
  const renewals = new RenewalService(
    new PostgresSubscriptionStore(pool),
    new HttpPaymentGateway(process.env.PAYMENTS_URL ?? "https://payments.example", process.env.PAYMENTS_KEY ?? ""),
    new EmailNotifier({ host: "smtp.internal", port: 587 }),
    systemClock,
  );

  const report = await renewals.renewDue();
  console.log(`Renewed ${report.renewed}, failed ${report.failed}`);
  await pool.end();
}

await main();
```

一个测试只是另一个组合根。不需要模拟库，不需要修补模块，也不需要环境变量：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a declined card moves the subscription into grace", async () => {
  const sub: Subscription = {
    id: "sub_1", customerEmail: "ana@example.com", priceCents: 1_200,
    paymentMethodId: "pm_declines", renewsOn: "2026-03-01", status: "active",
  };
  const graced: string[] = [];
  const sent: string[] = [];

  const service = new RenewalService(
    {
      findDueOn: async () => [sub],
      markRenewed: async () => assert.fail("should not renew"),
      markInGrace: async (id) => void graced.push(id),
    },
    { charge: async () => ({ ok: false, reason: "card_declined" }) },
    { send: async (_to, subject) => void sent.push(subject) },
    { today: () => "2026-03-01" },
  );

  const report = await service.renewDue();

  assert.deepEqual(report, { renewed: 0, failed: 1 });
  assert.deepEqual(graced, ["sub_1"]);
  assert.deepEqual(sent, ["Payment failed"]);
});
```

当对象图增长到数百个类时，容器可以把装配自动化。在 TypeScript 中，InversifyJS、tsyringe 以及 NestJS 中的容器，通过装饰器元数据或显式令牌读取构造函数参数的类型。`RenewalService` 的设计完全不需要改变；改变的只有组合根。这正是检验 DI 是否良好的标准：你的类不应知道容器是否存在。

## 何时使用

- 一个类要与任何缓慢的、不确定的或外部的东西打交道：数据库、HTTP 服务、队列、文件系统、时钟、随机数。
- 你需要为每个环境使用不同的实现（沙箱支付与真实支付、内存存储与真实存储）。
- 你需要能在几毫秒内运行完毕、不需要网络的单元测试。
- 一个类的行为应当可以通过在启动时选定的[策略模式](../策略模式/)来配置。
- 你在构建一个有着清晰入口点的应用，整个对象图可以在那里组装起来。
- 好几个组件应当共享一个资源（连接池、缓存）的同一个实例，而不必把它做成一个全局的[单例模式](../单例模式/)。

## 何时不使用

- 协作者是一个稳定的、纯粹的、进程内的辅助工具，例如日期格式化器、`Money` 值类型或者一个解析函数。导入它并调用它就好；注入它只会增加参数，却不会增加任何人会用到的接缝。
- 这个对象是一个值或实体，而不是一个服务。实体应当用它们的数据来创建，而不是把仓储注入到它们之中。
- 一个脚本或小型命令行工具的一切都只有一种实现，也没有需要伪对象的测试。硬编码的代码更短、更清晰。
- 你很想引入一个容器来管理十几个类。在装配本身变成负担之前，在组合根中使用纯 DI 更简单。
- 你无法控制构造过程（某些由框架实例化的对象）。那么在那个边界上使用一个作用域狭窄的[服务定位器模式](../服务定位器模式/)，可能是务实的选择。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 依赖在构造函数签名中是显式的 | 构造函数可能变得很长，组合根也会变成一个大文件 |
| 单元测试传入简单的伪对象，不需要模拟模块 | 更多的接口和间接；“转到定义”落在一个抽象上 |
| 实现可以因环境而改变，而不必触碰使用者 | 容器增加了魔法：装配错误可能在运行时而不是编译时才出现 |
| 共享资源和生命周期在一个地方管理 | 生命周期上的错误（一个请求作用域的对象被一个单例捕获）是隐蔽的缺陷 |
| 鼓励编写依赖于狭窄抽象的小类 | 过度使用会产生恰好只有一个实现、也没有任何测试需要另一个实现的接口 |

核心矛盾在于显式性与便利性之间。构造函数注入让每一个依赖都变得可见，这是它最主要的优点，而这种可见性表现为长长的参数列表和一个庞大的装配文件。容器隐藏了装配以恢复便利性，而这样做又可能把 DI 本应暴露出来的那些依赖重新隐藏起来。在装配变得痛苦之前优先使用纯 DI，把容器（如果有的话）限制在组合根中，并把一个有八个参数的构造函数视为“这个类做得太多”的设计信号，而不是改用定位器的理由。

## 实现要点

- **优先使用构造函数注入。** 它让无效的状态无法表示：一个没有依赖的对象根本无法存在。只对真正可选的依赖使用设值注入，并给它们一个[空对象模式](../空对象模式/)作为默认值。
- **把容器留在根部。** 如果应用中的类调用 `container.resolve(...)`，你就在一个 DI 工具之上构建了一个[服务定位器模式](../服务定位器模式/)，连同它那些隐藏的依赖。
- **注意生命周期。** 容器通常提供单例（每个进程一个）、作用域（每个请求一个）和瞬时（每次都新建）三种生命周期。一个持有作用域依赖的单例（“俘获依赖”）会悄无声息地把一个请求的状态共享给每一个请求。
- **为运行时的值注入工厂。** 当一个依赖需要只有在调用时才知道的数据（一个租户 ID）时，注入一个工厂函数或者一个[抽象工厂模式](../抽象工厂模式/)，而不是容器。
- **避免注入配置包。** 传入一个类所需要的具体值，或者一个小小的、有类型的设置对象，而不是整个 `process.env`。
- **把冗长的构造函数视为一种坏味道。** 参数很多通常意味着职责太多。拆分这个类，或者把内聚的依赖归拢到一个外观之后。
- **包装时间和随机性。** 一个 `Clock` 或 `IdGenerator` 依赖成本很低，却能让依赖于时间的逻辑变得可以测试；它常常是遗留代码中第一个值得添加的[接缝](../接缝/)。
- **在 TypeScript 中，接口在运行时会消失。** 容器无法单凭接口类型进行解析，所以它们需要令牌（符号或类），而且通常需要 `emitDecoratorMetadata` 编译选项。纯 DI 可以绕开这个问题。

## 已知应用

- Spring Framework 的 IoC 容器是围绕 bean 的构造函数注入和设值注入构建的。
- Microsoft.Extensions.DependencyInjection 是 ASP.NET Core 和 .NET 通用主机的内置容器，提供单例、作用域和瞬时三种生命周期。
- Angular 有一个层次化的注入器；组件和服务通过构造函数或 `inject()` 函数声明依赖。
- Node.js 服务端框架 NestJS 通过构造函数注入，把提供者解析到控制器和服务中。
- Google Guice（运行时、基于反射）和 Dagger（编译期代码生成）是被广泛使用的 Java 容器。
- InversifyJS 和 Microsoft 的 tsyringe 为 TypeScript 应用提供了容器。

## 相关模式

- [控制反转](../控制反转/)：更宽泛的原则；DI 是控制反转应用于获取依赖时的形式。
- [服务定位器模式](../服务定位器模式/)：主要的替代方案；类从一个注册表中拉取依赖，而不是由别人把依赖推给它。
- [依赖倒置原则](../依赖倒置原则/)：说明应当依赖什么（由高层模块拥有的抽象）；DI 则是这些抽象获得其实现的方式。
- [策略模式](../策略模式/)：策略通常通过 DI 交付给它的上下文。
- [抽象工厂模式](../抽象工厂模式/)：当客户端必须在运行时创建依赖时，注入一个工厂。
- [测试替身](../测试替身/)：正是 DI 让替换成伪对象、桩和模拟对象变得简单直接。
- [接缝](../接缝/)：构造函数参数就是一个对象接缝，在那里无需编辑类就可以改变行为。
- [单例模式](../单例模式/)：DI 用只创建一次并四处传递的单一实例，取代了全局单例。

## 参考文献与延伸阅读

- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。为这个模式命名并将它与服务定位器进行比较的文章。<https://martinfowler.com/articles/injection.html>
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。最为全面的论述，包括纯 DI、生命周期和反模式。<https://www.manning.com/books/dependency-injection-principles-practices-patterns>
- Mark Seemann，“Composition Root”，blog.ploeh.dk，2011 年。<https://blog.ploeh.dk/2011/07/28/CompositionRoot/>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。讲解了依赖倒置原则。
- Michael Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。展示了参数化构造函数如何为测试创造接缝。
- Microsoft，“Dependency injection in .NET”，Microsoft Learn。<https://learn.microsoft.com/en-us/dotnet/core/extensions/dependency-injection/overview>
- Angular，“Dependency injection in Angular”。<https://angular.dev/guide/di>
- Spring Framework 参考文档，“Introduction to the Spring IoC Container and Beans”。<https://docs.spring.io/spring-framework/reference/core/beans/introduction.html>
- Wikipedia，“Dependency injection”。<https://en.wikipedia.org/wiki/Dependency_injection>
