---
title: 保护性暂挂
slug: 保护性暂挂
category: concurrency
kind: pattern
summary: 一个需要某个前置条件成立的调用方会暂挂，直到另一方让它变为真，然后重新检查它并继续进行，而不是失败或空转。
aliases:
  - 保护性等待
  - 受保护方法
  - Guarded Wait
  - Guarded Method
tags:
  - concurrency
  - state-dependence
  - condition-variable
  - synchronization
related:
  - 阻行模式
  - 监视器对象
  - 生产者-消费者
  - future-与-promise
  - 超时
  - 轮询消费者
  - 状态监视
  - 异步请求-应答
---
# 保护性暂挂

## 概要

保护性暂挂让一个方法等待它的前置条件。方法检查一个守卫条件；如果守卫为假，调用方会被暂挂（不是空转，也不是失败），直到某个其他活动改变了状态并发送了一个通知。被唤醒的调用方再次检查守卫，并只在它成立时才继续进行。它是你用过的每一个阻塞队列、每一个条件变量以及每一个“等待直到就绪”调用背后的模式。

## 别名

保护性等待（Guarded Wait）、受保护方法（Guarded Method）。Doug Lea 的 *Concurrent Programming in Java* 在受保护方法和保护性等待的名下讨论了它。底层的机制是一个由[管程](https://en.wikipedia.org/wiki/Monitor_(synchronization))所提供的[条件变量](https://en.wikipedia.org/wiki/Condition_variable)。

## 意图

让一个在当前状态下无法继续进行的操作高效地等待，直到状态发生变化，同时保证它只在其前置条件在它行动的那一刻确实为真时才继续进行。

## 问题

一个结账页面提交一笔银行卡支付。支付提供商异步地确认大多数支付：你的服务器在扣款请求之后一两秒钟收到一个“已授权”或“已拒绝”的 webhook。产品团队希望结账请求短暂地等待最终状态，使大多数客户在下一个界面上看到“支付已确认”，而不是“我们正在处理您的支付”。

第一个实现进行轮询：每 200 毫秒，从一个映射中读取状态，如果它是最终状态就返回。它是有效的，但每一个正在等待的结账都在消耗定时器回调和数据库读取，响应比它需要的慢了最多 200 毫秒，而在繁忙的一天里，数千个循环在没有变化的数据上空转。那是一种带着睡眠的[忙等待](https://en.wikipedia.org/wiki/Busy_waiting)。

第二个实现为每一笔支付保存一个单独的回调，并从 webhook 中调用它。现在，两个等待同一笔支付的浏览器标签页会覆盖彼此的回调，一个在请求开始等待之前到达的 webhook 会丢失，而且没有人处理 webhook 永远不会到来的情况。

你想要的是一种清晰的方式，来表达“暂挂我，直到这笔支付的状态是最终状态，或者直到 10 秒钟过去”，并且 webhook 处理器能够表达“有东西变了，等待者应当再看一看”。

## 背景与制约因素

- **前置条件依赖于其他人。** 另一个线程、请求或事件最终会改变状态；正在等待的调用方无法自己让它变为真。
- **立即失败没有帮助。** 状态预计很快就会变化，而调用方需要这个结果。（如果不需要，参见[阻行模式](../阻行模式/)。）
- **空转会浪费资源**，并增加与轮询间隔相等的延迟。
- **唤醒不是保证。** 一个通知意味着“状态变了”，而不是“你的条件现在为真了”。另一个等待者可能已经先消费了这个变化，而且有些平台会产生[虚假唤醒](https://en.wikipedia.org/wiki/Spurious_wakeup)。
- **永远等待是一个缺陷。** 每一次等待都需要一个界限：一个超时、一个取消信号，或者两者都要。
- **检查和行动必须是原子的。** 如果在“守卫为真”与“我据此行动”之间经过了一段时间，守卫可能会再次变为假。

## 解决方案

把依赖于状态的方法包装在一个守卫循环中，这个循环与一个由其他方法发出信号的条件绑定在一起：

1. 获取对状态的独占访问（在多线程代码中是一把锁；在 JavaScript 中是一段同步的代码）。
2. **当**守卫为假时，在条件上暂挂。暂挂会释放锁，使其他人可以改变状态。
3. 被唤醒时，重新评估守卫。如果它仍然为假，就回到循环开头。
4. 在守卫为真并且仍然持有独占访问的情况下，执行动作。
5. 任何以一种可能让某个守卫变为真的方式改变状态的方法，都要通知条件的等待者。

参与者有：

- **受保护对象**：持有共享状态，以及在其上等待的方法。
- **守卫**：一个关于状态的谓词（“支付状态已是最终状态”、“队列非空”）。
- **条件**：等待集合，被暂挂的调用方在其中停留，直到收到通知。
- **改变状态的方法**：更新状态，并通知等待者。

最重要的那一个细节是第 2 步中的“当”（*while*）这个词。改为使用“如果”（*if*）（检查一次，等待一次，然后行动）是经典的保护性暂挂缺陷，因为一个被唤醒的调用方可能会发现守卫再次变为了假。

## 结构

```mermaid
sequenceDiagram
    participant C as Checkout request
    participant B as Payment status board
    participant W as Webhook handler
    C->>B: waitForFinal(pay_123, 10 s)
    B->>B: guard: status final? no
    Note over C,B: caller suspended, no polling
    W->>B: update(pay_123, pending_3ds)
    B-->>C: notify
    C->>B: re-check guard: still not final
    Note over C,B: suspended again
    W->>B: update(pay_123, authorized)
    B-->>C: notify
    C->>B: re-check guard: final
    B-->>C: return authorized
```

结账请求在暂挂时除了内存之外不消耗任何东西。第一个 webhook 改变了状态，但没有改变为一个最终值，所以被唤醒的调用方重新检查并再次暂挂。第二个 webhook 让守卫变为真，于是调用方继续进行。如果两个 webhook 都没有在 10 秒钟之内到达，等待就会以一个超时结束。

## 示例

一个小的条件类提供了守卫循环。它的 `when` 方法在与最后一次守卫检查同一个轮次中同步地运行动作，这正是在一个单线程的事件循环上让检查与动作成为原子的原因。

```typescript
export class GuardTimeoutError extends Error {
  constructor(timeoutMs: number) {
    super(`guard not satisfied within ${timeoutMs} ms`);
    this.name = "GuardTimeoutError";
  }
}

export interface WaitOptions {
  timeoutMs: number;
  signal?: AbortSignal;
}

export class AsyncCondition {
  private readonly waiters = new Set<() => void>();

  /** Suspend until guard() is true, then run action() in the same synchronous step. */
  async when<T>(guard: () => boolean, action: () => T, options: WaitOptions): Promise<T> {
    const deadline = Date.now() + options.timeoutMs;
    while (!guard()) {
      options.signal?.throwIfAborted();
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new GuardTimeoutError(options.timeoutMs);
      await this.nextNotification(remaining, options.signal);
    }
    return action();
  }

  notifyAll(): void {
    const waking = [...this.waiters];
    this.waiters.clear();
    for (const wake of waking) wake();
  }

  private nextNotification(timeoutMs: number, signal?: AbortSignal): Promise<void> {
    return new Promise<void>((resolve) => {
      const wake = (): void => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", wake);
        this.waiters.delete(wake);
        resolve();
      };
      const timer = setTimeout(wake, timeoutMs);
      signal?.addEventListener("abort", wake, { once: true });
      this.waiters.add(wake);
    });
  }
}
```

支付状态板为所有支付使用一个条件。Webhook 更新状态并发出通知；结账请求带着一个界限以及一个来自传入请求的中止信号进行等待，所以一个关闭了标签页的客户会停止这次等待。

```typescript
type PaymentStatus = "created" | "pending_3ds" | "authorized" | "declined" | "failed";
const FINAL: ReadonlySet<PaymentStatus> = new Set(["authorized", "declined", "failed"]);

export class PaymentStatusBoard {
  private readonly statuses = new Map<string, PaymentStatus>();
  private readonly changed = new AsyncCondition();

  update(paymentId: string, status: PaymentStatus): void {
    const previous = this.statuses.get(paymentId);
    if (previous && FINAL.has(previous)) return; // final states never regress
    this.statuses.set(paymentId, status);
    this.changed.notifyAll();
  }

  async waitForFinal(paymentId: string, options: WaitOptions): Promise<PaymentStatus> {
    return this.changed.when(
      () => FINAL.has(this.statuses.get(paymentId) ?? "created"),
      () => this.statuses.get(paymentId)!,
      options,
    );
  }
}

const board = new PaymentStatusBoard();

// Webhook handler: change state, notify.
export function onPaymentWebhook(event: { paymentId: string; status: PaymentStatus }): void {
  board.update(event.paymentId, event.status);
}

// Checkout handler: wait up to 10 s, then fall back to a "processing" page.
export async function confirmCheckout(paymentId: string, request: { signal: AbortSignal }) {
  try {
    const status = await board.waitForFinal(paymentId, { timeoutMs: 10_000, signal: request.signal });
    return status === "authorized"
      ? { page: "order-confirmed" }
      : { page: "payment-problem", status };
  } catch (error) {
    if (error instanceof GuardTimeoutError) return { page: "payment-processing" };
    throw error;
  }
}
```

一个在结账请求开始等待之前到达的 webhook 不会丢失：守卫会先读取存储的状态，并立即返回。两个等待同一笔支付的标签页都会被唤醒。而且没有任何请求会等待超过它的截止时间。

## 何时使用

- 一个操作需要一个另一个活动很快就会建立的前置条件：数据到达、一个资源被释放出来、一个状态机到达一个目标状态。
- 调用方确实需要带着结果继续进行，而不是放弃。
- 你正在构建一个同步器：一个阻塞队列、一个门闩、一个有界资源、一道“等待直到就绪”的闸门。
- 状态变化发生在同一个进程中，所以直接通知是可能的。
- 你可以用一个超时或取消来为每一次等待设定界限。

## 何时不使用

- 调用方不需要等待，因为进行中的工作覆盖了它的需要。使用[阻行模式](../阻行模式/)。
- 条件是“这一个异步结果已经就绪”。一个[Future 与 Promise](../future-与-promise/)是一个更易于使用的一次性特化。
- 状态存在于另一个进程或服务中，无法通知你。如果存储支持监视，使用[状态监视](../状态监视/)，或者使用带退避的显式轮询；跨越 HTTP 时，参见[异步请求-应答](../异步请求-应答/)。
- 等待会持有一个稀缺的资源，例如一个数据库事务、一把其他方需要的锁，或者一个小池中的一个线程。在那里暂挂会招致死锁或池饥饿。
- 等待可能会很长（几分钟或更久）。持久化工作，并从一个事件中恢复它，而不是让一个请求一直保持打开。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 等待时不花费 CPU，这与轮询不同 | 每一次等待都需要一个超时和取消路径，否则它可能会永远挂起 |
| 当状态变化时调用方立即恢复 | 错过的或被遗忘的通知会导致无声的挂起 |
| 把等待封装在对象之内，所以调用方看到的是一个简单的阻塞调用 | `notifyAll` 会唤醒每一个等待者，而其中的大多数会重新检查然后再次睡眠 |
| 当守卫被重新检查时，在并发的等待者之下是正确的 | 很容易用 `if` 而不是 `while` 错误地编写 |
| 队列、门闩和信号量的构建块 | 正在等待的调用方持有内存，并且在多线程代码中持有线程 |

核心矛盾在于高效地等待与安全地等待之间。只有当通知是可靠的时，暂挂才是高效的；而只有当每一个等待者都重新检查它的守卫、遵守一个截止时间、并与最后一次检查原子地行动时，它才是安全的。示例中使用的宽泛通知（唤醒所有人，让每一个都重新检查）在许多等待者关注着不相关的状态时是浪费的，但它很难出错。有针对性的通知（每个键一个条件，或者使用 `notify` 而不是 `notifyAll`）更廉价，但会引入唤醒错误的等待者或者一个也不唤醒的风险。从宽泛开始，进行度量，并只在唤醒的代价显现出来时才收窄。

## 实现要点

- **总是循环。** 在一个 `while` 循环中检查守卫，绝不要用一个 `if`。Java 的 `Object.wait` 和 POSIX 条件变量明确地允许虚假唤醒。
- **与最后一次检查原子地行动。** 在多线程代码中，在仍然持有锁的时候行动。在一个事件循环上，不要在最后一次守卫检查与动作之间进行 `await`；这就是为什么示例的 `when` 以回调的形式接受动作。兑现一个 promise 然后在调用方的延续中行动，会留下一个空隙，在其中另一个被唤醒的等待者可能会根据同样的状态行动。
- **在每一次相关的变化之后发出通知。** 任何可能让某个守卫变为真的方法都必须发出通知。一个被遗忘的通知是挂起最常见的原因。
- **除非你能证明其他做法可行，否则优先使用 `notifyAll`。** 只有当所有的等待者都在等待同一个条件、并且它们中的任何一个都能取得进展时，单个的 `notify` 才是安全的。
- **为不同的守卫使用不同的条件。** Java 的 `Lock.newCondition()` 和 Python 的 `threading.Condition` 让你可以把“未满”和“非空”的等待者分开，这就是有界队列如何避免为消费者的事件而唤醒生产者的方式。
- **为等待者的数量设定上限**，如果许多调用方可以在同一个对象上等待；每一个等待者都要耗费内存，并且在多线程的运行时中要耗费一个线程。
- **用一个伪时钟测试**超时，并用刻意安排的交错通知测试重新检查的逻辑。

## 已知应用

- Java 的 `Object.wait` 和 `notifyAll`、`Condition.await`，以及每一个 `BlockingQueue` 实现。
- Python 的 `threading.Condition.wait_for(predicate, timeout)`，它把守卫循环内置到了库中。
- POSIX 的 `pthread_cond_wait`，它的文档要求调用方在醒来之后重新检查谓词。
- .NET 的 `Monitor.Wait` 和 `Monitor.PulseAll`。
- Go 的 `sync.Cond`，它的文档展示了在一个循环之内的等待。

## 相关模式

- [阻行模式](../阻行模式/)：同样的守卫，相反的反应：立即返回而不是等待。
- [监视器对象](../监视器对象/)：提供受保护方法所使用的锁和条件变量。
- [生产者-消费者](../生产者-消费者/)：一个有界缓冲区就是两个保护性暂挂，生产者的“未满”和消费者的“非空”。
- [Future 与 Promise](../future-与-promise/)：针对“结果可用”的一次性保护性暂挂。
- [超时](../超时/)：每一次暂挂都需要一个。
- [轮询消费者](../轮询消费者/)：轮询的替代方案，在源无法通知你时适用。
- [状态监视](../状态监视/)：分布式的类比，其中一个存储把键的变化通知给客户端。
- [异步请求-应答](../异步请求-应答/)：当等待对于一个请求来说太长时该怎么做。

## 参考文献与延伸阅读

- Doug Lea，*Concurrent Programming in Java: Design Principles and Patterns*，第 2 版，Addison-Wesley，1999 年，第 3 章“State Dependence”。
- Mark Grand，*Patterns in Java, Volume 1: A Catalog of Reusable Design Patterns Illustrated with UML*，Wiley，1998 年。在它的并发模式中收录了保护性暂挂。
- C. A. R. Hoare，“Monitors: An Operating System Structuring Concept”，*Communications of the ACM* 17(10)，1974 年。<https://doi.org/10.1145/355620.361161>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 14 章“Building Custom Synchronizers”。<https://jcip.net/>
- Python 文档，“threading: Thread-based parallelism”，关于 Condition 对象的部分。<https://docs.python.org/3/library/threading.html>
- Go 标准库文档，`sync` 包（`Cond`）。<https://pkg.go.dev/sync>
- Wikipedia，“Guarded suspension”。<https://en.wikipedia.org/wiki/Guarded_suspension>
