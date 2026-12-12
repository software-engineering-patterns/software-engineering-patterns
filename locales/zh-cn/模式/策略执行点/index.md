---
title: 策略执行点
slug: 策略执行点
category: security
kind: pattern
summary: 在受保护的资源之前放置一个单一的、无法避开的检查点，它询问一个单独的决策点每一个请求是否被允许，并执行答案。
aliases:
  - PEP
  - PEP/PDP 分离
  - 外部化授权
  - PEP/PDP split
  - Externalized authorization
tags:
  - authorization
  - access-control
  - policy
  - architecture
related:
  - 完全仲裁
  - 基于属性的访问控制
  - 基于角色的访问控制
  - 策略即代码
  - 守门人
  - api-网关
  - 边车模式
  - 拦截器模式
---
# 策略执行点

## 概要

策略执行点（PEP）是拦截对一个受保护资源的每一个请求、询问一个策略决策点（PDP）这个请求是否被允许、然后执行答案的组件：它转发请求、拒绝请求，或者履行附加在决策上的条件。把执行与决策分离开来，让你可以在不修改每一个服务的情况下更改授权规则，并让一个策略可以管辖许多执行位置。这些术语来自 IETF 基于策略的网络（RFC 2753）以及 OASIS XACML 标准。

## 别名

PEP、PEP/PDP 分离、外部化授权（externalized authorization）。在零信任文献中，PEP 是每一个资源之前的关卡；在服务网格中，它常常是一个[边车模式](../边车模式/)代理。

## 意图

通过让对一个资源的每一次访问都经过一个无法被绕过的执行点，保证每一次访问都被检查，同时把谁可以做什么的逻辑保留在一个单独的、集中管理的决策点之中。

## 问题

一家保险公司有三十个服务：理赔、保单、支付、文档、客户档案。每一个都长出了它自己的授权代码。理赔服务在它的控制器中检查 `if (user.roles.includes("adjuster"))`。文档服务在一个 SQL `WHERE` 子句中检查所有权。支付服务有一个在一次事故期间添加、却从未被移除的管理员绕过。报表服务忘记了在它的导出端点上检查任何东西，一位实习生就是这样下载了本州的每一份理赔。

现在一项法规到来了：理算员只能查看他们持有执照的州中的理赔，并且对医疗附件的任何访问都必须被记录以供审查。安全团队无法回答“我们在哪里检查理赔访问？”，因为答案是“在四十个地方，各不相同”。更改这条规则意味着三十个拉取请求、三十次部署，并且无法确信第三十一条路径也被覆盖了。

问题被混在了一起。决策分散在代码之中，而执行依赖于每一位开发者记得在每一条路径上调用正确的检查。正是出于这个原因，失效的访问控制从 2021 年起一直位居 OWASP Top 10 Web 应用程序风险的榜首。

## 背景与制约因素

- **完全仲裁。** 每一次访问都必须被检查，每一次都是（参见[完全仲裁](../完全仲裁/)）。一条被遗忘的路径就是一次泄露。
- **策略变化得比代码更快。** 法规、合同和组织结构图都在变化；服务不应当需要重新部署才能跟上它们。
- **一致性。** 同一个请求应当从每一个服务得到同样的答案。
- **局部知识。** 只有服务知道一个请求触及了哪一个资源，以及它有哪些属性。
- **延迟和可用性。** 每一个请求上的一次远程决策调用会增加几毫秒，以及一个可能失败的新依赖。
- **可审计性。** 安全团队需要一个记录了被询问了什么、决定了什么的地方。
- **故障安全的行为。** 当决策点无法访问时，安全的默认做法是拒绝，这可能会把一次策略服务中断变成一次产品中断。

## 解决方案

把授权拆分为职责狭窄的角色，这是 XACML 和 NIST SP 800-162 所描述的架构：

- **策略执行点（PEP）**：位于请求路径之中。它构建一个决策请求（主体、操作、资源、上下文），把它发送给 PDP，并执行结果。它不包含任何策略逻辑。
- **策略决策点（PDP）**：根据决策请求评估策略，并返回允许、拒绝或“不适用”，可以带有**义务**（PEP 必须做的事情，例如记录日志或脱敏）和**建议**（它可以做的事情）。
- **策略信息点（PIP）**：提供请求所缺少的属性，例如一个用户持有执照的州，或者一份理赔的管辖区。
- **策略管理点（PAP）**：编写、审查、版本化策略并把它们分发给 PDP 的地方。

PEP 的契约很严格。它必须位于通往资源的每一条路径上。它必须把除了一个明确的允许之外的任何东西（拒绝、不适用、超时、格式错误的响应、未知的义务）都当作拒绝。并且它必须在释放响应之前履行义务，否则如果它无法履行，就拒绝请求。

PEP 可以存在于好几个层次，常常同时存在于不止一个层次：在边缘，位于一个[API 网关](../api-网关/)或[守门人](../守门人/)之中；在每一个服务旁边，作为一个边车代理；在每一个服务内部，作为中间件或一个[拦截器模式](../拦截器模式/)；或者在数据层，作为行级安全。粗粒度的检查（“这是一个对理赔 API 有效的员工令牌吗？”）属于边缘；细粒度的检查（“这位理算员可以读取理赔 7781 吗？”）属于资源已知的地方。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant PEP as Policy enforcement point
    participant PDP as Policy decision point
    participant PIP as Policy information point
    participant S as Protected service
    C->>PEP: GET /claims/7781/attachments/3
    PEP->>PEP: Authenticate, build decision request
    PEP->>PDP: subject, action, resource, context
    PDP->>PIP: Fetch licensed states, claim jurisdiction
    PIP-->>PDP: Attributes
    PDP-->>PEP: Permit, obligation: log-medical-access
    PEP->>PEP: Fulfill obligation (write audit record)
    PEP->>S: Forward request
    S-->>PEP: Attachment
    PEP-->>C: 200 OK
```

客户端除了通过 PEP 之外永远无法到达服务。PEP 知道如何描述请求以及如何执行一个决策，但对为什么做出一个决策一无所知。PDP 知道策略，但从不接触资源。如果 PDP 回答了拒绝，或者没有在超时时间之内回答，PEP 就会返回 `403`（或 `503`），而不会联系服务。

## 示例

这个 TypeScript 中间件是一个 HTTP 服务的 PEP。它描述每一个请求，带着一个超时调用一个 PDP，短暂地缓存允许，以关闭的方式失败，并在调用处理器之前履行义务。PDP 调用遵循 Open Policy Agent 的数据 API 的形式：请求被包裹在 `input` 之中，而决策在 `result` 中返回。

```typescript
interface DecisionRequest {
  subject: { id: string; roles: readonly string[]; tenantId: string };
  action: string;
  resource: { type: string; id: string; attributes?: Record<string, unknown> };
  context: { ip: string; time: string };
}

interface DecisionResponse {
  decision: "permit" | "deny" | "not-applicable";
  obligations?: readonly string[];
  reason?: string;
}

interface HttpRequest {
  method: string;
  path: string;
  ip: string;
  principal?: { id: string; roles: readonly string[]; tenantId: string };
}

interface HttpResponse { status: number; body: unknown }
type Handler = (req: HttpRequest) => Promise<HttpResponse>;

type ObligationHandler = (req: DecisionRequest) => Promise<void>;

interface PepOptions {
  pdpUrl: string;
  timeoutMs: number;
  permitCacheTtlMs: number;
  describe: (req: HttpRequest) => { action: string; resource: DecisionRequest["resource"] };
  obligations: Record<string, ObligationHandler>;
  audit: (entry: { request: DecisionRequest; response: DecisionResponse | null; enforced: "allow" | "deny" }) => void;
}

export function policyEnforcementPoint(options: PepOptions, handler: Handler): Handler {
  const cache = new Map<string, { response: DecisionResponse; expires: number }>();

  async function decide(request: DecisionRequest): Promise<DecisionResponse | null> {
    const key = JSON.stringify([request.subject, request.action, request.resource]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.response;

    try {
      const res = await fetch(options.pdpUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: request }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: DecisionResponse };
      const response = body.result;
      if (!response) return null; // undefined policy path or malformed answer
      // Cache only plain permits; denials and obligations are always re-evaluated.
      if (response.decision === "permit" && !response.obligations?.length) {
        cache.set(key, { response, expires: Date.now() + options.permitCacheTtlMs });
      }
      return response;
    } catch {
      return null; // timeout, network error, bad JSON
    }
  }

  return async (req) => {
    if (!req.principal) return { status: 401, body: { error: "unauthenticated" } };

    const { action, resource } = options.describe(req);
    const decisionRequest: DecisionRequest = {
      subject: req.principal,
      action,
      resource,
      context: { ip: req.ip, time: new Date().toISOString() },
    };

    const response = await decide(decisionRequest);
    if (response?.decision !== "permit") {
      options.audit({ request: decisionRequest, response, enforced: "deny" });
      return response === null
        ? { status: 503, body: { error: "authorization unavailable" } }
        : { status: 403, body: { error: "forbidden" } };
    }

    for (const name of response.obligations ?? []) {
      const fulfill = options.obligations[name];
      if (!fulfill) {
        options.audit({ request: decisionRequest, response, enforced: "deny" });
        return { status: 403, body: { error: `unsupported obligation ${name}` } };
      }
      await fulfill(decisionRequest); // if this throws, the request fails
    }

    options.audit({ request: decisionRequest, response, enforced: "allow" });
    return handler(req);
  };
}
```

把它接入理赔服务。`describe` 函数把路由映射到操作和资源；它是唯一特定于服务的部分。

```typescript
declare function writeMedicalAccessLog(req: DecisionRequest): Promise<void>;
declare function getClaimAttachment(claimId: string, attachmentId: string): Promise<Uint8Array>;

const describeClaimsRequest = (req: HttpRequest) => {
  const match = /^\/claims\/([\w-]+)\/attachments\/([\w-]+)$/.exec(req.path);
  if (match) {
    return {
      action: req.method === "GET" ? "claim-attachment:read" : "claim-attachment:write",
      resource: { type: "claim-attachment", id: `${match[1]}/${match[2]}` },
    };
  }
  return { action: "unknown", resource: { type: "unknown", id: req.path } }; // PDP will not permit
};

const getAttachment: Handler = async (req) => {
  const [, , claimId, , attachmentId] = req.path.split("/");
  return { status: 200, body: await getClaimAttachment(claimId ?? "", attachmentId ?? "") };
};

export const protectedGetAttachment = policyEnforcementPoint(
  {
    pdpUrl: "http://localhost:8181/v1/data/claims/authz",
    timeoutMs: 150,
    permitCacheTtlMs: 5_000,
    describe: describeClaimsRequest,
    obligations: { "log-medical-access": writeMedicalAccessLog },
    audit: (entry) => console.info(JSON.stringify({ type: "authz", ...entry })),
  },
  getAttachment,
);

const result = await protectedGetAttachment({
  method: "GET",
  path: "/claims/7781/attachments/3",
  ip: "10.2.4.19",
  principal: { id: "adjuster-55", roles: ["adjuster"], tenantId: "northwind-insurance" },
});
```

PDP URL 指向一个本地的边车，所以决策调用会停留在同一台主机上。执照规则和医疗日志义务存在于策略之中，而不是在这段代码中。当法规再次变化时，安全团队会更新策略包，而每一个通过这个中间件进行执行的服务都会采用它。

## 何时使用

- 许多服务或端点必须应用同样的授权规则，而你想要一个策略来源和许多执行位置。
- 策略按照与应用程序代码不同的时间表变化，或者由一个单独的安全或合规团队负责。
- 你需要一份对每一个授权决策的单一审计记录。
- 你采用了[基于属性的访问控制](../基于属性的访问控制/)或一个中心化的关系服务，并需要一种让服务查询它的有纪律的方式。
- 一个[零信任架构](../零信任架构/)要求在每一个资源之前设置一道关卡，而不是一个受信任的内部网络。

## 何时不使用

- 一个带有简单角色检查的单一应用程序。一个诸如 `authz.demand(user, "refund:approve")` 之类的本地函数已经是一个进程内的 PEP 和 PDP；一个单独的决策服务只会平白增加延迟和故障模式。
- 需要在事务进行中深入了解领域状态的决策（例如，一个跨越好几个聚合的不变量）。那些是业务规则，而不是访问策略；把它们保留在领域模型之中。
- 硬实时路径，在那里即使是一次本地边车调用也太慢了，而策略可以被编译进服务之中。
- 作为身份验证的替代品。PEP 需要一个经过身份验证的主体来进行描述；验证身份是一个单独的步骤（参见[访问令牌](../访问令牌/)）。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个咽喉要道让缺失的检查变得可见而罕见 | 为每一个请求增加了一次网络跳转或一个边车 |
| 策略的变化无需重新部署服务 | 决策点成为一个关键依赖；以关闭的方式失败会把它的中断变成你的中断 |
| 一致的决策和一个中心化的审计跟踪 | 很好地描述请求（资源 ID、属性）仍然需要按服务编写代码 |
| 开发者与策略作者之间清晰的职责分离 | 缓存决策会以新鲜度换取速度，并可能延迟撤销 |
| 执行可以分层：边缘、边车、进程内、数据 | 如果缺少细粒度的检查，粗粒度的边缘 PEP 会带来虚假的信心 |

核心矛盾在于集中化与可用性之间。一个中心化的决策点带来了一致性和治理，同时也在每一个请求的关键路径上放置了一次远程调用，所以一个缓慢或不可用的 PDP 意味着一个缓慢或不可用的产品。大多数成熟的部署通过分发策略而不是决策来解决这个问题：PAP 发布签名的策略包，每一个服务运行一个本地的 PDP（一个边车或一个嵌入式库），而决策是在同一台主机上根据最新的策略包做出的。PEP 保持简单；PDP 保持靠近。

## 实现要点

- **让绕过变得不可能。** 把 PEP 放在所有流量都必须流经的地方：一个默认应用的框架级中间件、一个只允许流量通过边车的网络策略，或者数据库行级安全。选择退出应当需要一个可见的、经过审查的注解。
- **以关闭的方式失败，并区分状态码。** 对拒绝返回 `403`，对“无法决定”返回 `503`，使监控可以把一个策略问题与一次服务中断区分开来（参见[故障安全默认](../故障安全默认/)）。
- **把未知的义务当作拒绝。** 一个悄悄忽略“对 SSN 进行脱敏”的 PEP 比没有 PEP 更糟糕。
- **小心地缓存。** 最多把允许缓存几秒钟，如果要缓存拒绝也只缓存很短的时间，并且永远不要缓存带有义务的决策。留意决策与操作之间的[检查时间到使用时间](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use)间隙。
- **在数据层过滤集合。** 对于列表端点，向 PDP 请求一个过滤条件（部分求值）并在查询中应用它，而不是在加载之后逐行检查。
- **记录决策的输入和输出**，带上一个关联 ID，并对敏感属性进行脱敏。这些日志就是你针对授权的[审计跟踪](../审计跟踪/)。
- **把策略与执行分开测试。** 用决策请求对策略进行单元测试（参见[策略即代码](../策略即代码/)），并对每一个 PEP 进行集成测试，以证明当 PDP 宕机或返回垃圾数据时它会拒绝。

## 已知应用

- Open Policy Agent 通常被部署为一个本地的 PDP，配合位于 Envoy（通过它的外部授权过滤器）、Kubernetes 准入控制（Gatekeeper）和应用程序中间件中的 PEP。
- Envoy 的 `ext_authz` 过滤器以及 Istio 的授权策略充当边车 PEP 和网关 PEP。
- 诸如 AuthzForce 和 WSO2 Identity Server 之类的 XACML 3.0 产品实现了来自 OASIS 标准的 PEP、PDP、PIP 和 PAP 角色。
- Amazon Verified Permissions 提供了一个托管的 Cedar PDP，应用程序从它们自己的 PEP 中调用它。
- PostgreSQL 行级安全在数据层、在每一条应用程序路径之下强制执行策略。

## 相关模式

- [完全仲裁](../完全仲裁/)：PEP 之所以存在就是为了实现的原则。
- [基于属性的访问控制](../基于属性的访问控制/)和[基于角色的访问控制](../基于角色的访问控制/)：PDP 所评估的模型；PEP 并不在乎是哪一个。
- [策略即代码](../策略即代码/)：PDP 背后的策略如何被编写、测试和发布。
- [守门人](../守门人/)：一个在请求到达受信任的服务之前验证它们的加固主机；常常承载一个粗粒度的 PEP。
- [API 网关](../api-网关/)：检查令牌和范围的边缘 PEP 的一个常见归宿。
- [边车模式](../边车模式/)：在每一个服务实例旁边运行一个 PEP（常常还有一个本地的 PDP）。
- [拦截器模式](../拦截器模式/)：用来在处理器周围放置一个 PEP 的进程内机制。
- [委托授权](../委托授权/)：一个资源服务器处的 PEP 验证在委托之下签发的令牌和范围。

## 参考文献与延伸阅读

- R. Yavatkar、D. Pendarakis 和 R. Guerin，“A Framework for Policy-based Admission Control”，RFC 2753，IETF，2000 年。<https://www.rfc-editor.org/rfc/rfc2753>
- OASIS，“eXtensible Access Control Markup Language (XACML) Version 3.0”，OASIS Standard，2013 年。<https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Vincent C. Hu 等，“Guide to Attribute Based Access Control (ABAC) Definition and Considerations”，NIST Special Publication 800-162，2014 年，2019 年更新。<https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，“Zero Trust Architecture”，NIST Special Publication 800-207，2020 年。<https://doi.org/10.6028/NIST.SP.800-207>
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。<https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Open Policy Agent 文档。<https://www.openpolicyagent.org/docs/latest/>
- Envoy 文档，“External Authorization” HTTP 过滤器。<https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/ext_authz_filter>
- OWASP，“A01:2021 Broken Access Control”，OWASP Top 10。<https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- Wikipedia，“XACML”。<https://en.wikipedia.org/wiki/XACML>
