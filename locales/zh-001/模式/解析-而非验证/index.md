---
title: 解析，而非验证
slug: 解析-而非验证
category: functional
kind: pattern
summary: 在边界处通过把不受信任的输入转换为一个更精确的类型来对它进行一次检查，使程序的其余部分得到的是检查已经通过的证明，而不是再次检查。
aliases:
  - 在边界处解析
  - Parse at the Boundary
tags:
  - type-driven-design
  - input-handling
  - correctness
  - security
related:
  - 让非法状态无法表示
  - 智能构造器
  - 品牌类型
  - 输入验证
  - 结果类型
  - 解析器组合子
  - 防腐层
  - 快速失败
---
# 解析，而非验证

## 概要

一个验证器查看输入，回答是或否，然后把*同一个类型宽松的值*交给下一步。一个解析器查看输入，然后要么失败，要么返回一个*新的、更精确的值*，它的类型记录了检查过什么。“解析，而非验证”说的是：在不受信任的数据进入你的程序的每一个边界处，编写解析器，而不是验证器，使下游的代码可以依赖于类型，而不是依赖于某个人在某个地方已经检查过的希望。

## 别名

在边界处解析（parse at the boundary）。“Parse, don't validate”这个说法是 Alexis King 2019 年那篇为这个模式命名的文章的标题。

## 意图

通过让检查步骤在类型系统中返回证据，而后面的代码要求这个证据作为输入，使未经检查的数据不可能到达那些假定它已经被检查过的代码。

## 问题

一个订单 API 接收来自一个移动应用的 JSON。处理器以一个验证函数开始：

```typescript
function validateOrderRequest(body: any): void {
  if (!Array.isArray(body.items) || body.items.length === 0) throw new Error("items required");
  for (const item of body.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 1) throw new Error("bad quantity");
  }
  if (typeof body.email !== "string" || !body.email.includes("@")) throw new Error("bad email");
}
```

在 `validateOrderRequest(body)` 返回之后，`body` 仍然是 `any`。定价函数执行 `body.items[0].sku`，而编译器欣然接受了它，尽管没有任何东西检查过 `sku`。第二个端点重用了定价函数，却忘记了调用验证器。一次重构把验证移到了一个已经使用了 `body.email` 的调用之后。六个月之后，`items` 在一条路径上可能为空，一个为 `0` 的数量在另一条路径上溜了过去，而有人在定价代码的深处添加了一个防御性的 `if (items.length === 0) return 0`，它悄无声息地把一个订单定价为零。

这种把检查散布在整个处理代码之中的做法，就是语言理论安全（LangSec）社区所说的“霰弹枪式解析”（shotgun parsing）。每一个检查都在某个地方，所以没有一个检查位于你可以依赖的任何地方。

## 背景与制约因素

- **输入是不受信任的。** 来自网络、文件、队列或环境变量的任何东西都可能是格式错误的或者恶意的。
- **领域代码想要保证。** 定价逻辑应当可以假定一个由正数数量组成的非空列表，而无需再次检查。
- **检查会与使用相偏离。** 当验证与使用分离时，添加一个新的字段或一条新的路径会在没有任何错误的情况下打破它们之间的联系。
- **尽早失败，只失败一次。** 在任何副作用之前拒绝错误的输入，可以避免处理到一半的请求。
- **错误报告很重要。** 客户端应当得到一个负载的所有问题以及它们的路径，而不仅仅是第一个异常。
- **TypeScript 的类型在运行时会消失。** `JSON.parse` 输出上的一个类型注解是一个承诺，而不是一次检查。

## 解决方案

为每一个边界类型编写一个函数，它接受 `unknown`，并返回一个精确的领域类型或者一个结构化的错误，通常以一个[结果类型](../结果类型/)的形式。精确的类型应当让被检查的性质成为它的形态的一部分：

- 一个非空列表变成 `readonly [T, ...T[]]`，而不是 `T[]`。
- 一个正整数数量变成一个只有解析器才能创建的[品牌类型](../品牌类型/) `Quantity`。
- 一个电子邮件变成 `Email`，而不是 `string`。
- 相互排斥的选项变成一个联合，遵循[让非法状态无法表示](../让非法状态无法表示/)。

在边缘处调用解析器一次：HTTP 处理器、消息消费者、配置加载器。内部的一切都只接受被解析过的类型。如果一个函数需要一个非空列表，它的参数类型就会说明这一点，而得到一个非空列表的唯一方式是通过一个解析器或一个[智能构造器](../智能构造器/)。

参与者有：

- **原始输入**：来自外部的 `unknown` 数据。
- **解析器**：从原始输入到 `Result<DomainType, ParseError[]>` 的完全函数，由针对字段和基本类型的更小的解析器组合而成，通常借助[解析器组合子](../解析器组合子/)或一个模式库。
- **领域类型**：其构造被限制在解析器之中的精确类型。
- **领域代码**：接受领域类型、并且从不再次检查它们的函数。

与普通的[输入验证](../输入验证/)的区别在于输出。输入验证作为一种安全控制，决定是否接受数据。解析也会做出决定，然后*改变类型*，使这个决定被记住。两者协同工作：解析器正是你的验证规则运行的地方。

## 结构

```mermaid
flowchart LR
    RAW[unknown JSON] --> P{parsePlaceOrder}
    P -->|ok| CMD[PlaceOrder: NonEmpty of OrderLine, Email]
    P -->|error| ERR[400 with list of problems]
    CMD --> PRICE[priceOrder]
    CMD --> RESERVE[reserveStock]
    PRICE --> OUT[Order]
    RESERVE --> OUT
```

只有一道门。数据要么穿过解析器并以一个精确的类型出来，要么被拒绝，并列出每一个问题。`priceOrder` 和 `reserveStock` 无法用原始输入来调用，因为它们的参数类型要求的是被解析过的形式。

## 示例

一个小的手工编写的解析器工具包让这个示例保持自成一体。在一个真实的项目中，一个模式库会生成其中的大部分。

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });

interface ParseError { path: string; message: string }

type NonEmpty<T> = readonly [T, ...T[]];
type Sku = string & { readonly __brand: "Sku" };
type Quantity = number & { readonly __brand: "Quantity" };
type Email = string & { readonly __brand: "Email" };

interface OrderLine { readonly sku: Sku; readonly quantity: Quantity }
interface PlaceOrder {
  readonly customerEmail: Email;
  readonly lines: NonEmpty<OrderLine>;
  readonly delivery: { readonly kind: "pickup"; readonly storeId: string } | { readonly kind: "ship"; readonly postalCode: string };
}

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);

function parseSku(x: unknown, path: string): Result<Sku, ParseError[]> {
  return typeof x === "string" && /^[A-Z0-9-]{3,32}$/.test(x)
    ? ok(x as Sku)
    : err([{ path, message: "expected an uppercase SKU of 3 to 32 characters" }]);
}

function parseQuantity(x: unknown, path: string): Result<Quantity, ParseError[]> {
  return typeof x === "number" && Number.isInteger(x) && x >= 1 && x <= 999
    ? ok(x as Quantity)
    : err([{ path, message: "expected an integer from 1 to 999" }]);
}

function parseEmail(x: unknown, path: string): Result<Email, ParseError[]> {
  return typeof x === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)
    ? ok(x.toLowerCase() as Email)
    : err([{ path, message: "expected an email address" }]);
}

function parseLine(x: unknown, path: string): Result<OrderLine, ParseError[]> {
  if (!isRecord(x)) return err([{ path, message: "expected an object" }]);
  const sku = parseSku(x.sku, `${path}.sku`);
  const quantity = parseQuantity(x.quantity, `${path}.quantity`);
  if (sku.ok && quantity.ok) return ok({ sku: sku.value, quantity: quantity.value });
  return err([...(sku.ok ? [] : sku.error), ...(quantity.ok ? [] : quantity.error)]);
}

function parseLines(x: unknown, path: string): Result<NonEmpty<OrderLine>, ParseError[]> {
  if (!Array.isArray(x)) return err([{ path, message: "expected an array" }]);
  const results = x.map((item, i) => parseLine(item, `${path}[${i}]`));
  const errors = results.flatMap((r) => (r.ok ? [] : r.error));
  if (errors.length > 0) return err(errors);
  const [first, ...rest] = results.flatMap((r) => (r.ok ? [r.value] : []));
  return first === undefined ? err([{ path, message: "expected at least one line" }]) : ok([first, ...rest]);
}

function parseDelivery(x: unknown, path: string): Result<PlaceOrder["delivery"], ParseError[]> {
  if (isRecord(x) && x.kind === "pickup" && typeof x.storeId === "string") return ok({ kind: "pickup", storeId: x.storeId });
  if (isRecord(x) && x.kind === "ship" && typeof x.postalCode === "string" && x.postalCode.trim() !== "") {
    return ok({ kind: "ship", postalCode: x.postalCode.trim() });
  }
  return err([{ path, message: 'expected { kind: "pickup", storeId } or { kind: "ship", postalCode }' }]);
}

export function parsePlaceOrder(body: unknown): Result<PlaceOrder, ParseError[]> {
  if (!isRecord(body)) return err([{ path: "$", message: "expected a JSON object" }]);
  const email = parseEmail(body.customerEmail, "$.customerEmail");
  const lines = parseLines(body.lines, "$.lines");
  const delivery = parseDelivery(body.delivery, "$.delivery");
  if (email.ok && lines.ok && delivery.ok) {
    return ok({ customerEmail: email.value, lines: lines.value, delivery: delivery.value });
  }
  return err([email, lines, delivery].flatMap((r) => (r.ok ? [] : r.error)));
}
```

领域代码接受被解析过的类型并信任它们。看看 `priceOrder` 不再需要做的事情：没有空检查，没有数量检查，没有 `any`。

```typescript
declare function unitPriceCents(sku: Sku): number;

function priceOrder(order: PlaceOrder): number {
  const subtotal = order.lines.reduce((sum, line) => sum + unitPriceCents(line.sku) * line.quantity, 0);
  const shipping = order.delivery.kind === "ship" ? 599 : 0;
  return subtotal + shipping;
}

function largestLine(lines: NonEmpty<OrderLine>): OrderLine {
  // No "if empty" branch needed: the type guarantees lines[0] exists.
  return lines.reduce((best, line) => (line.quantity > best.quantity ? line : best), lines[0]);
}

// The HTTP handler is the only place raw input appears.
async function handlePlaceOrder(request: Request): Promise<Response> {
  const parsed = parsePlaceOrder(await request.json().catch(() => null));
  if (!parsed.ok) {
    return Response.json({ errors: parsed.error }, { status: 400 });
  }
  const order = parsed.value;
  return Response.json({ totalCents: priceOrder(order), biggestItem: largestLine(order.lines).sku });
}
```

一个带有空的 `lines` 数组和一个为零的数量的请求会得到一个单一的 400 响应，列出两个问题以及它们的路径。一个通过了检查的请求会被交给其类型证明了它格式正确的代码。

## 何时使用

- 数据跨越一个信任边界：HTTP 请求体、查询字符串、消息负载、文件、环境变量、由其他系统写入的数据库行。
- 下游的好几个函数原本会再次检查同样的条件，或者更糟，假定别人已经检查过了。
- 你有类型可以承载的不变量：非空性、范围、格式、相互排斥的选项。
- 配置加载：在启动时把 `process.env` 解析为一个带类型的配置对象，并在任何东西缺失时快速失败，而不是在整个代码中临时地读取字符串。
- 你想要列出所有问题以及它们位置的错误响应。

## 何时不使用

- 检查依赖于在解析之后可能发生变化的可变外部状态，例如“优惠券代码存在并且未被使用”。在边界处解析*格式*，但在使用的地方、在事务之内检查*可用性*。
- 数据对你来说是不透明的，例如一个你存储并原样返回的二进制大对象。检查大小限制，然后继续。
- 已经在交换精确类型的模块之间的内部调用。再次解析会增加代价而不增加安全性。
- 类型系统无法有用地承载这个性质，而一个品牌类型会是噪音，例如一个唯一的规则是最大长度的自由文本评论。一个普通的检查就可以了。
- 输入已经受信任、并且为每一条消息分配新对象代价太高的热路径。先进行度量；通常并非如此。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 检查只在一个已知的地方、在任何副作用之前发生一次 | 需要为每一个边界类型编写精确的类型、品牌和解析器代码 |
| 下游的代码在构造上就无法接收未经检查的数据 | 品牌在解析器之内需要类型转换，必须通过审查让它们保持诚实 |
| 没有散布在领域代码之中的防御性检查 | 解析会分配新的值；通常可以忽略不计，偶尔可以测量出来 |
| 错误可以被收集起来，并带着路径进行报告 | 过于精确的类型可能会让简单的测试设置起来很冗长 |
| 关闭了“忘记在这条路径上进行验证”这一类安全缺陷 | 只检查在解析时可以知道的东西；对于外部状态，检查时间与使用时间的问题仍然适用 |

核心矛盾在于精确与便利之间。一个返回 `PlaceOrder` 而不是 `void` 的解析器，迫使你命名并定义精确的类型，这在第一天就是更多的代码。作为交换，类型系统此后会在每一个地方承载这个保证，而这正是验证器失败的地方：不是在检查处，而是在检查与使用之间的距离上。

## 实现要点

- **接受 `unknown`，永远不要接受 `any`。** `unknown` 迫使你在使用之前进行收窄；`any` 会让未经检查的访问悄无声息地通过。
- **在规模较大时使用一个模式库。** Zod、Valibot、io-ts 和 Effect Schema 让你只需声明一次模式，就能同时推导出解析器和 TypeScript 类型。确保库的输出类型是精确的那个，包括品牌。
- **累积错误**，而不是在第一个错误时抛出异常，使客户端可以在一次往返中修复所有问题。一个[应用函子](../应用函子/)是实现这一点的通用形态。
- **在解析时进行规范化。** 把电子邮件转为小写或者修剪空白属于解析器，使每一个下游的值都是规范的。
- **把品牌类型转换保留在解析器和智能构造器之内。** 一条标记出这些模块之外的 `as Sku` 的 lint 规则会让保证保持诚实。
- **也要解析输出。** 来自第三方 API 的响应对你来说是输入。在一个[防腐层](../防腐层/)处解析它们，可以在边缘处发现上游的契约变化。
- **在副作用之前失败。** 在预留库存或对卡进行扣款之前解析整个请求，秉承[快速失败](../快速失败/)的精神。

## 已知应用

- Haskell 的 `aeson` 库通过 `FromJSON` 实例把 JSON 解码为带类型的值，这是这种方法在 Alexis King 的文章所使用的语言中的日常形式。
- Zod、Valibot 和 Effect Schema 是被广泛使用的 TypeScript 库，它们的 `parse` 函数返回带类型的值或结构化的错误。
- Elm 的 JSON 解码器是把 JSON 带入一个 Elm 程序的唯一方式，所以所有的外部数据在设计上都会在边界处被解析。
- Rust 的 `serde` 派生出产生完全带类型的结构体或者失败的反序列化器，而 `TryFrom` trait 是为新类型编写解析器的惯用方式。

## 相关模式

- [让非法状态无法表示](../让非法状态无法表示/)：定义精确的类型；这个模式是原始数据如何被转变为它们的方式。
- [智能构造器](../智能构造器/)：针对单个值类型的解析器；针对更大结构的解析器由它们构建而成。
- [品牌类型](../品牌类型/)：让类型记住一次检查的 TypeScript 技术。
- [输入验证](../输入验证/)：安全控制；一个解析器是一个还会返回证据的验证器。
- [结果类型](../结果类型/)：一个解析器通常的返回类型。
- [解析器组合子](../解析器组合子/)：一种用小的解析器构建大的解析器的方式。
- [防腐层](../防腐层/)：在边界处解析并转换另一个系统的模型。
- [快速失败](../快速失败/)：尽可能早地拒绝错误的输入。

## 参考文献与延伸阅读

- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Len Sassaman、Meredith L. Patterson、Sergey Bratus 和 Anna Shubina，“The Halting Problems of Network Stack Insecurity”，*;login:* 36(6)，USENIX，2011 年。关于在处理输入之前完整地识别它的 LangSec 论文。
- LangSec：语言理论安全，项目网站。<https://langsec.org/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky，“Effective ML Revisited”，Jane Street 技术博客，2011 年。<https://blog.janestreet.com/effective-ml-revisited/>
- Zod 文档。<https://zod.dev/>
- TypeScript 手册，“Narrowing”。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia，“Parsing”。<https://en.wikipedia.org/wiki/Parsing>
