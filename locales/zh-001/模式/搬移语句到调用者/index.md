---
title: 搬移语句到调用者
slug: 搬移语句到调用者
category: refactorings
kind: refactoring
summary: 当一个函数的调用方需要它内部某些行为的不同版本时，把那些行为从函数中移出来，放进每一个调用方之中。
aliases:
  - 搬移语句到调用者
  - Move Statements to Callers
tags:
  - refactoring
  - functions
  - abstraction
related:
  - 搬移语句到函数
  - 提炼函数
  - 内联函数
  - 移动语句
  - 改变函数声明
  - 移除标记参数
  - 发散式变化
  - 将查询函数和修改函数分离
---
# 搬移语句到调用者

## 概要

搬移语句到调用者从一个函数中取出一些语句，并在每一个调用它的地方放上它们的一份副本。当一个函数捆绑在一起的行为对每一个调用方来说不再相同时，你会使用它：有些调用方需要它，有些需要一个变体，而有些完全不需要。把变化的部分移出去，会留下一个只做所有调用方都认可的事情的函数，并让每一个调用方以它自己的方式完成其余的部分。它是[搬移语句到函数](../搬移语句到函数/)的逆操作，并且是在 Martin Fowler 的 *Refactoring* 第 2 版中加入的。

## 动机

在大多数程序中，函数是[抽象](https://en.wikipedia.org/wiki/Abstraction_(computer_science))的基本单元，而一个抽象的边界并不总是第一次就画对的。它们还会漂移。一个函数在诞生之初为两个调用方做一件连贯的事情。一年之后，有了五个调用方，其中两个几乎想要它的全部，却不想要最后一步，或者想要以不同的方式完成最后一步。对两个调用方来说合理的边界，现在却碍事了。

诱人的修复是添加一个参数：`recordPayment(payment, { sendReceipt: false })`。这样做一次是可行的，然后下一个调用方需要一种不同的收据格式，于是选项对象又多了一个字段。一个由标志驱动的函数更难阅读，更难测试（每一个标志都会让组合翻倍），也更难修改，因为每一个分支在某处都有某个调用方。那就是正在形成之中的[移除标记参数](../移除标记参数/)异味。Fowler 的替代方案是把变化的行为移到调用方那里，在那里每一个调用方都可以准确地做它所需要的事情，而共享的函数无需了解它们之中的任何一个。

表明你需要这项重构的信号：

- **一个新的调用方需要这个函数，但不需要它的最后一步。** 它不想要的那一步，恰恰就是应该移出去的东西。
- **调用方想要函数某一部分的不同变体。** 一个想要一封电子邮件，一个想要一张打印的收据，一个什么都不想要。
- **函数正在积累标志或模式参数。** 每一个标志都守护着一段有些调用方想要、而其他调用方不想要的行为。
- **函数因为不相关的理由而变化。** 对收据措辞的修改和对付款存储的修改都落在同一个函数之中。那就是[发散式变化](../发散式变化/)，而把变化的关注点拆分到调用方那里可以解决它。
- **一个副作用让调用方感到意外。** 有人为了计算或存储某样东西而调用一个函数，却发现它还会发送一封电子邮件。把这个副作用移到调用方那里，会让它在发生之处变得可见，这与[将查询函数和修改函数分离](../将查询函数和修改函数分离/)遥相呼应。

这项重构对于对一条现有边界的小调整最为有用。Fowler 指出，当边界错得很严重时，更好的方法常常是用[内联函数](../内联函数/)把整个函数内联到它的调用方之中，然后使用[移动语句](../移动语句/)和[提炼函数](../提炼函数/)沿着更好的线提炼出新的函数。

## 做法

1. **在一个简单的情况下，剪切并粘贴。** 如果这个函数只有一两个调用方，并且很简单，就从函数中剪切这些语句，把它们粘贴到每一次调用之后，然后测试。你就完成了。
2. **否则，把这些语句滑动到函数的边缘。** 使用[移动语句](../移动语句/)把你想要移出去的所有东西都移到函数的末尾（或开头），并检查重新排序是安全的。
3. **提炼你想要保留的语句。** 对函数中保持共享的那一部分应用[提炼函数](../提炼函数/)。给新函数一个临时的、便于搜索的名称。
4. **把原来的函数内联到每一个调用方之中。** 使用[内联函数](../内联函数/)。现在每一个调用方都包含一次对被提炼出来的函数的调用，后面跟着它自己的一份被移出来的语句的副本。每一个调用方之后都进行测试。
5. **使用[改变函数声明](../改变函数声明/)把被提炼出来的函数重命名为原来的名称**，或者重命名为一个与它更窄的工作相匹配的更好的名称。测试。
6. **现在让调用方分道扬镳。** 每一个调用方都根据需要修改它自己的那份被移出来的语句的副本，放在独立的提交之中。如果两个调用方仍然共享同样的副本，就考虑只为那一部分提炼一个小的辅助函数。

第 6 步是价值的来源，但它并不是重构本身的一部分。重构以每一个调用方中都有着完全相同的副本、并且行为保持不变而告终；变体是在此之上的功能开发工作。

## 示例

一个计费系统记录收到的付款。记录一笔付款会保存它，把它应用到发票上，并发送一封收据电子邮件。

```typescript
export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "card" | "bank-transfer" | "cash";
  receivedAt: Date;
  payerEmail: string;
}

export interface PaymentRepository {
  save(payment: Payment): Promise<void>;
}

export interface InvoiceLedger {
  applyPayment(invoiceId: string, amountCents: number): Promise<{ balanceCents: number }>;
}

export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export function receiptText(payment: Payment, balanceCents: number): string {
  return [
    `We received ${(payment.amountCents / 100).toFixed(2)} for invoice ${payment.invoiceId}.`,
    balanceCents > 0 ? `Remaining balance: ${(balanceCents / 100).toFixed(2)}.` : "Your invoice is paid in full.",
  ].join("\n");
}

export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
    private readonly mailer: Mailer,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
    return balanceCents;
  }
}
```

今天有两个调用方使用它：银行卡处理器的 webhook 和每晚的银行对账作业。两者都想要这封电子邮件。现在来了两个新的调用方。财务部门需要从旧系统中导入五年来的历史付款，而为一笔 2022 年支付的款项给客户发送一封收据电子邮件会令人惊慌。零售团队正在添加一个打印收据而不是发送邮件的销售点终端。

第一反应是一个标志：

```typescript
// Tempting, but each new channel adds another branch here.
async recordPayment(payment: Payment, options: { receipt: "email" | "print" | "none" } = { receipt: "email" }) { /* ... */ }
```

改为把收据移到调用方那里。

**第 1 步：滑动。** 电子邮件已经是 `return` 之前的最后一条语句了，而它之后没有任何东西依赖于它。不需要滑动。

**第 2 步：提炼保留下来的部分。** 共享的部分是保存并应用付款。

```typescript
async zzSaveAndApply(payment: Payment): Promise<number> {
  await this.payments.save(payment);
  const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
  return balanceCents;
}

async recordPayment(payment: Payment): Promise<number> {
  const balanceCents = await this.zzSaveAndApply(payment);
  await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
  return balanceCents;
}
```

**第 3 步：把 `recordPayment` 内联到每一个调用方之中。** 因为调用方住在这个类之外，它们需要邮件发送器，而它们已经从同一个依赖容器中拥有了它。下面是内联之后的银行卡 webhook：

```typescript
export async function handleCardPaymentSucceeded(event: CardPaymentEvent, deps: Dependencies): Promise<void> {
  const payment = toPayment(event);
  const balanceCents = await deps.paymentRecorder.zzSaveAndApply(payment);
  await deps.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}
```

银行对账作业得到同样的两行代码。每一个之后都进行测试。

**第 4 步：重命名。** 在没有剩下任何调用方之后，删除旧的 `recordPayment`，并把 `zzSaveAndApply` 重命名为 `recordPayment`。它的工作现在恰好就是它的名称所说的。行为没有改变，而这就是一次提交。

```typescript
export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    return balanceCents;
  }
}
```

记录器完全不再需要一个邮件发送器了，这也让它的测试更简单：没有伪造的邮件发送器，没有断言某封电子邮件没有被发送。

**第 5 步：让调用方分道扬镳。** 两个发送电子邮件的调用方共享完全相同的代码，所以一个小的辅助函数让它们不必重复这段代码。新的调用方各行其是：

```typescript
export async function emailReceipt(mailer: Mailer, payment: Payment, balanceCents: number): Promise<void> {
  await mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}

// Card webhook and bank reconciliation
const balance = await deps.paymentRecorder.recordPayment(payment);
await emailReceipt(deps.mailer, payment, balance);

// Historical import: no receipt
for (const legacy of legacyPayments) {
  await deps.paymentRecorder.recordPayment(fromLegacy(legacy));
}

// Point of sale: printed receipt
const posBalance = await deps.paymentRecorder.recordPayment(payment);
await deps.receiptPrinter.print(terminalId, receiptText(payment, posBalance));
```

把这与标志版本进行比较。添加第六个渠道，比如说一条短信收据，现在只会触及新的调用方。记录器保持很小，而阅读导入作业的人也不必怀疑它是否会偷偷地给客户发送电子邮件。

关于顺序的一点提醒：在原来的函数中，电子邮件是在账本更新之后、函数返回之前发送的。每一个调用方都保留了那个顺序。如果调用方曾经把 `recordPayment` 包装在一个数据库事务之中，那么把电子邮件移出去，现在可能会让它在提交之后而不是之前被发送，这通常更好，但这是一个你应当注意到并加以确认的变化。

## 何时使用

- **当一个新的调用方需要这个函数、却不需要它的某一个步骤时。** 把那一步移出去，使函数只做每一个调用方都认可的事情。
- **当调用方需要函数某一部分的不同变体时。** 让每一个调用方实现它自己的变体。
- **当一个函数正在长出标志或模式参数时。** 每一个标志都标记着一段有些调用方想要、而其他调用方不想要的行为；改为把那段行为移出去。
- **当一个隐藏的副作用让调用方感到意外时。** 在调用点上让副作用变得明确，比为它编写文档更清晰。
- **当你在把一个函数收窄为单一职责时。** 把次要的步骤移出去是到达那里的一种方式。

## 何时不使用

- **当每一个调用方仍然想要同样的行为时。** 把它移出去只会造成重复。把它留在里面，或者如果它已经被复制出去了，就使用[搬移语句到函数](../搬移语句到函数/)。
- **当这些语句强制执行一个不变式时。** 如果一笔付款在被保存时必须总是被应用到它的发票之上，那么把第二步移到调用方那里会让某个调用方可能忘记它。把不变式保留在函数之内。
- **当有许多调用方、而只有一个需要变体时。** 为了让一个调用方可以有所不同，就把语句复制到二十个调用方之中，是一笔糟糕的交易。给那一个调用方一个独立的函数，或者使用一个小而诚实的参数。
- **当这个函数是一个公共 API 时。** 外部的调用方无法吸收被移出来的语句。在旧函数旁边引入一个新的、更窄的函数，并逐步弃用旧的函数。
- **当边界错得更严重时。** 如果你会把函数体的大部分都移出去，就内联整个函数，然后沿着更好的线重新提炼。

## 逆向重构

[搬移语句到函数](../搬移语句到函数/)是它确切的逆操作。当被复制到每一个调用方之中的语句最终在各处都是相同的时，使用它。随着时间的推移，随着调用方的趋同与分化，一个代码库常常会把行为移进和移出一个函数；只要每一次移动都反映了调用方今天实际上如何使用这个函数，两个方向都是健康的。

## 相关模式

- [搬移语句到函数](../搬移语句到函数/)：逆操作，用于合并每一个调用方都在重复的代码。
- [提炼函数](../提炼函数/)：在做法中提炼出函数中保持共享的那一部分。
- [内联函数](../内联函数/)：把原来的函数内联到它的调用方之中；当整条边界都错了时，它也是更好的工具。
- [移动语句](../移动语句/)：在语句被移出去之前，把它们移到函数的边缘。
- [改变函数声明](../改变函数声明/)：给被收窄的函数它最终的名称。
- [移除标记参数](../移除标记参数/)：当调用方开始需要不同的行为时，这项重构所预防的问题。
- [发散式变化](../发散式变化/)：一个因为不相关的理由而变化的函数，常常有一部分属于它的调用方。
- [将查询函数和修改函数分离](../将查询函数和修改函数分离/)：一种相关的手法，把副作用从一个函数中拉出来，使它的主要工作变得清晰。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。搬移语句到调用者出现在关于移动特性的那一章，紧挨着它的逆操作。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Move Statements to Callers”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/moveStatementsToCallers.html>
- Martin Fowler，“Changes for the 2nd Edition of Refactoring”，martinfowler.com。列出了第 2 版中新增的重构手法。<https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章反对标记参数，并支持没有隐藏副作用的函数。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。关于在哪里画出模块和函数的边界、以及什么时候通用代码应当把特殊情况留给它的调用方的讨论。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。诸如局部化影响和尽量减少重复之类的原则，指导着行为应该住在哪里。
- Wikipedia，“Side effect (computer science)”。<https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
