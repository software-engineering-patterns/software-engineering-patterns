---
title: 包装外观模式
slug: 包装外观模式
category: object-oriented-design
kind: pattern
summary: 把一个底层的、基于函数的 API（例如操作系统调用）封装在小的、内聚的、类型安全的类中，由它们替你管理句柄、错误和清理工作。
aliases: []
tags:
  - posa
  - encapsulation
  - portability
  - resource-management
related:
  - 外观模式
  - 适配器模式
  - 网关
  - 代理模式
  - 信息隐藏
  - 防腐层
  - 模块模式
---
# 包装外观模式

## 概要

包装外观接收一个底层的、非面向对象的 API（原始的操作系统调用、一个 C 库、一个使用整数句柄和错误码的原生绑定），把相关的函数和它们共享的数据包装成一个带有类型安全接口的小类。这个类拥有句柄，把错误码转换为异常，并保证进行清理。与经典的[外观模式](../外观模式/)不同，它并不把一个庞大的子系统隐藏在一个更简单的子系统之后；它只是给一簇原始函数套上一层安全的、可移植的、对象形态的外壳，一个方法对应一个函数。这个模式来自 *Pattern-Oriented Software Architecture, Volume 2*（POSA2）和 ACE（ADAPTIVE Communication Environment，自适应通信环境）工具包，在那里，针对套接字、线程、互斥锁和文件的包装外观构成了框架的最底层。

## 意图

把一个已有的非面向对象 API 所提供的函数和数据，封装在更简洁、更健壮、更可移植、更易维护、更内聚的面向对象类接口之中。

## 问题

设想一个仓库服务，它在本地磁盘上保存一份只追加的库存移动日志，以便在崩溃之后重建自己的状态。为了持久性，它使用了 Node.js 底层的、基于描述符的文件 API：`openSync` 返回一个整数，`writeSync` 接收这个整数，`fsyncSync` 刷新它，`closeSync` 释放它。

第一个版本以内联的方式写在三个地方：库存移动记录器、夜间的压缩作业，以及一个重放日志的支持工具。每一处都用略有不同的标志字符串（`"a"`、`"a+"`、`"as"`）打开文件，其中一处忘了调用 `fsync`，于是一次断电就丢失了最后几秒钟的库存移动。压缩作业每当一次写入抛出异常时就会泄漏一个描述符，因为 `closeSync` 调用位于写入之后，而不是在 `finally` 之中。在生产环境中运行几周之后，进程触及了操作系统的打开文件数上限，并在凌晨 3 点崩溃。

任何一次单独的调用都没有错。问题在于，这个 API 交给你一个光秃秃的整数和一张规则清单（“一定要关闭”、“在确认之前先 fsync”、“写入可能只完成一部分”、“这些标志代表这些含义”），并信任每一个调用者都会遵守它们。整数并不知道自己是文件描述符，编译器分不清描述符和字节数，也没有任何东西把清理与获取绑定在一起。在其他平台上，规则又有所不同，这让每一处内联的使用都成了一个随时可能爆发的可移植性缺陷。

## 背景与制约因素

- **底层 API 强大而严苛。** 它们暴露的恰好是操作系统或库所提供的东西，包括误用它们的每一种方式。
- **句柄是无类型的。** 文件描述符、套接字和信号量都是整数；把它们弄混也能顺利编译。
- **错误以不一致的方式到来。** 返回码、`errno` 值、哨兵结果，或者带有平台特定代码的异常。
- **清理必须得到保证。** 泄漏的句柄在触及上限之前是不可见的，一旦触及就是灾难性的。
- **可移植性。** 同一个概念（文件、互斥锁、套接字）在不同的平台上有不同的调用。
- **效率。** 包装不能增加有意义的开销；这些调用常常位于热点路径上。
- **你仍然需要这种能力。** 把底层 API 完全隐藏起来，会让高级的用法变得不可能。

## 解决方案

对于每一组作用于同一种句柄、内聚的底层函数，编写一个类。这个类把句柄作为私有状态持有，为每一个有意义的操作暴露一个方法，在一个地方把错误转换为异常（或结果类型），并把句柄的释放与对象的生命周期绑定在一起。让包装保持轻薄：方法体很短，大部分是转发调用，这样包装增加的是安全性，而不是策略。

参与者包括：

- **函数（Functions）**：已有的底层 API，例如 `open`、`write`、`fsync` 和 `close`。
- **包装外观（Wrapper facade）**：一个或多个类，每个类封装一组相关的函数以及它们共享的句柄。它们的方法转发给这些函数，检查结果，并管理句柄。
- **客户端（Client）**：使用包装外观而不是原始函数的应用代码。

POSA2 列出了让这个模式发挥作用的几项实现活动：把函数归入内聚的类，选择一种错误处理机制，定义底层 API 隐而不宣的类型，以及决定保留哪些底层的逃生舱口。在拥有确定性清理的语言中，这还意味着应用[资源获取即初始化](https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization)（RAII）惯用法；TypeScript 通过在 TypeScript 5.2 中引入的显式资源管理（`using` 声明和 `Symbol.dispose`）已经很接近这一点。

## 结构

```mermaid
classDiagram
    class JournalFile {
        -fd: number
        -closed: boolean
        +openForAppend(path, options)$ JournalFile
        +append(data) void
        +sync() void
        +size() number
        +close() void
        +[Symbol.dispose]() void
    }
    class FileSystemError {
        +code: string
        +path: string
        +operation: string
    }
    class fs {
        <<low-level API>>
        +openSync(path, flags) number
        +writeSync(fd, buffer, offset, length) number
        +fsyncSync(fd) void
        +fstatSync(fd) Stats
        +closeSync(fd) void
    }
    class MovementRecorder {
        +record(movement) void
    }
    MovementRecorder ..> JournalFile : uses
    JournalFile ..> fs : forwards to
    JournalFile ..> FileSystemError : throws
```

库存移动记录器这样的客户端只能看到 `JournalFile`。它的每一个方法都转发给一两个底层调用，检查结果，并在失败时抛出一个统一的 `FileSystemError`。描述符从不离开这个类，所以它不会与另一个整数混淆，不会在关闭之后被使用，也不会被泄漏。

## 示例

下面的包装外观封装了 Node.js 的 `node:fs` 模块中五个基于描述符的函数。它处理部分写入，通过一个有类型的选项对象让标志的选择变得显式，只在一处转换错误，并支持 `using`，使描述符总是会被释放。

```typescript
import { openSync, writeSync, fsyncSync, fstatSync, closeSync, constants } from "node:fs";

const { O_WRONLY, O_APPEND, O_CREAT, O_SYNC } = constants;

export class FileSystemError extends Error {
  constructor(
    readonly operation: string,
    readonly path: string,
    readonly code: string,
    cause: unknown,
  ) {
    super(`${operation} failed for ${path}: ${code}`, { cause });
    this.name = "FileSystemError";
  }
}

export interface AppendOptions {
  /** Flush every write to stable storage before returning. */
  durable: boolean;
  /** Create the file if it does not exist. */
  create: boolean;
}

export class JournalFile implements Disposable {
  private closed = false;

  private constructor(private readonly fd: number, readonly path: string) {}

  static openForAppend(path: string, options: AppendOptions): JournalFile {
    // Bit flags replace the error-prone string modes; O_SYNC is POSIX-specific.
    const flags = O_WRONLY | O_APPEND | (options.create ? O_CREAT : 0) | (options.durable ? O_SYNC : 0);
    const fd = JournalFile.call("open", path, () => openSync(path, flags, 0o640));
    return new JournalFile(fd, path);
  }

  append(data: string | Uint8Array): void {
    const buffer = typeof data === "string" ? Buffer.from(data, "utf8") : Buffer.from(data);
    let offset = 0;
    while (offset < buffer.length) {
      // writeSync may write fewer bytes than asked; loop until done.
      offset += this.guarded("write", () => writeSync(this.fd, buffer, offset, buffer.length - offset));
    }
  }

  sync(): void {
    this.guarded("fsync", () => fsyncSync(this.fd));
  }

  size(): number {
    return this.guarded("fstat", () => fstatSync(this.fd).size);
  }

  close(): void {
    if (this.closed) return;
    this.closed = true;
    JournalFile.call("close", this.path, () => closeSync(this.fd));
  }

  [Symbol.dispose](): void {
    this.close();
  }

  private guarded<T>(operation: string, fn: () => T): T {
    if (this.closed) throw new FileSystemError(operation, this.path, "EBADF", new Error("file is closed"));
    return JournalFile.call(operation, this.path, fn);
  }

  private static call<T>(operation: string, path: string, fn: () => T): T {
    try {
      return fn();
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code ?? "UNKNOWN";
      throw new FileSystemError(operation, path, code, error);
    }
  }
}
```

客户端代码现在读起来就像它所服务的领域。描述符、标志字符串、部分写入的循环以及错误转换都从视野中消失了，而即使有异常逃逸，`using` 也会释放文件：

```typescript
interface StockMovement {
  sku: string;
  delta: number;
  reason: "receipt" | "pick" | "adjustment";
  at: string;
}

export function recordMovements(journalPath: string, movements: readonly StockMovement[]): number {
  using journal = JournalFile.openForAppend(journalPath, { durable: true, create: true });
  for (const movement of movements) {
    journal.append(JSON.stringify(movement) + "\n");
  }
  return journal.size(); // closed automatically when the function exits, even on error
}

try {
  const bytes = recordMovements("/var/lib/warehouse/movements.jsonl", [
    { sku: "PALLET-7", delta: 40, reason: "receipt", at: new Date().toISOString() },
    { sku: "PALLET-7", delta: -3, reason: "pick", at: new Date().toISOString() },
  ]);
  console.log(`journal is now ${bytes} bytes`);
} catch (error) {
  if (error instanceof FileSystemError && error.code === "ENOSPC") {
    alertOperations("Warehouse journal disk is full");
  }
  throw error;
}

declare function alertOperations(message: string): void;
```

`using` 声明需要 TypeScript 5.2 或更高版本，搭配 `esnext.disposable` 库（或者一个包含它的 `lib` 设置），以及一个提供 `Symbol.dispose` 的运行时，例如较新版本的 Node.js。在这些条件不具备的地方，在代码体周围加上一个 `try`/`finally`，并显式地调用 `close()`，可以提供同样的保证。

有两个细节很重要。第一，它依然很轻薄：`append`、`sync`、`size` 和 `close` 各自对应一个底层函数，所以任何了解底层 API 的人都能预测这个包装会做什么。第二，它不是一个领域对象。它对库存移动一无所知；那属于它之上的代码，一个更丰富的[网关](../网关/)或仓储应当住在那里。

## 何时使用

- 你的代码调用的是一个使用原始句柄、标志和错误码的操作系统、C 库或原生绑定。
- 同样的底层操作序列（打开、配置、使用、释放）在好几个地方重复出现，并且总是出现一些微妙的错误。
- 你需要一套代码运行在好几个底层 API 各不相同的平台上。
- 你希望资源泄漏在结构上就不可能发生，而不是依靠代码评审来避免。
- 你在构建一个框架，它的上层永远不应看到原始的句柄，就像 ACE 在套接字和事件的包装之上构建它的反应器和接受器那样。

## 何时不使用

- API 本来就是面向对象且安全的。把 Node.js 基于 promise 的 `FileHandle` 包装进另一个拥有相同方法的类中，只是增加了一层，别无他用。
- 你想把整个子系统简化为几个高层操作。那是[外观模式](../外观模式/)，它可以隐藏并组合许多调用。
- 你需要让一个已有的接口符合你的代码所期望的另一个接口。那是[适配器模式](../适配器模式/)。
- 你想把一个外部系统的模型翻译成你的领域语言。那是[网关](../网关/)或[防腐层](../防腐层/)，它们承载着包装外观有意避免的领域含义。
- 你只在一个地方使用这个底层调用。在出现第二个调用者之前，一个注释良好的函数就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 类型安全的句柄；误用会在编译时失败，或者给出一个清晰的错误 | 又多了一层需要学习和维护的东西 |
| 通过对象的生命周期或 `using` 保证清理 | 当底层 API 增加特性时，包装会落后于它 |
| 在一个地方转换错误、处理部分写入之类的怪癖 | 轻薄的包装会诱使人们往里加入策略，把它们变成厚重的、带有主观倾向的包装 |
| 更容易移植：每个平台只需修改包装 | 隐藏句柄可能会阻碍高级的用法，除非你提供一个逃生舱口 |
| 上层变得更简单，并且可以针对一个小接口进行测试 | 少量的调用开销，通常可以忽略不计 |

核心矛盾在于安全性与透明性之间。包装强制执行的东西越多（总是 fsync、总是关闭、从不暴露描述符），它的使用者就越安全、越简单，而做一些包装作者没有预料到的事情也就越难。让包装外观保持轻薄和可预测，与底层的操作一一对应，并把策略（保留期限、格式、重试）推到上面的层中去。

## 实现要点

- **按句柄分组，而不是按头文件分组。** 每一种资源（文件、套接字、互斥锁、进程）一个类，能让每个包装保持内聚。
- **恰好在一个函数中转换错误。** 上面那个私有的 `call` 辅助函数，是唯一知道底层 API 如何报告失败的地方。
- **让无效的状态无法表示。** 一个私有构造函数加上一个静态工厂，意味着一个 `JournalFile` 在关闭之前总是持有一个已打开的描述符。
- **让关闭具有幂等性。** 重复关闭的缺陷很常见；用一个标志加以防护，可以避免关闭一个可能已经被操作系统复用的描述符编号。
- **谨慎地提供逃生舱口。** 如果调用者确实需要原始句柄（例如，为了把它传给另一个原生库），就通过一个名字清晰的方法来暴露它，并记录其中的风险。
- **不要隐藏阻塞行为。** 如果被包装的调用是同步的，就在名字或文档中说明；在 Node.js 中，同步的文件调用会阻塞事件循环。
- **用故障注入进行测试。** 注入一个伪造的底层模块，让它返回不完整的写入、`ENOSPC` 以及 `EINTR` 一类的错误，以证明包装能够处理它们。

## 已知应用

- ACE 工具包中针对 POSIX 和 Win32 系统调用的包装外观（`ACE_SOCK_Stream`、`ACE_Thread_Mutex`、`ACE_Process` 等），POSA2 正是从中提炼出了这个模式。
- Node.js `fs/promises` 中的 `FileHandle` 类包装了整数文件描述符，在较新的版本中支持异步释放，并以统一的方式报告错误。
- Java 的 `java.io.FileOutputStream` 和 `java.net.Socket` 包装了原生描述符，并通过 `AutoCloseable` 关闭它们。
- .NET 的 `SafeHandle` 和 `FileStream` 包装了 Win32 和 POSIX 句柄，并保证释放。
- C++ 标准库的 `std::thread` 和 `std::mutex` 用 RAII 包装了平台的线程 API。

## 相关模式

- [外观模式](../外观模式/)：简化整个子系统；包装外观则大致以一个方法对应一个函数的方式包装一簇函数，增加的是安全性而不是简化。
- [适配器模式](../适配器模式/)：把一个接口转换为客户端所期望的另一个接口；包装外观则在原本不存在对象接口的地方创建一个对象接口。
- [网关](../网关/)：用一个以应用程序的术语表达的接口包装一个外部资源；它常常位于包装外观之上。
- [防腐层](../防腐层/)：在领域模型之间进行翻译；它比包装外观厚得多。
- [代理模式](../代理模式/)：以相同的接口代替一个对象；包装外观包装的是函数，而不是对象。
- [信息隐藏](../信息隐藏/)：包装隐藏了句柄的表示方式和平台之间的差异。
- [模块模式](../模块模式/)：在没有类的语言中，一个带有私有状态的模块可以扮演包装外观的角色。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。包装外观模式的权威描述。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt，“Wrapper Facade: A Structural Pattern for Encapsulating Functions within Classes”，*C++ Report*，1999 年。
- Douglas C. Schmidt 和 Stephen D. Huston，*C++ Network Programming, Volume 1: Mastering Complexity with ACE and Patterns*，Addison-Wesley，2001 年。把包装外观应用于套接字、线程和同步。
- The ADAPTIVE Communication Environment（ACE）。<https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Node.js 文档，“File system”。<https://nodejs.org/api/fs.html>
- TypeScript 5.2 发布说明，“using Declarations and Explicit Resource Management”。<https://www.typescriptlang.org/docs/handbook/release-notes/typescript-5-2.html>
- Wikipedia，“Resource acquisition is initialization”。<https://en.wikipedia.org/wiki/Resource_acquisition_is_initialization>
