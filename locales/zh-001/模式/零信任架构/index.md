---
title: 零信任架构
slug: 零信任架构
category: security
kind: pattern
summary: 不基于网络位置授予任何隐式信任；使用新鲜的上下文和一个中心策略，根据用户、工作负载和设备对每一个请求进行身份验证和授权。
aliases:
  - 零信任
  - 零信任安全模型
  - 无边界安全
  - Zero trust
  - Zero trust security model
  - Perimeterless security
tags:
  - access-control
  - identity
  - network-security
  - distributed-systems
related:
  - 策略执行点
  - 双向-tls
  - 访问令牌
  - 基于属性的访问控制
  - 完全仲裁
  - 纵深防御
  - 多因素认证
  - 最小权限原则
---
# 零信任架构

## 概要

零信任架构（ZTA）放弃了公司网络内部的任何东西都值得信任这一假设。每一个请求，无论是来自办公室里的一台笔记本电脑，还是来自同一个集群中的一个服务，都根据它自身的情况进行身份验证和授权：用户是谁，哪个工作负载在调用，设备处于什么状态，以及它想要什么资源。决策来自一个中心策略，并在尽可能靠近资源的地方被强制执行。

## 别名

零信任（zero trust）、[零信任安全模型](https://en.wikipedia.org/wiki/Zero_trust_security_model)、无边界安全（perimeterless security）。Google 的内部实现被称为 BeyondCorp。把这个思想应用于远程访问的产品常常以零信任网络访问（ZTNA）的名义销售。

## 意图

去除作为信任来源的网络位置，使一个进入了网络内部的攻击者得不到任何他们在网络外部得不到的东西，并使对每一个资源的访问都依赖于经过验证的身份和当前的上下文。

## 问题

一家物流公司以传统的方式运行它的内部工具。员工通过一个[虚拟专用网络](https://en.wikipedia.org/wiki/Virtual_private_network)（VPN）连接，一旦连接上，他们就可以访问仓库仪表盘、人力资源系统和薪资服务，而所有这些都接受来自内部地址范围的任何请求。服务之间通过普通的 HTTP 相互调用，因为“这全都是内部的”。

一个攻击者通过钓鱼攻击获取了一位仓库主管的 VPN 密码。从那个立足点出发，攻击者扫描了内部网络，找到了薪资服务，并发现它信任内部子网上的任何调用者。攻击者修改了十几条员工记录上的银行账户。日志中没有任何东西看起来不寻常：请求来自内部，所以它们从构造上就是受信任的。

这就是[横向移动](https://en.wikipedia.org/wiki/Lateral_movement_(cybersecurity))，而边界模型让它变得很容易。防火墙是包裹着一个柔软内部的一层硬壳。John Kindervag 2010 年那份为零信任模型命名的 Forrester 报告恰恰论证了这一点：防火墙内部的网络应当被视为敌对的，而不是一个安全区。随着工作转移到云服务、个人设备和家庭网络上，问题变得更糟了，在那些地方，“内部”不再有任何意义。

## 背景与制约因素

- **边界已经消融。** 用户在家工作，服务在好几个云中运行，合作伙伴通过 API 连接。没有一个单一的内部可以防守。
- **凭据会被盗。** 钓鱼、恶意软件和泄漏的令牌是家常便饭。一个信任任何曾经进入过的人的模型，在一个凭据泄漏时会严重失败。
- **上下文会变化。** 一台昨天打过补丁的设备今天可能就被攻陷了。一个在上午 9 点合法的会话可能在中午被劫持。
- **每一项检查都会耗费延迟和工程。** 对每一个请求进行身份验证和授权，并收集设备和工作负载的信号，会给每一条调用路径增加工作。
- **遗留系统并不总能参与。** 旧的应用程序可能不会说现代的身份验证协议，需要在它们前面放一个代理。
- **策略必须一致。** 数百个各自编写自己的访问逻辑的服务会逐渐偏离。中心策略加上本地强制执行能让规则保持一致。

## 解决方案

NIST Special Publication 800-207 把零信任描述为一组原则和一个逻辑架构。用平实的话来说，这些原则是：把每一个数据源和服务都视为一个资源；无论网络位置如何，都保护所有的通信；按会话授予访问；通过包含客户端、应用程序的身份以及可观察状态的动态策略来决定访问；监控所有资产的完整性和安全态势；在访问之前严格而动态地强制执行身份验证和授权；并尽可能多地收集信息，以便随着时间的推移改进安全态势。

SP 800-207 中的逻辑组件有：

- **策略引擎（PE）**：使用策略加上诸如身份、设备态势、威胁情报和活动日志之类的输入，决定是否授予对一个资源的访问。
- **策略管理器（PA）**：通过建立或拆除会话来执行引擎的决策，例如签发一个短期凭据。PE 和 PA 共同构成策略决策点。
- **[策略执行点](../策略执行点/)（PEP）**：位于请求路径之中、资源之前，根据决策允许或阻止流量。
- **主体、工作负载和设备**：用户、发起调用的软件以及它运行所在的机器。每一个都有一个经过验证的身份。
- **信号源**：身份提供者、设备管理、证书颁发机构、威胁情报源和日志。

实用的构建单元是强用户身份验证（通常带有[多因素认证](../多因素认证/)）、通过带有短期证书的[双向 TLS](../双向-tls/)实现的工作负载身份、在服务之间携带用户声明的签名[访问令牌](../访问令牌/)、设备态势检查，以及在每一个请求上进行评估的基于属性的策略。零信任在网络规模上应用了[完全仲裁](../完全仲裁/)。

零信任并不等同于[纵深防御](../纵深防御/)。纵深防御把控制层层叠加；一个边界防火墙加上内部信任是一个纵深防御设计，但它不是零信任。零信任特别地去除了对网络位置的隐式信任，并且很适合放在一个分层的防御之中。在一个零信任设计中，网络分段和微分段仍然有帮助，作为一种限制影响范围的方式，但它们不再是授予访问的依据。

## 结构

```mermaid
flowchart LR
    U[User on device] -->|request + token| PEP[Policy enforcement point]
    S[Calling workload] -->|mTLS identity| PEP
    PEP -->|access request| PE[Policy engine]
    IdP[Identity provider] --> PE
    MDM[Device management] --> PE
    TI[Threat signals] --> PE
    PE -->|decision| PA[Policy administrator]
    PA -->|allow or deny| PEP
    PEP -->|allowed requests only| R[(Resource)]
    PEP --> L[Decision log]
```

每一个请求都只能通过一个执行点到达资源。执行点收集它所知道的东西（用户令牌、工作负载证书、设备证明、请求的操作），并询问策略引擎。引擎把这些与来自身份提供者、设备管理和威胁情报源的信号结合起来，并返回一个决策。执行点应用它并记录它。请求的源地址在决策中的任何地方都不会出现。

## 示例

这个执行点守护着薪资服务。工作负载身份来自已经由双向 TLS 握手验证过的客户端证书，用户身份来自一个签名令牌，而设备态势来自设备管理服务。一个小的策略引擎评估规则，并默认拒绝。

```typescript
import { X509Certificate } from "node:crypto";

export interface Subject {
  userId: string;
  groups: readonly string[];
  authTime: Date;
  authMethods: readonly string[]; // the "amr" claim, for example ["pwd", "mfa"]
}

export interface DevicePosture {
  deviceId: string;
  managed: boolean;
  diskEncrypted: boolean;
  daysSincePatch: number;
}

export type Action = "read" | "write";

export interface AccessRequest {
  subject: Subject;
  workloadId: string; // SPIFFE ID of the calling service
  device: DevicePosture | null;
  resource: string;
  action: Action;
  at: Date;
}

export type Decision =
  | { allow: true; rule: string; obligations: readonly string[] }
  | { allow: false; rule: string; reason: string };

export interface PolicyRule {
  name: string;
  appliesTo(request: AccessRequest): boolean;
  evaluate(request: AccessRequest): Decision;
}

export class PolicyEngine {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  decide(request: AccessRequest): Decision {
    const rule = this.rules.find((r) => r.appliesTo(request));
    return rule ? rule.evaluate(request) : { allow: false, rule: "default", reason: "no rule grants this access" };
  }
}

const isHealthy = (d: DevicePosture | null): d is DevicePosture =>
  d !== null && d.managed && d.diskEncrypted && d.daysSincePatch <= 14;

const recentMfa = (s: Subject, at: Date, maxMinutes: number): boolean =>
  s.authMethods.includes("mfa") && at.getTime() - s.authTime.getTime() <= maxMinutes * 60_000;

const PAYROLL_WEB = "spiffe://corp.example/ns/hr/sa/payroll-web";

export const payrollPolicy = new PolicyEngine([
  {
    name: "payroll-write",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "write",
    evaluate: (r) => {
      if (r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-write", reason: "untrusted calling workload" };
      if (!r.subject.groups.includes("payroll-admins")) return { allow: false, rule: "payroll-write", reason: "not a payroll admin" };
      if (!isHealthy(r.device)) return { allow: false, rule: "payroll-write", reason: "device not compliant" };
      if (!recentMfa(r.subject, r.at, 15)) return { allow: false, rule: "payroll-write", reason: "step-up MFA required" };
      return { allow: true, rule: "payroll-write", obligations: ["notify-employee"] };
    },
  },
  {
    name: "payroll-read",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "read",
    evaluate: (r) => {
      const staff = r.subject.groups.some((g) => g === "hr-staff" || g === "payroll-admins");
      if (!staff || r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-read", reason: "not HR staff via payroll-web" };
      // Unmanaged devices may read, but the response is watermarked and downloads are disabled.
      return { allow: true, rule: "payroll-read", obligations: isHealthy(r.device) ? [] : ["watermark", "no-download"] };
    },
  },
]);

export function workloadIdFrom(peerCertificatePem: string): string {
  // The TLS layer has already verified the chain; here we only read the identity.
  const san = new X509Certificate(peerCertificatePem).subjectAltName ?? "";
  const uri = san.split(", ").find((entry) => entry.startsWith("URI:spiffe://"));
  if (!uri) throw new Error("peer certificate has no SPIFFE ID");
  return uri.slice("URI:".length);
}
```

下面是包裹每一个处理器的执行点。它从来不查看源 IP 地址。

```typescript
export interface IncomingRequest {
  method: string;
  path: string;
  peerCertificatePem: string | undefined;
  headers: Readonly<Record<string, string | undefined>>;
}

export interface Reply {
  status: number;
  body: string;
}

interface TokenVerifier {
  verify(bearerToken: string): Promise<Subject>; // checks signature, issuer, audience, expiry
}

interface DeviceRegistry {
  postureFor(attestation: string): Promise<DevicePosture | null>;
}

interface DecisionLog {
  write(entry: { request: AccessRequest; decision: Decision }): void;
}

type Handler = (request: IncomingRequest, subject: Subject, obligations: readonly string[]) => Promise<Reply>;

export function enforce(
  deps: { tokens: TokenVerifier; devices: DeviceRegistry; policy: PolicyEngine; log: DecisionLog },
  handler: Handler,
): (request: IncomingRequest) => Promise<Reply> {
  return async (request) => {
    const bearer = request.headers["authorization"]?.replace(/^Bearer /, "");
    if (!bearer || !request.peerCertificatePem) return { status: 401, body: "authentication required" };

    let access: AccessRequest;
    try {
      const attestation = request.headers["x-device-attestation"];
      access = {
        subject: await deps.tokens.verify(bearer),
        workloadId: workloadIdFrom(request.peerCertificatePem),
        device: attestation ? await deps.devices.postureFor(attestation) : null,
        resource: request.path.replace(/^\/+/, ""),
        action: request.method === "GET" ? "read" : "write",
        at: new Date(),
      };
    } catch {
      return { status: 401, body: "invalid credentials" };
    }

    const decision = deps.policy.decide(access);
    deps.log.write({ request: access, decision });
    if (!decision.allow) return { status: 403, body: decision.reason };
    return handler(request, access.subject, decision.obligations);
  };
}

declare const tokens: TokenVerifier;
declare const devices: DeviceRegistry;
declare const decisionLog: DecisionLog;
declare function updateBankAccount(path: string, actor: string): Promise<void>;

export const updatePayroll = enforce({ tokens, devices, policy: payrollPolicy, log: decisionLog }, async (request, subject) => {
  await updateBankAccount(request.path, subject.userId);
  return { status: 204, body: "" };
});
```

在那个钓鱼故事中，被盗的 VPN 密码现在只能给攻击者带来很少的东西。攻击者没有带有 `payroll-admins` 组的令牌，没有受管理的设备，没有新鲜的第二因素，也没有 `payroll-web` 工作负载的证书。即使是一个被完全攻陷的主管账户，也只能从一台健康的设备上做那位主管能做的事情，而每一次尝试都会出现在决策日志中。

在生产环境中，策略引擎常常是一个单独的服务，或者是一个诸如 Open Policy Agent 之类的策略库，在一个边车中进行评估；上面的进程内引擎让示例保持可读。证书来自一个诸如 SPIFFE 之类的工作负载身份系统，并且每隔几个小时轮换一次。

## 何时使用

- 远程或混合办公、并使用云托管应用程序的员工队伍。
- 许多服务相互调用、而一个被攻陷的服务绝不能触及一切的微服务平台。
- 有着敏感数据（薪资、健康记录、支付）的环境，在那里横向移动会是灾难性的。
- 有着监管或合同上的零信任要求的组织，例如受 OMB 备忘录 M-22-09 约束的美国联邦机构。
- 用按应用程序的访问取代一个授予宽泛网络访问的 VPN。

## 何时不使用

- 作为一个你可以一次性购买的产品。零信任是一种架构和一个计划；在一个未经改变的扁平网络前面放一个供应商网关，只是一个换了新名字的边界。
- 对于一个小型的单应用程序系统，在那里一个经过身份验证和授权的单一入口点已经仲裁了每一次访问。你可能已经获得了大部分的好处。
- 对于没有通往外部的网络路径的隔离控制系统，在那里物理隔离是更强的控制，而按请求的身份基础设施反而会增加风险。
- 当你缺少一个可靠的身份提供者和资产清单时。先解决这些问题；建立在不可靠的身份之上的零信任策略只是猜测。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 被盗的网络访问不再意味着对资源的访问 | 需要针对用户、工作负载和设备的成熟身份体系 |
| 限制了横向移动和影响范围 | 给每一条请求路径增加了延迟和依赖 |
| 对办公室、家庭和云一视同仁 | 策略引擎和身份提供者成了关键依赖 |
| 中心化的、可审计的策略，带有每一个决策的日志 | 遗留应用程序需要代理或重写 |
| 感知上下文的决策（设备健康状况、MFA 新鲜度） | 大规模的、历时多年的迁移，伴随着组织上的变革 |

核心矛盾在于保证与依赖之间。在每一个请求上检查一切去除了隐式信任，同时也让你的身份提供者、证书颁发机构和策略引擎成为每一个请求的关键路径的一部分。如果它们失败了，一切都会以关闭的方式失败。解决办法是把这些组件视为零级基础设施，为它们提供各自的冗余，在靠近执行点的地方缓存短期的决策和凭据，并以增量的方式迁移，从最有价值的资源开始。

## 实现要点

- **从身份和清单开始。** 你无法为你无法识别的用户、设备和服务编写策略。
- **使用短期凭据。** 在几分钟或几小时之内过期的证书和令牌限制了盗窃的价值，并让撤销变得不那么关键。
- **以关闭的方式失败，但要为此做好规划。** 当策略引擎无法访问时，就拒绝。然后确保它很少无法访问。
- **让策略远离应用程序代码。** 用[基于属性的访问控制](../基于属性的访问控制/)规则或者策略即代码来表达它，像软件一样进行版本控制和测试。
- **记录每一个决策。** 被允许和被拒绝的请求，连同输入，是你进行事件响应和策略调优的最佳信号。
- **按请求应用最小权限。** 零信任给了你上下文，使你可以恰好授予每一个请求所需要的东西，这就是被持续应用的[最小权限原则](../最小权限原则/)。
- **使用一个成熟度模型。** CISA 的零信任成熟度模型把这段旅程分解为支柱（身份、设备、网络、应用程序和工作负载、数据）和阶段，这有助于安排工作的顺序。

## 已知应用

- Google 的 BeyondCorp 把员工访问从一个特权网络转移到对用户和设备的按请求检查，正如从 2014 年开始的一系列论文中所描述的那样。
- 美国联邦机构受 OMB 备忘录 M-22-09（2022 年）的指示，朝着零信任架构迈进，并以 CISA 的成熟度模型作为指导。
- Microsoft Entra 条件访问在每一次登录 Microsoft 及相连的应用程序时评估用户、设备、位置和风险信号。
- SPIFFE 及其参考实现 SPIRE 签发用于服务之间双向 TLS 的短期工作负载身份。
- 诸如 Istio 之类的服务网格在服务之间强制执行双向 TLS 和按请求的授权策略。

## 相关模式

- [策略执行点](../策略执行点/)：位于请求路径中、应用零信任决策的组件。
- [双向 TLS](../双向-tls/)：对每一个连接的两端进行身份验证，是工作负载身份的通常基础。
- [访问令牌](../访问令牌/)：在服务之间携带经过验证的用户身份和声明。
- [基于属性的访问控制](../基于属性的访问控制/)：使用诸如设备态势和时间之类的上下文的策略模型。
- [完全仲裁](../完全仲裁/)：1975 年提出的、每一次访问都要被检查的原则，零信任把它应用于整个网络。
- [纵深防御](../纵深防御/)：分层的控制；零信任去除了那些层常常假定存在的受信任的内部。
- [多因素认证](../多因素认证/)：强用户身份验证是一个先决条件。
- [最小权限原则](../最小权限原则/)：按请求的决策让窄授权变得切实可行。

## 参考文献与延伸阅读

- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，*Zero Trust Architecture*，NIST Special Publication 800-207，2020 年。<https://csrc.nist.gov/pubs/sp/800/207/final>
- John Kindervag，“No More Chewy Centers: Introducing the Zero Trust Model of Information Security”，Forrester Research，2010 年。
- Rory Ward 和 Betsy Beyer，“BeyondCorp: A New Approach to Enterprise Security”，*;login:*，第 39 卷，第 6 期，2014 年。<https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/>
- Evan Gilman 和 Doug Barth，*Zero Trust Networks: Building Secure Systems in Untrusted Networks*，O'Reilly，2017 年。
- CISA，*Zero Trust Maturity Model*，2.0 版，2023 年。<https://www.cisa.gov/zero-trust-maturity-model>
- Office of Management and Budget，“Moving the U.S. Government Toward Zero Trust Cybersecurity Principles”，备忘录 M-22-09，2022 年。<https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf>
- 英国国家网络安全中心，“Zero trust architecture design principles”。<https://www.ncsc.gov.uk/collection/zero-trust-architecture>
- Microsoft，“Zero Trust as a security foundation”，Microsoft Learn。<https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview>
- SPIFFE 项目文档。<https://spiffe.io/>
- Wikipedia，“Zero trust security model”。<https://en.wikipedia.org/wiki/Zero_trust_security_model>
