---
title: 享元模式
slug: 享元模式
category: object-oriented-design
kind: pattern
summary: 把在各处都相同的状态保存在一个不可变对象内部，把各不相同的状态从外部传入，从而让许多用途共享这同一个对象。
aliases: []
tags:
  - gof
  - structural
  - performance
  - memory
related:
  - 对象池模式
  - 不可变对象
  - 值对象
  - 单例模式
  - 组合模式
  - 记忆化
  - 标识映射
  - 工厂方法模式
---
# 享元模式

## 概要

当程序需要数量非常庞大的相似对象时，享元模式可以减少内存使用。你把每个对象的状态拆分为*内部*状态和*外部*状态：内部状态在许多对象之间完全相同，可以共享；外部状态则是每一次使用所独有的。一个共享的、不可变的享元持有内部部分；调用者保存外部部分，并在调用享元时把它传进去。一个工厂确保每一个不同的享元只被创建一次。

## 意图

运用共享技术有效地支持大量细粒度的对象。对象是细粒度的（座位、字符、地图图块、粒子），数量是庞大的（数万到数百万），而共享之所以安全，是因为共享的部分永远不会改变。

## 问题

你的票务网站为一座有 60,000 个座位的体育场展示可交互的座位图。第一个版本为每个座位创建一个 `Seat` 对象，每个对象都携带绘制和定价所需的一切：区域名称、档位标签、价格、填充色、轮廓色、图标路径、无障碍设施，以及一段退款政策文本，此外还有它自己的排号、座号、位置和状态。

在桌面浏览器上，它反应迟缓。在中端手机上，大型开售期间标签页会因为占用内存过多而被系统杀掉，而那恰恰是最要紧的时候。一份堆快照揭示了问题所在：每个座位都持有自己的一份字符串和数组副本，而这些内容对成千上万个座位来说完全相同。不同种类的座位只有大约十几种（包厢、下层看台、上层看台、无障碍座位、陪同座位、视线受限座位），页面却保存了它们的描述的 60,000 份副本。滚动时的垃圾回收停顿让座位图卡顿不已。

每个座位真正不同的数据很少：位置、排号、座号、它属于哪种座位，以及是否可售。其余的一切都是共享的，但对象模型并不知道这一点。

## 背景与制约因素

- **对象数量庞大。** 数万甚至更多的实例，而且常常是一次性创建的。
- **大部分状态是重复的。** 每个对象的很大一部分在许多实例之间完全相同。
- **重复的状态可以做成不可变的。** 如果共享的状态会改变，变化就会泄漏给每一个使用者。
- **独有的状态可以存放在别处。** 调用者可以计算或保存那些各不相同的部分，并把它们传进来。
- **对象标识无关紧要。** 代码并不依赖于每个座位都是一个拥有自己 `===` 标识的独立对象。
- **清晰度是有代价的。** 拆分状态、并在每次调用时传入外部数据，会让代码不如“每个事物一个普通对象”那样直观。

## 解决方案

找出许多对象共享的内部状态，把它移到一个不可变的享元类中。从这个类中去掉外部状态，并为享元的方法增加接收外部状态的参数。让所有的创建都经过一个享元工厂，它按照内部状态的键来缓存实例，于是两次请求同一种类会返回同一个对象。客户端以紧凑的方式（常常是数组）保存外部状态，同时保存对享元的引用或索引。

参与者包括：

- **享元（Flyweight）**：其操作接受外部状态的接口，例如 `SeatType.draw(surface, x, y, status)`。
- **具体享元（Concrete flyweight）**：持有内部状态的不可变对象，例如代表“下层看台，无障碍”的一个 `SeatType`。
- **享元工厂（Flyweight factory）**：按键创建和缓存享元，这里是 `SeatTypeRegistry`。客户端从不直接调用构造函数。
- **客户端（Client）**：保存外部状态（排号、座号、位置、状态）和享元引用，并在每次调用时提供外部状态。这里是 `SeatMap`。

由于享元是共享的，它们必须是[不可变对象](../不可变对象/)。这是唯一一条不能变通的规则。

同样的“每个不同的值只保留一份副本”的思想，也以其他名字出现：针对字符串的[字符串驻留](https://en.wikipedia.org/wiki/String_interning)，以及函数式语言中针对数据结构的[哈希构造](https://en.wikipedia.org/wiki/Hash_consing)（hash consing）。

## 结构

```mermaid
classDiagram
    class SeatMap {
        -xs: Float32Array
        -ys: Float32Array
        -typeIndex: Uint8Array
        -status: Uint8Array
        +render(surface)
        +quote(seatIds) number
    }
    class SeatTypeRegistry {
        -cache: Map~string, SeatType~
        +get(spec) SeatType
    }
    class SeatType {
        +tier: string
        +priceCents: number
        +fill: string
        +features: string[]
        +draw(surface, x, y, status)
        +label(section, row, seatNumber) string
    }
    SeatMap --> SeatTypeRegistry : asks for
    SeatTypeRegistry o--> "many" SeatType : caches
    SeatMap ..> SeatType : passes extrinsic state
```

`SeatMap` 把 60,000 个座位保存为若干个存放外部状态的平行类型化数组，外加一张只有少数几个 `SeatType` 享元的小表。要绘制第 *i* 个座位时，它按索引查找享元，并以这个座位的位置和状态调用 `draw`。注册表保证相同的规格会得到同一个 `SeatType` 实例。

## 示例

享元只持有内部状态，并且被冻结，这样就不会有任何东西意外地修改它：

```typescript
interface Surface {
  fillCircle(x: number, y: number, radius: number, color: string): void;
  strokeCircle(x: number, y: number, radius: number, color: string): void;
}

enum SeatStatus { Available = 0, Held = 1, Sold = 2 }

interface SeatTypeSpec {
  tier: "club" | "lower" | "upper";
  priceCents: number;
  accessible: boolean;
  restrictedView: boolean;
}

class SeatType {
  readonly fill: string;
  readonly features: readonly string[];

  constructor(readonly tier: SeatTypeSpec["tier"], readonly priceCents: number, accessible: boolean, restrictedView: boolean) {
    this.fill = { club: "#7c3aed", lower: "#2563eb", upper: "#0891b2" }[tier];
    this.features = Object.freeze([
      ...(accessible ? ["wheelchair space", "companion seat adjacent"] : []),
      ...(restrictedView ? ["restricted view"] : []),
    ]);
    Object.freeze(this);
  }

  draw(surface: Surface, x: number, y: number, status: SeatStatus): void {
    const color = status === SeatStatus.Available ? this.fill : "#9ca3af";
    surface.fillCircle(x, y, 4, color);
    if (this.features.length > 0) surface.strokeCircle(x, y, 5, "#f59e0b");
  }

  label(section: string, row: number, seatNumber: number): string {
    const price = (this.priceCents / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
    const extras = this.features.length ? `, ${this.features.join(", ")}` : "";
    return `Section ${section}, row ${row}, seat ${seatNumber}: ${price}${extras}`;
  }
}

class SeatTypeRegistry {
  private readonly cache = new Map<string, SeatType>();
  private readonly list: SeatType[] = [];

  /** Returns the shared instance and its small integer index. */
  get(spec: SeatTypeSpec): { type: SeatType; index: number } {
    const key = `${spec.tier}|${spec.priceCents}|${spec.accessible}|${spec.restrictedView}`;
    let type = this.cache.get(key);
    if (!type) {
      if (this.list.length === 255) throw new RangeError("too many seat types for a Uint8Array index");
      type = new SeatType(spec.tier, spec.priceCents, spec.accessible, spec.restrictedView);
      this.cache.set(key, type);
      this.list.push(type);
    }
    return { type, index: this.list.indexOf(type) };
  }

  byIndex(index: number): SeatType {
    const type = this.list[index];
    if (!type) throw new RangeError(`unknown seat type ${index}`);
    return type;
  }

  get size() { return this.list.length; }
}
```

客户端以紧凑的方式保存外部状态。类型化数组把 60,000 个座位保存在几块连续的缓冲区中，而不是 60,000 个堆对象：

```typescript
interface SeatRecord { section: string; row: number; seat: number; x: number; y: number; spec: SeatTypeSpec }

class SeatMap {
  private readonly xs: Float32Array;
  private readonly ys: Float32Array;
  private readonly rows: Uint16Array;
  private readonly numbers: Uint16Array;
  private readonly typeIndex: Uint8Array;
  private readonly status: Uint8Array;
  private readonly sectionIndex: Uint16Array;
  private readonly sectionNames: string[] = []; // each distinct name stored once (interned)

  constructor(records: readonly SeatRecord[], private readonly types: SeatTypeRegistry) {
    const n = records.length;
    this.xs = new Float32Array(n);
    this.ys = new Float32Array(n);
    this.rows = new Uint16Array(n);
    this.numbers = new Uint16Array(n);
    this.typeIndex = new Uint8Array(n);
    this.status = new Uint8Array(n); // all Available
    this.sectionIndex = new Uint16Array(n);
    const sectionIds = new Map<string, number>();
    records.forEach((r, i) => {
      this.xs[i] = r.x;
      this.ys[i] = r.y;
      this.rows[i] = r.row;
      this.numbers[i] = r.seat;
      let sectionId = sectionIds.get(r.section);
      if (sectionId === undefined) {
        sectionId = this.sectionNames.push(r.section) - 1;
        sectionIds.set(r.section, sectionId);
      }
      this.sectionIndex[i] = sectionId;
      this.typeIndex[i] = types.get(r.spec).index;
    });
  }

  render(surface: Surface): void {
    for (let i = 0; i < this.xs.length; i++) {
      this.types.byIndex(this.typeIndex[i]!).draw(surface, this.xs[i]!, this.ys[i]!, this.status[i]! as SeatStatus);
    }
  }

  markSold(seatId: number): void { this.status[seatId] = SeatStatus.Sold; }

  tooltip(seatId: number): string {
    return this.types.byIndex(this.typeIndex[seatId]!).label(this.sectionNames[this.sectionIndex[seatId]!]!, this.rows[seatId]!, this.numbers[seatId]!);
  }

  quote(seatIds: readonly number[]): number {
    return seatIds.reduce((sum, id) => sum + this.types.byIndex(this.typeIndex[id]!).priceCents, 0);
  }
}
```

用法：加载一次场馆数据，然后进行渲染和定价，而不必为每个座位分配内存。

```typescript
const registry = new SeatTypeRegistry();

function* generateVenue(): Generator<SeatRecord> {
  for (let section = 101; section <= 140; section++) {
    for (let row = 1; row <= 30; row++) {
      for (let seat = 1; seat <= 50; seat++) {
        yield {
          section: String(section),
          row,
          seat,
          x: (section - 101) * 260 + seat * 5,
          y: row * 9,
          spec: { tier: row <= 10 ? "lower" : "upper", priceCents: row <= 10 ? 14_500 : 6_500, accessible: row === 1 && seat <= 4, restrictedView: seat > 47 },
        };
      }
    }
  }
}

const map = new SeatMap([...generateVenue()], registry);
console.log(registry.size); // a handful of shared SeatTypes for 60,000 seats
map.markSold(12);
console.log(map.tooltip(0)); // "Section 101, row 1, seat 1: $145.00, wheelchair space, companion seat adjacent"
console.log(map.quote([200, 201]));
```

座位类型只创建一次，并由每一个与之匹配的座位共享。渲染时不会为每个座位分配任何内存，这也消除了滚动时的大部分垃圾回收压力。

## 何时使用

- 你需要非常多的对象（数万甚至更多），而内存或垃圾回收是一个经过测量的问题，而不是猜测。
- 每个对象的大部分状态都可以做成外部的，只留下少数几种不同的内部状态组合。
- 共享的状态可以是不可变的。
- 你的代码对于这些细粒度对象并不依赖对象标识。
- 典型的领域：文本排版中的字形、地图和游戏中的图块与精灵、场馆座位图中的座位、电子表格中的单元格、粒子，以及装箱整数或驻留字符串这类被缓存的小值。

## 何时不使用

- 对象的数量不多。在现代运行时中，几千个普通对象很少会成为问题，而拆分状态会让代码更难阅读。
- 内部状态实际上并没有被共享：如果几乎每个对象都有独一无二的组合，工厂缓存只会增加开销。
- 共享的状态必须按对象各自改变。可变的共享状态是缺陷工厂；给每个对象一份自己的副本。
- 你需要让昂贵的对象每次被一个客户端复用（数据库连接、缓冲区）。那是[对象池模式](../对象池模式/)：池中的对象被独占地借出，可以持有可变状态，而享元是被同时共享的，必须是不可变的。
- 你需要每个数据库行对应一个规范对象，让更新在各处都可见。那是[标识映射](../标识映射/)，它关注的是一致性而不是内存。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 当共享程度很高时，大幅减少内存和分配 | 代码不那么直接：状态被拆分并四处传递 |
| 对象更少，意味着垃圾回收的工作更少 | 调用者必须正确地保存和提供外部状态 |
| 共享的不可变对象在构造上就是线程安全的 | 额外的查找和参数会在每次操作中消耗一些 CPU |
| 对共享表现形式的修改（某个档位的颜色）会一次性更新所有使用之处 | 如果不控制键，工厂缓存可能会无限增长 |
| 鼓励以紧凑的、面向数据的方式存储每个条目的状态 | 失去了对单个条目基于标识和 `instanceof` 风格的推理 |

核心矛盾在于内存与清晰度之间。每个条目一个普通对象，是最容易阅读和调试的模型；享元模式用它换来了这样一种模型：一个“条目”部分是数组中的一个索引，部分是一个共享对象。在剖析器显示出这种代价时再做这笔交易，让享元保持小巧并被冻结，并把这种拆分隐藏在一个客户端类（如 `SeatMap`）的后面，让应用的其余部分仍然看到简单的操作。

## 实现要点

- **先测量。** 用堆快照或分配剖析来确认重复的状态占据主导地位。许多被感知到的内存问题其实是泄漏，而不是重复。
- **冻结享元。** 在 TypeScript 中，`readonly` 字段在编译时防止意外写入，而 `Object.freeze` 在运行时强制执行这一点。一个带有可变字段的享元，就是一个伪装起来的共享全局变量。
- **控制键空间。** 只用内部字段来构建缓存键，并且当键来自用户输入时要限制缓存的大小。基于 `WeakRef` 的缓存可以让不再使用的享元被回收。
- **把外部状态存储为数据。** 平行的类型化数组（“数组的结构体”）是天然的选择，并且对 CPU 缓存很友好。这正是享元模式与面向数据设计的交汇之处。
- **与组合模式结合时要小心。** 在由共享叶子构成的[组合模式](../组合模式/)结构中，叶子无法保存它的父节点或位置，因为它有许多个父节点。应当在遍历时把这些上下文向下传递。
- **用工厂，而不是构造函数。** 把构造函数设为私有或模块内部可见，让所有的创建都经过工厂；否则重复的对象又会悄悄回来。参见[工厂方法模式](../工厂方法模式/)。
- **享元不是单例。** [单例模式](../单例模式/)让一个类恰好只有一个实例；享元工厂为每个不同的键保留一个实例，每个类可能有许多个。
- **与值对象和记忆化相关。** 享元通常是恰好被共享的[值对象](../值对象/)。享元工厂看起来就像是对构造函数的[记忆化](../记忆化/)，但它的目标是共享内存，而不是节省计算。

## 已知应用

- 字符串驻留：Java 的 `String.intern()`、Java 虚拟机中的字符串字面量，以及许多语言运行时中的标识符，都为每个不同的字符串共享一份副本。
- Java 的 `Integer.valueOf` 至少会缓存 -128 到 127 范围内的装箱值，所以相等的小整数共享同一个对象。CPython 对小整数也做同样的事。
- Paul Calder 和 Mark Linton 在 InterViews 工具包中关于字形的工作，《设计模式》一书把它作为这个模式的起源：文档中的每个字符都是一个共享的字形对象，由它的上下文来定位。
- Swing 的 `JTable` 用一个单元格渲染器组件来绘制每一个单元格，在每次调用时传入该单元格的值和位置。
- 游戏引擎和地图渲染器让许多放置位置共享同一个图块或精灵定义；GPU 实例化渲染把同样的思想应用于几何体。

## 相关模式

- [对象池模式](../对象池模式/)：通过一次借出一个的方式复用对象；享元同时被许多使用者共享，并且是不可变的。
- [不可变对象](../不可变对象/)：安全共享的前提条件。
- [值对象](../值对象/)：享元通常是加上了共享机制的值对象。
- [单例模式](../单例模式/)：每个类一个实例；享元工厂每个键保留一个实例。
- [组合模式](../组合模式/)：享元经常以共享叶子的形式出现在大型组合结构中。
- [记忆化](../记忆化/)：缓存计算的结果；享元工厂缓存实例，以便共享它们。
- [标识映射](../标识映射/)：每个数据库标识对应一个对象，为的是一致性，而不是节省内存。
- [工厂方法模式](../工厂方法模式/)：让创建经过享元缓存的常用方式。

## 参考文献与延伸阅读

- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。享元模式最初的目录条目，以文档编辑器中的字形为例。
- Paul R. Calder 和 Mark A. Linton，“Glyphs: Flyweight Objects for User Interfaces”，*Proceedings of the 3rd Annual ACM SIGGRAPH Symposium on User Interface Software and Technology (UIST)*，1990 年。
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。享元模式出现在介绍其余模式的附录中。
- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年。“Flyweight”一章把这个模式应用于地形图块和森林。<https://gameprogrammingpatterns.com/flyweight.html>
- Oracle，Java SE API 文档中关于 `Integer.valueOf(int)` 的说明。<https://docs.oracle.com/en/java/javase/21/docs/api/java.base/java/lang/Integer.html>
- Refactoring.Guru，“Flyweight”。<https://refactoring.guru/design-patterns/flyweight>
- Wikipedia，“Flyweight pattern”。<https://en.wikipedia.org/wiki/Flyweight_pattern>
