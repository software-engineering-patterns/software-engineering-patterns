---
title: 硬编码
slug: 硬编码
category: anti-patterns
kind: anti-pattern
summary: 那些应当随环境、顾客或时间而变化的值，例如 URL、凭据、限制和业务规则，被直接写进了源代码，所以修改它们需要一次代码修改和一次重新部署。
aliases:
  - 硬编码
  - 硬编码的值
  - Hardcoding
  - Hard-Coded Values
tags:
  - configuration
  - maintainability
  - security
  - deployment
  - secrets
related:
  - 魔法数字
  - 以字面常量取代魔法值
  - 外部化配置
  - 十二要素应用
  - 密钥管理
  - 功能开关
  - 内部平台效应
  - 依赖注入
---
# 硬编码

## 概要

[硬编码](https://en.wikipedia.org/wiki/Hard_coding)是把本应属于源代码之外的数据嵌入到源代码之中：数据库主机、API 端点、凭据、文件路径、超时时间、税率、特定于某个顾客的规则。程序在作者心目中的那一种情况下能够工作，而在其他任何地方都不行。对一个值的每一次修改都变成了一次代码修改、一次评审、一次构建和一次部署，而最糟糕的情况，即一个硬编码的密钥，会泄露给每一个能够阅读代码仓库的人。

## 别名

硬编码（hardcoding）、硬编码的值（hard-coded values），或者把一个值“烘焙进去”（baking in）。相反的极端，即把逻辑本身移到配置之中，直到配置变成了一门编程语言，有时被称为[软编码](https://en.wikipedia.org/wiki/Softcoding)。

## 症状

- **代码中特定于环境的值。** `https://api.staging.example.com`、`localhost:5432`、`/home/deploy/uploads` 或者一个生产环境的队列名称出现在一个源文件中。
- **代码仓库中的凭据。** API 密钥、数据库密码或签名密钥是字符串字面量，也许是“暂时的”。MITRE 把这列为 CWE-798，“Use of Hard-coded Credentials”。
- **根据身份进行分支。** `if (tenantId === "acme-corp")`、`if (user.email.endsWith("@ourcompany.com"))` 或者 `if (region === "EU")` 散布在业务逻辑之中。
- **条件语句中的业务数字。** 税率、费率百分比、限制和门槛以字面量的形式出现在方法的中间。当这个数字没有名字时，这与[魔法数字](../魔法数字/)异味有重叠。
- **为非代码修改而重新部署。** 修改一个超时时间、一个发件人地址或一个折扣，需要一个拉取请求和一次发布。
- **每个环境一个不同的构建。** 团队为 staging 和生产环境维护着不同的分支或构建标志，因为这些值是被编译进去的。
- **代码中的日期。** 为一次促销而写的 `if (new Date() < new Date("2026-12-31"))`，必须有人记得去移除它。

## 成因

- **这是让它工作起来最快的方式。** 在开发期间只有一个环境和一位顾客，所以字面量是能够运行的最简单的东西。
- **留下来的“临时”值。** 一个本来用于演示的占位密钥或 URL 存活到了生产环境中，因为没有任何东西强制移除它。
- **没有配置机制。** 如果代码库中没有一种既定的读取配置的方式，每一位开发者要么自己发明一种，要么干脆跳过。
- **值的所有权不清晰。** 没有人决定免运费门槛是属于工程部门还是营销部门，所以它就存在于工程师能够编辑它的地方。
- **为重要顾客设置的特殊情况。** 在截止日期的压力之下，为一位大客户添加了一条一次性的规则，然后是第二条，然后是第三条。
- **误解了什么会变化。** 作者没有预料到这个值会在不同的环境、租户之间或者随着时间而不同。

## 后果

- **安全事件。** 提交到源代码管理中的密钥会扩散到每一个克隆、分叉、备份和 CI 日志之中，并且在被删除之后仍然留在版本历史中。轮换它们意味着一次代码修改。
- **部署的摩擦。** 如果每一个环境都需要不同的字面量，那么一个制品就无法从 staging 提升到生产环境。这破坏了[一次构建，多次部署](../一次构建-多次部署/)。
- **对变化的响应缓慢。** 一次监管方面的税率变化，或者一次需要更短超时时间的事故，都要等待发布列车。
- **隐藏的业务规则。** 特定于顾客的分支对于产品负责人和支持人员是不可见的，他们无法看到或修改它们。
- **测试困难。** 去访问一个固定的 URL、路径或时钟的代码很难被隔离运行；测试最终会访问真实的服务，或者依赖于当前的日期。
- **重复。** 同一个字面量最终出现在好几个文件中；修改它意味着要找到每一个副本，这就是[霰弹式修改](../霰弹式修改/)问题。

## 示例

一家网上商店的一个通知服务通过一家邮件提供商发送订单电子邮件，并应用一些业务规则。

```typescript
export class OrderNotifier {
  async sendShippedEmail(order: { id: string; tenantId: string; email: string; totalCents: number }) {
    // Customer-specific rule added for a big client.
    if (order.tenantId === "acme-corp") return; // Acme sends its own emails

    const body = {
      from: "orders@shop.example.com",
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      // Holiday promotion, remove after New Year.
      text: new Date() < new Date("2027-01-01")
        ? "Use code HOLIDAY10 for 10% off your next order."
        : "Thanks for shopping with us.",
    };

    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await fetch("https://api.mailprovider.example/v3/send", {
        method: "POST",
        headers: {
          Authorization: "Bearer EXAMPLE-SECRET-API-KEY-DO-NOT-COMMIT",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(5000),
      });
      if (res.ok) return;
      await new Promise((r) => setTimeout(r, 1000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Usage
await new OrderNotifier().sendShippedEmail({ id: "SO-10442", tenantId: "beta-shop", email: "kim@example.org", totalCents: 8_499 });
```

数一数将来需要修改的值：发件人地址（最终会按租户区分）、提供商的 URL（在 staging 中是不同的，在那里你不希望发送真实的电子邮件）、正式环境的 API 密钥（现在存在于每一位开发者的克隆和版本历史之中）、重试次数和超时时间（在一次事故期间进行调整）、促销文案及其结束日期（由营销部门拥有），以及 Acme 的豁免（由客户管理部门拥有）。每一个都需要一位工程师、一次评审和一次部署。测试这个类会发送真实的电子邮件，除非有人全局地修补 `fetch`。

## 重构后的方案

把会变化的东西与不会变化的东西分开，并把每一种值放在它的所有者能够安全地修改它的地方：

- **环境配置**（URL、超时时间、重试次数）在启动时从环境中获取，如[十二要素应用](../十二要素应用/)和[外部化配置](../外部化配置/)条目所述。只解析和验证一次，如果它是错的就快速失败。
- **密钥**来自一个密钥存储或被注入的环境变量，永远不要来自源代码；参见[密钥管理](../密钥管理/)。
- **业务数据**（促销、租户偏好）存在于一个由修改它们的人所拥有的数据库或管理工具之中，或者对于临时性的行为，放在一个[功能开关](../功能开关/)之后。
- **真正的常量**（一秒中的毫秒数、一个协议版本）留在代码中，并带有名字，使用[以字面常量取代魔法值](../以字面常量取代魔法值/)。

```typescript
// config.ts: read and validate once, at startup.
export interface MailConfig {
  apiUrl: URL;
  apiKey: string;
  defaultSender: string;
  timeoutMs: number;
  maxAttempts: number;
}

function required(env: Record<string, string | undefined>, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`Missing required environment variable ${name}`);
  return value;
}

function positiveInt(env: Record<string, string | undefined>, name: string, fallback: number): number {
  const raw = env[name];
  if (raw === undefined) return fallback;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new Error(`${name} must be a positive integer, got "${raw}"`);
  return n;
}

export function loadMailConfig(env: Record<string, string | undefined>): MailConfig {
  return {
    apiUrl: new URL(required(env, "MAIL_API_URL")),
    apiKey: required(env, "MAIL_API_KEY"), // injected from the secret store
    defaultSender: required(env, "MAIL_DEFAULT_SENDER"),
    timeoutMs: positiveInt(env, "MAIL_TIMEOUT_MS", 5_000),
    maxAttempts: positiveInt(env, "MAIL_MAX_ATTEMPTS", 3),
  };
}

// Business settings owned by people, not by code.
export interface TenantSettings { sendShippingEmails: boolean; senderAddress?: string }
export interface TenantSettingsStore { get(tenantId: string): Promise<TenantSettings> }
export interface PromotionService { footerFor(tenantId: string, at: Date): Promise<string> }

export class OrderNotifier {
  constructor(
    private readonly config: MailConfig,
    private readonly tenants: TenantSettingsStore,
    private readonly promotions: PromotionService,
    private readonly http: typeof fetch = fetch,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async sendShippedEmail(order: { id: string; tenantId: string; email: string }): Promise<void> {
    const settings = await this.tenants.get(order.tenantId);
    if (!settings.sendShippingEmails) return;

    const body = {
      from: settings.senderAddress ?? this.config.defaultSender,
      to: order.email,
      subject: `Your order ${order.id} has shipped`,
      text: await this.promotions.footerFor(order.tenantId, this.now()),
    };

    for (let attempt = 1; attempt <= this.config.maxAttempts; attempt++) {
      const res = await this.http(new URL("send", this.config.apiUrl), {
        method: "POST",
        headers: { Authorization: `Bearer ${this.config.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.config.timeoutMs),
      });
      if (res.ok) return;
      if (attempt < this.config.maxAttempts) await new Promise((r) => setTimeout(r, 1_000 * attempt));
    }
    throw new Error(`Could not send shipped email for ${order.id}`);
  }
}

// Composition root
// const notifier = new OrderNotifier(loadMailConfig(process.env), tenantStore, promotionService);
```

现在，这个类中没有烘焙进任何环境、密钥、顾客或日历。同一个构建在 staging 中针对一个沙箱邮件端点运行，在生产环境中针对真实的端点运行。轮换 API 密钥是一项运维任务。客户经理在租户设置中关闭 Acme 的电子邮件；营销部门在不进行发布的情况下安排促销。在测试中，你传入一个假的 `http` 和一个固定的 `now`，这是普通的[依赖注入](../依赖注入/)。请注意，`MAIL_API_URL` 应当以一个斜杠结尾（例如 `https://api.mailprovider.example/v3/`），使 `new URL("send", base)` 能在它之下进行解析。

如果一个密钥已经被提交了，仅仅从最新的版本中移除它是不够的：它仍然留在历史中以及每一个克隆之中。把它当作已经泄露，在提供商处轮换它，然后才进行清理。为了阻止下一次，在一个 pre-commit 钩子中以及持续集成中运行一个密钥扫描器（例如 gitleaks，或者你的代码托管平台内置的密钥扫描），并在代码库中搜索那些看起来特定于环境的主机、账户 ID 和租户名称。

两点提醒。第一，当你在启动时记录配置时，不要把密钥泄露到日志中；记录名称以及是否存在，而不是值。第二，不要矫枉过正。把每一个字面量都移到配置中，会产生没有人能理解的文件、从未被实际修改过的值，并最终产生一门拙劣地重新实现了编程语言的配置语言，这就是[内部平台效应](../内部平台效应/)。当开发者之外的某个人需要修改一个值、当它在不同的部署之间有所不同，或者当它是机密的时候，才把它外部化。

## 何时使用

硬编码是正确选择的情况比它的名声所暗示的要多：

- **真正的常量。** 物理和数学常数、单位换算、协议标识符以及 HTTP 状态码都不会变化。给它们命名并把它们留在代码中。
- **只随着代码而变化的值。** 如果修改一个值还需要修改它周围的逻辑，那么一个配置旋钮只是在假装灵活。
- **合理的默认值。** 代码中的一个默认超时时间或页面大小，可以被配置覆盖，让系统在零设置的情况下就能运行。
- **脚本、原型和测试。** 一次带有字面量值的一次性迁移或一个测试夹具，比一个读取配置的版本更清晰。
- **安全攸关的选择。** 允许的密码学算法或最低的 TLS 版本，固定在代码中并通过评审来修改，常常比作为可能被削弱的运行时旋钮暴露出来更安全。

## 何时不使用

- **凭据和密钥，始终如此。** 密钥、密码、令牌和证书永远不能被提交到源代码管理中。
- **任何在不同环境之间有所不同的东西。** 主机、端口、队列名称、存储桶名称和功能端点都属于部署配置。
- **运维人员在压力之下调整的值。** 超时时间、重试次数、连接池大小和速率限制可能需要在一次事故期间、无需发布就能修改。
- **由非工程师拥有的业务规则。** 价格、促销、门槛和税率应当是它们的所有者能够看到和修改的数据。
- **特定于顾客的行为。** 基于一个租户或顾客 ID 的分支属于租户设置或权益，而不是条件语句。
- **任何有过期日期的东西。** 有时间限制的行为应当是一个开关或计划好的数据，使它不会在日期过去之后还残留下来。

## 相关模式

- [魔法数字](../魔法数字/)：一个没有名字的字面量的代码异味。魔法数字可能是一个只需要一个名字的真正常量；硬编码关乎的是那些根本就不应该在代码中的值。
- [以字面常量取代魔法值](../以字面常量取代魔法值/)：针对那些确实属于代码的字面量的重构手法。
- [外部化配置](../外部化配置/)：把特定于环境的值移出制品的模式。
- [十二要素应用](../十二要素应用/)：它的“配置”要素阐明了把配置存储在环境中的规则。
- [密钥管理](../密钥管理/)：凭据应当去往的地方，而不是源代码。
- [功能开关](../功能开关/)：把有时间限制的或针对每位顾客的行为移出硬编码的分支。
- [依赖注入](../依赖注入/)：把配置、时钟和客户端传进来，这也让代码变得可以测试。
- [内部平台效应](../内部平台效应/)：另一侧的失败，当配置成长为第二门编程语言时。

## 参考文献与延伸阅读

- Adam Wiggins，“The Twelve-Factor App: III. Config”。<https://12factor.net/config>
- MITRE，“CWE-798: Use of Hard-coded Credentials”，Common Weakness Enumeration。<https://cwe.mitre.org/data/definitions/798.html>
- Microsoft，“External Configuration Store pattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/patterns/external-configuration-store>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。其中包括 Replace Magic Literal 重构手法。<https://refactoring.com/>
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，20 周年纪念版，Addison-Wesley，2019 年。“Configuration”这一主题建议用外部配置来对你的应用程序进行参数化。
- Jez Humble 和 David Farley，*Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*，Addison-Wesley，2010 年。论把配置与构建制品分开管理。
- Wikipedia，“Hard coding”。<https://en.wikipedia.org/wiki/Hard_coding>
- Wikipedia，“Softcoding”。<https://en.wikipedia.org/wiki/Softcoding>
- Wikipedia，“Magic number (programming)”。<https://en.wikipedia.org/wiki/Magic_number_(programming)>
