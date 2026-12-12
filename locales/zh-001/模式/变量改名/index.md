---
title: 变量改名
slug: 变量改名
category: refactorings
kind: refactoring
summary: 给一个变量起一个说出它保存着什么、以及为什么保存的名称，并更新每一处引用，使读者无需解码就能理解代码。
aliases:
  - 变量改名
  - 重命名变量
  - Rename Variable
tags:
  - refactoring
  - naming
  - readability
  - variables
related:
  - 改变函数声明
  - 字段改名
  - 封装变量
  - 神秘命名
  - 提炼变量
  - 拆分变量
  - 通用语言
---
# 变量改名

## 概要

变量改名把一个变量的名称修改为一个更好地描述它所保存的东西的名称，并更新每一处引用以与之匹配。在许多代码库中，它是最频繁的重构，也是最安全的重构之一，因为对于一个局部变量，整个修改在一屏之内就能看到。对于作用域更宽的变量，例如模块级别的状态或者被导出的常量，它需要多一点小心，而安全的路径通常要先经过[封装变量](../封装变量/)。函数的改名和记录字段的改名有它们自己的条目：[改变函数声明](../改变函数声明/)和[字段改名](../字段改名/)。

## 动机

名称是代码解释自身的主要方式。一位遇到 `d`、`tmp`、`list2` 或 `data` 的读者，必须从这个变量的使用方式中推断出它的含义，而且每一次都要重做这项工作。一位遇到 `remainingSeats` 或 `gracePeriodEnd` 的读者则不必。Fowler 在 *Refactoring* 第 2 版中把[神秘命名](../神秘命名/)列为第一种异味，而 Phil Karlton 那句著名的俏皮话（给事物命名是计算机科学中两大难题之一）之所以如此频繁地被引用，是因为每个人都对它深有体会。

你很少能第一次就把一个名称起对。在编写代码时，你按照你在那一刻所知道的东西来命名，而那通常是机制（`result`、`items`、`value`）。后来你对领域有了更好的理解，或者这个变量的角色发生了变化，旧的名称就开始撒谎了。改名是让代码赶上你的理解的方式。Arlo Belshee 正是出于这个原因把命名描述为一个过程：从一个诚实的占位名称开始，然后随着你的学习不断改进它。

一个好的变量名是什么样的，取决于作用域和用途：

- **作用域决定长度。** 一个在两行代码中使用的循环索引可以是 `i`。`orders.map((o) => o.id)` 中的一个 lambda 参数可以是 `o`。一个在五十行之后才被读取、或者从一个模块中被导出的变量，需要一个完整的描述性名称。作用域越宽，名称需要承载的东西就越多。
- **说出它意味着什么，而不是它是什么。** `orderList` 重复了类型；`unshippedOrders` 说出了是哪些订单。TypeScript 已经记录了类型，所以把类型编码到名称之中（这种习惯被称为[匈牙利命名法](https://en.wikipedia.org/wiki/Hungarian_notation)）大多只会增加噪声。
- **包含单位。** `timeout` 会招来缺陷，而 `timeoutMs` 能够预防它们。以辅币单位表示的金额应当叫作 `amountCents`，而不是 `amount`。
- **让布尔值读起来像事实。** `isOverdue`、`hasCapacity` 和 `canRetry` 在一个 `if` 中读起来很自然。`flag`、`status` 或者一个诸如 `notDisabled` 之类的否定形式则不然。
- **使用领域的词语。** 如果运营团队说的是“shift”（班次），而代码说的是“block”（时间块），那么每一次交谈都需要翻译。让代码与[通用语言](../通用语言/)保持一致。

改名也会暴露问题。如果你无法为一个变量找到一个诚实的名称，它可能在做两份工作：先作为一个累计总数被赋值，然后又被复用为一个格式化后的字符串。那是[拆分变量](../拆分变量/)，而它应当先进行。

## 做法

1. **如果这个变量被广泛使用，考虑先进行[封装变量](../封装变量/)。** 一旦所有的访问都经过一个 getter 和一个 setter，重命名底层的变量就只会触及那两个函数。访问函数可以在以后通过[改变函数声明](../改变函数声明/)及其迁移做法来重命名。
2. **找到所有的引用并修改每一处。** 对于一个局部变量或模块私有的变量，使用你的编辑器的语义改名功能（Rename Symbol，在 Visual Studio Code 中按 F2），它会遵循作用域，忽略无关作用域中的同名标识符，并更新导入语句。避免使用朴素的文本搜索与替换：它会重命名注释、字符串和无关的标识符，还会遗漏带别名的导入。
3. **如果这个变量是已发布的，** 也就是说其他包或代码仓库会导入它，你就无法一次性修改每一处引用。导出新的名称，把旧的名称保留为一个已弃用的别名，并在调用方完成迁移之后移除这个别名。
4. **如果这个变量是一个常量，** 第 3 步的一个简单的替代方案是把它复制到一个带有新名称的新常量之中，让旧常量指向新常量，然后逐步迁移引用。
5. **测试。**

留意两个陷阱。第一，**遮蔽**：在一个已经能看到外层 `pageSize` 的函数内部把 `limit` 重命名为 `pageSize`，会悄无声息地改变某些引用所解析到的变量。语义改名工具通常会对此发出警告，而手工编辑则不会。第二，**逃逸到数据之中的名称**。如果一个变量的名称通过简写属性（`{ userId }`）、一个日志字段或者一份序列化的载荷被用作一个对象的键，那么重命名它就会改变输出。TypeScript 的改名工具会通过把简写展开为 `{ userId: accountId }` 来处理它，从而保持行为不变，但一次手工改名可能不会。

## 示例

下面是一家医院的排班服务中的一个函数。它找出本周仍然可以接下一个空缺班次的护士。

```typescript
interface Nurse {
  id: string;
  name: string;
  certifications: string[];
  scheduledHoursThisWeek: number;
}

interface OpenShift {
  id: string;
  unit: string;
  requiredCertification: string;
  start: Date;
  durationHours: number;
}

const MAX = 48;

export function eligible(list: Nurse[], s: OpenShift): Nurse[] {
  const res: Nurse[] = [];
  for (const n of list) {
    const h = n.scheduledHoursThisWeek + s.durationHours;
    const ok = n.certifications.includes(s.requiredCertification);
    if (ok && h <= MAX) {
      res.push(n);
    }
  }
  return res;
}
```

阅读这段代码，你必须弄清楚 `MAX` 是一个每周的工时上限，`h` 是如果这位护士接下这个班次后的预计工时，而 `ok` 意味着“持有正确的资质证书”。这些都不难，但都是可以避免的工作。

**第 1 步：重命名局部变量。** 它们的作用域都在这个函数之内，所以语义改名是安全而即时的。一次改一个，并在每两次之间运行测试。

- `h` 变成 `projectedWeeklyHours`：它说出了这个数字是什么，以及它所涵盖的时间段。
- `ok` 变成 `isCertified`：它是一个布尔值，所以它读起来像一个事实。
- `res` 变成 `eligibleNurses`。
- `n` 变成 `nurse`。循环体很短，但 `n` 很容易被误读为一个计数。
- `list` 变成 `nurses`，而 `s` 变成 `shift`。参数是函数接口的一部分，但在 TypeScript 中重命名它们不会影响调用方，因为实参是按位置传递的。

**第 2 步：重命名模块常量。** `MAX` 是这个模块私有的，所以语义改名会更新每一处引用。新名称包含了单位和时间段。

**第 3 步：重命名函数。** `eligible` 是被导出的，所以这是[改变函数声明](../改变函数声明/)，而不是变量改名。所有的调用方都在这个代码仓库之中，所以适用简单做法。

**之后：**

```typescript
const MAX_WEEKLY_HOURS = 48;

export function nursesEligibleForShift(nurses: Nurse[], shift: OpenShift): Nurse[] {
  const eligibleNurses: Nurse[] = [];
  for (const nurse of nurses) {
    const projectedWeeklyHours = nurse.scheduledHoursThisWeek + shift.durationHours;
    const isCertified = nurse.certifications.includes(shift.requiredCertification);
    if (isCertified && projectedWeeklyHours <= MAX_WEEKLY_HOURS) {
      eligibleNurses.push(nurse);
    }
  }
  return eligibleNurses;
}
```

逻辑没有改变，而条件现在读起来就像一位护士长会陈述的规则。有了清晰的名称，进一步的清理就很容易看出来了：这个循环是一次过滤，而[以管道取代循环](../以管道取代循环/)会缩短它。改名常常会让下一次重构变得显而易见。

```typescript
const shift: OpenShift = {
  id: "SH-3307",
  unit: "ICU",
  requiredCertification: "CCRN",
  start: new Date("2026-02-12T19:00:00Z"),
  durationHours: 12,
};

const candidates = nursesEligibleForShift(
  [
    { id: "N-1", name: "Amara Okafor", certifications: ["BLS", "CCRN"], scheduledHoursThisWeek: 36 },
    { id: "N-2", name: "Luis Ortega", certifications: ["BLS"], scheduledHoursThisWeek: 24 },
    { id: "N-3", name: "Mei Tanaka", certifications: ["CCRN"], scheduledHoursThisWeek: 40 },
  ],
  shift,
);
console.log(candidates.map((nurse) => nurse.name)); // ["Amara Okafor"]
```

**重命名一个已发布的常量。** 假设 `MAX` 是从一个被好几个服务导入的共享包中导出的。直接改名会破坏它们。改为添加新的名称，并把旧的名称作为一个已弃用的别名保留一两个版本：

```typescript
export const MAX_WEEKLY_HOURS = 48;

/** @deprecated Use MAX_WEEKLY_HOURS. Will be removed in scheduling-rules 3.0. */
export const MAX = MAX_WEEKLY_HOURS;
```

编辑器会给对 `MAX` 的使用画上删除线，使用者按照他们自己的节奏进行迁移，而你在下一个主版本中删除这个别名。对于可变的共享状态而不是一个常量，就像做法中所描述的那样，先进行封装。

## 何时使用

- **当一个名称没有说出这个变量保存着什么时。** 小作用域之外的单个字母、`data`、`info`、`tmp`、`result` 和 `value` 是常见的冒犯者。
- **当一个名称已经变得错误时。** 这个变量过去保存着所有的订单，而现在只保存未发货的订单；名称必须跟上。
- **当一个数字没有单位时。** 在有人把它们弄混之前，加上 `Ms`、`Seconds`、`Cents`、`Bytes` 或者任何适用的单位。
- **当一个布尔值读起来不像一个事实时。** 把 `flag` 或 `check` 重命名为 `isExpired` 或 `hasPendingRefund`。
- **当代码与业务对同一个东西使用不同的词语时。** 朝着领域词汇的方向改名，使交谈与代码保持一致。
- **当你刚刚弄明白一个变量的含义时。** 在你忘记之前，把这份理解记录在名称之中，作为一次它自己的小提交。

## 何时不使用

- **当作用域很小、而惯例已经涵盖了它时。** 一个三行循环中的 `i`、表示坐标的 `x` 和 `y`，以及一个 `catch` 中的 `err`，对每一位读者来说都很清楚。在那里使用更长的名称只会增加噪声。
- **当新名称只是不同、而不是更好时。** 改名会耗费评审的注意力，并让历史记录更难追踪。当新名称携带了更多的信息、或者消除了一个谎言时，再进行改名。
- **当这个变量是已发布的、而你又没有迁移路径时。** 被导出的名称是一个接口的一部分。使用一个已弃用的别名，或者对于可变状态，先进行封装。
- **当这个名称被反射地使用、或者出现在数据之中时。** 那些名称会变成对象的键、查询参数、模板绑定或序列化字段的变量，也需要更新它们的使用者。那更接近于带有一次数据迁移的[字段改名](../字段改名/)。
- **当这个变量有好几份工作时。** 没有哪一个单一的名称会是诚实的。先使用[拆分变量](../拆分变量/)，然后为每一部分命名。
- **当你忍不住想在一次行为变更的中途进行改名时。** 让改名成为它自己的提交，使评审者可以快速地检查它，而行为变更也保持可读。

## 相关模式

- [改变函数声明](../改变函数声明/)：针对函数名称和参数的同一种重构。
- [字段改名](../字段改名/)：重命名一条记录或一个类的一个字段，在那里名称也可能是被存储或被传输的数据的一部分。
- [封装变量](../封装变量/)：通过让所有的访问都经过两个函数，使重命名一个被广泛使用的变量变得安全。
- [神秘命名](../神秘命名/)：变量改名最常修复的代码异味。
- [提炼变量](../提炼变量/)：为一个表达式引入一个新的、命名良好的变量，而不是重命名一个现有的变量。
- [拆分变量](../拆分变量/)：把一个有着好几个角色的变量分开，使每一个都能得到一个诚实的名称。
- [通用语言](../通用语言/)：好的名称应当使用的共享领域词汇。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了变量改名；第 3 章以神秘命名开启了异味目录。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Rename Variable”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/renameVariable.html>
- Martin Fowler，“TwoHardThings”，martinfowler.com。收集了 Phil Karlton 关于命名的那句名言及其各种变体。<https://martinfowler.com/bliki/TwoHardThings.html>
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。第 11 章“The Power of Variable Names”，关于名称长度、作用域、布尔值名称和单位。
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年。第 2 章“Meaningful Names”。
- Felienne Hermans，*The Programmer's Brain*，Manning，2021 年。包含一章关于名称如何影响理解、以及如何选择更好的名称的内容。
- Arlo Belshee，关于把命名作为一个过程的系列博客文章，自 2016 年起发表于其个人博客。描述了以小步改进名称，从无意义的名称到诚实的名称，再到领域特定的名称。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。通用语言这一思想的来源。
- Visual Studio Code 文档，“Refactoring”，包括 Rename Symbol。<https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia，“Naming convention (programming)”。<https://en.wikipedia.org/wiki/Naming_convention_(programming)>
