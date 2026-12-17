---
title: Objeto de transferencia de datos
slug: objeto-de-transferencia-de-datos
category: enterprise-application
kind: pattern
summary: Transporta datos entre procesos en un solo objeto simple y serializable para que quien llama de forma remota obtenga todo lo que necesita en una sola llamada.
aliases:
  - Objeto de transferencia
  - Data Transfer Object
  - DTO
  - Transfer Object
tags:
  - poeaa
  - distribution
  - serialization
  - api-design
related:
  - fachada-remota
  - capa-de-servicio
  - objeto-de-valor
  - mapeador
  - mapeador-de-datos
  - capa-anticorrupción
  - modelo-de-dominio
  - pasarela-de-api
---
# Objeto de transferencia de datos

## Resumen

Un objeto de transferencia de datos (DTO) es un objeto simple que contiene los datos de una llamada remota, sin más comportamiento que meterlos y sacarlos del formato de transmisión. En lugar de pedirle a un servicio remoto el nombre de un cliente, luego su dirección y luego sus últimos cinco pedidos en tres viajes de ida y vuelta, lo pides una vez y recibes un objeto que contiene todo eso. Una pieza de código aparte, normalmente llamada ensamblador, copia los datos entre tus objetos de dominio y el DTO, para que ninguno de los dos lados tenga que conocer la forma del otro.

## También conocido como

DTO. *Core J2EE Patterns* lo llama Transfer Object (objeto de transferencia); su primera edición usaba el nombre Value Object, lo que causó años de confusión con el patrón no relacionado [Objeto de valor](../objeto-de-valor/), y la segunda edición le cambió el nombre.

## Intención

Reducir la cantidad de llamadas a través de una frontera de proceso agrupando los datos de una interacción en un solo objeto serializable, y mantener la forma de esos datos independiente del modelo interno de cada lado.

## Problema

Imagina un servicio de gestión de pedidos con un [Modelo de dominio](../modelo-de-dominio/) rico: un `Order` contiene objetos `OrderLine`, cada línea apunta a un `Product`, el pedido hace referencia a un `Customer` y el cliente tiene un `ShippingAddress`. Dentro del proceso, navegar ese grafo es barato. Llamas a `order.customer.address.city` y la respuesta llega en nanosegundos.

Ahora una app móvil necesita una pantalla de pedido. Si el servidor expone esos objetos mediante una interfaz de [llamada a procedimiento remoto](https://en.wikipedia.org/wiki/Remote_procedure_call), un getter a la vez, la app hace una llamada para el pedido, una para el cliente, una para la dirección y una por línea para los nombres de los productos. En un teléfono con 200 ms de latencia, un pedido de diez líneas tarda varios segundos en mostrarse. Este es el problema de la interfaz conversadora, y es una consecuencia directa de una de las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing): la latencia no es cero.

El atajo opuesto es igual de malo. Si el servidor serializa directamente la entidad `Order`, la respuesta filtra campos internos (precio de coste, puntuación de fraude, el SKU interno del proveedor), arrastra grafos de objetos que el cliente nunca pidió, puede fallar con referencias cíclicas y acopla a cada cliente con el esquema actual de la base de datos. Renombra una columna y la app móvil se rompe.

## Contexto y fuerzas

- **Los viajes de ida y vuelta son caros.** Una llamada remota cuesta milisegundos; una llamada local cuesta nanosegundos. Las interfaces que están bien dentro del proceso se vuelven inutilizables a través de la red.
- **Los objetos de dominio son de grano fino a propósito.** El buen diseño de objetos favorece objetos pequeños con comportamiento enfocado, que es exactamente la forma equivocada para una llamada de red.
- **La serialización necesita datos simples.** El comportamiento, las asociaciones de carga perezosa, las conexiones de base de datos y los ciclos no viajan bien.
- **Los clientes y los servidores evolucionan a velocidades distintas.** Un contrato publicado debe mantenerse estable mientras el modelo interno sigue cambiando.
- **La exposición es un asunto de seguridad.** Cualquier cosa que serialices, alguien la puede leer. Los campos deben incluirse de forma deliberada, no por accidente.
- **El mapeo cuesta esfuerzo.** Cada DTO necesita código para llenarlo y código para leerlo, y ese código debe mantenerse al día con ambos lados.

## Solución

Define una clase o un tipo cuyo único trabajo sea transportar los datos de una interacción a través de la frontera. Contiene campos, posiblemente DTO anidados o arrays de ellos, y nada más: ni reglas de negocio, ni referencias a objetos de dominio vivos, ni acceso a la base de datos. Se diseña alrededor de lo que quien llama necesita para un caso de uso, así que normalmente es más grueso que cualquier objeto de dominio individual y a menudo aplana varios de ellos.

Los participantes son:

- **Objeto de transferencia de datos**: una estructura simple y serializable. A menudo es inmutable una vez construida.
- **Ensamblador**: código que construye un DTO a partir de objetos de dominio y, para los datos entrantes, aplica un DTO al dominio. Fowler describe el ensamblador como un [Mapeador](../mapeador/), que mantiene al modelo de dominio y al DTO sin saber nada uno del otro.
- **[Fachada remota](../fachada-remota/)**: la interfaz remota de grano grueso que acepta y devuelve DTO, y luego delega en el dominio o en una [Capa de servicio](../capa-de-servicio/).
- **Serializador**: el código (JSON, Protocol Buffers, XML) que convierte el DTO en bytes y de vuelta.

La jugada clave es la separación. El modelo de dominio es libre de ser de grano fino y rico en comportamiento; el DTO es libre de ser plano y estable; el ensamblador absorbe la diferencia.

## Estructura

```mermaid
flowchart LR
    Client -- "1 call: getOrder(id)" --> Facade[Remote Facade]
    Facade --> Assembler
    Assembler -- reads --> Order
    Order --> Customer
    Order --> OrderLine
    OrderLine --> Product
    Assembler -- builds --> DTO[OrderDetailsDto]
    Facade -- "serialized DTO" --> Client
```

El cliente hace una llamada. La fachada remota carga el pedido, le pide al ensamblador que construya un `OrderDetailsDto` y lo devuelve. El ensamblador es el único código que ve tanto los objetos de dominio como el DTO. Todo lo que está a la derecha de la fachada puede reestructurarse libremente mientras el ensamblador siga produciendo el mismo DTO.

## Ejemplo

Un servicio de pedidos expone los detalles de los pedidos a una tienda en línea y acepta cambios de dirección. Los objetos de dominio se quedan internos; los DTO son el contrato publicado.

```typescript
// Domain model (internal; never serialized directly)
class Product {
  constructor(
    readonly sku: string,
    readonly name: string,
    readonly costPriceCents: number, // confidential
  ) {}
}

class OrderLine {
  constructor(readonly product: Product, readonly quantity: number, readonly unitPriceCents: number) {}
  get totalCents(): number {
    return this.quantity * this.unitPriceCents;
  }
}

class Address {
  constructor(readonly street: string, readonly city: string, readonly postalCode: string, readonly country: string) {}
}

class Customer {
  constructor(readonly id: string, readonly name: string, public address: Address, readonly riskScore: number) {}
}

class Order {
  constructor(
    readonly id: string,
    readonly customer: Customer,
    readonly lines: OrderLine[],
    readonly placedAt: Date,
    private status: "placed" | "shipped" | "canceled" = "placed",
  ) {}
  get statusLabel() { return this.status; }
  get totalCents(): number {
    return this.lines.reduce((sum, line) => sum + line.totalCents, 0);
  }
  changeShippingAddress(address: Address): void {
    if (this.status !== "placed") throw new Error(`Order ${this.id} is already ${this.status}`);
    this.customer.address = address;
  }
}

// Data Transfer Objects (the published contract)
export interface OrderLineDto {
  readonly sku: string;
  readonly productName: string;
  readonly quantity: number;
  readonly lineTotalCents: number;
}

export interface OrderDetailsDto {
  readonly orderId: string;
  readonly customerName: string;
  readonly shipTo: string;
  readonly status: string;
  readonly placedAt: string; // ISO 8601, not a Date, so it survives JSON
  readonly totalCents: number;
  readonly lines: readonly OrderLineDto[];
}

export interface ChangeAddressDto {
  readonly street: string;
  readonly city: string;
  readonly postalCode: string;
  readonly country: string;
}

// Assembler: the only code that knows both shapes
export const orderAssembler = {
  toDetails(order: Order): OrderDetailsDto {
    const a = order.customer.address;
    return {
      orderId: order.id,
      customerName: order.customer.name,
      shipTo: `${a.street}, ${a.postalCode} ${a.city}, ${a.country}`,
      status: order.statusLabel,
      placedAt: order.placedAt.toISOString(),
      totalCents: order.totalCents,
      lines: order.lines.map((line) => ({
        sku: line.product.sku,
        productName: line.product.name,
        quantity: line.quantity,
        lineTotalCents: line.totalCents,
      })),
    };
  },

  parseChangeAddress(input: unknown): ChangeAddressDto {
    if (typeof input !== "object" || input === null) throw new TypeError("Expected an object");
    const record = input as Record<string, unknown>;
    const field = (name: keyof ChangeAddressDto): string => {
      const value = record[name];
      if (typeof value !== "string" || value.trim() === "") throw new TypeError(`${name} is required`);
      return value.trim();
    };
    return { street: field("street"), city: field("city"), postalCode: field("postalCode"), country: field("country") };
  },

  toAddress(dto: ChangeAddressDto): Address {
    return new Address(dto.street, dto.city, dto.postalCode, dto.country.toUpperCase());
  },
};

// Remote facade: coarse-grained, speaks only DTOs
interface OrderRepository {
  findById(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}

export class OrderFacade {
  constructor(private readonly orders: OrderRepository) {}

  async getOrderDetails(orderId: string): Promise<OrderDetailsDto> {
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    return orderAssembler.toDetails(order);
  }

  async changeShippingAddress(orderId: string, body: unknown): Promise<OrderDetailsDto> {
    const dto = orderAssembler.parseChangeAddress(body);
    const order = await this.orders.findById(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);
    order.changeShippingAddress(orderAssembler.toAddress(dto));
    await this.orders.save(order);
    return orderAssembler.toDetails(order);
  }
}
```

Usarlo desde un manejador HTTP es un envoltorio delgado. Una solicitud devuelve todo lo que necesita la pantalla del pedido, y una escritura devuelve la vista actualizada para que el cliente no necesite una segunda llamada:

```typescript
const facade = new OrderFacade(orderRepository);

async function handleGetOrder(orderId: string): Promise<Response> {
  const dto = await facade.getOrderDetails(orderId);
  return Response.json(dto);
}

async function handleChangeAddress(orderId: string, request: Request): Promise<Response> {
  try {
    const dto = await facade.changeShippingAddress(orderId, await request.json());
    return Response.json(dto);
  } catch (error) {
    if (error instanceof TypeError) return Response.json({ error: error.message }, { status: 400 });
    throw error;
  }
}

declare const orderRepository: OrderRepository;
```

Observa lo que falta en la respuesta: el precio de coste del producto y el puntuación de riesgo del cliente nunca llegan a la salida del ensamblador, así que no pueden filtrarse. La fecha se convierte explícitamente en cadena, así que el contrato no depende de cómo trate un serializador a `Date`. Y los datos entrantes se analizan hacia un DTO en el borde, antes de que cualquier objeto de dominio los vea.

## Cuándo usarlo

- Un cliente llama a tu código a través de una frontera de proceso o de red y de otro modo necesitaría muchas llamadas de grano fino.
- Publicas una API cuyo contrato debe mantenerse estable mientras cambia el modelo interno.
- El modelo interno contiene campos que nunca deben salir del proceso (secretos, identificadores internos, costes, puntuaciones).
- Los objetos de dominio tienen asociaciones perezosas, ciclos o comportamiento que no se puede o no se debe serializar.
- Distintos clientes necesitan distintas vistas de los mismos datos (una fila de lista, una pantalla de detalle, una exportación), cada una con la forma de su propósito.
- Necesitas un lugar explícito para validar y normalizar los datos que llegan de fuera antes de que toquen el dominio.

## Cuándo no usarlo

- Entre capas dentro de un solo proceso, donde las llamadas son baratas. La nota «LocalDTO» de Fowler argumenta que mapear a DTO localmente agrega coste con poco beneficio; pasa los objetos de dominio o un modelo de lectura en su lugar.
- Cuando el «DTO» sería una copia campo por campo de una fila de la base de datos que también expones como modelo de dominio. Tienes dos copias de una forma y una capa de mapeo que no hace nada.
- En una herramienta interna pequeña donde el cliente y el servidor se despliegan juntos y son de un solo equipo, y un tipo compartido es más simple.
- Como lugar para poner lógica de negocio. En cuanto a un DTO le crecen métodos que imponen reglas, se ha convertido en un segundo modelo de dominio, más débil.
- Cuando una interfaz con forma de consulta (por ejemplo, GraphQL) ya permite que cada cliente seleccione exactamente los campos que necesita, y los resolvers actúan como el ensamblador.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Convierte muchos viajes de ida y vuelta en uno, lo que reduce mucho la latencia | Agrega un conjunto paralelo de tipos que hay que mantener |
| Desacopla el contrato publicado del modelo interno | El código del ensamblador es repetitivo y fácil de equivocar de forma sutil |
| Controla exactamente qué campos salen del proceso | Los DTO gruesos pueden llevar datos que algunos clientes nunca usan |
| Da un solo lugar para validar y normalizar los datos entrantes | Versionar un DTO muy usado es lento y requiere cuidado |
| Se serializa limpiamente: sin comportamiento, ciclos ni carga perezosa | Tienta a los equipos a un modelo de dominio anémico con forma de DTO |

La tensión central es el acoplamiento frente a la duplicación. Exponer los objetos de dominio directamente evita escribir y mantener un segundo conjunto de tipos, pero suelda a tus clientes con tus detalles internos. Los DTO cortan ese acoplamiento y te compran un contrato estable, al precio de un código de mapeo que crece con cada campo. La respuesta correcta depende de quién es dueño del cliente: si tus datos los consume otro equipo, otra empresa o una app móvil que las personas usuarias actualizan a su propio ritmo, paga por el DTO. Si el cliente se entrega en el mismo despliegue que el servidor, puede que la duplicación no se pague sola.

## Notas de implementación

- **Diseña los DTO por caso de uso, no por entidad.** `OrderSummaryDto` para una lista y `OrderDetailsDto` para una pantalla de detalle es mejor que un `OrderDto` gigante con todo opcional.
- **Mantenlos simples.** Campos, DTO anidados, arrays y primitivos. Representa las fechas, el dinero y las enumeraciones de forma explícita (cadenas ISO, céntimos enteros con un código de moneda, literales de cadena).
- **Valida a la entrada.** Trata un DTO entrante como entrada no fiable. Una biblioteca de esquemas o un analizador escrito a mano como `parseChangeAddress` pertenece a la frontera.
- **Prefiere el mapeo explícito a la reflexión.** Los mapeadores generados o basados en reflexión ahorran escritura, pero ocultan qué campos cruzan la frontera. Si usas uno, prueba que los campos confidenciales estén ausentes.
- **Versiona de forma deliberada.** Agrega campos libremente, nunca le des otro propósito a uno y trata las eliminaciones como cambios incompatibles. Los lectores tolerantes del lado del cliente hacen seguros los cambios aditivos.
- **Prueba el ensamblador.** Una prueba de ida y vuelta (de dominio a DTO y de vuelta cuando proceda) y un snapshot de la forma serializada detectan los cambios accidentales del contrato.
- **Cuida la frontera con el objeto de valor.** Un [Objeto de valor](../objeto-de-valor/) tiene identidad por valor y comportamiento real (`Money.add`). Un DTO no tiene ninguna de las dos; es una bolsa de datos para el transporte.

## Usos conocidos

- El catálogo *Core J2EE Patterns* de Sun promovió el Transfer Object para evitar las llamadas remotas de grano fino a los entity beans de Enterprise JavaBeans.
- Los tutoriales de ASP.NET Web API de Microsoft incluyen un paso «Create Data Transfer Objects (DTOs)» que mapea las entidades de Entity Framework a DTO para evitar el over-posting y las referencias circulares.
- Los tipos de mensaje de Protocol Buffers en los servicios gRPC son DTO generados a partir de un esquema.
- Las bibliotecas de mapeo de Java como MapStruct, y AutoMapper para .NET, existen principalmente para generar ensambladores de DTO.

## Patrones relacionados

- [Fachada remota](../fachada-remota/): la interfaz de grano grueso que envía y recibe DTO; los dos patrones casi siempre se usan juntos.
- [Capa de servicio](../capa-de-servicio/): a menudo la capa cuyas operaciones expone la fachada remota y cuyos resultados se convierten en DTO.
- [Mapeador](../mapeador/): el patrón general detrás del ensamblador que copia datos entre objetos de dominio y DTO.
- [Mapeador de datos](../mapeador-de-datos/): mapea objetos de dominio a filas de la base de datos; el ensamblador hace el mismo trabajo para el formato de transmisión.
- [Objeto de valor](../objeto-de-valor/): un concepto de dominio pequeño e inmutable que se compara por valor; a menudo se confunde con el DTO por el viejo nombre de J2EE.
- [Capa anticorrupción](../capa-anticorrupción/): traduce los DTO de otro sistema a tu modelo para que su forma no se extienda por tu código.
- [Modelo de dominio](../modelo-de-dominio/): el modelo de grano fino que un DTO protege de quienes llaman de forma remota.
- [Pasarela de API](../pasarela-de-api/): puede agregar los DTO de varios servicios en una sola respuesta para un cliente.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 15, «Distribution Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Data Transfer Object», catálogo de *Patterns of Enterprise Application Architecture*. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Martin Fowler, «LocalDTO», martinfowler.com. <https://martinfowler.com/bliki/LocalDTO.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003. <https://www.informit.com/store/core-j2ee-patterns-best-practices-and-design-strategies-9780131422469>
- Oracle, «Core J2EE Patterns: Transfer Object». <https://www.oracle.com/java/technologies/transfer-object.html>
- Microsoft, «Create Data Transfer Objects (DTOs)», documentación de ASP.NET Web API. <https://learn.microsoft.com/en-us/aspnet/web-api/overview/data/using-web-api-with-entity-framework/part-5>
- Microsoft, «Web API design best practices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
- Wikipedia, «Data transfer object». <https://en.wikipedia.org/wiki/Data_transfer_object>
