---
title: Extraer superclase
slug: extraer-superclase
category: refactorings
kind: refactoring
summary: Cuando dos clases hacen cosas parecidas, crea un padre común y mueve a él sus campos y métodos compartidos, para que el comportamiento compartido se escriba una sola vez.
aliases:
  - Extract Superclass
tags:
  - refactoring
  - inheritance
  - duplication
related:
  - subir-método
  - subir-campo
  - subir-cuerpo-del-constructor
  - extraer-clase
  - colapsar-jerarquía
  - código-duplicado
  - clases-alternativas-con-interfaces-diferentes
  - reemplazar-superclase-con-delegado
---
# Extraer superclase

## Resumen

Extraer superclase crea una nueva clase padre para dos o más clases que comparten campos y comportamiento, y después sube a ella las partes compartidas. Después, cada clase original conserva solo lo que la hace distinta. Es la respuesta basada en herencia al [Código duplicado](../código-duplicado/) repartido entre clases; su hermana basada en composición es [Extraer clase](../extraer-clase/). Martin Fowler la cubre en el capítulo 12 de la segunda edición de *Refactoring* como una secuencia de movimientos más pequeños: [Subir campo](../subir-campo/), [Subir método](../subir-método/) y [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/).

## Motivación

Las clases parecidas aparecen por razones inocentes. Dos equipos construyen dos funcionalidades. Una clase se copia y se adapta porque la fecha límite es mañana. Un segundo tipo de documento se añade un año después del primero, y el punto de partida obvio es el primero. El resultado son dos clases con los mismos campos con nombres ligeramente distintos, métodos que hacen lo mismo de formas ligeramente distintas, y correcciones de bugs que caen en una y no en la otra.

Extraer superclase nombra el concepto común y le da un solo hogar al código compartido. Fowler deja claro que esto no requiere un gran diseño por adelantado. Una visión común del diseño orientado a objetos es que deberías planificar las jerarquías a partir de una taxonomía del mundo real («un responsable es un empleado»). En la práctica, argumenta, muchas buenas jerarquías se descubren conforme evoluciona un programa: notas que dos clases hacen lo mismo y subes lo común. La superclase resultante a menudo nombra un concepto para el que las personas expertas del dominio ya tenían una palabra pero el código no.

Señales que la piden:

- Dos clases tienen varios campos con el mismo significado, aunque los nombres difieran (`customerId` y `clientId`).
- Dos clases tienen métodos con el mismo propósito y casi el mismo cuerpo.
- Los llamadores tratan las dos clases de la misma forma y quisieran aceptar cualquiera de las dos mediante un tipo común.
- Dos clases son [Clases alternativas con interfaces diferentes](../clases-alternativas-con-interfaces-diferentes/): el mismo trabajo, nombres de métodos que no coinciden. Renombrarlos para que coincidan suele ser el primer paso, y después viene una superclase.

**¿Extraer superclase o Extraer clase?** Las dos quitan la duplicación entre clases. Extraer superclase usa la [herencia](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)); Extraer clase usa la [Delegación](../delegación/), con cada clase original guardando una instancia de un nuevo componente compartido. El consejo de Fowler es probar primero Extraer superclase cuando las clases de verdad son tipos de un mismo concepto, porque es más simple, y recordar que [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) está disponible si la herencia después se convierte en un problema. Si el código compartido es una capacidad más que una identidad («las dos se pueden tasar», «las dos llevan un registro de auditoría»), o si cualquiera de las dos clases ya tiene una superclase, ve directo a Extraer clase.

## Mecánica

Estos pasos siguen la segunda edición de Fowler. Prueba después de cada paso.

1. **Crea una superclase vacía** y haz que las clases originales la extiendan. Si hace falta, usa [Cambiar declaración de función](../cambiar-declaración-de-función/) en los constructores para que puedan llamar a `super`.
2. **Prueba.**
3. **Sube los elementos comunes uno a la vez.** Usa [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/) para la inicialización compartida, [Subir método](../subir-método/) para los métodos compartidos y [Subir campo](../subir-campo/) para los campos compartidos. Renombra primero si dos campos o métodos significan lo mismo con nombres distintos. Los campos normalmente van primero, porque los métodos dependen de ellos.
4. **Mira lo que queda en las subclases.** Donde dos métodos comparten la mayor parte de su cuerpo, usa [Extraer función](../extraer-función/) sobre la parte común y súbela. Donde dos métodos tienen el mismo esquema con pasos distintos, considera un [Método plantilla](../método-plantilla/): el esquema sube, y los pasos se quedan abajo como métodos abstractos.
5. **Revisa los clientes.** El código que usaba cualquiera de las clases originales a menudo se puede cambiar para que dependa del tipo de la superclase. Ahí está buena parte del valor a largo plazo.

El orden importa. Mover una pieza a la vez, con una prueba que pasa después de cada una, convierte lo que parece un gran rediseño en una docena de pasos aburridos y seguros.

## Ejemplo

Un sistema de facturación tiene facturas y notas de crédito. Las escribieron personas distintas en momentos distintos.

```typescript
interface BillingLine {
  description: string;
  quantity: number;
  unitPriceCents: number;
}

export class Invoice {
  private readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
    readonly dueOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    let total = 0;
    for (const l of this.lines) total += l.quantity * l.unitPriceCents;
    return total;
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  heading(): string {
    return `INVOICE ${this.number} for ${this.customerId}, issued ${this.issuedOn.toISOString().slice(0, 10)}`;
  }
}

export class CreditNote {
  private readonly items: BillingLine[] = [];

  constructor(
    readonly noteNumber: string,
    readonly clientId: string,
    readonly createdOn: Date,
    readonly originalInvoiceNumber: string,
  ) {}

  add(item: BillingLine): void {
    this.items.push(item);
  }

  amountCents(): number {
    return this.items.reduce((sum, i) => sum + i.quantity * i.unitPriceCents, 0);
  }

  heading(): string {
    return `CREDIT NOTE ${this.noteNumber} for ${this.clientId}, issued ${this.createdOn.toISOString().slice(0, 10)} (refs ${this.originalInvoiceNumber})`;
  }
}
```

Las dos tienen un número, un cliente, una fecha de emisión, una lista de líneas, un total y un encabezado. La exportación contable necesita recorrer «todos los documentos de facturación» y hoy tiene dos bucles.

**Paso 0: haz que los nombres coincidan.** Antes de mover nada, renombra para que las cosas iguales tengan nombres iguales: `noteNumber` a `number`, `clientId` a `customerId`, `createdOn` a `issuedOn`, `add` a `addLine`, `amountCents` a `totalCents`. Cada cambio de nombre es su propia refactorización pequeña, con pruebas entre una y otra.

**Pasos 1 a 3: una superclase vacía, y después sube los campos, el cuerpo del constructor y los métodos.**

**Paso 4: los encabezados comparten un esquema.** Los dos construyen «ETIQUETA número para cliente, emitida en fecha» y la nota de crédito añade un sufijo. El esquema sube; las partes que difieren pasan a ser abstractas o se pueden sobrescribir.

```typescript
export abstract class BillingDocument {
  protected readonly lines: BillingLine[] = [];

  constructor(
    readonly number: string,
    readonly customerId: string,
    readonly issuedOn: Date,
  ) {}

  addLine(line: BillingLine): void {
    this.lines.push(line);
  }

  totalCents(): number {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  heading(): string {
    const date = this.issuedOn.toISOString().slice(0, 10);
    return `${this.label} ${this.number} for ${this.customerId}, issued ${date}${this.headingSuffix()}`;
  }

  protected abstract get label(): string;

  protected headingSuffix(): string {
    return "";
  }

  /** Signed amount for the ledger: invoices are debits, credit notes are credits. */
  abstract ledgerAmountCents(): number;
}

export class Invoice extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly dueOn: Date) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "INVOICE";
  }

  isOverdue(today: Date): boolean {
    return today > this.dueOn && this.totalCents() > 0;
  }

  ledgerAmountCents(): number {
    return this.totalCents();
  }
}

export class CreditNote extends BillingDocument {
  constructor(number: string, customerId: string, issuedOn: Date, readonly originalInvoiceNumber: string) {
    super(number, customerId, issuedOn);
  }

  protected get label(): string {
    return "CREDIT NOTE";
  }

  protected override headingSuffix(): string {
    return ` (refs ${this.originalInvoiceNumber})`;
  }

  ledgerAmountCents(): number {
    return -this.totalCents();
  }
}
```

**Paso 5: los clientes usan la superclase.** La exportación contable se reduce a un solo bucle sobre el tipo compartido.

```typescript
function exportLedger(documents: readonly BillingDocument[]): string[] {
  return documents.map(
    (d) => [d.issuedOn.toISOString().slice(0, 10), d.number, d.customerId, d.ledgerAmountCents()].join(","),
  );
}

const inv = new Invoice("INV-2041", "CUST-88", new Date("2026-05-01"), new Date("2026-05-31"));
inv.addLine({ description: "Consulting, May", quantity: 12, unitPriceCents: 15_000 });

const cn = new CreditNote("CN-0007", "CUST-88", new Date("2026-05-20"), "INV-2041");
cn.addLine({ description: "Goodwill discount", quantity: 1, unitPriceCents: 20_000 });

console.log(exportLedger([inv, cn]));
console.log(cn.heading()); // CREDIT NOTE CN-0007 for CUST-88, issued 2026-05-20 (refs INV-2041)
```

Dos piezas se quedaron a propósito en las subclases. `dueOn` e `isOverdue` pertenecen solo a las facturas; una nota de crédito nunca está vencida. `originalInvoiceNumber` pertenece solo a las notas de crédito. Resiste la tentación de subirlas «por simetría» con campos opcionales; así es como una superclase se convierte en un cajón de sastre y las subclases empiezan a heredar cosas que rechazan (el olor [Legado rechazado](../legado-rechazado/)).

La extracción también hizo aparecer un concepto real del dominio. El equipo de finanzas siempre hablaba de «documentos de facturación»; ahora el código también, y la convención de signos para el libro mayor, antes duplicada en la exportación, ahora vive con los documentos mismos.

## Cuándo usarlo

- **Cuando dos o más clases comparten campos y comportamiento y de verdad son tipos de una misma cosa.** Las facturas y las notas de crédito son las dos documentos de facturación; las cuentas de ahorro y las corrientes son las dos cuentas.
- **Cuando los llamadores quieren tratar a las clases de forma uniforme.** Un supertipo común deja que un bucle, una firma de función o una colección las contenga a todas.
- **Cuando una corrección se tiene que aplicar dos veces una y otra vez.** La lógica duplicada en clases hermanas se desvía. Un solo hogar detiene la desviación.
- **Cuando ves el mismo esquema con pasos distintos.** Extraer superclase prepara un [Método plantilla](../método-plantilla/), que a menudo es la forma más limpia para este tipo de duplicación.
- **Cuando las clases todavía no tienen superclase.** En lenguajes de herencia simple como TypeScript, el lugar está libre, así que usarlo cuesta poco.

## Cuándo no usarlo

- **Cuando el código compartido es una capacidad, no una identidad.** Si un `Invoice` y un `Shipment` necesitan los dos formatear direcciones, un formateador de direcciones que usen los dos es mejor que un padre común falso. Usa [Extraer clase](../extraer-clase/).
- **Cuando cualquiera de las dos clases ya extiende otra cosa.** TypeScript tiene herencia simple. Usa [Extraer clase](../extraer-clase/) o un módulo compartido de funciones.
- **Cuando la similitud es casual.** Dos clases que hoy comparten tres líneas de código por casualidad pero evolucionan por razones distintas deberían quedarse separadas; acoplarlas mediante una superclase ata sus futuros.
- **Cuando las subclases necesitarían sobrescribir la mayor parte de lo que subes.** Esa es una señal de que el comportamiento «común» no es común. Una superclase llena de métodos que cada hija sobrescribe es peor que ninguna superclase.
- **Cuando la jerarquía quedaría profunda.** Añadir un nivel encima de una jerarquía existente de dos niveles hace que quienes leen tengan que subir por varios archivos para entender un método, el [Problema del yoyó](../problema-del-yoyó/).

## Refactorización inversa

No hay una inversa exacta. Cuando una superclase que extrajiste termina con una sola subclase que añade poco, [Colapsar jerarquía](../colapsar-jerarquía/) fusiona las dos. Cuando la herencia resulta ser la relación equivocada, [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/) conserva el código compartido pero lo convierte en un componente.

## Patrones relacionados

- [Subir método](../subir-método/), [Subir campo](../subir-campo/) y [Subir cuerpo del constructor](../subir-cuerpo-del-constructor/): los movimientos individuales con los que se construye Extraer superclase.
- [Extraer clase](../extraer-clase/): la alternativa basada en composición; prefiérela para capacidades compartidas o cuando el lugar de la superclase ya está ocupado.
- [Colapsar jerarquía](../colapsar-jerarquía/): fusiona un padre y una hija que ya no difieren lo suficiente para justificar dos clases.
- [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): la salida si la herencia extraída después resulta equivocada.
- [Método plantilla](../método-plantilla/): el patrón al que a menudo llegas cuando el código compartido es un esquema con pasos que varían.
- [Código duplicado](../código-duplicado/): el olor que trata esta refactorización.
- [Clases alternativas con interfaces diferentes](../clases-alternativas-con-interfaces-diferentes/): clases que hacen el mismo trabajo con nombres distintos, a menudo un precursor.
- [Legado rechazado](../legado-rechazado/): lo que obtienes si subes cosas que solo quieren algunas subclases.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 12, «Dealing with Inheritance», cubre Extract Superclass y las refactorizaciones Pull Up. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Extract Superclass», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/extractSuperclass.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999.
- William F. Opdyke, *Refactoring Object-Oriented Frameworks*, tesis doctoral, University of Illinois at Urbana-Champaign, 1992. Incluye un tratamiento formal temprano de cómo crear superclases abstractas a partir de clases existentes.
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Template Method y la discusión sobre herencia frente a composición.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. «Form Template Method» retoma donde termina Extract Superclass, cuando los métodos hermanos comparten un esquema.
- Manual de TypeScript, «Classes», incluidos `extends`, las clases abstractas y `override`. <https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia, «Inheritance (object-oriented programming)». <https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
