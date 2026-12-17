---
title: Arquitectura de cortes verticales
slug: arquitectura-de-cortes-verticales
category: architecture
kind: pattern
summary: Organiza una aplicación alrededor de funcionalidades o solicitudes individuales, cada una un corte que es dueño de todo, desde el endpoint hasta el acceso a datos, en lugar de alrededor de capas técnicas horizontales.
aliases:
  - Cortes por funcionalidad
  - Carpetas por funcionalidad
  - Vertical Slice Architecture
  - Feature slices
  - Feature folders
tags:
  - code-organization
  - cohesion
  - coupling
  - cqrs
related:
  - arquitectura-en-capas
  - arquitectura-limpia
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - guion-de-transacción
  - mediador
  - monolito-modular
  - modelo-de-dominio
  - alta-cohesión
---
# Arquitectura de cortes verticales

## Resumen

La arquitectura de cortes verticales estructura una aplicación por funcionalidad en lugar de por capa técnica. Cada solicitud que gestiona el sistema, como «hacer pedido» u «obtener resumen del pedido», es un corte que contiene su propio modelo de entrada, su validación, su lógica, su acceso a datos y su respuesta, normalmente en una carpeta o incluso en un archivo. Los cortes comparten entre sí lo menos posible, así que agregar o cambiar una funcionalidad significa tocar un corte en lugar de editar cada capa.

## También conocido como

Cortes por funcionalidad, carpetas por funcionalidad. Jimmy Bogard nombró y describió el enfoque en su artículo de 2018 «Vertical Slice Architecture», a partir de años de usarlo con su biblioteca MediatR. Está relacionado con «empaquetar por funcionalidad», pero es más acotado.

## Intención

Maximizar la [cohesión](https://en.wikipedia.org/wiki/Cohesion_(computer_science)) dentro de una funcionalidad y minimizar el acoplamiento entre funcionalidades, para que cada cambio sea local y cada corte pueda usar la implementación más simple que se ajuste a sus propias necesidades.

## Problema

Piensa en un sistema de pedidos típico en capas: controladores, servicios, repositorios y entidades, cada uno en su propia carpeta o proyecto. Te piden agregar «permitir que los clientes apliquen una tarjeta de regalo al pagar». Agregas un endpoint a `OrdersController`, un método a `OrderService`, un método a `IOrderRepository` y a su implementación, una propiedad a la entidad `Order` y un campo a `OrderDto`. Cinco archivos en cinco carpetas, la mayoría de los cuales ya miden cientos de líneas porque cada funcionalidad del área de pedidos les ha estado agregando cosas durante años.

Las capas hicieron fácil encontrar cada tipo de código, pero repartieron cada funcionalidad por toda la base de código. Los servicios compartidos crecen hasta volverse cajones de sastre de métodos poco relacionados. Un cambio a `OrderService` para soportar tarjetas de regalo arriesga romper los reembolsos, porque ambos usan el mismo método con una bandera nueva. Las lecturas que solo necesitan tres columnas pasan por el mismo repositorio y el mismo objeto de dominio rico que las escrituras complejas, así que cargas un agregado y lo mapeas dos veces solo para mostrar una lista. Y la regla de la [Arquitectura en capas](../arquitectura-en-capas/) de que cada solicitud debe pasar por cada capa agrega ceremonia a las operaciones más simples.

## Contexto y fuerzas

- **Los cambios normalmente tienen forma de funcionalidad.** Las solicitudes de producto llegan como «agrega esta capacidad», no como «cambia la capa de acceso a datos».
- **Las funcionalidades difieren en complejidad.** Una pantalla de consulta y un motor de precios no merecen la misma estructura.
- **Las abstracciones compartidas atraen acoplamiento.** Un repositorio o un servicio genérico que usa cada funcionalidad hace que cada funcionalidad dependa de las necesidades de todas las demás.
- **La duplicación también es un riesgo.** Sin código compartido, la misma validación o el mismo cálculo pueden desalinearse entre cortes.
- **Los equipos necesitan convenciones.** La libertad total dentro de cada corte puede volver inconsistente la base de código.
- **Las preocupaciones transversales siguen existiendo.** Los logs, la autorización, las transacciones y la validación se aplican a cada solicitud.

## Solución

Trata cada solicitud como una unidad de diseño. Para cada comando (un cambio) y cada consulta (una lectura), crea un corte que sea dueño del camino completo desde el borde del sistema hasta el almacén de datos y de vuelta. Agrupa juntos los archivos del corte, con el nombre de la funcionalidad. Dentro de un corte, usa el enfoque que le convenga: unas cuantas líneas de SQL para una consulta simple, un [Modelo de dominio](../modelo-de-dominio/) rico para un comando cargado de reglas, una llamada a un servicio externo para otra cosa.

Los participantes son:

- **Solicitud**: el tipo de entrada de una operación, como `PlaceOrder` o `GetOrderSummary`.
- **Manejador**: el código que cumple la solicitud. Puede ser una sola función. Puede hablar directamente con la base de datos, llamar a objetos de dominio, o ambas cosas.
- **Respuesta**: el tipo de salida, con la forma que necesita quien llama y no la de la base de datos.
- **Validador** (opcional): las reglas de entrada de esa solicitud, guardadas junto a ella.
- **Pipeline** (opcional): comportamientos transversales (logs, validación, autorización, transacciones) aplicados alrededor de cada manejador, a menudo mediante un [Mediador](../mediador/) o middleware.
- **Código de dominio compartido**: objetos y servicios de dominio extraídos cuando varios cortes de verdad necesitan las mismas reglas de negocio. Crece a partir de la refactorización, no de capas definidas de antemano.

El enfoque encaja de forma natural con la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/), porque los comandos y las consultas ya son cortes separados con modelos separados. La guía de Bogard es empezar cada corte de forma simple, al estilo de un [Guion de transacción](../guion-de-transacción/), y refactorizar hacia un modelo de dominio cuando aparezcan malos olores como la lógica de negocio duplicada.

## Estructura

```mermaid
flowchart LR
    subgraph PlaceOrder[Place order slice]
      PO1[Endpoint] --> PO2[Validator] --> PO3[Handler] --> PO4[Domain model + repository]
    end
    subgraph GetSummary[Get order summary slice]
      GS1[Endpoint] --> GS2[Handler] --> GS3[Direct SQL query]
    end
    subgraph CancelOrder[Cancel order slice]
      CO1[Endpoint] --> CO2[Handler] --> CO3[Domain model + repository]
    end
    PO4 --> DB[(Database)]
    GS3 --> DB
    CO3 --> DB
```

Lee el diagrama como columnas y no como filas. En un diseño en capas, verías bandas horizontales (presentación, negocio, datos) que cruza cada solicitud. Aquí cada solicitud es una columna vertical con su propio camino hacia la base de datos. Los cortes de hacer pedido y cancelar pedido usan ambos el mismo modelo de dominio porque comparten reglas de negocio; el corte del resumen se lo salta y lee exactamente las columnas que necesita.

## Ejemplo

Aquí está un área funcional de pedidos organizada en cortes. La estructura de directorios lleva buena parte del diseño:

```text
src/features/orders/
  place-order.ts
  get-order-summary.ts
  cancel-order.ts
  order.ts          // shared domain rules, extracted once two slices needed them
src/infrastructure/
  db.ts
  http.ts
```

El corte del comando valida la entrada, usa el objeto de dominio para sus reglas y escribe dentro de una transacción. Todo lo que necesita está en un archivo.

```typescript
// src/features/orders/place-order.ts
import type { Db } from "../../infrastructure/db.js";
import { DomainError, Order } from "./order.js";

export interface PlaceOrderRequest {
  customerId: string;
  lines: { sku: string; quantity: number }[];
}

export interface PlaceOrderResponse {
  orderId: string;
  totalCents: number;
}

export async function placeOrder(db: Db, input: unknown): Promise<PlaceOrderResponse> {
  const request = validate(input);

  return db.transaction(async (tx) => {
    const skus = request.lines.map((l) => l.sku);
    const prices = await tx.query<{ sku: string; price_cents: number }>(
      "select sku, price_cents from products where sku = any($1) and active",
      [skus],
    );
    const order = Order.place(request.customerId, request.lines, new Map(prices.map((p) => [p.sku, p.price_cents] as const)));

    await tx.execute(
      "insert into orders (id, customer_id, status, total_cents) values ($1, $2, $3, $4)",
      [order.id, order.customerId, order.status, order.totalCents],
    );
    for (const line of order.lines) {
      await tx.execute(
        "insert into order_lines (order_id, sku, quantity, unit_price_cents) values ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    return { orderId: order.id, totalCents: order.totalCents };
  });
}

// Validation lives with the slice that needs it.
function validate(input: unknown): PlaceOrderRequest {
  const body = input as Partial<PlaceOrderRequest> | null;
  if (typeof body?.customerId !== "string" || body.customerId.length === 0) throw new DomainError("customerId is required");
  if (!Array.isArray(body.lines) || body.lines.length === 0) throw new DomainError("at least one line is required");
  for (const line of body.lines) {
    if (typeof line?.sku !== "string" || !Number.isInteger(line.quantity) || line.quantity <= 0) {
      throw new DomainError("each line needs a sku and a positive integer quantity");
    }
  }
  return { customerId: body.customerId, lines: body.lines.map((l) => ({ sku: l.sku, quantity: l.quantity })) };
}
```

El corte de la consulta es distinto a propósito. No tiene objeto de dominio ni repositorio, y devuelve exactamente lo que muestra la pantalla.

```typescript
// src/features/orders/get-order-summary.ts
import type { Db } from "../../infrastructure/db.js";

export interface OrderSummary {
  orderId: string;
  status: string;
  totalCents: number;
  itemCount: number;
  placedAt: string;
}

export async function getOrderSummary(db: Db, orderId: string, customerId: string): Promise<OrderSummary | null> {
  const rows = await db.query<OrderSummary>(
    `select o.id as "orderId", o.status, o.total_cents as "totalCents",
            coalesce(sum(l.quantity), 0)::int as "itemCount", o.created_at as "placedAt"
       from orders o left join order_lines l on l.order_id = o.id
      where o.id = $1 and o.customer_id = $2
      group by o.id`,
    [orderId, customerId],
  );
  return rows[0] ?? null;
}
```

El objeto de dominio compartido contiene solo las reglas que necesita más de un corte, y la conexión HTTP es una lista delgada de rutas, cada una apuntando a un corte.

```typescript
// src/features/orders/order.ts
import { randomUUID } from "node:crypto";

export class DomainError extends Error {}

interface OrderLine { sku: string; quantity: number; unitPriceCents: number }

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: readonly OrderLine[],
    readonly status: "placed" | "canceled",
  ) {}

  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  static place(customerId: string, lines: { sku: string; quantity: number }[], prices: Map<string, number>): Order {
    const priced = lines.map((l) => {
      const unitPriceCents = prices.get(l.sku);
      if (unitPriceCents === undefined) throw new DomainError("Unknown or inactive SKU " + l.sku);
      return { ...l, unitPriceCents };
    });
    return new Order(randomUUID(), customerId, priced, "placed");
  }
}

// src/infrastructure/http.ts (excerpt)
import { placeOrder } from "../features/orders/place-order.js";
import { getOrderSummary } from "../features/orders/get-order-summary.js";
import type { Db } from "./db.js";

export function routes(db: Db) {
  return {
    "POST /orders": (body: unknown) => placeOrder(db, body),
    "GET /orders/:id": (params: { id: string }, user: { customerId: string }) =>
      getOrderSummary(db, params.id, user.customerId),
  } as const;
}
```

Agregar tarjetas de regalo ahora significa agregar `apply-gift-card.ts` junto a estos archivos y una ruta. Nada en `get-order-summary.ts` cambia, y nada fuera de la carpeta de pedidos necesita enterarse.

## Cuándo usarlo

- La mayor parte del trabajo llega como funcionalidades nuevas o cambiadas, y quieres que cada cambio toque la menor cantidad posible de archivos.
- Las funcionalidades varían mucho en complejidad, y quieres que las simples sigan siendo simples.
- Ya separas los comandos de las consultas, o quieres hacerlo, y un solo modelo compartido para ambos se volvió incómodo.
- Una base de código en capas desarrolló «servicios dios» y repositorios genéricos de los que depende cada funcionalidad.
- El equipo se siente cómodo reconociendo la duplicación y extrayendo la lógica compartida cuando aparece.

## Cuándo no usarlo

- La aplicación es sobre todo una capa delgada de crear, leer, actualizar y borrar (CRUD) sobre una base de datos con operaciones casi idénticas; un enfoque genérico puede ser más corto.
- El equipo tiene poca experiencia refactorizando y dejaría que las reglas de negocio duplicadas se desalinearan entre cortes.
- El dominio está dominado por invariantes complejas y entrelazadas que tocan la mayoría de las operaciones; un modelo de dominio central y fuerte puede ser el mejor principio organizador, con cortes solo en el borde de la aplicación.
- Necesitas capas técnicas estrictas e impuestas por razones regulatorias u organizacionales, por ejemplo equipos separados dueños de la interfaz de usuario y de la capa de datos.
- La base de código es una biblioteca reutilizable y no una aplicación que atiende solicitudes; no hay «solicitudes» naturales por las cuales cortar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los cambios son locales: una funcionalidad, una carpeta | Algo de duplicación entre cortes hasta que se refactoriza |
| Cada corte puede usar el enfoque adecuado más simple | Inconsistencia entre cortes si las convenciones son débiles |
| No hay servicios compartidos que crezcan hasta volverse objetos dios | Las reglas de negocio compartidas se pueden pasar por alto y desalinear |
| Encaja de forma natural con CQRS; las consultas pueden saltarse el modelo de dominio | Las preocupaciones transversales necesitan un pipeline o middleware para mantenerse consistentes |
| Es fácil borrar una funcionalidad: quitas su corte | Quienes están acostumbrados a las capas deben aprender cuándo extraer código compartido |
| Las personas nuevas en el equipo pueden entender una funcionalidad de punta a punta | Es más difícil cambiar la infraestructura en bloque, porque los cortes la usan directamente |

La tensión central está entre la localidad y la reutilización. Las arquitecturas en capas y limpia te empujan a definir abstracciones reutilizables desde el principio, lo que mantiene consistente el código pero acopla las funcionalidades a través de esas abstracciones. Los cortes verticales te empujan a mantener todo local, lo que desacopla las funcionalidades pero arriesga la duplicación. El enfoque de cortes lo resuelve posponiendo la reutilización: escribe cada corte de forma sencilla, y luego extrae la lógica de dominio compartida cuando aparezca duplicación real (la [Regla de tres](../regla-de-tres/) es una heurística útil). Eso solo funciona si de verdad haces la refactorización.

## Notas de implementación

- **Nombra los cortes según el comportamiento.** `place-order`, `cancel-order`, `get-order-summary`, no `order-service`.
- **Mantén las preocupaciones transversales en un pipeline.** La autorización, la validación, los logs y las transacciones pertenecen al middleware o a los comportamientos del mediador, para que cada corte no los reinvente.
- **Agrupa por área funcional.** Una carpeta por área de negocio (pedidos, facturación, catálogo) con los cortes dentro mantiene navegable el árbol. Esas áreas a menudo se vuelven los módulos de un [Monolito modular](../monolito-modular/).
- **Extrae el código de dominio de forma deliberada.** Cuando dos cortes necesitan la misma invariante, muévela a un objeto o a una función de dominio, como hace `Order.place` arriba.
- **Prueba a nivel de corte.** Las pruebas de integración que envían una solicitud a un manejador y revisan la base de datos dan mucha confianza con pocos mocks, porque el corte es la unidad de comportamiento.
- **Los cortes verticales son compatibles con puertos y adaptadores.** Todavía puedes mantener la infraestructura detrás de interfaces donde valga la pena; la diferencia es que el código se organiza primero por funcionalidad.

## Usos conocidos

- MediatR, la biblioteca de .NET de Jimmy Bogard, se usa mucho para implementar cortes verticales con una solicitud, un manejador y comportamientos de pipeline.
- Las aplicaciones de ejemplo ContosoUniversity de Bogard en GitHub muestran el enfoque en ASP.NET Core.
- Muchos equipos aplican la misma organización en bases de código de Node.js y Java como carpetas por funcionalidad, a veces con un mediador y a veces con funciones simples como en el ejemplo de arriba.

## Patrones relacionados

- [Arquitectura en capas](../arquitectura-en-capas/): la organización horizontal contra la que reaccionan los cortes verticales.
- [Arquitectura limpia](../arquitectura-limpia/): también se centra en los casos de uso, pero impone capas concéntricas y abstracciones alrededor de ellos; los cortes verticales relajan esas reglas dentro de cada funcionalidad.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): los comandos y las consultas se vuelven cortes separados con modelos separados.
- [Guion de transacción](../guion-de-transacción/): el punto de partida simple de muchos cortes.
- [Modelo de dominio](../modelo-de-dominio/): a donde se mueven las reglas de negocio compartidas cuando los cortes las necesitan.
- [Mediador](../mediador/): un mecanismo común para despachar las solicitudes a los manejadores de los cortes con un pipeline compartido.
- [Monolito modular](../monolito-modular/): agrupa los cortes en módulos con fronteras impuestas.
- [Sistemas autocontenidos](../sistemas-autocontenidos/): la misma idea de «ser dueño de toda la pila para una preocupación», a la escala de aplicaciones completas.

## Referencias y lecturas adicionales

- Jimmy Bogard, «Vertical Slice Architecture», jimmybogard.com, 2018. <https://www.jimmybogard.com/vertical-slice-architecture/>
- Jimmy Bogard, ejemplo ContosoUniversity con Razor Pages y cortes verticales, GitHub. <https://github.com/jbogard/ContosoUniversityDotNetCore-Pages>
- Martin Fowler, «PresentationDomainDataLayering», martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, para Transaction Script y Domain Model.
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Greg Young, «CQRS Documents», 2010. <https://cqrs.files.wordpress.com/2010/11/cqrs_documents.pdf>
- Martin Fowler, «CQRS», martinfowler.com, 2011. <https://martinfowler.com/bliki/CQRS.html>
