---
title: Arquitectura kappa
slug: arquitectura-kappa
category: data
kind: pattern
summary: Trata un registro inmutable y que se puede repetir como el sistema de registro y ejecuta cada cálculo, en vivo e histórico, por un solo camino de procesamiento de flujos.
aliases:
  - Arquitectura centrada en el registro
  - Kappa
  - Kappa Architecture
  - Log-centric architecture
tags:
  - streaming
  - event-log
  - data-pipelines
  - reprocessing
related:
  - arquitectura-lambda
  - procesamiento-de-flujos
  - fuente-de-eventos
  - captura-de-datos-de-cambios
  - vista-materializada
  - ventanas
  - marca-de-agua
  - segregación-de-responsabilidades-de-comandos-y-consultas
---
# Arquitectura kappa

## Resumen

La Arquitectura kappa guarda todos los datos entrantes en un registro durable de solo anexión y deriva cada salida de ese registro con un solo proceso de procesamiento de flujos. Cuando cambia la lógica, no ejecutas un sistema de lotes separado: inicias una versión nueva del mismo proceso desde el principio del registro, dejas que se ponga al día y cambias a quienes leen hacia su salida. Una sola base de código, un solo modelo de procesamiento, y la historia es simplemente un flujo que lees desde un desplazamiento anterior.

## También conocido como

Arquitectura centrada en el registro (log-centric architecture). Jay Kreps acuñó el nombre «Kappa» en 2014 como un contraste deliberado con la [Arquitectura lambda](../arquitectura-lambda/), y la gente a menudo describe la idea simplemente como «reprocesar desde el registro».

## Intención

Obtener tanto resultados de baja latencia como una historia correcta y recalculable desde un solo camino de procesamiento, para que mantengas una sola implementación de tu lógica de negocio en lugar de dos que se van separando.

## Problema

Supón que operas un marketplace en línea y necesitas un cuadro de mando para vendedores que muestre los ingresos por vendedor por hora, actualizado en segundos. También necesitas que esas cifras sean correctas: las devoluciones llegan tarde, se corrige un error en la conversión de monedas, y finanzas quiere recalcular el trimestre pasado con la regla corregida.

La respuesta clásica, la Arquitectura lambda, ejecuta dos sistemas lado a lado. Una capa de lotes (digamos, procesos nocturnos de Spark sobre el lago de datos) recalcula todo a partir de los datos crudos y se trata como la verdad. Una capa de velocidad (un proceso de streaming) produce cifras recientes aproximadas hasta que los lotes se ponen al día. Una capa de servicio fusiona las dos.

Después de un año, el equipo tiene dos implementaciones de «ingresos por vendedor por hora» en dos frameworks con dos suites de pruebas. La versión de streaming trata las devoluciones de una forma y la versión de lotes de otra. Cada cambio se entrega dos veces, y el cuadro de mando de vez en cuando salta cuando la vista de lotes reemplaza a la vista de velocidad. Depurar una discrepancia significa leer ambas bases de código y preguntarse cuál está mal. La capa de lotes existe sobre todo porque nadie confiaba en que el proceso de streaming se pudiera reprocesar.

La pregunta que hace Kappa es simple: si tu procesador de flujos puede leer toda la historia y producir resultados correctos, ¿para qué conservar la capa de lotes?

## Contexto y fuerzas

- **Una lógica, un lugar.** La lógica de negocio duplicada entre el código de lotes y el de streaming se desvía, y la desviación aparece como cifras que no coinciden.
- **La baja latencia importa.** Las personas usuarias esperan segundos, no mañana por la mañana.
- **La lógica cambia.** Los errores se corrigen y las definiciones cambian, así que debes poder recalcular la historia con código nuevo.
- **El almacenamiento es barato; el cómputo al repetir no es gratis.** Conservar meses o años de eventos crudos en un registro es asequible, pero repetirlos lleva tiempo y capacidad.
- **El orden y los datos tardíos son reales.** Los eventos llegan fuera de orden, y un proceso de streaming correcto debe gestionar eso con tiempo del evento, ventanas y marcas de agua.
- **Simplicidad operativa frente a herramientas especializadas.** Una sola pila es más fácil de operar, pero algunas cargas de trabajo (uniones ad hoc grandes, entrenamiento de modelos) son más naturales en motores de lotes.

## Solución

Haz de un registro inmutable, particionado y que se puede repetir la fuente de verdad, y trata cada conjunto de datos derivado como una vista materializada (consulta [Vista materializada](../vista-materializada/)) de ese registro, calculada por un procesador de flujos.

Los participantes son:

- **Registro de eventos**: un registro durable, ordenado y de solo anexión (por ejemplo, Apache Kafka o Apache Pulsar) con una retención lo bastante larga para reconstruir todo lo que te importa, ya sea conservando los eventos indefinidamente o usando la compactación del registro para los datos con clave.
- **Productores**: servicios que anexan hechos al registro, a menudo mediante la [Captura de datos de cambios](../captura-de-datos-de-cambios/) o la [Bandeja de salida transaccional](../bandeja-de-salida-transaccional/).
- **Proceso de procesamiento de flujos**: una implementación versionada de la lógica de negocio, que lee del registro y escribe los resultados. Trabaja con el tiempo del evento y es determinista, así que repetir la misma entrada produce la misma salida.
- **Almacén de servicio**: una base de datos, un índice de búsqueda o una caché que guarda las tablas de salida del proceso para quienes leen.
- **Interruptor de versión**: el mecanismo (un valor de configuración, una vista de base de datos, un alias) que le dice a quienes leen qué tabla de salida es la vigente.

El reprocesamiento funciona así. Para cambiar la lógica, despliegas la versión 2 del proceso junto a la versión 1. La versión 2 empieza en el desplazamiento cero (o en el desplazamiento más antiguo que necesites) y escribe en una tabla de salida nueva. Cuando se pone al día con la cabeza del registro, apuntas a quienes leen a la tabla nueva, luego detienes la versión 1 y eliminas su salida. Nada se muta en su lugar, así que revertir significa volver a apuntar a quienes leen.

## Estructura

```mermaid
flowchart LR
    P1[Order service] --> L[(Immutable event log)]
    P2[Refund service] --> L
    L --> J1[Job v1: live]
    L --> J2[Job v2: replaying from offset 0]
    J1 --> T1[(revenue_v1)]
    J2 --> T2[(revenue_v2)]
    T1 --> A{Current alias}
    T2 -.after catch-up.-> A
    A --> D[Seller dashboard]
```

Los productores anexan hechos al registro y nunca los actualizan. Job v1 atiende el tráfico actual. Cuando cambia la lógica, Job v2 repite el mismo registro en una tabla fresca. El alias cambia una vez que v2 está al día, y quienes leen nunca ven una tabla a medio construir. La arista punteada es el único paso de coordinación en todo el diseño.

## Ejemplo

El TypeScript del lado de aplicación de abajo es un proceso de streaming determinista y versionado. Consume eventos de pedidos y de devoluciones, agrega los ingresos por vendedor por hora según el tiempo del evento y escribe upserts idempotentes en una tabla de salida versionada. El mismo código atiende el tráfico en vivo y las repeticiones completas; solo difieren el desplazamiento inicial y la tabla de salida.

```typescript
type MarketplaceEvent =
  | { type: "OrderPaid"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string }
  | { type: "OrderRefunded"; eventId: string; sellerId: string; amountCents: number; currency: string; occurredAt: string };

interface LogRecord {
  partition: number;
  offset: bigint;
  value: MarketplaceEvent;
}

interface EventLog {
  read(topic: string, fromOffset: "earliest" | "committed", groupId: string): AsyncIterable<LogRecord>;
  commit(groupId: string, partition: number, offset: bigint): Promise<void>;
}

interface RevenueStore {
  upsertHourly(table: string, sellerId: string, hourStart: string, deltaCents: number, eventId: string): Promise<void>;
  setCurrentTable(alias: string, table: string): Promise<void>;
  lagBehindHead(groupId: string): Promise<number>;
}

interface FxRates {
  toUsdCents(amountCents: number, currency: string, at: Date): number;
}

const JOB_VERSION = 2; // bump when the logic changes; v2 fixed refund currency conversion

function hourBucket(isoTimestamp: string): string {
  const d = new Date(isoTimestamp);
  d.setUTCMinutes(0, 0, 0);
  return d.toISOString();
}

// Pure and deterministic: same event in, same delta out, live or during replay.
export function revenueDelta(event: MarketplaceEvent, fx: FxRates): { sellerId: string; hour: string; cents: number } {
  const at = new Date(event.occurredAt); // event time, never wall-clock time
  const usd = fx.toUsdCents(event.amountCents, event.currency, at);
  const sign = event.type === "OrderRefunded" ? -1 : 1;
  return { sellerId: event.sellerId, hour: hourBucket(event.occurredAt), cents: sign * usd };
}

export async function runRevenueJob(log: EventLog, store: RevenueStore, fx: FxRates, replay: boolean): Promise<void> {
  const groupId = `seller-revenue-v${JOB_VERSION}`;
  const table = `seller_revenue_hourly_v${JOB_VERSION}`;
  let processed = 0;

  for await (const record of log.read("marketplace-events", replay ? "earliest" : "committed", groupId)) {
    const delta = revenueDelta(record.value, fx);
    // The store deduplicates on eventId, so a redelivered event is a no-op.
    await store.upsertHourly(table, delta.sellerId, delta.hour, delta.cents, record.value.eventId);

    if (++processed % 1_000 === 0) {
      await log.commit(groupId, record.partition, record.offset + 1n);
      if (replay && (await store.lagBehindHead(groupId)) < 100) {
        await store.setCurrentTable("seller_revenue_hourly", table); // cut readers over once caught up
        replay = false;
      }
    }
  }
}
```

Algunos detalles sostienen el patrón. `revenueDelta` usa `occurredAt`, no `Date.now()`, así que una repetición meses después pone cada evento en el mismo cubo por hora. El tipo de cambio se busca a fecha del momento del evento, que es por lo que corregir el error de conversión en v2 produce una historia corregida. Las escrituras son [idempotentes](https://en.wikipedia.org/wiki/Idempotence), con clave en `eventId` (consulta [Receptor idempotente](../receptor-idempotente/)), así que la entrega al menos una vez durante la repetición no puede contar dos veces. Y el cambio ocurre mediante un alias, nunca reescribiendo la tabla de v1.

En términos de infraestructura, el tópico `marketplace-events` necesita una retención que cubra todo tu horizonte de recálculo, suficientes particiones para repetir en paralelo y un grupo de consumidores por versión del proceso para que v1 y v2 mantengan desplazamientos independientes.

## Cuándo usarlo

- Tus datos derivados pueden expresarse como una función de una historia de eventos ordenada, y la misma lógica sirve tanto para «ahora» como para «recalcular todo».
- Ya operas, o estás dispuesto a operar, un registro durable con retención larga como infraestructura central.
- Tienes una Arquitectura lambda cuyas capas de lotes y de velocidad siguen discrepando y quieres una sola implementación.
- Los requisitos de latencia son de segundos a minutos, y los requisitos de corrección incluyen recalcular la historia después de cambios en la lógica.
- Tus salidas son vistas que pueden reconstruirse lado a lado e intercambiarse, como cuadros de mando, índices de búsqueda, tablas de características o modelos de lectura.

## Cuándo no usarlo

- La mayor parte de tu carga de trabajo es análisis ad hoc sobre grandes conjuntos de datos históricos (uniones complejas, SQL exploratorio). Un almacén de datos o un [Lakehouse de datos](../lakehouse-de-datos/) encaja mejor.
- Repetir toda la historia tardaría días y no puedes permitirte capacidad paralela para dos versiones del proceso; considera instantáneas más una repetición parcial, o conserva un camino de lotes.
- La fuente de verdad es una base de datos relacional mutable que nadie va a convertir en un flujo de eventos, y una frescura diaria basta. Un proceso programado de [Extraer, transformar, cargar](../extraer-transformar-cargar/) es más simple.
- Tu lógica depende de un estado externo que no puede reproducirse en el momento de la repetición (por ejemplo, llamar a una API de precios en vivo), así que una repetición no daría la misma respuesta.
- Las regulaciones exigen borrar los datos personales de la historia, y no tienes un plan de crypto-shredding o de compactación para cumplirlo en un registro inmutable.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola implementación de la lógica de negocio en lugar de dos | Requiere una retención larga del registro y suficiente rendimiento para repetir rápido |
| Salidas de baja latencia e historia correcta desde el mismo código | Las repeticiones compiten con el tráfico en vivo a menos que aprovisiones capacidad extra |
| Los cambios de lógica pasan a ser «despliega v2, repite, cambia el alias», con una reversión fácil | Los procesos de streaming deben ser deterministas y conscientes del tiempo del evento, lo que requiere disciplina |
| Los almacenes derivados son desechables, así que puedes añadir vistas nuevas de forma barata | Algunas cargas de trabajo con forma de lotes son torpes como flujos |
| Linaje claro: cada salida es una función del registro | Borrar datos de un registro inmutable es difícil |

La tensión central está entre la simplicidad del código y el coste del reprocesamiento. Kappa quita la segunda base de código, pero mueve la carga al registro y al procesador de flujos: el registro debe guardar suficiente historia, y el procesador debe repetirla lo bastante rápido para que un cambio de lógica sea una tarde de rutina, no un proyecto de una semana. Mide pronto tu rendimiento de repetición. Si una repetición completa es rápida, Kappa suele ser una ganancia clara; si es dolorosamente lenta, invierte en instantáneas, compactación y paralelismo antes de borrar la capa de lotes.

## Notas de implementación

- **Usa el tiempo del evento en todas partes.** Agrupar en cubos por tiempo de procesamiento hace que las repeticiones produzcan resultados distintos. Combina el tiempo del evento con [Ventanas](../ventanas/) y [Marca de agua](../marca-de-agua/) para gestionar las llegadas tardías.
- **Versiona juntos los procesos, los grupos de consumidores y las tablas de salida.** Un nombre compartido hace imposible la repetición lado a lado.
- **Mantén reproducibles las búsquedas externas.** Si los datos de enriquecimiento cambian con el tiempo (tipos de cambio, catálogos de productos), ponlos también en el registro, o búscalos a fecha del momento del evento.
- **Planifica explícitamente la retención.** O conservas los eventos crudos para siempre en almacenamiento por niveles, o usas la compactación del registro para los tópicos con clave de entidad y aceptas que solo puedes reconstruir el estado más reciente, no cada valor intermedio.
- **Limita las repeticiones.** Una repetición lee a toda velocidad y puede dejar sin ancho de banda del broker a los consumidores en vivo. Usa cuotas o un clúster separado para las lecturas históricas.
- **Prueba con flujos grabados.** Alimenta una secuencia fija de eventos a la transformación pura y comprueba las salidas. Luego repite la misma secuencia desordenada dentro de tu tardanza permitida para demostrar que no depende del orden.
- **Gestiona los datos personales.** Cifra los campos personales con claves por titular para que puedas «olvidar» a una persona borrando la clave, una técnica que a menudo se llama crypto-shredding.

## Usos conocidos

- LinkedIn, donde Jay Kreps y sus colegas construyeron Apache Kafka y Apache Samza alrededor de la idea del registro como una abstracción unificadora.
- Apache Kafka Streams y ksqlDB, que tratan las tablas como materializaciones de tópicos de registro de cambios que pueden reconstruirse repitiéndolos.
- Apache Flink, cuya documentación lo posiciona para flujos tanto ilimitados como acotados con una sola API, el modelo de procesamiento en el que se apoya Kappa.
- Uber ha descrito en su blog de ingeniería rellenos históricos (backfills) al estilo Kappa para los pipelines de streaming, reutilizando procesos de streaming sobre datos históricos en lugar de mantener código de lotes separado.

## Patrones relacionados

- [Arquitectura lambda](../arquitectura-lambda/): el diseño de dos caminos que Kappa reemplaza con un solo camino de streaming.
- [Procesamiento de flujos](../procesamiento-de-flujos/): el modelo de procesamiento sobre el que se construye Kappa; Kappa es una decisión de arquitectura de hacerlo el único camino.
- [Fuente de eventos](../fuente-de-eventos/): la misma idea de «el registro es la verdad, el estado se deriva» aplicada dentro de un servicio en lugar de a lo largo de una plataforma de analítica.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): la forma habitual de convertir las bases de datos existentes en el registro de eventos que Kappa necesita.
- [Vista materializada](../vista-materializada/): cada salida de Kappa es una, reconstruida repitiendo el registro.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): los modelos de lectura en CQRS a menudo se mantienen al estilo Kappa.
- [Ventanas](../ventanas/) y [Marca de agua](../marca-de-agua/): las herramientas que hacen correcta la agregación por tiempo del evento tanto durante el procesamiento en vivo como durante la repetición.

## Referencias y lecturas adicionales

- Jay Kreps, «Questioning the Lambda Architecture», O'Reilly Radar, 2014. El artículo que le dio nombre a Kappa. <https://www.oreilly.com/radar/questioning-the-lambda-architecture/>
- Jay Kreps, «The Log: What every software engineer should know about real-time data's unifying abstraction», blog de ingeniería de LinkedIn, 2013.
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly Media, 2014. <https://www.oreilly.com/library/view/i-heart-logs/9781491909379/>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 11, «Stream Processing». <https://dataintensive.net/>
- Tyler Akidau, Slava Chernyak y Reuven Lax, *Streaming Systems*, O'Reilly Media, 2018. <https://www.oreilly.com/library/view/streaming-systems/9781491983867/>
- Nathan Marz y James Warren, *Big Data: Principles and best practices of scalable realtime data systems*, Manning, 2015. La fuente de la Arquitectura lambda, útil para el contraste. <https://www.manning.com/books/big-data>
- Microsoft, «Big data architectures», Azure Architecture Center, que describe tanto Lambda como Kappa. <https://learn.microsoft.com/en-us/azure/architecture/databases/guide/big-data-architectures>
- Documentación de Apache Kafka, «Kafka Streams». <https://kafka.apache.org/documentation/streams/>
- Wikipedia, «Lambda architecture», que también cubre la alternativa Kappa. <https://en.wikipedia.org/wiki/Lambda_architecture>
