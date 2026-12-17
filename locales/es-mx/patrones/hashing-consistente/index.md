---
title: Hashing consistente
slug: hashing-consistente
category: distributed-systems
kind: pattern
summary: Mapea las claves y los servidores sobre el mismo anillo de hash para que agregar o quitar un servidor mueva solo las claves vecinas en lugar de reacomodar casi todo.
aliases:
  - Anillo de hash
  - Hashing de anillo
  - Consistent Hashing
  - Hash Ring
  - Ring Hashing
tags:
  - distributed-systems
  - partitioning
  - sharding
  - caching
  - load-balancing
related:
  - particiones-fijas
  - particiones-por-rango-de-claves
  - replicación-sin-líder
  - diseminación-por-chismes
  - fragmentación-aleatoria
  - caché-de-lectura-directa
  - multitenencia
---
# Hashing consistente

## Resumen

El hashing consistente coloca tanto los servidores como las claves en posiciones de un espacio de hash circular, y asigna cada clave al primer servidor que se encuentra caminando en el sentido de las manecillas del reloj desde la posición de la clave. Cuando un servidor se une o se va, solo las claves del arco junto a él cambian de dueño, aproximadamente 1/N de ellas, mientras todas las demás claves se quedan en su lugar. Los nodos virtuales, en los que cada servidor ocupa muchas posiciones en el anillo, suavizan la carga.

## También conocido como

Anillo de hash (Hash Ring), hashing de anillo (Ring Hashing). El hashing de encuentro (rendezvous hashing, o peso aleatorio más alto) y el jump consistent hash resuelven el mismo problema con mecánicas distintas y a menudo se agrupan bajo el mismo nombre.

## Intención

Distribuir las claves entre un conjunto cambiante de servidores de modo que la carga esté balanceada y que los cambios de membresía muevan la menor cantidad posible de claves, sin una tabla de búsqueda central que cada cliente deba consultar.

## Problema

Supón que tu servicio de sesiones guarda en caché los carritos de compras en ocho servidores de caché. La biblioteca cliente elige un servidor con `hash(cartId) % 8`. Es rápido, simple y balanceado.

Luego llega el Buen Fin y agregas un noveno servidor. Ahora la fórmula es `hash(cartId) % 9`, y para casi cada clave la respuesta cambia: se mueven alrededor de ocho de cada nueve claves. Cada búsqueda en la caché falla a la vez, cada falla cae hasta la base de datos, y la base de datos, ya bajo la carga de la temporada, se cae. Lo mismo pasa al revés cuando se cae un servidor de caché: el módulo se reduce y casi cada clave se vuelve a mapear, así que una sola falla vacía toda la caché.

El problema es que el hashing por módulo hace que la ubicación de cada clave dependa del número total de servidores. Necesitas una regla de ubicación en la que el servidor de una clave dependa solo de esa clave y de sus vecinos en algún espacio fijo, para que los cambios se mantengan locales.

## Contexto y fuerzas

- **Los cambios de membresía son rutina.** Los servidores se agregan por capacidad, se quitan por mantenimiento y se pierden por fallas, a menudo varias veces al día.
- **Mover datos es costoso.** Cada clave movida es una falla de caché, una copia por la red o un flujo de rebalanceo que compite con el tráfico en vivo.
- **La carga debería ser pareja.** Un esquema que deja a un servidor con el doble de claves que otro desperdicia capacidad y crea puntos calientes.
- **Los clientes quieren enrutar sin preguntar.** Un servicio de búsqueda en cada solicitud agrega latencia y una dependencia.
- **Los servidores difieren en tamaño.** Una máquina nueva puede tener el doble de memoria que una vieja y debería poseer proporcionalmente más.
- **La replicación necesita servidores distintos.** Guardar tres copias no tiene sentido si dos caen en la misma máquina.

## Solución

Elige una [función hash](https://en.wikipedia.org/wiki/Hash_function) con un espacio de salida grande, por ejemplo de 32 bits, y trata ese espacio como un círculo. Calcula el hash del identificador de cada servidor para ubicarlo en el círculo. Para encontrar al dueño de una clave, calcula el hash de la clave y camina en el sentido de las manecillas del reloj hasta toparte con un servidor.

Cuando se agrega un servidor, toma solo el arco entre su posición y su vecino en sentido contrario a las manecillas del reloj; esas claves se mueven del vecino al nuevo servidor y nada más cambia. Cuando se quita un servidor, su arco pasa a su sucesor en el sentido de las manecillas del reloj. En expectativa, un cambio de un servidor entre N mueve alrededor de 1/N de las claves, el mínimo posible.

Con una posición por servidor, los arcos varían mucho de longitud, así que la carga es dispareja. El arreglo estándar son los **nodos virtuales**: calcula el hash de cada servidor muchas veces (`cache-3#0`, `cache-3#1`, etcétera) para que posea muchos arcos pequeños dispersos por el anillo. Con 100 a 200 nodos virtuales por servidor, la carga se empareja, y cuando un servidor se va, sus claves se reparten entre muchos sucesores en lugar de caer todas en uno. La ponderación sale de forma natural: dale más nodos virtuales a un servidor más grande.

Los participantes son:

- **Anillo**: un arreglo ordenado de pares (posición, servidor), recorrido con búsqueda binaria.
- **Función hash**: mapea tanto las claves como las etiquetas de los nodos virtuales a posiciones; debe ser estable entre procesos y lenguajes, así que nunca uses el hash integrado de un lenguaje que se aleatoriza por proceso.
- **Fuente de membresía**: le dice a cada cliente qué servidores existen, por ejemplo, la configuración, un registro o la [Diseminación por chismes](../diseminación-por-chismes/).
- **Lista de preferencia**: para la replicación, los primeros R servidores físicos distintos que se encuentran caminando en el sentido de las manecillas del reloj desde la clave.

## Estructura

```mermaid
flowchart LR
    K1([key cart:981]) -->|hash, walk clockwise| V1[cache-2 vnode 17]
    K2([key cart:442]) -->|hash, walk clockwise| V2[cache-1 vnode 3]
    V1 --> S2[(cache-2)]
    V2 --> S1[(cache-1)]
    subgraph Ring[Sorted ring of virtual node positions]
        V2 --> V3[cache-3 vnode 40] --> V1 --> V4[cache-1 vnode 88] --> V2
    end
```

Las posiciones en el anillo están ordenadas. El hash de una clave cae entre dos posiciones, y la siguiente posición en el sentido de las manecillas del reloj nombra su nodo virtual, que pertenece a un servidor físico. Agregar un servidor inserta sus nodos virtuales en posiciones dispersas; cada inserción le quita una rebanada pequeña a un vecino.

## Ejemplo

El ejemplo implementa un anillo con nodos virtuales ponderados, una búsqueda del servidor dueño y una lista de preferencia para la replicación. Usa el módulo `crypto` integrado de Node para un hash estable.

```typescript
import { createHash } from "node:crypto";

interface RingEntry { position: number; server: string }

function hash32(value: string): number {
  // First 4 bytes of MD5: stable everywhere and well distributed. Not used for security.
  return createHash("md5").update(value).digest().readUInt32BE(0);
}

export class HashRing {
  private entries: RingEntry[] = [];
  private readonly weights = new Map<string, number>();

  constructor(private readonly vnodesPerWeight = 160) {}

  addServer(server: string, weight = 1): void {
    if (this.weights.has(server)) throw new Error(`${server} already on ring`);
    this.weights.set(server, weight);
    const count = Math.round(weight * this.vnodesPerWeight);
    for (let i = 0; i < count; i++) {
      this.entries.push({ position: hash32(`${server}#${i}`), server });
    }
    this.entries.sort((a, b) => a.position - b.position || a.server.localeCompare(b.server));
  }

  removeServer(server: string): void {
    if (!this.weights.delete(server)) return;
    this.entries = this.entries.filter((e) => e.server !== server);
  }

  serverFor(key: string): string {
    const [first] = this.preferenceList(key, 1);
    if (!first) throw new Error("ring is empty");
    return first;
  }

  // The first `count` distinct physical servers clockwise from the key.
  preferenceList(key: string, count: number): string[] {
    if (this.entries.length === 0) return [];
    const wanted = Math.min(count, this.weights.size);
    const result: string[] = [];
    let index = this.firstAtOrAfter(hash32(key));
    while (result.length < wanted) {
      const { server } = this.entries[index % this.entries.length]!;
      if (!result.includes(server)) result.push(server);
      index++;
    }
    return result;
  }

  private firstAtOrAfter(position: number): number {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid]!.position < position) lo = mid + 1;
      else hi = mid;
    }
    return lo === this.entries.length ? 0 : lo; // wrap around the circle
  }
}
```

Un cliente de caché de carritos usa el anillo para enrutar cada solicitud, y guarda cada carrito en dos servidores para que una sola falla no lo pierda:

```typescript
interface CacheConnection {
  get(key: string): Promise<string | undefined>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

class CartCache {
  constructor(
    private readonly ring: HashRing,
    private readonly connections: ReadonlyMap<string, CacheConnection>,
  ) {}

  async save(cartId: string, cartJson: string): Promise<void> {
    const targets = this.ring.preferenceList(`cart:${cartId}`, 2);
    await Promise.all(targets.map((s) => this.connections.get(s)!.set(`cart:${cartId}`, cartJson, 3_600)));
  }

  async load(cartId: string): Promise<string | undefined> {
    for (const server of this.ring.preferenceList(`cart:${cartId}`, 2)) {
      try {
        const value = await this.connections.get(server)!.get(`cart:${cartId}`);
        if (value !== undefined) return value;
      } catch {
        // fall through to the replica
      }
    }
    return undefined;
  }
}
```

Puedes comprobar directamente la promesa central. Agrega un noveno servidor y cuenta cuántas de 100,000 claves cambian de dueño:

```typescript
const ring = new HashRing();
for (let i = 1; i <= 8; i++) ring.addServer(`cache-${i}`);

const keys = Array.from({ length: 100_000 }, (_, i) => `cart:${i}`);
const before = new Map(keys.map((k) => [k, ring.serverFor(k)]));

ring.addServer("cache-9", 2); // a bigger machine takes a double share
const moved = keys.filter((k) => ring.serverFor(k) !== before.get(k)).length;

console.log(`${((moved / keys.length) * 100).toFixed(1)}% of keys moved`);
// Roughly 20% (2 of 10 weight units), and every moved key went to cache-9.
// With hash % 9 it would be close to 89%.
```

## Cuándo usarlo

- Las claves deben repartirse entre un conjunto de servidores que cambia con el tiempo: clústeres de caché, almacenes de llave-valor fragmentados, colas particionadas.
- Cada cliente debería calcular la ubicación de forma local a partir de una lista de membresía compartida, sin un servicio de búsqueda en el camino de la solicitud.
- Mover datos es costoso, así que un cambio de membresía debería perturbar la menor cantidad posible de claves.
- Necesitas enrutamiento pegajoso en un balanceador de carga, para que las solicitudes de la misma persona usuaria o sesión tiendan a llegar al mismo backend aunque los backends escalen.
- Los servidores tienen capacidades distintas y deberían poseer partes proporcionales.

## Cuándo no usarlo

- El conjunto de servidores es fijo durante la vida de los datos. El hashing por módulo simple es más sencillo y está perfectamente balanceado.
- Necesitas recorridos por rango sobre claves ordenadas. El hashing destruye el orden; usa [Particiones por rango de claves](../particiones-por-rango-de-claves/).
- Quieres una ubicación explícita, controlada por quien opera, y la capacidad de mover particiones completas. Las [Particiones fijas](../particiones-fijas/) con una tabla de mapeo te dan eso, y muchas bases de datos pasaron de anillos puros a números fijos de particiones exactamente por esta razón.
- Unas cuantas claves están extremadamente calientes. El hashing consistente balancea el número de claves, no la tasa de solicitudes, así que una clave celebridad de todos modos cae en un servidor.
- Tu objetivo es limitar el radio de impacto de un inquilino ruidoso. La [Fragmentación aleatoria](../fragmentación-aleatoria/) asigna a cada inquilino un subconjunto aleatorio de servidores para aislarlo, algo que un anillo no hace.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Un cambio de membresía mueve alrededor de 1/N de las claves | Sin muchos nodos virtuales, la carga es notablemente dispareja |
| Sin directorio central; los clientes enrutan de forma local | Cada cliente debe ver la misma membresía, o las claves van a lugares distintos |
| Ponderar por capacidad es directo | Los nodos virtuales cuestan memoria y hacen de las búsquedas una búsqueda binaria |
| Las réplicas en servidores distintos salen de forma natural de la lista de preferencia | No ayuda en absoluto con las claves calientes |
| Funciona con cualquier hash estable y cualquier identificador de servidor | Las consultas basadas en orden son imposibles |

La tensión central está entre la localidad del cambio y el control. El hashing consistente hace que el rebalanceo sea automático y mínimo, pero le entrega la ubicación a una función hash, así que no puedes decir con facilidad "mueve estas claves allá" ni garantizar que la parte de un servidor particular sea exactamente la correcta. Los sistemas que necesitan control operativo a menudo conservan el espíritu (calcular el hash de las claves en un espacio fijo) y reemplazan el anillo con un número fijo de particiones que un coordinador asigna a los servidores.

## Notas de implementación

- **Pónganse de acuerdo en la membresía.** Dos clientes con listas de servidores distintas enrutan la misma clave a servidores distintos. Distribuye la membresía desde una sola fuente, y tolera desacuerdos breves durante los cambios.
- **Usa un hash estable.** MD5, MurmurHash, xxHash y CRC32 son comunes. Lo que elijas, cada cliente en cada lenguaje debe calcular valores idénticos.
- **Ajusta el número de nodos virtuales.** Alrededor de 100 a 200 por servidor dan un desbalance de unos cuantos puntos porcentuales; mide con tu número real de servidores.
- **Desempata de forma determinista.** Dos nodos virtuales pueden caer en la misma posición; ordena también por nombre de servidor, como hace el ejemplo.
- **Planea el movimiento de datos.** Los anillos te dicen quién posee una clave ahora. Para los almacenes con estado, todavía necesitas transmitir los arcos movidos a sus nuevos dueños antes de cambiar las lecturas.
- **Considera las alternativas.** El hashing de encuentro puntúa cada servidor por clave y elige el más alto; no necesita anillo y maneja los pesos con limpieza a O(N) por búsqueda. El jump consistent hash no necesita memoria en absoluto, pero solo permite agregar o quitar la cubeta de número más alto.

## Usos conocidos

- Karger y sus colegas presentaron el hashing consistente en 1997 para distribuir cachés web, y el trabajo se volvió la base de la red de distribución de contenido de Akamai.
- Dynamo de Amazon particiona los datos en un anillo de hashing consistente con nodos virtuales y construye a partir de él las listas de preferencia, como se describe en su artículo de 2007.
- Apache Cassandra asigna rangos de tokens en un anillo, con nodos virtuales (vnodes) por servidor.
- La tabla hash distribuida Chord localiza las claves con un anillo de hashing consistente.
- Envoy ofrece las políticas de balanceo de carga ring hash y Maglev para el enrutamiento pegajoso.
- El algoritmo ketama de los clientes de memcached popularizó el hashing consistente para los clústeres de caché.

## Patrones relacionados

- [Particiones fijas](../particiones-fijas/): calcula el hash de las claves en un número fijo de particiones y mapea las particiones a servidores de forma explícita; más control, menos automático.
- [Particiones por rango de claves](../particiones-por-rango-de-claves/): particiona por rangos ordenados de claves, manteniendo posibles los recorridos por rango.
- [Replicación sin líder](../replicación-sin-líder/): los almacenes al estilo Dynamo usan la lista de preferencia del anillo para elegir las réplicas.
- [Diseminación por chismes](../diseminación-por-chismes/): una forma común de decirle a cada nodo qué servidores poseen qué posiciones.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): asigna a cada cliente un subconjunto aleatorio de servidores para aislar las fallas, un objetivo distinto de balancear las claves.
- [Caché de lectura directa](../caché-de-lectura-directa/): el patrón de caché que más a menudo se ubica encima de un clúster de caché con hashing consistente.
- [Multitenencia](../multitenencia/): la ubicación de los inquilinos entre fragmentos es un uso frecuente de los esquemas de hashing.

## Referencias y lecturas adicionales

- David Karger, Eric Lehman, Tom Leighton, Rina Panigrahy, Matthew Levine y Daniel Lewin, "Consistent Hashing and Random Trees: Distributed Caching Protocols for Relieving Hot Spots on the World Wide Web", *Proceedings of the 29th ACM Symposium on Theory of Computing* (STOC), 1997. <https://doi.org/10.1145/258533.258660>
- Giuseppe DeCandia y colegas, "Dynamo: Amazon's Highly Available Key-value Store", SOSP, 2007. <https://www.allthingsdistributed.com/files/amazon-dynamo-sosp2007.pdf>
- John Lamping y Eric Veach, "A Fast, Minimal Memory, Consistent Hash Algorithm", 2014. <https://arxiv.org/abs/1406.2294>
- David G. Thaler y Chinya V. Ravishankar, "Using Name-Based Mappings to Increase Hit Rates", *IEEE/ACM Transactions on Networking*, 1998. El artículo del hashing de encuentro.
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Consulta Fixed Partitions, la principal alternativa a un anillo de hash en muchos almacenes de datos. <https://martinfowler.com/articles/patterns-of-distributed-systems/fixed-partitions.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, capítulo 6, "Partitioning". <https://dataintensive.net/>
- Documentación de Apache Cassandra, "Dynamo". <https://cassandra.apache.org/doc/latest/cassandra/architecture/dynamo.html>
- Wikipedia, "Consistent hashing". <https://en.wikipedia.org/wiki/Consistent_hashing>
- Wikipedia, "Rendezvous hashing". <https://en.wikipedia.org/wiki/Rendezvous_hashing>
