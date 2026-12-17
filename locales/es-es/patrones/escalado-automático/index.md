---
title: Escalado automático
slug: escalado-automático
category: cloud
kind: pattern
summary: Añade y quita capacidad de cómputo de forma automática en respuesta a la demanda medida o prevista, dentro de los límites que fijes, para que el sistema siga respondiendo sin pagar por capacidad pico ociosa.
aliases:
  - Autoescalado
  - Escalamiento elástico
  - Autoscaling
  - Auto Scaling
  - Elastic Scaling
tags:
  - cloud
  - scalability
  - elasticity
  - cost
  - operations
related:
  - nivelación-de-carga-basada-en-colas
  - descarte-de-carga
  - estrangulamiento
  - estabilidad-estática
  - monitorización-de-extremos-de-salud
  - consolidación-de-recursos-de-cómputo
  - sellos-de-despliegue
  - aplicación-de-doce-factores
---
# Escalado automático

## Resumen

El [escalado automático](https://en.wikipedia.org/wiki/Autoscaling) es un bucle de control que vigila una señal como la utilización de la CPU, la tasa de solicitudes o la profundidad de una cola, la compara con un objetivo y cambia el número (o el tamaño) de las instancias que ejecutan tu carga de trabajo. Bien hecho, mantiene plana la latencia conforme sube la demanda y devuelve la capacidad cuando la demanda baja. Hecho sin cuidado, oscila, reacciona demasiado tarde, escala un cuello de botella que está en otro sitio o infla en silencio la factura.

## También conocido como

Auto Scaling, escalamiento elástico (elastic scaling), elasticidad. El escalado automático horizontal (añadir instancias) también se llama escalar hacia afuera y hacia adentro (scaling out and in); el escalado automático vertical (instancias más grandes) es escalar hacia arriba y hacia abajo (scaling up and down).

## Intención

Ajustar la capacidad aprovisionada a la demanda de forma continua y automática, para que el sistema cumpla sus objetivos de rendimiento al menor coste razonable y sin personas vigilando paneles.

## Problema

Una empresa de entradas opera una flota de workers de procesamiento de pedidos que leen de una cola. La mayor parte del día, 4 workers siguen el ritmo de unos 50 pedidos por segundo. Cuando sale a la venta un concierto popular, la demanda salta a 2000 pedidos por segundo en un minuto y se queda ahí 20 minutos. Luego se desploma.

El equipo primero dimensionó para el pico: 160 workers todo el día. Estuvieron ociosos más del 95 por ciento del tiempo, y la factura lo mostraba. Luego dimensionaron para el promedio y pusieron a una persona ingeniera a escalar a mano antes de las ventas anunciadas. Eso funcionó hasta que una venta se adelantó una hora y nadie avisó; la cola se acumuló hasta 900 000 mensajes, los pedidos tardaron 40 minutos en confirmarse y los clientes compraron entradas duplicados después de refrescar la página.

Lo que necesitan es una capacidad que siga a la demanda en uno o dos minutos, que nunca baje de un piso seguro y que nunca crezca más allá de lo que aguanta la base de datos detrás de los workers.

## Contexto y fuerzas

- **La demanda varía.** Los ciclos diarios, los ciclos semanales, los lanzamientos, las campañas y los incidentes cambian la carga, a veces de forma predecible y a veces no.
- **La capacidad tarda en llegar.** Una máquina virtual nueva puede tardar minutos; un contenedor en un nodo existente, segundos; una función serverless en frío, menos de un segundo más la inicialización. Consulta [arranque en frío](https://en.wikipedia.org/wiki/Cold_start_(computing)).
- **Las métricas van atrasadas.** La utilización se promedia sobre una ventana, y para cuando está alta, las personas usuarias ya están esperando.
- **El sobreaprovisionamiento cuesta dinero; el subaprovisionamiento cuesta personas usuarias.** El equilibrio correcto depende de tus objetivos de nivel de servicio.
- **La oscilación es fácil.** Un bucle que reacciona con demasiada ansia añade capacidad, ve que la utilización baja, la quita y vuelve a empezar.
- **Los límites posteriores no escalan.** Una base de datos, un servidor de licencias o la cuota de una API de terceros topan lo que pueden lograr las instancias extra.
- **Las instancias deben ser desechables.** Escalar hacia adentro mata instancias, así que no deben guardar estado que importe.

## Solución

Ejecuta la carga de trabajo como un pool de instancias idénticas y sin estado detrás de un balanceador de carga o una cola compartida. Elige una métrica que siga la carga que experimenta cada instancia, fija un valor objetivo para ella y deja que un controlador ajuste el número de instancias para mantener la métrica cerca del objetivo. Acota el número con un mínimo (para la disponibilidad y el tráfico base) y un máximo (para el coste y la protección de lo que está río abajo). Escala hacia afuera rápido y hacia adentro despacio. Añade escalado programado o predictivo para la demanda que puedes ver venir.

Participantes:

- **Instancias de la carga de trabajo**: sin estado, arrancan rápido, informan de su disponibilidad y se apagan de forma ordenada.
- **Fuente de métricas**: emite la señal, como CPU, solicitudes por segundo por instancia, rezago de la cola por instancia o una métrica de negocio personalizada.
- **Escalador automático (controlador)**: calcula la capacidad deseada a partir de la métrica, el objetivo, los límites y el historial reciente.
- **Proveedor de capacidad**: crea y destruye las instancias en sí (un grupo de escalamiento en la nube, un orquestador de contenedores, una plataforma serverless).
- **Distribuidor de carga**: un balanceador de carga o una cola que reparte el trabajo entre las instancias que existan.

Políticas comunes:

- **Seguimiento de objetivo**: mantener una métrica en un objetivo, por ejemplo, 60 por ciento de CPU. El valor por defecto habitual.
- **Escalamiento por pasos**: añadir o quitar cantidades fijas cuando se cruzan umbrales.
- **Escalamiento programado**: subir el piso antes de los eventos conocidos.
- **Escalamiento predictivo**: pronosticar la demanda a partir del historial y aprovisionar por adelantado.

## Estructura

```mermaid
flowchart LR
    Users[Clients] --> Q[Queue or load balancer]
    Q --> I1[Instance]
    Q --> I2[Instance]
    Q --> I3[Instance]
    I1 & I2 & I3 -->|metrics| M[Metrics source]
    Q -->|backlog| M
    M --> A[Autoscaler]
    A -->|desired count, within min and max| P[Capacity provider]
    P -->|create or drain instances| Q
```

El escalador automático es un bucle de retroalimentación en el sentido de la [teoría de control](https://en.wikipedia.org/wiki/Control_theory). Lee la métrica, calcula la capacidad deseada y le pide al proveedor de capacidad que converja. Las instancias nuevas se registran con el distribuidor de carga solo después de que pasa su revisión de disponibilidad. Las instancias elegidas para quitarse se drenan primero, terminando el trabajo en vuelo antes de detenerse. El bucle se repite cada 15 a 60 segundos, con reglas de estabilización para que una muestra ruidosa no mueva la flota.

## Ejemplo

La mayoría de los equipos usan un escalador automático de la plataforma en lugar de escribir uno, pero vale la pena ver la lógica porque tú todavía eliges la métrica, el objetivo y los límites. Este controlador en TypeScript dimensiona un pool de workers de cola por el rezago por worker, la métrica que mejor sigue la carga dirigida por colas. Usa la regla proporcional que documenta el Horizontal Pod Autoscaler de Kubernetes (lo deseado es igual a lo actual por lo observado entre el objetivo), escala hacia afuera de inmediato y escala hacia adentro solo hasta la recomendación más alta vista durante una ventana de estabilización.

```typescript
export interface ScalingPolicy {
  minWorkers: number;
  maxWorkers: number;          // set from what the database can sustain, not from the budget alone
  targetBacklogPerWorker: number;
  tolerance: number;           // ignore changes within this ratio, for example 0.1
  maxScaleOutStep: number;     // at most this many new workers per decision
  scaleInWindowMs: number;     // remember recommendations this long before shrinking
}

export interface PoolMetrics {
  readyWorkers: number;
  queueBacklog: number;
}

export class BacklogAutoscaler {
  private recommendations: { at: number; desired: number }[] = [];

  constructor(private readonly policy: ScalingPolicy, private readonly now: () => number = Date.now) {}

  decide(metrics: PoolMetrics): number {
    const { minWorkers, maxWorkers, targetBacklogPerWorker, tolerance, maxScaleOutStep } = this.policy;
    const current = Math.max(metrics.readyWorkers, 1);
    const perWorker = metrics.queueBacklog / current;
    const ratio = perWorker / targetBacklogPerWorker;

    let raw = Math.abs(ratio - 1) <= tolerance ? metrics.readyWorkers : Math.ceil(current * ratio);
    raw = Math.min(raw, metrics.readyWorkers + maxScaleOutStep);
    const desired = clamp(raw, minWorkers, maxWorkers);

    const t = this.now();
    this.recommendations.push({ at: t, desired });
    this.recommendations = this.recommendations.filter((r) => t - r.at <= this.policy.scaleInWindowMs);

    if (desired >= metrics.readyWorkers) return desired;           // scale out (or hold) right away
    return Math.max(...this.recommendations.map((r) => r.desired)); // scale in conservatively
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}
```

El controlador se ejecuta con un temporizador, lee las métricas y le pide a la plataforma un tamaño nuevo. Los errores en el bucle dejan la capacidad donde está; un escalador automático que falla debería fallar de forma estática.

```typescript
export interface WorkerPlatform {
  readyWorkerCount(): Promise<number>;
  setDesiredWorkers(count: number): Promise<void>;
}
export interface QueueStats {
  approximateBacklog(queue: string): Promise<number>;
}

export function startAutoscaling(platform: WorkerPlatform, stats: QueueStats, autoscaler: BacklogAutoscaler, intervalMs = 30_000) {
  let lastDesired: number | undefined;
  const tick = async () => {
    try {
      const [readyWorkers, queueBacklog] = await Promise.all([platform.readyWorkerCount(), stats.approximateBacklog("orders")]);
      const desired = autoscaler.decide({ readyWorkers, queueBacklog });
      if (desired !== lastDesired) {
        console.info(JSON.stringify({ event: "autoscale", readyWorkers, queueBacklog, desired }));
        await platform.setDesiredWorkers(desired);
        lastDesired = desired;
      }
    } catch (error) {
      console.error(JSON.stringify({ event: "autoscale-error", message: String(error) }));
    }
  };
  const handle = setInterval(() => void tick(), intervalMs);
  return () => clearInterval(handle);
}

const autoscaler = new BacklogAutoscaler({
  minWorkers: 4,
  maxWorkers: 120,
  targetBacklogPerWorker: 500,
  tolerance: 0.1,
  maxScaleOutStep: 40,
  scaleInWindowMs: 5 * 60_000,
});
```

Los workers tienen su propia parte del trato: deben detenerse limpiamente cuando se escala hacia adentro. Ante `SIGTERM`, un worker deja de tomar mensajes nuevos, termina o libera el actual y sale antes de que termine el periodo de gracia de la plataforma.

```typescript
export async function runWorker(receive: () => Promise<{ body: string; ack(): Promise<void>; release(): Promise<void> } | undefined>, handle: (body: string) => Promise<void>) {
  let stopping = false;
  process.once("SIGTERM", () => { stopping = true; });

  while (!stopping) {
    const message = await receive(); // long-polls, returns undefined after a few seconds of silence
    if (!message) continue;
    try {
      await handle(message.body);
      await message.ack();
    } catch {
      await message.release(); // another worker will pick it up
    }
  }
}
```

## Cuándo usarlo

- La carga varía en un factor significativo a lo largo de horas o días, y pagar por la capacidad pico todo el tiempo es un desperdicio.
- Los picos son impredecibles, y las personas no pueden reaccionar lo bastante rápido ni de forma lo bastante fiable.
- La carga de trabajo no tiene estado, o su estado vive en un servicio de respaldo, así que las instancias pueden ir y venir.
- El trabajo llega por una cola, donde el rezago te da una señal limpia y adelantada.
- Operas muchos servicios, y la gestión manual de capacidad de cada uno no escala con tu equipo.

## Cuándo no usarlo

- La carga es plana y predecible; un tamaño fijo bien elegido es más simple y más barato de razonar.
- El cuello de botella es una dependencia compartida (una sola base de datos, la API de un socio con limitación de tasa) a la que más instancias solo le pegarían más fuerte.
- Las instancias guardan estado importante en memoria o tardan muchos minutos en calentarse, así que la capacidad nueva llega después de que terminó el pico.
- Los picos duran segundos; el escalamiento no puede reaccionar a tiempo, así que absórbelos con la [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/) o rechaza el exceso con el [Descarte de carga](../descarte-de-carga/).
- Tienes techos de coste estrictos y ningún máximo fiable; un escalador automático bajo ataque o con un error gastará todo lo que se le permita.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Paga la capacidad más o menos en proporción a la demanda | Reacciona después de los hechos; los picos más rápidos que el tiempo de arranque todavía duelen |
| Gestiona los picos no planificados sin acción humana | Las métricas u objetivos malos causan oscilación o subaprovisionamiento crónico |
| Reemplaza las instancias fallidas como efecto secundario | Puede amplificar los fallos, escalando hacia afuera una tormenta de reintentos o un despliegue malo |
| Libera a los equipos de la planificación manual de capacidad de cada servicio | Requiere instancias sin estado, de arranque rápido y que se detengan de forma ordenada |
| Funciona con políticas programadas y predictivas para los eventos conocidos | Los sistemas posteriores pueden no escalar contigo, moviendo el cuello de botella |

La tensión central está entre la capacidad de respuesta y la estabilidad. Un bucle que reacciona a cada movimiento mantiene baja la latencia pero aletea, rota instancias y cuesta dinero en la sobrecarga de arranque. Un bucle con ventanas largas y tolerancias grandes es tranquilo, pero recibe tarde un pico. El compromiso que funciona es asimétrico: escala hacia afuera rápido con una métrica adelantada, escala hacia adentro despacio después de una ventana de estabilización y mantén un piso lo bastante alto para absorber los primeros minutos de un pico mientras llega la capacidad. La decisión de ingeniería es aplicar [histéresis](https://en.wikipedia.org/wiki/Hysteresis) a propósito.

## Notas de implementación

- **Elige una métrica adelantada.** El CPU es un buen valor por defecto para los servidores web limitados por cómputo. Para los consumidores de colas, usa el rezago por instancia o el tiempo estimado para vaciarla. Para los servicios limitados por E/S, las solicitudes en vuelo por instancia a menudo le ganan al CPU.
- **Fija el máximo a partir de los límites posteriores.** Calcula cuántas instancias permiten el pool de conexiones de la base de datos, las cuotas de los socios y las licencias. Luego protege esas dependencias igualmente con el [Estrangulamiento](../estrangulamiento/) de tu lado.
- **El escalamiento no es protección contra la sobrecarga.** Mientras llega la capacidad, todavía necesitas el [Descarte de carga](../descarte-de-carga/) o la [Limitación de tasa](../limitación-de-tasa/) para mantener sanas las instancias que tienes.
- **Haz honesta la disponibilidad.** Las instancias deben pasar las revisiones de disponibilidad de la [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) solo una vez que las cachés estén calientes y las conexiones abiertas, o el balanceador de carga enviará tráfico a instancias que no pueden atenderlo.
- **Drena al escalar hacia adentro.** Gestiona `SIGTERM`, date de baja del balanceador de carga, termina el trabajo en vuelo y sal dentro del periodo de gracia.
- **No dependas del escalamiento durante una caída.** Si el plano de control que lanza instancias está afectado, un diseño que necesita instancias nuevas para sobrevivir fallará. La [Estabilidad estática](../estabilidad-estática/) recomienda mantener suficiente capacidad ya en ejecución.
- **Escala también la plataforma.** Los escaladores automáticos de contenedores añaden pods; un escalador automático del clúster añade los nodos donde caen. Afina ambos, porque el escalamiento de pods se atasca cuando los nodos están llenos.
- **Cuidado con la amplificación de los despliegues malos.** Una publicación que hace más lenta cada solicitud sube la CPU y dispara el escalamiento hacia afuera de la versión rota. Alerta sobre los eventos de escalamiento junto a los eventos de despliegue.
- **Prueba con carga.** Reproduce una rampa con la forma de producción en un entorno de staging y observa cuánto tarda el sistema en llegar a un estado estable.

## Usos conocidos

- Amazon EC2 Auto Scaling, con políticas de seguimiento de objetivo, por pasos, programadas y predictivas.
- Azure Virtual Machine Scale Sets y el escalado automático de Azure Monitor; las reglas de escalado automático de Azure App Service.
- El escalado automático de los grupos de instancias gestionados de Google Compute Engine.
- El Horizontal Pod Autoscaler, el Vertical Pod Autoscaler y el Cluster Autoscaler de Kubernetes.
- KEDA (Kubernetes Event-driven Autoscaling), que escala según la longitud de las colas y otras fuentes de eventos, incluso hasta cero.
- Las plataformas serverless como AWS Lambda, Azure Functions y Google Cloud Run, que escalan por solicitud o por evento sin políticas explícitas.

## Patrones relacionados

- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): almacena en búfer las ráfagas para que el escalador automático tenga tiempo de reaccionar, y proporciona la señal de rezago.
- [Descarte de carga](../descarte-de-carga/): rechaza el trabajo excedente ahora mismo; el escalado automático arregla la capacidad unos minutos después. Necesitas ambos.
- [Estrangulamiento](../estrangulamiento/): limita el consumo dentro de la capacidad actual, y protege a los sistemas posteriores de una flota escalada hacia afuera.
- [Estabilidad estática](../estabilidad-estática/): mantiene suficiente capacidad aprovisionada para que el sistema sobreviva cuando el escalamiento en sí no está disponible.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): las revisiones de disponibilidad y de vida deciden cuándo las instancias nuevas reciben tráfico y cuándo se reemplazan las fallidas.
- [Consolidación de recursos de cómputo](../consolidación-de-recursos-de-cómputo/): empaqueta las cargas de trabajo de forma densa, lo que interactúa con cómo y qué escalas.
- [Sellos de despliegue](../sellos-de-despliegue/): escala añadiendo copias completas del sistema cuando un solo despliegue llega a sus límites.
- [Aplicación de doce factores](../aplicación-de-doce-factores/): sus factores de procesos sin estado y de desechabilidad son requisitos previos para escalar hacia afuera y hacia adentro de forma segura.

## Referencias y lecturas adicionales

- Microsoft, «Autoscaling», mejores prácticas del Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/auto-scaling>
- Documentación de Kubernetes, «Horizontal Pod Autoscaling». <https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/>
- Amazon Web Services, «Target tracking scaling policies for Amazon EC2 Auto Scaling», Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/as-scaling-target-tracking.html>
- Kubernetes, Cluster Autoscaler, repositorio kubernetes/autoscaler. <https://github.com/kubernetes/autoscaler/tree/master/cluster-autoscaler>
- KEDA, Kubernetes Event-driven Autoscaling. <https://keda.sh/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload». <https://sre.google/sre-book/handling-overload/>
- Adam Wiggins, «The Twelve-Factor App», 2011. <https://12factor.net/>
- Wikipedia, «Autoscaling». <https://en.wikipedia.org/wiki/Autoscaling>
