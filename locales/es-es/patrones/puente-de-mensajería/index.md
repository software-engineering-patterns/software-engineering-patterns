---
title: Puente de mensajería
slug: puente-de-mensajería
category: enterprise-integration
kind: pattern
summary: Conecta dos sistemas de mensajería separados con un componente que consume mensajes de los canales de uno y los vuelve a publicar, sin cambios, en los canales correspondientes del otro.
aliases:
  - Puente de mensajes
  - Puente entre brokers
  - Messaging Bridge
  - Message bridge
  - Broker bridge
  - Shovel
tags:
  - messaging
  - integration
  - migration
  - hybrid-cloud
related:
  - adaptador-de-canal
  - traductor-de-mensajes
  - intermediario-de-mensajes
  - entrega-garantizada
  - receptor-idempotente
  - canal-de-mensajes-muertos
  - consumidores-en-competencia
  - interruptor-automático
---
# Puente de mensajería

## Resumen

Un puente de mensajería une dos sistemas de mensajería que no pueden hablar entre sí. Se suscribe a canales seleccionados de un sistema y vuelve a publicar cada mensaje en un canal correspondiente del otro, conservando la carga y la identidad. Las aplicaciones de cada lado siguen usando su propio sistema de mensajería y no saben que el puente existe. Los puentes son un recurso básico en las fusiones de empresas, las configuraciones de nube híbrida y las migraciones graduales de un broker a otro.

## También conocido como

Puente de mensajes, puente entre brokers. RabbitMQ llama «shovel» a su herramienta integrada de puente, y el término a veces se usa de forma genérica.

## Intención

Permitir que aplicaciones conectadas a sistemas de mensajería distintos intercambien mensajes como si compartieran uno solo, sin cambiar ninguna de las aplicaciones y sin obligar a todos a usar un solo producto.

## Problema

Una empresa de logística adquiere a un competidor más pequeño. Los servicios de la empresa matriz se ejecutan sobre un broker de mensajes en la nube. La empresa adquirida ejecuta el software de sus centros de distribución sobre un broker local de otra marca, con otro protocolo, dentro de su propio centro de datos.

El negocio quiere que los centros de distribución reciban las órdenes de despacho del servicio de rutas de la matriz, y que el servicio de rastreo de la matriz reciba los eventos de escaneo de paquetes de los centros. Cada lado es un sistema que funciona, con su propio despliegue, su propio equipo de operaciones y sin presupuesto para una reescritura.

El atajo tentador es hacer que el servicio de rutas llame a un extremo HTTP del sistema de los centros. Eso implica cambiar ambos sistemas, alojar y asegurar extremos nuevos y escribir lógica de reintentos para un enlace entre sitios poco confiable, todo para reemplazar algo que la mensajería ya hace bien. El otro atajo, mover de golpe cada aplicación de los centros al broker de la matriz, es una migración de golpe con un riesgo de golpe.

En lo que ambos lados ya coinciden es en la mensajería. Solo que tienen dos sistemas de mensajería separados, y un mensaje en uno es invisible para el otro.

## Contexto y fuerzas

- **Los sistemas de mensajería no interoperan por defecto.** Los distintos productos usan protocolos, bibliotecas cliente, esquemas de direccionamiento y convenciones de encabezados distintos. Incluso estándares como [AMQP](https://en.wikipedia.org/wiki/Advanced_Message_Queuing_Protocol) tienen versiones incompatibles.
- **Las aplicaciones no deberían cambiar.** Cada lado está probado y desplegado contra su propio broker.
- **La confiabilidad debe sobrevivir al cruce.** Ambos lados pueden ofrecer entrega al menos una vez; el puente no debe convertirse en el eslabón débil que pierde mensajes en medio.
- **Las funciones difieren.** El tamaño máximo de mensaje, los tipos de encabezado, las sesiones, el orden, la entrega programada y las transacciones varían entre productos.
- **Los enlaces entre sitios no son confiables.** El puente debe seguir funcionando durante las particiones de red y ponerse al día después.
- **La migración ocurre por etapas.** Quieres mover a los consumidores uno a la vez mientras los mensajes siguen fluyendo entre lo viejo y lo nuevo.

## Solución

Ejecuta un puente: un proceso (o una función del broker) conectado a ambos sistemas de mensajería a la vez. Para cada ruta con puente, consume mensajes de un canal de origen en el sistema A y los publica en un canal de destino en el sistema B. No interpreta ni transforma la carga de negocio. Solo mapea lo que debe mapearse, como los nombres de los encabezados y las direcciones de destino.

Los participantes son:

- **Sistema de mensajería de origen** y **sistema de mensajería de destino**: dos brokers independientes, posiblemente de productos distintos.
- **Puente**: mantiene un consumidor en el origen y un productor en el destino. Puede ejecutar varias instancias como [Consumidores en competencia](../consumidores-en-competencia/) para rendimiento y disponibilidad.
- **Tabla de rutas**: los pares configurados de canales que se unen con el puente, como `dispatch.orders` en la nube hacia `DEPOT.DISPATCH.IN` en las instalaciones locales.
- **Mapeo de encabezados**: copia los identificadores de mensaje, los identificadores de correlación, los tipos de contenido y los encabezados personalizados a sus equivalentes en el sistema de destino.
- **Canal de errores del puente**: a donde van los mensajes si el destino no puede aceptarlos en absoluto (demasiado grandes, encabezado no admitido), para que no se pierdan.

Existen dos topologías comunes. En la primera, los emisores se dirigen a una «cola de puente» dedicada en su propio broker, y el puente reenvía desde ahí. En la segunda, el puente mantiene en un sistema una cola sombra por cada destino real del otro, así que los emisores se dirigen a lo que parece el destino real y nunca saben que hay un puente de por medio. La segunda es más amigable con las migraciones: cuando un consumidor se mueve al broker nuevo, solo cambias la configuración del puente.

Traza con cuidado las fronteras con los patrones cercanos. Un [Adaptador de canal](../adaptador-de-canal/) conecta un sistema de mensajería con una *aplicación* que no habla mensajería; un puente conecta un sistema de mensajería con *otro sistema de mensajería*. Un [Traductor de mensajes](../traductor-de-mensajes/) cambia el formato de un mensaje; un puente deliberadamente no lo hace, y si los formatos difieren agregas un traductor en uno de los lados. Un [Intermediario de mensajes](../intermediario-de-mensajes/) enruta los mensajes a destinos según reglas y contenido; un puente simplemente conecta pares fijos de canales entre sistemas.

## Estructura

```mermaid
flowchart LR
    subgraph Cloud[Cloud broker]
        RS[Routing service] --> DQ[(dispatch.orders)]
        SQ[(parcel.scans)] --> TS[Tracking service]
    end
    subgraph Bridge[Messaging bridge, N instances]
        F1[Forward: dispatch.orders to DEPOT.DISPATCH.IN]
        F2[Forward: DEPOT.SCANS.OUT to parcel.scans]
        ERR[(bridge.errors)]
    end
    subgraph OnPrem[On-premises broker]
        DI[(DEPOT.DISPATCH.IN)] --> DP[Depot software]
        DP --> DO[(DEPOT.SCANS.OUT)]
    end
    DQ --> F1 --> DI
    DO --> F2 --> SQ
    F1 -.-> ERR
    F2 -.-> ERR
```

El servicio de rutas publica las órdenes de despacho en su propio broker como siempre. El puente las consume, publica cada una en la cola local y confirma el origen solo después de que el destino haya confirmado. El software de los centros consume de su cola local y publica localmente los eventos de escaneo, que el puente reenvía a la nube en la dirección opuesta. Los mensajes que el destino no puede aceptar van al canal de errores del puente con una explicación.

## Ejemplo

El puente de abajo trabaja contra dos interfaces de transporte, así que el mismo código puede unir cualquier par de brokers. Conserva el identificador del mensaje para la deduplicación posterior, marca un encabezado de salto para evitar que los mensajes den vueltas entre dos rutas bidireccionales, revisa el límite de tamaño del destino y pausa una ruta mientras el destino no está sano en lugar de desgastarse con reintentos.

```typescript
interface BridgedMessage {
  id: string;
  body: Uint8Array;
  headers: Record<string, string>;
}

interface SourceTransport {
  consume(channel: string, handler: (message: BridgedMessage) => Promise<"ack" | "retry">): () => Promise<void>;
}

interface TargetTransport {
  readonly maxMessageBytes: number;
  publish(channel: string, message: BridgedMessage): Promise<void>; // resolves after the broker confirms
}

interface Route {
  name: string;
  from: string;
  to: string;
}

export class MessagingBridge {
  private readonly stoppers: (() => Promise<void>)[] = [];

  constructor(
    private readonly bridgeId: string,
    private readonly source: SourceTransport,
    private readonly target: TargetTransport,
    private readonly errorChannel: string,
    private readonly log: (entry: Record<string, unknown>) => void,
  ) {}

  start(routes: Route[]): void {
    for (const route of routes) {
      let pausedUntil = 0;
      const stop = this.source.consume(route.from, async (message) => {
        if (Date.now() < pausedUntil) return "retry";

        const hops = (message.headers["x-bridge-hops"] ?? "").split(",").filter(Boolean);
        if (hops.includes(this.bridgeId)) {
          this.log({ level: "warn", event: "loop-dropped", route: route.name, messageId: message.id });
          return "ack"; // this message already crossed this bridge once
        }

        const forwarded: BridgedMessage = {
          id: message.id, // same id on both sides: receivers can dedupe
          body: message.body,
          headers: {
            ...message.headers,
            "x-bridge-hops": [...hops, this.bridgeId].join(","),
            "x-bridge-source": route.from,
          },
        };

        if (message.body.byteLength > this.target.maxMessageBytes) {
          await this.target.publish(this.errorChannel, {
            ...forwarded,
            headers: { ...forwarded.headers, "x-bridge-error": `body exceeds ${this.target.maxMessageBytes} bytes` },
          });
          return "ack";
        }

        try {
          await this.target.publish(route.to, forwarded);
          return "ack";
        } catch (error) {
          // Infrastructure failure on the far side: back off without burning delivery attempts.
          pausedUntil = Date.now() + 15_000;
          this.log({ level: "error", event: "target-unavailable", route: route.name, error: String(error) });
          return "retry";
        }
      });
      this.stoppers.push(stop);
    }
  }

  async stop(): Promise<void> {
    await Promise.all(this.stoppers.map((stop) => stop()));
  }
}
```

Conectarlo para el escenario de la adquisición requiere un puente por dirección, porque cada dirección tiene un origen y un destino distintos.

```typescript
declare function connectCloudBroker(): Promise<SourceTransport & TargetTransport>;
declare function connectDepotBroker(): Promise<SourceTransport & TargetTransport>;

const [cloud, depot] = await Promise.all([connectCloudBroker(), connectDepotBroker()]);
const log = (entry: Record<string, unknown>) => console.log(JSON.stringify(entry));

const toDepot = new MessagingBridge("bridge-dc1", cloud, depot, "BRIDGE.ERRORS", log);
toDepot.start([{ name: "dispatch-orders", from: "dispatch.orders", to: "DEPOT.DISPATCH.IN" }]);

const toCloud = new MessagingBridge("bridge-dc1", depot, cloud, "bridge.errors", log);
toCloud.start([{ name: "parcel-scans", from: "DEPOT.SCANS.OUT", to: "parcel.scans" }]);

process.once("SIGTERM", async () => {
  await Promise.all([toDepot.stop(), toCloud.stop()]);
});
```

Como el puente confirma el origen solo después de que el destino confirma, una caída entre ambos pasos envía el mensaje otra vez. Eso es entrega al menos una vez a través del puente, y es por eso que los receptores de ambos lados deberían aplicar el patrón [Receptor idempotente](../receptor-idempotente/) con el identificador de mensaje conservado como clave.

## Cuándo usarlo

- Dos organizaciones, o dos partes de una, ejecutan productos de mensajería distintos y necesitan intercambiar mensajes sin que ninguna reescriba.
- Estás migrando de un broker a otro y quieres mover a los productores y consumidores uno a la vez mientras el tráfico sigue fluyendo.
- Extiendes un sistema local con componentes alojados en la nube, y cada lado debería conservar su broker local por latencia y resiliencia.
- Los sitios están conectados por un enlace poco confiable, y quieres que cada sitio siga funcionando de forma local y se ponga al día cuando el enlace devuelva.
- Una aplicación heredada solo puede hablar con un broker viejo, y los servicios nuevos no deberían tener que hacerlo.

## Cuándo no usarlo

- Cuando del otro lado hay una aplicación, no un sistema de mensajería. Usa un [Adaptador de canal](../adaptador-de-canal/).
- Cuando los dos lados necesitan una solicitud síncrona y una respuesta inmediata. Un puente agrega saltos asíncronos y latencia.
- Cuando una aplicación depende de una función del broker que el otro lado no puede reproducir, como las transacciones distribuidas, las sesiones estrictas o los mensajes muy grandes. El puente no puede inventar la semántica que falta.
- Cuando controlas ambos lados y puedes consolidar en un solo sistema de mensajería en un tiempo razonable. Un puente permanente es un costo operativo permanente.
- Cuando el volumen de mensajes es tan alto que duplicar el trabajo de broker de cada mensaje es inasequible.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Las aplicaciones de ambos lados no cambian | Cada mensaje con puente lo manejan dos brokers y un proceso más |
| Permite migraciones de broker graduales y de bajo riesgo | Las funciones presentes en un solo lado se pierden en la ruta con puente |
| Cada sitio sigue funcionando durante las particiones de red | Agrega latencia y otro lugar donde se acumulan atrasos |
| Reutiliza las garantías existentes de entrega al menos una vez | Son posibles los duplicados y los receptores deben deduplicar |
| Puede escalarse con instancias del puente en competencia | El orden entre instancias no se conserva a menos que particiones |

La tensión central está entre la comodidad y la permanencia. Un puente es la forma menos invasiva de conectar dos mundos de mensajería, y justo por eso tiende a quedarse. Trátalo como una frontera deliberada de largo plazo (entre empresas o sitios, con su propio responsable, monitoreo y plan de capacidad) o como una herramienta temporal de migración con fecha de fin y una lista de rutas por retirar. El peor puente es el que se instaló para una migración de tres meses y sigue en ejecución cinco años después sin nadie que recuerde su tabla de rutas.

## Notas de implementación

- **Confirma solo después de la confirmación del destino.** El puente es un salto de [Entrega garantizada](../entrega-garantizada/). Consume con confirmación manual y publica con confirmaciones.
- **Conserva la identidad.** Lleva sin cambios el identificador de mensaje y el identificador de correlación para que la deduplicación y el rastreo funcionen de extremo a extremo.
- **Mapea los encabezados de forma explícita.** Los tipos de encabezado y los nombres reservados difieren entre productos. Mantén un mapeo probado en lugar de copiar a ciegas.
- **Evita los ciclos.** Las rutas bidireccionales pueden hacer rebotar los mensajes de un lado a otro para siempre. Marca encabezados de salto o de origen y descarta los mensajes que ya cruzaron.
- **Respeta los límites del lado más débil.** Revisa los límites de tamaño, de número de encabezados y de tasa del destino antes de publicar, y envía los rechazos a un canal de errores del puente o a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/).
- **Distingue las fallas de infraestructura de los mensajes venenosos.** Si el destino está caído, cada mensaje falla; esa no es razón para mandar a mensajes muertos miles de mensajes buenos. Pausa la ruta, como con un [Interruptor automático](../interruptor-automático/), y conserva los límites de entrega normales para los mensajes que fallan de forma individual.
- **Vacía antes de quitar.** Al migrar, conserva el puente hasta que los mensajes en tránsito en el broker viejo, incluidos los que esperan en las colas de reintento y de errores, se hayan entregado.
- **Monitorea ambos extremos.** Lleva la cuenta de la profundidad de la cola de origen, la tasa de reenvío y la antigüedad de extremo a extremo por ruta.

## Usos conocidos

- RabbitMQ Shovel mueve mensajes de una cola en un broker a un exchange o una cola en otro, incluso entre AMQP 0-9-1 y AMQP 1.0.
- RabbitMQ Federation une exchanges y colas entre brokers y sitios a través de redes poco confiables.
- MirrorMaker 2 de Apache Kafka replica tópicos entre clústeres de Kafka para la georreplicación y la migración.
- El NServiceBus Messaging Bridge conecta extremos que usan transportes distintos, y el Azure Architecture Center de Microsoft lo describe como una implementación del patrón.
- Apache Camel y Spring Integration ofrecen componentes de puente para conectar canales y extremos.

## Patrones relacionados

- [Adaptador de canal](../adaptador-de-canal/): conecta un sistema de mensajería con una aplicación en lugar de con otro sistema de mensajería.
- [Traductor de mensajes](../traductor-de-mensajes/): agrégalo cuando los dos lados necesitan formatos distintos; el puente en sí deja pasar las cargas tal cual.
- [Intermediario de mensajes](../intermediario-de-mensajes/): enruta según reglas y contenido; un puente conecta pares fijos de canales entre sistemas.
- [Entrega garantizada](../entrega-garantizada/): la propiedad que el puente debe conservar a través del cruce.
- [Receptor idempotente](../receptor-idempotente/): maneja los duplicados que produce el puente de al menos una vez.
- [Canal de mensajes muertos](../canal-de-mensajes-muertos/): a donde van los mensajes que el destino nunca podrá aceptar.
- [Consumidores en competencia](../consumidores-en-competencia/): cómo escalar las instancias del puente.
- [Interruptor automático](../interruptor-automático/): pausa el reenvío mientras el sistema de destino está caído.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Messaging Bridge», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingBridge.html>
- Microsoft, «Messaging Bridge pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/messaging-bridge>
- Documentación de RabbitMQ, «Shovel plugin». <https://www.rabbitmq.com/docs/shovel>
- Documentación de RabbitMQ, «Federation plugin». <https://www.rabbitmq.com/docs/federation>
- Documentación de Apache Kafka, «Geo-Replication (Cross-Cluster Data Mirroring)». <https://kafka.apache.org/documentation/#georeplication>
- Documentación de Apache Camel, «Messaging Bridge». <https://camel.apache.org/components/latest/eips/messaging-bridge.html>
- Referencia de Spring Integration, «Messaging Bridge». <https://docs.spring.io/spring-integration/reference/bridge.html>
- Wikipedia, «Message-oriented middleware». <https://en.wikipedia.org/wiki/Message-oriented_middleware>
