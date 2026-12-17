---
title: Estado
slug: estado
category: object-oriented-design
kind: pattern
summary: Permite que un objeto cambie su comportamiento cuando cambia su estado interno delegando en un objeto de estado, para que las reglas de cada estado vivan juntas en lugar de estar dispersas en condicionales.
aliases:
  - Objetos para estados
  - State
  - Objects for States
tags:
  - gof
  - behavioral
  - state-machines
  - polymorphism
related:
  - estrategia
  - máquina-de-estados-finitos
  - estado-de-tipo
  - haz-irrepresentables-los-estados-ilegales
  - reemplazar-condicional-con-polimorfismo
  - switches-repetidos
  - peso-ligero
---
# Estado

## Resumen

El Estado traslada el comportamiento que depende del modo actual de un objeto a objetos de estado separados, uno por modo, y hace que el objeto delegue en el estado que esté vigente. Cambiar de modo significa intercambiar el objeto de estado, así que el objeto parece cambiar de clase en tiempo de ejecución. Es la forma orientada a objetos de implementar una [máquina de estados finitos](https://en.wikipedia.org/wiki/Finite-state_machine) cuyos estados tienen comportamiento real.

## También conocido como

Objetos para estados (Objects for States), el alias que da el libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns).

## Intención

Permitir que un objeto altere su comportamiento cuando cambia su estado interno. El objeto parecerá cambiar de clase.

## Problema

Un pedido en una tienda en línea pasa por un ciclo de vida: borrador, esperando pago, pagado, enviado, cancelado. Lo que puedes hacer con él depende de dónde esté. Solo puedes agregar artículos a un borrador. Puedes cancelar un pedido pagado (y debes un reembolso) pero no uno enviado. Solo puedes registrar un pago mientras se espera uno.

La primera versión guarda una cadena de estado y la verifica en cada método:

```typescript
cancel(reason: string): void {
  if (this.status === "shipped") throw new Error("Cannot cancel a shipped order");
  if (this.status === "canceled") return;
  if (this.status === "paid") this.refundDueCents = this.paidCents;
  this.status = "canceled";
  this.cancelReason = reason;
}
```

Ahora multiplica eso por seis operaciones. Cada método tiene su propia escalera de sentencias `if` sobre los mismos cinco valores, y cada escalera hace suposiciones ligeramente distintas. Cuando el negocio agrega un estado «enviado parcialmente», debes encontrar y actualizar cada escalera, y el compilador no puede decirte cuáles te faltaron. Leer las reglas de «pagado» significa leer cada método y filtrar mentalmente. Los errores aparecen como transiciones imposibles (un pedido cancelado que se envía) porque ningún lugar es dueño de la pregunta «¿qué es legal desde aquí?». Este es el olor [Switches repetidos](../switches-repetidos/), organizado en torno al tiempo.

## Contexto y fuerzas

- **El comportamiento depende del modo.** La misma solicitud significa cosas distintas, o es ilegal, según el estado actual del objeto.
- **Las reglas por estado son sustanciales.** Cada estado tiene su propia validación, sus efectos secundarios y sus transiciones permitidas, no solo una etiqueta distinta.
- **El conjunto de estados cambia.** Aparecen estados nuevos a medida que el negocio evoluciona, y cada uno debe agregarse sin romper los demás.
- **Las transiciones deben controlarse.** Las transiciones ilegales deberían ser imposibles o al menos ruidosas, y las legales deberían ocurrir en un solo lugar.
- **Quienes leen piensan por estado.** Los dueños de producto describen el sistema como «cuando un pedido está pagado, puedes...» y el código debería reflejarlo.
- **Demasiadas clases pequeñas también duelen.** Para un puñado de estados triviales, una clase por estado es ceremonia.

## Solución

Define una interfaz (o clase abstracta) que declare cada operación que depende del estado. Escribe una clase por estado que implemente esas operaciones como ese estado lo requiere. El objeto cuyo comportamiento varía, llamado contexto, guarda una referencia a su objeto de estado actual y le reenvía cada solicitud que depende del estado. Cuando un estado decide que el contexto debe avanzar, le dice al contexto cuál es el siguiente estado.

Los participantes son:

- **Contexto**: el objeto que usan los clientes, como `Order`. Guarda el estado actual y los datos compartidos entre estados, y delega las solicitudes que dependen del estado.
- **Estado**: la interfaz del comportamiento que depende del estado, como `OrderState`. Una clase base puede aportar el comportamiento predeterminado de «aquí no se permite».
- **Estados concretos**: `Draft`, `AwaitingPayment`, `Paid`, `Shipped`, `Canceled`. Cada uno implementa solo lo que es legal en ese estado y dispara las transiciones.

Quién decide el siguiente estado es una decisión de diseño. Dejar que cada estado elija a su sucesor (como abajo) mantiene locales las reglas y facilita agregar estados, a costa de que los estados se conozcan entre sí. Dejar que el contexto sea dueño de una tabla de transiciones centraliza el grafo y mantiene a los estados sin conocerse, lo que se acerca más a una [Máquina de estados finitos](../máquina-de-estados-finitos/) guiada por tablas.

El Estado se ve exactamente igual que la [Estrategia](../estrategia/) en un diagrama de clases. La diferencia está en la intención y en quién impulsa el cambio. Un cliente elige una estrategia, y rara vez cambia durante la vida del objeto. Los objetos de estado son un detalle interno que el contexto intercambia por sí mismo, a menudo muchas veces, en respuesta a sus propios eventos.

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Draft
    Draft --> AwaitingPayment : checkout
    Draft --> Canceled : cancel
    AwaitingPayment --> Paid : recordPayment
    AwaitingPayment --> Canceled : cancel
    Paid --> Shipped : ship
    Paid --> Canceled : cancel (refund due)
    Shipped --> [*]
    Canceled --> [*]
```

Cada caja es una clase de estado concreto, y cada flecha es un método que algún estado implementa llamando a `order.transitionTo(next)`. Cualquier método que no aparezca en las flechas salientes de un estado cae en la clase base y lanza un error. El contexto `Order` sigue siendo el mismo objeto todo el tiempo; solo se mueve su referencia privada `state`.

## Ejemplo

La clase base hace ilegal cada operación por omisión, así que cada estado lista solo lo que permite. Los estados no guardan datos propios, así que basta una sola instancia compartida de cada uno.

```typescript
type OrderStatus = "draft" | "awaiting-payment" | "paid" | "shipped" | "canceled";

interface LineItem {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

class InvalidTransition extends Error {
  constructor(readonly status: OrderStatus, readonly action: string) {
    super(`Cannot ${action} an order that is ${status}`);
    this.name = "InvalidTransition";
  }
}

abstract class OrderState {
  abstract readonly status: OrderStatus;

  addItem(_order: Order, _item: LineItem): void { this.reject("add items to"); }
  checkout(_order: Order): void { this.reject("check out"); }
  recordPayment(_order: Order, _amountCents: number): void { this.reject("pay for"); }
  ship(_order: Order, _trackingNumber: string): void { this.reject("ship"); }
  cancel(_order: Order, _reason: string): void { this.reject("cancel"); }

  protected reject(action: string): never {
    throw new InvalidTransition(this.status, action);
  }
}

class Draft extends OrderState {
  readonly status = "draft";
  addItem(order: Order, item: LineItem): void {
    if (item.quantity <= 0) throw new RangeError("Quantity must be positive");
    order.items.push(item);
  }
  checkout(order: Order): void {
    if (order.items.length === 0) throw new Error("Cannot check out an empty order");
    order.transitionTo(STATES.awaitingPayment);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class AwaitingPayment extends OrderState {
  readonly status = "awaiting-payment";
  recordPayment(order: Order, amountCents: number): void {
    if (amountCents !== order.totalCents) {
      throw new Error(`Expected ${order.totalCents} cents, received ${amountCents}`);
    }
    order.paidCents = amountCents;
    order.transitionTo(STATES.paid);
  }
  cancel(order: Order, reason: string): void {
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Paid extends OrderState {
  readonly status = "paid";
  ship(order: Order, trackingNumber: string): void {
    order.trackingNumber = trackingNumber;
    order.transitionTo(STATES.shipped);
  }
  cancel(order: Order, reason: string): void {
    order.refundDueCents = order.paidCents;
    order.cancelReason = reason;
    order.transitionTo(STATES.canceled);
  }
}

class Shipped extends OrderState {
  readonly status = "shipped";
  // Every operation is rejected; returns are a separate process.
}

class Canceled extends OrderState {
  readonly status = "canceled";
  cancel(): void {
    // Canceling twice is harmless; make it idempotent.
  }
}

const STATES = {
  draft: new Draft(),
  awaitingPayment: new AwaitingPayment(),
  paid: new Paid(),
  shipped: new Shipped(),
  canceled: new Canceled(),
} as const;
```

El contexto reenvía cada llamada que depende del estado y registra cada transición:

```typescript
class Order {
  private state: OrderState = STATES.draft;
  readonly items: LineItem[] = [];
  readonly history: string[] = [];
  paidCents = 0;
  refundDueCents = 0;
  trackingNumber?: string;
  cancelReason?: string;

  constructor(readonly id: string) {}

  get status(): OrderStatus {
    return this.state.status;
  }

  get totalCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  addItem(item: LineItem): void { this.state.addItem(this, item); }
  checkout(): void { this.state.checkout(this); }
  recordPayment(amountCents: number): void { this.state.recordPayment(this, amountCents); }
  ship(trackingNumber: string): void { this.state.ship(this, trackingNumber); }
  cancel(reason: string): void { this.state.cancel(this, reason); }

  /** For state objects only. */
  transitionTo(next: OrderState): void {
    this.history.push(`${this.state.status} -> ${next.status}`);
    this.state = next;
  }
}

const order = new Order("ord-1042");
order.addItem({ sku: "KETTLE-01", quantity: 1, unitPriceCents: 4_999 });
order.checkout();
order.recordPayment(4_999);
order.ship("1Z999AA10123456784");

try {
  order.cancel("customer changed their mind");
} catch (error) {
  if (error instanceof InvalidTransition) console.log(error.message);
  // "Cannot cancel an order that is shipped"
}

console.log(order.status);  // "shipped"
console.log(order.history); // ["draft -> awaiting-payment", "awaiting-payment -> paid", "paid -> shipped"]
```

Para leer cada regla de un pedido pagado, abres una clase. Para agregar un estado de «enviado parcialmente», escribes una clase nueva y cambias el estado o los dos estados que llevan a él. Nada más se mueve.

Cuando los estados no tienen más comportamiento que «qué transiciones son legales», una tabla guiada por datos es la herramienta más ligera, y vale la pena saber dónde está la línea:

```typescript
type OrderEvent = "checkout" | "pay" | "ship" | "cancel";

const transitions: Record<OrderStatus, Partial<Record<OrderEvent, OrderStatus>>> = {
  draft: { checkout: "awaiting-payment", cancel: "canceled" },
  "awaiting-payment": { pay: "paid", cancel: "canceled" },
  paid: { ship: "shipped", cancel: "canceled" },
  shipped: {},
  canceled: {},
};

function next(status: OrderStatus, event: OrderEvent): OrderStatus {
  const target = transitions[status][event];
  if (!target) throw new Error(`${event} is not allowed when ${status}`);
  return target;
}
```

La tabla muestra todo el grafo en una pantalla. El patrón Estado se gana su lugar una vez que cada estado necesita su propia validación y sus propios efectos secundarios, como el reembolso en `Paid.cancel`.

## Cuándo usarlo

- El comportamiento de un objeto depende de su modo, y encuentras el mismo condicional sobre un campo de estado en muchos métodos.
- Cada estado tiene un comportamiento significativo y distinto: validación distinta, efectos secundarios distintos, operaciones legales distintas.
- Es probable que al ciclo de vida le crezcan estados nuevos, y quieres agregarlos sin editar cada método.
- Necesitas una respuesta clara y revisable a «¿qué puede pasar desde aquí?» para cada estado, por ejemplo en pedidos, pagos, aprobación de documentos o manejo de conexiones.
- Manejadores de protocolos y analizadores, donde el significado de la siguiente entrada depende de lo que vino antes.
- Personajes de juegos y herramientas de interfaz cuyos controles se comportan distinto mientras saltan, arrastran o editan.

## Cuándo no usarlo

- Hay dos o tres estados con diferencias triviales. Un campo de estado y un `switch` pequeño son más fáciles de leer.
- Los estados solo difieren en qué transiciones son legales. Una tabla de transiciones o una biblioteca de [Máquina de estados finitos](../máquina-de-estados-finitos/) mantiene visible el grafo en un solo lugar.
- Quien llama, no el objeto, elige el comportamiento y lo conserva. Eso es una [Estrategia](../estrategia/).
- Puedes hacer imposibles los estados ilegales en tiempo de compilación. Con [Estado de tipo](../estado-de-tipo/) o [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/), un `ShippedOrder` simplemente no tiene método `cancel`, y el error nunca compila.
- El ciclo de vida se persiste y lo procesan muchos servicios. Modélalo como datos de estado explícitos más eventos; repartirlo entre objetos en memoria en cada servicio invita al desacuerdo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Todas las reglas de un estado viven en una clase | El comportamiento de una operación se reparte entre muchas clases |
| Agregar un estado rara vez toca los estados existentes | El número de clases crece con el número de estados |
| Las operaciones ilegales fallan de forma ruidosa y consistente | Los estados concretos a menudo necesitan acceso a los detalles internos del contexto, lo que amplía la interfaz del contexto |
| Las transiciones son explícitas y fáciles de registrar o auditar | Cuando los estados eligen a sus sucesores, el grafo completo no es visible en ningún lugar |
| Elimina grandes condicionales sobre un campo de estado | Persistir y restaurar el objeto de estado necesita un mapeo hacia y desde un valor de estado |

La tensión central está entre organizar el código por estado y organizarlo por operación. Los condicionales agrupan todo lo relativo a `cancel` en un método; el patrón Estado agrupa todo lo relativo a `Paid` en una clase. Ninguna de las dos opciones es gratis. Elige el eje por el que llegan tus cambios: si el negocio sigue agregando estados, organiza por estado; si sigue agregando operaciones que cada estado debe responder, el condicional o una tabla pueden doler menos.

## Notas de implementación

- **Comparte los objetos de estado sin estado.** Si los estados no guardan datos por pedido, una instancia de cada uno sirve a todos los contextos, que es la idea del [Peso ligero](../peso-ligero/). Si un estado necesita sus propios datos (un conteo de reintentos, un temporizador), crea una instancia nueva en cada transición.
- **Mantén estrecho `transitionTo`.** TypeScript no tiene clases friend, así que un método público es común. Documéntalo como interno, o pasa a los estados un pequeño callback en lugar de todo el contexto.
- **Persiste el estado como valor, no el objeto.** Guarda `order.status` en la base de datos y mapéalo de vuelta a una instancia de estado al cargar con una tabla de búsqueda. Haz exhaustivo el mapeo con un `Record<OrderStatus, OrderState>` para que no se pueda olvidar un estado nuevo.
- **Pon las acciones de entrada y salida en un solo lugar.** Si cada llegada a `Paid` debe enviar un recibo, agrega ganchos `onEnter` y `onExit` llamados por `transitionTo` en lugar de repetir la llamada en cada predecesor.
- **Registra las transiciones.** Un historial de transiciones, como `history` arriba, es barato e invaluable en los tickets de soporte.
- **Cuidado con la explosión de estados.** Si varían dos aspectos independientes (pago y preparación de pedidos), una sola clase de estado por combinación se multiplica rápido. Divide en dos máquinas de estados o usa statecharts jerárquicos.
- **Prueba por estado.** Pon el contexto en un estado dado, intenta cada operación y verifica el resultado o el rechazo. Una prueba guiada por tablas sobre el grafo de transiciones atrapa regresiones a bajo costo.
- **Llega por refactorización.** [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/) es la ruta paso a paso de las verificaciones de estado a las clases de estado.

## Usos conocidos

- El ejemplo que motiva el patrón en el libro Design Patterns es una conexión TCP cuyas solicitudes `open`, `close` y `acknowledge` se comportan distinto en los estados establecido, escuchando y cerrado.
- Los editores de dibujo modelan la herramienta activa (seleccionar, crear figura, texto) como el estado actual que interpreta los eventos del mouse; el libro cita los frameworks HotDraw y Unidraw para esto.
- Los motores de juegos suelen modelar el comportamiento de los personajes y de la IA como objetos de estado, como describe *Game Programming Patterns* de Robert Nystrom.
- Las bibliotecas de statecharts como XState para JavaScript y Spring Statemachine para Java implementan los parientes guiados por tablas y jerárquicos del patrón.

## Patrones relacionados

- [Estrategia](../estrategia/): la misma estructura, pero el cliente elige el comportamiento y rara vez cambia; con el Estado, el objeto cambia su propio comportamiento a medida que cambia su estado.
- [Máquina de estados finitos](../máquina-de-estados-finitos/): el modelo de fondo; el Estado es una implementación de él, mejor cuando los estados tienen un comportamiento rico.
- [Estado de tipo](../estado-de-tipo/): codifica los estados en tipos para que las operaciones ilegales no compilen, en lugar de fallar en tiempo de ejecución.
- [Haz irrepresentables los estados ilegales](../haz-irrepresentables-los-estados-ilegales/): el principio de diseño detrás de modelar los datos de cada estado como su propio tipo.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): la refactorización que convierte los condicionales de estado en clases de estado.
- [Switches repetidos](../switches-repetidos/): el olor que con más frecuencia señala un Estado faltante.
- [Peso ligero](../peso-ligero/): cómo se comparten los objetos de estado sin estado entre muchos contextos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para State.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Construye una máquina de chicles con el patrón State.
- Robert Nystrom, *Game Programming Patterns*, Genever Benning, 2014, «State». <https://gameprogrammingpatterns.com/state.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Ver «Replace Conditional with Polymorphism». <https://martinfowler.com/books/refactoring.html>
- Robert C. Martin, *Agile Software Development, Principles, Patterns, and Practices*, Prentice Hall, 2002. Compara switches anidados, tablas de transiciones y el patrón State para máquinas de estados finitos.
- David Harel, «Statecharts: A Visual Formalism for Complex Systems», *Science of Computer Programming*, 1987. El origen de las máquinas de estados jerárquicas.
- Refactoring.Guru, «State». <https://refactoring.guru/design-patterns/state>
- Wikipedia, «State pattern». <https://en.wikipedia.org/wiki/State_pattern>
