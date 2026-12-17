---
title: Descomposición funcional
slug: descomposición-funcional
category: anti-patterns
kind: anti-pattern
summary: Una rutina principal llama a un árbol de «clases» de un solo propósito que en realidad son procedimientos, así que una base de código orientada a objetos conserva la estructura, y los costes, de un programa procedural.
aliases:
  - Sin orientación a objetos
  - Diseño procedural con ropa de objetos
  - Clases verbo
  - Functional Decomposition
  - No Object-Oriented
  - Procedural design in object clothing
  - Verb classes
tags:
  - object-oriented-design
  - procedural-programming
  - cohesion
  - domain-modeling
related:
  - objeto-dios
  - modelo-de-dominio-anémico
  - poltergeist
  - guion-de-transacción
  - modelo-de-dominio
  - experto-en-información
  - ordena-no-preguntes
  - principio-de-responsabilidad-única
---
# Descomposición funcional

## Resumen

La descomposición funcional, como antipatrón, es lo que obtienes cuando un equipo diseña un sistema orientado a objetos como diseñaría uno procedural: empieza con una rutina principal, la divide en pasos, divide cada paso en subpasos y convierte cada paso en una clase. El resultado tiene clases con nombres de verbos (`CalculateInvoiceTotal`, `ApplyDiscounts`, `SendReminder`), cada una con un método, todas pasándose un registro compartido de datos del que ninguna clase es dueña. Pagas por los objetos (constructores, interfaces, cableado de dependencias) sin obtener los beneficios de los objetos (encapsulamiento, polimorfismo, comportamiento junto a sus datos).

El nombre requiere cuidado. La [descomposición funcional](https://en.wikipedia.org/wiki/Functional_decomposition) como técnica es perfectamente respetable: es como divides un problema grande en problemas más pequeños, y es la columna vertebral de la [programación estructurada](https://en.wikipedia.org/wiki/Structured_programming). El antipatrón es aplicarla como el *único* principio organizador en un lenguaje y una base de código construidos alrededor de objetos, de modo que la estructura de clases refleja un árbol de llamadas en lugar de los conceptos del dominio.

## También conocido como

Brown, Malveau, McCormick y Mowbray la describen en *AntiPatterns* (1998) bajo el nombre Functional Decomposition, con «No Object-Oriented» (sin orientación a objetos, a menudo abreviado «No OO») como nombre alternativo. En la conversación vas a oír «clases verbo», «Fortran en Java», «código procedural con clases encima» o «una clase por función». Es pariente cercana del [Modelo de dominio anémico](../modelo-de-dominio-anémico/), que describe la misma división desde el lado de los datos: los objetos son bolsas de campos, y toda la lógica vive en otra parte.

## Síntomas

- **Los nombres de las clases son verbos o gerundios.** `ValidateOrder`, `ComputeShipping`, `InvoicePrinter`, `ReportGenerator`. Una clase del dominio nombra una cosa que existe en el negocio; una clase descompuesta funcionalmente nombra algo que haces.
- **Un método público por clase.** A menudo llamado `run`, `execute`, `process` o `handle`. La clase tiene un constructor solo porque el lenguaje lo pide.
- **Ningún estado significativo.** Las clases no guardan nada o guardan colaboradores inyectados. Los datos reales viajan como argumentos, por lo general un registro grande o un diccionario que cada paso lee y modifica.
- **Una rutina principal que se lee como un script.** En algún lugar hay un coordinador que llama al paso uno, después al paso dos, después al paso tres, pasando el mismo registro. Cambia el orden de los pasos del negocio y editas este archivo.
- **Ninguna herencia ni polimorfismo donde los esperarías.** Las variaciones se gestionan con `if` y `switch` sobre códigos de tipo dentro de cada paso, así que añadir un nuevo tipo de cliente significa tocar cada paso al que le importa el tipo de cliente. Esto produce el olor de [Switches repetidos](../switches-repetidos/) en toda la base de código.
- **Clases de datos con campos públicos.** Como cada paso necesita leer y escribir el registro compartido, nada puede ser privado. Las invariantes existen solo en la cabeza de las personas.
- **Diagramas de clases que no dicen nada.** Intenta explicarle el diagrama de clases a una persona recién llegada: las clases no tienen más relaciones que «llama a». El diagrama es un grafo de llamadas aplanado.

## Causas

- **Formación en lenguajes procedurales.** Los desarrolladores formados en C, COBOL o Fortran, o en los métodos de diseño descendente de la década de 1970, recurren a la descomposición que conocen. Brown y sus colegas señalan esta falta de comprensión de la orientación a objetos como la causa raíz principal.
- **Requisitos escritos como procedimientos.** Si la especificación dice «el sistema deberá calcular el total, después aplicar los descuentos, después calcular el impuesto», un diseño literal produce una clase por frase.
- **Ninguna arquitecta ni revisor sénior con experiencia en orientación a objetos.** Nadie cuestiona la primera clase verbo, y la forma se extiende por imitación.
- **Consejos mal leídos.** El [Principio de responsabilidad única](../principio-de-responsabilidad-única/) dice que una clase debería tener una sola razón para cambiar. No dice que una clase deba tener un solo método. Los equipos que lo leen como «una función por clase» descomponen por verbo.
- **Frameworks que fomentan los gestores.** Los gestores de comandos, los interactores de casos de uso y las funciones sin servidor son patrones legítimos, pero facilitan poner toda la lógica de negocio en el gestor y nada en el dominio.
- **La prisa.** Escribir un procedimiento es rápido. Encontrar el objeto correcto para que sea dueño de un comportamiento requiere una conversación sobre el dominio, y bajo la presión de las fechas límite esa conversación se omite.

## Consecuencias

- **El comportamiento está lejos de sus datos.** Para entender cómo se calcula el total de una factura, lees tres clases y el registro compartido que todas modifican. Esto es lo opuesto al [Experto en información](../experto-en-información/), que dice que hay que darle una responsabilidad a la clase que tiene la información para cumplirla.
- **Las invariantes no se hacen cumplir.** Cuando cualquier paso puede fijar `invoice.total`, nada garantiza que el total coincida con las líneas. Los bugs aparecen como datos inconsistentes mucho después del paso que los causó.
- **Los cambios se propagan por cada paso.** Añadir un campo o una variante nueva significa tocar cada clase que lee el registro. Esto es la [Cirugía de escopeta](../cirugía-de-escopeta/) a nivel de diseño.
- **La reutilización es baja.** Un paso como `ApplyDiscounts` supone la forma exacta del registro y el punto exacto de la secuencia en el que se ejecuta. No lo puedes usar desde un flujo distinto sin reproducir ese contexto.
- **Probar es incómodo.** Pruebas cada paso montando a mano un registro completamente poblado, a menudo con campos irrelevantes para el paso, y después verificando campos que los pasos posteriores sobrescribirían.
- **La sobrecarga de la orientación a objetos se queda.** Sigues teniendo constructores, inyección de dependencias, interfaces y objetos simulados, así que el código es más largo que un programa procedural honesto sin ofrecer nada del encapsulamiento que justifica la ceremonia.
- **Crece hacia otros antipatrones.** El coordinador se convierte en un [Objeto dios](../objeto-dios/), y las clases de un método que solo pasan datos se convierten en clases [Poltergeist](../poltergeist/).

## Ejemplo

Aquí hay un módulo de facturación para un negocio de suscripciones. Cada paso es una clase, y el `InvoiceRecord` es compartido, mutable y no tiene dueño.

```typescript
type CustomerKind = "individual" | "business" | "nonprofit";

interface InvoiceRecord {
  customerId: string;
  customerKind: CustomerKind;
  country: string;
  lines: { description: string; quantity: number; unitPriceCents: number }[];
  subtotalCents: number;
  discountCents: number;
  taxCents: number;
  totalCents: number;
  status: "draft" | "issued";
}

class CalculateSubtotal {
  execute(invoice: InvoiceRecord): void {
    invoice.subtotalCents = invoice.lines.reduce(
      (sum, line) => sum + line.quantity * line.unitPriceCents,
      0,
    );
  }
}

class ApplyDiscounts {
  execute(invoice: InvoiceRecord): void {
    switch (invoice.customerKind) {
      case "nonprofit":
        invoice.discountCents = Math.round(invoice.subtotalCents * 0.2);
        break;
      case "business":
        invoice.discountCents = invoice.subtotalCents > 100_000 ? 5_000 : 0;
        break;
      default:
        invoice.discountCents = 0;
    }
  }
}

class CalculateTax {
  private readonly vatRates: Record<string, number> = { DE: 0.19, FR: 0.2, NL: 0.21 };

  execute(invoice: InvoiceRecord): void {
    // Nonprofits are exempt; businesses self-assess under reverse charge.
    if (invoice.customerKind !== "individual") {
      invoice.taxCents = 0;
      return;
    }
    const rate = this.vatRates[invoice.country] ?? 0;
    invoice.taxCents = Math.round((invoice.subtotalCents - invoice.discountCents) * rate);
  }
}

class CalculateTotal {
  execute(invoice: InvoiceRecord): void {
    invoice.totalCents = invoice.subtotalCents - invoice.discountCents + invoice.taxCents;
  }
}

class IssueInvoice {
  execute(invoice: InvoiceRecord): void {
    invoice.status = "issued";
  }
}

// The "main program": the real design lives in this sequence.
export class BillingProcessor {
  private readonly steps = [
    new CalculateSubtotal(),
    new ApplyDiscounts(),
    new CalculateTax(),
    new CalculateTotal(),
    new IssueInvoice(),
  ];

  run(invoice: InvoiceRecord): InvoiceRecord {
    for (const step of this.steps) step.execute(invoice);
    return invoice;
  }
}
```

El código parece ordenado, y cada clase es pequeña. Los problemas aparecen cuando lo cambias:

- Alguien añade un crédito a mitad del ciclo fijando `invoice.discountCents` en un paso nuevo `ApplyCredits` colocado después de `CalculateTax`. El impuesto ahora se calcula sobre la base equivocada, y nada se queja.
- Producto añade un cuarto tipo de cliente, «educación». Deben cambiar dos sentencias `switch` en dos archivos, y el compilador solo ayuda si alguien se acuerda de añadir verificaciones de exhaustividad.
- Cualquier código puede fijar `status = "issued"` en una factura cuyo total nunca se calculó, o editar las líneas después de la emisión.
- Cada prueba monta un `InvoiceRecord` completo con nueve campos, incluso para revisar una sola regla de descuento.

## Solución refactorizada

La corrección es encontrar los conceptos del dominio que se esconden en los datos y mover el comportamiento a ellos. Brown y sus colegas sugieren reconstruir el diseño a partir de los requisitos cuando el código está demasiado perdido, pero en la práctica por lo general refactorizas de forma incremental: identifica los sustantivos, dale a cada uno los pasos que leen y escriben sus datos, y deja que el coordinador se encoja. La distinción de Martin Fowler entre un [Guion de transacción](../guion-de-transacción/) y un [Modelo de dominio](../modelo-de-dominio/) es una guía útil aquí. Un guion de transacción es un procedimiento legítimo y honesto; el antipatrón es un guion de transacción repartido entre muchos objetos falsos.

```typescript
type Money = number; // cents

interface InvoiceLine {
  readonly description: string;
  readonly quantity: number;
  readonly unitPriceCents: Money;
}

// Customer variation becomes polymorphism instead of switches.
interface BillingProfile {
  discountOn(subtotal: Money): Money;
  taxOn(taxableAmount: Money, country: string): Money;
}

const VAT_RATES: Readonly<Record<string, number>> = { DE: 0.19, FR: 0.2, NL: 0.21 };

export const individual: BillingProfile = {
  discountOn: () => 0,
  taxOn: (amount, country) => Math.round(amount * (VAT_RATES[country] ?? 0)),
};

export const business: BillingProfile = {
  discountOn: (subtotal) => (subtotal > 100_000 ? 5_000 : 0),
  taxOn: () => 0, // reverse charge
};

export const nonprofit: BillingProfile = {
  discountOn: (subtotal) => Math.round(subtotal * 0.2),
  taxOn: () => 0,
};

export class Invoice {
  private readonly lines: InvoiceLine[] = [];
  private credits: Money = 0;
  private issued = false;

  constructor(
    readonly customerId: string,
    private readonly profile: BillingProfile,
    private readonly country: string,
  ) {}

  addLine(line: InvoiceLine): void {
    this.assertDraft();
    if (line.quantity <= 0) throw new Error("Quantity must be positive");
    this.lines.push(line);
  }

  applyCredit(amount: Money): void {
    this.assertDraft();
    this.credits += amount;
  }

  get subtotal(): Money {
    return this.lines.reduce((sum, l) => sum + l.quantity * l.unitPriceCents, 0);
  }

  get discount(): Money {
    return this.profile.discountOn(this.subtotal) + this.credits;
  }

  get tax(): Money {
    return this.profile.taxOn(Math.max(0, this.subtotal - this.discount), this.country);
  }

  get total(): Money {
    return Math.max(0, this.subtotal - this.discount + this.tax);
  }

  issue(): void {
    this.assertDraft();
    if (this.lines.length === 0) throw new Error("Cannot issue an empty invoice");
    this.issued = true;
  }

  get isIssued(): boolean {
    return this.issued;
  }

  private assertDraft(): void {
    if (this.issued) throw new Error("Invoice already issued");
  }
}

// Usage: the application service only coordinates; the rules live in the model.
const invoice = new Invoice("cus_4821", individual, "DE");
invoice.addLine({ description: "Pro plan, March", quantity: 1, unitPriceCents: 4_900 });
invoice.applyCredit(900);
invoice.issue();
console.log(invoice.total); // 4_000 net + 19% VAT = 4_760
```

Fíjate en lo que cambió. Los totales se derivan, así que no se pueden desincronizar de las líneas. Los créditos se aplican antes del impuesto por construcción, porque `tax` lee `discount`. Una factura emitida rechaza las ediciones. Añadir un perfil de «educación» es un objeto nuevo, y nada más cambia. Los llamadores le dicen a la factura qué hacer en lugar de pedirle sus datos, siguiendo [Ordena, no preguntes](../ordena-no-preguntes/).

Una secuencia práctica para una base de código real:

1. **Lista los sustantivos** que aparecen en los argumentos y los campos de tus clases verbo. Cada grupo recurrente de campos es un objeto candidato.
2. **Mueve primero el paso más puro**, típicamente un cálculo, al objeto que es dueño de los datos que lee, usando [Mover función](../mover-función/).
3. **Haz privados los campos** una vez que ningún paso externo los escriba, y reemplaza los setters con métodos que revelen la intención.
4. **Reemplaza los switches sobre códigos de tipo con polimorfismo** (ver [Estrategia](../estrategia/)) una vez que la variación sea visible en un solo lugar.
5. **Borra las clases de pasos vacías** y deja que el coordinador llame directamente al dominio.

Evita corregir de más hasta caer en un [Objeto dios](../objeto-dios/). El objetivo son varios objetos cohesivos, cada uno dueño de sus datos y sus reglas, no un objeto que absorba todos los pasos anteriores.

## Cuándo usarlo

La estructura procedural no es un pecado. Es la elección correcta en varias situaciones, siempre y cuando seas honesto al respecto:

- **Problemas genuinamente procedurales.** Los pipelines de datos, los trabajos por lotes, los procesos de [extracción, transformación y carga](https://en.wikipedia.org/wiki/Extract,_transform,_load) y los compiladores son naturalmente secuencias de transformaciones. Modélalos como funciones o como [Tuberías y filtros](../tuberías-y-filtros/) en lugar de forzarles objetos.
- **Lógica de negocio simple.** Cuando cada operación es un script corto con poca lógica de reglas compartida, un [Guion de transacción](../guion-de-transacción/) es más simple que un modelo de dominio, y Fowler lo recomienda exactamente para ese caso.
- **Estilo de programación funcional.** Las funciones puras sobre tipos de datos inmutables son un diseño deliberado, no este antipatrón. La diferencia es que un diseño funcional usa los tipos para hacer irrepresentables los estados ilegales, mientras que el antipatrón usa registros compartidos mutables.
- **Servicios de aplicación delgados.** Un gestor de comandos que carga un agregado, llama a un método y lo guarda es un coordinador, y ese es su trabajo. El antipatrón empieza cuando el gestor también guarda las reglas de negocio.

## Cuándo no usarlo

- **Cuando el dominio tiene reglas e invariantes ricas.** La facturación, los seguros, la programación de citas y el inventario tienen reglas que siempre se deben cumplir. Ponlas en objetos que las puedan hacer cumplir.
- **Cuando la variación por tipo se está extendiendo.** Si varias clases de pasos hacen `switch` sobre el mismo código de tipo, el polimorfismo te va a ahorrar editarlas todas con cada caso nuevo.
- **Cuando muchos flujos comparten los mismos datos.** Una vez que tres o cuatro procesos leen y modifican el mismo registro, la propiedad debe ser clara o los bugs van a venir del orden.
- **Cuando ya estás pagando el impuesto de la orientación a objetos.** Si la base de código tiene inyección de dependencias, interfaces y mocks por todas partes, obtén los beneficios de los objetos o quita la ceremonia y escribe funciones honestas.

## Patrones relacionados

- [Modelo de dominio anémico](../modelo-de-dominio-anémico/): el lado de los datos del mismo problema; la descomposición funcional es el lado del comportamiento.
- [Objeto dios](../objeto-dios/): el coordinador en un diseño descompuesto a menudo se convierte en uno, y refactorizar mal un objeto dios puede producir clases verbo.
- [Poltergeist](../poltergeist/): las clases de pasos de vida corta que solo pasan datos son poltergeists.
- [Guion de transacción](../guion-de-transacción/): la alternativa honesta de un solo procedimiento cuando la lógica es simple.
- [Modelo de dominio](../modelo-de-dominio/): el diseño destino cuando la lógica no es simple.
- [Experto en información](../experto-en-información/): el principio GRASP (General Responsibility Assignment Software Patterns) que decide a dónde debe ir cada comportamiento.
- [Ordena, no preguntes](../ordena-no-preguntes/): el estilo que evita que los llamadores saquen datos para hacer cálculos con ellos.
- [Principio de responsabilidad única](../principio-de-responsabilidad-única/): a menudo se malinterpreta como «un método por clase», lo que fomenta este antipatrón.

## Referencias y lecturas adicionales

- William J. Brown, Raphael C. Malveau, Hays W. «Skip» McCormick III y Thomas J. Mowbray, *AntiPatterns: Refactoring Software, Architectures, and Projects in Crisis*, Wiley, 1998. La entrada original del catálogo para Functional Decomposition.
- David L. Parnas, «On the Criteria To Be Used in Decomposing Systems into Modules», *Communications of the ACM* 15(12), 1972. Muestra por qué descomponer por pasos de procesamiento produce peores módulos que descomponer por decisiones de diseño. <https://doi.org/10.1145/361598.361623>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. Una crítica sostenida del diseño funcional descendente como base de la estructura del software.
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Define Transaction Script y Domain Model y cuándo elegir cada uno. <https://martinfowler.com/eaaCatalog/>
- Martin Fowler, «AnemicDomainModel», martinfowler.com, 2003. <https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Las refactorizaciones Move Function y Replace Conditional with Polymorphism usadas arriba. <https://refactoring.com/>
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. Cómo encontrar los objetos del dominio que deberían ser dueños del comportamiento.
- Craig Larman, *Applying UML and Patterns*, 3.ª edición, Prentice Hall, 2004. Los principios GRASP, incluido Information Expert.
- Wikipedia, «Functional decomposition». <https://en.wikipedia.org/wiki/Functional_decomposition>
