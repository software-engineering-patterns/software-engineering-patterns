---
title: Pantalla esqueleto
slug: pantalla-esqueleto
category: user-interface
kind: pattern
summary: Mientras carga el contenido, muestra un contorno gris con la forma de la página que está a punto de aparecer en lugar de un indicador de carga, y después pon el contenido real en el mismo layout.
aliases:
  - Cargador esqueleto
  - Marcador de contenido
  - Elementos fantasma
  - Skeleton Screen
  - Skeleton Loader
  - Content Placeholder
  - Ghost Elements
tags:
  - perceived-performance
  - loading-states
  - ux
  - frontend
related:
  - shell-de-aplicación
  - interfaz-optimista
  - carga-diferida
  - renderizado-del-lado-del-servidor
  - mejora-progresiva
  - lista-virtualizada
  - degradación-elegante
---
# Pantalla esqueleto

## Resumen

Una pantalla esqueleto es un estado de carga con el aspecto de una versión en blanco de la página que está a punto de aparecer: barras grises donde irá el texto, cajas donde irán las imágenes, todo en el layout final. Reemplaza el indicador de carga con un adelanto de la estructura, así que la persona usuaria ve un avance hacia algo específico y la página no da saltos cuando llegan los datos. Cambia cómo se siente la espera y, bien hecha, también elimina el desplazamiento del layout; no hace que nada cargue más rápido.

## También conocido como

Cargador esqueleto (skeleton loader), marcador de contenido (content placeholder), elementos fantasma (ghost elements), shimmer (por el destello animado que muchas implementaciones hacen pasar sobre los marcadores).

## Intención

Hacer que la espera del contenido se sienta más corta y más predecible mostrando de inmediato la forma del resultado, manteniendo estable el layout cuando el contenido real reemplaza a los marcadores, y centrando la atención en lo que viene en lugar de en el hecho de que algo es lento.

## Problema

Imagina un panel de administración de pedidos. Haces clic en «Pedidos» y la aplicación pide los últimos 50 pedidos a una API que normalmente responde en 300 milisegundos y a veces tarda tres segundos. La primera versión muestra un indicador de carga centrado en una página vacía. Después la lista aparece de golpe, empujando el pie de página hacia abajo, moviendo la barra de filtros y sacando el botón «Exportar» de debajo del cursor de la persona que estaba esperando para hacer clic en él.

Aquí hay tres cosas mal. Primero, el indicador de carga solo dice «espera»; no da ninguna pista de lo que viene ni de cuánto falta, así que cada segundo se siente largo. Segundo, el cambio de la página vacía a la lista completa es brusco y, como no se reservó el layout, el contenido se mueve bajo los ojos y las manos de la persona usuaria. Ese movimiento se puede medir como [Cumulative Layout Shift](https://web.dev/articles/optimize-cls) (CLS), una de las Core Web Vitals. Tercero, en las respuestas rápidas el indicador de carga destella una fracción de segundo, lo que se interpreta como un fallo y no como un estado de carga.

Luke Wroblewski describió la observación central en 2013 mientras construía la aplicación móvil Polar. Después de que el equipo añadió indicadores de carga, las personas usuarias se quejaron de lo mucho que había que esperar en la aplicación. Su conclusión fue que los indicadores de progreso hacen que la gente mire el reloj: llaman la atención sobre la espera misma. Mostrar una versión en blanco de la página e ir cargando la información en ella poco a poco mueve la atención hacia el contenido.

## Contexto y fuerzas

- **El tiempo percibido difiere del tiempo medido.** El [rendimiento percibido](https://en.wikipedia.org/wiki/Perceived_performance) depende de la retroalimentación, de la previsibilidad y de hacia dónde va la atención, no solo de los milisegundos.
- **Las personas usuarias necesitan retroalimentación después de más o menos una décima de segundo.** Los límites clásicos de tiempo de respuesta de Jakob Nielsen ponen «se percibe como instantáneo» alrededor de 0,1 segundos y «el hilo de pensamiento no se interrumpe» alrededor de 1 segundo. Pasado eso, la persona usuaria necesita ver que algo está pasando.
- **La estabilidad del layout importa.** El contenido que se mueve después de aparecer causa clics equivocados y pérdida de la posición de lectura.
- **Los destellos son peores que nada.** Un marcador que aparece 50 milisegundos y desaparece es ruido visual.
- **El esqueleto debe coincidir con la realidad.** Un esqueleto con forma de cuadrícula de tres columnas que se resuelve en una sola lista es una promesa rota.
- **Accesibilidad.** Las personas usuarias de lectores de pantalla no obtienen nada de unas cajas grises, y el shimmer animado puede molestar a las personas sensibles al movimiento.
- **Mantenimiento.** Cada esqueleto es una segunda versión del layout de un componente que debe cambiar cuando cambia el real.

## Solución

Dibuja de inmediato una versión de marcadores de la vista objetivo, usando los mismos contenedores de layout y las dimensiones aproximadas del contenido real, pero con bloques neutrales en lugar de texto, imágenes y controles. Cuando lleguen los datos, reemplaza los marcadores en su lugar. Como las cajas ya ocupan el espacio correcto, nada a su alrededor se mueve.

Dos reglas de tiempo hacen que el resultado se sienta pulido. Retrasa brevemente el esqueleto (alrededor de 100 a 200 milisegundos), para que las respuestas rápidas vayan directo al contenido sin destello. Una vez que el esqueleto es visible, mantenlo durante un tiempo mínimo (alrededor de 300 a 500 milisegundos), para que no desaparezca en un parpadeo justo después de aparecer.

Los participantes son:

- **Vista esqueleto**: un render simplificado del componente con bloques marcadores de tamaño fijo, marcados como ocultos para las tecnologías de asistencia.
- **Vista de contenido**: el componente real, que comparte los contenedores de layout con el esqueleto.
- **Controlador de carga**: sigue la petición, decide cuándo mostrar el esqueleto, hace cumplir el tiempo mínimo de visualización y gestiona los errores y la cancelación.
- **Región viva o estado ocupado**: le dice a las tecnologías de asistencia que la región está cargando (por ejemplo con [aria-busy](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy)) y cuándo está lista.

Una pantalla esqueleto está entre dos vecinos. Un indicador de carga o una barra de progreso es retroalimentación genérica sin información de layout. La [Interfaz optimista](../interfaz-optimista/) muestra el resultado previsto de la propia acción de la persona usuaria antes de que el servidor lo confirme. Un esqueleto muestra solo la estructura de datos que el cliente todavía no tiene.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Pending: request starts
    Pending --> Content: data arrives before delay
    Pending --> Skeleton: delay elapses
    Skeleton --> Content: data arrives and minimum time met
    Skeleton --> Error: request fails
    Pending --> Error: request fails
    Content --> [*]
    Error --> Pending: retry
```

Una carga empieza en Pendiente, donde la pantalla sigue mostrando lo que mostraba antes. Si los datos llegan dentro del retraso, la vista pasa directo a Contenido y el esqueleto nunca aparece. Si no, el esqueleto se dibuja y se queda al menos el tiempo mínimo, después del cual el contenido lo reemplaza en los mismos espacios del layout. Los fallos pasan a un estado de Error que reemplaza el esqueleto con un mensaje y una acción para reintentar; un esqueleto que brilla para siempre después de un fallo es un bug común y confuso.

## Ejemplo

El controlador de abajo no depende de ningún framework. Recibe un cargador y una función de dibujo, aplica las reglas del retraso y de la visualización mínima, y admite la cancelación mediante una `AbortSignal` para que navegar a otra parte no dibuje resultados obsoletos.

```typescript
export type LoadState<T> =
  | { kind: "pending" }
  | { kind: "skeleton" }
  | { kind: "ready"; data: T }
  | { kind: "error"; message: string };

export interface SkeletonTiming {
  showAfterMs: number;   // do not show a skeleton for fast responses
  minVisibleMs: number;  // once shown, keep it this long to avoid flicker
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export async function loadWithSkeleton<T>(
  load: (signal: AbortSignal) => Promise<T>,
  render: (state: LoadState<T>) => void,
  signal: AbortSignal,
  timing: SkeletonTiming = { showAfterMs: 150, minVisibleMs: 400 },
): Promise<void> {
  let shownAt = -1;
  render({ kind: "pending" });
  const timer = setTimeout(() => {
    shownAt = performance.now();
    render({ kind: "skeleton" });
  }, timing.showAfterMs);

  try {
    const data = await load(signal);
    clearTimeout(timer);
    if (shownAt >= 0) {
      const remaining = timing.minVisibleMs - (performance.now() - shownAt);
      if (remaining > 0) await wait(remaining);
    }
    if (!signal.aborted) render({ kind: "ready", data });
  } catch (error) {
    clearTimeout(timer);
    if (signal.aborted) return; // the user navigated away; render nothing
    render({ kind: "error", message: error instanceof Error ? error.message : "Unknown error" });
  }
}
```

Aquí está el controlador dibujando una lista de pedidos. Las filas esqueleto usan el mismo contenedor de fila y las mismas alturas fijas que las filas reales, así que el cambio no causa desplazamiento del layout. Los datos reales se escriben con `textContent`, nunca como HTML.

```typescript
interface OrderSummary {
  id: string;
  customer: string;
  totalCents: number;
  placedAt: string; // ISO 8601
}

const found = document.querySelector<HTMLUListElement>("#orders");
if (!found) throw new Error("missing #orders");
const list: HTMLUListElement = found;

const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" });

function skeletonRow(): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row order-row--skeleton";
  row.setAttribute("aria-hidden", "true");
  for (const width of ["wide", "medium", "narrow"]) {
    const bar = document.createElement("span");
    bar.className = `sk-bar sk-bar--${width}`;
    row.append(bar);
  }
  return row;
}

function orderRow(order: OrderSummary): HTMLLIElement {
  const row = document.createElement("li");
  row.className = "order-row";
  const cells = [
    `#${order.id} · ${order.customer}`,
    dates.format(new Date(order.placedAt)),
    money.format(order.totalCents / 100),
  ];
  for (const text of cells) {
    const cell = document.createElement("span");
    cell.textContent = text;
    row.append(cell);
  }
  return row;
}

function renderOrders(target: HTMLUListElement, state: LoadState<OrderSummary[]>): void {
  target.setAttribute("aria-busy", String(state.kind === "pending" || state.kind === "skeleton"));
  switch (state.kind) {
    case "pending":
      return; // keep the previous content during the short delay
    case "skeleton":
      target.replaceChildren(...Array.from({ length: 8 }, skeletonRow));
      return;
    case "ready":
      target.replaceChildren(...state.data.map(orderRow));
      return;
    case "error": {
      const row = document.createElement("li");
      row.className = "order-row order-row--error";
      row.textContent = `Could not load orders: ${state.message}`;
      target.replaceChildren(row);
      return;
    }
  }
}

let current: AbortController | undefined;

export function showOrders(status: "open" | "shipped"): Promise<void> {
  current?.abort();
  const controller = new AbortController();
  current = controller;
  return loadWithSkeleton<OrderSummary[]>(
    async (signal) => {
      const response = await fetch(`/api/orders?status=${status}&limit=50`, { signal });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as OrderSummary[];
    },
    (state) => renderOrders(list, state),
    controller.signal,
  );
}

void showOrders("open");
```

El CSS (que no se muestra) le da a `.order-row` una altura fija, le da a cada `.sk-bar` un fondo gris claro y esquinas redondeadas, y añade una animación de shimmer suave que se apaga bajo la media query [prefers-reduced-motion](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion). Ocho filas esqueleto es una aproximación a la primera pantalla típica; más de lo que cabe en una pantalla no aporta nada.

## Cuándo usarlo

- Una vista va a estar vacía el tiempo suficiente para notarse (más o menos de 300 milisegundos a unos cuantos segundos) mientras cargan los datos.
- La forma del contenido se conoce de antemano: listas, tarjetas, perfiles, feeds, paneles, páginas de artículos.
- El desplazamiento del layout al cargar es un problema real, medido o notificado.
- Estás rellenando un [Shell de aplicación](../shell-de-aplicación/) con contenido, y el shell ya está en pantalla.
- Distintas regiones cargan de forma independiente, y quieres que cada una se resuelva por su cuenta sin bloquear a las demás.

## Cuándo no usarlo

- Las respuestas casi siempre son más rápidas que unos 150 milisegundos. Muestra el contenido directamente.
- Las esperas son largas (decenas de segundos) o el trabajo es una tarea con progreso medible, como una subida de archivo o la exportación de un informe. Usa una barra de progreso con una estimación.
- El layout del resultado es impredecible: resultados de búsqueda que pueden ser un elemento o mil, un documento cuya estructura depende de los datos. Un esqueleto equivocado es peor que un indicador de carga neutral.
- La acción es una escritura iniciada por la persona usuaria, como guardar un formulario. Muestra el estado del botón o usa una [Interfaz optimista](../interfaz-optimista/).
- La página se puede entregar completa desde el servidor con [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/) lo bastante rápido como para que no haga falta un estado de carga en el cliente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La espera se siente más corta y más predecible | No reduce el tiempo real de carga; puede esconder un backend lento |
| Reserva espacio, así que el contenido llega sin desplazamiento del layout | Duplica el conocimiento del layout; los esqueletos se alejan de los componentes reales |
| Las personas usuarias pueden orientarse antes de que llegue el contenido | Un esqueleto que no coincide engaña y después sacude |
| Permite que las regiones carguen y se resuelvan de forma independiente | Muchas regiones brillando a la vez resultan saturadas y pueden distraer |
| Funciona bien con el envío por flujo y el dibujado incremental | Necesita trabajo extra para los lectores de pantalla y el movimiento reducido |

La tensión central está entre tranquilizar y ser honesto. Un esqueleto promete «este contenido está a punto de aparecer, y tendrá más o menos este aspecto». Cuando la promesa se cumple rápido, las personas usuarias sienten que la aplicación responde. Cuando la espera se alarga, el mismo esqueleto se convierte en una forma educada de esconder un sistema lento, y las personas usuarias aprenden que las cajas grises significan «ve a hacer otra cosa». Reserva los esqueletos para esperas que ya trabajaste para acortar, y mide los tiempos de carga reales en lugar de confiar en cómo se siente el esqueleto.

## Notas de implementación

- **Deriva los esqueletos de los componentes reales.** El enfoque más duradero es una variante `loading` de cada componente que dibuja los mismos contenedores con hijos marcadores. Los componentes esqueleto dibujados a mano por separado se van alejando.
- **Fija las dimensiones.** Reserva las alturas de filas, tarjetas e imágenes (el `aspect-ratio` de una imagen es ideal). De ahí viene el beneficio contra el desplazamiento del layout.
- **Usa un retraso y un tiempo mínimo de visualización.** Los 150 y 400 milisegundos del ejemplo son puntos de partida razonables; ajústalos contra los percentiles reales de latencia.
- **No animes demasiado.** Basta con un shimmer lento y de bajo contraste. Apágalo bajo las preferencias de movimiento reducido. Algunos equipos se saltan por completo la animación y aun así obtienen la mayor parte del beneficio.
- **Anuncia el estado a las tecnologías de asistencia.** Esconde los marcadores con `aria-hidden`, fija `aria-busy` en la región mientras carga y asegúrate de que el contenido cargado o un error se anuncien o puedan recibir el foco.
- **Gestiona siempre el fallo y la cancelación.** Reemplaza el esqueleto con un error y una acción para reintentar, e ignora los resultados de las peticiones que la persona usuaria abandonó.
- **Envía por flujo cuando puedas.** Con el dibujado en el servidor y el envío por flujo, el servidor puede enviar el esqueleto como alternativa de una región y enviar después el contenido real dentro de ella, así que no hace falta una petición del lado del cliente. La alternativa (fallback) de `Suspense` de React es una forma muy usada de esto.
- **Prueba el camino lento.** Limita la red en las herramientas de desarrollo del navegador y añade latencia artificial en desarrollo, o los estados esqueleto se van a pudrir sin que nadie los vea.

## Usos conocidos

- La aplicación Polar de Luke Wroblewski usaba una carga progresiva al estilo esqueleto, y su artículo de 2013 le puso nombre a la idea y la popularizó.
- Las grandes redes sociales y profesionales (entre ellas Facebook y LinkedIn) muestran marcadores grises con la forma del contenido en los feeds mientras cargan las publicaciones.
- La aplicación web de YouTube muestra tarjetas de vídeo marcadoras antes de que lleguen las miniaturas y los títulos.
- Las bibliotecas de componentes incluyen componentes esqueleto, por ejemplo el `Skeleton` de MUI y el `Skeleton` de Ant Design.

## Patrones relacionados

- [Shell de aplicación](../shell-de-aplicación/): guarda en caché la estructura estática de una aplicación; las pantallas esqueleto rellenan el área de contenido dentro del shell mientras cargan los datos.
- [Interfaz optimista](../interfaz-optimista/): muestra de inmediato el resultado esperado de la propia acción de la persona usuaria; un esqueleto muestra solo la estructura de datos que no tienes.
- [Carga diferida](../carga-diferida/): difiere la obtención del contenido fuera de pantalla; los esqueletos son el marcador habitual de esas regiones diferidas.
- [Renderizado del lado del servidor](../renderizado-del-lado-del-servidor/): puede eliminar la necesidad de un esqueleto, o enviar uno por flujo como alternativa para las regiones lentas.
- [Mejora progresiva](../mejora-progresiva/): parte de contenido que funciona sin scripts y después añade los estados de carga como una mejora.
- [Lista virtualizada](../lista-virtualizada/): las listas largas a menudo muestran filas esqueleto para los elementos cuyos datos todavía no se han obtenido.
- [Degradación elegante](../degradación-elegante/): lo que hace la vista cuando la carga falla, en lugar de brillar para siempre.

## Referencias y lecturas adicionales

- Luke Wroblewski, «Mobile Design Details: Avoid The Spinner», LukeW Ideation + Design, septiembre de 2013. El artículo que le puso nombre a las pantallas esqueleto. <https://www.lukew.com/ff/entry.asp?1797>
- Samhita Tankala, «Skeleton Screens 101», Nielsen Norman Group, 2023. <https://www.nngroup.com/articles/skeleton-screens/>
- Jakob Nielsen, «Response Times: The 3 Important Limits», Nielsen Norman Group (originalmente de *Usability Engineering*, 1993). <https://www.nngroup.com/articles/response-times-3-important-limits/>
- Jakob Nielsen, *Usability Engineering*, Academic Press, 1993.
- web.dev, «Optimize Cumulative Layout Shift». <https://web.dev/articles/optimize-cls>
- MDN Web Docs, «aria-busy». <https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-busy>
- MDN Web Docs, «prefers-reduced-motion». <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/At-rules/@media/prefers-reduced-motion>
- Documentación de React, «Suspense». <https://react.dev/reference/react/Suspense>
- Wikipedia, «Perceived performance». <https://en.wikipedia.org/wiki/Perceived_performance>
