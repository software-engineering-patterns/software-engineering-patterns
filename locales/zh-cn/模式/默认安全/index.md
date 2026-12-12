---
title: 默认安全
slug: 默认安全
category: security
kind: pattern
summary: 发布开箱即用的配置就已经是安全的软件，使削弱安全性需要一个有意的、可见的、有文档记录的选择，而不是让加强安全性需要额外的工作。
aliases:
  - 安全默认值
  - 默认即安全
  - Secure defaults
  - Safe by default
tags:
  - configuration
  - hardening
  - secure-by-design
  - developer-experience
related:
  - 故障安全默认
  - 心理可接受性
  - 最小权限原则
  - 纵深防御
  - 约定优于配置
  - 密钥管理
  - 威胁建模
  - 机制经济性
---
# 默认安全

## 概要

默认安全意味着一个产品发布时附带的配置就是安全的那一种。身份验证是开启的，加密是开启的，网络监听器是关闭的或者绑定在 localhost 上，调试输出是关闭的，并且没有共享的默认密码。任何想要一个不那么安全的设置的人都可以得到它，但他们必须明确地提出要求，而产品会让这个选择变得可见。负担从每一位客户身上转移到了构建产品的那一个供应商身上。

## 别名

安全默认值（secure defaults）、默认即安全（safe by default）。Microsoft 的安全开发生命周期把它的目标概括为“SD3+C”：设计安全（secure by design）、默认安全（secure by default）、部署安全（secure in deployment）以及沟通（communications）。2023 年，CISA 及其合作机构把默认安全作为它们的“设计安全”（Secure by Design）倡议的两大支柱之一。

## 意图

让安全的配置成为人们什么也不做时得到的那一种，使安全性不依赖于每一位运维人员都去阅读、理解并正确地应用一份加固指南。

## 问题

2017 年初，攻击者擦除或勒索了数以万计可以从互联网访问、并且没有身份验证的 MongoDB 数据库。这些数据库并没有在任何巧妙的意义上被黑客攻破。较旧的 MongoDB 版本在没有一个加固的配置文件的情况下启动时，会监听所有的网络接口，并且除非运维人员开启，否则不要求身份验证。许多运维人员从来没有开启它。关于保护一个安装的文档一直都存在，但这并不重要。MongoDB 在当年晚些时候发布的 3.6 版本中，把默认设置改为只绑定到 localhost。

同样的故事在以下情形中一再重演：发布时附带 `admin/admin` 的路由器、一开始就是公开的云存储桶、在生产环境中打印堆栈跟踪的 Web 框架，以及最容易使用的 API 会跳过证书验证的库。每一次，产品的文档中都包含一份加固指南，而每一次，都有很大一部分安装从来没有应用它。

CISA 的指南直截了当地指出了这个问题：制造商不是设置更安全的默认值，而是“常常选择编写一份客户必须自费实施的加固指南”，而“依赖加固指南根本无法扩展”。一份加固指南是一份清单，上面列着供应商本可以一次性完成、却要求成千上万的客户各自地、正确地、永远地去完成的事情。

## 背景与制约因素

- **大多数人从来不会更改默认值。** [默认效应](https://en.wikipedia.org/wiki/Default_effect)是行为研究中最可靠的发现之一，而处于时间压力之下的运维人员也不例外。
- **便利会带来销量。** 一个在你安装的那一刻就能工作的产品，比一个先要求证书和密码的产品演示效果更好。
- **向后兼容会朝相反的方向拉扯。** 更改一个不安全的默认值可能会破坏依赖于它的现有部署。
- **有些环境需要不同的设置。** 本地开发、物理隔离的网络和测试夹具都有放松控制的真实理由。
- **每一个选项都有代价。** 每一个安全设置都为用户增加了一个决策，并为你增加了一种需要测试的组合。CISA 指出，理想情况下一个设置“根本不应该存在”。
- **责任在于构建者。** 供应商比任何客户都更了解产品的风险，并且可以一次性地为所有人修正一个默认值。

## 解决方案

为每一个与安全相关的设置选择最安全的合理值，并让它成为默认值。对任何更弱的东西要求明确的、命名的、可见的选择退出，并在最危险的选择退出永远没有意义的地方，例如在生产环境中，直接拒绝它们。在可以的时候完全移除不安全的功能，而不是把它们默认关闭。跟踪每一个对安全基线的偏离，并报告它。

具体来说，一个默认安全的产品：

- 从第一次运行起就要求身份验证，没有通用的默认密码。它要么让管理员在安装期间设置一个密码，要么为每一个安装生成一个唯一的密码。
- 无需额外的配置就加密网络流量和存储的秘密。
- 暴露最小的[攻击面](https://en.wikipedia.org/wiki/Attack_surface)：监听器绑定到 localhost，可选的模块关闭，管理端点在需要之前处于禁用状态。
- 遵循[最小权限原则](../最小权限原则/)，授予新用户和新集成让它们能够工作的最小权限。
- 为不安全的选项命名，使它们看起来就不安全（React 中的 `dangerouslySetInnerHTML` 是著名的例子），并要求为使用它们写下一个理由。
- 用 CISA 所说的“放松指南”取代加固指南：记录每一个安全的默认值、它为什么存在，以及放松它时你接受了什么风险。

参与者有：

- **产品或库**：拥有默认值和配置解析器。
- **配置解析器**：把用户的输入与安全的默认值合并，验证组合，并拒绝被禁止的组合。
- **不安全的覆盖**：明确命名的选项，每一个都需要一个理由，各自放松一个默认值。
- **安全报告**：一条启动日志条目、一个指标或一个管理页面，列出每一个对安全基线的活跃偏离。

把这一点与[故障安全默认](../故障安全默认/)区分开来，后者是 Saltzer 和 Schroeder 1975 年提出的原则，即访问决策应当基于明确的许可，使得当没有任何规则适用时，答案是“拒绝”。故障安全默认管理的是一项访问检查的逻辑。默认安全管理的是一个产品发布时附带的配置。一个产品可以实现故障安全的访问检查，同时发布时却带着一个开放的管理端口，反之亦然。

## 结构

```mermaid
flowchart LR
    O[Operator options] --> CR[Configuration resolver]
    D[Safe defaults] --> CR
    CR -->|forbidden in production| X[Startup error]
    CR -->|allowed with reason| W[Security report and warnings]
    CR --> RC[Resolved configuration]
    RC --> S[Running service]
```

运维人员只提供他们想要更改的东西。解析器从安全的默认值开始，应用运维人员的选项，并根据环境检查不安全的覆盖。被禁止的组合会在服务启动之前就让它停止。被允许的覆盖会被记录并公布，所以一次偏离永远不会被忽视。服务只会看到解析之后的配置。

## 示例

这个配置解析器属于一家公司的内部 HTTP 服务工具包。团队用一行配置就能得到一个安全的服务，而每一次削弱都需要一个带有理由的命名覆盖。

```typescript
export type Environment = "development" | "test" | "production";

interface Justified {
  reason: string;
}

export interface UnsafeOverrides {
  dangerouslyAllowPlaintextHttp?: Justified;    // e.g. TLS terminated by a sidecar
  dangerouslyAllowAnyOrigin?: Justified;
  dangerouslyDisableAuthentication?: Justified;
  dangerouslyExposeErrorDetails?: Justified;
}

export interface ServiceOptions {
  name: string;
  environment: Environment;
  listenHost?: string;
  port?: number;
  tls?: { certFile: string; keyFile: string };
  allowedOrigins?: readonly string[];
  sessionTtlMinutes?: number;
  unsafe?: UnsafeOverrides;
}

export interface ResolvedConfig {
  name: string;
  listenHost: string;
  port: number;
  tls: { certFile: string; keyFile: string } | null;
  allowedOrigins: readonly string[] | "*";
  requireAuthentication: boolean;
  exposeErrorDetails: boolean;
  cookie: { secure: boolean; httpOnly: true; sameSite: "lax" | "strict" };
  sessionTtlMinutes: number;
  securityHeaders: Readonly<Record<string, string>>;
  deviations: readonly string[];
}

const SAFE_HEADERS = {
  "strict-transport-security": "max-age=63072000; includeSubDomains",
  "content-security-policy": "default-src 'self'; frame-ancestors 'none'",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
} as const;

const FORBIDDEN_IN_PRODUCTION: ReadonlySet<keyof UnsafeOverrides> = new Set([
  "dangerouslyDisableAuthentication",
  "dangerouslyExposeErrorDetails",
  "dangerouslyAllowAnyOrigin",
]);

export class InsecureConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InsecureConfigurationError";
  }
}

export function resolveServiceConfig(options: ServiceOptions): ResolvedConfig {
  const unsafe = options.unsafe ?? {};
  const deviations: string[] = [];

  for (const [key, value] of Object.entries(unsafe) as [keyof UnsafeOverrides, Justified | undefined][]) {
    if (!value) continue;
    if (value.reason.trim().length < 10) {
      throw new InsecureConfigurationError(`${key} needs a real reason, not "${value.reason}".`);
    }
    if (options.environment === "production" && FORBIDDEN_IN_PRODUCTION.has(key)) {
      throw new InsecureConfigurationError(`${key} is not allowed in production.`);
    }
    deviations.push(`${key}: ${value.reason}`);
  }

  if (!options.tls && !unsafe.dangerouslyAllowPlaintextHttp) {
    throw new InsecureConfigurationError("TLS is required. Provide tls, or justify dangerouslyAllowPlaintextHttp.");
  }

  const plaintext = !options.tls;
  return {
    name: options.name,
    listenHost: options.listenHost ?? "127.0.0.1", // reachable from the network only when you say so
    port: options.port ?? 8443,
    tls: options.tls ?? null,
    allowedOrigins: unsafe.dangerouslyAllowAnyOrigin ? "*" : options.allowedOrigins ?? [],
    requireAuthentication: !unsafe.dangerouslyDisableAuthentication,
    exposeErrorDetails: Boolean(unsafe.dangerouslyExposeErrorDetails),
    cookie: { secure: !plaintext || options.environment === "production", httpOnly: true, sameSite: "lax" },
    sessionTtlMinutes: Math.min(options.sessionTtlMinutes ?? 30, 12 * 60),
    securityHeaders: SAFE_HEADERS,
    deviations,
  };
}
```

使用它的方式是这样的。生产服务只需要它的名称、环境、证书，以及它必须接受流量的那一个主机。开发服务可以放松设置，但必须说明原因，而工具包会在启动时报告它。

```typescript
declare function startService(config: ResolvedConfig): Promise<void>;
declare const metrics: { gauge(name: string, value: number, tags: Record<string, string>): void };

async function boot(options: ServiceOptions): Promise<void> {
  const config = resolveServiceConfig(options);
  for (const deviation of config.deviations) {
    console.warn(`[${config.name}] security default relaxed: ${deviation}`);
  }
  metrics.gauge("security.default_deviations", config.deviations.length, { service: config.name });
  await startService(config);
}

await boot({
  name: "inventory-api",
  environment: "production",
  listenHost: "0.0.0.0",
  tls: { certFile: "/var/run/certs/tls.crt", keyFile: "/var/run/certs/tls.key" },
  allowedOrigins: ["https://inventory.example.com"],
});

await boot({
  name: "inventory-api",
  environment: "development",
  unsafe: {
    dangerouslyAllowPlaintextHttp: { reason: "local laptop only, no TLS proxy" },
    dangerouslyExposeErrorDetails: { reason: "stack traces help during local debugging" },
  },
});
```

注意一个团队什么也不做就能得到什么：身份验证开启，要求 TLS，CORS 关闭，错误细节被隐藏，cookie 设置了 `HttpOnly` 和 `Secure`，会话很短，并且设置了安全头部。一个想要更弱设置的团队可以得到它，但它会在代码审查中以一个以“dangerously”开头的词出现，旁边是一句解释原因的话，并且会出现在一个按服务统计偏离数量的仪表盘上。

## 何时使用

- 任何其他人安装、配置或在其之上构建的产品、库、框架或平台。
- 内部平台和服务模板，在那里一个团队的默认值会变成数百个服务的配置。
- 客户在安装之后很少重新配置的设备和装置。
- 有着一个操作的安全变体和不安全变体的 API，例如转义输出和原始输出。
- 新的主要版本，在那里你有机会通过一个有文档记录的破坏性变更来修正一个不安全的默认值。

## 何时不使用

- 作为让产品无法使用的默认值的借口。如果安全的默认值让人们无法完成设置，他们就会找到最不安全的变通办法。把这个模式与[心理可接受性](../心理可接受性/)结合起来。
- 在一个补丁版本中悄悄地改变现有用户所依赖的行为。有意地更改不安全的默认值，并提供通知和一条迁移路径。
- 对于没有安全影响的设置，在那里一个为了性能或便利而选择的默认值是完全可以的。
- 作为唯一的控制。一个安全的默认值保护新的安装；它对一个有意覆盖它的运维人员毫无作用，所以监控和[纵深防御](../纵深防御/)仍然很重要。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 保护了许多从来不更改配置的用户 | 首次运行的体验有更多的步骤（证书、密码） |
| 把安全工作从每一位客户转移到一个供应商 | 更改一个现有的默认值可能会破坏部署 |
| 让偏离变得明确、可审查和可衡量 | 安全的默认值可能并不适合不寻常的环境 |
| 缩小了加固指南以及出错的空间 | 开发者可能会不加阅读地复制“dangerously”覆盖 |
| 缩小了一个典型安装的攻击面 | 配置处理中有更多的验证代码 |

核心矛盾在于首次接触时的安全性与便利性之间。不安全的默认值让一个产品可以很快地试用，也很容易演示；安全的默认值为第一个小时增加了步骤，却保护了之后的每一个小时。解决办法是把安全的步骤自动化（生成证书、生成唯一的凭据、提供一个引导式设置），使安全也同样快速，并让放松保持可能、但很显眼。

## 实现要点

- **优先移除功能，而不是把它们默认关闭。** 一个你不再发布的协议不可能被意外地重新启用。
- **生成凭据，绝不要嵌入凭据。** 每个安装唯一的秘密应当存放在一个由[密钥管理](../密钥管理/)描述的存储中，而不是在你的源代码树中。
- **在启动时失败，而不是在运行时。** 在进程接受流量之前拒绝一个不安全的生产配置。
- **让安全的 API 成为短的那一个。** `render(text)` 会进行转义；`renderTrustedHtml(html)` 则不会。开发者会选择更短的名称。
- **编写一份放松指南。** 对于每一个默认值，记录它防范的是什么，以及放松它时你接受了什么。
- **衡量偏离。** 按服务和按类型统计覆盖的数量；一个不断上升的数量是一个默认值有误或者缺少一份指南的信号。
- **用[威胁建模](../威胁建模/)重新审视默认值。** 新的威胁会改变“安全”的含义。TLS 版本、密码套件和会话时长都会过时。
- **默认值就是约定。** [约定优于配置](../约定优于配置/)同样适用于安全：约定的路径应当就是安全的路径。

## 已知应用

- 在暴露的、未经身份验证的数据库遭到大规模利用之后，MongoDB 3.6 把默认的网络绑定改为了 localhost。
- 从 2023 年 4 月开始，Amazon S3 开始为新的存储桶默认启用“阻止公共访问”并禁用访问控制列表。
- OpenBSD 长期以来一直提倡“默认安全”，发布时服务都处于关闭状态，并声称几十年来默认安装中只出现过极少的远程漏洞。
- React 会转义在 JSX 中渲染的值，而不进行转义的替代方案被命名为 `dangerouslySetInnerHTML`。
- Ruby on Rails 默认为新的应用程序启用跨站请求伪造保护。
- CISA 的“设计安全”指南要求制造商消除默认密码，让 MFA 对管理员来说成为需要主动选择退出的选项，并免费提供日志记录和单点登录。

## 相关模式

- [故障安全默认](../故障安全默认/)：除非授予了许可，否则访问检查会拒绝；默认安全关注的是发布时附带的配置。
- [心理可接受性](../心理可接受性/)：安全的默认值也必须是可用的，否则人们会覆盖它们。
- [最小权限原则](../最小权限原则/)：新的账户、令牌和集成应当从最小的权利开始。
- [纵深防御](../纵深防御/)：默认值是一层；其他层会拦住有意的或错误的覆盖。
- [约定优于配置](../约定优于配置/)：约定的路径就是安全的路径。
- [密钥管理](../密钥管理/)：生成的、每个安装唯一的凭据存放的地方。
- [威胁建模](../威胁建模/)：告诉你哪些默认值是重要的，以及何时更改它们。
- [机制经济性](../机制经济性/)：更少的设置意味着更少的错误配置方式。

## 参考文献与延伸阅读

- CISA 及其合作机构，*Shifting the Balance of Cybersecurity Risk: Principles and Approaches for Secure by Design Software*，2023 年 10 月（首次发布于 2023 年 4 月）。<https://www.cisa.gov/sites/default/files/2023-10/SecureByDesign_1025_508c.pdf>
- CISA，“Secure by Design”。<https://www.cisa.gov/securebydesign>
- Michael Howard 和 Steve Lipner，*The Security Development Lifecycle*，Microsoft Press，2006 年。
- Michael Howard 和 David LeBlanc，*Writing Secure Code*，第 2 版，Microsoft Press，2002 年。
- 英国国家网络安全中心，“Secure by default”。<https://www.ncsc.gov.uk/information/secure-default>
- OWASP Foundation，“A05:2021 Security Misconfiguration”，OWASP Top 10。<https://owasp.org/Top10/A05_2021-Security_Misconfiguration/>
- MongoDB 文档，“IP Binding in Self-Managed Deployments”。<https://www.mongodb.com/docs/manual/core/security-mongodb-configuration/>
- AWS 新闻博客，“Heads-Up: Amazon S3 Security Changes Are Coming in April of 2023”。<https://aws.amazon.com/blogs/aws/heads-up-amazon-s3-security-changes-are-coming-in-april-of-2023/>
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，第 63 卷，第 9 期，1975 年。故障安全默认的出处。<https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia，“Secure by design”。<https://en.wikipedia.org/wiki/Secure_by_design>
