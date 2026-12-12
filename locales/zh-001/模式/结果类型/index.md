---
title: 结果类型
slug: 结果类型
category: functional
kind: pattern
summary: 从一个可能失败的函数中返回一个成功值或者一个带类型的错误，使预期之中的失败出现在签名中，并由编译器让调用方处理它们，而不是把它们隐藏在异常之中。
aliases:
  - Either
  - Expected
  - Outcome
tags:
  - functional-programming
  - error-handling
  - type-safety
  - domain-modeling
related:
  - 选项类型
  - 面向铁路编程
  - 单子
  - 应用函子
  - 用异常控制流程
  - 以异常取代错误码
  - 代数数据类型
  - 解析-而非验证
---
# 结果类型

## 概要

一个结果类型是一个要么是 `Ok(value)`、要么是 `Err(error)` 的值。一个可能以预期的方式失败的函数返回 `Result<T, E>` 而不是抛出异常，所以它的签名同时列出了它产生什么以及它可能如何失败，而调用方必须先查看结果，然后才能使用值。如果 `E` 是一个可辨识联合，编译器甚至可以检查每一种失败是否都得到了处理。异常保留给缺陷和真正意料之外的故障；结果承载的是作为业务一部分的失败。

## 别名

Either（Haskell、Scala、fp-ts），按照约定 `Left` 持有错误，而 `Right` 持有成功。C++23 中的 `std::expected`。Outcome，或者某些库中的“Try”类型，它专门包装一个被捕获的异常。

## 意图

让预期之中的失败作为普通的值成为一个函数的类型的一部分，使它们不会被悄无声息地忽略，可以被穷尽地处理，并且可以用与成功相同的工具进行组合。

## 问题

一个订单服务有一个 `placeOrder` 函数。它可能以至少四种属于正常业务的方式失败：一件商品缺货、配送地址无法送达、卡被拒绝，或者优惠券已过期。当前的代码对所有这些情况都抛出异常：

```typescript
async function placeOrder(input: PlaceOrderInput): Promise<Order> {
  const items = await reserveStock(input.lines);          // throws OutOfStockError
  const address = validateAddress(input.address);          // throws AddressError
  await chargeCard(input.paymentToken, total(items));      // throws CardDeclinedError
  return saveOrder(items, address);
}
```

签名说的是“返回一个订单”。它没有说明这四种失败，所以 HTTP 处理器捕获 `unknown`，用 `instanceof` 对作者记得的那些错误类进行检查，并对其余的情况落入一个 500。当一个队友添加了第五种失败（一次欺诈检查）时，编译器中没有任何东西告诉处理器、移动应用或批量导入器有一个新的情况存在。持有一张被标记的卡的客户看到的是“出了点问题”，而不是“请联系您的银行”。与此同时，一个真正的缺陷，例如由一个缺失字段导致的 `TypeError`，与一张被拒绝的卡穿过的是同样的 `catch` 块，并以同样的级别被记录下来。

[异常处理](https://en.wikipedia.org/wiki/Exception_handling)对于直接的调用方无能为力的故障来说非常出色。对于调用方被期望去处理的结果，它并不合适，因为异常在 TypeScript 签名中是不可见的，并且会以非局部的方式传播。

## 背景与制约因素

- **有些失败是业务结果。** 一张被拒绝的卡并不是一次崩溃；每一个调用方都必须决定要显示什么或做什么。
- **签名应当说出真相。** 如果一个函数可能以四种方式失败，读者和编译器都应当看到它们。
- **将会添加新的失败种类。** 你希望编译器指出每一个必须处理一个新情况的地方。
- **缺陷必须保持响亮。** 意料之外的故障不应当被悄悄地转换为“业务错误”并被吞掉。
- **错误处理不应当埋没正常路径。** 手工检查每一个步骤可能会淹没逻辑。
- **生态系统会抛出异常。** 库、`fetch` 和 `JSON.parse` 使用异常；你需要一个让它们变成结果的边界。

## 解决方案

把 `Result<T, E>` 定义为一个有两种情况的[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)，并让可能失败的领域函数返回它。把 `E` 建模为它自己的、由具体失败组成的可辨识联合，每一种失败都带有调用方做出响应所需要的数据（哪一个 SKU 缺货、卡网络给出了哪一个拒绝原因）。

然后调用方会做以下三件事之一：

- **处理**结果，通过对它进行 switch，理想情况下是穷尽地进行。
- **传播**它：如果它是一个错误，就原样返回它；否则就带着值继续。Rust 的 `?` 运算符用一个字符就做到了这一点；在 TypeScript 中，它是一次提前的 `return`。
- **转换**它，使用组合子：`map` 改变成功的值（Result 是一个[函子](../函子/)），`mapErr` 改变错误，而 `andThen` 串联另一个可能失败的步骤（Result 是一个[单子](../单子/)）。把结果首尾相连地串联起来，就是[面向铁路编程](../面向铁路编程/)所描述、并画成两条平行轨道的风格。

参与者有：

- **`Result<T, E>`**，带有 `Ok<T>` 和 `Err<E>` 两种情况。
- **领域错误类型**，一个描述预期之中的失败的封闭联合。
- **可能失败的函数**，它们返回结果。
- **边界适配器**，它们把来自库的被抛出的异常转换为结果，并把结果转换回 HTTP 响应、消息或退出码。

保持清晰的划分。结果用于调用方可以合理地采取行动的失败。异常（或者 Rust 的 `panic!`）用于被违反的不变量，以及附近没有任何人能够修复的故障。把两者混在一起，例如捕获每一个异常并把它包装为一个结果，会抹去这种区别。

## 结构

```mermaid
flowchart LR
    I["PlaceOrderInput"] --> R["reserveStock"]
    R -- "Ok" --> A["validateAddress"]
    A -- "Ok" --> C["chargeCard"]
    C -- "Ok" --> S["Ok(Order)"]
    R -- "Err: out-of-stock" --> E["Err(PlaceOrderError)"]
    A -- "Err: undeliverable-address" --> E
    C -- "Err: card-declined" --> E
    E --> H["handler: exhaustive switch to HTTP response"]
    S --> H
```

每一个步骤要么把一个成功传给下一个步骤，要么转向错误轨道，而一旦进入错误轨道，剩余的步骤就会被跳过。末尾的处理器接收一个单一的 `Result`，并把每一种情况，成功以及每一种错误，都映射为一个响应。向联合中添加一种新的错误，会让处理器在处理那种情况之前无法通过编译。

## 示例

核心类型以及几个组合子：

```typescript
type Result<T, E> = { readonly ok: true; readonly value: T } | { readonly ok: false; readonly error: E };

const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

const Result = {
  map: <T, U, E>(r: Result<T, E>, f: (t: T) => U): Result<U, E> => (r.ok ? ok(f(r.value)) : r),
  mapErr: <T, E, F>(r: Result<T, E>, f: (e: E) => F): Result<T, F> => (r.ok ? r : err(f(r.error))),
  andThen: <T, U, E, F>(r: Result<T, E>, f: (t: T) => Result<U, F>): Result<U, E | F> => (r.ok ? f(r.value) : r),
};

// Boundary adapter: turn a throwing promise into a result, with a chosen error mapping.
async function fromPromise<T, E>(promise: Promise<T>, onError: (cause: unknown) => E): Promise<Result<T, E>> {
  try {
    return ok(await promise);
  } catch (cause) {
    return err(onError(cause));
  }
}
```

领域错误是一个封闭的联合，每一种情况都携带着一个调用方所需要的东西：

```typescript
type PlaceOrderError =
  | { kind: "out-of-stock"; sku: string; available: number }
  | { kind: "undeliverable-address"; reason: string }
  | { kind: "card-declined"; declineCode: string }
  | { kind: "payment-provider-unavailable" };

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
interface Address { line1: string; postalCode: string; country: string }
interface PlaceOrderInput { customerId: string; lines: OrderLine[]; address: Address; paymentToken: string }
interface Order { id: string; totalCents: number; chargeId: string }

declare function reserveStock(lines: OrderLine[]): Promise<Result<OrderLine[], PlaceOrderError>>;
declare function chargeCardApi(token: string, cents: number): Promise<{ chargeId: string }>;
declare function saveOrder(input: PlaceOrderInput, totalCents: number, chargeId: string): Promise<Order>;

const SHIPPABLE = new Set(["US", "CA"]);

function validateAddress(address: Address): Result<Address, PlaceOrderError> {
  if (!SHIPPABLE.has(address.country)) return err({ kind: "undeliverable-address", reason: `We do not ship to ${address.country}` });
  if (address.postalCode.trim() === "") return err({ kind: "undeliverable-address", reason: "Postal code is required" });
  return ok(address);
}

class CardDeclined extends Error {
  constructor(public readonly code: string) { super(`card declined: ${code}`); }
}
```

工作流通过提前返回来传播错误，这是 Rust 的 `?` 在 TypeScript 中的写法。支付适配器决定哪些异常是业务结果；其他任何东西都会作为它本来的样子，即一个缺陷，被重新抛出：

```typescript
async function chargeCard(token: string, cents: number): Promise<Result<string, PlaceOrderError>> {
  const charged = await fromPromise(chargeCardApi(token, cents), (cause): PlaceOrderError => {
    if (cause instanceof CardDeclined) return { kind: "card-declined", declineCode: cause.code };
    if (cause instanceof TypeError) throw cause; // a programming error, not a business outcome
    return { kind: "payment-provider-unavailable" };
  });
  return Result.map(charged, (c) => c.chargeId);
}

async function placeOrder(input: PlaceOrderInput): Promise<Result<Order, PlaceOrderError>> {
  const address = validateAddress(input.address);
  if (!address.ok) return address;

  const reserved = await reserveStock(input.lines);
  if (!reserved.ok) return reserved;

  const totalCents = reserved.value.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0);
  const charge = await chargeCard(input.paymentToken, totalCents);
  if (!charge.ok) return charge;

  return ok(await saveOrder(input, totalCents, charge.value));
}
```

在边缘处，一个穷尽的 switch 把每一种结果映射为一个响应。`never` 检查让一种新的错误在这里成为一个编译错误，直到有人决定如何呈现它：

```typescript
interface HttpResponse { status: number; body: unknown }

function toHttp(result: Result<Order, PlaceOrderError>): HttpResponse {
  if (result.ok) return { status: 201, body: result.value };
  const e = result.error;
  switch (e.kind) {
    case "out-of-stock":
      return { status: 409, body: { message: `Only ${e.available} left of ${e.sku}`, sku: e.sku } };
    case "undeliverable-address":
      return { status: 422, body: { message: e.reason } };
    case "card-declined":
      return { status: 402, body: { message: "Your card was declined. Please contact your bank.", code: e.declineCode } };
    case "payment-provider-unavailable":
      return { status: 503, body: { message: "Payments are temporarily unavailable. Please try again." } };
    default: {
      const unhandled: never = e;
      throw new Error(`Unhandled error: ${JSON.stringify(unhandled)}`);
    }
  }
}
```

## 何时使用

- 一个函数有调用方被期望去处理的失败模式：校验、违反业务规则、带有原因的未找到、被拒绝的支付、冲突。
- 你希望失败的集合在签名中是可见的并被穷尽地检查，使添加一种失败会迫使每一个使用者做出响应。
- 失败需要结构化的数据（哪一个 SKU、哪一个字段、哪一个拒绝代码），而不仅仅是一条消息。
- 你组合许多可能失败的步骤，并希望有一种统一的方式来串联它们，就像在[面向铁路编程](../面向铁路编程/)中那样。
- 你希望在日志、度量和告警中，在预期之中的结果（结果）与缺陷（异常）之间有一条清晰的界线。

## 何时不使用

- 对于编程错误和被破坏的不变量：空引用解引用、不可能的状态、失败的断言。抛出异常，响亮地崩溃，然后修复代码。
- 对于调用链中没有任何调用方能够处理的故障，例如内存耗尽或者启动时被损坏的配置。让它们传播到一个顶层处理器。
- 当唯一的失败是“没有值”而原因并不重要时。一个[选项类型](../选项类型/)更简单。
- 当你需要收集每一个失败时，就像在表单校验中那样。一个短路的结果会在第一个错误处停止；使用一个累积式的校验，即一个[应用函子](../应用函子/)。
- 在一个围绕异常构建的小代码库或薄薄的脚本中，在那里结果只会在下一次调用时又被转换回异常。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 预期之中的失败在签名中是可见的 | 比抛出异常更冗长；每一个步骤都必须检查或传播 |
| 由编译器强制执行的穷尽处理 | TypeScript 没有 `?` 运算符，所以传播意味着提前返回或组合子链条 |
| 错误是携带着结构化数据的带类型的值 | 异步代码混合了 `Promise` 和 `Result`，而没有一个库时这种组合很笨拙 |
| 业务失败与缺陷之间的清晰分离 | 把每一个异常都包装为一个结果会破坏这种分离 |
| 可以与 `map`、`andThen` 和模式匹配组合 | 错误联合会增长，并且必须在层与层之间进行映射 |

核心矛盾在于显式性与噪音之间。结果让每一条失败路径都变得可见，这正是你对于用户所看到的失败想要的，也正是你对于那一百个只有顶层处理器才能应对的不太可能发生的故障所不想要的。有意地划定界线：对业务有相应策略的结果使用结果，对其他一切使用异常，并在边界处设置把一种转换为另一种的适配器。

## 实现要点

- **按操作而不是全局地保存错误联合。** 一个只列出下单失败的 `PlaceOrderError`，比一个有六十种情况的 `AppError` 更有用。用 `mapErr` 在层与层之间进行映射。
- **在边界处转换。** 用一个像 `fromPromise` 这样的适配器包装会抛出异常的库，但只映射你理解的那些异常；重新抛出其余的异常。
- **返回 `Promise<Result<T, E>>`，而不是一个以 `E` 拒绝的 promise。** 一个被拒绝的 promise 又是一个异常，而它的类型是 `any`。
- **在大量使用时借助一个库。** neverthrow、Effect 和 fp-ts 提供了 `ResultAsync`、基于生成器的语法或 `Either`，它们大大减少了样板代码。
- **不要忽略结果。** Rust 把 `Result` 标记为 `#[must_use]`；在 TypeScript 中，标记浮动 promise 的 lint 规则无法发现一个未被使用的结果，所以代码审查和命名会有所帮助。
- **在测试之外避免 `unwrap`。** 它会把一个预期之中的失败重新变成一次崩溃。
- **优先使用它而不是错误码。** 一个结果是一个由编译器跟踪的、带类型的、结构化的错误码。重构手法[以异常取代错误码](../以异常取代错误码/)从相反的方向解决了同样的“被忽略的错误码”问题；按失败的种类而不是按代码库来选择。

## 已知应用

- Rust 的 `Result<T, E>`，可恢复错误的默认错误机制，带有用于传播的 `?` 运算符。
- Haskell 的 `Either` 和 `ExceptT`；Scala 的 `Either` 和 Cats 的 `EitherT`。
- Swift 的 `Result`，在 Swift 5 中被添加到标准库中。
- Kotlin 的 `Result` 和 Arrow 的 `Either`；F# 的 `Result` 类型，在面向铁路的风格中被大量使用。
- C++23 的 `std::expected`。
- TypeScript 库 neverthrow、Effect 和 fp-ts。
- Go 返回 `(value, error)` 对的约定是一个没有和类型的近亲，所以没有任何东西能阻止一个调用方在不检查错误的情况下使用值。

## 相关模式

- [选项类型](../选项类型/)：没有原因的缺失；Result 增加了原因。
- [面向铁路编程](../面向铁路编程/)：一种把返回结果的函数组合成双轨管道的风格。
- [单子](../单子/)：Result 的 `andThen` 是单子式的 `flatMap`，这就是为什么它会短路。
- [应用函子](../应用函子/)：当你需要每一个错误、而不是第一个错误时的累积式替代方案。
- [用异常控制流程](../用异常控制流程/)：结果常常会取代的那种反模式。
- [以异常取代错误码](../以异常取代错误码/)：相反的做法，适用于调用方无法处理的失败。
- [代数数据类型](../代数数据类型/)：Result 是一个有两种情况的和类型，而它的错误通常是另一个和类型。
- [解析-而非验证](../解析-而非验证/)：解析器天然地返回结果，把原始输入变成带类型的值或者带有解释的失败。

## 参考文献与延伸阅读

- Steve Klabnik 和 Carol Nichols，*The Rust Programming Language*，第 9.2 章“Recoverable Errors with Result”。<https://doc.rust-lang.org/book/ch09-02-recoverable-errors-with-result.html>
- *The Rust Standard Library* 文档，“Module std::result”。<https://doc.rust-lang.org/std/result/>
- Scott Wlaschin，“Railway Oriented Programming”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/rop/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Joe Duffy，“The Error Model”，2016 年。来自 Midori 项目的、对错误码、异常和带类型的结果的详细比较。<https://joeduffyblog.com/2016/02/07/the-error-model/>
- Swift Evolution，“SE-0235: Add Result to the Standard Library”。<https://github.com/swiftlang/swift-evolution/blob/main/proposals/0235-add-result.md>
- Haskell `base` 库文档，“Data.Either”。<https://hackage.haskell.org/package/base/docs/Data-Either.html>
- neverthrow。<https://github.com/supermacro/neverthrow>
- Wikipedia，“Result type”。<https://en.wikipedia.org/wiki/Result_type>
