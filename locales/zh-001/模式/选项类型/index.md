---
title: 选项类型
slug: 选项类型
category: functional
kind: pattern
summary: 用一个显式的类型表示一个可能不存在的值，它要么是 Some(value)，要么是 None，使编译器让每一个调用方都处理缺失的情况，而不是让 null 悄悄溜过去。
aliases:
  - Maybe
  - Optional
tags:
  - functional-programming
  - type-safety
  - null-safety
  - error-handling
related:
  - 结果类型
  - 空对象模式
  - 函子
  - 单子
  - 代数数据类型
  - 让非法状态无法表示
  - 特例
  - 解析-而非验证
---
# 选项类型

## 概要

一个选项类型包装一个可能不存在的值。一个类型为 `Option<A>` 的值要么是 `Some(a)`，要么是 `None`，而在说明没有值时会发生什么之前，你无法使用其中的 `a`。缺失从每一个引用中的一种不可见的可能性（[空指针](https://en.wikipedia.org/wiki/Null_pointer)）转移到了类型签名之中，在那里由编译器来检查它。在 TypeScript 中，`strictNullChecks` 之下的 `T | undefined` 已经给了你其中的大部分；当缺失必须嵌套、穿过泛型代码或者与其他被包装的值串联时，一个显式的 `Option` 才有它的用武之地。

## 别名

Maybe（Haskell、Elm）、Optional（Java、Swift）、Option（Rust、Scala、F#、OCaml）。Swift 的 `T?` 和 Kotlin 的 `T?` 是由编译器检查的[可空类型](https://en.wikipedia.org/wiki/Nullable_type)，这是一种密切相关的设计。

## 意图

让“这里可能没有值”成为类型的一部分，使缺失在每一次使用时都是可见的，恰好在它重要的地方得到处理，并且不可能被遗忘。

## 问题

一个电子商务服务负责发货。每一个订单可能有它自己的配送地址；如果没有，就使用客户的默认地址；而如果客户也没有默认地址，订单就必须等待客户添加一个。挑选地址的代码看起来无害：

```typescript
function shippingAddressFor(order: Order): Address {
  return order.shippingAddress || customers.get(order.customerId).defaultAddress;
}
```

这在运行时有三种出错的方式，而签名中对其中任何一种都没有任何提示。对于一个已删除的账户，客户查找可能会返回 `undefined`，而在 `undefined` 上访问 `.defaultAddress` 会抛出异常。默认地址本身可能是 `null`，所以函数承诺了一个 `Address` 却返回了 `null`，而崩溃发生在三次调用之后的标签打印机中。而且 `||` 会把一个空字符串字段当作缺失，这可能是也可能不是任何人的本意。

Tony Hoare 在 1965 年于 ALGOL W 中引入了空引用，他后来把这个决定称为他的“十亿美元的错误”，因为每一个引用类型都悄悄地包含了一个实际上并不属于那个类型的值。更深层的问题并不在于 null 本身，而在于类型 `Address` 没有说明你是否真的会得到一个地址。

第二个更微妙的问题出现在同一个服务的缓存中。客户资料会被缓存，包括一个客户不存在这一事实（负缓存），使对一个已删除账户的重复查找不会访问数据库。使用 `Map<string, Profile | undefined>` 时，`cache.get(id)` 对于“未缓存”和“已缓存为缺失”都会返回 `undefined`。两种不同的缺失坍缩成了一种。

## 背景与制约因素

- **缺失是正常的。** 查找会未命中，可选字段会被省略，搜索会一无所获。这些都不是错误。
- **缺失很容易被遗忘。** 如果类型没有显示它，每一个调用方都必须记住它，而有些调用方不会记住。
- **正确的回退取决于调用方。** 一个调用方使用一个默认值，另一个提示用户，第三个跳过这一项。
- **缺失可以嵌套。** “尚未查找”和“已查找但未找到”是不同的状态。
- **泛型代码绝不能吞掉缺失。** 一个作用于 `T | undefined` 列表的 `find<T>` 无法分辨一个缺失的元素与一个值为 `undefined` 的元素。
- **人体工程学很重要。** 如果处理缺失的情况很笨拙，开发人员就会用类型转换把它抹掉。

## 解决方案

给缺失一个它自己的类型，一个由两种情况组成的[带标签的联合](https://en.wikipedia.org/wiki/Tagged_union)，持有一个值的 `Some` 和什么也不持有的 `None`。可能不产生值的函数返回 `Option<A>` 而不是 `A`。调用方在不处理 `None` 的情况下无法访问值，要么通过对两种情况进行匹配，要么通过使用组合子：

- `map(f)` 在值存在时转换它（Option 是一个[函子](../函子/)）。
- `flatMap(f)` 串联另一个同样可能缺失的查找（Option 是一个[单子](../单子/)）。
- `getOrElse(default)` 在调用方知道回退应当是什么的地方提供一个回退。
- `orElse(alternative)` 尝试另一个来源。
- `match({ some, none })` 显式地处理两种情况。

参与者有：

- **`Option<A>`**：联合类型。
- **`Some<A>`** 和 **`None`**：它的两种情况。
- **构造函数**：`some(a)`、`none` 以及 `fromNullable(x)`，后者在边界处转换外部世界的 `null` 和 `undefined`。
- **组合子**：`map`、`flatMap`、`getOrElse`、`orElse`、`match`。

Option 关乎的是没有原因的缺失。如果调用方需要知道为什么没有值（未找到、被禁止、超时），就改为使用一个[结果类型](../结果类型/)。如果因为存在一种中性的行为，调用方根本不应当去考虑缺失，那么一个[空对象模式](../空对象模式/)或[特例](../特例/)可能更合适。

## 结构

```mermaid
classDiagram
    class Option~A~ {
        <<union>>
        +map(f) Option~B~
        +flatMap(f) Option~B~
        +getOrElse(fallback) A
    }
    class Some~A~ {
        +kind: "some"
        +value: A
    }
    class None {
        +kind: "none"
    }
    Option <|-- Some
    Option <|-- None
```

`Option<A>` 恰好是两种形态之一。`Some` 携带值；`None` 什么也不携带。组合子会查看标签：在 `Some` 上它们应用函数，在 `None` 上它们原封不动地把 `None` 传递下去，所以一串查找会在第一次未命中时悄然停止。只有最终的使用者才决定如何处理 `None`。

## 示例

一个小的 `Option` 实现。在 TypeScript 中，一个可辨识联合加上几个函数就足够了；不需要任何类层次结构。

```typescript
type Option<A> = { readonly kind: "some"; readonly value: A } | { readonly kind: "none" };

const some = <A>(value: A): Option<A> => ({ kind: "some", value });
const none: Option<never> = { kind: "none" };
const fromNullable = <A>(a: A | null | undefined): Option<A> => (a == null ? none : some(a));

const Option = {
  map: <A, B>(oa: Option<A>, f: (a: A) => B): Option<B> => (oa.kind === "some" ? some(f(oa.value)) : none),
  flatMap: <A, B>(oa: Option<A>, f: (a: A) => Option<B>): Option<B> => (oa.kind === "some" ? f(oa.value) : none),
  orElse: <A>(oa: Option<A>, alternative: () => Option<A>): Option<A> => (oa.kind === "some" ? oa : alternative()),
  getOrElse: <A>(oa: Option<A>, fallback: () => A): A => (oa.kind === "some" ? oa.value : fallback()),
  match: <A, R>(oa: Option<A>, cases: { some: (a: A) => R; none: () => R }): R =>
    oa.kind === "some" ? cases.some(oa.value) : cases.none(),
};
```

领域函数在它们的签名中说明它们可能什么也找不到：

```typescript
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Customer { id: string; email: string; defaultAddress: Address | null }
interface Order { id: string; customerId: string; shippingAddress?: Address }

const customers = new Map<string, Customer>();

const findCustomer = (id: string): Option<Customer> => fromNullable(customers.get(id));
const defaultAddressOf = (c: Customer): Option<Address> => fromNullable(c.defaultAddress);

function shippingAddressFor(order: Order): Option<Address> {
  return Option.orElse(fromNullable(order.shippingAddress), () =>
    Option.flatMap(findCustomer(order.customerId), defaultAddressOf),
  );
}
```

调用方决定缺失对它来说意味着什么。履约作业会暂扣订单；订单页面会显示一个提示：

```typescript
type FulfillmentStep = { action: "print-label"; address: Address } | { action: "hold"; reason: string };

const nextStep = (order: Order): FulfillmentStep =>
  Option.match<Address, FulfillmentStep>(shippingAddressFor(order), {
    some: (address) => ({ action: "print-label", address }),
    none: () => ({ action: "hold", reason: "Waiting for the customer to add a shipping address" }),
  });

const addressLine = (order: Order): string =>
  Option.getOrElse(
    Option.map(shippingAddressFor(order), (a) => `${a.line1}, ${a.city} ${a.postalCode}`),
    () => "No shipping address yet",
  );
```

缓存问题正是一个显式的 `Option` 胜过 `T | undefined` 的地方，因为选项可以嵌套，而联合不能。来自映射的 `undefined` 意味着“未缓存”；一个被缓存的 `none` 意味着“我们检查过了，没有这样的客户”：

```typescript
interface Profile { customerId: string; displayName: string }
declare function loadProfile(id: string): Promise<Profile | null>;

const profileCache = new Map<string, Option<Profile>>();

async function getProfile(id: string): Promise<Option<Profile>> {
  const cached = profileCache.get(id);
  if (cached !== undefined) return cached; // a hit, possibly a cached "not found"
  const loaded = fromNullable(await loadProfile(id));
  profileCache.set(id, loaded);
  return loaded;
}
```

对于简单的情况，惯用的 TypeScript 完全不需要任何包装器就能获得大部分好处。在启用了 `strictNullChecks` 时，`Address | undefined` 就是一个由编译器强制执行的选项类型，而可选链和空值合并就是它的 `flatMap` 和 `getOrElse`：

```typescript
function shippingAddressLite(order: Order): Address | undefined {
  return order.shippingAddress ?? customers.get(order.customerId)?.defaultAddress ?? undefined;
}
```

## 何时使用

- 一个函数可以合理地不返回任何东西：按 ID 查找、搜索、一个可能为空的列表的第一个元素、解析一个可选的头部。
- 一个字段或参数在领域中确实是可选的，而你希望每一个读者都能看到这一点。
- 你需要区分缺失的层次，例如“未加载”与“已加载但为空”，或者把缺失存储在一个泛型容器中。
- 你串联好几个各自可能未命中的查找，并希望链条在第一次未命中时悄然停止。
- 你的语言缺少由编译器检查的空安全，所以一个显式的类型是让缺失变得可见的唯一方式。

## 何时不使用

- 调用方需要知道值为什么缺失。使用一个带有描述原因的错误的[结果类型](../结果类型/)。
- 在带有 `strictNullChecks` 的 TypeScript 中，针对一个普通的可选字段或返回值。带有 `?.` 和 `??` 的 `T | undefined` 是惯用的、零成本的选项类型；一个包装器会在你调用的每一个库那里增加摩擦。
- 存在一种每一个调用方无论如何都会选择的中性默认行为，例如“没有折扣”或“访客用户”。一个[空对象模式](../空对象模式/)可以完全消除分支。
- 值必须总是存在，而它的缺失会是一个缺陷。让字段成为必需的，并在边界处快速失败，而不是传播一个选项。
- 包装集合：一个空列表已经表示了“无”；`Option<Order[]>` 通常会招致“没有列表”与“空列表”之间的混淆。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 缺失在签名中是可见的，并且由编译器检查 | 又一个需要学习、导入并在边界处转换的包装器类型 |
| 调用方在拥有做出良好选择所需的上下文的地方选择回退 | 在 TypeScript 中，它与 `T \| undefined` 高度重叠，所以团队必须选择一种约定 |
| 一串查找在第一次未命中时干净地停止 | 没有说明值为什么缺失 |
| 选项可以嵌套，所以不同种类的缺失保持不同 | 过度使用会把选项扩散到本应直接要求一个值的代码深处 |
| 在泛型代码中统一地工作 | 每一个被包装的值都有一次分配，这只在热路径中才有影响 |

核心矛盾在于显式性与摩擦之间。每一个可能缺少值的地方都应当说明这一点，但每一个包装器也都要付出一次转换、一次导入以及在调用点的一次决策的代价。在 TypeScript 中，务实的答案是让编译器的空检查完成大部分工作，只在缺失需要嵌套或穿过泛型代码时才转换为一个显式的 `Option`，并把对缺失的处理推到边缘，使程序的核心处理的都是确定存在的值。

## 实现要点

- **在边界处转换。** 在数据从 JSON、数据库或库进入的地方使用 `fromNullable`，并让 `null` 远离核心。
- **永远不要从一个类型为 `Option` 的函数中返回 `null`。** 那会以额外的步骤重新引入这个问题。Java 的 `Optional` 也是如此，它本身永远不应当是 `null`。
- **不要在持久化格式或传输格式的字段中使用选项**，除非序列化器理解它们。存储普通的可空值，并在读取时进行转换。
- **在应用程序代码中避免 `get()` 或 `unwrap()`。** Rust 的 `unwrap` 和 Java 的 `Optional.get` 在缺失时会抛出异常；每一次调用都是一个小小的声明，表示你比类型知道得更多。
- **在普通的 TypeScript 中优先使用 `??` 而不是 `||`**，使 `0`、`""` 和 `false` 不会被当作缺失。
- **以应用式的方式合并独立的选项。** 用三个必须全部存在的可选部分构建一个对象，是一个[应用函子](../应用函子/)操作，而不是三个嵌套的检查。

## 已知应用

- Haskell 的 `Maybe` 和 Elm 的 `Maybe`，它们根本没有 null。
- Rust 的 `Option<T>`，带有 `map`、`and_then`、`unwrap_or` 以及用于在 `None` 时提前返回的 `?` 运算符。
- Java 的 `java.util.Optional`，在 Java 8 中作为可能没有结果的查询的返回类型被引入。
- Swift 的 `Optional`（`T?`），带有 `if let` 和可选链；Kotlin 的可空类型，带有 `?.` 和 `?:`。
- Scala 的 `Option`，以及 OCaml 和 F# 的 `option`。
- TypeScript 的 `strictNullChecks`、可选链（`?.`）和空值合并（`??`）；fp-ts 和 Effect 提供了显式的 `Option` 类型。

## 相关模式

- [结果类型](../结果类型/)：与 Option 类似，但失败的情况携带着一个解释出了什么问题的错误。
- [空对象模式](../空对象模式/)：用一个什么也不做的对象取代缺失，使调用方根本不需要检查。
- [特例](../特例/)：一个针对不寻常情况（一个未知的客户）的、特定于领域的对象，空对象模式的一个更丰富的亲戚。
- [函子](../函子/)和[单子](../单子/)：Option 是两者中最简单的实例之一，也是学习它们最容易的地方。
- [代数数据类型](../代数数据类型/)：Option 是一个有两种情况的和类型，是典型的例子。
- [让非法状态无法表示](../让非法状态无法表示/)：Option 让“使用了一个缺失的值”成为一个编译错误，而不是一次运行时崩溃。
- [解析-而非验证](../解析-而非验证/)：在边界处进行解析，会一次性地把可空的输入变成选项或必需的值。

## 参考文献与延伸阅读

- Tony Hoare，“Null References: The Billion Dollar Mistake”，QCon London 演讲，2009 年。<https://www.infoq.com/presentations/Null-References-The-Billion-Dollar-Mistake-Tony-Hoare/>
- Yaron Minsky，“OCaml for the Masses”，*ACM Queue*，9(9)，2011 年。讨论了选项类型，以及一个类型系统如何排除整类的错误。
- *The Rust Standard Library* 文档，“Module std::option”。<https://doc.rust-lang.org/std/option/>
- Oracle，Java SE 8 API 文档，“Class Optional<T>”。<https://docs.oracle.com/javase/8/docs/api/java/util/Optional.html>
- Haskell `base` 库文档，“Data.Maybe”。<https://hackage.haskell.org/package/base/docs/Data-Maybe.html>
- TypeScript 文档，TSConfig 参考，“strictNullChecks”。<https://www.typescriptlang.org/tsconfig#strictNullChecks>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Wikipedia，“Option type”。<https://en.wikipedia.org/wiki/Option_type>
