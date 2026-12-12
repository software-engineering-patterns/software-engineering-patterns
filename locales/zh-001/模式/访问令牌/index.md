---
title: 访问令牌
slug: 访问令牌
category: microservices
kind: pattern
summary: 让边缘对每一个请求进行一次认证，并把一个描述调用者的签名令牌传递给下游服务，由它们验证令牌并作出它们自己的授权决策。
aliases:
  - Bearer 令牌传播
  - 身份传播
  - Bearer Token Propagation
  - Identity Propagation
tags:
  - microservices
  - security
  - authentication
  - authorization
related:
  - api-网关
  - 联合身份
  - 网关卸载
  - 守门人
  - 代客密钥
  - 微服务底座
  - 服务网格
---
# 访问令牌

## 概要

在访问令牌模式中，[API 网关](../api-网关/)对客户端进行认证，然后随它转发的每一个请求传递一个[访问令牌](https://en.wikipedia.org/wiki/Access_token)。这个令牌通常是一个签名的 [JSON Web Token](https://en.wikipedia.org/wiki/JSON_Web_Token)（JWT），说明调用者是谁以及他们可以做什么。每一个服务在本地验证令牌并作出它自己的授权决策，而无需在每一个请求上回调一个身份服务。

## 别名

Bearer 令牌传播（Bearer Token Propagation）、身份传播（Identity Propagation）。在 OAuth 2.0 的术语中，这些服务充当校验访问令牌的资源服务器。

## 意图

安全地告诉一个请求路径上的每一个服务原始调用者是谁，使每一个服务都可以强制执行它自己的访问规则，而认证本身只在边缘发生一次。

## 问题

一位客户打开你的移动应用，请求查看订单 8841。请求通过 API 网关进入，并到达订单服务，订单服务调用支付服务来显示扣款。这些服务中的每一个都有它自己的访问规则。订单服务只能返回属于这位客户的订单，除非调用者是一位客服人员。支付服务绝不能向除了计费后台之外的任何人透露完整的卡片详情。

在一个单体中，内存中的一个会话对象告诉每一个模块用户是谁。现在没有共享的内存了。你可以让每一个服务自己对用户进行认证，但那样每一个服务都需要用户的凭据或会话存储，而一个密码或会话 cookie 最终会在内部系统中流动。你可以让网关完成所有的授权，但网关不知道订单 8841 属于客户 c-77；只有订单服务知道这一点。你可以让服务信任来自网关的一个 `X-User-Id` 头，但那样任何能够访问内部网络的东西都可以声称自己是任何人。

## 背景与制约因素

- **认证属于一个地方。** 登录流程、多因素认证和会话管理很难做对，不应当在每一个服务中重新实现。
- **授权常常是特定于领域的。** 所有权检查需要只有拥有它的服务才有的数据。
- **服务绝不能信任网络。** 一种[零信任](https://en.wikipedia.org/wiki/Zero_trust_security_model)的态势假定攻击者可能已经在内部了。
- **每个请求都调用一次身份服务代价很高。** 这会增加延迟，并让身份服务成为每一个请求的单点故障。
- **撤销仍然必须有效。** 一位登出或被禁用的用户应当相当快地失去访问权限。
- **令牌会泄露。** 日志、错误报告和调试工具会捕获头；无论你在一个令牌中放了什么，都要假定最终会有人读到它。

## 解决方案

在边缘进行认证，然后把身份作为一个可验证的令牌进行传播。

1. 客户端向一个身份提供者（例如通过 [OpenID Connect](https://en.wikipedia.org/wiki/OpenID_Connect)）或者向网关本身进行认证。
2. 网关校验客户端的凭据（会话 cookie、不透明令牌或外部 JWT），并给它转发的每一个请求附加一个访问令牌。它常常会把外部凭据交换为一个只带有服务所需声明的、短期有效的内部令牌。
3. 每一个服务根据签发者公布的公钥验证令牌的签名，检查签发者、受众和过期时间，并提取调用者的身份、范围和角色。
4. 服务应用它自己的授权规则，把令牌声明与它自己的数据结合起来。
5. 当一个服务代表用户调用另一个服务时，它会转发令牌，或者把它交换为一个范围更窄的令牌。

参与者有：

- **身份提供者或令牌签发者**：对令牌进行签名并公布它的公钥，通常是作为一个 JSON Web Key Set（JWKS）。
- **API 网关**：对外部调用者进行认证，并附加内部访问令牌。
- **资源服务**：验证令牌并对请求进行授权。
- **访问令牌**：一组签名的、短期有效的声明，例如主体、签发者、受众、过期时间和范围。

使用一个签名的、自包含的令牌让验证保持在本地：每个请求都不需要网络调用。替代方案是一个不透明令牌，服务通过令牌内省（RFC 7662）来检查它；它更容易撤销，但更难扩展。

## 结构

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant IdP as Identity provider
    participant GW as API gateway
    participant O as Order service
    participant P as Payment service
    App->>IdP: Sign in (OpenID Connect)
    IdP-->>App: Tokens
    App->>GW: GET /orders/8841 (external token)
    GW->>GW: Validate, mint 5-minute internal JWT
    GW->>O: GET /orders/8841 + Authorization: Bearer JWT
    O->>O: Verify signature, iss, aud, exp; check ownership
    O->>P: GET /payments?orderId=8841 + Bearer JWT
    P->>P: Verify token; check scope payments:read
    P-->>O: Payment summary
    O-->>GW: Order with payment
    GW-->>App: 200 OK
```

网关是唯一处理外部凭据的组件。每一个内部跳都携带一个签名的令牌。每一个服务都使用缓存的公钥独立地验证它，所以没有任何服务需要信任网络或上一跳的说法。

## 示例

下面的验证器只使用 Node 的 `crypto` 模块检查 RS256 签名的 JWT。它固定了算法，缓存签发者的密钥，在看到一个未知的密钥 ID 时刷新它们（密钥会轮换），并以一个小的时钟偏差容差校验标准声明。在生产环境中，你通常会使用一个有人维护的库；这里的要点是展示这样一个库必须检查什么。

```typescript
import { createPublicKey, verify, type KeyObject } from "node:crypto";

type Jwk = { kty: string; kid?: string; use?: string; n?: string; e?: string };

export interface Principal {
  subject: string;
  scopes: Set<string>;
  roles: string[];
  token: string; // kept so it can be forwarded downstream
}

export class UnauthorizedError extends Error {
  constructor(reason: string) {
    super(`Unauthorized: ${reason}`);
    this.name = "UnauthorizedError";
  }
}

interface VerifierOptions {
  issuer: string;
  audience: string;
  jwksUrl: string;
  clockSkewSeconds?: number;
}

export class AccessTokenVerifier {
  private keys = new Map<string, KeyObject>();
  private lastRefresh = 0;

  constructor(private readonly options: VerifierOptions) {}

  async verify(authorizationHeader: string | undefined): Promise<Principal> {
    const token = authorizationHeader?.match(/^Bearer ([\w-]+\.[\w-]+\.[\w-]+)$/)?.[1];
    if (!token) throw new UnauthorizedError("missing bearer token");
    const [headerB64, payloadB64, signatureB64] = token.split(".");

    const header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8")) as { alg?: string; kid?: string };
    if (header.alg !== "RS256") throw new UnauthorizedError("unexpected algorithm"); // never accept "none"
    if (!header.kid) throw new UnauthorizedError("missing key id");

    const key = await this.keyFor(header.kid);
    const signedData = Buffer.from(`${headerB64}.${payloadB64}`);
    if (!verify("sha256", signedData, key, Buffer.from(signatureB64, "base64url"))) {
      throw new UnauthorizedError("bad signature");
    }

    const claims = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8")) as {
      iss?: string; sub?: string; aud?: string | string[]; exp?: number; nbf?: number; scope?: string; roles?: string[];
    };
    const now = Math.floor(Date.now() / 1000);
    const skew = this.options.clockSkewSeconds ?? 30;
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];

    if (claims.iss !== this.options.issuer) throw new UnauthorizedError("wrong issuer");
    if (!audiences.includes(this.options.audience)) throw new UnauthorizedError("wrong audience");
    if (typeof claims.exp !== "number" || claims.exp + skew < now) throw new UnauthorizedError("expired");
    if (typeof claims.nbf === "number" && claims.nbf - skew > now) throw new UnauthorizedError("not yet valid");
    if (!claims.sub) throw new UnauthorizedError("missing subject");

    return {
      subject: claims.sub,
      scopes: new Set((claims.scope ?? "").split(" ").filter(Boolean)),
      roles: claims.roles ?? [],
      token,
    };
  }

  private async keyFor(kid: string): Promise<KeyObject> {
    const cached = this.keys.get(kid);
    if (cached) return cached;
    // Refresh on unknown kid, but at most once a minute to resist abuse.
    if (Date.now() - this.lastRefresh > 60_000) {
      this.lastRefresh = Date.now();
      const response = await fetch(this.options.jwksUrl, { signal: AbortSignal.timeout(2_000) });
      if (!response.ok) throw new Error(`JWKS fetch failed: ${response.status}`);
      const { keys } = (await response.json()) as { keys: Jwk[] };
      this.keys = new Map(
        keys
          .filter((k) => k.kid && k.kty === "RSA" && (k.use ?? "sig") === "sig")
          .map((k) => [k.kid as string, createPublicKey({ key: k, format: "jwk" })]),
      );
    }
    const key = this.keys.get(kid);
    if (!key) throw new UnauthorizedError("unknown signing key");
    return key;
  }
}
```

订单服务把主体用于粗粒度的检查（范围）和细粒度的、依赖数据的检查（所有权），并在它调用支付服务时转发令牌：

```typescript
interface Order { id: string; customerId: string; totalCents: number }
declare function loadOrder(id: string): Promise<Order | null>;

const verifier = new AccessTokenVerifier({
  issuer: "https://auth.shop.example.com",
  audience: "shop-internal",
  jwksUrl: "https://auth.shop.example.com/.well-known/jwks.json",
});

export async function getOrder(orderId: string, authorization: string | undefined) {
  let principal: Principal;
  try {
    principal = await verifier.verify(authorization);
  } catch (error) {
    if (error instanceof UnauthorizedError) return { status: 401, body: { error: error.message } };
    throw error;
  }
  if (!principal.scopes.has("orders:read")) return { status: 403, body: { error: "insufficient scope" } };

  const order = await loadOrder(orderId);
  const isOwner = order?.customerId === principal.subject;
  const isSupport = principal.roles.includes("support-agent");
  // Same answer for "not yours" and "does not exist", so IDs cannot be probed.
  if (!order || (!isOwner && !isSupport)) return { status: 404, body: { error: "order not found" } };

  const paymentResponse = await fetch(`http://payments.internal/payments?orderId=${encodeURIComponent(order.id)}`, {
    headers: { authorization: `Bearer ${principal.token}` },
    signal: AbortSignal.timeout(1_000),
  });
  const payment = paymentResponse.ok ? await paymentResponse.json() : null;
  return { status: 200, body: { ...order, payment } };
}
```

在一个真实的系统中，验证调用作为中间件存在于你的[微服务底座](../微服务底座/)中，使任何服务都不会忘记它。

## 何时使用

- 请求会经过好几个服务，而每一个服务都需要知道原始调用者。
- 授权依赖于由各个服务拥有的数据，例如资源所有权或租户成员资格。
- 你希望认证（登录、多因素、会话处理）只在边缘或一个身份提供者中实现一次。
- 每个请求都调用一个中心会话存储会成为延迟或可用性的瓶颈。
- 你正在采用 OAuth 2.0 和 OpenID Connect，并希望内部服务充当标准的资源服务器。

## 何时不使用

- 网关后面只有一个服务。它自己的会话处理更简单。
- 你需要在每一个请求上进行即时的撤销（例如，高价值的金融操作）。对于那些操作，使用带有内省的不透明令牌、非常短的生命期，或者一次额外的检查。
- 你希望授予对一个特定资源（例如存储中的一个文件）的直接的、有时限的访问权限。那是[代客密钥](../代客密钥/)模式，而不是身份传播。
- 调用者是另一个代表它自己行事的服务，而不是一位用户。使用服务凭据（双向 TLS、客户端凭据），而不是转发一个用户令牌。
- 你计划把敏感的个人数据放进令牌中。JWT 负载是被编码的，而不是被加密的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 认证只发生一次；服务永远看不到密码或会话 | 自包含的令牌在过期之前很难被撤销 |
| 本地验证：每个请求都不需要调用身份服务 | 每一个服务都必须正确地进行验证；一个松懈的服务就是一个漏洞 |
| 每一个服务强制执行它自己的特定于领域的规则 | 令牌的大小随着声明而增长，并在每一跳上传输 |
| 标准的格式和库（OAuth 2.0、JWT、JWKS） | 密钥轮换和时钟偏差需要运维上的谨慎 |
| 与零信任网络自然地配合 | 被转发的令牌把宽泛的权限带入系统的深处 |

核心矛盾在于自主性与控制之间。签名的令牌让服务可以独立而快速地验证调用者，这正是让这个模式能够扩展的原因。同样的独立性意味着撤销和策略变更在令牌过期之前不会生效。短的生命期（几分钟）、在边缘刷新以及狭窄的受众，是你在不失去速度的情况下买回控制的方式。

## 实现要点

- **固定算法。** 只接受你签发时所使用的算法。“none”算法以及用公钥作为 HMAC 密钥的混淆攻击曾经让许多 JWT 库吃过亏；RFC 8725 列出了这些陷阱。
- **检查受众。** 为一个系统签发的令牌不应当在另一个系统上有效。为每一个服务或服务组使用特定的受众。
- **让内部令牌保持短期有效**，并在网关处签发它们，使外部令牌的生命期不会向内泄漏。
- **在令牌传递时缩小它的范围。** OAuth 2.0 令牌交换（RFC 8693）让一个服务可以把一个宽泛的令牌换成一个限定于下游调用的令牌，从而限制一个[混淆代理人](https://en.wikipedia.org/wiki/Confused_deputy_problem)所造成的损害。
- **考虑受发送者约束的令牌。** 双向 TLS 绑定（RFC 8705）或 DPoP（RFC 9449）让一个被盗的令牌在没有匹配的密钥时毫无用处。
- **永远不要记录令牌。** 在底座的日志记录器中编辑 `Authorization` 头。
- **也要对服务进行认证。** 用户令牌说明了是谁提出的请求；双向 TLS（常常由一个[服务网格](../服务网格/)提供）说明了是哪个工作负载在调用。

## 已知应用

- Spring Security、ASP.NET Core 以及类似框架中的 OAuth 2.0 资源服务器正是以这种方式，根据一个签发者的 JWKS 校验 JWT 访问令牌。
- 诸如 Microsoft Entra ID、Auth0、Okta 和 Keycloak 之类的云身份提供者签发的 JWT 访问令牌就是为这种本地校验而设计的。
- Istio 的 `RequestAuthentication` 策略在每一个工作负载的边车处校验 JWT，把验证移出了应用程序代码。

## 相关模式

- [API 网关](../api-网关/)：对客户端进行认证并附加令牌的组件。
- [网关卸载](../网关卸载/)：把诸如 TLS 终止和认证之类的共享关注点移到网关；访问令牌则是那次认证的结果到达服务的方式。
- [联合身份](../联合身份/)：把认证委托给一个外部身份提供者，它通常签发这个模式所传播的令牌。
- [守门人](../守门人/)：一台在请求到达服务之前对它们进行校验和清理的专用主机；它守卫着边界，而访问令牌把身份带过了边界。
- [代客密钥](../代客密钥/)：一个授予客户端对单个资源的直接的、受限的访问权限的令牌，而不是对调用者身份的一个说明。
- [微服务底座](../微服务底座/)：令牌验证中间件的天然归宿。
- [服务网格](../服务网格/)：用双向 TLS 增加工作负载身份，并且可以在边车处校验令牌。

## 参考文献与延伸阅读

- Chris Richardson，“Pattern: Access token”，microservices.io。<https://microservices.io/patterns/security/access-token.html>
- Chris Richardson，*Microservices Patterns: With examples in Java*，Manning，2018 年，第 11 章，关于安全的一节。<https://www.manning.com/books/microservices-patterns>
- D. Hardt（编），“The OAuth 2.0 Authorization Framework”，RFC 6749，IETF，2012 年。<https://www.rfc-editor.org/rfc/rfc6749>
- M. Jones、J. Bradley 和 N. Sakimura，“JSON Web Token (JWT)”，RFC 7519，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7519>
- V. Bertocci，“JSON Web Token (JWT) Profile for OAuth 2.0 Access Tokens”，RFC 9068，IETF，2021 年。<https://www.rfc-editor.org/rfc/rfc9068>
- Y. Sheffer、D. Hardt 和 M. Jones，“JSON Web Token Best Current Practices”，RFC 8725，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8725>
- M. Jones 等，“OAuth 2.0 Token Exchange”，RFC 8693，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8693>
- J. Richer（编），“OAuth 2.0 Token Introspection”，RFC 7662，IETF，2015 年。<https://www.rfc-editor.org/rfc/rfc7662>
- OWASP，“Microservices Security Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Microservices_Security_Cheat_Sheet.html>
- Microsoft，“Federated Identity pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/federated-identity>
