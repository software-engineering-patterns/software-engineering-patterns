---
title: 拆分循环
slug: 拆分循环
category: refactorings
kind: refactoring
summary: 把一个做着好几份工作的循环，变成好几个各自只做一份工作的循环，使每一个都可以被单独地理解、提炼和修改。
aliases:
  - 拆分循环
  - 循环分裂
  - Loop Fission
tags:
  - refactoring
  - loops
  - readability
  - decomposition
related:
  - 以管道取代循环
  - 提炼函数
  - 移动语句
  - 循环语句
  - 拆分阶段
  - 过早优化
  - 拆分变量
  - 过长函数
---
# 拆分循环

## 概要

拆分循环取出一个其循环体做着两件或更多不相关事情的循环，并复制它，使每一个副本恰好只做其中的一件事情。结果是对同一个集合进行了不止一次的迭代，这感觉上很浪费，但每一个循环现在都只有一个目的、一个输出，并且可以被提炼为一个命名良好的函数，或者被一条集合管道所取代。Martin Fowler 在 *Refactoring* 第 2 版中描述了它，而编译器长期以来出于不同的理由，以[循环分裂](https://en.wikipedia.org/wiki/Loop_fission_and_fusion)之名执行着同样的变换。

## 动机

一个做着好几件事情的循环，是藏在一个更大的函数之中的一个小小的[过长函数](../过长函数/)。每一次你想要修改它的其中一份工作时，你都必须阅读并理解所有的工作，因为这些工作共享着循环变量、循环体，并且常常还有几个在它正上方声明的累加器。把它们混在一起，还会让人很难看出哪些变量属于哪一项计算，而一个累加器中的一个缺陷，就紧挨着你本来没打算去碰的代码。

拆分循环给了每一项计算它自己的代码块。每一个代码块现在都只有一个输入（集合）和一个输出（累加出来的值）。这种形态恰恰就是[提炼函数](../提炼函数/)想要的：一段没有纠缠的局部变量的连续代码。它也是[以管道取代循环](../以管道取代循环/)想要的：一旦一个循环只计算一样东西，它通常就能干净地映射到 `filter`、`map` 和 `reduce` 之上。

每个人都会提出的反对意见是性能。对一个列表遍历两次一定比遍历一次更慢。Fowler 的回答是先重构，以后再在测量的指导下进行优化。对一个有几千个元素的内存数组迭代两次只需要几微秒；它几乎永远不会是一个真实程序的瓶颈，而如果一个性能分析器说它是，你可以在让代码变得清晰之后再把这些循环合并回去。一个相关的观点：一旦循环被分开并被提炼出来，你常常会发现有些调用方只需要其中一个结果，所以拆分最终总体上做的工作更少。在测量之前就把额外的一次遍历视为一笔代价，就是[过早优化](../过早优化/)。

Fowler 关于代码异味的那一章把[循环语句](../循环语句/)本身列为一种异味，理由是集合管道通常能更好地表达意图。当循环同时在做好几件事情时，拆分循环就是治疗那种异味的第一步。

编译器使用循环分裂来改善缓存局部性或者启用向量化，并使用它的逆操作，即循环融合，来减少循环开销。这项重构借用了这种机械的变换，但有着不同的目标：你是为了读者而拆分，而不是为了处理器。

## 做法

1. **复制循环。** 复制整个循环，包括它的头部，使你得到两个一前一后的完全相同的循环。
2. **从每一个副本中移除一份工作。** 在第一个副本中，删除属于第二份工作的语句；在第二个副本中，删除属于第一份工作的语句。如果有三份工作，就制作三个副本。
3. **检查是否有重复的副作用。** 如果循环体中包含一条带有外部效果的语句，例如写入一条日志、发送一条消息或者修改元素，就确保那条语句恰好只在一个循环中保留下来。重复一个副作用，是这项重构可能改变行为的唯一方式。
4. **检查集合是否可以被迭代两次。** 一个数组或一个 `Map` 可以。一个生成器、一个来自流的异步可迭代对象或者一个数据库游标通常不行：第二个循环将什么也看不到。先把它实体化为一个数组，或者不要拆分。
5. **运行测试。**
6. **把每一个累加器的声明滑到它的循环旁边。** 使用[移动语句](../移动语句/)，使每一个循环及其所填充的变量构成一个连续的代码块。
7. **把每一个代码块提炼为一个函数。** 以每一个函数所计算的值为它命名。然后考虑每一个是否都可以变成一条管道。

## 示例

一个物流服务为从一个仓库发出的包裹生成一份每日汇总。一个循环计算了所有的东西。

```typescript
interface Parcel {
  trackingId: string;
  weightKg: number;
  promisedBy: Date;
  deliveredAt?: Date;
  destinationCountry: string;
}

interface DispatchSummary {
  totalWeightKg: number;
  heaviest?: Parcel;
  lateCount: number;
  countries: string[];
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  let heaviest: Parcel | undefined;
  let lateCount = 0;
  const countries = new Set<string>();

  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

这个循环计算了四个相互独立的值。四条语句中没有一条会读取另一条所写入的任何东西，所以拆分是安全的。没有外部的副作用，而 `parcels` 是一个数组。

**第 1 步：把循环复制四次，并从每一个副本中移除除一份工作之外的所有工作。**

```typescript
export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  let totalWeightKg = 0;
  for (const parcel of parcels) {
    totalWeightKg += parcel.weightKg;
  }

  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) {
      heaviest = parcel;
    }
  }

  let lateCount = 0;
  for (const parcel of parcels) {
    const arrived = parcel.deliveredAt ?? now;
    if (arrived > parcel.promisedBy) {
      lateCount++;
    }
  }

  const countries = new Set<string>();
  for (const parcel of parcels) {
    countries.add(parcel.destinationCountry);
  }

  return { totalWeightKg, heaviest, lateCount, countries: [...countries].sort() };
}
```

作为同一步的一部分，声明被向下滑动到与它们的循环待在一起。运行测试。函数变得更长了，但这没有问题：它现在是四个有着明显边界的段落。

**第 2 步：把每一个段落提炼为一个函数。** 每一个都只有一个输入和一个输出，所以提炼是机械的。在此过程中，那些较简单的循环自然而然地变成了管道。

```typescript
function totalWeight(parcels: readonly Parcel[]): number {
  return parcels.reduce((sum, p) => sum + p.weightKg, 0);
}

function heaviestParcel(parcels: readonly Parcel[]): Parcel | undefined {
  let heaviest: Parcel | undefined;
  for (const parcel of parcels) {
    if (!heaviest || parcel.weightKg > heaviest.weightKg) heaviest = parcel;
  }
  return heaviest;
}

function isLate(parcel: Parcel, now: Date): boolean {
  return (parcel.deliveredAt ?? now) > parcel.promisedBy;
}

function lateCount(parcels: readonly Parcel[], now: Date): number {
  return parcels.filter((p) => isLate(p, now)).length;
}

function destinationCountries(parcels: readonly Parcel[]): string[] {
  return [...new Set(parcels.map((p) => p.destinationCountry))].sort();
}

export function summarizeDispatch(parcels: readonly Parcel[], now: Date): DispatchSummary {
  return {
    totalWeightKg: totalWeight(parcels),
    heaviest: heaviestParcel(parcels),
    lateCount: lateCount(parcels, now),
    countries: destinationCountries(parcels),
  };
}

// Usage
const summary = summarizeDispatch(
  [
    { trackingId: "PK-1001", weightKg: 2.4, promisedBy: new Date("2026-03-02"), destinationCountry: "DE" },
    {
      trackingId: "PK-1002",
      weightKg: 7.9,
      promisedBy: new Date("2026-03-01"),
      deliveredAt: new Date("2026-03-03"),
      destinationCountry: "FR",
    },
  ],
  new Date("2026-03-04"),
);
console.log(summary.lateCount); // 2
```

`heaviestParcel` 保持为一个循环。你可以把它写成一个 `reduce`，但这个循环已经很清晰了，而拆分的意义在于给它一个名称，而不是消除每一个 `for`。

看看这次拆分给你带来了什么。关于延误的规则，过去是埋在循环中间的两行代码，现在是一个具名的[纯函数](../纯函数/)，客服仪表盘可以复用它。当产品团队要求“按国家统计的延误包裹”时，你可以把 `isLate` 与一个分组函数组合起来，而不是给共享的循环添加第五份工作。而针对国家列表的一个测试不再需要构造日期了。

如果一个性能分析器以后表明 `summarizeDispatch` 在一条热点路径上处理数百万个包裹，你可以在一个函数内部、在同一个签名之后再次融合这些循环。你将会融合你所理解的代码，并且每一项计算都有测试。

## 何时使用

- **当一个循环计算两个或更多相互独立的结果时。** 每一个累加器都是一份独立的工作，值得拥有它自己的循环。
- **当你想要提炼循环体的一部分、但它与无关的代码共享着循环时。** 拆分是让[提炼函数](../提炼函数/)成为可能的那一步。
- **当你计划把一个循环转换为一条管道时。** 一个只做一件事情的循环能映射到 `filter`、`map` 或 `reduce` 之上；一个做着四件事情的循环则不能。先拆分，然后应用[以管道取代循环](../以管道取代循环/)。
- **当一份工作比其他工作变化得频繁得多时。** 如果延误包裹的规则每个季度都会改变，而重量总计从不改变，那么把它们分开意味着每一次修改触及的代码都更少。
- **当一个变量在循环之内被多份工作复用时。** 拆分常常会揭示出一个临时变量服务于两个目的；接着使用[拆分变量](../拆分变量/)。

## 何时不使用

- **当这些工作在一次迭代之内相互依赖时。** 如果第二条语句读取了第一条语句为同一个元素计算出来的值，或者迭代会根据结果的某种组合而提前停止，那么这些工作就不是相互独立的。改为把共享的部分提炼为一个函数，或者让循环保持完整。
- **当来源只能被消费一次时。** 生成器、对一个网络流的 `for await` 以及数据库游标在第一次遍历之后就会被耗尽。拆分会让第二个循环悄无声息地什么也不做。为了能够拆分而把一个巨大的流实体化到内存之中，通常是一笔错误的交易。
- **当循环体有着必须以一种固定的交错方式对每一个元素恰好发生一次的副作用时。** 例如，对每一个元素“写入记录，然后更新进度计数器”。拆分会先写入所有的记录，然后再更新计数器，这可能会改变观察者所看到的东西。
- **当测量表明这个循环是一个真正的热点时。** 在一条渲染、模拟或数据处理路径中，一个遍历数百万个元素的紧密数值循环，可能确实需要单次遍历。保留融合的循环，给它一个清晰的名称，并测试每一个计算出来的值。
- **当每一次迭代的代价都很高时。** 如果计算每一个元素都要付出一次远程调用或繁重工作的代价（循环体调用了 `fetch`），那么迭代两次会让这笔代价翻倍。先把元素一次性计算到一个数组之中，然后在那个数组上拆分循环。
- **当循环很短并且已经很清晰时。** 一个五行循环中的两个简单的累加器，可能并不值得分开。当这种组合让读者付出努力时再进行拆分。

## 逆向重构

Fowler 的目录中没有具名的逆操作，但反向的变换是存在的：循环融合，即把对同一个集合的好几个循环合并成一个。一旦性能分析表明额外的遍历确实很重要，就把它作为一项有意的优化来使用，并把融合后的循环保留在一个单一的、命名良好的函数之内，使调用方不受影响。

## 相关模式

- [以管道取代循环](../以管道取代循环/)：一旦每一个循环只做一件事情，通常的下一步。
- [提炼函数](../提炼函数/)：以每一个被拆分出来的循环所计算的值为它命名。
- [移动语句](../移动语句/)：在拆分之后，把每一个累加器的声明移到它自己的循环旁边。
- [循环语句](../循环语句/)：拆分循环与以管道取代循环一起治疗的代码异味。
- [拆分阶段](../拆分阶段/)：同一种思想在更大尺度上的应用，把一个函数分成依次进行的多个阶段。
- [拆分变量](../拆分变量/)：拆分一个循环常常会暴露出一个做着两份工作的变量。
- [过早优化](../过早优化/)：在测量表明并非如此之前，接受一次额外遍历的理由。
- [过长函数](../过长函数/)：一个多用途的循环是它最常见的形式之一。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 8 章“Moving Features”涵盖了拆分循环，而第 3 章把循环语句列为代码异味之一。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Split Loop”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/splitLoop.html>
- Martin Fowler，“Refactoring with Loops and Collection Pipelines”，martinfowler.com，2015 年。把循环变成管道的实例，这是拆分之后通常的后续步骤。<https://martinfowler.com/articles/refactoring-pipelines.html>
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了首先为读者编写代码，并在测量所指之处进行优化。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 16 章“Controlling Loops”建议每一个循环只执行一项功能。
- Donald E. Knuth，“Structured Programming with go to Statements”，载于 *ACM Computing Surveys* 6(4)，1974 年。那句关于过早优化的常被引用的话的出处。<https://doi.org/10.1145/356635.356640>
- Wikipedia，“Loop fission and fusion”。<https://en.wikipedia.org/wiki/Loop_fission_and_fusion>
