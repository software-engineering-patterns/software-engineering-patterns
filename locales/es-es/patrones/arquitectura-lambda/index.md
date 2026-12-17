---
title: Arquitectura lambda
slug: arquitectura-lambda
category: data
kind: pattern
summary: Procesa dos veces un conjunto de datos maestro inmutable, con una capa de lotes lenta y exacta y una capa de velocidad rápida y aproximada, y fusiona sus vistas en el momento de la consulta.
aliases:
  - Lambda
  - Lambda Architecture
tags:
  - big-data
  - stream-processing
  - batch-processing
  - analytics
related:
  - arquitectura-kappa
  - procesamiento-de-flujos
  - mapreduce
  - fuente-de-eventos
  - vista-materializada
  - lago-de-datos
  - lakehouse-de-datos
  - segregación-de-responsabilidades-de-comandos-y-consultas
---
# Arquitectura lambda

## Resumen

La Arquitectura lambda, descrita por Nathan Marz, calcula resultados sobre big data con dos caminos paralelos. Una capa de lotes recalcula periódicamente vistas completas y exactas a partir de un registro inmutable de todos los datos recibidos. Una capa de velocidad procesa solo los datos recientes, de forma incremental y con baja latencia, para cubrir las horas a las que la capa de lotes todavía no ha llegado. Una capa de servicio responde las consultas fusionando la vista de lotes con la vista en tiempo real.

## También conocido como

Lambda. El nombre no tiene relación con AWS Lambda ni con las expresiones lambda de los lenguajes de programación, aunque el patrón sí se apoya en una idea funcional: cada vista es una función pura de todos los datos.

## Intención

Dar respuestas de baja latencia sobre conjuntos de datos muy grandes y en crecimiento continuo mientras el sistema se mantiene robusto ante los errores humanos y de software, haciendo que el resultado autoritativo sea un recálculo puro a partir de datos crudos inmutables y confinando el procesamiento rápido, incremental y propenso a errores a una ventana pequeña y desechable.

## Problema

Una plataforma de publicidad debe mostrar a cada anunciante cuántas impresiones y clics recibieron sus campañas, por hora, en los últimos 90 días. El tráfico ronda el millón de eventos por segundo. Los anunciantes esperan que las cifras de hoy se actualicen en segundos, y se les factura a partir de esas mismas cifras, así que los totales deben ser correctos.

El primer diseño usaba un procesador de flujos incremental que actualizaba contadores en una base de datos por cada evento. Era rápido, y falló exactamente de las formas en que fallan los sistemas incrementales. Un despliegue con un error contó dos veces los clics durante dos horas; los contadores corruptos no pudieron repararse porque los eventos crudos no se habían conservado. Una partición de red causó reintentos que se aplicaron dos veces. Cada cambio de esquema requería una migración cuidadosa en su lugar de miles de millones de contadores mutables.

Un diseño puramente por lotes, que recalculara todo a partir de los registros crudos cada pocas horas con [MapReduce](../mapreduce/), sería correcto y reparable pero iría horas por detrás, lo que el producto no puede aceptar.

## Contexto y fuerzas

- **Latencia frente a corrección.** Las personas usuarias quieren cifras frescas; la facturación las quiere exactas.
- **Tolerancia a los errores humanos.** Los errores van a llegar a producción. Si la única copia de la verdad es un estado mutable que un error corrompió, la recuperación es imposible.
- **Escala.** El volumen de datos descarta recalcular todo en cada consulta.
- **Las herramientas de la época.** Cuando se describió el patrón (alrededor de 2011), los procesadores de flujos como [Apache Storm](https://en.wikipedia.org/wiki/Apache_Storm) ofrecían entrega al menos una vez y poco soporte para un estado exactamente una vez o para el reprocesamiento, mientras que los procesos por lotes de [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) eran fiables pero lentos.
- **Coste operativo.** Cada camino de procesamiento adicional debe construirse, desplegarse, monitorizarse y mantenerse consistente con los demás.

## Solución

Divide el sistema en tres capas alrededor de un conjunto de datos maestro inmutable.

- **Capa de lotes.** Guarda el conjunto de datos maestro: cada evento crudo, de solo anexión, nunca actualizado. Ejecuta periódicamente procesos de [procesamiento por lotes](https://en.wikipedia.org/wiki/Batch_processing) que recalculan desde cero las vistas de lotes, como funciones puras de todos los datos. Como el recálculo empieza cada vez desde los datos crudos, un error se corrige arreglando el código y volviendo a ejecutar.
- **Capa de servicio.** Indexa y sirve las vistas de lotes para lecturas aleatorias. La capa de lotes la carga de forma masiva y la intercambia de forma atómica cuando una vista de lotes nueva está lista, así que no necesita escrituras aleatorias.
- **Capa de velocidad.** Consume el mismo flujo de eventos con [Procesamiento de flujos](../procesamiento-de-flujos/) y mantiene vistas en tiempo real que cubren solo los datos más nuevos que la última ejecución de lotes completada. Sus vistas son incrementales y pueden ser aproximadas. Cuando una ejecución de lotes se pone al día, el estado correspondiente de la capa de velocidad se descarta, así que cualquier error en él dura poco.

Una consulta fusiona las dos: resultado = fusionar(vista de lotes, vista en tiempo real). La ecuación fundamental del libro de Marz y Warren es consulta = función(todos los datos), con las capas de lotes y de velocidad como dos formas de calcular esa función sobre rangos de tiempo distintos.

## Estructura

```mermaid
flowchart LR
    E[Event stream] --> M[(Master dataset: immutable, append-only)]
    E --> SL[Speed layer: incremental stream processing]
    M --> BL[Batch layer: recompute views from all data]
    BL --> SV[(Serving layer: batch views)]
    SL --> RT[(Real-time views)]
    Q[Query] --> SV
    Q --> RT
    SV --> MG{Merge}
    RT --> MG
    MG --> A[Answer]
```

Cada evento va a dos lugares: se anexa al conjunto de datos maestro y lo procesa la capa de velocidad. La capa de lotes se ejecuta según un calendario; cada ejecución produce vistas completas hasta una marca de tiempo de horizonte. La capa de velocidad cubre todo lo posterior a ese horizonte. En el momento de la consulta, la capa de servicio devuelve los resultados de lotes hasta el horizonte y les suma los resultados en tiempo real posteriores. Cuando termina la siguiente ejecución de lotes, el horizonte avanza y la capa de velocidad descarta el estado que ya no necesita.

## Ejemplo

El TypeScript de abajo muestra la lógica del lado de las consultas que hace funcionar a Lambda, para contar los clics de las campañas por hora: una vista de lotes con un horizonte, una capa de velocidad que cuenta solo los eventos posteriores al horizonte y vence su estado cuando el horizonte se mueve, y una consulta que los fusiona. El cálculo por lotes en sí se ejecutaría como un proceso de Spark o MapReduce sobre el conjunto de datos maestro; aquí es una función pura para que su papel quede claro.

```typescript
interface ClickEvent {
  eventId: string;
  campaignId: string;
  occurredAt: number; // epoch milliseconds
}

type HourKey = `${string}@${number}`; // campaignId@hourStartMs

const HOUR = 3_600_000;
const hourOf = (ms: number): number => Math.floor(ms / HOUR) * HOUR;
const keyOf = (campaignId: string, hourStart: number): HourKey => `${campaignId}@${hourStart}`;

interface BatchView {
  horizon: number; // complete for every event with occurredAt < horizon
  counts: ReadonlyMap<HourKey, number>;
}

/** Batch layer: a pure function of the whole master dataset. Rerun to fix bugs. */
function computeBatchView(masterDataset: Iterable<ClickEvent>, horizon: number): BatchView {
  const seen = new Set<string>();
  const counts = new Map<HourKey, number>();
  for (const e of masterDataset) {
    if (e.occurredAt >= horizon || seen.has(e.eventId)) continue; // exact dedupe
    seen.add(e.eventId);
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  return { horizon, counts };
}

/** Speed layer: incremental, recent data only, disposable. */
class SpeedLayer {
  private counts = new Map<HourKey, number>();
  private horizon = 0;

  onEvent(e: ClickEvent): void {
    if (e.occurredAt < this.horizon) return; // batch layer already owns this range
    const k = keyOf(e.campaignId, hourOf(e.occurredAt));
    this.counts.set(k, (this.counts.get(k) ?? 0) + 1); // at-least-once: may overcount briefly
  }

  /** Called when a new batch view is published; drops state the batch now covers. */
  advanceHorizon(horizon: number): void {
    this.horizon = horizon;
    for (const k of this.counts.keys()) {
      const hourStart = Number(k.slice(k.lastIndexOf("@") + 1));
      if (hourStart + HOUR <= horizon) this.counts.delete(k);
    }
  }

  countFor(campaignId: string, hourStart: number): number {
    return this.counts.get(keyOf(campaignId, hourStart)) ?? 0;
  }
}

class ServingLayer {
  private view: BatchView = { horizon: 0, counts: new Map() };

  constructor(private readonly speed: SpeedLayer) {}

  publish(view: BatchView): void {
    this.view = view; // atomic swap of the whole batch view
    this.speed.advanceHorizon(view.horizon);
  }

  /** Merge: batch is authoritative before the horizon, speed covers the rest. */
  clicks(campaignId: string, fromHour: number, toHour: number): Map<number, number> {
    const result = new Map<number, number>();
    for (let h = hourOf(fromHour); h <= hourOf(toHour); h += HOUR) {
      const fromBatch = this.view.counts.get(keyOf(campaignId, h)) ?? 0;
      const fromSpeed = h + HOUR > this.view.horizon ? this.speed.countFor(campaignId, h) : 0;
      result.set(h, fromBatch + fromSpeed);
    }
    return result;
  }
}

// Usage
const master: ClickEvent[] = [];
const speed = new SpeedLayer();
const serving = new ServingLayer(speed);

function ingest(e: ClickEvent): void {
  master.push(e);     // in production: append to the data lake
  speed.onEvent(e);   // in production: a stream processor consuming the same topic
}

function nightlyBatch(now: number): void {
  const horizon = hourOf(now); // only whole hours, so each hour has one owner
  serving.publish(computeBatchView(master, horizon));
}

const t0 = Date.UTC(2026, 11, 10, 9);
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 });
ingest({ eventId: "e1", campaignId: "winter-sale", occurredAt: t0 + 60_000 }); // duplicate delivery
ingest({ eventId: "e2", campaignId: "winter-sale", occurredAt: t0 + HOUR + 5_000 });

console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // speed layer: 2 then 1 (overcounted)
nightlyBatch(t0 + HOUR + 10_000);
console.log(serving.clicks("winter-sale", t0, t0 + HOUR)); // batch fixed the first hour: 1 then 1
```

La entrega duplicada muestra en miniatura la promesa del patrón. La capa de velocidad cuenta de más la primera hora porque no puede permitirse una deduplicación exacta sobre toda la historia. Cuando la ejecución de lotes pasa esa hora, el conteo exacto de la vista de lotes lo reemplaza, y la capa de velocidad descarta su estado ahora redundante. El error vivió solo hasta el siguiente lote.

## Cuándo usarlo

- Necesitas tanto resultados de baja latencia como resultados exactos y reproducibles sobre el mismo conjunto de datos grande, y tu pila de streaming no puede proporcionar por sí sola un estado exactamente una vez y reprocesable.
- El recálculo por lotes a partir de datos crudos es tu principal defensa contra los errores, y quieres cifras frescas entre ejecuciones.
- La lógica por lotes ya existe (por ejemplo, en un pipeline maduro de Spark o SQL) y estás añadiendo una vista en tiempo real para las horas más recientes.
- Las cifras aproximadas en tiempo real son aceptables siempre que se corrijan después, por ejemplo, cuadros de mando que muestran valores «provisionales» para hoy.

## Cuándo no usarlo

- Tu procesador de flujos admite estado exactamente una vez, ventanas por tiempo del evento y repetición desde un registro retenido. Entonces un solo camino de streaming, la [Arquitectura kappa](../arquitectura-kappa/), da la misma corrección con una sola base de código.
- La latencia de los lotes es aceptable. Si los resultados con unas cuantas horas de antigüedad están bien, ejecuta solo la capa de lotes.
- El equipo no puede mantener dos implementaciones de la misma lógica de negocio y mantenerlas consistentes. La divergencia entre el código de lotes y el de velocidad es el fallo más común de Lambda.
- Tu plataforma es un [Lakehouse de datos](../lakehouse-de-datos/) cuyas tablas aceptan escrituras en streaming y sirven lecturas por lotes; un solo pipeline con procesamiento incremental normalmente cubre ambas necesidades.
- Los volúmenes de datos son lo bastante modestos como para que una sola base de datos con vistas materializadas (consulta [Vista materializada](../vista-materializada/)) pueda responder las consultas rápidamente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El conjunto de datos maestro inmutable hace que los errores se puedan recuperar mediante el recálculo | La misma lógica implementada dos veces, en dos frameworks, que se van separando |
| Resultados de baja latencia desde la capa de velocidad | La lógica de fusión en el momento de la consulta añade complejidad y errores sutiles en los límites |
| Los errores de la capa de velocidad son temporales; los lotes los sobrescriben | Dos sistemas que desplegar, monitorizar, escalar y pagar |
| Las vistas de lotes son simples de servir (carga masiva, sin escrituras aleatorias) | Las cifras en tiempo real pueden cambiar de forma visible cuando los resultados de lotes las reemplazan |
| Funciona con herramientas de streaming que carecen de garantías de exactamente una vez | Gran parte de su motivación original la eliminaron los procesadores de flujos más nuevos |

La tensión central está entre la corrección mediante el recálculo y el coste de hacer el trabajo dos veces. Lambda acepta una doble implementación para obtener tanto frescura como un camino fiable hacia las respuestas correctas. La crítica de Jay Kreps de 2014, que introdujo la Arquitectura kappa, argumentó que el camino de lotes existe solo porque los procesadores de flujos eran débiles, y que un procesador de flujos capaz de repetir un registro retenido puede hacer ambos trabajos. Desde entonces, motores como [Apache Flink](https://en.wikipedia.org/wiki/Apache_Flink) y Spark Structured Streaming han fortalecido ese argumento. Lambda sigue siendo razonable cuando ya tienes un pipeline por lotes fiable y necesitas solo una capa de velocidad delgada y desechable encima.

## Notas de implementación

- **Comparte la lógica de negocio.** Escribe las transformaciones centrales una vez y ejecútalas en ambas capas, por ejemplo, con un framework que admita lotes y streaming desde el mismo código (Apache Beam, Spark), o generando ambas a partir de una definición declarativa.
- **Define con precisión el horizonte.** Las vistas de lotes deben decir exactamente qué eventos incluyen. Alinea los horizontes con ventanas completas, como hace el ejemplo con las horas, para que ninguna ventana quede dividida entre capas.
- **Elige el tiempo del evento sobre el tiempo de procesamiento.** Los eventos tardíos deben caer en la ventana correcta; la capa de lotes los trata de forma natural, y la capa de velocidad necesita una política para ellos.
- **Haz el conjunto de datos maestro inmutable y completo.** Guarda los eventos crudos, nunca los agregados. La zona cruda de un [Lago de datos](../lago-de-datos/) o un registro de retención larga es el hogar habitual.
- **Intercambia las vistas de lotes de forma atómica.** Publica una versión nueva y cambia a quienes leen hacia ella; nunca actualices una vista de servicio en su lugar.
- **Concilia de forma continua.** Compara los resultados de la capa de velocidad con los de lotes una vez que los lotes se ponen al día, y alerta ante las desviaciones. Eso mide cuánto ven cambiar sus cifras las personas usuarias.

## Usos conocidos

- Nathan Marz desarrolló las ideas mientras construía la analítica en BackType y Twitter, donde también creó Apache Storm, y las describió en una publicación de blog de 2011 y en el libro *Big Data* con James Warren.
- Muchas plataformas de analítica de la era de Hadoop combinaron procesos por lotes de Hadoop o Spark con capas de velocidad de Storm, Samza o Spark Streaming; el Azure Architecture Center de Microsoft describe las arquitecturas lambda y kappa como diseños de referencia de big data.
- Sistemas como Apache Druid, que combinan segmentos históricos construidos por lotes con la ingesta en tiempo real de los datos recientes, siguen la misma fusión de lotes más tiempo real en el momento de la consulta.

## Patrones relacionados

- [Arquitectura kappa](../arquitectura-kappa/): quita la capa de lotes y reprocesa repitiendo el registro a través del procesador de flujos.
- [Procesamiento de flujos](../procesamiento-de-flujos/): la técnica que usa la capa de velocidad.
- [MapReduce](../mapreduce/): el motor clásico de la capa de lotes.
- [Fuente de eventos](../fuente-de-eventos/): la misma idea a escala de aplicación: un registro de eventos inmutable como fuente de verdad, con vistas derivadas de él.
- [Vista materializada](../vista-materializada/): las vistas de lotes y en tiempo real son vistas materializadas sobre el conjunto de datos maestro.
- [Lago de datos](../lago-de-datos/): el almacén habitual del conjunto de datos maestro.
- [Lakehouse de datos](../lakehouse-de-datos/): una plataforma que permite que una sola tabla sirva al streaming y a los lotes, reduciendo la necesidad de dos caminos.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): también separa el modelo de escritura (hechos inmutables) de los modelos de lectura precalculados.

## Referencias y lecturas adicionales

- Nathan Marz y James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015. <https://www.manning.com/books/big-data>
- Nathan Marz, «How to beat the CAP theorem», 2011. <http://nathanmarz.com/blog/how-to-beat-the-cap-theorem.html>
- Jay Kreps, «Questioning the Lambda Architecture», O'Reilly Radar, 2014. <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Microsoft, «Big data architectures», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 11 trata la arquitectura lambda y la unificación del procesamiento por lotes y de flujos. <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak y Reuven Lax, *Streaming Systems*, O'Reilly, 2018.
- Wikipedia, «Lambda architecture». <https://en.wikipedia.org/wiki/Lambda_architecture>
