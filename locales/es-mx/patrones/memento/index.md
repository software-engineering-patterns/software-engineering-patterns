---
title: Memento
slug: memento
category: object-oriented-design
kind: pattern
summary: Captura el estado interno de un objeto en una instantánea opaca que otro objeto puede guardar y devolver después, para restaurar el estado sin romper el encapsulamiento.
aliases:
  - Token
  - Instantánea
  - Memento
  - Snapshot
tags:
  - gof
  - behavioral
  - undo
  - encapsulation
related:
  - comando
  - iterador
  - prototipo
  - objeto-inmutable
  - copia-en-escritura
  - instantánea
  - fuente-de-eventos
  - interfaz-optimista
---
# Memento

## Resumen

El Memento permite que un objeto (el originador) empaquete su estado en una instantánea que solo él sabe leer. Otro objeto (el cuidador) guarda esas instantáneas y devuelve una cuando llega el momento de revertir, pero no puede mirar adentro ni cambiarlas. Obtienes deshacer, puntos de control y experimentos de "qué pasaría si" sin exponer los campos del originador al resto del programa.

## También conocido como

Token, el alias que da el libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). En el uso cotidiano se dice instantánea o punto de control.

## Intención

Sin violar el [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)), capturar y externalizar el estado interno de un objeto para que el objeto pueda restaurarse a ese estado más tarde. Las dos mitades de esa oración tiran en direcciones opuestas, y el patrón existe para satisfacer ambas: el estado sale del objeto, y aun así nadie más que el objeto puede leerlo.

## Problema

Piensa en el cotizador que usa un equipo de ventas B2B para poner precio a muebles de oficina para clientes corporativos. Una cotización tiene líneas, cantidades, un descuento negociado, una fecha de vencimiento y un conjunto de reglas de negocio: no se permiten descuentos de más del 40%, las cantidades deben ser positivas y el total debe mantenerse por encima de un margen mínimo antes de poder enviar la cotización.

Los representantes de ventas pidieron tres cosas:

- **Deshacer**, varios pasos hacia atrás, porque experimentan mientras hablan por teléfono con los clientes.
- **Escenarios de qué pasaría si**: "muéstrame el total con un aumento del 5% en el precio de lista y un descuento del 15%, y si queda por debajo del mínimo, regresa todo como estaba".
- **Operaciones masivas seguras**: cambiar el precio de cada línea debería tener éxito por completo o dejar la cotización intacta.

La solución rápida fue dejar que el componente de historial copiara los campos de la cotización: `history.push({ lines: quote.lines, discount: quote.discount, ... })`. Eso obligó a la clase `Quote` a exponer cada campo con un getter y un setter públicos para que el historial pudiera leerlos y escribirlos. En pocas semanas, otro código empezó a usar esos setters directamente, saltándose la validación del descuento, y una cotización con 55% de descuento llegó a un cliente. Cuando el equipo agregó un campo `validUntil`, el historial no lo copiaba, así que deshacer dejaba en silencio la fecha de vencimiento cambiada. Y como `quote.lines` era un arreglo mutable compartido entre la cotización y el historial, editar una cantidad cambiaba también la copia "guardada".

El problema de fondo: revertir requiere que alguien fuera del objeto guarde su estado, y la forma obvia de hacerlo rompe la capacidad del objeto de proteger sus propias invariantes.

## Contexto y fuerzas

- **El estado debe guardarse fuera del objeto.** Las pilas de deshacer, los puntos de control y los borradores viven en otros componentes con otros ciclos de vida.
- **El objeto debe conservar el control de sus invariantes.** Abrir todos los campos para poder guardarlos y restaurarlos invita al mal uso.
- **El estado guardado debe ser completo y consistente.** Una instantánea a la que le falta un campo, o que comparte una referencia mutable, es peor que no tener ninguna.
- **Las instantáneas pueden ser costosas.** Copiar un grafo de objetos grande en cada pulsación de tecla cuesta memoria y tiempo.
- **Quien guarda no debería depender del formato.** Si el componente de historial conoce los campos de la cotización, cada cambio de campo se propaga hasta él.

## Solución

Deja que el originador cree la instantánea él mismo. Devuelve un objeto memento cuyo contenido solo es visible para el originador. El cuidador recibe mementos, los guarda como quiera y después le pasa uno de vuelta al método `restore` del originador. El cuidador ve solo una interfaz estrecha (quizá una etiqueta y una marca de tiempo); el originador ve el estado completo.

Los participantes son:

- **Originador**: el objeto cuyo estado se guarda, como `Quote`. Crea mementos de su estado actual y se restaura a partir de ellos.
- **Memento**: la instantánea. Expone una interfaz estrecha a todos los demás y una amplia al originador.
- **Cuidador**: guarda mementos sin examinarlos ni modificarlos, como `QuoteHistory` con sus pilas de deshacer y rehacer.

C++ implementa la división de "interfaz amplia para el originador, interfaz estrecha para todos los demás" con clases `friend`. TypeScript no tiene friends, pero un `WeakMap` con alcance de módulo que va del memento al estado da el mismo efecto: el cuidador tiene un objeto con solo una etiqueta, y solo el código del módulo del originador puede buscar el estado que hay detrás.

El costo de una instantánea depende de cómo se representa el estado. Si el estado del originador es mutable, el memento debe guardar una copia profunda. Si el estado es un [Objeto inmutable](../objeto-inmutable/) que se reemplaza en cada cambio, una instantánea es solo una referencia, y las instantáneas sucesivas comparten la mayor parte de su estructura. Esa idea, cercana a la [Copia en escritura](../copia-en-escritura/), es lo que hace barato el deshacer en las bibliotecas de estado modernas.

## Estructura

```mermaid
classDiagram
    class Quote {
        -state: QuoteState
        +addLine(line)
        +applyDiscount(percent)
        +save(label) QuoteMemento
        +restore(memento)
    }
    class QuoteMemento {
        +label: string
        +takenAt: Date
    }
    class QuoteState {
        <<private to Quote module>>
        lines
        discountPercent
        validUntil
    }
    class QuoteHistory {
        -undoStack: QuoteMemento[]
        -redoStack: QuoteMemento[]
        +record(label, change)
        +undo()
        +redo()
    }
    Quote ..> QuoteMemento : creates
    Quote ..> QuoteState : reads behind memento
    QuoteHistory o--> QuoteMemento : stores, never inspects
    QuoteHistory --> Quote : save and restore
```

`QuoteHistory` le pide a `Quote` que se guarde antes de cada cambio y apila el memento resultante en su pila de deshacer. Para deshacer, le entrega un memento de vuelta a `Quote.restore`. En su forma pública, el memento lleva solo una etiqueta y una marca de tiempo; el `QuoteState` completo está detrás, en un almacenamiento que solo el módulo de la cotización puede leer.

## Ejemplo

El originador guarda su estado como un solo valor inmutable y lo reemplaza en cada cambio. Eso hace que las instantáneas sean de tiempo constante y garantiza que nadie pueda mutar un estado guardado:

```typescript
// quote.ts
export interface QuoteLine {
  readonly sku: string;
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: number;
}

interface QuoteState {
  readonly customerId: string;
  readonly lines: readonly QuoteLine[];
  readonly discountPercent: number;
  readonly validUntil: string;
}

// The narrow interface everyone else sees.
export interface QuoteMemento {
  readonly label: string;
  readonly takenAt: Date;
}

// The wide interface: only this module can read what a memento holds.
const snapshots = new WeakMap<QuoteMemento, { owner: Quote; state: QuoteState }>();

export class Quote {
  private state: QuoteState;

  constructor(customerId: string, validUntil: string) {
    this.state = { customerId, lines: [], discountPercent: 0, validUntil };
  }

  addLine(line: QuoteLine): void {
    if (line.quantity <= 0) throw new RangeError("quantity must be positive");
    this.state = { ...this.state, lines: [...this.state.lines, Object.freeze({ ...line })] };
  }

  applyDiscount(percent: number): void {
    if (percent < 0 || percent > 40) throw new RangeError("discount must be between 0 and 40 percent");
    this.state = { ...this.state, discountPercent: percent };
  }

  repriceAll(factor: number): void {
    const lines = this.state.lines.map((l) => ({ ...l, unitPriceCents: Math.round(l.unitPriceCents * factor) }));
    this.state = { ...this.state, lines };
  }

  extend(validUntil: string): void {
    this.state = { ...this.state, validUntil };
  }

  get totalCents(): number {
    const gross = this.state.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
    return Math.round(gross * (1 - this.state.discountPercent / 100));
  }

  save(label: string): QuoteMemento {
    const memento: QuoteMemento = Object.freeze({ label, takenAt: new Date() });
    snapshots.set(memento, { owner: this, state: this.state }); // immutable, so no copy needed
    return memento;
  }

  restore(memento: QuoteMemento): void {
    const entry = snapshots.get(memento);
    if (!entry || entry.owner !== this) throw new Error("memento does not belong to this quote");
    this.state = entry.state;
  }
}
```

El cuidador administra el historial. Nunca ve una línea ni un descuento:

```typescript
// quote-history.ts
import type { Quote, QuoteMemento } from "./quote";

export class QuoteHistory {
  private readonly undoStack: QuoteMemento[] = [];
  private readonly redoStack: QuoteMemento[] = [];

  constructor(private readonly quote: Quote, private readonly limit = 100) {}

  record<T>(label: string, change: () => T): T {
    const before = this.quote.save(label);
    try {
      const result = change();
      this.undoStack.push(before);
      if (this.undoStack.length > this.limit) this.undoStack.shift();
      this.redoStack.length = 0;
      return result;
    } catch (error) {
      this.quote.restore(before); // a failed change leaves no trace
      throw error;
    }
  }

  undo(): string | undefined {
    const memento = this.undoStack.pop();
    if (!memento) return undefined;
    this.redoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  redo(): string | undefined {
    const memento = this.redoStack.pop();
    if (!memento) return undefined;
    this.undoStack.push(this.quote.save(memento.label));
    this.quote.restore(memento);
    return memento.label;
  }

  get entries(): string[] {
    return this.undoStack.map((m) => `${m.takenAt.toISOString()}  ${m.label}`);
  }
}
```

En uso, cada edición pasa por el cuidador, y un experimento de qué pasaría si es un punto de control y una restauración condicional:

```typescript
import { Quote } from "./quote";
import { QuoteHistory } from "./quote-history";

const quote = new Quote("acme-corp", "2027-01-15");
const history = new QuoteHistory(quote);

history.record("Add standing desks", () =>
  quote.addLine({ sku: "DESK-STD", description: "Standing desk", quantity: 20, unitPriceCents: 48_000 }));
history.record("Add chairs", () =>
  quote.addLine({ sku: "CHAIR-ERG", description: "Ergonomic chair", quantity: 20, unitPriceCents: 32_000 }));
history.record("Volume discount", () => quote.applyDiscount(12));
quote.totalCents; // 1_408_000

history.undo();   // "Volume discount"
quote.totalCents; // 1_600_000
history.redo();

try {
  history.record("Manager override", () => quote.applyDiscount(55));
} catch {
  quote.totalCents; // still 1_408_000; the failed change was rolled back
}

// What-if: raise list prices 5% and offer 15% off; keep it only above the margin floor.
const checkpoint = quote.save("before what-if");
quote.repriceAll(1.05);
quote.applyDiscount(15);
if (quote.totalCents < 1_450_000) quote.restore(checkpoint);
quote.totalCents; // 1_408_000: the scenario came to 1_428_000, below the floor, so it was rolled back
```

Observa lo que el cuidador no pudo hacer: no pudo fijar un descuento del 55% escribiendo en un campo, no pudo olvidar el campo `validUntil` y no pudo corromper un estado guardado mutando un arreglo. Agregar un campo nuevo a `QuoteState` no requiere ningún cambio en `QuoteHistory`.

## Cuándo usarlo

- Necesitas deshacer y rehacer, y revertir cada operación a mano sería complejo o propenso a errores.
- Quieres puntos de control: probar una operación o un escenario, y revertir si el resultado es inaceptable.
- Una operación de varios pasos debe ser de todo o nada, y el objeto no tiene soporte integrado de transacciones.
- Algún otro componente debe guardar el estado pasado de un objeto, pero no debe poder leerlo ni cambiarlo.
- Muestras cambios optimistas en una interfaz de usuario y necesitas revertirlos si el servidor rechaza el cambio.
- El estado ya es inmutable, así que las instantáneas son casi gratis y el patrón cuesta poco.

## Cuándo no usarlo

- El estado es enorme y mutable, y las instantáneas serían frecuentes. Las copias profundas de grafos grandes en cada cambio son lentas y consumen mucha memoria; guarda operaciones reversibles con un [Comando](../comando/).
- Cada operación tiene un inverso simple y exacto ("sumar 5" se deshace con "restar 5"). Un comando con un método `undo` es más ligero que una instantánea completa.
- Necesitas un registro duradero y auditable de cada cambio y su motivo. Las instantáneas te dicen cuál era el estado, no qué pasó; eso es [Fuente de eventos](../fuente-de-eventos/).
- El estado incluye recursos externos: conexiones abiertas, correos enviados, pagos cobrados. Un memento restaura la memoria, no el mundo.
- El objeto no tiene invariantes que valga la pena proteger. Si es un simple registro de datos, copiarlo con `structuredClone` está bien y el patrón formal no aporta nada.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Preserva el encapsulamiento: solo el originador lee su estado | Las instantáneas de estado mutable requieren copias profundas, que cuestan tiempo y memoria |
| Simplifica al originador; no administra su propio historial | Los cuidadores no saben qué tan grandes son los mementos y pueden acaparar memoria |
| La reversión es exacta y completa, incluidos los campos agregados después | Los lenguajes sin acceso friend necesitan rodeos para mantener opacos los mementos |
| Funciona con cambios arbitrarios, no solo con los que tienen un inverso conocido | Restaurar el estado se salta la lógica de dominio que normalmente lo produjo, así que los efectos secundarios y los datos derivados pueden desincronizarse |
| Barato con estado inmutable y estructura compartida | Los mementos persistidos necesitan un formato estable y versionado, lo que reintroduce acoplamiento |

La tensión central está entre guardar estado y guardar operaciones. Un memento registra dónde estabas, lo que hace la reversión trivial y exacta, pero puede ser costoso y no dice nada sobre cómo llegaste ahí. Un comando registra lo que hiciste, lo que es compacto y explicable, pero necesita un inverso correcto para cada operación. Muchos editores usan ambos: comandos para el historial y mementos dentro de los comandos cuyo inverso es difícil de calcular.

## Notas de implementación

- **Haz inmutable el estado si puedes.** Reemplazar un objeto de estado congelado en cada cambio convierte las instantáneas en copias de referencias y descarta la mutación accidental de estados guardados. Bibliotecas como Immer lo hacen práctico para datos anidados.
- **Si no, copia en profundidad y de forma deliberada.** `structuredClone` maneja datos simples, mapas, conjuntos y fechas, pero no instancias de clases con comportamiento ni funciones. Escribe un método de instantánea explícito cuando el estado incluya esos objetos.
- **Limita al cuidador.** Pon un tope al historial de deshacer por cantidad o por tamaño estimado. Las pilas ilimitadas son una fuga de memoria común en sesiones largas de edición.
- **Ata los mementos a su originador.** Restaurar un memento en el objeto equivocado es un error sutil; el ejemplo verifica la pertenencia.
- **Guarda mementos incrementales cuando las instantáneas son grandes.** El libro del GoF señala que cuando los cambios ocurren en un orden predecible (como en una pila de deshacer), un memento puede registrar solo el cambio desde el anterior.
- **Persistir mementos cambia el trato.** Un memento guardado en disco o en almacenamiento local para "retomar tu borrador" necesita un formato serializable y versionado. Trátalo como un esquema y migralo, como la [Instantánea](../instantánea/) en la fuente de eventos trata sus instantáneas.
- **Usa clones como mementos.** Producir un memento con clonación al estilo [Prototipo](../prototipo/) es común cuando el originador ya sabe copiarse.
- **Combínalo con la iteración.** Un [Iterador](../iterador/) puede exponer su posición como un memento, para que un recorrido se pueda pausar y reanudar en otro lugar.
- **Úsalo para actualizaciones optimistas.** Toma un memento antes de aplicar un cambio de [Interfaz optimista](../interfaz-optimista/); si el servidor lo rechaza, restaura.

## Usos conocidos

- El paquete `javax.swing.undo` de Java Swing incluye `StateEdit` y la interfaz `StateEditable`, donde un objeto guarda su estado antes y después de una edición para que la edición se pueda deshacer restaurándolo.
- La documentación de Redux sobre cómo implementar un historial de deshacer guarda instantáneas pasadas y futuras del árbol de estado, y Redux DevTools usa estados registrados para la depuración con viaje en el tiempo.
- Immer produce instantáneas de estado inmutables y con estructura compartida, que muchas aplicaciones usan como mementos baratos para deshacer.
- Los savepoints de SQL (`SAVEPOINT` y `ROLLBACK TO SAVEPOINT`) permiten que una transacción regrese a un punto anterior, la misma idea implementada dentro de una base de datos.
- Las [instantáneas](https://en.wikipedia.org/wiki/Snapshot_(computer_storage)) de máquinas virtuales y sistemas de archivos capturan el estado de un sistema para poder restaurarlo después, sin que el usuario conozca el formato interno.
- Los estados guardados y los puntos de control de los videojuegos capturan el mundo del juego para que un jugador pueda volver a él.

## Patrones relacionados

- [Comando](../comando/): los comandos pueden guardar un memento antes de ejecutarse y restaurarlo al deshacer; ambos son los ingredientes estándar de los sistemas de deshacer.
- [Iterador](../iterador/): la posición de un iterador se puede capturar como un memento para pausar y reanudar un recorrido.
- [Prototipo](../prototipo/): clonar es una forma cómoda de que un originador produzca su memento.
- [Objeto inmutable](../objeto-inmutable/): el estado inmutable hace baratos y seguros los mementos, porque una instantánea es solo una referencia.
- [Copia en escritura](../copia-en-escritura/): comparte la estructura sin cambios entre versiones, lo que mantiene asequibles muchas instantáneas.
- [Instantánea](../instantánea/): persiste instantáneas periódicas del estado de un agregado para acelerar su reconstrucción a partir de eventos.
- [Fuente de eventos](../fuente-de-eventos/): guarda los cambios en lugar de los estados, así que cualquier estado pasado se puede reconstruir y explicar.
- [Interfaz optimista](../interfaz-optimista/): regresa a un estado guardado cuando un servidor rechaza un cambio optimista.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Memento.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Trata Memento en el apéndice de patrones restantes.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem 50, "Make defensive copies when needed", explica los errores de aliasing que sufren las instantáneas ingenuas.
- Chris Okasaki, *Purely Functional Data Structures*, Cambridge University Press, 1998. Los fundamentos de las estructuras de datos persistentes, que abaratan muchas instantáneas.
- Redux, "Implementing Undo History". <https://redux.js.org/usage/implementing-undo-history>
- Documentación de Immer. <https://immerjs.github.io/immer/>
- Refactoring.Guru, "Memento". <https://refactoring.guru/design-patterns/memento>
- Wikipedia, "Memento pattern". <https://en.wikipedia.org/wiki/Memento_pattern>
