---
title: Tipo de datos replicado libre de conflictos
slug: tipo-de-datos-replicado-libre-de-conflictos
category: distributed-systems
kind: pattern
summary: Modela el estado replicado como un tipo de datos cuyas actualizaciones concurrentes siempre se fusionan en el mismo resultado, para que las réplicas puedan actualizar de forma independiente y aun así converger sin coordinación.
aliases:
  - CRDT
  - Tipo de datos replicado convergente
  - Tipo de datos replicado conmutativo
  - Conflict-Free Replicated Data Type
  - Convergent Replicated Data Type
  - Commutative Replicated Data Type
tags:
  - replication
  - eventual-consistency
  - offline-first
  - collaboration
  - data-structures
related:
  - replicación-multilíder
  - replicación-sin-líder
  - vector-de-versiones
  - diseminación-por-chismes
  - reloj-de-lamport
  - reloj-lógico-híbrido
  - control-de-concurrencia-optimista
---
# Tipo de datos replicado libre de conflictos

## Resumen

Un tipo de datos replicado libre de conflictos (CRDT) es una estructura de datos, como un contador, un conjunto, un mapa o una secuencia de texto, diseñada para que las réplicas puedan aplicar actualizaciones de forma local sin coordinación y aun así llegar al mismo estado una vez que han visto las mismas actualizaciones. La fusión está integrada en el tipo y tiene garantía matemática de converger, así que no hay un paso de resolución de conflictos que hacer mal.

## También conocido como

CRDT. Shapiro y sus colegas distinguen dos estilos: los tipos de datos replicados convergentes (CvRDTs), que envían estados completos y los fusionan, y los tipos de datos replicados conmutativos (CmRDTs), que envían operaciones que conmutan. A ambos se les llama CRDTs.

## Intención

Permitir que cualquier réplica acepte escrituras en cualquier momento, incluso sin conexión, y garantizar que todas las réplicas converjan al mismo valor correcto sin candados, consenso ni manejadores de conflictos específicos de la aplicación.

## Problema

Una cadena minorista opera terminales de punto de venta en cada tienda. La red hacia el corporativo se cae varias veces por semana, y la regla de negocio es clara: las cajas deben seguir vendiendo. Cada terminal necesita una copia local y escribible de dos cosas: el conteo de unidades vendidas por producto (para el reabastecimiento) y el conjunto de códigos promocionales activos, que los gerentes agregan y quitan en cualquier tienda.

Con la [Replicación multilíder](../replicación-multilíder/) y gana el último escritor, ambas cosas salen mal. La tienda A vende 3 unidades de un producto y la tienda B vende 5 mientras están desconectadas; ambas escriben sus nuevos totales, gana la marca de tiempo posterior, y el corporativo cree que se vendieron 5 unidades en lugar de 8. Una gerente de la tienda A quita el código SPRING10 mientras un gerente de la tienda B, sin saberlo, agrega SUMMER15; gana el último escritor sobre el conjunto completo conserva el conjunto de una tienda y borra el cambio de la otra.

Podrías escribir una función de fusión personalizada para cada tipo de registro, pero las fusiones personalizadas son famosas por ser fáciles de hacer mal de forma sutil: deben dar la misma respuesta sin importar el orden en que lleguen las actualizaciones, y sin importar si una actualización llega dos veces.

## Contexto y fuerzas

- **Las escrituras deben tener éxito de forma local.** Los clientes sin conexión, los dispositivos de borde y los despliegues multirregión no pueden esperar a la coordinación.
- **Las actualizaciones llegan en cualquier orden, posiblemente duplicadas.** Los chismes, los reintentos y los dispositivos que se reconectan reordenan y repiten los mensajes.
- **Las fusiones deben converger.** Cada réplica que haya visto las mismas actualizaciones debe llegar al mismo estado, o el sistema se separa para siempre.
- **La intención debe sobrevivir.** Converger no basta; "8 unidades vendidas" es correcto y "5 unidades vendidas" es convergente pero incorrecto.
- **Los metadatos cuestan espacio.** Rastrear quién hizo qué para llegar a una fusión correcta agrega una sobrecarga por réplica o por elemento.
- **No toda invariante puede fusionarse.** "Las existencias nunca bajan de cero" necesita coordinación; ningún tipo de datos puede hacerla cumplir de forma local.

## Solución

Elige, o diseña, un tipo de datos cuya fusión tenga tres propiedades. Para los CRDTs basados en estado, la función de fusión debe ser:

- **[Conmutativa](https://en.wikipedia.org/wiki/Commutative_property)**: merge(a, b) es igual a merge(b, a), así que el orden de llegada no importa.
- **Asociativa**: merge(merge(a, b), c) es igual a merge(a, merge(b, c)), así que la agrupación no importa.
- **[Idempotente](https://en.wikipedia.org/wiki/Idempotence)**: merge(a, a) es igual a a, así que los duplicados no importan.

Formalmente, los estados forman una [semirretícula](https://en.wikipedia.org/wiki/Semilattice) de unión y la fusión calcula la mínima cota superior. Cada actualización local debe mover el estado "hacia arriba" en esa retícula. Bajo esas condiciones, dos réplicas cualesquiera que hayan recibido el mismo conjunto de actualizaciones, en cualquier orden y cualquier número de veces, tienen el mismo estado. Shapiro y sus colegas llaman a esto consistencia eventual fuerte.

El catálogo de tipos probados es el valor práctico del patrón:

- **G-Counter** (contador que solo crece): una ranura por réplica; cada réplica incrementa solo su propia ranura; la fusión toma el máximo por ranura; el valor es la suma.
- **PN-Counter**: dos G-Counters, uno para los incrementos y otro para los decrementos; el valor es su diferencia.
- **LWW-Register**: un solo valor con una marca de tiempo; la fusión conserva la marca de tiempo más alta. Úsalo solo donde perder una escritura concurrente sea aceptable.
- **MV-Register** (registro multivalor): conserva todos los valores concurrentes, como hermanos, para que la aplicación elija.
- **OR-Set** (conjunto observed-remove): cada adición recibe una etiqueta única; un quitado borra solo las etiquetas que ha observado. Por lo tanto, una adición concurrente sobrevive a un quitado ("gana la adición").
- **CRDTs de secuencia** (RGA, Logoot y las estructuras dentro de Yjs y Automerge): listas ordenadas para la edición colaborativa de texto.
- **Mapas** de cualquiera de los anteriores, fusionados clave por clave.

Los participantes son:

- **Réplicas**: cada una tiene una copia completa del estado del CRDT y lo actualiza de forma local.
- **Tipo CRDT**: define el estado, las operaciones de actualización local, la función de consulta y la fusión.
- **Diseminación**: cualquier canal que eventualmente entregue cada estado u operación a cada réplica, como la [Diseminación por chismes](../diseminación-por-chismes/), un broker de mensajes o la sincronización al reconectarse.

## Estructura

```mermaid
flowchart LR
    subgraph StoreA[Store A terminal]
      A1["sold: {A:3, B:0}"]
    end
    subgraph StoreB[Store B terminal]
      B1["sold: {A:0, B:5}"]
    end
    subgraph HQ[Headquarters]
      H["merge = per-slot max: {A:3, B:5}, value 8"]
    end
    A1 -->|sync when online| H
    B1 -->|sync when online| H
    H -->|merged state| A1
    H -->|merged state| B1
```

Cada terminal incrementa solo su propia ranura en un G-Counter mientras está sin conexión. Cada vez que los estados se encuentran, en cualquier dirección, en cualquier orden y cualquier número de veces, se fusionan tomando el máximo por ranura. Cada réplica termina con el mismo estado y el total correcto de 8.

## Ejemplo

El siguiente TypeScript implementa un PN-Counter para las unidades vendidas (permitiendo los reembolsos como decrementos) y un OR-Set para los códigos promocionales. Los estados son JSON simple para que puedan guardarse y enviarse por la red tal cual.

```typescript
type ReplicaId = string;

// ---- PN-Counter ----
export interface PNCounterState {
  inc: Record<ReplicaId, number>;
  dec: Record<ReplicaId, number>;
}

export const PNCounter = {
  empty(): PNCounterState {
    return { inc: {}, dec: {} };
  },
  increment(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use decrement for negative amounts");
    return { ...s, inc: { ...s.inc, [replica]: (s.inc[replica] ?? 0) + by } };
  },
  decrement(s: PNCounterState, replica: ReplicaId, by = 1): PNCounterState {
    if (by < 0) throw new RangeError("use increment for negative amounts");
    return { ...s, dec: { ...s.dec, [replica]: (s.dec[replica] ?? 0) + by } };
  },
  value(s: PNCounterState): number {
    const sum = (m: Record<ReplicaId, number>) => Object.values(m).reduce((a, b) => a + b, 0);
    return sum(s.inc) - sum(s.dec);
  },
  merge(a: PNCounterState, b: PNCounterState): PNCounterState {
    return { inc: maxMerge(a.inc, b.inc), dec: maxMerge(a.dec, b.dec) };
  },
};

function maxMerge(a: Record<ReplicaId, number>, b: Record<ReplicaId, number>): Record<ReplicaId, number> {
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
}

// ---- OR-Set (add-wins) ----
export interface ORSetState {
  adds: Record<string, string[]>; // element -> unique tags of adds
  removed: string[];               // tags whose adds were observed and removed
}

export const ORSet = {
  empty(): ORSetState {
    return { adds: {}, removed: [] };
  },
  add(s: ORSetState, element: string, replica: ReplicaId): ORSetState {
    const tag = `${replica}:${crypto.randomUUID()}`;
    return { ...s, adds: { ...s.adds, [element]: [...(s.adds[element] ?? []), tag] } };
  },
  remove(s: ORSetState, element: string): ORSetState {
    // Remove only the tags this replica has seen; concurrent adds elsewhere survive.
    return { ...s, removed: [...new Set([...s.removed, ...(s.adds[element] ?? [])])] };
  },
  has(s: ORSetState, element: string): boolean {
    const removed = new Set(s.removed);
    return (s.adds[element] ?? []).some((tag) => !removed.has(tag));
  },
  values(s: ORSetState): string[] {
    return Object.keys(s.adds).filter((e) => ORSet.has(s, e)).sort();
  },
  merge(a: ORSetState, b: ORSetState): ORSetState {
    const adds: Record<string, string[]> = { ...a.adds };
    for (const [element, tags] of Object.entries(b.adds)) {
      adds[element] = [...new Set([...(adds[element] ?? []), ...tags])];
    }
    return { adds, removed: [...new Set([...a.removed, ...b.removed])] };
  },
};
```

Aquí dos terminales de tienda divergen mientras están sin conexión y luego se sincronizan. El orden de la fusión no importa, y fusionar dos veces no cambia nada.

```typescript
interface TerminalState {
  unitsSold: Record<string, PNCounterState>; // sku -> counter
  promoCodes: ORSetState;
}

function mergeTerminal(a: TerminalState, b: TerminalState): TerminalState {
  const unitsSold: Record<string, PNCounterState> = { ...a.unitsSold };
  for (const [sku, counter] of Object.entries(b.unitsSold)) {
    unitsSold[sku] = PNCounter.merge(unitsSold[sku] ?? PNCounter.empty(), counter);
  }
  return { unitsSold, promoCodes: ORSet.merge(a.promoCodes, b.promoCodes) };
}

const shared: TerminalState = {
  unitsSold: { "SKU-1001": PNCounter.empty() },
  promoCodes: ORSet.add(ORSet.empty(), "SPRING10", "hq"),
};

// Offline in Store A: sell 3, a manager retires SPRING10.
const storeA = structuredClone(shared);
storeA.unitsSold["SKU-1001"] = PNCounter.increment(storeA.unitsSold["SKU-1001"], "store-a", 3);
storeA.promoCodes = ORSet.remove(storeA.promoCodes, "SPRING10");

// Offline in Store B: sell 5, refund 1, a manager adds SUMMER15.
const storeB = structuredClone(shared);
storeB.unitsSold["SKU-1001"] = PNCounter.increment(storeB.unitsSold["SKU-1001"], "store-b", 5);
storeB.unitsSold["SKU-1001"] = PNCounter.decrement(storeB.unitsSold["SKU-1001"], "store-b", 1);
storeB.promoCodes = ORSet.add(storeB.promoCodes, "SUMMER15", "store-b");

// Back online: sync both ways.
const atA = mergeTerminal(storeA, storeB);
const atB = mergeTerminal(storeB, mergeTerminal(storeB, storeA)); // duplicate delivery is harmless

console.log(PNCounter.value(atA.unitsSold["SKU-1001"]), ORSet.values(atA.promoCodes)); // 7 [ 'SUMMER15' ]
console.log(PNCounter.value(atB.unitsSold["SKU-1001"]), ORSet.values(atB.promoCodes)); // 7 [ 'SUMMER15' ]
```

Ambas terminales reportan 7 unidades netas y el mismo conjunto de códigos. Si la tienda B hubiera vuelto a agregar SPRING10 de forma concurrente, el código habría regresado, porque el quitado de la tienda A nunca observó su nueva etiqueta. Ese comportamiento de "gana la adición" es una elección semántica del OR-Set, y deberías elegir tipos cuya semántica coincida con lo que esperan las personas usuarias.

## Cuándo usarlo

- Los clientes deben escribir sin conexión y sincronizar después, como en aplicaciones móviles, sistemas de punto de venta y dispositivos de campo.
- Despliegues multirregión o con [Replicación multilíder](../replicación-multilíder/) donde quieres que los conflictos se resuelvan correctamente por construcción.
- La edición colaborativa de documentos, pizarrones o listas de pendientes, donde cada persona usuaria es una réplica.
- Contadores, conjuntos, banderas y mapas que muchas réplicas actualizan de forma concurrente: likes, presencia, conteos de vistas, interruptores de funcionalidades.
- Almacenes con [Replicación sin líder](../replicación-sin-líder/) donde, de otro modo, los hermanos necesitarían fusiones escritas a mano.

## Cuándo no usarlo

- Necesitas invariantes entre réplicas: unicidad, saldos no negativos, "vender a lo más 100 boletos". Un CRDT puede contar las ventas, pero no puede detener la número 101. Usa coordinación, como un solo líder, consenso o reservas al estilo de escrow.
- Los datos se actualizan en un solo lugar por un solo escritor. La [Replicación primario-réplica](../replicación-primario-réplica/) simple es más sencilla.
- La semántica de fusión que deseas no coincide con ningún tipo probado, e inventar un CRDT nuevo es más riesgoso que coordinar.
- La sobrecarga de metadatos es inaceptable, por ejemplo, un conjunto con millones de elementos y lápidas en un dispositivo pequeño.
- Las personas usuarias se confundirían con las fusiones automáticas y esperan que se les avise de los conflictos; considera conservar hermanos o usar en su lugar el [Control de concurrencia optimista](../control-de-concurrencia-optimista/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La convergencia está garantizada, no solo esperada | Solo algunas formas de datos tienen CRDTs bien entendidos |
| Escrituras locales sin coordinación, ideales para el trabajo sin conexión y multirregión | No puede hacer cumplir invariantes globales |
| Tolera las entregas reordenadas y duplicadas | Los metadatos y las lápidas crecen con las réplicas y el historial |
| Elimina el código de fusión escrito a mano y propenso a errores | La semántica de fusión (gana la adición, gana el último escritor) puede sorprender a las personas usuarias |
| Componible: mapas de contadores, conjuntos de registros, y así sucesivamente | La recolección de basura de las lápidas necesita, después de todo, algo de coordinación |

La tensión central está entre la libertad y la expresividad. Los CRDTs te dan escrituras en cualquier lugar y convergencia gratis, pero solo para las operaciones que pueden hacerse conmutar. En el momento en que una regla depende de lo que otras réplicas están haciendo ahora mismo, como un límite, una revisión de unicidad o un saldo, el tipo no puede ayudar, y regresas a la coordinación. Usa CRDTs para la gran parte de la mayoría de los sistemas que puede fusionarse, y coordina solo la pequeña parte que no puede.

## Notas de implementación

- **Usa una biblioteca.** Automerge, Yjs, los tipos de datos de Riak y Akka Distributed Data tienen implementaciones probadas en producción. Los CRDTs de secuencia en particular son difíciles de escribir de forma correcta y eficiente.
- **Prueba las leyes de la fusión en las pruebas.** Las pruebas basadas en propiedades que revisan la conmutatividad, la asociatividad y la idempotencia sobre estados aleatorios atrapan la mayoría de los errores en los tipos personalizados.
- **Usa CRDTs de estado delta para los estados grandes.** Enviar estados completos cada vez es un desperdicio; los CRDTs delta envían solo los cambios recientes mientras conservan la fusión basada en estado.
- **Planea para las lápidas.** Los quitados del OR-Set y los caracteres de texto borrados dejan metadatos. Compáctalos solo cuando cada réplica haya visto el quitado, lo que necesita una revisión de estabilidad causal, normalmente usando un [Vector de versiones](../vector-de-versiones/).
- **Los IDs de réplica deben ser únicos y estables.** Reutilizar un ID después de reiniciar un dispositivo puede hacer que un G-Counter cuente de menos.
- **Las marcas de tiempo en los tipos LWW necesitan cuidado.** Prefiere un [Reloj lógico híbrido](../reloj-lógico-híbrido/) o un [Reloj de Lamport](../reloj-de-lamport/) en lugar del reloj de pared.

## Usos conocidos

- Riak ofrecía contadores, conjuntos, mapas y banderas como tipos de datos CRDT integrados.
- Las bases de datos Active-Active de Redis Enterprise usan CRDTs para replicar entre regiones.
- Automerge y Yjs proporcionan CRDTs para aplicaciones colaborativas y local-first.
- Akka Distributed Data replica CRDTs en un clúster.
- Phoenix Presence, del framework Phoenix de Elixir, rastrea a las personas usuarias en línea con un CRDT.

## Patrones relacionados

- [Replicación multilíder](../replicación-multilíder/): la topología donde los CRDTs eliminan la mayor parte del código de resolución de conflictos.
- [Replicación sin líder](../replicación-sin-líder/): los CRDTs fusionan los hermanos que conservan los almacenes por quórum.
- [Vector de versiones](../vector-de-versiones/): metadatos causales estrechamente relacionados; los G-Counters y los vectores de versiones comparten la misma forma.
- [Diseminación por chismes](../diseminación-por-chismes/): una forma natural de difundir los estados de los CRDTs entre réplicas.
- [Reloj de Lamport](../reloj-de-lamport/) y [Reloj lógico híbrido](../reloj-lógico-híbrido/): marcas de tiempo para los registros LWW y los identificadores de secuencia.
- [Control de concurrencia optimista](../control-de-concurrencia-optimista/): la alternativa cuando prefieres detectar y rechazar los conflictos en lugar de fusionarlos.

## Referencias y lecturas adicionales

- Marc Shapiro, Nuno Preguiça, Carlos Baquero y Marek Zawirski, "Conflict-Free Replicated Data Types", Stabilization, Safety, and Security of Distributed Systems (SSS 2011), Lecture Notes in Computer Science 6976, Springer, 2011. <https://doi.org/10.1007/978-3-642-24550-3_29>
- Marc Shapiro, Nuno Preguiça, Carlos Baquero y Marek Zawirski, "A Comprehensive Study of Convergent and Commutative Replicated Data Types", INRIA Research Report RR-7506, 2011. <https://inria.hal.science/inria-00555588>
- Martin Kleppmann y Alastair R. Beresford, "A Conflict-Free Replicated JSON Datatype", IEEE Transactions on Parallel and Distributed Systems, 2017. <https://arxiv.org/abs/1608.03960>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg y Mark McGranaghan, "Local-First Software: You Own Your Data, in Spite of the Cloud", Onward! 2019. <https://www.inkandswitch.com/local-first/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, "Replication", sección "Handling Write Conflicts". <https://dataintensive.net/>
- CRDT.tech, un índice comunitario de artículos e implementaciones de CRDTs. <https://crdt.tech/>
- Documentación de Automerge. <https://automerge.org/>
- Documentación de Yjs. <https://yjs.dev/>
- Wikipedia, "Conflict-free replicated data type". <https://en.wikipedia.org/wiki/Conflict-free_replicated_data_type>
