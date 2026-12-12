---
title: 权限分离
slug: 权限分离
category: security
kind: pattern
summary: 在允许一个敏感操作之前，要求两个或更多由不同的人、程序或凭据持有的独立条件，使任何单一的失败或背叛都不足以造成损害。
aliases:
  - 双人规则
  - 双重控制
  - 四眼原则
  - Two-person rule
  - Dual control
  - Four-eyes principle
tags:
  - saltzer-schroeder
  - access-control
  - insider-threat
  - approvals
related:
  - 最小权限原则
  - 特权分离
  - 多因素认证
  - 纵深防御
  - 完全仲裁
  - 审计跟踪
  - 基于角色的访问控制
  - 策略执行点
---
# 权限分离

## 概要

权限分离让一个敏感操作依赖于两个或更多的独立条件，而不是一个。一笔大额退款需要第二位审批人，一个生产密钥需要来自好几位保管人的份额，一次向主分支的合并需要一位不是作者的审查者。因为这些条件由不同的各方持有，一个被盗的密码、一次粗心的点击或者一个不诚实的内部人员都不再足以造成损害。

## 别名

双人规则（two-person rule）、双重控制（dual control）、四眼原则（four-eyes principle）。审计师在把同样的思想应用于业务流程时，通常说“职责分离”（segregation of duties 或 [separation of duties](https://en.wikipedia.org/wiki/Separation_of_duties)），而军事上的版本是用于核武器的[双人规则](https://en.wikipedia.org/wiki/Two-man_rule)（two-man rule）。

## 意图

确保没有任何单一的密钥、人员、程序或凭据足以执行一个一旦被滥用就会代价高昂的操作，使攻陷系统需要多个独立的失败同时发生。

## 问题

设想一家在线零售商的客户支持控制台。支持人员可以发放退款，这是合理的：大多数退款金额很小，而让客户等待会惹恼他们。一位支持人员发现，没有任何东西能阻止自己把一笔 4,000 美元的订单退款到一张自己控制的卡上，把工单标记为已解决，然后继续工作。三个月来没有人注意到。当财务部门终于核对账目时，审计日志显示，同一个账户请求、说明理由并执行了每一笔退款。

你可以用[最小权限原则](../最小权限原则/)来修复这个问题，把退款权限从支持人员那里拿走，但那样一来，每一笔合法的大额退款都要等待一位经理，而这位经理就成了一个单一的、负担过重的信任点。一个被钓鱼攻击的经理账户现在对攻击者来说比以往任何时候都更有价值。

Jerome Saltzer 和 Michael Schroeder 在 1975 年描述了出路：“一个需要两把钥匙才能打开的保护机制，比一个只要出示一把钥匙就允许访问的机制更稳健、更灵活。”他们的理由是，一旦两把钥匙由不同的各方持有，“任何单一的意外、欺骗或背信都不足以危及受保护的信息。”支持人员仍然可以发起退款。一位没有发起它的第二个人必须同意完全相同的这笔退款，然后资金才会流动。

## 背景与制约因素

- **有些操作很罕见，而一旦出错代价高昂。** 转移资金、删除客户数据、轮换根密钥以及部署到生产环境，都比阅读一个仪表盘值得更多的仪式。
- **内部人员和被盗的凭据看起来是一样的。** 一旦一个攻击者拥有了一个有效的会话，每一项单钥匙检查都会通过。第二把独立的钥匙提高了门槛。
- **摩擦会耗费真金白银。** 每一次额外的审批都会延误工作。如果每一个操作都需要两个人，人们就会不看就批准。
- **钥匙必须是真正独立的。** 来自同一个人的两次审批，或者由同一个共享账户支撑的两个“人”，给你带来的是这个模式的代价，却没有任何好处。
- **审批会过时。** 一位同意了退款 40 美元的同事并没有同意退款 4,000 美元，而一位在星期一批准的经理到星期五可能已经离开了公司。
- **共谋者是存在的。** 两把钥匙能阻止一个坏人，而不是两个合作的坏人。这个模式提高了滥用的代价；它并不能让滥用变得不可能。

## 解决方案

识别出那些一个单一的被攻陷方就可能造成严重损害的操作。为其中每一个定义一个策略，指明所需的独立条件以及谁可以提供它们。然后在操作执行的地方强制执行这个策略，而不仅仅是在用户界面中。

参与者有：

- **请求者**：提出操作的主体。请求就是第一把钥匙。
- **审批者**：提供额外钥匙的主体。他们必须与请求者不同，彼此之间也必须不同，并且必须在操作运行的那一刻持有正确的角色。
- **待处理操作**：一份对所提议内容的不可变记录，带有一个审批与之绑定的摘要，使任何人都无法在审批之后修改金额。
- **双重控制关卡**：记录请求和审批、检查策略，并且只执行一次操作的组件。
- **审计跟踪**：一份只追加的记录，记录谁请求了、谁批准了以及运行了什么，使分离在事后是可见的。

“钥匙”不一定是人。Saltzer 和 Schroeder 指出，这条原则适用于“任何在允许访问之前必须满足两个或更多条件的情形”。一次既需要一个通过的构建签名、又需要一次人工审批的部署，或者一个需要五位保管人中三位的份额的秘密，也都是权限分离。

让这个模式与它的邻居区分开来。[特权分离](../特权分离/)把一个程序拆分为具有不同权限的进程，使解析器中的一个缺陷无法触及私钥；它关注的是代码的结构，而不是要求好几个独立的审批。[多因素认证](../多因素认证/)要求一个人提供好几种身份证明；它让冒充变得更难，但仍然允许那一个人单独行事。权限分离要求的是多个参与方。

## 结构

```mermaid
sequenceDiagram
    participant Agent as Requester (agent)
    participant Gate as Dual-control gate
    participant Lead as Approver (finance)
    participant Pay as Payments API
    participant Log as Audit trail
    Agent->>Gate: request(refund)
    Gate->>Log: requested, digest D
    Gate-->>Lead: notify pending action
    Lead->>Gate: approve(id, digest D)
    Gate->>Gate: check distinct, role, digest, MFA
    Gate->>Log: approved by Lead
    Agent->>Gate: execute(id)
    Gate->>Gate: re-check policy at execution time
    Gate->>Pay: refund(payload)
    Gate->>Log: executed
```

请求者提出一个操作，关卡把它冻结下来，计算载荷的一个摘要。审批者看到同样的载荷，并批准那个摘要，而不是一个以后可能会指向别的东西的操作 ID。在执行时，关卡会再次检查策略，因为角色可能在审批与执行之间被撤销，然后只运行一次操作。

## 示例

这个关卡在一个客户支持控制台中保护大额退款。500 美元以下的退款直接通过；更大的退款需要一位不是请求者、并且最近通过了多因素认证的财务审批者。

```typescript
import { createHash, randomUUID } from "node:crypto";

type Role = "support-agent" | "finance-approver";

export interface Principal {
  id: string;
  roles: ReadonlySet<Role>;
  lastMfaAt?: Date;
}

export interface PrincipalDirectory {
  lookup(id: string): Promise<Principal | undefined>;
}

export interface AuditLog {
  record(event: { actionId: string; type: string; actor: string; detail?: string }): Promise<void>;
}

interface Approval {
  approverId: string;
  approvedAt: Date;
  payloadDigest: string;
}

type ActionStatus = "pending" | "executed" | "failed" | "expired";

export interface PendingAction<T> {
  readonly id: string;
  readonly payload: Readonly<T>;
  readonly payloadDigest: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  approvals: Approval[];
  status: ActionStatus;
}

export interface DualControlPolicy {
  requiredApprovals: number; // approvals in addition to the requester
  approverRole: Role;
  maxAgeMs: number;          // pending actions expire
  mfaFreshnessMs: number;    // approvers must have passed MFA recently
}

export class DualControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualControlError";
  }
}

function digestOf(payload: object): string {
  // Sorted keys give a stable encoding for flat payloads.
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(canonical).digest("hex");
}

export class DualControlGate<T extends object> {
  private readonly actions = new Map<string, PendingAction<T>>();

  constructor(
    private readonly policy: DualControlPolicy,
    private readonly directory: PrincipalDirectory,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async request(requester: Principal, payload: T): Promise<PendingAction<T>> {
    const frozen = Object.freeze(structuredClone(payload));
    const action: PendingAction<T> = {
      id: randomUUID(),
      payload: frozen,
      payloadDigest: digestOf(frozen),
      requestedBy: requester.id,
      requestedAt: this.now(),
      approvals: [],
      status: "pending",
    };
    this.actions.set(action.id, action);
    await this.audit.record({ actionId: action.id, type: "requested", actor: requester.id, detail: action.payloadDigest });
    return action;
  }

  async approve(actionId: string, approver: Principal, digestShownToApprover: string): Promise<void> {
    const action = this.pending(actionId);
    if (approver.id === action.requestedBy) throw new DualControlError("You cannot approve your own request.");
    if (!approver.roles.has(this.policy.approverRole)) throw new DualControlError("Approver lacks the required role.");
    if (action.approvals.some((a) => a.approverId === approver.id)) throw new DualControlError("Already approved by this person.");
    if (digestShownToApprover !== action.payloadDigest) throw new DualControlError("The request changed since you reviewed it.");
    if (!approver.lastMfaAt || this.now().getTime() - approver.lastMfaAt.getTime() > this.policy.mfaFreshnessMs) {
      throw new DualControlError("Re-authenticate with MFA before approving.");
    }
    action.approvals.push({ approverId: approver.id, approvedAt: this.now(), payloadDigest: action.payloadDigest });
    await this.audit.record({ actionId, type: "approved", actor: approver.id });
  }

  async execute(actionId: string, executor: Principal, run: (payload: Readonly<T>) => Promise<void>): Promise<void> {
    const action = this.pending(actionId);
    const valid = new Set<string>();
    for (const approval of action.approvals) {
      // Re-check at execution time: roles can be revoked after approval.
      const current = await this.directory.lookup(approval.approverId);
      if (
        current?.roles.has(this.policy.approverRole) &&
        current.id !== action.requestedBy &&
        approval.payloadDigest === action.payloadDigest
      ) {
        valid.add(current.id);
      }
    }
    if (valid.size < this.policy.requiredApprovals) {
      throw new DualControlError(`Needs ${this.policy.requiredApprovals} approvals, has ${valid.size}.`);
    }
    action.status = "executed"; // claim before running so a double click cannot run it twice
    try {
      await run(action.payload);
      await this.audit.record({ actionId, type: "executed", actor: executor.id });
    } catch (error) {
      action.status = "failed";
      await this.audit.record({ actionId, type: "failed", actor: executor.id, detail: String(error) });
      throw error;
    }
  }

  private pending(actionId: string): PendingAction<T> {
    const action = this.actions.get(actionId);
    if (!action) throw new DualControlError("Unknown action.");
    if (action.status !== "pending") throw new DualControlError(`Action is ${action.status}.`);
    if (this.now().getTime() - action.requestedAt.getTime() > this.policy.maxAgeMs) {
      action.status = "expired";
      throw new DualControlError("Action expired; submit it again.");
    }
    return action;
  }
}
```

下面是接入退款流程的关卡。阈值让日常的退款保持快速，并把第二把钥匙留给那些重要的情况。

```typescript
interface RefundRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

declare const directory: PrincipalDirectory;
declare const auditLog: AuditLog;
declare const payments: { refund(request: Readonly<RefundRequest>): Promise<void> };
declare function notifyFinance(actionId: string, digest: string): Promise<void>;

const LARGE_REFUND_CENTS = 50_000;

const largeRefunds = new DualControlGate<RefundRequest>(
  { requiredApprovals: 1, approverRole: "finance-approver", maxAgeMs: 24 * 60 * 60 * 1000, mfaFreshnessMs: 15 * 60 * 1000 },
  directory,
  auditLog,
);

export async function requestRefund(agent: Principal, refund: RefundRequest): Promise<string> {
  if (refund.amountCents < LARGE_REFUND_CENTS) {
    await payments.refund(refund);
    return "refunded";
  }
  const action = await largeRefunds.request(agent, refund);
  await notifyFinance(action.id, action.payloadDigest);
  return `awaiting approval (${action.id})`;
}

// Called from the finance reviewer's session after they have read the refund details.
export async function approveAndRun(reviewer: Principal, actionId: string, digestOnScreen: string): Promise<void> {
  await largeRefunds.approve(actionId, reviewer, digestOnScreen);
  await largeRefunds.execute(actionId, reviewer, (refund) => payments.refund(refund));
}
```

三个细节承载了安全性。审批被绑定到载荷的一个摘要上，所以请求者无法在审批之后修改金额。请求者永远不能被算作一位审批者。而关卡在执行时会重新读取审批者的角色，这是应用于审批本身的[完全仲裁](../完全仲裁/)。在生产环境中，待处理操作存在于一个数据库中，在状态列上带有一个唯一约束或条件更新，所以两台服务器无法执行同一个操作。

## 何时使用

- 转移资金、授予访问或销毁数据、且超过一个有意义的阈值的操作。
- 对生产系统的变更：部署、基础设施变更、数据库迁移、涉及计费的功能开关。
- 根秘密、签名密钥和紧急破窗账户的管理。
- 审计师期望职责分离的受监管流程，例如支付、薪资和财务报告。
- 任何一个内部人员或一个单一的被盗会话就可能造成你无法撤销的损害的操作。

## 何时不使用

- 例行的、可逆的、低价值的操作。为一笔 5 美元的退款设置第二位审批者，会教会人们盲目地点击“批准”。
- 团队太小，无法在每一个班次都有两个独立的人员。一条在凌晨 3 点阻挡唯一一位值班工程师的规则会被绕过，而绕过的结果会比没有规则更糟。
- 作为身份验证或授权的替代品。来自未经验证的会话的两次审批就是两次猜测。
- 时间紧迫的安全操作，例如停止一个失控的作业，在那里一个人必须能够立即行动。改为使用一条带有响亮告警和事后审查的紧急破窗路径。
- 当两把钥匙在实践中最终由同一方控制时，例如一个成员们例行公事地互相批准对方的工作而不去阅读它的团队。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有任何单一的被攻陷账户或内部人员能够完成这个操作 | 为每一个受保护的操作增加了延迟 |
| 使共谋成为必要，而共谋更难也更容易被发现 | 走过场的审批会带来一种虚假的安全感 |
| 自然地形成了一份谁同意了什么的审计跟踪 | 需要足够多具有正确角色的独立人员 |
| 能拦住诚实的错误，而不仅仅是恶意 | 审批工作流增加了需要测试的状态、过期和边缘情况 |
| 满足监管上的职责分离要求 | 两个共谋的参与方仍然能够击败它 |

核心矛盾在于保证与吞吐量之间。每一把额外的钥匙都降低了一次失败造成损害的可能性，而每一把额外的钥匙也都拖慢了从事合法工作的人。如果第二把钥匙给起来很容易，人们就会不假思索地给出它，而这个模式就会退化为表演。只在不利后果很大的地方使用第二把钥匙，让审批者确切地看到他们所批准的内容，并让数量保持足够低，使每一次审批都能得到真正的关注。

## 实现要点

- **把审批绑定到内容上。** 批准确切载荷的一个摘要，而不是一个工单号。向审批者展示解码后的载荷，而不是请求者写的一份摘要。
- **在服务器上强制执行。** 隐藏“执行”按钮并不是强制执行。检查应当位于副作用发生的地方，通常位于一个[策略执行点](../策略执行点/)之后。
- **正确地检查独立性。** 拒绝自我审批、重复的审批以及好几个人共享的服务账户。如果你的目录知道汇报关系，考虑拒绝来自请求者直接下属的审批。
- **让审批过期。** 一个等了好几周才得到审批的待处理操作应当被重新提交。
- **使用阈值和角色。** [基于角色的访问控制](../基于角色的访问控制/)定义了谁可以提供每一把钥匙；一个阈值决定了究竟何时需要第二把钥匙。
- **当人就是钥匙时，用密码学的方式拆分秘密。** [Shamir 秘密共享](https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing)让 n 位保管人中的任意 k 位可以重建一个密钥，而更少的人则什么也得不到。
- **留意共谋的信号。** 总是互相批准的搭档、在请求之后几秒钟就做出的审批，以及在工作时间之外的审批，都值得在[审计跟踪](../审计跟踪/)中进行审查。
- **测试否定的路径。** 自我审批、一个被修改的载荷、一个被撤销的审批者、一个过期的请求以及并发执行，都应当各有一个测试。

## 已知应用

- 诸如 GitHub 之类的代码托管平台提供受保护的分支，要求在合并之前有批准的审查，而一个拉取请求的作者不能批准它。
- HashiCorp Vault 的默认封印使用 Shamir 秘密共享，所以在一个被封印的 Vault 可以被解封之前，必须有好几位密钥持有人提供解封密钥份额。
- 由 IANA 举行的 DNSSEC 根密钥签名仪式，要求在根密钥可以被使用之前，有好几位受信任的社区代表和工作人员在场。
- 几十年来，银行系统一直对电汇和金库访问使用双重控制，而需要客户的钥匙和银行的钥匙同时使用的银行保险箱，正是 Saltzer 和 Schroeder 所用的例子。
- 核指挥系统使用双人规则，这篇 1975 年的论文也引用了它。

## 相关模式

- [最小权限原则](../最小权限原则/)：给予每一方尽可能少的东西；权限分离则对最危险的操作要求多个参与方。
- [特权分离](../特权分离/)：一个名字相似但不同的思想，把一个程序拆分为具有不同权限的进程。
- [多因素认证](../多因素认证/)：来自一个人的多种证明；常常被要求用于审批者，但并不能替代第二个人。
- [纵深防御](../纵深防御/)：把独立的控制分层；权限分离是针对高价值操作的一层。
- [完全仲裁](../完全仲裁/)：在执行时重新检查权限，让审批保持诚实。
- [审计跟踪](../审计跟踪/)：记录谁持有每一把钥匙，这让共谋变得可以被发现。
- [基于角色的访问控制](../基于角色的访问控制/)：定义谁可以请求以及谁可以审批。
- [策略执行点](../策略执行点/)：多钥匙检查被强制执行的地方。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。第 I.A.3 节把权限分离列为八条设计原则之一。<https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia，“Saltzer and Schroeder's design principles”。<https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Ross Anderson，*Security Engineering: A Guide to Building Dependable Distributed Systems*，第 3 版，Wiley，2020 年。涵盖了银行业中的双重控制和双人规则。<https://www.cl.cam.ac.uk/~rja14/book.html>
- Matt Bishop，*Computer Security: Art and Science*，第 2 版，Addison-Wesley，2018 年。
- Richard E. Smith，“A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles”，*IEEE Security & Privacy*，第 10 卷，第 6 期，2012 年。
- NIST，*Security and Privacy Controls for Information Systems and Organizations*，Special Publication 800-53 第 5 修订版，2020 年，控制项 AC-5“Separation of Duties”。
- Niels Provos、Markus Friedl 和 Peter Honeyman，“Preventing Privilege Escalation”，第 12 届 USENIX Security Symposium，2003 年。特权分离的起源，可用于对比。<https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- GitHub 文档，“About protected branches”。<https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- HashiCorp，“Seal/Unseal”，Vault 文档。<https://developer.hashicorp.com/vault/docs/concepts/seal>
- Wikipedia，“Two-man rule”。<https://en.wikipedia.org/wiki/Two-man_rule>
