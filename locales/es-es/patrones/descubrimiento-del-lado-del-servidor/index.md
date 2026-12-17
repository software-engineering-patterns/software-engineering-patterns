---
title: Descubrimiento del lado del servidor
slug: descubrimiento-del-lado-del-servidor
category: microservices
kind: pattern
summary: Los clientes envían solicitudes a un enrutador o balanceador de carga en una dirección bien conocida, y ese enrutador consulta el registro de servicios y reenvía cada solicitud a una instancia sana.
aliases:
  - Descubrimiento de servicios del lado del servidor
  - Server-Side Discovery
  - Server-Side Service Discovery
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
  - infrastructure
related:
  - registro-de-servicios
  - descubrimiento-del-lado-del-cliente
  - registro-por-terceros
  - pasarela-de-api
  - malla-de-servicios
  - sidecar
  - monitorización-de-extremos-de-salud
---
# Descubrimiento del lado del servidor

## Resumen

En el descubrimiento del lado del servidor, un cliente llama a un servicio a través de un enrutador (a menudo un [balanceador de carga](https://en.wikipedia.org/wiki/Load_balancing_(computing))) en una dirección estable. El enrutador consulta el [Registro de servicios](../registro-de-servicios/), elige una instancia sana y reenvía la solicitud. Los clientes no contienen ninguna lógica de descubrimiento: solo llaman a un nombre.

## También conocido como

Descubrimiento de servicios del lado del servidor (Server-Side Service Discovery). En la práctica aparece con nombres de productos: un Service de Kubernetes, un grupo de destinos de un balanceador de carga en la nube o un proxy con upstreams dinámicos.

## Intención

Mantener el descubrimiento y el balanceo de carga fuera del código de los clientes colocándolos en una infraestructura compartida, para que cualquier cliente en cualquier lenguaje pueda alcanzar cualquier servicio a través de una dirección fija.

## Problema

Una aseguradora opera servicios en Java, Python, Go y Node.js, más unos cuantos productos de proveedores que no puede modificar. El servicio de Cotizaciones necesita llamar a Suscripción; un proceso por lotes en Python necesita llamar a Pólizas; un producto empaquetado de reclamaciones necesita llamar a Documentos.

Las instancias de cada uno de estos servicios van y vienen. Con el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/), cada una de estas partes que llaman necesitaría una biblioteca de descubrimiento que hable el protocolo del registro, guarde en caché las listas de instancias, balancee la carga y expulse a las instancias que fallan, en cuatro lenguajes, consistentes entre sí, e imposible para el producto del proveedor. El equipo de plataforma quiere que cada quien llama pueda decir `http://underwriting/` y que la solicitud caiga en una instancia sana, con la lógica mantenida en exactamente un lugar.

## Contexto y fuerzas

- **Clientes heterogéneos.** Servicios en muchos lenguajes, y algo de código que no puedes cambiar.
- **Las instancias son dinámicas.** El conjunto de instancias sanas cambia constantemente.
- **El control central es atractivo.** Un lugar para la política de balanceo de carga, TLS, los límites de conexiones y las métricas.
- **Cada salto cuesta.** Un enrutador en el camino añade latencia y debe escalar con el tráfico.
- **El enrutador debe ser de alta disponibilidad.** Si falla, cada cliente de ese servicio falla.
- **Las plataformas ya proporcionan enrutadores.** Los orquestadores de contenedores y las nubes incluyen balanceadores de carga que se integran con sus propios registros.

## Solución

Coloca un enrutador entre los clientes y las instancias de los servicios. El enrutador tiene una dirección estable, normalmente un nombre DNS o una IP virtual, por servicio o por grupo de servicios. Los clientes envían las solicitudes a esa dirección. El enrutador mantiene una vista actualizada de las instancias sanas, obtenida del registro de servicios o directamente de la plataforma de despliegue, y reenvía cada solicitud (o cada conexión nueva) a una de ellas usando su política de balanceo de carga.

El enrutador puede estar en distintos lugares:

- **Un balanceador de carga dedicado** por servicio o compartido por muchos, como un balanceador de carga de aplicaciones en la nube.
- **Un proxy a nivel de nodo** en cada host, como kube-proxy de Kubernetes, que programa el kernel para traducir la IP virtual de un servicio a la IP de un pod.
- **Un proxy sidecar** junto a cada instancia, como en una [Malla de servicios](../malla-de-servicios/). La aplicación llama a localhost, y el [Sidecar](../sidecar/) hace el descubrimiento y el balanceo fuera del proceso.

Las instancias normalmente entran al registro mediante el [Registro por terceros](../registro-por-terceros/), porque la plataforma que las arranca ya conoce sus direcciones. El [Autorregistro](../autorregistro/) también funciona.

Los participantes son:

- **Cliente**: cualquier proceso, sin conocimiento de las instancias, que llama a una dirección estable.
- **Enrutador o balanceador de carga**: resuelve el servicio a instancias y reenvía el tráfico.
- **Registro de servicios**: la fuente de las ubicaciones y la salud de las instancias.
- **Instancias de servicio**: los destinos.
- **Revisor de salud**: a menudo parte del enrutador, quita las instancias que fallan las sondas.

La diferencia con el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) es dónde ocurren la búsqueda y la selección: en una infraestructura compartida en lugar de en cada cliente. La diferencia con una [Pasarela de API](../pasarela-de-api/) es el propósito: una pasarela es un punto de entrada público que también autentica, compone y traduce APIs para los clientes externos, mientras que el descubrimiento del lado del servidor trata de enrutar cualquier solicitud, normalmente interna, a una instancia. Una pasarela con frecuencia usa el descubrimiento del lado del servidor para alcanzar los backends.

## Estructura

```mermaid
flowchart LR
    C1[Quotes service<br/>Java] --> LB
    C2[Batch job<br/>Python] --> LB
    LB["Router / load balancer<br/>underwriting.internal"]
    REG[(Service registry)]
    LB -- "watch(underwriting)" --> REG
    LB --> U1[Underwriting 10.0.1.12]
    LB --> U2[Underwriting 10.0.2.40]
    LB --> U3[Underwriting 10.0.3.7]
    U1 -. registered by platform .-> REG
    U2 -. registered by platform .-> REG
    U3 -. registered by platform .-> REG
```

Los clientes conocen solo `underwriting.internal`. El enrutador vigila el registro, mantiene la lista de instancias sanas y reparte las solicitudes entre ellas. Cuando una instancia muere, el enrutador deja de enviarle tráfico; los clientes nunca notan nada excepto quizá una solicitud fallida.

## Ejemplo

La mayoría de los equipos usan un enrutador existente (un balanceador de carga en la nube, kube-proxy, Envoy, NGINX, HAProxy) en lugar de escribir uno. El enrutador de abajo es deliberadamente pequeño, para mostrar la mecánica: vigila el registro, revisa por sí mismo la salud de las instancias y hace de proxy para las solicitudes HTTP con round robin. El código cliente al final muestra el punto del patrón: no contiene nada sobre el descubrimiento.

```typescript
interface Instance {
  id: string;
  url: string;
}

interface RegistryClient {
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

class UpstreamPool {
  private instances: Instance[] = [];
  private readonly unhealthy = new Set<string>();
  private next = 0;

  constructor(
    private readonly service: string,
    private readonly registry: RegistryClient,
  ) {}

  async start(): Promise<void> {
    void this.watchRegistry();
    setInterval(() => void this.probeAll(), 5_000);
  }

  private async watchRegistry(): Promise<void> {
    let index = -1;
    for (;;) {
      try {
        const result = await this.registry.watch(this.service, index);
        this.instances = result.instances;
        index = result.index;
      } catch {
        await new Promise((r) => setTimeout(r, 2_000)); // keep the last known list
      }
    }
  }

  // Active health checks, independent of what the registry says.
  private async probeAll(): Promise<void> {
    await Promise.all(
      this.instances.map(async (i) => {
        try {
          const res = await fetch(`${i.url}/health/ready`, { signal: AbortSignal.timeout(1_000) });
          if (res.ok) this.unhealthy.delete(i.id);
          else this.unhealthy.add(i.id);
        } catch {
          this.unhealthy.add(i.id);
        }
      }),
    );
  }

  pick(): Instance | undefined {
    const healthy = this.instances.filter((i) => !this.unhealthy.has(i.id));
    if (healthy.length === 0) return undefined;
    return healthy[this.next++ % healthy.length];
  }
}

export function createRouter(pools: Map<string, UpstreamPool>) {
  // The service name comes from the Host header, e.g. "underwriting.internal".
  return async (req: Request): Promise<Response> => {
    const host = (req.headers.get("host") ?? "").split(":")[0]!;
    const pool = pools.get(host.replace(/\.internal$/, ""));
    if (!pool) return new Response(`Unknown service ${host}`, { status: 404 });

    const instance = pool.pick();
    if (!instance) return new Response("No healthy upstream", { status: 503 });

    const url = new URL(req.url);
    const hasBody = req.method !== "GET" && req.method !== "HEAD";
    const headers = new Headers(req.headers);
    headers.delete("host"); // the upstream gets its own Host header
    headers.set("x-forwarded-host", host);
    try {
      return await fetch(instance.url + url.pathname + url.search, {
        method: req.method,
        headers,
        body: hasBody ? await req.arrayBuffer() : undefined,
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      return new Response("Upstream unavailable", { status: 502 });
    }
  };
}

// Router startup
declare const registry: RegistryClient;
const pools = new Map<string, UpstreamPool>();
for (const service of ["underwriting", "policies", "documents"]) {
  const pool = new UpstreamPool(service, registry);
  await pool.start();
  pools.set(service, pool);
}
export const route = createRouter(pools);

// Client code in the Quotes service: no registry, no load balancer, just a name.
interface RiskAssessment { riskClass: "A" | "B" | "C"; premiumFactor: number }

export async function assessRisk(applicantId: string): Promise<RiskAssessment> {
  const res = await fetch("http://underwriting.internal/assessments", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ applicantId, product: "home-contents" }),
    signal: AbortSignal.timeout(3_000),
  });
  if (!res.ok) throw new Error(`Underwriting returned ${res.status}`);
  return (await res.json()) as RiskAssessment;
}
```

El enrutador combina dos fuentes de verdad: el registro le dice qué instancias existen, y sus propias sondas le dicen cuáles están listas ahora mismo. Esa combinación también es común en los balanceadores de carga de producción, porque una entrada del registro puede estar desactualizada por segundos mientras que una sonda fallida es actual. La función `assessRisk` sería idéntica en Python, en Go o en un producto de un proveedor configurado con una URL, que es todo el argumento a favor del patrón.

## Cuándo usarlo

- Los clientes están escritos en muchos lenguajes, o incluyen software que no puedes modificar.
- Tu plataforma ya lo proporciona: los Services de Kubernetes, los balanceadores de carga en la nube integrados con los grupos de escalado automático o una malla de servicios.
- Quieres que un equipo de plataforma gestione de forma central las políticas de balanceo de carga, TLS y conexiones.
- Quieres que el código de las aplicaciones se mantenga simple, dependiendo solo de un nombre DNS o una URL de la configuración.

## Cuándo no usarlo

- Cada milisegundo cuenta y puedes costear una biblioteca de descubrimiento en un número pequeño de lenguajes; el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) elimina el salto extra.
- Quienes llaman necesitan decisiones de enrutamiento que solo ellos pueden tomar, como la detección de atípicos por quien llama o la afinidad, y el enrutador no puede expresarlas.
- Tendrías que construir, escalar y operar el enrutador tú mismo y nada en tu plataforma proporciona uno.
- El tráfico es gRPC o HTTP/2 de vida larga a través de un balanceador a nivel de conexión (capa 4): las conexiones quedan fijas a una instancia y la carga se reparte mal. Usa un proxy a nivel de solicitud o balanceo del lado del cliente en su lugar.
- Los clientes externos necesitan una API pública con autenticación y composición; ese es el trabajo de una [Pasarela de API](../pasarela-de-api/), que puede usar internamente el descubrimiento del lado del servidor.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes no contienen código de descubrimiento, en ningún lenguaje | Un salto extra de red en cada solicitud (a menos que el enrutador sea un sidecar local o una regla del kernel) |
| Las políticas, las revisiones de salud y las métricas están centralizadas | El enrutador es otro componente de alta disponibilidad que operar y escalar |
| A menudo viene gratis con la plataforma (Kubernetes, balanceadores de carga en la nube) | Los clientes pierden el control fino sobre la selección de instancias |
| Es fácil cambiar la estrategia de balanceo sin volver a desplegar a los clientes | Los balanceadores a nivel de conexión gestionan mal las conexiones de vida larga |

La tensión central es la simplicidad para los clientes contra un componente extra en el camino. El descubrimiento del lado del servidor es el valor por defecto en la mayoría de las plataformas modernas porque hace trivial el caso común: llamar a un nombre. Sus costes son el salto y la dependencia de la disponibilidad del enrutador, y las mallas de servicios existen en buena medida para reducir ambos, poniendo el enrutador en un sidecar local para que el salto se quede en el mismo host.

## Notas de implementación

- **Balancea las solicitudes, no solo las conexiones.** Para HTTP/2 y gRPC, usa un proxy de capa 7 (capa de aplicación) que reparta las solicitudes individuales entre las instancias.
- **Combina los datos del registro con revisiones de salud activas o pasivas** para que el enrutador reaccione más rápido que los TTL del registro.
- **Haz redundante el enrutador.** Ejecuta varias instancias detrás de DNS o de una IP virtual; un solo enrutador es un punto único de fallo.
- **Cuida la caché de DNS.** Cuando la dirección estable es un nombre DNS, los clientes que guardan el DNS en caché para siempre no verán los cambios del enrutador; respeta los TTL.
- **Drena las conexiones en los despliegues.** Quita una instancia del enrutador antes de detenerla, y dales tiempo a las solicitudes en vuelo para terminar.
- **Cuidado con los reintentos en dos lugares.** Si tanto el cliente como el enrutador reintentan, una llamada que falla puede multiplicarse; decide qué capa es dueña del [Reintento](../reintento/).
- **Pruebas.** Ejecuta pruebas de caos donde se matan instancias durante la carga y revisa que las tasas de error se mantengan dentro de tu presupuesto mientras el enrutador converge.

## Usos conocidos

Los Services de Kubernetes le dan a cada servicio una IP virtual y un nombre DNS estables; kube-proxy, o un plano de datos equivalente, reenvía el tráfico a los pods listados en los extremos del servicio. AWS Elastic Load Balancing registra destinos de los grupos de escalado automático y de los servicios de contenedores y enruta a los sanos. Envoy, el proxy de Istio y de otras mallas, recibe los extremos de un plano de control mediante sus APIs xDS. Consul puede generar configuración de NGINX o HAProxy a partir de su catálogo mediante Consul Template.

## Patrones relacionados

- [Registro de servicios](../registro-de-servicios/): la fuente de ubicaciones de instancias del enrutador.
- [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/): la alternativa, donde cada cliente consulta el registro y elige una instancia.
- [Registro por terceros](../registro-por-terceros/): la forma habitual en que se registran las instancias cuando la plataforma proporciona el enrutador.
- [Autorregistro](../autorregistro/): el estilo de registro alternativo, también compatible con un enrutador.
- [Pasarela de API](../pasarela-de-api/): un punto de entrada público que añade autenticación y composición y típicamente depende del descubrimiento del lado del servidor.
- [Malla de servicios](../malla-de-servicios/) y [Sidecar](../sidecar/): descubrimiento del lado del servidor con el enrutador movido junto a cada instancia.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): las sondas que usa el enrutador para dejar de enviar tráfico a las instancias que no están sanas.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulo 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Server-side service discovery», microservices.io. <https://microservices.io/patterns/server-side-discovery.html>
- Documentación de Kubernetes, «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- Documentación de Kubernetes, «Virtual IPs and Service Proxies». <https://kubernetes.io/docs/reference/networking/virtual-ips/>
- Documentación de Kubernetes, «DNS for Services and Pods». <https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/>
- Documentación de Envoy, «Service discovery». <https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/upstream/service_discovery>
- Amazon Web Services, «What is an Application Load Balancer?», documentación de Elastic Load Balancing. <https://docs.aws.amazon.com/elasticloadbalancing/latest/application/introduction.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Wikipedia, «Load balancing (computing)». <https://en.wikipedia.org/wiki/Load_balancing_(computing)>
