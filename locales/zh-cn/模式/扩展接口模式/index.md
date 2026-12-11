---
title: 扩展接口模式
slug: 扩展接口模式
category: object-oriented-design
kind: pattern
summary: 让一个组件导出多个相互独立的接口，并让客户端在运行时请求它所需要的那一个，使组件可以增加新的能力而不破坏已有的客户端。
aliases: []
tags:
  - posa
  - components
  - interface-design
  - versioning
related:
  - 扩展对象模式
  - 接口隔离原则
  - 角色对象模式
  - 适配器模式
  - 插件模式
  - 组件配置器模式
  - 分离接口
  - 开闭原则
---
# 扩展接口模式

## 概要

在扩展接口模式中，组件呈现的不是一个不断膨胀的接口。它呈现的是几个小接口，每一个描述一种角色或能力，再加上一个根接口，客户端通过它询问“你支持这个吗？”，并得到那个接口，或者一个明确的“不支持”。新的能力以新接口的形式到来，旧的接口从不改变，而客户端只依赖于它们使用的那些部分。微软的[组件对象模型](https://en.wikipedia.org/wiki/Component_Object_Model)（COM）及其 `IUnknown::QueryInterface`，是最著名的例子。

## 意图

允许一个组件导出多个接口，以防止开发者在扩展或修改组件功能时，接口变得臃肿、客户端代码遭到破坏。这与 *Pattern-Oriented Software Architecture, Volume 2*（POSA2）中的措辞很接近。

## 问题

假设你的电商平台在一个 `PaymentProvider` 接口之后集成了几家支付服务商。起初它有两个方法：`authorize` 和 `capture`。后来，银行卡处理商增加了退款功能，于是 `refund` 加入了这个接口。然后是订阅，于是有了 `createSubscription` 和 `cancelSubscription`。然后是争议处理。然后是 3-D Secure 验证。

现在有十二个方法了，而大多数服务商只实现了其中的一部分。在两个欧洲市场中使用的银行转账服务商无法处理订阅或争议，所以它的类里满是抛出 `new Error("not supported")` 的方法。调用者无法从类型中看出哪些方法能用；他们是在生产环境中才发现的。后台的退款页面对一笔银行转账调用了 `provider.refund`，得到了一个客服人员看不懂的异常。

版本管理就更糟了。银行卡处理商发布了一个支持带原因代码的部分退款的退款 API。把 `refund(paymentId)` 改成 `refund(paymentId, amount, reason)`，会一下子破坏每一个调用者和每一个服务商。在旁边增加一个 `refundV2`，又会让接口变得更难看。对这一个大接口的每一次改动，都会波及每一个实现和每一个客户端，这正是[接口隔离原则](../接口隔离原则/)所警告的情况。

## 背景与制约因素

- **组件会不断成长。** 服务商、驱动程序和服务在首次发布之后，会持续获得新的能力。
- **并非每一个实现都支持每一种能力。** 一个臃肿的接口会迫使出现在运行时才失败的虚假实现。
- **已发布的接口必须保持稳定。** 针对某个接口构建的客户端，在组件演进时必须继续正常工作。
- **客户端希望依赖最少。** 退款页面应当依赖于退款，而不是订阅和争议。
- **能力必须能在运行时被发现。** 正在使用的是哪个服务商，以及它支持什么，常常只有在配置之后才知道。
- **发现是有代价的。** 每一次查询都是一次编译器无法替你完成的运行时检查，而每一个接口都是又一个需要命名和记录的类型。

## 解决方案

把组件的功能拆分成若干个独立的扩展接口，每一个都围绕一种角色保持内聚。给每个组件一个根接口，它唯一必不可少的操作，是根据标识符返回所请求的扩展接口，或者报告不支持它。客户端从根接口（或者从任何一个扩展接口，它同样可以通往根接口）出发，查询它所需要的能力，然后使用它。当组件需要一种新的或者改变了的能力时，你增加一个带有新标识符的新扩展接口，并让已有的接口保持不变。

参与者包括：

- **组件（Component）**：实现，它可能实现了许多个扩展接口。
- **扩展接口（Extension interfaces）**：小的、特定于角色的接口，例如 `Charges`、`Refunds` 和 `Subscriptions`。一旦发布，它们就不再改变。
- **根接口（Root interface）**：每一个组件都支持的查询操作（在 POSA2 的版本中，还包括引用计数之类的生命周期操作）。
- **接口标识符（Interface identifiers）**：每一个扩展接口的唯一键。COM 使用[全局唯一标识符](https://en.wikipedia.org/wiki/Universally_unique_identifier)（GUID）；在 TypeScript 中，一个有类型的令牌就很好用。
- **组件工厂（Component factory）**：创建组件，并把一个初始接口返回给客户端。
- **客户端（Client）**：查询并使用扩展接口，显式地处理“不支持”的情形。

在 TypeScript 中，你可以给每个标识符一个幻影类型参数，从而让发现过程保持类型安全，这样用 `Refunds` 令牌进行查询，就会返回 `Refunds | undefined`，而客户端代码中无需任何类型转换。

## 结构

```mermaid
classDiagram
    class ComponentRoot {
        <<interface>>
        +queryExtension(id) Extension
        +supportedExtensions() string[]
    }
    class Charges {
        <<interface>>
        +authorize(request)
        +capture(authorizationId)
    }
    class Refunds {
        <<interface>>
        +refund(paymentId)
    }
    class PartialRefunds {
        <<interface>>
        +refundAmount(paymentId, cents, reason)
    }
    class Subscriptions {
        <<interface>>
        +subscribe(plan)
    }
    class CardProcessor
    class BankTransferProvider
    ComponentRoot <|.. CardProcessor
    ComponentRoot <|.. BankTransferProvider
    CardProcessor ..> Charges : provides
    CardProcessor ..> Refunds : provides
    CardProcessor ..> PartialRefunds : provides
    CardProcessor ..> Subscriptions : provides
    BankTransferProvider ..> Charges : provides
    BankTransferProvider ..> Refunds : provides
```

两个服务商都实现了根接口。银行卡处理商提供了四个扩展接口，银行转账服务商提供了两个。一个需要部分退款的客户端请求 `PartialRefunds`；银行卡处理商返回了它，银行转账服务商什么也没返回，于是客户端走它的后备路径。原来的 `Refunds` 接口依然原样存在，所以较旧的客户端继续正常工作。

## 示例

首先是标识符和根接口。`ExtensionId<T>` 类型携带着接口类型，所以查询会由编译器进行检查。

```typescript
export interface ExtensionId<T> {
  readonly key: symbol;
  readonly name: string;
  readonly __type?: T; // phantom: never set, only used for type inference
}

export function defineExtension<T>(name: string): ExtensionId<T> {
  return { key: Symbol(name), name };
}

export interface ComponentRoot {
  queryExtension<T>(id: ExtensionId<T>): T | undefined;
  supportedExtensions(): string[];
}

/** Helper base class: components register what they provide once, in the constructor. */
export abstract class ExtensibleComponent implements ComponentRoot {
  private readonly provided = new Map<symbol, { name: string; impl: unknown }>();

  protected provide<T>(id: ExtensionId<T>, impl: T): void {
    this.provided.set(id.key, { name: id.name, impl });
  }

  queryExtension<T>(id: ExtensionId<T>): T | undefined {
    return this.provided.get(id.key)?.impl as T | undefined;
  }

  supportedExtensions(): string[] {
    return [...this.provided.values()].map((p) => p.name);
  }
}
```

接下来是已发布的扩展接口。注意，部分退款是以一个新接口的形式到来的，而不是修改了 `Refunds`：

```typescript
export interface Charges {
  authorize(request: { orderId: string; amountCents: number; currency: string }): Promise<{ authorizationId: string }>;
  capture(authorizationId: string): Promise<{ paymentId: string }>;
}

export interface Refunds {
  refund(paymentId: string): Promise<{ refundId: string }>;
}

export type RefundReason = "duplicate" | "fraudulent" | "requested_by_customer";

export interface PartialRefunds {
  refundAmount(paymentId: string, amountCents: number, reason: RefundReason): Promise<{ refundId: string }>;
}

export interface Subscriptions {
  subscribe(customerId: string, planId: string): Promise<{ subscriptionId: string }>;
  cancel(subscriptionId: string): Promise<void>;
}

export const ChargesExt = defineExtension<Charges>("payments.charges/1");
export const RefundsExt = defineExtension<Refunds>("payments.refunds/1");
export const PartialRefundsExt = defineExtension<PartialRefunds>("payments.partial-refunds/1");
export const SubscriptionsExt = defineExtension<Subscriptions>("payments.subscriptions/1");
```

两个能力不同的组件。每一个都只实现它确实能做的事情，没有任何抛出“不支持”的方法：

```typescript
class CardProcessor extends ExtensibleComponent {
  constructor(private readonly api: CardApiClient) {
    super();
    this.provide(ChargesExt, {
      authorize: (r) => this.api.post("/authorizations", r),
      capture: (id) => this.api.post(`/authorizations/${id}/capture`, {}),
    });
    this.provide(RefundsExt, { refund: (paymentId) => this.api.post("/refunds", { paymentId }) });
    this.provide(PartialRefundsExt, {
      refundAmount: (paymentId, amountCents, reason) => this.api.post("/refunds", { paymentId, amountCents, reason }),
    });
    this.provide(SubscriptionsExt, {
      subscribe: (customerId, planId) => this.api.post("/subscriptions", { customerId, planId }),
      cancel: async (id) => { await this.api.post(`/subscriptions/${id}/cancel`, {}); },
    });
  }
}

class BankTransferProvider extends ExtensibleComponent {
  constructor(private readonly bank: BankGateway) {
    super();
    this.provide(ChargesExt, {
      authorize: async (r) => ({ authorizationId: await this.bank.createMandate(r.orderId, r.amountCents) }),
      capture: async (id) => ({ paymentId: await this.bank.collect(id) }),
    });
    this.provide(RefundsExt, { refund: async (paymentId) => ({ refundId: await this.bank.reverse(paymentId) }) });
  }
}

interface CardApiClient { post<T>(path: string, body: object): Promise<T> }
interface BankGateway {
  createMandate(orderId: string, amountCents: number): Promise<string>;
  collect(mandateId: string): Promise<string>;
  reverse(paymentId: string): Promise<string>;
}
```

一个需要某种能力的客户端请求这种能力，并有意识地处理它不存在的情况。后台的退款流程优先使用部分退款，当退还全部金额时回退到全额退款，否则就创建一个人工处理的任务：

```typescript
async function refundFromBackOffice(
  provider: ComponentRoot,
  payment: { id: string; amountCents: number },
  refundCents: number,
  reason: RefundReason,
): Promise<string> {
  const partial = provider.queryExtension(PartialRefundsExt);
  if (partial) {
    return (await partial.refundAmount(payment.id, refundCents, reason)).refundId;
  }

  const full = provider.queryExtension(RefundsExt);
  if (full && refundCents === payment.amountCents) {
    return (await full.refund(payment.id)).refundId;
  }

  return openManualRefundTask(payment.id, refundCents, reason);
}

declare function openManualRefundTask(paymentId: string, cents: number, reason: RefundReason): Promise<string>;
declare const providers: Record<string, ComponentRoot>;

// The admin UI only shows the "Partial refund" button where it will work.
const canPartiallyRefund = providers["sepa-transfer"]?.queryExtension(PartialRefundsExt) !== undefined;
```

当银行卡处理商后来增加了一个带有元数据的退款 API 时，你把 `payments.partial-refunds/2` 作为一个新的标识符和接口发布出来。支持它的组件同时提供两个版本；客户端在准备好时再升级。

## 何时使用

- 一个组件的能力随着时间增长，而你绝不能破坏那些针对早期版本构建的客户端。
- 同一种组件类型的不同实现，支持功能的不同子集。
- 客户端与组件是独立开发的（第三方驱动程序、服务商或扩展），需要在运行时发现能力。
- 你在设计一个二进制或跨语言的组件模型，在那里接口是无法被放在一起重新编译的契约。
- 一个接口正在变成一个“胖接口”，里面满是某些实现无法兑现的方法。

## 何时不使用

- 所有实现都支持同样的操作。一个单一的、内聚的接口更简单，并且完全由编译器检查。
- 你掌控着每一个客户端和每一个实现，可以把它们放在一起修改。那就重构接口，而不是为它管理版本。
- 你想在没有组件配合的情况下，从外部为已有的对象增加行为。那是[扩展对象模式](../扩展对象模式/)，其中的扩展是被单独附加和管理的。
- 一个对象需要在它的生命周期中根据上下文承担不同的角色。[角色对象模式](../角色对象模式/)把角色显式地建模为附加的对象。
- 真正的需求是为单个客户端把一个接口转换为另一个接口。使用[适配器模式](../适配器模式/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 已有的接口从不改变，所以旧的客户端继续正常工作 | 客户端必须在运行时处理“不支持”的情况，而编译器无法强制这一点 |
| 实现只提供它们确实支持的东西 | 更多需要命名、记录和管理版本的接口和标识符 |
| 客户端只依赖于它们使用的能力 | 查询增加了间接层和少量的运行时开销 |
| 能力是可以被发现的，从而支持自适应的界面和后备方案 | 不进行查询或阅读文档，就很难看到一个组件的全部表面 |
| 支持组件和客户端各自独立地演进 | 必须定义并遵守标识规则（查询两次是否返回同一个对象？） |

核心矛盾在于静态安全性与独立演进之间。单一的接口让编译器检查每一次调用，当所有东西一起发布时效果很好。扩展接口放弃了一部分这样的检查，换来的是组件和客户端可以按照不同的时间表演进。使用有类型的标识符来尽可能多地找回安全性，并让扩展接口的数量与各个实现之间真实的差异相称。

## 实现要点

- **把已发布的接口视为不可变的。** 在发布之后修改一个接口，会让这个模式失去意义。改为增加一个新的标识符，并在名字中加上版本号。
- **定义查询规则。** COM 规定查询具有自反性、对称性和传递性，并且查询根接口总是返回同一个标识。为你的组件模型写下等价的规则。
- **使用有类型的令牌，而不是字符串。** 一个带有幻影类型的标识符，就像示例中那样，把令牌与接口绑定在一起，使调用者无需进行类型转换。
- **提供一份能力清单。** `supportedExtensions()` 对管理工具、诊断和测试很有帮助，尽管客户端仍然应当进行查询，而不是解析这份清单。
- **考虑生命周期。** POSA2 的根接口包括引用计数，使组件知道自己何时可以被销毁。在带有垃圾回收的语言中，你通常可以去掉这一点，但持有连接的组件可能仍然需要一个显式的 `dispose`。
- **让发现过程远离热点循环。** 查询一次，保留引用，然后多次使用它。
- **测试这个矩阵。** 对于每一个客户端，分别用一个支持该能力的组件和一个不支持的组件进行测试，使后备路径得到检验。

## 已知应用

- 微软的 COM，其中每一个接口都派生自 `IUnknown`，而 `QueryInterface` 根据 GUID 返回其他接口；POSA2 把 COM 列为首要的已知应用。
- CORBA 组件模型（CCM），其组件暴露多个“侧面”（facets），客户端可以在它们之间导航。
- Eclipse 的 `IAdaptable` 接口，其 `getAdapter(Class)` 方法返回一个实现了所请求类型的对象，或者 `null`。
- OpenGL 和 Vulkan 的扩展机制，它们让应用程序在使用一个具名扩展之前，先查询驱动程序是否支持它。
- 语言服务器协议（Language Server Protocol）的能力协商，其中客户端和服务器宣告它们支持哪些可选特性。

## 相关模式

- [扩展对象模式](../扩展对象模式/)：从外部把扩展附加到对象上，并单独管理它们；扩展接口则由组件自己提供。
- [接口隔离原则](../接口隔离原则/)：把一个胖接口拆分为若干角色接口背后的原则。
- [角色对象模式](../角色对象模式/)：把特定于上下文的角色建模为附加在一个核心对象上的独立对象。
- [适配器模式](../适配器模式/)：一个扩展接口有时被实现为组件核心之上的一个内部适配器。
- [插件模式](../插件模式/)和[组件配置器模式](../组件配置器模式/)：加载组件，然后客户端通过扩展接口发现这些组件的能力。
- [分离接口](../分离接口/)：把接口发布在一个与其实现分开的包中，这很适合独立管理版本的扩展接口。
- [开闭原则](../开闭原则/)：新的能力以新接口的形式加入，而无需修改已发布的接口。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。扩展接口模式的权威描述。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Don Box，*Essential COM*，Addison-Wesley，1998 年。深入解释了 `IUnknown`、`QueryInterface` 以及基于接口的组件设计。
- Microsoft，“IUnknown::QueryInterface(REFIID,void**)”，Win32 文档。<https://learn.microsoft.com/en-us/windows/win32/api/unknwn/nf-unknwn-iunknown-queryinterface(q)>
- Microsoft，“The Component Object Model”。<https://learn.microsoft.com/en-us/windows/win32/com/the-component-object-model>
- Erich Gamma，“Extension Object”，载于 Robert C. Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1998 年。从外部附加扩展的密切相关的模式。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。讨论了接口隔离原则。
- Eclipse 文档，“IAdaptable”。<https://help.eclipse.org/latest/topic/org.eclipse.platform.doc.isv/reference/api/org/eclipse/core/runtime/IAdaptable.html>
- Wikipedia，“Component Object Model”。<https://en.wikipedia.org/wiki/Component_Object_Model>
