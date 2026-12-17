---
title: HATEOAS
slug: hateoas
category: api-design
kind: pattern
summary: Incluye en cada respuesta de la API enlaces a las siguientes acciones que se permiten en ese momento, para que los clientes naveguen y cambien de estado siguiendo los enlaces que da el servidor en lugar de construir ellos mismos las URLs y las reglas.
aliases:
  - Hipermedia como motor del estado de la aplicación
  - API de hipermedia
  - Controles de hipermedia
  - HATEOAS
  - Hypermedia as the Engine of Application State
  - Hypermedia API
  - Hypermedia controls
tags:
  - rest
  - hypermedia
  - http
  - api
related:
  - diseño-orientado-a-recursos
  - paginación
  - negociación-de-contenido
  - versionado-de-api
  - lector-tolerante
  - operación-de-larga-duración
  - máquina-de-estados-finitos
---
# HATEOAS

## Resumen

HATEOAS (Hypermedia as the Engine of Application State, hipermedia como motor del estado de la aplicación) significa que una respuesta de la API le dice al cliente qué puede hacer después, en forma de enlaces y formularios, y que el cliente actúa siguiéndolos. El cliente conoce un solo punto de entrada y un conjunto de nombres de relaciones de enlace; el servidor decide qué transiciones están disponibles y dónde viven. La estructura de las URLs y muchas reglas del flujo de trabajo salen del código del cliente y pasan al servidor.

## También conocido como

Hipermedia como motor del estado de la aplicación; API de hipermedia; controles de hipermedia. Corresponde al nivel 3 del Modelo de madurez de Richardson, que el texto de Martin Fowler llama «Hypermedia Controls».

## Intención

Desacoplar a los clientes de la distribución de URLs del servidor y de sus reglas de transición de estado entregando las transiciones disponibles dentro de cada representación, para que el servidor pueda evolucionar los flujos de trabajo y las direcciones sin romper a los clientes.

## Problema

La API de pedidos de una tienda en línea tiene una docena de reglas sobre lo que le puede pasar a un pedido. Un borrador se puede editar, enviar o borrar. Un pedido enviado se puede pagar o cancelar. Un pedido pagado se puede cancelar solo dentro de los primeros 30 minutos, y nunca una vez que se envió. Los pedidos por encima de un límite de crédito necesitan primero un paso de aprobación.

La aplicación web, la aplicación de iOS, la aplicación de Android y dos integraciones de socios duplican todas esas reglas para decidir qué botones mostrar y qué URLs llamar. Cuando el negocio añade «los pedidos de más de 5000 euros necesitan una segunda aprobación», cinco equipos cambian su código, dos de ellos lo hacen ligeramente mal, y durante unas semanas la aplicación de Android muestra un botón «Pagar» que devuelve `409 Conflict` cuando se pulsa. Mientras tanto, el equipo de backend quiere separar los pagos en un servicio aparte con su propio nombre de host, y no puede, porque cada cliente tiene `/orders/{id}/payment` codificado a mano.

Los clientes están acoplados a dos cosas que no deberían poseer: el espacio de direcciones del servidor y la máquina de estados del servidor.

## Contexto y fuerzas

- **Los flujos de trabajo cambian con más frecuencia de lo que salen versiones de los clientes.** Las aplicaciones móviles en particular se quedan instaladas durante años en versiones antiguas.
- **Las reglas de negocio pertenecen al servidor.** Los clientes que las reimplementan se desincronizan.
- **La distribución de las URLs es un detalle de implementación.** Mover una capacidad a otro servicio, host o ruta no debería requerir una nueva versión del cliente.
- **Los clientes todavía necesitan entender el significado.** Un enlace no sirve de nada a menos que el cliente sepa qué significa «pagar» o «cancelar»; la hipermedia mueve las direcciones y la disponibilidad, no la semántica.
- **El tamaño de las respuestas y la cantidad de llamadas importan.** Los enlaces añaden bytes, y seguirlos añade viajes de ida y vuelta.
- **Las herramientas esperan endpoints fijos.** Los generadores de código y la documentación de las APIs normalmente describen un árbol estático de URLs, que encaja mal con los enlaces descubiertos.

## Solución

Haz que cada representación lleve controles de hipermedia: enlaces (y, donde sea útil, formularios que describen el método y los campos) anotados con un tipo de relación de enlace. El servidor incluye un control solo cuando esa transición está permitida en ese momento para quien llama. Los clientes empiezan desde un punto de entrada bien conocido, buscan los controles por nombre de relación y los siguen.

Los participantes son:

- **Punto de entrada**: la única URL con la que se configura el cliente, que a menudo devuelve enlaces a las colecciones de nivel superior.
- **Representación**: el estado del recurso más sus controles de hipermedia, en un tipo de medio que define cómo se expresan los enlaces (por ejemplo HAL, JSON:API, Siren o JSON simple con un objeto `links` documentado).
- **Relación de enlace**: el nombre que le da significado a un enlace, como `self`, `next`, `payment` o `cancel`. Las relaciones estándar las registra la IANA según el [RFC 8288](https://www.rfc-editor.org/rfc/rfc8288); las específicas del dominio las documenta la API o se expresan como URIs.
- **Constructor de enlaces del lado del servidor**: el componente que inspecciona el estado y los permisos y decide qué controles emitir.
- **Cliente de hipermedia**: código que navega por nombre de relación y trata las URLs como opacas.

Esta es la restricción que Roy Fielding nombró en su tesis como parte de la interfaz uniforme de [REST](https://en.wikipedia.org/wiki/REST), y en una entrada de blog de 2008 argumentó que una API que no la sigue no debería llamarse RESTful. En la práctica se construye sobre el [Diseño orientado a recursos](../diseño-orientado-a-recursos/): los recursos te dan cosas a las cuales enlazar, y HATEOAS les dice a los clientes qué enlaces están vivos en este momento.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Draft: follow "orders" then POST
    Draft --> Submitted: follow "submit"
    Draft --> [*]: follow "delete"
    Submitted --> AwaitingApproval: follow "pay" (over credit limit)
    Submitted --> Paid: follow "pay"
    AwaitingApproval --> Paid: follow "approve"
    Submitted --> Canceled: follow "cancel"
    Paid --> Canceled: follow "cancel" (within 30 minutes)
    Paid --> Shipped
```

El diagrama es la [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) del pedido, y cada flecha con la etiqueta «follow» es un enlace que el servidor emite solo mientras esa transición es legal. Un cliente que dibuja un pedido muestra un botón «Cancelar» si y solo si hay un enlace `cancel`. Cuando se cierra la ventana de 30 minutos, el enlace desaparece de la siguiente respuesta, y todos los clientes dejan de ofrecer la acción sin saber por qué. Es la idea de [hipermedia](https://en.wikipedia.org/wiki/Hypermedia) detrás de la web, aplicada a clientes que son máquinas: un navegador tampoco conoce el esquema de URLs de un sitio; sigue los enlaces de la página.

## Ejemplo

El lado del servidor construye los enlaces a partir del estado del pedido y de los permisos de quien llama. La representación sigue las convenciones de HAL (`_links` indexado por relación), extendidas con una pista `method` para que los clientes no adivinen.

```typescript
type OrderStatus = "DRAFT" | "SUBMITTED" | "AWAITING_APPROVAL" | "PAID" | "SHIPPED" | "CANCELED";

interface Link {
  href: string;
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  title?: string;
}

interface OrderRecord {
  id: string;
  status: OrderStatus;
  totalCents: number;
  currency: string;
  paidAt?: Date;
}

interface Caller {
  customerId: string;
  canApprove: boolean;
  creditLimitCents: number;
}

interface OrderRepresentation {
  id: string;
  status: OrderStatus;
  total: { amountCents: number; currency: string };
  _links: Record<string, Link>;
}

const CANCEL_WINDOW_MS = 30 * 60 * 1000;

export function representOrder(order: OrderRecord, caller: Caller, baseUrl: string, now = new Date()): OrderRepresentation {
  const self = `${baseUrl}/orders/${order.id}`;
  const links: Record<string, Link> = { self: { href: self } };

  switch (order.status) {
    case "DRAFT":
      links.edit = { href: self, method: "PATCH" };
      links.submit = { href: `${self}/submission`, method: "POST" };
      links.delete = { href: self, method: "DELETE" };
      break;
    case "SUBMITTED":
      // Payments live in another service; clients never see the difference.
      links.pay = { href: `https://payments.example.com/intents?order=${order.id}`, method: "POST", title: "Pay for this order" };
      links.cancel = { href: `${self}/cancellation`, method: "POST" };
      break;
    case "AWAITING_APPROVAL":
      if (caller.canApprove) links.approve = { href: `${self}/approval`, method: "POST" };
      break;
    case "PAID":
      if (order.paidAt && now.getTime() - order.paidAt.getTime() < CANCEL_WINDOW_MS) {
        links.cancel = { href: `${self}/cancellation`, method: "POST" };
      }
      links.receipt = { href: `${self}/receipt` };
      break;
    case "SHIPPED":
      links.tracking = { href: `${self}/shipment` };
      break;
    case "CANCELED":
      break;
  }

  return {
    id: order.id,
    status: order.status,
    total: { amountCents: order.totalCents, currency: order.currency },
    _links: links,
  };
}
```

Una respuesta para un pedido recién enviado tiene este aspecto:

```json
{
  "id": "o-7781",
  "status": "SUBMITTED",
  "total": { "amountCents": 48900, "currency": "EUR" },
  "_links": {
    "self": { "href": "https://shop.example.com/api/orders/o-7781" },
    "pay": { "href": "https://payments.example.com/intents?order=o-7781", "method": "POST", "title": "Pay for this order" },
    "cancel": { "href": "https://shop.example.com/api/orders/o-7781/cancellation", "method": "POST" }
  }
}
```

El cliente empieza desde un punto de entrada y navega por nombre de relación. Nunca concatena una ruta.

```typescript
interface Resource {
  _links: Record<string, Link>;
}

export class LinkNotAvailableError extends Error {
  constructor(public readonly rel: string) {
    super(`Transition "${rel}" is not available on this resource`);
    this.name = "LinkNotAvailableError";
  }
}

export class HypermediaClient {
  constructor(private readonly entryPoint: string, private readonly token: string) {}

  async root<T extends Resource>(): Promise<T> {
    return this.request<T>({ href: this.entryPoint });
  }

  can(resource: Resource, rel: string): boolean {
    return rel in resource._links;
  }

  async follow<T extends Resource>(resource: Resource, rel: string, body?: unknown): Promise<T> {
    const link = resource._links[rel];
    if (!link) throw new LinkNotAvailableError(rel);
    return this.request<T>(link, body);
  }

  private async request<T>(link: Link, body?: unknown): Promise<T> {
    const response = await fetch(link.href, {
      method: link.method ?? "GET",
      headers: {
        accept: "application/hal+json",
        authorization: `Bearer ${this.token}`,
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${link.method ?? "GET"} ${link.href} failed: ${response.status}`);
    return (await response.json()) as T;
  }
}

// Usage: render actions from links, then follow one.
const client = new HypermediaClient("https://shop.example.com/api", "token-from-login");
const home = await client.root<Resource>();
const draft = await client.follow<OrderRepresentation>(home, "orders", { items: [{ sku: "LAMP-3", quantity: 1 }] });
const submitted = await client.follow<OrderRepresentation>(draft, "submit");

const actions = ["pay", "cancel", "approve"].filter((rel) => client.can(submitted, rel));
console.log(`Show buttons: ${actions.join(", ")}`); // "pay, cancel"

if (client.can(submitted, "pay")) {
  await client.follow(submitted, "pay", { method: "card", cardToken: "tok_visa_4242" });
}
```

Cuando el negocio añade la regla de la segunda aprobación, solo cambia `representOrder`. Cuando los pagos se mudan a su propio host, solo cambia el `href`. Los clientes siguen funcionando porque dependen de los nombres de relación (`pay`, `cancel`) y de que la ausencia de un enlace significa «ahora no».

## Cuándo usarlo

- Varios clientes con versiones independientes (aplicaciones móviles, integraciones de socios) comparten un flujo de trabajo cuyas reglas cambian.
- Quieres reubicar capacidades entre servicios o hosts sin coordinar nuevas versiones de los clientes.
- La interfaz debe reflejar con precisión los permisos y el estado del lado del servidor, mostrando solo las acciones que van a tener éxito.
- La API es pública y de larga vida, y quieres limitar lo que los clientes pueden suponer sobre la estructura de las URLs.
- Las colecciones están paginadas y quieres que los clientes sigan los enlaces `next` y `prev` en lugar de calcular desplazamientos.

## Cuándo no usarlo

- Un mismo equipo es dueño del servidor y de su único cliente, que se despliegan juntos. El código compartido o un contrato tipado dan la misma seguridad con menos ceremonia.
- Llamadas de máquina a máquina de alto volumen donde cada byte y cada viaje de ida y vuelta cuentan, y el flujo de trabajo es fijo.
- Los clientes se generan a partir de una descripción OpenAPI y los equipos esperan un árbol estático de URLs; una hipermedia parcial que nadie sigue solo añade ruido.
- La interacción es una sola operación sin flujo de trabajo (consultar un tipo de cambio, validar una dirección).
- No puedes comprometerte con nombres de relación estables y documentados. La hipermedia con nombres de relación improvisados solo mueve el acoplamiento de las rutas a las cadenas.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las URLs pueden cambiar sin romper a los clientes | Respuestas más grandes y trabajo extra para construir los enlaces en cada respuesta |
| Las reglas del flujo de trabajo viven en un solo lugar, el servidor | Los clientes siguen necesitando conocer por fuera de banda el significado de las relaciones |
| Los clientes muestran solo las acciones que van a tener éxito | Navegar enlace por enlace puede añadir viajes de ida y vuelta |
| Fomenta máquinas de estados explícitas y documentadas | Pocas bibliotecas cliente y generadores de código lo admiten bien |
| La paginación, los recursos relacionados y las acciones comparten un solo mecanismo | Es fácil hacerlo a medias: hay enlaces, pero los clientes los ignoran |

La tensión central está entre la libertad del servidor y la simplicidad del cliente. La hipermedia deja que el servidor evolucione las URLs y las reglas con libertad, pero solo si los clientes de verdad navegan por enlaces y toleran enlaces nuevos o ausentes. Muchos equipos añaden `_links` a las respuestas y después ven cómo los clientes codifican las rutas a mano de todos modos, y se quedan con el coste sin el beneficio. Decide qué acoplamiento necesitas más quitar. Si son las reglas del flujo de trabajo, emite enlaces de acción y haz que «el enlace está presente» sea la forma documentada de saber que una acción está permitida. Si es la distribución de las URLs, exige que los clientes empiecen desde el punto de entrada y hazlo cumplir cambiando de vez en cuando, en un entorno de pruebas, las URLs que no son el punto de entrada.

## Notas de implementación

- **Elige un tipo de medio y apégate a él.** HAL es simple y se entiende ampliamente; JSON:API, Siren y Collection+JSON añaden formularios o controles más ricos. Anúncialo mediante el `Content-Type` y admítelo mediante la [Negociación de contenido](../negociación-de-contenido/).
- **Prefiere los nombres de relación registrados.** Usa `self`, `next`, `prev`, `edit` y `collection` del registro de la IANA, y documenta los personalizados en un solo lugar.
- **La ausencia es una señal.** Documenta que un enlace que falta significa que la transición no está disponible. Así los clientes pueden ocultar un botón en lugar de gestionar un `409`.
- **Mantén al servidor como la autoridad.** Los enlaces son una pista para el cliente, no una frontera de seguridad. Valida de nuevo cada transición cuando llegue la petición; el estado puede haber cambiado desde que se emitió el enlace.
- **Usa enlaces para paginar.** Los encabezados HTTP `Link` con `rel="next"` son un punto de partida ligero; consulta [Paginación](../paginación/).
- **Enlaza a las operaciones.** Una acción lenta puede devolver un enlace a su recurso de operación; consulta [Operación de larga duración](../operación-de-larga-duración/).
- **Combínalo con clientes tolerantes.** Los clientes deben ignorar los enlaces y los campos desconocidos, que es el patrón [Lector tolerante](../lector-tolerante/); eso es lo que hace que añadir una transición nueva no rompa nada.
- **Prueba con un cliente que siga enlaces.** Las pruebas de contrato que empiezan en el punto de entrada y llegan a cada estado por nombre de relación detectan tanto los enlaces rotos como a los clientes que hacen trampa.

## Usos conocidos

- La web misma: las páginas HTML con enlaces y formularios son la aplicación de hipermedia original, y los navegadores son clientes de hipermedia genéricos.
- Spring HATEOAS ofrece constructores de enlaces y la representación en HAL para los servicios en Java.
- La API REST de GitHub devuelve enlaces de paginación en el encabezado HTTP `Link` y campos de URL como `comments_url` en las representaciones.
- El Atom Publishing Protocol (RFC 5023) usa relaciones de enlace para decirles a los clientes dónde publicar y editar entradas.

## Patrones relacionados

- [Diseño orientado a recursos](../diseño-orientado-a-recursos/): da los recursos con nombre a los que apuntan los enlaces; HATEOAS añade encima transiciones que se pueden descubrir.
- [Paginación](../paginación/): los enlaces `next` y `prev` son en la práctica los controles de hipermedia más comunes.
- [Negociación de contenido](../negociación-de-contenido/): cómo se ponen de acuerdo el cliente y el servidor en un tipo de medio capaz de hipermedia.
- [Versionado de API](../versionado-de-api/): la hipermedia reduce la necesidad de versiones nuevas cuando solo cambian las URLs o los flujos de trabajo, aunque no la elimina para los cambios de esquema.
- [Lector tolerante](../lector-tolerante/): los clientes deben ignorar los enlaces desconocidos para que la evolución por hipermedia sea segura.
- [Operación de larga duración](../operación-de-larga-duración/): un enlace al recurso de operación les dice a los clientes dónde consultar periódicamente.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): el modelo del lado del servidor cuyas transiciones legales se convierten en enlaces.

## Referencias y lecturas adicionales

- Roy Thomas Fielding, *Architectural Styles and the Design of Network-based Software Architectures*, tesis doctoral, University of California, Irvine, 2000, capítulo 5, «Representational State Transfer (REST)». <https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm>
- Roy T. Fielding, «REST APIs must be hypertext-driven», Untangled (blog), 2008. <https://roy.gbiv.com/untangled/2008/rest-apis-must-be-hypertext-driven>
- Martin Fowler, «Richardson Maturity Model: steps toward the glory of REST», martinfowler.com, 2010. <https://martinfowler.com/articles/richardsonMaturityModel.html>
- Jim Webber, Savas Parastatidis y Ian Robinson, *REST in Practice: Hypermedia and Systems Architecture*, O'Reilly Media, 2010.
- Leonard Richardson, Mike Amundsen y Sam Ruby, *RESTful Web APIs*, O'Reilly Media, 2013.
- Mark Nottingham, «Web Linking», RFC 8288, IETF, 2017. <https://www.rfc-editor.org/rfc/rfc8288>
- Mike Kelly, «JSON Hypertext Application Language», Internet-Draft. <https://datatracker.ietf.org/doc/html/draft-kelly-json-hal>
- Especificación de JSON:API. <https://jsonapi.org/>
- Wikipedia, «HATEOAS». <https://en.wikipedia.org/wiki/HATEOAS>
