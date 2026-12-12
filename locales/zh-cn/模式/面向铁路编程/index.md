---
title: 面向铁路编程
slug: 面向铁路编程
category: functional
kind: pattern
summary: 把可能失败的步骤组合成一条双轨管道，其中成功沿着一条轨道流动，而第一个错误会把剩余的运行切换到一条失败轨道上。
aliases:
  - ROP
  - 双轨错误处理
  - Two-track error handling
tags:
  - error-handling
  - composition
  - functional-programming
  - validation
related:
  - 结果类型
  - 单子
  - 函数组合
  - 选项类型
  - 快速失败
  - 解析-而非验证
  - 函数式核心-命令式外壳
---
# 面向铁路编程

## 概要

面向铁路编程（ROP）是一种用各自可能失败的小函数构建一个工作流的方式，而无需在每一次调用之后编写一个 `if`。每一个步骤都返回一个成功或一个失败，而少数几个适配器函数把这些步骤连接成一条有两条轨道的管道：值沿着成功轨道行进，直到某个东西失败，而在那一刻，错误会沿着失败轨道直达终点。Scott Wlaschin 在 2014 年为这个隐喻命名并使它流行起来。

## 别名

ROP、双轨错误处理。从底层来看，它是在一个[结果类型](../结果类型/)之上的单子式组合，在 Haskell、Scala 和 fp-ts 中常常被称为 `Either`。

## 意图

让你把一个多步骤操作的正常路径编写为一条由有名字的步骤组成的直线，同时每一个失败仍然是一个调用方必须处理的带类型的值，而且它们中没有一个是隐藏的[异常](https://en.wikipedia.org/wiki/Exception_handling)。

## 问题

想象一个订单接收端点。一个请求带着一个客户电子邮件、购物车商品行和一个支付令牌到达。在你可以接受订单之前，你必须检查电子邮件的格式、拒绝一个空的购物车、确认每一行商品的库存、计算价格、通过一个在拒绝时抛出异常的第三方 SDK 对卡进行扣款，并写入一条审计记录。

如果天真地编写，处理器就是一架由守卫组成的梯子：校验，`if (!valid) return 400`；检查库存，`if (!available) return 409`；把扣款包装在 `try`/`catch` 中，把异常映射为一个 402。每一个守卫都很简单。而整架梯子并不简单。真正的业务流程（校验、预留、定价、扣款）被埋没在错误处理的管道工作之下，错误情况以三种不同的方式表达（返回码、`null`、异常），而没有任何东西能阻止下一个开发人员添加一个步骤却忘记它的守卫。更糟的是，函数的签名没有说明它可能如何失败，所以把失败映射为 HTTP 状态码的调用方必须阅读函数体才能找到所有的失败。

异常看起来像是解药，因为它们跳过了守卫，但它们是用一个问题换来了另一个问题：失败路径在类型中变得不可见，一个笔误级别的缺陷和一张被拒绝的卡穿过的是同一个 `catch`，而你失去了从签名中看出哪些步骤可能失败以及如何失败的能力。

## 背景与制约因素

- **预期之中的失败是领域的一部分。** “缺货”和“卡被拒绝”是业务结果，而不是缺陷。它们值得拥有名字和类型。
- **正常路径读起来应当像需求一样。** 审查者和领域专家应当能在代码中认出“校验、预留、定价、扣款”。
- **每一个步骤都应当小巧并且可以单独测试。** 一个校验电子邮件的函数不应当知道支付的事情。
- **调用方需要穷尽的错误信息。** HTTP 层必须把每一个失败映射为一个响应，而当一个新的失败出现时，编译器应当发出抱怨。
- **真实的代码会混合多种风格。** 有些步骤不会失败，有些只会产生副作用，还有些来自会抛出异常的库。
- **短路通常是正确的，但并非总是如此。** 在第一个库存失败处停止，是的；在五个表单字段错误中只报告第一个，可能不是。

## 解决方案

让每一个可能失败的步骤都成为一个“道岔”函数：它接受一个普通的输入，并返回一个 `Result`，它要么是 `ok(value)`，要么是 `err(error)`。然后使用几个小的适配器，让每一种步骤都能契合一条双轨铁路：

- **`andThen`**（也被称为 `bind` 或 `flatMap`）连接一个道岔函数。在成功轨道上它调用这个函数；在失败轨道上它原封不动地让错误通过。
- **`map`** 把一个不会失败的函数提升到成功轨道上。
- **`tee`** 在成功轨道上运行一个副作用（日志记录、度量、一次审计写入），并原样传递输入。
- **`tryCatch`** 包装一个会抛出异常的函数，在边界处把异常转换为失败值。
- **`mapError`** 转换失败轨道上的错误，通常是为了统一来自不同子系统的错误类型。

参与者有：

- **Result**：一个由成功和失败组成的[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)。
- **道岔函数**：形如 `input => Result<output, error>` 的领域步骤。
- **适配器**：上面那些把单轨函数和死胡同函数变成双轨函数的组合子。
- **管道**：组合起来的工作流，用[函数组合](https://en.wikipedia.org/wiki/Function_composition_(computer_science))或一个 `pipe` 辅助函数构建而成。
- **错误类型**：工作流可能产生的每一个领域失败的联合。
- **边缘处理器**：唯一的那个地方，通常位于命令式外壳中，它对最终的 `Result` 进行匹配，并把它转变为一个响应。

## 结构

```mermaid
flowchart LR
    In([request]) --> V[validateEmail]
    V -- ok --> C[validateCart]
    C -- ok --> S[reserveStock]
    S -- ok --> P[priceOrder]
    P -- ok --> CH[chargeCard]
    CH -- ok --> Out([ok: confirmation])
    V -- err --> F([err: OrderError])
    C -- err --> F
    S -- err --> F
    CH -- err --> F
```

成功轨道从左向右穿过每一个步骤。每一个道岔函数都可能转向失败轨道，而一旦到了那里，每一个后面的适配器都只是转发错误。`priceOrder` 没有失败出口，因为它不会失败；`map` 把它提升到了铁路上。右边的边缘处理器检查值最终停在了哪一条轨道上。

## 示例

首先是铁路本身：一个 `Result` 类型和适配器。

```typescript
type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const andThen =
  <T, U, E>(f: (value: T) => Result<U, E>) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? f(result.value) : result;

const map =
  <T, U, E>(f: (value: T) => U) =>
  (result: Result<T, E>): Result<U, E> =>
    result.ok ? ok(f(result.value)) : result;

const tee =
  <T, E>(f: (value: T) => void) =>
  (result: Result<T, E>): Result<T, E> => {
    if (result.ok) f(result.value);
    return result;
  };

const tryCatch =
  <T, U, E>(f: (value: T) => U, onThrow: (cause: unknown) => E) =>
  (value: T): Result<U, E> => {
    try {
      return ok(f(value));
    } catch (cause) {
      return err(onThrow(cause));
    }
  };

function pipe<A, B>(a: A, ab: (a: A) => B): B;
function pipe<A, B, C>(a: A, ab: (a: A) => B, bc: (b: B) => C): C;
function pipe<A, B, C, D>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D): D;
function pipe<A, B, C, D, E>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E): E;
function pipe<A, B, C, D, E, F>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F): F;
function pipe<A, B, C, D, E, F, G>(a: A, ab: (a: A) => B, bc: (b: B) => C, cd: (c: C) => D, de: (d: D) => E, ef: (e: E) => F, fg: (f: F) => G): G;
function pipe(a: unknown, ...fns: Array<(x: unknown) => unknown>): unknown {
  return fns.reduce((acc, fn) => fn(acc), a);
}
```

接下来是领域：一个错误联合，以及每个步骤一个的小函数。

```typescript
interface OrderLine { sku: string; quantity: number }
interface OrderRequest { customerEmail: string; lines: OrderLine[]; cardToken: string }
interface ReservedOrder extends OrderRequest { reservationId: string }
interface PricedOrder extends ReservedOrder { totalCents: number }
interface Confirmation { orderId: string; chargeId: string; totalCents: number }

type OrderError =
  | { kind: "InvalidEmail"; email: string }
  | { kind: "EmptyCart" }
  | { kind: "OutOfStock"; sku: string; requested: number; available: number }
  | { kind: "PaymentDeclined"; reason: string };

interface Inventory {
  available(sku: string): number;
  reserve(lines: OrderLine[]): string;
}
interface PaymentGateway {
  charge(token: string, amountCents: number): { id: string }; // throws on decline
}
interface PriceList { unitPriceCents(sku: string): number }

const validateEmail = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(req.customerEmail)
    ? ok(req)
    : err({ kind: "InvalidEmail", email: req.customerEmail });

const validateCart = (req: OrderRequest): Result<OrderRequest, OrderError> =>
  req.lines.length > 0 && req.lines.every((l) => l.quantity > 0) ? ok(req) : err({ kind: "EmptyCart" });

const reserveStock =
  (inventory: Inventory) =>
  (req: OrderRequest): Result<ReservedOrder, OrderError> => {
    for (const line of req.lines) {
      const available = inventory.available(line.sku);
      if (available < line.quantity) {
        return err({ kind: "OutOfStock", sku: line.sku, requested: line.quantity, available });
      }
    }
    return ok({ ...req, reservationId: inventory.reserve(req.lines) });
  };

const priceOrder =
  (prices: PriceList) =>
  (order: ReservedOrder): PricedOrder => ({
    ...order,
    totalCents: order.lines.reduce((sum, l) => sum + prices.unitPriceCents(l.sku) * l.quantity, 0),
  });

const chargeCard = (gateway: PaymentGateway) =>
  tryCatch(
    (order: PricedOrder): Confirmation => ({
      orderId: order.reservationId,
      chargeId: gateway.charge(order.cardToken, order.totalCents).id,
      totalCents: order.totalCents,
    }),
    (cause): OrderError => ({
      kind: "PaymentDeclined",
      reason: cause instanceof Error ? cause.message : String(cause),
    }),
  );
```

工作流现在读起来就像需求一样，而边缘处理器是唯一处理失败的地方：

```typescript
interface Deps { inventory: Inventory; prices: PriceList; gateway: PaymentGateway; audit: (msg: string) => void }

const placeOrder = (deps: Deps, req: OrderRequest): Result<Confirmation, OrderError> =>
  pipe(
    validateEmail(req),
    andThen(validateCart),
    andThen(reserveStock(deps.inventory)),
    map(priceOrder(deps.prices)),
    tee((o: PricedOrder) => deps.audit(`pricing ${o.reservationId} at ${o.totalCents}`)),
    andThen(chargeCard(deps.gateway)),
  );

function toHttp(result: Result<Confirmation, OrderError>): { status: number; body: unknown } {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "InvalidEmail":
      return { status: 400, body: { message: `Invalid email: ${e.email}` } };
    case "EmptyCart":
      return { status: 400, body: { message: "Cart is empty" } };
    case "OutOfStock":
      return { status: 409, body: { sku: e.sku, available: e.available } };
    case "PaymentDeclined":
      return { status: 402, body: { message: e.reason } };
    default: {
      const unreachable: never = e;
      return unreachable;
    }
  }
}

// Usage in a request handler
const response = toHttp(
  placeOrder(deps, { customerEmail: "ana@example.com", lines: [{ sku: "MUG-01", quantity: 2 }], cardToken: "tok_123" }),
);
```

注意管道中没有包含的东西：每一个步骤之后都没有 `if`，支付调用周围也没有 `try`。如果你向 `OrderError` 中添加一个 `"FraudSuspected"` 情况，`toHttp` 中的 `never` 检查会无法通过编译，直到你映射了它。

## 何时使用

- 一个工作流串联了好几个步骤，其中不止一个可能以一个有意义的、预期之中的业务错误失败。
- 调用方需要区分失败的种类（用于 HTTP 状态码、用户消息或重试），而你希望编译器强制要求每一种都得到处理。
- 你正在构建一个[函数式核心，命令式外壳](../函数式核心-命令式外壳/)设计，并希望核心返回值而不是抛出异常。
- 你集成了会抛出异常的库，并希望把它们的异常控制在一个边界处，而不是让它们泄漏到你的领域代码之中。
- 校验和解析管道，其中每一个阶段都会细化数据（参见[解析，而非验证](../解析-而非验证/)）。

## 何时不使用

- 唯一的失败是程序员的错误或真正无法恢复的故障（内存耗尽、被损坏的状态）。让它们抛出异常并崩溃；把它们包装在 `Result` 中只会增加繁文缛节而没有好处。
- 你需要收集每一个错误，而不是在第一个错误处停止，就像在一个有十个字段的表单中那样。使用一种累积式的校验风格（一个作用于错误的[应用函子](../应用函子/)），而不是短路。
- 流程只有一两个步骤。一个普通的 `if` 比一个组合子库更清晰。
- 你的团队或代码库坚定地基于异常，而一座孤零零的 `Result` 岛屿会迫使你在每一个边界处不断地进行转换。
- 控制流确实会分支（根据数据执行不同的步骤、循环、重试）。一条铁路是线性的；把分支逻辑硬塞进去会产生无法阅读的嵌套 lambda。把它编写为返回一个 `Result` 的普通代码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 正常路径读起来就是一个由有名字的领域步骤组成的列表。 | 需要一套新来者必须学习的小词汇（`andThen`、`map`、`tee`）。 |
| 每一个预期之中的失败在返回类型中都是可见的。 | 错误类型必须被统一，这可能意味着子系统之间的样板式 `mapError` 调用。 |
| 穷尽性检查在编译时就能发现未被处理的失败种类。 | 栈跟踪的用处更小了，因为失败是值，而不是被抛出的错误。 |
| 步骤小巧、纯粹，并且单元测试起来微不足道。 | 异步步骤需要一套并行的适配器，或者一个能处理 promise 的库。 |
| 异常被控制在显式的边界处。 | 短路会隐藏后面的错误，这对于表单式的校验来说是错误的。 |
| 添加一个步骤只是一行代码的改动。 | 过度使用会把简单的代码变成无点风格的谜题。 |

核心矛盾在于可见性与繁文缛节之间。ROP 让失败路径变得显式并且可检查，当失败路径很多并且对调用方很重要时，这会带来丰厚的回报。当失败很罕见、无法恢复或者无关紧要时，同样的显式性就变成了噪音。Wlaschin 本人写了一篇后续文章“Against Railway-Oriented Programming”，告诫人们不要把这种技术用于一切：把它用于领域错误，而不是用于每一个可以想到的故障。

## 实现要点

- **在生产环境中优先使用一个库。** 在 TypeScript 中，neverthrow、fp-ts（`Either` 和 `TaskEither`）以及 Effect 提供了类似 `Result` 的类型，带有异步支持、良好的类型推断以及 `pipe`。上面手工编写的版本适合学习，也适合小型代码库。
- **异步铁路。** 真实的步骤会访问数据库。要么让每一个适配器都接受 `Promise<Result<T, E>>`，要么使用一个专门的异步结果类型。不要把会抛出异常的 `async` 函数与返回失败的函数混在一起；每一层选择一种约定。
- **错误是数据。** 给每一个错误一个 `kind` 判别字段，以及一个调用方采取行动所需要的字段。避免只包装一条字符串消息；那样你就失去了进行匹配的能力。
- **领域错误与恐慌。** 让 `tryCatch` 保持狭窄。捕获每一个异常并把它变成 `PaymentDeclined`，也会把一个来自缺陷的 `TypeError` 转换为一个业务结果。检查原因，并重新抛出你不认识的东西。
- **副作用与顺序。** `tee` 只在成功轨道上运行。如果你需要“总是运行”的行为（在一次失败的扣款之后释放一个库存预留），就在边缘处或者在一个专门的步骤中把这种补偿显式地表达出来；铁路不会替你做这件事。
- **测试。** 用落在每一条轨道上的输入测试每一个道岔函数，然后用一个在每一个步骤处失败的桩依赖来测试管道，并断言到达的是正确的错误种类。

## 已知应用

- Scott Wlaschin 的 F# 演讲以及 *Domain Modeling Made Functional* 一书在整个接单示例中都使用了 ROP。
- Rust 的 `Result` 类型和 `?` 运算符在语言本身之中实现了同样的短路组合。
- TypeScript 库 neverthrow、fp-ts 和 Effect 提供了铁路风格的结果类型和组合子。
- Haskell 的 `Either` 单子以及带有 for 推导式的 Scala 的 `Either`，是以单子的名字出现的同一个思想。

## 相关模式

- [结果类型](../结果类型/)：ROP 所组合的双轨数据类型；ROP 是组合风格，Result 是值。
- [单子](../单子/)：`andThen` 是单子式的 bind；ROP 是对 `Either` 单子的一种友好的、领域优先的解释。
- [选项类型](../选项类型/)：一个“单轨带缺口”的亲戚，用于没有解释的缺失。
- [函数组合](../函数组合/)：ROP 就是组合，针对其输出有两种形态的函数进行了调整。
- [应用函子](../应用函子/)：当你需要累积所有的错误、而不是在第一个错误处停止时的替代方案。
- [快速失败](../快速失败/)：短路轨道所强制执行的原则。
- [解析，而非验证](../解析-而非验证/)：每一个步骤都返回一个更加精细的类型，这自然地契合一条铁路。
- [函数式核心，命令式外壳](../函数式核心-命令式外壳/)：拆开最终结果的边缘处理器属于外壳。

## 参考文献与延伸阅读

- Scott Wlaschin，“Railway Oriented Programming”，fsharpforfunandprofit.com，2014 年。原始的演讲、幻灯片和文章。<https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin，“Against Railway-Oriented Programming”，fsharpforfunandprofit.com，2019 年。何时不应使用这种技术。<https://fsharpforfunandprofit.com/posts/against-railway-oriented-programming/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Eugenio Moggi，“Notions of computation and monads”，*Information and Computation* 93(1)，1991 年。用诸如失败之类的效果组合计算背后的理论。
- Philip Wadler，“Monads for functional programming”，载于 *Advanced Functional Programming*，Lecture Notes in Computer Science 925，Springer，1995 年。
- Rust 文档，“Module std::result”。<https://doc.rust-lang.org/std/result/>
- neverthrow，用于 JavaScript 和 TypeScript 的类型安全的错误。<https://github.com/supermacro/neverthrow>
- fp-ts 文档。<https://gcanti.github.io/fp-ts/>
- Wikipedia，“Result type”。<https://en.wikipedia.org/wiki/Result_type>
