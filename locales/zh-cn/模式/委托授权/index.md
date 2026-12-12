---
title: 委托授权
slug: 委托授权
category: security
kind: pattern
summary: 让一个用户授予一个第三方应用程序对其在另一个服务上的资源的有限的、可撤销的访问权限，而无需交出他们的密码。
aliases:
  - OAuth 式委托
  - 授权委托
  - OAuth-style delegation
  - Authorization delegation
tags:
  - authorization
  - oauth
  - api-security
  - identity
related:
  - 访问令牌
  - 联合身份
  - 单点登录
  - 代客密钥
  - 最小权限原则
  - api-密钥
  - 策略执行点
  - 基于能力的安全
---
# 委托授权

## 概要

委托授权让一个资源所有者（通常是一个人）允许一个客户端应用程序在一个资源服务器上代表他们行事，范围有限、时间有限，而客户端永远不会看到所有者的凭据。一个专门的授权服务器向所有者征求同意，然后向客户端签发一个编码了所授予内容的令牌。OAuth 2.0 是这个模式的主导标准。

## 别名

OAuth 式委托（OAuth-style delegation）、授权委托（authorization delegation）。人们在指这个模式时常常说“OAuth”，而在指建立在它之上的身份验证层（OpenID Connect）时则说“使用 X 登录”，后者是一个不同的关注点。

## 意图

让一方可以把它在一个第三方服务上的自身权利中一个狭窄的、明确的、可撤销的子集授予另一方，同时让授予方的凭据保持私密，并让资源服务器掌控每一项授权所允许的内容。

## 问题

你运营着一个记账应用。你的用户希望它每天晚上自动从他们的银行导入交易。在委托标准出现之前，显而易见的方式是密码反模式：向用户索要他们的网上银行用户名和密码，存储起来，并以用户的身份登录去抓取数据。

看看这授予了什么。你的应用现在可以做用户能做的一切：转移资金、更改邮寄地址、关闭账户。银行无法把你的应用的请求与用户的请求区分开来，所以它无法限制它们、单独审计它们，或者在不强制用户更改密码的情况下关闭你的应用（而更改密码也会破坏用户把密码交给的其他每一个应用）。如果你的数据库泄漏，攻击者就会得到银行密码。如果银行开启了[多因素认证](../多因素认证/)，你的每晚导入就会中断。而用户已经被训练得会把他们的银行密码输入到第三方网站中，这正是钓鱼者想要的。

用户实际上想说的是：“这个应用可以读取我的交易，别的什么也不行，直到我改变主意为止。”用一个密码是无法这样表达的。

## 背景与制约因素

- **最小权限。** 客户端需要所有者权利中的一小片，所以它应当只持有那一小片（参见[最小权限原则](../最小权限原则/)）。
- **凭据保密。** 所有者的密码应当只在签发它的服务处输入。每一个额外看到它的参与方都是又一个它可能泄漏的地方。
- **撤销。** 所有者必须能够切断一个客户端，而不影响其他客户端，也不必更改密码。
- **归属。** 资源服务器想要知道哪一个客户端代表谁发出了一个请求，以便进行限流、审计并阻止行为不端的客户端。
- **可用性。** 同意界面必须是可以理解的，否则用户会对任何东西点击“允许”。
- **许多客户端类型。** 服务器端 Web 应用、单页应用、移动应用、命令行工具以及没有键盘的设备，都需要一个它们可以安全完成的流程。
- **令牌盗窃。** 任何取代密码的东西都会成为新的值得窃取的东西。

## 解决方案

把授予的行为与使用的行为分离开来。引入一个**授权服务器**，它对资源所有者进行身份验证，向他们展示客户端在请求什么，记录他们的同意，并签发令牌。客户端从不接触所有者的密码。它把所有者重定向到授权服务器，取回一个短期的**授权码**，并用这个授权码（加上它就是发起这个流程的同一个客户端的证明）换取一个**[访问令牌](../访问令牌/)**。令牌受到**范围**（诸如 `transactions:read` 之类的命名权限片段）、**受众**（它对哪一个资源服务器有效）和**过期时间**的限制。一个生命周期更长的**刷新令牌**可以让客户端在不再打扰所有者的情况下获得新的访问令牌，直到所有者撤销这项授权。

参与者，使用 [OAuth 2.0](https://en.wikipedia.org/wiki/OAuth)（RFC 6749）的词汇：

- **资源所有者**：拥有数据并可以授予对其访问的用户。
- **客户端**：请求访问的第三方应用程序。
- **授权服务器**：对所有者进行身份验证，获得同意，并签发令牌。
- **资源服务器**：持有受保护数据的 API；它验证令牌并强制执行范围。
- **授权**：被记录下来的决定“所有者 O 允许客户端 C 使用范围 S”，令牌由它派生而来，而撤销会删除它。

关键的属性是，权限从所有者流出，经过一项明确的授权，进入一个所携带的权限少于所有者所拥有的权限的令牌。资源服务器永远不必相信客户端的一面之词；它信任的是由授权服务器铸造的令牌。

## 结构

```mermaid
sequenceDiagram
    participant U as Resource owner (browser)
    participant C as Client app
    participant AS as Authorization server
    participant RS as Resource server
    C->>U: Redirect to /authorize (client_id, scope, state, code_challenge)
    U->>AS: Log in and approve requested scopes
    AS->>U: Redirect back with authorization code and state
    U->>C: Deliver code to redirect URI
    C->>AS: POST /token (code, code_verifier, client auth)
    AS->>C: Access token (scoped, short-lived) and refresh token
    C->>RS: GET /transactions (Authorization: Bearer token)
    RS->>RS: Validate signature, audience, expiry, scope
    RS->>C: Transactions
```

浏览器把所有者带到授权服务器并带回来，所以所有者只在那里输入他们的密码。`state` 参数把回调与发起它的会话绑定在一起，这阻止了跨站请求伪造。代码交换证明密钥（PKCE，RFC 7636）让一个被盗的授权码在没有匹配的 `code_verifier` 的情况下毫无用处。令牌交换发生在一个后端通道上，而资源服务器仅根据令牌来决定每一个请求。

## 示例

下面是记账应用的客户端：用 PKCE 发起授权码流程，处理回调，并在调用银行的 API 之前刷新令牌。它只使用了现代 Node.js 和浏览器中可用的 Web Crypto 和 `fetch` API。

```typescript
interface OAuthConfig {
  authorizeUrl: string;
  tokenUrl: string;
  clientId: string;
  clientSecret: string; // confidential server-side client
  redirectUri: string;
}

interface TokenSet {
  accessToken: string;
  refreshToken?: string;
  expiresAt: number; // epoch ms
  scope: string[];
}

interface PendingAuthorization {
  state: string;
  codeVerifier: string;
  userId: string;
}

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (size = 32): string => base64Url(crypto.getRandomValues(new Uint8Array(size)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64Url(new Uint8Array(digest));
}

export class BankConnection {
  private pending = new Map<string, PendingAuthorization>();
  private tokens = new Map<string, TokenSet>(); // per user; persist encrypted in production

  constructor(private readonly config: OAuthConfig) {}

  async beginAuthorization(userId: string, scopes: string[]): Promise<string> {
    const state = randomToken();
    const codeVerifier = randomToken(48);
    this.pending.set(state, { state, codeVerifier, userId });

    const url = new URL(this.config.authorizeUrl);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: scopes.join(" "),
      state,
      code_challenge: await pkceChallenge(codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return url.toString(); // redirect the user's browser here
  }

  async completeAuthorization(callbackUrl: string): Promise<string> {
    const params = new URL(callbackUrl).searchParams;
    const state = params.get("state") ?? "";
    const pending = this.pending.get(state);
    this.pending.delete(state);
    if (!pending) throw new Error("Unknown or replayed state parameter");

    const error = params.get("error");
    if (error) throw new Error(`Authorization denied: ${error}`);

    const code = params.get("code");
    if (!code) throw new Error("Missing authorization code");

    const tokenSet = await this.requestToken({
      grant_type: "authorization_code",
      code,
      redirect_uri: this.config.redirectUri,
      code_verifier: pending.codeVerifier,
    });
    this.tokens.set(pending.userId, tokenSet);
    return pending.userId;
  }

  async callApi<T>(userId: string, url: string): Promise<T> {
    const tokenSet = await this.freshToken(userId);
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${tokenSet.accessToken}` },
    });
    if (response.status === 401) {
      this.tokens.delete(userId); // grant revoked or token rejected; user must reconnect
      throw new Error("Bank connection is no longer authorized");
    }
    if (!response.ok) throw new Error(`Bank API error ${response.status}`);
    return (await response.json()) as T;
  }

  private async freshToken(userId: string): Promise<TokenSet> {
    const current = this.tokens.get(userId);
    if (!current) throw new Error("User has not connected a bank account");
    if (current.expiresAt - Date.now() > 60_000) return current;
    if (!current.refreshToken) throw new Error("Access expired; user must reconnect");

    const refreshed = await this.requestToken({
      grant_type: "refresh_token",
      refresh_token: current.refreshToken,
    });
    // Servers that rotate refresh tokens return a new one; keep the old one otherwise.
    const next = { ...refreshed, refreshToken: refreshed.refreshToken ?? current.refreshToken };
    this.tokens.set(userId, next);
    return next;
  }

  private async requestToken(body: Record<string, string>): Promise<TokenSet> {
    const response = await fetch(this.config.tokenUrl, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${this.config.clientId}:${this.config.clientSecret}`)}`,
      },
      body: new URLSearchParams(body),
    });
    if (!response.ok) throw new Error(`Token endpoint returned ${response.status}`);
    const json = (await response.json()) as {
      access_token: string;
      refresh_token?: string;
      expires_in: number;
      scope?: string;
    };
    return {
      accessToken: json.access_token,
      refreshToken: json.refresh_token,
      expiresAt: Date.now() + json.expires_in * 1000,
      scope: (json.scope ?? "").split(" ").filter(Boolean),
    };
  }
}
```

以及在记账应用的路由和每晚作业中的用法：

```typescript
const bank = new BankConnection({
  authorizeUrl: "https://auth.examplebank.com/oauth2/authorize",
  tokenUrl: "https://auth.examplebank.com/oauth2/token",
  clientId: "ledgerly-prod",
  clientSecret: "loaded-from-secrets-manager",
  redirectUri: "https://app.ledgerly.example/connect/bank/callback",
});

// "Connect your bank" button: ask only for what the import needs.
const redirectTo = await bank.beginAuthorization("user-842", ["accounts:read", "transactions:read"]);

// Callback route, after the user approves at the bank.
await bank.completeAuthorization("https://app.ledgerly.example/connect/bank/callback?code=abc&state=xyz");

// Nightly import job.
interface Transaction { id: string; postedAt: string; amountCents: number; description: string }
const transactions = await bank.callApi<Transaction[]>(
  "user-842",
  "https://api.examplebank.com/v1/accounts/primary/transactions?since=2026-12-10",
);
```

在银行那一侧，资源服务器会检查每一个请求：令牌的签名或内省结果，它的受众是这个 API，它没有过期，并且它为这个端点携带了 `transactions:read`。一个带着这个令牌发往 `POST /transfers` 的请求会以 `403` 失败，因为这项授权从来没有包含那个范围，而这正是全部的要点。

## 何时使用

- 一个第三方或第一方客户端需要代表一个用户调用一个 API，而你不希望那个客户端接触用户的凭据。
- 你运营着一个有着集成生态系统（会计、日历、代码托管、支付）的平台，需要按集成进行同意、撤销和审计。
- 用户必须能够查看并撤销哪些应用程序可以访问他们的数据。
- 移动应用、单页应用或命令行应用需要 API 访问，却无法安全地保存一个长期的秘密。
- 一个服务需要代表一个用户以缩减的权利调用另一个服务，使用令牌交换（RFC 8693），而不是转发原始令牌。

## 何时不使用

- 你自己的服务器端代码以它自己的身份调用你自己的数据库或内部服务，没有用户参与其中。一个服务身份、[双向 TLS](../双向-tls/)或工作负载凭据更简单。
- 你需要知道用户是谁，而不是一个客户端可以做什么。使用一个身份验证协议，例如 OpenID Connect、[联合身份](../联合身份/)或[单点登录](../单点登录/)；一个访问令牌本身并不能证明用户登录了你的应用。
- “客户端”是一个由拥有数据的同一个人所拥有的一次性脚本。一个带有窄范围的个人[API 密钥](../api-密钥/)可能就足够了。
- 你需要在短时间内与任何持有一个链接的人共享一个特定的对象。一个签名 URL（[代客密钥](../代客密钥/)）更小，并且不需要同意界面。
- 关于一个用户可以查看哪些记录的细粒度规则。委托决定的是客户端可以为用户做什么；你仍然需要[基于角色的访问控制](../基于角色的访问控制/)、[基于属性的访问控制](../基于属性的访问控制/)或[基于关系的访问控制](../基于关系的访问控制/)来决定用户究竟可以做什么。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端永远看不到所有者的密码 | 好几个活动部件：授权服务器、重定向、令牌存储、刷新 |
| 访问受到范围、受众和生命周期的限制 | 范围是粗粒度的；设计好它们很难，以后修改它们更难 |
| 按客户端进行撤销和审计 | 在其生命周期之内，不记名令牌对于窃取它的人来说和密码一样好用 |
| 跨越组织和客户端类型都能工作 | 基于重定向的流程很容易配置错误（开放重定向、缺失 `state`、通配符重定向 URI） |
| 标准化，有成熟的库和提供商 | 同意疲劳：用户会批准展示给他们的任何东西 |
| 资源服务器可以在不信任客户端的情况下强制执行规则 | 自包含令牌的撤销要延迟到它们过期时才生效 |

核心矛盾在于粒度与可用性之间。细粒度的范围和短的令牌生命周期缩小了一个泄漏的令牌或一个贪婪的客户端所造成的损害，但它们会产生冗长的同意界面、更多的刷新流量，以及在一个新功能需要一个没有人请求过的范围时就会中断的集成。粗粒度的范围容易批准，也容易被滥用。从一小组与用户所理解的内容相符的范围开始（“读取你的交易”、“进行支付”），让访问令牌保持短期，并让刷新令牌和撤销来承载长期的关系。

## 实现要点

- **为每一种客户端类型使用带有 PKCE 的授权码流程**，包括机密客户端。OAuth 2.0 安全最佳当前实践（RFC 9700）弃用了隐式授权和资源所有者密码凭据授权。
- **注册确切的重定向 URI。** 通配符和前缀匹配已经造成过真实的令牌泄漏。验证 `state` 值，并把它绑定到用户的会话。
- **限制受众。** 一个为银行的交易 API 铸造的令牌应当被银行的银行卡 API 拒绝。资源指示符（RFC 8707）让客户端可以请求一个绑定到一个资源的令牌。
- **优先使用短期访问令牌和轮换的刷新令牌。** 检测刷新令牌的重用，并在它发生时撤销整个授权；重用意味着有两方持有同一个令牌。
- **不要把用户令牌深入地转发到你的微服务之中。** 在每一跳都把它们交换为更窄的、特定于受众的令牌，或者让一个边缘的[策略执行点](../策略执行点/)把它们翻译为内部身份。
- **像对待秘密一样存储令牌。** 对静态的刷新令牌进行加密，并让它们远离日志、URL 以及脚本可以读取的浏览器存储（参见[密钥管理](../密钥管理/)）。
- **测试不愉快的路径：** 被拒绝的同意、过期的授权码、被重放的 `state`、被撤销的授权，以及一个在作业中途返回 `401` 的资源服务器。

## 已知应用

- OAuth 2.0 被 Google、Microsoft、GitHub、Slack、Salesforce 以及大多数与第三方应用集成的公共 API 所使用。
- 开放银行制度，例如英国开放银行标准以及 OpenID Foundation 的金融级 API（FAPI）配置规范，都建立在 OAuth 2.0 之上，用于账户访问同意。
- 诸如 Keycloak、Okta、Auth0 和 Microsoft Entra ID 之类的身份提供者充当授权服务器。
- GitHub 的“OAuth apps”和“GitHub Apps”模型都让用户或组织可以在不共享密码的情况下授予对仓库的限定范围的访问。

## 相关模式

- [访问令牌](../访问令牌/)：这个模式产出的产物；那个条目深入地介绍了令牌格式和验证。
- [联合身份](../联合身份/)：把身份验证委托给一个外部身份提供者；委托授权委托的是许可。OpenID Connect 把两者结合了起来。
- [单点登录](../单点登录/)：一次登录，许多应用，常常用同一个授权服务器来实现。
- [代客密钥](../代客密钥/)：一种针对一个资源的、更窄的、基于链接的授权，没有同意流程。
- [基于能力的安全](../基于能力的安全/)：限定范围的令牌表现得像网络能力；关于权限削减的同样推理也适用。
- [最小权限原则](../最小权限原则/)：范围之所以存在的原因。
- [API 密钥](../api-密钥/)：标识一个发起调用的应用程序，通常带着开发者自己的权限，而不是一个用户委托的权限。
- [策略执行点](../策略执行点/)：资源服务器在每一个请求上检查令牌和范围的地方。

## 参考文献与延伸阅读

- Dick Hardt（编），“The OAuth 2.0 Authorization Framework”，RFC 6749，IETF，2012 年。<https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura、John Bradley 和 Naveen Agarwal，“Proof Key for Code Exchange by OAuth Public Clients”，RFC 7636，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt、John Bradley、Andrey Labunets 和 Daniel Fett，“Best Current Practice for OAuth 2.0 Security”，RFC 9700，IETF，2025 年。<https://www.rfc-editor.org/rfc/rfc9700>
- Michael B. Jones 等，“OAuth 2.0 Token Exchange”，RFC 8693，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8693>
- Brian Campbell、John Bradley 和 Hannes Tschofenig，“Resource Indicators for OAuth 2.0”，RFC 8707，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8707>
- Justin Richer 和 Antonio Sanso，*OAuth 2 in Action*，Manning，2017 年。<https://www.manning.com/books/oauth-2-in-action>
- OWASP，“OAuth 2.0 Protocol Cheat Sheet”，OWASP Cheat Sheet Series。<https://cheatsheetseries.owasp.org/cheatsheets/OAuth2_Cheat_Sheet.html>
- OAuth 社区网站，“OAuth 2.0”。<https://oauth.net/2/>
- Wikipedia，“OAuth”。<https://en.wikipedia.org/wiki/OAuth>
