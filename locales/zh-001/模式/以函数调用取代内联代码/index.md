---
title: 以函数调用取代内联代码
slug: 以函数调用取代内联代码
category: refactorings
kind: refactoring
summary: 用一次对一个已经做着同样工作的现有函数的调用，取代一段内联代码，使意图被命名，而逻辑住在一个地方。
aliases:
  - 以函数调用取代内联代码
  - Replace Inline Code with Function Call
tags:
  - refactoring
  - duplication
  - readability
  - libraries
related:
  - 内联函数
  - 提炼函数
  - 替换算法
  - 重复代码
  - 重新发明轮子
  - 不要重复自己
  - 复制粘贴编程
  - 以管道取代循环
---
# 以函数调用取代内联代码

## 概要

以函数调用取代内联代码把一段代码换成对一个已经存在、并且做着同样事情的函数的调用。这个函数可能在你自己的代码库之中（某人去年写的一个领域辅助函数），也可能在语言的[标准库](https://en.wikipedia.org/wiki/Standard_library)之中（用 `Array.prototype.includes` 代替一个手写的循环）。那段代码消失了，调用说出了这段代码的用途，而逻辑现在有了一个单一的家。Martin Fowler 在 *Refactoring* 第 2 版中加入了它；它是[提炼函数](../提炼函数/)的安静的兄弟，用于你需要的函数已经被写好了的情况。

## 动机

函数把行为打包起来，而一个好的函数名会告诉读者这段代码是做什么用的，而不是它是如何工作的。当你发现一段内联代码所做的事情与一个现有的函数完全相同时，内联的版本在每一个重要的方面都更糟。它更长。它让读者必须弄清楚它的目的。而且它是逻辑的第二份副本，所以下一次对规则的修改（一个新的节假日、一个新的服务区域、一项新的舍入策略）必须在两个地方进行，而其中一个会被遗漏。

Fowler 的理由是，一次函数调用胜过做着同样工作的内联代码，因为名称解释了目的，也因为当函数的行为需要改变时，你只需要修改函数，而不是每一份副本。这就是[不要重复自己](../不要重复自己/)原则在最小尺度上的应用。

产生这种重复的情况是很熟悉的：

- **有人不知道这个辅助函数的存在。** 在一个大型代码库中，一位开发者写了一个计算工作日的循环，却没有意识到日历模块已经导出了一个。代码评审和搜索是你发现这一点的常见方式。
- **辅助函数来得更晚。** 内联代码先被写出来；后来，有人在别处提炼出了同样的逻辑，却没有回过头去更新每一份副本。
- **语言成长了。** 用于成员检查、查找、分组、展平和填充的手写循环，早于 `includes`、`find`、`Object.groupBy`、`flat` 和 `padStart` 的出现。为更旧的目标编写的代码从未被更新过。这是[重新发明轮子](../重新发明轮子/)在小尺度上的形式。
- **复制粘贴。** 一段代码是从函数中复制出来的，而不是调用它，也许是为了避免一次导入或一个依赖。那就是[复制粘贴编程](../复制粘贴编程/)，而这项重构就是对它的清理。

这与它的邻居有何不同？[提炼函数](../提炼函数/)从一段代码中创建一个新函数；在这里函数已经存在了。[替换算法](../替换算法/)用一个不同的算法取代一个函数的函数体；在这里你用一次调用取代某个其他函数内部的一段代码。而[内联函数](../内联函数/)走的是相反的方向，用函数体取代一次调用。

在每一次替换之前，有一个问题需要认真思考：现有的函数做的是否*完全*是同样的事情？一次重构的意义在于行为不会改变。一个名称正确的辅助函数，仍然可能在某个边界情况上有所不同：对空输入、时区、舍入或大小写敏感性的不同处理。Fowler 对这项重构的唯一例外是巧合的相似，而检验它的方法是看内联代码和函数是否会一起变化。如果对函数规则的修改也应当改变内联代码，那么它们就是同一个概念，而调用就是正确的。如果内联代码只是今天碰巧匹配，却代表着一条不同的规则，那么替换它就会把两个本应保持独立的东西耦合在一起。

## 做法

1. **找到现有的函数，并确认它做了什么。** 阅读它的函数体和测试。记下它的行为可能与内联代码有所不同的每一种方式：边界情况、错误处理、副作用、性能特征以及参数顺序。
2. **检查两者代表的是同一个概念。** 问一问将来对其中一个的修改是否应该改变另一个。如果不是，就停下来：这种相似是一个巧合。
3. **用一次对函数的调用取代内联代码。** 调整实参，使它们与函数的参数相匹配，并在内联代码产生它的结果的地方使用函数的返回值。
4. **测试。** 如果替换在某个边界情况上改变了行为，要么让调用点明确地处理那种情况，要么把这个差异作为一次有意的修改，放在一次独立的提交之中。
5. **搜索其他的副本。** 同样的代码片段常常出现在好几个地方。一次替换一个，每一个之后都进行测试。

步骤很短，因为这项重构很简单。技巧在于第 1 步：知道有什么已经可用，并确认它真的匹配。

## 示例

一家家政服务公司为技术人员预约上门服务。报价模块是在公司创立早期写的；共享的 `calendar` 和 `service-area` 模块是后来才有的，由另一个团队构建和测试。

```typescript
// calendar.ts (existing, shared, well tested)
export function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function isBusinessDay(date: Date, holidays: ReadonlySet<string>): boolean {
  const weekday = date.getUTCDay();
  return weekday !== 0 && weekday !== 6 && !holidays.has(isoDay(date));
}

/** Returns a copy of `from` if it is a business day, otherwise the next business day. */
export function nextBusinessDay(from: Date, holidays: ReadonlySet<string>): Date {
  const date = new Date(from);
  while (!isBusinessDay(date, holidays)) date.setUTCDate(date.getUTCDate() + 1);
  return date;
}
```

```typescript
// service-area.ts (existing)
const SERVICE_AREA_ZIPS: ReadonlySet<string> = new Set(["78701", "78702", "78703", "78704", "78705"]);

export function isInServiceArea(zip: string): boolean {
  return SERVICE_AREA_ZIPS.has(zip.trim().slice(0, 5));
}
```

下面是重构之前的报价函数：

```typescript
import { companyHolidays } from "./holidays.js";

const COVERED_ZIPS = ["78701", "78702", "78703", "78704", "78705"];

export interface AppointmentRequest {
  customerId: string;
  zip: string;
  requestedDate: Date;
  services: string[];
}

export interface Quote {
  earliestDate: string;
  services: string[];
}

export function quoteAppointment(request: AppointmentRequest): Quote {
  let covered = false;
  for (const zip of COVERED_ZIPS) {
    if (zip === request.zip) {
      covered = true;
      break;
    }
  }
  if (!covered) throw new Error(`ZIP ${request.zip} is outside our service area`);

  const date = new Date(request.requestedDate);
  while (
    date.getUTCDay() === 0 ||
    date.getUTCDay() === 6 ||
    companyHolidays.has(date.toISOString().slice(0, 10))
  ) {
    date.setUTCDate(date.getUTCDate() + 1);
  }

  const unique: string[] = [];
  for (const service of request.services) {
    if (unique.indexOf(service) === -1) unique.push(service);
  }

  return { earliestDate: date.toISOString().slice(0, 10), services: unique };
}
```

这里有四段代码是现有函数已经能处理的。一次处理一段，每一段之后都进行测试。

**工作日循环。** 它跳过周末和节假日，这恰好就是 `nextBusinessDay`。检查细节：两者都使用 UTC，都使用同样的 `YYYY-MM-DD` 键，当起始日期已经是一个工作日时都返回起始日期，并且都读取同一个节假日集合。它们是同一个概念：如果公司增加了一条技术人员在感恩节后一天不工作的规则，两者都应该改变。替换它。

**日期格式化。** `date.toISOString().slice(0, 10)` 就是 `isoDay`。同样的概念，同样的行为。替换它。

**去重循环。** 它按顺序保留每一项服务的第一次出现。一个 `Set` 会保留插入顺序，所以 `[...new Set(request.services)]` 会产生同样的数组。替换它。

**服务区域循环。** 这是有意思的一个。`isInServiceArea` 显然是同一个概念，但它不是同样的行为。它会修剪空白，并通过取前五个字符来接受诸如 `"78704-1234"` 之类的 ZIP+4 邮政编码，而内联循环要求的是精确匹配。调用它会接受那些报价函数目前会拒绝的请求。报价模块的列表还重复了服务区域模块的列表，而在公司第一次扩张时，两者就会逐渐偏离。

正确的做法是分两次提交。首先是重构：替换那三段完全匹配的代码。然后，有意地切换到 `isInServiceArea`，并添加一个测试，表明 ZIP+4 输入现在会被接受。第二次提交是一次行为变更，被标记为行为变更，也作为行为变更来评审。

```typescript
import { companyHolidays } from "./holidays.js";
import { isoDay, nextBusinessDay } from "./calendar.js";
import { isInServiceArea } from "./service-area.js";

export function quoteAppointment(request: AppointmentRequest): Quote {
  if (!isInServiceArea(request.zip)) {
    throw new Error(`ZIP ${request.zip} is outside our service area`);
  }
  return {
    earliestDate: isoDay(nextBusinessDay(request.requestedDate, companyHolidays)),
    services: [...new Set(request.services)],
  };
}
```

使用方式没有改变：

```typescript
const quote = quoteAppointment({
  customerId: "cus_5521",
  zip: "78704-1234",
  requestedDate: new Date("2026-12-26T09:00:00Z"), // a Saturday
  services: ["hvac-inspection", "filter-replacement", "hvac-inspection"],
});
console.log(quote); // { earliestDate: "2026-12-28", services: ["hvac-inspection", "filter-replacement"] }
```

函数从大约二十五行缩减到了六行，而现在每一行都说出了它的含义。`COVERED_ZIPS` 列表不见了，所以服务区域有了一个单一的事实来源。而当日历团队添加感恩节后一天的规则时，报价会遵守它，而无需任何人记得这个模块的存在。

关于去重的一个小细节：`Array.prototype.includes`、`indexOf` 和 `Set` 比较值的方式并不完全相同。`indexOf` 使用严格相等，而 `includes` 和 `Set` 使用 SameValueZero，它把 `NaN` 视为等于它自身。对于一个字符串数组，这没有任何区别，但对于数字，它可能会有区别。检查这类细节正是做法的第 1 步的用途。

## 何时使用

- **当内联代码重复了你的代码库中的一个现有函数时。** 调用这个函数，使规则住在一个地方。
- **当手写的代码重复了一个标准库函数时。** 成员检查、搜索、分组、填充和日期格式化都是常见的候选。
- **当你在好几个地方发现了同样的代码片段、而其中一个已经是一个函数时。** 把所有的副本都指向它。
- **当一段代码需要一条注释来解释它、而一个现有函数的名称说的是同样的事情时。** 调用就是注释。
- **当你即将修改一条有着内联副本的规则时。** 先替换这些副本，使修改只发生一次。

## 何时不使用

- **当现有的函数做的事情有着微妙的不同时。** 边界情况上的差异意味着替换是一次行为变更。有意地进行它，放在它自己的提交之中，并附上一个测试，或者保留内联代码。
- **当相似是一个巧合时。** 两段今天计算出同样的值、却代表着不同业务规则的代码应当保持分开，使修改其中一个不会悄无声息地改变另一个。
- **当调用会增加一个不想要的依赖时。** 为了省下三行代码而导入一个庞大的模块，或者一个来自另一个层次或限界上下文的模块，其代价可能会超过重复。一份小小的局部副本有时是两害相权取其轻。
- **当函数位于一条经过测量的热点路径上、而调用会增加真正的开销时。** 这很少见，但如果一个性能分析器表明一个通用的辅助函数在内联循环不会进行分配或复制的地方进行了分配或复制，就保留内联代码，并记录原因。
- **当不存在合适的函数时。** 那时你想要的是[提炼函数](../提炼函数/)，它会先创建这个函数。

## 逆向重构

[内联函数](../内联函数/)是它的逆操作：它用函数体取代一次调用。当函数的名称不再比它的函数体增加任何东西时，或者作为重新组织代码之前的一个临时步骤时，使用它。不要只是为了定制一个调用方而内联一个共享的函数；改为给那个调用方它自己的函数。

## 相关模式

- [内联函数](../内联函数/)：逆操作，用一次调用所运行的代码取代这次调用。
- [提炼函数](../提炼函数/)：从内联代码中创建一个新函数，用于没有合适的现有函数的情况。
- [替换算法](../替换算法/)：用一个更好的算法取代一个函数的整个函数体，而不是用一次调用取代一段代码。
- [重复代码](../重复代码/)：当其中一份副本已经是一个函数时，这项重构所消除的异味。
- [重新发明轮子](../重新发明轮子/)：手写版本的库函数背后的反模式。
- [不要重复自己](../不要重复自己/)：每一项知识都应当有一个权威的表示这一原则。
- [复制粘贴编程](../复制粘贴编程/)：现有函数的内联副本的一个常见来源。
- [以管道取代循环](../以管道取代循环/)：常常一起使用，用诸如 `filter` 和 `map` 之类的集合函数重写循环。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。以函数调用取代内联代码出现在关于移动特性的那一章。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Inline Code with Function Call”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceInlineCodeWithFunctionCall.html>
- Martin Fowler，“Changes for the 2nd Edition of Refactoring”，martinfowler.com。列出了第 2 版中新增的重构手法。<https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: Your Journey to Mastery*，20 周年纪念版，Addison-Wesley，2019 年。DRY 原则及其对知识而不是文本的关注。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Know and use the libraries”一条论证了标准库函数胜过手写代码。
- MDN Web Docs，“Array.prototype.includes()”。记录了上面提到的 SameValueZero 比较。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Array/includes>
- MDN Web Docs，“Set”。记录了集合的插入顺序迭代和值相等性。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Set>
- Wikipedia，“Don't repeat yourself”。<https://en.wikipedia.org/wiki/Don%27t_repeat_yourself>
