---
title: Entrega continua
slug: entrega-continua
category: devops
kind: pattern
summary: Mantén el software en un estado listo para entregarse en todo momento, para que poner cualquier build bueno en producción sea una decisión de negocio de bajo riesgo y de un solo botón.
aliases:
  - Continuous Delivery
  - CD
tags:
  - devops
  - release-engineering
  - automation
  - deployment
related:
  - integración-continua
  - pipeline-de-despliegue
  - despliegue-continuo
  - compila-una-vez-despliega-muchas
  - interruptor-de-funcionalidades
  - despliegue-azul-verde
  - expandir-y-contraer
  - infraestructura-como-código
---
# Entrega continua

## Resumen

La entrega continua (CD, por sus siglas en inglés) es la disciplina de construir el software para que pueda entregarse a producción en cualquier momento. Cada cambio que pasa un [Pipeline de despliegue](../pipeline-de-despliegue/) automatizado produce un candidato a entrega que se sabe desplegable, y entregarlo es un paso rutinario de un solo botón. Si se entrega y cuándo pasa a ser una decisión de negocio, no un proyecto técnico.

## También conocido como

CD. La abreviatura es ambigua, porque el [Despliegue continuo](../despliegue-continuo/) también la usa. En este catálogo, CD significa entrega continua.

## Intención

Hacer aburridas las entregas. Quitar el trabajo manual, propenso a errores y lleno de ceremonia que hay entre «el código está listo» y «las personas usuarias lo tienen», para que puedas entregar lotes pequeños con frecuencia, recuperarte rápido cuando algo sale mal y obtener retroalimentación real de producción mucho antes de terminar una inversión grande.

## Problema

Piensa en una empresa que vende suscripciones mediante una aplicación web. Las personas desarrolladoras practican la [Integración continua](../integración-continua/), así que la línea principal compila y sus pruebas unitarias pasan muchas veces al día. Entregar, en cambio, es otro mundo. Cada seis semanas una persona encargada de entregas corta una rama, congela el código y le pasa un build a un equipo de QA, que dedica dos semanas a pruebas de regresión manuales. Operaciones recibe un runbook de 40 pasos, una lista de scripts SQL para ejecutar a mano y un archivo de configuración de producción que difiere del de staging de formas que nadie recuerda del todo.

La noche de la entrega empieza a las 22:00. El paso 23 falla porque se renombró una clave de configuración. Se llama a una persona desarrolladora, que parchea el archivo en el servidor, y la entrega sale a duras penas a las 3:00. Dos días después, en facturación aparece un bug de un cambio hecho cinco semanas antes. Encontrarlo significa escarbar seis semanas de commits, y la corrección tiene que esperar al siguiente tren de entregas o pasar por un estresante proceso de hotfix de emergencia.

El negocio paga dos veces: las funcionalidades se quedan terminadas pero sin usarse durante semanas, y cada entrega es arriesgada justamente porque es grande y poco frecuente. El dolor anima a hacer todavía menos entregas, lo que hace cada una más grande y más arriesgada.

## Contexto y fuerzas

- **El riesgo crece con el tamaño del lote.** Una entrega que contiene 400 cambios tiene muchas más formas de fallar, y es mucho más difícil de diagnosticar, que una que contiene cuatro.
- **Los pasos manuales no son fiables.** La gente se salta pasos, escribe mal los comandos y depende de conocimiento no documentado, sobre todo a las 3:00.
- **El negocio quiere controlar el momento.** Los lanzamientos de marketing, las fechas límite regulatorias y los compromisos con los clientes no siempre coinciden con cuándo está listo el código.
- **Los entornos se desvían.** Un staging configurado de forma distinta a producción no puede demostrar mucho sobre producción.
- **La confianza necesita evidencia.** «Funcionaba en mi máquina» no justifica una entrega; las verificaciones automatizadas y repetibles sí.
- **No todo se termina a la vez.** El código de las funcionalidades sin terminar debe convivir con el código listo para entregarse.
- **Algunos cambios son difíciles de deshacer**, como los cambios de esquema de la base de datos y las migraciones de datos.

## Solución

Trata cada commit a la línea principal como una entrega en potencia, y construye un sistema que demuestre o refute ese potencial de forma automática. El libro de Humble y Farley describe los principios, que en la práctica se reducen a estos compromisos:

- **Automatiza el camino a producción.** El build, las pruebas, el aprovisionamiento, la configuración, la migración de la base de datos y el despliegue están todos en scripts y son repetibles (el [despliegue de software](https://en.wikipedia.org/wiki/Software_deployment) es código, no un documento).
- **Compila los binarios una sola vez** y promueve el mismo artefacto por todos los entornos ([Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/)).
- **Usa un pipeline de despliegue** que ejecute verificaciones cada vez más caras, para que un candidato se gane la confianza o se rechace con una razón clara.
- **Mantén parecidos los entornos** definiéndolos con [Infraestructura como código](../infraestructura-como-código/).
- **Despliega a cada entorno de la misma forma**, para que el despliegue a producción se haya ensayado docenas de veces antes de que ocurra.
- **Separa desplegar de entregar.** Las funcionalidades sin terminar o arriesgadas salen apagadas detrás de un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) y se encienden por separado.
- **Haz compatibles hacia atrás los cambios de la base de datos** con [Expandir y contraer](../expandir-y-contraer/), para que la versión antigua y la nueva de la aplicación puedan ejecutarse contra el mismo esquema y la reversión siga siendo posible.
- **Detén la línea** cuando el pipeline falla. Un pipeline en rojo significa que el software no está listo para entregarse, y esa es la máxima prioridad del equipo.

Los participantes son:

- **Candidato a entrega**: un artefacto inmutable y versionado, construido a partir de un commit de la línea principal.
- **Pipeline de despliegue**: las etapas automatizadas que reúnen evidencia sobre el candidato.
- **Entornos**: pruebas, staging y producción, todos definidos como código y desplegados con el mismo mecanismo.
- **Decisión de entrega**: la persona o la política que elige qué candidato en verde sale en vivo y cuándo.
- **Mecanismo de despliegue**: un solo script o herramienta, el mismo para cada entorno, a menudo con una estrategia sin tiempo fuera de servicio como el [Despliegue azul-verde](../despliegue-azul-verde/).

## Estructura

```mermaid
flowchart LR
    Commit[Commit to mainline] --> Build[Build artifact once]
    Build --> Tests[Automated test stages]
    Tests -->|fail| Fix[Stop the line, fix]
    Tests -->|pass| Candidate[Releasable candidate]
    Candidate --> Staging[Deploy to staging]
    Staging --> Decision{Business decides to release?}
    Decision -->|yes, push button| Prod[Deploy to production]
    Decision -->|not yet| Wait[Candidate waits, still releasable]
```

Un commit produce un artefacto. El pipeline lo somete a verificaciones automatizadas cada vez más caras. Un fallo detiene la línea, y el equipo lo corrige antes de hacer cualquier otra cosa. Un candidato que pasa todo está listo para entregarse: puede ir a producción con solo pulsar un botón, usando el mismo mecanismo que ya lo desplegó a staging. El paso final es una decisión, no un proyecto. La diferencia con el [Despliegue continuo](../despliegue-continuo/) es exactamente ese rombo: en la entrega continua una persona o una regla de negocio elige cuándo entregar; en el despliegue continuo cada candidato que pasa sale en vivo de forma automática.

## Ejemplo

El corazón de la entrega continua es que entregar es barato y seguro. Este comando de entrega en TypeScript es lo que ejecuta el «botón» para un servicio de facturación de suscripciones. Se niega a entregar cualquier cosa que no se lo haya ganado, comprueba la evidencia que registró el pipeline, verifica que las migraciones de base de datos pendientes sean compatibles hacia atrás y después despliega exactamente el artefacto que pasó, por su digest de contenido.

```typescript
// tools/release.ts
type StageName = "commit" | "acceptance" | "performance" | "security-scan" | "staging-smoke";

interface StageResult {
  stage: StageName;
  status: "passed" | "failed";
  finishedAt: string;
}

interface ReleaseCandidate {
  version: string;        // for example "2026.12.11-482"
  gitSha: string;
  imageDigest: string;    // sha256:..., the immutable artifact the pipeline tested
  stages: StageResult[];
  migrations: { id: string; compatibility: "expand" | "contract" | "breaking" }[];
}

interface CandidateStore {
  get(version: string): Promise<ReleaseCandidate | undefined>;
  currentProductionVersion(): Promise<string>;
}

interface Deployer {
  deploy(environment: "production", imageDigest: string, version: string): Promise<void>;
}

const REQUIRED_STAGES: StageName[] = ["commit", "acceptance", "performance", "security-scan", "staging-smoke"];

export class ReleaseRefused extends Error {
  constructor(public readonly reasons: string[]) {
    super(`Release refused:\n - ${reasons.join("\n - ")}`);
    this.name = "ReleaseRefused";
  }
}

export function releaseBlockers(candidate: ReleaseCandidate): string[] {
  const reasons: string[] = [];
  for (const stage of REQUIRED_STAGES) {
    const result = candidate.stages.find((s) => s.stage === stage);
    if (!result) reasons.push(`stage "${stage}" has not run`);
    else if (result.status !== "passed") reasons.push(`stage "${stage}" failed`);
  }
  for (const migration of candidate.migrations) {
    if (migration.compatibility === "breaking") {
      reasons.push(`migration ${migration.id} breaks the running version; split it into expand and contract`);
    }
  }
  return reasons;
}

export async function release(
  version: string,
  store: CandidateStore,
  deployer: Deployer,
  requestedBy: string,
): Promise<void> {
  const candidate = await store.get(version);
  if (!candidate) throw new ReleaseRefused([`no release candidate named ${version}`]);

  const blockers = releaseBlockers(candidate);
  if (blockers.length > 0) throw new ReleaseRefused(blockers);

  const previous = await store.currentProductionVersion();
  console.log(`${requestedBy} is releasing ${version} (${candidate.gitSha.slice(0, 8)}), replacing ${previous}`);

  // Same deploy mechanism as staging, same artifact digest that was tested.
  await deployer.deploy("production", candidate.imageDigest, candidate.version);
  console.log(`Released ${version}. To roll back: npm run release -- ${previous}`);
}
```

Así se usa. La responsable de producto decidió que el nuevo plan de facturación anual se lanza el lunes. El código salió apagado hace semanas, así que la entrega del lunes es un cambio de interruptor. La entrega de hoy es solo el pequeño lote de correcciones de esta semana, elegido del candidato en verde más reciente:

```typescript
// tools/release-cli.ts
import { release, ReleaseRefused } from "./release.js";
import { httpCandidateStore, kubernetesDeployer } from "./adapters.js";

const [version] = process.argv.slice(2);
if (!version) {
  console.error("usage: npm run release -- <version>");
  process.exit(2);
}

try {
  await release(version, httpCandidateStore(), kubernetesDeployer(), process.env.USER ?? "unknown");
} catch (error) {
  if (error instanceof ReleaseRefused) {
    console.error(error.message);
    process.exit(1);
  }
  throw error;
}
```

Revertir es el mismo comando con la versión anterior, lo que solo funciona porque las migraciones eran compatibles hacia atrás y el artefacto antiguo sigue guardado por su digest. Fíjate en lo que no está: ningún runbook, ningún SQL manual, ningún build específico de un entorno.

## Cuándo usarlo

- Operas un servicio o un producto cuyas personas usuarias se benefician de mejoras pequeñas y frecuentes, y hoy las entregas son lentas, arriesgadas o estresantes.
- El negocio quiere elegir el momento de las entregas (fechas de lanzamiento, compromisos con clientes, pasos de aprobación regulados) sin esperar cada vez a un proyecto de ingeniería.
- Ya practicas la [Integración continua](../integración-continua/) y quieres que el resto del camino a producción sea tan fiable como el build.
- Entornos regulados que exigen una aprobación antes de entregar. La entrega continua conserva la aprobación humana y hace que todo lo que la rodea sea automatizado, auditable y repetible.
- Quieres una recuperación rápida: el mismo mecanismo que entrega puede revertir o avanzar en minutos.

## Cuándo no usarlo

- Todavía no integras de forma continua. Sin una línea principal que esté en verde la mayor parte del tiempo, no hay candidatos listos para entregarse; empieza con la CI.
- Software cuya entrega la gobierna un ritmo externo en el que no puedes influir, como el firmware que se graba en el hardware en una fábrica. Aun así, las prácticas internas (automatización, un solo artefacto, un pipeline) ayudan, pero «entregar en cualquier momento» no es el objetivo.
- Scripts de un solo uso, código de investigación o prototipos de vida corta, donde construir un pipeline cuesta más de lo que va a ahorrar jamás.
- Cuando necesitas que cada cambio que pasa llegue a producción de forma automática y tienes la monitorización para sostenerlo. Ese es el [Despliegue continuo](../despliegue-continuo/), un paso más allá.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los lotes pequeños hacen cada entrega de menor riesgo y más fácil de diagnosticar | Gran inversión inicial en automatización, pruebas y entornos |
| Las entregas pasan a ser rutina, no eventos de toda la noche | Requiere cambios de arquitectura: migraciones compatibles hacia atrás, interruptores, configuración como código |
| El negocio controla el momento, independientemente del trabajo de ingeniería | Los pasos de aprobación manual pueden volver a ser cuellos de botella si se acumulan los candidatos |
| Retroalimentación rápida de personas usuarias reales sobre cambios pequeños | Los interruptores y las versiones paralelas del esquema añaden complejidad temporal |
| La reversión y el avance están ensayados y son rápidos | Las pruebas automatizadas débiles hacen que «listo para entregarse» no signifique nada |
| Mejor rendimiento de entrega, según la investigación de DORA | El cambio cultural entre desarrollo, QA y operaciones suele ser la parte más difícil |

La tensión central está entre la velocidad y la confianza. Los procesos de entrega tradicionales compran confianza yendo más lento: congelamientos, ciclos largos de pruebas manuales y entregas grandes y coordinadas. La entrega continua sostiene que eso está al revés, porque los lotes grandes que produce son la principal fuente de riesgo. En cambio, compra confianza mediante la automatización y la repetición, para que el despliegue a producción sea la centésima ejecución de un procedimiento bien probado. El precio es la inversión de ingeniería para llegar ahí, y la disciplina continua de mantener el pipeline en verde.

## Notas de implementación

- **Empieza por el cuello de botella.** Mapea el camino actual del commit a producción, mide cuánto tarda cada paso y automatiza primero el paso más lento o más propenso a errores.
- **Haz del pipeline el único camino a producción.** Si la gente puede desplegar a mano por fuera de él en una emergencia, lo va a hacer, y el pipeline dejará de decir la verdad. Mejor haz que el camino de emergencia pase más rápido por el pipeline.
- **Registra la evidencia por artefacto.** Guarda qué etapas pasó cada candidato, indexado por su digest. Así las entregas y las auditorías leen hechos en lugar de opiniones.
- **Desacopla el despliegue de la entrega.** Desplegar el código apagado y encenderlo con un interruptor te permite lanzar funcionalidades en una fecha de lanzamiento sin un despliegue en esa fecha.
- **Mantén la base de datos al mismo paso.** Los cambios de esquema siguen el patrón de expandir, migrar y contraer a lo largo de varias entregas. Nunca entregues una migración que la versión que se está ejecutando no pueda tolerar.
- **Vigila la cola.** Si los candidatos en verde esperan días por una aprobación, el tamaño del lote vuelve a crecer. Mide el tiempo de entrega del commit a producción.
- **Usa las métricas de DORA** (frecuencia de despliegue, tiempo de entrega de los cambios, tasa de fallos de los cambios y tiempo para restaurar el servicio) para saber si las cosas están mejorando.

## Usos conocidos

- Jez Humble y David Farley nombraron y codificaron la práctica en su libro de 2010, a partir del trabajo en ThoughtWorks.
- Etsy, Flickr y muchas otras empresas web describieron públicamente cómo pasaron de entregas poco frecuentes a muchos despliegues al día entre 2009 y 2011.
- Facebook describió su paso de entregas web semanales a entregas casi continuas en «Rapid release at massive scale» (2017).
- *Software Engineering at Google* le dedica un capítulo a la entrega continua, incluido su uso de indicadores y despliegues progresivos.
- Herramientas como Spinnaker, Argo CD, GitLab CI/CD, GitHub Actions y Azure Pipelines ofrecen piezas para construir pipelines de entrega continua.

## Patrones relacionados

- [Integración continua](../integración-continua/): el requisito previo; la entrega continua la extiende de «el build funciona» a «el software está listo para entregarse».
- [Pipeline de despliegue](../pipeline-de-despliegue/): el mecanismo central que convierte los commits en candidatos a entrega comprobados.
- [Despliegue continuo](../despliegue-continuo/): quita la decisión manual de entrega para que cada cambio que pasa salga en vivo.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): garantiza que lo que probaste es lo que entregas.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): separa desplegar el código de entregar las funcionalidades.
- [Despliegue azul-verde](../despliegue-azul-verde/): una técnica de entrega y reversión sin tiempo fuera de servicio.
- [Expandir y contraer](../expandir-y-contraer/): mantiene compatibles los cambios de esquema entre entregas.
- [Infraestructura como código](../infraestructura-como-código/): mantiene los entornos reproducibles y parecidos.

## Referencias y lecturas adicionales

- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Jez Humble, continuousdelivery.com, incluidas las páginas de principios y de patrones. <https://continuousdelivery.com/>
- Martin Fowler, «ContinuousDelivery», martinfowler.com, 2013. <https://martinfowler.com/bliki/ContinuousDelivery.html>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- DORA, «Capabilities: Continuous delivery». <https://dora.dev/capabilities/continuous-delivery/>
- Titus Winters, Tom Manshreck y Hyrum Wright (editores), *Software Engineering at Google*, O'Reilly, 2020, capítulo 24, «Continuous Delivery». <https://abseil.io/resources/swe-book/html/ch24.html>
- Chuck Rossi, «Rapid release at massive scale», Engineering at Meta, 2017. <https://engineering.fb.com/2017/08/31/web/rapid-release-at-massive-scale/>
- Dave Farley, *Modern Software Engineering: Doing What Works to Build Better Software Faster*, Addison-Wesley, 2021.
- Microsoft, «What is Continuous Delivery?», Microsoft Learn. <https://learn.microsoft.com/en-us/devops/deliver/what-is-continuous-delivery>
- Wikipedia, «Continuous delivery». <https://en.wikipedia.org/wiki/Continuous_delivery>
