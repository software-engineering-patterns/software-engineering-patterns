---
title: 柯里化
slug: 柯里化
category: functional
kind: pattern
summary: 把一个接受好几个参数的函数转变为一串每个只接受一个参数的函数，使参数的任何前缀都可以被提前提供。
aliases:
  - 舍恩芬克尔化
  - Schönfinkelization
tags:
  - functional-programming
  - arity
  - specialization
  - composition
related:
  - 偏应用
  - 闭包
  - 高阶函数
  - 函数组合
  - 无点风格
  - 依赖注入
---
# 柯里化

## 概要

柯里化把一个有好几个参数的函数 `f(a, b, c)` 转换为一个由单参数函数组成的序列 `f(a)(b)(c)`。每一次调用都返回一个等待下一个参数的新函数，直到最后一个参数到来并计算出结果。好处在于你可以在链条中的任何一点停下来，免费得到一个特化的函数，它可以整齐地放入期望单参数函数的 `map`、`filter` 和组合管道之中。

## 别名

舍恩芬克尔化（Schönfinkelization），得名于 Moses Schönfinkel，他在 1924 年使用了这种技术，早于 Haskell Curry 在组合子逻辑中对它的进一步发展。“柯里化”（currying）这个名字通常被归功于 Christopher Strachey。

## 意图

让每一个多参数的函数都可以作为一个单参数函数来使用，使类似配置的参数可以被提前固定，剩下的函数可以被传给高阶函数并与其他函数组合，而特化不需要任何额外的辅助函数。

## 问题

一家诊所的排班服务有一个检查一次预约是否能放进一位医生的日程表的函数：

```typescript
function fitsCalendar(calendar: Calendar, durationMinutes: number, start: Date): boolean {
  /* checks working hours, existing bookings, and buffers */
}
```

预约页面需要显示 Okafor 医生今天每一个空闲的 30 分钟时段，而改约作业需要几位医生在一周之内每一个空闲的 60 分钟时段。两者都从一个候选开始时间的列表开始，并对它进行过滤。因为 `fitsCalendar` 接受三个参数，而 `filter` 只传递一个，所以每一个调用点都要编写一个适配器：

```typescript
const free30 = candidates.filter((start) => fitsCalendar(okafor, 30, start));
const free60 = candidates.filter((start) => fitsCalendar(calendar, 60, start));
```

这出现一次是可以忍受的。在一个有着几十个这样的函数（`formatMoney(locale, currency, cents)`、`hasPermission(policy, role, action)`、`priceFor(rateTable, zone, weight)`）的代码库中，箭头函数适配器会成倍增加，而同样的“固定前几个参数”的步骤在每一个地方都要手工编写。适配器也会模糊意图：读者必须检查 lambda 的参数落在了哪一个参数上。

## 背景与制约因素

- **高阶函数期望的是一元函数。** `map`、`filter`、`then` 和 `pipe` 用一个值来调用它们的函数参数。
- **参数有着不同的生命周期。** 一个日程表或一种货币很早就已知，并且很少变化；一个开始时间或一个金额在每一次调用时都会变化。
- **特化应当是廉价的。** 推导出“Okafor 医生的 30 分钟检查器”不应当每次都需要一个新的有名字的函数。
- **参数顺序成为一个设计决策。** 只有当最可能被固定的参数排在前面时，柯里化才会有所帮助。
- **TypeScript 和 JavaScript 默认不是柯里化的。** 与 Haskell 或 F# 不同，每一个函数都一次性地接受它的所有参数，所以柯里化是一种你选择采用的风格，并且它必须与普通的代码共存。
- **可读性因团队而异。** `f(a)(b)(c)` 在写 Haskell 的人看来很自然，而在不写的人看来很奇怪。

## 解决方案

编写（或转换）函数，使它接受它的第一个参数，并返回一个接受下一个参数的函数，依此类推：

```typescript
const fitsCalendar = (calendar: Calendar) => (durationMinutes: number) => (start: Date): boolean => { /* ... */ };
```

每一个中间函数都通过一个[闭包](../闭包/)记住到目前为止提供的参数。用所有参数调用它，`fitsCalendar(cal)(30)(start)`，会得到与未柯里化的版本相同的结果。用部分参数调用它，会得到一个特化的函数，你可以为它命名、存储它或者把它传递下去。

把参数从最稳定的排到最不稳定的：配置和依赖在前，数据在后。正是这个“数据在后”（data-last）的约定让柯里化的函数可以组合：最后那个变化的参数就是流经一条管道的那一个。

参与者有：

- **柯里化的函数**：一串单参数的函数。
- **特化的函数**：应用了参数的某个前缀的结果。
- **柯里化辅助函数**（可选）：一个诸如 `curry3` 之类的[高阶函数](../高阶函数/)，它把一个现有的多参数函数转换为柯里化的形式。
- **使用者**：一个用最后一个参数调用特化函数的高阶函数或管道。

### 柯里化与偏应用

这两者很容易混淆，因为它们经常一起使用。柯里化是对一个函数的形态的转换：它把一个有 `n` 个参数的函数变成 `n` 个嵌套的单参数函数，并且不固定任何值。[偏应用](../偏应用/)是固定一个函数的部分参数、以产生一个关于其余参数的函数的行为。用一个柯里化函数的第一个参数调用它就是一次偏应用，这就是为什么柯里化让偏应用变得毫不费力。不过，你也可以直接偏应用一个未柯里化的函数，使用 `bind` 或者一个 `partial` 辅助函数，而根本不需要柯里化它。

## 结构

```mermaid
flowchart LR
    F["fitsCalendar(calendar)(minutes)(start)"] --> C1["fitsCalendar(okafor)"]
    C1 -- "returns fn of minutes" --> C2["forOkafor(30)"]
    C2 -- "returns fn of start" --> C3["fits30(start)"]
    C3 -- "returns" --> R[boolean]
    C2 -. "passed to" .-> Filter["candidates.filter(fits30)"]
```

每一个方框都是一次调用，而每一次调用都会返回一个函数，直到最后一个参数到来。虚线展示了典型的用法：提前一步停下来，并把特化的函数交给 `filter`，它为每一个候选者提供最后一个参数。

## 示例

首先是领域以及一个柯里化的可用性检查。参数按照稳定性排序：日程表比时长存活得更久，而时长比任何一个开始时间存活得更久。

```typescript
interface Booking { start: Date; end: Date }

interface Calendar {
  practitionerId: string;
  workdayStartHour: number; // local hour, 0..23
  workdayEndHour: number;
  bufferMinutes: number;
  bookings: readonly Booking[];
}

const MINUTE = 60_000;
const addMinutes = (date: Date, minutes: number) => new Date(date.getTime() + minutes * MINUTE);

export const fitsCalendar =
  (calendar: Calendar) =>
  (durationMinutes: number) =>
  (start: Date): boolean => {
    const end = addMinutes(start, durationMinutes);
    const closing = new Date(start);
    closing.setHours(calendar.workdayEndHour, 0, 0, 0);
    const withinHours = start.getHours() >= calendar.workdayStartHour && end <= closing;
    const clashes = calendar.bookings.some(
      (b) =>
        start < addMinutes(b.end, calendar.bufferMinutes) &&
        end > addMinutes(b.start, -calendar.bufferMinutes),
    );
    return withinHours && !clashes;
  };

export const candidateStarts = (day: Date, stepMinutes: number): Date[] => {
  const first = new Date(day);
  first.setHours(0, 0, 0, 0);
  return Array.from({ length: (24 * 60) / stepMinutes }, (_, i) => addMinutes(first, i * stepMinutes));
};
```

使用它时，特化只是通过提前停下来就发生了。没有适配器 lambda，而名字说明了每一个函数的用途：

```typescript
const okafor: Calendar = {
  practitionerId: "pr-okafor",
  workdayStartHour: 9,
  workdayEndHour: 17,
  bufferMinutes: 10,
  bookings: [{ start: new Date("2026-12-14T10:00:00"), end: new Date("2026-12-14T11:00:00") }],
};

const forOkafor = fitsCalendar(okafor);
const okaforFits30 = forOkafor(30);
const okaforFits60 = forOkafor(60);

const day = new Date("2026-12-14T00:00:00");
const slots = candidateStarts(day, 15);

const free30 = slots.filter(okaforFits30);
const free60 = slots.filter(okaforFits60);
console.log(free30.map((d) => d.toTimeString().slice(0, 5)));
// ["09:00", "09:15", "11:15", "11:30", ..., "16:30"]
```

10:00 预约之后的第一个空闲时段是 11:15，因为 10 分钟的缓冲把最早的开始时间推到了 11:10，而候选时间是每 15 分钟一个。09:15 的时段在 09:45 结束，避开了 09:50 的缓冲边缘。

你常常已经有了普通的多参数函数，并且无法改变它们的签名。一个带类型的柯里化辅助函数可以转换它们。固定元数的辅助函数比一个完全泛型的可变参数 `curry` 更容易标注类型，也更容易阅读：

```typescript
export const curry2 =
  <A, B, R>(fn: (a: A, b: B) => R) =>
  (a: A) =>
  (b: B): R =>
    fn(a, b);

export const curry3 =
  <A, B, C, R>(fn: (a: A, b: B, c: C) => R) =>
  (a: A) =>
  (b: B) =>
  (c: C): R =>
    fn(a, b, c);

// An existing, uncurried helper from the billing module.
function formatMoney(locale: string, currency: string, cents: number): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
}

const money = curry3(formatMoney);
const usd = money("en-US")("USD");
const eur = money("de-DE")("EUR");

const invoiceTotals = [12_500, 9_990, 450];
console.log(invoiceTotals.map(usd)); // ["$125.00", "$99.90", "$4.50"]
console.log(eur(12_500));            // "125,00 €"
```

在这里 `invoiceTotals.map(usd)` 是安全的，因为 `usd` 恰好接受一个参数，所以 `map` 额外传递的索引和数组会被忽略。如果 `usd` 有一个可选的第二个参数，它们就会泄漏进去。

## 何时使用

- 接受配置或依赖再加上数据的函数，其中配置的固定远远早于数据的到来：格式化器、校验器、定价规则、权限检查。
- 为期望一个参数的 `map`、`filter`、`sort`、事件处理器或组合管道构建特化的函数。
- 以一致的函数式风格、按数据在后的参数顺序编写的库或模块，其中柯里化是内部的约定。
- 大量使用组合的代码，其中柯里化的、数据在后的函数让[函数组合](../函数组合/)和[无点风格](../无点风格/)无需适配器就能工作。

## 何时不使用

- 在一个典型的 TypeScript 代码库中，大多数函数都是一次性地用它们的所有参数来调用的。柯里化它们只会增加括号。
- 带有可选参数、默认值、重载或剩余参数的函数。柯里化需要一个固定的参数数量来知道何时停止，而这些特性会模糊这一点。
- 被期望普通签名的开发人员使用的公共 API。柯里化的导出会让调用方感到意外，并且在以通常的方式调用时产生令人困惑的错误（`fitsCalendar(cal, 30, start)` 会悄无声息地返回一个函数）。
- 当你需要固定中间或末尾的参数时。柯里化只固定一个前缀。使用一个辅助函数或箭头函数的[偏应用](../偏应用/)可以处理任意的位置。
- 当真正的需求是为整个模块一次性地固定一个依赖时。对于长期存在的协作者，通过一个构造函数或工厂进行的[依赖注入](../依赖注入/)更清晰。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 通过提前停下来进行特化，无需额外的辅助函数 | 一次性地用所有参数调用会悄无声息地返回一个函数，而不是一个错误 |
| 自然地契合 `map`、`filter` 和管道 | 强制要求一种参数顺序；错误的顺序会让柯里化毫无用处 |
| 鼓励可以很好地组合的数据在后的 API | 栈跟踪中充满了匿名的嵌套函数 |
| 使用简单的固定元数辅助函数时，类型保持精确 | 泛型的可变参数 `curry` 类型很复杂，并且会拖慢类型检查器 |
| 让配置在一个函数的形态中变得显式 | 对许多 TypeScript 开发人员来说不熟悉；审查者可能会觉得 `f(a)(b)(c)` 很奇怪 |

核心矛盾在于可组合性与常规性之间。在 Haskell 或 F# 中，每一个函数都是柯里化的，而语言就是围绕着它构建的，所以根本不存在矛盾。在 TypeScript 中，柯里化是一种方言。在函数经常被特化和组合的模块内部，它会带来回报；而在其他代码期望普通签名的边界处，它会损害清晰度。一条实用的规则：在函数式的模块内部，有意地、以数据在后的方式进行柯里化；让被导出的、被广泛使用的函数保持未柯里化，并让调用方在需要时偏应用它们。

## 实现要点

- **按稳定性排列参数。** 依赖和配置在前，数据在后。如果你发现自己想要固定最后一个参数，那么要么顺序是错误的，要么你需要的是偏应用。
- **优先使用固定元数的辅助函数。** `curry2` 和 `curry3` 易于标注类型和理解。建立在条件类型和元组推断之上的可变参数柯里化类型是可行的，但会产生很少有人能读懂的错误消息。
- **注意 `Function.length`。** 诸如 Lodash 和 Ramda 之类的库中的运行时柯里化辅助函数使用函数所声明的参数数量。默认参数和剩余参数不会被计入，所以柯里化这样的函数会过早地停止。
- **当心宽松的柯里化。** 诸如 Ramda 之类的库除了 `f(a)(b)(c)` 之外，还接受 `f(a, b)(c)` 和 `f(a)(b, c)`。这种灵活性很方便，但会让类型更难处理，并让错误蒙混过关。
- **避免使用 `this` 的柯里化方法。** 每一个嵌套的箭头函数都会以词法的方式捕获 `this`，这通常是你想要的；一个嵌套的 `function` 表达式则不会，而这通常不是你想要的。
- **为部分应用的结果命名。** `forOkafor` 和 `okaforFits30` 值得命名。在每一个调用点内联地写一个像 `fitsCalendar(okafor)(30)(start)` 这样的链条，就违背了初衷。
- **测试。** 用普通的输入测试完全应用的函数。柯里化本身不增加任何逻辑，所以除了一两个特化检查之外，几乎没有什么需要测试的。

## 已知应用

- Haskell、ML、OCaml 和 F# 默认柯里化每一个函数：一个“有两个参数”的函数是一个返回函数的函数。
- Ramda 自动柯里化它的所有函数，并把数据放在最后，专门为了支持组合。
- Lodash 提供了 `_.curry`，而它的 `lodash/fp` 构建提供了它的工具的自动柯里化、数据在后的版本。
- [lambda 演算](https://en.wikipedia.org/wiki/Lambda_calculus)，其中每一个函数都恰好接受一个参数，依赖柯里化来表达有好几个参数的函数。
- fp-ts 和 Effect 为大多数运算符使用数据在后的、柯里化的签名，使它们可以与各自的 `pipe` 函数一起工作。

## 相关模式

- [偏应用](../偏应用/)：固定部分参数以得到一个参数更少的函数；柯里化让它对前缀来说是自动的。
- [闭包](../闭包/)：让每一个柯里化的步骤记住更早的参数的机制。
- [高阶函数](../高阶函数/)：一个柯里化的函数是一个返回函数的函数。
- [函数组合](../函数组合/)：柯里化的、数据在后的函数可以直接放进管道中。
- [无点风格](../无点风格/)：在不命名数据参数的情况下定义函数，这依赖于柯里化。
- [依赖注入](../依赖注入/)：固定长期存在的依赖的面向对象方式，对于服务来说通常比柯里化的参数更清晰。

## 参考文献与延伸阅读

- Wikipedia，“Currying”。<https://en.wikipedia.org/wiki/Currying>
- Moses Schönfinkel，“Über die Bausteine der mathematischen Logik”，*Mathematische Annalen* 92，1924 年。<https://en.wikipedia.org/wiki/Moses_Sch%C3%B6nfinkel>
- Haskell B. Curry 和 Robert Feys，*Combinatory Logic*，第 1 卷，North-Holland，1958 年。
- Christopher Strachey，“Fundamental Concepts in Programming Languages”，讲义，1967 年；重新发表于 *Higher-Order and Symbolic Computation* 13，2000 年。
- HaskellWiki，“Currying”。<https://wiki.haskell.org/Currying>
- Scott Wlaschin，“Currying”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/posts/currying/>
- Brian Lonsdorf，*Professor Frisby's Mostly Adequate Guide to Functional Programming*，第 4 章“Currying”。<https://github.com/MostlyAdequate/mostly-adequate-guide>
- Kyle Simpson，*Functional-Light JavaScript*，2017 年，第 3 章“Managing Function Inputs”。<https://github.com/getify/Functional-Light-JS>
- Ramda 文档。<https://ramdajs.com/docs/>
