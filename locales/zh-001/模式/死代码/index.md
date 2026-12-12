---
title: 死代码
slug: 死代码
category: code-smells
kind: code-smell
summary: 永远不可能运行、或者其结果无人使用的代码，被保留在代码库中，耗费阅读、测试和维护的时间，却什么也没有交付。
aliases:
  - 死代码
  - 未使用的代码
  - 不可达代码
  - 僵尸代码
  - Unused Code
  - Unreachable Code
  - Zombie Code
tags:
  - maintainability
  - refactoring
  - code-quality
  - cleanup
related:
  - 移除死代码
  - 熔岩流
  - 夸夸其谈通用性
  - 船锚
  - 功能开关
  - 注释
  - 冗赘的元素
  - 你不会需要它
---
# 死代码

## 概要

[死代码](https://en.wikipedia.org/wiki/Dead_code)是不再做任何有用之事的代码：没有人调用的函数，没有任何输入能够到达的分支，总是被忽略的参数，已经“开启”了两年的功能开关，以及某人打算恢复的成块的被注释掉的代码。它仍然必须被阅读、编译、评审、迁移，并保持通过它的测试，所以它每个月都在耗费你的金钱，却什么也没有交付。修复的办法几乎总是删除它，因为版本控制会替你记住它。

## 症状

- 一个没有调用方的函数、类或导出，或者其唯一的调用方是它自己的测试。
- 一个由一个不可能为真的条件守护着的分支，例如检查一个类型已不再允许的状态值，或者位于一个无条件的 `return` 或 `throw` 之后的代码。编译器把这称为[不可达代码](https://en.wikipedia.org/wiki/Unreachable_code)。
- 一个每一个调用方都会传递、而函数从不读取的参数，或者一个每一个调用方都会丢弃的返回值。
- 一个在每一个环境中的值都已经好几个月保持不变的功能开关，让每一个 `if` 的一侧永久性地死去了。
- 成块的被注释掉的代码，常常带有一条诸如“保留到迁移完成为止”的备注，以及一个早已过去的日期。
- 名为 `legacy-`、`old-` 或 `-v1` 的文件，它们仍然能够编译，并且仍然出现在搜索结果之中。
- 工具会报告它：启用了 `noUnusedLocals` 和 `noUnusedParameters` 的 TypeScript 编译器，ESLint 的 `no-unused-vars` 和 `no-unreachable`，或者一个诸如 Knip 之类、能找出未使用的文件、导出和依赖的全项目扫描器。

## 危害

死代码并不因为它从不运行就是免费的。每一位遇到它的读者都必须弄清楚它是否重要。一位修复税费计算缺陷的开发者发现了两个函数，`calculateTax` 和 `calculateTaxV2`，而不得不追踪调用方，才得知只有一个是活的。如果猜错了，他们修复了死的那一个，然后发布，而缺陷依然存在。

它还会**在系统上说谎**。一个针对你已不再支持的支付方式的 `case`，暗示你仍然支持它。新的团队成员根据代码所说的内容建立他们的心智模型，而死的分支教给他们的是一个已不复存在的系统。

它**给每一次修改都加了税**。一次重命名、一次库升级或者一次类型修改，也必须更新死代码，否则构建就会失败。团队花费实实在在的工时，把没有调用方的代码迁移到一个新的 API 版本。

它**夸大了测试套件和覆盖率数字**。运行死函数的测试永远会通过，在每一次构建中都耗费时间，并让覆盖率看起来比对活行为的真实覆盖率更好。

最后，死代码可能会**意外地复活**，这是最危险的结果。最著名的例子是 2012 年 [Knight Capital Group](https://en.wikipedia.org/wiki/Knight_Capital_Group) 的交易损失。一个旧功能的代码已经多年未被使用，却仍然存在于服务器上，而一次新的发布重新利用了一个曾经激活过它的标志。一台服务器错过了这次部署，这个标志唤醒了旧代码，而这家公司在不到一个小时之内损失了大约 4.4 亿美元。删除那些旧代码本可以彻底消除那条路径。

## 成因

- **害怕删除。** “可能有人会需要它”让人感觉比移除它更安全。这种恐惧经过多年的累积，就是[熔岩流](../熔岩流/)反模式；死代码是它在单个文件中留下的残渣。
- **需求改变了。** 一个产品决策让一个功能退役了，用户界面的入口被移除了，而它背后的代码留了下来。
- **不完整的重构。** 一位开发者编写了一个新的实现，切换了调用方，却忘了删除旧的实现。
- **从未被清理的功能开关。** 发布开关本应是短期存在的；没有一个移除日期，它们就会变成一侧已死的永久分叉。参见[功能开关](../功能开关/)。
- **为未来而编写的代码。** “以防我们需要它们”而添加的钩子和选项，而从来没有人需要过。那是[夸夸其谈通用性](../夸夸其谈通用性/)；一旦清楚了这种需求不会到来，它就是死代码。
- **复制粘贴。** 一位开发者复制了一个模块，却只用了其中的一半。
- **薄弱的工具。** 带有动态分派、反射或基于字符串的路由的大型代码库，让证明某样东西未被使用变得很难，所以没有人去尝试。

## 示例

一个订单服务已经成长了三年。团队在去年迁移到了一个新的定价引擎，让支票支付退役了，并在三月份在所有地方都打开了一个“新结账”开关。

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

const flags = { newCheckout: true }; // on in every environment since March

export function totalCents(order: Order, legacyRounding = false): number {
  const sum = order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
  // if (legacyRounding) {
  //   return Math.floor(sum / 100) * 100; // removed for EU launch, keep for now
  // }
  return sum;
}

// Old pricing engine. Replaced by PricingEngineV2 in the 2.0 release.
export function totalCentsLegacy(order: Order): number {
  let sum = 0;
  for (const line of order.lines) sum += line.unitPriceCents * line.quantity;
  return Math.round(sum * 1.0);
}

export function paymentInstructions(order: Order): string {
  if (!flags.newCheckout) {
    return "Please complete payment on the next page.";
  }
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default:
      // Checks were retired in 2023, but just in case.
      if ((order.paymentMethod as string) === "check") {
        return "Mail your check to 100 Main St.";
      }
      throw new Error(`Unknown payment method ${order.paymentMethod}`);
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  const total = totalCents(order, false);
  return { total, instructions: paymentInstructions(order) };
}
```

在大约四十行代码中有五种死代码。`legacyRounding` 参数总是 `false`，并且只在一条注释中被读取。被注释掉的代码块是一块化石。`totalCentsLegacy` 没有调用方（一次全项目的搜索和 Knip 都证实了这一点）。`!flags.newCheckout` 分支在任何环境中都不可能运行。“check”分支只有绕过类型系统才能到达，而类型已经不再接纳支票了。清理后的版本保留了每一个活的行为，除此之外什么也没有：

```typescript
type PaymentMethod = "card" | "bank_transfer" | "wallet";

interface Order {
  id: string;
  lines: { sku: string; unitPriceCents: number; quantity: number }[];
  paymentMethod: PaymentMethod;
}

export function totalCents(order: Order): number {
  return order.lines.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);
}

export function paymentInstructions(order: Order): string {
  switch (order.paymentMethod) {
    case "card":
      return "Your card will be charged when the order ships.";
    case "bank_transfer":
      return `Transfer the total to account 12-3456, reference ${order.id}.`;
    case "wallet":
      return "Approve the payment in your wallet app.";
    default: {
      const unreachable: never = order.paymentMethod;
      throw new Error(`Unknown payment method ${String(unreachable)}`);
    }
  }
}

export function placeOrder(order: Order): { total: number; instructions: string } {
  return { total: totalCents(order), instructions: paymentInstructions(order) };
}
```

`default` 分支中的 `never` 检查不是死代码。它是一个穷尽性检查：编译器在今天证明了这个分支是不可达的，并且如果有人添加了一种支付方式却没有处理它，就会让构建失败。这就是一个有意的守卫与残留的杂物之间的区别。移除这个开关还意味着要把它从开关服务中删除，这样就没有人能把它拨回去，唤醒旧的路径。

## 有效的重构手法

- [移除死代码](../移除死代码/)：核心手法。删除它，提交时写一条说明删除了什么以及为什么删除的消息，如果你有朝一日需要它回来，就依靠版本控制。
- [改变函数声明](../改变函数声明/)：移除未使用的参数，这常常会让调用方中更多的死代码显现出来。
- [内联函数](../内联函数/)和[内联类](../内联类/)：当删除之后剩下的是一个再也没有什么可说的薄包装器时。
- [折叠继承体系](../折叠继承体系/)：当删除一个死的子类之后，留下了一个只有一个成员的层次结构时。

让删除变得安全的实用步骤：

1. 证明它未被使用。用编译器和一个扫描器检查静态引用，然后检查动态引用：反射、通过字符串注册的路由、消息处理程序、定时作业，以及被其他团队使用的公共 API。
2. 对于任何可以从外部到达的东西，先添加一行日志或一个计数器，然后观察生产环境几个星期。在一个完整的业务周期内（包括月末作业）零次命中，是强有力的证据。
3. 在一个小的、独立的提交中进行删除，使它易于评审，也易于撤销。
4. 在持续集成中打开 `noUnusedLocals`、`noUnusedParameters` 以及一个死导出扫描器，使新的死代码在评审时就被捕捉到。

## 何时使用

在少数几种狭窄的情况下，容忍看起来像是死代码的代码是合理的：

- **公共库的 API。** 一个在你的代码仓库中没有调用方的导出函数，可能在你的用户的代码中有许多调用方。弃用它，宣布一个移除版本，然后在那时删除它。
- **只能动态到达的代码。** 插件入口点、反射目标和框架钩子在静态工具看来可能是未使用的。标记它们，让工具和人都知道它们是活的。
- **一个仍处于积极推出过程中的开关。** 在推出结束之前，两侧都是活的；推出完成的那一天，它就变成了死代码。
- **穷尽性检查和防御性断言**，例如上面的 `never` 分支。它们在设计上就是不可达的，并且它们配得上自己的位置。
- **在一次短暂的、有计划的迁移期间**，当新旧路径通过[抽象分支](../抽象分支/)共存、而移除已经排期时。

## 何时不使用

在以下情况下，删除这些代码：

- 它是被注释掉的。版本控制保留着历史；注释不是一个档案库。
- 一个函数或模块在一个完整的业务周期内没有任何生产调用，也没有任何外部使用者。
- 一个功能开关在所有地方都已经完全打开（或者完全关闭），而推出已经结束。
- 这些代码依赖于一个你正试图移除的库、服务或模式。死代码常常就是阻碍一次升级的东西。
- 你正要修改或迁移它。永远不要把死代码移植到一个新的框架上。
- 它包含一条可以通过配置被重新激活的休眠路径，就像 Knight Capital 的例子那样。仍然可以被打开的休眠代码是一种风险，而不是一个档案。

## 相关模式

- [移除死代码](../移除死代码/)：治愈这种异味的重构手法。
- [熔岩流](../熔岩流/)：大规模产生死代码的反模式（一种从不删除的组织习惯）。死代码是一个文件中的症状；熔岩流是整个系统中的过程失败。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为从未到来的需求而编写的代码。它从诞生起就未被使用，而不是后来被抛弃的，但解药是一样的。
- [冗赘的元素](../冗赘的元素/)：会运行、但做得太少而不足以证明自身合理的代码。死代码则什么也不做。
- [船锚](../船锚/)：一个因为获取成本高昂而被保留下来的未使用的组件或库。
- [功能开关](../功能开关/)：当开关活得比它们的推出更久时，死分支的一个主要来源。
- [注释](../注释/)：被注释掉的代码同时是这两种异味。
- [你不会需要它](../你不会需要它/)：阻止许多死代码被编写出来的原则。

## 参考文献与延伸阅读

- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。把死代码列为它的异味之一，并附有练习。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Remove Dead Code 重构手法。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。涵盖了开关的生命周期和移除。<https://martinfowler.com/articles/feature-toggles.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。反对被注释掉的代码。
- TypeScript 文档，“noUnusedLocals”编译器选项。<https://www.typescriptlang.org/tsconfig/#noUnusedLocals>
- ESLint 文档，“no-unreachable”规则。<https://eslint.org/docs/latest/rules/no-unreachable>
- Knip，一个用于在 JavaScript 和 TypeScript 项目中找出未使用的文件、导出和依赖的工具。<https://knip.dev/>
- Wikipedia，“Dead code”。<https://en.wikipedia.org/wiki/Dead_code>
- Wikipedia，“Knight Capital Group”。<https://en.wikipedia.org/wiki/Knight_Capital_Group>
