---
title: Lista de destinatarios
slug: lista-de-destinatarios
category: enterprise-integration
kind: pattern
summary: Calcula el conjunto de destinatarios interesados para cada mensaje y luego envía una copia del mensaje a cada uno de ellos.
aliases:
  - Enrutador de lista de destinatarios
  - Enrutador multicast
  - Recipient List
  - Recipient List Router
  - Multicast Router
tags:
  - messaging
  - routing
  - integration
  - fan-out
related:
  - enrutador-basado-en-contenido
  - canal-de-publicación-suscripción
  - enrutador-dinámico
  - dispersión-recolección
  - enrutador-de-mensajes
  - receptor-idempotente
  - hoja-de-ruta
  - divisor
---
# Lista de destinatarios

## Resumen

Una lista de destinatarios es un enrutador que inspecciona cada mensaje entrante, determina qué destinatarios deberían recibirlo y envía una copia a cada uno. La lista puede variar de un mensaje a otro, y el emisor del mensaje original no necesita saber quiénes son los destinatarios. Es la contraparte deliberada, del lado del emisor, de un canal de publicación-suscripción: el enrutador decide quién recibe el mensaje, en lugar de que cada suscriptor lo decida por sí mismo.

## También conocido como

Enrutador de lista de destinatarios (Recipient List Router, en Spring Integration), enrutador multicast. Una lista de destinatarios estática, donde cada mensaje va al mismo conjunto fijo de destinos, a menudo se llama simplemente multicast.

## Intención

Entregar un solo mensaje a un conjunto de destinos variable y calculado, manteniendo en un solo lugar la lógica que decide «quién necesita esto» en lugar de esparcirla entre el emisor y los receptores.

## Problema

Supón que operas un servicio de catálogo de venta minorista. Cuando cambia el precio o el inventario de un producto, el cambio tiene que llegar a cada canal de venta donde está listado ese producto: tu propia tienda web, dos marketplaces externos, el sistema de punto de venta de las tiendas físicas y un portal de negocio a negocio. No todos los productos están listados en todas partes. Un artículo en liquidación puede venderse solo en tiendas; un paquete al por mayor solo en el portal B2B; un dispositivo nuevo en todas partes excepto en un marketplace que prohíbe la categoría.

Tienes tres opciones obvias, y cada una duele:

- **El catálogo llama él mismo a cada canal de venta.** Ahora el servicio de catálogo sabe de cinco integraciones, sus colas y sus reglas de listado. Cada marketplace nuevo implica un cambio en el catálogo.
- **Difundir cada cambio a todos mediante un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/).** Entonces cada adaptador de canal de venta debe filtrar las actualizaciones de los productos que no lista, lo que significa que cada adaptador necesita una copia de los datos de listado. Los marketplaces que cobran por llamada a la API, o que te limitan la tasa, reciben tráfico que luego descartas.
- **Usar un [Enrutador basado en contenido](../enrutador-basado-en-contenido/).** Un enrutador basado en contenido elige exactamente un destino por mensaje. Un cambio de precio de un producto listado en cuatro lugares necesita cuatro destinos.

Lo que necesitas es un componente que busque, por mensaje, el conjunto de destinos a los que les importa, y reparta el mensaje exactamente a ese conjunto.

## Contexto y fuerzas

- **El emisor debería seguir sin saber de los receptores.** El servicio de catálogo es dueño de los productos, no de las integraciones con marketplaces. Acoplarlo a cada consumidor lo hace cambiar por las razones equivocadas.
- **El conjunto de destinatarios varía por mensaje.** Depende del contenido del mensaje (qué producto), de los datos de referencia (los listados) y a veces del tiempo o de la configuración.
- **Los receptores no deberían filtrar lo que nunca quisieron.** Las entregas desperdiciadas cuestan ancho de banda, dinero (precio por llamada) y atención al depurar.
- **La entrega a varios destinos no es atómica.** Enviar a cinco canales puede tener éxito en tres y fallar en dos. Necesitas un plan para el fallo parcial.
- **La lógica de enrutamiento debe ser visible.** Cuando un marketplace se queja de que nunca recibió un cambio de precio, alguien tiene que responder «¿a quién se le envió esto, y por qué?».

## Solución

Pon un enrutador entre el emisor y los receptores. Para cada mensaje entrante, el enrutador:

1. **Calcula la lista de destinatarios.** Evalúa reglas contra el contenido del mensaje, consulta datos de referencia, o ambas cosas, y produce un conjunto de canales de destino.
2. **Envía una copia a cada destinatario.** Cada canal destinatario recibe el mismo mensaje, posiblemente con un encabezado que registra a quién iba dirigido.
3. **Da cuenta del resultado.** Registra qué destinatarios recibieron el mensaje, para que un reintento después de una caída o de un fallo parcial no reenvíe a los que ya lo tienen.

Los participantes son:

- **Emisor**: publica un mensaje en el canal de entrada de la lista de destinatarios y no sabe nada de los destinos finales.
- **Lista de destinatarios (enrutador)**: contiene o consulta las reglas, calcula los destinos y despacha las copias.
- **Canales destinatarios**: uno por destino, normalmente colas punto a punto de las que es dueño cada receptor.
- **Receptores**: consumen de su propio canal. Deberían ser [idempotentes](https://en.wikipedia.org/wiki/Idempotence), porque la entrega al menos una vez significa que una copia puede llegar dos veces.
- **Fuente de reglas** (opcional): un archivo de configuración, una tabla de base de datos o un canal de control que le dice al enrutador quién quiere qué.

Hohpe y Woolf distinguen la lista de destinatarios de sus vecinos por quién decide. En un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/), el canal entrega a cada suscriptor y cada suscriptor decide qué conservar. En una lista de destinatarios, el enrutador decide, y los receptores solo ven los mensajes destinados a ellos. Cuando los receptores registran su propio interés en tiempo de ejecución por un canal de control, tienes un [Enrutador dinámico](../enrutador-dinámico/) que alimenta una lista de destinatarios.

## Estructura

```mermaid
flowchart LR
    S[Catalog service] --> IN[(product-updates)]
    IN --> RL{Recipient List}
    DIR[(Listing directory)] -. lookup .-> RL
    RL --> Q1[(webshop)]
    RL --> Q2[(marketplace-a)]
    RL --> Q3[(pos)]
    RL -. not listed .-> Q4[(marketplace-b)]
    Q1 --> W[Web shop adapter]
    Q2 --> M[Marketplace A adapter]
    Q3 --> P[POS adapter]
```

El servicio de catálogo publica una actualización de producto en un solo canal de entrada. La lista de destinatarios la lee, busca dónde está listado el producto y pone una copia en cada cola de destino que coincide. Aquí el producto no está listado en el marketplace B, así que ese adaptador nunca ve la actualización. Cada adaptador consume de su propia cola a su propio ritmo, así que un marketplace lento no frena a la tienda web.

## Ejemplo

El enrutador de abajo recibe una función resolutora, un mapa de canales con nombre y un registro de entregas. El registro de entregas es lo que hace sobrevivible el fallo parcial: si dos de cinco envíos fallan, el mensaje se le vuelve a entregar al enrutador, que se salta a los tres destinatarios que ya lo tienen.

```typescript
export interface Message<T> {
  id: string;
  type: string;
  body: T;
  headers: Readonly<Record<string, string>>;
}

export interface Channel {
  readonly name: string;
  send(message: Message<unknown>): Promise<void>;
}

export interface DeliveryLog {
  delivered(messageId: string): Promise<ReadonlySet<string>>;
  markDelivered(messageId: string, recipient: string): Promise<void>;
}

export type RecipientResolver<T> = (message: Message<T>) => Promise<readonly string[]>;

export interface RoutingReport {
  messageId: string;
  delivered: string[];
  skipped: string[];
  failed: { recipient: string; reason: string }[];
  unknown: string[];
}

export class RecipientDeliveryError extends Error {
  constructor(public readonly report: RoutingReport) {
    super(`${report.failed.length} recipient(s) failed for message ${report.messageId}`);
    this.name = "RecipientDeliveryError";
  }
}

export class RecipientList<T> {
  constructor(
    private readonly resolve: RecipientResolver<T>,
    private readonly channels: ReadonlyMap<string, Channel>,
    private readonly log: DeliveryLog,
  ) {}

  async route(message: Message<T>): Promise<RoutingReport> {
    const recipients = [...new Set(await this.resolve(message))];
    const already = await this.log.delivered(message.id);

    const report: RoutingReport = { messageId: message.id, delivered: [], skipped: [], failed: [], unknown: [] };
    const targets: Channel[] = [];
    for (const name of recipients) {
      const channel = this.channels.get(name);
      if (!channel) report.unknown.push(name);
      else if (already.has(name)) report.skipped.push(name);
      else targets.push(channel);
    }

    const outcomes = await Promise.allSettled(
      targets.map(async (channel) => {
        await channel.send({ ...message, headers: { ...message.headers, "x-recipient": channel.name } });
        await this.log.markDelivered(message.id, channel.name);
      }),
    );

    outcomes.forEach((outcome, i) => {
      const name = targets[i].name;
      if (outcome.status === "fulfilled") report.delivered.push(name);
      else report.failed.push({ recipient: name, reason: String(outcome.reason) });
    });

    if (report.failed.length > 0) throw new RecipientDeliveryError(report);
    return report;
  }
}
```

Ahora la conexión específica del catálogo. El resolutor combina datos de referencia (dónde está listado el producto) con una regla de negocio (los productos descontinuados también van al equipo de liquidación), y un canal de auditoría siempre recibe una copia.

```typescript
interface ProductUpdated {
  sku: string;
  priceCents: number;
  currency: string;
  stockLevel: number;
  discontinued: boolean;
}

type SalesChannel = "webshop" | "marketplace-a" | "marketplace-b" | "pos" | "b2b-portal";

interface ListingDirectory {
  channelsListing(sku: string): Promise<SalesChannel[]>;
}

declare const listings: ListingDirectory;
declare const deliveryLog: DeliveryLog;
declare function publishToQueue(queue: string, payload: string, messageId: string): Promise<void>;

const queueChannel = (name: string): Channel => ({
  name,
  send: (message) => publishToQueue(name, JSON.stringify(message), message.id),
});

const channels = new Map(
  ["webshop", "marketplace-a", "marketplace-b", "pos", "b2b-portal", "clearance", "pricing-audit"].map(
    (name) => [name, queueChannel(name)] as const,
  ),
);

const resolveProductRecipients: RecipientResolver<ProductUpdated> = async ({ body }) => {
  const recipients: string[] = await listings.channelsListing(body.sku);
  if (body.discontinued) recipients.push("clearance");
  recipients.push("pricing-audit");
  return recipients;
};

const productRouter = new RecipientList(resolveProductRecipients, channels, deliveryLog);

export async function onProductUpdated(message: Message<ProductUpdated>): Promise<void> {
  try {
    const report = await productRouter.route(message);
    if (report.unknown.length > 0) {
      console.warn(`no channel configured for ${report.unknown.join(", ")}`, { messageId: message.id });
    }
  } catch (error) {
    if (error instanceof RecipientDeliveryError) {
      console.error("partial delivery, will be redelivered", error.report);
    }
    throw error; // let the broker redeliver; the delivery log prevents duplicates to recipients already served
  }
}
```

Vale la pena señalar algunas decisiones. Los duplicados en la lista calculada se quitan con un `Set`, porque las reglas a menudo se solapan. Los destinatarios desconocidos se notifican, no se lanzan como excepción, porque un error tipográfico en la tabla de listados no debería bloquear la entrega a todos los demás; tal vez prefieras enrutar esos mensajes a un [Canal de mensajes muertos](../canal-de-mensajes-muertos/). Y el enrutador lanza una excepción cuando falla cualquier envío, dejándole el reintento a la infraestructura de mensajería en lugar de inventar su propio bucle de reintentos.

## Cuándo usarlo

- Cada mensaje debe llegar a varios destinos, y cuáles depende del contenido del mensaje o de datos de referencia.
- El emisor no debería saber de los receptores, y los receptores no deberían tener que descartar mensajes que nunca fueron para ellos.
- La entrega a un receptor no interesado tiene un coste real: tarifas por llamada, límites de tasa, ancho de banda o confidencialidad (un proveedor no debe ver los pedidos de otro proveedor).
- Quieres un solo lugar para responder «quién recibió este mensaje y por qué», para auditoría o soporte.
- Estás construyendo la mitad de «dispersión» de una [Dispersión-recolección](../dispersión-recolección/) donde el conjunto de proveedores de cotizaciones o de respondedores se conoce y se elige de antemano.

## Cuándo no usarlo

- Cada mensaje va a exactamente un destino. Eso es un [Enrutador basado en contenido](../enrutador-basado-en-contenido/).
- Cada parte interesada debería recibir cada mensaje de un tipo y está contenta de filtrar por sí misma. Un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) es más simple y no centraliza el conocimiento de los receptores.
- El mensaje debe visitar destinos en secuencia, y cada paso se lo pasa al siguiente. Eso es una [Hoja de ruta](../hoja-de-ruta/) o un [Gestor de procesos](../gestor-de-procesos/).
- Las reglas de enrutamiento cambian constantemente y sus dueños son los propios receptores. Deja que los receptores declaren su interés mediante un [Enrutador dinámico](../enrutador-dinámico/) o suscripciones del lado del broker, en lugar de editar un archivo central de reglas por cada cambio.
- Necesitas que todos los destinatarios tengan éxito o ninguno. Una lista de destinatarios no puede darte una entrega atómica a varios destinos; necesitarías un broker transaccional o una [Saga](../saga/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los emisores y los receptores siguen desacoplados entre sí | El enrutador conoce a cada receptor, así que se vuelve un punto de acoplamiento propio |
| Los receptores solo reciben los mensajes destinados a ellos | El fallo parcial es normal y debe gestionarse con envíos idempotentes y un registro de entregas |
| Las decisiones de enrutamiento están centralizadas, pueden inspeccionarse y probarse | Un conjunto central de reglas puede volverse una maraña de casos especiales |
| Los destinatarios pueden calcularse a partir de datos de referencia, no solo del contenido del mensaje | Consultar datos de referencia agrega latencia y una dependencia a cada mensaje |
| Cada receptor consume de su propio canal, a su propio ritmo | El reparto en abanico multiplica el volumen de mensajes y el almacenamiento |

La tensión central está entre el control central y la autonomía. Una lista de destinatarios te da un solo lugar donde se decide «quién recibe esto», que es exactamente lo que quieres para la confidencialidad, el control de costes y la auditoría. También es exactamente lo que no quieres cuando diez equipos necesitan ajustar cada uno sus propias suscripciones, porque cada cambio ahora pasa por el dueño del enrutador. Una regla práctica útil: cuando la decisión depende de datos de negocio que los receptores no tienen (listados, contratos, derechos), usa una lista de destinatarios. Cuando los receptores pueden juzgar la relevancia solo a partir del mensaje y a nadie le hace daño una entrega extra, prefiere publicación-suscripción.

## Notas de implementación

- **Persiste la lista, o hazla reproducible.** Si el enrutador se cae a la mitad del reparto, el mensaje reentregado debe producir los mismos destinatarios. Guarda la lista calculada junto con el registro de entregas o asegúrate de que el resolutor sea determinista para un mensaje dado (cuidado con los datos de referencia que cambiaron entretanto).
- **Haz idempotentes a los receptores.** Incluso con un registro de entregas, una caída entre `send` y `markDelivered` reenvía a un destinatario. Dale a cada copia un ID de mensaje estable y usa un [Receptor idempotente](../receptor-idempotente/) del otro lado.
- **Envía en paralelo, pero con límite.** `Promise.allSettled` sobre cinco destinatarios está bien; sobre cinco mil agotará las conexiones. Usa un límite de concurrencia para las listas grandes.
- **No dejes que un destinatario lento bloquee a los demás.** Pon un tiempo de espera en cada envío, y recuerda que la propia cola de cada destinatario es el búfer: el enrutador solo tiene que entregar, no esperar el procesamiento.
- **Registra la decisión.** Registrar la lista de destinatarios calculada por ID de mensaje (o agregarla como encabezado) convierte «¿el marketplace B recibió esto?» en una búsqueda en lugar de una investigación.
- **Prueba el resolutor de forma aislada.** Las reglas de enrutamiento son lógica de negocio pura. Pruébalas unitariamente con mensajes simples y datos de referencia falsos; prueba por separado la mecánica del despacho.
- **Variante: la lista de destinatarios viaja en el mensaje.** Algunos sistemas permiten que el emisor, o un paso anterior, adjunte una lista de destinos como encabezado, y el enrutador solo la lee. Esto es más simple pero vuelve a acercar al emisor el conocimiento de los receptores.

## Usos conocidos

- Apache Camel ofrece un procesador `recipientList` que evalúa una expresión por mensaje para obtener los extremos, con opciones para el procesamiento en paralelo y para ignorar los extremos inválidos.
- Spring Integration ofrece un `RecipientListRouter` cuyos destinatarios pueden emparejarse con expresiones selectoras, y que puede cambiarse en tiempo de ejecución.
- RabbitMQ admite la «distribución seleccionada por el emisor» mediante los encabezados de mensaje `CC` y `BCC`, que permiten que un mensaje publicado se enrute a varias claves de enrutamiento.
- El correo electrónico es el análogo cotidiano: los campos «Para» y «CC» son una lista de destinatarios calculada por el emisor, y el sistema de correo reparte el mensaje.

## Patrones relacionados

- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): elige exactamente un destino por mensaje; una lista de destinatarios elige cualquier número.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): cada suscriptor recibe cada mensaje y decide la relevancia por sí mismo; una lista de destinatarios decide en nombre de los receptores.
- [Enrutador dinámico](../enrutador-dinámico/): permite que los receptores registren su interés en tiempo de ejecución, y a menudo alimenta las reglas que usa una lista de destinatarios.
- [Enrutador de mensajes](../enrutador-de-mensajes/): la familia general a la que pertenece este patrón.
- [Dispersión-recolección](../dispersión-recolección/): una lista de destinatarios para la solicitud saliente, combinada con un [Agregador](../agregador/) para las respuestas.
- [Divisor](../divisor/): envía partes distintas de un mensaje a lugares distintos, mientras que una lista de destinatarios envía el mensaje completo a varios lugares.
- [Hoja de ruta](../hoja-de-ruta/): envía un mensaje a varios destinos en secuencia en lugar de en paralelo.
- [Receptor idempotente](../receptor-idempotente/): hace inofensivas las inevitables entregas duplicadas de un reparto en abanico.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El patrón «Recipient List». <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Recipient List», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/RecipientList.html>
- Documentación de Apache Camel, «Recipient List». <https://camel.apache.org/components/latest/eips/recipientList-eip.html>
- Referencia de Spring Integration, «Router Implementations» (incluye el enrutador de lista de destinatarios). <https://docs.spring.io/spring-integration/reference/router/implementations.html>
- Claus Ibsen y Jonathan Anstey, *Camel in Action*, 2.ª edición, Manning, 2018. Cubre la lista de destinatarios junto con los demás patrones de enrutamiento de Camel. <https://www.manning.com/books/camel-in-action-second-edition>
- Microsoft, «Publisher-Subscriber pattern», Azure Architecture Center. Útil para el contraste con el filtrado del lado del receptor. <https://learn.microsoft.com/en-us/azure/architecture/patterns/publisher-subscriber>
- RabbitMQ, tutorial «Publish/Subscribe» (JavaScript). Muestra la alternativa de difusión con exchanges fanout. <https://www.rabbitmq.com/tutorials/tutorial-three-javascript>
- Wikipedia, «Enterprise Integration Patterns». <https://en.wikipedia.org/wiki/Enterprise_Integration_Patterns>
