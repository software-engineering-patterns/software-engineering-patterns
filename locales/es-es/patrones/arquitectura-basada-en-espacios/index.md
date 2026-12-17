---
title: Arquitectura basada en espacios
slug: arquitectura-basada-en-espacios
category: architecture
kind: pattern
summary: Saca la base de datos central de la ruta de las solicitudes manteniendo los datos de trabajo en mallas replicadas en memoria dentro de muchas unidades de procesamiento idénticas, y escribe los cambios en la base de datos de forma asíncrona.
aliases:
  - Patrón de arquitectura en la nube
  - Arquitectura de espacio de tuplas
  - Space-Based Architecture
  - Cloud architecture pattern
  - Tuple space architecture
tags:
  - scalability
  - elasticity
  - in-memory-data-grid
  - high-concurrency
related:
  - arquitectura-dirigida-por-eventos
  - arquitectura-sin-nada-compartido
  - arquitectura-basada-en-celdas
  - caché-de-escritura-diferida
  - escalado-automático
  - fragmentación
  - nivelación-de-carga-basada-en-colas
  - arquitectura-de-microservicios
---
# Arquitectura basada en espacios

## Resumen

La arquitectura basada en espacios escala un sistema quitando la base de datos como cuello de botella síncrono. Muchas unidades de procesamiento idénticas contienen cada una el código de la aplicación más una copia en memoria de los datos que necesitan, replicada entre unidades por una malla de datos. Los cambios fluyen hacia la base de datos de forma asíncrona mediante bombas de datos y escritores de datos, así que la base de datos se actualiza eventualmente y nunca está en la ruta caliente de una solicitud de una persona usuaria.

## También conocido como

Richards la llama patrón de arquitectura en la nube en su informe de 2015 *Software Architecture Patterns*. El nombre «basada en espacios» viene de los [espacios de tuplas](https://en.wikipedia.org/wiki/Tuple_space), la memoria asociativa compartida del lenguaje de coordinación Linda, sobre la que se construyeron productos tempranos como JavaSpaces y GigaSpaces.

## Intención

Soportar cargas concurrentes extremas e impredecibles, con una [escalabilidad](https://en.wikipedia.org/wiki/Scalability) casi lineal y una elasticidad rápida, manteniendo en memoria todas las lecturas y escrituras del momento de la solicitud y posponiendo la persistencia.

## Problema

Imagina un sitio de venta de entradas para conciertos. Durante 364 días al año atiende unos cuantos cientos de solicitudes por segundo. Luego sale a la venta una gira popular a las 10:00, y 400,000 personas presionan «Comprar» en el mismo minuto. Puedes agregar servidores web en segundos, y sí escalan. Pero cada uno le pregunta a la misma base de datos relacional «¿el asiento 14C sigue libre?» y luego intenta bloquear y actualizar esa fila. La base de datos se queda sin conexiones, las esperas por bloqueos suben y los tiempos de respuesta pasan de 50 ms a 30 segundos. Agregar más servidores web lo empeora, porque cada uno trae más conexiones a la base de datos.

Guardar en caché el mapa de asientos ayuda con las lecturas, pero la operación caliente es una escritura: reservar un asiento. Una caché convencional frente a una base de datos sigue obligando a que cada escritura pase por la base de datos para mantener honesta la caché. El cuello de botella es el único almacén compartido en la ruta de la solicitud, y los trucos habituales (réplicas de lectura, hardware más grande, pools de conexiones) solo suben un poco el techo.

## Contexto y fuerzas

- **La carga es irregular e impredecible.** El tráfico pico puede ser 100 veces la línea base, y llega más rápido de lo que se puede redimensionar una base de datos.
- **La base de datos es la parte más difícil de escalar.** Los servidores de aplicaciones escalan horizontalmente con poco esfuerzo; una base de datos relacional con consistencia fuerte no.
- **Las personas usuarias quieren una respuesta inmediata.** «Tu asiento está reservado» tiene que devolver en milisegundos, aunque el registro durable llegue un segundo después.
- **La memoria es rápida pero volátil.** Los datos que solo están en memoria se pueden perder en una caída a menos que estén replicados.
- **Los escritores concurrentes chocan.** Si dos unidades actualizan el mismo elemento a la vez en distintas réplicas, algo tiene que decidir quién gana.
- **El costo importa.** Mantener conjuntos de datos grandes en memoria en muchas unidades es caro, así que el conjunto de trabajo tiene que estar acotado.

## Solución

Reemplaza «servidores de aplicaciones más una base de datos» por una flota de unidades de procesamiento autosuficientes y un middleware virtualizado que las coordina.

Los participantes, según Richards y Ford, son:

- **Unidad de procesamiento**: una unidad desplegable que contiene la lógica de la aplicación para alguna parte del dominio más una malla de datos en memoria con los datos que esa lógica necesita. Todas las lecturas y escrituras del momento de la solicitud van a esta memoria local.
- **Malla de datos en memoria**: mantiene consistentes las cachés de todas las unidades de procesamiento replicando los cambios entre ellas (una caché replicada), o reparte los datos entre las unidades con respaldos (una caché distribuida o particionada). Ver [malla de datos](https://en.wikipedia.org/wiki/Data_grid) para la idea general.
- **Malla de mensajería**: recibe las solicitudes entrantes y las enruta a una unidad de procesamiento disponible, a menudo la que es dueña de la partición de datos relevante.
- **Malla de procesamiento** (opcional): orquesta las solicitudes que necesitan varias unidades de procesamiento distintas.
- **Gestor de despliegue**: arranca y detiene unidades de procesamiento a medida que cambia la carga, y de ahí viene la elasticidad del patrón.
- **Bomba de datos**: un canal asíncrono, normalmente una cola de mensajes durable, que lleva cada cambio de una unidad de procesamiento hacia la base de datos.
- **Escritor de datos**: consume de las bombas de datos y escribe los cambios en la base de datos, a menudo por lotes.
- **Lector de datos**: carga datos de la base de datos a la malla cuando una unidad arranca en frío o después de un reinicio completo.

La base de datos sigue existiendo y sigue siendo el sistema de registro. Simplemente no está en la ruta crítica. Una reservación tiene éxito en cuanto la malla en memoria la acepta y el cambio está a salvo en la bomba; la base de datos se pone al corriente detrás.

## Estructura

```mermaid
flowchart LR
    U[Clients] --> MG[Messaging grid]
    MG --> PU1[Processing unit 1<br/>logic + grid cache]
    MG --> PU2[Processing unit 2<br/>logic + grid cache]
    MG --> PU3[Processing unit 3<br/>logic + grid cache]
    PU1 <-. replication .-> PU2
    PU2 <-. replication .-> PU3
    PU1 --> DP[(Data pump queue)]
    PU2 --> DP
    PU3 --> DP
    DP --> DW[Data writer]
    DW --> DB[(Database)]
    DB --> DR[Data reader]
    DR -. cold start .-> PU1
    DM[Deployment manager] -. scales .-> PU3
```

Una solicitud entra por la malla de mensajería, que elige una unidad de procesamiento. La unidad responde por completo desde la memoria. Cuando cambia datos, la malla replica el cambio a las otras unidades (o al respaldo de esa partición), y la unidad publica el cambio en una bomba de datos. Los escritores de datos vacían la bomba hacia la base de datos. Cuando el gestor de despliegue agrega una unidad, la unidad nueva se une a la malla y recibe sus datos de sus pares; solo después de una caída total un lector de datos reconstruye la malla desde la base de datos.

## Ejemplo

Este bosquejo en TypeScript muestra el lado de la aplicación de una unidad de procesamiento de reservación de asientos. La malla está particionada por concierto, así que el mapa de asientos de cada concierto tiene exactamente una unidad dueña a la vez; eso elimina los choques de escritura entre unidades en la ruta caliente. La malla y la bomba son interfaces porque en producción las proveería un producto como Hazelcast, Apache Ignite o un intermediario de mensajes.

```typescript
type SeatState = { status: "free" } | { status: "held"; customerId: string; holdUntil: number };

interface SeatMap {
  concertId: string;
  version: number;
  seats: Record<string, SeatState>;
}

// What the in-memory data grid offers a processing unit.
interface DataGrid {
  get(concertId: string): SeatMap | undefined;
  replace(concertId: string, expectedVersion: number, next: SeatMap): boolean; // CAS on the owning partition
  ownsPartition(concertId: string): boolean;
}

interface SeatChange {
  concertId: string;
  seatId: string;
  state: SeatState;
  version: number;
  occurredAt: string;
}

// Durable queue between processing units and data writers.
interface DataPump {
  publish(change: SeatChange): Promise<void>;
}

export type ReserveResult =
  | { ok: true; seatId: string; holdUntil: number }
  | { ok: false; reason: "not-owner" | "unknown-concert" | "unknown-seat" | "taken" | "contention" };

export class ReservationProcessingUnit {
  constructor(
    private readonly grid: DataGrid,
    private readonly pump: DataPump,
    private readonly holdMs = 10 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  async reserve(concertId: string, seatId: string, customerId: string): Promise<ReserveResult> {
    if (!this.grid.ownsPartition(concertId)) return { ok: false, reason: "not-owner" };

    for (let attempt = 0; attempt < 3; attempt++) {
      const current = this.grid.get(concertId);
      if (!current) return { ok: false, reason: "unknown-concert" };
      const seat = current.seats[seatId];
      if (!seat) return { ok: false, reason: "unknown-seat" };
      if (seat.status === "held" && seat.holdUntil > this.now()) return { ok: false, reason: "taken" };

      const holdUntil = this.now() + this.holdMs;
      const state: SeatState = { status: "held", customerId, holdUntil };
      const next: SeatMap = {
        ...current,
        version: current.version + 1,
        seats: { ...current.seats, [seatId]: state },
      };

      if (this.grid.replace(concertId, current.version, next)) {
        // The grid has replicated the change to the partition backup; now hand it to the pump.
        await this.pump.publish({
          concertId, seatId, state, version: next.version, occurredAt: new Date(this.now()).toISOString(),
        });
        return { ok: true, seatId, holdUntil };
      }
    }
    return { ok: false, reason: "contention" };
  }
}

// Data writer: drains the pump and upserts into the database in batches.
interface SeatRepository {
  upsertMany(changes: SeatChange[]): Promise<void>; // ignores rows whose stored version is newer
}

export async function runDataWriter(
  batches: AsyncIterable<SeatChange[]>,
  repository: SeatRepository,
): Promise<void> {
  for await (const batch of batches) {
    // Keep only the newest change per seat; older ones are superseded.
    const latest = new Map<string, SeatChange>();
    for (const change of batch) {
      const key = change.concertId + "/" + change.seatId;
      const seen = latest.get(key);
      if (!seen || seen.version < change.version) latest.set(key, change);
    }
    await repository.upsertMany([...latest.values()]);
  }
}
```

Así la usa la malla de mensajería. En un despliegue real la tabla de enrutamiento viene del mapa de particiones de la malla; una solicitud que llega a la unidad equivocada se reenvía en lugar de fallar.

```typescript
declare const unitsByPartition: (concertId: string) => ReservationProcessingUnit;

async function handleReserve(body: { concertId: string; seatId: string; customerId: string }) {
  const unit = unitsByPartition(body.concertId);
  const result = await unit.reserve(body.concertId, body.seatId, body.customerId);
  if (result.ok) return { status: 200, body: { seatId: result.seatId, holdUntil: result.holdUntil } };
  if (result.reason === "taken") return { status: 409, body: { error: "Seat already held" } };
  if (result.reason === "contention") return { status: 503, body: { error: "Busy, try again" } };
  return { status: 404, body: { error: result.reason } };
}
```

Tres detalles sostienen el diseño. El número de versión de cada mapa de asientos le da a la malla una operación de comparar e intercambiar y le da al escritor de datos una forma de descartar los cambios viejos que llegan fuera de orden. La bomba es durable, así que una caída después de que la malla aceptó el cambio no lo pierde. Y la escritura en la base de datos se hace por lotes y sin duplicados, que es como una base de datos modesta se mantiene al día con una avalancha de actualizaciones en memoria.

## Cuándo usarlo

- El tráfico llega en ráfagas y con alta concurrencia: venta de entradas, ventas relámpago, subastas en línea, pujas, apuestas y eventos similares de «todos a la vez».
- El conjunto de trabajo cabe en memoria repartido en un número razonable de unidades, o se puede particionar para que cada unidad tenga solo su parte.
- El negocio acepta que la base de datos vaya segundos detrás del estado en memoria, siempre que la respuesta que ve la persona usuaria sea correcta.
- Necesitas una elasticidad medida en segundos y puedes pagar la memoria para comprarla.
- La base de datos se volvió el límite y ya agotaste opciones más baratas como la [Caché lateral](../caché-lateral/), las réplicas de lectura y el ajuste de consultas.

## Cuándo no usarlo

- El conjunto de datos es grande, frío o no tiene límite (años de historial de pedidos, analítica), así que mantenerlo en memoria sería prohibitivamente caro.
- La durabilidad fuerte e inmediata es un requisito legal o financiero en cada escritura, por ejemplo un libro mayor bancario donde una transferencia confirmada debe estar en disco antes de responder.
- La carga es constante y moderada. Una base de datos bien ajustada con una caché es más barata y mucho más simple.
- Tu equipo no tiene experiencia operando mallas de datos. El cerebro dividido, el rebalanceo y el retraso de la replicación son trabajo operativo real.
- El dominio necesita consultas ad hoc complejas y joins entre muchas entidades al momento de la solicitud; las mallas son buenas para el acceso por clave y malas para las consultas relacionales.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Saca la base de datos de la ruta de las solicitudes, así que el rendimiento escala con el número de unidades de procesamiento | Alta complejidad: configuración de la malla, particionamiento, replicación y fontanería de las bombas de datos |
| Latencia muy baja, porque las lecturas y escrituras van a la memoria local | Los datos en memoria corren riesgo hasta que se replican y se bombean; ajustar esa ventana es sutil |
| Elástica: las unidades se pueden agregar y quitar rápido a medida que cambia la carga | La base de datos es eventualmente consistente con la malla, así que los informes y otros sistemas ven datos viejos |
| Sobrevive caídas cortas de la base de datos, porque la bomba acumula los cambios | Las cachés replicadas sufren choques de datos con escrituras concurrentes al mismo elemento |
| Probada en dominios exigentes como el trading y la venta de entradas | Cara en memoria, y difícil de probar de forma realista a escala de producción |

La tensión central está entre la velocidad y la durabilidad. Cada milisegundo que ahorras confirmando escrituras desde la memoria es un milisegundo en el que una caída podría perder datos o dos réplicas podrían discrepar. La resuelves decidiendo, por tipo de dato, qué garantías necesitas: particiona los datos calientes y disputados para que una unidad sea dueña de cada clave, usa replicación de respaldo síncrona para los datos que no puedes perder, mantén durables las bombas y deja que los datos fríos o de referencia vivan solo en la base de datos. Richards y Ford califican el estilo cerca de lo más alto en elasticidad, escalabilidad y rendimiento, y cerca de lo más bajo en simplicidad y facilidad de prueba; es un resumen justo.

## Notas de implementación

- **Caché replicada frente a distribuida.** Una caché replicada copia todos los datos a cada unidad, lo que es lo más rápido para las lecturas pero solo funciona con conjuntos de datos pequeños y sufre choques de actualización. Una caché distribuida (particionada) le da a cada clave un dueño más respaldos, lo que escala a más datos y evita los choques al precio de un salto de red cuando una solicitud llega a la unidad equivocada.
- **Estima la tasa de choques.** Con cachés replicadas, la probabilidad de que dos unidades actualicen el mismo elemento dentro de un intervalo de replicación crece con la tasa de actualización, la latencia de la replicación y el número de unidades. Mídela antes de confiar en ella.
- **Haz la bomba durable y ordenada por clave.** Usa una cola persistente, particiónala por la misma clave que la malla y lleva una versión para que los escritores de datos puedan aplicar los cambios de forma idempotente. Ver [Caché de escritura diferida](../caché-de-escritura-diferida/) para la misma idea a menor escala.
- **Planea el arranque en frío.** Si toda la malla se cae, los lectores de datos deben recargarla desde la base de datos antes de que las unidades puedan atender tráfico. Mide el tiempo de ese procedimiento; es tu tiempo de recuperación.
- **Mantén las unidades de procesamiento sin estado aparte de la malla.** Cualquier unidad debería poder reemplazarse por una copia nueva, que es lo que hace seguro el [Escalado automático](../escalado-automático/).
- **Acota lo que vive en memoria.** Usa expiración y desalojo para los datos que solo están calientes durante un evento, y archiva el resto.

## Usos conocidos

- GigaSpaces XAP, construido sobre las ideas de JavaSpaces, popularizó el estilo para las plataformas de trading financiero.
- Hazelcast, Apache Ignite, Oracle Coherence y VMware Tanzu GemFire (Apache Geode) son mallas de datos en memoria que se usan comúnmente para implementar la malla de unidades de procesamiento, la persistencia de escritura diferida y el particionamiento.
- Los sistemas de venta de entradas en línea, subastas y ventas relámpago son los ejemplos de libro de texto en el catálogo de estilos de arquitectura de Richards y Ford.

## Patrones relacionados

- [Arquitectura dirigida por eventos](../arquitectura-dirigida-por-eventos/): a menudo se combina con ella; las bombas de datos son un flujo de eventos, y las unidades de procesamiento reaccionan a eventos.
- [Arquitectura sin nada compartido](../arquitectura-sin-nada-compartido/): particiona los datos para que los nodos no compartan nada; la arquitectura basada en espacios, en cambio, comparte datos mediante una malla replicada.
- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): también replica una pila completa, pero para contener las fallas, mientras que la arquitectura basada en espacios replica unidades de procesamiento para absorber la carga.
- [Caché de escritura diferida](../caché-de-escritura-diferida/): la técnica de persistencia que generalizan la bomba de datos y el escritor de datos.
- [Fragmentación](../fragmentación/): la idea de particionamiento detrás de las cachés distribuidas de la malla.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): lo que la bomba de datos hace por la base de datos.
- [Escalado automático](../escalado-automático/): la tarea del gestor de despliegue.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): las unidades de procesamiento se pueden organizar por dominio, y un sistema basado en espacios puede ser una parte de un paisaje de microservicios más grande.

## Referencias y lecturas adicionales

- Mark Richards y Neal Ford, *Fundamentals of Software Architecture: An Engineering Approach*, O'Reilly Media, 2020, capítulo 15, «Space-Based Architecture Style».
- Mark Richards, *Software Architecture Patterns*, O'Reilly Media, 2015, capítulo 5, «Space-Based Architecture».
- David Gelernter, «Generative Communication in Linda», *ACM Transactions on Programming Languages and Systems* 7(1), 1985. <https://doi.org/10.1145/2363.2433>
- Wikipedia, «Space-based architecture». <https://en.wikipedia.org/wiki/Space-based_architecture>
- Wikipedia, «Tuple space». <https://en.wikipedia.org/wiki/Tuple_space>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulos 5 y 6 sobre replicación y particionamiento. <https://dataintensive.net/>
- Documentación de Hazelcast. <https://docs.hazelcast.com/>
