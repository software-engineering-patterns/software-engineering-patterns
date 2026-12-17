---
title: Servidor fénix
slug: servidor-fénix
category: devops
kind: pattern
summary: Destruye los servidores con regularidad y reconstrúyelos a partir de sus definiciones, para que la deriva se borre y la capacidad de reconstruir se demuestre de forma continua.
aliases:
  - Fénix
  - Reciclaje de servidores
  - Phoenix Server
  - Phoenix
  - Server Recycling
tags:
  - devops
  - configuration-management
  - reliability
  - security
related:
  - infraestructura-inmutable
  - infraestructura-como-código
  - servidor-copo-de-nieve
  - ingeniería-del-caos
  - escalado-automático
  - despliegue-gradual
  - monitorización-de-extremos-de-salud
  - día-de-simulacro
---
# Servidor fénix

## Resumen

Un servidor fénix es un servidor que se quema y se reconstruye desde cero de forma rutinaria, a partir de su definición fuente, según un calendario y no solo cuando algo se rompe. Reconstruir borra cada cambio no registrado que se coló desde la última reconstrucción, y hacerlo a menudo demuestra que todavía puedes reconstruir. El nombre viene del ave mitológica que renace de sus propias cenizas.

## También conocido como

Fénix (Phoenix), reciclaje de servidores (Server Recycling) o rotación de instancias. Los proveedores de nube lo exponen como una configuración de «vida máxima de la instancia» o de «actualización automática de nodos».

## Intención

Prevenir la deriva de configuración y verificar la capacidad de recuperación haciendo de la destrucción y la recreación de los servidores un evento frecuente, rutinario y automatizado, en lugar de una emergencia poco común.

## Problema

Una empresa de analítica opera un clúster de servidores que generan informes. Están definidos en código de gestión de configuración y todos se construyeron a partir de él hace tres años. Desde entonces, el código se ha vuelto a aplicar cada semana. Todo el mundo cree que los servidores coinciden con el código.

No coinciden. Durante esos tres años, alguien instaló a mano un paquete de fuentes para corregir un bug al generar PDFs. Un parámetro del kernel se ajustó durante un incidente. Un cron job que limpia los archivos temporales se añadió en dos de los seis hosts. La herramienta de configuración nunca lo notó, porque solo comprueba los recursos que se le dijo que gestionara; no dice nada de todo lo demás.

Después un host se muere. El equipo construye un reemplazo a partir del código, y falla en producción: los PDFs se generan con las fuentes equivocadas, y su disco se llena en un día. Nadie sabe por qué, porque el conocimiento vivía en los hosts antiguos y murió con ellos. El equipo descubre, durante una caída, que sus definiciones estaban incompletas. Cuanto más vive un servidor, más sorpresas así se acumulan, y más grande es la brecha entre «lo que dice el código» y «lo que de verdad se ejecuta».

## Contexto y fuerzas

- **Las herramientas de configuración solo ven lo que gestionan.** Volver a aplicar la configuración corrige la deriva en los recursos gestionados e ignora el resto, como señala Martin Fowler en su descripción original.
- **La capacidad de reconstruir se deteriora en silencio.** Un camino de reconstrucción que nunca se ejercita se rompe sin que nadie lo note: un paquete se quita de un espejo, una imagen base se depreca, un script de arranque depende de un host que se retiró.
- **Los servidores de larga vida acumulan riesgo.** Las fugas de memoria, los discos llenos, los certificados vencidos y los kernels sin parchear empeoran con el tiempo encendido.
- **A los atacantes les gusta la persistencia.** Un servidor comprometido que vive años le da años a un intruso. Las vidas cortas acortan la ventana.
- **El reemplazo interrumpe.** Cada reconstrucción descarta las cachés en memoria y las conexiones, y un reciclador descuidado puede tumbar capacidad.
- **No todos los servidores se pueden reconstruir de forma barata.** Los sistemas con estado necesitan que los datos sobrevivan a la reconstrucción.

## Solución

Fija una edad máxima para cada servidor y hazla cumplir de forma automática. Cuando un servidor alcanza su límite de edad, sácalo de servicio, destrúyelo y deja que el sistema de aprovisionamiento construya un reemplazo a partir de las definiciones actuales. Reparte estas reconstrucciones a lo largo del tiempo para que solo una fracción pequeña de la capacidad se esté reemplazando en cualquier momento.

Como el reemplazo parte de la definición, todo lo que no esté capturado en código desaparece. Los primeros reciclajes pueden exponer huecos: de eso se trata. Cada hueco se corrige en la definición, no en el servidor, y la siguiente generación hereda la corrección. Después de un tiempo, la definición queda completa porque las definiciones incompletas se siguen detectando.

Los participantes son:

- **Definición del servidor**: la imagen, la plantilla o el código de configuración que describe por completo un servidor. Por lo general se gestiona con [Infraestructura como código](../infraestructura-como-código/).
- **Aprovisionador**: un grupo de escalado automático, un grupo de instancias o un orquestador que mantiene en ejecución el número deseado de servidores construyendo nuevos a partir de la definición.
- **Reciclador**: un trabajo programado o una funcionalidad integrada de la plataforma que selecciona los servidores que pasaron su límite de edad y los retira.
- **Presupuesto de interrupción**: una regla que pone un tope a cuánta capacidad se puede retirar a la vez, y que pausa el reciclaje cuando el servicio no está sano.
- **Estado externo**: datos, sesiones y logs que viven fuera del servidor para que sobrevivan a su destrucción.

## Estructura

```mermaid
sequenceDiagram
    participant Sched as Scheduler
    participant Rec as Recycler
    participant LB as Load balancer
    participant Old as Old server
    participant Prov as Provisioner
    participant New as New server
    Sched->>Rec: hourly tick
    Rec->>Rec: find servers older than max age, check budget
    Rec->>LB: deregister old server
    LB-->>Old: drain connections
    Rec->>Old: terminate
    Prov->>New: build from current definition
    New->>LB: register after passing health checks
```

En cada ciclo, el reciclador busca servidores que pasaron su edad máxima. Comprueba el presupuesto de interrupción: ¿está sano el servicio, y hay suficiente capacidad en servicio? Si es así, da de baja al servidor más antiguo, lo deja drenar y lo termina. El aprovisionador ve la capacidad faltante y construye un servidor nuevo a partir de la definición actual, que se registra en cuanto pasa las [verificaciones de salud](../monitorización-de-extremos-de-salud/). Entonces el reciclador puede tomar el siguiente.

## Ejemplo

La mayoría de las plataformas dan las piezas básicas (un grupo de escalado automático que reemplaza las instancias terminadas, un balanceador de carga con drenado), así que la parte que escribes es la política del reciclador. Este reciclador en TypeScript se ejecuta de forma programada. Retira como máximo un servidor por grupo en cada ejecución, nunca retira un servidor mientras el grupo está por debajo de su capacidad o no está sano, y registra por qué se recicló cada servidor.

```typescript
export interface Server {
  id: string;
  group: string;
  launchedAt: Date;
  healthy: boolean;
}

export interface ServerGroup {
  name: string;
  desiredCapacity: number;
  maxAgeMs: number;
}

export interface Platform {
  listGroups(): Promise<ServerGroup[]>;
  listServers(group: string): Promise<Server[]>;
  deregister(server: Server): Promise<void>;          // removes from load balancer, waits for draining
  terminate(server: Server): Promise<void>;           // provisioner builds the replacement
}

export interface RecycleDecision {
  group: string;
  serverId?: string;
  action: "recycled" | "skipped";
  reason: string;
}

const DAY_MS = 24 * 60 * 60 * 1000;

export class PhoenixRecycler {
  constructor(
    private readonly platform: Platform,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async runOnce(): Promise<RecycleDecision[]> {
    const decisions: RecycleDecision[] = [];
    for (const group of await this.platform.listGroups()) {
      decisions.push(await this.recycleOne(group));
    }
    return decisions;
  }

  private async recycleOne(group: ServerGroup): Promise<RecycleDecision> {
    const servers = await this.platform.listServers(group.name);
    const healthy = servers.filter((s) => s.healthy);

    // Disruption budget: only recycle from a full, healthy group, one server at a time.
    if (healthy.length < group.desiredCapacity) {
      return { group: group.name, action: "skipped", reason: `${healthy.length}/${group.desiredCapacity} healthy` };
    }

    const now = this.now().getTime();
    const expired = servers
      .filter((s) => now - s.launchedAt.getTime() > group.maxAgeMs)
      .sort((a, b) => a.launchedAt.getTime() - b.launchedAt.getTime());

    const oldest = expired[0];
    if (!oldest) return { group: group.name, action: "skipped", reason: "no server past max age" };

    await this.platform.deregister(oldest);
    await this.platform.terminate(oldest);
    const ageDays = ((now - oldest.launchedAt.getTime()) / DAY_MS).toFixed(1);
    return { group: group.name, serverId: oldest.id, action: "recycled", reason: `age ${ageDays} days` };
  }
}
```

El trabajo que lo ejecuta cada hora es corto. Registrar cada decisión te da una [Pista de auditoría](../pista-de-auditoría/) de las reconstrucciones, y una métrica sobre la edad del servidor más antiguo de cada grupo te dice si el reciclaje va al día.

```typescript
const recycler = new PhoenixRecycler(cloudPlatform);

const decisions = await recycler.runOnce();
for (const d of decisions) {
  console.info(JSON.stringify({ event: "phoenix.decision", ...d }));
}

const recycled = decisions.filter((d) => d.action === "recycled").length;
metrics.gauge("phoenix.recycled_per_run", recycled);

declare const cloudPlatform: Platform;
declare const metrics: { gauge(name: string, value: number): void };
```

Con una edad máxima de siete días, una ejecución cada hora y un servidor por grupo en cada ejecución, un grupo de veinte servidores se reconstruye por completo cada semana, y nunca hay más de un servidor fuera de rotación por el reciclaje. Si los servidores nuevos fallan las verificaciones de salud, el grupo baja de su capacidad y el reciclador se detiene solo hasta que alguien corrija la definición.

## Cuándo usarlo

- Los servidores son de larga vida y se mantienen volviendo a aplicar la configuración, y sospechas que ya no coinciden con sus definiciones.
- Quieres una prueba continua de que cada servidor se puede reconstruir a partir de código, antes de que una caída lo pruebe por ti.
- La política de seguridad exige parches regulares, y reconstruir a partir de una base recién parcheada es más fácil que parchear en el lugar.
- Quieres limitar cuánto tiempo puede persistir un intruso en un host comprometido.
- Vas hacia la [Infraestructura inmutable](../infraestructura-inmutable/) y necesitas un paso intermedio que funcione con las herramientas de configuración existentes.

## Cuándo no usarlo

- Para sistemas con estado de una sola instancia, donde reconstruir significa restaurar datos. Gestiona esos con replicación y conmutación planificada, no con un temporizador de reciclaje.
- Cuando reconstruir lleva tanto tiempo que el reciclaje reduce la capacidad de forma notable, y no puedes pagar margen extra.
- Cuando las cargas de trabajo mantienen trabajos o conexiones de larga duración que no se pueden drenar ni reanudar; corrige eso primero, o el reciclaje se convierte en una fuente de errores.
- Si se sabe que tus definiciones están incompletas y el servicio es frágil. Recicla primero un entorno de staging, encuentra los huecos y después actívalo en producción.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Borra la deriva, incluidos los cambios fuera de los recursos gestionados | Cada reconstrucción descarta cachés, conexiones y estado caliente |
| Demuestra de forma continua que los servidores se pueden reconstruir a partir de código | Necesita capacidad de sobra y un camino de aprovisionamiento robusto |
| Recibe los parches de la imagen base sin trabajo manual | Puede sacar a la luz huecos en la definición como incidentes de producción |
| Acorta la vida de cualquier compromiso | Añade un programador y lógica de presupuesto que operar y monitorizar |
| Mantiene bajo control el deterioro ligado al tiempo encendido (fugas, discos llenos) | No previene la deriva entre reconstrucciones, solo limita su edad |

La tensión central está entre la estabilidad y la frescura. Un servidor que nunca se toca se siente estable hasta el día en que se reemplaza y resulta imposible de reproducir. Un servidor que se reconstruye cada semana saca los problemas a la luz de forma continua, a costa de pequeñas interrupciones constantes. La apuesta del fénix es que las interrupciones pequeñas y frecuentes son más baratas que las grandes y raras. Elige la edad máxima preguntándote cuánto tiempo puedes tolerar una deriva desconocida, y haz el reciclaje lo bastante suave para que nadie fuera del equipo lo note.

## Notas de implementación

- **Fénix no es inmutabilidad.** Un servidor fénix todavía puede recibir actualizaciones de configuración durante su vida; solo que no vive mucho. La [Infraestructura inmutable](../infraestructura-inmutable/) prohíbe cualquier cambio después de arrancar. Kief Morris describe los servidores inmutables como la conclusión lógica de los servidores fénix. Usa ambos: servidores inmutables con una edad máxima.
- **Usa las funcionalidades de la plataforma donde existan.** Muchos servicios de escalado automático ofrecen una vida máxima de instancia, y los servicios gestionados de Kubernetes ofrecen actualizaciones automáticas de nodos que los reemplazan. Escribe tu propio reciclador solo para lo que les falte.
- **Respeta un presupuesto de interrupción.** Nunca recicles cuando el grupo está por debajo de su capacidad, y detente por completo cuando suban las tasas de error. Los PodDisruptionBudgets de Kubernetes codifican la misma idea para los pods.
- **Drena de forma ordenada.** Da de baja del balanceador de carga y espera las peticiones en curso antes de terminar; dales a los workers una señal para terminar sus trabajos o guardar un punto de control.
- **Monitoriza la edad más antigua.** Alerta cuando cualquier servidor supere por un margen su edad máxima. Eso significa que el reciclaje está atascado, a menudo porque los servidores nuevos no logran levantarse.
- **Distínguelo de la ingeniería del caos.** La [Ingeniería del caos](../ingeniería-del-caos/) mata servidores al azar para probar la resiliencia; el reciclaje fénix los mata según un calendario para probar y refrescar las definiciones. Ambos construyen la misma confianza desde direcciones distintas.
- **Empieza fuera de producción.** El primer reciclaje de un entorno de larga vida revela ediciones a mano no documentadas; quieres encontrarlas en staging.

## Usos conocidos

- Amazon EC2 Auto Scaling admite una vida máxima de instancia que reemplaza las instancias después de una duración configurada.
- Las actualizaciones automáticas de nodos de Google Kubernetes Engine reemplazan los nodos del clúster con nodos nuevos construidos a partir de una imagen actualizada.
- Chaos Monkey de Netflix termina instancias de producción al azar; la descripción original de Martin Fowler lo señala como una práctica relacionada.
- El término viene de Thoughtworks: Fowler le atribuye a su colega Kornelis Sietsma haberlo acuñado en una lista de discusión interna.

## Patrones relacionados

- [Infraestructura inmutable](../infraestructura-inmutable/): la garantía más fuerte; los servidores fénix limitan la vida de la deriva, los servidores inmutables prohíben la deriva.
- [Infraestructura como código](../infraestructura-como-código/): da las definiciones de las que parte cada reconstrucción.
- [Servidor copo de nieve](../servidor-copo-de-nieve/): el antipatrón que los servidores fénix queman.
- [Ingeniería del caos](../ingeniería-del-caos/): destrucción al azar en lugar de programada, dirigida a la resiliencia en lugar de a la deriva.
- [Escalado automático](../escalado-automático/): el mecanismo de aprovisionamiento que reconstruye la capacidad después de cada reciclaje.
- [Despliegue gradual](../despliegue-gradual/): el mismo reemplazo de uno a la vez, disparado por una entrega en lugar de por la edad.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): le dice al reciclador cuándo un servidor nuevo está listo y cuándo detenerse.
- [Día de simulacro](../día-de-simulacro/): un ejercicio planificado que prueba la recuperación de forma deliberada, donde el reciclaje fénix la prueba de forma continua.

## Referencias y lecturas adicionales

- Martin Fowler, «PhoenixServer», martinfowler.com, 2012. La descripción original. <https://martinfowler.com/bliki/PhoenixServer.html>
- Martin Fowler, «SnowflakeServer», martinfowler.com, 2012. <https://martinfowler.com/bliki/SnowflakeServer.html>
- Kief Morris, «ImmutableServer», martinfowler.com, 2013. <https://martinfowler.com/bliki/ImmutableServer.html>
- Martin Fowler, «ConfigurationSynchronization», martinfowler.com, 2012. <https://martinfowler.com/bliki/ConfigurationSynchronization.html>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2.ª edición, O'Reilly Media, 2020.
- AWS, «Replace Auto Scaling instances based on maximum instance lifetime», Amazon EC2 Auto Scaling User Guide. <https://docs.aws.amazon.com/autoscaling/ec2/userguide/asg-max-instance-lifetime.html>
- Netflix, documentación de Chaos Monkey. <https://netflix.github.io/chaosmonkey/>
- Jez Humble y David Farley, *Continuous Delivery*, Addison-Wesley, 2010. <https://martinfowler.com/books/continuousDelivery.html>
