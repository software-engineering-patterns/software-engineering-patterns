---
title: Escucha de línea
slug: escucha-de-línea
category: enterprise-integration
kind: pattern
summary: Copia cada mensaje de un canal a un segundo canal para su inspección, sin cambiar lo que recibe el receptor original.
aliases:
  - Escucha
  - Escucha de mensajes
  - Wire Tap
  - Tap
  - Message tap
tags:
  - messaging
  - system-management
  - monitoring
  - debugging
related:
  - desvío
  - almacén-de-mensajes
  - lista-de-destinatarios
  - canal-punto-a-punto
  - canal-de-publicación-suscripción
  - bus-de-control
  - historial-de-mensajes
  - interceptor
---
# Escucha de línea

## Resumen

Una escucha de línea se ubica en un canal de mensajes y envía cada mensaje que recibe a dos lugares: el destino original y un canal secundario. El flujo principal continúa sin cambios, mientras la copia va a un monitor, un log de auditoría, un depurador o un sistema de analítica. Es el equivalente en mensajería de un [tap de red](https://en.wikipedia.org/wiki/Network_tap): puedes ver el tráfico sin volverte parte de él.

## También conocido como

Escucha (tap) o escucha de mensajes (message tap). En la infraestructura HTTP, la idea muy relacionada de copiar las solicitudes en vivo hacia otro servicio se llama espejeo de tráfico (traffic mirroring) o shadowing.

## Intención

Inspeccionar, registrar o analizar los mensajes que fluyen por un canal, en especial un canal punto a punto, sin consumirlos lejos de su receptor previsto y sin cambiar al emisor ni al receptor.

## Problema

Tu servicio de pedidos envía mensajes de documento `OrderPlaced` por un [Canal punto a punto](../canal-punto-a-punto/) al servicio de preparación de pedidos. Un canal punto a punto garantiza que exactamente un consumidor reciba cada mensaje, que es exactamente lo que quieres para la preparación de pedidos. Ahora llegan tres necesidades nuevas a la vez. Cumplimiento quiere cada pedido registrado en un almacén de auditoría. El equipo de datos quiere los eventos de pedidos en el pipeline de analítica. Y una persona ingeniera que persigue un error quiere ver los mensajes crudos durante una hora.

Si cualquiera de ellos simplemente conecta un consumidor a la cola, se vuelve un consumidor en competencia: cada mensaje va a preparación de pedidos o al nuevo consumidor, nunca a ambos. La mitad de los pedidos dejan de enviarse. Cambiar el servicio de pedidos para que publique una segunda copia funciona, pero ata al emisor a cada nuevo observador y mete un segundo envío (con sus propios modos de falla) en el camino crítico. Cambiar preparación de pedidos para que reenvíe copias mezcla una responsabilidad ajena en un servicio que solo debería enviar pedidos.

Necesitas una forma de sacar del canal una copia de cada mensaje sin robársela al receptor y sin tocar ninguno de los dos extremos.

## Contexto y fuerzas

- **Los canales punto a punto entregan cada mensaje una vez.** Cualquier consumidor adicional compite por los mensajes en lugar de observarlos.
- **Los emisores y los receptores deberían seguir sin saber de los observadores.** Las necesidades de monitoreo llegan y se van más rápido de lo que cambia el código de negocio.
- **La observación no debe dañar el flujo principal.** Un almacén de auditoría lento o roto no debe retrasar ni hacer fallar la preparación de pedidos de pedidos.
- **Las copias tienen un costo.** Cada mensaje escuchado duplica algo de tráfico y de almacenamiento, y las copias de datos sensibles esparcen más esos datos.
- **Las expectativas de orden y de completitud difieren.** La depuración puede tolerar pérdidas; la auditoría de cumplimiento normalmente no.
- **Las escuchas a menudo son temporales.** Quieres agregar una para una investigación y quitarla después, de forma segura.

## Solución

Inserta en el canal un pequeño componente que lea cada mensaje entrante y lo publique, sin modificar, en dos canales de salida: el canal primario, del que ahora consume el receptor original, y un canal de escucha secundario. Hohpe y Woolf lo describen como una [Lista de destinatarios](../lista-de-destinatarios/) fija con exactamente dos salidas.

Para insertar la escucha agregas un canal: el emisor sigue publicando en el canal original, la escucha consume de él y el receptor se apunta a la salida primaria de la escucha. Como toda la lógica de inspección vive detrás del canal de escucha, la escucha en sí es genérica y puede reutilizarse en cualquier canal.

Los participantes son:

- **Canal de entrada**: donde publica el emisor, sin cambios.
- **Escucha de línea**: consume cada mensaje y lo reenvía a ambas salidas.
- **Salida primaria**: el canal que ahora lee el receptor original.
- **Canal de escucha**: a donde van las copias; a menudo un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) para que varios observadores puedan compartir una escucha.
- **Observadores**: auditores, un [Almacén de mensajes](../almacén-de-mensajes/), depuradores, cargadores de analítica.

Si el canal ya es de publicación-suscripción, normalmente no necesitas ninguna escucha: agrega otro suscriptor. La escucha de línea es para los canales cuya semántica haría que, de otro modo, un observador compitiera con el receptor.

## Estructura

```mermaid
flowchart LR
    O[Order service] --> IN[(orders.placed)]
    IN --> W[Wire Tap]
    W --> MAIN[(orders.placed.primary)]
    MAIN --> F[Fulfillment service]
    W -. copy .-> TAP[(orders.placed.tap)]
    TAP --> A[Audit store]
    TAP --> D[Analytics loader]
    CB[Control Bus] -. enable / sample rate .-> W
```

El servicio de pedidos publica como antes. La escucha reenvía cada mensaje primero a `orders.placed.primary` y luego envía una copia a `orders.placed.tap`, un canal de publicación-suscripción con dos suscriptores. Preparación de pedidos lee del canal primario y ve los mismos mensajes que siempre. Un [Bus de control](../bus-de-control/) puede activar y desactivar la copia o cambiar una tasa de muestreo sin volver a desplegar.

## Ejemplo

Esta escucha de línea en TypeScript reenvía primero al canal primario y trata la copia como de mejor esfuerzo, para que un observador roto no pueda detener los pedidos. Un filtro y una tasa de muestreo limitan lo que se copia, y una función de ocultamiento quita los datos que los observadores no deberían ver.

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface OrderPlaced {
  orderId: string;
  customerId: string;
  email: string;
  lines: { sku: string; quantity: number; priceCents: number }[];
  totalCents: number;
}

interface WireTapOptions<T> {
  enabled: () => boolean;
  sampleRate: () => number; // 0..1
  include?: (message: Message<T>) => boolean;
  redact?: (body: T) => T;
  onTapFailure?: (error: unknown, message: Message<T>) => void;
}

export class WireTap<T> {
  private copied = 0;
  private tapFailures = 0;

  constructor(
    private readonly primary: Channel<T>,
    private readonly tap: Channel<T>,
    private readonly options: WireTapOptions<T>,
  ) {}

  async receive(message: Message<T>): Promise<void> {
    // The main flow comes first and its failure is the caller's failure.
    await this.primary.send(message);

    if (!this.shouldCopy(message)) return;
    const copy: Message<T> = {
      id: message.id,
      headers: { ...message.headers, "x-tapped-at": new Date().toISOString() },
      body: this.options.redact ? this.options.redact(structuredClone(message.body)) : structuredClone(message.body),
    };
    // Fire and forget: never let the observer slow down or fail the primary path.
    this.tap.send(copy).then(
      () => { this.copied++; },
      (error: unknown) => {
        this.tapFailures++;
        this.options.onTapFailure?.(error, message);
      },
    );
  }

  get stats(): { copied: number; tapFailures: number } {
    return { copied: this.copied, tapFailures: this.tapFailures };
  }

  private shouldCopy(message: Message<T>): boolean {
    if (!this.options.enabled()) return false;
    if (this.options.include && !this.options.include(message)) return false;
    return Math.random() < this.options.sampleRate();
  }
}
```

Conectando la escucha al flujo de pedidos. La configuración de la escucha vive en un pequeño objeto de ajustes que un agente de control puede cambiar en tiempo de ejecución.

```typescript
declare const fulfillmentChannel: Channel<OrderPlaced>; // orders.placed.primary
declare const tapChannel: Channel<OrderPlaced>;         // orders.placed.tap (publish-subscribe)
declare function consume(queue: string, handler: (m: Message<OrderPlaced>) => Promise<void>): void;

const tapSettings = { enabled: true, sampleRate: 1.0 };

const orderTap = new WireTap<OrderPlaced>(fulfillmentChannel, tapChannel, {
  enabled: () => tapSettings.enabled,
  sampleRate: () => tapSettings.sampleRate,
  redact: (order) => ({ ...order, email: "redacted" }),
  onTapFailure: (error, message) =>
    console.warn(JSON.stringify({ event: "wire-tap-failed", id: message.id, error: String(error) })),
});

consume("orders.placed", (message) => orderTap.receive(message));
```

El envío primario se espera y el envío a la escucha no. Si el envío primario falla, el error se propaga y el broker vuelve a entregar el mensaje, lo que puede producir una copia duplicada en el canal de escucha, así que los observadores también deberían ser idempotentes (consulta [Receptor idempotente](../receptor-idempotente/)). Si el envío a la escucha falla, el pedido de todos modos se envía y la falla se cuenta y se registra. Para la auditoría de cumplimiento, donde una copia faltante es inaceptable, esperarías en cambio ambos envíos dentro de una transacción del broker y aceptarías que una caída de la auditoría pause los pedidos. Esa elección es una decisión de negocio, no un detalle técnico.

## Cuándo usarlo

- Necesitas observar el tráfico de un [Canal punto a punto](../canal-punto-a-punto/) sin competir con su consumidor.
- Quieres alimentar un log de auditoría, un [Almacén de mensajes](../almacén-de-mensajes/) o un sistema de analítica a partir del tráfico en vivo sin cambiar a los emisores ni a los receptores.
- Estás depurando un flujo en producción y necesitas ver mensajes reales durante un rato.
- Quieres probar una nueva versión de un consumidor contra el tráfico en vivo alimentándola con copias, y descartando sus salidas.
- Varios observadores necesitan la misma copia; una escucha que alimenta un canal de publicación-suscripción los atiende a todos.

## Cuándo no usarlo

- El canal ya es un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) o un log como un tópico de Kafka con grupos de consumidores. Agrega un suscriptor o un nuevo grupo de consumidores; una escucha agrega un salto sin motivo.
- Necesitas cambiar, bloquear o reenrutar mensajes. Una escucha solo copia. Usa un [Desvío](../desvío/), que puede enviar los mensajes por pasos de procesamiento extra.
- Necesitas saber por qué componentes pasó un mensaje. Una escucha muestra un punto del flujo; el [Historial de mensajes](../historial-de-mensajes/) o el [Rastreo distribuido](../rastreo-distribuido/) registran todo el camino.
- Los mensajes contienen datos que no deben salir de una frontera controlada, y no puedes ocultarlos de forma confiable.
- Los presupuestos de latencia son tan estrechos que incluso un salto extra en el camino principal es inaceptable. Usa en su lugar las funciones de espejeo o de rastreo a nivel del broker.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los observadores ven cada mensaje sin robárselo al receptor | Agrega un salto y un canal al camino principal |
| El emisor y el receptor no necesitan cambios | Las copias esparcen los datos sensibles a más lugares |
| Genérica y reutilizable en cualquier canal | Duplica el tráfico de los canales escuchados, lo que cuesta rendimiento y almacenamiento |
| Fácil de agregar y quitar, sobre todo bajo el control de un bus de control | Las escuchas de mejor esfuerzo pueden perder mensajes en silencio; las escuchas confiables acoplan el flujo principal a los observadores |
| Fuente natural para la auditoría, la analítica y los almacenes de mensajes | Insertar la escucha implica volver a apuntar al receptor, lo cual es un cambio de despliegue |

La tensión central está entre el aislamiento y la completitud. Una escucha que nunca bloquea el flujo principal (disparar y olvidar, como en el ejemplo) protege a la preparación de pedidos de un auditor lento, pero puede perder copias. Una escucha que garantiza cada copia (enviando ambas en una transacción) les da a los auditores un registro completo, pero ahora una caída de la auditoría detiene los pedidos. Decide por escucha qué lado importa más, deja escrita esa decisión y mídela: cuenta las copias hechas y las copias fallidas, y alerta cuando diverjan.

## Notas de implementación

- **Reenvía primero al primario.** Envía al canal primario antes que a la escucha, para que una escucha que falla no pueda retrasar ni bloquear el mensaje principal.
- **Copia, no compartas.** Clona el mensaje antes de entregárselo a la escucha para que un observador no pueda mutar lo que ve el receptor, en especial en las implementaciones dentro del proceso.
- **Oculta en la escucha.** Quita o enmascara los datos personales y de pago antes de que lleguen a observadores que no los necesitan.
- **Marca las copias.** Un encabezado como `x-tapped-at` evita que los observadores traten las copias como originales y ayuda si alguna vez una copia se enruta por accidente de vuelta al flujo principal.
- **Muestrea cuando el volumen es alto.** Una escucha de depuración rara vez necesita cada mensaje; una tasa de muestreo controlada en tiempo de ejecución mantiene acotados los costos.
- **Insertar una escucha es un cambio de topología.** Planéalo como tal: despliega primero la escucha y el canal primario, luego cambia al receptor al nuevo canal, y luego verifica que no queden mensajes en el camino viejo.

## Usos conocidos

- El EIP Wire Tap de Apache Camel envía una copia del intercambio a un extremo de escucha en un hilo separado, para que la ruta original no se bloquee.
- Spring Integration ofrece un interceptor de canal `WireTap`, incluidas las escuchas condicionales y globales que se aplican a muchos canales por patrón de nombre.
- El rastreador Firehose de RabbitMQ publica una copia de cada mensaje que pasa por un host virtual en un exchange dedicado.
- El filtro tap de Envoy y el espejeo de tráfico de Istio copian el tráfico HTTP hacia otro destino, el análogo de solicitud-respuesta del patrón.
- Las personas ingenieras de redes usan el [espejeo de puertos](https://en.wikipedia.org/wiki/Port_mirroring) de hardware y los taps de red con el mismo propósito a nivel de paquetes.

## Patrones relacionados

- [Desvío](../desvío/): reenruta los mensajes por pasos extra que pueden cambiarlos o bloquearlos; una escucha de línea solo copia.
- [Lista de destinatarios](../lista-de-destinatarios/): el patrón general; una escucha de línea es una lista de destinatarios fija con dos salidas.
- [Almacén de mensajes](../almacén-de-mensajes/): el consumidor más común de una escucha, que guarda los mensajes para analizarlos después.
- [Canal punto a punto](../canal-punto-a-punto/): el tipo de canal que hace necesaria una escucha.
- [Canal de publicación-suscripción](../canal-de-publicación-suscripción/): hace innecesaria una escucha para observar, y a menudo se usa como el propio canal de escucha.
- [Bus de control](../bus-de-control/): activa y desactiva las escuchas y ajusta el muestreo en tiempo de ejecución.
- [Historial de mensajes](../historial-de-mensajes/): registra el camino de un mensaje, mientras que una escucha muestra el tráfico en un punto.
- [Interceptor](../interceptor/): el mecanismo dentro del proceso que muchos frameworks usan para implementar una escucha en un canal.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 11, «System Management», presenta Wire Tap. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Wire Tap», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/WireTap.html>
- Documentación de Apache Camel, «Wire Tap». <https://camel.apache.org/components/latest/eips/wireTap-eip.html>
- Documentación de referencia de Spring Integration, «Configuring Message Channels», incluida la sección de Wire Tap. <https://docs.spring.io/spring-integration/reference/channel/configuration.html>
- Documentación de RabbitMQ, «Firehose Tracer». <https://www.rabbitmq.com/docs/firehose>
- Documentación de Istio, «Mirroring». <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Documentación de Envoy, filtro HTTP «Tap». <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/tap_filter>
- Wikipedia, «Network tap». <https://en.wikipedia.org/wiki/Network_tap>
