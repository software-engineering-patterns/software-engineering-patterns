---
title: Arquitectura de islas
slug: arquitectura-de-islas
category: user-interface
kind: pattern
summary: Dibuja una página como HTML estático en el servidor e hidrata solo las pequeñas regiones interactivas, cada una como una isla independiente, en lugar de arrancar una aplicación de JavaScript para toda la página.
aliases:
  - Islas de componentes
  - Hidratación parcial
  - Islands Architecture
  - Component Islands
  - Partial Hydration
tags:
  - rendering
  - hydration
  - web-performance
  - javascript
related:
  - renderizado-del-lado-del-servidor
  - generación-de-sitios-estáticos
  - mejora-progresiva
  - microfrontends
  - carga-diferida
  - shell-de-aplicación
---
# Arquitectura de islas

## Resumen

La arquitectura de islas trata una página web como un mar de HTML estático dibujado en el servidor con unas cuantas islas de interactividad. Cada isla es un componente autocontenido que entrega su propio JavaScript y se hidrata por su cuenta, en su propio momento. Todo lo demás en la página se queda como HTML simple que no le cuesta nada de ejecución al navegador.

## También conocido como

Islas de componentes (Component Islands), el término que acuñó Katie Sylor-Miller, de Etsy, en 2019. Hidratación parcial (Partial Hydration) e hidratación selectiva (Selective Hydration) describen la técnica central: hidratar partes de la página en lugar de toda.

## Intención

Entregar páginas cargadas de contenido con la velocidad del HTML estático, conservando una interactividad rica donde se necesita, haciendo que el coste de JavaScript sea proporcional a las partes interactivas de la página y no a la página completa.

## Problema

Imagina la página de un producto en una tienda de equipo para actividades al aire libre. Tiene un encabezado, migas de pan, una descripción larga, especificaciones, una galería de fotos, un selector de talla con un botón «Añadir al carrito», reseñas de clientes y un pie de página. Quizá un 10 % reacciona a la entrada de la persona usuaria.

El equipo la construyó con una configuración típica de [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/) para un framework de componentes. El servidor dibuja la página completa a HTML, que llega rápido. Después el navegador descarga el JavaScript de cada componente de la página, incluidos la descripción y el pie de página, e [hidrata](https://en.wikipedia.org/wiki/Hydration_(web_development)) todo el árbol: vuelve a ejecutar cada componente para conectar los gestores de eventos y reconstruir el estado en memoria. En un teléfono de gama media, eso tarda varios segundos. Durante ese tiempo el botón «Añadir al carrito» está visible y muerto, y los toques se pierden o se retrasan. Interaction to Next Paint, una de las Core Web Vitals, sale fatal.

El problema es estructural. La hidratación en el modelo clásico es de todo o nada: una raíz, un bundle, una pasada. Las partes estáticas de la página pagan el mismo impuesto de JavaScript que las interactivas.

## Contexto y fuerzas

- **La mayor parte del contenido es estático.** Los artículos, las descripciones de productos, la documentación y las páginas de marketing son sobre todo texto e imágenes que nunca cambian después de dibujarse.
- **La interactividad sigue siendo esencial.** Los carritos, las cajas de búsqueda, los carruseles y los formularios de comentarios necesitan código real del lado del cliente.
- **JavaScript es el byte más caro.** Hay que descargarlo, analizarlo, compilarlo y ejecutarlo en el hilo principal, y los teléfonos son mucho más lentos para eso que los portátiles.
- **A quienes desarrollan les gustan los componentes.** Los equipos quieren escribir toda la página en un solo modelo de componentes, con layouts y props compartidos, en lugar de cambiarse a scripts escritos a mano.
- **No toda isla es urgente.** Un botón del carrito importa de inmediato; un carrusel de reseñas muy por debajo del primer pantallazo puede esperar hasta que se desplace a la vista.
- **Las islas están aisladas.** Si las islas comparten mucho estado del cliente, la arquitectura te pelea.

## Solución

Dibuja toda la página en el servidor (en el momento de la petición o en el build) a HTML. Mientras dibujas, marca cada componente interactivo como una isla: emite su HTML dibujado en el servidor junto con un marcador de posición que registra qué componente es, sus props serializadas y cuándo debe hidratarse. Entrega un cargador diminuto que encuentra los marcadores y, para cada uno, carga solo el código de ese componente e hidrata solo ese subárbol.

Los participantes son:

- **Shell estático.** El HTML de la página dibujado en el servidor, incluido el HTML inicial de cada isla. No entrega JavaScript propio.
- **Isla.** Un componente interactivo con su propio módulo de entrada y sus props serializadas. Se hidrata de forma independiente de las demás islas.
- **Marcador de isla.** Un elemento o un conjunto de atributos en el HTML que nombra el componente, lleva sus props y declara la estrategia de hidratación.
- **Cargador de islas.** Un pequeño script del cliente que descubre los marcadores y programa la hidratación: de inmediato, cuando el navegador está desocupado, cuando la isla pasa a ser visible o cuando coincide una media query.
- **Dibujador.** El código del lado del servidor (a menudo un framework como Astro o Fresh) que dibuja los componentes y emite los marcadores.

Jason Miller, quien popularizó el término en 2020, lo contrasta con la hidratación progresiva de una sola aplicación: las islas son raíces separadas, así que una isla lenta o rota no puede bloquear a otra, y el contenido estático nunca pasa a formar parte de ningún árbol de JavaScript.

## Estructura

```mermaid
flowchart LR
    subgraph Server
        Page[Page template] --> Renderer
        Renderer --> HTML[HTML with island markers]
    end
    HTML --> Browser
    subgraph Browser
        Static[Static HTML: header, text, footer]
        I1[Island: AddToCart, hydrate on load]
        I2[Island: Reviews, hydrate when visible]
        Loader[Island loader]
    end
    Loader -->|"import('/islands/add-to-cart.js')"| I1
    Loader -->|"IntersectionObserver, then import"| I2
```

El servidor produce HTML completo, así que la página se puede leer antes de que se ejecute cualquier script. El cargador busca los marcadores, y para cada isla aplica la estrategia declarada. La isla de «Añadir al carrito» se carga de inmediato. La isla de reseñas espera un callback de un [IntersectionObserver](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API), así que su código nunca se descarga si el cliente se va antes de desplazarse. El encabezado, la descripción y el pie de página nunca se hidratan.

## Ejemplo

Frameworks como Astro implementan las islas por ti, pero el mecanismo es lo bastante pequeño para mostrarlo directamente. Primero, una función auxiliar del lado del servidor dibuja un marcador de isla alrededor del HTML del componente generado en el servidor. Las props se serializan como JSON en un atributo y se escapan.

```typescript
// server/islands.ts
export type HydrationStrategy = "load" | "idle" | "visible";

const escapeAttribute = (value: string): string =>
  value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");

export function island<P extends object>(
  name: string,
  props: P,
  serverHtml: string,
  strategy: HydrationStrategy = "load",
): string {
  return `<div data-island="${name}" data-strategy="${strategy}" data-props="${escapeAttribute(
    JSON.stringify(props),
  )}">${serverHtml}</div>`;
}

// server/product-page.ts
import { island } from "./islands.js";
import { renderAddToCart } from "../islands/add-to-cart.js";
import { renderReviews } from "../islands/reviews.js";

interface Product {
  sku: string;
  name: string;
  descriptionHtml: string;
  sizes: string[];
  reviewCount: number;
}

export function renderProductPage(product: Product): string {
  const cartProps = { sku: product.sku, sizes: product.sizes };
  const reviewProps = { sku: product.sku, total: product.reviewCount };
  return `<!doctype html>
<html lang="en">
<head><title>${product.name}</title><script type="module" src="/islands/loader.js"></script></head>
<body>
  <h1>${product.name}</h1>
  <article>${product.descriptionHtml}</article>
  ${island("add-to-cart", cartProps, renderAddToCart(cartProps), "load")}
  ${island("reviews", reviewProps, renderReviews(reviewProps), "visible")}
</body>
</html>`;
}
```

Cada módulo de isla exporta un dibujador para el servidor que produce HTML simple, y una función `hydrate` que le da vida a ese mismo HTML en el navegador. El HTML del servidor es útil aunque la hidratación nunca ocurra: aquí es un formulario real que envía los datos al endpoint del carrito.

```typescript
// islands/add-to-cart.ts
export interface AddToCartProps { sku: string; sizes: string[] }

export function renderAddToCart({ sku, sizes }: AddToCartProps): string {
  const options = sizes.map((s) => `<option value="${s}">${s}</option>`).join("");
  return `<form method="post" action="/cart">
    <input type="hidden" name="sku" value="${sku}">
    <select name="size">${options}</select>
    <button type="submit">Add to cart</button>
    <output aria-live="polite"></output>
  </form>`;
}

export function hydrate(root: HTMLElement, props: AddToCartProps): void {
  const form = root.querySelector("form")!;
  const status = root.querySelector("output")!;
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const size = new FormData(form).get("size");
    const response = await fetch("/api/cart/items", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ sku: props.sku, size, quantity: 1 }),
    });
    status.textContent = response.ok ? "Added to your cart." : "Could not add the item. Please try again.";
  });
}
```

El cargador es el único script que incluye cada página. Asocia los nombres de las islas con módulos importados de forma dinámica, así que el código de cada isla es un fragmento aparte.

```typescript
// islands/loader.ts
type IslandModule = { hydrate: (root: HTMLElement, props: unknown) => void };

const registry: Record<string, () => Promise<IslandModule>> = {
  "add-to-cart": () => import("./add-to-cart.js") as Promise<IslandModule>,
  reviews: () => import("./reviews.js") as Promise<IslandModule>,
};

async function hydrateIsland(root: HTMLElement): Promise<void> {
  const name = root.dataset.island ?? "";
  const load = registry[name];
  if (!load) return console.warn(`Unknown island "${name}"`);
  try {
    const module = await load();
    module.hydrate(root, JSON.parse(root.dataset.props ?? "{}"));
  } catch (error) {
    console.error(`Island "${name}" failed to hydrate; server HTML stays in place`, error);
  }
}

function schedule(root: HTMLElement): void {
  switch (root.dataset.strategy) {
    case "idle":
      if ("requestIdleCallback" in window) requestIdleCallback(() => void hydrateIsland(root));
      else setTimeout(() => void hydrateIsland(root), 200);
      break;
    case "visible": {
      const observer = new IntersectionObserver((entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          observer.disconnect();
          void hydrateIsland(root);
        }
      }, { rootMargin: "200px" });
      observer.observe(root);
      break;
    }
    default:
      void hydrateIsland(root);
  }
}

document.querySelectorAll<HTMLElement>("[data-island]").forEach(schedule);
```

En esta página, el navegador descarga el cargador y la isla del carrito de inmediato, la isla de reseñas solo si el cliente se desplaza cerca de ella, y nada en absoluto para el título y la descripción. Un fallo en una isla deja en su lugar el HTML del servidor y no afecta a la otra.

## Cuándo usarlo

- Sitios cargados de contenido: editoriales, documentación, marketing, páginas de productos y de categorías de comercio electrónico, blogs.
- Páginas donde las regiones interactivas son pequeñas, pocas y mayormente independientes entre sí.
- Audiencias con teléfonos o redes lentos, donde el tiempo de ejecución de JavaScript domina la capacidad de respuesta.
- Quieres un modelo de escritura basado en componentes sin pagar por el dibujado del lado del cliente de toda la página.
- La visibilidad en los motores de búsqueda y un primer pintado rápido importan tanto como la interactividad.

## Cuándo no usarlo

- Aplicaciones muy interactivas como editores, paneles de control, chats o herramientas de diseño, donde la mayor parte de la pantalla tiene estado. Una [aplicación de página única](https://en.wikipedia.org/wiki/Single-page_application) o el SSR completo con hidratación encajan mejor.
- Las islas necesitan compartir mucho estado, como un panel de filtros que reescribe una cuadrícula de resultados en cada pulsación. Coordinar muchas islas cuesta más que una sola raíz.
- La navegación del lado del cliente con estado persistente entre páginas es un requisito central (por ejemplo, un reproductor de música que sigue sonando). Las páginas con islas normalmente son aplicaciones de varias páginas.
- Tu equipo está comprometido con un framework cuyo dibujador de servidor no puede emitir raíces independientes, y el coste de cambiar supera la ganancia de rendimiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El coste de JavaScript escala con la interactividad, no con el tamaño de la página | Compartir estado entre islas necesita fontanería explícita (eventos, almacenes, URLs) |
| Primer pintado rápido e interactividad temprana para las partes que importan | Navegaciones de página completa por omisión; las transiciones tipo aplicación requieren trabajo extra |
| El contenido estático funciona sin JavaScript y se puede indexar por completo | Decidir las fronteras y las estrategias de las islas es una tarea de diseño por sí misma |
| Las islas fallan de forma independiente | Cada isla repite parte del runtime del framework a menos que el bundler lo comparta |
| Las estrategias diferidas evitan cargar código que la persona usuaria nunca necesita | Herramientas menos maduras y menos ejemplos que los frameworks de SPA |

La tensión central está entre el rendimiento a nivel de página y la cohesión a nivel de aplicación. Un solo árbol hidratado hace fáciles el estado entre componentes, las transiciones y el enrutamiento, y lo cobra en cada vista de página. Las islas hacen barata cada página y te pasan a ti el coste de la coordinación cada vez que dos partes interactivas necesitan hablar. Elige islas cuando la página es sobre todo un documento; elige una sola aplicación cuando la página es sobre todo una aplicación.

## Notas de implementación

- **Haz que el HTML del servidor tenga sentido.** Dibuja formularios y enlaces reales dentro de las islas para que funcionen antes de la hidratación. Esto es [Mejora progresiva](../mejora-progresiva/) aplicada por componente.
- **Escapa las props serializadas.** Las props viajan a través de atributos HTML o de JSON en línea; escápalas, y nunca serialices secretos.
- **Elige las estrategias a propósito.** Hidrata al cargar los controles del primer pantallazo, al hacerse visibles los widgets de más abajo, y en tiempo desocupado los extras del estilo de la analítica.
- **Comparte el estado a través de la plataforma.** Los eventos personalizados del DOM, la URL o un diminuto almacén de señales compartido funcionan entre islas. Si las islas necesitan sincronización constante en ambos sentidos, fusiónalas en una sola isla.
- **Cuidado con los desajustes de hidratación.** El servidor y el cliente deben dibujar el mismo marcado para las mismas props; las fechas, los IDs aleatorios y el formato regional son culpables comunes.
- **Las islas de servidor invierten la idea.** Algunos frameworks también permiten que una página mayormente estática difiera una pequeña región personalizada a una petición posterior al servidor, lo que combina las islas con la [Generación de sitios estáticos](../generación-de-sitios-estáticos/) y la caché.

## Usos conocidos

- Astro construye las páginas como HTML estático por omisión e hidrata los componentes marcados con las directivas `client:load`, `client:idle`, `client:visible` o `client:media`.
- Fresh, un framework web para Deno, dibuja en el servidor y entrega JavaScript solo para los componentes que se colocan en su directorio de islas.
- El trabajo de arquitectura de front end de Etsy es donde Katie Sylor-Miller usó por primera vez el término «islas de componentes», según le reconoce Jason Miller.
- Eleventy ofrece un web component `is-land` para la hidratación al estilo de islas en sitios estáticos.

## Patrones relacionados

- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): produce el HTML; el SSR clásico lo hidrata todo, las islas solo hidratan partes.
- [Generación de sitios estáticos](../generación-de-sitios-estáticos/): las islas funcionan bien en páginas dibujadas en tiempo de build.
- [Mejora progresiva](../mejora-progresiva/): el principio que las islas aplican con granularidad de componente.
- [Microfrontends](../microfrontends/): también compone partes independientes de una página, pero para darles autonomía a los equipos y no para ahorrar JavaScript.
- [Carga diferida](../carga-diferida/): la idea de diferir que está detrás de las estrategias de hidratación al hacerse visible y en tiempo desocupado.
- [Shell de aplicación](../shell-de-aplicación/): el énfasis opuesto, guardar en caché un shell de JavaScript para una navegación tipo aplicación.

## Referencias y lecturas adicionales

- Jason Miller, «Islands Architecture», jasonformat.com, 2020. <https://jasonformat.com/islands-architecture/>
- Lydia Hallie y Addy Osmani, «Islands Architecture», en *Learning Patterns*, patterns.dev.
- Jason Miller y Addy Osmani, «Rendering on the Web», web.dev. <https://web.dev/articles/rendering-on-the-web>
- Documentación de Astro, «Islands architecture». <https://docs.astro.build/en/concepts/islands/>
- Documentación de Astro, «Template directives reference». <https://docs.astro.build/en/reference/directives-reference/>
- Documentación de Fresh. <https://fresh.deno.dev/>
- web.dev, «Interaction to Next Paint (INP)». <https://web.dev/articles/inp>
- Wikipedia, «Hydration (web development)». <https://en.wikipedia.org/wiki/Hydration_(web_development)>
