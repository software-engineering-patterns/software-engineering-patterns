---
title: 异步完成令牌
slug: 异步完成令牌
category: concurrency
kind: pattern
summary: 在每一个异步请求中附带一个不透明的令牌，让服务把它与结果一起原样返回，并用它找到应当处理那次完成的确切状态和处理器。
aliases:
  - 主动多路分解
  - ACT
  - Active Demultiplexing
tags:
  - posa2
  - asynchronous-io
  - demultiplexing
  - request-response
related:
  - 前摄器
  - 关联标识符
  - future-与-promise
  - 返回地址
  - 异步请求-应答
  - 反应器
  - 请求-应答
---
# 异步完成令牌

## 概要

当一个客户端发出许多异步请求时，结果会在稍后以任意的顺序返回，并且常常是通过一个共享的回调或通道。异步完成令牌（ACT）是一个小的值，客户端把它附加到每一个请求上，而服务把它与结果一起原样交回。客户端选择这个令牌，使它可以直接引向那个请求的状态和处理器，这让处理每一次完成都变得廉价而明确。

## 别名

主动多路分解（Active Demultiplexing）、ACT。操作系统 API 用诸如“完成键”（completion key）、“用户数据”（user data）或“cookie”之类的名字指代同一个思想。

## 意图

让一个客户端高效地把一个异步操作的完成与启动它时的上下文关联起来，而无需服务理解那个上下文。

## 问题

一家在线商店在扣款之前，会用一个外部的欺诈评分服务筛查每一个订单。为了让结账保持快速，订单服务与评分服务保持着一条长期存在的、多路复用的连接，并在订单到达时发送请求，而不等待之前的应答。评分服务并行地运行它的模型，所以判定结果会乱序返回：一个简单的订单可能在 40 毫秒内被评分，而一个触发了设备指纹查询的订单需要 900 毫秒。

所有的判定结果都通过一个单独的“收到消息”回调到达。这个回调必须快速地回答一个问题：*这个判定结果是针对哪个订单的，接下来应当发生什么？*第一次尝试根据响应中回显的订单总额和卡指纹进行匹配，而在同一个客户的两个订单有着相同总额的那一天，它失效了。第二次尝试发送订单 ID，并在一个待处理订单的映射中查找它，这是有效的，但会把一个内部标识符泄漏给第三方，无法区分对同一个订单的两次筛查尝试（一次超时之后的重试），并且当第一次尝试的一个迟到的判定结果在第二次尝试已经得到应答之后到达时，它会悄无声息地失败。

客户端需要的是一个完全由它控制的值，这个值标识的是一次*尝试*，而不是一个业务实体，服务携带着它而不解释它，并且它能在常数时间内引向正确的延续。

## 背景与制约因素

- **完成与启动是解耦的。** 结果在一个不同的调用栈上到达，常常是通过一个共享的处理器，并且可能以不同的顺序到达。
- **每一个请求都有它自己的延续。** 客户端必须用正确的局部状态恢复正确的那一部分工作：订单、客户的会话、重试计数。
- **服务不应当知道客户端的内部细节。** 暴露内部标识符或数据结构会把服务与客户端耦合起来，并且可能会泄漏信息。
- **多路分解必须很快。** 一个繁忙的客户端每秒钟要处理数千次完成；搜索一个列表或者解析响应来识别它太慢也太脆弱了。
- **陈旧的完成会发生。** 超时、取消和重试意味着一个结果可能会为一个客户端已经放弃的请求而到达。
- **令牌会跨越一个边界。** 无论客户端发送的是什么，服务（或者一个攻击者）都可能会发回别的东西。

## 解决方案

在启动一个异步操作之前，客户端创建一个完成令牌，它标识了处理结果所需要的状态和动作。客户端把令牌与请求一起传递。服务把令牌与工作一起保存，从不解释它，并把它与结果一起原样返回。当完成到达时，客户端用令牌直接定位状态和动作，并运行它们。

参与者有：

- **服务**：提供异步操作，并承诺在每一次完成时返回令牌。
- **客户端（发起者）**：启动操作，为每一个操作创建一个令牌，并处理完成。
- **异步完成令牌**：一个对服务而言不透明的值。它可以是一个指针、一张表的一个索引、一个短字符串，或者一个带有完整性检查的结构化值。
- **完成处理器**：令牌所引向的客户端一侧的状态和动作。

令牌是一份契约中[不透明](https://en.wikipedia.org/wiki/Opaque_data_type)的那一半：客户端可以在其中放入任何东西，而服务除了把它交回之外不能对它做任何事。把它与[幂等键](../幂等键/)进行对比，服务*会*解释后者以检测重复；也与[异步请求-应答](../异步请求-应答/)的状态 URL 进行对比，后者由*服务*签发，供客户端轮询。一个 ACT 的流向是相反的：客户端为了它自己的利益而签发它。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant T as Completion table
    participant S as Service
    C->>T: register(handler for order A) returns token "3.7"
    C->>S: request(payload A, token "3.7")
    C->>T: register(handler for order B) returns token "4.2"
    C->>S: request(payload B, token "4.2")
    S-->>C: result(verdict B, token "4.2")
    C->>T: complete("4.2") runs handler for B
    S-->>C: result(verdict A, token "3.7")
    C->>T: complete("3.7") runs handler for A
```

客户端在发送每一个请求之前注册一个处理器，并得到一个令牌。服务先应答 B 再应答 A，但每一个响应都带着它的令牌，所以客户端唯一的接收路径会查找每一个令牌并运行正确的处理器。服务中没有任何东西依赖于令牌的含义。

## 示例

示例把每一个令牌编码为一个槽索引加上一个代数。索引提供了常数时间的查找，这正是“主动多路分解”的含义。代数让一个令牌只能使用一次，所以对一次已经超时的尝试的迟到应答，无法完成一个重用了同一个槽的更新的请求。

```typescript
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (outcome: Outcome<T>) => void;

interface Slot<T> {
  generation: number;
  handler: CompletionHandler<T> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class CompletionTable<T> {
  private readonly slots: Slot<T>[] = [];
  private readonly free: number[] = [];

  register(handler: CompletionHandler<T>, timeoutMs: number): string {
    const index = this.free.pop() ?? this.slots.push({ generation: 0, handler: null, timer: undefined }) - 1;
    const slot = this.slots[index]!;
    slot.generation++;
    slot.handler = handler;
    const token = `${index}.${slot.generation}`;
    slot.timer = setTimeout(
      () => this.complete(token, { ok: false, error: new Error(`no reply within ${timeoutMs} ms`) }),
      timeoutMs,
    );
    return token;
  }

  // Returns false for stale, duplicate, or malformed tokens.
  complete(token: string, outcome: Outcome<T>): boolean {
    const match = /^(\d+)\.(\d+)$/.exec(token);
    if (!match) return false;
    const slot = this.slots[Number(match[1])];
    if (!slot || slot.generation !== Number(match[2]) || !slot.handler) return false;

    const handler = slot.handler;
    slot.handler = null;
    clearTimeout(slot.timer);
    this.free.push(Number(match[1]));
    handler(outcome);
    return true;
  }

  get inFlight(): number {
    return this.slots.length - this.free.length;
  }
}
```

欺诈筛查客户端使用这张表。服务只看到令牌和评分负载；订单 ID 以及客户端所需要的其他一切都留在客户端一侧，被捕获在处理器中：

```typescript
interface ScoreRequest {
  clientToken: string; // opaque to the service, echoed back verbatim
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

interface ScoreResponse {
  clientToken: string;
  status: "scored" | "error";
  riskScore?: number; // 0..1
  reason?: string;
}

export interface ScoringChannel {
  send(request: ScoreRequest): void;
  onResponse(listener: (response: ScoreResponse) => void): void;
}

interface Order {
  id: string;
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

export type Verdict = { orderId: string; decision: "approve" | "review" | "decline"; riskScore: number };

export class FraudScreeningClient {
  private readonly pending = new CompletionTable<number>();

  constructor(private readonly channel: ScoringChannel, private readonly timeoutMs = 2_000) {
    channel.onResponse((response) => {
      const outcome: Outcome<number> =
        response.status === "scored" && typeof response.riskScore === "number"
          ? { ok: true, value: response.riskScore }
          : { ok: false, error: new Error(response.reason ?? "scoring failed") };
      if (!this.pending.complete(response.clientToken, outcome)) {
        console.warn(`ignored reply with stale or unknown token ${response.clientToken}`);
      }
    });
  }

  screen(order: Order): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      const token = this.pending.register((outcome) => {
        if (!outcome.ok) return reject(outcome.error);
        const riskScore = outcome.value;
        const decision = riskScore < 0.3 ? "approve" : riskScore < 0.8 ? "review" : "decline";
        resolve({ orderId: order.id, decision, riskScore });
      }, this.timeoutMs);

      this.channel.send({
        clientToken: token,
        amountCents: order.amountCents,
        currency: order.currency,
        cardFingerprint: order.cardFingerprint,
        ipAddress: order.ipAddress,
      });
    });
  }
}
```

为了在没有网络的情况下看到它的工作方式，下面是一个在随机延迟之后进行应答的内存中通道，所以应答会乱序返回：

```typescript
class SimulatedScoringService implements ScoringChannel {
  private listener: ((response: ScoreResponse) => void) | null = null;

  send(request: ScoreRequest): void {
    const riskScore = Math.min(1, request.amountCents / 200_000);
    setTimeout(
      () => this.listener?.({ clientToken: request.clientToken, status: "scored", riskScore }),
      Math.random() * 300,
    );
  }

  onResponse(listener: (response: ScoreResponse) => void): void {
    this.listener = listener;
  }
}

const client = new FraudScreeningClient(new SimulatedScoringService());
const orders: Order[] = [
  { id: "ord-1001", amountCents: 4_500, currency: "USD", cardFingerprint: "fp-a", ipAddress: "203.0.113.7" },
  { id: "ord-1002", amountCents: 95_000, currency: "USD", cardFingerprint: "fp-b", ipAddress: "198.51.100.4" },
  { id: "ord-1003", amountCents: 180_000, currency: "USD", cardFingerprint: "fp-c", ipAddress: "192.0.2.15" },
];

const verdicts = await Promise.all(orders.map((order) => client.screen(order)));
console.table(verdicts); // each verdict carries the right orderId, whatever the reply order
```

公共的 `screen` 方法返回一个 promise，这是大多数 TypeScript 调用方希望使用异步工作的方式。在 promise 之下，是 ACT 在进行多路分解。这种分层很常见：RPC 库中的[Future 与 Promise](../future-与-promise/)实现几乎总是保存着一张以服务器回显的请求 ID 为键的表。

## 何时使用

- 一个客户端发出许多并发的异步请求，并通过一个共享的回调、队列或连接接收完成。
- 完成可能会乱序到达，或者服务在一个单独的通道上多路复用许多请求。
- 每一次完成都必须恢复客户端的一份特定状态，而通过检查响应来找到那份状态会很慢或者有歧义。
- 你不希望服务依赖于或者看到你的内部标识符和数据结构。
- 迟到的或重复的完成是可能的，并且必须被安全地检测和忽略。
- 你正在设计一个异步 API，并希望调用方可以把它们自己的上下文附加到请求上。

## 何时不使用

- 每一个请求已经有了它自己专用的完成路径，例如在它自己的连接上每个 HTTP 请求一个 promise。运行时在为你进行多路分解。
- 操作同步地或严格按顺序完成，所以下一次完成总是属于最早的那个待处理请求。
- 标识符必须在许多系统之间都有意义，用于追踪、审计或消息路由。那是一个[关联标识符](../关联标识符/)，有好几方会读取它，而不是一个只有发起者才会解释的私有令牌。
- 服务需要解释这个值，例如为了对重试进行去重。使用一个[幂等键](../幂等键/)，并配以一份服务能够理解的契约。
- 服务是不可信的，而令牌会指向内存。绝不要让一个原始指针或未经检查的索引跨越一个信任边界。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 常数时间地查找完成状态，无需搜索或解析响应 | 客户端必须管理令牌的生命周期，包括超时和清理 |
| 服务对客户端的数据结构一无所知 | 一个有缺陷的或恶意的服务可能会返回错误的或伪造的令牌 |
| 小的令牌可以引向任意丰富的客户端状态 | 作为原始指针或索引的令牌如果不经校验是危险的 |
| 一次尝试，一个令牌：重试和迟到的应答是可以区分的 | 调试更困难，因为令牌在服务日志中毫无意义 |
| 适用于任何传输：系统调用、套接字、队列，甚至纸质表单 | 绑定到内存中状态的令牌无法在客户端重启之后存续 |

核心矛盾在于效率与安全之间。最快的令牌是一个直接指向处理器的指针，这是最初的 C 和 C++ 实现所使用的。它也是最危险的：如果服务破坏了它，或者一个应答在状态被释放之后才到达，客户端就会跟随一个悬空指针。示例中的代数计数器设计在保持常数时间查找的同时，让每一个令牌都只能使用一次并且可以检查。当服务位于你的信任边界之外时，更进一步，让令牌无法被猜测，或者对它们进行签名。

## 实现要点

- **根据信任边界选择一种表示。** 在一个进程之内或者与内核之间，一个指针或索引没有问题。跨越网络时，使用一个索引加代数、一个随机字符串或者一个签名的值，并在使用之前校验它。
- **让令牌只能使用一次。** 在完成被处理时移除或作废条目，使重复和迟到的应答被检测出来，而不是被错误地路由。
- **让每一个条目都会超时。** 一个从不应答的服务会永远地泄漏表条目。把每一次注册与一个超时配对，并把超时当作一次完成来对待。
- **把状态捕获在处理器中，而不是令牌中。** 让令牌保持很小，并让它引向一个持有订单、会话和重试计数的闭包或对象。
- **在每一条路径上释放资源。** 成功、错误、超时和取消都必须释放槽以及与操作相关联的任何缓冲区。
- **在两侧都记录令牌。** 即使服务不解释令牌，在两侧都记录它也让跨系统的调试成为可能。
- **测试乱序和丢失。** 一个乱序应答、应答两次、迟到应答或者从不应答的伪服务，能快速地发现大多数令牌处理的缺陷。

## 已知应用

- Windows I/O 完成端口返回一个每句柄的完成键，以及在操作开始时传入的 `OVERLAPPED` 指针；应用程序通常把 `OVERLAPPED` 结构嵌入到一个更大的每操作对象中。
- Linux io_uring 把一个 64 位的 `user_data` 字段从每一个提交队列条目带到它的完成队列条目，而 `epoll` 返回与每一个文件描述符一起注册的 `epoll_data` 值。
- JSON-RPC 2.0 要求服务器在它的响应中返回一个请求中由客户端选择的 `id`，这让客户端可以在一条连接上匹配应答。
- TAO CORBA ORB 把请求序列号用作 ACT，把一条多路复用连接上的应答路由到正在等待的客户端线程。
- 包裹承运商允许寄件人填写一个会在发票上返回的自由文本参考字段；这个模式的作者把它作为一个基于纸张的 ACT 加以引用。

## 相关模式

- [前摄器](../前摄器/)：一个前摄器中的完成事件使用 ACT 被路由到处理器。
- [关联标识符](../关联标识符/)：消息传递中的对应物；它也把应答与请求进行匹配，但通常是共享的，并且对好几个系统都有意义，而一个 ACT 对发起者而言是私有的。
- [Future 与 Promise](../future-与-promise/)：最常构建在一张 ACT 表之上的客户端一侧的抽象。
- [返回地址](../返回地址/)：告诉服务把应答发送到*哪里*；ACT 告诉客户端应答是*为了什么*。
- [异步请求-应答](../异步请求-应答/)：服务签发一个状态令牌供客户端轮询，这与 ACT 的方向相反。
- [反应器](../反应器/)：基于就绪的分派器也会在每一次注册中携带用户数据，这是 ACT 的一种简单形式。
- [请求-应答](../请求-应答/)：需要 ACT 或关联标识符的消息交换。

## 参考文献与延伸阅读

- Douglas C. Schmidt、Michael Stal、Hans Rohnert 和 Frank Buschmann，*Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*，Wiley，2000 年。权威的目录条目。<https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali、Tim Harrison 和 Douglas C. Schmidt，“Asynchronous Completion Token: An Object Behavioral Pattern for Efficient Asynchronous Event Handling”，载于 Robert Martin、Dirk Riehle 和 Frank Buschmann（编），*Pattern Languages of Program Design 3*，Addison-Wesley，1997 年。作者提供了一个更新的版本。<https://www.dre.vanderbilt.edu/~schmidt/PDF/ACT.pdf>
- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns*，Addison-Wesley，2003 年。参见“Correlation Identifier”。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Microsoft，“I/O Completion Ports”，Win32 文档。<https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Microsoft，“OVERLAPPED structure”，Win32 文档。<https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-overlapped>
- Linux man-pages，“io_uring(7)”。<https://man7.org/linux/man-pages/man7/io_uring.7.html>
- JSON-RPC 工作组，“JSON-RPC 2.0 Specification”。<https://www.jsonrpc.org/specification>
