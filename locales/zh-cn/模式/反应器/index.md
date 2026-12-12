---
title: 反应器
slug: 反应器
category: concurrency
kind: pattern
summary: 用一个同步的多路分解器等待许多事件源，并把每一个就绪的事件分派给为它注册的处理器，这一切都在一个单独的线程上进行。
aliases:
  - 分派器
  - 通知器
  - Dispatcher
  - Notifier
tags:
  - concurrency
  - event-driven
  - posa2
  - networking
  - io
related:
  - 前摄器
  - 接受者-连接者
  - 事件循环
  - 半同步-半异步
  - 领导者-追随者
  - 观察者模式
  - 命令模式
---
# 反应器

## 概要

反应器让一个线程服务许多连接。应用程序代码为它所关心的每一个事件源（一个监听套接字、一个客户端连接、一个定时器）注册一个事件处理器。反应器用一次单独的操作系统调用等待它们中的任何一个变为就绪，然后调用相应的处理器，处理器做少量非阻塞的工作并返回。循环往复，所以许多客户端被并发地服务，而不需要每个客户端一个线程。

## 别名

分派器（Dispatcher）和通知器（Notifier），两者都在 POSA2 中列出。在日常用语中，人们常常只说“事件循环”，尽管一个[事件循环](https://en.wikipedia.org/wiki/Event_loop)是更宽泛的机制，而反应器是组织事件循环的一种特定方式。

## 意图

允许一个事件驱动的应用程序对从一个或多个客户端投递给它的服务请求进行多路分解和分派，方法是同时在许多句柄上等待就绪状态，并为每一个就绪的句柄调用为它注册的处理器。

## 问题

一个仓库运行着几百台手持扫描器。每一台都与一个库存查询服务保持着一条打开的 TCP 连接，并发送简短的文本命令：`STOCK SKU-1042`、`LOC SKU-1042`、`PING`。大部分时间里一条连接都是空闲的；一个拣货员每隔几秒钟扫描一件商品。

第一个版本为每一条连接创建一个线程，而每一个线程都阻塞在 `read` 上。有三百台扫描器就意味着三百个线程，每一个都有它自己的栈，大部分时间都在睡眠，而调度器不断地在它们之间切换。更糟的是，查询表是共享的，所以每一次查询都要加一把锁。当仓库增加了第二个班次和更多的设备时，内存使用和锁竞争随着连接数量攀升，尽管实际的工作仍然很少。

每一个请求的工作只是几微秒的 CPU；昂贵的部分是等待。你想要某个东西，它可以同时等待所有三百条连接，注意到哪一条有了数据，然后只运行那一条的代码，而无需给每一条连接专门分配一个线程。

## 背景与制约因素

- **许多连接，每一条的工作都很少。** 大多数连接在大部分时间里都是空闲的，所以每条连接一个阻塞的线程大部分是被浪费的内存。
- **操作系统可以同时在许多句柄上等待。** 诸如 [select](https://en.wikipedia.org/wiki/Select_(Unix))、[epoll](https://en.wikipedia.org/wiki/Epoll) 和 [kqueue](https://en.wikipedia.org/wiki/Kqueue) 之类的调用会报告许多描述符中的哪些已经就绪。
- **应用程序代码不应当依赖于那个底层的 API。** 服务应当被编写为“一行到达了”或“一个客户端连接了”的处理器，并且应当易于添加和移除。
- **单线程的代码更容易写对。** 如果所有的处理器都在一个线程上运行，共享的状态就不需要锁。
- **一个缓慢的处理器会阻塞所有人。** 在反应器线程上运行的任何东西都必须很短，并且绝不能阻塞。

## 解决方案

把通用的等待和分派机制与应用程序的事件处理分离开来。

参与者有：

- **句柄**：可以产生事件的操作系统资源，例如套接字、管道和定时器。
- **同步事件多路分解器**：阻塞直到一个或多个句柄就绪的操作系统调用（`select`、`poll`、`epoll_wait`、`kevent`）。它报告的是就绪状态，即“现在进行一次读取不会阻塞”，而不是已完成的工作。
- **事件处理器接口**：一个带有诸如 `handleInput` 之类的钩子方法的契约，反应器在处理器的句柄就绪时调用它。
- **具体事件处理器**：应用程序服务。一个接受者处理器接受新的连接并为每一条连接注册一个处理器；一个连接处理器读取一条命令并写出一个应答。
- **反应器**（在 Schmidt 最初的论文中称为启动分派器）：保存已注册处理器的表，运行事件循环，调用多路分解器，并把每一个就绪的句柄分派给它的处理器。

这是应用于 I/O 的[控制反转](https://en.wikipedia.org/wiki/Inversion_of_control)：应用程序不会调用 `read` 然后等待；反应器在读取不需要等待时调用应用程序。

## 结构

```mermaid
sequenceDiagram
    participant App as Main program
    participant R as Reactor
    participant D as Demultiplexer (epoll)
    participant A as Acceptor handler
    participant H as Connection handler
    App->>R: register(acceptor, listening socket)
    App->>R: run()
    loop event loop
        R->>D: wait for ready handles
        D-->>R: listening socket ready
        R->>A: handleInput()
        A->>R: register(new connection handler)
        R->>D: wait for ready handles
        D-->>R: client socket ready
        R->>H: handleInput()
        H-->>R: return quickly
    end
```

主程序注册接受者并启动循环。反应器询问多路分解器哪些句柄已经就绪。当监听套接字就绪时，接受者接受客户端并为它注册一个连接处理器。当一个客户端套接字就绪时，它的处理器读取可用的内容，处理完整的命令，写出应答，然后返回。一切都发生在一个线程上，一次一个处理器。

## 示例

Node.js 本身就是一个反应器：libuv 运行着多路分解器，而每一个 `'data'` 或 `'connection'` 监听器都是一个具体事件处理器。为了把参与者明确地展示出来，这个示例在 Node 的就绪通知之上构建了一个应用程序级别的反应器。多路分解器从处于暂停模式的套接字收集“就绪”信号，反应器分派它们，而处理器只读取已经被缓冲的内容，所以它们中没有一个会等待。

```typescript
import { createServer, type Server, type Socket } from "node:net";

type Handle = number;

interface EventHandler {
  readonly handle: Handle;
  handleInput(): void;
  handleClose(): void;
}

type Readiness = { handle: Handle; kind: "input" | "close" };

// The synchronous event demultiplexer: blocks (asynchronously) until something is ready.
class SocketDemultiplexer {
  private ready: Readiness[] = [];
  private wake: (() => void) | undefined;

  watchSocket(handle: Handle, socket: Socket): void {
    socket.pause();
    socket.on("readable", () => this.signal({ handle, kind: "input" }));
    socket.on("close", () => this.signal({ handle, kind: "close" }));
  }

  watchListener(handle: Handle, server: Server, pending: Socket[]): void {
    server.on("connection", (socket) => {
      pending.push(socket);
      this.signal({ handle, kind: "input" });
    });
  }

  async waitForEvents(): Promise<Readiness[]> {
    if (this.ready.length === 0) await new Promise<void>((resolve) => (this.wake = resolve));
    return this.ready.splice(0);
  }

  private signal(event: Readiness): void {
    this.ready.push(event);
    this.wake?.();
    this.wake = undefined;
  }
}

export class Reactor {
  private readonly handlers = new Map<Handle, EventHandler>();
  private nextHandle = 1;
  private running = false;

  constructor(readonly demux = new SocketDemultiplexer()) {}

  allocateHandle(): Handle {
    return this.nextHandle++;
  }

  register(handler: EventHandler): void {
    this.handlers.set(handler.handle, handler);
  }

  remove(handle: Handle): void {
    this.handlers.delete(handle);
  }

  async run(): Promise<void> {
    this.running = true;
    while (this.running) {
      for (const { handle, kind } of await this.demux.waitForEvents()) {
        const handler = this.handlers.get(handle);
        if (!handler) continue; // removed earlier in this batch
        try {
          if (kind === "input") handler.handleInput();
          else handler.handleClose();
        } catch (error) {
          console.error(`handler ${handle} failed`, error);
          this.remove(handle);
        }
      }
    }
  }

  stop(): void {
    this.running = false;
  }
}
```

现在是具体的处理器。接受者把新的连接变成已注册的连接处理器。连接处理器从任何已被缓冲的字节中解析以换行符分隔的命令，并把不完整的行留到下一次。

```typescript
class StockLookupHandler implements EventHandler {
  private partial = "";

  constructor(
    readonly handle: Handle,
    private readonly socket: Socket,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {}

  handleInput(): void {
    let chunk: Buffer | null;
    while ((chunk = this.socket.read() as Buffer | null) !== null) {
      this.partial += chunk.toString("utf8");
    }
    const lines = this.partial.split("\n");
    this.partial = lines.pop() ?? "";
    for (const line of lines) this.socket.write(this.reply(line.trim()) + "\n");
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }

  private reply(command: string): string {
    const [verb, sku] = command.split(/\s+/);
    if (verb === "PING") return "PONG";
    const item = sku ? this.stock.get(sku) : undefined;
    if (!item) return `ERR unknown sku ${sku ?? ""}`.trim();
    if (verb === "STOCK") return `OK ${sku} ${item.onHand}`;
    if (verb === "LOC") return `OK ${sku} ${item.bin}`;
    return `ERR unknown command ${verb}`;
  }
}

class Acceptor implements EventHandler {
  private readonly pending: Socket[] = [];

  constructor(
    readonly handle: Handle,
    server: Server,
    private readonly reactor: Reactor,
    private readonly stock: ReadonlyMap<string, { onHand: number; bin: string }>,
  ) {
    reactor.demux.watchListener(handle, server, this.pending);
  }

  handleInput(): void {
    for (const socket of this.pending.splice(0)) {
      const handle = this.reactor.allocateHandle();
      this.reactor.demux.watchSocket(handle, socket);
      this.reactor.register(new StockLookupHandler(handle, socket, this.reactor, this.stock));
    }
  }

  handleClose(): void {
    this.reactor.remove(this.handle);
  }
}
```

把它们连接起来：

```typescript
const stock = new Map([
  ["SKU-1042", { onHand: 37, bin: "A-03-2" }],
  ["SKU-2210", { onHand: 0, bin: "C-11-4" }],
]);

const reactor = new Reactor();
const server = createServer({ pauseOnConnect: true }).listen(7070);
reactor.register(new Acceptor(reactor.allocateHandle(), server, reactor, stock));

process.on("SIGTERM", () => {
  reactor.stop();
  server.close();
});

await reactor.run();
```

注意库存映射被每一条连接共享而没有加锁，因为每一个处理器都在反应器的线程上运行，一次一个。还要注意处理器绝不能做什么：在 `handleInput` 中的一次同步文件读取、一个缓慢的正则表达式或者一个忙循环，都会冻结仓库中的每一台扫描器。

## 何时使用

- 一个服务器处理许多在大部分时间里都处于空闲状态的连接，而每个事件的工作都很短。
- 你希望避免每条连接一个线程所带来的内存和调度代价，这正是 [C10k 问题](https://en.wikipedia.org/wiki/C10k_problem)的精神。
- 你希望处理器通过全部在一个线程上运行来无锁地共享状态。
- 操作系统提供了一个高效的就绪 API（`epoll`、`kqueue`）和非阻塞的套接字。
- 你需要通过注册和移除处理器，在运行时添加、移除和替换服务。

## 何时不使用

- 处理器必须进行长时间的计算或调用阻塞的库。用[半同步-半异步](../半同步-半异步/)把那些工作移出反应器线程，否则整个服务器都会停滞。
- 操作系统提供了高效的基于完成的 I/O，就像 Windows 的 I/O 完成端口那样。一个[前摄器](../前摄器/)可以直接契合那个模型，而不必模拟就绪状态。
- 你需要用上每一个核心来处理请求。一个单独的反应器只使用一个核心；每个核心运行一个反应器，或者用[领导者-追随者](../领导者-追随者/)让好几个线程共享一个反应器。
- 连接的数量很少，而每一条都做繁重的、顺序的工作。每条连接一个线程更易于编写和调试。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个线程服务数千条大部分时间都处于空闲状态的连接 | 任何缓慢的或阻塞的处理器都会让每一条连接停滞 |
| 处理器之间共享的状态不需要锁 | 只使用一个核心，除非你运行好几个反应器 |
| 通用的分派与应用程序服务之间的清晰分离 | 处理器必须被编写为保存不完整输入的非阻塞状态机 |
| 处理器可以在运行时被注册和移除 | 控制流被反转了，在调试器中更难追踪 |
| 可预测的、低的每事件开销 | 公平性取决于处理器在每一次调用中只做有限量的工作 |

核心矛盾在于可扩展性与它所要求的纪律之间。反应器之所以能够扩展，是因为它从不在任何一个客户端上等待，而只有当没有任何处理器会等待时，它才能保持正确。处理器之内的每一个库调用都必须被检查是否有隐藏的阻塞。当对某些工作而言这种纪律代价太高时，把那些工作推到一个单独的层，而不是放宽这条规则。

## 实现要点

- **一直读取直到套接字会阻塞，然后返回。** 对于边缘触发的多路分解器（`EPOLLET`），提前停止意味着你可能不会再收到通知。示例会不断调用 `socket.read()` 直到它返回 `null`。
- **为每一条连接保存不完整的输入。** 字节以任意的块到达；一条命令可能会被拆分到两个事件中。
- **为每一次分派的工作量设定上限。** 一个发送巨大突发的客户端不应当让其他客户端饥饿。处理有限数量的命令，然后让出给循环。
- **也要处理写入。** 为了简洁，示例忽略了 `socket.write` 上的反压。一个生产环境的处理器会关注写就绪状态（在 Node 中是 `'drain'` 事件），并在输出缓冲区已满时停止读取。
- **小心地移除处理器。** 一个处理器可能在针对它的事件仍然处于当前批次中时被移除；反应器必须跳过它们，就像 `run` 所做的那样。
- **定时器属于反应器。** 真正的反应器也管理超时，根据最近的定时器计算多路分解器的等待时间。
- **在没有套接字的情况下测试处理器。** 从一个返回脚本化数据块（包括被拆分的和被合并的行）的伪套接字向 `handleInput` 输入数据。

## 已知应用

- Node.js 和 libuv，其中事件循环用 `epoll`、`kqueue` 或事件端口进行轮询，并把 JavaScript 回调作为处理器来运行。
- Nginx，它运行少量的工作者进程，每一个都有它自己的事件循环。
- Redis，它通过一个构建在它自己的小型事件库之上的单线程事件循环来服务客户端。
- Netty 和 Java NIO 的 `Selector`，其中由反应器线程组成的事件循环组向通道处理器进行分派。
- Python 的 `asyncio` 和 Twisted 框架，在 Twisted 中，它的中心循环对象的名字就叫 reactor（反应器）。
- ACE C++ 框架，它的 `ACE_Reactor` 是来自 Schmidt 工作的参考实现。

## 相关模式

- [前摄器](../前摄器/)：基于完成的对应物；操作系统执行 I/O 并在它完成时发出通知，而不是在它可以开始时发出通知。
- [接受者-连接者](../接受者-连接者/)：把建立连接与服务连接分离开来；上面的接受者是一个简单的实例。
- [事件循环](../事件循环/)：反应器围绕其构建的运行时机制。
- [半同步-半异步](../半同步-半异步/)：把一个反应器用作它的异步层，并把繁重的工作交给线程。
- [领导者-追随者](../领导者-追随者/)：让好几个线程轮流运行一个反应器的多路分解器。
- [观察者模式](../观察者模式/)：处理器订阅事件，不过一个反应器会把每一个事件分派给恰好一个处理器，并且拥有等待。
- [命令模式](../命令模式/)：每一个已注册的处理器实际上都是一个绑定到一个句柄的命令。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/> 第 3 章介绍了反应器。
- Douglas C. Schmidt，“Reactor: An Object Behavioral Pattern for Demultiplexing and Dispatching Handles for Synchronous Events”，载于 *Pattern Languages of Program Design*，James Coplien 和 Douglas C. Schmidt（编），Addison-Wesley，1995 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/reactor-siemens.pdf>
- Douglas C. Schmidt 和 Stephen D. Huston，*C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*，Addison-Wesley，2002 年。
- Dan Kegel，“The C10K problem”。<http://www.kegel.com/c10k.html>
- libuv 文档，“Design overview”。<https://docs.libuv.org/en/v1.x/design.html>
- Oracle，Java SE 21 API，“Selector”。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/nio/channels/Selector.html>
- Node.js，“The Node.js Event Loop”。<https://nodejs.org/en/learn/asynchronous-work/event-loop-timers-and-nexttick>
- Wikipedia，“Reactor pattern”。<https://en.wikipedia.org/wiki/Reactor_pattern>
