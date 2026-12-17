---
title: GitOps
slug: gitops
category: devops
kind: pattern
summary: Guarda en Git el estado deseado declarativo de un sistema y deja que agentes de software lo extraigan de forma continua y reconcilien el sistema en ejecución para que coincida.
aliases:
  - Operaciones mediante pull request
  - GitOps
  - Operations by Pull Request
tags:
  - devops
  - deployment
  - kubernetes
  - automation
related:
  - infraestructura-como-código
  - políticas-como-código
  - infraestructura-inmutable
  - compila-una-vez-despliega-muchas
  - pipeline-de-despliegue
  - despliegue-continuo
  - pista-de-auditoría
  - desarrollo-basado-en-el-tronco
---
# GitOps

## Resumen

GitOps es un modelo de operación en el que un repositorio de Git guarda el estado deseado completo y declarativo de un sistema, y unos agentes que se ejecutan dentro del entorno de destino extraen ese estado de forma continua y reconcilian el sistema en vivo hacia él. Cambias producción fusionando un commit, y reviertes revirtiendo uno. Cualquier diferencia entre Git y la realidad se detecta y, de forma predeterminada, se corrige.

## También conocido como

Operaciones mediante pull request (Operations by Pull Request), la frase que usó Weaveworks al presentar el término en 2017. Las herramientas a veces describen el mecanismo como «despliegue basado en extraer» (pull-based deployment) o «reconciliación continua».

## Intención

Hacer de Git la única fuente de verdad sobre lo que debería estar en ejecución, hacer que cada cambio sea revisable y reversible, y mantener el sistema en ejecución convergiendo automáticamente hacia esa verdad, sin darles a los pipelines de despliegue acceso de escritura directo a producción.

## Problema

Un equipo de plataforma opera una docena de clústeres de [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes). Los equipos de aplicación despliegan mediante un pipeline de CI que ejecuta `kubectl apply` al final de cada build. Por lo tanto, el pipeline tiene credenciales de administrador de cada clúster, guardadas en el sistema de CI. Un ingeniero que depuraba un incidente redujo a mano la escala de un deployment y se le olvidó volver a subirla. Otra persona parcheó un ConfigMap directamente para probar una corrección. Una tercera ejecutó un pipeline desde una rama de funcionalidad «solo para probar» contra staging.

Una semana después, nadie puede decir con confianza qué se está ejecutando en producción ni por qué. Los logs del pipeline muestran lo que se aplicó, pero no lo que ha cambiado desde entonces. Comparar los manifiestos del repositorio con el clúster muestra docenas de diferencias, algunas intencionales y otras accidentales. Cuando hay que reconstruir un clúster después de una actualización fallida, el equipo se da cuenta de que el repositorio no es una descripción fiable de él.

Hay dos problemas enredados. La fuente de verdad es ambigua, porque el repositorio, la historia del pipeline y el clúster no coinciden. Y el despliegue se basa en empujar, así que nada nota cuando el sistema deriva después del empujón.

## Contexto y fuerzas

- **Las plataformas declarativas invitan a un flujo de trabajo declarativo.** Los orquestadores como Kubernetes ya reconcilian los recursos hacia una especificación declarada; a las declaraciones solo les falta un hogar con autoridad.
- **Git ya da revisión, historia y autoría.** Los pull requests, los commits firmados y la protección de ramas son herramientas maduras para controlar los cambios.
- **Las credenciales en CI son una gran superficie de ataque.** Un pipeline que puede empujar a cada clúster es un pipeline que, si se compromete, puede destruir cada clúster.
- **La deriva ocurre.** Las personas y otras herramientas cambian los sistemas en vivo; un empujón de una sola vez nunca lo nota.
- **Revertir debe ser rápido y obvio.** En un incidente, la gente necesita una sola forma bien entendida de volver atrás.
- **No todo pertenece a Git.** Los secretos, los valores generados y los datos de tiempo de ejecución necesitan una gestión aparte.

## Solución

Describe todo el estado deseado de forma declarativa y guárdalo en Git. Ejecuta un agente (a menudo llamado operador o controlador) dentro o al lado de cada entorno de destino. El agente extrae el estado deseado desde Git, observa el estado real, calcula la diferencia y aplica cambios hasta que lo real coincide con lo deseado. Repite esto con cada commit nuevo y con un temporizador, así que los cambios manuales se revierten o al menos se notifican.

El proyecto OpenGitOps, bajo la Cloud Native Computing Foundation, condensa esto en cuatro principios: el estado deseado es **declarativo**; está **versionado y es inmutable**, con historia completa; agentes de software lo **extraen automáticamente**; y se **reconcilia de forma continua**, con agentes que observan el estado real y aplican el estado deseado.

El papel del pipeline de CI se encoge. Construye y prueba los artefactos, y después propone un cambio al repositorio de configuración, por lo general actualizando un digest de imagen. Fusionar ese cambio es el despliegue. El pipeline nunca toca el clúster.

Los participantes son:

- **Repositorio de configuración**: repositorio de Git que guarda manifiestos, valores de Helm, overlays de Kustomize u otras declaraciones, por lo general un directorio por entorno.
- **Agente de reconciliación**: se ejecuta en el entorno, extrae el estado deseado, calcula las diferencias, aplica e informa del estado. Argo CD y Flux son ejemplos comunes.
- **Sistema de destino**: el clúster o la plataforma que expone el estado actual y acepta actualizaciones declarativas.
- **Pipeline de CI**: construye y publica artefactos y abre pull requests para actualizar el repositorio de configuración.
- **Revisión y políticas**: personas y verificaciones automatizadas, como las [Políticas como código](../políticas-como-código/), que aprueban los cambios antes de fusionarlos.

## Estructura

```mermaid
flowchart LR
    Dev[Engineer] -->|pull request| Config[(Config repo in Git)]
    CI[CI pipeline] -->|PR: bump image digest| Config
    CI --> Registry[(Artifact registry)]
    subgraph Cluster[Target environment]
        Agent[Reconciliation agent] -->|apply diff| Live[Running resources]
        Live -->|actual state| Agent
    end
    Agent -->|pull desired state| Config
    Live -->|pull images| Registry
    Agent -->|sync status| Config
```

Fíjate en la dirección de las flechas que entran al clúster: nada de fuera empuja hacia dentro. El agente extrae desde Git y el runtime extrae las imágenes desde el registro. CI escribe solo en Git y en el registro. Esa inversión es el argumento de seguridad de GitOps: las credenciales para cambiar producción viven dentro de producción, en manos de un agente cuya única instrucción es «coincide con este commit».

## Ejemplo

El siguiente TypeScript es un agente de reconciliación deliberadamente pequeño, para mostrar el mecanismo que herramientas como Argo CD y Flux implementan con mucha más profundidad. Se ejecuta en un intervalo, resuelve el último commit de la rama del entorno, compara los recursos deseados y los vivos por hash de contenido, aplica las diferencias, poda los recursos que se quitaron de Git e informa de la deriva.

```typescript
import { createHash } from "node:crypto";

export interface Resource {
  kind: string;
  name: string;
  spec: Record<string, unknown>;
}

export interface DesiredStateSource {
  headCommit(branch: string): Promise<string>;
  resourcesAt(commit: string, path: string): Promise<Resource[]>;
}

export interface Cluster {
  list(managedBy: string): Promise<Resource[]>;
  apply(resource: Resource, managedBy: string): Promise<void>;
  remove(resource: Resource): Promise<void>;
}

export interface SyncReport {
  commit: string;
  applied: string[];
  pruned: string[];
  driftCorrected: string[];
  inSync: boolean;
}

const keyOf = (r: Resource) => `${r.kind}/${r.name}`;

// Stable hash: sort keys so field order in YAML does not count as drift.
function digest(spec: unknown): string {
  const canonical = JSON.stringify(spec, (_k, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)))
      : v,
  );
  return createHash("sha256").update(canonical).digest("hex");
}

export class Reconciler {
  private lastSyncedCommit?: string;

  constructor(
    private readonly source: DesiredStateSource,
    private readonly cluster: Cluster,
    private readonly opts: { branch: string; path: string; appName: string; prune: boolean },
  ) {}

  async reconcile(): Promise<SyncReport> {
    const commit = await this.source.headCommit(this.opts.branch);
    const desired = new Map((await this.source.resourcesAt(commit, this.opts.path)).map((r) => [keyOf(r), r]));
    const live = new Map((await this.cluster.list(this.opts.appName)).map((r) => [keyOf(r), r]));

    const applied: string[] = [];
    const driftCorrected: string[] = [];
    for (const [key, want] of desired) {
      const have = live.get(key);
      if (have && digest(have.spec) === digest(want.spec)) continue;
      await this.cluster.apply(want, this.opts.appName);
      // A difference with no new commit means someone changed the live system.
      (have && commit === this.lastSyncedCommit ? driftCorrected : applied).push(key);
    }

    const pruned: string[] = [];
    if (this.opts.prune) {
      for (const [key, have] of live) {
        if (!desired.has(key)) {
          await this.cluster.remove(have);
          pruned.push(key);
        }
      }
    }

    this.lastSyncedCommit = commit;
    return { commit, applied, pruned, driftCorrected, inSync: true };
  }
}
```

El agente se ejecuta dentro del clúster con credenciales limitadas a su propio namespace. CI nunca las ve.

```typescript
const reconciler = new Reconciler(gitSource, inClusterApi, {
  branch: "main",
  path: "environments/production/checkout",
  appName: "checkout",
  prune: true,
});

async function loop(): Promise<never> {
  for (;;) {
    try {
      const report = await reconciler.reconcile();
      if (report.driftCorrected.length > 0) {
        await alert(`checkout: reverted manual changes to ${report.driftCorrected.join(", ")}`);
      }
      console.info(JSON.stringify({ event: "gitops.sync", ...report }));
    } catch (error) {
      console.error(JSON.stringify({ event: "gitops.sync_failed", error: String(error) }));
    }
    await new Promise((resolve) => setTimeout(resolve, 60_000));
  }
}

void loop();

declare const gitSource: DesiredStateSource;
declare const inClusterApi: Cluster;
declare function alert(message: string): Promise<void>;
```

Ahora una entrega tiene este aspecto: CI construye `checkout` y empuja la imagen, después abre un pull request que cambia `environments/staging/checkout/deployment.yaml` al nuevo digest de la imagen. Después de la revisión y la fusión, el agente de staging lo aplica en menos de un minuto. Promover a producción es un segundo pull request que copia el mismo digest al directorio de producción. Una reversión es `git revert`.

## Cuándo usarlo

- Tu plataforma acepta configuración declarativa e informa del estado actual, como lo hacen Kubernetes y la mayoría de los planos de control de la nube.
- Quieres un registro único, revisable y reversible de lo que se ejecuta en cada entorno.
- Gestionas muchos clústeres o entornos y necesitas que converjan sin pipelines por destino.
- Quieres quitar las credenciales de producción de los sistemas de CI.
- La deriva por cambios manuales ha causado incidentes y quieres que se detecte y se corrija automáticamente.

## Cuándo no usarlo

- Cuando el sistema de destino es solo imperativo, sin forma de leer el estado actual ni de aplicar de forma declarativa; vas a terminar escribiendo una capa de traducción frágil.
- Para los cambios que se deben calcular en tiempo de ejecución o que cambian constantemente (el número de réplicas del escalador automático, las contraseñas generadas). Excluye esos campos de la reconciliación o gestiónalos en otro sitio.
- Para las migraciones de esquema de base de datos y otras operaciones ordenadas y de un solo sentido. Los bucles de reconciliación suponen cambios idempotentes y convergentes; las migraciones necesitan una herramienta secuenciada, a menudo con [Expandir y contraer](../expandir-y-contraer/).
- Cuando tu equipo todavía no puede mantener sano Git: las ramas de larga vida, las fusiones sin revisión y los secretos en la historia socavan todo el modelo.
- Para un solo servicio pequeño en un host, donde el agente y la organización del repositorio cuestan más de lo que ahorran.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La historia de Git es un registro completo y atribuible de cada cambio | El estado deseado en Git vale solo tanto como el proceso de revisión que lo rodea |
| Revertir es `git revert` | Los secretos necesitan maquinaria extra (secretos sellados o externos) |
| La deriva se detecta y se corrige de forma continua | La corrección automática puede pelearse con cambios de emergencia legítimos |
| CI ya no necesita credenciales de producción | La estructura del repositorio entre muchos entornos se vuelve compleja |
| El mismo mecanismo gestiona cualquier número de clústeres | La retroalimentación es asíncrona; «fusionado» no es lo mismo que «sano» |

La tensión central está entre el control y la inmediatez. GitOps insiste en que cada cambio pase por Git, lo que te da revisión, historia y convergencia, pero hace más lenta a la persona ingeniera que quiere cambiar un valor ahora mismo durante un incidente. La mayoría de los equipos lo resuelven permitiendo un camino de emergencia documentado: pausar la reconciliación de una aplicación, hacer el cambio de emergencia, después hacer commit en Git y reanudar. Si el camino de emergencia se convierte en rutina, vuelves a una fuente de verdad ambigua.

## Notas de implementación

- **Separa el código de la aplicación de la configuración.** Un repositorio de configuración dedicado, o un directorio claramente separado, mantiene legible la historia de los despliegues y te permite dar permisos distintos.
- **Fija por digest.** Referencia las imágenes de contenedor por un digest inmutable, no por una etiqueta mutable como `latest`, para que el commit determine por completo lo que se ejecuta. Esto encaja de forma natural con [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/).
- **Promueve mediante pull request.** Modela los entornos como directorios u overlays y promueve copiando una versión de uno al siguiente. Evita las ramas por entorno de larga vida, que se alejan entre sí; el [Desarrollo basado en el tronco](../desarrollo-basado-en-el-tronco/) también se aplica a la configuración.
- **Gestiona los secretos por separado.** Guarda secretos cifrados en Git o referencia un almacén externo; consulta [Gestión de secretos](../gestión-de-secretos/).
- **Informa de la salud, no solo de la sincronización.** Un recurso puede coincidir con Git y aun así estar en un bucle de caídas. Los buenos agentes informan de tanto el estado de sincronización como la salud.
- **Ignora los campos que son de otros.** Los escaladores automáticos, los admission webhooks y los controladores también escriben campos; configura el agente para ignorarlos, o va a oscilar.
- **Verifica antes de fusionar.** Ejecuta la validación de esquemas, las verificaciones de políticas y un diff renderizado en los pull requests, porque fusionar es desplegar.
- **Sabe dónde se ubica GitOps.** La [Infraestructura como código](../infraestructura-como-código/) es la idea más amplia de definir la infraestructura en código; GitOps es un modelo de operación para ella, definido por Git como fuente de verdad y por la reconciliación continua basada en extraer. Un pipeline que ejecuta `terraform apply` al fusionar es IaC con un flujo de trabajo de Git, pero sin reconciliación continua no cumple los principios de OpenGitOps.

## Usos conocidos

- Argo CD, un proyecto graduado de la CNCF, reconcilia aplicaciones de Kubernetes desde Git y muestra el estado de sincronización y de salud.
- Flux, también un proyecto graduado de la CNCF, ofrece controladores de GitOps para Kubernetes y se originó en Weaveworks.
- Weaveworks acuñó el término en 2017, al describir cómo operaba su propio servicio basado en Kubernetes.
- Los controladores de Kubernetes mismos siguen el mismo bucle de observar, comparar y actuar al nivel de recursos individuales.

## Patrones relacionados

- [Infraestructura como código](../infraestructura-como-código/): la base; GitOps añade Git como autoridad y la reconciliación continua basada en extraer.
- [Políticas como código](../políticas-como-código/): verificaciones automatizadas en los pull requests y controles de admisión que mantienen los cambios malos fuera de Git y fuera del clúster.
- [Infraestructura inmutable](../infraestructura-inmutable/): GitOps declara qué artefacto inmutable debería ejecutarse; la plataforma reemplaza, no edita.
- [Compila una vez, despliega muchas](../compila-una-vez-despliega-muchas/): la promoción mediante pull request mueve un digest de artefacto a través de los entornos.
- [Pipeline de despliegue](../pipeline-de-despliegue/): en GitOps el pipeline termina en un commit en lugar de en un comando de despliegue.
- [Despliegue continuo](../despliegue-continuo/): GitOps es una forma de automatizar el último paso.
- [Pista de auditoría](../pista-de-auditoría/): la historia de Git da una para los cambios operativos.

## Referencias y lecturas adicionales

- OpenGitOps, «GitOps Principles v1.0.0», Cloud Native Computing Foundation. <https://opengitops.dev/>
- Alexis Richardson, «GitOps: Operations by Pull Request», blog de Weaveworks, 2017. La entrada que presentó el término.
- Billy Yuen, Alexander Matyushentsev, Todd Ekenstam y Jesse Suen, *GitOps and Kubernetes: Continuous Deployment with Argo CD, Jenkins X, and Flux*, Manning, 2021. <https://www.manning.com/books/gitops-and-kubernetes>
- Documentación de Argo CD. <https://argo-cd.readthedocs.io/en/stable/>
- Documentación de Flux. <https://fluxcd.io/>
- Documentación de Kubernetes, «Controllers». <https://kubernetes.io/docs/concepts/architecture/controller/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020.
- Wikipedia, «GitOps». <https://en.wikipedia.org/wiki/GitOps>
