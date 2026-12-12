---
title: 服务器会话状态
slug: 服务器会话状态
category: enterprise-application
kind: pattern
summary: 把用户的会话状态保存在服务器上，作为一个序列化的对象，通过客户端随每一个请求发送的会话标识符来找到它。
aliases:
  - 服务器端会话
  - HTTP 会话
  - Server-Side Session
  - HTTP Session
tags:
  - poeaa
  - session-state
  - web
  - security
related:
  - 客户端会话状态
  - 数据库会话状态
  - 序列化大对象
  - 访问令牌
  - 旁路缓存
  - 无共享架构
  - 工作单元
---
# 服务器会话状态

## 概要

服务器会话状态把一位用户的对话数据保存在服务器上，只给客户端一个不透明的会话标识符，通常放在一个 cookie 中。在每一个请求上，服务器查找这个标识符，加载会话对象，让应用程序使用它，然后再次保存它。客户端几乎什么也不携带，并且无法篡改它看不见的东西，但服务器现在要负责存储、过期，以及有多少台机器能够访问这份存储的问题。

## 别名

服务器端会话（server-side session）、HTTP 会话（HTTP session）。大多数 Web 框架以“会话”的名义开箱即用地提供它（Java servlet 中的 `HttpSession`、PHP 中的 `$_SESSION`、Django 中的 `request.session`）。

## 意图

把会话状态保存在一个以标识符为键的服务器端存储中，使状态可以很大、保持机密，并且编程起来很简单，而客户端只持有一个引用。

## 问题

一家网上杂货店让购物者在一次长时间的访问中装满一个购物篮。购物篮中有几十件商品，带有所选的替代品、一个被保留 20 分钟的已选配送时段、已应用的优惠码，以及一个取决于会员价格的累计总额。购物者期望购物篮能在页面刷新之后保留下来，并且无论由哪一台服务器处理，都会出现在下一个请求中。

像[客户端会话状态](../客户端会话状态/)那样把这一切都放在一个 cookie 中，很快就会超出浏览器为每个 cookie 保证的大约 4 KB，会让整个购物篮随每一个图片请求一起传输，并且会把会员价格的细节和时段预留 ID 暴露给任何查看自己 cookie 的人。签名有助于防止篡改，但对大小无能为力，而加密也无法让一个 30 KB 的 cookie 塞得进去。

然而购物篮也不完全是业务数据。在结账之前，公司里没有任何其他东西需要看到它，而大多数购物篮都会被放弃。把每一个购物篮都写入订单数据表，连同它们的约束和报表，是大材小用。你想要的是为每一位购物者在服务器上准备一块私人的草稿区，并且它会自行消失。

## 背景与制约因素

- **会话数据可能很大、很丰富。** 在用户工作时，对象图、列表和缓存的查找结果都是很自然的保存内容。
- **机密性偏向于服务器。** 从不离开服务器的数据无法被客户端读取或编辑。
- **编程的简单性很重要。** 开发者想要的是 `session.cart.add(item)`，而不是一个编解码器和一份大小预算。
- **服务器来来去去。** 实例会在部署期间重启、扩展和被替换。
- **内存是有限的。** 每一个活跃的会话和每一个被放弃的会话在过期之前都会占用空间。
- **负载均衡器偏爱自由。** 当任何实例都可以服务于任何请求时，均匀地分配流量会更容易。

## 解决方案

给每一个会话一个随机的、无法猜测的标识符，并且只把这个标识符发送给客户端。把会话数据保存在服务器上的一个以标识符为键的存储中。在一个请求开始时，加载会话；在结束时，如果它发生了变化就保存它。在一段时间的不活动之后让会话过期。

数据作为一个整体被存储，通常被序列化为一个二进制或 JSON 大对象。应用程序的其余部分不会对它进行查询；只有会话机制会读取和写入它。这种不透明性是它的决定性特征，也是它与[数据库会话状态](../数据库会话状态/)的主要区别，后者把会话分散到普通的数据库记录中。

存储住在哪里是关键的设计决策：

- **在进程内存中。** 最快也最简单，但当进程死亡时会话就会丢失，而之后的每一个请求都必须到达同一个进程。这需要负载均衡器上的[会话亲和性](https://en.wikipedia.org/wiki/Load_balancing_(computing))，也被称为粘性会话。
- **在一个共享的存储中。** 一个诸如 [Redis](https://en.wikipedia.org/wiki/Redis) 之类的缓存，或者一张持有一个[序列化大对象](../序列化大对象/)的数据表。任何实例都可以加载任何会话，所以 Web 层保持可互换。
- **在服务器之间复制。** 一些应用服务器会在集群成员之间复制会话。这避免了一个单独的存储，但增加了网络往来和复杂性。

参与者有：

- **会话标识符**：一个 cookie 中的长随机值。它是一种凭据，必须被当作凭据来对待。
- **会话存储**：把标识符映射到序列化的会话数据，并带有一个存活时间。
- **会话管理器**：在每一个请求前后加载、保存、创建、重新生成和销毁会话。
- **会话对象**：应用程序所看到的状态本身。

## 结构

```mermaid
sequenceDiagram
    participant B as Browser
    participant W as Web server (any instance)
    participant S as Session store
    B->>W: GET /basket, Cookie: sid=7f3a...
    W->>S: get(sid)
    S-->>W: serialized session
    W->>W: deserialize, handle request
    W->>S: set(sid, serialized session, TTL)
    W-->>B: 200 (cookie unchanged)
```

浏览器只持有 `sid`。Web 服务器用它从存储中获取会话，使用反序列化后的对象，并以一个刷新过的存活时间把它写回去。因为存储是共享的，下一个请求可以去往一个不同的实例，并看到同一个购物篮。

## 示例

下面的会话管理器针对一个小小的键值接口工作，所以同样的代码在测试中运行于一个内存中的映射表之上，在生产环境中运行于一个共享的缓存之上。它生成无法猜测的标识符，应用滑动过期，只在有东西发生变化时才保存，并在登录时重新生成标识符，以防止[会话固定](https://en.wikipedia.org/wiki/Session_fixation)攻击。

```typescript
import { randomBytes } from "node:crypto";

export interface KeyValueStore {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
  delete(key: string): Promise<void>;
}

export interface BasketItem { sku: string; quantity: number; allowSubstitute: boolean }

export interface ShopperSession {
  userId?: string;
  basket: BasketItem[];
  deliverySlot?: { slotId: string; reservedUntil: string };
  coupons: string[];
}

const emptySession = (): ShopperSession => ({ basket: [], coupons: [] });

export class SessionHandle {
  private dirty = false;
  constructor(public id: string, private data: ShopperSession, readonly isNew: boolean) {}

  read(): Readonly<ShopperSession> {
    return this.data;
  }
  update(change: (draft: ShopperSession) => void): void {
    const draft = structuredClone(this.data);
    change(draft);
    this.data = draft;
    this.dirty = true;
  }
  get changed(): boolean { return this.dirty; }
  markChanged(): void { this.dirty = true; }
}

export class SessionManager {
  constructor(
    private readonly store: KeyValueStore,
    private readonly idleTimeoutSeconds = 30 * 60,
  ) {}

  private static newId(): string {
    return randomBytes(32).toString("base64url"); // 256 bits of randomness
  }
  private static key(id: string): string {
    return `session:${id}`;
  }

  async load(id: string | undefined): Promise<SessionHandle> {
    if (id) {
      const raw = await this.store.get(SessionManager.key(id));
      if (raw) return new SessionHandle(id, JSON.parse(raw) as ShopperSession, false);
    }
    return new SessionHandle(SessionManager.newId(), emptySession(), true);
  }

  async save(session: SessionHandle): Promise<void> {
    // Always refresh the TTL so active shoppers are not logged out (sliding expiration).
    await this.store.set(SessionManager.key(session.id), JSON.stringify(session.read()), this.idleTimeoutSeconds);
  }

  async regenerate(session: SessionHandle): Promise<void> {
    const oldId = session.id;
    session.id = SessionManager.newId();
    session.markChanged();
    await this.save(session);
    await this.store.delete(SessionManager.key(oldId));
  }

  async destroy(session: SessionHandle): Promise<void> {
    await this.store.delete(SessionManager.key(session.id));
  }

  cookieFor(session: SessionHandle): string {
    return `sid=${session.id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${this.idleTimeoutSeconds}`;
  }
}
```

请求处理器保持简单：它们读取和更新会话，就好像它是本地的一样，而一个小小的包装器负责加载和保存。

```typescript
type Handler = (request: Request, session: SessionHandle) => Promise<Response>;

function readSid(request: Request): string | undefined {
  const match = /(?:^|;\s*)sid=([^;]+)/.exec(request.headers.get("cookie") ?? "");
  return match?.[1];
}

export function withSession(sessions: SessionManager, handler: Handler) {
  return async (request: Request): Promise<Response> => {
    const session = await sessions.load(readSid(request));
    const response = await handler(request, session);
    await sessions.save(session);
    if (session.isNew || session.changed) {
      const headers = new Headers(response.headers);
      headers.append("set-cookie", sessions.cookieFor(session));
      return new Response(response.body, { status: response.status, headers });
    }
    return response;
  };
}

declare const sessions: SessionManager;
declare function verifyPassword(email: string, password: string): Promise<string | undefined>;

export const addToBasket = withSession(sessions, async (request, session) => {
  const { sku, quantity } = (await request.json()) as { sku: string; quantity: number };
  session.update((s) => {
    const line = s.basket.find((item) => item.sku === sku);
    if (line) line.quantity += quantity;
    else s.basket.push({ sku, quantity, allowSubstitute: true });
  });
  return Response.json({ items: session.read().basket.length });
});

export const logIn = withSession(sessions, async (request, session) => {
  const form = await request.formData();
  const userId = await verifyPassword(String(form.get("email")), String(form.get("password")));
  if (!userId) return new Response("Invalid credentials", { status: 401 });
  await sessions.regenerate(session); // new identifier, same basket
  session.update((s) => { s.userId = userId; });
  return Response.json({ ok: true });
});
```

购物篮在登录之后得以保留，因为重新生成保留了数据，只替换了标识符。一个在登录之前植入了一个已知 `sid` 的攻击者一无所获。

## 何时使用

- 会话数据太大、太敏感，或者太难以在每一个请求上发送给客户端。
- 你想要最简单的编程模型：会话是一个你可以读取和修改的对象。
- 你可以运行一个共享的会话存储，或者你接受粘性会话以及在一个实例死亡时丢失会话。
- 会话数据是一位用户私有的，系统中没有任何其他东西需要查询它。
- 你需要立即结束会话，例如在退出登录时或者在重置密码之后，方法是从存储中删除它们。

## 何时不使用

- 你想要一个完全无状态的、没有会话基础设施的 Web 层，而状态又很小；使用[客户端会话状态](../客户端会话状态/)。
- 其他用户或后台流程必须看到进行中的数据（一位客服人员查看一个购物篮、一份关于被放弃购物车的报表）；使用[数据库会话状态](../数据库会话状态/)。
- 数据必须在长时间的离开或者更换设备之后保留下来。一个有着 30 分钟空闲超时的会话存储，不是一个已保存购物篮的正确归宿。
- 在一个频繁替换实例的环境中（自动扩缩容、频繁的部署）使用内存中的会话，除非丢失会话是可以接受的。
- 对于用一个令牌对每一个请求进行身份验证、并且没有对话的 API 客户端；一个会话只是白白增加了一次查找和一个 cookie。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端无法读取或篡改状态 | 需要在服务器上进行存储、过期和容量规划 |
| 状态可以很大、很丰富，而不会拖慢请求 | 内存中的会话需要粘性路由，并会在重启时消失 |
| 编程起来很容易：会话只是一个对象 | 一个共享的存储增加了一次网络跳转和一个关键依赖 |
| 会话可以通过删除它们而被立即撤销 | 序列化的大对象对查询和报表来说是不透明的 |
| 只有一个小小的标识符跨越网络 | 一个会话中的并发请求可能会覆盖彼此 |

核心矛盾在于便利性与有状态性之间。服务器会话状态是编程起来最舒适的模式，这也是为什么每一个框架都附带它，但它悄无声息地把状态重新引入了一个你可能希望把它当作一次性来对待的层级。把存储放在进程内存中，你就是在用可扩展性和韧性换取速度。把它放在一个共享的缓存中，你就是在用一个依赖和一次网络跳转换取可互换的服务器。大多数生产系统会选择共享的存储，然后确保存储宕机时网站会降级，而不是彻底瘫痪。

## 实现要点

- **把标识符当作凭据来对待。** 从一个密码学安全的来源生成它，至少具有 128 位的熵，只通过 HTTPS 并带上 `HttpOnly` 和 `Secure` 来发送它，并在登录和权限变化时重新生成它。
- **设置两种过期。** 使用一个空闲超时（滑动的）以及一个绝对的生命周期，使一个被盗的会话无法被永远保持活跃。
- **让会话保持精简。** 存储标识符和用户的选择，而不是可能会过时的商品或价格的缓存副本。
- **处理并发。** 两个并行的请求可能会加载同一个会话，而第二次保存会获胜。要么让更新保持小巧和幂等，要么按会话加锁，要么把频繁变化的部分存储在单独的键中。
- **为序列化形式标注版本。** 在一次部署之后，存储中的旧会话必须仍然能够反序列化。增加一个版本字段，或者容忍缺失的属性。
- **为存储的中断做好规划。** 决定一个缺失的存储意味着“匿名的、空的会话”还是一个错误页面，并测试它。
- **在可以的时候把会话与身份分离开来。** 对于 API，一个[访问令牌](../访问令牌/)常常能完全取代会话查找。

## 已知应用

- Java Servlet API 的 `HttpSession`，应用服务器提供了内存中的、复制的以及持久化的会话管理器。
- Spring Session，它把 `HttpSession` 的数据移到 Redis、JDBC 或 Hazelcast 中，使其在实例之间共享。
- PHP 内置的会话处理，它默认把序列化的会话数据存储在文件中，并支持自定义的处理器。
- Django 的会话框架，带有数据库、缓存和文件后端。
- ASP.NET Core 的会话状态，由任何 `IDistributedCache` 实现作为支撑。
- Express 的 `express-session` 中间件，带有可插拔的存储。

## 相关模式

- [客户端会话状态](../客户端会话状态/)：相反的放置方式，整个状态都在客户端，服务器上什么也没有。
- [数据库会话状态](../数据库会话状态/)：把会话数据作为可查询的记录存储在应用程序数据库中，而不是作为一个不透明的大对象。
- [序列化大对象](../序列化大对象/)：在一张关系数据表中持久化一个服务器会话的常见方式。
- [访问令牌](../访问令牌/)：一种由客户端持有的凭据，它消除了为身份验证而设置服务器端会话的需要。
- [旁路缓存](../旁路缓存/)：围绕一个缓存的类似的加载与存储纪律；会话存储常常就是同一个缓存集群。
- [无共享架构](../无共享架构/)：要求会话住在一个共享的存储中或者客户端上，永远不在一个节点的内存中。
- [工作单元](../工作单元/)：会话管理器的加载、修改以及脏了才保存的节奏，在一个更小的尺度上映射了它。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 6 章，“Session State”，以及第 17 章，“Session State Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Server Session State”，*Patterns of Enterprise Application Architecture* 目录。<https://martinfowler.com/eaaCatalog/serverSessionState.html>
- OWASP，“Session Management Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html>
- Microsoft，“Session in ASP.NET Core”，ASP.NET Core 文档。<https://learn.microsoft.com/en-us/aspnet/core/fundamentals/app-state>
- Spring，“Spring Session”项目文档。<https://spring.io/projects/spring-session>
- Django 文档，“How to use sessions”。<https://docs.djangoproject.com/en/stable/topics/http/sessions/>
- PHP 手册，“Session Handling”。<https://www.php.net/manual/en/book.session.php>
- Express 文档，“express-session middleware”。<https://expressjs.com/en/resources/middleware/session.html>
