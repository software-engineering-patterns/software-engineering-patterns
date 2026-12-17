---
title: Vecino ruidoso
slug: vecino-ruidoso
category: anti-patterns
kind: anti-pattern
summary: Un inquilino o una carga de trabajo en un sistema compartido consume tanto de un recurso común que los demás inquilinos ven un rendimiento degradado.
aliases:
  - Inquilino ruidoso
  - Acaparador de recursos
  - Noisy Neighbor
  - Noisy Tenant
  - Resource Hog
tags:
  - performance
  - multitenancy
  - cloud
  - isolation
related:
  - multitenencia
  - mamparo
  - estrangulamiento
  - limitación-de-tasa
  - fragmentación-aleatoria
  - sellos-de-despliegue
  - cola-de-prioridad
  - nivelación-de-carga-basada-en-colas
---
# Vecino ruidoso

## Resumen

Un vecino ruidoso es un inquilino, un cliente o una carga de trabajo cuya actividad en una infraestructura compartida degrada la experiencia de todos los demás. En un sistema [multiinquilino](https://en.wikipedia.org/wiki/Multitenancy), los inquilinos comparten CPU, conexiones a la base de datos, colas, cachés y enlaces de red. Cuando nada limita cuánto de eso puede tomar un solo inquilino, la importación masiva, el script descontrolado o el pico de tráfico de un inquilino se convierte en la caída de todos los inquilinos. El antipatrón no es el inquilino ocupado; es el diseño que deja que un inquilino ocupado desplace al resto.

## También conocido como

El Azure Architecture Center de Microsoft lo describe como el antipatrón Noisy Neighbor. El mismo término se usa para las máquinas virtuales que comparten un host físico, donde el uso de disco o de caché de un huésped ralentiza a sus vecinos. También vas a oír «inquilino ruidoso», «acaparador de recursos» o «el cliente que lanzó la exportación».

## Síntomas

- **Problemas de rendimiento que van y vienen con la actividad de un cliente.** La latencia de todos los inquilinos se dispara al mismo tiempo, y esos momentos coinciden con los trabajos por lotes o el horario laboral de un solo inquilino.
- **Promedios sanos que esconden inquilinos descontentos.** Las métricas agregadas parecen aceptables, pero el desglose por inquilino muestra a la mayoría sufriendo mientras uno consume la mayor parte de la capacidad.
- **Los tiempos de espera en las colas dominan la latencia.** Los elementos de trabajo esperan en una cola compartida de primero en entrar, primero en salir detrás de miles de elementos de un solo inquilino.
- **Se alcanzan límites compartidos de forma inesperada.** Los pools de conexiones, las cuotas de API de un tercero o las unidades de rendimiento de la base de datos se agotan durante el pico de un inquilino.
- **Los tickets de soporte se amontonan.** Muchos clientes se quejan a la vez de la lentitud, y ninguno de ellos hizo nada fuera de lo común.
- **Nadie puede contestar «¿quién está usando la capacidad?»** La telemetría no tiene una dimensión de inquilino, así que el vecino ruidoso es invisible.

## Causas

- **Recursos compartidos sin límites por inquilino.** Los pools, las colas y las flotas de workers se dimensionan para la carga total y suponen que los inquilinos se comportan de forma parecida.
- **Cargas de trabajo con formas muy distintas.** La mayoría de los inquilinos hace solicitudes interactivas pequeñas; unos cuantos ejecutan exportaciones, importaciones o trabajos de analítica grandes por la misma ruta.
- **Planificación global de primero en entrar, primero en salir.** Una sola cola atiende el trabajo en orden de llegada, así que quien envía más trabajo primero es atendido primero.
- **Presión de costes hacia el empaquetado denso.** Poner muchos inquilinos en una infraestructura compartida es el punto de la multitenencia y su principal ventaja económica. El aislamiento cuesta dinero, así que se pospone.
- **Falta telemetría a nivel de inquilino.** Sin métricas por inquilino, nadie ve un desequilibrio hasta que duele.
- **Funcionalidades sin límites.** Una API que acepta «exportar todo» sin paginación ni tope de tamaño invita a un uso de recursos sin límite.

## Consecuencias

- **Niveles de servicio impredecibles.** Tus objetivos de nivel de servicio dependen de lo que esté haciendo el inquilino más ocupado, que no controlas.
- **Resultados injustos.** Los inquilinos pequeños pagan el precio del uso de un inquilino grande, lo que socava la confianza y puede violar compromisos contractuales.
- **Sobreaprovisionamiento caro.** La reacción habitual es añadir capacidad para todos con tal de absorber los picos de un solo inquilino.
- **Escalados y abandono.** Los clientes afectados escalan sus quejas, y algunos se van, mientras que el inquilino ruidoso puede no saber que causó algo.
- **Respuesta a incidentes más difícil.** Sin aislamiento, un solo actor malicioso (o el bug de un solo inquilino) tiene un radio de impacto que abarca todo el sistema.

## Ejemplo

Una plataforma de facturación de software como servicio (SaaS) les permite a los inquilinos generar lotes de facturas en PDF. Todas las solicitudes van a una sola cola en memoria atendida por un pool fijo de workers. La mayoría de los inquilinos envía de 10 a 50 facturas a fin de mes; un inquilino grande envía 40 000.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

export class InvoiceRenderer {
  private readonly queue: InvoiceJob[] = [];
  private active = 0;

  constructor(private readonly concurrency: number) {}

  submit(jobs: InvoiceJob[]): void {
    this.queue.push(...jobs); // one shared FIFO for everyone
    this.pump();
  }

  private pump(): void {
    while (this.active < this.concurrency && this.queue.length > 0) {
      const job = this.queue.shift()!;
      this.active++;
      renderInvoicePdf(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.pump();
        });
    }
  }
}
```

A las 9:00 del primer día del mes, el inquilino grande envía 40 000 facturas. Con 16 workers a unos 200 milisegundos por factura, la cola tarda más de ocho minutos en vaciarse. Un inquilino pequeño que envía 12 facturas a las 9:01 espera detrás de las 40 000. Nada está roto, y aun así cientos de clientes ven sus facturas «atascadas» mientras un solo cliente obtiene un rendimiento excelente.

## Solución refactorizada

Dale a cada inquilino una porción acotada del recurso compartido, y planifica de forma justa entre los inquilinos en lugar de por orden de llegada. El planificador de abajo mantiene una cola por inquilino y atiende a los inquilinos en orden round-robin, con un tope de cuántos workers puede ocupar a la vez un solo inquilino. El control de admisión rechaza los envíos que empujarían el rezago de un inquilino más allá de una cuota, así que el llamador recibe una señal clara en lugar de una cola que no deja de crecer.

```typescript
interface InvoiceJob {
  tenantId: string;
  invoiceId: string;
}

export class TenantQuotaExceededError extends Error {
  constructor(public readonly tenantId: string, public readonly backlog: number) {
    super(`Tenant ${tenantId} has ${backlog} jobs queued; try again later`);
    this.name = "TenantQuotaExceededError";
  }
}

interface FairSchedulerOptions {
  concurrency: number;          // total workers
  maxActivePerTenant: number;   // cap on workers one tenant can hold
  maxBacklogPerTenant: number;  // admission control
}

export class FairInvoiceScheduler {
  private readonly queues = new Map<string, InvoiceJob[]>();
  private readonly activeByTenant = new Map<string, number>();
  private readonly ring: string[] = []; // tenants with queued work, in round-robin order
  private active = 0;

  constructor(
    private readonly options: FairSchedulerOptions,
    private readonly work: (job: InvoiceJob) => Promise<void>,
  ) {}

  submit(tenantId: string, jobs: InvoiceJob[]): void {
    const queue = this.queues.get(tenantId) ?? [];
    if (queue.length + jobs.length > this.options.maxBacklogPerTenant) {
      throw new TenantQuotaExceededError(tenantId, queue.length);
    }
    if (queue.length === 0) this.ring.push(tenantId);
    queue.push(...jobs);
    this.queues.set(tenantId, queue);
    this.pump();
  }

  private pump(): void {
    let skipped = 0;
    while (this.active < this.options.concurrency && this.ring.length > 0 && skipped < this.ring.length) {
      const tenantId = this.ring.shift()!;
      const queue = this.queues.get(tenantId)!;
      const tenantActive = this.activeByTenant.get(tenantId) ?? 0;

      if (tenantActive >= this.options.maxActivePerTenant) {
        this.ring.push(tenantId); // at its cap; give others a turn
        skipped++;
        continue;
      }

      skipped = 0;
      const job = queue.shift()!;
      if (queue.length > 0) this.ring.push(tenantId);
      else this.queues.delete(tenantId);

      this.active++;
      this.activeByTenant.set(tenantId, tenantActive + 1);
      this.work(job)
        .catch((error) => console.error("render failed", job, error))
        .finally(() => {
          this.active--;
          this.activeByTenant.set(tenantId, (this.activeByTenant.get(tenantId) ?? 1) - 1);
          this.pump();
        });
    }
  }
}

// Usage: 16 workers, no tenant may hold more than 6, backlog capped at 50,000.
declare function renderInvoicePdf(job: InvoiceJob): Promise<void>;

const scheduler = new FairInvoiceScheduler(
  { concurrency: 16, maxActivePerTenant: 6, maxBacklogPerTenant: 50_000 },
  renderInvoicePdf,
);

export function handleBatchRequest(tenantId: string, invoiceIds: string[]): { status: number; body: string } {
  try {
    scheduler.submit(tenantId, invoiceIds.map((invoiceId) => ({ tenantId, invoiceId })));
    return { status: 202, body: "accepted" };
  } catch (error) {
    if (error instanceof TenantQuotaExceededError) return { status: 429, body: error.message };
    throw error;
  }
}
```

Ahora el inquilino grande usa como máximo 6 de los 16 workers, su lote igual termina (en unos 22 minutos en lugar de 8), y las 12 facturas del inquilino pequeño empiezan en una fracción de segundo. Cuando nadie más está ocupado, un refinamiento adicional le permite al inquilino grande tomar prestada la capacidad inactiva; un planificador que conserva el trabajo sube el tope por inquilino cuando las otras colas están vacías.

La planificación justa es una capa. Un enfoque completo suele combinar varias:

- **[Limitación de tasa](../limitación-de-tasa/) por inquilino** en el borde, a menudo con un [token bucket](https://en.wikipedia.org/wiki/Token_bucket), para que las ráfagas de solicitudes estén acotadas antes de llegar a los recursos compartidos. La limitación de tasa impone un contrato por cliente; el [Estrangulamiento](../estrangulamiento/) es la práctica más amplia de degradar o rechazar trabajo cuando todo el sistema se acerca a su capacidad. A menudo necesitas los dos.
- **Particiones de [Mamparo](../mamparo/)** para los distintos tipos de cargas de trabajo, como pools de workers separados para las solicitudes interactivas y las exportaciones masivas, para que un lote nunca pueda dejar sin recursos al tráfico interactivo.
- **Ubicación por niveles.** Mueve a los inquilinos con un uso desproporcionado a una capacidad dedicada, usando [Sellos de despliegue](../sellos-de-despliegue/) o una base de datos dedicada. Muchos productos SaaS venden esto como un nivel premium.
- **La [Fragmentación aleatoria](../fragmentación-aleatoria/)** asigna cada inquilino a un subconjunto pequeño y aleatorio de workers o de nodos, para que un inquilino ruidoso afecte solo a los pocos inquilinos que comparten exactamente su subconjunto.
- **La gestión con una [Cola de prioridad](../cola-de-prioridad/)** cuando algún trabajo es más urgente, aunque la prioridad por sí sola no es justicia: un inquilino ruidoso de alta prioridad igual deja sin recursos a sus pares.
- **Telemetría por inquilino.** Etiqueta cada métrica, log y traza con un identificador de inquilino. No puedes gestionar lo que no puedes atribuir.

## Cuándo usarlo

Aceptar algo del riesgo de vecino ruidoso es una concesión razonable y deliberada cuando:

- **Los inquilinos son pocos, parecidos y fiables.** Los equipos internos con cargas de trabajo comparables pueden no justificar todavía los controles por inquilino.
- **El coste domina y los niveles de servicio son de mejor esfuerzo.** Un nivel gratuito puede compartir capacidad de forma laxa, siempre que los niveles de pago estén aislados de él.
- **La capacidad de sobra es grande en relación con cualquier inquilino.** Si el inquilino más grande puede usar como máximo una fracción pequeña del sistema, la contención no puede perjudicar mucho a los demás.
- **Estás validando un producto.** Al principio, sal con una infraestructura compartida simple, instrumenta el uso por inquilino y añade aislamiento una vez que veas un desequilibrio real.

## Cuándo no usarlo

- **Cuando los inquilinos tienen niveles de servicio contractuales.** Los clientes que pagan no deberían depender del comportamiento de los demás.
- **Cuando las cargas de trabajo varían por órdenes de magnitud.** Los trabajos masivos y las solicitudes interactivas no deben compartir un pool sin límites.
- **Cuando los inquilinos ejecutan código o consultas que no controlas.** Los informes definidos por el usuario, los scripts o las integraciones pueden consumir recursos sin límite.
- **Cuando el modo de fallo de un solo inquilino puede afectar a todos.** Un bucle de reintentos en la integración de un cliente nunca debería convertirse en un incidente de todo el sistema.

## Patrones relacionados

- [Multitenencia](../multitenencia/): la arquitectura que hace posibles los vecinos ruidosos; este antipatrón es su principal riesgo operativo.
- [Mamparo](../mamparo/): particiona los recursos para que un consumidor no pueda agotar lo que necesitan los demás.
- [Limitación de tasa](../limitación-de-tasa/): acota la tasa de solicitudes de cada inquilino en el borde.
- [Estrangulamiento](../estrangulamiento/): control a nivel de todo el sistema que rechaza o degrada el trabajo conforme se agota la capacidad.
- [Fragmentación aleatoria](../fragmentación-aleatoria/): limita cuántos inquilinos comparten destino con cualquier inquilino ruidoso.
- [Sellos de despliegue](../sellos-de-despliegue/): mueve a los inquilinos grandes a su propia copia del stack.
- [Cola de prioridad](../cola-de-prioridad/): ordena el trabajo por importancia, como complemento de la planificación justa.
- [Nivelación de carga basada en colas](../nivelación-de-carga-basada-en-colas/): suaviza las ráfagas, pero necesita justicia por inquilino para no convertirse en la FIFO compartida del ejemplo.

## Referencias y lecturas adicionales

- Microsoft, «Noisy Neighbor antipattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/noisy-neighbor/noisy-neighbor>
- Microsoft, «Architect multitenant solutions on Azure», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/guide/multitenant/overview>
- Microsoft, «Bulkhead pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/bulkhead>
- David Yanacek, «Fairness in multi-tenant systems», Amazon Builders' Library. <https://aws.amazon.com/builders-library/fairness-in-multi-tenant-systems/>
- Colm MacCárthaigh, «Workload isolation using shuffle-sharding», Amazon Builders' Library. <https://aws.amazon.com/builders-library/workload-isolation-using-shuffle-sharding/>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 21, «Handling Overload», que cubre los límites por cliente. <https://sre.google/sre-book/handling-overload/>
- Wikipedia, «Multitenancy». <https://en.wikipedia.org/wiki/Multitenancy>
- Wikipedia, «Cloud computing issues», que habla de la interferencia de rendimiento entre inquilinos. <https://en.wikipedia.org/wiki/Cloud_computing_issues>
