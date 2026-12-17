---
title: Combinador de analizadores
slug: combinador-de-analizadores
category: functional
kind: pattern
summary: Construye analizadores como valores ordinarios y combina los pequeños en otros más grandes con funciones de orden superior, para que la gramática se escriba directamente en el lenguaje anfitrión.
aliases:
  - Análisis con combinadores
  - Analizador monádico
  - Parser Combinator
  - Combinator Parsing
  - Monadic Parser
tags:
  - parsing
  - higher-order-functions
  - domain-specific-languages
  - composition
related:
  - intérprete
  - analiza-no-valides
  - mónada
  - funtor-aplicativo
  - composición-de-funciones
  - función-de-orden-superior
  - tipo-de-datos-algebraico
  - constructor-inteligente
---
# Combinador de analizadores

## Resumen

Una biblioteca de combinadores de analizadores representa un analizador como una función de la entrada a «un resultado y la entrada restante, o un fallo». Los analizadores pequeños reconocen tokens individuales, y los combinadores como `seq`, `alt`, `many` y `map` los pegan en analizadores para lenguajes completos. La gramática se vuelve código ordinario en tu lenguaje anfitrión: con tipos, que se puede probar, refactorizar y sin un paso de generación separado.

## También conocido como

Análisis con combinadores (combinator parsing), analizador monádico (monadic parser, porque el tipo de analizador habitual forma una [mónada](https://en.wikipedia.org/wiki/Monad_(functional_programming))). Las bibliotecas a menudo lo llaman análisis «al estilo parsec» por la influyente biblioteca de Haskell Parsec.

## Intención

Permitir que las personas desarrolladoras escriban un analizador para un lenguaje pequeño o mediano componiendo analizadores diminutos que se pueden probar de forma independiente, para que el código refleje la gramática y produzca directamente resultados con tipos.

## Problema

El panel de pedidos de una tienda en línea tiene un cuadro de búsqueda. El personal de soporte quiere escribir consultas como `status:paid amount>=100 -customer:"ACME Ltd"`. La primera implementación divide por espacios y luego por dos puntos. Falla con los nombres entre comillas que tienen espacios, no puede expresar `>=`, ignora en silencio los errores tipográficos como `amout>100` e informa de cada problema como «consulta inválida». Un segundo intento usa una sola expresión regular grande. Gestiona las comillas pero es ilegible, y nadie se atreve a agregar la sintaxis de rango `created:2026-03-01..2026-03-31` que pidió el equipo de finanzas.

Un generador de analizadores como ANTLR o yacc resolvería la gramática, pero trae un paso de compilación, código generado que mantener sincronizado, un lenguaje de gramáticas separado que aprender y una biblioteca de tiempo de ejecución, todo para una gramática de diez reglas dentro de una aplicación web. Un [analizador de descenso recursivo](https://en.wikipedia.org/wiki/Recursive_descent_parser) escrito a mano es una opción razonable, pero cada regla reimplementa las mismas tareas: seguir la posición, probar alternativas, retroceder, recolectar errores, saltarse los espacios en blanco.

Lo que quieres es la claridad de una gramática, la comodidad del código simple y una salida con tipos, sin el generador.

## Contexto y fuerzas

- **El lenguaje es pequeño pero real.** Las consultas de búsqueda, los fragmentos de configuración, las expresiones de calendario, las cantidades con unidades y los formatos de registros necesitan todos una estructura más allá de `split`.
- **Las gramáticas crecen.** Los operadores nuevos y la sintaxis nueva llegan con el tiempo; el analizador debe seguir siendo fácil de cambiar.
- **Los mensajes de error importan.** Las personas usuarias necesitan saber dónde se equivocó la entrada y qué se esperaba.
- **Los tipos deberían fluir.** La salida del analizador debería ser un [árbol de sintaxis abstracta](https://en.wikipedia.org/wiki/Abstract_syntax_tree) con tipos o un objeto del dominio, no cadenas sueltas.
- **Coste de las herramientas.** Un archivo de gramática separado y un generador de código agregan complejidad de compilación que puede no pagarse sola.
- **El rendimiento suele ser secundario,** pero no siempre: las entradas muy grandes o los caminos calientes favorecen a los analizadores generados o ajustados a mano.

## Solución

Define un tipo de analizador, una función que recibe la entrada y una posición y devuelve un éxito (un valor y la nueva posición) o un fallo (la posición y lo que se esperaba). Luego proporciona dos tipos de bloques de construcción:

- **Analizadores primitivos**: `literal(">=")`, `regex(/[a-z]+/)`, `eof`. Cada uno reconoce un pequeño trozo de la entrada.
- **Combinadores**: [funciones de orden superior](https://en.wikipedia.org/wiki/Higher-order_function) que reciben analizadores y devuelven analizadores nuevos. `seq(a, b, c)` ejecuta analizadores en orden y devuelve una tupla de resultados. `alt(a, b)` prueba alternativas. `many(p)` repite. `optional(p)` hace algo opcional. `map(p, f)` transforma un resultado. `lazy(() => p)` permite gramáticas recursivas.

Como cada combinador devuelve un analizador, puedes nombrar los analizadores intermedios, probarlos solos y reutilizarlos, exactamente como lo harías con funciones. Las reglas de la gramática se vuelven constantes en tu código.

El enfoque se desarrolló en la comunidad de la programación funcional. El artículo de Philip Wadler de 1985 «How to Replace Failure by a List of Successes» introdujo la representación como lista de resultados, «Monadic Parser Combinators» de Hutton y Meijer (1996) mostró cómo las mónadas organizan la biblioteca, y Parsec (2001) hizo práctica la técnica con buenos mensajes de error y un rendimiento predecible.

Los participantes son:

- **Tipo de analizador**: el tipo de función y su tipo de resultado.
- **Primitivas**: analizadores para literales, clases de caracteres y el fin de la entrada.
- **Combinadores**: secuencia, elección, repetición, transformación y recursión.
- **Gramática**: los analizadores del dominio construidos a partir de lo anterior, como `term` y `query`.
- **Ejecutor**: una función de nivel superior que ejecuta la gramática sobre toda la entrada y da formato a los errores.

## Estructura

```mermaid
flowchart TB
    Query["query = seq(ws, many(token(term)), eof)"] --> Term
    Term["term = seq(optional('-'), field, op, value)"] --> Field["field = regex(identifier)"]
    Term --> Op["op = alt('>=', '<=', '>', '<', ':')"]
    Term --> Value["value = alt(quoted, number, word)"]
    Value --> Quoted["quoted = regex(string literal)"]
    Value --> Number["number = regex(digits)"]
    Value --> Word["word = regex(non-space)"]
```

El árbol de analizadores refleja la gramática. Las hojas son analizadores primitivos; los nodos internos son combinadores que deciden cómo se secuencian, eligen o repiten los resultados de sus hijos. Ejecutar `query` sobre la entrada llama hacia abajo por el árbol, y cada analizador devuelve un éxito con un valor y una nueva posición, o un fallo con lo que esperaba.

## Ejemplo

Un núcleo compacto de combinadores. Los proyectos reales usarían una biblioteca (consulta Usos conocidos), pero escribir el núcleo una vez muestra que no hay magia:

```typescript
type Success<T> = { ok: true; value: T; pos: number };
type Failure = { ok: false; pos: number; expected: string[] };
export type Parser<T> = (input: string, pos: number) => Success<T> | Failure;

type ValuesOf<Ps extends readonly Parser<unknown>[]> = { [K in keyof Ps]: Ps[K] extends Parser<infer T> ? T : never };

export const literal = <S extends string>(text: S): Parser<S> => (input, pos) =>
  input.startsWith(text, pos) ? { ok: true, value: text, pos: pos + text.length } : { ok: false, pos, expected: [JSON.stringify(text)] };

export const regex = (re: RegExp, label: string): Parser<string> => {
  const sticky = new RegExp(re.source, re.flags.replace("y", "") + "y");
  return (input, pos) => {
    sticky.lastIndex = pos;
    const m = sticky.exec(input);
    return m ? { ok: true, value: m[0], pos: pos + m[0].length } : { ok: false, pos, expected: [label] };
  };
};

export const eof: Parser<null> = (input, pos) =>
  pos === input.length ? { ok: true, value: null, pos } : { ok: false, pos, expected: ["end of input"] };

export const map = <A, B>(p: Parser<A>, f: (a: A) => B): Parser<B> => (input, pos) => {
  const r = p(input, pos);
  return r.ok ? { ok: true, value: f(r.value), pos: r.pos } : r;
};

export const seq = <Ps extends readonly Parser<unknown>[]>(...parsers: Ps): Parser<ValuesOf<Ps>> => (input, pos) => {
  const values: unknown[] = [];
  let at = pos;
  for (const p of parsers) {
    const r = p(input, at);
    if (!r.ok) return r;
    values.push(r.value);
    at = r.pos;
  }
  return { ok: true, value: values as unknown as ValuesOf<Ps>, pos: at };
};

// Try each alternative from the same position; report the furthest failure.
export const alt = <T>(...parsers: Parser<T>[]): Parser<T> => (input, pos) => {
  let best: Failure = { ok: false, pos, expected: [] };
  for (const p of parsers) {
    const r = p(input, pos);
    if (r.ok) return r;
    if (r.pos > best.pos) best = r;
    else if (r.pos === best.pos) best = { ...best, expected: [...best.expected, ...r.expected] };
  }
  return best;
};

// Repeat until p fails without consuming input; a failure after consuming input is a real error.
export const many = <T>(p: Parser<T>): Parser<T[]> => (input, pos) => {
  const values: T[] = [];
  let at = pos;
  for (;;) {
    const r = p(input, at);
    if (!r.ok) return r.pos > at ? r : { ok: true, value: values, pos: at };
    if (r.pos === at) return { ok: true, value: values, pos: at }; // guard against infinite loops
    values.push(r.value);
    at = r.pos;
  }
};

export const lazy = <T>(thunk: () => Parser<T>): Parser<T> => (input, pos) => thunk()(input, pos);

export const optional = <T>(p: Parser<T>): Parser<T | undefined> => alt<T | undefined>(p, (_input, pos) => ({ ok: true, value: undefined, pos }));
```

La gramática de búsqueda, escrita como analizadores con nombre que se leen casi como la gramática misma:

```typescript
type Op = ":" | ">=" | "<=" | ">" | "<";
interface Term { negated: boolean; field: string; op: Op; value: string | number }

const ws = regex(/\s*/, "whitespace");
const token = <T>(p: Parser<T>): Parser<T> => map(seq(p, ws), ([value]) => value);

const field = regex(/[a-z][a-z_]*/, "field name");
const op = alt<Op>(literal(">="), literal("<="), literal(">"), literal("<"), literal(":"));
const quoted = map(regex(/"(?:[^"\\]|\\.)*"/, "quoted string"), (s) => JSON.parse(s) as string);
const number = map(regex(/-?\d+(?:\.\d+)?(?=\s|$)/, "number"), Number);
const word = regex(/[^\s"]+/, "value");
const value = alt<string | number>(quoted, number, word);

const term: Parser<Term> = map(
  seq(optional(literal("-")), field, op, value),
  ([minus, f, o, v]) => ({ negated: minus !== undefined, field: f, op: o, value: v }),
);

const query: Parser<Term[]> = map(seq(ws, many(token(term)), eof), ([, terms]) => terms);

export function parseQuery(input: string): { ok: true; terms: Term[] } | { ok: false; message: string } {
  const r = query(input, 0);
  if (r.ok) return { ok: true, terms: r.value };
  const expected = [...new Set(r.expected)].join(", ");
  return { ok: false, message: `${input}\n${" ".repeat(r.pos)}^ expected ${expected} at column ${r.pos + 1}` };
}
```

Usándola, y convirtiendo el resultado con tipos en un filtro sobre los pedidos:

```typescript
interface OrderRow { id: string; status: string; customer: string; amountCents: number }

const fieldsOf: Record<string, (o: OrderRow) => string | number> = {
  status: (o) => o.status,
  customer: (o) => o.customer,
  amount: (o) => o.amountCents / 100,
};

function toPredicate(terms: Term[]): (o: OrderRow) => boolean {
  const checks = terms.map((t) => {
    const get = fieldsOf[t.field];
    if (!get) throw new Error(`Unknown field "${t.field}"`);
    const test = (actual: string | number): boolean => {
      switch (t.op) {
        case ":": return String(actual).toLowerCase() === String(t.value).toLowerCase();
        case ">": return actual > t.value;
        case ">=": return actual >= t.value;
        case "<": return actual < t.value;
        case "<=": return actual <= t.value;
      }
    };
    return (o: OrderRow) => test(get(o)) !== t.negated;
  });
  return (o) => checks.every((check) => check(o));
}

const orders: OrderRow[] = [
  { id: "o-1", status: "paid", customer: "ACME Ltd", amountCents: 25_000 },
  { id: "o-2", status: "paid", customer: "Globex", amountCents: 14_000 },
  { id: "o-3", status: "pending", customer: "Initech", amountCents: 90_000 },
];

const parsed = parseQuery('status:paid amount>=100 -customer:"ACME Ltd"');
if (parsed.ok) console.log(orders.filter(toPredicate(parsed.terms)).map((o) => o.id)); // ["o-2"]

const bad = parseQuery("status:paid amount=>100");
if (!bad.ok) console.log(bad.message);
// status:paid amount=>100
//                   ^ expected ">=", "<=", ">", "<", ":" at column 19
```

Agregar la sintaxis de rango de fechas después es un analizador nuevo (`seq(date, literal(".."), date)`) agregado a `value`. Cada pieza puede probarse unitariamente: `quoted('"a \\"b\\""', 0)` devuelve la cadena sin escapes y la posición después de la comilla de cierre.

## Cuándo usarlo

- Necesitas analizar un lenguaje pequeño o mediano: consultas de búsqueda, expresiones de filtro, formatos de configuración, sintaxis de plantillas, unidades y cantidades, expresiones de calendario o un [lenguaje específico de dominio](https://en.wikipedia.org/wiki/Domain-specific_language) propio.
- Quieres que la salida del analizador sean valores del dominio con tipos, y quieres que la gramática viva junto al código que la usa.
- La gramática cambia seguido y debe seguir siendo legible para personas que no son especialistas en análisis sintáctico.
- Quieres buenos mensajes de error que conozcan la posición sin escribir a mano el seguimiento de errores en cada regla.
- Tu lenguaje tiene funciones de primera clase y un sistema de tipos que puede llevar los tipos de resultado de los analizadores.

## Cuándo no usarlo

- Una expresión regular o `split` de verdad bastan, como extraer un número de versión de un formato conocido.
- Un formato estándar ya tiene un analizador maduro: JSON, YAML, CSV, XML, URL, fechas. Usa la biblioteca.
- La gramática es grande, ambigua o recursiva por la izquierda (por ejemplo, un lenguaje de programación completo con muchos niveles de precedencia). Un generador de analizadores o un analizador escrito a mano con cuidado puede ser más claro y más rápido; los combinadores necesitan trabajo extra para gestionar la recursión por la izquierda.
- El rendimiento es crítico (registros de varios gigabytes, protocolos de red a velocidad de línea). Los combinadores ingenuos asignan memoria en cada paso y retroceden; prefiere un analizador especializado y ajustado.
- El equipo necesita una especificación de gramática que compartan personas que no programan u otros lenguajes. Un archivo de gramática que usa un generador es un mejor artefacto compartido.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La gramática es código simple: con tipos, refactorizable, que se puede probar pieza por pieza | Las implementaciones ingenuas retroceden y asignan memoria, así que pueden ser lentas |
| No hay generador de código ni un paso de compilación separado | Las reglas recursivas por la izquierda entran en un bucle infinito a menos que se reescriban o tengan soporte especial |
| Los resultados son valores con tipos, no cadenas que procesar después | Los mensajes de error necesitan un diseño deliberado (el fallo más lejana, etiquetas, puntos de compromiso) |
| Fácil de extender con combinadores nuevos y auxiliares específicos del dominio | Los combinadores profundamente anidados pueden producir errores de tipos confusos |
| Las reglas pequeñas pueden reutilizarse entre varias gramáticas | Quienes leen deben aprender el vocabulario de combinadores de la biblioteca elegida |

La tensión central está entre la comodidad y el control. Los combinadores hacen que un analizador sea fácil de escribir y cambiar porque la gramática y el código son la misma cosa. Esa comodidad esconde decisiones que un generador o un analizador escrito a mano harían explícitas: cuánto retroceso ocurre, dónde se notifican los errores, cómo se resuelve la precedencia. Elige una biblioteca con una semántica clara para la elección y el compromiso, etiqueta tus reglas para que los errores se lean bien y mide el rendimiento antes de usarla con entradas grandes.

## Notas de implementación

- **Entiende tu semántica de elección.** El núcleo de arriba retrocede libremente en `alt`, de forma muy parecida a una [gramática de expresiones de análisis](https://en.wikipedia.org/wiki/Parsing_expression_grammar). Parsec, en cambio, se compromete en cuanto una alternativa consume entrada y requiere un `try` explícito para retroceder, lo que da mejores errores y rendimiento.
- **Ordena las alternativas con cuidado.** `alt(literal(">"), literal(">="))` nunca reconocerá `>=` completo, porque `>` tiene éxito primero. Pon primero los tokens más largos, o separa la tokenización.
- **Maneja los espacios en blanco en un solo lugar.** Un envoltorio `token` que se salta los espacios finales mantiene la gramática libre del ruido de `ws`.
- **Elimina la recursión por la izquierda.** Reescribe `expr = expr "+" term | term` como `term (("+") term)*` y pliega los resultados, o usa el auxiliar de precedencia de operadores de una biblioteca (Megaparsec y Parsec proporcionan uno).
- **Usa `lazy` para la recursión.** Las reglas recursivas como las expresiones entre paréntesis necesitan una referencia diferida para que la constante del analizador esté definida antes de usarse.
- **Reporta el fallo más lejana.** Rastrear la posición más profunda alcanzada y el conjunto de tokens esperados ahí da mensajes que apuntan al problema real.
- **Valida después de analizar.** Mantén la gramática enfocada en la sintaxis; revisa la semántica (campos desconocidos, tipos que no coinciden) sobre el árbol con tipos, como hace `toPredicate`. Esto es [Analiza, no valides](../analiza-no-valides/) aplicado al texto.
- **Prueba de abajo hacia arriba.** Cada analizador es una función, así que prueba las primitivas y las reglas pequeñas directamente, y luego toda la gramática con pruebas de ida y vuelta basadas en propiedades si también tienes un impresor.

## Usos conocidos

- Parsec, Megaparsec y attoparsec en Haskell. Los lectores de Pandoc y el analizador de ShellCheck están construidos sobre Parsec.
- FParsec para F#, y el módulo scala-parser-combinators y fastparse para Scala.
- nom, combine y chumsky en Rust; nom se usa mucho para formatos binarios y protocolos.
- Parsimmon y arcsecond en JavaScript y TypeScript.
- El libro de texto *Programming in Haskell* de Graham Hutton construye una biblioteca de combinadores de analizadores desde cero como ejemplo didáctico.

## Patrones relacionados

- [Intérprete](../intérprete/): evalúa oraciones de un lenguaje representadas como un árbol; los combinadores de analizadores son una forma cómoda de construir ese árbol a partir del texto.
- [Analiza, no valides](../analiza-no-valides/): el principio de convertir la entrada en bruto en tipos precisos; los combinadores lo hacen para el texto estructurado.
- [Mónada](../mónada/): el `flatMap` del tipo de analizador permite que el análisis posterior dependa de resultados anteriores, como en los formatos con prefijo de longitud.
- [Funtor aplicativo](../funtor-aplicativo/): `seq` con `map` es composición aplicativa, lo que basta para las gramáticas libres de contexto y permite el análisis estático de la gramática.
- [Composición de funciones](../composición-de-funciones/): los combinadores son composición especializada para los analizadores.
- [Función de orden superior](../función-de-orden-superior/): cada combinador lo es.
- [Tipo de datos algebraico](../tipo-de-datos-algebraico/): el destino habitual del análisis, un árbol de sintaxis con tipos con un caso por construcción.
- [Constructor inteligente](../constructor-inteligente/): la puerta para los valores individuales; un analizador es la puerta para el texto estructurado.

## Referencias y lecturas adicionales

- Graham Hutton y Erik Meijer, «Monadic Parser Combinators», informe técnico NOTTCS-TR-96-4, Department of Computer Science, University of Nottingham, 1996. <https://www.cs.nott.ac.uk/~pszgmh/monparsing.pdf>
- Graham Hutton y Erik Meijer, «Monadic Parsing in Haskell», *Journal of Functional Programming*, 8(4), 1998. <https://doi.org/10.1017/S0956796898003050>
- Philip Wadler, «How to Replace Failure by a List of Successes», *Functional Programming Languages and Computer Architecture* (FPCA), Springer, 1985.
- Graham Hutton, «Higher-Order Functions for Parsing», *Journal of Functional Programming*, 2(3), 1992.
- Daan Leijen y Erik Meijer, «Parsec: Direct Style Monadic Parser Combinators for the Real World», informe técnico UU-CS-2001-27, Utrecht University, 2001.
- Bryan Ford, «Parsing Expression Grammars: A Recognition-Based Syntactic Foundation», *Proceedings of the ACM Symposium on Principles of Programming Languages* (POPL), 2004.
- Graham Hutton, *Programming in Haskell*, 2.ª edición, Cambridge University Press, 2016. Incluye un capítulo sobre los analizadores monádicos.
- Scott Wlaschin, «Understanding Parser Combinators», F# for Fun and Profit. <https://fsharpforfunandprofit.com/posts/understanding-parser-combinators/>
- Wikipedia, «Parser combinator». <https://en.wikipedia.org/wiki/Parser_combinator>
