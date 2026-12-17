---
title: Reemplazar condicional anidado con cláusulas de guarda
slug: reemplazar-condicional-anidado-con-cláusulas-de-guarda
category: refactorings
kind: refactoring
summary: Gestiona los casos inusuales con retornos anticipados al inicio de una función, para que el camino normal deje de estar enterrado bajo capas de bloques if y else anidados.
aliases:
  - Cláusulas de guarda
  - Retorno anticipado
  - Replace Nested Conditional with Guard Clauses
  - Guard Clauses
  - Early Return
tags:
  - refactoring
  - conditionals
  - readability
  - control-flow
related:
  - consolidar-expresión-condicional
  - descomponer-condicional
  - código-en-flecha
  - falla-rápido
  - introducir-caso-especial
  - reemplazar-condicional-con-polimorfismo
  - extraer-función
  - complejidad-condicional
---
# Reemplazar condicional anidado con cláusulas de guarda

## Resumen

Reemplazar condicional anidado con cláusulas de guarda toma una función cuyo camino normal está envuelto en varios niveles de `if` y `else`, y saca cada caso inusual al principio como una verificación que devuelve (o lanza una excepción) de inmediato. Cada una de esas verificaciones es una cláusula de [guarda](https://en.wikipedia.org/wiki/Guard_(computer_science)). Lo que queda debajo de las guardas es el camino principal, sin sangría y fácil de encontrar. Martin Fowler describe la refactorización en el capítulo sobre simplificar la lógica condicional de *Refactoring*, y es la cura estándar para el [Código en flecha](../código-en-flecha/) con forma de triángulo.

## Motivación

Las condicionales suelen venir en dos sabores. En el primero, las dos ramas son parte del comportamiento normal e igual de importantes: precio punta o fuera de punta, envío nacional o internacional. Un `if` con `else` expresa eso bien, porque les da el mismo peso a los dos lados. En el segundo sabor, un camino es el caso normal y los otros son condiciones inusuales: la cuenta está cerrada, la entrada está vacía, la persona usuaria no tiene permiso. Escribirlos como bloques `if` y `else` anidados les da a los casos inusuales el mismo peso visual que a la lógica principal, y entierra la lógica principal más profundo que todo.

El planteamiento de Fowler es que una cláusula de guarda dice «esto es raro, y si pasa, haz algo y sal». Es un mensaje para quien lee. Le dice que el caso existe, que se gestiona por completo justo aquí, y que puede olvidarse de él durante el resto de la función. Cada guarda reduce lo que quien lee tiene que tener en mente, en lugar de añadir un nivel más de sangría que seguir.

Hay una regla antigua, de la tradición de la [programación estructurada](https://en.wikipedia.org/wiki/Structured_programming), de que una función debería tener un punto de entrada y un punto de salida. Tenía sentido en lenguajes donde una salida anticipada podía saltarse la liberación de recursos. En TypeScript, con recolección de basura, `try`/`finally` y gestión explícita de recursos, esa preocupación casi desaparece, y la regla sobre todo produce una variable mutable `result` que atraviesa cada rama. Fowler es directo al respecto: la claridad es el principio clave, y si una función es más clara con varios puntos de salida, úsalos.

Señales típicas:

- Código que se desplaza a la derecha: tres, cuatro o cinco niveles de sangría antes de que empiece el trabajo real. Ver [Código en flecha](../código-en-flecha/).
- Un `let result` declarado al inicio, asignado en muchas ramas y devuelto una vez al final.
- Bloques `else` lejos de su `if`, de modo que no puedes saber a qué condición pertenecen sin contar llaves.
- Casos especiales (entrada null, funcionalidad deshabilitada, permiso faltante) mezclados con la lógica de negocio.
- Bugs donde una condición nueva se añadió en el nivel de anidamiento equivocado.

## Mecánica

1. **Elige la condición más externa que se debe reemplazar, y conviértela en una cláusula de guarda.** Invierte la condición si hace falta, para que la guarda verifique el caso inusual y devuelva (o lance una excepción) de inmediato. Todo lo que estaba en la rama «normal» sube un nivel.
2. **Ejecuta las pruebas.**
3. **Repite** con la siguiente condición, avanzando hacia dentro, hasta que el camino principal ya no esté anidado.
4. **Si todas las cláusulas de guarda devuelven el mismo resultado,** usa [Consolidar expresión condicional](../consolidar-expresión-condicional/) para fusionarlas.
5. **Quita la variable de resultado que ya no hace falta,** devolviendo los valores directamente desde cada guarda y desde el camino principal. Haz commit.

Invertir las condiciones es donde se cuelan los errores. `if (a && b)` invertido es `if (!a || !b)`, no `if (!a && !b)`. Deja que las pruebas los detecten, y prefiere nombres positivos para los predicados de las guardas cuando puedas: `if (!account.isOpen)` se lee mejor que `if (account.status !== "open")` dentro de una cadena de negaciones.

Las herramientas pueden ayudar. Los editores de JetBrains como WebStorm ofrecen una acción «Invert 'if' condition», y la regla `no-else-return` de ESLint marca los bloques `else` que siguen a un `return`.

## Ejemplo

Un marketplace les paga a sus vendedores una vez por semana. La función de pagos gestiona cuentas cerradas, vendedores en revisión, verificación de identidad pendiente y un umbral mínimo de pago, y desarrolló la forma anidada clásica.

```typescript
interface Seller {
  id: string;
  accountClosed: boolean;
  underReview: boolean;
  identityVerified: boolean;
  balanceCents: number;
  currency: "USD" | "EUR" | "GBP";
}

type PayoutResult =
  | { status: "paid"; amountCents: number; transferId: string }
  | { status: "skipped"; reason: string };

const MINIMUM_PAYOUT_CENTS = 2_500;

export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  let result: PayoutResult;
  if (!seller.accountClosed) {
    if (!seller.underReview) {
      if (seller.identityVerified) {
        if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
          const transferId = sendTransfer(seller, seller.balanceCents);
          result = { status: "paid", amountCents: seller.balanceCents, transferId };
        } else {
          result = { status: "skipped", reason: "below minimum" };
        }
      } else {
        result = { status: "skipped", reason: "identity not verified" };
      }
    } else {
      result = { status: "skipped", reason: "under review" };
    }
  } else {
    result = { status: "skipped", reason: "account closed" };
  }
  return result;
}
```

La línea interesante, la que mueve dinero, está en el quinto nivel de sangría. Para averiguar qué le pasa a una cuenta cerrada tienes que desplazarte hasta el final y emparejar el último `else` con el primer `if`.

**Pasos 1 a 3: convierte cada condición en una guarda, empezando por la más externa.** La primera condición, «cuenta no cerrada», se convierte en una guarda para el caso de cuenta cerrada. Su rama `else` sube al principio y devuelve.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };

  let result: PayoutResult;
  if (!seller.underReview) {
    if (seller.identityVerified) {
      if (seller.balanceCents >= MINIMUM_PAYOUT_CENTS) {
        const transferId = sendTransfer(seller, seller.balanceCents);
        result = { status: "paid", amountCents: seller.balanceCents, transferId };
      } else {
        result = { status: "skipped", reason: "below minimum" };
      }
    } else {
      result = { status: "skipped", reason: "identity not verified" };
    }
  } else {
    result = { status: "skipped", reason: "under review" };
  }
  return result;
}
```

Ejecuta las pruebas, y después repite con el indicador de revisión, la verificación de identidad y el saldo mínimo.

**Pasos 4 y 5: quita la variable de resultado.** Las guardas devuelven razones distintas, así que se quedan separadas en lugar de consolidarse. La variable temporal ya no tiene nada que hacer.

```typescript
export function runPayout(seller: Seller, sendTransfer: (seller: Seller, cents: number) => string): PayoutResult {
  if (seller.accountClosed) return { status: "skipped", reason: "account closed" };
  if (seller.underReview) return { status: "skipped", reason: "under review" };
  if (!seller.identityVerified) return { status: "skipped", reason: "identity not verified" };
  if (seller.balanceCents < MINIMUM_PAYOUT_CENTS) return { status: "skipped", reason: "below minimum" };

  const transferId = sendTransfer(seller, seller.balanceCents);
  return { status: "paid", amountCents: seller.balanceCents, transferId };
}

// Usage
const fakeBank = (seller: Seller, cents: number): string => `tr_${seller.id}_${cents}`;

const sellers: Seller[] = [
  { id: "S-1", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 18_450, currency: "USD" },
  { id: "S-2", accountClosed: false, underReview: false, identityVerified: false, balanceCents: 9_900, currency: "EUR" },
  { id: "S-3", accountClosed: false, underReview: false, identityVerified: true, balanceCents: 1_200, currency: "GBP" },
];

for (const seller of sellers) {
  console.log(seller.id, runPayout(seller, fakeBank));
}
// S-1 { status: 'paid', amountCents: 18450, transferId: 'tr_S-1_18450' }
// S-2 { status: 'skipped', reason: 'identity not verified' }
// S-3 { status: 'skipped', reason: 'below minimum' }
```

Cada línea ahora se lee como una oración: «las cuentas cerradas se omiten», «los vendedores en revisión se omiten». El movimiento de dinero está en el margen izquierdo, donde pertenece. Añadir una regla nueva, como «omite a los vendedores de un país sancionado», es una sola línea nueva en un lugar obvio. El [acotamiento](https://www.typescriptlang.org/docs/handbook/2/narrowing.html) de tipos de TypeScript también se beneficia: después de una guarda como `if (!order.customer) return ...`, el compilador sabe que `order.customer` está definido durante el resto de la función, sin anidamiento extra.

### Invertir las condiciones

A veces las condiciones anidadas verifican el caso normal y el `else` gestiona el inusual. El segundo ejemplo de Fowler en el libro tiene exactamente esa forma. El movimiento es el mismo, pero cada condición se tiene que invertir primero.

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  let surcharge = 0;
  if (weightKg > 0) {
    if (isRemoteArea) {
      surcharge = Math.ceil(weightKg) * 150;
    }
  }
  return surcharge;
}
```

Invertir cada condición da dos guardas que devuelven cero, que después [Consolidar expresión condicional](../consolidar-expresión-condicional/) fusiona:

```typescript
function shippingSurchargeCents(weightKg: number, isRemoteArea: boolean): number {
  if (weightKg <= 0 || !isRemoteArea) return 0;
  return Math.ceil(weightKg) * 150;
}
```

## Cuándo usarlo

- **Cuando el camino principal de una función está anidado dentro de verificaciones de casos inusuales.** Saca los casos inusuales al principio y deja que el camino principal discurra sin sangría.
- **Cuando ves una variable de resultado asignada en muchas ramas** solo para devolverse al final.
- **Cuando validas entradas o precondiciones.** Lanzar una excepción o retornar pronto ante una entrada mala es la forma a nivel de código del principio [Falla rápido](../falla-rápido/).
- **Cuando añades un caso especial nuevo a código ya anidado.** Aplana primero, y el caso nuevo se convierte en una guarda más.
- **Cuando el acotamiento de tipos de TypeScript simplificaría el resto de la función,** como descartar `undefined` o una variante particular de una unión al inicio.

## Cuándo no usarlo

- **Cuando las dos ramas son igual de normales.** «Nacional o internacional», «punta o fuera de punta»: son dos mitades de una sola regla, y un `if`/`else` (o [Descomponer condicional](../descomponer-condicional/)) las representa con honestidad. Convertir una en guarda implica que es una excepción.
- **Cuando la función tiene que ejecutar la limpieza en un solo punto** y no puedes usar `try`/`finally` ni una declaración `using`. Esto es raro en TypeScript pero común en algo de código de más bajo nivel.
- **Cuando hay tantas guardas que esconden la lógica.** Quince retornos anticipados al inicio de una función son señal de que la función hace demasiado, o de que las verificaciones pertenecen a un paso de validación propio. Extráelas con [Extraer función](../extraer-función/), o muévelas a un validador que devuelva todos los errores de una vez.
- **Cuando todos los casos especiales dependen del tipo del objeto.** Si cada guarda pregunta «¿es una cuenta premium?», «¿es una cuenta de prueba?», la corrección duradera es [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/).
- **Cuando el caso especial es un objeto faltante o parecido a null que se gestiona igual en todas partes.** Una guarda en cada llamador duplica la gestión. [Introducir caso especial](../introducir-caso-especial/) lo pone en un solo lugar.
- **Cuando la guía de estilo de tu equipo o un estándar de seguridad exige una sola salida.** Algunos estándares de codificación para sistemas embebidos o críticos para la seguridad lo hacen. Ahí, síguelos.

## Patrones relacionados

- [Consolidar expresión condicional](../consolidar-expresión-condicional/): fusiona las cláusulas de guarda que comparten un resultado en una sola condición con nombre.
- [Descomponer condicional](../descomponer-condicional/): nombra una condición y sus ramas cuando las dos son casos normales; el complemento de las guardas.
- [Código en flecha](../código-en-flecha/): el olor de código profundamente anidado que esta refactorización aplana.
- [Falla rápido](../falla-rápido/): el principio detrás de las guardas que rechazan de inmediato las entradas malas.
- [Introducir caso especial](../introducir-caso-especial/): reemplaza las guardas repetidas para un objeto faltante o especial con un objeto que se comporta correctamente.
- [Reemplazar condicional con polimorfismo](../reemplazar-condicional-con-polimorfismo/): el siguiente paso cuando las guardas en realidad despachan según el tipo.
- [Extraer función](../extraer-función/): mueve un bloque largo de guardas a una función de validación con nombre.
- [Complejidad condicional](../complejidad-condicional/): el olor más amplio de la ramificación difícil de seguir.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 10, «Simplifying Conditional Logic», incluida la discusión sobre los puntos de salida únicos. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Replace Nested Conditional with Guard Clauses», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/replaceNestedConditionalWithGuardClauses.html>
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Incluye Guard Clause como patrón para expresar el flujo excepcional.
- Edsger W. Dijkstra, «Guarded Commands, Nondeterminacy and Formal Derivation of Programs», *Communications of the ACM* 18(8), 1975. El origen del término «guarda» en la programación. <https://doi.org/10.1145/360933.360975>
- Jeff Atwood, «Flattening Arrow Code», Coding Horror, 2006. <https://blog.codinghorror.com/flattening-arrow-code/>
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 17, «Unusual Control Structures», habla de los retornos múltiples de una rutina.
- Manual de TypeScript, «Narrowing». <https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- Wikipedia, «Guard (computer science)». <https://en.wikipedia.org/wiki/Guard_(computer_science)>
