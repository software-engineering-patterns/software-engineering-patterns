---
title: Aplicación higuera estranguladora
slug: aplicación-higuera-estranguladora
category: architecture
kind: pattern
summary: Reemplaza un sistema heredado poco a poco, dirigiendo una capacidad a la vez a código nuevo detrás de un punto de entrada compartido, hasta que el sistema antiguo pueda apagarse.
aliases:
  - Higuera estranguladora
  - Aplicación estranguladora
  - Patrón estrangulador
  - Strangler Fig Application
  - Strangler Fig
  - Strangler Application
  - Strangler Pattern
tags:
  - legacy-modernization
  - migration
  - refactoring
  - routing
related:
  - rama-por-abstracción
  - ejecución-en-paralelo
  - reescritura-total
  - capa-anticorrupción
  - enrutamiento-en-la-pasarela
  - interruptor-de-funcionalidades
  - expandir-y-contraer
  - captura-de-datos-de-cambios
---
# Aplicación higuera estranguladora

## Resumen

Una aplicación higuera estranguladora reemplaza un sistema heredado pieza por pieza. Pones una capa de enrutamiento frente al sistema antiguo, construyes implementaciones nuevas de capacidades individuales y rediriges el tráfico de cada capacidad al código nuevo cuando está listo. El sistema heredado sigue ejecutando las partes que aún no se reemplazan, se encoge con el tiempo y al final se retira. Cada paso entrega valor y puede revertirse, lo que hace la migración mucho menos arriesgada que una reescritura.

## También conocido como

Higuera estranguladora (Strangler Fig), Aplicación estranguladora (Strangler Application), Patrón estrangulador (Strangler Pattern). Martin Fowler lo llamó «Strangler Application» en 2004 y lo renombró «Strangler Fig Application» en 2019 para hacer explícita la metáfora botánica.

## Intención

Migrar fuera de un sistema heredado de forma incremental, para que el negocio obtenga valor del código nuevo desde el principio, el riesgo se limite a una rebanada pequeña a la vez y nunca haya un solo cambio de sistema de alto riesgo.

## Problema

El sitio de comercio electrónico de una cadena minorista funciona sobre un monolito de doce años. Gestiona el catálogo, la búsqueda, el carrito, el pago, los pedidos, las devoluciones y las cuentas de clientes en una sola base de código y una sola base de datos. Los despliegues ocurren una vez al mes tras un congelamiento de dos semanas. Pocas personas entienden el código de gestión de pedidos, y quienes lo escribieron originalmente ya se fueron.

La dirección aprueba una reescritura. El plan es construir la plataforma nueva junto a la antigua durante dieciocho meses y luego hacer el cambio en un fin de semana. Al cabo de un año, la plataforma nueva cubre el 60 % de las funcionalidades, la antigua ha seguido cambiando porque el negocio no podía esperar (así que el objetivo sigue moviéndose), y nadie puede decir cuándo estará listo el 40 % restante. El cambio de fin de semana parece más aterrador cada mes, porque implica migrar a todos los clientes, todos los pedidos abiertos y todas las integraciones a la vez, sin vuelta atrás si algo sutil sale mal. Esta es la clásica [Reescritura total](../reescritura-total/), y es como fracasan muchos esfuerzos de modernización.

El equipo necesita una forma de salir del monolito que produzca software funcionando en producción cada pocas semanas, que le permita detenerse en cualquier punto con un sistema mejor que el que tenía al empezar, y que nunca apueste el negocio a un solo cambio.

## Contexto y fuerzas

- **El sistema heredado funciona y genera dinero.** Detener su evolución por una reescritura larga rara vez es aceptable.
- **El conocimiento está enterrado en el código antiguo.** Las reglas que nadie documentó deben descubrirse y preservarse, a menudo una por una.
- **Los cambios grandes son arriesgados.** El riesgo crece con el tamaño del cambio y con el tiempo transcurrido desde la última retroalimentación real.
- **La migración incremental tiene un coste de mantenimiento.** Operar dos sistemas, mantener sus datos consistentes y mantener una capa de enrutamiento requieren esfuerzo.
- **Las costuras son desiguales.** Algunas capacidades son fáciles de separar; otras comparten tablas y transacciones con todo lo demás.
- **El impulso importa.** Las migraciones que se estancan a la mitad te dejan con dos sistemas para siempre.

## Solución

Pon una capa de intercepción, a menudo llamada fachada o proxy, entre los clientes y el sistema heredado. Al principio reenvía todo sin cambios. Luego repite un ciclo simple:

1. **Elige una capacidad** con una frontera clara y valor real, como las lecturas del catálogo de productos.
2. **Constrúyela de nuevo**, en la arquitectura nueva, con sus propios datos cuando sea posible.
3. **Sincroniza los datos** que ambos sistemas todavía necesitan, usando eventos, [Captura de datos de cambios](../captura-de-datos-de-cambios/) o llamadas de vuelta al sistema heredado a través de una [Capa anticorrupción](../capa-anticorrupción/) para que los conceptos heredados no se filtren al modelo nuevo.
4. **Redirige el tráfico** de esa capacidad en la capa de intercepción, de forma gradual si es posible, con un camino rápido de vuelta.
5. **Elimina el código antiguo** de esa capacidad cuando ya nada lo llame.

Los participantes son:

- **Capa de intercepción**: un API gateway, un proxy inverso, un enrutador de mensajes o un componente de enrutamiento dentro de la interfaz de usuario. Es dueña de la tabla de enrutamiento que decide qué sistema atiende cada solicitud, de forma muy parecida al [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/).
- **Sistema heredado**: sigue atendiendo todo lo que aún no se ha migrado; debería cambiar lo menos posible.
- **Componentes nuevos**: los reemplazos, construidos y desplegados de forma independiente.
- **Sincronización de datos**: mantiene consistentes los datos compartidos en ambas direcciones durante la transición.
- **Controles de enrutamiento**: interruptores y porcentajes por ruta, a menudo gestionados por un sistema de [Interruptor de funcionalidades](../interruptor-de-funcionalidades/), para un despliegue gradual y una reversión rápida.

Es fácil confundir el patrón con tres parientes cercanos. [Rama por abstracción](../rama-por-abstracción/) hace el mismo reemplazo gradual *dentro* de una sola base de código, detrás de una interfaz, cuando lo que reemplazas no tiene un punto de entrada externo que interceptar. [Ejecución en paralelo](../ejecución-en-paralelo/) envía la misma solicitud a la implementación antigua y a la nueva y compara sus resultados antes de confiar en la nueva; es un paso de verificación útil dentro de una migración estranguladora, no un sustituto de ella. [Expandir y contraer](../expandir-y-contraer/) resuelve el mismo problema para un esquema de base de datos o un contrato de API. Una migración real normalmente usa los cuatro.

El nombre viene de las higueras estranguladoras, que Fowler vio en la selva tropical de Queensland. Una [higuera estranguladora](https://en.wikipedia.org/wiki/Strangler_fig) germina en las ramas altas de un árbol anfitrión, hace crecer raíces hasta el suelo y rodea poco a poco al anfitrión hasta que este muere y la higuera queda en pie por sí sola.

## Estructura

```mermaid
flowchart LR
    C[Clients] --> F[Interception layer / routing table]
    F -->|catalog, search: 100%| N1[New catalog service]
    F -->|orders: 25% of customers| N2[New order service]
    F -->|everything else| L[Legacy monolith]
    L <-->|events, change data capture| N1
    L <-->|anti-corruption layer| N2
```

Los clientes ven un solo punto de entrada y no saben qué sistema los atiende. La tabla de enrutamiento envía las capacidades totalmente migradas a los servicios nuevos, las parcialmente migradas a los servicios nuevos para una parte de las personas usuarias, y todo lo demás al monolito. Los datos fluyen entre los sistemas antiguo y nuevo por canales de sincronización hasta que el lado heredado ya no los necesita. Con el tiempo, la caja heredada gestiona cada vez menos, y el último paso es eliminarla y, si para entonces ya no aporta nada, también la capa de intercepción.

## Ejemplo

Esta capa de enrutamiento es el corazón de una migración estranguladora para la cadena minorista. Cada regla asocia un método y un prefijo de ruta con un destino, con un porcentaje de despliegue. A cada cliente se le asigna una cubeta mediante un hash de su id, así que cada cliente ve de forma consistente un solo sistema para una capacidad dada, lo cual importa cuando los dos sistemas guardan un estado ligeramente distinto.

```typescript
type Target = "legacy" | "modern";

interface RouteRule {
  name: string;
  methods: readonly string[]; // empty means all methods
  pathPrefix: string;
  modernUpstream: string;
  rolloutPercent: number; // 0..100 share of customers sent to the modern service
  fallbackToLegacyOnError: boolean; // only for safe, idempotent reads
}

function bucketOf(customerId: string): number {
  let hash = 2166136261; // FNV-1a, stable across processes and deploys
  for (let i = 0; i < customerId.length; i++) {
    hash ^= customerId.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0) % 100;
}

export class StranglerRouter {
  constructor(
    private readonly rules: readonly RouteRule[],
    private readonly legacyUpstream: string,
    private readonly log: (entry: Record<string, unknown>) => void = console.log,
  ) {}

  decide(method: string, path: string, customerId: string | undefined): { target: Target; rule?: RouteRule } {
    const rule = this.rules.find(
      (r) => path.startsWith(r.pathPrefix) && (r.methods.length === 0 || r.methods.includes(method)),
    );
    if (!rule || rule.rolloutPercent <= 0) return { target: "legacy", rule };
    if (rule.rolloutPercent >= 100) return { target: "modern", rule };
    const inRollout = customerId !== undefined && bucketOf(customerId) < rule.rolloutPercent;
    return { target: inRollout ? "modern" : "legacy", rule };
  }

  async handle(request: Request, customerId: string | undefined): Promise<Response> {
    const url = new URL(request.url);
    const { target, rule } = this.decide(request.method, url.pathname, customerId);
    const upstream = target === "modern" && rule ? rule.modernUpstream : this.legacyUpstream;
    const started = Date.now();
    const canFallBack = target === "modern" && rule?.fallbackToLegacyOnError === true && request.method === "GET";

    try {
      const response = await this.forward(request, upstream, url);
      if (canFallBack && response.status >= 500) {
        this.log({ route: rule?.name, event: "fallback", status: response.status });
        return this.forward(request, this.legacyUpstream, url);
      }
      this.log({ route: rule?.name ?? "unmatched", target, status: response.status, ms: Date.now() - started });
      return response;
    } catch (error) {
      if (!canFallBack) throw error;
      this.log({ route: rule?.name, event: "fallback", error: String(error) });
      return this.forward(request, this.legacyUpstream, url);
    }
  }

  private forward(request: Request, upstream: string, url: URL): Promise<Response> {
    const destination = new URL(url.pathname + url.search, upstream);
    return fetch(destination, {
      method: request.method,
      headers: request.headers,
      body: request.method === "GET" || request.method === "HEAD" ? undefined : request.clone().body,
      // Node's fetch requires this when streaming a request body.
      duplex: "half",
      signal: AbortSignal.timeout(5_000),
    } as RequestInit);
  }
}
```

La tabla de enrutamiento es el plan de migración, por escrito. Cambiar un porcentaje es un cambio de configuración, no un despliegue de ninguno de los dos sistemas, y ponerlo en cero es la reversión.

```typescript
const router = new StranglerRouter(
  [
    {
      name: "catalog-reads",
      methods: ["GET"],
      pathPrefix: "/api/catalog/",
      modernUpstream: "https://catalog.internal.example.com",
      rolloutPercent: 100,
      fallbackToLegacyOnError: true,
    },
    {
      name: "order-history",
      methods: ["GET"],
      pathPrefix: "/api/orders/",
      modernUpstream: "https://orders.internal.example.com",
      rolloutPercent: 25,
      fallbackToLegacyOnError: true,
    },
    // Checkout stays on the monolith until the new order service owns order writes.
  ],
  "https://legacy.internal.example.com",
);

declare function customerIdFromSession(request: Request): string | undefined;

export async function onRequest(request: Request): Promise<Response> {
  return router.handle(request, customerIdFromSession(request));
}
```

Observa los límites deliberados. Solo las lecturas recurren al sistema heredado ante errores, porque repetir una escritura contra un segundo sistema podría cobrar una tarjeta dos veces. El pago todavía no se enruta en absoluto, porque las escrituras de pedidos aún pertenecen a la base de datos del monolito; moverlas es un paso posterior que requiere que el nuevo servicio de pedidos sea dueño de los datos de pedidos y publique los cambios de los que el monolito todavía depende. Y el registro por ruta y por destino es lo que te permite comparar tasas de error y latencia entre lo antiguo y lo nuevo antes de subir un porcentaje.

## Cuándo usarlo

- Hay que reemplazar un sistema heredado que todavía entrega valor, y el negocio no puede pausarlo para una reescritura larga.
- Las solicitudes llegan al sistema a través de un punto de entrada interceptable: HTTP, una cola de mensajes, un contenedor de interfaz de usuario o un depósito de archivos.
- El sistema puede dividirse en capacidades que pueden moverse una a la vez, aunque algunas costuras necesiten trabajo primero.
- Quieres entregar mejoras a producción de forma continua durante la migración y conservar la opción de detenerte.
- Pasar de un monolito a servicios, de una plataforma o lenguaje a otro, o de infraestructura propia a la nube.

## Cuándo no usarlo

- El sistema heredado es lo bastante pequeño para reescribirlo y cambiarlo en semanas, con poco riesgo. La capa de intercepción y la operación doble costarían más de lo que ahorran.
- No hay forma de interceptar las llamadas, por ejemplo una aplicación de escritorio sin un back end compartido. Considera en su lugar [Rama por abstracción](../rama-por-abstracción/) dentro de la base de código.
- El modelo de datos está tan enredado que ninguna capacidad puede separarse sin mover casi todo. Invierte primero en desenredar los datos, o la migración «incremental» se convierte en un big bang disfrazado.
- Cuando nadie se compromete a terminar. Una migración estranguladora abandonada a la mitad te deja operando dos sistemas y un enrutador indefinidamente.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| El valor llega a producción pronto y de forma continua | Dos sistemas se ejecutan, y se pagan, durante toda la transición |
| El riesgo se limita a una capacidad a la vez, con reversión rápida | La sincronización de datos entre lo antiguo y lo nuevo suele ser la parte más difícil |
| El comportamiento heredado se descubre y preserva de forma incremental | La capa de intercepción añade latencia, un punto de fallo y trabajo operativo |
| La migración puede pausarse o detenerse con un sistema mejor que antes | Los cambios transversales deben hacerse en ambos sistemas durante la transición |
| Lo aprendido en las primeras rebanadas mejora las siguientes | Las migraciones pueden estancarse y dejar un híbrido permanente |

La tensión central está entre la seguridad de los pasos pequeños y el coste de vivir a medio camino. Cada rebanada tiene poco riesgo, pero cada mes en el estado híbrido cuesta dinero, atención y esfuerzo duplicado. Las migraciones exitosas eligen primeras rebanadas que entregan valor visible y le enseñan al equipo las partes difíciles (sobre todo la sincronización de datos), mantienen un plan visible de lo que falta y eliminan el código heredado en cuanto termina cada rebanada, para que el híbrido siga encogiéndose.

## Notas de implementación

- **Empieza solo con la capa de intercepción.** Ponla frente al sistema heredado y enruta todo al sistema heredado primero. Eso prueba el enrutamiento, el registro y el rendimiento sin ningún cambio funcional.
- **Elige las primeras rebanadas por aprendizaje y valor.** Las capacidades con muchas lecturas, poco riesgo y fronteras claras son buenas primeras candidatas; el núcleo más enredado normalmente no lo es.
- **Decide la propiedad de los datos en cada rebanada.** Exactamente un sistema debe ser dueño de cada dato en todo momento. Sincroniza copias hacia el otro lado y transfiere la propiedad de forma explícita.
- **Protege el modelo nuevo** con una [Capa anticorrupción](../capa-anticorrupción/) dondequiera que tenga que hablar con código o datos heredados.
- **Verifica antes de cambiar.** Usa [Ejecución en paralelo](../ejecución-en-paralelo/) o tráfico en la sombra para comparar resultados en las capacidades arriesgadas, y despliega por porcentaje.
- **Mide por ruta.** Registra tasas de error, latencia y métricas de negocio por ruta y por destino, y fija criterios claros para subir un porcentaje de despliegue.
- **Elimina sin piedad.** Quita del sistema heredado las rutas de código y las tablas migradas en cuanto dejen de usarse. El código heredado muerto invita a usarlo por accidente y oculta cuánto falta.
- **Ten en cuenta la intercepción de eventos.** En sistemas dirigidos por mensajes o archivos por lotes, la capa de intercepción es un enrutador de mensajes o un divisor de archivos en lugar de un proxy HTTP, y se aplica el mismo ciclo.

## Usos conocidos

- El artículo original de Fowler describió el enfoque a partir de proyectos de Thoughtworks, y la serie posterior de la firma, «Patterns of Legacy Displacement», lo cataloga junto con técnicas relacionadas.
- *Monolith to Microservices* de Sam Newman dedica un capítulo al patrón, con variantes de proxy HTTP, intercepción de mensajes y composición de interfaz de usuario.
- Microsoft lo documenta como el patrón Strangler Fig en el Azure Architecture Center, y AWS lo describe en su guía prescriptiva para modernizar aplicaciones heredadas.
- Los API gateways y proxies inversos como NGINX, Envoy y los servicios de API gateway en la nube se usan comúnmente como capa de intercepción.

## Patrones relacionados

- [Rama por abstracción](../rama-por-abstracción/): la contraparte dentro de la base de código, que reemplaza un componente detrás de una interfaz cuando no hay una costura externa.
- [Ejecución en paralelo](../ejecución-en-paralelo/): ejecuta lo antiguo y lo nuevo en paralelo y compara resultados, un paso de verificación dentro de una migración estranguladora.
- [Reescritura total](../reescritura-total/): el antipatrón que este patrón existe para evitar.
- [Capa anticorrupción](../capa-anticorrupción/): mantiene los modelos heredados fuera del código nuevo mientras ambos sistemas coexisten.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): el mecanismo de enrutamiento sobre el que se construye la mayoría de las capas de intercepción estranguladoras.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): gestiona los interruptores por ruta y los despliegues por porcentaje.
- [Expandir y contraer](../expandir-y-contraer/): migra esquemas y contratos en pasos compatibles, a menudo necesarios en paralelo.
- [Captura de datos de cambios](../captura-de-datos-de-cambios/): transmite los cambios de la base de datos heredada a los servicios nuevos durante la transición.

## Referencias y lecturas adicionales

- Martin Fowler, «Strangler Fig Application», martinfowler.com, 2004 (renombrado en 2019). <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Ian Cartwright, Rob Horn y James Lewis, «Patterns of Legacy Displacement», martinfowler.com. <https://martinfowler.com/articles/patterns-legacy-displacement/>
- Microsoft, «Strangler Fig pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson, «Pattern: Strangler application», microservices.io. <https://microservices.io/patterns/refactoring/strangler-application.html>
- Sam Newman, *Monolith to Microservices*, O'Reilly, 2019. El capítulo 3 cubre el patrón de la higuera estranguladora y sus variantes.
- Michael Feathers, *Working Effectively with Legacy Code*, Prentice Hall, 2004. Técnicas para encontrar costuras en código heredado.
- Wikipedia, «Strangler fig pattern». <https://en.wikipedia.org/wiki/Strangler_fig_pattern>
