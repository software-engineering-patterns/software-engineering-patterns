---
title: Extraer variable
slug: extraer-variable
category: refactorings
kind: refactoring
summary: Dale un nombre a una expresión compleja, o a una parte con significado de ella, asignándola a una variable local y usando la variable en su lugar.
aliases:
  - Introducir variable explicativa
  - Variable explicativa
  - Extract Variable
  - Introduce Explaining Variable
  - Explaining Variable
tags:
  - refactoring
  - readability
  - expressions
  - naming
related:
  - integrar-variable
  - extraer-función
  - reemplazar-temporal-con-consulta
  - descomponer-condicional
  - reemplazar-literal-mágico
  - dividir-variable
  - comentarios
  - nombre-misterioso
---
# Extraer variable

## Resumen

Extraer variable toma una expresión difícil de leer, o una pieza de ella, y la asigna a una variable local cuyo nombre dice qué significa la expresión. Después la expresión original se reemplaza con la variable. Es la refactorización de nombrado más pequeña que existe: no añade ninguna función nueva, no cambia ninguna interfaz y se queda por completo dentro de un ámbito. La primera edición de *Refactoring* de Martin Fowler la llamaba Introduce Explaining Variable (introducir variable explicativa), y *Tidy First?* de Kent Beck llama al mismo movimiento «Explaining Variables» (variables explicativas).

## Motivación

Las expresiones crecen. Una condición que empezó como `order.total > 0` va sumando una verificación de moneda, un indicador del cliente y una comparación de fechas, y pronto llena dos líneas con paréntesis anidados. El código todavía funciona, pero cada persona que lo lee tiene que analizarlo de dentro hacia fuera y sostener las piezas en la cabeza. Una variable local te deja nombrar cada pieza, para que quien lee vea primero el significado y después la aritmética.

Los beneficios son prácticos:

- **Los nombres reemplazan a los comentarios.** Un comentario como `// at least two hours' notice` encima de una resta de marcas de tiempo es un nombre de variable esperando a nacer. A diferencia de un comentario, un nombre no puede quedar desactualizado en silencio, porque está sobre el código que describe. Ver [Comentarios](../comentarios/).
- **Depurar resulta más fácil.** Un valor intermedio con nombre es algo que puedes inspeccionar en un depurador, registrar en un log o en lo que puedes poner un breakpoint. Una subexpresión enterrada dentro de una llamada no.
- **La estructura de una regla se hace visible.** En cuanto las partes de una condición tienen nombre, la línea final se lee como la regla que enunciaría una responsable de producto: «tiene suficiente anticipación, y hay capacidad, y está dentro del horario permitido para el cliente».
- **Prepara más refactorizaciones.** Un valor con nombre es fácil de promover a función después con [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/) o [Extraer función](../extraer-función/), y el nombre que elegiste pasa a ser el nombre de la función.

La guía de Fowler en la segunda edición de *Refactoring* añade una pregunta útil: ¿cómo de amplio es el significado? Si el nombre solo tiene sentido dentro de esta función, una variable local es el ámbito correcto. Si el mismo concepto importa en otros sitios (la clase, el módulo, el dominio), extrae mejor una función para que otro código también pueda usar el nombre. Extraer variable es la herramienta correcta cuando la claridad que quieres es local.

El mismo razonamiento cubre los literales. Un `7_200_000` suelto en una condición es ilegible; `minimumNoticeMs` no. Cuando el valor es una constante del dominio en lugar de un intermedio calculado, el movimiento relacionado es [Reemplazar literal mágico](../reemplazar-literal-mágico/), que normalmente lo sube a una constante a nivel de módulo.

## Mecánica

1. **Verifica que la expresión no tenga efectos secundarios.** Extraerla cambia cuándo se evalúa: una vez, en el punto de la declaración, en lugar de en línea en cada uso. Eso es seguro para las expresiones puras. Para cualquier cosa que escriba estado, lea un reloj o llame a la red, piénsalo primero.
2. **Verifica que la evaluación sea incondicional.** En `a && b`, `a ?? b`, `a || b` o `cond ? b : c`, el lado derecho podría no ejecutarse nunca, por la [evaluación en cortocircuito](https://en.wikipedia.org/wiki/Short-circuit_evaluation). Si extraes `b` a una variable encima de la expresión, siempre se ejecuta, lo que puede lanzar un error (por ejemplo, al leer una propiedad de `undefined`) o desperdiciar trabajo. O conserva la guarda en la expresión extraída, o usa encadenamiento opcional, o extrae mejor una función.
3. **Declara una variable inmutable y asígnale una copia de la expresión.** En TypeScript, usa `const`. Elige un nombre que diga qué significa el valor en el dominio, no cómo se calcula.
4. **Reemplaza la expresión original con la variable.** Si la misma expresión aparece más de una vez en el ámbito, reemplaza cada aparición.
5. **Prueba.**

Muchos editores automatizan los pasos 3 y 4. En Visual Studio Code, selecciona la expresión y elige «Extract to constant in enclosing scope» en el menú de refactorización; el servicio de lenguaje de TypeScript también ofrecerá reemplazar las apariciones duplicadas. Renombra de inmediato la variable generada, porque la herramienta no puede adivinar el significado.

## Ejemplo

Esta es una verificación de un servicio de programación de entregas. Decide si un cliente puede reservar un horario de entrega.

```typescript
type CustomerTier = "standard" | "premium";

interface Customer {
  id: string;
  tier: CustomerTier;
}

interface DeliverySlot {
  id: string;
  start: Date;
  capacity: number;
  bookedOrderIds: string[];
}

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  return (
    slot.start.getTime() - now.getTime() >= 2 * 60 * 60 * 1000 &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

Es correcta, y lleva un minuto entenderla. Quien lee tiene que averiguar que la primera línea es un periodo de anticipación, que la segunda es la capacidad restante, y que la tercera es «los clientes premium pueden reservar a cualquier hora; todos los demás solo en el horario estándar».

**Paso 1: nombra el periodo de anticipación.** La expresión `2 * 60 * 60 * 1000` es un número mágico, y la resta es un tiempo de anticipación. Las dos son puras, así que la extracción es segura. La constante es una política del negocio, así que se mueve al ámbito del módulo; el tiempo de anticipación solo importa en esta función, así que se queda local.

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  return (
    leadTimeMs >= MINIMUM_NOTICE_MS &&
    slot.capacity - slot.bookedOrderIds.length > 0 &&
    (customer.tier === "premium" ||
      (slot.start.getUTCHours() >= 8 && slot.start.getUTCHours() < 20))
  );
}
```

**Paso 2: nombra cada cláusula.** Cada operando de nivel superior del `&&` se convierte en un booleano con un nombre que se lee como un hecho. Todos los operandos aquí son baratos y puros, así que evaluarlos de forma anticipada es inofensivo.

**Paso 3: nombra la regla interna.** La verificación de la hora se usa solo cuando el cliente no es premium. Extraer `withinStandardHours` la evalúa también para los clientes premium, lo que aquí está bien porque son dos comparaciones de enteros. Fíjate en que `slot.start.getUTCHours()` se calculaba dos veces; la extracción también quita esa duplicación.

**Después:**

```typescript
const MINIMUM_NOTICE_MS = 2 * 60 * 60 * 1000;
const STANDARD_HOURS_START_UTC = 8;
const STANDARD_HOURS_END_UTC = 20;

export function canBook(customer: Customer, slot: DeliverySlot, now: Date): boolean {
  const leadTimeMs = slot.start.getTime() - now.getTime();
  const hasEnoughNotice = leadTimeMs >= MINIMUM_NOTICE_MS;

  const remainingCapacity = slot.capacity - slot.bookedOrderIds.length;
  const hasCapacity = remainingCapacity > 0;

  const startHourUtc = slot.start.getUTCHours();
  const withinStandardHours =
    startHourUtc >= STANDARD_HOURS_START_UTC && startHourUtc < STANDARD_HOURS_END_UTC;
  const hourAllowed = customer.tier === "premium" || withinStandardHours;

  return hasEnoughNotice && hasCapacity && hourAllowed;
}
```

Y el uso, que no cambia:

```typescript
const slot: DeliverySlot = {
  id: "SLOT-0915",
  start: new Date("2026-05-04T21:00:00Z"),
  capacity: 12,
  bookedOrderIds: ["ORD-1", "ORD-2"],
};

const now = new Date("2026-05-04T09:00:00Z");
console.log(canBook({ id: "C-17", tier: "standard" }, slot, now)); // false: outside standard hours
console.log(canBook({ id: "C-42", tier: "premium" }, slot, now)); // true
```

La línea del return ahora enuncia con palabras la regla de negocio. Si alguien pregunta «¿por qué este cliente no pudo reservar?», puedes registrar los tres booleanos y contestar en segundos.

**Dónde detenerse.** `remainingCapacity` es una propiedad del horario, no de esta verificación de reserva. Los informes de inventario y el panel de administración probablemente también la necesitan. Esa es la señal de «significado más amplio» de Fowler: el siguiente paso es convertirla en una función o un getter del horario con [Extraer función](../extraer-función/) o [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/), para que cada llamador comparta una sola definición.

**Una cláusula con guarda, mal y bien hecha.** Supón que el horario tuviera un `zone?: { surchargeCents: number }` opcional y que la regla dijera `slot.zone !== undefined && slot.zone.surchargeCents === 0`. Extraer `const noSurcharge = slot.zone.surchargeCents === 0` encima del `&&` rompe la guarda: con `strict` el compilador lo rechaza porque `slot.zone` puede ser undefined, y en JavaScript simple lanzaría un error en tiempo de ejecución. Conserva la guarda dentro de la expresión extraída, por ejemplo `const noSurcharge = slot.zone?.surchargeCents === 0`. Las verificaciones estrictas de nulos de TypeScript detectan la mayoría de estos errores, lo que es una razón más para dejar `strict` activado.

## Cuándo usarlo

- **Cuando tienes que analizar una expresión para entenderla.** Si te descubres nombrando las partes mentalmente, escribe los nombres.
- **Cuando un comentario explica parte de una expresión.** Convierte el comentario en un nombre de variable y borra el comentario.
- **Cuando una condición larga combina varios hechos independientes.** Nombra cada hecho como un booleano, y después combina los nombres. Ver [Descomponer condicional](../descomponer-condicional/) para la versión a nivel de función.
- **Cuando la misma subexpresión aparece más de una vez en una función.** Una variable quita la duplicación y el riesgo de que las copias se separen.
- **Cuando necesitas depurar o registrar un valor intermedio.** Una variable con nombre te da un lugar donde poner el breakpoint.
- **Como primer paso hacia extraer una función.** Nombrar el valor de forma local te deja probar el nombre antes de comprometerte con una abstracción más amplia.

## Cuándo no usarlo

- **Cuando la expresión ya es clara.** `const isEmpty = items.length === 0;` acompañado de `if (isEmpty)` añade una línea sin añadir significado. Prefiere la expresión simple.
- **Cuando el significado importa más allá de esta función.** Si otro código necesita el mismo concepto, una variable local lo esconde. Usa mejor [Extraer función](../extraer-función/) o [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/), para que el nombre se comparta.
- **Cuando la extracción anularía una guarda o un cortocircuito.** Mover el lado derecho de `&&`, `||`, `??` o una rama de un ternario encima de la expresión lo hace ejecutarse de forma incondicional. Si puede lanzar un error, es caro o tiene efectos secundarios, extrae una función o déjalo en línea.
- **Cuando la expresión tiene efectos secundarios o depende del tiempo.** Extraer `Date.now()` o `queue.shift()` cambia cuántas veces y cuándo se ejecuta. A veces eso es justo lo que quieres (una marca de tiempo consistente), pero decídelo de forma deliberada.
- **Cuando no encuentras un nombre mejor que la expresión misma.** Una variable llamada `tmp`, `result2` o `value` es ruido. Ver [Nombre misterioso](../nombre-misterioso/).
- **Cuando la función es larga y la variable se leería lejos de donde se fija.** Muchas locales en una función larga hacen más difícil extraer funciones más pequeñas después. Corrige primero la [Función larga](../función-larga/), o prefiere las consultas.

## Refactorización inversa

[Integrar variable](../integrar-variable/) es la inversa. Reemplaza una variable con la expresión que guarda, que es el movimiento correcto cuando el nombre no dice nada más que la expresión, o cuando la variable estorba a otra refactorización. Es normal extraer una variable para entender un fragmento de código y después volver a integrarla en cuanto aparece una mejor estructura.

## Patrones relacionados

- [Integrar variable](../integrar-variable/): la inversa; quita una variable que no añade significado.
- [Extraer función](../extraer-función/): la hermana mayor, para cuando el significado es más amplio que una función o la lógica merece sus propias pruebas.
- [Reemplazar temporal con consulta](../reemplazar-temporal-con-consulta/): convierte una variable extraída en una función para que otro código pueda usar el mismo nombre.
- [Descomponer condicional](../descomponer-condicional/): extrae funciones para una condición y sus ramas; Extraer variable es la versión local más ligera.
- [Reemplazar literal mágico](../reemplazar-literal-mágico/): nombra un valor constante en lugar de una expresión calculada.
- [Dividir variable](../dividir-variable/): cuando una variable guarda varios significados por turnos, dale a cada significado su propia variable.
- [Comentarios](../comentarios/): un comentario que explica una expresión a menudo es una variable explicativa disfrazada.
- [Nombre misterioso](../nombre-misterioso/): el olor que introduce un nombre de variable mal elegido.

## Referencias y lecturas adicionales

- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. El capítulo 6 cubre Extract Variable y su inversa, Inline Variable. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, «Extract Variable», catálogo de Refactoring, refactoring.com. <https://refactoring.com/catalog/extractVariable.html>
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 1.ª edición (con Kent Beck, John Brant, William Opdyke y Don Roberts), Addison-Wesley, 1999. La entrada original de «Introduce Explaining Variable».
- Kent Beck, *Tidy First? A Personal Exercise in Empirical Software Design*, O'Reilly Media, 2023. Las limpiezas «Explaining Variables» y «Explaining Constants».
- Kent Beck, *Implementation Patterns*, Addison-Wesley, 2007. Habla de las variables locales y de nombrarlas según su papel.
- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. El capítulo 11, «The Power of Variable Names», y la discusión sobre simplificar expresiones booleanas complicadas con variables bien nombradas.
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Capítulo 2, «Meaningful Names».
- Documentación de Visual Studio Code, «Refactoring», incluido Extract to constant para TypeScript y JavaScript. <https://code.visualstudio.com/docs/editing/refactoring>
- Wikipedia, «Short-circuit evaluation», sobre el riesgo de orden de evaluación al extraer operandos de operadores lógicos. <https://en.wikipedia.org/wiki/Short-circuit_evaluation>
