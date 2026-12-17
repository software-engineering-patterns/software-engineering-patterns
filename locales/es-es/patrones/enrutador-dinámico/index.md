---
title: Enrutador dinámico
slug: enrutador-dinámico
category: enterprise-integration
kind: pattern
summary: Un enrutador cuyas reglas de enrutamiento se construyen y cambian en tiempo de ejecución mediante mensajes de control que envían los propios destinos.
aliases:
  - Enrutador autoconfigurable
  - Dynamic Router
  - Self-Configuring Router
tags:
  - messaging
  - integration
  - routing
  - runtime-configuration
related:
  - enrutador-basado-en-contenido
  - enrutador-de-mensajes
  - bus-de-control
  - lista-de-destinatarios
  - filtro-de-mensajes
  - hoja-de-ruta
  - registro-de-servicios
  - consumidor-selectivo
---
# Enrutador dinámico

## Resumen

Un enrutador dinámico enruta cada mensaje a un destino según reglas de las que no es dueño. Los destinos se anuncian por un canal de control, diciendo «envíame los mensajes que cumplan estas condiciones», y se retiran después de la misma forma. El enrutador conserva esos anuncios en una base de reglas y enruta contra ella, así que puedes agregar, mover o quitar receptores sin volver a desplegar el enrutador.

## También conocido como

Enrutador autoconfigurable (self-configuring router). En algunos frameworks, el nombre «dynamic router» se usa para una idea distinta, un enrutador que calcula el siguiente salto en tiempo de ejecución un paso a la vez; consulta las notas de implementación.

## Intención

Conservar la eficiencia de una sola decisión de enrutamiento central, mientras se permite que el conjunto de destinos y sus responsabilidades cambien en tiempo de ejecución bajo el control de los propios destinos.

## Problema

Una empresa de logística calcula las tarifas de envío mediante motores de tarificación regionales: uno para Norteamérica, uno para la Unión Europea, uno para el Reino Unido y otros nuevos a medida que la empresa se expande. Las solicitudes fluyen por un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) cuya tabla de reglas relaciona los países de destino con el motor correcto.

Eso funcionó mientras había tres motores. Ahora los equipos regionales lanzan motores en sus propios calendarios, dividen regiones («Canadá se mueve a su propio motor el próximo martes») y ejecutan motores temporales durante las migraciones. Cada cambio requiere un pull request contra el enrutador del que es dueño el equipo de plataforma, un despliegue y una sincronización cuidadosa para que el enrutador no envíe solicitudes canadienses a un motor que todavía no está en vivo, ni siga enviándolas a un motor que ya se apagó. Dos veces en un trimestre, una solicitud cayó en una cola dada de baja y se quedó ahí hasta que un cliente se quejó.

El enrutador se volvió el lugar donde chocan los planes de liberación de cada región. El conocimiento de «ahora yo manejo Canadá» le pertenece al motor canadiense, pero la tabla de enrutamiento le pertenece a alguien más.

## Contexto y fuerzas

- **El enrutamiento central es eficiente.** Una decisión por mensaje, tomada en un solo lugar, evita que cada receptor inspeccione y descarte tráfico.
- **El conocimiento central es un cuello de botella.** Un enrutador que debe editarse cada vez que cambia un receptor acopla a cada equipo receptor a un solo proceso de liberación.
- **Los receptores conocen sus propias capacidades.** El equipo que construye el motor sabe qué maneja y cuándo está listo.
- **Los receptores llegan y se van.** Los eventos de escalamiento, las migraciones y las fallas cambian el conjunto de destinos sin que nadie edite la configuración.
- **Las reglas pueden entrar en conflicto.** Dos receptores pueden reclamar los mismos mensajes; el enrutador necesita una política para eso.
- **La base de reglas es estado.** Debe sobrevivir a los reinicios del enrutador y no debe seguir enrutando a receptores que murieron sin despedirse.

## Solución

Dale al enrutador dos entradas: el canal de mensajes normal y un canal de control. Los receptores le envían mensajes de control al enrutador: una suscripción que nombra su canal y describe los mensajes que quieren, y una cancelación de suscripción cuando terminan. El enrutador guarda las suscripciones en una base de reglas y enruta cada mensaje entrante evaluándolo contra las reglas actuales.

Los participantes son:

- **Canal de entrada**: lleva los mensajes que deben enrutarse.
- **Canal de control**: lleva los mensajes de suscripción y de cancelación de los receptores. A menudo es parte de un [Bus de control](../bus-de-control/).
- **Enrutador dinámico**: mantiene la base de reglas a partir de los mensajes de control y enruta cada mensaje contra ella.
- **Base de reglas**: el conjunto actual de pares (criterios, destino), persistido para que sobreviva a los reinicios.
- **Receptores**: se suscriben con sus criterios al arrancar, renuevan si las suscripciones expiran y cancelan la suscripción al apagarse.

Como las reglas llegan como mensajes, deben ser datos, no código: una lista de países, un valor de encabezado, una expresión en un lenguaje restringido. El enrutador las interpreta.

El enrutador también necesita una política de conflictos. Las elecciones comunes son que gane la primera suscripción, que gane la regla más específica, que gane la prioridad declarada más alta, o rechazar de entrada una suscripción que se traslape. La variante de [Lista de destinatarios](../lista-de-destinatarios/) de este patrón envía a cada receptor que coincide en lugar de elegir uno, lo que evita los conflictos cuando difundir es aceptable.

Comparado con sus vecinos: un enrutador basado en contenido tiene el mismo comportamiento de enrutamiento con una tabla de reglas fija; un [Consumidor selectivo](../consumidor-selectivo/) deja que cada receptor filtre un canal compartido, así que no hay ningún enrutador; un [Registro de servicios](../registro-de-servicios/) registra dónde viven los servicios para las llamadas de solicitud/respuesta, que es el primo síncrono de la base de reglas del enrutador dinámico.

## Estructura

```mermaid
sequenceDiagram
    participant CA as Canada engine
    participant NA as North America engine
    participant CC as Control channel
    participant DR as Dynamic Router
    participant IN as Rate requests
    NA->>CC: subscribe(countries=US,CA,MX, channel=rates.na)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>NA: route to rates.na
    CA->>CC: subscribe(countries=CA, priority=10, channel=rates.ca)
    CC->>DR: update rule base
    IN->>DR: request for CA
    DR->>CA: route to rates.ca (higher priority)
```

El motor de Norteamérica se suscribe primero y recibe las solicitudes canadienses. Cuando el nuevo motor de Canadá entra en línea, se suscribe con una regla más estrecha y una prioridad más alta, y el enrutador empieza a enviarle las solicitudes canadienses sin ningún despliegue. Si el motor de Canadá cancela su suscripción o su arrendamiento se agota, el tráfico canadiense devuelve automáticamente a Norteamérica.

## Ejemplo

El enrutador guarda las suscripciones con un arrendamiento. Los receptores deben renovar antes de que el arrendamiento expire, así que un receptor que se cae sin cancelar su suscripción desaparece por sí solo de la base de reglas.

```typescript
interface Message<T> {
  headers: Record<string, string>;
  body: T;
}

interface Channel<T> {
  send(message: Message<T>): Promise<void>;
}

// Rules travel as data over the control channel.
type Criteria =
  | { kind: "header-in"; header: string; values: string[] }
  | { kind: "header-equals"; header: string; value: string };

type ControlMessage =
  | { type: "subscribe"; subscriberId: string; channel: string; criteria: Criteria; priority: number; leaseMs: number }
  | { type: "unsubscribe"; subscriberId: string };

interface Subscription {
  subscriberId: string;
  channel: string;
  criteria: Criteria;
  priority: number;
  expiresAt: number;
}

function matches(criteria: Criteria, headers: Record<string, string>): boolean {
  const actual = headers[criteria.header];
  if (actual === undefined) return false;
  return criteria.kind === "header-in" ? criteria.values.includes(actual) : actual === criteria.value;
}

export class DynamicRouter<T> {
  private readonly rules = new Map<string, Subscription>();

  constructor(
    private readonly resolveChannel: (name: string) => Channel<T>,
    private readonly unroutable: Channel<T>,
    private readonly persist: (rules: Subscription[]) => Promise<void>,
    private readonly now: () => number = Date.now,
  ) {}

  async onControl(message: ControlMessage): Promise<void> {
    if (message.type === "subscribe") {
      this.rules.set(message.subscriberId, {
        subscriberId: message.subscriberId,
        channel: message.channel,
        criteria: message.criteria,
        priority: message.priority,
        expiresAt: this.now() + message.leaseMs,
      });
    } else {
      this.rules.delete(message.subscriberId);
    }
    await this.persist([...this.rules.values()]);
  }

  async route(message: Message<T>): Promise<string | undefined> {
    const now = this.now();
    const candidates = [...this.rules.values()]
      .filter((s) => s.expiresAt > now && matches(s.criteria, message.headers))
      .sort((a, b) => b.priority - a.priority || a.subscriberId.localeCompare(b.subscriberId));

    const winner = candidates[0];
    if (!winner) {
      await this.unroutable.send(message);
      return undefined;
    }
    await this.resolveChannel(winner.channel).send(message);
    return winner.subscriberId;
  }

  restore(saved: Subscription[]): void {
    for (const s of saved) this.rules.set(s.subscriberId, s);
  }
}
```

Cada motor de tarificación se suscribe al arrancar, renueva con un temporizador a una fracción de su arrendamiento y cancela la suscripción en un apagado ordenado. El enrutador en sí nunca aprende nada sobre regiones; solo conoce encabezados, prioridades y nombres de canal.

```typescript
interface RateRequest { shipmentId: string; weightGrams: number; destinationCountry: string }

// Router process
const router = new DynamicRouter<RateRequest>(
  (name) => channel<RateRequest>(name),
  channel<RateRequest>("rates.unroutable"),
  (rules) => ruleStore.save("rate-router", rules),
);
router.restore(await ruleStore.load("rate-router"));
subscribe<ControlMessage>("rates.router.control", (m) => router.onControl(m.body));
subscribe<RateRequest>("rates.requests", async (m) => {
  await router.route(m);
});

// Canada rating engine process
const control = channel<ControlMessage>("rates.router.control");
const LEASE_MS = 30_000;

async function announce(): Promise<void> {
  await control.send({
    headers: {},
    body: {
      type: "subscribe",
      subscriberId: "rating-engine-ca",
      channel: "rates.ca",
      criteria: { kind: "header-in", header: "destination-country", values: ["CA"] },
      priority: 10,
      leaseMs: LEASE_MS,
    },
  });
}

await announce();
const renewal = setInterval(() => void announce(), LEASE_MS / 3);

process.once("SIGTERM", async () => {
  clearInterval(renewal);
  await control.send({ headers: {}, body: { type: "unsubscribe", subscriberId: "rating-engine-ca" } });
});

declare function channel<T>(name: string): Channel<T>;
declare function subscribe<T>(name: string, handler: (message: Message<T>) => Promise<void>): void;
declare const ruleStore: {
  save(key: string, rules: Subscription[]): Promise<void>;
  load(key: string): Promise<Subscription[]>;
};
```

Enrutar por un encabezado (`destination-country`) mantiene barata la evaluación de las reglas y mantiene al enrutador independiente del formato del cuerpo de cada mensaje. El desempate determinista por ID de suscriptor significa que dos enrutadores con la misma base de reglas toman la misma decisión, lo que importa si ejecutas más de una instancia del enrutador.

## Cuándo usarlo

- Los receptores se agregan, se quitan o cambian de alcance con frecuencia, y sus dueños deberían poder hacerlo sin cambiar el enrutador.
- Todavía quieres una sola decisión de enrutamiento por mensaje, en lugar de que cada receptor inspeccione un flujo compartido.
- Los receptores pueden describir lo que manejan con criterios simples basados en datos.
- Ejecutas migraciones o traspasos graduales donde la responsabilidad de un subconjunto de mensajes pasa de un receptor a otro.
- Ya tienes un canal de control o un [Bus de control](../bus-de-control/) y quieres que el enrutamiento participe en él.

## Cuándo no usarlo

- El conjunto de destinos es pequeño y estable. Un [Enrutador basado en contenido](../enrutador-basado-en-contenido/) con una tabla de reglas revisada es más simple y más fácil de razonar.
- Los receptores no son de confianza. Cualquier componente que pueda enviar mensajes de control puede redirigir el tráfico hacia sí mismo, así que el canal de control necesita una autenticación y una autorización que tal vez no tengas.
- Las reglas necesitan código arbitrario. Enviar predicados ejecutables por un canal es un problema de seguridad y de versionado.
- El broker ya admite filtros por suscripción. Dejar que los receptores filtren con un [Consumidor selectivo](../consumidor-selectivo/) o con reglas de suscripción del broker logra un desacoplamiento parecido sin un enrutador a la medida.
- Necesitas que el mismo mensaje llegue a cada receptor interesado. Usa un canal de publicación-suscripción o una [Lista de destinatarios](../lista-de-destinatarios/).

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los receptores cambian el enrutamiento sin despliegues del enrutador | El comportamiento del enrutamiento ya no es visible en el control de versiones |
| Una sola decisión de enrutamiento eficiente por mensaje | La base de reglas es estado que debe persistirse, replicarse y expirar |
| Los receptores caídos salen automáticamente con los arrendamientos | Los tiempos de los arrendamientos crean ventanas donde los mensajes van a un receptor muerto o a ninguna parte |
| Admite traspasos graduales mediante prioridades | Las suscripciones en conflicto necesitan una política clara y documentada |
| Encaja de forma natural con un bus de control y el descubrimiento de servicios | El canal de control es una superficie de ataque sensible para la seguridad |

La tensión central está entre la flexibilidad y la previsibilidad. Un enrutador estático puede revisarse: abres el archivo y sabes a dónde va un mensaje. El comportamiento de un enrutador dinámico depende de las suscripciones que hayan llegado más recientemente, lo cual es poderoso durante las migraciones y confuso durante los incidentes. Compénsalo con visibilidad. Expón la base de reglas actual mediante un extremo de administración, registra cada cambio de suscripción y registra qué regla enrutó cada mensaje (por ejemplo, con un [Historial de mensajes](../historial-de-mensajes/)), para que «¿por qué esto fue para allá?» tenga respuesta.

## Notas de implementación

- **Usa arrendamientos, no solo mensajes de cancelación.** Los procesos se caen sin despedirse. Expirar las suscripciones que no se renuevan mantiene honesta la base de reglas.
- **Persiste la base de reglas.** Después de un reinicio, un enrutador con una base de reglas vacía envía todo al canal de no enrutables hasta que los receptores renuevan. Restáurala desde el almacenamiento, o haz que los receptores se vuelvan a anunciar cuando el enrutador indique que se reinició.
- **Haz determinista el desempate.** Ordena por prioridad y luego por una clave estable, para que varias instancias del enrutador coincidan.
- **Asegura el canal de control.** Autentica a los suscriptores y restringe qué canales y criterios puede reclamar cada uno.
- **Mantén simples los criterios.** La igualdad de encabezados, la pertenencia a conjuntos y los prefijos cubren la mayoría de los casos y son fáciles de validar. Evita un lenguaje de expresiones general a menos que lo necesites.
- **Conoce el choque de nombres.** El EIP «Dynamic Router» del núcleo de Apache Camel calcula el siguiente extremo repetidamente hasta que devuelve null, lo que se comporta más como una [Hoja de ruta](../hoja-de-ruta/) dinámica. El componente Dynamic Router separado de Camel, con su canal de control, coincide con el patrón que se describe aquí.
- **Prueba las condiciones de carrera de las suscripciones.** Simula una suscripción que llega mientras se enruta un mensaje, un arrendamiento que expira a la mitad de un traspaso y dos suscriptores que reclaman la misma clave.

## Usos conocidos

- El componente Dynamic Router de Apache Camel (disponible desde Camel 3.15) permite que los participantes se suscriban y cancelen su suscripción por un canal de control con un predicado y un URI de extremo, siguiendo de cerca el patrón.
- Los enrutadores de Spring Integration pueden cambiar sus asociaciones de canales en tiempo de ejecución, incluso mediante un bus de control, a lo que su documentación llama enrutadores dinámicos.
- Las mallas de servicios y los proxies como Envoy reciben la configuración de enrutamiento en tiempo de ejecución mediante APIs de descubrimiento (el protocolo xDS), así que las rutas cambian a medida que los servicios se registran y se dan de baja; es la misma idea aplicada al tráfico de solicitudes.

## Patrones relacionados

- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): la versión estática, con una tabla de reglas de la que es dueño el enrutador.
- [Enrutador de mensajes](../enrutador-de-mensajes/): la familia general de componentes de enrutamiento.
- [Bus de control](../bus-de-control/): el canal de gestión por el que normalmente viajan las suscripciones.
- [Lista de destinatarios](../lista-de-destinatarios/): puede hacerse dinámica de la misma forma, enviando a cada suscriptor que coincide.
- [Filtro de mensajes](../filtro-de-mensajes/): lo que cada receptor necesitaría sin un enrutador; las suscripciones son filtros guardados de forma central.
- [Hoja de ruta](../hoja-de-ruta/): calcula toda una ruta de antemano y la adjunta al mensaje.
- [Registro de servicios](../registro-de-servicios/): el análogo de solicitud/respuesta de una base de reglas que se mantiene sola.
- [Consumidor selectivo](../consumidor-selectivo/): empuja la decisión hacia los receptores en lugar de reunir sus reglas en un enrutador.

## Referencias y lecturas adicionales

- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*, Addison-Wesley, 2003. <https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686> Define el Dynamic Router y su canal de control.
- Gregor Hohpe, «Dynamic Router», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/DynamicRouter.html>
- Gregor Hohpe, «Control Bus», sitio web de Enterprise Integration Patterns. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ControlBus.html>
- Documentación de Apache Camel, componente «Dynamic Router». <https://camel.apache.org/components/latest/dynamic-router-component.html>
- Documentación de Apache Camel, EIP «Dynamic Router» (núcleo). <https://camel.apache.org/components/latest/eips/dynamicRouter-eip.html>
- Referencia de Spring Integration, «Routers», incluida la sección sobre los enrutadores dinámicos. <https://docs.spring.io/spring-integration/reference/router.html>
- Chris Richardson, «Pattern: Service registry», microservices.io. <https://microservices.io/patterns/service-registry.html>
- Documentación de Envoy, «xDS REST and gRPC protocol». <https://www.envoyproxy.io/docs/envoy/latest/api-docs/xds_protocol>
