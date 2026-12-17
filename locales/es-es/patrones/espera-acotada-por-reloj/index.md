---
title: Espera acotada por reloj
slug: espera-acotada-por-reloj
category: distributed-systems
kind: pattern
summary: Usa relojes que informan de un intervalo de error acotado, y deja pasar esa incertidumbre antes de confirmar una escritura o atender una lectura, para que las marcas de tiempo de distintos nodos ordenen los eventos igual que el tiempo real.
aliases:
  - Espera de confirmación
  - Clock-Bound Wait
  - Commit Wait
tags:
  - time
  - clocks
  - consistency
  - distributed-systems
related:
  - reloj-lógico-híbrido
  - reloj-de-lamport
  - valor-versionado
  - arrendamiento
  - registro-replicado
  - confirmación-en-dos-fases
  - lecturas-en-seguidores
---
# Espera acotada por reloj

## Resumen

La espera acotada por reloj acepta que el reloj de cada nodo tiene una incertidumbre acotada, y paga por esa incertidumbre con tiempo en lugar de mensajes. Un nodo que asigna una marca de tiempo espera hasta que esté garantizado que cada reloj del clúster ya la pasó antes de confirmar la escritura, y un nodo al que se le pide leer en una marca de tiempo espera hasta que esté garantizado que su propio reloj ya pasó esa marca de tiempo. Después de la espera, el orden de las marcas de tiempo coincide con el orden del tiempo real en todo el clúster.

## También conocido como

Espera de confirmación (commit wait), el nombre que usa el artículo de Spanner de Google para la mitad del patrón del lado de la escritura.

## Intención

Hacer comparables las marcas de tiempo de distintos nodos, para que si una operación termina antes de que empiece otra (en tiempo real), la primera siempre reciba la marca de tiempo más pequeña, aunque no haya dos relojes del clúster que coincidan exactamente.

## Problema

Un banco guarda los saldos de las cuentas en una base de datos multirregión que conserva un [Valor versionado](../valor-versionado/) por cada clave, etiquetado con la hora del reloj de pared de la escritura. Un cliente deposita 500 dólares en Fráncfort; la escritura se marca con el reloj del nodo de Fráncfort y se confirma. Un segundo después, el teléfono del cliente le pide el saldo al nodo de Virginia, y Virginia lee la versión más reciente con una marca de tiempo no posterior a su propia hora actual.

El reloj de Virginia va 3 milisegundos por detrás del de Fráncfort. Es un [desfase de reloj](https://en.wikipedia.org/wiki/Clock_skew) perfectamente normal para servidores sincronizados con el [Network Time Protocol](https://en.wikipedia.org/wiki/Network_Time_Protocol). Durante esos 3 milisegundos después del depósito, el «ahora» de Virginia es anterior a la marca de tiempo del depósito, así que Virginia devuelve el saldo antiguo. El depósito ocurrió, se confirmó, y luego una lectura posterior no lo vio. Eso rompe la [linealizabilidad](https://en.wikipedia.org/wiki/Linearizability), y es exactamente el tipo de anomalía que aparece una vez al año como un ticket de soporte desconcertante.

Los relojes lógicos como un [Reloj de Lamport](../reloj-de-lamport/) ordenarían los eventos si la lectura llevara la marca de tiempo del depósito. Aquí no la lleva: el teléfono habló con dos regiones distintas y no pasó nada entre ellas. Necesitas marcas de tiempo que respeten el orden del tiempo real sin ningún mensaje que conecte las dos operaciones.

## Contexto y fuerzas

- **Los relojes no coinciden.** La sincronización reduce el desfase pero nunca lo elimina; la deriva, el retraso de la red y el leap smearing agregan error.
- **El orden en tiempo real les importa a las personas usuarias.** Después de que se confirma una escritura, cada lectura posterior en cualquier lugar debería verla.
- **La coordinación es cara entre regiones.** Un viaje de ida y vuelta entre continentes cuesta decenas de milisegundos; evitar uno por lectura es valioso.
- **La incertidumbre puede medirse.** Una buena infraestructura de tiempo puede informar no solo de la hora sino de lo equivocada que podría estar.
- **Esperar cuesta latencia.** Cada milisegundo de incertidumbre se vuelve un milisegundo agregado a las escrituras, a las lecturas o a ambas.
- **Las cotas deben ser fiables.** Si el error real alguna vez supera la cota informada, la garantía se rompe en silencio.

## Solución

Reemplaza «¿qué hora es?» por «¿cómo de temprano y cómo de tarde podría ser?». Un reloj acotado devuelve un intervalo `[earliest, latest]` que está garantizado que contiene el tiempo verdadero. El ancho del intervalo es la incertidumbre actual, normalmente unos cuantos milisegundos con una buena fuente de tiempo y menos de un milisegundo con hardware dedicado.

Luego aplica dos reglas:

1. **Espera de escritura (commit wait).** Cuando un nodo confirma una escritura, asigna la marca de tiempo `ts = now().latest`, que es igual o posterior al tiempo verdadero. Hace la escritura durable y replicada, y luego espera hasta que `now().earliest > ts` antes de confirmarle al cliente. En ese punto, el tiempo verdadero ya pasó `ts` en cada nodo del clúster correctamente sincronizado, así que cualquier lectura que empiece después en cualquier lugar elegirá una marca de tiempo de lectura mayor que `ts`.
2. **Espera de lectura.** Cuando a un nodo se le pide leer en una marca de tiempo, por ejemplo una que proporciona un cliente o que eligió otro nodo, y esa marca de tiempo todavía no está con seguridad en el pasado en este nodo, el nodo espera hasta que `now().earliest > readTs`. Después de la espera, ninguna escritura que este nodo acepte en el futuro puede recibir una marca de tiempo igual o menor que `readTs`, así que el resultado de la lectura no puede invalidarse por una escritura que aparezca después.

Ambas esperas duran como mucho aproximadamente el ancho del intervalo de incertidumbre. El patrón convierte la incertidumbre del reloj en latencia, por eso los sistemas que dependen de él invierten en mantener pequeña esa incertidumbre.

Los participantes son:

- **Reloj acotado**: una fuente de tiempo que devuelve un intervalo que está garantizado que contiene el tiempo verdadero (TrueTime de Spanner, el daemon ClockBound de AWS o una estimación conservadora a partir de las estadísticas de NTP).
- **Almacén versionado**: conserva varias versiones con marca de tiempo por clave para que sean posibles las lecturas en una marca de tiempo.
- **Escritor (coordinador de transacciones)**: asigna la marca de tiempo de confirmación y realiza la espera de confirmación.
- **Lector**: elige o recibe una marca de tiempo de lectura y espera hasta que esté con seguridad en el pasado antes de leer.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant F as Frankfurt node
    participant V as Virginia node
    C->>F: deposit 500
    Note over F: now() = [100, 107], ts = 107
    F->>V: replicate balance at ts 107
    Note over F: wait until now().earliest > 107
    F-->>C: acknowledged at ts 107
    C->>V: read balance
    Note over V: now() = [105, 112], read at 112
    V-->>C: balance includes deposit
```

El reloj de Fráncfort dice que el tiempo verdadero está en algún punto entre 100 y 107, así que marca el depósito con 107, la hora actual más tardía posible. Replica la escritura y luego espera hasta que incluso su estimación más temprana pase 107 antes de confirmar. Para cuando el cliente escucha «listo», el tiempo verdadero ya pasó 107. Cuando el cliente luego le pregunta a Virginia, el intervalo de Virginia debe contener el tiempo verdadero, así que su cota más tardía está por encima de 107, y una lectura en esa marca de tiempo incluye el depósito, sin ningún mensaje entre las dos operaciones más allá de la replicación que ocurrió durante la confirmación.

## Ejemplo

El reloj acotado de abajo deriva su intervalo del reloj del sistema y de un error máximo configurado. En producción le pedirías a un daemon de tiempo la cota de error real; la interfaz sigue siendo la misma.

```typescript
import { performance } from "node:perf_hooks";
import { setTimeout as sleep } from "node:timers/promises";

export interface TimeInterval {
  readonly earliest: number; // milliseconds since the Unix epoch
  readonly latest: number;
}

export interface BoundedClock {
  now(): TimeInterval;
}

export class SystemBoundedClock implements BoundedClock {
  constructor(private readonly maxErrorMs: number, private readonly offsetMs = 0) {}

  now(): TimeInterval {
    const t = performance.timeOrigin + performance.now() + this.offsetMs;
    return { earliest: t - this.maxErrorMs, latest: t + this.maxErrorMs };
  }
}

/** Resolve once every correctly synchronized clock has passed the timestamp. */
export async function waitUntilPast(clock: BoundedClock, ts: number): Promise<number> {
  const started = performance.now();
  for (let now = clock.now(); now.earliest <= ts; now = clock.now()) {
    await sleep(Math.max(1, Math.ceil(ts - now.earliest)));
  }
  return performance.now() - started;
}

interface Version {
  readonly ts: number;
  readonly value: number;
}

export class VersionedStore {
  private readonly versions = new Map<string, Version[]>();

  put(key: string, ts: number, value: number): void {
    const list = this.versions.get(key) ?? [];
    list.push({ ts, value });
    list.sort((a, b) => a.ts - b.ts);
    this.versions.set(key, list);
  }

  getAt(key: string, ts: number): Version | undefined {
    const list = this.versions.get(key) ?? [];
    for (let i = list.length - 1; i >= 0; i--) if (list[i].ts <= ts) return list[i];
    return undefined;
  }
}
```

Cada región ejecuta un nodo con su propio reloj y su propia réplica. Las escrituras se replican de forma síncrona en este modelo simplificado y luego realizan la espera de confirmación; las lecturas en una marca de tiempo proporcionada realizan la espera de lectura.

```typescript
export class RegionNode {
  readonly store = new VersionedStore();
  private peers: RegionNode[] = [];

  constructor(readonly region: string, private readonly clock: BoundedClock) {}

  snapshotTimestamp(): number {
    return this.clock.now().latest;
  }

  connect(peers: RegionNode[]): void {
    this.peers = peers.filter((p) => p !== this);
  }

  async write(key: string, value: number): Promise<{ ts: number; waitedMs: number }> {
    const ts = this.clock.now().latest;
    this.store.put(key, ts, value);
    for (const peer of this.peers) peer.store.put(key, ts, value); // stands in for consensus replication
    const waitedMs = await waitUntilPast(this.clock, ts); // commit wait
    return { ts, waitedMs };
  }

  async read(key: string, atTs?: number): Promise<number | undefined> {
    const readTs = atTs ?? this.clock.now().latest;
    await waitUntilPast(this.clock, readTs); // read wait: no future local write can land at or below readTs
    return this.store.getAt(key, readTs)?.value;
  }
}

// Frankfurt's clock runs 3 ms ahead of Virginia's; both promise an error bound of 4 ms.
const frankfurt = new RegionNode("eu-central", new SystemBoundedClock(4, +1.5));
const virginia = new RegionNode("us-east", new SystemBoundedClock(4, -1.5));
const cluster = [frankfurt, virginia];
cluster.forEach((node) => node.connect(cluster));

await frankfurt.write("acct-7731:balance", 1_200);
const deposit = await frankfurt.write("acct-7731:balance", 1_700);
console.log(`deposit at ${deposit.ts.toFixed(1)}, commit wait ${deposit.waitedMs.toFixed(1)} ms`);

// A read that starts after the acknowledgment sees the deposit in any region.
console.log(await virginia.read("acct-7731:balance")); // 1700

// A snapshot read at a timestamp picked by Frankfurt waits on Virginia if needed.
const reportTs = frankfurt.snapshotTimestamp();
console.log(await virginia.read("acct-7731:balance", reportTs)); // 1700
```

Con una cota de error de 4 milisegundos, cada espera de confirmación dura aproximadamente 8 milisegundos: la marca de tiempo se tomó en la parte superior del intervalo, y el nodo espera hasta que la parte inferior del intervalo la pase. Ese es el precio, pagado en cada escritura, de nunca necesitar un mensaje para ordenar dos operaciones entre regiones.

## Cuándo usarlo

- Necesitas lecturas y escrituras linealizables o con consistencia externa entre nodos o regiones, y quieres evitar un viaje de ida y vuelta de coordinación en cada lectura.
- Tu infraestructura proporciona cotas de error de reloj estrechas y fiables, por ejemplo, referencias de GPS y de relojes atómicos, servicios de tiempo de precisión de un proveedor de nube o un daemon de tiempo que informa de su error.
- Atiendes lecturas de instantáneas consistentes en una marca de tiempo elegida desde cualquier réplica, como respaldos, consultas analíticas o informes entre regiones.
- La latencia de escritura puede absorber unos cuantos milisegundos, pero la latencia de lectura entre regiones no puede absorber un viaje de ida y vuelta completo.
- Estás construyendo o eligiendo una base de datos multiversión donde las marcas de tiempo ordenan las transacciones.

## Cuándo no usarlo

- Tus relojes no tienen una cota de error fiable. Una espera basada en una cota adivinada da una falsa sensación de corrección. Usa consenso en cada operación o un [Reloj lógico híbrido](../reloj-lógico-híbrido/) con garantías más débiles.
- La incertidumbre es grande (decenas o cientos de milisegundos). Cada escritura esperaría todo ese tiempo; el consenso ordinario puede ser más rápido.
- Solo necesitas un orden causal entre operaciones que ya intercambian mensajes. Un [Reloj de Lamport](../reloj-de-lamport/) o un reloj híbrido no cuestan ninguna espera.
- Un solo líder atiende todas las lecturas y escrituras de una clave. El líder ya ordena las operaciones; no se necesita comparar relojes entre nodos.
- Tu carga de trabajo tiene muchas escrituras y es sensible a la latencia, mientras que las lecturas pueden tolerar la desactualización, como la ingesta de telemetría.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Orden en tiempo real entre nodos sin mensajes extra por lectura | Cada escritura (o lectura) paga una espera proporcional a la incertidumbre del reloj |
| Lecturas de instantáneas consistentes desde cualquier réplica en cualquier marca de tiempo | La corrección depende de que la cota del reloj nunca se viole |
| Simple de enunciar y de razonar una vez que la cota se cumple | Requiere una buena infraestructura de tiempo y supervisión del error del reloj |
| Escala de forma global sin un oráculo central de marcas de tiempo | Difícil de probar: las violaciones aparecen solo cuando los relojes se portan mal |
| Se compone con el almacenamiento multiversión y la confirmación en dos fases | Una incertidumbre grande o fluctuante degrada directamente la latencia |

La tensión central está entre la infraestructura de tiempo y la latencia. Cada milisegundo de incertidumbre que quitas de tus relojes quita un milisegundo de espera de cada escritura. Google invirtió en receptores GPS y relojes atómicos para Spanner para mantener pequeña la incertidumbre de TrueTime; CockroachDB decidió no requerir hardware especial y, en su lugar, usa un desfase máximo configurado más amplio, un [Reloj lógico híbrido](../reloj-lógico-híbrido/) y reinicios de lectura dentro de una ventana de incertidumbre, aceptando reintentos ocasionales en lugar de esperar en cada escritura. El lado que elijas depende de lo que tu plataforma pueda garantizar sobre el tiempo.

## Notas de implementación

- **Confía solo en las cotas informadas.** Deriva el intervalo de la propia estimación de error del daemon de tiempo, no de una constante que esperas que sea segura. El daemon de código abierto ClockBound de AWS expone exactamente este tipo de intervalo.
- **Vigila la cota del reloj en producción.** Alerta cuando crezca la incertidumbre informada, y haz que los nodos dejen de atender (o recurran a una coordinación más lenta) cuando su reloj no esté sincronizado. Un nodo con un reloj roto debe retirarse en lugar de violar el orden.
- **Solapa la espera con trabajo útil.** Spanner ejecuta la espera de confirmación en paralelo con la replicación mediante Paxos, así que la espera a menudo ya terminó para cuando termina la replicación.
- **Sigue las escrituras en vuelo para las lecturas.** Un almacén real también debe esperar las escrituras a las que se les asignó una marca de tiempo por debajo de la marca de tiempo de lectura pero que todavía no se aplican. Spanner llama safe time al punto hasta el cual una réplica está completa.
- **Usa marcas de tiempo de la parte superior del intervalo.** Asignar `latest` a las escrituras y comparar contra `earliest` al esperar es lo que hace funcionar el argumento; confundir los dos lo rompe en silencio.
- **Considera la alternativa de reiniciar la lectura.** En lugar de esperar, un lector que encuentra un valor dentro de su ventana de incertidumbre puede reiniciar en una marca de tiempo más alta. Esto mueve el coste de cada escritura a la lectura ocasional.
- **Usa los arrendamientos para el liderazgo con cuidado.** Los arrendamientos de líder del patrón [Arrendamiento](../arrendamiento/) también dependen de una desviación acotada de los relojes; los sistemas que usan ambos deberían derivar sus cotas de la misma fuente.

## Usos conocidos

- Google Spanner usa la API de TrueTime, que devuelve un intervalo con un error acotado, y realiza la espera de confirmación para proporcionar consistencia externa.
- CockroachDB mantiene un intervalo de incertidumbre basado en un desfase máximo de reloj configurado y reinicia las lecturas que encuentran valores dentro de él; para las tablas globales también escribe en marcas de tiempo futuras y hace que las transacciones esperen la diferencia, un retraso al estilo de la espera de confirmación.
- YugabyteDB usa hybrid time con un desfase máximo de reloj configurado y gestiona las lecturas dentro de la ventana de incertidumbre.
- AWS publica ClockBound, un daemon de código abierto y una biblioteca cliente que informan de cotas de error del reloj para usarse exactamente en este tipo de algoritmo.

## Patrones relacionados

- [Reloj lógico híbrido](../reloj-lógico-híbrido/): combina el tiempo físico con un contador lógico; preserva la causalidad sin esperar, pero no garantiza el orden en tiempo real entre operaciones no relacionadas.
- [Reloj de Lamport](../reloj-de-lamport/): orden puramente lógico mediante mensajes; sin suposiciones sobre relojes y sin esperas.
- [Valor versionado](../valor-versionado/): el almacenamiento multiversión que permite que las lecturas ocurran en una marca de tiempo.
- [Arrendamiento](../arrendamiento/): otro patrón cuya seguridad depende de una desviación acotada de los relojes.
- [Registro replicado](../registro-replicado/): replica las escrituras con marca de tiempo; la espera de confirmación puede solaparse con la replicación del registro.
- [Confirmación en dos fases](../confirmación-en-dos-fases/): las transacciones distribuidas eligen una marca de tiempo de confirmación entre los participantes y luego realizan la espera.
- [Lecturas en seguidores](../lecturas-en-seguidores/): los relojes acotados permiten que los seguidores atiendan lecturas consistentes en una marca de tiempo segura.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://martinfowler.com/books/patterns-distributed.html>
- Unmesh Joshi, «Clock-Bound Wait», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/clock-bound-wait.html>
- James C. Corbett y colegas, «Spanner: Google's Globally-Distributed Database», OSDI 2012. <https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett>
- Barbara Liskov, «Practical Uses of Synchronized Clocks in Distributed Systems», Proceedings of the Tenth Annual ACM Symposium on Principles of Distributed Computing (PODC), 1991.
- Cockroach Labs, «Transaction Layer», documentación de CockroachDB. <https://www.cockroachlabs.com/docs/stable/architecture/transaction-layer>
- Amazon Web Services, ClockBound. <https://github.com/aws/clock-bound>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 8, «The Trouble with Distributed Systems». <https://dataintensive.net/>
- Wikipedia, «Clock synchronization». <https://en.wikipedia.org/wiki/Clock_synchronization>
- Wikipedia, «Spanner (database)». <https://en.wikipedia.org/wiki/Spanner_(database)>
