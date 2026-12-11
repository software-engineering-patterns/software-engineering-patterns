---
title: 创建者
slug: 创建者
category: grasp
kind: pattern
summary: 当一个类包含、聚合、记录、密切使用另一个类的实例，或者持有它们的初始化数据时，让这个类负责创建另一个类的实例。
aliases: []
tags:
  - grasp
  - responsibility-assignment
  - object-creation
  - object-oriented-design
related:
  - 信息专家
  - 低耦合
  - 工厂
  - 工厂方法模式
  - 抽象工厂模式
  - 生成器模式
  - 聚合
  - 依赖注入
---
# 创建者

## 概要

创建者是 GRASP（General Responsibility Assignment Software Patterns，通用职责分配软件模式）中用来决定谁应当构造一个新对象的原则。把这项工作交给这样一个类：它包含或聚合新对象、记录它、与它密切协作，或者已经拥有初始化它所需的数据。创建者通常已经与被创建的对象耦合在一起，所以让它调用 `new` 不会增加额外的依赖。

## 意图

把创建一个对象的职责分配给一个已经与它有联系的类，使创建过程增加的耦合尽可能少，并让构建对象的规则与使用对象的规则住在一起。

## 问题

你在为一家连锁诊所构建一个排班系统。一个 `Schedule` 持有一位医生某一天的预约。早期，“预约挂号”的 HTTP 处理器自己构建预约：

```typescript
async function bookAppointment(req: BookingRequest) {
  const schedule = await schedules.load(req.practitionerId, req.date);
  const appt = new Appointment(crypto.randomUUID(), req.patientId, req.start, req.minutes);
  schedule.appointments.push(appt);
  await schedules.save(schedule);
}
```

然后，移动端后端有了自己的预约接口，然后是前台的桌面应用，然后是一个批量导入作业。每一个都调用 `new Appointment(...)` 并把它推入数组。其中一个忘了检查时间重叠。另一个用不同的舍入方式计算结束时间。当业务方在预约之间增加一段缓冲时间时，你要在四个调用者之间四处搜寻。这些处理器依赖于 `Schedule`、`Appointment`，以及把它们连接在一起的内部数组，所以每一个调用者都与构造过程的每一个细节耦合在一起。

没有人问过的问题是：谁应当创建一个 `Appointment`？

## 背景与制约因素

- **创建是面向对象系统中最常见的活动之一。** 每一个 `new` 都是一个依赖，所以这些调用住在哪里，对耦合有很大的影响。
- **容器要对其内容强制执行规则。** 排班表必须拒绝相互重叠的预约。如果由外部的代码创建并插入预约，排班表就无法保证这一点。
- **初始化需要数据。** 创建者必须知道新对象所需要的值。仅仅为了到达一个遥远的构造函数而把这些值穿过好几层传递，只会增加噪音。
- **有些创建过程很复杂。** 选择一个子类、池化实例或者根据配置进行构建，是一个独立的关注点，可能不属于任何领域类。
- **可测试性很重要。** 以硬编码的方式构造会访问网络的协作者，会让一个类很难测试。

## 解决方案

Larman 的规则是：如果下列条件中有一个或多个成立，就把创建类 A 的实例的职责分配给类 B，并且优先考虑靠前的条件：

1. B 包含或组合聚合 A。
2. B 记录 A。
3. B 密切使用 A。
4. B 拥有 A 的初始化数据（在这种情况下，B 也是创建 A 的[信息专家](../信息专家/)）。

当有好几个类都符合条件时，选择那个包含或聚合 A 的类。参与者很简单：

- **创建者（Creator）**：调用构造函数的类（这里是 `Schedule`），它通常暴露一个能揭示意图的方法，例如 `book()`，而不是一个公开的 `add()`。
- **被创建者（Created）**：被实例化的类（这里是 `Appointment`），它的构造函数可以对除了它的创建者之外的所有人隐藏。
- **客户端（Client）**：请求创建者创建一个新对象并接收它的代码，它从不对被创建的类调用 `new`。

创建者关注的是普通的领域对象构造。当创建过程很复杂时（在多个实现之间进行选择、由许多部分组装而成、复用实例），把它交给一个专门的[工厂](../工厂/)、[生成器模式](../生成器模式/)或[抽象工厂模式](../抽象工厂模式/)对象，用 GRASP 的术语来说，它们都是[纯虚构](../纯虚构/)。

## 结构

```mermaid
classDiagram
    class BookingService {
        +book(cmd) Promise~Appointment~
    }
    class Schedule {
        -appointments: Appointment[]
        +book(patientId, start, minutes) Appointment
    }
    class Appointment {
        +id: string
        +patientId: string
        +start: Date
        +end: Date
        +overlaps(other) boolean
    }
    BookingService --> Schedule : asks to book
    Schedule "1" *-- "0..*" Appointment : creates and contains
```

预约服务加载一个排班表，并请求它进行预约。排班表是唯一调用 `new Appointment` 的类。它包含所有的预约，所以它可以在加入新预约之前检查重叠和缓冲时间。服务只依赖于 `Schedule`，而不依赖于预约是如何构建的。

## 示例

`Schedule` 是创建者，因为它聚合了预约，并且拥有大部分的初始化数据（医生、日期、缓冲规则）。调用者只提供它独有的信息。

```typescript
type IdGenerator = () => string;

class Appointment {
  readonly end: Date;

  constructor(
    readonly id: string,
    readonly practitionerId: string,
    readonly patientId: string,
    readonly start: Date,
    readonly minutes: number,
  ) {
    this.end = new Date(start.getTime() + minutes * 60_000);
  }

  overlaps(other: { start: Date; end: Date }, bufferMinutes: number): boolean {
    const buffer = bufferMinutes * 60_000;
    return this.start.getTime() < other.end.getTime() + buffer
      && other.start.getTime() < this.end.getTime() + buffer;
  }
}

class Schedule {
  private readonly appointments: Appointment[] = [];

  constructor(
    readonly practitionerId: string,
    readonly day: string, // ISO date, e.g. "2026-05-14"
    private readonly bufferMinutes: number,
    private readonly newId: IdGenerator,
  ) {}

  // Creator: Schedule contains Appointments and holds most of the initializing data.
  book(patientId: string, start: Date, minutes: number): Appointment {
    if (start.toISOString().slice(0, 10) !== this.day) throw new Error("appointment is not on this day");
    if (minutes < 10 || minutes > 120) throw new Error("appointments last 10 to 120 minutes");

    const candidate = new Appointment(this.newId(), this.practitionerId, patientId, start, minutes);
    const clash = this.appointments.find((a) => a.overlaps(candidate, this.bufferMinutes));
    if (clash) throw new Error(`overlaps appointment ${clash.id}`);

    this.appointments.push(candidate);
    return candidate;
  }

  list(): readonly Appointment[] {
    return this.appointments;
  }
}
```

应用层负责协调加载和保存，自己从不构造 `Appointment`：

```typescript
interface ScheduleRepository {
  load(practitionerId: string, day: string): Promise<Schedule>;
  save(schedule: Schedule): Promise<void>;
}

interface BookAppointment {
  practitionerId: string;
  patientId: string;
  start: Date;
  minutes: number;
}

class BookingService {
  constructor(private readonly schedules: ScheduleRepository) {}

  async book(cmd: BookAppointment): Promise<Appointment> {
    const day = cmd.start.toISOString().slice(0, 10);
    const schedule = await this.schedules.load(cmd.practitionerId, day);
    const appointment = schedule.book(cmd.patientId, cmd.start, cmd.minutes);
    await this.schedules.save(schedule);
    return appointment;
  }
}

// Usage in a test, with an in-memory repository and predictable ids.
let next = 0;
const schedule = new Schedule("dr-okafor", "2026-05-14", 5, () => `appt-${++next}`);
schedule.book("pat-17", new Date("2026-05-14T09:00:00Z"), 30);
schedule.book("pat-22", new Date("2026-05-14T09:40:00Z"), 20); // fine: 10 minutes after the first ends
// schedule.book("pat-31", new Date("2026-05-14T09:32:00Z"), 15); // throws: inside the 5-minute buffer
```

每一个调用者（网页、移动端、桌面端、导入作业）都通过 `schedule.book()` 进行，所以重叠和缓冲规则只被强制执行一次。ID 生成器是被注入的，因此测试是确定性的；这就是[依赖注入](../依赖注入/)在帮助创建者保持可测试性。

如果你在 TypeScript 中需要更强的保护（它没有包级私有的可见性），可以不把 `Appointment` 的构造函数放进模块的公开导出中，而只导出类型，这样只有同一个模块中的 `Schedule` 才能构造它。

## 何时使用

- 存在一种整体与部分的关系：订单创建它的明细行，发票创建它的条目，播放列表创建它的曲目，排班表创建它的预约。
- 一个类保存着被创建对象的记录或日志，例如一个总账创建总账分录，或者一条审计轨迹创建审计事件。
- 一个类已经持有初始化新对象所需的大部分数据，所以把这些数据传到别处只会增加参数。
- 容器必须在它的各个部分之间强制执行不变式（不重叠、总额在限额之内、名称唯一），所以它必须控制插入。
- 你在领域驱动设计中为一个[聚合](../聚合/)建模：聚合根应当创建它边界之内的实体。

## 何时不使用

- 创建过程很复杂或者有条件：根据配置选择一个子类、构建一个深层的对象图，或者回收实例。使用[工厂方法模式](../工厂方法模式/)、抽象工厂、生成器或者[对象池模式](../对象池模式/)。
- 被创建的对象是一个服务协作者（支付网关、邮件发送器、时钟）。类应当接收协作者，而不是构造它们；让一个组合根或容器来创建它们。
- 遵循创建者会让一个类去创建与它没有任何其他关系的对象，仅仅因为它恰好持有一些数据。这增加了耦合，而不是复用已有的耦合。
- 被创建的对象是拥有自己生命周期的独立[实体](../实体/)，而不是创建者的一部分。一个客户并不“包含”商店记录的关于他们的订单；一个单独的应用服务或工厂更清晰。
- 你在从存储中重建对象。加载是一个持久化的关注点，所以应当由一个仓储或[数据映射器](../数据映射器/)来重建对象，而不是领域容器。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 没有新的耦合：创建者已经知道被创建的类 | 可能会把容器与具体类绑在一起，使替换变得更难 |
| 构造规则与容器的不变式住在一起 | 容器会为每一种部分多长出一些方法（`book`、`addLine`、`record`） |
| 调用者无法通过自己构造并插入部分来绕过校验 | 不适合因配置或环境而异的创建过程 |
| 支持领域驱动设计中的聚合边界 | 隐藏的构造函数对于想要直接构建部分的测试来说可能很别扭 |
| 简单：在普通的情况下不需要额外的工厂类 | 被过度使用时，它会让本应被注入的东西的 `new` 散布在各个领域类中 |

核心矛盾在于复用已有的耦合与控制变化之间。创建者说：你已经依赖于这个类了，所以创建它不会带来额外的代价。对于一个整体的各个部分来说，这是对的。当被创建的东西可能会变化时（不同的实现、不同的环境），这就不再成立了，因为那时创建者会被硬性地绑定到一个具体的选择上。把创建者用于领域中的部分，当出现变化或复杂性时，转向工厂或注入。

## 实现要点

- **优先选择最强的关系。** Larman 的清单是有顺序的。包含胜过记录，记录胜过密切使用，密切使用胜过仅仅持有数据。
- **暴露动词，而不是集合。** `schedule.book(...)` 比 `schedule.appointments.push(...)` 更好。返回各个部分的只读视图，可以防止绕过创建者。
- **注入会变化的东西，创建属于自己的东西。** 排班表创建预约；它接收自己的 ID 生成器和时钟。这让领域在测试中保持确定性。
- **返回被创建的对象。** 调用者常常需要它的标识符来生成响应或事件。把它返回，比让调用者事后在容器中搜索更简单。
- **谨慎地把创建者用于重建。** 当一个仓储从数据行重建一个排班表时，它不应当调用 `book()`（那会重新运行本是为新预约准备的校验）。为重新水合（rehydration）提供一条单独的、名字清楚的路径。

## 已知应用

- 在文档对象模型（DOM）中，`Document.createElement()` 创建属于该文档的元素，因为文档拥有它的节点。
- Larman 的销售点案例研究让 `Sale` 创建 `SalesLineItem` 实例，这是这个模式的典型示例。
- 领域驱动设计的代码库通常会给聚合根提供 `order.addLine(...)` 这样的方法，在内部构造子实体。

## 相关模式

- [信息专家](../信息专家/)：当创建者持有初始化数据时，创建者是信息专家的一个特例。
- [低耦合](../低耦合/)：背后的目标；创建者选择的是创建过程增加耦合最少的那个类。
- [工厂](../工厂/)：当创建过程对领域类来说过于复杂或多变时的替代方案。
- [工厂方法模式](../工厂方法模式/)：让子类决定创建者实例化哪一个具体类。
- [抽象工厂模式](../抽象工厂模式/)：创建一系列相关的对象，而无需指名具体类。
- [生成器模式](../生成器模式/)：把一个复杂对象的逐步构造与它的表示分离开来。
- [聚合](../聚合/)：领域驱动设计中的边界，在它之内，聚合根扮演创建者的角色。
- [依赖注入](../依赖注入/)：获取那些一个类应当使用、但不应当创建的协作者的正确方式。

## 参考文献与延伸阅读

- Craig Larman，*Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*，第 3 版，Prentice Hall，2004 年。创建者及其有序条件清单的原始表述。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。当创建者不够用时所使用的创建型模式。
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。聚合，以及用于复杂创建过程的工厂。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 1 条“Consider static factory methods instead of constructors”。
- Mark Seemann 和 Steven van Deursen，*Dependency Injection Principles, Practices, and Patterns*，Manning，2019 年。关于为什么服务应当被注入而不是被创建。
- Martin Fowler，“Inversion of Control Containers and the Dependency Injection pattern”，2004 年。<https://martinfowler.com/articles/injection.html>
- Wikipedia，“GRASP (object-oriented design)”。<https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
- Wikipedia，“Factory (object-oriented programming)”。<https://en.wikipedia.org/wiki/Factory_(object-oriented_programming)>
