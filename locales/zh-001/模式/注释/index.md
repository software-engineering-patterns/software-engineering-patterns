---
title: 注释
slug: 注释
category: code-smells
kind: code-smell
summary: 用来解释不清晰的代码在做什么的注释，它们充当了除臭剂，掩盖了那些如果经过重构、本可以自己说出同样内容的代码。
aliases:
  - 注释
  - 注释异味
  - 除臭剂注释
  - 过多的注释
  - Deodorant Comments
  - Excessive Comments
tags:
  - readability
  - naming
  - refactoring
  - code-quality
related:
  - 神秘命名
  - 过长函数
  - 提炼函数
  - 改变函数声明
  - 引入断言
  - 意图揭示接口
  - 架构决策记录
  - 死代码
---
# 注释

## 概要

注释并不坏。异味在于它们的一种特定用法：一条解释一段代码在做*什么*的[注释](https://en.wikipedia.org/wiki/Comment_(computer_programming))，因为代码本身太不清晰，无法说明这一点。在 *Refactoring* 中，Fowler 和 Beck 把注释称为一种香甜的气味，并指出它们常常被用作除臭剂：一大段注释标记出了代码需要加工的地方。他们的建议是先尝试重构，使注释变得多余，并把注释留给代码无法表达的东西：为什么作出了一个选择，你对什么不确定，以及读者不应该做什么。

## 症状

- 一个被注释划分成若干小节的过长函数（`// validate input`、`// compute discount`、`// save`）。每一条注释都是一个等待诞生的函数名。
- 复述代码的注释：`retries++` 上方的 `// increment retry count`。
- 解释一个晦涩的变量是什么意思的注释：`const t = 86400; // seconds in a day`。
- 描述代码默默依赖的假设的注释：`// items must be sorted by date here`。
- 与代码相矛盾的注释，因为代码改变了，而注释没有。
- “以防万一”而保留下来的被注释掉的代码，常常没有任何关于原因的解释。
- 文件顶部的变更日志、作者姓名和日期，重复了版本控制的内容。
- 出于习惯或一条 lint 规则而生成的、在每一个微不足道的 getter 上的文档注释（`/** Gets the name. */`）。

## 危害

一条解释代码在做什么的注释，是同一份知识的第二份副本，用的是一种编译器不会检查的语言。当代码改变时，没有任何东西迫使注释随之改变。随着时间的推移，两者会逐渐偏离，而一条陈旧的注释比没有注释更糟：读者信任它，而它告诉他们的是错误的东西。这与让[重复代码](../重复代码/)代价高昂的分歧问题是同一个问题。

解释性的注释还会**隐藏缺失的设计**。如果你需要一条注释来说“这一段计算会员折扣”，那么代码是在告诉你，有一个叫作会员折扣的概念，而它在程序中没有名称。给它一个名称（一个函数、一个变量、一个类型），这个概念就变成了一个你可以调用、测试、搜索和复用的东西。一条注释只是在那一个地方为人类读者给了它一个名称。

最后，噪声会耗费注意力。一个每一行都有旁白的文件，会训练读者跳过注释，于是那一条真正重要的注释（“不要重新排列这些调用；支付服务商要求在结算之后进行扣款”）也和其余的注释一起被跳过了。

## 成因

- **代码先被写得能工作，然后被解释而不是被清理。** 写注释比重构更快，所以解释被硬加了上去。
- **过长的函数和糟糕的名称。** 注释弥补了[过长函数](../过长函数/)和[神秘命名](../神秘命名/)。
- **要求到处写注释的规则。** 要求每一个成员都有一条文档注释的编码规范或 lint 工具，会产生什么也没说的样板代码。
- **教学习惯。** 教程为初学者给每一行都加上注释，而这种风格被带进了生产代码之中。
- **害怕删除。** 被注释掉的代码和旧的笔记之所以留了下来，是因为没有人确定删除它们是否安全。

## 示例

一个仓库服务决定一个订单今天能否发货。这个函数有大量的注释，而每一条注释都在做真正的工作，这正是问题所在。

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

export function canShipToday(order: Order, stock: Map<string, number>, now: Date): boolean {
  // check every line is in stock
  for (const l of order.lines) {
    const q = stock.get(l.sku) ?? 0;
    if (q < l.quantity) return false;
  }

  // cutoff is 14:00 local warehouse time (UTC+1), express gets until 16:00
  const h = (now.getUTCHours() + 1) % 24;
  const c = order.express ? 16 : 14;
  if (h >= c) return false;

  // no shipping on weekends (0 = Sunday, 6 = Saturday)
  const d = new Date(now.getTime() + 3_600_000).getUTCDay();
  if (d === 0 || d === 6) return false;

  // international orders need customs paperwork, which takes until the next day
  // if (order.country !== "DE") return order.placedAt < startOfDay(now);
  if (order.country !== "DE") {
    const start = new Date(now);
    start.setUTCHours(0, 0, 0, 0);
    start.setTime(start.getTime() - 3_600_000); // midnight local = 23:00 UTC the day before
    return order.placedAt < start;
  }

  return true;
}
```

每一条注释都是一个未命名的想法的标签：“每一行都有库存”、“在截止时间之前”、“一个工作日”、“报关文件已准备好”。有一行被注释掉的代码，没有人敢删除，而时区算术被重复了三次，使用了一个固定的一小时偏移量，这在一年中有一半的时间是错误的，因为中欧时间会切换到夏令时。那条关于 UTC+1 的注释让这个缺陷看起来像是有意为之。

用[提炼函数](../提炼函数/)和[提炼变量](../提炼变量/)进行重构，把每一条注释都变成了一个名称。时区处理被移到了一个地方，在那里可以被正确地完成。幸存下来的那一条注释解释了一个代码无法表达的业务原因。

```typescript
interface OrderLine { sku: string; quantity: number }
interface Order { id: string; lines: OrderLine[]; placedAt: Date; express: boolean; country: string }

const WAREHOUSE_TIME_ZONE = "Europe/Berlin";
const WAREHOUSE_COUNTRY = "DE";
const STANDARD_CUTOFF_HOUR = 14;
const EXPRESS_CUTOFF_HOUR = 16;

function warehouseClock(at: Date): { hour: number; weekday: string; date: string } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WAREHOUSE_TIME_ZONE, hour: "numeric", hourCycle: "h23", weekday: "short",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(at);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return { hour: Number(get("hour")), weekday: get("weekday"), date: `${get("year")}-${get("month")}-${get("day")}` };
}

function allLinesInStock(order: Order, stock: ReadonlyMap<string, number>): boolean {
  return order.lines.every((line) => (stock.get(line.sku) ?? 0) >= line.quantity);
}

function isBeforeCutoff(order: Order, now: Date): boolean {
  const cutoff = order.express ? EXPRESS_CUTOFF_HOUR : STANDARD_CUTOFF_HOUR;
  return warehouseClock(now).hour < cutoff;
}

function isWarehouseWorkingDay(now: Date): boolean {
  const { weekday } = warehouseClock(now);
  return weekday !== "Sat" && weekday !== "Sun";
}

function customsPaperworkReady(order: Order, now: Date): boolean {
  if (order.country === WAREHOUSE_COUNTRY) return true;
  // The customs broker only processes orders received before the start of the
  // warehouse day, so international orders placed today ship tomorrow.
  return warehouseClock(order.placedAt).date < warehouseClock(now).date;
}

export function canShipToday(order: Order, stock: ReadonlyMap<string, number>, now: Date): boolean {
  return allLinesInStock(order, stock)
    && isWarehouseWorkingDay(now)
    && isBeforeCutoff(order, now)
    && customsPaperworkReady(order, now);
}

// Usage
const stock = new Map([["MUG-BLUE", 40], ["TEA-SENCHA", 3]]);
const order: Order = {
  id: "SO-88213",
  lines: [{ sku: "MUG-BLUE", quantity: 2 }, { sku: "TEA-SENCHA", quantity: 1 }],
  placedAt: new Date("2026-06-09T07:15:00Z"),
  express: false,
  country: "DE",
};
console.log(canShipToday(order, stock, new Date("2026-06-09T10:30:00Z")));
```

顶层函数现在读起来就像业务规则，而每一部分都可以被单独测试。被注释掉的那一行消失了；如果有人需要它，版本控制还记得它。幸存下来的注释是一条*为什么*的注释：它记录了一个来自代码之外的约束（报关代理的流程），这是任何重命名都无法表达的。比较 ISO 日期字符串之所以可行，是因为 `YYYY-MM-DD` 的字典序与日期顺序一致，这也是一种可能值得加上一条简短注释的微妙之处。

当一条注释陈述了一个假设时（“这里的商品必须是排好序的”），更好的做法常常是[引入断言](../引入断言/)，使这个假设得到检查，而不仅仅是被陈述。

## 有效的重构手法

- [提炼函数](../提炼函数/)：把一段带注释的代码变成一个以这条注释命名的函数。
- [改变函数声明](../改变函数声明/)：重命名一个其注释解释了它真正做什么的函数，让名称说出这一点。
- [提炼变量](../提炼变量/)：用一个命名良好的变量取代一条解释一个表达式的注释。
- [变量改名](../变量改名/)：用 `secondsPerDay` 取代 `t` 加一条注释。
- [引入断言](../引入断言/)：用检查一个假设的代码，取代陈述这个假设的注释。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：用一个具名的常量取代一个带注释的数字。
- [移除死代码](../移除死代码/)：删除被注释掉的代码；版本控制保留着历史。

## 何时使用

当注释说出了代码无法说出的东西时，它们就是正确的工具，而根本不是一种异味：

- 为什么作出了一个选择，尤其是一个令人意外的选择：针对一个库缺陷的变通办法（附上指向该问题的链接）、一项监管要求、一次性能测量。
- 关于后果的警告：“改变这个顺序会破坏重试时的幂等性”。
- 为库编写的公共 API 文档（TSDoc、JSDoc），为那些永远不会阅读源代码的人描述契约、单位和错误行为。
- 对一个真正复杂的算法的概述，并附上它所实现的论文或规范的引用。
- 一个被跟踪的、标注了日期的、或者链接到一张工单的 `TODO` 或 `FIXME`，诚实地标记出已知的债务。
- 诸如许可证头之类的法律声明。

## 何时不使用

在以下情况下，进行重构，而不是写注释：

- 注释描述了一段代码做了什么；把它提取出来，并用这条注释作为名称。
- 注释解释了一个变量或参数是什么意思；重命名它。
- 注释陈述了一个代码本可以检查的假设。
- 注释逐行讲述显而易见的代码。
- 注释是被注释掉的代码、一份变更日志，或者版本控制已经记录了的署名。
- 注释已经与代码偏离；现在就修复或删除它，因为一条错误的注释会主动地误导人。

## 相关模式

- [神秘命名](../神秘命名/)：许多解释性的注释之所以存在，只是因为一个名称不清晰；修复这个名称，注释就会消失。
- [过长函数](../过长函数/)：函数内部的小节注释，是它应当被拆分的经典迹象。
- [意图揭示接口](../意图揭示接口/)：让名称说出代码做了什么、使读者无需阅读它是如何做的设计目标。
- [死代码](../死代码/)：被注释掉的代码是带有额外噪声的死代码。
- [架构决策记录](../架构决策记录/)：存放跨越不止一个函数的“为什么”的地方，在那里一条代码注释会被淹没。
- [文档即代码](../文档即代码/)：把散文形式的文档保存在版本控制之中，紧挨着代码，并像代码一样被评审。
- [契约式设计](../契约式设计/)：把关于前置条件和后置条件的注释变成经过检查的断言。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“CodeSmell”，martinfowler.com，2006 年。<https://martinfowler.com/bliki/CodeSmell.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 4 章“Comments”。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年，第 32 章“Self-Documenting Code”。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。主张写那些描述从代码中看不出来的东西的注释。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。
- TSDoc，TypeScript 的文档注释标准。<https://tsdoc.org/>
- Wikipedia，“Comment (computer programming)”。<https://en.wikipedia.org/wiki/Comment_(computer_programming)>
- Wikipedia，“Self-documenting code”。<https://en.wikipedia.org/wiki/Self-documenting_code>
