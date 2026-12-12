---
title: 应用函子
slug: 应用函子
category: functional
kind: pattern
summary: 一个还能提升普通值、并用一个函数合并好几个独立的被包装值的函子，使你可以一次校验许多字段并收集每一个错误，或者让独立的效果并排运行。
aliases:
  - 应用函子
  - 惯用法
  - Applicative
  - Idiom
tags:
  - functional-programming
  - type-classes
  - validation
  - composition
related:
  - 函子
  - 单子
  - 幺半群
  - 结果类型
  - 选项类型
  - 解析-而非验证
  - 面向铁路编程
  - future-与-promise
---
# 应用函子

## 概要

一个应用函子是一个带有两种额外能力的[函子](../函子/)：它可以把一个普通的值放进它的上下文中（`of`，也被称为 `pure`），并且它可以把一个函数同时应用于好几个被包装的值（`ap`，或者它更友好的形式 `map2` 和“合并一个记录”）。因为被包装的值彼此独立，一个应用函子可以在决定结果之前查看所有的值。这正是让一个表单校验器在一遍之内报告每一个无效字段、并让 `Promise.all` 同时启动每一个请求的东西。

## 别名

Applicative；惯用法（idiom，Conor McBride 和 Ross Paterson 在他们的原始论文中使用的名字）。根据库的不同，核心操作被称为 `ap`、`<*>`、`zip`、`product`、`map2` 或 `liftA2`。

## 意图

用一个普通的函数合并任意数量的、各自存在于一个上下文（可能失败、可能不存在、异步运行、需要配置）之中的独立计算，而这些计算不必知道彼此，也不必被强制排成一个序列。

## 问题

设想一个企业对企业的软件产品的注册端点。一个新客户提交一张表单，其中有一个电子邮件地址、一个公司名称、一个税号以及一个席位数量。每一个字段都有它自己的解析规则。第一个实现一个接一个地校验它们，并在遇到第一个问题时返回：

```typescript
function parseSignup(form: Record<string, string>) {
  const email = parseEmail(form.email);
  if (!email.ok) return email;
  const company = parseCompanyName(form.companyName);
  if (!company.ok) return company;
  const seats = parseSeats(form.seats);
  if (!seats.ok) return seats;
  // ...
}
```

客户输入了一个错误的电子邮件和一个为零的席位数量，提交，看到“请输入一个有效的电子邮件地址”，修复它，再次提交，然后才得知席位数量的问题。随之而来的是支持工单和被放弃的注册。提前返回的链条是在对彼此并不依赖的步骤进行排序：检查席位数量并不需要电子邮件。然而一个短路的[结果类型](../结果类型/)链条，或者一般来说一个[单子](../单子/)，必须在第一次失败时停止，因为下一个步骤可能需要上一个值。

同样的错误也会出现在异步代码中。一个结账页面先等待购物车，然后是客户资料，然后是配送选项，一个接一个，尽管这些请求中没有一个需要其他请求的答案。延迟毫无理由地累加了起来。

## 背景与制约因素

- **许多输入，一个输出。** 一次注册、一个订单或一个配置对象是由好几个部分构建而成的，每一个部分都是在一个上下文中产生的。
- **各个部分是独立的。** 计算任何一个部分都不需要另一个部分的值。
- **用户希望一次性得到所有的反馈。** 每次往返只报告一个错误既缓慢又令人沮丧。
- **独立的效果可以重叠。** 独立的请求可以并发地运行；独立的校验可以全部运行。
- **有时短路仍然是正确的。** 当第二步需要第一步的值时，你必须进行排序，而那是单子的工作。
- **错误必须是可以合并的。** 要收集好几个失败，你需要一种合并它们的方式，通常是连接列表，这是一个[幺半群](../幺半群/)（严格来说，是一个半群）。

## 解决方案

用两个操作扩展一个函子：

- `of<A>(a: A): F<A>` 把一个普通的值放进上下文中，不带任何效果：一次成功的校验、一个已解决的 promise、一个存在的可选值。
- `ap<A, B>(ff: F<(a: A) => B>, fa: F<A>): F<B>` 把一个被包装的函数应用于一个被包装的值。关键在于，两个参数在 `ap` 运行之前都已经被计算出来了，所以 `ap` 可以检查两者。一个看到两次失败的校验 `ap` 可以把两者都保留下来。

从这些操作中你可以推导出符合人体工程学的形式。`map2(fa, fb, f)` 合并两个值；一个“合并记录”的辅助函数（通常被称为 `sequenceS`、`zipOrAccumulate` 或 `mapN`）把一个由被包装字段组成的对象变成一个被包装的对象。`Promise.all` 就是针对 promise 的这种辅助函数。

这些定律（恒等、组合、同态、交换）归结为一个实际的承诺：`of` 不增加任何效果，而合并是满足结合律的，所以你的字段的分组方式不会改变结果。

参与者有：

- **应用函子类型** `F<A>`，例如 `Validation<A>` 或 `Promise<A>`。
- **`of`**，提升一个普通的值。
- **`ap`** 或 **`map2`**，合并独立的被包装的值。
- **合并函数**，通常是一个普通的构造函数，它根据拆开的各个部分构建结果。
- **一个错误半群**（用于校验），它说明两次失败如何合并。

与单子的关键区别在于，计算的结构在任何值被知晓之前就已经固定了。这是一个限制（没有任何步骤可以依赖于一个更早的结果），也是每一个优势的来源：错误累积、并行，以及对一个计算将要做什么的静态分析。

## 结构

```mermaid
flowchart LR
    E["parseEmail(raw)"] --> C{"combine"}
    N["parseCompanyName(raw)"] --> C
    T["parseTaxId(raw)"] --> C
    S["parseSeats(raw)"] --> C
    C -- "all valid" --> OK["Validation of Signup: valid"]
    C -- "any invalid" --> ERR["Validation of Signup: every error, merged"]
```

每一个解析器都在它自己的输入上运行，并产生一个被包装的结果。没有任何箭头把一个解析器连接到另一个解析器。合并步骤一起接收所有四个结果；如果每一个都成功了，它就把构造函数应用于这四个值，而如果任何一个失败了，它就合并所有的失败。把这与一个单子链条比较一下，后者会是一条单行的方框，其中每一个方框都在等待前一个方框。

## 示例

一个带有累积错误的应用式 `ap` 的 `Validation` 类型：

```typescript
interface FieldError {
  field: string;
  message: string;
}

type Validation<A> =
  | { readonly ok: true; readonly value: A }
  | { readonly ok: false; readonly errors: readonly FieldError[] };

const valid = <A>(value: A): Validation<A> => ({ ok: true, value });
const invalid = (field: string, message: string): Validation<never> => ({
  ok: false,
  errors: [{ field, message }],
});

const map = <A, B>(va: Validation<A>, f: (a: A) => B): Validation<B> =>
  va.ok ? valid(f(va.value)) : va;

// Both arguments are already evaluated, so ap can keep both sets of errors.
const ap = <A, B>(vf: Validation<(a: A) => B>, va: Validation<A>): Validation<B> => {
  if (vf.ok && va.ok) return valid(vf.value(va.value));
  return { ok: false, errors: [...(vf.ok ? [] : vf.errors), ...(va.ok ? [] : va.errors)] };
};
```

`ap` 是基本操作，但应用程序代码很少直接调用它。一个建立在同样思想之上的记录组合子要友好得多：

```typescript
type Validated<R> = { [K in keyof R]: Validation<R[K]> };

function combine<R extends object>(fields: Validated<R>): Validation<R> {
  const errors: FieldError[] = [];
  const out: Partial<R> = {};
  for (const key of Object.keys(fields) as (keyof R)[]) {
    const field = fields[key];
    if (field.ok) out[key] = field.value;
    else errors.push(...field.errors);
  }
  return errors.length > 0 ? { ok: false, errors } : valid(out as R);
}
```

现在是字段解析器。每一个都很小、很独立，并且可以单独测试，秉承了[解析-而非验证](../解析-而非验证/)的精神：

```typescript
interface Signup {
  email: string;
  companyName: string;
  taxId: string;
  seats: number;
}

const parseEmail = (raw: string): Validation<string> => {
  const email = raw.trim().toLowerCase();
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) ? valid(email) : invalid("email", "Enter a valid email address");
};

const parseCompanyName = (raw: string): Validation<string> => {
  const name = raw.trim();
  return name.length >= 2 && name.length <= 120 ? valid(name) : invalid("companyName", "Company name must be 2 to 120 characters");
};

const parseTaxId = (raw: string): Validation<string> => {
  const id = raw.replace(/[\s-]/g, "").toUpperCase();
  return /^[A-Z0-9]{8,15}$/.test(id) ? valid(id) : invalid("taxId", "Tax ID must be 8 to 15 letters or digits");
};

const parseSeats = (raw: string): Validation<number> => {
  const seats = Number(raw);
  return Number.isInteger(seats) && seats >= 1 && seats <= 500
    ? valid(seats)
    : invalid("seats", "Seats must be a whole number from 1 to 500");
};

function parseSignup(form: Record<string, string | undefined>): Validation<Signup> {
  return combine<Signup>({
    email: parseEmail(form.email ?? ""),
    companyName: parseCompanyName(form.companyName ?? ""),
    taxId: parseTaxId(form.taxId ?? ""),
    seats: parseSeats(form.seats ?? ""),
  });
}

const result = parseSignup({ email: "ana@", companyName: "Northwind Traders", taxId: "DE 123456789", seats: "0" });
// { ok: false, errors: [
//   { field: "email", message: "Enter a valid email address" },
//   { field: "seats", message: "Seats must be a whole number from 1 to 500" } ] }
```

客户一次就看到了两个问题。作为对比，下面是用 `ap` 和一个柯里化的构造函数进行的同样的合并，这就是这个模式在带有 `<*>` 运算符的语言中看起来的样子：

```typescript
const makeSignup = (email: string) => (companyName: string) => (taxId: string) => (seats: number): Signup =>
  ({ email, companyName, taxId, seats });

const viaAp = ap(ap(ap(map(parseEmail("ana@northwind.example"), makeSignup), parseCompanyName("Northwind")), parseTaxId("DE123456789")), parseSeats("25"));
```

Promise 有着同样的形态。`Promise.all` 是针对异步值的记录组合子：每一个请求都立即启动，而构造函数在所有请求都到达之后运行一次。

```typescript
interface CheckoutPage {
  cart: { lines: number };
  profile: { name: string };
  shippingOptions: string[];
}

declare function fetchCart(id: string): Promise<CheckoutPage["cart"]>;
declare function fetchProfile(id: string): Promise<CheckoutPage["profile"]>;
declare function fetchShippingOptions(country: string): Promise<string[]>;

async function loadCheckout(cartId: string, customerId: string, country: string): Promise<CheckoutPage> {
  const [cart, profile, shippingOptions] = await Promise.all([
    fetchCart(cartId),
    fetchProfile(customerId),
    fetchShippingOptions(country),
  ]);
  return { cart, profile, shippingOptions };
}
```

## 何时使用

- 你校验好几个独立的字段或文档，并希望一次性报告每一个错误（表单、CSV 导入、配置文件、API 请求体）。
- 你需要好几个独立的异步值，并希望它们被并发地获取，而不是一个接一个。
- 你想要用各自可能不存在的部分构建一个值，而结果应当只在每一个部分都存在时才存在。
- 你想要一个形态预先已知的计算，使一个库可以分析它、对它进行批处理或者为它打印帮助信息，就像命令行解析器和数据加载器所做的那样。
- 你已经有了一个[函子](../函子/)，并需要合并它的两个或更多的值，而不仅仅是转换一个值。

## 何时不使用

- 一个后面的步骤需要一个前面步骤的值：查找客户，然后用客户的地区来挑选一条税务规则。那是排序；使用[单子](../单子/)（`flatMap`）或[面向铁路编程](../面向铁路编程/)。
- 快速失败正是期望的行为，例如当第一个错误让其余的检查变得昂贵或毫无意义时（缺少一个认证令牌意味着校验负载毫无意义）。
- 那些“独立的”异步调用共享一个无法同时容纳它们全部的速率限制或连接池。`Promise.all` 会把它们一起发出；你可能需要的是一个并发限制。
- 只有一个被包装的值。一个普通的[函子](../函子/) `map` 就足够了。
- 错误类型无法被有意义地合并。累积需要一种合并两次失败的合理方式。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 在一遍之内收集每一个错误，而不是在第一个错误处停止 | 无法表达依赖于更早结果的步骤 |
| 独立的效果可以并发地运行 | 柯里化的 `ap` 风格在 TypeScript 中很陌生，也很难阅读 |
| 计算的形态是静态的，所以工具可以检查、批处理或记录它 | 需要一种合并错误的方式，这增加了设计工作 |
| 解析器保持小巧、独立并且可重用 | 在边界处混合累积式和短路式的代码需要小心 |
| 普通的构造函数无需新的胶水代码就能合并被包装的各个部分 | 校验类型通常缺少一个与它们的 `ap` 一致的、合乎定律的 `flatMap` |

核心矛盾在于能力与洞察之间。一个单子能做得更多，因为每一个步骤都可以决定接下来发生什么。一个应用函子能做得更少，而这恰恰是它能承诺更多的原因：每一个部分都会运行，每一个错误都是可见的，每一个独立的请求都可以重叠。一条好的规则是使用适合需求的能力最弱的抽象。当各个部分是独立的时候，求助于应用函子，并在一个部分开始依赖于另一个部分的那个确切的位置切换到单子。

## 实现要点

- **校验是应用式的，而不是单子式的。** 一个在 `ap` 中累积错误的类型，无法拥有一个与之一致的 `flatMap`，因为当 `flatMap` 没有值可以传递下去时，它必须停止。各个库通过把 `Validation` 和 `Result` 保留为不同的类型，或者在 `Result` 上提供一个单独的累积式组合子来处理这一点。
- **使用一个非空的错误列表。** 把失败的类型标注为一个非空数组，会让“带有零个错误的无效”变得无法表示。Cats 把这称为 `ValidatedNel`。
- **有意地混合风格。** 以应用式的方式解析每一个字段，然后在合并后的值上以单子式的方式运行跨字段的规则（密码确认相匹配、结束日期晚于开始日期）。
- **`Promise.all` 在第一次拒绝时快速失败。** 它对于 promise 来说是应用式的，但它不会累积错误；如果你需要每一个失败，就使用 `Promise.allSettled` 并折叠结果。
- **每一个单子都会免费给你一个应用函子**，但那个推导出来的 `ap` 会对效果进行排序，并在第一次失败时停止。错误累积和并行来自一个有意不同的 `ap`。
- **测试独立性。** 一个有用的测试是给每一个字段输入一个无效的值，并断言错误列表中每个字段都有一个条目。

## 已知应用

- Haskell 的 `base` 中的 `Applicative` 类型类，以及 `ApplicativeDo` 语言扩展，它让 do 记法在步骤独立时可以被编译为应用式的操作。
- optparse-applicative，一个 Haskell 命令行解析器，它的应用式结构让它可以在解析任何东西之前生成帮助文本。
- Scala 中 Cats 的 `Validated` 和 `ValidatedNel`，以及 Kotlin 中 Arrow 的 `zipOrAccumulate`，用于累积错误的校验。
- fp-ts 的 `sequenceS` 和 `sequenceT`，带有一个累积式的校验实例。
- Facebook 的 Haxl 库，它利用数据获取的应用式结构来对它们进行批处理和并行化。
- JavaScript 的 `Promise.all`。

## 相关模式

- [函子](../函子/)：基础；一个应用函子是一个还能合并好几个值的函子。
- [单子](../单子/)：更强大的排序，其中每一个步骤都可以依赖于上一个步骤，代价是短路和串行执行。
- [幺半群](../幺半群/)：当校验累积错误时用来合并它们的代数。
- [结果类型](../结果类型/)：校验的那个短路的、单子式的亲戚。
- [选项类型](../选项类型/)：以应用式的方式合并好几个可选值，只有当所有值都存在时才会产生一个值。
- [解析-而非验证](../解析-而非验证/)：把每一个字段解析器变成一个带类型的、独立的单元的设计立场。
- [面向铁路编程](../面向铁路编程/)：与应用式校验相互补充的、顺序的、快速失败的风格。
- [Future 与 Promise](../future-与-promise/)：`Promise.all` 是针对 future 的应用式组合子。

## 参考文献与延伸阅读

- Conor McBride 和 Ross Paterson，“Applicative programming with effects”，*Journal of Functional Programming*，18(1)，Cambridge University Press，2008 年。引入这个抽象的论文。
- Brent Yorgey，“The Typeclassopedia”，*The Monad.Reader*，第 13 期，2009 年。<https://wiki.haskell.org/Typeclassopedia>
- Simon Marlow、Louis Brandy、Jonathan Coens 和 Jon Purdy，“There is no fork: an abstraction for efficient, concurrent, and concise data access”，*Proceedings of ICFP 2014*，ACM，2014 年。Haxl 论文。
- Andrey Mokhov、Neil Mitchell 和 Simon Peyton Jones，“Build systems à la carte”，*Proceedings of the ACM on Programming Languages*，2(ICFP)，2018 年。对比了应用式（静态）和单子式（动态）的依赖。
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Haskell `base` 库文档，“Control.Applicative”。<https://hackage.haskell.org/package/base/docs/Control-Applicative.html>
- Typelevel Cats 文档，“Validated”。<https://typelevel.org/cats/datatypes/validated.html>
- MDN Web Docs，“Promise.all()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise/all>
- Wikipedia，“Applicative functor”。<https://en.wikipedia.org/wiki/Applicative_functor>
