---
title: Pruebas de fuzzing
slug: pruebas-de-fuzzing
category: testing
kind: pattern
summary: Alimenta un programa con grandes volúmenes de entradas generadas automáticamente, malformadas o inesperadas, y vigila las caídas, los cuelgues y los invariantes rotos.
aliases:
  - Fuzzing
  - Fuzz
  - Pruebas de fuzzing
  - Fuzz Testing
tags:
  - robustness
  - security
  - input-handling
  - automation
related:
  - pruebas-basadas-en-propiedades
  - pruebas-de-mutación
  - validación-de-entradas
  - analiza-no-valides
  - ingeniería-del-caos
  - pirámide-de-pruebas
  - caja-de-arena
---
# Pruebas de fuzzing

## Resumen

Las pruebas de fuzzing le lanzan a un programa cantidades enormes de entradas generadas, la mayoría extrañas o rotas, y marcan cualquier entrada que lo haga caerse, colgarse, agotar la memoria o violar un invariante enunciado. Los fuzzers modernos mutan un corpus de entradas de ejemplo y usan la retroalimentación de cobertura de código para conservar las mutaciones que alcanzan código nuevo, así que exploran caminos profundos para los que ninguna persona pensaría en escribir una prueba.

## También conocido como

Fuzzing, o simplemente fuzz. El fuzzing guiado por cobertura (coverage-guided fuzzing) y el fuzzing de caja gris (grey-box fuzzing) nombran la variante moderna dominante.

## Intención

Encontrar las entradas para las que tu código nunca se diseñó antes de que lo haga un atacante, un archivo corrupto o un cliente con mala suerte, y convertir cada una en una prueba de regresión reproducible.

## Problema

Tu sistema de almacén importa órdenes de compra como archivos CSV de docenas de proveedores. El analizador tiene una suite sólida de pruebas unitarias: líneas bien formadas, un campo faltante, una cantidad negativa, un precio con demasiados decimales. Todos los casos pasan. Después, la herramienta de exportación de un proveedor escribe `1e21` en una columna de cantidad, y el importador lo acepta como entero e intenta reservar mil trillones de unidades. Una semana después, otro archivo contiene `N/A` en la columna de precio, y el analizador guarda `NaN` como precio unitario, lo que envenena cada total de factura que lo toca.

Cada bug era obvio en retrospectiva e invisible de antemano. Las pruebas basadas en ejemplos solo verifican los casos que imaginó quien las escribió, y esa persona imaginó las entradas que el código se escribió para gestionar. El espacio de las cadenas es enorme, y las peligrosas (codificaciones raras, números extremos, separadores incrustados, caracteres de control, campos muy largos) viven donde no estás mirando.

Para el código que analiza datos no fiables, lo que está en juego es más. En los lenguajes sin seguridad de memoria, estas son las entradas que se convierten en [desbordamientos de buffer](https://en.wikipedia.org/wiki/Buffer_overflow) y ejecución remota de código; en los lenguajes administrados, se convierten en denegación de servicio, corrupción de datos y [denegación de servicio por expresiones regulares](https://en.wikipedia.org/wiki/Regular_expression_denial_of_service).

## Contexto y fuerzas

- **Los espacios de entradas son vastos.** No puedes enumerarlos, y tu intuición sobre qué entradas importan está sesgada por cómo escribiste el código.
- **La entrada aleatoria casi siempre se rechaza temprano.** El ruido puro rara vez pasa la primera verificación de sintaxis, así que el fuzzing ingenuo solo prueba la puerta de entrada.
- **A menudo no hay una salida esperada precisa.** Para una entrada aleatoria rara vez sabes la respuesta correcta, así que necesitas [oráculos de prueba](https://en.wikipedia.org/wiki/Test_oracle) más baratos: «no se cae», «no se cuelga», «hace el viaje de ida y vuelta», «coincide con una implementación de referencia».
- **El tiempo de máquina es barato; el tiempo humano no.** Un fuzzer puede hacer millones de ejecuciones por hora sin supervisión.
- **Los hallazgos deben ser accionables.** Una entrada de 40 KB que falla es difícil de depurar; una minimizada de 6 bytes es fácil.
- **Los presupuestos de integración continua (CI) son finitos.** El fuzzing eficaz se ejecuta durante horas o días, lo que no cabe en una verificación de pull request.

## Solución

Escribe un pequeño *objetivo de fuzzing* (fuzz target): una función que recibe bytes arbitrarios o una cadena, se los pasa al código que se prueba y falla solo cuando ocurre algo realmente incorrecto. Después deja que un motor de fuzzing la llame millones de veces.

Los participantes son:

- **Objetivo de fuzzing (arnés)**: adapta la entrada cruda al código que se prueba y afirma los invariantes. Debe ser rápido, determinista y libre de efectos secundarios que persistan entre llamadas.
- **Corpus semilla**: un conjunto de entradas de ejemplo realistas (archivos válidos, solicitudes grabadas) que le dan al fuzzer una ventaja para pasar la puerta de entrada del analizador.
- **Motor de mutación o generador**: produce entradas nuevas invirtiendo bits, insertando valores «interesantes», empalmando entradas del corpus o, en los fuzzers basados en gramáticas, generando a partir de una gramática del formato.
- **Retroalimentación**: la instrumentación de cobertura que le dice al motor si una entrada alcanzó código nuevo. Las entradas que lo logran se añaden al corpus. Esto es lo que hace eficaces a los fuzzers modernos.
- **Oráculo**: lo que cuenta como fallo. Las caídas y las excepciones no capturadas son la base. Los sanitizadores como [AddressSanitizer](https://en.wikipedia.org/wiki/AddressSanitizer) convierten los errores de memoria silenciosos en caídas; tus propias aserciones convierten los errores de lógica en caídas.
- **Minimizador y almacén de caídas**: reducen cada entrada que falla a un reproductor pequeño y lo guardan, para que pueda convertirse en una prueba de regresión permanente.

La técnica viene de una clase de posgrado de 1988 que impartió Barton Miller en la Universidad de Wisconsin, publicada en 1990 por Miller, Lars Fredriksen y Bryan So. Enviaron caracteres aleatorios a utilidades estándar de UNIX e hicieron caer o colgar aproximadamente entre una cuarta y una tercera parte de ellas. La guía por cobertura, popularizada por American Fuzzy Lop (AFL) de Michał Zalewski y por libFuzzer de LLVM, la convirtió en una práctica de ingeniería generalizada.

## Estructura

```mermaid
flowchart LR
    Seeds[Seed corpus] --> Corpus[(Corpus)]
    Corpus --> Pick[Pick an input]
    Pick --> Mutate[Mutate]
    Mutate --> Target[Fuzz target]
    Target -->|new coverage| Corpus
    Target -->|crash, hang, or invariant broken| Minimize[Minimize]
    Minimize --> Crashes[(Crash store)]
    Crashes --> Regression[Regression tests]
```

El motor elige repetidamente una entrada del corpus, la muta y ejecuta el objetivo. Si la ejecución alcanza código que ninguna entrada anterior alcanzó, la entrada nueva se une al corpus y pasa a ser un peldaño para más mutaciones. Si la ejecución falla, el motor reduce la entrada a la versión más pequeña que siga fallando y la guarda. Quienes desarrollan corrigen el bug y hacen commit del reproductor como una prueba unitaria ordinaria, para que el mismo bug no pueda volver.

## Ejemplo

Este es el analizador de líneas de órdenes del planteamiento del problema, con sus bugs intactos.

```typescript
// src/order-import.ts
export class OrderImportError extends Error {
  constructor(message: string, readonly line: string) {
    super(message);
    this.name = "OrderImportError";
  }
}

export interface OrderLine {
  sku: string;
  quantity: number;
  unitPriceCents: number;
}

const SKU_PATTERN = /^[A-Z0-9][A-Z0-9-]{2,31}$/;

export function parseOrderLine(line: string): OrderLine {
  const fields = line.split(",").map((field) => field.trim());
  if (fields.length !== 3) throw new OrderImportError("expected 3 fields", line);

  const [sku, rawQuantity, rawPrice] = fields as [string, string, string];
  if (!SKU_PATTERN.test(sku)) throw new OrderImportError("invalid SKU", line);

  const quantity = Number(rawQuantity);
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new OrderImportError("invalid quantity", line);
  }

  const unitPriceCents = Math.round(Number(rawPrice) * 100);
  return { sku, quantity, unitPriceCents };
}

export function formatOrderLine(order: OrderLine): string {
  return `${order.sku},${order.quantity},${(order.unitPriceCents / 100).toFixed(2)}`;
}
```

El oráculo enuncia lo que siempre debe ser cierto. Nunca necesita saber la respuesta correcta para una entrada específica: rechazar con `OrderImportError` siempre es aceptable, cualquier otra excepción es un bug, y cualquier línea aceptada debe cumplir los invariantes y sobrevivir a un viaje de ida y vuelta de formatear y volver a analizar.

```typescript
// fuzz/order-line.oracle.ts
import { isDeepStrictEqual } from "node:util";
import {
  formatOrderLine,
  OrderImportError,
  parseOrderLine,
  type OrderLine,
} from "../src/order-import.js";

export function checkOrderLine(line: string): string | null {
  let parsed: OrderLine;
  try {
    parsed = parseOrderLine(line);
  } catch (error) {
    return error instanceof OrderImportError ? null : `unexpected ${String(error)}`;
  }
  if (!Number.isSafeInteger(parsed.quantity) || parsed.quantity < 1) {
    return `quantity out of range: ${parsed.quantity}`;
  }
  if (!Number.isSafeInteger(parsed.unitPriceCents) || parsed.unitPriceCents < 0) {
    return `price out of range: ${parsed.unitPriceCents}`;
  }
  const reparsed = parseOrderLine(formatOrderLine(parsed));
  return isDeepStrictEqual(reparsed, parsed) ? null : "round trip changed the order line";
}
```

Un motor guiado por cobertura es la herramienta correcta para el trabajo real, pero un pequeño fuzzer de mutación muestra las piezas en movimiento. Usa un [generador de números pseudoaleatorios](https://en.wikipedia.org/wiki/Pseudorandom_number_generator) con semilla para que cada ejecución sea reproducible, muta las semillas con una mezcla de ediciones a nivel de carácter y tokens «interesantes», y minimiza lo que encuentre.

```typescript
// fuzz/run-order-line-fuzz.ts
import { checkOrderLine } from "./order-line.oracle.js";

type Rng = () => number;

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const INTERESTING = [
  "", " ", ",", "-1", "0", "1e21", "NaN", "N/A", "0x1F", "Infinity",
  "9".repeat(400), String.fromCharCode(0),
];
const pick = <T>(items: readonly T[], rng: Rng): T => items[Math.floor(rng() * items.length)]!;

function mutate(input: string, rng: Rng): string {
  const at = Math.floor(rng() * (input.length + 1));
  switch (Math.floor(rng() * 4)) {
    case 0: // delete a character
      return input.slice(0, at) + input.slice(at + 1);
    case 1: // insert a random ASCII character
      return input.slice(0, at) + String.fromCharCode(Math.floor(rng() * 128)) + input.slice(at);
    case 2: { // replace one field with an interesting token
      const fields = input.split(",");
      fields[Math.floor(rng() * fields.length)] = pick(INTERESTING, rng);
      return fields.join(",");
    }
    default: // splice the string with a shifted copy of itself
      return input.slice(0, at) + input.slice(Math.floor(rng() * input.length));
  }
}

const kindOf = (failure: string): string => failure.split(":")[0]!;

function minimize(input: string, kind: string): string {
  let current = input;
  for (let i = 0; i < current.length; ) {
    const candidate = current.slice(0, i) + current.slice(i + 1);
    const failure = checkOrderLine(candidate);
    if (failure !== null && kindOf(failure) === kind) current = candidate;
    else i++;
  }
  return current;
}

export function fuzzOrderLines(seed: number, iterations: number): Map<string, string> {
  const rng = mulberry32(seed);
  const corpus = ["ABC-123,2,19.99", "WIDGET-9,100,0.50", "X1Y,1,1000"];
  const failures = new Map<string, string>(); // failure kind -> minimized input

  for (let i = 0; i < iterations; i++) {
    let input = pick(corpus, rng);
    for (let edits = 1 + Math.floor(rng() * 3); edits > 0; edits--) input = mutate(input, rng);

    const failure = checkOrderLine(input);
    if (failure === null) continue;
    const kind = kindOf(failure);
    if (!failures.has(kind)) failures.set(kind, JSON.stringify(minimize(input, kind)));
  }
  return failures;
}

for (const [kind, input] of fuzzOrderLines(20_261_211, 200_000)) {
  console.log(`${kind}: ${input}`);
}
```

Con esta semilla, la ejecución termina en más o menos un segundo e informa de tres entradas minimizadas. `"C23,2,N"` rompe el invariante del precio, porque `Number("N")` es `NaN`. `"X1Y,9999999999999999,"` rompe el invariante de la cantidad: el número es un entero para JavaScript, pero está fuera del rango seguro, y el precio vacío se convirtió en cero en silencio. `"X1Y,1,-0"` rompe el viaje de ida y vuelta, porque el analizador conserva un cero negativo que el formateo convierte en `0.00`. Fíjate en lo que no notifica: `0x1F` se acepta alegremente como una cantidad de 31, porque eso no rompe ningún invariante enunciado. Un oráculo solo detecta lo que dice. Cada entrada minimizada se convierte en una prueba unitaria, y la corrección es analizar los campos con patrones explícitos (`/^\d{1,6}$/` para la cantidad, `/^\d{1,7}(\.\d{1,2})?$/` para el precio) en lugar de confiar en `Number`, en el espíritu de [Analiza, no valides](../analiza-no-valides/).

Para el fuzzing continuo, apunta un motor guiado por cobertura al mismo oráculo. Con Jazzer.js, el objetivo es un módulo que exporta una función `fuzz`:

```typescript
// fuzz/order-line.jazzer.ts
import { checkOrderLine } from "./order-line.oracle.js";

export function fuzz(data: Buffer): void {
  const failure = checkOrderLine(data.toString("utf8"));
  if (failure !== null) throw new Error(failure);
}
```

El motor instrumenta el analizador, hace crecer un directorio de corpus y escribe cada entrada que provoca una caída en un archivo que puedes volver a reproducir.

## Cuándo usarlo

- Analizadores, decodificadores y deserializadores para cualquier formato que cruce una frontera de confianza: archivos subidos, protocolos de red, configuración, lenguajes de consulta.
- Código escrito en lenguajes sin seguridad de memoria, o extensiones nativas llamadas desde código administrado.
- Funciones con un oráculo barato y fuerte: viajes de ida y vuelta (codificar y después decodificar), verificaciones diferenciales contra una implementación de referencia, o invariantes sobre la salida.
- Componentes sensibles para la seguridad como la gestión de tokens de autenticación, el procesamiento de imágenes y la compresión.
- Código maduro cuyas pruebas basadas en ejemplos pasan todas y cuyos informes de bugs siguen viniendo de «entradas raras».

## Cuándo no usarlo

- Código cuyo comportamiento depende de un estado externo que no se puede reiniciar entre ejecuciones, como una base de datos en vivo o una API remota. Haz fuzzing de un núcleo puro en su lugar.
- Lógica donde toda entrada es válida y la única pregunta es si la regla de negocio está bien. Las [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/) o las pruebas de ejemplos expresan mejor esas reglas.
- Como compuerta en cada pull request con un presupuesto de tiempo largo. Ejecuta un fuzzing de humo corto en la CI y las campañas largas en infraestructura dedicada.
- Para medir si tus pruebas son buenas. Eso son las [Pruebas de mutación](../pruebas-de-mutación/), que mutan el código en lugar de las entradas.
- Para probar la resiliencia ante fallos de infraestructura como conexiones caídas; usa inyección de fallos o la [Ingeniería del caos](../ingeniería-del-caos/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Encuentra bugs que a nadie se le ocurrió probar | Solo es tan bueno como su oráculo; los bugs de lógica que no rompen ningún invariante pasan desapercibidos |
| Se ejecuta sin supervisión y escala con el hardware | Necesita ejecuciones largas, y los resultados llegan de forma asíncrona |
| Produce entradas que fallan minimizadas y reproducibles | Las entradas muy estructuradas necesitan gramáticas o mutadores personalizados para llegar a fondo |
| Especialmente fuerte con los bugs de memoria y de análisis relevantes para la seguridad | Los objetivos no deterministas producen hallazgos que no puedes reproducir |
| El corpus que crece sirve también como suite de regresión | Los arneses necesitan mantenimiento conforme cambian las APIs |

La tensión central está entre la amplitud y la profundidad. La mutación sin estructura explora a lo ancho pero pasa la mayor parte de su tiempo en entradas que rechaza la primera verificación. El fuzzing consciente de la estructura (gramáticas, proveedores de entradas tipadas, diccionarios de tokens) llega a fondo en la lógica, a costa de codificar suposiciones sobre el formato, que son justamente las suposiciones que se supone que un fuzzer debe desafiar. La mayoría de los equipos hacen ambas cosas: un arnés estructurado para la profundidad y un arnés de bytes crudos en la frontera más externa.

## Notas de implementación

- **Mantén deterministas los objetivos.** Siembra cualquier aleatoriedad, congela el tiempo y reinicia el estado global, o la retroalimentación de cobertura del motor se convierte en ruido. La disciplina de una [Prueba hermética](../prueba-hermética/) se aplica directamente.
- **Siembra con datos reales.** Un corpus de archivos realistas permite que el fuzzer empiece dentro del analizador en lugar de en su puerta de entrada.
- **Añade un diccionario.** Las palabras clave, los delimitadores y los números mágicos de tu formato aceleran el descubrimiento de forma dramática.
- **Ejecuta con sanitizadores** en el código nativo: AddressSanitizer, UndefinedBehaviorSanitizer y MemorySanitizer convierten los fallos latentes en caídas inmediatas.
- **Aísla las ejecuciones.** Los motores de producción ejecutan los objetivos con límites de tiempo y de memoria, a menudo en un proceso aparte, porque un bucle infinito síncrono no se puede interrumpir desde dentro de JavaScript. Trata un timeout como un hallazgo.
- **Haz commit de los reproductores.** Cada caída se convierte en una prueba unitaria con nombre, y vale la pena registrar el directorio del corpus en el repositorio o guardarlo en caché entre ejecuciones de CI.
- **Conoce la diferencia con las pruebas basadas en propiedades.** Ambas generan entradas y verifican propiedades. Las herramientas basadas en propiedades generan valores tipados, ejecutan unos cuantos cientos de casos dentro de la suite unitaria y reducen de forma estructural. Los fuzzers trabajan con bytes o cadenas, usan retroalimentación de cobertura y se ejecutan durante horas. La frontera se está difuminando: bibliotecas como fast-check e Hypothesis toman prestadas ideas del fuzzing, y algunos fuzzers aceptan entradas tipadas.

## Usos conocidos

- OSS-Fuzz, el servicio de fuzzing continuo de Google para proyectos de código abierto, ejecuta libFuzzer, AFL++ y otros motores sobre la infraestructura de ClusterFuzz.
- American Fuzzy Lop (AFL) y su sucesor comunitario AFL++ han encontrado bugs en una larga lista de bibliotecas y herramientas muy usadas.
- libFuzzer de LLVM es un motor guiado por cobertura dentro del proceso para C y C++.
- Go tiene fuzzing integrado en su cadena de herramientas estándar (`go test -fuzz`) desde Go 1.18.
- Jazzer y Jazzer.js llevan el fuzzing guiado por cobertura a la JVM y a Node.js.
- Los estudios de fuzzing de la Universidad de Wisconsin se han repetido a lo largo de décadas y plataformas desde 1990.

## Patrones relacionados

- [Pruebas basadas en propiedades](../pruebas-basadas-en-propiedades/): el pariente más cercano; generadores tipados y propiedades explícitas dentro de la suite unitaria en lugar de campañas largas guiadas por cobertura.
- [Pruebas de mutación](../pruebas-de-mutación/): mutan el código para calificar las pruebas, mientras que el fuzzing muta las entradas para encontrar bugs.
- [Validación de entradas](../validación-de-entradas/): la defensa que el fuzzing demuestra incompleta con más frecuencia.
- [Analiza, no valides](../analiza-no-valides/): un diseño que hace más fáciles de someter a fuzzing y más difíciles de romper a los analizadores.
- [Ingeniería del caos](../ingeniería-del-caos/): inyecta fallos en la infraestructura en ejecución, mientras que el fuzzing inyecta datos malformados en el código.
- [Caja de arena](../caja-de-arena/): contiene el daño cuando un analizador al que no pudiste aplicar fuzzing por completo se topa con una entrada hostil.
- [Pirámide de pruebas](../pirámide-de-pruebas/): los objetivos de fuzzing suelen estar en el nivel unitario, junto a las pruebas rápidas.

## Referencias y lecturas adicionales

- Barton P. Miller, Lars Fredriksen y Bryan So, «An Empirical Study of the Reliability of UNIX Utilities», *Communications of the ACM*, 1990. <https://doi.org/10.1145/96267.96279>
- Barton P. Miller y otros, «Fuzz Testing of Application Reliability», Universidad de Wisconsin. <https://pages.cs.wisc.edu/~bart/fuzz/>
- Andreas Zeller, Rahul Gopinath, Marcel Böhme, Gordon Fraser y Christian Holler, *The Fuzzing Book*, CISPA Helmholtz Center for Information Security. <https://www.fuzzingbook.org/>
- Michael Sutton, Adam Greene y Pedram Amini, *Fuzzing: Brute Force Vulnerability Discovery*, Addison-Wesley, 2007.
- Proyecto LLVM, «libFuzzer: a library for coverage-guided fuzz testing». <https://llvm.org/docs/LibFuzzer.html>
- Google, documentación de OSS-Fuzz. <https://google.github.io/oss-fuzz/>
- Michał Zalewski, American Fuzzy Lop. <https://lcamtuf.coredump.cx/afl/>
- The Go Authors, «Go Fuzzing». <https://go.dev/doc/security/fuzz/>
- Code Intelligence, Jazzer.js. <https://github.com/CodeIntelligenceTesting/jazzer.js>
- Wikipedia, «Fuzzing». <https://en.wikipedia.org/wiki/Fuzzing>
