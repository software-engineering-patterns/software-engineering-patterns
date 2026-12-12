---
title: 偏应用
slug: 偏应用
category: functional
kind: pattern
summary: 现在就固定一个函数的部分参数，并得到一个只接受其余参数的新函数。
aliases:
  - 参数绑定
  - 函数特化
  - Argument binding
  - Function specialization
tags:
  - functional-programming
  - arity
  - specialization
  - reuse
related:
  - 柯里化
  - 闭包
  - 高阶函数
  - 函数组合
  - 依赖注入
  - 过长参数列表
  - 函数参数化
---
# 偏应用

## 概要

偏应用接受一个函数及其部分参数，并返回一个等待其余参数的新函数。固定了渠道和模板的 `notify(channel, template, customer, data)` 变成了 `emailOrderShipped(customer, data)`。新函数是通用函数的一个特化版本，它随身携带着被固定的参数，所以调用方不再重复它们，而特化的名字记录了它的用途。

## 别名

参数绑定（argument binding，得名于 JavaScript 的 `Function.prototype.bind` 和 C++ 的 `std::bind`）、函数特化（function specialization）。

## 意图

通过提供那些很早就已知的参数，从通用的函数推导出具体的、随时可用的函数，使调用点只传递真正变化的东西，而特化的行为可以被交给对被固定的参数一无所知的代码。

## 问题

一个电子商务平台有一个通用的通知函数。它经过了充分的测试，并为每一个渠道处理重试、模板和审计日志：

```typescript
async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> { /* ... */ }
```

在整个代码库中，它被一遍又一遍地这样调用：

```typescript
await notify(emailChannel, "order-shipped", customer, { orderId, trackingUrl });
await notify(emailChannel, "order-shipped", giftRecipient, { orderId, trackingUrl });
await notify(smsChannel, "delivery-window", customer, { window });
```

前两个参数是由业务事件决定的，而不是由调用点决定的，然而每一个调用方都在重复它们。当市场部把模板重命名为 `"order-dispatched"` 时，有人必须找到并修改十四个字符串字面量，并且漏掉了两个。更糟的是，发货模块现在依赖于 `emailChannel`、模板目录以及通知的内部细节，而它想说的只是“告诉这个客户他们的订单已经发货了”。而当仓库作业想要接受“一个告诉客户他们的订单已经发货的函数”作为参数（使测试可以传入一个伪造）时，并没有这样一个函数可以传递，只有一个有四个参数的通用函数。

## 背景与制约因素

- **参数有着不同的生命周期。** 渠道和模板在启动时就按业务事件固定下来了；客户和变量在每一次调用时都会变化。
- **通用的函数是有价值的。** 一个带有一种重试策略和一条审计跟踪的 `notify`，比每个模板一个函数更好。
- **调用点应当说出它们的意思。** `emailOrderShipped(customer, vars)` 陈述的是意图；`notify(emailChannel, "order-shipped", ...)` 陈述的是机制。
- **使用者想要窄的接口。** 接收一个函数的代码，应当得到一个参数恰好是它所提供的那些参数的函数。
- **并不是每一种语言特性都有帮助。** 默认参数只涵盖带有一个固定默认值的末尾参数；手工编写的包装函数会成倍增加。
- **类型必须保留下来。** 一个特化的函数应当保留其余参数确切的参数类型和返回类型。

## 解决方案

创建一个新的函数，它通过闭包捕获被固定的参数，并把它们连同它之后被调用时收到的任何参数一起转发给原始函数。在 TypeScript 中有三种常见的方式：

1. **一个箭头函数**：`const emailOrderShipped = (c: Customer, v: Vars) => notify(emailChannel, "order-shipped", c, v);` 这是手工进行的偏应用，它可以固定任何位置上的任何参数。
2. **`Function.prototype.bind`**：`notify.bind(null, emailChannel, "order-shipped")` 固定开头的参数（以及 `this`）。在启用了 `strictBindCallApply` 编译器选项（由 `strict` 启用）时，TypeScript 会为结果正确地标注类型。
3. **一个带类型的 `partial` 辅助函数**：一个接受一个函数和开头的参数的[高阶函数](../高阶函数/)，它使用可变元组类型来计算剩余的参数。

参与者有：

- **通用函数**：原始的多参数函数。它不会改变。
- **被固定的参数**：很早就已知的值，例如配置、依赖以及业务事件的标识符。
- **特化的函数**：结果，它通过一个[闭包](../闭包/)记住被固定的参数，并接受剩余的参数。
- **使用者**：调用特化函数的代码，它通常并不知道这个函数是特化的。

### 偏应用与柯里化

[柯里化](../柯里化/)把一个函数的形态改变为一串单参数的函数，并不固定任何东西；偏应用固定值，并返回一个关于其余参数的函数，它可以一次接受好几个参数。一个柯里化的函数让对一个前缀的偏应用变得微不足道（`f(a)`），但你不需要柯里化就可以进行偏应用：`bind`、一个箭头函数或者一个辅助函数都可以作用于普通的函数。偏应用还可以一步固定任意多个参数，而一个柯里化的函数一次只接受一个。

### 偏应用与依赖注入

把一个依赖作为一个函数的第一个参数固定下来，是[依赖注入](../依赖注入/)的函数式形式。构造函数注入给出的是一个持有好几个协作者并暴露好几个方法的对象；偏应用给出的是一个持有它自己的协作者的函数。对于有许多操作的服务，优先使用构造函数注入；对于作为值被传来传去的单个操作，优先使用偏应用。

## 结构

```mermaid
flowchart LR
    G["notify(channel, template, customer, vars)"]
    P["partial(notify, emailChannel, ORDER_SHIPPED)"]
    S["emailOrderShipped(customer, vars)"]
    J["warehouse job"]
    G --> P
    P -- "returns" --> S
    S -- "passed to" --> J
    J -- "calls with customer, vars" --> S
    S -- "forwards all four arguments" --> G
```

通用函数在启动时被包装一次，带上属于业务事件的参数。特化的函数被交给仓库作业，它只提供每次调用的值。在每一次调用时，特化的函数把被固定的参数和新的参数转发给通用函数。

## 示例

从领域和通用函数开始。函数体只是一个草图：重要的是签名。

```typescript
interface Customer { id: string; email: string; phone?: string; locale: string }
type TemplateId = "order-shipped" | "delivery-window" | "refund-issued";
interface DeliveryReceipt { messageId: string; channel: string; sentAt: Date }

interface Channel {
  name: "email" | "sms";
  send(to: string, body: string): Promise<string>; // returns a provider message ID
}

declare function renderTemplate(template: TemplateId, locale: string, vars: Record<string, string>): string;

async function notify(
  channel: Channel,
  template: TemplateId,
  customer: Customer,
  vars: Record<string, string>,
): Promise<DeliveryReceipt> {
  const to = channel.name === "sms" ? customer.phone : customer.email;
  if (!to) throw new Error(`customer ${customer.id} has no ${channel.name} address`);
  const messageId = await channel.send(to, renderTemplate(template, customer.locale, vars));
  return { messageId, channel: channel.name, sentAt: new Date() };
}
```

接下来是一个带类型的 `partial` 辅助函数。可变元组类型（从 TypeScript 4.0 开始可用）把参数列表拆分为被固定的头部和剩余的尾部：

```typescript
export function partial<Head extends unknown[], Tail extends unknown[], R>(
  fn: (...args: [...Head, ...Tail]) => R,
  ...head: Head
): (...tail: Tail) => R {
  return (...tail: Tail) => fn(...head, ...tail);
}
```

在启动时，组合根为每一个业务事件构建一个特化的函数。其余的代码依赖于窄的函数类型，而不是依赖于 `notify` 或渠道：

```typescript
type NotifyShipped = (customer: Customer, vars: { orderId: string; trackingUrl: string }) => Promise<DeliveryReceipt>;

declare const emailChannel: Channel;
declare const smsChannel: Channel;

// Typed constants keep the template IDs from widening to string during inference.
const ORDER_SHIPPED: TemplateId = "order-shipped";
const REFUND_ISSUED: TemplateId = "refund-issued";

export const emailOrderShipped: NotifyShipped = partial(notify, emailChannel, ORDER_SHIPPED);
export const emailRefundIssued = partial(notify, emailChannel, REFUND_ISSUED);

// bind does the same for leading arguments; strict mode types it as (customer, vars) => Promise<DeliveryReceipt>.
export const smsDeliveryWindow = notify.bind(null, smsChannel, "delivery-window");

// To fix a later argument, write the arrow function yourself.
const smsWindowFor = (window: string) => (customer: Customer) =>
  smsDeliveryWindow(customer, { window });
```

仓库作业以参数的形式接收特化的函数。它不可能选错模板或渠道，因为它从来看不到它们，而它的测试传入了一个伪造：

```typescript
interface Shipment { orderId: string; trackingUrl: string; customer: Customer; giftRecipient?: Customer }

export async function confirmShipments(shipments: readonly Shipment[], notifyShipped: NotifyShipped): Promise<number> {
  let sent = 0;
  for (const { orderId, trackingUrl, customer, giftRecipient } of shipments) {
    await notifyShipped(customer, { orderId, trackingUrl });
    if (giftRecipient) await notifyShipped(giftRecipient, { orderId, trackingUrl });
    sent += giftRecipient ? 2 : 1;
  }
  return sent;
}

// Production wiring
await confirmShipments(await loadTodaysShipments(), emailOrderShipped);

// Morning reminders for everyone with a delivery window today
const remindMorning = smsWindowFor("8:00 to 12:00");
await Promise.all((await loadMorningDeliveries()).map(remindMorning));

declare function loadTodaysShipments(): Promise<Shipment[]>;
declare function loadMorningDeliveries(): Promise<Customer[]>;
```

```typescript
// In a test: no channels, no templates, just a recording fake.
const calls: string[] = [];
const fakeNotify: NotifyShipped = async (customer, vars) => {
  calls.push(`${customer.id}:${vars.orderId}`);
  return { messageId: "test", channel: "email", sentAt: new Date(0) };
};
const count = await confirmShipments(
  [{ orderId: "ord-9", trackingUrl: "https://track.example/9", customer: { id: "c1", email: "a@example.com", locale: "en-US" } }],
  fakeNotify,
);
// count === 1, calls deep-equals ["c1:ord-9"]
```

那次曾经触及十四个调用点的模板重命名，现在只触及组合根中的一行。

## 何时使用

- 一个通用的函数被反复地用同样的开头参数调用：一个渠道、一个租户、一个配置对象、一个日志记录器、一个数据库句柄。
- 你想要把一个窄的、随时可以调用的函数交给另一个模块、一个回调槽位，或者一个诸如 `map` 或事件发射器之类的[高阶函数](../高阶函数/)。
- 不同的业务事件以不同的固定设置重用一个通用的实现，而每一个特化都值得拥有它自己的名字。
- 你需要调整一个函数的元数，以契合一条用[函数组合](../函数组合/)构建的管道。
- 测试应当在不模拟模块的情况下用一个伪造替换一种行为：依赖于特化的函数类型，并注入它。

## 何时不使用

- 被固定的参数几乎在每一次调用时都不同。特化节省不了任何东西，还增加了一个名字。
- 一个函数之所以有一个[过长参数列表](../过长参数列表/)，是因为它做了太多的事情。用偏应用隐藏一半的参数会掩盖这种坏味道；引入一个参数对象，或者拆分这个函数。
- 一个服务有许多共享同样依赖的相关操作。一个带有构造函数注入的类或模块，比一打各自独立绑定的函数能更清晰地把它们组织在一起。
- 被固定的参数是调用方期望之后会改变的可变对象。特化的函数持有的是一个引用，所以之后的修改会泄漏进来，而替换这个对象则不会。
- 读者无法分辨一个函数来自哪里。一串分布在多个文件中的 `bind` 调用，让人很难回答“这会发送哪一个模板？”。把特化保留在一个明显的地方。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 消除了重复的参数以及它们导致的重复缺陷 | 增加了一层：调用点不再显示被固定的参数 |
| 特化的名字在调用点记录了意图 | 栈跟踪会显示包装器以及 `bound` 函数的名字 |
| 使用者依赖于窄的函数类型，并且易于测试 | `bind` 也会固定 `this`，这会让方法的调用方感到意外 |
| 作用于普通的函数；不需要柯里化或重写 | 辅助函数只固定开头的参数；其他位置需要手工编写的箭头函数 |
| 契合期望更少参数的管道和回调 | 重载的或泛型的函数在被偏应用时会失去精确性 |

核心矛盾在于调用点的简洁与被调用内容的可见性之间。偏应用隐藏了每一个调用方都在重复的参数，这消除了噪音以及一类复制粘贴的缺陷，但它也隐藏了一个读者在调试时可能想要看到的参数。在一个地方进行特化，靠近组合根或者在模块的顶部，给每一个特化的函数起一个说明它做什么的名字，并让人可以从那里很容易地找到通用函数。

## 实现要点

- **对于普通的函数，优先使用箭头函数或一个带类型的辅助函数，而不是 `bind`。** `bind` 需要一个 `this` 参数（对于普通函数是 `null`），并把函数的 `name` 改为 `bound notify`，这在跟踪中很有用，但在代码中令人困惑。
- **对方法使用 `bind`**，当你需要把一个方法作为回调传递时：`orders.forEach(this.audit.record.bind(this.audit))` 让 `this` 保持正确。
- **泛型函数会失去泛型。** 偏应用一个泛型函数会实例化它的类型参数。如果你需要结果保持泛型，就手工编写带有它自己的类型参数的特化函数。
- **被固定的参数只求值一次。** `partial(log, new Date())` 会永远捕获同一个日期。如果一个值在每一次调用时都必须是新的，就传入一个产生它的函数，或者让这个参数保持未绑定。
- **占位符。** 诸如 Lodash（带有 `_` 的 `_.partial`）和 Ramda（`R.__`）之类的库支持用占位符来固定非开头的参数。它们很方便，但很难标注类型；在 TypeScript 中，一个箭头函数通常更清晰。
- **为特化而排列参数。** 在设计新的函数时把稳定的参数放在前面，这与让柯里化变得有用的数据在后的建议是相同的。

## 已知应用

- JavaScript 的 `Function.prototype.bind` 以及 C++ 的 `std::bind` 和 `std::bind_front`。
- Python 的 `functools.partial`，被广泛地用于适配回调和配置处理器。
- Lodash 的 `_.partial` 和 `_.partialRight`，以及 Ramda 的 `R.partial`。
- Haskell、ML、OCaml 和 F# 中的每一个函数，在那里把一个柯里化的函数应用于比它所接受的更少的参数是普通的语法。
- Express 和类似的框架，其中诸如 `requireRole("admin")` 之类的中间件工厂返回一个固定了角色的请求处理器，这是一种手工编写的偏应用形式。

## 相关模式

- [柯里化](../柯里化/)：重塑一个函数，使对开头参数的偏应用变得自动。
- [闭包](../闭包/)：把被固定的参数存储在特化函数之内的机制。
- [高阶函数](../高阶函数/)：`partial` 和 `bind` 是高阶函数，而特化的函数常常被传给其他函数。
- [函数组合](../函数组合/)：偏应用把多参数的函数适配为管道所需要的单参数步骤。
- [依赖注入](../依赖注入/)：偏应用依赖就是针对单个函数的依赖注入。
- [过长参数列表](../过长参数列表/)：偏应用可能会掩盖而不是修复的那种坏味道。
- [函数参数化](../函数参数化/)：相反的方向，把好几个特化的函数合并为一个带有一个参数的通用函数。

## 参考文献与延伸阅读

- Wikipedia，“Partial application”。<https://en.wikipedia.org/wiki/Partial_application>
- MDN Web Docs，“Function.prototype.bind()”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Function/bind>
- TypeScript 手册，“More on Functions”。<https://www.typescriptlang.org/docs/handbook/2/functions.html>
- HaskellWiki，“Partial application”。<https://wiki.haskell.org/Partial_application>
- Scott Wlaschin，“Partial application”，F# for Fun and Profit。<https://fsharpforfunandprofit.com/posts/partial-application/>
- Kyle Simpson，*Functional-Light JavaScript*，2017 年，第 3 章“Managing Function Inputs”。<https://github.com/getify/Functional-Light-JS>
- Luis Atencio，*Functional Programming in JavaScript*，Manning，2016 年。<https://www.manning.com/books/functional-programming-in-javascript>
- Harold Abelson 和 Gerald Jay Sussman 与 Julie Sussman，*Structure and Interpretation of Computer Programs*，第 2 版，MIT Press，1996 年。第 1.3 节通过返回捕获了参数的过程来构建特化的过程。
