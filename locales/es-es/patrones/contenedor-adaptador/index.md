---
title: Contenedor adaptador
slug: contenedor-adaptador
category: cloud
kind: pattern
summary: Ejecuta un contenedor auxiliar junto a una aplicación que traduzca las salidas idiosincráticas de la aplicación, como métricas, registros o señales de salud, a la interfaz estándar que espera el resto de la plataforma.
aliases:
  - Sidecar adaptador
  - Exportador
  - Adapter Container
  - Adapter sidecar
  - Exporter
tags:
  - containers
  - kubernetes
  - observability
  - interoperability
related:
  - sidecar
  - embajador
  - adaptador
  - traductor-de-mensajes
  - métricas-de-aplicación
  - agregación-de-registros
  - monitorización-de-extremos-de-salud
  - capa-anticorrupción
---
# Contenedor adaptador

## Resumen

Un contenedor adaptador se ejecuta junto a una aplicación y presenta esa aplicación al mundo exterior mediante una interfaz estándar. La aplicación sigue exponiendo lo que siempre ha expuesto (una página de estado propietaria, un formato de registro personalizado, un extremo JMX), y el adaptador lee esa salida y la vuelve a exponer en la forma que esperan tus sistemas de supervisión, de registro o de revisión de salud. Es el primo a nivel de procesos del [Adaptador](../adaptador/) orientado a objetos y un [Sidecar](../sidecar/) especializado.

## También conocido como

Sidecar adaptador (adapter sidecar). En el ecosistema de Prometheus, a un adaptador que convierte las estadísticas nativas de un sistema en métricas de Prometheus se le llama «exportador» (exporter).

## Intención

Hacer que un conjunto heterogéneo de aplicaciones parezca uniforme ante la plataforma que las opera, sin modificar las aplicaciones, poniendo la lógica de traducción en un contenedor separado que comparte el host y el ciclo de vida de la aplicación.

## Problema

Tu almacén ejecuta un servicio de guías de envío que se le compró a un proveedor hace diez años. Controla una flota de impresoras de guías en los andenes de carga. Funciona, pero es anterior a tu plataforma de observabilidad. Cada otro servicio expone métricas en `/metrics` en el formato de texto de [Prometheus](https://en.wikipedia.org/wiki/Prometheus_(software)), escribe registros en JSON y responde a una sonda de salud estándar. El servicio de guías expone una sola página de estado en JSON con sus propios nombres de campos, escribe registros de texto plano de varias líneas y no tiene ningún extremo de salud.

El equipo de operaciones quiere un panel de la profundidad de la cola de las impresoras y una alerta cuando se disparen los trabajos fallidos, porque una impresora atascada en el andén 3 retrasa a cada camión que viene detrás. No puedes cambiar el código del proveedor. Podrías enseñarle al sistema de supervisión a entender esta única página de estado, pero entonces el sistema de supervisión guarda código de análisis específico de la aplicación, y el siguiente sistema heredado necesitará su propio caso especial, y el que siga también.

Lo que quieres es que el servicio de guías *se vea como* cualquier otro servicio desde fuera, mientras sigue siendo exactamente lo que es por dentro.

## Contexto y fuerzas

- **La plataforma quiere una sola interfaz.** La supervisión, el registro y la revisión de salud escalan solo si cada carga de trabajo habla el mismo protocolo y formato.
- **Las aplicaciones son heterogéneas.** El software heredado, los productos de proveedores y los componentes de código abierto exponen cada uno la telemetría a su manera.
- **Algún código no puede cambiar.** A los binarios de proveedores y a los sistemas heredados congelados no se les puede enseñar un formato nuevo.
- **La lógica de traducción necesita un hogar.** Dentro de la aplicación es imposible; dentro del sistema de supervisión rompe la [separación de responsabilidades](https://en.wikipedia.org/wiki/Separation_of_concerns) y hace crecer un caso especial por aplicación.
- **La traducción necesita acceso local.** El adaptador debe llegar al puerto de loopback, a los archivos de registro o a los sockets de la aplicación, así que debe ejecutarse en el mismo host.
- **La fidelidad está en riesgo.** Cada traducción puede perder información o tergiversar la semántica, como tratar un gauge como un contador.

## Solución

Despliega un pequeño contenedor junto a la aplicación, en el mismo pod o grupo de host, cuyo único trabajo es traducir. Lee la salida nativa de la aplicación por `localhost` o un volumen compartido, la convierte y expone el resultado en la forma estándar de la plataforma. La plataforma solo le habla a la interfaz estándar del adaptador y nunca conoce la nativa de la aplicación.

Los participantes son:

- **Aplicación principal**: sin cambios. Expone la telemetría o las interfaces en su propio formato.
- **Contenedor adaptador**: lee la interfaz nativa, asigna nombres, unidades y semánticas, y atiende la interfaz estandarizada.
- **Canal compartido**: la red de loopback, un volumen compartido con archivos de registro o un socket de dominio Unix.
- **Consumidor de la plataforma**: el recolector de supervisión, el colector de registros o el sondeador de salud que espera la interfaz estándar.

Los tres patrones de contenedores de un solo nodo de Burns y Oppenheimer difieren por dirección. Un sidecar simple aumenta la aplicación. Un [Embajador](../embajador/) le presenta el mundo exterior a la aplicación en una forma simplificada, típicamente para las llamadas salientes. Un adaptador hace lo contrario: en palabras del artículo, los adaptadores «present the outside world with a simplified, homogenized view of an application» (le presentan al mundo exterior una vista simplificada y homogeneizada de una aplicación).

El contenedor adaptador también es distinto del [Traductor de mensajes](../traductor-de-mensajes/), que convierte los formatos de los mensajes entre aplicaciones dentro de un flujo de integración, y de la [Capa anticorrupción](../capa-anticorrupción/), que protege un modelo de dominio de uno ajeno. El asunto del contenedor adaptador es operativo: hacer que una carga de trabajo pueda operarse con herramientas compartidas.

## Estructura

```mermaid
flowchart LR
    subgraph Pod["Pod (shared network and volumes)"]
        App["Label service (vendor)"] -- "GET 127.0.0.1:8080/status (custom JSON)" --> Ad["Metrics adapter"]
        App -- "plain-text logs" --> Logs[("Shared volume /var/log/labels")]
    end
    Prom["Monitoring scraper"] -- "GET :9102/metrics" --> Ad
```

El recolector de supervisión ve un extremo `/metrics` estándar en el puerto 9102. Cuando recolecta, el adaptador obtiene el JSON de estado del proveedor por loopback, traduce cada campo a una métrica con nombre, tipo y etiquetas, y devuelve el resultado. El servicio de guías no sabe que se le está observando de esta forma. Un segundo adaptador podría leer el volumen de registros y emitir líneas JSON estructuradas para el colector de registros, siguiendo la misma idea.

## Ejemplo

La página de estado del proveedor devuelve JSON como `{"uptime_s": 86400, "printers": [{"name": "dock-3", "state": "JAMMED", "printed": 12034, "failed": 41, "queue": 17}]}`. El adaptador lo traduce en cada recolección. Traducir en el momento de la recolección, en lugar de con un temporizador, significa que las métricas siempre están tan frescas como la recolección y el adaptador no guarda ningún estado.

```typescript
// label-metrics-adapter.ts: runs as a second container in the label service's pod.
import { createServer } from "node:http";

interface VendorPrinter {
  name: string;
  state: "READY" | "PRINTING" | "JAMMED" | "OFFLINE";
  printed: number; // lifetime count
  failed: number;  // lifetime count
  queue: number;   // jobs waiting now
}

interface VendorStatus {
  uptime_s: number;
  printers: VendorPrinter[];
}

type MetricType = "counter" | "gauge";
interface Sample { labels: Record<string, string>; value: number }
interface Metric { name: string; help: string; type: MetricType; samples: Sample[] }

const VENDOR_STATUS_URL = process.env.VENDOR_STATUS_URL ?? "http://127.0.0.1:8080/status";
const PRINTER_STATES: VendorPrinter["state"][] = ["READY", "PRINTING", "JAMMED", "OFFLINE"];

function escapeLabel(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n");
}

function render(metrics: Metric[]): string {
  const lines: string[] = [];
  for (const metric of metrics) {
    lines.push(`# HELP ${metric.name} ${metric.help}`, `# TYPE ${metric.name} ${metric.type}`);
    for (const { labels, value } of metric.samples) {
      const labelText = Object.entries(labels).map(([k, v]) => `${k}="${escapeLabel(v)}"`).join(",");
      lines.push(`${metric.name}${labelText ? `{${labelText}}` : ""} ${value}`);
    }
  }
  return lines.join("\n") + "\n";
}

function translate(status: VendorStatus): Metric[] {
  const perPrinter = (pick: (p: VendorPrinter) => number): Sample[] =>
    status.printers.map((p) => ({ labels: { printer: p.name }, value: pick(p) }));

  return [
    { name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 1 }] },
    { name: "label_service_uptime_seconds", help: "Seconds since the label service started.", type: "gauge", samples: [{ labels: {}, value: status.uptime_s }] },
    { name: "label_jobs_printed_total", help: "Label jobs printed successfully.", type: "counter", samples: perPrinter((p) => p.printed) },
    { name: "label_jobs_failed_total", help: "Label jobs that failed.", type: "counter", samples: perPrinter((p) => p.failed) },
    { name: "label_queue_depth", help: "Label jobs waiting per printer.", type: "gauge", samples: perPrinter((p) => p.queue) },
    {
      name: "label_printer_state",
      help: "1 for the printer's current state, 0 otherwise.",
      type: "gauge",
      samples: status.printers.flatMap((p) =>
        PRINTER_STATES.map((state) => ({ labels: { printer: p.name, state: state.toLowerCase() }, value: p.state === state ? 1 : 0 })),
      ),
    },
  ];
}

async function scrapeVendor(): Promise<Metric[]> {
  try {
    const response = await fetch(VENDOR_STATUS_URL, { signal: AbortSignal.timeout(2_000) });
    if (!response.ok) throw new Error(`Vendor status answered ${response.status}`);
    return translate((await response.json()) as VendorStatus);
  } catch (error) {
    console.error("label adapter: vendor status unavailable", error);
    // Report "down" instead of failing the scrape, so alerts can fire on it.
    return [{ name: "label_service_up", help: "Whether the vendor status page answered.", type: "gauge", samples: [{ labels: {}, value: 0 }] }];
  }
}

createServer(async (req, res) => {
  if (req.method !== "GET" || req.url !== "/metrics") {
    res.writeHead(404).end();
    return;
  }
  const body = render(await scrapeVendor());
  res.writeHead(200, { "content-type": "text/plain; version=0.0.4; charset=utf-8" });
  res.end(body);
}).listen(Number(process.env.METRICS_PORT ?? 9102));
```

Usarlo no requiere nada del servicio de guías. El equipo de operaciones añade el pod a la configuración de recolección (o lo anota, según cómo funcione el descubrimiento en tu clúster) y escribe la alerta que quería en el lenguaje habitual de la plataforma. Esta es la misma salida revisada en una prueba unitaria, que es donde se detectan la mayoría de los errores de los adaptadores:

```typescript
import assert from "node:assert/strict";

const sample: VendorStatus = {
  uptime_s: 86_400,
  printers: [{ name: "dock-3", state: "JAMMED", printed: 12_034, failed: 41, queue: 17 }],
};

const text = render(translate(sample));
assert.match(text, /^label_jobs_failed_total\{printer="dock-3"\} 41$/m);
assert.match(text, /^label_printer_state\{printer="dock-3",state="jammed"\} 1$/m);
assert.match(text, /^# TYPE label_queue_depth gauge$/m);
```

Fíjate en las decisiones semánticas que toma el adaptador. Los recuentos de toda la vida se vuelven contadores con un sufijo `_total`, para que funcionen las consultas de tasa. La longitud actual de la cola se vuelve un gauge. El estado enumerado de la impresora se vuelve un gauge por cada estado posible, que es la forma convencional de representar un enum para que «cuánto tiempo lleva atascado el andén 3» sea una consulta simple. Estas decisiones son el valor real del adaptador, y son lo que un proxy genérico no puede hacer por ti.

## Cuándo usarlo

- Operas aplicaciones que no puedes modificar (productos de proveedores, sistemas heredados, componentes de código abierto) que exponen la telemetría en formatos no estándar.
- Tu plataforma estandariza una interfaz para las métricas, los registros o la salud, y quieres que cada carga de trabajo la cumpla.
- Varias instancias del mismo tipo de aplicación necesitan la misma traducción, así que una imagen de adaptador puede reutilizarse entre ellas.
- La traducción necesita acceso local al puerto, los archivos o los sockets de la aplicación.
- Quieres mantener el análisis específico de cada aplicación fuera de los componentes compartidos de la plataforma.

## Cuándo no usarlo

- Eres dueño de la aplicación y puedes añadir la interfaz estándar directamente, por ejemplo, con una biblioteca de métricas. La instrumentación nativa es más barata y más fiel.
- La plataforma ya admite bien el formato nativo de la aplicación (muchos colectores leen directamente los formatos comunes).
- La traducción pierde tanto que el resultado engaña más de lo que informa; arregla la fuente en su lugar.
- Un traductor central puede hacer el trabajo sin acceso local, y la carga extra por pod de un adaptador no se justifica.
- Lo que se adapta son datos de negocio que fluyen entre servicios. Ese es un trabajo para un [Traductor de mensajes](../traductor-de-mensajes/) o una [Capa anticorrupción](../capa-anticorrupción/), no para un adaptador operativo.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las aplicaciones heterogéneas parecen uniformes ante las herramientas compartidas | Otro contenedor por instancia que ejecutar, asegurar y actualizar |
| Sin cambios en la aplicación, lo que conviene al código de proveedores y heredado | La traducción puede perder detalle o equivocarse en la semántica |
| La lógica de traducción está aislada, se puede probar y se puede reutilizar | El adaptador debe seguir los cambios del formato nativo de la aplicación |
| Los componentes de la plataforma se mantienen libres de casos especiales por aplicación | Dos saltos para observar una aplicación, dos cosas que pueden fallar |
| Distintos equipos pueden ser dueños de la aplicación y del adaptador | La instrumentación nativa, cuando es posible, es más simple y más precisa |

La tensión central está entre la uniformidad y la fidelidad. El adaptador hace que todo parezca igual, que es lo que permite que un panel, un conjunto de reglas de alerta y un runbook de guardia cubran toda la flota. Pero solo puede exponer lo que la aplicación revela, y cada asignación es una interpretación. Mantén honesto al adaptador informando de forma explícita de sus propios fallos (el gauge `label_service_up` de arriba), probando la asignación contra salidas reales capturadas y prefiriendo la instrumentación nativa siempre que seas dueño del código.

## Notas de implementación

- **Sé sin estado donde puedas.** Traducir bajo demanda evita las cachés que se desactualizan y hace que el adaptador se pueda reiniciar trivialmente.
- **Reporta por separado la salud del adaptador y la de la aplicación.** Una recolección fallida de la aplicación debería producir una señal de «caído», no un extremo faltante que parezca que el propio adaptador está roto.
- **Fija el formato nativo.** Captura muestras reales de la salida de la aplicación como fixtures de prueba, y ejecútalas en cada cambio del adaptador y en cada actualización de la aplicación.
- **Cuida la cardinalidad.** Las etiquetas tomadas de valores sin límite (IDs de pedido, IDs de persona usuaria) hacen explotar el número de métricas. Asigna solo dimensiones acotadas.
- **Usa primero los exportadores existentes.** Muchos sistemas ya tienen adaptadores mantenidos; escribe el tuyo solo para software interno u oscuro.
- **Los adaptadores de registros siguen la misma forma.** Sigue un volumen compartido, analiza los registros de varias líneas, emite JSON estructurado a la salida estándar y deja que el colector a nivel de nodo lo recoja.

## Usos conocidos

- El proyecto Prometheus y su comunidad mantienen muchos exportadores, como mysqld_exporter para MySQL, que se ejecutan junto a un sistema o cerca de él y traducen sus estadísticas nativas a métricas de Prometheus.
- Burns y Oppenheimer dan la normalización de las interfaces de supervisión como el ejemplo canónico, señalando que las aplicaciones exportan métricas mediante muchos mecanismos (JMX, statsd y otros).
- El OpenTelemetry Collector puede ejecutarse como un sidecar con receptores para muchos formatos nativos, exportando la telemetría en un protocolo estándar.
- Fluent Bit y Fluentd se usan comúnmente para analizar formatos de registro específicos de las aplicaciones y convertirlos en registros estructurados.

## Patrones relacionados

- [Sidecar](../sidecar/): el patrón general; un contenedor adaptador es un sidecar cuyo propósito es la traducción hacia el mundo exterior.
- [Embajador](../embajador/): la imagen espejo, que simplifica el mundo exterior para la aplicación en lugar de simplificar la aplicación para el mundo exterior.
- [Adaptador](../adaptador/): el patrón a nivel de objetos que convierte una interfaz en otra dentro de un proceso.
- [Traductor de mensajes](../traductor-de-mensajes/): convierte los formatos de datos entre aplicaciones en un sistema de mensajería.
- [Métricas de aplicación](../métricas-de-aplicación/): la telemetría estandarizada que produce un adaptador de métricas.
- [Agregación de registros](../agregación-de-registros/): el almacén central que alimentan los adaptadores de registros.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): un adaptador puede sintetizar un extremo de salud estándar para una aplicación que no tiene ninguno.
- [Capa anticorrupción](../capa-anticorrupción/): traducción a nivel del modelo de dominio en lugar del nivel operativo.

## Referencias y lecturas adicionales

- Brendan Burns y David Oppenheimer, «Design patterns for container-based distributed systems», 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, capítulo 4, «Adapters».
- Brendan Burns, «The Distributed System ToolKit: Patterns for Composite Containers», blog de Kubernetes, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Documentación de Prometheus, «Exporters and integrations». <https://prometheus.io/docs/instrumenting/exporters/>
- Documentación de Prometheus, «Exposition formats». <https://prometheus.io/docs/instrumenting/exposition_formats/>
- Documentación de OpenTelemetry, «Collector». <https://opentelemetry.io/docs/collector/>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994, «Adapter».
- Wikipedia, «Adapter pattern». <https://en.wikipedia.org/wiki/Adapter_pattern>
