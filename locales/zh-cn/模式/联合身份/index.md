---
title: 联合身份
slug: 联合身份
category: cloud
kind: pattern
summary: 把用户认证委托给受信任的外部身份提供者，并接受它们所签发的签名声明，而不是在每一个应用程序中存储和检查凭据。
aliases:
  - 身份联合
  - 基于声明的认证
  - 外部身份提供者
  - Identity Federation
  - Claims-based Authentication
  - External Identity Provider
tags:
  - security
  - authentication
  - identity
  - single-sign-on
related:
  - 单点登录
  - 委托授权
  - 访问令牌
  - 守门人
  - 零信任架构
  - 多因素认证
  - 基于角色的访问控制
  - 基于属性的访问控制
---
# 联合身份

## 概要

借助联合身份，一个应用程序不再保存它自己的密码。它把用户重定向到一个它所信任的身份提供者，例如一个企业目录、一个客户身份服务或者一个社交登录，并接受返回来的签名令牌，作为用户是谁的证明。好几个组织的提供者可以同时被信任，所以一个合作伙伴的员工可以用他们自己公司的账户登录。

## 别名

身份联合（Identity federation）、基于声明的认证（claims-based authentication）、外部身份提供者（external identity provider）。面向用户的结果常常被称为[单点登录](../单点登录/)。

## 意图

把认证从应用程序中分离出来，使用户只保留一套由一个对他们负责的组织所管理的凭据，应用程序接收到关于每一位用户的可验证的声明，并且访问权限可以跨越组织边界被授予，而无需复制账户。

## 问题

一家公司向中型制造商销售一个采购应用程序。在第一个版本中，每一位客户的用户都在应用程序自己的用户表中得到一个账户，带有一个由应用程序进行哈希并存储的密码。

客户开始抱怨了。他们的 IT 部门希望员工使用他们现有的企业账户，并带有他们在其他所有地方都强制执行的同样的多因素认证策略。当一位员工离开一家客户时，他们的采购账户会保持活跃，直到有人记得删除它为止，而在一个案例中，那是四个月之后，在这位前员工已经下了一个订单之后。用户又忘记了一个密码，而支持台把四分之一的时间花在了重置上。与此同时，供应商的安全团队知道，密码表是系统中最具吸引力的单一目标，而跟上撞库防御、泄露检测和账户恢复是一份全职工作，而它与采购毫无关系。

一位大客户在合同中添加了一项要求：“认证必须针对我们的身份提供者进行。”另一位客户使用一个不同的提供者。第三位是一家根本没有任何目录的小公司。

## 背景与制约因素

- **凭据的所有权。** 雇用一位用户的组织最适合创建、保护和撤销那位用户的凭据。
- **安全负担。** 存储密码意味着要拥有哈希、泄露响应、锁定、恢复和多因素认证，而所有这些都很容易出错。
- **生命周期。** 访问权限应当在雇佣关系结束时终止，而不需要在每一个应用程序中进行单独的清理。
- **多个信任域。** 企业客户、合作伙伴和消费者各自有着不同的提供者。
- **用户体验。** 人们期望为许多应用程序进行一次登录，而不是每个应用程序一个密码。
- **依赖。** 依赖一个外部提供者，会让它的可用性和正确性成为你的可用性和正确性的一部分。
- **标准。** 诸如 SAML 2.0 和 OpenID Connect 之类的协议是成熟的，但它们很微妙；小的校验错误会导致严重的漏洞。

## 解决方案

在应用程序（依赖方）与一个或多个[身份提供者](https://en.wikipedia.org/wiki/Identity_provider)之间建立一种信任关系。当一位用户到来时，应用程序把浏览器重定向到正确的提供者。提供者以它认为合适的任何方式（密码、通行密钥、多因素认证、智能卡）对用户进行认证，然后带着一个包含声明的签名安全令牌重定向回来：一个主体标识符、签发者、受众、一个过期时间，以及诸如电子邮件、姓名或组成员身份之类的属性。应用程序校验令牌，并创建它自己的会话。这就是[基于声明的身份](https://en.wikipedia.org/wiki/Claims-based_identity)：应用程序信任由一个它所选择信任的签发者做出的陈述。

参与者有：

- **用户和用户代理**：人以及他们的浏览器或应用，它在各方之间传递重定向。
- **依赖方**：你的应用程序。它从不看到用户的密码。它校验令牌，并把声明映射到本地的用户和权限。
- **身份提供者（IdP）**：对用户进行认证并签发签名令牌，使用 [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect) 或 [SAML](https://en.wikipedia.org/wiki/Security_Assertion_Markup_Language)。
- **联合枢纽或代理**（可选）：一个信任许多身份提供者、并向你的应用程序呈现为一个身份提供者的服务，使每一个应用程序只需集成一次。商业身份平台和 Microsoft Entra ID 常常扮演这个角色。
- **主领域发现**：决定一位用户属于哪个身份提供者的逻辑，通常根据电子邮件域名、租户的子域名或者一个明确的选择。
- **信任配置**：签发者标识符、签名密钥（常常从提供者所发布的密钥集中获取）、客户端注册以及重定向 URI。

联合回答的是*用户是谁*。它本身并不决定*用户可以做什么*。那是授权，由[基于角色的访问控制](../基于角色的访问控制/)或[基于属性的访问控制](../基于属性的访问控制/)以声明作为输入来处理。它也不同于[委托授权](../委托授权/)（OAuth 2.0），在后者中，一位用户让一个应用程序代表他们调用一个 API，而结果是一个用于那个 API 的[访问令牌](../访问令牌/)，而不是一个面向应用程序的身份证明。OpenID Connect 在 OAuth 2.0 之上构建了身份层，这就是为什么两者常常被混淆。

## 结构

```mermaid
sequenceDiagram
    participant U as User's browser
    participant RP as Procurement app (relying party)
    participant IdP as Customer's identity provider
    U->>RP: GET /orders
    RP->>RP: No session; find IdP from email domain
    RP-->>U: Redirect to IdP (client_id, state, nonce, PKCE challenge)
    U->>IdP: Authorization request
    IdP->>U: Sign-in and MFA, by IdP policy
    IdP-->>U: Redirect to RP with authorization code
    U->>RP: GET /callback?code=...&state=...
    RP->>IdP: Exchange code (with PKCE verifier)
    IdP-->>RP: ID token (signed claims)
    RP->>RP: Validate signature, issuer, audience, expiry, nonce
    RP-->>U: Set session cookie, redirect to /orders
```

浏览器在应用程序与提供者之间传递用户，但令牌本身是通过一次直接的服务器到服务器的调用返回的，所以它永远不会经过浏览器的地址栏。应用程序在创建一个会话之前，会校验它所依赖的每一个声明。每一个客户组织都可以有它自己的提供者；主领域发现会在一开始挑选出正确的那一个。

## 示例

下面的依赖方支持好几个 OpenID Connect 提供者，每个客户组织一个，并使用带有 PKCE（Proof Key for Code Exchange，代码交换证明密钥）的授权码流程。令牌签名检查使用了被广泛使用的 `jose` 库，因为手工实现的 JSON Web Token 验证是漏洞的一个经典来源。

```typescript
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

interface FederatedProvider {
  tenantId: string;           // our customer organization
  emailDomains: string[];     // for home realm discovery
  issuer: string;             // e.g. https://login.acme-manufacturing.example
  clientId: string;
  clientSecret: string;       // resolved from a secret store, never from source code
}

interface Discovery {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
}

interface PendingLogin {
  tenantId: string;
  state: string;
  nonce: string;
  codeVerifier: string;
  returnTo: string;
}

interface FederatedUser {
  tenantId: string;
  subject: string; // stable id from the IdP: the key you store
  issuer: string;
  email?: string;
  name?: string;
  groups: string[];
}

const base64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

const randomToken = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  return base64url(new Uint8Array(digest));
}

class FederatedLogin {
  private readonly discovery = new Map<string, Discovery>();
  private readonly keySets = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

  constructor(
    private readonly providers: FederatedProvider[],
    private readonly redirectUri: string,
  ) {}

  findProvider(email: string): FederatedProvider | undefined {
    const domain = email.split("@").at(-1)?.toLowerCase();
    return this.providers.find((p) => domain !== undefined && p.emailDomains.includes(domain));
  }

  async beginLogin(provider: FederatedProvider, returnTo: string): Promise<{ url: string; pending: PendingLogin }> {
    const meta = await this.metadata(provider);
    const pending: PendingLogin = {
      tenantId: provider.tenantId,
      state: randomToken(),
      nonce: randomToken(),
      codeVerifier: randomToken(),
      returnTo,
    };
    const url = new URL(meta.authorization_endpoint);
    url.search = new URLSearchParams({
      response_type: "code",
      client_id: provider.clientId,
      redirect_uri: this.redirectUri,
      scope: "openid email profile",
      state: pending.state,
      nonce: pending.nonce,
      code_challenge: await pkceChallenge(pending.codeVerifier),
      code_challenge_method: "S256",
    }).toString();
    return { url: url.toString(), pending }; // store pending in a short-lived, server-side session
  }

  async completeLogin(callback: URL, pending: PendingLogin): Promise<FederatedUser> {
    if (callback.searchParams.get("state") !== pending.state) throw new Error("State mismatch: possible CSRF");
    const error = callback.searchParams.get("error");
    if (error) throw new Error(`Identity provider returned ${error}`);
    const code = callback.searchParams.get("code");
    if (!code) throw new Error("Missing authorization code");

    const provider = this.providers.find((p) => p.tenantId === pending.tenantId);
    if (!provider) throw new Error(`Unknown tenant ${pending.tenantId}`);
    const meta = await this.metadata(provider);

    const response = await fetch(meta.token_endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        authorization: `Basic ${btoa(`${encodeURIComponent(provider.clientId)}:${encodeURIComponent(provider.clientSecret)}`)}`,
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: this.redirectUri,
        code_verifier: pending.codeVerifier,
      }),
    });
    if (!response.ok) throw new Error(`Token exchange failed with HTTP ${response.status}`);
    const { id_token } = (await response.json()) as { id_token?: string };
    if (!id_token) throw new Error("No ID token in response");

    const { payload } = await jwtVerify(id_token, this.keys(meta), {
      issuer: meta.issuer,           // exact match with the trusted issuer
      audience: provider.clientId,   // the token was minted for us
      clockTolerance: 60,            // seconds of allowed clock skew
    });
    if (payload.nonce !== pending.nonce) throw new Error("Nonce mismatch: possible token replay");

    return toUser(provider.tenantId, payload);
  }

  private async metadata(provider: FederatedProvider): Promise<Discovery> {
    const cached = this.discovery.get(provider.issuer);
    if (cached) return cached;
    const res = await fetch(new URL(".well-known/openid-configuration", provider.issuer.replace(/\/?$/, "/")));
    if (!res.ok) throw new Error(`Discovery failed for ${provider.issuer}`);
    const meta = (await res.json()) as Discovery;
    if (meta.issuer !== provider.issuer) throw new Error("Discovery issuer does not match configured issuer");
    this.discovery.set(provider.issuer, meta);
    return meta;
  }

  private keys(meta: Discovery) {
    let set = this.keySets.get(meta.jwks_uri);
    if (!set) {
      set = createRemoteJWKSet(new URL(meta.jwks_uri)); // caches keys and refetches on rotation
      this.keySets.set(meta.jwks_uri, set);
    }
    return set;
  }
}

function toUser(tenantId: string, claims: JWTPayload): FederatedUser {
  if (!claims.sub || !claims.iss) throw new Error("Token lacks subject or issuer");
  return {
    tenantId,
    subject: claims.sub,
    issuer: claims.iss,
    email: typeof claims.email === "string" ? claims.email : undefined,
    name: typeof claims.name === "string" ? claims.name : undefined,
    groups: Array.isArray(claims.groups) ? claims.groups.filter((g): g is string => typeof g === "string") : [],
  };
}
```

下面是一个 Web 处理器会如何使用它。本地账户以签发者和主体这一对为键，而不是以电子邮件地址为键。

```typescript
declare const login: FederatedLogin;
declare const sessions: {
  savePending(p: PendingLogin): Promise<string>;
  takePending(id: string): Promise<PendingLogin | undefined>; // one-time use
  createUserSession(userId: string): Promise<string>;
};
declare const users: { upsertByFederatedId(issuer: string, subject: string, profile: FederatedUser): Promise<{ id: string }> };

async function handleSignIn(email: string): Promise<Response> {
  const provider = login.findProvider(email);
  if (!provider) return new Response("Your organization is not set up for sign-in yet.", { status: 404 });
  const { url, pending } = await login.beginLogin(provider, "/orders");
  const pendingId = await sessions.savePending(pending);
  return new Response(null, {
    status: 302,
    headers: { location: url, "set-cookie": `login=${pendingId}; HttpOnly; Secure; SameSite=Lax; Path=/callback; Max-Age=600` },
  });
}

async function handleCallback(request: Request, pendingId: string): Promise<Response> {
  const pending = await sessions.takePending(pendingId);
  if (!pending) return new Response("Sign-in expired, please try again.", { status: 400 });
  const federated = await login.completeLogin(new URL(request.url), pending);
  const account = await users.upsertByFederatedId(federated.issuer, federated.subject, federated);
  const sessionId = await sessions.createUserSession(account.id);
  return new Response(null, {
    status: 302,
    headers: { location: pending.returnTo, "set-cookie": `session=${sessionId}; HttpOnly; Secure; SameSite=Lax; Path=/` },
  });
}
```

采购应用程序不再存储任何一个密码。当一家客户在它自己的目录中禁用了一位前员工时，那个人就再也无法在采购应用中开始一个新的会话。现有的会话仍然需要一个生命期限制，下面的要点会讨论这一点。

## 何时使用

- 你的用户已经在他们所属的一个组织中拥有账户：一个雇主、一所学校、一个政府，或者一个被广泛使用的消费者提供者。
- 你向那些要求使用它们自己的身份提供者和多因素认证策略的企业销售。
- 你自己的好几个应用程序应当共享一次登录。
- 来自其他组织的合作伙伴或承包商需要访问权限，而你不必创建和管理他们的账户。
- 你想要停止存储密码，并把凭据安全交给一个专门的提供者。
- 当用户的所属组织移除他们时，访问权限必须被迅速地终止。

## 何时不使用

- 你自己的服务之间的机器到机器调用。转而使用工作负载身份、[双向 TLS](../双向-tls/)或客户端凭据，而不是用户联合。
- 用户没有现有的提供者，也不会去创建一个，而你的受众又拒绝社交登录。一个本地账户系统（或者一个由你运维的托管身份服务）可能更简单。
- 你需要的是授权决策，而不是认证。联合告诉你某人是谁；它并不取代你的权限模型。
- 应用程序必须完全离线工作，或者在一个无法访问任何提供者的隔离网络中工作。
- 法规禁止为某一特定人群的认证信任一个第三方。运行你自己的提供者，并在内部进行联合。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 应用程序中没有密码存储 | 外部提供者成为你的可用性和攻击面的一部分 |
| 用户用他们已经拥有的账户登录，常常带有单点登录 | 协议的细节很微妙；校验错误的后果很严重 |
| 所属组织控制多因素认证、锁定和取消配置 | 声明和格式因提供者而异，需要进行映射 |
| 无需复制账户的跨组织访问 | 故障排查要跨越组织边界 |
| 在提供者处对登录进行集中审计 | 对于现有的会话和令牌，撤销不是即时的 |
| 有着广泛支持的标准协议（OIDC、SAML） | 接入每一位新的联合客户都需要配置工作 |

核心矛盾在于委托信任与保持控制之间。你把认证中最困难的部分交给更适合做这些事情的各方，而作为交换，你依赖于这些方是可用的和正确的，并且你必须精确地校验它们发送给你的所有东西。让信任保持显式和狭窄：一个按租户配置的签发者列表、严格的令牌校验、短期的本地会话，以及保留在你自己代码中的授权决策。

## 实现要点

- **以签发者和主体作为用户的键。** 电子邮件地址会改变，并且可以被重用；`(iss, sub)` 这一对才是稳定的标识符。有些提供者还会签发一个单独的不可变对象 ID 声明。
- **校验所有东西。** 检查签名、`iss`、`aud`、`exp`、`nonce` 以及 `state` 参数。为每一个租户固定预期的签发者，使一个来自客户 A 的提供者的令牌无法让一位用户登录到客户 B。
- **使用带有 PKCE 的授权码流程。** OAuth 2.0 安全最佳当前实践（RFC 9700）推荐 PKCE，并建议不要使用隐式流程。
- **留意多租户签发者。** 有些提供者为许多组织使用一个端点，并把组织放在一个声明中。针对你所预期的租户校验那个声明。
- **限制会话的生命期。** 联合控制的是新的登录；你自己的会话 cookie 控制的是现有的登录。使用适度的生命期，对敏感的操作重新进行认证，并考虑提供者登出或后台通道登出通知。
- **审慎地映射声明。** 通过显式的、按租户的映射，把提供者的组翻译成你的角色。永远不要把一个来自任意提供者的 `role` 声明当作一次管理员授权来信任。
- **为提供者中断做好规划。** 当一个租户的提供者宕机时，显示一条清晰的消息。避免一个会悄无声息地重新引入你已经移除的所有东西的本地密码回退。
- **配置和取消配置。** 在首次登录时即时创建账户很简单。为了及时移除数据和许可证，添加来自客户目录的 SCIM（System for Cross-domain Identity Management，跨域身份管理系统）配置。

## 已知应用

- Microsoft Entra ID 与外部的 SAML 和 WS-Federation 提供者进行联合，而 Entra External ID 支持 B2B 协作，在其中来宾用户用他们所属组织的账户登录。
- “使用 Google 登录”、“通过 Apple 登录”以及类似的消费者登录都是 OpenID Connect 或类 OIDC 的联合。
- Okta、Auth0、Ping Identity 和 Keycloak 既充当身份提供者，也充当面向多个上游提供者的联合代理。
- 科研和教育网络使用 SAML 联合（例如 eduGAIN），使学生和教职员工可以用他们所属机构的账户登录到跨越各个机构的服务。
- AWS IAM 支持 SAML 2.0 和 OpenID Connect 身份提供者，用于对 AWS 控制台和 API 进行联合访问。

## 相关模式

- [单点登录](../单点登录/)：联合通常在各个应用程序之间提供的那种用户体验。
- [委托授权](../委托授权/)：OAuth 2.0 授予一个应用程序代表一位用户访问一个 API 的权限；联合则向应用程序本身证明身份。
- [访问令牌](../访问令牌/)：在一位用户被认证之后 API 所收到的凭据，常常由同一个提供者签发。
- [守门人](../守门人/)：一个可以在请求到达应用程序之前强制执行联合认证的前端组件。
- [零信任架构](../零信任架构/)：在每一个访问决策中都依赖于强大的、集中式的身份。
- [多因素认证](../多因素认证/)：通常由身份提供者强制执行，这是进行联合的一个原因。
- [基于角色的访问控制](../基于角色的访问控制/)和[基于属性的访问控制](../基于属性的访问控制/)：消费联合声明的授权模型。
- [代客密钥](../代客密钥/)：授予对一个资源的范围狭窄的直接访问权限，这是一个与证明用户是谁不同的问题。

## 参考文献与延伸阅读

- Microsoft，“Federated Identity pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
- Nat Sakimura、John Bradley、Michael B. Jones、Breno de Medeiros 和 Chuck Mortimore，“OpenID Connect Core 1.0”，OpenID 基金会。<https://openid.net/specs/openid-connect-core-1_0.html>
- OASIS，“Assertions and Protocols for the OASIS Security Assertion Markup Language (SAML) V2.0”，2005 年。<https://docs.oasis-open.org/security/saml/v2.0/saml-core-2.0-os.pdf>
- Dick Hardt（编），“The OAuth 2.0 Authorization Framework”，RFC 6749，IETF，2012 年。<https://www.rfc-editor.org/rfc/rfc6749>
- Nat Sakimura、John Bradley 和 Naveen Agarwal，“Proof Key for Code Exchange by OAuth Public Clients”，RFC 7636，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7636>
- Michael B. Jones、John Bradley 和 Nat Sakimura，“JSON Web Token (JWT)”，RFC 7519，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7519>
- Torsten Lodderstedt、John Bradley、Andrey Labunets 和 Daniel Fett，“Best Current Practice for OAuth 2.0 Security”，RFC 9700，IETF，2025 年。<https://www.rfc-editor.org/rfc/rfc9700>
- Vittorio Bertocci，*Modern Authentication with Azure Active Directory for Web Applications*，Microsoft Press，2015 年。
- Microsoft，“B2B collaboration overview”，Microsoft Entra External ID 文档。<https://learn.microsoft.com/en-us/entra/external-id/what-is-b2b>
- Wikipedia，“Federated identity”。<https://en.wikipedia.org/wiki/Federated_identity>
