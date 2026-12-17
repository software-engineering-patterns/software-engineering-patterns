---
title: Entidad componente sistema
slug: entidad-componente-sistema
category: architecture
kind: pattern
summary: Modela una simulación como identificadores de entidad simples, componentes que solo contienen datos asociados a ellos y sistemas que ejecutan comportamiento sobre cada entidad que tenga cierto conjunto de componentes.
aliases:
  - ECS
  - Sistema de entidades y componentes
  - Entity Component System
  - Entity-component-system
tags:
  - game-development
  - data-oriented-design
  - composition
  - performance
related:
  - composición-sobre-herencia
  - objeto-tipo
  - peso-ligero
  - pool-de-objetos
  - objeto-de-extensión
  - observador
---
# Entidad componente sistema

## Resumen

El patrón Entidad-Componente-Sistema (ECS) separa la identidad, los datos y el comportamiento en tres cosas distintas. Una entidad es solo un ID. Los componentes son estructuras de datos simples asociadas a las entidades, como \`Position\`, \`Velocity\` o \`Health\`. Los sistemas son funciones que se ejecutan en cada fotograma o tick sobre todas las entidades que tienen una combinación particular de componentes. El resultado es una composición flexible sin jerarquías de clases, y datos dispuestos de una forma que los procesadores modernos pueden recorrer rápido.

## También conocido como

ECS, entity-component-system. A veces se le llama de forma imprecisa «sistema de entidades» o «arquitectura basada en componentes», aunque esos nombres también cubren el estilo más antiguo en el que los componentes son objetos con sus propios métodos de actualización.

## Intención

Permitirte construir muchos tipos de objetos de juego o de simulación combinando piezas de datos pequeñas y reutilizables, mantener el comportamiento en un número pequeño de sistemas que hacen cada uno un trabajo sobre todas las entidades relevantes, y guardar los datos para que esos sistemas puedan iterar sobre ellos de forma eficiente.

## Problema

Supón que estás construyendo un juego de acción con una jerarquía orientada a objetos. Empiezas con \`GameObject\`, luego \`Character extends GameObject\`, \`Player extends Character\`, \`Enemy extends Character\`. Luego diseño pide una caja rompible que tiene salud pero no se mueve, una torreta que dispara pero no se mueve, un misil teledirigido que se mueve y explota pero no tiene salud, y una «caja poseída» que se mueve como un enemigo y se rompe como una caja. Cada idea nueva te obliga a reorganizar la jerarquía o a duplicar código, porque la herencia solo puede compartir comportamiento a lo largo de un eje. Pronto \`GameObject\` tiene treinta campos opcionales y un método \`update\` lleno de banderas. Este es el clásico problema del diamante y la mancha que empujó a los estudios de juegos hacia la [composición sobre herencia](https://en.wikipedia.org/wiki/Composition_over_inheritance).

La primera solución, poner objetos componente con sus propios métodos \`update\` dentro de cada objeto de juego, resuelve el problema de modelado pero deja otro. Con diez mil objetos, cada fotograma llama diez mil métodos \`update\` virtuales, cada uno persiguiendo punteros a componentes dispersos por el heap. El procesador pasa buena parte de su tiempo esperando a la memoria, porque nada está dispuesto para la [localidad de referencia](https://en.wikipedia.org/wiki/Locality_of_reference). El juego es lento aunque cada actualización haga muy poco.

## Contexto y fuerzas

- **Los tipos de objetos se multiplican de forma combinatoria.** Quienes diseñan quieren mezclar capacidades con libertad, a menudo desde archivos de datos, sin cambios por parte de quienes programan.
- **La herencia comparte a lo largo de un solo eje.** Las capacidades transversales (se mueve, se quema, se puede recoger) no caben en un árbol.
- **Miles de objetos se actualizan en cada fotograma.** Un presupuesto de 60 fotogramas por segundo son unos 16 milisegundos para todo.
- **El acceso a memoria domina el rendimiento.** Iterar arrays compactos es mucho más rápido que seguir punteros, debido a las [cachés de la CPU](https://en.wikipedia.org/wiki/CPU_cache).
- **El comportamiento a menudo abarca varios componentes.** El movimiento necesita posición y velocidad; el daño necesita salud y un efecto.
- **El orden de las actualizaciones importa.** La entrada antes que el movimiento, el movimiento antes que las colisiones, las colisiones antes que el renderizado.

## Solución

Divide el objeto en tres roles y mantenlos estrictamente separados.

Los participantes son:

- **Entidad**: un identificador único, a menudo solo un entero (a veces con un contador de generación para detectar IDs obsoletos). No tiene datos ni comportamiento propios.
- **Componente**: un registro de datos simple de un aspecto, como la posición, la velocidad, la salud, el sprite o «controlado por quien juega». Los componentes no tienen métodos más allá de auxiliares triviales. El «tipo» de una entidad es simplemente el conjunto de componentes que tiene.
- **Sistema**: una función que consulta todas las entidades con un conjunto dado de componentes y las procesa. El sistema de movimiento lee \`Velocity\` y escribe \`Position\` para cada entidad que tiene ambos. Los sistemas se ejecutan en un orden definido en cada tick.
- **Mundo** (o registro): es dueño de todas las entidades y del almacenamiento de componentes, responde las consultas y gestiona la creación y la destrucción.

El almacenamiento es donde más difieren las implementaciones de ECS. En los diseños basados en arquetipos (Unity Entities, Bevy, Flecs), las entidades con el mismo conjunto de componentes se guardan juntas en tablas con una columna por componente, así que una consulta recorre arrays contiguos. En los diseños de conjuntos dispersos (EnTT, y el ejemplo de abajo), cada tipo de componente tiene su propio array compacto más un índice de entidad a posición. Ambos convierten «actualiza todas las cosas que se mueven» en un bucle ajustado sobre datos compactos, que es el corazón del [diseño orientado a datos](https://en.wikipedia.org/wiki/Data-oriented_design).

## Estructura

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

El bucle del juego llama a cada sistema en orden una vez por fotograma. Los sistemas nunca se llaman entre sí y nunca guardan el estado de las entidades; leen y escriben los almacenes de componentes mediante consultas. La entidad 3 podría tener solo una \`Position\` (una caja estática), así que el sistema de movimiento nunca la ve, mientras que el sistema de renderizado sí la dibuja. Agregar una capacidad nueva significa agregar un componente y, si hace falta, un sistema, sin tocar ninguna «clase» de entidad existente.

## Ejemplo

Esta implementación en TypeScript usa almacenamiento de conjuntos dispersos y claves de componente tipadas para que las consultas se verifiquen por completo en cuanto a tipos. Los motores reales agregan arquetipos, detección de cambios y planificación en paralelo, pero la forma es la misma.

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

Aquí hay un juego pequeño construido sobre ella. Fíjate en que no hay una clase \`Player\` ni \`Slime\`; cada entidad es lo que digan sus componentes.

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

Algunas cosas que notar. La caja no tiene `Velocity`, así que el sistema de movimiento se la salta sin ninguna verificación `if (canMove)`. El veneno es un componente que se agrega y luego se quita, lo que cambia el comportamiento de una entidad en tiempo de ejecución sin cambiar su tipo. La destrucción se pospone hasta `flush` para que los sistemas puedan destruir entidades con seguridad a mitad de una consulta. Y cada sistema es una función corta y enfocada que puedes probar construyendo un mundo diminuto con tres entidades y llamándola una vez.

## Cuándo usarlo

- Estás construyendo un juego o una simulación con muchos tipos de objetos que comparten capacidades de formas solapadas y no jerárquicas.
- De miles a millones de entidades se actualizan en cada tick, y el rendimiento depende de iterar los datos de forma eficiente.
- Quienes diseñan o hacen mods deberían poder definir tipos de objetos nuevos desde datos combinando componentes.
- El comportamiento funciona de forma natural sobre conjuntos de objetos (física, IA, renderizado, replicación en red) en lugar de dentro de un solo objeto.
- Quieres pasos de simulación deterministas y ordenados que sean fáciles de perfilar, paralelizar o reproducir.

## Cuándo no usarlo

- En aplicaciones de negocio construidas alrededor de solicitudes y transacciones, como pedidos o facturas. Sus objetos tienen formas estables y bien entendidas, y un [Modelo de dominio](../modelo-de-dominio/) o servicios simples sirven mejor.
- En juegos pequeños o prototipos con un puñado de tipos de objetos. Unas cuantas clases, u objetos con componentes como en [Composición sobre herencia](../composición-sobre-herencia/), son más simples.
- En lógica que es sobre todo dirigida por eventos y dispersa (un juego de cartas por turnos), donde iterar cada entidad en cada fotograma desperdicia esfuerzo.
- En código cuyas invariantes deben imponerse mediante el encapsulamiento. ECS expone a propósito los datos de los componentes a cada sistema, así que pierdes al objeto como guardián de su propio estado.
- Cuando trabajas dentro de un motor cuyo modelo principal no es ECS; luchar contra el motor cuesta más de lo que ahorra ECS.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Composición libre de capacidades sin jerarquías de clases | El comportamiento de una «cosa» está repartido entre muchos sistemas, lo que es más difícil de seguir |
| Disposición de datos amigable con la caché y bucles ajustados sobre arrays compactos | Sin encapsulamiento: cualquier sistema puede cambiar los datos de cualquier componente |
| Los sistemas son pequeños, enfocados y fáciles de probar de forma aislada | El orden de los sistemas y las dependencias implícitas entre ellos requieren una gestión cuidadosa |
| Los tipos de objetos nuevos se pueden definir en datos, en tiempo de ejecución | Los cambios estructurales (agregar o quitar componentes) pueden ser costosos en el almacenamiento por arquetipos |
| Encaja de forma natural con la ejecución en paralelo cuando los sistemas tocan componentes disjuntos | Las herramientas de depuración deben reconstruir «¿qué es esta entidad?» a partir de datos dispersos |
| Serialización, red y reproducción fáciles, porque el estado son datos simples | Poco familiar para quienes están acostumbrados al diseño orientado a objetos |

La tensión central está entre la flexibilidad y el rendimiento por un lado y el razonamiento local por el otro. El diseño orientado a objetos pone todo lo de una cosa en un solo lugar y lo protege; ECS dispersa los datos de una cosa entre almacenes y su comportamiento entre sistemas para que la máquina, y quienes diseñan, puedan tratar todas las cosas de forma uniforme. Eso rinde mucho cuando tienes muchos objetos y muchas combinaciones. Cuesta claridad cuando tienes pocos, así que elige ECS por la escala y la variedad de tu simulación, no como arquitectura por defecto.

## Notas de implementación

- **Prefiere los arquetipos para cargas de trabajo con mucha iteración, y los conjuntos dispersos para mucha rotación.** Las tablas de arquetipos hacen rápidas las consultas, pero mover una entidad entre tablas cuando cambian sus componentes es caro. Los conjuntos dispersos hacen baratas las altas y las bajas, pero dispersan las consultas de varios componentes.
- **Usa IDs con generación.** Combina el índice con un contador de generación para que una referencia obsoleta a una entidad destruida no pueda apuntar en silencio a una reciclada.
- **Pospón los cambios estructurales.** Acumula las creaciones, las destrucciones y las adiciones de componentes en un búfer de comandos que se aplica entre sistemas, como hace `flush` arriba.
- **Usa componentes etiqueta.** Los componentes vacíos como `PlayerControlled` o `Frozen` son marcadores baratos que impulsan las consultas.
- **Haz explícito el orden.** Nombra las etapas de los sistemas (entrada, simulación, física, renderizado) y declara las dependencias en lugar de depender del orden de registro.
- **Guarda los prototipos como datos.** Un «goblin» puede ser una plantilla de componentes cargada desde un archivo, relacionada con el patrón [Objeto tipo](../objeto-tipo/), mientras que los datos inmutables compartidos, como las mallas, se referencian como un [Peso ligero](../peso-ligero/).
- **Reutiliza la memoria.** Reciclar los IDs de entidad y las posiciones de los componentes cumple el papel de un [Pool de objetos](../pool-de-objetos/).

## Usos conocidos

- El paquete Entities de Unity, parte de su Data-Oriented Technology Stack (DOTS), usa un ECS basado en arquetipos.
- El motor de juegos Bevy, en Rust, está construido alrededor de un ECS basado en arquetipos con planificación automática de los sistemas en paralelo.
- EnTT, una biblioteca de C++ que se usa en Minecraft (Bedrock Edition), implementa un ECS de conjuntos dispersos.
- Flecs es un ECS para C y C++ con arquetipos, relaciones entre entidades y un lenguaje de consultas.
- Blizzard describió la arquitectura de juego de Overwatch como ECS en una charla de Timothy Ford en la GDC 2017.
- La charla de Scott Bilas en la GDC 2002 sobre el sistema de objetos de juego dirigido por datos de Dungeon Siege es un precursor influyente del enfoque de componentes.

## Patrones relacionados

- [Composición sobre herencia](../composición-sobre-herencia/): el principio que ECS lleva hasta su conclusión lógica.
- [Objeto tipo](../objeto-tipo/): define en datos los tipos de entidades, a menudo como plantillas de componentes.
- [Peso ligero](../peso-ligero/): comparte entre entidades los datos inmutables pesados, como las mallas y las texturas.
- [Pool de objetos](../pool-de-objetos/): la reutilización de los IDs de entidad y del almacenamiento de componentes.
- [Objeto de extensión](../objeto-de-extensión/): agrega capacidades a los objetos en tiempo de ejecución, el primo orientado a objetos de agregar componentes.
- [Observador](../observador/): se usa a menudo junto con ECS para los eventos dispersos (una entidad murió) que no deberían consultarse en cada fotograma.

## Referencias y lecturas adicionales

- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, capítulos «Component» y «Data Locality». <https://gameprogrammingpatterns.com/component.html> y <https://gameprogrammingpatterns.com/data-locality.html>
- Adam Martin, «Entity Systems are the future of MMOG development», t-machine.org, 2007. <http://t-machine.org/index.php/2007/09/03/entity-systems-are-the-future-of-mmog-development-part-1/>
- Scott Bilas, «A Data-Driven Game Object System», Game Developers Conference, 2002.
- Timothy Ford, «Overwatch Gameplay Architecture and Netcode», Game Developers Conference, 2017. <https://www.gdcvault.com/play/1024001/-Overwatch-Gameplay-Architecture-and>
- Richard Fabian, *Data-Oriented Design*, 2018. <https://www.dataorienteddesign.com/dodbook/>
- Mike Acton, «Data-Oriented Design and C++», CppCon, 2014.
- Unity Technologies, documentación del paquete Unity Entities. <https://docs.unity3d.com/Packages/com.unity.entities@1.0/manual/index.html>
- Michele Caini, EnTT, GitHub. <https://github.com/skypjack/entt>
- Wikipedia, «Entity component system». <https://en.wikipedia.org/wiki/Entity_component_system>
