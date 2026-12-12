---
title: 顺序耦合
slug: 顺序耦合
category: anti-patterns
kind: anti-pattern
summary: 一个类只有在调用方按照某一种特定的顺序调用它的方法时才能工作，而它的接口中没有任何东西告诉调用方这个顺序是什么。
aliases:
  - 顺序耦合
  - 时间耦合
  - Temporal Coupling
tags:
  - api-design
  - coupling
  - object-oriented-design
  - encapsulation
related:
  - 类型状态
  - 生成器模式
  - 模板方法模式
  - 资源获取即初始化
  - 有限状态机
  - 临时字段
  - 契约式设计
  - 流式接口
---
# 顺序耦合

## 概要

顺序耦合是这样一种对象：它的方法必须以一个固定的顺序被调用（`init()` 在 `load()` 之前，`open()` 在 `write()` 之前，`close()` 在 `submit()` 之前），而它的接口却允许你在任何时候调用其中任何一个方法。这个顺序存在于文档中，存在于最初作者的脑子里，或者存在于一个在运行时触发的异常中。每一个调用方都必须重新发现这个协议，而编译器帮不上忙，因为就类型系统而言，每一种顺序都是合法的。

## 别名

时间耦合（Temporal Coupling），这是 Andrew Hunt 和 David Thomas 在 *The Pragmatic Programmer* 中所使用的名称，也是 Mark Seemann 所使用的名称，他把它称为 API（应用程序编程接口）设计中的一种设计异味。要小心：在分布式系统中，“时间耦合”更常指的是两个服务必须在同一时刻都可用，一个请求才能成功。那是一个不同的问题，有着不同的治疗方法（异步的[消息传递](../消息传递/)、队列）。本页关注的是一个对象或模块内部的调用顺序。

## 症状

- **名为 `init`、`setup`、`begin`、`start`、`open`、`prepare` 或 `configure` 的方法。** Wikipedia 的定义指出这些前缀是经典的迹象。一个公有的 `initialize()` 方法几乎总是意味着构造函数没有完成它的工作。
- **关于状态的运行时错误。** “连接未打开”、“未初始化”、“请先调用 prepare()”、“构建器已被使用”。对象知道这个顺序；只是它无法用类型来表达。
- **由一个方法设置、由另一个方法读取的可空字段。** 一个在 `connect()` 运行之前一直是 `undefined`、由 `if (!this.socket) throw` 守护着的字段，是[临时字段](../临时字段/)异味，也是顺序耦合的运作机制。
- **悄无声息的错误行为而不是错误。** 更糟糕的变体不会抛出异常：在 `open()` 之前调用 `flush()` 什么都不做，于是数据丢失了。Wikipedia 的比喻是一辆汽车，当你在没有发动引擎的情况下踩油门时，它不会撞车；它只是不动而已。
- **被复制粘贴的调用序列。** 每一个调用方都有同样的五行代码，以同样的顺序排列，因为那是唯一能工作的顺序。这些代码行就是协议，每一个调用方都写下了一遍。
- **一步一步地设置对象的测试**，当有人重新排列设置的顺序时，它们就会失败。

## 成因

- **两阶段构造。** 那些要求先有一个无参构造函数、然后是 setter 或一个 `init` 方法的框架和旧模式，把真正的构造工作推到了一个单独的调用之中。
- **异步的设置。** TypeScript 中的构造函数不能是 `async` 的，所以一个需要网络连接的类会长出一个调用方必须记得调用的 `await client.connect()`。
- **直接包装一个有状态的协议。** 文件句柄、数据库事务、支付终端和打印队列都有真实的生命周期。把每一个协议步骤都暴露为一个公有方法，是在照搬线路协议，而不是在设计一个 API。
- **渐进的增长。** 一个类从一个方法开始。第二个方法需要一些准备工作，于是“暂时”添加了一个 `prepare()`。然后又添加了一个 `finish()` 来进行清理。
- **为灵活性而优化。** 作者暴露了每一个步骤，使高级调用方能够交错地使用它们，而每一个普通的调用方都要为此付出代价。

## 后果

- **缺陷从编译时转移到了运行时。** 这个顺序是一个没有任何类型来检查的前置条件（用[契约式设计](../契约式设计/)的术语来说）。误用会在生产环境中浮现出来，有时是以数据丢失而不是异常的形式。
- **调用方与对象内部的状态机耦合在一起。** 修改协议（例如添加一个必需的 `authenticate()` 步骤）会悄无声息地破坏每一个不知道这一点的调用方。
- **资源泄漏。** 如果 `close()` 必须跟在 `open()` 之后，那么任何在两者之间抛出异常的调用方都会泄漏一个连接、一个文件句柄或一把锁，除非每一个调用方都写了同样的 `try`/`finally`。
- **可发现性受损。** 自动补全在任何时候都会提供所有的方法，所以一位新的开发者无法从代码本身学到这个顺序。
- **并发的风险。** 共享同一个对象的两个调用方可能会交错地执行各个步骤，于是一个调用方的 `begin()` 遇上了另一个调用方的 `commit()`。

## 示例

一个仓库服务通过一个承运商 API 生成运单标签。承运商要求先打开一个批次，添加货物，关闭批次（这会锁定价格），然后提交。客户端类照搬了这些步骤。

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp {
  post<T>(path: string, body: unknown): Promise<T>;
}

export class LabelBatchClient {
  private accountId?: string;
  private batchId?: string;
  private closed = false;

  constructor(private readonly http: CarrierHttp) {}

  configure(accountId: string): void {
    this.accountId = accountId;
  }

  async open(): Promise<void> {
    if (!this.accountId) throw new Error("configure() must be called before open()");
    const res = await this.http.post<{ batchId: string }>("/batches", { accountId: this.accountId });
    this.batchId = res.batchId;
  }

  async add(shipment: Shipment): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    if (this.closed) throw new Error("Batch already closed");
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<void> {
    if (!this.batchId) throw new Error("Batch not open");
    await this.http.post(`/batches/${this.batchId}/close`, {});
    this.closed = true;
  }

  async submit(): Promise<string[]> {
    // Forgot to check "closed"; the carrier rejects it with an opaque 409.
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// Every caller must know the dance.
async function printNightlyLabels(http: CarrierHttp, shipments: Shipment[]): Promise<string[]> {
  const client = new LabelBatchClient(http);
  client.configure("ACME-WEST");
  await client.open();
  for (const s of shipments) await client.add(s); // if this throws, the batch stays open on the carrier side
  await client.close();
  return client.submit();
}
```

这个类有五个公有方法，而调用它们的正确方式恰好只有一种。在 `close()` 之前调用 `submit()` 会从承运商那里返回一个令人困惑的 HTTP 409。`for` 循环中的一个异常会在承运商一侧留下一个打开的批次，而它会占用每日的限额。在 `submit()` 之后重复使用同一个客户端的第二个调用方，会从 `add()` 那里得到“批次已关闭”。方法签名中没有任何东西暗示了这一切。

## 重构后的方案

有三种相辅相成的治疗方法。挑选能够把排序负担从调用方身上移除的最轻量的那一种。

**1. 在构造时完成必需的设置。** 必需的值放在构造函数的参数中，而异步的设置放在一个静态工厂方法中，使一个已经存在的对象就是可以使用的。这把 `configure()` 和 `open()` 从协议中移除了。

**2. 用类型来编码剩余的状态。** 每一个步骤都返回一个新的对象，它只暴露在下一个状态中有效的操作。这就是[类型状态](../类型状态/)技术，与分阶段的[生成器模式](../生成器模式/)相关。一个打开的批次有 `add()` 和 `close()`；一个关闭的批次只有 `submit()`。错误的顺序再也无法通过编译。

**3. 替调用方掌管这个序列。** 当大多数调用方想要的都是同样的完整序列时，提供一个运行它的函数，并保证进行清理。这就是[模板方法模式](../模板方法模式/)和[资源获取即初始化](../资源获取即初始化/)背后的“环绕执行”思想：调用方提供可变的部分，而 API 提供顺序。

```typescript
interface Shipment { orderId: string; weightGrams: number; postalCode: string }
interface CarrierHttp { post<T>(path: string, body: unknown): Promise<T> }

export class OpenBatch {
  private constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  static async open(http: CarrierHttp, accountId: string): Promise<OpenBatch> {
    const res = await http.post<{ batchId: string }>("/batches", { accountId });
    return new OpenBatch(http, res.batchId);
  }

  async add(shipment: Shipment): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/shipments`, shipment);
  }

  async close(): Promise<ClosedBatch> {
    await this.http.post(`/batches/${this.batchId}/close`, {});
    return new ClosedBatch(this.http, this.batchId);
  }

  async abandon(): Promise<void> {
    await this.http.post(`/batches/${this.batchId}/cancel`, {});
  }
}

export class ClosedBatch {
  constructor(private readonly http: CarrierHttp, readonly batchId: string) {}

  async submit(): Promise<string[]> {
    const res = await this.http.post<{ labelUrls: string[] }>(`/batches/${this.batchId}/submit`, {});
    return res.labelUrls;
  }
}

// The common case: one call, ordering and cleanup handled inside.
export async function createLabels(
  http: CarrierHttp,
  accountId: string,
  shipments: readonly Shipment[],
): Promise<string[]> {
  const batch = await OpenBatch.open(http, accountId);
  try {
    for (const s of shipments) await batch.add(s);
  } catch (err) {
    await batch.abandon();
    throw err;
  }
  const closed = await batch.close();
  return closed.submit();
}

// Usage
declare const http: CarrierHttp;
const urls = await createLabels(http, "ACME-WEST", [
  { orderId: "ord-881", weightGrams: 1_200, postalCode: "94107" },
  { orderId: "ord-882", weightGrams: 450, postalCode: "10001" },
]);
console.log(`Printed ${urls.length} labels`);

// Advanced callers still get control, but the types enforce the order:
// (await OpenBatch.open(http, "ACME-WEST")).submit();  // compile error: no 'submit' on OpenBatch
```

状态机仍然存在，因为承运商的协议有一个状态机，但它现在在类型中是可见的：`OpenBatch` 和 `ClosedBatch` 是状态，而方法是状态转换。没有可空字段，也没有“未打开”的检查，因为一个没有打开的 `OpenBatch` 是无法被构造出来的。大多数调用方根本看不到这些状态；它们调用的是 `createLabels`。

在 TypeScript 5.2 或更高版本中，如果有 `esnext.disposable` 库可用，你还可以在 `OpenBatch` 上实现 `Symbol.asyncDispose`，让调用方编写 `await using batch = await OpenBatch.open(...)`，使清理在离开作用域时自动运行。这是 RAII（资源获取即初始化）在语言层面上的形式。

## 何时使用

有些排序要求是可以接受的，甚至是在预料之中的：

- **众所周知的生命周期协议。** 文件上的 `open`/`read`/`close` 以及数据库事务上的 `begin`/`commit`/`rollback` 是如此为人熟知，以至于一个暴露它们的单薄包装是没有问题的，尤其是当同时还存在一个更高层次的辅助方法时。
- **位于一个更安全的外观之后的低层构建块。** 如果库的公共入口点掌管着这个序列，一个驱动程序就可以暴露原始的步骤。
- **框架的生命周期钩子。** 带有 `mount` 和 `unmount` 回调的 UI（用户界面）组件是顺序耦合的，但按顺序调用它们的是框架，而不是应用程序。[好莱坞原则](../好莱坞原则/)让这变得安全。
- **性能攸关的代码**，在那里为每一次状态转换分配一个新对象的开销经过测量确实太高，而且 API 是内部的，调用方很少。

## 何时不使用

- **当对象是一个公共的或被广泛使用的 API 时。** 每一个调用方都要为协议付出代价，而每一次协议的修改都会破坏其中的一些调用方。
- **当一个遗漏的步骤会悄无声息地失败时。** 数据丢失或空操作比异常更糟糕；重新设计，使错误的顺序无法发生。
- **当这些步骤持有资源时。** 连接、锁和文件句柄需要有保证的清理，这意味着需要一个掌管着这个序列的 API。
- **当这个顺序的存在只是因为构造被拆分了时。** 如果 `init()` 只是完成了构造函数开始的工作，就把它们合并起来。
- **当所有调用方都在重复同样的序列时。** 把它写成一个函数，只写一次，然后让调用方使用它。

## 相关模式

- [类型状态](../类型状态/)：类型层面的治疗方法；每一个状态都是一个不同的类型，只带有它的有效操作。
- [生成器模式](../生成器模式/)：一个分阶段的或分步骤的构建器把一个必需的构造顺序变成了类型，而一个单独的 `build()` 取代了分散的 setter。
- [模板方法模式](../模板方法模式/)：针对顺序耦合的经典重构手法；基础算法掌管顺序，而子类填充各个步骤。
- [资源获取即初始化](../资源获取即初始化/)：把设置和清理与对象的生命周期绑定在一起，使调用方不会忘记其中任何一个。
- [有限状态机](../有限状态机/)：当状态很多或者状态转换由数据驱动时，让隐藏的协议变得显式。
- [临时字段](../临时字段/)：只在某些调用之间才有效的字段的代码异味，通常是顺序耦合背后的运作机制。
- [契约式设计](../契约式设计/)：把这个顺序命名为一个前置条件；对于记录它很有用，尽管只有类型才能在运行时之前强制执行它。
- [流式接口](../流式接口/)：链式调用既可以隐藏顺序（好的），也可以造成冗长的必需调用链（坏的）；与类型状态结合起来，就能得到好的那一种。

## 参考文献与延伸阅读

- Wikipedia，“Sequential coupling”。<https://en.wikipedia.org/wiki/Sequential_coupling>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer: From Journeyman to Master*，Addison-Wesley，1999 年。关于时间耦合以及为并发而设计的章节。
- Mark Seemann，“Design Smell: Temporal Coupling”，ploeh 博客，2011 年 5 月 24 日。他关于防错（poka-yoke）API 设计的系列文章的一部分。<https://blog.ploeh.dk/2011/05/24/DesignSmellTemporalCoupling/>
- Robert E. Strom 和 Shaula Yemini，“Typestate: A Programming Language Concept for Enhancing Software Reliability”，载于 *IEEE Transactions on Software Engineering*，1986 年。类型状态的起源。
- Wikipedia，“Typestate analysis”。<https://en.wikipedia.org/wiki/Typestate_analysis>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。模板方法和构建器。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。针对有许多参数的对象的构建器，以及两阶段构造的问题。
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。把前置条件和类不变式作为调用方必须遵守的契约。
- TypeScript 文档，“TypeScript 5.2 release notes”，关于 `using` 声明和显式资源管理。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
