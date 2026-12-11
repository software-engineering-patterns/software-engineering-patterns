---
title: 间接
slug: 间接
category: grasp
kind: pattern
summary: 在两个组件之间放置一个中间对象，使它们在不直接相互依赖的情况下进行协作。
aliases:
  - 间接层
  - Level of Indirection
tags:
  - grasp
  - responsibility-assignment
  - coupling
  - object-oriented-design
related:
  - 低耦合
  - 纯虚构
  - 受保护变化
  - 适配器模式
  - 中介者模式
  - 外观模式
  - 中间人
  - 依赖倒置原则
---
# 间接

## 概要

间接把一项职责分配给一个中间对象，这个对象的工作就是站在另外两个组件之间，使它们都不直接依赖于对方。订单服务不再调用某个短信供应商的软件开发工具包（SDK），而是调用一个通知器，再由通知器去调用供应商。中间者吸收了变化，代价则是读代码时又多了一跳。

## 别名

间接层（Level of Indirection）。这个思想比 Craig Larman 的职责分配模式集合 [GRASP](https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)) 古老得多。Butler Lampson 在他的图灵奖演讲中，把“计算机科学中的任何问题都可以通过增加一个间接层来解决”这句话归功于 [David Wheeler](https://en.wikipedia.org/wiki/David_Wheeler_(computer_scientist))（更早的资料则归功于 Roger Needham）。它如今被称为[软件工程基本定理](https://en.wikipedia.org/wiki/Fundamental_theorem_of_software_engineering)，并且通常伴随着一个幽默的推论：“除了间接层太多这个问题之外”。

## 意图

通过一个中间者来传递需要协作的组件之间的交互，从而将它们解耦，使一方的变化（一家新的供应商、一种新的协议、一个新的数据源）不会波及另一方。

## 问题

一家网店会给顾客发送消息：订单确认、发货更新、密码重置、到货提醒。每一项功能都由不同的团队构建，而每个团队都直接调用了消息供应商。结账模块导入了电子邮件供应商的 SDK。发货模块导入了短信供应商的 SDK，并且为那些选择接收推送的顾客导入了推送通知 SDK。账户模块有自己的电子邮件代码，其重试循环略有不同。

然后，一个季度之内发生了三件事。法务部门要求每一条消息都必须遵守一份统一的、集中的退订名单。短信供应商涨价了，业务方希望在两个国家更换服务商。客服部门要求记录发给每位顾客的每一条消息。现在，每一项改动都要触及每一个发送消息的模块。供应商的类型（`SendMessageRequest`、它的错误码、它的限流头部）散布在业务代码之中。没有人能确切地说出有多少个地方在发送短信，因为唯一的办法就是在代码中搜索供应商的包名。

这些模块与供应商直接耦合。它们之间没有任何东西可以吸收一项策略、一次更换或一次审计。

## 背景与制约因素

- **客户端想要表达的是意图，而不是机制。** “告诉这位顾客，他们的订单已经发货了”，这才是结账和发货模块所关心的。它们使用哪家供应商、哪个渠道、哪种重试策略，是别人的事情。
- **服务提供方按照自己的时间表变化。** 供应商会涨价、弃用 API、宕机。内部服务会被重写。
- **横切的策略需要一个容身之处。** 退订、免打扰时段、审计和限流适用于每一条消息。如果每个客户端都直接调用供应商，那么每个客户端都必须实现它们。
- **多对多的连接会成倍增加。** 五个发送方和三个渠道，直接调用会产生多达十五个耦合。一个中间者会把它变成八个。
- **每一跳都有代价。** 每一层都会增加需要阅读的代码、一个滋生缺陷的地方、可能的延迟，以及一个读者必须学习的名字。
- **直接调用更容易跟踪。** 在一个直接调用上执行“转到定义”，会落在实际运行的代码上。

## 解决方案

把在组件之间进行中介的职责，分配给一个中间对象。客户端依赖于中间者。中间者依赖于服务提供方，或者更好的是，依赖于服务提供方所实现的接口。于是，原本散布在每一对组件之间的耦合，被集中到了一个地方，你可以在那里一次性地修改它。

Larman 把间接列为 GRASP 模式之一，给它的问题是：“把一项职责分配到哪里，才能避免两个（或更多）事物之间的直接耦合？”他的答案是把这项职责交给一个中间对象。中间者常常是一个[纯虚构](../纯虚构/)，一个为此目的而发明出来的类（`Notifier` 不是任何顾客会认识的东西），但它也可以是一个天然就位于中间的领域对象。

参与者包括：

- **客户端（Clients）**：需要某项服务的组件，例如 `CheckoutService` 和 `ShippingService`。
- **中间者（Intermediary）**：它们与之交谈的对象，例如 `Notifier`。它拥有路由、策略和翻译。
- **服务提供方（Providers）**：完成工作的组件，例如电子邮件或短信网关。理想情况下，它们位于中间者所定义的小接口之后。

间接是一种通用的机制，目录中的好几个模式都是它的特定形态：

- [适配器模式](../适配器模式/)是把一个接口翻译成另一个接口的间接。
- [外观模式](../外观模式/)是简化对整个子系统的访问的间接。
- [中介者模式](../中介者模式/)是协调许多对等方、使它们不相互引用的间接。
- [代理模式](../代理模式/)是以相同的接口控制对某个对象的访问的间接。
- [依赖注入](../依赖注入/)和[依赖倒置原则](../依赖倒置原则/)在类型的层面上增加了间接：高层代码依赖于一个接口，而不是一个具体类。

间接与[受保护变化](../受保护变化/)的区别在于目的与手段。受保护变化是目标：不让一个预测到的变化伤害系统的其余部分。间接是实现这一目标的主要方式之一。你可以增加间接却什么也没有保护（一个直通的包装），也可以在没有中间对象的情况下保护变化（配置数据、一个稳定的协议）。

## 结构

```mermaid
classDiagram
    class CheckoutService
    class ShippingService
    class Notifier {
        +notify(customerId, message) Promise~DeliveryResult[]~
    }
    class Channel {
        <<interface>>
        +kind ChannelKind
        +send(address, message) Promise~void~
    }
    class EmailChannel
    class SmsChannel
    class PreferencesStore {
        <<interface>>
        +forCustomer(customerId) Promise~Preferences~
    }
    CheckoutService --> Notifier
    ShippingService --> Notifier
    Notifier --> Channel : routes to
    Notifier --> PreferencesStore : checks opt-outs
    Channel <|.. EmailChannel
    Channel <|.. SmsChannel
```

客户端只知道 `Notifier`。通知器查询顾客的偏好设置，应用策略，并把消息路由到每一个被允许的渠道。渠道是包裹着供应商 SDK 的小适配器。更换短信供应商意味着编写一个新的 `SmsChannel` 实现，并修改一行连接代码。增加审计意味着编辑通知器。这两项改动都不会触及结账或发货模块。

## 示例

中间者定义了它需要服务提供方具备的形态，所以供应商的类型永远不会向上泄漏：

```typescript
type ChannelKind = "email" | "sms" | "push";

interface OutboundMessage {
  template: "order-confirmed" | "order-shipped" | "password-reset" | "back-in-stock";
  subject: string;
  body: string;
  transactional: boolean; // transactional messages ignore marketing opt-outs
}

interface Preferences {
  addresses: Partial<Record<ChannelKind, string>>;
  optedOut: ReadonlySet<ChannelKind>;
}

interface PreferencesStore {
  forCustomer(customerId: string): Promise<Preferences>;
}

interface Channel {
  readonly kind: ChannelKind;
  send(address: string, message: OutboundMessage): Promise<void>;
}

interface DeliveryResult { channel: ChannelKind; ok: boolean; error?: string }
```

通知器是策略和路由的栖身之所。它是唯一知道有哪些渠道存在的地方：

```typescript
class Notifier {
  readonly #channels: ReadonlyMap<ChannelKind, Channel>;

  constructor(
    channels: readonly Channel[],
    private readonly preferences: PreferencesStore,
    private readonly audit: (entry: { customerId: string; template: string; results: DeliveryResult[] }) => void,
  ) {
    this.#channels = new Map(channels.map((c) => [c.kind, c]));
  }

  async notify(customerId: string, message: OutboundMessage): Promise<DeliveryResult[]> {
    const prefs = await this.preferences.forCustomer(customerId);
    const targets = [...this.#channels.values()].filter((c) => {
      const address = prefs.addresses[c.kind];
      if (!address) return false;
      return message.transactional || !prefs.optedOut.has(c.kind);
    });

    const results = await Promise.all(
      targets.map(async (channel): Promise<DeliveryResult> => {
        try {
          await channel.send(prefs.addresses[channel.kind]!, message);
          return { channel: channel.kind, ok: true };
        } catch (err) {
          return { channel: channel.kind, ok: false, error: err instanceof Error ? err.message : String(err) };
        }
      }),
    );

    this.audit({ customerId, template: message.template, results });
    return results;
  }
}
```

每一个渠道都是一个小适配器。这一个包装了某家供应商的 HTTP API；更换供应商意味着编写另一个具有相同 `kind` 的类：

```typescript
class HttpSmsChannel implements Channel {
  readonly kind = "sms";
  constructor(private readonly baseUrl: string, private readonly apiKey: string, private readonly sender: string) {}

  async send(address: string, message: OutboundMessage): Promise<void> {
    const response = await fetch(new URL("/v1/messages", this.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify({ from: this.sender, to: address, text: message.body }),
      signal: AbortSignal.timeout(3_000),
    });
    if (!response.ok) throw new Error(`SMS vendor returned ${response.status}`);
  }
}

class ConsoleEmailChannel implements Channel {
  readonly kind = "email";
  async send(address: string, message: OutboundMessage): Promise<void> {
    console.log(`[email to ${address}] ${message.subject}`);
  }
}
```

客户端现在只陈述意图，别的什么都不做：

```typescript
class ShippingService {
  constructor(private readonly notifier: Notifier) {}

  async markShipped(orderId: string, customerId: string, trackingUrl: string): Promise<void> {
    // ...update shipment state...
    await this.notifier.notify(customerId, {
      template: "order-shipped",
      subject: `Order ${orderId} is on its way`,
      body: `Track your parcel: ${trackingUrl}`,
      transactional: true,
    });
  }
}

const preferences: PreferencesStore = {
  forCustomer: async () => ({ addresses: { email: "sam@example.com", sms: "+15555550123" }, optedOut: new Set(["sms"]) }),
};

const notifier = new Notifier(
  [new ConsoleEmailChannel(), new HttpSmsChannel("https://sms.vendor.example", "key-from-config", "ShopCo")],
  preferences,
  (entry) => console.log("audit", JSON.stringify(entry)),
);

await new ShippingService(notifier).markShipped("ord-1001", "cust-7", "https://track.example/abc");
```

问题中的每一项需求现在都落在一个类中。集中的退订名单就是 `PreferencesStore`。更换供应商就是一个新的 `Channel`。客服日志就是 `audit` 回调。发货和结账模块没有任何改变。

## 何时使用

- 好几个客户端与同一个外部系统交谈，而你希望当这个系统变化时，只有一个地方需要修改。
- 策略（同意授权、配额、审计、重试、超时）必须一致地应用于某一类的每一次调用。
- 客户端和服务提供方构成了一张多对多的网，而一个中间者可以减少连接的数量。
- 一个服务提供方的接口别扭、不稳定，或者与你的领域格格不入，而你希望只翻译它一次。
- 你需要一个用于测试的接缝：中间者或者它的服务提供方接口可以被替换为伪对象。
- 你预计在代码的生命周期之内会替换一个服务提供方（一家供应商、一个数据库、一个内部服务）。

## 何时不使用

- 中间者会原封不动地转发调用。一个没有策略、翻译或路由的包装就是一个[中间人](../中间人/)；用[移除中间人](../移除中间人/)把它去掉。
- 只有一个客户端和一个服务提供方，两者都在你的掌控之下，并且没有任何迹象表明哪一方会变化。直接调用更简单，等变化出现时你再引入间接也不迟。
- 在一条热点路径上，延迟或内存分配比灵活性更重要，而这一跳的代价是可以测量的。一次虚调用很廉价，但一个网络代理或一个序列化边界则不然。
- 你在没有任何具体变化的情况下“为了灵活性”而增加层次。那是[夸夸其谈通用性](../夸夸其谈通用性/)，它会让未来的每一位读者都为之付出代价。
- 间接会掩盖客户端必须处理的失败。一个为了保持接口干净而吞掉错误的中间者，会把可见的问题变成无声的问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端和服务提供方可以独立地变化 | 又多了一个需要命名、查找和理解的对象 |
| 横切的策略住在一个地方 | 跟踪一次调用意味着要在层次之间跳转；“转到定义”可能会落在一个接口上 |
| 多对多的耦合坍缩为多对一和一对多 | 如果中间者吸纳了互不相关的工作，它可能会变成一个瓶颈或一个[上帝对象](../上帝对象/) |
| 是放置测试替身和进行替换的天然接缝 | 每一层都可能增加延迟，尤其是在跨越进程边界时 |
| 服务提供方的类型和怪癖不会进入业务代码 | 选得不好的中间者接口仍然会泄漏服务提供方的细节，只有代价而没有收益 |

核心矛盾在于解耦与直接性之间。每一层间接都为你换来一个吸收变化的地方，同时在可读性上、有时还在性能上向你收费。当层次中持有真正的决策时，它们就物有所值：路由、翻译、策略，或者是一个不稳定接口之上的一个稳定接口。当它们只是转发时，它们就纯粹是成本。一个好习惯是问一问：如果删除了这个中间者，会有什么改变？如果答案是“除了导入语句之外什么都没有”，那就删除它。

## 实现要点

- **让中间者拥有它的接口。** 上面的 `Channel` 是由通知器的需要定义的，而不是由任何供应商定义的。这就是[依赖倒置原则](../依赖倒置原则/)：高层模块拥有抽象，低层模块实现它。
- **每个中间者只承担一项职责。** 一个还负责格式化发票和管理会话的通知器，是一个顶着中间者名字的上帝对象。用[高内聚](../高内聚/)来进行检查。
- **不要通过中间者泄漏服务提供方的类型。** 如果客户端必须导入供应商的错误码才能处理通知器的失败，那么耦合依然存在。把错误翻译成你自己的类型。
- **有意识地决定同步还是异步。** 一个进程内的对象是最轻量的形式。在客户端和服务提供方之间放一个队列，是一种更强的间接（除了类型解耦之外还有时间解耦），其失败行为也截然不同。
- **数一数层次。** 控制器到服务到管理器到网关到客户端到 SDK，为一次 HTTP 调用走了六跳。每一跳都应当有一个你说得出来的理由。
- **在中间者处进行测试。** 大部分有意思的逻辑（路由、策略）都住在那里，所以用伪造的服务提供方测试它，并给每一个服务提供方适配器一个属于它自己的狭窄的契约测试。

## 已知应用

- 操作系统使用[虚拟内存](https://en.wikipedia.org/wiki/Virtual_memory)：程序使用虚拟地址，而页表把它们映射到物理内存上，所以操作系统可以在程序毫无察觉的情况下移动、共享和交换页面。
- 域名系统在服务名称与 IP 地址之间增加了间接，所以服务器可以迁移，而客户端无需改变。
- [Java 数据库连接](https://en.wikipedia.org/wiki/Java_Database_Connectivity)（JDBC）和 ODBC 等数据库访问 API，在应用程序和数据库产品之间放置了一个驱动程序接口。
- Larman 自己的例子包括一个位于销售点系统与外部税额计算产品之间的 `TaxCalculatorAdapter`。
- RabbitMQ 和 Apache Kafka 等消息代理在生产者和消费者之间放置了一个通道，从而在身份上和时间上将它们解耦。

## 相关模式

- [低耦合](../低耦合/)：间接通常所服务的目标；一个中间者削减了直接依赖的数量和强度。
- [纯虚构](../纯虚构/)：中间者常常是一个发明出来的类；纯虚构解释了为什么发明它是可以接受的。
- [受保护变化](../受保护变化/)：更宽泛的原则；间接是它最常见的机制之一。
- [适配器模式](../适配器模式/)：工作是把一个接口翻译成另一个接口的间接。
- [中介者模式](../中介者模式/)：协调许多对等方、使它们从不相互引用的间接。
- [外观模式](../外观模式/)：为一个子系统提供一个简单入口的间接。
- [中间人](../中间人/)：除了转发之外什么也不做的间接，这是一种代码坏味道。
- [依赖倒置原则](../依赖倒置原则/)：通过由高层模块拥有的抽象实现的间接。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。“GRASP: More Objects with Responsibilities”一章把间接与纯虚构、多态和受保护变化一起介绍。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。适配器、桥接、外观、中介者和代理，都是间接的特化形式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。“Middle Man”、“Hide Delegate”和“Remove Middle Man”描述了间接何时有益、何时有害。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Gateway”，载于 Catalog of Patterns of Enterprise Application Architecture。一个封装了对外部系统的访问的对象。<https://martinfowler.com/eaaCatalog/gateway.html>
- Robert C. Martin，*Agile Software Development, Principles, Patterns, and Practices*，Prentice Hall，2002 年。依赖倒置原则，以及把抽象用作中间者。
- Butler W. Lampson，“Principles for Computer System Design”，1992 年度图灵奖演讲，发表于 1993 年。把关于间接的那句话归功于 David Wheeler。<https://bwlampson.site/Slides/TuringLecture.htm>
- Wikipedia，“Indirection”。<https://en.wikipedia.org/wiki/Indirection>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
