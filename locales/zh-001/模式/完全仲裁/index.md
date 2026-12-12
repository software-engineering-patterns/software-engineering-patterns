---
title: 完全仲裁
slug: 完全仲裁
category: security
kind: pattern
summary: 在对每一个对象的每一次访问时都检查权限，而不是信任一次更早的检查、一个缓存的决策或者请求所走的路径。
aliases:
  - 引用监视器
  - 始终调用的访问检查
  - Reference Monitor
  - Always-Invoked Access Check
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - 策略执行点
  - 故障安全默认
  - 最小权限原则
  - 纵深防御
  - 零信任架构
  - 守门人
  - 拦截器模式
  - 机制经济性
---
# 完全仲裁

## 概要

完全仲裁要求对每一个受保护对象的每一次访问，都在它发生的那一刻检查权限。在登录时、在网络边缘或者在一个长生命周期会话开始时进行的一次检查是不够的，因为权限会变化，对象会变化，而请求会找到侧门。这条原则说起来很简单，坚持起来却出奇地难，因为每一个缓存、捷径以及“上游已经检查过了”的假设都会悄悄地破坏它。

## 别名

引用监视器（Reference Monitor），即实现它的组件的名称，出自 James P. Anderson 1972 年为美国空军撰写的报告。[引用监视器](https://en.wikipedia.org/wiki/Reference_monitor)概念要求这项检查始终被调用、防篡改，并且小到足以被验证。有些文献称之为始终调用的访问检查（always-invoked access check）。

## 意图

确保没有任何通往一个受保护对象的路径会绕过访问检查，并确保每一个决策都反映出请求者当前的权限以及对象当前的状态。

## 问题

一个团队为合同草案构建了一个协作编辑器。用户打开一份文档，而浏览器会让一个 WebSocket 连接保持打开数个小时，流式传输编辑和评论。服务器只在套接字连接时检查一次权限：“Dana 是草案 4812 的编辑者吗？”如果是，这个连接就被标记为受信任的，而它上面的每一条消息都会被应用。

随着时间的推移，出现了三个缺口。第一，在 Dana 转到一家竞争对手公司之后，客户经理把这位用户从这笔交易中移除了。这位用户打开的浏览器标签页仍然在继续编辑，因为没有任何东西再次进行检查。第二，套接字协议允许一个客户端发送 `{ "documentId": 4977, "op": ... }`，而服务器会把编辑路由到消息所指明的任何文档 ID，因为它只检查了来自连接 URL 的那份文档。这是一个[不安全的直接对象引用](https://en.wikipedia.org/wiki/Insecure_direct_object_reference)。第三，一个后来添加的导出端点直接从数据库中读取草案，因为“编辑器服务已经检查过权限了”。

其中每一个都是同一条原则的失败。Saltzer 和 Schroeder 在 1975 年写道，对每一个对象的每一次访问都必须检查权限，并特别指出了记住一次先前检查的危险：当权限变化时，被记住的结果就会过时。失效的访问控制多年来一直位于或接近 OWASP Top 10 的榜首，而那些缺陷中的大多数不是错误的检查，而是缺失的检查。

## 背景与制约因素

- **检查需要耗费时间。** 在每一条消息或每一行上重新评估权限会增加延迟以及策略存储的负载。
- **权限会变化。** 人们会离开，共享会被撤销，文档会被重新分类，令牌会被盗。先前做出的决策会过时。
- **系统有许多路径。** Web 路由、后台作业、管理工具、导出、搜索索引和缓存都可能触及同一个对象。
- **长生命周期的会话很方便。** WebSocket、流式 API 和长期令牌避免了重复的握手，因而拉长了两次检查之间的时间。
- **标识符来自客户端。** 一个请求中的任何对象 ID 都可能指向一个调用者不应该看到的对象。
- **人们很想信任上游的检查。** “网关已经对它进行过身份验证了”是事实，但这并不等同于“调用者可以接触这个对象”。

## 解决方案

在每一个受保护的对象之前放置一个单一的、始终被调用的检查，并让它在每一次访问时针对特定的对象和操作评估当前的权限。

在实践中：

- **在对象处进行仲裁，而不是在入口点。** 在接触对象的代码中，使用来自请求的对象 ID，而不是来自更早步骤的对象 ID，对“这个主体现在可以对这个对象执行这个操作吗？”进行授权。
- **让绕过变得困难。** 让所有的访问都经过一个无法被跳过的数据访问层或[策略执行点](../策略执行点/)，例如只把数据库凭据给予那一层。
- **在长生命周期的通道上重新检查。** 对每一条消息进行授权，或者用一个很短的有效期和一个明确的撤销信号来限制一个决策的寿命。
- **小心地缓存，或者根本不缓存。** 如果你为了性能而缓存决策，就用时间来限制它们，并在权限变化时使它们失效。一个缓存是对完全仲裁的一个有意的、经过衡量的例外，而绝不是一个意外。
- **缩小检查与使用之间的间隙。** 尽可能靠近使用的地方检查权限，并优先选择原子地检查并执行的操作，避免[检查时间到使用时间](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use)竞态。

参与者有：

- **主体**：发出请求的用户或工作负载。
- **对象**：受保护的资源，例如一份文档、记录、文件或队列。
- **引用监视器**：对每一次访问进行仲裁的、始终被调用的检查。
- **策略存储**：授权的当前事实来源，带有一种发出撤销信号的方式。
- **决策缓存**（可选）：一个有界的、可失效的最近决策缓存。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Edit service
    participant M as Reference monitor
    participant P as Policy store
    participant D as Documents
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M->>P: current grants (or fresh cache entry)
    P-->>M: editor
    M-->>S: allow
    S->>D: apply op to doc 4812
    Note over P,M: owner revokes access
    P-->>M: revocation event: user, doc 4812
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M-->>S: deny
    S-->>C: 403, close channel
```

每一次编辑都会经过引用监视器，它会直接地或者通过一个由策略存储在撤销时使之失效的短期缓存来查询当前的授权。撤销之后的第二次编辑会被拒绝，即使它是通过同一个打开的连接到达的。

## 示例

下面的 TypeScript 实现了一个引用监视器，带有一个有界的决策缓存、按版本号进行的撤销，以及对一个长生命周期编辑会话的逐条消息检查。对象 ID 来自每一条消息，而永远不是来自连接。

```typescript
type Action = "view" | "comment" | "edit";

interface PolicyStore {
  roleFor(userId: string, documentId: string): Promise<"viewer" | "commenter" | "editor" | null>;
  // Incremented whenever any grant on the document changes.
  aclVersion(documentId: string): Promise<number>;
}

const ALLOWED: Record<"viewer" | "commenter" | "editor", readonly Action[]> = {
  viewer: ["view"],
  commenter: ["view", "comment"],
  editor: ["view", "comment", "edit"],
};

interface CachedDecision { allowed: boolean; aclVersion: number; expiresAt: number }

export class ReferenceMonitor {
  private readonly cache = new Map<string, CachedDecision>();

  constructor(
    private readonly policy: PolicyStore,
    private readonly maxAgeMs = 5_000,
    private readonly now: () => number = Date.now,
  ) {}

  async check(userId: string, documentId: string, action: Action): Promise<boolean> {
    const key = `${userId}|${documentId}|${action}`;
    try {
      const version = await this.policy.aclVersion(documentId); // cheap lookup, always fresh
      const cached = this.cache.get(key);
      if (cached && cached.aclVersion === version && cached.expiresAt > this.now()) return cached.allowed;

      const role = await this.policy.roleFor(userId, documentId);
      const allowed = role !== null && ALLOWED[role].includes(action);
      this.cache.set(key, { allowed, aclVersion: version, expiresAt: this.now() + this.maxAgeMs });
      return allowed;
    } catch {
      return false; // undecidable means deny
    }
  }

  revokeAllFor(userId: string): void {
    for (const key of this.cache.keys()) if (key.startsWith(`${userId}|`)) this.cache.delete(key);
  }
}
```

编辑会话根据每一条消息所指明的文档来检查这条消息，并在权限消失时关闭通道。

```typescript
interface EditMessage { type: "edit" | "comment"; documentId: string; payload: unknown }
interface Channel { send(msg: unknown): void; close(code: number, reason: string): void }
interface Documents {
  applyEdit(documentId: string, userId: string, payload: unknown): Promise<void>;
  addComment(documentId: string, userId: string, payload: unknown): Promise<void>;
}

export class EditingSession {
  constructor(
    private readonly userId: string,
    private readonly channel: Channel,
    private readonly monitor: ReferenceMonitor,
    private readonly documents: Documents,
  ) {}

  async onMessage(raw: string): Promise<void> {
    let msg: EditMessage;
    try {
      msg = JSON.parse(raw) as EditMessage;
    } catch {
      this.channel.send({ error: "malformed message" });
      return;
    }
    if ((msg.type !== "edit" && msg.type !== "comment") || typeof msg.documentId !== "string") {
      this.channel.send({ error: "unsupported message" });
      return;
    }

    const action = msg.type === "edit" ? "edit" : "comment";
    // Mediate this access: this user, this document, this action, now.
    if (!(await this.monitor.check(this.userId, msg.documentId, action))) {
      this.channel.send({ error: "forbidden", documentId: msg.documentId });
      this.channel.close(4403, "access revoked or not granted");
      return;
    }

    if (action === "edit") await this.documents.applyEdit(msg.documentId, this.userId, msg.payload);
    else await this.documents.addComment(msg.documentId, this.userId, msg.payload);
  }
}
```

导出端点经过同一个监视器，而不是直接读取数据库：

```typescript
declare const monitor: ReferenceMonitor;
declare function renderPdf(documentId: string): Promise<Uint8Array>;

export async function exportDraft(userId: string, documentId: string): Promise<Uint8Array> {
  if (!(await monitor.check(userId, documentId, "view"))) throw new Error("forbidden");
  return renderPdf(documentId);
}
```

有三个选择很重要。缓存键包含 ACL 版本，而它在每一次调用时都会被重新读取，所以对一份文档的授权的任何变更都会立即使它的每一个缓存决策失效；时间界限则限制了版本没有捕获到的任何东西所造成的过时。对象 ID 来自每一条消息，这堵上了不安全的直接对象引用。而导出共享同一个监视器，所以添加一条通往草案的新路径不会创造出一个可能会忘记检查的新地方。为了让最后这一点能够被强制执行，只把能够读取草案的数据库凭据给予文档模块。

## 何时使用

- 任何在一个会话、令牌或连接仍然存活时权限可能会变化的系统。
- 接受来自客户端的对象标识符的 API，这几乎是所有的 API。
- 长生命周期的通道：WebSocket、gRPC 流、服务器发送事件、消息队列消费者。
- 多租户系统，在那里一次遗漏的检查就会暴露另一个客户的数据。
- 有好几个入口点通往同样数据的系统：Web、移动端、批处理、管理、导出、搜索。

## 何时不使用

- 不要对有意公开的数据应用逐次访问检查，例如已发布的商品页面；改为对发布步骤进行仲裁。
- 不要在一个紧凑的循环中对一个单一的原子查询已经按权限过滤过的对象重新检查，例如一个带有行级安全策略的数据库查询。在这里，数据库就是仲裁者。
- 不要把一个边缘网关当作完全仲裁。一个只对调用者进行身份验证的[API 网关](../api-网关/)或[守门人](../守门人/)是有用的，但它无法为它后面的服务决定对象层面的访问。
- 当一次全新检查的代价无法接受时，不要悄悄地跳过它。使用一个有界的、可失效的缓存，并记录下最大的过时程度。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 撤销能迅速生效 | 更多的策略查找、更多的延迟、策略存储上更多的负载 |
| 堵上了不安全的直接对象引用和侧门路径 | 需要在通往数据的每一条路径上都保持纪律 |
| 一个仲裁者比分散的检查更易于审计 | 仲裁者成了影响可用性的关键基础设施 |
| 减少了对上游假设的依赖 | 缓存重新引入了过时，并需要仔细的失效处理 |
| 让访问决策可以在一个地方被记录 | 长生命周期的通道需要额外的机制来对撤销做出反应 |

核心矛盾在于新鲜度与代价之间。一项在每一次访问时都查询策略存储的检查总是正确的，有时却太慢；一个被缓存或被记住的决策很快，有时却是错误的。解决办法是让廉价的部分保持新鲜，让昂贵的部分可以被缓存，就像示例用一个版本号所做的那样，用一个很短的存活时间来限制过时程度，并把撤销推送给那些重要的仲裁者。明确地、按资源地决定你能够容忍多少秒的过时权限。

## 实现要点

- **检查对象，而不仅仅是路由。** “一位编辑者可以调用这个端点吗？”只是半个决策。“这个用户可以编辑这份文档吗？”才是完整的决策。
- **先集中，然后让绕过变得困难。** 把访问放在一个拥有凭据的仓储或服务之中。代码审查并不是让一百个调用点保持诚实的可靠方式。
- **在可以的时候把数据库用作仲裁者。** 行级安全策略让数据库根据当前的租户检查每一个查询，这对于那条路径来说就是完全仲裁。
- **注意文件系统和资源的竞态。** 先打开文件，然后检查打开的句柄，而不是先检查一个路径，然后再打开它。
- **短期令牌加上撤销。** 生命周期以分钟计的访问令牌限制了过时程度，而令牌内省或撤销列表弥补了其间的缺口。
- **把原则与它的机制区分开来。** 一个[策略执行点](../策略执行点/)、一个[拦截器模式](../拦截器模式/)或一个[守门人](../守门人/)是你实现仲裁的地方。完全仲裁则是要求这样一项检查覆盖每一次访问。
- **记录决策。** 一个单一的仲裁者是记录谁访问了什么的理想位置，这为一个[审计跟踪](../审计跟踪/)提供了数据。

## 已知应用

- 操作系统内核通过在打开时进行权限检查来仲裁文件访问，而许多安全模块（诸如 SELinux 和 AppArmor 之类的 Linux 安全模块）会挂钩每一个与安全相关的操作。
- PostgreSQL 行级安全把策略应用于一张表上的每一个查询，包括那些来自忘记了一个 `WHERE` 子句的代码的查询。
- Google 的 BeyondCorp 以及 NIST SP 800-207 中描述的零信任模型按请求评估访问，而不是信任一个网络位置。
- OAuth 2.0 部署把短期访问令牌与令牌内省搭配起来，以限制一个已撤销的授权保持可用的时间。

## 相关模式

- [策略执行点](../策略执行点/)：执行检查的组件；完全仲裁说它必须位于每一条路径上。
- [故障安全默认](../故障安全默认/)：当仲裁者无法做出决定时它所做的事情。
- [最小权限原则](../最小权限原则/)：让仲裁者所评估的授权保持很小。
- [零信任架构](../零信任架构/)：把完全仲裁应用于网络访问，没有受信任的内部。
- [纵深防御](../纵深防御/)：在好几层添加独立的仲裁者。
- [守门人](../守门人/)和[拦截器模式](../拦截器模式/)：把检查放在一个服务之前的常见机制。
- [机制经济性](../机制经济性/)：让仲裁者保持小到足以被验证，正如引用监视器概念所要求的那样。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- James P. Anderson，*Computer Security Technology Planning Study*，ESD-TR-73-51，U.S. Air Force Electronic Systems Division，1972 年。
- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，*Zero Trust Architecture*，NIST Special Publication 800-207，National Institute of Standards and Technology，2020 年。<https://doi.org/10.6028/NIST.SP.800-207>
- OWASP，“A01:2021 Broken Access Control”，OWASP Top 10。<https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- OWASP，“Authorization Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE，“CWE-638: Not Using Complete Mediation”。<https://cwe.mitre.org/data/definitions/638.html>
- MITRE，“CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition”。<https://cwe.mitre.org/data/definitions/367.html>
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。<https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia，“Reference monitor”。<https://en.wikipedia.org/wiki/Reference_monitor>
