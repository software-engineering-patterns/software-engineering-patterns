---
title: Número mágico
slug: número-mágico
category: code-smells
kind: code-smell
summary: Un literal numérico sin explicación en el código, cuyo significado, origen y relación con otros valores quien lee tiene que adivinar.
aliases:
  - Literal mágico
  - Constante numérica sin nombre
  - Magic Number
  - Magic Literal
  - Unnamed Numerical Constant
tags:
  - readability
  - maintainability
  - refactoring
  - code-quality
related:
  - reemplazar-literal-mágico
  - codificación-rígida
  - obsesión-por-los-primitivos
  - nombre-misterioso
  - código-duplicado
  - cirugía-de-escopeta
  - objeto-de-valor
  - extraer-variable
---
# Número mágico

## Resumen

Un [número mágico](https://en.wikipedia.org/wiki/Magic_number_(programming)) es un literal numérico que aparece en el código sin nombre ni explicación: `if (attempts > 3)`, `price * 0.0825`, `setTimeout(poll, 86400000)`. A la computadora no le importa, pero cada persona que lo lee tiene que averiguar qué significa el número, de dónde salió y si el mismo número en otro lugar es el mismo concepto. Reemplázalo con una [constante](https://en.wikipedia.org/wiki/Constant_(computer_programming)) bien nombrada, o con un tipo más rico, para que el código diga lo que significa y el valor viva en exactamente un lugar. El mismo razonamiento aplica a las "cadenas mágicas", como los códigos de estado y los nombres de roles; por esa razón, la refactorización de Fowler para curarlo se llama Replace Magic Literal (reemplazar literal mágico).

## Síntomas

- Aparecen literales distintos de 0, 1 y los valores de identidad obvios dentro de condiciones y aritmética: `0.2`, `7`, `1440`, `4096`.
- El mismo literal aparece en varios archivos, y no puedes saber si cada aparición significa lo mismo. ¿Este `30` es la duración de la prueba gratuita en días, el tiempo de expiración de la sesión en minutos o el tamaño de página?
- Un comentario junto al número lo explica: `// 15 minutes`. El comentario es un nombre intentando salir.
- Dos literales están relacionados en secreto (`60 * 60 * 24` en un lugar, `86400` en otro) y solo uno se actualiza.
- Una revisión de código pregunta "¿de dónde sale este número?" y nadie sabe.
- Los linters lo marcan: la regla `no-magic-numbers` de ESLint (y su extensión de typescript-eslint) reporta los literales numéricos fuera de una lista permitida.

## Por qué perjudica

**Esconde la intención.** `if (score < 580)` no significa nada para quien no conoce ya el dominio. `if (score < SUBPRIME_CREDIT_SCORE_CUTOFF)` se explica solo, y le da a quien lee una palabra para buscar y para preguntarle al negocio.

**Invita a cambios inconsistentes.** Cuando cambia una tasa de impuesto, un límite de reintentos o un tiempo de expiración, alguien busca el literal y edita las apariciones que encuentra. También edita apariciones que coinciden en el valor pero significan otra cosa, y se le escapan las apariciones escritas de otra forma (`0.25` contra `25 / 100`). Eso es una [Cirugía de escopeta](../cirugía-de-escopeta/) con caja de búsqueda, y produce bugs que pasan cada prueba escrita antes del cambio.

**Esconde las unidades.** Un `5000` suelto que se pasa a un tiempo de espera podría ser en milisegundos o en segundos. La confusión de unidades es una de las clases de bugs más caras del software, y un número mágico no le da a quien lee nada contra qué verificar.

**Confunde la coincidencia con el significado.** Dos reglas separadas que usan `30` parecen relacionadas cuando no lo están, y dos reglas que siempre deberían coincidir parecen no tener relación cuando una de ellas se escribe `29` por error.

**Bloquea las pruebas y los ajustes.** Un umbral enterrado en una expresión no se puede referenciar desde una prueba, y no se puede ajustar sin leer toda la función para encontrarlo.

## Causas

- **Escribir código mientras el significado está en tu cabeza.** Tú sabes que 0.0825 es la tasa local de impuesto sobre ventas cuando lo tecleas. La siguiente persona que lo lea no.
- **Copiar fórmulas de especificaciones u hojas de cálculo** sin trasladar los nombres de los términos.
- **Arreglos pequeños y rápidos.** "Sube el límite de 3 a 5" es más fácil como una edición de un carácter.
- **No hay hogar para las constantes.** Si el código no tiene un módulo obvio para las políticas del dominio, la gente pone el literal donde lo necesita.
- **Los malos nombres desaniman a nombrar.** Los equipos que han visto `const FIVE = 5` concluyen que las constantes no agregan nada. Ahí el problema era el nombre, no la práctica.
- **Tratar la configuración como código.** Los valores que deberían ser configurables por entorno se escriben en línea, lo que deriva en el antipatrón de [Codificación rígida](../codificación-rígida/).

## Ejemplo

Un módulo de facturación de suscripciones decide cuándo reintentar los cargos a tarjeta fallidos, cuándo suspender una cuenta y cuánto impuesto agregar.

```typescript
interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (sub.failedCharges >= 4) return null;
  const delay = 2 ** sub.failedCharges * 3600000;
  return new Date(now.getTime() + Math.min(delay, 86400000));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null) return false;
  return sub.failedCharges >= 4 && now.getTime() - sub.lastFailureAt.getTime() > 604800000;
}

export function invoiceTotalCents(sub: Subscription): number {
  const rate = sub.region === "CA" ? 0.0725 : sub.region === "NY" ? 0.04 : 0.0625;
  return Math.round(sub.planPriceCents * (1 + rate));
}
```

Preguntas que alguien que revisa tiene que contestar antes de confiar en esto: ¿el `4` de `nextRetryAt` es la misma regla que el `4` de `shouldSuspend`? (Lo es: "deja de reintentar y suspende después de cuatro fallas", pero el código no lo dice). ¿En qué unidades están `3600000` y `604800000`? (Una hora y siete días, en milisegundos). ¿Qué pasa cuando producto quiere un periodo de gracia de diez días: alguien recuerda que `604800000` es el número a cambiar? ¿Y esas tasas de impuesto son tasas estatales, tasas combinadas o algo que el equipo de finanzas va a tener que actualizar cada enero?

Esta es la misma lógica con nombres, unidades y un solo hogar para cada política:

```typescript
const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

export const dunningPolicy = {
  maxFailedCharges: 4,
  firstRetryDelayMs: 1 * MS_PER_HOUR,
  maxRetryDelayMs: 1 * MS_PER_DAY,
  gracePeriodMs: 7 * MS_PER_DAY,
} as const;

// Base state sales tax rates; finance reviews these each January.
export const STATE_SALES_TAX_RATE = {
  CA: 0.0725,
  NY: 0.04,
  TX: 0.0625,
} as const satisfies Record<Subscription["region"], number>;

interface Subscription {
  id: string;
  planPriceCents: number;
  failedCharges: number;
  lastFailureAt: Date | null;
  region: "CA" | "NY" | "TX";
}

const retriesExhausted = (sub: Subscription): boolean =>
  sub.failedCharges >= dunningPolicy.maxFailedCharges;

export function nextRetryAt(sub: Subscription, now: Date): Date | null {
  if (retriesExhausted(sub)) return null;
  const backoffMs = dunningPolicy.firstRetryDelayMs * 2 ** sub.failedCharges;
  return new Date(now.getTime() + Math.min(backoffMs, dunningPolicy.maxRetryDelayMs));
}

export function shouldSuspend(sub: Subscription, now: Date): boolean {
  if (sub.lastFailureAt === null || !retriesExhausted(sub)) return false;
  return now.getTime() - sub.lastFailureAt.getTime() > dunningPolicy.gracePeriodMs;
}

export function invoiceTotalCents(sub: Subscription): number {
  return Math.round(sub.planPriceCents * (1 + STATE_SALES_TAX_RATE[sub.region]));
}

// Usage
const sub: Subscription = {
  id: "sub_42", planPriceCents: 1999, failedCharges: 2,
  lastFailureAt: new Date("2026-03-01T09:00:00Z"), region: "NY",
};
console.log(nextRetryAt(sub, new Date("2026-03-01T10:00:00Z"))); // four hours later
console.log(invoiceTotalCents(sub)); // 2079
```

Mejoraron tres cosas más allá de la legibilidad. La regla compartida de "cuatro fallas" ahora tiene un solo nombre, así que la lógica de reintentos y la de suspensión no se pueden separar. Las duraciones se construyen a partir de unidades con nombre, así que `7 * MS_PER_DAY` se puede verificar de un vistazo. Y la tabla de impuestos usa `satisfies` con el tipo de región, así que agregar una región sin tasa no compila en lugar de caer en silencio en Texas, como hacía el ternario anidado.

Unas palabras sobre dónde deberían vivir los valores con nombre. Resiste el archivo único `constants.ts` que junta cada número de la aplicación. Se vuelve un cajón de sastre donde `MAX_RETRIES`, `PAGE_SIZE` y `VAT_RATE` están lado a lado sin dueño, y acopla módulos sin relación a través de un solo import. Pon cada constante junto a la política a la que pertenece (el módulo de cobranza es dueño de `dunningPolicy`, el módulo de impuestos es dueño de la tabla de tasas), y expórtala solo si otros módulos de verdad la necesitan. Cuando un valor tiene un dueño fuera de ingeniería, como finanzas para las tasas de impuestos, dilo en un comentario corto y considera si pertenece a datos que el dueño pueda actualizar.

Fíjate en lo que no se nombró. El `2` de `2 ** sub.failedCharges` es la base del backoff exponencial, y el `1` de `1 + rate` es la identidad aritmética. Llamarlos `TWO` y `ONE` agregaría ruido, no significado. Un buen nombre de constante describe el papel del valor, nunca sus dígitos.

## Refactorizaciones que ayudan

- [Reemplazar literal mágico](../reemplazar-literal-mágico/): la cura directa. Introduce una constante con nombre y luego reemplaza cada aparición que signifique lo mismo, revisando cada una en lugar de hacer un buscar y reemplazar a ciegas.
- [Extraer variable](../extraer-variable/): cuando un literal es parte de una expresión, nombrar el resultado intermedio a menudo también nombra el literal.
- [Reemplazar primitivo con objeto](../reemplazar-primitivo-con-objeto/): cuando el número carga unidades o reglas (dinero, duraciones, porcentajes), un [Objeto de valor](../objeto-de-valor/) como `Duration` o `Money` elimina toda una clase de errores de unidades. Ver [Obsesión por los primitivos](../obsesión-por-los-primitivos/).
- [Introducir objeto parámetro](../introducir-objeto-parámetro/): cuando varios umbrales relacionados viajan juntos, agrúpalos, como hace `dunningPolicy` arriba.
- Mueve el valor a la configuración cuando tenga que ser distinto por entorno o por cliente, o cuando los operadores lo tengan que cambiar sin un despliegue.

## Cuándo usarlo

Dejar un literal en línea es una elección razonable cuando:

- **El valor es evidente en su contexto**: 0 y 1 como valores iniciales o incrementos, 2 para dividir a la mitad o duplicar, 100 en una conversión de porcentaje, 24 en `hours / 24` cuando la variable ya tiene nombre.
- **El literal es la definición misma**, como dentro de la declaración de la constante, una tabla de búsqueda o un fixture de prueba donde el valor concreto es lo importante (`expect(total).toBe(2079)`).
- **El número viene de una fórmula matemática** que quienes leen van a reconocer en su forma estándar, y nombrar cada coeficiente la oscurecería.
- **El valor aparece una sola vez, en una función cuyo nombre ya lo explica**, como `isLeapYear` con `% 4`, `% 100` y `% 400`.
- **Constantes de un protocolo o un formato que se usan una vez junto a una referencia**, como un desplazamiento de bytes en un analizador con un comentario que cita la sección de la especificación.

## Cuándo no usarlo

Ponle nombre al valor cuando:

- Codifica una regla de negocio: un precio, una comisión, una tasa de impuesto, un límite, un umbral, un número de reintentos o un periodo de gracia.
- Tiene unidades, sobre todo de tiempo, dinero o tamaño de datos.
- Aparece más de una vez, o está relacionado con otro literal en otro lugar.
- Es probable que alguien pida cambiarlo.
- Su significado no es obvio para una persona nueva en el equipo que lee solo esta línea.
- Controla comportamiento de seguridad, como los intentos antes del bloqueo, la vida de los tokens o los límites de tasa.

## Patrones relacionados

- [Reemplazar literal mágico](../reemplazar-literal-mágico/): la refactorización que cura este olor.
- [Codificación rígida](../codificación-rígida/): el antipatrón más amplio de incrustar valores que pertenecen a la configuración o a los datos. Una constante con nombre cura un número mágico pero puede seguir codificada de forma rígida; los dos problemas son distintos y a veces necesitan correcciones distintas.
- [Nombre misterioso](../nombre-misterioso/): un número mágico es el caso extremo, un valor sin ningún nombre.
- [Obsesión por los primitivos](../obsesión-por-los-primitivos/): los números sueltos para dinero y duraciones son los dos olores a la vez.
- [Código duplicado](../código-duplicado/) y [Cirugía de escopeta](../cirugía-de-escopeta/): en lo que se convierten los números mágicos repetidos cuando el valor cambia.
- [Objeto de valor](../objeto-de-valor/): un tipo que carga una cantidad junto con su unidad y sus reglas.

## Referencias y lecturas adicionales

- Steve McConnell, *Code Complete*, 2.ª edición, Microsoft Press, 2004. Habla de evitar los números mágicos en su tratamiento de los tipos de datos fundamentales.
- Brian W. Kernighan y Rob Pike, *The Practice of Programming*, Addison-Wesley, 1999. Habla de los números mágicos en su capítulo sobre estilo.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Describe Replace Magic Literal. <https://martinfowler.com/books/refactoring.html>
- Martin Fowler, catálogo en línea de refactorizaciones. <https://refactoring.com/catalog/>
- Robert C. Martin, *Clean Code: A Handbook of Agile Software Craftsmanship*, Prentice Hall, 2008. Recomienda reemplazar los números mágicos con constantes con nombre.
- Documentación de ESLint, regla "no-magic-numbers". <https://eslint.org/docs/latest/rules/no-magic-numbers>
- Documentación de typescript-eslint, regla "no-magic-numbers". <https://typescript-eslint.io/rules/no-magic-numbers/>
- Wikipedia, "Magic number (programming)". <https://en.wikipedia.org/wiki/Magic_number_(programming)>
