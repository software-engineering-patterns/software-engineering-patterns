---
title: Poltergeist
slug: poltergeist
category: anti-patterns
kind: anti-pattern
summary: Una clase de vida corta, sin estado ni responsabilidad reales, aparece solo para poner en marcha el comportamiento de otros objetos y después desaparece, añadiendo indirección sin añadir significado.
aliases:
  - Proliferación de clases
  - Poltergeist
  - Proliferation of Classes
tags:
  - object-oriented-design
  - indirection
  - unnecessary-abstraction
  - refactoring
related:
  - intermediario-innecesario
  - elemento-perezoso
  - integrar-clase
  - eliminar-intermediario
  - objeto-dios
  - modelo-de-dominio-anémico
  - comando
  - generalidad-especulativa
---
# Poltergeist

## Resumen

Un poltergeist es una clase cuyos objetos aparecen de la nada, empujan a unos cuantos objetos a actuar y desaparecen. No guardan ningún estado significativo, no son dueños de ninguna regla de negocio y existen solo para que «algo» llame a los métodos reales. Cada uno añade un archivo, un nombre y un salto a cada traza que lees, mientras que el comportamiento que importa vive en otra parte. Como el fantasma del que toma su nombre, lo notas sobre todo por el desorden que deja atrás.

## También conocido como

Brown y sus colegas describen los Poltergeists en *AntiPatterns* (1998) y listan «Proliferation of Classes» (proliferación de clases) entre los nombres alternativos, lo que recoge el efecto sobre una base de código. Su lista también incluye un apodo más antiguo, «gypsy wagon», que hoy se considera ampliamente un insulto, y la mayoría de los equipos lo evitan. En la conversación vas a oír «clases de paso», «clases arrancadoras» u «objetos de arranque».

## Síntomas

- **Nombres hechos con verbos sobre empezar cosas.** `OrderProcessingStarter`, `InvoiceGenerationInitiator`, `ShipmentLauncher`, `StartReconciliationProcess`. El nombre de la clase describe un momento, no un concepto.
- **Se crea, se usa una vez y se descarta.** Las instancias se construyen en una línea y se invocan en la siguiente, y después se abandonan. Nadie guarda una referencia.
- **Ningún estado real.** Los campos son solo los argumentos del constructor, guardados para que un solo método los pueda pasar.
- **Un solo método con sentido**, por lo general `start`, `execute`, `run` o `process`, que llama a los métodos de otros objetos en secuencia.
- **Navegación redundante.** El objeto existe para llegar de A a C pasando por B, cuando A podría llamar a C directamente.
- **Asociaciones transitorias.** Los diagramas de clases muestran una clase con flechas hacia todo y sin flechas desde nada, excepto el único llamador que la crea.
- **Rara vez cambia por sí misma.** Cada cambio a un poltergeist lo provoca un cambio en las clases que llama.

## Causas

- **Diseño procedural en forma de objetos.** Brown y sus colegas rastrean los poltergeists hasta desarrolladores que piensan en procesos y convierten cada paso del proceso en una clase. El paso «iniciar la preparación de pedidos» se convierte en `FulfillmentStarter`.
- **«Una clase, un trabajo» mal entendido.** El [Principio de responsabilidad única](../principio-de-responsabilidad-única/) se lee como «una clase por acción», lo que produce una clase por cada verbo en lugar de una por cada responsabilidad cohesiva.
- **Arquitectura anticipada que nunca llegó.** Alguien esperaba que el paso de arranque creciera (encolamiento, reintentos, auditoría) y le construyó una clase por adelantado. Nunca creció. Esto es [Generalidad especulativa](../generalidad-especulativa/) con una forma específica.
- **Imitación de patrones reales.** El [Comando](../comando/), los controladores y los coordinadores son legítimos. Copiar su forma sin su propósito produce clases que parecen un patrón pero no hacen nada de lo que hace un patrón.
- **Reglas sobre dónde puede vivir el código.** Una convención del equipo como «los controladores no pueden llamar directamente a los servicios del dominio» puede forzar una clase inútil en medio.
- **Restos de una refactorización.** El comportamiento se movió fuera de una clase, pero la clase que lo contenía se quedó como un cascarón.

## Consecuencias

- **Más que leer para el mismo comportamiento.** Seguir una solicitud significa abrir archivos extra cuyo único contenido es una llamada de reenvío.
- **La responsabilidad se difumina.** Cuando el comportamiento se reparte entre una clase real y un fantasma que lo «inicia», no queda claro cuál es dueña de las reglas, así que la lógica se filtra a ambas.
- **Asignación y preparación desperdiciadas.** Por lo general es despreciable, pero en los caminos críticos, crear objetos de vida corta con su propio cableado de dependencias se acumula, y Brown y sus colegas señalan el desperdicio de recursos como un coste.
- **Un modelo de dominio más delgado.** El comportamiento que pertenece a los objetos del dominio termina en fantasmas que los orquestan, empujando el modelo hacia un [Modelo de dominio anémico](../modelo-de-dominio-anémico/).
- **Documentos de diseño engañosos.** Los diagramas parecen ricos y orientados a objetos mientras que el diseño real es una secuencia de llamadas a procedimientos.

El poltergeist está entre varios olores relacionados, y las diferencias importan cuando eliges una corrección. Un [Intermediario innecesario](../intermediario-innecesario/) es una clase de vida larga que sobre todo delega; un poltergeist es de vida corta y transitorio. El [Elemento perezoso](../elemento-perezoso/) es cualquier elemento que ya no aporta lo suyo; un poltergeist es un tipo específico y reconocible de elemento perezoso. Un objeto [Comando](../comando/) también es de vida corta, pero es una abstracción real: encapsula una solicitud como datos para que se pueda encolar, registrar, reintentar o deshacer. Si tu objeto de vida corta no hace nada de eso, probablemente es un poltergeist. Y un poltergeist es en cierto sentido lo inverso de un [Objeto dios](../objeto-dios/): en lugar de una clase que hace todo, obtienes muchas clases que no hacen nada.

## Ejemplo

Un servicio de almacén gestiona notificaciones de «pedido pagado». Un equipo bienintencionado le dio a cada paso su propia clase.

```typescript
type OrderStatus = "paid" | "allocated" | "backordered" | "invoiced";

interface OrderLine { sku: string; quantity: number }
interface Order { id: string; customerEmail: string; lines: OrderLine[]; status: OrderStatus }

interface Warehouse { allocate(orderId: string, lines: OrderLine[]): Promise<boolean> }
interface Billing { createInvoice(orderId: string): Promise<string> }
interface Notifier { email(to: string, subject: string): Promise<void> }
interface OrderRepository { get(id: string): Promise<Order>; save(order: Order): Promise<void> }

export class OrderFulfillmentStarter {
  constructor(private readonly order: Order, private readonly warehouse: Warehouse) {}

  async start(): Promise<boolean> {
    return this.warehouse.allocate(this.order.id, this.order.lines);
  }
}

export class OrderStatusUpdater {
  constructor(private readonly order: Order, private readonly repo: OrderRepository) {}

  async update(status: OrderStatus): Promise<void> {
    this.order.status = status;
    await this.repo.save(this.order);
  }
}

export class InvoiceGenerationInitiator {
  constructor(private readonly orderId: string, private readonly billing: Billing, private readonly notifier: Notifier, private readonly email: string) {}

  async initiate(): Promise<void> {
    const invoiceId = await this.billing.createInvoice(this.orderId);
    await this.notifier.email(this.email, `Invoice ${invoiceId} for order ${this.orderId}`);
  }
}

// Handler: three ghosts appear and vanish per message.
export async function onOrderPaid(orderId: string, deps: {
  repo: OrderRepository; warehouse: Warehouse; billing: Billing; notifier: Notifier;
}): Promise<void> {
  const order = await deps.repo.get(orderId);
  const allocated = await new OrderFulfillmentStarter(order, deps.warehouse).start();
  await new OrderStatusUpdater(order, deps.repo).update(allocated ? "allocated" : "backordered");
  if (allocated) {
    await new InvoiceGenerationInitiator(order.id, deps.billing, deps.notifier, order.customerEmail).initiate();
    await new OrderStatusUpdater(order, deps.repo).update("invoiced");
  }
}
```

Tres clases, ninguna con una razón para existir por sí misma. `OrderFulfillmentStarter` reenvía una llamada. `OrderStatusUpdater` fija un campo desde fuera del pedido, así que nada impide que un llamador salte directamente de «pagado» a «facturado» sin la asignación. `InvoiceGenerationInitiator` recibe cuatro argumentos en el constructor para hacer dos llamadas. Al leer el gestor, de todos modos tienes que abrir cada clase para confirmar que no hace nada más, y la regla que más importa (qué transiciones de estado son legales) no está escrita en ninguna parte.

## Solución refactorizada

Aplica [Integrar clase](../integrar-clase/) o [Eliminar intermediario](../eliminar-intermediario/) a cada poltergeist, poniendo su comportamiento donde pertenece. La lógica sobre el propio estado del pedido se mueve al pedido. La coordinación entre colaboradores se mueve a un solo servicio de aplicación con un nombre claro. No se pierde nada, porque los fantasmas nunca guardaron nada.

```typescript
export class PaidOrder {
  private constructor(private readonly data: Order) {}

  static from(order: Order): PaidOrder {
    if (order.status !== "paid") throw new Error(`Order ${order.id} is ${order.status}, expected paid`);
    return new PaidOrder({ ...order, lines: [...order.lines] });
  }

  get id(): string { return this.data.id; }
  get lines(): readonly OrderLine[] { return this.data.lines; }
  get customerEmail(): string { return this.data.customerEmail; }

  // The order owns its transitions; outsiders cannot set arbitrary statuses.
  allocated(): Order { return { ...this.data, status: "allocated" }; }
  backordered(): Order { return { ...this.data, status: "backordered" }; }
}

export class FulfillmentService {
  constructor(
    private readonly repo: OrderRepository,
    private readonly warehouse: Warehouse,
    private readonly billing: Billing,
    private readonly notifier: Notifier,
  ) {}

  async fulfill(orderId: string): Promise<OrderStatus> {
    const order = PaidOrder.from(await this.repo.get(orderId));

    if (!(await this.warehouse.allocate(order.id, [...order.lines]))) {
      await this.repo.save(order.backordered());
      return "backordered";
    }

    const invoiceId = await this.billing.createInvoice(order.id);
    await this.repo.save({ ...order.allocated(), status: "invoiced" });
    await this.notifier.email(order.customerEmail, `Invoice ${invoiceId} for order ${order.id}`);
    return "invoiced";
  }
}

// Usage: one long-lived service, created once at startup and reused for every message.
declare const repo: OrderRepository, warehouse: Warehouse, billing: Billing, notifier: Notifier;
const fulfillment = new FulfillmentService(repo, warehouse, billing, notifier);
export const onOrderPaidRefactored = (orderId: string) => fulfillment.fulfill(orderId);
```

Ahora el pedido protege sus propias transiciones de estado, un paso hacia un [Modelo de dominio](../modelo-de-dominio/) real. El servicio se lee como un solo flujo de trabajo coherente en un solo lugar. Sus dependencias se conectan una vez, no se reconstruyen por cada mensaje. Fíjate en que la refactorización quitó más que clases: también corrigió la regla faltante. La preparación de pedidos ahora se niega a ejecutarse para un pedido que no está pagado, algo que los fantasmas dispersos no podían expresar porque ninguno era dueño del pedido.

Pasos que funcionan en código real:

1. **Encuentra candidatos.** Busca clases cuyas instancias se crean y se usan en la misma sentencia o en la siguiente, cuyos campos son solo parámetros del constructor y cuyos nombres empiezan o terminan con «Starter», «Initiator», «Launcher» o «Process».
2. **Pregunta qué perdería cada una si desapareciera.** Si la respuesta es «nada más que un nombre», intégrala. Si la respuesta es «la posibilidad de encolar, registrar o deshacer esta solicitud», quizá tengas un [Comando](../comando/) y deberías hacer explícito ese rol.
3. **Mueve el comportamiento del dominio al objeto del dominio.** Los cambios de estado, las validaciones y los valores derivados pertenecen al objeto cuyo estado les concierne. [Ordena, no preguntes](../ordena-no-preguntes/) es una guía útil.
4. **Reúne la coordinación en un solo lugar.** Un servicio de aplicación o un método de [Capa de servicio](../capa-de-servicio/) debería leerse como el flujo de trabajo, de arriba abajo.
5. **No te pases al corregir.** Integrar cada clase pequeña te puede dejar con un [Objeto dios](../objeto-dios/). Conserva las clases que representan conceptos reales, aunque sean pequeñas.

## Cuándo usarlo

Los objetos auxiliares de vida corta a veces son la herramienta correcta, y por eso vale la pena distinguirlos de los fantasmas:

- **Comandos reales.** Cuando una solicitud se debe serializar, encolar, reintentar, auditar o deshacer, un objeto de vida corta que la encapsule es el patrón [Comando](../comando/), no un poltergeist.
- **Builders y objetos de parámetros.** Un objeto temporal que monta un valor complejo o agrupa argumentos tiene un propósito, aunque viva poco.
- **Requisitos del framework.** Algunos frameworks requieren una clase por gestor, trabajo o ruta. Mantén esas clases delgadas y delega en servicios reales.
- **Fronteras entre capas que de verdad necesitas.** Un adaptador diminuto que traduce entre un transporte y el dominio puede valer la pena si mantiene el dominio libre de los detalles del transporte.

## Cuándo no usarlo

- **Cuando la clase solo reenvía llamadas.** Si borrarla y llamar al destino directamente no cambia nada, bórrala.
- **Cuando fija el estado de otro objeto desde fuera.** Esa lógica pertenece al objeto mismo.
- **Cuando cada funcionalidad nueva añade otra clase «Starter».** La base de código está acumulando clases en lugar de conceptos.
- **Cuando rastrear una solicitud requiere abrir muchos archivos triviales.** La legibilidad es el coste principal de los poltergeists, y se acumula.
- **Cuando se construyó para una flexibilidad que nadie ha usado.** La indirección especulativa debería irse; puedes añadir una abstracción real cuando aparezca una necesidad real.

## Patrones relacionados

- [Intermediario innecesario](../intermediario-innecesario/): una clase de vida larga que sobre todo delega; el poltergeist es su primo de vida corta.
- [Elemento perezoso](../elemento-perezoso/): el olor general de un elemento que no se gana su lugar.
- [Integrar clase](../integrar-clase/) y [Eliminar intermediario](../eliminar-intermediario/): las refactorizaciones que quitan los poltergeists.
- [Comando](../comando/): un objeto legítimo de vida corta que encapsula una solicitud; lo principal que imita un poltergeist.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el resultado cuando las clases fantasma les quitan el comportamiento a los objetos del dominio.
- [Objeto dios](../objeto-dios/): el desequilibrio opuesto, y el peligro de integrar de forma demasiado agresiva.
- [Generalidad especulativa](../generalidad-especulativa/): indirección añadida para un futuro que nunca llega, una causa frecuente.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La descripción original de Poltergeists como antipatrón de desarrollo de software. <https://www.wiley.com/en-us/shop/general-introductory-computer-science/antipatterns-refactoring-software-architectures-and-projects-in-crisis-p-9780471197133>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Middle Man, Lazy Element, Inline Class y Remove Middle Man. <https://refactoring.com/>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Command, como contraste.
- Arthur J. Riel, *Object-Oriented Design Heuristics*, Addison-Wesley, 1996. Heurísticas para modelar las clases como abstracciones y no como funciones o pasos de un proceso.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Poner el comportamiento en los objetos del dominio y mantener delgados los servicios de aplicación.
- Martin Fowler, «Anemic Domain Model», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, «Poltergeist (computer programming)». <https://en.wikipedia.org/wiki/Poltergeist_(computer_programming)>
