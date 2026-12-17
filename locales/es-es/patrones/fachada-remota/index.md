---
title: Fachada remota
slug: fachada-remota
category: enterprise-application
kind: pattern
summary: Pon una interfaz de grano grueso frente a objetos de grano fino para que los clientes remotos puedan hacer trabajo útil en unas cuantas llamadas en lugar de muchas.
aliases:
  - Interfaz de grano grueso
  - Fachada de sesión
  - Remote Facade
  - Coarse-Grained Interface
  - Session Facade
tags:
  - distributed-systems
  - api-design
  - performance
  - poeaa
related:
  - objeto-de-transferencia-de-datos
  - fachada
  - capa-de-servicio
  - pasarela-de-api
  - backends-para-frontends
  - agregación-en-la-pasarela
  - modelo-de-dominio
  - arquitectura-en-capas
---
# Fachada remota

## Resumen

Una fachada remota es una interfaz delgada y de grano grueso que se coloca encima de un modelo de objetos de grano fino y está diseñada para llamadas que cruzan una frontera de proceso o de red. Cada método hace una porción significativa de trabajo en un solo viaje de ida y vuelta, usando un [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/) para mover paquetes de datos de entrada y de salida. La fachada no contiene lógica de dominio: traduce entre las llamadas remotas en bloque y los objetos pequeños y bien factorizados que tiene detrás.

## También conocido como

Interfaz de grano grueso (Coarse-Grained Interface). La fachada de sesión (Session Facade), del catálogo Core J2EE Patterns, es la forma de la misma idea en Enterprise JavaBeans.

## Intención

Mejorar la eficiencia en la red reemplazando muchas llamadas remotas de grano fino por pocas de grano grueso, manteniendo intacto el modelo de objetos de grano fino para el código que se ejecuta en el mismo proceso.

## Problema

Un equipo de almacén construye un buen [Modelo de dominio](../modelo-de-dominio/): un `Order` tiene varios `OrderLine`, cada línea hace referencia a un `Product` y a un `StockLocation`, y el pedido tiene un valor `ShippingAddress` con su propia validación. Localmente, es código agradable: objetos pequeños, responsabilidades claras, muchos métodos pequeños.

Luego una app para escáneres de mano y un portal para socios necesitan trabajar con los pedidos a través de la red, y alguien expone los objetos de dominio directamente mediante un framework de objetos remotos. La pantalla de pedidos del portal ahora llama a `getOrder`, luego a `getLines`, y luego, por cada una de 40 líneas, llama a `getProduct`, `getName`, `getLocation` y `getQuantity`. Son más de 160 viajes de ida y vuelta para dibujar una pantalla. En la red de la oficina tarda dos segundos; desde las instalaciones de un socio al otro lado del país tarda veinte. Actualizar una dirección son cuatro llamadas (calle, ciudad, código postal, país), y si la tercera falla, el pedido se queda con media dirección nueva.

El modelo de dominio no hizo nada mal. El problema es la frontera. Una llamada a un método en el mismo proceso cuesta nanosegundos; una [llamada a procedimiento remoto](https://en.wikipedia.org/wiki/Remote_procedure_call) cuesta milisegundos y puede fallar de forma independiente. Las interfaces de grano fino, que son buen diseño localmente, son ruinosas de forma remota. Fowler resume la lección en lo que llama la Primera Ley del Diseño de Objetos Distribuidos: no distribuyas tus objetos.

## Contexto y fuerzas

- **Los viajes de ida y vuelta dominan.** La [latencia](https://en.wikipedia.org/wiki/Latency_(engineering)) de red, la serialización y las verificaciones de seguridad hacen que cada llamada remota sea miles de veces más cara que una local.
- **Los objetos de grano fino son buen diseño.** Los objetos pequeños con métodos enfocados son más fáciles de entender, probar y cambiar. No quieres renunciar a eso.
- **Las llamadas remotas fallan parcialmente.** Una secuencia de llamadas pequeñas puede dejar el estado a medio actualizar; una sola llamada es más fácil de hacer atómica.
- **Los clientes quieren pantallas, no objetos.** Un cliente remoto normalmente necesita todo lo de una tarea de una sola vez.
- **Las interfaces que cruzan una frontera son contratos.** Exponer objetos internos de forma remota congela su forma y filtra tu diseño hacia quienes llaman.
- **Las [falacias de la computación distribuida](https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing) son tentadoras.** Los frameworks de objetos remotos que hacen que las llamadas remotas parezcan locales te animan a olvidar la latencia y los fallos.

## Solución

Conserva los objetos de dominio de grano fino y no los expongas de forma remota. Agrega una fachada cuyos métodos tengan la forma de lo que los clientes remotos necesitan lograr: «obtener todo para la pantalla del pedido», «cambiar la dirección de envío», «preparar estas líneas». Cada método de la fachada:

1. Acepta su entrada como un objeto de transferencia de datos o unos cuantos valores simples.
2. Localiza los objetos de dominio relevantes y llama a sus métodos de grano fino.
3. Ensambla el resultado en un objeto de transferencia de datos y lo devuelve.

La fachada no debería contener lógica de negocio. Las reglas de validación, los cálculos y las invariantes se quedan en el dominio o en una [Capa de servicio](../capa-de-servicio/). Los únicos trabajos de la fachada son traducir entre la forma remota en bloque y la forma local de grano fino, más las preocupaciones que pertenecen a una frontera remota: las verificaciones de seguridad, la demarcación de transacciones y la serialización.

Los participantes son:

- **Fachada remota**: la interfaz de grano grueso expuesta de forma remota.
- **Objetos de transferencia de datos**: paquetes serializables de datos que cruzan la red.
- **Ensambladores**: hacen el mapeo entre los objetos de dominio y los DTO; Fowler los coloca junto al DTO.
- **Objetos de dominio de grano fino** o servicios: donde ocurre el trabajo real.
- **Cliente remoto**: hace unas cuantas llamadas gruesas en lugar de muchas finas.

¿En qué se diferencia de entradas parecidas? La [Fachada](../fachada/) del GoF simplifica un subsistema complejo para cualquier cliente, local o remoto; la fachada remota existe específicamente para reducir los viajes de ida y vuelta a través de una frontera de distribución. Una [Capa de servicio](../capa-de-servicio/) define las operaciones de la aplicación y coordina la lógica de negocio; puede ser local, y a menudo se pone una fachada remota encima de ella. Una [Pasarela de API](../pasarela-de-api/) o un [Backends para frontends](../backends-para-frontends/) es una pieza desplegable aparte en el borde que está al frente de muchos servicios; una fachada remota vive dentro de una aplicación, frente a sus propios objetos.

## Estructura

```mermaid
sequenceDiagram
    participant Client as Partner portal
    participant Facade as OrderRemoteFacade
    participant Order
    participant Line as OrderLine
    participant Product
    Client->>Facade: getOrderSummary("SO-1042")
    Facade->>Order: find
    loop each line (local calls)
        Facade->>Line: quantity, product
        Facade->>Product: name, sku
    end
    Facade-->>Client: OrderSummaryDto (one response)
```

La única llamada que cruza la red es la primera y la última flecha. Todo lo que está dentro del bucle es una llamada dentro del proceso, que no cuesta casi nada. El cliente recibe un solo DTO que contiene exactamente lo que necesita su pantalla.

## Ejemplo

El modelo de dominio sigue siendo de grano fino. Esta es una versión recortada.

```typescript
class Product {
  constructor(readonly sku: string, readonly name: string, readonly unitPriceCents: number) {}
}

class ShippingAddress {
  constructor(
    readonly street: string,
    readonly city: string,
    readonly postalCode: string,
    readonly country: string,
  ) {
    if (!/^[A-Z]{2}$/.test(country)) throw new DomainError("Country must be an ISO 3166-1 alpha-2 code");
    if (postalCode.trim() === "") throw new DomainError("Postal code is required");
  }
}

class OrderLine {
  constructor(readonly product: Product, private quantity: number, readonly binLocation: string) {}
  get qty() { return this.quantity; }
  get totalCents() { return this.quantity * this.product.unitPriceCents; }
}

class Order {
  private status: "open" | "picking" | "shipped" = "open";
  constructor(readonly id: string, readonly customerId: string, private address: ShippingAddress, readonly lines: OrderLine[]) {}

  get shippingAddress() { return this.address; }
  get currentStatus() { return this.status; }
  get totalCents() { return this.lines.reduce((sum, l) => sum + l.totalCents, 0); }

  changeShippingAddress(address: ShippingAddress): void {
    if (this.status === "shipped") throw new DomainError("Cannot change the address of a shipped order");
    this.address = address;
  }
}

class DomainError extends Error {}

interface OrderRepository {
  find(id: string): Promise<Order | undefined>;
  save(order: Order): Promise<void>;
}
```

Los DTO son formas simples y serializables diseñadas para las tareas del cliente, no espejos de las clases del dominio. La fachada es delgada: encuentra objetos, los llama y ensambla los resultados.

```typescript
export interface AddressDto { street: string; city: string; postalCode: string; country: string }

export interface OrderSummaryDto {
  orderId: string;
  status: "open" | "picking" | "shipped";
  shipTo: AddressDto;
  totalCents: number;
  lines: { sku: string; name: string; quantity: number; binLocation: string; totalCents: number }[];
}

export type FacadeResult<T> = { ok: true; value: T } | { ok: false; error: "not_found" | "forbidden" | "invalid"; message: string };

interface Caller { partnerId: string; customerIds: ReadonlySet<string> }

interface UnitOfWork { run<T>(work: () => Promise<T>): Promise<T> }

export class OrderRemoteFacade {
  constructor(private readonly orders: OrderRepository, private readonly tx: UnitOfWork) {}

  async getOrderSummary(caller: Caller, orderId: string): Promise<FacadeResult<OrderSummaryDto>> {
    const order = await this.orders.find(orderId);
    if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
    if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
    return { ok: true, value: toSummaryDto(order) };
  }

  // One remote call replaces four setter calls and is atomic.
  async changeShippingAddress(caller: Caller, orderId: string, dto: AddressDto): Promise<FacadeResult<OrderSummaryDto>> {
    return this.tx.run(async () => {
      const order = await this.orders.find(orderId);
      if (!order) return { ok: false, error: "not_found", message: `No order ${orderId}` };
      if (!caller.customerIds.has(order.customerId)) return { ok: false, error: "forbidden", message: "Not your order" };
      try {
        order.changeShippingAddress(new ShippingAddress(dto.street, dto.city, dto.postalCode, dto.country));
      } catch (error) {
        if (error instanceof DomainError) return { ok: false, error: "invalid", message: error.message };
        throw error;
      }
      await this.orders.save(order);
      return { ok: true, value: toSummaryDto(order) };
    });
  }
}

// Assembler: domain objects to DTO. Kept separate so the domain never knows about the wire format.
function toSummaryDto(order: Order): OrderSummaryDto {
  const a = order.shippingAddress;
  return {
    orderId: order.id,
    status: order.currentStatus,
    shipTo: { street: a.street, city: a.city, postalCode: a.postalCode, country: a.country },
    totalCents: order.totalCents,
    lines: order.lines.map((l) => ({
      sku: l.product.sku,
      name: l.product.name,
      quantity: l.qty,
      binLocation: l.binLocation,
      totalCents: l.totalCents,
    })),
  };
}
```

Exponer la fachada por HTTP es mecánico. Cada método de la fachada se convierte en un endpoint, y el tipo del resultado se corresponde limpiamente con los códigos de estado.

```typescript
declare const facade: OrderRemoteFacade;
declare function authenticate(headers: Headers): Promise<Caller | undefined>;

const statusFor = { not_found: 404, forbidden: 403, invalid: 422 } as const;

export async function handle(request: Request): Promise<Response> {
  const caller = await authenticate(request.headers);
  if (!caller) return new Response(null, { status: 401 });

  const url = new URL(request.url);
  const match = /^\/orders\/([^/]+)(\/shipping-address)?$/.exec(url.pathname);
  if (!match) return new Response(null, { status: 404 });
  const orderId = decodeURIComponent(match[1]);

  const result =
    request.method === "GET" && !match[2]
      ? await facade.getOrderSummary(caller, orderId)
      : request.method === "PUT" && match[2]
        ? await facade.changeShippingAddress(caller, orderId, (await request.json()) as AddressDto)
        : undefined;

  if (!result) return new Response(null, { status: 405 });
  return result.ok
    ? Response.json(result.value)
    : Response.json({ error: result.error, message: result.message }, { status: statusFor[result.error] });
}
```

El portal de socios ahora dibuja la pantalla del pedido con una solicitud y cambia una dirección con una solicitud. Si la dirección no es válida, nada cambia. Las clases del dominio no se tocaron, y el código que se ejecuta dentro del servicio del almacén las sigue usando directamente. En producción también validarías el JSON entrante contra un esquema antes de construir el DTO, ya que la aserción de tipo de arriba es solo una afirmación en tiempo de compilación.

## Cuándo usarlo

- Los clientes llaman a tus objetos a través de una frontera de proceso o de red: otro servicio, una app móvil, un navegador o un sistema de un socio.
- Tienes, o quieres conservar, un modelo de dominio de grano fino que sería demasiado conversador si se expusiera directamente.
- La tarea de un cliente remoto necesita datos o cambios que abarcan varios objetos, y quieres que cada tarea sea una llamada atómica.
- Necesitas un contrato remoto estable que pueda evolucionar independientemente del diseño interno de los objetos.
- El perfilado muestra muchas llamadas remotas pequeñas por cada acción de la persona usuaria, el síntoma de [Chatty I/O](https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/).

## Cuándo no usarlo

- Todos los que llaman se ejecutan en el mismo proceso. Una interfaz local de grano fino es mejor diseño, y una fachada no agrega más que traducción.
- Como lugar para la lógica de negocio. Si los métodos de la fachada empiezan a tomar decisiones, extrae una [Capa de servicio](../capa-de-servicio/) o mueve las reglas al dominio.
- Cuando a la fachada le crece un método por cada pantalla de cada cliente. Si los clientes divergen mucho, dale a cada uno su propia fachada o una capa de [Backends para frontends](../backends-para-frontends/).
- Cuando quienes llaman necesitan componer datos de muchos servicios separados. Esa agregación pertenece a una [Pasarela de API](../pasarela-de-api/) o a una [Agregación en la pasarela](../agregación-en-la-pasarela/), no dentro de un servicio.
- Cuando un lenguaje de consultas como GraphQL ya permite que los clientes obtengan exactamente lo que necesitan en un solo viaje de ida y vuelta y te sientes cómodo con sus costes operativos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Pocos viajes de ida y vuelta por tarea de la persona usuaria, así que la latencia en la red es mucho menor | Otra capa, más DTO y ensambladores que escribir y mantener |
| El modelo de dominio de grano fino se conserva intacto para el uso local | Los métodos gruesos pueden traer más datos de los que algunos clientes necesitan |
| Frontera natural para la seguridad, las transacciones y la serialización | Los métodos de la fachada tienden a multiplicarse a medida que divergen las necesidades de los clientes |
| El contrato remoto está desacoplado del diseño interno de los objetos | El código de mapeo es repetitivo y fácil de equivocar de forma sutil |
| Actualizaciones atómicas de varios objetos en una sola llamada | La tentación de colar lógica de negocio en la fachada |

La tensión central es la granularidad. Las llamadas gruesas son eficientes en la red pero tienen la forma de las necesidades de clientes particulares; las interfaces de grano fino son reutilizables pero conversadoras. La fachada remota resuelve la tensión negándose a elegir una: conserva los objetos de grano fino donde las llamadas son baratas y pone métodos gruesos solo en la frontera donde las llamadas son caras. La disciplina que exige es mantener delgada esa frontera. Una fachada remota que solo encuentra, delega y ensambla es fácil de cambiar cuando cambian los clientes. Una a la que le crecieron reglas de negocio es un segundo modelo de dominio disfrazado.

## Notas de implementación

- **Diseña los métodos alrededor de las tareas del cliente.** Parte de las pantallas o los flujos de trabajo de quienes llaman de forma remota, no de las clases del dominio.
- **Mantén la fachada sin estado.** Las fachadas sin estado escalan horizontalmente y sobreviven a los reinicios; Fowler lo recomienda, y las sesiones con estado deberían ser una decisión deliberada.
- **Pon aquí la seguridad y las transacciones.** La fachada es el lugar natural para verificar quién llama y para abrir y confirmar una transacción por llamada.
- **Devuelve errores explícitos.** Un resultado tipado, como en el ejemplo, se corresponde limpiamente con los códigos de estado HTTP o los códigos de error de RPC y evita que se filtren las excepciones del dominio.
- **Versiona el contrato.** Los DTO son una API pública. Agrega campos de forma compatible y evita renombrar; el dominio puede cambiar libremente detrás de ellos.
- **Prueba en dos niveles.** Haz pruebas unitarias de los ensambladores contra los objetos de dominio, y prueba la fachada con un repositorio en memoria para verificar la autorización y las transacciones.

## Usos conocidos

- La Session Facade de las aplicaciones Enterprise JavaBeans envolvía entity beans de grano fino detrás de métodos gruesos de session beans exactamente por esta razón.
- Los servicios gRPC normalmente se diseñan con mensajes de solicitud y respuesta gruesos, y la guía de diseño de APIs de Google favorece los métodos orientados a recursos que devuelven recursos completos en lugar de campos individuales.
- Los contratos de servicio de Windows Communication Foundation (WCF) con data contracts eran una forma común en .NET de fachada remota con DTO.
- Muchas APIs REST que están al frente de un modelo de dominio interno rico son, en la práctica, fachadas remotas: cada endpoint encuentra objetos de dominio, los llama y serializa una representación.

## Patrones relacionados

- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): los paquetes de datos que la fachada envía y recibe; los dos patrones casi siempre aparecen juntos.
- [Fachada](../fachada/): el patrón general del GoF para una interfaz más simple de un subsistema, sin el enfoque en la distribución.
- [Capa de servicio](../capa-de-servicio/): define las operaciones de la aplicación y coordina la lógica; a menudo una fachada remota se coloca encima de ella.
- [Pasarela de API](../pasarela-de-api/): un componente de borde aparte que está al frente de muchos servicios en lugar de los objetos de una aplicación.
- [Backends para frontends](../backends-para-frontends/): un backend por tipo de cliente, útil cuando una sola fachada no puede atender a clientes que divergen.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): combina llamadas a varios servicios en una, en la pasarela en lugar de dentro de un servicio.
- [Modelo de dominio](../modelo-de-dominio/): el modelo de objetos de grano fino que la fachada protege del uso remoto conversador.
- [Arquitectura en capas](../arquitectura-en-capas/): la fachada marca la frontera entre la presentación remota y la aplicación.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, capítulo 7, «Distribution Strategies», y capítulo 15, «Distribution Patterns». <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Remote Facade», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/remoteFacade.html>
- Martin Fowler, «Microservices and the First Law of Distributed Objects», martinfowler.com, 2014. <https://martinfowler.com/articles/distributed-objects-microservices.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003.
- Oracle, «Core J2EE Patterns: Session Facade». <https://www.oracle.com/java/technologies/session-facade.html>
- Jim Waldo, Geoff Wyant, Ann Wollrath y Sam Kendall, «A Note on Distributed Computing», Sun Microsystems Laboratories, informe técnico SMLI TR-94-29, 1994.
- Microsoft, «Chatty I/O antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/chatty-io/>
- Martin Fowler, «Data Transfer Object», catálogo de PoEAA. <https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- Wikipedia, «Fallacies of distributed computing». <https://en.wikipedia.org/wiki/Fallacies_of_distributed_computing>
