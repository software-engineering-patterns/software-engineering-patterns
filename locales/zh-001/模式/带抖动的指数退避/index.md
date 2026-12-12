---
title: 带抖动的指数退避
slug: 带抖动的指数退避
category: resilience
kind: pattern
summary: 在连续的重试之间等待指数级增长的时间，并以一个最大值为上限，同时把每一次等待随机化，使一起失败的客户端不会一起重试。
aliases:
  - 随机化指数退避
  - 全抖动
  - 去相关抖动
  - Randomized exponential backoff
  - Full jitter
  - Decorrelated jitter
tags:
  - fault-tolerance
  - distributed-systems
  - retries
  - contention
related:
  - 重试
  - 重试风暴
  - 断路器
  - 超时
  - 节流
  - 限流
  - 减载
---
# 带抖动的指数退避

## 概要

带抖动的指数退避是重试的延迟时间表：每一次等待都是从一个随着每一次失败的尝试而翻倍（直到一个上限）的范围中随机抽取的。指数增长会迅速减少一个正在挣扎的依赖上的负载，而随机性会把来自许多客户端的重试在时间上分散开来，使它们不再发生碰撞。它是“在重试之前我应该等待多久？”这个问题的默认答案。

## 别名

随机化指数退避（Randomized exponential backoff）。常见的变体以它们的抖动策略命名：全抖动（full jitter）、均等抖动（equal jitter）和去相关抖动（decorrelated jitter）。

## 意图

把重试间隔开来，使总的重试流量在一个依赖陷入麻烦时迅速下降，并让在同一时刻失败的客户端失去同步，使恢复不会被一波同时发生的重试所破坏。

## 问题

一支由 2,000 台送货追踪设备组成的设备群向你的摄取 API 发送位置更新。在 14:02，API 的数据库进行了故障转移，在四秒钟内每一个请求都失败了。每一台设备都在同样的几百毫秒之内看到了它的失败。

如果设备在一个固定的一秒钟延迟之后进行重试，所有 2,000 台都会在 14:02:01 重试，然后在 14:02:02 再次重试，每一次都是一个尖锐的峰值。当数据库在 14:02:04 恢复时，迎接它的是在正常流量之上的 2,000 个同时发生的请求，而它冷的缓存和空的连接池不堪重负。失败重新开始，而峰值会重复出现。

普通的[指数退避](https://en.wikipedia.org/wiki/Exponential_backoff)（等待 1、2、4、8 秒）减少了重试的次数，但它并不能解决峰值问题。设备是一起失败的，所以它们会一起翻倍，而每一波重试仍然会作为一次同步的突发到达。这是[惊群问题](https://en.wikipedia.org/wiki/Thundering_herd_problem)的一种形式：许多等待者在同一个瞬间被唤醒，争夺同一个资源。

你需要的是一个既会退避、又会分散的时间表。

## 背景与制约因素

- **失败是相关的。** 正在重试的客户端出于同样的原因在同一时间失败，所以它们的时钟是对齐的。
- **恢复是脆弱的。** 一个从中断中恢复回来的服务有着冷的缓存、正在重新连接的客户端以及一批积压的工作。一次同步的突发可能会再次把它击倒。
- **调用者希望低延迟。** 长时间的等待让重试流量保持在低水平，但会让每一个用户都等待；短时间的等待对用户友好，而对依赖不友好。
- **重要的是总的工作量，而不仅仅是峰值负载。** 一个完美地分散了重试、却让它们的次数翻倍的抖动并不是一种胜利。
- **无限制的增长是无用的。** 一个在十次尝试之后增长到 17 分钟的延迟已经不再是一次重试；它是多了几个步骤的放弃。
- **服务器有时知道得更多。** 一个 `Retry-After` 头或一个限流响应携带着客户端应当使用的信息。

## 解决方案

分两步计算每一次重试的延迟。

1. **指数上限。** 对于第 *n* 次重试（从 0 开始），上限是 `min(cap, base * 2^n)`。基数是一个小的延迟，例如 100 毫秒；cap 把等待限制在诸如 10 或 20 秒之类的值。
2. **抖动。** 在上限之下随机地抽取实际的延迟。常见的选择有：
   - **全抖动**：`random(0, ceiling)`。简单，并且在 Marc Brooker 的模拟中，对于存在竞争的客户端，它使用的总工作量最少。
   - **均等抖动**：`ceiling / 2 + random(0, ceiling / 2)`。保证了某个最小的等待时间，但在同样的模拟中，它比全抖动做了稍多的工作，并且花费的时间明显更长。
   - **去相关抖动**：`min(cap, random(base, previousDelay * 3))`。每一次延迟取决于上一次延迟，而不是尝试序号，这能很好地把客户端分散开来，并且在没有追踪尝试次数时也能自然地工作。

参与者有：

- **退避时间表**：一个从尝试序号（对于去相关抖动，还有上一次的延迟）到一个延迟的纯函数。
- **随机源**：可注入的，使测试可以是确定性的。
- **重试循环**：询问时间表要等待多久的[重试](../重试/)策略。
- **服务器提示**：一个可选的 `Retry-After` 值，它为延迟设定了一个下限。

退避只回答“要多久？”它并不回答“我到底应不应该重试？”或者“要重试多少次？”那些问题属于重试策略，而对于持续的失败，则属于一个[断路器](../断路器/)。

## 结构

```mermaid
flowchart LR
    F[Attempt n failed] --> E["ceiling = min(cap, base * 2^n)"]
    E --> J{Jitter strategy}
    J -->|full| FJ["delay = random(0, ceiling)"]
    J -->|equal| EJ["delay = ceiling/2 + random(0, ceiling/2)"]
    J -->|decorrelated| DJ["delay = min(cap, random(base, prev * 3))"]
    FJ --> H["delay = max(delay, Retry-After)"]
    EJ --> H
    DJ --> H
    H --> W[Sleep, then attempt n + 1]
```

一次失败的尝试会产生一个指数上限。抖动策略在它之下挑选一个随机的点。如果存在一个服务器提示，它会把延迟提高到至少是服务器所要求的值。重试循环休眠，然后再试一次。使用全抖动时，在同一个瞬间失败的 2,000 个客户端会把它们的第一次重试均匀地分散到第一个上限之上，把第二次重试分散到它的两倍之上，依此类推，所以到达服务器的速率会平滑地下降，而不是一波一波地到达。

## 示例

下面的时间表是纯函数，这让它们极其容易测试和替换。

```typescript
export interface BackoffOptions {
  baseMs: number;
  capMs: number;
  random?: () => number; // returns [0, 1)
}

export interface BackoffSchedule {
  nextDelayMs(attempt: number): number; // attempt is 0 for the first retry
  reset(): void;
}

export function fullJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const ceiling = Math.min(capMs, baseMs * 2 ** attempt);
      return Math.floor(random() * ceiling);
    },
    reset() {},
  };
}

export function equalJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  return {
    nextDelayMs(attempt) {
      const half = Math.min(capMs, baseMs * 2 ** attempt) / 2;
      return Math.floor(half + random() * half);
    },
    reset() {},
  };
}

export function decorrelatedJitter({ baseMs, capMs, random = Math.random }: BackoffOptions): BackoffSchedule {
  let previous = baseMs;
  return {
    nextDelayMs() {
      const upper = previous * 3;
      previous = Math.min(capMs, Math.floor(baseMs + random() * (upper - baseMs)));
      return previous;
    },
    reset() {
      previous = baseMs;
    },
  };
}
```

在这里，一台追踪设备上传一批位置信号。它使用全抖动，遵守带有 `Retry-After` 的 `429` 和 `503` 响应，并在六次尝试之后放弃，使这一批数据可以保留在磁盘上，留待下一个上传周期。

```typescript
interface LocationPing {
  deviceId: string;
  latitude: number;
  longitude: number;
  recordedAt: string;
}

class UploadError extends Error {
  constructor(public readonly status: number, public readonly retryAfterMs = 0) {
    super(`upload failed with HTTP ${status}`);
  }
}

const RETRYABLE = new Set([429, 500, 502, 503, 504]);
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function postBatch(batchId: string, pings: LocationPing[]): Promise<void> {
  const response = await fetch("https://ingest.example.com/v2/pings", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": batchId },
    body: JSON.stringify(pings),
    signal: AbortSignal.timeout(3_000),
  });
  if (!response.ok) {
    const retryAfterSeconds = Number(response.headers.get("retry-after") ?? "0");
    throw new UploadError(response.status, Number.isFinite(retryAfterSeconds) ? retryAfterSeconds * 1000 : 0);
  }
}

export async function uploadPings(batchId: string, pings: LocationPing[]): Promise<boolean> {
  const backoff = fullJitter({ baseMs: 200, capMs: 20_000 });
  const maxAttempts = 6;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      await postBatch(batchId, pings);
      return true;
    } catch (error) {
      const transient =
        (error instanceof UploadError && RETRYABLE.has(error.status)) ||
        error instanceof TypeError ||
        (error instanceof DOMException && error.name === "TimeoutError");
      if (!transient || attempt === maxAttempts - 1) {
        console.warn(`batch ${batchId} deferred after ${attempt + 1} attempts`, error);
        return false;
      }
      const hinted = error instanceof UploadError ? error.retryAfterMs : 0;
      await sleep(Math.max(backoff.nextDelayMs(attempt), hinted));
    }
  }
  return false;
}
```

批次 ID 同时也充当一个幂等键，所以在一次超时之后进行的重试无法重复计算信号。返回 `false` 而不是抛出异常，对一台设备来说是一个深思熟虑的选择：这一批数据会留在本地存储中，并随着下一次预定的上传一起发送，而这本身就是一种天然形式的抖动。

一个测试可以固定随机源，以精确地检查时间表：

```typescript
const schedule = fullJitter({ baseMs: 100, capMs: 1_000, random: () => 0.5 });
console.assert(schedule.nextDelayMs(0) === 50);
console.assert(schedule.nextDelayMs(3) === 400);
console.assert(schedule.nextDelayMs(10) === 500); // capped at 1,000, then halved
```

## 何时使用

- 任何针对一个共享的远程依赖的重试循环：HTTP API、数据库、队列、对象存储。
- 许多客户端（设备、Pod、无服务器函数）可能在同一时刻失败，否则就会步调一致地进行重试。
- 乐观并发循环，例如比较并设置或条件写入，在那里相互竞争的写入者会不断地发生碰撞。
- 长连接（WebSocket、消息代理、数据库）的重新连接循环，尤其是在一次服务器重启同时断开了所有人之后。
- 在服务器没有给出估计时，轮询一个异步作业的完成情况。

## 何时不使用

- 不可重试的错误。没有任何时间表能让一个 `400 Bad Request` 成功。
- 一个单一的客户端与一个没有竞争的专用资源对话，在那里普通的有上限的指数退避就足够了，而抖动不会增加任何东西。
- 有着紧迫截止时间的交互式请求。两次快速的尝试，或者一个[回退](../回退/)，胜过一次用户永远看不到它完成的 20 秒退避。
- 当服务器确切地告诉你何时再来时。把 `Retry-After` 作为下限来遵守，而不是在它之下发明你自己的时间表。
- 作为对服务器的保护。退避是合作性的；行为不端或恶意的客户端会忽略它，所以服务器仍然需要[限流](../限流/)或[减载](../减载/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在持续的失败期间迅速减少重试流量 | 增加了那些确实被重试的请求的延迟 |
| 打破了一起失败的客户端之间的同步 | 随机性让单个请求的时间更难推理 |
| 与固定的或没有抖动的时间表相比，减少了总的工作量 | 需要调优：基数和上限取决于依赖的恢复时间 |
| 纯粹的、微小的，用一个注入的随机源很容易测试 | 依赖于客户端的合作；不提供服务器端的保证 |
| 同样适用于重试、重新连接和竞争循环 | 除非对重试进行度量，否则长的上限可能会掩盖中断 |

核心矛盾在于这个请求的延迟与共享依赖上的负载之间。短时间的等待帮助单个调用者；长时间的、分散的等待帮助其他所有人。随着失败持续下去，指数增长会向依赖一方倾斜，而这是正确的：一个故障持续得越久，下一次快速重试成功的可能性就越小。抖动付出了一点预期的延迟，换来了峰值负载的大幅降低。让基数保持很小，使一次偶发的抖动几乎立即就会被重试，并把上限设置为大致你预期一次故障转移所需的时间。

## 实现要点

- **优先使用全抖动或去相关抖动。** Brooker 的比较发现，没有抖动的指数退避做的工作最多，而全抖动和去相关抖动都做得好得多。均等抖动介于两者之间。
- **为延迟和尝试次数设置上限。** 上限阻止等待增长到荒谬的程度；尝试次数限制（或一个经过时间预算）决定何时放弃。
- **避免溢出。** 在有着固定宽度整数的语言中，`base * 2^n` 会在几十次尝试之后溢出；先对尝试序号进行钳制。在 JavaScript 中，它会增长到 `Infinity`，而 `Math.min` 可以处理它，但钳制仍然能让意图更清晰。
- **使用一个足够好的随机源。** 对于抖动来说，`Math.random` 就可以了。不要为每一个客户端设置相同的种子，否则你会重新引入同步。
- **与一个重试预算结合起来。** 退避会让每一个客户端变慢；一个预算或令牌桶会限制整个客户端进程中的重试，而这在依赖完全宕机时很重要。
- **也对定时的工作加入抖动。** 在整点触发的定时任务、缓存过期和令牌刷新会造成同样的惊群。添加一个随机的偏移。
- **历史。** 随机化的退避可以追溯到共享介质的网络：Metcalfe 和 Boggs 的以太网设计以及后来 IEEE 802.3 中的二进制指数退避，都从一个在每一次碰撞之后翻倍的范围中挑选随机的重传时隙。

## 已知应用

- AWS SDK 在它们的标准和自适应重试模式中使用带抖动的指数退避。
- Google Cloud 客户端库以及 Cloud Storage 的重试策略记录了带抖动的截断指数退避。
- gRPC 的重试策略根据 `initialBackoff`、`maxBackoff` 和 `backoffMultiplier` 计算随机化的指数退避。
- Polly 的重试策略提供了带有一个抖动选项的指数退避，它基于去相关抖动。
- 以太网的带冲突检测的载波侦听多路访问（CSMA/CD）使用带有随机时隙选择的截断二进制指数退避。

## 相关模式

- [重试](../重试/)：决定是否以及多频繁地进行重试；这个模式决定要等待多久。
- [重试风暴](../重试风暴/)：抖动和退避帮助防止的反模式。
- [断路器](../断路器/)：当一次失败持续存在时完全停止重试。
- [超时](../超时/)：为每一次尝试设定边界，使退避循环保持前进。
- [节流](../节流/)：服务器一侧的行为，常常是一个带有 `Retry-After` 的 `429`，客户端应当针对它进行退避。
- [限流](../限流/)：对不会自愿退避的客户端强制执行限制。
- [减载](../减载/)：当客户端的退避不够时，服务器自己的防御。

## 参考文献与延伸阅读

- Marc Brooker，“Exponential Backoff And Jitter”，AWS Architecture 博客，2015 年。<https://aws.amazon.com/blogs/architecture/exponential-backoff-and-jitter/>
- Marc Brooker，“Timeouts, retries, and backoff with jitter”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/timeouts-retries-and-backoff-with-jitter/>
- Robert M. Metcalfe 和 David R. Boggs，“Ethernet: Distributed Packet Switching for Local Computer Networks”，*Communications of the ACM* 19(7)，1976 年。<https://doi.org/10.1145/360248.360253>
- Microsoft，“Retry pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/retry>
- Google Cloud，“Retry strategy”，Cloud Storage 文档。<https://cloud.google.com/storage/docs/retry-strategy>
- AWS，“Retry behavior”，AWS SDKs and Tools Reference Guide。<https://docs.aws.amazon.com/sdkref/latest/guide/feature-retry-behavior.html>
- gRPC，“Retry”指南。<https://grpc.io/docs/guides/retry/>
- Polly 文档，“Retry resilience strategy”。<https://www.pollydocs.org/strategies/retry.html>
- Wikipedia，“Exponential backoff”。<https://en.wikipedia.org/wiki/Exponential_backoff>
