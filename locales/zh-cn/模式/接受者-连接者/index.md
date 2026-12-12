---
title: 接受者-连接者
slug: 接受者-连接者
category: concurrency
kind: pattern
summary: 把建立和初始化网络连接与在连接之上完成的工作分离开来，用一个接受者处理被动连接，用一个连接者处理主动连接，并为两者使用同样的服务处理器。
aliases: []
tags:
  - posa2
  - networking
  - connection-management
  - event-handling
related:
  - 反应器
  - 前摄器
  - 半同步-半异步
  - 组件配置器模式
  - 工厂方法模式
  - 重试
  - 带抖动的指数退避
  - 握手
---
# 接受者-连接者

## 概要

接受者-连接者把网络代码拆分为两类对象：建立连接的对象和使用连接的对象。一个*接受者*被动地等待对端进行连接，一个*连接者*主动地连接到对端，而两者都把每一条新连接交给一个新创建的、运行应用协议的*服务处理器*。服务处理器永远不知道、也不在乎是哪一方打开了连接。

## 意图

把连接建立和服务初始化中的主动与被动角色，与连接存在之后服务所执行的处理解耦。这让你可以改变连接的建立方式（方向、传输、超时、重试策略、加密）而不触及协议代码，也可以添加新的服务而不重写连接代码。

## 问题

设想一家连锁五金店的一个区域库存中心。每家门店中的销售点终端通过 [TCP](https://en.wikipedia.org/wiki/Transmission_Control_Protocol) 连接*到*中心，并在它们卖出商品时流式发送库存变化。中心也向外连接到两个供应商仓库，它们的系统位于只允许来自中心的出站流量的防火墙之后。一旦连接上，两种链路使用的都是完全相同的面向行的协议：一条问候消息，然后是库存更新，每一条都会被确认。

第一个实现是自然生长出来的。接受门店连接的服务器回调配置套接字，发送问候，解析传入的行，更新库存，并记录断开连接。供应商客户端是后来由另一个人编写的，他把解析代码复制到了 `connect` 回调中，做了些调整，并在中间加入了重试逻辑。现在有两份已经发生了偏离的协议副本：供应商一侧没有正确地处理被拆分的行，而只有门店一侧会校验消息。添加 TLS 意味着要修改两处。为解析器编写一个单元测试意味着要打开一个真正的套接字。

根本的混乱在于，三个不相关的关注点存在于同样的函数中：*谁发起连接*，*连接如何被准备*（套接字选项、握手、加密），以及一旦它准备好之后*两个对端彼此说些什么*。前两者因为运维的原因而变化；第三者因为业务的原因而变化。

## 背景与制约因素

- **连接角色是不对称的，服务则不是。** 一方监听而另一方拨号，但在握手之后，两者都是交换消息的对端。
- **连接建立有它自己的复杂性。** 绑定、监听、超时、带退避的重试、保活以及 TLS 握手，都应当有一个经过良好测试的归宿。
- **服务与连接逻辑因为不同的原因而变化。** 新的消息类型每月都会出现；防火墙规则和传输每年都会变化。
- **部署拓扑会变化。** 一个昨天还在接受连接的服务，可能在明天当一个对端移到一个防火墙或 NAT 之后时需要向外拨号。
- **许多连接会同时建立。** 一个中心可能需要在启动时并行地连接到数百个对端，而不在每一次握手上阻塞。
- **额外的层是有代价的。** 每一个抽象都会给本来就难以调试的代码增加间接性。

## 解决方案

引入三个角色，并让它们严格地分开：

- **服务处理器**：在一条已经建立、已经配置好的连接之上实现应用协议的一端。它有一个在连接就绪后被调用一次的 `open` 钩子，此后它会读取、写入，并最终关闭。
- **接受者**：一个工厂，它被动地在一个端点上监听，接受每一条传入的连接，准备它，创建一个服务处理器，并通过调用 `open` 激活它。然后它回去继续监听。
- **连接者**：一个工厂，它同步或异步地主动连接到一个远程端点，等待连接完成（带有一个超时），准备它，创建一个服务处理器，并激活它。失败的尝试在这里被报告或重试，而绝不在处理器中。
- **分派器**：通知接受者有传入连接、通知连接者有已完成连接的[反应器](../反应器/)或[前摄器](../前摄器/)。在许多运行时中，这就是网络库之下的事件循环。
- **传输端点**：接受者和连接者创建并传给处理器的套接字或类似的句柄。

两个工厂都接受一个处理器工厂，它是函数形式的[工厂方法模式](../工厂方法模式/)，所以同样的接受者和连接者可以创建任何种类的服务。连接的初始化在处理器看到它之前就已经完全完成了，所以一个处理器可以假定套接字已经连接好、配置好，并且在需要时已经加密。

## 结构

```mermaid
classDiagram
    class ServiceHandler {
        <<interface>>
        +open(socket)
    }
    class Acceptor {
        -makeHandler: HandlerFactory
        +listen(port)
        -activate(socket)
    }
    class Connector {
        -makeHandler: HandlerFactory
        +connect(peer) Promise~ServiceHandler~
    }
    class StockSyncHandler {
        +open(socket)
    }
    class Dispatcher {
        <<event loop>>
    }
    Acceptor ..> ServiceHandler : creates and opens
    Connector ..> ServiceHandler : creates and opens
    ServiceHandler <|.. StockSyncHandler
    Acceptor --> Dispatcher : notified of new connections
    Connector --> Dispatcher : notified of completed connects
```

接受者和连接者依赖于分派器获取事件，并依赖于处理器接口进行激活，但从不依赖于一个具体的协议。`StockSyncHandler` 不依赖于任何一个工厂。在中心上，接受者为门店终端创建处理器，而连接者为供应商仓库创建处理器，两者最终都成为在一个就绪的套接字上通信的、完全相同的 `StockSyncHandler` 对象。

## 示例

示例使用 Node.js 的 `net` 模块。服务处理器实现库存协议，除此之外什么也不做：

```typescript
import net from "node:net";

export interface PeerAddress {
  host: string;
  port: number;
}

export interface ServiceHandler {
  open(socket: net.Socket): void;
}

export type HandlerFactory = (peer: PeerAddress) => ServiceHandler;

interface StockUpdate {
  type: "stock";
  seq: number;
  warehouse: string;
  sku: string;
  onHand: number;
}

function isStockUpdate(value: unknown): value is StockUpdate {
  const m = value as Partial<StockUpdate> | null;
  return (
    m?.type === "stock" && Number.isInteger(m.seq) && typeof m.warehouse === "string" &&
    typeof m.sku === "string" && Number.isInteger(m.onHand)
  );
}

export class StockLedger {
  private readonly levels = new Map<string, number>();
  constructor(readonly nodeId: string) {}

  apply(update: StockUpdate): void {
    this.levels.set(`${update.warehouse}:${update.sku}`, update.onHand);
  }

  level(warehouse: string, sku: string): number | undefined {
    return this.levels.get(`${warehouse}:${sku}`);
  }
}

// One end of the protocol. Knows nothing about who dialed whom.
export class StockSyncHandler implements ServiceHandler {
  private pending = "";

  constructor(private readonly peer: PeerAddress, private readonly ledger: StockLedger) {}

  open(socket: net.Socket): void {
    socket.setEncoding("utf8");
    socket.on("data", (chunk: string) => this.receive(socket, chunk));
    socket.on("error", (error) => console.warn(`${this.label()}: ${error.message}`));
    socket.on("close", () => console.info(`${this.label()}: disconnected`));
    this.send(socket, { type: "hello", node: this.ledger.nodeId });
  }

  private receive(socket: net.Socket, chunk: string): void {
    this.pending += chunk;
    let newline = this.pending.indexOf("\n");
    while (newline >= 0) {
      const line = this.pending.slice(0, newline).trim();
      this.pending = this.pending.slice(newline + 1);
      if (line) this.handleLine(socket, line);
      newline = this.pending.indexOf("\n");
    }
  }

  private handleLine(socket: net.Socket, line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      socket.destroy(new Error("malformed frame"));
      return;
    }
    if (isStockUpdate(message)) {
      this.ledger.apply(message);
      this.send(socket, { type: "ack", seq: message.seq });
    }
  }

  private send(socket: net.Socket, message: object): void {
    socket.write(JSON.stringify(message) + "\n");
  }

  private label(): string {
    return `peer ${this.peer.host}:${this.peer.port}`;
  }
}
```

接受者和连接者掌管连接建立的每一个细节：套接字选项、超时以及激活的时机。

```typescript
function prepare(socket: net.Socket): void {
  socket.setNoDelay(true);
  socket.setKeepAlive(true, 30_000);
}

export class Acceptor {
  private server: net.Server | null = null;

  constructor(private readonly makeHandler: HandlerFactory) {}

  listen(port: number, host = "0.0.0.0"): Promise<void> {
    return new Promise((resolve, reject) => {
      const server = net.createServer((socket) => this.activate(socket));
      server.once("error", reject);
      server.listen(port, host, () => {
        server.off("error", reject);
        server.on("error", (error) => console.error(`acceptor on ${port}: ${error.message}`));
        this.server = server;
        resolve();
      });
    });
  }

  private activate(socket: net.Socket): void {
    prepare(socket);
    const peer = { host: socket.remoteAddress ?? "unknown", port: socket.remotePort ?? 0 };
    this.makeHandler(peer).open(socket);
  }

  close(): Promise<void> {
    return new Promise((resolve) => (this.server ? this.server.close(() => resolve()) : resolve()));
  }
}

export class Connector {
  constructor(
    private readonly makeHandler: HandlerFactory,
    private readonly timeoutMs = 5_000,
  ) {}

  connect(peer: PeerAddress): Promise<ServiceHandler> {
    return new Promise((resolve, reject) => {
      const socket = net.connect({ host: peer.host, port: peer.port });
      const timer = setTimeout(
        () => socket.destroy(new Error(`connect to ${peer.host}:${peer.port} timed out`)),
        this.timeoutMs,
      );
      const onError = (error: Error) => {
        clearTimeout(timer);
        reject(error);
      };
      socket.once("error", onError);
      socket.once("connect", () => {
        clearTimeout(timer);
        socket.off("error", onError);
        prepare(socket);
        const handler = this.makeHandler(peer);
        handler.open(socket);
        resolve(handler);
      });
    });
  }

  async connectWithRetry(peer: PeerAddress, attempts = 5, baseDelayMs = 500): Promise<ServiceHandler> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.connect(peer);
      } catch (error) {
        if (attempt >= attempts) throw error;
        const delay = Math.random() * baseDelayMs * 2 ** attempt; // full jitter
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
  }
}
```

连接中心只需要几行代码。一个处理器工厂为两个方向服务：

```typescript
const ledger = new StockLedger("hub-midwest-1");
const stockSync: HandlerFactory = (peer) => new StockSyncHandler(peer, ledger);

const acceptor = new Acceptor(stockSync);
await acceptor.listen(7400); // store terminals dial in

const connector = new Connector(stockSync, 3_000);
const suppliers: PeerAddress[] = [
  { host: "wh-columbus.supplier.example", port: 7400 },
  { host: "wh-memphis.supplier.example", port: 7400 },
];

// Connect to all suppliers in parallel; one slow handshake does not delay the others.
const outcomes = await Promise.allSettled(suppliers.map((peer) => connector.connectWithRetry(peer)));
outcomes.forEach((outcome, i) => {
  if (outcome.status === "rejected") console.error(`supplier ${suppliers[i]?.host} unreachable`, outcome.reason);
});
```

现在考虑那些过去令人头疼的变更。加密供应商链路意味着一个调用 `tls.connect` 并在 `secureConnect` 时激活处理器的 `TlsConnector`；因为 `tls.TLSSocket` 扩展了 `net.Socket`，`StockSyncHandler` 不受影响。一个移到防火墙之外并开始向内拨号的供应商完全不需要代码变更，只需从 `suppliers` 中移除一个条目。而协议可以通过用一个内存中的双工流的一端调用 `open` 来进行单元测试。

## 何时使用

- 一个服务必须既接受来自一些对端的连接，又发起到其他对端的连接，并且在两个方向上使用同样的协议。
- 连接建立并不简单：超时、重试、退避、套接字选项、TLS、认证握手或者代理穿越。
- 你需要并发地建立许多出站连接，例如一个在启动时连接到数百个对端的网关。
- 客户端和服务器的角色可能会随着部署拓扑、防火墙或 NAT 规则的变化而对调。
- 你希望协议处理器无需真正的套接字就可以测试，并且可以跨传输重用。
- 你正在构建一个框架或中间件层，在其中应用程序插入服务，而框架管理连接。

## 何时不使用

- 一个只向一个服务器建立一条连接的简单客户端。一次直接的 `connect` 调用加上一个函数会更清晰。
- 请求-响应式的 HTTP 服务，其中一个成熟的服务器框架已经掌管了接受连接；你的代码工作在请求的层面上，而不是连接的层面上。
- 诸如 UDP 之类的无连接协议，其中没有需要建立和初始化的连接。
- 短暂的脚本和工具，在其中单独的接受者、连接者和处理器三件套只是没有回报的繁文缛节。
- 当连接池才是真正的问题时。一个连接的[对象池模式](../对象池模式/)重用已建立的链路；接受者-连接者创建并初始化它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 协议代码只编写一次，无论哪一方发起都能工作 | 比一个普通的服务器回调有更多的类和间接性 |
| 连接策略（超时、重试、TLS）存在于一个经过测试的地方 | 处理器的生命周期现在被拆分到两个对象中，这让调试变得复杂 |
| 许多出站连接可以被并发地建立 | 错误报告要跨越一个边界：连接者失败了，处理器根本不存在 |
| 处理器易于用内存中的流进行单元测试 | 对于只有一条连接的程序，这种结构是过度设计 |
| 新的服务通过一个工厂插入到现有的接受者和连接者中 | 异步的连接逻辑很微妙（超时、迟到的完成、清理） |

核心矛盾在于分离与直接之间。一旦有了两个方向、两种传输或者两个团队，把连接建立保持在服务处理器之外就会得到回报。在那之前，它只是阅读代码时又多一跳需要跟踪。你需要这个模式的信号是重复：同样的协议解析代码既存在于一个 `listen` 调用旁边，也存在于一个 `connect` 调用旁边，或者重试逻辑缠绕在消息处理之中。

## 实现要点

- **在激活之前完成初始化。** 只有在连接已经完全建立并配置好之后，才调用处理器的 `open`。一个收到半打开的或尚未加密的套接字的处理器会违背这个模式的初衷。
- **处理迟到的完成。** 一次异步的连接可能在它的超时触发之后才完成。在超时时销毁套接字，就像示例所做的那样，使一个迟到的 `connect` 事件永远不会激活一个处理器。
- **在连接者中进行重试，并带有退避。** 使用[重试](../重试/)和[带抖动的指数退避](../带抖动的指数退避/)，使一个重启的中心不会步调一致地冲击每一个供应商。在一条连接断开之后，通过同一个连接者重新连接。
- **有意识地让握手成为协议或传输的一部分。** 一个应用级别的[握手](../握手/)步骤（问候消息）属于处理器；传输安全属于接受者或连接者。
- **控制接受者的反压。** 限制并发连接数（Node.js 中的 `server.maxConnections`），并在过载时暂停接受，而不是创建你无法服务的处理器。
- **单独选择并发模型。** 处理器可以在事件循环上运行，可以在一个[线程池](../线程池/)上运行，也可以各自在它自己的线程中运行。[半同步-半异步](../半同步-半异步/)是一种常见的组合：异步的接受和连接，同步的服务处理。
- **如果需要，在运行时配置服务。** [组件配置器模式](../组件配置器模式/)可以动态地加载和链接处理器工厂，就像经典的 `inetd` 超级服务器把端口映射到服务那样。

## 已知应用

- Unix 的 `inetd` 超级服务器在许多端口上监听，并在一条连接到达时启动为那个端口注册的服务；对于那些对监听一无所知的服务，它扮演着接受者的角色。
- ACE 框架提供了直接实现这个模式的 `ACE_Acceptor`、`ACE_Connector` 和 `ACE_Svc_Handler` 模板。
- TAO 实时 CORBA ORB 在它的 ORB 核心中使用接受者和连接者来建立客户端与服务器之间的连接。
- Java 网络框架 Netty 把 `ServerBootstrap`（接受）与 `Bootstrap`（连接）分离开来，而两者都在新的通道上安装同一种 `ChannelHandler` 流水线。

## 相关模式

- [反应器](../反应器/)：对驱动接受者和连接者的“连接到达”和“连接完成”事件进行多路分解。
- [前摄器](../前摄器/)：基于完成的替代分派器，其中接受和连接都是异步操作。
- [半同步-半异步](../半同步-半异步/)：常常与之组合，使连接建立是异步的而服务处理是同步的。
- [组件配置器模式](../组件配置器模式/)：配置一个接受者或连接者创建哪些服务处理器，而无需重新编译。
- [工厂方法模式](../工厂方法模式/)：传给接受者和连接者的处理器工厂就是函数形式的这个模式。
- [重试](../重试/)和[带抖动的指数退避](../带抖动的指数退避/)：当主动的连接尝试失败时，一个连接者所应用的策略。
- [握手](../握手/)：一个服务处理器在被激活之后执行的协议级别的问候。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。权威的目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt，“Acceptor-Connector: An Object Creational Pattern for Connecting and Initializing Communication Services”。一个更早的版本出现在 Robert Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1997 年。<https://www.dre.vanderbilt.edu/~schmidt/PDF/Acc-Con.pdf>
- Douglas C. Schmidt 和 Stephen D. Huston，*C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*，Addison-Wesley，2002 年。深入介绍了 ACE 的接受者-连接者框架。
- W. Richard Stevens、Bill Fenner 和 Andrew M. Rudoff，*UNIX Network Programming, Volume 1: The Sockets Networking API*，第 3 版，Addison-Wesley，2003 年。这个模式所包装的被动的 `listen`/`accept` 和主动的 `connect` 原语。
- Node.js 文档，“Net”。<https://nodejs.org/api/net.html>
- Adaptive Communication Environment（ACE）主页。<https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Wikipedia，“Berkeley sockets”。<https://en.wikipedia.org/wiki/Berkeley_sockets>
