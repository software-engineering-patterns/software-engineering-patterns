---
title: 基于属性的访问控制
slug: 基于属性的访问控制
category: security
kind: pattern
summary: 通过根据主体、资源、操作和环境的属性来评估策略，对每一个访问请求做出决策。
aliases:
  - ABAC
  - 基于策略的访问控制
  - Policy-based access control
tags:
  - authorization
  - access-control
  - policy
  - compliance
related:
  - 基于角色的访问控制
  - 基于关系的访问控制
  - 策略执行点
  - 策略即代码
  - 规约模式
  - 零信任架构
  - 故障安全默认
---
# 基于属性的访问控制

## 概要

基于属性的访问控制（ABAC）通过根据属性评估规则来允许或拒绝一个请求：主体的属性（部门、许可级别、雇佣类型）、资源的属性（所有者、分类、区域、金额）、操作的属性（读取、批准、导出）以及环境的属性（时间、网络、设备态势）。ABAC 不问“这个用户是否拥有正确的角色？”，而是问“关于这个请求的事实是否满足策略？”。NIST Special Publication 800-162 是标准的参考文献。

## 别名

ABAC、基于策略的访问控制（PBAC）。一些供应商宽泛地用“细粒度授权”同时指代 ABAC 和基于关系的模型。

## 意图

用真正让一个请求可以被接受的那些属性来表达访问规则，使新的用户、资源和情形都被现有的策略所覆盖，而无需任何人创建一个新角色或编辑一个访问列表。

## 问题

一家医院的临床记录系统使用[基于角色的访问控制](../基于角色的访问控制/)：医生可以读取病人记录，护士可以读取并批注它们，计费人员可以读取计费代码。然后真正的需求到来了。

一位医生只能在一位病人被收入这位医生所在的科室期间读取这位病人的病历，或者在紧急情况下读取，而在后一种情况下，这次访问必须被标记以供审查。被标记为精神科或物质使用的记录需要一个额外的同意属性。承包商只能从医院管理的设备上访问记录。研究人员只能读取参加了他们获批研究的病人的记录，并且只能读取去标识化的字段。

团队尝试用角色来解决：`cardiology-doctor`、`cardiology-doctor-emergency`、`contractor-nurse-onsite`。角色数量超过了 300 个，却仍然无法表达“病人当前所在的病区”，因为这每个小时都在变化，并且是记录的一个属性，而不是用户的属性。每一条新规则都意味着新的角色、新的分配，以及一次没有人能够完成的审查。这就是角色爆炸，它是决策依赖于 RBAC 看不到的属性的信号。

## 背景与制约因素

- **规则取决于资源和时机**，而不仅仅取决于用户是谁：一份记录的敏感度、一张发票的金额、一天中的时间、请求来自的网络。
- **属性已经存在**于人力资源系统、身份提供者、资源元数据和设备管理之中。把它们复制到角色中会造成重复，并让它们变得过时。
- **策略会随着法规而变化**，而合规团队希望以规则的形式而不是以角色矩阵的形式来阅读和审查它们。
- **决策必须是可以解释的。** “因为记录的分类是受限的，而设备是未受管理的，所以被拒绝”必须能够为审计师和支持人员生成出来。
- **属性的质量。** 一个决策的可信程度只取决于它最不可靠的那个属性。谁来断言一个用户的部门，以及它有多新鲜？
- **性能。** 在每一个请求上从好几个来源获取属性会耗费延迟。
- **可审查性。** 自由形式的规则可能会以令人惊讶的方式相互作用；可能很难反过来回答“谁可以读取这份记录？”。

## 解决方案

把访问描述为**策略**：把属性条件与一个效果（允许或拒绝）结合起来的规则。对于每一个请求，收集四个类别的属性，评估每一条适用的策略，并用一个声明的**组合算法**把结果结合起来，例如“拒绝优先”（任何适用的拒绝都会胜出）或“允许优先”。如果没有任何东西适用，默认就是拒绝。

NIST SP 800-162 和 [XACML](https://en.wikipedia.org/wiki/XACML) 标准把参与者描述为一个架构，而[策略执行点](../策略执行点/)条目深入地介绍了它：

- **主体属性**：身份、部门、许可级别、雇佣类型、被分配的角色（角色成为众多属性中的一个）。
- **资源属性**：所有者、分类、租户、区域、状态、金额。
- **操作属性**：所请求的操作，例如 `read`、`annotate`、`export`。
- **环境属性**：时间、网络区域、设备合规性、威胁级别、紧急模式。
- **策略**：一组带有目标（它们适用于哪些请求）、条件和效果的规则。
- **策略决策点（PDP）**：根据属性评估策略，并返回一个决策，常常带有义务，例如“记录这次访问以供审查”。
- **策略信息点（PIP）**：获取请求没有携带的属性。
- **策略执行点（PEP）**：拦截请求，询问 PDP，并执行答案。
- **策略管理点（PAP）**：编写、版本化和部署策略的地方。

## 结构

```mermaid
flowchart LR
    Req[Request: subject, action, resource] --> PEP[Policy enforcement point]
    PEP -->|decision request| PDP[Policy decision point]
    PDP --> PIP[Policy information points]
    PIP --> HR[(HR / identity provider)]
    PIP --> Meta[(Resource metadata)]
    PIP --> Env[(Device and network context)]
    PAP[Policy administration point] -->|versioned policies| PDP
    PDP -->|permit or deny plus obligations| PEP
    PEP -->|allowed| Res[Protected resource]
```

执行点把它所拥有的任何属性发送给 PDP。PDP 通过信息点解析其余的属性，评估每一条目标相匹配的策略，组合效果，并返回一个带有任何义务的决策。策略作为带版本的产物从管理点到达，独立于应用程序的部署。在小系统中，所有这些角色都存在于一次库调用之中；在大系统中，它们是单独的服务。

## 示例

这个 TypeScript 草图实现了一个小型的 ABAC 引擎，带有有类型的属性、策略目标、拒绝优先的组合、义务和解释，并应用于上面的医院规则。

```typescript
interface Subject {
  id: string;
  roles: readonly string[];
  department: string;
  employment: "staff" | "contractor";
  studyIds: readonly string[];
}

interface PatientRecord {
  patientId: string;
  admittedDepartment: string | null;
  sensitivity: "normal" | "restricted";
  restrictedConsentOnFile: boolean;
  studyIds: readonly string[];
}

interface Environment {
  now: Date;
  deviceManaged: boolean;
  emergencyOverride: boolean;
}

type Action = "read" | "annotate" | "export";

interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: PatientRecord;
  environment: Environment;
}

type Effect = "permit" | "deny";

interface Policy {
  id: string;
  description: string;
  effect: Effect;
  appliesTo: (r: AccessRequest) => boolean; // target
  condition: (r: AccessRequest) => boolean;
  obligations?: readonly string[];
}

interface Decision {
  effect: Effect;
  reasons: string[];
  obligations: string[];
}

export function decide(policies: readonly Policy[], request: AccessRequest): Decision {
  const permits: Policy[] = [];
  const denies: Policy[] = [];
  for (const policy of policies) {
    if (!policy.appliesTo(request) || !policy.condition(request)) continue;
    (policy.effect === "deny" ? denies : permits).push(policy);
  }
  if (denies.length > 0) {
    return { effect: "deny", reasons: denies.map((p) => p.id), obligations: [] };
  }
  if (permits.length > 0) {
    return {
      effect: "permit",
      reasons: permits.map((p) => p.id),
      obligations: [...new Set(permits.flatMap((p) => p.obligations ?? []))],
    };
  }
  return { effect: "deny", reasons: ["no-applicable-policy"], obligations: [] };
}

const isClinician = (r: AccessRequest) => r.subject.roles.some((x) => x === "doctor" || x === "nurse");

export const clinicalPolicies: readonly Policy[] = [
  {
    id: "treating-department",
    description: "Clinicians may read and annotate records of patients admitted to their department",
    effect: "permit",
    appliesTo: (r) => isClinician(r) && (r.action === "read" || r.action === "annotate"),
    condition: (r) => r.resource.admittedDepartment === r.subject.department,
  },
  {
    id: "break-glass",
    description: "In an emergency, doctors may read any record; access is flagged for review",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("doctor") && r.action === "read",
    condition: (r) => r.environment.emergencyOverride,
    obligations: ["flag-for-privacy-review", "notify-patient-privacy-office"],
  },
  {
    id: "research-study",
    description: "Researchers may export records of patients enrolled in their approved study",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("researcher") && r.action === "export",
    condition: (r) => r.resource.studyIds.some((s) => r.subject.studyIds.includes(s)),
    obligations: ["deidentify-output"],
  },
  {
    id: "restricted-needs-consent",
    description: "Restricted records require consent on file, unless in emergency",
    effect: "deny",
    appliesTo: (r) => r.resource.sensitivity === "restricted",
    condition: (r) => !r.resource.restrictedConsentOnFile && !r.environment.emergencyOverride,
  },
  {
    id: "contractors-managed-devices",
    description: "Contractors may only use managed devices",
    effect: "deny",
    appliesTo: (r) => r.subject.employment === "contractor",
    condition: (r) => !r.environment.deviceManaged,
  },
];
```

在记录 API 处的用法。处理器从经过身份验证的会话、记录存储以及由网关设置的设备态势头部中组装属性，然后执行决策及其义务。

```typescript
declare function loadRecord(patientId: string): Promise<PatientRecord & { body: unknown }>;
declare function recordAuditEvent(event: Record<string, unknown>): Promise<void>;

const obligationHandlers: Record<string, (req: AccessRequest) => Promise<void>> = {
  "flag-for-privacy-review": (req) => recordAuditEvent({ type: "break-glass", subject: req.subject.id, patient: req.resource.patientId }),
  "notify-patient-privacy-office": async () => { /* enqueue a notification */ },
  "deidentify-output": async () => { /* handled by the export pipeline */ },
};

export async function readChart(subject: Subject, patientId: string, environment: Environment) {
  const record = await loadRecord(patientId);
  const request: AccessRequest = { subject, action: "read", resource: record, environment };
  const decision = decide(clinicalPolicies, request);

  await recordAuditEvent({ subject: subject.id, patientId, ...decision });
  if (decision.effect === "deny") {
    throw new Error(`Access denied (${decision.reasons.join(", ")})`);
  }
  for (const obligation of decision.obligations) {
    const handler = obligationHandlers[obligation];
    if (!handler) throw new Error(`Cannot fulfill obligation ${obligation}`); // fail closed
    await handler(request);
  }
  return record.body;
}

const drPatel: Subject = { id: "u-311", roles: ["doctor"], department: "cardiology", employment: "staff", studyIds: [] };
await readChart(drPatel, "p-7781", { now: new Date(), deviceManaged: true, emergencyOverride: false });
```

没有按科室划分的角色。当 Patel 医生的病人被转到肿瘤科时，记录的 `admittedDepartment` 会改变，而这位医生的访问权限会在下一个请求时结束，无需任何管理员操作。义务与允许同样重要：如果执行点无法履行“标记以供审查”，它就必须拒绝。

## 何时使用

- 访问取决于资源或上下文的属性（分类、金额、区域、时间、设备），而它们独立于用户分配而变化。
- 你正在与角色爆炸作斗争：角色已经开始编码部门、区域或限额。
- 法规要求用合规人员可以审查的业务术语来表达规则，例如数据驻留或知其所需。
- 好几个应用程序必须一致地应用同样的规则，所以你想要一个策略定义和一个决策服务。
- 一个[零信任架构](../零信任架构/)要求根据身份、设备和上下文而不是网络位置来判断每一个请求。

## 何时不使用

- 访问确实跟随少数几个稳定的工作职能。[基于角色的访问控制](../基于角色的访问控制/)在管理和审计上更简单。
- 访问跟随对象之间的共享和包含关系（文件夹、团队、与一位同事共享的文档）。把一个图编码为属性很别扭；使用[基于关系的访问控制](../基于关系的访问控制/)。
- 你需要高效地列出一个用户可以访问的所有东西。任意的属性条件很难被反转为查询。
- 你将要依赖的属性不可靠、无人负责或者已经过时。糟糕的属性会产生自信满满的错误决策。
- 一个没有策略专家的小团队。自由形式的策略会滋生微妙的冲突，直到发生一次事故之前都没有人会注意到。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 直接表达与上下文相关的规则，没有角色爆炸 | 更难回答“谁可以访问 X？”或“Y 可以访问什么？” |
| 新的用户和资源被现有的策略所覆盖 | 决策依赖于许多属性来源的质量和新鲜度 |
| 策略是可审查的业务规则，与代码分离 | 策略之间的相互作用和组合算法可能会让作者感到意外 |
| 支持诸如设备态势和时间之类的环境条件 | 属性查找给每一个请求增加了延迟和故障模式 |
| 角色仍然可以被用作属性 | 需要策略测试、版本控制和工具才能保证安全 |

核心矛盾在于表达能力与可分析性之间。一条策略能够越自由地组合属性，你需要的角色和例外就越少，而回答审计师和用户提出的反向问题就越难：谁可以看到这份记录，以及为什么？让策略保持少而有结构，优先选择一种语义可以被分析的策略语言（Cedar 正是为此而设计的），并保留一个由具体请求及其预期决策组成的测试套件。

## 实现要点

- **默认拒绝。** 当没有任何策略适用，或者一个属性无法被解析时，就拒绝（参见[故障安全默认](../故障安全默认/)）。
- **有意地选择一个组合算法**，并记录下来。拒绝优先是通常的安全选择。
- **了解你的属性权威来源。** 主体属性应当来自身份提供者或人力资源系统，经过签名或者通过受信任的通道获取，而永远不能来自客户端控制的请求参数。
- **把策略当作代码来对待**：为它们设定版本，审查它们，用由请求和预期结果组成的表来测试它们，并把它们与应用程序分开部署（参见[策略即代码](../策略即代码/)）。
- **在查询中过滤列表。** 对于“给我看我可以读取的所有记录”，把策略翻译为一个数据库过滤条件（部分求值），而不是加载每一份记录并逐一检查。
- **返回原因。** 每一个决策的一个解释对于调试、审计和支持都是必不可少的。
- **默认缓存属性，而不是决策。** 被缓存的决策会比本应撤销它们的属性变化活得更久。

## 已知应用

- AWS Identity and Access Management 通过主体和资源上的标签支持 ABAC，这些标签在策略条件中进行比较。
- Open Policy Agent，一个云原生计算基金会项目，根据 JSON 输入属性评估用 Rego 编写的策略。
- Cedar，一种来自 AWS、被 Amazon Verified Permissions 使用的开源策略语言，同时支持角色条件和属性条件，并带有形式化分析工具。
- XACML 3.0，即 OASIS 标准，定义了一种 XML 策略语言，以及被许多企业产品所使用的 PEP、PDP、PIP 和 PAP 架构。
- Microsoft Entra ID 条件访问在签发令牌之前评估用户、设备、位置和风险属性。

## 相关模式

- [基于角色的访问控制](../基于角色的访问控制/)：ABAC 所泛化的更简单的模型；一个角色是一个主体属性。
- [基于关系的访问控制](../基于关系的访问控制/)：根据一个图中的关系而不是属性谓词来做出决策。
- [策略执行点](../策略执行点/)：把请求发送给决策点并执行它的答案的拦截点。
- [策略即代码](../策略即代码/)：在带有测试的版本控制中管理 ABAC 策略的实践。
- [规约模式](../规约模式/)：一个用于可组合谓词的领域层面的模式；ABAC 规则看起来常常像是针对一个请求的规约。
- [零信任架构](../零信任架构/)：依赖于属性驱动的、按请求的决策。
- [故障安全默认](../故障安全默认/)：缺失的属性和不适用的策略都会导致拒绝的规则。

## 参考文献与延伸阅读

- Vincent C. Hu、David Ferraiolo、Rick Kuhn、Adam Schnitzer、Kenneth Sandlin、Robert Miller 和 Karen Scarfone，“Guide to Attribute Based Access Control (ABAC) Definition and Considerations”，NIST Special Publication 800-162，2014 年，2019 年更新。<https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- OASIS，“eXtensible Access Control Markup Language (XACML) Version 3.0”，OASIS Standard，2013 年。<https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，“Zero Trust Architecture”，NIST Special Publication 800-207，2020 年。<https://doi.org/10.6028/NIST.SP.800-207>
- AWS，AWS Identity and Access Management 用户指南，关于基于属性的访问控制的一节。<https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html>
- Open Policy Agent 文档。<https://www.openpolicyagent.org/docs/latest/>
- Cedar 策略语言。<https://www.cedarpolicy.com/>
- OWASP，“Authorization Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia，“Attribute-based access control”。<https://en.wikipedia.org/wiki/Attribute-based_access_control>
