---
title: 字段上移
slug: 字段上移
category: refactorings
kind: refactoring
summary: 把两个或更多子类各自为了同一个目的而声明的一个字段搬移到它们共享的超类之中，并在那里只声明一次。
aliases:
  - 字段上移
  - Pull Up Field
tags:
  - refactoring
  - inheritance
  - duplication
  - object-oriented
related:
  - 字段下移
  - 函数上移
  - 构造函数本体上移
  - 提炼超类
  - 重复代码
  - 字段改名
  - 数据泥团
---
# 字段上移

## 概要

字段上移取出一个好几个子类分别声明（而且常常使用不同名称）的[字段](https://en.wikipedia.org/wiki/Field_(computer_science))，并把它搬移到超类之中，使它只被声明一次。它消除了重复的数据声明，而且它通常是让[函数上移](../函数上移/)成为可能的第一步，因为一个方法无法搬移到一个缺少它所读取的数据的超类之中。

## 动机

子类常常是被独立开发出来的，或者一个超类是在它的子类存在很久之后，才用[提炼超类](../提炼超类/)被引入的。无论哪种方式，你最终都会得到一些兄弟类，它们用各自的声明保存着同一份信息：一个中是 `durationMinutes`，另一个中是 `lengthMins`，第三个中是 `duration`。然后每一个子类都会长出它自己的代码，来验证、格式化这个值，并用它进行计算。

Fowler 把这种分析描述为考察这些字段是如何被使用的。如果它们以相似的方式被使用，它们很可能就是同一个概念，你就可以把它们上移。这样做有两个好处：

- **它消除了重复的声明。** 重复的数据没有重复的逻辑那么危险，但它仍然会让子类之间产生分歧，例如一个存储分钟而另一个存储秒，或者一个让字段成为可选的而另一个不是。
- **它使搬移行为成为可能。** 一旦字段位于超类之中，子类中使用它的方法就成为了[函数上移](../函数上移/)的候选对象。这是更大的回报。字段上移很少是为了它自身而进行的。

有意思的工作在第一部分：判定两个名称不同的字段是同一样东西。名称会说谎，而单凭类型是不够的。两个名为 `limit` 的 `number` 字段，可能在一个类中是信用额度，而在另一个类中是速率限制。阅读使用它们的代码。检查单位、取值范围、默认值、是否可为空，以及由谁来设置它们。如果各处的使用是一致的，就使用[字段改名](../字段改名/)给它们同样的名称，然后上移就是机械性的工作了。

在 TypeScript 中还有一个额外的复杂之处。字段可以用好几种方式来声明：作为一个带或不带初始化器的类字段，作为一个构造函数参数属性（`constructor(readonly id: string)`），或者用 `declare` 来表示“它存在，但不要生成任何东西”。在现代的 `useDefineForClassFields` 语义之下（当你以 ES2022 或更高版本为目标时，这是默认设置），子类中的一个字段声明不只是一个类型注解。它会在超类构造函数运行之后，在实例上定义一个新的属性。这意味着一个残留的子类声明可能会悄无声息地把被上移的值重置为 `undefined`。下面的做法考虑到了这一点。

## 做法

1. **检查候选字段的每一处使用**，确保它们以同样的方式被使用：同样的含义、同样的单位、同样的生命周期。如果不是，就停下来；这不是同一个字段。
2. **如果这些字段有着不同的名称，就使用[字段改名](../字段改名/)**，使它们共享你想要在超类上使用的那个名称。运行测试。
3. **如果这些字段有着不同的类型或可选性，就协调它们。** 挑选对所有子类都正确的类型。只有当较宽松的那一方的调用方已经遵守了较严格的契约时，才收紧它。
4. **在超类中创建这个字段。** 如果子类会直接使用它、而外部代码不应该使用它，就让它成为 `protected` 的；如果它是公共形态的一部分，就让它成为 `public readonly` 的。超类中的一个 `private` 字段对子类是不可见的，所以在这里它很少是正确的选择。
5. **决定字段在哪里被初始化。** 如果每一个子类都在它的构造函数中设置它，最简单的正确手法，就是把它作为一个超类构造函数的参数来接收，并通过 `super(...)` 传递下去。这会自然而然地引向[构造函数本体上移](../构造函数本体上移/)。
6. **删除子类中的字段。** 彻底删除声明；不要留下一个光秃秃的 `fieldName: Type;`。当 `useDefineForClassFields` 处于开启状态、而一个子类在没有初始化器的情况下重新声明了一个基类字段时，TypeScript 会报告错误 2612（“Property will overwrite the base property”），这能捕捉到大多数残留。
7. **运行测试。**

## 示例

一个诊所预约系统有现场预约和视频预约。两个子类都追踪预约的时长和临床医生，但它们是由不同的人编写的。

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
  ) {}
}

class InPersonAppointment extends Appointment {
  readonly durationMinutes: number;
  readonly clinicianId: string;
  readonly roomCode: string;

  constructor(id: string, patientId: string, startsAt: Date, durationMinutes: number, clinicianId: string, roomCode: string) {
    super(id, patientId, startsAt);
    this.durationMinutes = durationMinutes;
    this.clinicianId = clinicianId;
    this.roomCode = roomCode;
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  readonly lengthMins: number;
  readonly providerId: string;
  readonly meetingUrl: string;

  constructor(id: string, patientId: string, startsAt: Date, lengthMins: number, providerId: string, meetingUrl: string) {
    super(id, patientId, startsAt);
    this.lengthMins = lengthMins;
    this.providerId = providerId;
    this.meetingUrl = meetingUrl;
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.lengthMins * 60_000);
  }
}
```

阅读这些使用之处，`durationMinutes` 和 `lengthMins` 都以分钟为单位，都是必需的，并且都在预约时被设置一次。`clinicianId` 和 `providerId` 都保存着来自同一张员工表的一个 ID；预约团队确认“provider”只是同一个角色的另一种叫法。`roomCode` 和 `meetingUrl` 确实是不同的，它们留在原处。

**第 1 步：改名。** 使用你的编辑器的改名重构，在 `VideoAppointment` 中把 `lengthMins` 改为 `durationMinutes`，把 `providerId` 改为 `clinicianId`，同时更新每一个调用方。运行测试。

**第 2 步：向超类添加字段，并通过 `super` 初始化它们。**

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}
}
```

**第 3 步：删除子类中的声明，并把值向上传递。**

```typescript
class InPersonAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly roomCode: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}

class VideoAppointment extends Appointment {
  constructor(
    id: string,
    patientId: string,
    startsAt: Date,
    durationMinutes: number,
    clinicianId: string,
    readonly meetingUrl: string,
  ) {
    super(id, patientId, startsAt, durationMinutes, clinicianId);
  }

  finishTime(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }
}
```

如果在向超类添加了 `readonly durationMinutes: number;` 之后，你还把它留在了一个子类之中，那么 ES2022 的类字段语义就会在 `super()` 返回之后，在实例上定义一个新的自有属性，并把它设置为 `undefined`，而 `endsAt()` 就会返回一个无效的日期。TypeScript 编译器会标记出这种情况，这是保持 `useDefineForClassFields` 和严格模式开启的一个很好的理由。

**第 4 步：回报。** 当字段位于超类之中时，`endsAt` 和 `finishTime` 显然是同一个方法。把其中一个重命名为与另一个一致，然后应用[函数上移](../函数上移/)：

```typescript
abstract class Appointment {
  constructor(
    readonly id: string,
    readonly patientId: string,
    readonly startsAt: Date,
    readonly durationMinutes: number,
    readonly clinicianId: string,
  ) {}

  endsAt(): Date {
    return new Date(this.startsAt.getTime() + this.durationMinutes * 60_000);
  }

  overlaps(other: Appointment): boolean {
    return this.clinicianId === other.clinicianId &&
      this.startsAt < other.endsAt() &&
      other.startsAt < this.endsAt();
  }
}

// Usage: double-booking check across both kinds of appointment
const booked: Appointment[] = [
  new InPersonAppointment("a1", "p9", new Date("2026-05-04T09:00:00Z"), 30, "dr-lee", "B-12"),
  new VideoAppointment("a2", "p3", new Date("2026-05-04T09:15:00Z"), 20, "dr-lee", "https://video.example.com/r/77"),
];
const [first, second] = booked;
console.log(first.overlaps(second)); // true
```

`overlaps` 方法是新的。在此之前，它不可能被合理地编写出来，因为超类没有办法向任何一种预约询问它的临床医生或它的时长。这是通常的模式：字段上移看起来像是在整理内务，而它的价值体现在它所解锁的行为之中。

## 何时使用

- **当兄弟子类声明着含义相同的字段时。** 同样的概念，同样的单位，同样的生命周期，名称可能不同。
- **作为[函数上移](../函数上移/)的准备。** 一个读取子类字段的方法，在字段上移之前是无法上移的。
- **在[提炼超类](../提炼超类/)之后。** 新的超类一开始是空的；上移共享的字段就是它获得状态的方式。
- **当子类在一个共享的概念上逐渐分道扬镳时。** 如果一个子类让一个字段成为可选的而另一个没有，或者一个使用秒而另一个使用分钟，那么上移会强制做出一个单一的决定。
- **当层次结构之外的代码需要以多态的方式获取这个值时。** 如果调用方写着 `if (a instanceof VideoAppointment) a.lengthMins else a.durationMinutes`，这个字段就属于父类。

## 何时不使用

- **当这些字段只是共享一个名称或类型时。** 两个允许取值不同的 `status` 字符串是不同的字段。上移它们会产生一个含义不连贯的单一字段。检查使用之处，而不是声明。
- **当只有某些子类拥有这个字段时。** 把它放在超类之上，会强迫每一个子类携带一个对它来说毫无意义的值，通常是 `null` 或一个虚设的值。那是一个正在形成的[临时字段](../临时字段/)或[被拒绝的遗赠](../被拒绝的遗赠/)。为共享它的那些子类引入一个中间超类，或者保留这种重复。
- **当超类是一个共享的框架类或库类时。** 你并不拥有它，而向它添加状态会影响其他每一个使用者。添加一个你自己的中间类。
- **当子类需要对这个值施加不同的不变式时。** 如果现场预约必须是 15 到 120 分钟，而视频预约必须是 5 到 60 分钟，一个单一的字段仍然没有问题，但每一个子类都必须保留它自己的验证。除非规则是相同的，否则不要把验证与字段一起上移。
- **当好几个字段总是一起出现时。** 如果你即将分别上移一个开始时间、一个结束时间和一个时区，就考虑一下它们是否是一种值得先拥有它自己的值对象的[数据泥团](../数据泥团/)异味。

## 逆向重构

[字段下移](../字段下移/)把一个字段从超类搬移到真正使用它的那些子类之中。当一个被上移的字段最终被证明只对某些子类有意义时，求助于它。

## 相关模式

- [字段下移](../字段下移/)：逆操作；当只有某些子类需要时，把状态下移。
- [函数上移](../函数上移/)：行为方面的对应手法，通常也是你一开始上移字段的原因。
- [构造函数本体上移](../构造函数本体上移/)：一旦字段位于超类之中，字段的初始化最终所在的地方。
- [提炼超类](../提炼超类/)：创建出字段被上移进去的那个超类。
- [字段改名](../字段改名/)：让两个名称不同的字段合而为一的准备步骤。
- [重复代码](../重复代码/)：重复的字段声明是它的一种温和形式，而它们会招来重复的逻辑。
- [数据泥团](../数据泥团/)：当好几个字段一起移动时，它们可能想要成为一个它们自己的对象。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Pull Up Field”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/pullUpField.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。最初的 Pull Up Field 条目。
- William F. Opdyke，*Refactoring Object-Oriented Frameworks*，博士论文，伊利诺伊大学厄巴纳-香槟分校，1992 年。对在保持行为不变的前提下，在层次结构中的类之间搬移变量的早期分析。
- TypeScript 文档，“useDefineForClassFields”编译器选项。<https://www.typescriptlang.org/tsconfig/#useDefineForClassFields>
- TypeScript 手册，“Classes”，涵盖了字段、参数属性和成员可见性。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- MDN Web Docs，“Public class fields”。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Classes/Public_class_fields>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
