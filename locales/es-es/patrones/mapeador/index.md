---
title: Mapeador
slug: mapeador
category: enterprise-application
kind: pattern
summary: Pon un objeto independiente entre dos subsistemas que deben intercambiar datos, para que cada uno pueda trabajar sin conocer al otro ni saber que el mapeador existe.
aliases:
  - Mapper
tags:
  - poeaa
  - decoupling
  - integration
  - translation
related:
  - mapeador-de-datos
  - pasarela
  - mediador
  - observador
  - objeto-de-transferencia-de-datos
  - traductor-de-mensajes
  - mapeador-de-mensajería
  - capa-anticorrupción
---
# Mapeador

## Resumen

Un mapeador es un objeto que establece la comunicación entre dos objetos o subsistemas independientes, donde ninguno de los dos lados debería depender del otro. Lee de un lado, traduce y escribe en el otro, y ninguno de los dos lados sabe que el mapeador está ahí. Fowler lo incluye como un patrón base en *Patterns of Enterprise Application Architecture*; su especialización más conocida es el [Mapeador de datos](../mapeador-de-datos/), que conecta un modelo de dominio con una base de datos relacional sin que ninguno de los dos sepa del otro.

## Intención

Mantener dos subsistemas completamente aislados entre sí sin dejar de mover datos entre ellos, colocando todo el conocimiento de ambos lados en un tercer objeto que está fuera de los dos.

## Problema

Una tienda de muebles tiene dos subsistemas construidos por equipos distintos. El sistema del almacén lleva el inventario por sitio en sus propios términos: códigos de artículo como `SOFA-GRY-3S`, unidades disponibles, unidades reservadas e identificadores de sitio para tres centros de distribución. El catálogo de la tienda en línea les muestra a los clientes una página de producto con una insignia de disponibilidad («Disponible», «Quedan pocos», «Agotado») y una región de «se envía desde», indexada por IDs de producto que asigna marketing.

La tienda en línea necesita reflejar los cambios de inventario en segundos. La solución obvia es que el código del almacén llame al catálogo cada vez que cambia el inventario, o que el catálogo consulte las tablas del almacén en cada vista de página. Ambas crean una dependencia que ninguno de los equipos quiere. Si el almacén llama al catálogo, el código del almacén ahora tiene que saber de insignias, IDs de producto de marketing y regiones de la tienda, y cada cambio en el catálogo arriesga romper el procesamiento del inventario. Si el catálogo lee las tablas del almacén, un cambio de esquema en el almacén tumba las páginas de producto.

Peor aún, el mapeo entre los dos es lógica de negocio real. Un ID de producto puede corresponder a varios códigos de artículo (el mismo sofá en versión para montar y en versión montada). «Quedan pocos» significa menos de cinco unidades vendibles entre todos los sitios, donde vendible significa disponible menos reservado. «Se envía desde» depende de qué sitios tienen inventario. Esa lógica no pertenece al modelo central de ningún equipo, pero alguien tiene que ser su dueño.

## Contexto y fuerzas

- **Cada subsistema debería entenderse por sí solo.** Su modelo debería reflejar su propio dominio, no el de su vecino.
- **Los subsistemas aun así deben intercambiar datos.** Los cambios de un lado tienen que aparecer en el otro, a veces rápido.
- **La lógica de traducción es lógica real.** El mapeo de identificadores, la conversión de unidades, la agregación y los umbrales necesitan un hogar y pruebas.
- **Los equipos y los ciclos de entrega difieren.** Ninguno de los lados debería tener que coordinar una entrega solo porque el otro cambió.
- **Algo tiene que disparar el mapeador.** Si ningún lado lo conoce, debe invocarlo un tercero o escuchar eventos que un lado ya publica.
- **Las capas extra cuestan esfuerzo.** Un mapeador es un componente más con conocimiento de dos modelos, así que cambia cada vez que cambia cualquiera de los lados.

## Solución

Crea un objeto que conozca ambos lados y al que ninguno de los lados conozca. El mapeador lee datos de un subsistema mediante la interfaz normal de ese subsistema, los traduce a los términos del otro subsistema y los escribe mediante la interfaz normal del otro. Cada subsistema conserva su propio modelo y su propia API pública, sin enterarse del montaje.

Como los subsistemas no conocen al mapeador, no pueden llamarlo directamente. Fowler señala dos formas comunes de invocarlo: un tercero (como una operación de la [Capa de servicio](../capa-de-servicio/) o la raíz de composición de la aplicación) lo dirige, o el mapeador se registra como [Observador](../observador/) de eventos que un subsistema ya publica por sus propias razones.

Los participantes son:

- **Subsistema de origen**: es dueño de sus datos y los publica mediante su propia interfaz o sus eventos.
- **Subsistema de destino**: acepta datos mediante su propia interfaz.
- **Mapeador**: contiene las reglas de traducción, la correspondencia de identificadores y cualquier agregación. Depende de ambos lados; nada depende de él, aparte de lo que lo arranca.
- **Disparador**: la suscripción a eventos o el tercero que ejecuta el mapeador.

El mapeador es fácil de confundir con patrones vecinos:

- A una [Pasarela](../pasarela/) la llama su cliente; el cliente conoce la pasarela y depende de su interfaz. Con un mapeador, ninguno de los lados sabe que existe.
- Un [Mediador](../mediador/) coordina objetos que lo conocen y se comunican a través de él. Los subsistemas de un mapeador no saben de él.
- El ensamblador de un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) es un mapeador entre un modelo de dominio y un formato de transmisión, y el [Mapeador de datos](../mapeador-de-datos/) es uno entre un modelo de dominio y un esquema de base de datos.
- En los sistemas de mensajería, la misma idea aparece como [Traductor de mensajes](../traductor-de-mensajes/) (entre formatos de mensaje) y como [Mapeador de mensajería](../mapeador-de-mensajería/) (entre objetos de dominio y mensajes).

## Estructura

```mermaid
flowchart LR
    subgraph Warehouse
        L[StockLedger]
    end
    subgraph Storefront
        C[Catalog]
    end
    L -- "stockChanged event" --> M[StockAvailabilityMapper]
    M -- "reads per-site stock" --> L
    M -- "setAvailability(productId, badge, regions)" --> C
    Root[Composition root] -. "creates and subscribes" .-> M
```

El libro de inventario del almacén publica eventos `stockChanged`, cosa que haría de todos modos para sus propios informes y su lógica de reabastecimiento. La raíz de composición crea el mapeador y lo suscribe. En cada evento, el mapeador busca a qué producto pertenece el artículo, lee el inventario de cada código de artículo de ese producto, calcula la insignia y las regiones, y llama al catálogo. Las flechas muestran que el almacén y la tienda en línea no tienen ninguna conexión entre sí.

## Ejemplo

Cada subsistema expone su propia interfaz en su propio vocabulario. Ninguno importa nada del otro ni del mapeador.

```typescript
// warehouse/ledger.ts: knows nothing about the storefront
export type SiteId = "ATL" | "DAL" | "RNO";
export interface StockLevel { itemCode: string; siteId: SiteId; onHandUnits: number; reservedUnits: number }
export interface StockChanged { itemCode: string; siteId: SiteId; occurredAt: Date }

export interface StockLedger {
  levelsFor(itemCode: string): Promise<StockLevel[]>;
  onStockChanged(listener: (event: StockChanged) => void | Promise<void>): () => void; // returns unsubscribe
}

// storefront/catalog.ts: knows nothing about the warehouse
export type AvailabilityBadge = "in-stock" | "low-stock" | "out-of-stock";
export type ShippingRegion = "east" | "central" | "west";

export interface Catalog {
  setAvailability(productId: string, badge: AvailabilityBadge, shipsFrom: ShippingRegion[]): Promise<void>;
}
```

El mapeador conoce ambos vocabularios y las reglas que los conectan:

```typescript
// integration/stock-availability-mapper.ts
import type { Catalog, ShippingRegion, AvailabilityBadge } from "../storefront/catalog";
import type { SiteId, StockChanged, StockLedger } from "../warehouse/ledger";

export interface ItemCatalogLink { itemCode: string; productId: string }

const REGION_BY_SITE: Record<SiteId, ShippingRegion> = { ATL: "east", DAL: "central", RNO: "west" };

export class StockAvailabilityMapper {
  private readonly productByItem = new Map<string, string>();
  private readonly itemsByProduct = new Map<string, string[]>();

  constructor(
    private readonly ledger: StockLedger,
    private readonly catalog: Catalog,
    links: ItemCatalogLink[],
    private readonly lowStockThreshold = 5,
  ) {
    for (const { itemCode, productId } of links) {
      this.productByItem.set(itemCode, productId);
      this.itemsByProduct.set(productId, [...(this.itemsByProduct.get(productId) ?? []), itemCode]);
    }
  }

  start(): () => void {
    return this.ledger.onStockChanged((event) => this.handle(event));
  }

  async handle(event: StockChanged): Promise<void> {
    const productId = this.productByItem.get(event.itemCode);
    if (!productId) return; // internal items (packaging, spare parts) are not sold online
    await this.syncProduct(productId);
  }

  async syncProduct(productId: string): Promise<void> {
    const itemCodes = this.itemsByProduct.get(productId) ?? [];
    const levels = (await Promise.all(itemCodes.map((code) => this.ledger.levelsFor(code)))).flat();

    const sellableBySite = new Map<SiteId, number>();
    for (const level of levels) {
      const sellable = Math.max(0, level.onHandUnits - level.reservedUnits);
      sellableBySite.set(level.siteId, (sellableBySite.get(level.siteId) ?? 0) + sellable);
    }

    const total = [...sellableBySite.values()].reduce((sum, units) => sum + units, 0);
    const badge: AvailabilityBadge =
      total === 0 ? "out-of-stock" : total < this.lowStockThreshold ? "low-stock" : "in-stock";
    const regions = [...sellableBySite]
      .filter(([, units]) => units > 0)
      .map(([site]) => REGION_BY_SITE[site])
      .sort();

    await this.catalog.setAvailability(productId, badge, regions);
  }
}
```

La raíz de composición es el único lugar que conoce a los tres:

```typescript
import { StockAvailabilityMapper } from "./integration/stock-availability-mapper";
import type { Catalog } from "./storefront/catalog";
import type { StockLedger } from "./warehouse/ledger";

declare const ledger: StockLedger;
declare const catalog: Catalog;
declare function loadItemCatalogLinks(): Promise<{ itemCode: string; productId: string }[]>;

const mapper = new StockAvailabilityMapper(ledger, catalog, await loadItemCatalogLinks());
const stop = mapper.start();

// A nightly reconciliation uses the same mapper as a third-party trigger.
export async function reconcileAll(productIds: string[]): Promise<void> {
  for (const id of productIds) await mapper.syncProduct(id);
}

process.on("SIGTERM", stop);
```

El equipo del almacén puede renombrar sitios, agregar un cuarto centro de distribución o cambiar cómo funcionan las reservas, y el equipo del catálogo puede rediseñar las insignias, sin tocar el código del otro. Solo cambian el mapeador y sus pruebas, y esas pruebas son simples: un libro de inventario falso con unos cuantos niveles de inventario, un catálogo falso que registra las llamadas y aserciones sobre la insignia y las regiones.

## Cuándo usarlo

- Dos subsistemas deben intercambiar datos y no quieres que ninguno dependa del otro.
- Los subsistemas son de equipos distintos o se entregan en calendarios distintos.
- La traducción implica reglas reales (correspondencia de identificadores, agregación, umbrales, conversión de unidades) que no pertenecen a ninguno de los lados.
- Un lado ya publica eventos o expone consultas que un tercero puede usar para dirigir el mapeo.
- Esperas que cualquiera de los lados se reemplace, como un sistema de almacén nuevo o una tienda headless, y quieres que el cambio quede confinado a un componente.

## Cuándo no usarlo

- Un subsistema es cliente del otro y puede depender de él razonablemente. Una [Pasarela](../pasarela/) que sea del cliente es más simple.
- Los dos lados están tan estrechamente relacionados que comparten un modelo. Mapear entre estructuras casi idénticas produce código repetitivo que solo agrega retraso y bugs.
- Necesitas coordinar una conversación entre varios objetos que razonablemente pueden conocer a un coordinador; eso es un [Mediador](../mediador/).
- La integración cruza un sistema de mensajería entre servicios desplegados por separado. Usa las formas de mensajería, el [Traductor de mensajes](../traductor-de-mensajes/) o el [Mapeador de mensajería](../mapeador-de-mensajería/), que además atienden las preocupaciones de entrega y formato.
- La relación es entre tu dominio y tu base de datos; usa el [Mapeador de datos](../mapeador-de-datos/) especializado o un ORM en lugar de un mapeador general hecho a mano.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Ningún subsistema depende del otro ni del mapeador | El mapeador depende de ambos y debe cambiar cuando cualquiera cambia |
| Las reglas de traducción viven en un solo lugar que se puede probar | La invocación es indirecta, lo que hace más difícil seguir el flujo |
| Los subsistemas pueden reemplazarse o evolucionar de forma independiente | Los mapeadores dirigidos por eventos introducen retraso y consistencia eventual |
| Cada subsistema conserva un modelo limpio en su propio vocabulario | Es fácil abusar de él, agregando capas de mapeo que no traducen nada |
| Admite varios disparadores: eventos, procesos por lotes, llamadas explícitas | Los fallos en el mapeador pueden pasar desapercibidas si nadie es su dueño |

La tensión central es el aislamiento contra la indirección. Un mapeador le da a cada subsistema la libertad de ignorar por completo al otro, lo cual es valioso cuando los equipos, los ciclos de entrega o los proveedores difieren. El coste es que nada en ninguno de los dos códigos te dice que el mapeador está ahí: quien lea el código del almacén no encontrará ninguna señal de que un cambio de inventario actualiza las páginas de producto. Haz que el mapeador sea fácil de encontrar (un módulo de integración, nombres claros, registro en la raíz de composición) y dale un dueño, métricas y pruebas, o la libertad que compra se convierte en misterio.

## Notas de implementación

- **Mantén el mapeador fuera de ambos subsistemas.** Ponlo en un módulo de integración que importe de ambos; nada en ninguno de los subsistemas debería importar de él.
- **Lee el panorama completo, no solo el evento.** Los eventos pueden llegar fuera de orden o perderse. Recalcular a partir del estado actual, como hace `syncProduct`, es más robusto que aplicar deltas.
- **Ofrece un camino de conciliación.** Una sincronización completa periódica mediante el mismo mapeador repara cualquier cosa que el camino dirigido por eventos se haya perdido.
- **Hazlo idempotente.** Ejecutar el mapeador dos veces para el mismo cambio debería dejar el destino en el mismo estado.
- **Guarda explícitamente los datos de correspondencia.** Los vínculos de identificadores, como el de código de artículo a ID de producto, a menudo merecen su propia tabla y su propia pantalla de administración.
- **Pruébalo de forma aislada.** Los falsos de ambos lados más aserciones sobre la salida traducida dan pruebas rápidas y enfocadas; agrega una prueba de integración para la conexión.
- **Cuidado con el mapeo bidireccional.** Los mapeadores de dos vías necesitan prevención de ciclos y una regla sobre qué lado gana ante cambios en conflicto.

## Usos conocidos

- Las herramientas de mapeo objeto-relacional como Hibernate, Entity Framework y TypeORM implementan el Data Mapper, la forma de este patrón para bases de datos.
- Las bibliotecas de mapeo objeto a objeto como MapStruct para Java y AutoMapper para .NET generan mapeadores entre objetos de dominio y DTO o modelos de vista.
- Las plataformas de integración y los enterprise service buses alojan traductores que mapean entre los formatos de aplicaciones independientes, como se describe en *Enterprise Integration Patterns*.

## Patrones relacionados

- [Mapeador de datos](../mapeador-de-datos/): la especialización que mapea entre objetos en memoria y tablas de base de datos.
- [Pasarela](../pasarela/): el cliente conoce y llama a la pasarela; con un mapeador, ninguno de los lados lo conoce.
- [Mediador](../mediador/): los colegas conocen al mediador y se comunican a través de él; los subsistemas del mapeador no saben de él.
- [Observador](../observador/): una forma común de disparar un mapeador sin que el origen lo sepa.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): su ensamblador es un mapeador entre el modelo de dominio y el formato de transferencia.
- [Traductor de mensajes](../traductor-de-mensajes/): la contraparte de mensajería que transforma formatos de mensaje entre sistemas.
- [Mapeador de mensajería](../mapeador-de-mensajería/): mapea objetos de dominio hacia y desde mensajes sin que ninguno conozca al otro.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera más grande entre contextos delimitados, a menudo construida con mapeadores y pasarelas.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 18, «Base Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Mapper», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/mapper.html>
- Martin Fowler, «Data Mapper», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataMapper.html>
- Martin Fowler, «Gateway», martinfowler.com, 2021. Compara la pasarela con el mediador y el adaptador. <https://martinfowler.com/articles/gateway-pattern.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003, «Messaging Mapper». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingMapper.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La fuente de Mediator y Observer.
- Documentación de MapStruct. <https://mapstruct.org/>
