---
title: 内联变量
slug: 内联变量
category: refactorings
kind: refactoring
summary: 当一个局部变量的名称并没有比表达式说出更多东西时，用赋给它的表达式取代对它的引用，然后移除这个变量。
aliases:
  - 内联变量
  - 内联临时变量
  - Inline Temp
tags:
  - refactoring
  - readability
  - expressions
  - local-variables
related:
  - 提炼变量
  - 内联函数
  - 以查询取代临时变量
  - 拆分变量
  - 提炼函数
  - 神秘命名
  - 过长函数
---
# 内联变量

## 概要

内联变量用赋给一个局部变量的表达式取代对这个变量的每一次使用，然后删除这个变量。当这个变量的名称没有传达出任何表达式还没有说出的东西时，或者当这个变量妨碍了另一次重构（例如[提炼函数](../提炼函数/)）时，你会使用它。它是[提炼变量](../提炼变量/)的逆操作。Martin Fowler 的 *Refactoring* 第 1 版把它称为 Inline Temp（内联临时变量），因为这样的变量通常都是临时变量。

## 动机

局部变量很廉价，而给事物命名通常是好事。但有些变量是噪声。`const status = response.status; if (status === 404)` 引入了一个与它所保存的表达式完全相同的名称。`const result = computeTotal(order); return result;` 给这个值起了一个意思是“我将要返回的东西”的名称，而 `return` 关键字已经说出了这一点。每一个这样的变量都是又一行需要阅读的代码，又一个需要记在脑子里的名称，以及又一个以后的编辑可能会意外地重新赋值或遮蔽某些东西的地方。

内联一个变量大致有两个理由：

- **名称没有增加任何东西。** 当表达式很短、含义很清晰时，一个变量就是一次额外的跳转。`order.isPriority` 和 `isPriority` 一样可读，而属性访问本身已经是一个名称。名为 `result`、`tmp`、`data` 的变量，或者一个几乎照抄表达式的名称，都是常见的嫌疑对象；参见[神秘命名](../神秘命名/)。
- **这个变量阻碍了另一次重构。** 局部变量正是让[提炼函数](../提炼函数/)变得别扭的东西。一段读取了五个局部变量的代码在被提炼时需要五个参数。如果其中一些局部变量只是一个参数上的某个表达式的别名，内联它们就会缩短新函数必须接收的东西的列表。出于这个原因，Fowler 把内联变量与[以查询取代临时变量](../以查询取代临时变量/)搭配使用：两者都会移除局部变量，使周围的代码可以更容易地被拆分。

Kent Beck 在 *Tidy First?* 中就可读性提出了一个相关的观点：整理是双向的。有时你添加一个解释性变量，有时你移除一个，而检验的标准始终是下一位读者是否能更快地理解代码。

内联变量是一个纯粹局部的修改。它从不影响调用方，不改变任何接口，而在一门有着良好工具支持的静态类型语言中，它几乎是最安全的重构了。大部分风险都在于一个问题：在使用之处对表达式求值，是否会产生与它在声明之处所产生的相同的值？

## 做法

1. **检查右侧没有副作用并且是稳定的。** 表达式将会在变量曾被使用的每一个地方被求值，可能会求值好几次，也可能比以前更晚。当表达式是[引用透明](https://en.wikipedia.org/wiki/Referential_transparency)的时，这是安全的，例如对一个没有任何东西会修改的对象进行属性读取，或者一次纯粹的计算。对于修改状态、读取时钟（`Date.now()`）、生成标识符（`crypto.randomUUID()`）、进行网络调用或者等待一个 promise 的函数，这是不安全的。
2. **检查输入在声明与使用之间不会改变。** 如果这个变量捕获了 `cart.items.length`，而代码在读取这个变量之前又向 `cart.items` 中推入了元素，那么内联就会改变这个值。查找两者之间的赋值和会修改状态的调用。
3. **如果这个变量还不是不可变的，就让它成为不可变的，然后测试。** 在 TypeScript 中，把 `let` 改为 `const`。如果编译器报错，说明这个变量被赋值了不止一次，你需要先使用[拆分变量](../拆分变量/)，否则它就不是一个候选。
4. **用右侧取代第一处引用。** 如果运算符优先级可能会改变它在新位置上的含义，就给它加上括号（例如，把 `a + b` 内联到 `x * total` 之中）。
5. **测试。**
6. **对每一处剩下的引用重复上述步骤。**
7. **移除声明和赋值。** 再次测试。

编辑器可以自动完成其中的大部分工作。TypeScript 的较新版本提供了一个“Inline variable”代码操作，可以在 Visual Studio Code 以及其他使用 TypeScript 语言服务的编辑器中使用，而 JetBrains 的 IDE 多年来一直都有一个等价的功能。工具会处理括号和引用；你仍然需要判断副作用和修改，而这些是工具看不到的。

## 示例

下面是一个支付服务中的一个函数，它决定一笔银行卡支付是否需要人工审核。

```typescript
interface Payment {
  id: string;
  amountCents: number;
  currency: "USD" | "EUR" | "GBP";
  cardCountry: string;
  billingCountry: string;
  customerAgeDays: number;
}

const HIGH_VALUE_THRESHOLD_CENTS = 100_000;
const NEW_CUSTOMER_DAYS = 30;

export function needsManualReview(payment: Payment): boolean {
  const amount = payment.amountCents;
  const cardCountry = payment.cardCountry;
  const billingCountry = payment.billingCountry;
  const countryMismatch = cardCountry !== billingCountry;
  const isHighValue = amount >= HIGH_VALUE_THRESHOLD_CENTS;
  const age = payment.customerAgeDays;
  const isNewCustomer = age < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

这些变量中有一些解释了规则：`countryMismatch`、`isHighValue` 和 `isNewCustomer` 为最后那个表达式所组合的事实命名。其他的变量只是把一个属性复制到一个更短的名称之中（`amount`、`cardCountry`、`billingCountry`、`age`），而 `result` 的存在只是为了被返回。

**第 1 步：内联别名。** 每一个别名都读取 `payment` 的一个属性，而 `payment` 是一个在这个函数中没有任何东西会修改的普通对象。这些读取是纯粹而稳定的，所以用属性访问取代每一处引用，然后删除声明。

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  const result = isHighValue && (countryMismatch || isNewCustomer);
  return result;
}
```

注意 `payment.amountCents` 比 `amount` 更清晰：它带着单位，而别名把单位丢掉了。

**第 2 步：内联返回变量。** `result` 被赋值一次，然后立即被返回。

```typescript
export function needsManualReview(payment: Payment): boolean {
  const countryMismatch = payment.cardCountry !== payment.billingCountry;
  const isHighValue = payment.amountCents >= HIGH_VALUE_THRESHOLD_CENTS;
  const isNewCustomer = payment.customerAgeDays < NEW_CUSTOMER_DAYS;
  return isHighValue && (countryMismatch || isNewCustomer);
}
```

我们就此打住。剩下的三个变量是[提炼变量](../提炼变量/)意义上的解释性变量：每一个都为一个业务上会谈论的事实命名，而内联它们会把那些比较重新塞回到一行密集的代码之中。

```typescript
const flagged = needsManualReview({
  id: "PAY-88123",
  amountCents: 245_000,
  currency: "USD",
  cardCountry: "BR",
  billingCountry: "US",
  customerAgeDays: 400,
});
console.log(flagged); // true: high value with a country mismatch
```

**当内联会成为一个缺陷时。** 考虑同一个服务中的这段代码：

```typescript
interface AuditEvent {
  id: string;
  occurredAt: number;
  paymentId: string;
  action: "authorized" | "captured";
}

declare function auditLog(event: AuditEvent): void;
declare function sendToProcessor(paymentId: string, idempotencyKey: string): Promise<void>;

export async function capture(payment: Payment): Promise<void> {
  const idempotencyKey = crypto.randomUUID();
  const capturedAt = Date.now();
  await sendToProcessor(payment.id, idempotencyKey);
  auditLog({ id: idempotencyKey, occurredAt: capturedAt, paymentId: payment.id, action: "captured" });
}
```

内联 `idempotencyKey` 会生成两个不同的标识符，于是审计记录将不再与发送给支付处理方的请求相匹配，而一次重试将会失去它的[幂等性](https://en.wikipedia.org/wiki/Idempotence)保证。内联 `capturedAt` 会记录网络调用之后、而不是之前的时间。这两个变量看起来都像是候选（单次赋值、简单的表达式），而两者都必须保留。这就是工具无法替你作出的判断。

## 何时使用

- **当这个变量是一个简短而清晰的表达式的别名时。** 把 `order.customerId` 复制到 `customerId` 之中很少会有帮助；属性访问已经为这个值命名了。
- **当一个变量的存在只是为了被立即返回或传递下去时。** `const result = f(); return result;` 多了一行。
- **当一个变量妨碍了提炼函数时。** 内联那些作为参数别名的局部变量，使被提炼的函数需要更少的输入。
- **当这个变量的名称比表达式更糟时。** 一个诸如 `invoice.dueDate < today` 之类的表达式胜过一个名为 `flag` 或 `check` 的变量。
- **当在另一次重构之后进行清理时。** 把逻辑移到别处，常常会留下一个保存着一次只使用一次的调用结果的变量；内联它。
- **当撤销一次没有帮助的提炼变量时。** 如果被提炼出来的名称结果并不比表达式更清晰，就把表达式放回去。

## 何时不使用

- **当表达式有副作用或者是非确定性的时。** 修改状态、读取时钟、生成随机值或者执行输入输出的调用，必须恰好运行一次，并且在它们以前运行的地方运行。
- **当输入在声明与使用之间会改变时。** 在一次修改之前拍下的快照，与在修改之后读取的表达式是不同的值。
- **当这个变量为一个有意义的事实命名时。** 如果这个名称陈述了一个业务概念（`isOverdue`、`remainingCapacity`），那它就在做事情。保留它，或者用[以查询取代临时变量](../以查询取代临时变量/)把它提升为一个函数。
- **当表达式代价高昂并且被使用了好几次时。** 把一次数据库查找或一次大型计算内联到一个循环体之中，会让它的成本成倍增加。保留这个变量，或者有意识地进行记忆化。
- **当这个变量被赋值了不止一次时。** 只有对于单次赋值，内联才是安全的。如果这个变量有好几个角色，就先使用[拆分变量](../拆分变量/)。
- **当这个变量保存的是 `await` 的结果时。** 内联一个被等待的值，会改变异步工作发生的时机和次数。

## 逆向重构

[提炼变量](../提炼变量/)是它的逆操作。它取出一个表达式，并用一个局部变量为它命名。两者常常前后接连使用：提炼变量以理解一个纠缠的表达式，然后一旦结构变得清晰，就内联那些结果证明是噪声的变量。

## 相关模式

- [提炼变量](../提炼变量/)：逆操作；用一个局部变量为一个表达式命名。
- [内联函数](../内联函数/)：函数层面上的同一种手法，用于一个函数体和它的名称一样清晰的函数。
- [以查询取代临时变量](../以查询取代临时变量/)：通过把一个临时变量变成一次函数调用来移除它；当这个名称值得保留和共享时，优先使用它。
- [拆分变量](../拆分变量/)：解开一个有着好几次赋值的变量，使每一个都可以被内联或重命名。
- [提炼函数](../提炼函数/)：内联局部变量常常会让提炼成为可能。
- [神秘命名](../神秘命名/)：含糊的变量名是一个应当内联或重命名的强烈信号。
- [过长函数](../过长函数/)：过长的函数会积累阻碍分解的局部变量。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章把内联变量与提炼变量放在一起介绍。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Inline Variable”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/inlineVariable.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的“Inline Temp”条目。
- Kent Beck，*Tidy First? A Personal Exercise in Empirical Software Design*，O'Reilly Media，2023 年。小的、可逆的整理手法，以及每一种都可以朝任一方向进行的观点。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 10 章“General Issues in Using Variables”，关于作用域、持久性以及让每一个变量只用于一个目的。
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。对使重构保持行为不变的前置条件的早期形式化论述。
- Visual Studio Code 文档，“Refactoring”。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Referential transparency”，使一个表达式可以被安全地内联的性质。<https://en.wikipedia.org/wiki/Referential_transparency>
