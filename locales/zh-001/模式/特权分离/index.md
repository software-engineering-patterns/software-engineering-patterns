---
title: 特权分离
slug: 特权分离
category: security
kind: pattern
summary: 把一个程序拆分为一个只执行需要特权的操作的小的特权部分，以及一个处理不受信任输入的较大的无特权部分，两者通过一个狭窄的、经过验证的接口相连。
aliases:
  - Privsep
  - 特权监视器
  - 进程分离
  - Privileged Monitor
  - Process Separation
tags:
  - least-privilege
  - process-isolation
  - attack-surface
  - containment
related:
  - 最小权限原则
  - 权限分离
  - 沙箱
  - 完全仲裁
  - 机制经济性
  - 纵深防御
  - 基于能力的安全
  - 密钥管理
---
# 特权分离

## 概要

特权分离把一个程序划分为至少两个拥有不同权限的进程。一个小的、精心编写的特权进程（监视器）持有密钥、root 权限或敏感数据。一个较大的无特权进程（工作者）与外部世界交谈，并解析不受信任的输入。工作者通过一个狭窄的接口请求监视器执行特权操作，而监视器检查每一个请求。如果一个攻击者利用了工作者，他们得到的是一个自己几乎什么也做不了的进程。

## 别名

Privsep（OpenSSH 的术语）、特权监视器（privileged monitor）、进程分离（process separation）。

## 意图

把以特权运行的代码量减少到最低限度，使一个程序中庞大的、复杂的、处理输入的主体部分可以被攻陷，而不会把程序的特权交给攻击者。

## 问题

考虑一家网上商店的退款服务。它接收来自支持工具的退款请求以及来自一个支付提供商的 webhook，解析它们，然后把签名的退款指令发送给银行。签名密钥位于一个服务可读的文件中，而服务监听 443 端口。

服务的所有代码都作为一个拥有一组权限的进程运行。这包括 HTTP 解析器、JSON 解析器、一个用于附件的 multipart 库、一个 webhook 签名验证器，以及几十个传递依赖。那个技术栈中任何地方的任何内存安全缺陷、原型污染、反序列化缺陷或恶意依赖，都会以对签名密钥的完全访问权限运行。一个解析器缺陷，攻击者就可以把任意的退款签名发往他们自己的账户。

审计每一行代码是没有希望的；单是依赖树就有几十万行。然而整个服务中只有两个操作真正需要特权：读取密钥以签名一笔退款，以及绑定网络端口。问题在于这两个操作与其他一切共享着同一个地址空间。

## 背景与制约因素

- **特权会吸引攻击者。** 持有一个密钥或以 root 身份运行的进程，才是值得利用的那一个。
- **输入处理是缺陷栖身之处。** 解析器、协议状态机和第三方库庞大、复杂并且暴露在外。
- **特权操作很少并且简单。** 签名这个、打开那个文件、绑定那个端口、切换到那个用户。它们很容易被描述为一小组请求。
- **拆分是有代价的。** 两个进程意味着[进程间通信](https://en.wikipedia.org/wiki/Inter-process_communication)（IPC）、序列化、更多的故障模式，以及更多需要部署和测试的代码。
- **一次天真的拆分只会转移问题。** 如果监视器做工作者所要求的任何事情，攻击者只要直接请求它就行了；一个[混淆代理人](https://en.wikipedia.org/wiki/Confused_deputy_problem)并不比一个共享的进程更好。
- **特权需求会随时间变化。** 一个服务器可能需要 root 来启动，在登录之后需要一个用户的身份，而在解析一个请求时什么特权也不需要。

## 解决方案

识别出需要特权的操作。把它们移到一个小的监视器进程中，这个进程保留特权，而不做其他任何事情。在一个放弃了它所能放弃的每一项权限的工作者进程中运行其他一切：一个单独的、无特权的用户 ID，一个 `chroot` 或空的文件系统视图，无法访问密钥，最好再加上一个[沙箱](../沙箱/)。用一个狭窄的 IPC 协议把两者连接起来，在这个协议中，每一条消息都指明一个带有类型化参数的操作。

监视器把每一个请求都视为可能是恶意的，因为工作者可能已经被攻陷了。它验证参数，强制执行它自己的策略（限制、速率、状态），并拒绝协议之外的任何东西。它永远不会代表工作者运行一个命令或对一个表达式求值。

Provos、Friedl 和 Honeyman 把这一点应用到了 OpenSSH 上，他们把监视器描述为一个有限状态机，只允许在当前阶段有效的请求。在身份验证之前，工作者可以请求监视器检查一个密码或一个公钥签名；在身份验证成功之后，监视器创建一个新的工作者，它只拥有经过身份验证的用户的身份，仅此而已。

参与者有：

- **监视器**：特权进程。按设计就是小的、经过审计的、平淡无奇的。
- **工作者**：无特权进程。处理网络输入和所有的解析。
- **IPC 通道**：一个管道、套接字对或消息通道，携带类型化的请求和响应。
- **请求策略**：监视器所允许的操作列表，以及每一个操作的验证和限制。

不要把这个模式与[权限分离](../权限分离/)混淆，后者是 Saltzer 和 Schroeder 提出的设计原则，它说一个敏感操作应当要求两个独立的条件，例如两把钥匙或两次批准。这里所说的特权分离，是关于拆分一个程序，使它的大部分在没有特权的情况下运行。它是[最小权限原则](../最小权限原则/)的一种结构性应用。与限制你认为有恶意的代码的[沙箱](../沙箱/)不同，特权分离划分的是你自己的程序，而它的工作者常常作为额外的一层被沙箱化。

## 结构

```mermaid
flowchart LR
    Net((Internet)) -- untrusted requests --> W
    subgraph Worker[Worker: uid refunds-worker, no key, no secrets]
        W[HTTP and JSON parsing, business validation]
    end
    subgraph Monitor[Monitor: holds signing key, no network listener]
        M[Request policy and signer]
    end
    W -->|"sign-refund: orderId, amountCents"| M
    M -- signature or refusal --> W
    M -. bound socket handed over at start-up .-> W
    W -- signed instruction --> Bank((Bank API))
```

在启动时，监视器读取签名密钥并绑定 443 端口，然后以一个无特权用户启动工作者，并把已经绑定的监听套接字传递给它。从那时起，只有工作者接触网络。当它需要签名一笔退款时，它发送一个小的、类型化的请求；监视器根据它自己的限制检查金额，并对一个它自己构造的载荷进行签名。即使一个被完全攻陷的工作者，也只能获得监视器的策略所允许的签名。

## 示例

这个示例在一个 POSIX 系统上使用 Node.js 子进程。监视器以 root 身份（或者以所需的文件权限）启动，加载一个 Ed25519 密钥，绑定端口，并以一个不同的用户和组 ID 派生出工作者。

```typescript
// monitor.ts: the privileged side. Keep this file small.
import { fork } from "node:child_process";
import { createPrivateKey, sign, type KeyObject } from "node:crypto";
import { readFileSync } from "node:fs";
import { createServer } from "node:net";

export type MonitorRequest = { id: string; op: "sign-refund"; orderId: string; amountCents: number };
export type MonitorResponse =
  | { id: string; ok: true; payload: string; signature: string }
  | { id: string; ok: false; error: string };

const WORKER_UID = 2001;  // refunds-worker
const WORKER_GID = 2001;
const MAX_REFUND_CENTS = 50_000;
const DAILY_BUDGET_CENTS = 2_000_000;

const key: KeyObject = createPrivateKey(readFileSync("/etc/refunds/signing-key.pem")); // root-only file
let spentToday = 0;
let budgetDay = new Date().toISOString().slice(0, 10);
const signedOrders = new Set<string>();

function handle(req: MonitorRequest): MonitorResponse {
  if (req.op !== "sign-refund") return { id: req.id, ok: false, error: "unknown operation" };
  if (typeof req.orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(req.orderId)) {
    return { id: req.id, ok: false, error: "bad order id" };
  }
  if (!Number.isInteger(req.amountCents) || req.amountCents < 1 || req.amountCents > MAX_REFUND_CENTS) {
    return { id: req.id, ok: false, error: "amount outside limits" };
  }
  const today = new Date().toISOString().slice(0, 10);
  if (today !== budgetDay) { budgetDay = today; spentToday = 0; signedOrders.clear(); }
  if (signedOrders.has(req.orderId)) return { id: req.id, ok: false, error: "already refunded today" };
  if (spentToday + req.amountCents > DAILY_BUDGET_CENTS) return { id: req.id, ok: false, error: "daily budget exhausted" };

  // The monitor builds the payload itself; the worker never supplies bytes to sign.
  const payload = JSON.stringify({ type: "refund", orderId: req.orderId, amountCents: req.amountCents, currency: "USD", issuedAt: new Date().toISOString() });
  spentToday += req.amountCents;
  signedOrders.add(req.orderId);
  return { id: req.id, ok: true, payload, signature: sign(null, Buffer.from(payload), key).toString("base64") };
}

const listener = createServer().listen(443, () => {
  const worker = fork(new URL("./worker.js", import.meta.url), [], {
    uid: WORKER_UID,
    gid: WORKER_GID,
    env: { NODE_ENV: "production", BANK_API_URL: "https://bank.example/refunds" }, // no secrets
    serialization: "json",
  });
  worker.send({ type: "listen" }, listener); // hand over the bound socket
  worker.on("message", (msg) => worker.send(handle(msg as MonitorRequest)));
  worker.on("exit", (code) => {
    console.error(`worker exited with ${code}; shutting down`);
    process.exit(1); // let the supervisor restart both, with fresh state
  });
});
```

工作者拥有所有复杂的代码。它永远看不到密钥，并且只能通过一个类型化的函数到达特权功能：

```typescript
// worker.ts: the unprivileged side. Parsers, frameworks, and dependencies live here.
import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { Server } from "node:net";
import type { MonitorRequest, MonitorResponse } from "./monitor.js";

const pending = new Map<string, (res: MonitorResponse) => void>();

process.on("message", (message: unknown, handle: unknown) => {
  const msg = message as MonitorResponse | { type: "listen" };
  if ("type" in msg && msg.type === "listen" && handle) {
    createServer(onRequest).listen(handle as Server);
    return;
  }
  const res = msg as MonitorResponse;
  pending.get(res.id)?.(res);
  pending.delete(res.id);
});

function requestRefundSignature(orderId: string, amountCents: number): Promise<{ payload: string; signature: string }> {
  const req: MonitorRequest = { id: randomUUID(), op: "sign-refund", orderId, amountCents };
  return new Promise((resolve, reject) => {
    pending.set(req.id, (res) => (res.ok ? resolve(res) : reject(new Error(res.error))));
    process.send!(req);
  });
}

async function onRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  try {
    const body = await readJson(req, 8_192);         // untrusted parsing happens here, unprivileged
    const { orderId, amountCents } = body as { orderId: string; amountCents: number };
    const signed = await requestRefundSignature(orderId, amountCents);
    const bank = await fetch(process.env.BANK_API_URL!, {
      method: "POST",
      headers: { "content-type": "application/json", "x-signature": signed.signature },
      body: signed.payload,
    });
    res.writeHead(bank.ok ? 202 : 502).end();
  } catch (error) {
    res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ error: String(error) }));
  }
}

async function readJson(req: IncomingMessage, limit: number): Promise<unknown> {
  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > limit) throw new Error("body too large");
  }
  return JSON.parse(raw);
}
```

假设工作者中的 multipart 库有一个远程代码执行缺陷。攻击者现在以 `refunds-worker` 的身份运行代码。他们无法读取密钥文件。他们无法请求监视器签名任意的字节，因为载荷是由监视器构建的。他们最多能做的是请求处于监视器的每笔退款上限和每日预算之内的退款，而这些恰恰也是你的告警所监视的数字。那是糟糕的一天，而不是一场灾难。

一个生产版本还会在工作者中对调用者进行身份验证，在监视器或一个下游服务中检查订单是否存在并且已经付款，用 seccomp 或一个容器配置文件把工作者沙箱化，并把监视器的每一个决定记录到一个[审计跟踪](../审计跟踪/)中。

## 何时使用

- 一个面向网络的程序为了少数定义明确的操作需要一项特权（root、一个私钥、一个有写权限的数据库凭据）。
- 程序用庞大的或第三方的代码解析复杂的、由攻击者控制的输入。
- 你可以把特权操作描述为一份简短的类型化请求列表，监视器可以按照它自己的条件对其进行验证。
- 一个会话的不同阶段需要不同的权限，例如身份验证之前和之后。
- 你的威胁模型包括被攻陷的依赖，而你希望它们在无法访问秘密的情况下运行。

## 何时不使用

- 程序根本不需要任何特权；只需遵循[最小权限原则](../最小权限原则/)，以一个无特权用户运行它即可。
- 特权操作是宽泛的、开放式的（“运行这个查询”、“读取这个路径”）。一个转发它们的监视器就是一个混淆代理人；先重新设计这些操作。
- 整个程序足够小、足够简单，可以被审计，而额外的进程增加的复杂性会多于它消除的复杂性。
- 特权可以在启动之后被完全放弃。绑定一个端口然后调用 `setuid` 切换到一个无特权用户，或者从服务管理器接收套接字，可能就是你所需要的全部。
- 你可以把特权操作移到一个单独的服务中，例如一个按请求进行签名的密钥管理服务。那是跨机器的特权分离，并且常常更适合云部署。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 庞大的、暴露在外的部分中的一个缺陷不会交出特权 | 更多需要处理的进程、IPC 代码和故障模式 |
| 特权代码小到足以被仔细审查 | 设计一个狭窄的、安全的请求协议需要真正的思考 |
| 监视器中的策略即使在被攻陷之后也能限制损害 | IPC 给每一个特权操作增加了延迟 |
| 与工作者的沙箱化、chroot 和 seccomp 配合良好 | 特定于平台：用户 ID、文件描述符传递和进程 API 各不相同 |
| 让安全边界变得明确并且可以测试 | 一个信任其工作者的草率监视器会带来一种虚假的安全感 |

核心矛盾在于接口的狭窄程度与程序的便利性之间。一个提供“签名这些字节”的监视器易于使用，却几乎毫无价值；一个提供“为一个今天没有退过款的订单签名一笔最多 500 美元的退款”的监视器更安全，却要求监视器理解领域。以工作者能够接受的最狭窄的接口为目标，把限制损害的决定推进到监视器中，并让监视器保持足够小，使一个人可以读完它的全部内容。

## 实现要点

- **让监视器保持极小。** 没有框架，最少的依赖，不解析复杂的格式。它的大小就是它的安全论据，这与[机制经济性](../机制经济性/)一致。
- **让监视器构造它所签名或执行的东西。** 接受结构化的参数，永远不要接受用于签名的不透明数据块或用于运行的命令。
- **在每一次调用时验证每一个请求**，正如[完全仲裁](../完全仲裁/)所要求的那样；工作者可能在撒谎。
- **在工作者中不可撤销地放弃特权。** 先设置组再设置用户，验证切换成功了，并确保工作者无法重新获得特权（没有保存的 set-user-ID，没有继承的指向秘密的文件描述符）。在派生时传递 `uid` 和 `gid` 可以避免以 root 身份运行任何工作者代码。
- **进一步限制工作者。** 一个空的、只读的根目录（OpenSSH 使用 `/var/empty`）、一个 seccomp 过滤器以及没有环境中的秘密，会把工作者变成一个[沙箱](../沙箱/)。
- **以关闭的方式失败。** 如果工作者死掉了或者行为异常，就干净地重新启动，而不是信任它的状态。如果监视器不确定，就拒绝。
- **测试边界。** 编写测试，像一个被攻陷的工作者那样，直接向监视器发送格式错误的、顺序错乱的和超出策略的请求。

## 已知应用

- OpenSSH 从 2002 年起就使用了特权分离：一个无特权的、被 chroot 的子进程在身份验证之前处理网络协议，而一个特权监视器执行身份验证检查。
- Postfix 由许多拥有不同特权的小进程构成，由一个主进程进行协调；其中大多数永远不会以 root 身份运行。
- qmail 把它的组件分离到不同用户 ID 之下的进程中，Daniel J. Bernstein 在他 2007 年关于 qmail 安全性的论文中回顾了这一设计。
- Chromium 的浏览器进程持有特权并代理请求，而解析 Web 内容的渲染器进程只以非常少的权限运行。
- OpenBSD 在许多基本系统守护进程中应用了特权分离，并常常与 `pledge` 和 `unveil` 结合使用。

## 相关模式

- [最小权限原则](../最小权限原则/)：原则；特权分离是在一个程序之内应用它的一种结构性方式。
- [权限分离](../权限分离/)：一个名称相似的不同思想，要求一个敏感操作具备两个独立的条件。
- [沙箱](../沙箱/)：把代码限制在一个有着明确限制的盒子中；常常被应用于工作者。
- [完全仲裁](../完全仲裁/)：监视器每一次都检查每一个请求。
- [机制经济性](../机制经济性/)：监视器必须保持小而简单的原因。
- [纵深防御](../纵深防御/)：特权分离是一层，与沙箱化和监控并列。
- [基于能力的安全](../基于能力的安全/)：把一个已绑定的套接字传递给工作者是一次能力移交，恰好授予一项权限。
- [密钥管理](../密钥管理/)：让密钥完全远离工作者的环境。

## 参考文献与延伸阅读

- Niels Provos、Markus Friedl 和 Peter Honeyman，“Preventing Privilege Escalation”，载于第 12 届 USENIX Security Symposium 论文集，2003 年。<https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- Niels Provos，“Privilege Separated OpenSSH”。<http://www.citi.umich.edu/u/provos/ssh/privsep.html>
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Daniel J. Bernstein，“Some thoughts on security after ten years of qmail 1.0”，2007 年。<https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Postfix 文档，“Postfix Architecture Overview”。<https://www.postfix.org/OVERVIEW.html>
- Adam Barth、Collin Jackson、Charles Reis 和 Google Chrome 团队，“The Security Architecture of the Chromium Browser”，斯坦福大学技术报告，2008 年。<https://seclab.stanford.edu/websec/chromium/chromium-security-architecture.pdf>
- Wikipedia，“Privilege separation”。<https://en.wikipedia.org/wiki/Privilege_separation>
- Wikipedia，“Privilege escalation”。<https://en.wikipedia.org/wiki/Privilege_escalation>
