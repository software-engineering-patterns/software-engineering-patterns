---
title: 贫血领域模型
slug: 贫血领域模型
category: anti-patterns
kind: anti-pattern
summary: 领域对象持有数据却没有行为，而独立的服务类承载了所有的业务规则，于是你为一个领域模型付出了代价，得到的却是过程式代码。
aliases:
  - 贫血领域模型
  - 贫血模型
  - Anemic Model
tags:
  - domain-driven-design
  - object-oriented-design
  - encapsulation
  - business-logic
related:
  - 领域模型
  - 事务脚本
  - 服务层
  - 告诉而非询问
  - 信息专家
  - 纯数据类
  - 依恋情结
  - 上帝对象
---
# 贫血领域模型

## 概要

从远处看，一个贫血领域模型就像一个领域模型：有名为 `Order`、`Customer` 和 `Invoice` 的类，它们通过关联连接在一起，并被映射到一个数据库。走近一看，这些类只是一袋袋的 getter 和 setter，而每一条业务规则都存在于一些“服务”类之中，它们读取字段、进行计算，再把结果写回去。Martin Fowler 在 2003 年为它命名，并总结了问题所在：它承担了一个领域模型的所有成本，却没有带来任何好处。

## 别名

贫血模型（Anemic Model）。有些团队把同样的结构描述为“服务层模式”或“POJO 加服务”，指的是[普通的旧式 Java 对象](https://en.wikipedia.org/wiki/Plain_old_Java_object)。这些名称描述了形态，却没有作出判断。只有当你本来打算构建一个[领域模型](../领域模型/)时，贫血领域模型才是一个问题；一个有意为之的、带有简单记录的[事务脚本](../事务脚本/)是一种正当的设计。

## 症状

- **只有访问器的实体。** 每一个字段都有一个公有的 getter 和 setter，而没有任何表达业务动作的方法，例如 `submit()`、`cancel()` 或 `applyDiscount()`。
- **以实体命名的服务。** `OrderService`、`OrderManager`、`OrderHelper` 和 `OrderValidator` 合在一起包含了一个 `Order` 能做的所有事情，它们加起来常常有好几千行。
- **在各个服务之间重复的规则。** “一个已发货的订单不能被修改”这项检查出现在 `OrderService`、`RefundService` 和一个管理控制器之中，每一处的写法都略有不同。
- **很容易创建无效的状态。** 任何代码都可以在一个没有明细行、也没有支付的订单上调用 `order.setStatus("SHIPPED")`。对象中没有任何东西能阻止它。
- **到处都是[依恋情结](../依恋情结/)。** 服务方法调用 `order.getX()`、`order.getY()`、`order.getZ()`，计算一些东西，然后调用 `order.setW()`。这段逻辑是关于订单的，却存在于订单之外。
- **测试逐个字段地构造对象**，然后调用一个服务，再对字段进行断言。没有服务及其依赖，业务规则就无法被测试。
- **每一个类都是一个[纯数据类](../纯数据类/)。** 一个数据类是一种异味；一整个由数据类组成的模型就是这个反模式。

## 成因

- **框架的默认要求。** 许多持久化和序列化框架在历史上要求每一个字段都有一个无参构造函数和公有的 setter。团队把这些要求当作了一条设计规则，并把所有的逻辑都放在了别处。
- **对分层的误解。** “让业务逻辑远离持久化层”被解读为“让业务逻辑远离实体”。Fowler 和 Eric Evans 都指出，在一个行为丰富的领域之上加一层单薄的[服务层](../服务层/)，才是推荐的形态；服务层负责协调，领域负责决策。
- **过程式的习惯。** 习惯于存储过程或脚本的开发者认为数据和行为天生就是分离的，于是用对象的语法编写过程式的代码。
- **数据优先的设计。** 模型是根据数据库模式生成的，所以类反映的是表，而行为没有一个显而易见的去处。
- **对“胖”实体的恐惧。** 那些曾经吃过[上帝对象](../上帝对象/)苦头的团队，会摆向相反的极端，完全禁止在实体中放置逻辑。
- **跨越边界共享实体。** 当同样的类同时充当 API 载荷、ORM（对象关系映射）映射和领域对象时，给它们添加行为让人感觉不对，于是没有人这样做。

## 后果

- **不变式得不到保护。** [封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))是一个对象为你提供的保持数据一致的主要工具。当所有东西都有公有的 setter 时，每一个调用方都必须记住每一条规则，而最终总会有一个调用方忘记。
- **逻辑被重复并且发生偏离。** 在三个服务中实现的同一条规则，会变成三条略有不同的规则。
- **修改是分散的。** 一条关于订单的新规则，需要找到每一个触及订单的服务，这就是[霰弹式修改](../霰弹式修改/)异味。
- **服务成长为上帝对象。** 行为总得存在于某个地方。在实体上没有归宿，它就聚集在少数几个无所不知的大型服务之中。
- **你为映射付出了代价，却什么也没得到。** 正如 Fowler 所指出的，一个领域模型的主要成本是对象与关系型数据库之间笨拙的映射。只有当你使用面向对象的技术来组织复杂的逻辑时，这个成本才值得付出。一个贫血模型付出了这个代价，然后无论如何还是写了[事务脚本](../事务脚本/)。
- **业务的语言从代码中消失了。** Evans 的[通用语言](https://en.wikipedia.org/wiki/Domain-driven_design)存在于像 `order.submit()` 这样的方法名中。只有 setter 时，代码谈论的是字段，而不是业务在做什么。

## 示例

一个餐饮供应商的订购系统。`Order` 是一个带有 setter 的记录；`OrderService` 持有规则。

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  sku = "";
  quantity = 0;
  unitPriceCents = 0;
}

class Order {
  id = "";
  customerId = "";
  status: OrderStatus = "draft";
  lines: OrderLine[] = [];
  discountPercent = 0;
  totalCents = 0;
  submittedAt?: Date;
}

interface OrderRepository {
  get(id: string): Promise<Order>;
  save(order: Order): Promise<void>;
}

class OrderService {
  constructor(private readonly orders: OrderRepository) {}

  async addLine(orderId: string, sku: string, quantity: number, unitPriceCents: number): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.status !== "draft") throw new Error("Only draft orders can change");
    const existing = order.lines.find((l) => l.sku === sku);
    if (existing) {
      existing.quantity += quantity;
    } else {
      const line = new OrderLine();
      line.sku = sku;
      line.quantity = quantity;
      line.unitPriceCents = unitPriceCents;
      order.lines.push(line);
    }
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    // Forgot the draft check here; nothing stops a discount on a shipped order.
    order.discountPercent = percent;
    order.totalCents = this.computeTotal(order);
    await this.orders.save(order);
  }

  async submit(orderId: string): Promise<void> {
    const order = await this.orders.get(orderId);
    if (order.lines.length === 0) throw new Error("Empty order");
    order.status = "submitted";
    order.submittedAt = new Date();
    await this.orders.save(order);
  }

  private computeTotal(order: Order): number {
    const gross = order.lines.reduce((s, l) => s + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - order.discountPercent / 100));
  }
}

// Meanwhile, in an admin controller written by another team:
async function forceShip(orders: OrderRepository, id: string): Promise<void> {
  const order = await orders.get(id);
  order.status = "shipped"; // even if it was never submitted
  await orders.save(order);
}
```

每一条关于订单的规则都在 `Order` 之外。`applyDiscount` 忘记了 `addLine` 所拥有的草稿状态检查。`forceShip` 把一个草稿直接变成了已发货。`totalCents` 是一个被存储起来的字段，任何代码都可以把它设置为任意数字，而只有当每一个写入者都记得调用 `computeTotal` 时它才是正确的。测试“折扣不能超过 30%”意味着要构建一个假的仓储并调用一个服务，尽管这条规则根本不涉及任何 I/O（输入/输出）。这些都不是某一行代码中的缺陷；而是一种让这些缺陷变得司空见惯的设计。

## 重构后的方案

遵循[信息专家](../信息专家/)和[告诉而非询问](../告诉而非询问/)，把行为移到它所使用的数据旁边。用揭示意图、并强制执行不变式的方法替换 setter。保留应用服务，但让它变得单薄：加载，告诉领域对象要做什么，保存。

```typescript
type OrderStatus = "draft" | "submitted" | "shipped" | "canceled";

class OrderLine {
  constructor(
    readonly sku: string,
    readonly quantity: number,
    readonly unitPriceCents: number,
  ) {
    if (!Number.isInteger(quantity) || quantity <= 0) throw new RangeError("Quantity must be a positive integer");
  }
  get subtotalCents(): number { return this.quantity * this.unitPriceCents; }
  withAdded(quantity: number): OrderLine { return new OrderLine(this.sku, this.quantity + quantity, this.unitPriceCents); }
}

class Order {
  private status: OrderStatus = "draft";
  private lines = new Map<string, OrderLine>();
  private discountPercent = 0;
  private submittedAt?: Date;

  constructor(readonly id: string, readonly customerId: string) {}

  addLine(sku: string, quantity: number, unitPriceCents: number): void {
    this.assertDraft();
    const existing = this.lines.get(sku);
    this.lines.set(sku, existing ? existing.withAdded(quantity) : new OrderLine(sku, quantity, unitPriceCents));
  }

  applyDiscount(percent: number): void {
    this.assertDraft();
    if (percent < 0 || percent > 30) throw new RangeError("Discount must be between 0 and 30 percent");
    this.discountPercent = percent;
  }

  submit(now: Date): void {
    this.assertDraft();
    if (this.lines.size === 0) throw new Error("Cannot submit an empty order");
    this.status = "submitted";
    this.submittedAt = now;
  }

  ship(): void {
    if (this.status !== "submitted") throw new Error(`Cannot ship an order that is ${this.status}`);
    this.status = "shipped";
  }

  // Derived, never stored, so it cannot drift.
  get totalCents(): number {
    const gross = [...this.lines.values()].reduce((s, l) => s + l.subtotalCents, 0);
    return Math.round(gross * (1 - this.discountPercent / 100));
  }
  get currentStatus(): OrderStatus { return this.status; }

  private assertDraft(): void {
    if (this.status !== "draft") throw new Error(`Order ${this.id} is ${this.status} and cannot change`);
  }
}

// The application service only coordinates.
class OrderApplicationService {
  constructor(private readonly orders: { get(id: string): Promise<Order>; save(o: Order): Promise<void> }) {}

  async applyDiscount(orderId: string, percent: number): Promise<void> {
    const order = await this.orders.get(orderId);
    order.applyDiscount(percent);
    await this.orders.save(order);
  }
}

// Business rules are now testable with no fakes at all.
const order = new Order("ord-1001", "cust-42");
order.addLine("FLOUR-25KG", 4, 3_250);
order.applyDiscount(10);
order.submit(new Date("2026-12-01T09:00:00Z"));
console.log(order.totalCents); // 11700
try { order.applyDiscount(15); } catch (e) { console.log((e as Error).message); } // "...is submitted and cannot change"
```

状态规则存在于一个地方，所以 `forceShip` 再也不能像原来那样存在了：发货的唯一方式是 `order.ship()`，它会检查状态。总额是派生出来的，所以它不可能过时。折扣上限由每一个调用方都必须经过的那个对象来强制执行。持久化仍然发生在领域之外，通过一个[仓储](../仓储/)和一个[数据映射器](../数据映射器/)来进行，所以你保留了最初促使采用贫血设计的那种分层。

针对一个现有代码库的安全迁移路径：

1. **挑选一个重复规则最多的聚合**，通常是像 `Order` 这样的核心实体。
2. **找出对它的每一次 setter 调用**，并按照它们所实现的业务动作进行分组。
3. **使用[搬移函数](../搬移函数/)**，把每一个动作的逻辑作为一个具名方法移到实体上。让服务方法委托给它。
4. **一旦调用方都通过新的方法进行访问，就使用[移除设值函数](../移除设值函数/)**和[封装集合](../封装集合/)来关闭后门。
5. **用计算得出的 getter 替换被存储的派生字段**，例如 `totalCents`，使用[以查询取代派生变量](../以查询取代派生变量/)。
6. **对下一个聚合重复**这一过程。不要试图在一次发布中转换整个模型。

留意相反的失败。把持久化、电子邮件和 HTTP 调用放到 `Order` 内部并不能治好贫血；它会制造出一个[上帝对象](../上帝对象/)。领域对象应当拥有领域规则（验证、计算、状态转换），而不是基础设施。

## 何时使用

在以下情况下，一个由普通记录组成、逻辑放在服务之中的模型是一个合理的、有意为之的选择：

- **逻辑确实很简单。** 除了验证之外几乎没有行为的增删改查应用，用[事务脚本](../事务脚本/)或[活动记录](../活动记录/)就能很好地满足。把它称为贫血是没有抓住要点；这里没有一个需要建模的丰富领域。
- **数据要跨越一个边界。** [数据传输对象](../数据传输对象/)、API 载荷、事件以及[命令查询职责分离](../命令查询职责分离/)中的读模型本来就应当是普通的数据。在它们上面放置行为是错位的。
- **你在使用函数式风格。** 不可变的记录加上一个拥有它们的模块中的纯函数，是一种连贯的设计。检验标准在于规则是否位于一个控制着数据如何变化的内聚的地方，而不在于它们是不是一个类上的方法。
- **一个短期的原型**，你还在探索领域是什么。

## 何时不使用

- **当业务规则复杂并且经常变化时。** 那恰恰是一个[领域模型](../领域模型/)能够带来回报、而贫血代价最高的时候。
- **当同一条规则在好几个服务中被强制执行时。** 重复是这条规则属于对象的最清晰的信号。
- **当无效的状态不断出现在生产数据中时。** 公有的 setter 让调用方绕过了本应由对象来强制执行的规则。
- **当你已经在为一个通过 ORM 映射的对象模型付出代价时。** 如果你承担了映射的成本，那就收获把行为放在对象上的好处。
- **当你在实践领域驱动设计时。** 聚合的存在是为了保护不变式；一个带有公有 setter 的聚合什么也保护不了。

## 相关模式

- [领域模型](../领域模型/)：贫血模型未能成为的那个模式；把数据和行为结合在一起的对象。
- [事务脚本](../事务脚本/)：诚实的替代方案。如果过程式的逻辑适合这个问题，就有意识地使用它，并省去领域模型的映射成本。
- [服务层](../服务层/)：当它单薄并且负责协调时是正当的；当它持有业务规则时，贫血就开始了。
- [告诉而非询问](../告诉而非询问/)：贫血的代码通过向对象索要数据并代替它们作出决定而违反的原则。
- [信息专家](../信息专家/)：GRASP（通用职责分配软件模式）启发式规则，它说行为属于数据所在的地方。
- [纯数据类](../纯数据类/)：针对一个只有字段和访问器的单个类的代码异味；一个贫血模型是一整个由这样的类组成的模型。
- [依恋情结](../依恋情结/)：服务方法对一个实体的数据比对它们自己的数据更感兴趣的异味。
- [上帝对象](../上帝对象/)：从贫血实体中移出的行为往往会聚集的地方，也是重构时需要避免的相反极端。

## 参考文献与延伸阅读

- Martin Fowler，“Anemic Domain Model”，martinfowler.com，2003 年 11 月 25 日。为这个反模式命名的文章。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。定义了领域模型、事务脚本和服务层。<https://martinfowler.com/eaaCatalog/domainModel.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。在一个丰富的领域层之上加一个单薄的应用层的分层架构。
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。关于保护自身不变式的聚合的实用指导。
- Martin Fowler，“TellDontAsk”，martinfowler.com。<https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Data Class、Feature Envy、Move Function 和 Remove Setting Method。<https://refactoring.com/>
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。GRASP 模式，包括信息专家。
- Wikipedia，“Anemic domain model”。<https://en.wikipedia.org/wiki/Anemic_domain_model>
