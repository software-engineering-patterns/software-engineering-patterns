---
title: Fachada
slug: fachada
category: object-oriented-design
kind: pattern
summary: Proporciona una interfaz simple y orientada a tareas frente a un subsistema complicado, para que la mayoría de los clientes nunca necesite aprender sus muchas clases.
aliases:
  - Facade
tags:
  - gof
  - structural
  - encapsulation
  - layering
related:
  - adaptador
  - mediador
  - fachada-remota
  - pasarela
  - pasarela-de-api
  - capa-de-servicio
  - fachada-envolvente
  - ley-de-deméter
---
# Fachada

## Resumen

Una fachada es un objeto que ofrece unas cuantas operaciones de alto nivel («realiza este pedido», «convierte este vídeo», «envía esta factura») y las lleva a cabo coordinando varias clases de más bajo nivel. Los clientes llaman a la fachada en lugar de aprender qué objetos crear, en qué orden llamarlos y cómo limpiar cuando algo falla. El subsistema sigue completamente disponible para los pocos clientes que necesitan sus detalles; la fachada solo acorta el camino común.

## Intención

Proporcionar una interfaz unificada para un conjunto de interfaces de un subsistema. Una fachada define una interfaz de más alto nivel que hace más fácil usar el subsistema. Reduce el número de objetos que los clientes deben conocer y, por lo tanto, el acoplamiento entre los clientes y los detalles internos del subsistema, sin ocultarlo a los clientes que lo necesitan.

## Problema

Realizar un pedido en tu tienda involucra cinco módulos, cada uno a cargo de un equipo distinto: inventario (reservar existencias), precios (calcular impuestos y descuentos), pagos (autorizar una tarjeta), preparación de pedidos (crear un envío) y notificaciones (enviar el correo de confirmación). Cada módulo tiene su propia API razonable. El problema está en los llamadores.

El controlador del checkout web llama a los cinco en el orden correcto, con las compensaciones correctas: si la autorización del pago falla, libera la reserva de existencias; si falla la creación del envío, anula la autorización y libera las existencias. Luego la API móvil necesitó el checkout y copió el controlador. Después atención a clientes construyó una pantalla para «realizar un pedido en nombre del cliente» y lo copió otra vez. Luego el proceso de renovación de suscripciones lo copió una cuarta vez, pero olvidó liberar las reservas cuando el pago falla, así que cada noche se fugan existencias del inventario vendible.

Cuatro llamadores conocen ahora la coreografía interna de cinco subsistemas. Cuando pagos cambió su API de autorización, se rompieron cuatro lugares. Nadie puede decir con seguridad cuál es la secuencia canónica para realizar un pedido, porque hay cuatro.

## Contexto y fuerzas

- **Los subsistemas son ricos por buenas razones.** Inventario, pagos y preparación de pedidos necesitan operaciones de grano fino para sus propios casos de uso.
- **La mayoría de los clientes quiere la tarea común.** Los llamadores web, móvil, de soporte y de renovación quieren todos «realizar un pedido», no los cinco pasos detrás.
- **La coreografía es conocimiento.** El orden de las llamadas y las compensaciones ante fallas son reglas de negocio y pertenecen a un solo lugar.
- **El acoplamiento se extiende.** Cada cliente que llama directamente a clases del subsistema es un lugar más que se rompe cuando esas clases cambian.
- **Algunos clientes necesitan los detalles.** La herramienta del almacén realmente necesita la API de reservas de grano fino de inventario, así que ocultar el subsistema por completo sería un error.
- **Una capa más es una cosa más que mantener.** Una fachada que solo renombra métodos agrega indirección sin beneficio.

## Solución

Crea una clase fachada cuyos métodos correspondan a las tareas que los clientes realmente hacen. La fachada sabe qué objetos del subsistema son responsables de cada parte de la tarea y los llama en el orden correcto, encargándose del pegamento (mapeo de datos, compensación, secuencia). Las clases del subsistema no saben que la fachada existe. Los clientes que quieren el camino simple dependen de la fachada; los clientes que necesitan más todavía pueden usar el subsistema directamente.

Los participantes son:

- **Fachada**: el punto de entrada simplificado, por ejemplo `OrderPlacement` con `placeOrder`. Delega en los objetos del subsistema y es dueña de la secuencia entre ellos.
- **Clases del subsistema**: `InventoryService`, `PricingService`, `PaymentService`, `FulfillmentService`, `NotificationService`. Hacen el trabajo real y no tienen referencia a la fachada.
- **Clientes**: el controlador web, la API móvil, la herramienta de soporte y el proceso de renovación, cada uno llamando ahora a un solo método.

Una fachada es una herramienta de [ocultamiento de información](../ocultamiento-de-información/) a nivel de subsistema, y ayuda a que los clientes sigan la [Ley de Deméter](../ley-de-deméter/): hablar con un colaborador en lugar de atravesarlo para llegar a cinco.

## Estructura

```mermaid
classDiagram
    class WebCheckout
    class RenewalJob
    class OrderPlacement {
        +placeOrder(request) Promise~PlacedOrder~
    }
    class InventoryService {
        +reserve(lines) Promise~Reservation~
        +release(reservationId) Promise~void~
    }
    class PricingService {
        +price(lines, address) Promise~PriceBreakdown~
    }
    class PaymentService {
        +authorize(token, cents) Promise~Authorization~
        +void(authorizationId) Promise~void~
    }
    class FulfillmentService {
        +createShipment(order) Promise~Shipment~
    }
    class NotificationService {
        +orderConfirmed(order) Promise~void~
    }
    WebCheckout --> OrderPlacement
    RenewalJob --> OrderPlacement
    OrderPlacement --> InventoryService
    OrderPlacement --> PricingService
    OrderPlacement --> PaymentService
    OrderPlacement --> FulfillmentService
    OrderPlacement --> NotificationService
```

Todas las flechas apuntan hacia adentro, de los clientes a la fachada, y hacia afuera, de la fachada al subsistema. Ninguna flecha apunta de vuelta a la fachada desde una clase del subsistema, y eso es lo que separa una fachada de un [Mediador](../mediador/), cuyos colegas conocen y llaman al mediador.

## Ejemplo

Las interfaces del subsistema se quedan como están. La fachada las coordina, incluidas las compensaciones que los controladores copiados seguían haciendo mal.

```typescript
interface OrderLine { sku: string; quantity: number }
interface Address { line1: string; city: string; postalCode: string; country: string }
interface Reservation { id: string; expiresAt: Date }
interface PriceBreakdown { subtotalCents: number; discountCents: number; taxCents: number; totalCents: number }
interface Authorization { id: string; amountCents: number }
interface Shipment { id: string; carrier: string; estimatedDelivery: string }

interface InventoryService {
  reserve(lines: readonly OrderLine[]): Promise<Reservation>;
  commit(reservationId: string, orderId: string): Promise<void>;
  release(reservationId: string): Promise<void>;
}
interface PricingService { price(lines: readonly OrderLine[], shipTo: Address, couponCode?: string): Promise<PriceBreakdown> }
interface PaymentService {
  authorize(paymentToken: string, amountCents: number, orderId: string): Promise<Authorization>;
  void(authorizationId: string): Promise<void>;
}
interface FulfillmentService { createShipment(orderId: string, lines: readonly OrderLine[], shipTo: Address): Promise<Shipment> }
interface NotificationService { orderConfirmed(email: string, orderId: string, total: PriceBreakdown, shipment: Shipment): Promise<void> }
interface Logger { error(msg: string, data: object): void }

export interface PlaceOrderRequest {
  customerEmail: string;
  lines: readonly OrderLine[];
  shipTo: Address;
  paymentToken: string;
  couponCode?: string;
}

export type PlaceOrderResult =
  | { ok: true; orderId: string; totalCents: number; estimatedDelivery: string }
  | { ok: false; reason: "out-of-stock" | "payment-declined" | "fulfillment-unavailable" };

export class OrderPlacement {
  constructor(
    private readonly inventory: InventoryService,
    private readonly pricing: PricingService,
    private readonly payments: PaymentService,
    private readonly fulfillment: FulfillmentService,
    private readonly notifications: NotificationService,
    private readonly log: Logger,
    private readonly newOrderId: () => string = () => `ord_${crypto.randomUUID()}`,
  ) {}

  async placeOrder(req: PlaceOrderRequest): Promise<PlaceOrderResult> {
    const orderId = this.newOrderId();

    let reservation: Reservation;
    try {
      reservation = await this.inventory.reserve(req.lines);
    } catch {
      return { ok: false, reason: "out-of-stock" };
    }

    let auth: Authorization | undefined;
    try {
      const price = await this.pricing.price(req.lines, req.shipTo, req.couponCode);
      try {
        auth = await this.payments.authorize(req.paymentToken, price.totalCents, orderId);
      } catch {
        await this.inventory.release(reservation.id);
        return { ok: false, reason: "payment-declined" };
      }

      let shipment: Shipment;
      try {
        shipment = await this.fulfillment.createShipment(orderId, req.lines, req.shipTo);
      } catch {
        await Promise.allSettled([this.payments.void(auth.id), this.inventory.release(reservation.id)]);
        return { ok: false, reason: "fulfillment-unavailable" };
      }

      await this.inventory.commit(reservation.id, orderId);
      // A failed email must not fail the order.
      this.notifications
        .orderConfirmed(req.customerEmail, orderId, price, shipment)
        .catch((err) => this.log.error("confirmation email failed", { orderId, err: String(err) }));

      return { ok: true, orderId, totalCents: price.totalCents, estimatedDelivery: shipment.estimatedDelivery };
    } catch (err) {
      // Unexpected failure: undo whatever was done so far, then surface the error.
      await Promise.allSettled([
        auth ? this.payments.void(auth.id) : Promise.resolve(),
        this.inventory.release(reservation.id),
      ]);
      throw err;
    }
  }
}
```

Cada cliente se reduce a una llamada. Este es el controlador web; el proceso de renovación y la herramienta de soporte se ven igual:

```typescript
declare const orderPlacement: OrderPlacement; // built once by the composition root

async function handleCheckout(body: PlaceOrderRequest): Promise<{ status: number; json: unknown }> {
  const result = await orderPlacement.placeOrder(body);
  if (result.ok) return { status: 201, json: result };
  const status = result.reason === "out-of-stock" ? 409 : result.reason === "payment-declined" ? 402 : 503;
  return { status, json: { error: result.reason } };
}
```

La herramienta del almacén, que necesita reservar y liberar existencias a mano, sigue usando `InventoryService` directamente. La fachada no se lo quitó. Las pruebas de la coreografía usan cinco falsos en memoria y verifican, por ejemplo, que un pago rechazado libere la reserva y nunca cree un envío; las pruebas de cada subsistema se quedan donde estaban.

## Cuándo usarlo

- Varios clientes repiten la misma secuencia de varios pasos contra un subsistema, y la secuencia incluye reglas de orden o compensaciones.
- Quieres organizar un sistema en capas: cada capa habla con la siguiente a través de un pequeño conjunto de puntos de entrada en lugar de a través de cada clase.
- Una biblioteca o SDK (kit de desarrollo de software) es poderosa pero verbosa, y la mayor parte de tu código necesita uno o dos flujos comunes de ella.
- Estás envolviendo código heredado para que el código nuevo dependa de una superficie limpia y orientada a tareas mientras los detalles internos heredados se reemplazan detrás de ella.
- Quieres reducir las dependencias en tiempo de compilación o de construcción, para que un cambio en los detalles internos de un subsistema reconstruya o rompa solo la fachada.

## Cuándo no usarlo

- La fachada solo reenviaría cada método uno a uno. Eso es un [Intermediario innecesario](../intermediario-innecesario/), y agrega una capa sin simplificar nada.
- Los clientes necesitan la mayor parte de la flexibilidad del subsistema. Obligarlos a pasar por una fachada estrecha lleva a una fachada que crece sin fin y que refleja el subsistema.
- La interfaz ya existe y necesitas que coincida con otra interfaz esperada. Eso es un [Adaptador](../adaptador/).
- El subsistema vive del otro lado de una red y el objetivo es hacer menos viajes de ida y vuelta. Quieres una [Fachada remota](../fachada-remota/) o una [Pasarela de API](../pasarela-de-api/), que traen preocupaciones de serialización, versionado y latencia que una fachada en proceso no tiene.
- La «fachada» se está convirtiendo en el lugar donde vive toda la lógica de negocio. Una fachada coordina; las decisiones de dominio pertenecen al subsistema o al modelo de dominio, de lo contrario estás construyendo un [Objeto dios](../objeto-dios/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes dependen de una interfaz pequeña en lugar de muchas clases | Otra capa que mantener y sincronizar con los cambios del subsistema |
| La coreografía y las compensaciones viven en un solo lugar | Puede crecer hasta volverse un objeto dios si cada necesidad nueva se le agrega |
| Los detalles internos del subsistema pueden cambiar sin romper a los clientes | Una fachada estrecha puede ocultar capacidades que algunos clientes necesitan, tentándolos a saltársela de forma inconsistente |
| Es fácil probar el flujo con falsos para cada subsistema | Las fachadas delgadas que solo renombran métodos agregan indirección y ningún valor |
| El subsistema sigue disponible para clientes avanzados | La propiedad no es clara cuando la fachada abarca subsistemas de varios equipos |

La tensión central está entre la simplicidad para la mayoría de los llamadores y el poder para unos pocos. Una fachada se gana su lugar cuando captura conocimiento (secuencia, compensación, valores predeterminados) que de otro modo los llamadores duplicarían. Pierde su valor cuando reenvía llamadas una a una o intenta exponer todo lo que el subsistema puede hacer. Diséñala en torno a tareas, mantenla ligera en lógica pero robusta en coordinación, y deja que los clientes avanzados la rodeen a propósito.

## Notas de implementación

- **Nombra los métodos según las tareas.** `placeOrder`, `refundOrder`, `renewSubscription`; no `callInventoryThenPayments`.
- **Devuelve resultados de dominio, no tipos del subsistema.** La fachada de arriba devuelve `PlaceOrderResult` en lugar de filtrar `Authorization` a los clientes, para que los tipos del subsistema puedan cambiar sin propagarse hacia afuera.
- **Mantén la fachada sin estado.** Inyecta las dependencias del subsistema por el constructor y conserva los datos de cada solicitud en los parámetros de los métodos, para que una sola instancia sirva a todos los llamadores.
- **Varias fachadas están bien.** Un subsistema grande puede tener una fachada por grupo de clientes (checkout, back office, informes) en lugar de una sola fachada que lo hace todo.
- **Conoce a los vecinos.** La [Fachada envolvente](../fachada-envolvente/) envuelve en clases API de bajo nivel no orientadas a objetos, como los sockets de C. La [Pasarela](../pasarela/) envuelve el acceso a un sistema externo. La [Capa de servicio](../capa-de-servicio/) es una frontera de operaciones para toda la aplicación, a menudo hecha de fachadas. La [Capa anticorrupción](../capa-anticorrupción/) traduce entre modelos de dominio, algo que una fachada no intenta.
- **La coreografía distribuida es otra cosa.** Una vez que los subsistemas son servicios separados con sus propias bases de datos, las compensaciones del ejemplo se convierten en una saga con estado persistente, reintentos y tiempos de espera. Una fachada en proceso no alcanza.

## Usos conocidos

- SLF4J (Simple Logging Facade for Java) da a las aplicaciones una sola API de logging frente a Logback, Log4j y java.util.logging.
- La función `$` de jQuery y sus métodos eran una fachada sobre las API inconsistentes del DOM y de XMLHttpRequest de los primeros navegadores.
- `TransferManager` del AWS SDK for Java envuelve las cargas multiparte, los reintentos y las partes en paralelo detrás de llamadas simples de carga y descarga.
- Los compiladores suelen exponer un único punto de entrada «compilar» frente a los subsistemas de escáner, analizador y generador de código, que es el ejemplo que motiva el patrón en el libro Design Patterns.
- Los shells de los sistemas operativos y herramientas de línea de comandos como los comandos «porcelain» de `git` se sitúan frente a comandos de «plumbing» de más bajo nivel.

## Patrones relacionados

- [Adaptador](../adaptador/): convierte una interfaz existente en la que un cliente espera; una fachada define una interfaz nueva y más simple.
- [Mediador](../mediador/): centraliza la comunicación entre colegas que conocen al mediador; las clases del subsistema detrás de una fachada no saben que existe.
- [Fachada remota](../fachada-remota/): una fachada de grano grueso diseñada para reducir los viajes por la red hacia un modelo de objetos de grano fino.
- [Pasarela](../pasarela/): un objeto que envuelve el acceso a un sistema o recurso externo; a menudo parece una fachada sobre una API ajena.
- [Pasarela de API](../pasarela-de-api/): un punto de entrada único a nivel de red para muchos servicios, el primo de infraestructura de una fachada.
- [Capa de servicio](../capa-de-servicio/): una frontera de operaciones de la aplicación, implementada con frecuencia como un conjunto de fachadas.
- [Fachada envolvente](../fachada-envolvente/): envuelve API procedurales de bajo nivel en clases cohesivas.
- [Ley de Deméter](../ley-de-deméter/): una fachada permite que los clientes hablen con un colaborador inmediato en lugar de navegar un subsistema.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Facade.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 7 trata juntos Adapter y Facade, con una fachada de cine en casa.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Ver «Remote Facade», «Gateway» y «Service Layer». <https://martinfowler.com/books/eaa.html>
- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. Describe Wrapper Facade.
- Documentación del proyecto SLF4J. <https://www.slf4j.org/>
- Refactoring.Guru, «Facade». <https://refactoring.guru/design-patterns/facade>
- Wikipedia, «Facade pattern». <https://en.wikipedia.org/wiki/Facade_pattern>
