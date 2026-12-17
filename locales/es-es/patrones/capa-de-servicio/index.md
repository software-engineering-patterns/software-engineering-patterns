---
title: Capa de servicio
slug: capa-de-servicio
category: enterprise-application
kind: pattern
summary: Define la frontera de la aplicación como un conjunto de operaciones que coordinan la lógica de dominio, las transacciones y los efectos secundarios, para que todos los clientes obtengan el mismo comportamiento.
aliases:
  - Capa de aplicación
  - Capa de servicios de aplicación
  - Service Layer
  - Application layer
  - Application service layer
tags:
  - poeaa
  - layering
  - transactions
  - application-boundary
related:
  - servicio-de-aplicación
  - servicio-de-dominio
  - modelo-de-dominio
  - guion-de-transacción
  - fachada
  - fachada-remota
  - arquitectura-en-capas
  - unidad-de-trabajo
---
# Capa de servicio

## Resumen

Una capa de servicio es un conjunto de operaciones de la aplicación, como `placeOrder` o `refundPayment`, que se ubica entre el mundo exterior (controladores web, consumidores de mensajes, herramientas de línea de comandos) y la lógica de dominio. Cada operación es dueña de la transacción, llama a la lógica de dominio y dispara efectos secundarios como correos y eventos. Todos los clientes llaman a las mismas operaciones, así que la aplicación web, la API móvil y el trabajo nocturno se comportan igual.

## También conocido como

Capa de aplicación (Application layer) o capa de servicios de aplicación (Application service layer). En el [diseño guiado por el dominio](https://en.wikipedia.org/wiki/Domain-driven_design), cada operación de esta capa es un [Servicio de aplicación](../servicio-de-aplicación/).

## Intención

Definir la frontera de una aplicación con una capa de servicios que establece un conjunto de operaciones disponibles y coordina la respuesta de la aplicación en cada operación. Eso es casi lo que dice el propio catálogo de PoEAA; el punto práctico es mantener la coordinación fuera tanto de la interfaz de usuario como del modelo de dominio.

## Problema

Un marketplace en línea empezó con una tienda web. La lógica de «hacer pedido» creció dentro del controlador HTTP: analizar la solicitud, iniciar una transacción, cargar el carrito, llamar al modelo de dominio para crear un pedido, reservar inventario, confirmar, enviar un correo de confirmación y publicar un evento para el almacén.

Luego llegó una API móvil. Alguien copió el controlador y lo adaptó, y olvidó publicar el evento del almacén. Luego llegó un trabajo de importación masiva para clientes empresariales, que llamaba directamente al modelo de dominio y se saltaba por completo la reserva de inventario. Luego, una pantalla de administración. Ahora cuatro puntos de entrada hacen más o menos lo mismo de formas ligeramente distintas, y cada corrección de bugs tiene que aplicarse cuatro veces.

El modelo de dominio está bien. Lo que falta es un solo lugar que diga «esto es lo que significa hacer un pedido para esta aplicación»: qué objetos cargar, qué transacción abrir, qué efectos secundarios disparar y en qué orden.

## Contexto y fuerzas

- **Muchos clientes, un comportamiento.** Los clientes web, móviles, por lotes, de mensajería y de administración deben aplicar la misma operación de la misma manera.
- **Las transacciones necesitan un dueño.** Alguien debe decidir dónde empieza y termina una transacción. Los controladores son el lugar equivocado, y los objetos de dominio no deberían saber de transacciones.
- **Los efectos secundarios abarcan varios sistemas.** Una operación a menudo toca la base de datos, un intermediario de mensajes, el correo y un proveedor de pagos. Coordinarlos es lógica de aplicación, no lógica de dominio.
- **La seguridad y la validación se repiten.** Las verificaciones de autorización y la validación de la entrada pertenecen a la frontera, una sola vez.
- **Delgada es bueno, vacía es un desperdicio.** Una capa que solo reenvía llamadas agrega indirección sin valor.
- **La lógica de dominio debe quedarse en el dominio.** El código de coordinación que empieza a tomar decisiones de negocio lleva a un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).

## Solución

Agrupa los casos de uso de la aplicación en clases o módulos de servicio, con una operación pública por caso de uso. Cada operación:

1. Acepta una entrada simple (un comando o un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/)), no solicitudes HTTP ni tipos de la interfaz de usuario.
2. Verifica la autorización y valida la forma de la entrada.
3. Abre una transacción, a menudo mediante una [Unidad de trabajo](../unidad-de-trabajo/).
4. Carga objetos de dominio, invoca su comportamiento y los guarda; o, en aplicaciones más simples, ejecuta directamente un [Guion de transacción](../guion-de-transacción/).
5. Confirma y luego dispara efectos secundarios como notificaciones y eventos de integración.
6. Devuelve un resultado simple.

Fowler describe dos variantes. En el estilo de **fachada de dominio**, la capa de servicio es una [Fachada](../fachada/) delgada sobre un [Modelo de dominio](../modelo-de-dominio/) rico, y casi toda la lógica de negocio vive en el modelo. En el estilo de **guion de operación**, los servicios contienen ellos mismos la lógica de aplicación, como guiones de transacción, y delegan solo las reglas de dominio compartidas. También distingue la *lógica de dominio* (reglas sobre el negocio en sí) de la *lógica de aplicación* (coordinación, notificaciones, flujo de trabajo), y la capa de servicio es donde pertenece la lógica de aplicación.

Los participantes son:

- **Clientes**: controladores, manejadores de mensajes, programadores de tareas y pruebas. Traducen su protocolo a llamadas de servicio.
- **Operaciones de servicio**: una por caso de uso, dueñas de la transacción y de la coordinación.
- **Lógica de dominio**: un modelo de dominio, módulos de tabla o funciones de reglas compartidas.
- **Puertos de infraestructura**: repositorios, pasarelas, notificadores y publicadores de eventos, inyectados en los servicios.

## Estructura

```mermaid
flowchart TB
    W[Web controller] --> S
    M[Mobile API] --> S
    B[Batch import job] --> S
    Q[Message consumer] --> S
    subgraph S[Service layer]
      PO[placeOrder]
      CO[cancelOrder]
    end
    PO --> D[Domain model]
    CO --> D
    PO --> R[(Repositories)]
    PO --> N[Notifier and event publisher]
    R --> DB[(Database)]
```

Los cuatro clientes ahora llaman a `placeOrder`. El servicio decide la frontera de la transacción, carga y guarda agregados mediante repositorios y llama al notificador después de confirmar. El modelo de dominio que está debajo no sabe nada de quién llamó ni de cómo se mostrará el resultado.

## Ejemplo

```typescript
// Domain (simplified): the rules live here.
export class DomainError extends Error {}

export class Order {
  private constructor(
    readonly id: string,
    readonly customerId: string,
    readonly lines: ReadonlyArray<{ sku: string; quantity: number; unitPriceCents: number }>,
    private status: "placed" | "canceled",
  ) {}
  static place(customerId: string, lines: Order["lines"]): Order {
    if (lines.length === 0) throw new DomainError("Order needs at least one line");
    return new Order(crypto.randomUUID(), customerId, lines, "placed");
  }
  get totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }
  cancel(): void {
    if (this.status !== "placed") throw new DomainError(`Order is already ${this.status}`);
    this.status = "canceled";
  }
}

// Ports the service depends on.
export interface Catalog { pricesFor(skus: string[]): Promise<Map<string, number>> }
export interface Inventory { reserve(orderId: string, lines: { sku: string; quantity: number }[]): Promise<void> }
export interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }
export interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }
export interface Notifier { orderConfirmation(order: Order): Promise<void> }
export interface EventPublisher { publish(type: string, payload: object): Promise<void> }

// Input and output are plain data, not HTTP types.
export interface PlaceOrderCommand {
  actorId: string;
  customerId: string;
  lines: { sku: string; quantity: number }[];
}
export interface PlaceOrderResult { orderId: string; totalCents: number }

export class ForbiddenError extends Error {}

export class OrderService {
  constructor(
    private readonly deps: {
      uow: UnitOfWork;
      orders: OrderRepository;
      catalog: Catalog;
      inventory: Inventory;
      notifier: Notifier;
      events: EventPublisher;
      canActFor: (actorId: string, customerId: string) => Promise<boolean>;
    },
  ) {}

  async placeOrder(command: PlaceOrderCommand): Promise<PlaceOrderResult> {
    if (!(await this.deps.canActFor(command.actorId, command.customerId))) {
      throw new ForbiddenError("Not allowed to order for this customer");
    }

    const order = await this.deps.uow.run(async () => {
      const prices = await this.deps.catalog.pricesFor(command.lines.map((l) => l.sku));
      const priced = command.lines.map((l) => {
        const unitPriceCents = prices.get(l.sku);
        if (unitPriceCents === undefined) throw new DomainError(`Unknown product ${l.sku}`);
        return { ...l, unitPriceCents };
      });
      const placed = Order.place(command.customerId, priced); // domain rule
      await this.deps.inventory.reserve(placed.id, command.lines);
      await this.deps.orders.save(placed);
      return placed;
    });

    // Side effects after commit; failures here must not undo the order.
    await this.deps.events.publish("order.placed", { orderId: order.id, totalCents: order.totalCents });
    await this.deps.notifier.orderConfirmation(order).catch((e) => console.error("email failed", e));

    return { orderId: order.id, totalCents: order.totalCents };
  }

  async cancelOrder(actorId: string, orderId: string): Promise<void> {
    await this.deps.uow.run(async () => {
      const order = await this.deps.orders.get(orderId);
      if (!(await this.deps.canActFor(actorId, order.customerId))) throw new ForbiddenError("Not your order");
      order.cancel();
      await this.deps.orders.save(order);
    });
    await this.deps.events.publish("order.canceled", { orderId });
  }
}
```

Dos clientes que usan la misma operación:

```typescript
declare const orderService: OrderService;
declare function currentUserId(request: Request): string;

// HTTP controller: translate protocol, call service, translate result.
export async function postOrder(request: Request): Promise<Response> {
  const body = (await request.json()) as Omit<PlaceOrderCommand, "actorId">;
  try {
    const result = await orderService.placeOrder({ ...body, actorId: currentUserId(request) });
    return Response.json(result, { status: 201 });
  } catch (error) {
    if (error instanceof ForbiddenError) return new Response(null, { status: 403 });
    if (error instanceof DomainError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
}

// Bulk import job: same operation, same rules, no copy-paste.
export async function importOrders(rows: { customerId: string; sku: string; quantity: number }[]): Promise<void> {
  for (const row of rows) {
    await orderService.placeOrder({
      actorId: "system:bulk-import",
      customerId: row.customerId,
      lines: [{ sku: row.sku, quantity: row.quantity }],
    });
  }
}
```

El controlador conoce HTTP y nada de transacciones. El trabajo de importación conoce filas CSV y nada de la reserva de inventario. `Order.place` y `Order.cancel` contienen las reglas de negocio. `OrderService` contiene la receta: autorizar, abrir una unidad de trabajo, llamar al dominio, guardar y luego notificar. Publicar eventos después de confirmar es simple, pero puede perder un evento si el proceso se cae entre ambos pasos; el patrón [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/) cierra esa brecha.

## Cuándo usarlo

- La aplicación tiene más de un tipo de cliente (web, móvil, API, lotes, mensajería) que realiza las mismas operaciones.
- Las operaciones necesitan transacciones que abarcan varios objetos de dominio o repositorios.
- Las operaciones disparan efectos secundarios entre sistemas: correos, eventos, llamadas de pago, registros de auditoría.
- Quieres una lista clara de lo que puede hacer la aplicación, útil para la autorización, la documentación y las pruebas.
- Usas un [Modelo de dominio](../modelo-de-dominio/) y necesitas un lugar fuera de él para coordinar la persistencia y la infraestructura.
- Tienes previsto exponer operaciones de forma remota y quieres una interfaz local frente a la cual poner una [Fachada remota](../fachada-remota/).

## Cuándo no usarlo

- Una aplicación pequeña con un solo cliente y lógica simple, donde los controladores que llaman directamente a guiones de transacción son lo bastante claros.
- Cuando cada método de servicio solo reenviaría una llamada a un método de dominio, sin transacción, autorización ni efectos secundarios. Esa capa es pura sobrecarga.
- Como lugar para poner reglas de negocio porque es conveniente. Las reglas que pertenecen al negocio pertenecen al dominio; subirlas produce un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- Como frontera de red por defecto. Una capa de servicio es una API dentro del proceso; volver remota cada llamada agrega latencia y modos de fallo. Agrega la comunicación remota de forma deliberada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una implementación de cada caso de uso para todos los clientes | Agrega una capa, y su indirección, a cada solicitud |
| Un dueño claro de las transacciones y los efectos secundarios | Riesgo de convertirse en un basurero de lógica de negocio |
| Un lugar central para la autorización y la validación de la entrada | Puede crecer hasta volverse «servicios dios» enormes si no se divide por caso de uso o área |
| El modelo de dominio queda libre de preocupaciones de infraestructura | Los servicios delgados pueden parecer código repetitivo en aplicaciones simples |
| Es fácil probar los casos de uso con repositorios y notificadores falsos | Decidir qué es lógica de aplicación y qué es lógica de dominio requiere criterio |
| Una costura natural para fachadas remotas, APIs y mensajería | Las fronteras de transacción gruesas pueden ocultar problemas de contención |

La tensión central está entre la coordinación delgada y la lógica que se va colando. Una buena capa de servicio se lee como una receta corta: verificar, cargar, llamar, guardar, notificar. En el momento en que empieza a calcular descuentos o a decidir si un pedido puede cancelarse, las reglas de negocio se están escapando del dominio, y el siguiente cliente que evite el servicio las aplicará mal. El consejo de Fowler es mantener la capa tan delgada como puedas, y recordar que si tienes un solo cliente y ninguna complejidad transaccional, quizá no la necesites en absoluto.

## Notas de implementación

- **Una operación por caso de uso.** Nombra las operaciones según lo que quiere la persona usuaria (`placeOrder`, `requestRefund`), no según verbos CRUD sobre tablas.
- **Entrada y salida simples.** Acepta comandos o DTOs y devuelve resultados simples. Nunca dejes que tipos de HTTP, de la interfaz de usuario o del ORM crucen la frontera.
- **Sé dueña de la transacción.** Ábrela y confírmala en el servicio, normalmente mediante una [Unidad de trabajo](../unidad-de-trabajo/). Mantén cortas las transacciones y evita llamadas de red dentro de ellas cuando puedas.
- **Efectos secundarios después de confirmar.** Envía correos y publica eventos después de que la transacción tenga éxito, o regístralos en una bandeja de salida dentro de ella.
- **Divide por área.** Agrupa las operaciones por subdominio (`OrderService`, `BillingService`) o usa una clase por caso de uso para evitar un solo servicio inflado.
- **Distínguela de los servicios de dominio.** Un [Servicio de dominio](../servicio-de-dominio/) contiene lógica de negocio que no encaja en una sola entidad y vive en la capa de dominio. Una operación de la capa de servicio coordina; no debería ser el hogar de las reglas de negocio.
- **Prueba en esta capa.** Las pruebas a nivel de servicio con falsos en memoria te dan una cobertura rápida y centrada en el comportamiento de cada caso de uso.

## Usos conocidos

- Las aplicaciones de Spring usan por convención clases `@Service` con métodos `@Transactional` como capa de servicio.
- La guía de arquitectura de microservicios de .NET de Microsoft describe una capa de aplicación de comandos y manejadores que coordinan un modelo de dominio DDD.
- Los «interactores de casos de uso» de Clean Architecture y el núcleo de aplicación de la Arquitectura hexagonal son variaciones de la misma idea.
- PoEAA de Fowler usa un servicio de reconocimiento de ingresos que coordina el dominio y envía notificaciones, ilustrando el estilo de fachada de dominio.

## Patrones relacionados

- [Servicio de aplicación](../servicio-de-aplicación/): el nombre DDD de una operación de esta capa.
- [Servicio de dominio](../servicio-de-dominio/): lógica de negocio que pertenece al dominio pero no a una sola entidad; la capa de servicio la llama.
- [Modelo de dominio](../modelo-de-dominio/): lo que normalmente coordina la capa de servicio.
- [Guion de transacción](../guion-de-transacción/): una alternativa o un bloque de construcción; las operaciones de servicio pueden ser guiones en sí mismas.
- [Fachada](../fachada/): el patrón general; una capa de servicio es una fachada sobre el dominio.
- [Fachada remota](../fachada-remota/): una interfaz remota de grano grueso que a menudo se coloca frente a la capa de servicio.
- [Arquitectura en capas](../arquitectura-en-capas/): la capa de servicio es una de las capas.
- [Unidad de trabajo](../unidad-de-trabajo/): el mecanismo habitual para la transacción de la que es dueño el servicio.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 9 (Service Layer, aportado por Randy Stafford). <https://martinfowler.com/books/eaa.html>
- Randy Stafford, «Service Layer», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. La capa de aplicación y los servicios. <https://www.domainlanguage.com/ddd/>
- Vaughn Vernon, *Implementing Domain-Driven Design*, Addison-Wesley, 2013, capítulo 14, «Application». <https://www.informit.com/store/implementing-domain-driven-design-9780321834577>
- Microsoft, «Design a DDD-oriented microservice», .NET Microservices: Architecture for Containerized .NET Applications. <https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/ddd-oriented-microservice>
- Alistair Cockburn, «Hexagonal Architecture», 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, «Service layer pattern». <https://en.wikipedia.org/wiki/Service_layer_pattern>
