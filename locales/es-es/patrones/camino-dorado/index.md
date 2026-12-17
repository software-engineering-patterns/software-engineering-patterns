---
title: Camino dorado
slug: camino-dorado
category: organizational
kind: pattern
summary: Ofrece una ruta con opinión propia, con buen soporte y opcional para las tareas de ingeniería comunes, para que la forma más fácil de construir algo también sea la forma recomendada.
aliases:
  - Camino pavimentado
  - Golden Path
  - Paved road
  - Paved path
tags:
  - platform-engineering
  - developer-experience
  - standardization
  - self-service
related:
  - equipo-de-plataforma
  - plantilla-de-servicio
  - chasis-de-microservicios
  - convención-sobre-configuración
  - martillo-de-oro
  - equipo-habilitador
  - pipeline-de-despliegue
  - inner-source
---
# Camino dorado

## Resumen

Un camino dorado es una forma recomendada, con soporte y de punta a punta de hacer una tarea de ingeniería común, como crear un servicio de backend, un sitio web o un pipeline de datos. Reúne una plantilla de inicio, herramientas ya conectadas, documentación y un equipo que lo respalda. Los equipos pueden salirse del camino cuando tienen una buena razón, pero quedarse en él es tanto más fácil que la mayoría elige hacerlo.

## También conocido como

Camino pavimentado (Paved road, el término de Netflix; Paved path). El blog de ingeniería de Spotify popularizó «Golden Path» en 2020, describiéndolo como el camino «con opinión propia y con soporte» para construir algo.

## Intención

Reducir el coste de empezar y operar software haciendo barata y fiable una ruta muy transitada, sin prohibir las alternativas, para que la estandarización venga de la comodidad y no de una imposición.

## Problema

Una empresa de viajes en línea creció de 30 a 400 ingenieros en cuatro años. Cada equipo tomó decisiones locales razonables. Hoy hay cinco frameworks web, tres formas de desplegar, cuatro bibliotecas de logging, dos sistemas de métricas y una docena de configuraciones de CI hechas a mano. Un ingeniero nuevo necesita tres semanas para entregar su primer cambio, porque cada repositorio está configurado distinto y el conocimiento de la configuración vive en la cabeza de las personas. Los ingenieros lo llaman desarrollo de «pregunta por ahí hasta que alguien sepa».

Seguridad le pide a cada equipo parchear una dependencia vulnerable; lleva dos meses, porque cada stack se parchea de forma distinta. El equipo de observabilidad no puede construir paneles compartidos porque los servicios emiten métricas de formas incompatibles. Cuando un equipo se reorganiza, sus servicios quedan huérfanos y nadie más sabe cómo operarlos.

El primer instinto de la dirección es una imposición: un framework, una herramienta de despliegue, sin excepciones. Eso falla de otra manera. El stack impuesto no le encaja al equipo de datos ni al equipo móvil, el comité de revisión de excepciones se convierte en un cuello de botella y los equipos lo esquivan en silencio. Lo que la empresa necesita es una forma de hacer que la elección común sea la elección fácil, dejando espacio para los casos donde no encaja.

## Contexto y fuerzas

- **La autonomía es valiosa.** Los equipos que eligen sus propias herramientas se mueven rápido y son dueños de sus resultados.
- **La fragmentación es cara.** Cada stack adicional multiplica el coste de los parches de seguridad, las actualizaciones, la incorporación y las operaciones.
- **La mayoría de las necesidades son comunes.** La mayoría de los servicios nuevos necesitan lo mismo: una construcción, un pipeline de despliegue, logging, métricas, verificaciones de salud y secretos.
- **Las imposiciones engendran rodeos.** Una regla sin un mejor camino detrás se sigue a regañadientes y se evade en silencio.
- **Algunas necesidades son especiales.** El aprendizaje automático, los sistemas de tiempo real y los experimentos necesitan legítimamente herramientas distintas.
- **Un camino se debe mantener.** Las plantillas se pudren, las versiones envejecen y la documentación se desvía a menos que alguien sea su dueño.

## Solución

Elige los tipos de software más comunes que construye tu organización y, para cada uno, define un camino con soporte desde «necesito uno nuevo» hasta «se está ejecutando en producción y alguien está de guardia». Haz ese camino rápido, documentado y con dueño, y hazlo el predeterminado sin hacerlo obligatorio. En las organizaciones más grandes, los caminos dorados por lo general son la parte más visible de una [plataforma interna para desarrolladores](https://en.wikipedia.org/wiki/Internal_developer_platform).

Un camino dorado por lo general incluye:

- **Una plantilla o un generador** que crea un repositorio nuevo con un esqueleto que funciona: archivo de construcción, pruebas, Dockerfile, pipeline de CI, bibliotecas de logging y métricas, endpoint de salud y metadatos de propiedad. Este es el patrón [Plantilla de servicio](../plantilla-de-servicio/), a menudo construido sobre una biblioteca de [Chasis de microservicios](../chasis-de-microservicios/).
- **Un tutorial paso a paso** que guía a un ingeniero por el camino, explicando las decisiones.
- **Infraestructura ya conectada**: un [Pipeline de despliegue](../pipeline-de-despliegue/), entornos, paneles y alertas que funcionan desde el primer día.
- **Un compromiso de soporte**: un equipo nombrado que mantiene el camino, responde preguntas y entrega actualizaciones.
- **Convenciones visibles**: [Convención sobre configuración](../convención-sobre-configuración/) para que los servicios en el camino se parezcan y las herramientas puedan contar con ello.

Los participantes son:

- **Equipo de plataforma o habilitador**: es dueño del camino, sus plantillas y sus actualizaciones. Por lo general un [Equipo de plataforma](../equipo-de-plataforma/), a veces con ayuda de un [Equipo habilitador](../equipo-habilitador/) para la adopción.
- **Equipos alineados al flujo**: los usuarios del camino. Eligen adoptarlo y dan retroalimentación sobre él.
- **Plantilla y herramientas**: el generador, las bibliotecas y las definiciones de pipeline.
- **Portal o catálogo para desarrolladores**: donde se descubren los caminos y donde los servicios registran sus dueños y metadatos, por ejemplo Backstage.
- **Equipos fuera del camino**: equipos que divergen de forma deliberada. Asumen el coste extra de su elección, y sus necesidades alimentan la siguiente versión del camino.

Lo que hace dorado a un camino, en lugar de un estándar impuesto, es el trato que ofrece: si te quedas en él, el equipo de plataforma carga con las actualizaciones, los parches de seguridad y el soporte. Si te sales, puedes, pero cargas con ellos tú. El mismo trato mantiene honesto al camino. Si muchos equipos se salen, es una señal de que el camino no les sirve.

Un camino dorado no es un [Martillo de oro](../martillo-de-oro/). El antipatrón del martillo de oro aplica una herramienta conocida a cada problema le encaje o no. Un camino dorado cubre un caso común y definido, dice con claridad para qué no es, y deja abierta la salida.

## Estructura

```mermaid
flowchart LR
    Need[Team needs a new backend service] --> Portal[Developer portal: choose a golden path]
    Portal --> Scaffold[Scaffolder creates repo from template]
    Scaffold --> Repo[Repo with build, tests, CI, observability, ownership]
    Repo --> Pipeline[Pre-wired deployment pipeline]
    Pipeline --> Prod[Running in production with dashboards and alerts]
    Platform[Platform team] -->|maintains and upgrades| Scaffold
    Platform -->|publishes| Portal
    Prod -->|conformance and feedback| Platform
    Need -.->|deliberate exception| OffPath[Off-path stack, team owns the cost]
    OffPath -.->|requirements| Platform
```

Un equipo que necesita un servicio nuevo encuentra el camino correspondiente en el portal para desarrolladores y ejecuta el generador. Obtiene un repositorio que ya se construye, se prueba, se despliega y emite telemetría estándar. El equipo de plataforma mantiene la plantilla y empuja las actualizaciones; una verificación de conformidad informa de qué servicios se han desviado del camino. Los equipos que se salen del camino lo hacen de forma deliberada, y sus razones alimentan la siguiente versión del camino.

## Ejemplo

El artefacto central de un camino dorado es la plantilla más una forma de mantener los servicios cerca de ella con el tiempo. Este ejemplo de TypeScript define un pequeño catálogo de plantillas, un generador que produce un servicio nuevo a partir de una plantilla y una verificación de conformidad que compara los servicios existentes contra el camino actual.

```typescript
import { mkdir, writeFile, readFile, access } from "node:fs/promises";
import { join, dirname } from "node:path";

export interface GoldenPath {
  id: string;
  version: string;
  description: string;
  notFor: string[];             // be explicit about what the path does not cover
  owners: string;               // team that supports the path
  files: Record<string, string>; // path -> template with {{placeholders}}
  conformance: ConformanceRule[];
}

export interface ConformanceRule {
  id: string;
  description: string;
  check: (repoDir: string) => Promise<boolean>;
}

export interface ServiceParams {
  name: string;
  owner: string;
  tier: "critical" | "standard";
}

const fileExists = (p: string) => access(p).then(() => true, () => false);

function render(template: string, values: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = values[key];
    if (value === undefined) throw new Error(`Template placeholder {{${key}}} has no value`);
    return value;
  });
}

export async function scaffold(path: GoldenPath, params: ServiceParams, targetDir: string): Promise<string[]> {
  if (!/^[a-z][a-z0-9-]{2,40}$/.test(params.name)) {
    throw new Error(`Service name "${params.name}" must be lowercase kebab-case`);
  }
  const values = { ...params, pathId: path.id, pathVersion: path.version };
  const written: string[] = [];
  for (const [relative, template] of Object.entries(path.files)) {
    const out = join(targetDir, relative);
    await mkdir(dirname(out), { recursive: true });
    await writeFile(out, render(template, values));
    written.push(relative);
  }
  return written;
}

export async function conformance(path: GoldenPath, repoDir: string) {
  const results = await Promise.all(
    path.conformance.map(async (rule) => ({ rule: rule.id, description: rule.description, passed: await rule.check(repoDir) })),
  );
  const manifest = await readFile(join(repoDir, "catalog-info.yaml"), "utf8").catch(() => "");
  const onVersion = manifest.match(/golden-path-version: "?([\d.]+)"?/)?.[1];
  return { results, onVersion: onVersion ?? "off-path", latest: path.version };
}
```

El equipo de plataforma define una sola vez el camino del servicio de backend. Los archivos de la plantilla están abreviados aquí; un camino real trae una construcción completa, la configuración de pruebas y la definición del pipeline.

```typescript
const backendService: GoldenPath = {
  id: "backend-service-ts",
  version: "3.2.0",
  description: "HTTP service on Node.js with standard logging, metrics, health checks, and CI/CD",
  notFor: ["batch jobs (use data-pipeline)", "latency-critical streaming (talk to the platform team)"],
  owners: "team-developer-platform",
  files: {
    "catalog-info.yaml": [
      "apiVersion: backstage.io/v1alpha1",
      "kind: Component",
      "metadata:",
      "  name: {{name}}",
      "  annotations:",
      "    golden-path-id: {{pathId}}",
      '    golden-path-version: "{{pathVersion}}"',
      "spec:",
      "  type: service",
      "  lifecycle: production",
      "  owner: {{owner}}",
      "",
    ].join("\n"),
    "src/server.ts": [
      'import { createService } from "@travelco/service-chassis";',
      'const service = createService({ name: "{{name}}", tier: "{{tier}}" });',
      'service.get("/health/ready", () => ({ status: "ok" }));',
      "await service.listen();",
      "",
    ].join("\n"),
    ".ci/pipeline.yaml": "uses: travelco/pipelines/node-service@v3\nwith:\n  service: {{name}}\n  tier: {{tier}}\n",
  },
  conformance: [
    { id: "ownership", description: "Has catalog-info.yaml with an owner",
      check: async (dir) => (await readFile(join(dir, "catalog-info.yaml"), "utf8").catch(() => "")).includes("owner:") },
    { id: "shared-pipeline", description: "Uses the shared pipeline v3",
      check: async (dir) => (await readFile(join(dir, ".ci/pipeline.yaml"), "utf8").catch(() => "")).includes("node-service@v3") },
    { id: "chassis", description: "Depends on the service chassis",
      check: async (dir) => (await readFile(join(dir, "package.json"), "utf8").catch(() => "")).includes("@travelco/service-chassis") },
    { id: "health", description: "Exposes a readiness endpoint",
      check: async (dir) => (await fileExists(join(dir, "src/server.ts"))) &&
        (await readFile(join(dir, "src/server.ts"), "utf8")).includes("/health/ready") },
  ],
};
```

Un equipo de producto crea un servicio nuevo con un comando, y el equipo de plataforma ejecuta cada noche la verificación de conformidad sobre todos los repositorios:

```typescript
const created = await scaffold(backendService, { name: "fare-alerts", owner: "team-pricing", tier: "standard" }, "./fare-alerts");
console.log(`Created ${created.length} files. Next: open the Golden Path tutorial, step 2.`);

const report = await conformance(backendService, "./legacy-bookings");
console.log(report);
// {
//   results: [
//     { rule: "ownership", description: "Has catalog-info.yaml with an owner", passed: true },
//     { rule: "shared-pipeline", description: "Uses the shared pipeline v3", passed: false },
//     { rule: "chassis", description: "Depends on the service chassis", passed: true },
//     { rule: "health", description: "Exposes a readiness endpoint", passed: true },
//   ],
//   onVersion: "2.4.0",
//   latest: "3.2.0",
// }
```

La salida es información, no imposición. El servicio heredado de reservas está en una versión anterior del camino y no se ha movido al pipeline v3; el equipo de plataforma puede abrir un pull request para actualizarlo, o preguntar por qué no se ha movido. Fíjate también en la lista `notFor`: un camino dorado que dice con claridad dónde termina es mucho más fiable que uno que dice que le encaja a todo.

## Cuándo usarlo

- Muchos equipos construyen una y otra vez el mismo tipo de cosa (servicios HTTP, front ends web, pipelines de datos).
- La fragmentación te está costando de forma visible: incorporación lenta, parches de seguridad lentos, operaciones inconsistentes.
- Tienes, o puedes financiar, un equipo que sea dueño del camino y lo mantenga al día.
- Quieres consistencia sin un comité central que apruebe las decisiones tecnológicas.
- Los ingenieros nuevos tardan semanas en entregar su primer cambio porque cada repositorio está configurado distinto.

## Cuándo no usarlo

- La organización es lo bastante pequeña para que una página de wiki compartida y un par de conversaciones mantengan a todos alineados. Un programa completo de camino dorado es sobrecarga hasta que la fragmentación duela.
- Nadie lo va a mantener. Una plantilla sin mantenimiento es peor que nada, porque difunde versiones y patrones obsoletos a cada servicio nuevo.
- El trabajo es genuinamente diverso, sin una forma común entre equipos (un laboratorio de investigación, una cartera de adquisiciones sin relación).
- Piensas hacer obligatorio el camino. Entonces estás diseñando un estándar, y deberías ser honesto al respecto, incluido un proceso de excepciones.
- El «camino» codificaría las preferencias de un equipo en lugar de las necesidades de sus usuarios. Habla primero con los usuarios.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Arranque rápido: un servicio listo para producción en minutos en lugar de semanas | Requiere un equipo financiado que construya y mantenga el camino |
| La consistencia abarata los parches de seguridad, las actualizaciones y las operaciones | Las plantillas se copian una vez; los servicios se desvían a menos que se empujen las actualizaciones |
| Conserva la autonomía; los equipos pueden salirse del camino | Los servicios fuera del camino siguen existiendo y siguen necesitando cuidado |
| La incorporación y moverse entre equipos resultan más fáciles | Un camino que se queda atrás de las necesidades de los equipos los aleja |
| Codifica buenas prácticas (observabilidad, seguridad, propiedad) por omisión | Riesgo de que el camino se convierta en una imposición disfrazada o un martillo de oro |

La tensión central está entre la estandarización y la autonomía. Con muy poca estandarización, la organización paga costes de fragmentación en todas partes. Con demasiada, impuesta por reglas, paga en rodeos, resentimiento y mal ajuste. El camino dorado resuelve la tensión con incentivos: hace la elección estándar claramente más barata, y después mide la adopción como señal de si el camino es bueno. Si los equipos se están saliendo del camino, la respuesta correcta es mejorar el camino, no prohibir salirse.

## Notas de implementación

- **Trata el camino como un producto.** Entrevista a los usuarios, mide el tiempo hasta el primer despliegue y publica un roadmap. El [Equipo de plataforma](../equipo-de-plataforma/) dueño de él debería comportarse como un equipo de producto.
- **Empieza con un camino.** Elige el tipo de software más común y haz excelente su camino antes de añadir más.
- **Resuelve la desviación.** La generación es una copia de una sola vez. Empuja las actualizaciones como pull requests automatizados, mantén la lógica compartida en bibliotecas versionadas como un [Chasis de microservicios](../chasis-de-microservicios/) y ejecuta verificaciones de conformidad.
- **Sé explícito con los límites.** Lista lo que cada camino no cubre y con quién hablar en su lugar.
- **Haz que salirse sea deliberado, no punitivo.** Una nota corta en el catálogo que explique por qué un servicio está fuera del camino basta. Reúne esas razones.
- **Acepta contribuciones.** Opera las plantillas como un proyecto de [Inner source](../inner-source/), para que los equipos que necesitan un cambio pequeño puedan proponerlo en lugar de hacer un fork.
- **Mide los resultados.** El tiempo desde «repo nuevo» hasta «primer despliegue en producción», la proporción de servicios en la última versión y los resultados de encuestas te dicen si el camino funciona.

## Usos conocidos

- Spotify describió sus Golden Paths en 2020, con tutoriales para trabajo de backend, web, datos y aprendizaje automático, y publicó como código abierto Backstage, su portal para desarrolladores, cuya funcionalidad Software Templates implementa la generación.
- Los ingenieros de Netflix llevan mucho tiempo usando el término «paved road» para las herramientas y prácticas con buen soporte que dan sus equipos centrales, con los equipos libres de salirse del camino.
- Backstage, hoy un proyecto de la Cloud Native Computing Foundation, lo usan muchas organizaciones como portal y catálogo de sus caminos dorados.
- El white paper de Platforms de la CNCF describe los caminos dorados y las plantillas como capacidades típicas de una plataforma interna.

## Patrones relacionados

- [Equipo de plataforma](../equipo-de-plataforma/): el tipo de equipo que por lo general construye y mantiene los caminos dorados.
- [Plantilla de servicio](../plantilla-de-servicio/): el repositorio de inicio que genera un camino dorado; el camino añade tutoriales, soporte y actualizaciones a su alrededor.
- [Chasis de microservicios](../chasis-de-microservicios/): una biblioteca compartida que mantiene actualizables las preocupaciones transversales después de la generación.
- [Convención sobre configuración](../convención-sobre-configuración/): el principio que hace que los servicios en el camino se parezcan.
- [Martillo de oro](../martillo-de-oro/): el antipatrón que un camino dorado debe evitar manteniéndose opcional y acotado.
- [Equipo habilitador](../equipo-habilitador/): ayuda a los equipos alineados al flujo a adoptar el camino y aprender sus prácticas.
- [Pipeline de despliegue](../pipeline-de-despliegue/): un componente central que la mayoría de los caminos dorados traen ya conectado.
- [Inner source](../inner-source/): permite a los usuarios contribuir mejoras a las plantillas del camino.

## Referencias y lecturas adicionales

- Gary Niemen, «How We Use Golden Paths to Solve Fragmentation in Our Software Ecosystem», Spotify Engineering, 2020. <https://engineering.atspotify.com/2020/08/how-we-use-golden-paths-to-solve-fragmentation-in-our-software-ecosystem>
- Documentación de Backstage, «Software Templates». <https://backstage.io/docs/features/software-templates/>
- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- CNCF TAG App Delivery, «CNCF Platforms White Paper». <https://tag-app-delivery.cncf.io/whitepapers/platforms/>
- Evan Bottcher, «What I Talk About When I Talk About Platforms», martinfowler.com, 2018. <https://martinfowler.com/articles/talk-about-platforms.html>
- Chris Richardson, *Microservices Patterns*, Manning, 2018. Trata los patrones Service Template y Microservice Chassis.
- Wikipedia, «Platform engineering». <https://en.wikipedia.org/wiki/Platform_engineering>
