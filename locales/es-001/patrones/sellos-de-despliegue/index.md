---
title: Sellos de despliegue
slug: sellos-de-despliegue
category: cloud
kind: pattern
summary: Despliega muchas copias independientes e idénticas de toda tu pila de aplicación, cada una atendiendo a un subconjunto de tenants o de tráfico, y enruta cada solicitud a su sello.
aliases:
  - Sello de despliegue
  - Unidad de escala
  - Unidad de servicio
  - Deployment Stamps
  - Deployment stamp
  - Scale unit
  - Service unit
tags:
  - scalability
  - multitenancy
  - fault-isolation
  - deployment
related:
  - arquitectura-basada-en-celdas
  - geodo
  - fragmentación
  - multitenencia
  - mamparo
  - infraestructura-como-código
  - lanzamiento-canario
  - enrutamiento-en-la-pasarela
---
# Sellos de despliegue

## Resumen

Un sello de despliegue es una copia completa y autocontenida de tu aplicación: cómputo, almacenes de datos, colas y cachés, desplegada desde la misma plantilla. En lugar de hacer crecer un despliegue enorme, agregas más sellos, asignas cada tenant (o cada porción del tráfico) a uno de ellos y pones al frente una capa de enrutamiento delgada que envía cada solicitud al sello correcto. Los sellos son la unidad de escala, la unidad de despliegue y la frontera de la mayoría de las fallas.

## También conocido como

Sello de despliegue (deployment stamp), unidad de escala (scale unit), unidad de servicio (service unit). Algunos proveedores llaman "celdas" a sus sellos. El estilo relacionado pero más enfocado en el aislamiento se describe por separado como [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/).

## Intención

Escalar un sistema multitenant más allá de los límites de un solo despliegue, contener las fallas y las publicaciones malas a una fracción de los clientes y cumplir los requisitos de residencia de datos o de capacidad dedicada, repitiendo una unidad de infraestructura probada en lugar de estirar una sola.

## Problema

Una empresa de software como servicio vende un producto de agenda a clínicas. Empezó con un despliegue en una región: una capa web, una capa de API, una base de datos relacional, una caché y una cola. Cinco años y cuatro mil clínicas después, varias cosas duelen a la vez.

La base de datos es el tamaño de instancia más grande que vende el proveedor, y los reportes de fin de mes todavía la saturan. Algunos servicios en la nube de los que depende el sistema tienen límites por cuenta o por recurso (conexiones, unidades de rendimiento, cuentas de almacenamiento) con los que el equipo sigue topándose. Un grupo hospitalario en Alemania exige que sus datos se queden en la Unión Europea; una provincia canadiense exige lo mismo para Canadá. Un cliente grande quiere capacidad dedicada en su contrato. Y la primavera pasada, un script de migración con un error bloqueó una tabla central durante cuarenta minutos, dejando fuera de línea a todas las clínicas a la vez.

Hacer más grande el despliegue único dejó de ser una opción, y hacerlo más resiliente no resuelve la residencia ni la capacidad dedicada. El equipo necesita una forma de tener más de uno de todo sin diseñar un sistema distinto para cada caso.

## Contexto y fuerzas

- **Límites de escala estrictos.** Cada base de datos, cuenta y servicio administrado tiene techos que el escalamiento vertical no puede rebasar.
- **Radio de impacto.** En un despliegue único, una publicación mala, un tenant envenenado o un recurso agotado afecta a todos.
- **Residencia de datos y cumplimiento.** Los datos de algunos tenants deben quedarse en una geografía específica o en infraestructura dedicada.
- **Tenants ruidosos.** Unos cuantos clientes grandes pueden degradar el servicio para muchos pequeños.
- **Repetibilidad operativa.** Cada copia debe ser idéntica, o el equipo termina operando muchos copos de nieve.
- **Funcionalidades entre tenants.** Todo lo que abarca a varios tenants (búsqueda global, analítica, facturación) se vuelve más difícil una vez que los tenants viven en lugares distintos.
- **Costo de la unidad mínima.** Cada sello tiene costos fijos, así que los sellos muy pequeños desperdician dinero.

## Solución

Define toda la pila como una plantilla, normalmente con [Infraestructura como código](../infraestructura-como-código/), y despliégala repetidamente. Cada despliegue es un sello con una capacidad conocida, por ejemplo, "hasta 500 clínicas o 2,000 solicitudes por segundo". Mantén un **catálogo de tenants** que registre qué sello hospeda a qué tenant. Pon al frente una **capa de enrutamiento global** que busque el tenant de cada solicitud y la reenvíe a ese sello. Cuando los sellos se acerquen a su capacidad, despliega uno nuevo y coloca ahí a los tenants nuevos. Para la residencia, despliega sellos en las regiones requeridas; para la capacidad dedicada, dale a un tenant su propio sello.

Los participantes son:

- **Sello**: una copia completa de la aplicación y sus almacenes de datos, en una región, dimensionada para una capacidad definida. Los sellos no se llaman entre sí en el camino de las solicitudes.
- **Plantilla de sello**: la definición de la infraestructura y la aplicación a partir de la cual se crea cada sello. Todos los sellos ejecutan la misma versión, o están como máximo a una publicación de distancia durante un despliegue.
- **Catálogo de tenants**: un almacén pequeño y de alta disponibilidad que mapea identificadores de tenants a sellos, más la región, la capacidad y el estatus de cada sello.
- **Enrutador global**: un componente en el borde (un balanceador de carga global, una pasarela de API o DNS) que resuelve el tenant y reenvía al sello. Consulta [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/).
- **Plano de control**: los procesos que crean sellos, asignan tenants, mueven tenants entre sellos y despliegan las publicaciones sello por sello.

Compáralo con sus vecinos en el catálogo. La [Fragmentación](../fragmentación/) particiona solo los datos; el cómputo es compartido. Un sello particiona todo. Un [Geodo](../geodo/) también despliega copias completas, pero cada geodo puede atender a cualquier persona usuaria sobre datos replicados globalmente, mientras que un tenant vive en exactamente un sello. La [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/) usa la misma estructura con un énfasis mayor en el aislamiento de fallas y un enrutador deliberadamente mínimo; en la práctica, un diseño de sellos bien construido es un diseño de celdas.

## Estructura

```mermaid
flowchart TB
    U["Clients"] --> R["Global router"]
    R --> CAT[("Tenant catalog")]
    R --> S1
    R --> S2
    R --> S3
    subgraph S1["Stamp 1 (US East)"]
        A1["API"] --> D1[("Database")]
        A1 --> Q1["Queue"]
    end
    subgraph S2["Stamp 2 (US East)"]
        A2["API"] --> D2[("Database")]
        A2 --> Q2["Queue"]
    end
    subgraph S3["Stamp 3 (EU West, residency)"]
        A3["API"] --> D3[("Database")]
        A3 --> Q3["Queue"]
    end
    CP["Control plane"] -.->|deploy, assign, migrate| S1
    CP -.-> S2
    CP -.-> S3
    CP -.-> CAT
```

Una solicitud llega al enrutador global, que identifica el tenant (a partir del nombre de host, un claim del token o un segmento de la ruta), busca su sello en el catálogo (normalmente mediante una caché) y la reenvía. Dentro del sello todo es local: la API, la base de datos y la cola pertenecen solo a ese sello. El plano de control está fuera del camino de las solicitudes. Si el Sello 2 falla, los tenants de los Sellos 1 y 3 no lo notan.

## Ejemplo

El lado de la aplicación tiene tres trabajos: colocar tenants nuevos, enrutar solicitudes y llevar las publicaciones por los sellos en oleadas. La creación de la infraestructura en sí viviría en plantillas (Bicep, Terraform, CloudFormation o similares) que invoca el plano de control.

```typescript
type Region = "us-east" | "eu-west" | "ca-central";

interface Stamp {
  id: string;
  region: Region;
  baseUrl: string;
  capacityTenants: number;
  assignedTenants: number;
  status: "provisioning" | "active" | "draining" | "unhealthy";
  dedicatedTo?: string; // tenant id for dedicated stamps
  version: string;
}

interface TenantPlacement {
  tenantId: string;
  stampId: string;
}

interface TenantCatalog {
  stamps(): Promise<Stamp[]>;
  placementOf(tenantId: string): Promise<TenantPlacement | undefined>;
  assign(tenantId: string, stampId: string): Promise<void>; // must be atomic with the capacity count
}

class NoCapacityError extends Error {
  constructor(region: Region) {
    super(`No active stamp with capacity in ${region}; provision a new stamp`);
    this.name = "NoCapacityError";
  }
}

class StampPlacementService {
  constructor(private readonly catalog: TenantCatalog, private readonly targetFill = 0.8) {}

  async placeTenant(tenantId: string, residency: Region, dedicated = false): Promise<Stamp> {
    const existing = await this.catalog.placementOf(tenantId);
    if (existing) return this.stampById(existing.stampId);

    const stamps = await this.catalog.stamps();
    const candidates = stamps
      .filter((s) => s.status === "active" && s.region === residency)
      .filter((s) => (dedicated ? s.dedicatedTo === tenantId : s.dedicatedTo === undefined))
      .filter((s) => s.assignedTenants < s.capacityTenants * this.targetFill)
      // Fill the emptiest stamp first to spread risk and load.
      .sort((a, b) => a.assignedTenants / a.capacityTenants - b.assignedTenants / b.capacityTenants);

    const chosen = candidates[0];
    if (!chosen) throw new NoCapacityError(residency);
    await this.catalog.assign(tenantId, chosen.id);
    return chosen;
  }

  private async stampById(id: string): Promise<Stamp> {
    const stamp = (await this.catalog.stamps()).find((s) => s.id === id);
    if (!stamp) throw new Error(`Unknown stamp ${id}`);
    return stamp;
  }
}
```

El enrutador resuelve el tenant una vez por solicitud y guarda en caché las colocaciones, porque el catálogo no debe volverse un cuello de botella ni un punto único de falla.

```typescript
class StampRouter {
  private readonly cache = new Map<string, { stamp: Stamp; expiresAt: number }>();

  constructor(private readonly catalog: TenantCatalog, private readonly ttlMs = 60_000) {}

  async resolve(tenantId: string): Promise<Stamp> {
    const hit = this.cache.get(tenantId);
    if (hit && hit.expiresAt > Date.now()) return hit.stamp;

    const placement = await this.catalog.placementOf(tenantId);
    if (!placement) throw new Error(`Tenant ${tenantId} is not provisioned`);
    const stamp = (await this.catalog.stamps()).find((s) => s.id === placement.stampId);
    if (!stamp) throw new Error(`Tenant ${tenantId} points at missing stamp ${placement.stampId}`);

    this.cache.set(tenantId, { stamp, expiresAt: Date.now() + this.ttlMs });
    return stamp;
  }

  async forward(request: Request): Promise<Response> {
    const tenantId = new URL(request.url).hostname.split(".")[0]; // acme.clinicbook.example
    const stamp = await this.resolve(tenantId);
    if (stamp.status === "unhealthy") {
      return new Response("Service temporarily unavailable", { status: 503, headers: { "retry-after": "30" } });
    }
    const target = new URL(new URL(request.url).pathname + new URL(request.url).search, stamp.baseUrl);
    return fetch(target, {
      method: request.method,
      headers: request.headers,
      body: request.body,
      // Required by Node's fetch when streaming a request body.
      duplex: "half",
    } as RequestInit);
  }
}
```

Las publicaciones salen sello por sello. Un sello canario recibe primero la versión nueva, luego oleadas progresivamente más grandes, con una compuerta de salud entre oleadas.

```typescript
async function rollOut(
  version: string,
  stamps: Stamp[],
  deploy: (stamp: Stamp, version: string) => Promise<void>,
  healthy: (stamp: Stamp) => Promise<boolean>,
): Promise<void> {
  const ordered = [...stamps].sort((a, b) => a.assignedTenants - b.assignedTenants); // smallest first
  const waves = [ordered.slice(0, 1), ordered.slice(1, 3), ordered.slice(3)];

  for (const [index, wave] of waves.entries()) {
    if (wave.length === 0) continue;
    await Promise.all(wave.map((s) => deploy(s, version)));
    await new Promise((r) => setTimeout(r, 15 * 60_000)); // bake time
    const results = await Promise.all(wave.map(healthy));
    if (results.includes(false)) {
      throw new Error(`Wave ${index + 1} unhealthy on ${version}; halting rollout`);
    }
  }
}
```

Una migración mala como la del planteamiento del problema ahora se detiene en el primer sello, el más pequeño, afectando quizá a unas cuantas docenas de clínicas en lugar de cuatro mil.

## Cuándo usarlo

- Llegaste, o pronto llegarás, a los límites de escala de un solo despliegue o de los servicios administrados de los que depende.
- Atiendes a muchos tenants y quieres limitar el radio de impacto de las fallas, los tenants ruidosos y las publicaciones malas.
- Algunos tenants necesitan residencia de datos en regiones particulares o infraestructura dedicada por contrato.
- Las cargas de trabajo de los tenants son mayormente independientes, así que pocas solicitudes necesitan datos de más de un tenant.
- Puedes definir toda la pila como código y desplegarla de forma repetible.
- Quieres despliegues progresivos, sello por sello, como mecanismo de seguridad de las publicaciones.

## Cuándo no usarlo

- Un despliegue maneja cómodamente tu carga y probablemente lo hará durante años. Los sellos multiplican el costo fijo y el trabajo operativo.
- Las personas usuarias necesitan de forma rutinaria datos de varios tenants en tiempo real, como una red social donde cualquier persona usuaria puede interactuar con cualquier otra. Considera un [Geodo](../geodo/) o la [Fragmentación](../fragmentación/) a nivel de datos en su lugar.
- Tu infraestructura todavía se construye a mano. Los sellos sin automatización se vuelven copos de nieve que se desvían.
- El único problema es una base de datos demasiado grande. Particiona primero los datos; un sello completo puede ser más de lo que necesitas.
- No puedes pagar el tamaño mínimo de un sello, por ejemplo, porque cada uno necesita un clúster de base de datos dedicado y costoso y tienes pocos tenants.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Escala casi lineal agregando sellos | Costo fijo por sello; los sellos pequeños son ineficientes |
| Las fallas y las publicaciones malas quedan contenidas en un sello | Las consultas, los reportes y la búsqueda entre tenants necesitan pipelines separados |
| Encaje natural para la residencia de datos y los tenants dedicados | El catálogo de tenants y el enrutador son componentes globales críticos |
| Despliegues seguros y progresivos por sello | Mover un tenant entre sellos es un problema difícil de migración de datos |
| Los tenants ruidosos solo afectan a sus vecinos de sello | Más despliegues que monitorear, parchar y mantener al mismo paso de versión |
| Cada sello se mantiene dentro de límites probados y conocidos | La planificación de capacidad por sello y el rebalanceo requieren esfuerzo continuo |

La tensión central está entre el aislamiento y la coherencia global. Cada propiedad que hace atractivos los sellos (independencia, contención, localidad) dificulta todo lo que abarca a varios tenants: las vistas de administración globales, la analítica entre tenants, las cuentas de personas usuarias que pertenecen a varios tenants y las mudanzas de tenants. Decide temprano qué funcionalidades son de verdad globales, constrúyelas como servicios separados y asíncronos alimentados desde todos los sellos, y mantén el camino de las solicitudes estrictamente dentro de un sello.

## Notas de implementación

- **Mantén el enrutador delgado y estático.** El enrutador global solo debería buscar y reenviar. Guarda en caché las colocaciones y diséñalo para seguir funcionando desde su caché si el catálogo no está disponible, en el espíritu de la [Estabilidad estática](../estabilidad-estática/).
- **Dimensiona los sellos por sus límites probados.** Haz pruebas de carga a un sello para encontrar su techo real, luego fija su capacidad muy por debajo. Deja de colocar tenants al llegar a un nivel de llenado objetivo, como el 80 por ciento.
- **Planea las mudanzas de tenants desde el primer día.** Los tenants grandes crecen. Construye una ruta de migración (copiar los datos, escritura dual o congelamiento, cambiar la entrada del catálogo, drenar) antes de necesitarla.
- **El desfase de versiones es normal.** Durante un despliegue, los sellos ejecutan versiones distintas. Los contratos compartidos (el esquema del catálogo, el protocolo del enrutador, los eventos enviados a los servicios globales) deben funcionar entre versiones adyacentes.
- **Etiqueta toda la telemetría con el ID del sello.** Los tableros y las alertas deberían mostrar la salud por sello para que un sello malo sea visible y no se pierda en el promedio.
- **Usa los sellos como anillos de despliegue.** Combínalo con el [Lanzamiento canario](../lanzamiento-canario/) desplegando primero en un sello interno o de bajo riesgo.
- **No dejes que los sellos se llamen entre sí de forma síncrona.** Cualquier llamada entre sellos en el camino de las solicitudes reintroduce el destino compartido que intentabas eliminar.

## Usos conocidos

- Microsoft documenta el patrón Deployment Stamps en el Azure Architecture Center, y su guía de multitenencia usa los sellos como un enfoque principal de escalamiento para los productos SaaS.
- La guía Azure Mission-Critical de Microsoft usa "sellos" regionales desplegables de forma independiente como su bloque básico de resiliencia.
- Slack describió la migración de sus servicios de cara a las personas usuarias más críticos a una arquitectura celular, organizada alrededor de las zonas de disponibilidad, para limitar el impacto de las fallas zonales.
- AWS documenta la arquitectura basada en celdas como una forma de reducir el alcance del impacto, con guía sobre el dimensionamiento, el enrutamiento y la migración de celdas.

## Patrones relacionados

- [Arquitectura basada en celdas](../arquitectura-basada-en-celdas/): la misma estructura planteada alrededor del aislamiento de fallas; los sellos y las celdas son primos cercanos.
- [Geodo](../geodo/): copias completas de la pila que pueden atender cada una a cualquier persona usuaria, en lugar de ser dueñas de un conjunto fijo de tenants.
- [Fragmentación](../fragmentación/): particiona solo los datos; los sellos particionan toda la pila.
- [Multitenencia](../multitenencia/): los sellos son una forma de hospedar muchos tenants, entre "todo compartido" y "un despliegue por tenant".
- [Mamparo](../mamparo/): la idea general de compartimentos separados, aplicada aquí al nivel de despliegues completos.
- [Infraestructura como código](../infraestructura-como-código/): lo que hace viables los sellos idénticos y repetibles.
- [Lanzamiento canario](../lanzamiento-canario/): los sellos son anillos canarios naturales.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): la capa de enrutamiento frente a los sellos.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): un refinamiento que le asigna a cada tenant una combinación de recursos para reducir todavía más el destino compartido.

## Referencias y lecturas adicionales

- Microsoft, "Deployment Stamps pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/deployment-stamp>
- Microsoft, "Architectural approaches for a multitenant solution", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/approaches/overview>
- Microsoft, "Application design of mission-critical workloads on Azure", Azure Well-Architected Framework. <https://learn.microsoft.com/en-us/azure/well-architected/mission-critical/mission-critical-application-design>
- Microsoft, "Geode pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/geodes>
- AWS, "Reducing the Scope of Impact with Cell-Based Architecture", whitepaper de AWS Well-Architected. <https://docs.aws.amazon.com/wellarchitected/latest/reducing-scope-of-impact-with-cell-based-architecture/reducing-scope-of-impact-with-cell-based-architecture.html>
- Slack Engineering, "Slack's Migration to a Cellular Architecture". <https://slack.engineering/slacks-migration-to-a-cellular-architecture/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Contexto sobre los mamparos y la limitación del destino compartido. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Kief Morris, *Infrastructure as Code*, 2.ª edición, O'Reilly, 2020.
