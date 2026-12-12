---
title: 智能构造器
slug: 智能构造器
category: functional
kind: pattern
summary: 隐藏一个类型的原始构造函数，并暴露一个检查输入、然后返回一个有效值或一个显式失败的函数，使无效的实例永远无法被创建出来。
aliases:
  - 校验式构造函数
  - 受检工厂
  - Validating Constructor
  - Checked Factory
tags:
  - type-safety
  - validation
  - domain-modeling
  - invariants
related:
  - 品牌类型
  - 解析-而非验证
  - 值对象
  - 结果类型
  - 选项类型
  - 让非法状态无法表示
  - 以工厂函数取代构造函数
  - 输入验证
---
# 智能构造器

## 概要

一个智能构造器是创建某个类型的值的唯一公开方式。它根据类型的规则检查输入，并返回一个有效的值或者一个显式的失败，通常是一个[结果类型](../结果类型/)或一个[选项类型](../选项类型/)。因为原始的构造函数被隐藏了，所以你的程序中这个类型的每一个值都已知满足它的规则，而接收这样一个值的代码永远不需要再次检查。

## 别名

校验式构造函数（validating constructor）、受检工厂（checked factory）。在面向对象的代码中，同样的思想表现为一个带有私有构造函数的静态工厂方法。

## 意图

在唯一的创建点强制执行一个类型的[不变量](https://en.wikipedia.org/wiki/Class_invariant)，使一个值的存在就证明了它是有效的，并让失败的可能性在构造器的返回类型中变得可见。

## 问题

一家诊所的预约系统把预约时段表示为普通的对象：

```typescript
interface TimeSlot { start: Date; end: Date }
```

规则很简单：一个时段必须在结束之前开始，开始和结束都在一个 15 分钟的边界上，持续时间不超过四个小时，并且落在营业时间之内。这些规则在预约表单的处理器中被检查。然后添加了移动 API，而有人复制了一半的检查。然后一个批量导入作业根据一个电子表格创建时段，并且什么也不检查。然后改约功能通过给旧的时段加上分钟数来构建新的时段，而没有人重新检查 15 分钟的对齐。

六个月之后，日历渲染器在一个结束早于开始的时段上崩溃了，计费作业对一次 26 小时的预约收了费，而每一个触及 `TimeSlot` 的函数都长出了它自己的防御性的 `if (slot.end <= slot.start)`，因为没有人信任这些数据。检查并没有缺失；它们是分散的、重复的、不一致的。每一条创建时段的新路径，都是一次跳过它们的新机会。

根本原因在于，任何人都可以从任何东西构造出 `TimeSlot`。类型说的是“两个日期”，而领域说的是“一个有效的预约时间窗口”。这两种说法之间的差距，正是缺陷所在的地方。

## 背景与制约因素

- **不变量属于类型，而不是调用方。** 一个有效时段的规则不会因为它来自一个表单、一个 API 还是一次导入而改变。
- **构造发生在许多地方。** 每一个新的入口点都是一次忘记检查的机会。
- **失败是正常的。** 用户输入常常是无效的。为预期之中的情况抛出异常，会让失败对类型系统隐藏起来，并让调用方去猜测。
- **下游的代码想要确定性。** 计费、渲染和通知代码应当可以假定有效性，而不是重新验证它。
- **有些规则需要上下文。** “在营业时间之内”取决于诊所的配置，所以并不是每一个检查都适合放在一个普通的构造函数中。
- **语言的限制。** TypeScript 是结构化的，所以隐藏一个构造函数需要有意的技术：一个带有 `private` 构造函数的类、一个不导出工厂的模块，或者一个[品牌类型](../品牌类型/)。

## 解决方案

让原始的构造函数变得不可访问，并导出一个函数，它接受未经验证的输入，检查每一条规则，并返回一个让失败变得显式的类型。智能构造器是这个类型唯一的一道门。如果一个值存在，它就已经通过了这道门。

参与者有：

- **受保护的类型**：其不变量必须成立的类型，例如 `TimeSlot`。它的原始构造函数是私有的，或者它的类型被打上了品牌，使对象字面量无法满足它。
- **智能构造器**：一个诸如 `TimeSlot.create(start, end)` 之类的函数，它检查规则并返回 `Result<TimeSlot, SlotError>`（或者当原因无关紧要时返回 `TimeSlot | undefined`）。
- **错误类型**：对构造为什么失败的一个描述，理想情况下是一个可辨识联合，使调用方可以对具体的失败做出反应。
- **派生操作**：根据有效的值产生新值的函数（`slot.extendBy(minutes)`）。它们要么在构造上就保持了不变量，要么重新经过智能构造器。

这个思想来自 Haskell 社区，在那里一个模块导出一个类型却不导出它的数据构造器，并导出一个检查函数来代替它。HaskellWiki 的条目恰好描述了这一点：让构造器保持私有，导出一个在运行时强制执行规则的函数。这个模式可以很好地迁移到任何具有某种形式的[封装](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming))的语言中。

## 结构

```mermaid
flowchart LR
    Form[booking form] --> SC["TimeSlot.create(start, end)"]
    Api[mobile API] --> SC
    Import[bulk import] --> SC
    SC -->|ok| Slot[TimeSlot: always valid]
    SC -->|error| Err["SlotError: reversed, misaligned, too long"]
    Slot --> Billing[billing]
    Slot --> Calendar[calendar]
    Slot --> Ext["slot.extendBy(m)"] --> SC
```

每一个入口点都汇入一个函数。成功变成下游使用者无需重新检查就会接受的 `TimeSlot` 值。失败作为数据返回，所以每一个入口点自己决定如何报告它们：一个表单显示一条字段消息，API 返回一个 422，导入作业向一份错误报告中写入一行。派生新时段的操作会回到同一道门。

## 示例

一个小的 `Result` 类型让失败保持显式：

```typescript
type Result<T, E> = { ok: true; value: T } | { ok: false; error: E };
const ok = <T>(value: T): Result<T, never> => ({ ok: true, value });
const err = <E>(error: E): Result<never, E> => ({ ok: false, error });
```

受保护的类型有一个私有的构造函数，所以 `new TimeSlot(...)` 在类之外无法通过编译，而它的字段是只读的：

```typescript
type SlotError =
  | { kind: "invalid-date"; field: "start" | "end" }
  | { kind: "reversed" }
  | { kind: "misaligned"; minutes: number }
  | { kind: "too-long"; maxMinutes: number };

const SLOT_GRANULARITY_MIN = 15;
const MAX_SLOT_MIN = 240;
const MINUTE_MS = 60_000;

export class TimeSlot {
  private constructor(readonly start: Date, readonly end: Date) {}

  static create(start: Date, end: Date): Result<TimeSlot, SlotError> {
    if (Number.isNaN(start.getTime())) return err({ kind: "invalid-date", field: "start" });
    if (Number.isNaN(end.getTime())) return err({ kind: "invalid-date", field: "end" });
    if (end <= start) return err({ kind: "reversed" });

    for (const d of [start, end]) {
      const minutes = d.getUTCMinutes();
      if (minutes % SLOT_GRANULARITY_MIN !== 0 || d.getUTCSeconds() !== 0 || d.getUTCMilliseconds() !== 0) {
        return err({ kind: "misaligned", minutes });
      }
    }
    if (end.getTime() - start.getTime() > MAX_SLOT_MIN * MINUTE_MS) {
      return err({ kind: "too-long", maxMinutes: MAX_SLOT_MIN });
    }
    // Defensive copies: callers cannot mutate our dates later.
    return ok(new TimeSlot(new Date(start), new Date(end)));
  }

  get durationMinutes(): number {
    return (this.end.getTime() - this.start.getTime()) / MINUTE_MS;
  }

  // Derived values go back through the gate.
  extendBy(minutes: number): Result<TimeSlot, SlotError> {
    return TimeSlot.create(this.start, new Date(this.end.getTime() + minutes * MINUTE_MS));
  }

  overlaps(other: TimeSlot): boolean {
    return this.start < other.end && other.start < this.end;
  }
}
```

需要外部上下文的规则会得到它们自己的、叠加在上面的智能构造器。营业时间因诊所而异，所以第二个函数接受配置，并返回一个更窄的类型：

```typescript
interface OpeningHours { opensAtHourUtc: number; closesAtHourUtc: number }

declare const bookable: unique symbol;
export type BookableSlot = TimeSlot & { readonly [bookable]: true };

type BookingError = SlotError | { kind: "outside-hours" };

export function toBookableSlot(slot: TimeSlot, hours: OpeningHours): Result<BookableSlot, BookingError> {
  const startHour = slot.start.getUTCHours();
  const endHour = slot.end.getUTCHours() + slot.end.getUTCMinutes() / 60;
  const sameDay = slot.start.toISOString().slice(0, 10) === slot.end.toISOString().slice(0, 10);
  if (!sameDay || startHour < hours.opensAtHourUtc || endHour > hours.closesAtHourUtc) {
    return err({ kind: "outside-hours" });
  }
  return ok(slot as BookableSlot);
}
```

现在入口点只解析一次，而核心逻辑信任它的输入。注意 `bookAppointment` 中根本没有任何检查：

```typescript
declare function saveAppointment(patientId: string, slot: BookableSlot): Promise<string>;

async function bookAppointment(patientId: string, slot: BookableSlot): Promise<string> {
  // No validation here: the type guarantees it already happened.
  return saveAppointment(patientId, slot);
}

const messages: Record<BookingError["kind"], string> = {
  "invalid-date": "Please enter a valid date and time.",
  reversed: "The appointment must end after it starts.",
  misaligned: "Appointments start and end on the quarter hour.",
  "too-long": "Appointments can be at most four hours.",
  "outside-hours": "That time is outside opening hours.",
};

export async function handleBookingForm(form: { patientId: string; start: string; end: string }) {
  const hours: OpeningHours = { opensAtHourUtc: 8, closesAtHourUtc: 18 };
  const slot = TimeSlot.create(new Date(form.start), new Date(form.end));
  if (!slot.ok) return { status: 422, message: messages[slot.error.kind] };

  const bookableSlot = toBookableSlot(slot.value, hours);
  if (!bookableSlot.ok) return { status: 422, message: messages[bookableSlot.error.kind] };

  const id = await bookAppointment(form.patientId, bookableSlot.value);
  return { status: 201, message: `Booked ${id}` };
}

// @ts-expect-error: the constructor is private
const forged = new TimeSlot(new Date(), new Date(0));
```

`Record<BookingError["kind"], string>` 表是把错误建模为一个联合的一个小小的额外好处：添加一种新的失败，编译器就会指出每一个必须描述它的地方。

## 何时使用

- 一个类型有着超出它的形态的规则：范围、格式、字段之间的顺序、非空性或者各部分之间的一致性。
- 这个类型的值在不止一个地方根据不受信任的输入被创建。
- 你发现同样的验证在好几个函数中重复出现，或者在业务逻辑的深处有防御性的检查。
- 构造失败是一个预期之中的结果（用户输入、导入），而调用方必须有意地处理它。
- 你想要一个其有效性是有保证的、而不是寄希望于此的[值对象](../值对象/)。

## 何时不使用

- 这个类型除了类型系统已经说明的东西之外没有任何不变量。一个接受任何值的 `{ name: string; quantity: number }` 不需要一道门。
- 无效的输入是一个编程错误，而不是一个用户错误，并且应当响亮地崩溃。一个会抛出异常的普通构造函数（或者一个断言）更简单。
- 语言可以直接在类型中陈述规则。当类型系统可以表达它时，优先使用一个由字面量组成的联合或者一个非空元组类型，而不是一次运行时检查；参见[让非法状态无法表示](../让非法状态无法表示/)。
- 规则依赖于在构造之后可能发生变化的可变外部状态（库存水平、账户余额）。一个被构造出来的值无法针对不断变化的数据保持有效；在使用的那一刻检查这些规则。
- 这个类型是位于一个系统边界处的一个普通的数据传输对象，它唯一的工作就是把原始输入携带到一个解析器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 不变量在一个地方被强制执行，针对每一条创建路径 | 每一个创建点都必须处理一个失败的结果 |
| 下游的代码可以信任它的输入，并去掉防御性的检查 | 私有构造函数会让反序列化、ORM 和测试夹具变得复杂 |
| 失败在返回类型中是显式的，而不是一个意外的异常 | 组合式的验证（收集所有的错误）需要额外的机制 |
| 错误类型记录了规则，并驱动面向用户的消息 | 需要外部上下文的规则无法放进一个与上下文无关的构造器之中 |
| 当操作经过这道门时，派生出来的值保持有效 | 如果团队不够小心，很容易用一次类型转换或反射绕过它 |

核心矛盾在于边缘处的严格与其他所有地方的便利之间。一个智能构造器把验证的代价转移到了创建的那一刻，在那里它只被支付一次，并且由所有人支付。作为回报，其余的代码变得更简单、更值得信任。代价会出现在批量地或者从受信任的来源（数据库行、测试数据）创建值的地方，而通常的答案是无论如何都让那些路径也经过同一道门，使这个保证没有例外。

## 实现要点

- **对于预期之中的失败，返回一个结果，而不是抛出异常。** 把异常保留给真正的缺陷。一个带有一个可辨识错误联合的 `Result` 让调用方可以在没有 `try`/`catch` 的情况下处理每一种失败。
- **当用户需要所有错误时就累积它们。** 一个有五个无效字段的表单应当显示五条消息。独立地验证各个字段并合并结果，这是一项适合[应用函子](../应用函子/)风格组合的工作。
- **复制可变的输入。** 示例复制了 `Date` 对象；否则一个调用方可以在检查之后修改它们，从而打破不变量。
- **在检查的同时进行规范化。** 修剪字符串、把电子邮件转为小写、舍入到正确的精度。被构造出来的值应当是规范的，使相等性比较可以正常工作。
- **从存储中恢复。** 从你自己的数据库中加载的行在写入时是有效的，但规则会变化。要么让它们经过智能构造器并处理失败（通常是记录日志并隔离），要么提供一个命名清晰的、只被仓储使用的 `unsafeFromTrusted`。
- **穷尽地测试构造器。** 它是规则存在的唯一地方，所以基于属性的测试和边界情况在这里比在任何其他地方都更有回报。
- **为你的语言选择隐藏技术。** 在 TypeScript 中：一个带有 `private constructor` 的类、一个唯一的类型转换位于构造器模块之中的品牌类型，或者一个导出类型但不导出对象字面量形态的模块。在 Haskell 中：导出类型而不导出它的数据构造器。

## 已知应用

- Haskell 的 `Data.List.NonEmpty.nonEmpty` 接受一个普通的列表并返回 `Maybe (NonEmpty a)`，这是教科书式的智能构造器。
- Rust 的 `NonZero::new`（例如 `NonZeroU32::new`）返回 `Option`，对于零则返回 `None`。
- Web 平台的 `URL.parse()` 对格式错误的输入返回 `null`，而 `new URL()` 会抛出异常；两者都拒绝创建一个无效的 URL 对象。
- Java 的 `java.time.LocalDate.of(year, month, day)` 用一个 `DateTimeException` 拒绝诸如 2 月 30 日之类不可能的日期。
- 诸如 Zod（`safeParse`）和 Effect Schema 之类的模式库根据未知的输入产生经过验证的、常常带有品牌的值，充当了根据一个模式生成的智能构造器。

## 相关模式

- [品牌类型](../品牌类型/)：在结构化类型的语言中给经过验证的值一个不同的类型；品牌造就了类型，智能构造器守护着它。
- [解析-而非验证](../解析-而非验证/)：一次检查应当产生一个更精确的类型这一原则；智能构造器是它的主要工具。
- [值对象](../值对象/)：智能构造器是创建一个总是有效的值对象的自然方式。
- [结果类型](../结果类型/)和[选项类型](../选项类型/)：让失败变得显式的返回类型。
- [让非法状态无法表示](../让非法状态无法表示/)：优先在类型本身中编码一条规则；对类型系统无法表达的规则使用一个智能构造器。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：创建一个智能构造器所需要的函数的那个重构。
- [输入验证](../输入验证/)：系统边界处的安全实践；一个智能构造器把它的结果以一个类型的形式带入领域。

## 参考文献与延伸阅读

- HaskellWiki，“Smart constructors”。<https://wiki.haskell.org/Smart_constructors>
- Alexis King，“Parse, don't validate”，2019 年。<https://lexi-lambda.github.io/blog/2019/11/05/parse-don-t-validate/>
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。介绍了 F# 中受约束的类型及其构造器。<https://pragprog.com/titles/swdddf/domain-modeling-made-functional/>
- Yaron Minsky，“Effective ML Revisited”，Jane Street 技术博客，2011 年。“让非法状态无法表示”这个说法的来源。<https://blog.janestreet.com/effective-ml-revisited/>
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年，第 1 条“Consider static factory methods instead of constructors”。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。参见关于工厂和不变量的一章。<https://www.domainlanguage.com/ddd/>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。参见“Replace Constructor with Factory Function”。<https://martinfowler.com/books/refactoring.html>
- Haskell `base` 文档，“Data.List.NonEmpty”。<https://hackage.haskell.org/package/base/docs/Data-List-NonEmpty.html>
- Rust 标准库文档，“NonZero”。<https://doc.rust-lang.org/std/num/struct.NonZero.html>
