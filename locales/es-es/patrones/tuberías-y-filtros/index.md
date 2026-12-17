---
title: Tuberías y filtros
slug: tuberías-y-filtros
category: architecture
kind: pattern
summary: Divide una tarea de procesamiento en una secuencia de pasos independientes (filtros) conectados por canales (tuberías), para que cada paso transforme un flujo de datos y lo pase al siguiente.
aliases:
  - Canalización
  - Arquitectura de tuberías y filtros
  - Pipes and Filters
  - Pipeline
  - Pipes-and-filters architecture
tags:
  - architecture-style
  - data-processing
  - streaming
  - composition
related:
  - canal-de-mensajes
  - cadena-de-responsabilidad
  - divisor
  - agregador
  - enriquecedor-de-contenido
  - contrapresión
  - hoja-de-ruta
  - consumidores-en-competencia
---
# Tuberías y filtros

## Resumen

Tuberías y filtros estructura un sistema que procesa un flujo de datos como una cadena de pasos de procesamiento pequeños e independientes. Cada filtro lee la entrada, la transforma y escribe la salida; las tuberías llevan los datos de un filtro al siguiente. Como los filtros no comparten nada más que el formato de los datos en la tubería, puedes reordenarlos, reemplazarlos, reutilizarlos, probarlos y escalarlos uno a la vez.

## También conocido como

Canalización (pipeline), arquitectura de tuberías y filtros. En Unix es simplemente «una [tubería](https://en.wikipedia.org/wiki/Pipeline_(Unix))»; en la ingeniería de datos a menudo aparece como una canalización ETL (extraer, transformar, cargar).

## Intención

Dividir una tarea que transforma datos en una secuencia de pasos autocontenidos con una interfaz uniforme, para que los pasos se puedan desarrollar, recombinar y desplegar de forma independiente, y para que los datos puedan fluir por ellos de forma incremental.

## Problema

Un distribuidor mayorista recibe cada noche archivos de pedidos de 300 clientes minoristas. Cada archivo es una exportación CSV (valores separados por comas), y la exportación de cada cliente es ligeramente distinta. Una sola función, `importOrders`, lee un archivo completo en memoria, lo analiza, corrige las peculiaridades de cada cliente, valida los SKU (unidades de mantenimiento de existencias), busca los precios, aplica los descuentos de contrato, calcula los impuestos e inserta filas en la base de datos de pedidos.

Esa función ya mide 1400 líneas. Cuando un cliente cambia su formato de fecha, alguien edita la mitad de la función y rompe el cálculo de descuentos para todos. Un archivo de 2 GB del cliente más grande deja a la importación sin memoria. Las búsquedas de precios son la parte lenta, pero no puedes ejecutar más en paralelo sin ejecutar más de todo. El equipo quiere reutilizar la lógica de validación en la API de pedidos en tiempo real, pero está enredada con el análisis de archivos. Y cuando una sola fila está mal formada, falla el archivo completo.

El trabajo es por naturaleza una secuencia de transformaciones. El código ha escondido esa secuencia dentro de un solo paso monolítico.

## Contexto y fuerzas

- **La tarea es una serie de transformaciones.** Cada etapa toma datos con una forma y produce datos con otra.
- **Los pasos cambian de forma independiente.** Las reglas de análisis cambian por cliente; las de precios, por contrato; las de impuestos, por jurisdicción.
- **Los pasos deberían ser reutilizables y recombinables.** El mismo filtro de validación pertenece a la importación nocturna y a la API en tiempo real.
- **Los datos pueden ser grandes o no tener fin.** Quieres procesar los registros a medida que llegan en lugar de cargarlo todo primero.
- **Las etapas tienen costes distintos.** Algunas son baratas y limitadas por CPU, otras lentas y limitadas por E/S, y quieres escalarlas por separado.
- **Los errores deben contenerse.** Un registro malo no debería detener el lote completo.
- **Compartir estado entre pasos es tentador** y socava todo lo anterior.

## Solución

Divide el procesamiento en **filtros**, cada uno de los cuales hace una transformación, y conéctalos con **tuberías**, cada una de las cuales lleva los datos de la salida de un filtro a la entrada del siguiente.

Los participantes, como se describen en *Pattern-Oriented Software Architecture* (POSA1) y en *Enterprise Integration Patterns*, son:

- **Fuente de datos**: produce el flujo de entrada (un lector de archivos, un consumidor de cola, un sensor).
- **Filtro**: lee de su entrada, transforma los datos (analizar, validar, enriquecer, convertir, agregar, descartar) y escribe en su salida. Un filtro no sabe qué filtro está antes ni después de él. Puede ser sin estado (un registro entra, un registro sale) o conservar estado local (ordenar, agrupar en lotes).
- **Tubería**: un búfer o canal entre dos filtros. Dentro del proceso puede ser una llamada a función, un iterador o un stream; entre procesos es una cola o un [Canal de mensajes](../canal-de-mensajes/). La tubería decide si los datos fluyen empujados o extraídos y cuánto almacena en búfer.
- **Sumidero de datos**: consume la salida final (una base de datos, un archivo, un mensaje saliente).
- **Canalización**: la composición de la fuente, los filtros y el sumidero, que normalmente se monta en un solo lugar.

La regla que lo hace funcionar: los filtros se comunican solo a través de las tuberías, usando un formato de datos acordado, y no comparten ningún otro estado.

En qué difiere de los patrones parecidos:

- En la [Cadena de responsabilidad](../cadena-de-responsabilidad/), cada manejador decide si atiende una solicitud y normalmente la atiende uno solo; en tuberías y filtros, cada filtro procesa cada elemento que le llega.
- Un [Interceptor](../interceptor/) o una pila de middleware envuelve una solicitud y su respuesta alrededor de un manejador central; una canalización fluye en un solo sentido, hacia un sumidero.
- La [Canalización de solicitudes](../canalización-de-solicitudes/) es una técnica de sistemas distribuidos para enviar varias solicitudes por una conexión sin esperar cada respuesta. Comparte la palabra «pipeline» y nada más.
- La [Arquitectura en capas](../arquitectura-en-capas/) apila niveles de abstracción que se llaman entre sí; tuberías y filtros encadena pares que se pasan los datos.

## Estructura

```mermaid
flowchart LR
    S[(Order files)] --> P1[Parse CSV]
    P1 -->|pipe| F2[Normalize customer quirks]
    F2 -->|pipe| F3[Validate]
    F3 -->|pipe| F4[Enrich with prices]
    F4 -->|pipe| F5[Batch]
    F5 -->|pipe| K[(Orders database)]
    F3 -. rejected rows .-> DL[(Rejects file)]
```

Los registros fluyen de izquierda a derecha. Cada caja es un filtro que solo conoce la forma del registro que llega por su tubería de entrada y la forma que escribe en su tubería de salida. El validador manda las filas malas por un canal lateral en lugar de hacer fallar la ejecución. Como las etapas se ejecutan de forma concurrente, un registro puede estar insertándose en la base de datos mientras los registros posteriores del mismo archivo todavía se analizan.

## Ejemplo

En TypeScript, los generadores asíncronos son filtros naturales: cada uno toma un `AsyncIterable` como tubería de entrada y produce valores con yield hacia su tubería de salida. Extraer desde el final de la cadena impulsa toda la canalización, así que un sumidero lento ralentiza naturalmente a la fuente: [Contrapresión](../contrapresión/) integrada.

```typescript
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";

type Filter<In, Out> = (input: AsyncIterable<In>) => AsyncIterable<Out>;

interface RawRow { line: number; fields: string[] }
interface OrderRow { line: number; customerId: string; sku: string; quantity: number; orderedOn: string }
interface PricedRow extends OrderRow { unitPriceCents: number; lineTotalCents: number }

// ---- source ----
async function* readLines(path: string): AsyncIterable<string> {
  const reader = createInterface({ input: createReadStream(path, "utf8"), crlfDelay: Infinity });
  for await (const line of reader) yield line;
}

// ---- filters ----
const parseCsv: Filter<string, RawRow> = async function* (lines) {
  let n = 0;
  for await (const line of lines) {
    n++;
    if (n === 1 || line.trim() === "") continue; // header or blank
    yield { line: n, fields: line.split(",").map((f) => f.trim()) };
  }
};

const normalize = (customerId: string): Filter<RawRow, OrderRow> =>
  async function* (rows) {
    for await (const { line, fields } of rows) {
      const [sku = "", qty = "", date = ""] = fields;
      // This customer exports dates as DD/MM/YYYY; everyone else uses ISO 8601.
      const orderedOn = /^\d{2}\/\d{2}\/\d{4}$/.test(date) ? date.split("/").reverse().join("-") : date;
      yield { line, customerId, sku: sku.toUpperCase(), quantity: Number(qty), orderedOn };
    }
  };

const validate = (reject: (row: OrderRow, reason: string) => void): Filter<OrderRow, OrderRow> =>
  async function* (rows) {
    for await (const row of rows) {
      if (!/^[A-Z0-9-]{3,20}$/.test(row.sku)) reject(row, "bad SKU");
      else if (!Number.isInteger(row.quantity) || row.quantity <= 0) reject(row, "bad quantity");
      else if (Number.isNaN(Date.parse(row.orderedOn))) reject(row, "bad date");
      else yield row;
    }
  };

const enrichWithPrices = (lookup: (skus: string[]) => Promise<Map<string, number>>): Filter<OrderRow, PricedRow> =>
  async function* (rows) {
    for await (const chunk of batch<OrderRow>(100)(rows)) {
      const prices = await lookup([...new Set(chunk.map((r) => r.sku))]); // one call per 100 rows
      for (const row of chunk) {
        const unitPriceCents = prices.get(row.sku);
        if (unitPriceCents === undefined) continue; // no price on file: skip (a real system would reject it)
        yield { ...row, unitPriceCents, lineTotalCents: unitPriceCents * row.quantity };
      }
    }
  };

function batch<T>(size: number): Filter<T, T[]> {
  return async function* (items) {
    let current: T[] = [];
    for await (const item of items) {
      current.push(item);
      if (current.length === size) { yield current; current = []; }
    }
    if (current.length > 0) yield current;
  };
}

// ---- composition ----
function pipe<A, B>(source: AsyncIterable<A>, f1: Filter<A, B>): AsyncIterable<B>;
function pipe<A, B, C>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>): AsyncIterable<C>;
function pipe<A, B, C, D>(source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>): AsyncIterable<D>;
function pipe<A, B, C, D, E>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>,
): AsyncIterable<E>;
function pipe<A, B, C, D, E, F>(
  source: AsyncIterable<A>, f1: Filter<A, B>, f2: Filter<B, C>, f3: Filter<C, D>, f4: Filter<D, E>, f5: Filter<E, F>,
): AsyncIterable<F>;
function pipe(source: AsyncIterable<unknown>, ...filters: Filter<any, any>[]): AsyncIterable<unknown> {
  return filters.reduce((stream, filter) => filter(stream), source);
}
```

Montar la importación nocturna ahora es una descripción corta y legible del proceso. El sumidero inserta 500 filas por viaje de ida y vuelta a la base de datos.

```typescript
interface OrderStore { insertMany(rows: PricedRow[]): Promise<void> }
declare const orderStore: OrderStore;
declare function lookupPrices(skus: string[]): Promise<Map<string, number>>;

async function importCustomerFile(path: string, customerId: string): Promise<{ imported: number; rejected: number }> {
  const rejects: string[] = [];
  const onReject = (row: OrderRow, reason: string) => rejects.push(`${path}:${row.line} ${reason}`);

  const batches = pipe(
    readLines(path),
    parseCsv,
    normalize(customerId),
    validate(onReject),
    enrichWithPrices(lookupPrices),
    batch<PricedRow>(500),
  );

  let imported = 0;
  for await (const rows of batches) {
    await orderStore.insertMany(rows); // sink
    imported += rows.length;
  }
  if (rejects.length > 0) console.warn(`${rejects.length} rows rejected`, rejects.slice(0, 5));
  return { imported, rejected: rejects.length };
}

const result = await importCustomerFile("/data/inbound/acme-hardware-2026-12-10.csv", "cust-0042");
console.log(result);
```

La API de pedidos en tiempo real reutiliza `validate` y `enrichWithPrices` alimentándolos con un flujo de un elemento. Un cliente nuevo con otro formato de fecha necesita un filtro `normalize` distinto y nada más. Cada filtro se puede probar pasándole un array (convertido en un iterable asíncrono) y juntando la salida. La memoria se mantiene plana con un archivo de 2 GB, porque solo unos cuantos lotes están en tránsito a la vez.

## Cuándo usarlo

- El trabajo es una secuencia de transformaciones sobre un flujo de registros, mensajes o eventos.
- Los pasos cambian a ritmos distintos o por razones distintas, y quieres cambiar uno sin tocar los demás.
- Los mismos pasos deberían reutilizarse en varias canalizaciones (lotes y tiempo real, varios clientes, varios formatos).
- Los datos son grandes o no tienen fin y deberían procesarse de forma incremental.
- Las etapas tienen costes muy distintos, y quieres escalar las lentas de forma independiente, por ejemplo ejecutando varias instancias como [Consumidores en competencia](../consumidores-en-competencia/) sobre una cola entre etapas.
- Construyes compiladores, procesamiento de medios, procesamiento de logs o trabajos ETL, donde el procesamiento por etapas es la forma natural.

## Cuándo no usarlo

- Los pasos necesitan compartir mucho estado mutable o tomar decisiones según los resultados intermedios de los otros; considera una [Pizarra](../pizarra/) o un modelo de dominio simple.
- La interacción es de solicitud y respuesta con lógica que se ramifica, no un flujo de datos en un solo sentido.
- Cada paso es trivial y el coste de las tuberías (serialización, colas, búferes) dominaría el trabajo real.
- Necesitas una transacción que abarque todos los pasos; una canalización confirma etapa por etapa, y un fallo parcial deja resultados parciales.
- El orden de los pasos cambia por mensaje de formas complejas; una [Hoja de ruta](../hoja-de-ruta/) o un gestor de procesos gestiona mejor las rutas dinámicas que una canalización fija.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cada filtro es pequeño, enfocado y se puede probar por separado | Los datos deben convertirse desde y hacia el formato de la tubería en cada frontera |
| Los filtros se pueden reordenar, reemplazar y reutilizar | Compartir estado entre filtros es incómodo por diseño |
| El procesamiento incremental mantiene plana la memoria con entradas grandes | El manejo de errores entre etapas necesita un diseño deliberado |
| Las etapas pueden ejecutarse de forma concurrente y escalar de forma independiente | Muchas etapas pequeñas agregan latencia y coste de búferes |
| Las canalizaciones se leen como una descripción del proceso | Depurar el recorrido de un registro por etapas distribuidas requiere trazas |
| Encaja de forma natural tanto con streaming como con lotes | No hay un lugar natural para una transacción que abarque todos los pasos |

La tensión central está entre la independencia y la coordinación. Los filtros son valiosos justamente porque no saben nada unos de otros, y eso es lo que te permite reorganizarlos y escalarlos. Esa misma ignorancia hace más difíciles las necesidades transversales: un filtro no puede hacerle fácilmente una pregunta a uno anterior, deshacer lo que hizo uno posterior ni saber el tamaño total del flujo. Cuando esas necesidades son ocasionales, lleva el contexto necesario dentro de los datos mismos (agrega campos a medida que fluyen los registros). Cuando son centrales, probablemente el problema no es una canalización.

## Notas de implementación

- **Define primero el formato de la tubería.** Un tipo de registro estable, o un esquema para los mensajes entre procesos, es lo que hace intercambiables los filtros.
- **Decide entre empujar o extraer.** Las tuberías basadas en extraer (iteradores, generadores asíncronos, streams reactivos con demanda) dan contrapresión gratis. Las basadas en empujar necesitan búferes acotados, o un productor rápido agotará la memoria.
- **Desvía los datos malos, no revientes.** Manda los elementos rechazados a un canal lateral, a un archivo de rechazos o a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/), con suficiente contexto para volver a procesarlos.
- **Mantén los filtros sin estado cuando puedas.** Los filtros sin estado escalan simplemente ejecutando más copias. Los que tienen estado (ordenar, quitar duplicados, agregar por ventanas) necesitan cuidado al paralelizarse.
- **Divide y recombina de forma deliberada.** Un [Divisor](../divisor/) rompe un mensaje en muchos, un [Agregador](../agregador/) combina muchos en uno, y un [Enriquecedor de contenido](../enriquecedor-de-contenido/) es el nombre de EIP para filtros como `enrichWithPrices`.
- **Entre procesos, la tubería es una cola.** Pon una cola durable entre las etapas que se ejecutan como servicios separados, y haz idempotente cada filtro para que los mensajes reentregados sean inofensivos.
- **Hazla observable.** Cuenta los elementos que entran y salen de cada filtro y propaga un ID de correlación, para que puedas ver dónde se ralentizan o desaparecen los registros.

## Usos conocidos

- Los shells de Unix conectan programas con `|`, el sistema canónico de tuberías y filtros: `grep ERROR app.log | cut -d' ' -f3 | sort | uniq -c`.
- Los compiladores se estructuran clásicamente en fases: análisis léxico, análisis sintáctico, análisis semántico, optimización, generación de código.
- Los streams de Node.js y la WHATWG Streams API de los navegadores ofrecen streams legibles, de transformación y escribibles con composición mediante `pipe` o `pipeThrough` y contrapresión.
- GStreamer y los grafos de filtros de FFmpeg procesan audio y vídeo como cadenas de elementos.
- Apache Beam, Apache Flink y Kafka Streams expresan el procesamiento de datos como canalizaciones de transformaciones.
- Las plataformas de integración empresarial como Apache Camel componen rutas de mensajes a partir de filtros conectados por canales.

## Patrones relacionados

- [Canal de mensajes](../canal-de-mensajes/): la tubería cuando los filtros se ejecutan en procesos separados.
- [Cadena de responsabilidad](../cadena-de-responsabilidad/): una cadena donde normalmente un solo manejador atiende la solicitud; en una canalización cada filtro procesa cada elemento.
- [Divisor](../divisor/) y [Agregador](../agregador/): filtros que cambian la cardinalidad del flujo.
- [Enriquecedor de contenido](../enriquecedor-de-contenido/): un filtro que agrega datos de una fuente externa.
- [Contrapresión](../contrapresión/): cómo un filtro lento más adelante ralentiza a los anteriores en lugar de verse abrumado.
- [Hoja de ruta](../hoja-de-ruta/): una canalización cuya secuencia de filtros se elige por mensaje.
- [Consumidores en competencia](../consumidores-en-competencia/): escala un filtro lento ejecutando varias instancias sobre un mismo canal de entrada.
- [Pizarra](../pizarra/): una alternativa para problemas donde los pasos no se pueden acomodar en un orden fijo.

## Referencias y lecturas adicionales

- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. El patrón «Pipes and Filters». <https://www.wiley.com/en-us/Pattern-Oriented+Software+Architecture%2C+Volume+1%2C+A+System+of+Patterns-p-9780471958697>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. «Pipes and Filters». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/PipesAndFilters.html>
- Microsoft, «Pipes and Filters pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/pipes-and-filters>
- David Garlan y Mary Shaw, «An Introduction to Software Architecture», informe técnico de Carnegie Mellon University CMU-CS-94-166, 1994. Usa tuberías y filtros como primer ejemplo de un estilo arquitectónico. <https://www.cs.cmu.edu/afs/cs/project/able/www/paper_abstracts/intro_softarch.html>
- Documentación de Node.js, «Stream». <https://nodejs.org/api/stream.html>
- MDN Web Docs, «Streams API». <https://developer.mozilla.org/en-US/docs/Web/API/Streams_API>
- Wikipedia, «Pipeline (software)». <https://en.wikipedia.org/wiki/Pipeline_(software)>
- Wikipedia, «Unix philosophy». <https://en.wikipedia.org/wiki/Unix_philosophy>
