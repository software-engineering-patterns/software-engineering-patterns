---
title: 密钥管理
slug: 密钥管理
category: security
kind: pattern
summary: 通过把凭据、密钥和令牌存储在一个专门的、受访问控制并经过审计的服务中，让它们远离代码和配置；这个服务在运行时把它们交给经过授权的工作负载，并轮换它们。
aliases:
  - 秘密存储
  - 秘密保险库
  - 凭据管理
  - Secret Store
  - Secrets Vault
  - Credential Management
tags:
  - credentials
  - configuration
  - key-management
  - operations
related:
  - 外部化配置
  - 信封加密
  - api-密钥
  - 双向-tls
  - 最小权限原则
  - 审计跟踪
  - 边车模式
  - 加盐密码哈希
---
# 密钥管理

## 概要

密钥管理把凭据（数据库密码、API 密钥、签名密钥、证书）视为一种具有自己生命周期的独特数据。一个中心化的秘密存储以加密的形式持有它们，根据每一个工作负载的平台身份对它进行身份验证，只授予每一个工作负载它所需要的秘密，记录每一次访问，并轮换或生成秘密，使任何秘密都不会存活很久。应用程序代码在运行时请求一个秘密，而不是在一个文件中找到它。

## 别名

秘密存储（secret store）、秘密保险库（secrets vault）、凭据管理（credential management）。产品常常被称为保险库或密钥保管库；这个模式独立于任何产品。

## 意图

确保每一个秘密都有一个单一的权威归宿，只到达需要它的工作负载，永远不会被写入源代码、镜像或日志之中，可以在不发布的情况下被轮换，并且每次被读取时都会留下一条审计记录。

## 问题

你的库存服务连接着 PostgreSQL、一个支付提供商和一个消息代理。数据库密码最初存在于 Git 中的 `config/production.json` 里。后来它被移到了一个在部署清单中设置的环境变量里，而部署清单也在 Git 中，只是经过了 base64 编码。支付提供商的密钥被粘贴到了 CI 系统、三位开发者的 `.env` 文件以及一个标题为“prod creds”的维基页面上。

一位承包商离开了。没有人知道这位承包商看到过哪些秘密。轮换数据库密码意味着要编辑四个地方，按照正确的顺序重新部署六个服务，并寄希望于没有人笔记本电脑上的脚本会出问题。所以没有人去轮换它，而这个密码现在已经五年了。当一个 CI 日志在一次失败的构建中意外地打印出了环境变量时，这个密钥就暴露给了每一个有权访问构建日志的人，而你无法分辨它是否被使用过。

根本的问题在于秘密被当作了配置。配置本来就是要被复制、版本化、审查并被自由读取的。而秘密在几乎每一个维度上都需要相反的东西。

## 背景与制约因素

- **秘密会蔓延。** 没有一个归宿，凭据就会在仓库、镜像、CI 变量、聊天和文档中积累。每一份副本都是一次等待发生的泄漏。
- **静态秘密会变老变糟。** 一个从不改变的凭据对每一个曾经看到过它的人和系统都保持有效。
- **轮换是有风险的。** 更改一个好几个服务共享的秘密需要协调，所以团队会回避它。
- **引导是不可避免的。** 一个工作负载需要某个初始凭据来获取秘密。诀窍在于让那个初始凭据成为平台所提供的东西，而不是又一个静态秘密。
- **可用性很重要。** 如果秘密存储在启动时宕机了，什么都无法启动。如果秘密被缓存，撤销就会更慢。
- **审计师会问谁访问了什么。** 法规和事件响应都需要每一次读取的记录。
- **开发者需要一条低摩擦的路径。** 如果安全的路径比把一个密码粘贴进一个文件更难，人们就会去粘贴。

## 解决方案

引入一个专门的秘密存储，并让它成为秘密的唯一权威来源。它的职责有：

- **加密存储。** 秘密在静态时被加密，通常使用[信封加密](../信封加密/)，其根密钥保存在一个硬件安全模块或一个云密钥管理服务中。
- **基于身份的访问。** 工作负载用一个平台已经保证的身份（一个 Kubernetes 服务账户令牌、一个云实例身份、一个 [双向 TLS](../双向-tls/) 证书）进行身份验证，而不是用一个静态密码。
- **细粒度的策略。** 遵循[最小权限原则](../最小权限原则/)，每一个身份只能读取特定的路径。
- **审计。** 每一次读取、写入和策略变更都会连同调用者的身份一起被记录到一个[审计跟踪](../审计跟踪/)中。
- **生命周期。** 秘密有版本、过期时间和轮换。在目标系统允许的地方，存储会生成**动态秘密**：按需创建的、唯一的、短期的凭据（例如一个只存在一个小时的数据库用户），并在租约过期时被撤销。

参与者有**秘密存储**、为工作负载提供担保的**身份提供者**、把身份映射到秘密路径的**策略**、**消费者**（应用程序，或者一个代表它进行获取的[边车模式](../边车模式/)代理），以及其凭据由存储签发或轮换的**目标系统**。

这与[外部化配置](../外部化配置/)不同。外部化配置把设置移出构建，使一个产物可以在许多环境中运行；那些设置对运维人员可见是完全可以的。密钥管理增加了机密性、最小权限访问、审计和轮换。许多团队同时使用两者：配置说明要读取“哪一个”秘密路径，而秘密存储提供值。

## 结构

```mermaid
sequenceDiagram
    participant App as inventory-service
    participant Platform as Platform identity
    participant Store as Secret store
    participant DB as PostgreSQL
    Platform-->>App: service account token (mounted)
    App->>Store: login with platform token
    Store->>Platform: verify token
    Store-->>App: store token (TTL 1 h)
    App->>Store: read database/creds/inventory-rw
    Store->>DB: CREATE ROLE v-inventory-x7k2 VALID UNTIL +1 h
    Store-->>App: username, password, lease 1 h
    App->>DB: connect with dynamic credentials
    Note over App,Store: before lease expiry: renew, or fetch new credentials and reconnect
    Store->>DB: DROP ROLE when lease ends
```

应用程序启动时只拥有它的平台为它挂载的身份令牌。它用那个令牌换取一个短期的存储令牌，然后请求数据库凭据。存储创建一个带有过期时间的唯一数据库角色，并连同一个租约一起返回它。在租约用完之前，应用程序续租它，或者轮换到新的凭据；当租约结束时，存储会移除这个角色。任何地方都不存在一个长期的数据库密码。

## 示例

这个 TypeScript 客户端与一个 HashiCorp Vault 风格的 HTTP API 交谈。它用一个 Kubernetes 服务账户令牌登录，获取动态的数据库凭据，并在租约过期之前刷新它们。一个连接池会在凭据变化时重建自己。

```typescript
import { readFile } from "node:fs/promises";

interface DatabaseCredentials { username: string; password: string }
interface Lease<T> { value: T; leaseId: string; expiresAt: number }

export class SecretStoreClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(
    private readonly address: string,
    private readonly role: string,
    private readonly jwtPath = "/var/run/secrets/kubernetes.io/serviceaccount/token",
  ) {}

  private async login(): Promise<string> {
    if (this.token && this.token.expiresAt - Date.now() > 60_000) return this.token.value;
    const jwt = (await readFile(this.jwtPath, "utf8")).trim();
    const body = await this.call<{ auth: { client_token: string; lease_duration: number } }>(
      "POST", "/v1/auth/kubernetes/login", { role: this.role, jwt }, null,
    );
    this.token = {
      value: body.auth.client_token,
      expiresAt: Date.now() + body.auth.lease_duration * 1000,
    };
    return this.token.value;
  }

  async databaseCredentials(dbRole: string): Promise<Lease<DatabaseCredentials>> {
    const token = await this.login();
    const body = await this.call<{
      lease_id: string;
      lease_duration: number;
      data: DatabaseCredentials;
    }>("GET", `/v1/database/creds/${encodeURIComponent(dbRole)}`, undefined, token);
    return {
      value: { username: body.data.username, password: body.data.password },
      leaseId: body.lease_id,
      expiresAt: Date.now() + body.lease_duration * 1000,
    };
  }

  private async call<T>(method: string, path: string, json: unknown, token: string | null): Promise<T> {
    const response = await fetch(`${this.address}${path}`, {
      method,
      headers: {
        "content-type": "application/json",
        ...(token ? { "x-vault-token": token } : {}),
      },
      body: json === undefined ? undefined : JSON.stringify(json),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`secret store ${method} ${path} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}
```

刷新器保持一个当前的租约，在租约生命周期的三分之二时获取新的凭据，并告诉连接池进行切换。在旧凭据仍然有效期间，失败会被重试，所以一次短暂的存储中断不会让服务宕机。

```typescript
interface Pool { end(): Promise<void> }
declare function createPool(credentials: DatabaseCredentials): Pool;

export class RotatingDatabase {
  private pool: Pool | null = null;
  private timer: NodeJS.Timeout | undefined;

  constructor(private readonly secrets: SecretStoreClient, private readonly dbRole: string) {}

  async start(): Promise<void> {
    await this.refresh();
  }

  current(): Pool {
    if (!this.pool) throw new Error("database not started");
    return this.pool;
  }

  private async refresh(): Promise<void> {
    try {
      const lease = await this.secrets.databaseCredentials(this.dbRole);
      const previous = this.pool;
      this.pool = createPool(lease.value);
      previous?.end().catch(() => {}); // drain old connections; the old role expires on its own
      this.schedule(((lease.expiresAt - Date.now()) * 2) / 3);
    } catch (error) {
      console.error(JSON.stringify({ event: "secrets.refresh_failed", message: String(error) }));
      if (!this.pool) throw error; // cannot start without credentials
      this.schedule(15_000);       // keep using current credentials and retry soon
    }
  }

  private schedule(delayMs: number): void {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.refresh(), Math.max(1_000, delayMs));
    this.timer.unref();
  }
}

// Usage at startup: the only input is non-secret configuration.
const secrets = new SecretStoreClient(process.env.SECRET_STORE_ADDR!, "inventory-service");
const database = new RotatingDatabase(secrets, "inventory-rw");
await database.start();
```

注意缺少了什么：环境变量中没有密码，文件中没有密码，没有任何需要手动轮换的东西。配置中只有存储的地址和角色名称，它们可以安全地被提交。

## 何时使用

- 任何持有数据库、第三方 API、签名密钥或证书的凭据的生产系统。
- 当好几个服务、团队或环境共享基础设施，而你需要分离谁可以读取哪些秘密时。
- 当合规（PCI DSS、SOC 2、ISO 27001、HIPAA）要求对凭据进行访问控制、审计和轮换时。
- 当你想要短期的或动态的凭据，使一个泄漏的值会自行过期时。
- 当事件响应必须能够回答“哪些工作负载读取了这个秘密，以及何时读取的？”时。

## 何时不使用

- 对于非敏感的配置，例如功能开关、超时和服务 URL。把它们保留在[外部化配置](../外部化配置/)中，在那里它们易于读取和审查。
- 用于存储你只需要验证的用户密码。它们应当用[加盐密码哈希](../加盐密码哈希/)进行哈希，永远不要以可取回的方式存储。
- 用于批量数据加密。存储密钥，而不是数 TB 的数据；用[信封加密](../信封加密/)加密数据，并只把密钥加密密钥保存在托管服务中。
- 对于一个没有真实数据的单人开发者原型，在那里一个未被跟踪的本地文件是相称的。在第一个真实凭据到来之前规划好迁移。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个秘密都有一个权威的、加密的归宿 | 存储成为关键基础设施；它的中断可能会阻挡部署和启动 |
| 按工作负载的、基于身份的、最小权限的访问 | 引导身份和策略需要真正的平台工作 |
| 读取和变更的完整审计跟踪 | 应用程序需要代码或一个边车来获取和刷新秘密 |
| 轮换和动态秘密缩短了一次泄漏的可用寿命 | 动态凭据给目标系统增加了变动（许多短期的数据库角色） |
| 把秘密从仓库、镜像和 CI 日志中移除 | 为了弹性而进行的缓存会延迟撤销；不缓存则会让你与存储的正常运行时间紧密耦合 |

核心矛盾在于控制与可用性之间。你越是紧密地集中秘密，并让它们的寿命越短，你的系统就越依赖于秘密存储在它们需要它的那一刻是可访问的。解决办法是以高可用的方式运行存储，在内存中缓存秘密的时间不超过它们的租约，在过期之前很久就进行续租，并确保一个正在运行的服务能够在一次短暂的存储中断期间继续工作，就像上面的刷新器所做的那样。

## 实现要点

- **从发现开始。** 扫描仓库及其历史中的现有秘密（诸如 gitleaks 或平台秘密扫描之类的工具）。轮换找到的任何秘密，因为从最新的提交中删除它并不能把它从历史中移除。
- **在可以的地方避免把环境变量用于秘密。** 它们会泄漏到崩溃转储、子进程和调试端点中。优先选择在内存中获取，或者放在一个权限严格的、基于内存的卷上的文件中。
- **优先选择动态的而不是静态的，短的而不是长的。** 在目标系统支持的地方，生成带有租约的按工作负载的凭据。在它不支持的地方，用两个有效版本重叠的方式自动化轮换。
- **了解 Kubernetes Secret 是什么。** 它们是经过 base64 编码的对象，默认并不加密。为 etcd 启用静态加密，限制 RBAC，或者用诸如 External Secrets Operator 之类的工具从一个外部存储进行同步。
- **锁定紧急破窗路径。** 根令牌和解封密钥应当被拆分给好几个人，并且只在经过审计的紧急情况下使用。
- **让秘密远离日志。** 把秘密值包裹在一个类型中，它的 `toString` 和 `toJSON` 返回一个占位符，使意外的日志记录不会打印出任何有用的东西。
- **为存储宕机做好规划。** 明确地决定一个服务可以靠缓存的凭据运行多久，并测试那条路径。

## 已知应用

- HashiCorp Vault（及其分支 OpenBao）提供 KV 秘密、动态的数据库和云凭据、PKI 签发以及一个传输加密服务。
- AWS Secrets Manager 通过 Lambda 函数存储带有自动轮换的秘密，而 AWS Systems Manager Parameter Store 则用于更简单的情况。
- Azure Key Vault 和 Google Cloud Secret Manager 提供与它们平台的身份系统绑定的托管秘密存储。
- Kubernetes Secret，配合静态加密和 Secrets Store CSI Driver，可以把来自外部存储的秘密挂载到 pod 中。
- CyberArk Conjur 和 Doppler 提供专注于应用程序和开发者工作流程的密钥管理。

## 相关模式

- [外部化配置](../外部化配置/)：把非秘密的设置移出构建；密钥管理增加了机密性、审计和轮换。
- [信封加密](../信封加密/)：秘密存储如何加密它们的内容，以及应用程序如何用存储所保护的密钥加密数据。
- [API 密钥](../api-密钥/)：客户端必须存储和轮换的最常见的秘密之一。
- [双向 TLS](../双向-tls/)：一种可以向存储进行身份验证的工作负载身份，以及存储可以签发的证书。
- [最小权限原则](../最小权限原则/)：驱动了对秘密路径的按工作负载的策略。
- [审计跟踪](../审计跟踪/)：为合规和事件响应记录每一次秘密访问。
- [边车模式](../边车模式/)：位于应用程序旁边、获取并续租秘密的代理，使代码只需读取一个文件。
- [加盐密码哈希](../加盐密码哈希/)：用于用户密码，它们应当被验证，而不是被存储为可取回的秘密。

## 参考文献与延伸阅读

- OWASP Cheat Sheet Series，“Secrets Management Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html>
- OWASP Cheat Sheet Series，“Key Management Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Key_Management_Cheat_Sheet.html>
- Elaine Barker，*Recommendation for Key Management: Part 1, General*，NIST SP 800-57 Part 1 第 5 修订版，2020 年。<https://doi.org/10.6028/NIST.SP.800-57pt1r5>
- MITRE，“CWE-798: Use of Hard-coded Credentials”。<https://cwe.mitre.org/data/definitions/798.html>
- Adam Wiggins，“The Twelve-Factor App: III. Config”。<https://12factor.net/config>
- HashiCorp，“Database secrets engine”，Vault 文档。<https://developer.hashicorp.com/vault/docs/secrets/databases>
- Amazon Web Services，“What is AWS Secrets Manager?”。<https://docs.aws.amazon.com/secretsmanager/latest/userguide/intro.html>
- Microsoft，“About Azure Key Vault”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/key-vault/general/overview>
- Kubernetes 文档，“Secrets”。<https://kubernetes.io/docs/concepts/configuration/secret/>
- External Secrets Operator 文档。<https://external-secrets.io/latest/>
