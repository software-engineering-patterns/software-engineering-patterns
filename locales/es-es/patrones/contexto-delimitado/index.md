---
title: Contexto delimitado
slug: contexto-delimitado
category: domain-driven-design
kind: pattern
summary: Traza una frontera explícita alrededor de un modelo y su lenguaje, para que cada parte de un sistema grande pueda tener un modelo propio y consistente.
aliases:
  - Contexto
  - Bounded Context
  - Context
tags:
  - domain-modeling
  - strategic-design
  - modularity
  - microservices
related:
  - lenguaje-ubicuo
  - mapa-de-contextos
  - capa-anticorrupción
  - descomposición-por-subdominio
  - monolito-modular
  - arquitectura-de-microservicios
  - núcleo-compartido
  - dominio-central
---
# Contexto delimitado

## Resumen

Un contexto delimitado es una frontera explícita dentro de la cual se define y se mantiene consistente un modelo de dominio y un [Lenguaje ubicuo](../lenguaje-ubicuo/). Dentro de la frontera cada término tiene un significado y el modelo tiene un dueño. Fuera de ella, otros contextos son libres de modelar de forma distinta las mismas cosas del mundo real, y las relaciones entre contextos se hacen explícitas en lugar de accidentales.

## También conocido como

Contexto (Context). A veces se dice «frontera de servicio» o «frontera de módulo», pero esos nombres designan decisiones de implementación, no la idea de modelado.

## Intención

Mantener comprensibles los sistemas grandes renunciando a un modelo unificado para toda la empresa y, en cambio, dividir el sistema en partes que tengan cada una un modelo único y coherente, con una traducción clara entre ellas.

## Problema

Piensa en una tienda en línea cuyos sistemas comparten todos una sola clase `Product` y una sola tabla `products`. Merchandising necesita que un producto tenga textos de marketing, imágenes, categorías y un precio. El almacén necesita dimensiones, peso, ubicaciones de contenedor y existencias. Envíos necesita banderas de materiales peligrosos y las empresas de transporte autorizadas para moverlo. Finanzas necesita un código de impuesto y una base de coste.

En cinco años, `Product` creció hasta 140 campos. La mitad admite nulos porque se aplica solo a algunos departamentos. El equipo del almacén quiere que «producto» signifique una unidad de inventario física (SKU), así que una camiseta en tres tallas son tres productos; merchandising quiere que signifique la camiseta, con las tallas como variantes. Ambos significados están en el código, distinguidos por un `parentId` y mucha lógica condicional. Cada cambio a `Product` necesita la aprobación de cuatro equipos, y cada despliegue se arriesga a romper un departamento al que nadie consultó.

Cada departamento tiene razón sobre lo que es un producto, para su propio trabajo. El error es suponer que debe haber un solo modelo. Esa suposición produce un modelo que está mal para todos, más un cuello de botella de coordinación a su alrededor.

## Contexto y fuerzas

- **Los dominios grandes contienen varios modelos válidos.** Palabras como «producto», «cliente» y «cuenta» tienen significados legítimamente distintos en diferentes partes de un negocio.
- **Un modelo unificado es caro.** Conciliar la visión de cada departamento requiere una negociación interminable y produce un compromiso inflado.
- **Los equipos necesitan autonomía.** Un equipo debería poder cambiar su modelo sin coordinarse con todos los demás equipos.
- **El negocio todavía necesita integración.** Un pedido hecho en ventas debe convertirse en un envío en el almacén y una factura en finanzas.
- **Las fronteras cuestan algo.** Cada frontera significa traducción, datos duplicados y posible inconsistencia entre contextos.
- **Las fronteras poco claras son el peor caso.** Los modelos que se mezclan sin que nadie lo note (una [Gran bola de lodo](../gran-bola-de-lodo/)) te dan los costes de la integración y nada de la claridad.

## Solución

Define explícitamente el contexto dentro del cual se aplica un modelo. La guía de Evans es fijar las fronteras en términos de la organización de los equipos, del uso dentro de partes específicas de la aplicación y de manifestaciones físicas como las bases de código y los esquemas de base de datos, y mantener el modelo estrictamente consistente dentro de esos límites sin distraerse con asuntos de fuera.

Los movimientos esenciales son:

- **Nombra el contexto.** «Catálogo», «Almacén», «Envíos», «Facturación». El nombre pasa a formar parte de cómo habla la organización.
- **Dale un modelo y un lenguaje.** Dentro de Almacén, «producto» puede significar el SKU físico, y punto.
- **Dale un dueño.** Idealmente un equipo es dueño de un contexto. Varios equipos compartiendo un contexto recrean el problema de coordinación. (Un equipo puede ser dueño de más de un contexto.)
- **Haz física la frontera donde puedas.** Un módulo o paquete aparte, un esquema aparte, un desplegable aparte, un repositorio aparte. Cuanto más fuerte es la frontera, menos se erosiona, y más cuesta la integración.
- **Integra de forma explícita.** Los contextos se comunican mediante contratos publicados: eventos, API o archivos, con traducción en el borde. Registra las relaciones en un [Mapa de contextos](../mapa-de-contextos/).

Los participantes son:

- **El contexto**: una frontera con nombre que contiene un modelo, su código y normalmente sus datos.
- **El modelo y el lenguaje**: consistentes dentro del contexto, libres de diferir de los vecinos.
- **El equipo dueño**.
- **Los puntos de integración**: interfaces publicadas y traductores, como una [Capa anticorrupción](../capa-anticorrupción/) o un [Servicio de host abierto](../servicio-de-host-abierto/).

Ayuda separar el espacio del problema del espacio de la solución. Un *subdominio* (consulta [Descomposición por subdominio](../descomposición-por-subdominio/) y [Dominio central](../dominio-central/)) es una parte del negocio. Un contexto delimitado es una parte del software. A menudo coinciden uno a uno, y ese es un buen objetivo, pero un contexto heredado puede abarcar varios subdominios, y un subdominio complejo puede ser atendido por más de un contexto.

## Estructura

```mermaid
flowchart LR
    subgraph Catalog["Catalog context"]
        CP["Product: title, description, variants, price"]
    end
    subgraph Warehouse["Warehouse context"]
        WS["StockItem: sku, bin, quantity on hand"]
    end
    subgraph Shipping["Shipping context"]
        SP["Parcel: weight, dimensions, hazmat class"]
    end
    Catalog -- "ProductVariantPublished event" --> Warehouse
    Warehouse -- "StockReserved event" --> Shipping
```

Cada caja es un modelo distinto de una realidad que se solapa. El `Product` del catálogo y el `StockItem` del almacén se refieren a la misma camiseta, pero ninguno de los dos modelos contiene los campos del otro. Comparten solo un identificador (el SKU) y se comunican mediante eventos cuya forma es un contrato deliberado. Dentro de cada caja, el equipo puede renombrar, dividir y refactorizar libremente mientras se respete el contrato.

## Ejemplo

El ejemplo muestra dos contextos en una sola base de código TypeScript, estructurada como un [Monolito modular](../monolito-modular/). Cada contexto tiene su propio modelo de un producto. El catálogo publica un evento de integración; el almacén lo traduce a sus propios términos en la frontera.

```typescript
// contexts/catalog/model.ts: the Catalog context's language
export interface Variant {
  sku: string;
  size: "S" | "M" | "L" | "XL";
  color: string;
}

export class Product {
  constructor(
    readonly productId: string,
    public title: string,
    public description: string,
    public priceCents: number,
    readonly variants: Variant[],
  ) {}
}

// contexts/catalog/contract.ts: the published contract, versioned on purpose
import type { Product } from "./model";

export interface ProductVariantPublishedV1 {
  type: "catalog.ProductVariantPublished.v1";
  sku: string;
  productTitle: string;
  size: string;
  color: string;
  shippingWeightGrams: number;
}

export function toPublishedEvents(product: Product, weights: Map<string, number>): ProductVariantPublishedV1[] {
  return product.variants.map((variant) => ({
    type: "catalog.ProductVariantPublished.v1",
    sku: variant.sku,
    productTitle: product.title,
    size: variant.size,
    color: variant.color,
    shippingWeightGrams: weights.get(variant.sku) ?? 0,
  }));
}
```

El almacén no importa el `Product` del catálogo. Solo conoce el contrato publicado, y de inmediato lo convierte a su propio modelo, donde un SKU es un artículo de inventario con una ubicación de contenedor y una cantidad.

```typescript
// contexts/warehouse/model.ts: the Warehouse context's language

export class StockItem {
  private onHand = 0;
  private reserved = 0;

  constructor(
    readonly sku: string,
    readonly label: string,
    readonly weightGrams: number,
    public binLocation: string | null = null,
  ) {}

  receive(quantity: number): void {
    if (quantity <= 0) throw new Error("Received quantity must be positive");
    this.onHand += quantity;
  }

  reserve(quantity: number): boolean {
    if (this.available < quantity) return false;
    this.reserved += quantity;
    return true;
  }

  get available(): number {
    return this.onHand - this.reserved;
  }
}

export interface StockItemRepository {
  findBySku(sku: string): Promise<StockItem | undefined>;
  save(item: StockItem): Promise<void>;
}

// contexts/warehouse/inbound.ts: translation at the boundary
import { StockItem, type StockItemRepository } from "./model";
import type { ProductVariantPublishedV1 } from "../catalog/contract";

export class CatalogEventTranslator {
  constructor(private readonly stockItems: StockItemRepository) {}

  async onVariantPublished(event: ProductVariantPublishedV1): Promise<void> {
    if (await this.stockItems.findBySku(event.sku)) return; // idempotent: already known
    const label = `${event.productTitle} / ${event.size} / ${event.color}`;
    await this.stockItems.save(new StockItem(event.sku, label, event.shippingWeightGrams));
  }
}
```

Conectándolo todo, aquí con un bus y un repositorio en memoria para mayor claridad:

```typescript
import { Product } from "./contexts/catalog/model";
import { toPublishedEvents } from "./contexts/catalog/contract";
import { StockItem, type StockItemRepository } from "./contexts/warehouse/model";
import { CatalogEventTranslator } from "./contexts/warehouse/inbound";

class InMemoryStockItems implements StockItemRepository {
  private readonly items = new Map<string, StockItem>();
  async findBySku(sku: string) { return this.items.get(sku); }
  async save(item: StockItem) { this.items.set(item.sku, item); }
}

const stockItems = new InMemoryStockItems();
const translator = new CatalogEventTranslator(stockItems);

const tee = new Product("prd-100", "Harbor Tee", "Heavyweight cotton tee", 2_800, [
  { sku: "HT-NVY-M", size: "M", color: "navy" },
  { sku: "HT-NVY-L", size: "L", color: "navy" },
]);

for (const event of toPublishedEvents(tee, new Map([["HT-NVY-M", 210], ["HT-NVY-L", 230]]))) {
  await translator.onVariantPublished(event);
}

const medium = await stockItems.findBySku("HT-NVY-M");
medium?.receive(40);
console.log(medium?.label, medium?.available); // "Harbor Tee / M / navy" 40
```

El catálogo ahora puede añadir campos de SEO, productos en paquete o renombrar `title` sin que el almacén lo note, mientras `ProductVariantPublishedV1` se mantenga estable. El almacén puede añadir números de lote y fechas de caducidad sin inflar el catálogo. En un monolito modular real, harías cumplir la regla «almacén importa solo `catalog/contract`» con una regla de lint o una prueba de arquitectura, porque la frontera es tan fuerte como su cumplimiento. En los microservicios, el evento viajaría por un broker, y la frontera la harían cumplir la red y la [Base de datos por servicio](../base-de-datos-por-servicio/).

## Cuándo usarlo

- El sistema es lo bastante grande para que un solo modelo tenga que servir a departamentos con visiones en conflicto de los mismos conceptos.
- Oyes la misma palabra usada con significados distintos en distintas reuniones («cuenta» en facturación frente a «cuenta» en identidad).
- Varios equipos trabajan en el sistema y se pisan los cambios en clases o tablas compartidas.
- Estás planificando una descomposición en servicios y necesitas fronteras que sigan al negocio en lugar de a la tecnología.
- Te integras con un sistema heredado o de terceros cuyo modelo no quieres adoptar.

## Cuándo no usarlo

- Una aplicación pequeña con un equipo y un vocabulario coherente. Un contexto es todo el sistema; trazar fronteras internas añade traducción sin beneficio.
- Para dividir por capa técnica (un «contexto de UI» y un «contexto de base de datos»). Los contextos siguen a los modelos y al lenguaje, no a los niveles; para esa preocupación consulta [Arquitectura en capas](../arquitectura-en-capas/).
- Cuando las fronteras se trazan antes de que alguien entienda el dominio. Las fronteras duras y prematuras (sobre todo como servicios separados) son caras de mover; empieza con módulos y endurécelas después.
- Como excusa para duplicar un concepto de verdad compartido y estable en el que ambos lados deberían estar de acuerdo. A veces un pequeño [Núcleo compartido](../núcleo-compartido/) es más barato que dos modelos más traducción.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada modelo se mantiene coherente y lo bastante pequeño para entenderse | Código de traducción en cada frontera |
| Los equipos pueden cambiar su modelo de forma independiente | Los datos sobre la misma cosa se duplican entre contextos |
| El lenguaje es preciso porque su alcance es limitado | La consistencia entre contextos suele ser eventual, no inmediata |
| Costuras naturales para módulos, servicios y propiedad de los equipos | Las fronteras equivocadas son caras de mover, sobre todo una vez distribuidas |
| Los modelos heredados y de terceros pueden aislarse | Requiere acuerdo organizacional sobre la propiedad |

La tensión central está entre la autonomía y la integración. Las fronteras fuertes y explícitas permiten que cada contexto evolucione rápido y mantenga limpio su modelo, pero cada frontera necesita traducción, datos duplicados y contratos que alguien debe mantener. Las fronteras débiles abaratan la integración hoy y convierten el sistema en un solo modelo enredado mañana. Elige las fronteras donde cambia el lenguaje y donde la propiedad de los equipos se divide de forma natural, y haz que su fuerza sea proporcional a la independencia con la que necesitan moverse los dos lados.

## Notas de implementación

- **Busca las costuras lingüísticas.** Los lugares donde una palabra cambia de significado, o donde las personas expertas de distintos departamentos no se ponen de acuerdo, son fuertes candidatos a fronteras.
- **Alinéalos con los equipos.** La [Ley de Conway](../ley-de-conway/) dice que la estructura de tu sistema reflejará tu estructura de comunicación. Úsala a propósito: un equipo por contexto donde sea posible.
- **Contexto no significa microservicio.** Un contexto delimitado puede ser un paquete en un monolito, un conjunto de servicios o un solo servicio. Los microservicios no deberían ser más pequeños que un contexto de una forma que divida un modelo a través de una red.
- **Comparte identificadores, no modelos.** Los contextos suelen compartir los ID (SKU, número de cliente) y traducir todo lo demás.
- **Versiona los contratos de integración.** Trata los eventos y las API publicados como productos con versiones, y considera los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) para probarlos.
- **Haz cumplir la frontera.** Las reglas de dependencias, los esquemas separados y los archivos de propiedad del código evitan que una frontera en proceso se erosione.
- **Revisa de nuevo las fronteras.** A medida que crece el entendimiento, los contextos se dividen y de vez en cuando se fusionan. Dibuja el [Mapa de contextos](../mapa-de-contextos/) actual y actualízalo cuando cambie la realidad.

## Usos conocidos

- *Domain-Driven Design* de Evans introdujo el patrón con ejemplos como los contextos de reservas y de envíos en un sistema de carga.
- La guía de arquitectura de microservicios de Microsoft usa los contextos delimitados como punto de partida para las fronteras de los servicios, incluso en su aplicación de referencia eShopOnContainers.
- El catálogo microservices.io de Chris Richardson relaciona directamente la descomposición de servicios por subdominio con los contextos delimitados de DDD.
- Los sistemas autocontenidos y muchos diseños de monolito modular usan los contextos delimitados como su unidad de modularidad.

## Patrones relacionados

- [Lenguaje ubicuo](../lenguaje-ubicuo/): el lenguaje cuyo alcance define un contexto delimitado.
- [Mapa de contextos](../mapa-de-contextos/): el mapa de los contextos y las relaciones entre ellos.
- [Capa anticorrupción](../capa-anticorrupción/): una frontera traductora que protege a un contexto de un modelo ajeno.
- [Núcleo compartido](../núcleo-compartido/): un solapamiento deliberado y pequeño entre dos contextos.
- [Descomposición por subdominio](../descomposición-por-subdominio/): usa los subdominios y los contextos para encontrar las fronteras de los servicios.
- [Dominio central](../dominio-central/): el subdominio cuyo contexto merece la mayor inversión en modelado.
- [Monolito modular](../monolito-modular/): un solo desplegable con los contextos como módulos cuyo aislamiento se hace cumplir.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): un estilo donde los contextos a menudo se convierten en servicios desplegables de forma independiente.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003, capítulo 14, «Maintaining Model Integrity». <https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Eric Evans, *Domain-Driven Design Reference: Definitions and Pattern Summaries*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 2, «Domains, Subdomains, and Bounded Contexts». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Vaughn Vernon, *Domain-Driven Design Distilled*, Addison-Wesley, 2016. <https://www.informit.com/store/domain-driven-design-distilled-9780134434421>
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- Microsoft, «Designing a DDD-oriented microservice», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Chris Richardson, «Pattern: Decompose by subdomain», microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
