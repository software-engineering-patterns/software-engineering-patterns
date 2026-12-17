---
title: Consolidación de recursos de cómputo
slug: consolidación-de-recursos-de-cómputo
category: cloud
kind: pattern
summary: Ejecuta varias tareas o componentes en una sola unidad de cómputo cuando sus perfiles de recursos, escalamiento y ciclo de vida encajan, para elevar la utilización y reducir el coste y la carga operativa.
aliases:
  - Consolidación de cargas de trabajo
  - Consolidación de servidores
  - Compute Resource Consolidation
  - Workload consolidation
  - Server consolidation
tags:
  - cost-optimization
  - deployment
  - scalability
  - operations
related:
  - mamparo
  - escalado-automático
  - multitenencia
  - un-solo-servicio-por-host
  - servicio-por-contenedor
  - sidecar
  - arquitectura-sin-servidor
  - consumidores-en-competencia
---
# Consolidación de recursos de cómputo

## Resumen

La consolidación de recursos de cómputo agrupa varias tareas, servicios o funciones en una sola unidad de cómputo (una máquina virtual, un contenedor, un plan de App Service, una function app o un clúster) en lugar de darle a cada una la suya. Consolidas los componentes cuyo uso de recursos, necesidades de escalamiento, tiempo de vida y requisitos de seguridad son compatibles, para que la unidad compartida esté bien utilizada y haya menos cosas que desplegar, parchar y pagar.

## También conocido como

Consolidación de cargas de trabajo (workload consolidation). En la operación de centros de datos, [consolidación de servidores](https://en.wikipedia.org/wiki/Server_consolidation) (server consolidation).

## Intención

Elevar la utilización del cómputo aprovisionado, bajar el coste y reducir la carga de gestión de muchos despliegues pequeños, mientras se mantienen los componentes lo bastante separados en el código para poder volver a dividirlos si sus perfiles divergen.

## Problema

Una empresa de logística opera su back office en una nube pública. A lo largo de tres años, cada nuevo proceso en segundo plano obtuvo su propia máquina virtual, porque era la opción por defecto fácil: un proceso que importa las tablas de tarifas de los transportistas cada noche, uno que concilia facturas cada hora, uno que envía correos de retraso de entregas, uno que reconstruye un índice de búsqueda, uno que purga cotizaciones expiradas y unos quince más. Cada uno se ejecuta en el tamaño de instancia más pequeño que admite la imagen base del equipo. La supervisión muestra que la mayoría promedian entre 3 y 8 por ciento de CPU y unos cuantos cientos de megabytes de memoria.

La factura mensual muestra veinte instancias, cada una con su propio disco, dirección IP pública, agente de supervisión y política de respaldos. Cada una necesita parches del sistema operativo. Cada una tiene su propio pipeline de despliegue. Cuando el equipo de seguridad implanta un agente nuevo, son veinte solicitudes de cambio. El trabajo en sí cabría cómodamente en dos o tres máquinas.

El extremo opuesto es igual de malo: alguien sugiere poner todo, incluida la API de cara a los clientes, en esas máquinas. Entonces la reconstrucción nocturna del índice dejaría sin CPU a la API cada noche a las 2:00, justo cuando los clientes de Asia-Pacífico tienen más actividad.

## Contexto y fuerzas

- **Coste de la capacidad ociosa.** El cómputo en la nube se cobra por lo que aprovisionas, no por lo que usas. Muchas unidades con poca carga desperdician dinero.
- **Carga operativa.** Cada unidad necesita parches, supervisión, despliegue, secretos y configuración de red.
- **Aislamiento.** Los componentes que comparten una unidad comparten sus modos de fallo: una fuga de memoria o un pico de CPU puede dañar a los vecinos (el problema del [vecino ruidoso](https://en.wikipedia.org/wiki/Noisy_neighbor)).
- **Granularidad del escalamiento.** Una unidad consolidada escala como un todo. Si un componente necesita diez instancias y sus vecinos necesitan una, todos obtendrán diez.
- **Acoplamiento del ciclo de vida.** Desplegar o reiniciar la unidad afecta a cada componente que contiene.
- **Fronteras de seguridad.** Los componentes con distintos niveles de confianza o clasificaciones de datos pueden no tener permitido compartir un host o un proceso.
- **Granularidad de la plataforma.** Las plataformas serverless y de contenedores ya empaquetan las cargas de trabajo de forma densa, lo que cambia dónde vale la pena consolidar.

## Solución

Agrupa los componentes por compatibilidad, luego coloca cada grupo en una unidad de cómputo. La guía de Microsoft plantea la decisión en torno a unas cuantas preguntas, que son una buena lista de verificación:

- **Perfil de escalabilidad.** ¿Los componentes escalan con la misma señal y en proporciones parecidas?
- **Tiempo de vida.** ¿Todos son de larga duración, o todos son procesos de vida corta? Un servicio de larga duración y un proceso en ráfagas tienen necesidades de hospedaje distintas.
- **Perfil de recursos.** ¿Están limitados por CPU, por memoria o por E/S, y coinciden sus picos? Los componentes cuyos picos ocurren en momentos distintos se consolidan bien.
- **Cadencia de publicación.** ¿Pueden desplegarse juntos sin frenar a un equipo?
- **Seguridad y cumplimiento.** ¿Pueden compartir una frontera de confianza, reglas de red e identidad?

Los participantes son:

- **Unidad de cómputo**: la frontera de hospedaje que pagas y escalas: una máquina virtual, un contenedor, un pod, una function app, un plan de App Service.
- **Componentes consolidados**: tareas o servicios que ahora comparten la unidad. Siguen siendo módulos separados en el código, con puntos de entrada separados.
- **Proceso host o entorno de ejecución**: arranca los componentes, le da a cada uno su parte de los recursos, aísla los fallos y los apaga limpiamente.
- **Gobierno de recursos**: límites por componente (topes de concurrencia, solicitudes y límites de memoria o CPU) para que un componente no pueda dejar sin recursos a los demás.

La consolidación ocurre en varios niveles. Puedes ejecutar varios procesos o contenedores en una máquina virtual, varios pods en un nodo (lo que Kubernetes hace mediante bin packing), varias funciones en una function app, varias apps web en un plan de App Service o varios tipos de procesos dentro de un proceso worker. Entre más fino el compartir, más alta la densidad y más débil el aislamiento.

## Estructura

```mermaid
flowchart LR
    subgraph Before["Before: one unit per task"]
        VM1["VM: rate import"]
        VM2["VM: invoice reconcile"]
        VM3["VM: delay emails"]
        VM4["VM: quote purge"]
        VM5["VM: public API"]
    end
    subgraph After["After: grouped by profile"]
        subgraph W["Worker unit (batch, I/O-bound)"]
            T1["rate import"]
            T2["invoice reconcile"]
            T3["delay emails"]
            T4["quote purge"]
        end
        API["API unit (latency-sensitive, scales on requests)"]
    end
    Before --> After
```

Cuatro tareas en segundo plano con perfiles parecidos (carga baja y constante, limitadas por E/S, tolerantes al retraso, mismo equipo, mismo nivel de confianza) se mueven a una unidad worker con límites por tarea. La API pública se queda separada porque escala con una señal distinta y es sensible a la latencia. La consolidación es una decisión de agrupamiento, no una decisión de «juntar todo».

## Ejemplo

El lado de la aplicación de la consolidación es un host que ejecuta varios procesos independientes en un solo proceso del sistema. Cada proceso conserva su propio horario, su propio presupuesto de concurrencia y su propia frontera de errores, así que un proceso que falla no tumba a sus vecinos. El segundo listado muestra cómo un equipo podría decidir qué componentes van juntos.

```typescript
interface JobContext {
  signal: AbortSignal;
  log: (message: string) => void;
}

interface ConsolidatedJob {
  name: string;
  intervalMs: number;
  maxConcurrent: number; // the job's share of the unit
  timeoutMs: number;
  run(ctx: JobContext): Promise<void>;
}

class WorkerHost {
  private readonly inFlight = new Map<string, number>();
  private readonly timers: ReturnType<typeof setInterval>[] = [];
  private readonly shutdown = new AbortController();
  private readonly running = new Set<Promise<void>>();

  constructor(private readonly jobs: ConsolidatedJob[]) {}

  start(): void {
    for (const job of this.jobs) {
      this.inFlight.set(job.name, 0);
      this.timers.push(setInterval(() => this.trigger(job), job.intervalMs));
    }
  }

  private trigger(job: ConsolidatedJob): void {
    if (this.shutdown.signal.aborted) return;
    const active = this.inFlight.get(job.name) ?? 0;
    if (active >= job.maxConcurrent) return; // skip this tick rather than pile up

    this.inFlight.set(job.name, active + 1);
    const signal = AbortSignal.any([this.shutdown.signal, AbortSignal.timeout(job.timeoutMs)]);
    const log = (message: string) => console.log(JSON.stringify({ job: job.name, message }));

    const execution = job
      .run({ signal, log })
      .catch((error: unknown) => log(`failed: ${(error as Error).message}`)) // error boundary per job
      .finally(() => {
        this.inFlight.set(job.name, (this.inFlight.get(job.name) ?? 1) - 1);
        this.running.delete(execution);
      });
    this.running.add(execution);
  }

  async stop(): Promise<void> {
    this.timers.forEach(clearInterval);
    this.shutdown.abort();
    await Promise.allSettled([...this.running]);
  }
}

declare function importCarrierRates(signal: AbortSignal): Promise<number>;
declare function reconcileInvoices(signal: AbortSignal): Promise<number>;
declare function sendDelayNotifications(signal: AbortSignal): Promise<number>;

const host = new WorkerHost([
  {
    name: "carrier-rate-import",
    intervalMs: 60 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 20 * 60_000,
    run: async ({ signal, log }) => log(`imported ${await importCarrierRates(signal)} rates`),
  },
  {
    name: "invoice-reconciliation",
    intervalMs: 15 * 60_000,
    maxConcurrent: 1,
    timeoutMs: 10 * 60_000,
    run: async ({ signal, log }) => log(`reconciled ${await reconcileInvoices(signal)} invoices`),
  },
  {
    name: "delay-notifications",
    intervalMs: 60_000,
    maxConcurrent: 2,
    timeoutMs: 50_000,
    run: async ({ signal, log }) => log(`sent ${await sendDelayNotifications(signal)} emails`),
  },
]);

host.start();
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.once(sig, () => void host.stop().then(() => process.exit(0)));
}
```

Vale la pena escribir también como código la decisión de qué consolidar, porque así los criterios se revisan como cualquier otro cambio. Este planificador agrupa los componentes que comparten una zona de seguridad y una señal de escalamiento, luego los empaqueta en unidades con first-fit decreasing, una heurística clásica para el [problema de empaquetado](https://en.wikipedia.org/wiki/Bin_packing_problem).

```typescript
interface ComponentProfile {
  name: string;
  cpuMillicores: number; // sustained peak
  memoryMiB: number;
  scalingSignal: "requests" | "queue-depth" | "schedule";
  securityZone: "public" | "internal" | "restricted";
  latencySensitive: boolean;
}

interface UnitCapacity { cpuMillicores: number; memoryMiB: number; headroom: number }

function planConsolidation(components: ComponentProfile[], capacity: UnitCapacity): string[][] {
  const usableCpu = capacity.cpuMillicores * (1 - capacity.headroom);
  const usableMem = capacity.memoryMiB * (1 - capacity.headroom);
  const groups = new Map<string, ComponentProfile[]>();

  for (const c of components) {
    // Latency-sensitive components get their own group so batch work cannot crowd them.
    const key = c.latencySensitive ? `solo:${c.name}` : `${c.securityZone}/${c.scalingSignal}`;
    groups.set(key, [...(groups.get(key) ?? []), c]);
  }

  const units: string[][] = [];
  for (const members of groups.values()) {
    const bins: { cpu: number; mem: number; names: string[] }[] = [];
    for (const c of [...members].sort((a, b) => b.memoryMiB - a.memoryMiB)) {
      const bin = bins.find((b) => b.cpu + c.cpuMillicores <= usableCpu && b.mem + c.memoryMiB <= usableMem);
      if (bin) {
        bin.cpu += c.cpuMillicores;
        bin.mem += c.memoryMiB;
        bin.names.push(c.name);
      } else {
        bins.push({ cpu: c.cpuMillicores, mem: c.memoryMiB, names: [c.name] });
      }
    }
    units.push(...bins.map((b) => b.names));
  }
  return units;
}

console.log(
  planConsolidation(
    [
      { name: "public-api", cpuMillicores: 1500, memoryMiB: 1024, scalingSignal: "requests", securityZone: "public", latencySensitive: true },
      { name: "carrier-rate-import", cpuMillicores: 300, memoryMiB: 768, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "invoice-reconciliation", cpuMillicores: 200, memoryMiB: 512, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
      { name: "quote-purge", cpuMillicores: 50, memoryMiB: 128, scalingSignal: "schedule", securityZone: "internal", latencySensitive: false },
    ],
    { cpuMillicores: 2000, memoryMiB: 4096, headroom: 0.3 },
  ),
); // [["public-api"], ["carrier-rate-import", "invoice-reconciliation", "quote-purge"]]
```

Del lado de la infraestructura, la misma idea aparece como solicitudes y límites de recursos en los contenedores, que permiten que un planificador como Kubernetes empaquete pods en los nodos; como varias apps compartiendo un plan de App Service; o como varias funciones en una function app. El host de procesos de arriba debería ejecutarse con límites explícitos de memoria y CPU para que la plataforma, no solo tu código, haga cumplir las fronteras.

## Cuándo usarlo

- Operas muchos componentes pequeños y poco usados, cada uno en su propia unidad aprovisionada, y la factura o el rezago de parches lo muestran.
- Varios componentes comparten una señal de escalamiento, un tiempo de vida, una cadencia de publicación y una frontera de confianza.
- Los componentes tienen patrones de carga complementarios, como procesos por lotes nocturnos junto a informes diurnos.
- Tu plataforma cobra por unidad (por máquina virtual, por plan) en lugar de por ejecución.
- Quieres recortar el trabajo operativo repetitivo: menos pipelines, agentes, certificados y reglas de red que gestionar.

## Cuándo no usarlo

- Los componentes tienen necesidades de escalamiento distintas. Consolidarlos te obliga a escalarlos todos según las necesidades del más ocupado.
- Un componente es sensible a la latencia o está de cara a los clientes y sus vecinos tienen ráfagas. Mantenlos separados, con un [Mamparo](../mamparo/).
- Los componentes procesan datos de distintas clasificaciones o necesitan una exposición de red distinta. Las fronteras de cumplimiento normalmente pesan más que el coste.
- Equipos separados publican los componentes en calendarios distintos. Las unidades de despliegue compartidas crean coordinación de publicaciones.
- Ya estás en una plataforma por ejecución, como funciones cobradas por invocación. El proveedor está consolidando por ti; agregar tu propia capa rara vez ayuda.
- Un componente es inestable (fugas de memoria, caídas nativas). Aíslalo hasta que se arregle en lugar de compartir sus fallos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Mayor utilización de lo que pagas | Los vecinos ruidosos compiten por CPU, memoria, disco y red |
| Menos unidades que desplegar, parchar, supervisar y asegurar | Una caída o un reinicio afecta a cada componente de la unidad |
| Menor coste, sobre todo con cobro por unidad | El escalamiento es más grueso; todos los componentes escalan juntos |
| Topología de red más simple y menos certificados e identidades | Mayor radio de impacto ante un compromiso de seguridad |
| Los picos complementarios suavizan la carga general | Es más difícil atribuir el coste y el uso de recursos por componente |
| Se puede deshacer si los componentes se mantienen separados en el código | Acoplamiento de publicaciones entre los equipos que comparten una unidad |

La tensión central es la eficiencia contra el aislamiento. Cada componente que agregas a una unidad eleva la utilización y baja la carga operativa, y cada uno también amplía el conjunto de cosas que pueden fallar juntas. Consolida siguiendo líneas de similitud real (perfil, tiempo de vida, dueño, confianza), conserva un margen generoso para los picos, haz cumplir límites por componente y mantén los componentes compilables por separado para que volver a dividirlos sea un cambio de configuración y no una reescritura.

## Notas de implementación

- **Mide antes de agrupar.** Usa datos reales de utilización a lo largo de al menos un ciclo de negocio completo (una semana, o un cierre de mes) para encontrar picos complementarios.
- **Gobierna los recursos dentro de la unidad.** Usa solicitudes y límites de contenedores, topes de memoria a nivel de proceso y límites de concurrencia por proceso. Sin ellos, la consolidación es una apuesta al buen comportamiento.
- **Conserva las fronteras del código.** Consolida el despliegue, no el código. Cada componente debería conservar su propio módulo, su sección de configuración y su punto de entrada.
- **Instrumenta por componente.** Etiqueta los registros, las métricas y las trazas con el nombre del componente, para que la unidad consolidada no se vuelva una masa opaca.
- **Planea un apagado ordenado.** Un reinicio de la unidad debe detener limpiamente cada componente, como hace `WorkerHost.stop()` con su señal de aborto.
- **Revisa el agrupamiento.** Los perfiles cambian. Un proceso que era diminuto el año pasado puede ser ahora lo bastante grande para merecer su propia unidad. Revisa las decisiones de consolidación como parte de las revisiones de costes.
- **Combina con el escalado automático con cuidado.** Si la unidad escala con la señal de un componente, asegúrate de que los demás puedan ejecutarse de forma segura como varias instancias (por ejemplo, los procesos programados necesitan un [Candado distribuido](../candado-distribuido/) o elección de líder para no ejecutarse dos veces).

## Usos conocidos

- Kubernetes planifica los pods en los nodos según las solicitudes de recursos y admite estrategias de puntuación de bin packing para aumentar la utilización de los nodos.
- Los planes de Azure App Service hospedan varias apps web en el mismo conjunto de instancias, y una app de Azure Functions hospeda varias funciones que escalan juntas.
- El gestor de clústeres Borg de Google, descrito por Verma y sus colegas, ejecuta cargas de trabajo mixtas de producción y por lotes en máquinas compartidas para elevar la utilización.
- La virtualización de centros de datos con hipervisores como VMware ESXi y KVM se adoptó ampliamente para consolidar servidores físicos subutilizados.

## Patrones relacionados

- [Mamparo](../mamparo/): la presión opuesta; separa los componentes para que los fallos queden contenidas. Usa ambos y traza la línea a propósito.
- [Escalado automático](../escalado-automático/): las unidades consolidadas escalan como un todo, lo que restringe qué componentes pueden compartir una.
- [Un solo servicio por host](../un-solo-servicio-por-host/): el estilo de despliegue del que se aleja la consolidación.
- [Servicio por contenedor](../servicio-por-contenedor/): empaqueta cada servicio por separado para que un planificador pueda consolidar contenedores en nodos compartidos.
- [Sidecar](../sidecar/): coloca procesos auxiliares junto a una aplicación; esa es la colocación conjunta por función, mientras que la consolidación es la colocación conjunta por eficiencia.
- [Multitenencia](../multitenencia/): consolidación entre clientes en lugar de entre componentes.
- [Arquitectura sin servidor](../arquitectura-sin-servidor/): le entrega la consolidación al proveedor de la plataforma.
- [Consumidores en competencia](../consumidores-en-competencia/): una carga de trabajo común dentro de las unidades worker consolidadas.

## Referencias y lecturas adicionales

- Microsoft, «Compute Resource Consolidation pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compute-resource-consolidation>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto y Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014.
- Microsoft, «Azure App Service plan overview». <https://learn.microsoft.com/en-us/azure/app-service/overview-hosting-plans>
- Documentación de Kubernetes, «Resource Management for Pods and Containers». <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Documentación de Kubernetes, «Resource Bin Packing». <https://kubernetes.io/docs/concepts/scheduling-eviction/resource-bin-packing/>
- Abhishek Verma, Luis Pedrosa, Madhukar Korupolu, David Oppenheimer, Eric Tune y John Wilkes, «Large-scale cluster management at Google with Borg», EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Luiz André Barroso, Urs Hölzle y Parthasarathy Ranganathan, *The Datacenter as a Computer: Designing Warehouse-Scale Machines*, 3.ª edición, Morgan & Claypool, 2018. <https://doi.org/10.2200/S00874ED3V01Y201809CAC046>
- Wikipedia, «Server consolidation». <https://en.wikipedia.org/wiki/Server_consolidation>
- Wikipedia, «Bin packing problem». <https://en.wikipedia.org/wiki/Bin_packing_problem>
