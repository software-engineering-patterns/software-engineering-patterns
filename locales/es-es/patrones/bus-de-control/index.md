---
title: Bus de control
slug: bus-de-control
category: enterprise-integration
kind: pattern
summary: Gestiona un sistema de mensajería distribuido enviando comandos y reuniendo estatus por canales de control dedicados que corren junto al flujo de mensajes de la aplicación.
aliases:
  - Bus de gestión
  - Canal de control
  - Control Bus
  - Management bus
  - Control channel
tags:
  - messaging
  - system-management
  - operations
  - integration
related:
  - bus-de-mensajes
  - desvío
  - escucha-de-línea
  - mensaje-de-prueba
  - monitorización-de-extremos-de-salud
  - métricas-de-aplicación
  - interruptor-de-funcionalidades
  - purgador-de-canales
---
# Bus de control

## Resumen

Un bus de control es un conjunto de canales de mensajería reservados para gestionar el propio sistema de integración. Cada componente escucha en él comandos como «pausa», «reanuda» o «cambia esta configuración», y publica en él latidos, estadísticas y errores. Quienes operan y las herramientas gestionan decenas de componentes distribuidos mediante una sola familia de canales, usando la misma infraestructura de mensajería por la que ya viajan los datos de negocio, pero separada de ella.

## También conocido como

Bus de gestión (management bus) o canal de control (control channel). Muchos equipos construyen lo mismo bajo la etiqueta «plano de control», tomando prestada la idea de redes de un [plano de control](https://en.wikipedia.org/wiki/Control_plane) distinto del plano de datos.

## Intención

Administrar, supervisar y reconfigurar de forma remota y uniforme los componentes de una solución de mensajería distribuida, sin mezclar el tráfico de gestión con los canales de datos de la aplicación.

## Problema

Tu flujo de preparación de pedidos abarca doce componentes en tres centros de datos: enrutadores, traductores, enriquecedores y adaptadores hacia un sistema de almacén y la API de una paquetería. En el Black Friday, la API de la paquetería empieza a devolver errores. Necesitas pausar el adaptador de la paquetería para que los mensajes se encolen en lugar de fallar, revisar cuántos mensajes procesó cada enrutador en el último minuto y activar el logging detallado en un traductor. Algunos componentes se ejecutan en máquinas virtuales, otros en contenedores, y uno es un producto de un proveedor.

Sin un canal de gestión compartido, cada una de esas tareas implica una herramienta distinta: entrar por SSH a un host, volver a desplegar con una nueva variable de entorno, abrir la consola de un proveedor, hacer grep en los logs de varias máquinas. Algunos componentes no pueden alcanzarse en absoluto desde la red de operaciones, porque solo el puerto del broker está abierto entre los centros de datos. Puedes ver que algo anda mal, pero no puedes actuar sobre el sistema como un todo.

Los componentes ya comparten una cosa: el sistema de mensajería. Cada uno de ellos ya puede enviar y recibir mensajes a través de todas las redes involucradas.

## Contexto y fuerzas

- **Los componentes están dispersos.** Se ejecutan en hosts, redes y plataformas distintos, a menudo detrás de firewalls que solo permiten el tráfico del broker.
- **Quienes operan necesitan una interfaz uniforme.** Aprender una sola forma de pausar, inspeccionar y reconfigurar es mucho mejor que aprender doce.
- **El tráfico de gestión no debe interferir con el tráfico de negocio.** Un rezago de pedidos no debe retrasar un comando de «pausa», y una avalancha de latidos no debe hacer más lentos los pedidos.
- **El control es poderoso y peligroso.** Quien pueda enviar «purga» o «reenruta» puede hacer un daño real, así que el acceso debe controlarse de forma estricta.
- **El estatus debe fluir de forma continua.** La salud, el rendimiento y los recuentos de errores solo sirven si siguen llegando.
- **Los componentes deberían seguir siendo simples.** Cada uno no debería necesitar su propio servidor web de gestión, su pila de autenticación y su API de configuración.

## Solución

Crea canales de control dedicados que usen la misma infraestructura de mensajería que la aplicación, y conecta cada componente a ellos además de a sus canales de datos. Así, cada componente se ubica en dos subsistemas de mensajería: el flujo de mensajes de la aplicación y el bus de control.

El tráfico típico del bus cae en unos cuantos grupos:

- **Configuración**: comandos que cambian parámetros en tiempo de ejecución, como una tabla de enrutamiento, un tamaño de lote o un nivel de logging. Un [Desvío](../desvío/) se activa y desactiva de esta forma.
- **Ciclo de vida**: iniciar, detener, pausar, reanudar, vaciar.
- **Latido**: mensajes periódicos de «estoy vivo» para que un monitor pueda detectar los fallos silenciosos.
- **Mensajes de prueba**: mensajes sintéticos inyectados en el flujo de datos y verificados, como se describe en [Mensaje de prueba](../mensaje-de-prueba/).
- **Excepciones**: informes de errores que un componente gestionó o no pudo gestionar.
- **Estadísticas**: recuentos, latencias, profundidades de cola, publicados periódicamente o a petición.
- **Consola en vivo**: una herramienta de operación que envía comandos y muestra el estatus de todo el sistema.

Los participantes son:

- **Componente gestionado**: cualquier extremo, enrutador, traductor o adaptador que expone una pequeña interfaz de gestión.
- **Agente de control**: código dentro del componente o junto a él que escucha el canal de comandos, autentica y ejecuta los comandos, y publica el estatus.
- **Canal de comandos**: lleva las instrucciones a los componentes, a menudo un canal por componente o un [Canal de publicación-suscripción](../canal-de-publicación-suscripción/) con direccionamiento.
- **Canal de estatus**: lleva los latidos, las estadísticas y las excepciones de los componentes a los monitores.
- **Consola de gestión**: la herramienta o la automatización que emite comandos y añade el estatus.

## Estructura

```mermaid
flowchart TB
    subgraph Data["Application message flow"]
        IN[(orders.in)] --> R[Order router] --> T[Translator] --> A[Carrier adapter] --> OUT[(carrier.out)]
    end
    subgraph Control["Control Bus"]
        CMD[(control.commands)]
        STAT[(control.status)]
    end
    CON[Management console] --> CMD
    CMD -.-> R
    CMD -.-> T
    CMD -.-> A
    R -.-> STAT
    T -.-> STAT
    A -.-> STAT
    STAT --> CON
```

El camino sólido es el flujo de negocio. Las líneas punteadas son el bus de control. La consola publica comandos en `control.commands`; el agente de control de cada componente toma los comandos dirigidos a él, los ejecuta y publica un resultado en `control.status`. Los componentes también publican ahí latidos y estadísticas con un temporizador. Como los canales de control están separados, una cola de 50 000 pedidos no retrasa un comando de pausa.

## Ejemplo

Este agente de control en TypeScript se conecta a cualquier componente que implemente una pequeña interfaz `Manageable`. Acepta comandos firmados de una lista de operadores permitidos, los ejecuta e informa de los resultados y los latidos.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

interface Bus {
  subscribe(channel: string, handler: (body: string) => Promise<void>): void;
  publish(channel: string, body: string): Promise<void>;
}

interface Manageable {
  readonly name: string;
  pause(): Promise<void>;
  resume(): Promise<void>;
  configure(settings: Record<string, string | number | boolean>): Promise<void>;
  stats(): { processed: number; failed: number; paused: boolean; backlog: number };
}

type ControlCommand =
  | { kind: "pause" }
  | { kind: "resume" }
  | { kind: "configure"; settings: Record<string, string | number | boolean> }
  | { kind: "report-stats" };

interface Envelope {
  commandId: string;
  target: string;      // component name, or "*" for all
  issuedBy: string;
  issuedAt: string;
  command: ControlCommand;
  signature: string;   // HMAC over the other fields
}

export class ControlAgent {
  private timer?: ReturnType<typeof setInterval>;

  constructor(
    private readonly bus: Bus,
    private readonly component: Manageable,
    private readonly secret: Buffer,
    private readonly allowedOperators: ReadonlySet<string>,
    private readonly maxAgeMs = 60_000,
  ) {}

  start(): void {
    this.bus.subscribe("control.commands", (body) => this.onCommand(body));
    this.timer = setInterval(() => void this.emit("heartbeat", this.component.stats()), 15_000);
  }

  stop(): void {
    clearInterval(this.timer);
  }

  private async onCommand(body: string): Promise<void> {
    const envelope = JSON.parse(body) as Envelope;
    if (envelope.target !== this.component.name && envelope.target !== "*") return;

    const rejection = this.validate(envelope);
    if (rejection) {
      await this.emit("command-rejected", { commandId: envelope.commandId, reason: rejection });
      return;
    }

    try {
      const { command } = envelope;
      switch (command.kind) {
        case "pause": await this.component.pause(); break;
        case "resume": await this.component.resume(); break;
        case "configure": await this.component.configure(command.settings); break;
        case "report-stats": break;
      }
      await this.emit("command-completed", { commandId: envelope.commandId, stats: this.component.stats() });
    } catch (error) {
      await this.emit("command-failed", { commandId: envelope.commandId, error: String(error) });
    }
  }

  private validate(e: Envelope): string | undefined {
    if (!this.allowedOperators.has(e.issuedBy)) return "operator not allowed";
    if (Date.now() - Date.parse(e.issuedAt) > this.maxAgeMs) return "command expired";
    const { signature, ...unsigned } = e;
    const expected = createHmac("sha256", this.secret).update(JSON.stringify(unsigned)).digest();
    const given = Buffer.from(signature, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) return "bad signature";
    return undefined;
  }

  private emit(kind: string, data: Record<string, unknown> | object): Promise<void> {
    return this.bus.publish(
      "control.status",
      JSON.stringify({ component: this.component.name, kind, at: new Date().toISOString(), data }),
    );
  }
}
```

Usándolo con el adaptador de la paquetería, y pausando ese adaptador desde un script de operaciones:

```typescript
declare const bus: Bus;
declare const carrierAdapter: Manageable; // name: "carrier-adapter"
declare const controlSecret: Buffer;

new ControlAgent(bus, carrierAdapter, controlSecret, new Set(["oncall@ops", "release-bot"])).start();

async function sendCommand(target: string, command: ControlCommand, operator: string): Promise<string> {
  const unsigned = {
    commandId: crypto.randomUUID(),
    target,
    issuedBy: operator,
    issuedAt: new Date().toISOString(),
    command,
  };
  const signature = createHmac("sha256", controlSecret).update(JSON.stringify(unsigned)).digest("hex");
  await bus.publish("control.commands", JSON.stringify({ ...unsigned, signature }));
  return unsigned.commandId; // watch control.status for this ID
}

await sendCommand("carrier-adapter", { kind: "pause" }, "oncall@ops");
```

Cuando el adaptador se pausa, deja de extraer de su cola de entrada, así que los pedidos se acumulan de forma segura en el broker. Cuando la paquetería se recupera, un comando `resume` vacía el rezago. El ID del comando le permite a la consola relacionar cada informe `command-completed` con la solicitud que lo causó. Observa que la firma se calcula sobre los campos del sobre en un orden fijo, lo que funciona porque ambos lados construyen el objeto de la misma forma; una versión de producción usaría una serialización canónica o un formato de token estándar.

## Cuándo usarlo

- Tu solución de integración abarca muchos componentes en distintos hosts o redes, y el broker es lo único que todos pueden alcanzar.
- Quienes operan necesitan pausar, reanudar, reconfigurar o inspeccionar componentes en tiempo de ejecución sin volver a desplegar.
- Quieres activar y desactivar de forma remota patrones de diagnóstico como un [Desvío](../desvío/) o una [Escucha de línea](../escucha-de-línea/).
- Necesitas latidos y estadísticas de componentes que no exponen extremos HTTP.
- Ejecutas supervisión activa con mensajes del patrón [Mensaje de prueba](../mensaje-de-prueba/) y necesitas un canal donde informar de los resultados.

## Cuándo no usarlo

- Todos tus componentes ya se ejecutan en una plataforma con una API de gestión, como Kubernetes o un servicio de integración gestionado. Usa el plano de control de esa plataforma en lugar de construir uno paralelo.
- Solo necesitas revisiones de salud y métricas. El [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/) basado en extracción y las [Métricas de aplicación](../métricas-de-aplicación/) estándar son más simples y las herramientas las soportan mejor.
- Los cambios de configuración son raros y pueden esperar a un despliegue. Un servicio de [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) o un nuevo despliegue son más fáciles de auditar.
- No puedes asegurar adecuadamente los canales de control. Un bus de control sin autenticación es un botón remoto de «apaga todo» para cualquiera con acceso al broker.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Una sola forma uniforme de gestionar componentes heterogéneos y distribuidos | Cada componente necesita un agente de control, que es código extra que construir y probar |
| Funciona donde sea que llegue el broker, incluso a través de firewalls | El bus es un objetivo de alto valor; necesita autenticación y auditoría fuertes |
| Mantiene el tráfico de gestión fuera de los canales de negocio | Si el broker en sí está caído, pierdes tanto los datos como el control |
| Asíncrono: los comandos y el estatus sobreviven a desconexiones breves | Los comandos asíncronos complican la confirmación; debes correlacionar los resultados |
| Hogar natural para los latidos, las estadísticas y los resultados de pruebas | Se solapa con los planos de control de las plataformas modernas y las pilas de observabilidad |

La tensión central está entre el alcance y la independencia. Montarse sobre la infraestructura de mensajería existente le da gratis al bus de control alcance a cada componente, pero también significa que el sistema de gestión comparte destino con lo que gestiona. Cuando el broker está sobrecargado, los canales de control pueden ir lentos justo cuando los necesitas. Mitígalo con colas separadas o un host virtual separado, prioridad para los mensajes de control donde el broker lo admita, y un camino alternativo (una API de la plataforma o acceso directo) para el caso en que el problema sea el propio broker.

## Notas de implementación

- **Separa, no solo etiquetes.** Usa canales distintos o un host virtual distinto para el tráfico de control, para que los rezagos y las cuotas de los canales de datos no lo afecten.
- **Haz los comandos idempotentes y con expiración.** Una «pausa» retrasada que llega después de un «reanuda» puede ser peor que ningún comando. Incluye una hora de emisión, rechaza los comandos obsoletos y dale a cada comando un ID para que los reintentos sean inofensivos.
- **Autentica, autoriza, audita.** Firma o autentica los comandos, restringe quién puede emitir qué tipos y registra cada comando y su resultado en un almacén durable.
- **Prefiere extracción más empuje para el estatus.** Los latidos periódicos detectan las muertes silenciosas; los comandos `report-stats` a petición dan números frescos cuando alguien que opera los pide.
- **Vigila los latidos ausentes.** El monitor debe alertar sobre un componente que deja de informar, no solo sobre los informes de fallo.
- **Conéctalo con las herramientas modernas.** Publica las estadísticas del canal de estatus en tu sistema de métricas en lugar de construir paneles desde cero.

## Usos conocidos

- Spring Integration ofrece un extremo Control Bus que acepta mensajes de comando para invocar operaciones de gestión sobre beans, como iniciar y detener extremos, y se integra con [Java Management Extensions](https://en.wikipedia.org/wiki/Java_Management_Extensions) (JMX).
- El componente Control Bus de Apache Camel permite que los mensajes inicien, detengan, suspendan y reanuden rutas, y consulten el estatus y las estadísticas de las rutas.
- El libro de Hohpe y Woolf ilustra el patrón instrumentando su ejemplo Loan Broker con una consola de gestión.

## Patrones relacionados

- [Bus de mensajes](../bus-de-mensajes/): la infraestructura compartida para los datos de la aplicación; el bus de control es un bus paralelo para la gestión.
- [Desvío](../desvío/): un enrutador cuyo camino se cambia mediante el bus de control.
- [Escucha de línea](../escucha-de-línea/): a menudo se activa o desactiva mediante comandos de control.
- [Mensaje de prueba](../mensaje-de-prueba/): tráfico sintético cuyos resultados se notifican en el bus de control.
- [Purgador de canales](../purgador-de-canales/): una operación de gestión que comúnmente se dispara mediante el bus.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): la forma basada en extracción y orientada a HTTP de observar la salud.
- [Métricas de aplicación](../métricas-de-aplicación/): a donde normalmente termina el estatus del bus.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): configuración en tiempo de ejecución del comportamiento de la aplicación en lugar de los componentes de integración.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 11, «System Management», presenta Control Bus. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe y Bobby Woolf, «Control Bus», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Gregor Hohpe y Bobby Woolf, «Introduction to System Management», enterpriseintegrationpatterns.com. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/SystemManagementIntro.html>
- Documentación de referencia de Spring Integration, «Control Bus». <https://docs.spring.io/spring-integration/reference/control-bus.html>
- Documentación de referencia de Spring Integration, «JMX Support». <https://docs.spring.io/spring-integration/reference/jmx.html>
- Documentación de Apache Camel, componente «Control Bus». <https://camel.apache.org/components/latest/controlbus-component.html>
- Wikipedia, «Control plane». <https://en.wikipedia.org/wiki/Control_plane>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Cubre los planos de control y los controles operativos para los sistemas en producción. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
