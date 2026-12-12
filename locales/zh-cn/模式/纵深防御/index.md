---
title: 纵深防御
slug: 纵深防御
category: security
kind: pattern
summary: 用几层相互独立的控制措施保护一项资产，使任何一层的失败都不会让它暴露。
aliases:
  - 分层安全
  - 分层防御
  - Layered Security
  - Layered Defense
tags:
  - security
  - architecture
  - risk-management
  - access-control
related:
  - 最小权限原则
  - 零信任架构
  - 完全仲裁
  - 输入验证
  - 沙箱
  - 审计跟踪
  - 舱壁
  - 机制经济性
---
# 纵深防御

## 概要

纵深防御在攻击者与资产之间设置几道相互独立的安全控制，使一个单独的缺陷、错误配置或被盗的凭据不会直接导致一次泄露。每一层都假定它前面的各层可能已经失败了。目标是把“一个错误，我们就被攻破了”变成“几个互不相关的错误，同时发生，并且在任何人注意到之前”。

## 别名

分层安全（Layered Security）、分层防御（Layered Defense）。安全工程用[瑞士奶酪模型](https://en.wikipedia.org/wiki/Swiss_cheese_model)描述同样的思想：每一片都有孔，只有当这些孔排成一线时，事故才会发生。

## 意图

让一项资产的安全性独立于任何单一控制的正确性，并在一项控制失败时争取时间来检测和响应。

## 问题

设想一家律师事务所的一个文档服务。客户通过一个 Web 前端登录，前端调用一个内部 API，而这个 API 从对象存储中读取文件，从一个数据库中读取元数据。团队把所有的安全精力都放在了一个地方：API 网关检查一个会话令牌，而网关后面的一切都信任它收到的每一个请求。

然后，在一年之中发生了三件普通的事情。一位开发者添加了一个调试路由，而一条配置错误的入口规则把它直接暴露了出来，绕过了网关。一个缩略图渲染器中的[服务端请求伪造](https://en.wikipedia.org/wiki/Server-side_request_forgery)缺陷让一个攻击者可以让内部 API 调用它自己。而 API 的数据库用户，多年前“临时”创建的，可以读取每一个客户的行。

这些都不是什么奇特的事情。让它们变成灾难的是，网关是唯一的控制。一旦有东西绕过了它，就再也没有任何东西去询问调用者是否应该看到这个客户的文档。这个设计有一个[单点故障](https://en.wikipedia.org/wiki/Single_point_of_failure)，而安全上的单点故障会悄无声息地失败：当一个攻击者绕过你建造的那唯一一堵墙时，不会有任何警报响起。

## 背景与制约因素

- **每一项控制都有缺陷。** 身份验证库有漏洞，防火墙规则会漂移，代码审查会遗漏东西。你无法让任何单独的一层变得完美。
- **攻击者会把弱点串联起来。** 真实的泄露很少只利用一个缺陷。它们会把一个小缺陷与一个过于宽松的角色和一个缺失的告警组合起来。
- **层会耗费金钱和延迟。** 每一项检查都会增加需要维护的代码、一点点延迟，以及又一个可能拒绝合法用户的东西。
- **相互关联的层是虚假的纵深。** 三项都调用同一个有缺陷的函数、或者都信任同一个头部的检查，会一起失败。
- **检测和预防同样重要。** 一次在一个小时之内被发现的泄露，远比一次在一年之后才被发现的泄露代价更低。
- **系统是由人来运维的。** 使用起来很痛苦的层会被禁用、绕过，或者被授予全面的例外。

## 解决方案

识别出值得保护的资产，然后在通往它的每一条路径上的不同位置安排不同种类的控制，使一个攻击者必须击败其中的好几项，并且击败其中一项很可能会被注意到。

这些层可分为三大类：

- **预防性控制**阻止一个动作：网络分段、身份验证、授权检查、[输入验证](../输入验证/)、数据库权限、静态加密。
- **检测性控制**注意到一个动作：一个[审计跟踪](../审计跟踪/)、异常告警、完整性监控。
- **响应性控制**在检测到某些东西之后限制损害：凭据吊销、自动隔离、备份、减缓批量外泄的速率限制。

参与者有：

- **资产**：被保护的数据或能力，例如客户文档。
- **层**：通往资产的路径上的独立控制，每一层由一种不同的机制来执行，理想情况下由一个不同的组件拥有。
- **信任边界**：数据或请求从较不受信任的代码跨越到更受信任的代码的地方。每一个边界都是放置一层的自然位置。
- **监控**：把一项失败的控制变成一个有人可以处理的事件的检测层。

最重要的一条规则是独立性。只有当破坏一层的故障不太可能破坏另一层时，两层才会增加真正的纵深。一项网关令牌检查和一项数据库行级策略是独立的：一个是 HTTP 中间件，另一个由数据库引擎强制执行。两个都读取 `req.user` 的中间件函数则不是。

## 结构

```mermaid
flowchart LR
    Client --> Edge["Edge: TLS, WAF, rate limit"]
    Edge --> Gateway["Gateway: authenticate token"]
    Gateway --> Service["Service: validate input, authorize per object"]
    Service --> DB[("Database: row-level security, least-privilege role")]
    Service --> Store[("Object store: scoped, short-lived URLs")]
    Service -.-> Audit["Audit log and alerts"]
    DB -.-> Audit
```

一个请求在通往数据的路上跨越了好几个信任边界。边缘过滤格式错误的流量和滥用流量。网关确定调用者是谁。服务使用经过验证的输入，检查这个调用者是否可以对这个特定的对象进行操作。数据库强制执行它自己的、以租户为键的策略，所以即使一个服务缺陷忘记了一个 `WHERE` 子句，也不会返回任何它不应该返回的东西。每一层都写入审计日志，所以一个溜过了一层、被下一层拦住的请求会留下痕迹。

## 示例

这个 TypeScript 服务向一位客户用户返回一份文档。它让每一层保持分离，并且有意地保持冗余：服务对请求进行授权，而数据库通过 PostgreSQL 行级安全独立地强制执行租户隔离。

```typescript
import { createHash, timingSafeEqual } from "node:crypto";

interface Principal { userId: string; tenantId: string; roles: readonly string[] }
interface DocumentRow { id: string; tenantId: string; ownerId: string; title: string; storageKey: string }

class AccessDenied extends Error {
  constructor(public readonly layer: string, reason: string) {
    super(`${layer}: ${reason}`);
    this.name = "AccessDenied";
  }
}

interface Db {
  // Runs fn in a transaction with a session variable that RLS policies read.
  withTenant<T>(tenantId: string, fn: (q: Query) => Promise<T>): Promise<T>;
}
type Query = <R>(sql: string, params: unknown[]) => Promise<R[]>;

interface Audit { record(event: Record<string, unknown>): void }
interface SignedUrls { forObject(key: string, ttlSeconds: number): Promise<string> }
interface TokenVerifier { verify(token: string): Promise<Principal | null> }

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DocumentService {
  constructor(
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
    private readonly urls: SignedUrls,
    private readonly audit: Audit,
  ) {}

  async download(bearer: string | undefined, documentId: string): Promise<string> {
    // Layer 1: authentication. Never trust identity headers set upstream.
    const principal = bearer ? await this.tokens.verify(bearer) : null;
    if (!principal) throw this.deny("authn", "missing or invalid token", { documentId });

    // Layer 2: input validation before the value reaches SQL or storage.
    if (!DOCUMENT_ID.test(documentId)) {
      throw this.deny("validation", "malformed document id", { documentId, userId: principal.userId });
    }

    // Layer 3: database-enforced tenant isolation (RLS) plus a parameterized query.
    const doc = await this.db.withTenant(principal.tenantId, async (query) => {
      const rows = await query<DocumentRow>(
        "SELECT id, tenant_id AS \"tenantId\", owner_id AS \"ownerId\", title, storage_key AS \"storageKey\" FROM documents WHERE id = $1",
        [documentId],
      );
      return rows[0];
    });
    if (!doc) throw this.deny("lookup", "not found or not visible", { documentId, userId: principal.userId });

    // Layer 4: application authorization, checked even though RLS already filtered.
    const sameTenant = constantTimeEqual(doc.tenantId, principal.tenantId);
    const allowed = sameTenant && (doc.ownerId === principal.userId || principal.roles.includes("case-admin"));
    if (!allowed) {
      // Reaching here means a lower layer let something through: alert, not just log.
      throw this.deny("authz", "object-level check failed", { documentId, userId: principal.userId, alert: true });
    }

    // Layer 5: hand out a short-lived, single-object URL instead of broad storage credentials.
    const url = await this.urls.forObject(doc.storageKey, 60);
    this.audit.record({ event: "document.download", documentId, userId: principal.userId, tenantId: principal.tenantId });
    return url;
  }

  private deny(layer: string, reason: string, context: Record<string, unknown>): AccessDenied {
    this.audit.record({ event: "access.denied", layer, reason, ...context });
    return new AccessDenied(layer, reason);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
```

数据库层存在于 SQL 之中，由一次迁移而不是由服务代码拥有：

```typescript
export const enableDocumentRls = `
  ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  ALTER TABLE documents FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON documents
    USING (tenant_id = current_setting('app.tenant_id')::uuid);
  -- The service role can read documents but cannot change policies or see other tables.
  GRANT SELECT ON documents TO document_reader;
`;
```

然后一个测试通过有意地破坏一层并检查另一层是否仍然有效，来证明各层是独立的：

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a cross-tenant document is refused even if RLS is misconfigured", async () => {
  const leakyDb: Db = {
    // Simulates a broken RLS policy that returns another tenant's row.
    withTenant: async (_tenant, fn) =>
      fn(async () => [{ id: "6f1c2a8e-0000-4000-8000-000000000001", tenantId: "other-firm", ownerId: "u-9", title: "Merger memo", storageKey: "k" }] as never[]),
  };
  const events: Record<string, unknown>[] = [];
  const service = new DocumentService(
    { verify: async () => ({ userId: "u-1", tenantId: "smith-legal", roles: [] }) },
    leakyDb,
    { forObject: async () => "https://storage.example.com/signed" },
    { record: (e) => events.push(e) },
  );

  await assert.rejects(service.download("token", "6f1c2a8e-0000-4000-8000-000000000001"), /authz/);
  assert.ok(events.some((e) => e.layer === "authz" && e.alert === true));
});
```

请注意，第 4 层中的应用程序检查在一个健康的系统中应该永远不会触发，因为行级安全已经过滤掉了这些行。这种冗余正是关键所在。当它确实触发时，它告诉你一个更低的层已经坏了，所以这次拒绝会作为一个告警被提出。

## 何时使用

- 资产的价值足够高，一个缺陷不应该足以让它暴露：个人数据、资金流动、凭据、健康记录。
- 系统很大或者生命周期很长，所以配置漂移以及绕过你的主要控制的新代码路径很可能出现。
- 好几个团队拥有通往数据的路径的不同部分，而你无法验证他们每一个人所做的每一次变更。
- 你必须满足一个期望分层控制和检测性控制的合规框架（NIST SP 800-53、ISO/IEC 27001、PCI DSS）。
- 你运行不受信任的代码或内容，例如插件、上传的文件或用户提供的模板。

## 何时不使用

- 作为不去修复一个已知的薄弱层的借口。一把好锁后面的一把坏锁仍然是一把坏锁，而攻击者会找到你以为没有人会走的那条路径。
- 当额外的层是带有同样盲点的同一项检查的副本时。那会增加代价，却不会增加纵深。
- 对于低价值的内部工具，在那里一次泄露的代价低于好几项控制带来的摩擦。保持一个合理的基线，然后就此止步。
- 当层会让系统变得如此复杂，以至于没有人理解整体的策略时。遵循[机制经济性](../机制经济性/)，优先选择更少的、独立的、易于理解的控制。
- 作为了解你的威胁的替代品。没有威胁模型的分层会分散精力；参见[威胁建模](../威胁建模/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有任何单一的缺陷或错误配置会让资产暴露 | 有更多的控制需要构建、配置并保持一致 |
| 减缓攻击者的速度，并创造检测到他们的机会 | 每一层都会增加延迟，以及又一种拒绝合法用户的方式 |
| 冗余的检查会揭示一个更低的层何时已经坏了 | 很容易创建出会一起失败的相互关联的“层” |
| 符合监管机构和审计师评估风险的方式 | 可能会滋生自满情绪（“另一层会拦住它的”） |
| 当一个组件被攻陷时限制影响范围 | 调试一次拒绝意味着要检查好几个地方 |

核心矛盾在于独立性与简单性之间。只有当各层因为不同的原因而失败时，它们才会有所帮助，这会把你推向由不同组件拥有的不同机制。但每一种新的机制都是你需要理解的更多东西，而一个被分散在网关、服务、数据库和存储桶之间的访问策略，比一个位于单一地方的策略更难推理。解决办法是在真正的信任边界处选择少数几层，让每一层都很简单，并独立地测试它们，就像示例中的“泄漏的数据库”测试所做的那样。

## 实现要点

- **画出路径，而不仅仅是正门。** 列出通往资产的每一条路线：管理控制台、批处理作业、备份、分析导出、支持工具。纵深防御最常在没有人画出来的那条路径上失败。
- **改变机制。** 把应用程序检查与数据库策略搭配起来，把网络分段与双向身份验证搭配起来，把代码审查与运行时监控搭配起来。
- **把一次更低层的拦截当作一次事件来对待。** 如果应用程序检查拒绝了某个行级安全本应已经隐藏的东西，那么就有什么东西坏了。为它发出告警。
- **在每一层都以关闭的方式失败。** 一个出错的层应当拒绝，如[故障安全默认](../故障安全默认/)中所描述的那样，否则一个攻击者可以通过让它抛出异常来禁用它。
- **与最小权限相结合。** 每一个组件应当只持有它这一层所需要的凭据，就像在[最小权限原则](../最小权限原则/)中那样，使一个被攻陷的组件无法移除它后面的各层。
- **不要把它与零信任混淆。** [零信任架构](../零信任架构/)是分层思想在网络上的一种具体应用：它去除了一个受信任的内部网络的概念，并对每一个请求进行身份验证。纵深防御是更广泛的原则，还涵盖了检测性控制和响应性控制。
- **通过移除层来进行测试。** 在测试或演练日中，禁用一项控制，并检查另一项控制是否能拦住攻击。

## 已知应用

- PostgreSQL 行级安全通常与应用程序层面的授权搭配使用，使租户隔离在应用程序代码中缺失一个过滤条件时仍然有效。
- Web 浏览器结合了站点隔离、进程沙箱、[内容安全策略](https://en.wikipedia.org/wiki/Content_Security_Policy)和同源检查，使一个单独的渲染器缺陷不会危及用户的其他站点。
- 云服务提供商建议把身份策略、网络控制、使用单独管理的密钥的加密以及日志记录结合起来，例如在 AWS Identity and Access Management（IAM）安全最佳实践中。
- NIST SP 800-160，美国关于系统安全工程的指南，把纵深防御列为可信系统的一项设计原则。

## 相关模式

- [最小权限原则](../最小权限原则/)：限制每一层和每一个组件能做的事情，使一次攻陷不会解锁其余的部分。
- [零信任架构](../零信任架构/)：应用于网络信任的纵深防御，在每一跳都进行身份验证。
- [完全仲裁](../完全仲裁/)：让每一层都检查每一次访问，而不仅仅是第一次。
- [输入验证](../输入验证/)：每一个信任边界处的一个典型的预防层。
- [沙箱](../沙箱/)：一个在代码被攻陷时限制损害的遏制层。
- [审计跟踪](../审计跟踪/)：告诉你一项控制已经失败的检测层。
- [舱壁](../舱壁/)：弹性方面的类比，隔离的是故障而不是攻击。
- [机制经济性](../机制经济性/)：让每一层保持足够小、以便能够做对的平衡力量。

## 参考文献与延伸阅读

- Joint Task Force，*Security and Privacy Controls for Information Systems and Organizations*，NIST Special Publication 800-53，第 5 修订版，National Institute of Standards and Technology，2020 年。<https://doi.org/10.6028/NIST.SP.800-53r5>
- Ron Ross、Mark Winstead 和 Michael McEvilley，*Engineering Trustworthy Secure Systems*，NIST Special Publication 800-160 第 1 卷，第 1 修订版，National Institute of Standards and Technology，2022 年。<https://doi.org/10.6028/NIST.SP.800-160v1r1>
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。<https://www.cl.cam.ac.uk/~rja14/book.html>
- Heather Adkins、Betsy Beyer、Paul Blankinship、Piotr Lewandowski、Ana Oprea 和 Adam Stubblefield，*Building Secure and Reliable Systems*，O'Reilly，2020 年。<https://google.github.io/building-secure-and-reliable-systems/>
- OWASP，“A01:2021 Broken Access Control”，OWASP Top 10。<https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- PostgreSQL Global Development Group，“Row Security Policies”，PostgreSQL 文档。<https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Amazon Web Services，“Security best practices in IAM”，AWS Identity and Access Management 用户指南。<https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Wikipedia，“Defense in depth (computing)”。<https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
