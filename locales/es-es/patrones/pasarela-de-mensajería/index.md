---
title: Pasarela de mensajería
slug: pasarela-de-mensajería
category: enterprise-integration
kind: pattern
summary: Envuelve todo el código específico de la mensajería detrás de una interfaz pequeña y específica del dominio, para que el resto de la aplicación llame métodos comunes y nunca toque canales, mensajes ni correlación.
aliases:
  - Fachada de mensajería
  - Messaging Gateway
  - Messaging Facade
tags:
  - messaging
  - endpoints
  - encapsulation
  - integration
related:
  - pasarela
  - mapeador-de-mensajería
  - activador-de-servicios
  - solicitud-respuesta
  - identificador-de-correlación
  - adaptador-de-canal
  - extremo-de-mensajes
  - fachada
---
# Pasarela de mensajería

## Resumen

Una pasarela de mensajería es una clase que oculta el sistema de mensajería del código de la aplicación. Expone métodos en el lenguaje del dominio, como `requestCreditScore(applicant)`, e internamente construye mensajes, los envía a los canales correctos y espera las respuestas o las enruta. El resto de la aplicación depende de la interfaz de la pasarela y no sabe si detrás hay un broker de mensajes, una llamada HTTP o un doble de prueba.

## También conocido como

Fachada de mensajería (messaging facade). Spring Integration llama a su implementación simplemente «gateway», y Apache Camel ofrece la misma idea mediante proxies generados a partir de una interfaz.

## Intención

Encapsular el acceso al sistema de mensajería respecto del resto de la aplicación, para que el código de negocio llame métodos específicos del dominio y se mantenga libre de APIs de mensajería, formatos de mensajes y nombres de canales.

## Problema

Una plataforma de préstamos necesita una puntuación crediticia antes de aprobar un préstamo. La integración con el buró de crédito se ejecuta como un servicio separado al que solo se llega mediante un [broker de mensajes](https://en.wikipedia.org/wiki/Message_broker): envías un mensaje de solicitud a `credit.score.requests` con una dirección de respuesta y un ID de correlación, y una respuesta llega algún tiempo después a tu cola de respuestas.

La primera implementación pone esta lógica directamente en el servicio de aprobación de préstamos. La función `approveLoan` crea una conexión con el broker, genera un ID de correlación, serializa a la persona solicitante en el formato JSON del buró, fija el encabezado `reply-to`, publica, se suscribe a la cola de respuestas, filtra las respuestas por ID de correlación, analiza la respuesta y gestiona un tiempo de espera. Cuarenta líneas de fontanería rodean cuatro líneas de política de préstamos.

Luego se necesita la misma revisión de crédito en el flujo de preaprobación, y la fontanería se copia. Una prueba unitaria para la regla de aprobación ahora necesita un broker falso. Cuando el equipo de plataforma cambia de broker, encuentra llamadas al cliente del broker en nueve archivos de tres servicios. Cuando el buró cambia su formato de mensaje, cada copia necesita actualizarse. Nadie puede leer las reglas de préstamos sin leer primero el código de mensajería.

## Contexto y fuerzas

- **Las APIs de mensajería son genéricas y de bajo nivel.** Las conexiones, las sesiones, los canales, los encabezados, los acuses de recibo y la serialización no tienen relación con la pregunta de negocio que se está haciendo.
- **El código de negocio debería expresar la intención.** «Obtén la puntuación crediticia de esta persona solicitante» es la idea; el código debería parecerse a eso.
- **La asincronía se filtra.** La solicitud-respuesta por mensajería requiere correlación, tiempos de espera y gestión de respuestas que quienes llaman no deberían reimplementar.
- **La capacidad de prueba importa.** La lógica de negocio debería poder probarse sin un broker.
- **La infraestructura cambia.** Los brokers, los nombres de canales y los formatos de mensajes cambian en un calendario distinto al de las reglas de negocio.
- **Ocultar demasiado es peligroso.** Las llamadas de mensajería son remotas y pueden ser lentas o fallar. Una interfaz que parece una llamada local puede engañar a quienes la llaman.

## Solución

Crea una pasarela: una clase con una interfaz específica del dominio que sea el único lugar de la aplicación que toca la API de mensajería para una interacción dada. Sus métodos reciben y devuelven objetos de dominio. Internamente:

1. Convierte los objetos de dominio en mensajes, normalmente delegando en un [Mapeador de mensajería](../mapeador-de-mensajería/).
2. Los envía al canal correcto con los encabezados correctos.
3. Para las interacciones de solicitud-respuesta, asigna un [Identificador de correlación](../identificador-de-correlación/), fija una [Dirección de retorno](../dirección-de-retorno/), espera la respuesta correspondiente y la convierte de vuelta en un objeto de dominio.
4. Traduce los fallos de mensajería (tiempos de espera agotados, errores del broker, respuestas de error) en excepciones con significado para el dominio.

Los participantes son:

- **Interfaz de la pasarela**: métodos específicos del dominio, definidos en términos que la aplicación entiende. Definirla como una interfaz (o un tipo de TypeScript) te permite intercambiar implementaciones.
- **Implementación de mensajería**: la clase que implementa la interfaz usando el cliente de mensajería.
- **Sistema de mensajería**: los canales y el broker detrás de ellos.
- **Código de la aplicación**: depende solo de la interfaz.

Las pasarelas vienen en dos sabores. Una **pasarela síncrona** le devuelve la respuesta a quien llama, bloqueando o, en TypeScript, devolviendo una promesa que se resuelve cuando llega la respuesta. Una **pasarela asíncrona** retorna de inmediato después de enviar y entrega la respuesta después mediante un callback, un evento o un manejador separado. Las promesas de TypeScript difuminan esta línea, pero la distinción sigue importando para los tiempos de espera y para lo que pasa cuando quien llamó ya se fue antes de que llegue la respuesta.

Una pasarela de mensajería es el lado de salida, orientado a la aplicación, de un [Extremo de mensajes](../extremo-de-mensajes/). Su imagen en espejo es el [Activador de servicios](../activador-de-servicios/), que recibe mensajes e invoca un método de servicio común. Es una especialización para la mensajería de la [Pasarela](../pasarela/) de Fowler, y pariente de la [Fachada](../fachada/): simplifica un subsistema complejo. Se distingue de un [Adaptador de canal](../adaptador-de-canal/), que conecta desde fuera con un canal a una aplicación que no sabe nada de mensajería (a menudo una que no puedes modificar), y de una [Pasarela de API](../pasarela-de-api/), que es un punto de entrada a nivel de red para clientes externos.

## Estructura

```mermaid
classDiagram
    class LoanApprovalService {
        +approve(application) Decision
    }
    class CreditBureauGateway {
        <<interface>>
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessagingCreditBureauGateway {
        -bus MessageBus
        -pending Map
        +getCreditScore(applicant) Promise~CreditScore~
        -onReply(message)
    }
    class InMemoryCreditBureauGateway {
        +getCreditScore(applicant) Promise~CreditScore~
    }
    class MessageBus {
        <<interface>>
        +send(channel, message)
        +subscribe(channel, handler)
    }
    LoanApprovalService --> CreditBureauGateway
    CreditBureauGateway <|.. MessagingCreditBureauGateway
    CreditBureauGateway <|.. InMemoryCreditBureauGateway
    MessagingCreditBureauGateway --> MessageBus
```

El servicio de aprobación de préstamos solo conoce `CreditBureauGateway`. En producción recibe la implementación de mensajería, que usa el bus y mantiene una tabla de solicitudes pendientes indexada por ID de correlación. En las pruebas recibe un stub en memoria. Solo la implementación de mensajería importa algo relacionado con el broker.

## Ejemplo

El TypeScript de abajo muestra una pasarela síncrona de solicitud-respuesta. Se suscribe una vez a un canal de respuestas privado, relaciona las respuestas con las solicitudes pendientes por ID de correlación y aplica un tiempo de espera para que quienes llaman nunca esperen para siempre.

```typescript
import { randomUUID } from "node:crypto";

// Messaging abstraction, implemented elsewhere for the actual broker.
export interface BusMessage {
  body: string;
  headers: Record<string, string>;
}
export interface MessageBus {
  send(channel: string, message: BusMessage): Promise<void>;
  subscribe(channel: string, handler: (message: BusMessage) => void): Promise<void>;
}

// Domain types and the gateway interface the application depends on.
export interface Applicant { applicantId: string; nationalId: string; dateOfBirth: string }
export interface CreditScore { score: number; band: "A" | "B" | "C" | "D"; retrievedAt: Date }

export class CreditBureauUnavailableError extends Error {}
export class ApplicantNotFoundError extends Error {}

export interface CreditBureauGateway {
  getCreditScore(applicant: Applicant): Promise<CreditScore>;
}

interface Pending {
  resolve: (score: CreditScore) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export class MessagingCreditBureauGateway implements CreditBureauGateway {
  private readonly pending = new Map<string, Pending>();

  private constructor(
    private readonly bus: MessageBus,
    private readonly replyChannel: string,
    private readonly timeoutMs: number,
  ) {}

  static async create(bus: MessageBus, instanceId: string, timeoutMs = 5_000): Promise<MessagingCreditBureauGateway> {
    const gateway = new MessagingCreditBureauGateway(bus, `credit.score.replies.${instanceId}`, timeoutMs);
    await bus.subscribe(gateway.replyChannel, (m) => gateway.onReply(m));
    return gateway;
  }

  getCreditScore(applicant: Applicant): Promise<CreditScore> {
    const correlationId = randomUUID();
    return new Promise<CreditScore>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(correlationId);
        reject(new CreditBureauUnavailableError(`No credit score reply within ${this.timeoutMs} ms`));
      }, this.timeoutMs);
      this.pending.set(correlationId, { resolve, reject, timer });

      const request = {
        subject: { id: applicant.nationalId, dob: applicant.dateOfBirth },
        product: "consumer-loan",
      };
      this.bus
        .send("credit.score.requests", {
          body: JSON.stringify(request),
          headers: {
            "correlation-id": correlationId,
            "reply-to": this.replyChannel,
            "message-type": "CreditScoreRequest.v1",
          },
        })
        .catch((error: unknown) => {
          clearTimeout(timer);
          this.pending.delete(correlationId);
          reject(new CreditBureauUnavailableError(`Could not send request: ${String(error)}`));
        });
    });
  }

  private onReply(message: BusMessage): void {
    const correlationId = message.headers["correlation-id"];
    const entry = correlationId ? this.pending.get(correlationId) : undefined;
    if (!correlationId || !entry) return; // late or unknown reply; the caller already gave up
    clearTimeout(entry.timer);
    this.pending.delete(correlationId);

    const reply = JSON.parse(message.body) as
      | { status: "ok"; score: number; band: CreditScore["band"] }
      | { status: "not-found" }
      | { status: "error"; reason: string };

    if (reply.status === "ok") entry.resolve({ score: reply.score, band: reply.band, retrievedAt: new Date() });
    else if (reply.status === "not-found") entry.reject(new ApplicantNotFoundError("Bureau has no record"));
    else entry.reject(new CreditBureauUnavailableError(reply.reason));
  }
}
```

El código de negocio se lee como código de negocio:

```typescript
type Decision = { outcome: "approved" | "declined" | "manual-review"; reason: string };

export class LoanApprovalService {
  constructor(private readonly creditBureau: CreditBureauGateway) {}

  async approve(applicant: Applicant, amountCents: number): Promise<Decision> {
    try {
      const { band } = await this.creditBureau.getCreditScore(applicant);
      if (band === "A" || (band === "B" && amountCents <= 2_000_000)) return { outcome: "approved", reason: `band ${band}` };
      if (band === "D") return { outcome: "declined", reason: "band D" };
      return { outcome: "manual-review", reason: `band ${band}` };
    } catch (error) {
      if (error instanceof ApplicantNotFoundError) return { outcome: "manual-review", reason: "no credit file" };
      if (error instanceof CreditBureauUnavailableError) return { outcome: "manual-review", reason: "bureau unavailable" };
      throw error;
    }
  }
}

// In a unit test, no broker is needed.
const stubBureau: CreditBureauGateway = {
  getCreditScore: async () => ({ score: 780, band: "A", retrievedAt: new Date() }),
};
const decision = await new LoanApprovalService(stubBureau).approve(
  { applicantId: "a-1", nationalId: "123-45-6789", dateOfBirth: "1990-04-01" },
  1_500_000,
);
```

La pasarela convierte los resultados a nivel de mensajería en excepciones de dominio. `LoanApprovalService` nunca ve un ID de correlación, un nombre de canal ni un cuerpo JSON, y el formato de mensaje del buró queda confinado a una clase. Una respuesta tardía después de un tiempo de espera agotado se ignora en lugar de provocar una caída, porque a quien llamó ya se le dijo que el buró no estaba disponible.

## Cuándo usarlo

- El código de la aplicación necesita enviar mensajes o hacer solicitud-respuesta por un sistema de mensajería, y quieres la lógica de negocio libre de APIs de mensajería.
- La misma interacción de mensajería se usa desde varios lugares del código.
- Quieres probar unitariamente la lógica de negocio sin un broker.
- Podrías cambiar el broker, la organización de los canales o el formato de los mensajes sin cambiar el código de negocio.
- Quieres ofrecer una API de apariencia síncrona sobre un intercambio asíncrono de solicitud-respuesta, con los tiempos de espera gestionados en un solo lugar.

## Cuándo no usarlo

- La aplicación es en sí un pipeline de procesadores de mensajes (enrutadores, filtros, traductores), donde los mensajes son el dominio. Ocultarlos agrega indirección sin beneficio.
- No puedes modificar la aplicación, o esta debería seguir sin saber nada de mensajería. Un [Adaptador de canal](../adaptador-de-canal/) la conecta desde fuera.
- Necesitas recibir mensajes e invocar lógica de la aplicación. Ese es el trabajo de un [Activador de servicios](../activador-de-servicios/), la contraparte de entrada de la pasarela.
- La pasarela ocultaría la latencia y los modos de fallo que quienes llaman deben gestionar. Si quienes llaman necesitan saber que una operación es asíncrona y puede terminar horas después, modela eso de forma explícita en lugar de disfrazarlo como una llamada a método que devuelve un valor.
- Un framework ya genera la pasarela a partir de una interfaz, como pueden hacerlo Spring Integration y Apache Camel. Úsalo en lugar de escribir la fontanería a mano.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El código de negocio se lee como lógica de dominio, libre de fontanería de mensajería | Una capa más que escribir, nombrar y mantener |
| El código de mensajería vive en un solo lugar y cambia en un solo lugar | Una interfaz de llamada a método puede ocultar la latencia remota y el fallo parcial |
| La lógica de negocio puede probarse con un stub simple | Las pasarelas síncronas retienen recursos mientras esperan las respuestas |
| Los cambios de broker, de canal y de formato se quedan locales | El estado de las solicitudes pendientes vive en memoria y se pierde al reiniciar |
| Los errores de mensajería se vuelven excepciones de dominio con significado | Una pasarela que crece hasta cubrir cada interacción se vuelve un objeto dios |

La tensión central es el encapsulamiento contra la honestidad. Una pasarela es valiosa precisamente porque oculta los detalles de mensajería, y peligrosa cuando oculta el hecho de que una llamada es remota, asíncrona y puede fallar. Mantén la interfaz con forma de dominio y devuelve promesas; haz que los modos de fallo sean parte de la interfaz mediante tipos de error específicos; y dale un tiempo de espera a cada método de solicitud-respuesta. La meta es ocultar cómo ocurre la conversación, no que ocurre.

## Notas de implementación

- **Una pasarela por colaborador.** Agrupa los métodos según el servicio remoto o la capacidad con la que hablan (`CreditBureauGateway`, `InventoryGateway`), no una pasarela para toda la mensajería.
- **Delega la conversión.** Mantén el mapeo entre los objetos de dominio y los cuerpos de los mensajes en un [Mapeador de mensajería](../mapeador-de-mensajería/) para que la pasarela se enfoque en el intercambio en sí.
- **Usa un canal de respuestas privado por instancia**, o uno compartido con consumo selectivo, y relaciona siempre las respuestas con un [Identificador de correlación](../identificador-de-correlación/).
- **Planifica para los reinicios.** Las tablas de pendientes en memoria desaparecen cuando un proceso muere. Si las respuestas no deben perderse, persiste la solicitud y procesa las respuestas con un manejador que no dependa de quien llamó originalmente, al estilo de un [Gestor de procesos](../gestor-de-procesos/).
- **Combínala con patrones de resiliencia.** Un [Tiempo de espera](../tiempo-de-espera/) es obligatorio para la solicitud-respuesta, y un [Interruptor automático](../interruptor-automático/) alrededor del método de la pasarela evita que un buró caído deje atascadas a quienes llaman.
- **Los métodos de disparar y olvidar** deberían devolver igualmente una promesa que se resuelva cuando el broker haya aceptado el mensaje, para que quienes llaman sepan si el envío tuvo éxito.
- **Prueba la pasarela en sí** contra un bus en memoria que pueda entregar las respuestas tarde, fuera de orden o nunca.

## Usos conocidos

- La pasarela de mensajería de Spring Integration genera un proxy a partir de una interfaz de Java; las llamadas a métodos se vuelven mensajes en canales configurados, con canales de respuesta y tiempos de espera opcionales.
- Apache Camel admite el patrón Messaging Gateway mediante la integración de beans y proxies que convierten las llamadas a una interfaz en invocaciones de rutas.
- Muchos equipos escriben a mano clases de pasarela alrededor de los clientes de RabbitMQ, Apache Kafka, Amazon SQS o Azure Service Bus, como en el ejemplo de arriba, a menudo como parte de una arquitectura hexagonal (puertos y adaptadores) donde la interfaz de la pasarela es un puerto.

## Patrones relacionados

- [Pasarela](../pasarela/): el patrón general de Fowler para encapsular el acceso a un sistema externo; la pasarela de mensajería es su forma específica para la mensajería.
- [Mapeador de mensajería](../mapeador-de-mensajería/): convierte objetos de dominio hacia y desde mensajes; las pasarelas normalmente delegan en uno.
- [Activador de servicios](../activador-de-servicios/): la contraparte de entrada que recibe mensajes y llama a servicios de la aplicación.
- [Solicitud-respuesta](../solicitud-respuesta/): el intercambio de mensajes que oculta una pasarela síncrona.
- [Identificador de correlación](../identificador-de-correlación/): cómo relaciona la pasarela las respuestas con las solicitudes.
- [Adaptador de canal](../adaptador-de-canal/): conecta una aplicación con la mensajería desde fuera, sin que la aplicación lo sepa.
- [Extremo de mensajes](../extremo-de-mensajes/): el concepto general de la conexión de una aplicación con un canal; una pasarela es un tipo de extremo.
- [Fachada](../fachada/): el patrón orientado a objetos para simplificar un subsistema; una pasarela es una fachada sobre la API de mensajería.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. El capítulo 10, «Messaging Endpoints», presenta Messaging Gateway.
- Gregor Hohpe y Bobby Woolf, «Messaging Gateway», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/MessagingGateway.html>
- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, «Gateway». <https://martinfowler.com/eaaCatalog/gateway.html>
- Documentación de referencia de Spring Integration, «Messaging Gateways». <https://docs.spring.io/spring-integration/reference/gateway.html>
- Documentación de Apache Camel, «Messaging Gateway». <https://camel.apache.org/components/latest/eips/messaging-gateway.html>
- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. El patrón Facade.
- Alistair Cockburn, «Hexagonal Architecture», 2005. <https://alistair.cockburn.us/hexagonal-architecture/>
- Wikipedia, «Facade pattern». <https://en.wikipedia.org/wiki/Facade_pattern>
