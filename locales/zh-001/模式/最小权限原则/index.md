---
title: 最小权限原则
slug: 最小权限原则
category: security
kind: pattern
summary: 只给每一个用户、进程和组件它当前的工作所需要的权限，并且只在它需要的时间之内给予。
aliases:
  - 最小权限
  - 最小授权原则
  - Least Privilege
  - Principle of Least Authority
  - Principle of Minimal Privilege
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - 纵深防御
  - 权限分离
  - 特权分离
  - 基于能力的安全
  - 基于角色的访问控制
  - 密钥管理
  - 最少公共机制
  - 沙箱
---
# 最小权限原则

## 概要

最小权限原则是说，每一个程序和每一个用户都应当以完成手头工作所需的最小权限集合来运行。当出现问题时，无论是通过一个缺陷、一个被盗的凭据还是一个恶意的内部人员，损害都会被限制在那个身份被允许做的事情之内。最小权限并不能阻止第一次攻陷；它缩小了这次攻陷的价值。

## 别名

最小权限（Least Privilege）、最小授权原则（Principle of Least Authority，POLA，在能力安全社区中很常见）、最小特权原则（Principle of Minimal Privilege）。

## 意图

限制任何意外、错误或攻陷可能造成的损害，并减少你必须审计的特权组件之间的交互数量。

## 问题

一家在线商店运行着一个每晚的作业，把前一天的发票导出到会计系统。在编写它的时候，让它跑起来的最快方式是复用主应用程序的数据库凭据以及云账户的管理员密钥，它们已经在部署环境中了。这个作业能够工作，于是再也没有人去看它。

两年之后，导出作业的一个依赖在一次供应链攻击中被攻陷了。恶意代码在作业内部运行，带着作业的凭据。它可以读取每一个客户的密码哈希、修改商品价格、删除备份，并创建新的云用户以保持访问。导出作业只需要读取一张表，并向一个存储桶写入一个文件。它却被托付了整个公司。

这是一次具有破坏性的泄露最常见的形态：最初的立足点很小，而过多的权限把它变成了一个很大的立足点。Saltzer 和 Schroeder 在 1975 年说得很直白：每一个程序和每一个用户都应当使用完成工作所必需的最小权限集合来运行。导出作业以三种方式违反了这条原则：它拥有对它从未使用过的资源（其他表）的权限，拥有它从未需要过的访问类型（写入、删除），并且拥有访问权的时间远远长于它运行的时间（为一个五分钟的作业提供了永久的密钥）。

## 背景与制约因素

- **宽泛的权限很方便。** 授予管理员访问权限可以让今天的错误消失。弄清楚确切的权限需要时间和知识。
- **需求会变化。** 一个范围很窄的作业增加了一个功能，在生产环境中遇到了“拒绝访问”，于是有人扩大了授权，而不是调整它。
- **权限会累积。** 人们更换团队，却保留了旧的访问权限。服务获得了新的授权，却从来没有失去旧的授权。
- **过窄同样是一种失败。** 一个阻挡合法工作的系统会让人们学会去申请全面的例外，或者共享凭据。
- **粒度是有代价的。** 细粒度的角色和按资源的授权需要工具、审查和命名纪律才能保持可管理。
- **静态授权的寿命比它们的目的更长。** 一个每月需要一次的权限不应当整个月都处于生效状态。

## 解决方案

把每一项权限都视为一项需要证明其合理性的负债，并从三个维度上减少权限：

- **范围**：哪些资源。一张特定的表、存储桶前缀、队列或租户，而不是“全部”。
- **权利**：哪些操作。读而不写，追加而不删除，调用而不配置。
- **时间**：多长时间。为一个任务签发、并随任务一起过期的短期凭据，而不是长期的密钥。

然后在每一个存在身份的层级上应用这条原则：

- **人**：基于角色的授权、针对罕见任务的即时提权、定期的访问审查。
- **服务和作业**：每个工作负载一个身份，每一个都有它自己的窄策略。
- **进程**：在启动之后放弃操作系统权限，以一个非 root 用户运行，用诸如 [seccomp](https://en.wikipedia.org/wiki/Seccomp) 之类的工具限制系统调用。
- **代码**：传递只能做被调用方所需之事的对象。一个格式化发票的函数应当接收一个发票读取器，而不是数据库连接。

参与者有：

- **主体**：执行动作的用户、服务、进程或函数。
- **权限**：对一个资源执行一个操作的权利。
- **授权机构**：签发权限的组件，例如一个身份提供者、一个令牌服务或一个策略存储。
- **执行点**：在每一次访问时检查权限的组件（参见[完全仲裁](../完全仲裁/)）。

## 结构

```mermaid
sequenceDiagram
    participant Job as Invoice export job
    participant STS as Token service
    participant DB as Database
    participant Bucket as Export bucket
    Job->>STS: request grant for task "export-invoices:2026-12-10"
    STS-->>Job: token: SELECT invoices, PUT exports/2026-12-10/*, expires in 15 min
    Job->>DB: SELECT from invoices (token)
    DB-->>Job: rows
    Job->>Bucket: PUT exports/2026-12-10/invoices.csv (token)
    Job->>DB: SELECT from customers (token)
    DB-->>Job: denied
```

作业不持有任何常驻的凭据。当它启动时，它向令牌服务请求一个与一个任务绑定的授权。这个授权指明了一张表、一个存储前缀以及一个很短的有效期。每一个资源在每一次调用时都会检查这个授权，所以一个试图读取 `customers` 表、或者试图在明天继续使用这个令牌的被攻陷的依赖会被拒绝。

## 示例

下面的 TypeScript 展示了两个层级上的最小权限。首先，一个小的授权服务铸造出限定于任务的、会过期的授权，而资源强制执行它们。其次，导出逻辑本身接收窄接口，所以即使是进程内部的代码也无法触及它不需要的东西。

```typescript
type Action = "read" | "write" | "delete";

interface Permission { action: Action; resource: string } // resource may end with "*" as a prefix match

interface Grant {
  subject: string;
  task: string;
  permissions: readonly Permission[];
  expiresAt: number; // epoch ms
}

class PermissionDenied extends Error {
  constructor(subject: string, action: Action, resource: string) {
    super(`${subject} may not ${action} ${resource}`);
    this.name = "PermissionDenied";
  }
}

// Policy: the most any task of this kind may ever receive.
const TASK_POLICIES: Record<string, (date: string) => Permission[]> = {
  "export-invoices": (date) => [
    { action: "read", resource: "db:invoices" },
    { action: "write", resource: `bucket:exports/${date}/*` },
  ],
};

export class GrantService {
  constructor(private readonly now: () => number = Date.now) {}

  issue(subject: string, taskKind: string, date: string, ttlMs = 15 * 60_000): Grant {
    const policy = TASK_POLICIES[taskKind];
    if (!policy) throw new Error(`no policy for task kind ${taskKind}`); // unknown means nothing
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("invalid date");
    return { subject, task: `${taskKind}:${date}`, permissions: policy(date), expiresAt: this.now() + ttlMs };
  }
}

export function authorize(grant: Grant, action: Action, resource: string, now = Date.now()): void {
  const ok =
    now < grant.expiresAt &&
    grant.permissions.some(
      (p) =>
        p.action === action &&
        (p.resource.endsWith("*") ? resource.startsWith(p.resource.slice(0, -1)) : resource === p.resource),
    );
  if (!ok) throw new PermissionDenied(grant.subject, action, resource);
}
```

资源在每一次调用时都会检查授权。导出代码从来不会直接看到数据库或存储桶；它接收两个窄的能力。

```typescript
interface Invoice { id: string; customerId: string; totalCents: number; issuedOn: string }

// Narrow capabilities: this is everything the export logic can do.
interface InvoiceReader { invoicesIssuedOn(date: string): Promise<Invoice[]> }
interface ExportWriter { put(fileName: string, body: string): Promise<void> }

interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }
interface ObjectStore { putObject(key: string, body: string): Promise<void> }

function invoiceReader(grant: Grant, sql: SqlClient): InvoiceReader {
  return {
    async invoicesIssuedOn(date) {
      authorize(grant, "read", "db:invoices");
      return sql.query<Invoice>(
        'SELECT id, customer_id AS "customerId", total_cents AS "totalCents", issued_on AS "issuedOn" FROM invoices WHERE issued_on = $1',
        [date],
      );
    },
  };
}

function exportWriter(grant: Grant, store: ObjectStore, date: string): ExportWriter {
  return {
    async put(fileName, body) {
      const key = `exports/${date}/${fileName}`;
      authorize(grant, "write", `bucket:${key}`);
      await store.putObject(key, body);
    },
  };
}

// The business logic depends only on the capabilities it was handed.
export async function exportInvoices(date: string, reader: InvoiceReader, writer: ExportWriter): Promise<number> {
  const invoices = await reader.invoicesIssuedOn(date);
  const csv = ["id,customer_id,total_cents,issued_on", ...invoices.map((i) => `${i.id},${i.customerId},${i.totalCents},${i.issuedOn}`)].join("\n");
  await writer.put("invoices.csv", csv);
  return invoices.length;
}

// Usage in the job's entry point.
declare const sql: SqlClient;
declare const store: ObjectStore;

const date = "2026-12-10";
const grant = new GrantService().issue("job:invoice-export", "export-invoices", date);
const count = await exportInvoices(date, invoiceReader(grant, sql), exportWriter(grant, store, date));
console.log(`exported ${count} invoices`);
```

在生产环境中，授权会是一个来自你的身份提供者或云令牌服务的签名令牌，而数据库和存储桶会自己强制执行它，使用一个对一张表拥有 `SELECT` 权限的数据库角色，以及一个限定于一个前缀的存储策略。进程内的 `authorize` 调用于是变成了第二道、代价更低的检查，这是[纵深防御](../纵深防御/)的一个小实例。窄接口本身就很重要：一位审查者可以从 `exportInvoices` 的签名中看出，它无法触及客户，也无法删除任何东西。

## 何时使用

- 始终如此，作为生产环境身份的默认立场：服务、作业、CI 流水线、人员和设备。
- 当你运行第三方代码时：依赖、插件、构建脚本、具有工具访问权限的 AI 智能体。
- 当凭据可能泄漏时，也就是每一个凭据：在每一个凭据之后放置尽可能小的影响范围。
- 在多租户系统中，一个租户的攻陷绝不能波及其他租户。
- 在设计内部 API 时，使调用者接收窄的能力，而不是整个子系统。

## 何时不使用

- 不要在一个原型或一个没有真实数据的一次性环境中追求完美的粒度。设定合理的边界（不能访问生产环境），然后继续前进。
- 不要把权限拆分得如此之细，以至于运维人员无法进行事件响应。提供一条受控的、经过审计的紧急破窗路径，而不是完全移除这种能力。
- 不要把它当作身份验证或输入验证的替代品。最小权限限制损害；它并不能阻止第一次利用。
- 不要把“最小”与“最少的角色”混淆。一个宽泛的角色更简单，却违反了这条原则；许多微小的、未经审查的角色在纸面上满足了它，却没有人能够审计它们。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 限制缺陷、泄漏和攻陷的影响范围 | 需要花费精力去发现一个工作负载所需的确切权限 |
| 让特权代码小到足以被审计 | 过窄的授权会导致生产故障，并带来过度授权的压力 |
| 短期授权降低了被盗凭据的价值 | 令牌签发增加了一个依赖以及一点延迟 |
| 窄接口记录了代码能做什么 | 有更多的角色、策略和身份需要管理和审查 |
| 支持合规和访问审查 | 紧急破窗和应急访问需要仔细的设计 |

核心矛盾在于安全与摩擦之间。授权越紧，一次攻陷的价值就越低，而合法的工作就越常碰壁。摩擦并不是一个小的代价：每一次阻挡了一次发布的“拒绝访问”都会教会团队下一次去申请更宽泛的访问权限。用工具而不是意志力来解决它。根据观察到的访问生成策略（好几个云服务提供商都提供访问分析器），让申请一个窄授权比申请一个宽授权更容易，使用带有自动过期的即时提权，并定期审查未使用的权限。

## 实现要点

- **从零开始。** 新的身份什么也得不到，然后才获得特定的授权。这是应用于权限的[故障安全默认](../故障安全默认/)。
- **每个工作负载一个身份。** 共享的服务账户让限定权限范围或追溯动作的归属变得不可能。
- **优先使用短期凭据。** 工作负载身份联合、带有过期时间的签名令牌以及动态数据库凭据，胜过存储在环境变量中的静态密钥。参见[密钥管理](../密钥管理/)。
- **移除未使用的权限。** 跟踪授权的最后使用时间戳，并移除在一个审查周期内没有被使用过的授权。
- **尽早放弃权限。** 一个需要 root 来绑定一个端口的进程应当在绑定之后切换到一个无特权的用户，就像 OpenSSH 的特权分离所做的那样（参见[特权分离](../特权分离/)）。
- **当心混淆代理人。** 一个代表一个权限较低的调用者行事的特权服务，必须检查调用者的权限，而不是它自己的权限。[混淆代理人问题](https://en.wikipedia.org/wiki/Confused_deputy_problem)是代理人内部的一次最小权限失败。
- **与相邻的模式区分开来。** [权限分离](../权限分离/)要求在授予访问之前满足不止一个条件（两把钥匙）。[最少公共机制](../最少公共机制/)把用户之间共享的机制减到最少。[基于能力的安全](../基于能力的安全/)是实现最小权限的一种方式，它让权力成为你持有并传递的东西，而不是被查找的东西。

## 已知应用

- AWS IAM、Google Cloud IAM 和 Azure 基于角色的访问控制都在它们官方的最佳实践指南中提到了最小权限，并提供报告未使用权限的工具。
- Kubernetes 基于角色的访问控制（RBAC）让你可以把窄的角色绑定到单独的服务账户上，而它的良好实践指南明确建议最小权限。
- OpenSSH 和 Postfix 把自己拆分为具有不同权限的进程，使面向网络的部分以非常少的权限运行。
- OpenBSD 的 `pledge` 系统调用让一个程序可以承诺在它剩余的生命周期中只使用一组声明过的系统调用组。
- Deno 在运行脚本时没有任何文件、网络或环境访问权限，除非你用标志逐一授予，而 Node.js 提供了一个类似的选择加入式权限模型。

## 相关模式

- [纵深防御](../纵深防御/)：最小权限让每一层和每一个组件都只是一个小小的战利品，使一次突破不会解锁下一层。
- [权限分离](../权限分离/)：在授予访问之前要求多个独立的条件；与窄授权相辅相成。
- [特权分离](../特权分离/)：把一个程序拆分为具有不同权限级别的部分，使大多数代码以很少的权限运行。
- [基于能力的安全](../基于能力的安全/)：一种持有一个引用即为权限的模型，它让最小权限在代码中变得很自然。
- [基于角色的访问控制](../基于角色的访问控制/)：一种大规模地为人员管理最小权限授权的常见方式。
- [密钥管理](../密钥管理/)：签发并轮换最小权限所依赖的短期凭据。
- [最少公共机制](../最少公共机制/)：减少共享的机制，是 Saltzer 和 Schroeder 的一条姊妹原则。
- [沙箱](../沙箱/)：对你不信任的代码强制执行最小权限。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Norm Hardy，“The Confused Deputy (or why capabilities might have been invented)”，*ACM SIGOPS Operating Systems Review*，22(4)，1988 年。
- Niels Provos、Markus Friedl 和 Peter Honeyman，“Preventing Privilege Escalation”，第 12 届 USENIX Security Symposium，2003 年。<https://www.usenix.org/legacy/events/sec03/tech/full_papers/provos_et_al/provos_et_al.pdf>
- Heather Adkins、Betsy Beyer、Paul Blankinship、Piotr Lewandowski、Ana Oprea 和 Adam Stubblefield，*Building Secure and Reliable Systems*，O'Reilly，2020 年，第 5 章“Design for Least Privilege”。<https://google.github.io/building-secure-and-reliable-systems/>
- Amazon Web Services，“Security best practices in IAM”，AWS Identity and Access Management 用户指南。<https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Microsoft，“Best practices for Azure RBAC”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/role-based-access-control/best-practices>
- Kubernetes，“Role Based Access Control Good Practices”。<https://kubernetes.io/docs/concepts/security/rbac-good-practices/>
- MITRE，“CWE-250: Execution with Unnecessary Privileges”。<https://cwe.mitre.org/data/definitions/250.html>
- Matt Bishop，*Computer Security: Art and Science*，第 2 版，Addison-Wesley，2018 年。
- Wikipedia，“Principle of least privilege”。<https://en.wikipedia.org/wiki/Principle_of_least_privilege>
