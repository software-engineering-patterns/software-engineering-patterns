---
title: 里氏替换原则
slug: 里氏替换原则
category: principles
kind: principle
summary: 子类型必须信守其超类型所做出的每一项承诺，这样针对超类型编写的代码在拿到任何一个子类型时都能继续正常工作。
aliases:
  - LSP
  - 可替换性
  - 行为子类型
  - Substitutability
  - Behavioral subtyping
tags:
  - solid
  - subtyping
  - contracts
  - object-oriented-design
related:
  - 契约式设计
  - 被拒绝的遗赠
  - 组合优于继承
  - 开闭原则
  - 接口隔离原则
  - 以委托取代子类
  - 以委托取代超类
  - 空对象模式
---
# 里氏替换原则

## 概要

里氏替换原则（LSP，Liskov Substitution Principle）说的是，如果代码能够与某个类型一起工作，那么它必须能够与这个类型的每一个子类型继续一起工作，而无需知道自己拿到的是哪一个。一个能通过编译的子类型并不自动就是一个有效的子类型：它还必须按照超类型对调用者所承诺的方式行事。当它做不到时，调用者就会开始检查具体的类型，特殊情况四处蔓延，而多态就不再物有所值。

## 表述

Barbara Liskov 在她 1987 年的 OOPSLA 主题演讲“Data Abstraction and Hierarchy”中非正式地陈述了这个思想：

> 这里想要的是类似下面这样的替换性质：如果对于类型 S 的每一个对象 o1，都存在一个类型 T 的对象 o2，使得对于所有以 T 定义的程序 P，当用 o1 替换 o2 时 P 的行为保持不变，那么 S 就是 T 的子类型。

Liskov 和 Jeannette Wing 在“A Behavioral Notion of Subtyping”（1994 年）中把它变得精确：

> 设 φ(x) 是一个关于类型 T 的对象 x 的可证明的性质。那么对于类型 S 的对象 y，φ(y) 也应当为真，其中 S 是 T 的子类型。

Robert C. Martin 给出的更简短的工程版本是：子类型必须能够替换它们的基类型。它是 SOLID 中的“L”。

## 起源

[Barbara Liskov](https://en.wikipedia.org/wiki/Barbara_Liskov) 在整个 1970 年代都致力于数据抽象的研究，其中包括 CLU 语言。到了 1980 年代中期，面向对象语言把继承用于两个不同的目的：共享实现，以及声明一个类型是另一个类型的一种。她的主题演讲论证了这两者应当保持分离，并且只有当子类型的行为像它们的超类型时，层次结构才有助于推理。

1994 年与 Wing 合作的论文通过规约把“行为像”形式化了：前置条件、后置条件、不变式，以及一种新的“历史约束”，它限制了一个子类型的状态可以如何演变。大约在同一时期，Bertrand Meyer 的[契约式设计](https://en.wikipedia.org/wiki/Design_by_contract)为实践者提供了 Eiffel 中被重新定义的方法所应遵循的相应规则。Martin 在 1996 年的一篇 *C++ Report* 文章以及 *Agile Software Development*（2002 年）中，把这条原则带进了日常的面向对象设计，在那里，矩形与正方形的例子成为了标准的示例。这个例子是[圆与椭圆问题](https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem)的一个版本。

## 解释

类型检查器中的[子类型化](https://en.wikipedia.org/wiki/Subtyping)关乎签名：子类型是否拥有正确的方法，以及兼容的参数类型和返回类型？LSP 关乎行为：子类型是否信守了调用者所依赖的承诺？类型检查器可以验证前者，却无法验证后者。

把这些行为规则当作一个方法与其调用者之间的契约，最容易记住：

- **前置条件不能被加强。** 如果超类型接受任何正数金额，子类型就不能要求这个金额必须等于全部余额。调用者并不知道他们必须满足更严格的规则。
- **后置条件不能被削弱。** 如果超类型承诺返回一个退款标识符，子类型就不能返回 `undefined`，或者悄无声息地什么也不做。
- **不变式必须被保持。** 如果超类型保证余额永远不为负，子类型也必须如此。
- **历史约束。** 子类型不得允许超类型所禁止的状态变化。一个不可变的 `Money` 类型不能有一个可变的子类型，因为持有某个值的代码会看到它发生变化。
- **不抛出新的意外异常。** 抛出一个超类型从未提及的错误类型，是一种伪装起来的后置条件削弱。

签名规则也遵循同样的思想：参数类型可以被放宽（逆变），返回类型可以被收窄（协变）。参见[协变与逆变](https://en.wikipedia.org/wiki/Covariance_and_contravariance_(computer_science))。TypeScript 在这方面比较宽松：即使在 `strictFunctionTypes` 之下，用方法语法声明的方法也是双变地进行检查的，所以编译器会接受一些不健全的子类型。这让行为上的纪律变得更加重要，而不是更不重要。

为什么这一点的重要性不止于整洁？因为[开闭原则](../开闭原则/)依赖于它。只有当每一个新的实现都按预期行事时，一个客户端才能保持对修改封闭。一旦有一个子类型行为失常，客户端就会长出一个 `instanceof` 检查，而每一个未来的子类型可能都需要一个。

## 示例

一个支付模块为顾客支付订单的各种方式建模。基础契约说，一笔已扣款的付款可以部分或全部退款。

```typescript
interface RefundReceipt {
  refundId: string;
  amountCents: number;
}

/**
 * Contract:
 * - pre: 0 < amountCents <= capturedCents - refundedCents
 * - post: returns a receipt for exactly amountCents; refundedCents increases by amountCents
 */
abstract class CapturedPayment {
  protected refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number) {}

  get refundedCents(): number { return this.refunded; }

  async refund(amountCents: number): Promise<RefundReceipt> {
    if (amountCents <= 0 || amountCents > this.capturedCents - this.refunded) {
      throw new RangeError(`Invalid refund amount ${amountCents}`);
    }
    const refundId = await this.issueRefund(amountCents);
    this.refunded += amountCents;
    return { refundId, amountCents };
  }

  protected abstract issueRefund(amountCents: number): Promise<string>;
}

interface CardProcessor { refund(orderId: string, amountCents: number): Promise<string> }
interface StoreCreditLedger { reverseFull(orderId: string): Promise<string> }

class CardPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly processor: CardProcessor) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number) { return this.processor.refund(this.orderId, amountCents); }
}

// Violates LSP: strengthens the precondition to "full amount only".
class StoreCreditPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly ledger: StoreCreditLedger) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number): Promise<string> {
    if (amountCents !== this.capturedCents) {
      throw new Error("Store credit can only be reversed in full");
    }
    return this.ledger.reverseFull(this.orderId);
  }
}
```

退货服务是针对 `CapturedPayment` 编写和测试的。一位顾客退回了三件商品中的一件，于是服务退还这件商品的价款：

```typescript
async function refundReturnedItem(payment: CapturedPayment, itemPriceCents: number) {
  const receipt = await payment.refund(itemPriceCents);
  return `Refunded ${receipt.amountCents / 100} USD (ref ${receipt.refundId})`;
}
```

它对银行卡有效，对商店储值则失败了，而且是在运行时、在退货柜台前的一位顾客面前失败的。诱人的修复办法是在退货服务中加一个类型检查：

```typescript
// The smell: the client now knows about a concrete subtype.
async function refundReturnedItemPatched(payment: CapturedPayment, itemPriceCents: number) {
  if (payment instanceof StoreCreditPayment) {
    throw new Error("TODO: issue a new store credit instead"); // special case number one of many
  }
  return refundReturnedItem(payment, itemPriceCents);
}
```

这个检查会被复制到取消流程、拒付流程和管理工具中。每一种新的支付类型都必须对照所有这些地方进行审查。层次结构已经不再起作用了。

真正的问题在于，在行为的意义上，商店储值从来就不是一个 `CapturedPayment`。修复的办法是让契约说实话。在这里，“退还一笔付款的一部分”和“补偿顾客”是两种不同的能力，模型应当把这一点说出来。

```typescript
type Compensation =
  | { kind: "refunded"; refundId: string; amountCents: number }
  | { kind: "credited"; creditId: string; amountCents: number };

// The contract every payment method can actually keep.
interface PaymentMethod {
  readonly orderId: string;
  readonly capturedCents: number;
  /** pre: 0 < amountCents <= remaining. post: customer is compensated for exactly amountCents. */
  compensate(amountCents: number): Promise<Compensation>;
}

class CardPaymentMethod implements PaymentMethod {
  private refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly processor: CardProcessor) {}

  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.refunded);
    const refundId = await this.processor.refund(this.orderId, amountCents);
    this.refunded += amountCents;
    return { kind: "refunded", refundId, amountCents };
  }
}

interface StoreCreditIssuer { issueCredit(orderId: string, amountCents: number): Promise<string> }

class StoreCreditMethod implements PaymentMethod {
  private compensated = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly credits: StoreCreditIssuer) {}

  // Same precondition, same postcondition: partial amounts are honored by issuing new credit.
  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.compensated);
    const creditId = await this.credits.issueCredit(this.orderId, amountCents);
    this.compensated += amountCents;
    return { kind: "credited", creditId, amountCents };
  }
}

function assertRefundable(amountCents: number, remainingCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remainingCents) {
    throw new RangeError(`Invalid amount ${amountCents}; ${remainingCents} remaining`);
  }
}

// The client is substitutable again: no type checks.
async function compensateReturnedItem(payment: PaymentMethod, itemPriceCents: number): Promise<string> {
  const result = await payment.compensate(itemPriceCents);
  return result.kind === "refunded"
    ? `Refunded ${result.amountCents / 100} USD (ref ${result.refundId})`
    : `Issued ${result.amountCents / 100} USD store credit (ref ${result.creditId})`;
}
```

现在的后置条件是“顾客恰好得到了这笔金额的补偿”，两个实现都能信守它。它们之间的差异在结果类型中是可见的，客户端可以在那里显式地处理它，而不是把它藏在一个异常之中。

一个契约测试能让可替换性得到强制执行。每一个实现都运行同一套测试：

```typescript
type Factory = (capturedCents: number) => PaymentMethod;

export async function paymentMethodContract(make: Factory, assert: (ok: boolean, msg: string) => void) {
  const p = make(10_000);
  const first = await p.compensate(2_500);
  assert(first.amountCents === 2_500, "partial compensation returns the exact amount");
  await p.compensate(7_500);
  let rejected = false;
  try { await p.compensate(1); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, "over-compensation is rejected with RangeError");
}
```

## 何时使用

- 你在设计一个类层次结构，或者一个将由好几个实现共享的接口。
- 客户端代码中包含针对某个多态类型的 `instanceof` 检查、类型码 switch，或者“如果这是那个特殊的”分支。
- 一个子类覆写一个方法，让它抛出“不支持”、什么也不做，或者返回一个占位值。
- 你维护着一个由第三方实现的插件或扩展契约。
- 你在评审一个子类，它收紧了校验、增加了必需的设置步骤，或者改变了它的状态可以被修改的时机。

## 何时不使用

- 你在复用代码，并没有替换的意图，例如一个私有的辅助类。使用组合，LSP 根本不会出现。
- 一个封闭的变体集合，更适合建模为一个由客户端穷尽处理的[可辨识联合](https://en.wikipedia.org/wiki/Tagged_union)，而没有需要信守的共享行为契约。
- 为了模拟失败而故意破坏契约的测试替身。它们是测试的工具，而不是生产环境中的子类型。
- 一次性的原型，还没有任何客户端依赖于这个抽象。

## 应用该原则

1. **把契约写下来。** 对于每一个方法，记下它的前置条件、后置条件、不变式，以及它可能抛出的错误。注释、类型和[契约式设计](../契约式设计/)断言都有帮助。
2. **对照契约而不是签名来评审子类型。** 问一问：它是否接受基类型所接受的一切？它承诺的东西至少和基类型一样多吗？它的状态能否以基类型所禁止的方式变化？
3. **针对每一个实现运行一套共享的契约测试**，就像示例中那样。
4. **当一个子类型无法信守契约时，修改模型。** 拆分接口（[接口隔离原则](../接口隔离原则/)），放宽结果类型使变化变得显式，或者用委托取代继承，使用[以委托取代子类](../以委托取代子类/)或[以委托取代超类](../以委托取代超类/)。
5. **优先使用接口，而不是实现继承。** 继承代码会把子类与一些它可能无法信守的细节绑在一起。参见[组合优于继承](../组合优于继承/)。
6. **只有当“什么也不做”是对契约的合法履行时，才使用[空对象模式](../空对象模式/)**，而不是把它当作逃避契约的手段。

## 误用与局限

- **把现实世界中的“是一个”当作证明。** 在几何学中，正方形是一种矩形，然而一个可变的 `Square` 并不是一个可以替换的可变 `Rectangle`，因为独立地设置宽度是矩形契约的一部分。子类型化关乎代码中的承诺，而不是名词的分类学。
- **要求完全相同的行为。** 子类型本来就应当有所不同。银行卡退款和商店储值做的是不同的事情。LSP 只要求它们信守客户端所依赖的承诺。
- **过于模糊的契约。** 如果基类型什么也不承诺，每一个子类型都会轻而易举地符合，而客户端仍然会出错。规约不足的契约是一个设计问题，而不是通过了 LSP 的检验。
- **过于严格的契约。** 一个承诺特定执行时间或特定内部副作用的基类型，没有给合理的变化留下任何空间。
- **过度依赖编译器。** TypeScript 的结构化类型和方法双变性，能够捕获一些签名问题，却完全漏掉了行为问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 客户端可以使用任何一个实现，而无需特殊情况 | 需要显式的、经过深思熟虑的契约 |
| 让开闭原则成为可能 | 可能会迫使你重新设计一个直观却错误的层次结构 |
| 契约测试能及早捕获有问题的实现 | 现实世界中的某些变化很难在一个契约中表达 |
| 消除了散落在代码各处的 `instanceof` 检查 | 为暴露变化而放宽结果类型，会增加客户端中的处理代码 |
| 插件和第三方实现变得可以安全地接受 | 行为规则无法被类型系统完全检查 |

核心矛盾在于复用与诚实之间。继承诱使你为了借用代码或适应一个层次结构而说“这是那个的一种”，而代价会在后来出现在无法信任这个抽象的客户端中。LSP 要求你接受一个更小的、真实的契约，或者一个完全不同的模型，而不是一个方便却被某些实现悄悄破坏的契约。

## 相关模式

- [契约式设计](../契约式设计/)：提供了表述 LSP 所用的前置条件、后置条件和不变式。
- [被拒绝的遗赠](../被拒绝的遗赠/)：一个子类不想要它所继承的东西的代码坏味道，这是常见的 LSP 警告信号。
- [组合优于继承](../组合优于继承/)：通过在不声称可替换性的情况下复用代码，避免意外的子类型化。
- [开闭原则](../开闭原则/)：依赖于 LSP 来让客户端保持封闭。
- [接口隔离原则](../接口隔离原则/)：拆分一个宽接口，常常能去掉那些子类型无法信守的方法。
- [以委托取代子类](../以委托取代子类/)和[以委托取代超类](../以委托取代超类/)：撤销一个违反 LSP 的层次结构的重构手法。
- [空对象模式](../空对象模式/)：只有当什么也不做就满足了契约时，才是一个合法的替代品。

## 参考文献与延伸阅读

- Barbara Liskov，“Data Abstraction and Hierarchy”，OOPSLA '87 主题演讲，发表于 *ACM SIGPLAN Notices* 23(5)，1988 年。<https://doi.org/10.1145/62139.62141>
- Barbara H. Liskov 和 Jeannette M. Wing，“A Behavioral Notion of Subtyping”，*ACM Transactions on Programming Languages and Systems* 16(6)，1994 年。<https://doi.org/10.1145/197320.197383>
- Bertrand Meyer，*Object-Oriented Software Construction*，第 2 版，Prentice Hall，1997 年。讲解了契约式设计以及重新定义的规则。
- Robert C. Martin，“The Liskov Substitution Principle”，*C++ Report*，1996 年。
- Robert C. Martin，*Agile Software Development: Principles, Patterns, and Practices*，Prentice Hall，2002 年。<https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin，*Clean Architecture: A Craftsman's Guide to Software Structure and Design*，Prentice Hall，2017 年，第 9 章“LSP: The Liskov Substitution Principle”。<https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。讲解了被拒绝的遗赠以及与委托相关的重构手法。<https://martinfowler.com/books/refactoring.html>
- Wikipedia，“Liskov substitution principle”。<https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia，“Circle-ellipse problem”。<https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem>
