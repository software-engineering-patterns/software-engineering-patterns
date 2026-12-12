---
title: 线程局部存储
slug: 线程局部存储
category: concurrency
kind: pattern
summary: 给每一个线程（或每一条异步调用链）一个逻辑上全局的变量的自己的副本，通过一个共享的访问点访问，使它不需要加锁，并且永远不会在并发的请求之间泄漏。
aliases:
  - 线程特定存储
  - 异步局部存储
  - 上下文传播
  - Thread-Specific Storage
  - Async Local Storage
  - Context Propagation
tags:
  - concurrency
  - posa2
  - context
  - observability
related:
  - 单例模式
  - 监视器对象
  - 线程池
  - 写时复制
  - 双重检查锁定
  - 结构化并发
---
# 线程局部存储

## 概要

线程局部存储让许多线程使用一个逻辑上全局的名字，例如 `currentRequest` 或 `errno`，而每一个线程实际上读写的是它自己的私有副本。因为没有任何副本是共享的，所以不需要锁。在诸如 Node.js 之类的异步运行时中，同样的思想适用于一条异步调用链而不是一个线程，并且有着诸如异步局部存储或上下文传播之类的名字。

## 别名

线程特定存储（Thread-Specific Storage），这是 POSA2 中使用的名字。异步局部存储（Node.js 的 Async Local Storage）、`AsyncLocal<T>`（.NET）、上下文变量（Python 的 `contextvars`）以及上下文传播（OpenTelemetry）是它的异步变体。

## 意图

允许多个线程使用一个逻辑上全局的访问点来获取一个对每个线程而言是局部的对象，而不必在每一次访问时承担加锁的开销，也不必把这个对象传过每一个函数签名。

## 问题

一个多租户的预约服务为数百家诊所处理预订请求。每一行日志都必须带有请求的关联 ID 和租户 ID，以便支持人员可以追踪一个投诉。每一次数据库查询都必须发往租户的模式。每一次对短信提供商的外发调用都必须在一个头中转发关联 ID。

第一个版本把一个 `ctx` 参数穿过了每一个函数。它是有效的，但现在 `ctx` 出现在了四百个签名中，包括那些只是把它传下去、以便三层之下的某个东西可以记录日志的纯辅助函数。给上下文添加一个字段不会触及任何东西，但给一个没有接受 `ctx` 的辅助函数添加日志，就意味着要修改调用栈上方的每一个调用方。

有人提议使用一个模块级别的 `let currentTenant`。这在一个测试中有效，而在生产中失败：服务并发地处理许多请求，而当请求 A 在等待数据库时，请求 B 覆盖了 `currentTenant`。当 A 恢复时，它把 B 的预订写进了 B 的诊所。一个在并发的工作之间共享的全局变量，是一个有着出色的人体工程学的[竞态条件](https://en.wikipedia.org/wiki/Race_condition)。

你想要的是某个读起来像一个全局变量、但对于每一个并发工作单元都是私有的东西。

## 背景与制约因素

- **有些数据是环境性的。** 关联 ID、当前用户、区域设置、一个事务句柄以及追踪跨度在各处都相关，并且不属于任何单个函数。
- **显式的参数是诚实的，但很嘈杂。** 它们让依赖关系可见，也把业务代码埋在了管道代码之下。
- **共享的全局变量很方便，但不安全**，一旦有多于一个请求在进行中。
- **在一个共享的全局变量周围加锁无济于事。** 问题不在于写入被撕裂；而在于每一个请求需要一个不同的值。
- **隐藏的状态会损害可测试性。** 一个函数隐式读取的任何东西，都必须在每一个调用它的测试中进行设置。

## 解决方案

提供一个每一个线程都使用的访问点，并让它在幕后解析为一个每线程的对象。

按照 POSA2 的描述，参与者有：

- **线程特定对象代理**：应用程序代码所使用的那一个全局名字，例如 `requestContext.get()`。它查找调用线程的对象。
- **键**：这个特定的线程局部变量的一个标识符，只创建一次。
- **键工厂**：创建键，并且在某些实现中会注册清理函数。
- **线程特定对象集合**：由每一个线程拥有的一张表，它把键映射到那个线程的对象。因为只有拥有它的线程会触及它的表，所以查找不需要锁。
- **线程特定对象**：值本身，每个线程每个键一个。

大多数语言都内置了这一点。C 和 C++ 有 `thread_local` 和 `pthread_key_create`，Java 有 `ThreadLocal<T>`，Rust 有 `thread_local!`，而 .NET 有 `[ThreadStatic]` 和 `ThreadLocal<T>`。

在异步代码中，一个请求并不拥有一个线程：它在线程之间跳转，或者与其他每一个请求共享一个单独的线程。线程局部的值会从一个请求泄漏到另一个请求。因此，异步运行时转而把存储附加到逻辑调用链上。当一个请求开始时，你在一个上下文之内运行它的处理器；从那个处理器创建的每一个回调、promise 延续和定时器都会继承这个上下文，而其他的请求永远看不到它。

## 结构

```mermaid
flowchart LR
    subgraph ReqA["Request A call chain"]
        A1["handler"] --> A2["bookingService"] --> A3["logger"]
    end
    subgraph ReqB["Request B call chain"]
        B1["handler"] --> B2["bookingService"] --> B3["logger"]
    end
    P["requestContext.get()"]
    A3 --> P
    B3 --> P
    P --> SA["Store for A: tenant clinic-17, corr 9f2c"]
    P --> SB["Store for B: tenant clinic-42, corr 77ab"]
```

两条调用链使用同一个函数 `requestContext.get()` 和同样的代码路径。运行时把每一次查找路由到属于发起调用的那条链的存储，所以请求 A 中的日志记录器看到的是诊所 17，而请求 B 中的日志记录器看到的是诊所 42，即使这两个请求在一个线程上交错进行。

## 示例

Node.js 在 `node:async_hooks` 中提供了 `AsyncLocalStorage`。这个示例把它包装在一个小的、带类型的请求上下文中，然后把它用于日志记录、租户路由以及外发头的传播。

```typescript
import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";

export interface RequestContext {
  readonly correlationId: string;
  readonly tenantId: string;
  readonly userId: string | undefined;
  readonly startedAt: number;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const requestContext = {
  run<T>(context: RequestContext, fn: () => Promise<T>): Promise<T> {
    return storage.run(context, fn);
  },

  get(): RequestContext {
    const ctx = storage.getStore();
    if (!ctx) throw new Error("no request context: called outside requestContext.run()");
    return ctx;
  },

  tryGet(): RequestContext | undefined {
    return storage.getStore();
  },
};

export const log = {
  info(message: string, fields: Record<string, unknown> = {}): void {
    const ctx = requestContext.tryGet();
    console.log(
      JSON.stringify({
        level: "info",
        message,
        correlationId: ctx?.correlationId,
        tenantId: ctx?.tenantId,
        elapsedMs: ctx ? Date.now() - ctx.startedAt : undefined,
        ...fields,
      }),
    );
  },
};
```

上下文是不可变的。如果某段代码需要添加某个东西（比如说，一个已认证的用户），它会用一个新的对象开始一次嵌套的 `run`，而不是修改共享的那一个。现在是业务代码，它完全不接受上下文参数：

```typescript
interface Db {
  query<T>(schema: string, sql: string, params: unknown[]): Promise<T[]>;
}
declare const db: Db;

async function findOpenSlots(clinicRoomId: string, day: string): Promise<string[]> {
  const { tenantId } = requestContext.get();
  const rows = await db.query<{ starts_at: string }>(
    `tenant_${tenantId}`,
    "select starts_at from slots where room_id = $1 and day = $2 and booked = false",
    [clinicRoomId, day],
  );
  log.info("slots loaded", { count: rows.length });
  return rows.map((r) => r.starts_at);
}

async function sendConfirmationSms(phone: string, text: string): Promise<void> {
  const { correlationId } = requestContext.get();
  await fetch("https://sms.example.com/v1/messages", {
    method: "POST",
    headers: { "content-type": "application/json", "x-correlation-id": correlationId },
    body: JSON.stringify({ to: phone, text }),
  });
}

export async function bookAppointment(roomId: string, day: string, phone: string): Promise<string> {
  const slots = await findOpenSlots(roomId, day);
  if (slots.length === 0) throw new Error("no open slots");
  await sendConfirmationSms(phone, `Your appointment is booked for ${slots[0]}`);
  log.info("appointment booked", { slot: slots[0] });
  return slots[0]!;
}
```

最后，系统的边缘为每一个请求建立一次上下文：

```typescript
import { createServer } from "node:http";

createServer((req, res) => {
  const context: RequestContext = {
    correlationId: String(req.headers["x-correlation-id"] ?? randomUUID()),
    tenantId: String(req.headers["x-tenant-id"] ?? "unknown"),
    userId: undefined,
    startedAt: Date.now(),
  };

  void requestContext.run(context, async () => {
    try {
      const url = new URL(req.url ?? "/", "http://localhost");
      const slot = await bookAppointment(
        url.searchParams.get("room") ?? "",
        url.searchParams.get("day") ?? "",
        url.searchParams.get("phone") ?? "",
      );
      res.writeHead(201, { "content-type": "application/json" }).end(JSON.stringify({ slot }));
    } catch (error) {
      log.info("booking failed", { error: String(error) });
      res.writeHead(409).end();
    }
  });
}).listen(8080);
```

针对不同诊所的两个请求可以在上面的每一个 `await` 处交错，而每一个仍然会用它自己的租户和关联 ID 记录日志、进行查询和发起外部调用。业务函数保持没有管道代码，而唯一知道上下文是如何创建的地方就是请求边界。

## 何时使用

- 横切的、请求范围的数据（关联 ID、追踪跨度、租户、区域设置、当前用户）在调用栈的深处被那些在其他方面与它毫无关系的代码所需要。
- 一个每线程的缓存或缓冲区可以避免热路径上的锁竞争，例如一个每线程的随机数生成器、日期格式化器或分配区域。
- 你正在包装一个通过一个全局变量报告结果的遗留 API，例如 C 的 [errno](https://en.wikipedia.org/wiki/Errno.h)，并且必须让它对线程是安全的。
- 一个框架需要把一个资源（例如一个数据库事务）绑定到当前的工作单元，使嵌套的调用会自动加入它。

## 何时不使用

- 数据是函数逻辑的一个真正的输入。一个依赖于客户货币的价格计算应当把货币作为一个参数，使这个依赖关系是可见的和可测试的。
- 线程来自一个[线程池](../线程池/)，而你无法在每一个任务结束时可靠地清除值。值会泄漏到下一个重用这个线程的任务中，这就是一个客户的数据最终出现在另一个客户的日志行中的方式。
- 你需要在线程之间共享状态。那需要一个[监视器对象](../监视器对象/)或另一种同步的结构，而不是私有的副本。
- 这个“上下文”实际上是永远不会随请求而变化的全局配置。一个普通的模块常量或一个[单例模式](../单例模式/)更简单。
- 在异步运行时中，完全不要把线程局部存储用于请求数据；使用异步局部的变体，因为许多请求共享一个线程。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不需要加锁：每一个线程或调用链拥有它自己的副本 | 隐藏的依赖：函数读取的数据没有出现在它们的签名中 |
| 从数百个签名中去掉了上下文参数 | 测试必须设置上下文，否则代码会在远处失败 |
| 让遗留的、基于全局变量的 API 对线程是安全的 | 当池化的线程没有被清理时，值会在任务之间泄漏 |
| 让框架可以自动传播追踪和事务 | 异步变体在每一次异步操作上都有可度量的开销 |
| 一个访问点易于查找和修改 | 很容易被过度使用，直到它变成一个全局状态的大杂烩 |

核心矛盾在于明确性与便利性之间。你移入线程局部存储的每一个值都会从函数签名中消失，这去掉了噪声，也去掉了信息。把它保留给真正属于环境性的数据（谁、哪个租户、哪个追踪），而把任何会改变一个函数结果的东西保留在它的参数中。

## 实现要点

- **清理池化的线程。** 在 Java 中，在每一个任务结束时的一个 `finally` 块中调用 `ThreadLocal.remove()`。泄漏的值会导致数据混淆，并且在应用服务器中会导致类加载器内存泄漏。
- **让上下文值不可变。** 从一个子任务修改一个共享的上下文对象，也会为父任务和兄弟任务改变它。改为创建一个新的上下文，并在它之内运行子任务。
- **知道传播会在哪里中断。** 异步上下文能够在 `await`、定时器和 promise 链之间存续，但可能会在自定义的线程池、某些原生插件以及在上下文存在之前注册的事件发射器那里丢失。测试那些重要的路径。
- **在上下文缺失时大声地失败。** 一个会抛出异常的 `get()`，就像上面那样，能立即发现一个缺失的 `run()`；而 `tryGet()` 是为那些可以在请求之外运行的代码（例如日志记录器）准备的。
- **工作者线程是分开的。** 在 Node.js 中，模块级别的变量已经是每工作者的，这就是免费的线程局部存储，但除非你发送它，否则不会有任何东西跨越 `postMessage` 进行传播。
- **Java 虚拟线程和结构化并发。** Java 的 `ScopedValue` 提供了一种不可变的、有界的 `ThreadLocal` 替代方案，它适合大量廉价的线程，并且契合[结构化并发](../结构化并发/)。

## 已知应用

- C 标准库在多线程程序中让 `errno` 成为线程局部的，这是最初的模式论文中用来说明动机的例子。
- Java 的 `ThreadLocal` 被 Spring 的 `TransactionSynchronizationManager` 和 `SecurityContextHolder` 所使用，也被 Log4j 和 Logback 中日志框架的映射诊断上下文（MDC）所使用。
- Node.js 的 `AsyncLocalStorage` 支撑着 OpenTelemetry 的 JavaScript SDK 中的请求上下文和追踪。
- .NET 的 `AsyncLocal<T>` 携带着 `Activity.Current`，用于跨越 `await` 的分布式追踪。
- Python 的 `contextvars` 模块提供了能与 `asyncio` 任务正确协作的上下文局部状态。

## 相关模式

- [单例模式](../单例模式/)：整个进程一个实例；线程局部存储在一个类似的全局访问点背后为每个线程提供一个实例。
- [监视器对象](../监视器对象/)：对共享状态的相反的回答，同步对一个副本的访问，而不是给每一个线程它自己的副本。
- [线程池](../线程池/)：线程局部泄漏的主要来源，因为线程比设置值的任务存活得更久。
- [写时复制](../写时复制/)：另一种避免锁的方式，通过共享不可变的快照。
- [双重检查锁定](../双重检查锁定/)：POSA2 用它来恰好一次地创建每一个线程特定的键。
- [结构化并发](../结构化并发/)：有作用域的、可继承的上下文值自然地契合任务树。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 5 章介绍了线程特定存储。
- Douglas C. Schmidt、Timothy H. Harrison 和 Nat Pryce，“Thread-Specific Storage for C/C++: An Object Behavioral Pattern for Accessing per-Thread State Efficiently”，Pattern Languages of Programs 会议（PLoP），1997 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/TSS-pattern.pdf>
- Brian Goetz、Tim Peierls、Joshua Bloch、Joseph Bowbeer、David Holmes 和 Doug Lea，*Java Concurrency in Practice*，Addison-Wesley，2006 年，第 3.3 节“Thread Confinement”。<https://jcip.net/>
- Node.js 文档，“Asynchronous context tracking”。<https://nodejs.org/api/async_context.html>
- Oracle，Java SE 21 API，“ThreadLocal”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/ThreadLocal.html>
- Microsoft，“.NET API reference: AsyncLocal<T> Class”。<https://learn.microsoft.com/en-us/dotnet/api/system.threading.asynclocal-1>
- Python 文档，“contextvars: Context Variables”。<https://docs.python.org/3/library/contextvars.html>
- Wikipedia，“Thread-local storage”。<https://en.wikipedia.org/wiki/Thread-local_storage>
