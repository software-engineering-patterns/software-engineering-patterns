---
title: Pasarela de API
slug: pasarela-de-api
category: microservices
kind: pattern
summary: Pon un punto de entrada único frente a tus microservicios que enrute, componga y asegure las solicitudes de los clientes para que los clientes nunca hablen directamente con los servicios internos.
aliases:
  - Servicio de borde
  - Pasarela de borde
  - API Gateway
  - Edge Service
  - Edge Gateway
tags:
  - microservices
  - api
  - routing
  - security
  - distributed-systems
related:
  - enrutamiento-en-la-pasarela
  - agregación-en-la-pasarela
  - descarga-en-la-pasarela
  - backends-para-frontends
  - composición-de-api
  - descubrimiento-del-lado-del-servidor
  - limitación-de-tasa
  - fachada
---
# Pasarela de API

## Resumen

Una pasarela de API es un servidor que está entre los clientes externos y tus microservicios. Los clientes envían cada solicitud a la pasarela, que la autentica, la enruta al servicio correcto y a veces la distribuye a varios servicios y fusiona las respuestas. El panorama interno de servicios puede entonces cambiar libremente mientras la API pública se mantiene estable.

## También conocido como

Servicio de borde (Edge Service), pasarela de borde (Edge Gateway). El Azure Architecture Center de Microsoft divide las responsabilidades en tres patrones con nombre: [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/), [Agregación en la pasarela](../agregación-en-la-pasarela/) y [Descarga en la pasarela](../descarga-en-la-pasarela/).

## Intención

Darle a cada tipo de cliente un punto de entrada estable, de grano grueso y asegurado, y esconderle cómo está particionado el sistema en servicios, dónde se ejecutan esos servicios y qué protocolos hablan internamente.

## Problema

Una empresa de entrega de comida tiene una app móvil cuya pantalla de pedido muestra el estado del pedido, la ubicación del repartidor, los detalles del restaurante, los artículos con sus precios y los puntos de lealtad ganados. Detrás de escena son cinco servicios: Pedidos, Entregas, Restaurantes, Precios y Lealtad.

Si la app llama a cada servicio directamente, varias cosas salen mal a la vez. El teléfono hace cinco viajes de ida y vuelta por un enlace móvil lento, así que la pantalla tarda segundos en cargar. Cada servicio necesita una dirección pública, un certificado TLS y su propia copia de la validación de tokens y la limitación de tasa. La app deja fija en el código la descomposición de los servicios: cuando el equipo después fusiona Precios con Pedidos, cada copia instalada de la app se rompe, y las publicaciones en las tiendas de apps tardan días en llegar. Algunos servicios hablan [gRPC](https://en.wikipedia.org/wiki/GRPC) o consumen mensajes, lo que un navegador no puede llamar fácilmente. Y la superficie de ataque ahora es cada servicio interno en lugar de una sola puerta endurecida.

## Contexto y fuerzas

- **Servicios de grano fino, clientes de grano grueso.** Los servicios se dividen por capacidad de negocio; una pantalla necesita datos de muchos de ellos.
- **El coste de red difiere según el cliente.** Los viajes de ida y vuelta son baratos dentro de un centro de datos y caros por redes móviles.
- **Los clientes se actualizan despacio.** Las apps móviles y las integraciones de terceros no pueden cambiarse al mismo paso que la refactorización de los servicios.
- **Los asuntos transversales se repiten.** La autenticación, la terminación de TLS, la limitación de tasa, el registro de solicitudes y CORS (Cross-Origin Resource Sharing) de otro modo se volverían a implementar en cada servicio.
- **Los protocolos varían.** Los servicios internos pueden usar gRPC, mensajería o HTTP con convenciones solo internas.
- **Un componente central es un riesgo.** Todo aquello por lo que pasa cada solicitud puede volverse un cuello de botella, un punto único de fallo y un punto de estrangulamiento organizacional.

## Solución

Introduce un servicio de pasarela en el borde. Los clientes conocen solo la dirección de la pasarela. La pasarela realiza alguna combinación de tres trabajos:

- **Enrutamiento**: mapear una ruta externa, como `/api/orders/*`, a un servicio interno y reenviar la solicitud, un [proxy inverso](https://en.wikipedia.org/wiki/Reverse_proxy) en su forma más simple.
- **Composición**: atender una solicitud del cliente llamando a varios servicios, a menudo de forma concurrente, y montar una respuesta. Esto es la [Composición de API](../composición-de-api/) hospedada en el borde.
- **Descarga**: realizar el trabajo transversal una sola vez, antes de que la solicitud llegue a cualquier servicio: terminación de TLS, validación de un [Token de acceso](../token-de-acceso/), [Limitación de tasa](../limitación-de-tasa/), caché, compresión y registro de solicitudes.

La pasarela también traduce entre los protocolos públicos e internos, y a menudo encuentra las instancias de los servicios mediante el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/) o un [Registro de servicios](../registro-de-servicios/).

Cuando distintos clientes necesitan APIs muy distintas, ejecutas una pasarela por tipo de cliente en lugar de una pasarela compartida. Esa variante es [Backends para frontends](../backends-para-frontends/): un backend móvil, un backend web y una API pública para socios, cada uno a cargo del equipo que construye ese cliente.

Los participantes son:

- **Clientes**: navegadores, apps móviles, sistemas de socios.
- **Pasarela de API**: el punto de entrada único, que guarda la tabla de enrutamiento, los manejadores de composición y las políticas del borde.
- **Servicios del backend**: los microservicios que hacen el trabajo real, alcanzables solo desde dentro de la red.
- **Proveedor de identidad**: emite los tokens que valida la pasarela.
- **Registro de servicios o balanceador de carga**: le dice a la pasarela dónde están las instancias sanas.

## Estructura

```mermaid
flowchart LR
    M[Mobile app] --> GW
    W[Web app] --> GW
    P[Partner system] --> GW
    subgraph Edge
        GW[API gateway<br/>auth, rate limits, routing, composition]
    end
    subgraph Internal["Internal network"]
        O[Order service]
        D[Delivery service]
        R[Restaurant service]
        L[Loyalty service]
    end
    GW -->|/api/orders/*| O
    GW -->|/api/deliveries/*| D
    GW -->|"GET /api/order-details/:id (fan-out)"| O
    GW --> D
    GW --> R
    GW --> L
```

Las rutas simples se reenvían a un servicio. El extremo de detalles del pedido es una composición: la pasarela llama primero a Pedidos, luego a Entregas, Restaurantes y Fidelización en paralelo usando identificadores del pedido, y devuelve un documento. Cada solicitud pasa por las políticas del borde antes de que algo llegue a la red interna.

## Ejemplo

Esta pasarela usa los tipos web estándar `Request` y `Response` (disponibles en Node.js 18 y posteriores, Deno y Bun). Valida un token bearer una sola vez, aplica un límite de tasa por cliente, enruta las rutas simples y compone la pantalla de detalles del pedido con resultados parciales cuando fallan los servicios opcionales.

```typescript
type Handler = (req: Request, ctx: RequestContext) => Promise<Response>;

interface RequestContext {
  userId: string;
  requestId: string;
}

interface TokenVerifier {
  verify(token: string): Promise<{ sub: string } | null>;
}

interface RateLimiter {
  tryAcquire(key: string): boolean;
}

const SERVICES = {
  orders: "http://orders.internal:8080",
  deliveries: "http://deliveries.internal:8080",
  restaurants: "http://restaurants.internal:8080",
  loyalty: "http://loyalty.internal:8080",
} as const;

async function callService<T>(base: string, path: string, ctx: RequestContext, timeoutMs = 800): Promise<T> {
  const res = await fetch(base + path, {
    headers: { "x-user-id": ctx.userId, "x-request-id": ctx.requestId },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`${base}${path} returned ${res.status}`);
  return (await res.json()) as T;
}

// Plain routing: forward the request to one service, keeping method and body.
function forwardTo(base: string): Handler {
  return async (req, ctx) => {
    const url = new URL(req.url);
    const headers = new Headers(req.headers);
    headers.delete("authorization"); // services trust the gateway, not raw client tokens
    headers.set("x-user-id", ctx.userId);
    headers.set("x-request-id", ctx.requestId);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    return fetch(base + url.pathname.replace(/^\/api/, "") + url.search, {
      method: req.method,
      headers,
      body: hasBody ? await req.arrayBuffer() : undefined,
      signal: AbortSignal.timeout(2000),
    });
  };
}

interface Order { id: string; restaurantId: string; deliveryId: string; status: string; totalCents: number }

// Composition: one client call, four service calls, one response.
const orderDetails: Handler = async (req, ctx) => {
  const orderId = new URL(req.url).pathname.split("/").pop()!;
  const order = await callService<Order>(SERVICES.orders, `/orders/${orderId}`, ctx);

  const [delivery, restaurant, loyalty] = await Promise.allSettled([
    callService(SERVICES.deliveries, `/deliveries/${order.deliveryId}`, ctx),
    callService(SERVICES.restaurants, `/restaurants/${order.restaurantId}`, ctx),
    callService(SERVICES.loyalty, `/points?orderId=${orderId}`, ctx, 300),
  ]);

  const value = (r: PromiseSettledResult<unknown>) => (r.status === "fulfilled" ? r.value : null);
  return Response.json({
    order,
    delivery: value(delivery),
    restaurant: value(restaurant),
    loyalty: value(loyalty), // optional: the screen hides the badge when null
  });
};

const routes: Array<[RegExp, Handler]> = [
  [/^\/api\/order-details\/[\w-]+$/, orderDetails],
  [/^\/api\/orders(\/|$)/, forwardTo(SERVICES.orders)],
  [/^\/api\/deliveries(\/|$)/, forwardTo(SERVICES.deliveries)],
];

export function createGateway(tokens: TokenVerifier, limiter: RateLimiter) {
  return async (req: Request): Promise<Response> => {
    const requestId = req.headers.get("x-request-id") ?? crypto.randomUUID();
    const token = req.headers.get("authorization")?.replace(/^Bearer /, "");
    const claims = token ? await tokens.verify(token) : null;
    if (!claims) return new Response("Unauthorized", { status: 401 });
    if (!limiter.tryAcquire(claims.sub)) {
      return new Response("Too Many Requests", { status: 429, headers: { "retry-after": "1" } });
    }

    const path = new URL(req.url).pathname;
    const route = routes.find(([pattern]) => pattern.test(path));
    if (!route) return new Response("Not Found", { status: 404 });

    try {
      return await route[1](req, { userId: claims.sub, requestId });
    } catch (err) {
      console.error(JSON.stringify({ requestId, path, error: String(err) }));
      return new Response("Bad Gateway", { status: 502 });
    }
  };
}

// Usage (Node.js with a fetch-style server adapter, or Deno.serve / Bun.serve)
declare const verifier: TokenVerifier;
declare const limiter: RateLimiter;
const gateway = createGateway(verifier, limiter);
const res = await gateway(
  new Request("https://api.example.com/api/order-details/ord-981", {
    headers: { authorization: "Bearer eyJhbGciOi..." },
  }),
);
console.log(res.status, await res.json());
```

El pedido en sí es obligatorio, así que su fallo se vuelve un `502`. Los datos de entrega, restaurante y fidelización son útiles pero no esenciales, así que `Promise.allSettled` permite que la pantalla se muestre con lo que esté disponible, y la llamada de fidelización recibe un [Tiempo de espera](../tiempo-de-espera/) más apretado porque es la menos importante. Los servicios internos reciben un encabezado de confianza `x-user-id` en lugar del token en bruto, lo cual es común pero significa que la red interna no debe ser alcanzable desde fuera.

## Cuándo usarlo

- Los clientes externos de otro modo llamarían a muchos servicios de grano fino para mostrar una pantalla.
- Necesitas refactorizar las fronteras de los servicios sin romper las apps móviles ni las integraciones con socios.
- Varios servicios necesitan las mismas políticas del borde: autenticación, TLS, límites de tasa, CORS, registro de solicitudes.
- Los servicios internos usan protocolos que los clientes no pueden o no deberían hablar.
- Quieres un solo lugar para observar, versionar y documentar tu API pública.

## Cuándo no usarlo

- Tienes un monolito o un puñado de servicios detrás de un balanceador de carga; un proxy inverso con reglas de enrutamiento basta.
- El tráfico es de servicio a servicio dentro de tu red. Los asuntos este-oeste como el TLS mutuo y los reintentos pertenecen a una [Malla de servicios](../malla-de-servicios/) o a una biblioteca, no a una pasarela en el borde.
- Distintos clientes necesitan APIs muy distintas y un solo equipo terminaría siendo dueño de la lógica de composición de todos; usa [Backends para frontends](../backends-para-frontends/) en su lugar.
- Te tienta poner reglas de negocio, flujos de trabajo o propiedad de datos en la pasarela. Esa lógica pertenece a los servicios.
- Los presupuestos de latencia son tan apretados que un salto extra de red es inaceptable y los clientes son sistemas internos de confianza.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes ven una API estable, aislada de los cambios de descomposición | Otro componente que construir, desplegar, escalar y mantener con alta disponibilidad |
| Menos viajes de ida y vuelta para las pantallas conversadoras | Un salto extra de red en cada solicitud |
| Las políticas transversales se implementan una sola vez | Riesgo de un cuello de botella compartido que cada equipo debe cambiar |
| Superficie de ataque más pequeña; los servicios internos se mantienen privados | El código de composición puede crecer hasta ser una capa «inteligente» llena de lógica de negocio |
| Traducción de protocolos entre las APIs públicas y las internas | La gestión de fallos parciales en las composiciones es fácil de hacer mal |

La tensión central está entre la centralización y la autonomía. Poner los asuntos del borde en un solo lugar elimina la duplicación y protege a los clientes, pero cada equipo ahora depende del código, la configuración y el ciclo de publicación de la pasarela. Mantén delgada la pasarela: enrutamiento, políticas y composición simple. Cuando la pasarela se vuelve el lugar donde cada funcionalidad hace fila, divídela por tipo de cliente o por dominio.

## Notas de implementación

- **Prefiere la configuración para el enrutamiento y las políticas.** Productos como Kong, NGINX, Envoy, AWS API Gateway y Azure API Management gestionan de forma declarativa el enrutamiento, la autenticación y la limitación de tasa; escribe código solo para la composición.
- **Haz que la pasarela no bloquee.** Pasa la mayor parte de su tiempo esperando a los servicios posteriores. Un entorno de ejecución asíncrono y el pooling de conexiones importan más que la CPU en bruto.
- **Protege cada llamada posterior** con tiempos de espera, un [Interruptor automático](../interruptor-automático/) y una política clara para los resultados parciales.
- **Propaga el contexto.** Reenvía un ID de solicitud y los encabezados de trazado (por ejemplo, W3C Trace Context) para que puedas seguir una solicitud entre servicios.
- **Separa la autenticación en el borde de la autorización.** La pasarela revisa que un token sea válido; los servicios todavía deciden si esta persona usuaria puede hacerle esto a este recurso.
- **Versiona la API pública** en la pasarela, y mapea ahí las versiones antiguas a las nuevas APIs de los servicios, para que los servicios no carguen para siempre con extremos heredados.
- **Distingue la limitación de tasa del estrangulamiento.** La pasarela impone cuotas por cliente ([Limitación de tasa](../limitación-de-tasa/)); proteger un backend en apuros frenando a todos es el [Estrangulamiento](../estrangulamiento/).
- **Pruebas.** Haz pruebas de contrato de cada ruta contra los servicios que llama, y ejecuta pruebas de inyección de fallos donde un servicio posterior esté lento o caído.

## Usos conocidos

Netflix construyó su capa de API y después la pasarela Zuul para darles a muchos tipos de dispositivos un punto de entrada a sus servicios. Amazon API Gateway, Azure API Management, Apigee de Google Cloud, Kong, Tyk y Spring Cloud Gateway son productos de pasarela muy usados. Envoy se despliega comúnmente como un proxy en el borde, y Kubernetes estandariza el enrutamiento en el borde mediante la Gateway API.

## Patrones relacionados

- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/), [Agregación en la pasarela](../agregación-en-la-pasarela/), [Descarga en la pasarela](../descarga-en-la-pasarela/): las tres responsabilidades de una pasarela de API, descritas por separado.
- [Backends para frontends](../backends-para-frontends/): una pasarela por tipo de cliente, a cargo del equipo del cliente.
- [Composición de API](../composición-de-api/): la técnica de consulta que usa una pasarela para unir datos de varios servicios.
- [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): cómo la pasarela, actuando como enrutador, encuentra las instancias de los servicios.
- [Fachada](../fachada/): el ancestro a nivel de objetos; una pasarela es una fachada sobre un conjunto de servicios.
- [Malla de servicios](../malla-de-servicios/): gestiona el tráfico entre servicios (este-oeste), mientras que la pasarela gestiona el tráfico del cliente a los servicios (norte-sur).
- [Limitación de tasa](../limitación-de-tasa/) y [Token de acceso](../token-de-acceso/): políticas que típicamente se imponen en la pasarela.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulo 8, «External API patterns». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: API Gateway / Backends for Frontends», microservices.io. <https://microservices.io/patterns/apigateway.html>
- Microsoft, «API gateways», Azure Architecture Center, guía de diseño de microservicios. <https://learn.microsoft.com/en-us/azure/architecture/microservices/design/gateway>
- Microsoft, «Gateway Routing pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, «Gateway Aggregation pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-aggregation>
- Microsoft, «Gateway Offloading pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-offloading>
- Sam Newman, «Pattern: Backends For Frontends», samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Documentación de Kubernetes Gateway API. <https://gateway-api.sigs.k8s.io/>
