---
title: Vector de versiones
slug: vector-de-versiones
category: distributed-systems
kind: pattern
summary: Adjunta a cada valor guardado un mapa de ID de réplica a contador de actualizaciones, para que comparar dos mapas te diga si una versión reemplaza a la otra o si se escribieron de forma concurrente y están en conflicto.
aliases:
  - Vectores de versiones
  - Reloj vectorial (en sentido amplio)
  - Version Vector
  - Version vectors
  - Vector clock (loosely)
tags:
  - logical-time
  - causality
  - conflict-detection
  - replication
  - distributed-systems
related:
  - reloj-de-lamport
  - reloj-lógico-híbrido
  - replicación-sin-líder
  - replicación-multilíder
  - tipo-de-datos-replicado-libre-de-conflictos
  - valor-versionado
  - diseminación-por-chismes
  - quórum
---
# Vector de versiones

## Resumen

Un vector de versiones es un mapa pequeño, con un contador por réplica, adjunto a cada versión de un dato. Una réplica que acepta una escritura incrementa su propia entrada. Comparar dos vectores entrada por entrada te dice una de tres cosas: una versión desciende de la otra y puede reemplazarla, son idénticas, o ninguna desciende de la otra, lo que significa que se escribieron de forma concurrente y tienes un conflicto que resolver. Esa tercera respuesta es lo que una sola marca de tiempo nunca puede darte.

## También conocido como

Vectores de versiones (version vectors). La gente suele decir «reloj vectorial» (vector clock), y la estructura de datos es la misma, pero el propósito difiere: un [reloj vectorial](https://en.wikipedia.org/wiki/Vector_clock) rastrea la causalidad entre eventos y mensajes en procesos, mientras que un vector de versiones rastrea la historia de actualizaciones de datos replicados. Parker y sus colegas presentaron los vectores de versiones en 1983 para detectar copias en conflicto de archivos replicados.

## Intención

Permitir que las réplicas que aceptan escrituras de forma independiente decidan, sin coordinación, si dos versiones del mismo dato están ordenadas o en conflicto, para que puedan descartar de forma segura las versiones obsoletas y sacar a la luz los conflictos genuinos en lugar de perderlos.

## Problema

Una empresa de servicio de campo les da a sus técnicos tabletas que funcionan sin conexión en sótanos y sitios rurales. Cada tableta guarda una copia local de las órdenes de trabajo que tiene asignadas y se sincroniza con las oficinas centrales cuando consigue señal. La orden de trabajo WO-5512 está asignada a dos técnicos.

Ambas tabletas descargan la orden mientras dice «programada». En el sótano, el técnico A la marca «en progreso» y anota «se reemplazó el filtro». Al otro lado de la ciudad, la técnica B, que tampoco tiene señal, la marca «en espera» y anota «falta una pieza». Después, ambas tabletas se sincronizan.

Si las oficinas centrales conservan la escritura que tenga la marca de tiempo más tardía, las notas de uno de los técnicos desaparecen sin dejar rastro. Un [Reloj de Lamport](../reloj-de-lamport/) o un [Reloj lógico híbrido](../reloj-lógico-híbrido/) no lo hacen mejor: ambos dan un orden total, así que una escritura «gana» igualmente y la otra se descarta en silencio. Y aun así, a veces más tarde de verdad significa más nuevo: si el técnico A edita la orden dos veces, la segunda edición debería simplemente reemplazar a la primera.

Necesitas una marca de versión que pueda distinguir «esta edición se hizo conociendo aquella» de «estas dos ediciones nunca se vieron».

## Contexto y fuerzas

- **Las réplicas aceptan escrituras de forma independiente.** Los dispositivos sin conexión, la [Replicación multilíder](../replicación-multilíder/) y la [Replicación sin líder](../replicación-sin-líder/) permiten que se creen dos versiones sin ninguna comunicación entre ellas.
- **La mayoría de las escrituras no son conflictos.** Las ediciones secuenciales deberían reemplazarse entre sí automáticamente, sin molestar a nadie.
- **Los conflictos reales no deben perderse.** Las ediciones independientes de dos personas son información, y el negocio necesita ambas.
- **Sin reloj global ni coordinador.** La comparación debe funcionar solo a partir de las dos versiones.
- **Los metadatos tienen un coste.** Lo que adjuntes a cada valor se guarda, se transmite y se compara en cada sincronización.
- **El conjunto de réplicas cambia.** Se agregan y se retiran dispositivos; se reemplazan servidores.

## Solución

Dale a cada réplica un ID único. Adjunta a cada versión guardada un mapa de ID de réplica a contador. Las entradas faltantes cuentan como cero.

- **Escritura local**: toma el vector de todo lo que esta réplica tiene actualmente para el dato (fusionado, ver abajo), incrementa la entrada de esta réplica y marca la nueva versión con el resultado. La nueva versión reemplaza todo lo que vio quien escribió.
- **Compara** dos vectores `a` y `b`:
  - `a` está **antes** de `b` si cada entrada de `a` es menor o igual a la entrada correspondiente de `b`, y al menos una es estrictamente menor. Entonces `b` reemplaza a `a`.
  - Son **iguales** si cada entrada coincide.
  - Son **concurrentes** si `a` tiene alguna entrada mayor que la de `b` y `b` tiene alguna entrada mayor que la de `a`.
- **Fusiona** dos vectores tomando el máximo de cada entrada. El vector fusionado describe una versión que ha visto ambas historias.
- **Sincroniza**: cuando las réplicas intercambian versiones, cada una conserva cada versión que no esté reemplazada por otra. Las versiones concurrentes se conservan una junto a otra como «hermanas».
- **Resuelve**: una aplicación, una persona usuaria o una función de fusión combina las hermanas en un solo valor y lo escribe con el vector fusionado, que las reemplaza a todas.

Estas comparaciones definen un [orden parcial](https://en.wikipedia.org/wiki/Partially_ordered_set), no uno total, y ese es el punto: «concurrente» es una respuesta real.

Los participantes son:

- **Réplica**: cualquier nodo o dispositivo que acepta escrituras y tiene un ID.
- **Vector de versiones**: el mapa por versión de ID de réplica a contador.
- **Conjunto de hermanas**: la colección de versiones mutuamente concurrentes que una réplica tiene para un dato.
- **Resolutor**: el código o la persona que convierte las hermanas en una sola versión nueva.

## Estructura

```mermaid
flowchart LR
    HQ1["HQ writes 'scheduled'<br/>{hq:1}"] --> A1["Tablet A: 'in progress'<br/>{hq:1, tabA:1}"]
    HQ1 --> B1["Tablet B: 'on hold'<br/>{hq:1, tabB:1}"]
    A1 --> S["HQ after sync: two siblings<br/>concurrent"]
    B1 --> S
    S --> R["Resolved at HQ<br/>{hq:2, tabA:1, tabB:1}"]
```

Las oficinas centrales escriben la orden con `{hq:1}`. Cada tableta edita su copia sin conexión, produciendo `{hq:1, tabA:1}` y `{hq:1, tabB:1}`. Ningún vector es al menos tan grande como el otro en cada entrada, así que cuando ambos llegan a las oficinas centrales se conservan como hermanas. Una persona despachadora revisa ambas notas y escribe una orden fusionada. Su vector `{hq:2, tabA:1, tabB:1}` domina a ambas hermanas, así que cuando se sincroniza de vuelta a las tabletas, estas reemplazan automáticamente sus copias con él.

## Ejemplo

Las operaciones del vector son funciones puras sobre objetos simples.

```typescript
export type VersionVector = Readonly<Record<string, number>>;
export type Causality = "before" | "after" | "equal" | "concurrent";

export function compareVersions(a: VersionVector, b: VersionVector): Causality {
  let aAhead = false;
  let bAhead = false;
  for (const id of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[id] ?? 0;
    const y = b[id] ?? 0;
    if (x > y) aAhead = true;
    else if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

export function mergeVersions(a: VersionVector, b: VersionVector): VersionVector {
  const merged: Record<string, number> = { ...a };
  for (const [id, counter] of Object.entries(b)) merged[id] = Math.max(merged[id] ?? 0, counter);
  return merged;
}

export function increment(v: VersionVector, replicaId: string): VersionVector {
  return { ...v, [replicaId]: (v[replicaId] ?? 0) + 1 };
}
```

Cada réplica, servidor o tableta, guarda un conjunto de hermanas por dato. Una escritura local reemplaza todo lo que la réplica tiene actualmente, porque la persona que escribe lo ha visto. Sincronizar conserva solo las versiones que nada más reemplaza.

```typescript
export interface Sibling<T> {
  value: T;
  version: VersionVector;
}

function reconcile<T>(candidates: Sibling<T>[]): Sibling<T>[] {
  const kept: Sibling<T>[] = [];
  for (const c of candidates) {
    const superseded = candidates.some((o) => compareVersions(c.version, o.version) === "before");
    const duplicate = kept.some((k) => compareVersions(c.version, k.version) === "equal");
    if (!superseded && !duplicate) kept.push(c);
  }
  return kept;
}

export class OfflineReplica<T> {
  private readonly items = new Map<string, Sibling<T>[]>();

  constructor(readonly replicaId: string) {}

  read(key: string): readonly Sibling<T>[] {
    return this.items.get(key) ?? [];
  }

  write(key: string, value: T): Sibling<T> {
    const seen = this.read(key).reduce<VersionVector>((acc, s) => mergeVersions(acc, s.version), {});
    const sibling = { value, version: increment(seen, this.replicaId) };
    this.items.set(key, [sibling]);
    return sibling;
  }

  syncFrom(other: OfflineReplica<T>): void {
    for (const [key, theirs] of other.items) {
      this.items.set(key, reconcile([...this.read(key), ...theirs]));
    }
  }
}
```

Ahora el escenario del problema:

```typescript
interface WorkOrder {
  status: "scheduled" | "in-progress" | "on-hold" | "done";
  notes: string[];
}

const hq = new OfflineReplica<WorkOrder>("hq");
const tabletA = new OfflineReplica<WorkOrder>("tab-17");
const tabletB = new OfflineReplica<WorkOrder>("tab-22");

hq.write("WO-5512", { status: "scheduled", notes: [] });
tabletA.syncFrom(hq);
tabletB.syncFrom(hq);

// Both technicians work offline.
tabletA.write("WO-5512", { status: "in-progress", notes: ["Replaced filter"] });
tabletB.write("WO-5512", { status: "on-hold", notes: ["Part missing"] });

hq.syncFrom(tabletA);
hq.syncFrom(tabletB);
const siblings = hq.read("WO-5512");
console.log(siblings.length); // 2: the edits were concurrent, both are kept

// A dispatcher (or a merge function) resolves the conflict.
const resolved = hq.write("WO-5512", {
  status: "on-hold",
  notes: siblings.flatMap((s) => s.value.notes),
});
console.log(resolved.version); // { hq: 2, "tab-17": 1, "tab-22": 1 }

tabletA.syncFrom(hq);
console.log(tabletA.read("WO-5512").length); // 1: the resolution supersedes the tablet's edit
```

Si el técnico A hubiera editado dos veces antes de sincronizar, el vector de la segunda edición `{hq:1, "tab-17":2}` simplemente habría reemplazado al primero. Solo las ediciones que nunca se vieron producen hermanas.

## Cuándo usarlo

- Varias réplicas aceptan escrituras sin coordinarse: apps que funcionan primero sin conexión, bases de datos multilíder multirregión, almacenes sin líder al estilo Dynamo.
- Perder una escritura concurrente es inaceptable, y prefieres mostrar un conflicto o fusionarlo antes que descartarlo.
- Necesitas distinguir «más nuevo» de «concurrente» para decidir qué puede descartar la antientropía o la sincronización.
- El número de réplicas que escriben un dato dado es modesto (servidores, regiones o los pocos dispositivos de una persona), así que los vectores se mantienen pequeños.
- Estás construyendo la sincronización de archivos, documentos o registros, el escenario para el que Parker y sus colegas diseñaron los vectores de versiones.

## Cuándo no usarlo

- Todas las escrituras pasan por un solo líder; el orden del registro del líder ya lo decide todo. Consulta [Líder y seguidores](../líder-y-seguidores/).
- Gana el último escritor es aceptable para los datos (entradas de caché, estatus de presencia, lecturas de sensores). Un [Reloj de Lamport](../reloj-de-lamport/) o un [Reloj lógico híbrido](../reloj-lógico-híbrido/) es mucho más barato.
- El tipo de datos puede fusionarse automáticamente por sí solo. Un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) elimina la necesidad de hermanas y de resolución manual, aunque muchos CRDT usan vectores de versiones por dentro.
- Miles de clientes de vida corta obtendrían cada uno una entrada. Los vectores crecen sin límite; usa IDs del lado del servidor o vectores de versiones punteados en su lugar.
- Nadie va a resolver nunca las hermanas. Detectar los conflictos solo sirve si algo actúa sobre ellos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta exactamente las escrituras concurrentes, sin relojes ni coordinación | Los metadatos crecen con el número de réplicas que han escrito un dato |
| Las actualizaciones secuenciales se reemplazan entre sí automáticamente | Las aplicaciones deben gestionar las hermanas y proporcionar la lógica de resolución |
| Permite que la sincronización y la antientropía descarten de forma segura las versiones obsoletas | Quitar de forma segura los IDs de réplicas retiradas requiere cuidado |
| La comparación y la fusión son operaciones locales y simples | Los vectores por servidor no pueden distinguir a los clientes concurrentes que escriben a través de un mismo servidor |
| Funciona a través de particiones, periodos sin conexión y enlaces multirregión | Las hermanas pueden acumularse si los clientes escriben sin leer primero |

La tensión central está entre la precisión y el coste. Una marca de tiempo de Lamport es un número y toma una decisión por ti; un vector de versiones es un mapa y te obliga a decidir. Ese es un buen intercambio cuando las escrituras concurrentes son raras pero valiosas, y uno malo cuando son frecuentes y desechables. Mantén pequeños los vectores asignando las entradas a réplicas estables en lugar de a cada cliente, e invierte en la resolución: una función de fusión para los casos comunes y una interfaz de usuario clara para el resto.

## Notas de implementación

- **Usa IDs de réplica estables y únicos.** Reutilizar un ID después de borrar un dispositivo puede hacer que las escrituras nuevas parezcan antiguas.
- **Lee antes de escribir.** Una escritura debe llevar el vector fusionado de lo que vio quien escribe, o parecerá concurrente con todo.
- **Cuidado con los vectores por servidor en los almacenes mediados por servidor.** Si dos clientes escriben a través del mismo servidor, un vector de versiones simple no puede distinguir sus escrituras. Los vectores de versiones punteados (dotted version vectors), de Almeida, Baquero y sus colegas, resuelven esto y Riak los adoptó.
- **Poda con cuidado.** Quitar entradas para mantener pequeños los vectores puede hacer que los descendientes parezcan concurrentes o, peor, que las versiones concurrentes parezcan ordenadas. Prefiere podar solo las entradas más antiguas que cualquier versión que todavía pudiera estar en tránsito.
- **Codifica de forma compacta.** Ordena las entradas por ID para tener una forma canónica, lo que también simplifica las revisiones de igualdad y el hashing.
- **Prueba el orden parcial.** Las pruebas basadas en propiedades deberían revisar que la fusión sea conmutativa, asociativa e idempotente, y que una versión escrita siempre esté «después» de sus entradas.

## Usos conocidos

- Parker y sus colegas, en el grupo de Gerald Popek en UCLA (que también construyó el sistema operativo distribuido LOCUS), presentaron los vectores de versiones para detectar copias en conflicto de archivos replicados después de particiones de red.
- El artículo Dynamo de Amazon describe relojes vectoriales adjuntos a los objetos, con hermanas que se devuelven al cliente para su reconciliación (el ejemplo del carrito de compras).
- Riak adjunta un contexto causal a los objetos, usando relojes vectoriales y después vectores de versiones punteados, y expone las hermanas a los clientes.
- El catálogo de Joshi describe los vectores de versiones para un almacén de clave-valor sin líder, conservando los valores concurrentes para que el cliente los resuelva.

## Patrones relacionados

- [Reloj de Lamport](../reloj-de-lamport/): un contador para todo el sistema; lo ordena todo pero no puede detectar la concurrencia.
- [Reloj lógico híbrido](../reloj-lógico-híbrido/): agrega tiempo físico a un reloj de Lamport; sigue siendo un orden total, así que sigue sin detectar conflictos.
- [Replicación sin líder](../replicación-sin-líder/): un hogar común para los vectores de versiones, donde cualquier réplica puede aceptar una escritura.
- [Replicación multilíder](../replicación-multilíder/): los líderes en regiones distintas aceptan escrituras de forma independiente y necesitan detectar conflictos.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): fusiona automáticamente las actualizaciones concurrentes en lugar de conservar hermanas.
- [Valor versionado](../valor-versionado/): conserva los valores bajo versiones; un vector de versiones es un tipo de versión más rico.
- [Diseminación por chismes](../diseminación-por-chismes/): la antientropía sobre chismes compara vectores de versiones para decidir qué enviar.
- [Quórum](../quórum/): las lecturas por quórum en los almacenes sin líder pueden devolver hermanas concurrentes que los vectores de versiones identifican.

## Referencias y lecturas adicionales

- Douglas Parker, Gerald J. Popek, Gerard Rudisin, Allen Stoughton, Bruce J. Walker, Evelyn Walton, Johanna M. Chow, David Edwards, Stephen Kiser y Charles Kline, «Detection of Mutual Inconsistency in Distributed Systems», *IEEE Transactions on Software Engineering* SE-9(3), 1983.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Capítulo «Version Vector». <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Version Vector», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- Paulo Sérgio Almeida, Carlos Baquero, Ricardo Gonçalves, Nuno Preguiça y Victor Fonte, «Scalable and Accurate Causality Tracking for Eventually Consistent Stores», Distributed Applications and Interoperable Systems (DAIS), 2014.
- Carlos Baquero y Nuno Preguiça, «Why Logical Clocks Are Easy», *ACM Queue* 14(1), 2016.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, «Detecting Concurrent Writes». <https://dataintensive.net/>
- Documentación de Riak KV, «Causal Context». <https://docs.riak.com/riak/kv/latest/learn/concepts/causal-context/index.html>
- Wikipedia, «Version vector». <https://en.wikipedia.org/wiki/Version_vector>
