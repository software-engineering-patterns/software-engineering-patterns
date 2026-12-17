---
title: Composición de API
slug: composición-de-api
category: microservices
kind: pattern
summary: Responde una consulta que abarca varios servicios llamando a cada servicio dueño de una parte de los datos y uniendo los resultados en memoria.
aliases:
  - Compositor de API
  - Composición de consultas
  - API Composition
  - API Composer
  - Query Composition
tags:
  - microservices
  - queries
  - distributed-systems
  - data-management
related:
  - pasarela-de-api
  - agregación-en-la-pasarela
  - backends-para-frontends
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - base-de-datos-por-servicio
  - dispersión-recolección
  - tiempo-de-espera
  - interruptor-automático
---
# Composición de API

## Resumen

La composición de API implementa una consulta que necesita datos de varios servicios haciendo que un componente, el compositor de API, llame a cada servicio dueño de una parte de la respuesta y junte las respuestas en memoria. Es la forma más simple de consultar a través de las fronteras de los servicios cuando cada servicio guarda su propia base de datos, y funciona bien hasta que las uniones se vuelven grandes o el compositor empieza a esperar a demasiadas dependencias lentas.

## También conocido como

Compositor de API (API Composer), composición de consultas (Query Composition). Cuando el compositor vive dentro de una pasarela de API, el Azure Architecture Center de Microsoft llama a la misma idea Gateway Aggregation.

## Intención

Permitir que un cliente haga una pregunta («muéstrame el pedido 8841 con su estado de pago y de entrega») y obtenga una respuesta, aunque los datos detrás de esa respuesta pertenezcan a varios servicios con bases de datos separadas y privadas.

## Problema

Operas una tienda en línea construida como un conjunto de microservicios. El servicio de Pedidos es dueño de los pedidos y sus partidas. El servicio de Pagos es dueño de los cargos y los reembolsos. El servicio de Envíos es dueño de los envíos y los eventos de seguimiento. El servicio de Clientes es dueño de los nombres, las direcciones y los niveles de fidelización. Cada servicio sigue la [Base de datos por servicio](../base-de-datos-por-servicio/), así que ninguna base de datos guarda todo.

El equipo de atención al cliente necesita una pantalla de «detalles del pedido». Una persona agente escribe un número de pedido y espera ver el nombre del cliente, los artículos, si se cobró la tarjeta y dónde está el paquete. En un monolito esto es un [join](https://en.wikipedia.org/wiki/Join_(SQL)) de SQL entre cuatro tablas. En tu sistema, esas tablas viven en cuatro bases de datos, posiblemente de cuatro tipos distintos, y no se te permite meterte en la base de datos de otro servicio.

Podrías hacer que la app web de atención llame ella misma a los cuatro servicios. Eso empuja la orquestación a cada cliente, multiplica los viajes de ida y vuelta por redes lentas y filtra las fronteras internas de tus servicios hacia la interfaz de usuario. Podrías copiar todos los datos a un solo lugar, pero eso es un proyecto real con preguntas reales de consistencia, y el equipo de atención quiere la pantalla en este sprint.

## Contexto y fuerzas

- **La propiedad de los datos está dividida a propósito.** Cada servicio encapsula sus datos para que los equipos puedan cambiar los esquemas de forma independiente. Una consulta que cruza servicios no puede simplemente unir tablas.
- **Los clientes quieren una sola llamada.** Los clientes móviles y de navegador pagan caro cada viaje de ida y vuelta y no deberían saber cómo están repartidos tus servicios.
- **La mayoría de las consultas entre servicios son pequeñas.** Obtener un pedido y sus registros relacionados toca un puñado de filas, lo que es barato de unir en memoria.
- **La disponibilidad se multiplica.** Si el compositor necesita cuatro servicios para responder, la disponibilidad de la consulta es más o menos el producto de sus disponibilidades.
- **La latencia está acotada por la llamada más lenta.** Las llamadas en paralelo ayudan, pero el compositor todavía espera a la dependencia requerida más lenta.
- **La consistencia no es transaccional.** Los cuatro servicios se leen en momentos ligeramente distintos, así que la vista combinada puede ser momentáneamente inconsistente.
- **Algunos datos importan más que otros.** Un pedido sin su nivel de lealtad todavía es útil; un pedido sin sus partidas no lo es.

## Solución

Introduce un compositor de API: un componente que es dueño de una consulta entre servicios. Llama a los servicios proveedores que guardan los datos, idealmente en paralelo donde no haya dependencias entre las llamadas, y combina sus respuestas en la forma que pidió el cliente.

Los participantes son:

- **Cliente**: hace una sola pregunta mediante un solo extremo.
- **Compositor de API**: sabe qué proveedores guardan qué partes de la respuesta, los llama, gestiona los fallos parciales y realiza la unión en memoria. Puede vivir en una [Pasarela de API](../pasarela-de-api/), en un servicio de [Backends para frontends](../backends-para-frontends/), en un servicio de consultas dedicado o en el cliente mismo.
- **Servicios proveedores**: cada uno expone una API de consulta sobre los datos de los que es dueño. No saben nada de la composición.

Donde las llamadas dependen unas de otras (necesitas el ID del cliente del pedido antes de poder obtener al cliente), el compositor las pone en secuencia; todo lo demás se ejecuta de forma concurrente. El compositor también decide, por proveedor, si un fallo es fatal o si puede devolver una respuesta parcial con una marca clara de que falta algo.

## Estructura

```mermaid
sequenceDiagram
    participant C as Support app
    participant A as Order details composer
    participant O as Order service
    participant P as Payment service
    participant S as Shipping service
    participant U as Customer service
    C->>A: GET /order-details/8841
    A->>O: GET /orders/8841
    O-->>A: order (customerId, items)
    par in parallel
        A->>P: GET /payments?orderId=8841
        A->>S: GET /shipments?orderId=8841
        A->>U: GET /customers/c-77
    end
    P-->>A: charges
    S-->>A: shipment
    U-->>A: customer
    A-->>C: combined order details
```

El compositor primero obtiene el pedido porque la búsqueda del cliente depende de él. Luego se abre hacia los otros tres proveedores a la vez, espera a todos (cada uno con su propio tiempo de espera) y fusiona las respuestas. Las búsquedas de pago y envío solo necesitan el ID del pedido, así que un compositor más listo podría arrancarlas junto con la llamada del pedido; el ejemplo de abajo hace exactamente eso.

## Ejemplo

El compositor de abajo construye la vista de la pantalla de atención. Los datos del pedido son obligatorios; los datos de pago, envío y cliente son opcionales, así que sus fallos producen una respuesta parcial en lugar de un error. Cada llamada recibe su propio tiempo de espera, y las llamadas que no dependen entre sí se ejecutan de forma concurrente.

```typescript
interface Order {
  id: string;
  customerId: string;
  placedAt: string;
  items: { sku: string; quantity: number; unitPriceCents: number }[];
}
interface Payment { orderId: string; status: "authorized" | "captured" | "refunded" | "failed"; amountCents: number }
interface Shipment { orderId: string; carrier: string; trackingNumber: string; status: string }
interface Customer { id: string; name: string; loyaltyTier: "standard" | "gold" }

export class ProviderError extends Error {
  constructor(public readonly provider: string, public readonly status: number | "timeout" | "network") {
    super(`${provider} failed: ${status}`);
    this.name = "ProviderError";
  }
}

async function getJson<T>(provider: string, url: string, timeoutMs: number): Promise<T | null> {
  let response: Response;
  try {
    response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  } catch (error) {
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    throw new ProviderError(provider, timedOut ? "timeout" : "network");
  }
  if (response.status === 404) return null;
  if (!response.ok) throw new ProviderError(provider, response.status);
  return (await response.json()) as T;
}

export interface OrderDetails {
  orderId: string;
  placedAt: string;
  items: Order["items"];
  totalCents: number;
  customer: Customer | null;
  payment: Payment | null;
  shipment: Shipment | null;
  missing: string[]; // providers that did not answer; the UI shows a banner
}

export class OrderDetailsComposer {
  constructor(
    private readonly urls: { orders: string; payments: string; shipping: string; customers: string },
    private readonly timeoutMs = 800,
  ) {}

  async compose(orderId: string): Promise<OrderDetails | null> {
    const id = encodeURIComponent(orderId);
    // Payment and shipping only need the order ID, so start them right away.
    const paymentP = getJson<Payment>("payments", `${this.urls.payments}/payments?orderId=${id}`, this.timeoutMs);
    const shipmentP = getJson<Shipment>("shipping", `${this.urls.shipping}/shipments?orderId=${id}`, this.timeoutMs);
    // Avoid unhandled rejections if the required call fails first.
    paymentP.catch(() => undefined);
    shipmentP.catch(() => undefined);

    // Required: if this fails, the whole query fails.
    const order = await getJson<Order>("orders", `${this.urls.orders}/orders/${id}`, this.timeoutMs);
    if (order === null) return null;

    const customerP = getJson<Customer>(
      "customers",
      `${this.urls.customers}/customers/${encodeURIComponent(order.customerId)}`,
      this.timeoutMs,
    );

    const [payment, shipment, customer] = await Promise.allSettled([paymentP, shipmentP, customerP]);
    const missing: string[] = [];
    const valueOf = <T>(result: PromiseSettledResult<T | null>, name: string): T | null => {
      if (result.status === "fulfilled") return result.value;
      missing.push(name);
      return null;
    };

    return {
      orderId: order.id,
      placedAt: order.placedAt,
      items: order.items,
      totalCents: order.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0),
      payment: valueOf(payment, "payments"),
      shipment: valueOf(shipment, "shipping"),
      customer: valueOf(customer, "customers"),
      missing,
    };
  }
}
```

Las consultas de colecciones son donde la composición se pone más difícil. Listar los pedidos recientes de un cliente con su estado de envío no debería llamar al servicio de Envíos una vez por pedido. Pídele al proveedor un lote y une por clave:

```typescript
export async function recentOrdersWithShipping(
  urls: { orders: string; shipping: string },
  customerId: string,
): Promise<(Order & { shipmentStatus: string | null })[]> {
  const orders =
    (await getJson<Order[]>("orders", `${urls.orders}/orders?customerId=${encodeURIComponent(customerId)}&limit=20`, 800)) ?? [];
  if (orders.length === 0) return [];

  const ids = orders.map((o) => encodeURIComponent(o.id)).join(",");
  let shipments: Shipment[] = [];
  try {
    shipments = (await getJson<Shipment[]>("shipping", `${urls.shipping}/shipments?orderIds=${ids}`, 800)) ?? [];
  } catch {
    // Optional data: show orders without shipping status rather than failing.
  }

  const byOrder = new Map(shipments.map((s) => [s.orderId, s.status]));
  return orders.map((o) => ({ ...o, shipmentStatus: byOrder.get(o.id) ?? null }));
}

// Usage in an HTTP handler
const composer = new OrderDetailsComposer({
  orders: "http://orders.internal",
  payments: "http://payments.internal",
  shipping: "http://shipping.internal",
  customers: "http://customers.internal",
});

export async function handleOrderDetails(orderId: string): Promise<{ status: number; body: unknown }> {
  try {
    const details = await composer.compose(orderId);
    return details ? { status: 200, body: details } : { status: 404, body: { error: "order not found" } };
  } catch (error) {
    if (error instanceof ProviderError) return { status: 503, body: { error: error.message } };
    throw error;
  }
}
```

Vale la pena copiar tres decisiones de este código. Los proveedores obligatorios y opcionales son explícitos, así que la respuesta se degrada en lugar de colapsar. El extremo por lotes (`?orderIds=...`) convierte lo que sería el problema de las consultas N+1 en dos llamadas. Y la lista `missing` le dice al cliente con honestidad lo que no obtuvo, así que la persona agente ve «estado de envío no disponible» en lugar de un campo vacío en silencio.

## Cuándo usarlo

- Un cliente necesita una vista de solo lectura que combine datos de los que son dueños de dos a cinco servicios, y cada pieza es una búsqueda pequeña por clave.
- Adoptaste la [Base de datos por servicio](../base-de-datos-por-servicio/) y necesitas consultas entre servicios sin compartir bases de datos.
- Necesitas la vista rápido y la consulta todavía no es lo bastante importante para justificar un modelo de lectura dedicado.
- Los datos deben estar al día: no puedes tolerar el retraso de replicación de una vista mantenida por separado.
- Distintos clientes necesitan distintas combinaciones, y una capa de [Backends para frontends](../backends-para-frontends/) puede hospedar un compositor por cliente.

## Cuándo no usarlo

- La consulta filtra u ordena por campos de los que son dueños distintos servicios («todos los clientes de nivel oro cuyo paquete va retrasado»). El compositor tendría que extraer conjuntos de datos grandes de cada proveedor y filtrar en memoria. Construye un modelo de lectura con la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) en su lugar.
- La unión involucra miles de filas por solicitud, o la paginación debe ser consistente entre proveedores.
- La consulta está en un camino crítico con un presupuesto de latencia apretado, y uno de los proveedores es lento con regularidad.
- La disponibilidad combinada de todos los proveedores obligatorios cae por debajo de lo que la pantalla debe dar.
- Te descubres escribiendo reglas de negocio (precios, elegibilidad) dentro del compositor. Esa lógica pertenece a un servicio que sea su dueño, no a una unión del lado de lectura.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Simple de construir y entender: llamadas simples y una unión en memoria | Ineficiente para conjuntos de datos grandes, filtros y ordenamientos entre proveedores |
| Respeta la propiedad de los datos de los servicios; sin base de datos compartida | La disponibilidad cae a medida que crece el número de proveedores obligatorios |
| Siempre lee datos al día de la fuente de verdad | La latencia es al menos la del proveedor obligatorio más lento |
| Esconde de los clientes las fronteras internas de los servicios | La vista combinada no es transaccionalmente consistente |
| Puede degradarse con elegancia cuando fallan los proveedores opcionales | El compositor puede volverse un cajón de sastre de lógica y acoplamiento |

La tensión central es la frescura y la simplicidad contra la eficiencia y la disponibilidad. La composición lee datos vivos de sus dueños, lo que mantiene honesto el diseño y barato de empezar. Sin embargo, cada proveedor que añades es otra llamada de red que puede ser lenta o estar caída, y cada filtro entre proveedores es un conjunto de datos que debes arrastrar por la red. Empieza con la composición para búsquedas por clave y aperturas pequeñas; pasa a una vista de CQRS cuando la consulta necesite filtrado entre servicios, alto volumen o una disponibilidad que los proveedores no pueden dar en conjunto.

## Notas de implementación

- **Paraleliza según el grafo de dependencias.** Dibuja qué llamadas necesitan datos de cuáles otras. Ejecuta todo lo que no tenga dependencias a la vez. Las bibliotecas reactivas o asíncronas facilitan esto, pero un simple `Promise.all` a menudo basta.
- **Dale a cada llamada su propio [Tiempo de espera](../tiempo-de-espera/)**, y un plazo general para la consulta. Envuelve a los proveedores inestables en un [Interruptor automático](../interruptor-automático/) para que un proveedor opcional caído no cueste nada en lugar de 800 milisegundos.
- **Clasifica a los proveedores como obligatorios u opcionales** y documéntalo. Las respuestas parciales necesitan un esquema que pueda decir «desconocido», no solo un `null` que la UI confunde con «ninguno».
- **Pídeles a los proveedores extremos por lotes.** Abrirse por fila es el error de rendimiento más común en los compositores.
- **Acepta la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) en la vista.** Un pago podría capturarse entre tu lectura del pedido y tu lectura del pago. Muestra marcas de tiempo donde importe.
- **Usa la caché con cuidado.** Guardar en caché las respuestas de los proveedores en el compositor ayuda, pero cada caché añade desactualización encima de la inconsistencia que ya tienes.
- **Traza la apertura.** Propaga un ID de correlación a cada proveedor para que una consulta compuesta lenta pueda desglosarse llamada por llamada.
- **La ubicación importa.** En una pasarela, la composición la comparten todos los clientes pero acopla la pasarela a cada consulta. En un BFF, se adapta a cada cliente. En un servicio de consultas dedicado, puede crecer hasta tener su propio dominio con sus propias pruebas.

## Usos conocidos

- La capa de API de Netflix históricamente componía llamadas a muchos servicios del backend por cada solicitud de un dispositivo, y su trabajo de federación con GraphQL continúa ese enfoque.
- Los servidores GraphQL y las pasarelas de federación, como Apollo Federation, son compositores de API de propósito general: los resolvers llaman a distintos servicios y el servidor monta una respuesta.
- La aplicación de ejemplo FTGO de Chris Richardson en *Microservices Patterns* implementa `findOrder()` como una composición sobre los servicios de Order, Kitchen, Delivery y Accounting.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): un hogar común para los compositores; la pasarela gestiona el enrutamiento y los asuntos del borde, y la composición es un trabajo que puede asumir.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): el nombre de Microsoft para la composición colocada específicamente en la pasarela, planteada como una forma de reducir lo conversador de los clientes.
- [Backends para frontends](../backends-para-frontends/): una pasarela por cliente donde viven los compositores específicos de cada cliente.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): la alternativa cuando la composición es demasiado lenta o tiene demasiada poca disponibilidad; mantén una vista precalculada en lugar de unir en el momento de leer.
- [Base de datos por servicio](../base-de-datos-por-servicio/): la división de los datos que hace necesaria la composición.
- [Dispersión-recolección](../dispersión-recolección/): el primo de mensajería. La dispersión-recolección difunde la misma solicitud a muchos destinatarios y agrega sus respuestas; la composición de API envía solicitudes distintas a distintos dueños y une los resultados.
- [Tiempo de espera](../tiempo-de-espera/) e [Interruptor automático](../interruptor-automático/): evitan que un proveedor lento atasque cada consulta compuesta.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, capítulo 7, «Implementing queries in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: API Composition», microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, «Pattern: Command Query Responsibility Segregation (CQRS)», microservices.io. <https://microservices.io/patterns/data/cqrs.html>
- Microsoft, «Gateway Aggregation pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, «Use API gateways in microservices», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Sam Newman, «Backends For Frontends», samnewman.io. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly, 2021.
- Gregor Hohpe y Bobby Woolf, «Scatter-Gather», *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/BroadcastAggregate.html>
- Apollo GraphQL, documentación de «Apollo Federation». <https://www.apollographql.com/docs/federation/>
