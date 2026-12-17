---
title: Renderizado del lado del servidor
slug: renderizado-del-lado-del-servidor
category: user-interface
kind: pattern
summary: Genera el HTML de una página en el servidor para cada petición, para que el navegador pueda mostrar contenido con sentido antes de ejecutar el JavaScript de la aplicación, o sin ejecutarlo.
aliases:
  - SSR
  - Renderizado universal
  - Renderizado isomórfico
  - Server-Side Rendering
  - Universal Rendering
  - Isomorphic Rendering
tags:
  - rendering
  - hydration
  - web-performance
  - seo
related:
  - generación-de-sitios-estáticos
  - arquitectura-de-islas
  - mejora-progresiva
  - shell-de-aplicación
  - pantalla-esqueleto
  - backends-para-frontends
  - caché-lateral
  - microfrontends
---
# Renderizado del lado del servidor

## Resumen

Con el renderizado del lado del servidor (SSR, por server-side rendering), el servidor ejecuta tu código de vista en cada petición y responde con el HTML completo de la página, ya relleno de datos. El navegador puede pintar contenido en cuanto llega el HTML. Si la página necesita interactividad, el JavaScript del cliente después «hidrata» ese HTML en lugar de construir la página desde cero.

## También conocido como

SSR. El renderizado universal (universal rendering) y el renderizado isomórfico (isomorphic rendering) describen la variante moderna en la que los mismos componentes se ejecutan en el servidor y en el navegador. Las plantillas tradicionales del lado del servidor (PHP, JSP, las vistas de Rails) son la misma idea sin hidratación del lado del cliente.

## Intención

Acortar el tiempo hasta que la persona usuaria ve contenido real, hacer que cada página se pueda indexar y compartir sin ejecutar JavaScript, y acercar la obtención de datos a los datos, permitiendo aun así una experiencia rica en el cliente después de la carga.

## Problema

Considera una página de seguimiento de pedidos de una tienda, construida como una [aplicación de página única](https://en.wikipedia.org/wiki/Single-page_application) dibujada en el cliente. Un cliente toca un enlace en un correo de envío desde un teléfono con mala señal. El servidor devuelve un documento HTML casi vacío con un `<div id="root"></div>` y un script de 400 KB. El teléfono descarga el script, lo analiza y lo ejecuta, la aplicación arranca, descubre la ruta, llama a la API de pedidos, espera la respuesta y por fin dibuja el estado del pedido. Son tres viajes de red secuenciales más trabajo pesado en el hilo principal antes de que el cliente vea una sola palabra. La página muestra un indicador de carga durante cuatro o cinco segundos.

A la misma página le va mal en otros sitios. Las vistas previas de enlaces en las aplicaciones de chat muestran una tarjeta en blanco, porque sus rastreadores no ejecutan JavaScript. Algunos rastreadores de búsqueda indexan la página tarde o de forma parcial. Los clientes con los scripts bloqueados, o con un script que no se pudo cargar desde una CDN inestable, no ven nada en absoluto.

El problema de fondo es que el navegador no puede mostrar nada hasta que la aplicación se haya ejecutado, y la aplicación no puede ejecutarse hasta que se haya descargado.

## Contexto y fuerzas

- **La velocidad percibida guía el comportamiento.** El tiempo hasta el primer contenido con sentido, medido por ejemplo como Largest Contentful Paint, afecta mucho el rebote y la conversión.
- **Los servidores están cerca de los datos.** Un servidor en la misma región que la base de datos obtiene en milisegundos lo que a un teléfono le lleva cientos de milisegundos.
- **Los rastreadores y las vistas previas quieren HTML.** La [optimización para motores de búsqueda](https://en.wikipedia.org/wiki/Search_engine_optimization) y las vistas previas en redes sociales funcionan mejor con el contenido en la respuesta inicial.
- **Dibujar cuesta CPU en el servidor.** Cada petición ahora ejecuta código de vista, lo que necesita capacidad y se suma al [tiempo hasta el primer byte](https://en.wikipedia.org/wiki/Time_to_first_byte).
- **La interactividad sigue necesitando JavaScript.** El HTML dibujado parece listo antes de estarlo, y la hidratación puede dejarlo sin responder un rato.
- **Los datos personalizados se resisten a la caché.** Las páginas que difieren por persona usuaria no se pueden servir desde una caché compartida tan fácilmente como los archivos estáticos.

## Solución

En cada petición, el servidor resuelve la ruta, obtiene los datos que necesita la página, dibuja la vista a una cadena o un flujo de HTML y la envía con los datos incrustados. En la variante universal, el navegador después descarga los mismos componentes e hidrata: conecta los gestores de eventos al DOM existente y adopta los datos incrustados como estado inicial, sin volver a pedirlos.

Los participantes son:

- **Gestor de peticiones.** Asocia la URL con una página y es dueño de los códigos de estado, las redirecciones y los encabezados de caché.
- **Cargador de datos.** Obtiene en el servidor lo que necesita la página, a menudo en paralelo, cerca de los servicios.
- **Dibujador.** Convierte componentes o plantillas más datos en HTML. Los dibujadores por flujo envían el head y el marcado temprano antes de que los datos lentos estén listos.
- **Estado serializado.** Los datos usados para dibujar, incrustados de forma segura en el HTML para que el cliente no los pida de nuevo.
- **Script de hidratación (opcional).** Código del cliente que le conecta comportamiento al DOM dibujado en el servidor.

El SSR responde una pregunta: dónde y cuándo se produce el HTML. Su respuesta es «en el servidor, por petición». La [Generación de sitios estáticos](../generación-de-sitios-estáticos/) responde «en el servidor, en tiempo de build». La [Arquitectura de islas](../arquitectura-de-islas/) conserva el HTML del SSR y cambia cuánto de él se hidrata.

## Estructura

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as Web server
    participant API as Orders service
    B->>S: GET /orders/A1001
    S->>API: fetch order A1001
    S-->>B: stream head and page header
    API-->>S: order data
    S-->>B: stream order HTML and serialized state
    B->>B: paint content (no JavaScript needed)
    B->>S: GET /assets/order-page.js
    B->>B: hydrate: attach handlers, adopt state
```

El servidor empieza a responder antes de que lleguen los datos del pedido, así que el navegador puede empezar a pedir las hojas de estilo y pintar el marco. Cuando llegan los datos, el servidor dibuja y envía el resto. En ese punto la página ya se puede leer. Después el script del cliente hidrata, haciendo interactivos botones como «Cancelar pedido» sin volver a pedir el pedido.

## Ejemplo

Este ejemplo usa el servidor HTTP integrado de Node y funciones de plantilla simples para que puedas ver cada pieza móvil; frameworks como Next.js, Nuxt, SvelteKit y Remix automatizan los mismos pasos. El servidor envía la página por flujo en dos tandas e incrusta el estado de forma segura.

```typescript
// server.ts
import { createServer, type ServerResponse } from "node:http";

interface Order {
  id: string;
  status: "processing" | "shipped" | "delivered" | "canceled";
  items: { name: string; quantity: number }[];
  cancellable: boolean;
}

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

// JSON inside <script> must not contain "</script>", so escape every "<".
const serializeState = (value: unknown): string =>
  JSON.stringify(value).replaceAll("<", "\\u003c");

function renderOrder(order: Order): string {
  const items = order.items
    .map((i) => `<li>${escapeHtml(i.name)} &times; ${i.quantity}</li>`)
    .join("");
  const cancel = order.cancellable
    ? `<form method="post" action="/orders/${escapeHtml(order.id)}/cancel">
         <button type="submit">Cancel order</button>
       </form>`
    : "";
  return `<h1>Order ${escapeHtml(order.id)}</h1>
    <p class="status" data-status>${order.status}</p>
    <ul>${items}</ul>${cancel}`;
}

async function fetchOrder(id: string): Promise<Order | undefined> {
  const response = await fetch(`http://orders.internal/v1/orders/${encodeURIComponent(id)}`, {
    signal: AbortSignal.timeout(1_500),
  });
  if (response.status === 404) return undefined;
  if (!response.ok) throw new Error(`orders service returned ${response.status}`);
  return (await response.json()) as Order;
}

async function handleOrderPage(id: string, res: ServerResponse): Promise<void> {
  const orderPromise = fetchOrder(id); // start fetching before writing anything
  orderPromise.catch(() => {}); // handled below; avoid an unhandled rejection while we write the head

  res.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "private, no-store", // personalized page
  });
  res.write(`<!doctype html><html lang="en"><head>
    <meta charset="utf-8"><title>Your order</title>
    <link rel="stylesheet" href="/assets/site.css">
    <script type="module" src="/assets/order-page.js"></script>
    </head><body><header>Outdoor Supply Co.</header><main id="order">`);

  try {
    const order = await orderPromise;
    if (!order) {
      res.end(`<p>We could not find that order.</p></main></body></html>`);
      return;
    }
    res.end(`${renderOrder(order)}</main>
      <script type="application/json" id="initial-state">${serializeState(order)}</script>
      </body></html>`);
  } catch (error) {
    console.error("order page render failed", error);
    res.end(`<p>Order details are temporarily unavailable. Please refresh in a moment.</p></main></body></html>`);
  }
}

createServer((req, res) => {
  const match = /^\/orders\/([\w-]+)$/.exec(req.url ?? "");
  if (req.method === "GET" && match) {
    void handleOrderPage(match[1], res);
    return;
  }
  res.writeHead(404).end("Not found");
}).listen(3000);
```

Como la línea de estado ya se envió cuando empieza a fluir el cuerpo, un pedido que no existe recibe un mensaje amable con estado 200. Si en ese caso importan los códigos de estado correctos, espera los datos antes de llamar a `writeHead` y envía por flujo solo las partes lentas después. Esa elección entre empezar a enviar temprano y conocer primero el estado es una de las decisiones de diseño reales del SSR.

El script del cliente hidrata la página. Los scripts de módulo se difieren, así que se ejecuta después de que se analiza el documento. Lee el estado incrustado en lugar de volver a llamar a la API, y convierte el formulario de cancelación en una acción en el lugar. Sin el script, el formulario sigue funcionando como un POST normal.

```typescript
// order-page.ts (browser)
interface Order { id: string; status: string; cancellable: boolean }

const stateElement = document.getElementById("initial-state");
if (stateElement?.textContent) {
  const order = JSON.parse(stateElement.textContent) as Order;
  const statusElement = document.querySelector<HTMLElement>("[data-status]")!;
  const form = document.querySelector<HTMLFormElement>("#order form");

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("button")!;
    button.disabled = true;
    const response = await fetch(`/api/orders/${encodeURIComponent(order.id)}/cancel`, { method: "POST" });
    if (response.ok) {
      statusElement.textContent = "canceled";
      form.remove();
    } else {
      button.disabled = false;
      statusElement.textContent = `${order.status} (cancellation failed, please try again)`;
    }
  });
}
```

## Cuándo usarlo

- El contenido debe aparecer rápido en la primera carga, sobre todo en redes móviles y en dispositivos de gama baja.
- Las páginas están personalizadas o cambian demasiado a menudo para construirlas de antemano, como las páginas de cuenta, los resultados de búsqueda o los listados que dependen del inventario.
- Importan el posicionamiento en búsquedas, las vistas previas de enlaces o el acceso para clientes sin JavaScript.
- Los datos que necesita una página viven cerca de tus servidores, y obtenerlos desde el navegador llevaría varios viajes de red.
- Quieres un solo modelo de componentes para el servidor y el cliente, para que la misma vista dibuje el HTML inicial y las actualizaciones posteriores.

## Cuándo no usarlo

- El contenido es el mismo para cada visitante y cambia rara vez. La [Generación de sitios estáticos](../generación-de-sitios-estáticos/) lo sirve más rápido y más barato desde una CDN.
- La aplicación vive detrás de un inicio de sesión, se usa durante horas y la velocidad de la primera carga importa poco (paneles internos, editores). Una aplicación dibujada en el cliente con un [Shell de aplicación](../shell-de-aplicación/) es más simple.
- Tus servidores no pueden absorber la carga de dibujo en los picos, y no tienes una estrategia de caché para la salida dibujada.
- La mayor parte de la página es interactiva, así que la hidratación cuesta casi lo mismo que dibujar en el cliente y el SSR sobre todo añade un primer pintado rápido pero que no responde.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Primer pintado con contenido rápido, sin página en blanco mientras cargan los scripts | CPU y memoria del servidor por petición; requiere planificar la capacidad |
| El contenido se puede indexar y previsualizar sin JavaScript | El tiempo hasta el primer byte crece con la dependencia de datos más lenta a menos que envíes por flujo |
| La obtención de datos ocurre cerca de los servicios, en paralelo | La hidratación puede dejar una página visible pero sin responder |
| Funciona con la mejora progresiva: los formularios y los enlaces funcionan antes de los scripts | El código debe ejecutarse en dos entornos; las APIs exclusivas del navegador necesitan protecciones |
| El dibujado por petición gestiona la personalización de forma natural | El HTML personalizado es difícil de guardar en caché en el borde |

La tensión central está entre la velocidad de ver y la velocidad de hacer. El SSR hace visible la página temprano y, en su forma universal, después le pide al navegador que descargue y ejecute los mismos componentes para hacerla interactiva. Si la hidratación es pesada, moviste la espera en lugar de quitarla, y las personas usuarias pueden tocar botones que todavía no responden. El envío por flujo, la hidratación selectiva y las islas existen para cerrar esa brecha.

## Notas de implementación

- **Envía por flujo cuando los datos son lentos.** Envía el head temprano para que el navegador empiece a cargar el CSS y las fuentes mientras el servidor espera los datos. El `renderToPipeableStream` de React y APIs parecidas hacen esto con límites de suspense.
- **Evita los desajustes de hidratación.** El servidor y el cliente deben producir un marcado idéntico. Las marcas de tiempo, los IDs aleatorios, el formato regional y de zona horaria, y las verificaciones de `window` en el código de dibujo son causas frecuentes.
- **Serializa el estado de forma segura.** Escapa `<` en el JSON incrustado para evitar la inyección de scripts, y nunca incrustes datos que la persona usuaria no debería ver.
- **Guarda en caché lo que puedas.** Guarda los datos en caché con [Caché lateral](../caché-lateral/), guarda las páginas anónimas en una CDN con tiempos de vida cortos y marca como `private` las respuestas personalizadas.
- **Fija presupuestos para la obtención de datos.** Usa timeouts en cada llamada a servicios de los que dependes para que un servicio lento no pueda detener toda la respuesta.
- **Diseña primero para cuando no hay JavaScript.** Los enlaces y los formularios reales en el HTML del servidor hacen de la hidratación una mejora y no un requisito; ver [Mejora progresiva](../mejora-progresiva/).
- **Mide en dispositivos reales.** Lleva por separado Largest Contentful Paint e Interaction to Next Paint; el SSR normalmente mejora el primero y puede empeorar el segundo.

## Usos conocidos

- Next.js, Nuxt, SvelteKit, Remix y el soporte de renderizado en el servidor de Angular ofrecen SSR universal con hidratación para sus respectivos frameworks.
- React ofrece `renderToPipeableStream` para el renderizado en el servidor por flujo e `hydrateRoot` para la hidratación en el cliente.
- Los frameworks clásicos de renderizado en el servidor como Ruby on Rails, Django, Laravel y ASP.NET MVC dibujan HTML por petición con plantillas.
- Hotwire (Turbo) y htmx construyen la interactividad pidiendo fragmentos de HTML dibujados en el servidor en lugar de JSON.

## Patrones relacionados

- [Generación de sitios estáticos](../generación-de-sitios-estáticos/): dibuja en tiempo de build en lugar de por petición; la mejor opción para contenido que comparten todos los visitantes.
- [Arquitectura de islas](../arquitectura-de-islas/): conserva el HTML dibujado en el servidor e hidrata solo las regiones interactivas.
- [Mejora progresiva](../mejora-progresiva/): el principio de diseño que hace útil el HTML del servidor antes de que carguen los scripts.
- [Shell de aplicación](../shell-de-aplicación/): la alternativa dibujada en el cliente que guarda en caché un marco de interfaz y obtiene el contenido después.
- [Pantalla esqueleto](../pantalla-esqueleto/): un marcador de posición que el SSR por flujo puede enviar mientras los datos están pendientes.
- [Backends para frontends](../backends-para-frontends/): un servidor de SSR a menudo funciona como el BFF de sus páginas.
- [Caché lateral](../caché-lateral/): mantiene rápido el dibujado por petición guardando en caché los datos de los servicios de los que depende.
- [Microfrontends](../microfrontends/): se pueden componer en el servidor, con el fragmento de cada equipo dibujado mediante SSR.

## Referencias y lecturas adicionales

- Jason Miller y Addy Osmani, «Rendering on the Web», web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie y Addy Osmani, «Server-side Rendering», en *Learning Patterns*, patterns.dev.
- Documentación de React, «renderToPipeableStream». <https://react.dev/reference/react-dom/server/renderToPipeableStream>
- Documentación de React, «hydrateRoot». <https://react.dev/reference/react-dom/client/hydrateRoot>
- web.dev, «Largest Contentful Paint (LCP)». <https://web.dev/articles/lcp>
- web.dev, «Interaction to Next Paint (INP)». <https://web.dev/articles/inp>
- Wikipedia, «Hydration (web development)». <https://en.wikipedia.org/wiki/Hydration_(web_development)>
- Wikipedia, «Server-side scripting». <https://en.wikipedia.org/wiki/Server-side_scripting>
