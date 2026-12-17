---
title: Botón mágico
slug: botón-mágico
category: anti-patterns
kind: anti-pattern
summary: Toda la lógica de negocio de una pantalla corre dentro del manejador de clic de un solo botón, así que la persona usuaria no recibe ayuda hasta que lo presiona y la lógica no se puede reutilizar ni probar sin la interfaz de usuario.
aliases:
  - UI inteligente
  - Lógica en el manejador de clic
  - Magic Pushbutton
  - Smart UI
  - Logic in the click handler
tags:
  - user-interface
  - separation-of-concerns
  - coupling
  - usability
  - testability
related:
  - modelo-vista-presentador
  - modelo-vista-controlador
  - modelo-de-presentación
  - vista-pasiva
  - capa-de-servicio
  - separación-de-responsabilidades
  - objeto-dios
  - interfaz-optimista
---
# Botón mágico

## Resumen

Un botón mágico es una interfaz de usuario donde el formulario es una cuadrícula pasiva de entradas y todo el trabajo real ocurre en un solo manejador de eventos atado a un botón de "Guardar" o "Enviar". La validación, el cálculo, la persistencia y la navegación se escriben en línea en ese manejador, así que la pantalla y la [lógica de negocio](https://en.wikipedia.org/wiki/Business_logic) se tocan exactamente en un solo momento: el clic. La persona usuaria lo llena todo a ciegas, y el código que decide si su entrada es aceptable no puede correr en ningún otro lugar que no sea dentro de ese botón.

## También conocido como

El nombre viene del artículo de Wikipedia sobre el antipatrón, que describe un sistema dividido en interfaz de usuario y lógica de negocio acopladas mediante un solo punto. Eric Evans describe la versión arquitectónica como la Smart UI (UI inteligente) en *Domain-Driven Design* (2003): poner toda la lógica de negocio en la interfaz de usuario, que él presenta como una elección deliberada y limitada que descarta un modelo de dominio rico. La gente también dice "lógica en el manejador de clic", "sopa de code-behind" o "diseño guiado por formularios".

## Síntomas

- **Un manejador, cientos de líneas.** `submitButton_Click`, `onSubmit` o `handleSave` lee los campos de entrada, los analiza, verifica reglas, calcula totales, escribe en el almacenamiento y muestra mensajes, todo en secuencia.
- **Los errores aparecen solo después de enviar.** La persona usuaria escribe durante tres minutos, hace clic en el botón y recibe "Código postal inválido" para un campo que terminó hace mucho. Nada reacciona mientras escribe.
- **Ninguna guía entre los campos.** Una elección en un campo temprano no puede acotar las opciones de un campo posterior, porque las reglas que conocen la relación viven en el manejador de envío y todavía no han corrido.
- **Las reglas de negocio leen la pantalla.** El código que decide un descuento hace referencia a `document.querySelector("#qty").value` o a `Edit1.Text` en lugar de a un valor tipado.
- **Lógica duplicada entre pantallas.** La misma validación se copia en el botón de "nuevo pedido", en el de "editar pedido" y en el de importación masiva, con pequeñas diferencias que nadie quiso.
- **Las pruebas manejan el navegador.** La única forma de verificar que una regla de descuento funciona es una prueba de extremo a extremo que llena el formulario y hace clic, porque no hay ninguna función que llamar.
- **El manejador es el código más editado del módulo.** Cada campo o regla nueva cae en el mismo lugar, muy parecido a un [Objeto dios](../objeto-dios/) que resulta ser una función.

## Causas

- **Herramientas que lo premian.** Los diseñadores visuales en la tradición del [desarrollo rápido de aplicaciones](https://en.wikipedia.org/wiki/Rapid_application_development) (Visual Basic, Delphi, WinForms, los primeros ASP.NET Web Forms) te dejan hacer doble clic en un botón y caer en un manejador vacío. El camino de menor resistencia es empezar a escribir ahí, y el propio ejemplo del artículo de Wikipedia es un manejador de clic de Delphi que escribe directo en el registro.
- **Pensar en el formulario como un documento de papel.** Un [formulario](https://en.wikipedia.org/wiki/Form_(document)) en papel se llena por completo y luego se entrega. Copiar ese modelo mental al software produce una pantalla que solo "hace algo" al final.
- **La presión del calendario y el poco peso de la experiencia de usuario.** Un solo manejador parece simple. La complejidad queda escondida dentro, y el costo cae sobre las personas usuarias que tienen que volver a escribir los datos después de un rechazo tardío.
- **No hay un lugar donde viva la lógica.** Si el proyecto no tiene modelo, presentador ni [Capa de servicio](../capa-de-servicio/), el manejador es el único hogar disponible.
- **Manejo de solicitudes centrado en el servidor.** Las aplicaciones web clásicas de solicitud y respuesta validaban de forma natural en el POST. Los equipos que pasaron a clientes ricos conservaron la misma forma y agregaron un manejador de JavaScript que hace el trabajo del POST en el navegador.

## Consecuencias

- **Mala usabilidad.** Las personas usuarias se enteran tarde de sus errores y lejos de donde los cometieron, lo que viola las pautas de las heurísticas de usabilidad de Jakob Nielsen sobre prevenir errores y ayudar a las personas usuarias a reconocerlos y recuperarse de ellos. Las personas usuarias novatas y ocasionales son las que más sufren, porque los expertos y los propios desarrolladores del sistema rara vez cometen los errores que el formulario castiga.
- **Acoplamiento temporal.** Todo lo de la interfaz de usuario debe ocurrir antes del clic, y cada regla debe ocurrir después. No puedes correr una regla antes para ayudar a la persona usuaria, ni después para agruparla, sin reestructurar el manejador.
- **Baja cohesión.** Funcionalidades sin relación comparten el manejador solo porque no hay otro lugar donde ponerlas. Un cambio en las reglas de impuestos puede romper la navegación.
- **Reglas que no se pueden probar.** Las reglas de negocio están enredadas con el acceso al DOM y las llamadas de red, así que las pruebas unitarias no son prácticas. La cobertura de la lógica importante es escasa incluso cuando hay muchas pruebas de extremo a extremo.
- **Ninguna reutilización.** Otro canal (una app móvil, una API pública, una importación por lotes) necesita las mismas reglas y recibe una copia, que se desvía.
- **Pantallas difíciles de cambiar.** Rediseñar la disposición significa editar el mismo código que calcula los precios, así que los cambios visuales cargan riesgo de negocio.

## Ejemplo

Una pequeña app de negocio le permite al personal crear una cotización de envío. El formulario tiene un país de destino, un peso, un valor declarado y una casilla de seguro. Todo ocurre cuando se hace clic en el botón "Cotizar y guardar".

```typescript
// quote-form.ts (browser, compiled with lib: ["dom", "es2022"])
const form = document.querySelector<HTMLFormElement>("#quote-form")!;
const saveButton = document.querySelector<HTMLButtonElement>("#save-quote")!;
const message = document.querySelector<HTMLParagraphElement>("#message")!;

saveButton.addEventListener("click", async (event) => {
  event.preventDefault();
  const country = (form.elements.namedItem("country") as HTMLSelectElement).value;
  const weightText = (form.elements.namedItem("weightKg") as HTMLInputElement).value;
  const valueText = (form.elements.namedItem("declaredValue") as HTMLInputElement).value;
  const insured = (form.elements.namedItem("insured") as HTMLInputElement).checked;

  // Validation, discovered only now
  const weight = Number(weightText);
  if (!country) { message.textContent = "Choose a destination."; return; }
  if (!Number.isFinite(weight) || weight <= 0) { message.textContent = "Weight must be positive."; return; }
  if (weight > 30 && country !== "US") { message.textContent = "International parcels are limited to 30 kg."; return; }
  const declared = Number(valueText);
  if (insured && (!Number.isFinite(declared) || declared <= 0)) {
    message.textContent = "Insured parcels need a declared value."; return;
  }

  // Pricing rules, inline
  let cents = country === "US" ? 899 : 2_499;
  cents += Math.ceil(weight) * (country === "US" ? 120 : 450);
  if (insured) cents += Math.max(300, Math.round(declared * 100 * 0.015));

  // Persistence and navigation
  const response = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ country, weight, declared, insured, cents }),
  });
  if (!response.ok) { message.textContent = "Could not save the quote."; return; }
  const { id } = (await response.json()) as { id: string };
  window.location.assign(`/quotes/${id}`);
});
```

Mira lo que vive la persona usuaria. Elige Canadá, escribe 35 kg, marca el seguro y solo después de hacer clic se entera de que aplica el límite de peso. Nunca ve el precio hasta que se guarda. La regla de precios vive en el navegador, donde cualquiera puede editar el valor de `cents` antes de que se envíe, y la herramienta de importación del back office tiene su propia copia de las mismas reglas, un poco distinta. Para probar que "los paquetes internacionales de más de 30 kg se rechazan" necesitas un navegador.

## Solución refactorizada

La corrección es [separar las responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns): darles a las reglas un hogar que no sepa nada de la pantalla, darle a la pantalla una capa delgada que convierta los eventos de la persona usuaria en llamadas a ese hogar, y correr las reglas tan pronto como puedan ser útiles. Martin Fowler llama a la idea general Separated Presentation; el [Modelo-vista-presentador](../modelo-vista-presentador/), el [Modelo de presentación](../modelo-de-presentación/) y la [Vista pasiva](../vista-pasiva/) son formas concretas de hacerlo.

```typescript
// quote-rules.ts: pure, shared by the browser and the server.
export type Country = "US" | "CA" | "MX" | "GB";
export interface QuoteInput { country?: Country; weightKg?: number; declaredValue?: number; insured: boolean }
export type FieldErrors = Partial<Record<"country" | "weightKg" | "declaredValue", string>>;

export function validateQuote(input: QuoteInput): FieldErrors {
  const errors: FieldErrors = {};
  if (!input.country) errors.country = "Choose a destination.";
  if (input.weightKg !== undefined) {
    if (!(input.weightKg > 0)) errors.weightKg = "Weight must be positive.";
    else if (input.country && input.country !== "US" && input.weightKg > 30) {
      errors.weightKg = "International parcels are limited to 30 kg.";
    }
  }
  if (input.insured && !(input.declaredValue !== undefined && input.declaredValue > 0)) {
    errors.declaredValue = "Insured parcels need a declared value.";
  }
  return errors;
}

export function priceQuoteCents(input: Required<QuoteInput>): number {
  const domestic = input.country === "US";
  let cents = domestic ? 899 : 2_499;
  cents += Math.ceil(input.weightKg) * (domestic ? 120 : 450);
  if (input.insured) cents += Math.max(300, Math.round(input.declaredValue * 100 * 0.015));
  return cents;
}

// quote-presenter.ts: owns screen state, knows nothing about the DOM.
export interface QuoteView {
  showErrors(errors: FieldErrors): void;
  showPrice(cents: number | null): void;
  setSaveEnabled(enabled: boolean): void;
  goToQuote(id: string): void;
  showMessage(text: string): void;
}

export class QuotePresenter {
  private input: QuoteInput = { insured: false };

  constructor(
    private readonly view: QuoteView,
    private readonly saveQuote: (input: Required<QuoteInput>) => Promise<{ id: string }>,
  ) {}

  change(patch: Partial<QuoteInput>): void {
    this.input = { ...this.input, ...patch };
    const errors = validateQuote(this.input);
    this.view.showErrors(errors);
    const complete = this.completeInput();
    const ok = complete !== null && Object.keys(errors).length === 0;
    this.view.showPrice(ok ? priceQuoteCents(complete) : null);
    this.view.setSaveEnabled(ok);
  }

  async save(): Promise<void> {
    const complete = this.completeInput();
    if (!complete || Object.keys(validateQuote(complete)).length > 0) return;
    try {
      const { id } = await this.saveQuote(complete);
      this.view.goToQuote(id);
    } catch {
      this.view.showMessage("Could not save the quote. Your entries are kept; try again.");
    }
  }

  private completeInput(): Required<QuoteInput> | null {
    const { country, weightKg, insured } = this.input;
    if (!country || weightKg === undefined) return null;
    return { country, weightKg, insured, declaredValue: this.input.declaredValue ?? 0 };
  }
}

// quote-form.ts: the view only forwards events and renders.
const presenter = new QuotePresenter(domQuoteView(), async (input) => {
  const res = await fetch("/api/quotes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input), // the server recomputes the price with the same rules
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return (await res.json()) as { id: string };
});

const field = <T extends HTMLElement>(name: string) => document.querySelector<T>(`[name="${name}"]`)!;
field<HTMLSelectElement>("country").addEventListener("change", (e) =>
  presenter.change({ country: (e.target as HTMLSelectElement).value as Country }));
field<HTMLInputElement>("weightKg").addEventListener("input", (e) =>
  presenter.change({ weightKg: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("declaredValue").addEventListener("input", (e) =>
  presenter.change({ declaredValue: (e.target as HTMLInputElement).valueAsNumber }));
field<HTMLInputElement>("insured").addEventListener("change", (e) =>
  presenter.change({ insured: (e.target as HTMLInputElement).checked }));
document.querySelector("#save-quote")!.addEventListener("click", () => void presenter.save());

declare function domQuoteView(): QuoteView; // sets textContent, aria-invalid, disabled, location
```

Ahora la persona usuaria ve el límite de peso en el momento en que escribe 35 después de elegir Canadá, y el precio en vivo se actualiza conforme avanza. Las reglas son funciones simples, así que una prueba unitaria es una línea: `validateQuote({ country: "CA", weightKg: 35, insured: false })`. El presentador se puede probar con una vista falsa y una función de guardado falsa, sin navegador. El servidor importa `priceQuoteCents` y recalcula el precio en lugar de confiar en el cliente, así que la herramienta de importación y la API comparten una sola implementación.

Una ruta de migración segura para una pantalla existente:

1. **Extrae primero las reglas.** Saca cada validación y cada cálculo del manejador a funciones puras que reciban valores tipados, usando [Extraer función](../extraer-función/). Mantén al manejador llamándolas, para que el comportamiento no cambie.
2. **Mueve las reglas a donde todos los canales las puedan alcanzar.** Ponlas en un módulo compartido o detrás de una [Capa de servicio](../capa-de-servicio/) en el servidor. El servidor siempre debe volver a validar: la retroalimentación temprana en el navegador es una comodidad, nunca una frontera de seguridad.
3. **Introduce un presentador o un modelo de vista** que sea dueño del estado de la pantalla y llame a las reglas en cada cambio.
4. **Conecta los eventos de los campos** al presentador, y luego reduce el manejador del botón a "llama a guardar".
5. **Borra los duplicados** en otras pantallas y herramientas una vez que llamen a las reglas compartidas.

No te vayas al extremo de validar cada tecla con un viaje de ida y vuelta al servidor. Corre las verificaciones baratas de forma local en cada cambio, corre las verificaciones caras o con autoridad (inventario, crédito, búsqueda de direcciones) al salir del campo o con un debounce, y mantén el envío final como la autoridad.

## Cuándo usarlo

- **Herramientas desechables y prototipos.** Una página interna de administración que usan dos desarrolladores durante un mes no necesita un presentador. Evans dice lo mismo de la Smart UI: para aplicaciones simples con poca lógica, entrega rápido.
- **Formularios de verdad de un solo uso.** Un formulario de inicio de sesión o una sola caja de búsqueda tiene una entrada y una acción. No hay nada que guiar entre campos.
- **Manejadores delgados que solo llaman a otra cosa.** Un manejador de clic que junta los valores y llama a un método de servicio bien probado está bien. El antipatrón es la lógica en el manejador, no el botón.
- **Formularios donde el servidor debe decidirlo todo de una vez.** Algunas decisiones (verificaciones de fraude, reservas de asientos) ocurren legítimamente solo al enviar. Incluso entonces, mantén la regla en el servidor y el manejador delgado.

## Cuándo no usarlo

- **Formularios largos o de varios pasos.** El checkout, las reclamaciones de seguros, la incorporación y los formularios fiscales necesitan retroalimentación temprana y campos dependientes.
- **Reglas compartidas entre canales.** Si una app móvil, una API o un trabajo de importación necesita la misma validación o los mismos precios, la lógica debe vivir fuera de cualquier pantalla.
- **Personas usuarias del público o que usan el sistema ocasionalmente.** Las personas que no usan el sistema a diario cometen más errores y se rinden antes después de un rechazo tardío.
- **Reglas que cambian seguido.** Los precios y la elegibilidad cambian con el negocio; necesitan pruebas unitarias, que un manejador de clic no puede tener fácilmente.
- **Cualquier cosa relevante para la seguridad.** Calcular precios, permisos o límites solo en un manejador del navegador permite que la persona usuaria cambie el resultado.

## Patrones relacionados

- [Modelo-vista-presentador](../modelo-vista-presentador/): la cura más directa; el presentador saca la lógica del manejador y la vista se vuelve delgada.
- [Modelo de presentación](../modelo-de-presentación/) y [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): mantienen el estado y el comportamiento de la pantalla en un objeto que se puede probar y al que se ata la vista.
- [Vista pasiva](../vista-pasiva/): la forma extrema de adelgazar la vista, útil cuando quieres casi nada de código sin probar en la interfaz de usuario.
- [Modelo-vista-controlador](../modelo-vista-controlador/): la separación original de la presentación respecto de la lógica de dominio.
- [Capa de servicio](../capa-de-servicio/): les da a las operaciones de negocio un solo hogar al que llaman todas las pantallas y canales.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que viola el botón mágico.
- [Objeto dios](../objeto-dios/): el pariente a nivel de clase; el manejador de un botón mágico a menudo es la puerta principal del objeto dios.
- [Interfaz optimista](../interfaz-optimista/): una técnica de interfaz de usuario distinta, sobre la capacidad de respuesta después de una acción; no arregla la lógica atrapada en un manejador, pero combina bien con un presentador.

## Referencias y lecturas adicionales

- Wikipedia, "Magic pushbutton". <https://en.wikipedia.org/wiki/Magic_pushbutton>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Describe el enfoque Smart UI, cuándo es aceptable y por qué excluye un diseño guiado por el modelo. <https://www.domainlanguage.com/ddd/>
- Martin Fowler, "GUI Architectures", 2006. Recorre los formularios y controles, MVC y MVP, y explica por qué la lógica en los widgets es difícil de probar. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, "Separated Presentation". <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Cubre Service Layer y la separación de la presentación respecto de la lógica de dominio. <https://martinfowler.com/books/eaa.html>
- Michael Feathers, "The Humble Dialog Box", Object Mentor, 2002. Un artículo temprano sobre sacar la lógica de los diálogos para poder probarla.
- Jakob Nielsen, "10 Usability Heuristics for User Interface Design", Nielsen Norman Group. <https://www.nngroup.com/articles/ten-usability-heuristics/>
- Alan Cooper, Robert Reimann, David Cronin y Christopher Noessel, *About Face: The Essentials of Interaction Design*, 4.ª edición, Wiley, 2014. Pautas sobre los formularios, la retroalimentación y cómo evitar los mensajes de error modales.
- Wikipedia, "Anti-pattern". <https://en.wikipedia.org/wiki/Anti-pattern>
