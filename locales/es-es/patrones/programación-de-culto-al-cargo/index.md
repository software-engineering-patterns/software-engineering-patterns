---
title: Programación de culto al cargo
slug: programación-de-culto-al-cargo
category: anti-patterns
kind: anti-pattern
summary: Se copian código, herramientas o procesos por su forma externa, sin entender por qué funcionaban en su lugar de origen, así que no hacen nada útil o causan daño.
aliases:
  - Ingeniería de software de culto al cargo
  - Programación por coincidencia
  - Cargo Cult Programming
  - Cargo Cult Software Engineering
  - Programming by Coincidence
tags:
  - craftsmanship
  - understanding
  - code-quality
  - process
  - technical-debt
related:
  - programación-de-copiar-y-pegar
  - martillo-de-oro
  - flujo-de-lava
  - código-muerto
  - prueba-de-caracterización
  - spike
  - mantenlo-simple
  - nanoservicios
---
# Programación de culto al cargo

## Resumen

La programación de culto al cargo es la inclusión ritual de código, configuración, herramientas o pasos de proceso que no cumplen ningún propósito real en el lugar donde se usan. El autor los copió porque aparecían en un sistema que funcionaba, en una publicación de blog popular o en el código de un colega sénior, y supuso que la forma traería los resultados. Como nadie entiende por qué está ahí el ritual, nadie se atreve a quitarlo, y la base de código se llena de líneas que en el mejor de los casos son ruido y en el peor son bugs.

## También conocido como

Steve McConnell aplicó la idea a organizaciones enteras en «Cargo Cult Software Engineering» (2000). Andrew Hunt y David Thomas describen el hábito individual como «programming by coincidence» (programación por coincidencia) en *The Pragmatic Programmer*: código que funciona por razones que el autor no conoce, así que puede dejar de funcionar por razones que el autor no va a entender. Algunos equipos dicen «código vudú» o «conjuros mágicos».

## Síntomas

La metáfora viene del discurso de graduación de Richard Feynman en Caltech en 1974, «Cargo Cult Science». Feynman describió los [cultos al cargo](https://en.wikipedia.org/wiki/Cargo_cult) del Pacífico Sur que, después de la Segunda Guerra Mundial, construyeron pistas y torres de control de imitación con la esperanza de que los aviones de carga volvieran a aterrizar. Todo parecía correcto; los aviones no llegaron. En el código, el equivalente tiene este aspecto:

- **Líneas que nadie puede explicar.** Pregunta «¿por qué está esto aquí?» y la respuesta es «estaba en el ejemplo», «arregló algo una vez» o «no toques eso».
- **Rituales defensivos.** Verificaciones de nulos redundantes después de que un tipo ya garantiza un valor, bloques `try`/`catch` que capturan y vuelven a lanzar el mismo error, copias profundas de datos que nadie modifica.
- **Pausas y reintentos como correcciones.** Un `sleep(500)` que «resolvió la condición de carrera» o un reintento alrededor de una operación que falla de forma determinista.
- **Patrones sin el problema.** Una fábrica para una clase que tiene una sola implementación y siempre la tendrá, un bus de eventos dentro de un servicio de 400 líneas, un repositorio que envuelve otro repositorio.
- **Configuración copiada en bloque.** Ajustes de compilación, opciones del compilador o manifiestos de Kubernetes pegados de otro proyecto, incluidas opciones para funcionalidades que este proyecto no usa.
- **Teatro de procesos.** Stand-ups donde nadie escucha, puntos de historia que nadie usa para tomar decisiones, un microservicio separado porque lo hizo una empresa famosa. El punto de McConnell es que imitar las prácticas visibles de las organizaciones exitosas sin su disciplina subyacente produce la forma y ninguno de los resultados.
- **Superstición en las revisiones.** Los revisores piden una construcción «porque es una buena práctica» y no pueden decir qué problema previene aquí.

## Causas

- **La presión de tiempo.** Copiar un fragmento que funciona es más rápido que entenderlo. Con una fecha límite encima, «funciona» basta para fusionarlo.
- **Aprender de ejemplos sin explicaciones.** Los tutoriales, las respuestas en sitios de preguntas y respuestas y el código generado muestran qué escribir, no por qué. El contexto que hacía correcto el fragmento es invisible.
- **Autoridad e imitación.** «Google lo hace», «la app de ejemplo del framework lo hace» o «nuestro ingeniero principal siempre lo escribe así» toman el lugar del razonamiento.
- **El miedo a romper cosas.** En una base de código sin pruebas, nadie quita una línea extraña por si acaso importa. El ritual sobrevive indefinidamente y se convierte en [Flujo de lava](../flujo-de-lava/).
- **Depurar por permutación.** Un desarrollador cambia cosas hasta que el síntoma desaparece, y después conserva cada cambio, incluidos los que no tuvieron ningún efecto.
- **Consejos desactualizados.** Algunos rituales alguna vez fueron correctos: rodeos para bugs de navegadores antiguos, para una versión de biblioteca que se actualizó hace mucho o para funcionalidades del lenguaje que todavía no existían. La razón caducó; el código no.

## Consecuencias

- **Bugs ocultos.** Los rituales no son neutrales. Una ida y vuelta por JSON usada como copia profunda convierte en silencio los objetos `Date` en cadenas. Un reintento alrededor de una llamada de pago no idempotente le puede cobrar dos veces a un cliente.
- **Causas raíz enmascaradas.** Un `sleep` que esconde una condición de carrera la hace más rara, no la elimina. Reaparece en producción, bajo carga, donde es más difícil de diagnosticar.
- **Coste de lectura.** Cada línea que un lector debe evaluar y después descartar es un impuesto a la comprensión. Los rituales además entrenan a los lectores a leer por encima, así que se les escapa la lógica real.
- **La superstición se extiende.** El código de culto al cargo también se copia. Un rodeo sin explicar en una plantilla se convierte en cuarenta en una flota de servicios.
- **Arquitectura cara.** A nivel de sistema, adoptar microservicios, event sourcing o una malla de servicios sin el problema que resuelven añade coste operativo sin ningún beneficio; el caso extremo son los [Nanoservicios](../nanoservicios/).
- **Aprendizaje estancado.** Un equipo que copia sin entender no construye el criterio que necesita cuando la respuesta copiada deja de encajar.

## Ejemplo

Aquí hay un gestor de webhooks de pagos montado durante dos años a partir de tutoriales, un ejemplo del proveedor y unas cuantas correcciones de incidentes a altas horas de la noche. Cada línea le pareció razonable a quien la añadió.

```typescript
"use strict"; // copied from an old script; ES modules are already strict

interface PaymentEvent {
  id: string;
  type: "payment.succeeded" | "payment.failed";
  orderId: string;
  amountCents: number;
  occurredAt: Date;
}

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

export class PaymentWebhookHandler {
  constructor(private readonly orders: OrderStore, private readonly mailer: Mailer) {}

  async handle(raw: unknown): Promise<void> {
    const self = this; // "for callbacks"; arrow functions already bind this
    try {
      const event = JSON.parse(JSON.stringify(raw)) as PaymentEvent; // "defensive copy"
      if (event !== null && event !== undefined && typeof event === "object" && event) {
        await sleep(500); // fixed the duplicate-email bug in March

        for (let attempt = 0; attempt < 3; attempt++) {
          try {
            if (event.type === "payment.succeeded") {
              await self.orders.markPaid(event.orderId, event.amountCents);
              await self.mailer.sendReceipt(event.orderId);
            }
            break;
          } catch (err) {
            if (attempt === 2) throw err;
          }
        }
      }
    } catch (e) {
      throw e; // "always handle errors"
    }
  }
}

declare interface OrderStore { markPaid(orderId: string, cents: number): Promise<void> }
declare interface Mailer { sendReceipt(orderId: string): Promise<void> }
```

Recórrelo. La ida y vuelta por JSON es un cast, no una validación: `raw` puede tener cualquier forma y la aserción de tipo finge lo contrario, mientras que `occurredAt` se convertiría en una cadena si alguna vez fuera un `Date`. La verificación de nulos de cuatro partes se repite. El `try`/`catch` exterior no hace nada. El `sleep(500)` «arregló» los recibos duplicados porque el proveedor de pagos reintenta los webhooks rápido y la pausa hacía menos probable que dos entregas se solaparan, así que el problema real, un gestor que no es idempotente, sigue ahí. El bucle de reintentos lo empeora: si `sendReceipt` falla después de que `markPaid` tiene éxito, el bucle vuelve a marcar el pedido como pagado y vuelve a enviar el recibo. Y nada verifica siquiera que la solicitud venga del proveedor de pagos.

## Solución refactorizada

La cura es la comprensión, aplicada línea por línea. Para cada construcción, pregunta qué problema resuelve en este código, hoy. Conserva lo que tiene respuesta, reemplaza lo que resuelve mal un problema real y borra el resto. Cuando no sepas, averígualo con un experimento o con una [Prueba de caracterización](../prueba-de-caracterización/) en lugar de dejar la línea «por si acaso». Un [Spike](../spike/) corto a menudo es la forma más barata de aprender qué requiere de verdad una biblioteca o una plataforma.

```typescript
import { createHmac, timingSafeEqual } from "node:crypto";

type PaymentEvent =
  | { id: string; type: "payment.succeeded"; orderId: string; amountCents: number }
  | { id: string; type: "payment.failed"; orderId: string; reason: string };

// Parse once at the boundary; after this, the type is true.
function parsePaymentEvent(body: string): PaymentEvent {
  const data: unknown = JSON.parse(body);
  if (typeof data !== "object" || data === null) throw new Error("Event must be an object");
  const { id, type, orderId, amountCents, reason } = data as Record<string, unknown>;
  if (typeof id !== "string" || typeof orderId !== "string") throw new Error("Missing ids");
  if (type === "payment.succeeded" && typeof amountCents === "number" && Number.isInteger(amountCents)) {
    return { id, type, orderId, amountCents };
  }
  if (type === "payment.failed" && typeof reason === "string") {
    return { id, type, orderId, reason };
  }
  throw new Error(`Unsupported event: ${String(type)}`);
}

export class PaymentWebhookHandler {
  constructor(
    private readonly secret: string,
    private readonly processed: ProcessedEventStore,
    private readonly orders: OrderStore,
    private readonly mailer: Mailer,
  ) {}

  async handle(body: string, signatureHex: string): Promise<"processed" | "duplicate"> {
    this.verifySignature(body, signatureHex);
    const event = parsePaymentEvent(body);

    // Idempotency replaces the sleep: a redelivered event is a no-op.
    const firstTime = await this.processed.claim(event.id);
    if (!firstTime) return "duplicate";

    if (event.type === "payment.succeeded") {
      await this.orders.markPaid(event.orderId, event.amountCents);
      await this.mailer.sendReceipt(event.orderId);
    } else {
      await this.orders.markPaymentFailed(event.orderId, event.reason);
    }
    return "processed";
  }

  private verifySignature(body: string, signatureHex: string): void {
    const expected = createHmac("sha256", this.secret).update(body).digest();
    const given = Buffer.from(signatureHex, "hex");
    if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
      throw new Error("Invalid webhook signature");
    }
  }
}

interface ProcessedEventStore { claim(eventId: string): Promise<boolean> } // atomic insert-if-absent
interface OrderStore {
  markPaid(orderId: string, cents: number): Promise<void>;
  markPaymentFailed(orderId: string, reason: string): Promise<void>;
}
interface Mailer { sendReceipt(orderId: string): Promise<void> }

// Usage in an HTTP route:
// const result = await handler.handle(rawBody, request.headers["x-signature"]);
```

Cada línea que queda tiene una razón que puedes enunciar. La verificación de la firma existe porque los webhooks llegan desde internet público. Analizar en la frontera reemplaza tanto la copia falsa como las verificaciones de nulos. El `claim` idempotente reemplaza la pausa porque el problema real era la entrega duplicada. El bucle de reintentos ya no está; el proveedor ya reintenta los webhooks fallidos, así que el gestor debería fallar de forma ruidosa y dejar que lo haga. (Una versión de producción también registraría si se envió el recibo, para que una caída entre las dos llamadas se pueda recuperar; ver [Clave de idempotencia](../clave-de-idempotencia/)).

El mismo método funciona para los procesos y la arquitectura. Antes de adoptar una práctica, escribe el problema que resuelve y cómo sabrás que está funcionando. Si un stand-up diario, una frontera de microservicio o una lista de verificación de revisión de código no puede responder eso, es un ritual. Prefiere lo más simple que resuelva un problema que de verdad tienes, en el espíritu de [Mantenlo simple](../mantenlo-simple/).

## Cuándo usarlo

Copiar sin una comprensión completa a veces es una elección sensata y temporal, siempre y cuando sepas que eso es lo que estás haciendo:

- **Seguir exactamente la integración documentada de un proveedor.** Para configuraciones sensibles en seguridad como los flujos de OAuth o la configuración de TLS, copiar la receta oficial a menudo es más seguro que improvisar. Márcalo como tal y enlaza la fuente.
- **Poner en marcha un prototipo.** En un [Spike](../spike/) desechable, pegar un ejemplo que funciona para ver si un enfoque es viable está bien. El ritual no debe sobrevivir hasta el código de producción.
- **Adoptar una práctica a prueba.** Probar un proceso de otro equipo «tal como está escrito» durante un periodo fijo, y después revisar si ayudó, es un experimento, no un culto.
- **Preservar el comportamiento en código heredado que todavía no puedes probar.** Dejar una línea extraña en su lugar hasta que una prueba de caracterización demuestre que es seguro quitarla es prudencia. Deja un comentario que lo diga.

## Cuándo no usarlo

- **Cuando el código se va a mantener.** Cada línea sin explicar se convierte en el misterio de alguien más y, con el tiempo, [Código muerto](../código-muerto/) o flujo de lava.
- **Cuando la construcción copiada cambia el comportamiento.** Los reintentos, las pausas, las copias y los gestores que capturan todo alteran la semántica; nunca los añadas sin saber qué hacen aquí.
- **Cuando es una corrección para un síntoma.** Si una pausa, un reintento o una caché «hizo que el bug desapareciera», no has encontrado el bug.
- **Al elegir la arquitectura.** Adoptar la arquitectura de una empresa grande porque les funcionó es un culto al cargo a menos que compartas su problema. Así es como los equipos terminan con un [Martillo de oro](../martillo-de-oro/) que ni siquiera eligieron.
- **Cuando los revisores no pueden explicar la regla.** La «buena práctica» sin una razón enunciada se debería cuestionar en la revisión, con cortesía y cada vez.

## Patrones relacionados

- [Programación de copiar y pegar](../programación-de-copiar-y-pegar/): trata de la duplicación; la programación de culto al cargo trata de la falta de comprensión. El código pegado es un portador común de los rituales del culto al cargo.
- [Martillo de oro](../martillo-de-oro/): aplicar una herramienta familiar en todas partes porque la conoces; el culto al cargo aplica una desconocida porque alguien más la usó.
- [Flujo de lava](../flujo-de-lava/): en lo que se convierte el código de culto al cargo una vez que nadie lo recuerda y todos tienen miedo de borrarlo.
- [Código muerto](../código-muerto/): muchos rituales no hacen nada en absoluto y simplemente se deberían quitar.
- [Prueba de caracterización](../prueba-de-caracterización/): la forma segura de averiguar si una línea misteriosa importa.
- [Spike](../spike/): un experimento con tiempo acotado que construye la comprensión que le falta al código de culto al cargo.
- [Mantenlo simple](../mantenlo-simple/): el principio que hace que cada línea justifique su lugar.
- [Nanoservicios](../nanoservicios/): un culto al cargo arquitectónico, que divide servicios porque dividir está de moda.

## Referencias y lecturas adicionales

- Richard P. Feynman, «Cargo Cult Science», discurso de graduación en Caltech, 1974, publicado en *Engineering and Science* 37(7), junio de 1974. Reimpreso en *«Surely You're Joking, Mr. Feynman!»*, W. W. Norton, 1985. <https://calteches.library.caltech.edu/51/2/CargoCult.htm>
- Steve McConnell, «Cargo Cult Software Engineering», *IEEE Software* 17(2), marzo/abril de 2000. Aplica la metáfora a las organizaciones que copian las prácticas visibles de los equipos exitosos.
- Andrew Hunt y David Thomas, *The Pragmatic Programmer: From Journeyman to Master*, Addison-Wesley, 1999; edición del 20.º aniversario, 2019. Ver el tema «Programming by Coincidence».
- Michael C. Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Las pruebas de caracterización y otras formas de aprender qué hace de verdad el código existente.
- Martin Fowler, *Refactoring: Improving the Design of Existing Code*, 2.ª edición, Addison-Wesley, 2018. Quitar de forma segura el código muerto y la generalidad especulativa. <https://refactoring.com/>
- Wikipedia, «Cargo cult programming». <https://en.wikipedia.org/wiki/Cargo_cult_programming>
- Wikipedia, «Cargo cult science». <https://en.wikipedia.org/wiki/Cargo_cult_science>
- Wikipedia, «Cargo cult». <https://en.wikipedia.org/wiki/Cargo_cult>
