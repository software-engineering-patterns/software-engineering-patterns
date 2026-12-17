---
title: Replicación multilíder
slug: replicación-multilíder
category: distributed-systems
kind: pattern
summary: Permite que varios nodos acepten escrituras de forma independiente y repliquen sus cambios entre sí de forma asíncrona, detectando y resolviendo los conflictos que resultan.
aliases:
  - Replicación multimaestro
  - Replicación activo-activo
  - Replicación multiprimario
  - Multi-Leader Replication
  - Multi-Master Replication
  - Active-Active Replication
  - Multi-Primary Replication
tags:
  - replication
  - databases
  - geo-distribution
  - offline-first
  - conflict-resolution
related:
  - replicación-primario-réplica
  - replicación-sin-líder
  - tipo-de-datos-replicado-libre-de-conflictos
  - vector-de-versiones
  - reloj-lógico-híbrido
  - reloj-de-lamport
  - captura-de-datos-de-cambios
---
# Replicación multilíder

## Resumen

En la replicación multilíder, más de un nodo acepta escrituras. Cada líder aplica las escrituras de forma local, las confirma de inmediato y las reenvía de forma asíncrona a los demás líderes. Como dos líderes pueden cambiar el mismo registro al mismo tiempo, el sistema necesita una forma deliberada de detectar y resolver los conflictos.

## También conocido como

Replicación multimaestro (multi-master replication), replicación activo-activo (active-active replication) y replicación multiprimario (multi-primary replication). Las aplicaciones cliente que funcionan sin conexión y sincronizan después son un caso especial, donde cada dispositivo es un líder.

## Intención

Mantener las escrituras rápidas y disponibles en cada ubicación, incluso cuando las ubicaciones están lejos o desconectadas temporalmente, dándole a cada ubicación su propio líder y reconciliando sus historiales después del hecho.

## Problema

Una empresa de logística opera un sistema de despacho para almacenes en Fráncfort, Chicago y Singapur. Con la [Replicación primario-réplica](../replicación-primario-réplica/), el primario está en Chicago. Una persona despachadora en Singapur que reasigna un camión espera unos 200 milisegundos por cada escritura que cruza el Pacífico de ida y vuelta, y una pantalla que guarda diez campos resulta lenta. Peor aún, cuando el enlace transpacífico se degrada, Singapur no puede escribir en absoluto, y los camiones se quedan parados.

La empresa quiere que cada región escriba de forma local con latencia local, y que siga trabajando cuando otra región sea inalcanzable. Eso significa que cada región necesita su propio líder. El coste aparece el día en que una persona despachadora de Fráncfort y otra de Chicago editan el envío 4417 en el mismo segundo: una fija la ventana de entrega en martes, la otra cambia el transportista. Ambas escrituras tienen éxito de forma local. Cuando los cambios se cruzan, cada región tiene una versión distinta, y algo tiene que decidir cómo queda el envío.

## Contexto y fuerzas

- **Latencia de escritura a distancia.** La velocidad de la luz hace que los viajes de ida y vuelta entre continentes cuesten de decenas a cientos de milisegundos; las escrituras locales cuestan unos cuantos.
- **Disponibilidad durante las particiones.** Una región que solo puede escribir a través de otra región se cae junto con el enlace entre ellas. El [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem) dice que debes elegir entre disponibilidad y consistencia mientras estás particionado.
- **Los conflictos son inevitables.** Si dos líderes aceptan escrituras a la misma clave sin coordinarse, a veces no coincidirán. La única pregunta es cómo lo resuelves.
- **Algunas invariantes necesitan coordinación.** «Cada asiento se vende una vez» no puede garantizarse con líderes que no hablan antes de confirmar.
- **Los relojes se desvían.** Resolver los conflictos por la marca de tiempo del reloj de pared es tentador y pierde datos en silencio cuando los relojes no coinciden.
- **Complejidad operativa.** Las topologías de replicación, los ciclos, los cambios de esquema y la supervisión de conflictos se vuelven tu problema.

## Solución

Ejecuta un líder en cada ubicación (centro de datos, región o dispositivo). Cada líder a menudo es en sí mismo un primario con sus propias réplicas locales. Los clientes escriben en su líder más cercano. El líder confirma de forma local y luego envía el cambio, etiquetado con suficientes metadatos para reconocer la concurrencia, a cada uno de los demás líderes por un canal de replicación. Cada líder que lo recibe decide si el cambio entrante reemplaza a su estado actual, si queda reemplazado por él o si está en conflicto con él.

Detectar los conflictos necesita metadatos causales. Un [vector de versiones](https://en.wikipedia.org/wiki/Version_vector) registra, por líder, cuántas actualizaciones a un registro ha visto ese líder. Si un vector es mayor o igual que el otro en cada posición, una versión desciende de la otra y no hay conflicto. Si cada uno va adelante en alguna posición, las escrituras fueron concurrentes.

Resolver los conflictos tiene un menú de opciones, de lo burdo a lo cuidadoso:

- **Evitarlos.** Enruta todas las escrituras de un registro dado a un líder «de origen» (por ejemplo, la región de origen de un cliente). Esta es la estrategia más eficaz, y solo falla cuando el origen cambia o es inalcanzable.
- **Gana el último escritor (LWW).** Elige la versión con la marca de tiempo más alta y descarta la otra. Simple y convergente, pero descarta en silencio las escrituras concurrentes.
- **Fusión a nivel de campo.** Fusiona los campos del registro de forma independiente, para que tanto el cambio de transportista como el cambio de la ventana de entrega sobrevivan.
- **Fusión a nivel de tipo de datos.** Usa un [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/) cuya fusión está definida para ser correcta para ese tipo de valor, como un conjunto o un contador.
- **Registrar y diferir.** Conserva ambas versiones como hermanas y deja que el código de la aplicación o una persona elija después.

Los participantes son:

- **Líderes**: aceptan escrituras de forma local e intercambian cambios.
- **Canal de replicación**: lleva los cambios entre líderes, normalmente construido a partir del registro de la base de datos o de la [Captura de datos de cambios](../captura-de-datos-de-cambios/).
- **Metadatos causales**: vectores de versiones, o marcas de tiempo del [Reloj lógico híbrido](../reloj-lógico-híbrido/) para el orden.
- **Resolutor de conflictos**: la política que convierte las versiones concurrentes en una sola.

## Estructura

```mermaid
sequenceDiagram
    participant FRA as Frankfurt leader
    participant CHI as Chicago leader
    Note over FRA: set window = Tue
    Note over CHI: set carrier = DHL
    FRA->>CHI: change {window}, vector {FRA:3, CHI:5}
    CHI->>FRA: change {carrier}, vector {FRA:2, CHI:6}
    Note over CHI: vectors concurrent, merge fields
    Note over FRA: vectors concurrent, merge fields
    Note over FRA,CHI: both hold window = Tue, carrier = DHL
```

Ambos líderes parten de la misma versión del envío 4417 y aceptan una escritura local. Cada uno envía su cambio con su vector de versiones. Al llegar, ningún vector domina al otro, así que cada líder ejecuta la misma fusión determinista, y ambos convergen en el mismo resultado. La propiedad clave es que el resolutor es determinista y da la misma respuesta sin importar qué cambio llegue primero.

## Ejemplo

Este código TypeScript es el lado receptor de un canal de replicación para envíos. Compara los vectores de versiones, aplica los cambios que descienden de la versión local, ignora los desactualizados y fusiona campo por campo los concurrentes. Para los campos editados en ambos lados usa una marca de tiempo lógica híbrida, con el ID del líder como desempate, para que cada líder elija al mismo ganador.

```typescript
type LeaderId = string;
type VersionVector = Record<LeaderId, number>;

interface FieldVersion<T> {
  value: T;
  hlc: number;        // hybrid logical clock timestamp of the last write to this field
  writer: LeaderId;
}

interface Shipment {
  id: string;
  vector: VersionVector;
  fields: {
    carrier: FieldVersion<string>;
    deliveryWindow: FieldVersion<string>;
    status: FieldVersion<"booked" | "in-transit" | "delivered">;
  };
}

type Ordering = "before" | "after" | "equal" | "concurrent";

export function compare(a: VersionVector, b: VersionVector): Ordering {
  let aAhead = false;
  let bAhead = false;
  for (const leader of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[leader] ?? 0;
    const y = b[leader] ?? 0;
    if (x > y) aAhead = true;
    if (y > x) bAhead = true;
  }
  if (aAhead && bAhead) return "concurrent";
  if (aAhead) return "after";
  if (bAhead) return "before";
  return "equal";
}

function mergeVectors(a: VersionVector, b: VersionVector): VersionVector {
  const out: VersionVector = { ...a };
  for (const [leader, n] of Object.entries(b)) out[leader] = Math.max(out[leader] ?? 0, n);
  return out;
}

function newerField<T>(a: FieldVersion<T>, b: FieldVersion<T>): FieldVersion<T> {
  if (a.hlc !== b.hlc) return a.hlc > b.hlc ? a : b;
  return a.writer > b.writer ? a : b; // deterministic tiebreak
}

export function applyRemote(local: Shipment | undefined, remote: Shipment): { result: Shipment; conflict: boolean } {
  if (!local) return { result: remote, conflict: false };

  switch (compare(local.vector, remote.vector)) {
    case "before":
      return { result: remote, conflict: false };
    case "after":
    case "equal":
      return { result: local, conflict: false };
    case "concurrent": {
      const fields = {
        carrier: newerField(local.fields.carrier, remote.fields.carrier),
        deliveryWindow: newerField(local.fields.deliveryWindow, remote.fields.deliveryWindow),
        status: newerField(local.fields.status, remote.fields.status),
      };
      return {
        result: { id: local.id, vector: mergeVectors(local.vector, remote.vector), fields },
        conflict: true,
      };
    }
  }
}
```

El consumidor que se ejecuta en cada región lee los cambios de los flujos de cambios de las otras regiones y los aplica:

```typescript
interface ShipmentStore {
  get(id: string): Promise<Shipment | undefined>;
  put(shipment: Shipment): Promise<void>;
}

interface ConflictLog {
  record(entry: { shipmentId: string; local?: Shipment; remote: Shipment; merged: Shipment }): Promise<void>;
}

export async function onRemoteChange(store: ShipmentStore, conflicts: ConflictLog, remote: Shipment) {
  const local = await store.get(remote.id);
  const { result, conflict } = applyRemote(local, remote);
  if (result !== local) await store.put(result);
  if (conflict) {
    // Merged automatically, but keep evidence so you can audit how often this happens.
    await conflicts.record({ shipmentId: remote.id, local, remote, merged: result });
  }
}
```

Dos detalles importan. El líder local incrementa su propia entrada en el vector en cada escritura local, que es lo que permite que el receptor distinga «desciende de» de «concurrente con». Y como `applyRemote` es determinista y no depende del orden de llegada, las tres regiones convergen incluso cuando los cambios llegan en órdenes distintos. En producción, el par `get` y `put` debe ser atómico frente a las escrituras locales (una transacción o un compare-and-set sobre el vector), o una escritura local puede colarse entre ellos.

## Cuándo usarlo

- Las personas usuarias en varias regiones necesitan escrituras de baja latencia, y los viajes de ida y vuelta entre regiones son demasiado lentos.
- Cada ubicación debe seguir aceptando escrituras mientras está desconectada de las demás, como tiendas, barcos, dispositivos de campo o aplicaciones móviles que funcionan primero sin conexión.
- La mayoría de los registros tienen un origen natural (un cliente, un inquilino, el dueño de un documento), así que los conflictos verdaderos son raros.
- Los datos tienen una semántica de fusión que puedes definir: conjuntos, contadores, campos independientes, registros de solo anexado.
- La edición colaborativa, donde cada cliente es en la práctica un líder y la fusión es el producto.

## Cuándo no usarlo

- Necesitas invariantes que abarcan a varios escritores, como nombres de usuario únicos, saldos no negativos o el inventario de asientos. Los líderes que no se coordinan no pueden hacerlas cumplir; usa un solo líder o consenso para esos datos.
- Todas las personas usuarias están en una región. La [Replicación primario-réplica](../replicación-primario-réplica/) te da disponibilidad sin nada de la gestión de conflictos.
- Resolverías cada conflicto con gana el último escritor y nadie ha aceptado que algunas escrituras se perderán.
- El soporte multilíder de tu base de datos es un complemento que el equipo nunca ha operado; los modos de fallo son sutiles y las herramientas a menudo son débiles.
- Quieres disponibilidad durante los fallos de nodos dentro de una región. La [Replicación sin líder](../replicación-sin-líder/) o la replicación basada en consenso lo gestionan con menos piezas móviles.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Latencia de escritura local en cada ubicación | Las escrituras concurrentes entran en conflicto y deben resolverse |
| Cada ubicación sigue escribiendo durante las particiones de red | Las invariantes entre ubicaciones no pueden hacerse cumplir |
| Tolera la pérdida de un centro de datos completo | La lógica de resolución de conflictos es sutil y difícil de probar |
| Admite clientes sin conexión y edición colaborativa | La topología de replicación, los ciclos y los cambios de esquema agregan carga operativa |
| Los cambios se propagan en segundo plano, desacoplando las regiones | Quienes leen en distintas regiones ven datos distintos por un rato |

La tensión central está entre la disponibilidad y el acuerdo. Cada líder confirma las escrituras sin preguntarles a los demás, que es exactamente lo que hace que el sistema sea rápido y tolerante a las particiones, y exactamente por qué nunca puede prometer que todos estén de acuerdo en este momento. Compras disponibilidad con conflictos. Mantén pequeño el recuento evitando los conflictos con el enrutamiento por región de origen, reduciendo lo que puede entrar en conflicto a campos independientes y usando tipos de datos cuyas fusiones son correctas por construcción.

## Notas de implementación

- **Prefiere evitar los conflictos.** Enrutar las escrituras de cada registro a su líder de origen elimina la mayoría de los conflictos; las escrituras multilíder verdaderas entonces solo ocurren durante la conmutación por error.
- **Evita gana el último escritor con el reloj de pared.** El desfase de los relojes entre líderes puede hacer que gane una escritura más antigua. Usa un [Reloj lógico híbrido](../reloj-lógico-híbrido/) o un [Reloj de Lamport](../reloj-de-lamport/) más un desempate si debes elegir un ganador.
- **Registra la causalidad por registro.** Un [Vector de versiones](../vector-de-versiones/) por registro es lo que separa «más nuevo» de «concurrente».
- **Evita los ciclos de replicación.** En las topologías circulares o de todos contra todos, etiqueta cada cambio con su origen y los líderes por los que ha pasado, para que ningún líder aplique o reenvíe el mismo cambio dos veces.
- **Los borrados necesitan lápidas.** Si quitas un registro por completo, una actualización concurrente tardía puede resucitarlo. Conserva una lápida hasta que cada líder haya visto el borrado.
- **Cuenta los conflictos.** Registra cada fusión automática. Una tasa de conflictos en aumento a menudo significa que un error de enrutamiento envía las escrituras de un cliente a la región equivocada.
- **Prueba con particiones.** Inyecta retrasos y reordena los cambios en las pruebas; revisa que todos los líderes converjan en el mismo estado.

## Usos conocidos

- Azure Cosmos DB con escrituras multirregión ofrece políticas de resolución de conflictos de gana el último escritor y personalizadas.
- Apache CouchDB replica entre pares en cualquier dirección y conserva las revisiones en conflicto para que la aplicación las resuelva; PouchDB lleva el mismo modelo a los navegadores.
- MySQL Group Replication admite un modo multiprimario.
- EDB Postgres Distributed (antes BDR) proporciona replicación multimaestro de PostgreSQL.
- Los editores colaborativos, como las aplicaciones al estilo de Google Docs, tratan a cada cliente como un líder y fusionan mediante transformación operacional o CRDTs.

## Patrones relacionados

- [Replicación primario-réplica](../replicación-primario-réplica/): un líder ordena cada escritura, así que no hay conflictos; la opción predeterminada.
- [Replicación sin líder](../replicación-sin-líder/): ningún líder en absoluto; los clientes escriben en un quórum, y los conflictos se gestionan con metadatos causales similares.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): tipos de datos cuyas fusiones siempre convergen, ideales para datos multilíder.
- [Vector de versiones](../vector-de-versiones/): los metadatos causales que distinguen las escrituras concurrentes de las secuenciales.
- [Reloj lógico híbrido](../reloj-lógico-híbrido/): marcas de tiempo que respetan la causalidad mientras se mantienen cerca del reloj de pared, para desempates deterministas.
- [Reloj de Lamport](../reloj-de-lamport/): el reloj lógico más simple para un orden total de los eventos.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): una forma común de construir el canal de replicación entre líderes.

## Referencias y lecturas adicionales

- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 5, «Replication», sección «Multi-Leader Replication». <https://dataintensive.net/>
- Douglas B. Terry, Marvin M. Theimer, Karin Petersen, Alan J. Demers, Mike J. Spreitzer y Carl H. Hauser, «Managing Update Conflicts in Bayou, a Weakly Connected Replicated Storage System», Proceedings of the 15th ACM Symposium on Operating Systems Principles (SOSP), 1995.
- Yasushi Saito y Marc Shapiro, «Optimistic Replication», ACM Computing Surveys 37(1), 2005.
- Microsoft, «Conflict resolution types and resolution policies», documentación de Azure Cosmos DB. <https://learn.microsoft.com/en-us/azure/cosmos-db/conflict-resolution-policies>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023; el patrón «Version Vector» está en línea en martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/version-vector.html>
- Martin Kleppmann, Adam Wiggins, Peter van Hardenberg y Mark McGranaghan, «Local-First Software: You Own Your Data, in Spite of the Cloud», Onward! 2019. <https://www.inkandswitch.com/local-first/>
- Wikipedia, «Multi-master replication». <https://en.wikipedia.org/wiki/Multi-master_replication>
- Wikipedia, «Optimistic replication». <https://en.wikipedia.org/wiki/Optimistic_replication>
