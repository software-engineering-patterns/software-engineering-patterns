---
title: Lista virtualizada
slug: lista-virtualizada
category: user-interface
kind: pattern
summary: Dibuja solo las filas de una lista larga que están dentro o cerca del área visible, y recíclalas conforme la persona usuaria se desplaza, para que el coste de la lista dependa del tamaño de la ventana y no del número de elementos.
aliases:
  - Virtualización de listas
  - Ventaneo
  - Desplazamiento virtual
  - Virtualized List
  - List Virtualization
  - Windowing
  - Virtual Scrolling
tags:
  - performance
  - rendering
  - dom
  - frontend
related:
  - paginación
  - carga-diferida
  - peso-ligero
  - pool-de-objetos
  - pantalla-esqueleto
  - debounce-y-throttle
  - memoización
---
# Lista virtualizada

## Resumen

Una lista virtualizada mantiene todo el conjunto de datos en memoria pero crea elementos de interfaz solo para el puñado de filas que la persona usuaria puede ver en ese momento, más un pequeño margen. Un espaciador le da al contenedor de desplazamiento su altura completa, así que la barra de desplazamiento se comporta como si existieran todas las filas, y conforme la persona usuaria se desplaza, los mismos pocos elementos de fila se reposicionan y se vuelven a rellenar con datos nuevos. Una lista de 100 000 elementos cuesta más o menos lo mismo de dibujar que una lista de 30.

## También conocido como

Virtualización de listas (list virtualization), ventaneo (windowing, el término que usa la biblioteca react-window), desplazamiento virtual (virtual scrolling) y, en los toolkits nativos, reutilización o reciclaje de celdas (como en el `RecyclerView` de Android y el `UITableView` de iOS).

## Intención

Hacer que el coste de dibujar una colección larga y desplazable sea proporcional a lo que está visible y no al tamaño de la colección, manteniendo el desplazamiento suave, la memoria acotada y el primer render rápido.

## Problema

Un equipo de almacén usa una aplicación web para recorrer su inventario: 48 000 unidades de mantenimiento de existencias (SKUs), cada una una fila con un código, un nombre, una ubicación de contenedor y una cantidad disponible. La primera versión obtiene todo el catálogo (unos cuantos megabytes de JSON, aceptable en la red de la oficina) y dibuja una fila de tabla por SKU.

La página tarda ocho segundos en ser usable. El desplazamiento se traba. Escribir en la caja de filtro congela la pestaña un segundo en cada pulsación, porque cada cambio reconstruye 48 000 filas. La memoria se queda por encima de un gigabyte en las tabletas de gama baja que se usan en la nave del almacén, y esas tabletas de vez en cuando tumban la pestaña.

Los datos no son el problema; 48 000 objetos pequeños son baratos. El [Document Object Model](https://en.wikipedia.org/wiki/Document_Object_Model) (DOM) sí lo es. Cada fila es un puñado de elementos, cada elemento cuesta memoria, cálculo de estilos y layout, y el navegador tiene que considerarlos todos en cada cambio. Lighthouse, la herramienta de auditoría de páginas, advierte sobre las páginas con más de unos 1400 elementos; esta página tiene alrededor de 250 000. Y sin embargo la pantalla de la tableta solo muestra 20 filas a la vez.

## Contexto y fuerzas

- **El conjunto de datos es grande y debe sentirse continuo.** Las personas usuarias se desplazan, recorren con la vista y saltan; no quieren hacer clic en «siguiente página» 480 veces.
- **Los nodos del DOM son caros.** La creación, los estilos, el layout, el pintado y la memoria escalan con el número de nodos.
- **El desplazamiento debe mantenerse suave.** El trabajo hecho en los gestores de desplazamiento compite con el presupuesto de 16 milisegundos por fotograma de una pantalla de 60 Hz.
- **Las funciones nativas del navegador suponen elementos reales.** La búsqueda en la página, la selección de texto entre filas, los enlaces de ancla y la navegación con lector de pantalla solo ven lo que está en el DOM.
- **Las alturas de las filas pueden variar.** Las alturas fijas hacen trivial la aritmética; las alturas variables necesitan medición y estimación.
- **Accesibilidad.** Las tecnologías de asistencia necesitan saber el tamaño real de la lista y la posición de cada fila, aunque la mayoría de las filas no existan.

## Solución

Trata el área visible como una ventana que se desliza sobre los datos. En cada desplazamiento o cambio de tamaño, calcula qué índices de elementos se cruzan con el área visible, añade unas cuantas filas de sobrebarrido (overscan) arriba y abajo para cubrir el desplazamiento rápido, y dibuja solo esas. Un elemento espaciador alto y vacío dentro del contenedor de desplazamiento tiene el tamaño de la altura total de todas las filas, así que la longitud y la posición de la barra de desplazamiento siguen siendo veraces. Las filas dibujadas se posicionan de forma absoluta (normalmente con un `transform` de CSS) en el desplazamiento donde estarían si existieran todas las filas.

Los participantes son:

- **Contenedor de desplazamiento**: un elemento de altura fija que se desplaza; su `scrollTop` y su altura definen la ventana.
- **Espaciador**: un elemento vacío con la altura total de la lista, para que el contenedor se desplace la distancia correcta.
- **Calculador de rango**: asocia el desplazamiento y la altura del área visible con un índice de inicio y uno de fin. Con alturas de fila fijas es una división; con alturas variables usa mediciones guardadas en caché y una [búsqueda binaria](https://en.wikipedia.org/wiki/Binary_search) sobre los desplazamientos acumulados.
- **Pool de filas**: un conjunto pequeño de elementos de fila que se reutilizan para los elementos que estén dentro del rango, en el espíritu del [Pool de objetos](../pool-de-objetos/).
- **Dibujador de filas**: rellena un elemento de fila con los datos de un elemento.

Esto es distinto de la [Paginación](../paginación/), que divide los datos en páginas que la persona usuaria va recorriendo, y del desplazamiento infinito, una forma de [Carga diferida](../carga-diferida/) que añade más elementos conforme te acercas al final pero conserva en el DOM todos los elementos cargados. Los dos se combinan bien: obtén las páginas de forma diferida y dibújalas de forma virtual.

## Estructura

```mermaid
flowchart TB
    Data["Items in memory (48,000)"] --> Range
    Scroll["scroll / resize events"] --> Frame["requestAnimationFrame"]
    Frame --> Range["Range calculator: start..end + overscan"]
    Range --> Pool["Row pool (about 30 elements)"]
    Pool --> Render["Row renderer fills and positions rows"]
    Render --> Container
    subgraph Container["Scroll container (fixed height)"]
        Spacer["Spacer: height = count x rowHeight"]
    end
```

Los eventos de desplazamiento y de cambio de tamaño se agrupan en como mucho una actualización por fotograma de animación. El calculador de rango convierte el desplazamiento en una rebanada de índices. El pool solo crece cuando la ventana necesita más filas de las que tiene, lo que ocurre una vez al arrancar o al cambiar de tamaño. El dibujador le asigna a cada fila del pool un elemento y un desplazamiento vertical, dentro del espaciador que mantiene honesta la geometría del desplazamiento.

## Ejemplo

Esta implementación sin frameworks gestiona filas de altura fija, lo que cubre tablas, registros y la mayoría de las listas de administración. Agrupa los eventos de desplazamiento con [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame), vigila el tamaño del contenedor con un `ResizeObserver`, reutiliza los elementos de fila y expone a las tecnologías de asistencia el tamaño real de la lista.

```typescript
export interface VirtualListOptions<T> {
  container: HTMLElement; // must have a fixed height set in CSS
  items: readonly T[];
  rowHeight: number;
  overscan?: number;
  label: string;
  renderRow: (row: HTMLElement, item: T, index: number) => void;
}

export class VirtualList<T> {
  private readonly spacer = document.createElement("div");
  private readonly pool: HTMLElement[] = [];
  private readonly resizeObserver: ResizeObserver;
  private readonly overscan: number;
  private items: readonly T[] = [];
  private viewportHeight: number;
  private frame = 0;

  constructor(private readonly options: VirtualListOptions<T>) {
    const { container } = options;
    this.overscan = options.overscan ?? 6;
    this.viewportHeight = container.clientHeight;

    container.style.overflowY = "auto";
    container.setAttribute("role", "list");
    container.setAttribute("aria-label", options.label);
    this.spacer.style.position = "relative";
    container.replaceChildren(this.spacer);

    container.addEventListener("scroll", this.schedule, { passive: true });
    this.resizeObserver = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      this.viewportHeight = entry.contentRect.height;
      this.schedule();
    });
    this.resizeObserver.observe(container);
    this.setItems(options.items);
  }

  setItems(items: readonly T[]): void {
    this.items = items;
    this.spacer.style.height = `${items.length * this.options.rowHeight}px`;
    for (const row of this.pool) delete row.dataset.index; // force refill
    this.render();
  }

  scrollToIndex(index: number): void {
    this.options.container.scrollTop = index * this.options.rowHeight;
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    this.options.container.removeEventListener("scroll", this.schedule);
    this.resizeObserver.disconnect();
  }

  private readonly schedule = (): void => {
    if (this.frame) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      this.render();
    });
  };

  private range(): { start: number; end: number } {
    const { rowHeight } = this.options;
    const scrollTop = this.options.container.scrollTop;
    const first = Math.floor(scrollTop / rowHeight);
    const visible = Math.ceil(this.viewportHeight / rowHeight);
    return {
      start: Math.max(0, first - this.overscan),
      end: Math.min(this.items.length, first + visible + this.overscan),
    };
  }

  private render(): void {
    const { start, end } = this.range();
    const { rowHeight, renderRow } = this.options;

    while (this.pool.length < end - start) {
      const row = document.createElement("div");
      row.setAttribute("role", "listitem");
      row.style.cssText = `position:absolute;left:0;right:0;height:${rowHeight}px;`;
      this.spacer.append(row);
      this.pool.push(row);
    }

    this.pool.forEach((row, slot) => {
      const index = start + slot;
      if (index >= end) {
        row.hidden = true;
        delete row.dataset.index;
        return;
      }
      row.hidden = false;
      row.style.transform = `translateY(${index * rowHeight}px)`;
      row.setAttribute("aria-posinset", String(index + 1));
      row.setAttribute("aria-setsize", String(this.items.length));
      if (row.dataset.index !== String(index)) {
        renderRow(row, this.items[index] as T, index);
        row.dataset.index = String(index);
      }
    });
  }
}
```

Aquí está en la pantalla de inventario. El filtro recalcula los elementos que coinciden (barato, porque son datos simples) y se los entrega a la lista, que vuelve a dibujar solo las filas visibles. A la entrada del filtro se le aplica debounce para que escribir rápido no vuelva a filtrar en cada pulsación.

```typescript
interface Sku {
  code: string;
  name: string;
  bin: string;
  onHand: number;
}

function renderSkuRow(row: HTMLElement, sku: Sku): void {
  row.className = sku.onHand === 0 ? "sku-row sku-row--empty" : "sku-row";
  row.replaceChildren(
    ...[sku.code, sku.name, sku.bin, String(sku.onHand)].map((text) => {
      const cell = document.createElement("span");
      cell.textContent = text;
      return cell;
    }),
  );
}

async function mountInventory(): Promise<void> {
  const container = document.querySelector<HTMLElement>("#inventory");
  const filter = document.querySelector<HTMLInputElement>("#sku-filter");
  if (!container || !filter) throw new Error("inventory markup missing");

  const response = await fetch("/api/inventory/skus");
  const all = (await response.json()) as Sku[];

  const list = new VirtualList<Sku>({
    container,
    items: all,
    rowHeight: 36,
    label: "Inventory",
    renderRow: renderSkuRow,
  });

  let timer: ReturnType<typeof setTimeout> | undefined;
  filter.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      const query = filter.value.trim().toLowerCase();
      const matches = query
        ? all.filter((s) => s.code.toLowerCase().includes(query) || s.name.toLowerCase().includes(query))
        : all;
      list.setItems(matches);
      list.scrollToIndex(0);
    }, 200);
  });
}

void mountInventory();
```

Con un área visible de 720 píxeles y filas de 36 píxeles, la lista mantiene vivos unos 32 elementos de fila (20 visibles más 6 de sobrebarrido de cada lado), sin importar si hay 48 000 coincidencias o 12.

## Cuándo usarlo

- Una lista, tabla, cuadrícula o registro desplazable tiene de cientos a millones de elementos, y dibujarlos todos es mediblemente lento o consume mucha memoria.
- Las personas usuarias necesitan desplazamiento continuo y saltos rápidos en lugar de páginas discretas.
- Las filas son uniformes o sus alturas se pueden estimar bien: tablas, historiales de chat, exploradores de archivos, registros, hojas de cálculo.
- Apuntas a dispositivos de gama baja donde el tamaño del DOM limita directamente lo que es usable.
- La lista se actualiza a menudo (precios en vivo, registros en flujo), así que volver a dibujar todo en cada cambio no es una opción.

## Cuándo no usarlo

- La lista es corta (unos cuantos cientos de filas simples). Los navegadores modernos lo gestionan bien, y la virtualización solo añade complejidad.
- Las personas usuarias dependen de la búsqueda en la página, de imprimir o de seleccionar texto a lo largo de toda la lista. Las filas fuera de pantalla no existen, así que el navegador no puede encontrarlas, imprimirlas ni seleccionarlas.
- El contenido es sobre todo prosa estática o un documento que los motores de búsqueda deben indexar. Usa [Paginación](../paginación/) o páginas dibujadas en el servidor.
- Las filas tienen alturas que varían muchísimo según el contenido y que no se pueden estimar, y la precisión de la posición de desplazamiento importa. Considera primero `content-visibility: auto` de CSS, que se salta el trabajo de dibujo del contenido fuera de pantalla pero lo conserva en el DOM.
- El verdadero cuello de botella es obtener los datos, no dibujarlos. Arregla en su lugar la carga de datos con paginación o con [Carga diferida](../carga-diferida/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El coste de dibujo y de actualización depende del tamaño del área visible, no del número de elementos | La búsqueda en la página, la impresión y la selección de texto entre filas se rompen |
| Primer render rápido y memoria acotada | Las alturas de fila variables necesitan medición, estimación y corrección del desplazamiento |
| Desplazamiento suave a través de conjuntos de datos muy grandes | El desplazamiento rápido puede mostrar por un momento áreas en blanco antes de que se dibujen las filas |
| Funciona con datos en vivo que cambian con frecuencia | La accesibilidad necesita trabajo explícito (tamaño del conjunto, posición, gestión del foco) |
| Se combina de forma natural con la obtención diferida de datos | El estado de las filas (foco, valores de entrada, animaciones) se pierde cuando se reciclan |

La tensión central está entre el coste de dibujo y el comportamiento integrado del navegador. El navegador te da gratis la búsqueda, la selección, la accesibilidad, el foco y los enlaces de ancla, siempre que exista cada elemento. La virtualización compra rendimiento quitando la mayoría de los elementos, y cada comportamiento integrado que dependía de ellos ahora hay que reconstruirlo o renunciar a él. Virtualiza cuando los números te obliguen y, cuando lo hagas, decide de forma explícita cuáles de esos comportamientos vas a reimplementar (como mínimo, la navegación con teclado y las posiciones para el lector de pantalla) y a cuáles vas a aceptar renunciar.

## Notas de implementación

- **Agrupa el trabajo del desplazamiento en fotogramas de animación.** Leer `scrollTop` y escribir los transforms una vez por fotograma mantiene suave el desplazamiento; hacerlo en cada evento de desplazamiento desperdicia trabajo. Esto es throttle por fotograma, como se describe en [Debounce y throttle](../debounce-y-throttle/).
- **Alturas variables.** Estima una altura predeterminada, mide las filas después de dibujarlas (un `ResizeObserver` por fila funciona), guarda las alturas medidas y mantén los desplazamientos acumulados para poder hacer una búsqueda binaria del primer índice visible. Cuando una medición difiere de la estimación por encima del área visible, ajusta `scrollTop` para que el contenido visible no dé saltos.
- **Sobrebarrido.** Unas cuantas filas arriba y abajo esconden los destellos en blanco durante el desplazamiento rápido. Demasiadas deshacen el beneficio.
- **Claves estables y estado reciclado.** Una fila reciclada no debe conservar el foco, el texto de entrada, el estado de una casilla ni el estado expandido del elemento anterior. Guarda ese estado en tu modelo de datos, con la identidad del elemento como clave, y restáuralo cuando se dibuje la fila.
- **Accesibilidad.** Expón el recuento real y la posición de cada fila (`aria-setsize` y `aria-posinset` para listas, `aria-rowcount` y `aria-rowindex` para cuadrículas), mantén el foco del teclado en una fila dibujada y lleva al rango el elemento con el foco cuando la persona usuaria pase el borde con las flechas.
- **Cuadrículas y dos dimensiones.** Las hojas de cálculo virtualizan tanto las filas como las columnas; la aritmética es la misma en cada eje.
- **Considera primero `content-visibility`.** Para páginas moderadamente largas, `content-visibility: auto` de CSS con `contain-intrinsic-size` permite que el navegador se salte el dibujo de las secciones fuera de pantalla manteniéndolas encontrables y accesibles.
- **Prueba a escala.** Genera 100 000 filas falsas en desarrollo y perfila en el dispositivo más lento que admitas.

## Usos conocidos

- react-window y react-virtualized (de Brian Vaughn) para React, y TanStack Virtual, una biblioteca headless para React, Solid, Vue, Svelte y JavaScript simple.
- El `RecyclerView` de Android y el `UITableView` y el `UICollectionView` de iOS, que reutilizan las celdas conforme la persona usuaria se desplaza.
- El `VirtualizingStackPanel` de Windows Presentation Foundation, que los controles de lista usan por omisión.
- Los editores de código como Visual Studio Code (mediante el editor Monaco) dibujan solo las líneas visibles de archivos muy grandes.
- Los componentes de cuadrícula de datos como AG Grid virtualizan tanto las filas como las columnas.

## Patrones relacionados

- [Paginación](../paginación/): divide los datos en páginas discretas; la virtualización conserva el desplazamiento continuo acotando el coste de dibujo, y las dos se combinan para conjuntos de datos muy grandes del lado del servidor.
- [Carga diferida](../carga-diferida/): difiere la obtención de datos o recursos hasta que se necesitan; la virtualización difiere el dibujo. El desplazamiento infinito es carga diferida sin virtualización.
- [Peso ligero](../peso-ligero/): comparte objetos para ahorrar memoria; las filas virtualizadas son una idea parecida, unos cuantos objetos pesados que representan a muchos elementos.
- [Pool de objetos](../pool-de-objetos/): el pool de filas reutiliza elementos caros en lugar de crearlos y desecharlos.
- [Pantalla esqueleto](../pantalla-esqueleto/): filas marcadoras para los elementos cuyos datos todavía están cargando.
- [Debounce y throttle](../debounce-y-throttle/): la gestión del desplazamiento se limita a los fotogramas de animación, y a las entradas de filtro normalmente se les aplica debounce.
- [Memoización](../memoización/): guardar en caché las filas dibujadas o las alturas medidas por clave de elemento evita trabajo repetido.

## Referencias y lecturas adicionales

- patterns.dev (Lydia Hallie y Addy Osmani), «List Virtualization», en la sección Performance Patterns.
- web.dev, «Virtualize large lists with react-window». <https://web.dev/articles/virtualize-long-lists-react-window>
- web.dev, «How large DOM sizes affect interactivity, and what you can do about it». <https://web.dev/articles/dom-size-and-interactivity>
- web.dev, «content-visibility: the new CSS property that boosts your rendering performance». <https://web.dev/articles/content-visibility>
- Brian Vaughn, repositorio y documentación de react-window. <https://github.com/bvaughn/react-window>
- Documentación de TanStack Virtual. <https://tanstack.com/virtual/latest>
- MDN Web Docs, «Window: requestAnimationFrame() method». <https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame>
- MDN Web Docs, «content-visibility». <https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/content-visibility>
- W3C Web Accessibility Initiative, «Feed Pattern», ARIA Authoring Practices Guide. <https://www.w3.org/WAI/ARIA/apg/patterns/feed/>
