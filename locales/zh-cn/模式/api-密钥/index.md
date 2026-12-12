---
title: API 密钥
slug: api-密钥
category: security
kind: pattern
summary: 给每一个发起调用的程序一个长的随机秘密，在每一个请求上标识它，只存储它的哈希，并把范围、过期和撤销附加到那个身份上。
aliases:
  - 应用密钥
  - 订阅密钥
  - 开发者密钥
  - Application Key
  - Subscription Key
  - Developer Key
tags:
  - authentication
  - api-security
  - credentials
related:
  - 访问令牌
  - 委托授权
  - 双向-tls
  - 密钥管理
  - 限流
  - api-网关
  - 加盐密码哈希
  - 最小权限原则
---
# API 密钥

## 概要

API 密钥是一个长的、随机的、不透明的字符串，一个程序会随每一个请求发送它，使服务器可以分辨出是哪一个客户端在调用。服务器只存储密钥的一个哈希，查找拥有它的客户端，并应用那个客户端的范围、配额和过期时间。做得好的话，它是对于服务器到服务器的调用仍然安全的最简单的凭据；做得粗心的话，它就是一个永不过期、被粘贴进每一个仓库的密码。

## 别名

应用密钥（application key）、订阅密钥（subscription key，Azure API Management）、开发者密钥（developer key）、秘密密钥（secret key）。供应商常常把它们分为只用于标识的“可公开”密钥，以及用于身份验证的“秘密”密钥。

## 意图

用一个易于从任何 HTTP 客户端使用、验证代价低廉、并且你可以为每一个客户端独立地限定范围、计量、轮换和撤销的凭据，来标识一个发起调用的应用程序（而不是一个人）并对它进行身份验证。

## 问题

假设你运营着一个订单管理平台，而你的商户想要用一个每晚运行的脚本把订单拉取到他们的仓库系统中。这个脚本在一台服务器上无人值守地运行，所以没有人在场输入密码或批准一个登录提示。商户的开发者想要一个他们可以放进一个环境变量、并用 `curl` 在一个头部中发送的东西。

第一个版本通常是这样的：一个配置文件中的共享令牌，用 `===` 进行比较，它授予对一切的访问。很快你就有了四十个商户，其中一个把令牌提交到了一个公开仓库，你无法分辨是哪一个商户在上周二发出了那 200 万个拖慢了数据库的请求，而撤销泄漏的令牌会破坏其他所有的集成。你也无法让一个商户给他们的分析供应商只读的访问权限，而不交出完整的写入权限。

你需要的是每个客户端、每种用途一个单独的凭据，服务器可以快速地识别它，在日志中追溯它的归属，把它限制在某些操作上，限制它的用量，并单独地吊销它，而不触及任何其他人。

## 背景与制约因素

- **调用者是程序。** 没有浏览器，没有在场的用户，也没有机会进行交互式登录或第二因素验证。
- **简单性推动采用。** 一个带有字符串的头部可以在每一种语言、shell 和无代码工具中使用。任何更重的东西都会提高与你集成的代价。
- **密钥会泄漏。** 它们最终会出现在源代码控制、CI 日志、截图、支持工单和移动应用包之中。你必须假定有些密钥会被暴露，并为快速的、有针对性的撤销做好规划。
- **验证位于热路径上。** 每一个请求都会检查密钥，所以检查必须代价低廉，并且绝不能成为一个计时预言机。
- **数据库内容也会泄漏。** 如果你的密钥表被窃取，它绝不能把可用的凭据交给攻击者。
- **归属很重要。** 配额、计费、滥用处理和审计都需要知道是哪一个客户端发出了一次调用。
- **密钥是一个不记名凭据。** 谁持有它，谁就可以使用它。密钥中没有任何东西能证明发送者是它的合法所有者。

## 解决方案

为每一个客户端签发一个或多个从一个[密码学安全随机数生成器](https://en.wikipedia.org/wiki/Cryptographically_secure_pseudorandom_number_generator)生成的密钥，具有至少 128 位（最好是 256 位）的熵。在创建时只向客户端展示一次完整的密钥，并且只存储它的秘密部分的一个哈希。给每一个密钥一个嵌入在密钥本身之中的公开标识符，使你可以通过一次有索引的查找找到正确的记录，然后以常量时间比较哈希。

把你关心的一切都附加到密钥记录上：拥有它的租户、一个人类可读的名称（“仓库同步，生产环境”）、一个范围列表、一个过期日期、一个撤销时间戳以及一个最后使用时间戳。客户端通过 TLS 在一个头部中发送密钥，永远不要放在一个 URL 中，因为 URL 最终会出现在代理日志、浏览器历史记录和引用来源头部之中。

参与者有：

- **客户端应用程序**：把密钥保存在它自己的秘密存储中，并在每一个请求上发送它。
- **密钥签发者**：一个创建、列出、轮换和撤销密钥的自助控制台或管理 API。
- **密钥存储**：密钥记录的表，持有哈希，永远不持有明文。
- **验证器**：解析密钥、查找记录、检查哈希、过期和撤销，并把客户端身份附加到请求上的中间件（或一个[API 网关](../api-网关/)）。
- **策略检查**：用于授权的范围检查，以及一个以客户端为键的[限流](../限流/)层。

因为 API 密钥是高熵的随机值，而不是人类选择的密码，一个单一的快速哈希，例如 SHA-256，就足以在静态时保护它们。[加盐密码哈希](../加盐密码哈希/)中描述的慢速加盐函数之所以存在，是为了抵御对低熵秘密的猜测；一个 256 位的随机秘密是无法被猜出的，所以额外的代价只会拖慢每一个请求。

## 结构

```mermaid
sequenceDiagram
    participant Admin as Merchant developer
    participant Issuer as Key issuer
    participant Store as Key store
    participant Client as Client application
    participant API as API verifier
    Admin->>Issuer: create key (name, scopes, expiry)
    Issuer->>Store: insert id, SHA-256(secret), scopes
    Issuer-->>Admin: full key, shown once
    Admin->>Client: put key in secret store
    Client->>API: GET /orders, Authorization: Bearer prefix_id_secret
    API->>Store: find record by id
    API->>API: constant-time compare hashes, check expiry, revocation, scope
    API-->>Client: 200 orders, or 401 / 403
```

开发者通过签发者创建一个密钥，签发者只持久化哈希，并只返回一次明文。客户端把密钥保存在它自己的秘密存储中，并在每一次调用时出示它。验证器使用嵌入的标识符获取一条记录，把所出示秘密的哈希与存储的哈希进行比较，然后在请求到达业务逻辑之前检查生命周期和范围。

## 示例

下面的服务以 `shop_live_<id>_<secret>` 的形式签发密钥。前缀让泄漏的密钥易于被秘密扫描器识别，标识符允许一次有索引的查找，而秘密是 32 个随机字节。

```typescript
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";

export type Scope = "orders:read" | "orders:write" | "inventory:read";

export interface ApiKeyRecord {
  id: string;
  tenantId: string;
  name: string;
  secretHash: Buffer;
  scopes: readonly Scope[];
  createdAt: Date;
  expiresAt: Date | null;
  revokedAt: Date | null;
  lastUsedAt: Date | null;
}

export interface ApiKeyRepository {
  insert(record: ApiKeyRecord): Promise<void>;
  findById(id: string): Promise<ApiKeyRecord | undefined>;
  touch(id: string, at: Date): Promise<void>;
  revoke(id: string, at: Date): Promise<void>;
}

const KEY_PATTERN = /^shop_live_(?<id>[0-9a-f]{16})_(?<secret>[A-Za-z0-9_-]{43})$/;
const DAY_MS = 86_400_000;

const sha256 = (value: string): Buffer => createHash("sha256").update(value, "utf8").digest();

export class ApiKeyService {
  constructor(
    private readonly repo: ApiKeyRepository,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async issue(tenantId: string, name: string, scopes: readonly Scope[], ttlDays = 365) {
    const id = randomBytes(8).toString("hex");
    const secret = randomBytes(32).toString("base64url"); // 43 characters
    const createdAt = this.now();
    await this.repo.insert({
      id,
      tenantId,
      name,
      secretHash: sha256(secret),
      scopes,
      createdAt,
      expiresAt: new Date(createdAt.getTime() + ttlDays * DAY_MS),
      revokedAt: null,
      lastUsedAt: null,
    });
    // The only time the plaintext exists on the server side.
    return { id, key: `shop_live_${id}_${secret}` };
  }

  async authenticate(presented: string): Promise<ApiKeyRecord | null> {
    const groups = KEY_PATTERN.exec(presented)?.groups;
    if (!groups?.id || !groups.secret) return null;

    const record = await this.repo.findById(groups.id);
    if (!record) return null;
    if (!timingSafeEqual(record.secretHash, sha256(groups.secret))) return null;

    const now = this.now();
    if (record.revokedAt) return null;
    if (record.expiresAt && record.expiresAt <= now) return null;

    this.repo.touch(record.id, now).catch(() => {}); // best effort, off the hot path
    return record;
  }

  async rotate(old: ApiKeyRecord): Promise<{ id: string; key: string }> {
    // Issue a replacement with the same scopes; the old key stays valid until revoked.
    return this.issue(old.tenantId, `${old.name} (rotated)`, old.scopes);
  }

  revoke(id: string): Promise<void> {
    return this.repo.revoke(id, this.now());
  }
}
```

下面是一个普通的 Node.js HTTP 处理器中的验证器。它接受 `Authorization` 头部中的密钥，区分“你是谁？”（401）和“你不能这样做”（403），并把租户身份交给限流器和业务逻辑。

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

declare const apiKeys: ApiKeyService;
declare const rateLimiter: { tryAcquire(clientId: string): boolean };
declare function listOrders(tenantId: string): Promise<unknown[]>;

function presentedKey(req: IncomingMessage): string | null {
  const header = req.headers.authorization;
  return header?.startsWith("Bearer ") ? header.slice("Bearer ".length).trim() : null;
}

async function requireKey(req: IncomingMessage, res: ServerResponse, scope: Scope) {
  const key = presentedKey(req);
  const record = key ? await apiKeys.authenticate(key) : null;
  if (!record) {
    res.writeHead(401, { "www-authenticate": 'Bearer realm="orders-api"' }).end();
    return null;
  }
  if (!record.scopes.includes(scope)) {
    res.writeHead(403, { "content-type": "application/json" })
      .end(JSON.stringify({ error: "insufficient_scope", required: scope }));
    return null;
  }
  if (!rateLimiter.tryAcquire(record.id)) {
    res.writeHead(429, { "retry-after": "1" }).end();
    return null;
  }
  return record;
}

createServer(async (req, res) => {
  if (req.method === "GET" && req.url === "/v1/orders") {
    const client = await requireKey(req, res, "orders:read");
    if (!client) return;
    const orders = await listOrders(client.tenantId);
    res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(orders));
    return;
  }
  res.writeHead(404).end();
}).listen(8080);
```

几个细节承载了安全性。哈希比较使用 `timingSafeEqual`，所以响应时间不会透露有多少字节匹配了（一种[计时攻击](https://en.wikipedia.org/wiki/Timing_attack)）。两个缓冲区都是 SHA-256 摘要，所以它们的长度总是相等的，这正是 `timingSafeEqual` 所要求的。限流器以密钥的标识符为键，这让配额是按客户端而不是按 IP 地址计算的。而轮换分为两步：签发新密钥，让客户端部署它，然后在旧密钥的最后使用时间戳不再变化之后撤销它。

## 何时使用

- 服务器到服务器的集成，在那里一个合作伙伴或客户针对你的 API 运行无人值守的代码。
- 公共 API，在那里你需要为配额、计费、分析和滥用处理追溯用量的归属。
- 需要一个简单的、可撤销的、带有窄范围的凭据的内部工具和脚本。
- 作为匿名的、低风险端点的客户端标识符（一个用于地图小部件的可公开密钥），在那里它计量用量，并受到引用来源或应用的限制，而并不声称具有保密性。
- 当你的使用者在成熟度上差异很大，而一个基于头部的凭据是他们都能采用的唯一选项时。

## 何时不使用

- 代表一个最终用户行事。使用[委托授权](../委托授权/)（例如 OAuth 2.0），使用户给予同意，而由此产生的[访问令牌](../访问令牌/)携带用户的身份并很快过期。
- 在浏览器 JavaScript 或移动应用中用于任何敏感的东西。任何被分发到设备上的东西都可以被提取出来，所以那里的一个“秘密”密钥就是公开的。
- 对于你自己的平台内部的高保证级别的服务到服务流量，在那里[双向 TLS](../双向-tls/)或短期的工作负载令牌能给你持有证明和自动轮换。
- 当法规或你的威胁模型要求证明发送者持有一个私钥时。一个不记名密钥只能证明发送者拥有这个字符串的一份副本。
- 作为一个高价值写入 API 上的唯一控制。把密钥与范围、IP 允许列表、请求签名结合起来，或者转向更强的凭据。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端可以轻而易举地从任何语言或工具中使用 | 不记名凭据：一个泄漏的密钥在被撤销之前对任何人都有效 |
| 验证代价低廉：一次有索引的查找和一次哈希 | 默认是长期的，所以暴露窗口很长 |
| 按客户端追溯归属，用于配额、计费和审计 | 标识的是一个应用程序，而不是一个用户，所以没有按用户的同意 |
| 每一个密钥都可以独立地撤销和限定范围 | 轮换依赖于客户端重新部署，而许多客户端从来不会这样做 |
| 静态哈希意味着一张被盗的表不会产出可用的密钥 | 很容易被误用（URL 中的密钥、前端代码中的密钥、日志中的密钥） |

核心矛盾在于便利与暴露之间。让 API 密钥流行的那个属性（一个在任何地方都能工作的静态字符串），正是让它们危险的那个属性，因为一个静态字符串可以被复制到任何地方。你通过让泄漏变得可以承受来管理这个矛盾：窄范围、过期日期、便于扫描的可识别前缀、让你可以看到废弃密钥的最后使用跟踪，以及一键撤销。当利害关系超出了可承受的泄漏所能覆盖的范围时，就升级到短期令牌或[双向 TLS](../双向-tls/)。

## 实现要点

- **为你的密钥添加前缀。** 一个独特的前缀，例如 `shop_live_`，让你、你的客户以及源代码托管平台的秘密扫描器都能发现泄漏的密钥。为测试环境和正式环境使用不同的前缀，可以防止测试密钥在生产环境中生效。
- **永远不要记录完整的密钥。** 只记录标识符。在你的日志管道中为密钥模式添加脱敏处理，作为最后的保障。
- **把标识与保密分离开来。** 如果一个密钥必须被嵌入到一个客户端应用中，就把它视为公开的，按引用来源、包 ID 或 API 对它进行限制，并强制执行配额。把秘密密钥保留在服务器上。
- **正确地返回 401 和 403。** 缺失的或无效的密钥得到 401；缺少某个范围的有效密钥得到 403。不要透露一个给定的标识符是否存在。
- **把轮换规划为重叠。** 每个客户端至少允许两个活跃的密钥，使他们可以在不停机的情况下进行切换。
- **考虑请求签名。** 为了获得更高的保证，让秘密完全不在线路上传输，并让客户端用一个基于方法、路径、时间戳和消息体哈希计算的 [HMAC](https://en.wikipedia.org/wiki/HMAC) 对每一个请求进行签名。AWS Signature Version 4 是一个著名的例子。
- **短暂地缓存验证结果。** 一个对最近查找结果的短期内存缓存可以让数据库远离热路径，但要让 TTL 保持很短，使撤销能够很快生效。
- **在客户端一侧像存储任何其他秘密一样存储密钥。** 向你的使用者推荐[密钥管理](../密钥管理/)，而不是提交到 Git 中的 `.env` 文件。

## 已知应用

- Stripe 签发带有 `sk_live_` 和 `pk_live_` 风格前缀的秘密密钥和可公开密钥，以及权限受限的受限密钥。
- Google Cloud 支持带有应用程序和 API 限制的 API 密钥，并建议对任何需要用户身份的东西使用其他凭据。
- Azure API Management 使用在一个头部中发送的订阅密钥来标识使用者，并应用产品和配额。
- Amazon API Gateway 使用带有用量计划的 API 密钥进行节流和配额管理，而它的文档建议不要仅仅依赖它们来进行授权。
- GitHub 采用了带前缀的令牌格式（例如 `ghp_`），使泄漏的令牌可以被秘密扫描检测到。

## 相关模式

- [访问令牌](../访问令牌/)：由一个授权服务器签发的短期的、常常与用户绑定的凭据；当涉及一个用户时优先使用它。
- [委托授权](../委托授权/)：代表一个用户行事的 OAuth 式流程，这是 API 密钥无法表达的。
- [双向 TLS](../双向-tls/)：用一个证书和私钥对调用者进行身份验证，提供了一个不记名密钥所缺少的持有证明。
- [加盐密码哈希](../加盐密码哈希/)：人类选择的秘密的正确存储方式；随机的 API 密钥只需要一个快速哈希。
- [密钥管理](../密钥管理/)：客户端应当保存它们的密钥的地方，以及如何轮换它们。
- [限流](../限流/)：以 API 密钥身份为键，强制执行按客户端的配额。
- [API 网关](../api-网关/)：为许多后端服务一次性验证密钥的常见位置。
- [最小权限原则](../最小权限原则/)：每一个密钥都应当携带能够工作的最窄范围的原因。

## 参考文献与延伸阅读

- OWASP，“OWASP Top 10 API Security Risks, 2023”。<https://owasp.org/API-Security/editions/2023/en/0x11-t10/>
- OWASP，“API2:2023 Broken Authentication”。<https://owasp.org/API-Security/editions/2023/en/0xa2-broken-authentication/>
- OWASP Cheat Sheet Series，“REST Security Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/REST_Security_Cheat_Sheet.html>
- Google Cloud，“Best practices for managing API keys”。<https://cloud.google.com/docs/authentication/api-keys-best-practices>
- Microsoft，“Subscriptions in Azure API Management”，Microsoft Learn。<https://learn.microsoft.com/en-us/azure/api-management/api-management-subscriptions>
- Amazon Web Services，“Usage plans and API keys for REST APIs in API Gateway”。<https://docs.aws.amazon.com/apigateway/latest/developerguide/api-gateway-api-usage-plans.html>
- Stripe，“API keys”文档。<https://docs.stripe.com/keys>
- GitHub Engineering，“Behind GitHub's new authentication token formats”，2021 年。<https://github.blog/engineering/platform-security/behind-githubs-new-authentication-token-formats/>
- M. Jones 和 D. Hardt，“The OAuth 2.0 Authorization Framework: Bearer Token Usage”，RFC 6750，IETF，2012 年。<https://www.rfc-editor.org/rfc/rfc6750>
- Wikipedia，“API key”。<https://en.wikipedia.org/wiki/API_key>
