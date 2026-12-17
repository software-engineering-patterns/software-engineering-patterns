---
title: Un solo servicio por host
slug: un-solo-servicio-por-host
category: microservices
kind: pattern
summary: Despliega cada instancia de servicio en su propio host, físico o virtual, para que quede completamente aislada del uso de recursos, las dependencias y los fallos de otros servicios.
aliases:
  - Una sola instancia de servicio por host
  - Instancia de servicio por máquina virtual
  - Single Service per Host
  - Single Service Instance per Host
  - Service Instance per VM
tags:
  - microservices
  - deployment
  - isolation
  - infrastructure
related:
  - servicio-por-contenedor
  - infraestructura-inmutable
  - mamparo
  - vecino-ruidoso
  - consolidación-de-recursos-de-cómputo
  - arquitectura-sin-servidor
  - monitorización-de-extremos-de-salud
---
# Un solo servicio por host

## Resumen

Un solo servicio por host despliega exactamente una instancia de servicio en cada host, ya sea que ese host sea un [servidor bare metal](https://en.wikipedia.org/wiki/Bare-metal_server) o una [máquina virtual](https://en.wikipedia.org/wiki/Virtual_machine). La instancia tiene para sí sola todo el sistema operativo, la CPU, la memoria, el disco y la red. Compras un aislamiento fuerte y operaciones simples por host, y lo pagas con una menor utilización y un aprovisionamiento más lento que si empaquetaras varios servicios juntos.

## También conocido como

Una sola instancia de servicio por host (Single Service Instance per Host). Cuando los hosts son máquinas virtuales construidas a partir de una imagen por servicio, Chris Richardson llama a la variante Service Instance per VM.

## Intención

Aislar cada instancia de servicio de todas las demás a nivel de host, para que el consumo de recursos, las versiones de bibliotecas, la configuración y las caídas de un servicio no puedan afectar a otro.

## Problema

Una empresa de pagos ejecuta sus servicios en un pool de servidores grandes compartidos. El servicio de Puntuación de Fraude, el servicio de Libro Mayor y el Generador de Estados de Cuenta se ejecutan lado a lado en cada máquina. Al final de cada mes, el Generador de Estados de Cuenta genera millones de PDFs y satura los CPUs; la latencia de la puntuación de fraude se duplica y las transacciones empiezan a agotar su tiempo de espera. Una semana después, un parche del sistema operativo que necesita el driver de base de datos de Libro Mayor rompe una biblioteca nativa de la que depende Puntuación de Fraude. Luego una fuga de memoria en el Generador de Estados de Cuenta dispara el out-of-memory killer del kernel, que elige el proceso de Libro Mayor.

Cada incidente tiene una causa raíz distinta, y todos comparten una: servicios sin relación compiten por el mismo host. No puedes razonar sobre la capacidad, las dependencias o los modos de fallo de un servicio sin saber qué más resulta estar planificado junto a él. Este es el problema del [Vecino ruidoso](../vecino-ruidoso/) en su forma más directa.

## Contexto y fuerzas

- **Los servicios difieren en sus perfiles de recursos.** El trabajo por lotes limitado por CPU y el procesamiento de solicitudes sensible a la latencia interfieren mucho cuando se colocan juntos.
- **Las dependencias entran en conflicto.** Distintos servicios pueden necesitar distintas versiones del entorno de ejecución, paquetes del sistema operativo o ajustes del kernel.
- **Los fallos deberían quedarse contenidas.** Una caída, una fuga o un compromiso en un servicio no debería alcanzar a otro.
- **La utilización cuesta dinero.** Los hosts dedicados con frecuencia se subutilizan, sobre todo para servicios pequeños.
- **La velocidad de aprovisionamiento importa.** Arrancar una máquina virtual tarda de decenas de segundos a minutos; el escalamiento y los despliegues son más lentos que con unidades más ligeras.
- **Las operaciones deberían ser simples.** Un servicio por host significa que la supervisión, la planificación de capacidad y la depuración se mapean uno a uno a las máquinas.

## Solución

Dale a cada instancia de servicio su propio host. Construye una imagen de host por versión del servicio (a menudo una imagen de máquina virtual con el servicio, su entorno de ejecución y sus agentes de configuración ya integrados), lanza un host por instancia y escala añadiendo o quitando hosts. Un balanceador de carga reparte el tráfico entre los hosts de un servicio.

Los participantes son:

- **Host del servicio**: un servidor físico o una máquina virtual que ejecuta exactamente una instancia de servicio y sus agentes de apoyo (el que envía los registros, el agente de métricas).
- **Imagen del host**: una [imagen de máquina](https://en.wikipedia.org/wiki/Virtual_machine_image) que contiene el sistema operativo, el entorno de ejecución y la compilación del servicio. Construir una imagen nueva para cada publicación y reemplazar los hosts en lugar de parcharlos es la [Infraestructura inmutable](../infraestructura-inmutable/).
- **Grupo de escalamiento**: el conjunto de hosts de un servicio, dimensionado por una política de escalado automático.
- **Balanceador de carga**: enruta las solicitudes a los hosts sanos, usando el extremo de salud del servicio.

Como la instancia es dueña del host, el servicio puede dimensionarse a la máquina: el número de workers a partir del número de CPUs, los tamaños del heap y de la caché a partir de la memoria total, etcétera. Esa es la principal consecuencia del lado de la aplicación de este patrón.

## Estructura

```mermaid
flowchart TB
    lb[Load balancer]
    subgraph fraud["Fraud Scoring scaling group"]
        h1["VM 1: fraud-scoring v42"]
        h2["VM 2: fraud-scoring v42"]
    end
    subgraph ledger["Ledger scaling group"]
        h3["VM 3: ledger v17"]
        h4["VM 4: ledger v17"]
    end
    img1[(Image: fraud-scoring v42)] -.launches.-> h1
    img1 -.launches.-> h2
    img2[(Image: ledger v17)] -.launches.-> h3
    img2 -.launches.-> h4
    lb --> h1
    lb --> h2
    lb --> h3
    lb --> h4
```

Cada servicio tiene su propia imagen y su propio grupo de hosts. Una publicación construye una imagen nueva y va cambiando los hosts a ella. Ningún host ejecuta nunca dos servicios, así que la capacidad y los fallos son por servicio por construcción.

## Ejemplo

El código del lado de la aplicación para este patrón trata de ser dueño de la máquina. El arranque de abajo ejecuta el servicio de Puntuación de Fraude en una máquina virtual dedicada. Bifurca un worker por CPU disponible con el módulo `cluster` de Node, dimensiona una caché de modelos en memoria a partir de la memoria del host, expone un extremo de salud para el balanceador de carga y drena de forma limpia cuando el grupo de escalado automático termina el host.

```typescript
import cluster from "node:cluster";
import { availableParallelism, totalmem, hostname } from "node:os";
import { createServer } from "node:http";

const PORT = Number(process.env.PORT ?? 8080);
const DRAIN_MS = 25_000; // shorter than the scaling group's termination timeout

interface Transaction { id: string; amountCents: number; merchantCategory: string; country: string }
interface FraudModel { score(txn: Transaction): number }

class ModelCache {
  private models = new Map<string, { model: FraudModel; bytes: number }>();
  private used = 0;
  constructor(private readonly budgetBytes: number) {}

  async get(category: string): Promise<FraudModel> {
    const hit = this.models.get(category);
    if (hit) {
      this.models.delete(category); // refresh recency
      this.models.set(category, hit);
      return hit.model;
    }
    const loaded = await loadModel(category);
    while (this.used + loaded.bytes > this.budgetBytes && this.models.size > 0) {
      const [oldest, entry] = this.models.entries().next().value as [string, { bytes: number }];
      this.models.delete(oldest);
      this.used -= entry.bytes;
    }
    this.models.set(category, loaded);
    this.used += loaded.bytes;
    return loaded.model;
  }
}

declare function loadModel(category: string): Promise<{ model: FraudModel; bytes: number }>;

if (cluster.isPrimary) {
  // We own the host: use every CPU, leave one for agents on larger machines.
  const cpus = availableParallelism();
  const workers = cpus > 4 ? cpus - 1 : cpus;
  console.log(JSON.stringify({ msg: "starting", host: hostname(), workers }));
  for (let i = 0; i < workers; i++) cluster.fork({ WORKER_COUNT: String(workers) });

  let stopping = false;
  cluster.on("exit", (worker, code) => {
    if (!stopping) {
      console.error(JSON.stringify({ msg: "worker died, replacing", pid: worker.process.pid, code }));
      cluster.fork({ WORKER_COUNT: String(workers) });
    }
  });

  process.on("SIGTERM", () => {
    stopping = true;
    for (const worker of Object.values(cluster.workers ?? {})) worker?.send("drain");
    setTimeout(() => process.exit(0), DRAIN_MS).unref();
  });
} else {
  // Give each worker an equal share of roughly half the host's memory for model caching.
  const workerCount = Number(process.env.WORKER_COUNT ?? availableParallelism());
  const cacheBudgetBytes = Math.floor((totalmem() * 0.5) / workerCount);
  const modelCache = new ModelCache(cacheBudgetBytes);
  let draining = false;

  const server = createServer(async (req, res) => {
    if (req.url === "/health") {
      res.writeHead(draining ? 503 : 200).end(draining ? "draining" : "ok");
      return;
    }
    if (req.method === "POST" && req.url === "/score") {
      const chunks: Buffer[] = [];
      for await (const chunk of req) chunks.push(chunk as Buffer);
      const txn = JSON.parse(Buffer.concat(chunks).toString("utf8")) as Transaction;
      const model = await modelCache.get(txn.merchantCategory);
      res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ score: model.score(txn) }));
      return;
    }
    res.writeHead(404).end();
  });
  server.listen(PORT); // workers share the port through the primary

  const drain = () => {
    if (draining) return;
    draining = true; // health check fails, load balancer stops sending traffic
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  };
  process.on("message", (msg) => { if (msg === "drain") drain(); });
  process.on("SIGTERM", drain); // some supervisors signal every process in the group
}
```

Ninguna de estas decisiones de dimensionamiento sería segura en un host compartido: tres servicios que suponen cada uno que pueden usar la mitad de la memoria es como entra en juego el out-of-memory killer. En un host dedicado, son simplemente un buen uso de lo que pagaste.

El lado de la infraestructura vive fuera de TypeScript. Un pipeline usa una herramienta como HashiCorp Packer para hornear una imagen de máquina que contiene el sistema operativo, Node.js, el servicio compilado y los agentes de registros y métricas. Un despliegue crea una nueva configuración de lanzamiento que apunta a la imagen nueva y reemplaza los hosts del grupo de escalamiento de forma gradual, con la revisión de salud del balanceador de carga controlando cada paso.

## Cuándo usarlo

- Los servicios tienen perfiles de recursos muy distintos o muy pesados que interfieren cuando se colocan juntos.
- Necesitas un aislamiento fuerte por seguridad o cumplimiento, por ejemplo, para separar el procesamiento de datos de tarjetahabientes de todo lo demás.
- Un servicio necesita personalización a nivel de host: parámetros del kernel, hardware especial como GPUs o un sistema operativo particular.
- Tienes pocos servicios, relativamente grandes, así que la pérdida de utilización es pequeña.
- Todavía no operas una plataforma de contenedores y quieres un modelo de despliegue simple y bien entendido sobre máquinas virtuales.

## Cuándo no usarlo

- Operas muchos servicios pequeños. Dedicar una máquina virtual a cada uno desperdicia dinero; el [Servicio por contenedor](../servicio-por-contenedor/) los empaqueta de forma mucho más densa y aun así los aísla.
- Necesitas escalar hacia afuera en segundos. Los tiempos de arranque de las máquinas virtuales hacen caro absorber las ráfagas.
- Tu carga de trabajo es irregular y guiada por eventos. Una [Arquitectura sin servidor](../arquitectura-sin-servidor/) puede encajar mejor.
- El coste domina y los servicios son ligeros. La [Consolidación de recursos de cómputo](../consolidación-de-recursos-de-cómputo/) va deliberadamente en la dirección contraria.
- Tu organización no tiene automatización para construir imágenes ni para la flota. Los hosts dedicados gestionados a mano se vuelven rápido copos de nieve.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El aislamiento práctico más fuerte entre servicios | Baja utilización; muchos hosts pasan la mayor parte del tiempo ociosos |
| Sin conflictos de dependencias ni del kernel entre servicios | Lento de aprovisionar, desplegar y escalar comparado con los contenedores |
| La planificación de capacidad y la supervisión se mapean directo a los hosts | Más hosts que parchear, supervisar y pagar |
| Los servicios pueden ajustarse a la máquina completa | Las imágenes por servicio pueden ser grandes y lentas de construir |
| Modelo mental simple para operar y depurar | Los servicios pequeños desperdician la mayor parte de su tamaño mínimo de host |

La tensión central es el aislamiento contra la eficiencia. Cada servicio obtiene una máquina completa, lo que elimina toda una categoría de interferencia y hace predecible el comportamiento de cada instancia. El precio es la capacidad ociosa y unas operaciones más lentas. Ese intercambio era fácil en la época antes de que maduraran los contenedores; hoy, los contenedores dan la mayor parte del aislamiento por una fracción del coste extra, así que es mejor reservar los hosts dedicados para los servicios cuyas necesidades de aislamiento, hardware o ajuste los justifiquen.

## Notas de implementación

- **Hornea, no configures.** Construye una imagen por publicación y reemplaza los hosts, como describen las notas Immutable Server de Kief Morris y Phoenix Server de Martin Fowler. La deriva de configuración entre hosts «idénticos» es el fallo clásico.
- **Elige el host más pequeño que quepa**, y revisa los tamaños a medida que cambian las familias de instancias; los hosts subutilizados son el principal coste del patrón.
- **Dimensiona la aplicación al host a propósito.** Lee el número de CPUs y la memoria al arrancar en lugar de fijarlos en el código, para que un cambio de tamaño del host no requiera un cambio de código.
- **Drena antes de la terminación.** Haz que la revisión de salud falle primero, luego deja de aceptar conexiones y luego sal, todo dentro del tiempo límite de terminación del grupo de escalamiento.
- **Combínalo con una mentalidad de [Mamparo](../mamparo/).** Los grupos de escalamiento separados por servicio, y posiblemente por zona de disponibilidad, mantienen locales los fallos.
- **Las máquinas virtuales ligeras** como las microVMs de Firecracker reducen la brecha con los contenedores en tiempo de arranque y densidad mientras conservan el aislamiento de la virtualización por hardware.

## Usos conocidos

- Netflix ejecutaba servicios en Amazon EC2 con una aplicación por Amazon Machine Image, horneando las imágenes con su herramienta de código abierto Aminator.
- AWS Lambda ejecuta las funciones dentro de microVMs de Firecracker, una forma ligera de host virtual dedicado por carga de trabajo.
- Muchos sistemas regulados, como los entornos de procesamiento de pagos, mantienen los servicios sensibles en hosts dedicados para simplificar las auditorías.

## Patrones relacionados

- [Servicio por contenedor](../servicio-por-contenedor/): la alternativa más ligera; aislamiento mediante contenedores en hosts compartidos en lugar de máquinas separadas.
- [Infraestructura inmutable](../infraestructura-inmutable/): construir una imagen nueva por publicación y reemplazar los hosts, la forma habitual de operar bien este patrón.
- [Vecino ruidoso](../vecino-ruidoso/): el problema que eliminan los hosts dedicados.
- [Mamparo](../mamparo/): el principio general de aislar los recursos para que un fallo no pueda hundirlo todo.
- [Consolidación de recursos de cómputo](../consolidación-de-recursos-de-cómputo/): el intercambio opuesto, empaquetar el trabajo en menos hosts para ahorrar costes.
- [Arquitectura sin servidor](../arquitectura-sin-servidor/): le entrega por completo la gestión de los hosts a la plataforma.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): permite que el balanceador de carga y el grupo de escalamiento juzguen cada host.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Single Service Instance per Host», microservices.io. <https://microservices.io/patterns/deployment/single-service-per-host.html>
- Chris Richardson, «Pattern: Service Instance per VM», microservices.io. <https://microservices.io/patterns/deployment/service-per-vm.html>
- Chris Richardson, «Pattern: Multiple service instances per host», microservices.io. <https://microservices.io/patterns/deployment/multiple-services-per-host.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, capítulo 12, «Deploying microservices». <https://www.manning.com/books/microservices-patterns>
- Kief Morris, «ImmutableServer», martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, «PhoenixServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/PhoenixServer.html>
- Alexandru Agache y colegas, «Firecracker: Lightweight Virtualization for Serverless Applications», NSDI 2020. <https://www.usenix.org/conference/nsdi20/presentation/agache>
- Netflix, Aminator. <https://github.com/Netflix/aminator>
- HashiCorp, documentación de Packer. <https://developer.hashicorp.com/packer>
