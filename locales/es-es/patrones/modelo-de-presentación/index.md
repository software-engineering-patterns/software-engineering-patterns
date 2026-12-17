---
title: Modelo de presentación
slug: modelo-de-presentación
category: user-interface
kind: pattern
summary: Representa el estado y el comportamiento de una pantalla en una clase independiente de cualquier toolkit de interfaz de usuario, y mantén la vista real como una capa delgada que se sincroniza con ella.
aliases:
  - Modelo de aplicación
  - Presentation Model
  - Application Model
tags:
  - user-interface
  - presentation
  - testability
  - separation-of-concerns
related:
  - modelo-vista-modelo-de-vista
  - modelo-vista-presentador
  - vista-pasiva
  - modelo-vista-controlador
  - objeto-humilde
  - observador
  - objeto-de-transferencia-de-datos
---
# Modelo de presentación

## Resumen

Un modelo de presentación es una clase ordinaria que modela una pantalla: los valores que muestra, qué controles están habilitados, qué está seleccionado y qué pasa cuando la persona usuaria actúa. No sabe nada de widgets. La vista real es una capa delgada que copia los valores del modelo de presentación a los widgets y devuelve los cambios de la persona usuaria. Como la lógica de la pantalla vive en un objeto simple, puedes probarla sin una interfaz de usuario.

## También conocido como

Modelo de aplicación (Application Model), el nombre más antiguo de VisualWorks Smalltalk para una idea parecida. [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/) es el mismo patrón especializado para plataformas con un motor de enlace de datos, y su «modelo de vista» es un modelo de presentación con otro nombre.

## Intención

Sacar el estado y el comportamiento de una vista a una clase de modelo independiente del toolkit, para que la vista pase a ser una proyección de esa clase sobre la pantalla, y la lógica se pueda probar y reutilizar.

## Problema

Considera un diálogo para reservar citas en un sistema de agenda de una clínica. La recepcionista elige a un profesional de la salud, lo que carga los horarios libres de esa persona para el día elegido. Elegir un horario muestra su duración. Una casilla «Enviar recordatorio» habilita una lista desplegable para elegir con cuánta anticipación enviarlo, pero la lista solo ofrece anticipaciones que caben antes del horario (nada de «24 horas antes» para una cita dentro de tres horas). El botón Reservar se habilita cuando hay un horario seleccionado y, si se pide un recordatorio por mensaje de texto, el paciente tiene un número de teléfono registrado. El título del diálogo dice «Reservar con la Dra. Okafor» o «Reservar cita» cuando no se ha elegido a nadie.

Ninguna de esas reglas es una regla del dominio; al motor de agenda de la clínica no le importa si una lista desplegable está habilitada. Son reglas sobre esta pantalla. Ponlas en los gestores de eventos de los widgets y obtienes el resultado de siempre: la lógica de «¿está habilitado Reservar?» está repartida entre cinco gestores de cambios, cada uno recalculándola de forma ligeramente distinta, y probarla significa controlar un diálogo real.

[Modelo-vista-presentador](../modelo-vista-presentador/) resuelve esto haciendo que un presentador empuje cada cambio a una interfaz de vista. Eso funciona, pero para una pantalla con tanto estado interdependiente, el presentador se convierte en una lista de instrucciones «después de que cambie X, llama a setY, setZ y setW». Preferirías tener un objeto que simplemente sea el estado de la pantalla, y que cualquier vista pueda leer.

## Contexto y fuerzas

- **El estado de la pantalla es más rico que el estado del dominio.** La selección, la habilitación, la visibilidad y el texto que se muestra existen solo por la pantalla.
- **Ese estado necesita pruebas.** Las reglas de habilitación y de filtrado se rompen a menudo y son baratas de probar de forma aislada.
- **Las vistas deben mantenerse sincronizadas.** Algo tiene que copiar el estado entre el modelo de presentación y los widgets, y ese código tiene que vivir en algún sitio.
- **El modelo debe mantenerse libre de toolkits.** En el momento en que hace referencia a un tipo de widget, deja de poder probarse y reutilizarse.
- **No todas las plataformas enlazan.** Sin un motor de enlace, la sincronización se escribe a mano; con uno, gran parte desaparece.

## Solución

Crea un modelo de presentación por pantalla (o por panel significativo). Contiene una copia de todos los datos que muestra la vista, en forma lista para mostrarse, más cada indicador que la vista necesita (habilitado, visible, seleccionado), y expone métodos para cada acción de la persona usuaria. Habla con el modelo del dominio y con los servicios para cargar y guardar.

Los participantes son:

- **Modelo del dominio**: el motor de agenda, los expedientes de pacientes, etc. No sabe de pantallas.
- **Modelo de presentación**: una abstracción de la vista. Contiene el estado de la pantalla como propiedades simples, deriva indicadores como `canBook` y expone acciones como `selectPractitioner`. Hace referencia al modelo del dominio, nunca a la vista.
- **Vista**: los widgets más el código de sincronización. Escribe la entrada de la persona usuaria en el modelo de presentación, invoca sus acciones y refresca los widgets a partir de sus propiedades.

La decisión de diseño interesante es dónde vive el código de sincronización. Fowler describe ambas opciones. La elección habitual es ponerlo en la vista: la vista hace referencia al modelo de presentación y, después de cada evento de la persona usuaria, vuelve a leer todo el estado (un enfoque de «refrescar todo»). La alternativa lo pone en el modelo de presentación, que entonces necesita una referencia a la vista; eso rara vez vale la pena, porque reintroduce el acoplamiento que el patrón busca eliminar. Si tu plataforma tiene un motor de enlace, el enlazador hace la sincronización por ti, y llegaste a MVVM.

Esta es la diferencia clave con MVP. En MVP a la vista se le dice qué mostrar; en el Modelo de presentación la vista pregunta. El modelo de presentación no tiene idea de cuántas vistas lo leen, ni cómo.

## Estructura

```mermaid
flowchart LR
    User((User)) -- edits, clicks --> View
    View -- writes input, calls actions --> PM[Presentation model]
    View -- reads state on refresh --> PM
    PM -- loads, saves --> Domain[Domain model and services]
```

La vista guarda una referencia al modelo de presentación y el modelo de presentación guarda una referencia al dominio. No hay flecha del modelo de presentación a la vista. Después de cada acción de la persona usuaria, la vista llama al modelo de presentación y después refresca sus widgets a partir de él. Opcionalmente, el modelo de presentación lanza un único evento de «cambió» (un [Observador](../observador/)) para que la vista también se refresque después de las cargas asíncronas.

## Ejemplo

El modelo de presentación del diálogo de reservas contiene todo el estado y todas las reglas de la pantalla. Formatea las horas, filtra las opciones de recordatorio y decide qué está habilitado, sin referencia a ningún widget.

```typescript
export interface Practitioner { id: string; name: string }
export interface Slot { start: Date; minutes: number }
export interface Patient { id: string; name: string; phone: string | null }

export interface SchedulingService {
  practitioners(): Promise<Practitioner[]>;
  freeSlots(practitionerId: string, day: Date): Promise<Slot[]>;
  book(request: { practitionerId: string; patientId: string; start: Date; reminderMinutesBefore: number | null }): Promise<{ confirmation: string }>;
}

const REMINDER_OPTIONS = [15, 60, 24 * 60] as const;
const timeFormat = new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" });

export class BookingPresentationModel {
  practitioners: Practitioner[] = [];
  slots: Slot[] = [];
  selectedPractitionerId: string | null = null;
  selectedSlotIndex: number | null = null;
  sendReminder = false;
  reminderMinutesBefore: number = REMINDER_OPTIONS[1];
  isBusy = false;
  message: string | null = null;

  private readonly listeners = new Set<() => void>();

  constructor(private readonly service: SchedulingService, private readonly patient: Patient, private readonly day: Date, private readonly now: () => Date = () => new Date()) {}

  onChange(listener: () => void): void { this.listeners.add(listener); }
  private changed(): void { this.listeners.forEach((l) => l()); }

  // Derived, display-ready state
  get title(): string {
    const p = this.practitioners.find((x) => x.id === this.selectedPractitionerId);
    return p ? `Book with ${p.name}` : "Book appointment";
  }
  get slotLabels(): string[] {
    return this.slots.map((s) => `${timeFormat.format(s.start)} (${s.minutes} min)`);
  }
  get selectedSlot(): Slot | null {
    return this.selectedSlotIndex === null ? null : this.slots[this.selectedSlotIndex] ?? null;
  }
  get reminderOptions(): Array<{ minutes: number; label: string }> {
    const slot = this.selectedSlot;
    const minutesUntil = slot ? (slot.start.getTime() - this.now().getTime()) / 60_000 : Infinity;
    return REMINDER_OPTIONS.filter((m) => m < minutesUntil).map((m) => ({ minutes: m, label: m >= 60 ? `${m / 60} hour(s) before` : `${m} minutes before` }));
  }
  get isReminderPickerEnabled(): boolean {
    return this.sendReminder && this.reminderOptions.length > 0;
  }
  get phoneWarning(): string | null {
    return this.sendReminder && !this.patient.phone ? `${this.patient.name} has no phone number on file.` : null;
  }
  get canBook(): boolean {
    return !this.isBusy && this.selectedSlot !== null && this.phoneWarning === null;
  }

  // Actions
  async load(): Promise<void> {
    this.practitioners = await this.service.practitioners();
    this.changed();
  }

  async selectPractitioner(id: string): Promise<void> {
    this.selectedPractitionerId = id;
    this.selectedSlotIndex = null;
    this.slots = [];
    this.isBusy = true;
    this.changed();
    try {
      const slots = await this.service.freeSlots(id, this.day);
      if (this.selectedPractitionerId === id) this.slots = slots; // ignore stale replies
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }

  selectSlot(index: number | null): void {
    this.selectedSlotIndex = index;
    const allowed = this.reminderOptions.map((o) => o.minutes);
    if (!allowed.includes(this.reminderMinutesBefore)) this.reminderMinutesBefore = allowed.at(-1) ?? REMINDER_OPTIONS[0];
  }

  async book(): Promise<void> {
    const slot = this.selectedSlot;
    if (!this.canBook || !slot || !this.selectedPractitionerId) return;
    this.isBusy = true;
    this.changed();
    try {
      const { confirmation } = await this.service.book({
        practitionerId: this.selectedPractitionerId,
        patientId: this.patient.id,
        start: slot.start,
        reminderMinutesBefore: this.isReminderPickerEnabled ? this.reminderMinutesBefore : null,
      });
      this.message = `Booked. Confirmation ${confirmation}.`;
    } catch {
      this.message = "That slot was just taken. Pick another.";
    } finally {
      this.isBusy = false;
      this.changed();
    }
  }
}
```

La vista hace referencia al modelo de presentación, escribe la entrada en él y refresca cada widget a partir de él. Este enfoque de «refrescar todo» es simple y difícil de hacer mal.

```typescript
function queryElements(root: HTMLElement) {
  return {
    title: root.querySelector<HTMLElement>("h2")!,
    practitioner: root.querySelector<HTMLSelectElement>("#practitioner")!,
    slot: root.querySelector<HTMLSelectElement>("#slot")!,
    reminder: root.querySelector<HTMLInputElement>("#send-reminder")!,
    reminderLead: root.querySelector<HTMLSelectElement>("#reminder-lead")!,
    warning: root.querySelector<HTMLElement>(".warning")!,
    message: root.querySelector<HTMLElement>(".message")!,
    book: root.querySelector<HTMLButtonElement>("#book")!,
  };
}

export class BookingDialogView {
  private readonly el: ReturnType<typeof queryElements>;

  constructor(root: HTMLElement, private readonly model: BookingPresentationModel) {
    this.el = queryElements(root);
    model.onChange(() => this.refresh());
    this.el.practitioner.addEventListener("change", () => void model.selectPractitioner(this.el.practitioner.value));
    this.el.slot.addEventListener("change", () => { model.selectSlot(this.el.slot.value === "" ? null : Number(this.el.slot.value)); this.refresh(); });
    this.el.reminder.addEventListener("change", () => { model.sendReminder = this.el.reminder.checked; this.refresh(); });
    this.el.reminderLead.addEventListener("change", () => { model.reminderMinutesBefore = Number(this.el.reminderLead.value); this.refresh(); });
    this.el.book.addEventListener("click", () => void model.book());
    this.refresh();
  }

  private refresh(): void {
    const m = this.model;
    this.el.title.textContent = m.title;
    fillSelect(this.el.practitioner, m.practitioners.map((p) => [p.id, p.name]), m.selectedPractitionerId);
    fillSelect(this.el.slot, m.slotLabels.map((label, i) => [String(i), label]), m.selectedSlotIndex === null ? null : String(m.selectedSlotIndex));
    this.el.reminder.checked = m.sendReminder;
    fillSelect(this.el.reminderLead, m.reminderOptions.map((o) => [String(o.minutes), o.label]), String(m.reminderMinutesBefore));
    this.el.reminderLead.disabled = !m.isReminderPickerEnabled;
    this.el.warning.textContent = m.phoneWarning ?? "";
    this.el.message.textContent = m.message ?? "";
    this.el.book.disabled = !m.canBook;
  }
}

function fillSelect(select: HTMLSelectElement, options: Array<[string, string]>, selected: string | null): void {
  select.replaceChildren(new Option("Choose...", ""), ...options.map(([value, label]) => new Option(label, value)));
  select.value = selected ?? "";
}
```

Las pruebas leen directamente las propiedades del modelo de presentación; no interviene ninguna vista.

```typescript
const fixedNow = new Date("2026-03-02T09:00:00");
const service: SchedulingService = {
  practitioners: async () => [{ id: "p1", name: "Dr. Okafor" }],
  freeSlots: async () => [{ start: new Date("2026-03-02T11:00:00"), minutes: 30 }],
  book: async () => ({ confirmation: "C-42" }),
};
const pmUnderTest = new BookingPresentationModel(service, { id: "pt9", name: "Sam Lee", phone: null }, fixedNow, () => fixedNow);
await pmUnderTest.load();
await pmUnderTest.selectPractitioner("p1");
pmUnderTest.selectSlot(0);
pmUnderTest.sendReminder = true;
console.assert(pmUnderTest.title === "Book with Dr. Okafor");
console.assert(pmUnderTest.reminderOptions.every((o) => o.minutes < 120)); // 24-hour option filtered out
console.assert(!pmUnderTest.canBook && pmUnderTest.phoneWarning !== null);
```

## Cuándo usarlo

- Una pantalla tiene un estado rico e interdependiente (habilitación, filtrado, etiquetas derivadas) que quieres probar sin una interfaz de usuario.
- Quieres una representación de una pantalla independiente de la vista que varias vistas, o varios toolkits, puedan compartir.
- Tu plataforma no tiene un motor de enlace, pero prefieres que la vista tome el estado en lugar de que un presentador se lo empuje.
- Estás migrando entre toolkits de interfaz de usuario y quieres que la lógica de la pantalla sobreviva al cambio.
- Quieres razonar sobre una pantalla como un solo objeto de estado, por ejemplo para guardar y restaurar un formulario a medio rellenar.

## Cuándo no usarlo

- Tu plataforma tiene enlace de datos: usa [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/), que es este patrón más el enlazador de la plataforma.
- Necesitas control absoluto sobre cada actualización de widget, por ejemplo para animar los cambios. La [Vista pasiva](../vista-pasiva/) permite que un presentador decida exactamente qué cambia y cuándo.
- La pantalla es simple. Un modelo de presentación que refleja tres campos uno a uno es pura sobrecarga.
- Dibujas a partir de estado inmutable (Elm, React con reducers). [Modelo-vista-actualización](../modelo-vista-actualización/) da la misma facilidad de prueba sin sincronización mutable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Todo el estado y todas las reglas de la pantalla se pueden probar en una clase simple | Código de sincronización escrito a mano cuando no hay enlazador |
| La vista es delgada y específica del toolkit | Duplica los datos del dominio en forma de pantalla, y hay que mantenerlos frescos |
| Varias vistas pueden compartir un modelo de presentación | «Refrescar todo» puede ser lento en pantallas grandes |
| Es fácil guardar, restaurar o inspeccionar el estado de la pantalla | El estado mutable compartido invita al acoplamiento accidental entre vistas |
| No hay interfaz de vista que mantener, a diferencia de MVP | El código de sincronización en la vista queda, a su vez, sin probar |

La tensión central está en dónde vive la sincronización y cuánto cuesta. El Modelo de presentación hace que la lógica se pueda probar sacándola de la vista, pero algo todavía tiene que copiar el estado entre el modelo de presentación y los widgets. Sin un enlazador, ese código está en la vista, sin probar. Mantenlo mecánico (sin condiciones, solo «copia la propiedad al widget») para que sea obviamente correcto, y prefiere un enfoque de «refrescar todo» hasta que el perfilado diga lo contrario.

## Notas de implementación

- **Modela la pantalla, no el dominio.** Propiedades como `isReminderPickerEnabled` y `slotLabels` van aquí; las reglas de reserva van en el modelo del dominio.
- **Usa propiedades calculadas para el estado derivado.** Los getters como `canBook` no pueden desincronizarse porque se calculan en cada lectura.
- **Prefiere tomar a empujar.** Deja que la vista le pida todo al modelo de presentación después de cada evento. Una sola notificación gruesa de «cambió» basta para las actualizaciones asíncronas.
- **Protege las respuestas asíncronas.** La verificación de respuestas obsoletas en `selectPractitioner` evita que los horarios de un profesional aparezcan bajo otro.
- **No hagas referencia a la vista.** Fowler permite la alternativa de mantener el código de sincronización en el modelo de presentación, pero trae de vuelta el acoplamiento, así que trátala como una excepción.
- **Inyecta el tiempo y los servicios.** La función `now` del ejemplo hace que las reglas que dependen del tiempo se puedan probar.

## Usos conocidos

- El Application Model de VisualWorks Smalltalk, descrito en «GUI Architectures» de Fowler como un precursor.
- JGoodies Binding para Java Swing, construido alrededor de modelos de presentación y modelos de valor.
- Modelo-vista-modelo de vista en WPF, .NET MAUI y Android Jetpack, que es el Modelo de presentación más un motor de enlace, como lo describió John Gossman al presentarlo.

## Patrones relacionados

- [Modelo-vista-modelo de vista](../modelo-vista-modelo-de-vista/): el Modelo de presentación especializado para plataformas que ofrecen enlace de datos.
- [Modelo-vista-presentador](../modelo-vista-presentador/): mantiene la misma lógica fuera de la vista, pero el presentador empuja las actualizaciones a través de una interfaz de vista.
- [Vista pasiva](../vista-pasiva/): la elección opuesta sobre la sincronización: el presentador la hace toda y la vista es completamente inerte.
- [Modelo-vista-controlador](../modelo-vista-controlador/): el ancestro, donde las vistas observan directamente el modelo del dominio y el estado de la vista se queda en la vista.
- [Objeto humilde](../objeto-humilde/): la estrategia de pruebas; la vista difícil de probar se reduce a copiado mecánico.
- [Observador](../observador/): la forma en que el modelo de presentación puede anunciar cambios asíncronos.
- [Objeto de transferencia de datos](../objeto-de-transferencia-de-datos/): otro tipo de «modelo con la forma de su consumidor», que se usa a través de fronteras de proceso y no para el comportamiento de una pantalla.

## Referencias y lecturas adicionales

- Martin Fowler, «Presentation Model», martinfowler.com, 2004. <https://martinfowler.com/eaaDev/PresentationModel.html>
- Martin Fowler, «GUI Architectures», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/uiArchs.html>
- Martin Fowler, «Separated Presentation», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/SeparatedPresentation.html>
- John Gossman, «Introduction to Model/View/ViewModel pattern for building WPF apps», blog de Microsoft, 2005. <https://learn.microsoft.com/en-us/archive/blogs/johngossman/introduction-to-modelviewviewmodel-pattern-for-building-wpf-apps>
- Josh Smith, «WPF Apps With The Model-View-ViewModel Design Pattern», *MSDN Magazine*, febrero de 2009. <https://learn.microsoft.com/en-us/archive/msdn-magazine/2009/february/patterns-wpf-apps-with-the-model-view-viewmodel-design-pattern>
- Martin Fowler, «Passive View», martinfowler.com, 2006. <https://martinfowler.com/eaaDev/PassiveScreen.html>
- JGoodies. <https://www.jgoodies.com/>
- Gerard Meszaros, *xUnit Test Patterns: Refactoring Test Code*, Addison-Wesley, 2007, «Humble Object». <http://xunitpatterns.com/Humble%20Object.html>
