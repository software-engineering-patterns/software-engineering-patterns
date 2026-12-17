---
title: Descomposición por subdominio
slug: descomposición-por-subdominio
category: microservices
kind: pattern
summary: Traza las fronteras de los servicios alrededor de los subdominios y los contextos delimitados que encuentras con el diseño guiado por el dominio, para que cada servicio sea dueño de un modelo de dominio consistente.
aliases:
  - Descomposición por contextos delimitados
  - Descomposición DDD
  - Decompose by Subdomain
  - Bounded-Context Decomposition
  - DDD Decomposition
tags:
  - microservices
  - decomposition
  - domain-driven-design
  - architecture
related:
  - contexto-delimitado
  - descomposición-por-capacidad-de-negocio
  - dominio-central
  - mapa-de-contextos
  - lenguaje-ubicuo
  - capa-anticorrupción
  - base-de-datos-por-servicio
  - servicio-por-equipo
---
# Descomposición por subdominio

## Resumen

La descomposición por subdominio aplica el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design) (DDD) a las fronteras de los servicios. Divides el dominio del negocio en subdominios, clasificas cada uno como central, de soporte o genérico, modelas cada uno con su propio [Contexto delimitado](../contexto-delimitado/) e implementas cada contexto delimitado como un servicio. La frontera sigue el lugar donde un modelo del dominio y su lenguaje se mantienen consistentes, así que cada servicio tiene un modelo coherente en lugar de un acuerdo intermedio compartido con todos.

## También conocido como

Descomposición por contextos delimitados (Bounded-Context Decomposition), descomposición DDD (DDD Decomposition).

## Intención

Encontrar las fronteras de los servicios donde los modelos del dominio se separan de forma natural, para que cada servicio sea dueño de un modelo con un [Lenguaje ubicuo](../lenguaje-ubicuo/), e invertir el esfuerzo de diseño donde el negocio de verdad compite.

## Problema

Una empresa de entrega de comida tiene una sola clase `Order` en su monolito. El código de cara a la clientela la usa para la canasta, los precios y las promociones. La cocina la usa para las comandas de preparación y los tiempos. El código de asignación de repartidores la usa para las ubicaciones de recolección y entrega. Finanzas la usa para la comisión y los impuestos. La clase tiene 70 campos, la mitad de ellos anulables porque solo tienen sentido en una fase, y un enum de estatus con 23 valores que ninguna persona por sí sola puede explicar.

Cuando el equipo intenta dividir esto en microservicios por capacidad de negocio, obtiene un servicio de «Gestión de pedidos» y devuelve justo a donde empezó: un servicio que guarda un solo modelo sobrecargado que cuatro grupos de personas cambian por cuatro razones distintas. La palabra «pedido» no es el problema. El problema es que la cocina, el repartidor y el contador quieren decir cosas distintas con ella, y forzar un modelo a servirles a todos acopla cada cambio con todos los demás.

Necesitas una forma de encontrar las fronteras en los lugares donde cambia el significado, y una forma de decidir cuáles de esas áreas merecen a tu mejor gente y tu diseño más cuidadoso.

## Contexto y fuerzas

- **Un modelo por significado.** Un modelo que intenta servir a todos los usos se vuelve vago y frágil. Los modelos separados derivan menos cuando tienen dueños separados.
- **El lenguaje sigue a las fronteras.** Cuando la misma palabra significa cosas distintas para distintos grupos, eso normalmente es una frontera.
- **Capacidad de diseño limitada.** No puedes modelar todo con cuidado. El esfuerzo debería ir donde el negocio se diferencia.
- **Autonomía de los servicios.** Los servicios deberían cambiar, desplegarse y guardar datos de forma independiente.
- **Carga de la colaboración.** Cada frontera agrega traducción, integración y consistencia eventual.
- **Aprender lleva tiempo.** El entendimiento del dominio mejora a medida que construyes, así que las primeras fronteras rara vez son perfectas.

## Solución

Analiza el espacio del problema y luego diseña el espacio de la solución.

En el **espacio del problema**, divide el dominio en subdominios: áreas del negocio con su propio propósito y su propia experiencia. DDD los clasifica:

- **Subdominio central**: donde el negocio compite y se diferencia. Para la empresa de entregas, la optimización de la asignación (emparejar repartidores con pedidos) es central. Constrúyelo internamente con tu equipo más fuerte; consulta [Dominio central](../dominio-central/).
- **Subdominio de soporte**: necesario y específico del negocio, pero no un diferenciador, como la incorporación de restaurantes. Constrúyelo de forma simple.
- **Subdominio genérico**: problemas resueltos que tiene cada negocio, como los pagos, la identidad o el correo electrónico. Compra o adopta un producto existente.

En el **espacio de la solución**, modela cada subdominio con un contexto delimitado: una frontera explícita dentro de la cual un modelo y un lenguaje se aplican de forma consistente. Implementa cada contexto delimitado como un servicio, con su propio almacén de datos según la [Base de datos por servicio](../base-de-datos-por-servicio/). Donde los contextos colaboran, describe la relación de forma explícita en un [Mapa de contextos](../mapa-de-contextos/): quién está río arriba, quién se conforma y dónde traduce una [Capa anticorrupción](../capa-anticorrupción/).

Los participantes son:

- **Subdominio**: una parte del espacio del problema, clasificada como central, de soporte o genérica.
- **Contexto delimitado**: la frontera de un modelo en el espacio de la solución; idealmente uno por subdominio.
- **Servicio**: la unidad desplegable que implementa un contexto delimitado. Un contexto grande puede dividirse en unos cuantos servicios, pero un servicio no debería abarcar varios contextos.
- **Mapa de contextos**: las relaciones y las traducciones documentadas entre contextos.
- **Personas expertas en el dominio**: las personas cuyo lenguaje define el modelo de cada contexto.

La diferencia con la [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) es el punto de partida. La descomposición por capacidades empieza con un mapa de arquitectura de negocio de lo que hace la organización. La descomposición por subdominio empieza con los modelos y el lenguaje, y con la pregunta de dónde compite el negocio. En la práctica las fronteras a menudo coinciden; donde difieren, la vista por subdominios normalmente expone un modelo que el nombre de una capacidad escondía.

## Estructura

```mermaid
flowchart LR
    subgraph Core
        D[Dispatch context: Delivery, Courier]
    end
    subgraph Supporting
        K[Kitchen context: Ticket, PrepTime]
        O[Ordering context: Basket, Order]
    end
    subgraph Generic
        P[Payments context: wraps external provider]
    end
    O -- OrderPlaced event --> K
    O -- OrderPlaced event --> D
    K -- TicketReady event --> D
    O -- via anti-corruption layer --> P
```

Cada caja es un contexto delimitado implementado como un servicio, agrupado por tipo de subdominio. El contexto de Pedidos publica `OrderPlaced`; Cocina y Asignación lo traducen cada uno a su propio modelo (una comanda, una entrega). Pagos es genérico, respaldado por un proveedor externo, y el contexto de Pedidos lo alcanza a través de una capa anticorrupción para que el modelo del proveedor no se filtre hacia adentro.

## Ejemplo

La única clase `Order` se vuelve tres modelos en tres servicios. Cada contexto conserva solo lo que necesita y traduce el evento compartido a su propio lenguaje.

```typescript
// Published language: the event contract shared between contexts.
export interface OrderPlaced {
  type: "OrderPlaced";
  orderId: string;
  restaurantId: string;
  items: { menuItemId: string; name: string; quantity: number }[];
  deliveryAddress: { lat: number; lng: number; line1: string };
  placedAt: string; // ISO 8601
}

// Kitchen context: an order is a ticket to prepare.
namespace Kitchen {
  export type TicketState = "accepted" | "preparing" | "ready";

  export class Ticket {
    private state: TicketState = "accepted";
    constructor(
      readonly ticketId: string,
      readonly restaurantId: string,
      readonly lines: readonly { name: string; quantity: number }[],
      readonly readyBy: Date,
    ) {}

    startPreparing(): void {
      if (this.state !== "accepted") throw new Error(`cannot start a ${this.state} ticket`);
      this.state = "preparing";
    }
    markReady(): void {
      if (this.state !== "preparing") throw new Error("ticket is not being prepared");
      this.state = "ready";
    }
  }

  export function onOrderPlaced(event: OrderPlaced, prepMinutes: number): Ticket {
    const readyBy = new Date(Date.parse(event.placedAt) + prepMinutes * 60_000);
    return new Ticket(
      `ticket-${event.orderId}`,
      event.restaurantId,
      event.items.map(({ name, quantity }) => ({ name, quantity })),
      readyBy,
    );
  }
}

// Dispatch context (core): an order is a delivery to assign to a courier.
namespace Dispatch {
  export interface Location { lat: number; lng: number }
  export interface Courier { courierId: string; location: Location; available: boolean }

  export class Delivery {
    courierId?: string;
    constructor(
      readonly deliveryId: string,
      readonly pickup: Location,
      readonly dropOff: Location,
    ) {}

    assign(candidates: readonly Courier[]): Courier {
      const best = candidates
        .filter((c) => c.available)
        .sort((a, b) => distanceKm(a.location, this.pickup) - distanceKm(b.location, this.pickup))[0];
      if (!best) throw new Error(`no courier available for ${this.deliveryId}`);
      this.courierId = best.courierId;
      return best;
    }
  }

  export function onOrderPlaced(event: OrderPlaced, restaurantLocation: Location): Delivery {
    const { lat, lng } = event.deliveryAddress;
    return new Delivery(`delivery-${event.orderId}`, restaurantLocation, { lat, lng });
  }

  function distanceKm(a: Location, b: Location): number {
    const rad = Math.PI / 180;
    const dLat = (b.lat - a.lat) * rad;
    const dLng = (b.lng - a.lng) * rad;
    const h = Math.sin(dLat / 2) ** 2 +
      Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
}

// Usage: each service subscribes to the same event and builds its own model.
const event: OrderPlaced = {
  type: "OrderPlaced",
  orderId: "o-1042",
  restaurantId: "r-17",
  items: [{ menuItemId: "m-3", name: "Pad Thai", quantity: 2 }],
  deliveryAddress: { lat: 52.3702, lng: 4.8952, line1: "Damrak 1" },
  placedAt: new Date().toISOString(),
};

const ticket = Kitchen.onOrderPlaced(event, 15);
ticket.startPreparing();

const delivery = Dispatch.onOrderPlaced(event, { lat: 52.3676, lng: 4.9041 });
delivery.assign([
  { courierId: "c-1", location: { lat: 52.36, lng: 4.9 }, available: true },
  { courierId: "c-2", location: { lat: 52.39, lng: 4.88 }, available: true },
]);
```

En código real cada espacio de nombres es un servicio separado con su propio repositorio y su propia base de datos; los espacios de nombres mantienen el ejemplo en un solo listado. La cocina nunca ve coordenadas y el despachador nunca ve artículos del menú. Cada modelo impone sus propias reglas (una comanda no puede marcarse como lista antes de que empiece la preparación), y el único acoplamiento es el contrato publicado de `OrderPlaced`. Fíjate dónde vive la sofisticación: la asignación, el subdominio central, es donde invertirías en enrutamiento y optimización reales, mientras que el modelo de la cocina se mantiene deliberadamente simple.

## Cuándo usarlo

- El dominio es complejo, y los mismos términos significan cosas distintas para distintos grupos de personas expertas.
- Tienes acceso a personas expertas en el dominio y puedes costear el modelado colaborativo, como los talleres de event storming.
- Necesitas decidir dónde invertir el esfuerzo de ingeniería, y la clasificación en central, de soporte y genérico da una respuesta clara.
- Una división basada en capacidades produjo un servicio cuyo modelo sigue sobrecargado.
- Ya usas patrones tácticos de DDD (el [Agregado](../agregado/), el [Evento de dominio](../evento-de-dominio/)) dentro de los servicios y quieres que las fronteras coincidan.

## Cuándo no usarlo

- El dominio es un CRUD (create, read, update, delete) simple con poco comportamiento. El análisis por subdominios agrega ceremonia sin revelar mucho.
- No hay nadie con conocimiento real del dominio disponible. Los contextos delimitados que adivinan solo las personas ingenieras tienden a reflejar el esquema de la base de datos.
- Ya existe un mapa de capacidades de negocio creíble y los modelos del dominio son directos. La [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) te lleva ahí más rápido.
- El producto está en una etapa temprana y el dominio se entiende poco. Empieza con módulos en un [Monolito modular](../monolito-modular/), donde mover una frontera es una refactorización, no una migración.
- Te tienta hacer de cada [Agregado](../agregado/) un servicio. Los agregados son fronteras de consistencia dentro de un contexto, demasiado pequeños para ser servicios por sí solos (consulta [Nanoservicios](../nanoservicios/)).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada servicio tiene un modelo y un lenguaje coherentes | Requiere experiencia en el dominio y habilidad de modelado que a muchos equipos les falta |
| Las fronteras caen donde cambian los significados, lo que minimiza los cambios entre servicios | Traducir entre modelos agrega código, eventos y consistencia eventual |
| La clasificación en central, de soporte y genérico enfoca el esfuerzo y las decisiones de construir o comprar | Las primeras fronteras a menudo están mal y son caras de mover una vez que los datos se dividen |
| Los mapas de contextos hacen explícitas las relaciones de integración | El vocabulario de DDD puede volverse una jerga que excluye a la gente del negocio que debería incluir |
| Funciona bien con la integración guiada por eventos y los patrones tácticos de DDD | Los equipos demasiado entusiastas producen demasiados contextos diminutos |

La tensión central está entre la pureza del modelo y el costo de integración. Cada nuevo contexto delimitado te da un modelo más limpio y una nueva traducción que mantener. Divide donde el lenguaje y las reglas de verdad divergen, y acepta algo de duplicación de datos (un ID de pedido, una dirección) entre contextos como el precio de la independencia. Cuando dos contextos traducen cada campo uno a uno y cambian al mismo paso, probablemente son un solo contexto.

## Notas de implementación

- **Escucha el lenguaje.** Haz talleres de event storming o parecidos y anota dónde las personas expertas usan la misma palabra de forma distinta o palabras distintas para lo mismo. Esas son fronteras candidatas.
- **Mapea antes de dividir.** Dibuja el [Mapa de contextos](../mapa-de-contextos/) del sistema actual, incluidos los contextos implícitos del monolito, antes de diseñar el destino.
- **Comparte identificadores, no modelos.** Los contextos se refieren a las entidades de los demás por ID y copian solo los atributos que necesitan.
- **Usa contratos publicados.** Define los eventos de integración y las APIs como un lenguaje publicado, versionado y probado por sus consumidores (consulta [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/)).
- **Compra los subdominios genéricos.** Los pagos, la identidad y las notificaciones rara vez valen la pena de construir. Envuelve el producto detrás de una [Capa anticorrupción](../capa-anticorrupción/).
- **Mantén el núcleo pequeño y bien dotado de personal.** Asigna a las personas ingenieras con más experiencia al subdominio central, y resiste la tentación de mover asuntos genéricos hacia él.
- **Revisa las fronteras de nuevo.** A medida que el dominio evoluciona, los contextos pueden fusionarse o dividirse. Planea para ello en lugar de tratar el primer mapa como permanente.

## Usos conocidos

- El ejemplo FTGO de Chris Richardson en *Microservices Patterns* identifica subdominios como la toma de pedidos, la gestión de la cocina, la entrega y la contabilidad, y los mapea a servicios.
- La guía del Azure Architecture Center de Microsoft sobre el diseño de microservicios recorre el análisis del dominio de una aplicación de entrega con drones, de los subdominios a los contextos delimitados y a los servicios.
- *Implementing Domain-Driven Design* de Vaughn Vernon trabaja el mapeo de subdominios y contextos sobre una aplicación de ejemplo con varios contextos.

## Patrones relacionados

- [Contexto delimitado](../contexto-delimitado/): el bloque de construcción de DDD que este patrón convierte en servicios.
- [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/): la estrategia hermana basada en un mapa de capacidades; a menudo se usa primero y luego se refina con el análisis por subdominios.
- [Dominio central](../dominio-central/): la clasificación de subdominios que decide dónde invertir.
- [Mapa de contextos](../mapa-de-contextos/): documenta cómo se relacionan los servicios resultantes.
- [Lenguaje ubicuo](../lenguaje-ubicuo/): el lenguaje compartido cuyas fronteras revelan los contextos.
- [Capa anticorrupción](../capa-anticorrupción/): protege el modelo de un contexto de los modelos río arriba o externos.
- [Base de datos por servicio](../base-de-datos-por-servicio/): mantiene el modelo de cada contexto en su propio almacén.
- [Servicio por equipo](../servicio-por-equipo/): le da a cada contexto un solo equipo dueño.

## Referencias y lecturas adicionales

- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003.
- Eric Evans, *Domain-Driven Design Reference*, Domain Language, 2015. <https://www.domainlanguage.com/ddd/reference/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013.
- Vlad Khononov, *Learning Domain-Driven Design*, O'Reilly, 2021.
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 2, «Decomposition strategies». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Decompose by subdomain», microservices.io. <https://microservices.io/patterns/decomposition/decompose-by-subdomain.html>
- Martin Fowler, «BoundedContext», martinfowler.com, 2014. <https://martinfowler.com/bliki/BoundedContext.html>
- Microsoft, «Using domain analysis to model microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/model/domain-analysis>
- Microsoft, «Identify domain-model boundaries for each microservice», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/architect-microservice-container-applications/identify-microservice-domain-model-boundaries>
- Wikipedia, «Domain-driven design». <https://en.wikipedia.org/wiki/Domain-driven_design>
