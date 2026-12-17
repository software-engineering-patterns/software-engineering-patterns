---
title: Agregación en la pasarela
slug: agregación-en-la-pasarela
category: cloud
kind: pattern
summary: Deja que una pasarela acepte una solicitud del cliente, la distribuya a varios servicios del backend y devuelva una sola respuesta combinada, para que los clientes dejen de pagar por muchos viajes de ida y vuelta.
aliases:
  - Pasarela de agregación
  - Agregación de APIs
  - Gateway Aggregation
  - Aggregation gateway
  - API aggregation
tags:
  - cloud
  - microservices
  - api-design
  - latency
related:
  - pasarela-de-api
  - composición-de-api
  - backends-para-frontends
  - enrutamiento-en-la-pasarela
  - descarga-en-la-pasarela
  - e-s-conversadora
  - dispersión-recolección
  - interruptor-automático
---
# Agregación en la pasarela

## Resumen

La agregación en la pasarela pone una pasarela entre los clientes y tus servicios del backend y permite que una solicitud del cliente dispare varias solicitudes al backend. La pasarela llama a los servicios, normalmente en paralelo, combina sus resultados y envía de vuelta una sola respuesta. Los clientes en redes lentas o de alta latencia hacen un viaje de ida y vuelta en lugar de cinco.

## También conocido como

Pasarela de agregación (aggregation gateway), agregación de APIs (API aggregation). Cuando la pasarela es una capa de API de propósito general que compone datos de varios servicios, el catálogo de Chris Richardson llama a la técnica [Composición de API](../composición-de-api/).

## Intención

Reducir el número de llamadas que debe hacer un cliente, y esconder la descomposición de grano fino del backend, agregando varias solicitudes al backend en una sola en una pasarela que está cerca de los servicios.

## Problema

Considera la pantalla de detalles del pedido en la app móvil de un minorista. Para mostrarla, la app necesita el pedido en sí del servicio de pedidos, el nombre y el nivel de fidelización del cliente del servicio de clientes, el seguimiento en vivo del servicio de envíos y los artículos de «también te podría gustar» del servicio de recomendaciones. Son cuatro llamadas HTTPS desde un teléfono.

Con una buena conexión Wi-Fi, la pantalla carga de forma aceptable. En una red móvil congestionada, cada [viaje de ida y vuelta](https://en.wikipedia.org/wiki/Round-trip_delay) cuesta entre 200 y 400 milisegundos, y la app tiene un número limitado de conexiones concurrentes con las que trabajar. Peor aún, algunas llamadas dependen unas de otras: la app no puede pedir el seguimiento hasta que leyó el ID del envío del pedido. La pantalla tarda dos segundos en pintarse, agota la batería y falla de formas confusas cuando una de las cuatro llamadas agota su tiempo de espera.

El equipo del backend también tiene un problema. Como la app conoce los cuatro servicios, cada vez que dividen, fusionan o renombran un servicio deben publicar una nueva versión de la app y esperar meses a que las personas usuarias actualicen. Las fronteras de los servicios se filtraron al cliente. Este es el antipatrón de la [E/S conversadora](../e-s-conversadora/) estirado a través de la internet pública.

## Contexto y fuerzas

- **La latencia de red entre el cliente y el centro de datos domina.** Las llamadas dentro del centro de datos tardan uno o dos milisegundos; las llamadas desde un teléfono tardan cientos.
- **Los microservicios son de grano fino a propósito.** No quieres fusionar servicios solo porque una pantalla necesita datos de cuatro de ellos.
- **Los clientes son difíciles de actualizar.** Las apps móviles, los dispositivos embebidos y las integraciones con socios cambian despacio, así que quieres que estén acoplados a un contrato estable, no a tu topología interna.
- **El fallo parcial es normal.** Con cuatro backends, la probabilidad de que al menos uno esté lento o caído en un momento dado es mucho más alta que para cualquiera por separado.
- **La pasarela no debe volverse un monolito.** Cada extremo de agregación es código que alguien posee; amontona suficientes en una pasarela compartida y habrás reconstruido el cuello de botella que dividiste.
- **La distribución amplifica la carga.** Una solicitud del cliente se vuelve varias solicitudes al backend, así que un pico de tráfico se multiplica.

## Solución

Agrega un extremo de agregación a una pasarela que se ejecuta cerca de los servicios del backend. El cliente llama a ese extremo una vez. La pasarela:

1. Autentica y analiza la solicitud.
2. Emite las llamadas al backend, en paralelo donde son independientes y en secuencia donde una necesita la salida de otra.
3. Aplica un tiempo de espera a cada llamada al backend y a toda la agregación.
4. Combina los resultados en una respuesta con la forma que necesita el cliente, quitando los campos que el cliente no necesita.
5. Decide qué hacer cuando una parte falla: hacer fallar toda la solicitud para las partes obligatorias, u omitir o poner valores por defecto en las partes opcionales e indicarlo en la respuesta.

Los participantes son:

- **Cliente**: hace una solicitud y recibe una respuesta.
- **Pasarela de agregación**: es dueña de la distribución, la combinación y la política de fallos de cada extremo.
- **Servicios del backend**: no saben de la agregación; exponen sus APIs normales.

La agregación en la pasarela trata de *combinar respuestas*. Decidir qué único backend recibe una solicitud es el [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/), y mover a la pasarela asuntos compartidos como TLS y la autenticación es la [Descarga en la pasarela](../descarga-en-la-pasarela/). Las pasarelas reales normalmente hacen las tres cosas, pero los patrones resuelven problemas distintos.

## Estructura

```mermaid
sequenceDiagram
    participant App as Mobile app
    participant GW as Aggregating gateway
    participant O as Order service
    participant Cu as Customer service
    participant Sh as Shipping service
    participant Re as Recommendation service
    App->>GW: GET /screens/order-details/ord_123
    GW->>O: GET /orders/ord_123
    O-->>GW: order (customerId, shipmentId)
    par independent calls
        GW->>Cu: GET /customers/{customerId}
        GW->>Sh: GET /shipments/{shipmentId}
        GW->>Re: GET /recommendations?order=ord_123
    end
    Cu-->>GW: customer
    Sh-->>GW: tracking
    Re--xGW: timeout
    GW-->>App: one combined response (recommendations omitted)
```

La pasarela primero obtiene el pedido, porque las otras llamadas necesitan IDs de él. Luego distribuye las tres llamadas independientes a la vez. El servicio de recomendaciones agota su tiempo de espera, así que la pasarela devuelve la pantalla sin recomendaciones y marca el hueco, en lugar de hacer fallar toda la respuesta. La app espera un viaje de ida y vuelta por la red lenta; las cuatro llamadas al backend ocurren por la red interna rápida.

## Ejemplo

Este manejador de agregación en TypeScript construye la pantalla de detalles del pedido. Las partes obligatorias hacen fallar la solicitud; las opcionales se degradan. Cada llamada al backend tiene su propio tiempo de espera, y toda la agregación tiene un plazo general.

```typescript
interface Order { id: string; customerId: string; shipmentId: string | null; totalCents: number; status: string }
interface Customer { id: string; displayName: string; loyaltyTier: "standard" | "gold" | "platinum" }
interface Tracking { carrier: string; status: string; estimatedDelivery: string | null }
interface Recommendation { sku: string; title: string; priceCents: number }

interface OrderDetailsScreen {
  order: Pick<Order, "id" | "status" | "totalCents">;
  customer: Pick<Customer, "displayName" | "loyaltyTier">;
  tracking: Tracking | null;
  recommendations: Recommendation[];
  degraded: string[]; // names of optional parts that could not be loaded
}

class UpstreamError extends Error {
  constructor(public readonly service: string, public readonly status: number) {
    super(`${service} responded ${status}`);
  }
}

async function getJson<T>(service: string, url: string, timeoutMs: number, deadline: AbortSignal): Promise<T> {
  const signal = AbortSignal.any([deadline, AbortSignal.timeout(timeoutMs)]);
  const response = await fetch(url, { signal, headers: { accept: "application/json" } });
  if (!response.ok) throw new UpstreamError(service, response.status);
  return (await response.json()) as T;
}

const services = {
  orders: "http://orders.internal",
  customers: "http://customers.internal",
  shipping: "http://shipping.internal",
  recommendations: "http://recommendations.internal",
} as const;

export async function orderDetailsScreen(orderId: string): Promise<OrderDetailsScreen> {
  const deadline = AbortSignal.timeout(1_500); // the whole screen must answer within 1.5 s

  // Step 1: mandatory, and the other calls depend on it.
  const order = await getJson<Order>("orders", `${services.orders}/orders/${encodeURIComponent(orderId)}`, 500, deadline);

  // Step 2: fan out the independent calls.
  const [customer, tracking, recommendations] = await Promise.allSettled([
    getJson<Customer>("customers", `${services.customers}/customers/${order.customerId}`, 400, deadline),
    order.shipmentId
      ? getJson<Tracking>("shipping", `${services.shipping}/shipments/${order.shipmentId}`, 400, deadline)
      : Promise.resolve(null),
    getJson<Recommendation[]>("recommendations", `${services.recommendations}/recommendations?order=${order.id}&limit=4`, 250, deadline),
  ]);

  // Customer is mandatory: without a name the screen is wrong, not just incomplete.
  if (customer.status === "rejected") throw customer.reason;

  const degraded: string[] = [];
  if (tracking.status === "rejected") degraded.push("tracking");
  if (recommendations.status === "rejected") degraded.push("recommendations");

  return {
    order: { id: order.id, status: order.status, totalCents: order.totalCents },
    customer: { displayName: customer.value.displayName, loyaltyTier: customer.value.loyaltyTier },
    tracking: tracking.status === "fulfilled" ? tracking.value : null,
    recommendations: recommendations.status === "fulfilled" ? recommendations.value : [],
    degraded,
  };
}
```

Y el extremo de la pasarela que lo expone:

```typescript
export async function handleOrderDetails(request: Request): Promise<Response> {
  const orderId = new URL(request.url).pathname.split("/").at(-1) ?? "";
  if (!/^ord_[a-z0-9]+$/.test(orderId)) return Response.json({ error: "invalid order id" }, { status: 400 });
  try {
    const screen = await orderDetailsScreen(orderId);
    return Response.json(screen, { headers: { "cache-control": "private, max-age=5" } });
  } catch (error) {
    if (error instanceof UpstreamError && error.status === 404) return Response.json({ error: "not found" }, { status: 404 });
    return Response.json({ error: "temporarily unavailable" }, { status: 503 });
  }
}
```

Fíjate en la clasificación explícita de cada parte como obligatoria u opcional. Esa decisión le pertenece al producto, no al framework de la pasarela, y escribirla por extremo es la mayor parte del trabajo. La lista `degraded` permite que la app muestre «seguimiento no disponible» en lugar de mostrar en silencio una caja vacía. `AbortSignal.any` requiere Node.js 20.3 o posterior.

## Cuándo usarlo

- Los clientes alcanzan tus servicios por redes de alta latencia o medidas (móvil, satelital, sitios remotos) y necesitan datos de varios servicios para mostrar una vista.
- Una acción de la persona usuaria requiere llamadas a varios servicios, y quieres que esas llamadas viajen por la red interna rápida en lugar de por la externa lenta.
- Quieres esconder de los clientes la descomposición de tus servicios para poder refactorizar los backends sin forzar publicaciones de los clientes.
- Distintos tipos de cliente necesitan distintas combinaciones de los mismos datos; combina la agregación con [Backends para frontends](../backends-para-frontends/) para que cada cliente tenga su propio agregador.
- Estás migrando desde un monolito y quieres mantener funcionando un extremo antiguo de grano grueso mientras los datos detrás de él se mueven a servicios separados.

## Cuándo no usarlo

- El cliente y los servicios ya están en el mismo centro de datos, así que los viajes de ida y vuelta son baratos y la agregación agrega un salto sin ahorrar nada.
- El cliente de verdad necesita solo un servicio por interacción. Enrútalo con el [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/).
- La operación combinada debe ser atómica entre servicios. Agregar lecturas está bien; agregar escrituras que deben tener éxito o fallar juntas pide una [Saga](../saga/), no una pasarela que espera lo mejor.
- La agregación necesita joins, ordenamientos o filtros pesados sobre conjuntos de datos grandes. Precalcúlala con una [Vista materializada](../vista-materializada/) en lugar de unir en el momento de la solicitud.
- Cuando un solo equipo de pasarela compartida sería dueño de cada agregación para cada cliente. Eso recrea un cuello de botella central; empuja la agregación a BFF por cliente o a los servicios dueños.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un viaje de ida y vuelta del cliente en lugar de muchos | La latencia de la pasarela es la de la llamada obligatoria más lenta más la sobrecarga |
| Las llamadas al backend corren por la red interna rápida, en paralelo | La distribución multiplica la carga del backend por solicitud del cliente |
| Los clientes se desacoplan de las fronteras de los servicios | El código de agregación está acoplado a los contratos de varios servicios |
| Un lugar central para la política de fallos parciales y la forma de las respuestas | Una capa de agregación compartida puede volverse un nuevo monolito |
| Cargas útiles más pequeñas y con la forma del cliente | Los errores se vuelven más difíciles de diagnosticar sin trazado distribuido |

La tensión central está entre la simplicidad del cliente y la responsabilidad de la pasarela. Cada agregación que agregas hace a los clientes más simples y rápidos, y cada una también mueve conocimiento sobre varios servicios a un componente que debe cambiar cada vez que cualquiera de ellos cambia. Mantén delgadas las agregaciones (llamar, combinar, dar forma), asígnale a cada una un dueño claro y resiste la tentación de poner ahí reglas de negocio. Cuando la lógica empieza a tomar decisiones sobre los pedidos en lugar de solo combinarlos, pertenece a un servicio.

## Notas de implementación

- **Paraleliza las llamadas independientes y secuencia solo las dependencias reales.** La latencia del extremo es la longitud de la cadena de dependencias más larga, así que mantén cortas las cadenas.
- **Dale a cada llamada al backend un tiempo de espera, más un plazo general.** Sin ellos, el servicio más lento fija la latencia de cada pantalla. Combínalo con un [Interruptor automático](../interruptor-automático/) por backend para que un servicio muerto se salte rápido.
- **Decide obligatorio contra opcional por campo.** Devuelve resultados parciales con un marcador explícito para las partes opcionales en lugar de hacer fallar todo.
- **Evita los reintentos dentro de un plazo apretado.** Un reintento de una llamada de 250 ms dentro de un presupuesto de 1,5 s es asumible una vez; los reintentos anidados entre capas se multiplican en una tormenta de reintentos.
- **Propaga el contexto de trazado.** Pasa los encabezados W3C Trace Context a cada backend para que una solicitud del cliente aparezca como una sola traza.
- **Usa la caché con cuidado.** Guarda en caché en la pasarela las partes estables (datos del catálogo, nivel del cliente); nunca guardes en caché una respuesta combinada que mezcla datos por persona usuaria bajo una clave compartida.
- **Considera GraphQL.** Un servidor GraphQL es un agregador generalizado donde el cliente describe la combinación. Cambia el código por extremo por el diseño del esquema y los controles del coste de las consultas.
- **Prueba las combinaciones de fallos.** Usa falsos que puedan ser lentos, fallar o devolver 404 de forma independiente, y verifica la respuesta para cada combinación de fallos.

## Usos conocidos

- Netflix rediseñó su API alrededor de adaptadores del lado del servidor que combinan muchas llamadas al backend en respuestas específicas por dispositivo, descrito por Daniel Jacobson en el Netflix Tech Blog.
- Spring Cloud Gateway, Kong y Azure API Management pueden hospedar lógica de agregación en filtros, plugins o políticas personalizados (la política `send-request` de Azure API Management emite llamadas extra al backend desde dentro de una solicitud).
- Los servidores GraphQL, incluidas las configuraciones federadas como Apollo Federation, funcionan como pasarelas de agregación sobre muchos servicios.
- Ocelot, una pasarela de API de código abierto para .NET, tiene una funcionalidad integrada de «aggregates» que fusiona las respuestas de varias rutas.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): el patrón más amplio de punto de entrada único; la agregación es una de sus responsabilidades.
- [Composición de API](../composición-de-api/): la misma idea planteada como una estrategia de consulta para microservicios, que puede ejecutarse en una pasarela o en un servicio.
- [Backends para frontends](../backends-para-frontends/): una pasarela de agregación por tipo de cliente, para que cada uno pueda dar forma a sus propias respuestas.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): envía una solicitud a un backend; la agregación la envía a varios y combina las respuestas.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): mueve los asuntos compartidos a la pasarela; a menudo se despliega en el mismo componente.
- [E/S conversadora](../e-s-conversadora/): el antipatrón que la agregación arregla en la frontera de la red.
- [Dispersión-recolección](../dispersión-recolección/): el patrón de mensajería para difundir una solicitud y combinar las respuestas, del cual la agregación es una forma síncrona.
- [Interruptor automático](../interruptor-automático/): protege al agregador de los backends lentos para que un fallo no detenga cada respuesta.

## Referencias y lecturas adicionales

- Microsoft, «Gateway Aggregation pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, «Backends for Frontends pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. El capítulo 8 trata la pasarela de API y la composición de API. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: API Composition», microservices.io. <https://microservices.io/patterns/data/api-composition.html>
- Chris Richardson, «Pattern: API Gateway / Backends for Frontends», microservices.io. <https://microservices.io/patterns/apigateway.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
- Sam Newman, «Pattern: Backends For Frontends», samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Daniel Jacobson, «Embracing the Differences: Inside the Netflix API Redesign», Netflix Tech Blog, 2012.
- Wikipedia, «API management». <https://en.wikipedia.org/wiki/API_management>
