---
title: Servicio por contenedor
slug: servicio-por-contenedor
category: microservices
kind: pattern
summary: Empaca cada servicio como una imagen de contenedor y ejecuta cada instancia del servicio como su propio contenedor, para que las instancias estén aisladas, sean reproducibles y arranquen rápido, mientras muchas comparten un host.
aliases:
  - Instancia de servicio por contenedor
  - Un proceso por contenedor
  - Service per Container
  - Service Instance per Container
  - One Process per Container
tags:
  - microservices
  - deployment
  - containers
  - infrastructure
related:
  - un-solo-servicio-por-host
  - sidecar
  - infraestructura-inmutable
  - configuración-externalizada
  - monitorización-de-extremos-de-salud
  - agregación-de-registros
  - arquitectura-sin-servidor
  - chasis-de-microservicios
---
# Servicio por contenedor

## Resumen

El servicio por contenedor empaqueta cada servicio, con su entorno de ejecución y sus dependencias, en una imagen de contenedor, y ejecuta cada instancia del servicio como un contenedor. Los contenedores usan la [virtualización a nivel del sistema operativo](https://en.wikipedia.org/wiki/OS-level_virtualization) para aislar las instancias entre sí mientras comparten el kernel del host, así que obtienes la mayor parte del aislamiento de los hosts dedicados por una fracción del coste y del tiempo de arranque. Un orquestador como Kubernetes decide dónde se ejecutan los contenedores.

## También conocido como

Instancia de servicio por contenedor (Service Instance per Container). Las guías sobre contenedores a menudo expresan la misma regla como «un proceso (o un asunto) por contenedor».

## Intención

Hacer de cada instancia de servicio una unidad autocontenida, inmutable y de arranque rápido con sus propios límites de recursos declarados, para que los servicios puedan empaquetarse densamente en hosts compartidos sin interferir entre sí.

## Problema

Una empresa de abarrotes en línea tiene 60 servicios. Ejecutar cada uno en su propia máquina virtual, como en [Un solo servicio por host](../un-solo-servicio-por-host/), cuesta una fortuna: la mayoría de las máquinas están al 5 por ciento de CPU. Los despliegues son lentos porque cada publicación hornea y arranca imágenes de máquina nuevas, y escalar para la avalancha del sábado en la mañana tarda varios minutos por instancia.

El equipo probó lo contrario: varios servicios como procesos simples en máquinas compartidas. Eso trajo de vuelta cada problema que los hosts dedicados habían resuelto. El servicio de Catálogo necesitaba un Node.js más nuevo que el servicio de Canasta. Un informe desbocado en Precios se comió toda la memoria de un host y tumbó Checkout con él. Nadie podía decir qué versiones de qué bibliotecas estaban en qué máquina.

Necesitan una unidad de despliegue tan aislada y reproducible como una imagen de máquina, pero tan barata y rápida como un proceso.

## Contexto y fuerzas

- **El aislamiento todavía importa.** Los servicios necesitan dependencias, sistemas de archivos y límites de recursos separados.
- **La densidad ahorra dinero.** Empacar muchos servicios pequeños en hosts compartidos aprovecha la capacidad ociosa.
- **El arranque rápido permite la elasticidad.** Segundos, no minutos, para arrancar una instancia nueva hacen prácticos el escalado automático y los despliegues progresivos.
- **Reproducibilidad.** El artefacto que probaste debería ser, byte por byte, el artefacto que ejecutas.
- **Los contenedores comparten un kernel.** El aislamiento es más débil que con la virtualización por hardware; un exploit del kernel puede cruzar las fronteras entre contenedores.
- **La orquestación es una plataforma en sí misma.** Ejecutar contenedores a escala significa planificación, redes, descubrimiento de servicios y secretos, lo que es una inversión operativa real.

## Solución

Construye una imagen de contenedor por versión del servicio. La imagen contiene la salida de la compilación del servicio, el entorno de ejecución de su lenguaje y sus dependencias del sistema operativo, y nada más. Ejecuta cada instancia del servicio como un solo contenedor, con límites explícitos de CPU y memoria impuestos por los [cgroups](https://en.wikipedia.org/wiki/Cgroups) y vistas aisladas de los procesos, la red y el sistema de archivos proporcionadas por los [namespaces de Linux](https://en.wikipedia.org/wiki/Linux_namespaces). Un orquestador planifica los contenedores en un clúster de hosts, los reinicia cuando fallan y los conecta a los balanceadores de carga y al descubrimiento de servicios.

Los participantes son:

- **Imagen de contenedor**: un artefacto inmutable y versionado, normalmente en el formato de la Open Container Initiative (OCI), construido por CI y guardado en un registro.
- **Contenedor**: una instancia en ejecución del servicio, con solicitudes y límites de recursos declarados.
- **Orquestador de contenedores**: coloca los contenedores en los hosts (un [problema de empaquetado en contenedores](https://en.wikipedia.org/wiki/Bin_packing_problem)), reinicia los que fallan, realiza actualizaciones progresivas y sondea la salud.
- **Código del servicio**: escrito para ser un buen ciudadano de contenedor: configuración desde el entorno, registros a la salida estándar, arranque rápido, apagado ordenado ante `SIGTERM` y respeto de sus límites de recursos.

«Un servicio por contenedor» no prohíbe otros contenedores a su lado. Kubernetes agrupa los contenedores en pods, y un pod puede tener un contenedor de servicio más un [Sidecar](../sidecar/) para hacer de proxy o enviar registros. La regla es que cada contenedor tiene un solo trabajo y el servicio en sí nunca se empaqueta con otro servicio en el mismo contenedor.

## Estructura

```mermaid
flowchart TB
    ci[CI pipeline] -->|build and push| reg[(Image registry)]
    orch[Container orchestrator] -->|pull images| reg
    orch -->|schedule| n1
    orch -->|schedule| n2
    subgraph n1["Host A"]
        c1["catalog:3.4.1<br/>limit 512 MiB"]
        c2["basket:1.9.0<br/>limit 256 MiB"]
        c3["pricing:7.2.0<br/>limit 1 GiB"]
    end
    subgraph n2["Host B"]
        c4["catalog:3.4.1<br/>limit 512 MiB"]
        c5["checkout:5.0.3<br/>limit 512 MiB"]
    end
    lb[Load balancer / service discovery] --> c1
    lb --> c4
```

CI construye una imagen por versión del servicio y la sube a un registro. El orquestador descarga las imágenes y coloca los contenedores en los hosts que tengan espacio, mezclando los servicios libremente. Los límites de cada contenedor le impiden dejar sin recursos a sus vecinos, y el balanceador de carga enruta a las instancias sanas dondequiera que hayan caído.

## Ejemplo

El trabajo del lado del servicio es portarse bien dentro de un contenedor. El servicio de búsqueda del Catálogo de abajo lee su límite de memoria del sistema de archivos de cgroups para dimensionar su caché (la memoria total del host es irrelevante y engañosa dentro de un contenedor), toma la configuración de las variables de entorno, registra líneas JSON a la salida estándar, separa la vida de la disponibilidad y se apaga de forma ordenada cuando el orquestador envía `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { totalmem } from "node:os";

const config = {
  port: Number(process.env.PORT ?? 8080),
  searchIndexUrl: process.env.SEARCH_INDEX_URL ?? "http://search-index:9200",
  // Kubernetes removes the pod from endpoints asynchronously; keep serving briefly.
  shutdownDelayMs: Number(process.env.SHUTDOWN_DELAY_MS ?? 5_000),
};

const log = (level: "info" | "warn" | "error", msg: string, fields: Record<string, unknown> = {}) =>
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, msg, ...fields }) + "\n");

/** Memory limit from cgroup v2 (or v1), falling back to host memory outside a container. */
async function containerMemoryLimitBytes(): Promise<number> {
  for (const file of ["/sys/fs/cgroup/memory.max", "/sys/fs/cgroup/memory/memory.limit_in_bytes"]) {
    try {
      const raw = (await readFile(file, "utf8")).trim();
      const value = Number(raw);
      if (raw !== "max" && Number.isFinite(value) && value < totalmem()) return value;
    } catch {
      // File absent: try the next location.
    }
  }
  return totalmem();
}

class ProductCache {
  private entries = new Map<string, { json: string; expiresAt: number }>();
  private bytes = 0;
  constructor(private readonly maxBytes: number, private readonly ttlMs = 60_000) {}

  get(key: string): string | undefined {
    const hit = this.entries.get(key);
    if (!hit || hit.expiresAt < Date.now()) return undefined;
    return hit.json;
  }

  set(key: string, json: string): void {
    const previous = this.entries.get(key);
    if (previous) {
      this.entries.delete(key);
      this.bytes -= previous.json.length * 2;
    }
    const size = json.length * 2; // rough UTF-16 size
    while (this.bytes + size > this.maxBytes && this.entries.size > 0) {
      const [oldestKey, oldest] = this.entries.entries().next().value as [string, { json: string }];
      this.entries.delete(oldestKey);
      this.bytes -= oldest.json.length * 2;
    }
    this.entries.set(key, { json, expiresAt: Date.now() + this.ttlMs });
    this.bytes += size;
  }
}

const limit = await containerMemoryLimitBytes();
const cache = new ProductCache(Math.floor(limit * 0.25)); // leave room for heap and buffers
let ready = false;
let shuttingDown = false;

const server = createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (url.pathname === "/livez") return void res.writeHead(200).end("ok");
  if (url.pathname === "/readyz") return void res.writeHead(ready && !shuttingDown ? 200 : 503).end();

  if (req.method === "GET" && url.pathname === "/products/search") {
    const q = url.searchParams.get("q")?.trim().toLowerCase() ?? "";
    if (q.length < 2) return void res.writeHead(400).end(JSON.stringify({ error: "query too short" }));
    let json = cache.get(q);
    if (!json) {
      const upstream = await fetch(`${config.searchIndexUrl}/products/_search?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(1_500),
      });
      if (!upstream.ok) return void res.writeHead(502).end(JSON.stringify({ error: "search unavailable" }));
      json = await upstream.text();
      cache.set(q, json);
    }
    return void res.writeHead(200, { "content-type": "application/json" }).end(json);
  }
  res.writeHead(404).end();
});

process.on("SIGTERM", () => {
  shuttingDown = true; // readiness fails first
  log("info", "SIGTERM received, draining", { delayMs: config.shutdownDelayMs });
  setTimeout(() => {
    server.close(() => process.exit(0));
    server.closeIdleConnections();
  }, config.shutdownDelayMs);
});

server.listen(config.port, "0.0.0.0", () => {
  ready = true;
  log("info", "listening", { port: config.port, memoryLimitBytes: limit, cacheBytes: Math.floor(limit * 0.25) });
});
```

La infraestructura alrededor es declarativa. Un Dockerfile de varias etapas compila el TypeScript en una etapa de compilación y copia solo la salida y las dependencias de producción a una imagen de ejecución delgada que se ejecuta como un usuario que no es root, con `node dist/main.js` como punto de entrada para que el proceso de Node.js reciba las señales directamente. El manifiesto de despliegue fija una solicitud y un límite de memoria, apunta la sonda de vida a `/livez` y la sonda de disponibilidad a `/readyz`, y da un periodo de gracia de terminación más largo que el retraso del apagado más la solicitud más larga.

## Cuándo usarlo

- Operas muchos servicios, sobre todo pequeños, y quieres empaquetarlos densamente en hosts compartidos.
- Quieres despliegues rápidos y repetibles y un escalado automático medido en segundos.
- Los servicios usan distintos lenguajes, entornos de ejecución o versiones de bibliotecas que no deben entrar en conflicto.
- Quieres un artefacto inmutable que se ejecute igual en un portátil, en CI y en producción.
- Puedes invertir en, o comprar, una plataforma de contenedores gestionada.

## Cuándo no usarlo

- Un servicio necesita aislamiento a nivel de hardware por seguridad o cumplimiento, o acceso directo a hardware especial que la plataforma no puede compartir. Considera [Un solo servicio por host](../un-solo-servicio-por-host/) o máquinas virtuales ligeras.
- Las cargas de trabajo son raras, irregulares y de vida corta. Una [Arquitectura sin servidor](../arquitectura-sin-servidor/) puede eliminar por completo el trabajo de la plataforma.
- Tienes dos servicios y ninguna experiencia con contenedores. Una plataforma como servicio o máquinas virtuales simples pueden costar menos atención.
- El servicio es una base de datos con estado y necesidades exigentes de almacenamiento y conmutación por error, y tu equipo no tiene experiencia operándola en un orquestador.
- Te tienta poner varios servicios en un contenedor para ahorrar esfuerzo. Eso pierde el escalamiento, el despliegue y el aislamiento de fallos independientes, que son todo el punto.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Aislamiento de dependencias, sistemas de archivos y recursos | El kernel compartido da un aislamiento más débil que las máquinas virtuales |
| Alta densidad y menor coste de infraestructura | Los orquestadores son plataformas complejas de operar y aprender |
| Arranca en segundos; permite escalamiento y despliegues rápidos | Los límites de recursos deben fijarse y afinarse por servicio |
| La misma imagen inmutable del desarrollo a producción | Las imágenes necesitan parches y escaneo de vulnerabilidades continuos |
| Unidad de despliegue agnóstica del lenguaje y del entorno de ejecución | Las redes, el almacenamiento y la depuración ganan capas nuevas |

La tensión central es la eficiencia contra la fuerza del aislamiento y la complejidad de la plataforma. Los contenedores te dan la mayor parte del aislamiento de los hosts dedicados con mucha mejor densidad y velocidad, por eso se volvieron la unidad de despliegue por defecto para los microservicios. El coste se mueve de las máquinas ociosas a una plataforma sofisticada que alguien debe operar, asegurar y entender. Usa un orquestador gestionado cuando puedas, y reserva las máquinas virtuales dedicadas para las pocas cargas de trabajo que necesitan muros más fuertes.

## Notas de implementación

- **Respeta los límites del contenedor, no los del host.** Los entornos de ejecución leen cada vez más los límites de cgroups automáticamente, pero las cachés, los pools de hilos y los ajustes del heap en tu propio código pueden no hacerlo.
- **Gestiona `SIGTERM` como PID 1.** Ejecuta el servicio como el proceso principal del contenedor (o bajo un init diminuto), no detrás de un shell que se trague las señales.
- **Falla la disponibilidad antes de cerrar.** Los balanceadores de carga y las listas de extremos se actualizan de forma asíncrona; un retraso corto evita errores de conexión durante los despliegues.
- **Registra a la salida estándar** y deja que la plataforma envíe los registros, como recomienda la Twelve-Factor App; consulta [Agregación de registros](../agregación-de-registros/).
- **Usa la [Configuración externalizada](../configuración-externalizada/).** La misma imagen debe ejecutarse en cada entorno.
- **Mantén las imágenes pequeñas y reconstruidas seguido.** Las compilaciones de varias etapas, las imágenes base mínimas y las reconstrucciones regulares reducen la superficie de ataque y el retraso en los parches.
- **Etiqueta de forma inmutable.** Despliega por digest de la imagen o por una etiqueta de versión única, nunca por una etiqueta móvil como `latest`, en línea con la [Infraestructura inmutable](../infraestructura-inmutable/).

## Usos conocidos

- Kubernetes, que surgió de la experiencia de Google con el gestor de clústeres Borg, ejecuta los servicios como contenedores agrupados en pods.
- Amazon Elastic Container Service, Google Cloud Run y Azure Container Apps ejecutan cada instancia de servicio como un contenedor sobre infraestructura gestionada.
- Google ha descrito que ejecutó sus cargas de trabajo internas en contenedores bajo Borg durante más de una década antes de Kubernetes.
- Docker popularizó la imagen de contenedor como el formato de empaquetado estándar, después estandarizado por la Open Container Initiative.

## Patrones relacionados

- [Un solo servicio por host](../un-solo-servicio-por-host/): aislamiento mediante máquinas dedicadas; muros más fuertes, menor densidad, más lento de escalar.
- [Sidecar](../sidecar/): un contenedor auxiliar desplegado junto al contenedor del servicio; extiende un servicio y no es un segundo servicio.
- [Infraestructura inmutable](../infraestructura-inmutable/): los contenedores son su forma más común; reemplaza, nunca parches en su lugar.
- [Configuración externalizada](../configuración-externalizada/): mantiene una imagen válida entre entornos.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): las sondas de vida y de disponibilidad son la forma en que el orquestador juzga a los contenedores.
- [Agregación de registros](../agregación-de-registros/): recolecta la salida estándar de miles de contenedores de vida corta.
- [Arquitectura sin servidor](../arquitectura-sin-servidor/): esconde por completo los contenedores y los hosts detrás de la plataforma.
- [Chasis de microservicios](../chasis-de-microservicios/): un buen lugar para implementar una sola vez los valores por defecto amigables con los contenedores.

## Referencias y lecturas adicionales

- Chris Richardson, «Pattern: Service instance per container», microservices.io. <https://microservices.io/patterns/deployment/service-per-container.html>
- Chris Richardson, *Microservices Patterns: With examples in Java*, Manning, 2018, capítulo 12, «Deploying microservices». <https://www.manning.com/books/microservices-patterns>
- Brendan Burns y David Oppenheimer, «Design Patterns for Container-based Distributed Systems», HotCloud 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, Brian Grant, David Oppenheimer, Eric Brewer y John Wilkes, «Borg, Omega, and Kubernetes», *ACM Queue*, volumen 14, número 1, 2016.
- Abhishek Verma y colegas, «Large-scale cluster management at Google with Borg», EuroSys 2015. <https://research.google/pubs/large-scale-cluster-management-at-google-with-borg/>
- Documentación de Kubernetes, «Pods». <https://kubernetes.io/docs/concepts/workloads/pods/>
- Documentación de Kubernetes, «Pod Lifecycle». <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Documentación de Kubernetes, «Resource Management for Pods and Containers». <https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/>
- Documentación de Docker, «Building best practices». <https://docs.docker.com/build/building/best-practices/>
- Adam Wiggins, «The Twelve-Factor App». <https://12factor.net/>
