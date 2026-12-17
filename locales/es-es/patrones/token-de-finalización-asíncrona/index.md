---
title: Token de finalización asíncrona
slug: token-de-finalización-asíncrona
category: concurrency
kind: pattern
summary: Envía un token opaco con cada solicitud asíncrona, haz que el servicio lo devuelva sin cambios con el resultado, y úsalo para encontrar el estado y el manejador exactos que deben procesar esa finalización.
aliases:
  - Demultiplexación activa
  - ACT
  - Asynchronous Completion Token
  - Active Demultiplexing
tags:
  - posa2
  - asynchronous-io
  - demultiplexing
  - request-response
related:
  - proactor
  - identificador-de-correlación
  - futuro-y-promesa
  - dirección-de-retorno
  - solicitud-respuesta-asíncrona
  - reactor
  - solicitud-respuesta
---
# Token de finalización asíncrona

## Resumen

Cuando un cliente lanza muchas solicitudes asíncronas, los resultados devuelven después, en cualquier orden, a menudo mediante un solo callback o canal compartido. Un token de finalización asíncrona (ACT, por sus siglas en inglés) es un valor pequeño que el cliente adjunta a cada solicitud y que el servicio devuelve sin tocar con el resultado. El cliente eligió el token para que lleve directo al estado y al manejador de esa solicitud, lo que hace que procesar cada finalización sea barato y sin ambigüedades.

## También conocido como

Demultiplexación activa (Active Demultiplexing), ACT. Las APIs de los sistemas operativos usan nombres como «completion key», «user data» o «cookie» para la misma idea.

## Intención

Permitir que un cliente asocie la finalización de una operación asíncrona con el contexto en el que se inició, de forma eficiente y sin que el servicio necesite entender ese contexto.

## Problema

Una tienda en línea revisa cada pedido con un servicio externo de puntuación de fraude antes de cobrar la tarjeta. Para mantener rápido el checkout, el servicio de pedidos mantiene una conexión multiplexada de vida larga con el servicio de puntuación y envía las solicitudes a medida que llegan los pedidos, sin esperar las respuestas anteriores. El servicio de puntuación ejecuta sus modelos en paralelo, así que los veredictos devuelven fuera de orden: un pedido simple puede puntuarse en 40 ms, mientras que uno que dispara una consulta de huella del dispositivo tarda 900 ms.

Todos los veredictos llegan mediante un solo callback de «mensaje recibido». El callback tiene que responder rápido una pregunta: *¿para qué pedido es este veredicto, y qué debe pasar después?* El primer intento emparejaba usando el eco que la respuesta hacía del total del pedido y la huella de la tarjeta, lo que se rompió el día en que dos pedidos del mismo cliente tuvieron el mismo total. El segundo intento enviaba el ID del pedido y lo buscaba en un mapa de pedidos pendientes, lo que funciona pero le filtra un identificador interno a un tercero, no distingue dos intentos de revisión del mismo pedido (un reintento después de un tiempo de espera agotado) y falla en silencio cuando un veredicto tardío del primer intento llega después de que el segundo ya se respondió.

Lo que el cliente necesita es un valor que controle por completo, que identifique un *intento*, no una entidad de negocio, que el servicio lleve consigo sin interpretarlo y que lleve a la continuación correcta en tiempo constante.

## Contexto y fuerzas

- **Las finalizaciones están desacopladas de las iniciaciones.** Los resultados llegan en otra pila de llamadas, a menudo mediante un solo manejador compartido, y posiblemente en otro orden.
- **Cada solicitud tiene su propia continuación.** El cliente debe reanudar la pieza de trabajo correcta con el estado local correcto: el pedido, la sesión del cliente, el conteo de reintentos.
- **El servicio no debería conocer los detalles internos del cliente.** Exponer identificadores o estructuras de datos internas acopla el servicio al cliente y puede filtrar información.
- **La demultiplexación debe ser rápida.** Un cliente ocupado maneja miles de finalizaciones por segundo; buscar en una lista o analizar la respuesta para identificarla es demasiado lento y frágil.
- **Las finalizaciones desactualizadas ocurren.** Los tiempos de espera, las cancelaciones y los reintentos significan que un resultado puede llegar para una solicitud a la que el cliente ya renunció.
- **El token viaja a través de una frontera.** Lo que sea que envíe el cliente, el servicio, o una persona atacante, puede devolver otra cosa.

## Solución

Antes de iniciar una operación asíncrona, el cliente crea un token de finalización que identifica el estado y la acción necesarios para procesar el resultado. Pasa el token junto con la solicitud. El servicio guarda el token junto con el trabajo, nunca lo interpreta, y lo devuelve sin cambios con el resultado. Cuando llega la finalización, el cliente usa el token para ubicar directamente el estado y la acción y los ejecuta.

Los participantes son:

- **Servicio**: ofrece operaciones asíncronas y promete devolver el token con cada finalización.
- **Cliente (iniciador)**: arranca las operaciones, crea un token por operación y procesa las finalizaciones.
- **Token de finalización asíncrona**: un valor que es opaco para el servicio. Puede ser un puntero, un índice en una tabla, una cadena corta o un valor estructurado con una revisión de integridad.
- **Manejador de finalización**: el estado y la acción del lado del cliente a los que lleva el token.

El token es la mitad [opaca](https://en.wikipedia.org/wiki/Opaque_data_type) de un contrato: el cliente puede poner cualquier cosa en él, y el servicio no puede hacer nada con él excepto devolverlo. Contrasta esto con una [Clave de idempotencia](../clave-de-idempotencia/), que el servicio *sí* interpreta para detectar duplicados, y con la URL de estatus de la [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/), que el *servicio* emite para que el cliente la sondee. Un ACT fluye en el otro sentido: el cliente lo emite para su propio beneficio.

## Estructura

```mermaid
sequenceDiagram
    participant C as Client
    participant T as Completion table
    participant S as Service
    C->>T: register(handler for order A) returns token "3.7"
    C->>S: request(payload A, token "3.7")
    C->>T: register(handler for order B) returns token "4.2"
    C->>S: request(payload B, token "4.2")
    S-->>C: result(verdict B, token "4.2")
    C->>T: complete("4.2") runs handler for B
    S-->>C: result(verdict A, token "3.7")
    C->>T: complete("3.7") runs handler for A
```

El cliente registra un manejador antes de enviar cada solicitud y obtiene un token. El servicio responde B antes que A, pero cada respuesta lleva su token, así que el único camino de recepción del cliente busca cada uno y ejecuta el manejador correcto. Nada en el servicio depende de lo que significan los tokens.

## Ejemplo

El ejemplo codifica cada token como un índice de casilla más un número de generación. El índice da búsqueda en tiempo constante, que es lo que significa «demultiplexación activa». La generación hace que un token sea de un solo uso, así que una respuesta tardía de un intento que ya agotó su tiempo de espera no puede completar una solicitud más nueva que reutilizó la misma casilla.

```typescript
type Outcome<T> = { ok: true; value: T } | { ok: false; error: Error };
type CompletionHandler<T> = (outcome: Outcome<T>) => void;

interface Slot<T> {
  generation: number;
  handler: CompletionHandler<T> | null;
  timer: ReturnType<typeof setTimeout> | undefined;
}

export class CompletionTable<T> {
  private readonly slots: Slot<T>[] = [];
  private readonly free: number[] = [];

  register(handler: CompletionHandler<T>, timeoutMs: number): string {
    const index = this.free.pop() ?? this.slots.push({ generation: 0, handler: null, timer: undefined }) - 1;
    const slot = this.slots[index]!;
    slot.generation++;
    slot.handler = handler;
    const token = `${index}.${slot.generation}`;
    slot.timer = setTimeout(
      () => this.complete(token, { ok: false, error: new Error(`no reply within ${timeoutMs} ms`) }),
      timeoutMs,
    );
    return token;
  }

  // Returns false for stale, duplicate, or malformed tokens.
  complete(token: string, outcome: Outcome<T>): boolean {
    const match = /^(\d+)\.(\d+)$/.exec(token);
    if (!match) return false;
    const slot = this.slots[Number(match[1])];
    if (!slot || slot.generation !== Number(match[2]) || !slot.handler) return false;

    const handler = slot.handler;
    slot.handler = null;
    clearTimeout(slot.timer);
    this.free.push(Number(match[1]));
    handler(outcome);
    return true;
  }

  get inFlight(): number {
    return this.slots.length - this.free.length;
  }
}
```

El cliente de revisión de fraude usa la tabla. El servicio solo ve el token y la carga útil de la puntuación; el ID del pedido y todo lo demás que necesita el cliente se quedan del lado del cliente, capturados en el manejador:

```typescript
interface ScoreRequest {
  clientToken: string; // opaque to the service, echoed back verbatim
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

interface ScoreResponse {
  clientToken: string;
  status: "scored" | "error";
  riskScore?: number; // 0..1
  reason?: string;
}

export interface ScoringChannel {
  send(request: ScoreRequest): void;
  onResponse(listener: (response: ScoreResponse) => void): void;
}

interface Order {
  id: string;
  amountCents: number;
  currency: string;
  cardFingerprint: string;
  ipAddress: string;
}

export type Verdict = { orderId: string; decision: "approve" | "review" | "decline"; riskScore: number };

export class FraudScreeningClient {
  private readonly pending = new CompletionTable<number>();

  constructor(private readonly channel: ScoringChannel, private readonly timeoutMs = 2_000) {
    channel.onResponse((response) => {
      const outcome: Outcome<number> =
        response.status === "scored" && typeof response.riskScore === "number"
          ? { ok: true, value: response.riskScore }
          : { ok: false, error: new Error(response.reason ?? "scoring failed") };
      if (!this.pending.complete(response.clientToken, outcome)) {
        console.warn(`ignored reply with stale or unknown token ${response.clientToken}`);
      }
    });
  }

  screen(order: Order): Promise<Verdict> {
    return new Promise((resolve, reject) => {
      const token = this.pending.register((outcome) => {
        if (!outcome.ok) return reject(outcome.error);
        const riskScore = outcome.value;
        const decision = riskScore < 0.3 ? "approve" : riskScore < 0.8 ? "review" : "decline";
        resolve({ orderId: order.id, decision, riskScore });
      }, this.timeoutMs);

      this.channel.send({
        clientToken: token,
        amountCents: order.amountCents,
        currency: order.currency,
        cardFingerprint: order.cardFingerprint,
        ipAddress: order.ipAddress,
      });
    });
  }
}
```

Para verlo funcionar sin red, aquí hay un canal en memoria que responde después de un retraso aleatorio, así que las respuestas devuelven fuera de orden:

```typescript
class SimulatedScoringService implements ScoringChannel {
  private listener: ((response: ScoreResponse) => void) | null = null;

  send(request: ScoreRequest): void {
    const riskScore = Math.min(1, request.amountCents / 200_000);
    setTimeout(
      () => this.listener?.({ clientToken: request.clientToken, status: "scored", riskScore }),
      Math.random() * 300,
    );
  }

  onResponse(listener: (response: ScoreResponse) => void): void {
    this.listener = listener;
  }
}

const client = new FraudScreeningClient(new SimulatedScoringService());
const orders: Order[] = [
  { id: "ord-1001", amountCents: 4_500, currency: "USD", cardFingerprint: "fp-a", ipAddress: "203.0.113.7" },
  { id: "ord-1002", amountCents: 95_000, currency: "USD", cardFingerprint: "fp-b", ipAddress: "198.51.100.4" },
  { id: "ord-1003", amountCents: 180_000, currency: "USD", cardFingerprint: "fp-c", ipAddress: "192.0.2.15" },
];

const verdicts = await Promise.all(orders.map((order) => client.screen(order)));
console.table(verdicts); // each verdict carries the right orderId, whatever the reply order
```

El método público `screen` devuelve una promesa, que es como la mayoría de quienes llaman en TypeScript quieren consumir el trabajo asíncrono. Debajo de la promesa, el ACT está haciendo la demultiplexación. Esa disposición en capas es común: las implementaciones de [Futuro y promesa](../futuro-y-promesa/) en las bibliotecas RPC casi siempre mantienen una tabla indexada por un ID de solicitud que el servidor devuelve como eco.

## Cuándo usarlo

- Un cliente emite muchas solicitudes asíncronas concurrentes y recibe las finalizaciones mediante un solo callback, cola o conexión compartidos.
- Las finalizaciones pueden llegar fuera de orden, o el servicio multiplexa muchas solicitudes sobre un solo canal.
- Cada finalización debe reanudar una pieza específica del estado del cliente, y encontrar ese estado inspeccionando la respuesta sería lento o ambiguo.
- No quieres que el servicio dependa de, ni vea, tus identificadores y estructuras de datos internas.
- Las finalizaciones tardías o duplicadas son posibles y deben detectarse e ignorarse de forma segura.
- Estás diseñando una API asíncrona y quieres que quienes llaman puedan adjuntar su propio contexto a las solicitudes.

## Cuándo no usarlo

- Cada solicitud ya tiene su propio camino de finalización dedicado, como una promesa por solicitud HTTP en su propia conexión. El entorno de ejecución está demultiplexando por ti.
- Las operaciones terminan de forma síncrona o estrictamente en orden, así que la siguiente finalización siempre le pertenece a la solicitud pendiente más vieja.
- El identificador debe tener significado entre muchos sistemas, para el trazado, la auditoría o el enrutamiento de mensajes. Eso es un [Identificador de correlación](../identificador-de-correlación/), que leen varias partes, en lugar de un token privado que solo interpreta el iniciador.
- El servicio necesita interpretar el valor, por ejemplo, para eliminar reintentos duplicados. Usa una [Clave de idempotencia](../clave-de-idempotencia/), con un contrato que el servicio entienda.
- El servicio no es de confianza y el token apuntaría a memoria. Nunca dejes que un puntero en bruto o un índice sin revisar cruce una frontera de confianza.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Búsqueda en tiempo constante del estado de finalización, sin buscar ni analizar respuestas | El cliente debe gestionar la vida del token, incluidos los tiempos de espera y la limpieza |
| El servicio permanece ignorante de las estructuras de datos del cliente | Un servicio con errores u hostil puede devolver tokens equivocados o falsificados |
| Los tokens pequeños pueden llevar a un estado del cliente arbitrariamente rico | Los tokens que son punteros o índices en bruto son peligrosos si no se validan |
| Un intento, un token: los reintentos y las respuestas tardías se pueden distinguir | Depurar es más difícil porque los tokens no significan nada en los registros del servicio |
| Funciona con cualquier transporte: llamadas al sistema, sockets, colas, incluso formularios en papel | Los tokens atados al estado en memoria no sobreviven a un reinicio del cliente |

La tensión central está entre la eficiencia y la seguridad. El token más rápido es un puntero directo al manejador, que usaban las implementaciones originales de C y C++. También es el más peligroso: si el servicio lo corrompe o una respuesta llega después de que el estado se liberó, el cliente sigue un puntero colgante. El diseño con contador de generación del ejemplo conserva la búsqueda en tiempo constante mientras hace cada token de un solo uso y verificable. Cuando el servicio está fuera de tu frontera de confianza, ve más lejos y haz los tokens imposibles de adivinar o fírmalos.

## Notas de implementación

- **Elige una representación según la frontera de confianza.** Dentro de un proceso o con el kernel, un puntero o un índice está bien. A través de una red, usa un índice más generación, una cadena aleatoria o un valor firmado, y valídalo antes de usarlo.
- **Haz los tokens de un solo uso.** Quita o invalida la entrada cuando se procese la finalización, para que los duplicados y las respuestas tardías se detecten en lugar de enrutarse mal.
- **Ponle tiempo de espera a cada entrada.** Un servicio que nunca responde fuga entradas de la tabla para siempre. Combina cada registro con un tiempo de espera, y trata el tiempo de espera agotado como una finalización.
- **Captura el estado en el manejador, no en el token.** Mantén pequeño el token y deja que lleve a un closure o a un objeto que guarde el pedido, la sesión y el conteo de reintentos.
- **Libera los recursos en cada camino.** El éxito, el error, el tiempo de espera agotado y la cancelación deben liberar la casilla y los búferes asociados con la operación.
- **Registra los tokens en ambos lados.** Aunque el servicio no interprete el token, registrarlo en ambos lados hace posible la depuración entre sistemas.
- **Prueba el reordenamiento y la pérdida.** Un servicio falso que responde fuera de orden, dos veces, tarde o nunca atrapa rápido la mayoría de los errores de manejo de tokens.

## Usos conocidos

- Los I/O completion ports de Windows devuelven una completion key por descriptor y el puntero `OVERLAPPED` que se pasó al iniciar la operación; las aplicaciones comúnmente incrustan la estructura `OVERLAPPED` en un objeto más grande por operación.
- io_uring de Linux lleva un campo `user_data` de 64 bits de cada entrada de la cola de envío a su entrada de la cola de finalización, y `epoll` devuelve el valor `epoll_data` registrado con cada descriptor de archivo.
- JSON-RPC 2.0 exige que el servidor devuelva en su respuesta el `id` de la solicitud elegido por el cliente, lo que permite que los clientes emparejen las respuestas sobre una conexión.
- El ORB CORBA TAO usa números de secuencia de las solicitudes como ACTs para enrutar las respuestas de una conexión multiplexada al hilo del cliente que espera.
- Las empresas de paquetería permiten que quienes envían llenen un campo de referencia de texto libre que devuelve en la factura; los autores del patrón lo citan como un ACT en papel.

## Patrones relacionados

- [Proactor](../proactor/): los eventos de finalización en un Proactor se enrutan a los manejadores usando ACTs.
- [Identificador de correlación](../identificador-de-correlación/): la contraparte de mensajería; también empareja respuestas con solicitudes, pero normalmente es compartido y tiene significado para varios sistemas, mientras que un ACT es privado del iniciador.
- [Futuro y promesa](../futuro-y-promesa/): la abstracción del lado del cliente que con más frecuencia se construye sobre una tabla de ACTs.
- [Dirección de retorno](../dirección-de-retorno/): le dice al servicio *a dónde* enviar la respuesta; el ACT le dice al cliente *para qué* es la respuesta.
- [Solicitud-respuesta asíncrona](../solicitud-respuesta-asíncrona/): el servicio emite un token de estatus para que el cliente lo sondee, el sentido inverso de un ACT.
- [Reactor](../reactor/): los despachadores basados en disponibilidad también llevan datos de usuario con cada registro, una forma simple de ACT.
- [Solicitud-respuesta](../solicitud-respuesta/): el intercambio de mensajería en el que se necesitan ACTs o identificadores de correlación.

## Referencias y lecturas adicionales

- Douglas C. Schmidt, Michael Stal, Hans Rohnert y Frank Buschmann, *Pattern-Oriented Software Architecture, Volume 2: Patterns for Concurrent and Networked Objects*, Wiley, 2000. La entrada canónica de catálogo. <https://www.dre.vanderbilt.edu/~schmidt/POSA/POSA2/>
- Irfan Pyarali, Tim Harrison y Douglas C. Schmidt, «Asynchronous Completion Token: An Object Behavioral Pattern for Efficient Asynchronous Event Handling», en Robert Martin, Dirk Riehle y Frank Buschmann (editores), *Pattern Languages of Program Design 3*, Addison-Wesley, 1997. Una versión posterior está disponible con el autor. <https://www.dre.vanderbilt.edu/~schmidt/PDF/ACT.pdf>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Consulta «Correlation Identifier». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/CorrelationIdentifier.html>
- Microsoft, «I/O Completion Ports», documentación de Win32. <https://learn.microsoft.com/en-us/windows/win32/fileio/i-o-completion-ports>
- Microsoft, «OVERLAPPED structure», documentación de Win32. <https://learn.microsoft.com/en-us/windows/win32/api/minwinbase/ns-minwinbase-overlapped>
- Linux man-pages, «io_uring(7)». <https://man7.org/linux/man-pages/man7/io_uring.7.html>
- JSON-RPC Working Group, «JSON-RPC 2.0 Specification». <https://www.jsonrpc.org/specification>
