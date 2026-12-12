---
title: 改变函数声明
slug: 改变函数声明
category: refactorings
kind: refactoring
summary: 修改一个函数的名称、参数或参数顺序，并更新每一个调用方，使声明说出这个函数做的是什么，并要求它所需要的东西。
aliases:
  - 改变函数声明
  - 函数改名
  - 方法改名
  - 添加参数
  - 移除参数
  - 修改签名
  - Rename Function
  - Rename Method
  - Add Parameter
  - Remove Parameter
  - Change Signature
tags:
  - refactoring
  - functions
  - naming
  - apis
related:
  - 变量改名
  - 字段改名
  - 引入参数对象
  - 保持对象完整
  - 以查询取代参数
  - 移除标记参数
  - 内联函数
  - 扩展与收缩
---
# 改变函数声明

## 概要

改变函数声明会改变一个函数向它的调用方展示自己的方式：它的名称、它所接收的参数，或者这些参数的顺序。每一个调用点都会被更新以与之匹配，所以程序的行为保持不变，而它的词汇得到了改进。在 Martin Fowler 的 *Refactoring* 第 1 版中，这是几个独立的条目（Rename Method、Add Parameter、Remove Parameter），而许多工具把它称为 Change Signature（修改签名）。第 2 版把它们合并在了一起，因为它们的做法是相同的，并为那些有着无法一次全部修改的调用方的函数增加了一条迁移路径。

## 动机

函数声明是一个系统的关节。读者根据一个函数的名称来决定是否打开它，而调用方根据它的参数列表来决定传递什么。当其中任何一个出错时，代价就会扩散到每一个调用方：人们误读了这个函数做的是什么，传递了它并不需要的值，或者绕开它行事。

**名称。** 给一个函数命名的最佳时机，是在你理解了它之后，而这常常是在你编写它很久之后。一个名为 `calc` 或 `process` 的函数迫使每一位读者都要打开它。一个名为 `lateFeeCents` 的函数则不会。Fowler 的建议是写一条描述这个函数用途的注释，然后把这条注释变成名称。如果你发现自己在一个拉取请求中解释一个函数，那么这段解释很可能就是它应该拥有的名称。

**参数。** 参数列表决定了一个函数需要什么样的上下文，因而也决定了它可以在哪里被使用：

- **移除一个**函数不再使用的**参数**，会切断一个依赖，并让调用方不再白白地构建一个值。
- **添加一个参数**，可以让一个函数使用一个它以前要通过一个全局变量或一个硬编码的常量才能拿到的值，这使它变得可测试、可复用。
- **收窄一个参数**，从一个完整的对象收窄到它实际读取的那一个字段（例如从 `Account` 收窄到 `daysOverdue`），会让这个函数与那个对象的形状解耦，使它可以从拥有一个数字、却没有账户的代码中被调用。相反的手法，即传递整个对象而不是几个字段，是[保持对象完整](../保持对象完整/)，而在两者之间进行选择是一个真正的设计决策，而不是一条规则。
- **重新排列参数**可以让相关的函数保持一致，不过在 TypeScript 中，对两个同类型的参数重新排序是一个编译器无法捕捉的陷阱。

对于参数，并不存在一个永远正确的答案。Fowler 强调，随着你对领域的理解，你应当预料到自己会改变主意，而能够自如地进行这项重构，正是让你可以这样做的原因。

改变函数声明是一个家族的枢纽。好几种更具体的重构手法是它的特例或近亲：[引入参数对象](../引入参数对象/)取代一组总是一起出现的参数，[移除标记参数](../移除标记参数/)拆分一个由布尔值控制的函数，[以查询取代参数](../以查询取代参数/)去掉一个函数可以自己算出来的参数，而[函数参数化](../函数参数化/)通过添加一个参数来合并近乎重复的函数。当其中某一种适用时，就使用它；对于改名以及简单的添加或移除，则求助于朴素的改变函数声明。要重命名一个变量或一个记录字段而不是一个函数，参见[变量改名](../变量改名/)和[字段改名](../字段改名/)。

## 做法

Fowler 描述了两种步骤。当你可以一次性修改声明和每一个调用方时，使用简单的那一种。当有许多调用方、调用方位于其他代码仓库或团队之中、或者修改复杂到你想要小步进行时，使用迁移的那一种。

**简单做法**

1. **如果你要移除一个参数，确保函数体没有使用它。** 还要检查重写和接口实现：一个在这里没有被使用的参数，可能会被另一个实现使用。
2. **把声明修改**为新的名称或参数列表。
3. **找到**对旧声明的**每一处引用**，并更新它。在 TypeScript 中，类型检查器会找到元数或实参类型错误的调用点，而“Rename Symbol”（在 Visual Studio Code 中按 F2）会重命名整个项目中的每一处语义引用。
4. **测试。**

一次只做一处修改：改名，然后测试；添加一个参数，然后测试。把它们合在一起做，正是错误溜进来的方式。

**迁移做法**

1. **如果需要，就重构函数体**，使你想要保留的部分容易被提炼出来。
2. **对整个函数体使用[提炼函数](../提炼函数/)**，以创建带有新名称和新参数的新函数。如果新名称与旧名称冲突，就使用一个临时名称。
3. **让旧函数委托**给新函数，并根据需要调整实参。如果新函数需要一个旧函数所没有的参数，就由旧函数提供一个合理的值。
4. **测试。**
5. **把旧函数标记为已弃用**，使工具会标记出剩下的使用之处。在 TypeScript 中，一个 `@deprecated` JSDoc 标签会让编辑器给对它的调用加上删除线。
6. **一次迁移一个调用方**，每一次之后都进行测试。每一次迁移都是一次小的、独立的提交。
7. **当不再有任何调用方时，使用[内联函数](../内联函数/)**，或者直接删除旧函数。如果你使用了一个临时名称，就把新函数重命名为最终的名称。

对于一个已发布的 API，第 5 到第 7 步可能需要好几个月，并跨越多个版本。这是[扩展与收缩](../扩展与收缩/)在函数层面上的形式：添加新的形态，把客户端迁移过去，然后移除旧的形态。把它与一项明确的[API 弃用](../api-弃用/)策略搭配使用，而对于破坏性的移除，则搭配[API 版本控制](../api-版本控制/)，或者按照[语义化版本](https://en.wikipedia.org/wiki/Software_versioning)提升主版本号。

## 示例

一个订阅产品中的计费模块导出了这个函数。它被开票、催收作业以及渲染提醒邮件的代码所调用。

```typescript
export interface Account {
  id: string;
  ownerEmail: string;
  balanceCents: number;
  daysOverdue: number;
  plan: "starter" | "team" | "enterprise";
}

/** Returns the fee. */
export function fee(account: Account, applyCap: boolean): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return applyCap ? Math.min(raw, 5_000) : raw;
}

// invoicing.ts
const invoiceFee = fee(account, true);

// collections.ts
const collectionsFee = fee(account, true);

// reminder-email.ts, which only knows a balance and a day count from the email job's payload
const previewFee = fee(
  { id: "", ownerEmail: "", plan: "starter", balanceCents: payload.balanceCents, daysOverdue: payload.daysOverdue },
  true,
);
```

有三个问题是显而易见的。名称 `fee` 没有说明是哪一种费用。`Account` 参数迫使邮件代码只是为了传递两个数字而捏造出一个账户。而每一个调用方都为 `applyCap` 传递 `true`；没有人使用不设上限的那条路径，它现在已经是死代码了。

**第 1 步：移除未使用的标志（简单做法）。** 所有的调用方都在这个代码仓库之中，所以在一次提交中修改声明和每一次调用。移除这个参数意味着删除不设上限的那个分支。搜索确认没有任何调用方传递 `false`，所以这是安全的。

```typescript
export function fee(account: Account): number {
  if (account.daysOverdue <= 0) return 0;
  const raw = Math.round(account.balanceCents * 0.015) + 500;
  return Math.min(raw, 5_000);
}
```

**第 2 步：重命名并收窄参数（迁移做法）。** 假设另一个由别的团队所拥有的分析包也导入了 `fee`。你无法在同一次提交中修改他们的代码，所以要进行迁移。把函数体提炼为一个带有你想要的名称和参数的新函数，并让旧函数委托给它。

```typescript
const LATE_FEE_RATE = 0.015;
const LATE_FEE_FLAT_CENTS = 500;
const LATE_FEE_CAP_CENTS = 5_000;

/** Late fee in cents for an overdue balance; zero when nothing is overdue. */
export function lateFeeCents(balanceCents: number, daysOverdue: number): number {
  if (daysOverdue <= 0) return 0;
  const raw = Math.round(balanceCents * LATE_FEE_RATE) + LATE_FEE_FLAT_CENTS;
  return Math.min(raw, LATE_FEE_CAP_CENTS);
}

/** @deprecated Use lateFeeCents(balanceCents, daysOverdue). Will be removed in billing 4.0. */
export function fee(account: Account): number {
  return lateFeeCents(account.balanceCents, account.daysOverdue);
}
```

运行测试。对于任何调用方来说都没有任何变化，而编辑器现在会给每一次对 `fee` 的调用画上删除线。

**第 3 步：一次迁移一个调用方。**

```typescript
// invoicing.ts
const invoiceFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// collections.ts
const collectionsFee = lateFeeCents(account.balanceCents, account.daysOverdue);

// reminder-email.ts: no fake account any more
const previewFee = lateFeeCents(payload.balanceCents, payload.daysOverdue);
```

邮件代码说明了收窄为什么有帮助：它原来就有两个数字，而现在传递的就是两个数字。

**第 4 步：移除旧函数。** 一旦分析团队完成了迁移，并且弃用期已经过去，就在下一个主版本中删除 `fee`。

```typescript
console.log(lateFeeCents(120_000, 12)); // 2300
console.log(lateFeeCents(900_000, 45)); // 5000, capped
console.log(lateFeeCents(120_000, 0)); // 0
```

**一点关于 TypeScript 的提醒。** 新的签名接收两个 `number` 参数，而一个把它们调换了位置的调用方，`lateFeeCents(account.daysOverdue, account.balanceCents)`，仍然能够编译通过。如果在你的代码库中这个风险是真实存在的，就考虑使用一个单一的选项对象（`lateFeeCents({ balanceCents, daysOverdue })`），这就是[引入参数对象](../引入参数对象/)，或者为分和天使用不同的类型，这就是[以对象取代基本类型](../以对象取代基本类型/)。让签名难以被误用，是把声明做对的一部分。

## 何时使用

- **当一个函数的名称没有描述它做的是什么时。** 如果调用方需要阅读函数体才能知道 `handle`、`process` 或 `doIt` 做的是什么，就重命名它。
- **当一个参数不再被使用时。** 移除它，使调用方不再白白地计算值，并使依赖消失。
- **当一个函数伸手去拿某个本应被提供给它的东西时。** 添加一个参数，而不是读取一个全局变量、一个单例或者时钟，使这个函数变得可测试。
- **当一个函数接收一个完整的对象、却只读取一两个字段时**，而缺少这个对象的调用方又想要使用它。
- **当相关的函数以不一致的顺序接收它们的参数时**，而调用方总是把它们弄混。
- **当领域词汇已经改变时。** 如果业务部门现在说的是“subscription”（订阅），而代码说的是“plan”（套餐），就重命名这些函数，使代码与交谈使用同样的词语。参见[通用语言](../通用语言/)。

## 何时不使用

- **当一种更具体的重构手法适用时。** 一组总是一起出现的参数需要[引入参数对象](../引入参数对象/)；一个选择行为的布尔值需要[移除标记参数](../移除标记参数/)。
- **当这个函数是一个公共 API、而你又没有迁移路径时。** 重命名一个库中被导出的函数会破坏每一个使用者。使用带有一段弃用期的迁移做法，或者保留它，并添加一个名称更好的别名。
- **当调用方是被动态地访问到的时。** 通过反射、基于字符串的分派、配置文件、路由表或远程过程调用按名称调用的函数，对于“查找引用”来说是不可见的。一次改名可能编译得干干净净，却在生产环境中失败。
- **当你收窄的是一个很可能会再次变宽的参数时。** 如果一个函数今天读取一个对象的一个字段，而下一个功能显然还需要另外三个，就保留这个对象。
- **当修改把重构与行为变更混在一起时。** 移除一个某个调用方仍然依赖的参数，是一次行为变更。先把行为确定下来，作为一次带有它自己的测试的独立提交。
- **当名称只是不同、而不是更好时。** 改名会耗费评审者的注意力，并搅乱历史记录。当新名称携带了更多的信息时再改名，而不是为了迎合个人的口味。

## 逆向重构

改变函数声明是它自己的逆操作：任何改名或参数修改，都可以通过用旧的声明再次应用它来撤销。那些更具体的近亲有着具名的逆操作，例如[以查询取代参数](../以查询取代参数/)与[以参数取代查询](../以参数取代查询/)，以及[函数参数化](../函数参数化/)与[移除标记参数](../移除标记参数/)。

## 相关模式

- [变量改名](../变量改名/)和[字段改名](../字段改名/)：针对变量和记录字段的同一种命名手法。
- [引入参数对象](../引入参数对象/)：用一个对象取代一团参数。
- [保持对象完整](../保持对象完整/)：传递一个完整的对象而不是它的几个字段，与收窄相反。
- [以查询取代参数](../以查询取代参数/)：移除一个函数可以自己计算出来的参数。
- [移除标记参数](../移除标记参数/)：拆分一个由一个布尔参数控制的函数。
- [内联函数](../内联函数/)：在一次迁移的最后移除起委托作用的包装器。
- [扩展与收缩](../扩展与收缩/)：迁移做法背后的一般策略。
- [API 弃用](../api-弃用/)：让一个外部调用方在使用的旧声明退役的策略层面。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了改变函数声明及其简单做法和迁移做法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Change Function Declaration”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/changeFunctionDeclaration.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。独立的“Rename Method”、“Add Parameter”和“Remove Parameter”条目。
- Danilo Sato，“ParallelChange”，martinfowler.com，2014 年。修改一个接口的扩展、迁移、收缩方法。<https://martinfowler.com/bliki/ParallelChange.html>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 51 条“Design method signatures carefully”，关于命名以及避免很长的同类型参数列表。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 3 章“Functions”，关于函数参数和标记参数。
- TypeScript 文档，“JSDoc Reference”，包括 `@deprecated` 标签。<https://www.typescriptlang.org/docs/handbook/jsdoc-supported-types.html>
- Tom Preston-Werner，“Semantic Versioning 2.0.0”。<https://semver.org/>
- Visual Studio Code 文档，“Refactoring”，包括 Rename Symbol。<https://code.visualstudio.com/docs/editing/refactoring>
