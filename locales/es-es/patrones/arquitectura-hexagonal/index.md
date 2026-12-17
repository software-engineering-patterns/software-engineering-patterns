---
title: Arquitectura hexagonal
slug: arquitectura-hexagonal
category: architecture
kind: pattern
summary: Pon la lógica de la aplicación en el centro, deja que hable con el mundo exterior solo a través de los puertos que ella define, y conecta cada tecnología a un puerto con un adaptador reemplazable.
aliases:
  - Puertos y adaptadores
  - Hexagonal Architecture
  - Ports and Adapters
tags:
  - architecture-style
  - testability
  - dependency-inversion
  - domain-isolation
related:
  - arquitectura-de-cebolla
  - arquitectura-limpia
  - arquitectura-en-capas
  - adaptador
  - principio-de-inversión-de-dependencias
  - núcleo-funcional-capa-imperativa
  - capa-anticorrupción
  - doble-de-prueba
---
# Arquitectura hexagonal

## Resumen

La Arquitectura hexagonal, que Alistair Cockburn también llamó Puertos y adaptadores, pone la aplicación en el medio y todo lo demás (interfaces de usuario, bases de datos, intermediarios de mensajes, otros servicios, arneses de prueba) fuera de ella. La aplicación declara puertos: interfaces, con su propio vocabulario, para cada conversación que tiene con el exterior. Los adaptadores traducen entre un puerto y una tecnología específica. Como la aplicación depende solo de sus puertos, puedes impulsarla desde una prueba con la misma facilidad que desde una solicitud web, e intercambiar una base de datos o un proveedor de pagos sin tocar la lógica.

## También conocido como

Puertos y adaptadores (Ports and Adapters). Es el nombre que Cockburn prefirió después; «hexagonal» se refiere solo al dibujo, cuyos seis lados dejan espacio para mostrar varios puertos, y no tiene nada que ver con que haya seis de algo.

## Intención

Permitir que una aplicación sea impulsada por igual por personas usuarias, programas, pruebas automatizadas o scripts por lotes, y que se desarrolle y pruebe aislada de los dispositivos y las bases de datos que usará en tiempo de ejecución.

## Problema

Piensa en un servicio para hacer pedidos. Una primera versión típica tiene un manejador de ruta HTTP que analiza la solicitud, abre una transacción de base de datos, ejecuta algo de SQL para cargar al cliente y los productos, calcula el total con un descuento, llama al kit de desarrollo de software (SDK) del proveedor de pagos, inserta el pedido y envía un correo de confirmación. Mide unas 150 líneas y funciona.

Seis meses después se notan los problemas. Probar la regla de descuento requiere una base de datos en ejecución y una capa HTTP simulada, así que el equipo escribe pocas pruebas y son lentas. El negocio quiere que los pedidos también lleguen desde la cola de mensajes de un socio, lo que significa copiar el manejador y reemplazar el análisis de arriba. La empresa se cambia a un proveedor de pagos nuevo, y resulta que los tipos del SDK están entretejidos con la lógica de los pedidos. Cada cambio arriesga romper algo, porque las reglas de negocio y la tecnología están enredadas en una sola función.

Se suponía que la [Arquitectura en capas](../arquitectura-en-capas/) evitaría esto, pero las capas tienden a tener fugas: la «capa de negocio» importa la capa de base de datos, los tipos de la base de datos suben, y la interfaz de usuario cuela lógica. Cockburn observó que el verdadero culpable era la asimetría entre «arriba» y «abajo». Tanto la interfaz de usuario como la base de datos son solo cosas externas con las que habla la aplicación.

## Contexto y fuerzas

- **La lógica de negocio debería poder probarse sin infraestructura.** Las pruebas rápidas y deterministas necesitan que la lógica se ejecute sin base de datos, red ni reloj.
- **Hay más de una forma de entrar.** HTTP, una interfaz de línea de comandos, un consumidor de mensajes, un trabajo programado y las pruebas disparan los mismos casos de uso.
- **Hay más de una forma de salir.** El almacenamiento, los pagos, el correo y otros servicios tienen cada uno versiones reales y falsas, y se reemplazan con los años.
- **La tecnología no debería dictar el modelo de dominio.** Las anotaciones de un ORM o los tipos de un SDK no deberían moldear cómo modelas un pedido.
- **La indirección tiene un coste.** Cada puerto es una interfaz más al menos dos implementaciones que hay que mantener sincronizadas.
- **El equipo necesita una regla simple.** Una frontera que requiere juicio en cada archivo se erosiona; una sola regla sobre la dirección de las dependencias es más fácil de mantener.

## Solución

Divide el sistema en un interior y un exterior, y haz que todas las dependencias apunten hacia dentro.

- **Aplicación (el hexágono)**: los casos de uso y la lógica de dominio. No importa nada técnico.
- **Puertos**: interfaces de las que es dueña la aplicación, nombradas según el propósito de la conversación y no según la tecnología. Hay dos tipos:
  - **Los puertos impulsores (primarios)** son lo que el exterior llama para que la aplicación haga algo, como `PlaceOrder`.
  - **Los puertos impulsados (secundarios)** son lo que la aplicación llama cuando necesita algo del exterior, como `OrderRepository` o `PaymentGateway`.
- **Adaptadores**: uno por tecnología por puerto. Un **adaptador impulsor** (manejador HTTP, consumidor de cola, prueba) convierte un evento externo en una llamada sobre un puerto impulsor. Un **adaptador impulsado** (repositorio de Postgres, gateway respaldado por Stripe, falso en memoria) implementa un puerto impulsado usando una tecnología específica.
- **Configurador**: el código de arranque, a menudo llamado raíz de composición, que elige los adaptadores y los conecta a la aplicación.

Los puertos impulsados son el [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/) en acción: la aplicación define la interfaz y la infraestructura la implementa, así que la dependencia en el código fuente apunta de la base de datos hacia el dominio aunque el control fluya del dominio hacia la base de datos. Cada adaptador es una instancia del patrón de diseño [Adaptador](../adaptador/).

## Estructura

```mermaid
flowchart LR
    HTTP[HTTP adapter] --> PO
    Queue[Partner queue adapter] --> PO
    Test[Test harness] --> PO
    subgraph App["Application"]
        PO([Driving port: PlaceOrder]) --> UC[Order placement logic]
        UC --> Repo([Driven port: OrderRepository])
        UC --> Pay([Driven port: PaymentGateway])
    end
    Repo --> PG[Postgres adapter]
    Repo --> Mem[In-memory adapter]
    Pay --> Stripe[Payment provider adapter]
    Pay --> FakePay[Fake payment adapter]
```

A la izquierda, cada adaptador impulsor llama al mismo puerto. A la derecha, cada puerto impulsado tiene más de un adaptador: uno real para producción y uno falso para las pruebas y el desarrollo local. El dibujo de izquierda a derecha es deliberado. Cockburn volvió a dibujar las capas de lado para que ninguna cosa externa estuviera «debajo» de la aplicación; cada una simplemente está fuera.

## Ejemplo

La aplicación define sus puertos y su lógica en TypeScript simple, sin importaciones de fuera del hexágono.

```typescript
// application/ports.ts
export interface OrderLine { sku: string; quantity: number; unitPriceCents: number }
export interface Order { id: string; customerId: string; lines: OrderLine[]; totalCents: number; status: "paid" | "payment-failed" }

export interface PlaceOrder {
  // Driving port
  execute(command: { customerId: string; lines: OrderLine[]; couponCode?: string }): Promise<Order>;
}

export interface OrderRepository {
  // Driven port
  save(order: Order): Promise<void>;
  countPaidOrders(customerId: string): Promise<number>;
}

export interface PaymentGateway {
  // Driven port
  charge(customerId: string, amountCents: number, idempotencyKey: string): Promise<"approved" | "declined">;
}

export interface IdGenerator { next(): string }
```

```typescript
// application/place-order.ts
import type { IdGenerator, Order, OrderRepository, PaymentGateway, PlaceOrder } from "./ports.js";

export class PlaceOrderService implements PlaceOrder {
  constructor(
    private readonly orders: OrderRepository,
    private readonly payments: PaymentGateway,
    private readonly ids: IdGenerator,
  ) {}

  async execute(command: Parameters<PlaceOrder["execute"]>[0]): Promise<Order> {
    if (command.lines.length === 0) throw new Error("An order needs at least one line");
    const subtotal = command.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    const discount = await this.discountFor(command.customerId, command.couponCode, subtotal);
    const id = this.ids.next();
    const outcome = await this.payments.charge(command.customerId, subtotal - discount, id);
    const order: Order = {
      id,
      customerId: command.customerId,
      lines: command.lines,
      totalCents: subtotal - discount,
      status: outcome === "approved" ? "paid" : "payment-failed",
    };
    await this.orders.save(order);
    return order;
  }

  // Business rule: 10% off a first order with the WELCOME coupon.
  private async discountFor(customerId: string, coupon: string | undefined, subtotal: number): Promise<number> {
    if (coupon !== "WELCOME") return 0;
    return (await this.orders.countPaidOrders(customerId)) === 0 ? Math.round(subtotal * 0.1) : 0;
  }
}
```

Los adaptadores viven fuera. Aquí hay un adaptador impulsor construido sobre los tipos web estándar `Request` y `Response`, y un adaptador impulsado sobre una interfaz mínima de cliente SQL:

```typescript
// adapters/http-place-order.ts
import type { PlaceOrder } from "../application/ports.js";

export function placeOrderHandler(useCase: PlaceOrder) {
  return async (request: Request): Promise<Response> => {
    const body = (await request.json()) as { customer_id?: string; items?: { sku: string; qty: number; price_cents: number }[]; coupon?: string };
    if (!body.customer_id || !Array.isArray(body.items)) return Response.json({ error: "customer_id and items are required" }, { status: 400 });
    try {
      const order = await useCase.execute({
        customerId: body.customer_id,
        lines: body.items.map((i) => ({ sku: i.sku, quantity: i.qty, unitPriceCents: i.price_cents })),
        couponCode: body.coupon,
      });
      return Response.json({ order_id: order.id, total_cents: order.totalCents, status: order.status }, { status: 201 });
    } catch (error) {
      return Response.json({ error: (error as Error).message }, { status: 422 });
    }
  };
}

// adapters/sql-order-repository.ts
import type { Order, OrderRepository } from "../application/ports.js";

export interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }

export class SqlOrderRepository implements OrderRepository {
  constructor(private readonly db: SqlClient) {}

  async save(order: Order): Promise<void> {
    await this.db.query(
      "INSERT INTO orders (id, customer_id, total_cents, status, lines) VALUES ($1, $2, $3, $4, $5)",
      [order.id, order.customerId, order.totalCents, order.status, JSON.stringify(order.lines)],
    );
  }

  async countPaidOrders(customerId: string): Promise<number> {
    const [row] = await this.db.query<{ n: string }>("SELECT count(*) AS n FROM orders WHERE customer_id = $1 AND status = 'paid'", [customerId]);
    return Number(row?.n ?? 0);
  }
}
```

La prueba es solo otro adaptador impulsor, con adaptadores impulsados en memoria detrás del hexágono:

```typescript
import { strict as assert } from "node:assert";
import { PlaceOrderService } from "./application/place-order.js";
import type { Order, OrderRepository, PaymentGateway } from "./application/ports.js";

class InMemoryOrders implements OrderRepository {
  readonly saved: Order[] = [];
  async save(order: Order) { this.saved.push(order); }
  async countPaidOrders(customerId: string) { return this.saved.filter((o) => o.customerId === customerId && o.status === "paid").length; }
}
const approveAll: PaymentGateway = { charge: async () => "approved" };
let seq = 0;

const orders = new InMemoryOrders();
const placeOrder = new PlaceOrderService(orders, approveAll, { next: () => `ord_${++seq}` });

const first = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(first.totalCents, 2_700);
const second = await placeOrder.execute({ customerId: "c1", lines: [{ sku: "MUG", quantity: 2, unitPriceCents: 1_500 }], couponCode: "WELCOME" });
assert.equal(second.totalCents, 3_000);
```

En producción, la raíz de composición construye `new PlaceOrderService(new SqlOrderRepository(pool), new ProviderPaymentGateway(apiKey), uuidGenerator)` y lo pasa a `placeOrderHandler`. Un consumidor de la cola del socio recibe la misma instancia de `PlaceOrderService`. Ningún código de negocio cambia en ninguno de los dos casos.

## Cuándo usarlo

- La aplicación tiene lógica de negocio significativa que merece pruebas rápidas y aisladas.
- Los mismos casos de uso se disparan desde varios canales: HTTP, mensajería, trabajos programados, herramientas de línea de comandos.
- Es probable que las dependencias externas (bases de datos, proveedores de pagos, correo, otros servicios) se reemplacen o necesiten falsos realistas.
- Quieres posponer las decisiones de tecnología y construir primero el núcleo contra adaptadores en memoria.
- Varios equipos trabajan en el mismo servicio, y una sola regla simple de dependencias les ayuda a mantener la frontera.

## Cuándo no usarlo

- El servicio es sobre todo datos que entran y salen: una capa delgada de crear, leer, actualizar y borrar (CRUD) sobre una base de datos. Los puertos reflejarían las tablas y no agregarían nada.
- La aplicación es un script pequeño o un prototipo de vida corta, donde la indirección cuesta más de lo que ahorra.
- El rendimiento depende de características específicas de la tecnología (carga masiva, cómputo dentro de la base de datos) que un puerto genérico escondería. Todavía puedes usar el patrón, con puertos moldeados alrededor de esas capacidades.
- El equipo no está preparado para mantener falsos. Un puerto impulsado con un solo adaptador y sin pruebas en su contra es ceremonia.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de negocio se puede probar sin infraestructura | Más interfaces, archivos y código de mapeo |
| Los canales nuevos son adaptadores nuevos, no copias de la lógica | El mapeo entre los modelos externos e internos es repetitivo |
| La tecnología se puede reemplazar detrás de un puerto | Los puertos diseñados de forma demasiado genérica esconden capacidades útiles |
| Una regla clara: las dependencias apuntan hacia dentro | Los falsos pueden alejarse del comportamiento real a menos que se prueben contra el mismo contrato |
| Fomenta modelar en términos de negocio y no en términos de tablas | La indirección puede confundir al principio a quienes llegan |

La tensión central es el aislamiento frente a lo directo. Cada puerto te compra una costura para las pruebas y el reemplazo, y cada puerto es una capa de traducción que tienes que escribir y mantener correcta. Pon puertos donde el mundo exterior sea de verdad variable o lento (almacenamiento, servicios externos, relojes, mensajería), y deja que el interior sea código ordinario, sin inventar puertos entre piezas de tu propia lógica.

## Notas de implementación

- **Nombra los puertos según su propósito.** `PaymentGateway.charge` se lee como intención de negocio; `StripeClient.createPaymentIntent` filtra un proveedor.
- **Escribe pruebas de contrato para los puertos impulsados.** Ejecuta la misma suite de pruebas contra el adaptador real y el falso, para que el falso siga siendo honesto.
- **Mantén la traducción en los adaptadores.** El JSON en snake_case, las filas de la base de datos y los tipos del SDK se detienen en el adaptador. Dentro, usa tus propios tipos.
- **Las transacciones son una preocupación del exterior** que el interior aun así necesita. Un enfoque común es un puerto impulsado como `UnitOfWork`, o un adaptador impulsor que envuelve el caso de uso en una transacción.
- **No la confundas con las capas.** La hexagonal tiene dos zonas (interior y exterior), no una pila. La [Arquitectura de cebolla](../arquitectura-de-cebolla/) y la [Arquitectura limpia](../arquitectura-limpia/) refinan el interior en anillos; la hexagonal deja abierta su estructura interna.
- **Anticorrupción en el borde.** Cuando un modelo externo es desordenado, un adaptador impulsado puede crecer hasta volverse una [Capa anticorrupción](../capa-anticorrupción/).

## Usos conocidos

- Alistair Cockburn desarrolló la idea en los noventa y la publicó como «Hexagonal Architecture» en su sitio web en 2005.
- *Growing Object-Oriented Software, Guided by Tests* de Steve Freeman y Nat Pryce aplica puertos y adaptadores a lo largo de todo su ejemplo desarrollado.
- *Implementing Domain-Driven Design* de Vaughn Vernon recomienda la hexagonal como un hogar natural para un modelo de dominio.
- La guía de arquitectura de .NET de Microsoft describe la «Clean Architecture» como también conocida como hexagonal o de puertos y adaptadores, y la muestra en la aplicación de referencia eShopOnWeb.

## Patrones relacionados

- [Arquitectura de cebolla](../arquitectura-de-cebolla/): agrega capas concéntricas dentro del hexágono, con el modelo de dominio en el centro.
- [Arquitectura limpia](../arquitectura-limpia/): una síntesis de la hexagonal, la de cebolla y otras, con anillos con nombre y una regla de dependencias estricta.
- [Arquitectura en capas](../arquitectura-en-capas/): el estilo de arriba hacia abajo contra el que reacciona la hexagonal.
- [Adaptador](../adaptador/): el patrón de diseño del que cada adaptador es una instancia.
- [Principio de inversión de dependencias](../principio-de-inversión-de-dependencias/): el principio detrás de los puertos impulsados.
- [Núcleo funcional, capa imperativa](../núcleo-funcional-capa-imperativa/): una versión funcional de la misma división entre interior y exterior.
- [Capa anticorrupción](../capa-anticorrupción/): un adaptador rico que protege el interior de un modelo ajeno.
- [Doble de prueba](../doble-de-prueba/): lo que son los adaptadores impulsados del lado de las pruebas.

## Referencias y lecturas adicionales

- Alistair Cockburn, «Hexagonal architecture», alistair.cockburn.us, 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Alistair Cockburn y Juan Manuel Garrido de Paz, *Hexagonal Architecture Explained*, Humans and Technology, 2024.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009. <http://www.growing-object-oriented-software.com/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013. El capítulo 4 trata la hexagonal entre otras arquitecturas.
- Microsoft, «Common web application architectures», guías de arquitectura de .NET. <https://learn.microsoft.com/en-us/dotnet/architecture/modern-web-apps-azure/common-web-application-architectures>
- Martin Fowler, «Presentation Domain Data Layering», martinfowler.com, 2015. <https://martinfowler.com/bliki/PresentationDomainDataLayering.html>
- Wikipedia, «Hexagonal architecture (software)». <https://en.wikipedia.org/wiki/Hexagonal_architecture_(software)>
