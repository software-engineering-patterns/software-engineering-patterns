---
title: 审计跟踪
slug: 审计跟踪
category: security
kind: pattern
summary: 在一个只追加的、篡改可察觉的、与它所描述的数据分开保存的日志中，记录谁对哪一项资源、在何时、从何处、出于什么原因做了什么。
aliases:
  - 审计日志
  - 审计记录
  - Audit Log
  - Audit Logging
tags:
  - accountability
  - non-repudiation
  - compliance
  - logging
  - forensics
related:
  - 威胁建模
  - 结构化日志
  - 日志聚合
  - 事件溯源
  - 关联标识符
  - 权限分离
  - 最小权限原则
  - 事务发件箱
---
# 审计跟踪

## 概要

审计跟踪是一份按时间顺序排列的、只追加的、与安全相关的操作的记录：谁做了什么，对哪一项资源，在何时，从何处，结果如何，以及最好还有为什么。它存在的目的是让某人以后可以重建并证明发生了什么，无论那个人是一位事件响应人员、一位审计师，还是一位对一笔扣款提出异议的客户。一个好的审计跟踪对于它所涵盖的操作是完整的，难以在不被察觉的情况下被篡改，并且与它所监视的人员和系统分开保存。

## 别名

审计日志（audit log）、审计记录（audit logging）、活动日志（activity log）。云提供商为他们自己的版本使用诸如“审计日志”和“活动日志”之类的名称。

## 意图

让操作在事后可以被追溯归属并且可以被证明，使你能够发现滥用、调查事件、履行监管义务并解决争议，而无需信任相关人员的记忆或诚实。

## 问题

一个财务团队注意到某一周的退款比平常高出 40%。大部分是通过客服控制台进行的。账本表显示了每一笔退款的金额、订单以及一个 `updated_at` 时间戳，而应用程序日志显示了对 `POST /refunds` 的 HTTP 请求及其状态码。仅此而已。

现在试着回答财务团队提出的问题。是哪一位客服人员发放了退款 88231？这一行账本被更新了两次；之前的值是什么？这位客服人员的经理批准了那几笔大额退款吗，还是说这位客服人员直接在管理工具中修改了批准标志？应用程序日志是否在 14 天之后被轮换掉了？一位有数据库访问权限的工程师是否可能编辑过这些行和日志？没有人说得清。应用程序日志是为了调试而写的，所以它们是被采样的、无结构的、充满噪声的、保留时间很短的，并且可以被写入账本的同一批服务账户写入。账本本身只保存当前状态。

这就是 STRIDE 中的抵赖威胁变成了现实：某人执行了一个操作，而系统无法证明是谁，也无法证明记录没有被篡改。同样的缺口在一次泄露调查中（攻击者接触了哪些账户？）、在要求访问记录的受监管行业中，以及在面对说“我从来没有改过那个设置”的客户时，都会造成伤害。

## 背景与制约因素

- **问责需要归属。** 只有当一个操作与一个经过身份验证的身份绑定在一起时，它才是可审计的，包括一个服务或一个模拟会话背后的那个人。
- **内部人员是威胁模型的一部分。** 管理员、工程师和客服人员拥有合法的访问权限，并且可能滥用它。记录必须能经受住他们掩盖踪迹的企图。
- **完整性和原子性很重要。** 如果业务变更提交了，而它的审计记录丢失了，跟踪就会通过遗漏来撒谎。
- **数量和成本与覆盖范围相互竞争。** 记录每一行的每一次读取代价高昂，并且会淹没信号；记录得太少则会遗漏你所需要的那个操作。
- **审计数据本身就是敏感的。** 它常常包含个人数据，必须遵守隐私法律和保留期限，同时还要抵御删除。
- **监管设定了要求。** 诸如 PCI DSS、HIPAA、SOX 和 FDA 21 CFR Part 11 之类的框架要求为特定的操作保留审计记录，并设定了保留期望。
- **调试日志不是审计日志。** 运维日志是为工程师优化的，并且格式经常变化；审计记录需要一个稳定的模式和更长的寿命。

## 解决方案

把审计记录视为一种一等的数据产品，它有自己的模式、写入路径、存储和访问控制。

每一条**审计记录**都回答一组固定的问题，这与 NIST SP 800-92 和 OWASP Logging Cheat Sheet 中的指导一致：

- **谁**：经过身份验证的行为者（用户、服务或 API 客户端），加上任何模拟或委托会话背后的真实用户。
- **什么**：操作，用一个受控词汇表中的名称命名，例如 `refund.issued` 或 `role.granted`，以及它的结果（成功、被拒绝、失败）。
- **哪一个**：目标资源的类型和标识符，对于变更，还有重要字段的之前和之后的值。
- **何时**：一个受信任的、经过同步的 UTC 时间戳。
- **何处**：源 IP 地址、设备或客户端，以及记录它的服务。
- **为什么**：当操作需要时，一个原因、工单或批准引用。
- **关联**：一个把记录链接到运维日志的请求或追踪标识符。

**写入路径**把审计条目与它所描述的变更原子地记录下来，要么在同一个数据库事务中，要么通过一个[事务发件箱](../事务发件箱/)，使任何一方都不能在没有另一方的情况下存在。被拒绝的尝试也会被记录；它们常常是最有意思的条目。

**存储**是只追加的：没有更新，除了通过一个明确的保留流程之外没有删除。完整性来自存储控制（[一次写入，多次读取](https://en.wikipedia.org/wiki/Write_once_read_many)的存储桶、对象锁定、一个单独的账户）和密码学的结合，通常是一个[哈希链](https://en.wikipedia.org/wiki/Hash_chain)或[默克尔树](https://en.wikipedia.org/wiki/Merkle_tree)，使任何修改或删除都会破坏验证。这让日志成为篡改可察觉的；它无法让日志在一个控制了一切的人面前做到防篡改，这正是为什么把定期的检查点锚定在别处很重要。

**访问**遵循[权限分离](../权限分离/)：执行被审计操作的人无法修改或删除跟踪，而读取它本身也会被审计。

参与者有**被审计的服务**（发出记录）、**审计写入器**（验证、丰富、链接并存储）、**审计存储**、**验证器**（按计划检查完整性），以及**消费者**（调查人员、审计师、一个[安全信息和事件管理](https://en.wikipedia.org/wiki/Security_information_and_event_management)（SIEM）系统，以及诸如面向客户的活动历史之类的产品功能）。

## 结构

```mermaid
sequenceDiagram
    participant Agent as Support agent
    participant Svc as Refund service
    participant DB as Ledger DB
    participant AW as Audit writer
    participant Store as Audit store (append-only)
    participant Ver as Verifier
    Agent->>Svc: POST /refunds (reason, approval)
    Svc->>DB: begin transaction
    Svc->>DB: insert refund
    Svc->>AW: record(actor, action, target, before, after)
    AW->>Store: append entry with prevHash and hash
    Svc->>DB: commit
    Ver->>Store: periodically recompute chain
    Ver-->>Ver: alert on mismatch, publish checkpoint
```

退款和它的审计条目一起提交。写入器通过哈希把每一个条目链接到前一个条目。一个以不同凭据运行的验证器重新计算链，并把最新的头部哈希发布到一个单独的系统中，使改写历史需要同时攻陷两个地方。

## 示例

这个 TypeScript 审计写入器在每一条记录的一个规范序列化之上使用一个哈希链。它在调用者的数据库事务之内运行，所以记录和业务变更是原子的。

```typescript
import { createHash, randomUUID } from "node:crypto";

export type AuditOutcome = "success" | "denied" | "failed";

export interface AuditActor {
  type: "user" | "service" | "api-client";
  id: string;
  onBehalfOf?: string; // the user being impersonated or represented; id stays the real actor
}

export interface AuditInput {
  actor: AuditActor;
  action: string;           // controlled vocabulary, for example "refund.issued"
  target: { type: string; id: string };
  outcome: AuditOutcome;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  sourceIp?: string;
  correlationId: string;
}

export interface AuditEntry extends AuditInput {
  id: string;
  sequence: number;
  occurredAt: string; // ISO 8601, UTC
  prevHash: string;
  hash: string;
}

// The store exposes append and read only; there is no update or delete.
export interface AuditStore {
  lastEntry(): Promise<AuditEntry | undefined>;
  append(entry: AuditEntry): Promise<void>;
  readRange(fromSequence: number, toSequence: number): Promise<AuditEntry[]>;
}

const GENESIS = "0".repeat(64);

// Stable key order so the same record always hashes the same way.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashEntry(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonical(entry)).digest("hex");
}

export class AuditWriter {
  constructor(private readonly store: AuditStore, private readonly now: () => Date = () => new Date()) {}

  // Call with a store bound to the caller's transaction; concurrent writers
  // must be serialized (for example with a row lock on the chain head).
  async record(input: AuditInput): Promise<AuditEntry> {
    const previous = await this.store.lastEntry();
    const unsigned: Omit<AuditEntry, "hash"> = {
      ...input,
      id: randomUUID(),
      sequence: (previous?.sequence ?? 0) + 1,
      occurredAt: this.now().toISOString(),
      prevHash: previous?.hash ?? GENESIS,
    };
    const entry: AuditEntry = { ...unsigned, hash: hashEntry(unsigned) };
    await this.store.append(entry);
    return entry;
  }
}

export interface VerificationResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
  headHash?: string;
}

export async function verifyChain(store: AuditStore, from: number, to: number, expectedPrevHash = GENESIS): Promise<VerificationResult> {
  const entries = await store.readRange(from, to);
  let prevHash = expectedPrevHash;
  let expectedSequence = from;
  for (const entry of entries) {
    const { hash, ...unsigned } = entry;
    const gap = entry.sequence !== expectedSequence;
    if (gap || entry.prevHash !== prevHash || hashEntry(unsigned) !== hash) {
      return { ok: false, checked: entry.sequence - from, brokenAt: entry.sequence };
    }
    prevHash = hash;
    expectedSequence++;
  }
  return { ok: true, checked: entries.length, headHash: prevHash };
}
```

下面是它在退款流程中的样子。退款和它的审计条目共享一个事务，一次被拒绝的尝试也会被记录，而一个每晚运行的作业会验证链，并把头部哈希发布到别处。

```typescript
interface Session { userId: string; impersonatedBy?: string; ip: string; requestId: string; roles: string[] }
interface Tx { refunds: RefundRepository; audit: AuditStore }
interface RefundRepository {
  findOrder(orderId: string): Promise<{ id: string; totalCents: number; refundedCents: number } | undefined>;
  insertRefund(refund: { orderId: string; amountCents: number; issuedBy: string; reason: string }): Promise<string>;
}
declare function withTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;

export async function issueRefund(session: Session, orderId: string, amountCents: number, reason: string): Promise<string> {
  return withTransaction(async (tx) => {
    const audit = new AuditWriter(tx.audit);
    const actor: AuditActor = session.impersonatedBy
      ? { type: "user", id: session.impersonatedBy, onBehalfOf: session.userId }
      : { type: "user", id: session.userId };
    const base = { actor, target: { type: "order", id: orderId }, sourceIp: session.ip, correlationId: session.requestId, reason };

    const order = await tx.refunds.findOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const limit = session.roles.includes("refund-approver") ? Infinity : 50_000;
    if (amountCents > limit || order.refundedCents + amountCents > order.totalCents) {
      await audit.record({ ...base, action: "refund.issued", outcome: "denied", after: { amountCents } });
      return "denied";
    }

    const refundId = await tx.refunds.insertRefund({ orderId, amountCents, issuedBy: session.userId, reason });
    await audit.record({
      ...base,
      action: "refund.issued",
      outcome: "success",
      before: { refundedCents: order.refundedCents },
      after: { refundedCents: order.refundedCents + amountCents, refundId },
    });
    return refundId;
  });
}

// Nightly job, run with read-only credentials to the audit store.
declare const readOnlyAuditStore: AuditStore;
declare function publishCheckpoint(sequence: number, headHash: string): Promise<void>;
declare function alertSecurityTeam(message: string): Promise<void>;

export async function nightlyVerification(lastVerified: { sequence: number; hash: string }, head: number): Promise<void> {
  const result = await verifyChain(readOnlyAuditStore, lastVerified.sequence + 1, head, lastVerified.hash);
  if (!result.ok) {
    await alertSecurityTeam(`Audit chain broken at sequence ${result.brokenAt}`);
    return;
  }
  if (result.headHash) await publishCheckpoint(head, result.headHash);
}
```

一次被拒绝的尝试正常返回，而不是抛出异常，所以它的审计条目会被提交。如果代码抛出了异常，事务就会回滚，并把这次尝试的证据一并带走，这是一个微妙而常见的缺陷。

## 何时使用

- 操作会转移资金、更改权限，或者暴露个人、健康或财务数据。
- 特权用户（管理员、客服人员、值班工程师）可以对其他人的数据进行操作，包括通过模拟。
- 你的威胁模型列出了抵赖威胁，或者内部人员滥用是一个可信的风险。
- 监管或合同要求访问和变更的记录（例如 PCI DSS、HIPAA、SOX 或 SOC 2 审计）。
- 客户需要一份值得信赖的历史，例如一个 SaaS 管理面板中的组织活动日志。
- 你需要取证证据来确定一次泄露的范围：一个攻击者接触了哪些账户和记录。

## 何时不使用

- 作为运维日志、指标或追踪的替代品。调试属于[结构化日志](../结构化日志/)和追踪；把堆栈跟踪放进审计跟踪会毁掉它的信号。
- 用于记录每一条低敏感度记录的每一次读取。审计重要的东西；全面的捕获会带来成本和隐私责任，却不会增加问责。
- 当你希望让历史成为状态的事实来源时。那是[事件溯源](../事件溯源/)；审计跟踪在状态之外记录操作，而不是取代状态。
- 用于在之前和之后的值中存储秘密、密码、完整的卡号或令牌。屏蔽或省略它们。
- 当没有计划去审查、据以告警或保留这些数据时。一个没有人阅读的审计跟踪，大多只是满足了一个勾选框。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 让操作可以被追溯归属，让争议可以被解决 | 给每一个被审计的操作增加了一次写入，常常是在事务之内 |
| 发现内部人员的滥用，并支持事件响应 | 篡改可察觉性需要在系统之外管理密钥或检查点 |
| 满足监管和合同上的记录保存义务 | 存储了本身必须受到保护并最终被删除的敏感数据 |
| 仅仅凭借存在就能威慑滥用 | 单一的哈希链会让写入串行化，并可能成为一个瓶颈 |
| 使面向客户的活动历史成为可能 | 一旦审计师依赖于某种格式，模式变更就很困难 |

核心矛盾在于证据强度与实用性之间。最强的审计跟踪是同步的、完整的、经过密码学链接的、在外部锚定的，并且保留多年；它也是运行起来最慢、最昂贵的。一个实用的设计会选择一个清晰的范围（你的威胁模型认为需要不可否认性的那些操作），让那些记录与变更原子化，并从存储控制和定期验证的组合中获得完整性，而不是为每一条记录签名。诚实地说明你实际提供的是哪一种保证：“在检查点存储没有同时被攻陷的前提下是篡改可察觉的”是一种真实的、有用的属性；“防篡改”通常不是。

## 实现要点

- **用一个固定的词汇表来命名操作。** `resource.verb` 形式的名称（`user.login`、`role.granted`、`export.downloaded`）让查询和告警变得可靠。
- **记录身份，而不仅仅是一个用户名。** 在模拟期间同时捕获行为身份和原始用户，对于机器到机器的调用则捕获客户端 ID。
- **使用受信任的时间。** 同步时钟并记录 UTC。一个[关联标识符](../关联标识符/)把审计条目链接到运维日志和追踪。
- **让跟踪处于被审计者够不着的地方。** 遵循[最小权限原则](../最小权限原则/)，写入一个单独的存储或账户，只给应用程序只追加的权限，并对归档使用对象锁定或 WORM 存储。
- **扩展链。** 一个单一的全局链会让写入串行化。按租户或时间窗口对链进行分区，或者像 Certificate Transparency 那样，把条目批量放入带有签名根的默克尔树中。
- **把保留和隐私放在一起规划。** 定义每一种操作类型保留多久。如果个人数据必须可以被擦除，就通过引用存储它，或者用一个你可以销毁的按主体的密钥加密它，而不是删除条目并破坏链。
- **发送到监控。** 通过[日志聚合](../日志聚合/)把审计记录转发到一个 SIEM 中，并针对诸如被拒绝操作的激增或在工作时间之外授予特权之类的模式发出告警。OWASP 把日志记录和监控不足列为它的首要 Web 应用程序风险之一。
- **测试它。** 在集成测试中断言每一个敏感端点都恰好产生一条带有预期字段的审计记录，包括在被拒绝时。

## 已知应用

- AWS CloudTrail 记录 AWS 账户中的 API 活动，并提供使用经过 SHA-256 哈希并签名的摘要文件进行日志文件完整性验证的功能。
- Google Cloud Audit Logs 和 Azure Activity Log 在它们各自的云中记录管理和数据访问操作。
- Linux 审计框架（`auditd`）根据配置的规则记录系统调用和文件访问。
- pgAudit 为 PostgreSQL 添加了详细的会话和对象审计日志。
- GitHub 提供了记录管理操作的组织和企业审计日志。
- Certificate Transparency（RFC 6962）运行着已签发 TLS 证书的公开的、只追加的默克尔树日志，这是一个大规模的篡改可察觉审计跟踪。

## 相关模式

- [威胁建模](../威胁建模/)：识别抵赖威胁以及需要审计的操作。
- [结构化日志](../结构化日志/)：面向工程师的运维日志；可以共享格式上的思路，但要在模式、存储和保留上让审计记录保持分离。
- [日志聚合](../日志聚合/)：传输并集中日志；审计记录常常通过它流向一个 SIEM，但完整性必须端到端地保持。
- [事件溯源](../事件溯源/)：把状态存储为一个事件序列；它免费给了你历史，但事件描述的是领域事实，而不一定是谁做了它们或者为什么。
- [事务发件箱](../事务发件箱/)：当审计存储是一个单独的系统时，把审计记录与变更原子地提交的一种方式。
- [关联标识符](../关联标识符/)：把一个审计条目与它周围的请求、追踪和日志联系起来。
- [权限分离](../权限分离/)：采取行动的人不应当是可以修改记录的人。
- [最小权限原则](../最小权限原则/)：应用程序获得对跟踪的只追加权限，仅此而已。

## 参考文献与延伸阅读

- Karen Kent 和 Murugiah Souppaya，*Guide to Computer Security Log Management*，NIST Special Publication 800-92，National Institute of Standards and Technology，2006 年。<https://csrc.nist.gov/pubs/sp/800/92/final>
- Joint Task Force，*Security and Privacy Controls for Information Systems and Organizations*，NIST Special Publication 800-53 第 5 修订版，2020 年。参见审计与问责（AU）控制族。<https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final>
- OWASP，“Logging Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- OWASP，“A09:2021 Security Logging and Monitoring Failures”，OWASP Top 10，2021 年。<https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/>
- Martin Fowler，“Audit Log”，martinfowler.com。<https://martinfowler.com/eaaDev/AuditLog.html>
- Bruce Schneier 和 John Kelsey，“Secure Audit Logs to Support Computer Forensics”，*ACM Transactions on Information and System Security*，1999 年。
- Scott A. Crosby 和 Dan S. Wallach，“Efficient Data Structures for Tamper-Evident Logging”，第 18 届 USENIX Security Symposium，2009 年。<https://www.usenix.org/legacy/event/sec09/tech/full_papers/crosby.pdf>
- Ben Laurie、Adam Langley 和 Emilia Kasper，“Certificate Transparency”，RFC 6962，IETF，2013 年。<https://www.rfc-editor.org/rfc/rfc6962>
- Amazon Web Services，“Validating CloudTrail log file integrity”，AWS CloudTrail 用户指南。<https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html>
- Wikipedia，“Audit trail”。<https://en.wikipedia.org/wiki/Audit_trail>
