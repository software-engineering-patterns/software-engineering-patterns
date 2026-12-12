---
title: 替换算法
slug: 替换算法
category: refactorings
kind: refactoring
summary: 用一个产生同样结果的、更清晰或更简单的算法取代一个函数的函数体，同时保持函数的名称和签名不变。
aliases:
  - 替换算法
  - Substitute Algorithm
tags:
  - refactoring
  - algorithms
  - readability
  - performance
related:
  - 提炼函数
  - 内联函数
  - 分解条件表达式
  - 以管道取代循环
  - 特征测试
  - 重新发明轮子
  - 策略模式
  - 过早优化
---
# 替换算法

## 概要

替换算法用一个给出同样答案的不同[算法](https://en.wikipedia.org/wiki/Algorithm)取代一个函数的整个函数体。名称、参数和返回类型保持不变；只有“如何做”改变了。当你意识到有一种更简单的方式来计算结果、当一个库函数已经完成了这项工作、或者当现有的方法太慢或太复杂而无法安全地修改时，你会求助于它。它是 Martin Fowler 的 *Refactoring* 目录中最直截了当的手法：你不是一步一步地改进代码，而是扔掉旧的函数体，写一个新的。

## 动机

大多数[重构](https://en.wikipedia.org/wiki/Code_refactoring)都是小的、机械的步骤，你无需深入思考代码所解决的问题就能应用它们。替换算法则不同。它要求你足够好地理解问题，从而认识到存在一个更好的解决方案，然后把它整体换进来。

这样做有几个常见的理由：

- **你找到了一种更简单的方式。** 一个函数的第一个版本，常常是在作者仍在探索问题的过程中写出来的。一旦你理解了问题，一个满是标志的嵌套循环可能会坍缩为一次查找、一次排序或者一次遍历。Fowler 自己的示例用一个列表和一次 `find` 取代了一串各自检查一个名字的 `if` 语句。
- **一个库已经做到了。** 手写的日期运算、去重、分组或字符串填充，通常都可以被一个标准库调用所取代，而它比你今天将要写的任何东西都经过了更好的测试。参见[重新发明轮子](../重新发明轮子/)。
- **算法不再适合数据。** 一次对 50 条记录来说没有问题的 O(n²) 比较，在 50,000 条记录时就会变成一次生产事故。修复它的是一个不同的算法，而不是对现有算法的微调。
- **你即将改变行为。** 如果当前的代码纠缠到添加下一个需求都很冒险，那么以一种让修改显而易见的形态重写它，然后作为一个独立的步骤进行修改，可能会更便宜。

Fowler 在第 2 版中的建议是先进行分解。一个庞大而复杂的函数太大了，无法一步完成替换，而你也不会有信心认为替代品是等价的。使用[提炼函数](../提炼函数/)和[分解条件表达式](../分解条件表达式/)把它拆分成片段，然后替换那个值得替换的小片段的算法。替换在一个短到可以记在脑子里、并且有着清晰契约的函数上效果最好。

在这里，安全网比在几乎任何其他重构中都更重要。因为你是在编写新的逻辑，而不是移动现有的代码行，所以旧代码处理过的每一种边界情况（常常是偶然处理的），都是新代码可能会以不同方式处理的东西。良好的测试，或者对新旧输出的直接比较，正是让这成为一次重构、而不是一次寄希望于运气的重写的东西。

## 做法

1. **缩小目标。** 确保你想要替换的代码住在一个有着清晰输入和输出的单一函数之中。如果不是，就先把它提炼出来。函数越小，证明替代品等价就越容易。
2. **把当前的行为固定下来。** 确保测试覆盖了这个函数，包括那些奇怪的情况：空输入、重复项、并列、边界值以及无效数据。如果代码是遗留的、未经测试的，就编写[特征测试](../特征测试/)，记录它今天实际上做了什么，而不是你认为它应该做什么。
3. **在旧算法旁边编写新算法。** 给它一个临时名称，或者把旧的函数体保留在第二个函数之中，使你可以调用两者。优先写出最简单的正确版本；只有在你有一个经过测量的理由时才进行优化。
4. **比较新旧版本。** 对新版本运行现有的测试。然后更进一步：生成大量的输入（随机生成，或者取自生产环境的样本），并断言新旧函数在每一个输入上都一致。这种差分检查是找出没有人为之编写过测试的边界情况的最快方式。
5. **决定“相同”意味着什么。** 如果输出只在调用方无法观察到的方面有所不同，例如一个无序集合的顺序，就把这一点记录下来，并对比较进行规范化。如果它们在调用方可以观察到的方面有所不同，就停下来：要么修复新算法，要么把这个差异作为一次有意的行为变更，放在一次独立的提交之中。
6. **替换函数体。** 用新的函数体取代旧的函数体，删除临时函数，并运行完整的测试套件。提交。
7. **只在比较测试还有用的时候保留它。** 一旦旧的实现消失了，差分测试就没有可以比较的对象了。把它所发现的边界情况变成普通的单元测试。

## 示例

一家联合办公公司的会议室预订服务有一个找出重复预订的函数。它是在每个场地只有十几间会议室、每天只有几十次预订的时候写的。现在它每晚都要跨越所有场地运行，并且需要好几分钟。

```typescript
export interface Booking {
  id: string;
  roomId: string;
  start: Date;
  end: Date;
}

/** Returns every pair of bookings that overlap in the same room. */
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  for (let i = 0; i < bookings.length; i++) {
    for (let j = i + 1; j < bookings.length; j++) {
      const a = bookings[i]!;
      const b = bookings[j]!;
      if (a.roomId === b.roomId) {
        if (a.start.getTime() < b.end.getTime() && b.start.getTime() < a.end.getTime()) {
          conflicts.push([a.id, b.id]);
        }
      }
    }
  }
  return conflicts;
}
```

代码是正确的，但它会把每一次预订与其他每一次预订进行比较，包括那些在不同会议室中的预订。一个更好的算法会按会议室对预订进行分组，按开始时间对每一组进行排序，然后扫过它，同时维护一个仍然“活跃”的预订列表。只有活跃的预订才可能与当前的预订重叠。

在编写它之前，先把行为固定下来。几个有针对性的测试描述了契约，而一个差分测试在数千个随机输入上比较新旧版本。成对的顺序以及结果中各对的顺序都不是契约的一部分（调用方会把它们放进一个集合之中），所以比较会对它们进行规范化。

```typescript
import { findConflicts as findConflictsOld } from "./conflicts-old.js";
import { findConflicts as findConflictsNew, type Booking } from "./conflicts.js";

function normalize(pairs: Array<[string, string]>): string[] {
  return pairs.map(([a, b]) => (a < b ? `${a}|${b}` : `${b}|${a}`)).sort();
}

function randomBookings(count: number): Booking[] {
  const day = Date.UTC(2026, 4, 4);
  return Array.from({ length: count }, (_, i) => {
    const startMinutes = Math.floor(Math.random() * 48) * 15;
    const lengthMinutes = Math.floor(Math.random() * 9) * 15; // 0 to 120, zero included on purpose
    return {
      id: `B${i}`,
      roomId: `R${Math.floor(Math.random() * 4)}`,
      start: new Date(day + startMinutes * 60_000),
      end: new Date(day + (startMinutes + lengthMinutes) * 60_000),
    };
  });
}

test("new conflict finder agrees with the old one", () => {
  for (let run = 0; run < 2_000; run++) {
    const bookings = randomBookings(Math.floor(Math.random() * 30));
    expect(normalize(findConflictsNew(bookings))).toEqual(normalize(findConflictsOld(bookings)));
  }
});
```

扫描算法的第一个版本是这样的：

```typescript
// First attempt: fails the differential test.
for (const booking of sorted) {
  active = active.filter((other) => other.end.getTime() > booking.start.getTime());
  for (const other of active) conflicts.push([other.id, booking.id]);
  active.push(booking);
}
```

差分测试在几次运行之内就失败了。罪魁祸首是一个零时长的预订，即 `start` 等于 `end`。旧代码从来不会把它报告为一个冲突，因为当 `b` 没有时长、并且与 `a` 在同一时刻开始时，`a.start < b.end` 为假。第一个扫描算法却报告了它。一个零时长的预订算是一个冲突吗？也许不算，但决定这一点是一个产品问题，而这是一次重构。所以新算法明确地保留了旧的规则：

```typescript
export function findConflicts(bookings: readonly Booking[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  const byRoom = Map.groupBy(bookings, (booking) => booking.roomId);

  for (const roomBookings of byRoom.values()) {
    const sorted = roomBookings.toSorted((a, b) => a.start.getTime() - b.start.getTime());
    let active: Booking[] = [];

    for (const booking of sorted) {
      const start = booking.start.getTime();
      const end = booking.end.getTime();
      active = active.filter((other) => other.end.getTime() > start);
      for (const other of active) {
        if (other.start.getTime() < end) conflicts.push([other.id, booking.id]);
      }
      active.push(booking);
    }
  }
  return conflicts;
}
```

（`Map.groupBy` 和 `toSorted` 需要在 `tsconfig.json` 中设置 ES2023 或 ES2024 的 `lib`；对于更旧的目标，一个小的分组循环加上 `[...roomBookings].sort(...)` 也能完成同样的工作。）

调用方完全不需要改变：

```typescript
const tonight = await bookingRepository.findForDate(new Date("2026-05-04"));
const conflicts = findConflicts(tonight);
for (const [first, second] of conflicts) {
  await alerts.notifyFrontDesk(`Bookings ${first} and ${second} overlap`);
}
```

新版本一次遍历就按会议室分好了组，对每间会议室只排序一次，并且只比较那些时间范围可能重叠的预订。对于一个有着分布在数百间会议室中的数千次预订的典型夜晚，这把数百万次比较变成了几千次。零时长的情况现在是一个具名的单元测试，差分测试可以与旧文件一起退役，而如果产品团队以后决定零时长的预订应当算作冲突，那么这个修改只是一个显而易见之处的一个条件。

注意操作的顺序：提速是动机，但正确性是第一位的。如果你把函数体换进去就直接发布了，那么零时长的差异就会以一条无法解释的告警的形式出现在前台。

## 何时使用

- **当你看到一种明显更简单的方式来计算同样的结果时。** 一系列实际上是一次查表的特殊情况，一个实际上是一次库调用的循环，或者一个实际上是一次遍历的递归解法。
- **当一个标准库或一个可信的依赖已经实现了它时。** 用平台版本取代手写的排序、分组、日期运算或解析，可以去掉那些你原本需要维护的代码。
- **当测量表明算法就是瓶颈时。** 一个性能分析器指向一个函数，而修复办法是一个更好的[数据结构](https://en.wikipedia.org/wiki/Data_structure)或方法，而不是对现有的循环进行微调。
- **当你需要改变一个函数的行为、而当前的实现与你作对时。** 先进行替换，保持行为不变，使接下来的功能修改小而可评审。
- **当函数很小、并且被测试良好地覆盖时。** 正是这个条件让整体替换变得安全。

## 何时不使用

- **当函数庞大而纠缠时。** 一步替换一个 200 行的函数是一次重写，而不是一次重构。先用[提炼函数](../提炼函数/)分解它，然后替换需要替换的部分。
- **当你无法验证等价性时。** 没有测试，也没有比较新旧输出的方式，你就不会知道调用方依赖于哪些偶然的行为。在触碰任何东西之前，先编写特征测试。
- **当“更简单”只是一个口味问题时。** 把一个可读的循环换成一串密集的组合子，或者反过来，会耗费评审时间并增加风险，却没有改进任何东西。当管道明显更清晰时，使用[以管道取代循环](../以管道取代循环/)，否则就不要去动它。
- **当并不需要更快的算法时。** 一个更巧妙的算法通常更难阅读。如果当前的算法对于现实的数据来说已经足够快了，那么这笔交易就是一笔糟糕的交易。参见[过早优化](../过早优化/)。
- **当你实际上想要改变行为时。** 在同一次提交中修复一个缺陷并替换一个算法，会让两者都更难评审、也更难回滚。把它们作为两个独立的步骤来做。
- **当你需要在运行时使用不同的算法时。** 如果算法的选择取决于配置、数据规模或者客户，你想要的是[策略模式](../策略模式/)模式，而不是一次性的替换。

## 相关模式

- [提炼函数](../提炼函数/)：在替换之前，把算法隔离在一个小函数之中。
- [内联函数](../内联函数/)：有时最清晰的新算法，来自于先内联那些把一个简单的想法拆散到好几个地方的辅助函数。
- [分解条件表达式](../分解条件表达式/)：把一个复杂的条件判断分解为具名的部分，这常常会揭示出其中一个部分可以被彻底取代。
- [以管道取代循环](../以管道取代循环/)：一种更窄、更机械的替换，它把一个循环重写为一条集合管道，而不改变算法的思想。
- [以函数调用取代内联代码](../以函数调用取代内联代码/)：更小的表亲，被一次对已存在代码的调用所取代的，是一段代码，而不是一个完整的函数体。
- [特征测试](../特征测试/)：记录当前行为的测试，使你可以证明替换保留了它。
- [重新发明轮子](../重新发明轮子/)：这项重构常常通过把自定义代码换成一个标准实现来治愈的反模式。
- [策略模式](../策略模式/)：用于好几个算法必须共存、并在运行时被选择的情况，而不是一个算法永久地取代另一个。
- [过早优化](../过早优化/)：在没有测量的情况下，不要把一个可读的算法换成一个更快、更难懂的算法的理由。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。替换算法是关于封装那一章的最后一项，附有先分解、再替换的建议。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Substitute Algorithm”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/substituteAlgorithm.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的条目，位于组合方法的重构手法之中。
- Michael C. Feathers，*Working Effectively with Legacy Code*，Prentice Hall，2004 年。特征测试以及其他在你修改一个实现之前把行为固定下来的技术。
- Koen Claessen 和 John Hughes，“QuickCheck: A Lightweight Tool for Random Testing of Haskell Programs”，载于 *Proceedings of the Fifth ACM SIGPLAN International Conference on Functional Programming (ICFP)*，2000 年。基于属性的测试的起源，上面所使用的差分检查的一般形式。<https://doi.org/10.1145/351240.351266>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Know and use the libraries”一条论证了用标准算法取代手写算法的理由。
- Thomas H. Cormen、Charles E. Leiserson、Ronald L. Rivest 和 Clifford Stein，*Introduction to Algorithms*，第 4 版，MIT Press，2022 年。一本关于你很可能会替换进来的那些算法的参考书。
- Alexander Shvets，“Substitute Algorithm”，Refactoring.Guru。<https://refactoring.guru/substitute-algorithm>
- Wikipedia，“Test oracle”。关于一个测试如何判断一个输出是否正确的背景知识；在一个差分测试中，旧的实现扮演了这个角色。<https://en.wikipedia.org/wiki/Test_oracle>
