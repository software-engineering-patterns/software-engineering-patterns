---
title: Mover sentencias a los llamadores
slug: mover-sentencias-a-los-llamadores
category: refactorings
kind: refactoring
summary: Cuando los llamadores de una función necesitan versiones distintas de algún comportamiento que está dentro de ella, saca ese comportamiento de la función y ponlo en cada llamador.
aliases:
  - Move Statements to Callers
tags:
  - refactoring
  - functions
  - abstraction
related:
  - mover-sentencias-a-la-función
  - extraer-función
  - integrar-función
  - deslizar-sentencias
  - cambiar-declaración-de-función
  - eliminar-argumento-bandera
  - cambio-divergente
  - separar-consulta-de-modificador
---
# Mover sentencias a los llamadores

## Resumen

Mover sentencias a los llamadores saca algunas sentencias de una función y pone una copia de ellas en cada lugar que la llama. La usas cuando el comportamiento que una función agrupa ya no es el mismo para cada llamador: algunos lo necesitan, otros necesitan una variación y otros no necesitan nada de él. Sacar la parte que varía deja una función que hace solo aquello en lo que todos los llamadores están de acuerdo, y deja que cada llamador haga el resto a su manera. Es la inversa de [Mover sentencias a la función](../mover-sentencias-a-la-función/) y se añadió en la segunda edición de *Refactoring* de Martin Fowler.

## Motivación

Las funciones son la unidad básica de [abstracción](https://en.wikipedia.org/wiki/Abstraction_(computer_science)) en la mayoría de los programas, y las fronteras de una abstracción no siempre quedan bien a la primera. Además se desvían. Una función empieza su vida haciendo una sola cosa coherente para dos llamadores. Un año después hay cinco llamadores, y dos de ellos quieren casi todo pero no el último paso, o quieren ese último paso hecho de otra forma. La frontera que tenía sentido para dos llamadores ahora estorba.

La corrección tentadora es añadir un parámetro: `recordPayment(payment, { sendReceipt: false })`. Funciona una vez, y después el siguiente llamador necesita otro formato de recibo y el objeto de opciones crece otro campo. Una función dirigida por indicadores es más difícil de leer, más difícil de probar (cada indicador duplica las combinaciones) y más difícil de cambiar, porque cada rama tiene algún llamador en algún sitio. Ese es el olor que corrige [Eliminar argumento bandera](../eliminar-argumento-bandera/), en plena formación. La alternativa de Fowler es sacar el comportamiento que varía hacia los llamadores, donde cada uno puede hacer exactamente lo que necesita sin que la función compartida sepa de ninguno.

Señales de que necesitas esta refactorización:

- **Un llamador nuevo necesita la función sin su último paso.** El paso que no quiere es justo lo que debería salir.
- **Los llamadores quieren variaciones de una parte de la función.** Uno quiere un correo, otro un recibo impreso, otro nada.
- **La función está acumulando indicadores o parámetros de modo.** Cada indicador protege una pieza de comportamiento que algunos llamadores quieren y otros no.
- **La función cambia por razones sin relación.** Los cambios en la redacción del recibo y los cambios en el almacenamiento de pagos caen en la misma función. Ese es el [Cambio divergente](../cambio-divergente/), y separar el asunto que varía hacia los llamadores lo atiende.
- **Un efecto secundario sorprende a los llamadores.** Alguien llama a una función para calcular o guardar algo y descubre que también envía un correo. Sacar el efecto secundario hacia los llamadores lo hace visible donde ocurre, lo que recuerda a [Separar consulta de modificador](../separar-consulta-de-modificador/).

Esta refactorización es más útil para ajustes pequeños a una frontera existente. Fowler señala que cuando la frontera está muy mal, un mejor enfoque suele ser integrar toda la función en sus llamadores con [Integrar función](../integrar-función/) y después extraer funciones nuevas siguiendo mejores líneas, usando [Deslizar sentencias](../deslizar-sentencias/) y [Extraer función](../extraer-función/).

## Mecánica

1. **En un caso simple, corta y pega.** Si la función tiene solo uno o dos llamadores y es simple, corta las sentencias de la función, pégalas después de cada llamada y prueba. Terminaste.
2. **Si no, desliza las sentencias al borde de la función.** Usa [Deslizar sentencias](../deslizar-sentencias/) para mover todo lo que quieres sacar al final (o al inicio) de la función, verificando que la reordenación sea segura.
3. **Extrae las sentencias que quieres conservar.** Aplica [Extraer función](../extraer-función/) a la parte de la función que sigue compartida. Dale a la función nueva un nombre temporal fácil de buscar.
4. **Integra la función original en cada llamador.** Usa [Integrar función](../integrar-función/). Cada llamador ahora contiene una llamada a la función extraída acompañada de su propia copia de las sentencias movidas. Prueba después de cada llamador.
5. **Renombra la función extraída con el nombre original,** usando [Cambiar declaración de función](../cambiar-declaración-de-función/), o con un mejor nombre que coincida con su trabajo más acotado. Prueba.
6. **Ahora deja que los llamadores diverjan.** Cada llamador cambia su copia de las sentencias movidas según lo necesite, en commits separados. Si dos llamadores todavía comparten la misma copia, considera extraer un pequeño helper solo para esa parte.

El paso 6 es de donde sale el valor, pero no es parte de la refactorización en sí. La refactorización termina con copias idénticas en cada llamador y el comportamiento sin cambios; las variaciones son trabajo de funcionalidades encima.

## Ejemplo

Un sistema de facturación registra los pagos entrantes. Registrar un pago lo guarda, lo aplica a la factura y envía un recibo por correo.

```typescript
export interface Payment {
  id: string;
  invoiceId: string;
  amountCents: number;
  method: "card" | "bank-transfer" | "cash";
  receivedAt: Date;
  payerEmail: string;
}

export interface PaymentRepository {
  save(payment: Payment): Promise<void>;
}

export interface InvoiceLedger {
  applyPayment(invoiceId: string, amountCents: number): Promise<{ balanceCents: number }>;
}

export interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export function receiptText(payment: Payment, balanceCents: number): string {
  return [
    `We received ${(payment.amountCents / 100).toFixed(2)} for invoice ${payment.invoiceId}.`,
    balanceCents > 0 ? `Remaining balance: ${(balanceCents / 100).toFixed(2)}.` : "Your invoice is paid in full.",
  ].join("\n");
}

export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
    private readonly mailer: Mailer,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
    return balanceCents;
  }
}
```

Hoy lo usan dos llamadores: el webhook del procesador de tarjetas y el trabajo nocturno de conciliación bancaria. Los dos quieren el correo. Ahora llegan dos llamadores nuevos. Finanzas necesita importar cinco años de pagos históricos del sistema antiguo, y enviarles a los clientes un recibo por un pago que hicieron en 2022 sería alarmante. El equipo de tiendas está añadiendo un terminal de punto de venta que imprime un recibo en lugar de enviarlo.

El primer instinto es un indicador:

```typescript
// Tempting, but each new channel adds another branch here.
async recordPayment(payment: Payment, options: { receipt: "email" | "print" | "none" } = { receipt: "email" }) { /* ... */ }
```

En su lugar, saca el recibo hacia los llamadores.

**Paso 1: desliza.** El correo ya es la última sentencia antes del `return`, y nada después depende de él. No hace falta deslizar.

**Paso 2: extrae lo que se queda.** La parte compartida es guardar y aplicar el pago.

```typescript
async zzSaveAndApply(payment: Payment): Promise<number> {
  await this.payments.save(payment);
  const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
  return balanceCents;
}

async recordPayment(payment: Payment): Promise<number> {
  const balanceCents = await this.zzSaveAndApply(payment);
  await this.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
  return balanceCents;
}
```

**Paso 3: integra `recordPayment` en cada llamador.** Como los llamadores viven fuera de la clase, necesitan el servicio de correo, que ya tienen del mismo contenedor de dependencias. Así queda el webhook de tarjetas después de integrar:

```typescript
export async function handleCardPaymentSucceeded(event: CardPaymentEvent, deps: Dependencies): Promise<void> {
  const payment = toPayment(event);
  const balanceCents = await deps.paymentRecorder.zzSaveAndApply(payment);
  await deps.mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}
```

El trabajo de conciliación bancaria recibe las mismas dos líneas. Prueba después de cada uno.

**Paso 4: renombra.** Sin llamadores restantes, borra el antiguo `recordPayment` y renombra `zzSaveAndApply` como `recordPayment`. Su trabajo ahora es exactamente lo que dice su nombre. El comportamiento no cambió, y este es el commit.

```typescript
export class PaymentRecorder {
  constructor(
    private readonly payments: PaymentRepository,
    private readonly ledger: InvoiceLedger,
  ) {}

  async recordPayment(payment: Payment): Promise<number> {
    await this.payments.save(payment);
    const { balanceCents } = await this.ledger.applyPayment(payment.invoiceId, payment.amountCents);
    return balanceCents;
  }
}
```

El registrador ya no necesita en absoluto el servicio de correo, lo que también simplifica sus pruebas: no hay servicio de correo falso ni aserciones de que no se envió un correo.

**Paso 5: deja que los llamadores diverjan.** Los dos llamadores que envían correo comparten código idéntico, así que un pequeño helper evita que lo dupliquen. Los llamadores nuevos hacen lo suyo:

```typescript
export async function emailReceipt(mailer: Mailer, payment: Payment, balanceCents: number): Promise<void> {
  await mailer.send(payment.payerEmail, `Receipt for invoice ${payment.invoiceId}`, receiptText(payment, balanceCents));
}

// Card webhook and bank reconciliation
const balance = await deps.paymentRecorder.recordPayment(payment);
await emailReceipt(deps.mailer, payment, balance);

// Historical import: no receipt
for (const legacy of legacyPayments) {
  await deps.paymentRecorder.recordPayment(fromLegacy(legacy));
}

// Point of sale: printed receipt
const posBalance = await deps.paymentRecorder.recordPayment(payment);
await deps.receiptPrinter.print(terminalId, receiptText(payment, posBalance));
```

Compara esto con la versión con indicador. Añadir un sexto canal, digamos un recibo por SMS, ahora toca solo al llamador nuevo. El registrador se queda pequeño, y nadie que lea el trabajo de importación tiene que preguntarse si les envía correos a los clientes en secreto.

Una advertencia sobre el orden: en la función original, el correo se enviaba después de actualizar el libro contable y antes de que la función retornara. Cada llamador conserva ese orden. Si los llamadores hubieran envuelto `recordPayment` en una transacción de base de datos, sacar el correo podría hacer que ahora se envíe después del commit en lugar de antes, lo que normalmente es mejor, pero es un cambio que deberías notar y confirmar.

## Cuándo usarlo

- **Cuando un llamador nuevo necesita la función sin uno de sus pasos.** Saca ese paso para que la función haga solo aquello en lo que todos los llamadores están de acuerdo.
- **Cuando los llamadores necesitan variaciones distintas de parte de la función.** Deja que cada llamador implemente su propia variación.
- **Cuando a una función le están creciendo indicadores o parámetros de modo.** Cada indicador marca un comportamiento que algunos llamadores quieren y otros no; mejor saca ese comportamiento.
- **Cuando un efecto secundario escondido sorprende a los llamadores.** Hacer explícito el efecto secundario en la llamada es más claro que documentarlo.
- **Cuando estás reduciendo una función a una sola responsabilidad.** Sacar los pasos secundarios es una forma de llegar ahí.

## Cuándo no usarlo

- **Cuando todos los llamadores todavía quieren el mismo comportamiento.** Sacarlo solo crea duplicación. Déjalo dentro, o si ya se copió fuera, usa [Mover sentencias a la función](../mover-sentencias-a-la-función/).
- **Cuando las sentencias imponen un invariante.** Si un pago siempre se tiene que aplicar a su factura al guardarse, sacar el segundo paso hacia los llamadores deja que un llamador lo olvide. Conserva los invariantes dentro de la función.
- **Cuando hay muchos llamadores y solo uno necesita una variación.** Copiar sentencias en veinte llamadores para que uno pueda diferir es un mal intercambio. Dale a ese llamador una función aparte, o usa un parámetro pequeño y honesto.
- **Cuando la función es una API pública.** Los llamadores externos no pueden absorber las sentencias movidas. Introduce una función nueva y más acotada junto a la antigua y marca la antigua como obsoleta poco a poco.
- **Cuando la frontera está mal de una forma más grande.** Si fueras a sacar la mayor parte del cuerpo de la función, integra toda la función y vuelve a extraer siguiendo mejores líneas.

## Refactorización inversa

[Mover sentencias a la función](../mover-sentencias-a-la-función/) es la inversa exacta. Úsala cuando las sentencias copiadas en cada llamador resultan ser iguales en todas partes. Con el tiempo, un código a menudo mueve comportamiento hacia dentro y hacia fuera de una función conforme los llamadores convergen y divergen; las dos direcciones son sanas siempre que cada movimiento refleje cómo usan hoy la función los llamadores.

## Patrones relacionados

- [Mover sentencias a la función](../mover-sentencias-a-la-función/): la inversa, para consolidar código que cada llamador repite.
- [Extraer función](../extraer-función/): extrae la parte de la función que sigue compartida durante la mecánica.
- [Integrar función](../integrar-función/): integra la función original en sus llamadores; también es la mejor herramienta cuando toda la frontera está mal.
- [Deslizar sentencias](../deslizar-sentencias/): mueve las sentencias al borde de la función antes de que salgan.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): le da a la función acotada su nombre final.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): atiende el problema que esta refactorización previene cuando los llamadores empiezan a necesitar comportamientos distintos.
- [Cambio divergente](../cambio-divergente/): una función que cambia por razones sin relación a menudo tiene una parte que pertenece a sus llamadores.
- [Separar consulta de modificador](../separar-consulta-de-modificador/): un movimiento relacionado que saca los efectos secundarios de una función para que su trabajo principal quede claro.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Move Statements to Callers aparece en el capítulo sobre mover características, junto a su inversa. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Move Statements to Callers», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/moveStatementsToCallers.html>
- Martin Fowler, «Changes for the 2nd Edition of Refactoring», martinfowler.com. Lista las refactorizaciones que fueron nuevas en la segunda edición. <https://martinfowler.com/articles/refactoring-2nd-changes.html>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3 argumenta en contra de los argumentos bandera y a favor de las funciones sin efectos secundarios escondidos.
- John Ousterhout, *A Philosophy of Software Design*, Yaknyam Press, 2018. Una discusión de dónde trazar las fronteras de módulos y funciones, y de cuándo el código de propósito general debería dejar los casos especiales a sus llamadores.
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Principios como las consecuencias locales y la minimización de la repetición que guían dónde debería vivir el comportamiento.
- Wikipedia, «Side effect (computer science)». <https://en.wikipedia.org/wiki/Side_effect_(computer_science)>
