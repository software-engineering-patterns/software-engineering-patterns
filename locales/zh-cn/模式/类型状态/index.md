---
title: 类型状态
slug: 类型状态
category: functional
kind: pattern
summary: 在一个对象的静态类型中跟踪它的协议状态，使在错误的状态中调用一个操作成为一个编译错误，而不是一次运行时失败。
aliases:
  - 类型状态模式
  - 面向类型状态的编程
  - Typestate Pattern
  - Typestate-Oriented Programming
tags:
  - type-driven-design
  - protocols
  - state-machines
  - correctness
related:
  - 让非法状态无法表示
  - 状态模式
  - 有限状态机
  - 生成器模式
  - 解析-而非验证
  - 资源获取即初始化
  - 品牌类型
---
# 类型状态

## 概要

许多对象遵循一个协议：一个文件必须在被读取之前打开，并且在关闭之后不能再被读取；一笔支付必须在被扣款之前获得授权。类型状态让当前的协议状态成为对象的类型的一部分，并给每一个操作一个只接受正确的状态、并返回下一个状态的签名。然后，在一笔从未获得授权的支付上调用 `capture()` 会无法通过编译，而不是在生产环境中抛出异常。

## 别名

类型状态模式（typestate pattern）、面向类型状态的编程（typestate-oriented programming，Aldrich 及其同事的语言设计方法，其中状态是一等公民）。其底层的分析被称为[类型状态分析](https://en.wikipedia.org/wiki/Typestate_analysis)。

## 意图

在类型系统中编码一个由允许的操作组成的[有限状态机](../有限状态机/)，使由编译器而不是运行时检查来拒绝违反协议的操作序列。

## 问题

一个结账服务与一个卡处理商集成，其协议有四个步骤：创建一笔支付，授权它（在卡上预留资金），然后要么扣款（拿走钱），要么作废（释放冻结）。已扣款的支付可以被退款；已作废的则不能。第一个实现是一个单一的类：

- `capture()`、`void()` 和 `refund()` 都以 `if (this.status !== "authorized") throw ...` 开头。
- 订单取消流程中的一次深夜修复，在一笔只是被授权的支付上调用了 `refund()`。检查抛出了异常，取消作业崩溃了，而冻结在客户的卡上停留了七天。
- 代码审查很难发现这个缺陷，因为在调用点，`payment.refund()` 看起来与 `payment.void()` 一样有效。只有读者所不知道的运行时状态才能决定哪一个是合法的。

协议是已知的、有限的、很小的。然而代码的类型中没有任何东西反映它，所以编译器帮不上忙。

## 背景与制约因素

- **协议无处不在。** 连接、文件、事务、构建器、支付和硬件外设都有合法操作的顺序。
- **运行时检查发现错误的时间太晚。** 生产环境中一个被抛出的“无效状态”错误，常常是一个排序缺陷的第一个迹象。
- **编译器能看到调用点。** 如果状态是类型，每一次误用在构建期间都是可见的。
- **别名会破坏静态状态。** 如果两个引用指向同一个对象，而其中一个推进了它的状态，另一个引用的静态类型现在就是一个谎言。带有所有权（Rust）或线性类型的语言可以处理这一点；TypeScript 不能。
- **状态常常依赖于运行时数据。** 授权是否成功只有在一次网络调用之后才知道，所以代码必须进行分支，而静态状态必须跟随这个分支。
- **人体工程学。** 在类型中编码状态会增加泛型参数以及更多需要理解的类型。

## 解决方案

把每一个协议状态表示为一个不同的类型，要么是各自独立的类，要么是一个带有一个状态类型参数的单一泛型类。然后：

1. 给每一个操作一个只存在于（或只接受）它在其中合法的那些状态的签名。
2. 让改变状态的操作*返回一个以下一个状态为类型的新值*，而不是修改接收者。
3. 当下一个状态依赖于一个运行时结果时，返回一个由可能的下一个状态组成的联合，并让调用方对它进行收窄。
4. 让构造函数成为私有的，使获得一个处于给定状态的值的唯一方式是通过合法的状态转换。

参与者有：

- **状态标记**：命名状态的类型（`"created"`、`"authorized"`、`"captured"`、`"voided"`）。
- **有状态的句柄**：由它的状态参数化的对象，例如 `Payment<S>`。
- **状态转换**：类型为 `Payment<A> -> Payment<B>` 的方法或函数。
- **客户端代码**：它只能表达合法的序列。

类型状态与[状态模式](../状态模式/)不同，后者也对协议状态进行建模，但在运行时根据它们进行分派：对象在内部改变行为，而非法的调用由状态对象处理（通常是抛出异常）。类型状态把这些知识转移到了类型检查器之中。它也与[让非法状态无法表示](../让非法状态无法表示/)不同，后者约束的是哪些*数据*可以存在；类型状态约束的是哪些*操作*可以以什么顺序被调用。

## 结构

```mermaid
stateDiagram-v2
    [*] --> Created: Payment.create()
    Created --> Authorized: authorize() succeeds
    Created --> Declined: authorize() declined
    Authorized --> Captured: capture()
    Authorized --> Voided: void()
    Captured --> Refunded: refund()
    Declined --> [*]
    Voided --> [*]
    Refunded --> [*]
```

每一个方框都是一个类型。每一个箭头都是一个只存在于源类型上、并返回目标类型的方法。`authorize()` 有两个可能的目标，所以它返回一个联合，而调用方必须在调用任何其他东西之前检查它得到的是哪一个。没有从 `Authorized` 到 `Refunded` 的箭头，所以在一笔已授权的支付上没有 `refund()`，而问题陈述中的那个深夜缺陷就无法被写出来。

## 示例

这个 TypeScript 版本使用一个单一的泛型类，它带有一个类似幻影类型的状态参数，这个参数也被存储在一个字段中，使各个状态在结构上是不同的。方法声明一个 `this` 参数来限制哪些状态可以调用它们。

```typescript
type PaymentState = "created" | "authorized" | "declined" | "captured" | "voided" | "refunded";

interface CardProcessor {
  authorize(paymentId: string, amountCents: number, cardToken: string): Promise<{ approved: boolean; authCode?: string; reason?: string }>;
  capture(paymentId: string, authCode: string, amountCents: number): Promise<void>;
  release(paymentId: string, authCode: string): Promise<void>;
  refund(paymentId: string, amountCents: number): Promise<void>;
}

interface PaymentData {
  readonly id: string;
  readonly orderId: string;
  readonly amountCents: number;
  readonly authCode?: string;
  readonly declineReason?: string;
}

export class Payment<S extends PaymentState> {
  private constructor(
    readonly state: S,
    readonly data: PaymentData,
    private readonly processor: CardProcessor,
  ) {}

  static create(processor: CardProcessor, orderId: string, amountCents: number): Payment<"created"> {
    return new Payment("created", { id: crypto.randomUUID(), orderId, amountCents }, processor);
  }

  async authorize(
    this: Payment<"created">,
    cardToken: string,
  ): Promise<Payment<"authorized"> | Payment<"declined">> {
    const result = await this.processor.authorize(this.data.id, this.data.amountCents, cardToken);
    return result.approved && result.authCode
      ? new Payment("authorized", { ...this.data, authCode: result.authCode }, this.processor)
      : new Payment("declined", { ...this.data, declineReason: result.reason ?? "unknown" }, this.processor);
  }

  async capture(this: Payment<"authorized">): Promise<Payment<"captured">> {
    await this.processor.capture(this.data.id, this.authCode(), this.data.amountCents);
    return new Payment("captured", this.data, this.processor);
  }

  async void(this: Payment<"authorized">): Promise<Payment<"voided">> {
    await this.processor.release(this.data.id, this.authCode());
    return new Payment("voided", this.data, this.processor);
  }

  async refund(this: Payment<"captured">): Promise<Payment<"refunded">> {
    await this.processor.refund(this.data.id, this.data.amountCents);
    return new Payment("refunded", this.data, this.processor);
  }

  isAuthorized(): this is Payment<"authorized"> {
    return this.state === "authorized";
  }

  private authCode(): string {
    if (!this.data.authCode) throw new Error(`payment ${this.data.id} has no auth code`);
    return this.data.authCode;
  }
}
```

客户端代码读起来就像协议图一样，而编译器会拒绝图中不存在的每一个箭头。

```typescript
declare const processor: CardProcessor;
declare function shipOrder(orderId: string): Promise<boolean>;

async function checkout(orderId: string, amountCents: number, cardToken: string): Promise<string> {
  const created = Payment.create(processor, orderId, amountCents);
  const authorized = await created.authorize(cardToken);

  if (!authorized.isAuthorized()) {
    return `declined: ${authorized.data.declineReason}`;
  }

  // authorized is now Payment<"authorized">
  const shipped = await shipOrder(orderId);
  if (!shipped) {
    await authorized.void();
    return "voided: could not ship";
  }

  const captured = await authorized.capture();
  return `captured ${captured.data.id}`;
}

async function cancelAfterAuthorization(payment: Payment<"authorized">): Promise<void> {
  // await payment.refund();
  //   Error: The 'this' context of type 'Payment<"authorized">' is not assignable
  //   to method's 'this' of type 'Payment<"captured">'.
  await payment.void(); // the only legal way to release an authorized payment
}
```

被注释掉的那一行就是问题陈述中的那个缺陷。它不再能通过编译，而错误消息恰好指向被打破的那一条协议规则。

还有一个缺口，值得坦诚地说明：TypeScript 不会阻止你保留旧的 `authorized` 引用，并在它上面调用两次 `capture()`。Rust 会阻止这一点，因为 `capture(self)` 会消耗这个值。在 TypeScript 中，在重要的地方为重复使用添加一个运行时守卫（一个“已消耗”标志，或者在处理商那里使用一个幂等键）。

## 何时使用

- 一个 API 有着一个清晰而小巧的协议，而误用的代价很高：支付、数据库事务、网络连接、文件句柄、硬件驱动程序、加密上下文。
- 你发布了一个库，并希望用户通过自动补全和编译错误、而不是通过文档来发现合法的序列。
- 带有必需步骤的构建器：一个在设置 URL 和方法之前不允许你调用 `send()` 的请求构建器（一个带类型的[生成器模式](../生成器模式/)）。
- 你的语言强制执行唯一所有权或线性使用（Rust，或者带有[子结构类型系统](https://en.wikipedia.org/wiki/Substructural_type_system)的语言），所以静态状态无法通过别名被绕过。
- 每一个步骤都会产生下一个步骤所需要的新数据的工作流，所以返回一个新的带类型的值无论如何都是自然的。

## 何时不使用

- 状态会被存储和重新加载，例如一个数据库中的订单记录，它的状态会在几天之内变化。类型在存储边界处会丢失；在加载它时，使用一个可辨识联合和[解析-而非验证](../解析-而非验证/)。
- 对象是共享的，并且从许多地方被修改，例如一个连接池条目。每个引用的静态状态与一个共享的动态状态并不匹配；使用[状态模式](../状态模式/)或者一个运行时的[有限状态机](../有限状态机/)。
- 协议很大或者经常变化。作为类型的几十个状态和状态转换会变得难以维护。
- 大多数状态转换依赖于运行时结果，所以几乎每一次调用都返回一个必须被收窄的联合。静态的保证缩小了，而繁文缛节增加了。
- 你的团队或语言让这种编码变得晦涩难懂。一个经过充分测试的运行时检查，可能比没有人能读懂的类型更有用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 非法的操作序列是编译错误 | 要阅读和维护更多的类型和泛型参数 |
| 自动补全只显示当前状态下合法的操作 | 没有所有权或线性类型时，旧的引用仍然可能被误用 |
| 每一个方法中都没有防御性的“无效状态”检查 | 当值被序列化或存储时，状态会丢失 |
| 协议记录在签名之中 | 运行时的分支会产生必须在每一个步骤中被收窄的联合 |
| 重构协议会暴露出每一个受影响的调用点 | 修改式的 API 必须被重新设计为返回新的值 |

核心矛盾在于静态的确定性与动态的现实之间。当对象的整个生命周期都存在于一个函数或一个请求之内、使编译器能看到每一个步骤时，类型状态是最强大的。当状态跨越一个类型检查器无法跟随的边界时，它就会变弱：存储、网络、共享的引用或并发的任务。把它用于短期存在的协议句柄，而对于长期存在或共享的实体，退回到运行时的状态机。

## 实现要点

- **让状态在结构上不同。** TypeScript 以结构化的方式比较类型，所以一个未被使用的类型参数无法区分 `Payment<"created">` 与 `Payment<"captured">`。把状态存储在一个字段中（就像示例所做的那样），或者使用一个[品牌类型](../品牌类型/)标记。
- **使用 `this` 参数或独立的类。** 一个 `this: Payment<"authorized">` 参数会把一个方法限制在一个状态中。每个状态一个独立的类更冗长，但能给出更清晰的错误消息和更好的自动补全。
- **返回，而不是修改。** 在 TypeScript 中，修改接收者并改变它的静态类型是不可能的。把下一个状态作为一个新的值返回。
- **为分支提供类型守卫。** 像 `isAuthorized()` 这样的方法让调用方可以干净地收窄一个由状态组成的联合。
- **与资源管理结合使用。** 对于必须被关闭的句柄，把类型状态与[资源获取即初始化](../资源获取即初始化/)或 `using` 声明配对使用，使即使在出错时也能到达最终状态。
- **在 Rust 中，消耗 `self`。** 在状态转换方法中按值获取 `self` 会让旧的状态变得不可用，这完全关闭了别名缺口。

## 已知应用

- Strom 和 Yemini 最初的类型状态研究在 20 世纪 80 年代于 IBM 研究院为 NIL 语言添加了类型状态检查。
- 用于微控制器的 Rust 硬件抽象层为引脚和外设使用类型状态：一个被配置为输入的引脚不会暴露诸如 `set_high()` 之类的输出方法。Embedded Rust Book 记录了这种技术。
- Rust 书中关于面向对象设计模式的一章展示了一个被编码为不同类型（`DraftPost`、`PendingReviewPost`、`Post`）的博客文章工作流。
- 来自卡内基梅隆大学的 Plaid 语言是围绕着面向类型状态的编程设计的。
- 由 DeLine 和 Fähndrich 主持的 Microsoft 的 Fugue 和 Vault 研究项目，在 C# 和类 C 的代码中检查资源的类型状态协议。

## 相关模式

- [让非法状态无法表示](../让非法状态无法表示/)：约束数据；类型状态约束的是操作及其顺序。
- [状态模式](../状态模式/)：运行时的面向对象版本，其中对象随着它的状态变化而改变它的行为。
- [有限状态机](../有限状态机/)：类型状态在类型中所编码的模型。
- [生成器模式](../生成器模式/)：一个类型状态构建器要求在 `build()` 可用之前完成必需的步骤。
- [解析-而非验证](../解析-而非验证/)：在加载其类型在存储中已经丢失的数据时，恢复一个精确的状态类型。
- [资源获取即初始化](../资源获取即初始化/)：保证一个资源协议的最终状态会被到达。
- [品牌类型](../品牌类型/)：在 TypeScript 中让状态标记在结构上不同的一种方式。

## 参考文献与延伸阅读

- Robert E. Strom 和 Shaula Yemini，“Typestate: A programming language concept for enhancing software reliability”，*IEEE Transactions on Software Engineering* SE-12(1)，1986 年。<https://doi.org/10.1109/TSE.1986.6312929>
- Robert DeLine 和 Manuel Fähndrich，“Typestates for Objects”，*ECOOP 2004*，Lecture Notes in Computer Science 3086，Springer，2004 年。
- Jonathan Aldrich、Joshua Sunshine、Darpan Saini 和 Zachary Sparks，“Typestate-oriented programming”，*OOPSLA Companion (Onward!)*，ACM，2009 年。
- Cliff L. Biffle，“The Typestate Pattern in Rust”，cliffle.com。<https://cliffle.com/blog/rust-typestate/>
- Steve Klabnik 和 Carol Nichols，*The Rust Programming Language*，“Implementing an Object-Oriented Design Pattern”。<https://doc.rust-lang.org/book/ch18-03-oo-design-patterns.html>
- Rust 嵌入式工作组，*The Embedded Rust Book*，“Typestate Programming”。<https://docs.rust-embedded.org/book/static-guarantees/typestate-programming.html>
- Wikipedia，“Typestate analysis”。<https://en.wikipedia.org/wiki/Typestate_analysis>
- Wikipedia，“Session type”。<https://en.wikipedia.org/wiki/Session_type>
- TypeScript 手册，“More on Functions”（在一个函数中声明 `this`）。<https://www.typescriptlang.org/docs/handbook/2/functions.html>
