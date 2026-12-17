---
title: Configurador de componentes
slug: configurador-de-componentes
category: object-oriented-design
kind: pattern
summary: Permite que una aplicación enlace, inicialice, suspenda, reanude y desenlace implementaciones de componentes en tiempo de ejecución, guiada por la configuración, sin detener ni reconstruir la aplicación.
aliases:
  - Configurador de servicios
  - Component Configurator
  - Service Configurator
tags:
  - posa
  - dynamic-loading
  - runtime-reconfiguration
  - lifecycle
related:
  - plugin
  - arquitectura-de-microkernel
  - interfaz-de-extensión
  - interruptor-de-funcionalidades
  - registro
  - inyección-de-dependencias
  - estrategia
---
# Configurador de componentes

## Resumen

El Configurador de componentes le da a cada pieza reemplazable de una aplicación una interfaz de ciclo de vida uniforme (inicializar, finalizar, suspender, reanudar, reportar) y pone a un configurador a cargo de cargar, iniciar, detener y descargar esas piezas en tiempo de ejecución según un script de configuración. Quienes operan pueden agregar un manejador de protocolo nuevo, intercambiar un motor de precios o pausar una integración que se porta mal mientras el proceso sigue atendiendo tráfico. Trata del ciclo de vida de los componentes en ejecución, que es lo que lo distingue de los patrones que solo eligen una implementación una vez al arrancar.

## También conocido como

Configurador de servicios (Service Configurator), el nombre que se usa en artículos anteriores de Douglas Schmidt y en el framework `ACE_Service_Config` del toolkit ACE.

## Intención

Permitir que una aplicación enlace y desenlace sus implementaciones de componentes en tiempo de ejecución sin tener que modificar, recompilar ni volver a enlazar de forma estática la aplicación, y permitir que los componentes se reconfiguren en procesos distintos sin apagar ni reiniciar los procesos en ejecución. Esto parafrasea la intención declarada en *Pattern-Oriented Software Architecture, Volume 2* (POSA2).

## Problema

Imagina una pasarela de notificaciones que envía confirmaciones de pedidos, actualizaciones de envío y restablecimientos de contraseña para una plataforma de venta al menudeo. Habla con un proveedor de correo, con un agregador de SMS (Short Message Service) y con un servicio de notificaciones push móviles. La pasarela se ejecuta como un proceso de larga vida que mantiene miles de conexiones abiertas y una cola en memoria de mensajes que esperan reintentarse.

El agregador de SMS anuncia una nueva versión de su API, y el negocio quiere agregar un segundo agregador para un mercado nuevo. Con el diseño actual, los canales se importan y se construyen en `main.ts`. Cada cambio significa una edición de código, una compilación, un despliegue y un reinicio. El reinicio tira la cola de reintentos en memoria a menos que alguien se acuerde de vaciarla primero, y durante la temporada alta el equipo de operaciones tiene de todos modos un congelamiento de cambios, así que el mercado nuevo se lanza con dos semanas de retraso.

Luego, una noche, el servicio push empieza a devolver errores y su biblioteca cliente fuga memoria mientras reintenta. Operaciones quiere pausar solo el canal push, dejando que el correo y los SMS continúen, y reanudarlo cuando el proveedor se recupere. No hay forma de hacerlo salvo un despliegue con el canal comentado.

El problema de fondo es que la decisión «qué componentes se ejecutan en este proceso, y en qué estado» queda fija en tiempo de compilación, mientras que las personas que necesitan cambiarla trabajan en tiempo de ejecución.

## Contexto y fuerzas

- **Los procesos de larga vida son costosos de reiniciar.** Mantienen conexiones, cachés y trabajo en curso; los reinicios cuestan disponibilidad y a veces datos.
- **Qué componentes se ejecutan, y con qué ajustes, cambia después del despliegue.** Los mercados nuevos, los cambios de proveedor, los incidentes y los experimentos lo exigen.
- **Los componentes deberían desarrollarse y distribuirse de forma independiente.** Un canal nuevo no debería requerir reconstruir la pasarela.
- **Quienes operan necesitan control sin código.** Un archivo de configuración, un comando administrativo o una señal deberían bastar.
- **Los componentes retienen recursos.** Cargar uno debe inicializarlo de forma correcta; descargar uno debe liberar sus conexiones, temporizadores y memoria.
- **La administración uniforme necesita una interfaz uniforme.** El configurador no puede conocer las peculiaridades de cada componente.
- **El dinamismo tiene riesgos.** Los cambios en tiempo de ejecución pueden dejar un proceso en un estado que nadie probó, y la carga dinámica puede introducir código que nunca se revisó en conjunto.

## Solución

Define una interfaz de componente con métodos de ciclo de vida que el configurador pueda llamar sobre cualquier componente. Empaqueta cada componente concreto para que se pueda cargar de forma dinámica (una biblioteca compartida, un módulo de JavaScript, un bundle). Guarda los componentes cargados en un repositorio. Un configurador de componentes lee directivas de configuración, las compara con lo que se está ejecutando y carga, inicializa, suspende, reanuda, finaliza y descarga componentes para que coincidan.

Los participantes son:

- **Componente**: la interfaz uniforme, normalmente `init(args)`, `fini()`, `suspend()`, `resume()` e `info()`.
- **Componentes concretos**: las implementaciones, cada una empaquetada para la carga dinámica y sin saber cómo se cargó.
- **Repositorio de componentes**: lleva la cuenta de los componentes cargados y de su estado para que se puedan encontrar, administrar y reportar.
- **Configurador de componentes**: interpreta las directivas de configuración (carga este módulo con estos argumentos, quita ese otro, suspende aquel) y conduce el ciclo de vida a través del repositorio.
- **Fuente de configuración**: un script o un archivo de directivas, más un disparador para volver a leerlo (una señal, un observador de archivos, un endpoint de administración).

El mecanismo de fondo es la [carga dinámica](https://en.wikipedia.org/wiki/Dynamic_loading): la capacidad de traer código nuevo a un proceso en ejecución e, idealmente, de quitarlo otra vez. El patrón agrega la disciplina de ciclo de vida que hace que la carga dinámica sea lo bastante segura para usarse.

## Estructura

```mermaid
classDiagram
    class Component {
        <<interface>>
        +init(args) Promise
        +fini() Promise
        +suspend() Promise
        +resume() Promise
        +info() string
    }
    class EmailChannel
    class SmsChannel
    class PushChannel
    class ComponentRepository {
        +insert(name, component)
        +remove(name)
        +find(name) Component
        +all()
    }
    class ComponentConfigurator {
        +apply(directives) Promise
        +reload() Promise
    }
    Component <|.. EmailChannel
    Component <|.. SmsChannel
    Component <|.. PushChannel
    ComponentConfigurator --> ComponentRepository : manages
    ComponentRepository o--> Component : holds
    ComponentConfigurator ..> Component : loads dynamically and drives lifecycle
```

Al arrancar y con cada señal de recarga, el configurador lee las directivas, calcula la diferencia con el contenido actual del repositorio y la aplica: importa los módulos nuevos y llama a `init`, llama a `fini` en los que se quitaron y llama a `suspend` o `resume` donde solo cambió el estado. El resto de la aplicación busca los componentes en el repositorio y nunca los importa directamente.

## Ejemplo

La pasarela de notificaciones define un componente de canal con los cinco métodos de ciclo de vida. El archivo de configuración lista qué canales ejecutar, desde qué módulo, con qué argumentos y si cada uno está activo.

```typescript
// component.ts
export interface Component {
  init(args: Record<string, string>): Promise<void>;
  fini(): Promise<void>;
  suspend(): Promise<void>;
  resume(): Promise<void>;
  info(): string;
}

export interface NotificationChannel extends Component {
  send(to: string, subject: string, body: string): Promise<void>;
}

export type ComponentState = "active" | "suspended";

export interface Directive {
  name: string;
  module: string;                  // path or package specifier to import
  args: Record<string, string>;
  state: ComponentState;
}
```

Un componente concreto es un módulo ordinario cuya exportación predeterminada es una fábrica. Es dueño de sus recursos y los libera en `fini`:

```typescript
// channels/sms-aggregator.ts
import type { NotificationChannel } from "../component.js";

export default function create(): NotificationChannel {
  let endpoint = "";
  let apiKey = "";
  let paused = false;
  let controller = new AbortController();

  return {
    async init(args) {
      endpoint = args.endpoint ?? "";
      apiKey = args.apiKey ?? "";
      if (!endpoint || !apiKey) throw new Error("sms-aggregator requires endpoint and apiKey");
    },
    async fini() {
      controller.abort(); // cancel in-flight requests
    },
    async suspend() {
      paused = true;
    },
    async resume() {
      paused = false;
      controller = new AbortController();
    },
    info() {
      return `SMS via ${new URL(endpoint).host}${paused ? " (suspended)" : ""}`;
    },
    async send(to, _subject, body) {
      if (paused) throw new Error("sms channel is suspended");
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" },
        body: JSON.stringify({ to, text: body }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`sms send failed: ${response.status}`);
    },
  };
}
```

El repositorio y el configurador administran cualquier componente a través de la interfaz. El configurador calcula la diferencia entre la configuración deseada y lo que se está ejecutando, así que volver a cargar un archivo sin cambios no hace nada:

```typescript
// configurator.ts
import { readFile } from "node:fs/promises";
import type { Component, ComponentState, Directive } from "./component.js";

interface Entry { component: Component; directive: Directive; state: ComponentState }

export class ComponentRepository<C extends Component = Component> {
  private readonly entries = new Map<string, Entry>();

  find(name: string): C | undefined {
    const entry = this.entries.get(name);
    return entry?.state === "active" ? (entry.component as C) : undefined;
  }
  get(name: string): Entry | undefined { return this.entries.get(name); }
  set(name: string, entry: Entry): void { this.entries.set(name, entry); }
  delete(name: string): void { this.entries.delete(name); }
  names(): string[] { return [...this.entries.keys()]; }
  report(): string[] { return [...this.entries.values()].map((e) => e.component.info()); }
}

export class ComponentConfigurator {
  constructor(private readonly repository: ComponentRepository, private readonly configPath: string) {}

  async reload(): Promise<void> {
    const directives = JSON.parse(await readFile(this.configPath, "utf8")) as Directive[];
    await this.apply(directives);
  }

  async apply(directives: readonly Directive[]): Promise<void> {
    const wanted = new Map(directives.map((d) => [d.name, d]));

    for (const name of this.repository.names()) {
      const current = this.repository.get(name)!;
      const next = wanted.get(name);
      const changed = !next || next.module !== current.directive.module ||
        JSON.stringify(next.args) !== JSON.stringify(current.directive.args);
      if (changed) {
        await current.component.fini();
        this.repository.delete(name);
      }
    }

    for (const directive of directives) {
      const existing = this.repository.get(directive.name);
      if (!existing) {
        const loaded = (await import(directive.module)) as { default: () => Component };
        const component = loaded.default();
        await component.init(directive.args);
        if (directive.state === "suspended") await component.suspend();
        this.repository.set(directive.name, { component, directive, state: directive.state });
      } else if (existing.state !== directive.state) {
        await (directive.state === "suspended" ? existing.component.suspend() : existing.component.resume());
        this.repository.set(directive.name, { ...existing, directive, state: directive.state });
      }
    }
  }
}
```

El cableado: la pasarela vuelve a cargar su configuración con `SIGHUP`, la señal tradicional de Unix para «vuelve a leer tu configuración», y busca los canales por nombre para cada mensaje.

```typescript
// main.ts
import type { NotificationChannel } from "./component.js";
import { ComponentConfigurator, ComponentRepository } from "./configurator.js";

const channels = new ComponentRepository<NotificationChannel>();
const configurator = new ComponentConfigurator(channels, "/etc/notify/components.json");

await configurator.reload();
process.on("SIGHUP", () => {
  configurator.reload()
    .then(() => console.info("reconfigured:", channels.report()))
    .catch((error) => console.error("reconfiguration failed; keeping previous components", error));
});

export async function notify(channelName: string, to: string, subject: string, body: string): Promise<void> {
  const channel = channels.find(channelName);
  if (!channel) throw new Error(`channel ${channelName} is not active`);
  await channel.send(to, subject, body);
}
```

El archivo de configuración son datos simples. Para pausar las notificaciones push durante un incidente del proveedor, quien opera cambia `"state": "active"` a `"suspended"` y envía `SIGHUP`; para agregar un segundo agregador de SMS, agrega una entrada que apunte a un módulo recién instalado.

```json
[
  { "name": "email", "module": "./channels/email-provider.js", "args": { "region": "us-east" }, "state": "active" },
  { "name": "sms", "module": "./channels/sms-aggregator.js", "args": { "endpoint": "https://sms.example.com/v2/messages", "apiKey": "from-secret-store" }, "state": "active" },
  { "name": "push", "module": "./channels/push-service.js", "args": {}, "state": "suspended" }
]
```

Una advertencia honesta: los entornos de ejecución de JavaScript guardan en caché los módulos importados, así que aquí «desenlazar» significa finalizar el componente y soltar las referencias a él. Cargar una versión cambiada del mismo archivo de módulo normalmente requiere un especificador nuevo (por ejemplo, una ruta con versión). Los entornos nativos que usan `dlclose` o los cargadores de clases de OSGi pueden descargar código de verdad; la mayoría de los anfitriones de JavaScript no pueden.

## Cuándo usarlo

- Un proceso de larga vida debe cambiar qué componentes ejecuta, o sus ajustes, sin reiniciarse.
- Quienes operan necesitan pausar y reanudar integraciones individuales durante los incidentes.
- Los componentes se desarrollan, se versionan y se distribuyen por separado de la aplicación anfitriona.
- El mismo binario anfitrión se despliega con configuraciones distintas (sitios, clientes o hardware distintos), y cada uno debería cargar solo lo que necesita.
- Estás construyendo un framework de servidor o una plataforma que terceros extienden con servicios.

## Cuándo no usarlo

- La implementación se elige una vez al arrancar y nunca cambia. Basta el patrón [Plugin](../plugin/), más simple (o la simple [Inyección de dependencias](../inyección-de-dependencias/)).
- Tu plataforma de despliegue ya hace que los reinicios sean baratos y seguros (despliegues graduales detrás de un balanceador de carga, servicios sin estado). Volver a desplegar a menudo es más simple y está mejor probado que la reconfiguración en vivo.
- Solo necesitas activar y desactivar rutas de código. Un [Interruptor de funcionalidades](../interruptor-de-funcionalidades/) cambia el comportamiento sin cargar ni descargar código.
- Las reglas de seguridad prohíben cargar código que no formó parte de la publicación revisada y firmada.
- Los componentes comparten tanto estado que finalizar uno de forma segura requeriría coordinarlos a todos.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Cambia los componentes en ejecución sin reiniciar el proceso | Las configuraciones en tiempo de ejecución multiplican las combinaciones que debes probar |
| Un ciclo de vida uniforme hace genéricas la administración y los informes | Cada componente debe implementar correctamente el ciclo de vida, incluida la limpieza de recursos |
| Los componentes se pueden desarrollar y distribuir de forma independiente | La carga dinámica debilita las verificaciones en tiempo de compilación y complica la depuración |
| Quienes operan ganan un control fino durante los incidentes | Descargar código no es confiable en algunas plataformas (cachés de módulos, referencias que perduran) |
| Los despliegues se pueden ajustar por sitio sin reconstruir | Una mala configuración puede romper un proceso sano; necesitas validación y reversión |

La tensión central está entre la flexibilidad en tiempo de ejecución y la previsibilidad. Cada reconfiguración produce un estado del proceso que ningún pipeline de compilación vio nunca. El patrón vale la pena cuando los reinicios son de verdad costosos y los cambios de verdad frecuentes; si no, los despliegues inmutables son más fáciles de razonar. Si lo adoptas, valida la configuración antes de aplicarla, aplica los cambios de forma atómica donde puedas y registra cada transición del ciclo de vida.

## Notas de implementación

- **Valida antes de aplicar.** Analiza y valida primero toda la configuración, y carga los módulos nuevos antes de finalizar los viejos, para que un error de tecleo no te deje sin ningún canal de SMS.
- **Aquieta antes de finalizar.** Un componente que se va a quitar puede tener trabajo en curso. Suspéndelo, espera a que se vacíen las operaciones en curso y luego llama a `fini`.
- **Serializa la reconfiguración.** Dos recargas que se traslapan pueden competir entre sí; ponlas en cola o rechaza la segunda.
- **Mantén útil `info`.** Una línea de estado por componente, expuesta mediante un endpoint de administración, es como quienes operan se enteran de lo que realmente se está ejecutando.
- **Versiona las rutas de los módulos.** Como JavaScript guarda los módulos en caché, carga las versiones nuevas desde rutas con versión y trata las viejas como basura una vez que nadie las referencia.
- **Decide si los componentes pueden depender unos de otros.** Si es así, el configurador debe ordenar la inicialización y la finalización; POSA2 discute esto como una parte difícil del patrón.
- **Prueba el ciclo de vida, no solo el comportamiento.** Para cada componente, prueba `init` con argumentos malos, `suspend` durante un envío y `fini` seguido de la recolección de basura.

## Usos conocidos

- El framework Service Configurator de ACE (`ACE_Service_Config`), que lee archivos `svc.conf` con las directivas `dynamic`, `remove`, `suspend` y `resume`; POSA2 basa el patrón en él.
- El framework OSGi, donde los bundles pasan por instalar, iniciar, detener, actualizar y desinstalar en tiempo de ejecución.
- Los módulos cargables del kernel de Linux, que se cargan y se quitan con `modprobe` y `rmmod` mientras el kernel se ejecuta.
- El control de servicios de Windows, donde el Service Control Manager inicia, detiene, pausa y continúa servicios mediante una interfaz de control uniforme; POSA2 lo cita como un uso conocido.
- El superservidor `inetd` de Unix, que lee su configuración con `SIGHUP` e inicia servicios bajo demanda.

## Patrones relacionados

- [Plugin](../plugin/): elige una implementación a partir de la configuración, normalmente una vez al arrancar; el Configurador de componentes agrega control del ciclo de vida en tiempo de ejecución.
- [Arquitectura de microkernel](../arquitectura-de-microkernel/): un núcleo mínimo extendido por servidores internos y externos; el Configurador de componentes es una forma natural de administrar esos servidores.
- [Interfaz de extensión](../interfaz-de-extensión/): permite que un componente cargado exponga varias interfaces, para que los clientes puedan descubrir lo que ofrece un componente recién configurado.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): cambia el comportamiento en tiempo de ejecución sin cargar código; a menudo una alternativa más ligera.
- [Registro](../registro/): el repositorio de componentes es un registro de los componentes en ejecución.
- [Inyección de dependencias](../inyección-de-dependencias/): cablea las implementaciones al arrancar; el Configurador de componentes las vuelve a cablear mientras se ejecutan.
- [Estrategia](../estrategia/): un componente configurado a menudo desempeña el papel de estrategia para el código que lo usa.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La descripción canónica de Component Configurator. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Douglas C. Schmidt y Stephen D. Huston, *C++ Network Programming, Volume 2: Systematic Reuse with ACE and Frameworks*, Addison-Wesley, 2003. Trata a fondo el framework Service Configurator de ACE.
- The ADAPTIVE Communication Environment (ACE). <https://www.dre.vanderbilt.edu/~schmidt/ACE.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Para el patrón Plugin, más simple y de tiempo de arranque. <https://martinfowler.com/eaaCatalog/plugin.html>
- Wikipedia, «Dynamic loading». <https://en.wikipedia.org/wiki/Dynamic_loading>
- Wikipedia, «OSGi». <https://en.wikipedia.org/wiki/OSGi>
- Wikipedia, «Loadable kernel module». <https://en.wikipedia.org/wiki/Loadable_kernel_module>
