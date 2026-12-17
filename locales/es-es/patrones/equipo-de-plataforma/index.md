---
title: Equipo de plataforma
slug: equipo-de-plataforma
category: organizational
kind: pattern
summary: Un equipo que construye y opera una plataforma interna como un producto, ofreciendo capacidades de autoservicio que permiten a los equipos alineados al flujo entregar sin una experiencia profunda en infraestructura.
aliases:
  - Equipo de plataforma interna
  - Equipo de ingeniería de plataformas
  - Platform Team
  - Internal Platform Team
  - Platform Engineering Team
tags:
  - organization
  - team-topology
  - platform-engineering
  - developer-experience
related:
  - equipo-alineado-al-flujo
  - equipo-habilitador
  - equipo-de-subsistema-complicado
  - camino-dorado
  - chasis-de-microservicios
  - efecto-de-plataforma-interna
  - encuesta-de-experiencia-de-desarrollo
  - dogfooding
---
# Equipo de plataforma

## Resumen

Un equipo de plataforma da servicios internos (despliegue, runtime, almacenes de datos, observabilidad, identidad) que otros equipos consumen mediante interfaces de autoservicio. Trata esos servicios como un producto, con los equipos alineados al flujo como sus clientes. Su propósito es reducir la carga cognitiva de los equipos alineados al flujo para que puedan dedicar su tiempo a su propio flujo del negocio.

## También conocido como

Equipo de plataforma interna (Internal Platform Team) o equipo de ingeniería de plataformas (Platform Engineering Team). El producto que construye a menudo se llama [plataforma interna para desarrolladores](https://en.wikipedia.org/wiki/Internal_developer_platform). La disciplina más amplia es la [ingeniería de plataformas](https://en.wikipedia.org/wiki/Platform_engineering).

## Intención

Quitarles a los equipos alineados al flujo el trabajo técnico indiferenciado dando capacidades fiables, bien documentadas y de autoservicio, para que cada equipo alineado al flujo necesite menos conocimiento especializado y menos entregas entre equipos para llevar su trabajo a producción.

## Problema

Una empresa de reservas de viajes tiene doce equipos de producto. Cada uno opera sus propios servicios en la nube. Cada equipo escribió sus propios scripts de despliegue, sus propios módulos de Terraform para las bases de datos, su propia configuración de logs y su propia forma de gestionar los secretos. Tres de ellos usan herramientas de métricas distintas. Cuando un aviso de seguridad exige que cada servicio rote sus credenciales y parchee una imagen base, lleva dos meses, porque doce equipos deben cada uno entender el problema, encontrar su propia copia de él y corregirlo a su manera.

Las personas ingenieras nuevas pasan su primer mes aprendiendo la infraestructura del equipo en lugar del dominio de las reservas. Las personas ingenieras sénior de cada equipo terminan metidas en trabajo de infraestructura. Los equipos son autónomos en teoría, pero la autonomía es cara: doce soluciones un poco distintas a los mismos problemas que no los diferencian.

El fallo contrario también es común. La empresa crea un «equipo de infraestructura» dueño de todos los recursos de la nube. Ahora los equipos de producto abren tickets para pedir una base de datos y esperan dos semanas. El equipo de infraestructura está abrumado de peticiones, diseña sus propias prioridades y construye herramientas que nadie pidió. Los equipos empiezan a esquivarlo. Eso es una cola centralizada de operaciones, no una plataforma.

## Contexto y fuerzas

- **La infraestructura es necesaria e indiferenciada.** Cada equipo necesita despliegue, monitorización y almacenes de datos, pero ninguno gana clientes gracias a esas cosas.
- **La carga cognitiva limita a los equipos alineados al flujo.** Cada herramienta adicional que un equipo debe dominar le quita atención a su dominio del negocio.
- **Los tickets crean colas.** El aprovisionamiento basado en tickets vuelve a introducir las entregas entre equipos que los equipos alineados al flujo se crearon para eliminar.
- **La consistencia tiene valor.** Los valores predeterminados compartidos de seguridad, observabilidad y cumplimiento hacen todo el entorno más seguro y más fácil de operar.
- **Demasiada consistencia asfixia.** Una plataforma obligatoria que no se ajusta a las necesidades de un equipo obliga a buscar rodeos o bloquea decisiones válidas.
- **Las plataformas tienden a crecer.** Sin disciplina de producto, una plataforma acumula funcionalidades que nadie usa y se convierte en una carga en sí misma.

## Solución

Crea un equipo cuyo producto sea la plataforma y cuyos clientes sean los equipos internos.

- **Ofrece las capacidades como autoservicio.** Los equipos deberían poder crear un servicio, una base de datos o un panel mediante una API, una herramienta de línea de comandos, un portal o un archivo de configuración, sin abrir un ticket. El término de *Team Topologies* para esta interacción es X como servicio (X-as-a-Service).
- **Opérala como un producto.** Ten una persona responsable o dueña del producto, un roadmap, investigación con los equipos que la consumen, documentación, notas de entrega y objetivos de nivel de servicio para la plataforma misma.
- **Empieza con la plataforma viable más delgada.** *Team Topologies* hace énfasis en el conjunto más pequeño de capacidades que acelera a los equipos de forma significativa. A veces eso es una página de wiki que describe un conjunto estándar de servicios en la nube. Construye más solo cuando la demanda esté clara.
- **Haz que el camino pavimentado sea atractivo, no obligatorio.** Un [Camino dorado](../camino-dorado/) que sea claramente más fácil que las alternativas gana la adopción por sus méritos.
- **Compón, no reinventes.** Envuelve los servicios de la nube y las herramientas de código abierto detrás de una interfaz consistente en lugar de construirlos desde cero. Eso te mantiene lejos del [Efecto de plataforma interna](../efecto-de-plataforma-interna/).

Los participantes son:

- **Equipo de plataforma**: construye, opera y evoluciona la plataforma.
- **Plataforma**: un conjunto curado de capacidades de autoservicio con interfaces y documentación claras.
- **Equipos alineados al flujo**: los clientes de la plataforma, que consumen las capacidades como servicios.
- **Proveedores subyacentes**: servicios de la nube, herramientas de código abierto y otros equipos internos que la plataforma compone.

## Estructura

```mermaid
flowchart TB
    subgraph Consumers
        S1[Booking team]
        S2[Search team]
        S3[Payments team]
    end
    subgraph Platform[Internal platform]
        API[Self-service API, CLI, portal]
        D[Deployment]
        DB[Managed databases]
        O[Observability]
        SEC[Secrets and identity]
    end
    PT[Platform team] -- builds and runs --> Platform
    S1 -- X-as-a-Service --> API
    S2 -- X-as-a-Service --> API
    S3 -- X-as-a-Service --> API
    API --> D
    API --> DB
    API --> O
    API --> SEC
    D --> C[(Cloud provider)]
    DB --> C
```

Los equipos alineados al flujo interactúan con la plataforma mediante una sola superficie de autoservicio. No hablan con el equipo de plataforma para el trabajo rutinario. Detrás de la superficie, la plataforma compone los servicios y las herramientas del proveedor de nube. El equipo de plataforma habla con sus clientes sobre el roadmap, no sobre peticiones individuales.

## Ejemplo

El autoservicio a menudo tiene el aspecto de una especificación tipada que un equipo sube a su repositorio. El equipo de plataforma es dueño del esquema, la validación y el controlador que convierte la especificación en infraestructura. Este TypeScript es la biblioteca de la plataforma, publicada como un paquete interno. Valida la definición de un servicio, aplica valores predeterminados seguros y la envía a la API de aprovisionamiento de la plataforma.

```typescript
// @acme/platform: owned by the platform team.
export type Tier = "critical" | "standard" | "experimental";

export interface ServiceSpec {
  name: string;
  owner: string; // owning team, used for routing alerts
  tier: Tier;
  runtime: { image: string; port: number; minReplicas?: number; maxReplicas?: number };
  database?: { engine: "postgres"; sizeGb: number };
  slo?: { availability: number; p99LatencyMs: number };
}

export interface ResolvedSpec extends Required<Omit<ServiceSpec, "database" | "slo">> {
  database?: ServiceSpec["database"] & { backups: "daily" | "hourly"; encrypted: true };
  slo: NonNullable<ServiceSpec["slo"]>;
  runtime: Required<ServiceSpec["runtime"]>;
}

export class SpecError extends Error {
  constructor(public readonly problems: string[]) {
    super(`Invalid service spec:\n- ${problems.join("\n- ")}`);
    this.name = "SpecError";
  }
}

const TIER_DEFAULTS: Record<Tier, { minReplicas: number; availability: number; backups: "daily" | "hourly" }> = {
  critical: { minReplicas: 3, availability: 0.999, backups: "hourly" },
  standard: { minReplicas: 2, availability: 0.995, backups: "daily" },
  experimental: { minReplicas: 1, availability: 0.99, backups: "daily" },
};

export function defineService(spec: ServiceSpec): ResolvedSpec {
  const problems: string[] = [];
  if (!/^[a-z][a-z0-9-]{2,39}$/.test(spec.name)) problems.push("name must be 3-40 lowercase letters, digits, or hyphens");
  if (!spec.owner) problems.push("owner is required so alerts reach a team");
  if (!spec.runtime.image.includes("@sha256:")) problems.push("runtime.image must be pinned by digest");
  if (spec.database && spec.database.sizeGb > 500) problems.push("databases over 500 GB need a capacity review");
  if (problems.length > 0) throw new SpecError(problems);

  const defaults = TIER_DEFAULTS[spec.tier];
  const minReplicas = spec.runtime.minReplicas ?? defaults.minReplicas;
  return {
    name: spec.name,
    owner: spec.owner,
    tier: spec.tier,
    runtime: { ...spec.runtime, minReplicas, maxReplicas: spec.runtime.maxReplicas ?? minReplicas * 4 },
    database: spec.database && { ...spec.database, backups: defaults.backups, encrypted: true },
    slo: spec.slo ?? { availability: defaults.availability, p99LatencyMs: 500 },
  };
}

export async function deploy(spec: ResolvedSpec, token: string): Promise<{ url: string; dashboard: string }> {
  const response = await fetch("https://platform.internal.example.com/v1/services", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
    body: JSON.stringify(spec),
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Platform rejected ${spec.name}: HTTP ${response.status}`);
  return (await response.json()) as { url: string; dashboard: string };
}
```

Un equipo alineado al flujo la usa con unas cuantas líneas en su propio repositorio. Su pipeline de CI ejecuta este archivo en cada fusión a la rama principal:

```typescript
// booking-service/platform.ts: owned by the booking team.
import { defineService, deploy } from "@acme/platform";

const spec = defineService({
  name: "booking-api",
  owner: "team-booking",
  tier: "critical",
  runtime: { image: "registry.example.com/booking-api@sha256:4f9c2e7a1b", port: 8080 },
  database: { engine: "postgres", sizeGb: 50 },
});

const token = process.env.PLATFORM_TOKEN;
if (!token) throw new Error("PLATFORM_TOKEN is not set");

const { url, dashboard } = await deploy(spec, token);
console.log(`booking-api deployed at ${url}; metrics at ${dashboard}`);
```

El equipo de reservas nunca escribió un módulo de Terraform, ni eligió un calendario de copias de seguridad, ni configuró un panel. Obtuvo copias de seguridad cada hora y tres réplicas porque se declaró crítico. Cuando llegue el siguiente aviso de seguridad, el equipo de plataforma cambia una sola vez los valores predeterminados y el controlador, y cada servicio recibe el cambio. La carga cognitiva del equipo de reservas bajó, y nadie abrió un ticket.

## Cuándo usarlo

- Varios equipos alineados al flujo resuelven por separado y de forma inconsistente los mismos problemas de infraestructura.
- Los equipos alineados al flujo dedican una gran parte de su tiempo a la infraestructura en lugar de a su flujo del negocio.
- El aprovisionamiento hoy pasa por tickets y colas que frenan la entrega.
- Necesitas seguridad, cumplimiento u observabilidad consistentes en muchos servicios, y quieres darlos de forma predeterminada en lugar de mediante auditorías.
- La organización es lo bastante grande para financiar un equipo cuyos clientes son otros equipos, por lo general una vez que hay varios equipos alineados al flujo.

## Cuándo no usarlo

- Tienes uno o dos equipos de producto. Un documento compartido que liste los servicios de nube elegidos, o una pequeña biblioteca de [Chasis de microservicios](../chasis-de-microservicios/), es una plataforma más delgada y más barata.
- Planificas formar el equipo de plataforma renombrando un equipo de operaciones existente que va a seguir trabajando con tickets. Eso es un cambio de marca, no una plataforma.
- Nadie puede actuar como dueño del producto de la plataforma. Sin pensamiento de producto, la plataforma crece con funcionalidades que nadie usa.
- Quieres imponer una sola forma de trabajar a todos los equipos sin importar si les queda. Eso fomenta los rodeos y el resentimiento.
- La capacidad es conocimiento especializado que usan uno o dos flujos, como un modelo de recomendaciones. Eso encaja en un [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reduce la carga cognitiva de los equipos alineados al flujo | Requiere una inversión sostenida en un equipo que no entrega funcionalidades a los clientes |
| Elimina las colas de tickets mediante el autoservicio | Una mala plataforma se convierte en un cuello de botella del que depende cada equipo |
| Da seguridad, cumplimiento y observabilidad consistentes por omisión | Las abstracciones pueden esconder detalles que los equipos de vez en cuando necesitan |
| Corrige una sola vez los problemas transversales en lugar de en cada equipo | Riesgo de construir una plataforma interna que reinventa mal los servicios de la nube |
| Hace más rápida la incorporación mediante caminos estándar | Los equipos con necesidades inusuales pueden sentirse restringidos |

La tensión central está entre la estandarización y la autonomía. Una plataforma tiene éxito cuando su camino estándar es tan cómodo que los equipos lo eligen, y aun así les permite salirse del camino cuando tienen una razón real. Las plataformas que dependen de imposiciones en lugar de su utilidad tienden a alejarse de lo que necesitan sus clientes. Mide la adopción, la satisfacción y el tiempo que le lleva a un equipo llevar un servicio nuevo a producción, y deja que esos números guíen el roadmap.

## Notas de implementación

- **Habla con tus clientes.** Haz entrevistas regulares y una [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/) con los equipos que la consumen. Prioriza según su dolor, no según el interés técnico.
- **Usa tu propia plataforma.** El [Dogfooding](../dogfooding/) es la forma más rápida de descubrir que una capacidad es incómoda.
- **Trata la documentación como parte del producto.** Una capacidad que nadie puede encontrar o entender no reduce la carga cognitiva.
- **Publica los niveles de servicio.** La plataforma es una dependencia de todo. Dale objetivos de nivel de servicio, páginas de estado y una rotación de guardia como a cualquier servicio de producción.
- **Colabora brevemente y después sirve.** Al construir una capacidad nueva, trabaja de cerca con uno o dos equipos alineados al flujo durante un tiempo limitado (el modo de colaboración), y después pasa a X como servicio una vez que la interfaz sea estable.
- **Prefiere la composición.** Envuelve los servicios gestionados y las herramientas establecidas en lugar de escribir tu propio planificador, tu propia base de datos o tu propio motor de CI.
- **Distínguelo de un equipo habilitador.** Un equipo de plataforma construye un producto que los equipos usan de forma continua. Un [Equipo habilitador](../equipo-habilitador/) construye habilidades en otros equipos y después se va. Algunas organizaciones tienen ambos, centrados en la misma tecnología.
- **Las plataformas pueden ir en capas.** Una plataforma grande puede construirla a su vez un grupo de varios equipos, algunos alineados al flujo de capacidades de la plataforma, que consumen una plataforma de más bajo nivel.

## Usos conocidos

- *Team Topologies* (2019) define el equipo de plataforma como uno de los cuatro tipos de equipo fundamentales, junto a los equipos alineados al flujo, habilitadores y de subsistema complicado.
- El artículo de Evan Bottcher de 2018 «What I Talk About When I Talk About Platforms» en martinfowler.com describe las plataformas como APIs, herramientas, servicios, conocimiento y soporte de autoservicio organizados como un producto interno atractivo.
- El TAG App Delivery de la Cloud Native Computing Foundation (CNCF) publicó un Platforms White Paper que describe las capacidades y los atributos de las plataformas internas para la computación nativa de la nube.
- Backstage, publicado como código abierto por Spotify y hoy un proyecto de la CNCF, se usa comúnmente como portal de las plataformas internas para desarrolladores.

## Patrones relacionados

- [Equipo alineado al flujo](../equipo-alineado-al-flujo/): el cliente del equipo de plataforma.
- [Equipo habilitador](../equipo-habilitador/): construye capacidades en otros equipos mediante acompañamiento en lugar de dar un producto.
- [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/): es dueño de componentes especializados en lugar de infraestructura genérica.
- [Camino dorado](../camino-dorado/): la ruta admitida y recomendada a través de la plataforma.
- [Chasis de microservicios](../chasis-de-microservicios/): una biblioteca compartida que puede ser uno de los primeros productos de la plataforma.
- [Efecto de plataforma interna](../efecto-de-plataforma-interna/): el antipatrón de reconstruir los sistemas subyacentes en lugar de componerlos.
- [Encuesta de experiencia de desarrollo](../encuesta-de-experiencia-de-desarrollo/): una forma de escuchar a los clientes de la plataforma.
- [Dogfooding](../dogfooding/): usar tú mismo la plataforma para encontrar sus asperezas.

## Referencias y lecturas adicionales

- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Evan Bottcher, «What I Talk About When I Talk About Platforms», martinfowler.com, 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- CNCF TAG App Delivery, «Platforms White Paper». <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Martin Fowler, «Team Topologies», martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Team Topologies, «Key Concepts». <https://teamtopologies.com/key-concepts>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- Wikipedia, «Platform engineering». <https://en.wikipedia.org/wiki/Platform_engineering>
- Wikipedia, «Internal developer platform». <https://en.wikipedia.org/wiki/Internal_developer_platform>
