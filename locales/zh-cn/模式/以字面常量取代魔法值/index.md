---
title: 以字面常量取代魔法值
slug: 以字面常量取代魔法值
category: refactorings
kind: refactoring
summary: 用一个命名良好的常量（或者一组有类型的常量）取代代码中一个未加解释的数字或字符串，为它命名，使读者看到它的含义，而修改只发生在一个地方。
aliases:
  - 以字面常量取代魔法数
  - 以符号常量取代魔法数
  - Replace Magic Number with Symbolic Constant
  - Replace Magic Number
tags:
  - refactoring
  - readability
  - constants
  - naming
related:
  - 魔法数字
  - 提炼变量
  - 以对象取代基本类型
  - 基本类型偏执
  - 重复代码
  - 内联变量
  - 变量改名
  - 霰弹式修改
---
# 以字面常量取代魔法值

## 概要

以字面常量取代魔法数取出代码中一个含义并不明显的字面值，例如 `14`、`0.0725` 或 `"PD"`，并用一个说出这个值是做什么用的具名[常量](https://en.wikipedia.org/wiki/Constant_(computer_programming))取代它。在 Martin Fowler 的 *Refactoring* 第 1 版中，这一手法被称为 Replace Magic Number with Symbolic Constant（以符号常量取代魔法数）；第 2 版把它重新命名为 Replace Magic Literal，因为字符串、日期和状态码会造成与数字同样的麻烦。它是[魔法数字](../魔法数字/)异味的标准疗法，也是你能做的最廉价的重构之一。

## 动机

一个[魔法数](https://en.wikipedia.org/wiki/Magic_number_(programming))是一个承载着代码并未陈述的含义的字面值。当你读到 `if (daysOverdue > 14)` 时，你知道这个比较，却不知道这条规则。14 是一张逾期发票的宽限期吗？一次试用的时长？一个因国家而异的法定限制？作者知道；读者则不得不去猜测、询问，或者搜索提交历史。

为这个值命名一次性地解决了三个问题：

- **它陈述了意图。** `daysOverdue > PAYMENT_GRACE_PERIOD_DAYS` 读起来就是一条业务规则。读者不再需要从一个光秃秃的数字中逆向推导出含义。
- **它消除了隐藏的重复。** 同一个 14 通常会出现在好几个地方：催收作业、提醒邮件、账户状态页面。当业务部门把宽限期改为 10 天时，你只需修改一行，而不是在代码库中搜寻每一个 14，并判断哪些是宽限期、哪些是别的东西。分散的字面值是一种不显眼的[重复代码](../重复代码/)，而修改它们是[霰弹式修改](../霰弹式修改/)的一个经典案例。
- **它把值相同、含义不同的东西分开了。** 两个值相同、含义却不同的字面值是危险的情况。如果宽限期和“草稿发票保留天数”今天都是 14，那么一次全局的搜索替换明天就会破坏其中一个。两个值相同的具名常量会让这两种含义保持分开。

字符串应当得到与数字同样的关注。诸如 `"PD"` 和 `"ACT"` 之类的状态码、头部名称、事件类型以及功能开关的键，都是魔法字面值。其中一个的笔误（`"past_due"` 与 `"pastDue"`）可以顺利通过编译，然后在运行时悄无声息地失败。在 TypeScript 中，用一个常量对象和一个字面量联合类型取代那些字符串，会把笔误变成一个编译错误，这比单纯的可读性提升是一个更大的收获。

并不是每一个字面值都是魔法的。作为求和起点的 `0`、作为增量的 `1`、百分比计算中的 `100`，以及写成一个表达式的 `24 * 60 * 60 * 1000`，在上下文中通常都是清晰的。Fowler 自己在第 2 版中的建议是，当字面值的含义并不明显时才应用这项重构，而让众所周知的值保持原样。一个名为 `ONE` 或 `ZERO` 的常量没有增加任何东西。

## 做法

1. **找到一个含义并不明显的字面值。** 阅读周围的代码，并判断这个值在领域中代表着什么。如果你无法用几个词说出来，就在为它命名之前去问一问：一个错误的名称比一个光秃秃的数字更糟糕。
2. **声明一个名称陈述含义而不是值的常量。** `PAYMENT_GRACE_PERIOD_DAYS = 14`，而绝不是 `FOURTEEN = 14`。当单位有歧义时（天、分、毫秒、百分比），在名称或类型中包含单位。
3. **选择常量所在的位置。** 把它放在拥有这条规则的代码旁边：使用它的那个文件中的模块作用域，当好几个模块共享它时放在一个领域模块之中，或者当这个值确实因环境而异时放在配置之中。只有当另一个模块需要它时才导出它。
4. **取代含义相同的每一处出现。** 搜索这个字面值，并检查每一个搜索结果。只取代那些含义相同的；让其他的保持原样，或者给它们各自的常量。
5. **在每一次替换或者每一小组替换之后，编译并运行测试。**
6. **对于一族相关的字符串字面值，引入一个有类型的集合。** 在 TypeScript 中，一个声明为 `as const` 的对象加上一个派生出来的联合类型（或者单独一个字符串联合类型），会为状态码和事件名称提供自动补全和编译时检查。
7. **考虑一个更强的手法。** 如果这个字面值总是伴随着行为（格式化、验证、单位之间的转换），那么一个常量只是第一步。接着进行[以对象取代基本类型](../以对象取代基本类型/)。

## 示例

一个订阅计费服务决定如何处理未付款的发票。规则是正确的，而编写它们的人已经离开了。

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: string;
}

export function assessInvoice(invoice: Invoice, now: Date): { status: string; feeCents: number } {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);

  if (invoice.status === "PD" || daysOverdue <= 14) {
    return { status: invoice.status, feeCents: 0 };
  }
  if (daysOverdue > 60) {
    return { status: "SUSP", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
  }
  return { status: "OVD", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);
  return invoice.status === "OVD" && daysOverdue % 7 === 0 && daysOverdue <= 60;
}
```

数一数一位新读者会有多少个问题。86,400,000 是什么？`"PD"`、`"SUSP"` 和 `"OVD"` 代表什么，`status` 还可以保存哪些其他的值？0.015 是一个滞纳金费率、一项税，还是一笔支付处理商的附加费？5,000 分是费用的一个上限吗，它在两个分支中是同一条规则吗？`shouldSendReminder` 中的 60 与 `assessInvoice` 中的 60 是同一个 60 吗，以至于修改其中一个就需要修改另一个？

**第 1 步：按含义为数字命名。** 每一个常量都放在模块作用域中，名称中带有单位。

```typescript
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PAYMENT_GRACE_PERIOD_DAYS = 14;
const SUSPENSION_THRESHOLD_DAYS = 60;
const REMINDER_INTERVAL_DAYS = 7;

const LATE_FEE_RATE = 0.015; // 1.5% of the invoice amount
const LATE_FEE_CAP_CENTS = 5_000;
```

`MS_PER_DAY` 被有意地写成了一个表达式：算术运算解释了它自身，而名称解释了你为什么需要它。暂停服务的阈值和提醒的截止点最终被证明是同一条规则（一旦账户被暂停就停止提醒），所以这两处使用现在共享一个常量。如果它们是碰巧共享了值 60 的不同规则，它们就会得到两个常量。

**第 2 步：用一个有类型的集合取代状态字符串。** 这正是 TypeScript 给你回报的地方。光秃秃的 `string` 类型会放过任何值；一个字面量联合类型则不会。

```typescript
export const InvoiceStatus = {
  Open: "OPEN",
  Paid: "PD",
  Overdue: "OVD",
  Suspended: "SUSP",
} as const;

export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];
```

存储的值（`"PD"`、`"OVD"`）保持不变，因为一个数据库列或者一个外部 API 很可能依赖于它们。只有代码获得了名称。一个带有派生联合类型的 `const` 对象，是 TypeScript [枚举](https://www.typescriptlang.org/docs/handbook/enums.html)的一种常见替代方案：它没有额外的运行时语义，可以与 `isolatedModules` 以及类型剥离工具一起工作，而联合类型会在编译时拒绝笔误。

**之后。** 规则现在读起来就是规则。

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: InvoiceStatus;
}

function daysOverdue(invoice: Invoice, now: Date): number {
  return Math.floor((now.getTime() - invoice.dueDate.getTime()) / MS_PER_DAY);
}

function lateFeeCents(invoice: Invoice): number {
  return Math.min(Math.round(invoice.amountCents * LATE_FEE_RATE), LATE_FEE_CAP_CENTS);
}

export function assessInvoice(
  invoice: Invoice,
  now: Date,
): { status: InvoiceStatus; feeCents: number } {
  const overdue = daysOverdue(invoice, now);

  if (invoice.status === InvoiceStatus.Paid || overdue <= PAYMENT_GRACE_PERIOD_DAYS) {
    return { status: invoice.status, feeCents: 0 };
  }
  const status = overdue > SUSPENSION_THRESHOLD_DAYS ? InvoiceStatus.Suspended : InvoiceStatus.Overdue;
  return { status, feeCents: lateFeeCents(invoice) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const overdue = daysOverdue(invoice, now);
  return (
    invoice.status === InvoiceStatus.Overdue &&
    overdue % REMINDER_INTERVAL_DAYS === 0 &&
    overdue <= SUSPENSION_THRESHOLD_DAYS
  );
}
```

以及用法：

```typescript
const result = assessInvoice(
  {
    id: "INV-2209",
    accountId: "acct_481",
    amountCents: 129_900,
    dueDate: new Date("2026-09-01T00:00:00Z"),
    status: InvoiceStatus.Open,
  },
  new Date("2026-10-15T00:00:00Z"),
);
console.log(result); // { status: "OVD", feeCents: 1949 }

// assessInvoice({ ...invoice, status: "OVERDUE" }, now);
// Error: Type '"OVERDUE"' is not assignable to type 'InvoiceStatus'.
```

注意这项重构还暴露出了重复（费用公式和天数计算），随后[提炼函数](../提炼函数/)消除了它们。这是很典型的：一旦值有了名称，它们周围的结构就变得可见了。

一个代码检查工具可以把新的魔法数挡在门外。ESLint 的 `no-magic-numbers` 规则及其 typescript-eslint 扩展会标记出允许列表之外的数字字面值。配合一个简短的允许列表（`0`、`1`、`-1`、`100`）使用它们，并忽略测试文件，否则这条规则产生的噪声会多于价值。

## 何时使用

- **当读者不得不问“这个数字是什么？”时。** 如果理解一个字面值需要一条注释、一次搜索或者向一位同事提问，就为它命名。
- **当同一个含义相同的值出现在不止一个地方时。** 一个常量会把一次跨越多个文件的修改变成一次只修改一行的修改。
- **当相等的字面值意味着不同的东西时。** 给每一种含义它自己的常量，使修改一条规则不会破坏另一条。
- **当一个字符串字面值充当一个代码或键时。** 状态码、事件名称、角色名称和缓存键，都能从一组编译器可以检查的有类型的常量中获益。
- **当单位有歧义时。** `timeout: 30` 可能是秒，也可能是毫秒。`REQUEST_TIMEOUT_MS = 30_000` 则不可能有歧义。

## 何时不使用

- **当字面值不言自明时。** `items.length === 0`、`index + 1`、`percent / 100` 和 `Math.PI * 2` 都不需要名称。一个名为 `ZERO` 的常量是噪声。
- **当你能找到的唯一名称只是在复述这个值时。** `const SIXTY = 60` 或 `const DEFAULT_VALUE = 60` 隐藏了字面值，却没有解释它。先弄清楚这个值意味着什么。
- **在测试中，对于示例数据。** 在一个测试中，内联的 `amountCents: 129_900` 比隐藏在一个常量背后更清晰，因为读者想要在预期输出的旁边看到实际的输入。只有当测试值编码了一条规则（你围绕着进行测试的那个阈值）时，才为它们命名。
- **当这个值确实是配置时。** 一个因环境或客户而异的值，属于配置或数据库，而不属于一个常量。只有对于那些随着代码发布而改变的值，常量才是正确的一步。
- **当这个字面值需要的是行为、而不是一个名称时。** 如果一个货币代码或一个百分比的每一处使用都还会格式化、验证或转换它，那么一个常量只是把问题挪了个地方。使用[以对象取代基本类型](../以对象取代基本类型/)，并参见[基本类型偏执](../基本类型偏执/)。
- **当常量会位于离它唯一的使用之处很远的地方时。** 一个只在单个函数中使用的一次性值，可以是一个命名良好的局部变量（参见[提炼变量](../提炼变量/)），而不是一个位于没有人负责的共享 `constants.ts` 文件之中的模块级别导出。

关于那个 `constants.ts` 文件，要说一句：一个保存着系统中每一个常量的单一模块，是机械地应用这项重构的一个常见结果。它按照种类（它们都是常量）而不是按照含义来组织值，所以它会耦合不相关的功能，并且没有给出每一个值归谁负责的任何提示。让常量与表达了它们的规则的代码放在一起。

## 逆向重构

没有命名的逆操作，但内联一个常量有时是正确的。如果一个常量的名称没有增加任何东西（`MAX_RETRIES_THREE = 3`），或者如果它只有一处使用、而上下文让值变得显而易见，就用它的字面值取代这个常量，就像[内联变量](../内联变量/)移除一个不物有所值的局部变量那样。如果一个常量的名称只是不够清晰，[变量改名](../变量改名/)是更好的手法。

## 相关模式

- [魔法数字](../魔法数字/)：这项重构所消除的代码异味。
- [提炼变量](../提炼变量/)：局部作用域中的兄弟手法；为一个函数内部的一个表达式命名，而不是为一个在整个模块中共享的值命名。
- [以对象取代基本类型](../以对象取代基本类型/)：当一个具名的值还需要验证、格式化或算术规则时的下一步。
- [基本类型偏执](../基本类型偏执/)：用原始的数字和字符串表示领域概念这种更宽泛的异味。
- [重复代码](../重复代码/)：重复的字面值是一种被文本搜索所隐藏的重复。
- [霰弹式修改](../霰弹式修改/)：修改一个未命名的、重复出现的值时的感受。
- [内联变量](../内联变量/)：撤销一个名称没有增加任何东西的常量。
- [变量改名](../变量改名/)：修复一个名称只是在复述它的值的常量。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。包含以字面常量取代魔法数，以及只有当字面值的含义并不明显时才应用它的建议。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Magic Literal”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceMagicLiteral.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Magic Number with Symbolic Constant。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 12 章“Fundamental Data Types”讨论了如何避免魔法数和魔法字符串。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。在其启发式规则中列出了“Replace Magic Numbers with Named Constants”。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。DRY（不要重复你自己）原则，分散的字面值违反了它。
- ESLint 文档，“no-magic-numbers”。<https://eslint.org/docs/latest/rules/no-magic-numbers>
- typescript-eslint 文档，“no-magic-numbers”。<https://typescript-eslint.io/rules/no-magic-numbers/>
- TypeScript 手册，“Enums”，包括与 `as const` 对象的比较。<https://www.typescriptlang.org/docs/handbook/enums.html>
- Wikipedia，“Magic number (programming)”。<https://en.wikipedia.org/wiki/Magic_number_(programming)>
