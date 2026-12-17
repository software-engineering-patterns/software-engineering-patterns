---
title: Registro de servicios
slug: registro-de-servicios
category: microservices
kind: pattern
summary: Mantén una base de datos viva de las instancias de los servicios y sus ubicaciones de red, para que los clientes y los enrutadores puedan encontrar instancias sanas en tiempo de ejecución.
aliases:
  - Directorio de servicios
  - Servidor de descubrimiento
  - Service Registry
  - Service Directory
  - Discovery Server
tags:
  - microservices
  - service-discovery
  - distributed-systems
  - infrastructure
related:
  - descubrimiento-del-lado-del-cliente
  - descubrimiento-del-lado-del-servidor
  - autorregistro
  - registro-por-terceros
  - monitorización-de-extremos-de-salud
  - latido
  - arrendamiento
  - registro
---
# Registro de servicios

## Resumen

Un registro de servicios es una base de datos de los servicios de un sistema, las instancias que se están ejecutando en este momento para cada uno y dónde alcanzarlas. Las instancias se añaden cuando arrancan y se quitan cuando se detienen o dejan de responder a las revisiones de salud. Los clientes, las pasarelas y los balanceadores de carga lo consultan para convertir un nombre lógico como `payments` en una lista actual de direcciones.

## También conocido como

Directorio de servicios (Service Directory), servidor de descubrimiento (Discovery Server), catálogo de servicios (Service Catalog, en algunos productos). No debe confundirse con el patrón a nivel de objetos [Registro](../registro/) de *Patterns of Enterprise Application Architecture*, que es un objeto bien conocido dentro del proceso para encontrar otros objetos, ni con un registro de imágenes de contenedores.

## Intención

Desacoplar a los consumidores de los servicios de las ubicaciones de red de los proveedores de los servicios manteniendo un mapeo autoritativo y actualizado de forma continua de los nombres de los servicios a las direcciones de las instancias sanas.

## Problema

Un servicio de pagos se ejecuta en un clúster con escalado automático. En una mañana tranquila hay tres instancias; a la hora de la comida hay catorce. Cada una obtiene una dirección IP y un puerto asignados por el planificador de contenedores cuando arranca. Los despliegues progresivos reemplazan cada instancia varias veces a la semana, y de vez en cuando una instancia se cae y se vuelve a planificar en otro host.

El servicio de Checkout necesita llamar a Pagos. Un archivo de configuración que lista `10.0.4.17:8080` y compañía está mal en cuestión de minutos. Apuntar a una dirección fija de un balanceador de carga ayuda, pero alguien todavía tiene que decirle al balanceador qué instancias existen y cuáles están sanas. Un registro DNS estático es lento de cambiar e ignora la salud. Lo que sea que responda «¿dónde está Pagos ahora mismo?» debe cambiar tan rápido como la flota, y debe dejar de entregar direcciones de instancias que murieron.

## Contexto y fuerzas

- **Las instancias son dinámicas.** El escalado automático, los despliegues y los fallos cambian las direcciones constantemente.
- **Los consumidores quieren nombres estables.** El código debería decir «payments», no una dirección IP.
- **Las entradas desactualizadas causan errores.** Enrutar tráfico a una instancia muerta cuesta tiempos de espera agotados y reintentos.
- **El registro es crítico.** Si nada puede encontrar nada, todo el sistema se detiene, así que debe ser de alta disponibilidad.
- **Consistencia contra disponibilidad.** Durante una partición de red, ¿el registro debería negarse a responder o responder con datos posiblemente desactualizados? (Consulta el [teorema CAP](https://en.wikipedia.org/wiki/CAP_theorem).)
- **La carga de búsquedas es alta.** Cada llamada podría volverse una búsqueda; los consumidores necesitan caché y notificaciones de cambios.

## Solución

Ejecuta un servicio de registro dedicado y replicado. Expone una pequeña API:

- **Registrar**: una instancia (o algo en su nombre) registra el nombre del servicio, el ID de la instancia, la dirección, el puerto y metadatos como la versión, la zona y el protocolo.
- **Renovar o revisar la salud**: el registro se entera de que una instancia sigue viva, ya sea mediante renovaciones con el patrón [Latido](../latido/) de un [Arrendamiento](../arrendamiento/) con tiempo limitado o sondeando activamente un extremo de salud (consulta [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/)).
- **Dar de baja**: una instancia se quita en un apagado ordenado, o de forma automática cuando su arrendamiento expira o fallan las revisiones de salud.
- **Consultar y vigilar**: los consumidores piden las instancias sanas de un servicio, y pueden suscribirse a los cambios en lugar de sondear.

Dos decisiones más dan forma al resto de tu diseño de descubrimiento:

- **¿Quién registra?** La instancia misma ([Autorregistro](../autorregistro/)) o un registrador separado que vigila la plataforma de despliegue ([Registro por terceros](../registro-por-terceros/)).
- **¿Quién consulta?** El cliente que llama ([Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/)) o un enrutador, un balanceador de carga o una pasarela en medio ([Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/)).

Los participantes son:

- **Registro**: el almacén replicado de registros de instancias, normalmente construido sobre un protocolo de consenso como [Raft](https://en.wikipedia.org/wiki/Raft_(algorithm)) o sobre replicación entre pares.
- **Instancia de servicio**: una copia en ejecución de un servicio con una dirección.
- **Registrador**: la instancia misma o un componente de la plataforma que escribe los registros.
- **Consumidor**: un cliente, una pasarela o un enrutador que lee los registros.
- **Revisor de salud**: el mecanismo que decide qué registros siguen siendo válidos.

## Estructura

```mermaid
sequenceDiagram
    participant P as Payments instance
    participant R as Service registry
    participant C as Checkout (consumer)
    P->>R: register(payments, 10.0.4.17:8080, ttl=15s)
    loop every 5s
        P->>R: renew(instanceId)
    end
    C->>R: lookup(payments)
    R-->>C: [10.0.4.17:8080, 10.0.6.3:8080]
    C->>P: POST /charges
    Note over P,R: instance crashes, renewals stop
    R->>R: lease expires, remove instance
    R-->>C: change notification: instance removed
```

La instancia se registra con un tiempo de vida (TTL) y lo renueva en un intervalo fijo. El consumidor busca la lista actual y la guarda en caché. Cuando las renovaciones se detienen, el arrendamiento expira y el registro quita la instancia y notifica a quienes vigilan, así que los consumidores dejan de enviarle tráfico en aproximadamente un TTL.

## Ejemplo

Este registro en memoria muestra la mecánica central: registro basado en arrendamientos, expiración, filtrado por metadatos y vigilancias versionadas que permiten que los consumidores esperen cambios en lugar de sondear. Un registro de producción replicaría este estado entre varios nodos.

```typescript
export interface InstanceRecord {
  service: string;
  instanceId: string;
  host: string;
  port: number;
  metadata: Record<string, string>; // e.g. { version: "2.3.1", zone: "us-east-1a" }
}

interface Entry extends InstanceRecord {
  expiresAt: number;
}

type Watcher = (instances: InstanceRecord[], index: number) => void;

export class ServiceRegistry {
  private readonly entries = new Map<string, Map<string, Entry>>();
  private readonly watchers = new Map<string, Set<Watcher>>();
  private index = 0; // increases on every change, like a version number
  private readonly sweeper: ReturnType<typeof setInterval>;

  constructor(
    private readonly ttlMs = 15_000,
    private readonly now: () => number = Date.now,
  ) {
    this.sweeper = setInterval(() => this.expire(), 1_000);
  }

  close(): void {
    clearInterval(this.sweeper);
  }

  register(record: InstanceRecord): void {
    const byId = this.entries.get(record.service) ?? new Map<string, Entry>();
    byId.set(record.instanceId, { ...record, expiresAt: this.now() + this.ttlMs });
    this.entries.set(record.service, byId);
    this.changed(record.service);
  }

  renew(service: string, instanceId: string): boolean {
    const entry = this.entries.get(service)?.get(instanceId);
    if (!entry) return false; // caller must re-register, e.g. after the registry restarted
    entry.expiresAt = this.now() + this.ttlMs;
    return true;
  }

  deregister(service: string, instanceId: string): void {
    if (this.entries.get(service)?.delete(instanceId)) this.changed(service);
  }

  lookup(service: string, filter: Record<string, string> = {}): InstanceRecord[] {
    const now = this.now();
    return [...(this.entries.get(service)?.values() ?? [])]
      .filter((e) => e.expiresAt > now)
      .filter((e) => Object.entries(filter).every(([k, v]) => e.metadata[k] === v))
      .map(({ expiresAt: _expiresAt, ...record }) => record);
  }

  // Resolves when the service's instance list changes after knownIndex, or after waitMs.
  watch(service: string, knownIndex: number, waitMs = 30_000): Promise<{ instances: InstanceRecord[]; index: number }> {
    if (this.index > knownIndex) return Promise.resolve({ instances: this.lookup(service), index: this.index });
    return new Promise((resolve) => {
      const set = this.watchers.get(service) ?? new Set<Watcher>();
      const done: Watcher = (instances, index) => {
        clearTimeout(timer);
        set.delete(done);
        resolve({ instances, index });
      };
      const timer = setTimeout(() => done(this.lookup(service), this.index), waitMs);
      set.add(done);
      this.watchers.set(service, set);
    });
  }

  private expire(): void {
    const now = this.now();
    for (const [service, byId] of this.entries) {
      let removed = false;
      for (const [id, entry] of byId) {
        if (entry.expiresAt <= now) {
          byId.delete(id);
          removed = true;
        }
      }
      if (removed) this.changed(service);
    }
  }

  private changed(service: string): void {
    this.index++;
    const instances = this.lookup(service);
    for (const notify of [...(this.watchers.get(service) ?? [])]) notify(instances, this.index);
  }
}

// Usage
const registry = new ServiceRegistry(15_000);
registry.register({
  service: "payments",
  instanceId: "payments-7f9c",
  host: "10.0.4.17",
  port: 8080,
  metadata: { version: "2.3.1", zone: "us-east-1a" },
});

const { index } = await registry.watch("payments", -1);
console.log(registry.lookup("payments", { zone: "us-east-1a" }));

// A consumer waits for the next change, then refreshes its cache.
registry.watch("payments", index).then(({ instances }) => {
  console.log(`payments now has ${instances.length} instance(s)`);
});
registry.deregister("payments", "payments-7f9c");
```

El `index` funciona como el índice de modificación de Consul o la revisión de etcd: un consumidor recuerda el último índice que vio y pide que se le despierte solo cuando exista algo más nuevo. Eso convierte miles de clientes que sondean en un número modesto de solicitudes retenidas, y permite que un consumidor detecte que se perdió cambios.

## Cuándo usarlo

- Las instancias de los servicios tienen direcciones dinámicas por el escalado automático, los contenedores o los despliegues frecuentes.
- Operas fuera de una plataforma que ya proporcione descubrimiento, o entre varias plataformas que necesitan una vista compartida.
- Los consumidores necesitan metadatos de las instancias (versión, zona, protocolo, peso) para un enrutamiento más inteligente o para lanzamientos canarios.
- Estás implementando el [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) o necesitas alimentar a un enrutador para el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/).

## Cuándo no usarlo

- Tu plataforma ya proporciona uno. Kubernetes mantiene los extremos de cada Service y los expone mediante el DNS del clúster; ejecutar un segundo registro junto a él añade una fuente de verdad que mantener sincronizada.
- Las direcciones rara vez cambian; unos cuantos hosts fijos detrás de un balanceador de carga o un nombre DNS estático son más simples.
- Solo necesitas configurar un puñado de dependencias externas; la [Configuración externalizada](../configuración-externalizada/) basta.
- No puedes operar un clúster replicado y de alta disponibilidad. Un registro frágil es peor que ninguno.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los consumidores usan nombres lógicos, sin verse afectados por el escalamiento ni los nuevos despliegues | Otro sistema crítico que operar, asegurar, actualizar y supervisar |
| Las instancias fallidas se quitan de forma automática | Las entradas pueden estar desactualizadas hasta un TTL, así que los clientes todavía necesitan reintentos |
| Los metadatos ricos permiten el enrutamiento consciente de zonas y los canarios | La lógica de registro y de salud debe integrarse con cada servicio o plataforma |
| Las vigilancias empujan los cambios rápido a muchos consumidores | Elegir consistencia o disponibilidad ante una partición tiene consecuencias reales |

La tensión central es la frescura contra la disponibilidad. Un registro fuertemente consistente (ZooKeeper, etcd, los servidores de Consul) nunca da respuestas contradictorias pero puede rechazar escrituras cuando pierde el quórum. Un registro que prioriza la disponibilidad (Netflix Eureka en su modo por defecto) sigue respondiendo durante las particiones, posiblemente con datos desactualizados, e incluso deja de expirar entradas cuando sospecha de la red en lugar de las instancias. Para el descubrimiento, una lista ligeramente desactualizada que los clientes tratan con reintentos y tiempos de espera normalmente es mejor que ninguna lista, por eso muchos diseños guardan en caché de forma agresiva del lado del consumidor.

## Notas de implementación

- **Usa arrendamientos, no registros permanentes.** Cada registro debería expirar a menos que se renueve, o las instancias detenidas se quedarán para siempre.
- **Afina el TTL y el intervalo de renovación juntos.** Renueva a un tercio del TTL o menos, para que un latido perdido no desaloje a una instancia sana.
- **Revisa la disponibilidad, no solo la vida.** Una instancia que está activa pero todavía calentando cachés o migrando su esquema no debería recibir tráfico todavía.
- **Guarda en caché en los consumidores** y sigue usando la última lista conocida si el registro no es alcanzable.
- **Protégete contra el desalojo masivo.** Si la mayoría de las instancias desaparecen a la vez, sospecha de un problema de red antes de vaciar la lista (Eureka llama a esto autopreservación).
- **Asegura las escrituras.** Cualquiera que pueda registrar una instancia puede secuestrar tráfico; exige autenticación y autorización para el registro.
- **Pruebas.** Simula caídas (sin baja), latidos lentos y reinicios del registro en las pruebas de integración para revisar que las instancias se vuelvan a registrar y los consumidores se recuperen.

## Usos conocidos

Netflix Eureka es un registro construido para AWS e integrado en Spring Cloud. HashiCorp Consul proporciona un catálogo con revisiones de salud, interfaces DNS y HTTP, y consultas bloqueantes. Apache ZooKeeper y etcd son almacenes basados en consenso que se usan con frecuencia como registros; etcd respalda la API de Kubernetes, que registra los extremos de cada Service. AWS Cloud Map ofrece un registro gestionado para los recursos en la nube.

## Patrones relacionados

- [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/): los consumidores consultan el registro y eligen una instancia por sí mismos.
- [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): un enrutador o balanceador de carga consulta el registro en nombre del consumidor.
- [Autorregistro](../autorregistro/): cada instancia registra y renueva su propio registro.
- [Registro por terceros](../registro-por-terceros/): un registrador separado mantiene el registro sincronizado con la plataforma de despliegue.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): cómo el registro o el registrador decide que una instancia está sana.
- [Latido](../latido/) y [Arrendamiento](../arrendamiento/): los mecanismos de vida detrás de los registros que expiran.
- [Registro](../registro/): el patrón de objetos dentro del proceso con un nombre parecido y un alcance mucho más pequeño.
- [Localizador de servicios](../localizador-de-servicios/): el análogo dentro del proceso para encontrar dependencias por nombre.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns: With Examples in Java*, Manning, 2018, capítulo 3, sección sobre el descubrimiento de servicios. <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: Service registry», microservices.io. <https://microservices.io/patterns/service-registry.html>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021, capítulo sobre el descubrimiento de servicios. <https://www.oreilly.com/library/view/building-microservices-2nd/9781492034018/>
- Netflix, proyecto y wiki de Eureka. <https://github.com/Netflix/eureka>
- HashiCorp, documentación de Consul. <https://developer.hashicorp.com/consul/docs>
- Documentación de Kubernetes, «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- Patrick Hunt, Mahadev Konar, Flavio P. Junqueira y Benjamin Reed, «ZooKeeper: Wait-free coordination for Internet-scale systems», USENIX ATC 2010.
- Diego Ongaro y John Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX ATC 2014.
- Wikipedia, «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
