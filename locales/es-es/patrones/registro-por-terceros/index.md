---
title: Registro por terceros
slug: registro-por-terceros
category: microservices
kind: pattern
summary: Un componente registrador separado, no el servicio mismo, anota las instancias de los servicios en el registro de servicios cuando arrancan y las quita cuando se detienen.
aliases:
  - Registrador
  - Registro externo
  - Third-Party Registration
  - Registrar
  - External Registration
tags:
  - service-discovery
  - microservices
  - deployment
  - distributed-systems
related:
  - registro-de-servicios
  - autorregistro
  - descubrimiento-del-lado-del-cliente
  - descubrimiento-del-lado-del-servidor
  - monitorización-de-extremos-de-salud
  - chasis-de-microservicios
  - servicio-por-contenedor
  - sidecar
---
# Registro por terceros

## Resumen

Con el registro por terceros, un componente fuera de tu servicio, llamado el registrador, nota cuándo las instancias del servicio arrancan y se detienen, y actualiza el registro de servicios en su nombre. El código del servicio no sabe nada del registro. El registrador normalmente vive en la plataforma de despliegue, así que el registro ocurre de forma consistente para cada servicio, sin importar en qué lenguaje esté escrito.

## También conocido como

Registrador (Registrar), registro externo (External Registration). Quienes usan Kubernetes rara vez le ponen nombre, porque el controlador de extremos de la plataforma lo hace por ellos.

## Intención

Mantener preciso el [Registro de servicios](../registro-de-servicios/) sin poner lógica de registro dentro de cada servicio, dándole ese trabajo a un componente que vigila el entorno de ejecución y registra, revisa la salud y da de baja a las instancias.

## Problema

Imagina un servicio de inventario que se ejecuta como doce contenedores repartidos en un clúster. El planificador los mueve todo el día: un nodo se drena para aplicarle parches, un escalador automático añade cuatro instancias a la hora de la comida, un despliegue saca una versión nueva una instancia a la vez. Cada instancia obtiene una dirección IP y un puerto nuevos cada vez que arranca. Quienes llaman y quieren alcanzar el inventario necesitan una lista actualizada de dónde se está ejecutando, que es lo que proporciona un registro.

Alguien tiene que escribir esas direcciones en el registro. La respuesta obvia es que cada instancia se registre a sí misma al arrancar y se dé de baja al apagarse, que es el [Autorregistro](../autorregistro/). Eso funciona, hasta que miras tu flota. El servicio de inventario está escrito en TypeScript, el servicio de precios en Go, un proceso heredado de informes en Java 8, y hay un contenedor de un proveedor para puntuar fraude que no puedes cambiar en absoluto. Cada uno ahora necesita un cliente del registro, lógica de latidos, gestión de reintentos y un gancho de apagado correcto. Cuando una instancia se mata con `SIGKILL` o su nodo pierde la energía, ningún gancho de apagado se ejecuta, y el registro sigue anunciando una dirección muerta hasta que expira algún tiempo de espera.

Terminas con código de registro duplicado en cada lenguaje, comportamiento inconsistente entre equipos y entradas desactualizadas cada vez que un proceso muere mal. Peor aún, el servicio en realidad no conoce la dirección que deberían usar quienes llaman: detrás de una traducción de direcciones de red o en una red superpuesta, la dirección que ve para sí mismo puede no ser la que otro proceso puede alcanzar.

## Contexto y fuerzas

- **Las instancias son efímeras.** Las direcciones cambian con cada despliegue, evento de escalamiento y fallo de nodo. El registro debe seguirlas rápido.
- **Flotas políglotas.** Un cliente del registro por lenguaje significa muchas implementaciones de la misma lógica delicada, cada una con sus propios errores.
- **Código que no puedes cambiar.** A las imágenes de terceros, los binarios heredados y los componentes gestionados no se les puede enseñar a registrarse a sí mismos.
- **Los procesos mueren sin avisar.** Una instancia caída no puede darse de baja; algo fuera de ella tiene que notarlo.
- **La plataforma ya lo sabe.** El planificador que arrancó el contenedor conoce su dirección, sus etiquetas y cuándo se detuvo.
- **Acoplamiento a la plataforma.** Mover el registro a la plataforma ata tu descubrimiento a las capacidades de esa plataforma.
- **Una pieza móvil más.** El registrador mismo debe ser de alta disponibilidad, o el registro se detiene para todos.

## Solución

Ejecuta un registrador que se suscriba a los eventos de ciclo de vida del entorno de despliegue, o sondee su estado, y reconcilie el registro contra él. Cuando una instancia arranca y pasa su revisión de salud, el registrador la añade. Cuando una instancia se detiene, falla su revisión de salud o desaparece de la vista de la plataforma, el registrador la quita.

Los participantes son:

- **Instancia de servicio**: hace su trabajo de negocio y expone un extremo de salud. No contiene código del registro.
- **Plataforma de despliegue**: el planificador u orquestador (Kubernetes, Nomad, un grupo de escalado automático) que arranca y detiene las instancias y puede informar de qué se está ejecutando.
- **Registrador**: vigila la plataforma, revisa la salud de las instancias y escribe en el registro. Es el «tercero».
- **Registro de servicios**: la base de datos de las instancias disponibles, leída por los clientes ([Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/)) o por un enrutador o balanceador de carga ([Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/)).

La decisión clave de diseño es hacer que el registrador **reconcilie** en lugar de solo reaccionar. Los eventos se pierden, el registrador se reinicia, la red se particiona. Un registrador que periódicamente compara «lo que la plataforma dice que se está ejecutando y está sano» con «lo que dice el registro» y corrige la diferencia se recupera de todo eso sin casos especiales. Este es el mismo bucle de control disparado por nivel que usan los controladores de Kubernetes.

## Estructura

```mermaid
flowchart LR
    Platform[Deployment platform] -- lifecycle events --> Registrar
    Registrar -- health checks --> A[Inventory instance A]
    Registrar -- health checks --> B[Inventory instance B]
    Registrar -- register / deregister --> Registry[(Service registry)]
    Client[Order service] -- lookup --> Registry
    Client -- request --> A
    Platform -- starts / stops --> A
    Platform -- starts / stops --> B
```

La plataforma arranca y detiene las instancias y se lo cuenta al registrador. El registrador confirma que cada instancia esté sana antes de registrarla, sigue revisándola y la quita cuando se detiene o deja de estar sana. Los clientes, o un enrutador que actúa por ellos, buscan las instancias en el registro y las llaman directamente. Ni el cliente ni la instancia le hablan nunca al registrador.

## Ejemplo

El registrador de abajo vigila una plataforma en busca de eventos de instancias, revisa la salud de los candidatos y reconcilia el registro cada pocos segundos. La plataforma y el registro son interfaces, así que el mismo registrador funciona contra Kubernetes, Nomad o una API de nube, y las pruebas pueden usar falsos en memoria.

```typescript
export interface Instance {
  id: string;
  service: string;
  host: string;
  port: number;
  healthPath: string;
  labels: Record<string, string>;
}

export type PlatformEvent =
  | { type: "started"; instance: Instance }
  | { type: "stopped"; instanceId: string };

export interface DeploymentPlatform {
  listRunning(): Promise<Instance[]>;
  watch(signal: AbortSignal): AsyncIterable<PlatformEvent>;
}

export interface ServiceRegistry {
  register(instance: Instance): Promise<void>;
  deregister(instanceId: string): Promise<void>;
  listRegistered(): Promise<Instance[]>;
}

export interface RegistrarOptions {
  reconcileIntervalMs: number;
  healthTimeoutMs: number;
  unhealthyThreshold: number; // consecutive failures before removal
  registerOnly?: (instance: Instance) => boolean;
}

export class Registrar {
  private readonly failures = new Map<string, number>();

  constructor(
    private readonly platform: DeploymentPlatform,
    private readonly registry: ServiceRegistry,
    private readonly options: RegistrarOptions,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    const timer = setInterval(() => {
      this.reconcile().catch((error) => console.error("reconcile failed", error));
    }, this.options.reconcileIntervalMs);
    signal.addEventListener("abort", () => clearInterval(timer), { once: true });

    await this.reconcile();
    for await (const event of this.platform.watch(signal)) {
      // Events make the registry fast; reconciliation makes it correct.
      if (event.type === "started") await this.consider(event.instance);
      else await this.remove(event.instanceId);
    }
  }

  async reconcile(): Promise<void> {
    const [running, registered] = await Promise.all([
      this.platform.listRunning(),
      this.registry.listRegistered(),
    ]);
    const runningIds = new Set(running.map((i) => i.id));

    for (const stale of registered.filter((i) => !runningIds.has(i.id))) {
      await this.remove(stale.id);
    }
    await Promise.all(running.map((instance) => this.consider(instance)));
  }

  private async consider(instance: Instance): Promise<void> {
    if (this.options.registerOnly && !this.options.registerOnly(instance)) return;

    if (await this.isHealthy(instance)) {
      this.failures.delete(instance.id);
      await this.registry.register(instance); // must be idempotent
      return;
    }
    const count = (this.failures.get(instance.id) ?? 0) + 1;
    this.failures.set(instance.id, count);
    if (count >= this.options.unhealthyThreshold) {
      await this.registry.deregister(instance.id);
    }
  }

  private async remove(instanceId: string): Promise<void> {
    this.failures.delete(instanceId);
    await this.registry.deregister(instanceId);
  }

  private async isHealthy(instance: Instance): Promise<boolean> {
    const url = `http://${instance.host}:${instance.port}${instance.healthPath}`;
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(this.options.healthTimeoutMs),
      });
      return response.ok;
    } catch {
      return false;
    }
  }
}

// Usage: register every instance labeled for discovery.
const controller = new AbortController();
const registrar = new Registrar(platformClient, consulRegistry, {
  reconcileIntervalMs: 10_000,
  healthTimeoutMs: 2_000,
  unhealthyThreshold: 3,
  registerOnly: (instance) => instance.labels["discovery"] === "enabled",
});

process.on("SIGTERM", () => controller.abort());
await registrar.run(controller.signal);
```

`platformClient` y `consulRegistry` representan adaptadores alrededor de la API de tu orquestador y la API de tu registro. Fíjate en lo que contiene el servicio de inventario en sí: nada. Solo tiene que servir `/health` con honestidad. El predicado `registerOnly` permite que los equipos se suscriban con una etiqueta, que es como los registradores reales, como Registrator y la maquinaria de extremos de Kubernetes, deciden qué publicar.

## Cuándo usarlo

- Tus servicios se ejecutan en un orquestador o una plataforma de escalado automático que ya sabe cuándo las instancias arrancan y se detienen.
- La flota es políglota, y no quieres un cliente del registro y un bucle de latidos en cada lenguaje.
- Ejecutas software que no puedes modificar: imágenes de proveedores, binarios heredados, bases de datos o proxies gestionados que aun así necesitan poder descubrirse.
- Las instancias a menudo mueren de forma abrupta (instancias spot, nodos interrumpibles, muertes por falta de memoria) y las entradas desactualizadas del registro han causado caídas.
- Un equipo de plataforma es dueño del descubrimiento y quiere que el registro se comporte de forma idéntica para cada equipo.

## Cuándo no usarlo

- Tu plataforma ya lo hace. En Kubernetes, el controlador de extremos es un registrador por terceros; construir otro encima normalmente lo duplica.
- Tienes un puñado de instancias de vida larga en hosts fijos. Un archivo de configuración estático o registros DNS son más simples que cualquier registro.
- Las instancias deben publicar metadatos ricos y específicos del tiempo de ejecución (qué particiones les pertenecen, qué conjunto de funcionalidades cargaron) que solo el proceso conoce. El [Autorregistro](../autorregistro/) pone ese conocimiento donde vive.
- Operas en una plataforma sin una API de ciclo de vida que vigilar. Un registrador que adivina escaneando puertos es frágil.
- No puedes ejecutar el registrador con alta disponibilidad. Un solo registrador que se cae congela el registro, lo cual es peor que el registro por servicio.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los servicios no contienen código de registro y se mantienen neutrales respecto de la plataforma | El descubrimiento ahora depende de que la plataforma proporcione información del ciclo de vida |
| Funciona para cualquier lenguaje y para código que no puedes cambiar | El registrador es otro componente de alta disponibilidad que construir, operar y supervisar |
| Las instancias caídas se quitan aunque no puedan limpiar por sí mismas | El registro va un poco atrás de la realidad, según la entrega de eventos y los intervalos de revisión |
| La política de registro (umbrales de salud, etiquetas de suscripción) es consistente entre equipos | El registrador solo ve lo que puede observar: direcciones, etiquetas y salud, no el estado interno |
| El registrador conoce la dirección alcanzable desde afuera, no la que ve el proceso | Depurar «por qué mi instancia no está registrada» abarca dos componentes y dos equipos |

La tensión central es dónde debería vivir el conocimiento sobre una instancia. La plataforma conoce los hechos que importan para el enrutamiento (dirección, ciclo de vida, salud) con más autoridad que el proceso mismo, sobre todo después de una caída. El proceso conoce su propia disponibilidad y sus metadatos con más detalle. El registro por terceros apuesta a que el conocimiento de la plataforma más un buen extremo de salud basta, lo cual es cierto para la mayoría de los servicios de solicitud y respuesta sin estado. Cuando la posibilidad de enrutar a una instancia depende de su estado interno, empuja ese estado al extremo de salud o a las etiquetas de la plataforma en lugar de abandonar el patrón.

## Notas de implementación

- **Reconcilia, no solo reacciones.** Trata los eventos como una optimización de latencia y la reconciliación periódica como la fuente de corrección. Los eventos perdidos, los reinicios del registrador y las particiones se gestionan todos en la siguiente pasada de reconciliación.
- **Haz idempotente el registro.** Registrar la misma instancia dos veces debe ser inofensivo. Indexa las entradas del registro por un ID de instancia estable de la plataforma.
- **Separa la vida de la disponibilidad.** Registra solo cuando la instancia informe que está lista para atender, no solo viva. Una JVM que todavía se está calentando está viva pero no lista.
- **Drena antes de quitar.** En un apagado planificado, primero da de baja, espera a que expiren las cachés de los clientes y luego deja que la plataforma detenga el proceso. Kubernetes logra este orden con cambios de disponibilidad y un retraso antes de detener.
- **Ejecuta varios registradores de forma segura.** Elige un líder (consulta [Elección de líder](../elección-de-líder/)) o haz idempotente cada escritura para que dos registradores coincidan.
- **Usa la expiración del lado del registro como respaldo.** Dales a las entradas un tiempo de vida que el registrador refresque. Si el registrador muere, las entradas desactualizadas de todas formas envejecen y salen con el tiempo.
- **Prueba con falsos.** Las implementaciones en memoria de la plataforma y el registro te permiten simular eventos perdidos, revisiones de salud intermitentes y reinicios del registrador en pruebas unitarias rápidas.

## Usos conocidos

- Kubernetes: los controladores de Endpoints y EndpointSlice vigilan los Pods y anotan las direcciones de los Pods listos para cada Service, que kube-proxy y las mallas de servicios luego usan para el enrutamiento.
- Registrator, una herramienta de código abierto de Glider Labs, vigila el daemon de Docker y registra los contenedores en Consul, etcd o SkyDNS.
- Los grupos de AWS Auto Scaling registran y dan de baja instancias EC2 en los grupos de destinos de Elastic Load Balancing a medida que se lanzan y terminan.
- HashiCorp Consul puede registrar servicios externos mediante su API de catálogo, con Consul ESM (External Service Monitor) realizando sus revisiones de salud.
- Netflix Prana, un sidecar que registraba servicios que no eran de la JVM en Eureka, es una variante temprana donde el tercero se ejecuta junto a cada instancia en lugar de forma central.

## Patrones relacionados

- [Registro de servicios](../registro-de-servicios/): la base de datos que el registrador mantiene actualizada.
- [Autorregistro](../autorregistro/): la alternativa, donde cada instancia se registra a sí misma. Elígela cuando la instancia guarda metadatos que la plataforma no puede ver.
- [Descubrimiento del lado del cliente](../descubrimiento-del-lado-del-cliente/) y [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): las dos formas en que quienes llaman consumen lo que escribe el registrador.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): el extremo del que depende el registrador para decidir quién está sano.
- [Sidecar](../sidecar/): un registrador puede ejecutarse como un sidecar por instancia en lugar de como un componente central.
- [Servicio por contenedor](../servicio-por-contenedor/): los orquestadores de contenedores son el hogar natural de un registrador por terceros.
- [Chasis de microservicios](../chasis-de-microservicios/): el lugar donde poner el código de registro si eliges en su lugar el autorregistro.

## Referencias y lecturas adicionales

- Chris Richardson, *Microservices Patterns*, Manning, 2018, capítulo 3, «Interprocess communication in a microservice architecture». <https://www.manning.com/books/microservices-patterns>
- Chris Richardson, «Pattern: 3rd Party Registration», microservices.io. <https://microservices.io/patterns/3rd-party-registration.html>
- Chris Richardson, «Pattern: Self Registration», microservices.io. <https://microservices.io/patterns/self-registration.html>
- Chris Richardson, «Pattern: Service registry», microservices.io. <https://microservices.io/patterns/service-registry.html>
- Documentación de Kubernetes, «EndpointSlices». <https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/>
- Documentación de Kubernetes, «Service». <https://kubernetes.io/docs/concepts/services-networking/service/>
- Glider Labs, Registrator. <https://github.com/gliderlabs/registrator>
- Amazon Web Services, «Use Elastic Load Balancing to distribute incoming application traffic in your Auto Scaling group», Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/autoscaling-load-balancer.html>
- HashiCorp, «Register and monitor external services with Consul ESM», tutoriales de Consul. <https://developer.hashicorp.com/consul/tutorials/connect-services/service-registration-external-services>
- Wikipedia, «Service discovery». <https://en.wikipedia.org/wiki/Service_discovery>
