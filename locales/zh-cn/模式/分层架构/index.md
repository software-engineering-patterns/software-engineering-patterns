---
title: 分层架构
slug: 分层架构
category: architecture
kind: pattern
summary: 把一个系统组织成水平的层次，每一层为它上面的那一层提供服务，并且只依赖于它下面的那一层。
aliases:
  - 分层
  - N 层架构
  - 多层架构
  - Layers
  - N-layer architecture
  - Multilayered architecture
tags:
  - architecture-style
  - modularity
  - separation-of-concerns
  - monolith
related:
  - 关注点分离
  - 六边形架构
  - 整洁架构
  - 洋葱架构
  - 服务层
  - 依赖倒置原则
  - 客户端-服务器架构
  - 模块化单体
---
# 分层架构

## 概要

分层架构把一个系统拆分为若干水平的切片，每一个切片处于一个不同的抽象层次：例如展示、应用、领域和数据访问。每一层为它上面的那一层提供服务，并且只使用它正下方的那一层。结果是一个你可以一次理解一层的系统，在其中，对数据存储方式或页面渲染方式的修改会停留在一层之内。

## 别名

分层（Layers，*Pattern-Oriented Software Architecture* 中使用的名字）、N 层架构、多层架构。当这些层次运行在不同的机器上时，人们通常称之为 N 层级（n-tier）架构或[多层级架构](https://en.wikipedia.org/wiki/Multitier_architecture)。

## 意图

对一个混杂着低层和高层关注点的系统进行组织，使每一个关注点都住在一个抽象层次上，依赖只指向一个方向，并且每一层都可以被理解、测试和替换，而无需触及那些不依赖于它的层次。

## 问题

设想一个起初只是少数几个 HTTP 处理器的订单管理应用程序。每一个处理器都在一个函数中解析请求、检查客户的信用额度、计算税额、编写 SQL，并格式化一个 JSON 响应。对于最初的十个接口来说，它运转良好。现在有八十个了。

税务规则在上个季度发生了变化，有人不得不在十一个处理器中找到并编辑它；他们漏掉了两个。团队想要增加一个每晚运行的批处理作业来下补货订单，但下单逻辑与 HTTP 请求对象焊死在一起，所以批处理作业无法复用它。一次从一种 SQL 方言到另一种的数据库迁移，触及了仓库中的每一个文件。单元测试需要一个运行中的数据库和一个伪造的 HTTP 服务器，所以没有人写单元测试。

核心问题在于，处于截然不同的抽象层次上的关注点（线路格式、业务规则、存储细节）纠缠在了一起。每一次改动都会触及一切，而且没有任何东西可以在一个新的上下文中被复用。

## 背景与制约因素

- **不同的部分因为不同的原因而变化。** 用户界面的风尚每月都在变，业务规则每个季度都在变，而存储技术很少变化，但一变就很痛苦。
- **人们各有专长。** 前端开发者、领域专家和数据库专家都希望在工作时不会踩到彼此的脚。
- **复用需要隔离。** 你想要从一个网页处理器、一个批处理作业和一个消息消费者中调用的业务逻辑，不能依赖于其中的任何一个。
- **间接是有代价的。** 每一条边界都会增加一次调用、一次映射和一个类型，而太多的边界会让简单的特性构建起来很慢。
- **严格与便利。** 当中间层只是传递数据时，跳过一层是很诱人的，但每一次跳过都会侵蚀结构。
- **性能。** 跨越好几个层次的数据可能会被复制和转换好几次。

## 解决方案

把系统划分为若干层次，从最抽象、最面向用户的，排列到最具体、最偏向基础设施的。每一层都有一个定义明确的接口，以及唯一的依赖方向：向下。一层可以调用它下面的那一层，而它对它上面的层次一无所知。这就是在整个系统的尺度上应用的[关注点分离](https://en.wikipedia.org/wiki/Separation_of_concerns)。

业务应用程序的一种常见划分，从 Martin Fowler 所描述的三个主要层次（展示、领域和数据源）出发，并在展示和领域之间增加一个应用层：

- **展示层**：接收输入并渲染输出。HTTP 控制器、命令行解析器、UI 视图。它把外部世界的格式翻译为对下面那一层的调用。
- **应用（服务）层**：协调用例。它开启事务，加载领域对象，调用领域行为，并保存结果。它自己不持有任何业务规则。
- **领域（业务）层**：持有业务规则和模型：订单、信用额度、税务策略。
- **数据访问（持久化）层**：与数据库、文件和外部系统打交道，并把它们的细节隐藏在仓储或网关之后。

有两种变体在实践中很重要：

- **严格（封闭）分层**：一层只能调用紧挨着它的下面那一层。这让隔离最大化。
- **宽松（开放）分层**：一层可以调用它下面的任何一层。这减少了直通代码，但让上面的层次与系统更多的部分耦合在一起。Richards 和 Ford 建议有意地把特定的层次标记为“开放”的，例如一个共享的工具层，而不是让每一层都意外地变成开放的。

这个思想比业务软件更古老。Edsger Dijkstra 在 1968 年把 THE 多道程序设计系统组织成了一个层次结构，而诸如 [OSI 模型](https://en.wikipedia.org/wiki/OSI_model)之类的网络协议栈则是所有分层设计中最著名的。

## 结构

```mermaid
flowchart TD
    Client([HTTP client / batch job]) --> P
    P[Presentation layer<br/>controllers, views] --> A
    A[Application layer<br/>use cases, transactions] --> D
    D[Domain layer<br/>entities, business rules] --> DA
    DA[Data access layer<br/>repositories, gateways] --> DB[(Database)]
```

一个请求从顶部进入。展示层校验它，并把它翻译成一次用例调用。应用层编排这个用例：它通过数据访问层加载领域对象，要求它们应用业务规则，并持久化结果。响应沿着同一条路径向上流回。没有任何箭头指向上方：较低的层次从不从较高的层次导入任何东西，而如果它需要通知较高的层次，它会通过一个它自己拥有的回调或事件接口来做到这一点。

## 示例

这个订单系统使用四个层次。每一层都住在它自己的模块中，并且每一层都只从它下面的那一层导入。注意，领域层是没有任何 I/O 的纯 TypeScript，这让测试它变得轻而易举。

```typescript
// ---- domain layer (no I/O, no framework) ----
export class CreditLimitExceededError extends Error {
  constructor(public readonly customerId: string) {
    super(`Customer ${customerId} has exceeded their credit limit`);
    this.name = "CreditLimitExceededError";
  }
}

export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  constructor(
    public readonly id: string,
    public readonly customerId: string,
    public readonly lines: readonly OrderLine[],
  ) {
    if (lines.length === 0) throw new Error("An order needs at least one line");
  }

  get subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  totalWithTaxCents(taxRate: number): number {
    return Math.round(this.subtotalCents * (1 + taxRate));
  }
}

export interface Customer { id: string; creditLimitCents: number; openBalanceCents: number; region: string }

export function assertWithinCredit(customer: Customer, orderTotalCents: number): void {
  if (customer.openBalanceCents + orderTotalCents > customer.creditLimitCents) {
    throw new CreditLimitExceededError(customer.id);
  }
}

// ---- data access layer ----
export interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}
  async findById(id: string): Promise<Customer | undefined> {
    const rows = await this.db.query<Customer>(
      "SELECT id, credit_limit_cents AS \"creditLimitCents\", open_balance_cents AS \"openBalanceCents\", region FROM customers WHERE id = $1",
      [id],
    );
    return rows[0];
  }
  async addToBalance(id: string, cents: number): Promise<void> {
    await this.db.query("UPDATE customers SET open_balance_cents = open_balance_cents + $1 WHERE id = $2", [cents, id]);
  }
}

export class OrderRepository {
  constructor(private readonly db: Db) {}
  async save(order: Order, totalCents: number): Promise<void> {
    await this.db.query("INSERT INTO orders (id, customer_id, total_cents) VALUES ($1, $2, $3)", [order.id, order.customerId, totalCents]);
    for (const line of order.lines) {
      await this.db.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
  }
}

// ---- application layer ----
const TAX_RATES: Record<string, number> = { "US-CA": 0.0725, "US-OR": 0, "US-NY": 0.04 };

export interface PlaceOrderCommand { customerId: string; lines: OrderLine[] }
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class OrderService {
  constructor(private readonly db: Db) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    return this.db.transaction(async (tx) => {
      const customers = new CustomerRepository(tx);
      const orders = new OrderRepository(tx);

      const customer = await customers.findById(command.customerId);
      if (!customer) throw new Error(`Unknown customer ${command.customerId}`);

      const order = new Order(crypto.randomUUID(), customer.id, command.lines);
      const total = order.totalWithTaxCents(TAX_RATES[customer.region] ?? 0);
      assertWithinCredit(customer, total);

      await orders.save(order, total);
      await customers.addToBalance(customer.id, total);
      return { orderId: order.id, totalCents: total };
    });
  }
}

// ---- presentation layer ----
interface HttpRequest { body: unknown }
interface HttpResponse { status: number; body: unknown }

export class OrderController {
  constructor(private readonly orders: OrderService) {}

  async post(request: HttpRequest): Promise<HttpResponse> {
    const command = parsePlaceOrder(request.body);
    if (!command) return { status: 400, body: { error: "Invalid order payload" } };
    try {
      const result = await this.orders.placeOrder(command);
      return { status: 201, body: result };
    } catch (error) {
      if (error instanceof CreditLimitExceededError) return { status: 422, body: { error: error.message } };
      throw error;
    }
  }
}

function parsePlaceOrder(body: unknown): PlaceOrderCommand | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const { customerId, lines } = body as Record<string, unknown>;
  if (typeof customerId !== "string" || !Array.isArray(lines)) return undefined;
  return { customerId, lines: lines as OrderLine[] };
}
```

连接在启动时只发生一次，而同一个应用层既服务于 HTTP 控制器，也服务于一个批处理作业：

```typescript
declare const db: Db; // a pooled PostgreSQL client adapted to the Db interface

const orderService = new OrderService(db);
const controller = new OrderController(orderService);

// HTTP entry point
const response = await controller.post({
  body: { customerId: "c-1042", lines: [{ sku: "WIDGET-9", quantity: 3, unitPriceCents: 1_250 }] },
});
console.log(response.status, response.body);

// Nightly reorder job: a second presentation-layer client, same use case
async function runNightlyReorders(reorders: PlaceOrderCommand[]): Promise<void> {
  for (const command of reorders) {
    const { orderId } = await orderService.placeOrder(command);
    console.log(`reorder placed: ${orderId}`);
  }
}
```

批处理作业在没有任何 HTTP 类型的情况下复用了业务规则，而税务和信用规则恰好只住在一个地方。要测试信用检查，你直接调用 `assertWithinCredit`；要测试用例，你传入一个伪造的 `Db`。

## 何时使用

- 你在构建一个带有用户界面、业务规则和数据库的典型业务应用程序，并且你想要一种每一位新团队成员都已经认得的结构。
- 同样的业务逻辑必须能够从好几个入口到达：网页、API、批处理、消息消费者。
- 团队按照技术专长来组织，而你希望他们之间有清晰的交接。
- 你在启动一个项目，还不知道领域边界在哪里；分层给了你秩序，而不会迫使你过早地进行分解。
- 你在构建具有天然抽象层次的基础设施，例如协议栈、操作系统或驱动程序。

## 何时不使用

- 应用程序是一个对数据库的轻薄的 CRUD（创建、读取、更新、删除）包装。四层直通代码只增加了仪式，没有增加任何价值。
- 大多数改动都是以特性为单位的，并且会贯穿每一层。如果每一个工单都要触及控制器、服务、领域和仓储，就考虑[垂直切片架构](../垂直切片架构/)，或者一个按业务能力组织的[模块化单体](../模块化单体/)。
- 领域必须保持独立于数据库。经典的分层让领域依赖于数据访问；[六边形架构](../六边形架构/)或[整洁架构](../整洁架构/)把这个依赖倒置了过来。
- 吞吐量或延迟的预算很紧张，而数据在每一次请求中都会被复制成好几种表示形式。
- 系统是对数据的一连串转换，而不是一个抽象的堆叠；[管道与过滤器](../管道与过滤器/)更适合这种形态。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 容易理解；大多数开发者已经熟悉这种形态 | 特性的改动常常会波及每一层 |
| 处于不同抽象层次上的关注点被隔离开来 | 直通层（“陷坑”式调用）增加了没有任何逻辑的样板代码 |
| 较低的层次可以被好几个较高的层次复用 | 经典形式让业务规则依赖于持久化 |
| 每一层都可以在其下方使用伪造实现单独测试 | 额外的映射和调用可能会带来性能代价 |
| 较低的层次可以在一个稳定的接口之后被替换 | 鼓励按技术角色、而不是按业务能力来组织代码 |
| 支持每一层都由专门的团队负责 | 没有自动化的依赖检查，严格性会很快被侵蚀 |

核心矛盾在于按技术划分与按领域划分之间。分层按照代码所做的工作类型（渲染、协调、存储）对代码进行分组，这让技术性的改动变得廉价而局部。然而，大多数业务改动都关乎一种能力（退货、折扣、物流），并且会横跨所有的层次。如果你的变更历史表明技术上的替换很少，而特性工作占主导，那么就保留分层，但把它们嵌套在业务模块之内，或者转向一种按领域划分的风格。Richards 和 Ford 把这种失败模式称为“架构陷坑”（architecture sinkhole）反模式：当大多数请求都穿过那些什么也不做的层次时，这些层次就是在交房租，却没有赚到钱。

## 实现要点

- **自动地强制执行方向。** 在你的代码检查工具或构建中使用一条依赖规则（例如 ESLint 的导入限制，或者 dependency-cruiser 之类的工具），使一个导入控制器的领域模块会让构建失败。没有强制执行，分层会在几个月之内衰败。
- **让领域保持没有 I/O。** 即使在经典的分层中，也要让 SQL 和 HTTP 远离领域层。传入数据，得出决策。
- **倒置那一个造成伤害的依赖。** 如果你希望领域拥有它自己的仓储接口，就应用[依赖倒置原则](../依赖倒置原则/)：领域声明接口，由数据访问来实现它。到了这一步，你就已经朝着[洋葱架构](../洋葱架构/)迈进了。
- **留意应用层。** 一个[服务层](../服务层/)应当进行协调，而不是做出决策。当业务规则悄悄爬进服务中时，领域层就会变得贫血。
- **只在顶部边界上使用数据传输对象。** 在每一条层次边界上都进行映射，会让代码加倍。在表示形式真正发生变化的地方进行映射，通常是在展示层的边缘。
- **层次不是层级。** 一个逻辑上的层次是一条代码边界；一个层级（tier）是一条部署边界。你可以在一个进程中运行全部四个层次，也可以在一个[客户端-服务器架构](../客户端-服务器架构/)中把展示层拆分到一台单独的服务器上。把这两个决定分开对待。
- **在每一条接缝处进行测试。** 在不使用伪造实现的情况下对领域进行单元测试，用一个内存中的数据层测试应用层，并保留少量穿过所有层次的端到端测试。

## 已知应用

- OSI 参考模型和 TCP/IP 协议栈是分层的：每一个协议层都使用它下面那一层的服务。
- Dijkstra 的 THE 多道程序设计系统（1968 年）把一个操作系统组织成了一个严格的层次结构。
- 许多企业级框架引导应用程序采用控制器、服务和仓储三个层次，例如使用 `@Controller`、`@Service` 和 `@Repository` 构造型构建的 Spring 应用程序。
- Microsoft 关于 ASP.NET Core 应用程序的指南在介绍作为替代方案的整洁架构之前，先描述了传统的 N 层架构。

## 相关模式

- [关注点分离](../关注点分离/)：分层在系统尺度上所应用的原则。
- [六边形架构](../六边形架构/)：用一个被端口和适配器环绕的核心取代了垂直的堆叠，使领域不依赖于任何东西。
- [洋葱架构](../洋葱架构/)和[整洁架构](../整洁架构/)：依赖指向内部的同心层次，是对经典分层中领域依赖于数据库这一问题的直接回应。
- [服务层](../服务层/)：本模式的应用层，有详细的描述。
- [依赖倒置原则](../依赖倒置原则/)：在不放弃结构的情况下反转单个层次依赖的工具。
- [客户端-服务器架构](../客户端-服务器架构/)：常常是把顶层部署在一台与其余部分不同的机器上的物理形态。
- [模块化单体](../模块化单体/)：首先按业务能力进行划分，常常在每一个模块内部采用分层。
- [管道与过滤器](../管道与过滤器/)：另一个 POSA1 结构模式，围绕数据流、而不是抽象层次进行组织。

## 参考文献与延伸阅读

- Frank Buschmann、Regine Meunier、Hans Rohnert、Peter Sommerlad 和 Michael Stal，*Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*，Wiley，1996 年。“Layers”模式。<https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Mark Richards 和 Neal Ford，*Fundamentals of Software Architecture: An Engineering Approach*，O'Reilly Media，2020 年。关于分层架构风格的一章，包括开放层和封闭层以及陷坑反模式。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 1 章“Layering”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“PresentationDomainDataLayering”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Edsger W. Dijkstra，“The structure of the 'THE'-multiprogramming system”，*Communications of the ACM* 11(5)，1968 年。<https://doi.org/10.1145/363095.363143>
- David Garlan 和 Mary Shaw，“An Introduction to Software Architecture”，卡内基梅隆大学技术报告 CMU-CS-94-166，1994 年。把分层系统作为一种架构风格进行了讨论。<https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Microsoft，“N-tier architecture style”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/guide/architecture-styles/n-tier>
- Microsoft，“Common web application architectures”，.NET architecture guides。<https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Wikipedia，“Multitier architecture”。<https://en.wikipedia.org/wiki/Multitier_architecture>
