---
title: Modelo-vista-controlador
slug: modelo-vista-controlador
category: user-interface
kind: pattern
summary: Divide una aplicación interactiva en un modelo que guarda los datos y las reglas, vistas que los muestran y controladores que convierten la entrada de las personas usuarias en operaciones sobre el modelo.
aliases:
  - MVC
  - Model-View-Controller
tags:
  - user-interface
  - separation-of-concerns
  - presentation
  - smalltalk
related:
  - modelo-vista-presentador
  - modelo-vista-modelo-de-vista
  - modelo-vista-actualización
  - observador
  - controlador-frontal
  - controlador-de-página
  - presentación-abstracción-control
  - separación-de-responsabilidades
---
# Modelo-vista-controlador

## Resumen

Modelo-vista-controlador (MVC, por Model-View-Controller) divide un programa interactivo en tres roles. El modelo guarda los datos y las reglas del dominio y no sabe nada de pantallas. Las vistas dibujan el modelo y se refrescan cuando cambia. Los controladores reciben la entrada de las personas usuarias y la traducen en operaciones sobre el modelo. El resultado es que puedes cambiar cómo se ve algo, o agregar una segunda forma de verlo, sin tocar las reglas de abajo.

## También conocido como

MVC. Del lado del servidor, la variante que maneja peticiones a menudo se llama «MVC web» (Web MVC) o «Modelo 2» (Model 2), por la segunda arquitectura de JavaServer Pages que la popularizó.

## Intención

Mantener la lógica del dominio independiente de la presentación, para que varias vistas puedan mostrar los mismos datos de forma consistente, la interfaz de usuario pueda cambiar sin reescribir las reglas y las reglas se puedan probar sin una pantalla.

## Problema

Imagina una herramienta de inventario de almacén. Una pantalla de existencias muestra la cantidad disponible de cada producto, aparece un aviso de existencias bajas cuando algo cae por debajo de su punto de reorden, y una barra lateral muestra el valor total del almacén. Un empleado puede ajustar una cantidad escribiendo en un campo o escaneando un código de barras.

La primera versión pone todo en una clase por pantalla. El manejador de clics del botón «Ajustar» analiza la caja de texto, verifica que el resultado no sea negativo, actualiza un arreglo, recalcula el total, decide si mostrar el aviso y reescribe tres partes de la página. El manejador del código de barras copia la mitad de esa lógica, de forma ligeramente distinta. Cuando alguien agrega una segunda ventana que muestra los mismos productos como gráfica, esta tiene su propia copia del arreglo, y las dos ventanas discrepan después del primer ajuste.

Hay tres problemas enredados. Las reglas (las cantidades no pueden ser negativas, existencias bajas significa por debajo del punto de reorden) viven dentro de los manejadores de eventos, así que no puedes probarlas sin simular clics. Cada pantalla que muestra los mismos datos tiene su propia copia, así que las pantallas se van separando. Y el manejo de la entrada está soldado al dibujado, así que agregar un nuevo método de entrada (el escáner de códigos de barras) implica tocar el código de visualización.

## Contexto y fuerzas

- **Las reglas del dominio sobreviven a las pantallas.** La lógica de reorden sobrevivirá a tres rediseños de la página de existencias. No debería reescribirse cada vez.
- **Los mismos datos aparecen en varios lugares a la vez.** Una tabla, una gráfica y un resumen deben coincidir después de cada cambio, sin sincronización manual.
- **La entrada llega de muchas formas.** El teclado, el ratón, el escáner y los atajos de teclado expresan la misma intención («fija la cantidad en 12»).
- **El código de presentación es difícil de probar.** Todo lo que necesita una ventana o un navegador real para correr es lento y frágil de probar, así que quieres la menor lógica posible ahí.
- **Tres roles cuestan más que uno.** Para un solo diálogo pequeño, dividir en modelo, vista y controlador agrega archivos e indirección con poca recompensa.

## Solución

Separa el programa a lo largo de dos líneas. La primera y más importante corre entre el modelo y todo lo que es de presentación: esto es la [Separación de responsabilidades](../separación-de-responsabilidades/) aplicada a las interfaces de usuario, y Martin Fowler la llama presentación separada (Separated Presentation). La segunda línea corre entre la salida (las vistas) y la entrada (los controladores).

Los participantes son:

- **Modelo**: los objetos del dominio y sus reglas. Expone operaciones (`adjustQuantity`) y consultas (`lowStockItems`), y anuncia los cambios a quien se haya suscrito, usando el patrón [Observador](../observador/). No tiene referencia a ningún tipo de vista ni de controlador.
- **Vista**: dibuja alguna parte del modelo. Se suscribe al modelo y se vuelve a dibujar cuando recibe una notificación, leyendo directamente del modelo lo que necesite. Varias vistas pueden observar un mismo modelo.
- **Controlador**: recibe los gestos de las personas usuarias para una vista, los interpreta y llama a las operaciones del modelo. No vuelve a dibujar nada; de eso se encarga la notificación de cambio.

La propiedad crucial es el flujo. La entrada va al controlador, el controlador cambia el modelo, el modelo notifica a cada vista y cada vista toma datos frescos. Ninguna vista actualiza a otra vista, y ningún controlador pica los widgets de una vista para «mantenerla sincronizada». Por eso dos ventanas que muestran los mismos productos nunca pueden discrepar: ninguna tiene su propia copia.

El patrón se originó con Trygve Reenskaug en Xerox PARC en 1979, durante el trabajo en [Smalltalk](https://en.wikipedia.org/wiki/Smalltalk), y Glenn Krasner y Stephen Pope lo describieron en detalle para Smalltalk-80 en 1988. En esa forma original, cada vista tenía su propio controlador, y los controladores se encargaban de los eventos de ratón y teclado de bajo nivel. Los toolkits de widgets modernos manejan ellos mismos los eventos de bajo nivel, y por eso patrones posteriores como [Modelo-vista-presentador](../modelo-vista-presentador/) reformularon el rol del controlador.

## Estructura

```mermaid
flowchart LR
    User((User)) -- gestures --> Controller
    Controller -- calls operations --> Model
    Model -- change notification --> View
    Model -- change notification --> ChartView[Second view]
    View -- reads state --> Model
    ChartView -- reads state --> Model
    View -- renders for --> User
```

La persona usuaria actúa sobre una vista; el toolkit dirige el gesto al controlador de esa vista. El controlador llama a una operación del modelo. El modelo se actualiza y notifica a sus observadores. Cada vista, incluidas las vistas de las que el controlador nunca ha oído hablar, vuelve a leer el modelo y se vuelve a dibujar. Las dependencias apuntan hacia adentro: las vistas y los controladores conocen el modelo, y el modelo solo conoce una lista abstracta de oyentes.

## Ejemplo

El modelo es dueño de los niveles de existencias, hace cumplir las reglas y notifica a los oyentes. No tiene idea de que existe un navegador.

```typescript
export interface StockItem {
  readonly sku: string;
  readonly name: string;
  readonly quantity: number;
  readonly reorderPoint: number;
  readonly unitCostCents: number;
}

type Listener = () => void;

export class InventoryModel {
  private readonly items = new Map<string, StockItem>();
  private readonly listeners = new Set<Listener>();

  constructor(initial: StockItem[]) {
    for (const item of initial) this.items.set(item.sku, item);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  all(): StockItem[] {
    return [...this.items.values()];
  }

  lowStockItems(): StockItem[] {
    return this.all().filter((item) => item.quantity < item.reorderPoint);
  }

  totalValueCents(): number {
    return this.all().reduce((sum, item) => sum + item.quantity * item.unitCostCents, 0);
  }

  adjustQuantity(sku: string, delta: number): void {
    const item = this.items.get(sku);
    if (!item) throw new Error(`Unknown SKU ${sku}`);
    const quantity = item.quantity + delta;
    if (quantity < 0) throw new RangeError(`${item.name} cannot go below zero`);
    this.items.set(sku, { ...item, quantity });
    this.notify();
  }

  private notify(): void {
    for (const listener of this.listeners) listener();
  }
}
```

Dos vistas independientes observan el mismo modelo. Cada una toma lo que necesita cuando recibe la notificación.

```typescript
const formatMoney = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(cents / 100);

export class StockTableView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const rows = this.model.all().map((item) => {
      const low = item.quantity < item.reorderPoint ? " class=\"low\"" : "";
      return `<tr${low} data-sku="${item.sku}"><td>${item.name}</td><td>${item.quantity}</td>` +
        `<td><button data-delta="-1">-</button><button data-delta="1">+</button></td></tr>`;
    });
    this.root.innerHTML = `<table><tbody>${rows.join("")}</tbody></table>`;
  }
}

export class StockSummaryView {
  constructor(private readonly root: HTMLElement, private readonly model: InventoryModel) {
    model.subscribe(() => this.render());
    this.render();
  }

  render(): void {
    const low = this.model.lowStockItems();
    const banner = low.length > 0 ? `<p class="warning">${low.length} item(s) below reorder point</p>` : "";
    this.root.innerHTML = `${banner}<p>Total value: ${formatMoney(this.model.totalValueCents())}</p>`;
  }
}
```

El controlador interpreta los gestos (clics de botón y escaneos de códigos de barras) y llama al modelo. Nunca dibuja.

```typescript
export class StockController {
  constructor(
    private readonly model: InventoryModel,
    private readonly reportError: (message: string) => void,
  ) {}

  attachTo(tableRoot: HTMLElement): void {
    tableRoot.addEventListener("click", (event) => {
      const button = (event.target as HTMLElement).closest<HTMLButtonElement>("button[data-delta]");
      const row = button?.closest<HTMLTableRowElement>("tr[data-sku]");
      if (!button || !row) return;
      this.adjust(row.dataset.sku!, Number(button.dataset.delta));
    });
  }

  onBarcodeScanned(sku: string, receivedCount: number): void {
    this.adjust(sku, receivedCount);
  }

  private adjust(sku: string, delta: number): void {
    try {
      this.model.adjustQuantity(sku, delta);
    } catch (error) {
      this.reportError(error instanceof Error ? error.message : String(error));
    }
  }
}

// Wiring it together
declare const scanner: { on(event: "scan", handler: (e: { sku: string; count: number }) => void): void };

const model = new InventoryModel([
  { sku: "WID-100", name: "Widget", quantity: 14, reorderPoint: 10, unitCostCents: 250 },
  { sku: "GAD-200", name: "Gadget", quantity: 3, reorderPoint: 5, unitCostCents: 1_800 },
]);
const table = document.querySelector<HTMLElement>("#stock-table")!;
new StockTableView(table, model);
new StockSummaryView(document.querySelector<HTMLElement>("#stock-summary")!, model);

const controller = new StockController(model, (message) => alert(message));
controller.attachTo(table);
scanner.on("scan", ({ sku, count }) => controller.onBarcodeScanned(sku, count));
```

Fíjate en lo que falta. El camino del código de barras nunca menciona la tabla ni el resumen, y aun así ambos se refrescan. Las reglas están en `InventoryModel`, que puedes probar con llamadas a funciones normales. Y una tercera vista, una gráfica, solo necesitaría una clase nueva que se suscriba; nada de lo existente cambia.

## Cuándo usarlo

- Varias vistas deben mostrar los mismos datos y mantenerse consistentes (una tabla, una gráfica y un resumen de un mismo conjunto de datos).
- Las reglas del dominio son lo bastante sustanciales como para que quieras probarlas sin interfaz de usuario.
- Esperas que la presentación cambie con más frecuencia que las reglas, o que haya que soportar más de una presentación (escritorio y web, por ejemplo).
- La misma intención puede llegar por varios canales de entrada (puntero, teclado, escáner, voz).
- Estás construyendo una aplicación web del lado del servidor, donde el MVC web se corresponde de forma natural con la petición, la acción del controlador, el modelo y la plantilla dibujada.

## Cuándo no usarlo

- Un diálogo o un script pequeño de una sola vista donde cada uno de los tres roles contendría unas cuantas líneas. Un solo componente bien organizado es más claro.
- Tu lógica de vista es sustancial y necesitas probarla: el MVC original deja dentro de las vistas el formato y el estado como «este botón está habilitado», y las vistas son difíciles de probar. Prefiere [Modelo-vista-presentador](../modelo-vista-presentador/), [Vista pasiva](../vista-pasiva/) o [Modelo de presentación](../modelo-de-presentación/).
- Tu framework ya ofrece enlace de datos o un modelo de dibujar a partir del estado. Pelear con él para imponer controladores clásicos agrega ceremonia; sigue [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) o [Modelo-vista-actualización](../modelo-vista-actualización/) en su lugar.
- El modelo cambia con mucha frecuencia y las vistas son caras de volver a dibujar. El ingenuo «notifica todo, vuelve a dibujar todo» puede ser lento; necesitarás notificaciones más finas o una estrategia de actualización distinta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas del dominio se pueden probar sin una pantalla | Las vistas siguen conteniendo lógica de presentación difícil de probar |
| Varias vistas se mantienen consistentes de forma automática | Las cadenas de observadores hacen más difícil rastrear por qué se volvió a dibujar una vista |
| Las vistas o los canales de entrada nuevos no requieren cambios en el modelo | Tres roles agregan indirección en pantallas simples |
| La presentación se puede rediseñar sin tocar las reglas | El término está sobrecargado; «MVC» significa cosas distintas en Smalltalk, en Cocoa y en los frameworks web |
| Vocabulario claro para dividir el trabajo entre quienes desarrollan | Las notificaciones en cascada pueden causar redibujados redundantes o fuera de orden |

La tensión central está entre el desacoplamiento y la trazabilidad. Las actualizaciones basadas en observadores son lo que mantiene sincronizadas varias vistas sin costo, y también son lo que hace difícil responder «¿por qué ocurrió este redibujado, y en qué orden?». Mantén las notificaciones del modelo gruesas y predecibles, evita los modelos que notifican durante sus propias notificaciones, y pon el estado complejo específico de una vista en un objeto de presentación aparte en lugar de en la vista.

## Notas de implementación

- **Ten claro de qué MVC hablas.** En el MVC de Smalltalk, las vistas observan directamente el modelo. En el MVC de Cocoa de Apple, el controlador hace de mediador entre el modelo y la vista, y las vistas no observan el modelo. En el MVC web, la «vista» es una plantilla que se dibuja una vez por petición, así que no hay observación en absoluto; el controlador elige un modelo y una vista por petición, a menudo detrás de un [Controlador frontal](../controlador-frontal/) o de un [Controlador de página](../controlador-de-página/). Di qué variante usas en las discusiones de diseño.
- **Mantén ignorante al modelo.** Si el modelo importa un tipo de vista, un tipo del DOM o una biblioteca de formato, la separación ya se filtró.
- **Cancela las suscripciones.** Las vistas que observan un modelo de larga vida deben quitar su oyente cuando se destruyen, o tendrás fugas de memoria y redibujarás vistas invisibles.
- **No dejes que los controladores dibujen.** En el momento en que un controlador escribe en un widget después de llamar al modelo, tienes dos caminos de actualización y van a discrepar.
- **Agrupa las notificaciones** cuando una operación cambia muchos elementos, para que las vistas se vuelvan a dibujar una vez por acción de la persona usuaria y no una vez por elemento.
- **Pruebas.** Prueba el modelo con pruebas unitarias simples. Prueba los controladores con un modelo real y una fuente de entrada falsa. Mantén las vistas lo bastante delgadas para que unas cuantas pruebas de extremo a extremo las cubran.

## Usos conocidos

- Smalltalk-80 en Xerox PARC, donde el patrón se aplicó por primera vez, y sus descendientes como VisualWorks.
- Los frameworks Cocoa y Cocoa Touch de Apple, que documentan su propia variante de MVC con el controlador como mediador.
- Los frameworks web del lado del servidor: Ruby on Rails, ASP.NET Core MVC y Spring Web MVC. Django sigue la misma separación pero llama a su variante «MTV» (modelo, plantilla, vista).

## Patrones relacionados

- [Observador](../observador/): el mecanismo con el que las vistas se enteran de que el modelo cambió.
- [Modelo-vista-presentador](../modelo-vista-presentador/): reemplaza el controlador con un presentador que también maneja la lógica de presentación y habla con la vista a través de una interfaz.
- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): reemplaza la lógica del controlador y de la vista con un modelo de vista enlazable, para frameworks con enlace de datos.
- [Modelo-vista-actualización](../modelo-vista-actualización/): reemplaza los modelos mutables y los observadores con estado inmutable, mensajes y una función de actualización pura.
- [Presentación-abstracción-control](../presentación-abstracción-control/): organiza una interfaz como una jerarquía de agentes que cooperan, cada uno con su propia presentación y su propio control.
- [Controlador frontal](../controlador-frontal/) y [Controlador de página](../controlador-de-página/): los patrones de controlador de entrada detrás del MVC web.
- [Vista de plantilla](../vista-de-plantilla/): la forma habitual de dibujar una vista en el MVC web.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que MVC aplica al software interactivo.

## Referencias y lecturas adicionales

- Trygve Reenskaug, «Thing-Model-View-Editor: an Example from a planningsystem» y «Models-Views-Controllers», notas técnicas de Xerox PARC, 1979. Las descripciones originales.
- Glenn E. Krasner y Stephen T. Pope, «A Cookbook for Using the Model-View-Controller User Interface Paradigm in Smalltalk-80», *Journal of Object-Oriented Programming*, 1(3), 1988.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. <https://www.wiley.com/en-us/Pattern+Oriented+Software+Architecture+Volume+1+A+System+of+Patterns-p-9780471958697>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La sección 1.2 usa MVC para presentar Observer, Composite y Strategy.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. <https://martinfowler.com/eaaCatalog/modelViewController.html>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Apple, «Model-View-Controller», Cocoa Core Competencies (archivado). <https://developer.apple.com/library/archive/documentation/General/Conceptual/DevPedia-CocoaCore/MVC.html>
- Microsoft, «Overview of ASP.NET Core MVC», Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/mvc/overview>
- Wikipedia, «Model–view–controller». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93controller>
