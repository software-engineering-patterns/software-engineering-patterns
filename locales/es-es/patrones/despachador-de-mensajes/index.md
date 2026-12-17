---
title: Despachador de mensajes
slug: despachador-de-mensajes
category: enterprise-integration
kind: pattern
summary: Un consumidor recibe los mensajes de un canal y le entrega cada uno a un ejecutor, para que muchos ejecutores puedan trabajar de forma coordinada detrás de un solo extremo.
aliases:
  - Despachador y ejecutores
  - Message Dispatcher
  - Dispatcher and Performers
tags:
  - messaging
  - concurrency
  - integration
  - eip
related:
  - consumidores-en-competencia
  - consumidor-dirigido-por-eventos
  - enrutador-basado-en-contenido
  - consumidor-selectivo
  - pool-de-hilos
  - activador-de-servicios
  - convoy-secuencial
  - reactor
---
# Despachador de mensajes

## Resumen

Un despachador de mensajes es un solo consumidor sobre un canal que no procesa los mensajes por sí mismo. Recibe cada mensaje y se lo pasa a un ejecutor: un trabajador tomado de un grupo, o un manejador elegido según el tipo de mensaje. Como un solo componente ve cada mensaje, puede coordinar a los ejecutores de formas que los consumidores independientes no pueden, como mantener en secuencia los mensajes del mismo pedido o darle a cada tipo de mensaje su propio manejador.

## También conocido como

Despachador y ejecutores (dispatcher and performers). Dentro de los frameworks, el despachador a menudo es invisible: un contenedor de listeners, un canal con ejecutor o una biblioteca de «consumidor en paralelo».

## Intención

Permitir que varios ejecutores procesen los mensajes de un canal de forma concurrente mientras un solo despachador controla qué ejecutor recibe cada mensaje y cuándo.

## Problema

Un sistema de gestión de almacenes consume un solo flujo de eventos de pedidos: `OrderPlaced`, `OrderAmended`, `OrderCanceled` y `StockReserved`. El rendimiento superó a un solo hilo manejador, así que el equipo probó el patrón [Consumidores en competencia](../consumidores-en-competencia/) iniciando ocho procesos consumidores sobre la cola.

El rendimiento subió, y también apareció un nuevo tipo de error. Cuando un cliente hacía un pedido y lo cancelaba dos segundos después, los dos eventos a menudo caían en consumidores distintos. A veces la cancelación se procesaba primero, no encontraba ningún pedido y se descartaba; luego la creación del pedido generaba una lista de preparación de pedidos para un pedido que ya no existía. Los preparadores de pedidos recorrían los pasillos por mercancía que nadie quería.

El equipo también descubrió que cada consumidor abría su propia conexión al broker y su propio grupo de conexiones a la base de datos, y que la estructura de «un tipo de evento por manejador» que querían habría requerido una cola y un consumidor separados por tipo, algo que el equipo de origen no estaba dispuesto a publicar.

Lo que necesitaban era paralelismo entre pedidos distintos, orden estricto dentro del mismo pedido y un solo lugar para enrutar cada tipo de evento al código correcto, todo sin cambiar el canal.

## Contexto y fuerzas

- **Rendimiento.** El procesamiento debe ser concurrente; un manejador a la vez es demasiado lento.
- **Orden por clave.** Los mensajes sobre la misma entidad deben procesarse en orden de llegada, mientras que las entidades no relacionadas pueden avanzar en paralelo.
- **Recursos compartidos.** Las conexiones al broker, las sesiones y las cachés son caras o no son seguras para hilos, así que no todos los trabajadores pueden tener las suyas.
- **Procesamiento especializado.** Los distintos tipos de mensaje necesitan código distinto, pero llegan por un solo canal.
- **Control.** Alguien tiene que decidir cuánto trabajo hay en tránsito y cuándo dejar de tomar mensajes.
- **Simplicidad.** La lógica de coordinación es fácil de equivocar de forma sutil, y cada cola dentro del proceso es un lugar más donde los mensajes pueden esperar o perderse.

## Solución

Pon un despachador sobre el canal y dale un conjunto de ejecutores. Hohpe y Woolf describen la solución como un despachador «que consume mensajes de un canal y los distribuye a los ejecutores». El despachador es el único consumidor que ve el broker. Para cada mensaje obtiene un ejecutor, ya sea tomando cualquiera libre de un grupo o eligiendo uno especializado según las propiedades del mensaje, y le entrega el mensaje. Los ejecutores procesan los mensajes de forma concurrente, normalmente en sus propios hilos o tareas asíncronas.

Esto se distingue de los consumidores en competencia en dónde se toma la decisión. Con los consumidores en competencia, el broker decide qué consumidor recibe un mensaje y los consumidores no saben nada unos de otros. Con un despachador de mensajes, tu código decide, dentro de un proceso, así que puede aplicar reglas que el broker no conoce: orden por clave, enrutamiento por tipo, prioridad o un límite de concurrencia compartido por todos los ejecutores.

También se distingue de un [Enrutador basado en contenido](../enrutador-basado-en-contenido/). Un enrutador envía mensajes a otros canales; un despachador se los entrega a objetos en el mismo proceso, sin ningún canal extra de por medio. Y se distingue de un [Consumidor selectivo](../consumidor-selectivo/), donde el sistema de mensajería filtra los mensajes antes de la entrega; el despachador lo recibe todo y decide después.

Los participantes son:

- **Despachador**: consume del canal, elige un ejecutor, hace cumplir los límites de concurrencia y acusa recibo de los mensajes o los rechaza cuando los ejecutores terminan.
- **Ejecutores**: los objetos que hacen el trabajo. Pueden ser trabajadores idénticos de un [Pool de hilos](../pool-de-hilos/) o manejadores especializados registrados por tipo de mensaje.
- **Política de despacho**: la regla para elegir un ejecutor (cualquiera libre, por tipo, por clave) y para ordenar el trabajo.

## Estructura

```mermaid
flowchart LR
    Q[(order-events queue)] --> D{Dispatcher}
    D -->|OrderPlaced| P1[Placement performer]
    D -->|OrderAmended| P2[Amendment performer]
    D -->|OrderCanceled| P3[Cancellation performer]
    D -->|StockReserved| P4[Reservation performer]
```

El broker le entrega cada mensaje al despachador. El despachador mira el tipo de mensaje para elegir un ejecutor y el ID del pedido para elegir un carril. Los mensajes del mismo carril se ejecutan uno tras otro; los carriles distintos se ejecutan en paralelo, hasta un límite global. Cuando un ejecutor termina, el despachador le acusa recibo del mensaje al broker.

## Ejemplo

Este despachador enruta los eventos de pedidos por tipo, mantiene el orden por pedido mediante carriles (cadenas de promesas indexadas por ID de pedido) y limita la concurrencia total. Su método `dispatch` se resuelve solo cuando hay un espacio libre, así que el consumidor que lo llama se frena de forma natural cuando los ejecutores están ocupados.

```typescript
interface InboundMessage {
  type: string;
  key: string; // the entity whose messages must stay in order
  body: unknown;
  ack(): Promise<void>;
  reject(requeue: boolean): Promise<void>;
}

type Performer = (body: unknown) => Promise<void>;

export class MessageDispatcher {
  private readonly performers = new Map<string, Performer>();
  private readonly lanes = new Map<string, Promise<void>>();
  private readonly waiting: Array<() => void> = [];
  private active = 0;

  constructor(private readonly maxInFlight: number) {}

  register<T>(type: string, parse: (raw: unknown) => T, perform: (msg: T) => Promise<void>): this {
    this.performers.set(type, (raw) => perform(parse(raw)));
    return this;
  }

  async dispatch(message: InboundMessage): Promise<void> {
    const performer = this.performers.get(message.type);
    if (!performer) {
      await message.reject(false); // unknown type: let the broker dead-letter it
      return;
    }

    await this.acquire();
    const previous = this.lanes.get(message.key) ?? Promise.resolve();
    const current = previous.then(async () => {
      try {
        await performer(message.body);
        await message.ack();
      } catch (error) {
        console.error(`${message.type} for ${message.key} failed`, error);
        await message.reject(false);
      } finally {
        this.release();
      }
    });
    this.lanes.set(message.key, current);
    void current.then(() => {
      if (this.lanes.get(message.key) === current) this.lanes.delete(message.key);
    });
  }

  async drain(): Promise<void> {
    await Promise.all([...this.lanes.values()]);
  }

  private acquire(): Promise<void> {
    if (this.active < this.maxInFlight) {
      this.active++;
      return Promise.resolve();
    }
    return new Promise((resolve) => this.waiting.push(resolve));
  }

  private release(): void {
    const next = this.waiting.shift();
    if (next) next(); // hand the slot straight to the next waiter
    else this.active--;
  }
}

// Usage
interface OrderPlaced { orderId: string; lines: Array<{ sku: string; quantity: number }> }
interface OrderCanceled { orderId: string; reason: string }

declare const pickLists: {
  create(orderId: string, lines: OrderPlaced["lines"]): Promise<void>;
  cancel(orderId: string): Promise<void>;
};
declare function subscribe(queue: string, onMessage: (m: InboundMessage) => Promise<void>): Promise<void>;

const dispatcher = new MessageDispatcher(16)
  .register("OrderPlaced", (raw) => raw as OrderPlaced, (e) => pickLists.create(e.orderId, e.lines))
  .register("OrderCanceled", (raw) => raw as OrderCanceled, (e) => pickLists.cancel(e.orderId));

// The consumer awaits dispatch, so it stops taking messages when all 16 slots are busy.
await subscribe("warehouse.order-events", (message) => dispatcher.dispatch(message));
```

Vale la pena señalar dos decisiones de diseño. Los carriles dan orden por pedido sin un cerrojo: cada mensaje del pedido 7781 se encadena al anterior, así que la cancelación no puede adelantar a la creación del pedido, mientras que el pedido 7782 avanza de forma independiente. Y el espacio se obtiene antes de que el mensaje se una a su carril, lo que mantiene acotada la memoria pero significa que un mensaje que espera detrás de un predecesor lento en su carril ocupa un espacio. Con muchas claves calientes, considera obtener el espacio dentro del carril, a costa de un encolamiento sin límite en memoria. Ninguna de las dos decisiones es gratis; elige aquella cuyo modo de fallo prefieras.

## Cuándo usarlo

- Necesitas concurrencia, pero algunos mensajes (el mismo cliente, el mismo pedido, la misma cuenta) deben procesarse en secuencia.
- Un canal lleva varios tipos de mensaje y quieres que cada tipo lo procese su propio ejecutor sin introducir más canales.
- Las conexiones o sesiones del broker son caras o de un solo hilo, como lo son las sesiones de Jakarta Messaging, así que quieres un receptor que alimente a muchos trabajadores.
- Quieres un límite global de trabajo en tránsito entre todos los tipos de mensaje de un proceso.
- El broker no gestiona bien los consumidores en competencia (por ejemplo, un log particionado donde una partición corresponde a un consumidor) y necesitas más paralelismo que particiones.

## Cuándo no usarlo

- Los mensajes son independientes y no tienen orden. Los [Consumidores en competencia](../consumidores-en-competencia/) simples escalan entre máquinas sin código de coordinación dentro del proceso.
- Los distintos tipos de mensaje merecen un despliegue, un escalado o un dueño distintos. Enrútalos a canales separados con un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) o un [Canal por tipo de datos](../canal-por-tipo-de-datos/).
- El broker puede filtrar por ti. Los consumidores del patrón [Consumidor selectivo](../consumidor-selectivo/) dejan que el sistema de mensajería haga el enrutamiento, lo que evita recibir mensajes solo para descartarlos.
- Necesitas orden por clave entre máquinas. Un despachador dentro del proceso solo ordena dentro de un proceso; usa particiones o sesiones, consulta [Convoy secuencial](../convoy-secuencial/).
- Tu framework de listeners ya ofrece concurrencia y orden por clave. No construyas un segundo despachador encima.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Orden por clave con paralelismo entre claves | El orden se mantiene solo dentro de un proceso; un rebalanceo o un reinicio todavía pueden reordenar |
| Una conexión o sesión alimenta a muchos ejecutores | El despachador es un punto único de rendimiento en ese proceso |
| Enrutamiento por tipo sin canales extra | Los mensajes esperan en la memoria del proceso, invisibles para las métricas del broker |
| Un solo límite de concurrencia protege a los sistemas posteriores | El acuse de recibo se vuelve tu responsabilidad y es fácil equivocarse |
| Los ejecutores siguen siendo simples y ajenos a la mensajería | Las claves calientes pueden dejar sin recursos a otro trabajo si se retienen espacios mientras esperan |

La tensión central está entre la coordinación y la simplicidad. Los consumidores en competencia te dan paralelismo gratis pero ningún control sobre quién recibe qué. Un despachador te da ese control, y a cambio eres dueño de un planificador dentro del proceso: sus colas, sus límites, su lógica de acuse de recibo y su secuencia de apagado. Vale la pena cuando el orden por clave o el enrutamiento por tipo son un requisito real. Cuando no lo son, deja que el broker haga el despacho.

## Notas de implementación

- **Acusa recibo según el resultado del ejecutor, no al despachar.** Acusar recibo cuando se entrega el mensaje lo pierde si el proceso muere antes de que el ejecutor termine.
- **Limita el trabajo en tránsito y aplícalo al recibir.** Haz que el camino de recepción espere cuando los ejecutores estén ocupados, para que el broker conserve el rezago en lugar de la memoria del proceso.
- **Cuida el orden de los acuses de recibo.** Algunos brokers acusan recibo de forma acumulativa (Kafka confirma un offset, no mensajes individuales). Con paralelismo por clave, confirma solo hasta el offset más bajo que haya terminado, o una caída saltará mensajes sin terminar. Bibliotecas como el Parallel Consumer de Confluent gestionan esta contabilidad para Kafka.
- **Cuidado con la [inanición](https://en.wikipedia.org/wiki/Starvation_(computer_science)).** Una sola clave caliente puede ocupar su carril de forma indefinida; supervisa la longitud de los carriles y considera un límite por clave.
- **Vacía al apagar.** Deja de recibir, espera a que los carriles terminen y luego cierra la conexión.
- **Prueba el orden de forma explícita.** Alimenta eventos intercalados de unas cuantas claves con retrasos aleatorios en los ejecutores, y verifica que los eventos de cada clave se procesaron en orden.

## Usos conocidos

- Jakarta Messaging define facilidades opcionales del servidor de aplicaciones (`ConnectionConsumer` y `ServerSessionPool`) mediante las cuales un servidor recibe mensajes y se los entrega a un grupo de sesiones, el mecanismo detrás de los grupos de beans dirigidos por mensajes.
- Spring Integration modela el despacho de forma explícita con una interfaz `MessageDispatcher`; los canales con ejecutor y los despachadores con balanceo de carga entregan los mensajes a los manejadores suscritos.
- La biblioteca Parallel Consumer de Confluent procesa registros de Kafka de forma concurrente dentro de un consumidor, con orden por clave o por partición y seguimiento de offsets.
- Apache Camel documenta cómo sus rutas y selectores realizan el patrón Message Dispatcher.

## Patrones relacionados

- [Consumidores en competencia](../consumidores-en-competencia/): el broker distribuye los mensajes entre consumidores independientes; el despachador lo hace dentro del proceso.
- [Consumidor dirigido por eventos](../consumidor-dirigido-por-eventos/): la forma habitual en que el propio despachador recibe los mensajes.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): enruta a canales en lugar de a ejecutores dentro del proceso.
- [Consumidor selectivo](../consumidor-selectivo/): deja en cambio que el sistema de mensajería elija los mensajes por consumidor.
- [Pool de hilos](../pool-de-hilos/): la fuente típica de ejecutores genéricos.
- [Activador de servicios](../activador-de-servicios/): una forma común de ejecutor, que convierte el mensaje en una llamada a un servicio.
- [Convoy secuencial](../convoy-secuencial/): orden por grupo a nivel del broker.
- [Reactor](../reactor/): un patrón de demultiplexación relacionado para eventos de E/S en lugar de mensajes.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. Capítulo 10, «Messaging Endpoints».
- Gregor Hohpe y Bobby Woolf, «Message Dispatcher», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessageDispatcher.html>
- Documentación de Apache Camel, «Message Dispatcher». <https://camel.apache.org/components/latest/eips/message-dispatcher.html>
- Documentación de referencia de Spring Integration, «Message Channel Implementations». <https://docs.spring.io/spring-integration/reference/channel/implementations.html>
- Confluent, Parallel Consumer para Apache Kafka. <https://github.com/confluentinc/parallel-consumer>
- Jakarta EE, especificación «Jakarta Messaging». <https://jakarta.ee/specifications/messaging/>
- Douglas Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000.
- Brian Goetz et al., *Java Concurrency in Practice*, Addison-Wesley, 2006. Los capítulos 6 y 8 cubren la ejecución de tareas y los pools de hilos.
- Microsoft, «Sequential Convoy pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/sequential-convoy>
- Wikipedia, «Thread pool». <https://en.wikipedia.org/wiki/Thread_pool>
