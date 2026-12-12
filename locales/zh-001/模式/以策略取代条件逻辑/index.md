---
title: 以策略取代条件逻辑
slug: 以策略取代条件逻辑
category: refactorings
kind: refactoring
summary: 把一个在一项计算的各种变体之间进行选择的条件判断的每一个分支移进它自己的策略对象之中，并让宿主委托给它所得到的那个策略。
aliases:
  - 以策略取代条件逻辑
  - Replace Conditional Logic with Strategy
tags:
  - refactoring
  - conditionals
  - polymorphism
  - composition
related:
  - 策略模式
  - 以多态取代条件表达式
  - 以子类取代类型码
  - 条件复杂度
  - 重复的-switch
  - 开闭原则
  - 组合优于继承
  - 依赖注入
---
# 以策略取代条件逻辑

## 概要

以策略取代条件逻辑取出一个其条件逻辑会从一项计算的好几种变体中挑选出一种的方法，把每一种变体移进它自己的、位于一个共同接口之后的对象之中，并让原来的类委托给它所持有的那个策略。结果就是《设计模式》一书中的[策略模式](https://en.wikipedia.org/wiki/Strategy_pattern)。Joshua Kerievsky 在 *Refactoring to Patterns*（2004 年）中为这项重构命名并对它进行了描述。它是 Fowler 的[以多态取代条件表达式](../以多态取代条件表达式/)的近亲，但有一个重要的区别：变体变成了宿主所组合的独立对象，而不是宿主的子类。

## 动机

有些方法被一个只回答一个问题的条件判断所主导：这个算法的哪一种变体适用？一份运费报价，地面运输一种算法，加急一种，货运又是第三种。一笔贷款的资本计算，对于定期贷款、循环贷款和咨询型信贷额度各不相同（Kerievsky 的示例）。一条因司法管辖区而异的税务规则。这个方法通常从两个分支开始，每发生一次业务变化就增加一个分支，直到它成为[条件复杂度](../条件复杂度/)异味：冗长、嵌套，而且触碰起来很危险，因为每一种变体都共享着同一个方法体和同样的局部变量。

把每一种变体放进它自己的类之中，会给你带来：

- **隔离。** 每一个策略持有一种变体的逻辑，以及只有它所需要的数据。修改加急定价不可能破坏货运定价，因为它们不再共享一个方法体。
- **独立测试。** 你可以通过几次直接调用来测试每一个策略，而无需把一个宿主对象构建到恰好能选择某个分支的状态。
- **无需编辑即可扩展。** 添加一种变体意味着添加一个类并注册它，而不是编辑一个其他每一种变体都要经过的条件判断。那就是实践中的[开闭原则](../开闭原则/)。
- **运行时选择。** 因为宿主是持有一个策略，而不是成为一个策略，所以变体可以从配置中选择、被替换为一个测试替身，或者在对象的生命周期中改变。

最后这一点，是选择这项重构而不是以多态取代条件表达式的主要理由。Fowler 的手法为宿主自身的每一种变体创建一个子类，当变体在对象的整个生命周期中都固定不变、而宿主也没有太多其他事情时，这样做效果很好。但继承只给了你一个变化的维度。如果宿主类已经有了子类，或者变体可以在构造之后改变（一批从加急降级为地面运输的货物），或者好几个不相关的宿主都需要同一项计算，那么为宿主创建子类就是错误的工具。Kerievsky 对这种权衡的讨论，本质上就是把[组合优于继承](../组合优于继承/)应用于一个方法。

Kerievsky 也坦率地承认了代价：更多的类、更多的间接层，以及在宿主和策略之间传递数据的需要。如果条件判断很小而且很稳定，他建议不去动它，或者只是应用[分解条件表达式](../分解条件表达式/)让它变得可读。

## 做法

这些步骤遵循 Kerievsky 的顺序，并针对 TypeScript 做了调整。

1. **确定上下文：**其方法包含着条件判断的那个类（宿主）。编写或确认覆盖了每一个分支的测试。
2. **创建一个以行为命名的策略类**（例如 `ShippingRate`），并使用[搬移函数](../搬移函数/)把整个计算方法搬移进去。在宿主上留下一个委托方法，使调用方不受影响。
3. **决定策略如何获得它的数据。** 要么把所需要的值作为参数传递，要么传入宿主本身，让策略回调以获取它所需要的东西。当所需的值不多时，优先传递具体的值；传入宿主会把策略耦合到宿主的整个接口之上。
4. **给宿主一个持有策略的字段**，并通过构造函数（或一个工厂）提供它，使宿主不再在内部构造它。这是[依赖注入](../依赖注入/)的一次小小的应用。
5. **在策略内部应用[以多态取代条件表达式](../以多态取代条件表达式/)：**把每一个分支变成策略接口的一个实现。在 TypeScript 中，一个带有好几个实现类的接口通常比一个抽象基类更干净。一次搬移一个分支，每搬移一个之后都运行测试。
6. **把选择逻辑移到宿主被创建的地方。** 选择一种变体的条件判断并没有消失；它缩减为一个地方的一次单一查找（一个从键到策略的映射，或者一个工厂）。
7. **如果宿主存储一个代码只是为了驱动条件判断，就删除这个旧的类型字段。**

在 TypeScript 中，你可以更早地停下来。如果一个策略只有一个方法、并且没有状态，那么一个函数类型（`(shipment: Parcel) => number`）就是一个完全够用的策略，而一个以变体名称为键的函数记录就取代了类层次结构。当策略需要构造函数参数、好几个方法，或者需要出现在栈追踪和日志之中的名称时，使用类。

## 示例

一个订单履约服务报出运费。`Shipment` 类已经长出了一个每种配送方式一个分支的条件判断。

```typescript
type ShippingMethod = "ground" | "express" | "freight" | "pickup";

interface Parcel {
  weightKg: number;
  distanceKm: number;
  declaredValueCents: number;
}

class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    public method: ShippingMethod,
  ) {}

  costCents(): number {
    const { weightKg, distanceKm, declaredValueCents } = this.parcel;
    switch (this.method) {
      case "ground": {
        const base = 499 + Math.ceil(weightKg) * 120;
        return distanceKm > 800 ? base + 300 : base;
      }
      case "express": {
        const base = 1_499 + Math.ceil(weightKg) * 260;
        const insurance = Math.round(declaredValueCents * 0.01);
        return base + insurance;
      }
      case "freight": {
        if (weightKg < 70) throw new Error("Freight requires at least 70 kg");
        return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
      }
      case "pickup":
        return 0;
    }
  }
}
```

它是能工作的，而且 `switch` 在一个联合类型上是穷尽的，所以编译器会检查它。麻烦在于增长。下个季度会带来带有一项城市区域附加费的当日达、按承运商计价的货运定价，以及一条“地面运输满 75 美元免运费”的促销规则。每一项都会落进这个方法之中，而 `express` 规则已经与地面运输用不到的保险逻辑纠缠在一起了。同样的配送方式选择还在另一个文件中驱动着送达时间估计，带着它自己的 `switch`：这就是[重复的 switch](../重复的-switch/)异味。

**第 1 步：定义策略接口**，并把计算搬移到它的后面。策略只需要包裹，所以传入包裹，而不是整批货物。

```typescript
interface ShippingRate {
  readonly method: ShippingMethod;
  costCents(parcel: Parcel): number;
}
```

**第 2 步：每个分支一个实现。** 一次搬移一个分支，从 `switch` 委托给新的类，每搬移一个之后都运行测试。

```typescript
class GroundRate implements ShippingRate {
  readonly method = "ground";
  costCents({ weightKg, distanceKm }: Parcel): number {
    const base = 499 + Math.ceil(weightKg) * 120;
    return distanceKm > 800 ? base + 300 : base;
  }
}

class ExpressRate implements ShippingRate {
  readonly method = "express";
  constructor(private readonly insuranceRate = 0.01) {}
  costCents({ weightKg, declaredValueCents }: Parcel): number {
    const base = 1_499 + Math.ceil(weightKg) * 260;
    return base + Math.round(declaredValueCents * this.insuranceRate);
  }
}

class FreightRate implements ShippingRate {
  readonly method = "freight";
  costCents({ weightKg, distanceKm }: Parcel): number {
    if (weightKg < 70) throw new RangeError("Freight requires at least 70 kg");
    return 9_900 + Math.ceil(distanceKm / 100) * 1_250;
  }
}

class PickupRate implements ShippingRate {
  readonly method = "pickup";
  costCents(): number {
    return 0;
  }
}
```

注意 `ExpressRate` 现在把它的保险费率作为一个构造函数参数来接收。那种针对每一种变体的配置，在一个共享的 `switch` 之中很别扭，而在一个策略之中则很自然。

**第 3 步：宿主进行委托，**而选择逻辑移到了一个注册表之中。

```typescript
class Shipment {
  constructor(
    readonly orderId: string,
    readonly parcel: Parcel,
    private rate: ShippingRate,
  ) {}

  get method(): ShippingMethod {
    return this.rate.method;
  }

  costCents(): number {
    return this.rate.costCents(this.parcel);
  }

  changeRate(rate: ShippingRate): void {
    this.rate = rate;
  }
}

const shippingRates: Record<ShippingMethod, ShippingRate> = {
  ground: new GroundRate(),
  express: new ExpressRate(),
  freight: new FreightRate(),
  pickup: new PickupRate(),
};
```

把注册表的类型声明为 `Record<ShippingMethod, ShippingRate>`，会保留你在使用 `switch` 时所拥有的穷尽性检查：向联合类型中添加 `"same-day"`，编译器就会一直报错，直到你为它注册了一个策略。

以及用法：

```typescript
const parcel: Parcel = { weightKg: 3.2, distanceKm: 950, declaredValueCents: 45_000 };
const shipment = new Shipment("ORD-3301", parcel, shippingRates.express);

console.log(shipment.method, shipment.costCents()); // "express" 2989

// The customer downgrades at checkout: same shipment, different strategy.
shipment.changeRate(shippingRates.ground);
console.log(shipment.method, shipment.costCents()); // "ground" 1279

// In a test, any object with the right shape will do.
const flatRate: ShippingRate = { method: "ground", costCents: () => 500 };
console.log(new Shipment("ORD-TEST", parcel, flatRate).costCents()); // 500
```

降级正是排除了为 `Shipment` 创建子类的那种情况：一个对象无法改变它的类，但它可以改变它的策略。如果送达时间估计的 `switch` 也作为第二个方法搬移到 `ShippingRate` 之中，那么重复的 switch 也会消失。

## 何时使用

- **当一个条件判断在一项计算的各种变体之间进行选择时，**而这些变体的数量或复杂度在不断增长。
- **当变体必须在运行时被选择或改变时，**依据的是配置、用户的选择、一个功能开关或者以后的一次状态改变。
- **当宿主已经有了一个继承层次结构时，**或者当好几个不相关的类需要同一族计算时。为宿主创建子类会让类的数量成倍增加，或者让逻辑重复。
- **当变体需要它们自己的配置或依赖时，**例如按承运商划分的费率表，或者一个外部税务服务。
- **当你想要孤立地测试每一种变体时，**或者在测试中替换为一个简单的变体。

## 何时不使用

- **当条件判断很小而且很稳定时。** 两个一年都没有改变过的分支，作为一个 `if` 会更清晰。改为使用[分解条件表达式](../分解条件表达式/)为它们命名。
- **当变体在对象的整个生命周期中固定不变、而宿主又没有其他层次结构时。** [以多态取代条件表达式](../以多态取代条件表达式/)或者[以子类取代类型码](../以子类取代类型码/)会以少一个对象的代价给你同样的分离。
- **当变体需要宿主的大部分私有状态时。** 如果每一个策略都要为了六七个字段回调宿主，那么这种行为就属于宿主，而策略只是一条弯路。考虑改用[模板方法模式](../模板方法模式/)。
- **当变化是数据、而不是行为时。** 如果地面运输和加急只在一个基础价格和一个每千克费率上有所不同，那么一张数字表比四个类更简单。
- **当“变体”实际上是一个在各个状态之间有转换的生命周期状态时。** 那是[状态模式](../状态模式/)模式：结构上很相似，但每一个状态会决定下一个状态。

## 逆向重构

Kerievsky 没有命名逆操作。当策略最终被证明是不必要的时（只有一个策略会被使用，或者各种变体合并成了一个），就用 Fowler 的内联类把策略内联回宿主之中，并把任何剩下的变化放回一个简单的条件判断之中。这样做无需感到内疚：一个不再能抵偿其间接层代价的模式，就是一种成本。

## 相关模式

- [策略模式](../策略模式/)：这项重构所产生的设计模式。
- [以多态取代条件表达式](../以多态取代条件表达式/)：Fowler 的版本，使用宿主的子类；也在第 5 步中被使用。
- [以子类取代类型码](../以子类取代类型码/)：当类型码在构造时就固定下来时，基于继承的替代方案。
- [条件复杂度](../条件复杂度/)：这项重构所处理的异味。
- [重复的 switch](../重复的-switch/)：在好几个地方出现的同一个条件判断；一个带有好几个方法的策略会消除它们全部。
- [开闭原则](../开闭原则/)：添加一个策略会扩展行为，而无需编辑现有的分支。
- [组合优于继承](../组合优于继承/)：选择一个策略而不是子类背后的设计原则。
- [依赖注入](../依赖注入/)：宿主接收它的策略的方式。

## 参考文献与延伸阅读

- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。以策略取代条件逻辑的来源，带有它的做法以及一个完整的贷款计算示例。<https://www.industriallogic.com/xp/refactoring/conditionalWithStrategy.html>
- Martin Fowler，“Refactoring to Patterns”（图书页面），martinfowler.com。<https://martinfowler.com/books/r2p.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。策略模式。
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。以多态取代条件表达式和搬移函数，两者都在做法中被使用。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Conditional with Polymorphism”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceConditionalWithPolymorphism.html>
- Eric Freeman 和 Elisabeth Robson，*Head First Design Patterns*，第 2 版，O'Reilly Media，2020 年。第 1 章介绍了策略模式，以及支持组合而不是继承的论证。
- Refactoring.Guru，“Strategy”。<https://refactoring.guru/design-patterns/strategy>
- Wikipedia，“Strategy pattern”。<https://en.wikipedia.org/wiki/Strategy_pattern>
