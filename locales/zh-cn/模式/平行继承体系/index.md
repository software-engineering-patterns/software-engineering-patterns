---
title: 平行继承体系
slug: 平行继承体系
category: code-smells
kind: code-smell
summary: 两个相互镜像的类层次结构，于是每当你给其中一个添加一个子类时，你就必须给另一个添加一个对应的子类。
aliases:
  - 平行继承体系
  - 镜像层次结构
  - Mirrored Hierarchies
tags:
  - object-oriented-design
  - inheritance
  - refactoring
  - coupling
related:
  - 霰弹式修改
  - 组合爆炸
  - 桥接模式
  - 访问者模式
  - 抽象工厂模式
  - 搬移函数
  - 搬移字段
  - 组合优于继承
---
# 平行继承体系

## 概要

当两个[类层次结构](https://en.wikipedia.org/wiki/Class_hierarchy)步调一致地增长时，就出现了平行继承体系：每有一个 `ParcelShipment`，就有一个 `ParcelRateCalculator`；每有一个 `FreightShipment`，就有一个 `FreightRateCalculator`。Martin Fowler 和 Kent Beck 在 *Refactoring* 第 1 版（1999 年）中把这种异味列为[霰弹式修改](../霰弹式修改/)的一个特例：一次概念上的修改，即一种新的东西，迫使你同时在好几个层次结构中进行编辑。通常的解药是让一个层次结构引用另一个，然后移动行为，直到其中一个消失。

## 症状

- 在一个层次结构中添加一个子类，总是需要在另一个层次结构中添加一个子类。忘记了的话，会在运行时而不是编译时失败。
- 两个层次结构中的类名共享前缀：`ParcelShipment`、`ParcelLabel`、`ParcelRateCalculator`。Fowler 指出，匹配的前缀是典型的破绽。
- 一个带有 `instanceof` 链或者一个针对类型的 `switch` 的工厂或查找，它把一个层次结构中的每一个类映射到另一个层次结构中它的伙伴。
- 第二个层次结构中的子类把它们的实参向下转型为第一个层次结构中对应的子类，因为它们只能与那一个一起工作。
- 标题为“添加当日送达”的拉取请求，触及了五个目录，并创建了五个带有同样前缀的新文件。
- 一条读作“No rate calculator registered for SameDayShipment”的失败的生产路径。

## 危害

**一个概念被分散在许多地方。** “货运”是一个单一的业务概念，但它的行为住在三个文件中的三个类之中。要理解货运是如何运作的，你必须找到所有这些类，而要修改它，你必须一致地修改所有这些类。

**添加一个变体代价高昂且容易出错。** 一种新的配送方式的成本不是一个类；而是每一个层次结构一个类，再加上每一个映射中的一个条目。正是这种摩擦让团队不愿意恰当地为新的情况建模，于是下一个变体被硬塞进了一个带有标志的现有类之中。

**配对是由约定而不是由编译器来强制执行的。** 没有任何东西能阻止你在没有 `SameDayRateCalculator` 的情况下创建 `SameDayShipment`。工厂的 `default` 分支会抛出异常，而你是在一位客户遇到时才发现的。

**向下转型悄然而至。** 货运的计算器需要货运特有的字段（托盘数量、尾板升降），所以它接收一个一般的 `Shipment` 并对它进行类型转换。每一次转换都是一个让类型系统视而不见的地方。

**重复随之而来。** 共享的逻辑往往会在平行的子类之间被重复，因为层次结构是按类型组织的，而在第二个层次结构中，对于跨越类型的逻辑没有一个自然的家。

## 成因

- **按类型而不是按关注点来分离职责。** 一个团队决定计算运费和打印标签不应该住在货运类之中（常常有很好的理由），然后求助于继承，让它们按货运类型而变化。
- **框架的约定**，要求每一个模型都有一个伴随类，例如每一个实体都有一个序列化器、验证器或视图。
- **避免依赖中的循环。** 货运模块不能依赖于标签打印库，所以标签代码被放进了一个独立的模块之中，而一个独立的层次结构让人感觉是它自然的形态。
- **逐渐的增长。** 第一个平行的类是一次合理的提取。第二个和第三个照搬了它的形态。
- **把继承作为表达变化的默认工具**，而委托或普通的数据本就足够了。参见[组合优于继承](../组合优于继承/)。

## 示例

一个物流服务支持三种配送方式。每一种都有一个货运类、一个运费计算器和一个标签渲染器，通过类型检查连接在一起。

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
}
class ParcelShipment extends Shipment {}
class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
}
class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
}

abstract class RateCalculator { abstract rateCents(s: Shipment): number }
class ParcelRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 599 + Math.ceil(s.weightKg) * 110; }
}
class FreightRateCalculator extends RateCalculator {
  rateCents(s: Shipment) {
    const f = s as FreightShipment; // downcast
    return 12_000 * f.pallets + (f.liftgate ? 7_500 : 0);
  }
}
class InternationalRateCalculator extends RateCalculator {
  rateCents(s: Shipment) { return 2_499 + Math.ceil(s.weightKg) * 450; }
}

abstract class LabelRenderer { abstract render(s: Shipment): string }
class ParcelLabelRenderer extends LabelRenderer { render(s: Shipment) { return `PARCEL ${s.id}`; } }
class FreightLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `FREIGHT ${s.id} x${(s as FreightShipment).pallets} PALLETS`; }
}
class InternationalLabelRenderer extends LabelRenderer {
  render(s: Shipment) { return `INTL ${s.id} TO ${(s as InternationalShipment).destinationCountry}`; }
}

function rateCalculatorFor(s: Shipment): RateCalculator {
  if (s instanceof ParcelShipment) return new ParcelRateCalculator();
  if (s instanceof FreightShipment) return new FreightRateCalculator();
  if (s instanceof InternationalShipment) return new InternationalRateCalculator();
  throw new Error(`No rate calculator for ${s.constructor.name}`);
}
function labelRendererFor(s: Shipment): LabelRenderer {
  if (s instanceof ParcelShipment) return new ParcelLabelRenderer();
  if (s instanceof FreightShipment) return new FreightLabelRenderer();
  if (s instanceof InternationalShipment) return new InternationalLabelRenderer();
  throw new Error(`No label renderer for ${s.constructor.name}`);
}
```

三个层次结构，九个类，两个根据类型进行切换的工厂，以及三次向下转型。注意 `ParcelRateCalculator` 和 `InternationalRateCalculator` 有着同样的形态，只是数字不同；层次结构让人不会注意到这一点，因为每一个都住在一个不同基类的子类之中。添加当日送达意味着四个新的类和两次工厂编辑，而忘记了其中一个也能干净地通过编译。

Fowler 建议的策略是让一个层次结构的实例引用另一个层次结构的实例，然后使用[搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)，直到进行引用的那个层次结构什么也不剩。在这里，计算器和渲染器不持有任何状态，并且只是为了按货运类型改变行为而存在，所以它们的行为被移进了货运类之中，那些特定的字段本来就住在那里：

```typescript
abstract class Shipment {
  constructor(public readonly id: string, public readonly weightKg: number) {}
  abstract rateCents(): number;
  abstract labelText(): string;
}

class ParcelShipment extends Shipment {
  rateCents() { return 599 + Math.ceil(this.weightKg) * 110; }
  labelText() { return `PARCEL ${this.id}`; }
}

class FreightShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly pallets: number, public readonly liftgate: boolean) {
    super(id, weightKg);
  }
  rateCents() { return 12_000 * this.pallets + (this.liftgate ? 7_500 : 0); }
  labelText() { return `FREIGHT ${this.id} x${this.pallets} PALLETS`; }
}

class InternationalShipment extends Shipment {
  constructor(id: string, weightKg: number, public readonly destinationCountry: string) {
    super(id, weightKg);
  }
  rateCents() { return 2_499 + Math.ceil(this.weightKg) * 450; }
  labelText() { return `INTL ${this.id} TO ${this.destinationCountry}`; }
}

// Usage
const batch: Shipment[] = [
  new ParcelShipment("shp_1", 1.4),
  new FreightShipment("shp_2", 640, 2, true),
  new InternationalShipment("shp_3", 3.2, "CA"),
];
for (const s of batch) console.log(s.labelText(), s.rateCents());
```

现在，一种新的配送方式只是一个类，而编译器会拒绝构建它，直到它实现了 `rateCents` 和 `labelText` 两者。类型转换和工厂都消失了。

当行为属于数据时，那一步是正确的。有时它并不属于：标签渲染可能是一个由另一个团队拥有的展示方面的关注点，而把它拉进领域类会混淆层次。在那种情况下，让关注点保持分开，但用某种编译器会检查的东西取代平行的类层次结构。在 TypeScript 中，一个可辨识联合加上一个以辨识字段为键的 `Record` 可以干净利落地做到这一点：

```typescript
type ShipmentData =
  | { kind: "parcel"; id: string; weightKg: number }
  | { kind: "freight"; id: string; weightKg: number; pallets: number; liftgate: boolean }
  | { kind: "international"; id: string; weightKg: number; destinationCountry: string };

type Renderers = { [K in ShipmentData["kind"]]: (s: Extract<ShipmentData, { kind: K }>) => string };

const labelRenderers: Renderers = {
  parcel: (s) => `PARCEL ${s.id}`,
  freight: (s) => `FREIGHT ${s.id} x${s.pallets} PALLETS`,
  international: (s) => `INTL ${s.id} TO ${s.destinationCountry}`,
};

function renderLabel(s: ShipmentData): string {
  // TypeScript cannot correlate s.kind with s here, so one local cast is needed.
  const render = labelRenderers[s.kind] as (x: ShipmentData) => string;
  return render(s);
}

console.log(renderLabel({ kind: "freight", id: "shp_2", weightKg: 640, pallets: 2, liftgate: true }));
```

两个“层次结构”仍然存在，但变成了一个类型和一张表。把 `"same-day"` 添加到联合类型之中，会让 `labelRenderers` 编译失败，直到添加了一个渲染器，而每一个渲染器接收的都是精确的类型，无需向下转型。[访问者模式](../访问者模式/)模式在一个基于类的设计中实现了同样的编译时检查。

你如何在这两种解药之间作出决定？问一问变化的方向。如果新的配送方式经常到来，而新的操作很少到来，就把操作放在货运类上：添加一种类型就是一个类。如果新的操作（报关单、碳排放估算、保险报价）经常到来，而新的类型很少到来，就把操作保持在独立的表或访问者之中：添加一个操作就是一张表。这种权衡被称为[表达式问题](https://en.wikipedia.org/wiki/Expression_problem)，而平行继承体系就是当你同时付出了两个方向的代价、却没有得到任何一方的编译时检查时所得到的东西。

## 有效的重构手法

- [搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)：Fowler 策略中的核心手法，把行为从进行引用的层次结构移进被引用的层次结构，直到前者变空。
- [折叠继承体系](../折叠继承体系/)：当一个层次结构中的子类差别如此之小，以至于一个带有数据的单一类就足够了时。
- [以委托取代子类](../以委托取代子类/)：当变化需要住在主类之外、但应当作为一个字段被持有而不是按类型被查找时。
- [移除子类](../移除子类/)：当一个层次结构中的子类只是为了携带几个常量而存在时，用字段取代它们。它的逆操作[以子类取代类型码](../以子类取代类型码/)，常常就是第一个层次结构诞生的方式。
- [以多态取代条件表达式](../以多态取代条件表达式/)：在行为被移动之后，移除那些根据类型进行切换的工厂。

## 何时使用

两个相互镜像的层次结构可以是一种有意的设计：

- **层次之间的边界。** 领域类与它们的持久化映射器，或者领域类与它们的视图组件，常常是被有意分开的。保持这种分离，但用一个有类型的注册表或[访问者模式](../访问者模式/)在编译时强制保证配对。
- **一起创建的相关对象族**，在那里[抽象工厂模式](../抽象工厂模式/)让配对变得明确：一个 `PostgresConnection` 搭配一个 `PostgresDialect`。
- **两个独立变化的维度。** 那是[桥接模式](../桥接模式/)模式，它与这种异味恰恰相反：桥接模式保留两个层次结构，正是为了让它们不必步调一致地增长。如果每一个抽象都恰好需要一个对应的实现，那么你所拥有的就不是一个桥接。
- **镜像生产类的测试类**，每个类一个测试文件，这是一种约定，而不是一种设计上的依赖。

## 何时不使用

在以下情况下，修复这种异味：

- 每一个新的变体都需要在别处有一个对应的子类，并且配对是一对一的。
- 第二个层次结构通过向下转型来触及第一个层次结构的字段。
- 工厂用可能在运行时失败的 `instanceof` 链或字符串查找把类型映射到伙伴。
- 第二个层次结构的类不持有任何状态，并且只是为了按类型改变行为而存在。
- 一个缺失的伙伴类已经导致了一次生产错误。

## 相关模式

- [霰弹式修改](../霰弹式修改/)：一次修改触及许多地方这一一般的异味。平行继承体系是那些地方都是子类的情况。
- [组合爆炸](../组合爆炸/)：一种不同的倍增。平行继承体系成对地增加类（N 加 N）；组合爆炸则让它们成倍增加（N 乘以 M），每一种组合一个类。
- [桥接模式](../桥接模式/)：一种有意拆分为两个独立层次结构的做法；当各个维度独立变化时很有用，而平行继承体系的维度并不独立变化。
- [访问者模式](../访问者模式/)：一种被认可的、经编译器检查的方式，让一个操作层次结构与一个元素层次结构保持分离。
- [抽象工厂模式](../抽象工厂模式/)：让有意为之的配对变得明确。
- [组合优于继承](../组合优于继承/)：委托常常能消除对第二个层次结构的需要。
- [搬移函数](../搬移函数/)和[搬移字段](../搬移字段/)：Fowler 所推荐的重构手法。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版，Addison-Wesley，1999 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。这种异味最初的描述。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。描述了 Move Function、Move Field 和 Replace Subclass with Delegate。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，在线重构目录。<https://refactoring.com/catalog/>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。描述了 Bridge、Visitor 和 Abstract Factory。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- Refactoring.Guru，“Parallel Inheritance Hierarchies”。<https://refactoring.guru/smells/parallel-inheritance-hierarchies>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
- Wikipedia，“Bridge pattern”。<https://en.wikipedia.org/wiki/Bridge_pattern>
