---
title: 原型模式
slug: 原型模式
category: object-oriented-design
kind: pattern
summary: 通过复制一个已经完整配置好的现有实例来创建新对象，而不是通过类从头构建每一个对象。
aliases:
  - 克隆
  - Clone
tags:
  - gof
  - creational
  - copying
  - templates
related:
  - 抽象工厂模式
  - 工厂方法模式
  - 生成器模式
  - 备忘录模式
  - 享元模式
  - 写时复制
  - 不可变对象
  - 注册表
---
# 原型模式

## 概要

原型模式通过克隆一个样本实例（即原型）来创建对象，这个实例已经按照你想要的方式配置好了。客户端请求原型复制自身，然后调整副本，而不需要知道它的具体类，也不需要知道如何重建它的状态。当对象的配置代价高昂或十分繁琐，而许多新对象一开始几乎完全相同时，这个模式尤其出色。

## 别名

克隆（Clone）。不要与 JavaScript 的原型链相混淆，后者是一种通过委托来共享行为的语言机制（参见[基于原型的编程](https://en.wikipedia.org/wiki/Prototype-based_programming)）。两者在 Self 语言中有着共同的渊源，但本页讲的是复制已配置好的对象。

## 意图

用原型实例指定创建对象的种类，并且通过复制这些原型创建新的对象。这是《[设计模式](https://en.wikipedia.org/wiki/Design_Patterns)》一书的定义，它抓住了关键的一步：模板是一个对象，而不是一个类。

## 问题

你正在为一家连锁宠物诊所构建排班模块。每家诊所都提供多种预约类型：“年度健康检查”“洗牙”“术后复查”。预约类型不是一条简单的记录。它包括时长、用于清洁整理的缓冲时间、所需的诊室设施（X 光机、手术台）、所需的员工角色、提醒计划（提前七天发邮件，提前一天发短信）、问诊清单以及定价规则。诊所经理在管理界面中配置这些内容，每家诊所还会调整默认值。

当前台接待员预约时，系统需要一个带有全部这些配置的全新对象，然后由接待员进行调整：这只宠物需要更长的时段，这位主人不想收短信。第一个实现为每种预约类型建了一个类，默认值写死在代码里。这立刻就行不通了，因为经理会在运行时创建新的类型，而这不应该需要开发人员参与。第二个实现在每次预约时都根据数据库中的行重建预约对象：十二次查询，而且一旦重建过程忘了复制某个新字段，就会出现微妙的缺陷。

你想要的其实更简单。在内存中为每种预约类型保留一个完整配置好的样本，每当有人预约时就复制它。麻烦在于正确地复制。浅复制会共享提醒数组，于是接待员在一次预约中删除短信提醒时，也把它从模板以及之后的每一次预约中删除了。

## 背景与制约因素

- **类型在运行时由数据定义。** 用户或配置会创建新种类的对象，所以每个种类一个类的做法无法扩展。
- **配置代价高昂。** 从头构建一个对象涉及查询、解析或许多步骤。
- **新对象与模板只有细微差别。** 大多数字段是复制来的；只有少数几个会被修改。
- **客户端不应知道具体类。** 它持有“某个预约模板”，并想要另一个与之相似的对象。
- **复制是微妙的。** 嵌套的可变状态必须被深复制，或者被有意地共享；标识字段必须被重置。
- **语言支持各不相同。** 有些运行时提供的克隆原语暗藏陷阱。

## 解决方案

为产品提供一个 `clone()` 操作，它返回一个配置相同、但彼此独立的新实例。把配置好的原型放在客户端能够访问到的地方，通常是一个按名称索引的[注册表](../注册表/)。要创建对象时，查找原型，克隆它，然后定制这个克隆体。

参与者包括：

- **原型（Prototype）**：声明 `clone()` 的接口。
- **具体原型（Concrete prototypes）**：通过正确复制自身状态来实现 `clone()` 的类，例如 `AppointmentTemplate`。
- **原型注册表（Prototype registry）**（可选）：查找已命名、预先配置好的原型的地方，例如每家诊所一个。
- **客户端（Client）**：请求原型克隆自身，然后调整副本。

这个模式的核心在于 `clone()` 的实现。每个类都知道它的哪些字段是值，哪些是需要拥有自己副本的可变对象（深复制），哪些是可以被安全引用的共享不可变资源（浅复制）。一般性的术语参见[对象复制](https://en.wikipedia.org/wiki/Object_copying)。

## 结构

```mermaid
classDiagram
    class Cloneable~T~ {
        <<interface>>
        +clone() T
    }
    class AppointmentTemplate {
        +name: string
        +durationMinutes: number
        +reminders: Reminder[]
        +requirements: Requirements
        +clone() AppointmentTemplate
    }
    class TemplateRegistry {
        -prototypes: Map
        +register(key, prototype)
        +create(key) AppointmentTemplate
    }
    class BookingService
    Cloneable~T~ <|.. AppointmentTemplate
    TemplateRegistry o--> AppointmentTemplate : holds prototypes
    BookingService --> TemplateRegistry : create(key)
```

注册表为每个键持有一个配置好的 `AppointmentTemplate`。`BookingService` 向注册表请求一个新实例；注册表克隆保存的原型并返回副本。服务定制这个副本，而原型保持原样，留给下一次预约。

## 示例

模板中混合了几种状态：普通值、每次预约都可能修改的可变数组，以及一个可以共享的不可变定价规则。

```typescript
type Channel = "email" | "sms";
type StaffRole = "veterinarian" | "technician" | "surgeon";

interface Reminder { channel: Channel; hoursBefore: number }

interface Requirements {
  roomFeatures: Set<string>;
  staff: StaffRole[];
}

interface PricingRule {
  readonly baseCents: number;
  readonly perExtraQuarterHourCents: number;
}

interface Cloneable<T> { clone(): T }

class AppointmentTemplate implements Cloneable<AppointmentTemplate> {
  constructor(
    public name: string,
    public durationMinutes: number,
    public bufferMinutes: number,
    public reminders: Reminder[],
    public requirements: Requirements,
    public intakeChecklist: string[],
    public readonly pricing: PricingRule, // immutable, safe to share
  ) {}

  clone(): AppointmentTemplate {
    return new AppointmentTemplate(
      this.name,
      this.durationMinutes,
      this.bufferMinutes,
      this.reminders.map((r) => ({ ...r })),
      { roomFeatures: new Set(this.requirements.roomFeatures), staff: [...this.requirements.staff] },
      [...this.intakeChecklist],
      this.pricing,
    );
  }

  priceCents(): number {
    const extraQuarters = Math.max(0, Math.ceil((this.durationMinutes - 30) / 15));
    return this.pricing.baseCents + extraQuarters * this.pricing.perExtraQuarterHourCents;
  }
}
```

注册表持有配置好的原型。在生产环境中，它们在启动时或经理保存修改时从数据库加载一次；这里直接在代码中构建。

```typescript
class TemplateRegistry {
  private readonly prototypes = new Map<string, AppointmentTemplate>();

  register(key: string, prototype: AppointmentTemplate): void {
    this.prototypes.set(key, prototype.clone()); // store a private copy
  }

  create(key: string): AppointmentTemplate {
    const prototype = this.prototypes.get(key);
    if (!prototype) throw new Error(`Unknown appointment type: ${key}`);
    return prototype.clone();
  }
}

const registry = new TemplateRegistry();
registry.register(
  "wellness",
  new AppointmentTemplate(
    "Annual wellness exam", 30, 10,
    [{ channel: "email", hoursBefore: 168 }, { channel: "sms", hoursBefore: 24 }],
    { roomFeatures: new Set(["exam-table"]), staff: ["veterinarian", "technician"] },
    ["Vaccination history", "Current medications"],
    Object.freeze({ baseCents: 8_500, perExtraQuarterHourCents: 2_000 }),
  ),
);

// Clinics derive their own prototypes from the chain-wide one.
const seniorWellness = registry.create("wellness");
seniorWellness.name = "Senior wellness exam";
seniorWellness.durationMinutes = 45;
seniorWellness.intakeChecklist.push("Bloodwork consent");
registry.register("wellness-senior", seniorWellness);
```

预约时克隆一个原型并定制副本。由于 `clone()` 复制了数组，修改不可能泄漏回模板。

```typescript
const booking = registry.create("wellness");
booking.reminders = booking.reminders.filter((r) => r.channel !== "sms"); // owner opted out
booking.durationMinutes = 60; // anxious patient, longer slot

const next = registry.create("wellness");
console.log(booking.reminders.length, next.reminders.length); // 1 2
console.log(booking.priceCents(), next.priceCents()); // 12500 8500
console.log(registry.create("wellness-senior").intakeChecklist.length); // 3
```

为什么不用 `structuredClone`？内置的 [structuredClone](https://developer.mozilla.org/en-US/docs/Web/API/structuredClone) 能正确地深复制普通数据、`Map`、`Set` 和 `Date`，因此在 `clone()` 方法内部处理纯数据字段时是个好工具。但它不保留类的身份：`structuredClone(template) instanceof AppointmentTemplate` 的结果是 `false`，而 `priceCents` 这样的方法也会消失。它遇到函数时还会抛出异常，并且会深复制一切，包括你本想共享的不可变对象。显式的 `clone()` 让这些决定保持可见。

## 何时使用

- 对象的种类在运行时由用户或配置定义，而你想在不为每个种类建一个类的情况下创建更多这样的对象。
- 从头创建一个对象代价高昂（数据库查询、解析、网络调用、繁重的计算），而复制很廉价。
- 新对象通常一开始是模板的近似副本，只在少数字段上有所不同：文档模板、游戏实体、测试夹具、默认设置。
- 你想避免一个平行的工厂类继承体系；原型注册表用数据取代了它。
- 客户端代码必须为它不知道具体类的对象生成副本。

## 何时不使用

- 对象构造起来既廉价又简单。构造函数、工厂函数或对象展开语法更加清晰。
- 对象持有无法被有意义地复制的资源：打开的套接字、文件句柄、锁、数据库事务。
- 对象图中有环或共享引用，很难正确复制，而一旦出错又不会有任何提示。
- 对象是不可变的。你永远不需要复制它们；共享它们即可，并用“with”方法创建修改后的版本（参见[不可变对象](../不可变对象/)）。
- 你需要随时间保存和恢复一个对象的状态。那是[备忘录模式](../备忘录模式/)，即使它在底层使用了复制。
- 你想要的是一个可复用实例的池。副本是新对象，而不是回收再利用的对象。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新种类的对象是数据，而不是类 | 每个类都必须正确实现 `clone()`，并且每增加一个字段都要更新它 |
| 代价高昂的配置只发生一次 | 深复制与浅复制很容易搞错，而缺陷会在远离原因的地方暴露出来 |
| 客户端复制对象时无需知道它们的具体类 | 环和共享引用让复制变得复杂 |
| 不再需要平行的工厂继承体系 | 标识字段（ID、时间戳、版本号）必须手动重置 |
| 副本可以自由定制，而不影响模板 | 注册表中的可变原型可能被意外修改，从而污染之后的每一个副本 |

核心矛盾在于复制的便利与正确之间。原型模式把对象创建变成一次廉价的操作，但它依赖于每个 `clone()` 实现都确切地知道哪些状态要复制、哪些要共享。你的对象在构造上越安全（不可变的部分被共享，可变的部分少而明显），这个模式就工作得越好。当对象的大部分是不可变的时候，克隆就简化为复制少数几个字段，风险也基本消失了。

## 实现要点

- **为独立性编写测试。** 克隆，修改副本的每一个可变字段，然后断言原对象没有改变。这能捕获经典的共享数组缺陷。
- **让注册表具有防御性。** 像示例那样，在存入和取出时都进行克隆，这样无论是注册的代码还是客户端，都无法修改保存的原型。
- **重置标识。** 如果对象有 ID、创建时间戳或版本号，克隆体应当得到新的值，或者干脆没有值。复制 ID 会造成两个对象都声称自己是同一条记录。
- **共享不可变的部分。** 冻结共享的配置（如上面的 `pricing`），让共享在构造上就是安全的。这正是原型模式与[写时复制](../写时复制/)的交汇之处：在有人需要修改之前一直共享。
- **子类必须重写 `clone()`。** 继承了父类 `clone()` 的子类会返回一个父类实例。使用多态的 `this` 类型或抽象方法，让编译器能注意到这一点。
- **语言辅助工具。** Java 的 `Cloneable` 和 `Object.clone()` 被普遍认为是有缺陷的设计（Bloch 为此专门写了一条）；人们更倾向于使用复制构造函数或显式的 `copy()` 方法。在 JavaScript 中，`structuredClone` 适合处理纯数据。避免通过 JSON 往返转换：它会丢失 `Date`、`Map`、`Set` 和 `undefined`。
- **基于原型的工厂。** [抽象工厂模式](../抽象工厂模式/)可以实现为一组原型，每种产品一个，在被请求时克隆；于是配置工厂就意味着注册不同的原型。

## 已知应用

- JavaScript 的 `structuredClone` 和 `Object.create` 在语言层面支持复制和基于原型的对象创建；这门语言的对象模型源自 Self，后者开创了通过克隆来创建对象的做法。
- Java 的 `Object.clone()` 和 `Cloneable` 标记接口是该平台内置的这一模式版本。
- Unity 的 `Object.Instantiate` 克隆在编辑器中配置好的“预制件”游戏对象；Godot 的 `Node.duplicate()` 对场景节点做同样的事。
- 办公套件和文档工具通过复制模板文件来创建新文档，而不是从头构建它们。
- 《设计模式》一书中起启发作用的例子是一个乐谱编辑器，它的调色板工具通过克隆原型来创建音符和五线谱。

## 相关模式

- [抽象工厂模式](../抽象工厂模式/)：可以存储原型并克隆它们，而不是为每个产品族建一个子类。
- [工厂方法模式](../工厂方法模式/)：通过子类化来创建；原型模式通过复制来创建，不需要每种产品一个子类。
- [生成器模式](../生成器模式/)：分步骤构造一个对象；原型模式从一个完成的对象出发，然后修改它。
- [备忘录模式](../备忘录模式/)：同样复制状态，但目的是以后恢复对象，而不是创建新对象。
- [享元模式](../享元模式/)：在许多使用者之间共享一个实例；原型模式则创建许多彼此独立的实例。
- [写时复制](../写时复制/)：把复制推迟到修改发生时，是在 `clone()` 内部很有用的技术。
- [不可变对象](../不可变对象/)：不可变的部分可以被克隆体安全地共享，而完全不可变的对象根本不需要克隆。
- [注册表](../注册表/)：已命名原型通常的存放之处。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。原型模式最初的目录条目。
- Joshua Bloch，*Effective Java*，第 3 版，Addison-Wesley，2018 年。第 13 条，“Override clone judiciously”（谨慎地覆盖 clone），讨论 Java 克隆机制的陷阱。
- David Ungar 和 Randall B. Smith，“Self: The Power of Simplicity”，OOPSLA '87 会议论文集，ACM，1987 年。这门语言让克隆成为创建对象的主要方式。
- Mozilla，“structuredClone() global function”，MDN Web Docs。<https://developer.mozilla.org/en-US/docs/Web/API/structuredClone>
- Mozilla，“Inheritance and the prototype chain”，MDN Web Docs。<https://developer.mozilla.org/en-US/docs/Web/JavaScript/Inheritance_and_the_prototype_chain>
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。原型模式出现在介绍其余模式的附录中。
- Refactoring.Guru，“Prototype”。<https://refactoring.guru/design-patterns/prototype>
- Wikipedia，“Prototype pattern”。<https://en.wikipedia.org/wiki/Prototype_pattern>
