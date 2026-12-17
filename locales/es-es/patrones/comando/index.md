---
title: Comando
slug: comando
category: object-oriented-design
kind: pattern
summary: Convierte una solicitud en un objeto que lleva todo lo necesario para realizarla, para que puedas encolarla, registrarla, reintentarla o deshacerla como cualquier otro dato.
aliases:
  - Acción
  - Transacción
  - Command
  - Action
  - Transaction
tags:
  - gof
  - behavioral
  - undo
  - decoupling
related:
  - memento
  - compuesto
  - cadena-de-responsabilidad
  - estrategia
  - mensaje-de-comando
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - reemplazar-función-con-comando
  - fuente-de-eventos
---
# Comando

## Resumen

El Comando envuelve una solicitud, como «mueve 12 unidades del SKU A-100 del pasillo 3 al pasillo 7», en un objeto con una interfaz uniforme, normalmente `execute()` y a menudo `undo()`. El código que dispara la solicitud (un botón, un planificador, un consumidor de mensajes) solo tiene esa interfaz, y el código que sabe cómo llevarla a cabo vive dentro del comando. Como la solicitud ahora es un valor, puedes guardarla, pasarla, ponerla en una cola, escribirla en un log, reproducirla o revertirla.

## También conocido como

Acción (Action) y Transacción (Transaction), ambos listados en el libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). Muchos toolkits de interfaz de usuario usan «acción» para los comandos asociados a menús y botones. Trabajo (job) y tarea (task) son los nombres habituales cuando los comandos pasan por una [cola de trabajos](https://en.wikipedia.org/wiki/Job_queue) en segundo plano.

## Intención

Encapsular una solicitud como un objeto, lo que permite parametrizar a los clientes con distintas solicitudes, encolar o registrar solicitudes y soportar operaciones que se pueden deshacer. Esa es la intención del GoF casi palabra por palabra, y cada una de sus tres cláusulas nombra una razón distinta para usar el patrón.

## Problema

Piensa en la herramienta de back office que usa un equipo de almacén para corregir el inventario. El personal recibe palés, transfiere existencias entre ubicaciones y da de baja mercancía dañada. Cada acción son unas cuantas líneas que llaman al modelo de inventario, y la primera versión las conectaba directamente a los manejadores de eventos de la pantalla.

Luego se acumularon las peticiones:

- El personal se equivoca al teclear cantidades, así que quiere **deshacer** y **rehacer**, varios pasos hacia atrás.
- Los auditores quieren un **registro** de cada ajuste, en orden, con quién lo hizo y por qué.
- Un recuento cíclico puede producir doscientos ajustes que deberían **aplicarse como un solo lote**, y revertirse juntos si uno falla.
- Las transferencias grandes deberían **encolarse** y ejecutarse durante la noche en un proceso trabajador, no en la sesión del navegador.
- La misma operación de «transferencia» debe poder alcanzarse desde un botón, un atajo de teclado, un lector de códigos de barras y un script de importación.

Con la lógica en los manejadores de eventos, cada una de estas peticiones es una reescritura aparte. Deshacer necesita recordar qué hizo cada manejador, lo que implica que a cada manejador le crezca su propia contabilidad. El registro de auditoría queda esparcido entre los manejadores y se desincroniza. Encolar requiere que el trabajador llame a código de la pantalla, cosa que no puede hacer. El problema es que la solicitud solo existe como una llamada a función que ocurre y desaparece; no hay nada a lo que agarrarse.

## Contexto y fuerzas

- **Quién dispara una acción y quién la realiza deberían ser independientes.** Un botón de la barra de herramientas no debería saber de ubicaciones de inventario.
- **Las acciones deben sobrevivir al momento en que se solicitan.** Se encolan, se programan, se reintentan o se reproducen después de una caída.
- **Algunas acciones deben ser reversibles.** Revertir necesita la información que era cierta cuando se ejecutó la acción.
- **Las acciones se combinan.** Un lote de ajustes debería comportarse como una sola acción.
- **La uniformidad ayuda a la infraestructura.** El logging, las métricas, las verificaciones de permisos y los reintentos son más fáciles cuando todas las acciones tienen la misma forma.
- **La ceremonia tiene un coste.** Una clase por acción es mucho código cuando bastaría una simple llamada a función.

## Solución

Define una interfaz con un método `execute` (y `undo` cuando necesites revertir). Para cada tipo de solicitud, escribe una clase de comando concreto cuyo constructor capture al receptor (el objeto que hace el trabajo real) y los parámetros. `execute` llama al receptor; `undo` lo llama en sentido inverso, usando el estado capturado en la construcción o durante la ejecución. El código que dispara las acciones guarda comandos, no receptores.

Los participantes son:

- **Comando**: la interfaz, como `InventoryCommand` con `execute()`, `undo()` y una descripción.
- **Comando concreto**: une un receptor con una acción y sus argumentos, como `TransferStock`.
- **Receptor**: el objeto de dominio que sabe hacer el trabajo, como `Inventory`.
- **Invocador**: le pide al comando que se ejecute y puede guardarlo para después, como un `CommandHistory` que soporta deshacer y rehacer, o un trabajador de una cola.
- **Cliente**: crea comandos concretos y se los entrega a un invocador.

Un comando se parece mucho a un [callback](https://en.wikipedia.org/wiki/Callback_(computer_programming)) con estructura adicional. En un lenguaje con funciones de primera clase, una [Clausura](../clausura/) puede cumplir el papel de un comando simple. El patrón se gana su lugar cuando la solicitud necesita más que «llámame después»: un nombre, un inverso, una forma serializada o un lugar en un historial.

## Estructura

```mermaid
classDiagram
    class Client
    class CommandHistory {
        -done: InventoryCommand[]
        -undone: InventoryCommand[]
        +run(command)
        +undo() boolean
        +redo() boolean
    }
    class InventoryCommand {
        <<interface>>
        +description: string
        +execute()
        +undo()
    }
    class ReceiveStock
    class TransferStock
    class MacroCommand {
        -steps: InventoryCommand[]
    }
    class Inventory {
        +quantity(sku, location) number
        +adjust(sku, location, delta)
    }
    Client ..> ReceiveStock : creates
    Client ..> TransferStock : creates
    Client --> CommandHistory : submits
    CommandHistory o--> InventoryCommand
    InventoryCommand <|.. ReceiveStock
    InventoryCommand <|.. TransferStock
    InventoryCommand <|.. MacroCommand
    MacroCommand o--> InventoryCommand : steps
    ReceiveStock --> Inventory : receiver
    TransferStock --> Inventory : receiver
```

El cliente crea comandos ligados al receptor `Inventory` y se los da al invocador `CommandHistory`. El invocador ejecuta cada comando y lo guarda en una pila de deshacer, sin saber qué hace el comando. `MacroCommand` es un [Compuesto](../compuesto/) de comandos, así que un lote se deshace en un solo paso.

## Ejemplo

El receptor es código de dominio ordinario. No sabe que los comandos existen:

```typescript
type Sku = string;
type Location = string;

class Inventory {
  private readonly onHand = new Map<string, number>();

  quantity(sku: Sku, location: Location): number {
    return this.onHand.get(`${sku}@${location}`) ?? 0;
  }

  adjust(sku: Sku, location: Location, delta: number): void {
    const next = this.quantity(sku, location) + delta;
    if (next < 0) throw new Error(`insufficient stock for ${sku} at ${location}`);
    this.onHand.set(`${sku}@${location}`, next);
  }
}
```

Los comandos capturan al receptor y sus argumentos, y saben cómo revertirse a sí mismos:

```typescript
interface InventoryCommand {
  readonly description: string;
  execute(): void;
  undo(): void;
}

class ReceiveStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly location: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Receive ${this.quantity} x ${this.sku} at ${this.location}`;
  }
  execute(): void { this.inventory.adjust(this.sku, this.location, this.quantity); }
  undo(): void { this.inventory.adjust(this.sku, this.location, -this.quantity); }
}

class TransferStock implements InventoryCommand {
  constructor(
    private readonly inventory: Inventory,
    private readonly sku: Sku,
    private readonly from: Location,
    private readonly to: Location,
    private readonly quantity: number,
  ) {}

  get description(): string {
    return `Transfer ${this.quantity} x ${this.sku} from ${this.from} to ${this.to}`;
  }
  execute(): void {
    this.inventory.adjust(this.sku, this.from, -this.quantity);
    this.inventory.adjust(this.sku, this.to, this.quantity);
  }
  undo(): void {
    this.inventory.adjust(this.sku, this.to, -this.quantity);
    this.inventory.adjust(this.sku, this.from, this.quantity);
  }
}

class MacroCommand implements InventoryCommand {
  constructor(readonly description: string, private readonly steps: readonly InventoryCommand[]) {}

  execute(): void {
    const done: InventoryCommand[] = [];
    try {
      for (const step of this.steps) {
        step.execute();
        done.push(step);
      }
    } catch (error) {
      for (const step of done.reverse()) step.undo(); // all or nothing
      throw error;
    }
  }

  undo(): void {
    for (const step of [...this.steps].reverse()) step.undo();
  }
}
```

El invocador es dueño del historial y de la pista de auditoría. Trata igual a todos los comandos:

```typescript
class CommandHistory {
  private readonly done: InventoryCommand[] = [];
  private readonly undone: InventoryCommand[] = [];

  constructor(private readonly audit: (entry: string) => void) {}

  run(command: InventoryCommand): void {
    command.execute();
    this.done.push(command);
    this.undone.length = 0; // a new action invalidates the redo stack
    this.audit(`do: ${command.description}`);
  }

  undo(): boolean {
    const command = this.done.pop();
    if (!command) return false;
    command.undo();
    this.undone.push(command);
    this.audit(`undo: ${command.description}`);
    return true;
  }

  redo(): boolean {
    const command = this.undone.pop();
    if (!command) return false;
    command.execute();
    this.done.push(command);
    this.audit(`redo: ${command.description}`);
    return true;
  }
}
```

El uso se lee como el guion de lo que hizo el empleado del almacén:

```typescript
const inventory = new Inventory();
const history = new CommandHistory((entry) => console.log(new Date().toISOString(), entry));

history.run(new ReceiveStock(inventory, "A-100", "dock", 40));
history.run(new TransferStock(inventory, "A-100", "dock", "aisle-3", 12));
inventory.quantity("A-100", "aisle-3"); // 12

history.undo(); // the transfer is reversed
inventory.quantity("A-100", "dock");    // 40

history.run(new MacroCommand("Cycle count 2026-12-01", [
  new TransferStock(inventory, "A-100", "dock", "aisle-3", 10),
  new TransferStock(inventory, "A-100", "dock", "aisle-7", 10),
]));
history.undo(); // both transfers reversed in one step
```

Para encolar un comando para un proceso trabajador, no puedes enviar una instancia de clase con una referencia viva a `Inventory`. En su lugar, envía una forma de datos simples del comando y reconstrúyelo del otro lado. Una unión discriminada mantiene honestos a ambos lados:

```typescript
type InventoryCommandData =
  | { type: "receive"; sku: Sku; location: Location; quantity: number }
  | { type: "transfer"; sku: Sku; from: Location; to: Location; quantity: number };

function hydrate(data: InventoryCommandData, inventory: Inventory): InventoryCommand {
  switch (data.type) {
    case "receive":
      return new ReceiveStock(inventory, data.sku, data.location, data.quantity);
    case "transfer":
      return new TransferStock(inventory, data.sku, data.from, data.to, data.quantity);
  }
}

// Producer: JSON.stringify({ type: "transfer", sku: "A-100", from: "dock", to: "aisle-9", quantity: 300 })
// Worker:   history.run(hydrate(JSON.parse(body) as InventoryCommandData, inventory));
```

Cuando un comando no necesita deshacer, ni nombre, ni serialización, basta con una función. `setTimeout(() => sendReminder(orderId), 60_000)` es el patrón Comando en su forma más pequeña.

## Cuándo usarlo

- Necesitas deshacer y rehacer, y las acciones pueden describir su propio inverso (o capturar lo que necesitan para restaurar, quizá con un [Memento](../memento/)).
- Las solicitudes deben encolarse, programarse, reintentarse o ejecutarse en un proceso distinto del que las creó.
- Quieres un registro de auditoría o un historial reproducible de cada acción que cambia el estado.
- La misma acción se dispara desde muchos lugares (menú, atajo, paleta de comandos, API), y quieres una sola definición con un solo conjunto de verificaciones de permisos.
- Varias acciones deben ejecutarse como una unidad, con reversión si una falla (una macro o un lote).
- Una función larga con muchas variables locales es difícil de dividir; convertirla en un objeto comando te da campos para compartir entre métodos más pequeños, como en [Reemplazar función con comando](../reemplazar-función-con-comando/).

## Cuándo no usarlo

- La acción es una sola llamada directa sin necesidad de posponerla, registrarla o revertirla. Llamar al método es más claro.
- Quieres elegir entre algoritmos que calculan una respuesta. Eso es una [Estrategia](../estrategia/); un comando realiza una acción, una estrategia calcula una variación.
- Necesitas registrar hechos sobre lo que ocurrió, no instrucciones sobre qué hacer. Los hechos son eventos; ver [Fuente de eventos](../fuente-de-eventos/) y los eventos de dominio.
- Deshacer requeriría revertir efectos que no controlas, como correos enviados o tarjetas cobradas. Un `undo()` ingenuo ahí es una mentira; necesitas acciones compensatorias y otro diseño.
- El equipo terminaría con una clase por botón y ninguna infraestructura compartida que se beneficie. La ceremonia sin recompensa es [Generalidad especulativa](../generalidad-especulativa/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Desacopla el disparador (botón, planificador, consumidor) del trabajo | Una clase (o fábrica) por acción agrega muchos tipos pequeños |
| Las solicitudes se vuelven datos: almacenables, registrables, encolables, reproducibles | La lógica de deshacer es fácil de equivocar sutilmente, sobre todo con efectos irreversibles |
| Deshacer y rehacer salen de una simple pila | Los comandos que guardan referencias vivas no se pueden serializar; necesitas una forma de datos aparte |
| La interfaz uniforme facilita agregar una sola vez las preocupaciones transversales | La indirección oculta lo que realmente hace un botón detrás de un hidratador o un registro |
| Los lotes se componen de forma natural como macrocomandos | Las pilas de historial guardan referencias y pueden retener en memoria grafos de objetos grandes |

La tensión central está entre tratar una acción como una llamada y tratarla como una cosa. Una llamada es directa y barata; una cosa se puede guardar, inspeccionar y revertir, pero ahora cada acción necesita una clase, un nombre, a veces un inverso y a menudo una forma serializada. Usa el Comando donde de verdad se necesite al menos una de esas capacidades, y conserva las llamadas simples en todo lo demás.

## Notas de implementación

- **Decide cómo funciona deshacer.** O el comando calcula su inverso (revertir el delta) o captura el estado previo del receptor antes de ejecutarse y lo restaura. Lo primero es barato y preciso; lo segundo es más simple para cambios complejos y es donde entra el Memento.
- **Captura en el momento de ejecutar lo que deshacer necesita.** Un comando de «fijar precio» debe recordar el precio anterior cuando se ejecuta, no cuando se crea, porque otros comandos pueden haberse ejecutado entretanto.
- **Vacía la pila de rehacer ante acciones nuevas.** Olvidarlo permite que rehacer aplique un comando a un estado para el que nunca estuvo pensado.
- **Limita el historial.** Pon un tope a la pila de deshacer o descarta las entradas viejas; de lo contrario, las sesiones largas crecen sin límite.
- **Separa la forma de datos del comportamiento.** Encola y persiste datos simples, y luego hidrata los comandos del lado que los consume. Versiona el formato de datos, porque los comandos encolados sobreviven a los despliegues.
- **Haz idempotentes los comandos encolados.** Los trabajadores reintentan. Un comando con un ID, verificado contra un almacén de ID procesados, se puede ejecutar dos veces sin riesgo (ver [Receptor idempotente](../receptor-idempotente/)).
- **No lo confundas con la Separación de comandos y consultas.** La [Separación de comandos y consultas](../separación-de-comandos-y-consultas/) es un principio sobre métodos que o cambian el estado o devuelven datos. Comparte una palabra con este patrón y poco más. [CQRS](../segregación-de-responsabilidades-de-comandos-y-consultas/) se construye sobre ese principio, y sus «comandos» a menudo se implementan con este patrón.

## Usos conocidos

- Java Swing define una interfaz `Action` para los comandos de menús y barras de herramientas, y su paquete `javax.swing.undo` ofrece `UndoableEdit` y `UndoManager` para las pilas de deshacer.
- Visual Studio Code expone casi cada funcionalidad como un comando con nombre, registrado con `commands.registerCommand` e invocado desde la paleta de comandos, los atajos de teclado u otras extensiones.
- Los `Runnable` y `Callable` de Java enviados a un `ExecutorService` son comandos ejecutados por un pool de hilos.
- Los sistemas de trabajos en segundo plano como Sidekiq (Ruby) y Celery (Python) guardan el tipo y los argumentos de un trabajo en una cola y lo reconstruyen en un trabajador, la forma de comando serializado mostrada arriba.
- GNU Emacs asocia cada tecla a un comando interactivo con nombre y guarda un historial de comandos complejos que se pueden repetir.
- El libro Design Patterns cita los elementos de menú de los toolkits InterViews y ET++ y los comandos que se pueden deshacer del framework de dibujo Unidraw.

## Patrones relacionados

- [Memento](../memento/): un comando puede guardar un memento del estado del receptor antes de ejecutarse y luego restaurarlo al deshacer.
- [Compuesto](../compuesto/): los macrocomandos son compuestos de comandos y se ejecutan o deshacen como uno solo.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): los objetos comando son una carga natural para pasar por una cadena de manejadores.
- [Estrategia](../estrategia/): también envuelve comportamiento en un objeto, pero para elegir cómo se calcula algo, no para representar una solicitud de actuar.
- [Mensaje de comando](../mensaje-de-comando/): la forma de mensajería de un comando, enviada por un canal para invocar comportamiento en otro sistema.
- [CQRS](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa los comandos del lado de escritura de las consultas del lado de lectura, a menudo con objetos comando y manejadores.
- [Reemplazar función con comando](../reemplazar-función-con-comando/): la refactorización que convierte una función en un objeto comando.
- [Fuente de eventos](../fuente-de-eventos/): guarda como registro de los cambios los eventos que resultaron de los comandos, en lugar de los comandos mismos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Command.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo 6 construye un control remoto con deshacer usando comandos.
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón Command Processor agrega un componente que administra los objetos comando, el historial y el deshacer.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Function with Command» y su inversa. <https://martinfowler.com/books/refactoring.html>
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver «Replace Conditional Dispatcher with Command».
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014. El capítulo «Command» trata el mapeo de entradas, deshacer y la reproducción. <https://gameprogrammingpatterns.com/command.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Ver «Command Message». <https://www.enterpriseintegrationpatterns.com/>
- Refactoring.Guru, «Command». <https://refactoring.guru/design-patterns/command>
- Wikipedia, «Command pattern». <https://en.wikipedia.org/wiki/Command_pattern>
