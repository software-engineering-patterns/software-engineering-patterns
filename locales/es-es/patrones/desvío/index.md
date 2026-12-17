---
title: Desvío
slug: desvío
category: enterprise-integration
kind: pattern
summary: Un enrutador conmutable que, cuando se activa mediante un canal de control, envía los mensajes por pasos extra como validación, logging o depuración antes de que sigan hacia su destino normal.
aliases:
  - Detour
tags:
  - messaging
  - system-management
  - routing
  - debugging
related:
  - bus-de-control
  - escucha-de-línea
  - enrutador-basado-en-contenido
  - enrutador-de-mensajes
  - tuberías-y-filtros
  - hoja-de-ruta
  - interruptor-de-funcionalidades
  - filtro-de-mensajes
---
# Desvío

## Resumen

Un desvío es un enrutador colocado en un flujo de mensajes con dos caminos: un camino directo al destino habitual, y un camino más largo por pasos adicionales que inspeccionan, validan o modifican cada mensaje antes de volver a unirse al mismo destino. Qué camino se usa depende de un interruptor controlado desde fuera, normalmente mediante un [Bus de control](../bus-de-control/), y no del contenido del mensaje. Activas el desvío para investigar o proteger, y lo desactivas para recuperar la velocidad completa.

## Intención

Permitir que quienes operan inserten pasos de procesamiento extra, como validación, depuración o instrumentación de pruebas, en un flujo de mensajes en ejecución cuando lo necesiten, y que los quiten de nuevo, sin volver a desplegar ni cambiar los componentes de ninguno de los dos lados.

## Problema

Tu servicio de precios publica mensajes `PriceChanged` que fluyen por un traductor hacia el catálogo de una tienda. Después de una entrega, un puñado de productos empieza a mostrar precios en cero. Los logs del traductor están limpios y el equipo de precios insiste en que su salida es correcta. Quieres validar cada mensaje entre los dos componentes, registrar los que fallan y retener los sospechosos para que una persona los revise.

Podrías agregar esa validación de forma permanente, pero cuesta latencia y dinero en cada mensaje, para siempre, para resolver un problema ocasional. Podrías desplegar un traductor parcheado con código de depuración, pero eso cambia justo el componente que estás investigando y requiere un ciclo de entrega. Podrías conectar una [Escucha de línea](../escucha-de-línea/), pero una escucha solo copia los mensajes; no puede impedir que un precio malo llegue a la tienda.

Lo que quieres es un bypass que puedas abrir y cerrar en tiempo de ejecución: enrutar por las revisiones extra mientras investigas, y luego volver a enrutar directo cuando termines.

## Contexto y fuerzas

- **Los pasos extra cuestan algo.** La validación, el logging y el enriquecimiento agregan latencia, cómputo y a veces coste de licencias. No quieres pagar eso en cada mensaje de forma permanente.
- **Los problemas son intermitentes.** Necesitas los pasos extra cuando algo anda mal, durante una prueba o durante un periodo arriesgado, no todo el tiempo.
- **Los componentes no deberían cambiar para ser observados.** Editar al productor o al consumidor para agregar depuración cambia el comportamiento que intentas entender.
- **Inspeccionar puede no bastar.** A veces debes bloquear o arreglar mensajes, no solo mirarlos.
- **Cambiar debe ser rápido y seguro.** Activar o desactivar el desvío debería tomar segundos y no debe perder ni duplicar mensajes.
- **Ambos caminos deben terminar en el mismo lugar.** Los consumidores no deberían notar si un mensaje tomó el desvío, más allá de algo de latencia extra.

## Solución

Inserta un enrutador con dos canales de salida entre el emisor y el receptor. Hohpe y Woolf lo describen como un enrutador basado en contexto: su decisión depende de un estado fijado desde fuera, no de lo que hay en el mensaje.

- En el estado **apagado**, el enrutador reenvía cada mensaje sin cambios al canal de destino original.
- En el estado **encendido**, el enrutador envía cada mensaje a un canal de desvío. Los componentes de ese camino inspeccionan o modifican el mensaje, y al final lo envían al mismo destino.

Los participantes son:

- **Enrutador de desvío**: un [Enrutador de mensajes](../enrutador-de-mensajes/) cuya decisión de enrutamiento lee un interruptor en lugar del mensaje.
- **Interruptor**: el estado del enrutador, que se cambia mediante el [Bus de control](../bus-de-control/).
- **Camino de desvío**: uno o más filtros, organizados como [Tuberías y filtros](../tuberías-y-filtros/), que realizan validación, logging, enriquecimiento o pasos de prueba.
- **Canal de destino**: compartido por ambos caminos.

El camino de desvío puede hacer todo lo que puede hacer un filtro: validar un esquema y enrutar los fallos a un canal de cuarentena, agregar encabezados de diagnóstico, hacer más lentos los mensajes para reproducir una condición de carrera o aplicar un arreglo temporal a datos que se sabe que están mal.

## Estructura

```mermaid
flowchart LR
    P[Pricing service] --> IN[(prices.raw)]
    IN --> D{Detour router}
    CB[Control Bus] -. on / off .-> D
    D -->|off| OUT[(prices.catalog)]
    D -->|on| V[Validate prices]
    V --> L[Log and annotate]
    L --> OUT
    V -->|invalid| Q[(prices.quarantine)]
    OUT --> S[Storefront catalog]
```

Normalmente, el enrutador envía cada cambio de precio directo a `prices.catalog`. Cuando alguien que opera envía «desvío activado» por el bus de control, el enrutador cambia su salida al paso de validación. Los mensajes válidos se registran, se anotan y se reenvían al mismo canal `prices.catalog`; los inválidos van a un canal de cuarentena. La tienda consume de `prices.catalog` en ambos casos y no sabe que el desvío existe.

## Ejemplo

Este enrutador de desvío en TypeScript lee su interruptor de un pequeño contenedor de estado que actualiza un agente de control. El camino de desvío es una lista de pasos, cada uno de los cuales puede dejar pasar, modificar o desviar un mensaje.

```typescript
interface Message<T> {
  id: string;
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

interface PriceChanged {
  sku: string;
  priceCents: number;
  currency: string;
  effectiveFrom: string;
}

type StepResult<T> = { action: "continue"; message: Message<T> } | { action: "divert"; channel: Channel<T>; reason: string };
type DetourStep<T> = (message: Message<T>) => Promise<StepResult<T>>;

export class DetourSwitch {
  private enabled = false;
  private enabledBy?: string;
  private expiresAt?: number;

  turnOn(operator: string, durationMs: number): void {
    this.enabled = true;
    this.enabledBy = operator;
    this.expiresAt = Date.now() + durationMs;
  }

  turnOff(): void {
    this.enabled = false;
    this.enabledBy = undefined;
    this.expiresAt = undefined;
  }

  get isOn(): boolean {
    if (this.enabled && this.expiresAt !== undefined && Date.now() > this.expiresAt) this.turnOff();
    return this.enabled;
  }

  get owner(): string | undefined {
    return this.enabledBy;
  }
}

export class DetourRouter<T> {
  constructor(
    private readonly destination: Channel<T>,
    private readonly steps: readonly DetourStep<T>[],
    private readonly detourSwitch: DetourSwitch,
  ) {}

  async route(message: Message<T>): Promise<void> {
    if (!this.detourSwitch.isOn) {
      await this.destination.send(message);
      return;
    }
    let current: Message<T> = {
      ...message,
      headers: { ...message.headers, "x-detour": "on", "x-detour-owner": this.detourSwitch.owner ?? "unknown" },
    };
    for (const step of this.steps) {
      const result = await step(current);
      if (result.action === "divert") {
        await result.channel.send({ ...current, headers: { ...current.headers, "x-divert-reason": result.reason } });
        return;
      }
      current = result.message;
    }
    await this.destination.send(current);
  }
}
```

Conectándolo para la investigación de precios. El paso de validación desvía a cuarentena los precios en cero o negativos, y un paso de logging registra lo que pasó.

```typescript
declare const catalogChannel: Channel<PriceChanged>;
declare const quarantineChannel: Channel<PriceChanged>;
declare function onControlCommand(handler: (cmd: { kind: string; operator: string; minutes?: number }) => void): void;
declare function consume(queue: string, handler: (m: Message<PriceChanged>) => Promise<void>): void;

const validatePrice: DetourStep<PriceChanged> = async (message) => {
  const { priceCents, currency } = message.body;
  if (!Number.isInteger(priceCents) || priceCents <= 0) {
    return { action: "divert", channel: quarantineChannel, reason: `non-positive price ${priceCents}` };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { action: "divert", channel: quarantineChannel, reason: `bad currency ${currency}` };
  }
  return { action: "continue", message };
};

const logPrice: DetourStep<PriceChanged> = async (message) => {
  console.info(JSON.stringify({ event: "detour-pass", id: message.id, sku: message.body.sku, price: message.body.priceCents }));
  return { action: "continue", message };
};

const priceDetour = new DetourSwitch();
const router = new DetourRouter(catalogChannel, [validatePrice, logPrice], priceDetour);

onControlCommand((cmd) => {
  if (cmd.kind === "price-detour-on") priceDetour.turnOn(cmd.operator, (cmd.minutes ?? 60) * 60_000);
  if (cmd.kind === "price-detour-off") priceDetour.turnOff();
});

consume("prices.raw", (message) => router.route(message));
```

Dos detalles importan en la práctica. El interruptor expira solo, así que un desvío que alguien olvidó apagar no se vuelve una capa de validación permanente y sin dueño. Y cada mensaje que tomó el desvío lleva un encabezado `x-detour` y el nombre de quien lo activó, así que los logs posteriores dejan claro qué mensajes se procesaron de forma distinta y por qué.

## Cuándo usarlo

- Necesitas investigar un problema en producción entre dos componentes sin volver a desplegar ninguno.
- Quieres validación o saneamiento temporal durante un periodo arriesgado, como las primeras horas después de que un socio cambia su formato de mensaje.
- Ejecutas escenarios de prueba que necesitan pasos extra, como inyectar retrasos o grabar mensajes, solo mientras la prueba está activa.
- El procesamiento extra debe poder bloquear o modificar mensajes, algo que una [Escucha de línea](../escucha-de-línea/) no puede hacer.
- Quienes operan ya tienen un [Bus de control](../bus-de-control/) o un mecanismo similar de interruptores en tiempo de ejecución.

## Cuándo no usarlo

- Solo necesitas ver los mensajes. Una [Escucha de línea](../escucha-de-línea/) copia el tráfico a un canal lateral sin tocar el camino principal, lo cual es más seguro y no agrega latencia.
- El camino debería depender de lo que hay en el mensaje, como el tipo de pedido o la región. Eso es un [Enrutador basado en contenido](../enrutador-basado-en-contenido/), impulsado por los datos del mensaje y no por un interruptor externo.
- Los pasos extra deberían ejecutarse siempre. Hazlos una parte permanente del pipeline en lugar de un desvío conmutable.
- Cada mensaje debería llevar su propia lista de pasos. Eso es una [Hoja de ruta](../hoja-de-ruta/).
- El orden importa y el camino de desvío es mucho más lento que el camino directo. Activarlo puede dejar que mensajes posteriores adelanten a los anteriores; consulta las notas de implementación.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Agrega pasos de diagnóstico o de protección en tiempo de ejecución, sin volver a desplegar | El enrutador siempre está en el camino, incluso apagado, y agrega un pequeño salto |
| Puede bloquear, arreglar o anotar mensajes, no solo observarlos | Los mensajes del desvío pueden adelantar o quedarse atrás de los mensajes del camino directo |
| Ni el emisor ni el receptor cambian | Un desvío olvidado se vuelve un procesamiento permanente y sin documentar |
| Limita el coste de los pasos extra a cuando se necesitan | El comportamiento varía según un interruptor en tiempo de ejecución, lo que complica el razonamiento y las auditorías |
| Se combina de forma natural con un bus de control para las operaciones | Los pasos del desvío se ejecutan en producción y deben ser tan fiables como el camino principal |

La tensión central está entre la flexibilidad y la previsibilidad. Un desvío les da a quienes operan una palanca poderosa: cambiar cómo procesa los mensajes producción, en vivo, sin una entrega. Esa misma palanca significa que el comportamiento del sistema depende de un estado que no está en el control de versiones. Mantén los desvíos visibles y de vida corta: dales dueños y tiempos de expiración, registra cada cambio del interruptor en un log de auditoría y anota los mensajes que tomaron el camino más largo. Si un desvío se queda encendido durante semanas, ya no es un desvío; promueve sus pasos al pipeline regular mediante una revisión de código.

## Notas de implementación

- **El orden a través del cambio.** Cuando activas el desvío, los mensajes que ya están en el camino directo pueden llegar después de los mensajes que pasaron por el desvío, o al revés cuando lo desactivas. Si el orden importa, vacía el enrutador antes de cambiar, o pon un [Resecuenciador](../resecuenciador/) en el destino.
- **El estado del interruptor en un enrutador distribuido.** Si varias instancias del enrutador consumen el mismo canal, todas deben ver el cambio del interruptor. Difunde el comando por un canal de control de publicación-suscripción y acepta una ventana corta en la que las instancias no coinciden.
- **Marca los mensajes desviados.** Los mensajes en cuarentena necesitan la razón y suficiente contexto para reproducirse una vez arreglados.
- **Mantén trivial el camino apagado.** El camino apagado debería ser un reenvío directo sin análisis, para que el enrutador agregue un coste insignificante cuando no se usa.
- **Usa un servicio de banderas de funcionalidades si tienes uno.** El interruptor no tiene que llegar por mensajería; un sistema de [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) puede cumplir el mismo papel, siempre que sea rápido de cambiar y esté auditado.
- **Prueba ambos caminos.** Pasa los mismos mensajes con el desvío encendido y apagado en las pruebas y compara la salida en el destino.

## Usos conocidos

- Apache Camel incluye Detour en System Management dentro de su catálogo de patrones de integración empresarial soportados. En una ruta de Camel puedes construir uno a partir de un Choice cuya condición lee una bandera en tiempo de ejecución.
- Las mallas de servicios como Istio enrutan el tráfico HTTP por caminos distintos según la configuración en tiempo de ejecución en lugar de cambios de código, lo que es un análogo de solicitud-respuesta del patrón.
- El libro de Hohpe y Woolf trata Detour en su capítulo de System Management junto con Wire Tap y Control Bus.

## Patrones relacionados

- [Bus de control](../bus-de-control/): la forma habitual de activar y desactivar un desvío.
- [Escucha de línea](../escucha-de-línea/): copia los mensajes para inspeccionarlos sin cambiar el camino; úsala cuando solo necesitas mirar.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): elige un camino a partir del contenido del mensaje; un desvío elige a partir de un estado externo.
- [Enrutador de mensajes](../enrutador-de-mensajes/): el patrón general que un desvío especializa.
- [Tuberías y filtros](../tuberías-y-filtros/): la estructura del camino de desvío.
- [Hoja de ruta](../hoja-de-ruta/): adjunta la lista de pasos a cada mensaje en lugar de cambiar los caminos de forma global.
- [Filtro de mensajes](../filtro-de-mensajes/): un paso común en el camino de desvío, que descarta o desvía los mensajes no deseados.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): un interruptor general en tiempo de ejecución, a menudo una forma práctica de implementar el interruptor del desvío.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 11, «System Management», presenta Detour. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Detour», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/Detour.html>
- Gregor Hohpe y Bobby Woolf, «Control Bus», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe y Bobby Woolf, «Introduction to System Management», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Documentación de Apache Camel, «Enterprise Integration Patterns». <https://camel.apache.org/components/latest/eips/enterprise-integration-patterns.html>
- Pete Hodgson, «Feature Toggles (aka Feature Flags)», martinfowler.com, 2017. <https://martinfowler.com/articles/feature-toggles.html>
