---
title: Backends para frontends
slug: backends-para-frontends
category: cloud
kind: pattern
summary: Dale a cada tipo de interfaz de usuario su propio backend del lado del servidor, a cargo del equipo que construye esa interfaz, para que cada cliente reciba una API con la forma de sus pantallas en lugar de un compromiso compartido por todos.
aliases:
  - BFF
  - Backend para el frontend
  - Backends for Frontends
  - Backend for Frontend
tags:
  - api
  - microservices
  - mobile
  - team-topology
related:
  - pasarela-de-api
  - agregación-en-la-pasarela
  - composición-de-api
  - fachada-remota
  - degradación-elegante
  - ley-de-conway
  - federación-de-esquemas
  - equipo-alineado-al-flujo
---
# Backends para frontends

## Resumen

Backends para frontends (BFF) pone un componente delgado del lado del servidor detrás de cada experiencia de usuario distinta: uno para la app móvil, uno para la app web, tal vez uno para las integraciones con socios. Cada BFF llama a los servicios posteriores compartidos, agrega y recorta sus datos y expone exactamente la API que necesita su cliente. El equipo que construye la interfaz de usuario normalmente también es dueño de su BFF, así que puede cambiar ambos lados de esa API juntos.

## También conocido como

BFF, backend para el frontend (backend for frontend). Phil Calçado acuñó el nombre para el enfoque que ayudó a construir en SoundCloud, y el artículo de Sam Newman de 2015 lo dio a conocer ampliamente.

## Intención

Permitir que cada tipo de cliente evolucione de forma rápida y eficiente dándole un backend dedicado que adapte los servicios posteriores a las necesidades de ese cliente, en lugar de forzar a todos los clientes a pasar por una API de propósito general que no le queda bien a ninguno.

## Problema

Una tienda en línea tiene una app web y una app móvil nativa. Ambas hablan con una API de propósito general que está frente a los servicios de pedidos, catálogo y envíos. La pantalla de «Mis pedidos» muestra los pedidos recientes con una miniatura, una estimación de entrega y un total.

El equipo web quiere datos ricos: artículos completos, imágenes grandes, historial de seguimiento, elegibilidad para devoluciones. La API devuelve todo eso. La app móvil necesita una fracción, pero recibe la misma carga útil de 180 KB para diez pedidos, por una conexión móvil, y luego hace una llamada separada por pedido para el seguimiento porque la API general no lo incluye. La pantalla tarda cuatro segundos en cargar en un tren.

El equipo móvil le pide al equipo de la API un extremo compacto. El equipo de la API también está atendiendo una solicitud del equipo web, una integración con un socio y un cambio de esquema del equipo de pedidos, y tiene que equilibrarlos todos. El cambio móvil llega tres sprints después, detrás de una bandera `?client=mobile` que ahora el equipo web tiene que conocer. A lo largo de un año, la API de propósito general se llena de banderas y casos especiales por cliente, y cada cambio necesita coordinación entre cuatro equipos. Newman describe exactamente esta deriva: un backend de API compartido acumula muchas responsabilidades, obtiene su propio equipo y se vuelve un cuello de botella entre los equipos de los clientes y los servicios de los que dependen.

## Contexto y fuerzas

- **Los clientes difieren.** El tamaño de pantalla, el ancho de banda, la batería, el estilo de interacción y la cadencia de publicación varían mucho entre la web, el móvil, las smart TV y los sistemas de socios.
- **Los clientes conversadores son lentos.** Varios viajes de ida y vuelta desde un teléfono por una red de alta latencia cuestan mucho más que las mismas llamadas dentro de un centro de datos.
- **Los equipos quieren autonomía.** Un equipo de UI que debe encolar cambios detrás de un equipo de API compartido publica despacio.
- **Los servicios posteriores deberían mantenerse genéricos.** Los servicios de dominio no deberían crecer con extremos por cliente.
- **La duplicación se cuela.** Varios BFF pueden repetir agregaciones y código cliente parecidos.
- **Cada backend nuevo cuesta.** Cada BFF es un servicio que construir, desplegar, asegurar y operar.

## Solución

Crea un backend por experiencia de usuario. Cada BFF:

- expone una API diseñada alrededor de las pantallas y las interacciones de su cliente,
- llama a los servicios posteriores en paralelo donde sea posible y agrega sus resultados,
- recorta, reorganiza y da formato a los datos para el cliente (tamaños de imagen, textos localizados, paginación),
- decide cómo degradarse cuando un servicio posterior está lento o caído,
- guarda los asuntos específicos del cliente, como la gestión de sesiones o el intercambio de tokens para ese cliente.

Los participantes son:

- **Aplicación cliente**: el front end web, móvil o de socios.
- **BFF**: la mitad del lado del servidor de ese cliente, dentro del perímetro de tu red.
- **Servicios posteriores**: servicios de dominio como pedidos, catálogo y envíos, que se mantienen agnósticos del cliente.
- **Equipo dueño**: idealmente el mismo equipo que construye el cliente, para que el BFF cambie al mismo paso que la UI.

¿Cuántos BFF? Una guía que Newman le atribuye a Stewart Gleadow es «una experiencia, un BFF». Si las apps de iOS y Android ofrecen la misma experiencia y un equipo construye ambas, pueden compartir un BFF. Si las experiencias divergen, o distintos equipos son dueños de ellas, los BFF separados mantienen a cada uno enfocado. La estructura de los equipos importa aquí, una consecuencia directa de la [Ley de Conway](../ley-de-conway/).

El BFF a menudo se confunde con sus vecinos. Una [Pasarela de API](../pasarela-de-api/) es un punto de entrada único para todos los clientes que gestiona el enrutamiento y los asuntos transversales; puedes ejecutar una pasarela por tipo de cliente, que es como Chris Richardson describe la variante BFF de la pasarela de API. La [Agregación en la pasarela](../agregación-en-la-pasarela/) y la [Composición de API](../composición-de-api/) describen el mecanismo de combinar varias llamadas en una, que un BFF usa; el rasgo que define al BFF es que está dedicado a un cliente y que su dueño es el equipo de ese cliente.

## Estructura

```mermaid
flowchart LR
    Web["Web app"] --> WebBFF["Web BFF"]
    Mobile["Mobile app (iOS and Android)"] --> MobBFF["Mobile BFF"]
    Partner["Partner integrations"] --> PartBFF["Partner BFF"]
    WebBFF --> Orders["Orders service"]
    WebBFF --> Catalog["Catalog service"]
    WebBFF --> Shipping["Shipping service"]
    MobBFF --> Orders
    MobBFF --> Catalog
    MobBFF --> Shipping
    PartBFF --> Orders
```

Cada cliente llama solo a su propio BFF. El BFF móvil convierte una solicitud de «Mis pedidos» en una llamada al servicio de pedidos seguida de llamadas en paralelo a catálogo y envíos, luego devuelve una lista compacta de tarjetas. El BFF web llama a los mismos servicios pero devuelve datos más ricos. El BFF de socios expone un subconjunto estable y versionado para terceros. Los servicios posteriores no saben qué cliente está detrás de una solicitud.

## Ejemplo

El BFF móvil de abajo atiende la pantalla de «Mis pedidos». Los pedidos son obligatorios; las miniaturas y el seguimiento son opcionales y se degradan con elegancia, así que un servicio de envíos lento le cuesta a la persona usuaria una línea de seguimiento, no toda la pantalla. Los precios se formatean en el servidor en el idioma y región de la persona usuaria, y las URLs de las imágenes son del tamaño de miniatura que de verdad muestra la app.

```typescript
// mobile-bff/my-orders.ts
interface OrderLine { sku: string; quantity: number }
interface Order {
  id: string;
  status: "placed" | "packed" | "shipped" | "delivered" | "canceled";
  lines: OrderLine[];
  totalCents: number;
  currency: string;
  shipmentId?: string;
}
interface CatalogItem { sku: string; images: { size: "thumb" | "medium" | "large"; url: string }[] }
interface Shipment { id: string; carrier: string; estimatedDelivery?: string; latestEvent?: string }

export interface Downstream {
  listRecentOrders(customerId: string, limit: number, signal: AbortSignal): Promise<Order[]>;
  getCatalogItems(skus: string[], signal: AbortSignal): Promise<CatalogItem[]>;
  getShipments(ids: string[], signal: AbortSignal): Promise<Shipment[]>;
}

// Exactly what one card on the mobile screen shows.
export interface MobileOrderCard {
  orderId: string;
  headline: string;
  total: string;
  itemCount: number;
  thumbnails: string[];
  tracking: { carrier: string; latest: string } | null;
}

export interface MyOrdersResponse {
  cards: MobileOrderCard[];
  degraded: ("thumbnails" | "tracking")[];
}

function headlineFor(order: Order, shipment: Shipment | undefined, locale: string): string {
  if (order.status === "delivered") return "Delivered";
  if (order.status === "canceled") return "Canceled";
  if (shipment?.estimatedDelivery) {
    const day = new Intl.DateTimeFormat(locale, { weekday: "short", month: "short", day: "numeric" });
    return `Arrives ${day.format(new Date(shipment.estimatedDelivery))}`;
  }
  return order.status === "shipped" ? "On its way" : "Preparing your order";
}

export async function getMyOrders(customerId: string, locale: string, downstream: Downstream): Promise<MyOrdersResponse> {
  const orders = await downstream.listRecentOrders(customerId, 10, AbortSignal.timeout(800));

  const skus = [...new Set(orders.flatMap((o) => o.lines.slice(0, 3).map((l) => l.sku)))];
  const shipmentIds = orders.flatMap((o) => (o.shipmentId ? [o.shipmentId] : []));

  const [catalog, shipping] = await Promise.allSettled([
    skus.length ? downstream.getCatalogItems(skus, AbortSignal.timeout(400)) : Promise.resolve([]),
    shipmentIds.length ? downstream.getShipments(shipmentIds, AbortSignal.timeout(400)) : Promise.resolve([]),
  ]);

  const degraded: MyOrdersResponse["degraded"] = [];
  if (catalog.status === "rejected") degraded.push("thumbnails");
  if (shipping.status === "rejected") degraded.push("tracking");

  const thumbBySku = new Map(
    (catalog.status === "fulfilled" ? catalog.value : []).map((item) => [
      item.sku,
      item.images.find((image) => image.size === "thumb")?.url,
    ]),
  );
  const shipmentById = new Map((shipping.status === "fulfilled" ? shipping.value : []).map((s) => [s.id, s]));

  const cards = orders.map((order): MobileOrderCard => {
    const shipment = order.shipmentId ? shipmentById.get(order.shipmentId) : undefined;
    return {
      orderId: order.id,
      headline: headlineFor(order, shipment, locale),
      total: new Intl.NumberFormat(locale, { style: "currency", currency: order.currency }).format(order.totalCents / 100),
      itemCount: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      thumbnails: order.lines
        .slice(0, 3)
        .map((line) => thumbBySku.get(line.sku))
        .filter((url): url is string => url !== undefined),
      tracking: shipment?.latestEvent ? { carrier: shipment.carrier, latest: shipment.latestEvent } : null,
    };
  });

  return { cards, degraded };
}
```

El manejador HTTP es delgado. La autenticación se gestionó en el borde, así que el BFF lee el ID de cliente verificado de un encabezado de confianza, y les dice a las cachés que esta respuesta es privada y de vida corta.

```typescript
// mobile-bff/routes.ts
export async function handleMyOrders(request: Request, downstream: Downstream): Promise<Response> {
  const customerId = request.headers.get("x-verified-customer-id");
  if (!customerId) return new Response(null, { status: 401 });
  const locale = request.headers.get("accept-language")?.split(",")[0] ?? "en-US";

  try {
    const body = await getMyOrders(customerId, locale, downstream);
    return Response.json(body, { headers: { "cache-control": "private, max-age=30" } });
  } catch {
    // Orders are required for this screen; without them there is nothing useful to show.
    return Response.json({ title: "Orders are temporarily unavailable" }, { status: 503, headers: { "retry-after": "5" } });
  }
}
```

La app móvil hace una solicitud y muestra las tarjetas. Si `degraded` contiene `"tracking"`, oculta la fila de seguimiento en lugar de mostrar un error. El BFF web, a cargo del equipo web, expone un extremo distinto que devuelve los artículos completos y la línea de tiempo del seguimiento. Ningún equipo espera al otro.

## Cuándo usarlo

- Los clientes difieren de forma significativa en los datos que necesitan, la forma en que los quieren o las condiciones de red en que trabajan.
- Los clientes móviles o embebidos de otro modo harían muchos viajes de ida y vuelta para montar una pantalla.
- Una API compartida de propósito general se volvió un cuello de botella de coordinación entre los equipos de los clientes.
- Distintos equipos son dueños de distintos clientes, y quieres que cada uno publique sin negociar con los demás.
- Necesitas un lugar dentro de tu perímetro para los asuntos específicos del cliente, como la gestión de tokens para las single-page apps, el renderizado del lado del servidor o el formato de las respuestas.

## Cuándo no usarlo

- Tienes un cliente, o varios clientes con necesidades casi idénticas. Una API es más simple.
- Los servicios posteriores ya exponen APIs de grano grueso y amigables para los clientes, así que el BFF sería un simple paso.
- No puedes asignar a alguien como dueño. Un BFF sin un equipo dueño claro se vuelve el cuello de botella compartido del que intentabas escapar.
- Una sola capa de consultas flexible como [GraphQL](https://en.wikipedia.org/wiki/GraphQL) ya permite que cada cliente pida exactamente lo que necesita, y tus equipos están cómodos con ese modelo (consulta [Federación de esquemas](../federación-de-esquemas/)).
- Los presupuestos de latencia no pueden absorber un salto de red extra, y los clientes pueden llamar directamente a servicios bien diseñados.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada cliente recibe una API con la forma de sus pantallas y su red | Más servicios que construir, desplegar, supervisar y asegurar |
| Menos viajes de ida y vuelta y cargas útiles más pequeñas para los clientes con restricciones | La agregación y el código cliente se duplican entre los BFF |
| Los equipos de los clientes cambian la UI y el backend juntos, sin hacer fila | Otro salto de red entre el cliente y los servicios |
| Los servicios de dominio se mantienen genéricos y libres de banderas por cliente | Riesgo de que la lógica de negocio se filtre a los BFF |
| La gestión de fallos y la degradación se ajustan por cliente | Necesita una propiedad clara por parte de un equipo para mantenerse enfocado |

La tensión central está entre la autonomía y la duplicación. Los BFF separados permiten que cada equipo avance de forma independiente y mantienen estrecha cada API, al precio de tener código parecido en varios lugares. Newman es explícito en que tolera la duplicación entre servicios con más facilidad que la duplicación dentro de uno, porque extraer el código compartido crea acoplamiento. Mantén delgados los BFF: componen y dan forma, y las reglas de negocio se quedan en los servicios de dominio. Cuando la misma agregación aparezca en un tercer BFF, considera empujarla a un servicio posterior.

## Notas de implementación

- **Mantén fuera la lógica de dominio.** Un BFF decide qué mostrar, no si un pedido puede cancelarse. Pon las reglas en el servicio que es dueño de ellas.
- **Paraleliza y fija presupuestos.** Emite las llamadas posteriores independientes de forma concurrente, dale a cada una un [Tiempo de espera](../tiempo-de-espera/) y decide cuáles son obligatorias.
- **Diseña para las respuestas parciales.** Devuelve lo que tienes y dile al cliente qué falta, como con la lista `degraded` de arriba, para que pueda mostrarse en consecuencia ([Degradación elegante](../degradación-elegante/)).
- **Comparte la infraestructura, no las funcionalidades.** Usa una plantilla de servicio común para la plomería de registro, trazado y autenticación; evita una biblioteca compartida de lógica específica de pantallas.
- **Pon al frente los asuntos transversales del borde.** TLS, la limitación de tasa y la validación de tokens pueden vivir en una pasarela de API frente a los BFF (consulta [Descarga en la pasarela](../descarga-en-la-pasarela/)).
- **Versiona junto con el cliente.** Las apps móviles se quedan instaladas durante meses; un BFF debe admitir varias versiones de la app a la vez.

## Usos conocidos

- SoundCloud, donde Phil Calçado y sus colegas introdujeron los BFF durante su alejamiento de un monolito; el artículo de Calçado de 2015 lo describe.
- REA Group, donde Newman describe el modelo más estricto de un BFF por plataforma móvil.
- Netflix adaptó su API por familia de dispositivos con código adaptador específico del cliente ejecutándose en el servidor, un pariente temprano del patrón descrito en su blog de ingeniería.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): un punto de entrada único para todos los clientes; un BFF es un backend específico de un cliente, a veces implementado como una pasarela por tipo de cliente.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): la técnica de agregación de la que depende un BFF.
- [Composición de API](../composición-de-api/): componer datos de varios servicios para una consulta, lo que los BFF a menudo realizan.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): saca los asuntos compartidos del borde de los BFF y los lleva a una pasarela común.
- [Fachada remota](../fachada-remota/): una interfaz de grano grueso sobre objetos de grano fino para reducir los viajes de ida y vuelta, el ancestro de la idea dentro de la aplicación.
- [Degradación elegante](../degradación-elegante/): cómo un BFF mantiene útil una pantalla cuando fallan las dependencias opcionales.
- [Federación de esquemas](../federación-de-esquemas/): una alternativa con GraphQL donde los clientes consultan un esquema unificado en lugar de backends dedicados.
- [Ley de Conway](../ley-de-conway/): explica por qué las fronteras de los BFF tienden a seguir las fronteras de los equipos.

## Referencias y lecturas adicionales

- Sam Newman, «Pattern: Backends For Frontends», samnewman.io, 2015. <https://samnewman.io/patterns/architectural/bff/>
- Phil Calçado, «The Back-end for Front-end Pattern (BFF)», philcalcado.com, 2015. <https://philcalcado.com/2015/09/18/the_back_end_for_front_end_pattern_bff.html>
- Sam Newman, *Building Microservices: Designing Fine-Grained Systems*, 2.ª edición, O'Reilly Media, 2021.
- Microsoft, «Backends for Frontends pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/backends-for-frontends>
- Chris Richardson, «Pattern: API Gateway / Backends for Frontends», microservices.io. <https://microservices.io/patterns/apigateway.html>
- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Remote Facade».
