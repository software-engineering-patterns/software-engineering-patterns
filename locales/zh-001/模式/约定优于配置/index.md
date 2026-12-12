---
title: 约定优于配置
slug: 约定优于配置
category: principles
kind: principle
summary: 为每一个反复出现的决策提供一个工具会自动遵循的合理默认值，让你只在你的系统与常规不同的地方编写配置。
aliases:
  - 约定式编程
  - Coding by Convention
  - CoC
tags:
  - frameworks
  - defaults
  - developer-experience
  - productivity
related:
  - 最小惊讶原则
  - 外部化配置
  - 元数据映射
  - 活动记录
  - 黄金路径
  - 硬编码
  - 保持简单
  - 十二要素应用
---
# 约定优于配置

## 概要

约定优于配置（CoC，Convention over Configuration）说的是，一个框架或工具应当替你决定那些例行的问题，使用大多数项目无论如何都会选择的名字、位置和默认值。你遵循约定，就能免费获得行为；你只需为系统中真正与众不同的部分编写配置。回报是更少的样板代码、更快的上手速度，以及看起来彼此相似的代码库。代价是隐藏的行为，新人必须去学习它，而它也可能让任何不了解这些规则的人感到意外。

## 表述

> 对常见情形只做一次决定，把它编码为工具自动应用的默认值，并只对偏离之处要求显式的配置。

这条原则有两半，两者都很重要。第一半是默认值存在，并且无需任何仪式就会被应用：一个名为 `Order` 的类会映射到一张名为 `orders` 的表，无需任何人说明。第二半是当你的情况不同寻常时，默认值可以在局部、在一个地方被覆盖：一张名为 `tbl_ord` 的遗留表只需要一行配置，而不是重写映射层。

## 起源

这个说法与 David Heinemeier Hansson 以及 2004 年发布的 [Ruby on Rails](https://en.wikipedia.org/wiki/Ruby_on_Rails) 联系得最为紧密。Rails 把它作为一个卖点：模型映射到复数形式的表，控制器映射到 URL 路径，视图住在以其控制器命名的目录中，而测试文件则位于一个可预测的结构旁边。Hansson 后来把它写成了“The Rails Doctrine”（2016 年）的支柱之一，他在其中把目标描述为，穿过开发者在构建网页应用时所面对的“不断生长的、反复出现的决策的丛林”，这些决策“只需要做一次”。

这个思想比它的名字更古老。Unix 工具依赖于约定俗成的文件位置，Make 有把 `.c` 文件编译为 `.o` 文件的内置规则，而 JavaBeans 使用命名约定（`getX`、`setX`），使工具无需显式的描述符就能发现属性。与 Rails 同一时期发布的 Apache Maven 用它的标准目录布局把这个思想应用于构建：把源代码放在 `src/main/java` 中，把测试放在 `src/test/java` 中，构建就根本不需要任何路径。更宽泛的概念常被称为[约定式编程](https://en.wikipedia.org/wiki/Convention_over_configuration)（coding by convention）。

Rails 赢得声誉，部分原因在于它与 2000 年代初期的 Java 企业级框架形成了对比，在那些框架中，Enterprise JavaBeans 的部署描述符以及早期的 Spring 和 Hibernate 配置需要庞大的 XML 文件，逐个实体地重述那些任何读者都能猜到的事实。那些框架的后续版本大量采用了约定和注解，这说明了这一论点有多么有说服力。

## 解释

大多数软件决策都没有什么意思。主键列叫 `id` 还是 `order_id`，测试住在 `test/` 还是 `spec/`，`/orders` 路由是否由一个名为 `orders.ts` 的文件提供服务：每一个选择都说得过去，没有一个是重要的，而每一个选择在人们必须做出它、写下它并保持它同步时都要花费时间。把它乘以数百个实体和几十位开发者，配置就会成为你所维护的代码中相当大的一部分。

约定优于配置从三个方面削减这项成本。

- **它消除了决策。** 一个接受约定的团队永远不必为这些琐事争论。Hansson 对此的格言非常直白：你并不是一片美丽而独特的雪花。
- **它消除了文本。** “这个实体住在那张表中”这一知识只在约定中存在一次，而不是每个实体存在一次。这是应用于连接的一种[不要重复自己](../不要重复自己/)。
- **它创建了一张共享的地图。** 当每一个项目都遵循同样的布局时，一位了解一个项目的开发者可以在下一个项目中找到方向。约定还让进一步的自动化成为可能：因为 `Person` 映射到 `people`，一个被声明为“has many people”的关联无需被告知就能找到 `Person` 类。

这条原则说的并不是“没有配置”。它说的是配置应当是例外，使每一行配置都承载信息。当一位读者看到 `table: "tbl_cust"` 时，这一行是有意义的：这个实体不同寻常。在一个每一个实体都重述自己表名的系统中，那一个不同寻常的名字会被埋没在上百个显而易见的名字之中。

把这条原则与两个相邻的概念区分开来是值得的。[外部化配置](../外部化配置/)关乎特定于部署的值住在*哪里*（在构建产物之外，在环境中）；它对你应当需要多少个值只字未提。[元数据映射](../元数据映射/)是显式的替代方案：你把对象与存储之间的映射描述为数据。许多框架把两者结合起来，从约定中推导出元数据，并允许你显式地覆盖其中的部分。

## 示例

下面是一个订单管理系统的小型持久化辅助模块。它从实体名和字段名推导出表名和列名，并且只为打破这一模式的实体接受覆盖。

```typescript
export interface EntityOverrides {
  table?: string;
  primaryKey?: string;
  columns?: Readonly<Record<string, string>>;
}

export interface ResolvedMapping {
  entity: string;
  table: string;
  primaryKey: string;
  column(field: string): string;
}

// Conventions: PascalCase entity -> plural snake_case table, camelCase field -> snake_case column, key "id".
export const toSnakeCase = (name: string): string =>
  name
    .replace(/([a-z0-9])([A-Z])/g, "$1_$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1_$2")
    .toLowerCase();

export const pluralize = (word: string): string => {
  if (/(s|x|z|ch|sh)$/.test(word)) return `${word}es`;
  if (/[^aeiou]y$/.test(word)) return `${word.slice(0, -1)}ies`;
  return `${word}s`;
};

export function resolveMapping(entity: string, overrides: EntityOverrides = {}): ResolvedMapping {
  const columns = overrides.columns ?? {};
  const primaryKey = overrides.primaryKey ?? "id";
  return {
    entity,
    table: overrides.table ?? pluralize(toSnakeCase(entity)),
    primaryKey,
    // The "id" field follows the primary key, so overriding the key needs one line, not two.
    column: (field) => columns[field] ?? (field === "id" ? primaryKey : toSnakeCase(field)),
  };
}

export function selectByIdSql<T extends object>(
  mapping: ResolvedMapping,
  fields: readonly (keyof T & string)[],
): string {
  const list = fields.map((f) => `${mapping.column(f)} AS "${f}"`).join(", ");
  return `SELECT ${list} FROM ${mapping.table} WHERE ${mapping.primaryKey} = $1`;
}
```

大多数实体什么都不需要。从一个较老的计费系统继承下来的那张遗留表得到了三行配置，而这三行是这个模块中仅有的配置，所以它们格外显眼。

```typescript
interface OrderLine { id: string; orderId: string; sku: string; quantity: number; unitPriceCents: number }
interface Customer { id: string; emailAddress: string; displayName: string }

const mappings = {
  OrderLine: resolveMapping("OrderLine"),
  Customer: resolveMapping("Customer", {
    table: "tbl_cust",                      // legacy schema, shared with the billing system
    primaryKey: "cust_no",
    columns: { emailAddress: "email" },
  }),
} as const;

console.log(selectByIdSql<OrderLine>(mappings.OrderLine, ["id", "orderId", "sku", "quantity"]));
// SELECT id AS "id", order_id AS "orderId", sku AS "sku", quantity AS "quantity" FROM order_lines WHERE id = $1

console.log(selectByIdSql<Customer>(mappings.Customer, ["id", "emailAddress"]));
// SELECT cust_no AS "id", email AS "emailAddress" FROM tbl_cust WHERE cust_no = $1

// Make the hidden rules visible: a dev command and a test both print what the conventions produced.
for (const m of Object.values(mappings)) {
  console.log(`${m.entity.padEnd(10)} -> ${m.table} (key: ${m.primaryKey})`);
}
```

注意最后那个循环。约定会隐藏决策，所以一个好的由约定驱动的系统还会提供一种询问“你决定了什么？”的方式。Rails 有 `rails routes`；这个模块有一行输出，开发者或者一个快照测试可以检查它。还要注意那条小规则：`id` 字段跟随所配置的主键。没有它，覆盖主键就会悄悄地让 `id` 指向一个并不存在的列。约定之间会以这样的方式相互作用，这就是为什么它们值得拥有自己的测试。

## 何时使用

- 你构建许多相似的东西（实体、接口、处理器、作业），而逐项的配置大多只是在重述显而易见的东西。
- 你在设计一个许多团队都会采用的框架、内部平台或[黄金路径](../黄金路径/)模板，而它们的代码库之间的一致性具有真正的价值。
- 上手速度很重要，你希望新人通过正确的猜测就能找到东西。
- 默认值反映了真正的共识，所以大多数用户永远不需要覆盖它们。
- 你可以为那些不同的情形提供一个清晰的、局部的逃生舱口。

## 何时不使用

- 领域中没有占主导地位的情形。如果你的用户中有一半都覆盖了默认值，那它就不是一个约定，而是一次多了几个步骤的抛硬币。
- 错误的代价高昂并且悄无声息。安全策略、数据保留和计费规则最好显式地说明，而不是从一个文件名中推断出来。
- 系统规模小、寿命短，约定的机制会比它所节省的配置还要重。
- 行为依赖于部署环境。那些值属于[外部化配置](../外部化配置/)，而不是烘焙进代码中的命名规则。
- 你的团队无法看到或测试约定所做的决定，所以失败表现为谜团，而不是错误。

## 应用该原则

从真实的使用开始。看一看你想要自动化的东西的十个现有实例，看看它们有什么共同之处。只编码那些真正共享的东西；[三次法则](../三次法则/)是判断你何时有足够的证据来选定一个默认值的合理向导。

让约定可以被发现。在一个地方记录它，最好就在实现它的代码旁边。提供一个列出实际生效配置的命令或调试视图，就像示例所做的那样。

让覆盖是局部的、显式的。一个覆盖应当住在它所覆盖的东西旁边，使用与约定相同的词汇。避免使用那些会悄悄地为所有人改变约定的全局开关。

当约定不匹配时，响亮地失败。如果一个路由文件没有导出任何可用的东西，或者一个模型没有匹配的表，就抛出一个同时指出约定和破坏约定之物的错误。悄无声息的回退，正是约定系统得到坏名声的地方。

让约定保持稳定。改变一个默认值，对于每一个在没有明说的情况下依赖它的项目来说都是一个破坏性的变更，而那就是所有的项目。为这次变更标注版本，提供一条迁移路径，并宣布它。

## 误用与局限

最常见的失败是“魔法”：因为一个名字或一个位置而发生的行为，在原因和结果之间没有可见的联系。一位开发者重命名了一个文件，于是一个路由消失了。一个名为 `before_save` 的方法在一个团队中没有人能解释的时间点运行。治疗办法不是放弃约定，而是让它们可以被观察到，并让违规变得响亮。让人们感到意外的约定违反了[最小惊讶原则](../最小惊讶原则/)；好的约定遵循它，因为它们符合一个通情达理的人所预期的东西。

第二种失败是一个编码了某个团队的品味、而不是真正共识的约定。它节省不了任何时间，因为每个人都会覆盖它，而它还增加了一层需要调试的东西。

第三种是无法偏离。Hansson 本人在 Rails Doctrine 中指出，大多数值得构建的应用程序都有某个独特的部分，而“困难的部分是知道何时偏离约定”。一个让偏离变得痛苦的框架，会把团队推向扭曲的做法，或者推向在框架旁边重新实现一遍框架。

最后，不要把约定与隐藏的常量混为一谈。约定是一条统一应用、有文档记录的规则。一个埋在函数中的字面 URL 是[硬编码](../硬编码/)，无论你怎么称呼它。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 样板代码和连接代码少得多 | 行为依赖于读者可能并不知道的规则 |
| 跨项目、跨团队的一致结构 | 重命名和移动可能会悄悄地改变行为 |
| 一旦学会了约定，上手更快 | 对于尚未学会它们的人来说，初次接触更陡峭 |
| 每一行显式的配置都表明了某种不同寻常之处 | 不同寻常的系统要与默认值作斗争 |
| 让建立在可预测名字之上的进一步自动化成为可能 | 改变一个约定会破坏每一个隐式的使用者 |

核心矛盾在于显式与经济之间。显式的配置单独来看容易阅读，大量出现时则冗长乏味；约定在大量出现时很经济，单独来看则不透明。出路在于让约定少而精、被广泛共享、有文档记录、可以检查，并在被违反时响亮地报错，同时把显式的配置留给那些你的系统值得再看一眼的地方。

## 相关模式

- [最小惊讶原则](../最小惊讶原则/)：好的约定符合人们原本的预期；坏的约定则让人吃惊。
- [外部化配置](../外部化配置/)：把特定于环境的值放在代码之外；两者是互补的，而不是相互竞争的。
- [元数据映射](../元数据映射/)：显式的替代方案，把映射描述为数据；常常是从约定中生成的。
- [活动记录](../活动记录/)：Rails 围绕它建立了最著名的那些约定的持久化模式。
- [黄金路径](../黄金路径/)：一条依赖于共享约定的、组织层面铺好的道路。
- [十二要素应用](../十二要素应用/)：一套让平台以最少的配置运行应用的部署约定。
- [硬编码](../硬编码/)：没有文档记录、无法覆盖的“约定”所变成的反模式。
- [保持简单](../保持简单/)：约定简化了常见情形；约定太多则会让整体更难理解。

## 参考文献与延伸阅读

- David Heinemeier Hansson，“The Rails Doctrine”，rubyonrails.org，2016 年。<https://rubyonrails.org/doctrine>
- Wikipedia，“Convention over configuration”。<https://en.wikipedia.org/wiki/Convention_over_configuration>
- Sam Ruby、Dave Thomas 和 David Heinemeier Hansson，*Agile Web Development with Rails*，Pragmatic Bookshelf（自 2005 年以来已出版多个版本）。
- Ruby on Rails Guides，“Active Record Basics”，关于命名约定的一节。<https://guides.rubyonrails.org/active_record_basics.html>
- Apache Maven，“Introduction to the Standard Directory Layout”。<https://maven.apache.org/guides/introduction/introduction-to-the-standard-directory-layout.html>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。描述了活动记录和元数据映射，即约定介于其间的两极。
- Adam Wiggins，“The Twelve-Factor App”。<https://12factor.net/>
