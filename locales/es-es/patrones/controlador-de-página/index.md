---
title: Controlador de página
slug: controlador-de-página
category: enterprise-application
kind: pattern
summary: Gestiona cada página o acción de un sitio web con su propio objeto controlador, que lee la solicitud, llama al dominio y elige la vista.
aliases:
  - Manejador de página
  - Code-behind
  - Page Controller
  - Page Handler
  - Code-Behind
tags:
  - web
  - presentation
  - model-view-controller
  - http
related:
  - controlador-frontal
  - controlador-de-aplicación
  - modelo-vista-controlador
  - vista-de-plantilla
  - vista-de-transformación
  - capa-de-servicio
  - vista-en-dos-pasos
---
# Controlador de página

## Resumen

Un controlador de página es un objeto (o módulo) que gestiona las solicitudes de una página o acción específica de un sitio web. Decodifica la solicitud, llama al modelo para hacer el trabajo y elige y llena la vista que genera la respuesta. El servidor web o la capa de enrutamiento asocia cada URL con su propio controlador de página, así que la estructura del código refleja la estructura del sitio.

## También conocido como

Manejador de página (page handler). En ASP.NET Web Forms, la clase code-behind de cada página cumple este papel, y ASP.NET Core Razor Pages lo llama page model. Los frameworks con enrutamiento basado en archivos llaman a cada archivo un módulo de ruta o de página.

## Intención

Darle a cada página o acción de un sitio web un lugar obvio para su gestión de la entrada y su lógica de control, separado de la lógica de dominio que llama y de la plantilla que genera su salida.

## Problema

Estás construyendo el área de cuenta de una tienda. Hay una página con la lista de pedidos, una página de detalle del pedido con un botón de «cancelar pedido» y una libreta de direcciones con un formulario de edición. La primera versión de cada una es una sola página de servidor, en la tradición de [PHP](https://en.wikipedia.org/wiki/PHP), [JavaServer Pages](https://en.wikipedia.org/wiki/JavaServer_Pages) y [Active Server Pages](https://en.wikipedia.org/wiki/Active_Server_Pages): una plantilla con código mezclado que lee los parámetros de la consulta, abre una conexión a la base de datos, verifica que el pedido pertenezca al cliente con sesión iniciada e imprime HTML.

Eso funciona un tiempo. Luego el botón de cancelar necesita validar la entrada, llamar al proveedor de pagos para reembolsar, mostrar un mensaje de error si el pedido ya se envió y redirigir después para que recargar el navegador no cancele dos veces. La plantilla se llena de condicionales, la verificación de propiedad se copia y pega en tres páginas, y la persona diseñadora que edita el HTML sigue rompiendo la lógica de reembolso. Nadie puede probar que «cancelar falla en pedidos enviados» sin generar una página.

Quieres que el código que interpreta una solicitud viva en otro lugar que no sea el HTML, y quieres que la lógica de cada página sea fácil de encontrar: la lógica de la página de detalle del pedido debería estar en el controlador de la página de detalle del pedido.

## Contexto y fuerzas

- **Los sitios web se organizan como páginas y acciones.** Quienes desarrollan, prueban y dan soporte piensan en «la página de detalle del pedido», así que el código organizado de esa forma es fácil de navegar.
- **La gestión de solicitudes es lógica de control, no de presentación.** Analizar parámetros, verificar permisos, llamar a servicios y elegir qué mostrar no pertenecen a las plantillas.
- **Existe comportamiento común entre páginas.** La autenticación, la gestión de errores y el layout se aplican en casi todas partes y no deberían copiarse.
- **La mayoría de las páginas son simples.** Una arquitectura de despacho pesada es excesiva para «carga esto y muéstralo».
- **El flujo de navegación puede complicarse.** Los asistentes y los procesos de pago de varios pasos hacen que la lógica página por página sea difícil de mantener consistente.
- **HTTP tiene reglas.** `GET` debería poder repetirse con seguridad; las acciones que cambian el estado deberían usar `POST` y normalmente redirigir después.

## Solución

Crea un controlador por cada página o acción lógica. La capa de enrutamiento, ya sea el servidor web, el enrutamiento basado en archivos de un framework o una tabla simple, asocia cada URL con su controlador. El controlador:

1. decodifica la solicitud: parámetros de ruta, cadena de consulta, campos del formulario y sesión;
2. realiza las verificaciones específicas de la página, como si este cliente puede ver este pedido;
3. llama al modelo, normalmente a través de una [Capa de servicio](../capa-de-servicio/), para leer datos o realizar una acción;
4. elige una vista y le pasa los datos que necesita, o redirige.

La vista, normalmente una [Vista de plantilla](../vista-de-plantilla/), solo genera la salida. El modelo no sabe nada de HTTP. El comportamiento compartido va en una clase base o en funciones auxiliares que usa cada controlador de página, no en un despachador central.

Este es el controlador de [Modelo-vista-controlador](../modelo-vista-controlador/) tal como se aplica con más frecuencia del lado del servidor en la web, con un controlador por página en lugar de uno por widget.

Los participantes son:

- **Controlador de página**: uno por página o acción; gestiona la solicitud y elige la respuesta.
- **Modelo**: los objetos y servicios de dominio que hacen el trabajo real.
- **Vista**: una plantilla que genera la salida con los datos que le entrega el controlador.
- **Enrutador**: asocia las URLs con los controladores de página; a menudo lo proporciona el servidor web o el framework.
- **Auxiliares o clase base**: la gestión compartida de solicitudes, como la autenticación, las páginas de error y el layout.

## Estructura

```mermaid
sequenceDiagram
    participant Browser
    participant Router
    participant Ctrl as OrderDetailsPage
    participant Svc as OrderService
    participant View as orderDetailsView
    Browser->>Router: GET /account/orders/42
    Router->>Ctrl: get(request, { orderId: "42" })
    Ctrl->>Svc: getOrderForCustomer("42", customerId)
    Svc-->>Ctrl: order
    Ctrl->>View: render({ order, flash })
    View-->>Ctrl: HTML
    Ctrl-->>Browser: 200 OK
    Browser->>Router: POST /account/orders/42/cancel
    Router->>Ctrl: post(request, { orderId: "42" })
    Ctrl->>Svc: cancelOrder("42", customerId)
    Ctrl-->>Browser: 303 See Other to /account/orders/42
```

El enrutador decide qué controlador de página recibe la solicitud basándose solo en la URL. El controlador del detalle del pedido es dueño tanto de la visualización (`GET`) como de la acción de cancelar (`POST`) de esa página. En `GET`, trae los datos y genera una plantilla. En `POST`, realiza la acción y redirige, siguiendo la convención [Post/Redirect/Get](https://en.wikipedia.org/wiki/Post/Redirect/Get) para que recargar el navegador no repita la cancelación.

## Ejemplo

Este ejemplo usa los tipos estándar `Request` y `Response` de la Fetch API, que ofrecen Node.js, Deno, Bun y los runtimes edge, y ningún framework. Primero, las piezas compartidas: una interfaz de controlador de página, una clase base auxiliar y un enrutador mínimo.

```typescript
// web/page-controller.ts
export type Params = Record<string, string>;

export interface Session {
  customerId: string;
  flash?: string;
}

export interface PageController {
  get?(request: Request, params: Params, session: Session): Promise<Response>;
  post?(request: Request, params: Params, session: Session): Promise<Response>;
}

export abstract class BasePage {
  protected html(body: string, status = 200): Response {
    return new Response(body, { status, headers: { "content-type": "text/html; charset=utf-8" } });
  }

  protected redirect(location: string): Response {
    return new Response(null, { status: 303, headers: { location } });
  }

  protected notFound(): Response {
    return this.html("<h1>Not found</h1>", 404);
  }
}

export class NotFoundError extends Error {}
export class DomainRuleError extends Error {}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
```

El modelo es un servicio al que llaman los controladores. No sabe nada de solicitudes ni de HTML:

```typescript
// domain/order-service.ts
export interface OrderView {
  id: string;
  status: "paid" | "shipped" | "cancelled";
  placedAt: Date;
  totalCents: number;
  lines: { name: string; quantity: number }[];
}

export interface OrderService {
  listForCustomer(customerId: string): Promise<OrderView[]>;
  getForCustomer(orderId: string, customerId: string): Promise<OrderView>; // throws NotFoundError
  cancel(orderId: string, customerId: string): Promise<void>;               // throws DomainRuleError
}
```

Cada página tiene su propio controlador. El controlador del detalle del pedido gestiona la visualización del pedido y la acción de cancelar, y delega la generación de la salida a una función de plantilla:

```typescript
// web/pages/order-details-page.ts
const money = (cents: number) => `$${(cents / 100).toFixed(2)}`;

function orderDetailsView(order: OrderView, flash?: string): string {
  const lines = order.lines
    .map((l) => `<li>${escapeHtml(l.name)} &times; ${l.quantity}</li>`)
    .join("");
  const cancelForm =
    order.status === "paid"
      ? `<form method="post" action="/account/orders/${encodeURIComponent(order.id)}/cancel">
           <button>Cancel order</button>
         </form>`
      : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    ${flash ? `<p class="flash">${escapeHtml(flash)}</p>` : ""}
    <p>Status: ${order.status}. Total: ${money(order.totalCents)}</p>
    <ul>${lines}</ul>
    ${cancelForm}`;
}

export class OrderDetailsPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, params: Params, session: Session): Promise<Response> {
    try {
      const order = await this.orders.getForCustomer(params.orderId!, session.customerId);
      const flash = session.flash;
      session.flash = undefined;
      return this.html(orderDetailsView(order, flash));
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      throw error;
    }
  }

  async post(_request: Request, params: Params, session: Session): Promise<Response> {
    const orderId = params.orderId!;
    try {
      await this.orders.cancel(orderId, session.customerId);
      session.flash = "Your order has been canceled and a refund is on its way.";
    } catch (error) {
      if (error instanceof NotFoundError) return this.notFound();
      if (!(error instanceof DomainRuleError)) throw error;
      session.flash = error.message;
    }
    return this.redirect(`/account/orders/${encodeURIComponent(orderId)}`);
  }
}

// web/pages/order-list-page.ts
export class OrderListPage extends BasePage {
  constructor(private readonly orders: OrderService) {
    super();
  }

  async get(_request: Request, _params: Params, session: Session): Promise<Response> {
    const orders = await this.orders.listForCustomer(session.customerId);
    const rows = orders
      .map((o) => `<li><a href="/account/orders/${encodeURIComponent(o.id)}">${escapeHtml(o.id)}</a>
        ${o.placedAt.toDateString()}, ${money(o.totalCents)}, ${o.status}</li>`)
      .join("");
    return this.html(`<h1>Your orders</h1><ul>${rows}</ul>`);
  }
}
```

Por último, la tabla de enrutamiento asocia las URLs con los controladores de página. En muchos frameworks esta tabla está implícita en el sistema de archivos; aquí es una lista corta:

```typescript
// web/server.ts
interface Route {
  pattern: RegExp;
  page: PageController;
}

export function createHandler(orders: OrderService, loadSession: (r: Request) => Promise<Session>) {
  const details = new OrderDetailsPage(orders);
  const routes: Route[] = [
    { pattern: /^\/account\/orders$/, page: new OrderListPage(orders) },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)$/, page: details },
    { pattern: /^\/account\/orders\/(?<orderId>[\w-]+)\/cancel$/, page: { post: details.post.bind(details) } },
  ];

  return async (request: Request): Promise<Response> => {
    const { pathname } = new URL(request.url);
    for (const { pattern, page } of routes) {
      const match = pattern.exec(pathname);
      if (!match) continue;
      const handler = request.method === "GET" ? page.get : request.method === "POST" ? page.post : undefined;
      if (!handler) return new Response("Method not allowed", { status: 405 });
      const session = await loadSession(request);
      return handler.call(page, request, { ...match.groups }, session);
    }
    return new Response("Not found", { status: 404 });
  };
}

// With Deno: Deno.serve(createHandler(orderService, sessions.load));
// With Bun:  Bun.serve({ fetch: createHandler(orderService, sessions.load) });
```

Probar un controlador de página no necesita servidor: constrúyelo con un `OrderService` falso, llama a `post` con un `Request` y verifica el estado de la `Response` y el encabezado `location`. La regla de dominio («los pedidos enviados no se pueden cancelar») se prueba por separado contra el servicio, sin nada de HTTP.

## Cuándo usarlo

- La lógica del sitio se corresponde de forma natural con páginas y acciones, y la mayoría de las páginas tienen un comportamiento sencillo de «cargar y mostrar» o «enviar y redirigir».
- Quieres que una persona recién llegada al equipo encuentre el código de una página mirando su URL.
- Usas un framework con enrutamiento basado en archivos o page models (Razor Pages, Next.js, SvelteKit, Remix) que ya implementa esta estructura.
- Las páginas difieren lo suficiente en sus dependencias y su lógica como para que un solo despachador central fuera un enorme switch.
- Quieres sacar la lógica de las páginas de servidor y de las plantillas hacia código que se pueda probar, una página a la vez.

## Cuándo no usarlo

- Cada solicitud debe pasar por el mismo pipeline complejo (seguridad, localización, resolución del inquilino, auditoría) y los auxiliares se están olvidando. Un [Controlador frontal](../controlador-frontal/) pone ese pipeline en un solo lugar.
- La navegación es un flujo complejo, como un pago de varios pasos cuya siguiente pantalla depende del estado. Pon la lógica del flujo en un [Controlador de aplicación](../controlador-de-aplicación/) para que los controladores de página no codifiquen cada uno una parte.
- Estás construyendo una API JSON sin páginas. Los manejadores orientados a recursos o un enrutador con middleware encajan mejor que la metáfora de la página.
- La página es una aplicación rica del lado del cliente. El servidor sirve datos, y la lógica de «página» vive en componentes del cliente.
- Cada controlador sería una sola línea que reenvía a una plantilla. Bastan las páginas estáticas o las plantillas simples.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La estructura del código refleja la estructura del sitio, así que es fácil encontrar la lógica de una página | Cada controlador debe incorporar el comportamiento compartido, y se puede olvidar |
| Simple y directo; se necesita poca maquinaria de framework | Las jerarquías de clases base para el comportamiento compartido se vuelven profundas y rígidas |
| Cada página puede probarse y cambiarse de forma aislada | La lógica de navegación compleja se reparte entre muchos controladores |
| Mantiene la gestión de solicitudes fuera de las plantillas y HTTP fuera del dominio | Muchos controladores pequeños; las páginas parecidas duplican código |
| Funciona con enrutamiento basado en archivos y con una adopción incremental | Los cambios transversales (una verificación de seguridad nueva) tocan todos los controladores |

La tensión central está entre la localidad y el control central. El controlador de página pone la gestión de cada página exactamente donde lo buscarías, lo que mantiene simples los sitios simples. No tiene un lugar único para lo que se aplica a cada solicitud, así que eso hay que recordarlo en cada controlador o heredarlo de una clase base. El controlador frontal hace el intercambio opuesto. En la práctica, la mayoría de los frameworks modernos combinan ambos: un controlador frontal (el pipeline de solicitudes y el middleware del framework) ejecuta el comportamiento compartido y luego despacha a manejadores a nivel de página que parecen exactamente controladores de página.

## Notas de implementación

- **Mantén delgados los controladores.** Un controlador de página decodifica la entrada, llama a uno o dos métodos de servicio y elige una vista. Si contiene reglas de negocio, muévelas al modelo.
- **Prefiere la composición para el comportamiento compartido.** El middleware, los decoradores o las funciones auxiliares para la autenticación y la gestión de errores se componen mejor que una jerarquía `BasePage` profunda.
- **Sigue la semántica de HTTP.** Usa `GET` para las lecturas y `POST` para los cambios, redirige después de un `POST` exitoso y devuelve los códigos de estado correctos (`404` para lo que falta, `403` para lo prohibido, `303` para las redirecciones después de un formulario).
- **Escapa todo lo que genera la vista.** Incluso una plantilla diminuta hecha a mano, como la de arriba, debe escapar los datos de las personas usuarias para evitar el cross-site scripting. Los motores de plantillas reales lo hacen por defecto.
- **Protege las acciones que cambian el estado.** Los formularios que hacen `POST` necesitan protección contra la falsificación de solicitudes entre sitios, normalmente un token verificado por middleware compartido.
- **Decide qué es una «página».** Fowler permite un controlador por página o por acción. Agrupar la visualización de una página y sus acciones de formulario en un solo controlador, como arriba, mantiene junto el código relacionado.
- **Prueba en dos niveles.** Haz pruebas unitarias de los controladores con servicios falsos e inspecciona la `Response`. Ejercita unas cuantas solicitudes completas a través del enrutador en pruebas de integración.

## Usos conocidos

- ASP.NET Core Razor Pages empareja cada página con una clase page model cuyos manejadores `OnGet` y `OnPost` implementan la lógica de control de la página.
- ASP.NET Web Forms usaba una clase code-behind por cada página `.aspx`.
- Los servlets de Java emparejados con vistas JSP, un servlet por página o acción, eran la forma clásica en Java descrita en la entrada del catálogo de Fowler.
- El Pages Router de Next.js asocia cada archivo bajo `pages/` con una ruta, con `getServerSideProps` cargando los datos de esa página.
- Los módulos de ruta de Remix y React Router exportan, por ruta, un `loader` para las lecturas y una `action` para los envíos de formularios.
- Los archivos `+page.server.ts` de SvelteKit exportan una función `load` y `actions` de formulario para cada página.

## Patrones relacionados

- [Controlador frontal](../controlador-frontal/): un manejador para todas las solicitudes que despacha a comandos; la principal alternativa, y a menudo combinado con manejadores a nivel de página.
- [Controlador de aplicación](../controlador-de-aplicación/): centraliza el flujo de pantallas y las decisiones de navegación que, de otro modo, los controladores de página dispersarían.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el patrón más amplio; el controlador de página es su forma web del lado del servidor, un controlador por página.
- [Vista de plantilla](../vista-de-plantilla/): la vista habitual de un controlador de página, una plantilla HTML con marcadores para los datos.
- [Vista de transformación](../vista-de-transformación/): un estilo de vista alternativo que transforma los datos del dominio, elemento por elemento, en HTML.
- [Vista en dos pasos](../vista-en-dos-pasos/): genera primero una página lógica y aplica después un layout para todo el sitio, lo que mantiene consistentes las vistas de los controladores de página.
- [Capa de servicio](../capa-de-servicio/): la interfaz del modelo a la que llaman los controladores de página, que mantiene la lógica de negocio fuera de la capa web.

## Referencias y lecturas adicionales

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. La entrada original del catálogo, con las variantes de página de servidor y de manejador de scripts. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, «Page Controller», Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/pageController.html>
- Deepak Alur, John Crupi y Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2.ª edición, Prentice Hall, 2003. Cubre Front Controller y otros patrones de la capa web con los que suele compararse Page Controller.
- Microsoft, «Razor Pages architecture and concepts in ASP.NET Core». <https://learn.microsoft.com/en-us/aspnet/core/razor-pages/>
- Documentación de Next.js, «Pages Router». <https://nextjs.org/docs/pages>
- Documentación de SvelteKit, «Routing». <https://svelte.dev/docs/kit/routing>
- Documentación de Remix, «loader». <https://remix.run/docs/en/main/route/loader>
- Wikipedia, «Model-view-controller». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
- Wikipedia, «Post/Redirect/Get». <https://en.wikipedia.org/wiki/Post/Redirect/Get>
