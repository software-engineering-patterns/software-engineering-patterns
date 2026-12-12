---
title: 品牌类型
slug: 品牌类型
category: functional
kind: pattern
summary: 给一个基本类型或结构化类型附加一个只在编译时存在的标签，使共享同一种表示的值，例如两种字符串 ID，无法被混淆。
aliases:
  - 不透明类型
  - 带标签的类型
  - 名义类型模拟
  - Opaque Type
  - Tagged Type
  - Nominal Type Emulation
tags:
  - type-safety
  - typescript
  - domain-modeling
  - nominal-typing
related:
  - 智能构造器
  - 解析-而非验证
  - 值对象
  - 基本类型偏执
  - 让非法状态无法表示
  - 字符串类型化
  - 类型状态
  - 代数数据类型
---
# 品牌类型

## 概要

一个品牌类型是一个普通的类型，通常是一个 `string` 或 `number`，与一个只为类型检查器而存在的幻影标签求交。`CustomerId` 和 `OrderId` 在运行时都是字符串，但编译器拒绝在期望一个的地方接受另一个。你以零运行时代价获得了不同类型的安全性，并且你把品牌与一个[智能构造器](../智能构造器/)配对，使获得一个带品牌的值的唯一方式是经过一次检查。

## 别名

不透明类型（opaque type）、带标签的类型（tagged type）以及名义类型模拟（nominal type emulation）。Haskell、Rust 和 Scala 的程序员把同样的思想称为 newtype；Flow 把它称为不透明类型别名；Kotlin 提供了值类。

## 意图

给那些共享一种表示、但含义不同的值它们自己的类型，使编译器能发现它们之间的混淆，而无需在运行时为包装器对象付出代价。

## 问题

设想一个退款服务。它的核心函数看起来很合理：

```typescript
function issueRefund(customerId: string, orderId: string, amount: number): Promise<void> {
  // ...
}
```

三个月之后，有人写了 `issueRefund(order.id, order.customerId, order.totalCents)`。参数被交换了。两个 ID 都是 UUID 字符串，所以数据库查找只是什么也找不到，代码走上了一条“未找到客户”的路径，而客户收到一封邮件，说他们的退款失败了。一周之内都没有人注意到。在代码库的另一个角落，`amount` 被以美元（`49.99`）传给了一个期望美分的函数，而一个客户得到了 50 美分的退款，而不是 49.99 美元。

在这两种情况下，类型检查器都帮不上忙。TypeScript 有一个[结构化类型系统](https://en.wikipedia.org/wiki/Structural_type_system)：当两个类型的形态相符时，它们就是兼容的，而每一个 `string` 都与其他每一个 `string` 有着同样的形态。一个诸如 `type OrderId = string` 之类的类型别名只是一个昵称。它记录了意图，但不会强制执行它，因为 `OrderId` 和 `CustomerId` 仍然是同一个类型。这是[基本类型偏执](../基本类型偏执/)最危险的形式：含义存在于参数名之中，而参数名无法在一次参数交换中幸存下来。

这个缺陷著名的昂贵版本是[火星气候探测者号](https://en.wikipedia.org/wiki/Mars_Climate_Orbiter)，它在 1999 年失踪，因为一个软件以磅力秒为单位产生值，而另一个软件把它们当作牛顿秒来使用。两者都是数字。

## 背景与制约因素

- **表示与含义是不同的。** 一个订单 ID、一个客户 ID 和一个电子邮件地址都是字符串，但你可以对它们中的每一个做非常不同的事情。
- **包装器对象是有代价的。** 把每一个 ID 都包装在一个类中会分配对象，让 JSON 序列化变得复杂，破坏 `===` 比较，并让映射的键变得笨拙。
- **这门语言是结构化的。** TypeScript 没有内置的 `newtype` 关键字，所以不同的类型必须被模拟出来。
- **验证应当只发生一次。** 如果一个值已经被检查过了（一个格式正确的电子邮件、一个非负的金额），你希望类型记住这一点，使下游的代码不再检查。
- **互操作性很重要。** 带品牌的值仍然必须能流入期望普通字符串和数字的库和 API 之中。
- **类型转换是一个逃生舱。** 任何只由类型检查器强制执行的东西都可以用 `as` 绕过，所以这种纪律必须易于遵守，也易于审计。

## 解决方案

把基础类型与一个带有一个唯一的、幻影属性的对象类型求交。在运行时从来没有人读取或写入那个属性；它的存在只是为了让编译器可以区分类型。因为一个普通的 `string` 缺少这个属性，所以它不能被赋值给品牌类型。因为品牌类型在底层仍然是一个 `string`，所以它仍然可以被赋值给 `string`，并且可以与每一个字符串函数一起工作。

然后让构造变得显式。为每一个品牌提供一个函数，它检查它的输入并返回品牌类型，并把那个函数视为唯一允许进行类型断言（`as`）的合法地方。接收一个 `CustomerId` 的代码可以信任它已经经过了检查。

参与者有：

- **品牌工具**：一个泛型辅助类型，例如 `Brand<T, Name>`，它把 `T` 与幻影标签求交。
- **品牌类型**：领域类型，例如 `CustomerId`、`OrderId`、`Cents` 或 `EmailAddress`。
- **构造函数**：校验原始输入并返回一个带品牌的值的函数。当它们可能失败时，它们就是[智能构造器](../智能构造器/)。
- **使用者**：其签名要求品牌类型的函数，因此无法用未经检查的或不匹配的值来调用它们。

使用一个 `unique symbol` 作为标签的键，可以让这个属性不可能被意外地写入，而把标签建模为一个名字的集合，可以让一个值携带好几个品牌（一个同时也是 `Verified` 的 `EmailAddress`）。

## 结构

```mermaid
flowchart LR
    Raw["raw string from HTTP, DB, or CLI"] --> Ctor["parseCustomerId()"]
    Ctor -->|"valid: cast once"| Branded["CustomerId (string & brand)"]
    Ctor -->|invalid| Err["error or Result.failure"]
    Branded --> Consumer["issueRefund(customerId: CustomerId, ...)"]
    Branded -.->|"widens freely"| Str["string APIs: logging, SQL params, JSON"]
    Raw -. "rejected by compiler" .-> Consumer
```

原始数据以普通的字符串和数字的形式在边缘处进入。构造函数是那道门：它检查输入，并且只在成功时断言品牌类型。使用者声明带品牌的参数，所以编译器会拒绝任何传入原始的或带有不同品牌的值的尝试。带品牌的值可以毫不费力地拓宽为它们的基础类型，这让它们与日志记录、数据库驱动程序和序列化器保持兼容。

## 示例

品牌工具以及领域类型：

```typescript
declare const brand: unique symbol;

// The tag is a set of names, so brands can be stacked.
export type Brand<T, Name extends string> = T & { readonly [brand]: { readonly [K in Name]: true } };

export type CustomerId = Brand<string, "CustomerId">;
export type OrderId = Brand<string, "OrderId">;
export type Cents = Brand<number, "Cents">;
export type EmailAddress = Brand<string, "EmailAddress">;
export type VerifiedEmail = Brand<EmailAddress, "Verified">;

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function parseCustomerId(raw: string): CustomerId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid customer id: ${raw}`);
  return raw.toLowerCase() as CustomerId;
}

export function parseOrderId(raw: string): OrderId {
  if (!UUID.test(raw)) throw new TypeError(`Invalid order id: ${raw}`);
  return raw.toLowerCase() as OrderId;
}

export function toCents(amount: number): Cents {
  if (!Number.isSafeInteger(amount) || amount < 0) {
    throw new RangeError(`Amount must be a non-negative whole number of cents, got ${amount}`);
  }
  return amount as Cents;
}

export const dollarsToCents = (dollars: number): Cents => toCents(Math.round(dollars * 100));

export const addCents = (a: Cents, b: Cents): Cents => (a + b) as Cents;

export function parseEmail(raw: string): EmailAddress {
  const trimmed = raw.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) throw new TypeError(`Invalid email: ${raw}`);
  return trimmed as EmailAddress;
}

// Only the verification flow can produce this brand.
export function markVerified(email: EmailAddress, tokenMatched: boolean): VerifiedEmail | undefined {
  return tokenMatched ? (email as VerifiedEmail) : undefined;
}
```

退款服务现在说明了它需要什么，而编译器会让调用方遵守它：

```typescript
interface Order {
  id: OrderId;
  customerId: CustomerId;
  totalCents: Cents;
  refundedCents: Cents;
}

declare function loadOrder(id: OrderId): Promise<Order>;
declare function sendReceipt(to: VerifiedEmail, body: string): Promise<void>;

export async function issueRefund(customerId: CustomerId, orderId: OrderId, amount: Cents): Promise<Cents> {
  const order = await loadOrder(orderId);
  if (order.customerId !== customerId) throw new Error("Order does not belong to customer");
  const refunded = addCents(order.refundedCents, amount);
  if (refunded > order.totalCents) throw new RangeError("Refund exceeds order total");
  return refunded;
}

// At the HTTP edge, raw input is parsed exactly once.
export async function handleRefundRequest(body: { customerId: string; orderId: string; amount: number }) {
  const customerId = parseCustomerId(body.customerId);
  const orderId = parseOrderId(body.orderId);
  const amount = dollarsToCents(body.amount);

  await issueRefund(customerId, orderId, amount); // compiles

  // @ts-expect-error: OrderId is not assignable to CustomerId
  await issueRefund(orderId, customerId, amount);

  // @ts-expect-error: a raw number is not Cents
  await issueRefund(customerId, orderId, 49.99);

  console.log(`refund for order ${orderId}`); // branded values widen to string freely
}

const email = parseEmail("Ada@Example.com");
// @ts-expect-error: an unverified address cannot receive receipts
await sendReceipt(email, "Your refund is on its way");
```

注意没有改变的东西：`orderId` 在运行时仍然是一个字符串，所以它可以在模板字面量中、作为一个 `Map` 的键、在 SQL 参数中以及在 `JSON.stringify` 的输出中工作。这个模式的代价完全在类型检查器之中。

## 何时使用

- 好几个标识符共享一种表示（UUID、数字数据库键、slug），而传入错误的那一个会是一个无声的、破坏数据的缺陷。
- 数量有着不能混合的单位或尺度：美分与美元、毫秒与秒、米与英尺。
- 一个值已经被验证或规范化过了（一个经过修剪和小写化的电子邮件、一个经过清理的 HTML 片段、一个绝对文件路径），而你希望下游的代码依赖于这一点而无需再次检查。
- 你在 TypeScript 或另一门结构化类型的语言中需要不同的类型，而包装器类会妨碍序列化、相等性或性能。
- 你正在一个诸如 Zod 或 Effect Schema 之类的模式库之上构建，它可以直接从解析中产生品牌类型。

## 何时不使用

- 值需要行为和好几个字段（一个带有货币的金额、一个日期范围）。使用一个[值对象](../值对象/)类或记录；一个基本类型上的品牌无法携带方法。
- 你的语言已经有了真正的名义类型或 newtype（Haskell、Rust、Kotlin、F#）。使用原生的特性，而不是一种模拟。
- 这种区分不值得强制执行。在一个小脚本中给每一个字符串打上品牌，会增加摩擦和类型转换，而不会发现真正的缺陷。
- 你无法控制构造。如果值通过几十个未经检查的 `as` 类型转换到达，品牌就会给出虚假的信心；先修复边界。
- 你在运行时需要这种区分，例如在一个日志处理器中根据 ID 的种类进行分派。品牌在编译之后就会消失；改为使用一个带标签的[代数数据类型](../代数数据类型/)或一种带前缀的字符串格式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在编译时发现被交换的参数和单位混淆 | 其强度只取决于围绕 `as` 的纪律；一个多余的类型转换就会伪造一个品牌 |
| 零运行时代价：值仍然是基本类型 | 品牌在运行时会消失，所以被反序列化的数据必须被重新解析 |
| 值仍然与字符串和数字的 API 兼容 | 品牌类型的错误消息可能很长，并且会让新来者感到困惑 |
| 在类型中记录验证，所以检查不会被重复 | 算术和字符串操作返回的是基础类型，需要重新打上品牌 |
| 签名变得能够自我说明 | 又一个需要团队学习的概念，而且有好几种相互竞争的编码 |

核心矛盾在于安全与摩擦之间。每一个品牌都会创建一个边界，原始数据必须通过一个构造函数才能跨越它，而这正是重点所在。这也意味着在每一个边缘处都有更多的繁文缛节：HTTP 处理器、数据库映射器、测试夹具。在混淆会造成真正的金钱或数据损失的地方（标识符、金钱、单位、安全敏感的字符串）给类型打上品牌，而让附带的字符串保持原样。把类型转换保留在每个品牌一个的模块之中，使对 `as CustomerId` 的代码搜索只返回少数几行你可以审计的代码。

## 实现要点

- **挑选一种编码并坚持使用它。** 常见的变体包括 `string & { __brand: "X" }`、`string & { readonly [brand]: "X" }` 以及上面使用的可堆叠的集合形式。`unique symbol` 键避免了与真实属性的冲突，并阻止任何人写出一个满足品牌的对象字面量。注意，使用一个单一的字面量类型键的两个品牌会求交为一个不可能的类型，这就是为什么示例使用了一个名字的集合。
- **在边界处打上品牌，而不是在内部。** 在 HTTP 处理器、队列消费者和仓储映射器中解析原始输入。在领域之内，函数应当接受品牌类型，并且永远不进行类型转换。
- **在操作之后重新打上品牌。** 对两个 `Cents` 值进行 `a + b` 会得到一个 `number`。提供诸如 `addCents` 之类的小辅助函数，使算术保持在带品牌的世界之中。
- **注意序列化。** `JSON.parse` 返回的是普通的字符串。模式库在这里会有所帮助：Zod 的 `.brand()` 和 Effect 的 `Brand` 模块可以一步完成验证并打上品牌。
- **测试夹具。** 提供经过真正的构造函数的测试辅助函数（`aCustomerId()`），而不是在测试文件中到处散布 `as CustomerId`。
- **对逃生舱进行 lint。** 一条标记出构造函数模块之外的 `as <BrandedType>` 的 lint 规则或代码审查清单，会让保证保持诚实。

## 已知应用

- Zod 在模式上提供了 `.brand<"Name">()`，所以一次成功的解析会返回一个品牌类型。
- Effect（那个 TypeScript 库）包含一个带有名义品牌和精化品牌的 `Brand` 模块，在它的“Branded Types”指南中有所记录。
- io-ts 支持把一次运行时检查与一个带品牌的静态类型结合在一起的带品牌编解码器。
- Haskell 的 `newtype` 声明、Rust 的元组结构体 newtype 惯用法、Kotlin 的值类以及 F# 的单一情况联合，都原生地提供了同样的保证，通常没有运行时代价。
- Flow 的不透明类型别名在定义它的模块之外隐藏了底层的类型，这是同一个思想在语言层面的版本。

## 相关模式

- [智能构造器](../智能构造器/)：创建带品牌的值的那道门；品牌让类型变得不同，智能构造器让它变得值得信任。
- [解析，而非验证](../解析-而非验证/)：给经过验证的数据打上品牌背后的原则，把一次检查变成一个下游代码可以依赖的类型。
- [值对象](../值对象/)：当概念需要行为、多个字段或者运行时的种类身份时，更重量级的替代方案。
- [基本类型偏执](../基本类型偏执/)：品牌类型以低廉的代价消除的那种坏味道。
- [字符串类型化](../字符串类型化/)：一个相近的坏味道；品牌给那些必须保持为字符串的字符串赋予了含义。
- [让非法状态无法表示](../让非法状态无法表示/)：品牌是实现这条原则最轻量的工具之一。
- [类型状态](../类型状态/)：以类似的方式使用幻影标签来跟踪一个对象的状态，例如已验证与未验证。
- [代数数据类型](../代数数据类型/)：当这种区分必须保留到运行时时，这是正确的选择。

## 参考文献与延伸阅读

- Wikipedia，“Newtype”。<https://en.wikipedia.org/wiki/Newtype>
- Wikipedia，“Nominal type system”。<https://en.wikipedia.org/wiki/Nominal_type_system>
- TypeScript 手册，“Type Compatibility”。解释了让品牌变得必要的结构化类型。<https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- HaskellWiki，“Newtype”。<https://wiki.haskell.org/Newtype>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。关于简单类型和受约束的值的章节。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Zod 文档，“Defining schemas”，关于品牌类型的一节。<https://zod.dev/api>
- Effect 文档，“Branded Types”。<https://effect.website/docs/code-style/branded-types/>
