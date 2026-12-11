---
title: 客户端会话状态
slug: 客户端会话状态
category: enterprise-application
kind: pattern
summary: 把用户的会话状态保存在客户端，放在 cookie、URL、隐藏字段或令牌中，并随每一个请求发送回来，使服务器保持无状态。
aliases:
  - Cookie 会话
  - 无状态会话
  - Cookie Session
  - Stateless Session
tags:
  - poeaa
  - session-state
  - web
  - scalability
  - security
related:
  - 服务器会话状态
  - 数据库会话状态
  - 访问令牌
  - 数据传输对象
  - 无共享架构
  - 备忘录模式
  - 乐观离线锁
---
# 客户端会话状态

## 概要

客户端会话状态把一位用户正在进行的交互的数据存储在客户端，并让客户端随每一个请求把它发送回来。服务器读取状态，完成它的工作，并交回一份更新后的副本，在两次请求之间什么也不持有。因为没有任何服务器实例会记住任何东西，任何一个实例都可以服务于任何一个请求，这让扩展和故障转移变得简单。代价是你必须保护那些你不再掌控的数据，让它保持小巧，并为在每一个请求上移动它付出代价。

## 别名

Cookie 会话（cookie session）、无状态会话（stateless session）。框架常常以实现而不是以模式来命名：Rails 把它的默认存储称为 `CookieStore`，而 Express 有一个 `cookie-session` 中间件。

## 意图

通过把按用户的会话状态移到客户端，让服务器摆脱这种状态，使请求可以由任何服务器处理，并且在一台服务器重启时什么也不会丢失。

## 问题

HTTP 是一个[无状态协议](https://en.wikipedia.org/wiki/Stateless_protocol)：每一个请求都是独立的。然而大多数应用程序都有一个[会话](https://en.wikipedia.org/wiki/Session_(computer_science))，即一段多步骤的对话，其中后面的步骤依赖于前面的步骤。

考虑一个汽车保险报价向导。第一步收集驾驶员的年龄和邮政编码，第二步收集车辆信息，第三步收集保障选项，第四步显示价格。每一步都需要前面那些步骤的回答。你在一个负载均衡器之后的十二个容器上运行这个网站，负载均衡器自由地轮转流量，而平台团队在部署期间每天要替换容器好几次。

如果你把向导的回答保存在服务了第一步的那个容器的内存中，用户在第二步的请求可能会落到一个从未听说过这些回答的不同容器上。你可以把每一位用户固定到一个容器上，但那样的话，每一次部署都会丢弃进行中的报价，而负载均衡器也无法再均匀地分配流量。你可以把回答写入一个数据库，但现在一位在第一步之后就放弃了表单的匿名访客会留下一行数据，而你需要一个清理作业来处理数百万个半途而废的报价。这些数据很小，并且属于这一位用户。为什么不让用户自己携带它呢？

## 背景与制约因素

- **无状态可以扩展。** 一个不持有会话数据的服务器可以被增加、移除或重启，而没有任何人察觉。
- **客户端是不可信的。** 任何你发送给浏览器的东西，都可以被读取、复制、重放和编辑。
- **带宽不是免费的。** 会话数据在每一个请求上传输，常常也包括那些对图片和脚本的、并不需要它的请求。
- **客户端的存储是有限的。** 浏览器只被要求支持每个 cookie 大约 4 KB，而 URL 也有实际的长度限制。
- **被放弃的会话不应当有任何代价。** 用户总是在关闭标签页；为他们的残留物所准备的服务器端存储必须被清理。
- **撤销很重要。** 有时你需要立即结束一个会话，例如在修改密码之后。

## 解决方案

序列化会话状态，保护它，并把它交给客户端。在每一个请求上，客户端把它返回，服务器校验并解码它，使用它，并在它发生了变化时返回一份新的副本。

Fowler 列出了三种数据载体：URL 参数、隐藏的表单字段以及 [HTTP cookie](https://en.wikipedia.org/wiki/HTTP_cookie)。现代应用程序又增加了头中的持有者令牌以及由客户端代码读取的浏览器存储。对于浏览器会话来说，cookie 是最常见的选择，因为浏览器会自动返回它们。

参与者有：

- **会话状态**：一份小巧的、可序列化的对话记录，常常是一个为此目的而塑造的[数据传输对象](../数据传输对象/)。
- **编解码器**：序列化状态，增加完整性保护（一个[基于哈希的消息认证码（HMAC）](https://en.wikipedia.org/wiki/HMAC)或者一个认证加密算法），可选地对它进行加密，并增加一个过期时间和一个格式版本。
- **载体**：移动它的 cookie、头、URL 参数或表单字段。
- **服务器处理器**：在进入时进行解码和校验，在出去时重新编码，并把一个缺失的或无效的状态视为“开始一个新的会话”。

完整性保护不是可选的。没有它的话，一位用户就可以编辑他们自己的 cookie 中的价格。如果状态中包含任何用户不应当读到的东西，还要对它进行加密。

## 结构

```mermaid
sequenceDiagram
    participant B as Browser
    participant LB as Load balancer
    participant S1 as Server A
    participant S2 as Server B
    B->>LB: POST /quote/step-1 (no state)
    LB->>S1: forward
    S1-->>B: 200, Set-Cookie: quote=sealed(state v1)
    B->>LB: POST /quote/step-2, Cookie: quote=sealed(v1)
    LB->>S2: forward (any server works)
    S2->>S2: verify, decrypt, update
    S2-->>B: 200, Set-Cookie: quote=sealed(state v2)
```

服务器 A 创建状态，并把它封装到一个 cookie 中。下一个请求落到了服务器 B 上，它从未见过这位用户。这并不重要：状态随请求一起到达，服务器 B 用共享的密钥校验它，更新它，并封装出一个新的版本。没有任何服务器在两次请求之间存储任何东西。

## 示例

这个编解码器用 AES-256-GCM 封装会话状态，这是一种同时提供机密性和篡改检测的认证加密算法。它增加了一个过期时间和一个版本字段，使旧的 cookie 可以在格式变化之后被拒绝。

```typescript
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

interface Envelope<T> {
  v: number;   // format version
  exp: number; // expiry, epoch milliseconds
  data: T;
}

export class SessionCodec<T> {
  private static readonly MAX_COOKIE_BYTES = 4_000;

  constructor(
    private readonly key: Buffer, // 32 bytes, shared by every server instance
    private readonly version: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {
    if (key.length !== 32) throw new Error("AES-256-GCM needs a 32-byte key");
  }

  seal(data: T): string {
    const envelope: Envelope<T> = { v: this.version, exp: this.now() + this.ttlMs, data };
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.key, iv);
    const body = Buffer.concat([cipher.update(JSON.stringify(envelope), "utf8"), cipher.final()]);
    const token = Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
    if (token.length > SessionCodec.MAX_COOKIE_BYTES) {
      throw new Error(`Session state too large: ${token.length} bytes`);
    }
    return token;
  }

  open(token: string | undefined): T | undefined {
    if (!token) return undefined;
    try {
      const raw = Buffer.from(token, "base64url");
      const iv = raw.subarray(0, 12);
      const tag = raw.subarray(12, 28);
      const decipher = createDecipheriv("aes-256-gcm", this.key, iv);
      decipher.setAuthTag(tag);
      const json = Buffer.concat([decipher.update(raw.subarray(28)), decipher.final()]).toString("utf8");
      const envelope = JSON.parse(json) as Envelope<T>;
      if (envelope.v !== this.version || envelope.exp < this.now()) return undefined;
      return envelope.data;
    } catch {
      return undefined; // tampered, truncated, or sealed with another key
    }
  }
}
```

报价向导把它的回答保存在封装好的 cookie 中。处理器从不信任来自客户端的价格；它只存储输入，并在服务器上重新计算价格。

```typescript
interface QuoteState {
  driverAge?: number;
  postalCode?: string;
  vehicle?: { make: string; model: string; year: number };
  coverage?: "liability" | "comprehensive";
}

const codec = new SessionCodec<QuoteState>(
  Buffer.from(process.env.QUOTE_SESSION_KEY ?? "", "base64"),
  2,              // bump when QuoteState changes shape
  30 * 60 * 1000, // 30 minutes
);

function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.get("cookie") ?? "";
  for (const part of header.split(";")) {
    const [key, ...rest] = part.trim().split("=");
    if (key === name) return rest.join("=");
  }
  return undefined;
}

function redirectWithState(location: URL, state: QuoteState): Response {
  const headers = new Headers({ location: location.toString() });
  headers.append(
    "set-cookie",
    `quote=${codec.seal(state)}; Path=/quote; HttpOnly; Secure; SameSite=Lax; Max-Age=1800`,
  );
  return new Response(null, { status: 303, headers });
}

export async function handleVehicleStep(request: Request): Promise<Response> {
  const state = codec.open(readCookie(request, "quote"));
  if (!state?.driverAge || !state.postalCode) {
    return Response.redirect(new URL("/quote/driver", request.url), 303); // start over
  }

  const form = await request.formData();
  const year = Number(form.get("year"));
  if (!Number.isInteger(year) || year < 1980) {
    return new Response("Invalid vehicle year", { status: 400 });
  }

  const next: QuoteState = {
    ...state,
    vehicle: { make: String(form.get("make")), model: String(form.get("model")), year },
  };
  return redirectWithState(new URL("/quote/coverage", request.url), next);
}
```

`HttpOnly` 防止客户端脚本读取这个 cookie，`Secure` 防止它通过普通的 HTTP 传输，而 `SameSite=Lax` 降低了[跨站请求伪造](https://en.wikipedia.org/wiki/Cross-site_request_forgery)的风险。`Path` 把这个 cookie 限制在向导的 URL 上，所以它不会搭上每一个图片请求的便车。

## 何时使用

- 会话数据很小：几个标识符、表单回答、偏好设置，或者一个小小的购物车。
- 你运行着许多可互换的服务器实例，并希望避免粘性会话或一个共享的会话存储。
- 许多会话是匿名的、短暂的，而被放弃的会话不应当让你付出任何代价。
- 这些数据只涉及这一位用户，不需要被其他用户或后台流程看到。
- 你希望部署和服务器崩溃不会影响进行中的会话。

## 何时不使用

- 状态很大（一个带有完整商品详情的大购物车、一份草稿文档）。它会超出 cookie 的限制，或者拖慢每一个请求。
- 你必须能够立即撤销一个会话。一个封装好的 cookie 在过期之前一直有效，除非你增加一个服务器端的拒绝列表，而这又会把服务器状态带回来。
- 数据敏感到出于监管或策略的原因，你根本不希望它出现在设备上，即使是加密的。
- 好几台设备或浏览器标签页必须共享并更新同一个会话。每一个客户端持有它自己的副本，而最后写入的那一个获胜。
- 系统的其他部分需要读取会话，例如一位客服人员查看一位客户的购物车；使用[数据库会话状态](../数据库会话状态/)。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 服务器什么也不持有，所以任何实例都可以服务于任何请求 | 数据必须被签名（并且通常要被加密），因为客户端是不可信的 |
| 能在服务器重启和部署中幸存下来 | 大小是有限的，而负载在每一个请求上传输 |
| 被放弃的会话没有任何代价，也不需要清理 | 在过期之前进行撤销需要额外的服务器端状态 |
| 不需要运行、扩展或备份会话存储 | 必须规划密钥轮换和格式版本管理 |
| 自然地跨越区域和集群工作 | 并发的标签页可能会覆盖彼此的修改 |

核心矛盾在于服务器的简单性与信任之间。把状态移到客户端，消除了一整个基础设施层级，并让水平扩展变得轻而易举，但它默认把你的数据交给了一个对手。每一项好处都只在你的密码学和大小纪律成立的情况下才成立。如果你发现自己在增加一个拒绝列表、一个“真实”值的服务器端缓存，或者为了塞进 4 KB 而使用压缩技巧，这个模式就是在告诉你，状态属于服务器。

## 实现要点

- **要封装，而不仅仅是编码。** Base64 不是保护。使用一个认证加密算法，或者至少使用一个 HMAC，并且如果你自己校验签名，就以恒定时间来比较它们。
- **存储输入，重新计算输出。** 把用户的回答和标识符保存在状态中；在服务器上重新计算价格、权限和总额。
- **为密钥轮换做好规划。** 接受一个用于打开的密钥列表，而只使用最新的密钥进行封装，使你可以在不让所有人退出登录的情况下轮换密钥。
- **为格式标注版本。** 一个版本字段让你可以拒绝或迁移由旧版本写入的状态。
- **在两边都设置过期。** cookie 的 `Max-Age` 控制浏览器；嵌入的 `exp` 控制服务器，而服务器绝不能信任浏览器会删除任何东西。
- **留意重放。** 一个封装好的 cookie 可以被复制和重放。如果重放一个旧的状态是有害的（例如一次性的折扣），就在服务器端保留一份已消费值的小记录。
- **限定 cookie 的范围。** 使用 `Path` 和 `Domain`，让它不出现在不需要它的请求上。
- **不要把它与访问令牌相混淆。** 一个[访问令牌](../访问令牌/)证明调用者是谁以及它可以做什么。客户端会话状态携带的是对话。它们可以在同一个 cookie 或令牌中传输，但要把它们视为具有不同生命周期的不同关注点。

## 已知应用

- Ruby on Rails 把 `ActionDispatch::Session::CookieStore` 作为它的默认会话存储；它对会话进行加密和签名，并放入一个 cookie 中。
- Express 的 `cookie-session` 中间件把整个会话存储在一个签名的 cookie 中。
- ASP.NET Web Forms 使用 ViewState，这是一个在回发之间携带页面状态的隐藏表单字段。
- 单页应用程序通常把向导和过滤器的状态保存在 URL 查询字符串中，这也让它可以被加入书签。

## 相关模式

- [服务器会话状态](../服务器会话状态/)：把状态保存在服务器内存或一个会话存储中，只给客户端一个标识符。
- [数据库会话状态](../数据库会话状态/)：把状态作为数据行存储在应用程序数据库中，对系统的其余部分可见。
- [访问令牌](../访问令牌/)：一种由客户端持有、用于身份和授权的凭据，常常用同样的签名技术来实现。
- [数据传输对象](../数据传输对象/)：客户端所携带状态的一种便利的、可序列化的形态。
- [无共享架构](../无共享架构/)：客户端会话状态在 Web 层上让其变得容易实现的那种架构。
- [备忘录模式](../备忘录模式/)：在对象层面上的一个类似思想，交出一个捕获的状态以供以后恢复，而不暴露内部细节。
- [乐观离线锁](../乐观离线锁/)：在客户端的状态中携带一个版本号，以检测相互冲突的业务事务。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 6 章，“Session State”，以及第 17 章，“Session State Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Client Session State”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/clientSessionState.html>
- Adam Barth，“HTTP State Management Mechanism”，RFC 6265，IETF，2011 年。<https://www.rfc-editor.org/rfc/rfc6265>
- OWASP，“Session Management Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Ruby on Rails API 文档，“ActionDispatch::Session::CookieStore”。<https://api.rubyonrails.org/classes/ActionDispatch/Session/CookieStore.html>
- Express 文档，“cookie-session middleware”。<https://expressjs.com/en/resources/middleware/cookie-session.html>
- MDN Web Docs，“Using HTTP cookies”。<https://developer.mozilla.org/en-US/docs/Web/HTTP/Guides/Cookies>
- Wikipedia，“Session (computer science)”。<https://en.wikipedia.org/wiki/Session_(computer_science)>
