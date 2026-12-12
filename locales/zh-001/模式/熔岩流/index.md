---
title: 熔岩流
slug: 熔岩流
category: anti-patterns
kind: anti-pattern
summary: 实验性的或半途而废的代码在生产环境中凝固下来，而因为没有人记得它为什么在那里，也就没有人敢移除它。
aliases:
  - 死代码
  - 化石代码
  - Dead Code
  - Fossilized code
tags:
  - dead-code
  - technical-debt
  - legacy-code
  - maintainability
  - refactoring
related:
  - 死代码
  - 移除死代码
  - 船锚
  - 夸夸其谈通用性
  - 功能开关
  - 特征测试
  - 架构决策记录
  - 大泥球
---
# 熔岩流

## 概要

熔岩流是这样发生的：那些匆忙写就的、作为实验而写的、或者为了一个团队后来放弃了的方向而写的代码，被发布到了生产环境中，然后像冷却的熔岩一样凝固下来。没有人记得它为什么存在，没有人能证明它没有被使用，所以每一位新的开发者都绕着它工作。随着时间的推移，代码库变成了一层又一层凝固的、只被理解了一半的代码，每个人都要为维护它们付出代价，却没有人愿意去碰它们。

## 别名

Brown 等人在 *AntiPatterns*（1998 年）中把“死代码”（Dead Code）列为一个替代名称。在本目录中，[死代码](../死代码/)是一种单独的代码异味：可以证明永远不会运行的代码。熔岩流的范围更广，也更令人不安。它包括那些可能会运行、但没有人能解释其原因的代码，而且它关乎的既是代码本身，也是围绕着这些代码的恐惧和不确定性。你还会听到“化石代码”（fossilized code）或“考古地层”（archaeological layers）的说法。

## 症状

- **同一样东西的好几个版本。** `calculateFee`、`calculateFeeV2`、`calculateFeeNew` 和 `legacyFee` 全都存在，而你不确定结账调用的是哪一个。
- **没有人删除的被注释掉的代码块。** 常常附有一条类似于“暂时保留”的注释，其作者早在几年前就离开了。
- **“请勿触碰”的注释。** 警告中没有任何关于会破坏什么的解释。
- **看起来没有被使用的参数、字段和配置标志。** 一个在每一个环境中都总是为 true 的 `useNewEngine` 标志，或者一个每一个调用方都传入 `null` 的函数参数。
- **被放弃的抽象。** 一个只有一个实现的接口，以及第二个只写了一半的实现，来自一次中途停止的迁移。
- **没有测试、也找不到调用方的代码**，但它是被导出的、被反射访问的，或者可以通过一次基于字符串的查找到达，所以静态工具无法证明它是死的。
- **比当前团队还要老的 TODO 和 TBD 标记。**
- **包含“别管那个文件夹”的入职引导。**

## 成因

- **被提升到生产环境中的原型。** 探索性的代码是为了学习某些东西而写的。它工作得足够好，截止日期到了，于是它在没有被重写的情况下就被发布了。
- **方向改变了却没有清理。** 团队开始转向一个新的定价引擎，然后优先级发生了变化。两个引擎都留了下来，由胶水代码连接在一起。
- **丢失的知识。** 那些知道哪些代码是在线的、哪些是实验性的开发者已经离开了。Brown 等人强调了这一点：熔岩流是在没有文档化的架构或配置管理的情况下推进开发的一种症状。
- **没有证据的恐惧。** 没有测试或生产环境遥测，删除代码就是一场赌博，而如果有什么东西坏了，删除它的人要承担责任。保留它则没有任何可见的成本。
- **没有所有权。** 属于“每个人”的共享代码不会被任何人清理。
- **把复制和修改作为一种修改策略。** 开发者不是修改一个函数，而是把它复制到一个新的名字之下并修改这个副本，把原来的函数留给任何可能仍在调用它的人。

## 后果

- **每一位读者都要交税。** 开发者花时间去理解那些可能并不重要的代码，而他们无法分辨出哪些代码是重要的。
- **缺陷在错误的地方被修复。** 一位开发者修补了 `calculateFeeV2`，而生产环境调用的却是 `calculateFee`，于是缺陷报告被关闭了，而顾客仍然能看到这个缺陷。
- **修改会扩散。** 重构、类型修改和依赖升级必须同样地更新死代码和在线代码，因为编译器无法区分它们。
- **安全暴露。** 被遗忘的端点和处理程序仍然在生产环境中运行，没有打补丁，也没有被监控。
- **熔岩流会增长。** 新的代码被建立在旧的熔岩之上，因为它就在那里，这让旧代码变得更难移除。每一层都让下一层更有可能出现。
- **系统朝着一个[大泥球](../大泥球/)漂移。** 目的不明的凝固层是泥球的主要成分之一。

熔岩流常常与[船锚](../船锚/)相混淆。船锚是一个团队知道毫无用处的组件（一个昂贵的库、一个没有人采用的框架），却因为它所花费的成本而保留了下来。熔岩流则是其有用性未知的代码，因为移除它可能付出的代价而被保留了下来。治疗船锚的方法是作出一个决定；治疗熔岩流的方法是证据。

## 示例

一个支付服务计算商户的手续费。它经历了两个“新手续费引擎”项目，都没有完成。

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
  batchId?: string;
}

// DO NOT REMOVE: used by reconciliation? (2019)
export function legacyFee(amountCents: number): number {
  return Math.round(amountCents * 0.029) + 30;
}

export function calculateFee(tx: Transaction, opts: { useNewEngine?: boolean; region?: string | null } = {}): number {
  if (opts.useNewEngine) return calculateFeeV2(tx);
  // const fee = legacyFee(tx.amountCents);
  // if (tx.currency !== "USD") return fee + fxSurcharge(tx);
  const rate = tx.cardPresent ? 0.026 : 0.029;
  return Math.round(tx.amountCents * rate) + 30;
}

// New engine, phase 1 of 3. TODO: tiers, FX, batches
export function calculateFeeV2(tx: Transaction): number {
  const base = tx.cardPresent ? 0.026 : 0.029;
  const fee = Math.round(tx.amountCents * base) + 30;
  return tx.batchId ? adjustForBatch(fee, tx.batchId) : fee;
}

// Not sure what this does, Priya wrote it for the Q3 pilot
function adjustForBatch(fee: number, batchId: string): number {
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}

export const FEE_FLAGS = { useNewEngine: true, enableFxSurcharge: false, pilotBatches: true };

// Callers across the codebase, found by searching:
//   checkout:       calculateFee(tx, { useNewEngine: FEE_FLAGS.useNewEngine, region: null })
//   reconciliation: registry["legacyFee"](row.amount)   <- string lookup, invisible to "find references"
```

看一看一位新人在修改刷卡交易费率之前必须弄清楚什么。生产环境把 `useNewEngine` 设置为 true，所以 `calculateFee` 自己的函数体实际上是死的，然而这个费率在两个函数中都出现了，而只修复其中一个是一个真实的风险。`region` 选项被接受，然后被忽略。试点批次折扣对真实的商户仍然有效吗？`legacyFee` 真的被对账通过一次字符串查找所使用吗，还是那次查找在去年就被移除了？这些问题没有一个能从代码中得到回答，所以看起来安全的做法是再添加第三个函数。熔岩流就是这样增长的。

## 重构后的方案

你无法重构你所不理解的东西，而你无法通过阅读来理解熔岩流。所以这次重构有两个阶段：收集证据，然后有把握地移除。Fowler 的[移除死代码](../移除死代码/)重构手法是最后一步，而不是第一步。

第一阶段：在每一条可疑的路径上放一块墓碑。墓碑是一个小小的调用，它在生产环境中记录下某条路径运行过。

```typescript
interface Metrics { increment(name: string, tags: Record<string, string>): void }
declare const metrics: Metrics;

// Records that a suspect code path ran. Remove the path once the counter stays at zero.
export function tombstone(path: string, addedOn: string): void {
  metrics.increment("tombstone.hit", { path, addedOn });
}

export function legacyFee(amountCents: number): number {
  tombstone("fees.legacyFee", "2026-11-02");
  return Math.round(amountCents * 0.029) + 30;
}

function adjustForBatch(fee: number, batchId: string): number {
  tombstone("fees.adjustForBatch", "2026-11-02");
  return batchId.startsWith("PILOT-") ? Math.max(fee - 10, 0) : fee;
}
```

让它运行一个完整的业务周期：月末对账、季度报表、那个没有人记得的年度作业。把这些计数器与对基于字符串的查找、反射以及外部调用方（例如其他服务或定时作业）的搜索结合起来。询问那些可能知道情况的人，并把你了解到的东西记录在一份[架构决策记录](../架构决策记录/)中，使这些知识比你存续得更久。

第二阶段：一旦证据到手（比如说，`legacyFee` 仍然每月运行一次，而试点路径从未运行过），就围绕着那些真正在线的东西来塑造这个模块。

```typescript
export interface Transaction {
  merchantId: string;
  amountCents: number;
  currency: string;
  cardPresent: boolean;
}

export interface FeeSchedule { cardPresentRate: number; cardNotPresentRate: number; fixedCents: number }

export const standardSchedule: FeeSchedule = { cardPresentRate: 0.026, cardNotPresentRate: 0.029, fixedCents: 30 };

// Reconciliation recomputes historic card-not-present fees; see ADR-0042.
export const reconciliationSchedule: FeeSchedule = { ...standardSchedule, cardPresentRate: 0.029 };

export function feeFor(tx: Transaction, schedule: FeeSchedule = standardSchedule): number {
  const rate = tx.cardPresent ? schedule.cardPresentRate : schedule.cardNotPresentRate;
  return Math.round(tx.amountCents * rate) + schedule.fixedCents;
}

// Usage
const tx: Transaction = { merchantId: "m-17", amountCents: 10_000, currency: "USD", cardPresent: true };
console.assert(feeFor(tx) === 290);
console.assert(feeFor(tx, reconciliationSchedule) === 320);
```

一个函数，一张费率表，以及一个为过去隐藏在字符串查找之后的对账情况而命名的费率方案。死掉的试点路径、被忽略的 `region` 选项、总是为 true 的标志以及被注释掉的外汇代码都消失了。它们并没有丢失：[版本控制](https://en.wikipedia.org/wiki/Version_control)记得它们，而这正是对“但是如果我们以后需要它怎么办？”的回答。

防止新的熔岩形成的实践：

- **把实验标记为实验。** 把探针代码放在一个命名清晰的地方，或者放在一个有所有者和过期日期的[功能开关](../功能开关/)之后，并把一个移除工单作为完成实验的一部分。
- **在进行替换的同一次修改中进行删除。** 当你编写 `feeFor` 时，在一次经过评审的修改中迁移调用方并删除旧的函数，而不是“为了安全”把它留下来。
- **永远不要提交被注释掉的代码。** 版本控制已经保留了历史。
- **测试那些在线的东西。** 围绕着你所保留的路径的[特征测试](../特征测试/)套件，让删除其他所有东西变得不那么可怕。
- **使用工具。** 编译器、带有未使用导出检查的代码检查工具，以及执行[摇树优化](https://en.wikipedia.org/wiki/Tree_shaking)的打包工具，能以很低的成本找出那些可以证明是死掉的代码，把你的注意力留给那些不确定的情况。

## 何时使用

不存在把熔岩流作为一种设计的理由，但有一些理由让你暂时把某一股熔岩流留在原地：

- **代码位于一个稳定的接口之后，并且没有在变化。** 如果没有人需要碰它，阅读的税负就很小。记下它，然后继续前进。
- **系统即将退役。** 为下个季度就会被关闭的代码花上几周时间收集证据，是很不划算的。
- **你缺少一种观察生产环境的方式。** 在你能够添加遥测之前，删除不确定的代码只是一种猜测。首先修复可观测性。
- **合同或监管方面的义务。** 有些代码必须保持可以调用，以便重现历史结果。在这种情况下，清晰地给它加上标签并对它进行测试，这会把熔岩变成有文档记录的遗留代码。

## 何时不使用

- **当不确定的代码位于一条你正在积极修改的路径上时。** 那是它造成最多困惑和在错误地方修复的时候。
- **当它带有安全风险时。** 无人维护的端点、旧的身份验证路径以及未使用的处理程序，应当被证明是死的并被移除，而不是被容忍。
- **当它阻碍升级时。** 如果一条死路径把一个旧的库或运行时版本固定住了，它的成本就不再是隐藏的了。
- **当它在拖慢入职时。** 如果新的开发者经常问“这个有被使用吗？”，就一劳永逸地回答这个问题。

## 相关模式

- [死代码](../死代码/)：针对可以证明永远不会运行的代码的代码异味；熔岩流是一个更大的问题，关乎那些状态未知的代码。
- [移除死代码](../移除死代码/)：一旦证据表明一条路径是死的，你所应用的重构手法。
- [船锚](../船锚/)：一个已知毫无用处、却因为沉没成本而被保留的组件，与出于恐惧而保留的目的未知的代码相对。
- [夸夸其谈通用性](../夸夸其谈通用性/)：为一个从未到来的未来而构建的钩子和抽象，熔岩的一个常见来源。
- [功能开关](../功能开关/)：对实验很有用，而当开关从未被移除时，也是熔岩的一个常见来源。
- [特征测试](../特征测试/)：把你所保留的行为固定下来，使其余的东西可以离开。
- [架构决策记录](../架构决策记录/)：保存熔岩流所丢失的“为什么”。
- [大泥球](../大泥球/)：当熔岩层不受控制地累积时，一个系统所变成的样子。

## 参考文献与延伸阅读

- William J. Brown、Raphael C. Malveau、Hays W. McCormick III 和 Thomas J. Mowbray，*AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*，Wiley，1998 年。把熔岩流作为一种软件开发反模式的原始描述。<https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。Remove Dead Code 以及 Speculative Generality 异味。<https://refactoring.com/>
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。如何围绕未知的代码构建足够的测试，以便安全地修改它。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。在小的腐坏蔓延之前修复它的“破窗”论点。
- Martin Fowler，“Technical Debt”，martinfowler.com。<https://martinfowler.com/bliki/TechnicalDebt.html>
- Pete Hodgson，“Feature Toggles (aka Feature Flags)”，martinfowler.com，2017 年。其中包括关于控制开关数量的建议。<https://martinfowler.com/articles/feature-toggles.html>
- Wikipedia，“Lava flow (programming)”。<https://en.wikipedia.org/wiki/Lava_flow_(programming)>
- Wikipedia，“Dead code”。<https://en.wikipedia.org/wiki/Dead_code>
