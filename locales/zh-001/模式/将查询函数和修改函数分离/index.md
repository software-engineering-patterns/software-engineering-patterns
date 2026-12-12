---
title: 将查询函数和修改函数分离
slug: 将查询函数和修改函数分离
category: refactorings
kind: refactoring
summary: 把一个既返回一个值又改变状态的函数拆分成一个没有副作用的查询和一个独立的修改函数，使调用方可以只是询问，而不会意外地采取行动。
aliases:
  - 将查询函数和修改函数分离
  - Separate Query from Modifier
tags:
  - refactoring
  - api-design
  - side-effects
  - functions
related:
  - 命令查询分离
  - 命令查询职责分离
  - 提炼函数
  - 纯函数
  - 改变函数声明
  - 移除标记参数
  - 最小惊讶原则
---
# 将查询函数和修改函数分离

## 概要

将查询函数和修改函数分离取出一个同时做两件事情（回答一个问题并改变某样东西）的函数，并把它拆分成两个：一个返回答案、没有可观察的[副作用](https://en.wikipedia.org/wiki/Side_effect_(computer_science))的查询，以及一个进行修改的修改函数。只想要答案的调用方调用查询，然后就不必再担心了。这项重构让代码符合 Bertrand Meyer 的[命令查询分离](../命令查询分离/)原则，它出现在 Martin Fowler 的 *Refactoring* 中“Refactoring APIs”一章。

## 动机

一个返回值的函数看起来像是一个问题。开发者会随意地提出问题：在一个仪表盘中、在一条日志语句中、在一个测试断言中，或者因为方便而连续问两次。当这个问题还会做某件事情（发送一封邮件、递增一个计数器、从一个队列中消费一个条目）时，那些无辜的调用就变成了缺陷。

Fowler 的经验法则是，任何返回一个值的函数都不应当有可观察的副作用。“可观察的”很重要。缓存一个计算出来的结果、为了调试而记录日志，或者延迟初始化一个字段，都不是调用方会以他们关心的方式观察到的。发送一封提醒邮件、写入一行数据，或者改变下一次调用的返回结果，才是。

一旦一个函数成为一个纯粹的查询，许多事情就会变得更容易：

- 你可以随心所欲地、从任何地方、以任何顺序调用它。
- 你可以移动调用、缓存结果，或者删除一个结果未被使用的调用，而这一切都不会改变行为。
- 你可以用普通的输入和输出来测试它，而无需为邮件服务准备模拟对象。
- 读者可以信任这个名称。一个会发送邮件的 `totalOverdue()` 违反了[最小惊讶原则](../最小惊讶原则/)。

修改函数这一边也会变得更清晰。一个什么都不返回的函数在宣告“我在这里是为了改变某样东西”，而评审者会带着这一点去审视它的调用点。

这项重构关乎的是单个的函数。[命令查询职责分离](../命令查询职责分离/)（CQRS）是一个不同的、大得多的思想，它把同样的拆分应用于整个模型和数据存储，并带有独立的读模型和写模型。你可以在一个与 CQRS 毫无关系的代码库中应用将查询函数和修改函数分离一百次。

## 做法

这些是 Fowler 的步骤。每一步之后都进行测试。

1. **复制这个函数，并把副本命名为一个查询。** 看一看这个函数返回什么。如果它返回一个总额，就把副本称为 `totalOverdueCents`；如果它返回第一个匹配项，就称它为 `findFirstMiscreant`。一个读起来像名词或问题的名称是一个好迹象。
2. **从新的查询函数中移除每一个副作用。**
3. **运行静态检查**（在 TypeScript 中，是编译器和代码检查工具）。
4. **找到对原函数的每一次调用。** 如果调用使用了返回值，就用对查询的调用取代它，然后在下一行插入一次对原函数的调用。每处理一个调用点之后都进行测试。
5. **从原函数中移除返回值。** 把它的返回类型改为 `void`，并删除 `return` 表达式。如果你还要把它重命名为读起来像一个命令的名称，就适用[改变函数声明](../改变函数声明/)。
6. **测试。**
7. **整理重复。** 修改函数常常会重复查询的搜索逻辑。让修改函数调用查询，或者用[提炼函数](../提炼函数/)提炼出共享的部分。

第 4 步是你发现有多少调用方只想要答案的地方。常常有好几处新插入的修改函数调用最终被证明是不需要的，而删除它们会修复那些没有人诊断出来的缺陷。

## 示例

**之前。** 一个计费模块有一个函数，它找出逾期的发票，给每一位客户发送一封提醒邮件，并返回逾期的总金额。

```typescript
interface Invoice {
  id: string;
  customerEmail: string;
  amountCents: number;
  dueDate: Date;
  paid: boolean;
  lastReminderAt?: Date;
}

interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export async function checkOverdueInvoices(
  invoices: Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const inv of invoices) {
    if (!inv.paid && inv.dueDate < now) {
      total += inv.amountCents;
      await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
      inv.lastReminderAt = now;
    }
  }
  return total;
}
```

夜间作业调用它来发送提醒并记录总额。后来，财务仪表盘团队需要逾期总额，找到了这个函数，并在每一次页面加载时调用它。每当财务部门有人刷新仪表盘，客户就会收到一封提醒邮件。

**第 1 到第 3 步：一个纯粹的查询。** 复制、重命名、剥离副作用。它不再需要邮件发送器，它是同步的，并且接收 `readonly` 的输入，使这项承诺变得明确。

```typescript
export function overdueInvoices(invoices: readonly Invoice[], now: Date): Invoice[] {
  return invoices.filter((inv) => !inv.paid && inv.dueDate < now);
}

export function totalOverdueCents(invoices: readonly Invoice[], now: Date): number {
  return overdueInvoices(invoices, now).reduce((sum, inv) => sum + inv.amountCents, 0);
}
```

把 `overdueInvoices` 拆分出来，是在为第 7 步做准备：修改函数需要同样的筛选。

**第 4 步：更新调用方。** 两个调用方都通过一个仓储加载发票，并通过一个日志记录器记录日志，这里声明了它们，使代码片段可以通过类型检查：

```typescript
interface InvoiceRepository {
  openInvoices(): Promise<Invoice[]>;
  recordReminder(invoiceId: string, at: Date): Promise<void>;
}
declare const invoiceRepo: InvoiceRepository;
declare const mailer: Mailer;
declare const logger: { info(message: string): void };
```

仪表盘只想要数字：

```typescript
// Dashboard: before, this sent emails on every refresh.
const overdue = totalOverdueCents(await invoiceRepo.openInvoices(), new Date());
```

夜间作业两者都想要，所以它先得到查询，然后是原函数：

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
const total = totalOverdueCents(invoices, now);
await checkOverdueInvoices(invoices, mailer, now);
logger.info(`Overdue total: ${(total / 100).toFixed(2)}`);
```

**第 5 到第 7 步：一个纯粹的修改函数。** 移除返回值，把它重命名为读起来像一个命令的名称，并复用查询来进行筛选。

```typescript
export async function sendOverdueReminders(
  invoices: readonly Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<void> {
  for (const inv of overdueInvoices(invoices, now)) {
    await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
    await invoiceRepo.recordReminder(inv.id, now);
  }
}
```

**之后。** 夜间作业现在读起来是两条有着两个清晰目的的语句：

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
await sendOverdueReminders(invoices, mailer, now);
logger.info(`Overdue total: ${(totalOverdueCents(invoices, now) / 100).toFixed(2)}`);
```

你可以用一个数组字面量和一个固定的日期对 `totalOverdueCents` 进行单元测试。你可以用一个伪造的邮件发送器测试 `sendOverdueReminders`，并准确地检查发出了哪些邮件。而且没有人能通过提出一个问题来发送邮件。作为额外的收获，修改函数通过仓储持久化提醒，而不是修改输入对象，这消除了第二个隐藏的副作用。

## 何时使用

- **当一个函数返回一个值、同时还改变了调用方可以观察到的状态时。** 这种组合正是这项重构的目标。
- **当调用方调用一个函数只是为了它的返回值时。** 如果一些调用点忽略了副作用，或者更糟的是，根本不知道它的存在，就把它们分开。
- **当一个测试只是为了检查一项计算就需要模拟对象时。** 把计算拉进一个查询之中，让你可以在没有副作用机制的情况下测试它。
- **当同一个函数“为了保险起见”被连续调用两次时。** 重复调用只有对于查询才是无害的；确保它是一个查询。
- **当你想要缓存或记忆化一个结果时。** 你只能缓存没有副作用的东西。

## 何时不使用

- **当这种组合必须是原子的时。** `Array.prototype.pop`、返回一个布尔值的 `Map.prototype.delete`、一条 SQL `UPDATE ... RETURNING`，或者一个队列的“取出下一个作业”，都是有意地把读取和写入组合在一起的。拆分它们会造成一种先检查后执行的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)：两个工作进程都查询到“下一个作业是 42”，然后都认领了它。保留组合的操作，把它命名为一个命令（`claimNextJob`），并记录它返回的是它所改变的东西。
- **当返回值描述的是效果时。** 一个返回所创建实体的 ID、被更新的行数或者一个成功标志的修改函数，是在报告修改情况，而不是在回答一个独立的问题。Fowler 接受这一点；Meyer 的严格形式的原则不接受，但大多数代码库认为它是务实的。
- **当副作用不可观察时。** 延迟初始化、记忆化、指标计数器和调试日志都不会改变调用方看到的东西。把它们留在查询之中。
- **当拆分会让一项昂贵的操作加倍时。** 如果查询和修改函数都要扫描一百万条记录，夜间作业现在就要扫描两次。把查询的结果传给修改函数，就像示例中用 `invoices` 所做的那样，或者在那一条热点路径上让它们保持组合。
- **当流式接口本身就是重点时。** 构建器和链式 API 从修改函数中返回 `this`。那个返回值是为了链式调用，而不是一个查询，所以没有问题。

## 相关模式

- [命令查询分离](../命令查询分离/)：原则；这项重构就是你把它应用于现有代码的方式。
- [命令查询职责分离](../命令查询职责分离/)：一种拆分整个读模型和写模型的架构模式，远远超出了单个函数的范围。
- [纯函数](../纯函数/)：你提炼出来的查询常常是纯函数，或者接近于纯函数。
- [提炼函数](../提炼函数/)：用于在新的查询和修改函数之间共享筛选逻辑。
- [改变函数声明](../改变函数声明/)：重命名修改函数，使它的名称读起来像一个命令。
- [移除标记参数](../移除标记参数/)：另一项把一个函数拆分成两个目的更清晰的函数的 API 重构。
- [最小惊讶原则](../最小惊讶原则/)：一个带有隐藏效果的查询，正是令人意外的定义。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”以将查询函数和修改函数分离开篇。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Separate Query from Modifier”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/separateQueryFromModifier.html>
- Martin Fowler，“CommandQuerySeparation”，martinfowler.com，2005 年。对这条原则以及 Fowler 所接受的例外（例如栈的 pop）的简短讨论。<https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。命令查询分离原则的起源。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年。同名的最初条目。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章“Functions”讨论了副作用和命令查询分离。
- Greg Young，“CQRS Documents”，2010 年；以及 Martin Fowler，“CQRS”，martinfowler.com，2011 年，关于共享这个名称的架构模式。<https://martinfowler.com/bliki/CQRS.html>
- Wikipedia，“Command-query separation”。<https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
