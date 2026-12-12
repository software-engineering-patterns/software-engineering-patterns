---
title: 双向 TLS
slug: 双向-tls
category: security
kind: pattern
summary: 让一个 TLS 连接的两端都出示并验证 X.509 证书，使服务器在读取请求的任何一个字节之前就知道是哪一个工作负载在调用。
aliases:
  - mTLS
  - 双向 TLS
  - TLS 客户端认证
  - 相互认证
  - Two-Way TLS
  - TLS Client Authentication
  - Mutual Authentication
tags:
  - authentication
  - transport-security
  - zero-trust
  - service-to-service
related:
  - 零信任架构
  - 服务网格
  - 边车模式
  - api-密钥
  - 访问令牌
  - 密钥管理
  - 网关卸载
  - 最小权限原则
---
# 双向 TLS

## 概要

在普通的[传输层安全](https://en.wikipedia.org/wiki/Transport_Layer_Security)（TLS）中，只有服务器用一个证书证明它的身份。在双向 TLS（mTLS）中，客户端也会出示一个证书，并在握手期间证明它持有对应的私钥。然后服务器就可以根据一个密码学身份对发起调用的工作负载进行身份验证和授权，而没有任何共享秘密在线路上传输。

## 别名

mTLS、双向 TLS（two-way TLS）、TLS 客户端认证、客户端证书认证。它是[相互认证](https://en.wikipedia.org/wiki/Mutual_authentication)的一个特例。

## 意图

用永远不会离开其所有者的密钥对一个连接的双方进行身份验证，使只有已知的工作负载可以彼此交谈，而用于授权的身份被绑定到加密通道本身之上。

## 问题

你的支付服务和其他四十个服务一起运行在一个集群中。如今，它信任任何到达内部网络的请求，因为“只有我们的服务能够访问它”。然后，一个营销分析容器中的漏洞让一个攻击者在集群内部获得了一个 shell。从那里，攻击者直接调用了支付服务的内部退款端点。没有任何东西能阻止攻击者，因为网络是唯一的检查。

你尝试在服务之间添加共享的 API 密钥。现在环境变量中有了数百个长期的秘密，每一个持有某个密钥的服务都可以冒充那个密钥的所有者，密钥很少被轮换，因为轮换意味着协调一致的重新部署，而一个从日志中捕获的密钥可以在任何地方使用。对于“这究竟是哪一个工作负载？”，你仍然没有一个有力的答案。

你想要的是让每一个工作负载都有它自己的身份，用一个它永远不会发送到任何地方的私钥来证明，自动轮换，并在每一个连接上被检查。

## 背景与制约因素

- **网络不是一个信任边界。** 在一个工作负载被攻陷之后进行横向移动，是真实泄露中的常见路径。[零信任架构](../零信任架构/)假定攻击者已经在内部了。
- **不记名秘密可以被重放。** 一个在每一个请求上都被发送的令牌或密钥，可能会在传输中、从日志中或者从内存转储中被盗，然后在别处被使用。
- **加密本来就是需要的。** 服务之间的流量携带着个人数据和支付数据，所以你无论如何都要部署 TLS。
- **证书会过期，必须轮换。** 短的生命周期限制了一个被盗密钥造成的损害，但要求完全自动化的签发和重新加载。
- **运营一个 PKI 很难。** 一个[公钥基础设施](https://en.wikipedia.org/wiki/Public_key_infrastructure)需要一个受保护的根、签发、撤销或短生命周期，以及监控。
- **有些跳转会打断端到端的 TLS。** 终结 TLS 的负载均衡器和网关能看到客户端证书；而它们后面的服务看不到，除非身份被安全地转发。

## 解决方案

给每一个工作负载一个由一个你所控制的私有[证书颁发机构](https://en.wikipedia.org/wiki/Certificate_authority)（CA）签发的 [X.509](https://en.wikipedia.org/wiki/X.509) 证书。证书指明了工作负载，例如在主体备用名称中使用一个 SPIFFE ID，比如 `spiffe://prod.example.com/ns/payments/sa/refund-worker`。把每一个服务器配置为请求一个客户端证书，拒绝证书无法链接到你的 CA 的连接，然后根据对端证书中的身份对它进行授权。把每一个客户端配置为出示它的证书，并以通常的方式验证服务器的证书。

在 TLS 1.3 握手（RFC 8446）期间，服务器发送一个 CertificateRequest；客户端回复它的证书以及一个 CertificateVerify 消息，即用它的私钥对握手记录做出的一个签名。那个签名证明了对这个特定连接的密钥的持有，所以单独一个被捕获的证书是毫无用处的。

参与者有：

- **证书颁发机构**：在验证了工作负载的身份之后（通过诸如 Kubernetes 服务账户之类的平台证明）签发短期的工作负载证书。
- **工作负载身份代理**：获取、续期证书和密钥并把它们交付给工作负载，使私钥在本地生成，而永远不会被到处复制。
- **客户端工作负载**：出示它的证书，并验证服务器的证书。
- **服务器工作负载**：要求一个客户端证书，验证证书链，提取身份，并应用一个授权策略。
- **授权策略**：遵循[最小权限原则](../最小权限原则/)，把客户端身份映射到它们可以调用的东西上。

mTLS 回答的是“这是哪一个工作负载？”。它本身并不回答“代表的是哪一个用户？”。为此，要在 mTLS 通道之内携带一个[访问令牌](../访问令牌/)。RFC 8705 更进一步，把 OAuth 访问令牌绑定到客户端证书上，使一个被盗的令牌在没有对应私钥的情况下无法使用。

## 结构

```mermaid
sequenceDiagram
    participant CA as Internal CA
    participant Agent as Identity agent
    participant Client as refund-worker
    participant Server as payments-api
    Agent->>CA: attest workload, request certificate
    CA-->>Agent: short-lived certificate (24 h)
    Agent-->>Client: certificate and key
    Client->>Server: ClientHello
    Server-->>Client: server certificate, CertificateRequest
    Client->>Server: client certificate, CertificateVerify (signature)
    Server->>Server: verify chain to CA, extract SPIFFE ID, check policy
    Client->>Server: POST /refunds (encrypted)
    Server-->>Client: 201 or 403
```

一个身份代理从内部 CA 为每一个工作负载获取一个短期证书。当退款工作者进行连接时，双方交换证书，并在握手之内证明对密钥的持有。支付 API 验证客户端的证书链，从证书中读取工作负载身份，然后才决定这个身份是否可以调用这个端点。

## 示例

这个 TypeScript 服务器要求来自内部 CA 的客户端证书，把证书中的 SPIFFE ID 映射到按路由的允许列表，并在身份代理轮换证书时从磁盘重新加载它们。

```typescript
import { readFileSync, watch } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:https";
import type { TLSSocket } from "node:tls";

const CERT_DIR = "/var/run/identity";

function tlsMaterial() {
  return {
    key: readFileSync(`${CERT_DIR}/svc.key`),
    cert: readFileSync(`${CERT_DIR}/svc.crt`),
    ca: readFileSync(`${CERT_DIR}/bundle.crt`), // internal CA only, not public roots
  };
}

// Which workload identities may call which routes.
const POLICY: Record<string, readonly string[]> = {
  "POST /v1/refunds": ["spiffe://prod.example.com/ns/payments/sa/refund-worker"],
  "GET /v1/payments": [
    "spiffe://prod.example.com/ns/payments/sa/refund-worker",
    "spiffe://prod.example.com/ns/orders/sa/checkout",
  ],
};

function peerIdentity(req: IncomingMessage): string | null {
  const socket = req.socket as TLSSocket;
  if (!socket.authorized) return null;
  const san = socket.getPeerCertificate().subjectaltname ?? "";
  const uris = san.split(", ").filter((entry) => entry.startsWith("URI:spiffe://"));
  return uris.length === 1 ? uris[0].slice("URI:".length) : null; // exactly one identity
}

function handle(req: IncomingMessage, res: ServerResponse) {
  const caller = peerIdentity(req);
  const route = `${req.method} ${req.url?.split("?")[0]}`;
  const allowed = POLICY[route];

  if (!caller) {
    res.writeHead(401).end();
    return;
  }
  if (!allowed?.includes(caller)) {
    console.warn(JSON.stringify({ event: "authz.denied", caller, route }));
    res.writeHead(403).end();
    return;
  }
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify({ ok: true, caller }));
}

const server = createServer(
  {
    ...tlsMaterial(),
    requestCert: true,         // ask every client for a certificate
    rejectUnauthorized: true,  // fail the handshake if it does not chain to our CA
    minVersion: "TLSv1.3",
  },
  handle,
);

// Certificates live for hours; pick up renewed files without restarting.
let reloadTimer: NodeJS.Timeout | undefined;
watch(CERT_DIR, () => {
  clearTimeout(reloadTimer);
  reloadTimer = setTimeout(() => server.setSecureContext(tlsMaterial()), 500);
});

server.listen(8443);
```

调用方通过一个代理出示它自己的证书，并根据同一个内部 CA 包验证服务器。固定 `servername` 让主机名验证变得明确。

```typescript
import { Agent, request } from "node:https";
import { readFileSync } from "node:fs";

const agent = new Agent({
  key: readFileSync("/var/run/identity/svc.key"),
  cert: readFileSync("/var/run/identity/svc.crt"),
  ca: readFileSync("/var/run/identity/bundle.crt"),
  minVersion: "TLSv1.3",
  keepAlive: true,
});

export function requestRefund(paymentId: string, amountCents: number): Promise<number> {
  const body = JSON.stringify({ paymentId, amountCents });
  return new Promise((resolve, reject) => {
    const req = request(
      {
        host: "payments-api.payments.svc",
        servername: "payments-api.payments.svc",
        port: 8443,
        path: "/v1/refunds",
        method: "POST",
        agent,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) },
      },
      (res) => {
        res.resume();
        res.on("end", () => resolve(res.statusCode ?? 0));
      },
    );
    req.on("error", reject);
    req.end(body);
  });
}
```

有两个选择很重要。服务器只信任内部 CA 包，永远不信任公共 Web 根证书；否则任何拥有一个来自公共 CA 的证书的人都可以连接。而授权使用的是来自主体备用名称的完整工作负载身份，而不是通用名称，后者在这一用途上是有歧义的并且已被弃用。在生产环境中，一个长期存在的客户端代理在它的证书轮换时也需要被重建；一个[服务网格](../服务网格/)边车把这个问题完全从应用程序代码中移除了。

## 何时使用

- 一个平台内部的服务到服务流量，在那里你希望每一跳都有工作负载身份和加密，作为零信任态势的一部分。
- 合作伙伴可以管理证书的企业到企业 API，例如开放银行和支付网络。
- 在制造或注册时收到一个证书的现场设备（物联网传感器、销售点终端）。
- 需要发送者约束令牌的 OAuth 部署，使用 RFC 8705 把令牌绑定到一个客户端证书上。
- 与支持基于证书的客户端身份验证的数据库、消息代理和缓存之间的连接。

## 何时不使用

- 对于有着普通用户的基于浏览器的应用程序。浏览器中的客户端证书可用性很差；改为使用带有[多因素认证](../多因素认证/)的会话。
- 对于有着许多小的、独立的、无法运行证书生命周期工具的使用者的公共 API。[API 密钥](../api-密钥/)或 OAuth 客户端凭据要容易采用得多。
- 当你没有用于签发和轮换的自动化时。手工管理的、生命周期为一年的证书会在过期时造成服务中断，并且在被盗时提供的保护很弱。
- 当调用代表最终用户行事时，作为唯一的授权层。mTLS 标识的是发起调用的服务，而不是人；要添加携带用户上下文的令牌。
- 当 TLS 在一个你无法配置为安全地验证并转发客户端身份的中间方处被终结时。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 持有证明：一个被盗的证书在没有私钥的情况下毫无用处 | 需要一个 PKI：CA 保护、签发、轮换、信任包分发 |
| 没有在线路上发送或存储在配置中的共享秘密 | 证书过期是服务中断的一个经典原因 |
| 在一种机制中同时实现加密和身份验证 | 调试握手失败比读懂一个 401 更难 |
| 在任何请求字节到达应用程序代码之前就检查了身份 | 除非仔细配置，否则终结 TLS 的代理会打断端到端的身份 |
| 短期证书限制了密钥被盗的影响范围 | 标识的是工作负载，而不是用户；仍然需要令牌来携带用户上下文 |

核心矛盾在于强度与运维负担之间。mTLS 给了你差不多是现有最强的实用服务身份，但前提是证书是短期的并且被自动轮换，而那种自动化是一个需要构建或采用的真实系统。在没有它的情况下采用 mTLS 的团队，最终会得到像密码一样被到处复制的长期证书，这让他们付出了一个 PKI 的代价，却只得到了一个 API 密钥的安全性。如果你无法实现自动化，就从一个网格或者一个替你完成这件事的平台身份系统开始。

## 实现要点

- **自动化生命周期。** 使用一个工作负载身份系统，例如 SPIFFE/SPIRE、cert-manager，或者一个服务网格内置的 CA。目标是以小时或天来计量的证书生命周期。
- **使用一个专用的信任包。** 对于客户端证书，只信任你的内部 CA（及其轮换后继者）。在 CA 轮换期间同时发布旧的和新的根证书。
- **根据主体备用名称进行授权。** 精确匹配 URI 或 DNS SAN。拒绝带有零个或多个工作负载身份的证书。
- **有意地处理终结。** 如果一个网关终结了 mTLS，就让它在一个它在每一个请求上都会覆盖的头部中转发经过验证的身份，并让后端只接受来自网关的那个头部，理想情况下通过另一个 mTLS 跳转。这是[网关卸载](../网关卸载/)的一种形式。
- **保护私钥。** 在工作负载上生成它们，把它们保存在内存或一个 tmpfs 卷中，并且永远不要把它们放进镜像或 Git 中。长期的 CA 密钥属于一个硬件安全模块，通过[密钥管理](../密钥管理/)进行管理。
- **留意过期。** 把每一个证书的剩余生命周期导出为一个指标，并在它归零之前很久就发出告警。
- **测试失败路径。** 集成测试应当证明，没有证书、一个过期的证书、一个来自另一个 CA 的证书以及一个有效但未经授权的身份都会被拒绝。

## 已知应用

- Istio 和 Linkerd 会在网格中的工作负载之间自动启用 mTLS，通过它们自己的 CA 签发和轮换工作负载证书。
- SPIFFE 定义了一种标准的工作负载身份格式（SPIFFE ID 和 SVID），而 SPIRE 是它的参考实现。
- Envoy 代理支持客户端证书验证、SAN 匹配，以及把客户端证书细节转发给上游。
- Amazon API Gateway 和 Azure API Management 支持在公共 API 上使用双向 TLS 进行客户端身份验证。
- Kubernetes 本身使用客户端证书对 kubelet 和管理员向 API 服务器进行身份验证。

## 相关模式

- [零信任架构](../零信任架构/)：更广泛的模型；mTLS 是它进行工作负载身份验证的通常机制。
- [服务网格](../服务网格/)：把 mTLS、证书轮换和基于身份的策略移出应用程序代码。
- [边车模式](../边车模式/)：一个网格用来在每一个工作负载旁边终结和发起 mTLS 的部署形态。
- [API 密钥](../api-密钥/)：一种更简单的、没有持有证明的不记名凭据；适合公共使用者，对于内部信任则较弱。
- [访问令牌](../访问令牌/)：通过一个 mTLS 通道携带用户和范围上下文，可以按照 RFC 8705 绑定到证书上。
- [网关卸载](../网关卸载/)：在边缘终结客户端 mTLS 并转发经过验证的身份。
- [密钥管理](../密钥管理/)：保护 CA 密钥以及你无法避免的少数长期私钥。
- [最小权限原则](../最小权限原则/)：策略把每一个身份映射到最窄的一组路由上的原因。

## 参考文献与延伸阅读

- B. Campbell、J. Bradley、N. Sakimura 和 T. Lodderstedt，“OAuth 2.0 Mutual-TLS Client Authentication and Certificate-Bound Access Tokens”，RFC 8705，IETF，2020 年。<https://www.rfc-editor.org/rfc/rfc8705>
- E. Rescorla，“The Transport Layer Security (TLS) Protocol Version 1.3”，RFC 8446，IETF，2018 年。<https://www.rfc-editor.org/rfc/rfc8446>
- D. Cooper 等，“Internet X.509 Public Key Infrastructure Certificate and Certificate Revocation List (CRL) Profile”，RFC 5280，IETF，2008 年。<https://www.rfc-editor.org/rfc/rfc5280>
- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，*Zero Trust Architecture*，NIST SP 800-207，2020 年。<https://doi.org/10.6028/NIST.SP.800-207>
- SPIFFE 项目，“SPIFFE Overview”。<https://spiffe.io/docs/latest/spiffe-about/overview/>
- Istio 文档，“Security”概念。<https://istio.io/latest/docs/concepts/security/>
- OWASP Cheat Sheet Series，“Transport Layer Security Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Transport_Layer_Security_Cheat_Sheet.html>
- Amazon Web Services，“Mutual TLS authentication for REST APIs in API Gateway”。<https://docs.aws.amazon.com/apigateway/latest/developerguide/rest-api-mutual-tls.html>
- Envoy 文档，“TLS”架构概述。<https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/security/ssl>
- Wikipedia，“Mutual authentication”。<https://en.wikipedia.org/wiki/Mutual_authentication>
