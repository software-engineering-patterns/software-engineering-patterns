---
title: Mensaje de prueba
slug: mensaje-de-prueba
category: enterprise-integration
kind: pattern
summary: Inyecta en un flujo de mensajes en vivo mensajes marcados de forma especial con resultados esperados conocidos, y luego separa y revisa los resultados para comprobar que un componente sigue procesando correctamente.
aliases:
  - Mensaje sonda
  - Mensaje de latido
  - Test Message
  - Probe Message
  - Heartbeat Message
tags:
  - messaging
  - system-management
  - monitoring
  - testing
related:
  - monitorización-sintética
  - monitorización-de-extremos-de-salud
  - prueba-de-humo
  - enrutador-basado-en-contenido
  - bus-de-control
  - purgador-de-canales
  - filtro-de-mensajes
  - dirección-de-retorno
---
# Mensaje de prueba

## Resumen

Un mensaje de prueba es un mensaje que envías a propósito a una integración en ejecución, con una entrada que elegiste y una respuesta que ya conoces. Viaja por el componente como cualquier otro mensaje, va marcado para que se pueda distinguir del tráfico real, y se saca del flujo de salida para compararlo con el resultado esperado. Si la respuesta es incorrecta o nunca llega, sabes que el componente está roto aunque siga pareciendo vivo.

## También conocido como

Mensaje sonda (Probe Message). Algunos equipos dicen mensaje de latido (Heartbeat Message), aunque un latido de verdad solo prueba que algo está vivo, mientras que un mensaje de prueba revisa el resultado.

## Intención

Detectar los componentes que se están ejecutando pero producen resultados incorrectos, ejercitando su camino de procesamiento real con entradas conocidas y verificando las salidas, de forma continua y en producción.

## Problema

Considera una tienda en línea cuyo flujo de pedidos incluye un componente de cálculo de impuestos. Los pedidos llegan a `orders.priced`, el componente de impuestos los consume, llama a un proveedor externo de tasas de impuestos, añade las líneas de impuestos y publica en `orders.taxed`. La supervisión muestra que el proceso está activo, el CPU es normal, la profundidad de la cola está cerca de cero y el extremo de salud devuelve `200 OK`.

Entonces finanzas nota que durante las últimas nueve horas, cada pedido enviado a Colorado tuvo un impuesto de cero. El proveedor había cambiado su formato de respuesta para un estado, y el componente trató en silencio el campo desconocido como «sin impuesto». Sin excepción, sin caída, sin rezago. Cada señal operativa decía que el sistema estaba sano.

Las revisiones de vida no pueden detectar este tipo de fallo. Un proceso puede estar vivo, conectado, vaciando su cola y equivocado. Podrías añadir aserciones dentro del componente, pero no sabes de antemano qué aspecto tiene lo incorrecto, y puede que el componente no tenga la información para juzgar su propia salida. Lo que necesitas es un observador externo que le haga al componente una pregunta con respuesta conocida y revise la respuesta.

## Contexto y fuerzas

- **La salud es más que estar vivo.** «¿Se está ejecutando el proceso?» y «¿calcula resultados correctos?» son preguntas distintas, y los fallos que importan a menudo las responden de forma distinta.
- **Hay que ejercitar el camino real.** Probar una copia del componente en un ambiente de staging no demuestra que la instancia de producción, con su configuración real y sus dependencias reales, sea correcta.
- **El tráfico de prueba no debe filtrarse.** Un pedido de prueba que llega al almacén, al sistema de facturación o al servicio de correo para clientes causa daño real.
- **Marcar necesita cooperación.** Separar los mensajes de prueba de los reales es fácil con un encabezado y difícil si tienes que codificar la marca dentro de campos de negocio.
- **Los resultados esperados deben ser estables.** Si la respuesta correcta cambia cada semana (tasas de impuestos, precios, tipos de cambio), el verificador necesita saberlo, o dará falsas alarmas.
- **La frecuencia cuesta dinero.** Más mensajes de prueba detectan los problemas más rápido, pero añaden carga, posiblemente cargos de servicios de terceros, y ruido en los informes de negocio.

## Solución

Hohpe y Woolf describen cuatro partes que cooperan:

- **Generador de datos de prueba.** Crea las entradas de prueba. Pueden ser fijas, leerse de un archivo o generarse, siempre que se conozca el resultado esperado de cada una.
- **Inyector de mensajes de prueba.** Inserta los mensajes de prueba en el flujo regular hacia el componente y los etiqueta, idealmente con un encabezado como `x-test-message: true`, para que puedan reconocerse después. Si no puedes añadir encabezados, puedes usar un valor de negocio reservado (un ID de cliente especial), pero eso sobrecarga un campo de negocio y debería ser el último recurso.
- **Separador de mensajes de prueba.** Saca los resultados de prueba del flujo de salida del componente, normalmente con un [Enrutador basado en contenido](../enrutador-basado-en-contenido/), y los envía a un canal de salida de prueba para que nunca lleguen a los consumidores reales. Si el componente admite una [Dirección de retorno](../dirección-de-retorno/), el inyector puede nombrar directamente el canal de salida de prueba y omitir el separador.
- **Verificador de datos de prueba.** Compara cada resultado con el resultado esperado, señala las discrepancias y las respuestas faltantes, e informa mediante el [Bus de control](../bus-de-control/) o tu sistema de alertas.

El componente bajo prueba no sabe que lo están probando, y ese es el punto: la prueba demuestra el comportamiento de producción, no un modo de prueba.

Esto difiere de la [Monitorización sintética](../monitorización-sintética/), que simula a una persona usuaria desde fuera del sistema, normalmente mediante extremos HTTP públicos, para revisar que un recorrido de usuario funcione de punta a punta. Un mensaje de prueba apunta a un componente de mensajería desde dentro de la integración, y revisa un cálculo específico. También difiere de la [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/), donde un componente informa sobre sí mismo, y de una [Prueba de humo](../prueba-de-humo/), que se ejecuta una vez después de un despliegue en lugar de forma continua.

## Estructura

```mermaid
flowchart LR
    Gen[Test data generator] --> Inj[Test message injector]
    App[Order pricing] --> Inj
    Inj --> In[(orders.priced)]
    In --> Tax[Tax component]
    Tax --> Out[(orders.taxed raw)]
    Out --> Sep{Test message separator}
    Sep -->|real| Down[Fulfillment]
    Sep -->|test| TOut[(tests.tax.results)]
    TOut --> Ver[Test data verifier]
    Gen -. expected results .-> Ver
    Ver --> Alert[Alerts via control bus]
```

Los pedidos reales y los pedidos de prueba comparten el mismo canal de entrada y el mismo componente. El separador divide la salida según la etiqueta de prueba. El verificador recibe los resultados de prueba y los resultados esperados del generador, y levanta una alerta por las discrepancias o por los mensajes de prueba que nunca volvieron.

## Ejemplo

El componente de impuestos no cambia. El generador, el inyector, el separador y el verificador son código del lado de la aplicación que es de operaciones.

```typescript
export interface OrderMessage {
  messageId: string;
  headers: Record<string, string>;
  body: {
    orderId: string;
    shipToState: string;
    lines: { sku: string; amountCents: number }[];
    taxCents?: number;
  };
}

export interface Broker {
  send(channel: string, message: OrderMessage): Promise<void>;
  subscribe(channel: string, handler: (message: OrderMessage) => Promise<void>): void;
}

export const TEST_HEADER = "x-test-message";

interface TestCase {
  name: string;
  shipToState: string;
  lines: { sku: string; amountCents: number }[];
  expectedTaxCents: number;
}

// Kept in version control and reviewed when tax rates change.
const TAX_TEST_CASES: TestCase[] = [
  { name: "colorado-basic", shipToState: "CO", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 290 },
  { name: "oregon-no-sales-tax", shipToState: "OR", lines: [{ sku: "TEST-BOOK", amountCents: 10_000 }], expectedTaxCents: 0 },
  { name: "texas-two-lines", shipToState: "TX", lines: [
    { sku: "TEST-LAMP", amountCents: 4_000 },
    { sku: "TEST-BULB", amountCents: 1_000 },
  ], expectedTaxCents: 313 },
];
```

El inyector y el verificador comparten una tabla de pruebas pendientes para que el verificador pueda informar tanto de las respuestas incorrectas como las faltantes.

```typescript
export interface TestReporter {
  passed(testName: string, latencyMs: number): void;
  failed(testName: string, reason: string): void;
}

export class TaxTestMessageMonitor {
  private readonly outstanding = new Map<string, { testCase: TestCase; sentAt: number }>();

  constructor(
    private readonly broker: Broker,
    private readonly reporter: TestReporter,
    private readonly timeoutMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  // Injector: tag the message and remember what we expect.
  async injectAll(): Promise<void> {
    for (const testCase of TAX_TEST_CASES) {
      const orderId = `test-${testCase.name}-${crypto.randomUUID()}`;
      this.outstanding.set(orderId, { testCase, sentAt: this.now() });
      await this.broker.send("orders.priced", {
        messageId: crypto.randomUUID(),
        headers: { [TEST_HEADER]: "true", "x-test-case": testCase.name },
        body: { orderId, shipToState: testCase.shipToState, lines: testCase.lines },
      });
    }
  }

  // Verifier: called for each message on the test output channel.
  async verify(result: OrderMessage): Promise<void> {
    const entry = this.outstanding.get(result.body.orderId);
    if (!entry) return; // a result from an earlier run that already timed out
    this.outstanding.delete(result.body.orderId);

    const { testCase, sentAt } = entry;
    if (result.body.taxCents === testCase.expectedTaxCents) {
      this.reporter.passed(testCase.name, this.now() - sentAt);
    } else {
      this.reporter.failed(
        testCase.name,
        `expected tax ${testCase.expectedTaxCents}, got ${result.body.taxCents ?? "none"}`,
      );
    }
  }

  // Missing results are failures too.
  sweepTimeouts(): void {
    for (const [orderId, { testCase, sentAt }] of this.outstanding) {
      if (this.now() - sentAt > this.timeoutMs) {
        this.outstanding.delete(orderId);
        this.reporter.failed(testCase.name, `no result within ${this.timeoutMs} ms`);
      }
    }
  }
}

// Separator: a content-based router on the component's output.
export function startSeparator(broker: Broker): void {
  broker.subscribe("orders.taxed.raw", async (message) => {
    const target = message.headers[TEST_HEADER] === "true" ? "tests.tax.results" : "orders.taxed";
    await broker.send(target, message);
  });
}
```

El uso ejecuta la sonda cada cinco minutos y alerta cuando falla.

```typescript
declare const broker: Broker;
declare function pageOnCall(summary: string): void;

const monitor = new TaxTestMessageMonitor(
  broker,
  {
    passed: (name, ms) => console.info(`tax probe ${name} ok in ${ms} ms`),
    failed: (name, reason) => pageOnCall(`Tax component probe ${name} failed: ${reason}`),
  },
  60_000,
);

startSeparator(broker);
broker.subscribe("tests.tax.results", (message) => monitor.verify(message));

setInterval(() => {
  monitor.sweepTimeouts();
  void monitor.injectAll();
}, 5 * 60_000);
```

Con esto implementado, el fallo de Colorado de la sección del problema habría despertado a alguien en minutos en lugar de que finanzas la encontrara nueve horas después. Los SKU de prueba empiezan con `TEST-`, lo que les da a los sistemas posteriores una segunda línea de defensa si alguna vez un mensaje de prueba se escapa del separador.

## Cuándo usarlo

- Un componente puede fallar produciendo una salida incorrecta mientras sigue activo, conectado y rápido.
- El componente depende de servicios externos o de datos de referencia cuyo comportamiento puede cambiar sin que te enteres, como tablas de tasas o APIs de socios.
- Necesitas confianza específicamente en la instancia de producción, incluidas su configuración y sus credenciales.
- El tráfico real es escaso, así que un fallo podría pasar desapercibida durante horas si esperas un mensaje real.
- Quieres una medida objetiva y continua de la corrección para informar de ella frente a un objetivo de nivel de servicio.

## Cuándo no usarlo

- No puedes mantener de forma fiable los resultados de prueba lejos de los consumidores reales. Un pedido de prueba que se envía es peor que no tener prueba.
- El componente tiene efectos secundarios que no pueden suprimirse ni revertirse, como cobrar una tarjeta o presentar un informe regulatorio, y no hay un modo sandbox para los datos de prueba.
- Los resultados esperados no pueden conocerse de antemano, o cambian tan a menudo que el verificador informaría sobre todo su propia desactualización.
- Una señal de vida basta, por ejemplo, un retransmisor sin estado cuyo único modo de fallo es «caído».
- Cada sonda tiene un coste real, como una llamada pagada a un tercero, y el riesgo no lo justifica. Sondea con menos frecuencia o usa una revisión más barata.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta fallos silenciosos de corrección que las revisiones de salud no ven | El tráfico de prueba puede filtrarse a los sistemas de negocio si falla la separación |
| Ejercita el camino real de producción y sus dependencias | Necesita resultados esperados mantenidos que sigan los cambios de las reglas de negocio |
| Funciona sin cambiar el componente bajo prueba | Añade carga y posiblemente costes de terceros |
| Da datos de latencia como efecto secundario | Contamina las métricas de negocio a menos que los informes excluyan los datos de prueba |
| El tiempo de detección lo acota la frecuencia de la sonda, no el tráfico real | Requiere un encabezado o una marca que sobreviva al procesamiento del componente |

La tensión central está entre el realismo y la seguridad. Cuanto más se parezca un mensaje de prueba al tráfico real, más demuestra, y más probable es que cause efectos reales en algún lugar posterior. Pon el separador tan cerca del componente como puedas, usa un encabezado en lugar de un campo de negocio, usa datos obviamente falsos (SKU reservados, cuentas de clientes de prueba) y trata cualquier mensaje de prueba visto en un sistema de negocio como un incidente de producción.

## Notas de implementación

- **Asegúrate de que la etiqueta sobreviva.** Muchos componentes construyen un mensaje de salida nuevo en lugar de modificar la entrada. Confirma que copian los encabezados, o etiqueta mediante un campo que sí pasen.
- **Versiona los resultados esperados.** Guarda los casos de prueba en el control de versiones junto a las reglas que revisan, y actualízalos en el mismo cambio que actualiza las reglas.
- **Excluye los datos de prueba de los informes.** Filtra por la etiqueta o por los identificadores reservados en la analítica, la facturación y el [Almacén de mensajes](../almacén-de-mensajes/).
- **Limpia después de los fallos.** Si el separador falla, los mensajes de prueba pueden acumularse en el canal equivocado. Un [Purgador de canales](../purgador-de-canales/) o un [Filtro de mensajes](../filtro-de-mensajes/) del lado posterior puede limpiarlos o bloquearlos.
- **Informa de las ausencias por separado de las discrepancias.** «Sin respuesta» apunta a un componente atascado o caído; «respuesta incorrecta» apunta a la lógica o a los datos.
- **Prueba al probador.** Inyecta a propósito un resultado esperado incorrecto en una ejecución de staging para confirmar que la alerta de verdad se dispara.

## Usos conocidos

- En *Enterprise Integration Patterns*, el caso de estudio de gestión de sistemas envía periódicamente mensajes de prueba al buró de crédito de terceros para verificar que sigue operando correctamente.
- Los canaries de Amazon CloudWatch Synthetics ejecutan scripts según un calendario para sondear extremos y APIs; los equipos usan el mismo modelo de calendario y alertas para impulsar sondas de mensajería, aunque el producto en sí apunta a extremos HTTP.

## Patrones relacionados

- [Monitorización sintética](../monitorización-sintética/): la contraparte de afuera hacia adentro, de recorridos de usuario; los mensajes de prueba sondean componentes de mensajería individuales desde dentro.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): salud autorreportada, buena para la vida pero ciega a las respuestas incorrectas.
- [Prueba de humo](../prueba-de-humo/): una revisión única después del despliegue, mientras que los mensajes de prueba se ejecutan de forma continua.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): la implementación habitual del separador de mensajes de prueba.
- [Bus de control](../bus-de-control/): donde se notifican los resultados del verificador y las alertas.
- [Dirección de retorno](../dirección-de-retorno/): permite que el inyector enrute las respuestas de prueba directo al verificador.
- [Purgador de canales](../purgador-de-canales/): limpia los mensajes de prueba extraviados.
- [Filtro de mensajes](../filtro-de-mensajes/): una protección que descarta los mensajes de prueba antes de los consumidores sensibles.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Test Message», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/TestMessage.html>
- Gregor Hohpe y Bobby Woolf, «Loan Broker System Management», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementExample.html>
- Microsoft, «Health Endpoint Monitoring pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/health-endpoint-monitoring>
- Amazon Web Services, «Synthetic monitoring (canaries)», Amazon CloudWatch User Guide. <https://docs.aws.amazon.com/AmazonCloudWatch/latest/monitoring/CloudWatch_Synthetics_Canaries.html>
- Betsy Beyer, Chris Jones, Jennifer Petoff y Niall Richard Murphy (editores), *Site Reliability Engineering*, O'Reilly, 2016, capítulo 6, «Monitoring Distributed Systems». <https://sre.google/sre-book/monitoring-distributed-systems/>
- Ham Vocke, «The Practical Test Pyramid», martinfowler.com, 2018. <https://martinfowler.com/articles/practical-test-pyramid.html>
- Wikipedia, «Synthetic monitoring». <https://en.wikipedia.org/wiki/Synthetic_monitoring>
