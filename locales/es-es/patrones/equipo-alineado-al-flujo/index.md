---
title: Equipo alineado al flujo
slug: equipo-alineado-al-flujo
category: organizational
kind: pattern
summary: Un equipo multifuncional y de larga vida alineado a un flujo de cambio del negocio, dueño de él desde la idea hasta producción y la operación con el menor número posible de entregas entre equipos.
aliases:
  - Equipo de flujo
  - Equipo de producto
  - Equipo de flujo de valor
  - Stream-Aligned Team
  - Stream Team
  - Product Team
  - Value Stream Team
tags:
  - organization
  - team-topology
  - ownership
  - flow
related:
  - equipo-de-plataforma
  - equipo-habilitador
  - equipo-de-subsistema-complicado
  - maniobra-inversa-de-conway
  - equipo-multifuncional
  - equipo-de-funcionalidad
  - servicio-por-equipo
  - equipo-de-dos-pizzas
---
# Equipo alineado al flujo

## Resumen

Un equipo alineado al flujo está alineado a un solo flujo de trabajo valioso: un producto, un recorrido del cliente, una capacidad del negocio o un segmento de personas usuarias. Tiene las habilidades y el acceso para llevar un cambio desde la idea hasta producción y operarlo ahí, sin pasarle el trabajo a otros equipos. En *Team Topologies*, es el tipo de equipo principal; los otros tres tipos existen para ayudar a los equipos alineados al flujo a ir más rápido.

## También conocido como

Equipo de flujo (Stream Team), equipo de producto (Product Team) o equipo de flujo de valor (Value Stream Team). Muchas organizaciones usan «equipo de producto» o «equipo de misión» para más o menos la misma idea. El término mismo viene de *Team Topologies* de Matthew Skelton y Manuel Pais, que se construye sobre la idea lean del [flujo de valor](https://en.wikipedia.org/wiki/Value_stream).

## Intención

Maximizar el flujo de cambio de una parte del negocio dándole a un solo equipo la responsabilidad de punta a punta sobre ella, para que la mayor parte del trabajo empiece y termine dentro de ese equipo.

## Problema

Un supermercado en línea quiere mejorar su experiencia de devoluciones. Los clientes se quejan de que los reembolsos tardan una semana y de que la página de devoluciones es confusa. En la organización actual, el trabajo va así. Una responsable de producto escribe un requisito. El equipo de frontend diseña y construye la página nueva en su siguiente sprint. El equipo de backend, que atiende a otros ocho solicitantes, programa el cambio de la API para el próximo mes. El equipo de bases de datos revisa el cambio de esquema. QA prueba todo en un entorno de staging compartido. Operaciones lo despliega en la ventana de entregas mensual. Cuando después los reembolsos fallan en producción, operaciones llama al equipo de backend, que sospecha de la integración de pagos, que pertenece a otro equipo más.

Cada equipo es competente y está ocupado. El problema es la forma del trabajo: una mejora pequeña necesita cinco entregas entre equipos, cinco colas y cinco conjuntos de prioridades alineados. El tiempo de entrega está dominado por la espera, no por la construcción. Nadie es dueño del resultado de las devoluciones, así que nadie nota que el retraso del reembolso es el verdadero problema del cliente, no el diseño de la página.

## Contexto y fuerzas

- **Las entregas entre equipos cuestan tiempo y conocimiento.** Cada cola entre equipos añade espera, y cada entrega pierde contexto.
- **La propiedad impulsa la calidad.** Los equipos que operan lo que construyen corrigen las causas de los incidentes, no solo los síntomas.
- **La carga cognitiva es finita.** Un equipo que es dueño de demasiado dominio, demasiados servicios o demasiadas tecnologías se vuelve lento y comete errores.
- **Los especialistas escasean.** No todos los equipos pueden tener su propio experto en bases de datos, su ingeniera de seguridad o su científico de datos.
- **Los flujos del negocio tienen velocidades distintas.** El checkout cambia cada semana; los informes fiscales cambian cada año. Un solo equipo compartido no puede atender bien ambos ritmos.
- **La estabilidad construye confianza.** Los equipos que se quedan juntos aprenden su dominio y se conocen entre sí; los equipos formados por proyecto empiezan desde cero cada vez.

## Solución

Forma un equipo alrededor de un flujo de trabajo y dale todo lo que necesita para entregar ese flujo por su cuenta.

- **Elige el flujo.** Un flujo puede ser un producto (la app móvil), un recorrido del cliente (devoluciones y reembolsos), una capacidad del negocio (precios), un perfil de persona usuaria (clientes de pequeñas empresas) o una geografía. El flujo debería ser significativo para el negocio y caber dentro de la carga cognitiva de un equipo.
- **Haz al equipo multifuncional.** Incluye las habilidades necesarias para la mayoría de los cambios: producto, diseño, frontend, backend, pruebas, datos y conocimiento de operaciones. No toda persona necesita todas las habilidades, pero el equipo en conjunto sí.
- **Dale la propiedad.** El equipo es dueño del código, los datos, los pipelines y la operación en producción de su flujo. Decide cómo construir las cosas dentro de las restricciones acordadas.
- **Mantenlo de larga vida y pequeño.** Un equipo estable de más o menos cinco a nueve personas, en línea con la idea del [Equipo de dos pizzas](../equipo-de-dos-pizzas/).
- **Rodéalo de apoyo.** Un [Equipo de plataforma](../equipo-de-plataforma/) da infraestructura de autoservicio, un [Equipo habilitador](../equipo-habilitador/) le ayuda a aprender capacidades nuevas y un [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/) gestiona las áreas de conocimiento especializado profundo.

Los participantes son:

- **El flujo**: una corriente continua de cambios valiosos para los clientes o para el negocio.
- **El equipo alineado al flujo**: es dueño de ese flujo de punta a punta.
- **Equipos de apoyo**: equipos de plataforma, habilitadores y de subsistema complicado que reducen la carga del equipo alineado al flujo.
- **Interfaces del equipo**: APIs, herramientas de plataforma de autoservicio y formas documentadas de trabajar con otros equipos.

## Estructura

```mermaid
flowchart LR
    C[Customers] --> R[Returns stream-aligned team]
    R --> UI[Returns page]
    R --> SVC[Returns service and data]
    R --> OPS[Dashboards, alerts, on-call]
    P[Platform team] -- X-as-a-Service --> R
    E[Enabling team] -. facilitating, time-boxed .-> R
    CS[Fraud-scoring complicated-subsystem team] -- X-as-a-Service --> SVC
```

Las necesidades de los clientes fluyen directamente al equipo de devoluciones, que es dueño de la página, el servicio, los datos y las operaciones. El equipo de plataforma da despliegue, observabilidad y bases de datos como productos de autoservicio. Un equipo habilitador ayuda de vez en cuando, por un tiempo limitado. Un equipo de subsistema complicado da la evaluación de fraude mediante una API bien definida. Casi cada cambio de devoluciones empieza y termina dentro de una sola caja.

## Ejemplo

¿Qué aspecto tiene «de punta a punta» en el código? Abajo hay una porción del servicio del equipo de devoluciones. Todo aquí pertenece al mismo equipo: las reglas del dominio, el gestor HTTP, la persistencia, el indicador de funcionalidad y las métricas de nivel de servicio. Las únicas dependencias externas son interfaces estrechas que da el equipo de plataforma (métricas, indicadores) y el subsistema de evaluación de fraude, que el equipo consume como servicios.

```typescript
// Contracts supplied by other teams, consumed as services.
interface Metrics {
  increment(name: string, tags?: Record<string, string>): void;
  timing(name: string, ms: number, tags?: Record<string, string>): void;
}
interface FeatureFlags {
  isEnabled(flag: string, context: { customerId: string }): boolean;
}
interface FraudScoring {
  scoreReturn(input: { customerId: string; orderId: string; amountCents: number }): Promise<{ risk: "low" | "medium" | "high" }>;
}

// Owned by the returns team.
interface ReturnRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: "damaged" | "wrong-item" | "not-needed";
  status: "requested" | "refunded" | "manual-review";
  createdAt: Date;
}

interface ReturnsRepository {
  save(request: ReturnRequest): Promise<void>;
  countRecentForCustomer(customerId: string, days: number): Promise<number>;
}

interface Refunds {
  refund(orderId: string, amountCents: number, idempotencyKey: string): Promise<void>;
}

export class ReturnsService {
  constructor(
    private readonly repo: ReturnsRepository,
    private readonly refunds: Refunds,
    private readonly fraud: FraudScoring,
    private readonly flags: FeatureFlags,
    private readonly metrics: Metrics,
  ) {}

  async requestReturn(input: Omit<ReturnRequest, "id" | "status" | "createdAt">): Promise<ReturnRequest> {
    const started = performance.now();
    const request: ReturnRequest = { ...input, id: crypto.randomUUID(), status: "requested", createdAt: new Date() };

    // The team's own experiment: instant refunds for low-risk, low-value returns.
    if (this.flags.isEnabled("instant-refunds", { customerId: input.customerId })) {
      const [{ risk }, recent] = await Promise.all([
        this.fraud.scoreReturn(input),
        this.repo.countRecentForCustomer(input.customerId, 30),
      ]);
      if (risk === "low" && recent < 3 && input.amountCents <= 5_000) {
        await this.refunds.refund(input.orderId, input.amountCents, request.id);
        request.status = "refunded";
      } else {
        request.status = "manual-review";
      }
    }

    await this.repo.save(request);
    this.metrics.increment("returns.requested", { status: request.status, reason: input.reason });
    this.metrics.timing("returns.request_latency", performance.now() - started);
    return request;
  }
}
```

El equipo lo conecta a su propio endpoint HTTP y lo entrega mediante su propio pipeline, detrás de un indicador que controla:

```typescript
interface HttpRequest { body: unknown; customerId: string }
interface HttpResponse { status: number; body: unknown }

export function makeReturnsHandler(service: ReturnsService) {
  return async (req: HttpRequest): Promise<HttpResponse> => {
    const body = req.body as { orderId?: string; amountCents?: number; reason?: ReturnRequest["reason"] };
    if (!body.orderId || typeof body.amountCents !== "number" || !body.reason) {
      return { status: 400, body: { error: "orderId, amountCents, and reason are required" } };
    }
    const created = await service.requestReturn({
      orderId: body.orderId,
      customerId: req.customerId,
      amountCents: body.amountCents,
      reason: body.reason,
    });
    return { status: 201, body: { id: created.id, status: created.status } };
  };
}
```

Nada en este ejemplo es ingenioso. El punto es quién lo escribió. La idea de los «reembolsos instantáneos» vino del equipo viendo su propio panel de latencia de reembolsos. El equipo activó el indicador para el 5 % de los clientes el martes, revisó las métricas el miércoles y amplió el despliegue el jueves. No se involucró el backlog de ningún otro equipo. Compáralo con el proceso de cinco entregas del planteamiento del problema.

## Cuándo usarlo

- Una parte del negocio cambia a menudo y se beneficia de una retroalimentación rápida, como el checkout, la incorporación, la búsqueda o las devoluciones.
- Puedes identificar un flujo que sea significativo para los clientes y lo bastante pequeño para que un equipo lo entienda y lo opere.
- Los equipos hoy se esperan entre sí para la mayoría de los cambios, y las esperas siguen las capas técnicas.
- Estás aplicando la [Maniobra inversa de Conway](../maniobra-inversa-de-conway/) y necesitas la forma de equipo predeterminada para la nueva estructura.
- Quieres que los equipos sean dueños de resultados (tiempo de reembolso, tasa de conversión) en lugar de productos de trabajo (tickets cerrados).
- Tienes, o estás construyendo, una plataforma que permite a los equipos obtener la infraestructura por autoservicio para que el flujo no se bloquee en operaciones.

## Cuándo no usarlo

- El flujo requiere un conocimiento especializado profundo que solo tienen unas cuantas personas, como un motor de trading en tiempo real o un modelo de reconocimiento de voz. Un [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/) puede encajar mejor.
- El trabajo es infraestructura indiferenciada que usan muchos flujos. Ese es trabajo para un [Equipo de plataforma](../equipo-de-plataforma/).
- No hay plataforma y el equipo tendría que construir y operar su propio clúster de Kubernetes, las operaciones de base de datos y el sistema de CI. La carga cognitiva va a aplastar el trabajo del flujo.
- La organización es tan pequeña que todos ya trabajan en todo. Un solo equipo ya está alineado al flujo de todo el producto.
- El «flujo» es un proyecto de vida corta. Los equipos alineados al flujo están pensados para ser de larga vida; para algo de una sola vez, un equipo de proyecto temporal puede ser más barato.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| La mayoría de los cambios no necesitan entregas entre equipos, así que baja el tiempo de entrega | Necesita habilidades amplias en cada equipo, lo que puede ser difícil de contratar |
| Propiedad clara de los resultados y de producción | Riesgo de soluciones duplicadas entre equipos sin una plataforma o una comunidad |
| Retroalimentación rápida de los clientes al equipo que puede actuar | La profundidad de especialistas puede quedar delgada cuando la experiencia se reparte entre equipos |
| Los equipos de larga vida construyen conocimiento del dominio y confianza | Elegir mal la frontera del flujo es costoso de cambiar |
| Escala añadiendo equipos y no coordinación | Depende mucho de la calidad de la plataforma; sin ella, la carga cognitiva explota |

La tensión central está entre la autonomía y la carga cognitiva. Cuanto más posee un equipo alineado al flujo, menos entregas necesita, pero más tiene que entender y operar. Resuélvelo manteniendo el flujo lo bastante estrecho para un solo equipo y moviendo a otro sitio todo lo que no sea específico del flujo: la infraestructura genérica a una plataforma, la experiencia rara a un equipo de subsistema complicado y las brechas de capacidad a una ayuda con tiempo acotado de un equipo habilitador.

## Notas de implementación

- **Nombra el flujo, no la tecnología.** «Devoluciones y reembolsos» es un flujo. «Backend en Java» no.
- **Anota de qué es dueño el equipo.** Servicios, repositorios, paneles, alertas y guardia. La propiedad ambigua es por donde se cuelan los incidentes.
- **Define la API del equipo.** *Team Topologies* sugiere que cada equipo publique cómo trabajar con él: sus servicios y su documentación, sus canales de comunicación y en qué se está centrando ahora.
- **Vigila la sobrecarga cognitiva.** Las señales incluyen un número creciente de incidentes, una incorporación larga y que el equipo diga «la verdad no sabemos cómo funciona esa parte». Divide el flujo o mueve trabajo a los equipos de apoyo.
- **Prefiere las interacciones X como servicio.** Un equipo alineado al flujo debería consumir sobre todo las capacidades de otros equipos mediante interfaces estables. Una colaboración larga con otro equipo es señal de que una frontera no está clara.
- **Distínguelo de un [Equipo de funcionalidad](../equipo-de-funcionalidad/).** Un equipo de funcionalidad toma cualquier funcionalidad de un backlog compartido de todo el producto; un equipo alineado al flujo es dueño a largo plazo de un flujo y de su comportamiento en producción.
- **Mide el flujo.** El tiempo de entrega de los cambios, la frecuencia de despliegue, la tasa de fallos de los cambios y el tiempo para restablecer el servicio, popularizados por *Accelerate*, son buenos indicadores de si el flujo fluye.

## Usos conocidos

- *Team Topologies* (2019) define el equipo alineado al flujo como el tipo de equipo principal, con los equipos de plataforma, habilitadores y de subsistema complicado como apoyo.
- Los equipos de Amazon dueños de servicios, que construyen y operan sus propios servicios, son un precursor citado con frecuencia.
- Los «squads» de Spotify, descritos por Henrik Kniberg y Anders Ivarsson en 2012, eran equipos multifuncionales de larga vida alineados a partes del producto.
- La descripción de Martin Fowler de los equipos centrados en las capacidades del negocio en martinfowler.com trata la misma forma y sus límites.

## Patrones relacionados

- [Equipo de plataforma](../equipo-de-plataforma/): da capacidades de autoservicio que mantienen a los equipos alineados al flujo centrados en su flujo.
- [Equipo habilitador](../equipo-habilitador/): ayuda a los equipos alineados al flujo a adquirir habilidades nuevas y después se retira.
- [Equipo de subsistema complicado](../equipo-de-subsistema-complicado/): es dueño de componentes especializados que consumen los equipos alineados al flujo.
- [Maniobra inversa de Conway](../maniobra-inversa-de-conway/): la reorganización deliberada que suele crear equipos alineados al flujo.
- [Equipo multifuncional](../equipo-multifuncional/): la mezcla de habilidades que hace posible la propiedad de punta a punta.
- [Equipo de funcionalidad](../equipo-de-funcionalidad/): una forma de equipo relacionada que trabaja sobre todo el producto en lugar de un solo flujo.
- [Servicio por equipo](../servicio-por-equipo/): la regla de propiedad de servicios que siguen los equipos alineados al flujo en una arquitectura de microservicios.
- [Equipo de dos pizzas](../equipo-de-dos-pizzas/): la guía de tamaño que mantiene pequeños a los equipos alineados al flujo.

## Referencias y lecturas adicionales

- Matthew Skelton y Manuel Pais, *Team Topologies: Organizing Business and Technology Teams for Fast Flow*, IT Revolution, 2019. <https://teamtopologies.com/book>
- Team Topologies, «Key Concepts». <https://teamtopologies.com/key-concepts>
- Martin Fowler, «Team Topologies», martinfowler.com, 2023. <https://martinfowler.com/bliki/TeamTopologies.html>
- Nicole Forsgren, Jez Humble y Gene Kim, *Accelerate: The Science of Lean Software and DevOps*, IT Revolution, 2018. <https://itrevolution.com/product/accelerate/>
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. <https://martinfowler.com/articles/microservices.html>
- Henrik Kniberg y Anders Ivarsson, «Scaling Agile @ Spotify with Tribes, Squads, Chapters & Guilds», 2012.
- Mik Kersten, *Project to Product: How to Survive and Thrive in the Age of Digital Disruption with the Flow Framework*, IT Revolution, 2018.
- Melvin E. Conway, «How Do Committees Invent?», *Datamation*, abril de 1968. <https://www.melconway.com/Home/Committees_Paper.html>
