---
title: 混入
slug: 混入
category: object-oriented-design
kind: pattern
summary: 把一块可复用的行为打包成一个以其超类为参数的类，使你可以把它加到许多互不相关的类上，而不需要一棵很深的继承树。
aliases:
  - 混入类
  - 抽象子类
  - Mix-in
  - Abstract subclass
tags:
  - inheritance
  - code-reuse
  - composition
  - typescript
related:
  - 组合优于继承
  - 装饰器模式
  - 委托
  - 模板方法模式
  - 高阶组件
  - 里氏替换原则
  - 扩展对象模式
  - 被拒绝的遗赠
---
# 混入

## 概要

混入是一个类的片段：一组字段和方法，只编写一次，然后与许多不同的基类组合。在 TypeScript 和 JavaScript 中，混入通常是一个函数，它接受一个类，并返回该类的一个带有额外行为的子类。混入让你可以在互不相关的类之间共享时间戳、软删除或事件记录之类的横切能力，而不必把它们硬塞进同一个高大的层次结构中。

## 别名

混入类（Mix-in），以及抽象子类（abstract subclass），后者是 Gilad Bracha 和 William Cook 对一种超类保持开放的子类定义所使用的术语。对这个思想提供一等支持的语言用其他名字来称呼它：Ruby 的模块、Dart 的 `mixin` 声明，以及通过[多重继承](https://en.wikipedia.org/wiki/Multiple_inheritance)组合的 Python 混入类。

## 意图

独立于任何特定的超类来定义一个可复用的行为增量，并把它应用到任何需要它的类上，从而产生一些新的类，其行为是基类与各个混入的组合。Bracha 和 Cook 1990 年的论文“Mixin-based Inheritance”表明，这一种机制就能表达 Smalltalk、Beta 和 CLOS 的继承风格。这个名字本身来自 MIT 的 [Flavors](https://en.wikipedia.org/wiki/Flavors_(programming_language)) 系统，它得名于加进冰淇淋里的配料（糖果、坚果）。

## 问题

设想一个订单管理系统的领域层。它有 `Order`、`Invoice`、`Customer` 和 `Shipment` 这几个类。有好几项能力横切它们：

- 大多数实体都需要 `createdAt` 和 `updatedAt` 时间戳，并在每次变更时更新。
- 出于审计的原因，发票和顾客必须被软删除，而不是被移除。
- 订单和发票使用乐观并发控制，所以它们携带一个在保存时检查的版本号。
- 订单、发票和发货单为发件箱记录领域事件。

第一个想法是一个包办这四项的基类 `Entity`。现在 `Customer` 继承了一个它从来不用的版本号，而 `Shipment` 继承了它绝不能支持的软删除，这就是[被拒绝的遗赠](../被拒绝的遗赠/)坏味道。第二个想法是一条链：`TimestampedEntity`，然后 `SoftDeletableEntity extends TimestampedEntity`，然后 `VersionedEntity extends SoftDeletableEntity`。在 `Shipment` 需要版本控制却不需要软删除之前，这是可行的，然后这条链的顺序突然对某个类来说就不对了。

把代码复制到每个类中是第三个想法，它的结局是 `touch()` 有四个略有不同的实现，其中一个在恢复时忘了更新 `updatedAt`。你希望每项能力只写一次，并且能够按类自由组合，同时编译器仍然知道每个类能做什么。

## 背景与制约因素

- **各项能力是正交的。** 时间戳、软删除、版本控制和事件记录彼此互不依赖，并适用于不同的类子集。
- **单继承是一件紧身衣。** TypeScript、Java 和 C# 只允许一个超类，所以一个层次结构无法表达每一种组合。
- **这些能力需要访问 `this`。** 它们读写实体自身的字段，并且必须能作为方法调用，所以普通的辅助函数会显得别扭。
- **类型应当保持精确。** 组合之后，`invoice.softDelete()` 应当能通过类型检查，而 `shipment.softDelete()` 不应当。
- **组合顺序可能很重要。** 当两项能力覆盖同一个方法时，结果取决于哪一个最后被应用。
- **隐藏的耦合是一种已知的危险。** 悄悄依赖彼此字段或方法名的混入，会变得难以修改。

## 解决方案

把每项能力写成一个从基类到子类的函数，由这个子类增加该能力。依次应用这些函数来构建具体的类。因为超类是一个参数，所以同一个混入可以叠在任何基类之上，而由此产生的[原型链](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide/Inheritance_and_the_prototype_chain)是一条普通的线性链。

参与者包括：

- **基类（Base class）**：被扩展的类，提供核心的领域行为。
- **混入（Mixin）**：一个增加字段和方法的函数 `(Base) => class extends Base { ... }`。它可以声明一个约束，说明基类必须提供什么。
- **混合类（Mixed class）**：把一个或多个混入应用到一个基类上得到的结果。客户端像使用任何其他类一样使用它。
- **客户端（Client）**：使用混合类的代码，常常通过一个描述某一项能力的接口来使用它。

混入与[装饰器模式](../装饰器模式/)的区别在于组合的时间和地点。装饰器在运行时包装一个对象，并把调用转发给它；混入在定义时构建一个新类，这个类的每个实例都具有那种行为。它与[委托](../委托/)的区别在于，行为成了对象本身的一部分，而不是住在一个由对象转发调用的辅助对象中。许多团队把混入看作是在完全的[组合优于继承](../组合优于继承/)与经典继承之间的折中：你仍然在继承，但继承的是你按类挑选的、小而专注的部件。

## 结构

```mermaid
classDiagram
    class AggregateRoot {
        +id: string
    }
    class Timestamped {
        <<mixin>>
        +createdAt: Date
        +updatedAt: Date
        +touch()
    }
    class SoftDeletable {
        <<mixin>>
        +deletedAt: Date or null
        +softDelete()
        +restore()
    }
    class Versioned {
        <<mixin>>
        +version: number
        +assertVersion(expected)
    }
    class Invoice
    AggregateRoot <|-- Timestamped : applied to
    Timestamped <|-- SoftDeletable : applied to
    SoftDeletable <|-- Versioned : applied to
    Versioned <|-- Invoice
```

每个混入都被画成一个类，因为一旦被应用，它就是一个类：`Versioned(SoftDeletable(Timestamped(AggregateRoot)))` 会在 `AggregateRoot` 之上产生一条由三个匿名子类组成的链，而 `Invoice` 扩展了这条链的顶端。另一个类，比如 `Shipment`，可以只应用 `Timestamped` 和 `Versioned`，从而得到一条由同样的混入定义构建出来的、不同的、更短的链。

## 示例

TypeScript 直接支持这种风格：一个类表达式可以扩展一个构造函数类型的值。混入的构造函数类型必须使用一个 `any[]` 的剩余参数；这是语言对混入类的要求，而不是马虎。

```typescript
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Constructor<T = object> = new (...args: any[]) => T;

function Timestamped<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    createdAt = new Date();
    updatedAt = new Date();

    touch(): void {
      this.updatedAt = new Date();
    }
  };
}

// A constrained mixin: it only applies to bases that already have touch().
function SoftDeletable<TBase extends Constructor<{ touch(): void }>>(Base: TBase) {
  return class extends Base {
    deletedAt: Date | null = null;

    get isDeleted(): boolean {
      return this.deletedAt !== null;
    }

    softDelete(): void {
      if (this.deletedAt) return;
      this.deletedAt = new Date();
      this.touch();
    }

    restore(): void {
      this.deletedAt = null;
      this.touch();
    }
  };
}

function Versioned<TBase extends Constructor>(Base: TBase) {
  return class extends Base {
    version = 1;

    assertVersion(expected: number): void {
      if (expected !== this.version) {
        throw new Error(`Stale write: expected version ${expected}, found ${this.version}`);
      }
    }

    bumpVersion(): void {
      this.version += 1;
    }
  };
}
```

领域类只挑选它们需要的东西。基类承载着对每个聚合都成立的东西：

```typescript
class AggregateRoot {
  constructor(readonly id: string) {}
}

class Invoice extends Versioned(SoftDeletable(Timestamped(AggregateRoot))) {
  #lines: { sku: string; amountCents: number }[] = [];

  constructor(id: string, readonly customerId: string) {
    super(id);
  }

  addLine(sku: string, amountCents: number, expectedVersion: number): void {
    this.assertVersion(expectedVersion);
    if (this.isDeleted) throw new Error(`Invoice ${this.id} is deleted`);
    this.#lines.push({ sku, amountCents });
    this.bumpVersion();
    this.touch();
  }

  get totalCents(): number {
    return this.#lines.reduce((sum, l) => sum + l.amountCents, 0);
  }
}

class Shipment extends Versioned(Timestamped(AggregateRoot)) {
  constructor(id: string, readonly carrier: string) {
    super(id);
  }
}

const invoice = new Invoice("inv-2041", "cust-77");
invoice.addLine("KETTLE-01", 4_999, 1);
invoice.softDelete();
console.log(invoice.totalCents, invoice.version, invoice.isDeleted); // 4999 2 true

const shipment = new Shipment("shp-9", "ground");
// shipment.softDelete(); // compile error: Property 'softDelete' does not exist
```

关心某一项能力的客户端可以按类型依赖它，而不必知道具体的类。`InstanceType<ReturnType<typeof SoftDeletable>>` 写起来很笨拙，所以一个小小的具名接口读起来更好：

```typescript
interface SoftDeletableEntity {
  readonly id: string;
  readonly isDeleted: boolean;
  softDelete(): void;
}

function purgeRequest(entities: SoftDeletableEntity[]): string[] {
  for (const e of entities) e.softDelete();
  return entities.map((e) => e.id);
}

purgeRequest([invoice]); // OK, Invoice is structurally a SoftDeletableEntity
```

注意 `SoftDeletable` 上的约束：把它直接应用到 `AggregateRoot` 上无法通过编译，因为 `AggregateRoot` 没有 `touch()`。这个约束把混入之间一个隐藏的依赖，变成了一个经过检查的依赖。

## 何时使用

- 好几个互不相关的类需要同一项小而自成一体的能力，而一个共同的基类会把它强加给不应拥有它的类。
- 这项能力需要住在对象上，能够访问 `this`，因为调用者把它当作方法来调用，或者框架把它当作属性来检查。
- 你希望按类以不同的子集组合各项能力，而单一的继承链无法表达这一点。
- 你的语言或框架对混入或 trait 提供一等支持（Ruby、Scala、Dart、Python），所以团队熟悉这种惯用法。
- 你在构建一个框架或库，让用户根据有文档说明的能力来组合基类。

## 何时不使用

- 这种行为可以是一个由类持有并调用的独立对象。[委托](../委托/)或普通的组合更容易测试和推理，并能让类的公开表面更小。
- 混入依赖于彼此的字段，或者覆盖同样的方法。隐藏的耦合和依赖于顺序的行为，正是让 React 放弃混入、转而采用其他方法的原因。
- 你需要在运行时为单个对象增加行为。那是[装饰器模式](../装饰器模式/)。
- 在 React 组件中，优先使用 hooks 或[高阶组件](../高阶组件/)；React 团队自己就记录了混入在规模化时为什么会引发问题。
- 一个以实体为参数的函数就够了。如果 `touch(entity)` 就足够了，那么模块函数比类工厂更简单。
- 产生的类通过声明文件跨包边界共享。匿名的混入类会让生成的类型变得复杂，尤其是在带有私有或受保护成员的时候。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每项能力只写一次，并在互不相关的类之间复用 | 行为分散在好几个定义中，所以读一个类意味着还要读它的混入 |
| 类恰好获得它们需要的能力 | 混入之间的名称冲突会按应用顺序被悄无声息地解决 |
| 混入的方法可以完全访问 `this`，并能与框架良好配合 | 原型链变得更长，栈跟踪中会出现匿名类 |
| 编译器追踪每个类拥有哪些能力 | 混入类型的类型签名和错误消息很难读懂 |
| 约束可以让混入之间的依赖变得显式 | 仍然是继承：混入和类共享状态，并可能相互破坏 |

核心矛盾在于便利性与耦合之间。混入仍然是继承，所以它共享基类的状态和命名空间；它修复的是单一层次结构的僵化，而不是继承所带来的紧密耦合。Scala 的 trait 是一个使用同样线性化思想的近亲。把混入用于小而稳定、相互正交、字段很少、名字清晰的能力，而一旦某个混入需要与另一个混入协调，或者长出了复杂的生命周期，就立刻转向组合。Schärli 等人所说的那种 trait（见于 Pharo 和 PHP），通过检测冲突而不是悄悄地解决冲突，处理了其中的一些问题；关于两者的比较，参见 [trait](https://en.wikipedia.org/wiki/Trait_(computer_programming))。

## 实现要点

- **让混入保持小巧和正交。** 一项能力，少数几个成员，除了通过声明的约束之外，对其他混入一无所知。
- **为内部状态加前缀或命名空间。** 两个都带有 `status` 字段的混入会悄无声息地发生冲突。ECMAScript 的私有字段（`#field`）是按类区分的，可以避免这一点，代价是其他混入和子类看不到它们。
- **注意构造函数参数。** `any[]` 剩余参数签名意味着混入无法为基类构造函数的参数指定类型。避免使用带有自己构造函数参数的混入；改为用默认值初始化字段。
- **声明文件的生成有局限。** 在 `declaration: true` 时，由带有私有或受保护成员的混入构建出来的导出类可能会触发错误，因为匿名类表达式无法在 `.d.ts` 文件中描述。让混入的成员保持公开，或者让混合类保持内部使用。
- **应用顺序是设计的一部分。** 如果两个混入覆盖了同一个方法并调用 `super`，最外层的那个会先运行。在文档中说明这个顺序，或者更好的做法是，避免相互重叠的覆盖。
- **TypeScript 手册还描述了一种替代方案。** 它通过把原型成员复制到一个用匹配接口声明的类上（声明合并）来应用混入。它避免了类工厂，却绕过了一些类型检查；对于新代码，优先采用这里展示的工厂风格。
- **在一个最小的基类上测试混入。** 把每个混入应用到一个小小的测试类上，并只验证一次它的行为，而不是在每个实体中重新测试它。

## 已知应用

- Ruby 标准库在 `Enumerable` 和 `Comparable` 模块之上构建集合：一个类定义 `each` 或 `<=>`，包含这个模块，就获得了几十个方法。
- Python 的 `socketserver` 模块提供了 `ThreadingMixIn` 和 `ForkingMixIn`，它们与服务器类组合，以选择一种并发模型。
- Scala 的 trait 和 Dart 的 `mixin` 声明，让混入组合成为一项带有明确线性化规则的语言特性。
- TypeScript 手册把本页所使用的类工厂模式记录为编写混入的推荐方式。
- React 早期的 `createClass` API 支持混入；React 团队后来发表了“Mixins Considered Harmful”，解释了他们所看到的问题以及他们推荐的替代方案。

## 相关模式

- [组合优于继承](../组合优于继承/)：混入缓和了单继承的僵化，但这条原则常常指向委托。
- [装饰器模式](../装饰器模式/)：在运行时通过包装为单个对象增加行为；混入在定义时为一个类的每个实例增加行为。
- [委托](../委托/)：行为住在一个由类转发调用的独立对象中，而不是在类自己的原型链上。
- [模板方法模式](../模板方法模式/)：混入常常调用一个基类必须提供的钩子方法，就像 `SoftDeletable` 调用 `touch()` 那样。
- [高阶组件](../高阶组件/)：类工厂在 React 中的对应物，它包装组件，而不是扩展类。
- [里氏替换原则](../里氏替换原则/)：一个混合类仍然必须遵守其基类的契约，而进行覆盖的混入可能会悄悄地破坏这些契约。
- [扩展对象模式](../扩展对象模式/)：在不改变其类的情况下为一个已有的对象增加接口，而混入改变的是类。
- [被拒绝的遗赠](../被拒绝的遗赠/)：混入有助于避免的坏味道，即一个共享的基类把子类不想要的行为交给了它们。

## 参考文献与延伸阅读

- Gilad Bracha 和 William Cook，“Mixin-based Inheritance”，收录于 *Proceedings of OOPSLA/ECOOP '90*，ACM，1990 年。把混入定义为抽象子类的论文。
- David A. Moon，“Object-Oriented Programming with Flavors”，收录于 *Proceedings of OOPSLA '86*，ACM，1986 年。混入的发源系统。
- TypeScript 手册，“Mixins”。<https://www.typescriptlang.org/docs/handbook/mixins.html>
- Dan Abramov，“Mixins Considered Harmful”，React 博客，2016 年。<https://legacy.reactjs.org/blog/2016/07/13/mixins-considered-harmful.html>
- Dart 文档，“Mixins”。<https://dart.dev/language/mixins>
- Scala 文档，“Class Composition with Mixins”。<https://docs.scala-lang.org/tour/mixin-class-composition.html>
- Python 文档，“socketserver”。<https://docs.python.org/3/library/socketserver.html>
- Wikipedia，“Mixin”。<https://en.wikipedia.org/wiki/Mixin>
