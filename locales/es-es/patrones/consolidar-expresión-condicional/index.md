---
title: Consolidar expresión condicional
slug: consolidar-expresión-condicional
category: refactorings
kind: refactoring
summary: Cuando una serie de verificaciones separadas llevan todas al mismo resultado, combínalas en una sola condición y dale un nombre.
aliases:
  - Consolidate Conditional Expression
tags:
  - refactoring
  - conditionals
  - readability
  - boolean-logic
related:
  - descomponer-condicional
  - reemplazar-condicional-anidado-con-cláusulas-de-guarda
  - extraer-función
  - separar-consulta-de-modificador
  - código-duplicado
  - complejidad-condicional
  - código-en-flecha
---
# Consolidar expresión condicional

## Resumen

Consolidar expresión condicional toma varias verificaciones condicionales que están escritas por separado pero producen el mismo resultado, las combina en una sola condición con `||` o `&&`, y después normalmente extrae esa condición a una función con un buen nombre. Cuatro sentencias `if` que devuelven cero cada una se convierten en un solo `if (isIneligibleForRefund(booking)) return 0;`. El código entonces enuncia una regla («las reservas no elegibles no reciben nada») en lugar de cuatro verificaciones aparentemente sin relación. Es parte del capítulo sobre simplificar la lógica condicional de *Refactoring* de Martin Fowler.

## Motivación

El código a menudo crece una verificación a la vez. Una función de reembolsos empieza con «no hay reembolso para tarifas no reembolsables». Un mes después alguien añade «no hay reembolso después de la salida». Después «no hay reembolso si ya se reembolsó», y después «no hay reembolso para reservas marcadas para revisión de fraude». Cada verificación la escribió una persona distinta para un ticket distinto, así que cada una está en su propio `if` con su propio `return 0`. El resultado es correcto, pero confunde a quien lee de dos formas.

Primero, esconde que las verificaciones son una sola regla. Quien lee ve cuatro decisiones separadas y tiene que darse cuenta de que todas hacen exactamente lo mismo. Segundo, hace que las verificaciones parezcan independientes, como si el orden pudiera importar o como si cada una pudiera desarrollar su propia gestión especial más adelante. Combinarlas dice con claridad: todas estas son razones para el mismo resultado, y el resultado es lo importante.

Consolidar también prepara [Extraer función](../extraer-función/), que es de donde sale la mayor parte del valor. En cuanto las verificaciones son una sola expresión, le puedes dar a esa expresión un nombre que explique por qué van juntas, como `isIneligibleForRefund`. El nombre convierte una lista de condiciones en un enunciado de política, que es exactamente lo que [Descomponer condicional](../descomponer-condicional/) hace para una sola condición.

La refactorización tiene dos formas, y corresponden a los dos operadores booleanos:

- **Una secuencia de verificaciones con el mismo resultado** se combina con `||` (o lógico). Si cualquiera es verdadera, sigue el resultado.
- **Las verificaciones anidadas** se combinan con `&&` (y lógico). `if (a) { if (b) { ... } }` sin nada más en el bloque exterior es lo mismo que `if (a && b) { ... }`.

Como JavaScript y TypeScript usan [evaluación de cortocircuito](https://en.wikipedia.org/wiki/Short-circuit_evaluation), la expresión combinada evalúa las condiciones en el mismo orden que las sentencias originales y se detiene en la primera que decide el resultado. Eso conserva el comportamiento de las condiciones que protegen a las posteriores, como una verificación de null antes de acceder a una propiedad.

Señales típicas:

- Varias sentencias `if` consecutivas que devuelven, lanzan o asignan el mismo valor.
- Sentencias `if` anidadas donde el bloque exterior no contiene nada más que el `if` interior.
- Un comentario encima de un grupo de verificaciones, como «razones por las que no podemos reembolsar», que las describe como una sola cosa.
- [Código duplicado](../código-duplicado/) en forma del mismo retorno anticipado repetido tres o cuatro veces.

## Mecánica

1. **Asegúrate de que ninguna de las condiciones tenga efectos secundarios.** Una condición que escribe en un log, incrementa un contador o modifica estado cambia de significado al combinarse, porque el cortocircuito puede saltársela. Si alguna lo hace, aplica primero [Separar consulta de modificador](../separar-consulta-de-modificador/), para que cada condición sea una consulta pura.
2. **Toma dos de las sentencias condicionales y combina sus condiciones con un operador lógico.** Las verificaciones en secuencia se combinan con `||`; las anidadas, con `&&`. Conserva el orden original.
3. **Ejecuta las pruebas.**
4. **Repite** con las condiciones restantes hasta que quede una sola condicional.
5. **Considera aplicar [Extraer función](../extraer-función/) a la condición resultante,** y ponle el nombre de lo que las condiciones significan juntas.
6. **Ejecuta las pruebas y haz commit.**

Algunos consejos prácticos. Las expresiones que mezclan `&&` y `||` deberían llevar paréntesis aunque la precedencia de operadores los haga innecesarios; quienes leen no deberían tener que recordar la tabla de precedencia. Si una condición combinada se lee como una doble negación, las [leyes de De Morgan](https://en.wikipedia.org/wiki/De_Morgan%27s_laws) te dejan invertirla: `!(a || b)` es `!a && !b`. Y si las condiciones son muchas, un array de predicados con nombre con `.some()` o `.every()` puede ser más claro que una sola expresión muy larga.

## Ejemplo

El servicio de reservas de una aerolínea calcula cuánto reembolsar cuando un pasajero cancela. Con el tiempo se han acumulado varias reglas para cuando el reembolso es cero.

```typescript
type FareClass = "basic" | "standard" | "flexible";

interface Booking {
  reference: string;
  fareClass: FareClass;
  departure: Date;
  paidCents: number;
  refundedCents: number;
  fraudHold: boolean;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (booking.fareClass === "basic") return 0;
  if (canceledAt >= booking.departure) return 0;
  if (booking.refundedCents >= booking.paidCents) return 0;
  if (booking.fraudHold) return 0;

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**Paso 1: revisa los efectos secundarios.** Las cuatro condiciones leen campos y comparan valores. Ninguna modifica nada, así que combinarlas es seguro.

**Pasos 2 a 4: combina las condiciones.** Las verificaciones están en secuencia y comparten un resultado, así que se unen con `||`, en el mismo orden.

```typescript
export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  ) {
    return 0;
  }

  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  const rate = booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
  return Math.round((booking.paidCents - booking.refundedCents) * rate);
}
```

**Paso 5: extrae la condición y nómbrala.** La condición combinada es la definición de la aerolínea de una reserva no elegible. Eso merece un nombre, y bien puede necesitarse en otro sitio: la pantalla de «Cancelar reserva» puede usar el mismo predicado para decirle al pasajero desde el principio que no aplica ningún reembolso.

```typescript
export function isIneligibleForRefund(booking: Booking, canceledAt: Date): boolean {
  return (
    booking.fareClass === "basic" ||
    canceledAt >= booking.departure ||
    booking.refundedCents >= booking.paidCents ||
    booking.fraudHold
  );
}

function refundRate(booking: Booking, canceledAt: Date): number {
  const hoursBeforeDeparture = (booking.departure.getTime() - canceledAt.getTime()) / 3_600_000;
  return booking.fareClass === "flexible" || hoursBeforeDeparture >= 72 ? 1 : 0.5;
}

export function refundAmount(booking: Booking, canceledAt: Date): number {
  if (isIneligibleForRefund(booking, canceledAt)) return 0;
  return Math.round((booking.paidCents - booking.refundedCents) * refundRate(booking, canceledAt));
}

// Usage
const booking: Booking = {
  reference: "QX7P2L",
  fareClass: "standard",
  departure: new Date("2026-09-20T08:15:00Z"),
  paidCents: 42_000,
  refundedCents: 0,
  fraudHold: false,
};

console.log(refundAmount(booking, new Date("2026-09-10T12:00:00Z"))); // 42000 (more than 72 hours out)
console.log(refundAmount(booking, new Date("2026-09-19T12:00:00Z"))); // 21000 (inside 72 hours)
console.log(refundAmount({ ...booking, fareClass: "basic" }, new Date("2026-09-10T12:00:00Z"))); // 0
```

El cálculo del reembolso ahora se lee en dos pasos: descarta las reservas no elegibles, y después aplica la tasa. Extraer `refundRate` fue [Descomponer condicional](../descomponer-condicional/) aplicada de paso a la segunda condición.

### La forma anidada

La forma con `&&` aparece cuando un `if` existe solo para contener otro `if`. Este es un programa de fidelización que otorga un pase a la sala VIP:

```typescript
interface Member {
  tier: "silver" | "gold" | "platinum";
  suspended: boolean;
}

function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  if (member.tier !== "silver") {
    if (!member.suspended) {
      if (isInternational) {
        return true;
      }
    }
  }
  return false;
}
```

Tres niveles de anidamiento, sin ramas `else`, y nada en los bloques exteriores además del `if` interior. Es una sola condición escrita como tres:

```typescript
function grantsLoungePass(member: Member, isInternational: boolean): boolean {
  return member.tier !== "silver" && !member.suspended && isInternational;
}
```

Si algún bloque exterior hubiera contenido otras sentencias, o un `else`, la combinación ya no sería equivalente. Esa es la situación para [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/).

## Cuándo usarlo

- **Cuando varias verificaciones llevan exactamente al mismo resultado** y juntas expresan una sola regla, como todas las razones por las que se rechaza una solicitud o una cantidad es cero.
- **Cuando las sentencias `if` anidadas no tienen otro código en los bloques exteriores** ni ramas `else`.
- **Cuando una condición combinada y con nombre sería útil en otro sitio,** por ejemplo para deshabilitar un botón o mostrar un mensaje antes de que la persona usuaria intente la acción.
- **Cuando estás a punto de añadir una verificación más del mismo tipo.** Consolidar primero significa que la verificación nueva entra en una regla con nombre en lugar de convertirse en un quinto `if` disperso.
- **Después de que [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/)** produjo varias cláusulas de guarda con resultados idénticos.

## Cuándo no usarlo

- **Cuando las verificaciones son de verdad razones independientes que hoy comparten un resultado por casualidad.** Si «no hay reembolso para tarifas básicas» y «no hay reembolso con retención por fraude» probablemente van a divergir (una pronto podría devolver un crédito parcial, la otra un error), combinarlas acopla reglas que habrá que volver a separar. Fowler también lo señala: la refactorización afirma que las verificaciones son una sola cosa, así que úsala solo cuando lo sean.
- **Cuando cada verificación necesita un mensaje o un error distinto.** Si el llamador necesita saber por qué el reembolso es cero, las verificaciones separadas que devuelven o lanzan algo específico cada una son la estructura correcta. La validación que le notifica cada fallo a una persona usuaria es el ejemplo clásico.
- **Cuando una condición tiene efectos secundarios que no puedes separar,** como una verificación que también registra un evento de auditoría. El cortocircuito se saltaría el efecto secundario en las condiciones posteriores.
- **Cuando la expresión combinada resulta más difícil de leer que las verificaciones separadas.** Diez condiciones unidas con `||` que mezclan asuntos distintos no son una mejora. Agrúpalas primero en dos o tres predicados con nombre, y después combina esos.
- **Cuando el bloque exterior de una condicional anidada hace otro trabajo.** Fusionarlo con la condición interior usando `&&` cambiaría el comportamiento.

## Refactorización inversa

Fowler no nombra una inversa. En la práctica, dividir una condición combinada de vuelta en verificaciones separadas es lo que haces cuando las razones empiezan a necesitar resultados distintos, lo que es trabajo ordinario de funcionalidades más que una refactorización del catálogo.

## Patrones relacionados

- [Descomponer condicional](../descomponer-condicional/): nombra una sola condición compleja y sus ramas; a menudo se aplica justo después de consolidar.
- [Reemplazar condicional anidado con cláusulas de guarda](../reemplazar-condicional-anidado-con-cláusulas-de-guarda/): aplana el anidamiento donde los bloques exteriores hacen trabajo real; sus cláusulas de guarda son candidatas frecuentes para consolidar.
- [Extraer función](../extraer-función/): el paso que convierte la condición combinada en una regla con nombre.
- [Separar consulta de modificador](../separar-consulta-de-modificador/): quita los efectos secundarios de las condiciones para que se puedan combinar con seguridad.
- [Código duplicado](../código-duplicado/): los retornos anticipados idénticos repetidos son una forma pequeña de duplicación.
- [Complejidad condicional](../complejidad-condicional/): el olor más amplio de la lógica de decisión enredada.
- [Código en flecha](../código-en-flecha/): la forma profundamente anidada que la variante con `&&` de esta refactorización puede aplanar.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Capítulo 10, «Simplifying Conditional Logic». <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Consolidate Conditional Expression», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/consolidateConditionalExpression.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original, junto a la ya retirada Consolidate Duplicate Conditional Fragments.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 19, «General Control Issues», sobre cómo simplificar las expresiones booleanas.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Sobre encapsular las condicionales detrás de nombres descriptivos.
- Wikipedia, «Short-circuit evaluation». <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
- Wikipedia, «De Morgan's laws». <https://en.wikipedia.org/wiki/De_Morgan%27s_laws>
- MDN Web Docs, «Logical OR (||)». <https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Operators/Logical_OR>
