---
title: 策略即代码
slug: 策略即代码
category: devops
kind: pattern
summary: 把组织在安全、合规和运维方面的规则编写为有版本、经过测试的代码，由工具针对变化和正在运行的系统自动地对其进行求值。
aliases:
  - 合规即代码
  - 护栏即代码
  - Compliance as Code
  - Guardrails as Code
tags:
  - devops
  - security
  - compliance
  - governance
related:
  - 基础设施即代码
  - gitops
  - 策略执行点
  - 基于属性的访问控制
  - 部署流水线
  - 故障安全默认
  - 纵深防御
  - 审计跟踪
---
# 策略即代码

## 概要

策略即代码把诸如“存储桶不能是公开的”、“生产数据库需要删除保护”或“容器不能以 root 身份运行”之类的规则表达为机器可读的代码。这些代码位于版本控制之中，有测试，并且会被自动地求值：在拉取请求中、在部署流水线中、在进入一个集群的准入时，以及针对正在运行的资源。一次违规会阻止或标记这个变化，并给出一个精确的解释，而不是等待一位人工审查者注意到它。

## 别名

合规即代码（compliance as code）、护栏即代码（guardrails as code）。有些厂商把执行组件称为“策略引擎”，而把规则称为“策略”或“约束”。

## 意图

把书面的规则变成在每一次变化时都一致地运行的可执行检查，使治理能够随着变化的速度而扩展，并让违规在到达生产环境之前就被捕获。

## 问题

一家零售商迁移到云上，并采用了[基础设施即代码](../基础设施即代码/)。现在，三十个产品团队每天都在交付基础设施变化。安全团队维护着一份四十页的规则维基：对静态数据进行加密、永远不要向互联网开放 SSH、给每一个资源打上一个成本中心标签、只使用经过批准的地区、把审计日志保留一年。

执行发生在每周一次的架构评审和每季度一次的审计中。评审是一个队列；团队要等好几天，才能等到一位安全工程师阅读他们的计划。审查者很疲惫，并且标准不一：一位批准了一个公开的存储桶，因为描述中写着“静态资源”，另一位则拒绝了同样的东西。季度审计发现了四十处已经存在了好几个星期的违规，包括一个被公开共享的数据库快照。每一个发现都变成了一个与功能开发争夺资源的工单。

这些规则是合理的。问题在于，它们是散文，由人来应用，并且是在事后。散文是模糊的，人无法扩展到三十个团队，而“事后”意味着暴露已经发生了。

## 背景与制约因素

- **变化的数量超出了人工审查的能力。** 自动化交付产生的变化，比任何评审委员会能够仔细阅读的都要多。
- **规则必须被一致地应用。** 两位审查者阅读同一条规则，不应当得出不同的结论。
- **反馈应当尽早到来。** 在一个拉取请求中发现的违规只需要几分钟的代价；在一次审计中发现的违规则需要好几天的代价，并且带有风险。
- **规则会变化。** 新的监管规定、新的服务以及来自事故的教训都会增加或调整规则，而这些变化也需要审查。
- **例外是真实存在的。** 有些工作负载确实需要一条规则所禁止的东西，而例外必须是显式的、有所有者的，并且会到期。
- **过度阻止会催生变通方法。** 如果策略充满噪声或者不透明，团队就会绕过它们。
- **存在好几个执行点。** 代码审查、流水线、部署时的准入和运行时扫描各自捕获不同的东西。

## 解决方案

把每一条规则编写为一个针对结构化输入的、小的、纯粹的决策函数：一个计划中的基础设施变化、一个 Kubernetes 清单、一个 API 请求，或者一份正在运行的资源的清单。这个函数返回允许或拒绝，并附带一个人类可读的理由。把策略存储在版本控制中，用示例输入测试它们，并在一个变化可能溜过去的每一个地方自动地对它们进行求值。

关键的一步是把决策与执行解耦。一个策略引擎作出决策；执行点（一个 CI 作业、一个 Kubernetes 准入 webhook、一个云提供商的策略服务）向引擎询问，并根据答案采取行动。这样，同一条规则可以早早地在一个拉取请求中作为建议运行，之后又在准入时作为一道硬性的关卡运行。

参与者有：

- **策略**：用一种策略语言（Open Policy Agent 的 Rego、Sentinel、Cedar、Kyverno 的 YAML）或一种通用语言编写的一条规则，带有诸如严重程度和所有者之类的元数据。
- **输入文档**：被求值的结构化数据，例如一个导出为 JSON 的 Terraform 计划。
- **策略引擎**：针对输入对策略进行求值，并返回决策。
- **执行点**：请求一个决策并进行阻止、警告或记录的地方。用访问控制的术语来说，这是一个[策略执行点](../策略执行点/)。
- **例外登记表**：一份有版本的、经过批准的豁免列表，每一项都带有一个理由、一个所有者和一个到期日期。
- **策略测试**：带有预期决策的示例输入，在策略仓库自己的流水线中运行。

## 结构

```mermaid
flowchart LR
    PolicyRepo[(Policy repo: rules, tests, exceptions)] --> Engine[Policy engine]
    Change[IaC change or manifest] --> CI[Pull request check]
    CI -->|plan as JSON| Engine
    Engine -->|deny with reasons| CI
    Deploy[Cluster or cloud API] --> Admission[Admission control]
    Admission -->|object| Engine
    Engine -->|allow or deny| Admission
    Scanner[Runtime scanner] -->|inventory| Engine
    Engine -->|findings| Report[Compliance report]
```

同一个策略仓库为每一个执行点提供输入。在一个拉取请求中，流水线把提议的变化转换为结构化的输入，并向引擎询问；拒绝会以带有理由的审查评论的形式出现。在部署时，准入控制会再次询问，这能捕获任何绕过了流水线的东西。一个定期的扫描器会对正在运行的资源进行求值，以捕获偏离以及在规则存在之前就已创建的资源。每一个执行点单独来看都是可选的，而它们一起提供了[纵深防御](../纵深防御/)。

## 示例

团队常常用 Rego 编写策略，并用 Open Policy Agent 或 Conftest 对它们进行求值。为了让机制保持可见，这个示例用 TypeScript 实现了一个小的策略引擎，它对一个 Terraform 计划的 JSON 形式（由 `terraform show -json plan.out` 产生）进行求值。每一个策略都是一个从一个资源变化到零个或多个违规的纯函数。

```typescript
type Action = "create" | "update" | "delete" | "read" | "no-op";

export interface ResourceChange {
  address: string;  // for example "aws_s3_bucket.invoices"
  type: string;
  change: { actions: Action[]; after: Record<string, unknown> | null };
}

export interface Plan {
  resource_changes?: ResourceChange[];
}

export interface Violation {
  policyId: string;
  address: string;
  severity: "deny" | "warn";
  message: string;
}

export interface Policy {
  id: string;
  severity: "deny" | "warn";
  appliesTo: (rc: ResourceChange) => boolean;
  check: (rc: ResourceChange) => string | undefined; // reason if violated
}

export interface Exception {
  policyId: string;
  address: string;
  reason: string;
  expires: string; // ISO date
}

const creatingOrUpdating = (rc: ResourceChange) =>
  rc.change.actions.includes("create") || rc.change.actions.includes("update");

export const policies: Policy[] = [
  {
    id: "storage-no-public-acl",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_s3_bucket_acl" && creatingOrUpdating(rc),
    check: (rc) => {
      const acl = rc.change.after?.["acl"];
      return acl === "public-read" || acl === "public-read-write" ? `ACL "${acl}" makes the bucket public` : undefined;
    },
  },
  {
    id: "db-deletion-protection",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_db_instance" && creatingOrUpdating(rc),
    check: (rc) => (rc.change.after?.["deletion_protection"] === true ? undefined : "deletion_protection must be true"),
  },
  {
    id: "no-stateful-replacement",
    severity: "deny",
    appliesTo: (rc) => ["aws_db_instance", "aws_s3_bucket", "aws_dynamodb_table"].includes(rc.type),
    check: (rc) =>
      rc.change.actions.includes("delete") && rc.change.actions.includes("create")
        ? "this change replaces a stateful resource and would destroy its data"
        : undefined,
  },
  {
    id: "cost-center-tag",
    severity: "warn",
    appliesTo: (rc) => creatingOrUpdating(rc) && rc.change.after !== null && "tags" in rc.change.after,
    check: (rc) => {
      const tags = (rc.change.after?.["tags"] ?? {}) as Record<string, string>;
      return tags["cost-center"] ? undefined : 'missing "cost-center" tag';
    },
  },
];

export function evaluate(plan: Plan, rules: Policy[], exceptions: Exception[], today = new Date()): Violation[] {
  const waived = (policyId: string, address: string) =>
    exceptions.some((e) => e.policyId === policyId && e.address === address && new Date(e.expires) > today);

  return (plan.resource_changes ?? []).flatMap((rc) =>
    rules
      .filter((p) => p.appliesTo(rc))
      .flatMap((p) => {
        const reason = p.check(rc);
        if (!reason || waived(p.id, rc.address)) return [];
        return [{ policyId: p.id, address: rc.address, severity: p.severity, message: reason }];
      }),
  );
}
```

流水线步骤读取计划，对它进行求值，打印出每一个发现，并且只在出现 `deny` 时失败：

```typescript
import { readFile } from "node:fs/promises";

const plan = JSON.parse(await readFile("plan.json", "utf8")) as Plan;
const exceptions = JSON.parse(await readFile("policy/exceptions.json", "utf8")) as Exception[];

const violations = evaluate(plan, policies, exceptions);
for (const v of violations) {
  console.log(`[${v.severity.toUpperCase()}] ${v.policyId} ${v.address}: ${v.message}`);
}

if (violations.some((v) => v.severity === "deny")) {
  console.error("Policy check failed. Fix the change or request a time-limited exception.");
  process.exitCode = 1;
}
```

策略就是代码，所以它们会像任何其他代码一样得到测试：

```typescript
import { describe, expect, it } from "vitest";

describe("db-deletion-protection", () => {
  const change = (after: Record<string, unknown>): Plan => ({
    resource_changes: [{ address: "aws_db_instance.orders", type: "aws_db_instance", change: { actions: ["create"], after } }],
  });

  it("denies a database without deletion protection", () => {
    expect(evaluate(change({ deletion_protection: false }), policies, [])).toContainEqual(
      expect.objectContaining({ policyId: "db-deletion-protection", severity: "deny" }),
    );
  });

  it("honors an unexpired exception", () => {
    const waiver = { policyId: "db-deletion-protection", address: "aws_db_instance.orders", reason: "ephemeral load test", expires: "2099-01-01" };
    expect(evaluate(change({ deletion_protection: false }), policies, [waiver])).toEqual([]);
  });
});
```

## 何时使用

- 许多团队都在修改基础设施或部署工作负载，而中央审查已经变成了一个瓶颈或一个橡皮图章。
- 你有一些可以根据结构化数据作出决定的规则：配置值、标签、地区、网络暴露、镜像来源。
- 监管机构或客户要求你证明控制措施得到了执行，而不仅仅是被记录了下来。
- 同一条规则必须在好几个平台或执行点上都成立。
- 你曾经发生过一些事故，而一条简单的规则本可以捕获导致它们的变化。

## 何时不使用

- 对于需要机器看不到的上下文的判断，例如一个架构是否适合一项业务需求。把这些留给人。
- 当你的规则仍未确定时。把一个每周都在变化的策略代码化会造成反复折腾；在它稳定下来之前，以只警告的模式运行它。
- 对于一个只有少数几个资源的小团队，在那里拉取请求模板中的一份检查清单更便宜。
- 作为安全默认值的替代品。如果一个平台模块默认就创建加密的、私有的资源，那要比一个拒绝不安全资源的策略更好；参见[故障安全默认](../故障安全默认/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对每一个变化都给出一致的、即时的结论 | 策略就是代码，需要所有权、测试和维护 |
| 反馈在拉取请求中到来，而不是在审计中 | 诸如 Rego 之类的策略语言有一条学习曲线 |
| 规则是有版本的、经过审查的、可审计的 | 充满噪声或不透明的策略会驱使团队绕过它们 |
| 同一条规则在好几个执行点上运行 | 规则只能看到提供给它们的数据；空白是不可见的 |
| 显式的、会到期的例外，而不是悄无声息的例外 | 中央策略团队可能会变成一个新的瓶颈 |

核心矛盾在于严格与流畅之间。每一个进行阻止的策略都防止了一类错误，同时也会阻止一些作者没有预料到的合理变化。当策略的消息很精确、当它们以警告模式开始并逐步升级为拒绝、当例外很容易申请并且会自动到期时，策略才能赢得信任。把误报当作策略中的缺陷，而不是用户的问题。

## 实现要点

- **先左移，再在右侧执行。** 在拉取请求中运行策略以获得快速的反馈，并在准入或部署时再次运行，因为流水线是可以被绕过的。
- **为将要阅读消息的人编写消息。** 说明哪里错了、为什么存在这条规则，以及如何修复它。链接到策略的源代码。
- **对策略进行版本控制并锁定版本。** 流水线应当对一个已知的策略版本进行求值，使一次策略变化不会在没有警告的情况下破坏不相关的构建。
- **使用严重程度级别。** 以警告的形式引入新的规则，度量它们触发的频率，然后再把它们提升为拒绝。
- **让例外成为数据。** 把它们连同一个所有者和到期日期一起保存在版本控制中，并对它们进行报告；一份只增不减的例外列表是一个信号。
- **在两个方向上进行测试。** 每一个策略至少需要一个通过的输入和一个失败的输入，就像示例中那样。
- **与访问控制区分开来。** 策略即代码是一种适用于任何规则的交付实践。[基于属性的访问控制](../基于属性的访问控制/)和[基于角色的访问控制](../基于角色的访问控制/)是授权决策的模型，诸如 Open Policy Agent 和 Cedar 之类的策略引擎也可以实现它们。区别在于目的：对变化的治理，还是在请求时谁可以做什么。
- **不要忘记运行时。** 由控制台、较旧的流水线或其他账户创建的资源永远不会经过你的拉取请求检查。用同样的规则扫描正在运行的状态。

## 已知应用

- Open Policy Agent，一个 CNCF 毕业项目，对用 Rego 编写的策略进行求值，被用在流水线、API 网关和 Kubernetes 中。
- Conftest 针对诸如 Terraform 计划和 Kubernetes 清单之类的结构化配置文件运行 Open Policy Agent 策略。
- OPA Gatekeeper 和 Kyverno 作为 Kubernetes 准入控制器执行策略。
- HashiCorp Sentinel 在 Terraform Cloud 和其他 HashiCorp 产品中执行策略。
- Azure Policy 和 AWS Config 规则持续地针对声明的规则对云资源进行求值。
- Cedar 是一种来自 AWS 的、用于授权决策的开源策略语言。

## 相关模式

- [基础设施即代码](../基础设施即代码/)：产生策略对其进行求值的机器可读的变化。
- [GitOps](../gitops/)：策略针对配置仓库的拉取请求运行，并在集群的准入时运行。
- [策略执行点](../策略执行点/)：请求并执行一个决策的组件；策略即代码提供决策逻辑。
- [基于属性的访问控制](../基于属性的访问控制/)：一种常常用同样的引擎来实现的授权模型。
- [部署流水线](../部署流水线/)：运行策略检查最常见的地方。
- [故障安全默认](../故障安全默认/)：通过默认值进行预防，补充了通过策略进行的检测。
- [纵深防御](../纵深防御/)：多个执行点就是一种分层的防御。
- [审计跟踪](../审计跟踪/)：策略决策和例外都是审计证据。

## 参考文献与延伸阅读

- Open Policy Agent 文档。<https://www.openpolicyagent.org/docs>
- Open Policy Agent，“Terraform”（使用 OPA 测试 Terraform 计划）。<https://www.openpolicyagent.org/docs/terraform>
- Jimmy Ray，*Policy as Code: Improving Cloud Native Security*，O'Reilly Media，2024 年。
- HashiCorp，“JSON output format”，Terraform 文档。<https://developer.hashicorp.com/terraform/internals/json-format>
- HashiCorp，Sentinel 文档。<https://developer.hashicorp.com/sentinel>
- Kubernetes 文档，“Admission Control in Kubernetes”。<https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/>
- Microsoft，“Overview of Azure Policy”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/governance/policy/overview>
- Conftest 文档。<https://www.conftest.dev/>
- Kief Morris，*Infrastructure as Code: Dynamic Systems for the Cloud Age*，第 2 版，O'Reilly Media，2020 年。
