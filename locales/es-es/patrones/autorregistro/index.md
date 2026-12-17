---
title: Autorregistro
slug: autorregistro
category: microservices
kind: pattern
summary: Cada instancia de servicio se registra a sí misma en el registro de servicios al arrancar, mantiene vivo su registro con latidos y se da de baja al apagarse.
aliases:
  - Registro propio
  - Self Registration
  - Self-Registration
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - lifecycle
related:
  - registro-de-servicios
  - registro-por-terceros
  - descubrimiento-del-lado-del-cliente
  - descubrimiento-del-lado-del-servidor
  - latido
  - arrendamiento
  - chasis-de-microservicios
  - monitorización-de-extremos-de-salud
---
# Autorregistro

## Resumen

Con el autorregistro, una instancia de servicio es responsable de su propia entrada en el [Registro de servicios](../registro-de-servicios/). Cuando está lista para atender, registra su nombre y su dirección; mientras se ejecuta, renueva ese registro periódicamente; cuando se apaga, lo quita. Si la instancia muere sin despedirse, el registro expira por sí solo.

## También conocido como

Self-Registration, o el patrón de autorregistro. Su contraparte es el [Registro por terceros](../registro-por-terceros/), donde un registrador separado hace el trabajo.

## Intención

Mantener preciso el registro dejando que el único componente que mejor sabe cuándo una instancia está lista, sana y a punto de detenerse (la instancia misma) informe esos hechos directamente.

## Problema

Una empresa de logística opera su servicio de Seguimiento en una flota de máquinas virtuales gestionadas por sus propios scripts, sin un orquestador de contenedores. Otros servicios encuentran las instancias de Seguimiento mediante un registro Consul usando el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/).

Alguien tiene que poner cada nueva instancia de Seguimiento en el registro. Los scripts de despliegue podrían hacerlo, pero solo saben que se arrancó un proceso, no que terminó de cargar su caché de rutas y de conectarse a su base de datos, lo que tarda unos cuarenta segundos. Registrar demasiado pronto envía tráfico a una instancia que devuelve errores. Los scripts tampoco tienen idea de cuándo una instancia se cae a las 3 a.m. Nada en la infraestructura conoce el ciclo de vida real de la instancia, y la plataforma no tiene ganchos para un registrador. La instancia en sí, en cambio, sabe exactamente cuándo está lista, cuándo está degradada y cuándo se le pidió que se detenga.

## Contexto y fuerzas

- **La instancia conoce mejor su propio estado**: cuándo está lista, cuándo se está apagando, qué versión y capacidades tiene.
- **Las caídas no se anuncian.** Una instancia muerta no puede darse de baja, así que los registros deben expirar a menos que se renueven.
- **La plataforma puede no ayudar.** Las máquinas virtuales simples, el bare metal o los planificadores más antiguos pueden no ofrecer ningún gancho para el registro por terceros.
- **Acoplamiento al registro.** El código de registro ata a cada servicio con la API de un registro específico.
- **Cada lenguaje lo necesita.** Si los servicios están escritos en varios lenguajes, cada uno necesita un cliente de registro correcto.
- **El apagado ordenado importa.** Darse de baja antes de detenerse evita enviar tráfico a una instancia que se está yendo.

## Solución

Integra el registro en el ciclo de vida del servicio, normalmente mediante una biblioteca compartida o un [Chasis de microservicios](../chasis-de-microservicios/):

1. **Al estar lista**: después de que la instancia terminó de arrancar (conexiones abiertas, cachés calientes, migraciones revisadas), regístrala en el registro. Incluye un ID de instancia único, el nombre del servicio, la dirección, el puerto y metadatos como la versión y la zona.
2. **Mientras se ejecuta**: renueva el registro con un temporizador, un [Latido](../latido/) que extiende un [Arrendamiento](../arrendamiento/) con tiempo limitado. Como alternativa, registra una URL de revisión de salud que el registro sondea. Si una renovación descubre que el registro ya no conoce la instancia (por ejemplo, después de un reinicio del registro), regístrala de nuevo.
3. **Al apagarse**: cuando la instancia recibe una señal de terminación, primero se da de baja, espera un poco a que los consumidores vean el cambio, termina las solicitudes en vuelo y luego sale.
4. **Ante una caída**: no hace nada, porque no se puede hacer nada. El arrendamiento expira y el registro quita la entrada.

Los participantes son:

- **Instancia de servicio**: ejecuta la lógica de registro como parte de su ciclo de vida.
- **Cliente de registro**: la biblioteca que llama a la API del registro y ejecuta el temporizador del latido.
- **Registro de servicios**: guarda los registros y expira los que no se renuevan.
- **Consumidores**: clientes o enrutadores que leen el registro.

El autorregistro responde «¿quién escribe en el registro?». No dice nada sobre quién lo lee, así que se combina con el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) o con el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/).

## Estructura

```mermaid
stateDiagram-v2
    [*] --> Starting
    Starting --> Registered: ready, register(ttl)
    Registered --> Registered: heartbeat renews lease
    Registered --> Draining: SIGTERM, deregister
    Draining --> [*]: in-flight requests done
    Registered --> Expired: crash, heartbeats stop
    Expired --> [*]: registry removes entry after TTL
```

Una instancia es invisible mientras arranca, visible solo una vez que está lista, se mantiene visible con los latidos, y se quita ya sea de forma explícita durante un apagado ordenado o de forma implícita cuando su arrendamiento se agota después de una caída.

## Ejemplo

Este ejemplo registra una instancia del servicio de Seguimiento con la API HTTP del agente de HashiCorp Consul, usando una revisión con [tiempo de vida](https://en.wikipedia.org/wiki/Time_to_live) (TTL) que la instancia pasa con un temporizador. Se registra solo después de terminar el trabajo de arranque, se vuelve a registrar si Consul la olvida y se da de baja antes de drenar ante `SIGTERM`.

```typescript
import { createServer } from "node:http";
import { hostname } from "node:os";

interface Registration {
  serviceName: string;
  instanceId: string;
  address: string;
  port: number;
  tags: string[];
  meta: Record<string, string>;
}

export class ConsulSelfRegistration {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(
    private readonly reg: Registration,
    private readonly consulUrl = "http://127.0.0.1:8500",
    private readonly ttlSeconds = 15,
  ) {}

  private async put(path: string, body?: unknown): Promise<Response> {
    return fetch(this.consulUrl + path, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(2_000),
    });
  }

  private async register(): Promise<void> {
    const res = await this.put("/v1/agent/service/register", {
      ID: this.reg.instanceId,
      Name: this.reg.serviceName,
      Address: this.reg.address,
      Port: this.reg.port,
      Tags: this.reg.tags,
      Meta: this.reg.meta,
      Check: {
        TTL: `${this.ttlSeconds}s`,
        DeregisterCriticalServiceAfter: "1m", // clean up after a crash
      },
    });
    if (!res.ok) throw new Error(`Consul registration failed: ${res.status}`);
    await this.heartbeat();
  }

  private async heartbeat(): Promise<void> {
    const res = await this.put(`/v1/agent/check/pass/service:${encodeURIComponent(this.reg.instanceId)}`);
    if (res.status === 404 || res.status === 500) {
      // Consul no longer knows this check, for example after an agent restart.
      await this.register();
    }
  }

  async start(): Promise<void> {
    await this.register();
    const intervalMs = (this.ttlSeconds * 1000) / 3; // renew well before the TTL runs out
    this.timer = setInterval(() => {
      this.heartbeat().catch((err) => console.warn("heartbeat failed", err));
    }, intervalMs);
  }

  async stop(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    await this.put(`/v1/agent/service/deregister/${encodeURIComponent(this.reg.instanceId)}`).catch(() => {
      // If this fails, the TTL check and DeregisterCriticalServiceAfter clean up.
    });
  }
}

// Usage: the Tracking service
declare function loadRouteCache(): Promise<void>;
declare function handleRequest(req: import("node:http").IncomingMessage, res: import("node:http").ServerResponse): void;

const port = Number(process.env.PORT ?? 8080);
const server = createServer(handleRequest);

await loadRouteCache(); // slow startup work happens before registration
await new Promise<void>((resolve) => server.listen(port, resolve));

const registration = new ConsulSelfRegistration({
  serviceName: "tracking",
  instanceId: `tracking-${hostname()}-${port}`,
  address: process.env.HOST_IP ?? "127.0.0.1",
  port,
  tags: ["http"],
  meta: { version: process.env.APP_VERSION ?? "dev", zone: process.env.ZONE ?? "eu-west-1a" },
});
await registration.start();
console.log("tracking registered and serving");

process.once("SIGTERM", async () => {
  await registration.stop(); // 1. stop new traffic
  await new Promise((r) => setTimeout(r, 5_000)); // 2. let consumers' caches catch up
  server.close(() => process.exit(0)); // 3. finish in-flight requests, then exit
});
```

El orden de las operaciones carga la mayor parte del valor. Registrar después de `loadRouteCache` significa que los consumidores nunca ven una instancia a medio arrancar. Darse de baja antes de `server.close` significa que los consumidores dejan de elegir esta instancia mientras todavía puede responder las solicitudes que ya van en camino. La revisión TTL más `DeregisterCriticalServiceAfter` cubre el caso que el código no puede gestionar: una caída.

## Cuándo usarlo

- La plataforma de despliegue no ofrece ningún registrador ni gancho, como las máquinas virtuales simples, el bare metal o un planificador personalizado.
- La disponibilidad de la instancia depende de un estado interno que un registrador externo no puede observar bien.
- Tienes un [Chasis de microservicios](../chasis-de-microservicios/) o un framework que ya proporciona el registro, como Spring Cloud con Eureka o Consul, así que el coste por servicio son unas cuantas líneas de configuración.
- Los servicios están escritos en uno o dos lenguajes, así que mantener la biblioteca de registro es asumible.
- Las instancias quieren publicar metadatos ricos que se describan a sí mismos (versión de la API, funcionalidades admitidas, rangos de fragmentos).

## Cuándo no usarlo

- Tu plataforma ya sabe dónde se ejecutan las instancias y las registra por ti, como hace Kubernetes con los extremos de los Services o un proveedor de nube con los grupos de destinos de los balanceadores de carga. Usa el [Registro por terceros](../registro-por-terceros/) y mantén los servicios agnósticos del registro.
- Los servicios están escritos en muchos lenguajes, o incluyen software de proveedores que no puedes modificar.
- Quieres cambiar después la tecnología del registro sin tocar cada servicio.
- Ejecutas una [Malla de servicios](../malla-de-servicios/) cuyo plano de control ya descubre las cargas de trabajo a partir de la plataforma.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La instancia se registra exactamente cuando está lista y se da de baja exactamente cuando se detiene | Cada servicio queda acoplado a la API y a la biblioteca cliente del registro |
| No hay un componente registrador extra que desplegar y operar | La lógica de registro debe implementarse en cada lenguaje que uses |
| Las instancias pueden publicar metadatos detallados sobre sí mismas | Una instancia con errores puede seguir enviando latidos sin poder atender solicitudes reales |
| Funciona en plataformas sin soporte de descubrimiento | Las caídas dejan entradas desactualizadas hasta que el arrendamiento expira |

La tensión central es el conocimiento contra el acoplamiento. La instancia conoce con precisión su propio ciclo de vida, lo que hace sus registros precisos en los momentos que importan: el arranque y el apagado ordenado. Pero ese conocimiento viene al precio de atar a cada servicio con la infraestructura del registro, que es exactamente el tipo de asunto que las plataformas ahora gestionan fuera de la aplicación. En un orquestador moderno, el registro por terceros con sondas de disponibilidad te da la mayor parte de la precisión sin el acoplamiento.

## Notas de implementación

- **Registra al estar lista, no al arrancar el proceso.** Engancha el registro al punto en que el servicio de verdad puede atender.
- **Envía los latidos desde un camino que refleje la salud.** Un temporizador que se dispara mientras el pool de la base de datos está agotado informa de una instancia sana que está fallando cada solicitud; basa el latido en una revisión real de disponibilidad, o deja que el registro sondee un extremo de salud en su lugar (consulta [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/)).
- **Usa un ID de instancia estable y único** para que un nuevo registro después de un reinicio del registro reemplace la entrada antigua en lugar de duplicarla.
- **Vuelve a registrarte cuando se rechacen las renovaciones.** Los registros pierden estado después de los reinicios o las conmutaciones; trata «instancia desconocida» como una señal para registrarte otra vez.
- **Gestiona las señales de terminación.** Date de baja, espera más o menos un intervalo de refresco de la caché de los consumidores, drena y luego sal. Las plataformas de contenedores envían `SIGTERM` y esperan un periodo de gracia antes de `SIGKILL`.
- **Registra la dirección correcta.** Detrás de NAT (Network Address Translation) o en contenedores, la dirección que ve el proceso puede no ser la que pueden alcanzar los consumidores; pásala desde el entorno.
- **Pruebas.** Mata el proceso con `SIGKILL` en una prueba de integración y confirma que la entrada desaparece dentro del TTL; reinicia el registro y confirma que la instancia vuelve.

## Usos conocidos

Los clientes de Netflix Eureka se registran a sí mismos al arrancar y renuevan sus arrendamientos cada 30 segundos por defecto; Spring Cloud Netflix hace esto automático para las aplicaciones de Spring Boot. Spring Cloud Consul registra las aplicaciones en Consul al arrancar y las da de baja al apagarse. Los sistemas basados en Apache ZooKeeper comúnmente usan nodos efímeros, que un proceso crea para sí mismo y que desaparecen cuando termina su sesión, como mecanismo de autorregistro.

## Patrones relacionados

- [Registro de servicios](../registro-de-servicios/): donde se guardan los registros.
- [Registro por terceros](../registro-por-terceros/): la alternativa, donde un registrador separado vigila la plataforma y registra las instancias.
- [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) y [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): el lado de lectura del descubrimiento; cualquiera funciona con el autorregistro.
- [Latido](../latido/) y [Arrendamiento](../arrendamiento/): el mecanismo de vida que quita las instancias caídas.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): una alternativa o complemento de los latidos, donde el registro sondea la instancia.
- [Chasis de microservicios](../chasis-de-microservicios/): el hogar natural del código de registro compartido entre servicios.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulo 3. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Self Registration», microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, «Pattern: 3rd Party Registration», microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- HashiCorp, documentación de la API de Consul, «Service - Agent HTTP API». <https://developer.hashicorp.com/consul/api-docs/agent/service>
- Netflix, proyecto y wiki de Eureka. <https://github.com/Netflix/eureka>
- Documentación de referencia de Spring Cloud Netflix. <https://docs.spring.io/spring-cloud-netflix/reference/spring-cloud-netflix.html>
- Documentación de Kubernetes, «Pod Lifecycle», sobre la terminación y los periodos de gracia. <https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free coordination for Internet-scale systems», USENIX ATC 2010.
- Wikipedia, «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
