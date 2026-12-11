---
title: 仆人模式
slug: 仆人模式
category: object-oriented-design
kind: pattern
summary: 把几个互不相关的类共享的一个操作放进一个辅助对象中，由它以参数的形式接收它所服务的对象，而不是把这个操作复制到每个类中。
aliases:
  - 辅助对象
  - Helper object
tags:
  - behavioral
  - reuse
  - interfaces
related:
  - 策略模式
  - 访问者模式
  - 委托
  - 领域服务
  - 混入
  - 命令模式
  - 上帝对象
---
# 仆人模式

## 概要

仆人是一个为一整组类提供一块内聚行为的对象。被服务的类实现一个小接口，只暴露仆人所需要的东西，而仆人的方法以一个被服务的对象为参数，并对它进行操作。行为只写一次，被服务的类专注于自己的工作，而新的类只需实现这个接口就能加入这个组。

## 别名

辅助对象（Helper object）。在分布式系统中要小心这个名字：在 CORBA（公共对象请求代理体系结构）及其后继者中，“servant”是指实现一个远程对象接口的编程语言对象，那是一个毫不相关的概念。

## 意图

在一个地方为一组类定义共同的功能，既不把它放进每一个类中，也不强迫这些类进入一个共享的继承层次结构。

## 问题

一家现场服务公司的排程模块在日历上有三种东西：客户预约、零件的配送时段，以及内部系统的维护窗口。它们来自不同的团队，除了都有一个开始和一个结束之外，几乎没有共同之处。每个类都有自己的字段（客户姓名、地址、受影响的系统）和自己的规则。

这三者都需要同样的几项操作：平移若干分钟、移动到一个新的开始时间并保持时长不变，以及当计划员把它们拖到周末或下班时间之后时，把它们吸附到营业时间之内。第一个团队在 `Appointment` 上写了 `postpone`。第二个团队把它复制到了 `DeliverySlot` 中，并顺手修复了一个夏令时缺陷。第三个团队复制了原始版本（没有那个修复）到 `MaintenanceWindow` 中。现在营业时间从 9:00 改成了 8:00，得有人去找出并编辑三份略有不同的副本。

显而易见的替代方案，一个共享的 `CalendarItem` 基类，也不合适。`DeliverySlot` 已经扩展了一个物流基类，`MaintenanceWindow` 来自一个库，而为了共享四个方法就把一切都塞进同一个层次结构，会把三个团队的模型耦合在一起。

## 背景与制约因素

- **共享的行为，互不相关的类。** 这个操作在一些没有天然共同超类的类中是完全相同的。
- **单继承。** TypeScript、Java 和 C# 只允许一个基类，而它常常已经被占用了。
- **行为有它自己的依赖。** 吸附到营业时间需要一个日历和时区规则，而被服务的类不应需要了解这些。
- **被服务的类应当保持小巧。** 给每个类都加上同样的四个方法，会让每一个都变得更大、更难读，还会让测试重复。
- **契约必须是狭窄的。** 共享的逻辑只需要一个开始和一个结束。暴露更多的东西，会招致这个逻辑长进它不该去的地方。
- **可发现性很重要。** 如果行为住在类的外面，读者就必须知道该去哪里找它。

## 解决方案

找出共享行为所需要的最少的数据和操作，并把它们表达为一个接口（这里是带有 `getWindow` 和 `setWindow` 的 `Schedulable`）。每个被服务的类都实现这个接口。编写一个仆人类，它的方法接受一个 `Schedulable` 参数，并完全基于这个接口来实现行为。

有两种使用方式：

1. **客户端直接调用仆人**，并传入被服务的对象：`scheduler.snapToBusinessHours(slot)`。被服务的对象是被动的。
2. **被服务的对象请求仆人**，并传入它自己：`appointment.postpone(30, scheduler)` 在内部调用 `scheduler.shiftBy(this, 30)`。客户端在领域对象上保留了一个熟悉的方法，而逻辑仍然只住在一个地方。

参与者包括：

- **仆人（Servant）**（`SchedulingServant`）：实现共享的行为；持有它所需要的任何配置，例如营业时间。
- **被服务接口（Serviced interface）**（`Schedulable`）：声明仆人需要从它所服务的对象那里得到什么。
- **被服务的类（Serviced classes）**（`Appointment`、`DeliverySlot`、`MaintenanceWindow`）：实现这个接口，其余的事情照常进行。
- **客户端（Client）**：决定行为何时运行，要么通过仆人，要么通过一个被服务的对象。

它与[策略模式](../策略模式/)有何不同？策略是单个上下文所委托的几种可以互换的算法之一。仆人通常是一个服务于许多不同类的实现；变化在于被服务的是谁，而不在于工作是如何完成的。仆人也可以被替换，但那不是它的重点。

## 结构

```mermaid
classDiagram
    class Schedulable {
        <<interface>>
        +id string
        +getWindow() TimeWindow
        +setWindow(window) void
    }
    class SchedulingServant {
        -hours: BusinessHours
        +shiftBy(item, minutes) void
        +moveTo(item, start) void
        +snapToBusinessHours(item) void
        +overlaps(a, b) boolean
    }
    class Appointment
    class DeliverySlot
    class MaintenanceWindow
    class Planner
    Schedulable <|.. Appointment
    Schedulable <|.. DeliverySlot
    Schedulable <|.. MaintenanceWindow
    SchedulingServant ..> Schedulable : operates on
    Planner --> SchedulingServant : calls
    Appointment ..> SchedulingServant : may delegate to
```

仆人只依赖于接口。三个被服务的类除了（在第二种使用方式中）仆人本身之外，没有依赖任何新的东西。计划员（客户端）使用仆人来操作任意混合的日历条目。增加第四种条目意味着实现两个方法，而不是复制一整套算法。

## 示例

```typescript
interface TimeWindow { readonly start: Date; readonly end: Date }

interface Schedulable {
  readonly id: string;
  getWindow(): TimeWindow;
  setWindow(window: TimeWindow): void;
}

class Appointment implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly customerName: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }

  // Usage style 2: the served object delegates to the servant.
  postpone(minutes: number, servant: SchedulingServant): void {
    servant.shiftBy(this, minutes);
  }
}

class DeliverySlot implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly address: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}

class MaintenanceWindow implements Schedulable {
  #window: TimeWindow;
  constructor(readonly id: string, readonly system: string, window: TimeWindow) {
    this.#window = window;
  }
  getWindow(): TimeWindow { return this.#window; }
  setWindow(window: TimeWindow): void { this.#window = window; }
}
```

仆人持有业务规则以及这些规则所需要的配置。它从不询问自己拿到的是哪个具体类：

```typescript
interface BusinessHours {
  openHour: number;  // UTC hour, inclusive
  closeHour: number; // UTC hour, exclusive
  closedWeekdays: readonly number[]; // 0 = Sunday
}

const MINUTE = 60_000;

class SchedulingServant {
  constructor(private readonly hours: BusinessHours) {}

  shiftBy(item: Schedulable, minutes: number): void {
    const { start, end } = item.getWindow();
    item.setWindow({
      start: new Date(start.getTime() + minutes * MINUTE),
      end: new Date(end.getTime() + minutes * MINUTE),
    });
  }

  moveTo(item: Schedulable, newStart: Date): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    item.setWindow({ start: newStart, end: new Date(newStart.getTime() + duration) });
  }

  snapToBusinessHours(item: Schedulable): void {
    const { start, end } = item.getWindow();
    const duration = end.getTime() - start.getTime();
    const openMs = (this.hours.closeHour - this.hours.openHour) * 60 * MINUTE;
    if (duration > openMs) throw new RangeError(`${item.id} is longer than a business day`);

    let candidate = this.nextOpenInstant(start);
    if (candidate.getTime() + duration > this.closingOf(candidate).getTime()) {
      const nextDay = new Date(Date.UTC(candidate.getUTCFullYear(), candidate.getUTCMonth(), candidate.getUTCDate() + 1));
      candidate = this.nextOpenInstant(nextDay);
    }
    this.moveTo(item, candidate);
  }

  overlaps(a: Schedulable, b: Schedulable): boolean {
    const x = a.getWindow();
    const y = b.getWindow();
    return x.start < y.end && y.start < x.end;
  }

  private closingOf(day: Date): Date {
    return new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), this.hours.closeHour));
  }

  private nextOpenInstant(from: Date): Date {
    let cursor = new Date(from);
    for (let i = 0; i < 14; i++) {
      if (!this.hours.closedWeekdays.includes(cursor.getUTCDay())) {
        const opening = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate(), this.hours.openHour));
        if (cursor < opening) return opening;
        if (cursor < this.closingOf(cursor)) return cursor;
      }
      cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), cursor.getUTCDate() + 1));
    }
    throw new Error("no business hours in the next two weeks");
  }
}
```

计划员在所有三种条目上使用同一个仆人：

```typescript
const scheduler = new SchedulingServant({ openHour: 8, closeHour: 17, closedWeekdays: [0, 6] });
const at = (iso: string) => new Date(iso);

const visit = new Appointment("apt-311", "R. Okafor", { start: at("2026-12-11T09:00Z"), end: at("2026-12-11T10:00Z") });
const parts = new DeliverySlot("dlv-88", "14 Mill Lane", { start: at("2026-12-12T10:00Z"), end: at("2026-12-12T12:00Z") });
const patch = new MaintenanceWindow("mnt-7", "billing-db", { start: at("2026-12-11T16:00Z"), end: at("2026-12-11T18:00Z") });

// Usage style 1: the client calls the servant.
for (const item of [visit, parts, patch]) scheduler.snapToBusinessHours(item);

// Usage style 2: the served object delegates.
visit.postpone(30, scheduler);

console.log(parts.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (Saturday moved to Monday)
console.log(patch.getWindow().start.toISOString()); // 2026-12-14T08:00:00.000Z (did not fit before Friday's close)
console.log(scheduler.overlaps(parts, patch));       // true: the planner should resolve the clash
```

当营业时间改变时，只需改变一个构造函数参数。当夏令时或节假日规则改变时，只需改变一个类，而一个测试套件就能覆盖每一种条目。

## 何时使用

- 几个没有有用的共同祖先的类需要同一个操作，而你正在它们之间复制这个操作。
- 共享的操作只需要每个类的一小块稳定的切片（一个位置、一个时间窗口、一个价格、一个地址）。
- 这个操作有一些被服务的类不应携带的依赖或配置（日历、税率表、时钟）。
- 你希望让领域类保持小而专注，把横切的算术运算放在一个经过测试的地方。
- 继承不可用或不可取，因为这些类已经扩展了别的东西，或者属于不同的团队。

## 何时不使用

- 这个行为属于某一个类，并且使用了它的大部分数据。把它放在那个类上；把它移出去会招致[依恋情结](../依恋情结/)和[贫血领域模型](../贫血领域模型/)。
- 你需要为同一项工作准备几种可以互换的算法。那是[策略模式](../策略模式/)。
- 这个操作对每个具体类的行为都必须不同。一个按类型进行 switch 的仆人，已经变成了一个蹩脚的[访问者模式](../访问者模式/)；应改用访问者或多态。
- 仆人需要看到每个被服务类的私有细节。一个宽的被服务接口会泄漏封装；重新考虑这条边界。
- 语言给了你一个更轻量的工具，例如一个基于接口的普通函数、一个[混入](../混入/)或扩展方法，而仆人又没有状态。在 TypeScript 中，一个由基于 `Schedulable` 的函数组成的模块往往就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 共享的行为只需编写和测试一次 | 行为远离数据，所以读者必须知道仆人的存在 |
| 可以跨越互不相关的类层次结构工作 | 被服务接口可能不断增长，直到暴露得太多 |
| 被服务的类保持小而专注 | 很容易滑向一个无所不知的过程式“工具”类 |
| 仆人可以携带配置和依赖 | 进行委托的被服务对象必须得到一个仆人，这增加了一个参数或依赖 |
| 新的类只需实现一个狭窄的接口就能加入 | 接口上的 getter 和 setter 可能会削弱被服务类的不变式 |

核心矛盾在于复用与内聚之间。仆人在不使用继承的情况下消除了重复，但它把行为从它所改变的对象身边拉走了。当行为确实是通用的（时间运算、几何、格式化）并且接口很小时，这是一个正确的交换。当这个行为实际上是某一个类职责的一部分时，这就是一个错误的交换，因为那样仆人就会成长为一个操纵被动数据持有者的[上帝对象](../上帝对象/)。

## 实现要点

- **从仆人的需要出发设计接口。** 准确地列出仆人读取和写入的东西，不要暴露更多。两个方法是一个合适的规模。
- **优先返回新值，而不是设置字段。** 如果被服务的对象可以是不可变的，就给仆人提供像 `shifted(window, minutes)` 这样的函数，让每个类自行决定如何应用结果。这能把不变式保留在被服务的类之内。
- **让仆人保持无状态，或者只持有配置。** 一个在每次调用中累积状态的仆人无法被安全地共享。
- **注入仆人。** 像对待任何其他协作者一样对待它，通过构造函数或[依赖注入](../依赖注入/)传递它，尤其是在被服务的对象要委托给它的时候。
- **以服务为它命名。** `SchedulingServant`、`MoveServant`，或者干脆叫 `Scheduler` 都可以；避免使用 `Helper` 或 `Utils`，它们会吸引来毫不相关的代码。
- **测试。** 用一个实现了接口的最小伪对象来测试仆人。然后，每个被服务的类只需要一个测试，证明它对这个接口的实现是正确的。

## 已知应用

- Wikipedia 上关于这个模式的条目使用几何图形和一个 `MoveServant` 作为例子，后者可以移动任何 `Movable` 图形，并描述了上述两种使用方式。
- Pecinovský、Pavlíčková 和 Pavlíček 在他们“设计模式优先”的编程教学方法中，把仆人用作一个早期的、简单的模式。
- Java 的 `java.util.Collections` 类提供了 `sort`、`shuffle` 和 `reverse` 等可以作用于任何 `List` 的算法：这是仆人的无状态、静态形式。
- 在[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)中，一个通过接口操作多个实体的[领域服务](../领域服务/)，就是一个带有领域名称的仆人。

## 相关模式

- [策略模式](../策略模式/)：一个上下文，多种可以互换的算法；仆人模式则是一个算法服务于许多类。
- [访问者模式](../访问者模式/)：同样把操作放在它们所作用的类之外，但会根据具体类进行分派；仆人模式则不理会具体类。
- [委托](../委托/)：被服务的对象把工作交给仆人，就是以仆人为委托对象的委托。
- [领域服务](../领域服务/)：DDD 中对不属于某一个实体的无状态领域行为的称呼。
- [混入](../混入/)：通过把行为组合进每个类来共享它，而不是把它保存在一个独立的对象中。
- [命令模式](../命令模式/)：把一个请求包装成一个对象；仆人则包装了针对某个类型的一组相关操作。
- [上帝对象](../上帝对象/)：当仆人的接口和职责不受控制地增长时，它就会变成这个样子。

## 参考文献与延伸阅读

- Rudolf Pecinovský、Jarmila Pavlíčková 和 Luboš Pavlíček，“Let's Modify the Objects-First Approach into Design-Patterns-First”，*Proceedings of the 11th Annual Conference on Innovation and Technology in Computer Science Education (ITiCSE)*，ACM，2006 年。
- Wolfgang Pree，*Design Patterns for Object-Oriented Software Development*，Addison-Wesley，1995 年。分析了框架如何通过模板方法和钩子方法，把共享的行为与它所服务的类分离开来。
- Wikipedia，“Servant (design pattern)”。<https://en.wikipedia.org/wiki/Servant_(design_pattern)>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。用于与策略和访问者进行对比。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。参见关于服务（Services）的讨论。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。关于移动共享的行为，参见“Move Function”和“Extract Class”。<https://martinfowler.com/books/refactoring.html>
- Michi Henning 和 Steve Vinoski，*Advanced CORBA Programming with C++*，Addison-Wesley，1999 年。关于“servant”在 CORBA 中那个毫不相关的含义。
