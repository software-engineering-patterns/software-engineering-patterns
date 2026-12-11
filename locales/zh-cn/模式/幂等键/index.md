---
title: 幂等键
slug: 幂等键
category: resilience
kind: pattern
summary: 客户端为每一个逻辑请求附加一个唯一的键，使服务器可以识别出一次重试，并返回原来的结果，而不是把操作执行两次。
aliases:
  - 幂等请求
  - 请求去重键
  - Idempotent Request
  - Request Deduplication Key
tags:
  - idempotence
  - retries
  - http-api
  - distributed-systems
  - payments
related:
  - 重试
  - 幂等接收者
  - 带抖动的指数退避
  - 超时
  - 关联标识符
  - 事务发件箱
  - 断路器
  - 重试风暴
---
# 幂等键

## 概要

幂等键是一个由客户端为每一个逻辑操作生成一次、并随那个操作的每一次尝试一起发送的唯一值，通常放在一个 `Idempotency-Key` HTTP 头中。服务器记住每一个键以及第一次尝试的结果，而当同一个键再次到达时，它会重放那个结果，而不是第二次对卡进行扣款、创建订单或发送电子邮件。这个模式把一个不安全的、非幂等的操作，变成了一个客户端可以自由地重试的操作。

## 别名

幂等请求（Idempotent Request）、请求去重键（Request Deduplication Key）。有些 API 把这个值称为“请求 ID”（request ID）或“客户端令牌”（client token，例如好几个 AWS API 上的 `ClientToken` 参数），尽管“请求 ID”也被广泛地用于追踪，而那是一项不同的工作。

## 意图

通过让服务器检测出一个逻辑操作的重复，并以已经发生的那次操作的结果来应答它们，使一个客户端在一次模棱两可的失败之后重试一个改变状态的请求变得安全。

## 问题

你的移动应用发送 `POST /payments` 来对一位客户扣款 42.00 美元。请求到达了服务器，服务器通过支付提供商对卡进行了扣款，写入了支付记录行，并开始发送 `201 Created` 响应。就在那一刻，手机驶入了一条隧道。连接断开了，而应用看到了一个网络错误。

应用应当怎么做？它无法判断发生的是三件事中的哪一件：

1. 请求从未到达服务器。重试是正确的。
2. 服务器在中途失败了。重试可能正确，也可能不正确。
3. 服务器成功了，只是响应丢失了。重试会让客户被扣款两次。

这是任何远程调用的核心模糊性，因[两将军问题](https://en.wikipedia.org/wiki/Two_Generals%27_Problem)而闻名：一个没有看到确认的发送方无法知道这个动作是否生效了。一个 `GET` 或者一个设置一个值的 `PUT` 是[幂等的](https://en.wikipedia.org/wiki/Idempotence)，所以重复它是无害的。一个创建一笔支付的 `POST` 则不是。没有服务器的帮助，客户端只能在“也许客户永远不会被扣款”和“也许客户会被扣款两次”之间进行选择，而无论哪一种，随之而来的都是支持工单。

同样的问题在没有任何用户参与的情况下也会出现：一个负载均衡器在一次超时之后重试一个上游请求，一个作业运行器在一个工作者崩溃之后重新执行一个任务，或者一个服务网格中的一个[重试](../重试/)策略发起了与一次缓慢的第一次尝试相重叠的第二次尝试。

## 背景与制约因素

- **网络会丢失响应，而不仅仅是请求。** 超时和被断开的连接让客户端无法确定结果。
- **重试对于可靠性是必不可少的。** 瞬时故障很常见，而拒绝重试会让系统变得脆弱。
- **有些操作必须最多只发生一次。** 扣款、发货、退款和发送通知在被重复时会明显出错。
- **天然的去重键很少见。** 来自同一位客户、相隔一分钟的两笔相同的 42.00 美元支付可能都是合法的，所以服务器无法仅凭负载进行去重。
- **服务器必须存储某些东西。** 记住结果要耗费存储，并在热路径上增加一次写入。
- **并发是真实存在的。** 一次重试可能会在第一次尝试仍在运行时到达，所以一个简单的“我见过这个吗？”检查是不够的。
- **副作用并不总是本地的。** 如果操作调用了一个第三方，服务器自己的数据库事务无法覆盖它。

## 解决方案

把“这是同一个操作吗？”的知识交给唯一拥有它的一方：客户端。客户端在用户决定付款时生成一个键，通常是一个随机的 [UUID](https://en.wikipedia.org/wiki/Universally_unique_identifier)，并在那次付款的每一次重试中重用这个完全相同的键。服务器保存一张键的表。在每一个请求上，它会做以下事情：

1. **查找键**，在调用者的范围之内（例如，每个账户或每个 API 凭据，使两个租户无法发生冲突）。
2. **如果键是新的**，就把它连同请求的一个指纹（方法、路径以及主体的一个哈希）一起记录为“进行中”，执行操作，然后存储响应并把键标记为“已完成”。
3. **如果键已经存在并且已完成**，就检查指纹是否匹配，并在不再次运行操作的情况下返回存储的响应。
4. **如果键已经存在并且仍在进行中**，就以一个冲突错误拒绝这个重复，使客户端退避并稍后再试。
5. **如果键已经存在但指纹不同**，就拒绝这个请求：客户端为一个不同的操作重用了一个键，这是一个缺陷。
6. **让键过期**，在一个足够长、能覆盖每一次现实的重试的保留窗口之后（通常是 24 小时）。

参与者有：

- **客户端**：为每一个逻辑操作生成一次键，并在重试时重新发送它。
- **幂等存储**：一张持久的表，保存键、指纹、状态以及被记录下来的响应，并在带范围的键上有一个唯一性约束。
- **幂等处理器**：包装业务操作，参考存储，然后要么执行，要么重放。
- **业务操作**：非幂等的工作本身，例如对一张卡进行扣款。
- **下游服务**：理想情况下也接受一个幂等键，使服务器在重试它们时可以把它自己的键传递下去。

IETF HTTPAPI 工作组的互联网草案“The Idempotency-Key HTTP Header Field”对头的名称进行了标准化，并建议了状态码：当一个必需的键缺失时使用 `400 Bad Request`，当一个有着同一个键的请求仍在处理中时使用 `409 Conflict`，而当一个键被重用于一个不同的负载时使用 `422 Unprocessable Content`。

## 结构

```mermaid
sequenceDiagram
    participant C as Client
    participant H as Idempotent handler
    participant S as Idempotency store
    participant P as Payment provider
    C->>H: POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress (unique)
    S-->>H: inserted
    H->>P: charge (idempotency key k1)
    P-->>H: charge ch_123
    H->>S: save response for k1, mark completed
    H--xC: 201 Created (response lost)
    C->>H: retry POST /payments (Idempotency-Key: k1)
    H->>S: insert k1 as in-progress
    S-->>H: already exists, completed
    H-->>C: 201 Created (replayed, same body)
```

第一次尝试原子地认领了键，完成了工作，并记录了结果。响应在返回的路上丢失了。重试携带着同一个键，找到了已完成的记录，并得到了完全相同的响应，所以客户端无法判断（也不需要知道）它看到的是第一次的答案还是一次重放。处理器还把键转发给了支付提供商，使如果处理器自己重试提供商调用，提供商也会进行去重。

## 示例

下面的服务器一侧是与框架无关的：一个 `IdempotencyStore` 接口、一个 PostgreSQL 风格的实现草图，以及一个包装业务操作的 `withIdempotency` 包装器。

```typescript
import { createHash } from "node:crypto";

type RecordState = "in_progress" | "completed";

interface StoredResponse {
  status: number;
  body: unknown;
}

interface IdempotencyRecord {
  scope: string;          // for example the API account id
  key: string;
  fingerprint: string;
  state: RecordState;
  response?: StoredResponse;
  lockedUntil: number;    // epoch ms; lets a crashed attempt be taken over
}

interface IdempotencyStore {
  /** Inserts a new in-progress record, or returns the existing one. Must be atomic. */
  claim(record: IdempotencyRecord): Promise<{ claimed: true } | { claimed: false; existing: IdempotencyRecord }>;
  /** Takes over an in-progress record whose lock has expired. Returns false if someone else won. */
  reclaim(scope: string, key: string, expectedLockedUntil: number, newLockedUntil: number): Promise<boolean>;
  complete(scope: string, key: string, response: StoredResponse): Promise<void>;
  release(scope: string, key: string): Promise<void>;
}

export class IdempotencyError extends Error {
  constructor(public readonly status: 400 | 409 | 422, message: string) {
    super(message);
    this.name = "IdempotencyError";
  }
}

export interface IncomingRequest {
  method: string;
  path: string;
  scope: string;
  idempotencyKey: string | undefined;
  body: unknown;
}

const LOCK_MS = 30_000;

function fingerprint(req: IncomingRequest): string {
  return createHash("sha256")
    .update(`${req.method} ${req.path}\n${JSON.stringify(req.body)}`)
    .digest("hex");
}

export async function withIdempotency(
  store: IdempotencyStore,
  req: IncomingRequest,
  operation: (key: string) => Promise<StoredResponse>,
  now: () => number = Date.now,
): Promise<StoredResponse & { replayed: boolean }> {
  const key = req.idempotencyKey?.trim();
  if (!key || key.length > 255) {
    throw new IdempotencyError(400, "A valid Idempotency-Key header is required");
  }

  const fp = fingerprint(req);
  const lockedUntil = now() + LOCK_MS;
  const result = await store.claim({ scope: req.scope, key, fingerprint: fp, state: "in_progress", lockedUntil });

  if (!result.claimed) {
    const existing = result.existing;
    if (existing.fingerprint !== fp) {
      throw new IdempotencyError(422, "Idempotency-Key was already used with a different request");
    }
    if (existing.state === "completed" && existing.response) {
      return { ...existing.response, replayed: true };
    }
    const stale = existing.lockedUntil < now();
    if (!stale || !(await store.reclaim(req.scope, key, existing.lockedUntil, lockedUntil))) {
      throw new IdempotencyError(409, "A request with this Idempotency-Key is still in progress");
    }
  }

  try {
    const response = await operation(key);
    // Record 2xx and deterministic 4xx outcomes; retrying those would give the same answer.
    if (response.status < 500) {
      await store.complete(req.scope, key, response);
    } else {
      await store.release(req.scope, key);
    }
    return { ...response, replayed: false };
  } catch (error) {
    await store.release(req.scope, key); // unexpected failure: let the client retry
    throw error;
  }
}
```

存储的 `claim` 依赖于一个唯一约束，所以两次并发的尝试无法都获胜。在 PostgreSQL 中，它可以是一条单一的语句：

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<{ rows: T[] }>;
}

export class PostgresIdempotencyStore implements IdempotencyStore {
  constructor(private readonly db: Db) {}

  async claim(r: IdempotencyRecord) {
    const inserted = await this.db.query<{ key: string }>(
      `INSERT INTO idempotency_keys (scope, key, fingerprint, state, locked_until, created_at)
       VALUES ($1, $2, $3, 'in_progress', to_timestamp($4 / 1000.0), now())
       ON CONFLICT (scope, key) DO NOTHING
       RETURNING key`,
      [r.scope, r.key, r.fingerprint, r.lockedUntil],
    );
    if (inserted.rows.length === 1) return { claimed: true as const };

    const { rows } = await this.db.query<IdempotencyRecord>(
      `SELECT scope, key, fingerprint, state, response,
              (extract(epoch FROM locked_until) * 1000)::bigint AS "lockedUntil"
       FROM idempotency_keys WHERE scope = $1 AND key = $2`,
      [r.scope, r.key],
    );
    return { claimed: false as const, existing: rows[0]! };
  }

  async reclaim(scope: string, key: string, expected: number, next: number) {
    const { rows } = await this.db.query(
      `UPDATE idempotency_keys SET locked_until = to_timestamp($4 / 1000.0)
       WHERE scope = $1 AND key = $2 AND state = 'in_progress'
         AND (extract(epoch FROM locked_until) * 1000)::bigint = $3
       RETURNING key`,
      [scope, key, expected, next],
    );
    return rows.length === 1;
  }

  async complete(scope: string, key: string, response: StoredResponse) {
    await this.db.query(
      `UPDATE idempotency_keys SET state = 'completed', response = $3 WHERE scope = $1 AND key = $2`,
      [scope, key, JSON.stringify(response)],
    );
  }

  async release(scope: string, key: string) {
    await this.db.query(
      `DELETE FROM idempotency_keys WHERE scope = $1 AND key = $2 AND state = 'in_progress'`,
      [scope, key],
    );
  }
}
```

这里是使用这个包装器的支付端点。注意它把它自己的键传递给了提供商，所以外部的扣款也会被去重。

```typescript
interface PaymentRequest { orderId: string; amountCents: number; currency: string }

declare const store: IdempotencyStore;
declare const provider: {
  charge(p: PaymentRequest, opts: { idempotencyKey: string }): Promise<{ id: string }>;
};
declare const payments: { insert(orderId: string, chargeId: string): Promise<{ paymentId: string }> };

export async function handleCreatePayment(req: IncomingRequest): Promise<StoredResponse> {
  try {
    const result = await withIdempotency(store, req, async (key) => {
      const body = req.body as PaymentRequest;
      if (!Number.isInteger(body.amountCents) || body.amountCents <= 0) {
        return { status: 422, body: { error: "amountCents must be a positive integer" } };
      }
      const charge = await provider.charge(body, { idempotencyKey: `${req.scope}:${key}` });
      const { paymentId } = await payments.insert(body.orderId, charge.id);
      return { status: 201, body: { paymentId, chargeId: charge.id } };
    });
    return { status: result.status, body: result.body };
  } catch (error) {
    if (error instanceof IdempotencyError) return { status: error.status, body: { error: error.message } };
    throw error;
  }
}
```

还有客户端一侧，这个模式正是从这里开始的。键只在重试循环之外被创建一次：

```typescript
export async function payForOrder(orderId: string, amountCents: number): Promise<{ paymentId: string }> {
  const idempotencyKey = crypto.randomUUID(); // one key per logical payment
  const body = JSON.stringify({ orderId, amountCents, currency: "USD" });

  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch("https://api.example.com/payments", {
        method: "POST",
        headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
        body,
        signal: AbortSignal.timeout(5_000),
      });
      if (res.status === 201) return (await res.json()) as { paymentId: string };
      if (res.status !== 409 && res.status < 500) throw new Error(`Payment rejected: ${res.status}`);
    } catch (error) {
      if (error instanceof Error && error.message.startsWith("Payment rejected")) throw error;
      // network error or timeout: outcome unknown, so retrying with the same key is safe
    }
    if (attempt === 5) throw new Error("Payment outcome unknown after 5 attempts");
    const delay = Math.random() * Math.min(8_000, 250 * 2 ** attempt);
    await new Promise((resolve) => setTimeout(resolve, delay));
  }
}
```

有几个细节很重要。键是在循环之前生成的，永远不在循环之内；为每一次尝试生成一个新的键会悄无声息地让整个模式失效。409 响应被当作“稍后再试”，因为第一次尝试仍在运行。延迟使用了[带抖动的指数退避](../带抖动的指数退避/)，使许多一起恢复的客户端不会同步。而服务器端的 5xx 结果会释放键，使下一次尝试真正地再次运行操作。

## 何时使用

- 一个公共或内部 API 暴露了非幂等的操作（创建、转账、扣款、发送的 `POST`），而客户端会在超时时进行重试。
- 重复有着真实的代价：钱被转移两次、两次发货、两封欢迎邮件、被重复预订的库存。
- 客户端位于不可靠的网络上，例如移动应用、浏览器或物联网设备。
- 中间方（网关、服务网格、作业调度器）可能会在不了解语义的情况下代表你进行重试。
- 你调用一个支持幂等键的第三方，并且希望你自己的重试端到端都是安全的。

## 何时不使用

- 操作已经天然是幂等的，例如带有一个完整值的 `PUT /users/42/email`，或者 `DELETE /carts/17`。通过设计让操作变得幂等，而不是添加一张键的表。
- 一个天然的业务键已经唯一地标识了这个操作，例如“每个订单和计费月份一张发票”。在那个键上的一个唯一约束更简单，也更强。
- 你正在从一个队列中消费消息。使用以消息 ID 为键的[幂等接收者](../幂等接收者/)，它是同一个思想在消息传递一侧的形式。
- 重复是廉价而无害的，例如一个无论如何都只是被近似计数的分析事件。
- 读取。`GET` 请求本来就应当是安全的；缓存它们是一个不同的问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端可以重试改变状态的请求，而不必担心重复 | 在每一个受保护的请求上增加了一次持久的写入，常常还有一个锁 |
| 重试会返回原来的结果，所以客户端看到的是一个一致的结果 | 存储随着流量增长，并需要一个保留和清理策略 |
| 适用于没有天然去重键的操作 | 正确性取决于客户端是否正确地重用键，而你无法强制执行这一点 |
| 当下游服务也接受键时，可以端到端地组合起来 | 键记录与外部副作用之间的原子性是困难的 |
| 标准的头和状态码正在形成，所以客户端知道可以期待什么 | 如果资源在第一次调用之后发生了变化，被重放的响应可能是陈旧的 |

核心矛盾在于服务器能够让什么变得原子，与操作实际上接触到了什么之间。当业务变更和键记录位于同一个数据库中时，你可以在一个事务中提交它们，而这个模式是无懈可击的。当操作调用了一个支付提供商、发送了一封电子邮件或发布了一个事件时，就会有一个窗口，在其中副作用已经发生了，但键还没有被标记为已完成。你可以通过把幂等性向外推（把一个派生的键传递给提供商）、分步骤记录进度使一次被重新认领的尝试会继续而不是重新开始，或者通过一个[事务发件箱](../事务发件箱/)推迟副作用，来关闭那个窗口。键本身不保证任何东西；它是设计的其余部分所依附的那个钩子。

## 实现要点

- **把键限定在调用者的范围之内。** 键的唯一性应当是每个账户或每个凭据的。一个全局的命名空间会让一个租户的缺陷与另一个租户的请求发生冲突。
- **为请求生成指纹。** 存储方法、路径和主体的一个哈希，可以捕获那些为一个不同的操作重用一个键的客户端。返回 422，而不是重放一个属于一个不同请求的响应。
- **决定要记录哪些结果。** 成功和确定性的客户端错误（校验失败）可以安全地被重放。暂时的服务器错误通常则不然：释放键，使一次重试会再次运行。
- **处理操作中途的崩溃。** 一个带有过期时间的锁（示例中的 `lockedUntil`）让之后的一次重试可以接管一次进程已经死掉的尝试。Brandur Leach 对 Stripe 风格的键的描述更进一步，提出了“原子阶段”和恢复点，使一次被恢复的尝试会跳过已经提交的步骤。
- **选择一个保留窗口。** Stripe 的文档说明了键可以在至少 24 小时之后被清理。你的窗口必须超过你的客户端最长的重试范围，包括离线的移动端队列。
- **标示重放。** 有些 API 会添加一个表明结果是被重放的响应头。它有助于调试，而不会改变客户端的逻辑。
- **不要把它与追踪混淆。** 一个[关联标识符](../关联标识符/)把相关的消息或日志行联系在一起，并且预期会在许多跳之间重复出现；一个幂等键标识的是一个逻辑操作，并且每当用户想要一个新的操作时都会改变。
- **测试丑陋的路径。** 模拟提交之后被丢弃的响应、两个有着同一个键的并发请求、一个被重用于一个不同主体的键，以及在提供商调用与 `complete` 之间的一次进程崩溃。一个可注入的时钟让锁的过期可以在不休眠的情况下被测试。

## 已知应用

- Stripe 的 API 在 `POST` 请求上接受一个 `Idempotency-Key` 头，并为有着同一个键的重试重放保存下来的结果，包括错误。
- 许多支付 API，包括 Adyen、PayPal 和 Square 的 API，在创建支付的调用上提供了类似的幂等键机制。
- 好几个 AWS API，例如 Amazon EC2 的 `RunInstances`，接受一个 `ClientToken` 参数来让创建请求变得幂等，正如 Amazon Builders' Library 中所描述的那样。
- IETF HTTPAPI 工作组正在一份互联网草案中对 `Idempotency-Key` 请求头进行标准化。

## 相关模式

- [重试](../重试/)：这个模式存在的原因；一个幂等键正是让重试一个非幂等请求变得安全的东西。
- [幂等接收者](../幂等接收者/)：消息传递方面的对应物，在其中消费者按消息 ID 进行去重；幂等键是由一个客户端选择的键驱动的请求/响应形式。
- [带抖动的指数退避](../带抖动的指数退避/)：把键让其变得安全的那些重试间隔开来。
- [超时](../超时/)：制造了幂等键所解决的那种“它发生了吗？”的模糊失败。
- [关联标识符](../关联标识符/)：看起来很相似（一个头中的 ID），但它联系的是相关的消息，而不是对操作进行去重。
- [事务发件箱](../事务发件箱/)：让诸如事件发布之类的副作用与键记录原子地一起提交。
- [断路器](../断路器/)：在持续的中断期间停止重试；键让那些确实发生的重试保持无害。
- [重试风暴](../重试风暴/)：不受控制的重试的反模式；键可以防止重复的效果，但不会减少负载。

## 参考文献与延伸阅读

- Jayadeba Jena 和 Sanjay Dalal，“The Idempotency-Key HTTP Header Field”，IETF 互联网草案，HTTPAPI 工作组。<https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/>
- Stripe，“Idempotent requests”，Stripe API 参考。<https://docs.stripe.com/api/idempotent_requests>
- Brandur Leach，“Designing robust and predictable APIs with idempotency”，Stripe 博客，2017 年。<https://stripe.com/blog/idempotency>
- Brandur Leach，“Implementing Stripe-like Idempotency Keys in Postgres”，brandur.org，2017 年。<https://brandur.org/idempotency-keys>
- Malcolm Featonby，“Making retries safe with idempotent APIs”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/making-retries-safe-with-idempotent-APIs/>
- R. Fielding、M. Nottingham 和 J. Reschke（编），RFC 9110，“HTTP Semantics”，IETF，2022 年，第 9.2.2 节“Idempotent Methods”。<https://www.rfc-editor.org/rfc/rfc9110#section-9.2.2>
- Chris Richardson，“Pattern: Idempotent Consumer”，microservices.io。<https://microservices.io/patterns/communication-style/idempotent-consumer.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年，第 12 章，其中讨论了用于实现恰好一次效果的端到端请求标识符。
- Wikipedia，“Idempotence”。<https://en.wikipedia.org/wiki/Idempotence>
