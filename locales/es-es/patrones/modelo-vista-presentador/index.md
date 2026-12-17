---
title: Modelo-vista-presentador
slug: modelo-vista-presentador
category: user-interface
kind: pattern
summary: Saca la lógica de presentación de la vista y ponla en un presentador que reacciona a los eventos de la vista, trabaja con el modelo y le dice a la vista qué mostrar a través de una interfaz.
aliases:
  - MVP
  - Model-View-Presenter
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - modelo-vista-controlador
  - vista-pasiva
  - modelo-de-presentación
  - modelo-vista-modelo-de-vista
  - objeto-humilde
  - observador
  - doble-de-prueba
---
# Modelo-vista-presentador

## Resumen

Modelo-vista-presentador (MVP, por Model-View-Presenter) divide una pantalla en un modelo con los datos y las reglas del dominio, una vista que es dueña de los widgets y un presentador que contiene la lógica de presentación. La vista reenvía los eventos de la persona usuaria al presentador; el presentador habla con el modelo y después le dice a la vista qué mostrar, a través de una interfaz que la vista implementa. Como el presentador solo conoce esa interfaz, puedes probar casi todo el comportamiento de la pantalla con una vista falsa.

## También conocido como

MVP. Martin Fowler dividió el patrón en dos variantes con nombre en 2006: la [Vista pasiva](../vista-pasiva/) (Passive View), donde la vista no tiene ninguna lógica, y el controlador supervisor (Supervising Controller), donde la vista gestiona el enlace de datos simple y el presentador gestiona todo lo demás.

## Intención

Hacer que el comportamiento de una pantalla (qué pasa cuando la persona usuaria hace clic, qué se habilita, qué error aparece y dónde) se pueda probar y sea independiente del toolkit, sacándolo del código de los widgets y poniéndolo en un objeto ordinario que controla la vista a través de una interfaz estrecha.

## Problema

Considera una pantalla de búsqueda de pedidos en una aplicación de back office. La persona usuaria escribe el correo de un cliente o un número de pedido, elige un filtro de estado y pulsa Buscar. Mientras se ejecuta la búsqueda, el botón se deshabilita y aparece un indicador de carga. Los resultados aparecen en una cuadrícula con los totales formateados; un resultado vacío muestra «Ningún pedido coincide»; un fallo de red muestra un mensaje para reintentar. Si la persona usuaria escribe un número de pedido malformado, la pantalla muestra un error de validación en línea sin llamar al servidor.

En la primera implementación, todo eso vive en la clase de formulario generada por el diseñador de la interfaz gráfica. El gestor de clics del botón de búsqueda mide 80 líneas. Para probar que «un número de pedido malformado muestra un error de validación y nunca llama al servidor», necesitas instanciar el formulario real, que necesita un entorno de ventanas real, y después simular un clic. Las pruebas son lentas, intermitentes y pocas. Cuando el equipo después construye una versión web de la misma pantalla, reescribe cada regla porque nada de eso está separado de los widgets.

[Modelo-vista-controlador](../modelo-vista-controlador/) no lo resuelve del todo. Mueve las reglas del dominio al modelo, pero la lógica de este ejemplo no es lógica del dominio; «deshabilita el botón mientras se busca» es lógica de presentación. En el MVC clásico esa lógica se queda en la vista, donde sigue siendo difícil de probar. Los toolkits modernos además gestionan ellos mismos la entrada de bajo nivel, así que a un controlador aparte para los eventos crudos del ratón le queda poco por hacer.

## Contexto y fuerzas

- **La lógica de presentación es lógica real.** Habilitar, deshabilitar, formatear, validar y ordenar llamadas tiene bugs y merece pruebas.
- **Los widgets son caros de probar.** Todo lo que necesita una ventana, un navegador o un dispositivo en vivo es lento, y muchos ejecutores de pruebas no pueden alojarlo en absoluto.
- **Los toolkits cambian.** La misma pantalla puede necesitar un front end de escritorio, web o móvil a lo largo de su vida.
- **La vista debe seguir sintiéndose nativa.** No puedes hacer pasar cada pulsación de tecla por una abstracción remota sin dañar la capacidad de respuesta.
- **La indirección tiene un coste.** Cada pantalla gana una interfaz y una segunda clase, y las pantallas pequeñas rara vez lo pagan.

## Solución

Introduce un presentador para cada pantalla (o parte significativa de una pantalla) y dale a la vista una interfaz que hable en los términos de la pantalla, no en términos de widgets.

Los participantes son:

- **Modelo**: los objetos y servicios del dominio, como un servicio de búsqueda de pedidos. No sabe nada de la pantalla.
- **Vista**: la clase específica del toolkit que es dueña de los widgets. Implementa una interfaz de vista (`showOrders`, `setSearching`, `showValidationError`) y, cuando la persona usuaria hace algo, llama a un método del presentador (`search`). No toma decisiones.
- **Interfaz de vista**: el contrato entre el presentador y la vista. Es lo que hace que el presentador se pueda probar, porque las pruebas la implementan con un falso. Esto es la [Interfaz separada](../interfaz-separada/) aplicada a la pantalla.
- **Presentador**: recibe las intenciones de la vista, valida la entrada, llama al modelo, decide qué mostrar y empuja los resultados a la vista a través de la interfaz. No guarda referencias a widgets.

El flujo es un circuito que pasa por el presentador: evento de la vista, decisión del presentador, llamada al modelo, decisión del presentador, actualización de la vista. Contrasta esto con MVC, donde el modelo notifica directamente a las vistas. En MVP el presentador normalmente se interpone entre ellos, aunque en la variante del controlador supervisor la vista todavía puede enlazar campos simples al modelo por su cuenta.

Mike Potel describió MVP en 1996 para el modelo de programación en C++ y Java de Taligent. Andy Bower y Blair McGlashan lo adoptaron y lo simplificaron para Dolphin Smalltalk en 2000, que es la forma que siguen la mayoría de las descripciones posteriores.

## Estructura

```mermaid
flowchart LR
    User((User)) -- clicks, types --> View
    View -- forwards intent --> Presenter
    Presenter -- queries, commands --> Model
    Model -- results --> Presenter
    Presenter -- updates through view interface --> IView[[View interface]]
    View -. implements .-> IView
```

La vista implementa la interfaz de vista y guarda una referencia a su presentador. El presentador guarda una referencia a la interfaz, nunca a la vista concreta. En las pruebas, una implementación falsa de la interfaz reemplaza por completo a la vista real, así que el presentador se puede ejercitar con llamadas a funciones simples.

## Ejemplo

El lado del modelo es un servicio que busca pedidos. El presentador depende de él a través de una interfaz para que las pruebas puedan sustituirlo.

```typescript
export type OrderStatus = "pending" | "shipped" | "canceled";

export interface OrderSummary {
  orderNumber: string;
  customerEmail: string;
  status: OrderStatus;
  totalCents: number;
  placedAt: Date;
}

export interface OrderSearchService {
  search(query: { text: string; status?: OrderStatus }, signal: AbortSignal): Promise<OrderSummary[]>;
}

export interface OrderRow {
  orderNumber: string;
  customer: string;
  status: string;
  total: string;
  placed: string;
}

export interface OrderSearchView {
  setSearching(searching: boolean): void;
  showValidationError(message: string | null): void;
  showOrders(rows: OrderRow[]): void;
  showEmptyMessage(message: string): void;
  showFailure(message: string): void;
}
```

El presentador contiene cada decisión que toma la pantalla. También cancela una búsqueda antigua cuando empieza una nueva, un detalle que es un martirio probar a través de widgets reales.

```typescript
const ORDER_NUMBER = /^ORD-\d{6}$/;
const currency = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const dates = new Intl.DateTimeFormat("en-US", { dateStyle: "medium" });

export class OrderSearchPresenter {
  private inFlight: AbortController | null = null;

  constructor(private readonly view: OrderSearchView, private readonly service: OrderSearchService) {}

  async search(text: string, status: OrderStatus | "any"): Promise<void> {
    const trimmed = text.trim();
    const looksLikeOrder = trimmed.toUpperCase().startsWith("ORD");
    if (trimmed.length === 0 || (looksLikeOrder && !ORDER_NUMBER.test(trimmed.toUpperCase()))) {
      this.view.showValidationError("Enter a customer email or an order number like ORD-123456.");
      return;
    }
    this.view.showValidationError(null);

    this.inFlight?.abort();
    const controller = new AbortController();
    this.inFlight = controller;
    this.view.setSearching(true);

    try {
      const orders = await this.service.search(
        { text: trimmed, status: status === "any" ? undefined : status },
        controller.signal,
      );
      if (controller.signal.aborted) return;
      if (orders.length === 0) this.view.showEmptyMessage("No orders match.");
      else this.view.showOrders(orders.map(toRow));
    } catch {
      if (controller.signal.aborted) return;
      this.view.showFailure("Search failed. Check your connection and try again.");
    } finally {
      if (this.inFlight === controller) {
        this.inFlight = null;
        this.view.setSearching(false);
      }
    }
  }
}

function toRow(order: OrderSummary): OrderRow {
  return {
    orderNumber: order.orderNumber,
    customer: order.customerEmail,
    status: order.status[0].toUpperCase() + order.status.slice(1),
    total: currency.format(order.totalCents / 100),
    placed: dates.format(order.placedAt),
  };
}
```

La vista real es un adaptador delgado entre los widgets y la interfaz. Reenvía el clic y dibuja lo que le dicen.

```typescript
export class DomOrderSearchView implements OrderSearchView {
  private readonly presenter: OrderSearchPresenter;

  constructor(private readonly form: HTMLFormElement, service: OrderSearchService) {
    this.presenter = new OrderSearchPresenter(this, service);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = new FormData(form);
      void this.presenter.search(String(data.get("query") ?? ""), data.get("status") as OrderStatus | "any");
    });
  }

  setSearching(searching: boolean): void {
    this.form.querySelector<HTMLButtonElement>("button[type=submit]")!.disabled = searching;
    this.form.classList.toggle("busy", searching);
  }

  showValidationError(message: string | null): void {
    this.form.querySelector<HTMLElement>(".validation")!.textContent = message ?? "";
  }

  showOrders(rows: OrderRow[]): void {
    const body = this.form.querySelector<HTMLTableSectionElement>("tbody")!;
    body.replaceChildren(
      ...rows.map((row) => {
        const tr = document.createElement("tr");
        for (const value of [row.orderNumber, row.customer, row.status, row.total, row.placed]) {
          tr.append(Object.assign(document.createElement("td"), { textContent: value }));
        }
        return tr;
      }),
    );
  }

  showEmptyMessage(message: string): void {
    this.showOrders([]);
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }

  showFailure(message: string): void {
    this.form.querySelector<HTMLElement>(".notice")!.textContent = message;
  }
}
```

Y aquí está la recompensa: una prueba que se ejecuta en milisegundos, sin navegador.

```typescript
class FakeView implements OrderSearchView {
  calls: string[] = [];
  setSearching(searching: boolean) { this.calls.push(`searching:${searching}`); }
  showValidationError(message: string | null) { this.calls.push(`validation:${message ?? ""}`); }
  showOrders(rows: OrderRow[]) { this.calls.push(`orders:${rows.map((r) => r.total).join(",")}`); }
  showEmptyMessage(message: string) { this.calls.push(`empty:${message}`); }
  showFailure(message: string) { this.calls.push(`failure:${message}`); }
}

const neverCalled: OrderSearchService = {
  search: () => { throw new Error("service must not be called"); },
};

const view = new FakeView();
await new OrderSearchPresenter(view, neverCalled).search("ORD-12", "any");
console.assert(view.calls.length === 1 && view.calls[0].startsWith("validation:Enter"));
```

## Cuándo usarlo

- Una pantalla tiene lógica de presentación significativa (validación, reglas de habilitación, orden de las llamadas asíncronas) que quieres cubrir con pruebas unitarias rápidas.
- Tu toolkit no tiene un enlace de datos robusto, o no quieres depender de él (Windows Forms, DOM simple, las vistas antiguas de Android, muchas interfaces de juegos y de sistemas embebidos).
- Quizá necesites admitir más de un front end para el mismo comportamiento de pantalla.
- Personas distintas trabajan en el diseño visual y en el comportamiento, y una interfaz de vista les da una costura limpia.

## Cuándo no usarlo

- Tu framework ofrece un enlace de datos declarativo sólido; [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) necesitará menos código de pegamento.
- Tu framework dibuja a partir del estado (React, Elm, SwiftUI); [Modelo-vista-actualización](../modelo-vista-actualización/) o los componentes simples encajan más naturalmente que una interfaz de vista imperativa.
- La pantalla es trivial (un diálogo de confirmación, una página de configuración estática). La interfaz y el presentador pesarían más que la lógica que contienen.
- No puedes resistir la tentación de que la interfaz de vista crezca con métodos con forma de widget (`setButton3Color`). En ese punto el presentador queda acoplado al layout y las pruebas verifican trivialidades de píxeles.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La lógica de presentación se puede probar con una vista falsa | Una interfaz y una clase extra por pantalla |
| Las vistas pasan a ser delgadas y el código específico del toolkit queda aislado | Las actualizaciones imperativas de «empujar» significan más código que el enlace de datos |
| La lógica del presentador se puede reutilizar entre toolkits | Los presentadores de pantallas complejas pueden hacerse grandes |
| Flujo claro y explícito del evento a la actualización | Es fácil desdibujar la línea entre la lógica del presentador y la del modelo |
| Funciona con cualquier toolkit, con o sin enlace de datos | Dos variantes (Vista pasiva, controlador supervisor) causan confusión de nombres |

La tensión central está en cuánto puede hacer la vista. Una vista que se enlaza directamente al modelo (controlador supervisor) tiene menos código pero más comportamiento sin probar. Una vista que no hace nada (Vista pasiva) se puede probar por completo pero necesita un setter para cada campo. Elige por pantalla: deja que la vista enlace los campos triviales de solo lectura, y lleva al presentador todo lo que tenga una condición, un formato o una secuencia.

## Notas de implementación

- **Diseña la interfaz de vista con el vocabulario de la persona usuaria.** `showOrders(rows)` sobrevive a un rediseño; `setGridDataSource(table)` no.
- **Entrégale a la vista valores listos para mostrarse.** Formatear las fechas y el dinero en el presentador hace que esa lógica se pueda probar y mantiene tontas a las vistas.
- **Decide quién crea a quién.** «Primero la vista» (la vista construye a su presentador, como en el ejemplo) es común en los toolkits de escritorio. «Primero el presentador» (el presentador se crea y se le da una vista) encaja con la inyección de dependencias y con los frameworks de navegación. Sé consistente.
- **Protégete de los resultados asíncronos obsoletos.** Un presentador que ignora la cancelación dibujará alegremente los resultados de una búsqueda antigua encima de una nueva.
- **Mantén las reglas del dominio en el modelo.** Si el presentador empieza a calcular descuentos, esas reglas quedan atrapadas en una sola pantalla.
- **Evita las redes de presentador a presentador.** En las pantallas compuestas por varios presentadores, coordina a través del modelo, de un bus de eventos o de un presentador padre, no haciendo que los presentadores llamen a las vistas de los otros.

## Usos conocidos

- El framework de aplicaciones CommonPoint de Taligent, donde Mike Potel describió el patrón.
- Dolphin Smalltalk, cuyo framework de interfaz de usuario se construyó sobre MVP.
- Google Web Toolkit (GWT), cuya documentación recomendaba MVP para aplicaciones grandes.
- Muchas bases de código de Windows Forms y de Android anteriores a Jetpack, donde MVP era la forma común de hacer comprobables las pantallas antes de que los enfoques basados en enlace de datos pasaran a ser estándar en esas plataformas.

## Patrones relacionados

- [Vista pasiva](../vista-pasiva/): la variante más estricta de MVP, donde la vista no contiene lógica y el presentador fija cada campo.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el ancestro; MVP saca la lógica de presentación de la vista y reemplaza los controladores de bajo nivel con un presentador.
- [Modelo de presentación](../modelo-de-presentación/): mantiene la misma lógica en un objeto independiente de la vista, pero deja que la vista tome el estado de él en lugar de que se lo empujen.
- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): Modelo de presentación más un framework de enlace de datos; no se necesita interfaz de vista.
- [Objeto humilde](../objeto-humilde/): la idea de pruebas detrás de MVP; haz la parte difícil de probar (la vista) tan simple que casi no necesite pruebas.
- [Doble de prueba](../doble-de-prueba/): la vista falsa que se usa para probar los presentadores.
- [Observador](../observador/): la forma en que los presentadores a menudo se enteran de los cambios del modelo.

## Referencias y lecturas adicionales

- Mike Potel, «MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java», Taligent, Inc., 1996.
- Andy Bower y Blair McGlashan, «Twisting the Triad: The Evolution of the Dolphin Smalltalk MVP Application Framework», ESUG, 2000.
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, «Supervising Controller», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler, «Passive View», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler, «Retirement note for Model View Presenter Pattern», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers, «The Humble Dialog Box», Object Mentor, 2002.
- GWT Project, «Large scale application development and MVP». <https://www.gwtproject.org/articles/mvp-architecture.html>
- Wikipedia, «Model–view–presenter». <https://en.wikipedia.org/wiki/Model%E2%80%93view%E2%80%93presenter>
