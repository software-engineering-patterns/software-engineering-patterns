---
title: MapReduce
slug: mapreduce
category: data
kind: pattern
summary: Procesa en paralelo un conjunto de datos enorme mapeando cada registro a pares clave-valor, agrupando los pares por clave entre máquinas y reduciendo cada grupo a un resultado.
aliases:
  - Mapear y reducir
  - MapReduce
  - Map-Reduce
  - Map and Reduce
tags:
  - batch
  - distributed-systems
  - parallelism
  - big-data
related:
  - bifurcación-unión
  - dispersión-recolección
  - procesamiento-de-flujos
  - tuberías-y-filtros
  - particiones-fijas
  - extraer-transformar-cargar
  - lago-de-datos
  - orquestador-trabajadores
---
# MapReduce

## Resumen

MapReduce es un modelo de programación para el procesamiento por lotes de datos demasiado grandes para una sola máquina. Escribes dos funciones: `map`, que convierte cada registro de entrada en cero o más pares clave-valor, y `reduce`, que recibe todos los valores de una clave y produce una salida. Un framework ejecuta muchos mapeadores en paralelo, redistribuye su salida para que cada valor de una clave dada llegue al mismo reductor, y se encarga por ti del particionado, la planificación y los fallos de las máquinas.

## También conocido como

Map-Reduce, mapear y reducir (map and reduce). El nombre se toma de las operaciones [map](https://en.wikipedia.org/wiki/Map_(higher-order_function)) y [fold](https://en.wikipedia.org/wiki/Fold_(higher-order_function)) de la programación funcional. «MapReduce» también nombra el sistema original de Google y la implementación de Hadoop; esta página trata del patrón.

## Intención

Permitir que las personas desarrolladoras comunes expresen cómputos paralelos a gran escala como dos funciones simples y sin efectos secundarios, mientras el framework se encarga de la distribución, el movimiento de datos y la tolerancia a fallos.

## Problema

Una tienda en línea guarda dos años de registros de acceso de sus servidores web en un sistema de archivos distribuido: unos 40 terabytes en miles de archivos comprimidos. El equipo de comercialización hace una pregunta simple: para cada producto, ¿cuántos visitantes distintos vieron su página cada día, y cuántos de esos visitantes lo añadieron a su carrito?

En una sola máquina, un script que lee 40 terabytes de forma secuencial a unos cuantos cientos de megabytes por segundo necesita días, antes de contar nada. Guardar en memoria los conjuntos de visitantes por producto y por día es imposible. Así que el equipo escribe un programa distribuido: repartir los archivos entre 200 máquinas, que cada una cuente localmente y luego combinar. En una semana están lidiando con divisiones desiguales, una máquina que muere a la mitad y pierde sus conteos parciales, un paso de combinación que a su vez es demasiado grande para una sola máquina, y la constatación de que la siguiente pregunta (los principales sitios de referencia por categoría) necesita escribir otra vez la misma fontanería.

La lógica de conteo son veinte líneas. La lógica de distribución, recuperación y movimiento de datos son miles, y es la misma para cada pregunta.

## Contexto y fuerzas

- **Los datos exceden una máquina.** Tanto el tiempo de lectura como la memoria te obligan a repartir el trabajo.
- **Las máquinas fallan.** Con cientos de nodos, un fallo durante un proceso de varias horas es lo esperado, no lo excepcional.
- **Mover datos es caro.** El ancho de banda de red es más escaso que el ancho de banda del disco local, así que el cómputo debería ir hacia los datos.
- **La mayoría de los análisis comparten una forma.** Extraer algo por registro, agrupar por una clave, agregar por grupo.
- **Las personas desarrolladoras no son expertas en sistemas distribuidos.** El modelo debe ser lo bastante simple para que quienes desarrollan aplicaciones escriban procesos correctos.
- **El rendimiento le gana a la latencia.** Los resultados en minutos u horas son aceptables para las preguntas por lotes.

## Solución

Estructura el cómputo como dos funciones puras que proporciona la persona usuaria, y deja que un framework las ejecute.

- **Map**: `(inputKey, inputValue) -> list of (k2, v2)`. Se llama una vez por registro de entrada, de forma independiente, en paralelo a través de las divisiones de la entrada.
- **Shuffle** (redistribución): lo hace el framework. Particiona la salida de map por clave (normalmente `hash(k2) mod R` para R reductores), ordena cada partición por clave y la mueve por la red a su reductor.
- **Reduce**: `(k2, list of v2) -> list of output values`. Se llama una vez por clave distinta con cada valor emitido para esa clave.

Dos funciones opcionales mejoran la eficiencia:

- **Combinador**: un reduce local por mapeador que preagrega antes de la redistribución, válido cuando la operación de reducción es [asociativa](https://en.wikipedia.org/wiki/Associative_property) y conmutativa (sumas, conteos, máximos).
- **Particionador**: reemplaza el particionado por hash predeterminado, por ejemplo, para enviar todas las claves de un cliente a un solo reductor, o para equilibrar un espacio de claves sesgado.

El framework proporciona el resto. Un coordinador (el artículo de Google lo llama el maestro) divide la entrada, planifica las tareas de map en las máquinas que ya tienen los datos (localidad de datos), rastrea el progreso, vuelve a ejecutar las tareas de los trabajadores que fallan e inicia tareas «de respaldo» duplicadas para las rezagadas cerca del final de un proceso. Como map y reduce son deterministas y sin efectos secundarios, volver a ejecutar una tarea siempre es seguro, que es lo que hace funcionar este modelo simple de recuperación.

## Estructura

```mermaid
flowchart LR
    I1[Split 1] --> M1[Map + combine]
    I2[Split 2] --> M2[Map + combine]
    I3[Split 3] --> M3[Map + combine]
    M1 -->|partition 0| R1[Reduce 0]
    M1 -->|partition 1| R2[Reduce 1]
    M2 -->|partition 0| R1
    M2 -->|partition 1| R2
    M3 -->|partition 0| R1
    M3 -->|partition 1| R2
    R1 --> O1[(Output part 0)]
    R2 --> O2[(Output part 1)]
    C[Coordinator] -.schedules, retries.-> M1
    C -.-> R1
```

Cada división de la entrada va a una tarea de map. Cada tarea de map escribe su salida en R particiones en el disco local. En la redistribución, cada reductor obtiene su partición de cada mapeador, las fusiona y las ordena por clave, y llama a `reduce` una vez por clave. El coordinador vigila todo y vuelve a planificar cualquier tarea cuyo trabajador desaparezca. La salida es un archivo por reductor.

## Ejemplo

El TypeScript de abajo implementa el modelo en un solo proceso para que las piezas móviles sean visibles: una definición genérica de proceso, un ejecutor que paraleliza las tareas de map, un combinador opcional, el particionado por hash y una redistribución. Luego define el proceso de vistas de productos del problema. En un clúster real el ejecutor sería Hadoop, Spark o un servicio gestionado, pero el código del proceso se vería casi igual.

```typescript
interface MapReduceJob<In, K, V, Out> {
  map(record: In, emit: (key: K, value: V) => void): void;
  combine?(key: K, values: V[]): V;           // must be associative and commutative
  reduce(key: K, values: V[]): Out;
  keyToString(key: K): string;                // stable encoding for partitioning and grouping
}

function hashString(s: string): number {
  let h = 2166136261; // FNV-1a
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export async function runMapReduce<In, K, V, Out>(
  job: MapReduceJob<In, K, V, Out>,
  splits: AsyncIterable<In>[],
  reducers: number,
): Promise<Map<string, Out>> {
  // Map phase: one task per split, run concurrently. Each task returns R partitions.
  const mapOutputs = await Promise.all(splits.map(async (split) => {
    const local = new Map<string, { key: K; values: V[] }>();
    for await (const record of split) {
      job.map(record, (key, value) => {
        const k = job.keyToString(key);
        const group = local.get(k) ?? { key, values: [] };
        group.values.push(value);
        local.set(k, group);
      });
    }
    const partitions: Map<string, { key: K; values: V[] }>[] = Array.from({ length: reducers }, () => new Map());
    for (const [k, group] of local) {
      const values = job.combine ? [job.combine(group.key, group.values)] : group.values;
      partitions[hashString(k) % reducers].set(k, { key: group.key, values });
    }
    return partitions;
  }));

  // Shuffle and reduce: reducer r pulls partition r from every map task.
  const results = new Map<string, Out>();
  for (let r = 0; r < reducers; r++) {
    const merged = new Map<string, { key: K; values: V[] }>();
    for (const partitions of mapOutputs) {
      for (const [k, group] of partitions[r]) {
        const target = merged.get(k) ?? { key: group.key, values: [] };
        target.values.push(...group.values);
        merged.set(k, target);
      }
    }
    for (const k of [...merged.keys()].sort()) {
      const { key, values } = merged.get(k)!;
      results.set(k, job.reduce(key, values));
    }
  }
  return results;
}

// The application job: distinct viewers and add-to-cart conversions per product per day.
interface AccessLogLine { timestamp: string; visitorId: string; path: string; method: string }
type ProductDay = { productId: string; day: string };
type Signal = { viewers: Set<string>; adders: Set<string> };

const productPage = /^\/products\/([A-Za-z0-9-]+)$/;
const addToCart = /^\/cart\/items\/([A-Za-z0-9-]+)$/;

export const productEngagementJob: MapReduceJob<AccessLogLine, ProductDay, Signal, { viewers: number; adders: number; conversion: number }> = {
  map(line, emit) {
    const day = line.timestamp.slice(0, 10);
    const view = line.method === "GET" ? productPage.exec(line.path) : null;
    if (view) emit({ productId: view[1], day }, { viewers: new Set([line.visitorId]), adders: new Set() });
    const add = line.method === "POST" ? addToCart.exec(line.path) : null;
    if (add) emit({ productId: add[1], day }, { viewers: new Set(), adders: new Set([line.visitorId]) });
  },
  combine(_key, values) {
    // Set union is associative and commutative, so local pre-aggregation is safe.
    return values.reduce((acc, v) => ({
      viewers: new Set([...acc.viewers, ...v.viewers]),
      adders: new Set([...acc.adders, ...v.adders]),
    }));
  },
  reduce(key, values) {
    const all = productEngagementJob.combine!(key, values);
    const viewers = all.viewers.size;
    const adders = [...all.adders].filter((v) => all.viewers.has(v)).length;
    return { viewers, adders, conversion: viewers === 0 ? 0 : adders / viewers };
  },
  keyToString: (k) => `${k.productId}|${k.day}`,
};

// Usage
declare function readLogSplit(path: string): AsyncIterable<AccessLogLine>;
const splits = ["logs/2026-12-01/part-000.gz", "logs/2026-12-01/part-001.gz"].map(readLogSplit);
const report = await runMapReduce(productEngagementJob, splits, 8);
console.log(report.get("sofa-oslo-3|2026-12-01"));
```

Fíjate en lo que escribe quien crea el proceso: tres funciones pequeñas sin conocimiento de máquinas, redes ni fallos. El combinador es seguro porque a la unión de conjuntos no le importan ni el agrupamiento ni el orden. Fíjate también en una debilidad clásica: enviar los conjuntos de visitantes es caro para los productos populares. En producción emitirías `(productId, day, visitorId)` como clave en un primer proceso para deduplicar, y luego contarías en un segundo proceso, o usarías un contador aproximado de distintos como HyperLogLog.

## Cuándo usarlo

- Necesitas procesar conjuntos de datos demasiado grandes para una sola máquina, por lotes, con resultados en minutos u horas.
- El cómputo encaja con la forma «transformar cada registro, agrupar por clave, agregar cada grupo», como contar, indexar, unir o construir índices invertidos.
- El trabajo es [vergonzosamente paralelo](https://en.wikipedia.org/wiki/Embarrassingly_parallel) por registro, y la agregación por clave puede avanzar de forma independiente.
- Ejecutas sobre máquinas comunes donde los fallos son rutina y deben gestionarse automáticamente.
- Quieres un modelo simple y restringido que muchas personas desarrolladoras puedan usar correctamente.

## Cuándo no usarlo

- Necesitas resultados de baja latencia o continuos; usa [Procesamiento de flujos](../procesamiento-de-flujos/).
- El algoritmo es iterativo (algoritmos de grafos, entrenamiento de aprendizaje automático) y encadenaría docenas de procesos que escriben cada uno en disco; los motores de flujo de datos como Apache Spark mantienen los datos intermedios en memoria y encajan mucho mejor.
- Los datos caben cómodamente en una sola máquina. Un solo proceso, o una base de datos columnar, será más rápido y mucho más simple.
- Puedes expresar la consulta en SQL contra un motor de almacén de datos o de lakehouse que ya la paraleliza por ti.
- El trabajo necesita coordinación fina o estado mutable compartido entre tareas; considera [Bifurcación-unión](../bifurcación-unión/) dentro de una sola máquina o un diseño distribuido distinto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Escala a miles de máquinas con un modelo de programación muy simple | Latencia alta: cada proceso es un lote completo con escrituras a disco entre etapas |
| Tolerancia a fallos automática volviendo a ejecutar tareas deterministas | Los algoritmos iterativos y de varias etapas se convierten en largas cadenas de procesos |
| Mueve el cómputo hacia los datos, ahorrando ancho de banda de red | La redistribución es cara y sensible al sesgo de las claves |
| Las funciones puras hacen los procesos fáciles de probar y de razonar | Restrictivo: muchos cómputos necesitan contorsiones incómodas para encajar |
| Funciona sobre hardware común y almacenamiento barato | En la práctica lo han reemplazado en gran medida los motores de flujo de datos y de SQL de más alto nivel |

La tensión central es la simplicidad frente a la expresividad. MapReduce tuvo éxito porque el modelo está tan restringido que un framework puede paralelizar y recuperar cualquier cosa escrita en él. La misma restricción hace torpes y lentos los pipelines de varios pasos, porque cada paso materializa su salida. Por eso la mayor parte del trabajo nuevo usa motores de flujo de datos (Spark, Flink, Apache Beam) o motores SQL que compilan las consultas en grafos de etapas al estilo de map y de reduce. El patrón sigue vivo dentro de esos sistemas aunque nadie escriba a mano una función `reduce`.

## Notas de implementación

- **Mantén deterministas map y reduce.** Nada de números aleatorios, relojes ni llamadas externas cuyos resultados cambien, o las tareas que se vuelvan a ejecutar producirán una salida distinta.
- **Usa combinadores para los agregados asociativos.** A menudo reducen el volumen de la redistribución en órdenes de magnitud.
- **Cuidado con el sesgo.** Una clave muy caliente (un visitante bot, un ID de producto nulo) envía la mayoría de los datos a un solo reductor y atasca el proceso. Filtra, añade sal a la clave o usa un particionador personalizado.
- **Escribe la salida de forma atómica.** Los reductores escriben en archivos temporales y los renombran al tener éxito, para que una tarea reintentada nunca deje una salida parcial.
- **Encadena los procesos a propósito.** Los pipelines complejos se convierten en secuencias de procesos; un orquestador debería rastrear sus dependencias, como en [Tuberías y filtros](../tuberías-y-filtros/).
- **Prueba localmente.** Como el modelo es puro, un ejecutor en memoria como el de arriba es un excelente arnés de pruebas para la lógica de los procesos.

## Usos conocidos

- El sistema MapReduce original de Google, descrito por Jeffrey Dean y Sanjay Ghemawat en 2004, que Google usó para construir su índice de búsqueda web, entre muchas otras tareas.
- Apache Hadoop MapReduce, la implementación de código abierto que, junto con HDFS, definió el ecosistema temprano de big data.
- Apache Spark, Apache Flink y Apache Beam generalizan el modelo en grafos de operadores que incluyen `map`, `flatMap`, `groupByKey` y `reduceByKey`.
- Apache CouchDB usa funciones map y reduce para definir sus vistas.
- MongoDB ofrecía un comando `mapReduce`, que después se declaró obsoleto en favor de su pipeline de agregación.

## Patrones relacionados

- [Bifurcación-unión](../bifurcación-unión/): divide el trabajo de forma recursiva entre hilos en una sola máquina; MapReduce lo divide entre máquinas y añade una redistribución por clave.
- [Dispersión-recolección](../dispersión-recolección/): envía una solicitud a muchos respondedores y agrega las respuestas; MapReduce particiona datos, no solicitudes.
- [Orquestador-trabajadores](../orquestador-trabajadores/): la forma de coordinador y trabajadores que siguen el maestro y las tareas de MapReduce.
- [Procesamiento de flujos](../procesamiento-de-flujos/): la contraparte continua, que procesa datos ilimitados a medida que llegan.
- [Particiones fijas](../particiones-fijas/): la técnica de particionado detrás de la asignación hash-mod-R de la redistribución.
- [Tuberías y filtros](../tuberías-y-filtros/): el estilo más amplio para encadenar etapas de procesamiento, que siguen los pipelines de MapReduce de varios procesos.
- [Extraer, transformar, cargar](../extraer-transformar-cargar/): los procesos de MapReduce eran un motor de transformación común para el ETL a gran escala.
- [Lago de datos](../lago-de-datos/): el tipo de almacenamiento del que normalmente leen y en el que escriben los procesos de MapReduce.

## Referencias y lecturas adicionales

- Jeffrey Dean y Sanjay Ghemawat, «MapReduce: Simplified Data Processing on Large Clusters», OSDI 2004. <https://research.google/pubs/mapreduce-simplified-data-processing-on-large-clusters/>
- Jeffrey Dean y Sanjay Ghemawat, «MapReduce: Simplified Data Processing on Large Clusters», *Communications of the ACM* 51(1), 2008. <https://doi.org/10.1145/1327452.1327492>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 10, «Batch Processing». <https://dataintensive.net/>
- Tom White, *Hadoop: The Definitive Guide*, 4.ª edición, O'Reilly Media, 2015. <https://www.oreilly.com/library/view/hadoop-the-definitive/9781491901687/>
- Jimmy Lin y Chris Dyer, *Data-Intensive Text Processing with MapReduce*, Morgan & Claypool, 2010.
- Matei Zaharia et al., «Resilient Distributed Datasets: A Fault-Tolerant Abstraction for In-Memory Cluster Computing», NSDI 2012. <https://www.usenix.org/conference/nsdi12/technical-sessions/presentation/zaharia>
- Apache Hadoop, «MapReduce Tutorial». <https://hadoop.apache.org/docs/stable/hadoop-mapreduce-client/hadoop-mapreduce-client-core/MapReduceTutorial.html>
- Wikipedia, «MapReduce». <https://en.wikipedia.org/wiki/MapReduce>
