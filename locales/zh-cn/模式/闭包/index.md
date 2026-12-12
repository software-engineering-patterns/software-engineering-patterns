---
title: 闭包
slug: 闭包
category: functional
kind: pattern
summary: 一个与它被创建时所在作用域中的变量捆绑在一起的函数，使它在那个作用域已经返回之后仍然可以继续使用它们。
aliases:
  - 词法闭包
  - 函数闭包
  - Lexical closure
  - Function closure
tags:
  - functional-programming
  - lexical-scope
  - encapsulation
  - state
related:
  - 高阶函数
  - 偏应用
  - 柯里化
  - 模块模式
  - 私有类数据模式
  - 记忆化
  - 共享可变状态
  - 延迟初始化
---
# 闭包

## 概要

一个闭包是一个函数，连同它在被创建的那一刻从周围作用域中捕获的变量。这个函数可以在外层函数返回很久之后读取这些变量，并且如果语言允许的话，还可以更新它们。闭包是函数记住配置的方式，是 JavaScript 模块在类拥有私有字段之前保持数据私有的方式，也是柯里化、偏应用以及你所编写的几乎每一个回调背后的机制。

## 别名

词法闭包（lexical closure）、函数闭包（function closure）。这个术语是由 Peter Landin 在 1964 年引入的，指的是一个函数与求值它所需的环境配对在一起。

## 意图

让一个函数携带它自己的上下文（配置、依赖或私有的可变状态），而无需在每一次调用时传递这个上下文，也无需把它暴露给任何其他人。

## 问题

一个票务网站在客户结账时，会把座位在购物车中保留几分钟。第一个版本把这些保留存储在模块级别的变量中：

```typescript
const holds = new Map<string, { seat: string; expiresAt: number }>();
let holdMinutes = 10;

export function holdSeat(cartId: string, seat: string) { /* reads and writes holds and holdMinutes */ }
export function releaseSeat(cartId: string) { /* ... */ }
```

这在出问题之前都是有效的。测试套件共享一个 `holds` 映射，所以测试会相互干扰，并且必须以一个固定的顺序运行。第二个场馆有一个 5 分钟的策略，需要它自己的保留，但只有一个映射和一个 `holdMinutes`，于是有人给每一个函数都添加了一个 `venueId` 参数，以及一个由映射组成的映射。一个调试脚本“临时地”设置了 `holdMinutes = 0`，然后就被发布了。模块中的任何东西都可以访问这个映射并直接修改它，所以诸如“一个座位最多只有一个保留”之类的不变量，其强度只取决于文件中最粗心的那一行。

状态之所以最终成为全局的，是因为没有人给它一个更小的归宿。类是这样的一个归宿。闭包是另一个，而在 JavaScript 中，闭包出现得更早。

## 背景与制约因素

- **有些函数需要私有的上下文。** 配置、依赖、缓存和计数器属于一个特定的函数或一个特定的实例，而不是属于整个模块。
- **全局变量被所有人共享。** 模块级别的可变状态会造成隐藏的耦合，破坏测试的隔离，并且无法拥有两个实例（参见[全局数据](../全局数据/)）。
- **在每一次调用时传递上下文很嘈杂。** 把一个配置对象穿过每一次调用是诚实的，但很重复。
- **封装需要强制执行。** 一个诸如下划线前缀之类的命名约定，并不能阻止任何人触及数据。
- **被捕获的状态与函数存活得一样久。** 只要闭包是可达的，它所持有的任何东西都无法被垃圾回收。
- **被捕获的可变状态仍然是共享状态。** 在同一个变量之上的两个闭包会看到彼此的写入，这很强大，也很容易出错。

## 解决方案

在一个函数（一个工厂）之内创建上下文，并返回一个或多个使用它的内部函数。因为 JavaScript 和 TypeScript 使用[词法作用域](https://en.wikipedia.org/wiki/Scope_(computer_science))，每一个内部函数都可以引用外围函数的变量，而只要任何一个引用了这些变量的内部函数是可达的，运行时就会让这些变量保持存活。每一次对工厂的调用都会创建一组新的变量，所以每一组被返回的函数都有它自己的私有状态。

参与者有：

- **工厂（外围函数）**：声明被捕获的变量，并返回内部函数。
- **被捕获的环境**：内部函数所引用的、工厂作用域中的变量，严格来说是它们的[自由变量](https://en.wikipedia.org/wiki/Free_variables_and_bound_variables)。
- **内部函数（闭包）**：暴露给调用方的操作；唯一可以访问被捕获环境的代码。
- **调用方**：使用被返回的函数，并且无法直接访问环境。

闭包和对象是同一个思想的两种视角：数据与可以触及它的操作捆绑在一起。一个带有私有字段的类，和一个返回闭包的工厂，可以表达同样的设计。闭包无需任何关键字就能提供真正的私有性，并且可以自然地与作为值的函数一起工作；类则提供了一个有名字的类型、`instanceof`、继承以及更好的调试器显示。TypeScript 的 `#private` 字段和[私有类数据模式](../私有类数据模式/)是类这一侧的等价物。

闭包也是其他好几个条目的基础。[偏应用](../偏应用/)和[柯里化](../柯里化/)之所以有效，是因为被返回的函数通过闭包捕获了已经提供的参数。返回函数的[高阶函数](../高阶函数/)，例如 `withRetry` 或 `debounce`，使用闭包来记住它们的配置。[记忆化](../记忆化/)通常把它的缓存保存在一个闭包中。

## 结构

```mermaid
flowchart TB
    F["createSeatHolds(options)"] -- "creates" --> Env[("Captured environment: holds Map, options, clock")]
    F -- "returns" --> API["{ hold, release, isHeld }"]
    API --> H["hold(cart, seat)"]
    API --> R["release(cart)"]
    API --> I["isHeld(seat)"]
    H -. "reads and writes" .-> Env
    R -. "reads and writes" .-> Env
    I -. "reads" .-> Env
    Caller -- "calls" --> API
```

工厂为每一个实例运行一次，并创建环境。三个被返回的函数共享那个环境，而其他任何东西都无法访问它：调用方持有的是函数，而不是映射。对工厂的第二次调用会创建第二个独立的环境。

## 示例

座位保留存储变成了一个工厂。配置和时钟被捕获一次；`holds` 映射是只有被返回的函数才能触及的私有状态。

```typescript
interface SeatHoldOptions {
  holdMinutes: number;
  maxSeatsPerCart: number;
  now?: () => number; // injectable clock for tests
}

interface SeatHolds {
  hold(cartId: string, seatId: string): { ok: true; expiresAt: Date } | { ok: false; reason: string };
  release(cartId: string): number;
  isHeld(seatId: string): boolean;
}

export function createSeatHolds({ holdMinutes, maxSeatsPerCart, now = Date.now }: SeatHoldOptions): SeatHolds {
  const holds = new Map<string, { cartId: string; expiresAt: number }>(); // seatId -> hold

  function isActive(seatId: string): boolean {
    const existing = holds.get(seatId);
    if (existing && existing.expiresAt <= now()) holds.delete(seatId); // lazy expiry
    return holds.has(seatId);
  }

  function seatsHeldBy(cartId: string): number {
    let count = 0;
    for (const [seatId, h] of holds) if (h.cartId === cartId && isActive(seatId)) count++;
    return count;
  }

  return {
    hold(cartId, seatId) {
      if (isActive(seatId) && holds.get(seatId)!.cartId !== cartId) {
        return { ok: false, reason: `seat ${seatId} is held by another cart` };
      }
      if (!holds.has(seatId) && seatsHeldBy(cartId) >= maxSeatsPerCart) {
        return { ok: false, reason: `limit of ${maxSeatsPerCart} seats per cart reached` };
      }
      const expiresAt = now() + holdMinutes * 60_000;
      holds.set(seatId, { cartId, expiresAt });
      return { ok: true, expiresAt: new Date(expiresAt) };
    },
    release(cartId) {
      let released = 0;
      for (const [seatId, h] of holds) {
        if (h.cartId === cartId) {
          holds.delete(seatId);
          released++;
        }
      }
      return released;
    },
    isHeld: isActive,
  };
}
```

每一个场馆都得到它自己的、带有它自己策略的实例，而测试会用一个伪造的时钟创建一个新的实例，而不是共享一个模块级别的映射：

```typescript
const arena = createSeatHolds({ holdMinutes: 10, maxSeatsPerCart: 8 });
const jazzClub = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 4 });

arena.hold("cart-1", "A-12");
jazzClub.hold("cart-9", "A-12"); // different venue, independent state

// Test with a controllable clock captured by the closure.
let fakeNow = Date.parse("2026-12-11T19:00:00Z");
const holds = createSeatHolds({ holdMinutes: 5, maxSeatsPerCart: 2, now: () => fakeNow });

console.log(holds.hold("cart-a", "B-1"));       // { ok: true, expiresAt: 2026-12-11T19:05:00.000Z }
console.log(holds.hold("cart-b", "B-1"));       // { ok: false, reason: "seat B-1 is held by another cart" }
fakeNow += 5 * 60_000;
console.log(holds.hold("cart-b", "B-1").ok);    // true: the first hold expired
```

注意测试中的时钟：`() => fakeNow` 本身就是一个在一个 `let` 变量之上的闭包，所以推进 `fakeNow` 会改变存储所看到的东西，无需定时器，也无需睡眠。

两个更小的闭包几乎出现在每一个代码库中。`once` 保证一个初始化器只运行一次，这是[延迟初始化](../延迟初始化/)的一种紧凑形式，而一个防抖的处理器会记住它挂起的定时器：

```typescript
export function once<T>(init: () => T): () => T {
  let cell: { value: T } | undefined; // undefined until the first call
  return () => (cell ??= { value: init() }).value;
}

export function debounce<Args extends unknown[]>(fn: (...args: Args) => void, waitMs: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  return (...args: Args): void => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), waitMs);
  };
}

const getPricingClient = once(() => new PricingClient(process.env.PRICING_URL ?? "http://localhost:8080"));
const saveSeatFilter = debounce((query: string) => void fetch(`/api/filters?q=${encodeURIComponent(query)}`), 300);

declare class PricingClient { constructor(baseUrl: string) }
```

## 何时使用

- 一个函数需要一次性固定、并在每一次调用时使用的配置或依赖：处理器、校验器、格式化器和 API 客户端的工厂。
- 你需要具有真正封装的私有状态，其作用域是一个实例而不是模块：缓存、计数器、限流器、连接句柄、挂起的定时器。
- 从[高阶函数](../高阶函数/)中返回函数：诸如 `withRetry`、`debounce`、`throttle` 和 `once` 之类的包装器。
- 需要来自注册它们的代码中的值的回调和事件处理器。
- 在共享的私有数据之上构建一个由相关操作组成的小模块，就像经典的 JavaScript [模块模式](../模块模式/)那样，当一个类不会增加任何东西时。

## 何时不使用

- 被捕获的状态很大，而闭包存活得很久（一个全局事件监听器、一个缓存条目）。意外地捕获一个大对象会把它保留在内存中；只捕获你需要的字段。
- 好几段代码必须围绕被捕获的可变变量进行协调。那是位于一个更不可见的地方的[共享可变状态](../共享可变状态/)，而且它比一个对象的字段更难检查。
- 你需要一个有名字的类型、`instanceof` 检查、继承、序列化或可读的调试器输出。一个带有 `#private` 字段的类能更好地满足这些需求。
- 在一条热路径上创建许多实例。每一次工厂调用都会分配新的函数对象；类的方法只在原型上存在一次，并且是共享的。
- 所谓的“上下文”实际上是一个在每次调用时都会变化的参数。捕获它会让函数对它的输入撒谎；显式地传递它，并让这个函数保持为一个[纯函数](../纯函数/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 真正的私有性：被捕获的变量从外部无法访问 | 被捕获的状态在签名中是不可见的，并且在调试器中很难检查 |
| 每一次工厂调用都会创建独立的状态；没有全局变量 | 意外的捕获会在长期存在的处理器中造成内存泄漏 |
| 配置被一次性固定，所以调用点保持简短 | 每一个实例都分配它自己的函数对象 |
| 天然地适合回调、包装器以及作为值的函数 | 可变的捕获可能会变得陈旧或发生竞争，尤其是在 UI 框架中 |
| 使柯里化、偏应用和记忆化成为可能 | 没有有名字的类型或 `instanceof`；必须由结构化类型来承载契约 |

核心矛盾在于封装与可见性之间。一个闭包完全隐藏了它的环境，这保护了不变量并消除了全局变量。同样的隐藏也让环境在出问题时很难被看到：你无法从外部记录 `holds`，而一个调试器只会把它显示为一个作用域条目。让闭包保持小巧，尽可能少地捕获，优先捕获不可变的东西（配置、依赖）而不是可变的东西，并在隐藏的状态增长到你需要查看它时切换到一个类。

## 实现要点

- **闭包捕获的是变量，而不是值。** 一个闭包在运行时看到的是一个被捕获变量的当前值，而不是它在创建时的值。正是这一点让伪造的时钟得以工作，也让陈旧值的缺陷成为可能。
- **经典的循环缺陷。** 使用 `var` 时，在一个循环中创建的所有回调都共享一个变量，并看到它的最终值。`let` 和 `const` 在每一次迭代时创建一个新的绑定，所以现代的代码默认就避免了这个缺陷。
- **UI 框架中的陈旧闭包。** 一个 React 的副作用或回调会捕获创建它的那一次渲染的 props 和状态。如果它比那一次渲染存活得更久（一个间隔定时器、一个订阅），它就会一直读取旧的值。依赖数组、函数式的状态更新以及 ref 正是为了管理这一点而存在的。
- **注意你捕获了什么。** 一个定义在一个同时持有一个 50 MB 缓冲区的函数之内的处理器，可能会让那个缓冲区保持存活。引擎通常只保留闭包所引用的变量，但在同一个作用域中创建的闭包可能会共享一个环境，所以只要其中任何一个闭包存活下来，被它们中的任何一个所引用的大变量就可能被保留下来。
- **移除监听器。** 事件监听器和定时器是注册在长期存在的对象上的闭包。在拆除时取消订阅，以避免泄漏。
- **返回一个带类型的接口。** 声明工厂的返回类型（上面的 `SeatHolds`），使调用方依赖于一个契约，而不是依赖于工厂碰巧返回的任何东西。
- **通过被返回的函数进行测试。** 把时钟、随机源和 I/O 作为工厂的参数注入，使测试可以控制被捕获的环境。

## 已知应用

- Scheme，由 Gerald Sussman 和 Guy Steele 在 1975 年设计，是第一个把词法作用域和闭包作为核心特性的、广为人知的 Lisp。
- JavaScript 的模块模式和立即调用函数表达式，在 ES 模块和私有类字段出现之前，使用闭包来创建私有状态。
- React 钩子：每一个传给 `useEffect` 或 `useCallback` 的函数，都是在某一次特定渲染的 props 和状态之上的一个闭包。
- Lodash 的 `debounce`、`throttle`、`once` 和 `memoize` 把它们的定时器和缓存保存在闭包中。
- Java 的 lambda 和匿名内部类、C# 的 lambda、Python 的嵌套函数以及 Rust 的闭包，都会从它们的外围作用域中捕获变量，并带有关于可变性的、特定于语言的规则。

## 相关模式

- [高阶函数](../高阶函数/)：返回函数的函数依赖闭包来记住它们的参数。
- [偏应用](../偏应用/)：一个被偏应用的函数是一个在被固定的参数之上的闭包。
- [柯里化](../柯里化/)：一个柯里化函数的每一步都通过闭包捕获了在它之前提供的参数。
- [模块模式](../模块模式/)：经典的 JavaScript 模块模式就是一个返回一个公共接口的闭包。
- [私有类数据模式](../私有类数据模式/)：获得同样封装的、基于类的方式。
- [记忆化](../记忆化/)：通常把它的缓存存储在被记忆化函数周围的一个闭包中。
- [延迟初始化](../延迟初始化/)：`once` 就是用一个闭包实现的延迟初始化。
- [共享可变状态](../共享可变状态/)：当许多参与方写入时，在可变变量之上的闭包所变成的东西。

## 参考文献与延伸阅读

- Wikipedia，“Closure (computer programming)”。<https://en.wikipedia.org/wiki/Closure_(computer_programming)>
- Peter J. Landin，“The Mechanical Evaluation of Expressions”，*The Computer Journal* 6(4)，1964 年。引入了“闭包”这个术语。<https://doi.org/10.1093/comjnl/6.4.308>
- Gerald Jay Sussman 和 Guy L. Steele Jr.，“Scheme: An Interpreter for Extended Lambda Calculus”，MIT AI Memo 349，1975 年。
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 3.1 节“Assignment and Local State”用带有局部状态的过程构建了银行账户。<https://en.wikipedia.org/wiki/Structure_and_Interpretation_of_Computer_Programs>
- MDN Web Docs，“Closures”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Closures>
- Kyle Simpson，*You Don't Know JS: Scope & Closures*，O'Reilly Media，2014 年。<https://github.com/getify/You-Dont-Know-JS>
- Douglas Crockford，*JavaScript: The Good Parts*，O'Reilly Media，2008 年。第 4 章介绍了闭包和模块模式。
- Wikipedia，“Funarg problem”，关于为什么返回函数需要让它们的环境保持存活。<https://en.wikipedia.org/wiki/Funarg_problem>
- Wikipedia，“Immediately invoked function expression”。<https://en.wikipedia.org/wiki/Immediately_invoked_function_expression>
