---
title: Microfrontends
slug: microfrontends
category: user-interface
kind: pattern
summary: Divide un front end web en aplicaciones que se construyen y despliegan de forma independiente, cada una a cargo de un solo equipo de punta a punta, y compónlas en una sola experiencia en el navegador o en el servidor.
aliases:
  - Micro frontends
  - Micro-Frontends
  - Micro Frontends
  - Microfrontends
tags:
  - frontend-architecture
  - team-topology
  - independent-deployment
  - composition
related:
  - arquitectura-de-microservicios
  - backends-para-frontends
  - shell-de-aplicación
  - ley-de-conway
  - equipo-alineado-al-flujo
  - aplicación-higuera-estranguladora
  - monolito-modular
  - renderizado-del-lado-del-servidor
---
# Microfrontends

## Resumen

Los microfrontends aplican a la interfaz de usuario la idea detrás de los microservicios. En lugar de una gran base de código de front end que todos los equipos editan, divides la interfaz siguiendo las líneas del negocio en aplicaciones más pequeñas que se construyen, se prueban y se despliegan de forma independiente, y después las compones en lo que la persona usuaria ve como un solo producto. Cada equipo es dueño de una rebanada del producto, desde la base de datos hasta los píxeles.

## También conocido como

Micro frontends, Micro-Frontends. Algunos equipos describen un sabor específico, como «rebanadas verticales» (vertical slices) o «integración del front end mediante web components», pero esas son decisiones de implementación dentro del mismo patrón.

## Intención

Permitir que varios equipos autónomos entreguen partes de un mismo producto web con sus propios tiempos y sus propias decisiones técnicas, sin que un tren de releases compartido del front end se convierta en el cuello de botella.

## Problema

Imagina una tienda en línea con cinco equipos de producto: búsqueda, detalle de producto, checkout, cuenta y recomendaciones. En el back end ya se ejecutan servicios separados. En el front end comparten una sola [aplicación de página única](https://en.wikipedia.org/wiki/Single-page_application) con un repositorio, un build, un árbol de dependencias y un pipeline de despliegue.

Ahora cada release necesita que todo el front end esté en verde. El equipo de checkout no puede publicar una corrección a un formulario de pago hasta que el equipo de búsqueda termine una refactorización a medio fusionar. Actualizar el framework de interfaz requiere un esfuerzo coordinado entre los cinco equipos. El bundle crece cada trimestre porque nadie se siente responsable del todo. La propiedad de las carpetas compartidas como `components/` y `utils/` es borrosa, así que todos las editan y nadie se atreve a borrar nada.

La división del back end les dio autonomía a los equipos, y el front end se la quitó de nuevo sin hacer ruido. Tienes un [Monolito distribuido](../monolito-distribuido/) al revés: servicios independientes detrás de una sola interfaz desplegable.

## Contexto y fuerzas

- **Autonomía de los equipos frente a coherencia del producto.** Los equipos quieren elegir, construir y publicar con libertad. Las personas usuarias quieren un producto consistente con una sola apariencia, una sola navegación y un solo inicio de sesión.
- **La forma de la organización se filtra al software.** La [ley de Conway](https://en.wikipedia.org/wiki/Conway%27s_law) dice que el sistema reflejará la estructura de comunicación. Un front end único del que todos son dueños tiende a no tener dueño.
- **El despliegue independiente tiene un coste en tiempo de ejecución.** Cada bundle construido por separado puede cargar su propia copia de un framework, sus propios estilos y su propia obtención de datos.
- **Las cosas compartidas todavía hay que compartirlas.** Los tokens de diseño, la autenticación, la analítica y el enrutamiento atraviesan a todos los equipos.
- **La integración puede ocurrir en tiempo de build, en el servidor, en el borde o en el navegador.** Cada punto tiene características distintas de latencia, caché y acoplamiento.
- **La migración rara vez parte de cero.** La mayoría de los equipos adoptan el patrón para escapar de un monolito existente, así que el enfoque tiene que convivir con código heredado durante mucho tiempo.

## Solución

Descompón la interfaz de usuario por capacidad de negocio, no por capa técnica. Cada microfrontend es una aplicación autocontenida que dibuja una parte del producto (una página, una región de una página o un widget) y le pertenece a un equipo, idealmente el mismo equipo dueño de los servicios de back end que tiene detrás. Un contenedor delgado, a menudo llamado shell o host, los compone en tiempo de ejecución.

Los participantes son:

- **Contenedor (shell).** Es dueño del marco de la página, del enrutamiento de nivel superior, de la autenticación y de la decisión de qué microfrontend aparece dónde. Debería contener la menor lógica de negocio posible.
- **Microfrontends.** Bundles construidos y desplegados de forma independiente, cada uno exponiendo un contrato de ciclo de vida pequeño y estable (típicamente `mount` y `unmount`, o un elemento personalizado).
- **Manifiesto o registro.** Una búsqueda en tiempo de ejecución que va del nombre de un microfrontend a la URL de su build actual, para que un equipo pueda desplegar sin volver a desplegar el contenedor.
- **Canal de comunicación.** Una forma deliberadamente estrecha de que los microfrontends hablen entre sí: cambios de URL, eventos personalizados del DOM o un pequeño bus de publicación y suscripción. Se evita el estado mutable compartido.
- **Sistema de diseño compartido.** Una biblioteca versionada de tokens y componentes que le da al producto una apariencia consistente sin acoplar los despliegues.

La regla crucial del artículo de Cam Jackson en martinfowler.com es que los equipos se integran en tiempo de ejecución mediante contratos explícitos, no importando el código fuente de los demás en tiempo de build. La integración en tiempo de build mediante paquetes de npm te da código modular, pero trae de vuelta las releases al unísono.

## Estructura

```mermaid
flowchart TB
    Browser[Browser] --> Shell[Container shell]
    Shell --> Manifest[(Manifest: name to bundle URL)]
    Shell -->|"/search"| Search[Search micro-frontend]
    Shell -->|"/product/:id"| Product[Product micro-frontend]
    Shell -->|"/checkout"| Checkout[Checkout micro-frontend]
    Search --> SearchAPI[Search service]
    Product --> CatalogAPI[Catalog service]
    Checkout --> OrdersAPI[Orders service]
    Search -. custom events .-> Shell
    Checkout -. custom events .-> Shell
```

El navegador carga el shell, que obtiene un manifiesto con la URL actual del bundle de cada microfrontend. Al navegar, el shell decide qué microfrontend es dueño de la ruta, carga su bundle si hace falta y llama a su función `mount` con un elemento del DOM y un pequeño objeto de contexto. Cada microfrontend habla con su propio back end, a menudo mediante una capa de [Backends para frontends](../backends-para-frontends/), y anuncia hechos transversales (como «se añadió un artículo al carrito») mediante eventos personalizados que el shell u otros microfrontends pueden escuchar.

## Ejemplo

El contrato es el artefacto más importante, así que empieza por ahí. El módulo de entrada de cada microfrontend exporta una función `mount` que devuelve una función `unmount`.

```typescript
// contract.ts, published as a tiny versioned package shared by all teams
export interface MountContext {
  basePath: string;                 // the route prefix this app owns
  locale: string;
  getAccessToken: () => Promise<string>;
  navigate: (path: string) => void; // ask the shell to change routes
}

export type Unmount = () => void;

export interface MicroFrontendModule {
  mount(element: HTMLElement, context: MountContext): Unmount | Promise<Unmount>;
}

export interface CartItemAddedDetail {
  sku: string;
  quantity: number;
}

declare global {
  interface WindowEventMap {
    "cart:item-added": CustomEvent<CartItemAddedDetail>;
  }
}
```

El shell lee un manifiesto al arrancar, asocia las rutas con los microfrontends y carga los bundles con el `import()` dinámico nativo, para que cada equipo pueda desplegar un bundle nuevo y actualizar el manifiesto sin tocar el shell.

```typescript
// shell.ts
import type { MicroFrontendModule, MountContext, Unmount } from "@shop/mfe-contract";

interface ManifestEntry {
  name: string;
  routePrefix: string;
  entryUrl: string; // for example https://cdn.example.com/checkout/2024-06-12.3/entry.js
}

class MicroFrontendHost {
  private current?: { name: string; unmount: Unmount };
  private readonly cache = new Map<string, Promise<MicroFrontendModule>>();

  constructor(
    private readonly outlet: HTMLElement,
    private readonly manifest: ManifestEntry[],
    private readonly baseContext: Omit<MountContext, "basePath">,
  ) {}

  async show(pathname: string): Promise<void> {
    const entry = this.manifest
      .filter((e) => pathname.startsWith(e.routePrefix))
      .sort((a, b) => b.routePrefix.length - a.routePrefix.length)[0];

    if (!entry) {
      this.outlet.textContent = "Page not found";
      return;
    }
    if (this.current?.name === entry.name) return; // the app handles its own sub-routes

    this.current?.unmount();
    this.current = undefined;
    this.outlet.replaceChildren();

    try {
      const module = await this.load(entry);
      const unmount = await module.mount(this.outlet, {
        ...this.baseContext,
        basePath: entry.routePrefix,
      });
      this.current = { name: entry.name, unmount };
    } catch (error) {
      console.error(`Failed to load micro-frontend "${entry.name}"`, error);
      this.outlet.textContent = "This part of the store is temporarily unavailable.";
    }
  }

  private load(entry: ManifestEntry): Promise<MicroFrontendModule> {
    let pending = this.cache.get(entry.name);
    if (!pending) {
      pending = import(/* webpackIgnore: true */ entry.entryUrl) as Promise<MicroFrontendModule>;
      this.cache.set(entry.name, pending);
    }
    return pending;
  }
}

async function startShell(): Promise<void> {
  const manifest = (await (await fetch("/mfe-manifest.json")).json()) as ManifestEntry[];
  const outlet = document.querySelector<HTMLElement>("#app")!;
  const badge = document.querySelector<HTMLElement>("#cart-count")!;

  const host = new MicroFrontendHost(outlet, manifest, {
    locale: navigator.language,
    getAccessToken: () => fetch("/auth/token").then((r) => r.text()),
    navigate: (path) => {
      history.pushState(null, "", path);
      void host.show(path);
    },
  });

  window.addEventListener("popstate", () => void host.show(location.pathname));
  window.addEventListener("cart:item-added", (event) => {
    badge.textContent = String(Number(badge.textContent ?? "0") + event.detail.quantity);
  });

  await host.show(location.pathname);
}

void startShell();
```

El microfrontend de un equipo implementa el contrato. Puede usar cualquier framework internamente; este usa código DOM simple para mantener corto el ejemplo.

```typescript
// product-detail/entry.ts, built and deployed by the product team
import type { MicroFrontendModule, CartItemAddedDetail } from "@shop/mfe-contract";

interface Product { sku: string; name: string; priceCents: number }

export const mount: MicroFrontendModule["mount"] = async (element, context) => {
  const sku = location.pathname.slice(context.basePath.length).replace(/^\//, "");
  const token = await context.getAccessToken();
  const response = await fetch(`/api/catalog/products/${encodeURIComponent(sku)}`, {
    headers: { authorization: `Bearer ${token}` },
  });
  const product = (await response.json()) as Product;

  const price = new Intl.NumberFormat(context.locale, { style: "currency", currency: "USD" })
    .format(product.priceCents / 100);

  const section = document.createElement("section");
  section.innerHTML = `<h1></h1><p class="price"></p><button type="button">Add to cart</button>`;
  section.querySelector("h1")!.textContent = product.name;
  section.querySelector(".price")!.textContent = price;

  const onAdd = () => {
    const detail: CartItemAddedDetail = { sku: product.sku, quantity: 1 };
    window.dispatchEvent(new CustomEvent("cart:item-added", { detail }));
  };
  section.querySelector("button")!.addEventListener("click", onAdd);
  element.append(section);

  return () => {
    section.querySelector("button")?.removeEventListener("click", onAdd);
    section.remove();
  };
};
```

Fíjate en qué se comparte y qué no. Los equipos comparten un paquete de contrato solo con tipos y un nombre de evento del DOM. No comparten un almacén, una instancia del enrutador ni los componentes de los demás. El shell captura una carga fallida y degrada esa región en lugar de toda la página, que es la versión de front end de un [Mamparo](../mamparo/).

## Cuándo usarlo

- Varios equipos (más o menos tres o más) trabajan en un mismo producto web y se bloquean las releases unos a otros.
- Tu back end ya está dividido por capacidad de negocio y quieres que la propiedad del front end siga las mismas líneas.
- Estás migrando de forma gradual un front end heredado y necesitas que el código antiguo y el nuevo convivan en las mismas páginas durante meses o años.
- Distintas áreas del producto tienen de verdad ritmos de cambio, perfiles de riesgo o necesidades de rendimiento distintos.
- Puedes invertir en un esfuerzo de plataforma: un shell, un manifiesto, un sistema de diseño y observabilidad a través de los bundles.

## Cuándo no usarlo

- Uno o dos equipos son dueños de todo el front end. Una sola aplicación bien estructurada con fronteras de módulos claras es más simple y más rápida.
- El producto es pequeño, o las «áreas» que dividirías están estrechamente entretejidas en cada pantalla.
- Los presupuestos de rendimiento son estrictos y no puedes permitirte runtimes de framework duplicados ni viajes de red extra.
- Lo quieres principalmente para que cada equipo pueda elegir un framework distinto. La libertad tecnológica es un efecto secundario, no un objetivo; sin control, produce un producto inconsistente y una base de código difícil de cubrir con personal.
- Nadie se va a encargar del shell, del sistema de diseño ni de las pruebas de integración. Sin ese trabajo de plataforma, los microfrontends se convierten en una experiencia de usuario fragmentada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los equipos despliegan de forma independiente y revierten solo su propia rebanada | Carga total más grande cuando los bundles duplican dependencias |
| Bases de código más pequeñas y centradas, más fáciles de entender | Complejidad operativa: manifiestos, versionado, varios pipelines |
| La propiedad se alinea con las capacidades de negocio y los servicios de back end | Inconsistencia visual y de comportamiento a menos que se haga cumplir un sistema de diseño |
| Migración incremental para dejar atrás un front end heredado | Las responsabilidades transversales (autenticación, analítica, enrutamiento) necesitan un diseño explícito |
| Los fallos se pueden aislar en una región de la página | Las pruebas de extremo a extremo y el desarrollo local del producto completo son más difíciles |

La tensión central está entre la autonomía de los equipos y la coherencia del producto. Cada grado de libertad que le das a un equipo (su propio framework, su propio ritmo de publicación, su propio estado) es un grado de consistencia que tienes que recuperar en otro sitio, normalmente mediante un sistema de diseño compartido, un contrato estricto y un equipo de plataforma. Los microfrontends compensan cuando la coordinación entre equipos es tu mayor coste. Cuando la coordinación es barata, el patrón añade coste sin quitar ninguno.

## Notas de implementación

- **Elige un punto de integración.** La composición del lado del servidor (por ejemplo [Edge Side Includes](https://en.wikipedia.org/wiki/Edge_Side_Includes) o un servicio de composición) da un primer pintado rápido y funciona con el [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/). La composición en tiempo de ejecución en el navegador, como en el ejemplo, es la más flexible. La composición en tiempo de build mediante paquetes es la más fácil, y renuncia al despliegue independiente.
- **Usa elementos personalizados como frontera neutral.** Los [Web Components](https://en.wikipedia.org/wiki/Web_Components) permiten que un equipo entregue un elemento `<product-reviews>` que cualquier shell puede colocar, sin importar el framework.
- **Comparte los runtimes de forma deliberada.** Herramientas como Module Federation de webpack pueden compartir una sola copia de un framework entre bundles. Los runtimes compartidos reducen la carga y también reintroducen el acoplamiento de versiones, así que fija las versiones con cuidado.
- **Aísla los estilos.** Ponles prefijo a los nombres de clase, usa CSS Modules o dibuja dentro de un shadow root para que el CSS de un equipo no pueda cambiar el estilo de otro.
- **Mantén delgada la comunicación.** Prefiere la URL y los eventos del DOM. Si te descubres construyendo un almacén global compartido, probablemente las fronteras están mal.
- **Prueba los contratos.** Trata el contrato de montaje y las cargas útiles de los eventos como una API. Los [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/) también funcionan para las fronteras del front end.
- **Migra con una higuera estranguladora.** Lleva una ruta a la vez de la aplicación heredada a un microfrontend nuevo, la forma de front end de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/).

## Usos conocidos

- El artículo de Cam Jackson en martinfowler.com viene con una aplicación de demostración funcional, y el ThoughtWorks Technology Radar ha incluido la técnica en varias ediciones.
- single-spa es un framework de código abierto para componer microfrontends en el navegador mediante un contrato de ciclo de vida parecido al del ejemplo.
- Webpack 5 introdujo Module Federation, que muchos equipos usan para cargar y compartir código entre bundles desplegados de forma independiente.
- El libro de Michael Geers y el sitio micro-frontends.org describen un enfoque basado en elementos personalizados que se usa en el comercio electrónico.

## Patrones relacionados

- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el patrón de back end que los microfrontends extienden a la interfaz.
- [Backends para frontends](../backends-para-frontends/): le da a cada microfrontend un back end con la forma que necesita.
- [Shell de aplicación](../shell-de-aplicación/): el marco estático que el shell contenedor suele dibujar primero.
- [Ley de Conway](../ley-de-conway/): la fuerza organizacional que motiva la división.
- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): la forma de equipo que es dueña de un microfrontend de punta a punta.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): el camino de migración habitual desde un monolito de front end.
- [Monolito modular](../monolito-modular/): la alternativa más simple cuando necesitas fronteras sin despliegue independiente.
- [Arquitectura de islas](../arquitectura-de-islas/): también compone una página a partir de partes independientes, pero por rendimiento dentro de una sola base de código, no por la autonomía de los equipos.

## Referencias y lecturas adicionales

- Cam Jackson, «Micro Frontends», martinfowler.com, 2019. <https://martinfowler.com/articles/micro-frontends.html>
- Michael Geers, *Micro Frontends in Action*, Manning, 2020. <https://www.manning.com/books/micro-frontends-in-action>
- Michael Geers, «Micro Frontends: extending the microservice idea to frontend development». <https://micro-frontends.org/>
- Luca Mezzalira, *Building Micro-Frontends*, O'Reilly Media, 2021.
- ThoughtWorks Technology Radar, «Micro frontends». <https://www.thoughtworks.com/radar/techniques/micro-frontends>
- Documentación de webpack, «Module Federation». <https://webpack.js.org/concepts/module-federation/>
- Documentación de single-spa. <https://single-spa.js.org/>
- MDN Web Docs, «Web Components». <https://developer.mozilla.org/en-US/docs/Web/API/Web_components>
- Wikipedia, «Micro frontend». <https://en.wikipedia.org/wiki/Micro_frontend>
