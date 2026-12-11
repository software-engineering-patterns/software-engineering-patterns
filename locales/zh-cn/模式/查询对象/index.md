---
title: 查询对象
slug: 查询对象
category: enterprise-application
kind: pattern
summary: 把一个数据库查询表示为一个由领域术语构建的对象，它随后可以把自己翻译为 SQL 或另一种查询语言。
aliases:
  - 条件对象
  - 条件查询
  - Criteria Object
  - Criteria Query
tags:
  - object-relational-mapping
  - persistence
  - querying
  - domain-specific-language
related:
  - 仓储
  - 规约模式
  - 解释器模式
  - 元数据映射
  - 数据映射器
  - 流式接口
  - 生成器模式
  - 组合模式
---
# 查询对象

## 概要

查询对象是一个以领域模型的术语表示一个数据库查询的对象：字段、比较、组合、排序和分页。调用者通过组合条件来构建它，而查询对象只在最后一刻才把自己转换为 SQL（或者一个文档查询，或者一次 API 调用）。它让应用程序的其余部分可以向数据库提出问题，而无需编写 SQL 字符串，也无需知道数据表名和列名。

## 别名

条件对象（Criteria Object）、条件查询（Criteria Query）。Hibernate 和 Jakarta Persistence API 把它们的版本称为 Criteria API；.NET 的 LINQ（语言集成查询）表达式树是一个语言层面的亲戚。

## 意图

让代码以领域的词汇、以可组合的对象的形式来表达查询，并把到数据库查询语言的翻译保留在一个地方。

## 问题

你负责一家网上商店的后台。订单搜索屏幕有十几个可选的过滤条件：状态、最低总额、下单日期晚于、客户电子邮件包含、收货国家，以及其他几个。每一种组合都会产生一个不同的 `WHERE` 子句。

第一个版本拼接字符串：`if (filters.status) sql += " AND status = '" + filters.status + "'"`。它一直能用，直到有人搜索一位名叫 O'Brien 的客户而查询崩溃了，这也正是你意识到它一直以来都是一个 [SQL 注入](https://en.wikipedia.org/wiki/SQL_injection)漏洞的时候。第二个版本使用了占位符，但现在代码变成了一团乱麻般的索引计数器，列名（`total_cents`、`placed_at`、`ship_country`）散落在整个服务层中，而当数据库团队把 `ship_country` 重命名为 `shipping_country_code` 时，你要在整个代码库中搜索字符串字面量。

然后报表团队想要为一个 CSV 导出使用同样的过滤条件，而客服工具想要“这位客户仍未完结的订单”，这又是同样的逻辑。每一份字符串构建代码的副本都会稍稍偏离一点。你需要的是一种方式，能把“处于待处理或已支付状态、超过 100 美元、本月下单的订单”描述为一个值，把它传来传去，复用它，测试它，并让一段代码把它转换为正确的 SQL。

## 背景与制约因素

- **查询是动态组装的。** 可选的过滤条件、用户选择的排序顺序和分页，意味着 SQL 文本在运行时之前是未知的。
- **SQL 字符串是脆弱的。** 手工构建的字符串会招致注入缺陷、拼写错误以及占位符不匹配，而这些只有在查询运行时才会显现出来。
- **调用者以领域的术语思考。** 服务层知道的是“订单”和“总额”，而不是 `orders.total_cents`。
- **关于模式的知识应当在一个地方。** 散落在代码各处的列名让每一次重命名都变成一场搜寻。
- **查询应当是可复用和可测试的。** 同样的条件应当服务于一个屏幕、一次导出和一个测试，理想情况下无需数据库。
- **抽象可能会泄漏，或者带来代价。** 一门你自己的查询语言可能会隐藏实际运行的是什么 SQL，而且它永远无法覆盖 SQL 能做的一切。

## 解决方案

把一个查询建模为一棵对象树。叶子条件把一个领域字段与一个值进行比较（`total >= 10000`、`status in (pending, paid)`）。组合条件用 `and` 和 `or` 把其他条件组合起来。查询对象持有这些条件以及排序和分页，并暴露一个把整棵树渲染为带有绑定参数的查询字符串的方法。字段名是领域名；查询对象使用映射信息（常常来自[元数据映射](../元数据映射/)）把它们翻译为列。

这是把[解释器模式](../解释器模式/)应用于查询：条件树是抽象语法，而渲染为 SQL 是一种解释。因为这棵树只是数据，你可以增加其他的解释，例如为了测试或缓存而针对内存中的对象对它进行求值。

参与者有：

- **条件**：针对一个字段的叶子条件，或者一个组合其他条件的组合条件（一个[组合模式](../组合模式/)）。
- **查询对象**：持有条件、排序和分页；为构建它们提供一个[流式接口](../流式接口/)。
- **字段映射**：把领域字段名翻译为列名。
- **渲染器**：遍历条件树，并产生查询文本以及参数。它常常是查询本身的一个方法。
- **执行器**：通常是一个[仓储](../仓储/)或[数据映射器](../数据映射器/)，它运行渲染出来的查询，并把数据行转换为领域对象。

## 结构

```mermaid
classDiagram
    class Query~T~ {
        +where(criterion) Query
        +orderBy(field, direction) Query
        +page(number, size) Query
        +toSql(table, columns) SqlText
        +matches(entity: T) boolean
    }
    class Criterion~T~ {
        <<union>>
    }
    class Comparison {
        field
        op
        value
    }
    class InList {
        field
        values
    }
    class Junction {
        op: and or
        criteria
    }
    class OrderRepository {
        +search(query) Order[]
    }
    Query o-- Criterion
    Criterion <|-- Comparison
    Criterion <|-- InList
    Criterion <|-- Junction
    Junction o-- Criterion
    OrderRepository --> Query : renders and runs
```

客户端通过以领域的术语添加条件来构建一个 `Query`。一个 `Junction` 持有其他条件，所以任意嵌套的 `and` 和 `or` 条件构成了一棵树。仓储请查询针对一张数据表和一个字段到列的映射表渲染它自己，用它的参数执行得到的文本，并把数据行映射回订单。同一棵树也可以用 `matches` 直接针对对象进行求值。

## 示例

从领域类型和条件开始。辅助函数利用类型系统，使 `gte("totalCents", "lots")` 或 `eq("stauts", "paid")` 无法通过编译。

```typescript
export type OrderStatus = "pending" | "paid" | "shipped" | "cancelled";

export interface Order {
  id: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  shippingCountry: string;
  placedAt: Date;
}

type Field<T> = keyof T & string;
type Scalar = string | number | boolean | Date;

export type Criterion<T> =
  | { kind: "compare"; field: Field<T>; op: "=" | "<>" | ">" | ">=" | "<" | "<="; value: Scalar }
  | { kind: "in"; field: Field<T>; values: readonly Scalar[] }
  | { kind: "contains"; field: Field<T>; text: string }
  | { kind: "junction"; op: "AND" | "OR"; criteria: readonly Criterion<T>[] };

export const eq = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "=", value });
export const gte = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: ">=", value });
export const lt = <T, K extends Field<T>>(field: K, value: T[K] & Scalar): Criterion<T> =>
  ({ kind: "compare", field, op: "<", value });
export const isIn = <T, K extends Field<T>>(field: K, values: readonly (T[K] & Scalar)[]): Criterion<T> =>
  ({ kind: "in", field, values });
export const contains = <T, K extends Field<T>>(field: K, text: string): Criterion<T> =>
  ({ kind: "contains", field, text });
export const anyOf = <T>(...criteria: Criterion<T>[]): Criterion<T> =>
  ({ kind: "junction", op: "OR", criteria });
```

查询对象收集条件、排序和分页，并且知道两种解释：SQL 渲染和内存中的匹配。

```typescript
export type ColumnMap<T> = Record<Field<T>, string>;
export interface SqlText {
  text: string;
  params: unknown[];
}

export class Query<T> {
  private readonly criteria: Criterion<T>[] = [];
  private readonly ordering: { field: Field<T>; direction: "ASC" | "DESC" }[] = [];
  private limit?: number;
  private offset = 0;

  where(criterion: Criterion<T>): this {
    this.criteria.push(criterion);
    return this;
  }

  orderBy(field: Field<T>, direction: "ASC" | "DESC" = "ASC"): this {
    this.ordering.push({ field, direction });
    return this;
  }

  page(pageNumber: number, pageSize: number): this {
    this.limit = pageSize;
    this.offset = (Math.max(pageNumber, 1) - 1) * pageSize;
    return this;
  }

  toSql(table: string, columns: ColumnMap<T>): SqlText {
    const params: unknown[] = [];
    const bind = (value: unknown) => `$${params.push(value)}`;

    const render = (c: Criterion<T>): string => {
      switch (c.kind) {
        case "compare":
          return `${columns[c.field]} ${c.op} ${bind(c.value)}`;
        case "in":
          return c.values.length ? `${columns[c.field]} = ANY(${bind(c.values)})` : "FALSE";
        case "contains":
          return `${columns[c.field]} ILIKE ${bind(`%${c.text.replace(/[\\%_]/g, "\\$&")}%`)}`;
        case "junction":
          return c.criteria.length
            ? `(${c.criteria.map(render).join(` ${c.op} `)})`
            : c.op === "AND" ? "TRUE" : "FALSE";
      }
    };

    let text = `SELECT * FROM ${table}`;
    if (this.criteria.length) text += ` WHERE ${this.criteria.map(render).join(" AND ")}`;
    if (this.ordering.length) {
      text += ` ORDER BY ${this.ordering.map((o) => `${columns[o.field]} ${o.direction}`).join(", ")}`;
    }
    if (this.limit !== undefined) text += ` LIMIT ${bind(this.limit)} OFFSET ${bind(this.offset)}`;
    return { text, params };
  }

  // A second interpretation of the same tree, for in-memory fakes and caches.
  matches(entity: T): boolean {
    const test = (c: Criterion<T>): boolean => {
      if (c.kind === "junction") {
        return c.op === "AND" ? c.criteria.every(test) : c.criteria.some(test);
      }
      const actual = entity[c.field] as unknown;
      switch (c.kind) {
        case "in":
          return c.values.some((v) => sameValue(actual, v));
        case "contains":
          return String(actual).toLowerCase().includes(c.text.toLowerCase());
        case "compare":
          return compare(actual, c.op, c.value);
      }
    };
    return this.criteria.every(test);
  }
}

const comparable = (v: unknown) => (v instanceof Date ? v.getTime() : v) as string | number | boolean;
const sameValue = (a: unknown, b: unknown) => comparable(a) === comparable(b);

function compare(a: unknown, op: string, b: unknown): boolean {
  const [x, y] = [comparable(a), comparable(b)];
  switch (op) {
    case "=": return x === y;
    case "<>": return x !== y;
    case ">": return x > y;
    case ">=": return x >= y;
    case "<": return x < y;
    default: return x <= y;
  }
}
```

列映射是模式唯一出现的地方。一个仓储运行查询：

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

const orderColumns: ColumnMap<Order> = {
  id: "id",
  customerEmail: "customer_email",
  status: "status",
  totalCents: "total_cents",
  shippingCountry: "shipping_country_code",
  placedAt: "placed_at",
};

interface OrderRow {
  id: string;
  customer_email: string;
  status: OrderStatus;
  total_cents: number;
  shipping_country_code: string;
  placed_at: Date;
}

export class OrderRepository {
  constructor(private readonly db: Sql) {}

  async search(query: Query<Order>): Promise<Order[]> {
    const { text, params } = query.toSql("orders", orderColumns);
    const rows = await this.db.query<OrderRow>(text, params);
    return rows.map((r) => ({
      id: r.id,
      customerEmail: r.customer_email,
      status: r.status,
      totalCents: r.total_cents,
      shippingCountry: r.shipping_country_code,
      placedAt: r.placed_at,
    }));
  }
}
```

搜索屏幕把它的表单翻译为一个查询，没有一个列名，也没有一个 SQL 片段：

```typescript
interface OrderSearchForm {
  statuses?: OrderStatus[];
  minTotalCents?: number;
  emailContains?: string;
  placedAfter?: Date;
  page?: number;
}

export function orderSearch(form: OrderSearchForm): Query<Order> {
  const q = new Query<Order>();
  if (form.statuses?.length) q.where(isIn<Order, "status">("status", form.statuses));
  if (form.minTotalCents !== undefined) q.where(gte<Order, "totalCents">("totalCents", form.minTotalCents));
  if (form.emailContains) q.where(contains<Order, "customerEmail">("customerEmail", form.emailContains));
  if (form.placedAfter) q.where(gte<Order, "placedAt">("placedAt", form.placedAfter));
  return q.orderBy("placedAt", "DESC").page(form.page ?? 1, 50);
}

const query = orderSearch({ statuses: ["pending", "paid"], minTotalCents: 10_000, emailContains: "o'brien" });
console.log(query.toSql("orders", orderColumns));
// { text: "SELECT * FROM orders WHERE status = ANY($1) AND total_cents >= $2
//          AND customer_email ILIKE $3 ORDER BY placed_at DESC LIMIT $4 OFFSET $5",
//   params: [["pending", "paid"], 10000, "%o'brien%", 50, 0] }

const results = await new OrderRepository(db).search(query);

// The same query object filters an in-memory list in a unit test:
const fixture: Order[] = [
  { id: "o1", customerEmail: "kate.obrien@example.com", status: "paid", totalCents: 12_500, shippingCountry: "IE", placedAt: new Date() },
];
console.log(new Query<Order>().where(anyOf<Order>(eq<Order, "status">("status", "paid"), lt<Order, "totalCents">("totalCents", 500))).matches(fixture[0]!));
```

电子邮件中的撇号是无害的，因为每一个值都是一个绑定参数，而国家列的重命名只触及了 `orderColumns` 中的一行。显式的类型参数之所以存在，仅仅是因为辅助函数对实体是泛型的；在一个真实的代码库中，你会一次性地绑定它们，例如用一个小小的 `orderCriteria` 对象，它的函数是针对 `Order` 进行类型化的。

## 何时使用

- 查询是根据可选的过滤条件、排序选择和分页动态构建的，而字符串拼接正在变得不安全或难以阅读。
- 你希望调用者以领域的术语进行查询，并把列名和 SQL 方言的细节保留在一个层中。
- 同样的条件必须在好几个地方运行：一个屏幕、一次导出、一个后台作业以及测试。
- 你希望在测试中有一个内存中的伪造仓储，它能遵循与真实数据库相同的查询。
- 你在构建一个[仓储](../仓储/)，并希望有一个通用的 `matching(query)` 方法，而不是一长串专用的查找方法。
- 你面向不止一个后端（比如 SQL 加上一个搜索索引），并希望有一种查询表示和好几个渲染器。

## 何时不使用

- 你的查询数量很少并且是固定的。一个带有手写的、参数化的 SQL 语句的具名仓储方法，更清晰，也更容易调优。
- 你已经在使用一个带有良好条件 API 的 ORM 或查询构建器、LINQ，或者一个诸如 Kysely 之类的类型安全的构建器。使用它，而不是编写你自己的。
- 查询需要超出简单条件的 SQL 特性：窗口函数、递归公用表表达式、横向连接、特定于厂商的提示。一门自制的查询语言会落后，而原始 SQL 才是诚实的选择。
- 需求是一条主要在内存中求值的业务规则（“如果……，一个订单就是逾期的”）。那是[规约模式](../规约模式/)；一个查询对象可以渲染它，但规则才是重点。
- 报表和分析，在那里分析师需要完整的 SQL。给他们视图和一个只读连接，而不是你的领域查询 API。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 以领域的术语表达查询，独立于列名 | 又一个需要学习的抽象；开发者必须知道它产生了什么 SQL |
| 在构造上就使用绑定参数，消除了字符串构建造成的注入缺陷 | 永远无法覆盖 SQL 的全部；复杂的查询需要一个逃生舱口 |
| 条件可以组合，所以过滤条件可以在屏幕和作业之间复用 | 生成的 SQL 可能比手写的 SQL 更难调优 |
| 当模式或方言变化时，只有一个地方需要修改 | 编写一个功能完备的查询对象是一项大工程；通常你不应该这样做 |
| 查询是值：易于记录日志、缓存、测试和传递 | 内存中的解释与 SQL 的解释可能不一致（排序规则、null 处理、大小写） |
| 好几个渲染器可以面向不同的后端 | 字段名和值的类型安全需要谨慎的泛型类型设计 |

核心矛盾在于抽象与对数据库全部能力的访问之间。一个查询对象给了你安全性、复用性和一套领域词汇，而它对数据库的隐藏恰好到了让你可能会忘记它在做什么的程度。最佳的适用范围是一大类日常的过滤列表和搜索，在那里条件很简单，而组合很重要。当一个查询需要真正的 SQL 技艺时，就走出查询对象，编写 SQL，并在仓储中给它一个名字。Fowler 指出，构建一个完整的查询对象是很复杂的，大多数团队是从一个映射工具那里获得它，而不是自己编写。在每一门主要语言都有成熟的查询构建器和 ORM 的今天，这条建议更是如此。

## 实现要点

- **为了复用而偏爱不可变性。** 示例为了简洁而进行了修改。如果查询是共享的（一个被好几个屏幕扩展的基础查询），就让每一个构建方法返回一个新的实例，使一个调用者无法修改另一个调用者的查询。
- **让渲染器感知方言。** 占位符语法（`$1` 与 `?`）、`ILIKE`、`= ANY(...)` 以及分页语法在不同的数据库之间有所不同。把方言的选择放在渲染器中，而不是条件中。
- **在 `LIKE` 模式中对通配符进行转义。** 绑定参数防止了注入，但一个输入了 `%` 的用户仍然会改变一个模式的含义。
- **留意两种解释。** 如果你为了测试而在内存中对查询进行求值，结果必须在大小写敏感性、null 比较和时区上与数据库相一致。保留一个针对真实数据库运行同样查询的集成测试。
- **为可排序和可过滤的字段设置白名单。** 只有当从请求参数中获取的字段名经过了与列映射表的核对时，这样做才是安全的；有类型的 `keyof` 字段在编译时做到了这一点，但在 HTTP 边界上则没有。
- **考虑按例查询。** 对于简单的相等搜索，一个部分填充的领域对象（“具有这个状态和这个国家的订单”）可以充当查询，而查询对象从它的非空字段构建条件。
- **记录渲染出来的 SQL。** 在看不到其输出的情况下调试一个查询对象，就只能靠猜测。

## 已知应用

- Hibernate 的 Criteria API 和 Jakarta Persistence Criteria API 把查询构建为被翻译为 SQL 的对象图。
- .NET 中的 LINQ 把针对 `IQueryable` 的查询表示为表达式树，Entity Framework Core 把它们翻译为 SQL。
- SQLAlchemy 的 SQL 表达式语言和 ORM 查询 API 从列表达式组合出 `select()` 对象，并按方言渲染它们。
- Kysely 和 Knex.js 是 TypeScript 和 JavaScript 的查询构建器，它们把查询表示为对象，并把它们编译为带有绑定参数的 SQL。
- Spring Data JPA 在 Jakarta Persistence Criteria API 之上支持按例查询和规约。

## 相关模式

- [仓储](../仓储/)：通常接受查询对象（`matching(query)`）并执行它们；仓储是集合，查询对象是问题。
- [规约模式](../规约模式/)：一个带有 `isSatisfiedBy` 的领域规则对象；一个查询对象可以把规约渲染为 SQL，但一个规约首先是一个业务谓词。
- [解释器模式](../解释器模式/)：一个查询对象是一门小型查询语言的解释器，而 SQL 渲染是其中的一种解释。
- [元数据映射](../元数据映射/)：提供字段到列的翻译，让查询可以使用领域名。
- [数据映射器](../数据映射器/)：运行渲染出来的查询，并把数据行转换为对象。
- [组合模式](../组合模式/)：嵌套的 `and` 和 `or` 条件构成了一棵组合树。
- [流式接口](../流式接口/)：一步一步构建查询的常见风格。
- [生成器模式](../生成器模式/)：在构造风格上相关；一个生成器组装出一个产品，而一个查询对象本身就是产品，并且可以解释它自己。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，包括它与解释器模式和按例查询的关系。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Query Object”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/queryObject.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。参见解释器模式和组合模式。
- Eric Evans 和 Martin Fowler，“Specifications”。把规约对象与查询生成联系起来的那篇论文。<https://martinfowler.com/apsupp/spec.pdf>
- Oracle，“Using the Criteria API to Create Queries”，The Java EE 7 Tutorial。<https://docs.oracle.com/javaee/7/tutorial/persistence-criteria.htm>
- Microsoft，“Language Integrated Query (LINQ)”，C# 文档。<https://learn.microsoft.com/en-us/dotnet/csharp/linq/>
- Microsoft，“Querying Data”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/querying/>
- Kysely 文档。<https://kysely.dev/>
- Wikipedia，“Query by Example”。<https://en.wikipedia.org/wiki/Query_by_Example>
