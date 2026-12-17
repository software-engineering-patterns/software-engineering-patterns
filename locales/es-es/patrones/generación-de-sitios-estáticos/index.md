---
title: Generación de sitios estáticos
slug: generación-de-sitios-estáticos
category: user-interface
kind: pattern
summary: Dibuja cada página como archivos HTML simples en tiempo de build, y después sirve esos archivos desde una CDN o un servidor de archivos sin ningún dibujado por petición.
aliases:
  - SSG
  - Renderizado estático
  - Prerrenderizado
  - Static Site Generation
  - Static Rendering
  - Prerendering
tags:
  - rendering
  - build-time
  - web-performance
  - jamstack
related:
  - renderizado-del-lado-del-servidor
  - arquitectura-de-islas
  - mejora-progresiva
  - caché-lateral
  - caché-de-lectura-directa
  - shell-de-aplicación
---
# Generación de sitios estáticos

## Resumen

La generación de sitios estáticos (SSG, por static site generation) mueve el dibujado del momento de la petición en el momento del build. Un paso de build obtiene el contenido, ejecuta tus plantillas o componentes y escribe un archivo HTML completo para cada URL. En producción, una CDN o un servidor web simple entrega esos archivos, así que una vista de página no cuesta código de aplicación ni consultas a la base de datos.

## También conocido como

SSG, renderizado estático (static rendering), prerrenderizado (prerendering). Las herramientas se llaman [generadores de sitios estáticos](https://en.wikipedia.org/wiki/Static_site_generator). La arquitectura más amplia de páginas construidas de antemano más APIs y JavaScript del cliente se ha comercializado como Jamstack.

## Intención

Servir las páginas tan rápido, tan barato y de forma tan fiable como lo permite la web, haciendo todo el trabajo de dibujo una vez por cambio en lugar de una vez por visita.

## Problema

Una tienda de equipo para actividades al aire libre tiene una sección de «guías»: 3000 artículos sobre cómo elegir tiendas de campaña, cómo abrigarse por capas para el frío y cómo mantener los hornillos. Cada guía cambia unas cuantas veces al año. Hoy la sección se ejecuta sobre la misma aplicación con dibujado en el servidor que el checkout. Cada vista de página consulta la base de datos de contenido, dibuja plantillas y devuelve HTML, aunque la respuesta para una URL dada es idéntica para cada visitante durante meses.

Cuando una newsletter popular sobre actividades al aire libre enlaza una guía, el tráfico se multiplica por cincuenta. Los servidores de aplicación se disparan, la base de datos compartida se ralentiza y el checkout se ralentiza junto con ella. El equipo añade una caché de páginas y después pelea con bugs de invalidación de caché. Mientras tanto, la factura de alojamiento del sitio crece con el tráfico por un contenido que nunca cambia.

El desperdicio es evidente: el sistema calcula el mismo HTML millones de veces cuando podría calcularlo una sola vez.

## Contexto y fuerzas

- **La mayoría de las páginas cambian mucho menos a menudo de lo que se leen.** La documentación, los blogs, las páginas de marketing y los catálogos se leen órdenes de magnitud más de lo que se escriben.
- **Los archivos son lo más barato de servir.** Una [red de entrega de contenido](https://en.wikipedia.org/wiki/Content_delivery_network) sirve archivos estáticos desde ubicaciones en el borde cerca de las personas usuarias, con una escala casi ilimitada.
- **Menos piezas móviles significan menos caídas.** Sin un servidor de runtime ni una base de datos en el camino de la petición, queda poco que pueda fallar o ser atacado.
- **La frescura sigue importando.** Las personas editoras quieren los cambios en vivo en minutos, y algunos datos (precios, existencias) cambian constantemente.
- **Los builds llevan tiempo.** Dibujar 100 000 páginas en cada edición es lento y un desperdicio.
- **Parte del contenido es personal.** Un saludo con sesión iniciada o el recuento del carrito no se pueden hornear en un archivo compartido.

## Solución

Separa el dibujado del servicio. En tiempo de build, un generador enumera cada ruta, carga los datos que cada una necesita, dibuja el HTML y lo escribe en un directorio de salida junto con los recursos. Un paso de despliegue sube ese directorio al alojamiento estático e invalida o versiona los archivos que cambiaron. Los cambios de contenido disparan un build nuevo, ya sea completo o solo para las páginas afectadas.

Los participantes son:

- **Fuentes de contenido.** Archivos Markdown, un CMS headless, una API de productos o una base de datos, que solo se leen durante el build.
- **Enumerador de rutas.** Produce la lista completa de URLs que hay que dibujar, por ejemplo una por cada slug de guía.
- **Dibujador.** Plantillas o componentes que convierten datos en HTML, el mismo código que usarías para el [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/).
- **Directorio de salida.** HTML, CSS, JavaScript, imágenes, un sitemap y redirecciones, listos para subirse.
- **Alojamiento estático o CDN.** Sirve los archivos directamente, con tiempos de vida largos en caché para los recursos con hash y cortos para el HTML.
- **Disparador de rebuild.** Un webhook del CMS, un push de git o un horario que inicia un build completo o incremental.

Todo lo que deba ser personal o en vivo se pone encima en el navegador: un script pequeño obtiene el recuento del carrito, o una isla hidrata un indicador de existencias. La página en sí sigue siendo la misma para todos.

## Estructura

```mermaid
flowchart LR
    CMS[(Content sources)] --> Build
    subgraph Build[Build step]
        Routes[Enumerate routes] --> Render[Render HTML per route]
        Render --> Out[dist/ folder]
    end
    Out -->|upload| CDN[CDN edge locations]
    CMS -. webhook on publish .-> Build
    User[Browser] -->|GET /guides/tents| CDN
    User -. optional fetch for live data .-> API[Live API]
```

El build lee de las fuentes de contenido y escribe archivos. Las peticiones nunca llegan al build ni al almacén de contenido; se detienen en la CDN. Cuando una persona editora publica, un webhook inicia un rebuild de las rutas afectadas, y el despliegue cambia los archivos por los nuevos. Los datos en vivo o personales, si los hay, vienen de una API aparte que llama el navegador.

## Ejemplo

Este script de build en TypeScript genera la sección de guías. Dibuja cada guía, se salta los archivos cuyo contenido no cambió (para que la CDN conserve sus cachés y los despliegues se mantengan pequeños) y escribe un sitemap. Solo usa módulos integrados de Node.

```typescript
// build-guides.ts
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

interface Guide {
  slug: string;
  title: string;
  summary: string;
  bodyHtml: string;   // already sanitized by the CMS
  updatedAt: string;  // ISO 8601
}

const OUT_DIR = "dist";
const SITE = "https://www.outdoor-supply.example";

const escapeHtml = (s: string): string =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

function renderGuide(guide: Guide): string {
  const updated = new Date(guide.updatedAt).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>${escapeHtml(guide.title)} | Outdoor Supply Co.</title>
  <meta name="description" content="${escapeHtml(guide.summary)}">
  <link rel="canonical" href="${SITE}/guides/${guide.slug}/">
  <link rel="stylesheet" href="/assets/site.4f9c2a.css">
</head>
<body>
  <main>
    <h1>${escapeHtml(guide.title)}</h1>
    <p><time datetime="${guide.updatedAt}">Updated ${updated}</time></p>
    <article>${guide.bodyHtml}</article>
  </main>
  <script type="module" src="/assets/cart-badge.js"></script>
</body>
</html>`;
}

async function fetchGuides(): Promise<Guide[]> {
  const response = await fetch("https://cms.internal/api/guides?status=published", {
    headers: { authorization: `Bearer ${process.env.CMS_TOKEN ?? ""}` },
  });
  if (!response.ok) throw new Error(`CMS returned ${response.status}`);
  return (await response.json()) as Guide[];
}

async function writeIfChanged(file: string, content: string): Promise<boolean> {
  const existing = await readFile(file, "utf8").catch(() => undefined);
  if (existing === content) return false;
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, content, "utf8");
  return true;
}

export async function buildGuides(onlySlugs?: Set<string>): Promise<string[]> {
  const guides = await fetchGuides();
  const changed: string[] = [];

  for (const guide of guides) {
    if (onlySlugs && !onlySlugs.has(guide.slug)) continue;
    const file = path.join(OUT_DIR, "guides", guide.slug, "index.html");
    if (await writeIfChanged(file, renderGuide(guide))) changed.push(`/guides/${guide.slug}/`);
  }

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${guides.map((g) => `  <url><loc>${SITE}/guides/${g.slug}/</loc><lastmod>${g.updatedAt}</lastmod></url>`).join("\n")}
</urlset>`;
  if (await writeIfChanged(path.join(OUT_DIR, "sitemap.xml"), sitemap)) changed.push("/sitemap.xml");

  return changed;
}
```

Un build completo se ejecuta en la CI en cada merge. Para los cambios editoriales, un pequeño gestor de webhook vuelve a construir solo la guía publicada y purga de la CDN solo esas URLs. Las funciones `purgeCdnPaths` y `uploadToCdn` representan la API de tu proveedor de alojamiento.

```typescript
// on-publish.ts, runs as a serverless function or a CI job
import { buildGuides } from "./build-guides.js";

interface PublishEvent { type: "guide.published" | "guide.unpublished"; slug: string }

declare function uploadToCdn(paths: string[]): Promise<void>;
declare function purgeCdnPaths(paths: string[]): Promise<void>;

export async function handlePublish(event: PublishEvent): Promise<{ rebuilt: string[] }> {
  if (event.type === "guide.unpublished") {
    // Removing pages safely needs a full build so links and the sitemap stay consistent.
    const rebuilt = await buildGuides();
    await uploadToCdn(rebuilt);
    await purgeCdnPaths([...rebuilt, `/guides/${event.slug}/`]);
    return { rebuilt };
  }

  const rebuilt = await buildGuides(new Set([event.slug]));
  if (rebuilt.length > 0) {
    await uploadToCdn(rebuilt);
    await purgeCdnPaths(rebuilt);
  }
  return { rebuilt };
}
```

El único JavaScript que entrega la página de una guía es `cart-badge.js`, que obtiene de una API el recuento del carrito del visitante después de la carga. Todo lo demás es un archivo que cualquier CDN puede servir en milisegundos, y que sigue funcionando si el CMS, el sistema de build o la API del carrito están caídos.

## Cuándo usarlo

- El contenido es el mismo para cada visitante y cambia mucho menos a menudo de lo que se lee: documentación, blogs, sitios de marketing, centros de ayuda, guías, registros de cambios.
- Necesitas sobrevivir a picos de tráfico sin escalar servidores, o quieres costes de alojamiento que casi no se muevan con el tráfico.
- Quieres una superficie de ataque mínima y una disponibilidad muy alta, sin servidor de aplicación en el camino de la petición.
- El número de páginas está acotado y se puede enumerar en tiempo de build.
- Las personas editoras pueden aceptar que los cambios salgan en vivo después de un build, típicamente de segundos a minutos.

## Cuándo no usarlo

- Las páginas están personalizadas, dependen de permisos o se construyen a partir de parámetros de consulta con combinaciones ilimitadas (resultados de búsqueda, páginas de cuenta). Usa el [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/).
- Los datos deben estar frescos al segundo, como los niveles de existencias, las pujas de una subasta o los marcadores en vivo, y son el contenido principal de la página.
- El sitio tiene millones de páginas que cambian constantemente, así que ni los builds incrementales pueden seguirle el paso. Considera en su lugar el dibujado bajo demanda con caché.
- Tu equipo de contenido necesita previsualizar al instante los borradores sin publicar y no tienes un entorno de previsualización aparte.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La respuesta más rápida posible: archivos desde una caché cercana en el borde | El contenido queda obsoleto entre un cambio y el siguiente build |
| Escala con el tráfico casi sin coste | El tiempo de build crece con el número de páginas; los sitios grandes necesitan builds incrementales |
| Muy pocos puntos de fallo en tiempo de ejecución y poco que atacar | Los datos personales o en vivo necesitan lógica aparte del lado del cliente o en el borde |
| Alojamiento simple, reversión fácil volviendo a desplegar un build anterior | Cada URL posible debe conocerse en tiempo de build |
| Las páginas funcionan sin JavaScript y son trivialmente rastreables | Borrar o renombrar páginas requiere cuidado con las redirecciones y las cachés |

La tensión central está entre la frescura y el coste. Dibujar en tiempo de build hace que cada petición sea casi gratis, y significa que cada página es una instantánea de los datos en el momento del build. Los builds incrementales, la revalidación bajo demanda y las pequeñas peticiones del lado del cliente para los fragmentos en vivo te permiten cambiar un poco de complejidad por mucha frescura. Cuando la mayor parte de una página necesita estar fresca, estás peleando con el patrón y deberías dibujar por petición.

## Notas de implementación

- **Versiona los recursos, no el HTML.** Dales al CSS y al JavaScript nombres de archivo con un hash del contenido y tiempos de vida en caché de un año; dale al HTML tiempos de vida cortos o púrgalo al desplegar.
- **Haz incrementales los builds.** Lleva el registro de qué contenido usa cada página, vuelve a construir solo las páginas afectadas y sáltate la escritura de la salida que no cambió, como hace el ejemplo.
- **Considera la regeneración bajo demanda.** Incremental Static Regeneration en Next.js y funciones parecidas dibujan una página en la primera petición, la guardan en caché y la regeneran en segundo plano después de un tiempo o bajo demanda. Esto combina SSG con el comportamiento de una [Caché de lectura directa](../caché-de-lectura-directa/).
- **Mantén atómicos los despliegues.** Sube un build completo bajo un prefijo nuevo y cambia el tráfico de una vez, para que los visitantes nunca vean una mezcla de páginas antiguas y nuevas.
- **Planifica las eliminaciones.** Genera redirecciones para las páginas renombradas y una página 404; purga de la CDN las URLs eliminadas.
- **Añade la interactividad con moderación.** Hidrata solo las partes que la necesitan, usando la [Arquitectura de islas](../arquitectura-de-islas/) o la [Mejora progresiva](../mejora-progresiva/) simple.
- **Haz que el build falle de forma ruidosa.** Un error de la API de contenido debería detener el despliegue, no publicar medio sitio.

## Usos conocidos

- Jekyll (el motor detrás de GitHub Pages), Hugo y Eleventy son generadores de sitios estáticos muy usados.
- Astro, Gatsby y Next.js (con exportación estática o Incremental Static Regeneration) generan páginas estáticas a partir de componentes.
- Docusaurus y muchas otras herramientas de documentación publican la documentación de productos como sitios estáticos.
- GitHub Pages, Netlify, Cloudflare Pages y Amazon S3 con CloudFront son alojamientos comunes para los sitios generados.

## Patrones relacionados

- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): el mismo dibujado hecho por petición; úsalo cuando las páginas difieren por visitante o deben estar frescas.
- [Arquitectura de islas](../arquitectura-de-islas/): añade regiones interactivas a las páginas estáticas sin hidratar toda la página.
- [Mejora progresiva](../mejora-progresiva/): el HTML estático es la base que los scripts mejoran.
- [Caché de lectura directa](../caché-de-lectura-directa/): el análogo en tiempo de ejecución de la regeneración estática bajo demanda.
- [Caché lateral](../caché-lateral/): otra forma de evitar el trabajo de dibujo repetido, en el momento de la petición en lugar del build.
- [Shell de aplicación](../shell-de-aplicación/): un marco estático guardado en caché para aplicaciones dibujadas en el cliente, en lugar de páginas de contenido construidas de antemano.

## Referencias y lecturas adicionales

- Jason Miller y Addy Osmani, «Rendering on the Web», web.dev. <https://web.dev/articles/rendering-on-the-web>
- Lydia Hallie y Addy Osmani, «Static Rendering», en *Learning Patterns*, patterns.dev.
- Mathias Biilmann y Phil Hawksworth, *Modern Web Development on the JAMstack*, O'Reilly Media, 2019.
- Documentación de Next.js, «Incremental Static Regeneration (ISR)». <https://nextjs.org/docs/app/guides/incremental-static-regeneration>
- Sitio de la comunidad Jamstack. <https://jamstack.org/>
- Documentación de Eleventy. <https://www.11ty.dev/>
- Documentación de Hugo. <https://gohugo.io/>
- Wikipedia, «Static site generator». <https://en.wikipedia.org/wiki/Static_site_generator>
- Wikipedia, «Static web page». <https://en.wikipedia.org/wiki/Static_web_page>
