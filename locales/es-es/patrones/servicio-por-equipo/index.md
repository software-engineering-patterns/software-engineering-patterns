---
title: Servicio por equipo
slug: servicio-por-equipo
category: microservices
kind: pattern
summary: Dale a cada equipo la propiedad exclusiva de un servicio, o de un pequeño conjunto de servicios, que implementa una capacidad de negocio, para que el equipo pueda cambiarlo y desplegarlo sin coordinarse con otros.
aliases:
  - Servicio a cargo de un equipo
  - Tú lo construyes
  - tú lo operas
  - Service per Team
  - Team-Owned Service
  - You Build It
  - You Run It
tags:
  - microservices
  - organization
  - team-topology
  - ownership
related:
  - ley-de-conway
  - maniobra-inversa-de-conway
  - equipo-de-dos-pizzas
  - descomposición-por-capacidad-de-negocio
  - descomposición-por-subdominio
  - contratos-dirigidos-por-el-consumidor
  - arquitectura-de-microservicios
  - monolito-modular
---
# Servicio por equipo

## Resumen

El servicio por equipo dice que cada servicio pertenece a exactamente un equipo, y que cada equipo es dueño de un servicio (o de un pequeño grupo de servicios) alineado con una capacidad de negocio o un subdominio. El equipo diseña, construye, despliega y opera su servicio, y los demás equipos interactúan con él solo a través de su API. El punto es la autonomía: un equipo puede llevar un cambio de la idea a producción sin esperar a nadie más.

## También conocido como

Servicio a cargo de un equipo (Team-Owned Service). «Tú lo construyes, tú lo operas» («You build it, you run it»), la frase que usó Werner Vogels en una entrevista de 2006 sobre las prácticas de Amazon, captura la mitad operativa de la idea.

## Intención

Hacer que las fronteras de los servicios y las fronteras de los equipos sean las mismas, para que el equipo responsable de una parte del negocio controle todo el código y los datos de esa parte, y la coordinación entre equipos ocurra mediante APIs estables en lugar de código compartido y publicaciones conjuntas.

## Problema

Una empresa de pagos tiene 80 personas ingenieras trabajando en doce servicios. La propiedad es vaga. El servicio de checkout tiene commits de nueve equipos en el último trimestre. El equipo de fraude cambió una biblioteca de validación compartida, y tres servicios se rompieron en producción. Cuando el servicio de libro mayor manda una alerta a las 3 a.m., la persona de guardia del equipo de plataforma nunca ha leído su código. Cada publicación necesita una junta de coordinación porque nadie está seguro de qué cambio de quién está en qué servicio.

Dividir el monolito en servicios se suponía que iba a permitir que los equipos avanzaran de forma independiente. En cambio, los equipos todavía tienen que sincronizarse, porque los servicios no le pertenecen a nadie en particular. Un microservicio que editan cinco equipos es un monolito con llamadas de red.

## Contexto y fuerzas

- **Autonomía de los equipos.** Los equipos avanzan más rápido cuando pueden cambiar, probar y desplegar sin permiso de otros equipos.
- **Carga cognitiva.** Un equipo solo puede entender y operar bien una cantidad limitada de software.
- **[Ley de Conway](../ley-de-conway/).** La estructura del sistema tiende a reflejar la estructura de comunicación de la organización, la planees o no.
- **Rendición de cuentas.** Alguien debe responder por la confiabilidad, la seguridad y la evolución de cada servicio.
- **Trabajo disparejo.** La demanda del negocio no se reparte de forma pareja; algunas capacidades necesitan el trabajo de tres equipos este trimestre y casi nada el siguiente.
- **Colaboración a través de fronteras.** Las funcionalidades que abarcan varios servicios todavía necesitan que los equipos se pongan de acuerdo en las APIs y los tiempos.

## Solución

Asigna a cada servicio un equipo dueño, y dale forma a los servicios para que la propiedad de cada equipo trate de un área del negocio. Un equipo típicamente es dueño de un servicio; puede ser dueño de unos cuantos estrechamente relacionados, pero un servicio nunca tiene dos dueños.

La propiedad significa que el equipo:

- decide el diseño interno, el lenguaje y el almacén de datos del servicio;
- tiene derechos de commit y de despliegue sobre su repositorio y su pipeline;
- opera el servicio en producción y está de guardia para él;
- publica y versiona la API del servicio, y la mantiene compatible hacia atrás para los consumidores.

Otros equipos que necesitan un cambio lo piden, o contribuyen mediante un pull request que revisan los dueños, igual que contribuirías a un proyecto de código abierto.

Los participantes son:

- **Equipo**: un grupo multifuncional de vida larga, lo bastante pequeño para comunicarse con facilidad. La heurística del [Equipo de dos pizzas](../equipo-de-dos-pizzas/) fija el tamaño.
- **Servicio**: la unidad desplegable de la que es dueño el equipo, trazada con la [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) o la [Descomposición por subdominio](../descomposición-por-subdominio/).
- **Contrato de la API**: la única forma admitida en que otros equipos usan el servicio; a menudo protegido con [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/).
- **Registro de propiedad**: una entrada en el catálogo de servicios que dice quién es dueño de qué, usada para el control de acceso, el enrutamiento de alertas y las preguntas.

En qué se diferencia de sus vecinos: la [Ley de Conway](../ley-de-conway/) es la observación de que las organizaciones producen sistemas con su misma forma. La [Maniobra inversa de Conway](../maniobra-inversa-de-conway/) es la estrategia de reformar los equipos para obtener la arquitectura que quieres. El equipo de dos pizzas trata del tamaño del equipo. El servicio por equipo es la regla concreta de propiedad que conecta a un equipo con el código que controla.

## Estructura

```mermaid
flowchart LR
    subgraph T1[Checkout team]
        S1[Checkout service]
    end
    subgraph T2[Ledger team]
        S2[Ledger service]
    end
    subgraph T3[Fraud team]
        S3[Fraud scoring service]
        S3b[Fraud rules admin]
    end
    S1 -- API --> S2
    S1 -- API --> S3
    S3b -- events --> S3
```

Cada caja de equipo contiene solo los servicios de los que es dueño, y cada servicio está en exactamente una caja. Las flechas cruzan las fronteras entre equipos solo mediante APIs o eventos publicados. El equipo de fraude es dueño de dos servicios estrechamente relacionados; eso está bien, siempre y cuando nadie más sea dueño de una parte de ellos.

## Ejemplo

La propiedad tiene que poder leerla una máquina para mantenerse verdadera. Esta revisión del catálogo se ejecuta en la integración continua sobre el archivo de metadatos de cada servicio. Impone la propiedad única, limita de cuánto es dueño un equipo y deriva el enrutamiento de alertas y las personas revisoras requeridas del mismo registro.

```typescript
export interface ServiceRecord {
  name: string;
  owner: string;            // exactly one team
  capability: string;
  tier: 1 | 2 | 3;          // 1 = customer-facing, paged 24x7
  repository: string;
}

export interface Team {
  name: string;
  members: readonly string[];
  onCallSchedule: string;
  maxServices: number;      // agreed cognitive-load budget
}

export class OwnershipCatalog {
  private readonly teams: Map<string, Team>;

  constructor(teams: readonly Team[], private readonly services: readonly ServiceRecord[]) {
    this.teams = new Map(teams.map((t) => [t.name, t]));
  }

  validate(): string[] {
    const problems: string[] = [];
    const seen = new Map<string, string>();

    for (const service of this.services) {
      const previous = seen.get(service.name);
      if (previous) problems.push(`${service.name} is claimed by both ${previous} and ${service.owner}`);
      seen.set(service.name, service.owner);

      const team = this.teams.get(service.owner);
      if (!team) problems.push(`${service.name} is owned by unknown team "${service.owner}"`);
      else if (team.members.length > 10) problems.push(`${team.name} has ${team.members.length} members; split the team`);
    }

    for (const team of this.teams.values()) {
      const owned = this.services.filter((s) => s.owner === team.name);
      if (owned.length > team.maxServices) {
        problems.push(`${team.name} owns ${owned.length} services, budget is ${team.maxServices}`);
      }
      const capabilities = new Set(owned.map((s) => s.capability));
      if (capabilities.size > 1) {
        problems.push(`${team.name} spans capabilities: ${[...capabilities].join(", ")}`);
      }
    }
    return problems;
  }

  ownerOf(serviceName: string): Team {
    const record = this.services.find((s) => s.name === serviceName);
    const team = record && this.teams.get(record.owner);
    if (!team) throw new Error(`no owner for ${serviceName}`);
    return team;
  }

  alertRoute(serviceName: string): { schedule: string; urgent: boolean } {
    const record = this.services.find((s) => s.name === serviceName);
    return { schedule: this.ownerOf(serviceName).onCallSchedule, urgent: record?.tier === 1 };
  }
}

// Usage in CI and in the alerting pipeline.
const catalog = new OwnershipCatalog(
  [
    { name: "checkout", members: ["ana", "bo", "chen", "dev", "eli"], onCallSchedule: "checkout-primary", maxServices: 2 },
    { name: "ledger", members: ["fay", "gus", "hana", "ivo"], onCallSchedule: "ledger-primary", maxServices: 2 },
    { name: "fraud", members: ["jo", "kai", "lena", "mo", "nia"], onCallSchedule: "fraud-primary", maxServices: 3 },
  ],
  [
    { name: "checkout-service", owner: "checkout", capability: "checkout", tier: 1, repository: "git@example.com:pay/checkout.git" },
    { name: "ledger-service", owner: "ledger", capability: "accounting", tier: 1, repository: "git@example.com:pay/ledger.git" },
    { name: "fraud-scoring", owner: "fraud", capability: "fraud", tier: 1, repository: "git@example.com:pay/fraud-scoring.git" },
    { name: "fraud-rules-admin", owner: "fraud", capability: "fraud", tier: 3, repository: "git@example.com:pay/fraud-rules.git" },
  ],
);

const problems = catalog.validate();
if (problems.length > 0) throw new Error(`Ownership check failed:\n${problems.join("\n")}`);

console.log(catalog.alertRoute("ledger-service")); // { schedule: "ledger-primary", urgent: true }
```

El catálogo es aburrido a propósito. Una vez que existe, los mismos datos manejan los permisos del repositorio (solo el equipo dueño puede fusionar), un archivo CODEOWNERS, el enrutamiento de alertas y la respuesta a «¿a quién le pregunto sobre la API del libro mayor?». La revisión de capacidades atrapa una deriva común: un equipo que en silencio toma un servicio no relacionado porque tenía capacidad de sobra, lo que poco a poco diluye su enfoque.

## Cuándo usarlo

- Tienes varios equipos, más o menos cinco o más, trabajando en un producto y estorbándose entre sí.
- Las fronteras de los servicios ya están alineadas con capacidades o subdominios, o estás por trazarlas.
- Quieres que los equipos sean dueños de la operación en producción, no que les entreguen los servicios a un grupo de operaciones separado.
- El despliegue frecuente e independiente es una meta, y los trenes de publicación conjuntos son el cuello de botella.
- La rendición de cuentas por los incidentes y las correcciones de seguridad hoy no está clara.

## Cuándo no usarlo

- Tienes uno o dos equipos. Un [Monolito modular](../monolito-modular/) con propiedad por módulos da la mayor parte de la autonomía con mucha menos infraestructura.
- El trabajo está dominado por iniciativas transversales que tocan cada servicio cada trimestre. La propiedad fija creará colas; revisa primero las fronteras.
- Los equipos son demasiado pequeños o demasiado novatos para operar servicios en producción, y no hay un equipo de plataforma que lo facilite.
- La organización reasigna a las personas entre equipos cada pocos meses. La propiedad necesita equipos de vida larga para significar algo.
- Te tienta crear un servicio por persona ingeniera para «darle a todos propiedad». Eso multiplica los servicios mucho más allá de lo que los equipos pueden operar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los equipos cambian y despliegan de forma independiente | Las funcionalidades que abarcan varios servicios necesitan planeación entre equipos |
| Rendición de cuentas clara por la confiabilidad, la seguridad y la hoja de ruta | Los equipos ocupados se vuelven cuellos de botella para todos los que dependen de ellos |
| Se acumula experiencia profunda en cada equipo | Silos de conocimiento: pocas personas fuera del equipo entienden el servicio |
| Menos conflictos de fusión y juntas de coordinación | Esfuerzo duplicado entre equipos (herramientas, bibliotecas y prácticas parecidas) |
| Las fronteras de los equipos y de los servicios se refuerzan entre sí mediante la Ley de Conway | Las reorganizaciones se vuelven caras porque también mueven la propiedad de los servicios |

La tensión central está entre la autonomía y el flujo de trabajo. La propiedad fija permite que cada equipo avance rápido dentro de su frontera, pero la demanda del negocio no respeta las fronteras. Cuando una capacidad necesita más trabajo del que su equipo puede hacer, otros equipos esperan o caen en la tentación de editar un servicio del que no son dueños. Manéjalo a propósito: un modelo de contribución de inner source, donde gente de fuera envía cambios que revisan los dueños, conserva la propiedad única sin volver a los dueños un cuello de botella rígido. Si una frontera causa esta fricción constantemente, la descomposición está mal, y la corrección es mover la frontera, no abandonar la propiedad.

## Notas de implementación

- **Pon la propiedad por escrito.** Usa un catálogo de servicios (Backstage es una opción común de código abierto) y mantenlo en el control de versiones.
- **Imponla con herramientas.** Los permisos de los repositorios, los archivos CODEOWNERS y los pipelines de despliegue deberían leer todos los mismos datos de propiedad.
- **Presupuesta la carga cognitiva.** Acuerden de cuántos servicios puede ser bien dueño un equipo. Team Topologies de Skelton y Pais hace de la carga cognitiva la restricción principal para dimensionar.
- **Invierte en una plataforma.** Los equipos solo pueden operar sus propios servicios si el despliegue, la observabilidad y las herramientas de guardia son de autoservicio. Un equipo de plataforma hace costeable el servicio por equipo.
- **Protege las APIs con contratos.** Las pruebas de contratos dirigidos por el consumidor permiten que los dueños cambien los detalles internos libremente mientras atrapan los cambios de API que rompen compatibilidad antes de publicar.
- **Planea para los huérfanos.** Cuando se disuelve un equipo, reasigna sus servicios de forma explícita. Un servicio sin dueño en producción es un incidente esperando a ocurrir.

## Usos conocidos

- Los equipos de dos pizzas de Amazon son dueños de los servicios de punta a punta; Werner Vogels describió la práctica de «tú lo construyes, tú lo operas» en una entrevista de 2006 con Jim Gray en ACM Queue.
- El muy comentado modelo de squads de Spotify le dio a cada squad la propiedad de largo plazo de partes del producto, y Spotify creó Backstage, su portal para personas desarrolladoras, en parte para registrar y exponer esa propiedad.
- El catálogo microservices.io de Chris Richardson lista el servicio por equipo como un patrón junto con los patrones de descomposición que producen los servicios de los que ser dueño.

## Patrones relacionados

- [Ley de Conway](../ley-de-conway/): la fuerza con la que trabaja este patrón en lugar de ir en su contra.
- [Maniobra inversa de Conway](../maniobra-inversa-de-conway/): reformar los equipos para producir una arquitectura deseada; el servicio por equipo a menudo es el resultado.
- [Equipo de dos pizzas](../equipo-de-dos-pizzas/): fija el tamaño del equipo que es dueño de cada servicio.
- [Descomposición por capacidad de negocio](../descomposición-por-capacidad-de-negocio/) y [Descomposición por subdominio](../descomposición-por-subdominio/): producen las fronteras de los servicios de las que son dueños los equipos.
- [Contratos dirigidos por el consumidor](../contratos-dirigidos-por-el-consumidor/): mantienen estables las APIs entre equipos sin juntas de coordinación.
- [Arquitectura de microservicios](../arquitectura-de-microservicios/): el estilo arquitectónico que respalda este modelo de propiedad.
- [Monolito modular](../monolito-modular/): aplica la misma propiedad de equipo a módulo dentro de un solo desplegable.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Service per team», microservices.io. <https://microservices.io/patterns/decomposition/service-per-team.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 1. <https://www.manning.com/books/microservices-patterns>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, abril de 1968.
- Martin Fowler, «Conway's Law», martinfowler.com. <https://martinfowler.com/bliki/ConwaysLaw.html>
- Martin Fowler, «Two Pizza Team», martinfowler.com. <https://martinfowler.com/bliki/TwoPizzaTeam.html>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Jim Gray, «A Conversation with Werner Vogels», *ACM Queue*, volumen 4, número 4, 2006.
- Thoughtworks Technology Radar, «Inverse Conway Maneuver». <https://www.thoughtworks.com/radar/techniques/inverse-conway-maneuver>
- Wikipedia, «Conway's law». <https://en.wikipedia.org/wiki/Conway%27s_law>
