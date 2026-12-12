---
title: 最小惊讶原则
slug: 最小惊讶原则
category: principles
kind: principle
summary: 让一个组件的行为符合它的大多数用户原本的预期，使它所做的任何事情都不会让他们感到意外。
aliases:
  - POLA
  - 最少意外原则
  - 最少惊讶规则
  - Principle of Least Surprise
  - Rule of Least Surprise
tags:
  - api-design
  - usability
  - naming
  - developer-experience
related:
  - 命令查询分离
  - 约定优于配置
  - 意图揭示接口
  - 保持简单
  - 里氏替换原则
  - 神秘命名
  - 心理可接受性
  - 快速失败
---
# 最小惊讶原则

## 概要

最小惊讶原则（POLA，Principle of Least Astonishment）说的是，一个组件的行为应当符合它的用户的预期。这些用户可能是点击按钮的人、调用一个函数的开发者，或者阅读一个配置文件的运维人员。当行为与预期相符时，人们无需阅读每一行文档就能正确地使用这个组件。当它不相符时，他们就会犯下一些无论你这一方做多少测试都抓不住的错误，因为缺陷住在你的代码所做的事情与他们所假定的事情之间的缝隙里。

## 表述

一种常见的说法是：如果一个必要的特性有着很高的惊讶系数，那么可能有必要重新设计这个特性。Eric Raymond 在 *The Art of Unix Programming*（2003 年）中的版本更短，即“最少惊讶规则”：在接口设计中，总是做最不令人惊讶的事情。

应用于代码：一个名字、一个签名和一个默认值都做出了承诺。信守它们。

## 起源

几十年来，这个思想一直是编程语言和用户界面领域民间智慧的一部分，这个说法最早的确切出处很难确定。它出现在关于语言设计的讨论中，出现在人机交互领域，也出现在 Unix 传统中，Raymond 把它收录为他的 Unix 哲学规则之一。Joshua Bloch 在他的演讲“How to Design a Good API and Why it Matters”（2006 年）中，把“遵守最小惊讶原则”列为他的指导原则之一。

Ruby 社区以另一种方式让这个说法出了名。人们常说 Ruby 遵循最少意外原则，而它的创造者松本行弘（Yukihiro Matsumoto）曾指出，他指的是他自己的意外，而不是所有人的意外。这个限定语最终被证明是这条原则的核心：预期取决于是谁在预期。

这个基本思想也出现在安全设计中，Saltzer 和 Schroeder 的[心理可接受性](../心理可接受性/)原则（1975 年）要求保护机制符合用户的心智模型，使人们能够正确地使用它们。

## 解释

惊讶是用户的[心智模型](https://en.wikipedia.org/wiki/Mental_model)与实际行为之间的不匹配。用户从好几个来源建立起这个模型，而每一个来源都是一根由你控制的杠杆：

- **名字。** `getUser` 承诺的是读取，而不是创建。`isValid` 承诺的是一个布尔值，而且没有副作用。`delete` 承诺的是那个东西已经不在了。
- **平台的惯例。** 在 JavaScript 中，像 `map` 和 `filter` 这样的数组方法会返回新数组。一个其 `filter` 会就地修改的自定义集合会让所有人吃惊。
- **你自己的 API 内部的一致性。** 如果 `findOrder` 在没有匹配时返回 `undefined`，那么 `findCustomer` 就不应当抛出异常。
- **物理或领域的类比。** 一个让订阅在已付费周期结束之前保持有效的“取消”按钮符合顾客的预期；一个立即退款并终止的按钮可能不符合，也可能符合，这取决于你的市场。去问问他们。
- **以前的版本。** 在不改变名字或签名的情况下改变一个函数所做的事情，会让每一个学过旧行为的人吃惊。

JavaScript 本身就提供了一些众所周知的令人惊讶的例子。`[10, 9, 1].sort()` 返回 `[1, 10, 9]`，因为默认的比较会把元素转换成字符串。`new Date(2026, 1, 1)` 是二月一日，因为月份从零开始计数，而日期从一开始计数。`Array.prototype.sort` 和 `reverse` 会就地修改数组，而大多数其他数组方法则不会。这些都不是规范中的缺陷；它们是意外，而它们会在程序中造成缺陷。

这条原则关乎用户的预期，这意味着你必须了解你的用户。一个让新手吃惊的行为，可能恰恰是专家所预期的，反之亦然。好的设计会选定一个主要受众，并始终如一地服务于它。

## 示例

一家诊所的排班模块有一个预约复诊的辅助函数。下面是第一个版本，它能够工作，也通过了它的测试。

```typescript
interface Appointment {
  patientId: string;
  start: Date;
  duration: number; // seconds? minutes? Callers have to guess.
}

// Surprise 1: mutates the caller's Date.
// Surprise 2: "days" silently means business days.
// Surprise 3: returns null for one failure and throws for another.
function scheduleFollowUp(previous: Appointment, days: number, slots: Appointment[]): Appointment | null {
  const start = previous.start;
  let added = 0;
  while (added < days) {
    start.setDate(start.getDate() + 1);
    const day = start.getDay();
    if (day !== 0 && day !== 6) added++;
  }
  if (days > 90) throw new Error("too far");
  const clash = slots.find((s) => s.start.getTime() === start.getTime());
  if (clash) return null;
  slots.push({ ...previous, start }); // Surprise 4: also books it into the caller's array.
  return { ...previous, start };
}
```

一位调用 `scheduleFollowUp(visit, 14, calendar)` 的开发者在生产环境中发现，原来那次就诊的日期移动了，“14 天”落在了三周之后，发生冲突时返回 `null` 而间隔过长时却抛出异常，并且日历数组被改变了。每一个意外单独来看都说得过去。合在一起，它们让人不阅读源代码就无法安全地使用这个函数。

重新设计的版本信守了它的名字和类型所做出的每一个承诺。

```typescript
interface Appointment {
  readonly patientId: string;
  readonly start: Date;
  readonly durationMinutes: number;
}

type FollowUpResult =
  | { ok: true; appointment: Appointment }
  | { ok: false; reason: "slot-taken" | "beyond-booking-window"; requestedStart: Date };

const MAX_BOOKING_WINDOW_BUSINESS_DAYS = 60;

function addBusinessDays(from: Date, businessDays: number): Date {
  const result = new Date(from.getTime()); // never mutate the input
  let added = 0;
  while (added < businessDays) {
    result.setDate(result.getDate() + 1);
    const weekday = result.getDay();
    if (weekday !== 0 && weekday !== 6) added++;
  }
  return result;
}

function proposeFollowUp(
  previous: Appointment,
  afterBusinessDays: number,
  booked: readonly Appointment[],
): FollowUpResult {
  if (!Number.isInteger(afterBusinessDays) || afterBusinessDays < 1) {
    // A programming error, not a business outcome: fail loudly.
    throw new RangeError(`afterBusinessDays must be a positive integer, got ${afterBusinessDays}`);
  }
  const requestedStart = addBusinessDays(previous.start, afterBusinessDays);
  if (afterBusinessDays > MAX_BOOKING_WINDOW_BUSINESS_DAYS) {
    return { ok: false, reason: "beyond-booking-window", requestedStart };
  }
  const taken = booked.some((a) => a.start.getTime() === requestedStart.getTime());
  if (taken) return { ok: false, reason: "slot-taken", requestedStart };

  return { ok: true, appointment: { ...previous, start: requestedStart } };
}

// Usage: proposing is a query; booking is a separate, explicit step.
const visit: Appointment = { patientId: "p-311", start: new Date("2026-12-07T09:30:00"), durationMinutes: 20 };
const calendar: Appointment[] = [];

const proposal = proposeFollowUp(visit, 10, calendar);
if (proposal.ok) {
  calendar.push(proposal.appointment); // the caller decides to book
} else {
  console.log(`Cannot book: ${proposal.reason} on ${proposal.requestedStart.toDateString()}`);
}
```

单位就在名字中（`durationMinutes`、`afterBusinessDays`）。这个函数被命名为 `proposeFollowUp`，因为它只是提议，并不预约。输入是 `readonly` 的，永远不会被修改。预期之中的业务结果以值的形式返回，形状始终如一，而程序员的误用则会抛出异常。这些都谈不上巧妙；它只是消除了那些一个通情达理的读者会猜错的地方。

## 何时使用

- 设计任何公开的 API 时：库函数、HTTP 接口、命令行标志、配置键。
- 选择默认值时，因为大多数用户从不改变它们，并假定它们是安全的。
- 为函数、参数和字段命名时，特别是在涉及单位、时区或货币的地方。
- 为删除、取消或覆盖之类具有破坏性或不可逆的操作设计面向用户的行为时。
- 演进一个已有的接口时：在旧名字下保留旧行为，在新名字下增加新行为。

## 何时不使用

- 作为反对每一个陌生想法的论据。一种更好的新方法起初可能会让人们吃惊；记录它、讲授它，而不是拒绝它。
- 当你的用户的预期相互冲突、而你无法满足所有人时。明确地选定主要受众，而不是为双方都援引 POLA。
- 用来为照搬一个广泛存在却有害的惯例辩护，例如因为某个遗留系统这样做过就悄悄地忽略错误。
- 在预期的行为并不安全的安全决策中。用户可能预期一个宽松的密码检查；[默认安全](../默认安全/)应当胜出。
- 作为用户研究的替代品。“这不会让我感到意外”并不是关于你的用户的证据。

## 应用该原则

1. **先写调用点。** 在实现一个函数之前，先写出调用它的代码，并像一个陌生人那样阅读它。如果你需要一条注释来解释这次调用，那么这个接口就是令人意外的。
2. **把单位和模式放进名字里。** `timeoutMs`、`amountCents`、`startsAtUtc`、`afterBusinessDays`。像带标记的数字这样的类型可以强制执行名字所暗示的东西。
3. **遵循平台的惯用法。** 从转换类方法中返回新数组，为异步结果使用 `Promise`，在语言本会抛出 `TypeError` 和 `RangeError` 的地方抛出它们。
4. **保持一致。** 为“未找到”选一种惯例，为错误选一种，为分页选一种，并在整个 API 中处处应用它。
5. **让副作用可见。** 查询不应当改变状态（参见[命令查询分离](../命令查询分离/)），而函数不应当修改它们的参数，除非名字这样说了。
6. **选择安全的默认值。** 一个破坏性操作的默认值应当是谨慎的那一个：`dryRun: true`、软删除、需要确认。
7. **和真实的用户一起测试。** 走廊测试、API 设计评审，以及观察某人使用这个接口，可以揭示作者自己看不到的意外。

## 误用与局限

预期并不是普遍的。让一位 JavaScript 开发者吃惊的东西，对一位 Python 开发者来说可能是显而易见的，而一位临床医生对“两周”的理解，可能与一位排班员的理解不同。援引 POLA 却不说明你指的是谁的意外，会让它在设计争论中变成一件修辞武器。

最小惊讶也可能冻结糟糕的设计。如果一个旧的 API 有一个令人意外的行为，而用户已经学会了绕开它，那么“修复”它又会让他们吃惊一次。有时，正确的做法是保留旧行为，把它标记为弃用，并提供一个命名清晰的替代品。

这条原则也并不意味着“永远不要在运行时让任何人吃惊”。[快速失败](../快速失败/)有意地在测试期间用一个异常让开发者吃惊，以免用户日后被损坏的数据吓到。一个响亮的、尽早的、解释清楚的意外，往往是最友善的那一种。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 使用上的缺陷更少，因为调用者猜得对 | 需要知道你的用户是谁，以及他们预期什么 |
| 常见情形所需的文档更少 | 可能为了熟悉感而固化平庸的惯例 |
| 上手更快，代码审查更容易 | 不同的受众预期不同的东西 |
| 建立起对一个 API 或产品的信任 | 更长、更明确的名字和类型增加了冗长 |
| 鼓励整个代码库的一致性 | 难以衡量；争论可能变得主观 |

核心矛盾在于熟悉与改进之间。符合预期让一个组件在今天易于使用，而一些最好的设计会随着时间改变人们的预期。解决办法是在小处不令人意外（名字、默认值、错误处理、副作用），在大处深思熟虑：当你打破惯例时，要明确地这样做，清楚地为它命名，并解释原因。

## 相关模式

- [命令查询分离](../命令查询分离/)：一个会改变状态的 getter 是一个 API 所能做的最令人惊讶的事情之一。
- [约定优于配置](../约定优于配置/)：依赖于共同的约定，并且只有在这些约定不令人意外时才行得通。
- [意图揭示接口](../意图揭示接口/)：无需阅读方法体，就能告诉调用者一个方法做什么的名字。
- [保持简单](../保持简单/)：更简单的行为留给意外的地方更少。
- [里氏替换原则](../里氏替换原则/)：一个行为与其基类型不同的子类型，会让每一个针对基类型编写的调用者吃惊。
- [神秘命名](../神秘命名/)：名字没有揭示代码做什么的代码坏味道。
- [心理可接受性](../心理可接受性/)：要求保护措施必须符合用户心智模型的安全原则。
- [快速失败](../快速失败/)：宁愿让开发者尽早地、明确地吃惊，也不愿让用户晚些时候、悄无声息地吃惊。

## 参考文献与延伸阅读

- Eric S. Raymond，*The Art of Unix Programming*，Addison-Wesley，2003 年。参见第 1 章中的“Rule of Least Surprise”。
- Joshua Bloch，“How to Design a Good API and Why it Matters”，演讲，2006 年。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。
- Jerome H. Saltzer 和 Michael D. Schroeder，“The Protection of Information in Computer Systems”，*Proceedings of the IEEE*，1975 年。
- Donald A. Norman，*The Design of Everyday Things*，修订版，Basic Books，2013 年。
- Steve Krug，*Don't Make Me Think, Revisited*，New Riders，2014 年。
- Wikipedia，“Principle of least astonishment”。<https://en.wikipedia.org/wiki/Principle_of_least_astonishment>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。参见“Intention-Revealing Interfaces”。
