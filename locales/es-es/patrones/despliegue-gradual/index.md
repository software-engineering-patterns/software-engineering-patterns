---
title: Despliegue gradual
slug: despliegue-gradual
category: devops
kind: pattern
summary: Reemplaza las instancias de un servicio con la versión nueva unas cuantas a la vez, manteniendo el servicio arriba todo el tiempo, y detén el despliegue en cuanto las instancias nuevas fallen sus verificaciones de salud.
aliases:
  - Actualización gradual
  - Actualización escalonada
  - Rolling Deployment
  - Rolling Update
  - Rolling Upgrade
tags:
  - deployment
  - release-engineering
  - zero-downtime
  - kubernetes
related:
  - despliegue-azul-verde
  - lanzamiento-canario
  - monitorización-de-extremos-de-salud
  - infraestructura-inmutable
  - escalado-automático
  - pipeline-de-despliegue
  - servidor-fénix
  - interruptor-de-funcionalidades
---
# Despliegue gradual

## Resumen

Un despliegue gradual actualiza una flota de instancias idénticas en lotes pequeños: saca unas cuantas del balanceador de carga, reemplázalas con la versión nueva, espera a que estén sanas, reincorpóralas y pasa al siguiente lote. El servicio sigue disponible todo el tiempo con poca o ninguna capacidad extra. Es la estrategia de actualización predeterminada en Kubernetes y en la mayoría de los grupos de instancias en la nube, y por eso muchos equipos la usan sin haberla elegido nunca.

## También conocido como

Actualización gradual (Rolling Update, el término de Kubernetes), actualización escalonada (Rolling Upgrade). No debe confundirse con una [rolling release](https://en.wikipedia.org/wiki/Rolling_release), un modelo de distribución de software en el que un sistema operativo recibe actualizaciones continuas en lugar de versiones numeradas.

## Intención

Desplegar una versión nueva sin tiempo fuera de servicio y sin un segundo entorno completo, manteniendo en servicio la mayor parte de la capacidad mientras se reemplaza un número acotado de instancias, y detenerse automáticamente si las instancias nuevas no quedan sanas.

## Problema

Una empresa de entradas opera su API de reservas en 40 instancias detrás de un balanceador de carga. Antes, los despliegues se hacían deteniendo todas las instancias, instalando el build nuevo y arrancándolas otra vez: una caída de cinco minutos que el equipo programaba para las 3:00 de los miércoles. Conforme el negocio creció hacia otras zonas horarias, ya no quedó ninguna hora tranquila. El equipo revisó el [Despliegue azul-verde](../despliegue-azul-verde/), pero duplicar 40 instancias en cada entrega, varias veces al día, era más de lo que permitía el presupuesto, y la plataforma en la que se ejecutaban ya sabía reemplazar instancias un lote a la vez.

También hay un problema más sutil. Cuando el antiguo script de despliegue fallaba a mitad de camino (un valor de configuración malo, una variable de entorno faltante), dejaba todas las instancias detenidas. Lo que el equipo quería era un proceso que probara la versión nueva en unas cuantas instancias, notara cuando no lograban arrancar y se detuviera ahí, con 36 instancias antiguas todavía atendiendo reservas.

## Contexto y fuerzas

- **La disponibilidad debe ser continua.** No hay una ventana de mantenimiento.
- **La capacidad de sobra es limitada.** Puedes pagar unas cuantas instancias extra durante un despliegue, no toda una segunda flota.
- **Las versiones mezcladas son inevitables.** Mientras dura el despliegue, las instancias antiguas y nuevas atienden tráfico lado a lado, así que deben ser compatibles entre sí, con los clientes y con los datos compartidos.
- **El trabajo en curso importa.** Una instancia que se está quitando puede estar a la mitad de peticiones, long polls o trabajos en segundo plano.
- **Los fallos deberían detener el despliegue pronto.** Una versión nueva que se cae al arrancar nunca debería reemplazar toda la flota.
- **Revertir es otro despliegue.** Volver atrás significa desplegar gradualmente la versión antigua sobre la nueva, lo que tarda tanto como el despliegue original.

## Solución

Trata la flota como un conjunto de instancias intercambiables detrás de un balanceador de carga y reemplázala de forma incremental. Dos parámetros le dan forma al despliegue:

- **Máximo no disponible** (max unavailable): cuántas instancias pueden estar fuera de servicio a la vez. Menos significa más capacidad durante el despliegue y un despliegue más lento.
- **Máximo excedente** (max surge): cuántas instancias extra se pueden crear por encima del número deseado. El excedente te permite añadir instancias nuevas antes de quitar las antiguas, manteniendo la capacidad en el 100 % o más, a costa de un poco de infraestructura extra.

Para cada lote, el orquestador arranca instancias de la versión nueva (o detiene y actualiza las antiguas), espera a que pasen su verificación de disponibilidad, las añade al balanceador de carga y después drena y quita las instancias antiguas. Si las instancias nuevas no quedan disponibles antes de una fecha límite, el despliegue se pausa o se revierte, dejando la mayor parte de la flota en la versión antigua.

Los participantes son:

- **Flota**: instancias idénticas del servicio.
- **Balanceador de carga**: dirige el tráfico solo a las instancias que están registradas y disponibles.
- **Orquestador**: un controlador de Deployment de Kubernetes, un actualizador de grupos de instancias en la nube o un script de pipeline que recorre los lotes.
- **Verificación de disponibilidad**: le dice al balanceador de carga y al orquestador cuándo una instancia puede recibir tráfico (consulta [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/)).
- **Apagado ordenado**: permite que una instancia que se va termine el trabajo en curso antes de salir.

Comparado con sus vecinos: el [Despliegue azul-verde](../despliegue-azul-verde/) construye un segundo entorno completo y cambia todo de una vez, así que necesita más capacidad pero revierte al instante. Un [Lanzamiento canario](../lanzamiento-canario/) mantiene una parte pequeña del tráfico en la versión nueva mientras se juzga frente a la antigua, así que el ritmo lo fija la evidencia. El ritmo de un despliegue gradual lo fija solo la salud de las instancias; demuestra que la versión nueva arranca y responde a las sondas de disponibilidad, no que se comporte correctamente bajo carga. Muchos equipos añaden una pausa después del primer lote para convertir una actualización gradual en un canario rudimentario.

## Estructura

```mermaid
flowchart TB
    LB[Load balancer] --> O1[v1]
    LB --> O2[v1]
    LB --> O3[v1]
    LB --> N1[v2 ready]
    N2[v2 starting] -. readiness pending .-> LB
    O4[v1 draining] -. deregistered .-> LB
    Orchestrator[Orchestrator] -- start next batch --> N2
    Orchestrator -- drain and stop --> O4
```

El diagrama congela un momento a la mitad del despliegue. Tres instancias antiguas y una nueva atienden tráfico. Otra instancia nueva está arrancando y se unirá al balanceador de carga en cuanto informe que está disponible. Una instancia antigua ya se dio de baja y está terminando sus peticiones en curso antes de detenerse. El orquestador repite esto hasta que no queden instancias antiguas, y se detiene si una instancia nueva nunca queda disponible.

## Ejemplo

La mayor parte de un despliegue gradual se configura en la plataforma: en Kubernetes, un Deployment con `strategy.type: RollingUpdate`, `maxSurge: 25%`, `maxUnavailable: 0`, una sonda de disponibilidad, `minReadySeconds` y `progressDeadlineSeconds`. Lo que la plataforma no puede hacer es que tu aplicación coopere. El servicio de abajo informa de su disponibilidad con honestidad y se apaga de forma ordenada, que es lo que convierte una actualización gradual de «casi siempre bien» en cero peticiones perdidas.

```typescript
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

type Phase = "starting" | "ready" | "draining";
let phase: Phase = "starting";
let inFlight = 0;

async function initialize(): Promise<void> {
  await connectToDatabase();
  await loadVenueSeatMaps(); // large cache; serving before this is loaded means slow requests
  phase = "ready";
}

const server = createServer(async (req: IncomingMessage, res: ServerResponse) => {
  if (req.url === "/healthz/live") {
    res.writeHead(200).end("ok"); // process is alive; do not restart it
    return;
  }
  if (req.url === "/healthz/ready") {
    res.writeHead(phase === "ready" ? 200 : 503).end(phase);
    return;
  }
  inFlight++;
  try {
    await handleBookingRequest(req, res);
  } finally {
    inFlight--;
  }
});

server.keepAliveTimeout = 5_000;

async function shutdown(): Promise<void> {
  phase = "draining"; // readiness now fails, so the load balancer stops sending new requests
  // Endpoint removal propagates asynchronously; keep serving while it does.
  await new Promise((resolve) => setTimeout(resolve, 10_000));
  server.close(); // stop accepting connections
  server.closeIdleConnections();
  const deadline = Date.now() + 20_000;
  while (inFlight > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  await closeDatabase();
  process.exit(inFlight === 0 ? 0 : 1);
}

process.once("SIGTERM", () => void shutdown());
server.listen(8080, () => void initialize());

declare function connectToDatabase(): Promise<void>;
declare function closeDatabase(): Promise<void>;
declare function loadVenueSeatMaps(): Promise<void>;
declare function handleBookingRequest(req: IncomingMessage, res: ServerResponse): Promise<void>;
```

La espera de 10 segundos antes de cerrar es deliberada. Cuando Kubernetes termina un pod, envía `SIGTERM` y quita el pod de los endpoints del Service más o menos al mismo tiempo, pero esa baja tarda un momento en llegar a cada balanceador de carga y a cada proxy. Una instancia que deja de aceptar conexiones de inmediato pierde las peticiones que ya iban en camino.

Donde ninguna plataforma hace el despliegue gradual por ti, por ejemplo con una flota de máquinas virtuales, el orquestador es un programa corto. Este reemplaza las instancias por lotes, nunca baja del mínimo de instancias sanas y se detiene en el primer lote que falla.

```typescript
interface Instance { id: string; version: string }

interface Fleet {
  list(): Promise<Instance[]>;
  launch(version: string, count: number): Promise<Instance[]>;
  terminate(id: string): Promise<void>;
}

interface LoadBalancer {
  register(id: string): Promise<void>;
  deregister(id: string, drainSeconds: number): Promise<void>; // resolves after draining
}

interface RolloutOptions {
  version: string;
  batchSize: number;          // acts as max surge: new instances launched before old ones go
  readyTimeoutMs: number;
  drainSeconds: number;
  pauseAfterFirstBatchMs: number;
  isReady: (instance: Instance) => Promise<boolean>;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function waitUntilReady(instances: Instance[], opts: RolloutOptions): Promise<boolean> {
  const deadline = Date.now() + opts.readyTimeoutMs;
  while (Date.now() < deadline) {
    const states = await Promise.all(instances.map(opts.isReady));
    if (states.every(Boolean)) return true;
    await sleep(2_000);
  }
  return false;
}

export async function rollingDeploy(fleet: Fleet, lb: LoadBalancer, opts: RolloutOptions): Promise<void> {
  const old = (await fleet.list()).filter((i) => i.version !== opts.version);
  let batchNumber = 0;

  while (old.length > 0) {
    const batch = old.splice(0, opts.batchSize);
    const fresh = await fleet.launch(opts.version, batch.length);

    if (!(await waitUntilReady(fresh, opts))) {
      await Promise.all(fresh.map((i) => fleet.terminate(i.id)));
      throw new Error(`batch ${batchNumber + 1} never became ready; ${old.length + batch.length} old instances untouched`);
    }

    await Promise.all(fresh.map((i) => lb.register(i.id)));
    await Promise.all(batch.map((i) => lb.deregister(i.id, opts.drainSeconds)));
    await Promise.all(batch.map((i) => fleet.terminate(i.id)));

    batchNumber++;
    console.info(`batch ${batchNumber}: replaced ${batch.map((i) => i.id).join(", ")}`);
    if (batchNumber === 1 && opts.pauseAfterFirstBatchMs > 0) await sleep(opts.pauseAfterFirstBatchMs);
  }
}

// Usage
declare const vmFleet: Fleet;
declare const albTargets: LoadBalancer;

await rollingDeploy(vmFleet, albTargets, {
  version: "booking-api:7.3.0",
  batchSize: 4,
  readyTimeoutMs: 180_000,
  drainSeconds: 30,
  pauseAfterFirstBatchMs: 300_000, // five minutes to look at the first batch before continuing
  isReady: async (instance) => {
    const res = await fetch(`http://${instance.id}.internal:8080/healthz/ready`).catch(() => undefined);
    return res?.ok ?? false;
  },
});
```

Lanzar instancias nuevas antes de quitar las antiguas significa que la capacidad nunca baja del 100 %, a costa de `batchSize` instancias extra durante el despliegue. Lanzar instancias frescas en lugar de actualizar las antiguas en su lugar sigue la [Infraestructura inmutable](../infraestructura-inmutable/): ninguna instancia tiene nunca una actualización aplicada a medias.

## Cuándo usarlo

- Operas varias instancias idénticas y sin estado detrás de un balanceador de carga, y quieres despliegues sin tiempo fuera de servicio.
- No puedes pagar un segundo entorno completo para cada entrega.
- Las versiones antigua y nueva pueden atender tráfico al mismo tiempo de forma segura.
- Tu plataforma ya ofrece actualizaciones graduales, como lo hacen los Deployments de Kubernetes y los grupos de instancias en la nube.
- Los riesgos principales que quieres detectar son fallos al arrancar: configuración mala, secretos faltantes, ciclos de caídas.

## Cuándo no usarlo

- Cuando dos versiones no pueden coexistir, por ejemplo un cambio incompatible en un esquema de base de datos compartido o en un formato de mensaje sin un periodo de compatibilidad. Usa primero cambios de expandir y contraer, o un [Despliegue azul-verde](../despliegue-azul-verde/) con un cambio coordinado.
- Cuando necesitas una reversión instantánea. Revertir un despliegue gradual es otro despliegue completo.
- Cuando necesitas limitar la exposición según el comportamiento medido, no solo según la salud al arrancar. Un [Lanzamiento canario](../lanzamiento-canario/) juzga la versión nueva frente a la antigua antes de ampliarse.
- Para una sola instancia, o un puñado, donde cualquier lote es una parte grande de la capacidad.
- Para los miembros con estado de un clúster (réplicas de bases de datos, nodos de consenso) sin un procedimiento que respete el quórum y la replicación de los datos. Estos necesitan una actualización ordenada y consciente del clúster.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin tiempo fuera de servicio con poca o ninguna capacidad extra | Las versiones antigua y nueva atienden tráfico juntas durante todo el despliegue |
| Integrado en las plataformas comunes; a menudo sin ninguna configuración | La reversión es lenta: otro despliegue gradual en sentido contrario |
| Se detiene automáticamente cuando las instancias nuevas fallan la verificación de disponibilidad | Las verificaciones de disponibilidad detectan fallos al arrancar, no regresiones sutiles de comportamiento |
| El tamaño del lote ajusta la velocidad frente al riesgo | Las personas usuarias pueden rebotar entre versiones a la mitad de una sesión |
| Funciona de forma natural con instancias inmutables y escalado automático | Despliegues largos en flotas grandes; los arranques lentos se multiplican |

La tensión central está entre la economía y el control. Un despliegue gradual es la forma más barata de desplegar sin tiempo fuera de servicio, pero lo barato viene de reutilizar la flota de producción como terreno de pruebas, lo que significa versiones mezcladas, reversión lenta y una señal de salud que solo sabe si las instancias arrancan. Acéptalo para los cambios rutinarios a servicios sin estado, y añade un paso de pausar y verificar después del primer lote, o cambia a un canario, cuando las entregas lleven más riesgo.

## Notas de implementación

- **Haz honesta la disponibilidad.** Una instancia debería informar de que está disponible solo después de que las cachés estén calientes y las conexiones abiertas. No hagas que la disponibilidad dependa de los servicios de abajo; una sola dependencia lenta detendría entonces cada despliegue y sacaría de servicio a instancias sanas.
- **Separa la vitalidad de la disponibilidad.** La vitalidad (liveness) responde «¿hay que reiniciar este proceso?»; la disponibilidad (readiness) responde «¿debería recibir tráfico?». Confundirlas causa ciclos de reinicio durante los arranques lentos.
- **Fija una fecha límite de progreso.** En Kubernetes, `progressDeadlineSeconds` marca como fallido un despliegue atascado para que el pipeline pueda alertar o deshacerlo.
- **Usa `maxUnavailable: 0` cuando la capacidad sea justa.** Combinado con el excedente, mantiene la capacidad completa todo el tiempo.
- **Respeta los presupuestos de interrupción.** Un PodDisruptionBudget limita los desalojos voluntarios, como el drenado de nodos, que ocurren durante un despliegue.
- **Planifica para las versiones mezcladas.** Cada cambio de API, de esquema y de mensaje debe funcionar con N y N-1 ejecutándose juntas. Entrega los campos nuevos como opcionales, lee los formatos antiguo y nuevo, y quita los caminos antiguos después (consulta [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) para separar los cambios de comportamiento de los despliegues).
- **Vigila el [Escalado automático](../escalado-automático/) durante el despliegue.** Un evento de escalado a la mitad de un despliegue puede lanzar instancias de cualquiera de las dos versiones, según la plataforma; averigua cuál.

## Usos conocidos

- Los Deployments de Kubernetes usan la estrategia RollingUpdate de forma predeterminada, controlada por `maxSurge` y `maxUnavailable`.
- Los grupos de instancias gestionados de Google Cloud y la actualización de instancias de AWS Auto Scaling hacen reemplazos graduales de máquinas virtuales.
- AWS Elastic Beanstalk ofrece políticas de despliegue gradual y gradual con un lote adicional.
- Los despliegues en el lugar de AWS CodeDeploy usan configuraciones como una a la vez y la mitad a la vez.

## Patrones relacionados

- [Despliegue azul-verde](../despliegue-azul-verde/): un segundo entorno completo y un cambio instantáneo, que intercambia capacidad por una reversión rápida.
- [Lanzamiento canario](../lanzamiento-canario/): expone una parte medida del tráfico y promueve según la comparación de métricas.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): da la señal de disponibilidad que marca el ritmo del despliegue.
- [Infraestructura inmutable](../infraestructura-inmutable/): reemplaza las instancias en lugar de actualizarlas en su lugar.
- [Servidor fénix](../servidor-fénix/): reconstruir los servidores desde cero con regularidad, algo que el reemplazo gradual hace rutinario.
- [Escalado automático](../escalado-automático/): comparte la misma maquinaria de grupos de instancias e interactúa con los despliegues.
- [Pipeline de despliegue](../pipeline-de-despliegue/): dispara y monitoriza el despliegue.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): desacopla los cambios de comportamiento del despliegue para que las versiones mezcladas se comporten de forma consistente.

## Referencias y lecturas adicionales

- Documentación de Kubernetes, «Deployments», incluida la estrategia de actualización gradual, `maxSurge` y `maxUnavailable`. <https://kubernetes.io/docs/concepts/workloads/controllers/deployment/>
- Documentación de Kubernetes, «Performing a Rolling Update». <https://kubernetes.io/docs/tutorials/kubernetes-basics/update/update-intro/>
- Documentación de Kubernetes, «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Documentación de Kubernetes, «Disruptions». <https://kubernetes.io/docs/concepts/workloads/pods/disruptions/>
- Documentación de Google Cloud, «Automatically apply VM configuration updates in a MIG». <https://cloud.google.com/compute/docs/instance-groups/rolling-out-updates-to-managed-instance-groups>
- Documentación de AWS Elastic Beanstalk, «Deployment policies and settings». <https://docs.aws.amazon.com/elasticbeanstalk/latest/dg/using-features.rolling-version-deploy.html>
- Jez Humble y David Farley, *Continuous Delivery: Reliable Software Releases through Build, Test, and Deployment Automation*, Addison-Wesley, 2010. <https://www.informit.com/store/continuous-delivery-reliable-software-releases-through-9780321601919>
- Kief Morris, *Infrastructure as Code*, 2.ª edición, O'Reilly, 2020. Cubre el reemplazo de servidores y los patrones de cambio sin tiempo fuera de servicio.
