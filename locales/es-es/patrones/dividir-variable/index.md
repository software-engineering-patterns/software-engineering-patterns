---
title: Dividir variable
slug: dividir-variable
category: refactorings
kind: refactoring
summary: Dale a cada propósito su propia variable cuando una variable se asigna varias veces por razones distintas, para que cada variable se asigne una vez y tenga el nombre de lo que guarda.
aliases:
  - Dividir variable temporal
  - Eliminar asignaciones a parámetros
  - Split Variable
  - Split Temporary Variable
  - Remove Assignments to Parameters
tags:
  - refactoring
  - variables
  - naming
  - immutability
related:
  - renombrar-variable
  - extraer-variable
  - reemplazar-temporal-con-consulta
  - datos-mutables
  - extraer-función
  - dividir-bucle
  - objeto-inmutable
  - nombre-misterioso
---
# Dividir variable

## Resumen

Dividir variable toma una variable local (o un parámetro) que se asigna más de una vez para propósitos distintos y la reemplaza con varias variables, una por propósito, cada una asignada una vez y con el nombre de lo que guarda. El resultado normalmente es un conjunto de declaraciones `const` donde antes había un solo `let`. La primera edición de *Refactoring* de Martin Fowler la llamaba Split Temporary Variable (dividir variable temporal) y tenía una entrada aparte, Remove Assignments to Parameters (eliminar asignaciones a parámetros), para el caso de los parámetros. La segunda edición reúne las dos bajo Split Variable.

## Motivación

Una variable debería tener un solo significado. Cuando el mismo nombre guarda una distancia en la línea 10, un precio en la línea 20 y una estimación de entrega en la línea 30, cada persona que lee tiene que seguir cuál significado está vigente en la línea que está viendo. El nombre no puede encajar con los tres significados, así que termina siendo genérico: `temp`, `value`, `result`, `amount`. Los nombres genéricos son un síntoma de [Nombre misterioso](../nombre-misterioso/), y las variables reutilizadas son una de sus causas principales.

La reutilización también crea bugs. Si insertas una línea entre dos asignaciones, tienes que saber qué significado tiene la variable en ese punto. Si alguien mueve la segunda asignación, todo lo de abajo cambia de significado en silencio. En TypeScript, el sistema de tipos detecta la reutilización cuando los significados tienen tipos distintos, pero muchas variables reutilizadas guardan números o cadenas todo el tiempo, así que el compilador no ayuda. Una tarifa de envío en céntimos y una estimación en horas son las dos `number`.

El consejo de Steve McConnell en *Code Complete* es usar cada variable para un solo propósito, y Dividir variable es cómo llegas ahí cuando el código ya existe. El estado objetivo tiene un nombre preciso en la teoría de compiladores: la [forma de asignación única estática](https://en.wikipedia.org/wiki/Static_single-assignment_form) (SSA), en la que cada variable se asigna exactamente una vez. Los compiladores convierten el código a esa forma porque hace explícito el flujo de datos. Quienes leen se benefician por la misma razón.

Dos tipos de asignación repetida no son objetivo de esta refactorización:

- **Las variables de bucle**, como el índice en `for (let i = 0; i < n; i++)`, cambian en cada iteración pero conservan un solo significado.
- **Las variables colectoras** (acumuladores), como un total acumulado `sum += line.amountCents` o una cadena que se va construyendo, también conservan un solo significado. Fowler las distingue de forma explícita: acumulan un solo valor, así que se quedan. Si no te gustan, la herramienta es [Reemplazar bucle con pipeline](../reemplazar-bucle-con-pipeline/), no Dividir variable.

Los parámetros merecen una mención aparte. Reasignar un parámetro (`code = code.trim().toUpperCase()`) significa que el nombre se refiere al valor del llamador al inicio de la función y a otra cosa más abajo. Quienes leen la firma por encima y después saltan al final van a suponer el original. La regla `no-param-reassign` de ESLint existe para prohibir esto. En JavaScript, reasignar un parámetro nunca afecta la variable del llamador, así que no hay ninguna salida escondida de qué preocuparse, solo claridad perdida.

Dividir variable también es un habilitador frecuente. Una variable asignada en dos lugares para dos propósitos bloquea [Extraer función](../extraer-función/), porque el fragmento parece tener una salida que el llamador necesita. Dividirla a menudo revela que cada fragmento tiene una sola salida limpia. Y en cuanto cada variable se asigna una vez, [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/) puede convertirla en una función.

## Mecánica

1. **Encuentra una variable asignada más de una vez que no sea una variable de bucle ni un acumulador.**
2. **Cambia el nombre en la declaración y en la primera asignación.** Elige un nombre que describa el primer propósito. Si la declaración y la primera asignación están separadas, combínalas.
3. **Declara la variable nueva con `const` si es posible.** Si el compilador acepta `const`, sabes que el primer propósito tiene una sola asignación.
4. **Actualiza todas las referencias entre la primera y la segunda asignación para que usen el nombre nuevo.** Detente en la segunda asignación.
5. **Ejecuta las pruebas.**
6. **Repite con la siguiente asignación.** Convierte la segunda asignación en una declaración con su propio nombre descriptivo, y actualiza las referencias que la siguen. Continúa hasta que cada propósito tenga su propia variable.

Para los parámetros, la primera «asignación» es la llamada, así que el paso 2 introduce una local nueva en el punto de la reasignación (`const normalizedCode = code.trim().toUpperCase()`) y actualiza cada referencia posterior.

El comando de renombrar de tu editor ayuda, pero ten cuidado: una herramienta de renombrado cambia cada aparición del símbolo, que es justo lo que aquí no quieres. Renombra a mano, o introduce primero la declaración nueva y deja que el compilador señale las referencias.

## Ejemplo

Un servicio de entregas cotiza un precio y un tiempo estimado de entrega para un paquete. La función creció a lo largo de varias versiones:

```typescript
interface QuoteRequest {
  weightKg: number;
  distanceKm: number;
  express: boolean;
  promoCode?: string;
}

interface Quote {
  priceCents: number;
  estimatedHours: number;
  appliedPromo?: string;
}

const PROMOS: Record<string, number> = { SPRING10: 0.1, LOYAL5: 0.05 };

export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  let value = Math.ceil(request.weightKg) * 150;
  value = value + Math.round(request.distanceKm * 12);
  if (request.express) value = Math.round(value * 1.5);

  if (promoCode) promoCode = promoCode.trim().toUpperCase();
  const discount = promoCode ? PROMOS[promoCode] ?? 0 : 0;
  const priceCents = Math.round(value * (1 - discount));

  value = request.distanceKm / (request.express ? 60 : 35);
  value = Math.ceil(value + (request.express ? 2 : 12));

  return {
    priceCents,
    estimatedHours: value,
    appliedPromo: discount > 0 ? promoCode : undefined,
  };
}
```

`value` se asigna cinco veces con dos significados distintos: el precio sin descuento y el tiempo de entrega. Dentro del precio, las tres primeras asignaciones no son un acumulador en el sentido del bucle; son tres cantidades distintas (cargo por peso, cargo base, cargo por nivel de servicio). `promoCode` es un parámetro reasignado a una forma normalizada.

**Paso 1: divide el cálculo del precio.** Renombra la primera asignación y hazla `const`, y después dale a cada asignación posterior su propio nombre.

```typescript
const weightChargeCents = Math.ceil(request.weightKg) * 150;
const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;
```

El `if` que reasignaba la variable pasó a ser una expresión condicional, que es lo que deja que el tercer nombre sea `const`.

**Paso 2: divide la estimación de entrega.** La cuarta asignación empieza un significado totalmente nuevo, así que recibe una declaración nueva.

**Paso 3: deja de reasignar el parámetro.** Introduce `normalizedPromo` y úsalo en todo lo de abajo.

```typescript
export function quoteDelivery(request: QuoteRequest, promoCode = request.promoCode): Quote {
  const weightChargeCents = Math.ceil(request.weightKg) * 150;
  const baseChargeCents = weightChargeCents + Math.round(request.distanceKm * 12);
  const serviceChargeCents = request.express ? Math.round(baseChargeCents * 1.5) : baseChargeCents;

  const normalizedPromo = promoCode?.trim().toUpperCase();
  const discount = normalizedPromo ? PROMOS[normalizedPromo] ?? 0 : 0;
  const priceCents = Math.round(serviceChargeCents * (1 - discount));

  const travelHours = request.distanceKm / (request.express ? 60 : 35);
  const handlingHours = request.express ? 2 : 12;
  const estimatedHours = Math.ceil(travelHours + handlingHours);

  return {
    priceCents,
    estimatedHours,
    appliedPromo: discount > 0 ? normalizedPromo : undefined,
  };
}

// Usage
const quote = quoteDelivery({ weightKg: 3.2, distanceKm: 140, express: true, promoCode: " spring10 " });
console.log(quote); // { priceCents: 3078, estimatedHours: 5, appliedPromo: "SPRING10" }
```

Ahora cada variable es `const`, y cada nombre dice lo que guarda. Dividir expuso algo que la versión antigua escondía: `handlingHours` era un número mágico sin nombre enterrado dentro de una expresión, y ahora tiene un nombre que una responsable de producto reconocería. La función además se parte de forma natural en dos mitades independientes, precio y tiempo, que solo comparten la solicitud. Esa es la preparación para [Extraer función](../extraer-función/): `quotePrice(request, promoCode)` y `estimateHours(request)` salen cada una sin estado compartido, y cada una se puede probar por separado. Sin la división, extraer cualquiera de las dos mitades habría significado pasar `value` hacia dentro y hacia fuera.

La opción del compilador `noUncheckedIndexedAccess` también marcaría `PROMOS[normalizedPromo]` como posiblemente `undefined`, lo que el `?? 0` ya gestiona.

## Cuándo usarlo

- **Cuando una variable se asigna más de una vez y las asignaciones significan cosas distintas.** La señal es un nombre genérico como `temp`, `value`, `result` o `data`.
- **Cuando no encuentras un buen nombre para una variable.** Puede ser porque guarda dos cosas. Divídela, y cada mitad va a tener un nombre obvio.
- **Cuando una función reasigna uno de sus parámetros.** Introduce una local nueva para el valor transformado para que el nombre del parámetro siempre signifique lo que pasó el llamador.
- **Cuando un `let` podría ser un `const` si no se reutilizara.** La regla `prefer-const` de ESLint señala las variables que nunca se reasignan; dividir hace que muchas más variables entren en esa categoría.
- **Antes de Extraer función o Reemplazar temporal con consulta.** Las dos funcionan mejor con variables de asignación única.
- **Después de Dividir bucle.** Dividir un bucle a menudo revela una temporal que servía para dos trabajos dentro del cuerpo original.

## Cuándo no usarlo

- **Cuando la variable es un contador de bucle o un acumulador.** `total += price` e `i++` conservan un solo significado. Dividirlas no tiene sentido; si la mutación te molesta, reemplaza el bucle con un pipeline.
- **Cuando las asignaciones repetidas refinan un solo valor.** Analizar una entrada por etapas (`let input = raw.trim(); input = input.toLowerCase();`) puede decirse que guarda un solo valor todo el tiempo. Dividir a menudo sigue siendo más claro, pero si las etapas son triviales y la variable tiene un buen nombre, una cadena de expresiones o un solo `const` bien nombrado puede ser mejor que tres nombres intermedios.
- **Cuando el rendimiento de verdad depende de reutilizar un buffer.** El código numérico que reutiliza un array tipado preasignado o un objeto de trabajo entre iteraciones para evitar reservar memoria lo hace a propósito. Conserva la reutilización, ponle al buffer el nombre de su papel y deja un comentario.
- **Cuando la variable es el estado de una máquina de estados.** Un `status` que pasa de `"pending"` a `"shipped"` y a `"delivered"` tiene un solo significado (el estado actual) con valores que cambian. Eso no es reutilización.
- **Cuando la variable es un campo y no una local.** Dividir un campo cambia la forma de un objeto y de sus llamadores. Es un cambio más grande; ve [Renombrar campo](../renombrar-campo/) y las refactorizaciones de datos relacionadas, y trátalo como una decisión aparte.

## Patrones relacionados

- [Renombrar variable](../renombrar-variable/): después de una división, cada variable nueva puede necesitar un mejor nombre que tu primera idea.
- [Extraer variable](../extraer-variable/): nombra una expresión con una variable nueva; Dividir variable le da nombres separados a una variable reutilizada.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): en cuanto una variable se asigna exactamente una vez, se puede convertir en una función.
- [Datos mutables](../datos-mutables/): las locales reutilizadas son la forma más pequeña de la mutabilidad sobre la que advierte este olor.
- [Extraer función](../extraer-función/): las variables divididas quitan las salidas falsas que bloquean la extracción.
- [Dividir bucle](../dividir-bucle/): la contraparte a nivel de bucle, que le da a cada trabajo su propio bucle en lugar de darle a cada significado su propia variable.
- [Objeto inmutable](../objeto-inmutable/): la misma idea de asignación única aplicada al estado de los objetos.
- [Nombre misterioso](../nombre-misterioso/): los nombres genéricos a menudo señalan una variable que guarda más de una cosa.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 9, «Organizing Data», cubre Split Variable y menciona sus nombres anteriores. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Split Variable», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/splitVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. Contiene Split Temporary Variable y Remove Assignments to Parameters.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 10, «General Issues in Using Variables», recomienda usar cada variable para un solo propósito.
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. La limpieza «Explaining Variables» les da a los valores intermedios sus propios nombres.
- Documentación de ESLint, regla «no-param-reassign». <https://eslint.org/docs/latest/rules/no-param-reassign>
- Documentación de ESLint, regla «prefer-const». <https://eslint.org/docs/latest/rules/prefer-const>
- Wikipedia, «Static single-assignment form». <https://en.wikipedia.org/wiki/Static_single-assignment_form>
