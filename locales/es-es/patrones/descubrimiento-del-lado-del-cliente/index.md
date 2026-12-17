---
title: Descubrimiento del lado del cliente
slug: descubrimiento-del-lado-del-cliente
category: microservices
kind: pattern
summary: El servicio que llama consulta por sí mismo un registro de servicios y elige a qué instancia llamar, usando su propia lógica de balanceo de carga.
aliases:
  - Descubrimiento de servicios del lado del cliente
  - Balanceo de carga del lado del cliente
  - Client-Side Discovery
  - Client-Side Service Discovery
  - Client-Side Load Balancing
tags:
  - microservices
  - service-discovery
  - load-balancing
  - distributed-systems
related:
  - registro-de-servicios
  - descubrimiento-del-lado-del-servidor
  - autorregistro
  - interruptor-automático
  - reintento
  - chasis-de-microservicios
  - malla-de-servicios
---
# Descubrimiento del lado del cliente

## Resumen

En el descubrimiento del lado del cliente, el servicio que quiere hacer una solicitud busca las instancias disponibles del destino en un [Registro de servicios](../registro-de-servicios/), elige una con un algoritmo de [balanceo de carga](https://en.wikipedia.org/wiki/Load_balancing_(computing)) y la llama directamente. No hay un enrutador ni un balanceador de carga en el camino de la solicitud. La inteligencia vive en una biblioteca dentro de cada cliente.

## También conocido como

Descubrimiento de servicios del lado del cliente (Client-Side Service Discovery). A la mitad del balanceo de carga a menudo se le llama balanceo de carga del lado del cliente, como en Netflix Ribbon o en las políticas de balanceo de carga del cliente de gRPC.

## Intención

Permitir que un servicio encuentre y llame a instancias sanas de otro servicio sin un salto intermediario, mientras le da a quien llama control total sobre cómo elige entre ellas.

## Problema

Un servicio de Envíos llama a un servicio de Tarifas para cotizar paquetes, unas 2000 veces por segundo en el pico. El servicio de Tarifas ejecuta doce instancias repartidas en tres zonas de disponibilidad, y la flota cambia con cada despliegue.

Poner un balanceador de carga entre ellos agrega un salto de red y otro componente que aprovisionar y pagar, y ese balanceador todavía necesita enterarse de qué instancias de Tarifas existen. También toma cada decisión por quien llama: no puede saber que esta instancia particular de Envíos preferiría quedarse en su propia zona para evitar los cargos de transferencia de datos entre zonas, o que debería evitar una instancia que le ha devuelto tres errores seguidos a quien llama. El equipo de Envíos quiere llamar a Tarifas de la forma más directa posible, con una selección inteligente de instancias, y aun así lidiar con instancias que aparecen y desaparecen.

## Contexto y fuerzas

- **Las instancias se mueven.** Las direcciones cambian con el escalamiento y los despliegues, así que deben buscarse en tiempo de ejecución.
- **Cada salto cuesta.** Un intermediario agrega latencia, planificación de capacidad y un punto de fallo.
- **Quienes llaman saben cosas que un balanceador central no**: su propia zona, sus tasas de error recientes por instancia, las claves de afinidad de las solicitudes.
- **Cada cliente necesita la lógica.** El código de descubrimiento en cada servicio significa una biblioteca por lenguaje y actualizaciones coordinadas.
- **Acoplamiento al registro.** Los clientes que le hablan al registro quedan atados a su API y a su disponibilidad.

## Solución

Integra un cliente de descubrimiento en cada servicio que llama. Hace cuatro cosas:

1. **Resolver**: consultar el registro en busca de las instancias sanas del servicio destino, filtradas por metadatos como la versión o la zona.
2. **Guardar en caché y refrescar**: mantener la lista de instancias en memoria y actualizarla mediante sondeo o notificaciones de vigilancia, para que las búsquedas no le peguen al registro en cada llamada.
3. **Seleccionar**: elegir una instancia por solicitud con una estrategia de balanceo de carga: round robin, aleatoria, menos solicitudes pendientes, «el poder de dos opciones», preferencia de zona o el [Hashing consistente](../hashing-consistente/) para la afinidad.
4. **Informar del resultado**: registrar los fallos por instancia y saltarse temporalmente las instancias que se portan mal (expulsión de atípicos), reintentando la solicitud en una instancia distinta cuando sea seguro.

Las instancias en sí entran al registro mediante el [Autorregistro](../autorregistro/) o el [Registro por terceros](../registro-por-terceros/); el descubrimiento del lado del cliente es solo el lado de la búsqueda.

Los participantes son:

- **Registro de servicios**: la fuente de las ubicaciones de las instancias.
- **Cliente de descubrimiento**: la biblioteca en quien llama que guarda en caché la lista y vigila los cambios.
- **Balanceador de carga (dentro del proceso)**: la estrategia de selección.
- **Quien llama**: el código de negocio, que pide «rates» y obtiene una dirección concreta.
- **Instancias de servicio**: los destinos, llamados directamente.

El contraste con el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/) es la ubicación de esta lógica. Aquí, se ejecuta dentro de cada proceso cliente. Allá, se ejecuta en un enrutador o balanceador de carga al que los clientes llaman por una dirección fija.

## Estructura

```mermaid
flowchart LR
    subgraph Shipping["Shipping service instance"]
        BL[Business code] --> DC[Discovery client<br/>cache + load balancer]
    end
    REG[(Service registry)]
    DC -- "watch(rates)" --> REG
    R1[Rates 10.0.1.5]
    R2[Rates 10.0.2.9]
    R3[Rates 10.0.3.4]
    R1 -. register .-> REG
    R2 -. register .-> REG
    R3 -. register .-> REG
    DC -- "direct HTTP call" --> R2
```

Las instancias se registran en el registro. El cliente de descubrimiento en Envíos mantiene una copia en caché y vigilada de las instancias de Tarifas. Para cada llamada, elige una instancia de forma local y envía la solicitud directamente a ella. El registro se consulta en segundo plano, no en el camino de la solicitud.

## Ejemplo

Este cliente de descubrimiento guarda en caché las instancias del registro, prefiere la propia zona de quien llama, usa la estrategia de «el poder de dos opciones» según las solicitudes en vuelo, expulsa a las instancias después de fallos consecutivos y reintenta las solicitudes idempotentes en una instancia distinta.

```typescript
interface Instance {
  id: string;
  url: string; // e.g. "http://10.0.2.9:8080"
  zone: string;
}

interface RegistryClient {
  // Long-polls until the list changes after knownIndex; returns the new list and index.
  watch(service: string, knownIndex: number): Promise<{ instances: Instance[]; index: number }>;
}

interface InstanceStats {
  inFlight: number;
  consecutiveFailures: number;
  ejectedUntil: number;
}

export class NoInstanceAvailableError extends Error {
  constructor(service: string) {
    super(`No available instance of ${service}`);
    this.name = "NoInstanceAvailableError";
  }
}

export class DiscoveryClient {
  private instances: Instance[] = [];
  private readonly stats = new Map<string, InstanceStats>();
  private ready: Promise<void>;
  private stopped = false;

  constructor(
    private readonly registry: RegistryClient,
    private readonly service: string,
    private readonly localZone: string,
    private readonly maxFailures = 3,
    private readonly ejectionMs = 30_000,
  ) {
    this.ready = this.refreshLoop();
  }

  private refreshLoop(): Promise<void> {
    let index = -1;
    let resolveReady!: () => void;
    const firstLoad = new Promise<void>((r) => (resolveReady = r));
    void (async () => {
      while (!this.stopped) {
        try {
          const result = await this.registry.watch(this.service, index);
          this.instances = result.instances; // keep the old list if the registry fails
          index = result.index;
          resolveReady();
        } catch {
          await new Promise((r) => setTimeout(r, 2_000));
        }
      }
    })();
    return firstLoad;
  }

  private statsFor(id: string): InstanceStats {
    let s = this.stats.get(id);
    if (!s) this.stats.set(id, (s = { inFlight: 0, consecutiveFailures: 0, ejectedUntil: 0 }));
    return s;
  }

  private choose(exclude: Set<string>): Instance {
    const now = Date.now();
    const usable = this.instances.filter((i) => !exclude.has(i.id) && this.statsFor(i.id).ejectedUntil <= now);
    const local = usable.filter((i) => i.zone === this.localZone);
    const pool = local.length > 0 ? local : usable;
    if (pool.length === 0) throw new NoInstanceAvailableError(this.service);

    // Power of two choices: sample two, take the one with fewer requests in flight.
    const a = pool[Math.floor(Math.random() * pool.length)]!;
    const b = pool[Math.floor(Math.random() * pool.length)]!;
    return this.statsFor(a.id).inFlight <= this.statsFor(b.id).inFlight ? a : b;
  }

  async request(path: string, init: RequestInit = {}, attempts = 2): Promise<Response> {
    await this.ready;
    const idempotent = ["GET", "HEAD", "PUT", "DELETE"].includes(init.method ?? "GET");
    const tried = new Set<string>();
    let lastError: unknown;

    for (let attempt = 0; attempt < (idempotent ? attempts : 1); attempt++) {
      const instance = this.choose(tried);
      tried.add(instance.id);
      const s = this.statsFor(instance.id);
      s.inFlight++;
      try {
        const res = await fetch(instance.url + path, { ...init, signal: AbortSignal.timeout(1_000) });
        if (res.status >= 500) throw new Error(`${instance.id} returned ${res.status}`);
        s.consecutiveFailures = 0;
        return res;
      } catch (err) {
        lastError = err;
        if (++s.consecutiveFailures >= this.maxFailures) {
          s.ejectedUntil = Date.now() + this.ejectionMs;
          s.consecutiveFailures = 0;
        }
      } finally {
        s.inFlight--;
      }
    }
    throw lastError;
  }

  stop(): void {
    this.stopped = true;
  }
}

// Usage inside the Shipping service
declare const registry: RegistryClient;
const rates = new DiscoveryClient(registry, "rates", process.env.ZONE ?? "us-east-1a");

const res = await rates.request("/quotes?from=10115&to=80331&weightGrams=2300");
const quote = (await res.json()) as { carrier: string; priceCents: number };
console.log(`Cheapest: ${quote.carrier} at ${quote.priceCents / 100} EUR`);
```

El código de negocio pide «rates» y una ruta; todo lo demás es trabajo de la biblioteca. El registro nunca está en el camino de la solicitud, y si deja de ser alcanzable, el cliente sigue usando su última lista conocida. Un sistema real combinaría esto con un [Interruptor automático](../interruptor-automático/) por instancia o por servicio y con retroceso entre reintentos.

## Cuándo usarlo

- La latencia y el rendimiento entre servicios importan lo suficiente como para que un salto extra por un proxy no sea bienvenido.
- Quienes llaman se benefician de tomar sus propias decisiones de enrutamiento: afinidad de zona, enrutamiento pegajoso por clave, detección de atípicos por quien llama.
- Tus servicios están escritos en uno o dos lenguajes, así que una biblioteca de descubrimiento compartida (o un [Chasis de microservicios](../chasis-de-microservicios/)) es práctica.
- Ya operas un registro como Eureka o Consul y un framework que se integra con él, como Spring Cloud.
- Usas gRPC con conexiones de vida larga, donde el balanceo de carga por conexión en un proxy reparte mal la carga.

## Cuándo no usarlo

- Los servicios están escritos en muchos lenguajes; mantener bibliotecas de descubrimiento equivalentes y bien probadas para cada uno es costoso.
- Tu plataforma ya te da el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/), por ejemplo, los Services de Kubernetes o un balanceador de carga en la nube, y su comportamiento es lo bastante bueno.
- Ejecutas una [Malla de servicios](../malla-de-servicios/). El proxy sidecar hace el descubrimiento y el balanceo fuera del proceso, así que la aplicación debería usar una dirección local simple.
- Los clientes están fuera de tu control (navegadores, apps móviles, socios); deberían llamar a un extremo estable como una [Pasarela de API](../pasarela-de-api/).
- Quieres que los equipos de seguridad controlen las políticas de tráfico de forma central en lugar de confiar en que cada biblioteca cliente las haga cumplir.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Sin un salto extra de red ni un proxy que operar | La lógica de descubrimiento debe existir en cada cliente, en cada lenguaje |
| Quienes llaman toman decisiones de balanceo de carga inteligentes y conscientes del contexto | Los clientes quedan acoplados a la API y a la semántica del registro |
| Sin un cuello de botella de balanceador de carga central | Las actualizaciones de la biblioteca requieren volver a desplegar a cada quien llama |
| Funciona bien con conexiones de vida larga como gRPC | Las políticas (tiempos de espera, reintentos, TLS) quedan dispersas entre muchos servicios |

La tensión central es el control contra la uniformidad. Poner el descubrimiento en el cliente le da a cada quien llama la mayor información y el camino más corto, pero también convierte una pieza de infraestructura en código de aplicación que cada equipo carga y que cada lenguaje vuelve a implementar. Muchas organizaciones que empezaron con bibliotecas del lado del cliente desde entonces movieron esa lógica a proxies sidecar, que conservan el camino directo mientras sacan el código de la aplicación.

## Notas de implementación

- **Nunca resuelvas en cada solicitud.** Guarda en caché la lista y refréscala mediante vigilancias; el registro debería ver un puñado de solicitudes por cliente, no una por llamada.
- **Sobrevive a las caídas del registro.** Sigue sirviendo desde la lista en caché. Una caída del registro debería bloquear los despliegues, no el tráfico.
- **Trata la lista como una pista.** Puede estar desactualizada unos segundos, así que combina el descubrimiento con tiempos de espera y reintentos en otra instancia.
- **Reintenta solo las operaciones idempotentes**, o usa una clave de idempotencia, para que un reintento después de un tiempo de espera agotado no le cobre dos veces a un cliente.
- **Elige la estrategia a propósito.** Round robin está bien para solicitudes uniformes; menos solicitudes pendientes o el poder de dos opciones gestiona mucho mejor los costes de solicitud desiguales.
- **Cuidado con las estampidas.** Cuando aparece una instancia nueva, los clientes que todos prefieren la instancia menos cargada pueden inundarla a la vez; las rampas de arranque lento ayudan.
- **Pruebas.** Haz pruebas unitarias de la lógica de selección con un registro falso y un reloj falso; haz pruebas de integración con instancias que se matan a la mitad de una solicitud.

## Usos conocidos

Netflix Eureka con el balanceador de carga cliente Ribbon fue la implementación canónica; Spring Cloud ahora proporciona Spring Cloud LoadBalancer para el mismo papel. Los clientes de gRPC admiten resolvedores de nombres y políticas de balanceo de carga como `round_robin`, incluida la resolución mediante xDS desde un plano de control. Finagle, la biblioteca RPC de Twitter, realiza balanceo de carga del lado del cliente sobre las direcciones de un sistema de descubrimiento de servicios. Los clientes de Consul pueden consultar directamente su API HTTP en busca de instancias sanas.

## Patrones relacionados

- [Registro de servicios](../registro-de-servicios/): la base de datos que consulta este patrón.
- [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): la alternativa, donde un enrutador hace la búsqueda y la selección.
- [Autorregistro](../autorregistro/) y [Registro por terceros](../registro-por-terceros/): cómo entran las instancias al registro en primer lugar.
- [Interruptor automático](../interruptor-automático/) y [Reintento](../reintento/): los patrones de resiliencia con los que debería combinarse un cliente de descubrimiento.
- [Chasis de microservicios](../chasis-de-microservicios/): un hogar común para la biblioteca cliente de descubrimiento.
- [Malla de servicios](../malla-de-servicios/): mueve el descubrimiento del lado del cliente a un proxy sidecar, fuera de la aplicación.
- [Hashing consistente](../hashing-consistente/): una estrategia de selección que mantiene las solicitudes de la misma clave en la misma instancia.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulo 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Client-side service discovery», microservices.io. <https://microservices.io/patterns/client-side-discovery.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, proyecto Ribbon. <https://github.com/Netflix/ribbon>
- Documentación de Spring Cloud Commons, «Spring Cloud LoadBalancer». <https://docs.spring.io/spring-cloud-commons/reference/spring-cloud-commons/loadbalancer.html>
- Documentación de gRPC, «Load Balancing in gRPC». <https://github.com/grpc/grpc/blob/master/doc/load-balancing.md>
- Michael Mitzenmacher, «The Power of Two Choices in Randomized Load Balancing», IEEE Transactions on Parallel and Distributed Systems, 2001.
- Wikipedia, «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
