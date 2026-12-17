---
title: Adaptador de canal
slug: adaptador-de-canal
category: enterprise-integration
kind: pattern
summary: Conecta una aplicación que no sabe nada de mensajería con un sistema de mensajería colocando entre ellos un adaptador que convierte los datos y los eventos de la aplicación en mensajes, y los mensajes en llamadas a la aplicación.
aliases:
  - Conector
  - Conector de origen y de destino
  - Channel Adapter
  - Connector
  - Source and sink connector
tags:
  - messaging
  - integration
  - legacy-systems
  - adapters
related:
  - puente-de-mensajería
  - pasarela-de-mensajería
  - traductor-de-mensajes
  - activador-de-servicios
  - adaptador
  - capa-anticorrupción
  - consumidor-por-sondeo
  - extremo-de-mensajes
---
# Adaptador de canal

## Resumen

Un adaptador de canal se coloca junto a una aplicación que nunca se construyó para la mensajería y la conecta con un sistema de mensajería. De salida, observa la aplicación (su base de datos, su API, sus archivos, su interfaz de usuario) y publica lo que ve como mensajes. De entrada, consume mensajes e invoca a la aplicación mediante cualquier interfaz que la aplicación ya ofrezca. La aplicación no cambia; el adaptador habla ambos idiomas.

## También conocido como

Conector. Kafka Connect y herramientas similares llaman a los adaptadores de salida "conectores de origen" (source connectors) y a los adaptadores de entrada "conectores de destino" (sink connectors). Spring Integration y Apache Camel usan directamente el término channel adapter.

## Intención

Permitir que una aplicación participe en la mensajería sin modificarla, colocando un componente dedicado entre las interfaces propias de la aplicación y los canales del sistema de mensajería.

## Problema

Un minorista opera un sistema de gestión de almacenes (WMS) que compró hace quince años. Funciona, el personal del almacén lo conoce y nadie puede cambiar su código. Expone una base de datos SQL y una pequeña API HTTP para crear reservas de inventario. Todo lo demás en la empresa se ha movido a [middleware orientado a mensajes](https://en.wikipedia.org/wiki/Message-oriented_middleware): el servicio de pedidos publica `OrderPlaced`, y el servicio de notificaciones a clientes espera `ShipmentDispatched` para enviar por correo los números de rastreo.

El WMS no puede publicar nada. Los envíos aparecen como filas en su tabla `shipments` cuando quien empaca escanea un paquete. Tampoco puede consumir nada: la única forma de apartar inventario es llamar a su API.

Las soluciones alternativas obvias son malas. Enseñarle al servicio de pedidos a llamar directamente a la API del WMS lo acopla a una interfaz heredada y a la disponibilidad del WMS. Hacer que el servicio de notificaciones consulte periódicamente la base de datos del WMS esparce el conocimiento de un esquema propietario en un servicio moderno, y el siguiente consumidor que necesite datos de envíos volverá a consultarla. Cambiar el WMS no es una opción.

## Contexto y fuerzas

- **La aplicación no puede o no debería cambiar.** Es un producto de un proveedor, un sistema heredado o un sistema de otro equipo con otras prioridades.
- **La aplicación tiene alguna interfaz.** Una base de datos, una API, archivos, una herramienta de línea de comandos, incluso una pantalla para extraer datos. Algo puede observarse o invocarse.
- **Los consumidores quieren mensajes, no esa interfaz.** Quieren eventos y comandos bien definidos en canales, independientes de los detalles internos de la aplicación.
- **El modelo de datos de la aplicación se filtra.** Sin una frontera, los nombres propietarios de tablas y campos se esparcen en cada consumidor.
- **La observación es imperfecta.** La consulta periódica se pierde estados intermedios y agrega retraso; los triggers y los logs de cambios requieren privilegios en la base de datos; las APIs pueden no exponer lo que necesitas.
- **Fallas en ambos lados.** El adaptador debe lidiar con que la aplicación esté caída, con que el sistema de mensajería esté caído y con las caídas entre leer y publicar.

## Solución

Construye un componente separado, el adaptador de canal, que conozca tanto la interfaz de la aplicación como la API del sistema de mensajería. Un adaptador de salida (de origen) detecta los cambios relevantes en la aplicación y los publica como mensajes. Un adaptador de entrada (de destino) recibe mensajes de un canal y los convierte en llamadas a la aplicación. La aplicación nunca ve un mensaje.

Hohpe y Woolf describen adaptadores en distintas capas: la interfaz de usuario (screen scraping, el último recurso), la lógica de negocio (llamar a la API de la aplicación) y los datos (leer o escribir directamente su base de datos). Prefiere la capa más alta que te dé lo que necesitas, porque respeta las reglas propias de la aplicación, y baja a la capa de datos solo cuando la API no expone la información.

Los participantes son:

- **Aplicación**: no sabe nada de mensajería. Ofrece una API, una base de datos, archivos o pantallas.
- **Adaptador de canal**: un proceso (o un conector configurado) que mantiene ambas conexiones.
- **Detector de cambios** (de salida): un consultador periódico con un punto de control, un lector del log de cambios de la base de datos que usa [captura de datos de cambios](https://en.wikipedia.org/wiki/Change_data_capture), un observador de archivos o un receptor de webhooks.
- **Traductor de mensajes**: mapea entre el modelo de la aplicación y el formato de mensaje del canal. A menudo va integrado en el adaptador, a veces es un [Traductor de mensajes](../traductor-de-mensajes/) separado más adelante.
- **Canales**: los canales de salida y de entrada en los que el adaptador publica y de los que consume.
- **Almacén de puntos de control**: recuerda hasta dónde ha leído el adaptador de salida, para que los reinicios ni se salten datos ni inunden.

¿En qué se distingue de sus vecinos? Una [Pasarela de mensajería](../pasarela-de-mensajería/) vive *dentro* de una aplicación que controlas y oculta la API de mensajería del resto del código de esa aplicación. Un adaptador de canal se coloca *fuera* de una aplicación que no puedes cambiar. Un [Puente de mensajería](../puente-de-mensajería/) conecta dos sistemas de mensajería entre sí, mientras que un adaptador de canal conecta un sistema de mensajería con una aplicación. Y el patrón [Adaptador](../adaptador/) a nivel de objetos convierte la interfaz de una clase en otra dentro de un programa; el adaptador de canal aplica la misma idea a la escala de sistemas completos.

## Estructura

```mermaid
flowchart LR
    subgraph WMS[Warehouse management system]
        DB[(shipments table)]
        API[Reservation HTTP API]
    end
    subgraph Adapter[WMS channel adapter]
        OUT[Outbound poller + translator]
        IN[Inbound consumer + translator]
        CP[(checkpoint)]
    end
    DB --> OUT
    OUT --> CP
    OUT --> T1[(warehouse.shipments.dispatched)]
    T2[(warehouse.reservations.requested)] --> IN
    IN --> API
    T1 --> N[Notification service]
    O[Order service] --> T2
```

La mitad de salida consulta periódicamente la tabla de envíos en busca de las filas cambiadas desde su punto de control, traduce cada una en un mensaje `ShipmentDispatched`, lo publica y luego avanza el punto de control. La mitad de entrada consume comandos de reserva, los traduce al formato de solicitud de la API del WMS, llama a la API y confirma. Ni el servicio de pedidos ni el servicio de notificaciones saben que existen un WMS, una tabla SQL o una API heredada.

## Ejemplo

El adaptador de salida de abajo consulta periódicamente con un punto de control compuesto (marca de tiempo e identificador) para no saltarse las filas que comparten marca de tiempo, y publica antes de avanzar el punto de control para que una caída provoque un reenvío y no un hueco.

```typescript
interface WmsShipmentRow {
  SHIP_ID: number;
  ORD_REF: string;
  CARRIER_CD: string;
  TRACK_NO: string | null;
  STATUS_CD: "PK" | "DS" | "CN"; // packed, dispatched, canceled
  UPD_TS: Date;
}

interface WmsDatabase {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

interface Checkpoint { updatedAt: string; shipId: number }
interface CheckpointStore {
  load(name: string): Promise<Checkpoint | undefined>;
  save(name: string, checkpoint: Checkpoint): Promise<void>;
}

interface Publisher {
  publish(channel: string, message: { id: string; type: string; body: unknown }): Promise<void>;
}

interface ShipmentDispatched {
  orderId: string;
  shipmentId: string;
  carrier: string;
  trackingNumber: string;
  dispatchedAt: string;
}

const CARRIERS: Record<string, string> = { UP: "ups", FX: "fedex", DH: "dhl" };

function toShipmentDispatched(row: WmsShipmentRow): ShipmentDispatched | undefined {
  if (row.STATUS_CD !== "DS" || row.TRACK_NO === null) return undefined;
  return {
    orderId: row.ORD_REF.trim(),
    shipmentId: `wms-${row.SHIP_ID}`,
    carrier: CARRIERS[row.CARRIER_CD] ?? "other",
    trackingNumber: row.TRACK_NO.trim(),
    dispatchedAt: row.UPD_TS.toISOString(),
  };
}

export class ShipmentSourceAdapter {
  private static readonly NAME = "wms-shipments";

  constructor(
    private readonly wms: WmsDatabase,
    private readonly checkpoints: CheckpointStore,
    private readonly publisher: Publisher,
    private readonly pollIntervalMs = 5_000,
  ) {}

  async run(signal: AbortSignal): Promise<void> {
    let checkpoint =
      (await this.checkpoints.load(ShipmentSourceAdapter.NAME)) ?? { updatedAt: new Date(0).toISOString(), shipId: 0 };

    while (!signal.aborted) {
      const rows = await this.wms.query<WmsShipmentRow>(
        `select SHIP_ID, ORD_REF, CARRIER_CD, TRACK_NO, STATUS_CD, UPD_TS
           from SHIPMENTS
          where (UPD_TS > $1) or (UPD_TS = $1 and SHIP_ID > $2)
          order by UPD_TS, SHIP_ID
          fetch first 200 rows only`,
        [new Date(checkpoint.updatedAt), checkpoint.shipId],
      );

      for (const row of rows) {
        const event = toShipmentDispatched(row);
        if (event) {
          await this.publisher.publish("warehouse.shipments.dispatched", {
            id: `${event.shipmentId}:dispatched`, // stable id lets consumers drop resends
            type: "ShipmentDispatched",
            body: event,
          });
        }
        checkpoint = { updatedAt: row.UPD_TS.toISOString(), shipId: row.SHIP_ID };
        await this.checkpoints.save(ShipmentSourceAdapter.NAME, checkpoint);
      }

      if (rows.length < 200) await new Promise((resolve) => setTimeout(resolve, this.pollIntervalMs));
    }
  }
}
```

La mitad de entrada consume comandos de reserva y llama a la API del WMS. También traduce los errores: un 409 del WMS significa "ya apartado", lo cual es un éxito para un consumidor de al menos una vez.

```typescript
interface ReserveStock {
  reservationId: string;
  orderId: string;
  lines: { sku: string; quantity: number }[];
}

interface CommandConsumer<T> {
  subscribe(channel: string, handler: (command: T) => Promise<void>): void;
}

export class ReservationSinkAdapter {
  constructor(private readonly wmsBaseUrl: string, private readonly apiKey: string) {}

  attach(consumer: CommandConsumer<ReserveStock>): void {
    consumer.subscribe("warehouse.reservations.requested", (command) => this.reserve(command));
  }

  private async reserve(command: ReserveStock): Promise<void> {
    const response = await fetch(`${this.wmsBaseUrl}/api/v1/rsv`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-api-key": this.apiKey },
      body: JSON.stringify({
        RSV_REF: command.reservationId,
        ORD_REF: command.orderId,
        ITEMS: command.lines.map((l) => ({ ITEM_NO: l.sku, QTY: l.quantity })),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.ok || response.status === 409) return; // 409: duplicate RSV_REF, already done
    throw new Error(`WMS reservation failed with HTTP ${response.status}`); // broker redelivers
  }
}

// Wiring, in the adapter's own process.
declare const wmsDb: WmsDatabase;
declare const checkpointStore: CheckpointStore;
declare const busPublisher: Publisher;
declare const reservationConsumer: CommandConsumer<ReserveStock>;

const shutdown = new AbortController();
new ReservationSinkAdapter("https://wms.internal.example.com", "wms-api-key-from-vault").attach(reservationConsumer);
void new ShipmentSourceAdapter(wmsDb, checkpointStore, busPublisher).run(shutdown.signal);
```

Los nombres heredados (`SHIP_ID`, `ORD_REF`, `RSV_REF`) nunca salen del adaptador. Ese es el adaptador cumpliendo una doble función como [Capa anticorrupción](../capa-anticorrupción/).

## Cuándo usarlo

- Debes integrar una aplicación empaquetada, heredada o externa que no puedes cambiar pero que tiene una base de datos, una API, una carpeta de archivos o una interfaz de usuario.
- Varios consumidores necesitan datos del mismo sistema, y quieres que un adaptador los publique una vez en lugar de que cada consumidor lo consulte.
- Quieres mantener el modelo propietario de un sistema externo fuera de tus servicios.
- Estás migrando de forma gradual fuera de un sistema y necesitas que emita y reciba mensajes mientras tanto.
- Los orígenes y destinos estándar (bases de datos, almacenamiento de objetos, índices de búsqueda, APIs SaaS) pueden conectarse con conectores listos para usar en lugar de código a la medida.

## Cuándo no usarlo

- Cuando eres dueño de la aplicación y puedes cambiarla. Publica los mensajes desde dentro de ella mediante una [Pasarela de mensajería](../pasarela-de-mensajería/), idealmente con una bandeja de salida, en lugar de hacer ingeniería inversa de su base de datos desde fuera.
- Cuando estás conectando dos sistemas de mensajería. Eso es un [Puente de mensajería](../puente-de-mensajería/).
- Cuando un solo consumidor necesita una consulta síncrona. Una llamada directa a la API puede ser más simple que un adaptador asíncrono.
- Cuando leer directamente la base de datos se saltaría reglas de negocio o términos de licencia, y la API del proveedor no puede darte lo que necesitas. Habla con el proveedor antes de construir un adaptador a nivel de datos del que te arrepentirás.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Integra aplicaciones sin cambiarlas | Otro componente que desplegar, monitorear y mantener en ejecución |
| Mantiene los modelos propietarios fuera de los consumidores | Los adaptadores a nivel de datos se rompen cuando el proveedor cambia el esquema |
| Un adaptador sirve a muchos consumidores | La consulta periódica agrega latencia y carga; la captura de datos de cambios necesita privilegios |
| Existen conectores listos para usar para los sistemas comunes | El adaptador solo puede publicar lo que puede observar; la intención a menudo se pierde |
| Aísla del bus las fallas del sistema heredado | Son posibles los duplicados y los huecos alrededor de las caídas, y deben tomarse en cuenta en el diseño |

La tensión central está entre no ser intrusivo y la fidelidad. Cuanto menos tocas la aplicación, menos sabes de lo que realmente pasó dentro de ella. Una fila que cambió de estado de `PK` a `DS` te dice el estado final, no que quien empacaba corrigió un error en medio. Los adaptadores de capas más altas (API, eventos de la aplicación) llevan más significado pero necesitan más cooperación; los adaptadores de capas más bajas (base de datos, archivos) siempre están disponibles pero solo ven datos. Elige la capa más alta que permita la aplicación, y acepta que un adaptador de canal es una frontera de confianza: valida lo que lees, porque la aplicación nunca le prometió a nadie que sería consistente para lectores externos.

## Notas de implementación

- **Avanza el punto de control después de publicar.** Avanza el punto de control solo después de que el mensaje se confirme. Tendrás duplicados ocasionales, nunca huecos, y los consumidores deberían ser idempotentes.
- **Usa puntos de control compuestos.** Una marca de tiempo sola se salta las filas que comparten marca de tiempo entre los límites de consulta. Combínala con una clave única y creciente.
- **Cuídate del reloj y de la visibilidad de las transacciones.** Una fila consolidada tarde con una marca de tiempo anterior puede quedar detrás del punto de control. Usa una pequeña ventana de traslape, una secuencia de la base de datos o la captura de datos de cambios desde el log de transacciones.
- **Mantén la traducción en el borde.** Mapea a un [Modelo de datos canónico](../modelo-de-datos-canónico/) dentro del adaptador, para que los consumidores nunca vean códigos heredados.
- **Haz idempotente el lado de entrada.** Pásale a la aplicación una referencia estable (como `RSV_REF` arriba) para que los comandos reentregados no creen efectos duplicados.
- **Respeta la capacidad de la aplicación.** Un adaptador de entrada puede saturar un sistema heredado durante un atraso. Limita la concurrencia y la tasa.
- **Expón la salud.** Reporta el retraso (tiempo desde la última consulta exitosa, antigüedad del punto de control) como métricas; un adaptador silencioso se ve igual que un día tranquilo de negocio.

## Usos conocidos

- Kafka Connect ejecuta conectores de origen que leen de sistemas externos hacia tópicos de Kafka y conectores de destino que escriben los tópicos en sistemas externos.
- Debezium es un conjunto de conectores de origen que convierten los logs de transacciones de las bases de datos en flujos de eventos de cambio.
- Spring Integration ofrece adaptadores de canal de entrada y de salida para archivos, JDBC, HTTP, correo y muchos otros sistemas.
- Los componentes de Apache Camel actúan como adaptadores de canal entre las rutas y cientos de tecnologías externas.

## Patrones relacionados

- [Pasarela de mensajería](../pasarela-de-mensajería/): la contraparte dentro de la aplicación para el código del que eres dueño.
- [Puente de mensajería](../puente-de-mensajería/): conecta un sistema de mensajería con otro sistema de mensajería, mientras que el adaptador conecta una aplicación con un sistema de mensajería.
- [Traductor de mensajes](../traductor-de-mensajes/): convierte formatos; normalmente va integrado en el adaptador.
- [Activador de servicios](../activador-de-servicios/): conecta un canal con un servicio dentro de una aplicación que controlas, de forma muy parecida a un adaptador de entrada.
- [Adaptador](../adaptador/): el patrón a nivel de objetos de la misma idea.
- [Capa anticorrupción](../capa-anticorrupción/): la motivación de modelado del dominio para mantener el modelo heredado detrás del adaptador.
- [Consumidor por sondeo](../consumidor-por-sondeo/): la técnica de consulta periódica que un adaptador de salida a menudo usa contra la aplicación.
- [Extremo de mensajes](../extremo-de-mensajes/): el concepto general; un adaptador de canal es un extremo para una aplicación que no tiene ninguno.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, "Channel Adapter", enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ChannelAdapter.html>
- Documentación de Apache Kafka, "Kafka Connect". <https://kafka.apache.org/documentation/#connect>
- Documentación de Confluent, "Kafka Connect". <https://docs.confluent.io/platform/current/connect/index.html>
- Documentación de Debezium. <https://debezium.io/documentation/reference/stable/index.html>
- Referencia de Spring Integration, "Channel Adapter". <https://docs.spring.io/spring-integration/reference/channel-adapter.html>
- Documentación de Apache Camel, "Channel Adapter". <https://camel.apache.org/components/latest/eips/channel-adapter.html>
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Wikipedia, "Change data capture". <https://en.wikipedia.org/wiki/Change_data_capture>
