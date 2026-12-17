---
title: Lecturas en seguidores
slug: lecturas-en-seguidores
category: distributed-systems
kind: pattern
summary: Atiende las solicitudes de lectura desde las réplicas seguidoras en lugar del líder para repartir la carga y reducir la latencia, mientras controlas qué tan desactualizadas pueden estar las respuestas.
aliases:
  - Lecturas en réplicas
  - Lectura desde seguidores
  - Follower Reads
  - Replica reads
  - Read from followers
tags:
  - distributed-systems
  - replication
  - consistency
  - latency
related:
  - líder-y-seguidores
  - replicación-primario-réplica
  - marca-de-agua-alta
  - valor-versionado
  - reloj-lógico-híbrido
  - arrendamiento
  - segregación-de-responsabilidades-de-comandos-y-consultas
  - quórum
---
# Lecturas en seguidores

## Resumen

Las lecturas en seguidores permiten que los clientes lean de las réplicas seguidoras en lugar de ir siempre al líder. Los seguidores ya tienen copias de los datos, así que usarlos para las lecturas reparte la carga por el clúster y permite que los clientes en regiones lejanas lean de una copia cercana. El precio es que un seguidor puede ir atrasado respecto del líder, así que el patrón siempre viene con una regla sobre qué tan desactualizada puede estar una lectura, y a menudo con un mecanismo que permite que un cliente lea sus propias escrituras.

## También conocido como

Lecturas en réplicas (replica reads), lectura desde seguidores (read from followers), lectura desde secundarios. MongoDB lo expone como read preference; CockroachDB lo llama follower reads.

## Intención

Usar la capacidad de lectura y la dispersión geográfica de las réplicas seguidoras, dándole a cada cliente una garantía de consistencia en la que pueda confiar, como desactualización acotada o leer tus propias escrituras.

## Problema

Un catálogo de productos se ejecuta en un clúster que usa replicación de [Líder y seguidores](../líder-y-seguidores/): un líder en Virginia y seguidores en Fráncfort y Singapur. Cada lectura y cada escritura van al líder, porque el líder siempre tiene los datos más recientes.

Dos cosas duelen. Primero, el líder está saturado. El catálogo atiende unas cien lecturas por cada escritura, y todas pegan en un nodo mientras los seguidores están casi inactivos, con los mismos datos. Segundo, las personas compradoras en Singapur esperan más de 200 milisegundos por cada búsqueda de producto, porque cada una cruza el Pacífico hasta Virginia y de vuelta, aunque haya una copia completa del catálogo en la misma región que la persona compradora.

Enviar las lecturas al seguidor más cercano resuelve ambos problemas e introduce un tercero. Un comerciante en Singapur actualiza un precio, la escritura va al líder, la página se recarga desde el seguidor de Singapur antes de que la replicación se ponga al día, y el comerciante ve el precio viejo. Lo actualiza de nuevo, suponiendo que el primer intento falló. Ahora hay dos cambios de precio en el registro. Nadie perdió datos, pero el sistema violó una garantía que las personas usuarias dan por sentada: que puedes ver lo que acabas de escribir.

## Contexto y fuerzas

- **Las lecturas normalmente superan a las escrituras**, a menudo por uno o dos órdenes de magnitud, así que el líder se vuelve un cuello de botella de lectura mucho antes de ser uno de escritura.
- **La latencia sigue a la distancia.** Una réplica en la región del cliente responde mucho más rápido que un líder en otro continente.
- **La replicación es asíncrona o se rezaga.** Incluso con replicación síncrona por quórum, algunos seguidores van detrás del líder, a veces por segundos bajo carga o durante un tropiezo de la red.
- **Lecturas distintas necesitan garantías distintas.** Un listado de productos puede tener unos segundos de antigüedad. La página de configuración de una persona usuaria debe reflejar su último guardado. Un saldo de cuenta usado para autorizar un pago debe estar al día.
- **El comportamiento monotónico importa.** Un cliente que cambia entre seguidores puede ver datos aparecer y luego desaparecer si un seguidor va detrás de otro.
- **La conmutación por error debe seguir funcionando.** Un seguidor que atiende lecturas también debe saber cuándo se quedó demasiado atrás o perdió contacto con el líder.

## Solución

Deja que los seguidores respondan las solicitudes de lectura, y adjunta a cada lectura un requisito de consistencia para que un seguidor pueda decidir si tiene permitido responder.

Los participantes son:

- **Líder**: acepta todas las escrituras, le asigna a cada una una posición en el registro (un índice o una marca de tiempo) y las replica hacia los seguidores.
- **Seguidores**: aplican el registro en orden y rastrean hasta dónde lo han aplicado, su índice aplicado, y qué tan recientemente supieron del líder.
- **Enrutador de lecturas**: del lado del cliente o en un proxy, elige una réplica para cada lectura, normalmente el seguidor sano más cercano.
- **Token de consistencia**: lo que el cliente sabe sobre su propia historia, normalmente el índice del registro o el [Valor versionado](../valor-versionado/) de su última escritura.
- **Regla de desactualización**: decide si un seguidor puede atender una lectura. Las reglas comunes son:
  - **Cualquier seguidor (consistencia eventual).** Responde de inmediato. Está bien para listados, recomendaciones y analítica.
  - **Desactualización acotada.** Responde solo si se sabe que el seguidor no va más atrás del líder que un intervalo configurado, usando latidos o marcas de tiempo basadas en relojes.
  - **Leer tus propias escrituras.** Responde solo si el índice aplicado del seguidor es al menos el token del cliente; si no, espera brevemente o redirige al líder.
  - **[Linealizable](https://en.wikipedia.org/wiki/Linearizability).** Ve al líder, o haz que el seguidor confirme el índice de confirmación actual del líder antes de responder (el enfoque ReadIndex de Raft).

Leer tus propias escrituras es una de las garantías de sesión definidas por Terry y sus colegas, junto con las lecturas monotónicas, las escrituras que siguen a las lecturas y las escrituras monotónicas. Pegar a un cliente a un seguidor por sesión da lecturas monotónicas de forma barata; pasar el índice más alto que ha visto el cliente las da incluso entre seguidores.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client (Singapore)
    participant L as Leader (Virginia)
    participant F as Follower (Singapore)
    C->>L: update price of SKU-42
    L-->>C: ok, written at index 9001
    L->>F: replicate entries (in progress)
    C->>F: read SKU-42, min index 9001
    alt follower has applied 9001
        F-->>C: price as of 9001
    else follower behind
        F->>F: wait up to 50 ms for index 9001
        F-->>C: price, or redirect to leader
    end
```

El cliente recuerda el índice del registro de su escritura y lo envía con la siguiente lectura. El seguidor cercano atiende la lectura directamente si ya aplicó ese índice. Si no, espera un poco a que la replicación se ponga al día, y si eso falla, le dice al cliente que lea del líder. Las lecturas sin token, como la navegación anónima de productos, se atienden directamente desde el seguidor.

## Ejemplo

El cliente de abajo enruta las lecturas por nivel de consistencia y lleva un token de sesión para leer tus propias escrituras. Los seguidores exponen su índice aplicado en cada respuesta, así que el cliente también puede mantener las lecturas monotónicas.

```typescript
type ReadConsistency =
  | { level: "eventual" }
  | { level: "bounded"; maxStalenessMs: number }
  | { level: "read-your-writes" }
  | { level: "strong" };

interface ReplicaReadResponse<T> {
  value: T | undefined;
  appliedIndex: number;
  stalenessMs: number; // time since this replica last heard from the leader
}

interface Replica {
  id: string;
  isLeader: boolean;
  latencyMs: number;
  read<T>(key: string, minIndex: number, waitMs: number): Promise<ReplicaReadResponse<T> | "behind">;
  write(key: string, value: unknown): Promise<{ index: number }>;
}

export class CatalogClient {
  private sessionIndex = 0; // highest log index this session has written or observed

  constructor(private readonly replicas: Replica[]) {}

  private get leader(): Replica {
    const leader = this.replicas.find((r) => r.isLeader);
    if (!leader) throw new Error("no known leader");
    return leader;
  }

  private nearestFollower(): Replica | undefined {
    return this.replicas
      .filter((r) => !r.isLeader)
      .sort((a, b) => a.latencyMs - b.latencyMs)[0];
  }

  async write(key: string, value: unknown): Promise<void> {
    const { index } = await this.leader.write(key, value);
    this.sessionIndex = Math.max(this.sessionIndex, index);
  }

  async read<T>(key: string, consistency: ReadConsistency): Promise<T | undefined> {
    const follower = this.nearestFollower();
    if (consistency.level === "strong" || !follower) return this.readFrom<T>(this.leader, key, 0);

    // Eventual and bounded reads still respect monotonic reads within the session.
    const minIndex = this.sessionIndex;
    const waitMs = consistency.level === "read-your-writes" ? 50 : 0;
    const response = await follower.read<T>(key, minIndex, waitMs);

    if (response === "behind") return this.readFrom<T>(this.leader, key, minIndex);
    if (consistency.level === "bounded" && response.stalenessMs > consistency.maxStalenessMs) {
      return this.readFrom<T>(this.leader, key, minIndex);
    }
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }

  private async readFrom<T>(replica: Replica, key: string, minIndex: number): Promise<T | undefined> {
    const response = await replica.read<T>(key, minIndex, 0);
    if (response === "behind") throw new Error(`replica ${replica.id} cannot serve index ${minIndex}`);
    this.sessionIndex = Math.max(this.sessionIndex, response.appliedIndex);
    return response.value;
  }
}
```

El panel del comerciante y la tienda pública usan el mismo cliente con garantías distintas.

```typescript
interface Product { sku: string; name: string; priceCents: number }
declare const replicas: Replica[];

const merchantSession = new CatalogClient(replicas);
await merchantSession.write("product:SKU-42", { sku: "SKU-42", name: "Trail Shoe", priceCents: 12_900 });
const updated = await merchantSession.read<Product>("product:SKU-42", { level: "read-your-writes" });
console.log(`merchant sees ${updated?.priceCents}`); // always 12900

const storefront = new CatalogClient(replicas);
const listing = await storefront.read<Product>("product:SKU-42", { level: "bounded", maxStalenessMs: 5_000 });
console.log(`shopper sees ${listing?.priceCents}`); // at most five seconds old
```

En el seguidor, `read` compara `minIndex` con su índice aplicado. Si va atrasado, espera hasta `waitMs` a que se aplique el registro (una pequeña [Lista de espera de solicitudes](../lista-de-espera-de-solicitudes/) indexada por índice funciona bien) y devuelve `"behind"` si la espera vence. En un servicio real, el índice de sesión viajaría en una cookie o en un encabezado de respuesta para que sobreviva entre solicitudes e instancias de servidor.

## Cuándo usarlo

- Las lecturas superan por mucho a las escrituras y el líder es el cuello de botella de lectura.
- Los clientes están repartidos entre regiones y un seguidor está cerca de muchos de ellos.
- Muchas lecturas pueden tolerar datos de unos segundos de antigüedad: catálogos, feeds, resultados de búsqueda, tableros, informes.
- Puedes identificar las lecturas que necesitan datos más frescos y darles una regla más fuerte (leer tus propias escrituras o lecturas en el líder).
- Quieres que los seguidores sigan atendiendo lecturas durante una elección de líder breve, aceptando la desactualización en lugar de una interrupción.

## Cuándo no usarlo

- Las lecturas deben ser linealizables, como revisar un saldo antes de autorizar un pago o adquirir un candado, y no tienes un mecanismo de ReadIndex ni de arrendamiento. Lee del líder.
- El volumen de escrituras es alto en relación con las lecturas, así que los seguidores rara vez están al día y la mayoría de las lecturas terminan redirigidas de todos modos.
- La aplicación no puede llevar un token de sesión, y aun así las personas usuarias esperan ver sus propios cambios de inmediato.
- Necesitas una forma de datos distinta para las lecturas, no solo más copias. Eso pide la [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/) con un modelo de lectura separado o una [Vista materializada](../vista-materializada/).
- Un pequeño conjunto de claves calientes que rara vez cambian sobrecarga al líder. Una caché de [Caché lateral](../caché-lateral/) frente a él puede aliviar la carga con menos maquinaria.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reparte la carga de lectura entre todas las réplicas | Las lecturas pueden devolver datos desactualizados |
| Menor latencia para los clientes cercanos a un seguidor | Leer tus propias escrituras y las lecturas monotónicas necesitan tokens o adherencia de sesión |
| Las lecturas pueden continuar durante una elección de líder | Las cotas de desactualización dependen de los latidos o de la precisión de los relojes |
| Usa réplicas que de todos modos existen por durabilidad | Las redirecciones al líder ante el rezago agregan picos de latencia |
| Elección del nivel de consistencia por solicitud | Las personas desarrolladoras de aplicaciones deben entender y elegir correctamente los niveles de consistencia |

La tensión central es la frescura contra el costo. Cada garantía más fuerte que «eventual» requiere que el seguidor sepa algo sobre el progreso del líder, esperando, revisando o confiando en los relojes, y cada una de esas opciones cuesta latencia o agrega suposiciones. Haz que el camino barato sea el predeterminado solo para las lecturas que de verdad toleran la desactualización, y haz que los niveles más fuertes sean fáciles de pedir. Monitorea el rezago de replicación, porque un seguidor rezagado convierte en silencio las lecturas de desactualización acotada en lecturas en el líder y devuelve la carga a donde empezó.

## Notas de implementación

- **Lecturas en seguidores contra replicación primario-réplica.** La [Replicación primario-réplica](../replicación-primario-réplica/) describe cómo se copian los datos. Las lecturas en seguidores son la decisión de atender lecturas desde esas copias y las reglas de consistencia que lo hacen seguro.
- **Rastrea el índice aplicado, no el recibido.** Un seguidor debería comparar los tokens contra el índice que aplicó a su estado, no solo el que escribió en su registro. Con los sistemas de quórum, también debería exponer solo las entradas en la [Marca de agua alta](../marca-de-agua-alta/) o por debajo, para que una lectura nunca devuelva datos que todavía podrían revertirse.
- **Desactualización acotada con relojes.** CockroachDB y Spanner atienden lecturas a una marca de tiempo un poco en el pasado que los seguidores tienen garantizada, usando closed timestamps o safe time. Las marcas de tiempo del [Reloj lógico híbrido](../reloj-lógico-híbrido/) hacen esto práctico sin relojes atómicos.
- **Lecturas linealizables desde los seguidores.** En Raft, un seguidor puede pedirle al líder su índice de confirmación (ReadIndex), esperar a aplicar hasta él y luego responder. Un líder que tiene un [Arrendamiento](../arrendamiento/) puede responder lecturas de forma local sin un viaje de ida y vuelta.
- **Tokens de versión.** Si los valores llevan versiones, como en el [Valor versionado](../valor-versionado/), el cliente puede pasar la versión que vio por última vez y el seguidor puede atender una lectura en esa versión o en una más nueva.
- **Pruebas.** Simula el rezago pausando la replicación hacia un seguidor. Comprueba que las lecturas de leer tus propias escrituras esperen, redirijan o devuelvan el valor nuevo, y nunca devuelvan uno más viejo.

## Usos conocidos

- Los servidores hot standby de PostgreSQL responden consultas de solo lectura mientras aplican el WAL del primario.
- Las read preferences de MongoDB (`primary`, `primaryPreferred`, `secondary`, `secondaryPreferred`, `nearest`) enrutan las lecturas hacia los secundarios, con `maxStalenessSeconds` para la desactualización acotada.
- Las follower reads de CockroachDB atienden lecturas un poco desactualizadas desde la réplica más cercana usando `AS OF SYSTEM TIME`.
- Apache Kafka, desde la versión 2.4, permite que los consumidores obtengan datos de la réplica más cercana (KIP-392).
- Apache ZooKeeper atiende las lecturas desde el servidor al que esté conectado un cliente, y ofrece `sync` para los clientes que necesitan los datos más recientes.
- Las réplicas de lectura de Amazon RDS y las réplicas de Amazon Aurora atienden el tráfico de lectura desde copias actualizadas de forma asíncrona.

## Patrones relacionados

- [Líder y seguidores](../líder-y-seguidores/): la configuración de replicación sobre la que se construyen las lecturas en seguidores.
- [Replicación primario-réplica](../replicación-primario-réplica/): el mecanismo de copia; este patrón trata de leer desde las copias.
- [Marca de agua alta](../marca-de-agua-alta/): limita lo que un seguidor puede exponer a los lectores.
- [Valor versionado](../valor-versionado/): les da a los clientes una versión en la que leer, o después de ella.
- [Reloj lógico híbrido](../reloj-lógico-híbrido/): hace posibles las lecturas de desactualización acotada basadas en marcas de tiempo.
- [Arrendamiento](../arrendamiento/): permite que un líder atienda lecturas linealizables sin un viaje de ida y vuelta a un quórum.
- [Quórum](../quórum/): las lecturas por quórum son la alternativa cuando no se puede confiar en que ningún seguidor por sí solo esté al día.
- [Segregación de responsabilidades de comandos y consultas](../segregación-de-responsabilidades-de-comandos-y-consultas/): separa por completo los modelos de lectura en lugar de leer desde las réplicas.

## Referencias y lecturas adicionales

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, «Follower Reads», martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/follower-reads.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, capítulo 5, «Replication». <https://dataintensive.net/>
- Douglas B. Terry, Alan J. Demers, Karin Petersen, Mike J. Spreitzer, Marvin M. Theimer y Brent B. Welch, «Session Guarantees for Weakly Consistent Replicated Data», Parallel and Distributed Information Systems (PDIS), 1994.
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX Annual Technical Conference, 2014. <https://raft.github.io/raft.pdf>
- Documentación de MongoDB, «Read Preference». <https://www.mongodb.com/docs/manual/core/read-preference/>
- Documentación de CockroachDB, «Follower Reads». <https://www.cockroachlabs.com/docs/stable/follower-reads>
- Documentación de PostgreSQL, «Hot Standby». <https://www.postgresql.org/docs/current/hot-standby.html>
- Wikipedia, «Eventual consistency». <https://en.wikipedia.org/wiki/Eventual_consistency>
