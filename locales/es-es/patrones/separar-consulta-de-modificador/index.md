---
title: Separar consulta de modificador
slug: separar-consulta-de-modificador
category: refactorings
kind: refactoring
summary: Divide una función que devuelve un valor y además cambia el estado en una consulta sin efectos secundarios y un modificador aparte, para que los llamadores puedan preguntar sin actuar por accidente.
aliases:
  - Separate Query from Modifier
tags:
  - refactoring
  - api-design
  - side-effects
  - functions
related:
  - separación-de-comandos-y-consultas
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - extraer-función
  - función-pura
  - cambiar-declaración-de-función
  - eliminar-argumento-bandera
  - principio-de-la-mínima-sorpresa
---
# Separar consulta de modificador

## Resumen

Separar consulta de modificador toma una función que hace dos cosas a la vez, contestar una pregunta y cambiar algo, y la divide en dos: una consulta que devuelve la respuesta y no tiene [efectos secundarios](https://en.wikipedia.org/wiki/Side_effect_(computer_science)) observables, y un modificador que hace el cambio. Los llamadores que solo quieren la respuesta llaman a la consulta y dejan de preocuparse. Es la refactorización que pone el código de acuerdo con el principio de [Separación de comandos y consultas](../separación-de-comandos-y-consultas/) de Bertrand Meyer, y aparece en el capítulo «Refactoring APIs» de *Refactoring* de Martin Fowler.

## Motivación

Una función que devuelve un valor parece una pregunta. Quienes desarrollan llaman a las preguntas con libertad: en un panel, en una sentencia de log, en una aserción de prueba, dos veces seguidas porque es cómodo. Cuando la pregunta además hace algo (envía un correo, incrementa un contador, consume un elemento de una cola), esas llamadas inocentes se convierten en bugs.

La regla práctica de Fowler es que cualquier función que devuelve un valor no debería tener efectos secundarios observables. «Observables» importa. Guardar en caché un resultado calculado, escribir logs para depurar o inicializar un campo de forma perezosa no son cosas que los llamadores observen de una forma que les importe. Enviar un correo de recordatorio, escribir una fila o cambiar lo que devuelve la siguiente llamada sí lo son.

En cuanto una función es una consulta pura, muchas cosas resultan más fáciles:

- Puedes llamarla tantas veces como quieras, desde cualquier lugar, en cualquier orden.
- Puedes mover llamadas, guardar resultados en caché o borrar una llamada cuyo resultado no se usa, todo sin cambiar el comportamiento.
- Puedes probarla con entradas y salidas simples, sin mocks para el servicio de correo.
- Quienes leen pueden confiar en el nombre. Un `totalOverdue()` que envía correos viola el [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/).

El lado del modificador también se aclara. Una función que no devuelve nada anuncia «estoy aquí para cambiar algo», y quienes revisan ven sus llamadas con eso en mente.

Esta refactorización trata de funciones individuales. La [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) (CQRS) es una idea distinta y mucho más grande que aplica la misma división a modelos y almacenes de datos completos, con modelos de lectura y de escritura separados. Puedes aplicar Separar consulta de modificador cien veces en un código que no tiene nada que ver con CQRS.

## Mecánica

Estos son los pasos de Fowler. Prueba después de cada uno.

1. **Copia la función y ponle a la copia nombre de consulta.** Fíjate en lo que devuelve la función. Si devuelve un total, llama a la copia `totalOverdueCents`; si devuelve la primera coincidencia, llámala `findFirstMiscreant`. Un nombre que se lee como un sustantivo o una pregunta es buena señal.
2. **Quita cada efecto secundario de la nueva función de consulta.**
3. **Ejecuta las verificaciones estáticas** (en TypeScript, el compilador y el linter).
4. **Encuentra cada llamada a la función original.** Si la llamada usa el valor de retorno, reemplázala con una llamada a la consulta, y después inserta una llamada a la función original en la línea siguiente. Prueba después de cada llamada.
5. **Quita el valor de retorno de la función original.** Cambia su tipo de retorno a `void` y borra las expresiones `return`. Aplica [Cambiar declaración de función](../cambiar-declaración-de-función/) si además la renombras para que se lea como un comando.
6. **Prueba.**
7. **Ordena la duplicación.** El modificador a menudo repite la lógica de búsqueda de la consulta. Haz que el modificador llame a la consulta, o extrae la parte compartida con [Extraer función](../extraer-función/).

El paso 4 es donde descubres cuántos llamadores solo querían la respuesta. A menudo varias de las llamadas al modificador recién insertadas resultan no deseadas, y borrarlas corrige bugs que nadie había diagnosticado.

## Ejemplo

**Antes.** Un módulo de facturación tiene una función que encuentra las facturas vencidas, le envía un recordatorio a cada cliente y devuelve el importe vencido total.

```typescript
interface Invoice {
  id: string;
  customerEmail: string;
  amountCents: number;
  dueDate: Date;
  paid: boolean;
  lastReminderAt?: Date;
}

interface Mailer {
  send(to: string, subject: string, body: string): Promise<void>;
}

export async function checkOverdueInvoices(
  invoices: Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<number> {
  let total = 0;
  for (const inv of invoices) {
    if (!inv.paid && inv.dueDate < now) {
      total += inv.amountCents;
      await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
      inv.lastReminderAt = now;
    }
  }
  return total;
}
```

El trabajo nocturno la llama para enviar recordatorios y registrar el total. Después el equipo del panel de finanzas necesitó el total vencido, encontró esta función y la llamó en cada carga de página. Los clientes empezaron a recibir un recordatorio cada vez que alguien de finanzas refrescaba el panel.

**Pasos 1 a 3: una consulta pura.** Copia, renombra, quita los efectos secundarios. Ya no necesita el servicio de correo, es síncrona y recibe una entrada `readonly` para hacer explícita la promesa.

```typescript
export function overdueInvoices(invoices: readonly Invoice[], now: Date): Invoice[] {
  return invoices.filter((inv) => !inv.paid && inv.dueDate < now);
}

export function totalOverdueCents(invoices: readonly Invoice[], now: Date): number {
  return overdueInvoices(invoices, now).reduce((sum, inv) => sum + inv.amountCents, 0);
}
```

Separar `overdueInvoices` anticipa el paso 7: el modificador necesita la misma selección.

**Paso 4: actualiza los llamadores.** Los dos llamadores cargan las facturas a través de un repositorio y registran a través de un logger, declarados aquí para que los fragmentos pasen la verificación de tipos:

```typescript
interface InvoiceRepository {
  openInvoices(): Promise<Invoice[]>;
  recordReminder(invoiceId: string, at: Date): Promise<void>;
}
declare const invoiceRepo: InvoiceRepository;
declare const mailer: Mailer;
declare const logger: { info(message: string): void };
```

El panel solo quiere el número:

```typescript
// Dashboard: before, this sent emails on every refresh.
const overdue = totalOverdueCents(await invoiceRepo.openInvoices(), new Date());
```

El trabajo nocturno quiere las dos cosas, así que recibe la consulta y después la original:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
const total = totalOverdueCents(invoices, now);
await checkOverdueInvoices(invoices, mailer, now);
logger.info(`Overdue total: ${(total / 100).toFixed(2)}`);
```

**Pasos 5 a 7: un modificador puro.** Quita el valor de retorno, renómbralo para que se lea como un comando y reutiliza la consulta para la selección.

```typescript
export async function sendOverdueReminders(
  invoices: readonly Invoice[],
  mailer: Mailer,
  now: Date,
): Promise<void> {
  for (const inv of overdueInvoices(invoices, now)) {
    await mailer.send(inv.customerEmail, `Invoice ${inv.id} is overdue`, "Please pay at your earliest convenience.");
    await invoiceRepo.recordReminder(inv.id, now);
  }
}
```

**Después.** El trabajo nocturno ahora se lee como dos sentencias con dos propósitos claros:

```typescript
const now = new Date();
const invoices = await invoiceRepo.openInvoices();
await sendOverdueReminders(invoices, mailer, now);
logger.info(`Overdue total: ${(totalOverdueCents(invoices, now) / 100).toFixed(2)}`);
```

Puedes hacer pruebas unitarias de `totalOverdueCents` con un array literal y una fecha fija. Puedes probar `sendOverdueReminders` con un servicio de correo falso y verificar exactamente qué correos salieron. Y nadie puede enviar correos por hacer una pregunta. Como extra, el modificador persiste el recordatorio a través del repositorio en lugar de mutar el objeto de entrada, lo que quita un segundo efecto secundario escondido.

## Cuándo usarlo

- **Cuando una función devuelve un valor y además cambia un estado que los llamadores pueden observar.** Esa combinación es el objetivo de esta refactorización.
- **Cuando los llamadores llaman a una función solo por su valor de retorno.** Si algunas llamadas ignoran el efecto secundario, o peor, no saben de él, sepáralos.
- **Cuando una prueba necesita mocks solo para verificar un cálculo.** Sacar el cálculo a una consulta te deja probarlo sin la maquinaria de los efectos secundarios.
- **Cuando la misma función se llama dos veces seguidas «por si acaso».** Las llamadas repetidas solo son inofensivas para las consultas; asegúrate de que sea una.
- **Cuando quieres guardar en caché o memoizar un resultado.** Solo puedes guardar en caché lo que no tiene efectos secundarios.

## Cuándo no usarlo

- **Cuando la combinación tiene que ser atómica.** `Array.prototype.pop`, `Map.prototype.delete` devolviendo un booleano, un `UPDATE ... RETURNING` de SQL o el «toma el siguiente trabajo» de una cola combinan lectura y escritura a propósito. Dividirlas crea una [condición de carrera](https://en.wikipedia.org/wiki/Race_condition) de verificar y después actuar: dos workers consultan que «el siguiente trabajo es el 42», y después los dos lo reclaman. Conserva la operación combinada, ponle nombre de comando (`claimNextJob`) y documenta que devuelve lo que cambió.
- **Cuando el valor de retorno describe el efecto.** Un modificador que devuelve el ID de la entidad creada, el número de filas actualizadas o un indicador de éxito está informando sobre el cambio, no contestando una pregunta independiente. Fowler lo acepta; la forma estricta del principio de Meyer no, pero la mayoría de los códigos lo encuentran pragmático.
- **Cuando el efecto secundario no es observable.** La inicialización perezosa, la memoización, los contadores de métricas y los logs de depuración no cambian lo que ven los llamadores. Déjalos dentro de la consulta.
- **Cuando dividir duplica una operación cara.** Si la consulta y el modificador recorren cada uno un millón de registros, el trabajo nocturno ahora recorre dos veces. Pásale el resultado de la consulta al modificador, como hace el ejemplo con `invoices`, o mantenlos combinados en ese único camino crítico.
- **Cuando la interfaz fluida es el punto.** Los builders y las APIs encadenadas devuelven `this` desde los modificadores. Ese retorno es para encadenar, no una consulta, y está bien.

## Patrones relacionados

- [Separación de comandos y consultas](../separación-de-comandos-y-consultas/): el principio; esta refactorización es cómo lo aplicas al código existente.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): un patrón arquitectónico que divide modelos completos de lectura y escritura, mucho más allá de una sola función.
- [Función pura](../función-pura/): la consulta que extraes a menudo es pura, o casi.
- [Extraer función](../extraer-función/): se usa para compartir la lógica de selección entre la consulta nueva y el modificador.
- [Cambiar declaración de función](../cambiar-declaración-de-función/): renombra el modificador para que su nombre se lea como un comando.
- [Eliminar argumento bandera](../eliminar-argumento-bandera/): otra refactorización de APIs que divide una función en dos con propósitos más claros.
- [Principio de la mínima sorpresa](../principio-de-la-mínima-sorpresa/): una consulta con efectos escondidos es la definición de sorprendente.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 11, «Refactoring APIs», abre con Separate Query from Modifier. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Separate Query from Modifier», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/separateQueryFromModifier.html>
- Martin Fowler, «CommandQuerySeparation», martinfowler.com, 2005. Una discusión corta del principio y de las excepciones que Fowler acepta, como el pop de una pila. <https://martinfowler.com/bliki/CommandQuerySeparation.html>
- Bertrand Meyer, *Object-Oriented Software Construction*, 2.ª edición, Prentice Hall, 1997. El origen del principio de separación de comandos y consultas.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición, Addison-Wesley, 1999. La entrada original con el mismo nombre.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. El capítulo 3, «Functions», habla de los efectos secundarios y de la separación de comandos y consultas.
- Greg Young, «CQRS Documents», 2010, y Martin Fowler, «CQRS», martinfowler.com, 2011, sobre el patrón arquitectónico que comparte el nombre. <https://martinfowler.com/bliki/CQRS.html>
- Wikipedia, «Command-query separation». <https://en.wikipedia.org/wiki/Command%E2%80%93query_separation>
