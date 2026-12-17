---
title: Shell de aplicación
slug: shell-de-aplicación
category: user-interface
kind: pattern
summary: Divide una aplicación web en un shell pequeño y guardado en caché (layout, navegación, scripts y estilos centrales) que carga al instante desde el dispositivo, y en contenido dinámico que se obtiene dentro de él.
aliases:
  - Arquitectura de shell de aplicación
  - Modelo de shell de aplicación
  - App Shell
  - Application Shell Architecture
  - App Shell Model
tags:
  - progressive-web-apps
  - service-worker
  - offline
  - performance
  - frontend
related:
  - pantalla-esqueleto
  - renderizado-del-lado-del-servidor
  - mejora-progresiva
  - arquitectura-de-islas
  - generación-de-sitios-estáticos
  - caché-lateral
  - degradación-elegante
  - microfrontends
---
# Shell de aplicación

## Resumen

El shell de aplicación es el HTML, CSS y JavaScript mínimos necesarios para dibujar el marco de la interfaz de una aplicación: encabezado, navegación, layout y el código que obtiene y dibuja el contenido. Un [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API) guarda el shell en caché en la primera visita, así que cada visita posterior pinta el marco desde el dispositivo de inmediato, incluso con una red lenta o ausente, y solo el contenido viaja por la red. Es la versión web de cómo funcionan las aplicaciones nativas: la aplicación se instala una vez y los datos se obtienen en tiempo de ejecución.

## También conocido como

Arquitectura de shell de aplicación (application shell architecture), modelo de shell de aplicación (app shell model). El término viene del trabajo de Addy Osmani y Matt Gaunt sobre las [Progressive Web Apps](https://en.wikipedia.org/wiki/Progressive_web_app) (PWAs) en Google en 2015.

## Intención

Hacer que las visitas repetidas a una aplicación web dibujen una estructura con sentido de forma instantánea y fiable, sin depender de la calidad de la red, separando el marco estable de la interfaz del contenido que cambia y guardando el marco en caché en el dispositivo.

## Problema

Una empresa de servicio técnico de campo les da a sus técnicos una aplicación web para su lista diaria de trabajos, los detalles de cada trabajo y el inventario de recambios. Los técnicos trabajan en sótanos, en zonas rurales y en aparcamientos. Cada vez que abren la aplicación, el navegador pide el HTML, un bundle de JavaScript de 400 KB, los estilos, las fuentes y los íconos, y después llama a la API de trabajos. Con una buena conexión tarda dos segundos. En un sótano con una rayita de cobertura, tarda 25 segundos de pantalla en blanco, o falla del todo con la página de «Sin internet» del navegador.

Lo frustrante es que casi ninguno de esos bytes cambió desde ayer. El encabezado, la navegación inferior, el layout de las tarjetas de trabajo y el JavaScript que los dibuja son idénticos entre visitas y solo cambian cuando el equipo despliega. La caché HTTP del navegador ayuda un poco, pero el documento HTML en sí todavía se pide a la red en cada navegación, así que una red lenta o inexistente sigue significando una pantalla en blanco. Lo que de verdad necesita la red es la lista de trabajos: unos cuantos kilobytes de JSON.

## Contexto y fuerzas

- **Las visitas repetidas dominan.** Muchas aplicaciones (correo, chat, paneles, herramientas internas) las abren las mismas personas muchas veces al día.
- **Las redes no son fiables.** Las conexiones móviles se caen, se atascan y van de rápidas a inútiles, a veces en el mismo minuto. El «lie-fi» (una conexión que dice funcionar pero apenas lo hace) es peor que estar sin conexión.
- **El primer pintado moldea la percepción.** Las personas usuarias juzgan una aplicación en el primer segundo; un marco que aparece al instante compra paciencia para el contenido.
- **El shell y el contenido cambian a ritmos distintos.** El marco cambia en cada despliegue, el contenido cambia cada minuto.
- **La frescura importa.** Un shell en caché debe actualizarse cuando despliegas, sin dejar a las personas usuarias atascadas en una versión antigua durante semanas.
- **Los motores de búsqueda y las primeras visitas.** El contenido que obtiene el JavaScript del cliente después de que carga el shell es más lento en la primera visita y más difícil de indexar que el HTML dibujado en el servidor.

## Solución

Divide la aplicación en dos partes y guárdalas en caché de forma distinta.

El **shell** es el marco estático: un documento HTML con el layout y la navegación, el CSS crítico, el JavaScript para el enrutamiento y el dibujado, los íconos y las fuentes. No contiene datos específicos de la persona usuaria ni sensibles al tiempo. Un service worker guarda el shell en caché de antemano cuando se instala, bajo un nombre de caché versionado, y lo sirve desde la caché para cada petición de navegación. Un despliegue produce una nueva versión del shell; el nuevo service worker la instala junto a la antigua y hace el cambio cuando se activa.

El **contenido** es todo lo dinámico: las respuestas de la API, los datos de la persona usuaria, las imágenes de las publicaciones. El JavaScript del shell lo obtiene en tiempo de ejecución con una estrategia de caché elegida por recurso: primero la red para los datos que deben estar frescos, stale-while-revalidate para los datos que pueden ir un poco atrasados, primero la caché para los recursos inmutables como las imágenes con hash.

Los participantes son:

- **Documento y recursos del shell**: el HTML, CSS y JavaScript mínimos, sin contenido horneado.
- **Service worker**: un script que el navegador ejecuta en segundo plano, entre la página y la red; guarda de antemano el shell en caché, responde las navegaciones con él y aplica las estrategias de caché del contenido.
- **Caché del shell**: una caché versionada que guarda los recursos del shell.
- **Cargador de contenido**: código del cliente dentro del shell que obtiene los datos, los dibuja en el área de contenido y muestra los estados de carga y sin conexión (a menudo una [Pantalla esqueleto](../pantalla-esqueleto/)).
- **Flujo de actualización**: lógica que detecta una nueva versión del shell y la activa en un momento seguro.

El shell de aplicación es una arquitectura de caché del lado del cliente. A menudo se contrasta con el [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/), donde el servidor devuelve el HTML completo para cada URL. Los dos se pueden combinar: un servidor puede enviar primero el shell por flujo y después el contenido, y un service worker puede guardar en caché fragmentos del shell dibujados en el servidor.

## Estructura

```mermaid
sequenceDiagram
    participant B as Browser page
    participant SW as Service worker
    participant C as Shell cache
    participant N as Network
    Note over SW,C: First visit: install precaches shell
    SW->>N: fetch shell assets
    N-->>SW: shell.html, app.js, app.css
    SW->>C: store under shell-v42
    Note over B,N: Later visits
    B->>SW: navigate to /jobs/123
    SW->>C: match shell.html
    C-->>SW: cached shell
    SW-->>B: shell (instant paint)
    B->>SW: GET /api/jobs/123
    SW->>N: network first
    N-->>SW: JSON (or failure)
    SW-->>B: JSON, or cached copy, or offline error
    B->>B: render content into shell
```

En la primera visita la página carga de forma normal y el service worker se instala en segundo plano, guardando de antemano el shell en caché. En las visitas posteriores, cada navegación se responde desde la caché del shell sin tocar la red, así que el marco se pinta de inmediato. Después el script del shell pide el contenido; el service worker intenta con la red, recurre a una respuesta en caché si la tiene, y el shell dibuja los datos o un estado sin conexión.

## Ejemplo

El service worker de abajo guarda de antemano en caché un shell versionado, sirve el shell en cada navegación, usa primero la red con respaldo en caché para la API de trabajos y borra las cachés antiguas del shell al activarse. Las herramientas de build normalmente generarían la lista de recursos con hashes del contenido.

```typescript
/// <reference lib="webworker" />
const sw = self as unknown as ServiceWorkerGlobalScope;

const SHELL_VERSION = "shell-v42";
const DATA_CACHE = "data-v1";
const SHELL_URL = "/shell.html";
const SHELL_ASSETS = [SHELL_URL, "/assets/app.3f9c1a.js", "/assets/app.91ab07.css", "/assets/icons.svg"];

sw.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL_VERSION).then((cache) => cache.addAll(SHELL_ASSETS)));
});

sw.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(
        names.filter((n) => n.startsWith("shell-") && n !== SHELL_VERSION).map((n) => caches.delete(n)),
      );
      await sw.clients.claim();
    })(),
  );
});

sw.addEventListener("message", (event) => {
  if (event.data === "activate-new-shell") void sw.skipWaiting();
});

sw.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || request.method !== "GET") return;

  if (request.mode === "navigate") {
    event.respondWith(serveShell());
  } else if (url.pathname.startsWith("/api/jobs")) {
    event.respondWith(networkFirst(request));
  } else if (SHELL_ASSETS.includes(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function serveShell(): Promise<Response> {
  const cached = await caches.match(SHELL_URL, { cacheName: SHELL_VERSION });
  return cached ?? fetch(SHELL_URL);
}

async function cacheFirst(request: Request): Promise<Response> {
  return (await caches.match(request)) ?? fetch(request);
}

async function networkFirst(request: Request): Promise<Response> {
  const cache = await caches.open(DATA_CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(request, response.clone());
    return response;
  } catch {
    const cached = await cache.match(request);
    return cached ?? Response.json({ error: "offline" }, { status: 503 });
  }
}
```

El lado de la página registra el service worker, enruta dentro del shell y dibuja el contenido en el elemento `<main>`. Le avisa a la persona usuaria cuando hay un shell nuevo esperando, en lugar de cambiarle el código bajo los pies.

```typescript
interface Job {
  id: string;
  customer: string;
  address: string;
  scheduledFor: string;
  status: "scheduled" | "in-progress" | "done";
}

const main = document.querySelector<HTMLElement>("main");
if (!main) throw new Error("shell markup missing <main>");

async function loadJson<T>(path: string): Promise<T> {
  const response = await fetch(path);
  if (!response.ok) throw new Error(response.status === 503 ? "You are offline" : `HTTP ${response.status}`);
  return (await response.json()) as T;
}

function card(title: string, lines: string[]): HTMLElement {
  const article = document.createElement("article");
  const heading = document.createElement("h2");
  heading.textContent = title;
  article.append(heading, ...lines.map((text) => Object.assign(document.createElement("p"), { textContent: text })));
  return article;
}

async function renderRoute(target: HTMLElement, pathname: string): Promise<void> {
  target.setAttribute("aria-busy", "true");
  try {
    const match = /^\/jobs\/([\w-]+)$/.exec(pathname);
    if (match?.[1]) {
      const job = await loadJson<Job>(`/api/jobs/${match[1]}`);
      target.replaceChildren(card(job.customer, [job.address, job.scheduledFor, job.status]));
    } else {
      const jobs = await loadJson<Job[]>("/api/jobs?date=today");
      target.replaceChildren(...jobs.map((j) => card(j.customer, [j.address, j.status])));
    }
  } catch (error) {
    target.replaceChildren(card("Could not load", [error instanceof Error ? error.message : "Unknown error"]));
  } finally {
    target.setAttribute("aria-busy", "false");
  }
}

document.addEventListener("click", (event) => {
  const link = (event.target as Element | null)?.closest("a[data-route]");
  if (!(link instanceof HTMLAnchorElement)) return;
  event.preventDefault();
  history.pushState(null, "", link.pathname);
  void renderRoute(main, link.pathname);
});
window.addEventListener("popstate", () => void renderRoute(main, location.pathname));

async function registerShell(): Promise<void> {
  if (!("serviceWorker" in navigator)) return; // the app still works, just without the offline shell
  const registration = await navigator.serviceWorker.register("/sw.js");
  registration.addEventListener("updatefound", () => {
    const next = registration.installing;
    next?.addEventListener("statechange", () => {
      if (next.state === "installed" && navigator.serviceWorker.controller) {
        showUpdateBanner(() => next.postMessage("activate-new-shell"));
      }
    });
  });
  navigator.serviceWorker.addEventListener("controllerchange", () => location.reload());
}

declare function showUpdateBanner(onAccept: () => void): void;

void renderRoute(main, location.pathname);
void registerShell();
```

En la segunda visita de un técnico, el encabezado, la navegación y las tarjetas de trabajo vacías se pintan desde el dispositivo en una fracción de segundo. Si en el sótano no hay cobertura, la lista de trabajos recurre a la última respuesta en caché, y el shell muestra un mensaje de sin conexión para cualquier cosa que nunca ha visto.

## Cuándo usarlo

- Una aplicación de página única a la que sus personas usuarias vuelven a menudo, como el correo, la mensajería, las herramientas de proyectos, los paneles y las aplicaciones de campo.
- Las personas usuarias están en redes móviles o poco fiables, y una pantalla en blanco durante la carga es un coste real.
- El marco de la interfaz es estable entre rutas, y el contenido se puede dibujar en el cliente a partir de una API.
- Quieres un comportamiento instalable y capaz de funcionar sin conexión: abrirse desde la pantalla de inicio y seguir funcionando durante cortes breves de red.
- Los despliegues son lo bastante frecuentes como para que tengas un pipeline de build capaz de versionar los recursos del shell y ponerles hash.

## Cuándo no usarlo

- Sitios de contenido (noticias, documentación, páginas de marketing) donde la mayoría de las visitas son primeras visitas desde una búsqueda. El [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/) o la [Generación de sitios estáticos](../generación-de-sitios-estáticos/) dan primeras visitas más rápidas y mejor indexación.
- Páginas que son sobre todo contenido con poca interactividad. La [Arquitectura de islas](../arquitectura-de-islas/) o el HTML simple dibujado en el servidor encajan mejor.
- Cuando el «shell» sería la mayor parte de la aplicación. Si cada ruta tiene un layout distinto, hay poco marco estable que guardar en caché.
- Cuando no puedes comprometerte a administrar las actualizaciones del service worker. Un service worker con bugs puede dejar a las personas usuarias atascadas en una versión rota hasta que se corrija y se reemplace.
- Cuando la aplicación debe funcionar sin JavaScript. Un shell de aplicación está impulsado por JavaScript por diseño; empieza en su lugar por la [Mejora progresiva](../mejora-progresiva/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cargas repetidas casi instantáneas, sin depender de la calidad de la red | La primera visita no es más rápida, y puede ser más lenta por la descarga extra del service worker |
| Funciona sin conexión o con conexiones malas, al menos para el marco | El contenido sigue necesitando la red o una estrategia deliberada de caché de datos |
| Reduce los bytes por visita a solo el contenido | El contenido dibujado en el cliente es más débil para la indexación en búsquedas y para el rendimiento de la primera visita |
| Se siente como una aplicación nativa y admite la instalación | El ciclo de vida del service worker y el versionado de la caché añaden una complejidad real |
| Separación limpia entre el marco estable y el contenido dinámico | Riesgo de servir código antiguo si las actualizaciones se gestionan mal |

La tensión central está entre la velocidad de las visitas repetidas y la velocidad y la frescura de la primera visita. Guardar el marco en caché en el dispositivo hace que la visita número cien sea rápida y fiable, mientras que la primera visita paga la instalación y el dibujado del lado del cliente, y cada despliegue tiene que propagarse a través de una caché que ya no controlas del todo. El modelo brilla en las aplicaciones en las que la gente vive y te cuesta en los sitios por los que la gente solo pasa. Hoy muchos equipos combinan ambos: dibujan en el servidor o envían por flujo la primera visita por velocidad e indexación, y después dejan que un service worker guarde el shell en caché para todas las visitas siguientes.

## Notas de implementación

- **Mantén pequeño el shell.** Solo lo que necesita el marco: layout, navegación, CSS crítico, código de enrutamiento y de dibujo. Divide el código específico de cada ruta y cárgalo de forma diferida.
- **Versiona todo.** Usa nombres de recursos con hash del contenido y un nombre de caché versionado, y borra las cachés antiguas al activar.
- **Planifica el flujo de actualización.** Un service worker nuevo espera hasta que se cierran todas las pestañas que usan el antiguo. Acepta eso, o muestra un aviso de «Actualización disponible» que llame a `skipWaiting` y recargue, como en el ejemplo. Llamar a `skipWaiting` sin condiciones puede mezclar páginas antiguas con código nuevo.
- **Ten una salida de emergencia.** Entrega una forma de desregistrar o reemplazar un service worker roto, y nunca guardes en caché el propio script del service worker con tiempos de vida largos en la caché HTTP.
- **Elige las estrategias de contenido por recurso.** Primero la red para las listas de trabajos, stale-while-revalidate para los datos de referencia, primero la caché para los recursos con hash. El offline cookbook de Jake Archibald cataloga estas estrategias.
- **Diseña los estados sin conexión.** Muestra qué está en caché, marca los datos con su antigüedad y encola los cambios de la persona usuaria para sincronizarlos después en lugar de fallar en silencio.
- **Usa una biblioteca para la fontanería.** Workbox ofrece la precarga en caché, el enrutamiento y una función auxiliar de ruta de navegación que sirve el shell en las navegaciones.
- **Mide.** Vigila por separado las métricas de la primera visita y de las visitas repetidas; el patrón mejora unas y puede empeorar las otras.

## Usos conocidos

- La guía y los ejemplos de Progressive Web Apps de Google presentaron el modelo, y Workbox lo implementa con precarga en caché y rutas de navegación.
- El service worker de Angular sirve desde su caché un documento índice configurado para las peticiones de navegación, que es el modelo de shell de aplicación en forma de framework.
- Muchas aplicaciones de página única desplegadas en alojamientos estáticos sirven el mismo `index.html` para cada ruta, la mitad del lado del servidor de la misma idea.
- La configuración original del service worker de Create React App guardaba de antemano el build en caché y respondía las navegaciones con un respaldo a `index.html`, un shell de aplicación con otro nombre.

## Patrones relacionados

- [Pantalla esqueleto](../pantalla-esqueleto/): rellena el área de contenido del shell con marcadores mientras cargan los datos.
- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): la alternativa para las primeras visitas y la indexación; a menudo se combinan, con el servidor enviando primero el shell por flujo.
- [Generación de sitios estáticos](../generación-de-sitios-estáticos/): encaja mejor con los sitios cargados de contenido y mayormente estáticos.
- [Arquitectura de islas](../arquitectura-de-islas/): páginas dibujadas en el servidor con regiones interactivas aisladas, el énfasis opuesto al de un shell dibujado en el cliente.
- [Mejora progresiva](../mejora-progresiva/): trata el service worker y el shell sin conexión como una mejora sobre una base que funciona.
- [Caché lateral](../caché-lateral/): las estrategias de caché del contenido dentro del service worker siguen la misma lógica de lectura.
- [Degradación elegante](../degradación-elegante/): el shell sigue funcionando, con contenido reducido, cuando falla la red.
- [Microfrontends](../microfrontends/): un shell de aplicación a menudo aloja en su área de contenido microfrontends desplegados de forma independiente.

## Referencias y lecturas adicionales

- Addy Osmani y Matt Gaunt, «Instant Loading Web Apps with an Application Shell Architecture», blog de Chrome for Developers. <https://developer.chrome.com/blog/app-shell>
- Chrome for Developers, «Service workers and the application shell model», documentación de Workbox. <https://developer.chrome.com/docs/workbox/app-shell-model>
- web.dev, «Architecture», curso Learn PWA. <https://web.dev/learn/pwa/architecture>
- Alex Russell, «Progressive Web Apps: Escaping Tabs Without Losing Our Soul», Infrequently Noted, 2015. <https://infrequently.org/2015/06/progressive-apps-escaping-tabs-without-losing-our-soul/>
- Jake Archibald, «The Offline Cookbook», web.dev (ahora titulado «Common techniques to build offline applications»). <https://web.dev/articles/offline-cookbook>
- Jeremy Keith, *Going Offline*, A Book Apart, 2018. <https://abookapart.com/products/going-offline>
- MDN Web Docs, «Service Worker API». <https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API>
- Chrome for Developers, «workbox-routing». <https://developer.chrome.com/docs/workbox/modules/workbox-routing>
- Wikipedia, «Progressive web app». <https://en.wikipedia.org/wiki/Progressive_web_app>
