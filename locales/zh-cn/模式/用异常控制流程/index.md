---
title: 用异常控制流程
slug: 用异常控制流程
category: anti-patterns
kind: anti-pattern
summary: 代码抛出和捕获异常来引导诸如“未找到”、“无效输入”或“循环结束”之类普通的、预期中的结果，把它们当作一种昂贵而不可见的 goto 来使用。
aliases:
  - 用异常控制流程
  - 用于流程控制的异常
  - 把异常当作 goto
  - 预期中的异常
  - Exceptions for flow control
  - Using exceptions as goto
  - Expected exceptions
tags:
  - error-handling
  - exceptions
  - control-flow
  - performance
  - readability
related:
  - 错误隐藏
  - 结果类型
  - 选项类型
  - 以异常取代错误码
  - 特例
  - 解析-而非验证
  - 快速失败
  - 面条代码
---
# 用异常控制流程

## 概要

用异常控制流程，意味着使用 `throw` 和 `catch` 来处理那些属于程序正常工作的一部分的情况：一次什么都没找到的查找，一个验证失败的表单字段，一个已经到达末尾的循环。异常变成了一次隐藏的跳转，从它被抛出的任何地方，跳到碰巧有人捕获它的任何地方。代码更难阅读，因为顺利路径和预期中的替代路径被拆分到了相距遥远的代码块之中；它在热点路径上更慢；而且它训练每个人把异常当作噪声来对待，这让真正的故障更容易被漏掉。

## 别名

用于流程控制的异常，这是大多数风格指南中使用的说法。“把异常当作 goto”，来自 Joel Spolsky 2003 年的论点，即异常的行为就像带有不可见退出点的 [goto](https://en.wikipedia.org/wiki/Goto) 语句。Joshua Bloch 的 *Effective Java* 以正面的形式陈述了这条规则：只在异常的情况下使用异常。

## 症状

- **包含业务逻辑的 catch 块。** “顾客是新顾客”的路径或者“使用默认套餐”的路径就住在 `catch` 之中。
- **为普通结果定制的异常。** `UserNotFoundException`、`InvalidCouponException` 或 `EndOfPageException`，在相隔几行的地方被抛出和捕获，常常位于同一个模块之中。
- **通过抛出异常来跳出循环或回调。** 在 `forEach` 或一次递归搜索内部的一个 `throw`，在紧挨着的外面被捕获，因为作者想要提前退出。
- **先尝试再捕获，而不是先检查再行动**，在检查既便宜又可靠的情况下，例如测试一个键是否存在于一个映射之中。
- **在第一个问题处就停下来的验证。** 一个表单一次只报告一个错误，因为每一项检查都会抛出异常，所以用户修复了一个字段，提交，然后才发现下一个。
- **被栈追踪捕获所主导的性能剖析。** 在热点循环中，创建异常对象（它会记录栈）表现为一项可测量的成本。
- **不断中断的调试器。** “在所有异常处中断”变得无法使用，因为程序在正常运行期间会抛出几千次异常。

## 成因

- **为正常结果抛出异常的 API。** 如果唯一的查找方法在条目缺失时会抛出异常，那么每一个调用方都必须进行捕获，而这种习惯就会扩散开来。
- **对“不要返回错误码”学过了头。** [以异常取代错误码](../以异常取代错误码/)对于真正的失败是很好的建议。如果把它应用于每一个非顺利的结果，它就会把预期中的结果变成异常。
- **非局部退出的便利。** 一个 `throw` 可以一次性地跳出任意数量的嵌套调用，当你想要停止一次深层的递归或一次多步骤的验证时，这很有诱惑力。
- **被带过来的语言习惯用法。** Python 鼓励“请求原谅比请求许可更容易”（[EAFP](https://docs.python.org/3/glossary.html#term-EAFP)），而异常在那里相对便宜。被带到其他语言中时，同样的风格可能更慢，也更不符合习惯。
- **没有好的方式来表达“若干结果中的一个”。** 没有联合类型或一个[结果类型](../结果类型/)，抛出异常感觉是返回成功值以外的东西的唯一方式。

## 后果

- **隐藏的控制流。** 读者无法从一个函数的签名中看出它可能产生哪些结果，也看不出当这些结果发生时控制会落在哪里。这个 `throw` 可能在上一个栈帧被捕获，也可能在上十个栈帧才被捕获。
- **分散的逻辑。** 预期的路径和它的替代路径住在不同的代码块之中，有时是不同的文件之中，所以理解一个功能意味着要阅读两者，并知道它们是如何联系在一起的。
- **热点路径上的性能成本。** 大多数运行时会在创建一个异常时捕获一个栈追踪，而抛出异常会使好几种优化失效。在一个遍历数百万条记录的循环中，这是很显著的。Microsoft 的 .NET 设计指南恰恰指出了这一点，并推荐改用 Tester-Doer 和 Try-Parse 模式。
- **故障藏身于预期中的异常之间。** 当一个 `catch (e)` 是为了处理“未找到”而存在的时候，它也会捕获来自一个缺陷的 `TypeError`，这就把这个反模式变成了[错误隐藏](../错误隐藏/)。
- **更糟糕的用户体验。** 一次一个错误的验证迫使用户反复往返。
- **嘈杂的可观测性。** 错误跟踪器和日志中充斥着并不是问题的“异常”，于是真正的警报被人们忽略了。

## 示例

一个优惠券服务在结账时应用折扣码。当一张优惠券不存在时，仓储会抛出异常，而验证器会为它检查的每一条规则抛出异常。

```typescript
class CouponNotFoundError extends Error {}
class CouponInvalidError extends Error {
  constructor(readonly reason: "expired" | "minimum-not-met" | "already-used") { super(reason); }
}

interface Coupon { code: string; percentOff: number; expiresAt: Date; minimumCents: number; singleUse: boolean }
interface Cart { customerId: string; subtotalCents: number }

declare const coupons: { findByCode(code: string): Promise<Coupon | undefined> };
declare const redemptions: { hasRedeemed(customerId: string, code: string): Promise<boolean> };

async function getCoupon(code: string): Promise<Coupon> {
  const coupon = await coupons.findByCode(code);
  if (!coupon) throw new CouponNotFoundError(code);
  return coupon;
}

async function validate(coupon: Coupon, cart: Cart, now: Date): Promise<void> {
  if (coupon.expiresAt < now) throw new CouponInvalidError("expired");
  if (cart.subtotalCents < coupon.minimumCents) throw new CouponInvalidError("minimum-not-met");
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    throw new CouponInvalidError("already-used");
  }
}

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  try {
    const coupon = await getCoupon(code.trim().toUpperCase());
    await validate(coupon, cart, new Date());
    const discount = Math.round((cart.subtotalCents * coupon.percentOff) / 100);
    return { totalCents: cart.subtotalCents - discount, message: `${coupon.percentOff}% off applied` };
  } catch (e) {
    if (e instanceof CouponNotFoundError) return { totalCents: cart.subtotalCents, message: "Unknown code" };
    if (e instanceof CouponInvalidError) return { totalCents: cart.subtotalCents, message: `Code not valid: ${e.reason}` };
    return { totalCents: cart.subtotalCents, message: "Could not apply code" }; // and a bug vanishes here
  }
}
```

未知的和无效的优惠券并不是异常的情况：在一次营销活动期间，提交的代码中有很大一部分是输错了的或者过期了的。然而这些结果在 `getCoupon` 和 `validate` 的签名中是不可见的，它们都声称会正常返回。`catch` 中最后的那个后备分支还会吸收一次数据库故障或者折扣计算中的一个笔误，并把它作为“Could not apply code”报告给顾客。一位阅读 `applyCoupon` 的开发者必须知道哪些辅助函数会抛出哪些类，而类型系统中没有任何东西会告诉他们。

## 重构后的方案

让预期中的结果成为返回类型的一部分，并把异常留给那些调用方无法合理处理的故障。在 TypeScript 中，一个[可辨识联合](https://www.typescriptlang.org/docs/handbook/2/narrowing.html#discriminated-unions)是自然的工具：编译器随后会迫使每一个调用方处理每一种结果。

```typescript
type CouponCheck =
  | { ok: true; coupon: Coupon }
  | { ok: false; reason: "unknown" | "expired" | "minimum-not-met" | "already-used" };

async function checkCoupon(rawCode: string, cart: Cart, now: Date): Promise<CouponCheck> {
  const coupon = await coupons.findByCode(rawCode.trim().toUpperCase());
  if (!coupon) return { ok: false, reason: "unknown" };
  if (coupon.expiresAt < now) return { ok: false, reason: "expired" };
  if (cart.subtotalCents < coupon.minimumCents) return { ok: false, reason: "minimum-not-met" };
  if (coupon.singleUse && (await redemptions.hasRedeemed(cart.customerId, coupon.code))) {
    return { ok: false, reason: "already-used" };
  }
  return { ok: true, coupon };
}

const messages: Record<Exclude<CouponCheck, { ok: true }>["reason"], string> = {
  unknown: "We don't recognize that code.",
  expired: "That code has expired.",
  "minimum-not-met": "Add a little more to your cart to use this code.",
  "already-used": "You've already used this code.",
};

export async function applyCoupon(code: string, cart: Cart): Promise<{ totalCents: number; message: string }> {
  // Database or network faults still throw and reach the request handler's error middleware.
  const check = await checkCoupon(code, cart, new Date());
  if (!check.ok) return { totalCents: cart.subtotalCents, message: messages[check.reason] };

  const discount = Math.round((cart.subtotalCents * check.coupon.percentOff) / 100);
  return { totalCents: cart.subtotalCents - discount, message: `${check.coupon.percentOff}% off applied` };
}

// Usage
const result = await applyCoupon("spring25", { customerId: "cus_481", subtotalCents: 8_400 });
console.log(result.message);
```

现在，函数签名讲述了完整的故事。添加一个新的原因，比如说“区域受限”，会让 `messages` 记录无法通过编译，直到有人写好了相应的文案。一次数据库故障不再被翻译成“Could not apply code”；它会传播出去，并作为它本来的那种故障被报告。

其他常见的替代方案：

- **当检查是可靠的时候，在行动之前先检查。** 使用 `map.has(key)`、`Number.isFinite(x)` 或 `array.length`，而不是先尝试再捕获。Fowler 的重构目录把这称为 [Replace Exception with Precheck](https://refactoring.com/catalog/replaceExceptionWithPrecheck.html)。
- **为查找返回“也许”值。** 对于“可能不存在”，使用 `T | undefined` 或一个[选项类型](../选项类型/)；或者当调用方想要一个可用的默认值时，使用一个[特例](../特例/)对象。
- **收集验证错误，而不是抛出第一个。** Fowler 关于用通知取代抛出异常的文章展示了如何收集每一个问题并把它们一起报告。更好的做法是[解析，而非验证](../解析-而非验证/)：一次性地把不可信的输入转换为一个带类型的值，要么返回这个值，要么返回一个问题列表。
- **使用语言自己的退出方式。** 使用 `for...of` 配合 `break` 或 `return`、`Array.prototype.some`、`find` 或者一个带标签的 `break`，而不是从 `forEach` 中抛出异常跳出。

要小心不要摆向另一个极端。真正的故障（一个被破坏的不变式、一个无法访问的数据库、一个编程错误）仍然应当抛出异常。为它们返回一个结果对象只是重新造出了错误码，而调用方会忽略它们。

## 何时使用

在少数几种情况下，为非致命的结果使用异常是一个合理的、有意为之的选择：

- **当语言的习惯用法期望如此时。** Python 的迭代协议以 `StopIteration` 结束，而 EAFP 风格在那里是符合习惯的，并且很便宜。遵循你正在编写的那门语言。
- **当先进行检查会引入一个竞态条件时。** 先测试一个文件是否存在，然后再打开它，是一个“检查时间到使用时间”的缺陷；打开它并捕获“未找到”才是正确的。
- **当结果很罕见，而调用方很遥远时。** 在遇到第一个致命的语法错误时，用一次抛出来中止一个深度嵌套的解析器或一次漫长的计算，并在顶层捕获它，可能比把一个结果穿过每一个栈帧传递要更清晰。
- **在与会抛出异常的 API 的边界处。** `JSON.parse` 在遇到格式错误的输入时会抛出异常；把它一次性地包装在一个返回结果的函数之中是正确的做法，而那个包装器内部的 `try` 是没有问题的。
- **当框架从设计上就使用异常来控制流程时。** 有些 Web 框架使用抛出的响应或重定向来短路请求处理。配合框架工作，并让这种模式保持在受控的范围之内。

## 何时不使用

- **对于经常发生的结果**，例如缺失的记录、无效的用户输入或被拒绝的付款。
- **在热点循环或高吞吐量的路径中**，在那里异常的创建和栈展开的成本会不断累加。
- **为了提前退出循环、回调或递归**，而语言提供了 `break`、`return` 或短路方法时。
- **当捕获点很宽泛时。** 一个处理你所预期的异常的 catch 也会捕获意外的异常。
- **当结果应当在类型中可见时。** 如果调用方必须处理它，就把它放进返回类型之中，使编译器能够强制他们这样做。
- **对于用户能从一次看到所有问题中受益的验证。**

## 相关模式

- [错误隐藏](../错误隐藏/)：常见的伙伴。为处理预期中的异常而编写的宽泛的捕获，也会吞掉真正的故障。
- [结果类型](../结果类型/)和[选项类型](../选项类型/)：让预期中的结果在签名中变得明确的类型。
- [以异常取代错误码](../以异常取代错误码/)：方向相反的重构，对于真正的失败是正确的，而当它被应用于正常的结果时就被滥用了。
- [特例](../特例/)：一个表示“缺失”或“未知”的多态对象，它同时避免了空值和异常。
- [解析，而非验证](../解析-而非验证/)：一种在边界处把无效的输入作为数据来处理的方式。
- [快速失败](../快速失败/)：异常是做这件事的正确工具，即在遇到真正的故障时立即停下来。
- [面条代码](../面条代码/)：由异常驱动的跨栈帧跳转，产生了与非结构化的 goto 同样纠缠不清的流程。

## 参考文献与延伸阅读

- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。“Use exceptions only for exceptional conditions”这一条目是这条规则的权威表述，并用一个通过捕获越界异常来结束的数组循环作为例子。
- Andrew Hunt 和 David Thomas，*The Pragmatic Programmer*，Addison-Wesley，1999 年。建议把异常用于异常的问题。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。其中包括 Replace Exception with Precheck 和 Replace Error Code with Exception。<https://refactoring.com/catalog/replaceExceptionWithPrecheck.html>
- Martin Fowler，“Replacing Throwing Exceptions with Notification in Validations”，martinfowler.com，2014 年。<https://martinfowler.com/articles/replaceThrowWithNotification.html>
- Microsoft Learn，“Exceptions and Performance”，.NET Framework Design Guidelines。描述了 Tester-Doer 和 Try-Parse 模式。<https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/exceptions-and-performance>
- Joel Spolsky，“Exceptions”，Joel on Software，2003 年 10 月 13 日。<https://www.joelonsoftware.com/2003/10/13/13/>
- Python 文档，术语表条目“EAFP”。<https://docs.python.org/3/glossary.html>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Wikipedia，“Exception handling”。<https://en.wikipedia.org/wiki/Exception_handling>
