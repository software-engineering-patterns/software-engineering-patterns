---
title: 握手
slug: 握手
category: resilience
kind: pattern
summary: 让一个服务器在客户端发送工作之前告诉它们自己是否能够接下这项工作，使调用者等待或转往别处，而不是蜂拥到一个繁忙的服务器上。
aliases:
  - 容量握手
  - 准入握手
  - Capacity Handshake
  - Admission Handshake
tags:
  - flow-control
  - overload
  - distributed-systems
  - stability
related:
  - 背压
  - 减载
  - 节流
  - 限流
  - 健康端点监控
  - 断路器
  - 基于队列的负载均衡
  - 重试
---
# 握手

## 概要

握手在客户端和服务器之间增加了一次简短的交换，在其中服务器会发出信号表明它是否准备好接收更多的工作。一个繁忙的服务器会廉价地说“现在不行”，在客户端已经为一个服务器会缓慢地处理或根本不会处理的请求投入资源之前。Michael Nygard 在 *Release It!* 中把它描述为一种稳定性模式，它让一个服务器可以通过与它的调用者合作来节流它自己的工作负载，从而保护自己。

## 别名

容量握手（Capacity Handshake）或准入握手（Admission Handshake）。协议中的[握手](https://en.wikipedia.org/wiki/Handshake_(computing))这个一般性的思想要古老得多：串行线路正是为了这个目的而使用硬件握手（RTS/CTS），使一个发送方不会让一个接收方溢出。

## 意图

给一个服务器一种尽早、廉价地拒绝或推迟工作的方式，并给客户端一个它们可以据以行动的可靠信号，使一个暂时饱和的服务器得到保全而不是被淹没，而调用者把时间花在那些真正能够帮助它们的服务器上。

## 问题

一个文档转换服务把上传的办公文件转换为 PDF。每一次转换都要使用大量的内存，所以每一个工作者可以安全地同时运行四次转换。一个由六个工作者组成的池位于一个以轮询方式分发请求的负载均衡器后面。

一位客户开始批量导入 3,000 份文档。负载均衡器兴高采烈地继续向每一个工作者发送上传，而不管它有多忙。每一次上传都是一个 20 MB 的文件。一个已经在运行四次转换的工作者接受了第五次上传，把它缓冲在内存中，排进队列，然后是第六次，然后是第十次。它的内存攀升，垃圾回收的停顿变得更长，转换变慢了，最终进程因为耗尽内存而被杀死，带走了它正在进行中的工作。负载均衡器把这个工作者标记为不健康，而它的那份流量落到了剩下的五个工作者身上，它们现在更忙了。

服务器没有办法在接收那 20 MB 之前说“我满了”。客户端也没有办法询问。唯一可用的信号是超时和崩溃，而它们到来得很晚，并且代价高昂。由于大多数服务使用 HTTP，所以并没有内建的握手：一个服务器只能在已经开始接收一个请求之后才拒绝它。

## 背景与制约因素

- **容量是有限的，并且会变化。** 一个服务器真实的容量取决于当前的工作、内存和依赖，而不仅仅取决于一个静态的配置。
- **迟到的拒绝是昂贵的。** 到一个服务器拒绝一个请求的时候，它已经接受了连接，读取了头，也许还有主体，并在上面花费了内存。
- **客户端常常有替代选择。** 另一个工作者、另一个区域，或者只是等待几秒钟，可能都没有问题，只要客户端知道就好。
- **额外的往返会耗费延迟。** 在每一个小请求之前进行一次握手，会让一个协议的交互次数翻倍。
- **信号可能是陈旧的。** 在服务器说“可以”与客户端发送工作之间，服务器可能会被填满。
- **客户端必须合作。** 只有当调用者尊重一个信号时，它才是有用的；一个不合作的客户端可以忽略它。

## 解决方案

给服务器一种表达就绪状态的廉价方式，并教会客户端去参考并尊重它。握手可以采取好几种形式，从最强到最弱：

- **显式预订。** 客户端请求一个槽位（“我可以发送一个 20 MB 的转换作业吗？”）。服务器授予一个短期的预订令牌，或者以一个重试提示拒绝。然后客户端带着令牌发送工作。
- **协议层面的协商。** HTTP 的 `Expect: 100-continue` 头让一个客户端只发送头，等待服务器的临时响应 `100 Continue`，并且只有在服务器同意时才发送主体。否则服务器可以在任何主体被传输之前以一个错误状态（例如 `503`）作出回复。
- **就绪信号。** 服务器通过一个就绪端点发布它的状态，负载均衡器和编排器会轮询这个端点，并在它饱和时把它从轮换中移除。
- **带有指引的拒绝。** 当它必须拒绝时，服务器会以 `503 Service Unavailable` 或 `429 Too Many Requests` 快速地作出响应，再加上一个告诉客户端何时再试的 `Retry-After` 头。

参与者有：

- **服务器（提供者）**：知道它自己的容量，并决定是否接受工作。
- **准入控制器**：位于服务器之内，追踪当前的负载和预订，并应答握手请求。
- **客户端（调用者）**：在发送昂贵的工作之前进行询问，并尊重拒绝和重试提示。
- **中间方**：读取就绪信号并据此进行路由的负载均衡器和编排器。

握手是一个合作性的契约。它并不能取代诸如[减载](../减载/)之类的服务器端防御，对于忽略信号的客户端，那些防御仍然必须存在。它的价值在于，行为良好的客户端会停止发送那些本会被卸载的工作，所以服务器需要卸载的更少。

## 结构

```mermaid
sequenceDiagram
    participant C as Import client
    participant W1 as Worker 1 (full)
    participant W2 as Worker 2
    C->>W1: POST /v1/slots {sizeBytes}
    W1-->>C: 503 Retry-After: 5
    C->>W2: POST /v1/slots {sizeBytes}
    W2-->>C: 201 {slotId, expiresInMs: 10000}
    C->>W2: PUT /v1/jobs/{slotId} (20 MB body)
    W2-->>C: 202 Accepted
    Note over W1: readiness probe returns 503 while full
```

客户端向工作者 1 请求一个槽位，而工作者 1 立即拒绝，并提示五秒钟之后再来。没有任何文件被上传，所以这次拒绝几乎没有花费任何代价。客户端尝试工作者 2，它授予了一个十秒钟之后过期的槽位，于是客户端带着槽位标识符把文档上传到那个工作者。与此同时，工作者 1 的就绪端点也报告“未就绪”，所以负载均衡器停止向它发送新的流量，直到它排空为止。

## 示例

服务器一侧保存着一个对正在运行的作业和未完成的预订进行计数的准入控制器。预订会过期，所以一个只询问而从不跟进的客户端无法把容量扣为人质。

```typescript
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

class AdmissionController {
  private running = 0;
  private readonly reservations = new Map<string, number>(); // slotId -> expiresAt

  constructor(private readonly maxConcurrent: number, private readonly reservationTtlMs: number) {}

  private purgeExpired(now: number): void {
    for (const [id, expiresAt] of this.reservations) if (expiresAt <= now) this.reservations.delete(id);
  }

  get committed(): number {
    this.purgeExpired(Date.now());
    return this.running + this.reservations.size;
  }

  reserve(): string | undefined {
    if (this.committed >= this.maxConcurrent) return undefined;
    const id = randomUUID();
    this.reservations.set(id, Date.now() + this.reservationTtlMs);
    return id;
  }

  /** Converts a reservation into a running job; false if it expired or never existed. */
  claim(slotId: string): boolean {
    this.purgeExpired(Date.now());
    if (!this.reservations.delete(slotId)) return false;
    this.running++;
    return true;
  }

  release(): void {
    this.running = Math.max(0, this.running - 1);
  }

  /** Rough wait estimate for Retry-After, in seconds. */
  retryAfterSeconds(averageJobSeconds: number): number {
    return Math.max(1, Math.ceil(averageJobSeconds / this.maxConcurrent));
  }
}

const admission = new AdmissionController(4, 10_000);

function refuse(res: ServerResponse, retryAfter: number): void {
  res.writeHead(503, { "retry-after": String(retryAfter), "content-type": "application/json" });
  res.end(JSON.stringify({ error: "at_capacity" }));
}

createServer(async (req: IncomingMessage, res: ServerResponse) => {
  const url = new URL(req.url ?? "/", "http://localhost");

  if (req.method === "GET" && url.pathname === "/health/ready") {
    const ready = admission.committed < 4;
    res.writeHead(ready ? 200 : 503).end(ready ? "ready" : "busy");
    return;
  }

  if (req.method === "POST" && url.pathname === "/v1/slots") {
    const slotId = admission.reserve();
    if (!slotId) return refuse(res, admission.retryAfterSeconds(12));
    res.writeHead(201, { "content-type": "application/json" });
    res.end(JSON.stringify({ slotId, expiresInMs: 10_000 }));
    return;
  }

  const job = url.pathname.match(/^\/v1\/jobs\/([0-9a-f-]{36})$/);
  if (req.method === "PUT" && job) {
    if (!admission.claim(job[1])) return refuse(res, 1); // stale or missing slot: ask again
    try {
      const document = await readBody(req, 50 * 1024 * 1024);
      const jobId = await enqueueConversion(document); // conversion runs elsewhere and calls release()
      res.writeHead(202, { "content-type": "application/json" });
      res.end(JSON.stringify({ jobId }));
    } catch (error) {
      admission.release();
      res.writeHead(400).end(String(error));
    }
    return;
  }

  res.writeHead(404).end();
}).listen(8080);

async function readBody(req: IncomingMessage, limit: number): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > limit) throw new Error("document too large");
    chunks.push(chunk as Buffer);
  }
  return Buffer.concat(chunks);
}

declare function enqueueConversion(document: Buffer): Promise<string>;
```

客户端在每一次上传之前进行握手。它以随机的顺序尝试工作者，在所有工作者都很忙时遵守 `Retry-After`，并在它自己的截止时间将被超出时放弃。

```typescript
interface SlotGrant { slotId: string; expiresInMs: number }

export class ConversionClient {
  constructor(private readonly workers: readonly string[]) {}

  async submit(document: ArrayBuffer, deadlineMs = 60_000): Promise<string> {
    const giveUpAt = Date.now() + deadlineMs;

    while (Date.now() < giveUpAt) {
      let shortestWaitSeconds = Number.POSITIVE_INFINITY;

      for (const worker of shuffle(this.workers)) {
        const handshake = await fetch(`${worker}/v1/slots`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ sizeBytes: document.byteLength }),
          signal: AbortSignal.timeout(500),
        }).catch(() => undefined); // unreachable worker: try the next

        if (handshake?.status === 201) {
          const { slotId } = (await handshake.json()) as SlotGrant;
          const upload = await fetch(`${worker}/v1/jobs/${slotId}`, {
            method: "PUT",
            body: document,
            signal: AbortSignal.timeout(30_000),
          });
          if (upload.status === 202) return ((await upload.json()) as { jobId: string }).jobId;
          if (upload.status !== 503) throw new Error(`upload to ${worker} failed: ${upload.status}`);
        }

        const retryAfter = Number(handshake?.headers.get("retry-after") ?? "1");
        shortestWaitSeconds = Math.min(shortestWaitSeconds, Number.isFinite(retryAfter) ? retryAfter : 1);
      }

      const waitMs = Math.min(shortestWaitSeconds * 1_000, giveUpAt - Date.now());
      if (waitMs <= 0) break;
      await new Promise((resolve) => setTimeout(resolve, waitMs * (0.8 + Math.random() * 0.4)));
    }
    throw new Error("all conversion workers are at capacity; try again later");
  }
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const client = new ConversionClient(["http://convert-1.internal:8080", "http://convert-2.internal:8080"]);
const report = await fetch("https://files.example.com/q3-report.docx");
const jobId = await client.submit(await report.arrayBuffer());
console.log(`queued conversion ${jobId}`);
```

预订只花费了一个小请求。作为交换，一个满了的工作者永远不会收到一个它无法处理的 20 MB 主体，客户端把它的上传分散到有空间的工作者上，而带有抖动的等待让许多客户端不会步调一致地进行重试。

## 何时使用

- 昂贵的请求，无论是负载大小还是处理代价，在那里一次迟到的拒绝会在双方浪费大量的工作。
- 有着硬性的、已知的并发限制的服务器：转换工作者、GPU 推理服务器、批处理器、受数据库连接数约束的服务。
- 由等价工作者组成的池，在那里如果第一个说不，客户端可以挑选另一个。
- 你同时控制着客户端和服务器的内部系统，因此可以保证合作。
- 通过反映真实饱和度的就绪端点与负载均衡器和编排器进行集成。

## 何时不使用

- 廉价的、小的请求，在那里握手的代价会与请求本身一样高。转而依赖快速的 `503` 或 `429` 响应。
- 有着可能会忽略信号的不可信客户端的公共 API。用[限流](../限流/)和[减载](../减载/)在服务器端强制执行限制；握手最多只能是建议性的。
- 有着连续流量的流式系统，在那里通过信用或需求信号实现的[背压](../背压/)比逐项协商更合适。
- 一次额外的往返就会打破预算的延迟关键路径。
- 当工作可以直接被持久地排队并稍后处理时；[基于队列的负载均衡](../基于队列的负载均衡/)无需协商就能把速率解耦。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 服务器在工作消耗资源之前廉价地拒绝它 | 每一个工作单元都多一次往返 |
| 客户端很快就能知道要等待还是转往别处 | 到工作到达时，信号可能已经陈旧了 |
| 保护繁忙的服务器，使它们可以排空和恢复 | 需要客户端的合作；流氓客户端会绕过它 |
| 给负载均衡器一个有意义的就绪信号 | 预订增加了必须正确过期的状态 |
| 重试提示会把重试在时间上分散开来 | 就绪状态的来回摆动可能会导致流量在服务器之间振荡 |

核心矛盾在于合作与强制执行之间。握手之所以有效，是因为双方都同意了一个协议，而它让一个服务器可以在昂贵的部分开始之前说不。但是任何信号都可能是陈旧的，而任何客户端都可以忽略它。把握手当作有礼貌的第一道防线，并在礼貌失效的时候继续在服务器上强制执行限制。

## 实现要点

- **让预订过期。** 一个被授予的槽位必须会超时，否则一个在握手与上传之间崩溃的客户端会泄漏容量。让 TTL 保持很短，几秒到几十秒。
- **在到达时重新检查。** 即使有一个预订，服务器也应当在工作到达时验证容量，并准备好拒绝。
- **谨慎对待就绪状态。** 就绪检查应当报告饱和，而不是下游依赖的失败。否则一个缓慢的数据库会一下子让每一个实例都退出轮换。
- **加入迟滞。** 比如说在 100% 容量时报告“未就绪”，并且只在低于 75% 时才再次报告“就绪”，使实例不会在轮换中进进出出地来回摆动。
- **带着抖动遵守 `Retry-After`。** 所有恰好在被提示的那一秒进行重试的客户端会制造一个新的尖峰。参见[重试](../重试/)和[带抖动的指数退避](../带抖动的指数退避/)。
- **考虑 `Expect: 100-continue`。** 对于 HTTP 上传，它无需一个单独的端点就能提供一种更轻量的握手，尽管代理和服务器的支持各不相同，所以要测试整条路径。
- **区分相邻的模式。** [节流](../节流/)限制一个消费者随着时间可以使用多少；[限流](../限流/)强制执行一个每客户端的请求速率；[背压](../背压/)通过一个流持续地传播容量信号；[减载](../减载/)在工作到达之后丢弃它。握手是在工作被发送之前那句显式的“我可以吗？”。
- **把它与一个断路器搭配使用。** 客户端上的一个[断路器](../断路器/)对失败作出反应；一次握手对容量作出反应。两者结合起来，覆盖了服务器坏掉了与服务器只是很忙这两种情况。

## 已知应用

- Michael Nygard 的 *Release It!* 把握手描述为一种稳定性模式，并建议把负载均衡器会参考的健康检查作为 HTTP 服务的一种实用形式。
- 在 RFC 9110 中定义的 HTTP `Expect: 100-continue` 机制让一个服务器可以在客户端发送它的主体之前拒绝一个请求。
- TCP 和 HTTP/2 在协议中内建了由接收方驱动的流量控制，用被通告的窗口限制一个发送方可以传输多少。
- Kubernetes 的就绪探针会在一个 Pod 报告它未就绪时把它从服务端点中移除。
- 串行通信的 RTS/CTS 硬件握手会在接收方的缓冲区满了时暂停一个发送方。

## 相关模式

- [背压](../背压/)：持续的、面向流的容量信号；握手则是按请求的、显式的。
- [减载](../减载/)：当客户端忽略握手时仍然必要的服务器端强制执行。
- [节流](../节流/)：随着时间限制资源的使用；一次握手询问的是此刻的容量。
- [限流](../限流/)：不管当前的服务器负载如何，都为每一个客户端强制执行一个固定的请求速率。
- [健康端点监控](../健康端点监控/)：就绪端点是一个服务器发布它的握手信号的一种方式。
- [断路器](../断路器/)：客户端一侧对失败的反应，补充了服务器的容量信号。
- [基于队列的负载均衡](../基于队列的负载均衡/)：一种在一个持久队列中吸收突发、而不是进行协商的替代方案。
- [重试](../重试/)：客户端应当如何根据 `Retry-After` 提示采取行动。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年，“Stability Patterns”一章，“Handshaking”一节。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- R. Fielding、M. Nottingham 和 J. Reschke（编），“HTTP Semantics”，RFC 9110，2022 年，关于 `Expect`、`503 Service Unavailable` 和 `Retry-After` 的各节。<https://www.rfc-editor.org/rfc/rfc9110>
- M. Nottingham 和 R. Fielding，“Additional HTTP Status Codes”，RFC 6585，2012 年，其中定义了 `429 Too Many Requests`。<https://www.rfc-editor.org/rfc/rfc6585>
- M. Thomson 和 C. Benfield（编），“HTTP/2”，RFC 9113，2022 年，关于流量控制的一节。<https://www.rfc-editor.org/rfc/rfc9113>
- Kubernetes 文档，“Configure Liveness, Readiness and Startup Probes”。<https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 21 章“Handling Overload”。<https://sre.google/sre-book/handling-overload/>
- Microsoft，“Throttling pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/throttling>
- Wikipedia，“Flow control (data)”。<https://en.wikipedia.org/wiki/Flow_control_(data)>
