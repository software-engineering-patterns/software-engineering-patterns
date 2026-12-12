---
title: 单点登录
slug: 单点登录
category: security
kind: pattern
summary: 让人们通过一个中心身份提供者进行一次身份验证，然后使用许多应用程序，而无需分别登录每一个应用程序。
aliases:
  - SSO
tags:
  - authentication
  - identity
  - openid-connect
  - saml
related:
  - 联合身份
  - 委托授权
  - 访问令牌
  - 多因素认证
  - 心理可接受性
  - 零信任架构
  - 服务器会话状态
  - 网关卸载
---
# 单点登录

## 概要

单点登录（SSO）让一个用户通过一个身份提供者进行一次身份验证，然后无需再次输入凭据就能访问许多应用程序。每一个应用程序把未经身份验证的用户重定向到提供者，接收一份关于他们是谁的签名声明，并开始它自己的会话。用户只需要管理一个密码（或通行密钥）和一个第二因素；管理员得到了一个强制执行身份验证策略、并在有人离开时关闭访问的地方。

## 别名

SSO。企业产品常常说“员工身份”（workforce identity）或“身份与访问管理”，而所涉及的协议通常是 OpenID Connect（OIDC）、安全断言标记语言（SAML）2.0 或 Kerberos。

## 意图

把身份验证集中在一个受信任的[身份提供者](https://en.wikipedia.org/wiki/Identity_provider)（IdP）之中，使用户每个会话只登录一次，应用程序永远不会接触他们的密码，并且访问可以在一个地方被授予、加强和撤销。

## 问题

一家中等规模的公司运行着大约四十个内部应用程序和软件即服务应用程序：工单系统、薪资、维基、部署仪表盘、分析工具，等等。每一个都有它自己的登录表单和它自己的用户表。员工要应付几十个密码，所以他们会重复使用密码，这意味着最不谨慎的那个应用程序的一次泄露会暴露其余所有的应用程序。这就是[密码疲劳](https://en.wikipedia.org/wiki/Password_fatigue)，它把一个可用性问题变成了一个安全问题。

管理方面的情况更糟。当一位工程师离职时，IT 部门要按照一份涵盖四十个系统的清单逐一禁用账户，结果漏掉了三个。六个月之后，其中一个仍然有效的账户从一个陌生的国家登录了部署仪表盘。要求多因素认证意味着要以四十种不同的方式配置它四十次，而有几个应用程序根本不支持它。

与此同时，每一个构建内部工具的开发团队都在编写自己的密码存储、重置流程、锁定策略和会话处理，而每一个团队都会在其中的某个部分犯下微妙的错误。

## 背景与制约因素

- **用户不会去管理许多强而唯一的凭据。** 每一个额外的登录表单都会增加密码重用和遭受钓鱼攻击的风险。
- **身份验证很难构建好。** 密码哈希、重置流程、锁定、MFA 注册和会话管理，每一项都很容易出错。
- **下线必须是立即的和完整的。** 在有人离开之后仍然残留的访问权限是一个常见的事故原因。
- **集中会创造一个高价值的目标。** 身份提供者变成了通往一切的钥匙，而它那里的一次服务中断会阻挡每一个应用程序。
- **应用程序各不相同。** 有些是会说 OIDC 的现代 Web 应用，有些是只会说 SAML 的较旧的企业产品，还有一些是没有浏览器的命令行工具或设备。
- **会话存在于两个地方。** IdP 有一个会话，而每一个应用程序有它自己的会话。在注销和撤销时让它们保持一致很棘手。

## 解决方案

选择一个身份提供者作为身份验证的事实来源。把每一个应用程序作为一个依赖方（OIDC）或服务提供者（SAML）注册到它那里。当一个未经身份验证的用户到达一个应用程序时，应用程序把浏览器重定向到 IdP。如果用户在 IdP 那里已经有了一个会话，IdP 会立即响应；否则它会对用户进行身份验证，包括任何第二因素。然后 IdP 把浏览器连同一个短期的、一次性的授权码（OIDC）或者一个签名的断言（SAML）送回应用程序。应用程序验证结果，创建它自己的本地会话，并且永远不会看到密码。

参与者有：

- **用户代理**：在应用程序和 IdP 之间传递重定向的浏览器。
- **身份提供者**：对用户进行身份验证，持有 IdP 会话，并签发签名的 ID 令牌或断言。
- **依赖方（应用程序）**：发起登录，验证 IdP 返回的内容，把身份映射到一个本地账户，并管理它自己的会话。
- **目录**：IdP 从中读取的用户和组的存储，通常由人力资源系统提供数据。
- **配置通道**：一个可选的链接，常常使用 SCIM 标准，在登录之前就在应用程序中创建和停用账户。

把 SSO 与三个经常与它混淆的邻居区分开来会有所帮助：

- [联合身份](../联合身份/)是信任来自一个外部提供者的身份断言的架构决策，常常跨越组织边界。SSO 是面向用户的结果：一次登录，许多应用程序。大多数现代 SSO 建立在联合协议之上，但 SSO 可以在没有联合的情况下存在（一个 Windows 域内部的 Kerberos），而联合也可以在没有 SSO 的情况下存在（一个接受通过一个社交提供者“登录”、却要求你每次都点击确认的站点）。
- [委托授权](../委托授权/)，通常是 OAuth 2.0，让一个应用程序可以代表一个用户调用一个 API。它回答的是“这个客户端可以做什么？”，而不是“这个用户是谁？”。OpenID Connect 在 OAuth 2.0 之上添加了一个身份层，即 ID 令牌，这就是为什么两者如此经常地一起出现。
- [访问令牌](../访问令牌/)在登录之后在服务之间携带调用者的身份。SSO 让用户进入第一个应用程序；访问令牌把那个身份进一步传递下去。

## 结构

```mermaid
sequenceDiagram
    participant B as Browser
    participant App as Application (relying party)
    participant IdP as Identity provider
    B->>App: GET /reports (no session)
    App->>B: 302 to IdP /authorize (state, nonce, PKCE challenge)
    B->>IdP: GET /authorize
    IdP->>B: login page, or skip if IdP session exists
    B->>IdP: credentials + second factor
    IdP->>B: 302 to App /callback?code&state
    B->>App: GET /callback?code&state
    App->>IdP: POST /token (code, PKCE verifier, client auth)
    IdP->>App: ID token (signed), access token
    App->>App: verify signature, issuer, audience, expiry, nonce
    App->>B: Set-Cookie session, 302 to /reports
```

这是带有代码交换证明密钥（PKCE）的 OpenID Connect 授权码流程。`state` 值把回调与这个浏览器发起的登录绑定在一起，挫败针对回调的[跨站请求伪造](https://en.wikipedia.org/wiki/Cross-site_request_forgery)。`nonce` 把 ID 令牌与这次登录绑定在一起。PKCE 确保只有发起这个流程的一方才能兑换授权码。用户访问的第二个应用程序会重复这次重定向，但 IdP 已经有了一个会话，所以用户除了一次短暂的闪烁之外什么也看不到。

## 示例

这个依赖方使用 OpenID Connect 为一个内部报告工具添加了 SSO。它使用 `jose` 库进行签名验证，并使用 Node 内置的 crypto 生成随机值和 PKCE。

```typescript
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from "jose";

export interface OidcClientConfig {
  issuer: string;          // for example "https://login.example.com"
  clientId: string;
  clientSecret: string;
  redirectUri: string;     // for example "https://reports.example.com/callback"
}

interface ProviderMetadata {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
}

export interface LoginTransaction {
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

export interface SsoIdentity {
  issuer: string;
  subject: string;         // stable per user at this issuer; pair it with issuer as the key
  email?: string;
  name?: string;
  authTime?: Date;
  idToken: string;         // kept for logout hints
}

const randomToken = () => randomBytes(32).toString("base64url");

export class OidcClient {
  private constructor(
    private readonly config: OidcClientConfig,
    private readonly provider: ProviderMetadata,
    private readonly keys: JWTVerifyGetKey,
  ) {}

  static async discover(config: OidcClientConfig): Promise<OidcClient> {
    const url = `${config.issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
    const response = await fetch(url, { signal: AbortSignal.timeout(5_000) });
    if (!response.ok) throw new Error(`OIDC discovery failed: HTTP ${response.status}`);
    const metadata = (await response.json()) as ProviderMetadata;
    if (metadata.issuer !== config.issuer) throw new Error("Discovery issuer does not match configuration.");
    return new OidcClient(config, metadata, createRemoteJWKSet(new URL(metadata.jwks_uri)));
  }

  beginLogin(returnTo: string): { redirectTo: string; transaction: LoginTransaction } {
    const transaction: LoginTransaction = {
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo: safeLocalPath(returnTo),
    };
    const url = new URL(this.provider.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: this.config.clientId,
      redirect_uri: this.config.redirectUri,
      scope: "openid email profile",
      state: transaction.state,
      nonce: transaction.nonce,
      code_challenge: createHash("sha256").update(transaction.codeVerifier).digest("base64url"),
      code_challenge_method: "S256",
    }).toString();
    return { redirectTo: url.toString(), transaction };
  }

  async completeLogin(callback: URLSearchParams, transaction: LoginTransaction): Promise<SsoIdentity> {
    const error = callback.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    if (callback.get("state") !== transaction.state) throw new Error("State mismatch.");
    const code = callback.get("code");
    if (!code) throw new Error("Missing authorization code.");

    const basic = Buffer.from(
      `${encodeURIComponent(this.config.clientId)}:${encodeURIComponent(this.config.clientSecret)}`,
    ).toString("base64");
    const response = await fetch(this.provider.token_endpoint, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded", authorization: `Basic ${basic}` },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.config.redirectUri,
        code_verifier: transaction.codeVerifier,
      }),
      signal: AbortSignal.timeout(5_000),
    });
    if (!response.ok) throw new Error(`Token exchange failed: HTTP ${response.status}`);
    const { id_token: idToken } = (await response.json()) as { id_token?: string };
    if (!idToken) throw new Error("No ID token in token response.");

    // Verifies signature, issuer, audience, and expiry.
    const { payload } = await jwtVerify(idToken, this.keys, {
      issuer: this.provider.issuer,
      audience: this.config.clientId,
      clockTolerance: 30,
    });
    if (payload.nonce !== transaction.nonce) throw new Error("Nonce mismatch.");
    if (!payload.sub) throw new Error("ID token has no subject.");

    return {
      issuer: this.provider.issuer,
      subject: payload.sub,
      email: typeof payload.email === "string" && payload.email_verified === true ? payload.email : undefined,
      name: typeof payload.name === "string" ? payload.name : undefined,
      authTime: typeof payload.auth_time === "number" ? new Date(payload.auth_time * 1000) : undefined,
      idToken,
    };
  }

  logoutUrl(idTokenHint: string, postLogoutRedirectUri: string): string | null {
    if (!this.provider.end_session_endpoint) return null;
    const url = new URL(this.provider.end_session_endpoint);
    url.search = new URLSearchParams({ id_token_hint: idTokenHint, post_logout_redirect_uri: postLogoutRedirectUri }).toString();
    return url.toString();
  }
}

function safeLocalPath(candidate: string): string {
  // Only same-site paths, so the login flow cannot become an open redirect.
  return candidate.startsWith("/") && !candidate.startsWith("//") && !candidate.startsWith("/\\") ? candidate : "/";
}
```

HTTP 处理器把登录事务保存在服务器上，只使用它一次，并创建一个以签发者和主体为键的本地会话。

```typescript
interface HttpRequest {
  url: URL;
  cookies: Readonly<Record<string, string | undefined>>;
}

interface HttpResponse {
  status: number;
  headers: Record<string, string>;
}

interface TransactionStore {
  put(state: string, transaction: LoginTransaction, ttlSeconds: number): Promise<void>;
  take(state: string): Promise<LoginTransaction | undefined>; // deletes on read
}

interface SessionStore {
  create(identity: SsoIdentity, ttlSeconds: number): Promise<string>;
}

declare const transactions: TransactionStore;
declare const sessions: SessionStore;
declare function linkLocalAccount(identity: SsoIdentity): Promise<void>;

const oidc = await OidcClient.discover({
  issuer: "https://login.example.com",
  clientId: "reports",
  clientSecret: process.env.OIDC_CLIENT_SECRET ?? "",
  redirectUri: "https://reports.example.com/callback",
});

export async function handleLogin(request: HttpRequest): Promise<HttpResponse> {
  const { redirectTo, transaction } = oidc.beginLogin(request.url.searchParams.get("returnTo") ?? "/");
  await transactions.put(transaction.state, transaction, 600);
  return { status: 302, headers: { location: redirectTo } };
}

export async function handleCallback(request: HttpRequest): Promise<HttpResponse> {
  const state = request.url.searchParams.get("state") ?? "";
  const transaction = await transactions.take(state);
  if (!transaction) return { status: 400, headers: {} };

  const identity = await oidc.completeLogin(request.url.searchParams, transaction);
  await linkLocalAccount(identity); // look up or create the account by (issuer, subject)
  const sessionId = await sessions.create(identity, 8 * 60 * 60);
  return {
    status: 302,
    headers: {
      location: transaction.returnTo,
      "set-cookie": `__Host-session=${sessionId}; Path=/; Secure; HttpOnly; SameSite=Lax; Max-Age=28800`,
    },
  };
}
```

应用程序从不存储密码，免费继承了 IdP 的 MFA 策略，并且一旦 IdP 账户被禁用、本地会话过期，就会失去一位已离职员工的访问。让本地会话保持很短（这里是八小时）限制了这个延迟；OIDC 后端通道注销可以通过让 IdP 通知应用程序立即结束一个会话来进一步缩短它。

## 何时使用

- 一个有着不止几个由同一批人使用的应用程序的组织。
- 当你需要在所有应用程序之间实施一致的 MFA、密码和条件访问策略时。
- 当快速而可靠的下线很重要时，这几乎总是如此。
- 销售给企业的产品，企业越来越多地把 SAML 或 OIDC 支持视为一个基线。CISA 的“设计安全”指南要求供应商默认提供 SSO，而不为它额外收费。
- 内部工具，在那里再构建一个登录系统是白费力气，并且增加了风险。

## 何时不使用

- 一个没有其他应用程序计划的单一应用程序，在那里一个构建良好的本地登录或者通行密钥更简单。
- 当身份提供者无法访问时必须继续工作的系统，例如应急或紧急破窗访问。为这些情况保留一条单独的、严格控制的本地路径。
- 用户既不想要也没有一个组织账户的消费类产品。把社交登录或联合登录作为一个选项来提供，而不是作为企业意义上的 SSO。
- 当 IdP 无法达到它将服务的最敏感的应用程序的安全标准时。SSO 让 IdP 的保证级别成为每一个应用程序的保证级别。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每个用户一个强凭据，而不是几十个弱凭据 | IdP 成了一个单点故障和一个首要的攻击目标 |
| 中心化的 MFA 和访问策略 | 一个被攻陷的 IdP 会话可以触及每一个相连的应用程序 |
| 在 IdP 处进行立即的、完整的下线 | 跨越许多本地会话的注销和撤销很困难 |
| 应用程序永远不会接触密码 | 协议细节（SAML、OIDC）很微妙，很容易实现错误 |
| 更好的用户体验，更少的重置工单 | 每一个应用程序都需要集成工作，而遗留应用可能不支持它 |

核心矛盾在于便利与风险集中之间。SSO 大大减少了你必须保护的凭据和策略的数量，同时也把所有的价值放在了一个地方。解决办法是把 IdP 视为关键基础设施：为每个人提供抗钓鱼的 MFA，为管理员提供额外的保护和监控，为可用性提供冗余，让应用程序的会话保持很短，并在单个应用程序中对敏感操作进行升级身份验证。

## 实现要点

- **使用带有 PKCE 的授权码流程。** OAuth 2.0 安全最佳当前实践（RFC 9700）推荐 PKCE，并不鼓励使用隐式流程。
- **验证 ID 令牌中的一切。** 根据提供者公布的密钥验证签名，并验证签发者、受众、过期时间和 nonce。使用一个有人维护的库；不要手动解析令牌。
- **以签发者和主体作为账户的键。** 电子邮件地址会变化，并且可能会被重新分配。限定于其签发者的 `sub` 声明才是稳定的标识符。
- **避免开放重定向。** 根据本地路径或一个允许列表验证任何“返回到”地址；登录之后一个未经检查的重定向就是一个钓鱼工具。
- **有意地规划注销。** 决定注销一个应用程序是否会结束 IdP 会话（依赖方发起的注销），以及 IdP 是否可以结束应用程序的会话（后端通道注销）。
- **配置和取消配置。** SSO 控制的是登录，但在应用程序中创建的账户可能会残留。使用 SCIM 配置，或者在每一次登录时检查 IdP，并对长会话定期检查。
- **小心地保护 SAML。** XML 签名包装以及类似的攻击已经攻破了许多 SAML 实现。使用一个成熟的库，并遵循 OWASP SAML Security Cheat Sheet。
- **考虑一个网关。** 对于无法说 OIDC 或 SAML 的应用程序，一个进行身份验证的反向代理可以在它们前面执行 SSO，这是[网关卸载](../网关卸载/)的一种形式。

## 已知应用

- Microsoft Entra ID、Okta、Google Workspace 和 Ping Identity 通过 SAML 和 OIDC 为员工应用程序提供 SSO。
- Keycloak 是一个被广泛使用的、支持 OIDC 和 SAML 的开源身份提供者。
- 被 Active Directory 使用的 Kerberos 为 Windows 域用户提供了对文件共享和内网服务的 SSO，而无需浏览器重定向。
- 大学使用 Shibboleth 以及诸如 InCommon 和 eduGAIN 之类的联合体来实现跨机构的 SSO。
- 起源于耶鲁大学的中央认证服务（CAS）协议几十年来一直在高等教育中提供 Web SSO。

## 相关模式

- [联合身份](../联合身份/)：信任一个外部 IdP 的断言，是 SSO 通常的基础。
- [委托授权](../委托授权/)：OAuth 2.0 代表一个用户授予 API 访问；OIDC 在它之上添加了身份。
- [访问令牌](../访问令牌/)：把经过身份验证的身份从边缘携带到下游服务。
- [多因素认证](../多因素认证/)：在 IdP 处为每一个应用程序强制执行一次。
- [心理可接受性](../心理可接受性/)：SSO 减少了密码疲劳，这是一个教科书式的可用性失败。
- [零信任架构](../零信任架构/)：把 IdP 的强身份用作按请求决策的一个关键输入。
- [服务器会话状态](../服务器会话状态/)：每一个应用程序在 SSO 之后创建的本地会话。
- [网关卸载](../网关卸载/)：一个进行身份验证的代理可以为缺少 SSO 的应用程序添加它。

## 参考文献与延伸阅读

- Nat Sakimura、John Bradley、Michael B. Jones、Breno de Medeiros 和 Chuck Mortimore，*OpenID Connect Core 1.0*，OpenID Foundation，2014 年。<https://openid.net/specs/openid-connect-core-1_0.html>
- OpenID Foundation，*OpenID Connect Discovery 1.0*。<https://openid.net/specs/openid-connect-discovery-1_0.html>
- OpenID Foundation，*OpenID Connect Back-Channel Logout 1.0*。<https://openid.net/specs/openid-connect-backchannel-1_0.html>
- Dick Hardt（编），*The OAuth 2.0 Authorization Framework*，RFC 6749，IETF，2012 年。<https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura、John Bradley 和 Naveen Agarwal，*Proof Key for Code Exchange by OAuth Public Clients*，RFC 7636，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7636>
- Torsten Lodderstedt、John Bradley、Andrey Labunets 和 Daniel Fett，*Best Current Practice for OAuth 2.0 Security*，RFC 9700，IETF，2025 年。<https://www.rfc-editor.org/rfc/rfc9700>
- OASIS，*Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0*，2005 年。<https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Clifford Neuman、Tom Yu、Sam Hartman 和 Kenneth Raeburn，*The Kerberos Network Authentication Service (V5)*，RFC 4120，IETF，2005 年。<https://www.rfc-editor.org/rfc/rfc4120>
- NIST，*Digital Identity Guidelines: Federation and Assertions*，Special Publication 800-63C。<https://pages.nist.gov/800-63-4/sp800-63c.html>
- Microsoft，“What is single sign-on in Microsoft Entra ID?”，Microsoft Learn。<https://learn.microsoft.com/en-us/entra/identity/enterprise-apps/what-is-single-sign-on>
- Wikipedia，“Single sign-on”。<https://en.wikipedia.org/wiki/Single_sign-on>
