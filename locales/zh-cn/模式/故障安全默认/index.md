---
title: 故障安全默认
slug: 故障安全默认
category: security
kind: pattern
summary: 基于明确的许可而不是排除来做出访问决策，使任何未被授予的东西以及任何错误都会导致拒绝。
aliases:
  - 默认拒绝
  - 失败时关闭
  - 失败安全
  - Default Deny
  - Fail Closed
  - Fail Secure
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - 默认安全
  - 最小权限原则
  - 完全仲裁
  - 快速失败
  - 优雅降级
  - 回退
  - 策略执行点
  - 输入验证
---
# 故障安全默认

## 概要

故障安全默认意味着对“这件事可以发生吗？”的默认回答是否定的。只有当一条明确的规则允许时才授予访问；任何未列出的、未知的或无法判定的东西都会被拒绝。当访问检查本身出了问题时，它会朝着拒绝的方向出问题，所以一次崩溃、超时或缺失的配置会把门锁上，而不是把它打开。

## 别名

默认拒绝（Default Deny）、失败时关闭（Fail Closed）、失败安全（Fail Secure）。术语“允许列表”（allowlist，以前称为“白名单”）描述的是应用于允许值列表的同一种立场。

## 意图

让一个访问策略中的错误表现为对合法请求的可见的、可修复的拒绝，而不是表现为对非法请求的悄无声息的授权。

## 问题

一家诊所的病人门户有一个授权函数。它是在门户只有三种用户的时候编写的，它看起来是这样的：如果用户被停用，就拒绝；如果用户是一位试图查看临床记录的接待员，就拒绝；否则就允许。它能够工作，每一个测试都通过了，而再也没有人去想它。

然后产品增长了。为一家外部公司添加了一个新的“计费承包商”角色。添加了一个新的 `/lab-results` 路由。一个合作伙伴集成引入了完全没有角色的 API 客户端。在编写排除列表的时候，这些没有一个在任何人的脑子里，所以它们每一个都被默认允许了。承包商可以读取化验结果。完全没有角色的 API 客户端可以读取一切。

同一段代码中还隐藏着第二个缺陷。门户调用一个外部的策略服务来检查同意标志。当那个服务超时时，代码捕获错误，记录日志，然后继续，这意味着它继续“允许”。一个能够拖慢策略服务的攻击者，或者只是等待一次服务中断的攻击者，就获得了不受限制的访问。

两个缺陷都来自同一个设计选择：系统的起始立场是“是”，而它的规则划出了例外。Saltzer 和 Schroeder 在 1975 年就指出了这一点，并主张访问决策应当基于许可而不是排除。他们的理由很实际：一个基于许可的系统中的设计错误往往会拒绝合法的访问，而这很快就会有人报告；一个基于排除的系统中的错误往往会允许非法的访问，而这根本不会有人报告。

## 背景与制约因素

- **系统变化得比策略更快。** 新的角色、路由、字段和客户端类型不断出现。一个排除列表无法预见它们。
- **错误是正常的。** 策略服务会超时，配置文件会加载失败，令牌会以格式错误的形式到达。每一条错误路径都会做出一个决策，无论你是否编写了它。
- **拒绝是可见的；授权则不是。** 一个被错误拒绝的用户会在几分钟之内投诉。一个被错误授权的攻击者则会保持沉默。
- **可用性也很重要。** 在一次服务中断期间拒绝一切本身就可能是一场灾难，例如一家医院无法读取过敏记录。
- **开发者会针对正常路径进行优化。** `catch (e) { log(e) }` 让人感觉无害，却悄悄地把一项检查变成了一个空操作。

## 解决方案

构建每一个访问决策，使“允许”只能通过一个明确的、肯定的匹配才能到达，而每一条其他路径，包括错误，都以“拒绝”结束。

具体来说：

- **列举出被允许的东西。** 路由表、角色授权、接受的文件类型、允许的算法和允许的来源都是被允许之物的列表。任何未列出的东西都会被拒绝。
- **让数据的缺失意味着“否”。** 一个缺失的角色、一个空的权限集合、一个未设置的配置标志或者一个无法识别的枚举值都会导致拒绝。
- **在出错时以关闭的方式失败。** 如果无法做出决策（超时、异常、无法解析的令牌），答案就是拒绝。
- **明确地决定以开放的方式失败，绝不偶然地这样做。** 在可用性必须胜出的地方，把那个选择写下来，作为一个命名的、经过审查的例外，并配以补偿性控制，例如一个[审计跟踪](../审计跟踪/)和一个告警。

参与者有：

- **策略**：明确的授权的集合。它的空状态会拒绝一切。
- **决策函数**：根据策略评估一个请求，只在一个肯定的匹配上返回允许。
- **执行点**：调用决策函数，并把除了一个明确的允许之外的每一个结果都当作拒绝（参见[策略执行点](../策略执行点/)）。
- **错误处理器**：把决策路径中的失败转换为拒绝，并记录日志。

## 结构

```mermaid
flowchart TD
    Request --> Known{"Route and action known?"}
    Known -- no --> Deny
    Known -- yes --> Decide["Evaluate explicit grants"]
    Decide -- error or timeout --> Deny
    Decide -- no matching grant --> Deny
    Decide -- explicit grant --> Allow
    Deny --> Log["Log decision"]
    Allow --> Log
```

恰好只有一个箭头指向允许，而它需要一个肯定的匹配。每一条其他的边，包括那些你没有计划到的边，都通向拒绝。这个形态就是整个模式：授予访问的代码小而明确，而其他的一切从构造上就是拒绝。

## 示例

下面的 TypeScript 展示了用故障安全默认重写之后的诊所授权。它使用一张明确的授权表，把未知的路由和角色视为被拒绝，并在外部的同意服务行为异常时以关闭的方式失败。

```typescript
type Role = "patient" | "nurse" | "physician" | "receptionist" | "billing-contractor";
type Action = "read" | "write";
type ResourceKind = "appointments" | "clinical-notes" | "lab-results" | "invoices";

interface Subject { id: string; roles: readonly string[] } // raw strings: tokens may carry roles we do not know
interface Request { subject: Subject; action: Action; resource: ResourceKind; patientId: string }

type Decision = { allow: true } | { allow: false; reason: string };

const DENY = (reason: string): Decision => ({ allow: false, reason });

// Explicit grants. A role or resource that is not listed has no access.
const GRANTS: Readonly<Record<Role, Partial<Record<ResourceKind, readonly Action[]>>>> = {
  patient: { appointments: ["read", "write"], "lab-results": ["read"], invoices: ["read"] },
  nurse: { appointments: ["read", "write"], "clinical-notes": ["read"], "lab-results": ["read"] },
  physician: { appointments: ["read"], "clinical-notes": ["read", "write"], "lab-results": ["read", "write"] },
  receptionist: { appointments: ["read", "write"] },
  "billing-contractor": { invoices: ["read"] },
};

const KNOWN_ROLES = new Set<string>(Object.keys(GRANTS));

function roleGrants(subject: Subject, resource: ResourceKind, action: Action): boolean {
  return subject.roles
    .filter((r): r is Role => KNOWN_ROLES.has(r)) // unknown roles grant nothing
    .some((r) => GRANTS[r][resource]?.includes(action) ?? false);
}

interface ConsentService {
  hasConsent(patientId: string, subjectId: string, signal: AbortSignal): Promise<boolean>;
}

export class ClinicAuthorizer {
  constructor(private readonly consent: ConsentService, private readonly timeoutMs = 300) {}

  async decide(req: Request): Promise<Decision> {
    if (!roleGrants(req.subject, req.resource, req.action)) return DENY("no matching grant");

    // Patients may only see their own records.
    if (req.subject.roles.includes("patient") && req.subject.roles.length === 1) {
      return req.subject.id === req.patientId ? { allow: true } : DENY("not the patient's own record");
    }

    // Staff need recorded consent. Any failure to confirm consent is a denial.
    try {
      const ok = await this.consent.hasConsent(req.patientId, req.subject.id, AbortSignal.timeout(this.timeoutMs));
      return ok === true ? { allow: true } : DENY("no consent on record");
    } catch (error) {
      console.error("consent check failed; denying", { patientId: req.patientId, error });
      return DENY("consent service unavailable");
    }
  }
}
```

HTTP 层的执行点应用同样的规则：只有一个列在表中的路由是可以到达的，并且只有一个明确的 `allow: true` 才能让请求通过。

```typescript
interface HttpRequest { method: string; path: string; subject?: Subject }
interface HttpResponse { status: number; body: unknown }

const ROUTES: ReadonlyArray<{ method: string; pattern: RegExp; resource: ResourceKind; action: Action }> = [
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/appointments$/, resource: "appointments", action: "read" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/lab-results$/, resource: "lab-results", action: "read" },
  { method: "POST", pattern: /^\/patients\/([\w-]+)\/notes$/, resource: "clinical-notes", action: "write" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/invoices$/, resource: "invoices", action: "read" },
];

export async function guard(
  req: HttpRequest,
  authorizer: ClinicAuthorizer,
  handler: (req: HttpRequest) => Promise<HttpResponse>,
): Promise<HttpResponse> {
  const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (!route) return { status: 404, body: { error: "not found" } }; // unlisted routes do not exist
  if (!req.subject) return { status: 401, body: { error: "authentication required" } };

  const patientId = route.pattern.exec(req.path)![1];
  const decision = await authorizer.decide({ subject: req.subject, action: route.action, resource: route.resource, patientId });

  if (decision.allow !== true) return { status: 403, body: { error: "forbidden" } };
  return handler(req);
}
```

几个小的选择承载了这个模式。角色以普通字符串的形式到达，并根据 `KNOWN_ROLES` 进行过滤，所以一个带有明年才被发明出来的角色的令牌什么也不会授予。比较使用的是 `ok === true`，而不是真值判断，所以来自同意服务的一个奇怪的响应，例如 `"false"` 或 `{}`，不会被算作同意。`catch` 块返回一个拒绝，而不是继续往下执行。而路由器把未列出的路由视为不存在，所以一个被遗忘的调试端点是无法到达的，直到有人有意地把它添加到表中。

## 何时使用

- 每一个授权决策：路由、记录、字段、管理操作、内部 API。
- 信任边界处的输入接受：允许的文件类型、内容类型、字符集、重定向目标以及跨源资源共享（CORS）来源。
- 密码学协商：只接受列出的算法和协议版本。RFC 8725 建议 JSON Web Token（JWT）库根据一个允许列表检查算法，部分原因是存在使用 `none` 算法的攻击。
- 网络策略：除非有一条规则允许，否则就拒绝流量的防火墙和 Kubernetes 网络策略。
- 安全功能的配置：一个缺失的设置应当让保护性的行为保持开启。

## 何时不使用

- 当一个以关闭方式失败的决策比一个以开放方式失败的决策更危及安全时。一扇在断电时锁上的防火门可能会致人死亡；紧急医疗访问可能需要一条“紧急破窗”路径。让那条路径明确、经过审计并且很窄，而不是让整个系统以开放的方式失败。
- 对于非安全功能，在那里一个合理的回退能更好地服务于用户，例如推荐或个性化。在那里，[优雅降级](../优雅降级/)和[回退](../回退/)才是合适的工具。
- 作为在设计期间阻挡一切、之后再“为了让它能够工作”而宽泛地授权的理由。一个带有通配符授权的默认拒绝系统，是一个伪装起来的排除系统。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的角色、路由和客户端在有人授权之前得不到任何访问 | 每一种合法的新用法都需要一个明确的授权 |
| 策略错误表现为投诉，而不是泄露 | 决策路径中的服务中断变成了访问中断 |
| 攻击者无法通过制造错误或超时来获得访问 | 以关闭方式失败的检查可能会放大一个依赖的故障 |
| 允许路径小而易于审查 | 允许列表需要随着合法用法的演进而进行维护 |
| 支持审计：每一项授权都被写了下来 | 承受压力的团队可能会添加宽泛的通配符授权 |

核心矛盾在于安全性与可用性之间。以关闭的方式失败保护了数据，而当决策路径出问题时会付出正常运行时间的代价。把决策路径视为关键基础设施：让策略引擎靠近调用者运行，把最近的肯定决策缓存一段短而有界的时间，并用超时和一个同样以关闭方式失败的[断路器](../断路器/)来保护它。在可用性确实必须胜出的地方，把以开放方式失败的例外写下来，把它限制在最窄的一组操作上，并在每一次使用它时发出告警。

## 实现要点

- **把它与默认安全区分开来。** 故障安全默认是决策逻辑的一种属性：没有匹配和错误都意味着拒绝。[默认安全](../默认安全/)是一个已发布产品的一种属性：它开箱即用的配置是安全的那一种。它们相互加强，而一个产品可以只具备其中之一。
- **把它与快速失败区分开来。** [快速失败](../快速失败/)关注的是尽早暴露错误，而不是在一个糟糕的状态中继续运行。故障安全默认关注的是当某些东西未知或者坏掉时，一个安全决策会朝哪个方向走。在策略文件缺失时在启动阶段快速失败，是实现以关闭方式失败的一个好方法。
- **当心真值判断。** 在 TypeScript 和 JavaScript 中，当 `denied` 缺失时，`if (result.denied)` 会允许。改为测试明确的允许值。
- **留意 catch 块。** 在你的代码库中搜索授权调用周围的错误处理器，并检查每一个返回的是什么。
- **用类型来帮忙。** 一个带有一个明确的 `allow: true` 分支的 `Decision` 联合类型，让意外地返回“允许”变得很别扭。
- **测试未知情况。** 包含针对未知角色、未知路由、格式错误的令牌，以及一个会抛出异常或挂起的决策服务的测试。
- **把它与最小权限搭配使用。** 默认拒绝给了你一个空的起点；[最小权限原则](../最小权限原则/)让你在它之上添加的授权保持很小。

## 已知应用

- 防火墙按照惯例用一条“全部拒绝”规则来结束它们的规则列表，而云安全组除非有一条规则允许，否则会拒绝入站流量。
- 一旦有任何策略选中了一个 pod，Kubernetes 网络策略就会把这个 pod 在那个流量方向上切换为默认拒绝。
- 浏览器的同源策略和 CORS 会拒绝跨源读取，除非服务器明确允许这个来源。
- AWS IAM 把请求评估为隐式拒绝，除非一个策略明确地允许它们，并且一个明确的拒绝会覆盖任何允许。
- 内容安全策略让站点可以声明它们允许的脚本来源，并阻挡其他的一切。

## 相关模式

- [默认安全](../默认安全/)：产品配置方面的对应物；在发布时让保护性的设置保持开启。
- [最小权限原则](../最小权限原则/)：让默认拒绝之上的明确授权保持尽可能小。
- [完全仲裁](../完全仲裁/)：确保默认拒绝检查在每一次访问时都会运行，而不仅仅是第一次。
- [策略执行点](../策略执行点/)：必须把除了一个明确的允许之外的任何东西都当作拒绝的组件。
- [输入验证](../输入验证/)：把同样的允许列表立场应用于数据。
- [快速失败](../快速失败/)：一条相关但不同的原则，关注的是尽早暴露错误。
- [优雅降级](../优雅降级/)和[回退](../回退/)：对于非安全功能是正确的选择，对于授权则是错误的选择。

## 参考文献与延伸阅读

- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，63(9)，1975 年。<https://doi.org/10.1109/PROC.1975.9939>
- Michael Howard 和 David LeBlanc，*Writing Secure Code*，第 2 版，Microsoft Press，2002 年。
- John Viega 和 Gary McGraw，*Building Secure Software: How to Avoid Security Problems the Right Way*，Addison-Wesley，2001 年。
- Yaron Sheffer、Dick Hardt 和 Michael B. Jones，“JSON Web Token Best Current Practices”，RFC 8725，2020 年。<https://www.rfc-editor.org/rfc/rfc8725>
- OWASP，“Authorization Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE，“CWE-636: Not Failing Securely”。<https://cwe.mitre.org/data/definitions/636.html>
- MITRE，“CWE-1188: Initialization of a Resource with an Insecure Default”。<https://cwe.mitre.org/data/definitions/1188.html>
- Matt Bishop，*Computer Security: Art and Science*，第 2 版，Addison-Wesley，2018 年。
- Wikipedia，“Saltzer and Schroeder's design principles”。<https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
