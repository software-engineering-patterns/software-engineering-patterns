---
title: Filtro de mensajes
slug: filtro-de-mensajes
category: enterprise-integration
kind: pattern
summary: Deja pasar solo los mensajes que le importan a un receptor y descarta el resto, según criterios aplicados a cada mensaje.
aliases:
  - Filtro
  - Message Filter
  - Filter
tags:
  - messaging
  - integration
  - routing
  - filtering
related:
  - enrutador-basado-en-contenido
  - consumidor-selectivo
  - filtro-de-contenido
  - enrutador-de-mensajes
  - receptor-idempotente
  - canal-de-publicación-suscripción
  - tuberías-y-filtros
  - enrutador-dinámico
---
# Filtro de mensajes

## Resumen

Un filtro de mensajes se coloca en un canal con una entrada y una salida. Para cada mensaje, evalúa una condición y reenvía el mensaje sin cambios o lo descarta. Así, los receptores ven solo los mensajes que les importan, sin tener que conocer, analizar ni rechazar todo lo demás que viaja por el canal.

## También conocido como

Filtro (filter). En las APIs de procesamiento de flujos, la misma operación aparece como `filter`, la [función de orden superior filter](https://en.wikipedia.org/wiki/Filter_(higher-order_function)) aplicada a un flujo.

## Intención

Quitar de un canal los mensajes que no interesan antes de que lleguen a un receptor, para que el receptor procese solo los mensajes para los que fue construido.

## Problema

Una plataforma de pagos publica cada autorización de tarjeta en un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): decenas de miles por minuto, de todos los comercios y importes. El nuevo servicio de revisión manual de fraude solo necesita las autorizaciones de más de 5000 dólares estadounidenses de comercios en categorías de alto riesgo, quizá el 0,1 por ciento del tráfico.

Si el servicio de revisión se suscribe al flujo completo, debe deserializar cada mensaje, revisar el importe y la categoría del comercio, y descartar 999 de cada 1000. Ahora el código del servicio de revisión está atiborrado de lógica de rechazo, su escalado lo determina un tráfico que no le importa, y su cola se llena de mensajes irrelevantes cada vez que se atrasa. Pedirle al servicio de autorizaciones que publique un flujo separado de «autorizaciones arriesgadas de alto valor» lo resolvería para este consumidor, pero entonces el equipo de autorizaciones sería dueño de un canal a la medida por cada necesidad posterior.

Lo que quieres es un paso pequeño y separado que deje pasar solo los mensajes que las personas revisoras de fraude deberían ver.

## Contexto y fuerzas

- **Los publicadores no deberían adaptar su salida a cada consumidor.** Difundir un solo flujo completo mantiene simple y desacoplado al publicador.
- **Los consumidores no deberían procesar lo que no necesitan.** Los mensajes irrelevantes cuestan ancho de banda, CPU, espacio en la cola y atención en los logs.
- **Descartar es una decisión.** Descartar un mensaje a propósito debe poder distinguirse de perderlo por accidente.
- **Los criterios cambian.** El umbral de fraude se moverá; el filtro debería ser fácil de ajustar sin tocar al publicador ni al consumidor.
- **El lugar del filtrado importa.** Filtrar en el broker ahorra tráfico de red; filtrar en el consumidor mantiene la lógica cerca de su dueño; un componente de filtro separado queda en medio.
- **Algunos filtros necesitan memoria.** Quitar duplicados o limitar la tasa por cliente requiere recordar mensajes anteriores, lo que cambia el carácter operativo del filtro.

## Solución

Coloca un filtro en el camino hacia el receptor. El filtro evalúa un predicado contra cada mensaje. Si el predicado es verdadero, el mensaje continúa sin cambios hacia el canal de salida. Si no, el filtro lo descarta, y opcionalmente lo envía a un canal de descartes o lo cuenta.

Los participantes son:

- **Canal de entrada**: lleva el flujo completo.
- **Filtro**: contiene el predicado y lo aplica a cada mensaje. Nunca modifica el mensaje.
- **Canal de salida**: lleva al receptor solo los mensajes aceptados.
- **Gestión de descartes** (opcional): una métrica, un log a nivel de depuración o un canal de descartes para auditoría.

El filtro es el miembro más simple de la familia de enrutamiento, y vale la pena tener claras las diferencias:

- Un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) elige una de varias salidas. Un filtro es un enrutador con una sola salida más «ninguna parte».
- Un [Consumidor selectivo](../consumidor-selectivo/) hace el mismo trabajo dentro del extremo receptor, normalmente mediante un selector del lado del broker o un filtro de suscripción. Un filtro de mensajes es un componente separado en el pipeline.
- Un [Filtro de contenido](../filtro-de-contenido/) tiene un nombre parecido y un trabajo que no tiene relación: quita campos de dentro de un mensaje, mientras que un filtro de mensajes quita mensajes completos.
- Un [Receptor idempotente](../receptor-idempotente/) puede verse como un filtro con estado cuyo predicado es «¿ya vi este ID de mensaje antes?».

Como un filtro tiene una entrada y una salida, se compone de forma natural en un pipeline de [Tuberías y filtros](../tuberías-y-filtros/).

## Estructura

```mermaid
flowchart LR
    A[Authorization service] --> PS[(authorizations, publish-subscribe)]
    PS --> L[Ledger]
    PS --> AN[Analytics]
    PS --> F{Message Filter: amount over 5000 and high-risk MCC}
    F -->|accept| OUT[(fraud.review-candidates)]
    F -->|reject| DISC[Count and discard]
    OUT --> FR[Fraud review service]
```

Cada suscriptor recibe cada autorización. El libro mayor y la analítica las quieren todas. El camino de revisión de fraude tiene un filtro delante, así que su propio canal y su servicio solo llevan la pequeña fracción que califica. Los mensajes rechazados se cuentan para que se note una caída repentina a cero mensajes aceptados.

## Ejemplo

Un filtro es infraestructura genérica con un predicado intercambiable. Esta versión admite predicados sin estado y registra los recuentos de aceptados y rechazados.

```typescript
interface Message<T> {
  headers: { messageId: string; type: string } & Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

export type Predicate<T> = (message: Message<T>) => boolean;

export class MessageFilter<T> {
  private accepted = 0;
  private rejected = 0;

  constructor(
    private readonly name: string,
    private readonly predicate: Predicate<T>,
    private readonly output: Channel<T>,
    private readonly discard?: Channel<T>, // optional audit trail
  ) {}

  async handle(message: Message<T>): Promise<void> {
    if (this.predicate(message)) {
      this.accepted++;
      await this.output.send(message);
      return;
    }
    this.rejected++;
    if (this.discard) await this.discard.send(message);
  }

  stats(): { name: string; accepted: number; rejected: number } {
    return { name: this.name, accepted: this.accepted, rejected: this.rejected };
  }
}
```

El filtro de revisión de fraude combina predicados pequeños para que cada condición pueda probarse y cambiarse de forma independiente. El umbral y las categorías vienen de la configuración, así que el equipo de fraude puede ajustarlos sin un cambio de código.

```typescript
interface Authorization {
  authorizationId: string;
  merchantId: string;
  merchantCategoryCode: string; // ISO 18245 MCC, for example "7995" for gambling
  amountMinor: number;
  currency: string;
  approved: boolean;
}

const all =
  <T>(...predicates: Predicate<T>[]): Predicate<T> =>
  (message) =>
    predicates.every((p) => p(message));

interface FraudFilterConfig {
  minAmountMinorUsd: number;
  highRiskCategories: ReadonlySet<string>;
}

function fraudReviewCandidates(config: FraudFilterConfig): Predicate<Authorization> {
  const isApproved: Predicate<Authorization> = (m) => m.body.approved;
  const isUsd: Predicate<Authorization> = (m) => m.body.currency === "USD";
  const isHighValue: Predicate<Authorization> = (m) => m.body.amountMinor >= config.minAmountMinorUsd;
  const isHighRisk: Predicate<Authorization> = (m) => config.highRiskCategories.has(m.body.merchantCategoryCode);
  return all(isApproved, isUsd, isHighValue, isHighRisk);
}

const fraudFilter = new MessageFilter<Authorization>(
  "fraud-review-candidates",
  fraudReviewCandidates({
    minAmountMinorUsd: 500_000, // 5,000.00 USD
    highRiskCategories: new Set(["4829", "6051", "7995"]),
  }),
  channel<Authorization>("fraud.review-candidates"),
);

subscribe<Authorization>("payments.authorizations", (message) => fraudFilter.handle(message));
setInterval(() => metrics.gauge("filter.stats", fraudFilter.stats()), 30_000);

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const metrics: { gauge(name: string, value: Record<string, string | number>): void };
```

Observa el predicado `isUsd`. El primer borrador de este filtro comparaba importes sin revisar la moneda, y habría tratado en silencio 5000 yenes japoneses (unos 35 dólares) como un importe alto. Los filtros fallan en silencio, así que sus predicados merecen pruebas con datos realistas e incómodos: otras monedas, campos faltantes, importes en el límite.

Si tu broker admite filtros de suscripción (por ejemplo, filtros parecidos a SQL en las suscripciones de tópicos, o políticas de filtro en un tópico de notificaciones), puedes llevar el mismo predicado al broker y no ejecutar un componente de filtro. La lógica es la misma; solo cambia su ubicación.

## Cuándo usarlo

- Un receptor necesita un subconjunto pequeño y bien definido de un flujo más grande que otros receptores consumen completo.
- No puedes o no quieres cambiar al publicador para que produzca un flujo a la medida.
- Quieres sacar la lógica de rechazo del código de negocio del receptor, para que el receptor pueda suponer que cada mensaje que ve es relevante.
- Estás construyendo un pipeline de procesamiento y necesitas un paso que quite mensajes de prueba, heartbeats o eventos de otros inquilinos.
- Necesitas bloquear los mensajes malos conocidos o no deseados (por ejemplo, eventos de una región dada de baja) antes de que lleguen a los sistemas posteriores.

## Cuándo no usarlo

- Cada mensaje debe llegar a algún manejador. Descartar es el trabajo del filtro; si los mensajes rechazados deberían ir a algún sitio, usa un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) con destinos explícitos.
- El broker puede filtrar por ti. Los filtros de suscripción del lado del broker o un [Consumidor selectivo](../consumidor-selectivo/) ahorran tráfico de red y un componente extra.
- Quieres quitar campos sensibles o voluminosos, no mensajes completos. Eso es un [Filtro de contenido](../filtro-de-contenido/).
- El predicado necesita búsquedas costosas por mensaje. Enriquece primero el flujo, o reconsidera si un filtro es el lugar correcto para esa decisión.
- La fracción que conservas es grande y el coste de procesar mensajes extra en el receptor es trivial. Un filtro agrega un salto y un componente que operar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los receptores ven solo los mensajes relevantes | Los mensajes descartados desaparecen; un predicado equivocado pierde datos en silencio |
| El publicador sigue siendo genérico y desacoplado | Otro componente o salto que desplegar y supervisar |
| Los criterios del filtro pueden cambiar de forma independiente del publicador y del receptor | Los criterios dividen la lógica de negocio entre el filtro y el receptor |
| Se compone limpiamente en pipelines | Los filtros con estado (deduplicación, limitación) necesitan almacenamiento y limpieza |
| Reduce la carga, la profundidad de la cola y el ruido para el receptor | Filtrar después del transporte todavía paga el coste de red de los mensajes descartados |

La tensión central está entre la simplicidad y el silencio. Un filtro es tan simple como pueden serlo los componentes de integración, y esa simplicidad oculta su riesgo principal: un filtro que lo descarta todo parece exactamente un día tranquilo. Trata los recuentos de aceptados y rechazados como métricas de primera clase, alerta sobre una proporción inusual y, en caso de duda, conserva un canal de descartes con un periodo de retención corto para poder averiguar qué descartaste.

## Notas de implementación

- **Nunca mutes.** Un filtro que cambia los mensajes es un traductor disfrazado. Mantenlo de solo lectura.
- **Prefiere los predicados sin estado.** Si necesitas estado, como para la deduplicación, nómbralo como tal (un [Receptor idempotente](../receptor-idempotente/)) y diseña de forma deliberada su almacenamiento, su expiración y su recuperación.
- **Filtra tan temprano como sea barato.** El filtrado del lado del broker ahorra lo más; un componente de filtro cerca del origen ahorra la red y la cola del receptor; filtrar dentro del receptor no ahorra nada salvo claridad del código.
- **Enruta por encabezados donde sea posible.** Un filtro que lee solo los encabezados evita deserializar cuerpos que está a punto de descartar.
- **Sé explícito con los datos faltantes.** Decide si un mensaje sin `merchantCategoryCode` pasa o falla, y pruébalo. En JavaScript, las comparaciones con undefined se evalúan a false en silencio.
- **Versiona el predicado.** Registra la configuración del filtro al arrancar para que puedas saber qué regla estaba vigente cuando se descartó un mensaje.

## Usos conocidos

- Apache Camel ofrece un EIP Filter (`filter(predicate)`) que detiene los mensajes que no coinciden.
- El extremo de filtro de Spring Integration deja pasar o descarta mensajes y puede enviar los mensajes rechazados a un canal de descartes.
- Las políticas de filtro de suscripción de Amazon SNS permiten que cada suscriptor reciba solo los mensajes cuyos atributos o cuerpo coinciden con la política.
- Las suscripciones a tópicos de Azure Service Bus admiten filtros SQL y de correlación para que cada suscripción reciba un subconjunto de los mensajes del tópico.
- Kafka Streams ofrece las operaciones `filter` y `filterNot` sobre los flujos.

## Patrones relacionados

- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): elige entre varios destinos; un filtro tiene un destino o ninguno.
- [Consumidor selectivo](../consumidor-selectivo/): aplica la misma idea dentro del extremo receptor o del broker.
- [Filtro de contenido](../filtro-de-contenido/): quita datos de dentro de un mensaje en lugar de quitar mensajes.
- [Enrutador de mensajes](../enrutador-de-mensajes/): la familia más amplia de componentes que deciden a dónde van los mensajes.
- [Receptor idempotente](../receptor-idempotente/): un filtro con estado que descarta los duplicados.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): el canal de difusión detrás del cual más a menudo se colocan los filtros.
- [Tuberías y filtros](../tuberías-y-filtros/): el estilo arquitectónico en el que los filtros se componen en pipelines.
- [Enrutador dinámico](../enrutador-dinámico/): se combina con filtros cuando los receptores anuncian sus propios criterios.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Define el Message Filter como un patrón de enrutamiento y lo compara con el Selective Consumer.
- Gregor Hohpe, «Message Filter», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Filter.html>
- Gregor Hohpe, «Selective Consumer», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageSelector.html>
- Documentación de Apache Camel, «Filter». <https://camel.apache.org/components/latest/eips/filter-eip.html>
- Referencia de Spring Integration, «Filter». <https://docs.spring.io/spring-integration/reference/filter.html>
- Amazon Web Services, «Amazon SNS message filtering», Amazon SNS Developer Guide. <https://docs.aws.amazon.com/sns/latest/dg/sns-message-filtering.html>
- Microsoft, «Topic filters and actions», documentación de Azure Service Bus. <https://learn.microsoft.com/en-us/azure/service-bus-messaging/topic-filters>
- Documentación de Apache Kafka, «Kafka Streams». <https://kafka.apache.org/documentation/streams/>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
