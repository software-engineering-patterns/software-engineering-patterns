---
title: 以命令取代函数
slug: 以命令取代函数
category: refactorings
kind: refactoring
summary: 把一个函数变成一个带有 execute 方法的对象，使它的局部变量变成字段，而逻辑可以被拆分、扩展、撤销，或者在以后运行。
aliases:
  - 以命令取代函数
  - 以函数对象取代函数
  - Replace Method with Method Object
  - Method Object
tags:
  - refactoring
  - functions
  - objects
  - decomposition
related:
  - 以函数取代命令
  - 命令模式
  - 提炼函数
  - 过长函数
  - 函数组合成类
  - 拆分阶段
  - 以查询取代临时变量
  - 闭包
---
# 以命令取代函数

## 概要

以命令取代函数把一个函数搬移到一个它自己的类之中。函数的参数变成构造函数的实参，它的函数体变成一个 `execute` 方法，而它的局部变量可以变成字段。Fowler 把这样的一个对象称为命令。回报是普通函数所缺乏的灵活性：你可以把一个纠缠的函数体拆分成通过字段共享状态的小方法，在子类中覆写步骤，添加诸如撤销之类的操作，并且在一个地方创建命令、在另一个地方运行它。在 *Refactoring* 的第 1 版中，它是 Replace Method with Method Object（以函数对象取代函数），得名于 Kent Beck 的方法对象（Method Object）模式。它的逆操作是[以函数取代命令](../以函数取代命令/)。

## 动机

函数是正确的默认选择。它们很简单，它们可以组合，而且读者可以看到进去和出来的一切。Fowler 明确指出，只有当你需要某种函数无法给你的东西时，你才应该求助于一个命令。不过，那些需求是真实存在的：

- **一个抗拒[提炼函数](../提炼函数/)的长函数。** 一个函数难以拆分的通常原因，是它的各个片段读写着许多共享的局部变量。每一次提炼都会需要五个参数和三个返回值。在一个命令中，那些局部变量变成了字段，而每一个被提炼出来的方法都可以读取和更新它们，而无需传递任何东西。这是 Beck 在 *Smalltalk Best Practice Patterns* 中提出方法对象模式的最初理由。
- **互补的操作。** 一个命令可以在 `execute` 之外携带一个 `undo`，保存撤销它自己所需的数据，或者报告进度。一个函数没有地方保存那些东西。
- **一个与调用相分离的生命周期。** 你可以在一个地方构建一个命令，验证它，把它放进一个队列，记录它，然后在以后或在别处执行它。在那之前，参数一直待在字段之中。
- **通过继承进行定制。** 步骤变成了子类可以覆写的方法，这就是模板方法模式的形态。
- **更丰富的配置。** 一个命令可以在运行之前通过 setter 或一个构建器接收可选的设置，而一个函数则会需要一个越来越长的可选参数列表。

### 这项重构与命令模式

来自四人帮一书的[命令模式](../命令模式/)设计模式，其存在是为了把触发一个请求的对象与执行它的对象解耦：菜单项、撤销栈、作业队列、宏录制。那些命令通常共享一个诸如 `execute(): void` 之类的接口，使一个调用者可以一视同仁地对待它们。

以命令取代函数借用了这种形态，但它的目标常常更窄。在大多数时候，你应用它是为了得到取代局部变量的字段，以便你可以分解一个困难的函数。可能只有一个调用点，没有调用者，也没有撤销。由此产生的对象有时被称为方法对象或函数对象，以便把它与一个完整的命令模式参与者区分开来。一旦你有了这个对象，把它发展成一个真正的命令模式（添加一个共享接口、一个队列或撤销）只是一小步，但你不必迈出这一步。

在 JavaScript 和 TypeScript 中，[闭包](../闭包/)给了你第三种选择。一个返回由闭包了共享变量的内部函数组成的对象的函数，也可以解决共享局部变量的问题。当步骤很多时，类往往会更清晰，而且它们把状态呈现在一份字段列表之中。

## 做法

1. **为这个函数创建一个空的类。** 以函数的名称或者以它所计算的东西为它命名，例如 `CommissionCalculation` 或 `CommissionCalculator`。
2. **使用[搬移函数](../搬移函数/)把函数搬移到类之中。** 把原函数作为一个转发函数保留到最后，使调用方暂时不需要修改。按照你的团队对命令所使用的惯例为方法命名：`execute`、`run`、`call`，或者某个领域特定的名称，例如 `calculate`。
3. **考虑把每一个参数变成一个在构造函数中被设置的字段。** 每一个步骤都需要的参数属于构造函数。如果命令是要先被配置、然后再被执行的，就只在构造函数中保留必需的数据。
4. **运行测试。** 行为没有改变；只是形态改变了。
5. **在有助于提炼的地方，一次一个地把局部变量变成字段。** 然后对 `execute` 的片段使用[提炼函数](../提炼函数/)，这些片段现在可以直接读写那些字段。每一次提炼之后都运行测试。
6. **对转发函数做出决定。** 如果调用方不应该知道这个类，就保留它；如果它们能从持有命令中获益，就内联它。

把局部变量变成字段，是用明确的数据流换取便利。只对那些好几个被提炼出来的方法都需要的变量这样做。一个只有一个方法使用的字段，应当保持为那个方法内部的一个局部变量。

## 示例

一个销售组织每月支付佣金。这项计算最初很小，多年来不断增加了规则：分层费率、针对新账户的奖金、针对退款的追回，以及一个上限。

```typescript
interface Sale {
  id: string;
  amountCents: number;
  accountIsNew: boolean;
  refundedCents: number;
}

interface CommissionPlan {
  tiers: { upToCents: number; rate: number }[]; // ascending; last tier upToCents = Infinity
  newAccountBonusCents: number;
  capCents: number;
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  let netRevenue = 0;
  let newAccounts = 0;
  let clawback = 0;
  for (const sale of sales) {
    netRevenue += sale.amountCents - sale.refundedCents;
    if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
    if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
  }

  let commission = 0;
  let previousCap = 0;
  for (const tier of plan.tiers) {
    if (netRevenue <= previousCap) break;
    const inTier = Math.min(netRevenue, tier.upToCents) - previousCap;
    commission += inTier * tier.rate;
    previousCap = tier.upToCents;
  }

  commission += newAccounts * plan.newAccountBonusCents;
  commission -= clawback;
  commission = Math.max(0, Math.min(commission, plan.capCents));
  return Math.round(commission);
}
```

薪资团队现在想要一份显示每一个组成部分（分层佣金、奖金、追回以及是否适用了上限）的结算单，使销售代表可以看到他们为什么得到了这些钱。为每一个组成部分提炼函数是很别扭的：`netRevenue`、`newAccounts` 和 `clawback` 由一个循环产生，却在好几个地方被使用。每一个被提炼出来的函数都会需要把其中好几个传进去，而结算单则会需要把它们全部返回出来。

**第 1 到第 4 步：把函数搬移到一个带有转发函数的类之中。**

```typescript
export class CommissionCalculation {
  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): number {
    const { sales, plan } = this;
    let netRevenue = 0;
    let newAccounts = 0;
    let clawback = 0;
    for (const sale of sales) {
      netRevenue += sale.amountCents - sale.refundedCents;
      if (sale.accountIsNew && sale.refundedCents === 0) newAccounts++;
      if (sale.refundedCents > 0 && sale.accountIsNew) clawback += plan.newAccountBonusCents / 2;
    }
    let commission = 0;
    let previousCap = 0;
    for (const tier of plan.tiers) {
      if (netRevenue <= previousCap) break;
      commission += (Math.min(netRevenue, tier.upToCents) - previousCap) * tier.rate;
      previousCap = tier.upToCents;
    }
    commission += newAccounts * plan.newAccountBonusCents - clawback;
    return Math.round(Math.max(0, Math.min(commission, plan.capCents)));
  }
}

export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute();
}
```

**第 5 步：把共享的局部变量变成字段，然后进行提炼。** 各项总额变成了只计算一次的字段；每一条规则都变成了一个读取它们的小方法。

```typescript
export interface CommissionStatement {
  netRevenueCents: number;
  tieredCents: number;
  bonusCents: number;
  clawbackCents: number;
  capped: boolean;
  payoutCents: number;
}

export class CommissionCalculation {
  private netRevenue = 0;
  private newAccounts = 0;
  private clawback = 0;

  constructor(
    private readonly sales: readonly Sale[],
    private readonly plan: CommissionPlan,
  ) {}

  execute(): CommissionStatement {
    this.summarizeSales();
    const tiered = this.tieredCommission();
    const bonus = this.newAccounts * this.plan.newAccountBonusCents;
    const uncapped = tiered + bonus - this.clawback;
    const payout = Math.max(0, Math.min(uncapped, this.plan.capCents));
    return {
      netRevenueCents: this.netRevenue,
      tieredCents: Math.round(tiered),
      bonusCents: bonus,
      clawbackCents: this.clawback,
      capped: uncapped > this.plan.capCents,
      payoutCents: Math.round(payout),
    };
  }

  private summarizeSales(): void {
    for (const sale of this.sales) {
      this.netRevenue += sale.amountCents - sale.refundedCents;
      if (!sale.accountIsNew) continue;
      if (sale.refundedCents === 0) this.newAccounts++;
      else this.clawback += this.plan.newAccountBonusCents / 2;
    }
  }

  protected tieredCommission(): number {
    let commission = 0;
    let floor = 0;
    for (const tier of this.plan.tiers) {
      if (this.netRevenue <= floor) break;
      commission += (Math.min(this.netRevenue, tier.upToCents) - floor) * tier.rate;
      floor = tier.upToCents;
    }
    return commission;
  }
}
```

用法读起来很自然，而旧函数为那些只想要数字的调用方保留着：

```typescript
export function calculateCommission(sales: Sale[], plan: CommissionPlan): number {
  return new CommissionCalculation(sales, plan).execute().payoutCents;
}

const plan: CommissionPlan = {
  tiers: [
    { upToCents: 5_000_000, rate: 0.05 },
    { upToCents: Infinity, rate: 0.08 },
  ],
  newAccountBonusCents: 50_000,
  capCents: 1_500_000,
};

const statement = new CommissionCalculation(marchSales, plan).execute();
console.table(statement);
```

有两个细节让这个版本变得安全。首先，每一个实例的 `execute` 应当只被调用一次，因为 `summarizeSales` 会把结果累加到字段之中。许多团队通过在单个表达式中创建并执行命令来强制做到这一点，就像上面那样，或者用一个在第二次调用时抛出异常的标志进行守护。其次，`tieredCommission` 是 `protected` 的，所以一个 `PartnerCommissionCalculation` 子类可以为渠道合作伙伴覆写分层逻辑，同时复用其他所有东西。在函数版本中，那种变化会需要一个回调参数或一个标记。

尘埃落定之后，检查一下你是否仍然需要这个类。如果唯一的收获是结算单，你现在可能会用[拆分阶段](../拆分阶段/)把工作拆分成一个返回各项总额的纯函数 `summarize(sales)` 和一个纯函数 `commissionFrom(summary, plan)`，然后应用[以函数取代命令](../以函数取代命令/)。命令是这次分解的一个有用的脚手架；它不必成为最终的设计。

## 何时使用

- **当一个长函数因为共享的局部变量而抗拒提炼时。** 把那些局部变量变成字段，让你可以自由地进行提炼。
- **当你需要调用之外的操作时，**例如撤销、进度报告，或者为一份审计日志描述这个动作。
- **当创建和执行发生在不同的时间或地点时。** 排队的作业、计划任务和可重试的操作，都能从一个持有它自己的参数的对象中获益。
- **当步骤需要因子类而异时。** 一个带有可覆写步骤的命令，在没有标记参数的情况下支持各种变化。
- **当函数有许多可选的设置时。** 在执行一个命令之前配置它，可能会比十几个可选参数更清晰。

## 何时不使用

- **当一个函数就足够了时。** 大多数函数不需要成为对象。一个命令会增加一个类、一个构造函数、可变的字段，以及一条“只执行一次”的规则。Fowler 建议默认使用函数，只有当命令的额外能力足以抵偿那份复杂性时才使用命令。
- **当共享的状态可以改为作为一条小记录来传递时。** 如果抗拒提炼的局部变量是两三个一起计算出来的值，就提炼一个把它们作为一个对象返回的函数，或者应用[拆分阶段](../拆分阶段/)。这能让数据流保持明确。
- **当是好几个函数共享数据、而不是一个函数共享局部变量时。** 那是[函数组合成类](../函数组合成类/)：一个把针对共同数据的相关操作组织在一起的类，而不是一项被变成了一个对象的操作。
- **当你想要并发安全、而命令会被共享时。** 一个把中间结果存储在字段之中的命令，被执行两次或被并发执行都是不安全的。每一次执行都创建一个新的实例。
- **当语言提供了一个你已经在使用的更轻量的工具时。** 在函数式风格的 TypeScript 代码中，一个闭包或者一个由纯函数组成的小模块，可能会以更少的繁文缛节表达出同样的分解。

## 逆向重构

[以函数取代命令](../以函数取代命令/)是它的逆操作。当一个命令的额外能力不再被使用时应用它：它只有一个调用方，立即执行，没有撤销，也没有被子类化。把它折叠回一个函数，会移除类、字段以及“恰好调用一次 execute”的规则。许多命令类在它们所促成的分解被进一步简化之后，就以这种方式结束了它们的生命。

## 相关模式

- [以函数取代命令](../以函数取代命令/)：逆操作；折叠一个不再需要成为对象的命令。
- [命令模式](../命令模式/)：这项重构为之提供原材料的设计模式；添加一个共享接口、一个调用者和撤销，就能到达那里。
- [提炼函数](../提炼函数/)：一旦局部变量变成了字段，这项重构最常促成的重构。
- [过长函数](../过长函数/)：通常会促使进行这项修改的代码异味。
- [函数组合成类](../函数组合成类/)：围绕共享数据把好几个函数组织在一起；这项重构则把一个函数变成一个对象。
- [拆分阶段](../拆分阶段/)：一种通过在阶段之间传递一个中间数据结构来让数据流保持明确的替代方案。
- [以查询取代临时变量](../以查询取代临时变量/)：把临时变量变成方法，这在一个命令内部效果尤其好。
- [闭包](../闭包/)：在没有类的情况下，在内部函数之间共享状态的函数式方式。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”介绍了以命令取代函数及其逆操作以函数取代命令。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Function with Command”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Replace Method with Method Object。
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。方法对象模式，这项重构的来源。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。命令模式和模板方法模式。
- Alexander Shvets，“Replace Method with Method Object”，Refactoring.Guru。<https://refactoring.guru/replace-method-with-method-object>
- Wikipedia，“Command pattern”。<https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia，“Function object”。<https://en.wikipedia.org/wiki/Function_object>
