---
title: 字段改名
slug: 字段改名
category: refactorings
kind: refactoring
summary: 修改一条记录、一个类或一个数据结构中一个字段的名称，使它说出数据的含义，并更新每一个读取方和写入方，包括代码库之外的那些。
aliases:
  - 字段改名
  - 重命名字段
  - Rename Field
tags:
  - refactoring
  - naming
  - data
  - api-evolution
related:
  - 变量改名
  - 改变函数声明
  - 封装记录
  - 神秘命名
  - 扩展与收缩
  - 容错读取者
  - 通用语言
  - 版本化数据库迁移
---
# 字段改名

## 概要

字段改名修改一条记录、一个类或其他数据结构上的一个属性的名称，使这个名称说出数据的含义。在单个 TypeScript 代码库之内，编辑器的改名命令会完成大部分工作。难度随着这个字段传播得有多远而增长：进入 JSON 载荷、数据库列、消息模式、分析查询以及其他团队的代码。Martin Fowler 在 *Refactoring* 第 2 版的“Organizing Data”一章中介绍了它，在那里针对被广泛使用的记录的做法要经过[封装记录](../封装记录/)，使改名可以分阶段进行。

## 动机

数据结构塑造了人们思考一个程序的方式。Fowler 通过引用 Fred Brooks 的观察来阐明这一点：表（数据）比流程图（代码）更能揭示一个系统。一个字段名被阅读的次数远远多于被书写的次数，在代码中、在日志中、在数据库控制台中、在 API 文档中，以及在交谈之中。当名称错了时，这些读者中的每一个都要付出代价。

字段名会以可以预见的方式出错：

- **含义发生了偏移。** 一张发票上一个名为 `date` 的字段最初是开票日期；在一次计费修改之后，代码开始在那里存储到期日期。现在每一个读到 `invoice.date` 的人都必须了解这段历史。
- **名称一直都很含糊。** `status`、`type`、`value`、`flag` 和 `data` 没有说出它们保存的是什么。它们是[神秘命名](../神秘命名/)在字段层面上的实例。
- **词汇改变了。** 业务部门现在说的是“customer”，而代码说的是 `client`；或者业务部门说的是“fulfillment center”（履约中心），而代码说的是 `warehouse`。领域驱动设计把开发者与领域专家共享的词汇称为[通用语言](../通用语言/)；与之不一致的字段名会在每一次交谈中造成翻译错误。
- **缺少单位。** `timeout`、`amount` 和 `weight` 会招来缺陷，而 `timeoutMs`、`amountCents` 和 `weightKg` 能够预防它们。[火星气候探测者号](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter)之所以失踪，是因为一个团队的软件以磅力秒为单位产生冲量值，而另一个团队的软件期待的是牛顿秒；名称中的一个单位是一种廉价的防御。
- **来自另一个时代的缩写。** 当列名被限制为只有几个字符时，`cust_nm` 和 `ord_dt` 是合理的。现在它们不再合理了。

给一个字段改名也是一种设计工具。如果你找不到一个好名称，这个字段可能保存着两样东西，或者这条记录可能缺少一个概念。尝试改名常常就是你发现这一点的方式。

## 做法

正确的做法取决于这个字段的影响范围。在开始之前，先弄清楚你处于以下三种情况中的哪一种。

**情况 1：这个字段只在你控制并一起编译的代码之内被使用。** 一个应用程序中的大多数字段都是这种情况。

1. 使用你的编辑器的重命名符号命令（在 Visual Studio Code 中按 F2，在 WebStorm 中按 Shift+F6）。TypeScript 的语言服务会重命名属性声明和每一次有类型的访问，包括根据类型进行检查的对象字面量和解构模式。
2. 搜索类型系统看不到的基于字符串的访问：`record["oldName"]`、以字符串字面量写成的 `keyof` 联合类型、JSON 文件中的测试夹具、对象关系映射器（ORM）的映射配置，以及验证模式。
3. 运行类型检查器和测试。

**情况 2：这条记录被广泛使用，或者你想要以小步进行改名。** 这些是 Fowler 的做法。

1. 如果这条记录还没有被封装，就应用[封装记录](../封装记录/)，使所有的访问都经过访问器。
2. 在类的内部重命名私有字段，并更新访问器以使用它。运行测试。
3. 如果构造函数以旧名称接收一个参数，就使用[改变函数声明](../改变函数声明/)重命名它。
4. 重命名访问器。运行测试。

封装让你可以先重命名内部字段，以后再重命名公共名称，每一步都是一个小而安全的步骤，并让你可以把一个旧的访问器作为一个已弃用的别名保留一段时间。

**情况 3：这个字段跨越了一个边界。** 它出现在一个公共 API、队列上的一条消息、一个数据库列、一种文件格式或一个缓存之中。在这里，你无法重新编译的代码会读取或写入旧的名称，可能长达数月之久。使用[扩展与收缩](../扩展与收缩/)，也称为并行修改：

1. **扩展。** 在旧名称旁边添加新名称。写入方同时写入两者。读取方优先读取新名称，并回退到旧名称。
2. **迁移。** 把每一个使用者和生产者迁移到新名称。对于数据库，回填新列并保持两者同步，通常是通过[版本化数据库迁移](../版本化数据库迁移/)。
3. **收缩。** 当遥测数据表明没有人再读取或写入旧名称时，移除它。

被构建为一个[容错读取者](../容错读取者/)、会忽略它们不认识的字段的使用者，会让扩展这一步变得毫无痛苦。

## 示例

一个开票服务有一个 `Invoice` 类型，它的 `date` 字段表示付款到期日期。最近的一个缺陷，即在开票日期就发送了一封提醒邮件，就来自于某人合理地假设 `date` 指的是开出发票的日期。团队决定把它重命名为 `dueDate`。这个类型通过一个被一个移动应用和两个合作伙伴集成所使用的公共 REST 端点暴露出去。

```typescript
// Before
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  date: Date; // due date
  totalCents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.date;
}

export function toApi(invoice: Invoice) {
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    date: invoice.date.toISOString(),
    total_cents: invoice.totalCents,
  };
}
```

**第 1 步：在代码库之内改名。** 对 `Invoice` 接口中的 `date` 使用编辑器的改名命令。TypeScript 语言服务会更新 `isOverdue`、`toApi` 以及每一处其他有类型的引用。它不会触碰 API 载荷中的字符串键 `date`，而这正是你想要的：传输格式是一份独立的契约。注释 `// due date` 现在是多余的了，删掉它。

**第 2 步：扩展 API。** 同时发送两个名称，并在描述载荷的类型中把旧名称标记为已弃用，使内部客户端可以在它们的编辑器中看到警告。

```typescript
export interface Invoice {
  id: string;
  customerId: string;
  issuedAt: Date;
  dueDate: Date;
  totalCents: number;
}

export interface InvoicePayload {
  id: string;
  customer_id: string;
  issued_at: string;
  due_date: string;
  /** @deprecated Use due_date. Will be removed after 2027-06-30. */
  date: string;
  total_cents: number;
}

export function isOverdue(invoice: Invoice, today: Date): boolean {
  return today > invoice.dueDate;
}

export function toApi(invoice: Invoice): InvoicePayload {
  const dueDate = invoice.dueDate.toISOString();
  return {
    id: invoice.id,
    customer_id: invoice.customerId,
    issued_at: invoice.issuedAt.toISOString(),
    due_date: dueDate,
    date: dueDate,
    total_cents: invoice.totalCents,
  };
}

// Incoming updates from partners may still use the old name.
export function readDueDate(body: { due_date?: string; date?: string }): Date {
  const raw = body.due_date ?? body.date;
  if (raw === undefined) throw new Error("due_date is required");
  return new Date(raw);
}

// Usage
const payload = toApi({
  id: "INV-2026-0412",
  customerId: "cus_118",
  issuedAt: new Date("2026-11-01"),
  dueDate: new Date("2026-12-01"),
  totalCents: 48_000,
});
console.log(payload.due_date === payload.date); // true
```

**第 3 步：迁移并观察。** 在 API 变更日志和文档中宣布这次修改。记录或统计那些请求体使用 `date` 而不是 `due_date` 的请求，并请合作伙伴团队进行迁移。更新移动应用；因为旧版本的应用会在用户设备上保留数月之久，所以旧字段必须一直留在响应之中，直到那些版本的使用率降到一个约定的阈值以下。

**第 4 步：收缩。** 一旦针对传入的 `date` 的指标降到零，并且所支持的最旧的应用版本读取的是 `due_date`，就从 `InvoicePayload`、`toApi` 和 `readDueDate` 中移除 `date`。然后编译器会指出任何仍然引用着这个已弃用属性的东西。

如果 `date` 也是一个数据库列，你会在那里执行同样的三个阶段：添加一个 `due_date` 列，同时写入两者并回填，切换读取，然后在以后的一次迁移中删除旧的列。在应用程序实例正在运行的情况下，在单次迁移中重命名一个列，会破坏滚动部署期间仍在运行旧代码的每一个实例。

第 1 步中的代码修改只花了几秒钟。第 2 到第 4 步花了几个星期，而这是正常的。改名的代价随着一个名称传播的距离而增长，这是一个很好的理由，让你为任何你要发布出去的东西多花几分钟来选择字段名。

## 何时使用

- **当一个字段的名称不再与它所保存的东西相匹配时。** 含义偏移，就像 `date` 变成了到期日期那样，是最危险的情况，因为读者会信任错误的名称。
- **当业务词汇已经改变时。** 让字段名与领域专家所使用的语言保持一致，使交谈与代码说的是同样的东西。
- **当一个字段缺少单位或其他必要的限定词时。** `amount` 改为 `amountCents`，`timeout` 改为 `timeoutMs`。
- **当你无法在不讲述其历史的情况下解释一个字段时。** 如果理解 `flag2` 需要一个故事，那么这个名称就是失败的。
- **在你发布一个字段之前。** 当字段只存在于一个代码库之内时，改名几乎是免费的。在名称到达一个 API、一个模式或一种文件格式之前把它们修正好。
- **作为一次更大的重组的一部分。** 当你拆分一条记录或者用搬移字段移动一个字段时，重命名那些在它们的新家中不再有意义的字段。

## 何时不使用

- **当这个字段位于一份公共契约之中、而新名称只是稍好一点时。** 一次跨越外部使用者的扩展与收缩迁移需要付出真正的协调成本。在一个被数百个集成方使用的公共 API 中把 `qty` 重命名为 `quantity`，很少是值得的。在下一个主版本中修正它，或者清楚地记录它的含义。
- **当名称是由一个外部标准或系统规定的时。** 由一个协议、一个监管机构的文件格式或者一个第三方 API 所定义的字段，应当在边界上保留它们的名称。改为在一个适配器或一个[防腐层](../防腐层/)中把它们映射为良好的内部名称。
- **当你无法找到每一个读取方时。** 在临时的分析查询、数据仓库管道、日志搜索或由其他团队拥有的电子表格中使用的字段，会悄无声息地坏掉。先找到并通知这些读取方，或者把这个字段视为公共的。
- **当为了符合一种惯例而改名、却没有增加任何含义时。** 只是为了迎合你内部的大小写风格，而在一份载荷中把 `customer_id` 改为 `customerId`，只是在制造波动。在边界上进行转换。
- **当真正的问题是这个字段保存着两样东西时。** 改名只会选择让名称对其中的哪一半撒谎。先把这个字段拆分成两个字段。
- **当一次改名会与其他分支上正在进行的工作发生冲突时。** 一次跨越数百个文件的改名会给每个人制造合并冲突。协调好时机，或者使用封装的、分阶段的方法，使公共名称在一次小的提交中改变。

## 相关模式

- [变量改名](../变量改名/)：针对局部变量的同一种思想，在那里作用域很小，修改通常微不足道。
- [改变函数声明](../改变函数声明/)：重命名函数，包括暴露一个字段的访问器和构造函数参数。
- [封装记录](../封装记录/)：把一条记录包装在访问器之中，使一个被广泛使用的字段可以分阶段改名。
- [神秘命名](../神秘命名/)：大多数字段改名所处理的代码异味。
- [扩展与收缩](../扩展与收缩/)：用于重命名跨越 API、消息或数据库边界的字段的迁移模式。
- [容错读取者](../容错读取者/)：忽略未知字段的使用者让添加新名称变得安全。
- [通用语言](../通用语言/)：好的字段名应当遵循的共享词汇。
- [版本化数据库迁移](../版本化数据库迁移/)：列的改名如何与代码修改一起被推出。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 9 章“Organizing Data”涵盖了字段改名及其分阶段的做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Rename Field”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/renameField.html>
- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。修改已发布接口的扩展、迁移、收缩方法。<https://martinfowler.com/bliki/ParallelChange.html>
- Scott W. Ambler 和 Pramod J. Sadalage，*Refactoring Databases: Evolutionary Database Design*，Addison-Wesley，2006 年。包括为现有应用程序设置了一个过渡期的 Rename Column。
- Pramod Sadalage 和 Martin Fowler，“Evolutionary Database Design”，martinfowler.com。<https://martinfowler.com/articles/evodb.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。好的字段名所表达的通用语言这一思想的来源。
- Frederick P. Brooks Jr.，*The Mythical Man-Month*，周年纪念版，Addison-Wesley，1995 年。包含 Fowler 在阐述这项重构的动机时所引用的那句关于表和流程图的话。
- Visual Studio Code 文档，“Refactoring”，包括 Rename Symbol。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Mars Climate Orbiter”。<https://en.wikipedia.org/wiki/Mars_Climate_Orbiter>
