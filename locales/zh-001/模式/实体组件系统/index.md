---
title: 实体组件系统
slug: 实体组件系统
category: architecture
kind: pattern
summary: 把一个模拟建模为普通的实体标识符、附加在它们之上的只包含数据的组件，以及对每一个持有某一组特定组件的实体运行行为的系统。
aliases:
  - ECS
  - 实体-组件-系统
  - Entity-component-system
tags:
  - game-development
  - data-oriented-design
  - composition
  - performance
related:
  - 组合优于继承
  - 类型对象模式
  - 享元模式
  - 对象池模式
  - 扩展对象模式
  - 观察者模式
---
# 实体组件系统

## 概要

实体组件系统（ECS）把身份、数据和行为分离为三样不同的东西。一个实体只是一个 ID。组件是附加在实体之上的普通数据结构，例如 `Position`、`Velocity` 或 `Health`。系统是在每一帧或每一个时钟周期中，对所有拥有某种特定组件组合的实体运行的函数。其结果是无需类层次结构的灵活组合，以及以一种现代处理器可以快速处理的方式排布的数据。

## 别名

ECS、实体-组件-系统。它有时被笼统地称为“实体系统”或“基于组件的架构”，尽管这些名字也涵盖了那种更早的风格，即组件是带有自己的更新方法的对象。

## 意图

让你通过组合小的、可复用的数据片段来构建许多种游戏或模拟对象，把行为保留在少数几个系统中，每一个系统都在所有相关的实体上完成一项工作，并以一种让这些系统可以高效地迭代的方式来存储数据。

## 问题

假设你在用一个面向对象的层次结构构建一款动作游戏。你从 `GameObject` 开始，然后是 `Character extends GameObject`、`Player extends Character`、`Enemy extends Character`。然后设计方要求一个有生命值但不会移动的可破坏箱子，一个会射击但不会移动的炮塔，一个会移动和爆炸但没有生命值的追踪导弹，以及一个像敌人一样移动、又像箱子一样破碎的“附身箱子”。每一个新想法都迫使你重新调整层次结构或复制代码，因为继承只能沿着一个维度共享行为。很快，`GameObject` 就有了三十个可选字段，以及一个充满了标志的 `update` 方法。这就是经典的“菱形与肿块”问题，它推动游戏工作室走向了[组合优于继承](https://en.wikipedia.org/wiki/Composition_over_inheritance)。

第一种修正方法，即在每一个游戏对象内部放入带有自己的 `update` 方法的组件对象，解决了建模问题，却留下了另一个问题。有一万个对象时，每一帧都要调用一万个虚的 `update` 方法，每一个都要追逐指向散落在堆中各处的组件的指针。处理器把大量的时间花在等待内存上，因为没有任何东西是为[引用局部性](https://en.wikipedia.org/wiki/Locality_of_reference)而排布的。即使每一次更新只做了很少的事情，游戏也很慢。

## 背景与制约因素

- **对象的种类以组合的方式成倍增加。** 设计者希望自由地混合各种能力，常常是通过数据文件，而无需程序员进行修改。
- **继承只能沿着一个维度共享。** 横切性的能力（会移动、会燃烧、可以被拾起）无法放进一棵树中。
- **每一帧都有成千上万的对象要更新。** 每秒 60 帧的预算意味着一切只有大约 16 毫秒。
- **内存访问主导着性能。** 迭代紧凑的数组比跟踪指针快得多，这是因为 [CPU 缓存](https://en.wikipedia.org/wiki/CPU_cache)。
- **行为常常跨越好几个组件。** 移动需要位置和速度；伤害需要生命值和一种效果。
- **更新的顺序很重要。** 输入在移动之前，移动在碰撞之前，碰撞在渲染之前。

## 解决方案

把对象拆分为三种角色，并严格地让它们保持分离。

参与者有：

- **实体**：一个唯一的标识符，常常只是一个整数（有时带有一个代数计数器，用来检测过时的 ID）。它自身没有数据，也没有行为。
- **组件**：关于某一个方面的普通数据记录，例如位置、速度、生命值、精灵图或“由玩家控制”。除了一些琐碎的辅助函数之外，组件没有方法。一个实体的“类型”就是它所拥有的组件的集合。
- **系统**：一个查询所有拥有某一组特定组件的实体、并对它们进行处理的函数。移动系统为每一个同时拥有 `Velocity` 和 `Position` 的实体读取前者、写入后者。系统在每一个时钟周期中按照一个确定的顺序运行。
- **世界**（或注册表）：拥有所有的实体和组件存储，回答查询，并处理创建和销毁。

存储是各种 ECS 实现之间差异最大的地方。在基于原型（archetype）的设计中（Unity Entities、Bevy、Flecs），拥有同一组组件的实体被一起存储在表中，每一个组件一列，所以一次查询遍历的是连续的数组。在稀疏集（sparse set）的设计中（EnTT，以及下面的示例），每一种组件类型都有它自己的紧凑数组，外加一个从实体到槽位的索引。两者都把“更新所有在移动的东西”变成了一个对紧凑数据的紧凑循环，这正是[面向数据的设计](https://en.wikipedia.org/wiki/Data-oriented_design)的核心。

## 结构

```mermaid
flowchart LR
    subgraph World
      E[Entities: 1, 2, 3]
      P[Position store]
      V[Velocity store]
      H[Health store]
    end
    S1[Input system] -->|writes| V
    S2[Movement system] -->|reads| V
    S2 -->|writes| P
    S3[Damage system] -->|writes| H
    S4[Render system] -->|reads| P
    L[Game loop] --> S1 --> S2 --> S3 --> S4
```

游戏循环每一帧按顺序调用每一个系统一次。系统之间从不相互调用，也从不持有实体的状态；它们通过查询来读写组件存储。实体 3 可能只有一个 `Position`（一个静态的箱子），所以移动系统永远不会看到它，而渲染系统仍然会绘制它。增加一项新的能力意味着增加一个组件，并在需要时增加一个系统，而无需触及任何现有的实体“类”。

## 示例

这个 TypeScript 实现使用了稀疏集存储和带类型的组件键，使查询得到完整的类型检查。真实的引擎会增加原型、变更检测和并行调度，但形态是一样的。

```typescript
export type Entity = number;

// Sparse set: dense arrays for fast iteration, a sparse index for O(1) lookup.
class ComponentStore<T> {
  private readonly sparse = new Map<Entity, number>();
  readonly entities: Entity[] = [];
  readonly values: T[] = [];

  set(entity: Entity, value: T): void {
    const index = this.sparse.get(entity);
    if (index !== undefined) { this.values[index] = value; return; }
    this.sparse.set(entity, this.entities.length);
    this.entities.push(entity);
    this.values.push(value);
  }

  get(entity: Entity): T | undefined {
    const index = this.sparse.get(entity);
    return index === undefined ? undefined : this.values[index];
  }

  has(entity: Entity): boolean {
    return this.sparse.has(entity);
  }

  delete(entity: Entity): void {
    const index = this.sparse.get(entity);
    if (index === undefined) return;
    const last = this.entities.length - 1;
    // Swap-remove keeps the dense arrays packed.
    this.entities[index] = this.entities[last]!;
    this.values[index] = this.values[last]!;
    this.sparse.set(this.entities[index]!, index);
    this.entities.pop();
    this.values.pop();
    this.sparse.delete(entity);
  }

  get size(): number {
    return this.entities.length;
  }
}

// A component type is a typed key; its data lives only in the world's stores.
export interface ComponentType<T> {
  readonly name: string;
  readonly _type?: T; // phantom field for type inference
}
export const defineComponent = <T>(name: string): ComponentType<T> => ({ name });

type Values<C extends readonly ComponentType<unknown>[]> = {
  [K in keyof C]: C[K] extends ComponentType<infer T> ? T : never;
};

export class World {
  private nextId: Entity = 1;
  private readonly stores = new Map<ComponentType<unknown>, ComponentStore<unknown>>();
  private readonly pendingDestroy = new Set<Entity>();

  spawn(): Entity {
    return this.nextId++;
  }

  add<T>(entity: Entity, type: ComponentType<T>, value: T): this {
    this.store(type).set(entity, value);
    return this;
  }

  remove<T>(entity: Entity, type: ComponentType<T>): void {
    this.store(type).delete(entity);
  }

  get<T>(entity: Entity, type: ComponentType<T>): T | undefined {
    return this.store(type).get(entity);
  }

  // Deferred so systems can destroy entities while iterating.
  destroy(entity: Entity): void {
    this.pendingDestroy.add(entity);
  }

  flush(): void {
    for (const entity of this.pendingDestroy) {
      for (const store of this.stores.values()) store.delete(entity);
    }
    this.pendingDestroy.clear();
  }

  // Yields every entity that has all the requested components.
  *query<C extends readonly ComponentType<unknown>[]>(...types: C): Generator<[Entity, ...Values<C>]> {
    const stores = types.map((t) => this.store(t));
    const smallest = stores.reduce((a, b) => (b.size < a.size ? b : a));
    for (const entity of [...smallest.entities]) {
      if (this.pendingDestroy.has(entity)) continue;
      if (!stores.every((s) => s.has(entity))) continue;
      yield [entity, ...(stores.map((s) => s.get(entity)) as Values<C>)];
    }
  }

  private store<T>(type: ComponentType<T>): ComponentStore<T> {
    let store = this.stores.get(type);
    if (!store) {
      store = new ComponentStore<unknown>();
      this.stores.set(type, store);
    }
    return store as ComponentStore<T>;
  }
}
```

下面是一个建立在它之上的小游戏。注意，这里没有 `Player` 或 `Slime` 类；每一个实体都是它的组件所说的那样东西。

```typescript
// Components: plain data, no behavior.
interface Vec2 { x: number; y: number }
const Position = defineComponent<Vec2>("Position");
const Velocity = defineComponent<Vec2>("Velocity");
const Health = defineComponent<{ current: number; max: number }>("Health");
const DamageOverTime = defineComponent<{ perSecond: number; remaining: number }>("DamageOverTime");
const PlayerControlled = defineComponent<{ speed: number }>("PlayerControlled");

type System = (world: World, dt: number) => void;

// Systems: behavior over every entity with the right components.
const input = (keys: () => Set<string>): System => (world) => {
  const pressed = keys();
  for (const [, control, velocity] of world.query(PlayerControlled, Velocity)) {
    velocity.x = (pressed.has("ArrowRight") ? 1 : 0) - (pressed.has("ArrowLeft") ? 1 : 0);
    velocity.y = (pressed.has("ArrowDown") ? 1 : 0) - (pressed.has("ArrowUp") ? 1 : 0);
    velocity.x *= control.speed;
    velocity.y *= control.speed;
  }
};

const movement: System = (world, dt) => {
  for (const [, position, velocity] of world.query(Position, Velocity)) {
    position.x += velocity.x * dt;
    position.y += velocity.y * dt;
  }
};

const damageOverTime: System = (world, dt) => {
  for (const [entity, dot, health] of world.query(DamageOverTime, Health)) {
    const tick = Math.min(dt, dot.remaining);
    health.current -= dot.perSecond * tick;
    dot.remaining -= tick;
    if (dot.remaining <= 0) world.remove(entity, DamageOverTime);
  }
};

const death: System = (world) => {
  for (const [entity, health] of world.query(Health)) {
    if (health.current <= 0) world.destroy(entity);
  }
};

// Assemble entities from components instead of picking a class.
const world = new World();
const pressedKeys = new Set<string>();

const player = world.spawn();
world
  .add(player, Position, { x: 0, y: 0 })
  .add(player, Velocity, { x: 0, y: 0 })
  .add(player, Health, { current: 100, max: 100 })
  .add(player, PlayerControlled, { speed: 120 });

const poisonedSlime = world.spawn();
world
  .add(poisonedSlime, Position, { x: 200, y: 40 })
  .add(poisonedSlime, Velocity, { x: -30, y: 0 })
  .add(poisonedSlime, Health, { current: 20, max: 20 })
  .add(poisonedSlime, DamageOverTime, { perSecond: 8, remaining: 5 });

const crate = world.spawn();
world.add(crate, Position, { x: 50, y: 50 }); // no Velocity: movement ignores it

const systems: System[] = [input(() => pressedKeys), movement, damageOverTime, death];

let last = performance.now();
function frame(now: number): void {
  const dt = Math.min((now - last) / 1000, 0.1); // clamp long pauses
  last = now;
  for (const system of systems) system(world, dt);
  world.flush();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
```

有几件事值得注意。箱子没有 `Velocity`，所以移动系统会跳过它，而不需要任何 `if (canMove)` 检查。中毒是一个被添加、之后又被移除的组件，它在运行时改变了一个实体的行为，而不会改变它的类型。销毁被推迟到 `flush`，使系统可以在一次查询的中途安全地销毁实体。而每一个系统都是一个简短的、专注的函数，你可以通过构建一个只有三个实体的小世界、然后调用它一次来测试它。

## 何时使用

- 你在构建一款游戏或模拟，其中有许多种对象以相互重叠的、非层次化的方式共享能力。
- 每一个时钟周期都有成千上万乃至数百万个实体要更新，而性能取决于高效地迭代数据。
- 设计者或模组作者应当能够通过组合组件，用数据定义新的对象种类。
- 行为天然地跨越一组对象起作用（物理、AI、渲染、网络复制），而不是在单个对象内部起作用。
- 你想要确定性的、有序的模拟步骤，它们易于剖析、并行化或重放。

## 何时不使用

- 围绕请求和事务构建的业务应用程序，例如订单或发票。它们的对象有着稳定的、易于理解的形态，一个[领域模型](../领域模型/)或普通的服务更适合。
- 只有少数几种对象的小游戏或原型。几个类，或者像[组合优于继承](../组合优于继承/)中那样带有组件的对象，会更简单。
- 主要是事件驱动的、稀疏的逻辑（一款回合制卡牌游戏），在那里每一帧都迭代每一个实体是在浪费力气。
- 其不变式必须由封装来强制执行的代码。ECS 有意地把组件数据暴露给每一个系统，所以你失去了作为自身状态守护者的对象。
- 当你在一个主要模型并非 ECS 的引擎中工作时；与引擎作斗争的代价比 ECS 所节省的更多。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需类层次结构就能自由地组合各种能力 | 一个“东西”的行为分散在许多个系统中，更难跟踪 |
| 缓存友好的数据布局，以及对紧凑数组的紧凑循环 | 没有封装：任何一个系统都可以修改任何一个组件的数据 |
| 系统小而专注，易于单独测试 | 系统的顺序以及系统之间的隐式依赖需要仔细的管理 |
| 新的对象种类可以在运行时用数据来定义 | 在原型存储中，结构性的变更（增加或移除组件）可能代价很高 |
| 当系统触及互不相交的组件时，天然地适合并行执行 | 调试工具必须从分散的数据中重建出“这个实体是什么？” |
| 易于序列化、网络传输和重放，因为状态是普通的数据 | 对于习惯了面向对象设计的开发者来说很陌生 |

核心矛盾在于一边是灵活性和性能，另一边是局部推理。面向对象的设计把关于一个东西的一切都放在一个地方并守护它；ECS 则把一个东西的数据分散到各个存储中，把它的行为分散到各个系统中，使机器和设计者都可以统一地对待所有的东西。当你有许多对象和许多种组合时，这会带来丰厚的回报。当你只有很少的对象时，它会让你付出清晰度的代价，所以要根据你的模拟的规模和多样性来选择 ECS，而不是把它当作一种默认的架构。

## 实现要点

- **对于以迭代为主的工作负载偏爱原型，对于频繁变动的情况偏爱稀疏集。** 原型表让查询变得很快，但在组件变化时把一个实体在表之间移动的代价很高。稀疏集让增加和移除变得很廉价，但会让多组件的查询变得分散。
- **使用带代数的 ID。** 把索引与一个代数计数器配对，使一个指向已被销毁实体的过时引用不会悄无声息地指向一个被回收再利用的实体。
- **推迟结构性的变更。** 把生成、销毁和组件的增加缓冲到一个在系统之间应用的命令缓冲区中，就像上面的 `flush` 所做的那样。
- **使用标签组件。** 像 `PlayerControlled` 或 `Frozen` 这样的空组件是驱动查询的廉价标记。
- **让顺序变得显式。** 为系统的各个阶段命名（输入、模拟、物理、渲染），并声明依赖，而不是依赖于注册的顺序。
- **把原型存储为数据。** 一个“哥布林”可以是一个从文件中加载的组件模板，这与[类型对象模式](../类型对象模式/)模式相关，而诸如网格之类的共享不可变数据则以[享元模式](../享元模式/)的方式被引用。
- **复用内存。** 回收实体 ID 和组件槽位扮演了[对象池模式](../对象池模式/)的角色。

## 已知应用

- Unity 的 Entities 包，属于其面向数据的技术栈（DOTS）的一部分，使用基于原型的 ECS。
- Rust 中的 Bevy 游戏引擎围绕一个基于原型的 ECS 构建，并能对系统进行自动的并行调度。
- EnTT，一个在 Minecraft（基岩版）中使用的 C++ 库，实现了稀疏集 ECS。
- Flecs 是一个 C 和 C++ 的 ECS，带有原型、实体之间的关系以及一种查询语言。
- Blizzard 在 Timothy Ford 于 GDC 2017 的一次演讲中，把 Overwatch 的游戏玩法架构描述为 ECS。
- Scott Bilas 在 GDC 2002 关于 Dungeon Siege 的数据驱动游戏对象系统的演讲，是组件方法的一个有影响力的先驱。

## 相关模式

- [组合优于继承](../组合优于继承/)：ECS 把这条原则推向了它的逻辑终点。
- [类型对象模式](../类型对象模式/)：用数据定义实体的种类，常常以组件模板的形式。
- [享元模式](../享元模式/)：在实体之间共享沉重的不可变数据，例如网格和纹理。
- [对象池模式](../对象池模式/)：对实体 ID 和组件存储的复用。
- [扩展对象模式](../扩展对象模式/)：在运行时把能力附加到对象上，是增加组件的面向对象的表亲。
- [观察者模式](../观察者模式/)：常常与 ECS 一起使用，用于那些不应当每一帧都去轮询的稀疏事件（一个实体死亡了）。

## 参考文献与延伸阅读

- Robert Nystrom，*Game Programming Patterns*，Genever Benning，2014 年，“Component”和“Data Locality”两章。<https://gameprogrammingpatterns.com/component.html> 和 <https://gameprogrammingpatterns.com/data-locality.html>
- Adam Martin，“Entity Systems are the future of MMOG development”，t-machine.org，2007 年。<http://t-machine.org/index.php/2007/09/03/entity-systems-are-the-future-of-mmog-development-part-1/>
- Scott Bilas，“A Data-Driven Game Object System”，Game Developers Conference，2002 年。
- Timothy Ford，“Overwatch Gameplay Architecture and Netcode”，Game Developers Conference，2017 年。<https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and>
- Richard Fabian，*Data-Oriented Design*，2018 年。<https://www.dataorienteddesign.com/dodbook/>
- Mike Acton，“Data-Oriented Design and C++”，CppCon，2014 年。
- Unity Technologies，Unity Entities 包文档。<https://docs.unity3d.com/Packages/com.unity.entities@1.0/manual/index.html>
- Michele Caini，EnTT，GitHub。<https://github.com/skypjack/entt>
- Wikipedia，“Entity component system”。<https://en.wikipedia.org/wiki/Entity_component_system>
