---
title: Ordena, no preguntes
slug: ordena-no-preguntes
category: principles
kind: principle
summary: Dile a un objeto lo que quieres que se haga en lugar de sacarle sus datos, decidir por él y volver a meterle el resultado.
aliases:
  - TDA
  - Tell
  - Don't Ask
tags:
  - object-oriented-design
  - encapsulation
  - responsibility-assignment
  - coupling
related:
  - ley-de-deméter
  - experto-en-información
  - envidia-de-funcionalidad
  - modelo-de-dominio-anémico
  - separación-de-comandos-y-consultas
  - ocultamiento-de-información
  - mover-función
  - principio-de-hollywood
---
# Ordena, no preguntes

## Resumen

Ordena, no preguntes es una pauta sobre dónde vive el comportamiento. En lugar de preguntarle a un objeto por su estado, tomar una decisión con ese estado y luego decirle al objeto cuál debería ser su estado nuevo, le dices al objeto lo que quieres y dejas que él decida cómo. La decisión se mueve junto a los datos de los que depende, así que la regla que gobierna el estado de un objeto se escribe una sola vez, dentro del objeto, en lugar de repetirse en cada llamador.

## Enunciado

Andy Hunt y Dave Thomas, quienes popularizaron la frase, lo plantearon más o menos así: deberías decirles a los objetos qué hacer, no preguntarles por su estado, tomar una decisión en su nombre y luego decirles qué hacer. Reconocen que el contraste de fondo viene de *Smalltalk by Example* (1997) de Alec Sharp: el código procedimental obtiene información y luego toma decisiones, mientras que el código orientado a objetos les dice a los objetos que hagan cosas.

Una reformulación práctica: cuando quien llama lee los campos de un objeto solo para decidir cómo cambiar ese mismo objeto, la decisión pertenece adentro del objeto.

## Origen

Hunt y Thomas escribieron sobre el principio en su columna «Pragmatic Programmer» de *IEEE Software*, en un artículo titulado «The Art of Enbugging» (2003), como uno de varios hábitos que mantienen bajo el acoplamiento e impiden que los errores se propaguen. Lo ataron de cerca a la [Ley de Deméter](../ley-de-deméter/): ambos tratan de cuánto debería saber una pieza de código sobre las entrañas de otra.

La idea es más antigua que el nombre. Es la consecuencia práctica del [encapsulamiento](https://en.wikipedia.org/wiki/Encapsulation_(computer_programming)) y de la pauta del [Experto en información](../experto-en-información/) de Craig Larman (asigna una responsabilidad a la clase que tiene la información necesaria para cumplirla). Steve Freeman y Nat Pryce la convirtieron después en una heurística central de *Growing Object-Oriented Software, Guided by Tests* (2009), donde los objetos que les dicen a sus colaboradores qué hacer son más fáciles de probar con objetos mock porque puedes verificar los mensajes que envían.

La entrada de 2013 del bliki de Martin Fowler agrega una nota útil de cautela. Dice que él mismo no usa mucho la frase, porque empuja a la gente a quitar cada método de consulta, a lo que llama ser un «erradicador de getters». Lo que valora es la meta de fondo: poner juntos los datos y el comportamiento que los usa.

## Explicación

Mira la forma de una interacción de «preguntar». Quien llama lee dos o tres valores de un objeto, los combina con un `if`, calcula un valor nuevo y lo vuelve a escribir con un setter. Hay tres cosas mal en esa forma.

Primero, la regla está en el lugar equivocado. La regla «una reservación no puede exceder las existencias disponibles» es un hecho sobre las existencias. Cuando vive en el controlador del pago, también necesita vivir en la herramienta de administración, en el trabajo de importación y en el flujo de devoluciones. Esas copias se desalinean, y un día el trabajo de importación olvida verificar.

Segundo, el objeto no puede proteger sus propias [invariantes](https://en.wikipedia.org/wiki/Class_invariant). Si cualquiera puede fijar `available` en cualquier número, entonces «available nunca es negativo» es una esperanza, no una garantía. Un objeto que expone un método `reserve(quantity)` en lugar de un setter puede imponer la regla en cada ruta, porque hay una sola ruta.

Tercero, quien llama queda acoplado a la representación. Si las existencias después se dividen en «en mano» y «asignadas», cada llamador que leía `available` y hacía aritmética con él debe cambiar. A un llamador que solo dice `reserve(3)` no le importa.

Una interacción de «ordenar» invierte esto. Quien llama expresa la intención en el vocabulario del dominio («reserva tres unidades para este pedido», «aplica este cupón», «marca esta factura como pagada»), y el objeto decide si eso está permitido y qué cambia. Quien llama todavía puede necesitar una respuesta, por ejemplo si la reservación tuvo éxito, y eso está bien: el objeto devuelve un resultado, no sus detalles internos.

Ordena, no preguntes no es una prohibición de las consultas. Mostrar el total de una factura, renderizar un informe o enviar datos por la red leen el estado de forma legítima. La pauta apunta a un patrón específico: leer el estado de un objeto para tomar una decisión que cambia ese mismo objeto. Ese patrón es el code smell llamado [Envidia de funcionalidad](../envidia-de-funcionalidad/), y la cura habitual es [Mover función](../mover-función/).

## Ejemplo

Una tienda en línea reserva existencias cuando un cliente paga. En la versión de «preguntar», el servicio de pago hace el razonamiento.

```typescript
// Ask: the caller pulls state out, decides, and pushes state back in.
class StockItem {
  constructor(
    public sku: string,
    public onHand: number,
    public reserved: number,
    public discontinued: boolean,
  ) {}
}

class CheckoutService {
  reserveLine(item: StockItem, quantity: number): void {
    if (item.discontinued) {
      throw new Error(`SKU ${item.sku} is discontinued`);
    }
    const available = item.onHand - item.reserved;
    if (quantity > available) {
      throw new Error(`Only ${available} of ${item.sku} left`);
    }
    item.reserved = item.reserved + quantity;
  }
}
```

Las reglas sobre los artículos descontinuados y la disponibilidad ahora viven en `CheckoutService`. La pantalla de «reservación manual» del back-office tiene su propia copia, y el trimestre pasado alguien escribió un importador masivo que fija `reserved` directamente. Nada impide que `reserved` exceda `onHand`.

En la versión de «ordenar», el artículo en existencia es dueño de sus reglas y reporta los resultados como valores.

```typescript
type ReservationOutcome =
  | { kind: "reserved"; reservationId: string; remaining: number }
  | { kind: "insufficient"; available: number }
  | { kind: "discontinued" };

class StockItem {
  #onHand: number;
  #reservations = new Map<string, number>();

  constructor(
    readonly sku: string,
    onHand: number,
    private discontinued = false,
  ) {
    if (!Number.isInteger(onHand) || onHand < 0) {
      throw new RangeError(`onHand must be a non-negative integer, got ${onHand}`);
    }
    this.#onHand = onHand;
  }

  reserve(orderId: string, quantity: number): ReservationOutcome {
    if (this.discontinued) return { kind: "discontinued" };
    const available = this.#available();
    if (quantity > available) return { kind: "insufficient", available };

    const existing = this.#reservations.get(orderId) ?? 0;
    this.#reservations.set(orderId, existing + quantity);
    return { kind: "reserved", reservationId: `${this.sku}:${orderId}`, remaining: this.#available() };
  }

  release(orderId: string): void {
    this.#reservations.delete(orderId);
  }

  discontinue(): void {
    this.discontinued = true;
  }

  #available(): number {
    let reserved = 0;
    for (const qty of this.#reservations.values()) reserved += qty;
    return this.#onHand - reserved;
  }
}

class CheckoutService {
  reserveLine(item: StockItem, orderId: string, quantity: number): string {
    const outcome = item.reserve(orderId, quantity);
    switch (outcome.kind) {
      case "reserved":
        return outcome.reservationId;
      case "insufficient":
        throw new Error(`Only ${outcome.available} of ${item.sku} left`);
      case "discontinued":
        throw new Error(`${item.sku} is no longer sold`);
    }
  }
}

// Usage
const mug = new StockItem("MUG-BLUE-350", 5);
const checkout = new CheckoutService();
checkout.reserveLine(mug, "order-1042", 3); // "MUG-BLUE-350:order-1042"
mug.reserve("order-1043", 4); // { kind: "insufficient", available: 2 }
```

El servicio de pago todavía toma una decisión, pero es una decisión que le pertenece al pago: cómo reportarle cada resultado al cliente. Si hay existencias disponibles ahora se responde en exactamente un lugar. La representación también cambió (reservaciones por pedido en lugar de un solo contador) y el código del pago no lo notó, porque nunca lo supo.

## Cuándo usarlo

- Quien llama lee los campos de un objeto y luego vuelve a escribir en el mismo objeto según lo que leyó.
- La misma regla de negocio (elegibilidad, límites, transiciones de estado) aparece en varios servicios o controladores.
- Un objeto tiene una invariante que debe cumplirse sin importar quién lo cambie, como «el saldo nunca baja del límite de sobregiro».
- Estás modelando un dominio rico con entidades y agregados, donde el comportamiento debería estar con los datos.
- Las pruebas de una clase necesitan mucha configuración de los campos de otro objeto, una señal de que la clase está haciendo el razonamiento de ese objeto.

## Cuándo no usarlo

- En las fronteras del sistema, donde los objetos son datos simples a propósito: [Objetos de transferencia de datos](../objeto-de-transferencia-de-datos/), cargas útiles de API, filas de base de datos y mensajes de eventos.
- En las rutas de lectura como las vistas, los informes y las exportaciones, donde el punto entero es mostrar o transmitir el estado.
- Cuando la decisión combina datos de varios objetos y no le pertenece a ninguno. Ponla en un [Servicio de dominio](../servicio-de-dominio/) que le pregunte a cada objeto lo que necesita.
- En los diseños funcionales construidos sobre valores inmutables y funciones puras, donde «pregunta y luego calcula un valor nuevo» es el estilo deseado y no hay estado oculto que proteger.
- Cuando seguirlo empujaría responsabilidades sin relación hacia un objeto, por ejemplo enseñarle a un `Invoice` a renderizarse como PDF.

## Cómo aplicar el principio

1. **Busca las secuencias de getter, decisión y setter.** Un bloque que lee dos campos, se ramifica y llama a un setter sobre el mismo objeto es el blanco clásico.
2. **Nombra la intención.** Pregunta qué intenta lograr quien llama en términos del dominio: `reserve`, `approve`, `cancel`, `applyDiscount`. Ese nombre se vuelve el método.
3. **Mueve la lógica.** Usa [Mover función](../mover-función/) para llevar la decisión al objeto, y luego quita o restringe los setters que usaba.
4. **Devuelve resultados, no detalles internos.** Si quien llama necesita saber qué pasó, devuelve un tipo de resultado o un evento de dominio. Mantén privados los campos.
5. **Conserva las consultas que de verdad son para leer.** Un método `total()` que usa una plantilla de recibo está bien. Quita solo las consultas que existían para que otros tomaran las decisiones del objeto.

## Mal uso y límites

La mala lectura más común es «nunca escribas un getter». Eso lleva a objetos que saben renderizarse, serializarse y enviarse por correo a sí mismos, lo que viola la [Separación de responsabilidades](../separación-de-responsabilidades/) y crea [Objetos dios](../objeto-dios/). La advertencia de Fowler sobre los erradicadores de getters apunta justamente a esto.

Una segunda mala lectura es aplicar el principio a través de fronteras entre procesos. Decirle a un servicio remoto que haga algo a menudo es correcto, pero no puedes ocultar cada consulta detrás de un comando por la red; a veces el cliente simplemente necesita los datos.

Un tercer límite es que «ordenar» puede ocultar el flujo de control. Si `order.submit()` en silencio reserva existencias, cobra una tarjeta y envía un correo, quien llama perdió la capacidad de ver u ordenar esos pasos. Ordenar debería delegar las decisiones sobre el propio estado de un objeto, no enterrar un flujo de trabajo completo.

Por último, el principio convive bien con la [Separación de comandos y consultas](../separación-de-comandos-y-consultas/), pero tiran en direcciones ligeramente distintas. Un método estricto de CQS que cambia el estado no devuelve nada, mientras que un método de «ordenar» a menudo quiere devolver un resultado. Devolver un resultado que describe lo que hizo el comando es un compromiso razonable que la mayoría de los equipos acepta.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las reglas de negocio viven en un solo lugar, junto a sus datos | Los objetos pueden crecer mucho si cada decisión relacionada se empuja hacia ellos |
| Los objetos pueden imponer sus invariantes en cada ruta | Tomado al pie de la letra, produce objetos con lógica de presentación y persistencia |
| Quienes llaman quedan aislados de los cambios de representación | Algunas decisiones abarcan varios objetos y no encajan en ninguno |
| Los puntos de llamada se leen como intención del dominio, no como aritmética de campos | Puede ocultar flujos de trabajo detrás de nombres de métodos de apariencia inocente |
| Las interacciones son fáciles de verificar con mocks | Las pruebas que hacen mock de cada «orden» pueden volverse frágiles |

La tensión central está entre la cohesión y la concentración. Mover las decisiones hacia los datos aumenta la cohesión y protege las invariantes, pero cada movimiento agrega responsabilidad al objeto destino. Usa la pregunta «¿de quién es esta regla?» como criterio de desempate. Si la regla trata del propio estado del objeto, díselo al objeto. Si trata de cómo trabajan juntos varios objetos, o de cómo se le muestra el estado a una persona usuaria, mantenla fuera y pregunta.

## Patrones relacionados

- [Ley de Deméter](../ley-de-deméter/): limita qué tan lejos llega quien llama dentro de un grafo de objetos; Ordena, no preguntes limita lo que hace con lo que encuentra.
- [Experto en información](../experto-en-información/): la pauta de GRASP que asigna una responsabilidad a la clase con la información, que es la misma idea formulada como regla de diseño.
- [Envidia de funcionalidad](../envidia-de-funcionalidad/): el smell de un método más interesado en los datos de otro objeto, que Ordena, no preguntes cura.
- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el antipatrón que resulta cuando cada decisión vive fuera de los objetos.
- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): separa los métodos que cambian el estado de los que lo reportan; compatible, con una pequeña tensión sobre los valores de retorno.
- [Ocultamiento de información](../ocultamiento-de-información/): el principio más amplio de ocultar las decisiones de diseño, que Ordena, no preguntes impone a nivel de método.
- [Mover función](../mover-función/): la refactorización que reubica una decisión en el objeto que es dueño de los datos.
- [Principio de Hollywood](../principio-de-hollywood/): una inversión distinta, sobre quién controla el flujo de las llamadas y no sobre dónde viven las decisiones.

## Referencias y lecturas adicionales

- Andy Hunt y Dave Thomas, «The Art of Enbugging», *IEEE Software*, 2003.
- Martin Fowler, «TellDontAsk», martinfowler.com, 2013. <https://martinfowler.com/bliki/TellDontAsk.html>
- Martin Fowler, «GetterEradicator», martinfowler.com. <https://martinfowler.com/bliki/GetterEradicator.html>
- Alec Sharp, *Smalltalk by Example: The Developer's Guide*, McGraw-Hill, 1997.
- Steve Freeman y Nat Pryce, *Growing Object-Oriented Software, Guided by Tests*, Addison-Wesley, 2009.
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018.
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Wikipedia, «Law of Demeter». <https://en.wikipedia.org/wiki/Law_of_Demeter>
