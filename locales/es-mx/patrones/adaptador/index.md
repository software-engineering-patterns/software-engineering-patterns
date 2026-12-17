---
title: Adaptador
slug: adaptador
category: object-oriented-design
kind: pattern
summary: Convierte la interfaz de una clase existente en la interfaz que tu código espera, para que clases con interfaces incompatibles puedan trabajar juntas sin cambios.
aliases:
  - Envoltorio
  - Adapter
  - Wrapper
tags:
  - gof
  - structural
  - integration
  - wrapper
related:
  - fachada
  - decorador
  - proxy
  - puente
  - capa-anticorrupción
  - contenedor-adaptador
  - adaptador-de-canal
  - arquitectura-hexagonal
---
# Adaptador

## Resumen

El Adaptador coloca un pequeño objeto traductor entre tu código y una clase cuya interfaz no encaja. Tu código llama a la interfaz en torno a la que fue diseñado; el adaptador convierte cada llamada en lo que la otra clase necesite (nombres de métodos distintos, formas de argumentos, unidades, convenciones de errores, callbacks en lugar de promesas) y traduce el resultado de vuelta. Ninguno de los dos lados cambia.

## También conocido como

Envoltorio (Wrapper), el alias del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns). "Envoltorio" también se usa de forma laxa para el [Decorador](../decorador/) y el [Proxy](../proxy/), que envuelven un objeto sin cambiar su interfaz, así que esta página usa "adaptador".

## Intención

Convertir la interfaz de una clase en otra interfaz que los clientes esperan. El Adaptador permite que trabajen juntas clases que de otro modo no podrían por tener interfaces incompatibles. La interfaz del cliente va primero; el adaptado se ajusta a ella, no al revés.

## Problema

Tu producto de reservación de citas envía recordatorios por SMS. El módulo de notificaciones se escribió contra una pequeña interfaz que diseñó tu equipo:

```typescript
interface SmsSender {
  send(message: { to: string; body: string }): Promise<{ providerMessageId: string }>;
}
```

El proveedor de SMS actual se va a reemplazar por uno más barato en algunos países. Su kit de desarrollo de software (SDK) para Node.js no se parece en nada a tu interfaz. Está basado en callbacks. Quiere números de teléfono sin el `+` inicial. Llama `text` al mensaje y lo limita a 459 caracteres (tres segmentos). Reporta las fallas con códigos de estado numéricos dentro de un callback exitoso en lugar de con errores, y algunos de esos códigos significan "inténtalo de nuevo" mientras que otros significan "este número nunca va a funcionar".

Podrías cambiar el módulo de notificaciones para que llame directamente al nuevo SDK. Entonces el módulo necesitaría un `if` por cada proveedor, los tipos del proveedor se filtrarían a tu código de dominio y el planificador de recordatorios (que reintenta ante fallas transitorias) tendría que aprender un segundo conjunto de códigos de error. Tampoco puedes cambiar el SDK; es código de alguien más, y lo vas a actualizar después. Dos interfaces, ambas razonables, ninguna dispuesta a moverse.

## Contexto y fuerzas

- **Tu código tiene una interfaz estable de la que depende.** Se diseñó en torno a tus necesidades y muchos llamadores la usan.
- **Un componente existente hace el trabajo con una interfaz distinta.** Los SDK de terceros, los módulos heredados y los servicios de otros equipos rara vez coinciden con tus formas.
- **No puedes o no debes cambiar ninguno de los lados.** Uno es externo; el otro lo comparten muchos llamadores.
- **Las diferencias van más allá de los nombres.** Unidades, formatos, convenciones de errores, llamadas síncronas frente a asíncronas y estilos de paginación difieren.
- **Los proveedores cambian.** Quieres cambiar de proveedor sin tocar a los llamadores.
- **Cada capa de traducción cuesta algo.** Es más código, otro lugar para errores y, a veces, información perdida.

## Solución

Escribe una clase que implemente la interfaz que tu cliente espera (el objetivo) y que tenga una referencia al objeto incompatible (el adaptado). Cada método del objetivo traduce sus argumentos, llama al adaptado y traduce de vuelta el resultado o el error. El cliente recibe el adaptador como si fuera cualquier otra implementación del objetivo.

Los participantes son:

- **Objetivo**: la interfaz que usa el cliente, aquí `SmsSender`.
- **Cliente**: código escrito contra el objetivo, aquí el servicio de recordatorios.
- **Adaptado**: la clase existente con la interfaz incompatible, aquí el cliente del SDK del proveedor.
- **Adaptador**: implementa el objetivo y delega en el adaptado, traduciendo en ambas direcciones.

El libro describe dos formas. Un *adaptador de objeto* guarda el adaptado en un campo y delega en él, que es la forma de [composición de objetos](https://en.wikipedia.org/wiki/Object_composition) que se muestra aquí y la que usarás casi siempre. Un *adaptador de clase* hereda del adaptado e implementa el objetivo al mismo tiempo; necesita herencia múltiple o un adaptado que sea una clase que puedas extender, y acopla el adaptador a los detalles internos del adaptado. En TypeScript, prefiere los adaptadores de objeto.

Es fácil confundir el Adaptador con sus vecinos estructurales, así que ayuda compararlos por lo que le hacen a la interfaz. Un adaptador *cambia* una interfaz para que coincida con una existente. Una [Fachada](../fachada/) *define una interfaz nueva y más simple* sobre todo un subsistema. Un [Decorador](../decorador/) *conserva* la interfaz y agrega comportamiento. Un [Proxy](../proxy/) *conserva* la interfaz y controla el acceso. Un [Puente](../puente/) se diseña desde el principio para que la abstracción y la implementación varíen por separado, mientras que un adaptador suele aplicarse después para que piezas existentes encajen.

## Estructura

```mermaid
classDiagram
    class ReminderService {
        +remind(appointment)
    }
    class SmsSender {
        <<interface>>
        +send(message) Promise~SendResult~
    }
    class QuickTextSmsAdapter {
        -client: QuickTextClient
        +send(message) Promise~SendResult~
    }
    class QuickTextClient {
        +sendMessage(params, callback)
    }
    class FakeSmsSender {
        +send(message) Promise~SendResult~
    }
    ReminderService --> SmsSender : uses
    SmsSender <|.. QuickTextSmsAdapter
    SmsSender <|.. FakeSmsSender
    QuickTextSmsAdapter --> QuickTextClient : delegates and translates
```

`ReminderService` depende solo de `SmsSender`. `QuickTextSmsAdapter` implementa esa interfaz y guarda el `QuickTextClient` del proveedor, convirtiendo cada `send` en una llamada a `sendMessage` y el resultado del callback de vuelta en una promesa. Un falso implementa el mismo objetivo para las pruebas, y el siguiente proveedor tendrá su propio adaptador.

## Ejemplo

El SDK del proveedor, tal como se distribuye. Tú no lo escribiste y no lo cambias; aquí solo importan sus declaraciones de tipos.

```typescript
// From the vendor package's type declarations
interface QuickTextParams { msisdn: string; text: string; sender: string; validityMinutes?: number }
interface QuickTextResponse { status: number; ref?: string; detail?: string }
declare class QuickTextClient {
  constructor(options: { accountId: string; token: string });
  sendMessage(params: QuickTextParams, callback: (err: Error | null, res?: QuickTextResponse) => void): void;
}
```

Tu interfaz objetivo y los errores de dominio que entiende tu lógica de reintentos:

```typescript
interface OutgoingSms { to: string; body: string }
interface SendResult { providerMessageId: string }

interface SmsSender {
  send(message: OutgoingSms): Promise<SendResult>;
}

class TransientSmsError extends Error { readonly retryable = true }
class PermanentSmsError extends Error { readonly retryable = false }
```

El adaptador. Cada traducción vive aquí: formato del teléfono, nombres de campos, límite de longitud, callback a promesa y códigos de estado a errores tipados.

```typescript
class QuickTextSmsAdapter implements SmsSender {
  private static readonly MAX_LENGTH = 459;

  constructor(private readonly client: QuickTextClient, private readonly senderId: string) {}

  async send({ to, body }: OutgoingSms): Promise<SendResult> {
    if (!/^\+[1-9]\d{7,14}$/.test(to)) throw new PermanentSmsError(`Not an E.164 number: ${to}`);

    const text = body.length > QuickTextSmsAdapter.MAX_LENGTH
      ? body.slice(0, QuickTextSmsAdapter.MAX_LENGTH - 3) + "..."
      : body;

    const res = await new Promise<QuickTextResponse>((resolve, reject) => {
      this.client.sendMessage({ msisdn: to.slice(1), text, sender: this.senderId, validityMinutes: 60 }, (err, response) => {
        if (err) reject(new TransientSmsError(`QuickText network error: ${err.message}`, { cause: err }));
        else if (!response) reject(new TransientSmsError("QuickText returned no response"));
        else resolve(response);
      });
    });

    return QuickTextSmsAdapter.toResult(res);
  }

  private static toResult(res: QuickTextResponse): SendResult {
    switch (res.status) {
      case 0:
        return { providerMessageId: res.ref ?? "unknown" };
      case 14: // throttled
      case 51: // carrier temporarily unavailable
        throw new TransientSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
      default: // invalid number, blocked, opted out, and so on
        throw new PermanentSmsError(`QuickText status ${res.status}: ${res.detail ?? ""}`);
    }
  }
}
```

Como `send` es `async`, cada falla, ya sea un error de validación, un error de red del callback o un código de estado malo, llega al llamador como una promesa rechazada que lleva uno de tus dos tipos de error de dominio.

El cliente no sabe nada de proveedores. Depende del objetivo y de tus propios tipos de error:

```typescript
interface Appointment { id: string; ownerPhone: string; petName: string; startsAt: Date; clinicName: string }

class ReminderService {
  constructor(private readonly sms: SmsSender, private readonly maxAttempts = 3) {}

  async remind(a: Appointment): Promise<"sent" | "undeliverable"> {
    const body = `Reminder: ${a.petName} has an appointment at ${a.clinicName} on ${a.startsAt.toLocaleString("en-US")}. Reply C to confirm.`;
    for (let attempt = 1; ; attempt++) {
      try {
        await this.sms.send({ to: a.ownerPhone, body });
        return "sent";
      } catch (e) {
        if (e instanceof PermanentSmsError) return "undeliverable";
        if (attempt >= this.maxAttempts) throw e;
        await new Promise((r) => setTimeout(r, 2 ** attempt * 250));
      }
    }
  }
}

// Composition root
const quickText = new QuickTextClient({ accountId: process.env.QT_ACCOUNT!, token: process.env.QT_TOKEN! });
const reminders = new ReminderService(new QuickTextSmsAdapter(quickText, "PAWCLINIC"));
await reminders.remind({
  id: "apt_311", ownerPhone: "+14155550123", petName: "Biscuit", startsAt: new Date("2026-04-02T15:30:00Z"), clinicName: "Mission Vet",
});
```

Cuando llegue el siguiente proveedor, tendrá su propio adaptador, y `ReminderService` no cambiará. Las pruebas usan un `SmsSender` falso, y una pequeña suite de pruebas de contrato ejecuta cada adaptador contra el sandbox del proveedor para asegurarse de que la traducción siga siendo correcta cuando se actualice el SDK.

Los adaptadores no siempre son clases. Una función que convierte una convención de llamada en otra también es un adaptador: `util.promisify` de Node.js adapta cualquier función estilo callback para que devuelva una promesa, y un `map` sobre respuestas de API que renombra campos es un pequeño adaptador de datos.

## Cuándo usarlo

- Quieres usar una clase existente (un SDK de proveedor, un módulo heredado, el cliente de otro equipo) cuya interfaz no coincide con aquella de la que depende tu código.
- Estás diseñando un puerto en una [Arquitectura hexagonal](../arquitectura-hexagonal/) y necesitas implementaciones concretas que lo conecten con tecnología real.
- Esperas cambiar de proveedor y quieres que las peculiaridades de cada uno queden confinadas en una clase.
- Necesitas convertir convenciones de llamada: callbacks a promesas, streams a iterables asíncronos, síncrono a asíncrono, API paginadas a iteradores.
- Quieres que varias clases similares pero con formas distintas se puedan usar a través de una sola interfaz.
- Estás migrando de una API vieja a una nueva y quieres que los llamadores sigan funcionando mientras cambias la implementación por debajo.

## Cuándo no usarlo

- Controlas ambos lados y la diferencia es pequeña. Cambia uno de ellos; un adaptador solo preserva una inconsistencia que podrías eliminar.
- El objetivo es simplificar un subsistema grande y complejo para tus llamadores. Eso es una [Fachada](../fachada/), aunque fachadas y adaptadores a menudo conviven.
- Todo el modelo del otro sistema difiere del tuyo, no solo su interfaz (conceptos, ciclos de vida e invariantes distintos). Una sola clase adaptadora no va a sostener esa traducción; necesitas una [Capa anticorrupción](../capa-anticorrupción/), que se construye con adaptadores, traductores y fachadas.
- Quieres agregar comportamiento (caché, logging, reintentos) sin cambiar la interfaz. Eso es un [Decorador](../decorador/) o un [Proxy](../proxy/).
- Las capacidades del adaptado no encajan en absoluto con el objetivo. Si el adaptador necesita simular la mitad de los métodos o lanzar "no soportado", la interfaz objetivo está mal.
- Estás integrando a nivel de infraestructura, por ejemplo exponiendo las métricas de una aplicación heredada en un formato estándar. Eso es un [Contenedor adaptador](../contenedor-adaptador/), un patrón de despliegue, y no una clase.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Reutiliza código existente sin modificarlo | Una capa más de indirección en cada llamada |
| Las peculiaridades del proveedor y del código heredado quedan confinadas en una clase | La traducción puede perder información (detalle de errores, funcionalidades extra) que los llamadores podrían necesitar |
| Los llamadores dependen de una interfaz que tú diseñaste y te pertenece | Los adaptadores ocultan diferencias de rendimiento, como una llamada de apariencia barata que hace tres solicitudes de red |
| Los proveedores se pueden intercambiar o ejecutar lado a lado | Muchos adaptadores para muchos proveedores implican muchas traducciones que mantener correctas a través de las actualizaciones de los SDK |
| Hace que las integraciones se puedan probar mediante falsos del objetivo | Una interfaz objetivo moldeada por un adaptado puede ser difícil de satisfacer para el siguiente |

La tensión central está entre el aislamiento y la fidelidad. Cuanto más traduce un adaptador, mejor protegido queda tu código del modelo del otro lado, y más detalle y capacidad de ese lado se pierde o se aplana. Un buen adaptador traduce exactamente lo que tu objetivo necesita, mapea los errores a categorías sobre las que tus llamadores actúan y conserva el error original adjunto (como el `cause` de arriba) para diagnóstico. Cuando te descubras agregando métodos al objetivo que solo un adaptado soporta, revisa el objetivo, no el adaptador.

## Notas de implementación

- **Diseña primero el objetivo.** Dale forma a partir de lo que tu cliente necesita y luego ajusta los adaptados a él. Una interfaz copiada del SDK del primer proveedor solo traslada el acoplamiento.
- **Traduce los errores de forma deliberada.** Mapea las fallas del adaptado a un conjunto pequeño de tipos de error de dominio sobre los que los llamadores puedan actuar (reintentable, permanente, entrada inválida), y conserva el original mediante `cause`.
- **Mantén delgados los adaptadores.** Solo traducción: nada de reglas de negocio. Si se cuela lógica, se duplicará en el siguiente adaptador.
- **Escribe pruebas de contrato.** Una suite de pruebas parametrizada por adaptador, ejecutada contra el sandbox de cada proveedor, atrapa las desviaciones de traducción cuando se actualizan los SDK.
- **Adaptadores bidireccionales.** En ocasiones un adaptador debe implementar ambas interfaces para que dos subsistemas vean el mismo objeto cada uno a su manera; esto está en el libro del GoF, pero mantenlo como algo raro.
- **Adaptadores enchufables.** Cuando un componente debe funcionar con muchos adaptados, acepta funciones pequeñas (por ejemplo `getLabel: (item: T) => string`) en lugar de exigir una clase adaptadora completa para cada uno. Así es como muchos componentes de listas de interfaz adaptan datos arbitrarios.
- **Ponle el nombre del adaptado.** `QuickTextSmsAdapter` dice qué proveedor envuelve y qué puerto implementa, lo que ayuda cuando conviven varios.

## Usos conocidos

- `java.io.InputStreamReader` de Java adapta un `InputStream` orientado a bytes a la interfaz `Reader` orientada a caracteres, y `Arrays.asList` adapta un arreglo a la interfaz `List`.
- `util.promisify` de Node.js adapta funciones estilo callback a funciones que devuelven promesas.
- Los módulos puente de SLF4J adaptan las llamadas hechas a otras API de logging (como Apache Commons Logging y java.util.logging) hacia SLF4J.
- El cliente HTTP Axios usa adaptadores para presentar una sola interfaz de solicitudes sobre el XMLHttpRequest del navegador y el módulo `http` de Node.js.
- El ejemplo que motiva el patrón en el libro Design Patterns es un editor de dibujo que adapta una clase `TextView` existente a su interfaz `Shape`.

## Patrones relacionados

- [Fachada](../fachada/): define una interfaz nueva y más simple sobre un subsistema; el Adaptador hace que una interfaz existente coincida con otra que ya tienes.
- [Decorador](../decorador/): conserva la interfaz y agrega comportamiento; el Adaptador cambia la interfaz.
- [Proxy](../proxy/): conserva la interfaz y controla el acceso al sujeto.
- [Puente](../puente/): separa abstracción e implementación por diseño, desde el principio; el Adaptador concilia clases existentes después del hecho.
- [Capa anticorrupción](../capa-anticorrupción/): toda una capa de traducción entre contextos delimitados, construida normalmente con adaptadores y fachadas.
- [Contenedor adaptador](../contenedor-adaptador/): el patrón de despliegue en la nube que estandariza la interfaz externa de un contenedor, la misma idea a nivel de infraestructura.
- [Adaptador de canal](../adaptador-de-canal/): conecta una aplicación con un sistema de mensajería, el primo en los patrones de integración.
- [Arquitectura hexagonal](../arquitectura-hexagonal/): construida sobre puertos y adaptadores; cada adaptador conducido ahí es una instancia de este patrón.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Adapter, incluidos los adaptadores de clase y de objeto.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. El capítulo sobre Adapter y Facade contrasta ambos.
- Joshua Kerievsky, *Refactoring to Patterns*, Addison-Wesley, 2004. Ver "Extract Adapter" y "Unify Interfaces with Adapter".
- Alistair Cockburn, "Hexagonal Architecture", 2005, que describe las aplicaciones como puertos rodeados de adaptadores.
- Eric Evans, *Domain-Driven Design: Tackling Complexity in the Heart of Software*, Addison-Wesley, 2003. El capítulo de Anti-Corruption Layer muestra los adaptadores como uno de sus componentes.
- Microsoft, "Anti-corruption Layer pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/anti-corruption-layer>
- Node.js, "Util", documentación de Node.js, sección sobre `util.promisify`. <https://nodejs.org/api/util.html>
- Refactoring.Guru, "Adapter". <https://refactoring.guru/design-patterns/adapter>
- Wikipedia, "Adapter pattern". <https://en.wikipedia.org/wiki/Adapter_pattern>
