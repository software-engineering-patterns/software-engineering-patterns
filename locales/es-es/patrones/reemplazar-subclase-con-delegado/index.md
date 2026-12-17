---
title: Reemplazar subclase con delegado
slug: reemplazar-subclase-con-delegado
category: refactorings
kind: refactoring
summary: Mueve el comportamiento de una subclase a un objeto delegado aparte que guarda la que era la superclase, para que la variación pueda cambiar en tiempo de ejecución y combinarse con otras variaciones.
aliases:
  - Replace Subclass with Delegate
tags:
  - refactoring
  - inheritance
  - composition
  - delegation
related:
  - reemplazar-superclase-con-delegado
  - composición-sobre-herencia
  - delegación
  - reemplazar-código-de-tipo-con-subclases
  - reemplazar-constructor-con-función-de-fábrica
  - mover-función
  - estrategia
  - estado
---
# Reemplazar subclase con delegado

## Resumen

Reemplazar subclase con delegado toma el comportamiento que una subclase añade o sobrescribe y lo mueve a un objeto aparte, el delegado, que la superclase guarda en un campo. Las instancias que antes se creaban como la subclase ahora se crean como la superclase con un delegado adjunto. La variación deja de ser un hecho fijo sobre la clase de un objeto y pasa a ser una pieza que puedes intercambiar, añadir o combinar. Martin Fowler la añadió en la segunda edición de *Refactoring* (2018); es la contraparte del lado de la subclase de [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/).

## Motivación

Heredar es la forma más directa de decir «estos objetos se comportan como aquellos, excepto por esto». Es rápido de escribir y fácil de leer. También tiene tres límites que aparecen conforme crece un sistema:

- **Solo tienes un eje.** Una clase solo puede variar en una cosa mediante la herencia. Si los pedidos varían por velocidad de entrega y también por si son un regalo, las subclases te dan `ExpressOrder`, `GiftOrder` y después `ExpressGiftOrder`. Cada eje nuevo multiplica las clases.
- **Un objeto no puede cambiar de clase.** Si un cliente mejora a exprés un pedido estándar después de hacerlo, el objeto pedido no se puede convertir en un `ExpressOrder`. Tendrías que construir un objeto nuevo y redirigir todo lo que hacía referencia al antiguo.
- **El acoplamiento es estrecho.** Una subclase ve los detalles internos protegidos de su padre y resulta afectada por cada cambio en ellos. Este es el [problema de la clase base frágil](https://en.wikipedia.org/wiki/Fragile_base_class).

La [Delegación](../delegación/) atiende los tres. El objeto anfitrión guarda una referencia a un delegado y le reenvía el comportamiento que varía. Los delegados se pueden reemplazar en tiempo de ejecución, un anfitrión puede guardar varios delegados para varios ejes, y la interfaz entre anfitrión y delegado es explícita. Esta es la forma práctica del consejo del Gang of Four de «preferir la composición de objetos sobre la herencia de clases», que se discute en [Composición sobre herencia](../composición-sobre-herencia/).

La postura de Fowler es equilibrada, y vale la pena repetirla: no dice que la herencia esté mal. A menudo empieza con una subclase porque es simple, y usa esta refactorización cuando uno de los límites anteriores empieza a doler. Saber que el movimiento existe y es mecánico es lo que hace seguro empezar con la herencia.

**En qué se diferencia de Reemplazar superclase con delegado.** Aquí la *subclase* es la parte que quitas: el padre se queda y gana un delegado que carga el comportamiento de la variante. En [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) la *superclase* es la parte que quitas: la hija deja de heredar y en su lugar guarda una instancia del que era su padre. Usa esta cuando la herencia es una buena relación de «es un tipo de» pero demasiado rígida; usa la otra cuando la herencia nunca fue una verdadera relación de «es un».

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Prueba después de cada paso que cambie el comportamiento.

1. **Envuelve la construcción.** Si hay muchos llamadores del constructor de la subclase, aplica [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/), para que la decisión de qué tipo construir ocurra en un solo lugar.
2. **Crea una clase delegada vacía.** Su constructor recibe los datos específicos de la subclase y, normalmente, una referencia de vuelta al anfitrión (la que era la superclase).
3. **Añade un campo a la superclase** para guardar el delegado. Al principio es opcional: su ausencia significa «comportamiento estándar».
4. **Haz que la creación de la subclase inicialice el delegado.** En la fábrica (o en el constructor de la subclase), crea el delegado y guárdalo en el campo nuevo.
5. **Elige un método de la subclase y aplica [Mover función](../mover-función/) para llevarlo al delegado.** Deja el método de la subclase en su lugar, reenviando al delegado, para que todavía no se rompa nada.
6. **Mueve los datos que necesita el método, o haz referencia a ellos.** Los datos que solo son de la subclase se mueven al delegado. Los datos que pertenecen al anfitrión se alcanzan mediante la referencia de vuelta.
7. **Mueve el reenvío.** Si los llamadores de fuera de la clase usan el método, pon el despacho en el método de la superclase, protegido por una comprobación del delegado: si hay delegado, pregúntale; si no, ejecuta el comportamiento estándar. Quita la versión de la subclase.
8. **Prueba, y repite los pasos 5 a 7** hasta que la subclase no guarde nada.
9. **Reemplaza la construcción de la subclase** con la construcción de la superclase más un delegado, y después borra la subclase.

Si las comprobaciones de guarda del paso 7 se multiplican, un seguimiento común es darle un delegado a cada anfitrión, incluido uno «estándar», y convertir los delegados en una pequeña jerarquía propia. Eso quita las comprobaciones `if (this.delegate)` con [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/). Fowler también muestra esta variante. Fíjate en lo que construiste en ese punto: la herencia volvió, pero en un tipo delegado pequeño y centrado en lugar de en la clase principal del dominio.

## Ejemplo

Una tienda en línea modela los pedidos exprés como una subclase.

```typescript
interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class Order {
  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    return this.subtotalCents() >= 5_000 ? 0 : 599;
  }

  estimatedDelivery(): Date {
    return new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}

export class ExpressOrder extends Order {
  constructor(id: string, lines: readonly OrderLine[], placedAt: Date, readonly cutoffHourUtc = 14) {
    super(id, lines, placedAt);
  }

  override shippingCents(): number {
    return super.shippingCents() + 1_500;
  }

  override estimatedDelivery(): Date {
    const days = this.placedAt.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(this.placedAt.getTime() + days * DAY_MS);
  }
}

const order = new ExpressOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
```

Producto ahora quiere dos cosas. Los clientes deberían poder mejorar a exprés desde la página del pedido después del pago. Y la envoltura de regalo debería estar disponible en cualquier pedido, exprés o no. Lo primero es imposible con una subclase; lo segundo necesitaría `ExpressGiftOrder`.

**Pasos 1 a 4: una fábrica, una clase delegada y un campo.**

```typescript
export class ExpressDelivery {
  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}
}

export function createOrder(id: string, lines: readonly OrderLine[], placedAt: Date, express = false): Order {
  const order = new Order(id, lines, placedAt);
  if (express) order.upgradeToExpress();
  return order;
}
```

**Pasos 5 a 9: mueve el comportamiento al delegado.** `shippingCents` en la subclase llamaba a `super`; en el delegado recibe en su lugar el importe estándar como parámetro, lo que evita que el delegado tenga que volver al anfitrión por algo que el anfitrión simplemente le puede pasar. `estimatedDelivery` necesita el `placedAt` del pedido, que se queda en el anfitrión y se lee mediante la referencia de vuelta.

```typescript
export class ExpressDelivery {
  static readonly SURCHARGE_CENTS = 1_500;

  constructor(
    private readonly host: Order,
    readonly cutoffHourUtc = 14,
  ) {}

  extendShipping(standardCents: number): number {
    return standardCents + ExpressDelivery.SURCHARGE_CENTS;
  }

  estimatedDelivery(): Date {
    const placed = this.host.placedAt;
    const days = placed.getUTCHours() < this.cutoffHourUtc ? 1 : 2;
    return new Date(placed.getTime() + days * DAY_MS);
  }
}

export class Order {
  #express: ExpressDelivery | undefined;
  giftMessage: string | undefined;

  constructor(
    readonly id: string,
    readonly lines: readonly OrderLine[],
    readonly placedAt: Date,
  ) {}

  get isExpress(): boolean {
    return this.#express !== undefined;
  }

  upgradeToExpress(cutoffHourUtc = 14): void {
    this.#express = new ExpressDelivery(this, cutoffHourUtc);
  }

  subtotalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  shippingCents(): number {
    const standard = this.subtotalCents() >= 5_000 ? 0 : 599;
    const shipping = this.#express ? this.#express.extendShipping(standard) : standard;
    return shipping + (this.giftMessage ? 350 : 0);
  }

  estimatedDelivery(): Date {
    return this.#express?.estimatedDelivery() ?? new Date(this.placedAt.getTime() + 5 * DAY_MS);
  }
}
```

`ExpressOrder` ya no está. El uso ahora cubre los dos requisitos nuevos sin ninguna clase nueva:

```typescript
const order = createOrder("ORD-77", [{ sku: "MUG-01", quantity: 2, unitPriceCents: 1_250 }], new Date("2026-04-02T09:30:00Z"));
console.log(order.shippingCents(), order.estimatedDelivery().toISOString()); // 599, five days out

order.upgradeToExpress(); // customer clicks "Upgrade" after checkout
order.giftMessage = "Happy birthday, Sam!";
console.log(order.isExpress, order.shippingCents(), order.estimatedDelivery().toISOString()); // true, 2449, next day
```

La opción de regalo se añadió aquí como datos simples en `Order` porque es pequeña. Si le crecieran sus propias reglas (material de envoltura, una hoja de embalaje aparte, restricciones de entrega) podría convertirse en un segundo delegado. Cada eje obtiene su propio delegado y se componen, en lugar de multiplicar subclases.

Fíjate también en el coste. `Order` ahora contiene lógica de despacho (`this.#express ? ... : ...`) que la versión con subclase no necesitaba; la herencia hacía ese despacho gratis. Y quienes leen tienen que mirar dos clases para ver cómo se comporta un pedido exprés, lo que también era cierto antes, pero ahora el vínculo es un campo en lugar de un `extends`. Esos son los compromisos que aceptas a cambio de la flexibilidad.

## Cuándo usarlo

- **Cuando un objeto necesita cambiar de variante durante su vida.** Mejoras, degradaciones, ascensos, cambios de estado: un delegado se puede intercambiar; una clase no.
- **Cuando los objetos varían en más de un eje.** Un delegado por eje evita una explosión combinatoria de subclases.
- **Cuando la subclase se apoya mucho en los detalles internos del padre.** Mover el comportamiento a un delegado obliga a tener una interfaz explícita entre los dos y reduce las roturas por la clase base frágil.
- **Cuando la clase necesita su único lugar de herencia para otra cosa.** Por ejemplo, una clase base de un framework, u otro eje de variación más importante.
- **Cuando quieres probar el comportamiento de la variante de forma aislada.** Un delegado se puede construir y probar con un stub simple del anfitrión.

## Cuándo no usarlo

- **Cuando la variación se fija al crear el objeto y hay un solo eje.** Una subclase es más simple, y la herencia se encarga del despacho por ti. No pagues por adelantado el coste de la delegación.
- **Cuando la subclase guarda muy poco.** Si la subclase solo difiere en una constante, [Eliminar subclase](../eliminar-subclase/) es un paso más pequeño que construir un delegado.
- **Cuando la relación de subclase no es para nada de «es un tipo de».** Si la hija solo extendió al padre para tomar prestado su código, el problema es el padre; usa [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/).
- **Cuando el delegado necesitaría casi todo del anfitrión.** Un delegado que vuelve a llamar a su anfitrión por cada campo es [Envidia de funcionalidad](../envidia-de-funcionalidad/) con otra forma. Replantea la división.
- **Cuando el código sensible al rendimiento depende de llamadas monomórficas.** Es raro en código de aplicación TypeScript, pero un salto extra por llamada en un bucle cerrado puede importar. Mide primero.

## Refactorización inversa

La segunda edición de *Refactoring* no menciona una inversa directa. Para revertirla, mueve los métodos del delegado a una subclase nueva con la mecánica de [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/), usando la presencia del delegado como código de tipo. La Replace Delegation with Inheritance de la primera edición atendía la relación del lado de la superclase y se quitó en la segunda edición.

## Patrones relacionados

- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): el movimiento espejo, que quita una superclase inapropiada en lugar de una subclase rígida.
- [Composición sobre herencia](../composición-sobre-herencia/): el principio de diseño que esta refactorización pone en práctica.
- [Delegación](../delegación/): el mecanismo subyacente de reenviar trabajo a un objeto que se guarda.
- [Estrategia](../estrategia/): el delegado a menudo se convierte en una Estrategia, sobre todo en cuanto también hay un delegado «estándar».
- [Estado](../estado/): cuando el delegado cambia conforme el objeto avanza por un ciclo de vida, es el patrón Estado.
- [Reemplazar código de tipo con subclases](../reemplazar-código-de-tipo-con-subclases/): su variante indirecta llega a una forma parecida partiendo de un campo de tipo.
- [Reemplazar constructor con función de fábrica](../reemplazar-constructor-con-función-de-fábrica/): el primer paso, que centraliza la creación.
- [Mover función](../mover-función/): el movimiento que se usa una y otra vez para llevar los métodos al delegado.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», presenta Replace Subclass with Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Subclass with Delegate», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceSubclassWithDelegate.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El principio «favor object composition over class inheritance», y los patrones State y Strategy.
- Joshua Bloch, *Effective Java*, 3.ª edición, Addison-Wesley, 2018. El ítem «Favor composition over inheritance» explica el reenvío y la fragilidad de heredar.
- Leonid Mikhajlov y Emil Sekerinski, «A Study of the Fragile Base Class Problem», *ECOOP'98: Object-Oriented Programming*, Lecture Notes in Computer Science, vol. 1445, Springer, 1998.
- Henry Lieberman, «Using Prototypical Objects to Implement Shared Behavior in Object-Oriented Systems», *OOPSLA '86 Proceedings*, ACM, 1986. Un relato temprano de la delegación como alternativa a la herencia de clases.
- Wikipedia, «Composition over inheritance». <https://en.wikipedia.org/wiki/Composition_over_inheritance>
- Wikipedia, «Delegation (object-oriented programming)». <https://en.wikipedia.org/wiki/Delegation_(object-oriented_programming)>
