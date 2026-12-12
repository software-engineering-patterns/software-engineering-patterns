---
title: 前摄器
slug: 前摄器
category: concurrency
kind: pattern
summary: 异步地启动 I/O 操作，让操作系统或运行时执行它们，并在每一个操作完成时用结果分派一个完成处理器。
aliases:
  - 基于完成的分派
  - Completion-based dispatching
tags:
  - posa2
  - asynchronous-io
  - event-handling
  - networking
related:
  - 反应器
  - 异步完成令牌
  - 接受者-连接者
  - 事件循环
  - 主动对象
  - 半同步-半异步
  - 领导者-追随者
  - future-与-promise
---
# 前摄器

## 概要

前摄器围绕异步操作的*完成*而不是它们的*就绪*来组织一个事件驱动的程序。应用程序启动一次读取、写入、接受或连接，交出一个缓冲区和一个完成处理器，然后继续前进。其他某个东西（内核、一个驱动程序或者一个运行时线程池）完成实际的 I/O，在完成时把一个完成事件放入队列，然后一个分派器用结果调用处理器。

## 别名

基于完成的分派（Completion-based dispatching）。了解 Windows 的人常常称之为“IOCP 模型”，这个名字来自在操作系统中实现了这个模式的 I/O 完成端口。

## 意图

通过把三个关注点分离开来，让一个程序用很少的线程服务许多并发的 I/O 操作：启动长时间运行的操作，执行它们，以及处理它们的结果。应用程序永远不会在 I/O 上阻塞，也永远不必在被告知一个句柄已就绪之后自己去做 I/O。

## 问题

设想一家支付公司的一个夜间作业，它从各地区的合作伙伴导入发票文件。每一个地区都把一个大的 CSV 文件放到一个共享卷上，而导入程序必须解析每一行，汇总金额，并标记格式错误的行。有些文件只有几千字节；欧洲的那个在一个缓慢的网络挂载上有好几千兆字节。

第一个版本一个接一个地同步读取每一个文件。它很简单，也慢得可怕：在磁盘和网络工作时 CPU 处于空闲，而一个缓慢的挂载会耽搁其他每一个地区。第二个版本为每一个文件启动一个线程。这有所帮助，直到合作伙伴成倍增加，线程数攀升到数百个，而共享的总额和错误列表需要一些从来没有人好好测试过的锁。

对于套接字，一个[反应器](../反应器/)是通常的下一步：等待直到一个句柄*就绪*，然后在不阻塞的情况下从它读取。普通文件并不契合那个模型。操作系统通常把一个普通文件报告为始终可读，所以一次就绪检查什么也不会告诉你，而读取仍然会在磁盘上阻塞。导入程序真正想要的是说“把这个文件的下一个 64 KiB 读到这个缓冲区中，完成时告诉我”，然后继续解析刚刚到达的那个数据块。那就是[异步 I/O](https://en.wikipedia.org/wiki/Asynchronous_I/O)，而前摄器就是在它之上构建一个应用程序的结构。

## 背景与制约因素

- **I/O 主导了运行时间。** 程序把大部分时间花在等待磁盘、网络或设备上，而不是计算上。
- **线程不是免费的。** 每一个线程都要耗费用于它的栈的内存、调度器时间以及[上下文切换](https://en.wikipedia.org/wiki/Context_switch)的开销，而线程之间的共享状态需要加锁。
- **就绪状态并不总是可用或有意义的。** 普通文件、某些设备以及某些平台提供完成通知，但不提供有用的就绪通知。
- **平台可能已经在做这项工作。** Windows I/O 完成端口、Linux io_uring 以及运行时线程池可以代表你执行操作并报告结果。
- **应用程序逻辑应当尽可能地保持顺序。** 当一次只有一个处理器在运行时，解析、校验和簿记都更容易编写。
- **反转的控制难以阅读。** 把一个逻辑任务拆分为一串完成处理器会让它的状态分散开来，并让错误处理和取消变得笨拙。

## 解决方案

把每一个 I/O 密集型的任务拆分为一次*启动*和一次*完成*。应用程序启动一个异步操作，传入这个操作所需要的一切（句柄、缓冲区、偏移量）以及一个完成处理器。一个异步操作处理器独立于应用程序线程执行这个操作。当它完成时，它把一个完成事件（结果、错误、传输的字节数，以及处理器或一个标识它的令牌）放到一个完成队列上。前摄器从那个队列中取出事件，并把每一个分派给它的处理器。处理器通常在返回之前启动下一个操作，这让流水线保持满载。

参与者有：

- **句柄**：操作所作用的文件、套接字或设备。
- **异步操作**：一次在不阻塞调用方的情况下运行的读取、写入、接受或连接。
- **异步操作处理器**：执行操作的代理，通常是内核或一个运行时线程池。
- **完成处理器**：处理一个操作的结果、并常常启动下一个操作的应用程序代码。
- **完成事件队列**：已完成的操作等待被分派的地方。
- **前摄器**（完成分派器）：运行那个取出完成事件并调用它们的处理器的循环。
- **发起者**：启动操作的应用程序代码。一个完成处理器常常也是一个发起者。

与一个反应器的关键区别在于应用程序获得控制的时刻。一个反应器在你*能够*不阻塞地进行 I/O 时调用你，然后由你去做。一个前摄器在 I/O *已经完成*时调用你，而你只需处理结果。一个 JavaScript 运行时中的[事件循环](../事件循环/)是这两个模式都可以在其上运行的通用分派机制。

## 结构

```mermaid
sequenceDiagram
    participant App as Initiator / Handler
    participant Proc as Async Operation Processor
    participant Q as Completion Queue
    participant P as Proactor
    App->>Proc: read(handle, buffer, offset, handler)
    Note over App: returns immediately
    Proc->>Proc: performs I/O in the background
    Proc->>Q: enqueue completion (bytes, error, handler)
    P->>Q: dequeue next completion
    P->>App: handler(result)
    App->>Proc: read(next offset, handler)
```

发起者启动一个操作并立即返回。处理器按它自己的节奏完成工作。当结果就绪时，它落到完成队列上，而前摄器的循环拿起它，并在应用程序的线程上调用处理器。处理器处理结果，并通常启动下一个操作，所以导入程序在解析它已经拿到的数据块的同时，总是为每一个文件保持一次进行中的读取。

## 示例

对于文件系统调用，Node.js 已经表现得像一个前摄器：`fs.read` 把工作交给 [libuv](https://en.wikipedia.org/wiki/Libuv) 线程池，并在读取完成时调用你的回调。下面的示例用它自己的完成队列和分派器把角色明确化，所以你可以看到每一个参与者，并在一个地方添加插桩或排序规则。领域是问题中的发票导入程序。

```typescript
import { open, read, close } from "node:fs";

type OperationResult<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (result: OperationResult<T>) => void;

// The completion dispatcher: one loop, one handler at a time.
export class Proactor {
  private readonly completions: Array<() => void> = [];
  private outstanding = 0;
  private wake: (() => void) | null = null;

  operationStarted(): void {
    this.outstanding++;
  }

  // Called by the asynchronous operation processor when an operation finishes.
  complete<T>(handler: CompletionHandler<T>, result: OperationResult<T>): void {
    this.outstanding--;
    this.completions.push(() => handler(result));
    this.wake?.();
    this.wake = null;
  }

  async run(): Promise<void> {
    while (this.outstanding > 0 || this.completions.length > 0) {
      const dispatch = this.completions.shift();
      if (!dispatch) {
        await new Promise<void>((resolve) => (this.wake = resolve));
        continue;
      }
      try {
        dispatch();
      } catch (error) {
        console.error("completion handler failed", error);
      }
    }
  }
}

export interface ReadCompletion {
  bytesRead: number;
  buffer: Buffer;
}

// Wraps the handle; every method initiates an operation and returns immediately.
export class AsyncFile {
  private constructor(private readonly fd: number, private readonly proactor: Proactor) {}

  static open(path: string, proactor: Proactor, handler: CompletionHandler<AsyncFile>): void {
    proactor.operationStarted();
    open(path, "r", (error, fd) =>
      proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: new AsyncFile(fd, proactor) }),
    );
  }

  read(buffer: Buffer, position: number, handler: CompletionHandler<ReadCompletion>): void {
    this.proactor.operationStarted();
    read(this.fd, buffer, 0, buffer.length, position, (error, bytesRead) =>
      this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: { bytesRead, buffer } }),
    );
  }

  close(handler: CompletionHandler<void>): void {
    this.proactor.operationStarted();
    close(this.fd, (error) => this.proactor.complete(handler, error ? { ok: false, error } : { ok: true, value: undefined }));
  }
}
```

导入程序是一组共享一个对象状态的完成处理器。每一个处理器处理一个结果并启动下一步：

```typescript
export interface ImportSummary {
  path: string;
  invoices: number;
  totalCents: number;
  rejectedLines: number[];
  error?: string;
}

export class InvoiceFileImport {
  private file: AsyncFile | null = null;
  private position = 0;
  private lineNumber = 0;
  private carry = "";
  private readonly decoder = new TextDecoder("utf-8");
  private readonly buffer = Buffer.alloc(64 * 1024);
  private readonly summary: ImportSummary;

  constructor(
    path: string,
    private readonly proactor: Proactor,
    private readonly onDone: (summary: ImportSummary) => void,
  ) {
    this.summary = { path, invoices: 0, totalCents: 0, rejectedLines: [] };
  }

  start(): void {
    AsyncFile.open(this.summary.path, this.proactor, this.opened);
  }

  private readonly opened: CompletionHandler<AsyncFile> = (result) => {
    if (!result.ok) return this.finish(result.error);
    this.file = result.value;
    this.file.read(this.buffer, this.position, this.chunkRead);
  };

  private readonly chunkRead: CompletionHandler<ReadCompletion> = (result) => {
    if (!result.ok) return this.finish(result.error);
    const { bytesRead, buffer } = result.value;
    if (bytesRead === 0) {
      this.consume(this.decoder.decode() + "\n"); // flush the last partial line
      return this.finish();
    }
    this.position += bytesRead;
    // Decode before the next read reuses the buffer.
    this.consume(this.decoder.decode(buffer.subarray(0, bytesRead), { stream: true }));
    this.file?.read(this.buffer, this.position, this.chunkRead);
  };

  private consume(text: string): void {
    const lines = (this.carry + text).split("\n");
    this.carry = lines.pop() ?? "";
    for (const line of lines) {
      this.lineNumber++;
      if (this.lineNumber === 1 || line.trim() === "") continue; // header or blank
      const [invoiceId, customerId, amount] = line.split(",");
      const cents = Number(amount);
      if (!invoiceId || !customerId || !Number.isInteger(cents)) {
        this.summary.rejectedLines.push(this.lineNumber);
        continue;
      }
      this.summary.invoices++;
      this.summary.totalCents += cents;
    }
  }

  private finish(error?: Error): void {
    if (error) this.summary.error = error.message;
    const report = () => this.onDone(this.summary);
    if (this.file) this.file.close(report);
    else report();
  }
}
```

使用时，为每一个地区文件启动一次导入，然后运行分派器，直到每一个操作都已完成：

```typescript
const proactor = new Proactor();
const files = ["inbox/invoices-eu.csv", "inbox/invoices-us.csv", "inbox/invoices-apac.csv"];

for (const path of files) {
  new InvoiceFileImport(path, proactor, (summary) => {
    const status = summary.error ? `failed: ${summary.error}` : "ok";
    console.log(`${summary.path}: ${summary.invoices} invoices, ${summary.totalCents} cents, ${status}`);
  }).start();
}

await proactor.run();
```

三个地区文件被并发地读取，磁盘和网络并行地完成它们的工作，而每一行解析代码都在一个线程上运行，一次一个处理器，没有锁。小文件最先完成；大文件保持一次进行中的 64 KiB 读取，直到它完成。还要注意，处理器在启动下一次读取之前解码了缓冲区。当一个操作在进行中时，它的缓冲区属于操作处理器，而触碰它就是一次数据竞争。

## 何时使用

- 程序是 I/O 密集型的，并且必须用少量、固定数量的线程处理许多并发的操作（文件、套接字、设备）。
- 平台提供了高效的基于完成的 I/O，例如 Windows I/O 完成端口、Linux io_uring，或者一个在后台池上执行 I/O 的运行时。
- 你需要异步地访问普通文件，而对于它们，就绪通知是没有意义的。
- 你希望应用程序自己的逻辑在单线程上或一个小的池上运行，同时 I/O 并行地进行。
- 你正在构建一个可移植的网络框架，它应当在每一个操作系统上使用最快的原生机制。

## 何时不使用

- 工作负载是 CPU 密集型的。异步 I/O 不会让计算变得更快；改为使用一个[线程池](../线程池/)或[分叉-合并](../分叉-合并/)。
- 少数几条连接或几个文件，用几个线程上直截了当的阻塞代码来服务就已经足够快了。阻塞的版本要容易阅读和调试得多。
- 对于你所关心的句柄，平台只提供就绪通知，而模拟完成会增加一个没有好处的层。在那里一个[反应器](../反应器/)更简单。
- 你的语言已经在一个基于完成的运行时之上为你提供了 `async`/`await`。基于运行时进行构建，而不是编写你自己的分派器；这个模式作为一个思维模型仍然是有用的。
- 操作必须被严格地排序，并且紧密地耦合在一起。通过完成处理器把它们串起来，比顺序代码好不了多少。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 用很少的线程实现高并发，所以内存更少，上下文切换更少 | 控制流被反转并被拆分到各个处理器中，更难以阅读和调试 |
| 应用程序逻辑可以单线程地、无锁地运行 | 缓冲区和处理器必须保持存活并且不被触碰，直到操作完成 |
| 适用于就绪状态毫无意义的普通文件和设备 | 取消和超时很笨拙：一个进行中的操作可能在你已经放弃它之后才完成 |
| 把并发机制与应用程序代码解耦 | 操作系统的支持各不相同，而在就绪 API 之上进行模拟会损耗性能 |
| 一个分派器是度量、排序和优先级的天然所在 | 一个缓慢的处理器会推迟排在它后面的每一个完成 |

核心矛盾在于吞吐量与可理解性之间。前摄器通过从不等待来从硬件中榨取最多的性能，但它的代价是把一个直线式的过程变成了一个分散在各个回调中的状态机。大多数现代代码解决这个问题的方式是把前摄器保持在栈的底部，并向上把它呈现为[Future 与 Promise](../future-与-promise/)或 `async`/`await`，这恢复了看起来是顺序的代码，同时运行时仍然在分派完成。只在你需要这种控制的地方编写显式的完成处理器：在框架、驱动程序和热路径中。

## 实现要点

- **小心地掌管缓冲区。** 一个传给异步操作的缓冲区，在完成到达之前绝不能被读取、写入、释放或重用。为每一个操作进行分配，或者只在它的完成处理器用完之后才重用它，就像示例所做的那样。
- **廉价地识别完成。** 完成事件必须能引回到正确的处理器和状态。[异步完成令牌](../异步完成令牌/)模式描述了如何做到：发起者传入一个不透明的值，处理器原封不动地返回它。
- **让处理器保持简短。** 分派器一次运行一个处理器。把繁重的计算移到一个工作者池中，并把它的结果作为另一个完成投递回来。[半同步-半异步](../半同步-半异步/)描述了那种拆分。
- **确定线程模型。** 一个运行分派器的线程给你无锁的处理器。好几个从同一个完成端口出队的线程在多核机器上扩展得更好，但那时处理器就需要同步，而[领导者-追随者](../领导者-追随者/)就变得相关了。
- **为取消做好计划。** 一个被取消的操作仍然可能完成，带着一个错误或者带着数据。处理器必须能应对在它的所有者已经放弃之后才到达的情况。
- **模拟很常见。** 诸如 libuv 和 Boost.Asio 之类的库在各处都呈现一个前摄器风格的接口，在 Windows 上使用完成端口，而在其他系统上在底层使用就绪 API 加上内部的工作。
- **用一个伪处理器进行测试。** 如果操作处理器是一个接口，测试就可以以任意顺序完成操作，包括乱序以及带有错误的情况，而无需触及一个真正的磁盘。

## 已知应用

- Windows I/O 完成端口：内核是异步操作处理器，而完成端口是线程从中出队的队列。
- Linux io_uring：应用程序把操作提交到一个提交环，并从一个完成环收取结果。
- Boost.Asio 和 ACE 框架的 `ACE_Proactor` 跨平台地为 C++ 程序提供了这个模式。
- Java 的 NIO.2 `AsynchronousSocketChannel` 和 `AsynchronousFileChannel` 接受一个在操作完成时被调用的 `CompletionHandler`。
- libuv，Node.js 底层的库，在一个线程池上运行文件系统操作，并把完成报告给事件循环；在 Windows 上，它也把完成端口用于套接字。

## 相关模式

- [反应器](../反应器/)：基于就绪的兄弟模式；它告诉你何时可以进行 I/O，而前摄器告诉你 I/O 何时已经完成。
- [异步完成令牌](../异步完成令牌/)：一个完成如何找到回到正确的处理器和状态的路。
- [接受者-连接者](../接受者-连接者/)：建立连接并创建服务处理器，常常构建在一个前摄器之上。
- [事件循环](../事件循环/)：一个前摄器的完成分派器所属的那种通用分派循环。
- [主动对象](../主动对象/)：同样把调用与执行解耦，但针对的是在一个专用线程上的任意方法调用，而不是 I/O。
- [半同步-半异步](../半同步-半异步/)：把一个像前摄器这样的异步 I/O 层与同步的工作者线程配对。
- [领导者-追随者](../领导者-追随者/)：一种让好几个线程高效地共享一个完成源的方式。
- [Future 与 Promise](../future-与-promise/)：大多数语言在完成处理器之上提供的更高层的抽象。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。前摄器的权威目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali、Tim Harrison、Douglas C. Schmidt 和 Thomas D. Jordan，“Proactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handlers for Asynchronous Events”，第 4 届 Pattern Languages of Programming 会议（PLoP），1997 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/proactor.pdf>
- Microsoft，“I/O Completion Ports”，Win32 文档。<https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Linux man-pages，“io_uring(7)”。<https://man7.org/linux/man-pages/man7/io_uring.7.html>
- libuv 文档，“Design overview”。<https://docs.libuv.org/en/v1.x/design.html>
- Boost.Asio 文档，“The Proactor Design Pattern: Concurrency Without Threads”。<https://www.boost.org/doc/libs/release/doc/html/boost_asio/overview/core/async.html>
- Oracle，Java SE API，“CompletionHandler”。<https://docs.oracle.com/javase/8/docs/api/java/nio/channels/CompletionHandler.html>
- Wikipedia，“Proactor pattern”。<https://en.wikipedia.org/wiki/Proactor_pattern>
