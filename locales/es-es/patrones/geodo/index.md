---
title: Geodo
slug: geodo
category: cloud
kind: pattern
summary: Despliega copias completas de tu backend en varias regiones geográficas, cada una capaz de atender a cualquier persona usuaria y cualquier solicitud sobre datos replicados globalmente, y enruta a las personas usuarias al geodo sano más cercano.
aliases:
  - Geodos
  - Nodo geográfico
  - Multirregión activo-activo
  - Geode
  - Geodes
  - Geographical node
  - Active-active multi-region
tags:
  - cloud
  - availability
  - latency
  - multi-region
related:
  - sellos-de-despliegue
  - replicación-multilíder
  - tipo-de-datos-replicado-libre-de-conflictos
  - conmutación-por-error
  - estabilidad-estática
  - enrutamiento-en-la-pasarela
  - monitorización-de-extremos-de-salud
  - fragmentación
---
# Geodo

## Resumen

El patrón Geodo despliega un conjunto de nodos geográficos (geodos), cada uno una copia completa del cómputo de tu aplicación, en varias regiones del mundo. Cualquier geodo puede atender cualquier solicitud de cualquier persona usuaria, porque los datos detrás de ellos están replicados en todas las regiones. Un enrutador global envía a cada persona usuaria al geodo sano más cercano, así que las personas usuarias obtienen baja latencia en tiempos normales y siguen trabajando cuando falla una región entera.

## También conocido como

Geodos (geodes, el nombre en plural que usa Microsoft para el patrón), nodo geográfico (geographical node), despliegue multirregión activo-activo (active-active multi-region deployment).

## Intención

Bajar la latencia para una base de personas usuarias distribuida globalmente y sobrevivir a las caídas regionales ejecutando backends intercambiables y activos en muchas regiones sobre un almacén de datos replicado globalmente, en lugar de una sola región primaria con réplicas en espera pasivas.

## Problema

Considera un programa de lealtad de una aerolínea. Los socios ganan puntos cuando vuelan y los canjean por ascensos de clase, en kioscos de los aeropuertos y en una app móvil, en Sídney, São Paulo, Fráncfort y Chicago. El backend se ejecuta en una región del este de Estados Unidos, con una réplica en espera tibia en el oeste de Estados Unidos.

Los socios en Sídney esperan 250 milisegundos o más en cada solicitud antes de que ocurra cualquier trabajo, y una consulta del saldo de puntos que hace tres llamadas secuenciales tarda más de un segundo. Los proveedores de los kioscos se quejan. Luego la región primaria tiene un incidente de red. Conmutar a la réplica en espera toma cuarenta minutos de pasos del runbook, cambios de DNS y promoción de la base de datos, durante los cuales nadie en ningún lugar puede canjear puntos. La región en espera, que pagas cada mes, estuvo ociosa hasta ese momento y resultó tener una configuración desactualizada.

Añadir una réplica de lectura en Asia ayuda con las lecturas pero no con las escrituras, y cada canje es una escritura. Lo que quieres es que las personas usuarias de Sídney se atiendan desde Sídney, que las escrituras también se acepten ahí, y que una caída regional no sea un evento porque otras regiones ya están atendiendo tráfico.

## Contexto y fuerzas

- **Las personas usuarias están en todos lados.** La velocidad de la luz pone un piso de decenas a cientos de milisegundos a los viajes de ida y vuelta entre continentes.
- **Las regiones fallan.** Los proveedores de nube publican caídas regionales; un diseño de una sola región las hereda todas.
- **Las réplicas en espera pasivas se pudren.** La capacidad que no atiende tráfico es cara y tiende a estar rota cuando por fin la necesitas.
- **Escribir en todos lados significa conflictos.** Si dos regiones aceptan escrituras al mismo registro de forma concurrente, alguien debe decidir cuál es el resultado.
- **La consistencia cuesta latencia.** Las escrituras fuertes y globalmente consistentes necesitan coordinación entre regiones, lo que reintroduce la latencia que intentabas quitar (la disyuntiva formalizada por el [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem) y su extensión enfocada en la latencia, PACELC).
- **El coste se multiplica.** Cada geodo ejecuta una pila completa, y el tráfico de replicación entre regiones se cobra.

## Solución

Construye cada geodo como un despliegue completo y sin estado de tu capa de cómputo: el mismo código, la misma configuración, las mismas APIs. Pon los datos en un almacén que replique en todas las regiones de los geodos y acepte lecturas, e idealmente escrituras, en cada una. Pon un enrutador global al frente.

Los participantes son:

- **Geodo**: un despliegue regional del backend completo. Es autosuficiente para atender solicitudes y no depende de que ninguna otra región esté activa.
- **Almacén de datos replicado globalmente**: una base de datos multirregión con lecturas locales y escrituras locales o multirregión, más una política de resolución de conflictos. Ejemplos gestionados incluyen Azure Cosmos DB con escrituras multirregión, las tablas globales de Amazon DynamoDB y Apache Cassandra con varios centros de datos.
- **Enrutador global**: enrutamiento por latencia basado en DNS, una puerta de entrada [anycast](https://en.wikipedia.org/wiki/Anycast) o un balanceador de carga global que envía a cada persona usuaria al geodo sano más cercano y deja de enviar tráfico a uno que no está sano.
- **Señal de salud**: cada geodo expone un extremo de salud que el enrutador usa para tomar esa decisión.

Dos decisiones de diseño dominan. Primero, decide qué operaciones pueden tolerar la [consistencia eventual](https://en.wikipedia.org/wiki/Eventual_consistency) y diséñalas para que converjan, por ejemplo, con registros de solo anexado o con el [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/). Segundo, para las pocas operaciones que no pueden tolerar escrituras concurrentes en regiones distintas, fíjalas a una sola región de origen por entidad, o usa un almacén que ofrezca escrituras fuertemente consistentes para ese subconjunto.

El geodo difiere de los [Sellos de despliegue](../sellos-de-despliegue/), que también ejecutan muchas copias de la pila. Un sello atiende a un subconjunto fijo de tenants con sus propios datos, así que las personas usuarias deben ir a *su* sello. Un geodo atiende a *cualquiera*, porque cada geodo ve los mismos datos. Los sellos escalan tenants; los geodos escalan geografía.

## Estructura

```mermaid
flowchart TB
    U1[Users in Asia-Pacific] --> R{Global router<br/>latency + health}
    U2[Users in Europe] --> R
    U3[Users in the Americas] --> R
    R --> G1[Geode: Australia East]
    R --> G2[Geode: West Europe]
    R --> G3[Geode: East US]
    G1 --> D1[(Data replica)]
    G2 --> D2[(Data replica)]
    G3 --> D3[(Data replica)]
    D1 <-.->|multi-region replication| D2
    D2 <-.-> D3
    D3 <-.-> D1
```

Cada persona usuaria llega al geodo con la latencia más baja. Ese geodo lee y escribe en su réplica local, y el almacén propaga los cambios a las otras regiones en segundo plano. Si Europa Occidental se cae, el enrutador ve que fallan sus revisiones de salud y envía a las personas usuarias europeas al siguiente geodo más cercano, que ya tiene (casi) todos los datos y ya está funcionando en caliente.

## Ejemplo

El servicio de lealtad de abajo se ejecuta sin cambios en cada geodo. Ganar puntos anexa una entrada inmutable al libro con un ID globalmente único, así que las escrituras concurrentes en distintas regiones se fusionan sin conflicto. El canje es el caso peligroso (dos kioscos en dos continentes podrían gastar los mismos puntos), así que se enruta a la región de origen del socio, que serializa los canjes de ese socio.

```typescript
interface LedgerEntry {
  id: string;            // globally unique; replication is idempotent on this key
  memberId: string;
  points: number;        // positive for earn, negative for redeem
  reason: string;
  region: string;        // geode that accepted the write
  createdAt: string;
}

interface Member { id: string; homeRegion: string; tier: "blue" | "silver" | "gold" }

// Implemented on a multi-region store; reads and writes hit the local replica.
interface RegionalStore {
  appendEntry(entry: LedgerEntry): Promise<void>;
  entriesFor(memberId: string): Promise<LedgerEntry[]>;
  member(memberId: string): Promise<Member | null>;
  replicationLagMs(): Promise<number>;
}

export class RedirectToHomeRegion extends Error {
  constructor(public readonly region: string) {
    super(`redemptions for this member are handled in ${region}`);
  }
}

export class InsufficientPoints extends Error {}

export class LoyaltyGeode {
  constructor(private readonly region: string, private readonly store: RegionalStore) {}

  async balance(memberId: string): Promise<number> {
    const entries = await this.store.entriesFor(memberId);
    return entries.reduce((sum, e) => sum + e.points, 0);
  }

  // Safe in any geode: appends commute, and duplicates collapse on id.
  async earn(memberId: string, flightNumber: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const entry: LedgerEntry = {
      id: `earn:${idempotencyKey}`,
      memberId,
      points,
      reason: `flight ${flightNumber}`,
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // Not safe everywhere: concurrent redemptions in two regions could overspend.
  async redeem(memberId: string, points: number, idempotencyKey: string): Promise<LedgerEntry> {
    const member = await this.store.member(memberId);
    if (!member) throw new Error("unknown member");
    if (member.homeRegion !== this.region) throw new RedirectToHomeRegion(member.homeRegion);

    const available = await this.balance(memberId);
    if (available < points) throw new InsufficientPoints(`balance ${available} < ${points}`);

    const entry: LedgerEntry = {
      id: `redeem:${idempotencyKey}`,
      memberId,
      points: -points,
      reason: "upgrade",
      region: this.region,
      createdAt: new Date().toISOString(),
    };
    await this.store.appendEntry(entry);
    return entry;
  }

  // The global router probes this; a geode that cannot reach its own replica must say so.
  async health(): Promise<{ status: "healthy" | "degraded" | "unhealthy"; region: string; lagMs: number }> {
    try {
      const lagMs = await this.store.replicationLagMs();
      return { status: lagMs < 5_000 ? "healthy" : "degraded", region: this.region, lagMs };
    } catch {
      return { status: "unhealthy", region: this.region, lagMs: Number.POSITIVE_INFINITY };
    }
  }
}
```

La capa HTTP traduce la redirección en algo que los clientes y el enrutador entienden:

```typescript
declare const geode: LoyaltyGeode;
declare const regionEndpoints: Record<string, string>; // for example { "westeurope": "https://weu.loyalty.example.com" }

export async function handleRedeem(request: Request, memberId: string): Promise<Response> {
  const { points } = (await request.json()) as { points: number };
  const key = request.headers.get("idempotency-key");
  if (!key || !Number.isInteger(points) || points <= 0) return new Response("bad request", { status: 400 });

  try {
    const entry = await geode.redeem(memberId, points, key);
    return Response.json(entry, { status: 201 });
  } catch (error) {
    if (error instanceof RedirectToHomeRegion) {
      const target = regionEndpoints[error.region];
      // 307 preserves method and body, so the client can replay the same POST.
      if (target) return new Response(null, { status: 307, headers: { location: target + new URL(request.url).pathname } });
      return new Response("home region unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    if (error instanceof InsufficientPoints) return new Response(error.message, { status: 409 });
    throw error;
  }
}
```

El saldo que ve un socio en un geodo que no es su región de origen puede ir unos segundos atrasado, lo cual está bien para mostrarlo. El canje, que no debe gastar de más, se ejecuta solo donde se serializan las escrituras del socio. Si la región de origen está caída, los canjes de esos socios se pausan (o se conmutan a un nuevo origen con un paso deliberado y auditado) mientras cada otra operación continúa en el geodo más cercano. Esa división, donde la mayoría de las operaciones se ejecutan en cualquier lado y unas pocas en un solo lugar, es típica de los diseños de geodos reales.

## Cuándo usarlo

- Tus personas usuarias están repartidas entre continentes y la latencia hacia una sola región daña la experiencia.
- Necesitas seguir atendiendo tras la pérdida de una región de nube completa, con una recuperación medida en segundos en lugar de una conmutación manual.
- La mayoría de tus operaciones son lecturas, o son escrituras que pueden diseñarse para fusionarse (anexados, contadores, conjuntos, campos donde gana el último escritor cuando eso es aceptable).
- Ya dependes, o puedes adoptar, una base de datos gestionada con replicación multirregión y un modelo de resolución de conflictos documentado.
- Tu capa de cómputo no tiene estado y es idéntica entre regiones, así que desplegarla muchas veces es barato de automatizar.

## Cuándo no usarlo

- Tus personas usuarias están concentradas en una geografía; una sola región con zonas de disponibilidad da la mayor parte de la resiliencia a una fracción del coste.
- Tus operaciones centrales requieren consistencia fuerte en todas las escrituras, como el libro de un banco donde cada transferencia debe ver cada transferencia anterior. Igualmente terminarás serializando a través de una región.
- Las reglas de residencia de datos prohíben replicar algunos datos fuera de su jurisdicción de origen. Particiona esos datos por región con la [Fragmentación](../fragmentación/) o con [Sellos de despliegue](../sellos-de-despliegue/) en su lugar.
- Tu equipo todavía no puede operar bien una región. El activo-activo multirregión multiplica la complejidad operativa; domina primero la fiabilidad de una sola región.
- El presupuesto es ajustado. Ejecutar N pilas completas más la replicación entre regiones puede costar varias veces un despliegue de una sola región.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Baja latencia para las personas usuarias en todos lados | Las escrituras concurrentes en distintas regiones pueden entrar en conflicto |
| Sobrevive a las caídas regionales sin un runbook de conmutación | El retraso de replicación muestra datos desactualizados entre regiones |
| Sin capacidad en espera ociosa; cada región atiende tráfico | Coste de N pilas completas y de la transferencia de datos entre regiones |
| El tráfico puede moverse entre regiones para mantenimiento | Pruebas más difíciles: las particiones, el retraso y los conflictos son difíciles de reproducir |
| Cada geodo es idéntico, lo que simplifica la automatización del despliegue | Algunas operaciones todavía necesitan una sola región de origen, lo que complica el enrutamiento |

La tensión central está entre la localidad y la consistencia. Cada operación que dejas completar de forma local es rápida y sobrevive a las caídas, y cada una de esas operaciones puede estar en desacuerdo con una concurrente en otro continente. El geodo funciona cuando clasificas las operaciones con honestidad: haz realmente convergentes las muchas que pueden converger, y enruta las pocas que no pueden a un solo dueño por entidad. Fingir que todas las escrituras pueden ser locales lleva al doble gasto; fingir que ninguna puede convierte tus geodos de nuevo en una sola región con pasos extra.

## Notas de implementación

- **Haz que los geodos cumplan la [Estabilidad estática](../estabilidad-estática/).** Un geodo no debe llamar a otra región para atender una solicitud. Si lo hace, una caída remota se vuelve una caída local.
- **Aprovisiona para la carga de la conmutación.** Cuando una región falla, sus personas usuarias caen en las otras. Dimensiona cada geodo, o sus límites de escalado automático, para absorber ese aumento.
- **Diseña para la idempotencia.** Los clientes reintentan después de una conmutación regional, posiblemente contra un geodo distinto. Las claves de idempotencia que se vuelven IDs de registros hacen que los reintentos replicados colapsen en una sola escritura.
- **Elige la resolución de conflictos de forma explícita.** Que gane el último escritor descarta actualizaciones en silencio; los datos de solo anexado y los CRDT convergen sin pérdida; los procedimientos de fusión personalizados son flexibles y difíciles de probar.
- **Las revisiones de salud deben ser significativas.** Indica que no está sano cuando el geodo no puede alcanzar su réplica local de datos, no solo cuando el proceso está activo. Consulta [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/).
- **Ejercita la conmutación con regularidad.** Drena una región a propósito en producción en horario laboral. Los caminos de conmutación que no se ejercitan fallan.
- **Cuida las suposiciones sobre los relojes.** Las marcas de tiempo de distintas regiones no son comparables al milisegundo; no dependas de ellas para ordenar escrituras concurrentes a menos que tu almacén proporcione relojes lógicos híbridos o algo parecido.

## Usos conocidos

- Microsoft documenta el patrón Geodes en el Azure Architecture Center, construido sobre Azure Front Door para el enrutamiento global y Azure Cosmos DB con escrituras multirregión para los datos.
- Las tablas globales de Amazon DynamoDB proporcionan replicación multirregión y multiactiva con resolución de conflictos donde gana el último escritor, una base común para los diseños tipo geodo en AWS.
- La replicación de varios centros de datos de Apache Cassandra con niveles de consistencia locales (como `LOCAL_QUORUM`) permite atender cada región desde su propio centro de datos.
- Las plataformas globales de distribución de contenido y de cómputo en el borde aplican la misma idea al código sin estado, ejecutándolo en muchas ubicaciones detrás de un enrutamiento anycast.

## Patrones relacionados

- [Sellos de despliegue](../sellos-de-despliegue/): muchas copias de la pila, cada una con sus propios datos para un subconjunto de tenants; los geodos comparten datos y atienden a cualquiera.
- [Replicación multilíder](../replicación-multilíder/): el modelo de replicación que hace posibles los geodos que escriben en cualquier lado, con sus problemas de conflictos.
- [Tipo de datos replicado libre de conflictos](../tipo-de-datos-replicado-libre-de-conflictos/): estructuras de datos que permiten que las escrituras regionales concurrentes converjan de forma automática.
- [Conmutación por error](../conmutación-por-error/): la alternativa tradicional activo-pasivo que los geodos reemplazan con activo-activo.
- [Estabilidad estática](../estabilidad-estática/): la propiedad que cada geodo necesita para que los fallos de otras regiones no lo afecten.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): enruta las solicitudes dentro de una aplicación; el enrutador global de un despliegue de geodos enruta entre regiones.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): proporciona la señal que el enrutador global usa para evitar los geodos que no están sanos.
- [Fragmentación](../fragmentación/): particiona los datos por clave o por región cuando replicarlo todo en todos lados no es posible o no está permitido.

## Referencias y lecturas adicionales

- Microsoft, «Geode pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- Microsoft, «Distribute data globally with Azure Cosmos DB», Microsoft Learn. <https://learn.microsoft.com/en-us/azure/cosmos-db/distribute-data-globally>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. El capítulo 5 trata la replicación multilíder y la gestión de conflictos. <https://dataintensive.net/>
- Giuseppe DeCandia y colegas, «Dynamo: Amazon's Highly Available Key-value Store», *Proceedings of the 21st ACM Symposium on Operating Systems Principles (SOSP)*, 2007.
- Werner Vogels, «Eventually Consistent», *Communications of the ACM*, 2009.
- Marc Shapiro, Nuno Preguiça, Carlos Baquero y Marek Zawirski, «Conflict-Free Replicated Data Types», *Stabilization, Safety, and Security of Distributed Systems (SSS)*, 2011.
- Eric Brewer, «CAP Twelve Years Later: How the 'Rules' Have Changed», *IEEE Computer*, 2012.
- Daniel Abadi, «Consistency Tradeoffs in Modern Distributed Database System Design», *IEEE Computer*, 2012. Introduce PACELC.
- Amazon Web Services, «Global tables: multi-Region replication for DynamoDB», Amazon DynamoDB Developer Guide. <https://docs.aws.amazon.com/amazondynamodb/latest/developerguide/GlobalTables.html>
