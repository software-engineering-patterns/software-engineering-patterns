---
title: Entity Component System
slug: entity-component-system
category: architecture
kind: pattern
summary: Model a simulation as plain entity identifiers, data-only components attached to them, and systems that run behavior over every entity holding a given set of components.
aliases:
  - ECS
  - Entity-component-system
tags:
  - game-development
  - data-oriented-design
  - composition
  - performance
related:
  - composition-over-inheritance
  - type-object
  - flyweight
  - object-pool
  - extension-object
  - observer
---

# Entity Component System

## Summary

Entity Component System (ECS) separates identity, data, and behavior into three distinct things. An entity is only an ID. Components are plain data structures attached to entities, such as \`Position\`, \`Velocity\`, or \`Health\`. Systems are functions that run every frame or tick over all entities that have a particular combination of components. The result is flexible composition without class hierarchies, and data laid out in a way that modern processors can chew through quickly.

## Also known as

ECS, entity-component-system. It is sometimes loosely called an "entity system" or "component-based architecture", although those names also cover the older style in which components are objects with their own update methods.

## Intent

Let you build many kinds of game or simulation objects by combining small, reusable pieces of data, keep behavior in a small number of systems that each do one job across all relevant entities, and store data so that those systems can iterate over it efficiently.

## Problem

Suppose you are building an action game with an object-oriented hierarchy. You start with \`GameObject\`, then \`Character extends GameObject\`, \`Player extends Character\`, \`Enemy extends Character\`. Then design asks for a breakable crate that has health but does not move, a turret that shoots but does not move, a homing missile that moves and explodes but has no health, and a "possessed crate" that moves like an enemy and breaks like a crate. Every new idea forces you to reshuffle the hierarchy or duplicate code, because inheritance can share behavior along only one axis. Soon \`GameObject\` has thirty optional fields and an \`update\` method full of flags. This is the classic diamond-and-blob problem that pushed game studios toward [composition over inheritance](https://en.wikipedia.org/wiki/Composition_over_inheritance).

The first fix, putting component objects with their own \`update\` methods inside each game object, solves the modeling problem but leaves another. With ten thousand objects, each frame calls ten thousand virtual \`update\` methods, each chasing pointers to components scattered across the heap. The processor spends much of its time waiting for memory, because nothing is laid out for [locality of reference](https://en.wikipedia.org/wiki/Locality_of_reference). The game is slow even though each update does very little.

## Context and forces

- **Object kinds multiply combinatorially.** Designers want to mix capabilities freely, often from data files, without programmer changes.
- **Inheritance shares along one axis only.** Cross-cutting capabilities (moves, burns, can be picked up) do not fit a tree.
- **Thousands of objects update every frame.** A 60 frames-per-second budget is about 16 milliseconds for everything.
- **Memory access dominates performance.** Iterating packed arrays is far faster than following pointers, because of [CPU caches](https://en.wikipedia.org/wiki/CPU_cache).
- **Behavior often spans several components.** Movement needs position and velocity; damage needs health and an effect.
- **Order of updates matters.** Input before movement, movement before collision, collision before rendering.

## Solution

Split the object into three roles and keep them strictly apart.

The participants are:

- **Entity**: a unique identifier, often just an integer (sometimes with a generation counter to detect stale IDs). It has no data and no behavior of its own.
- **Component**: a plain data record of one aspect, such as position, velocity, health, sprite, or "player controlled". Components have no methods beyond trivial helpers. An entity's "type" is simply the set of components it has.
- **System**: a function that queries for all entities with a given set of components and processes them. The movement system reads \`Velocity\` and writes \`Position\` for every entity that has both. Systems run in a defined order every tick.
- **World** (or registry): owns all entities and component storage, answers queries, and handles creation and destruction.

Storage is where ECS implementations differ most. In archetype-based designs (Unity Entities, Bevy, Flecs), entities with the same set of components are stored together in tables with one column per component, so a query walks contiguous arrays. In sparse-set designs (EnTT, and the example below), each component type has its own packed array plus an index from entity to slot. Both turn "update all moving things" into a tight loop over packed data, which is the heart of [data-oriented design](https://en.wikipedia.org/wiki/Data-oriented_design).

## Structure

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

The game loop calls each system in order once per frame. Systems never call each other and never hold entity state; they read and write component stores through queries. Entity 3 might have only a \`Position\` (a static crate), so the movement system never sees it, while the render system still draws it. Adding a new capability means adding a component and, if needed, a system, without touching any existing entity "class".

## Example

This TypeScript implementation uses sparse-set storage and typed component keys so that queries are fully type-checked. Real engines add archetypes, change detection, and parallel scheduling, but the shape is the same.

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

Here is a small game built on it. Notice that there is no \`Player\` or \`Slime\` class; each entity is whatever its components say it is.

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

A few things to notice. The crate has no `Velocity`, so the movement system skips it without any `if (canMove)` check. Poison is a component that is added and later removed, which changes an entity's behavior at runtime without changing its type. Destruction is deferred to `flush` so systems can safely destroy entities in the middle of a query. And each system is a short, focused function you can test by building a tiny world with three entities and calling it once.

## When to use

- You are building a game or simulation with many object kinds that share capabilities in overlapping, non-hierarchical ways.
- Thousands to millions of entities update every tick, and performance depends on iterating data efficiently.
- Designers or modders should be able to define new object kinds from data by combining components.
- Behavior naturally works across sets of objects (physics, AI, rendering, networking replication) rather than inside a single object.
- You want deterministic, ordered simulation steps that are easy to profile, parallelize, or replay.

## When to not use

- Business applications built around requests and transactions, such as orders or invoices. Their objects have stable, well-understood shapes, and a [Domain Model](../domain-model/) or plain services serve better.
- Small games or prototypes with a handful of object kinds. A few classes, or objects with components as in [Composition over Inheritance](../composition-over-inheritance/), are simpler.
- Logic that is mostly event-driven and sparse (a turn-based card game), where iterating every entity each frame wastes effort.
- Code whose invariants must be enforced by encapsulation. ECS deliberately exposes component data to every system, so you lose the object as a guardian of its own state.
- When you are working inside an engine whose main model is not ECS; fighting the engine costs more than ECS saves.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Free composition of capabilities without class hierarchies | Behavior for one "thing" is spread across many systems, which is harder to follow |
| Cache-friendly data layout and tight loops over packed arrays | No encapsulation: any system can change any component's data |
| Systems are small, focused, and easy to test in isolation | System ordering and implicit dependencies between systems need careful management |
| New object kinds can be defined in data, at runtime | Structural changes (adding or removing components) can be costly in archetype storage |
| Natural fit for parallel execution when systems touch disjoint components | Debugging tools must reconstruct "what is this entity?" from scattered data |
| Easy serialization, networking, and replay, since state is plain data | Unfamiliar to developers used to object-oriented design |

The central tension is between flexibility and performance on one side and local reasoning on the other. Object-oriented design puts everything about a thing in one place and guards it; ECS scatters a thing's data across stores and its behavior across systems so that the machine, and the designers, can treat all things uniformly. That pays off handsomely when you have many objects and many combinations. It costs clarity when you have few, so choose ECS for the scale and variety of your simulation, not as a default architecture.

## Implementation notes

- **Prefer archetypes for iteration-heavy workloads, sparse sets for churn.** Archetype tables make queries fast but moving an entity between tables when components change is expensive. Sparse sets make adds and removes cheap but scatter multi-component queries.
- **Use generational IDs.** Pair the index with a generation counter so that a stale reference to a destroyed entity cannot silently point at a recycled one.
- **Defer structural changes.** Buffer spawns, destroys, and component additions in a command buffer applied between systems, as `flush` does above.
- **Use tag components.** Empty components like `PlayerControlled` or `Frozen` are cheap markers that drive queries.
- **Make ordering explicit.** Name system stages (input, simulation, physics, render) and declare dependencies rather than relying on registration order.
- **Store prototypes as data.** A "goblin" can be a template of components loaded from a file, related to the [Type Object](../type-object/) pattern, while shared immutable data such as meshes is referenced as a [Flyweight](../flyweight/).
- **Reuse memory.** Recycling entity IDs and component slots plays the role of an [Object Pool](../object-pool/).

## Known uses

- Unity's Entities package, part of its Data-Oriented Technology Stack (DOTS), uses archetype-based ECS.
- The Bevy game engine in Rust is built around an archetype-based ECS with automatic parallel scheduling of systems.
- EnTT, a C++ library used in Minecraft (Bedrock Edition), implements sparse-set ECS.
- Flecs is a C and C++ ECS with archetypes, relationships between entities, and a query language.
- Blizzard described Overwatch's gameplay architecture as ECS in a GDC 2017 talk by Timothy Ford.
- Scott Bilas's GDC 2002 talk on the data-driven game object system of Dungeon Siege is an influential precursor of the component approach.

## Related patterns

- [Composition over Inheritance](../composition-over-inheritance/): the principle ECS takes to its logical end.
- [Type Object](../type-object/): defines kinds of entities in data, often as component templates.
- [Flyweight](../flyweight/): shares heavy immutable data, such as meshes and textures, between entities.
- [Object Pool](../object-pool/): the reuse of entity IDs and component storage.
- [Extension Object](../extension-object/): attaches capabilities to objects at runtime, the object-oriented cousin of adding components.
- [Observer](../observer/): often used alongside ECS for sparse events (an entity died) that should not be polled every frame.

## References and further reading

- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, chapters "Component" and "Data Locality". <https://gameprogrammingpatterns.com/component.html> and <https://gameprogrammingpatterns.com/data-locality.html>
- Adam Martin, "Entity Systems are the future of MMOG development", t-machine.org, 2007. <http://t-machine.org/index.php/2007/09/03/entity-systems-are-the-future-of-mmog-development-part-1/>
- Scott Bilas, "A Data-Driven Game Object System", Game Developers Conference, 2002.
- Timothy Ford, "Overwatch Gameplay Architecture and Netcode", Game Developers Conference, 2017. <https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and>
- Richard Fabian, *Data-Oriented Design*, 2018. <https://www.dataorienteddesign.com/dodbook/>
- Mike Acton, "Data-Oriented Design and C++", CppCon, 2014.
- Unity Technologies, Unity Entities package documentation. <https://docs.unity3d.com/Packages/com.unity.entities@1.0/manual/index.html>
- Michele Caini, EnTT, GitHub. <https://github.com/skypjack/entt>
- Wikipedia, "Entity component system". <https://en.wikipedia.org/wiki/Entity_component_system>
