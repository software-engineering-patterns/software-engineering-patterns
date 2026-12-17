---
title: Reemplazar literal mágico
slug: reemplazar-literal-mágico
category: refactorings
kind: refactoring
summary: Dale nombre a un número o una cadena sin explicación en el código reemplazándolo con una constante con buen nombre (o un conjunto tipado de constantes), para que quienes leen vean lo que significa y los cambios ocurran en un solo lugar.
aliases:
  - Reemplazar número mágico con constante simbólica
  - Reemplazar número mágico
  - Replace Magic Literal
  - Replace Magic Number with Symbolic Constant
  - Replace Magic Number
tags:
  - refactoring
  - readability
  - constants
  - naming
related:
  - número-mágico
  - extraer-variable
  - reemplazar-primitivo-con-objeto
  - obsesión-por-los-primitivos
  - código-duplicado
  - integrar-variable
  - renombrar-variable
  - cirugía-de-escopeta
---
# Reemplazar literal mágico

## Resumen

Reemplazar literal mágico toma un valor literal del código cuyo significado no es obvio, como `14`, `0.0725` o `"PD"`, y lo reemplaza con una [constante](https://en.wikipedia.org/wiki/Constant_(computer_programming)) con nombre que dice para qué sirve el valor. En la primera edición de *Refactoring* de Martin Fowler el movimiento se llamaba Replace Magic Number with Symbolic Constant (reemplazar número mágico con constante simbólica); la segunda edición le cambió el nombre a Replace Magic Literal porque las cadenas, las fechas y los códigos de estado causan los mismos problemas que los números. Es la cura estándar del olor [Número mágico](../número-mágico/), y una de las refactorizaciones más baratas que puedes hacer.

## Motivación

Un [número mágico](https://en.wikipedia.org/wiki/Magic_number_(programming)) es un literal que carga un significado que el código no declara. Cuando lees `if (daysOverdue > 14)`, conoces la comparación pero no la regla. ¿14 es el periodo de gracia de una factura atrasada? ¿La duración de una prueba? ¿Un límite legal que difiere según el país? Quien lo escribió lo sabía; quien lee tiene que adivinar, preguntar o buscar en el historial de commits.

Nombrar el valor corrige tres problemas a la vez:

- **Declara la intención.** `daysOverdue > PAYMENT_GRACE_PERIOD_DAYS` se lee como una regla de negocio. Quien lee ya no tiene que deducir el significado a partir de un número a secas.
- **Quita la duplicación escondida.** El mismo 14 suele aparecer en varios lugares: el trabajo de recobro, el correo de recordatorio, la página de estado de la cuenta. Cuando el negocio cambia el periodo de gracia a 10 días, cambias una línea en lugar de cazar cada 14 en el código y decidir cuáles son el periodo de gracia y cuáles son otra cosa. Los literales dispersos son una forma silenciosa de [Código duplicado](../código-duplicado/), y cambiarlos es un caso clásico de [Cirugía de escopeta](../cirugía-de-escopeta/).
- **Separa valores iguales que significan cosas distintas.** Dos literales con el mismo valor pero significados distintos son el caso peligroso. Si el periodo de gracia y el «número de días para conservar una factura en borrador» son hoy los dos 14, un buscar y reemplazar global va a romper uno de ellos mañana. Dos constantes con nombre y el mismo valor mantienen separados los significados.

Las cadenas merecen la misma atención que los números. Los códigos de estado como `"PD"` y `"ACT"`, los nombres de encabezados, los tipos de evento y las claves de feature flags son todos literales mágicos. Un error de dedo en uno (`"past_due"` contra `"pastDue"`) compila bien y falla en silencio en tiempo de ejecución. En TypeScript, reemplazar esas cadenas con un objeto constante y un tipo unión de literales convierte el error de dedo en un error de compilación, lo que es una ganancia más grande que la legibilidad sola.

No todo literal es mágico. `0` como inicio de una suma, `1` como incremento, `100` en un cálculo de porcentaje y `24 * 60 * 60 * 1000` escrito como expresión suelen ser claros en contexto. El propio consejo de Fowler en la segunda edición es aplicar esta refactorización cuando el significado del literal no es obvio, y dejar en paz los valores bien conocidos. Una constante llamada `ONE` o `ZERO` no añade nada.

## Mecánica

1. **Encuentra un literal cuyo significado no sea obvio.** Lee el código de alrededor y decide qué representa el valor en el dominio. Si no lo puedes decir en unas cuantas palabras, pregunta antes de nombrarlo: un nombre equivocado es peor que un número a secas.
2. **Declara una constante con un nombre que diga el significado, no el valor.** `PAYMENT_GRACE_PERIOD_DAYS = 14`, nunca `FOURTEEN = 14`. Incluye la unidad en el nombre o en el tipo cuando la unidad sea ambigua (días, céntimos, milisegundos, porcentaje).
3. **Elige dónde vive la constante.** Ponla junto al código dueño de la regla: alcance de módulo en el archivo que la usa, un módulo del dominio cuando varios módulos la comparten, o configuración cuando el valor de verdad varía entre entornos. Expórtala solo si otro módulo la necesita.
4. **Reemplaza cada aparición que tenga el mismo significado.** Busca el literal e inspecciona cada resultado. Reemplaza solo los que significan lo mismo; deja los demás en paz o dales sus propias constantes.
5. **Compila y ejecuta las pruebas** después de cada reemplazo o pequeño grupo de reemplazos.
6. **Para una familia de literales de cadena relacionados, introduce un conjunto tipado.** En TypeScript, un objeto declarado `as const` más un tipo unión derivado (o una unión de cadenas por sí sola) te da autocompletado y verificación en tiempo de compilación para los códigos de estado y los nombres de eventos.
7. **Considera un movimiento más fuerte.** Si el literal viaja con comportamiento (formateo, validación, conversión entre unidades), una constante es solo el primer paso. Sigue con [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/).

## Ejemplo

Un servicio de cobro de suscripciones decide qué hacer con las facturas no pagadas. Las reglas son correctas, y las personas que las escribieron ya se fueron.

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: string;
}

export function assessInvoice(invoice: Invoice, now: Date): { status: string; feeCents: number } {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);

  if (invoice.status === "PD" || daysOverdue <= 14) {
    return { status: invoice.status, feeCents: 0 };
  }
  if (daysOverdue > 60) {
    return { status: "SUSP", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
  }
  return { status: "OVD", feeCents: Math.min(Math.round(invoice.amountCents * 0.015), 5_000) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const daysOverdue = Math.floor((now.getTime() - invoice.dueDate.getTime()) / 86_400_000);
  return invoice.status === "OVD" && daysOverdue % 7 === 0 && daysOverdue <= 60;
}
```

Cuenta las preguntas que tiene alguien que lo lee por primera vez. ¿Qué es 86 400 000? ¿Qué significan `"PD"`, `"SUSP"` y `"OVD"`, y qué otros valores puede tener `status`? ¿0,015 es una tasa de recargo por atraso, un impuesto o un cargo del procesador? ¿5000 céntimos es un tope del recargo, y es la misma regla en las dos ramas? ¿El 60 de `shouldSendReminder` es el mismo 60 que el de `assessInvoice`, de modo que cambiar uno exige cambiar el otro?

**Paso 1: nombra los números según su significado.** Cada constante va a nivel de módulo, con la unidad en el nombre.

```typescript
const MS_PER_DAY = 24 * 60 * 60 * 1000;

const PAYMENT_GRACE_PERIOD_DAYS = 14;
const SUSPENSION_THRESHOLD_DAYS = 60;
const REMINDER_INTERVAL_DAYS = 7;

const LATE_FEE_RATE = 0.015; // 1.5% of the invoice amount
const LATE_FEE_CAP_CENTS = 5_000;
```

`MS_PER_DAY` está escrito como expresión a propósito: la aritmética se explica sola, y el nombre explica por qué la necesitas. El umbral de suspensión y el límite de los recordatorios resultaron ser la misma regla (dejar de recordar en cuanto la cuenta se suspende), así que los dos usos ahora comparten una constante. Si hubieran sido reglas distintas que casualmente compartían el valor 60, tendrían dos constantes.

**Paso 2: reemplaza las cadenas de estado con un conjunto tipado.** Aquí es donde TypeScript te recompensa. El tipo `string` a secas dejaba pasar cualquier valor; una unión de literales no.

```typescript
export const InvoiceStatus = {
  Open: "OPEN",
  Paid: "PD",
  Overdue: "OVD",
  Suspended: "SUSP",
} as const;

export type InvoiceStatus = (typeof InvoiceStatus)[keyof typeof InvoiceStatus];
```

Los valores guardados (`"PD"`, `"OVD"`) siguen iguales, porque probablemente una columna de base de datos o una API externa depende de ellos. Solo el código gana nombres. Un objeto `const` con una unión derivada es una alternativa común a un [enum](https://www.typescriptlang.org/docs/handbook/enums.html) de TypeScript: no tiene semántica extra en tiempo de ejecución, funciona con `isolatedModules` y con las herramientas que solo quitan los tipos, y el tipo unión rechaza los errores tipográficos en tiempo de compilación.

**Después.** Las reglas ahora se leen como reglas.

```typescript
interface Invoice {
  id: string;
  accountId: string;
  amountCents: number;
  dueDate: Date;
  status: InvoiceStatus;
}

function daysOverdue(invoice: Invoice, now: Date): number {
  return Math.floor((now.getTime() - invoice.dueDate.getTime()) / MS_PER_DAY);
}

function lateFeeCents(invoice: Invoice): number {
  return Math.min(Math.round(invoice.amountCents * LATE_FEE_RATE), LATE_FEE_CAP_CENTS);
}

export function assessInvoice(
  invoice: Invoice,
  now: Date,
): { status: InvoiceStatus; feeCents: number } {
  const overdue = daysOverdue(invoice, now);

  if (invoice.status === InvoiceStatus.Paid || overdue <= PAYMENT_GRACE_PERIOD_DAYS) {
    return { status: invoice.status, feeCents: 0 };
  }
  const status = overdue > SUSPENSION_THRESHOLD_DAYS ? InvoiceStatus.Suspended : InvoiceStatus.Overdue;
  return { status, feeCents: lateFeeCents(invoice) };
}

export function shouldSendReminder(invoice: Invoice, now: Date): boolean {
  const overdue = daysOverdue(invoice, now);
  return (
    invoice.status === InvoiceStatus.Overdue &&
    overdue % REMINDER_INTERVAL_DAYS === 0 &&
    overdue <= SUSPENSION_THRESHOLD_DAYS
  );
}
```

Y el uso:

```typescript
const result = assessInvoice(
  {
    id: "INV-2209",
    accountId: "acct_481",
    amountCents: 129_900,
    dueDate: new Date("2026-09-01T00:00:00Z"),
    status: InvoiceStatus.Open,
  },
  new Date("2026-10-15T00:00:00Z"),
);
console.log(result); // { status: "OVD", feeCents: 1949 }

// assessInvoice({ ...invoice, status: "OVERDUE" }, now);
// Error: Type '"OVERDUE"' is not assignable to type 'InvoiceStatus'.
```

Fíjate en que la refactorización también dejó ver duplicación (la fórmula del recargo y el cálculo de días), que después quitó [Extraer función](../extraer-función/). Eso es típico: en cuanto los valores tienen nombre, la estructura a su alrededor se hace visible.

Un linter puede mantener fuera los números mágicos nuevos. La regla `no-magic-numbers` de ESLint y su extensión de typescript-eslint señalan los literales numéricos que están fuera de una lista permitida. Úsalas con una lista permitida corta (`0`, `1`, `-1`, `100`) e ignora los archivos de prueba, o la regla produce más ruido que valor.

## Cuándo usarlo

- **Cuando quien lee tiene que preguntar «¿qué es este número?».** Si entender un literal requiere un comentario, una búsqueda o una pregunta a una colega, nómbralo.
- **Cuando el mismo valor con el mismo significado aparece en más de un lugar.** Una constante convierte un cambio en varios archivos en un cambio de una línea.
- **Cuando literales iguales significan cosas distintas.** Dale a cada significado su propia constante para que cambiar una regla no pueda romper la otra.
- **Cuando un literal de cadena funciona como código o clave.** Los códigos de estado, los nombres de eventos, los nombres de roles y las claves de caché se benefician de un conjunto tipado de constantes que el compilador puede verificar.
- **Cuando una unidad es ambigua.** `timeout: 30` podría ser segundos o milisegundos. `REQUEST_TIMEOUT_MS = 30_000` no.

## Cuándo no usarlo

- **Cuando el literal se explica solo.** `items.length === 0`, `index + 1`, `percent / 100` y `Math.PI * 2` no necesitan nombres. Una constante llamada `ZERO` es ruido.
- **Cuando el único nombre que encuentras repite el valor.** `const SIXTY = 60` o `const DEFAULT_VALUE = 60` esconde el literal sin explicarlo. Averigua primero qué significa el valor.
- **En las pruebas, para datos de ejemplo.** En una prueba, `amountCents: 129_900` es más claro en línea que detrás de una constante, porque quien lee quiere ver la entrada real junto a la salida esperada. Nombra los valores de prueba solo cuando codifican una regla (el umbral alrededor del que estás probando).
- **Cuando el valor de verdad es configuración.** Un valor que difiere entre entornos o clientes pertenece a la configuración o a una base de datos, no a una constante. Una constante es el paso correcto solo para valores que cambian con una versión del código.
- **Cuando el literal necesita comportamiento, no un nombre.** Si cada uso de un código de moneda o de un porcentaje también lo formatea, lo valida o lo convierte, una constante solo cambia de lugar el problema. Usa [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/) y ver [Obsesión por los primitivos](../obsesión-por-los-primitivos/).
- **Cuando la constante viviría lejos de su único uso.** Un valor de una sola vez usado en una sola función puede ser una variable local con buen nombre (ver [Extraer variable](../extraer-variable/)) en lugar de una exportación a nivel de módulo en un archivo `constants.ts` compartido del que nadie es dueño.

Una palabra sobre ese archivo `constants.ts`: un solo módulo que guarda cada constante del sistema es un resultado común de aplicar esta refactorización de forma mecánica. Agrupa los valores por su clase (todos son constantes) en lugar de por su significado, así que acopla funcionalidades no relacionadas y no da ninguna pista de quién es dueño de cada valor. Mantén las constantes con el código cuyas reglas expresan.

## Refactorización inversa

No hay una inversa con nombre, pero integrar una constante a veces es lo correcto. Si el nombre de una constante no añade nada (`MAX_RETRIES_THREE = 3`), o si tiene un solo uso y el contexto hace obvio el valor, reemplaza la constante con su literal, igual que [Integrar variable](../integrar-variable/) quita una local que no se gana su lugar. Si el nombre de una constante solo es poco claro, [Renombrar variable](../renombrar-variable/) es el mejor movimiento.

## Patrones relacionados

- [Número mágico](../número-mágico/): el olor de código que esta refactorización quita.
- [Extraer variable](../extraer-variable/): la hermana de alcance local; nombra una expresión dentro de una función en lugar de un valor compartido en un módulo.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): el siguiente paso cuando un valor con nombre también necesita reglas de validación, formateo o aritmética.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): el olor más amplio de usar números y cadenas crudos para conceptos del dominio.
- [Código duplicado](../código-duplicado/): los literales repetidos son duplicación que una búsqueda de texto esconde.
- [Cirugía de escopeta](../cirugía-de-escopeta/): lo que se siente cambiar un valor repetido y sin nombre.
- [Integrar variable](../integrar-variable/): deshace una constante cuyo nombre no añade nada.
- [Renombrar variable](../renombrar-variable/): corrige una constante cuyo nombre repite su valor.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Contiene Replace Magic Literal, con el consejo de aplicarla solo cuando el significado del literal no es obvio. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Magic Literal», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceMagicLiteral.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La original Replace Magic Number with Symbolic Constant.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 12, «Fundamental Data Types», habla de evitar los números mágicos y las cadenas mágicas.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Incluye «Replace Magic Numbers with Named Constants» entre sus heurísticas.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer*, Addison-Wesley, 1999. El principio DRY (don't repeat yourself, no te repitas), que violan los literales dispersos.
- Documentación de ESLint, «no-magic-numbers». <https://eslint.org/docs/latest/rules/no-magic-numbers>
- Documentación de typescript-eslint, «no-magic-numbers». <https://typescript-eslint.io/rules/no-magic-numbers/>
- Manual de TypeScript, «Enums», incluida la comparación con los objetos `as const`. <https://www.typescriptlang.org/docs/handbook/enums.html>
- Wikipedia, «Magic number (programming)». <https://en.wikipedia.org/wiki/Magic_number_(programming)>
