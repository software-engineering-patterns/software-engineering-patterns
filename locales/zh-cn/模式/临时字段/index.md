---
title: 临时字段
slug: 临时字段
category: code-smells
kind: code-smell
summary: 一个只在部分时间里持有有意义值的字段，例如只在一个算法执行期间或者只在一种状态下有意义，让读者去猜测什么时候可以信任它。
aliases:
  - 临时字段
  - Temporary Field
tags:
  - refactoring
  - object-oriented-design
  - state
  - class-design
related:
  - 提炼类
  - 以命令取代函数
  - 引入特例
  - 让非法状态无法表示
  - 过大的类
  - 过长参数列表
  - 空对象模式
  - 可变数据
---
# 临时字段

## 概要

临时字段是一个只在某些特定情况下才被设置、而在其余时间里为空、陈旧或毫无意义的实例字段。你期望一个对象需要它所有的字段；当其中一些字段只在一次方法调用期间才重要，或者只在对象处于某一种特定状态时才重要时，读者就必须弄清楚这个字段在什么时候有效，而类型系统帮不了他们。Martin Fowler 和 Kent Beck 在 *Refactoring* 中描述了这种异味，并建议给这些孤儿字段一个属于它们自己的家，通常是一个其字段始终有效的新类。

## 症状

- 声明为可选（`field?: T`）或者初始化为 `null`、空数组或哨兵值的字段，在一个方法的开头被填充，而被其他每一个方法所忽略。
- 散布在各个私有辅助方法中的非空断言（`this.currentPosition!`）或防御性的 `if (!this.x) throw` 检查。
- 一条诸如“只在 `planRoute()` 执行期间有效”或“当状态为 delivered 时设置”之类的注释。
- 一个以重置好几个字段开头的公共方法，因为上一次调用把它们弄脏了。
- 一组根据一个状态标志而全部存在或全部缺失的可选字段。
- 根据另一个方法是否先被调用过而产生不同结果的方法。

## 危害

**对象在它自己的形态上说谎。** 一个字段声明承诺了这个值是对象状态的一部分。一个临时字段打破了这个承诺。一位看着 `DispatchService` 的读者看到了 `route` 和 `currentPosition`，并合理地认为它们描述的是这个服务。它们描述的是一次正在进行中的调用。

**它削弱了不变式。** 一个[类不变式](https://en.wikipedia.org/wiki/Class_invariant)是一个在对象的整个生命周期中都成立的条件。临时字段让简单的不变式变得无法陈述：“`currentPosition` 已被设置”只在一个方法的两行之间才成立。每一个辅助方法要么相信自己是在正确的时刻被调用的，要么再检查一遍。

**它挫败了类型检查器。** 在 TypeScript 中，一个有时为 undefined 的字段必须被类型化为可选的，所以每一次读取都需要一次检查或一个断言。断言是编译器无法验证的声明；当有人从一个新的地方调用一个辅助方法时，这个声明会悄无声息地变成假的。

**它在重入和并发之下会崩溃。** 如果算法变成了异步的（比如说，它开始等待一个行程时间 API），那么在同一个实例上相互重叠的两次调用会覆盖彼此的临时字段。一个 Web 服务器中的共享服务，恰恰是那些会收到相互重叠的调用的对象。

**它隐藏了一个缺失的概念。** 结伴而行的字段通常属于某个有名称的东西：一条正在构建中的路线、一条配送记录、一次支付尝试。把它们零散地留在一个宿主类上，会让这个概念保持不可见，并把宿主推向[过大的类](../过大的类/)。

## 成因

- **避免一个过长的参数列表。** 一个复杂的算法需要在它的辅助方法之间共享许多值。作者没有把它们全部传来传去（一个[过长参数列表](../过长参数列表/)），而是把它们存储在字段之中。Fowler 把这认定为经典的原因。
- **用可选字段对状态进行建模。** 一个实体在一个生命周期中流转，而每一个阶段都会添加数据。最容易的修改就是在现有的类型上再添加一个可选字段。
- **缓存计算的中间结果。** 一个字段保存着一个中间结果，“这样我们就不用重新计算它了”，而没有人可靠地清除它。
- **把过程式代码转换为类。** 当一个过长的函数被拆分成方法、却没有引入一个新的对象来拥有那些局部变量时，局部变量就变成了字段。

## 示例

一个调度服务用一种简单的最近邻启发式算法为一辆送货车规划路线。为了避免在辅助方法之间传递状态，作者使用了字段。

```typescript
interface Position {
  lat: number;
  lng: number;
}

interface Stop extends Position {
  id: string;
  address: string;
}

interface Vehicle {
  id: string;
  depot: Position;
  capacity: number;
}

interface TravelTimeEstimator {
  minutes(from: Position, to: Position): number;
}

class DispatchService {
  // Only meaningful while planRoute() is running.
  private remaining: Stop[] = [];
  private route: Stop[] = [];
  private currentPosition?: Position;

  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: Stop[]): Stop[] {
    this.remaining = [...stops];
    this.route = [];
    this.currentPosition = vehicle.depot;

    while (this.remaining.length > 0 && this.route.length < vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining = this.remaining.filter((stop) => stop.id !== next.id);
      this.currentPosition = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    const from = this.currentPosition!; // trust that planRoute set it
    return this.remaining.reduce((best, stop) =>
      this.travel.minutes(from, stop) < this.travel.minutes(from, best) ? stop : best,
    );
  }
}
```

这个类的四个字段中有三个是临时的。`DispatchService` 很可能是一个长期存在的单例，所以 `route` 甚至在调用结束之后还会存活下来，并且是按引用返回的：之后的一次调用会清空并重新填充前一个调用方仍然持有的那同一个数组。

修复的办法是[以命令取代函数](../以命令取代函数/)，它是[提炼类](../提炼类/)针对算法的一个变体：创建一个其整个生命周期就是一次路线计算的对象，使每一个字段从构造到结束都是有效的。

```typescript
class NearestNeighborRoute {
  private readonly remaining: Map<string, Stop>;
  private readonly route: Stop[] = [];
  private position: Position;

  constructor(
    private readonly vehicle: Vehicle,
    stops: readonly Stop[],
    private readonly travel: TravelTimeEstimator,
  ) {
    this.remaining = new Map(stops.map((stop) => [stop.id, stop]));
    this.position = vehicle.depot;
  }

  build(): Stop[] {
    while (this.remaining.size > 0 && this.route.length < this.vehicle.capacity) {
      const next = this.nearestStop();
      this.route.push(next);
      this.remaining.delete(next.id);
      this.position = next;
    }
    return this.route;
  }

  private nearestStop(): Stop {
    let best: Stop | undefined;
    let bestMinutes = Infinity;
    for (const stop of this.remaining.values()) {
      const minutes = this.travel.minutes(this.position, stop);
      if (minutes < bestMinutes) {
        best = stop;
        bestMinutes = minutes;
      }
    }
    if (!best) throw new Error("nearestStop called with no remaining stops");
    return best;
  }
}

class DispatchService {
  constructor(private readonly travel: TravelTimeEstimator) {}

  planRoute(vehicle: Vehicle, stops: readonly Stop[]): Stop[] {
    return new NearestNeighborRoute(vehicle, stops, this.travel).build();
  }
}

// Usage
declare const travelTimes: TravelTimeEstimator;
declare const van: Vehicle;
declare const todaysStops: Stop[];

const dispatch = new DispatchService(travelTimes);
const route = dispatch.planRoute(van, todaysStops);
console.log(route.map((stop) => stop.address).join(" -> "));
```

`DispatchService` 现在除了它的依赖之外是无状态的，所以并发的调用是安全的，而 `position` 不需要任何断言，因为构造函数总是会设置它。

这种异味的第二种常见形式，是实体上依赖于状态的字段。一条货运记录随着它在生命周期中的流转而长出了可选字段：

```typescript
interface ShipmentRecord {
  id: string;
  status: "pending" | "in_transit" | "delivered";
  carrierTrackingId?: string; // set once in transit
  deliveredAt?: Date;         // set once delivered
  signedBy?: string;          // set once delivered
}
```

没有任何东西能阻止一个 `"pending"` 状态的货运携带一个 `signedBy` 值，或者一个 `"delivered"` 状态的货运缺少它。一个[标签联合](https://en.wikipedia.org/wiki/Tagged_union)让每一个字段恰好在它有意义的时候才存在：

```typescript
type Shipment =
  | { id: string; status: "pending" }
  | { id: string; status: "in_transit"; carrierTrackingId: string }
  | { id: string; status: "delivered"; carrierTrackingId: string; deliveredAt: Date; signedBy: string };

function describeShipment(shipment: Shipment): string {
  switch (shipment.status) {
    case "pending":
      return "Awaiting pickup";
    case "in_transit":
      return `In transit, tracking ${shipment.carrierTrackingId}`;
    case "delivered":
      return `Delivered ${shipment.deliveredAt.toLocaleDateString("en-US")}, signed by ${shipment.signedBy}`;
  }
}
```

编译器现在会在每一个分支中收窄类型，所以没有任何字段会在它可能缺失的时候被读取。

## 有效的重构手法

- [提炼类](../提炼类/)：给临时字段以及使用它们的方法一个属于它们自己的类，其实例总是被完全初始化的。
- [以命令取代函数](../以命令取代函数/)：当这些字段的存在是为了服务于一个算法时，把这个算法变成一个只存活一次运行的命令对象。
- [搬移函数](../搬移函数/)：提取了类之后，把每一个触及这些字段的方法都移进去。
- [引入特例](../引入特例/)：当代码根据这些字段是否被设置而进行分支时，为“未设置”的情况提供一个特例对象，而不是在每一个地方检查空值。
- [让非法状态无法表示](../让非法状态无法表示/)：对于依赖于状态的字段，把每一种状态建模为它自己的变体，使无效的组合无法被构造出来。

## 何时使用

在以下情况下，容忍一个临时字段是合理的：

- 它是一个惰性计算的缓存，在被读取时总是有效的，因为一个单一的私有 getter 会在第一次访问时填充它。那是[延迟初始化](../延迟初始化/)，而不是一个临时字段。
- 这个对象是一个生命周期很短的私有辅助对象，它本来就恰好只存活于一次操作，所以“临时”和“生命周期”是一致的。
- 一个框架要求在一个生命周期方法中给字段赋值（例如，一个用户界面组件的挂载回调），并且框架保证了调用的顺序。
- 性能分析表明，在一个热点循环中，每次调用都分配一个命令对象是有影响的，而这在实践中很少见。

## 何时不使用

在以下情况下，修复这种异味，而不是容忍它：

- 宿主对象是共享的或者长期存在的，例如一个可能收到相互重叠的调用的服务、控制器或仓储。
- 辅助方法需要非空断言或防御性的检查才能读取这些字段。
- 由前一次调用留下的陈旧值已经引发了缺陷。
- 好几个可选字段依赖于一个状态标志，所以无效的组合是可能出现的。
- 这些字段构成了一个你可以命名的内聚分组，这意味着有一个缺失的类正等待着被提取出来。

## 相关模式

- [提炼类](../提炼类/)和[以命令取代函数](../以命令取代函数/)：主要的解药。
- [过长参数列表](../过长参数列表/)：作者们常常试图通过引入临时字段来避免的那种异味；一个命令对象可以同时解决两者。
- [让非法状态无法表示](../让非法状态无法表示/)：针对依赖于状态的字段的、由类型驱动的修复办法。
- [引入特例](../引入特例/)和[空对象模式](../空对象模式/)：用一个在字段未设置时也能正确表现的对象，取代“这个字段被设置了吗？”的检查。
- [过大的类](../过大的类/)：临时字段是一个类积累互不相关的职责的一种常见方式。
- [可变数据](../可变数据/)：临时字段是其有效性取决于时机的可变状态。
- [数据泥团](../数据泥团/)：总是一起出现的临时字段，常常是一个伪装起来的泥团。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Extract Class”，Refactoring 目录。<https://refactoring.com/catalog/extractClass.html>
- Martin Fowler，“Introduce Special Case”，Refactoring 目录。<https://refactoring.com/catalog/introduceSpecialCase.html>
- Kent Beck，*Smalltalk Best Practice Patterns*，Prentice Hall，1997 年。描述了 Method Object 模式，这是把一个带有共享临时变量的方法变成一个对象的较早的名称。
- Yaron Minsky，“Effective ML Revisited”，Jane Street Tech Blog，2011 年。普及了“让非法状态无法表示”的建议。
- Scott Wlaschin，*Domain Modeling Made Functional*，Pragmatic Bookshelf，2018 年。把生命周期的状态建模为独立的类型，而不是可选字段。
- Mika Mäntylä、Jari Vanhanen 和 Casper Lassenius，“A Taxonomy and an Initial Empirical Study of Bad Smells in Code”，载于 Proceedings of the International Conference on Software Maintenance (ICSM)，IEEE，2003 年。
- Wikipedia，“Class invariant”。<https://en.wikipedia.org/wiki/Class_invariant>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
