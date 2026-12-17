---
title: Eliminar intermediario
slug: eliminar-intermediario
category: refactorings
kind: refactoring
summary: Cuando una clase dedica la mayor parte de su interfaz a reenviar llamadas a otro objeto, dales a los clientes el delegado y déjalos llamarlo directamente, borrando los métodos de reenvío.
aliases:
  - Remove Middle Man
tags:
  - refactoring
  - encapsulation
  - delegation
  - simplification
related:
  - ocultar-delegado
  - intermediario-innecesario
  - cadenas-de-mensajes
  - ley-de-deméter
  - integrar-clase
  - integrar-función
  - proxy
  - delegación
---
# Eliminar intermediario

## Resumen

Eliminar intermediario borra los métodos que delegan de una clase y expone el objeto en el que delegan, para que los clientes lo llamen directamente. Es la inversa de [Ocultar delegado](../ocultar-delegado/). Recurres a ella cuando esconder el delegado fue demasiado lejos: la clase servidora se convirtió en una lista larga de métodos de reenvío de una línea, cada funcionalidad nueva del delegado requiere otro método de reenvío en el servidor, y el servidor no añade ningún significado propio. Esa situación es el olor de código [Intermediario innecesario](../intermediario-innecesario/).

## Motivación

Ocultar delegado es una buena refactorización con un coste que crece en silencio. Cada método que delega es barato de escribir. Pero cada vez que el delegado gana una funcionalidad que los clientes quieren, alguien tiene que añadir un método correspondiente al servidor. Después de un año, la interfaz del servidor es media copia de la interfaz del delegado, y las responsabilidades propias del servidor son difíciles de encontrar entre los pasos directos.

Ahí es cuando el encapsulamiento deja de pagarse a sí mismo. El sentido de esconder un delegado era proteger a los clientes de los cambios en la estructura. Pero si los clientes necesitan casi todo lo que ofrece el delegado, ya dependen de toda su interfaz, solo que a través de un proxy que hay que mantener sincronizado a mano. La capa de reenvío se ha convertido en un [Elemento perezoso](../elemento-perezoso/) del lado del servidor: código que existe por existir.

Fowler se toma con calma el ir y venir. En *Refactoring* señala que es difícil saber de antemano cuánto ocultamiento es la cantidad correcta, y que no tienes que saberlo: Ocultar delegado y Eliminar intermediario te dejan ajustar conforme cambia el sistema. La [Ley de Deméter](../ley-de-deméter/) es una guía útil, y Fowler ha dicho que preferiría que se llamara la «occasionally useful suggestion of Demeter» (la sugerencia ocasionalmente útil de Deméter), porque aplicarla de forma mecánica produce justo los intermediarios inflados que esta refactorización quita.

Señales de que una clase se ha convertido en un intermediario:

- **La mayoría de sus métodos públicos son reenvíos de una línea** al mismo campo.
- **Añadirle una funcionalidad al delegado normalmente significa añadir también un método al servidor**, sin ningún otro cambio.
- **Los nombres de los métodos de reenvío llevan un prefijo** que nombra al delegado (`supplierEmail`, `supplierPhone`, `supplierLeadTimeDays`). El prefijo es el delegado, intentando salir.
- **Quienes revisan no pueden contestar «¿qué hace esta clase?»** sin listar lo que hace la otra clase.

Quitar el intermediario no significa quitar toda la delegación. Un resultado típico es mixto: los clientes obtienen acceso directo al delegado para sus funcionalidades ordinarias, mientras que el servidor conserva una pequeña cantidad de métodos que delegan donde añade una regla, un valor predeterminado o una traducción. El objetivo es que cada método de reenvío que quede esté ahí por una razón que puedas enunciar.

## Mecánica

1. **Crea un getter para el delegado** en el servidor, si todavía no existe.
2. **Por cada uso que haga un cliente de un método que delega, reemplázalo con una llamada a través del getter** (`item.supplierEmail` pasa a ser `item.supplier.email`). Prueba después de cada cambio, o después de un lote en un módulo.
3. **Quita el método que delega en cuanto ningún cliente lo use.** En TypeScript, borrar el método y compilar lista cada llamador que queda. Los editores que admiten integrar métodos pueden hacer los pasos 2 y 3 juntos: esto es [Integrar función](../integrar-función/) aplicada a cada método de reenvío.
4. **Conserva los métodos que delegan y añaden comportamiento.** Cualquier cosa que haga más que reenviar, como elegir entre dos fuentes o aplicar un valor predeterminado, se queda en el servidor, y quizá merezca un mejor nombre ahora que destaca.

## Ejemplo

Un sistema de gestión de almacenes lleva el control de los artículos en existencia. Cada artículo tiene un proveedor. Años de Ocultar delegado, aplicado a conciencia, produjeron esto:

```typescript
export class Supplier {
  constructor(
    readonly id: string,
    readonly name: string,
    readonly email: string,
    readonly phone: string,
    readonly leadTimeDays: number,
    readonly minimumOrderUnits: number,
    readonly currency: string,
    readonly paymentTermsDays: number,
  ) {}
}

export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    private readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get supplierId(): string { return this.supplier.id; }
  get supplierName(): string { return this.supplier.name; }
  get supplierEmail(): string { return this.supplier.email; }
  get supplierPhone(): string { return this.supplier.phone; }
  get supplierMinimumOrderUnits(): number { return this.supplier.minimumOrderUnits; }
  get supplierCurrency(): string { return this.supplier.currency; }
  get supplierPaymentTermsDays(): number { return this.supplier.paymentTermsDays; }

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}
```

El módulo de compras construye órdenes de compra, así que necesita casi todo sobre el proveedor:

```typescript
// purchasing.ts
export interface PurchaseOrderDraft {
  supplierId: string;
  sendTo: string;
  currency: string;
  paymentTermsDays: number;
  lines: { sku: string; units: number }[];
  expectedBy: Date;
}

export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const units = Math.max(item.reorderPoint * 2 - item.onHand, item.supplierMinimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: item.supplierId,
    sendTo: item.supplierEmail,
    currency: item.supplierCurrency,
    paymentTermsDays: item.supplierPaymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}
```

El sprint pasado, un desarrollador añadió un campo `preferredOrderingChannel` a `Supplier` y tuvo que añadir también `supplierPreferredOrderingChannel` a `InventoryItem`, sin ningún otro cambio en la clase. Ese era el momento de notar que `InventoryItem` es un intermediario para los datos del proveedor.

**Paso 1: expón el delegado.** Aquí eso solo requiere quitar `private` del parámetro del constructor. `Supplier` es inmutable, así que entregarlo es seguro.

**Pasos 2 y 3: mueve los clientes al delegado y borra los reenvíos.**

**Paso 4: conserva el que se gana su lugar.** `leadTimeDays` no es un reenvío puro: aplica una excepción por artículo. Los clientes no deberían tener que conocer esa regla, así que se queda en `InventoryItem`, ahora claramente visible como el único método relacionado con el proveedor que tiene una razón para estar ahí.

```typescript
export class InventoryItem {
  constructor(
    readonly sku: string,
    readonly description: string,
    public onHand: number,
    readonly reorderPoint: number,
    readonly supplier: Supplier,
    private readonly leadTimeOverrideDays?: number,
  ) {}

  get leadTimeDays(): number {
    return this.leadTimeOverrideDays ?? this.supplier.leadTimeDays;
  }

  needsReorder(): boolean {
    return this.onHand <= this.reorderPoint;
  }
}

// purchasing.ts
export function draftPurchaseOrder(item: InventoryItem, today: Date): PurchaseOrderDraft {
  const { supplier } = item;
  const units = Math.max(item.reorderPoint * 2 - item.onHand, supplier.minimumOrderUnits);
  const expectedBy = new Date(today);
  expectedBy.setDate(expectedBy.getDate() + item.leadTimeDays);
  return {
    supplierId: supplier.id,
    sendTo: supplier.email,
    currency: supplier.currency,
    paymentTermsDays: supplier.paymentTermsDays,
    lines: [{ sku: item.sku, units }],
    expectedBy,
  };
}

// usage
const acmePaper = new Supplier("SUP-17", "Acme Paper Co.", "orders@acmepaper.example",
  "+1-555-0142", 10, 500, "USD", 30);
const item = new InventoryItem("PAP-A4-80", "A4 copy paper, 80 gsm", 120, 400, acmePaper, 7);

if (item.needsReorder()) {
  const po = draftPurchaseOrder(item, new Date(2026, 11, 1));
  console.log(po.sendTo, po.lines[0].units, po.expectedBy.toDateString());
  // orders@acmepaper.example 680 Tue Dec 08 2026
}
```

`InventoryItem` perdió siete métodos y ahora se lee como lo que es: niveles de existencias, reglas de reabastecimiento y el único valor derivado del proveedor que depende del artículo. Los campos nuevos del proveedor llegan a compras sin tocar el código de inventario. El coste es que `purchasing.ts` ahora sabe que los artículos tienen proveedores, cosa que en la práctica siempre supo; la cadena `item.supplier.email` refleja una relación real del dominio.

## Cuándo usarlo

- **Cuando la mayor parte de la interfaz de una clase es reenvío a un solo delegado.** La clase es un [Intermediario innecesario](../intermediario-innecesario/), y los clientes serían más simples hablando con el delegado.
- **Cuando cada cambio al delegado obliga a un cambio correspondiente en el servidor.** Ese trabajo de sincronización es el coste de esconder sin el beneficio.
- **Cuando los clientes necesitan de todos modos toda la interfaz del delegado.** Si un módulo usa siete de ocho funcionalidades del delegado mediante reenvíos, depende del delegado; haz honesta esa dependencia.
- **Cuando el reenvío oscurece las responsabilidades propias del servidor.** Quitar los pasos directos deja ver a quienes leen lo que la clase de verdad hace.
- **Después de que se fue la razón para esconder.** Quizá el delegado antes probablemente se iba a reemplazar o reestructurar, y eso ya se asentó. La capa protectora ya no hace falta.

## Cuándo no usarlo

- **Cuando el reenvío es el punto.** Un [Proxy](../proxy/), un [Decorador](../decorador/) o un [Adaptador](../adaptador/) delega por diseño: para controlar el acceso, añadir comportamiento o traducir una interfaz. Cada reenvío hace algo, aunque solo sea un gancho para logs o para carga diferida. Eso no es un intermediario.
- **Cuando los métodos de reenvío añaden una regla.** Un método que elige un valor predeterminado, aplica una excepción o fusiona dos fuentes es comportamiento real. Consérvalo en el servidor, como con `leadTimeDays` arriba.
- **Cuando el delegado es volátil.** Si la estructura detrás del servidor está a punto de cambiar, exponerla invita después a [Cadenas de mensajes](../cadenas-de-mensajes/) y [Cirugía de escopeta](../cirugía-de-escopeta/). Ocultar delegado existe para ese caso.
- **En una frontera de módulo o de servicio.** Si el servidor es la API pública de un paquete y el delegado es interno, exponer el delegado filtra detalles de implementación a consumidores que no puedes actualizar. Una [Fachada](../fachada/) sobre un subsistema debería conservar sus reenvíos.
- **Cuando solo unos cuantos métodos reenvían.** Dos o tres métodos que delegan en una clase con bastante comportamiento propio no son un olor. Déjalos.

## Refactorización inversa

[Ocultar delegado](../ocultar-delegado/) es la inversa exacta. Añade un método de reenvío para que los clientes dejen de navegar a través del servidor hacia el delegado. Espera moverte en las dos direcciones a lo largo de la vida de un código, ajustando la cantidad de ocultamiento conforme aprendes qué estructuras son estables y cuáles no. Si, después de quitar el intermediario, al servidor casi no le queda nada propio, considera [Integrar clase](../integrar-clase/) para integrarlo por completo en su delegado o en sus clientes.

## Patrones relacionados

- [Ocultar delegado](../ocultar-delegado/): la inversa, que añade el reenvío que esta refactorización quita.
- [Intermediario innecesario](../intermediario-innecesario/): el olor de código que esta refactorización cura.
- [Cadenas de mensajes](../cadenas-de-mensajes/): el olor opuesto; quitar demasiado ocultamiento lo trae de vuelta.
- [Ley de Deméter](../ley-de-deméter/): el principio detrás de esconder delegados, que se aplica mejor con criterio que de forma mecánica.
- [Integrar función](../integrar-función/): el paso mecánico que se aplica a cada método de reenvío.
- [Integrar clase](../integrar-clase/): el siguiente paso cuando una clase no es más que un intermediario.
- [Proxy](../proxy/): un patrón que reenvía de forma deliberada y que no se debe confundir con un intermediario.
- [Delegación](../delegación/): el mecanismo que actúa tanto en esta refactorización como en su inversa.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 7, «Encapsulation», presenta Remove Middle Man justo después de Hide Delegate. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Remove Middle Man», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/removeMiddleMan.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, en el capítulo «Moving Features Between Objects», y el olor Middle Man en el capítulo 3.
- Karl J. Lieberherr e Ian M. Holland, «Assuring Good Style for Object-Oriented Programs», *IEEE Software*, volumen 6, número 5, 1989. La Ley de Deméter, cuya aplicación excesiva produce intermediarios.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. Habla del compromiso entre el desacoplamiento al estilo de Deméter y la sobrecarga de muchos métodos envoltorio pequeños.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. Proxy, Decorator y Adapter, los patrones donde el reenvío es intencional.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. La discusión de los métodos de paso como señal de clases superficiales y mal divididas.
- William C. Wake, *Refactoring Workbook*, Addison-Wesley, 2003. Ejercicios sobre Middle Man y Message Chains.
- Wikipedia, «Delegation pattern». <https://en.wikipedia.org/wiki/Delegation_pattern>
