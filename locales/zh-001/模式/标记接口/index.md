---
title: 标记接口
slug: 标记接口
category: object-oriented-design
kind: pattern
summary: 用一个不增加任何方法的接口给类型打上标记，使代码能在编译时或运行时检查某个值具有一项类型系统原本无法表达的性质。
aliases:
  - 标签接口
  - Tagging Interface
  - Tag Interface
tags:
  - interfaces
  - type-system
  - metadata
  - java
related:
  - 品牌类型
  - 接口隔离原则
  - 里氏替换原则
  - 扩展对象模式
  - 意图揭示接口
  - 字符串类型化
---
# 标记接口

## 概要

标记接口本身不声明任何行为。一个类实现它，只是为了说明“我具有这项性质”：我可以安全地序列化、可以安全地记录日志、可以安全地重试。关心这一点的代码会检查这个标记，要么在编译时通过类型系统检查，要么在运行时进行测试。在 TypeScript 中，由于结构类型，一个空接口什么也标记不了，所以标记必须携带一个唯一的 symbol 属性才能发挥作用。

## 别名

标签接口（tagging interface 或 tag interface）。Java 文档本身就把 `java.util.EventListener` 称为“一个标签接口”。[Wikipedia 上的条目](https://en.wikipedia.org/wiki/Marker_interface_pattern)使用的名字是“标记接口模式”。

## 意图

以一种编译器可以检查、代码可以测试的方式，给一个类型附加一项语义性质，而不增加任何方法。Joshua Bloch 在 *Effective Java* 中论证说，这正是标记接口相对于注解的优势：它定义了一个类型，所以错误可以在编译时而不是运行时被捕获。

## 问题

设想一个电商平台的事件管道。每一个领域事件（`OrderPlaced`、`PaymentCaptured`、`CustomerRegistered`、`AddressChanged`）都会被写入应用日志，以便调试。在隐私审查之前，这一切都没有问题：`CustomerRegistered` 包含一个电子邮件地址和出生日期，`AddressChanged` 包含一个街道地址。两者最终都进入了一个几十名工程师都能搜索、并会保留一年的日志索引。

快速的修复方法是在日志记录器中加一份拒绝名单：跳过名称为 `CustomerRegistered` 或 `AddressChanged` 的事件。两个月后，有人新增了 `PhoneNumberVerified`，却忘了这份名单。拒绝名单是失效开放的：除非有人记得把它排除，否则每一个新事件都会被记录下来。对类名进行字符串比较也是[字符串类型化](../字符串类型化/)的，而且在代码压缩之后就会失效。

你想要相反的默认行为。一个事件只有在它的作者明确声明它是安全的之后，才能进入日志，而且编译器应当在代码发布之前就拒绝 `logger.event(customerRegistered)`。“可以安全记录日志”这项性质没有方法：没有什么可以调用的。它是关于数据的一项声明，应当由一个类型来承载。

## 背景与制约因素

- **有些性质没有行为。** 可以安全记录日志、可以安全缓存、幂等、不可变：这些是承诺，而不是操作。
- **失效封闭胜过失效开放。** 对于安全性质，没有标记应当意味着“不允许”，这样新的类型在有人考虑过它们之前都会被排除在外。
- **编译时检查比事故更廉价。** 在编辑器中出现一个类型错误，胜过在生产环境中出现一项隐私问题。
- **有些检查必须在运行时进行。** 通过通用管道（消息总线、插件钩子）到达的值已经丢失了它们的静态类型。
- **结构类型会忽略名称。** 在 TypeScript 中，两个形状相同的类型就是同一个类型，所以标记必须改变形状。
- **标记是会被继承的。** 一个被标记的类的子类也会被标记，无论这一点是否仍然成立。

## 解决方案

定义一个唯一目的就是为这项性质命名的接口。具有这项性质的类型实现它；要求这项性质的代码只接受这个接口，而接收无类型值的代码则对它进行测试。

参与者包括：

- **标记（Marker）**：接口，例如 `SafeToLog`。在名义类型的语言（Java、C#）中，它可以是空的。在 TypeScript 中，它持有一个以[唯一 symbol](https://www.typescriptlang.org/docs/handbook/symbols.html) 为键的属性，这使得它不可能被意外满足。
- **被标记的类型（Marked types）**：实现标记的类或对象类型，它们是明确选择加入的。
- **使用者（Consumer）**：一个参数类型要求带有标记的函数或服务（`event(payload: SafeToLog)`），或者一个在运行时用类型守卫检查标记的函数或服务。

在像 TypeScript 这样的[结构类型系统](https://en.wikipedia.org/wiki/Structural_type_system)中，这个模式与[品牌类型](../品牌类型/)融为一体。区别在于关注点：品牌类型标记的是一个值（通常是一个原始值），使一个 `CustomerId` 字符串无法被传到期望 `OrderId` 的地方。标记接口则为一个类或对象类型标记一项由使用者检查的能力。两者都依赖于一个只有经过深思熟虑的代码才能提供的属性。

## 结构

```mermaid
classDiagram
    class SafeToLog {
        <<interface>>
        +[SafeToLog]: true
    }
    class OrderPlaced {
        +orderId: string
        +totalCents: number
    }
    class PaymentCaptured {
        +paymentId: string
        +amountCents: number
    }
    class CustomerRegistered {
        +customerId: string
        +email: string
    }
    class EventLogger {
        +event(payload: SafeToLog)
        +maybeEvent(payload: unknown)
    }
    SafeToLog <|.. OrderPlaced
    SafeToLog <|.. PaymentCaptured
    EventLogger ..> SafeToLog : accepts only
```

`OrderPlaced` 和 `PaymentCaptured` 实现了标记；`CustomerRegistered` 没有。日志记录器的有类型方法只接受 `SafeToLog`，所以传入一个 `CustomerRegistered` 无法通过编译。它的无类型入口点被通用事件总线所使用，会在运行时检查标记，并且对于未被标记的事件，只记录事件名称和 id。

## 示例

首先是那个陷阱。在 TypeScript 中，一个空接口毫无用处，因为每个对象在结构上都满足它：

```typescript
interface Serializable {} // a Java habit that does not work here

function persist(value: Serializable): void { /* ... */ }
persist({ socket: new WebSocket("wss://example.com") }); // compiles fine
```

一个唯一的 symbol 修复了这个问题。这个 symbol 既是运行时的标签，也是这个类型唯一成员的键，所以标记在两个世界中都存在：

```typescript
export const SafeToLog: unique symbol = Symbol("SafeToLog");
export interface SafeToLog {
  readonly [SafeToLog]: true;
}

export function isSafeToLog(value: unknown): value is SafeToLog {
  return typeof value === "object" && value !== null && (value as Record<PropertyKey, unknown>)[SafeToLog] === true;
}
```

事件明确地选择加入。未被标记的事件默认被排除：

```typescript
interface DomainEvent {
  readonly type: string;
  readonly aggregateId: string;
  readonly occurredAt: Date;
}

class OrderPlaced implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "OrderPlaced";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly totalCents: number, readonly itemCount: number) {}
}

class PaymentCaptured implements DomainEvent, SafeToLog {
  readonly [SafeToLog] = true as const;
  readonly type = "PaymentCaptured";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly amountCents: number, readonly provider: string) {}
}

class CustomerRegistered implements DomainEvent {
  readonly type = "CustomerRegistered";
  readonly occurredAt = new Date();
  constructor(readonly aggregateId: string, readonly email: string, readonly dateOfBirth: string) {}
}
```

日志记录器提供了一条在编译时强制要求标记的有类型路径，以及一条针对已丢失静态类型的值的防御性路径：

```typescript
class EventLogger {
  constructor(private readonly sink: (line: string) => void) {}

  event(payload: DomainEvent & SafeToLog): void {
    this.sink(JSON.stringify({ level: "info", ...payload }));
  }

  maybeEvent(payload: DomainEvent): void {
    if (isSafeToLog(payload)) return this.event(payload);
    // Fail closed: log only metadata for events nobody has reviewed.
    this.sink(JSON.stringify({ level: "info", type: payload.type, aggregateId: payload.aggregateId, redacted: true }));
  }
}

const logger = new EventLogger(console.log);

logger.event(new OrderPlaced("ord-5531", 12_998, 3));
// logger.event(new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"));
//   compile error: property '[SafeToLog]' is missing

const fromBus: DomainEvent[] = [
  new PaymentCaptured("pay-881", 12_998, "card"),
  new CustomerRegistered("cust-77", "ana@example.com", "1990-04-12"),
];
for (const e of fromBus) logger.maybeEvent(e);
// {"level":"info","type":"PaymentCaptured",...,"amountCents":12998,"provider":"card"}
// {"level":"info","type":"CustomerRegistered","aggregateId":"cust-77","redacted":true}
```

`JSON.stringify` 会跳过以 symbol 为键的属性，所以标记不会泄漏到日志行中；而展开一个类实例只会复制它自身的可枚举字段，这对这些扁平的事件对象来说正是你想要的。

## 何时使用

- 一个类型具有一项使用者必须依赖、但不涉及任何行为的性质：可以安全记录日志、可以安全缓存、幂等、不可变、已获准导出。
- 你需要失效封闭的行为，即新的类型在其作者选择加入之前都会被排除。
- 你希望编译器在重要的调用处强制执行这项性质，而不只是进行运行时检查。
- 值流经通用的基础设施（消息总线、中间件、序列化器），而这些基础设施必须在不知道每一个具体类型的情况下做出决定。
- 在 Java 或 C# 中，你需要一个方法可以作为参数接受的类型，而注解或特性无法提供这一点。

## 何时不使用

- 这项性质伴随着行为。如果“可序列化”意味着“具有一个 `toJSON()` 方法”，就把那个方法放到接口上，并去掉标记。
- 你只需要运行时的元数据，例如一个在启动时扫描类的框架。注解、特性或装饰器更合适，Microsoft 的 .NET 设计指南正是出于这个原因推荐使用自定义特性而不是标记接口。
- 这项性质适用于值而不是类型（这个字符串是一个经过校验的电子邮件地址）。使用[品牌类型](../品牌类型/)。
- 子类可能不会保持这项性质。标记是会被继承的，所以一个增加了电子邮件字段的 `SafeToLog` 事件子类仍然是被标记的。如果这种风险很高，就只标记最终类，或者使用一种不会被继承的检查。
- 被标记的类型集合很小、固定且已知。一个恰好由这些类型组成的可辨识联合更清晰，也能被完全检查。
- 你在使用 TypeScript，并且很想写一个空接口。它会接受一切，却什么也保护不了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 这项性质成了一个编译器会在调用处检查的类型 | 对这项性质如何实现只字未提；标记是一个承诺，而不是一个证明 |
| 选择加入式的标记让默认行为成为失效封闭 | 即使性质不再成立，也会被子类继承 |
| 当以 symbol 为支撑时，在运行时和编译时都能工作 | 在结构类型系统中，一个天真的空标记毫无价值 |
| 廉价：无需实现方法，也没有额外的对象 | 可能会繁衍出许多难以审计的小接口 |
| 可搜索：“查找实现”会列出每一个选择加入的类型 | 与注解或特性不同，它无法携带参数 |

核心矛盾在于经过检查的承诺与被信任的承诺之间。编译器可以验证一个类声称自己可以安全记录日志；却无法验证这个类实际上是否如此。标记把这个决定移到了正确的地方（类型的作者，在编写它的那一刻），并让它在代码评审中变得可见，但仍然需要有人谨慎地做出这个决定。在这项性质可以被机械地检查的地方，把标记与测试或 lint 规则搭配使用，例如断言被标记的类型上没有出现名为 `email` 的字段。

## 实现要点

- **在 TypeScript 中使用唯一的 symbol。** 一个以字符串命名的属性，例如 `__safeToLog`，也能工作，但可能发生冲突，也可能被来自无类型数据（比如解析出来的 JSON）的内容意外设置。symbol 不可能出现在 JSON 中。
- **从一个模块中导出 symbol。** 模块的两份副本（例如，同一个包的两个版本）会产生两个不同的 symbol，运行时检查就会失败。如果标记必须跨打包产物工作，就使用 `Symbol.for("acme.SafeToLog")`，代价是一个全局名称。
- **把类型守卫放在标记旁边。** 使用者永远不应直接检查 symbol。
- **对于有类型的使用者，优先使用交叉类型。** `DomainEvent & SafeToLog` 能把使用者的其他要求保留在签名中。
- **注意继承。** 如果子类可能增加敏感数据，就审查基类上的标记，或者通过约定或 lint 规则把类封闭起来。
- **考虑注解这一替代方案。** Bloch 的建议是：如果你想定义一个类型，就使用标记接口；如果你需要标记类以外的元素，或者在一个大量使用注解的框架中工作，就使用注解。TypeScript 装饰器是与注解最接近的东西，但它们只在运行时起作用。
- **测试默认行为。** 一个构造未被标记的事件、并断言它被脱敏的单元测试，可以保护失效封闭这一性质不被将来的重构破坏。

## 已知应用

- Java 的 `java.io.Serializable` 标记那些可以由内置序列化机制写出其实例的类；`ObjectOutputStream` 会拒绝其类没有实现它的对象。
- Java 的 `java.util.RandomAccess` 标记那些具有快速索引访问能力的列表实现，使通用算法可以选择一种更快的策略。
- Java 的 `java.lang.Cloneable` 改变了 `Object.clone()` 的行为；Bloch 把它作为一个反面例子，说明不应如何设计这样的接口，因为这个标记改变的是一个超类方法，而不是定义一个类型。
- Java 的 `java.util.EventListener` 在文档中被称为一个标签接口，所有的事件监听器接口都扩展了它。
- .NET 偏爱 `SerializableAttribute` 之类的特性，它的代码分析规则 CA1040 会警告不要使用空接口，除非这种标记必须在编译时被检查。

## 相关模式

- [品牌类型](../品牌类型/)：把同样的唯一属性技巧应用于值（通常是原始值），以便在结构类型系统中获得名义类型。
- [接口隔离原则](../接口隔离原则/)：标记是狭窄接口的极限情形，它有零个方法。
- [里氏替换原则](../里氏替换原则/)：被标记的类的子类继承了这个承诺，并且必须遵守它。
- [扩展对象模式](../扩展对象模式/)：当一项能力需要行为、并且对每个实例都是可选的时候，就请求一个扩展，而不是检查一个标记。
- [意图揭示接口](../意图揭示接口/)：一个命名得当的标记在类型系统中表明了意图。
- [字符串类型化](../字符串类型化/)：当代码检查类名或字符串标志时，标记所取代的那个反模式。

## 参考文献与延伸阅读

- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 41 条“Use marker interfaces to define types”，以及第 39 条“Prefer annotations to naming patterns”。
- Java SE 文档，“Interface Serializable”。<https://docs.oracle.com/javase/8/docs/api/java/io/Serializable.html>
- Java SE 文档，“Interface RandomAccess”。<https://docs.oracle.com/javase/8/docs/api/java/util/RandomAccess.html>
- Java SE 文档，“Interface EventListener”。<https://docs.oracle.com/javase/8/docs/api/java/util/EventListener.html>
- Microsoft Learn，“Interface Design”（.NET Framework 设计指南）。<https://learn.microsoft.com/en-us/dotnet/standard/design-guidelines/interface>
- Microsoft Learn，“CA1040: Avoid empty interfaces”。<https://learn.microsoft.com/en-us/dotnet/fundamentals/code-analysis/quality-rules/ca1040>
- Krzysztof Cwalina 和 Brad Abrams，*Framework Design Guidelines*，Addison-Wesley，2005 年。.NET 关于标记和特性的指导意见的纸质出处。
- TypeScript 手册，“Type Compatibility”。解释了让空标记失效的结构类型。<https://www.typescriptlang.org/docs/handbook/type-compatibility.html>
- Wikipedia，“Marker interface pattern”。<https://en.wikipedia.org/wiki/Marker_interface_pattern>
