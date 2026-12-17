---
title: Integrar clase
slug: integrar-clase
category: refactorings
kind: refactoring
summary: Integra una clase que ya no hace lo suficiente para justificarse en la clase que la usa, moviendo sus campos y métodos y borrándola.
aliases:
  - Inline Class
tags:
  - refactoring
  - classes
  - simplification
related:
  - extraer-clase
  - elemento-perezoso
  - integrar-función
  - colapsar-jerarquía
  - mover-campo
  - mover-función
  - eliminar-intermediario
  - generalidad-especulativa
---
# Integrar clase

## Resumen

Integrar clase mueve cada característica de una clase pequeña a otra clase, normalmente su único cliente, y después borra la clase pequeña. Es la inversa de [Extraer clase](../extraer-clase/). La usas cuando una clase se encogió hasta dejar de representar un concepto útil, cuando se creó para un futuro que nunca llegó, o como paso intermedio deliberado: fusionar dos clases mal divididas en una para poder dividirlas otra vez siguiendo una línea mejor.

## Motivación

Las clases no son gratis. Cada una es un nombre que quien lee tiene que aprender, un archivo que abrir, un constructor que llamar en las pruebas y una frontera que cada llamador tiene que navegar. Vale la pena pagar ese coste cuando la clase captura un concepto real con sus propios datos y reglas. Deja de valer la pena cuando la clase es un cascarón.

Las clases se convierten en cascarones de unas cuantas formas comunes:

- **Las responsabilidades se fueron.** Una clase antes hacía trabajo real, pero las refactorizaciones del último año movieron su lógica a otro sitio, y ahora guarda dos campos y un getter.
- **Se extrajo con demasiado entusiasmo.** Alguien dividió una clase anticipando una reutilización o una variación que nunca ocurrió. El resultado es [Generalidad especulativa](../generalidad-especulativa/): una abstracción con exactamente un usuario y nada que abstraer.
- **Es un simple paso directo.** Cada método reenvía al dueño o a otro objeto. Eso se acerca al olor [Intermediario innecesario](../intermediario-innecesario/), aunque para una clase entera en lugar de uno o dos métodos que delegan.
- **Dos clases son en realidad un solo concepto.** Cada cambio toca a las dos, cada método de una lee los campos de la otra, y no puedes explicar en una oración la diferencia entre ellas.

El catálogo de Fowler nombra el olor detrás de los tres primeros casos [Elemento perezoso](../elemento-perezoso/): un elemento del programa que no se gana su lugar. Integrar clase es la cura del tamaño de una clase, como [Integrar función](../integrar-función/) lo es para las funciones y [Colapsar jerarquía](../colapsar-jerarquía/) para una subclase que se ha vuelto casi idéntica a su padre.

El cuarto caso es el más interesante. A veces el problema no es que una clase sea demasiado pequeña, sino que la línea entre dos clases está en el lugar equivocado. Mover características una por una a través de una mala frontera es lento y deja el código en estados intermedios extraños. A menudo es más rápido integrar una clase en la otra, obtener una sola clase combinada que temporalmente es más grande, y después usar Extraer clase para dividirla siguiendo la línea correcta. Fowler recomienda este movimiento de dos pasos de forma explícita: integra para quitar una mala frontera, extrae para crear una buena.

## Mecánica

1. **Elige la clase destino**, normalmente la que guarda una referencia a la clase que quieres quitar.
2. **En la clase destino, crea una función por cada función pública de la clase de origen.** Cada una, por ahora, simplemente delega en el objeto de origen. Los llamadores que pasaban por la clase de origen ahora pueden pasar por la de destino.
3. **Cambia cada referencia a un método de origen para que llame al método que delega en la clase destino.** Prueba después de cada cambio, o después de un lote pequeño.
4. **Mueve cada función y cada campo de la clase de origen a la de destino** con [Mover función](../mover-función/) y [Mover campo](../mover-campo/), probando conforme avanzas. Los métodos que delegan pasan a ser implementaciones reales.
5. **Borra la clase de origen.** Haz una pequeña ceremonia si quieres; Fowler sugiere un funeral sencillo.

Si la clase de origen se usa desde varios lugares, no solo desde la de destino, revisa primero cada cliente. Integrar es más fácil cuando hay un solo dueño. Si varias clases la usan, integrarla en una de ellas obliga a las demás a depender de esa clase, lo que puede crear un acoplamiento que no quieres.

## Ejemplo

Un servicio de preparación de pedidos de comercio electrónico tiene una clase `Shipment` y una clase `TrackingInformation` separada. Originalmente `TrackingInformation` guardaba la integración con la empresa de mensajería: construía las URLs de seguimiento, consultaba la API de la empresa de mensajería y analizaba los códigos de estado. El trimestre pasado esa lógica se movió a adaptadores dedicados, uno por empresa de mensajería, y `TrackingInformation` se quedó con esto:

```typescript
export class TrackingInformation {
  constructor(
    private _carrier: string,
    private _trackingNumber: string,
  ) {}

  get carrier(): string {
    return this._carrier;
  }
  set carrier(value: string) {
    this._carrier = value;
  }

  get trackingNumber(): string {
    return this._trackingNumber;
  }
  set trackingNumber(value: string) {
    this._trackingNumber = value;
  }

  get display(): string {
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

export class Shipment {
  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
    public trackingInformation: TrackingInformation,
  ) {}

  get trackingInfo(): string {
    return this.trackingInformation.display;
  }
}

// label-printing.ts
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.trackingInformation.carrier = carrier;
  shipment.trackingInformation.trackingNumber = trackingNumber;
}
```

Cada llamador que toca los datos de seguimiento pasa a través de `Shipment` hacia `TrackingInformation`. Nada más en el código crea un `TrackingInformation` excepto el código que crea un `Shipment`. La clase no tiene reglas, ni validación, ni vida independiente. Es hora de integrarla.

**Paso 2: añade métodos que delegan en la clase destino.**

```typescript
export class Shipment {
  // ...constructor and trackingInfo as before

  get carrier(): string {
    return this.trackingInformation.carrier;
  }
  set carrier(value: string) {
    this.trackingInformation.carrier = value;
  }

  get trackingNumber(): string {
    return this.trackingInformation.trackingNumber;
  }
  set trackingNumber(value: string) {
    this.trackingInformation.trackingNumber = value;
  }
}
```

**Paso 3: mueve los clientes a los métodos que delegan.**

```typescript
export function attachTracking(shipment: Shipment, carrier: string, trackingNumber: string): void {
  shipment.carrier = carrier;
  shipment.trackingNumber = trackingNumber;
}
```

Ejecuta las pruebas. Busca cualquier `.trackingInformation.` que quede fuera de `Shipment`; con TypeScript también puedes hacer temporalmente `private` el campo y dejar que el compilador liste cada violación.

**Pasos 4 y 5: mueve los datos y el comportamiento, y después borra la clase.**

```typescript
export class Shipment {
  carrier: string | undefined;
  trackingNumber: string | undefined;

  constructor(
    readonly orderId: string,
    readonly packedAt: Date,
  ) {}

  get trackingInfo(): string {
    if (this.carrier === undefined || this.trackingNumber === undefined) {
      return "not yet shipped";
    }
    return `${this.carrier}: ${this.trackingNumber}`;
  }
}

// usage
const shipment = new Shipment("ORD-58213", new Date("2026-11-02T14:05:00Z"));
console.log(shipment.trackingInfo); // not yet shipped

attachTracking(shipment, "UPS", "1Z999AA10123456784");
console.log(shipment.trackingInfo); // UPS: 1Z999AA10123456784
```

Cambiaron dos cosas más allá del movimiento. Los pares de getter y setter pasaron a ser campos públicos simples, porque sin lógica eran pura ceremonia; si después aparece una regla, TypeScript te deja convertir un campo de vuelta en un accesor sin cambiar a los llamadores. Y el movimiento sacó a la luz una pregunta escondida: el código antiguo exigía los datos de seguimiento al construir, lo que obligaba al puesto de empaquetado a crear envíos con cadenas vacías como marcadores. Ahora que los datos viven en `Shipment`, fue natural modelar «todavía no se envía» de forma explícita con `undefined`. Integrar a menudo expone decisiones incómodas que una frontera innecesaria escondía.

## Cuándo usarlo

- **Cuando a una clase casi no le queda comportamiento** después de que otras refactorizaciones movieron sus responsabilidades a otro sitio, y la usa una sola otra clase.
- **Cuando una clase existe solo porque alguien esperaba una segunda implementación** o una reutilización que nunca llegó. Un usuario y ninguna variación significan que la abstracción no se gana su lugar.
- **Cuando dos clases siempre cambian juntas** y no puedes enunciar la diferencia entre sus responsabilidades. Fusionarlas hace visible el concepto real.
- **Como la primera mitad de una nueva división.** Cuando la frontera entre dos clases está mal, integra una en la otra, y después aplica [Extraer clase](../extraer-clase/) siguiendo una línea mejor. Esto suele ser más rápido que mover las características poco a poco.
- **Cuando cada método de una clase reenvía a otro sitio.** Una clase hecha de pura delegación añade un salto sin añadir significado; integrarla en su cliente o quitarla con [Eliminar intermediario](../eliminar-intermediario/) acorta el camino.

## Cuándo no usarlo

- **Cuando la clase pequeña representa un concepto real del dominio.** Una clase `Money`, `EmailAddress` o `DateRange` puede ser diminuta, pero carga reglas y hace que los tipos digan lo que significan. Ser pequeña está bien; el problema es no tener significado. Ver [Objeto de valor](../objeto-de-valor/).
- **Cuando varias clases la usan.** Integrarla en un cliente obliga a los demás a depender de ese cliente. O deja la clase en paz, o encuentra primero un hogar común.
- **Cuando la clase es una costura deliberada.** Un envoltorio delgado alrededor de una biblioteca de terceros, un puerto en una [Arquitectura hexagonal](../arquitectura-hexagonal/) o una costura de pruebas puede parecer que no hace nada, pero su trabajo es aislar una dependencia. Integrarla esparce la dependencia en tu código central.
- **Cuando la clase está en una frontera de módulo o de paquete.** Fusionarla puede crear una dependencia entre módulos que la arquitectura mantiene separados a propósito.
- **Cuando la clase destino ya es una [Clase grande](../clase-grande/).** Añadirle más a una clase sobrecargada la empeora. Considera si la clase pequeña debería más bien absorber características de la grande.

## Refactorización inversa

[Extraer clase](../extraer-clase/) es la inversa exacta: crea una clase nueva a partir de un grupo de campos y métodos. Fowler presenta las dos como pareja, y la combinación de «integrar y después extraer» es una de las formas más efectivas de corregir una mala división de responsabilidades.

## Patrones relacionados

- [Extraer clase](../extraer-clase/): la inversa, y la pareja habitual al volver a dividir responsabilidades.
- [Elemento perezoso](../elemento-perezoso/): el olor de código de una clase o función que ya no se gana su lugar.
- [Integrar función](../integrar-función/): la misma idea a la escala de una sola función.
- [Colapsar jerarquía](../colapsar-jerarquía/): fusiona una subclase con su padre cuando ya no son lo bastante distintas; Integrar clase fusiona dos clases que colaboran en lugar de un padre y un hijo.
- [Eliminar intermediario](../eliminar-intermediario/): deja que los clientes llamen directo a un delegado cuando una clase solo reenvía llamadas; Integrar clase, en cambio, quita la clase en la que se delegaba.
- [Mover campo](../mover-campo/) y [Mover función](../mover-función/): los pasos que trasladan las características.
- [Generalidad especulativa](../generalidad-especulativa/): una causa común de las clases que terminan integradas.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Inline Class junto con Extract Class. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Inline Class», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/inlineClass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, en el capítulo «Moving Features Between Objects», donde el olor se llamaba Lazy Class.
- Martin Fowler, «CodeSmell», martinfowler.com. Una explicación corta de los olores como señales más que como reglas. <https://martinfowler.com/bliki/CodeSmell.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla del coste de cada clase que quien lee tiene que aprender y de cuándo una clase se gana su lugar.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Los capítulos sobre módulos profundos contra superficiales argumentan en contra de las clases que añaden interfaz sin añadir funcionalidad.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Ejercicios sobre Lazy Class y Middle Man.
- Wikipedia, «Code refactoring». <https://en.wikipedia.org/wiki/Code_refactoring>
