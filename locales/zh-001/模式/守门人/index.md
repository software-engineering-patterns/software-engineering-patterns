---
title: 守门人
slug: 守门人
category: cloud
kind: pattern
summary: 在你的受信任服务前面放置一个专用的、权限最小的主机，由它在传递每一个请求之前对其进行校验和净化，使一个被攻破的边缘无法直接触及你的密钥或数据。
aliases:
  - 守门人主机
  - 校验代理
  - Gatekeeper Host
  - Validating Broker
tags:
  - security
  - cloud
  - defense-in-depth
  - distributed-systems
related:
  - 代客密钥
  - api-网关
  - 网关卸载
  - 纵深防御
  - 最小权限原则
  - 零信任架构
  - 输入验证
  - 联合身份
---
# 守门人

## 概要

守门人是一个小的、单独部署的主机，位于客户端与那些持有你的敏感数据或凭据的服务之间。它接受每一个请求，检查并净化它，然后只把格式良好的、经过授权的请求通过一个私有通道转发给受信任的主机。守门人本身不持有任何存储密钥，也不包含任何业务逻辑，所以一个攻入它的攻击者几乎得不到什么。

## 别名

守门人主机（Gatekeeper host）、校验代理（validating broker）。Microsoft 最初的 *Cloud Design Patterns* 指南把受信任的一方描述为“受信任的主机”（trusted host），而把守门人描述为客户端与那个主机之间的一个“代理”（broker）。

## 意图

通过强制所有公共流量都经过一个经过加固的、权限最小的中间方，由它在任何格式错误的或未经授权的东西接近机密或数据之前就拒绝它们，来缩小那些最重要的服务的[攻击面](https://en.wikipedia.org/wiki/Attack_surface)。

## 问题

设想一家零售商的一个订单管理 API。它作为一个暴露在互联网上的 Web 应用程序运行，而同一个进程持有订单数据库的连接字符串、退款令牌的签名密钥，以及一个用于发票 PDF 的存储账户密钥。每一个请求都直接落在那个进程上。

现在出现了一个漏洞：JSON 库中的一个反序列化缺陷、文件下载端点中的一个路径遍历，或者一个日志辅助函数中的一个头注入缺陷。因为面向公众的代码与有特权的代码是同一个进程，一次利用就能一步把数据库凭据和存储密钥交到攻击者手中。没有第二道防线需要跨越。同样的事情也会以不那么戏剧化的问题发生：一个客户端发送了一个 200 MB 的主体或者深度嵌套的 JSON，而本应服务订单的进程把它的内存花在了解析垃圾上。

你可以不断地修补每一个端点，但结构上的问题仍然存在。与陌生人对话的组件，就是持有密钥的那个组件。

## 背景与制约因素

- **公共端点持续不断地受到攻击。** 任何面向互联网的进程每天都会看到格式错误的输入、扫描和利用尝试。
- **机密希望远离边缘。** 数据库凭据、签名密钥和存储密钥应当位于一个未经过滤的不受信任输入永远无法到达的进程中。
- **校验是重复的，并且很容易被忘记。** 大小限制、内容类型检查、模式检查以及头的卫生处理，对于许多端点来说都是一样的，而当每一个团队都手工编写它们时，它们就会被跳过。
- **每一跳都要耗费延迟和金钱。** 一个单独的主机会增加一次网络往返、又一次部署，以及又一个需要扩展的东西。
- **守门人现在是一个咽喉要道。** 如果它失败了或者跟不上，整个应用程序就不可用了。
- **在两个地方进行的校验会出现漂移。** 守门人与受信任的主机必须对一个有效的请求是什么样子达成一致，否则一方会拒绝另一方所接受的东西。

## 解决方案

把应用程序拆分为两个角色，在不同的主机上、以不同的权限运行。

- **守门人**：唯一拥有一个公共端点的组件。它终止客户端连接，对调用者进行认证（或者验证一个由身份提供者签发的令牌），校验请求的形态，强制执行大小和速率限制，剥离或重写那些客户端不应当控制的头，然后转发被清理过的请求。它无法访问存储，除了向受信任的主机认证它自己所需的东西之外不持有任何机密，也不包含任何业务逻辑。
- **受信任的主机**：持有数据访问和机密的服务。它只接受来自守门人的连接，通过一个内部网络或使用[双向 TLS](https://en.wikipedia.org/wiki/Mutual_authentication)，而从不直接接受来自客户端的连接。
- **私有通道**：两者之间的网络路径，用网络规则锁定，使其他任何东西都无法访问受信任的主机。
- **客户端**：外部的任何东西，无论是否受信任。

要点在于隔离。如果守门人被攻破了，攻击者所持有的是一个只能向受信任的主机发送守门人原本就被允许发送的那一小组请求的盒子。受信任的主机仍然会校验它自己的输入（这是[纵深防御](../纵深防御/)，而不是它的替代品），但它不再面对开放的互联网。

## 结构

```mermaid
flowchart LR
    C[Client] -->|HTTPS, untrusted| G[Gatekeeper<br/>validate, sanitize,<br/>authenticate]
    G -->|rejected| C
    G -->|private network, mTLS| T[Trusted host<br/>business logic]
    T --> DB[(Orders database)]
    T --> S[(Invoice storage)]
    KV[Secrets] -.-> T
```

客户端只会看到守门人。守门人要么以一个通用的错误拒绝一个请求，要么把它的一个规范化版本跨越私有通道转发出去。只有受信任的主机可以读取机密并访问数据存储。是网络规则，而不仅仅是代码，强制执行了受信任的主机只接受来自守门人的流量。

## 示例

下面的守门人使用 Web 标准的 `Request` 和 `Response` 类型（在 Node.js 18 及更高版本、Deno 和 Bun 中可用）。它处理一个退款端点：它针对一个允许列表检查方法和路径，限制主体的大小，校验 JSON 的形态，通过一个被注入的验证器验证调用者的令牌，并带着它自己的服务凭据转发一个被重新构建的请求。它从不盲目地转发客户端的头。

```typescript
type Route = {
  method: "GET" | "POST";
  pattern: RegExp;
  maxBodyBytes: number;
  validate?: (body: unknown) => string | null; // returns an error message or null
  requiredScope: string;
};

interface Caller { subject: string; scopes: readonly string[] }

interface GatekeeperConfig {
  trustedBaseUrl: string;                 // internal address, unreachable from the internet
  serviceToken: () => Promise<string>;    // short-lived credential for gatekeeper -> trusted host
  verifyCaller: (bearer: string) => Promise<Caller | null>;
  routes: readonly Route[];
  log: (event: Record<string, unknown>) => void;
}

const validateRefund = (body: unknown): string | null => {
  if (typeof body !== "object" || body === null) return "body must be an object";
  const { orderId, amountCents, reason } = body as Record<string, unknown>;
  if (typeof orderId !== "string" || !/^ord_[a-z0-9]{12}$/.test(orderId)) return "invalid orderId";
  if (!Number.isInteger(amountCents) || (amountCents as number) <= 0 || (amountCents as number) > 500_000) {
    return "amountCents out of range";
  }
  if (typeof reason !== "string" || reason.length > 500) return "invalid reason";
  return null;
};

export function createGatekeeper(config: GatekeeperConfig) {
  const reject = (status: number, requestId: string) =>
    new Response(JSON.stringify({ error: status === 401 ? "unauthorized" : "bad request", requestId }), {
      status,
      headers: { "content-type": "application/json" },
    });

  return async function handle(request: Request): Promise<Response> {
    const requestId = crypto.randomUUID();
    const url = new URL(request.url);
    const route = config.routes.find((r) => r.method === request.method && r.pattern.test(url.pathname));
    if (!route) return reject(404, requestId);

    const auth = request.headers.get("authorization") ?? "";
    const caller = auth.startsWith("Bearer ") ? await config.verifyCaller(auth.slice(7)) : null;
    if (!caller) return reject(401, requestId);
    if (!caller.scopes.includes(route.requiredScope)) return reject(403, requestId);

    let body: string | undefined;
    if (request.method === "POST") {
      if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return reject(415, requestId);
      const raw = await request.arrayBuffer();
      if (raw.byteLength > route.maxBodyBytes) return reject(413, requestId);
      let parsed: unknown;
      try {
        parsed = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(raw));
      } catch {
        return reject(400, requestId);
      }
      const problem = route.validate?.(parsed);
      if (problem) {
        config.log({ requestId, subject: caller.subject, rejected: problem });
        return reject(400, requestId);
      }
      body = JSON.stringify(parsed); // re-serialize: forward only what we parsed
    }

    // Build a fresh request. Client headers such as X-Forwarded-For or X-Internal-User are not copied.
    const upstream = await fetch(new URL(url.pathname + url.search, config.trustedBaseUrl), {
      method: request.method,
      body,
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${await config.serviceToken()}`,
        "x-request-id": requestId,
        "x-caller-subject": caller.subject,
      },
      signal: AbortSignal.timeout(5_000),
    });

    // Do not leak internal error details to the outside.
    if (upstream.status >= 500) return reject(502, requestId);
    return new Response(upstream.body, {
      status: upstream.status,
      headers: { "content-type": upstream.headers.get("content-type") ?? "application/json", "x-request-id": requestId },
    });
  };
}
```

为退款服务把它连接起来，看起来是这样的：

```typescript
declare function verifyJwt(token: string): Promise<Caller | null>;
declare function fetchManagedIdentityToken(audience: string): Promise<string>;

const gatekeeper = createGatekeeper({
  trustedBaseUrl: "https://orders.internal.example:8443",
  serviceToken: () => fetchManagedIdentityToken("api://orders-internal"),
  verifyCaller: verifyJwt,
  log: (event) => console.info(JSON.stringify(event)),
  routes: [
    { method: "GET", pattern: /^\/orders\/ord_[a-z0-9]{12}$/, maxBodyBytes: 0, requiredScope: "orders.read" },
    { method: "POST", pattern: /^\/refunds$/, maxBodyBytes: 4_096, validate: validateRefund, requiredScope: "refunds.write" },
  ],
});

// In Deno or Bun: Deno.serve(gatekeeper) or Bun.serve({ fetch: gatekeeper }).
```

有几个选择是有意为之的。路由表是一个允许列表，所以一个没有人注册过的端点是无法访问的。主体被解析后重新序列化，所以那些依赖于重复键或奇怪编码的花招无法在这趟旅程中存活下来。守门人用它自己的短期令牌向受信任的主机进行认证，而受信任的主机仍然会为 `x-caller-subject` 对这个操作进行授权，而它之所以能相信这个头，只是因为网络不允许其他任何人设置它。

## 何时使用

- 你的应用程序处理敏感数据或者持有高价值的机密（支付、健康、身份），并暴露在公共互联网上。
- 你必须满足一项要求把面向互联网的组件与数据存储隔离开来的合规或审计要求。
- 许多端点需要同样的校验和净化规则，而你希望在一个地方一致地应用它们。
- 你运行着一个分布式系统，在其中一个被攻破的边缘节点绝不能直接访问存储或密钥保险库。
- 你接受来自你无法控制的合作伙伴或设备的流量，并希望在它们与你的核心服务之间有一个经过加固的缓冲区。

## 何时不使用

- 位于一个私有网络上、只有一小群受信任用户的内部工具，在那里额外的一跳几乎带不来什么。
- 对延迟要求极高的路径，在那里一次额外的网络往返是不可接受的，而受信任的主机已经进行了彻底的校验。
- 当一个现有的[API 网关](../api-网关/)或 Web 应用防火墙已经强制执行了同样的规则，并且与你的机密隔离运行时。在它后面再添加一个守门人只会重复工作。
- 当客户端需要直接访问大型二进制对象时。用[代客密钥](../代客密钥/)给它们一个有范围、有时限的令牌，而不是让几个 GB 的数据流经一个校验器。
- 作为受信任主机之内校验的替代品。如果你很想因为“守门人会做这件事”而从受信任的主机中移除检查，你就已经失去了证明这个模式合理的那种纵深防御。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 机密和存储无法从公共边缘触及 | 额外的网络跳转给每一个请求增加了延迟 |
| 攻破守门人几乎得不到什么 | 又一个需要部署、打补丁、监控和扩展的服务 |
| 集中的、一致的请求校验和净化 | 除非以冗余的方式运行，否则是一个单点故障 |
| 格式错误的和过大的请求永远不会消耗受信任主机的资源 | 校验规则可能会与受信任主机的预期产生漂移 |
| 每一个外部请求都有一个清晰的审计点 | 团队可能会错误地把守门人当作唯一的防线 |

核心矛盾在于隔离与成本之间。你添加的每一种分离（单独的进程、单独的主机、单独的网络、单独的身份）都会让一次入侵更难升级，而每一种也都会增加延迟、运维负担，以及一个可能失败的组件。根据边缘被攻破会暴露什么来做出决定。如果答案是“支付数据库”，那就为隔离付费。如果是“一个只读的商品目录”，一个配置良好的网关很可能就足够了。

## 实现要点

- **在网络中而不仅仅在代码中强制执行隔离。** 把受信任的主机放在一个私有子网上或者一个私有端点后面，并只允许来自守门人的身份或地址范围的入站流量。否则，攻击者可以干脆绕过它。
- **以[最小权限原则](../最小权限原则/)运行守门人。** 没有存储密钥，没有数据库凭据，没有对配置的写访问权限。使用一个托管身份或者一个短期令牌来调用受信任的主机。
- **优先使用允许列表。** 注册你所接受的路由、方法、内容类型和字段。“坏”输入的拒绝列表会输给下一个编码花招。
- **重新构建请求，而不是转发它们。** 只复制你打算传递的那些头。剥离任何下游服务可能会将其解读为受信任的东西，例如身份头或转发头。
- **返回平淡无奇的错误。** 把内部的失败映射为带有一个关联 ID 的通用响应；在内部记录细节。
- **扩展并复制它。** 在一个负载均衡器后面运行好几个守门人实例，并像关注受信任主机的延迟一样密切地关注它的延迟。
- **让它保持轻量。** 一旦业务逻辑悄悄地进入守门人，它就需要数据访问，而隔离也就不复存在了。
- **用恶意的输入进行测试。** 用过大的主体、无效的 UTF-8、深度嵌套的 JSON 以及意外的方法对守门人进行模糊测试，并断言没有任何东西到达受信任的主机。

## 已知应用

- Microsoft 在 Azure 架构中心中记录了守门人模式，并用私有端点、虚拟网络规则和托管身份来实现网络一侧。
- 诸如 OWASP ModSecurity 核心规则集、AWS WAF 和 Azure Web 应用程序防火墙之类的 Web 应用防火墙，在应用程序前面执行守门人角色中请求检查的那一半。
- 许多支付系统把持卡人数据环境保持在一个单独的令牌化层后面，使只有一个小的、经过审计的组件能看到原始的卡号，这缩小了 PCI DSS（支付卡行业数据安全标准）评估的范围。

## 相关模式

- [代客密钥](../代客密钥/)：给客户端一个用于直接访问存储的、狭窄的、有时限的令牌；守门人则让它们完全远离存储。两者常常一起出现。
- [API 网关](../api-网关/)：一个用于路由、组合和横切关注点的通用单一入口；守门人更狭窄，并以它与机密的隔离来定义。
- [网关卸载](../网关卸载/)：为了方便而把诸如 TLS 和认证之类的共享关注点移到一个网关；守门人则为了安全而把校验移到一个单独的主机上。
- [纵深防御](../纵深防御/)：守门人所服务的原则；它增加了一层，而绝不能取代其他各层。
- [最小权限原则](../最小权限原则/)：守门人只持有它转发请求所需要的权限。
- [零信任架构](../零信任架构/)：把每一跳都视为不受信任的，这促使你也要对守门人到主机的通道进行认证。
- [输入验证](../输入验证/)：守门人代表受信任的主机所执行的核心活动。
- [联合身份](../联合身份/)：让守门人验证由一个外部身份提供者签发的令牌，而不是存储凭据。

## 参考文献与延伸阅读

- Microsoft，“Gatekeeper pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/gatekeeper>
- Alex Homer、John Sharp、Larry Brader、Masashi Narumoto 和 Trent Swanson，*Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*，Microsoft patterns & practices，2014 年。引入这个模式的原始目录。
- Microsoft，“Valet Key pattern”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/patterns/valet-key>
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，1975 年。最小权限以及相关设计原则的出处。
- Scott Rose、Oliver Borchert、Stu Mitchell 和 Sean Connelly，*Zero Trust Architecture*，NIST 特别出版物 800-207，2020 年。<https://csrc.nist.gov/pubs/sp/800/207/final>
- OWASP 基金会，“OWASP Top Ten”。<https://owasp.org/www-project-top-ten/>
- OWASP 基金会，“Input Validation Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html>
- Wikipedia，“Defense in depth (computing)”。<https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
