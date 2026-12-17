---
title: Compila una vez, despliega muchas
slug: compila-una-vez-despliega-muchas
category: devops
kind: pattern
summary: Compila cada versión en un solo artefacto inmutable exactamente una vez, luego promueve ese mismo artefacto por cada ambiente, dando las diferencias entre ambientes como configuración en tiempo de ejecución.
aliases:
  - Compila tus binarios solo una vez
  - Promoción de artefactos
  - Build Once Deploy Many
  - Only Build Your Binaries Once
  - Artifact Promotion
tags:
  - devops
  - continuous-delivery
  - deployment
  - supply-chain
related:
  - pipeline-de-despliegue
  - entrega-continua
  - configuración-externalizada
  - infraestructura-inmutable
  - gitops
  - versionado-semántico
  - falla-rápido
  - gestión-de-secretos
---
# Compila una vez, despliega muchas

## Resumen

Compila una vez, despliega muchas significa compilar y empaquetar un commit dado en un solo artefacto, identificarlo de forma inmutable (con un digest de contenido o una versión única) y desplegar ese mismo artefacto exacto a pruebas, a staging y a producción. Nada se vuelve a compilar por ambiente. Lo que sea que difiera entre ambientes, como las URLs de la base de datos o la configuración de funcionalidades, se da al desplegar o en tiempo de ejecución, nunca se hornea en el build.

## También conocido como

«Compila tus binarios solo una vez» (Only Build Your Binaries Once), el nombre que Jez Humble y David Farley usan para la práctica en *Continuous Delivery*. También promoción de artefactos (Artifact Promotion), o «promueve, no recompiles».

## Intención

Garantizar que el artefacto que corre en producción sea byte por byte el que pasó cada etapa de pruebas anterior, para que los resultados de las pruebas de verdad apliquen a lo que entregas.

## Problema

Un equipo de facturación tiene un pipeline con tres ramas: `develop`, `release` y `main`. Cada rama construye su propia imagen de Docker cuando cambia, etiquetada con el nombre del ambiente: `invoicing:staging`, `invoicing:prod`. El build de staging fija `NODE_ENV=staging` y empaqueta un archivo de configuración de staging; el build de producción empaqueta uno de producción.

Una entrega pasa una semana de pruebas en staging. El día de la entrega, el equipo fusiona a `main`, corre el build de producción y el despliegue tiene éxito. En menos de una hora, la generación de PDFs falla para todos los clientes. La investigación muestra que entre el build de staging y el de producción, una dependencia transitiva publicó una versión menor nueva con un cambio incompatible, y el build de producción la tomó porque ese paso del build no respetaba el lock file. La imagen en producción nunca se había probado. Tampoco el archivo de configuración de producción, que tenía un error de dedo en el nombre de una cola.

El equipo probó una cosa y entregó otra. Cada recompilación es una oportunidad para que un compilador, una imagen base, una resolución de dependencias o una bandera de build distintos cambien la salida, y cada build específico de un ambiente hornea configuración que solo se ejercita en ese ambiente.

## Contexto y fuerzas

- **Los builds no son reproducibles de forma confiable.** Las versiones flotantes de las dependencias, las actualizaciones de la imagen base, las marcas de tiempo y las diferencias entre máquinas de build cambian las salidas. Los [builds reproducibles](https://en.wikipedia.org/wiki/Reproducible_builds) son posibles pero requieren un esfuerzo deliberado.
- **Las pruebas son evidencia sobre un artefacto específico.** Una prueba que pasó no dice nada de un binario distinto construido después a partir del mismo commit.
- **Los ambientes difieren legítimamente.** Los nombres de host, las credenciales, la configuración de capacidad y los endpoints de terceros no son iguales en staging y en producción.
- **La velocidad importa.** Recompilar para cada ambiente desperdicia tiempo del pipeline, a veces muchos minutos por etapa.
- **Se requiere trazabilidad.** Quienes responden a incidentes y quienes auditan necesitan ir de un proceso en ejecución al commit y al build exactos que lo produjeron.
- **Los secretos no deben estar en los artefactos.** Cualquier cosa horneada en una imagen la puede leer cualquiera que pueda descargarla.

## Solución

Divide el proceso de entrega en tres pasos distintos, como los llama la metodología [Twelve-Factor App](https://12factor.net/build-release-run): build, release y run (construir, liberar y correr). El paso de build convierte un commit en un artefacto una sola vez. El paso de release combina ese artefacto con la configuración de un ambiente. El paso de run ejecuta la release.

El build ocurre al inicio del [Pipeline de despliegue](../pipeline-de-despliegue/), justo después de las verificaciones de [Integración continua](../integración-continua/). El artefacto se publica en un repositorio y se identifica de forma inmutable: un digest de imagen de contenedor como `sha256:3f1c...`, o un número de versión que el repositorio se niega a sobrescribir. Cada etapa posterior, desde las pruebas de integración hasta producción, extrae ese identificador. Promover entre etapas significa registrar que el artefacto pasó una etapa y permitir que la siguiente etapa lo despliegue; nunca significa recompilar.

La aplicación se escribe para leer los valores específicos del ambiente al arrancar mediante [Configuración externalizada](../configuración-externalizada/), los valida y se niega a arrancar si están mal. Los secretos vienen de un almacén de secretos en tiempo de ejecución.

Los participantes son:

- **Etapa de build**: compila, empaqueta y etiqueta el artefacto una vez por commit.
- **Repositorio de artefactos**: guarda los artefactos de forma inmutable; algunos ejemplos son los registros de contenedores y los [administradores de repositorios de binarios](https://en.wikipedia.org/wiki/Binary_repository_manager).
- **Identificador del artefacto**: un digest de contenido o una versión única, registrado junto con el commit fuente y los metadatos del build.
- **Registro de promoción**: evidencia de que un artefacto dado pasó una etapa dada, a menudo una atestación firmada.
- **Configuración del ambiente**: valores por ambiente que se dan al desplegar o en tiempo de ejecución.
- **Etapas de despliegue**: cada una extrae el mismo artefacto por su identificador y lo combina con su propia configuración.

## Estructura

```mermaid
flowchart LR
    Commit[Commit abc123] --> Build[Build once]
    Build --> Repo[(Artifact repository: digest sha256:3f1c)]
    Repo --> Test[Test env]
    Repo --> Stage[Staging]
    Repo --> Prod[Production]
    CfgT[Test config] --> Test
    CfgS[Staging config] --> Stage
    CfgP[Production config and secrets] --> Prod
    Test -->|attest: passed| Repo
    Stage -->|attest: passed| Repo
```

Un commit produce un artefacto. Cada ambiente extrae el mismo digest y da su propia configuración. Cada etapa que pasa registra una atestación contra el digest, y la siguiente etapa revisa esas atestaciones antes de desplegar. Por lo tanto, producción corre exactamente los bytes que validaron pruebas y staging, combinados con una configuración que es la única diferencia intencional.

## Ejemplo

Dos piezas de TypeScript hacen que esto funcione. Primero, la aplicación carga toda la configuración específica del ambiente al arrancar y falla rápido si algo falta o está mal formado, para que un error de configuración se atrape cuando arranca la entrega y no cuando se genera la primera factura.

```typescript
export interface InvoicingConfig {
  environment: "test" | "staging" | "production";
  databaseUrl: URL;
  invoiceQueueName: string;
  pdfServiceUrl: URL;
  maxInvoiceLines: number;
}

export class ConfigError extends Error {
  constructor(problems: string[]) {
    super(`Invalid configuration:\n  - ${problems.join("\n  - ")}`);
    this.name = "ConfigError";
  }
}

export function loadConfig(env: Record<string, string | undefined>): InvoicingConfig {
  const problems: string[] = [];

  const required = (key: string): string => {
    const value = env[key]?.trim();
    if (!value) problems.push(`${key} is required`);
    return value ?? "";
  };
  const url = (key: string): URL => {
    const raw = required(key);
    try {
      return new URL(raw);
    } catch {
      if (raw) problems.push(`${key} is not a valid URL`);
      return new URL("http://invalid.local");
    }
  };

  const environment = required("APP_ENV");
  if (environment && !["test", "staging", "production"].includes(environment)) {
    problems.push(`APP_ENV must be test, staging, or production, got "${environment}"`);
  }

  const maxLines = Number(env["MAX_INVOICE_LINES"] ?? "500");
  if (!Number.isInteger(maxLines) || maxLines <= 0) problems.push("MAX_INVOICE_LINES must be a positive integer");

  const config: InvoicingConfig = {
    environment: environment as InvoicingConfig["environment"],
    databaseUrl: url("DATABASE_URL"),
    invoiceQueueName: required("INVOICE_QUEUE_NAME"),
    pdfServiceUrl: url("PDF_SERVICE_URL"),
    maxInvoiceLines: maxLines,
  };

  if (problems.length > 0) throw new ConfigError(problems);
  return config;
}

// At startup: the same image reads different values in each environment.
const config = loadConfig(process.env);
console.info(JSON.stringify({ event: "startup", environment: config.environment, build: process.env.BUILD_DIGEST }));
```

Segundo, el paso de promoción del pipeline despliega por digest y rechaza cualquier artefacto que no haya pasado las etapas anteriores. No tiene ningún paso de build.

```typescript
export type Stage = "test" | "staging" | "production";

const prerequisites: Record<Stage, Stage[]> = {
  test: [],
  staging: ["test"],
  production: ["test", "staging"],
};

export interface Attestation {
  digest: string;
  stage: Stage;
  passed: boolean;
  pipelineRunId: string;
}

export interface ArtifactRepository {
  exists(image: string, digest: string): Promise<boolean>;
  attestations(digest: string): Promise<Attestation[]>;
  attest(attestation: Attestation): Promise<void>;
}

export interface Deployer {
  deploy(stage: Stage, imageRef: string): Promise<void>;
  smokeTest(stage: Stage): Promise<boolean>;
}

export async function promote(
  image: string,
  digest: string,
  target: Stage,
  runId: string,
  repo: ArtifactRepository,
  deployer: Deployer,
): Promise<void> {
  if (!/^sha256:[0-9a-f]{64}$/.test(digest)) {
    throw new Error(`Refusing mutable reference "${digest}"; promote by content digest`);
  }
  if (!(await repo.exists(image, digest))) throw new Error(`${image}@${digest} is not in the repository`);

  const passed = new Set((await repo.attestations(digest)).filter((a) => a.passed).map((a) => a.stage));
  const missing = prerequisites[target].filter((s) => !passed.has(s));
  if (missing.length > 0) {
    throw new Error(`${digest} has not passed: ${missing.join(", ")}`);
  }

  await deployer.deploy(target, `${image}@${digest}`);
  const healthy = await deployer.smokeTest(target);
  await repo.attest({ digest, stage: target, passed: healthy, pipelineRunId: runId });
  if (!healthy) throw new Error(`Smoke tests failed in ${target} for ${digest}`);
}

// Pipeline usage: the digest came from the single build stage earlier in this run.
await promote(
  "registry.example.com/invoicing",
  "sha256:3f1c9a0e7b6d5c4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b9c8d7e6f5a4b3c2d1e0f",
  "production",
  "run-8812",
  artifactRepo,
  kubernetesDeployer,
);

declare const artifactRepo: ArtifactRepository;
declare const kubernetesDeployer: Deployer;
```

Con esto en su lugar, la falla del día de entrega del problema no puede ocurrir. El despliegue a producción usa el digest que pasó staging, así que la dependencia es la que se probó. El error de dedo en el nombre de la cola está en la configuración, y el cargador que falla rápido lo reporta en el momento en que arranca la versión nueva, por lo general durante un [Despliegue gradual](../despliegue-gradual/) o un [Lanzamiento canario](../lanzamiento-canario/) que se detiene antes de que se afecte a cualquier cliente.

## Cuándo usarlo

- Tienes más de un ambiente entre un commit y producción, y los resultados de las pruebas en los ambientes anteriores deben justificar la entrega.
- Tus builds no son por completo reproducibles, lo que casi siempre es el caso a menos que hayas invertido mucho en ello.
- Necesitas trazabilidad desde un artefacto en ejecución hasta su commit, su build y su evidencia de pruebas.
- Los pipelines son lentos y recompilar en cada etapa desperdicia tiempo.
- Estás adoptando la [Entrega continua](../entrega-continua/), donde cada commit debería ser un candidato a entrega.

## Cuándo no usarlo

- Cuando las plataformas de destino de verdad necesitan binarios distintos (por ejemplo, builds separados para distintas arquitecturas de procesador o sistemas operativos). Compila una vez por destino y luego promueve cada uno de esos artefactos.
- Para las entregas a tiendas de aplicaciones móviles donde la tienda vuelve a firmar o a empaquetar el build; aplica el principio hasta el envío a la tienda y acepta el paso de la tienda.
- Cuando la configuración de verdad debe compilarse dentro, como en algún firmware embebido. Prefiere un solo build con una partición de configuración si el hardware lo permite; si no, prueba cada variante por separado.
- Si el comportamiento específico del ambiente está implementado como ramas `if (env === "production")` dispersas por el código. Corrige eso primero; si no, el mismo artefacto se comporta distinto de formas que las pruebas nunca vieron.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Producción corre exactamente lo que se probó | Requiere disciplina para mantener la configuración fuera de los builds |
| Pipelines más rápidos: un build, muchos despliegues | Las aplicaciones deben cargar y validar la configuración en tiempo de ejecución |
| Trazabilidad clara del digest al commit y a la evidencia | Los repositorios de artefactos necesitan políticas de retención y control de acceso |
| Revertir es volver a desplegar un digest anterior conocido | Los bundles de frontend que incrustan valores del ambiente necesitan trabajo extra |
| Habilita las firmas y las atestaciones de la cadena de suministro | La configuración misma se vuelve una cosa nueva que probar y versionar |

La tensión central está entre la comodidad al compilar y la confianza al entregar. Hornear la configuración en el build es cómodo: un archivo, un lugar, nada que cargar en tiempo de ejecución. Pero significa que cada ambiente recibe un artefacto distinto, y la evidencia de las pruebas deja de transferirse. Compila una vez, despliega muchas mueve las diferencias entre ambientes al borde del sistema, donde son explícitas y pequeñas. El costo es un poco más de plomería en tiempo de ejecución; la ganancia es que «pasó staging» por fin significa algo sobre producción.

## Notas de implementación

- **Promueve por digest, no por etiqueta.** Las etiquetas como `latest` o `staging` son apuntadores mutables. Registra y despliega digests de contenido; usa las etiquetas solo como nombres amigables para las personas.
- **Haz inmutable el repositorio.** Configura el registro o el repositorio de paquetes para que rechace sobrescribir una versión existente.
- **Registra los metadatos del build.** Incrusta o adjunta el SHA del commit, la hora del build y el ID de la ejecución del pipeline. Exponlos mediante un endpoint de versión y en los logs.
- **Firma y atestigua.** Los marcos de la cadena de suministro como SLSA (Supply-chain Levels for Software Artifacts) y las herramientas como Sigstore te permiten firmar los artefactos y registrar su procedencia, para que los despliegues puedan verificar de dónde vino un artefacto.
- **Maneja los builds de frontend.** Las aplicaciones de una sola página a menudo incrustan valores del ambiente al compilar. En su lugar, sirve un archivo pequeño de configuración en tiempo de ejecución o inyecta los valores en el HTML al desplegar.
- **Versiona la configuración por separado.** Los cambios de configuración también son cambios. Mantenlos bajo control de versiones, revísalos y despliégalos por las mismas etapas, a menudo con [GitOps](../gitops/).
- **Mantén fuera los secretos.** Cárgalos en tiempo de ejecución desde un almacén de secretos; consulta [Gestión de secretos](../gestión-de-secretos/).
- **Relación con la Infraestructura inmutable.** La [Infraestructura inmutable](../infraestructura-inmutable/) aplica la misma regla a imágenes de servidor completas: compila una vez, prueba y reemplaza en lugar de modificar. Compila una vez, despliega muchas trata del artefacto de la aplicación y su recorrido por los ambientes.
- **Los números de versión son para las personas.** El [Versionado semántico](../versionado-semántico/) comunica la compatibilidad, pero el digest es lo que garantiza la identidad.

## Usos conocidos

- Los registros de contenedores como Docker Hub, Amazon ECR y Azure Container Registry identifican las imágenes por digest de contenido y soportan configuraciones de etiquetas inmutables.
- Los administradores de repositorios de binarios como JFrog Artifactory y Sonatype Nexus soportan promover artefactos entre repositorios sin recompilar.
- Los deployments de Kubernetes pueden referenciar las imágenes por digest (`image@sha256:...`), así que el manifiesto fija los bytes exactos.
- El marco SLSA define requisitos de procedencia que hacen verificables los artefactos promovidos.

## Patrones relacionados

- [Pipeline de despliegue](../pipeline-de-despliegue/): el pipeline cuya primera etapa construye el artefacto y cuyas etapas posteriores lo promueven.
- [Entrega continua](../entrega-continua/): depende de esta práctica para que cada candidato se pruebe tal como se entrega.
- [Configuración externalizada](../configuración-externalizada/): lo que lo habilita del lado de la aplicación, manteniendo los valores del ambiente fuera del artefacto.
- [Infraestructura inmutable](../infraestructura-inmutable/): la misma disciplina de compilar una vez aplicada a las imágenes de servidor.
- [GitOps](../gitops/): promoción mediante pull request que mueve un digest de la declaración de un ambiente a la del siguiente.
- [Falla rápido](../falla-rápido/): valida la configuración al arrancar para que los errores salgan a la luz al desplegar.
- [Versionado semántico](../versionado-semántico/): versiones legibles por personas encima de identificadores inmutables.
- [Gestión de secretos](../gestión-de-secretos/): de dónde vienen las credenciales en lugar del artefacto.

## Referencias y lecturas adicionales

- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. El capítulo 5, «Anatomy of the Deployment Pipeline», describe «Only Build Your Binaries Once». <https://martinfowler.com/books/continuousDelivery.html>
- Adam Wiggins, *The Twelve-Factor App*, «V. Build, release, run». <https://12factor.net/build-release-run>
- Adam Wiggins, *The Twelve-Factor App*, «III. Config». <https://12factor.net/config>
- Jez Humble, continuousdelivery.com. <https://continuousdelivery.com/>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- SLSA, especificación «Supply-chain Levels for Software Artifacts». <https://slsa.dev/spec/v1.0/>
- Documentación de Sigstore. <https://docs.sigstore.dev/>
- Kief Morris, «ImmutableServer», martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
