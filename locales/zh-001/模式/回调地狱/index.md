---
title: 回调地狱
slug: 回调地狱
category: anti-patterns
kind: anti-pattern
summary: 异步步骤通过把回调嵌套在回调之中串联起来，于是控制流、错误处理和代码的形状都不断地向右漂移，直到难以把握。
aliases:
  - 回调地狱
  - 厄运金字塔
  - 回调金字塔
  - Pyramid of doom
  - Callback pyramid
tags:
  - asynchronous-programming
  - javascript
  - error-handling
  - readability
  - concurrency
related:
  - future-与-promise
  - 续延传递风格
  - 箭头型代码
  - 面条代码
  - 错误隐藏
  - 事件循环
  - 结构化并发
---
# 回调地狱

## 概要

回调地狱是这样一种异步代码的样子：每一个依赖于前一步的步骤，都被写成一个传递给前一步的函数。每一个新的步骤都增加一层嵌套，错误检查在每一层都重复出现，而代码形成了一个横向的金字塔，难以阅读，难以修改，并且容易出错。它是早期 [Node.js](https://en.wikipedia.org/wiki/Node.js) 和浏览器 JavaScript 的标志性痛点，而且在任何只通过一个[回调](https://en.wikipedia.org/wiki/Callback_(computer_programming))来报告完成的 API 中，它仍然会出现。

## 别名

厄运金字塔（pyramid of doom），来自缩进所形成的三角形形状（Wikipedia 有一篇关于[厄运金字塔](https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming))的文章，它也涵盖了深度嵌套的条件语句）。回调金字塔。Max Ogden 的网站 callbackhell.com 在 JavaScript 社区中推广了这个名称，并在 Promise 成为语言的一部分之前，就给出了摆脱它的实用建议。

## 症状

- **向右行进的缩进。** 顺利路径位于五六层深的地方，而结尾的几行是一段由 `});` 组成的楼梯。
- **重复的错误检查。** 每一个回调都以 `if (err) return callback(err);` 开头，而其中有一个漏掉了。
- **为了共享结果而被提升到外层的变量。** 因为一个步骤需要一个来自两层之上的值，代码在顶部声明了 `let order;`，然后从一个回调内部给它赋值。
- **本可以并行的顺序调用。** 相互独立的查找一个接一个地运行，因为嵌套是眼前唯一的组合工具。
- **被调用两次或从未被调用的回调。** 在一个错误之后漏掉了一个提前的 `return`，于是错误路径和成功路径都运行了；或者一个分支完全忘记了回调，于是请求就挂起了。
- **逃逸的异常。** 一个回调内部的 `throw` 不会被外层调用周围的 `try` 捕获，因为外层调用早已返回。
- **难以跟踪的栈追踪。** 错误浮现时带着从事件循环开始、而不是从发起这个操作的代码开始的栈追踪。

## 成因

- **只有回调的 API。** 较老的 Node.js 核心模块和许多库都用错误优先的回调 `(err, result) => void` 来报告完成。这种风格是[续延传递风格](../续延传递风格/)的一种形式，而在没有帮助的情况下，它从结构上就会产生嵌套。
- **按照你思考的顺序编写异步代码。** “加载订单，然后预留库存，然后收费，然后发送电子邮件”自然而然地被翻译成了嵌套的匿名函数。
- **到处都是匿名函数。** 内联的闭包让每一个步骤都无法被单独命名、测试或复用。
- **没有用于组合的共享词汇。** 没有[Future 与 Promise](../future-与-promise/)，就没有一个表示“一个之后会到达的结果”的值，所以你无法传递它、组合它或返回它。
- **增量式的增长。** 每一项新的需求（“同时写一条审计记录”）都会再增加一层，而没有任何一次单独的修改让人感觉是它让代码变得不可读的。

## 后果

- **错误处理不可靠。** 每一层都必须记得转发错误。一个漏掉的检查就会把一次数据库失败变成一次悄无声息的挂起，或者一次没有任何上下文的崩溃，而这常常会滑向[错误隐藏](../错误隐藏/)。
- **控制流难以推理。** 循环、重试、超时和提前退出都很难表达，所以它们常常是错误的或者缺失的。
- **重构有风险。** 移动一个步骤意味着要移动一个闭包，以及它从外层作用域中捕获的一切。
- **测试很粗糙。** 埋在闭包内部的步骤无法被单独测试，所以测试要驱动整条链。
- **性能被白白浪费。** 本可以并发运行的工作按顺序运行，因为用原始的回调实现并行需要手工编写计数器。
- **取消几乎是不可能的。** 没有任何可以取消的句柄，所以一个已经被客户端放弃的请求仍在继续刷卡收费和发送电子邮件。

## 示例

一个 Node.js 中的订单履行处理程序，针对回调风格的数据访问、支付和邮件客户端编写。

```typescript
type Callback<T> = (err: Error | null, result?: T) => void;

interface Order { id: string; customerId: string; items: { sku: string; qty: number }[]; totalCents: number }
interface Customer { id: string; email: string; defaultCardToken: string }

declare const ordersDb: { load(id: string, cb: Callback<Order>): void; markPaid(id: string, chargeId: string, cb: Callback<void>): void };
declare const customersDb: { load(id: string, cb: Callback<Customer>): void };
declare const inventory: { reserve(items: Order["items"], cb: Callback<string>): void; release(reservationId: string, cb: Callback<void>): void };
declare const payments: { charge(token: string, cents: number, cb: Callback<{ chargeId: string }>): void };
declare const mailer: { send(to: string, subject: string, cb: Callback<void>): void };

export function fulfillOrder(orderId: string, done: Callback<string>): void {
  ordersDb.load(orderId, (err, order) => {
    if (err || !order) return done(err ?? new Error("order not found"));
    customersDb.load(order.customerId, (err, customer) => {
      if (err || !customer) return done(err ?? new Error("customer not found"));
      inventory.reserve(order.items, (err, reservationId) => {
        if (err || !reservationId) return done(err ?? new Error("reservation failed"));
        payments.charge(customer.defaultCardToken, order.totalCents, (err, charge) => {
          if (err || !charge) {
            inventory.release(reservationId, () => {
              // Release error ignored; original error reported.
              done(err ?? new Error("charge failed"));
            });
            return;
          }
          ordersDb.markPaid(order.id, charge.chargeId, (err) => {
            if (err) return done(err);
            mailer.send(customer.email, "Your order is confirmed", (err) => {
              if (err) console.warn("email failed", err); // keep going
              done(null, charge.chargeId);
            });
          });
        });
      });
    });
  });
}
```

注意阅读和修改这段代码要付出什么代价。加载订单和加载顾客无法并行，即使它们是独立的也不行，因为顾客 ID 来自订单，但失败时释放库存的逻辑必须被编织进一个特定的层次之中。如果 `markPaid` 同步地抛出异常，而不是带着一个错误进行回调，那么这个异常就会逃逸到事件循环，并让进程崩溃。在支付调用周围添加一个超时，意味着要把一层包裹在计时器的簿记之中，并确保 `done` 不会被触发两次。

## 重构后的方案

解药是把“一个之后会到达的结果”表示为一个值，然后用普通的控制流来组合这些值。在 JavaScript 和 TypeScript 中，这个值就是 [Promise](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise)，而普通的控制流来自 [async/await](https://en.wikipedia.org/wiki/Async/await)（在 ECMAScript 2017 中被标准化）。

首先，在边缘处一次性地转换回调 API。Node 的 `util.promisify` 为错误优先的回调做了这件事；对于你自己的代码，一个小小的适配器就足够了。

```typescript
import { promisify } from "node:util";

const loadOrder = promisify(ordersDb.load).bind(ordersDb) as (id: string) => Promise<Order>;
const loadCustomer = promisify(customersDb.load).bind(customersDb) as (id: string) => Promise<Customer>;
const reserve = promisify(inventory.reserve).bind(inventory) as (items: Order["items"]) => Promise<string>;
const release = promisify(inventory.release).bind(inventory) as (id: string) => Promise<void>;
const charge = promisify(payments.charge).bind(payments) as (token: string, cents: number) => Promise<{ chargeId: string }>;
const markPaid = promisify(ordersDb.markPaid).bind(ordersDb) as (id: string, chargeId: string) => Promise<void>;
const sendMail = promisify(mailer.send).bind(mailer) as (to: string, subject: string) => Promise<void>;

export async function fulfillOrder(orderId: string, signal?: AbortSignal): Promise<string> {
  const order = await loadOrder(orderId);
  const customer = await loadCustomer(order.customerId);
  signal?.throwIfAborted();

  const reservationId = await reserve(order.items);
  let chargeId: string;
  try {
    ({ chargeId } = await charge(customer.defaultCardToken, order.totalCents));
  } catch (err) {
    await release(reservationId).catch((releaseErr) =>
      console.error("release failed after charge failure", { reservationId, releaseErr }));
    throw new Error(`charge failed for order ${order.id}`, { cause: err });
  }

  await markPaid(order.id, chargeId);
  // Confirmation email is best-effort, and the decision is explicit.
  await sendMail(customer.email, "Your order is confirmed").catch((mailErr) =>
    console.warn("confirmation email failed", { orderId, mailErr }));
  return chargeId;
}

// Usage from an HTTP handler, with cancellation tied to the request.
export async function handleFulfill(orderId: string, request: { signal: AbortSignal }) {
  const chargeId = await fulfillOrder(orderId, request.signal);
  return { status: 200, body: { chargeId } };
}
```

现在，这个函数可以从上到下地阅读了。一个 `try`/`catch` 同时涵盖了同步的抛出和异步的拒绝。支付失败时的补偿是明确的、局部的。错误原因通过 ES2022 的 `cause` 选项串联起来，所以日志会显示真正出了什么问题。取消以一个 [AbortSignal](https://developer.mozilla.org/en-US/docs/Web/API/AbortController) 的形式传递。

当步骤确实是相互独立的时候，比如说，加载顾客的会员状态和当前的运费，就用 `Promise.all` 让它们一起运行，而不是嵌套它们，或者一个接一个地 await 它们。

Promise 和 `await` 是最常见的修复办法，但不是唯一的。callbackhell.com 推荐了三种即使没有 Promise 也能奏效的技术，它们值得保留：给你的函数命名，让它们保持扁平，并把它们移到顶层或者它们自己的模块之中。对于事件流而不是单一结果，一个[观察者模式](../观察者模式/)或者一个异步迭代器（`for await`）比一条 Promise 链更合适。

### 迁移一个现有的代码库

你很少有机会一次性地重写每一个回调，而你也不需要这样做。一个实用的工作顺序：

1. **在边界处进行包装。** 像上面那样，在一个模块中为每一个回调 API 创建返回 Promise 的版本，并保持原来的版本不变。新代码只使用这些包装器。
2. **从叶子向内转换。** 从最内层的、没有任何依赖者的回调开始，一旦一个外围函数所调用的一切都返回 Promise，就把它变成一个 `async` 函数。
3. **为旧的调用方保留一个回调外观。** Node 的 `util.callbackify` 把一个 `async` 函数变回一个错误优先的函数，所以在你迁移现有调用方的同时，它们仍然能够继续工作。
4. **打开 linter。** 那些标记出悬空的（未被 await 的）Promise，以及在期望一个回调的地方传递了 Promise 的规则，能捕获迁移所引入的大部分缺陷。在 TypeScript 中，typescript-eslint 的 `no-floating-promises` 和 `no-misused-promises` 是常用的一对。
5. **首先测试失败路径。** 原始代码的错误处理是最脆弱的部分，所以要编写让每一个依赖失败的测试，并检查补偿是否运行，以及错误是否带着它的原因浮现出来。

要注意一个行为上的变化：一个回调 API 可能在某些分支中同步地回调，而在另一些分支中异步地回调（有时被称为“释放 Zalgo”）。迁移之后，每一个后续步骤都异步地运行，这更可预测，但可能会改变旧代码无意中所依赖的副作用的顺序。

如果每一个 `.then` 都嵌套下一个、而不是返回它，那么一条 Promise 链也可能重新造出金字塔。从 `.then` 处理程序中返回 Promise，或者干脆使用 `await`。

## 何时使用

回调本身是没有问题的；地狱在于嵌套。在少数几种狭窄的情况下，嵌套的回调是一个合理的选择：

- **一两层深。** 一个用于事件监听器或单步完成处理程序的单一回调是清晰的，不需要重构。
- **会多次触发的事件处理程序。** `server.on("request", ...)` 和 DOM 监听器从本质上就是回调；一个 Promise 只会解决一次。
- **分配很重要的热点底层代码。** 有些库保留了基于回调的内部实现，以避免每次调用都分配一个 Promise，同时在其上暴露一个 Promise API。
- **没有 Promise 的环境。** 非常老的运行时或者受限的嵌入式 JavaScript 引擎可能只留下了回调这一个工具，在这种情况下，具名的、扁平的函数就是缓解措施。

## 何时不使用

- **当步骤形成一个带有共享状态的序列时。** 那恰恰是 `async` 函数直接表达的东西。
- **当你需要可靠的错误传播时。** 在每一层进行手工的 `if (err)` 检查，最终总会漏掉一个。
- **当相互独立的操作应当并发运行时。** `Promise.all` 和 `Promise.allSettled` 比计数器更清晰，也更难出错。
- **当你需要超时、重试或取消时。** 这些与 Promise 和 `AbortSignal` 自然地组合在一起，而与嵌套的回调组合起来则很痛苦。
- **在一个现代运行时上的新代码中。** 每一个主流的 JavaScript 运行时和大多数库现在都提供了基于 Promise 的 API，例如 `node:fs/promises`。

## 相关模式

- [Future 与 Promise](../future-与-promise/)：把一个待定的结果变成一个值的抽象；主要的解药。
- [续延传递风格](../续延传递风格/)：回调所实现的编程风格；回调地狱就是在没有工具的情况下手工编写的 CPS。
- [箭头型代码](../箭头型代码/)：由嵌套的条件语句而不是嵌套的回调所导致的同样的向右漂移。
- [面条代码](../面条代码/)：纠缠在一起的控制流这一更大的家族。
- [错误隐藏](../错误隐藏/)：一个常见的后果，当一个被遗忘的 `if (err)` 悄无声息地丢掉了一次失败时。
- [事件循环](../事件循环/)：让回调从一开始就成为必需的运行时模型。
- [结构化并发](../结构化并发/)：一种更严格的纪律，它把并发任务的生命周期与一个词法作用域绑定在一起。

## 参考文献与延伸阅读

- Max Ogden 及其贡献者，“Callback Hell”。<http://callbackhell.com/>
- Wikipedia，“Pyramid of doom (programming)”。<https://en.wikipedia.org/wiki/Pyramid_of_doom_(programming)>
- Wikipedia，“Callback (computer programming)”。<https://en.wikipedia.org/wiki/Callback_(computer_programming)>
- Wikipedia，“Futures and promises”。<https://en.wikipedia.org/wiki/Futures_and_promises>
- MDN Web Docs，“Promise”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Promise>
- MDN Web Docs，“async function”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Statements/async_function>
- Node.js 文档，“JavaScript Asynchronous Programming and Callbacks”。<https://nodejs.org/en/learn/asynchronous-work/javascript-asynchronous-programming-and-callbacks>
- Node.js 文档，Util 模块中的“util.promisify”。<https://nodejs.org/api/util.html>
- Kyle Simpson，*You Don't Know JS: Async & Performance*，O'Reilly，2015 年。解释了为什么回调会失去可信度和可读性，以及 Promise 如何恢复它们。
