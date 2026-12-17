---
title: Principio de sustitución de Liskov
slug: principio-de-sustitución-de-liskov
category: principles
kind: principle
summary: Un subtipo debe cumplir cada promesa que hace su supertipo, para que el código escrito contra el supertipo siga funcionando cuando recibe cualquier subtipo.
aliases:
  - LSP
  - Sustituibilidad
  - Subtipado conductual
  - Liskov Substitution Principle
  - Substitutability
  - Behavioral subtyping
tags:
  - solid
  - subtyping
  - contracts
  - object-oriented-design
related:
  - diseño-por-contrato
  - legado-rechazado
  - composición-sobre-herencia
  - principio-abierto-cerrado
  - principio-de-segregación-de-interfaces
  - reemplazar-subclase-con-delegado
  - reemplazar-superclase-con-delegado
  - objeto-nulo
---
# Principio de sustitución de Liskov

## Resumen

El Principio de sustitución de Liskov (LSP, por sus siglas en inglés) dice que si un código funciona con un tipo, debe seguir funcionando con cada subtipo de ese tipo, sin saber cuál tiene. Un subtipo que compila no es automáticamente un subtipo válido: también tiene que comportarse como se les prometió a quienes llaman al supertipo. Cuando no lo hace, quienes llaman empiezan a verificar los tipos concretos, los casos especiales se propagan y el polimorfismo deja de pagarse solo.

## Enunciado

Barbara Liskov enunció la idea de manera informal en su conferencia magistral de OOPSLA de 1987, «Data Abstraction and Hierarchy»:

> Lo que se busca aquí es algo como la siguiente propiedad de sustitución: si para cada objeto o1 de tipo S hay un objeto o2 de tipo T tal que, para todos los programas P definidos en términos de T, el comportamiento de P no cambia cuando o1 se sustituye por o2, entonces S es un subtipo de T.

Liskov y Jeannette Wing lo hicieron preciso en «A Behavioral Notion of Subtyping» (1994):

> Sea φ(x) una propiedad demostrable sobre los objetos x de tipo T. Entonces φ(y) debería ser verdadera para los objetos y de tipo S, donde S es un subtipo de T.

La versión de ingeniería más corta de Robert C. Martin es: los subtipos deben poder sustituir a sus tipos base. Es la «L» de SOLID.

## Origen

[Barbara Liskov](https://en.wikipedia.org/wiki/Barbara_Liskov) trabajó en la abstracción de datos durante los años setenta, incluido el lenguaje CLU. A mediados de los ochenta, los lenguajes orientados a objetos usaban la herencia para dos propósitos distintos: compartir la implementación y declarar que un tipo es una clase de otro. Su conferencia sostuvo que había que mantenerlos separados, y que la jerarquía solo es útil para razonar si los subtipos se comportan como sus supertipos.

El artículo de 1994 con Wing formalizó «comportarse como» mediante especificaciones: precondiciones, postcondiciones, invariantes y una nueva «restricción de historia» que limita cómo puede evolucionar el estado de un subtipo. Por la misma época, el [diseño por contrato](https://en.wikipedia.org/wiki/Design_by_contract) de Bertrand Meyer les dio a quienes practicaban reglas equivalentes para los métodos redefinidos en Eiffel. Martin llevó el principio al diseño orientado a objetos de todos los días en un artículo de 1996 en *C++ Report* y en *Agile Software Development* (2002), donde el ejemplo del rectángulo y el cuadrado se volvió la ilustración estándar. Ese ejemplo es una versión del [problema del círculo y la elipse](https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem).

## Explicación

El [subtipado](https://en.wikipedia.org/wiki/Subtyping) en un verificador de tipos trata de las firmas: ¿el subtipo tiene los métodos correctos con tipos de parámetros y de retorno compatibles? El LSP trata del comportamiento: ¿el subtipo cumple las promesas de las que dependen quienes llaman? Un verificador de tipos puede comprobar lo primero y no lo segundo.

Las reglas de comportamiento son más fáciles de recordar como un contrato entre un método y quienes lo llaman:

- **Las precondiciones no pueden reforzarse.** Si el supertipo acepta cualquier importe positivo, el subtipo no puede exigir que el importe sea igual al saldo completo. Quienes llaman no saben que deben cumplir la regla más estricta.
- **Las postcondiciones no pueden debilitarse.** Si el supertipo promete devolver un identificador de reembolso, el subtipo no puede devolver `undefined` ni no hacer nada en silencio.
- **Las invariantes deben preservarse.** Si el supertipo garantiza que el saldo nunca es negativo, el subtipo también debe garantizarlo.
- **La restricción de historia.** Un subtipo no debe permitir cambios de estado que el supertipo prohíbe. Un tipo `Money` inmutable no puede tener un subtipo mutable, porque el código que conservó un valor lo vería cambiar.
- **Nada de excepciones sorpresa nuevas.** Lanzar un tipo de error que el supertipo nunca menciona es una postcondición debilitada disfrazada.

Las reglas de las firmas se siguen de la misma idea: los tipos de los parámetros pueden ampliarse (contravarianza) y los tipos de retorno pueden estrecharse (covarianza). Ver [covarianza y contravarianza](https://en.wikipedia.org/wiki/Covariance_and_contravariance_(computer_science)). TypeScript es permisivo aquí: los métodos declarados con sintaxis de método se verifican de forma bivariante incluso con `strictFunctionTypes`, así que el compilador aceptará algunos subtipos que no son sólidos. Eso hace que la disciplina de comportamiento sea más importante, no menos.

¿Por qué importa esto más allá del orden? Porque el [Principio abierto-cerrado](../principio-abierto-cerrado/) depende de ello. Un cliente puede seguir cerrado a la modificación solo si cada implementación nueva se comporta como se espera. En cuanto un subtipo se porta mal, al cliente le crece una verificación `instanceof`, y cada subtipo futuro podría necesitar una también.

## Ejemplo

Un módulo de pagos modela las formas en que un cliente puede pagar un pedido. El contrato base dice que un pago capturado se puede reembolsar en parte o en su totalidad.

```typescript
interface RefundReceipt {
  refundId: string;
  amountCents: number;
}

/**
 * Contract:
 * - pre: 0 < amountCents <= capturedCents - refundedCents
 * - post: returns a receipt for exactly amountCents; refundedCents increases by amountCents
 */
abstract class CapturedPayment {
  protected refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number) {}

  get refundedCents(): number { return this.refunded; }

  async refund(amountCents: number): Promise<RefundReceipt> {
    if (amountCents <= 0 || amountCents > this.capturedCents - this.refunded) {
      throw new RangeError(`Invalid refund amount ${amountCents}`);
    }
    const refundId = await this.issueRefund(amountCents);
    this.refunded += amountCents;
    return { refundId, amountCents };
  }

  protected abstract issueRefund(amountCents: number): Promise<string>;
}

interface CardProcessor { refund(orderId: string, amountCents: number): Promise<string> }
interface StoreCreditLedger { reverseFull(orderId: string): Promise<string> }

class CardPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly processor: CardProcessor) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number) { return this.processor.refund(this.orderId, amountCents); }
}

// Violates LSP: strengthens the precondition to "full amount only".
class StoreCreditPayment extends CapturedPayment {
  constructor(orderId: string, capturedCents: number, private readonly ledger: StoreCreditLedger) {
    super(orderId, capturedCents);
  }
  protected issueRefund(amountCents: number): Promise<string> {
    if (amountCents !== this.capturedCents) {
      throw new Error("Store credit can only be reversed in full");
    }
    return this.ledger.reverseFull(this.orderId);
  }
}
```

El servicio de devoluciones se escribió y se probó contra `CapturedPayment`. Un cliente devuelve uno de tres artículos, y el servicio reembolsa el precio de ese artículo:

```typescript
async function refundReturnedItem(payment: CapturedPayment, itemPriceCents: number) {
  const receipt = await payment.refund(itemPriceCents);
  return `Refunded ${receipt.amountCents / 100} USD (ref ${receipt.refundId})`;
}
```

Funciona con las tarjetas y falla con el crédito de tienda, en tiempo de ejecución, para un cliente en el mostrador de devoluciones. La corrección tentadora es una verificación de tipo en el servicio de devoluciones:

```typescript
// The smell: the client now knows about a concrete subtype.
async function refundReturnedItemPatched(payment: CapturedPayment, itemPriceCents: number) {
  if (payment instanceof StoreCreditPayment) {
    throw new Error("TODO: issue a new store credit instead"); // special case number one of many
  }
  return refundReturnedItem(payment, itemPriceCents);
}
```

Esa verificación se copiará al flujo de cancelaciones, al flujo de contracargos y a la herramienta de administración. Cada tipo de pago nuevo debe auditarse contra todos ellos. La jerarquía dejó de ayudar.

El problema real es que el crédito de tienda nunca fue un `CapturedPayment` en el sentido conductual. La corrección es hacer que el contrato diga la verdad. Aquí, «reembolsar parte de un pago» y «compensar al cliente» son capacidades distintas, y el modelo debería decirlo.

```typescript
type Compensation =
  | { kind: "refunded"; refundId: string; amountCents: number }
  | { kind: "credited"; creditId: string; amountCents: number };

// The contract every payment method can actually keep.
interface PaymentMethod {
  readonly orderId: string;
  readonly capturedCents: number;
  /** pre: 0 < amountCents <= remaining. post: customer is compensated for exactly amountCents. */
  compensate(amountCents: number): Promise<Compensation>;
}

class CardPaymentMethod implements PaymentMethod {
  private refunded = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly processor: CardProcessor) {}

  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.refunded);
    const refundId = await this.processor.refund(this.orderId, amountCents);
    this.refunded += amountCents;
    return { kind: "refunded", refundId, amountCents };
  }
}

interface StoreCreditIssuer { issueCredit(orderId: string, amountCents: number): Promise<string> }

class StoreCreditMethod implements PaymentMethod {
  private compensated = 0;
  constructor(readonly orderId: string, readonly capturedCents: number, private readonly credits: StoreCreditIssuer) {}

  // Same precondition, same postcondition: partial amounts are honored by issuing new credit.
  async compensate(amountCents: number): Promise<Compensation> {
    assertRefundable(amountCents, this.capturedCents - this.compensated);
    const creditId = await this.credits.issueCredit(this.orderId, amountCents);
    this.compensated += amountCents;
    return { kind: "credited", creditId, amountCents };
  }
}

function assertRefundable(amountCents: number, remainingCents: number): void {
  if (!Number.isInteger(amountCents) || amountCents <= 0 || amountCents > remainingCents) {
    throw new RangeError(`Invalid amount ${amountCents}; ${remainingCents} remaining`);
  }
}

// The client is substitutable again: no type checks.
async function compensateReturnedItem(payment: PaymentMethod, itemPriceCents: number): Promise<string> {
  const result = await payment.compensate(itemPriceCents);
  return result.kind === "refunded"
    ? `Refunded ${result.amountCents / 100} USD (ref ${result.refundId})`
    : `Issued ${result.amountCents / 100} USD store credit (ref ${result.creditId})`;
}
```

La postcondición ahora es «el cliente recibe una compensación por exactamente este importe», que ambas implementaciones cumplen. La diferencia entre ellas es visible en el tipo de resultado, donde el cliente puede gestionarla de forma explícita, en lugar de quedar escondida en una excepción.

Una prueba de contrato hace exigible la sustituibilidad. Cada implementación ejecuta la misma suite:

```typescript
type Factory = (capturedCents: number) => PaymentMethod;

export async function paymentMethodContract(make: Factory, assert: (ok: boolean, msg: string) => void) {
  const p = make(10_000);
  const first = await p.compensate(2_500);
  assert(first.amountCents === 2_500, "partial compensation returns the exact amount");
  await p.compensate(7_500);
  let rejected = false;
  try { await p.compensate(1); } catch (e) { rejected = e instanceof RangeError; }
  assert(rejected, "over-compensation is rejected with RangeError");
}
```

## Cuándo usarlo

- Estás diseñando una jerarquía de clases o una interfaz que compartirán varias implementaciones.
- El código cliente contiene verificaciones `instanceof`, switches de códigos de tipo o ramas de «si es el especial» contra un tipo polimórfico.
- Una subclase sobrescribe un método para lanzar «not supported», no hacer nada o devolver un valor de relleno.
- Mantienes un contrato de plugins o de extensiones que implementan terceros.
- Estás revisando una subclase que endurece la validación, añade pasos de configuración obligatorios o cambia cuándo puede mutarse su estado.

## Cuándo no usarlo

- Estás reutilizando código sin intención de sustitución, por ejemplo una clase auxiliar privada. Usa la composición, y el LSP nunca entra en juego.
- Un conjunto cerrado de variantes se modela mejor como una [unión discriminada](https://en.wikipedia.org/wiki/Tagged_union) que el cliente gestiona de forma exhaustiva, sin un contrato de comportamiento compartido que cumplir.
- Los dobles de prueba que rompen el contrato a propósito para simular fallos. Son herramientas de la prueba, no subtipos de producción.
- Prototipos desechables donde ningún cliente depende todavía de la abstracción.

## Cómo aplicar el principio

1. **Escribe el contrato.** Para cada método, anota sus precondiciones, postcondiciones, invariantes y los errores que puede lanzar. Los comentarios, los tipos y las aserciones de [Diseño por contrato](../diseño-por-contrato/) ayudan.
2. **Revisa los subtipos contra el contrato, no contra la firma.** Pregunta: ¿acepta todo lo que acepta la base? ¿Promete al menos lo mismo? ¿Su estado puede cambiar de formas que la base prohíbe?
3. **Ejecuta una suite de pruebas de contrato compartida** contra cada implementación, como en el ejemplo.
4. **Cuando un subtipo no puede cumplir el contrato, cambia el modelo.** Divide la interfaz ([Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/)), amplía el tipo de resultado para que la variación sea explícita o reemplaza la herencia con delegación usando [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) o [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/).
5. **Prefiere las interfaces a la herencia de implementación.** Heredar código ata una subclase a detalles que quizá no pueda respetar. Ver [Composición sobre herencia](../composición-sobre-herencia/).
6. **Usa un [Objeto nulo](../objeto-nulo/) solo cuando «no hacer nada» sea una forma legítima de cumplir el contrato**, no una forma de esquivarlo.

## Mal uso y límites

- **Tratar el «es un» del mundo real como prueba.** Un cuadrado es un rectángulo en geometría, y un `Square` mutable no es un `Rectangle` mutable sustituible, porque fijar el ancho de forma independiente es parte del contrato del rectángulo. El subtipado trata de las promesas en el código, no de la taxonomía de los sustantivos.
- **Exigir un comportamiento idéntico.** Se supone que los subtipos difieren. Un reembolso con tarjeta y un crédito de tienda hacen cosas distintas. El LSP solo exige que cumplan las promesas de las que depende el cliente.
- **Contratos demasiado vagos.** Si el tipo base no promete nada, cada subtipo lo cumple trivialmente y los clientes se rompen de todos modos. Los contratos poco especificados son un problema de diseño, no un aprobado del LSP.
- **Contratos demasiado estrictos.** Un tipo base que promete un tiempo de ejecución específico o efectos secundarios internos específicos no deja espacio para la variación legítima.
- **Confiar de más en el compilador.** El tipado estructural y la bivarianza de métodos de TypeScript detectan algunos problemas de firmas y se pierden por completo los de comportamiento.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes pueden usar cualquier implementación sin casos especiales | Requiere contratos explícitos y bien pensados |
| Hace alcanzable el Principio abierto-cerrado | Puede obligar a rediseñar una jerarquía intuitiva pero equivocada |
| Las pruebas de contrato detectan pronto las implementaciones rotas | Parte de la variación del mundo real es incómoda de expresar en un solo contrato |
| Elimina las verificaciones `instanceof` dispersas por el código | Ampliar los tipos de resultado para exponer la variación añade gestión en los clientes |
| Los plugins y las implementaciones de terceros se vuelven seguros de aceptar | Las reglas de comportamiento no las puede verificar por completo un sistema de tipos |

La tensión central está entre la reutilización y la honestidad. La herencia te invita a decir «esto es una clase de aquello» para tomar prestado código o encajar en una jerarquía, y el coste aparece después en clientes que no pueden confiar en la abstracción. El LSP te pide aceptar un contrato más pequeño y veraz, o un modelo completamente distinto, en lugar de uno conveniente que algunas implementaciones rompen en silencio.

## Patrones relacionados

- [Diseño por contrato](../diseño-por-contrato/): aporta las precondiciones, las postcondiciones y las invariantes en las que se formula el LSP.
- [Legado rechazado](../legado-rechazado/): el code smell de una subclase que no quiere lo que hereda, una señal de advertencia frecuente del LSP.
- [Composición sobre herencia](../composición-sobre-herencia/): evita el subtipado accidental reutilizando código sin afirmar la sustituibilidad.
- [Principio abierto-cerrado](../principio-abierto-cerrado/): depende del LSP para mantener cerrados a los clientes.
- [Principio de segregación de interfaces](../principio-de-segregación-de-interfaces/): dividir una interfaz amplia a menudo elimina los métodos que un subtipo no podía cumplir.
- [Reemplazar subclase con delegado](../reemplazar-subclase-con-delegado/) y [Reemplazar superclase con delegado](../reemplazar-superclase-con-delegado/): refactorizaciones que deshacen una jerarquía que viola el LSP.
- [Objeto nulo](../objeto-nulo/): un sustituto legítimo solo cuando no hacer nada satisface el contrato.

## Referencias y lecturas adicionales

- Barbara Liskov, «Data Abstraction and Hierarchy», conferencia magistral en OOPSLA '87, publicada en *ACM SIGPLAN Notices* 23(5), 1988. <https://doi.org/10.1145/62139.62141>
- Barbara H. Liskov y Jeannette M. Wing, «A Behavioral Notion of Subtyping», *ACM Transactions on Programming Languages and Systems* 16(6), 1994. <https://doi.org/10.1145/197320.197383>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. Trata el diseño por contrato y las reglas de redefinición.
- Robert C. Martin, «The Liskov Substitution Principle», *C++ Report*, 1996.
- Robert C. Martin, *Agile Software Development: Principles, Patterns, and Practices*, Prentice Hall, 2002. <https://www.informit.com/store/agile-software-development-principles-patterns-and-practices-9780135974445>
- Robert C. Martin, *Clean Architecture: A Craftsman's Guide to Software Structure and Design*, Prentice Hall, 2017, capítulo 9, «LSP: The Liskov Substitution Principle». <https://www.informit.com/store/clean-architecture-a-craftsmans-guide-to-software-structure-9780134494166>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Trata Refused Bequest y las refactorizaciones con delegados. <https://martinfowler.com/books/refactoring.html>
- Wikipedia, «Liskov substitution principle». <https://en.wikipedia.org/wiki/Liskov_substitution_principle>
- Wikipedia, «Circle-ellipse problem». <https://en.wikipedia.org/wiki/Circle%E2%80%93ellipse_problem>
