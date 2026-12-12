---
title: 机制经济性
slug: 机制经济性
category: security
kind: pattern
summary: 让安全机制保持尽可能小而简单，使它们可以被审查、测试和信任。
aliases:
  - 保持安全机制简单
  - 最小化可信计算基
  - Keep the Security Mechanism Simple
  - Minimize the Trusted Computing Base
tags:
  - security
  - simplicity
  - design
  - saltzer-schroeder
related:
  - 保持简单
  - 完全仲裁
  - 纵深防御
  - 开放设计
  - 故障安全默认
  - 加尔定律
  - 特权分离
---
# 机制经济性

## 概要

机制经济性要求你让与安全相关的代码的设计保持尽可能小而简单。安全缺陷通常位于正常使用中没有人会执行到的路径上，所以只有通过仔细的审查和测试才能发现它们，而这些手段只对小到足以被完全理解的代码有效。一个安全机制中的每一个选项、遗留模式和巧妙的泛化，都是又一个可供攻击者查看的地方。

## 别名

保持安全机制简单（Keep the Security Mechanism Simple）。最小化[可信计算基](https://en.wikipedia.org/wiki/Trusted_computing_base)（TCB），这是把同样的思想应用于安全性所依赖的那组组件的正确性。

## 意图

通过移除保护措施并非严格需要的每一个功能和路径，让安全机制小到可以逐行检查、可以被穷尽地测试，并且可以充满信心地进行推理。

## 问题

一个支付平台向商户发送 webhook，并从它的银行卡处理商那里接收 webhook。用于传入 webhook 的验证代码起初很小：计算消息体的一个 HMAC（基于哈希的消息认证码），并把它与一个头部进行比较。然后需求一个接一个地到来。一个在不同的头部中发送签名的处理商。“为了灵活性”的第二种哈希算法。除了十六进制之外还有一种 base64 变体。为一个老合作伙伴准备的遗留模式，当存在一个 `X-Legacy-Partner` 头部时会跳过验证。一个在预发布环境中禁用验证的功能开关，从一个在生产环境中同样存在的环境变量中读取。在一个 JSON 规范化步骤之后重新解析消息体的重试逻辑，所以被验证的字节并不是被签名的字节。

每一次添加单独来看都是合理的。加在一起，它们产生了 400 行代码和十几条路径，其中大多数只在罕见的情况下才会运行。一位检查“有效的签名被接受，无效的被拒绝”的测试者只执行到了其中的两条。一个攻击者只需要找到一条验证被跳过或被削弱的路径，而遗留头部、预发布开关和规范化步骤各自提供了一条。

Saltzer 和 Schroeder 在 1975 年正是出于这个原因提出了这条原则。一个系统的普通使用会执行授予合法访问的路径；它不会执行应当拒绝非法访问的路径。那些路径中的错误会一直不可见，直到有人去寻找它们，而逐行检查只有在代码行数很少时才是可行的。

## 背景与制约因素

- **需求会累积。** 每一个合作伙伴、边缘情况和迁移都会要求再加一个选项。
- **通用性让人感觉是质量。** 在功能代码中，可配置的算法、可插拔的格式和回退看起来像是好的工程。
- **罕见的路径就是未经测试的路径。** 一个月运行一次的代码就是最近没有人看过的代码。
- **复杂性会隐藏交互。** 两个单独来看都安全的选项可能会组合成一个不安全的选项。
- **有些复杂性是必要的。** 密钥轮换、算法迁移和向后兼容是真实的需求，假装并非如此只会把复杂性推到别处。
- **简单需要付出努力。** 拒绝一个选项，或者删除一个遗留模式，都需要花费谈判的时间。

## 解决方案

把安全机制当作一个单独的、小的组件，并积极地捍卫它的小：

- **隔离它。** 把安全关键的逻辑（身份验证、授权、签名检查、沙箱边界）放在一个带有窄接口的小模块中，与它周围的功能代码分离开来。
- **只支持一种方式。** 一种算法、一种格式、一个头部、一条代码路径。只有当一个具体的需求要求时才添加第二种，并在迁移结束时移除第一种。
- **删除选项，而不是把它们默认关闭。** 一个被禁用的不安全模式仍然是一个模式，可以通过一次错误配置被触及。
- **优先使用易于理解的原语。** 使用一个标准库的常量时间比较和 HMAC，而不是编写你自己的。
- **让它可以被完全测试。** 机制应当小到你可以列举出它的路径并测试每一条，包括每一次拒绝。

参与者有：

- **安全机制**：做出保护决策的小模块。
- **接口**：系统的其余部分借以使用它的窄表面。
- **功能代码**：其他的一切，它可以根据需要变得丰富，因为它位于可信基之外。

## 结构

```mermaid
flowchart LR
    subgraph Untrusted["Feature code (large, changes often)"]
        Handler["Webhook handler"]
        Parsing["JSON parsing and business logic"]
    end
    subgraph TCB["Security mechanism (small, changes rarely)"]
        Verify["verifyWebhook(rawBody, headers, now)"]
    end
    Handler -->|raw bytes, headers| Verify
    Verify -->|verified or rejected| Handler
    Handler -->|only after verification| Parsing
```

处理器把原始字节和头部传给一个单一的验证函数，并根据一个是或否来采取行动。解析、路由和业务逻辑只在验证成功之后才会发生，所以它们的复杂性没有任何一部分位于可信基之内。

## 示例

下面是团队应用了机制经济性之后的 webhook 验证器。它支持一种算法、一个头部、一种编码，并且只在轮换期间支持两个密钥。它在任何解析之前，对接收到的原始字节进行验证。

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

export type VerifyResult = { ok: true } | { ok: false; reason: "missing-header" | "malformed-header" | "stale" | "bad-signature" };

const HEADER = "x-signature";        // format: t=<unix seconds>,v1=<hex sha256 hmac>
const TOLERANCE_SECONDS = 300;

export function verifyWebhook(
  rawBody: Uint8Array,
  headers: Readonly<Record<string, string | undefined>>,
  secrets: readonly string[],         // current secret, plus the previous one during rotation
  nowSeconds: number,
): VerifyResult {
  const header = headers[HEADER];
  if (!header) return { ok: false, reason: "missing-header" };

  const match = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header);
  if (!match) return { ok: false, reason: "malformed-header" };

  const timestamp = Number(match[1]);
  if (Math.abs(nowSeconds - timestamp) > TOLERANCE_SECONDS) return { ok: false, reason: "stale" };

  const received = Buffer.from(match[2], "hex");
  for (const secret of secrets) {
    const expected = createHmac("sha256", secret).update(`${timestamp}.`).update(rawBody).digest();
    if (timingSafeEqual(expected, received)) return { ok: true };
  }
  return { ok: false, reason: "bad-signature" };
}
```

处理器在任何其他东西接触载荷之前把它用作一道关卡。

```typescript
interface IncomingRequest { rawBody: Uint8Array; headers: Record<string, string | undefined> }
interface PaymentEvent { id: string; type: "charge.succeeded" | "charge.refunded"; chargeId: string }

declare function loadWebhookSecrets(): readonly string[];
declare function handlePaymentEvent(event: PaymentEvent): Promise<void>;

export async function onProcessorWebhook(req: IncomingRequest): Promise<{ status: number }> {
  const result = verifyWebhook(req.rawBody, req.headers, loadWebhookSecrets(), Math.floor(Date.now() / 1000));
  if (!result.ok) {
    console.warn("webhook rejected", { reason: result.reason });
    return { status: 401 };
  }
  const event = JSON.parse(new TextDecoder().decode(req.rawBody)) as PaymentEvent;
  await handlePaymentEvent(event);
  return { status: 200 };
}
```

因为这个机制是一个有四个输入的纯函数，它的测试可以覆盖每一条路径，包括每一次拒绝：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";

const body = new TextEncoder().encode('{"id":"evt_1","type":"charge.succeeded","chargeId":"ch_9"}');
const sign = (secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.`).update(body).digest("hex")}`;

test("every path of verifyWebhook", () => {
  const now = 1_765_400_000;
  assert.deepEqual(verifyWebhook(body, {}, ["s1"], now), { ok: false, reason: "missing-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": "v1=abc" }, ["s1"], now), { ok: false, reason: "malformed-header" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now - 301) }, ["s1"], now), { ok: false, reason: "stale" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("other", now) }, ["s1"], now), { ok: false, reason: "bad-signature" });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("s1", now) }, ["s1"], now), { ok: true });
  assert.deepEqual(verifyWebhook(body, { "x-signature": sign("old", now) }, ["new", "old"], now), { ok: true }); // rotation
});
```

把它与那个 400 行的版本比较一下。没有遗留的绕过，因为老合作伙伴已经被迁移，而那个模式已经被删除。没有算法的选择，所以没有攻击者可以挑选一个更弱的算法。没有环境标志，所以预发布环境和生产环境运行同样的代码，而预发布环境得到了它自己的密钥。验证在原始字节上运行，所以没有任何规范化步骤可以让被验证的数据与被签名的数据不同。webhook 真实性的整个可信基大约是 25 行，一位审查者可以在两分钟之内读完。

## 何时使用

- 身份验证、授权、签名验证、会话处理，以及任何决定是否信任输入的代码。
- 沙箱、信任边界处的解析器，以及任何在一个特权上下文中处理不受信任数据的东西。
- 密码学协议的设计和配置，在那里每一个额外的选项在历史上都曾是降级攻击的来源。
- 在审查一个随着时间的推移长出了选项、模式或标志的安全组件时。
- 在构建一个安全功能与采用一个小的、经过良好审查的库之间进行选择时。

## 何时不使用

- 不要以同样的严格程度把它应用于整个应用程序。功能代码可以像产品所需要的那样丰富；关键在于让它远离可信基。
- 不要移除必要的弹性。密钥轮换（上面的双密钥列表）和算法迁移是真实的需求；用能够工作的最小机制来支持它们，并在迁移完成时移除旧的路径。
- 不要把简单与天真混为一谈。一个跳过了重放保护或者使用了非常量时间比较的微小机制，既小又错。
- 不要为了极简主义而牺牲独立的层。[纵深防御](../纵深防御/)有意地添加机制；让每一层保持简单，而不是移除层。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 小的机制可以被完全地审查和测试 | 一些合作伙伴和遗留客户端会失去支持 |
| 更少的选项意味着更少的降级攻击和混淆攻击 | 拒绝功能需要组织上的支持 |
| 罕见的路径消失了，而不是隐藏着缺陷 | 更少的灵活性可能意味着以后会有颠覆性的迁移 |
| 更容易解释、审计和形式化验证 | 把复杂性推出机制之外可能会把它转移给调用者 |
| 更快的事件响应：需要查看的地方更少 | 简单可能会诱使团队编写他们自己的原语 |

核心矛盾在于灵活性与保证之间。你添加到一个安全机制中的每一个选项都让它对又一个调用者有用，而让所有调用者都更难信任它。解决办法是在可信基与其他一切之间划一条硬性的界线：可信基保持小而乏味，灵活性存在于它之外，而任何让可信基增长的变更都要接受一次安全审查，并明确地提出这个问题：“我们能否在不添加一条路径的情况下满足这个需求？”

## 实现要点

- **计算路径，而不是行数。** 一个带有六个标志的短函数比一个只有一条路径的长函数更复杂。
- **按计划删除遗留模式。** 每一个兼容模式都应当有一个负责者和一个结束日期。
- **避免“禁用安全”开关。** 为每个环境使用单独的凭据，而不是一个关闭检查的标志。
- **先验证，再解析。** 在原始输入上运行安全机制，然后再解析。解析器很大，并且不是可信基的一部分。
- **复用标准原语。** `timingSafeEqual` 和 `createHmac` 很小、经过审查并且有人维护。自定义的密码学恰恰是经济性的反面。
- **把它与一般性的原则联系起来。** [保持简单](../保持简单/)适用于所有地方；机制经济性则对保护其他一切的代码格外有力地应用它。[加尔定律](../加尔定律/)解释了为什么能够工作的简单机制往往会先出现。
- **把特权代码拆分出去。** [特权分离](../特权分离/)缩小了一个程序中带着权限运行的部分，这是进程层面上的机制经济性。

## 已知应用

- WireGuard 被设计为拥有一个有意保持很小的代码库和一组单一的、固定的密码学原语，这与 IPsec 和 OpenVPN 可配置的密码套件形成了对比；它的论文把可审查性列为一个目标。
- seL4 微内核让它的可信内核保持足够小，以至于它的实现已经根据一份规范得到了形式化验证。
- Daniel J. Bernstein 的 qmail 邮件服务器的结构被设计为把带着特权处理不受信任输入的代码减到最少，而他对其安全性的回顾主张消除代码，而不是添加防御。
- TLS 1.3 移除了早期版本中存在的许多选项，包括静态 RSA 密钥交换和重新协商，从而缩小了协议的攻击面。
- OpenSSL 中的 [Heartbleed](https://en.wikipedia.org/wiki/Heartbleed) 漏洞位于 TLS 心跳扩展的实现之中，这是一个很少被需要的功能，并且常常被引用为支持更小的安全机制的一个论据。

## 相关模式

- [保持简单](../保持简单/)：一般性的设计原则；机制经济性是它在安全关键方面的形式。
- [完全仲裁](../完全仲裁/)：仲裁每一次访问的引用监视器必须小到足以被验证。
- [纵深防御](../纵深防御/)：添加层的平衡力量；让每一层都保持经济。
- [开放设计](../开放设计/)：小的机制更容易被公开，也更容易被他人审查。
- [故障安全默认](../故障安全默认/)：一条小的允许路径加上对其他一切的拒绝，是决策逻辑中的机制经济性。
- [特权分离](../特权分离/)：通过拆分一个程序来缩小可信基。
- [加尔定律](../加尔定律/)：能够工作的复杂系统是从能够工作的简单系统演化而来的。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Bruce Schneier，“A Plea for Simplicity”，*Information Security*，1999 年 11 月。<https://www.schneier.com/essays/archives/1999/11/a_plea_for_simplicit.html>
- Daniel J. Bernstein，“Some thoughts on security after ten years of qmail 1.0”，2007 年。<https://cr.yp.to/qmail/qmailsec-20071101.pdf>
- Jason A. Donenfeld，“WireGuard: Next Generation Kernel Network Tunnel”，Network and Distributed System Security Symposium（NDSS），2017 年。<https://www.wireguard.com/papers/wireguard.pdf>
- Gerwin Klein 等，“seL4: Formal Verification of an OS Kernel”，第 22 届 ACM Symposium on Operating Systems Principles（SOSP）论文集，2009 年。
- Eric Rescorla，“The Transport Layer Security (TLS) Protocol Version 1.3”，RFC 8446，2018 年。<https://www.rfc-editor.org/rfc/rfc8446>
- MITRE，“CWE-637: Unnecessary Complexity in Protection Mechanism (Not Using 'Economy of Mechanism')”。<https://cwe.mitre.org/data/definitions/637.html>
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。<https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia，“Trusted computing base”。<https://en.wikipedia.org/wiki/Trusted_computing_base>
