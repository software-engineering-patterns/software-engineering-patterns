---
title: Temporizador de vigilancia
slug: temporizador-de-vigilancia
category: resilience
kind: pattern
summary: Ejecuta una cuenta regresiva que un componente sano debe reiniciar con regularidad; si la cuenta regresiva llega alguna vez a cero, supón que el componente está colgado y toma una acción correctiva, como reiniciarlo.
aliases:
  - Perro guardián
  - Temporizador de operación correcta del ordenador
  - Interruptor de hombre muerto
  - Watchdog Timer
  - Watchdog
  - Computer Operating Properly Timer
  - Dead Man's Switch
tags:
  - fault-tolerance
  - embedded-systems
  - liveness
  - self-healing
related:
  - árbol-de-supervisores
  - latido
  - tiempo-de-espera
  - monitorización-de-extremos-de-salud
  - déjalo-fallar
  - falla-rápido
  - estado-estable
---
# Temporizador de vigilancia

## Resumen

Un temporizador de vigilancia es una cuenta regresiva que el componente que protege debe seguir reiniciando («patear» o «acariciar») como prueba de que sigue avanzando. Si el componente se cuelga, entra en un interbloqueo o gira en un bucle, las patadas se detienen, el temporizador expira y el vigilante toma una acción correctiva fija, normalmente un reinicio. Detecta los fallos que nunca producen un error: aquellos en los que todo simplemente se detiene.

## También conocido como

Perro guardián (watchdog); temporizador COP (computer operating properly, operación correcta del ordenador) en algunos microcontroladores; interruptor de hombre muerto (dead man's switch), por analogía con el control ferroviario que detiene un tren cuando quien lo conduce lo suelta.

## Intención

Detectar que un componente dejó de avanzar, sin depender de que ese componente note su propia falla, y forzarlo de forma automática a volver a un estado conocido.

## Problema

Una integración de almacén ejecuta un worker de Node.js que toma los pedidos pagados de una base de datos y los exporta, en lotes, al sistema de almacén de un tercero. Funciona durante semanas. Luego, un sábado, la API del almacén acepta una conexión TCP y nunca responde, y el cliente HTTP en uso no tiene un tiempo de espera de lectura. El `await` del worker nunca se resuelve. No hay excepción, no hay caída, no hay línea de registro. El proceso está activo, su memoria está plana, su CPU está inactiva, y un gestor de procesos que reinicia los procesos caídos no ve nada malo. Los pedidos dejan de enviarse hasta que un cliente se queja el lunes.

La misma forma aparece en todas partes. Un bucle de firmware de un [sistema embebido](https://en.wikipedia.org/wiki/Embedded_system) se topa con un [interbloqueo](https://en.wikipedia.org/wiki/Deadlock) entre dos interrupciones. Un consumidor se bloquea en un cerrojo que retiene un hilo que murió. Un bucle cerrado sobre un registro malformado nunca termina. En cada caso, el componente no puede notificar su propio fallo, porque notificarlo requeriría justo el avance que perdió. Algo fuera del camino de código atascado tiene que notar el silencio.

## Contexto y fuerzas

- **Los cuelgues son silenciosos.** Las caídas producen códigos de salida y stack traces; los cuelgues no producen nada. La supervisión basada en las terminaciones no puede verlos.
- **Un componente atascado no puede diagnosticarse a sí mismo.** Cualquier revisión que se ejecute en el mismo hilo, bucle o cerrojo que el código atascado también está atascada.
- **La recuperación debe ser incondicional.** Si el sistema está en un estado desconocido, la acción más segura normalmente es reiniciarlo a uno conocido, no una reparación ingeniosa.
- **Los tiempos de espera no están en todos lados.** Deberías poner un [Tiempo de espera](../tiempo-de-espera/) en cada llamada remota, pero se te pasará uno, y una biblioteca ocultará otro. El vigilante es la red de seguridad bajo la red de seguridad.
- **Las expiraciones falsas son costosas.** Reiniciar un componente sano que solo estaba lento descarta trabajo y puede causar sus propias interrupciones.
- **El vigilante debe ser más fiable que lo que vigila.** Un vigilante con lógica compleja es una cosa más que puede fallar.

## Solución

Pon un temporizador fuera del camino de código protegido, dale un tiempo de espera holgadamente más largo que el ciclo normal del componente y exige que el componente lo reinicie cada vez que complete una unidad de trabajo real. Cuando el temporizador expire, realiza una acción simple y predeterminada.

Los participantes son:

- **Componente vigilado**: el bucle, hilo, proceso o dispositivo que se protege.
- **Patada (o latido)**: la señal que el componente envía para reiniciar el temporizador. La regla de diseño crucial es que la patada debe ser evidencia de *avance*. Patea después de que se complete un lote, no desde un temporizador independiente en segundo plano, que seguiría pateando alegremente mientras el bucle principal está en un interbloqueo.
- **Vigilante**: la cuenta regresiva y su tiempo de espera. Se ejecuta en algún lugar al que el fallo del componente no puede llegar: un circuito de hardware separado, un proceso padre, el sistema init o un orquestador.
- **Acción de expiración**: lo que pasa ante el tiempo de espera. En hardware es un reinicio del procesador. En software normalmente es matar y reiniciar el proceso, a veces después de capturar diagnósticos como un core dump o un volcado de hilos.

El patrón es tonto a propósito. No pregunta *por qué* se detuvo el componente. Solo sabe que se detuvo, y que un reinicio es el camino más barato de vuelta a un estado conocido, que es el mismo razonamiento detrás de [Déjalo fallar](../déjalo-fallar/).

Compáralo con sus vecinos. Un [Tiempo de espera](../tiempo-de-espera/) acota una operación desde dentro. Un [Latido](../latido/) permite que los pares en un sistema distribuido detecten que un nodo ya no está, para que puedan enrutar a su alrededor. Un vigilante detecta la falta de avance en un componente que posee y reinicia ese componente. Un [Árbol de supervisores](../árbol-de-supervisores/) reinicia los componentes que terminan; un vigilante convierte un cuelgue en una terminación para que el supervisor pueda actuar.

## Estructura

```mermaid
sequenceDiagram
    participant W as Watched component
    participant D as Watchdog
    participant A as Expiry action
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    Note over W: hangs on a call with no timeout
    Note over D: 30 s pass with no kick
    D->>A: expire
    A->>W: kill and restart
    W->>D: kick (first batch after restart)
```

El componente patea después de cada unidad de trabajo real. Mientras está sano, la cuenta regresiva nunca llega a cero. Cuando se cuelga, las patadas se detienen y, después del tiempo de espera, el vigilante invoca la acción de expiración, que reinicia el componente desde cero. El vigilante no necesita entender la lógica del componente en absoluto.

## Ejemplo

El vigilante tiene que vivir fuera del bucle de eventos que protege: un temporizador en un bucle de eventos de Node.js bloqueado nunca se dispara, y un temporizador en un bucle de eventos que solo está esperando una promesa colgada necesitaría la cooperación del código colgado para hacer algo útil. Aquí el proceso padre es el vigilante, y el exportador se ejecuta como un hijo bifurcado que envía una patada por el canal IPC después de cada lote completado.

```typescript
import { fork } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export interface WatchdogOptions {
  name: string;
  timeoutMs: number;
  onExpire: (silentForMs: number) => void;
  now?: () => number;
}

export class WatchdogTimer {
  private timer: NodeJS.Timeout | undefined;
  private lastKickAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: WatchdogOptions) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.kick();
  }

  kick(): void {
    this.lastKickAt = this.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.expire(), this.options.timeoutMs);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private expire(): void {
    this.timer = undefined;
    this.options.onExpire(this.now() - this.lastKickAt);
  }
}

interface KickMessage {
  type: "kick";
  exported: number;
}

function isKick(message: unknown): message is KickMessage {
  return typeof message === "object" && message !== null && (message as { type?: unknown }).type === "kick";
}
```

El padre bifurca el worker, monta el vigilante una vez que el hijo está en ejecución y mata al hijo con `SIGKILL` cuando el vigilante expira. Un proceso colgado puede ignorar `SIGTERM`, así que la acción de expiración no pide las cosas con amabilidad. El manejador de terminación reinicia el worker con un retraso creciente y se rinde después de expiraciones repetidas, para que una dependencia rota de forma permanente produzca una alerta en lugar de un bucle de reinicios sin fin.

```typescript
const WORKER = new URL("./order-export-worker.js", import.meta.url);
const MAX_EXPIRIES_PER_HOUR = 5;
const expiries: number[] = [];

function runExporter(restartDelayMs = 1_000): void {
  const child = fork(WORKER);
  let expired = false;

  const watchdog = new WatchdogTimer({
    name: "order-exporter",
    timeoutMs: 30_000, // normal batch takes 1 to 5 s
    onExpire: (silentForMs) => {
      expired = true;
      console.error(`order-exporter silent for ${silentForMs} ms; killing pid ${child.pid}`);
      child.kill("SIGKILL");
    },
  });

  child.once("spawn", () => watchdog.start());
  child.on("message", (message: unknown) => {
    if (isKick(message)) watchdog.kick();
  });

  child.once("exit", async (code, signal) => {
    watchdog.stop();
    const now = Date.now();
    if (expired) expiries.push(now);
    while (expiries.length > 0 && now - expiries[0]! > 3_600_000) expiries.shift();

    if (expiries.length >= MAX_EXPIRIES_PER_HOUR) {
      console.error("order-exporter keeps hanging; giving up and exiting for the platform to handle");
      process.exit(1);
    }
    console.warn(`order-exporter exited (code ${code}, signal ${signal}); restarting in ${restartDelayMs} ms`);
    await sleep(restartDelayMs);
    runExporter(Math.min(restartDelayMs * 2, 60_000));
  });
}

runExporter();
```

El worker patea solo después de que un lote se exporta de forma durable. Un sondeo inactivo que no encontró nada también cuenta como avance, porque el bucle completó una vuelta completa.

```typescript
interface PaidOrder {
  id: string;
  sku: string;
  quantity: number;
}

declare function claimNextBatch(limit: number): Promise<PaidOrder[]>;
declare function exportToWarehouse(orders: PaidOrder[]): Promise<void>;
declare function markExported(orderIds: string[]): Promise<void>;

async function exporterMain(): Promise<never> {
  for (;;) {
    const batch = await claimNextBatch(100);
    if (batch.length > 0) {
      await exportToWarehouse(batch);
      await markExported(batch.map((order) => order.id));
    }
    // Kick only after a full cycle of real work.
    process.send?.({ type: "kick", exported: batch.length } satisfies KickMessage);
    if (batch.length === 0) await sleep(2_000);
  }
}
```

Si `exportToWarehouse` se cuelga para siempre, no llega ninguna patada y, 30 segundos después, el padre mata al hijo e inicia uno nuevo. Si lanza una excepción, el hijo se cae, y el mismo manejador de terminación lo reinicia. Un solo mecanismo cubre ambos modos de fallo.

## Cuándo usarlo

- Un componente puede colgarse sin caerse: E/S bloqueante, cerrojos, bibliotecas de terceros, bucles de firmware, consumidores de larga duración.
- Reiniciar el componente lo vuelve a un buen estado, y el trabajo en vuelo es seguro de rehacer (trabajos reclamados, operaciones [idempotentes](https://en.wikipedia.org/wiki/Idempotence)).
- Nadie está vigilando en tiempo real: dispositivos desatendidos, sistemas por lotes nocturnos, instalaciones remotas.
- Ya supervisas las terminaciones, y necesitas la mitad que falta: convertir los atascos silenciosos en terminaciones que el supervisor pueda ver.
- Te ejecutas en una plataforma que ofrece un vigilante barato: `WatchdogSec=` de systemd, las sondas de vida de Kubernetes, un vigilante de hardware en la placa.

## Cuándo no usarlo

- El trabajo tiene una duración legítimamente sin límite o muy variable (un informe grande, una migración) y no puedes definir una señal de avance razonable dentro de él. Reiniciarlo solo desperdiciará horas de trabajo.
- Reiniciar no es seguro: el componente tiene efectos secundarios no idempotentes y aplicados a medias que un reinicio duplicaría o corrompería.
- Necesitas arreglar una llamada lenta específica. Pon un [Tiempo de espera](../tiempo-de-espera/) en esa llamada; el vigilante es un respaldo, no un sustituto.
- Quieres saber si un par remoto está vivo para enrutar a su alrededor. Eso es un [Latido](../latido/) y la detección de fallos, no un vigilante.
- El cuelgue es determinista (el mismo registro siempre dispara un bucle infinito). Un vigilante reiniciará hacia el mismo cuelgue para siempre; pon en cuarentena la entrada en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Detecta cuelgues silenciosos que ninguna excepción ni código de salida revela | Una patada mal ubicada (desde un temporizador en segundo plano) oculta justo los cuelgues que debería detectar |
| La recuperación es automática y no depende del componente que falló | Los tiempos de espera demasiado cortos matan trabajo sano pero lento; los demasiado largos dejan las interrupciones en curso |
| Mecanismo muy simple, fácil de razonar y de confiar | Los reinicios pierden el estado en memoria y el trabajo en vuelo |
| Cubre cuelgues por cualquier causa, incluidas las que no anticipaste | Las expiraciones repetidas pueden enmascarar un error real a menos que las cuentes y alertes sobre ellas |
| Disponible en cada capa: hardware, sistema init, orquestador, proceso padre | Añade una frontera de proceso o una dependencia externa para hacer independiente al vigilante |

La tensión central está entre la velocidad de detección y los falsos positivos. El tiempo de espera debe ser más largo que el ciclo normal más lento, con margen para las pausas de recolección de basura y los picos de carga, y aun así lo bastante corto para que un cuelgue real no se prolongue. Mide la distribución de los tiempos de ciclo, fija el tiempo de espera en un múltiplo generoso de un percentil alto, y haz los ciclos más cortos y uniformes (lotes más pequeños, tiempos de espera por llamada) para que se amplíe la brecha entre «lento» y «atascado».

## Notas de implementación

- **Patea desde el camino crítico.** La patada debe estar después del trabajo del que da fe. Si varios bucles deben estar todos sanos, haz que cada uno informe de su avance y patea solo cuando todos hayan informado desde la última patada.
- **La independencia lo es todo.** El vigilante no puede compartir el dominio de fallo del componente. En Node.js, un temporizador en el mismo proceso no puede detectar un bucle de eventos bloqueado; usa un proceso padre, un worker thread o la plataforma.
- **Vigilantes con ventana.** Algunos vigilantes de hardware también rechazan las patadas que llegan *demasiado pronto*, lo que detecta un bucle desbocado que patea constantemente. Puedes aplicar la misma idea en software revisando un intervalo mínimo.
- **Captura evidencia antes de matar.** Si puedes, pide una instantánea del heap, un volcado de hilos o un core dump al expirar, para que el cuelgue pueda diagnosticarse después.
- **Cuenta las expiraciones.** Una expiración es una señal de incidente. Emite una métrica, y escala (termina, llama a alguien) cuando las expiraciones se repitan, como un [Árbol de supervisores](../árbol-de-supervisores/) usa la intensidad de reinicio.
- **La preparación no es la vida.** En Kubernetes, una sonda de vida es un vigilante y reinicia el contenedor; una sonda de preparación solo lo quita del balanceo de carga. No hagas que una sonda de vida dependa de servicios posteriores, o una interrupción de la base de datos reiniciará cada pod. Consulta [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/).
- **Prueba colgando.** Inyecta un fallo que espere una promesa que nunca se resuelve, y verifica que el vigilante se dispare, el proceso se reinicie y el trabajo reclamado se reintente.

## Usos conocidos

- Los temporizadores de vigilancia de hardware en los microcontroladores y en los controladores de gestión de la placa base de los servidores, que reinician el procesador si el firmware deja de patearlos.
- La API de vigilancia del kernel de Linux (`/dev/watchdog`), que reinicia la máquina cuando el daemon en el espacio de usuario deja de escribir en el dispositivo.
- La configuración de servicio `WatchdogSec=` de systemd: el servicio debe enviar `WATCHDOG=1` mediante `sd_notify` dentro del intervalo, o systemd lo trata como fallido y aplica su política de reinicio.
- Las sondas de vida de Kubernetes, que reinician los contenedores que dejan de responder.
- El módulo `heart` de Erlang, que supervisa el entorno de ejecución de Erlang desde un programa de puerto externo y lo reinicia cuando se detienen los latidos.
- El módulo de aterrizaje Mars Pathfinder de la NASA en 1997, donde una inversión de prioridades hizo que una tarea no cumpliera su plazo y una revisión al estilo de un vigilante disparó reinicios repetidos del sistema; los ingenieros lo diagnosticaron desde la Tierra y lo parchearon.

## Patrones relacionados

- [Árbol de supervisores](../árbol-de-supervisores/): reinicia los componentes que terminan; el vigilante convierte los cuelgues en terminaciones que puede ver.
- [Latido](../latido/): señales de vida entre pares en un sistema distribuido, usadas para detectar fallos y disparar la conmutación por error, no para reiniciar al emisor.
- [Tiempo de espera](../tiempo-de-espera/): acota una operación desde dentro; el vigilante es el respaldo externo cuando falta un tiempo de espera.
- [Monitorización de extremos de salud](../monitorización-de-extremos-de-salud/): expone la salud para revisiones externas, a menudo consumida por una sonda de vida parecida a un vigilante.
- [Déjalo fallar](../déjalo-fallar/): comparte la idea de que reiniciar a un estado conocido es mejor que reparar uno desconocido.
- [Falla rápido](../falla-rápido/): un componente que falla rápido rara vez necesita un vigilante; uno que puede colgarse siempre lo necesita.
- [Estado estable](../estado-estable/): mantiene un sistema en ejecución sin atención, lo que los vigilantes hacen práctico.

## Referencias y lecturas adicionales

- Wikipedia, «Watchdog timer». <https://en.wikipedia.org/wiki/Watchdog_timer>
- Jack Ganssle, «Great Watchdog Timers For Embedded Systems», The Ganssle Group. Una guía práctica para diseñar vigilantes que de verdad detecten los fallos.
- Documentación del kernel de Linux, «The Linux Watchdog driver API». <https://docs.kernel.org/watchdog/watchdog-api.html>
- Documentación de systemd, `systemd.service` (consulta `WatchdogSec=`). <https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html>
- Documentación de systemd, `sd_notify`. <https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html>
- Documentación de Kubernetes, «Configure Liveness, Readiness and Startup Probes». <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Documentación de Erlang/OTP, `heart`. <https://www.erlang.org/doc/apps/kernel/heart.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2.ª edición, Pragmatic Bookshelf, 2018. Cubre los hilos bloqueados y los patrones de estabilidad que los contienen. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
