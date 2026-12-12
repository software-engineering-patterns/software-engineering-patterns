---
title: 封装变量
slug: 封装变量
category: refactorings
kind: refactoring
summary: 让对被广泛使用的数据的每一次读取和写入都经过一对函数，使访问可以在一个地方被控制、观察和修改。
aliases:
  - 封装变量
  - 封装字段
  - 自封装字段
  - Encapsulate Field
  - Self-Encapsulate Field
tags:
  - refactoring
  - encapsulation
  - mutable-state
  - data
related:
  - 封装记录
  - 封装集合
  - 全局数据
  - 可变数据
  - 变量改名
  - 移除设值函数
  - 信息隐藏
  - 单例模式
---
# 封装变量

## 概要

封装变量取出那些代码直接读取和写入的数据，例如一个模块级别的变量、一个共享的配置对象或者一个公共字段，并在它的前面放上一个 getter 函数和一个 setter 函数。然后每一次访问都经过这两个函数。在第一天，行为上没有任何变化，但你已经把一个分散的、不可见的依赖变成了一个单一的咽喉要道，在那里你可以验证、记录、复制或者重组数据。在 Martin Fowler 的 *Refactoring* 第 1 版中，最接近的条目是 Encapsulate Field（封装字段）和 Self Encapsulate Field（自封装字段）。

## 动机

函数很容易重构。如果你想重命名或移动一个函数，你可以把旧函数作为一个转发器留在原处，让调用方慢慢迁移。数据则更难。一个变量没有可以用来转发的函数体：在你移动或重命名它的同一时刻，每一段读取或写入它的代码都必须改变。对于一个短函数中的局部变量，这是微不足道的。对于作用域很宽的数据，这就是五分钟的修改与一个星期的协调之间的差别。

这就是为什么 Fowler 把作用域很宽的可变数据视为重构的主要障碍之一，并把[全局数据](../全局数据/)和[可变数据](../可变数据/)列入代码异味之中。他首先求助的解药是把数据[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))在函数之后，把一个困难的问题（重组数据）转化为一个容易的问题（重组函数）。

一旦所有的访问都流经一个 getter 和一个 setter，好几件事情就变得可能了：

- **你可以看到谁修改了数据。** 在 setter 中放一个断点或一行日志，系统中的每一次写入就都会显现出来。如果是直接访问，要找到覆盖了一个值的代码，就意味着要搜索整个代码库。
- **你可以验证写入。** 一个 setter 可以在写入的那一刻拒绝一个负数的时段长度或者一个系统不支持的时区，而不是在以后、在远离成因的地方才发现。
- **你可以控制修改。** getter 可以返回一个副本或一个只读视图，使调用方无法背着你修改共享的状态。
- **你可以改变表示方式。** 一旦没有人直接接触这个变量，你就可以重命名它，把它移进一个类之中，把它拆分成两个字段，或者从一个数据库中加载它，而只有那两个访问函数需要改变。

这就是[信息隐藏](../信息隐藏/)，David Parnas 在 1972 年提出的思想：把每一个可能会改变的决定放在一个接口之后，使系统的其余部分不依赖于它。封装变量把它应用于所有决定中最卑微的那一个：“这个值住在哪里？”

对于有结构的数据，封装也是第一步。一旦一条记录处于访问函数之后，[封装记录](../封装记录/)就可以把它变成一个类，而[封装集合](../封装集合/)可以阻止调用方修改一个共享的列表。

## 做法

1. **创建用于读取和更新这个变量的封装函数。** 在 TypeScript 中，对于模块级别的数据，一个导出一个 `get` 函数和一个 `set` 函数的模块是常见的形态。对于一个类字段，使用一个带有方法、或者带有 `get` 和 `set` 访问器的私有字段。
2. **运行静态检查。** 新函数能够编译，并且暂时什么也不做。
3. **用对相应函数的调用取代对这个变量的每一处直接引用。** 每一次替换之后，或者每一个文件之后，都进行测试。读取变成 getter 调用；赋值变成 setter 调用。
4. **限制这个变量的可见性。** 不再导出它，或者把字段标记为 `private`（或者使用一个 `#` 私有字段）。任何你遗漏的引用现在都会编译失败，而这正是这一步的意义所在。如果一门语言或一条动态访问路径不允许你限制它，就把这个变量重命名为一个明显属于内部的名称，然后检查有什么东西坏掉了。
5. **测试。**
6. **如果这个值是一条记录或一个集合，就决定如何保护它的内容。** 封装变量阻止了重新赋值，但一个拿到了这个对象的调用方仍然可以修改它的字段。要么返回一个副本，要么返回一个只读视图，要么更进一步，使用[封装记录](../封装记录/)或[封装集合](../封装集合/)。

## 示例

一个诊所预约系统把它的排期策略保存在一个共享的、可变的对象之中。一个管理端点会在运行时修改它，而好几个模块会读取它。

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

// admin-routes.ts
schedulingPolicy.slotMinutes = body.slotMinutes;
schedulingPolicy.timeZone = body.timeZone;

// availability.ts
const step = schedulingPolicy.slotMinutes + schedulingPolicy.bufferMinutes;

// reminder-job.ts: a "temporary" tweak during a holiday week, never reverted
schedulingPolicy.bufferMinutes = 0;
```

TypeScript 的模块系统已经阻止了其他文件对一个被导入的绑定进行重新赋值，所以没有人能从外部写 `schedulingPolicy = ...`。但任何人都可以修改它的字段。一份缺陷报告说，预约被一个接一个地预订，中间没有任何缓冲时间，而要找到罪魁祸首，就意味着要在每一个文件中搜索 `bufferMinutes =`。没有任何验证，所以管理表单中的一个笔误就可能把 `slotMinutes` 设为零，让所有人的可用时段都失效。

**第 1 步：创建访问函数。** 暂时保留现有的导出，使代码在你迁移的过程中仍然能够编译。

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  slotMinutes: number;
  bufferMinutes: number;
  timeZone: string;
}

export const schedulingPolicy: SchedulingPolicy = {
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
};

export function getSchedulingPolicy(): SchedulingPolicy {
  return schedulingPolicy;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  Object.assign(schedulingPolicy, next);
}
```

**第 2 步：一次一个文件地取代直接引用。**

```typescript
// admin-routes.ts
setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: body.slotMinutes, timeZone: body.timeZone });

// availability.ts
const policy = getSchedulingPolicy();
const step = policy.slotMinutes + policy.bufferMinutes;
```

`reminder-job.ts` 中的节假日调整是一次本来就不应该发生的写入。把它转换成一次 setter 调用，会让它在评审中变得可见，从而可以被删除。

**第 3 步：限制可见性并保护内容。** 不再导出这个变量。现在任何遗漏的引用都是一个编译错误。然后让 getter 返回一个被冻结的副本，并给 setter 加上验证和一个审计钩子。

```typescript
// scheduling-policy.ts
export interface SchedulingPolicy {
  readonly slotMinutes: number;
  readonly bufferMinutes: number;
  readonly timeZone: string;
}

type PolicyListener = (previous: SchedulingPolicy, next: SchedulingPolicy) => void;

let current: SchedulingPolicy = Object.freeze({
  slotMinutes: 30,
  bufferMinutes: 10,
  timeZone: "America/Chicago",
});

const listeners: PolicyListener[] = [];

export function getSchedulingPolicy(): SchedulingPolicy {
  return current;
}

export function setSchedulingPolicy(next: SchedulingPolicy): void {
  if (!Number.isInteger(next.slotMinutes) || next.slotMinutes < 5 || next.slotMinutes > 240) {
    throw new RangeError(`slotMinutes must be an integer from 5 to 240, got ${next.slotMinutes}`);
  }
  if (!Number.isInteger(next.bufferMinutes) || next.bufferMinutes < 0) {
    throw new RangeError(`bufferMinutes must be a non-negative integer, got ${next.bufferMinutes}`);
  }
  if (!Intl.supportedValuesOf("timeZone").includes(next.timeZone)) {
    throw new RangeError(`Unsupported time zone: ${next.timeZone}`);
  }
  const previous = current;
  current = Object.freeze({ ...next });
  for (const listener of listeners) listener(previous, current);
}

export function onSchedulingPolicyChange(listener: PolicyListener): void {
  listeners.push(listener);
}
```

因为被存储的对象是冻结的，而每一次更新都会用一个新的冻结对象取代它，所以 getter 可以直接返回它：调用方无法修改它，而 `readonly` 修饰符会让编译器拒绝任何这样的尝试。一个持有旧策略的调用方会保留一份一致的快照，而不会在一次计算的半途中看到字段发生变化。

现在的使用方式是这样的：

```typescript
import {
  getSchedulingPolicy,
  onSchedulingPolicyChange,
  setSchedulingPolicy,
} from "./scheduling-policy.js";

onSchedulingPolicyChange((previous, next) => {
  console.info("scheduling policy changed", { previous, next });
});

setSchedulingPolicy({ ...getSchedulingPolicy(), bufferMinutes: 15 });

try {
  setSchedulingPolicy({ ...getSchedulingPolicy(), slotMinutes: 0 });
} catch (error) {
  console.error((error as Error).message); // slotMinutes must be an integer from 5 to 240, got 0
}
```

下一次有人问“谁修改了缓冲时间？”时，监听器会给出答案。而如果策略以后被移到一个数据库之中，或者变成按诊所区分的，那么只有这个模块需要改变；系统的其余部分已经在调用 `getSchedulingPolicy()` 了。

**一个类字段的变体。** 对于一个类上的公共字段，TypeScript 的 `get` 和 `set` 访问器让你可以在不改变任何调用点语法的情况下进行封装：`clinic.capacity = 12` 仍然能够编译，但现在运行的是你的 setter。这很方便，但它隐藏了一次赋值会做事情这一事实。当 setter 会进行验证、或者有调用方应当知道的副作用时，优先使用明确的方法。

## 何时使用

- **当数据会被不止一个模块读取或写入时。** 作用域越宽，一个访问点的回报就越大。模块级别的变量、共享的配置对象和公共字段是常见的候选。
- **当你需要找出谁修改了一个值时。** 一个 setter 是一个可以记录日志、进行追踪或者设置断点的单一位置。
- **当你想要验证写入时。** 在无效的值被设置的那一刻、在靠近成因的地方拒绝它们。
- **当你计划移动、重命名或重组数据时。** 先封装，然后在函数之后改变表示方式。对于作用域很宽的改名，参见[变量改名](../变量改名/)。
- **作为通向封装记录或封装集合的第一步。** 在控制内容之前，先取得对引用的控制。
- **当为了测试而解开全局状态时。** 一个 setter 给了测试一种受控的方式来安装一个已知的值，并在之后恢复旧的值。

## 何时不使用

- **对于短函数中的局部变量。** 如果每一次使用都在同一屏之内，访问函数只会增加繁文缛节，而不会提供保护。
- **对于不可变的值。** 一个 `const` 数字或者一个被深度冻结的对象无法被调用方修改，所以大部分的动机都不存在了。Fowler 指出，不可变的数据对封装的需求要小得多，不过如果你预期会移动或重命名它，封装仍然会有帮助。
- **当一个 getter 和一个 setter 只是用一个不同的名称暴露这个字段时。** 不做任何检查或复制、只是转发每一次读取和写入的访问函数，在迁移期间总比什么都没有好，但它们本身只是一层薄薄的伪装。目标是把行为移到数据旁边，而不是生成样板代码。当一个字段根本不应该是可写的时，参见[移除设值函数](../移除设值函数/)。
- **当真正的修复是停止共享数据时。** 有时封装一个全局变量只会造出一个[单例模式](../单例模式/)。如果每一个调用方都可以把这个值作为一个参数来接收，那么显式地传递它常常更加清晰，也更容易测试。
- **当访问位于一条热点路径上、而 getter 会复制大量数据时。** 在每一次读取时都返回一个大数组的防御性副本，代价可能很高；改为冻结并共享，或者使用一个只读视图。

## 相关模式

- [封装记录](../封装记录/)：用一个控制其字段的类，取代一个保存在被封装的变量中的记录。
- [封装集合](../封装集合/)：通过改为暴露添加和移除操作，阻止调用方修改一个共享的集合。
- [全局数据](../全局数据/)：这项重构首先要处理的代码异味。
- [可变数据](../可变数据/)：以难以追踪的方式发生变化的数据这一更宽泛的异味。
- [变量改名](../变量改名/)：一旦一个被广泛使用的变量被封装起来，重命名它就安全得多了。
- [移除设值函数](../移除设值函数/)：当一个值在构造之后就应当固定下来时，移除 setter。
- [信息隐藏](../信息隐藏/)：把数据放在一个接口之后这一做法背后的设计原则。
- [单例模式](../单例模式/)：被封装的全局变量常常会变成的一种模式，无论是好是坏。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了封装变量，而第 3 章讨论了全局数据和可变数据这两种异味。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Encapsulate Variable”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/encapsulateVariable.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。“Encapsulate Field”和“Self Encapsulate Field”条目。
- David L. Parnas，“On the Criteria To Be Used in Decomposing Systems into Modules”，载于 *Communications of the ACM*，15(12)，1972 年。信息隐藏的最初表述。<https://doi.org/10.1145/361598.361623>
- William Wulf 和 Mary Shaw，“Global Variable Considered Harmful”，载于 *ACM SIGPLAN Notices*，1973 年。一个反对不受限制的共享变量的早期论证。
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了状态、访问函数，以及什么时候 setter 是合适的。
- MDN Web Docs，“Object.freeze()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/freeze>
- TypeScript 文档，“Classes”，涵盖了 `readonly`、`private`、`#` 私有字段以及 `get` 和 `set` 访问器。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Global variable”。<https://en.wikipedia.org/wiki/Global_variable>
