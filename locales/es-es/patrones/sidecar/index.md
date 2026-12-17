---
title: Sidecar
slug: sidecar
category: cloud
kind: pattern
summary: Despliega un proceso de apoyo junto a cada instancia de una aplicación, compartiendo su ciclo de vida, su host y sus recursos, para que puedan agregarse capacidades transversales sin cambiar la propia aplicación.
aliases:
  - Contenedor sidecar
  - Acompañante
  - Sidecar container
  - Sidekick
tags:
  - containers
  - kubernetes
  - distributed-systems
  - cross-cutting-concerns
related:
  - embajador
  - contenedor-adaptador
  - malla-de-servicios
  - configuración-externalizada
  - agregación-de-registros
  - chasis-de-microservicios
  - decorador
  - separación-de-responsabilidades
---
# Sidecar

## Resumen

Un sidecar es un proceso auxiliar que se ejecuta junto a tu aplicación, un auxiliar por instancia de la aplicación, en la misma unidad de planificación. Comparte el host, la red y el almacenamiento de la aplicación, arranca y se detiene con ella, y agrega una capacidad de la que la aplicación no quiere hacerse cargo: enviar registros, sincronizar la configuración, terminar TLS, renovar credenciales. La aplicación se mantiene enfocada en su trabajo, y el auxiliar puede escribirse en otro lenguaje, pertenecer a otro equipo y actualizarse en su propio calendario.

## También conocido como

Contenedor sidecar (sidecar container), acompañante (sidekick). El nombre viene del sidecar de una motocicleta: unido a la moto, viaja a donde ella vaya, pero es un asiento separado.

## Intención

Extender y mejorar una aplicación con funcionalidades de apoyo colocándolas en un proceso o contenedor separado que está ubicado junto a la aplicación y comparte su ciclo de vida, manteniendo esas funcionalidades aisladas, reutilizables y desplegables de forma independiente.

## Problema

Digamos que tu servicio de precios necesita su configuración: tasas de impuestos por región, códigos de descuento activos, reglas de redondeo de moneda. Los valores viven en un servicio de configuración central, cambian varias veces al día y deben llegar a cada instancia en ejecución en menos de un minuto. El equipo de precios escribe en el servicio el código de sondeo, la caché, la validación y la lógica de recarga. Luego el servicio de búsqueda, escrito en Python, necesita lo mismo, y su equipo lo vuelve a escribir. El servicio de checkout en Java lo hace una tercera vez, con un error sutil que deja archivos escritos a medias en el disco cuando el proceso se mata a la mitad de una actualización.

Mientras tanto, el equipo de operaciones quiere que cada servicio envíe sus registros al almacén central en el mismo formato y quiere rotar los certificados TLS sin volver a desplegar. Cada uno de estos es un asunto transversal que cada servicio necesita y que no le importa a la lógica de negocio de ningún servicio. Ponerlos dentro de cada aplicación los ata al lenguaje, al ciclo de publicación y al presupuesto de recursos de esa aplicación, y significa que una corrección en el cargador de configuración requiere una publicación de cada servicio de la empresa.

Moverlos a un servidor central compartido tampoco funciona: la carga de la configuración y la recolección de registros necesitan acceso local a los archivos y a la red de la instancia, y un componente central se volvería un cuello de botella y un punto de fallo compartido.

## Contexto y fuerzas

- **Los asuntos transversales se repiten.** El registro, la configuración, los certificados y el proxy parecen iguales entre servicios, pero se reimplementan por lenguaje.
- **La localidad es necesaria.** Muchos auxiliares necesitan el disco local, la red de loopback o el espacio de nombres de procesos de la aplicación, así que deben ejecutarse en el mismo host.
- **Los equipos y los ciclos de publicación difieren.** El equipo de plataforma es dueño del envío de registros; el equipo de producto es dueño de los precios. Acoplar sus publicaciones hace más lentos a ambos.
- **Los recursos deberían contabilizarse por separado.** Quieres que la CPU y la memoria del auxiliar estén limitados para que no pueda dejar sin recursos a la aplicación, y viceversa.
- **Los fallos deberían contenerse.** Un enviador de registros caído no debería tumbar con él al servidor web.
- **Cada auxiliar cuesta.** Un proceso extra por instancia se multiplica entre cientos de pods en memoria, CPU y carga operativa reales.

## Solución

Empaqueta la capacidad de apoyo como su propio proceso (en la práctica, su propia imagen de contenedor) y despliega una copia junto a cada instancia de la aplicación, dentro del mismo grupo atómico de planificación. En [Kubernetes](https://en.wikipedia.org/wiki/Kubernetes) ese grupo es un pod; en máquinas virtuales es un daemon instalado en el mismo lugar. Los contenedores de un pod comparten un espacio de nombres de red, así que se alcanzan entre sí por `localhost`, y pueden compartir volúmenes, así que pueden intercambiar archivos.

Los participantes son:

- **Aplicación principal**: el servicio que entrega valor de negocio. Lee archivos, escucha en puertos y escribe registros como lo haría normalmente.
- **Sidecar**: el auxiliar. Lee o escribe el volumen compartido, hace de proxy del tráfico local o vigila la aplicación, y habla con el mundo exterior por ella.
- **Recursos compartidos**: el espacio de nombres de red, los volúmenes compartidos y a veces el espacio de nombres de procesos, que son los canales entre los dos.
- **Unidad de planificación**: el pod o grupo de host que asegura que el par se coloque, arranque y se detenga junto.

Brendan Burns y David Oppenheimer, quienes describieron el patrón para los contenedores en 2016, enumeran cinco beneficios de poner el auxiliar en su propio contenedor: es una unidad separada de contabilidad de recursos, una unidad separada de empaquetado (para que otro equipo pueda ser su dueño), una unidad de reutilización (un enviador de registros sirve a cualquier aplicación que escriba registros), una frontera de contención de fallos y una unidad de despliegue que puede actualizarse y revertirse de forma independiente. También nombran el coste de ese último beneficio: la matriz de pruebas debe cubrir cada combinación de versiones que pueda aparecer en producción.

El sidecar es el patrón general. Dos especializaciones tienen sus propios nombres: el [Embajador](../embajador/) hace de proxy de las llamadas salientes de la aplicación hacia el mundo, y el [Contenedor adaptador](../contenedor-adaptador/) traduce las salidas de la aplicación a una forma estándar para el mundo. Cualquier otra cosa que aumente la aplicación, como la sincronización de configuración, la rotación de certificados o el envío de registros, es simplemente un sidecar.

## Estructura

```mermaid
flowchart LR
    Src[("Configuration service")]
    subgraph Pod["Pod (shared network and volumes)"]
        Side["Config-sync sidecar"] -- "atomic write" --> Vol[("Shared volume /shared/config")]
        Vol -- "watch and reload" --> App["Pricing service"]
    end
    Src -- "poll with ETag" --> Side
    Client["Callers"] --> App
```

El sidecar sondea el servicio de configuración, valida lo que recibe y lo escribe de forma atómica en un volumen que ambos contenedores montan. El servicio de precios vigila ese archivo y recarga su configuración en memoria cuando cambia. El servicio nunca le habla al servicio de configuración, nunca gestiona su autenticación y nunca necesita saber cómo se sondea. Si el sidecar falla, la aplicación sigue ejecutándose con el último archivo bueno, y la plataforma reinicia el sidecar.

## Ejemplo

El sidecar de abajo sincroniza un documento de configuración JSON desde un servicio central a un volumen compartido. Usa solicitudes HTTP condicionales (`If-None-Match` con un `ETag`) para evitar volver a descargar datos sin cambios, se niega a publicar JSON malformado y escribe mediante un archivo temporal más `rename` para que la aplicación nunca lea un archivo escrito a medias.

```typescript
// config-sync-sidecar.ts: a reusable sidecar, configured per application through environment variables.
import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

const SOURCE_URL = process.env.CONFIG_SOURCE_URL ?? "https://config.internal.example.com/v1/apps/pricing";
const TARGET_FILE = process.env.CONFIG_TARGET_FILE ?? "/shared/config/pricing.json";
const INTERVAL_MS = Number(process.env.SYNC_INTERVAL_MS ?? 15_000);

let lastEtag: string | undefined;

async function syncOnce(): Promise<"updated" | "unchanged"> {
  const response = await fetch(SOURCE_URL, {
    headers: lastEtag ? { "if-none-match": lastEtag } : {},
    signal: AbortSignal.timeout(5_000),
  });
  if (response.status === 304) return "unchanged";
  if (!response.ok) throw new Error(`Config source answered ${response.status}`);

  const text = await response.text();
  JSON.parse(text); // never publish a document the application cannot parse

  await mkdir(path.dirname(TARGET_FILE), { recursive: true });
  const tempFile = `${TARGET_FILE}.${process.pid}.tmp`;
  await writeFile(tempFile, text, "utf-8");
  await rename(tempFile, TARGET_FILE); // atomic within one filesystem
  lastEtag = response.headers.get("etag") ?? undefined;
  return "updated";
}

for (;;) {
  try {
    if ((await syncOnce()) === "updated") console.log(JSON.stringify({ event: "config-updated", file: TARGET_FILE }));
  } catch (error) {
    // Keep the last good file; the application keeps serving.
    console.error(JSON.stringify({ event: "config-sync-failed", error: String(error) }));
  }
  await new Promise((resolve) => setTimeout(resolve, INTERVAL_MS));
}
```

El servicio de precios solo sabe que su configuración es un archivo. Valida el contenido por sí mismo (el sidecar revisa la sintaxis; solo la aplicación conoce el esquema) y conserva la versión anterior si una nueva no es válida.

```typescript
// pricing-config.ts, inside the pricing service
import { watch } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";

export interface PricingConfig {
  currency: string;
  vatRateByRegion: Record<string, number>;
  discountPercentByCode: Record<string, number>;
}

function parsePricingConfig(text: string): PricingConfig {
  const value = JSON.parse(text) as Partial<PricingConfig>;
  if (typeof value.currency !== "string" || !value.vatRateByRegion || !value.discountPercentByCode) {
    throw new Error("Pricing config is missing required fields");
  }
  return value as PricingConfig;
}

export class PricingConfigStore {
  private constructor(private readonly filePath: string, private current: PricingConfig) {}

  static async open(filePath: string): Promise<PricingConfigStore> {
    const store = new PricingConfigStore(filePath, parsePricingConfig(await readFile(filePath, "utf-8")));
    // Watch the directory: rename swaps the file, which ends a watch on the old one.
    watch(path.dirname(filePath), (_event, name) => {
      if (name === path.basename(filePath)) void store.reload();
    });
    return store;
  }

  get config(): PricingConfig {
    return this.current;
  }

  private async reload(): Promise<void> {
    try {
      this.current = parsePricingConfig(await readFile(this.filePath, "utf-8"));
      console.log("Pricing config reloaded");
    } catch (error) {
      console.error("Rejected new pricing config, keeping previous version", error);
    }
  }
}

const store = await PricingConfigStore.open("/shared/config/pricing.json");

export function priceWithVat(netCents: number, region: string, discountCode?: string): number {
  const { vatRateByRegion, discountPercentByCode } = store.config;
  const discount = discountCode ? (discountPercentByCode[discountCode] ?? 0) : 0;
  const discounted = Math.round(netCents * (1 - discount / 100));
  return Math.round(discounted * (1 + (vatRateByRegion[region] ?? 0)));
}
```

En el despliegue, el pod lista ambos contenedores y un volumen `emptyDir` montado en `/shared/config` en cada uno. El sidecar recibe la URL y las credenciales del servicio de configuración; el servicio de precios no recibe ninguna de las dos. Declarar el sidecar como un contenedor sidecar nativo (un init container con `restartPolicy: Always`, introducido en Kubernetes 1.28 y habilitado de forma predeterminada desde la 1.29) garantiza que arranque antes que el servicio de precios, para que el primer archivo exista cuando se ejecute `PricingConfigStore.open`. En clústeres más antiguos, agrega una compuerta de preparación o haz que la aplicación espere brevemente el archivo.

## Cuándo usarlo

- Varios servicios en distintos lenguajes necesitan la misma capacidad de apoyo, y quieres una sola implementación.
- La capacidad necesita acceso local a la aplicación: sus archivos, su red de loopback o sus procesos.
- Otro equipo es dueño de la capacidad y quiere publicarla de forma independiente.
- Necesitas agregar comportamiento a una aplicación que no puedes modificar, como un binario de terceros o un servicio heredado.
- Quieres aislar el uso de recursos y los fallos del auxiliar de los de la aplicación.

## Cuándo no usarlo

- La capacidad está fuertemente ligada a la lógica de la aplicación o necesita datos dentro del proceso; una biblioteca o un módulo del framework es más simple y más rápido.
- La comunicación entre procesos agregaría una latencia que la aplicación no se puede permitir en un camino crítico.
- La aplicación es pequeña, de un solo lenguaje y la mantiene un equipo; una biblioteca compartida o un [Chasis de microservicios](../chasis-de-microservicios/) da la misma reutilización con menos maquinaria en movimiento.
- El auxiliar debe escalar de forma independiente de la aplicación (por ejemplo, un traductor por lotes pesado). Ejecútalo como su propio servicio en su lugar.
- Estarías ejecutando docenas de sidecars por pod. En ese punto, la carga de memoria y la coordinación del arranque normalmente piden un agente a nivel de nodo (un DaemonSet en Kubernetes) o una [Malla de servicios](../malla-de-servicios/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las funcionalidades transversales se escriben una vez y se reutilizan entre lenguajes | Un proceso extra por instancia, multiplicado por toda la flota |
| Publicación, reversión y propiedad independientes | Las combinaciones de versiones de la app y el sidecar multiplican la matriz de pruebas |
| Los límites de recursos y los fallos se aíslan por contenedor | El orden de arranque y de apagado necesita una gestión explícita |
| Funciona para aplicaciones que no puedes cambiar | La comunicación mediante archivos o loopback es más lenta que una llamada a función |
| Mantiene el código de la aplicación enfocado en la lógica de negocio | Depurar abarca dos procesos, dos flujos de registros y dos imágenes |

La tensión central está entre el aislamiento y la carga extra. Cada sidecar te compra una costura limpia: código separado, equipo separado, despliegue separado, fallo separado. Cada costura también cuesta memoria, latencia y coordinación, y esos costes se multiplican por el número de pods. Elige los sidecars para los asuntos que de verdad atraviesan muchos servicios y necesitan localidad, y mantén angosta y estable la interfaz entre la aplicación y el sidecar: un formato de archivo, un puerto local, una ruta de registros.

## Notas de implementación

- **Diseña un contrato angosto.** La ruta del volumen compartido, el formato de archivo o el puerto local es una API. Versiónala como tal.
- **Gestiona el ciclo de vida de forma explícita.** Usa el soporte nativo de sidecars donde esté disponible para que los sidecars arranquen primero y se detengan al final. Para los procesos por lotes, asegúrate de que un sidecar de larga duración no impida que el proceso termine.
- **Fija solicitudes y límites de recursos para cada contenedor.** Un sidecar glotón puede dejar sin recursos a la aplicación, y sus límites deberían reflejar su pico real, no una suposición.
- **Degrada con elegancia.** La aplicación debería seguir ejecutándose con el último estado bueno cuando el sidecar falla, como en el ejemplo de arriba.
- **Prefiere los agentes a nivel de nodo para el trabajo de todo el nodo.** Recolectar los registros de cada contenedor de un host a menudo es más barato con un agente por nodo que con un sidecar por pod.
- **Prueba por separado y en conjunto.** Prueba el sidecar contra una fuente simulada y la aplicación contra un archivo estático, luego ejecuta una prueba de humo combinada para el par de versiones que vas a desplegar.

## Usos conocidos

- Burns y Oppenheimer describen dos sidecars comunes en Google: un «logsaver» que transmite los registros locales de un servidor web al almacenamiento del clúster, y un sincronizador de contenido que llena el disco de un servidor web desde un repositorio git o un sistema de gestión de contenido. La imagen git-sync del proyecto Kubernetes es un ejemplo público del segundo.
- Fluent Bit y Fluentd a menudo se despliegan como sidecars de registro cuando la recolección a nivel de nodo no es posible.
- Istio y Linkerd inyectan un sidecar proxy en cada pod para formar una [Malla de servicios](../malla-de-servicios/).
- Dapr ejecuta un sidecar por aplicación que expone la gestión de estado, la publicación/suscripción y la invocación de servicios por HTTP y gRPC locales.
- El OpenTelemetry Collector puede ejecutarse como un sidecar para recibir la telemetría de la aplicación de forma local y exportarla.

## Patrones relacionados

- [Embajador](../embajador/): un sidecar especializado en hacer de proxy de las conexiones salientes hacia servicios remotos.
- [Contenedor adaptador](../contenedor-adaptador/): un sidecar especializado en presentar las salidas de la aplicación en un formato estándar.
- [Malla de servicios](../malla-de-servicios/): sidecars proxy en cada pod, gestionados por un plano de control central.
- [Configuración externalizada](../configuración-externalizada/): mantiene la configuración fuera de la compilación; un sidecar de sincronización de configuración es una forma de entregarla.
- [Agregación de registros](../agregación-de-registros/): el destino que alimenta un sidecar de envío de registros.
- [Chasis de microservicios](../chasis-de-microservicios/): la alternativa dentro del proceso, un framework compartido que proporciona las mismas funcionalidades transversales dentro de cada servicio.
- [Decorador](../decorador/): el análogo a nivel de objetos, que envuelve un componente para agregar comportamiento sin cambiarlo.
- [Separación de responsabilidades](../separación-de-responsabilidades/): el principio que un sidecar aplica a nivel de procesos.

## Referencias y lecturas adicionales

- Brendan Burns y David Oppenheimer, «Design patterns for container-based distributed systems», 8th USENIX Workshop on Hot Topics in Cloud Computing (HotCloud 16), 2016. <https://www.usenix.org/conference/hotcloud16/workshop-program/presentation/burns>
- Brendan Burns, *Designing Distributed Systems: Patterns and Paradigms for Scalable, Reliable Services*, O'Reilly Media, 2018, capítulo 2, «The Sidecar Pattern».
- Microsoft, «Sidecar pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sidecar>
- Brendan Burns, «The Distributed System ToolKit: Patterns for Composite Containers», blog de Kubernetes, 2015. <https://kubernetes.io/blog/2015/06/the-distributed-system-toolkit-patterns/>
- Documentación de Kubernetes, «Sidecar Containers». <https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/>
- Documentación de Kubernetes, «Pods». <https://kubernetes.io/docs/concepts/workloads/pods/>
- Chris Richardson, «Pattern: Sidecar», microservices.io. <https://microservices.io/patterns/deployment/sidecar.html>
- Documentación de Istio, «Architecture». <https://istio.io/latest/docs/ops/deployment/architecture/>
