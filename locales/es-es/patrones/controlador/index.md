---
title: Controlador
slug: controlador
category: grasp
kind: pattern
summary: Dirige cada operación del sistema desde la interfaz de usuario hacia un objeto ajeno a la interfaz que representa el sistema o un caso de uso, y que luego coordina los objetos de dominio que hacen el trabajo.
aliases:
  - Controlador de caso de uso
  - Controlador fachada
  - Manejador de caso de uso
  - Controller
  - Use Case Controller
  - Facade Controller
  - Use Case Handler
tags:
  - grasp
  - responsibility-assignment
  - layering
  - use-cases
related:
  - modelo-vista-controlador
  - controlador-frontal
  - controlador-de-aplicación
  - capa-de-servicio
  - fachada
  - alta-cohesión
  - fabricación-pura
  - experto-en-información
---
# Controlador

## Resumen

El Controlador de GRASP (General Responsibility Assignment Software Patterns) responde una pregunta: ¿qué objeto, más allá de la capa de interfaz de usuario, recibe primero y coordina una operación del sistema como «hacer un pedido» o «devolver un artículo»? La respuesta de Larman es un objeto que representa todo el sistema (un controlador fachada) o un caso de uso (un controlador de caso de uso). Recibe la solicitud, delega el trabajo real a los objetos de dominio y mantiene la lógica de negocio fuera de las pantallas, las rutas y los listeners de mensajes.

## También conocido como

Controlador de caso de uso (Use Case Controller), Controlador fachada (Facade Controller), Manejador de caso de uso (Use Case Handler). En el código moderno el mismo papel se llama servicio de aplicación, manejador de comandos o interactor. El nombre choca con el controlador de [Modelo-vista-controlador](../modelo-vista-controlador/), que es otra cosa; consulta las distinciones más abajo.

## Intención

Separar la interfaz de usuario (o cualquier otro mecanismo de entrega) de la lógica de la aplicación dándoles a las operaciones del sistema un receptor dedicado y ajeno a la interfaz. Ese receptor coordina el dominio, para que la misma operación pueda dispararla una página web, una app móvil, una herramienta de línea de comandos, un consumidor de colas o una prueba.

## Problema

Una tienda de artículos deportivos procesa las devoluciones de sus clientes. La primera implementación vivía en una ruta web:

```typescript
app.post("/returns/:orderId", async (req, res) => {
  const order = await db.orders.find(req.params.orderId);
  if (!order) return res.status(404).send();
  const daysSince = (Date.now() - order.deliveredAt.getTime()) / 86_400_000;
  if (daysSince > 30) return res.status(422).json({ error: "Return window closed" });
  // ... compute refund, restock items, call the payment provider, send an email
});
```

Luego la terminal de punto de venta de la tienda física necesitó devoluciones. Quienes la desarrollaban copiaron la lógica, con una ventana de 30 días calculada desde la fecha de compra en lugar de la de entrega. Luego atención al cliente pidió una herramienta masiva para procesar devoluciones desde una hoja de cálculo, y apareció una tercera copia. Un cambio de regla («la electrónica tiene una ventana de 14 días») ahora significa tres ediciones en tres bases de código que no se parecen en nada, y ninguna se puede probar sin levantar un servidor HTTP o un emulador de terminal.

El problema de fondo es que la operación del sistema «procesar una devolución» no tiene hogar. Está untada en la interfaz de usuario que resultó necesitarla.

## Contexto y fuerzas

- **Las operaciones del sistema son la interfaz real de una aplicación.** Los casos de uso y sus pasos (iniciar una devolución, agregar un artículo, completar la devolución) son estables; las pantallas que los disparan cambian a menudo.
- **Varios mecanismos de entrega disparan las mismas operaciones.** La web, el móvil, los quioscos, los trabajos por lotes y los consumidores de mensajes necesitan todos un comportamiento idéntico.
- **El código de la interfaz de usuario es difícil de probar y dura poco.** La lógica enterrada en manejadores de eventos o en rutas es costosa de verificar y se reescribe con cada rediseño.
- **Alguien tiene que coordinar.** Una devolución toca pedidos, inventario, pagos y notificaciones. Los objetos de dominio no deberían conocer la infraestructura de los demás, así que se necesita un coordinador.
- **Los coordinadores atraen lógica.** El objeto que ve cada solicitud es el lugar más fácil para agregar «solo una regla más», y puede inflarse hasta volverse un [Objeto dios](../objeto-dios/).

## Solución

Asigna la responsabilidad de recibir una operación del sistema a un objeto de la capa de aplicación que represente una de estas cosas:

- **El sistema en general, un objeto raíz, un dispositivo o un subsistema importante** (un controlador fachada). Ejemplos: `StoreSystem`, `PosTerminal`. Es bueno cuando hay pocas operaciones.
- **Un escenario de caso de uso** en el que ocurre la operación (un controlador de caso de uso o de sesión), normalmente llamado `<UseCase>Handler` o `<UseCase>Session`. Es bueno cuando hay muchas operaciones, porque mantiene cohesivo cada controlador.

El trabajo del controlador es acotado:

- **Recibir** el evento del sistema como datos simples, sin tipos de HTTP, de widgets ni del framework.
- **Cargar** los objetos de dominio involucrados, normalmente mediante repositorios.
- **Delegar** las decisiones y los cálculos a esos objetos de dominio, siguiendo al [Experto en información](../experto-en-información/).
- **Coordinar** los efectos secundarios, como guardar, publicar eventos y llamar a pasarelas, y llevar el estado de un caso de uso de varios pasos si lo hay.
- **Devolver** un resultado que la interfaz de usuario pueda mostrar.

Los participantes son la interfaz de usuario (cualquier adaptador), el controlador, los objetos de dominio y los puertos de infraestructura como los repositorios y las pasarelas. El controlador es una [Fabricación pura](../fabricación-pura/): no modela un concepto de negocio, existe para mantener delgada la interfaz de usuario y limpio el dominio.

## Estructura

```mermaid
sequenceDiagram
    participant UI as Web route / POS terminal / CLI
    participant C as ProcessReturnHandler
    participant O as Order
    participant I as Inventory
    participant P as PaymentGateway
    UI->>C: completeReturn(orderId, items)
    C->>O: createReturn(items, today)
    O-->>C: ReturnAuthorization
    C->>I: restock(items)
    C->>P: refund(paymentId, amount)
    C-->>UI: ReturnReceipt
```

Cada mecanismo de entrega traduce su entrada en una sola llamada al controlador. El controlador le pide al `Order` (el experto en la elegibilidad de las devoluciones y en los importes de reembolso) que autorice la devolución, y luego coordina el inventario y el pago. La interfaz de usuario nunca habla directamente con los objetos de dominio ni con las pasarelas.

## Ejemplo

El objeto de dominio es dueño de las reglas. La ventana, las excepciones por categoría y el importe del reembolso son todas cosas que el pedido conoce.

```typescript
type Category = "apparel" | "footwear" | "electronics";

interface OrderLine { sku: string; category: Category; quantity: number; unitPriceCents: number }
interface ReturnItem { sku: string; quantity: number }
interface ReturnAuthorization { orderId: string; items: ReturnItem[]; refundCents: number }

class Order {
  constructor(
    readonly id: string,
    readonly paymentId: string,
    private readonly deliveredAt: Date,
    private readonly lines: readonly OrderLine[],
  ) {}

  createReturn(items: ReturnItem[], today: Date): ReturnAuthorization {
    let refundCents = 0;
    for (const item of items) {
      const line = this.lines.find((l) => l.sku === item.sku);
      if (!line || item.quantity > line.quantity) throw new Error(`cannot return ${item.quantity} x ${item.sku}`);
      const windowDays = line.category === "electronics" ? 14 : 30;
      const daysSince = (today.getTime() - this.deliveredAt.getTime()) / 86_400_000;
      if (daysSince > windowDays) throw new Error(`return window closed for ${item.sku}`);
      refundCents += line.unitPriceCents * item.quantity;
    }
    return { orderId: this.id, items, refundCents };
  }
}
```

El controlador es un manejador de caso de uso. Su entrada y su salida son datos simples, y sus colaboradores son interfaces:

```typescript
interface OrderRepository { find(id: string): Promise<Order | undefined> }
interface Inventory { restock(items: ReturnItem[]): Promise<void> }
interface PaymentGateway { refund(paymentId: string, amountCents: number, idempotencyKey: string): Promise<string> }
interface Clock { now(): Date }

interface CompleteReturn { orderId: string; items: ReturnItem[]; requestId: string }
interface ReturnReceipt { orderId: string; refundCents: number; refundReference: string }

class ProcessReturnHandler {
  constructor(
    private readonly orders: OrderRepository,
    private readonly inventory: Inventory,
    private readonly payments: PaymentGateway,
    private readonly clock: Clock,
  ) {}

  async completeReturn(cmd: CompleteReturn): Promise<ReturnReceipt> {
    const order = await this.orders.find(cmd.orderId);
    if (!order) throw new NotFoundError(`order ${cmd.orderId}`);

    const auth = order.createReturn(cmd.items, this.clock.now());
    await this.inventory.restock(auth.items);
    const refundReference = await this.payments.refund(order.paymentId, auth.refundCents, cmd.requestId);

    return { orderId: auth.orderId, refundCents: auth.refundCents, refundReference };
  }
}

class NotFoundError extends Error {}
```

Cada interfaz de usuario se vuelve un adaptador delgado. Aquí hay un manejador web escrito contra los tipos `Request` y `Response` de la Fetch API estándar, y un punto de entrada de línea de comandos para el personal de soporte:

```typescript
// Web adapter
async function handleReturnRequest(req: Request, handler: ProcessReturnHandler): Promise<Response> {
  const body = (await req.json()) as { orderId: string; items: ReturnItem[] };
  try {
    const receipt = await handler.completeReturn({ ...body, requestId: req.headers.get("idempotency-key") ?? crypto.randomUUID() });
    return Response.json(receipt, { status: 201 });
  } catch (err) {
    if (err instanceof NotFoundError) return new Response(null, { status: 404 });
    return Response.json({ error: (err as Error).message }, { status: 422 });
  }
}

// CLI adapter for bulk returns, e.g. from a CSV export
async function processReturnsFromRows(rows: { orderId: string; sku: string; qty: number }[], handler: ProcessReturnHandler) {
  for (const row of rows) {
    const receipt = await handler.completeReturn({
      orderId: row.orderId,
      items: [{ sku: row.sku, quantity: row.qty }],
      requestId: `bulk-${row.orderId}-${row.sku}`,
    });
    console.log(`${receipt.orderId}: refunded ${(receipt.refundCents / 100).toFixed(2)}`);
  }
}
```

La regla de 14 días para la electrónica ahora vive en exactamente un lugar, `Order.createReturn`. El controlador se puede probar con falsos en memoria para el repositorio, el inventario, los pagos y el reloj, sin ningún servidor web.

Un sistema real haría que los pasos de reabastecimiento y reembolso fueran fiables en conjunto (por ejemplo con un outbox o una saga), pero esa es una preocupación aparte de dónde se recibe la operación.

## Cuándo usarlo

- La misma operación del sistema la dispara más de un mecanismo de entrega, o la disparará.
- La lógica de negocio se está colando en los manejadores de rutas, en los manejadores de clics de botones o en los listeners de mensajes.
- Un caso de uso abarca varios pasos o sesiones (iniciar, agregar artículos, completar) y necesita algún lugar donde guardar ese estado conversacional.
- Quieres probar los casos de uso sin una interfaz de usuario, un framework web ni un broker de mensajes.
- Estás trazando la frontera de una capa de aplicación, como en una [Capa de servicio](../capa-de-servicio/) o una [Arquitectura hexagonal](../arquitectura-hexagonal/).

## Cuándo no usarlo

- La aplicación es una capa delgada de crear, leer, actualizar y borrar sobre una base de datos, casi sin reglas. Una ruta que valida y guarda basta; un controlador extra agrega ceremonia.
- Estarías creando un solo controlador fachada para un sistema grande. Con docenas de operaciones se vuelve inflado e incoherente. Divide por caso de uso.
- El controlador solo reenviaría cada llamada sin cambios a un objeto de dominio. Si no hay nada que coordinar, deja que el adaptador llame directamente al dominio o a un servicio existente.
- Te tienta poner reglas de negocio en el controlador porque ya tiene a mano todos los objetos. Eso lleva a un [Modelo de dominio anémico](../modelo-de-dominio-anémico/); empuja las reglas hacia los expertos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las interfaces de usuario se vuelven adaptadores delgados y reemplazables | Una capa más y una clase por caso de uso que nombrar y mantener |
| Cada operación del sistema tiene un punto de entrada obvio | Los controladores pueden inflarse hasta volverse objetos dios que contienen toda la lógica |
| Los casos de uso se pueden probar sin una interfaz de usuario ni un framework | El nombre «controlador» confunde a quienes conocen MVC o los frameworks web |
| Un lugar natural para las transacciones, la autorización y el estado conversacional | Agrega indirección cuando la operación es trivial |
| Soporta varios canales de entrega con un comportamiento consistente | Los controladores demasiado granulares dispersan un flujo de trabajo entre muchas clases pequeñas |

La tensión central está entre una frontera limpia y un intermedio anémico e inflado. El controlador debe estar lo bastante cerca del caso de uso para coordinarlo, pero lo bastante lejos de las reglas para no volverse el lugar donde viven. Un buen controlador se lee como una receta corta: cargar, preguntarle al dominio, guardar, notificar. Si contiene condicionales sobre la política del negocio, esos pertenecen a los objetos de dominio.

## Notas de implementación

- **Controlador frente al controlador de MVC.** El controlador de GRASP está en la capa de aplicación y no sabe nada de las vistas. Un controlador de MVC (o la clase controlador de un framework web) es parte de la capa de interfaz de usuario: maneja la entrada, elige una vista y debería delegar en un controlador o un servicio al estilo GRASP. Muchas bases de código confunden los dos, y así es como las rutas terminan llenas de reglas de negocio.
- **Controlador frente al [Controlador frontal](../controlador-frontal/) y al [Controlador de página](../controlador-de-página/).** Esos son patrones de presentación web para despachar solicitudes HTTP. Un controlador frontal podría enrutar `POST /returns` a un adaptador, que luego llama al controlador de GRASP.
- **Controlador frente al [Controlador de aplicación](../controlador-de-aplicación/).** El Controlador de aplicación de Fowler decide el flujo de pantallas y la navegación. El controlador de GRASP no decide nada sobre las pantallas.
- **Controlador frente a la [Fachada](../fachada/).** Un controlador fachada es una Fachada sobre el dominio. La variedad de caso de uso está más cerca de un manejador de comandos.
- **Prefiere los controladores de caso de uso conforme crece el sistema.** Un manejador por caso de uso mantiene cohesiva cada clase, ver [Alta cohesión](../alta-cohesión/), y se corresponde bien con los objetos comando.
- **Mantén fuera los tipos de transporte.** Nada de `Request`, `Response`, eventos de widgets ni decoradores del framework en la firma del controlador. Acepta y devuelve datos simples.
- **Pon las preocupaciones transversales alrededor, no dentro.** Las verificaciones de autorización, las transacciones y los logs pueden envolver al controlador como decoradores o middleware.

## Usos conocidos

- Los servicios de aplicación del diseño guiado por el dominio y los «interactores» de la Clean Architecture de Robert C. Martin desempeñan exactamente este papel.
- Las bibliotecas de manejadores de comandos como MediatR en .NET despachan cada tipo de solicitud a una clase manejadora dedicada, un controlador de caso de uso.
- El método Object-Oriented Software Engineering de Jacobson usa objetos de control junto a los objetos frontera y entidad, un antecesor directo del controlador de GRASP.
- El caso de estudio de punto de venta de Larman usa un controlador fachada `Register` para recibir operaciones como `enterItem` y `endSale`.

## Patrones relacionados

- [Modelo-vista-controlador](../modelo-vista-controlador/): un patrón de interfaz de usuario cuyo controlador maneja la entrada; debería delegar en un controlador de GRASP en lugar de reemplazarlo.
- [Controlador frontal](../controlador-frontal/): un solo punto de entrada web que despacha las solicitudes, en la capa de presentación encima de un controlador de GRASP.
- [Controlador de página](../controlador-de-página/): un manejador web por página o acción, también en la capa de presentación.
- [Controlador de aplicación](../controlador-de-aplicación/): gestiona la navegación y el flujo de las pantallas, una responsabilidad distinta de la coordinación de casos de uso.
- [Capa de servicio](../capa-de-servicio/): una frontera de aplicación construida con operaciones que a menudo son controladores de GRASP en todo menos en el nombre.
- [Fachada](../fachada/): el patrón estructural detrás de los controladores fachada.
- [Fabricación pura](../fabricación-pura/): un controlador es una clase fabricada, inventada para mantener alta la cohesión y bajo el acoplamiento.
- [Experto en información](../experto-en-información/): el principio que le dice a un controlador en quién delegar.

## Referencias y lecturas adicionales

- Craig Larman, *Applying UML and Patterns: An Introduction to Object-Oriented Analysis and Design and Iterative Development*, 3.ª edición, Prentice Hall, 2004. La fuente del Controlador de GRASP, incluidas las variantes fachada y de caso de uso y la advertencia sobre el controlador inflado.
- Ivar Jacobson, Magnus Christerson, Patrik Jonsson y Gunnar Overgaard, *Object-Oriented Software Engineering: A Use Case Driven Approach*, Addison-Wesley, 1992. Los objetos frontera, control y entidad.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Service Layer, Front Controller, Page Controller y Application Controller. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Service Layer», en el Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serviceLayer.html>
- Alistair Cockburn, «Hexagonal Architecture», 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Los servicios de aplicación frente a los servicios de dominio.
- Wikipedia, «Entity-control-boundary». <https://en.wikipedia.org/wiki/Entity-control-boundary>
- Wikipedia, «GRASP (object-oriented design)». <https://en.wikipedia.org/wiki/GRASP_(object-oriented_design)>
