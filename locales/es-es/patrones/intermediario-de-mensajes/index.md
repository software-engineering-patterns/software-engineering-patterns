---
title: Intermediario de mensajes
slug: intermediario-de-mensajes
category: enterprise-integration
kind: pattern
summary: Enruta mensajes entre muchas aplicaciones a través de un centro único que recibe cada mensaje, determina sus destinos, lo traduce cuando hace falta y lo reenvía.
aliases:
  - Centro de integración
  - Integración de concentrador y radios
  - Message Broker
  - Integration hub
  - Hub-and-spoke integration
tags:
  - messaging
  - routing
  - integration
  - middleware
related:
  - intermediario
  - bus-de-mensajes
  - enrutador-de-mensajes
  - traductor-de-mensajes
  - modelo-de-datos-canónico
  - enrutador-basado-en-contenido
  - canal-de-publicación-suscripción
  - normalizador
---
# Intermediario de mensajes

## Resumen

Un intermediario de mensajes es un centro de integración central. Las aplicaciones le envían sus mensajes al intermediario y reciben mensajes de él; el intermediario decide a dónde debe ir cada mensaje, lo convierte al formato que espera cada receptor y lo entrega. Los emisores y los receptores solo conocen al intermediario, así que las reglas de enrutamiento y de traducción que de otro modo estarían dispersas en cada conexión entre pares viven en un solo lugar.

## También conocido como

Centro de integración (integration hub), integración de [concentrador y radios](https://en.wikipedia.org/wiki/Spoke%E2%80%93hub_distribution_paradigm) (hub-and-spoke). Ten cuidado con el nombre: en el habla cotidiana, «message broker» también significa un servidor de [middleware orientado a mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware) como RabbitMQ o ActiveMQ. Esos productos ofrecen canales y entrega. El patrón que se describe aquí trata de la lógica de enrutamiento y de traducción que se ubica en medio, que puedes construir sobre un producto así.

## Intención

Desacoplar el destino de un mensaje de su emisor y mantener un control central sobre el flujo de mensajes, enrutando cada mensaje a través de un centro que es dueño de las reglas sobre a dónde van los mensajes y cómo se transforman.

## Problema

Un distribuidor de suministros médicos opera seis sistemas centrales: un sistema de gestión de relaciones con clientes (CRM), un sistema de gestión de pedidos, un sistema de gestión de almacenes, un sistema de facturación, un portal de proveedores y un almacén de datos para informes. Con los años, cada par que necesitaba comunicarse obtuvo su propia conexión. El sistema de pedidos envía los pedidos al almacén en texto de ancho fijo y a facturación como XML. El CRM empuja los cambios de clientes a pedidos, facturación y informes en tres formas distintas. Cuando facturación cambió del producto de un proveedor a otro, otros cuatro sistemas tuvieron que cambiar su código de salida.

Con n sistemas, la integración punto a punto puede necesitar hasta n(n-1)/2 conexiones, cada una con sus propias decisiones de enrutamiento y conversiones de formato. Seis sistemas implican hasta 15 integraciones; doce implican hasta 66. Nadie puede responder «¿quién recibe las actualizaciones de clientes?» sin leer el código de cada emisor. Agregar un séptimo sistema, la nueva tienda de comercio electrónico, implica tocar la mayoría de los existentes.

El conocimiento del enrutamiento es el problema. Está repartido en cada emisor, y cada emisor paga por cada cambio en cada receptor.

## Contexto y fuerzas

- **Muchas aplicaciones, muchos flujos.** El número de integraciones crece mucho más rápido que el número de sistemas.
- **Los emisores no deberían conocer a los receptores.** Un emisor que nombra a sus receptores debe cambiar cada vez que ellos cambian.
- **Los formatos difieren y seguirán difiriendo.** No se puede hacer que las aplicaciones empaquetadas y los sistemas heredados se pongan de acuerdo en un solo esquema.
- **Alguien necesita el panorama completo.** Los equipos de operaciones, seguridad y auditoría quieren un solo lugar para ver, supervisar y controlar qué mensajes van a dónde.
- **Los componentes centrales concentran el riesgo.** Un centro por el que pasa cada mensaje es un cuello de botella de rendimiento y un punto único de fallo, a menos que diseñes para ambas cosas.
- **Los equipos centrales también se vuelven cuellos de botella.** Si cada cambio a un flujo necesita al equipo de integración, la entrega se vuelve más lenta.

## Solución

Pon un intermediario de mensajes en el centro. Cada aplicación se conecta al intermediario con un canal de entrada y uno de salida, normalmente mediante un [Adaptador de canal](../adaptador-de-canal/) o una [Pasarela de mensajería](../pasarela-de-mensajería/). El intermediario recibe cada mensaje, lo traduce a una forma interna común, aplica reglas de enrutamiento para decidir los destinos, traduce el mensaje al formato de cada destino y lo envía.

Los participantes son:

- **Aplicaciones radio**: los sistemas que se integran. Cada uno habla solo con el intermediario.
- **Traductores de entrada**: convierten el formato nativo de cada aplicación al modelo interno del intermediario, a menudo un [Modelo de datos canónico](../modelo-de-datos-canónico/). Juntos actúan como un [Normalizador](../normalizador/).
- **Reglas de enrutamiento**: deciden, por mensaje, qué aplicaciones deberían recibirlo. Internamente son componentes de [Enrutador de mensajes](../enrutador-de-mensajes/), a menudo reglas de [Enrutador basado en contenido](../enrutador-basado-en-contenido/) y de lista de destinatarios.
- **Traductores de salida**: convierten del modelo interno al formato de cada receptor, usando componentes de [Traductor de mensajes](../traductor-de-mensajes/).
- **Entorno de ejecución del intermediario**: aloja las reglas y los traductores, gestiona los canales y ofrece supervisión y gestión de errores.

El libro de EIP presenta el Message Broker como un patrón arquitectónico que agrupa estos patrones más pequeños de enrutamiento y transformación en un centro. Compáralo con tres vecinos:

- El patrón arquitectónico [Intermediario](../intermediario/) (de los libros POSA) trata de la invocación remota: los clientes llaman a los servicios mediante proxies, y el intermediario localiza los servidores. El intermediario de mensajes trata de enrutar mensajes asíncronos entre aplicaciones.
- Un [Bus de mensajes](../bus-de-mensajes/) es una infraestructura compartida donde las aplicaciones acuerdan canales, formatos de mensaje y comandos comunes, para que puedan hablar sin un centro inteligente en medio. Un bus empuja el acuerdo hacia los extremos; un intermediario mantiene la inteligencia en el centro.
- Un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) permite que los receptores elijan lo que escuchan suscribiéndose. Un intermediario decide por ellos, según reglas centrales.

## Estructura

```mermaid
flowchart LR
    CRM[CRM] --> In1[Inbound translator]
    Orders[Order system] --> In2[Inbound translator]
    In1 --> Router{Routing rules}
    In2 --> Router
    Router --> Out1[Outbound translator]
    Router --> Out2[Outbound translator]
    Router --> Out3[Outbound translator]
    Out1 --> Billing[Billing]
    Out2 --> WMS[Warehouse]
    Out3 --> Reporting[Reporting]
    subgraph Broker[Message broker hub]
        In1
        In2
        Router
        Out1
        Out2
        Out3
    end
```

Los mensajes entran por la izquierda en el formato nativo de cada emisor. Los traductores de entrada los convierten a la forma canónica, las reglas de enrutamiento eligen los destinos y los traductores de salida producen el formato de cada receptor. Agregar la tienda implica un traductor de entrada, quizá un traductor de salida y unas cuantas reglas de enrutamiento. Ninguna aplicación existente cambia.

## Ejemplo

El intermediario de abajo es el núcleo, del lado de la aplicación, de un centro así. Una interfaz `Transport` representa al producto de mensajería subyacente. Las reglas de enrutamiento son datos más predicados, así que pueden listarse, probarse y revisarse en un solo archivo.

```typescript
interface RawMessage {
  source: string;       // which application sent it
  contentType: string;  // "application/json", "text/x-fixed-width", ...
  body: string;
  headers: Record<string, string>;
}

interface Transport {
  subscribe(channel: string, handler: (message: RawMessage) => Promise<void>): void;
  send(channel: string, message: RawMessage): Promise<void>;
}

// Canonical model shared inside the hub.
type CanonicalEvent =
  | { kind: "CustomerChanged"; customerId: string; name: string; creditHold: boolean; region: string }
  | { kind: "OrderPlaced"; orderId: string; customerId: string; lines: { sku: string; quantity: number }[]; region: string };

interface Spoke {
  name: string;
  inboundChannel: string;
  outboundChannel: string;
  toCanonical?: (message: RawMessage) => CanonicalEvent;
  fromCanonical?: (event: CanonicalEvent) => RawMessage;
}

interface RoutingRule {
  name: string;
  matches: (event: CanonicalEvent) => boolean;
  destinations: string[];
}

class UnroutableMessageError extends Error {}

class MessageBroker {
  private readonly spokes = new Map<string, Spoke>();

  constructor(
    private readonly transport: Transport,
    private readonly rules: RoutingRule[],
    private readonly invalidChannel: string,
  ) {}

  register(spoke: Spoke): void {
    this.spokes.set(spoke.name, spoke);
    if (spoke.toCanonical) {
      this.transport.subscribe(spoke.inboundChannel, (message) => this.route(spoke, message));
    }
  }

  private async route(sender: Spoke, message: RawMessage): Promise<void> {
    let event: CanonicalEvent;
    try {
      event = sender.toCanonical!(message);
    } catch (error) {
      await this.transport.send(this.invalidChannel, { ...message, headers: { ...message.headers, error: String(error) } });
      return;
    }

    const destinations = new Set(this.rules.filter((r) => r.matches(event)).flatMap((r) => r.destinations));
    destinations.delete(sender.name); // never echo a message back to its sender
    if (destinations.size === 0) throw new UnroutableMessageError(`no route for ${event.kind} from ${sender.name}`);

    await Promise.all(
      [...destinations].map(async (name) => {
        const target = this.spokes.get(name);
        if (!target?.fromCanonical) throw new UnroutableMessageError(`destination ${name} is not registered`);
        const outbound = target.fromCanonical(event);
        outbound.headers["correlation-id"] = message.headers["correlation-id"] ?? crypto.randomUUID();
        await this.transport.send(target.outboundChannel, outbound);
      }),
    );
  }
}
```

La parte interesante para el negocio es la tabla de reglas y los traductores. El almacén quiere texto de ancho fijo; informes quiere JSON; facturación debe enterarse de inmediato de los clientes con crédito suspendido:

```typescript
declare const transport: Transport;

const rules: RoutingRule[] = [
  { name: "orders-to-fulfillment", matches: (e) => e.kind === "OrderPlaced", destinations: ["warehouse", "billing", "reporting"] },
  { name: "customer-to-orders", matches: (e) => e.kind === "CustomerChanged", destinations: ["orders", "reporting"] },
  { name: "credit-holds-to-billing", matches: (e) => e.kind === "CustomerChanged" && e.creditHold, destinations: ["billing"] },
];

const broker = new MessageBroker(transport, rules, "hub.invalid");

broker.register({
  name: "crm",
  inboundChannel: "crm.out",
  outboundChannel: "crm.in",
  toCanonical: (m) => {
    const c = JSON.parse(m.body) as { id: string; displayName: string; onHold: "Y" | "N"; territory: string };
    return { kind: "CustomerChanged", customerId: c.id, name: c.displayName, creditHold: c.onHold === "Y", region: c.territory };
  },
});

broker.register({
  name: "warehouse",
  inboundChannel: "wms.out",
  outboundChannel: "wms.in",
  fromCanonical: (e) => {
    if (e.kind !== "OrderPlaced") throw new UnroutableMessageError("warehouse accepts orders only");
    const lines = e.lines.map((l) => `${l.sku.padEnd(12)}${String(l.quantity).padStart(6, "0")}`).join("\n");
    return { source: "hub", contentType: "text/x-fixed-width", body: `ORD${e.orderId.padEnd(16)}\n${lines}`, headers: {} };
  },
});

broker.register({
  name: "reporting",
  inboundChannel: "reporting.out",
  outboundChannel: "reporting.in",
  fromCanonical: (e) => ({ source: "hub", contentType: "application/json", body: JSON.stringify(e), headers: {} }),
});
// orders and billing are registered the same way.
```

Observa lo que no está: el CRM no sabe que facturación existe, y el almacén no sabe de dónde vienen los pedidos. La tabla de reglas también es la documentación del panorama de integración.

## Cuándo usarlo

- Integras muchas aplicaciones, sobre todo sistemas empaquetados o heredados que no puedes cambiar, y las conexiones punto a punto se están multiplicando.
- Las aplicaciones usan formatos y protocolos distintos, y quieres un solo lugar que sea dueño de las conversiones.
- Un equipo central es responsable de la integración, la supervisión y el cumplimiento, y necesita un solo lugar para ver y controlar los flujos.
- Las reglas de enrutamiento cambian con más frecuencia que las aplicaciones, por ejemplo, a medida que se agregan regiones, socios o subsidiarias.
- Necesitas un tratamiento transversal consistente de cada mensaje: auditoría, gestión de mensajes inválidos y reproducción.

## Cuándo no usarlo

- Tienes un puñado de servicios de un solo equipo que puede ponerse de acuerdo en los formatos de eventos. Un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) o un [Bus de mensajes](../bus-de-mensajes/) con «extremos inteligentes y tuberías tontas» es más simple.
- Muchos equipos autónomos publican versiones de forma independiente. Un centro por el que debe pasar cada cambio se vuelve un cuello de botella organizacional.
- Necesitas un rendimiento muy alto o una latencia muy baja en unos cuantos flujos. Un canal directo evita el salto extra y el coste de la traducción.
- El intermediario empezaría a contener lógica de negocio (precios, elegibilidad, aprobaciones). Eso pertenece a las aplicaciones o a un [Gestor de procesos](../gestor-de-procesos/).
- Solo necesitas transparencia de ubicación para las llamadas remotas. Eso es el patrón arquitectónico [Intermediario](../intermediario/), no este.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reduce hasta n(n-1)/2 integraciones punto a punto a n conexiones con el centro | El centro es un posible punto único de fallo y cuello de botella de rendimiento |
| Los emisores y los receptores no se conocen entre sí | Cada flujo depende del equipo del centro y de su ciclo de entregas |
| Las reglas de enrutamiento y de traducción viven en un solo lugar que puede revisarse | El centro puede crecer hasta volverse un repositorio de lógica grande y frágil |
| Supervisión, auditoría y gestión de errores centralizadas | Un salto extra y transformaciones extra en cada mensaje |
| Las aplicaciones nuevas se conectan sin cambiar las existentes | Los modelos canónicos derivan en compromisos que no le quedan bien a ningún sistema |

La tensión central está entre el control central y la autonomía de los equipos. Un centro te da un solo lugar para ver, gobernar y cambiar cada integración, que es exactamente lo que necesita una empresa con muchas aplicaciones empaquetadas. El mismo centro se vuelve una cola de solicitudes de cambio y un cajón de sastre de lógica cuando muchos equipos independientes construyen sus propios servicios. Esta es la razón principal por la que el movimiento de microservicios favoreció los «extremos inteligentes y tuberías tontas». Usa un intermediario donde las aplicaciones no pueden ser inteligentes, y mantenlo delgado.

## Notas de implementación

- **Mantén el centro sin estado y escálalo horizontalmente.** Ejecuta varias instancias que lean de los mismos canales de entrada como [Consumidores en competencia](../consumidores-en-competencia/). Guarda cualquier estado en el sistema de mensajería o en una base de datos.
- **Considera una jerarquía de intermediarios.** El libro de EIP lo recomienda para panoramas grandes: un intermediario local por unidad de negocio o región enruta el tráfico local, y un intermediario de nivel superior gestiona el tráfico entre ellos, de forma muy parecida a las subredes en una red.
- **Usa un canal de mensajes inválidos.** Los mensajes que fallan en la traducción deben ir a algún lugar visible, nunca descartarse en silencio (consulta [Canal de mensajes inválidos](../canal-de-mensajes-inválidos/)).
- **Trata la tabla de reglas como código.** Versiónala, revísala y pruébala con mensajes de muestra para cada regla.
- **Versiona el modelo canónico.** Agregar campos es fácil; cambiar el significado no. Los traductores hacen sobrevivibles los cambios incompatibles, pero solo si versionas de forma deliberada.
- **No dejes que el centro orqueste.** Enrutar y traducir es su trabajo. Los procesos de negocio de varios pasos pertenecen a un gestor de procesos, que bien puede ejecutarse junto al intermediario.

## Usos conocidos

- Los intermediarios de integración como IBM Integration Bus (antes WebSphere Message Broker), TIBCO y Microsoft BizTalk Server, que ofrecen enrutamiento y transformación basados en un centro.
- Apache Camel y Spring Integration, que se usan comúnmente para construir centros al estilo de un intermediario en Java.
- Los enrutadores de eventos en la nube como Amazon EventBridge, donde reglas centrales hacen coincidir eventos y los enrutan a destinos, transformando opcionalmente la entrada.
- Las funciones de integración empresarial de Azure Logic Apps, que ofrecen mapeo de esquemas y enrutamiento para mensajes de negocio a negocio.

## Patrones relacionados

- [Intermediario](../intermediario/): el patrón arquitectónico para la invocación remota mediante un intermediario; relacionado en espíritu, distinto en propósito.
- [Bus de mensajes](../bus-de-mensajes/): la alternativa que se apoya en formatos y canales compartidos en lugar de un centro inteligente.
- [Enrutador de mensajes](../enrutador-de-mensajes/): el bloque de construcción de enrutamiento dentro del intermediario.
- [Traductor de mensajes](../traductor-de-mensajes/): el bloque de construcción de transformación dentro del intermediario.
- [Modelo de datos canónico](../modelo-de-datos-canónico/): el modelo interno compartido que evita que los traductores se multipliquen.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): el tipo de regla de enrutamiento más común en un centro.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): permite que los receptores elijan suscribiéndose, en lugar de una regla central.
- [Normalizador](../normalizador/): convierte muchos formatos de entrada en uno, como hace el lado de entrada del intermediario.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. La entrada original del catálogo para Message Broker. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Message Broker», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageBroker.html>
- Frank Buschmann, Regine Meunier, Hans Rohnert, Peter Sommerlad y Michael Stal, *Pattern-Oriented Software Architecture, Volume 1: A System of Patterns*, Wiley, 1996. Describe el patrón arquitectónico Broker como comparación.
- James Lewis y Martin Fowler, «Microservices», martinfowler.com, 2014. Trata los «extremos inteligentes y tuberías tontas» como una reacción a los centros de integración centralizados. <https://martinfowler.com/articles/microservices.html>
- Documentación de Apache Camel, «Message Broker». <https://camel.apache.org/components/latest/eips/message-broker.html>
- Amazon Web Services, «What Is Amazon EventBridge?», Amazon EventBridge User Guide. <https://docs.aws.amazon.com/eventbridge/latest/userguide/eb-what-is.html>
- Microsoft, «Publisher-Subscriber pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- Wikipedia, «Message broker». <https://en.wikipedia.org/wiki/Message_broker>
- Wikipedia, «Enterprise service bus». <https://en.wikipedia.org/wiki/Enterprise_service_bus>
