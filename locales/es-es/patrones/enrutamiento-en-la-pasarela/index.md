---
title: Enrutamiento en la pasarela
slug: enrutamiento-en-la-pasarela
category: cloud
kind: pattern
summary: Expón muchos servicios, o muchas versiones de un servicio, detrás de un solo extremo y deja que una pasarela enrute cada solicitud al backend correcto según su ruta, su host, sus encabezados u otros atributos.
aliases:
  - Enrutamiento de capa 7
  - Enrutamiento de solicitudes
  - Gateway Routing
  - Layer 7 routing
  - Request routing
tags:
  - cloud
  - microservices
  - routing
  - deployment
related:
  - pasarela-de-api
  - agregación-en-la-pasarela
  - descarga-en-la-pasarela
  - enrutador-basado-en-contenido
  - aplicación-higuera-estranguladora
  - lanzamiento-canario
  - despliegue-azul-verde
  - descubrimiento-del-lado-del-servidor
---
# Enrutamiento en la pasarela

## Resumen

El enrutamiento en la pasarela coloca una pasarela en un extremo público y la pone a reenviar cada solicitud al servicio del backend apropiado, usando reglas que coinciden con la ruta, el nombre de host, el método HTTP, los encabezados o los parámetros de consulta. Los clientes conocen una dirección; el mapeo de esa dirección a los servicios vive en la configuración de la pasarela. Esa indirección te permite dividir, fusionar, mover y versionar servicios sin avisarles a los clientes.

## También conocido como

Enrutamiento de capa 7 (layer 7 routing, por la capa de aplicación del [modelo OSI](https://en.wikipedia.org/wiki/OSI_model)), enrutamiento de solicitudes (request routing), enrutamiento basado en rutas o en hosts.

## Intención

Desacoplar las direcciones que usan los clientes de la topología de tus servicios enrutando las solicitudes a través de un solo extremo que las mapea al servicio o la versión correcta del backend.

## Problema

Una empresa de reservaciones de viajes empieza con una aplicación en `api.example.com`. A lo largo de dos años, divide la aplicación en servicios: vuelos, hoteles, alquiler de coches, pagos y perfiles de personas usuarias. Cada servicio obtiene su propio nombre de host y puerto. El front end web, la app de iOS, la app de Android y tres integraciones con socios ahora llevan cada uno una lista de cinco URLs base.

Luego el servicio de hoteles se divide en búsqueda y reservación. Cada cliente debe aprender una sexta dirección. El equipo de pagos quiere mudarse a una región nueva, lo que cambia su nombre de host. Un socio dejó fija en el código la URL vieja de vuelos en un sistema que actualiza dos veces al año. Cada cambio de infraestructura se vuelve una publicación coordinada entre equipos y empresas.

El mismo problema aparece con las versiones. Para desplegar un nuevo motor de precios para los vuelos, quieres que el 5 por ciento del tráfico vaya a la versión 2 mientras el 95 por ciento se queda en la versión 1. Si los clientes eligen la dirección, no puedes controlar esa división; si cada cliente debe implementar la división, tienes seis implementaciones de ella.

## Contexto y fuerzas

- **Los clientes deberían depender de un contrato estable.** Las direcciones que cambian con tu estructura interna fuerzan cambios en los clientes que tú no controlas.
- **Las fronteras de los servicios evolucionan.** Dividir, fusionar y reubicar servicios es una parte normal de una arquitectura de microservicios sana.
- **Los despliegues quieren control del tráfico.** Los lanzamientos canarios, los cambios azul-verde y las pruebas A/B necesitan que alguien decida, por solicitud, qué versión responde.
- **Un punto de entrada único es un punto único de falla.** La pasarela debe ser de alta disponibilidad y rápida.
- **Las reglas de enrutamiento se acumulan.** Sin un dueño y sin pruebas, la tabla de enrutamiento de una pasarela crece hasta ser una lista ilegible de expresiones regulares que se traslapan.
- **Cada salto cuesta latencia.** El enrutamiento agrega una sobrecarga pequeña pero real a cada solicitud.

## Solución

Despliega una pasarela, normalmente un proxy inverso, en el extremo público único. Configura un conjunto ordenado de reglas de enrutamiento. Cada regla tiene:

- **Una coincidencia**: prefijo de ruta, ruta exacta, nombre de host, método, valor de encabezado, parámetro de consulta o una elección aleatoria ponderada.
- **Un destino**: un servicio del backend, normalmente por un nombre lógico resuelto mediante el [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/) o un balanceador de carga.
- **Reescrituras opcionales**: quitar un prefijo de ruta, agregar un encabezado, cambiar el host.

La pasarela evalúa cada solicitud contra las reglas y la reenvía a la primera coincidencia (o a la coincidencia más específica, según el producto). No cambia el significado de la solicitud ni combina respuestas.

Los participantes son:

- **Clientes**: usan una URL base.
- **Pasarela de enrutamiento**: guarda la tabla de rutas y reenvía las solicitudes.
- **Servicios y versiones del backend**: cada uno registrado como un destino.
- **Dueño de la tabla de rutas**: un equipo de plataforma o un repositorio GitOps donde cada equipo de servicio contribuye sus propias rutas.

Este es el más estrecho de los tres patrones de pasarela de Azure. La [Agregación en la pasarela](../agregación-en-la-pasarela/) envía una solicitud a muchos servicios y fusiona los resultados. La [Descarga en la pasarela](../descarga-en-la-pasarela/) mueve a la pasarela asuntos compartidos como TLS. El enrutamiento solo responde «¿a dónde va esta solicitud?». Compáralo con el [Enrutador basado en contenido](../enrutador-basado-en-contenido/) de la integración empresarial, que toma la misma decisión para los mensajes en un canal en lugar de para solicitudes HTTP síncronas, y con la [Pasarela](../pasarela/) de Martin Fowler, un objeto que envuelve el acceso a un sistema externo dentro de tu código.

## Estructura

```mermaid
flowchart LR
    C[Clients] --> G{Routing gateway<br/>api.example.com}
    G -->|/flights/*, 95%| F1[Flights v1]
    G -->|/flights/*, 5%| F2[Flights v2]
    G -->|/hotels/search/*| HS[Hotel search]
    G -->|/hotels/bookings/*| HB[Hotel booking]
    G -->|/payments/*| P[Payments]
    G -->|anything else| L[Legacy monolith]
```

Cada solicitud entra por una dirección. La pasarela compara la ruta contra su tabla, elige un destino (dividiendo el tráfico de vuelos por peso) y reenvía la solicitud. La ruta final que atrapa todo envía cualquier cosa sin coincidencia al monolito heredado, que es exactamente como funciona la migración de la [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): las rutas se mueven una por una de la que atrapa todo a los servicios nuevos.

## Ejemplo

El enrutador en TypeScript de abajo admite coincidencias por prefijo de ruta y por encabezado, destinos ponderados para los canarios, la eliminación de prefijos y una clave pegajosa para que una persona usuaria dada vea de forma consistente la misma versión durante un canario.

```typescript
interface WeightedTarget { url: string; weight: number }

interface RouteRule {
  name: string;
  pathPrefix: string;
  methods?: ReadonlyArray<string>;
  header?: { name: string; equals: string };
  stripPrefix?: string; // remove this leading path before forwarding
  targets: ReadonlyArray<WeightedTarget>;
}

// Stable hash in [0, 1) so the same user lands on the same canary bucket.
function bucket(key: string): number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (h >>> 0) / 2 ** 32;
}

function chooseTarget(targets: ReadonlyArray<WeightedTarget>, stickyKey: string | null): WeightedTarget {
  const total = targets.reduce((sum, t) => sum + t.weight, 0);
  let point = (stickyKey ? bucket(stickyKey) : Math.random()) * total;
  for (const target of targets) {
    if ((point -= target.weight) < 0) return target;
  }
  return targets[targets.length - 1]!;
}

export class RoutingGateway {
  // Longest prefix first, so /hotels/search wins over /hotels.
  private readonly rules: RouteRule[];

  constructor(rules: RouteRule[], private readonly fallback: string) {
    this.rules = [...rules].sort((a, b) => b.pathPrefix.length - a.pathPrefix.length);
  }

  resolve(request: Request): { rule: string; target: URL } {
    const url = new URL(request.url);
    const rule = this.rules.find(
      (r) =>
        (url.pathname === r.pathPrefix || url.pathname.startsWith(r.pathPrefix + "/")) &&
        (!r.methods || r.methods.includes(request.method)) &&
        (!r.header || request.headers.get(r.header.name) === r.header.equals),
    );
    if (!rule) return { rule: "fallback", target: new URL(url.pathname + url.search, this.fallback) };

    const chosen = chooseTarget(rule.targets, request.headers.get("x-user-id"));
    const path = rule.stripPrefix && url.pathname.startsWith(rule.stripPrefix)
      ? url.pathname.slice(rule.stripPrefix.length) || "/"
      : url.pathname;
    return { rule: rule.name, target: new URL(path + url.search, chosen.url) };
  }

  async handle(request: Request): Promise<Response> {
    const { rule, target } = this.resolve(request);
    const headers = new Headers(request.headers);
    headers.set("x-forwarded-host", new URL(request.url).host);
    headers.set("x-route", rule);
    return fetch(target, {
      method: request.method,
      headers,
      body: request.body,
      duplex: "half",
      redirect: "manual", // let the client see backend redirects
    } as RequestInit);
  }
}
```

La tabla de rutas son datos, que es lo que hace barato cambiar el enrutamiento:

```typescript
const gateway = new RoutingGateway(
  [
    {
      name: "flights",
      pathPrefix: "/flights",
      stripPrefix: "/flights",
      targets: [
        { url: "http://flights-v1.internal", weight: 95 },
        { url: "http://flights-v2.internal", weight: 5 }, // canary
      ],
    },
    {
      name: "flights-beta-testers",
      pathPrefix: "/flights/quotes",
      header: { name: "x-beta", equals: "pricing-v2" },
      stripPrefix: "/flights",
      targets: [{ url: "http://flights-v2.internal", weight: 1 }],
    },
    { name: "hotel-search", pathPrefix: "/hotels/search", targets: [{ url: "http://hotel-search.internal", weight: 1 }] },
    { name: "hotel-booking", pathPrefix: "/hotels/bookings", methods: ["GET", "POST", "DELETE"], targets: [{ url: "http://hotel-booking.internal", weight: 1 }] },
    { name: "payments", pathPrefix: "/payments", targets: [{ url: "http://payments.eu-west.internal", weight: 1 }] },
  ],
  "http://legacy-monolith.internal", // strangler fig: everything not yet migrated
);

const decision = gateway.resolve(new Request("https://api.example.com/flights/quotes?from=SEA&to=JFK", {
  headers: { "x-beta": "pricing-v2" },
}));
console.log(decision.rule, decision.target.href); // flights-beta-testers http://flights-v2.internal/quotes?from=SEA&to=JFK
```

La regla beta gana para esa solicitud porque tiene el prefijo más largo y su encabezado coincide. Una persona usuaria sin el encabezado cae en la regla ponderada `flights`, donde su `x-user-id` decide, de forma estable, si cae en el canario del 5 por ciento. La eliminación de prefijos y el manejo de la ruta base son la fuente más común de errores de enrutamiento, así que una tabla de rutas merece pruebas unitarias como esta, que verifican las URLs de destino exactas, incluidas las query strings.

## Cuándo usarlo

- Los clientes deben alcanzar varios servicios y quieres que usen una URL base que sobreviva a la reorganización interna.
- Ejecutas varias versiones de un servicio a la vez y necesitas dividir el tráfico para un [Lanzamiento canario](../lanzamiento-canario/), un [Despliegue azul-verde](../despliegue-azul-verde/) o una prueba A/B.
- Estás migrando desde un monolito con un enfoque de [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/) y necesitas mover los extremos uno a la vez.
- Quieres consolidar los extremos públicos detrás de un dominio para simplificar las reglas de TLS, DNS y firewall.
- Distintos tenants o regiones deberían atenderse con distintos backends mientras comparten una dirección pública.

## Cuándo no usarlo

- Un solo servicio con una sola versión: un balanceador de carga basta.
- Llamadas internas entre servicios en un clúster que ya tiene descubrimiento de servicios y una [Malla de servicios](../malla-de-servicios/); devolverlas a través de una pasarela en el borde agrega latencia y un cuello de botella.
- Cuando los clientes necesitan datos de varios servicios en una respuesta. El enrutamiento no puede combinar respuestas; eso es la [Agregación en la pasarela](../agregación-en-la-pasarela/).
- Cuando las decisiones de enrutamiento requieren datos de negocio, como «envía a los clientes premium al clúster rápido» según una consulta a la base de datos. Mantén la pasarela sin estado y pon esa decisión en un servicio, o codifica el atributo en un claim de un token firmado que la pasarela pueda leer.
- Cuando el tráfico de muy alto volumen o de muy baja latencia, como el streaming de medios, pagaría la sobrecarga de la pasarela en cada byte. Enruta a nivel de DNS o del balanceador de carga en su lugar.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Los clientes ven un extremo estable | La pasarela es un punto único de falla a menos que se replique |
| Los servicios pueden dividirse, fusionarse o moverse sin cambios en los clientes | Agrega un salto de red y algo de latencia a cada solicitud |
| La división del tráfico habilita canarios, azul-verde y pruebas A/B | Las tablas de rutas se vuelven complejas y se traslapan sin disciplina |
| Simplifica la configuración de TLS, DNS y firewall | Una ruta mal configurada puede romper muchos servicios a la vez |
| Permite la migración incremental desde monolitos | Puede esconder qué servicio manejó realmente una solicitud a menos que lo registres |

La tensión central es la indirección contra la transparencia. El valor de la pasarela viene de esconder a dónde van las solicitudes, y ese mismo ocultamiento hace más difícil diagnosticar las fallas y detectar los enrutamientos equivocados. Conserva la indirección, pero hazla observable: registra la regla coincidente y el destino de cada solicitud, expón la tabla de rutas y pruébala como código.

## Notas de implementación

- **Prefiere el prefijo más largo o una prioridad explícita.** El orden ambiguo es el error clásico de enrutamiento. Haz explícita la regla de precedencia y pruébala.
- **Cuida las fronteras de las rutas.** Un prefijo `/pay` también coincide con `/payments` a menos que compares en las fronteras de los segmentos, como hace el ejemplo.
- **Prueba la tabla de rutas.** Verifica las URLs de destino exactas para solicitudes representativas, incluida la eliminación de prefijos y las query strings.
- **Haz pegajosos los canarios.** Aplica un hash a una clave estable (ID de persona usuaria, ID de sesión) para que una persona usuaria no salte entre versiones en cada solicitud.
- **Registra la decisión.** Guarda la regla coincidente y el destino en cada solicitud, y agrégalos como un encabezado de respuesta en los entornos que no son de producción.
- **Distribuye la propiedad.** Deja que los equipos de servicio sean dueños de sus rutas en un repositorio de configuración compartido con revisión, o usa un modelo como la Kubernetes Gateway API, donde los equipos de aplicación adjuntan rutas a una pasarela que opera el equipo de plataforma.
- **Mantén las revisiones de salud en el ciclo.** Enruta solo a backends sanos; combínalo con el [Monitoreo de extremos de salud](../monitoreo-de-extremos-de-salud/).
- **Versiona a propósito.** El versionado basado en la ruta (`/v2/`) y el basado en encabezados funcionan ambos mediante el enrutamiento; elige uno y aplícalo de forma consistente.

## Usos conocidos

- NGINX, HAProxy, Envoy y Traefik enrutan por host y por ruta frente a innumerables aplicaciones web.
- Los recursos Ingress de Kubernetes y el `HTTPRoute` de la Kubernetes Gateway API expresan de forma declarativa el enrutamiento por ruta, por encabezado y ponderado.
- Azure Application Gateway, Azure Front Door, Amazon API Gateway y las reglas de los listeners de AWS Application Load Balancer proporcionan enrutamiento administrado por ruta y por host.
- Netflix Zuul sirvió como el borde de enrutamiento de la API de Netflix y permitía pruebas canarias y de estrés enrutando una fracción del tráfico.

## Patrones relacionados

- [Pasarela de API](../pasarela-de-api/): el patrón más amplio de punto de entrada; el enrutamiento es su deber más básico.
- [Agregación en la pasarela](../agregación-en-la-pasarela/): distribuye una solicitud a muchos servicios, mientras que el enrutamiento la envía a uno.
- [Descarga en la pasarela](../descarga-en-la-pasarela/): centraliza los asuntos transversales, normalmente en la misma pasarela.
- [Enrutador basado en contenido](../enrutador-basado-en-contenido/): el equivalente en mensajería, que elige un canal según el contenido del mensaje.
- [Aplicación higuera estranguladora](../aplicación-higuera-estranguladora/): usa una capa de enrutamiento para mover funcionalidad de un sistema heredado una ruta a la vez.
- [Lanzamiento canario](../lanzamiento-canario/): depende del enrutamiento ponderado para exponer una versión nueva a una pequeña parte de las personas usuarias.
- [Despliegue azul-verde](../despliegue-azul-verde/): cambia todo el tráfico entre dos entornos con un cambio de enrutamiento.
- [Descubrimiento del lado del servidor](../descubrimiento-del-lado-del-servidor/): resuelve los destinos lógicos que nombran las reglas de enrutamiento.

## Referencias y lecturas adicionales

- Microsoft, «Gateway Routing pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/gateway-routing>
- Microsoft, «Strangler Fig pattern», Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/strangler-fig>
- Chris Richardson, «Pattern: API Gateway / Backends for Frontends», microservices.io. <https://microservices.io/patterns/apigateway.html>
- Martin Fowler, «StranglerFigApplication», martinfowler.com, 2004. <https://martinfowler.com/bliki/StranglerFigApplication.html>
- Danilo Sato, «CanaryRelease», martinfowler.com, 2014. <https://martinfowler.com/bliki/CanaryRelease.html>
- Gregor Hohpe y Bobby Woolf, *Enterprise Integration Patterns*, Addison-Wesley, 2003. Consulta «Content-Based Router». <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ContentBasedRouter.html>
- Kubernetes, documentación de «Gateway API». <https://gateway-api.sigs.k8s.io/>
- Sam Newman, *Building Microservices*, 2.ª edición, O'Reilly, 2021.
