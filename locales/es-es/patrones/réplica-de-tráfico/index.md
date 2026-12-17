---
title: Réplica de tráfico
slug: réplica-de-tráfico
category: devops
kind: pattern
summary: Copia las peticiones de producción en vivo a una versión nueva de un servicio, descarta sus respuestas y compara su comportamiento con la versión actual, para poder probarla con tráfico real sin que las personas usuarias la vean nunca.
aliases:
  - Tráfico en sombra
  - Sombreado de tráfico
  - Réplica de peticiones
  - Traffic Mirroring
  - Traffic Shadowing
  - Shadow Traffic
  - Request Mirroring
tags:
  - deployment
  - testing-in-production
  - service-mesh
  - risk-reduction
related:
  - lanzamiento-oscuro
  - lanzamiento-canario
  - despliegue-azul-verde
  - malla-de-servicios
  - sidecar
  - clave-de-idempotencia
  - interruptor-de-funcionalidades
  - enrutamiento-en-la-pasarela
---
# Réplica de tráfico

## Resumen

La réplica de tráfico pone una copia de cada petición en vivo (o de una muestra de ellas) en un segundo despliegue «sombra» de un servicio. El despliegue principal le responde a la persona usuaria como siempre; las respuestas de la sombra se desechan o solo se comparan. Puedes ver cómo una versión nueva gestiona tráfico real de producción, con el volumen real, sin exponer a ninguna persona usuaria.

## También conocido como

Sombreado de tráfico (Traffic Shadowing), tráfico en sombra (Shadow Traffic), réplica de peticiones (Request Mirroring). La idea refleja la [réplica de puertos](https://en.wikipedia.org/wiki/Port_mirroring) en redes, donde un switch copia los paquetes a un puerto de monitorización, aplicada una capa más arriba a las peticiones de aplicación.

## Intención

Probar una versión nueva de un servicio contra toda la variedad y el volumen de las peticiones reales de producción, antes de que cualquier persona usuaria dependa de sus respuestas, duplicando el tráfico en la capa de infraestructura y comparando los resultados por fuera de banda.

## Problema

Una empresa de logística está reescribiendo su servicio de tarifas de envío. El servicio antiguo es un módulo de un monolito de diez años con cientos de reglas específicas de cada empresa de transporte, muchas sin documentar. El servicio nuevo tiene pruebas unitarias exhaustivas, pero el equipo sabe que las pruebas codifican su entendimiento de las reglas, no las reglas mismas. La única especificación completa del comportamiento correcto es la salida del servicio antiguo sobre las peticiones reales.

Un [Lanzamiento canario](../lanzamiento-canario/) dejaría que el 1 % de los clientes viera las tarifas nuevas, y algunas estarían mal, lo que significa envíos con precios equivocados y responsables de cuenta enfadados. Un [Lanzamiento oscuro](../lanzamiento-oscuro/) requeriría modificar el monolito antiguo para que llame al servicio nuevo, y el equipo está tratando de no tocarlo. Lo que quiere es repetir cada petición de tarifa real contra el servicio nuevo, comparar su respuesta con la antigua y corregir las discrepancias hasta que ambos coincidan, todo sin cambiar lo que ven los clientes ni editar el código heredado.

## Contexto y fuerzas

- **El tráfico real es la verdad de referencia.** Las peticiones de producción contienen combinaciones que a nadie se le ocurrió probar.
- **Las personas usuarias no deben verse afectadas.** Las respuestas equivocadas de la versión nueva nunca deben llegarle a un cliente.
- **Las escrituras son la parte difícil.** Duplicar una lectura es inofensivo. Duplicar «crear envío» o «cobrar tarjeta» puede crear envíos dobles y cobros dobles.
- **Replicar cuesta capacidad.** La sombra necesita recursos suficientes para gestionar la parte replicada, y el proxy necesita margen para duplicar las peticiones.
- **El camino principal no debe hacerse más lento.** La réplica debe ser asíncrona; una sombra lenta nunca debe retrasar la respuesta real.
- **La comparación es ruidosa.** Las marcas de tiempo, los IDs generados y el orden no determinista difieren en cada llamada, incluso entre dos copias de la misma versión.
- **Las reglas de privacidad se siguen aplicando.** Las peticiones replicadas llevan datos reales de las personas usuarias a un componente nuevo, a veces a un entorno nuevo.

## Solución

Configura un proxy delante del servicio (un sidecar de una [Malla de servicios](../malla-de-servicios/), un API gateway o un proxy inverso) para que envíe cada petición al principal como siempre y, de forma asíncrona, una copia al despliegue sombra. El proxy devuelve solo la respuesta del principal. Marca las peticiones replicadas (Istio y Envoy le añaden `-shadow` al encabezado Host; también puedes añadir tu propio encabezado) para que la sombra pueda reconocerlas y suprimir los efectos secundarios. Para saber si la sombra es correcta, y no solo si está sana, captura ambas respuestas y compáralas, ignorando los campos que se sabe que difieren.

Los participantes son:

- **Proxy que replica**: duplica las peticiones, envía las copias sin esperar respuesta y nunca espera a la sombra.
- **Principal**: la versión actual, cuyas respuestas van a las personas usuarias.
- **Sombra**: la versión candidata, que recibe las copias.
- **Guarda de efectos secundarios**: código en la sombra que convierte las escrituras y las llamadas salientes en operaciones nulas, o las dirige a almacenes de prueba aislados, cuando una petición es replicada.
- **Comparador** (opcional): reúne las respuestas del principal y de la sombra para la misma petición e informa de las diferencias. Diffy de Twitter añade una segunda instancia del principal para aprender qué campos son ruidosos incluso entre versiones idénticas, y los filtra.

En qué se distingue de sus vecinos:

- El **[Lanzamiento oscuro](../lanzamiento-oscuro/)** ejecuta código nuevo desde dentro de la aplicación, que elige qué llamar. La réplica ocurre en la capa de red, no necesita ningún cambio de aplicación en quien llama y duplica peticiones completas hacia todo un despliegue aparte.
- El **[Lanzamiento canario](../lanzamiento-canario/)** envía personas usuarias reales a la versión nueva y devuelve sus respuestas. La réplica nunca devuelve las respuestas de la sombra, así que solo puede detectar lo que mides, pero no puede dañar a las personas usuarias con una respuesta equivocada.
- El **[Despliegue azul-verde](../despliegue-azul-verde/)** trata de cambiar qué versión está en vivo. La réplica es una forma de verificar el entorno inactivo con tráfico real antes del cambio.

## Estructura

```mermaid
flowchart LR
    Client[Client] --> Proxy{Mirroring proxy}
    Proxy -- request --> Primary[Primary v1]
    Primary -- response --> Proxy
    Proxy -- response --> Client
    Proxy -. copy, fire and forget .-> Shadow[Shadow v2]
    Shadow -. response discarded .-> Comparator[Comparator]
    Primary -. response copy .-> Comparator
    Shadow --> Guard[Side-effect guard]
```

El cliente solo ve al principal. El proxy envía una copia de la petición a la sombra sin esperar. La sombra la procesa con su guarda de efectos secundarios activa, así que calcula la misma respuesta que le daría a una persona usuaria pero no escribe nada real. El comparador, si existe, recibe ambas respuestas indexadas por un identificador de petición e informa de las diferencias.

## Ejemplo

En la mayoría de los sistemas, la réplica misma es configuración de infraestructura. Por ejemplo, un VirtualService de Istio dirige el 100 % del tráfico de `rates` a `v1`, con un `mirror` que apunta a `v2` y un `mirrorPercentage` de 10. El lado de la aplicación todavía tiene dos trabajos: la sombra debe suprimir los efectos secundarios, y algo debe comparar los resultados. El primer bloque muestra una guarda en el nuevo servicio de tarifas.

```typescript
import { AsyncLocalStorage } from "node:async_hooks";

interface RequestContext { requestId: string; shadow: boolean }
const context = new AsyncLocalStorage<RequestContext>();

export function isShadowRequest(headers: Record<string, string | undefined>): boolean {
  // Istio and Envoy append "-shadow" to the host; we also set an explicit header at the gateway.
  return headers["x-shadow-request"] === "true" || (headers.host ?? "").endsWith("-shadow");
}

export function withRequestContext<T>(headers: Record<string, string | undefined>, fn: () => Promise<T>): Promise<T> {
  const requestId = headers["x-request-id"] ?? crypto.randomUUID();
  return context.run({ requestId, shadow: isShadowRequest(headers) }, fn);
}

interface QuoteRepository { save(quote: RateQuote): Promise<void> }
interface RateQuote { requestId: string; carrier: string; service: string; amountCents: number; currency: string }

/** Wraps any repository so shadow requests never write to the real store. */
export class ShadowSafeQuoteRepository implements QuoteRepository {
  constructor(private readonly real: QuoteRepository, private readonly shadowSink: QuoteRepository) {}

  async save(quote: RateQuote): Promise<void> {
    const ctx = context.getStore();
    return ctx?.shadow ? this.shadowSink.save(quote) : this.real.save(quote);
  }
}
```

El segundo bloque es un comparador ligero. Ambas versiones publican sus respuestas de cada ID de petición en un tema de comparación; el comparador las empareja, normaliza los campos ruidosos y cuenta las discrepancias por campo para que puedas corregir primero las categorías más grandes.

```typescript
interface CapturedResponse {
  requestId: string;
  role: "primary" | "shadow";
  status: number;
  body: unknown;
}

type Diff = { path: string; primary: unknown; shadow: unknown };

const NOISY_FIELDS = new Set(["quoteId", "generatedAt", "traceId"]);

export function diff(a: unknown, b: unknown, path = "$"): Diff[] {
  if (Object.is(a, b)) return [];
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) {
    return [{ path, primary: a, shadow: b }];
  }
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  const out: Diff[] = [];
  for (const key of keys) {
    if (NOISY_FIELDS.has(key)) continue;
    out.push(...diff((a as Record<string, unknown>)[key], (b as Record<string, unknown>)[key], `${path}.${key}`));
  }
  return out;
}

export class ShadowComparator {
  private readonly pending = new Map<string, CapturedResponse>();
  readonly mismatchesByPath = new Map<string, number>();
  compared = 0;
  matched = 0;

  constructor(private readonly onMismatch: (requestId: string, diffs: Diff[]) => void) {}

  accept(response: CapturedResponse): void {
    const other = this.pending.get(response.requestId);
    if (!other) {
      this.pending.set(response.requestId, response);
      return;
    }
    this.pending.delete(response.requestId);
    const primary = response.role === "primary" ? response : other;
    const shadow = response.role === "shadow" ? response : other;

    this.compared++;
    const diffs = primary.status === shadow.status
      ? diff(primary.body, shadow.body)
      : [{ path: "$status", primary: primary.status, shadow: shadow.status }];
    if (diffs.length === 0) {
      this.matched++;
      return;
    }
    for (const d of diffs) this.mismatchesByPath.set(d.path, (this.mismatchesByPath.get(d.path) ?? 0) + 1);
    this.onMismatch(primary.requestId, diffs);
  }

  matchRate(): number {
    return this.compared === 0 ? 1 : this.matched / this.compared;
  }
}

// Usage: consume captured responses from a queue and report daily.
const comparator = new ShadowComparator((id, diffs) =>
  console.warn(`rate mismatch ${id}`, diffs.slice(0, 5)),
);
declare function subscribe(topic: string, handler: (msg: CapturedResponse) => void): void;
subscribe("rates.responses", (msg) => comparator.accept(msg));
```

Un comparador de producción además caduca las entradas sin pareja (la sombra puede quedarse sin tiempo), muestrea para acotar la memoria y guarda las discrepancias para revisarlas después. Los recuentos por campo son lo que guía el trabajo: «`$.amountCents` difiere en el 2,1 % de las peticiones, sobre todo para una empresa de transporte» es un bug concreto que perseguir.

## Cuándo usarlo

- Estás reemplazando o reescribiendo un servicio y el comportamiento del antiguo sobre el tráfico real es la mejor especificación que tienes.
- Necesitas validar el rendimiento y el uso de recursos de una versión nueva con toda la carga de producción antes de cambiar.
- El servicio es sobre todo de lecturas, o sus escrituras se pueden redirigir o suprimir de forma fiable.
- Tienes una capa de proxy (malla de servicios, gateway, balanceador de carga) que puede duplicar peticiones, así que quienes llaman no necesitan ningún cambio de código.
- Las pruebas antes de producción siguen pasando mientras producción te sigue sorprendiendo.

## Cuándo no usarlo

- Cuando las peticiones disparan efectos secundarios que la sombra no puede suprimir: pagos, correos, llamadas a terceros que cobran por petición o que no son [idempotentes](https://en.wikipedia.org/wiki/Idempotence).
- Cuando la sombra comparte una base de datos con el principal y escribiría en ella. Las escrituras duplicadas corrompen los datos; dale a la sombra su propio almacén o un modo de prueba en seco.
- Cuando necesitas aprender cómo reaccionan las personas usuarias. Nunca ven la sombra; usa [Pruebas A/B](../pruebas-a-b/).
- Cuando la capacidad es justa. Replicar el 100 % del tráfico duplica más o menos la carga en la capa del servicio y en cualquier cosa a la que llame la sombra.
- Cuando el comportamiento nuevo solo importa dentro de un solo camino de código de un servicio existente. Un [Lanzamiento oscuro](../lanzamiento-oscuro/) o un experimento dentro del proceso es más simple.
- Cuando las regulaciones prohíben copiar datos personales al entorno de la sombra.

## Ventajas y desventajas

| Ventajas | Desventajas |
| --- | --- |
| Tráfico real de producción sin ningún impacto en las personas usuarias | Los efectos secundarios deben suprimirse o aislarse, lo que es trabajo real |
| Ningún cambio en quienes llaman; se configura en el proxy | Coste extra de infraestructura para la sombra y para todo lo que llama |
| Verifica la corrección por comparación, no solo la salud | La comparación de respuestas es ruidosa y necesita normalización |
| Mide la latencia y el uso de recursos con la carga verdadera | No puede revelar problemas en el comportamiento de cara a las personas usuarias ni en las escrituras suprimidas |
| Es seguro dejarla en ejecución días o semanas mientras iteras | Los flujos con estado (secuencias de sesión) quizá no se repitan con sentido |

La tensión central está entre la fidelidad y el aislamiento. Cuanto más se comporte la sombra como un despliegue real (escribiendo, llamando a servicios de abajo), más prueba y mayor es el riesgo de que se filtre al mundo real. La mayoría de los equipos lo resuelven replicando las lecturas con libertad, protegiendo las escrituras con un indicador explícito de sombra y aceptando que los caminos de escritura necesitan otra técnica, como un canario, para verificarse por completo.

## Notas de implementación

- **Las llamadas hacia abajo se multiplican.** Una petición replicada al servicio A puede llamar a B, C y D. Decide si esas llamadas van a las dependencias reales (con su carga y sus efectos secundarios) o a stubs, y propaga la marca de sombra para que cada salto lo sepa.
- **Muestrea antes de llegar al 100 %.** Empieza con un pequeño porcentaje y dimensiona la sombra en consecuencia.
- **Replica con recursos acotados.** El proxy debe descartar las copias de la réplica en lugar de encolarlas cuando la sombra es lenta; Istio y Envoy envían las réplicas sin esperar respuesta por esta razón.
- **Excluye el tráfico replicado de las métricas que importan.** La facturación, la analítica y los límites de tasa deberían ignorar las peticiones de sombra, o tus paneles van a contar por duplicado.
- **Asegura la sombra como si fuera producción.** Procesa datos de producción, así que se aplican los mismos controles de acceso, las mismas reglas de logs y la misma retención.
- **Grabar y repetir es una variante.** Herramientas como GoReplay capturan el tráfico para repetirlo después contra un entorno de pruebas, cambiando la inmediatez por un aislamiento total.

## Usos conocidos

- El VirtualService de Istio admite `mirror` y `mirrorPercentage` para enviar tráfico en sombra a otro subconjunto.
- La configuración de rutas de Envoy admite `request_mirror_policies` con un muestreo controlado en tiempo de ejecución.
- NGINX ofrece un `ngx_http_mirror_module` que envía subpeticiones de réplica.
- Diffy de Twitter (que hoy se mantiene como OpenDiffy) compara las respuestas de un candidato contra una instancia principal y una secundaria de la versión actual para filtrar el ruido.
- AWS VPC Traffic Mirroring copia paquetes de red desde las interfaces de red elásticas, el análogo en la capa de red.

## Patrones relacionados

- [Lanzamiento oscuro](../lanzamiento-oscuro/): invocación dentro del proceso de código nuevo con resultados escondidos; la réplica es su contraparte a nivel de infraestructura.
- [Lanzamiento canario](../lanzamiento-canario/): el siguiente paso habitual, donde las personas usuarias reales ven las respuestas de la versión nueva.
- [Despliegue azul-verde](../despliegue-azul-verde/): la réplica puede verificar el entorno inactivo antes del cambio.
- [Malla de servicios](../malla-de-servicios/): el lugar más común para configurar la réplica.
- [Sidecar](../sidecar/): el proxy que duplica el tráfico a menudo se ejecuta como un sidecar junto a cada instancia.
- [Enrutamiento en la pasarela](../enrutamiento-en-la-pasarela/): un API gateway puede hacer la réplica en el borde.
- [Clave de idempotencia](../clave-de-idempotencia/): ayuda a que las escrituras duplicadas sean inofensivas donde no se pueden evitar.
- [Interruptor de funcionalidades](../interruptor-de-funcionalidades/): puede cambiar el comportamiento del lado de la sombra, como qué escrituras se suprimen.

## Referencias y lecturas adicionales

- Documentación de Istio, «Mirroring». <https://istio.io/latest/docs/tasks/traffic-management/mirroring/>
- Documentación de Envoy, «Route components (proto)», `RouteAction.RequestMirrorPolicy`. <https://www.envoyproxy.io/docs/envoy/latest/api-v3/config/route/v3/route_components.proto>
- Documentación de NGINX, «Module ngx_http_mirror_module». <https://nginx.org/en/docs/http/ngx_http_mirror_module.html>
- OpenDiffy, repositorio del código fuente de Diffy. <https://github.com/opendiffy/diffy>
- Repositorio del código fuente de GoReplay. <https://github.com/buger/goreplay>
- Alec Warner y Štěpán Davidovič, «Canarying Releases», en *The Site Reliability Workbook*, O'Reilly, 2018. Útil para el lado de evaluación al comparar dos versiones. <https://sre.google/workbook/canarying-releases/>
- Martin Fowler, «DarkLaunching», martinfowler.com, 2020. <https://martinfowler.com/bliki/DarkLaunching.html>
- Wikipedia, «Port mirroring». <https://en.wikipedia.org/wiki/Port_mirroring>
