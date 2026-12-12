---
title: 规约模式
slug: 规约模式
category: object-oriented-design
kind: pattern
summary: 把一条回答“这个对象是否符合条件？”的业务规则包装在它自己的对象中，使这条规则可以被命名，可以用与、或、非进行组合，并在检查、查询和构建中复用。
aliases:
  - 规格模式
  - 规约对象
  - 条件
  - Specification object
  - Criteria
tags:
  - domain-driven-design
  - business-rules
  - predicates
  - composition
related:
  - 组合模式
  - 解释器模式
  - 查询对象
  - 仓储
  - 策略模式
  - 值对象
  - 规则引擎
  - 访问者模式
---
# 规约模式

## 概要

规约是一个只需回答一个问题的小对象：这个候选者满足规则吗？它把一条业务规则，比如“符合当日发货条件的订单”，变成一个具名的、可测试的东西，而不是一个在服务、查询和页面之间被复制来复制去的布尔表达式。规约可以用 `and`、`or` 和 `not` 组合起来，所以复杂的规则由简单的规则构建而成，而同一条规则可以在内存中校验一个对象、从存储中选出相符的对象，或者描述一个新对象必须是什么样子。

## 别名

规约对象（Specification object）。许多库和查询 API 把同样的思想称为条件（Criteria）（例如 Hibernate 的 Criteria API 和 Doctrine 的 `Criteria` 类），尽管它们通常更接近[查询对象](../查询对象/)，因为它们描述的是数据库查询，而不是领域规则。

## 意图

把“如何匹配一个候选者”的陈述，与候选者本身以及使用匹配结果的代码分离开来。用领域中的名字为每一条业务规则命名，让它成为一个可以被传递和组合的一等值，并在它所适用的每一个地方使用同一个规则定义。

## 问题

设想一家网络零售商的仓储管理系统。业务方承诺，对于已付款、在下午 2 点截止时间之前下单、寄往美国或加拿大，并且不含危险品（危险品需要特殊处理，并由另一辆卡车运出）的订单，当日发货。

这条规则至少出现在四个地方。结账页面显示一个“今日发货”的标记。一个定时作业在下午 2:05 从数据库中拉取所有符合条件的订单，并把它们交给拣货团队。打包台在打印标签之前会再检查一遍订单，因为一个订单在拣货之后仍可能被取消或修改。而客服仪表盘也以同样的方式筛选订单，使客服人员能够回答“为什么我的订单今天没有发货？”

在第一个版本中，每一个地方都有自己的一份副本：

```typescript
// checkout badge
const shipsToday = order.status === "paid" && order.placedAt < cutoff && ["US", "CA"].includes(order.shippingCountry) && !order.hasHazardousItems;

// nightly job
const rows = await db.query("SELECT * FROM orders WHERE status = 'paid' AND placed_at < ? AND shipping_country IN ('US','CA')", [cutoff]);
```

找到缺陷了吗：SQL 版本漏掉了危险品条件。直到一整托盘的锂电池出现在错误的卡车上，才有人注意到。然后，市场部门增加了一条规则，金卡客户在下午 4 点之前下单也可以当日发货，而这个改动必须在三个团队编写的四个文件中进行，其中 SQL 副本还使用了与其余部分不同的语言。这条规则存在于业务之中，每个人都用名字谈论它，然而代码中却没有一个单一的地方说明它到底是什么。

## 背景与制约因素

- **规则在领域中有名字。** 人们会说“符合当日发货条件”、“逾期发票”或者“高风险付款”。只有匿名布尔表达式的代码丢失了这些词汇，[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)把它们称为通用语言。
- **规则以不同的角色被复用。** 同一条规则会校验一个对象，从存储中选出许多对象，有时还会指导一个新对象的创建。
- **规则的变化独立于它们所评判的实体。** 每当有人想出一种新的订单分类方式时，`Order` 类都不应当多长出一个新方法。
- **规则由更小的规则构建而成。** “符合当日发货条件”是四个更简单的条件的合取，每一个条件本身也都有用。
- **存储需要与内存不同的形式。** 数据库无法运行你的 TypeScript 谓词；把每一行都加载到内存中再过滤，是无法扩展的。
- **间接层会损害可读性。** 一个针对两个字段的一次性 `if`，比一个类层次结构更清晰，而许多条件从来不会被复用。

## 解决方案

为每一条规则创建一个对象，它只有一个谓词方法，按照惯例叫作 `isSatisfiedBy(candidate)`，返回 `true` 或 `false`。这个方法是逻辑学家意义上的[谓词](https://en.wikipedia.org/wiki/Predicate_(mathematical_logic))：一个关于候选者的、非真即假的陈述。用领域中的名字为每一个规约命名。增加组合子（`and`、`or`、`not`），它们按照[布尔代数](https://en.wikipedia.org/wiki/Boolean_algebra)的定律，用更简单的规约构建出复合规约。

最先描述这个模式的 Eric Evans 和 Martin Fowler 指出了三种用途：

1. **校验**：检查单个对象是否满足一条规则（“这个订单仍然符合条件吗？”）。
2. **选择**：找出一个集合或存储中满足一条规则的所有对象（“把所有符合条件的订单都给我”）。
3. **按需构建**：描述一个新对象必须满足的条件，并让一个生成器或规划器创建出一个符合条件的对象（“组装一批满足这些约束的货物”）。

参与者包括：

- **规约（Specification）**：带有 `isSatisfiedBy` 和组合子方法的接口。
- **叶子规约（Leaf specifications）**：具体的规则，例如 `IsPaid` 或 `ShipsTo`，每一个都持有自己的参数（截止时间、允许的国家）。
- **复合规约（Composite specifications）**：`And`、`Or` 和 `Not`，它们持有其他规约，并组合它们的答案。这就是应用于规则的[组合模式](../组合模式/)。
- **候选者（Candidate）**：被评判的领域对象，它对规约一无所知。
- **客户端（Clients）**：接收一个规约并向它提问的服务、[仓储](../仓储/)实现和校验器。

规约天然就是一个[值对象](../值对象/)：不可变，由它的参数定义，可以安全地共享。

## 结构

```mermaid
classDiagram
    class Specification~T~ {
        <<abstract>>
        +isSatisfiedBy(candidate) boolean
        +toSql() SqlFragment
        +and(other) Specification~T~
        +or(other) Specification~T~
        +not() Specification~T~
    }
    class IsPaid
    class PlacedBefore {
        -cutoff: Date
    }
    class ShipsTo {
        -countries: string[]
    }
    class AndSpecification {
        -left: Specification~T~
        -right: Specification~T~
    }
    class OrSpecification
    class NotSpecification {
        -inner: Specification~T~
    }
    Specification <|-- IsPaid
    Specification <|-- PlacedBefore
    Specification <|-- ShipsTo
    Specification <|-- AndSpecification
    Specification <|-- OrSpecification
    Specification <|-- NotSpecification
    AndSpecification o--> Specification : left, right
    OrSpecification o--> Specification : left, right
    NotSpecification o--> Specification : inner
    OrderRepository ..> Specification : findMatching(spec)
```

叶子规约持有参数并评估一个条件。复合规约持有其他规约并组合它们的结果，所以像“已付款、并且在截止时间之前下单、并且不含危险品”这样的规则就变成了一棵小树。每一个节点都能回答两个问题：“这个内存中的对象满足你吗？”以及“什么样的 SQL 条件能表达你？”仓储接受任何规约，并把它变成一个查询，所以这条规则恰好只住在一个地方。

## 示例

基类提供了组合子。每一个规约都实现一个内存中的检查，以及一个到参数化 SQL 条件的翻译，所以同一个对象既可用于校验，也可用于选择。

```typescript
export interface SqlFragment {
  text: string;
  params: readonly unknown[];
}

export abstract class Specification<T> {
  abstract isSatisfiedBy(candidate: T): boolean;
  abstract toSql(): SqlFragment;

  and(other: Specification<T>): Specification<T> {
    return new AndSpecification(this, other);
  }
  or(other: Specification<T>): Specification<T> {
    return new OrSpecification(this, other);
  }
  not(): Specification<T> {
    return new NotSpecification(this);
  }
}

class AndSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) && this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} AND ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class OrSpecification<T> extends Specification<T> {
  constructor(private readonly left: Specification<T>, private readonly right: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return this.left.isSatisfiedBy(candidate) || this.right.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const l = this.left.toSql();
    const r = this.right.toSql();
    return { text: `(${l.text} OR ${r.text})`, params: [...l.params, ...r.params] };
  }
}

class NotSpecification<T> extends Specification<T> {
  constructor(private readonly inner: Specification<T>) {
    super();
  }
  isSatisfiedBy(candidate: T): boolean {
    return !this.inner.isSatisfiedBy(candidate);
  }
  toSql(): SqlFragment {
    const i = this.inner.toSql();
    return { text: `(NOT ${i.text})`, params: i.params };
  }
}
```

特定于领域的规则都很小、具名，并且带有参数。每一个都知道自己对应的列，所以 SQL 的细节不会出现在使用它们的服务中。

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "canceled";
export type CustomerTier = "standard" | "gold";

export interface Order {
  id: string;
  status: OrderStatus;
  placedAt: Date;
  shippingCountry: string;
  hasHazardousItems: boolean;
  customerTier: CustomerTier;
}

export class IsPaid extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.status === "paid";
  }
  toSql(): SqlFragment {
    return { text: "status = ?", params: ["paid"] };
  }
}

export class PlacedBefore extends Specification<Order> {
  constructor(private readonly cutoff: Date) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.placedAt.getTime() < this.cutoff.getTime();
  }
  toSql(): SqlFragment {
    return { text: "placed_at < ?", params: [this.cutoff] };
  }
}

export class ShipsTo extends Specification<Order> {
  private readonly countries: ReadonlySet<string>;
  constructor(countries: readonly string[]) {
    super();
    if (countries.length === 0) throw new Error("ShipsTo needs at least one country");
    this.countries = new Set(countries);
  }
  isSatisfiedBy(order: Order): boolean {
    return this.countries.has(order.shippingCountry);
  }
  toSql(): SqlFragment {
    const list = [...this.countries];
    return { text: `shipping_country IN (${list.map(() => "?").join(", ")})`, params: list };
  }
}

export class ContainsHazardousItems extends Specification<Order> {
  isSatisfiedBy(order: Order): boolean {
    return order.hasHazardousItems;
  }
  toSql(): SqlFragment {
    return { text: "has_hazardous_items = TRUE", params: [] };
  }
}

export class IsTier extends Specification<Order> {
  constructor(private readonly tier: CustomerTier) {
    super();
  }
  isSatisfiedBy(order: Order): boolean {
    return order.customerTier === this.tier;
  }
  toSql(): SqlFragment {
    return { text: "customer_tier = ?", params: [this.tier] };
  }
}
```

现在，这条业务规则读起来几乎就像运营团队会使用的那句话。一个工厂函数为给定的某一天构建它，这让时钟不会出现在规约本身之中：

```typescript
export function sameDayDispatch(day: { standardCutoff: Date; goldCutoff: Date }): Specification<Order> {
  const beforeCutoff = new PlacedBefore(day.standardCutoff).or(
    new IsTier("gold").and(new PlacedBefore(day.goldCutoff)),
  );
  return new IsPaid()
    .and(beforeCutoff)
    .and(new ShipsTo(["US", "CA"]))
    .and(new ContainsHazardousItems().not());
}
```

仓储接受任何订单规约，并把它变成一个查询。它再也不需要像 `findPaidUnshippedNonHazardousOrdersBefore` 这样的新方法：

```typescript
interface Database {
  query<R>(sql: string, params: readonly unknown[]): Promise<R[]>;
}

interface OrderRow {
  id: string;
  status: OrderStatus;
  placed_at: Date;
  shipping_country: string;
  has_hazardous_items: boolean;
  customer_tier: CustomerTier;
}

export class OrderRepository {
  constructor(private readonly db: Database) {}

  async findMatching(spec: Specification<Order>, limit = 500): Promise<Order[]> {
    const where = spec.toSql();
    const rows = await this.db.query<OrderRow>(
      `SELECT id, status, placed_at, shipping_country, has_hazardous_items, customer_tier
       FROM orders WHERE ${where.text} ORDER BY placed_at LIMIT ?`,
      [...where.params, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      placedAt: r.placed_at,
      shippingCountry: r.shipping_country,
      hasHazardousItems: r.has_hazardous_items,
      customerTier: r.customer_tier,
    }));
  }
}
```

下面是同一个规约，在发货作业中用于选择，在打包台用于校验：

```typescript
declare const db: Database;
declare function printLabel(order: Order): Promise<void>;
declare function moveToNextDayQueue(order: Order): Promise<void>;

const today = {
  standardCutoff: new Date("2026-12-11T14:00:00-05:00"),
  goldCutoff: new Date("2026-12-11T16:00:00-05:00"),
};
const eligible = sameDayDispatch(today);
const orders = new OrderRepository(db);

// Selection: the 2:05 p.m. job pulls every qualifying order in one query.
const batch = await orders.findMatching(eligible);

// Validation: the packing station rechecks each order, which may have changed since it was picked.
for (const order of batch) {
  if (eligible.isSatisfiedBy(order)) await printLabel(order);
  else await moveToNextDayQueue(order);
}
```

问题一节中的那个缺陷不会再次出现：危险品条件只存在一次，SQL 和内存中的检查都来自同一棵树。测试也很直接。每一个叶子都有几个表驱动的测试，而 `sameDayDispatch` 的测试读起来就像业务规则一样（“一个金卡客户在下午 3 点下单、寄往加拿大的订单符合条件”），完全不涉及数据库。

## 何时使用

- 一条对对象进行分类的业务规则在领域中有一个名字，并且出现在不止一个地方，例如一个界面标记、一个批处理作业和一个校验器。
- 你既需要用同一条规则检查一个对象，也需要用它从存储中选出许多对象，并希望由一个定义驱动这两者。
- 规则由本身也有用的更小的条件组装而成，并且由用户或配置来组合它们（保存的搜索、资格规则、促销定向）。
- 一个[仓储](../仓储/)正在为每一种条件组合长出一个 `findBy...` 方法。
- 你希望把资格或校验规则当作普通的单元来测试，而无需启动存储或服务。
- 你需要描述构建一个新对象时的约束，例如一批生成的货物、一份排班表或一次集装箱分配必须满足的要求。

## 何时不使用

- 这个条件只出现一次，只涉及两个字段。一个内联的 `if` 或者实体上一个名字起得好的方法，就能表达同样的意思，而无需额外的类型。
- 规则天然属于实体，并且只依赖于它自己的状态，例如 `order.isCanceled()`。[领域模型](../领域模型/)对象上的一个方法更简单，并让行为与数据待在一起。
- 你主要需要的是灵活的临时数据库查询（排序、连接、投影、分页）。[查询对象](../查询对象/)或者你的查询构建器更合适；规约描述的是一条领域规则，而不是一个完整的查询。
- 规则必须由非程序员在运行时编辑，或者数量达到数百条，还需要优先级和冲突解决。那就指向了[规则引擎](../规则引擎/)。
- 算法返回的是比“是”或“否”更丰富的东西（一个价格、一条路线、一个分数）。那是[策略模式](../策略模式/)，而不是规约。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 业务规则获得了名字和一个唯一的归宿，与领域的语言相吻合 | 原本只是一个布尔表达式的东西，现在有了更多的类 |
| 规则可以用 `and`、`or`、`not` 组合成新的规则，而无需新的代码路径 | 除非两者都经过测试，否则内存中的形式与存储的翻译可能会逐渐偏离 |
| 一个定义同时服务于校验、选择和构建 | 并不是每一个谓词都能翻译成 SQL；有些会迫使你在内存中过滤 |
| 仓储缩减为一个 `findMatching` 方法，而不是每种组合一个方法 | 深层的复合树比一个扁平的条件更难调试 |
| 叶子规则的单元测试轻而易举，也很容易复用 | 把规约传入持久化层，会让它与领域规则类型耦合 |

核心矛盾在于表达力与直接性之间。一个扁平的布尔表达式读一次很容易，却很难在整个代码库中保持一致；一棵规约树在结构上就是一致的，只是在调试器中稍微难读一些。当一条规则有名字、被复用并且在变化时，这个模式就物有所值。让叶子规约保持微小和显而易见，通过像 `sameDayDispatch` 这样的工厂函数为复合规约命名，并确保每一个声称可以翻译到存储的规约，都有一个测试来证明两种形式是一致的。

## 实现要点

- **让规约保持纯粹。** `isSatisfiedBy` 应当只读取候选者和它自己的参数，别的什么都不读。通过构造函数或工厂传入时钟、截止时间或租户，这样结果是可以重复的，测试也不需要模拟。
- **让各种翻译相互对照进行测试。** 对于每一个规约，让一组夹具对象分别通过 `isSatisfiedBy`，以及在一个真实的测试数据库上通过 SQL，并断言两者返回同一个集合。这能捕获诸如时区或 `NULL` 处理差异之类的偏离。
- **决定如何处理无法翻译的规则。** 有些规则，例如“这个地址通过了承运商的校验 API”，无法变成 SQL。要么把规约拆分成一个存储部分和一个内存部分，要么让 `toSql` 抛出异常，使调用者不会悄无声息地得到错误的结果。
- **考虑用访问者代替在每个类上实现 `toSql`。** 把 SQL 放在每一个规约之内，会让领域规则与某一种存储技术耦合。把这棵树暴露给一个[访问者模式](../访问者模式/)对象，或者一个遍历它的翻译器，可以让你增加新的翻译（SQL、搜索索引过滤器、REST 查询字符串），而无需编辑每一条规则。Entity Framework 的用户常常让规约暴露 LINQ 表达式树，从而免费获得这一点。
- **在用户问“为什么不行？”时解释失败的原因。** 有一种变体返回一个未被满足的叶子名称列表，而不是一个光秃秃的布尔值。把它加到 `And` 上的成本很低，而对于客服仪表盘和校验消息来说却非常宝贵。
- **用函数实现轻量级的形式。** 在 TypeScript 中，`type Spec<T> = (candidate: T) => boolean` 加上几个小小的 `and`/`or`/`not` 辅助函数，就能以几乎为零的繁文缛节给你可组合的内存规则。当你需要翻译、用于日志的名字，或者可以检查的参数时，再转向对象。
- **包含关系是一个高级选项。** Evans 和 Fowler 描述了询问一个规约是否比另一个更一般（“每一个满足 A 的订单是否也满足 B？”）。它对于缓存和比较需求很有用，而真实的实现会把它限制在简单的叶子类型上，因为一般情况很难处理。
- **留意这棵树的形态。** 一棵规约树就是一个针对布尔语言的微型[解释器模式](../解释器模式/)。如果用户可以构建任意的树，就要限制深度，并在把它们翻译成查询之前，校验你所接受的叶子类型。

## 已知应用

- Spring Data JPA 提供了一个带有 `and`、`or`、`not` 和 `where` 组合子的 `Specification<T>` 接口，仓储通过 `JpaSpecificationExecutor` 接受它。
- Ardalis.Specification 是一个被广泛使用的 .NET 库，它在 Entity Framework Core 之上实现了这个模式；微软的 eShopOnWeb 参考应用使用了它。
- 微软的 .NET 微服务架构指南描述了如何用 Entity Framework Core 仓储实现规约模式。
- Evans 的 *Domain-Driven Design* 围绕航运和货物路线规划构建了它的主要示例，在那里，规约描述了生成的行程必须满足的路线要求。

## 相关模式

- [组合模式](../组合模式/)：`And`、`Or` 和 `Not` 背后的结构；一棵规约树就是由谓词组成的组合。
- [解释器模式](../解释器模式/)：一棵规约树是一个针对领域对象之上布尔表达式的小型解释器。
- [查询对象](../查询对象/)：把一个数据库查询表示为一个对象；规约表示的是一条可能被翻译成查询的领域规则。
- [仓储](../仓储/)：最常见的使用者，它接受一个规约，而不是一张不断增长的查找方法清单。
- [策略模式](../策略模式/)：同样是一个持有行为的对象，但它在计算结果的算法之间进行选择；规约只回答“是”或“否”。
- [值对象](../值对象/)：规约应当是由其参数定义的不可变值。
- [访问者模式](../访问者模式/)：一种把规约树翻译成 SQL 或其他查询语言的干净方式，而无需把存储代码放进每一条规则中。
- [规则引擎](../规则引擎/)：当规则数量众多、由外部编辑或者需要冲突解决时，更重量级的替代方案。

## 参考文献与延伸阅读

- Eric Evans 和 Martin Fowler，“Specifications”，1997 年。最先描述这个模式的论文，包括校验、选择、按需构建以及包含关系。<https://martinfowler.com/apsupp/spec.pdf>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。在“Making Implicit Concepts Explicit”一章中介绍了规约，并在关于柔性设计的讨论中发展了可组合的规约。<https://www.domainlanguage.com/ddd/>
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。参见“Query Object”和“Repository”。<https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。参见“Composite”和“Interpreter”。
- Microsoft，“Implement the infrastructure persistence layer with Entity Framework Core”，*.NET Microservices: Architecture for Containerized .NET Applications*。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/infrastructure-persistence-layer-implementation-entity-framework-core>
- Spring Data JPA 参考文档，“Specifications”。<https://docs.spring.io/spring-data/jpa/reference/jpa/specifications.html>
- Steve Smith 及贡献者，Ardalis.Specification。<https://github.com/ardalis/Specification>
- Wikipedia，“Specification pattern”。<https://en.wikipedia.org/wiki/Specification_pattern>
