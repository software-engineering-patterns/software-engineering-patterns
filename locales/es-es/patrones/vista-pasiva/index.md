---
title: Vista pasiva
slug: vista-pasiva
category: user-interface
kind: pattern
summary: Haz de la vista un conjunto de widgets sin ninguna lógica, y deja que un presentador lea la entrada de ella y escriba en ella cada valor y cada estado, para que todo el comportamiento de la pantalla se pueda probar sin la vista.
aliases:
  - Passive View
tags:
  - user-interface
  - presentation
  - testability
  - test-doubles
related:
  - modelo-vista-presentador
  - modelo-de-presentación
  - modelo-vista-modelo-de-vista
  - objeto-humilde
  - doble-de-prueba
  - modelo-vista-controlador
---
# Vista pasiva

## Resumen

La Vista pasiva es la forma más estricta de [Modelo-vista-presentador](../modelo-vista-presentador/). La vista no contiene lógica y no conoce el modelo; solo expone getters y setters simples para sus widgets y reenvía los eventos de la persona usuaria. Un presentador (a veces llamado controlador) gestiona cada evento, lee los valores de la vista, habla con el modelo y escribe de vuelta en la vista cada campo, cada etiqueta y cada indicador de habilitación. Como la vista es demasiado simple para romperse, puedes probar toda la pantalla reemplazándola con un falso.

## Intención

Maximizar la superficie comprobable de una interfaz de usuario sacando de la vista cada decisión, incluida la sincronización entre la vista y el modelo, para que el único código sin probar sea una capa de asignaciones triviales.

## Problema

Imagina la pantalla de reembolsos en una herramienta de atención al cliente. Un agente abre un pedido y ve al cliente, el total del pedido y lo que ya se reembolsó. Escribe un importe de reembolso y elige un motivo. La pantalla muestra cuánto quedará por reembolsar. Si el importe pasa de 200 dólares o el motivo es «Cortesía», aparece un aviso de «Se requiere aprobación de un responsable» y la etiqueta del botón cambia de «Reembolsar» a «Solicitar aprobación». Un importe mayor que el saldo reembolsable muestra un error y deshabilita el botón. Escribir «12.5» está bien; escribir «12.555» o «abc» no.

Esto es mucho comportamiento, y cada pedazo de él ha causado un incidente en algún momento. Una vez alguien reembolsó un pedido dos veces porque el saldo restante no se refrescó. Con [Modelo-vista-presentador](../modelo-vista-presentador/) en su forma de controlador supervisor (Supervising Controller), podrías enlazar el total del pedido y el importe reembolsado directamente de la vista al modelo, y solo pasar por el presentador el comportamiento complejo. Eso deja la visualización del «saldo restante», que es justo lo que falló, en código de enlace sin probar. Necesitas pruebas que puedan afirmar «después de escribir 50, la etiqueta del saldo restante dice $30.00 y el botón está habilitado», sin arrancar un navegador ni un runtime de escritorio.

## Contexto y fuerzas

- **La vista es lo más difícil de probar.** Los toolkits de widgets necesitan una pantalla, un bucle de eventos o un navegador, y las pruebas contra ellos son lentas y frágiles.
- **Los bugs de sincronización son bugs reales.** «La etiqueta no se refrescó» es una categoría común de defectos de interfaz de usuario, y el código de enlace no está exento.
- **Quieres control total.** Algunas pantallas necesitan un orden preciso de las actualizaciones, o necesitan funcionar en toolkits sin enlace de datos.
- **La indirección cuesta.** Cada elemento visible necesita un setter, y cada entrada necesita un getter o un evento, lo que significa más código del que necesitaría el enlace.
- **La simplicidad de la vista es toda la apuesta.** Si la vista adquiere cualquier lógica, esta vuelve a ser lógica sin probar.

## Solución

Reduce la vista a un [Objeto humilde](../objeto-humilde/): algo tan simple que puedes confiar en ello sin pruebas. Pon todo lo demás en un presentador.

Los participantes son:

- **Modelo**: los objetos y servicios del dominio (los pedidos, la política de reembolsos, la API de pagos).
- **Vista**: los widgets. Implementa una interfaz de vista hecha solo de operaciones primitivas: fija este texto, fija este indicador, lee esta entrada y «avísale al presentador cuando la persona usuaria haga X». No tiene condicionales ni referencia al modelo.
- **Interfaz de vista**: el contrato contra el que programa el presentador. Las pruebas la implementan con un [Doble de prueba](../doble-de-prueba/) que registra el estado.
- **Presentador**: gestiona cada evento de la persona usuaria, lee la entrada de la vista, la valida y la analiza, llama al modelo, calcula cada valor que se muestra y escribe cada uno en la vista.

La diferencia con el patrón MVP general es de grado, con una consecuencia tajante. En el controlador supervisor, la vista puede enlazar valores simples al modelo por su cuenta y el presentador solo interviene para la lógica compleja. En la Vista pasiva, la vista nunca ve el modelo, así que no hay enlace que probar ni camino del modelo a la pantalla que se salte al presentador. La diferencia con el [Modelo de presentación](../modelo-de-presentación/) es la dirección: allí, la vista toma el estado de un modelo de la pantalla; aquí, el presentador empuja el estado a la vista.

Martin Fowler le puso nombre a la Vista pasiva en 2006, cuando dividió MVP en Vista pasiva y controlador supervisor. La idea es más antigua: el artículo de Michael Feathers de 2002 «The Humble Dialog Box» describió cómo hacer «humildes» los diálogos para que su lógica se pudiera probar, y la palabra después le dio nombre al patrón más general del Objeto humilde.

## Estructura

```mermaid
sequenceDiagram
    actor Agent
    participant View
    participant Presenter
    participant Model
    Agent->>View: types "50"
    View->>Presenter: amountChanged()
    Presenter->>View: getAmountText()
    View-->>Presenter: "50"
    Presenter->>Model: check refund policy
    Model-->>Presenter: allowed, no approval needed
    Presenter->>View: setRemainingText("$30.00")
    Presenter->>View: setAmountError(null)
    Presenter->>View: setSubmitEnabled(true)
```

Cada flecha que llega a la vista es un setter primitivo, y cada flecha que sale de la vista es una notificación sin datos o un getter. El presentador hace todo el razonamiento. En una prueba, la línea de vida de la vista es un objeto falso, y las aserciones verifican los valores que recibió.

## Ejemplo

La interfaz de vista es de bajo nivel a propósito. Habla en términos de widgets, no del dominio, porque la vista no debe interpretar nada.

```typescript
export type RefundReason = "damaged" | "late" | "wrong-item" | "goodwill";

export interface RefundView {
  // Inputs
  getAmountText(): string;
  getReason(): RefundReason | "";
  // Outputs
  setCustomerText(text: string): void;
  setOrderTotalText(text: string): void;
  setRemainingText(text: string): void;
  setAmountError(text: string | null): void;
  setApprovalNoticeVisible(visible: boolean): void;
  setSubmitLabel(text: string): void;
  setSubmitEnabled(enabled: boolean): void;
  setBusy(busy: boolean): void;
  showResult(text: string): void;
  // Event wiring
  onAmountChanged(handler: () => void): void;
  onReasonChanged(handler: () => void): void;
  onSubmit(handler: () => void): void;
}
```

El presentador es dueño del análisis de la entrada, de las verificaciones de la política, del formato y de cada indicador de habilitación o de visibilidad.

```typescript
export interface Order { id: string; customerName: string; totalCents: number; refundedCents: number }

export interface RefundService {
  refund(orderId: string, amountCents: number, reason: RefundReason): Promise<{ reference: string }>;
  requestApproval(orderId: string, amountCents: number, reason: RefundReason): Promise<{ ticket: string }>;
}

const APPROVAL_THRESHOLD_CENTS = 200_00;
const money = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const fmt = (cents: number) => money.format(cents / 100);

function parseAmount(text: string): number | null {
  const match = /^\s*\$?(\d{1,7})(?:\.(\d{1,2}))?\s*$/.exec(text);
  if (!match) return null;
  return Number(match[1]) * 100 + Number((match[2] ?? "0").padEnd(2, "0"));
}

export class RefundPresenter {
  private busy = false;

  constructor(private readonly view: RefundView, private order: Order, private readonly service: RefundService) {
    view.onAmountChanged(() => this.refresh());
    view.onReasonChanged(() => this.refresh());
    view.onSubmit(() => void this.submit());
    view.setCustomerText(order.customerName);
    view.setOrderTotalText(`${fmt(order.totalCents)} (refunded so far: ${fmt(order.refundedCents)})`);
    this.refresh();
  }

  private get refundableCents(): number {
    return this.order.totalCents - this.order.refundedCents;
  }

  private evaluate(): { amount: number | null; error: string | null; needsApproval: boolean } {
    const text = this.view.getAmountText();
    if (text.trim() === "") return { amount: null, error: null, needsApproval: false };
    const amount = parseAmount(text);
    if (amount === null) return { amount: null, error: "Enter an amount like 12.50.", needsApproval: false };
    if (amount === 0) return { amount: null, error: "The amount must be more than zero.", needsApproval: false };
    if (amount > this.refundableCents) return { amount: null, error: `At most ${fmt(this.refundableCents)} can be refunded.`, needsApproval: false };
    const needsApproval = amount > APPROVAL_THRESHOLD_CENTS || this.view.getReason() === "goodwill";
    return { amount, error: null, needsApproval };
  }

  private refresh(): void {
    const { amount, error, needsApproval } = this.evaluate();
    this.view.setAmountError(error);
    this.view.setRemainingText(fmt(this.refundableCents - (amount ?? 0)));
    this.view.setApprovalNoticeVisible(needsApproval);
    this.view.setSubmitLabel(needsApproval ? "Request approval" : "Refund");
    this.view.setSubmitEnabled(!this.busy && amount !== null && this.view.getReason() !== "");
    this.view.setBusy(this.busy);
  }

  private async submit(): Promise<void> {
    const { amount, needsApproval } = this.evaluate();
    const reason = this.view.getReason();
    if (this.busy || amount === null || reason === "") return;
    this.busy = true;
    this.refresh();
    try {
      if (needsApproval) {
        const { ticket } = await this.service.requestApproval(this.order.id, amount, reason);
        this.view.showResult(`Sent for approval (ticket ${ticket}).`);
      } else {
        const { reference } = await this.service.refund(this.order.id, amount, reason);
        this.order = { ...this.order, refundedCents: this.order.refundedCents + amount };
        this.view.setOrderTotalText(`${fmt(this.order.totalCents)} (refunded so far: ${fmt(this.order.refundedCents)})`);
        this.view.showResult(`Refunded ${fmt(amount)} (reference ${reference}).`);
      }
    } catch {
      this.view.showResult("The refund failed. Nothing was charged back; try again.");
    } finally {
      this.busy = false;
      this.refresh();
    }
  }
}
```

La vista real no es más que asignaciones y reenvío de eventos. No hay un solo `if` que tome una decisión de negocio.

```typescript
export class DomRefundView implements RefundView {
  constructor(private readonly root: HTMLElement) {}
  private q<T extends HTMLElement>(selector: string): T { return this.root.querySelector<T>(selector)!; }

  getAmountText() { return this.q<HTMLInputElement>("#amount").value; }
  getReason() { return this.q<HTMLSelectElement>("#reason").value as RefundReason | ""; }
  setCustomerText(text: string) { this.q("#customer").textContent = text; }
  setOrderTotalText(text: string) { this.q("#order-total").textContent = text; }
  setRemainingText(text: string) { this.q("#remaining").textContent = text; }
  setAmountError(text: string | null) { this.q("#amount-error").textContent = text ?? ""; }
  setApprovalNoticeVisible(visible: boolean) { this.q("#approval-notice").hidden = !visible; }
  setSubmitLabel(text: string) { this.q("#submit").textContent = text; }
  setSubmitEnabled(enabled: boolean) { this.q<HTMLButtonElement>("#submit").disabled = !enabled; }
  setBusy(busy: boolean) { this.root.toggleAttribute("aria-busy", busy); }
  showResult(text: string) { this.q("#result").textContent = text; }
  onAmountChanged(handler: () => void) { this.q("#amount").addEventListener("input", handler); }
  onReasonChanged(handler: () => void) { this.q("#reason").addEventListener("change", handler); }
  onSubmit(handler: () => void) { this.q("#submit").addEventListener("click", handler); }
}

declare const refundService: RefundService;

new RefundPresenter(
  new DomRefundView(document.getElementById("refund")!),
  { id: "ORD-104233", customerName: "Priya Natarajan", totalCents: 80_00, refundedCents: 0 },
  refundService,
);
```

La vista falsa guarda el estado en campos y permite que la prueba «escriba». La prueba verifica exactamente lo que vería el agente.

```typescript
class FakeRefundView implements RefundView {
  amountText = ""; reason: RefundReason | "" = "";
  remaining = ""; amountError: string | null = null; approvalVisible = false;
  submitLabel = ""; submitEnabled = false; result = "";
  private handlers: Record<"amount" | "reason" | "submit", () => void> = { amount: () => {}, reason: () => {}, submit: () => {} };

  getAmountText() { return this.amountText; }
  getReason() { return this.reason; }
  setCustomerText() {}
  setOrderTotalText() {}
  setRemainingText(text: string) { this.remaining = text; }
  setAmountError(text: string | null) { this.amountError = text; }
  setApprovalNoticeVisible(visible: boolean) { this.approvalVisible = visible; }
  setSubmitLabel(text: string) { this.submitLabel = text; }
  setSubmitEnabled(enabled: boolean) { this.submitEnabled = enabled; }
  setBusy() {}
  showResult(text: string) { this.result = text; }
  onAmountChanged(h: () => void) { this.handlers.amount = h; }
  onReasonChanged(h: () => void) { this.handlers.reason = h; }
  onSubmit(h: () => void) { this.handlers.submit = h; }

  type(amount: string) { this.amountText = amount; this.handlers.amount(); }
  choose(reason: RefundReason) { this.reason = reason; this.handlers.reason(); }
}

const fake = new FakeRefundView();
new RefundPresenter(fake, { id: "ORD-1", customerName: "Test", totalCents: 80_00, refundedCents: 0 }, {
  refund: async () => ({ reference: "RF-9" }),
  requestApproval: async () => ({ ticket: "AP-3" }),
});
fake.type("50");
fake.choose("damaged");
console.assert(fake.remaining === "$30.00" && fake.submitEnabled && fake.submitLabel === "Refund");
fake.choose("goodwill");
console.assert(fake.approvalVisible && fake.submitLabel === "Request approval");
fake.type("95");
console.assert(fake.amountError === "At most $80.00 can be refunded." && !fake.submitEnabled);
```

## Cuándo usarlo

- La pantalla conlleva riesgo (dinero, datos médicos, permisos) y quieres cada valor y cada estado visibles cubiertos por pruebas rápidas.
- Tu toolkit no tiene enlace de datos, o su enlace no es fiable o es difícil de probar.
- Necesitas un control preciso del orden y del momento de las actualizaciones de los widgets.
- Quieres que la vista se pueda reemplazar por parte de una persona diseñadora, o por otro toolkit, sin tocar ningún comportamiento.
- Estás añadiendo pruebas a un formulario heredado: extraer un presentador de Vista pasiva es una refactorización mecánica y de bajo riesgo.

## Cuándo no usarlo

- Tu plataforma tiene un buen enlace de datos; [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) da una facilidad de prueba parecida con mucho menos código de pegamento.
- La pantalla sobre todo muestra datos con poco comportamiento. Un setter por campo es pura ceremonia; basta con una plantilla dibujada a partir de un objeto simple, o con el controlador supervisor.
- Dibujas de forma declarativa a partir del estado (React, SwiftUI, Elm). Los setters imperativos pelean con el framework; usa [Modelo-vista-actualización](../modelo-vista-actualización/) o un modelo de vista en su lugar.
- Vistas muy grandes o muy dinámicas (cuadrículas con miles de celdas, lienzos). Una interfaz con un setter por elemento resulta inmanejable y lenta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Casi todo el comportamiento de la pantalla se puede probar con pruebas unitarias | Verbosa: un setter por cada salida, un getter o un evento por cada entrada |
| La vista es trivial, así que el código sin probar es mínimo | Los presentadores pueden hacerse grandes en pantallas complejas |
| No hay caminos de enlace escondidos del modelo a la pantalla | La interfaz de vista está atada al layout y cambia con él |
| Funciona con cualquier toolkit, incluidos los que no tienen enlace | Las llamadas finas a setters pueden causar redibujados redundantes |
| Control preciso del orden de las actualizaciones | Más código que mantener que con el controlador supervisor o MVVM |

La tensión central está entre la facilidad de prueba y la verbosidad. La Vista pasiva compra la mayor superficie probada posible negándose a dejar que la vista haga cualquier cosa, y lo paga en código repetitivo: cada etiqueta es un método en una interfaz, un método en la vista real y un método en el falso. Úsala donde los defectos son caros, y acepta el controlador supervisor o MVVM donde la pantalla es sobre todo de visualización.

## Notas de implementación

- **Nada de condicionales en la vista.** Si te descubres escribiendo `if` en la vista, mueve la decisión al presentador y pasa el resultado como un indicador o una cadena.
- **Mantén el presentador libre de tipos del toolkit.** Debería compilar y ejecutarse en un ejecutor de pruebas sin DOM ni biblioteca de ventanas.
- **Un solo método de refresco.** Recalcular y empujar todo el estado derivado en un solo lugar, como hace `refresh` arriba, previene el bug de «olvidé actualizar la etiqueta en esta rama» que la Vista pasiva busca eliminar.
- **Los falsos basados en estado le ganan a los simulados que graban llamadas.** Una vista falsa que guarda el último valor de cada campo hace que las pruebas se lean como lo que ve la persona usuaria, y sobrevive a refactorizaciones que reordenan las llamadas a setters.
- **Leer de la vista está bien.** El presentador puede tomar los valores de entrada cuando los necesita (`getAmountText`) en lugar de guardarlos en caché; eso mantiene a la vista como la única fuente de lo que escribió la persona usuaria.
- **Agrupa los setters cuando la interfaz crece.** En pantallas grandes, divide la interfaz de vista por panel y dale a cada panel su propio presentador.

## Usos conocidos

- El Humble Dialog Box de Michael Feathers, la técnica de 2002 de extraer la lógica de un diálogo a un «objeto inteligente» comprobable detrás de una interfaz de vista humilde, que la Vista pasiva formaliza.
- Muchas aplicaciones de Windows Forms, de Swing y de Android anteriores a Jetpack usaron presentadores de Vista pasiva para probar pantallas con pruebas unitarias en plataformas con un soporte de enlace débil o inexistente. Son sobre todo bases de código internas, así que tómalo como una práctica extendida y no como un producto con nombre.

## Patrones relacionados

- [Modelo-vista-presentador](../modelo-vista-presentador/): la familia a la que pertenece la Vista pasiva; el controlador supervisor es el hermano más flexible que deja que la vista enlace por su cuenta los datos simples.
- [Modelo de presentación](../modelo-de-presentación/): mantiene la misma lógica fuera de la vista, pero deja que la vista tome el estado en lugar de que se lo empujen.
- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): reemplaza los setters escritos a mano con un motor de enlace.
- [Objeto humilde](../objeto-humilde/): el patrón general de pruebas; la vista pasiva es el objeto humilde.
- [Doble de prueba](../doble-de-prueba/): la vista falsa que hace posibles las pruebas del presentador.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el ancestro en el que las vistas observan el modelo y conservan la lógica de presentación.

## Referencias y lecturas adicionales

- Martin Fowler, «Passive View», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- Martin Fowler, «Supervising Controller», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/SupervisingPresenter.html>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, «Retirement note for Model View Presenter Pattern», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/ModelViewPresenter.html>
- Michael Feathers, «The Humble Dialog Box», Object Mentor, 2002.
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
- Martin Fowler, «Humble Object», bliki de martinfowler.com. <https://martinfowler.com/bliki/HumbleObject.html>
- Mike Potel, «MVP: Model-View-Presenter, The Taligent Programming Model for C++ and Java», Taligent, Inc., 1996.
