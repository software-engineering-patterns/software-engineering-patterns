---
title: Cadena de responsabilidad
slug: cadena-de-responsabilidad
category: object-oriented-design
kind: pattern
summary: Pasa una solicitud a lo largo de una cadena de objetos manejadores hasta que uno de ellos la resuelve, para que el emisor nunca necesite saber qué manejador va a actuar.
aliases:
  - Cadena de mando
  - Cadena de middleware
  - Chain of Responsibility
  - Middleware chain
tags:
  - gof
  - behavioral
  - decoupling
  - middleware
related:
  - decorador
  - compuesto
  - comando
  - interceptor
  - tuberías-y-filtros
  - hoja-de-ruta
  - enrutador-basado-en-contenido
  - estrategia
---
# Cadena de responsabilidad

## Resumen

La Cadena de responsabilidad alinea una serie de objetos manejadores que comparten una interfaz. Una solicitud entra por la cabeza de la cadena, y cada manejador la atiende o se la pasa al siguiente. El emisor solo habla con el primer manejador, así que puedes agregar, quitar y reordenar las reglas que deciden una solicitud sin tocar el código que la envía.

## También conocido como

Cadena de mando (Chain of Command) es un nombre informal más antiguo. En los frameworks web la misma idea se conoce como middleware, cadena de middleware o cadena de filtros, aunque esas variantes suelen permitir que cada manejador haga algo de trabajo en lugar de detenerse en el primero que reclama la solicitud.

## Intención

Evitar acoplar al emisor de una solicitud con su receptor dando a más de un objeto la oportunidad de atenderla. Encadenar los objetos receptores y pasar la solicitud a lo largo de la cadena hasta que un objeto la atienda. Esa redacción es cercana a la del libro [Design Patterns](https://en.wikipedia.org/wiki/Design_Patterns), y capta las dos ideas que importan: el emisor no elige al receptor, y los receptores están dispuestos en un orden que expresa prioridad.

## Problema

Imagina el servicio de reembolsos de una tienda en línea. Un cliente pide que le devuelvan su dinero, y alguien o algo tiene que decidir. La primera versión era una sola regla: los reembolsos inferiores a 25 $ se aprueban automáticamente y todo lo demás va a un agente de soporte. Luego el negocio creció.

- Los reembolsos por «cambié de opinión» se rechazan después de la ventana de devolución de 30 días, pero los productos dañados se pueden reembolsar en cualquier momento.
- Los clientes marcados por el equipo de fraude deben quedar retenidos en la cola de finanzas, sea cual sea el importe.
- Los agentes de soporte pueden aprobar hasta 150 $ por su cuenta. Por encima de eso, firma un gerente.
- Durante la temporada navideña, la ventana de devolución se extiende a 60 días.

El código que salió de esto es una sola función con una docena de condiciones anidadas:

```typescript
async function decideRefund(req: RefundRequest): Promise<Decision> {
  if (req.reason === "changed-mind" && req.daysSinceDelivery > returnWindowDays()) {
    return { outcome: "rejected", by: "policy", note: "outside return window" };
  }
  const risk = await riskService.score(req.customerId);
  if (risk > 0.8) return { outcome: "escalated", queue: "finance", note: "risk hold" };
  if (req.amountCents <= 2_500 && req.reason !== "not-received") return { outcome: "approved", by: "auto" };
  if (req.amountCents <= 15_000) return { outcome: "approved", by: "support-agent" };
  // ...and the manager rules, the seasonal rules, the marketplace-seller rules
  return { outcome: "escalated", queue: "manager", note: "over agent limit" };
}
```

Cada regla es simple, pero la función no. El orden de las verificaciones es política del negocio (el fraude debe ejecutarse antes de la aprobación automática), y sin embargo está enterrado en el flujo de control. El equipo del marketplace quiere que los vendedores configuren su propio primer paso. Probar el límite de los agentes implica simular el servicio de riesgo. Una gerente de producto pregunta «¿qué pasa con un reembolso de 200 $ por un artículo dañado de un cliente marcado en diciembre?» y nadie puede responder sin leer todo.

## Contexto y fuerzas

- **Varios objetos podrían atender una solicitud, y cuál debe hacerlo se decide en tiempo de ejecución.** El importe, el motivo, el cliente y la temporada importan.
- **El orden expresa política.** Algunas reglas deben ejecutarse antes que otras, y el negocio cambia ese orden.
- **El emisor no debería conocer a los receptores.** Al endpoint de reembolsos no debería importarle si una regla vive en el proceso, llama a un servicio de riesgo o será reemplazada el próximo trimestre.
- **Las reglas van y vienen de forma independiente.** Una regla de temporada debería agregarse en diciembre y quitarse en enero sin editar las demás.
- **Algunas solicitudes podrían no ser atendidas en absoluto.** Necesitas una respuesta explícita para «nadie reclamó esto».
- **La indirección oculta el camino.** Cuando una decisión se reparte entre objetos, averiguar cuál decidió se vuelve una tarea de depuración en sí misma.

## Solución

Dale a cada regla su propio objeto manejador detrás de una interfaz común con un método, como `handle(request)`. Cada manejador guarda una referencia a su sucesor. Cuando llega una solicitud, el manejador revisa si es responsable. Si lo es, devuelve un resultado. Si no, reenvía la solicitud a su sucesor. El cliente construye la cadena una vez, al arrancar o a partir de la configuración, y envía cada solicitud a la cabeza.

Los participantes son:

- **Manejador**: la interfaz para atender solicitudes, más (opcionalmente) el enlace al sucesor.
- **Manejadores concretos**: reglas individuales. Cada uno atiende las solicitudes de las que es responsable y reenvía el resto.
- **Cliente**: monta la cadena y envía las solicitudes a su primer manejador.

La cadena es una [lista enlazada](https://en.wikipedia.org/wiki/Linked_list) de responsables de decidir, y el patrón cambia un gran condicional por muchos pequeños que solo conocen su propio asunto. El [acoplamiento](https://en.wikipedia.org/wiki/Coupling_(computer_programming)) entre emisor y receptor se reduce a una sola referencia a la cabeza de la cadena.

En la práctica son comunes dos formas. En la forma **clásica**, el primer manejador que reclama la solicitud termina el recorrido, como en el ejemplo de reembolsos. En la forma de **pipeline**, usada por el [middleware](https://en.wikipedia.org/wiki/Middleware) HTTP, cada manejador puede hacer algo de trabajo y luego llamar al siguiente, y cualquier manejador puede detenerse antes (por ejemplo, una verificación de autenticación que rechaza una solicitud). Ambas son el mismo patrón; difieren en si reenviar es la excepción o la regla.

## Estructura

```mermaid
classDiagram
    class Client
    class RefundHandler {
        <<interface>>
        +setNext(handler) RefundHandler
        +handle(request) Promise~Decision~
    }
    class BaseRefundHandler {
        <<abstract>>
        -next: RefundHandler
        #passOn(request) Promise~Decision~
    }
    class ReturnWindowPolicy
    class FraudScreen
    class AutoApprove
    class AgentApproval
    class ManagerEscalation
    Client --> RefundHandler : sends to head
    RefundHandler <|.. BaseRefundHandler
    BaseRefundHandler <|-- ReturnWindowPolicy
    BaseRefundHandler <|-- FraudScreen
    BaseRefundHandler <|-- AutoApprove
    BaseRefundHandler <|-- AgentApproval
    BaseRefundHandler <|-- ManagerEscalation
    BaseRefundHandler o--> RefundHandler : next
```

El cliente guarda una referencia solo al primer manejador. Cada manejador concreto extiende una pequeña clase base que guarda al sucesor y ofrece un auxiliar `passOn`. Una solicitud viaja de `ReturnWindowPolicy` a `FraudScreen` a `AutoApprove` y así sucesivamente hasta que uno de ellos devuelve una decisión. `ManagerEscalation` está al final como comodín, para que toda solicitud reciba una respuesta.

## Ejemplo

Primero los tipos de dominio. Una unión discriminada hace explícito cada resultado posible:

```typescript
type RefundReason = "damaged" | "late" | "changed-mind" | "not-received";

interface RefundRequest {
  id: string;
  orderId: string;
  customerId: string;
  amountCents: number;
  reason: RefundReason;
  daysSinceDelivery: number;
}

type Decision =
  | { outcome: "approved"; by: string }
  | { outcome: "rejected"; by: string; note: string }
  | { outcome: "escalated"; queue: "manager" | "finance"; note: string };

interface RefundHandler {
  setNext(next: RefundHandler): RefundHandler;
  handle(request: RefundRequest): Promise<Decision>;
}

abstract class BaseRefundHandler implements RefundHandler {
  private next?: RefundHandler;

  setNext(next: RefundHandler): RefundHandler {
    this.next = next;
    return next; // returning the successor allows a.setNext(b).setNext(c)
  }

  protected passOn(request: RefundRequest): Promise<Decision> {
    if (this.next) return this.next.handle(request);
    return Promise.resolve({ outcome: "escalated", queue: "manager", note: "no rule matched" });
  }

  abstract handle(request: RefundRequest): Promise<Decision>;
}
```

Cada regla es una clase pequeña que solo conoce su propia condición:

```typescript
class ReturnWindowPolicy extends BaseRefundHandler {
  constructor(private readonly windowDays: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.reason === "changed-mind" && req.daysSinceDelivery > this.windowDays) {
      return { outcome: "rejected", by: "policy", note: `outside ${this.windowDays}-day return window` };
    }
    return this.passOn(req);
  }
}

interface RiskService { score(customerId: string): Promise<number> }

class FraudScreen extends BaseRefundHandler {
  constructor(private readonly risk: RiskService, private readonly threshold: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    const score = await this.risk.score(req.customerId);
    if (score >= this.threshold) {
      return { outcome: "escalated", queue: "finance", note: `risk score ${score.toFixed(2)}` };
    }
    return this.passOn(req);
  }
}

class AutoApprove extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    // "Not received" needs a carrier check, so it never auto-approves.
    if (req.amountCents <= this.limitCents && req.reason !== "not-received") {
      return { outcome: "approved", by: "auto" };
    }
    return this.passOn(req);
  }
}

class AgentApproval extends BaseRefundHandler {
  constructor(private readonly limitCents: number) { super(); }

  async handle(req: RefundRequest): Promise<Decision> {
    if (req.amountCents <= this.limitCents) return { outcome: "approved", by: "support-agent" };
    return this.passOn(req);
  }
}

class ManagerEscalation extends BaseRefundHandler {
  async handle(req: RefundRequest): Promise<Decision> {
    return { outcome: "escalated", queue: "manager", note: `${req.amountCents / 100} USD needs sign-off` };
  }
}
```

El cliente monta la cadena una vez. El orden en este código es la política, y se lee de arriba abajo:

```typescript
const risk: RiskService = {
  score: async (customerId) => (customerId.startsWith("watch-") ? 0.93 : 0.12),
};

function buildRefundChain(season: "regular" | "holiday"): RefundHandler {
  const head = new ReturnWindowPolicy(season === "holiday" ? 60 : 30);
  head
    .setNext(new FraudScreen(risk, 0.8))
    .setNext(new AutoApprove(2_500))
    .setNext(new AgentApproval(15_000))
    .setNext(new ManagerEscalation());
  return head;
}

const refunds = buildRefundChain("regular");

console.log(await refunds.handle({
  id: "rf-1001", orderId: "ord-77", customerId: "c-42",
  amountCents: 1_899, reason: "damaged", daysSinceDelivery: 3,
})); // { outcome: "approved", by: "auto" }

console.log(await refunds.handle({
  id: "rf-1002", orderId: "ord-78", customerId: "watch-9",
  amountCents: 9_000, reason: "late", daysSinceDelivery: 1,
})); // { outcome: "escalated", queue: "finance", note: "risk score 0.93" }
```

Cambiar a la política navideña es una cadena distinta, no un conjunto distinto de sentencias `if`. La respuesta a la pregunta de la gerente de producto ahora está en un solo lugar: recorre la lista.

En TypeScript a menudo no necesitas clases. Una función que recibe la solicitud y un callback `next` es la forma de pipeline del mismo patrón, y así funcionan Express, Koa y frameworks similares:

```typescript
type Next<Req, Res> = (req: Req) => Promise<Res>;
type Middleware<Req, Res> = (req: Req, next: Next<Req, Res>) => Promise<Res>;

function compose<Req, Res>(handlers: Middleware<Req, Res>[], last: Next<Req, Res>): Next<Req, Res> {
  return handlers.reduceRight<Next<Req, Res>>((next, handler) => (req) => handler(req, next), last);
}

const timing: Middleware<RefundRequest, Decision> = async (req, next) => {
  const started = performance.now();
  const decision = await next(req);
  console.log(`refund ${req.id}: ${decision.outcome} in ${(performance.now() - started).toFixed(1)} ms`);
  return decision;
};

const autoApprove = (limitCents: number): Middleware<RefundRequest, Decision> =>
  async (req, next) => (req.amountCents <= limitCents ? { outcome: "approved", by: "auto" } : next(req));

const decide = compose<RefundRequest, Decision>(
  [timing, autoApprove(2_500)],
  async (req) => ({ outcome: "escalated", queue: "manager", note: `review ${req.id}` }),
);
```

`timing` siempre reenvía y envuelve el resultado, mientras que `autoApprove` detiene el recorrido cuando puede decidir. Ambos encajan en la misma firma, y eso es lo que hace tan fácil mezclar y reordenar el middleware.

## Cuándo usarlo

- Más de un objeto puede atender una solicitud, y el correcto depende del contenido de la solicitud o de condiciones en tiempo de ejecución.
- El orden en que se prueban las reglas es en sí mismo una política que cambia, como límites de aprobación, precedencia de descuentos o clasificación de tickets de soporte.
- Quieres agregar o quitar reglas (de temporada, por inquilino, por bandera de funcionalidad) sin editar al emisor ni a las demás reglas.
- Estás construyendo un pipeline de solicitudes donde pasos transversales (autenticación, logging, verificación de tasa, compresión) envuelven a un manejador central, como en el middleware HTTP.
- Los eventos deberían propagarse de un objeto específico a otros más generales hasta que algo los atienda, como un clic en la interfaz que viaja de un botón a su panel y a su ventana.

## Cuándo no usarlo

- Un campo selecciona exactamente un manejador. Una tabla de búsqueda o un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) elige al receptor directamente, sin preguntarle a cada candidato por turno.
- Cada solicitud debe procesarse por cada paso en un orden fijo y ninguno puede detenerse antes. Eso es [Tuberías y filtros](../tuberías-y-filtros/), y modelarlo como cadena agrega código repetitivo de reenvío sin beneficio.
- La secuencia de pasos difiere por mensaje y debería viajar con él. Una [Hoja de ruta](../hoja-de-ruta/) adjunta el itinerario al mensaje en lugar de fijarlo en el cableado.
- Hay dos o tres reglas estables. Una secuencia corta de `if`/`else` es más clara, más fácil de depurar y muestra toda la política en una pantalla.
- Necesitas una respuesta garantizada y no puedes permitirte que la solicitud «se caiga del final». Si no puedes diseñar un manejador terminal o un valor predeterminado, el riesgo principal del patrón se vuelve tu riesgo principal.
- La latencia importa y la cadena es larga. Recorrer veinte manejadores, algunos de los cuales llaman a servicios remotos, se acumula; precalcula o indexa en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El emisor solo conoce la cabeza de la cadena, no a los receptores | No hay garantía de que una solicitud se atienda a menos que agregues un manejador terminal |
| Cada regla vive en su propia unidad pequeña y fácil de probar | El camino de la decisión se reparte entre objetos y es difícil de ver en un depurador |
| Las reglas se pueden agregar, quitar o reordenar cambiando el cableado | Los errores de orden son sutiles: una regla amplia colocada al principio oculta en silencio a las posteriores |
| Las cadenas se pueden construir a partir de la configuración, por inquilino o por temporada | Las cadenas largas agregan latencia y profundidad de pila |
| La variante de pipeline compone limpiamente las preocupaciones transversales | Los manejadores que mutan la solicitud hacen que la cadena dependa del orden de formas difíciles de razonar |

La tensión central está entre la flexibilidad de la disposición y la visibilidad del resultado. Una sola función muestra cada regla y su orden a la vez; una cadena permite que cada regla evolucione de forma independiente, pero convierte «¿quién decidió esto?» en una pregunta que tienes que responder con logging o trazas. El patrón compensa cuando las reglas cambian más a menudo de lo que la gente necesita leer toda la política, y cuando haces del código que monta la cadena el lugar legible donde vive el orden de la política.

## Notas de implementación

- **Ten siempre un manejador terminal.** Un comodín al final (escalar, rechazar o devolver un resultado de «no atendido») evita que las solicitudes desaparezcan. Si prefieres un centinela, usa un [Objeto nulo](../objeto-nulo/) como sucesor predeterminado.
- **Registra quién decidió.** Incluye el nombre del manejador en el resultado, como hacen arriba los campos `by` y `queue`, o emite una línea de log o un span de traza por manejador. Depurar una cadena sin esto es adivinar.
- **Mantén el montaje en un solo lugar.** Construye las cadenas en una función de fábrica o a partir de la configuración. Una cadena cuyos eslabones se fijan en muchos módulos es imposible de leer.
- **Decide si los manejadores pueden mutar la solicitud.** Las solicitudes de solo lectura hacen independientes a los manejadores. Si los manejadores posteriores necesitan datos calculados por los anteriores, adjúntalos explícitamente (por ejemplo, un objeto de contexto con campos tipados) en lugar de mutar estado compartido.
- **Cuidado con los ciclos.** Construir una cadena con `setNext` permite enlazar un manejador consigo mismo o con uno anterior, lo que hace un bucle infinito. Construirla a partir de un array, como hace `compose`, lo evita.
- **Usa al padre como sucesor.** En estructuras con forma de árbol, el libro del GoF sugiere que el padre de un componente actúe como su sucesor, que es como funcionan la propagación de eventos de interfaz y los sistemas de ayuda. Esto empareja el patrón con el [Compuesto](../compuesto/).
- **Prueba cada manejador por separado y la cadena completa.** Un manejador se puede probar con un sucesor falso que registra si se le llamó. Conserva algunas pruebas guiadas por tablas sobre la cadena montada para fijar el orden.
- **Distínguelo del Decorador.** Un [Decorador](../decorador/) siempre delega y agrega comportamiento alrededor de la llamada; un manejador de la cadena puede decidir no delegar. El middleware queda en medio, por eso a menudo se describe con ambos nombres.

## Usos conocidos

- Express y Koa, los frameworks web de Node.js, estructuran el manejo de solicitudes como una cadena de funciones middleware que reciben un callback `next`.
- ASP.NET Core construye su pipeline de solicitudes con componentes de middleware, cada uno de los cuales puede pasar la solicitud o cortarla.
- La API de Servlets de Jakarta (antes Java) define `Filter` y `FilterChain`, donde cada filtro llama a `chain.doFilter` para continuar.
- Los [eventos del DOM](https://en.wikipedia.org/wiki/DOM_events) se propagan desde el elemento objetivo hacia arriba por sus ancestros hasta que un listener detiene la propagación.
- El [manejo de excepciones](https://en.wikipedia.org/wiki/Exception_handling) en la mayoría de los lenguajes sube por la pila de llamadas hasta que un manejador coincidente atrapa la excepción, una cadena construida por el entorno de ejecución.
- El libro Design Patterns cita la ayuda contextual en los toolkits de interfaz de usuario, donde una solicitud de ayuda viaja de un widget a sus contenedores hasta que uno tiene ayuda que mostrar.

## Patrones relacionados

- [Decorador](../decorador/): estructuralmente similar, pero un decorador siempre reenvía y agrega comportamiento; un manejador de la cadena puede detener la solicitud.
- [Compuesto](../compuesto/): el padre de un componente a menudo sirve como su sucesor, lo que da un comportamiento de propagación a través de un árbol.
- [Comando](../comando/): las solicitudes que pasan por una cadena suelen ser objetos comando, lo que facilita registrarlas, encolarlas o reintentarlas.
- [Interceptor](../interceptor/): los frameworks exponen puntos de intercepción que suelen implementarse como una cadena de manejadores.
- [Tuberías y filtros](../tuberías-y-filtros/): cada filtro procesa cada elemento en secuencia; una cadena normalmente permite que un manejador reclame la solicitud.
- [Hoja de ruta](../hoja-de-ruta/): el mensaje lleva su propia lista de pasos, en lugar de que los pasos estén cableados en el sistema.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): inspecciona el mensaje una vez y lo envía directamente a un receptor, en lugar de ofrecérselo a cada manejador por turno.
- [Estrategia](../estrategia/): un cliente elige un algoritmo de antemano; una cadena deja que los candidatos decidan entre ellos.

## Referencias y lecturas adicionales

- Erich Gamma, Richard Helm, Ralph Johnson y John Vlissides, *Design Patterns: Elements of Reusable Object-Oriented Software*, Addison-Wesley, 1994. La entrada original del catálogo para Chain of Responsibility.
- Eric Freeman y Elisabeth Robson, *Head First Design Patterns*, 2.ª edición, O'Reilly Media, 2020. Trata Chain of Responsibility en el apéndice de patrones restantes.
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Routing Slip y Content-Based Router, los primos de mensajería de este patrón. <https://www.enterpriseintegrationpatterns.com/>
- Microsoft, «ASP.NET Core Middleware», Microsoft Learn. <https://learn.microsoft.com/en-us/aspnet/core/fundamentals/middleware/>
- Express, «Using middleware». <https://expressjs.com/en/guide/using-middleware.html>
- Refactoring.Guru, «Chain of Responsibility». <https://refactoring.guru/design-patterns/chain-of-responsibility>
- Wikipedia, «Chain-of-responsibility pattern». <https://en.wikipedia.org/wiki/Chain-of-responsibility_pattern>
