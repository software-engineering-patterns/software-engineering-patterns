---
title: 分离接口
slug: 分离接口
category: enterprise-application
kind: pattern
summary: 在一个包中声明一个接口，在另一个包中实现它，使使用这个接口的代码永远不依赖于实现它的那个包。
aliases: []
tags:
  - poeaa
  - modularity
  - dependency-management
  - interfaces
related:
  - 依赖倒置原则
  - 插件模式
  - 依赖注入
  - 六边形架构
  - 网关
  - 服务桩
  - 注册表
  - 无环依赖原则
---
# 分离接口

## 概要

分离接口把一个接口放在与它的实现不同的包中。通常接口住在调用它的代码旁边（常常是领域），而实现住在一个依赖于领域的外层包中，而不是反过来。这个模式把一个指向错误方向的依赖变成了一个指向正确方向的依赖，而不改变运行时发生的事情。

## 意图

通过让一个客户端只依赖于一个它所拥有的接口，而实现以及实现所拖进来的一切都位于一个客户端从不导入的包中，来减少包之间的耦合。

## 问题

设想一个较大的商务系统中的一个计费模块。当一张发票被开具时，计费模块必须把它交付给客户。第一个实现是显而易见的那种：`InvoiceService` 导入团队的电子邮件客户端，它包装了一个外部电子邮件提供商的 HTTP API，并直接调用它。

几个月之后，这次导入的代价就显现出来了：

- 计费包现在依赖于电子邮件包，而电子邮件包依赖于一个 HTTP 库、一个模板引擎以及提供商的配置。构建或测试计费模块意味着要构建所有这些东西。
- 电子邮件包需要 `Invoice` 来渲染消息，所以它导入了计费包。现在你在两个包之间有了一个[依赖循环](https://en.wikipedia.org/wiki/Circular_dependency)，而构建工具或打包工具开始对循环导入发出警告。（本目录称之为[循环依赖](../循环依赖/)。）
- 财务部门希望对某些客户通过一个客户门户交付发票，而对另一些客户通过邮政邮件交付。每一种新的渠道都意味着要编辑计费模块。
- 开票的单元测试要么会发送真实的电子邮件，要么会修补模块的导入，而这是很脆弱的。

计费中的业务规则并不关心一张发票如何传递。它们关心的是它被交付了，以及它们能得知交付的参考编号。依赖从稳定的、有价值的代码指向易变的基础设施，这是反过来的。

## 背景与制约因素

- **包有依赖方向。** 你希望稳定的、高价值的代码（领域规则）不依赖于任何易变的东西，正如[稳定依赖原则](../稳定依赖原则/)所说的那样。
- **有些调用仍然必须向外进行。** 领域代码确实需要发送电子邮件、获取汇率或写入文件。
- **循环是代价高昂的。** 包之间的一个循环意味着它们必须被一起构建、一起进行版本管理、一起进行推理，而[无环依赖原则](../无环依赖原则/)禁止这样做。
- **实现会成倍增加。** 生产环境、测试伪造实现以及替代的提供商都想要满足同一份契约。
- **仍然必须有人创建实现。** 从客户端中移除导入，意味着系统中的另一个地方必须知道具体类。
- **间接性会耗费阅读时间。** 在一个接口上“跳转到定义”，展示的是契约，而不是运行的代码。

## 解决方案

为客户端所需要的能力定义一个接口，并把这个接口放在客户端的包中（或者，当好几个客户端共享它时，放在一个属于它自己的小包中）。把实现放在一个不同的、依赖于接口所在包的包中。在运行时，客户端从两者之外的某个东西那里收到一个实现的实例，其类型为该接口：一个在组合根中连接的构造函数参数、一个工厂、一次[插件模式](../插件模式/)查找，或者一个[注册表](../注册表/)。

参与者有：

- **客户端**：需要这项能力的代码，例如计费包中的 `InvoiceService`。
- **分离接口**：契约，例如 `InvoiceDelivery`，在客户端可以导入它而无需导入任何其他东西的地方声明。
- **实现**：其他包中的一个或多个类，例如 `EmailInvoiceDelivery`，它们导入接口并实现它。
- **组装器**：选择一个实现并把它交给客户端的代码。Fowler 指出，这是剩下的耦合：总得有某样东西知道具体类，而当这个东西是单一的、最外层的地方时，这个模式的效果最好。

这是[依赖倒置原则](../依赖倒置原则/)在打包方面的那一半。这条原则说，高层模块不应当依赖于低层模块，两者都应当依赖于由高层一方所拥有的抽象。分离接口是在你的文件夹结构中实现这一点的具体做法，也是[六边形架构](../六边形架构/)中每一个“端口”背后的机制。

## 结构

```mermaid
flowchart LR
    subgraph billing["package: billing"]
        InvoiceService --> InvoiceDelivery["«interface» InvoiceDelivery"]
    end
    subgraph email["package: email-delivery"]
        EmailInvoiceDelivery
    end
    subgraph app["package: app (composition root)"]
        main
    end
    EmailInvoiceDelivery -. implements .-> InvoiceDelivery
    email --> billing
    app --> billing
    app --> email
```

计费模块同时拥有服务和接口，并且不从其他包导入任何东西。电子邮件交付包导入计费包，以实现接口并读取 `Invoice` 类型。应用程序包导入两者，并把它们连接起来。每一个箭头都指向计费模块，所以计费模块可以单独地被编译、测试和推理。

## 示例

这个示例使用一个带有三个工作区包的 TypeScript 单体仓库。注释中的文件路径表明了每一部分住在哪里；导入路径才是要点。

计费包以它自己的词汇声明它所需要的东西：

```typescript
// packages/billing/src/invoice.ts
export interface Invoice {
  readonly number: string;
  readonly customerEmail: string;
  readonly customerName: string;
  readonly totalCents: number;
  readonly currency: string;
  readonly dueDate: Date;
}

// packages/billing/src/invoice-delivery.ts  (the separated interface)
export interface DeliveryReceipt {
  readonly channel: "email" | "portal" | "post";
  readonly reference: string;
}

export interface InvoiceDelivery {
  deliver(invoice: Invoice): Promise<DeliveryReceipt>;
}

// packages/billing/src/invoice-service.ts
import type { Invoice } from "./invoice.js";
import type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";

export interface InvoiceLog {
  markIssued(invoiceNumber: string, receipt: DeliveryReceipt): Promise<void>;
}

export class InvoiceService {
  constructor(private readonly delivery: InvoiceDelivery, private readonly log: InvoiceLog) {}

  async issue(invoice: Invoice): Promise<DeliveryReceipt> {
    if (invoice.totalCents <= 0) throw new Error(`Invoice ${invoice.number} has no amount due`);
    const receipt = await this.delivery.deliver(invoice);
    await this.log.markIssued(invoice.number, receipt);
    return receipt;
  }
}

// packages/billing/src/index.ts
export type { Invoice } from "./invoice.js";
export type { InvoiceDelivery, DeliveryReceipt } from "./invoice-delivery.js";
export { InvoiceService, type InvoiceLog } from "./invoice-service.js";
```

计费模块中没有任何东西提到 HTTP、电子邮件提供商或模板。实现住在一个依赖于计费模块的包中：

```typescript
// packages/email-delivery/src/email-invoice-delivery.ts
import type { Invoice, InvoiceDelivery, DeliveryReceipt } from "@acme/billing";

export interface EmailApiConfig {
  baseUrl: string;
  apiKey: string;
  fromAddress: string;
}

export class EmailInvoiceDelivery implements InvoiceDelivery {
  constructor(private readonly config: EmailApiConfig) {}

  async deliver(invoice: Invoice): Promise<DeliveryReceipt> {
    const amount = new Intl.NumberFormat("en-US", { style: "currency", currency: invoice.currency })
      .format(invoice.totalCents / 100);

    const response = await fetch(new URL("/v1/messages", this.config.baseUrl), {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${this.config.apiKey}` },
      body: JSON.stringify({
        from: this.config.fromAddress,
        to: invoice.customerEmail,
        subject: `Invoice ${invoice.number}`,
        text: `Hello ${invoice.customerName}, your invoice for ${amount} is due ${invoice.dueDate.toDateString()}.`,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Email provider rejected invoice ${invoice.number}: ${response.status}`);

    const { id } = (await response.json()) as { id: string };
    return { channel: "email", reference: id };
  }
}
```

应用程序包是唯一了解双方的地方。它挑选一个实现并注入它：

```typescript
// packages/app/src/main.ts
import { InvoiceService, type InvoiceLog } from "@acme/billing";
import { EmailInvoiceDelivery } from "@acme/email-delivery";

declare const invoiceLog: InvoiceLog; // backed by the database in the real app

const delivery = new EmailInvoiceDelivery({
  baseUrl: "https://api.mail-provider.example",
  apiKey: "loaded-from-secret-store",
  fromAddress: "billing@acme.example",
});

const invoices = new InvoiceService(delivery, invoiceLog);

const receipt = await invoices.issue({
  number: "INV-2026-0042",
  customerEmail: "pat@example.com",
  customerName: "Pat",
  totalCents: 12_950,
  currency: "USD",
  dueDate: new Date("2026-12-31"),
});
console.log(receipt); // { channel: "email", reference: "msg_..." }
```

计费模块的测试从不加载电子邮件包。一个实现了同一个接口的伪造实现就足够了，这就是[服务桩](../服务桩/)模式：

```typescript
// packages/billing/test/invoice-service.test.ts
import { InvoiceService, type InvoiceDelivery, type Invoice } from "../src/index.js";

const sent: Invoice[] = [];
const fakeDelivery: InvoiceDelivery = {
  deliver: async (invoice) => {
    sent.push(invoice);
    return { channel: "email", reference: "test-1" };
  },
};
const service = new InvoiceService(fakeDelivery, { markIssued: async () => {} });
// await service.issue(sampleInvoice); then assert on sent
```

当财务部门要求门户交付时，一个新的 `PortalInvoiceDelivery` 被放进它自己的包中，而组合根按客户进行选择。计费模块不需要改变，并且永远不会得知门户的存在。

## 何时使用

- 一个领域包或应用包需要调用基础设施（电子邮件、支付、存储、一个第三方 API），而你希望领域不受那些基础设施的依赖的影响。
- 两个包已经开始相互导入，而你需要打破这个循环。
- 你预期一项能力会有好几个实现：生产环境、测试伪造实现以及替代的供应商。
- 实现的构建或加载很重（原生驱动、大型 SDK），而你希望客户端在没有它的情况下编译和测试。
- 你在发布一个库或框架，并希望第三方为你所定义的契约提供实现。

## 何时不使用

- 客户端和实现住在同一个包中，并且总是一起变化。一个与它唯一的实现之间仅仅隔着一个文件的接口，只是增加了繁文缛节，而没有任何解耦。
- 依赖已经指向了正确的方向：调用一个稳定的、通用的库（一个日期库、一个 JSON 解析器）的应用代码，不需要它自己的接口。
- 只有一个实现，没有测试方面的痛苦，也没有一个现实的第二个实现。等到其中之一出现；这就是[你不会需要它](../你不会需要它/)。
- 这个“接口”只是一个方法一个方法地映射一个供应商 SDK。那只是转移了耦合；要么以客户端的术语来定义契约，要么先把供应商包装在一个[网关](../网关/)中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 依赖指向稳定的代码；客户端可以单独构建和测试 | 又多了一个类型，常常还多了一个包，需要命名和维护 |
| 打破包之间的循环 | 具体类仍然必须在某个地方被选定，这需要连接代码或一个容器 |
| 许多实现，包括测试伪造实现，都可以满足同一份契约 | 从调用者导航到运行的代码需要多跳一步 |
| 契约以客户端的词汇而不是供应商的词汇来表述 | 一个设计得过早的接口往往只契合第一个实现，而不契合其他任何实现 |
| 实现包可以被替换或选择性地加载 | 包的边界必须被强制执行，否则会有人直接导入实现 |

核心矛盾在于解耦与直接性之间。每一个分离接口都以一个额外的抽象和一个组装步骤为代价，为客户端换来了独立性。当客户端有价值并且稳定、而实现易变或沉重时，回报是巨大的，而这几乎描述了每一次从领域到基础设施的调用。当双方都很小并且一起变化时，回报接近于零。问问你希望箭头指向哪个方向，并且只在当前箭头指向错误方向的地方引入接口。

## 实现要点

- **让客户端拥有契约。** 以客户端的术语（`deliver(invoice)`）而不是提供商的术语（`postMessage(payload)`）来命名方法。这让接口在你更换供应商时保持稳定。
- **选择接口住在哪里。** 默认是在客户端的包中。当好几个不相关的客户端使用它，或者实现不应当依赖于整个客户端时，把它移到一个单独的、小小的契约包中。
- **使用仅类型导入。** 在 TypeScript 中，`import type` 保证了实现包只在编译时为了接口而需要客户端包，这让打包结果保持小巧，并避免了加载顺序上的意外。
- **强制执行边界。** 一条检查规则（例如来自 eslint-plugin-import 的 `import/no-restricted-paths`）或者 CI 中的一个依赖检查器，可以阻止有人把实现导入回客户端中。
- **把组装放在一个地方。** 通过构造函数进行、在一个组合根中连接的[依赖注入](../依赖注入/)，是最简单的组装器。一个[插件模式](../插件模式/)读取配置来选择实现；一个[注册表](../注册表/)或[服务定位器模式](../服务定位器模式/)让客户端可以查找它，代价是一个隐藏的依赖。
- **让接口保持狭窄。** 客户端所需要的每一项能力一个接口，而不是为一个供应商所提供的一切设置一个接口。这就是[接口隔离原则](../接口隔离原则/)。
- **不要分离每一个类。** 在同一个包中调用其他领域对象的领域对象不需要接口。

## 已知应用

- JDBC：`java.sql` 接口（`Connection`、`Statement`、`ResultSet`）随 Java 平台一起发布，而每一个数据库供应商的驱动程序在一个单独的制品中实现它们。应用程序只针对接口进行编译。
- SLF4J：应用程序和库代码依赖于 `slf4j-api` 制品，而日志实现（Logback、Log4j 等）在部署时单独提供。
- OpenTelemetry：规范把被插桩的库所依赖的 API 包，与应用程序为实际收集和导出遥测数据而安装的 SDK 包分离开来。
- Go 的代码审查指南建议，接口通常应当属于使用该接口类型的值的那个包，而不是实现它们的那个包，这就是作为一种语言约定的这个模式。
- 六边形架构的端口是由应用核心所拥有的分离接口，由外层包中的适配器来实现。

## 相关模式

- [依赖倒置原则](../依赖倒置原则/)：这条原则；分离接口是应用它的打包技术。
- [插件模式](../插件模式/)：在启动时根据配置、而不是在代码中选择一个分离接口的实现。
- [依赖注入](../依赖注入/)：把实现交给客户端的最常见方式。
- [六边形架构](../六边形架构/)：系统性地把分离接口作为围绕应用核心的端口来应用。
- [网关](../网关/)：一个分离接口背后的实现常常是一个通往外部系统的网关。
- [服务桩](../服务桩/)：一个分离接口的测试实现，它移除了一个缓慢的或不可用的依赖。
- [注册表](../注册表/)：客户端在运行时找到一个实现而无需导入它的一种方式。
- [无环依赖原则](../无环依赖原则/)：分离接口是打破包循环的标准工具。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，“Separated Interface”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Separated Interface”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/separatedInterface.html>
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。依赖倒置原则以及包原则，包括无环依赖原则。
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年。组件原则与依赖规则。
- Alistair Cockburn，“Hexagonal Architecture”。<https://alistair.cockburn.us/hexagonal-architecture>
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，martinfowler.com，2004 年。讨论了实现如何在接口之后被组装起来。<https://martinfowler.com/articles/injection.html>
- The Go Authors，“Go Code Review Comments”，“Interfaces”一节。<https://go.dev/wiki/CodeReviewComments>
- SLF4J 用户手册。<https://www.slf4j.org/manual.html>
- OpenTelemetry，“Overview”（规范），描述了 API 与 SDK 的分离。<https://opentelemetry.io/docs/specs/otel/overview/>
- Wikipedia，“Dependency inversion principle”。<https://en.wikipedia.org/wiki/Dependency_inversion_principle>
