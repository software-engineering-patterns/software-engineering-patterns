---
title: 忙等待
slug: 忙等待
category: anti-patterns
kind: anti-pattern
summary: 代码通过在一个紧凑的循环中一遍又一遍地检查一个条件来等待它，白白消耗处理器时间，并让它正在等待的工作得不到资源。
aliases:
  - 忙等待
  - 忙循环
  - 自旋
  - 紧密轮询
  - Busy-looping
  - Spinning
  - Tight polling
tags:
  - concurrency
  - performance
  - asynchronous-programming
  - resource-usage
related:
  - 保护性暂挂
  - 轮询消费者
  - 事件驱动消费者
  - 观察者模式
  - 带抖动的指数退避
  - 监视器对象
  - 事件循环
  - 重试风暴
---
# 忙等待

## 概要

忙等待是在一个循环中不让出控制权地反复检查一个条件，直到它变为真为止：“文件出现了吗？锁空闲了吗？作业完成了吗？”等待中的代码没有做任何有用的事情，却一直在消耗一个处理器核心、一个数据库连接或者一份 API 配额。在诸如 JavaScript 之类的单线程运行时中，它可能更糟糕，会阻塞那个本来能让条件变为真的[事件循环](https://en.wikipedia.org/wiki/Event_loop)，于是等待永远不会结束。

## 别名

忙循环（busy-looping）、自旋（spinning）或自旋等待（spin-waiting）。Wikipedia 关于[忙等待](https://en.wikipedia.org/wiki/Busy_waiting)的文章涵盖了操作系统的视角。当检查跨越网络进行时（“尽可能快地轮询状态端点”），人们常常把它称为紧密轮询。[自旋锁](https://en.wikipedia.org/wiki/Spinlock)是一种有意为之的、有界的忙等待形式，在“何时使用”中讨论。

## 症状

- **一个循环体只进行检查和重复的循环。** `while (!ready) {}`、`while (Date.now() < until) {}`，或者 `for (;;) { if (await isDone()) break; }`，中间什么都没有。
- **“空闲”时一个核心被占满 100%。** 进程在本应处于等待的时期显示出满负荷的 CPU（中央处理器）使用率。
- **冻结的用户界面或无响应的服务器。** 在一个浏览器或 Node.js 进程中，一个同步的自旋会阻塞渲染、计时器和传入的请求。
- **对你自己的依赖发起的请求洪流。** 状态端点、队列表或对象存储每分钟从少数几个正在等待的客户端那里收到成千上万个相同的请求。
- **在负载之下需要更长时间的等待。** 正在等待的线程与它们所等待的工作线程争夺同样的核心，所以等待者越多，工作就越慢。
- **手工实现的休眠。** 一个被实现为不断读取时钟、直到经过了足够时间为止的循环的“暂停”。
- **被节流或限流的响应。** 来自一个你只是用来检查作业状态的提供商 API 的 HTTP 429（请求过多）错误。

## 成因

- **没有通知机制，或者不知道它的存在。** 如果生产者无法发出“完成了”的信号，轮询就是唯一的选择，而最简单的轮询没有任何延迟。
- **按字面意思翻译“等待直到 X”。** 一个检查 X 的循环是对这项需求最直接的转写。
- **误解了运行时。** 习惯了抢占式线程的开发者在 JavaScript 中写下一个自旋，并期望另一个线程去改变那个标志；但并没有另一个线程。
- **对延迟的恐惧。** 添加一个延迟让人感觉会让系统变得更慢，所以延迟被保留为零。
- **在开发者机器上能通过的测试。** 只有一个用户和一台空闲的笔记本电脑时，浪费的 CPU 是看不见的。
- **把底层代码复制到高层的场景之中。** 一个在内核中为了几百纳秒而有意义的自旋，被复制到了要等待好几秒的应用程序代码之中。

## 后果

- **浪费的容量和成本。** 每一个正在自旋的核心都是一个没有在做真正工作的核心。在云基础设施上，你要直接为它付费；在笔记本电脑和手机上，你要以电池续航和发热来付出代价。
- **饥饿和优先级反转。** 一个在由低优先级线程持有的锁上自旋的高优先级线程，可能会阻止持有者运行，于是锁永远不会被释放。这是经典的[优先级反转](https://en.wikipedia.org/wiki/Priority_inversion)危险。
- **单线程运行时中的死锁。** 在 JavaScript 中，一个同步的自旋永远无法观察到由一个回调所做的改变，因为回调只会在自旋返回之后才运行。
- **对共享服务自己造成的负载。** 紧密轮询把少数几个正在等待的客户端变成了对它们所轮询的数据库或 API 的一次拒绝服务攻击，而当那个服务变慢时，轮询就变成了一场[重试风暴](../重试风暴/)。
- **糟糕的可扩展性。** 等待者随着负载线性增长，并且无论是否有任何东西发生变化，都在消耗资源。
- **与时序的隐藏耦合。** 因为一个自旋碰巧持续了足够长的时间而“能工作”的代码，在更快或更慢的硬件上会出问题。

## 示例

一个报表服务要求一个数据仓库导出一份大型报表，然后等待导出文件出现在对象存储中，再通过电子邮件发送一个下载链接。

```typescript
interface ObjectStore {
  exists(key: string): Promise<boolean>;
  signedUrl(key: string, ttlSeconds: number): Promise<string>;
}
interface Warehouse { startExport(reportId: string, targetKey: string): Promise<void> }
interface Mailer { send(to: string, subject: string, body: string): Promise<void> }

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    // Busy wait: thousands of storage requests per minute until the file lands.
    const deadline = Date.now() + 15 * 60_000;
    while (!(await this.store.exists(key))) {
      if (Date.now() > deadline) throw new Error(`export ${reportId} timed out`);
    }

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// A "sleep" elsewhere in the same codebase, used between batch retries.
export function pause(ms: number): void {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    // Blocks the event loop: no requests, timers, or I/O run meanwhile.
  }
}
```

循环内部的 `await` 意味着事件循环并没有被完全阻塞，所以这个缺陷在评审中很容易被漏掉。但每一次迭代都会在前一个存储请求返回的那一刻发出一个新的请求。一次需要五分钟的导出会产生几万次 `exists` 调用，每一次都要计费，每一次都会计入存储提供商的请求限制。在月末高峰期运行五十次导出，存储客户端就开始收到节流错误，这会拖慢系统中使用同一个存储桶的所有其他部分。

`pause` 函数更糟：它是一个纯粹的 CPU 自旋。在它运行期间，Node.js 进程无法响应健康检查，所以编排器可能会认定这个进程已经死掉了，并在一批任务进行到一半时重启它。

## 重构后的方案

最好的修复办法是停止询问，开始被告知。当这不可能时，就礼貌地询问：带着一个延迟、一个不断增长的间隔、一个截止时间，以及一种取消的方式。

**优先使用通知。** 许多对象存储可以在一个对象被创建时发布一个事件，而许多作业系统会在一个作业完成时调用一个[Webhook](../webhook/)或发布一条消息。然后，等待的代码进行订阅而不是轮询，这就是[事件驱动消费者](../事件驱动消费者/)的形态。在一个进程内部，一个 `EventEmitter` 和 `events.once` 能给你同样的东西。

```typescript
import { EventEmitter, once } from "node:events";

// Fed by an object-created notification from storage (queue consumer not shown).
export const storageEvents = new EventEmitter();

export async function waitForObject(key: string, signal: AbortSignal): Promise<void> {
  for (;;) {
    const [createdKey] = (await once(storageEvents, "object-created", { signal })) as [string];
    if (createdKey === key) return;
  }
}
```

**当你必须轮询时，带着退避进行轮询。** 如果生产者不提供任何通知，就使用一个[轮询消费者](../轮询消费者/)循环，它在两次检查之间休眠，让间隔不断增长，添加抖动使许多等待者不会同步，并通过一个 `AbortSignal` 遵守一个截止时间。

```typescript
import { setTimeout as sleep } from "node:timers/promises";

interface PollOptions { initialDelayMs: number; maxDelayMs: number; signal: AbortSignal }

export async function pollUntil(check: () => Promise<boolean>, opts: PollOptions): Promise<void> {
  let delay = opts.initialDelayMs;
  while (!(await check())) {
    const jittered = delay / 2 + Math.random() * (delay / 2);
    await sleep(jittered, undefined, { signal: opts.signal }); // throws AbortError on timeout
    delay = Math.min(delay * 2, opts.maxDelayMs);
  }
}

export class ReportExporter {
  constructor(
    private readonly warehouse: Warehouse,
    private readonly store: ObjectStore,
    private readonly mailer: Mailer,
  ) {}

  async exportAndNotify(reportId: string, recipient: string): Promise<void> {
    const key = `exports/${reportId}.csv.gz`;
    await this.warehouse.startExport(reportId, key);

    await pollUntil(() => this.store.exists(key), {
      initialDelayMs: 2_000,
      maxDelayMs: 30_000,
      signal: AbortSignal.timeout(15 * 60_000),
    });

    const url = await this.store.signedUrl(key, 24 * 3600);
    await this.mailer.send(recipient, "Your report is ready", url);
  }
}

// Usage
// await new ReportExporter(warehouse, store, mailer).exportAndNotify("rpt-2026-11", "finance@example.com");
```

现在，一次五分钟的导出大约只需要二十次存储请求，而不是几万次，并且事件循环在整个过程中都保持空闲。不断增长的间隔遵循与用于重试的[带抖动的指数退避](../带抖动的指数退避/)同样的推理。

**用真正的计时器取代自旋休眠。** 来自 `node:timers/promises` 的 `await sleep(ms)` 会让出控制权给事件循环。在共享内存的工作线程中，`Atomics.wait` 会高效地阻塞一个工作线程，直到另一个线程调用 `Atomics.notify`，而不会消耗 CPU。

**在线程之间，使用条件，而不是标志。** 在多线程语言中，标准的工具是一个[管程](https://en.wikipedia.org/wiki/Monitor_(synchronization))之中的[条件变量](https://en.wikipedia.org/wiki/Condition_variable)：等待的线程休眠，直到另一个线程发出状态已经改变的信号。那就是[保护性暂挂](../保护性暂挂/)模式，而[监视器对象](../监视器对象/)把它封装了起来。阻塞队列、信号量、闭锁和 Future 是同一个想法的更高层次的版本。

## 何时使用

自旋在少数几个狭窄的地方是一种正当的技术，在那里预期的等待时间比进入休眠再被唤醒的成本更短：

- **内核和运行时中的自旋锁。** 在一台多处理器机器上，对于一个只被持有几十条指令的锁，自旋比阻塞更便宜，因为一次上下文切换的成本比等待更高。操作系统内核和无锁库会有意地使用这一点。
- **先短暂自旋、然后阻塞的自适应锁。** 许多运行时的互斥锁实现会在挂起线程之前，自旋一段短暂的、有界的时间，从而兼得两者之长。
- **硬件和嵌入式代码。** 在没有中断的情况下为一个设备寄存器等待几微秒，或者在一个没有其他任何东西需要运行的微控制器上，这是一种正常的技术。
- **拥有专用核心的超低延迟系统。** 有些交易和数据包处理系统把一个线程固定在一个核心上，并持续地轮询一个队列，用一整个核心换取尽可能低的反应时间。这是一个有意的容量决定，而不是一次意外。

在每一种情况下，自旋都是有界的、经过测量的，并且运行在没有其他任何东西需要那个核心的地方。

## 何时不使用

- **在 JavaScript 和其他单线程的事件循环运行时中。** 一个同步的自旋会阻塞唯一的线程，而一个异步的紧凑循环会淹没它所检查的任何东西。
- **当预期的等待时间是毫秒级或更长时。** 任何涉及 I/O（输入/输出）、网络或另一个进程的事情都应当阻塞或订阅，而不是自旋。
- **当检查会调用一个共享的或计量的服务时。** 不带延迟地轮询一个 API 或数据库，会让每个人都付出金钱和容量上的代价。
- **当生产者能够通知你时。** 使用通知。轮询是后备方案，而忙轮询永远不是正确的后备方案。
- **在电池供电的或共享的硬件上。** 手机、笔记本电脑和多租户服务器都要为浪费的周期付出代价。
- **当等待者比核心还多时。** 正在自旋的线程会与它们所等待的线程相互竞争。

## 相关模式

- [保护性暂挂](../保护性暂挂/)：在进程内等待一个条件的正确方式，通过休眠直到被通知。
- [监视器对象](../监视器对象/)：把一个锁和若干条件变量捆绑在一起，使等待变得安全而高效。
- [轮询消费者](../轮询消费者/)：被正确地完成的轮询，带有间隔和限制；忙等待就是去掉了间隔的轮询。
- [事件驱动消费者](../事件驱动消费者/)和[观察者模式](../观察者模式/)：用被告知取代询问。
- [带抖动的指数退避](../带抖动的指数退避/)：应用于重试的同样的增长间隔技术。
- [事件循环](../事件循环/)：一个同步的自旋会完全阻塞的运行时模型。
- [重试风暴](../重试风暴/)：系统层面上的一个近亲，在那里许多客户端重试得太快，从而放大了一次故障。

## 参考文献与延伸阅读

- Wikipedia，“Busy waiting”。<https://en.wikipedia.org/wiki/Busy_waiting>
- Wikipedia，“Spinlock”。<https://en.wikipedia.org/wiki/Spinlock>
- Maurice Herlihy 和 Nir Shavit，*The Art of Multiprocessor Programming*，Morgan Kaufmann，2008 年。关于自旋锁和争用的章节解释了自旋何时值得、何时不值得。
- Abraham Silberschatz、Peter Baer Galvin 和 Greg Gagne，*Operating System Concepts*，Wiley。关于进程同步的章节讨论了信号量和自旋锁中的忙等待。
- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年。涵盖了作为自旋之替代方案的受保护方法和 wait/notify。
- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。描述了监视器对象以及相关的同步模式。
- Node.js 文档，“Events: events.once”。<https://nodejs.org/api/events.html>
- MDN Web Docs，“Atomics.wait()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Atomics/wait>
